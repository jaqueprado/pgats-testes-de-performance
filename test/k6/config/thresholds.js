// Thresholds (SLOs) definidos conforme requisito: latência p95 < 400ms
// Métricas padrão do k6 + métricas customizadas definidas em helpers/metrics.js

export const thresholds = {
  // SLO global: p95 das requisições HTTP abaixo de 400ms
  http_req_duration: ['p(95)<400', 'p(99)<800'],

  // Menos de 1% de falhas HTTP permitidas
  http_req_failed: ['rate<0.01'],

  // Thresholds para métricas customizadas
  auth_login_duration:   ['p(95)<300'],   // Login deve ser rápido
  product_list_duration: ['p(95)<400'],   // Listagem de produtos dentro do SLO
  order_create_duration: ['p(95)<500'],   // Criação de pedidos tem tolerância maior
  order_success_rate:    ['rate>0.95'],   // 95% de pedidos devem ser criados com sucesso
  registration_errors:   ['count<10'],    // Máximo de 10 erros de cadastro durante o teste
};
