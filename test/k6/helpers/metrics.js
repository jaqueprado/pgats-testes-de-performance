import { Trend, Counter, Rate, Gauge } from 'k6/metrics';

// Métricas customizadas para medir performance de operações específicas

// Trend: registra duração de operações individuais (permite calcular percentis)
export const authLoginDuration   = new Trend('auth_login_duration', true);
export const productListDuration = new Trend('product_list_duration', true);
export const orderCreateDuration = new Trend('order_create_duration', true);

// Counter: acumula contagem de eventos ao longo do teste
export const registrationErrors = new Counter('registration_errors');

// Rate: calcula taxa de sucesso/falha (valor entre 0 e 1)
export const orderSuccessRate = new Rate('order_success_rate');

// Gauge: registra valor instantâneo (último valor vence)
export const activeOrdersCount = new Gauge('active_orders_count');
