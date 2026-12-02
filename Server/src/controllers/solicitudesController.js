const pool = require('../db'); // Ajusta a tu conexión pg
const { validarTransicion } = require('../utils/reglasOperacion');
const { registrarEventoYNotificar } = require('../services/auditoriaService');

const ETIQUETAS_RESIDUO = {
  reciclable: 'Reciclable',
  organico: 'Orgánico',
  no_aprovechable: 'No aprovechable',
};

function normalizarEstado(estado) {
  const mapa = {
    pending: 'pendiente',
    pendiente: 'pendiente',
    assigned: 'asignada',
    asignada: 'asignada',
    in_progress: 'en_proceso',
    en_proceso: 'en_proceso',
    completed: 'atendida',
    atendida: 'atendida',
    cancelled: 'cancelada',
    cancelada: 'cancelada',
  };
  const clave = String(estado || '').trim().toLowerCase();
  return mapa[clave] || clave;
}

function formatearSolicitud(row) {
  if (!row) return null;
  const gestorId = row.gestor_id ?? row.gestorId ?? null;
  const ciudadanoId = row.ciudadano_id ?? row.ciudadanoId ?? null;
  const rutaId = row.ruta_id ?? row.rutaId ?? null;
  const tipoResiduo = row.tipo_residuo ?? row.tipoResiduo ?? null;

  return {
    ...row,
    id: row.id,
    codigo: row.codigo || `RCY-${row.id}`,
    ciudadanoId,
    nombreCiudadano: row.ciudadano_nombre ?? row.nombreCiudadano ?? null,
    gestorId,
    gestor_id: gestorId,
    nombreGestor: row.gestor_nombre ?? row.nombreGestor ?? null,
    rutaId,
    tipoResiduo,
    etiquetaResiduo:
      row.etiquetaResiduo || ETIQUETAS_RESIDUO[String(tipoResiduo || '').toLowerCase()] || tipoResiduo,
    cantidadEstimada: row.cantidad_estimada ?? row.cantidadEstimada ?? '',
    creadoEn: row.creada_en ?? row.creadoEn ?? null,
    actualizadaEn: row.actualizada_en ?? row.actualizadaEn ?? null,
  };
}

async function resolverUsuario(req) {
  if (req.usuario && req.usuario.id) {
    return req.usuario;
  }

  const headerUserId =
    req.headers['x-user-id'] ||
    req.headers['x-usuario-id'] ||
    req.body?.ciudadanoId ||
    req.body?.ciudadano_id ||
    req.query?.ciudadanoId ||
    null;

  if (!headerUserId) return null;

  const { rows } = await pool.query(
    `SELECT id, nombre, correo, rol, zona, activo, permisos
     FROM usuarios
     WHERE id::text = $1`,
    [String(headerUserId)]
  );

  const usuario = rows[0] || null;
  if (usuario) {
    req.usuario = usuario;
  }
  return usuario;
}

// 1. CREAR SOLICITUD (Ciudadano o Admin)
async function crearSolicitud(req, res) {
  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({
        error: 'No se pudo identificar un usuario activo para crear la solicitud.',
      });
    }

    const {
      tipo_residuo,
      tipoResiduo,
      cantidad_estimada,
      cantidadEstimada,
      direccion,
      zona,
      observaciones,
      punto_id,
      puntoId,
      ciudadano_id,
      ciudadanoId,
    } = req.body || {};

    const tipoFinal = tipo_residuo || tipoResiduo;
    const cantidadFinal = cantidad_estimada ?? cantidadEstimada ?? '';
    const puntoFinal = punto_id ?? puntoId ?? null;
    const ciudadanoFinal =
      actor.rol === 'administrador' && (ciudadano_id || ciudadanoId)
        ? ciudadano_id || ciudadanoId
        : actor.id;

    if (!tipoFinal || !direccion || !zona) {
      return res.status(400).json({
        error: 'Tipo de residuo, dirección y zona son obligatorios.',
      });
    }

    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO solicitudes
        (ciudadano_id, punto_id, tipo_residuo, cantidad_estimada, direccion, zona, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        ciudadanoFinal,
        puntoFinal,
        tipoFinal,
        cantidadFinal,
        String(direccion).trim(),
        String(zona).trim(),
        observaciones || '',
      ]
    );
    const solicitud = formatearSolicitud(rows[0]);

    const admins = await client.query(
      `SELECT id FROM usuarios WHERE rol = 'administrador' AND activo = TRUE`
    );

    const destinatarios = [
      {
        usuarioId: ciudadanoFinal,
        tipo: 'creacion',
        titulo: `Solicitud #${solicitud.id} creada`,
        mensaje: `Tu solicitud de ${tipoFinal} en ${zona} fue registrada y está pendiente de asignación.`,
      },
      ...admins.rows.map((a) => ({
        usuarioId: a.id,
        tipo: 'creacion',
        titulo: `Nueva solicitud #${solicitud.id} (${zona})`,
        mensaje: `Se registró una solicitud de ${tipoFinal} pendiente de asignar a un gestor.`,
      })),
    ];

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: solicitud.id,
      solicitudId: solicitud.id,
      actorId: actor.id,
      accion: 'CREACION',
      estadoNuevo: 'pendiente',
      detalle: `Solicitud creada por usuario #${actor.id} (${tipoFinal} - ${zona})`,
      destinatarios,
    });

    await client.query('COMMIT');
    return res.status(201).json({ solicitud, ...solicitud });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('[POST /api/solicitudes] Error:', err);
    return res.status(500).json({
      error: 'Error al crear la solicitud.',
      detalle: err.message,
      codigo: err.code,
    });
  } finally {
    client.release();
  }
}

