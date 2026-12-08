# Testes de Performance — eCommerce API

Projeto de testes de carga desenvolvido com **k6** sobre a [eCommerce Performance Lab API](https://github.com/jaqueprado/ecommerce_performance_lab_api).

## Como executar

### Pré-requisitos

- [k6](https://k6.io/docs/get-started/installation/) instalado
- API local rodando a partir do fork: [jaqueprado/ecommerce_performance_lab_api](https://github.com/jaqueprado/ecommerce_performance_lab_api)

```powershell
git clone https://github.com/jaqueprado/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install && npm start   # porta 3737
```

### Usando o script run.ps1 (recomendado)

O script [`run.ps1`](run.ps1) orquestra a execução e salva automaticamente todos os artefatos de saída em `output\<modelo>_<timestamp>\`:

```powershell
# Modelo fechado (padrão: 10 VUs)
.\run.ps1

# Modelo fechado com 20 VUs
.\run.ps1 -Model closed -PeakVus 20

# Modelo aberto com 10 req/s
.\run.ps1 -Model open -ArrivalRate 10
```

### Execução manual (sem artefatos)

```powershell
# Modelo fechado
k6 run test/k6/closedModel.js

# Modelo aberto
k6 run test/k6/openModel.js

# Com variáveis de ambiente customizadas
k6 run -e BASE_URL=http://localhost:3737 -e PEAK_VUS=20 test/k6/closedModel.js
```

### Artefatos gerados por run.ps1

Cada execução cria uma pasta `output\<modelo>_<timestamp>\` contendo:

| Arquivo | Origem | Conteúdo |
|---------|--------|----------|
| `dashboard.html` | `K6_WEB_DASHBOARD_EXPORT` | Dashboard HTML interativo (graficos em tempo real) |
| `metrics.ndjson` | `--out json` | Metricas brutas em NDJSON (uma linha por evento) |
| `summary.json` | `handleSummary` | Resumo completo com todas as metricas e checks |
| `summary.txt` | `handleSummary` | Mesmo resumo em texto puro sem cores ANSI |
| `run.log` | `Tee-Object` | Saida completa do terminal |

---

## Estrutura do projeto

```
pgats-testes-de-performance/
├── run.ps1                 # Script de execução com artefatos de saída
├── .gitignore
└── test/k6/
    ├── config/
    │   ├── environment.js      # Variáveis de ambiente
    │   └── thresholds.js       # Thresholds (SLOs)
    ├── data/
    │   └── users.json          # Massa de dados para SharedArray
    ├── helpers/
    │   ├── auth.js             # Funções de autenticação
    │   ├── dataGenerator.js    # Geração dinâmica de dados únicos
    │   ├── metrics.js          # Métricas customizadas
    │   └── summary.js          # handleSummary compartilhado
    ├── tests/
    │   ├── authTest.js         # Módulo de testes de autenticação
    │   ├── productsTest.js     # Módulo de testes de produtos
    │   ├── cartTest.js         # Módulo de testes de carrinho
    │   └── ordersTest.js       # Módulo de testes de pedidos
    ├── setup.js                # Lógica de setup compartilhada
    ├── closedModel.js          # Script principal — modelo fechado
    └── openModel.js            # Script principal — modelo aberto
```

---

## Mapeamento dos Conceitos

### 1. Ramp up e Ramp down (stages)

**Arquivo:** [`test/k6/closedModel.js`](test/k6/closedModel.js)

```js
stages: [
  { duration: RAMPUP_DURATION,   target: RAMPUP_VUS  }, // Ramp up: 0 → 5 VUs em 30s
  { duration: PLATEAU_DURATION,  target: PEAK_VUS    }, // Platô: 10 VUs por 1 min
  { duration: RAMPDOWN_DURATION, target: 0           }, // Ramp down: 10 → 0 VUs em 30s
],
```

No executor `ramping-vus`, o k6 aumenta gradualmente os VUs ativos (ramp up), mantém a carga no pico e depois reduz (ramp down). Isso simula a chegada progressiva de usuários e evita picos abruptos que mascaram o comportamento real do sistema.

---

### 2. Think Time (sleep)

**Arquivos:** [`test/k6/closedModel.js`](test/k6/closedModel.js), [`test/k6/tests/authTest.js`](test/k6/tests/authTest.js), [`test/k6/tests/productsTest.js`](test/k6/tests/productsTest.js), [`test/k6/tests/cartTest.js`](test/k6/tests/cartTest.js), [`test/k6/tests/ordersTest.js`](test/k6/tests/ordersTest.js)

```js
sleep(randomIntBetween(1, 3)); // Think time entre cenários
```

O think time é aplicado tanto entre cenários (no script principal) quanto entre requests dentro de cada módulo de teste. O uso de `randomIntBetween` varia o tempo de 1 a 3 segundos para simular o comportamento real de usuários humanos, que não navegam de forma instantânea.

---

### 3. Checks

**Arquivos:** [`test/k6/tests/authTest.js`](test/k6/tests/authTest.js), [`test/k6/tests/productsTest.js`](test/k6/tests/productsTest.js), [`test/k6/tests/cartTest.js`](test/k6/tests/cartTest.js), [`test/k6/tests/ordersTest.js`](test/k6/tests/ordersTest.js), [`test/k6/setup.js`](test/k6/setup.js)

```js
check(res, {
  'auth/login: status 200':  (r) => r.status === 200,
  'auth/login: tem token':   (r) => r.json('token') !== undefined,
});
```

Checks validam o comportamento esperado de cada resposta (status code, campos no body, tempo de resposta). Diferente dos thresholds, os checks não abortam o teste — eles apenas registram falhas no relatório final, permitindo análise de quais validações falharam e com qual frequência.

---

### 4. Thresholds

**Arquivo:** [`test/k6/config/thresholds.js`](test/k6/config/thresholds.js)

```js
export const thresholds = {
  http_req_duration:   ['p(95)<400', 'p(99)<800'],
  http_req_failed:     ['rate<0.01'],
  auth_login_duration: ['p(95)<300'],
  order_success_rate:  ['rate>0.95'],
  registration_errors: ['count<10'],
};
```

Os thresholds definem os SLOs (Service Level Objectives). Se algum threshold for violado ao final do teste, o k6 retorna código de saída não-zero — útil para integração em pipelines de CI/CD. O SLO principal é latência p95 < 400 ms, conforme o enunciado.

---

### 5. Geração dinâmica de dados únicos

**Arquivo:** [`test/k6/helpers/dataGenerator.js`](test/k6/helpers/dataGenerator.js)

```js
export function generateUser() {
  const id = uuidv4().replace(/-/g, '').substring(0, 10);
  return {
    name: `Perf User ${id}`,
    email: `perfuser_${id}@loadtest.com`,
    password: 'Teste@123',
  };
}
```

**Usado em:** [`test/k6/tests/authTest.js`](test/k6/tests/authTest.js) — cada VU gera e cadastra um usuário com e-mail único via `uuidv4()`. Sem isso, cadastros paralelos com o mesmo e-mail resultariam em erros de duplicidade. O mesmo padrão é aplicado para geração de produtos (`generateProduct`) e itens de carrinho (`generateCartItem`).

---

### 6. Reaproveitamento de dados de outra request (token)

**Arquivos:** [`test/k6/helpers/auth.js`](test/k6/helpers/auth.js), [`test/k6/tests/authTest.js`](test/k6/tests/authTest.js), [`test/k6/closedModel.js`](test/k6/closedModel.js)

```js
// authTest.js — login gera o token
const userToken = login(user.email, user.password);

// O token é retornado e reutilizado nos cenários seguintes
return userToken;
```

```js
// closedModel.js — token reaproveitado em cartTest e ordersTest
const userToken = runAuthTests(data);     // ← gera o token
runCartTests(tokenParaCompra, data);       // ← reutiliza o token
runOrderTests(tokenParaCompra, data);      // ← reutiliza o mesmo token
```

O JWT obtido no login é passado diretamente para todos os módulos que precisam de autenticação. Nenhum módulo faz login novamente — o mesmo token percorre toda a jornada do usuário dentro de uma iteração.

---

### 7. Variáveis de ambiente

**Arquivo:** [`test/k6/config/environment.js`](test/k6/config/environment.js)

```js
export const BASE_URL       = __ENV.BASE_URL       || 'http://localhost:3737';
export const ADMIN_EMAIL    = __ENV.ADMIN_EMAIL    || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';
export const PEAK_VUS       = parseInt(__ENV.PEAK_VUS) || 10;
export const ARRIVAL_RATE   = parseInt(__ENV.ARRIVAL_RATE) || 5;
```

Variáveis de ambiente são acessadas via `__ENV` e centralizadas em `environment.js`. Valores padrão garantem que o teste funcione localmente sem configuração adicional. Para ambientes de CI ou diferentes alvos, basta passar as variáveis na linha de comando com `-e`:

```bash
k6 run -e BASE_URL=http://staging.api.com -e PEAK_VUS=50 test/k6/closedModel.js
```

---

### 8. Leitura de massa de dados via SharedArray (Data Driven Test)

**Arquivo de dados:** [`test/k6/data/users.json`](test/k6/data/users.json)  
**Inicialização:** [`test/k6/closedModel.js`](test/k6/closedModel.js) e [`test/k6/openModel.js`](test/k6/openModel.js)

```js
const testUsers = new SharedArray('testUsers', function () {
  return JSON.parse(open('./data/users.json'));
});
```

**Consumido em:** [`test/k6/setup.js`](test/k6/setup.js) e [`test/k6/tests/authTest.js`](test/k6/tests/authTest.js) via `randomItem(data.registeredUsers)`.

`SharedArray` carrega o arquivo JSON uma única vez na fase de inicialização e compartilha o array entre todos os VUs em memória. Isso é mais eficiente do que cada VU ler o arquivo independentemente. Os usuários do arquivo são cadastrados no setup e usados nos testes de login, caracterizando um teste orientado a dados (Data Driven Test).

---

### 9. Função setup

**Arquivo:** [`test/k6/setup.js`](test/k6/setup.js)  
**Exportada em:** [`test/k6/closedModel.js`](test/k6/closedModel.js) e [`test/k6/openModel.js`](test/k6/openModel.js)

```js
export function setup() {
  return setupTestData(testUsers);
}
```

A função `setup` é executada **uma única vez** antes de qualquer VU iniciar. Ela:
1. Faz login como admin e obtém o token
2. Cadastra os usuários do `users.json`
3. Garante que categorias e produtos existam
4. Retorna um objeto com `{ adminToken, registeredUsers, categoryId, productId }`

Esse objeto é serializado pelo k6 e passado como parâmetro `data` para a função `default` de cada VU — sem nenhum VU precisar repetir o trabalho de setup.

---

### 10. Métricas customizadas

**Arquivo:** [`test/k6/helpers/metrics.js`](test/k6/helpers/metrics.js)

```js
export const authLoginDuration   = new Trend('auth_login_duration', true);   // Duração do login
export const productListDuration = new Trend('product_list_duration', true);  // Duração da listagem
export const orderCreateDuration = new Trend('order_create_duration', true);  // Duração de criação de pedido
export const registrationErrors  = new Counter('registration_errors');         // Contagem de erros de cadastro
export const orderSuccessRate    = new Rate('order_success_rate');             // Taxa de sucesso de pedidos
export const activeOrdersCount   = new Gauge('active_orders_count');          // Gauge: pedidos do usuário
```

Quatro tipos de métricas customizadas são criados:
- **Trend**: acumula valores para cálculo de percentis (p50, p95, p99)
- **Counter**: soma cumulativa de eventos
- **Rate**: porcentagem de valores verdadeiros
- **Gauge**: valor instantâneo (último valor registrado prevalece)

As métricas de Trend têm thresholds associados em `thresholds.js`, integrando as métricas customizadas diretamente ao critério de aprovação/reprovação do teste.

---

### 11. Modelo fechado (VU-based)

**Arquivo:** [`test/k6/closedModel.js`](test/k6/closedModel.js)

```js
scenarios: {
  closed_model: {
    executor: 'ramping-vus',
    stages: [
      { duration: '30s', target: 5  },
      { duration: '1m',  target: 10 },
      { duration: '30s', target: 0  },
    ],
  },
},
```

No modelo fechado, o k6 mantém um número fixo de VUs (Usuários Virtuais) em execução simultânea. Cada VU executa a função `default` continuamente: termina uma iteração e começa a próxima. O throughput resultante é uma consequência do tempo de resposta do sistema — se o sistema ficar lento, menos iterações são completadas por segundo. Esse modelo é adequado para simular uma base de usuários concorrentes.

---

### 12. Modelo aberto (throughput-based)

**Arquivo:** [`test/k6/openModel.js`](test/k6/openModel.js)

```js
scenarios: {
  open_model: {
    executor: 'constant-arrival-rate',
    rate: ARRIVAL_RATE,     // ex: 5 iterações/segundo
    timeUnit: '1s',
    duration: '2m',
    preAllocatedVUs: 10,
    maxVUs: 50,
  },
},
```

No modelo aberto, o k6 dispara iterações em uma taxa fixa (`rate` por `timeUnit`), independentemente de quantas iterações anteriores ainda estão em andamento. Se o sistema ficar lento, VUs adicionais são criados (até `maxVUs`) para manter o throughput. Se o sistema não conseguir atender, iterações são descartadas. Esse modelo representa melhor tráfego real de internet, onde chegadas de usuários são independentes do tempo de resposta do servidor.

---

### 13. Modularização de testes

O projeto é dividido em módulos com responsabilidades bem definidas:

| Camada | Arquivos | Responsabilidade |
|--------|----------|-----------------|
| **Config** | `config/environment.js`, `config/thresholds.js` | Parâmetros e SLOs centralizados |
| **Data** | `data/users.json` | Massa de dados externa |
| **Helpers** | `helpers/auth.js`, `helpers/dataGenerator.js`, `helpers/metrics.js`, `helpers/summary.js` | Utilitários reutilizáveis |
| **Tests** | `tests/authTest.js`, `tests/productsTest.js`, `tests/cartTest.js`, `tests/ordersTest.js` | Cenários de negócio isolados |
| **Setup** | `setup.js` | Preparação de dados compartilhada |
| **Scripts** | `closedModel.js`, `openModel.js` | Pontos de entrada por modelo de carga |

Cada módulo é importado via ES Modules (`import/export`). Os scripts principais (`closedModel.js` e `openModel.js`) são os únicos pontos de entrada — eles orquestram os módulos sem duplicar lógica. Alterações de cenário ou de dados afetam apenas o módulo correspondente.

---

## Bônus — Endpoints com performance abaixo do SLO

A análise do código-fonte da API (`src/utils/performance.js`) revelou perfis de degradação intencionais embutidos em quatro endpoints. Os dois mais críticos são:

### 1. `GET /search/products` — perfil `abrupt-latency`

**Arquivo de teste:** [`test/k6/tests/productsTest.js`](test/k6/tests/productsTest.js)

**Lógica no código-fonte da API:**
```js
// src/utils/performance.js
if (profile === 'abrupt-latency') delay = rate <= 60 ? 50 : 2000;
```

| Throughput global (req/s) | Latência adicionada |
|---------------------------|---------------------|
| ≤ 60 req/s                | 50 ms               |
| > 60 req/s                | **2 000 ms**        |

Quando o throughput ultrapassa 60 req/s a latência salta abruptamente para 2 000 ms, violando o SLO de 400 ms. O check `'search/products: tempo de resposta < 400ms'` detecta essa violação iteração a iteração.

---

### 2. `POST /orders` — perfil `abrupt-errors`

**Arquivo de teste:** [`test/k6/tests/ordersTest.js`](test/k6/tests/ordersTest.js)

**Lógica no código-fonte da API:**
```js
// src/utils/performance.js
if (profile === 'abrupt-errors') { delay = 50; errorChance = rate <= 10 ? 0 : .90; }
```

| Throughput global (req/s) | Taxa de erro HTTP 503 |
|---------------------------|-----------------------|
| ≤ 10 req/s                | 0%                    |
| > 10 req/s                | **90%**               |

Com qualquer carga acima de 10 req/s, 90% das criações de pedido retornam HTTP 503. Isso viola os thresholds `order_success_rate` (exige >95% de sucesso) e `http_req_failed` (exige <1% de falhas).

---

### Outros endpoints com degradação detectada

| Endpoint | Perfil | Comportamento |
|----------|--------|---------------|
| `GET /products` | `gradual-latency` | 200ms (>30 req/s) → 800ms (>60) → 2 500ms (>100) |
| `GET /orders` | `gradual-errors` | 15% erros (>30 req/s) → 30% (>60) → 80% (>100) |

---

## Variáveis de ambiente disponíveis

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `BASE_URL` | `http://localhost:3737` | URL base da API |
| `ADMIN_EMAIL` | `admin@ecommerce.local` | E-mail do usuário admin |
| `ADMIN_PASSWORD` | `123456` | Senha do usuário admin |
| `RAMPUP_VUS` | `5` | VUs alvo do ramp up |
| `PEAK_VUS` | `10` | VUs no platô (pico) |
| `RAMPUP_DURATION` | `30s` | Duração do ramp up |
| `PLATEAU_DURATION` | `1m` | Duração do platô |
| `RAMPDOWN_DURATION` | `30s` | Duração do ramp down |
| `ARRIVAL_RATE` | `5` | Iterações/segundo (modelo aberto) |
| `OPEN_MODEL_DURATION` | `2m` | Duração do modelo aberto |
| `PRE_ALLOCATED_VUS` | `10` | VUs pré-alocados (modelo aberto) |
| `MAX_VUS` | `50` | Máximo de VUs (modelo aberto) |
| `OUTPUT_DIR` | `output` | Diretório de saída para `handleSummary` (definido por `run.ps1`) |
