function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err.message || err);
  const status = err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor',
    details: err.details || null,
  });
}

module.exports = errorHandler;
