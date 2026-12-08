/**
 * MODELO ABERTO — Carga baseada em Throughput (requisições por segundo)
 *
 * Executor: constant-arrival-rate
 * Conceitos demonstrados aqui:
 *   - Modelo aberto (arrival rate independe de VUs disponíveis)
 *   - Think Time (sleep)
 *   - Thresholds (SLOs)
 *   - SharedArray / Data Driven Test
 *   - Função setup
 *   - Reaproveitamento de token
 *   - Variáveis de ambiente
 *   - Modularização
 *
 * Execução:
 *   k6 run test/k6/openModel.js
 *
 * Com variáveis de ambiente:
 *   k6 run -e BASE_URL=http://localhost:3000 -e ARRIVAL_RATE=10 test/k6/openModel.js
 *
 * Diferença-chave do modelo aberto:
 *   - O k6 dispara iterações em uma taxa fixa (ARRIVAL_RATE/s), independentemente
 *     de quantas iterações anteriores ainda estão em andamento.
 *   - Se o sistema estiver lento, VUs adicionais são alocados (até maxVUs),
 *     revelando degradação de performance sob throughput constante.
 */

import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

import { thresholds } from './config/thresholds.js';
import {
  ARRIVAL_RATE,
  OPEN_MODEL_DURATION,
  PRE_ALLOCATED_VUS,
  MAX_VUS,
} from './config/environment.js';

import { setupTestData }   from './setup.js';
import { buildSummary }    from './helpers/summary.js';
import { runProductTests } from './tests/productsTest.js';

// SharedArray: mesmo mecanismo do closedModel — dados em memória compartilhada
const testUsers = new SharedArray('testUsers', function () {
  return JSON.parse(open('./data/users.json'));
});

// Configuração do modelo aberto: throughput fixo independente de VUs
export const options = {
  scenarios: {
    open_model: {
      executor: 'constant-arrival-rate',
      rate: ARRIVAL_RATE,          // Iterações por unidade de tempo
      timeUnit: '1s',              // 1 segundo → ARRIVAL_RATE iterações/s
      duration: OPEN_MODEL_DURATION,
      preAllocatedVUs: PRE_ALLOCATED_VUS, // VUs prontos antes do início
      maxVUs: MAX_VUS,                    // Limite máximo de VUs concorrentes
    },
  },
  thresholds,
};

export function setup() {
  return setupTestData(testUsers);
}

export function handleSummary(data) {
  return buildSummary(data);
}

// No modelo aberto, o foco é simular throughput real de usuários navegando no catálogo.
// Operações de leitura são mais representativas do tráfego típico de e-commerce.
export default function (data) {
  if (!data || !data.adminToken) {
    console.error('Setup falhou — pulando iteração.');
    return;
  }

  // Cenário de leitura: listagem e busca de produtos
  // Usa token do admin do setup — sem overhead de login por iteração no modelo aberto
  runProductTests(data.adminToken, data);

  sleep(randomIntBetween(1, 3)); // Think time
}
