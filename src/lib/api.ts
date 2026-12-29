import { authFetch } from './firebase.ts';

async function parseResponse<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof (json as { error?: unknown }).error === 'string'
        ? (json as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return json as T;
}

export async function apiGet<T>(url: string): Promise<T> {
  const res = await authFetch(url);
  return parseResponse<T>(res);
}

export async function apiPublicGet<T>(url: string): Promise<T> {
  const res = await fetch(url);
  return parseResponse<T>(res);
}

export async function apiPost<T>(url: string, body?: unknown): Promise<T> {
  const res = await authFetch(url, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
  return parseResponse<T>(res);
}

export async function apiPut<T>(url: string, body?: unknown): Promise<T> {
  const res = await authFetch(url, {
    method: 'PUT',
    body: JSON.stringify(body ?? {}),
  });
  return parseResponse<T>(res);
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<T> {
  const res = await authFetch(url, {
    method: 'PATCH',
    body: JSON.stringify(body ?? {}),
  });
  return parseResponse<T>(res);
}

export async function apiDelete<T>(url: string): Promise<T> {
  const res = await authFetch(url, { method: 'DELETE' });
  return parseResponse<T>(res);
}

export async function apiUploadFile<T>(url: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await authFetch(url, {
    method: 'POST',
    body: formData,
  });
  return parseResponse<T>(res);
}
