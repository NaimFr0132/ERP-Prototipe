from odoo import api, fields, models
from odoo.exceptions import UserError, ValidationError


class ProductTemplate(models.Model):
    _inherit = 'product.template'

    rk_published = fields.Boolean(
        string='Tampil di RuangKarya',
        help='Centang supaya produk ini muncul di toko online RuangKarya.',
    )
    min_qty = fields.Float(
        string='Stok Minimum per Varian',
        default=0.0,
        help='Varian dengan stok di bawah angka ini masuk menu Stok Rendah. Isi 0 untuk mematikan.',
    )

    @api.constrains('min_qty')
    def _check_min_qty(self):
        for product in self:
            if product.min_qty < 0:
                raise ValidationError("Stok minimum tidak boleh negatif.")


class ProductProduct(models.Model):
    _inherit = 'product.product'

    # Per varian: kaos M bisa habis walaupun kaos L masih banyak.
    is_low_stock = fields.Boolean(string='Stok Rendah', compute='_compute_is_low_stock', search='_search_is_low_stock')

    @api.depends('qty_available', 'product_tmpl_id.min_qty', 'type')
    def _compute_is_low_stock(self):
        for variant in self:
            minimum = variant.product_tmpl_id.min_qty
            # Hanya barang yang stoknya dilacak; jasa dan barang habis pakai tidak punya stok.
            variant.is_low_stock = variant.type == 'product' and minimum > 0 and variant.qty_available < minimum

    def _search_is_low_stock(self, operator, value):
        if operator not in ('=', '!='):
            raise UserError("Filter Stok Rendah hanya mendukung = dan !=.")
        # shortcut: menghitung stok semua varian yang punya batas di Python; cukup untuk katalog ratusan varian, ganti ke query SQL bila ribuan.
        candidates = self.search([('type', '=', 'product'), ('product_tmpl_id.min_qty', '>', 0)])
        low = candidates.filtered('is_low_stock')
        wanted = (operator == '=') == bool(value)
        return [('id', 'in' if wanted else 'not in', low.ids)]
