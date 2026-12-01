import { API_URL } from '../config/env';
import { readCache, saveCache } from '../services/offlineCache';

export async function apiRequest(path, { method = 'GET', body, cacheKey, retries = 2 } = {}) {
  const url = `${API_URL}${path}`;
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err = new Error(data.error || `Error HTTP ${response.status}`);
        err.status = response.status;
        throw err;
      }

      if (method === 'GET' && cacheKey) {
        saveCache(cacheKey, data);
      }
      return data;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }

  if (method === 'GET' && cacheKey) {
    const cached = readCache(cacheKey);
    if (cached) {
      return { ...cached, _fromCache: true };
    }
  }

  throw lastError || new Error('Sin conexión con el servidor');
}
