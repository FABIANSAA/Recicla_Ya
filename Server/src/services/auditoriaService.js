async function registrarEventoYNotificar(
  client,
  {
    entidad = 'solicitud',
    entidadId,
    solicitudId = null,
    actorId,
    accion,
    estadoAnterior = null,
    estadoNuevo = null,
    detalle,
    metadata = {},
    destinatarios = [], // [{ usuarioId, tipo, titulo, mensaje }]
  }
) {
  await client.query(
    `INSERT INTO historial_eventos
      (entidad, entidad_id, solicitud_id, usuario_actor_id, accion, estado_anterior, estado_nuevo, detalle, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      entidad,
      entidadId,
      solicitudId,
      actorId,
      accion,
      estadoAnterior,
      estadoNuevo,
      detalle,
      JSON.stringify(metadata),
    ]
  );

  for (const dest of destinatarios) {
    if (!dest.usuarioId) continue;
    await client.query(
      `INSERT INTO notificaciones (usuario_id, solicitud_id, tipo, titulo, mensaje)
       VALUES ($1, $2, $3, $4, $5)`,
      [dest.usuarioId, solicitudId, dest.tipo, dest.titulo, dest.mensaje]
    );
  }
}

module.exports = { registrarEventoYNotificar };