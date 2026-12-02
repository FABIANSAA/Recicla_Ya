const pool = require('../db');
const { registrarEventoYNotificar } = require('../services/auditoriaService');

// Flujo flexible para el gestor: puede ir paso a paso o marcar recolectada y cerrar de una vez
const TRANSICIONES_GESTOR = {
  asignada: ['en_camino', 'recolectada', 'cerrada'],
  en_camino: ['recolectada', 'cerrada'],
  recolectada: ['cerrada'],
  cerrada: [],
  cancelada: [],
};

async function resolverUsuario(req) {
  if (req.usuario && req.usuario.id) return req.usuario;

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
  if (usuario) req.usuario = usuario;
  return usuario;
}

// 1. CIUDADANO CREA SOLICITUD -> Notifica al Administrador y al Ciudadano
async function crearSolicitud(req, res) {
  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({ error: 'Usuario no autenticado o inactivo.' });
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
    const solicitud = rows[0];

    // Notificar a todos los administradores activos
    const admins = await client.query(
      `SELECT id FROM usuarios WHERE rol = 'administrador' AND activo = TRUE`
    );

    const destinatarios = [
      {
        usuarioId: ciudadanoFinal,
        tipo: 'creacion',
        titulo: `Solicitud #${solicitud.id} registrada`,
        mensaje: `Tu solicitud de ${tipoFinal} en ${zona} fue creada y está pendiente de asignación.`,
      },
      ...admins.rows.map((a) => ({
        usuarioId: a.id,
        tipo: 'creacion',
        titulo: `Nueva solicitud #${solicitud.id} de ${actor.nombre || 'Ciudadano'}`,
        mensaje: `Solicitud de ${tipoFinal} en ${direccion} (${zona}) pendiente por asignar gestor.`,
      })),
    ];

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: solicitud.id,
      solicitudId: solicitud.id,
      actorId: actor.id,
      accion: 'CREACION',
      estadoNuevo: 'pendiente',
      detalle: `Solicitud creada por ${actor.nombre || actor.id} (${tipoFinal} - ${zona})`,
      destinatarios,
    });

    await client.query('COMMIT');
    return res.status(201).json({ solicitud, ...solicitud });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    console.error('[POST /api/solicitudes]', err);
    return res.status(500).json({ error: 'Error al crear la solicitud.', detalle: err.message });
  } finally {
    client.release();
  }
}

// 2. CIUDADANO ELIMINA SOLICITUD -> Se conserva en BD y notifica al Administrador (y Gestor si tenía)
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
        return res.status(400).json({ error: 'Solo puedes eliminar solicitudes que aún estén pendientes.' });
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
      [motivo || 'Eliminada por el ciudadano', id]
    );

    const admins = await client.query(
      `SELECT id FROM usuarios WHERE rol = 'administrador' AND activo = TRUE`
    );

    const destinatarios = [
      {
        usuarioId: sol.ciudadano_id,
        tipo: 'eliminacion',
        titulo: `Solicitud #${sol.id} eliminada`,
        mensaje: `Cancelaste tu solicitud #${sol.id}. El registro permanece en tu historial.`,
      },
      ...admins.rows.map((a) => ({
        usuarioId: a.id,
        tipo: 'eliminacion',
        titulo: `Solicitud #${sol.id} eliminada por ciudadano`,
        mensaje: `${actor.nombre || 'Un ciudadano'} eliminó la solicitud #${sol.id} (${sol.tipo_residuo} - ${sol.zona}).`,
      })),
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
      detalle: `Solicitud #${sol.id} eliminada por ${actor.nombre || actor.id}. Motivo: ${motivo || 'Sin especificar'}`,
      destinatarios,
    });

    await client.query('COMMIT');
    return res.json({ mensaje: 'Solicitud eliminada.', solicitud: updated.rows[0] });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    console.error('[DELETE /api/solicitudes/:id]', err);
    return res.status(500).json({ error: 'Error al eliminar solicitud.', detalle: err.message });
  } finally {
    client.release();
  }
}

