/** Cliente de la API interna (/api/*). Lanza un Error con el mensaje del servidor si la respuesta falla. */
export async function api<T = any>(path: string, data?: unknown, opts: RequestInit & { raw?: boolean } = {}): Promise<T> {
  const { raw, ...init } = opts;
  const response = await fetch('/api/' + path, {
    ...init,
    method: data !== undefined ? 'POST' : init.method || 'GET',
    headers: { ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(init.headers || {}) },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });
  if (!response.ok) {
    let error: string | undefined;
    try { error = (await response.json()).error; } catch { /* sin cuerpo */ }
    throw new Error(error || 'No fue posible completar la operación.');
  }
  return (raw ? response : response.json()) as Promise<T>;
}

/** Descarga un archivo (Blob) con el nombre indicado. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
