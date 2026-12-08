import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

// Geração dinâmica de dados únicos para evitar conflitos de cadastro durante o teste.
// uuidv4() garante unicidade mesmo com múltiplos VUs executando em paralelo.

export function generateUser() {
  const id = uuidv4().replace(/-/g, '').substring(0, 10);
  return {
    name: `Perf User ${id}`,
    email: `perfuser_${id}@loadtest.com`,
    password: 'Teste@123',
  };
}

export function generateProduct(categoryId) {
  const id = uuidv4().replace(/-/g, '').substring(0, 10);
  return {
    name: `Produto Teste ${id}`,
    description: `Produto gerado automaticamente em teste de performance - ID: ${id}`,
    price: parseFloat((Math.random() * 999 + 1).toFixed(2)),
    stock: Math.floor(Math.random() * 100) + 10,
    categoryId: categoryId,
  };
}

// POST /cart/items aceita { productId, quantity }
// POST /orders não aceita body — cria pedido a partir do carrinho atual do usuário.
export function generateCartItem(productId) {
  return {
    productId: productId,
    quantity: Math.floor(Math.random() * 3) + 1,
  };
}