// 2. ELIMINAR / CANCELAR SOLICITUD (Conserva el registro en BD e historial)
async function eliminarSolicitud(req, res) {
  const { id } = req.params;
  const { motivo } = req.body || {};

  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    await client.query('BEGIN');

    const { rows } = await client.query(`SELECT * FROM solicitudes WHERE id = $1 FOR UPDATE`, [id]);
    const sol = rows[0];
    if (!sol || sol.eliminada) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }

    if (actor.rol === 'ciudadano') {
      if (String(sol.ciudadano_id) !== String(actor.id)) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'No puedes eliminar solicitudes de otro usuario.' });
      }
      if (sol.estado !== 'pendiente') {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Solo puedes eliminar solicitudes en estado pendiente.' });
      }
    }

    const updated = await client.query(
      `UPDATE solicitudes
       SET eliminada = TRUE,
           estado = 'cancelada',
           motivo_eliminacion = $1,
           actualizada_en = NOW()
       WHERE id = $2
       RETURNING *`,
      [motivo || 'Eliminada por el usuario', id]
    );

    const solicitudActualizada = formatearSolicitud(updated.rows[0]);

    const destinatarios = [
      {
        usuarioId: sol.ciudadano_id,
        tipo: 'eliminacion',
        titulo: `Solicitud #${sol.id} eliminada`,
        mensaje: `La solicitud #${sol.id} fue cancelada/eliminada. El registro permanece en tu historial.`,
      },
    ];
    if (sol.gestor_id) {
      destinatarios.push({
        usuarioId: sol.gestor_id,
        tipo: 'eliminacion',
        titulo: `Solicitud #${sol.id} cancelada`,
        mensaje: `La solicitud #${sol.id} asignada a tu ruta fue eliminada.`,
      });
    }

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: sol.id,
      solicitudId: sol.id,
      actorId: actor.id,
      accion: 'ELIMINACION',
      estadoAnterior: sol.estado,
      estadoNuevo: 'cancelada',
      detalle: `Solicitud eliminada por usuario #${actor.id}. Motivo: ${motivo || 'Sin especificar'}`,
      destinatarios,
    });

    await client.query('COMMIT');
    return res.json({
      mensaje: 'Solicitud eliminada y conservada en historial.',
      solicitud: solicitudActualizada,
    });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('[DELETE /api/solicitudes/:id] Error:', err);
    return res.status(500).json({
      error: 'Error al eliminar solicitud.',
      detalle: err.message,
      codigo: err.code,
    });
  } finally {
    client.release();
  }
}

