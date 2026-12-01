import { API_BASE_URL } from '../config/env';

async function peticion(ruta, opciones = {}) {
  const respuesta = await fetch(`${API_BASE_URL}${ruta}`, {
    headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) },
    ...opciones,
  });
  const datos = await respuesta.json();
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
  actualizarEstado: (id, estado, ubicacionVivo) =>
    peticion(`/api/solicitudes/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ estado, ubicacionVivo }),
    }),
  asignarRuta: (id, rutaId, gestorId) =>
    peticion(`/api/solicitudes/${id}/asignar`, {
      method: 'PATCH',
      body: JSON.stringify({ rutaId, gestorId }),
    }),
};

export const metricasApi = {
  resumen: () => peticion('/api/metricas/resumen'),
  registrarEvento: (evento) =>
    peticion('/api/metricas/eventos', { method: 'POST', body: JSON.stringify({ evento }) }),
};