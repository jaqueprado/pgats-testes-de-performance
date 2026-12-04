import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { authHeaders } from '../helpers/auth.js';
import { generateOrder } from '../helpers/dataGenerator.js';
import { orderCreateDuration, orderSuccessRate, activeOrdersCount } from '../helpers/metrics.js';
import { BASE_URL } from '../config/environment.js';

// Módulo de testes de pedidos.
// Demonstra: Checks, Think Time, Métricas customizadas, Reaproveitamento de token.
// Endpoint POST /orders é candidato a SLO violado — envolve lógica de estoque e persistência.
export function runOrderTests(token, data) {
  if (!token || !data || !data.productId) return;

  const headers = authHeaders(token);

  // 1. Criar pedido — mede com métrica customizada e registra taxa de sucesso
  const payload = generateOrder(data.productId);

  const start = Date.now();
  const createRes = http.post(
    `${BASE_URL}/orders`,
    JSON.stringify(payload),
    { headers }
  );
  orderCreateDuration.add(Date.now() - start);

  const orderOk = check(createRes, {
    'orders POST: status 201':              (r) => r.status === 201,
    'orders POST: tem id do pedido':        (r) => { try { return r.json('id') !== undefined; } catch (_) { return false; } },
    'orders POST: tempo de resposta < 500ms': (r) => r.timings.duration < 500,
  });

  // Registra na métrica Rate se o pedido foi criado com sucesso
  orderSuccessRate.add(orderOk ? 1 : 0);

  sleep(randomIntBetween(1, 2)); // Think time

  // 2. Listar pedidos do usuário (reutiliza o mesmo token)
  const listRes = http.get(`${BASE_URL}/orders`, { headers });

  check(listRes, {
    'orders GET: status 200':       (r) => r.status === 200,
    'orders GET: resposta é array': (r) => { try { return Array.isArray(r.json()); } catch (_) { return false; } },
  });

  // Atualiza gauge com o total de pedidos do usuário no momento
  if (listRes.status === 200) {
    try {
      const orders = listRes.json();
      if (Array.isArray(orders)) {
        activeOrdersCount.add(orders.length);
      }
    } catch (_) {}
  }

  sleep(randomIntBetween(1, 2)); // Think time
}
