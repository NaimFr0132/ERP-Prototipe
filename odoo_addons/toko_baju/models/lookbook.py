from odoo import fields, models


class Lookbook(models.Model):
    _name = 'toko_baju.lookbook'
    _description = 'Foto Lookbook RuangKarya'
    _inherit = ['image.mixin']
    _order = 'sequence, id desc'

    name = fields.Char(string='Judul', required=True)
    caption = fields.Text(string='Keterangan')
    sequence = fields.Integer(default=10)
    active = fields.Boolean(default=True)
    product_tmpl_id = fields.Many2one(
        'product.template', string='Produk Terkait', domain=[('rk_published', '=', True)],
        help='Pembeli bisa klik foto ini untuk membuka produknya.',
    )
