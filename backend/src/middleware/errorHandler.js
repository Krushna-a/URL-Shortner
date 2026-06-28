// centralised error handler — keeps route files clean
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res
    .status(status)
    .json({ error: status < 500 ? err.message : "Something went wrong" });
}

module.exports = errorHandler;
