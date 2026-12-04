// Variáveis de ambiente com valores padrão para execução local
// Para sobrescrever: k6 run -e BASE_URL=http://outro-host:3000 closedModel.js

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';

// Parâmetros de carga para o modelo fechado
export const RAMPUP_VUS = parseInt(__ENV.RAMPUP_VUS) || 5;
export const PEAK_VUS = parseInt(__ENV.PEAK_VUS) || 10;
export const RAMPUP_DURATION = __ENV.RAMPUP_DURATION || '30s';
export const PLATEAU_DURATION = __ENV.PLATEAU_DURATION || '1m';
export const RAMPDOWN_DURATION = __ENV.RAMPDOWN_DURATION || '30s';

// Parâmetros de carga para o modelo aberto
export const ARRIVAL_RATE = parseInt(__ENV.ARRIVAL_RATE) || 5;
export const OPEN_MODEL_DURATION = __ENV.OPEN_MODEL_DURATION || '2m';
export const PRE_ALLOCATED_VUS = parseInt(__ENV.PRE_ALLOCATED_VUS) || 10;
export const MAX_VUS = parseInt(__ENV.MAX_VUS) || 50;
