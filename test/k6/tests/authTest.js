import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomIntBetween, randomItem } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';
import { login, register, authHeaders } from '../helpers/auth.js';
import { generateUser } from '../helpers/dataGenerator.js';
import { registrationErrors } from '../helpers/metrics.js';
import { BASE_URL } from '../config/environment.js';

// Módulo de testes de autenticação.
// Demonstra: Checks, Think Time, Geração dinâmica de dados, Reaproveitamento de token.
export function runAuthTests(data) {
  // 1. Login com usuário aleatório do SharedArray (Data Driven)
  const user = randomItem(data.registeredUsers);
  const userToken = login(user.email, user.password);

  sleep(randomIntBetween(1, 2)); // Think time

  // 2. Registro de novo usuário com dados únicos gerados dinamicamente
  const newUser = generateUser();
  const registerRes = register(newUser);

  const registerOk = check(registerRes, {
    'auth/register: status 201':        (r) => r.status === 201,
    'auth/register: retorna usuário':   (r) => { try { return r.json('user') !== undefined || r.json('id') !== undefined; } catch (_) { return false; } },
  });

  if (!registerOk) {
    registrationErrors.add(1);
  }

  sleep(randomIntBetween(1, 2)); // Think time

  // 3. Obtenção de perfil reutilizando o token gerado no login acima
  if (userToken) {
    const profileRes = http.get(`${BASE_URL}/auth/me`, {
      headers: authHeaders(userToken),
    });

    // GET /auth/me retorna { user: { id, name, email } }
    check(profileRes, {
      'auth/me: status 200':    (r) => r.status === 200,
      'auth/me: tem objeto user': (r) => { try { return r.json('user') !== undefined; } catch (_) { return false; } },
    });

    sleep(randomIntBetween(1, 2)); // Think time
  }

  // Retorna o token para ser reutilizado nos demais módulos de teste
  return userToken;
}
