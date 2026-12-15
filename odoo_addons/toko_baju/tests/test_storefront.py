import base64
import io

from PIL import Image

from odoo import Command
from odoo.api import call_kw
from odoo.exceptions import UserError
from odoo.tests import TransactionCase, tagged


def png_base64():
    buf = io.BytesIO()
    Image.new('RGB', (4, 4), 'red').save(buf, 'PNG')
    return base64.b64encode(buf.getvalue()).decode()


@tagged('post_install', '-at_install')
class TestStorefront(TransactionCase):
    """Alur pembeli, dipanggil sebagai user "RuangKarya API" seperti backend Express memanggilnya."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.storefront = cls.env['toko_baju.storefront'].with_user(cls.env.ref('toko_baju.user_ruangkarya_api'))
        cls.kaos = cls.env['product.template'].create({
            'name': 'Kaos Uji', 'detailed_type': 'product', 'list_price': 100000,
            'taxes_id': [Command.clear()], 'rk_published': True,
        })
        cls.varian = cls.kaos.product_variant_id
        cls.env['stock.quant']._update_available_quantity(cls.varian, cls.env.ref('stock.stock_location_stock'), 3)
        cls.pembeli = {'name': 'Budi', 'email': 'budi@contoh.id', 'phone': '081234567890', 'address': 'Jl. Slamet Riyadi 1, Surakarta', 'note': 'Tolong dibungkus kado'}

    def rpc(self, method, *args):
        # Jalur yang sama dengan JSON-RPC dari backend Express.
        return call_kw(self.storefront, method, list(args), {})

    def _pesan(self, qty=1):
        return self.rpc('create_order', self.pembeli, [{'productId': self.varian.id, 'quantity': qty}])

    def test_katalog_hanya_produk_yang_tampil(self):
        tersembunyi = self.env['product.template'].create({'name': 'Rahasia', 'rk_published': False})
        ids = [p['id'] for p in self.rpc('catalog', False, '', 'terbaru', 1, 48)['items']]
        self.assertIn(self.kaos.id, ids)
        self.assertNotIn(tersembunyi.id, ids)
        self.assertFalse(self.rpc('product', tersembunyi.id))
        self.assertEqual(self.rpc('product', self.kaos.id)['variants'][0]['stock'], 3)

    def test_harga_dari_odoo_bukan_dari_browser(self):
        quote = self.rpc('quote', [{'productId': self.varian.id, 'quantity': 2, 'price': 1}])
        self.assertEqual(quote['total'], 200000)
        self.assertEqual(quote['lines'][0]['unitPrice'], 100000)

    def test_tolak_melebihi_stok(self):
        with self.assertRaisesRegex(UserError, 'tinggal 3'):
            self._pesan(qty=4)

    def test_tolak_produk_yang_tidak_tampil(self):
        self.kaos.rk_published = False
        with self.assertRaises(UserError):
            self._pesan()

    def test_alur_pesan_bayar_konfirmasi(self):
        o = self._pesan(qty=2)
        self.assertEqual(o['total'], 200000)
        self.assertFalse(self.rpc('lookup', o['orderCode'], 'kode-salah'))
        self.assertEqual(self.rpc('lookup', o['orderCode'], o['accessToken'])['status'], 'PENDING_PAYMENT')

        bayar = {'amount': 200000, 'senderName': 'Budi', 'transferDate': '2026-12-01'}
        self.assertFalse(self.rpc('submit_payment', o['orderCode'], 'kode-salah', bayar, png_base64(), 'image/png'))
        self.assertTrue(self.rpc('submit_payment', o['orderCode'], o['accessToken'], bayar, png_base64(), 'image/png'))
        self.assertEqual(self.rpc('lookup', o['orderCode'], o['accessToken'])['status'], 'WAITING_VERIFICATION')
        with self.assertRaises(UserError):  # tidak bisa kirim dua kali selama masih dicek
            self.rpc('submit_payment', o['orderCode'], o['accessToken'], bayar, png_base64(), 'image/png')

        order = self.env['sale.order'].search([('name', '=', o['orderCode'])])
        self.assertEqual(len(order.message_ids.attachment_ids), 1)
        order.write({'rk_payment_state': 'rejected', 'rk_rejection_note': 'Nominal kurang'})
        hasil = self.rpc('lookup', o['orderCode'], o['accessToken'])
        self.assertEqual((hasil['status'], hasil['rejectionNote']), ('PENDING_PAYMENT', 'Nominal kurang'))

        order.action_confirm()  # admin: transfer cocok, klik Confirm
        hasil = self.rpc('lookup', o['orderCode'], o['accessToken'])
        self.assertEqual(hasil['status'], 'PAID')
        self.assertTrue(hasil['confirmedAt'].endswith('Z'))  # UTC eksplisit, browser mengubah ke jam lokal
