export class ApiError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: object | Blob;
  accessToken?: string;
  signal?: AbortSignal;
  browserSession?: boolean;
  browserId?: string;
  csrfToken?: string;
  acceptsNoContent?: boolean;
};

export async function apiRequest<T>(
  path: string,
  {
    body,
    accessToken,
    method = body ? 'POST' : 'GET',
    signal,
    browserSession,
    browserId,
    csrfToken,
    acceptsNoContent,
  }: Options = {},
): Promise<T> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': body instanceof Blob ? body.type : 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(browserSession ? { 'X-Netverse-Request': '1' } : {}),
      ...(browserId ? { 'X-Netverse-Browser': browserId } : {}),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  }).catch(() => {
    throw new ApiError('CLIENT.UNAVAILABLE');
  });
  if (acceptsNoContent && response.status === 204) return undefined as T;
  const envelope = (await response.json().catch(() => null)) as {
    code?: string;
    result?: T;
  } | null;
  if (!response.ok) {
    const fallback = response.status === 429 ? 'COMMON.RATE_LIMITED' : 'CLIENT.UNAVAILABLE';
    throw new ApiError(envelope?.code ?? fallback);
  }
  if (envelope?.code !== 'SUCCESS' || envelope.result == null) {
    throw new ApiError('CLIENT.UNAVAILABLE');
  }
  return envelope.result;
}
