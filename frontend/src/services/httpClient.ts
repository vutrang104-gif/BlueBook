import { ApiError, responseError } from './ApiError';

type RequestOptions = {
  fallbackMessage?: string | ((status: number) => string);
  useResponseMessage?: boolean;
};

export async function request<T>(url: string, init?: RequestInit, options: RequestOptions = {}): Promise<T> {
  const fallback = (status: number) => typeof options.fallbackMessage === 'function'
    ? options.fallbackMessage(status)
    : options.fallbackMessage ?? 'Không thể kết nối đến máy chủ';
  const headers = new Headers(init?.headers);
  if (typeof init?.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  let response: Response;
  let text: string;
  try {
    response = await fetch(url, { credentials: 'include', ...init, headers });
    if (response.status === 204 || response.status === 205) return undefined as T;
    text = await response.text();
  } catch (error) {
    if (init?.signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error;
    throw new ApiError(fallback(0), 0);
  }

  let data: unknown;
  if (text.trim()) {
    try { data = JSON.parse(text); }
    catch {
      if (response.ok) throw new ApiError('Phản hồi từ máy chủ không hợp lệ', response.status);
    }
  }
  if (!response.ok) {
    const body = data && typeof data === 'object' ? data : {};
    if (options.useResponseMessage === false) throw new ApiError(fallback(response.status), response.status);
    throw responseError(body, response.status, fallback(response.status));
  }
  return data as T;
}
