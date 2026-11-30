export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api/${path}`, { method, credentials: 'same-origin', signal,
    headers: { 'Content-Type': 'application/json', 'X-Orbit-Request': '1' },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Không thể xử lý yêu cầu.'), { status: response.status });
  return data;
}
