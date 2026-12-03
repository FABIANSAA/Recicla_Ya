function errorHandler(err, req, res, next) {
  const status = err.statusCode || err.status || 500;
  console.error('[ERROR]', status === 500 ? err : err.message);
  res.status(status).json({
    // Los errores internos no se muestran al cliente: pueden revelar detalles de la base
    error: status === 500 ? 'Error interno del servidor' : err.message,
    details: err.details || null,
  });
}

module.exports = errorHandler;
