import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';

// Gera os artefatos de saída ao final de cada execução.
// Chamado pelo handleSummary exportado em closedModel.js e openModel.js.
// outputDir é passado via variável de ambiente OUTPUT_DIR (definida em run.ps1).
export function buildSummary(data) {
  const dir = (__ENV.OUTPUT_DIR || 'output').replace(/\\/g, '/');

  return {
    // Resumo completo em JSON (todas as métricas, checks e thresholds)
    [`${dir}/summary.json`]: JSON.stringify(data, null, 2),

    // Resumo em texto puro (mesmo formato que aparece no terminal, sem cores)
    [`${dir}/summary.txt`]: textSummary(data, { indent: ' ', enableColors: false }),

    // Mantém a saída colorida no terminal durante a execução
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}
