import assert from 'node:assert/strict';
import { test } from 'node:test';

Object.assign(process.env, { ODOO_URL: 'http://odoo.test/', ODOO_DB: 'db', ODOO_USER: 'api', ODOO_PASSWORD: 'pw' });
const { store } = await import('../src/lib/odoo.js');

// Fake Odoo: answers login with uid 7, then returns `reply` for every model call.
function fakeOdoo(reply) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const { params } = JSON.parse(init.body);
    calls.push({ url, ...params });
    const body = params.service === 'common' ? { result: 7 } : reply;
    return { json: async () => body };
  };
  return calls;
}

test('logs in once, then calls toko_baju.storefront as that user', async () => {
  const calls = fakeOdoo({ result: [{ id: 1 }] });
  assert.deepEqual(await store('categories'), [{ id: 1 }]);
  await store('lookbook');
  assert.equal(calls.filter((c) => c.service === 'common').length, 1);
  const last = calls.at(-1);
  assert.equal(last.url, 'http://odoo.test/jsonrpc');
  assert.deepEqual(last.args.slice(0, 5), ['db', 7, 'pw', 'toko_baju.storefront', 'lookbook']);
});

test('Odoo business errors reach the buyer as 409 with their message', async () => {
  fakeOdoo({ error: { data: { name: 'odoo.exceptions.UserError', message: 'Stok "Kaos (M)" tinggal 2.' } } });
  await assert.rejects(store('quote', []), { status: 409, message: 'Stok "Kaos (M)" tinggal 2.' });
});

test('other Odoo errors are server errors, never shown to the buyer', async () => {
  fakeOdoo({ error: { message: 'Odoo Server Error', data: { name: 'odoo.exceptions.AccessError', message: 'rahasia internal' } } });
  await assert.rejects(store('quote', []), (e) => e.status === undefined && /AccessError/.test(e.message));
});

test('unreachable Odoo becomes a friendly 503', async () => {
  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
  await assert.rejects(store('categories'), { status: 503 });
});