// 3. ASIGNAR SOLICITUD A GESTOR AMBIENTAL ACTIVO (Admin / Rol autorizado)
async function asignarGestor(req, res) {
  const { id } = req.params;
  const gestorIdInput = req.body?.gestor_id || req.body?.gestorId;
  const estadoSolicitado = normalizarEstado(req.body?.estado || 'en_proceso');
  const estadoDestino = estadoSolicitado === 'pendiente' ? 'en_proceso' : estadoSolicitado;

  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }
    const adminId = actor.id;

    if (!gestorIdInput) {
      return res.status(400).json({ error: 'Debes indicar el gestor a asignar.' });
    }

    await client.query('BEGIN');

    const gestorRes = await client.query(
      `SELECT id, nombre, rol, activo FROM usuarios WHERE id::text = $1`,
      [String(gestorIdInput)]
    );
    const gestor = gestorRes.rows[0];
    if (!gestor || gestor.rol !== 'gestor' || gestor.activo === false) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'El gestor seleccionado no existe, no tiene rol gestor o está inactivo.',
      });
    }

    const solRes = await client.query(`SELECT * FROM solicitudes WHERE id = $1 FOR UPDATE`, [id]);
    const sol = solRes.rows[0];
    if (!sol || sol.eliminada) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }

    const transicionValida =
      sol.estado === estadoDestino ||
      validarTransicion(sol.estado, estadoDestino) ||
      validarTransicion(sol.estado, 'asignada');

    if (!transicionValida) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `No se puede asignar desde el estado "${sol.estado}" a "${estadoDestino}".`,
      });
    }

    const updated = await client.query(
      `UPDATE solicitudes
       SET gestor_id = $1, estado = $2, actualizada_en = NOW()
       WHERE id = $3
       RETURNING *`,
      [gestor.id, estadoDestino, id]
    );

    const solicitudActualizada = formatearSolicitud({
      ...updated.rows[0],
      gestor_nombre: gestor.nombre,
    });

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: sol.id,
      solicitudId: sol.id,
      actorId: adminId,
      accion: 'ASIGNACION',
      estadoAnterior: sol.estado,
      estadoNuevo: estadoDestino,
      detalle: `Solicitud #${sol.id} asignada al gestor ${gestor.nombre} (#${gestor.id})`,
      destinatarios: [
        {
          usuarioId: gestor.id,
          tipo: 'asignacion',
          titulo: `Nueva recolección asignada (#${sol.id})`,
          mensaje: `Se te asignó la solicitud #${sol.id} en ${sol.zona} (${sol.direccion}).`,
        },
        {
          usuarioId: sol.ciudadano_id,
          tipo: 'asignacion',
          titulo: `Gestor asignado a solicitud #${sol.id}`,
          mensaje: `El gestor ambiental ${gestor.nombre} atenderá tu solicitud en ${sol.zona}.`,
        },
      ],
    });

    await client.query('COMMIT');
    return res.json({ solicitud: solicitudActualizada, ...solicitudActualizada });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('[PATCH /api/solicitudes/:id/asignar] Error:', err);
    return res.status(500).json({
      error: 'Error al asignar gestor.',
      detalle: err.message,
      codigo: err.code,
    });
  } finally {
    client.release();
  }
}

// 4. ACTUALIZAR ESTADO SEGÚN FLUJO CONFIGURADO (Gestor / Admin)
async function actualizarEstadoSolicitud(req, res) {
  const { id } = req.params;
  const nuevoEstado = normalizarEstado(req.body?.nuevo_estado || req.body?.estado);
  const nota = req.body?.nota || '';

  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    if (!nuevoEstado) {
      return res.status(400).json({ error: 'Debes indicar el nuevo estado.' });
    }

    await client.query('BEGIN');

    const solRes = await client.query(`SELECT * FROM solicitudes WHERE id = $1 FOR UPDATE`, [id]);
    const sol = solRes.rows[0];
    if (!sol || sol.eliminada) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }

    if (actor.rol === 'gestor' && String(sol.gestor_id) !== String(actor.id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Esta solicitud no está asignada a tu usuario.' });
    }

    if (sol.estado !== nuevoEstado && !validarTransicion(sol.estado, nuevoEstado)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `Transición inválida de "${sol.estado}" a "${nuevoEstado}".`,
      });
    }

    const esCierre = nuevoEstado === 'cerrada' || nuevoEstado === 'atendida';
    const updated = await client.query(
      `UPDATE solicitudes
       SET estado = $1,
           actualizada_en = NOW(),
           cerrada_en = CASE WHEN $2 THEN NOW() ELSE cerrada_en END
       WHERE id = $3
       RETURNING *`,
      [nuevoEstado, esCierre, id]
    );

    const solicitudActualizada = formatearSolicitud(updated.rows[0]);
    const tipoNotif = esCierre ? 'cierre' : 'estado';
    const accion = esCierre ? 'CIERRE' : 'CAMBIO_ESTADO';

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: sol.id,
      solicitudId: sol.id,
      actorId: actor.id,
      accion,
      estadoAnterior: sol.estado,
      estadoNuevo: nuevoEstado,
      detalle: `Estado cambió de ${sol.estado} a ${nuevoEstado}. ${nota}`.trim(),
      destinatarios: [
        {
          usuarioId: sol.ciudadano_id,
          tipo: tipoNotif,
          titulo: esCierre
            ? `Solicitud #${sol.id} cerrada`
            : `Solicitud #${sol.id}: ${nuevoEstado.replace('_', ' ')}`,
          mensaje: `Tu solicitud #${sol.id} pasó a estado "${nuevoEstado}". ${nota}`.trim(),
        },
      ],
    });

    await client.query('COMMIT');
    return res.json({ solicitud: solicitudActualizada, ...solicitudActualizada });
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {}
    console.error('[PATCH /api/solicitudes/:id/estado] Error:', err);
    return res.status(500).json({
      error: 'Error al actualizar estado.',
      detalle: err.message,
      codigo: err.code,
    });
  } finally {
    client.release();
  }
}

