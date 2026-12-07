export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
export function badRequest(message) {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}
export function notFound(message) {
  return new ApiError(404, 'NOT_FOUND', message);
}
export function conflict(code, message) {
  return new ApiError(409, code, message);
}
