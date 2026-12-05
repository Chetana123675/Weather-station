function notFound(req, res, next) {
  const err = new Error(`Page not found: ${req.originalUrl}`);
  err.status = 404;
  next(err);
}

function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const message = status === 500 && process.env.NODE_ENV === 'production'
    ? 'Something went wrong on the server.' : err.message;
  if (status === 500) console.error(err);
  if (req.originalUrl.startsWith('/api') || req.accepts(['html', 'json']) === 'json')
    return res.status(status).json({ error: message });
  res.status(status).render('error', { title: `Error ${status}`, status, message });
}

module.exports = { notFound, errorHandler };
