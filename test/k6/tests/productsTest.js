import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { authHeaders } from '../helpers/auth.js';
import { generateProduct } from '../helpers/dataGenerator.js';
import { productListDuration } from '../helpers/metrics.js';
import { BASE_URL } from '../config/environment.js';

const SEARCH_TERMS = ['phone', 'laptop', 'camera', 'notebook', 'monitor', 'teclado', 'mouse', 'headset'];

// Módulo de testes de produtos.
// Demonstra: Checks, Think Time, Métricas customizadas, Geração dinâmica de dados.
export function runProductTests(token, data) {
  const headers = authHeaders(token);

  // 1. Listagem de produtos — mede duração com métrica customizada
  const startList = Date.now();
  const listRes = http.get(`${BASE_URL}/products`, { headers });
  productListDuration.add(Date.now() - startList);

  // GET /products retorna { items: [...], page, limit, total, totalPages }
  check(listRes, {
    'products GET: status 200':               (r) => r.status === 200,
    'products GET: tem array items':          (r) => { try { return Array.isArray(r.json().items); } catch (_) { return false; } },
    'products GET: tempo de resposta < 400ms': (r) => r.timings.duration < 400,
  });

  sleep(randomIntBetween(1, 2)); // Think time

  // 2. Busca de produtos — endpoint tipicamente mais lento (candidato a SLO violado)
  const term = SEARCH_TERMS[Math.floor(Math.random() * SEARCH_TERMS.length)];
  const searchRes = http.get(`${BASE_URL}/search/products?q=${term}&limit=10`, { headers });

  check(searchRes, {
    'search/products: status 200':              (r) => r.status === 200,
    'search/products: tempo de resposta < 400ms': (r) => r.timings.duration < 400,
  });

  sleep(randomIntBetween(1, 2)); // Think time

  // 3. Listagem de categorias
  const catRes = http.get(`${BASE_URL}/categories`, { headers });

  // GET /categories retorna { items: [...] }
  check(catRes, {
    'categories GET: status 200':  (r) => r.status === 200,
    'categories GET: tem dados':   (r) => { try { return Array.isArray(r.json().items); } catch (_) { return false; } },
  });

  sleep(randomIntBetween(1, 2)); // Think time

  // 4. Criação de produto com dados gerados dinamicamente (requer token admin do setup)
  if (data && data.categoryId) {
    const newProduct = generateProduct(data.categoryId);
    const createRes = http.post(
      `${BASE_URL}/products`,
      JSON.stringify(newProduct),
      { headers }
    );

    check(createRes, {
      'products POST: status 201':     (r) => r.status === 201,
      'products POST: tem id criado':  (r) => { try { return r.json('id') !== undefined; } catch (_) { return false; } },
    });

    sleep(randomIntBetween(1, 2)); // Think time
  }
}
