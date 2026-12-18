export const applicationErrors = {
  BAD_REQUEST: [400, "Bad request."],
  VALIDATION_ERROR: [422, "Request validation failed."],
  UNAUTHORIZED: [401, "Authentication required."],
  FORBIDDEN: [403, "Access denied."],
  NOT_FOUND: [404, "Resource not found."],
  CONFLICT: [409, "Resource conflict."],
  INTERNAL_SERVER_ERROR: [500, "An unexpected error occurred."],
} as const;

export class ApplicationError extends Error {
  constructor(public readonly code: keyof typeof applicationErrors) { super(code); }
}

export function success<T>(data: T, requestId: string) {
  return { success: true as const, data, meta: { requestId } };
}

export function failure(code: keyof typeof applicationErrors, requestId: string) {
  return { success: false as const, error: { code, message: applicationErrors[code][1] }, meta: { requestId } };
}
