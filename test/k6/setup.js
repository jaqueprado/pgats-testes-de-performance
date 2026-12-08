import http from 'k6/http';
import { check } from 'k6';
import { login, register, authHeaders } from './helpers/auth.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE_URL } from './config/environment.js';

// Lógica de setup compartilhada entre closedModel.js e openModel.js.
// Executada uma única vez antes do início do teste; o valor retornado é
// passado para cada VU através do parâmetro `data` da função default.
export function setupTestData(testUsers) {
  console.log('=== Iniciando setup ===');

  // 1. Login como administrador para obter token com permissões completas
  const adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!adminToken) {
    throw new Error('Falha no login do admin. Verifique se a API está rodando em ' + BASE_URL);
  }
  console.log('Admin autenticado com sucesso.');

  const headers = authHeaders(adminToken);

  // 2. Cadastrar usuários do SharedArray para uso nos testes de login
  const registeredUsers = [];
  for (const user of testUsers) {
    const res = register(user);
    // 201 = criado; 409/400 = já existia — em ambos os casos o usuário pode fazer login
    if (res.status === 201 || res.status === 409 || res.status === 400) {
      registeredUsers.push(user);
    }
    console.log(`Usuário ${user.email}: status ${res.status}`);
  }

  if (registeredUsers.length === 0) {
    // Garante pelo menos o admin como fallback para os testes de login
    registeredUsers.push({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: 'Admin' });
  }

  // 3. Obter categorias disponíveis (ou criar uma de fallback)
  let categoryId = null;
  const catListRes = http.get(`${BASE_URL}/categories`, { headers });

  if (catListRes.status === 200) {
    try {
      // GET /categories retorna { items: [...] }
      const cats = catListRes.json().items || [];
      if (cats.length > 0) {
        categoryId = cats[0].id;
        console.log(`Categoria encontrada: ${cats[0].name} (id: ${categoryId})`);
      }
    } catch (_) {}
  }

  if (!categoryId) {
    const createCatRes = http.post(
      `${BASE_URL}/categories`,
      JSON.stringify({ name: 'Eletrônicos', description: 'Produtos eletrônicos em geral' }),
      { headers }
    );
    check(createCatRes, { 'setup: categoria criada': (r) => r.status === 201 });
    try { categoryId = createCatRes.json('id'); } catch (_) {}
    console.log(`Categoria criada: id ${categoryId}`);
  }

  // 4. Criar produto dedicado para o teste com estoque alto.
  // Não reutilizamos produtos seedados pois o estoque deles (~20 unidades) esgota
  // rapidamente quando múltiplos VUs adicionam itens ao carrinho em paralelo.
  let productId = null;
  if (categoryId) {
    const createProdRes = http.post(
      `${BASE_URL}/products`,
      JSON.stringify({
        name: 'Produto de Carga - Setup',
        description: 'Produto criado no setup exclusivamente para testes de carga',
        price: 49.99,
        stock: 100000,
        categoryId: categoryId,
      }),
      { headers }
    );
    check(createProdRes, { 'setup: produto criado': (r) => r.status === 201 });
    try { productId = createProdRes.json('id'); } catch (_) {}
    console.log(`Produto de teste criado: id ${productId}`);
  }

  console.log(`=== Setup concluído | Usuários: ${registeredUsers.length} | Categoria: ${categoryId} | Produto: ${productId} ===`);

  return { adminToken, registeredUsers, categoryId, productId };
}