// 3. ADMINISTRADOR ASIGNA GESTOR ACTIVO -> Notifica al Gestor y al Ciudadano
async function asignarGestor(req, res) {
  const { id } = req.params;
  const gestorIdInput = req.body?.gestor_id || req.body?.gestorId;

  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }
    if (!gestorIdInput) {
      return res.status(400).json({ error: 'Debes seleccionar un gestor ambiental.' });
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
        error: 'El gestor seleccionado no existe, no es gestor o está inactivo.',
      });
    }

    const solRes = await client.query(`SELECT * FROM solicitudes WHERE id = $1 FOR UPDATE`, [id]);
    const sol = solRes.rows[0];
    if (!sol || sol.eliminada) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Solicitud no encontrada o ya fue eliminada.' });
    }

    if (!['pendiente', 'asignada'].includes(sol.estado)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `No se puede asignar en estado "${sol.estado}".` });
    }

    const updated = await client.query(
      `UPDATE solicitudes
       SET gestor_id = $1, estado = 'asignada', actualizada_en = NOW()
       WHERE id = $2
       RETURNING *`,
      [gestor.id, id]
    );

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: sol.id,
      solicitudId: sol.id,
      actorId: actor.id,
      accion: 'ASIGNACION',
      estadoAnterior: sol.estado,
      estadoNuevo: 'asignada',
      detalle: `Solicitud #${sol.id} asignada al gestor ${gestor.nombre}`,
      destinatarios: [
        {
          usuarioId: gestor.id,
          tipo: 'asignacion',
          titulo: `Nueva solicitud asignada (#${sol.id})`,
          mensaje: `El administrador te asignó la recolección #${sol.id} en ${sol.direccion} (${sol.zona}) - ${sol.tipo_residuo}.`,
        },
        {
          usuarioId: sol.ciudadano_id,
          tipo: 'asignacion',
          titulo: `Tu solicitud #${sol.id} ya tiene gestor asignado`,
          mensaje: `El gestor ambiental ${gestor.nombre} fue asignado para recoger tu solicitud en ${sol.zona}.`,
        },
      ],
    });

    await client.query('COMMIT');
    return res.json({ solicitud: updated.rows[0] });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    console.error('[PATCH /api/solicitudes/:id/asignar]', err);
    return res.status(500).json({ error: 'Error al asignar gestor.', detalle: err.message });
  } finally {
    client.release();
  }
}

// 4. GESTOR ACTUALIZA ESTADO (Cuando marca recolectada -> queda como CERRADA y notifica al Ciudadano y Admin)
async function actualizarEstadoSolicitud(req, res) {
  const { id } = req.params;
  const estadoSolicitado = req.body?.nuevo_estado || req.body?.estado;
  const nota = req.body?.nota || '';

  const client = await pool.connect();
  try {
    const actor = await resolverUsuario(req);
    if (!actor || actor.activo === false) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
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

    // Si el gestor marca "recolectada" o "completada", se cierra automáticamente como "cerrada"
    const estadoFinal =
      estadoSolicitado === 'recolectada' || estadoSolicitado === 'completada'
        ? 'cerrada'
        : estadoSolicitado;

    const permitidos = TRANSICIONES_GESTOR[sol.estado] || [];
    if (!permitidos.includes(estadoFinal)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `No se puede pasar de "${sol.estado}" a "${estadoFinal}".`,
      });
    }

    const esCierre = estadoFinal === 'cerrada';
    const updated = await client.query(
      `UPDATE solicitudes
       SET estado = $1,
           actualizada_en = NOW(),
           cerrada_en = CASE WHEN $2 THEN NOW() ELSE cerrada_en END
       WHERE id = $3
       RETURNING *`,
      [estadoFinal, esCierre, id]
    );

    const admins = await client.query(
      `SELECT id FROM usuarios WHERE rol = 'administrador' AND activo = TRUE`
    );

    const destinatarios = [
      {
        usuarioId: sol.ciudadano_id,
        tipo: esCierre ? 'cierre' : 'estado',
        titulo: esCierre
          ? `¡Recolección completada y cerrada! (#${sol.id})`
          : `Actualización solicitud #${sol.id}: ${estadoFinal.replace('_', ' ')}`,
        mensaje: esCierre
          ? `El gestor ${actor.nombre || ''} recolectó tus residuos de la solicitud #${sol.id}. La solicitud ya aparece como cerrada.`
          : `Tu solicitud #${sol.id} pasó a estado "${estadoFinal.replace('_', ' ')}".`,
      },
      ...(esCierre
        ? admins.rows.map((a) => ({
            usuarioId: a.id,
            tipo: 'cierre',
            titulo: `Solicitud #${sol.id} recolectada y cerrada`,
            mensaje: `El gestor ${actor.nombre || ''} completó y cerró la solicitud #${sol.id} en ${sol.zona}.`,
          }))
        : []),
    ];

    await registrarEventoYNotificar(client, {
      entidad: 'solicitud',
      entidadId: sol.id,
      solicitudId: sol.id,
      actorId: actor.id,
      accion: esCierre ? 'CIERRE' : 'CAMBIO_ESTADO',
      estadoAnterior: sol.estado,
      estadoNuevo: estadoFinal,
      detalle: esCierre
        ? `Recolectada y cerrada por gestor ${actor.nombre || actor.id}. ${nota}`.trim()
        : `Estado cambió de ${sol.estado} a ${estadoFinal}. ${nota}`.trim(),
      destinatarios,
    });

    await client.query('COMMIT');
    return res.json({ solicitud: updated.rows[0] });
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    console.error('[PATCH /api/solicitudes/:id/estado]', err);
    return res.status(500).json({ error: 'Error al actualizar estado.', detalle: err.message });
  } finally {
    client.release();
  }
}

