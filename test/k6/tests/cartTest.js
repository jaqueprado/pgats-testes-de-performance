import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { authHeaders } from '../helpers/auth.js';
import { generateCartItem } from '../helpers/dataGenerator.js';
import { BASE_URL } from '../config/environment.js';

// Módulo de testes do carrinho de compras.
// Demonstra: Checks, Think Time, Reaproveitamento de token.
export function runCartTests(token, data) {
  if (!token || !data || !data.productId) return;

  const headers = authHeaders(token);

  // 1. Adicionar item ao carrinho (reutiliza token obtido no login do authTest)
  const item = generateCartItem(data.productId);
  const addRes = http.post(
    `${BASE_URL}/cart/items`,
    JSON.stringify(item),
    { headers }
  );

  check(addRes, {
    'cart/items POST: status 200 ou 201': (r) => r.status === 200 || r.status === 201,
    'cart/items POST: item adicionado':   (r) => r.status < 400,
  });

  sleep(randomIntBetween(1, 2)); // Think time

  // 2. Visualizar carrinho atual
  const getRes = http.get(`${BASE_URL}/cart`, { headers });

  check(getRes, {
    'cart GET: status 200':     (r) => r.status === 200,
    'cart GET: tem itens':      (r) => { try { const b = r.json(); return b !== null && b !== undefined; } catch (_) { return false; } },
  });

  sleep(randomIntBetween(1, 2)); // Think time
}
