import axios from 'axios';

const http = axios.create({
  baseURL: '/api/',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-Orbit-Request': '1' },
  responseType: 'text',
  validateStatus: () => true
});

export async function api(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await http.request({ url: path, method, data: body, signal });
  } catch (error) {
    if (axios.isCancel(error)) throw new DOMException('Request cancelled', 'AbortError');
    throw error;
  }
  const ok = response.status >= 200 && response.status < 300;
  let data = null;
  if (response.status !== 204) {
    try { data = JSON.parse(response.data); }
    catch {
      if (ok) throw Object.assign(new Error('Máy chủ trả về phản hồi không hợp lệ.'), { status: 502 });
      data = { error: 'Máy chủ trả về phản hồi không hợp lệ.' };
    }
  }
  if (!ok) {
    if (response.status === 401 && !path.startsWith('auth/')) window.dispatchEvent(new Event('orbit:session-expired'));
    throw Object.assign(new Error(data?.error || 'Không thể xử lý yêu cầu.'), { status: response.status });
  }
  return data;
}
