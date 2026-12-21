/** One error shape for the whole client, mirroring the API's {"error": {code, message, details}}. */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;
  readonly retryAfter: number | null;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown>,
    retryAfter: number | null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

/** The request never reached the server (offline, DNS, connection reset). */
export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super('network unavailable', { cause });
    this.name = 'NetworkError';
  }
}

interface ErrorBody {
  error?: { code?: unknown; message?: unknown; details?: unknown };
}

export function toApiError(response: Response, body: unknown): ApiError {
  const error = (body as ErrorBody | null | undefined)?.error;
  const code =
    typeof error?.code === 'string' ? error.code : response.status >= 500 ? 'internal_error' : 'http_error';
  const message = typeof error?.message === 'string' ? error.message : '';
  const details =
    error?.details && typeof error.details === 'object' ? (error.details as Record<string, unknown>) : {};
  const retry = Number(response.headers.get('retry-after'));
  return new ApiError(
    response.status,
    code,
    message,
    details,
    Number.isFinite(retry) && retry > 0 ? retry : null,
  );
}

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
