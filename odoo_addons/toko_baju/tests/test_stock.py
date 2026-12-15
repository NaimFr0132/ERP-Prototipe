from odoo.exceptions import ValidationError
from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install')
class TestStokRendah(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.gudang = cls.env.ref('stock.stock_location_stock')

    def _varian(self, stok, minimum, jenis='product'):
        produk = self.env['product.template'].create({'name': 'Uji', 'detailed_type': jenis, 'min_qty': minimum})
        varian = produk.product_variant_id
        if stok:
            self.env['stock.quant']._update_available_quantity(varian, self.gudang, stok)
        return varian

    def test_stok_di_bawah_minimum_rendah(self):
        self.assertTrue(self._varian(stok=2, minimum=5).is_low_stock)

    def test_stok_cukup_tidak_rendah(self):
        self.assertFalse(self._varian(stok=10, minimum=5).is_low_stock)
        self.assertFalse(self._varian(stok=5, minimum=5).is_low_stock)

    def test_minimum_nol_berarti_mati(self):
        self.assertFalse(self._varian(stok=0, minimum=0).is_low_stock)

    def test_jasa_tidak_pernah_rendah(self):
        self.assertFalse(self._varian(stok=0, minimum=5, jenis='service').is_low_stock)

    def test_filter_stok_rendah_bisa_dicari(self):
        rendah, aman = self._varian(stok=1, minimum=5), self._varian(stok=9, minimum=5)
        hasil = self.env['product.product'].search([('is_low_stock', '=', True)])
        self.assertIn(rendah, hasil)
        self.assertNotIn(aman, hasil)
        self.assertIn(aman, self.env['product.product'].search([('is_low_stock', '=', False)]))

    def test_minimum_negatif_ditolak(self):
        with self.assertRaises(ValidationError):
            self.env['product.template'].create({'name': 'Negatif', 'min_qty': -1})