// 5. CONSULTAR SOLICITUDES, DETALLE, HISTORIAL Y NOTIFICACIONES PENDIENTES
async function listarSolicitudes(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    const { incluirEliminadas, estado } = req.query;
    const condiciones = [];
    const params = [];

    if (actor.rol === 'ciudadano') {
      params.push(actor.id);
      condiciones.push(`s.ciudadano_id = $${params.length}`);
    } else if (actor.rol === 'gestor') {
      params.push(actor.id);
      condiciones.push(`s.gestor_id = $${params.length}`);
    }

    const estadoNormalizado = normalizarEstado(estado);
    if (estado && estadoNormalizado !== 'todas' && estadoNormalizado !== 'all') {
      params.push(estadoNormalizado);
      condiciones.push(`s.estado = $${params.length}`);
    }

    if (incluirEliminadas !== 'true') {
      condiciones.push(`s.eliminada = FALSE`);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT s.*,
              c.nombre AS ciudadano_nombre,
              g.nombre AS gestor_nombre
       FROM solicitudes s
       JOIN usuarios c ON c.id = s.ciudadano_id
       LEFT JOIN usuarios g ON g.id = s.gestor_id
       ${where}
       ORDER BY s.creada_en DESC`,
      params
    );
    const items = rows.map(formatearSolicitud);
    return res.json({ items, total: items.length });
  } catch (err) {
    console.error('[GET /api/solicitudes] Error:', err);
    return res.status(500).json({ error: 'Error al listar solicitudes.', detalle: err.message });
  }
}

async function obtenerSolicitudPorId(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    const { id } = req.params;
    const { rows } = await pool.query(
      `SELECT s.*,
              c.nombre AS ciudadano_nombre,
              g.nombre AS gestor_nombre
       FROM solicitudes s
       JOIN usuarios c ON c.id = s.ciudadano_id
       LEFT JOIN usuarios g ON g.id = s.gestor_id
       WHERE s.id::text = $1 AND s.eliminada = FALSE`,
      [String(id)]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }

    const sol = formatearSolicitud(rows[0]);
    return res.json({ solicitud: sol, ...sol });
  } catch (err) {
    console.error('[GET /api/solicitudes/:id] Error:', err);
    return res.status(500).json({ error: 'Error al consultar solicitud.', detalle: err.message });
  }
}

async function obtenerHistorial(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    const { solicitudId } = req.query;
    const params = [];
    const filtros = [];

    if (solicitudId) {
      params.push(solicitudId);
      filtros.push(`h.solicitud_id = $${params.length}`);
    }

    if (actor.rol !== 'administrador') {
      params.push(actor.id);
      filtros.push(
        `(h.usuario_actor_id = $${params.length} OR s.ciudadano_id = $${params.length} OR s.gestor_id = $${params.length})`
      );
    }

    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT h.*, u.nombre AS actor_nombre, u.rol AS actor_rol
       FROM historial_eventos h
       LEFT JOIN usuarios u ON u.id = h.usuario_actor_id
       LEFT JOIN solicitudes s ON s.id = h.solicitud_id
       ${where}
       ORDER BY h.creado_en DESC
       LIMIT 100`,
      params
    );
    return res.json({ items: rows });
  } catch (err) {
    console.error('[GET /api/historial] Error:', err);
    return res.status(500).json({ error: 'Error al obtener historial.', detalle: err.message });
  }
}

async function listarNotificacionesPendientes(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    const { rows } = await pool.query(
      `SELECT * FROM notificaciones
       WHERE usuario_id = $1 AND leida = FALSE
       ORDER BY creada_en DESC`,
      [actor.id]
    );
    return res.json({ items: rows, totalPendientes: rows.length });
  } catch (err) {
    console.error('[GET /api/notificaciones/pendientes] Error:', err);
    return res.status(500).json({
      error: 'Error al consultar notificaciones pendientes.',
      detalle: err.message,
    });
  }
}

async function marcarNotificacionLeida(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    const { id } = req.params;
    await pool.query(
      `UPDATE notificaciones SET leida = TRUE WHERE id = $1 AND usuario_id = $2`,
      [id, actor.id]
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error('[PATCH /api/notificaciones/:id/leer] Error:', err);
    return res.status(500).json({
      error: 'Error al marcar notificación como leída.',
      detalle: err.message,
    });
  }
}

module.exports = {
  crearSolicitud,
  eliminarSolicitud,
  asignarGestor,
  actualizarEstadoSolicitud,
  listarSolicitudes,
  obtenerSolicitudPorId,
  obtenerHistorial,
  listarNotificacionesPendientes,
  marcarNotificacionLeida,
};