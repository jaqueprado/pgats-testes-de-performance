import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { authHeaders } from '../helpers/auth.js';
import { orderCreateDuration, orderSuccessRate, activeOrdersCount } from '../helpers/metrics.js';
import { BASE_URL } from '../config/environment.js';

// Módulo de testes de pedidos.
// Demonstra: Checks, Think Time, Métricas customizadas, Reaproveitamento de token.
//
// FLUXO CORRETO DA API:
//   POST /cart/items  → adiciona item ao carrinho (feito em cartTest.js)
//   POST /orders      → cria pedido a partir do carrinho atual (sem body)
//
// ENDPOINT COM SLO VIOLADO (abrupt-errors):
//   POST /orders retorna 503 em ~90% das requisições quando throughput > 10 req/s.
//   GET  /orders retorna 503 progressivamente quando throughput > 30 req/s.
export function runOrderTests(token, data) {
  if (!token) return;

  const headers = authHeaders(token);

  // 1. Criar pedido a partir do carrinho (sem body — API usa o carrinho do usuário)
  //    O carrinho foi populado em cartTest.js antes desta função ser chamada.
  const start = Date.now();
  const createRes = http.post(`${BASE_URL}/orders`, null, { headers });
  orderCreateDuration.add(Date.now() - start);

  const orderOk = check(createRes, {
    'orders POST: status 201':                (r) => r.status === 201,
    'orders POST: tem id do pedido':          (r) => { try { return r.json('id') !== undefined; } catch (_) { return false; } },
    'orders POST: tempo de resposta < 500ms': (r) => r.timings.duration < 500,
  });

  // Registra na métrica Rate se o pedido foi criado com sucesso
  orderSuccessRate.add(orderOk ? 1 : 0);

  sleep(randomIntBetween(1, 2)); // Think time

  // 2. Listar pedidos do usuário (reutiliza o mesmo token)
  //    GET /orders retorna { items: [...] }
  const listRes = http.get(`${BASE_URL}/orders`, { headers });

  check(listRes, {
    'orders GET: status 200':        (r) => r.status === 200,
    'orders GET: tem array items':   (r) => { try { return Array.isArray(r.json().items); } catch (_) { return false; } },
  });

  // Atualiza gauge com o total de pedidos do usuário no momento
  if (listRes.status === 200) {
    try {
      const orders = listRes.json().items || [];
      activeOrdersCount.add(orders.length);
    } catch (_) {}
  }

  sleep(randomIntBetween(1, 2)); // Think time
}
