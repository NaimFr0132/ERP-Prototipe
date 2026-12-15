import { config } from '../config.js';
import { HttpError } from './http.js';

// Odoo's UserError/ValidationError text is written for buyers (stok habis, produk tidak dijual); anything else is a server bug.
const BUYER_ERRORS = new Set(['odoo.exceptions.UserError', 'odoo.exceptions.ValidationError']);
let uid = null;

async function rpc(service, method, args) {
  let res;
  try {
    res = await fetch(`${config.odoo.url}/jsonrpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { service, method, args } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    console.error('Odoo tidak bisa dihubungi:', err.message);
    throw new HttpError(503, 'Toko sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.');
  }
  const body = await res.json();
  if (body.error) {
    const e = body.error.data ?? {};
    if (BUYER_ERRORS.has(e.name)) throw new HttpError(409, e.message);
    throw new Error(`Odoo ${service}.${method}: ${e.name ?? ''} ${e.message ?? body.error.message}`);
  }
  return body.result;
}

// Every call goes to one Odoo model, toko_baju.storefront, as the limited "RuangKarya API" user.
export async function store(method, ...args) {
  const { db, user, password } = config.odoo;
  uid ||= await rpc('common', 'login', [db, user, password]);
  if (!uid) throw new Error('Login ke Odoo gagal: periksa ODOO_DB, ODOO_USER, dan ODOO_PASSWORD di backend/.env');
  return rpc('object', 'execute_kw', [db, uid, password, 'toko_baju.storefront', method, args]);
}
