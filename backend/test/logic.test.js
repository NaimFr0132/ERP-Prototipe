import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordId } from '../src/lib/http.js';
import { detectImageType } from '../src/lib/images.js';
import { maskEmail, maskPhone } from '../src/lib/orders.js';
import { createValidator } from '../src/lib/validate.js';

test('validator reports every field error at once', () => {
  const v = createValidator({ customerName: ' ', customerEmail: 'bukan-email', customerPhone: '0812-3456-7890', qty: '2.5' });
  v.text('customerName', 'Nama');
  v.email('customerEmail', 'Email');
  assert.equal(v.phone('customerPhone', 'Nomor kontak'), '0812-3456-7890');
  v.int('qty', 'Jumlah', { min: 1 });
  assert.deepEqual(Object.keys(v.errors).sort(), ['customerEmail', 'customerName', 'qty']);
  assert.throws(() => v.done(), (e) => e.status === 400 && e.fields.customerName === 'Nama wajib diisi');
});

test('transfer date cannot be in the future', () => {
  const v = createValidator({ d: '2999-01-01', ok: '2026-01-05' });
  assert.equal(v.pastDate('ok', 'Tanggal'), '2026-01-05');
  v.pastDate('d', 'Tanggal');
  assert.ok(v.errors.d);
});

test('image type comes from magic bytes, not the file name', () => {
  assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'jpg');
  assert.equal(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png');
  assert.equal(detectImageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1')), 'webp');
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
});

test('only positive integer ids reach Odoo', () => {
  assert.equal(recordId('42'), 42);
  for (const bad of ['0', '-1', '1.5', '1e3', 'abc', '', undefined, '12345678901']) assert.equal(recordId(bad), null);
});

test('masking hides most of the contact details', () => {
  assert.equal(maskEmail('budi@contoh.id'), 'bu**@contoh.id');
  assert.equal(maskEmail(''), '');
  assert.equal(maskPhone('081234567890'), '********7890');
});
