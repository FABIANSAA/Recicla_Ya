import { API_BASE_URL } from '../config/env';
import { getSesionActual } from '../context/sessionStore';

async function peticion(ruta, opciones = {}) {
  const { token } = getSesionActual();
  let respuesta;
  try {
    respuesta = await fetch(`${API_BASE_URL}${ruta}`, {
      ...opciones,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (_) {
    throw new Error('No hay conexión con el servidor.');
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error || 'Error en el servidor');
  return datos;
}

export const autenticacionApi = {
  iniciarSesion: (payload) =>
    peticion('/api/autenticacion/iniciar-sesion', { method: 'POST', body: JSON.stringify(payload) }),
  registrar: (payload) =>
    peticion('/api/autenticacion/registro', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarZona: (usuarioId, zona) =>
    peticion(`/api/usuarios/${usuarioId}/zona`, { method: 'PATCH', body: JSON.stringify({ zona }) }),
  listarGestores: () => peticion('/api/autenticacion/gestores'),
};

export const centrosApi = {
  listar: ({ buscar = '', tipoResiduo = 'todos' } = {}) =>
    peticion(
      `/api/centros?buscar=${encodeURIComponent(buscar)}&tipoResiduo=${encodeURIComponent(tipoResiduo)}`
    ),
  crear: (payload) => peticion('/api/centros', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarDisponibilidad: (id, activo) =>
    peticion(`/api/centros/${id}/disponibilidad`, {
      method: 'PATCH',
      body: JSON.stringify({ activo }),
    }),
};

export const rutasApi = {
  listar: () => peticion('/api/rutas'),
  crear: (payload) => peticion('/api/rutas', { method: 'POST', body: JSON.stringify(payload) }),
  enviarTelemetria: (rutaId, latitud, longitud) =>
    peticion(`/api/rutas/${rutaId}/telemetria`, {
      method: 'POST',
      body: JSON.stringify({ latitud, longitud }),
    }),
};

export const solicitudesApi = {
  listar: ({ estado = 'todas' } = {}) =>
    peticion(`/api/solicitudes?estado=${encodeURIComponent(estado)}`),
  crear: (payload) =>
    peticion('/api/solicitudes', { method: 'POST', body: JSON.stringify(payload) }),
  actualizarEstado: (id, estado, ubicacionVivo, motivo) =>
    peticion(`/api/solicitudes/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado, ubicacionVivo, motivo }),
    }),
  asignarRuta: (id, rutaId, gestorId) =>
    peticion(`/api/solicitudes/${id}/asignar`, {
      method: 'PATCH',
      body: JSON.stringify({ rutaId, gestorId }),
    }),
};

// --- Adaptador para las pantallas que usan nombres en inglés (citizen / manager) ---

const RESIDUO_A_SERVIDOR = {
  recyclable: 'reciclable',
  organic: 'organico',
  non_recyclable: 'no_aprovechable',
};
const ESTADO_A_SERVIDOR = {
  pending: 'pendiente',
  in_progress: 'en_proceso',
  completed: 'atendida',
  cancelled: 'cancelada',
};
const ESTADO_A_CLIENTE = Object.fromEntries(
  Object.entries(ESTADO_A_SERVIDOR).map(([en, es]) => [es, en])
);
const ETIQUETAS_ESTADO = {
  pending: 'Pendiente',
  in_progress: 'En proceso',
  completed: 'Atendida',
  cancelled: 'Cancelada',
};
const CANTIDADES = {
  low: { label: 'Poca', range: 'Hasta 1 bolsa pequeña (<= 2 kg)' },
  medium: { label: 'Media', range: '2 a 3 bolsas (<= 8 kg)' },
  high: { label: 'Bastante', range: '4 bolsas o más (>= 20 kg o más)' },
};

// La tabla no tiene columna de cantidad: se guarda al inicio de "observaciones"
const PREFIJO_CANTIDAD = /^Cantidad: ([^—\n]+?) — ([^\n]*)(?:\n|$)/;

function aPickup(s) {
  const status = ESTADO_A_CLIENTE[s.estado] || 'pending';
  const match = PREFIJO_CANTIDAD.exec(s.observaciones || '');
  return {
    id: s.id,
    code: s.codigo,
    userId: s.ciudadanoId,
    citizenName: s.nombreCiudadano,
    managerId: s.gestorId,
    gestorId: s.gestorId,
    managerName: s.nombreGestor,
    routeId: s.rutaId,
    wasteType: s.tipoResiduo,
    wasteLabel: s.etiquetaResiduo,
    quantityLabel: match ? match[1] : '',
    quantityRange: match ? match[2] : 'No especificada',
    description: (s.observaciones || '').replace(PREFIJO_CANTIDAD, ''),
    zone: s.zona,
    address: s.direccion,
    reference: s.referencia,
    preferredDate: s.fechaPreferida,
    timeSlot: s.franjaHoraria,
    status,
    lat: s.latitud,
    lng: s.longitud,
    collectorLocation: s.ubicacionVivo
      ? { lat: s.ubicacionVivo.latitud, lng: s.ubicacionVivo.longitud }
      : null,
    createdAt: s.creadoEn,
    history: [{ status, label: ETIQUETAS_ESTADO[status], note: `Solicitud ${s.codigo}` }],
  };
}

export const pickupsApi = {
  create: async ({ userId, wasteType, quantityLevel, address, description, zone }) => {
    const cantidad = CANTIDADES[quantityLevel] || CANTIDADES.low;
    const creada = await solicitudesApi.crear({
      ciudadanoId: userId,
      tipoResiduo: RESIDUO_A_SERVIDOR[wasteType] || wasteType,
      direccion: address,
      zona: zone,
      observaciones: [`Cantidad: ${cantidad.label} — ${cantidad.range}`, (description || '').trim()]
        .filter(Boolean)
        .join('\n'),
    });
    return aPickup(creada);
  },
  list: async ({ status = 'all', userId, managerId } = {}) => {
    const estado = status === 'all' ? 'todas' : ESTADO_A_SERVIDOR[status] || status;
    const qs = `estado=${encodeURIComponent(estado)}${
      userId ? `&ciudadanoId=${encodeURIComponent(userId)}` : ''
    }${managerId ? `&gestorId=${encodeURIComponent(managerId)}` : ''}`;
    const res = await peticion(`/api/solicitudes?${qs}`);
    return { ...res, items: (res.items || []).map(aPickup) };
  },
  getById: async (id) => aPickup(await peticion(`/api/solicitudes/${id}`)),
  updateStatus: async (id, status, { reason } = {}) =>
    aPickup(
      await solicitudesApi.actualizarEstado(
        id,
        ESTADO_A_SERVIDOR[status] || status,
        undefined,
        reason
      )
    ),
};

export const metricasApi = {
  resumen: () => peticion('/api/metricas/resumen'),
  registrarEvento: (evento) =>
    peticion('/api/metricas/eventos', { method: 'POST', body: JSON.stringify({ evento }) }),
};

const ETIQUETAS_RESIDUO = {
  reciclable: 'Reciclable',
  organico: 'Orgánico',
  no_aprovechable: 'No aprovechable',
};

function aCenter(c) {
  return {
    id: c.id,
    name: c.nombre,
    address: c.direccion,
    zone: c.zona,
    schedule: c.horario,
    materials: (c.residuosAceptados || []).map((r) => ETIQUETAS_RESIDUO[r] || r),
    available: c.activo !== false,
    lat: c.latitud,
    lng: c.longitud,
  };
}

export const centersApi = {
  // zone: 'all' o nombre de zona. includeInactive: el panel admin necesita ver los inactivos
  list: async (zone = 'all', { includeInactive = false } = {}) => {
    const qs = `zona=${encodeURIComponent(zone === 'all' ? 'todas' : zone)}${
      includeInactive ? '&incluirInactivos=true' : ''
    }`;
    const res = await peticion(`/api/centros?${qs}`);
    return { items: (res.centros || []).map(aCenter) };
  },
  toggleAvailability: async (id, available) =>
    aCenter((await centrosApi.actualizarDisponibilidad(id, available)).centro),
};

export const metricsApi = {
  summary: async () => {
    const r = await metricasApi.resumen();
    return {
      ...r,
      kpis: {
        totalPickups: r.totalSolicitudes ?? 0,
        completedCount: r.solicitudesAtendidas ?? 0,
        inProgressCount: r.solicitudesEnProceso ?? 0,
        pendingCount: r.solicitudesPendientes ?? 0,
        totalKg: r.kgEstimados ?? 0,
      },
    };
  },
};

export const routesApi = {
  list: async () => {
    const res = await rutasApi.listar();
    return {
      items: (res.rutas || []).map((r) => ({
        id: r.id,
        name: r.nombre,
        zone: r.zona,
        status: r.estado,
        vehicleCode: r.codigoVehiculo,
        managerId: r.gestorId,
        assignedCount: r.solicitudesAsignadas,
      })),
    };
  },
};