// 5. LISTAR SOLICITUDES SEGÚN ROL
async function listarSolicitudes(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) return res.status(401).json({ error: 'Usuario no autenticado.' });

    const { incluirEliminadas } = req.query;
    const condiciones = [];
    const params = [];

    if (actor.rol === 'ciudadano') {
      params.push(actor.id);
      condiciones.push(`s.ciudadano_id = $${params.length}`);
      if (incluirEliminadas !== 'true') {
        condiciones.push(`s.eliminada = FALSE`);
      }
    } else if (actor.rol === 'gestor') {
      params.push(actor.id);
      condiciones.push(`s.gestor_id = $${params.length}`);
      condiciones.push(`s.eliminada = FALSE`);
    }
    // El administrador ve TODAS (pendientes, asignadas, cerradas y eliminadas por ciudadanos)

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
    return res.json({ items: rows });
  } catch (err) {
    console.error('[GET /api/solicitudes]', err);
    return res.status(500).json({ error: 'Error al listar solicitudes.', detalle: err.message });
  }
}

async function obtenerHistorial(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) return res.status(401).json({ error: 'Usuario no autenticado.' });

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
    console.error('[GET /api/historial]', err);
    return res.status(500).json({ error: 'Error al obtener historial.', detalle: err.message });
  }
}

async function listarNotificacionesPendientes(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) return res.status(401).json({ error: 'Usuario no autenticado.' });

    const { rows } = await pool.query(
      `SELECT * FROM notificaciones
       WHERE usuario_id = $1 AND leida = FALSE
       ORDER BY creada_en DESC`,
      [actor.id]
    );
    return res.json({ items: rows, totalPendientes: rows.length });
  } catch (err) {
    console.error('[GET /api/notificaciones/pendientes]', err);
    return res.status(500).json({ error: 'Error al consultar notificaciones.', detalle: err.message });
  }
}

async function marcarNotificacionLeida(req, res) {
  try {
    const actor = await resolverUsuario(req);
    if (!actor) return res.status(401).json({ error: 'Usuario no autenticado.' });

    const { id } = req.params;
    await pool.query(
      `UPDATE notificaciones SET leida = TRUE WHERE id = $1 AND usuario_id = $2`,
      [id, actor.id]
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error('[PATCH /api/notificaciones/:id/leer]', err);
    return res.status(500).json({ error: 'Error al marcar notificación.', detalle: err.message });
  }
}

module.exports = {
  crearSolicitud,
  eliminarSolicitud,
  asignarGestor,
  actualizarEstadoSolicitud,
  listarSolicitudes,
  obtenerHistorial,
  listarNotificacionesPendientes,
  marcarNotificacionLeida,
};