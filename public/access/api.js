export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api/${path}`, { method, credentials: 'same-origin', signal,
    headers: { 'Content-Type': 'application/json', 'X-Orbit-Request': '1' },
    body: body === undefined ? undefined : JSON.stringify(body) });
  let data = null;
  if (response.status !== 204) {
    try { data = await response.json(); }
    catch {
      if (response.ok) throw Object.assign(new Error('Máy chủ trả về phản hồi không hợp lệ.'), { status: 502 });
      data = { error: 'Máy chủ trả về phản hồi không hợp lệ.' };
    }
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('auth/')) window.dispatchEvent(new CustomEvent('orbit:session-expired'));
    throw Object.assign(new Error(data?.error || 'Không thể xử lý yêu cầu.'), { status: response.status });
  }
  return data;
}
