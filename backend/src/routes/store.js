import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { HttpError, notFound, paging, recordId } from '../lib/http.js';
import { detectImageType, IMAGE_MIME } from '../lib/images.js';
import { store } from '../lib/odoo.js';
import { maskEmail, maskPhone } from '../lib/orders.js';
import { rateLimit } from '../lib/rateLimit.js';
import { createValidator } from '../lib/validate.js';

// All data lives in Odoo. This router checks input, calls toko_baju.storefront, and shapes the reply.
export const storeRouter = Router();

const createLimit = rateLimit({ windowMs: 10 * 60_000, max: 10 });
const lookupLimit = rateLimit({ windowMs: 10 * 60_000, max: 30 });
const uploadLimit = rateLimit({ windowMs: 10 * 60_000, max: 10 });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20 } });

const SORTS = ['terbaru', 'harga-terendah', 'harga-tertinggi'];
const WRONG_ACCESS = 'Kode pesanan atau kode akses tidak cocok. Periksa kembali keduanya.';
const text = (s, max) => String(s ?? '').trim().slice(0, max);

storeRouter.get('/site', (req, res) => res.json(config.site));

storeRouter.get('/categories', async (req, res) => res.json(await store('categories')));

storeRouter.get('/products', async (req, res) => {
  const { page, pageSize } = paging(req.query);
  const sort = SORTS.includes(req.query.urut) ? req.query.urut : 'terbaru';
  res.json(await store('catalog', recordId(req.query.kategori) ?? false, text(req.query.q, 100), sort, page, pageSize));
});

storeRouter.get('/products/:id', async (req, res) => {
  const id = recordId(req.params.id);
  const product = id && (await store('product', id));
  if (!product) throw notFound('Produk');
  res.json(product);
});

storeRouter.get('/lookbook', async (req, res) => res.json(await store('lookbook')));

// Photos are read from Odoo and served from this origin, so the browser never talks to Odoo.
storeRouter.get('/images/:kind/:id', async (req, res) => {
  const id = recordId(req.params.id);
  const base64 = ['product', 'lookbook'].includes(req.params.kind) && id && (await store('image', req.params.kind, id));
  const buf = base64 ? Buffer.from(base64, 'base64') : null;
  const type = buf && detectImageType(buf); // never pass SVG or other active content through
  if (!type) throw notFound('Gambar');
  // The URL carries ?v=<waktu simpan terakhir>, so a new photo gets a new URL.
  res.set({ 'Content-Type': IMAGE_MIME[type], 'Cache-Control': 'public, max-age=604800, immutable' }).send(buf);
});

function readItems(body) {
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length < 1 || items.length > 20) throw new HttpError(400, 'Pilih 1 sampai 20 item untuk dipesan', { items: 'Daftar item tidak valid' });
  return items.map((it) => {
    const v = createValidator(it);
    const quantity = v.int('quantity', 'Jumlah', { min: 1, max: 999 });
    const productId = recordId(it?.productId);
    if (!productId) v.fail('items', 'Daftar item tidak valid');
    v.done();
    return { productId, quantity };
  });
}

// The review screen shows Odoo's prices, not the cart's.
storeRouter.post('/orders/quote', async (req, res) => res.json(await store('quote', readItems(req.body))));

storeRouter.post('/orders', createLimit, async (req, res) => {
  const v = createValidator(req.body);
  const customer = {
    name: v.text('customerName', 'Nama', { min: 2, max: 120 }),
    email: v.email('customerEmail', 'Email'),
    phone: v.phone('customerPhone', 'Nomor kontak'),
    address: v.text('shippingAddress', 'Alamat pengiriman', { min: 10, max: 500 }),
    note: v.text('customerNote', 'Catatan', { required: false, max: 2000 }),
  };
  v.done();
  res.status(201).json(await store('create_order', customer, readItems(req.body)));
});

storeRouter.post('/orders/lookup', lookupLimit, async (req, res) => {
  const order = await store('lookup', text(req.body?.orderCode, 40), text(req.body?.accessToken, 100));
  if (!order) throw new HttpError(404, WRONG_ACCESS);
  res.json({
    ...order,
    customerEmail: maskEmail(order.customerEmail),
    customerPhone: maskPhone(order.customerPhone),
    payment: { channel: config.site.paymentChannel, accountName: config.site.paymentAccountName },
  });
});

storeRouter.post('/orders/payments', uploadLimit, upload.single('proof'), async (req, res) => {
  const v = createValidator(req.body);
  const payment = {
    amount: v.int('amountClaimed', 'Nominal transfer', { min: 1, max: 1e12 }),
    senderName: v.text('senderName', 'Nama pengirim', { min: 2, max: 120 }),
    transferDate: v.pastDate('transferDate', 'Tanggal transfer'),
    reference: v.text('transferReference', 'Nomor referensi', { required: false, max: 100 }),
  };
  const type = req.file && detectImageType(req.file.buffer);
  if (!type) v.fail('proof', 'Unggah foto atau tangkapan layar bukti pembayaran (JPG, PNG, atau WebP)');
  v.done();

  const ok = await store('submit_payment', text(req.body.orderCode, 40), text(req.body.accessToken, 100), payment,
    req.file.buffer.toString('base64'), IMAGE_MIME[type]);
  if (!ok) throw new HttpError(404, WRONG_ACCESS);
  res.status(201).json({ status: 'WAITING_VERIFICATION' });
});
