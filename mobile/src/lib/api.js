import Constants from 'expo-constants';
import * as storage from './storage';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  Constants.expoConfig?.extra?.apiUrl ||
  'https://apis.toshacity.co.ke/api'
).replace(/\/$/, '');

const KEYS = {
  access: 'toshacity-owner.access',
  refresh: 'toshacity-owner.refresh',
  user: 'toshacity-owner.user',
};

let session = { accessToken: null, refreshToken: null, user: null };
let refreshing = null;
const listeners = new Set();

export function onSessionChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  listeners.forEach((l) => l(session));
}

export async function loadSession() {
  const [accessToken, refreshToken, user] = await Promise.all([
    storage.getItem(KEYS.access),
    storage.getItem(KEYS.refresh),
    storage.getItem(KEYS.user),
  ]);
  session = { accessToken, refreshToken, user: user ? JSON.parse(user) : null };
  return session;
}

export async function saveSession({ access_token, refresh_token, user }) {
  session = { accessToken: access_token, refreshToken: refresh_token, user };
  await Promise.all([
    storage.setItem(KEYS.access, access_token),
    storage.setItem(KEYS.refresh, refresh_token),
    storage.setItem(KEYS.user, JSON.stringify(user)),
  ]);
  emit();
}

export async function clearSession() {
  session = { accessToken: null, refreshToken: null, user: null };
  await Promise.all(Object.values(KEYS).map((k) => storage.deleteItem(k)));
  emit();
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function parse(res) {
  const text = await res.text();
  const body = text ? safeJson(text) : null;
  if (!res.ok) {
    const msg = Array.isArray(body?.message) ? body.message.join('\n') : body?.message;
    throw new ApiError(friendlyError(msg, res.status, text), res.status);
  }
  return body;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function friendlyError(msg, status, rawText) {
  const looksLikeHtml = typeof rawText === 'string' && /^\s*</.test(rawText);
  if (looksLikeHtml || (typeof msg === 'string' && /^\s*</.test(msg))) {
    return `Got a web page instead of API JSON from ${API_URL}. Uninstall old APK, install the Local build, and stay on the same Wi‑Fi as the PC.`;
  }
  if (typeof msg === 'string' && msg.trim()) return msg;
  return `Request failed (${status})`;
}

async function refreshTokens() {
  if (!session.refreshToken) throw new ApiError('Please log in again', 401);
  if (!refreshing) {
    refreshing = fetch(`${API_URL}/owner/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    })
      .then(parse)
      .then(saveSession)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function request(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  // Owner app talks only to /owner/* — never dashboard routes like /auth, /sales, /reports.
  if (!path.startsWith('/owner/')) {
    throw new ApiError(`Blocked non-owner API path: ${path}`, 0);
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && session.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }

  if (res.status === 401 && auth && retry) {
    try {
      await refreshTokens();
    } catch {
      await clearSession();
      throw new ApiError('Your login has expired. Please log in again.', 401);
    }
    return request(path, { method, body, auth, retry: false });
  }
  return parse(res);
}

export const api = {
  login: (username, password) =>
    request('/owner/auth/login', { method: 'POST', body: { username, password }, auth: false }),
  me: () => request('/owner/auth/me'),
  dailySummary: (date) => request(`/owner/daily-summary${date ? `?date=${date}` : ''}`),
  reconciliation: (date) =>
    request(`/owner/reconciliation${date ? `?date=${date}` : ''}`),
  sales: ({ date, dateFrom, dateTo, paymentStatus } = {}) => {
    const q = new URLSearchParams();
    if (date) q.set('date', date);
    if (dateFrom) q.set('dateFrom', dateFrom);
    if (dateTo) q.set('dateTo', dateTo);
    if (paymentStatus) q.set('paymentStatus', paymentStatus);
    const qs = q.toString();
    return request(`/owner/sales${qs ? `?${qs}` : ''}`);
  },
  sale: (id) => request(`/owner/sales/${id}`),
  soldByProduct: ({ date, dateFrom, dateTo } = {}) => {
    const q = new URLSearchParams();
    if (date) q.set('date', date);
    if (dateFrom) q.set('dateFrom', dateFrom);
    if (dateTo) q.set('dateTo', dateTo);
    const qs = q.toString();
    return request(`/owner/sales/sold${qs ? `?${qs}` : ''}`);
  },
  stockSessions: (date) => request(`/owner/stock/sessions${date ? `?date=${date}` : ''}`),
  stockSession: (id) => request(`/owner/stock/sessions/${id}`),
  stockEntries: ({ date, sessionId } = {}) => {
    const q = new URLSearchParams();
    if (date) q.set('date', date);
    if (sessionId != null) q.set('sessionId', String(sessionId));
    const qs = q.toString();
    return request(`/owner/stock/entries${qs ? `?${qs}` : ''}`);
  },
  expenses: ({ from, to, category } = {}) => {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    if (category) q.set('category', category);
    const qs = q.toString();
    return request(`/owner/expenses${qs ? `?${qs}` : ''}`);
  },
  wastage: ({ from, to } = {}) => {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    const qs = q.toString();
    return request(`/owner/wastage${qs ? `?${qs}` : ''}`);
  },
  alerts: (from, to) => request(`/owner/alerts?from=${from}&to=${to}`),
  trends: (days) => request(`/owner/trends?days=${days}`),
  credit: () => request('/owner/credit'),
  creditCustomer: (customerId) =>
    request(`/owner/credit/${encodeURIComponent(customerId ?? 'walk-in')}`),
  /** Record cash/M-Pesa against an unpaid sale (clears debt when amount covers remaining). */
  creditPay: ({ saleId, amount, method, mpesaReference }) =>
    request('/owner/credit/pay', {
      method: 'POST',
      body: { saleId, amount, method, mpesaReference },
    }),
  products: () => request('/owner/products'),
  customers: () => request('/owner/customers'),
  suppliers: () => request('/owner/suppliers'),
  partners: () => request('/owner/partners'),
  registerDevice: (token, platform) =>
    request('/owner/devices', { method: 'POST', body: { token, platform } }),
  removeDevice: (token) => request(`/owner/devices/${encodeURIComponent(token)}`, { method: 'DELETE' }),
  testPush: () => request('/owner/devices/test', { method: 'POST' }),
};
