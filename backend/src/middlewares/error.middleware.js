export function errorMiddleware(err, req, res, next) {
  const message = err?.message || 'Internal server error';
  const status = err?.status || 500;
  if (err?.stack) {
    console.error(err.stack);
  } else {
    console.error(message);
  }
  return res.status(status).json({ message });
}
