/**
 * MODELO FECHADO — Carga baseada em Usuários Virtuais (VUs)
 *
 * Executor: ramping-vus
 * Conceitos demonstrados aqui:
 *   - Ramp up / Ramp down (stages)
 *   - Think Time (sleep entre cenários)
 *   - Thresholds (SLOs)
 *   - SharedArray / Data Driven Test
 *   - Função setup
 *   - Reaproveitamento de token entre requests
 *   - Variáveis de ambiente
 *   - Modularização (imports de config/, helpers/, tests/)
 *
 * Execução:
 *   k6 run test/k6/closedModel.js
 *
 * Com variáveis de ambiente:
 *   k6 run -e BASE_URL=http://localhost:3000 -e PEAK_VUS=20 test/k6/closedModel.js
 */

import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

import { thresholds } from './config/thresholds.js';
import {
  RAMPUP_VUS,
  PEAK_VUS,
  RAMPUP_DURATION,
  PLATEAU_DURATION,
  RAMPDOWN_DURATION,
} from './config/environment.js';

import { setupTestData } from './setup.js';
import { buildSummary }   from './helpers/summary.js';
import { runAuthTests }     from './tests/authTest.js';
import { runProductTests }  from './tests/productsTest.js';
import { runCartTests }     from './tests/cartTest.js';
import { runOrderTests }    from './tests/ordersTest.js';

// SharedArray: carrega massa de dados do arquivo externo uma única vez em memória,
// compartilhando entre todos os VUs para evitar duplicação de dados em RAM.
const testUsers = new SharedArray('testUsers', function () {
  return JSON.parse(open('./data/users.json'));
});

// Configuração do teste: modelo fechado com ramp up → platô → ramp down
export const options = {
  scenarios: {
    closed_model: {
      executor: 'ramping-vus',
      stages: [
        { duration: RAMPUP_DURATION,   target: RAMPUP_VUS  }, // Ramp up
        { duration: PLATEAU_DURATION,  target: PEAK_VUS    }, // Platô (carga máxima)
        { duration: RAMPDOWN_DURATION, target: 0           }, // Ramp down
      ],
      gracefulRampDown: '15s',
    },
  },
  thresholds,
};

// Função setup: executa UMA VEZ antes de qualquer VU iniciar.
// Registra os usuários de teste, obtém token de admin, categorias e produto.
// O objeto retornado é serializado e passado para cada VU via parâmetro `data`.
export function setup() {
  return setupTestData(testUsers);
}

// Gera os artefatos de saída ao final do teste:
//   OUTPUT_DIR/summary.json — resumo completo com todas as métricas
//   OUTPUT_DIR/summary.txt  — resumo em texto puro (sem cores ANSI)
// O diretório é definido pela variável de ambiente OUTPUT_DIR (via run.ps1).
export function handleSummary(data) {
  return buildSummary(data);
}

// Função principal: executada por cada VU em cada iteração.
// data = valor retornado por setup() — compartilhado (somente leitura) entre VUs.
export default function (data) {
  if (!data || !data.adminToken) {
    console.error('Setup falhou — pulando iteração.');
    return;
  }

  // ── Cenário 1: Autenticação ──────────────────────────────────────────────
  // Login com usuário do SharedArray → obtém token → reusa em auth/me
  const userToken = runAuthTests(data);

  sleep(randomIntBetween(1, 3)); // Think time entre cenários

  // ── Cenário 2: Produtos ──────────────────────────────────────────────────
  // Listagem, busca e criação de produto com token do admin (do setup)
  runProductTests(data.adminToken, data);

  sleep(randomIntBetween(1, 3)); // Think time entre cenários

  // ── Cenário 3: Carrinho ──────────────────────────────────────────────────
  // Adiciona item e visualiza carrinho reutilizando token do usuário (cenário 1)
  const tokenParaCompra = userToken || data.adminToken;
  runCartTests(tokenParaCompra, data);

  sleep(randomIntBetween(1, 2)); // Think time entre cenários

  // ── Cenário 4: Pedidos ───────────────────────────────────────────────────
  // Cria e lista pedidos reutilizando o mesmo token (cenário 1 → cenário 4)
  runOrderTests(tokenParaCompra, data);

  sleep(randomIntBetween(1, 2)); // Think time final
}
