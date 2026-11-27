import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../serverless/worker.mjs';
const env = { ALLOWED_ORIGIN: 'https://iesataulfoargentasor.github.io', ACCESS_CODE: 'solo-prueba-123456', GROQ_API_KEY: 'clave-simulada' };
function request(body = { imagen: 'data:image/jpeg;base64,/9j/AAAA' }, overrides = {}) {
  return new Request('https://example.workers.dev', { method: 'POST', headers: {
    Origin: env.ALLOWED_ORIGIN, Authorization: 'Bearer ' + env.ACCESS_CODE, 'Content-Type': 'application/json', ...overrides
  }, body: JSON.stringify(body) });
}
test('preflight permite origen y cabecera de autorización', async () => {
  const r = await worker.fetch(new Request('https://example.test', { method: 'OPTIONS', headers: { Origin: env.ALLOWED_ORIGIN } }), env);
  assert.equal(r.status, 204); assert.equal(r.headers.get('Access-Control-Allow-Origin'), env.ALLOWED_ORIGIN);
});
test('rechaza origen ajeno, código incorrecto, configuración incompleta e imagen inválida', async () => {
  assert.equal((await worker.fetch(request(undefined, { Origin: 'https://otro.test' }), env)).status, 403);
  assert.equal((await worker.fetch(request(undefined, { Authorization: 'Bearer incorrecto' }), env)).status, 401);
  assert.equal((await worker.fetch(request(), { ...env, ACCESS_CODE: '' })).status, 503);
  assert.equal((await worker.fetch(request({ imagen: 'https://otro.test/foto.jpg' }), env)).status, 400);
  assert.equal((await worker.fetch(request({ imagen: 'a'.repeat(1500001) }), env)).status, 413);
});
test('éxito, cuota, error del proveedor, respuesta vacía y fallo de red', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
      assert.equal(options.headers.Authorization, 'Bearer clave-simulada');
      const body = JSON.parse(options.body);
      assert.equal(body.model, 'qwen/qwen3.8-27b');
      assert.equal(body.messages[0].content[1].image_url.url, 'data:image/jpeg;base64,/9j/AAAA');
      return Response.json({ choices: [{ message: { content: 'Una taza sobre una mesa.' } }] });
    };
    const r = await worker.fetch(request(), env);
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { texto: 'Una taza sobre una mesa.' });
    for (const status of [429, 401, 500]) {
      globalThis.fetch = async () => new Response('detalle privado', { status });
      const error = await worker.fetch(request(), env);
      assert.equal(error.status, status === 429 ? 429 : 502);
      assert.ok(!(await error.text()).includes('detalle privado'));
    }
    globalThis.fetch = async () => Response.json({ choices: [] });
    assert.equal((await worker.fetch(request(), env)).status, 502);
    globalThis.fetch = async () => { throw new Error('network'); };
    assert.equal((await worker.fetch(request(), env)).status, 502);
  } finally { globalThis.fetch = original; }
});
