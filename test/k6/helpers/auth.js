import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config/environment.js';
import { authLoginDuration } from './metrics.js';

// Realiza login e retorna o token JWT.
// O token retornado é reutilizado em todas as requisições protegidas da iteração.
export function login(email, password) {
  const startTime = Date.now();

  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  authLoginDuration.add(Date.now() - startTime);

  check(res, {
    'auth/login: status 200':  (r) => r.status === 200,
    'auth/login: tem token':   (r) => safeJson(r, 'token') !== undefined,
  });

  return res.status === 200 ? safeJson(res, 'token') : null;
}

export function register(userData) {
  return http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify(userData),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

// Monta o header padrão com Content-Type e Authorization Bearer
export function authHeaders(token) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

function safeJson(res, field) {
  try { return field ? res.json(field) : res.json(); } catch (_) { return undefined; }
}
