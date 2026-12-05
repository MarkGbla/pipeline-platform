/** Client-side call to our API (JSON, or FormData for uploads). Throws ApiError with the stable error code. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
  }
}

export async function api<T = unknown>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  // FormData (file uploads) goes as-is so the browser sets the multipart boundary.
  const form = init?.body instanceof FormData;
  const res = await fetch(url, {
    method: init?.method ?? 'GET',
    headers: init?.body === undefined || form ? undefined : { 'content-type': 'application/json' },
    body: init?.body === undefined ? undefined : form ? (init.body as FormData) : JSON.stringify(init.body),
  });
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.error?.code ?? 'request.failed', res.status);
  return json as T;
}
