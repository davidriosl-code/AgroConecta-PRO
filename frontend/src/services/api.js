import axios from 'axios';
import { beginRequest, endRequest } from './requestFeedback';
const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/').replace(/\/+$/, '') + '/',
  timeout: 15000
});
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Token ${token}`;
  }
  beginRequest(config);
  return config;
});
function cleanText(value) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text || /<[^>]+>|<!doctype|\btraceback\b/i.test(text) || text.length > 350) return '';
  return text;
}
function validationText(value, depth = 0) {
  if (depth > 3 || value == null) return '';
  if (typeof value === 'string') return cleanText(value);
  if (Array.isArray(value)) return value.map(v => validationText(v, depth + 1)).filter(Boolean).slice(0, 5).join(' · ');
  if (typeof value === 'object') {
    return Object.entries(value).slice(0, 8).map(([k, v]) => {
      const msg = validationText(v, depth + 1);
      return msg ? ['detail', 'error', 'non_field_errors'].includes(k) ? msg : `${cleanText(k)}: ${msg}` : '';
    }).filter(Boolean).join(' · ');
  }
  return '';
}
export function errorText(err) {
  const status = err?.response?.status;
  const d = err?.response?.data;
  if (status === 404 && (typeof d === 'string' || !d || d instanceof Blob)) return 'El servicio solicitado no está disponible. Verifica que esté iniciado el backend PRO correcto.';
  if (status >= 500) return 'El servidor encontró un error. Revisa la terminal de Django e inténtalo nuevamente.';
  if (status === 401) return 'Tu sesión no es válida. Vuelve a iniciar sesión.';
  const msg = validationText(d);
  if (msg) return msg.slice(0, 450);
  if (status === 403) return 'No tienes permiso para realizar esta acción.';
  if (status === 404) return 'No se encontró el registro solicitado.';
  if (status) return `No se pudo completar la operación (HTTP ${status}).`;
  return 'No se pudo conectar con el servidor. Verifica que el backend esté activo.';
}
export async function loadIndependent(tasks, onError) {
  const results = await Promise.allSettled(tasks.map(async ([path, apply]) => {
    const res = await api.get(path);
    if (typeof res.data === 'string' && /<[^>]+>/i.test(res.data)) {
      throw Object.assign(new Error('Respuesta no válida'), {
        response: {
          status: 502
        }
      });
    }
    apply(res.data);
  }));
  const failed = results.flatMap((r, i) => r.status === 'rejected' ? [`${tasks[i][2] || tasks[i][0]}: ${errorText(r.reason)}`] : []);
  if (failed.length) onError(failed.join(' · ').slice(0, 650));
  return failed.length === 0;
}
api.interceptors.response.use(res => {
  endRequest(res.config);
  return res;
}, err => {
  endRequest(err.config, axios.isCancel(err) ? undefined : errorText(err), axios.isCancel(err));
  return Promise.reject(err);
});
export default api;
