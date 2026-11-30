import { HttpError } from '../utils/httpError.js';
import { config } from '../config.js';

// Any path that no route matched.
export function notFound(req, res, next) {
  next(new HttpError(404, 'NOT_FOUND', `No endpoint for ${req.method} ${req.path}`));
}

// Turns every error into the standard format from docs/06-api-contract.md:
// { "error": { "code": "...", "message": "..." } }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }

  // Bad JSON in the request body.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON.' } });
  }

  // Request body bigger than the limit set in app.js.
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'That upload is too large.' } });
  }

  console.error(err);
  const message = config.nodeEnv === 'production' ? 'Something went wrong on the server.' : err.message;
  return res.status(500).json({ error: { code: 'SERVER_ERROR', message } });
}
