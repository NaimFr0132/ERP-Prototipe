from markupsafe import Markup

from odoo import Command, api, models
from odoo.exceptions import UserError
from odoo.tools import consteq

ORIGIN = 'RuangKarya'
PUBLISHED = [('rk_published', '=', True), ('sale_ok', '=', True)]
SORTS = {
    'terbaru': 'create_date desc, id desc',
    'harga-terendah': 'list_price asc, id',
    'harga-tertinggi': 'list_price desc, id',
}
def _from_buyer(order):
    # Catatan internal atas nama pembeli: tidak mengirim email, dan user API tidak butuh alamat email.
    return {'author_id': order.partner_id.id, 'subtype_xmlid': 'mail.mt_note'}


def _utc(dt):
    # Odoo menyimpan waktu UTC tanpa zona; tanpa "Z" browser mengira itu jam lokal dan jamnya bergeser.
    return dt.isoformat(timespec='seconds') + 'Z'


PROOF_EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}


class Storefront(models.AbstractModel):
    """Semua yang boleh dipanggil backend RuangKarya lewat JSON-RPC.

    Setiap method publik wajib @api.model: tanpa itu, RPC membaca argumen pertama sebagai id record.

    Dipanggil sebagai user "RuangKarya API" yang haknya terbatas. Isinya berasal dari pembeli di
    internet, jadi setiap nilai diperiksa ulang di sini walaupun backend sudah memeriksanya.
    """
    _name = 'toko_baju.storefront'
    _description = 'API toko RuangKarya'

    # ---------- katalog ----------

    @api.model
    def categories(self):
        cats = self.env['product.template'].search(PUBLISHED).categ_id.sorted('name')
        return [{'id': c.id, 'name': c.name} for c in cats]

    @api.model
    def catalog(self, category_id=False, query='', sort='terbaru', page=1, page_size=24):
        domain = list(PUBLISHED)
        if category_id:
            domain.append(('categ_id', 'child_of', int(category_id)))
        if query:
            domain.append(('name', 'ilike', str(query)[:100]))
        page, page_size = max(1, int(page)), min(48, max(1, int(page_size)))
        templates = self.env['product.template']
        found = templates.search(domain, order=SORTS.get(sort, SORTS['terbaru']), limit=page_size, offset=(page - 1) * page_size)
        return {
            'items': [self._card(t) for t in found],
            'total': templates.search_count(domain),
            'page': page,
            'pageSize': page_size,
        }

    @api.model
    def product(self, template_id):
        t = self.env['product.template'].search(PUBLISHED + [('id', '=', int(template_id))])
        if not t:
            return False
        return {
            **self._card(t),
            'description': t.description_sale or '',
            'attributes': [
                {
                    'id': line.attribute_id.id,
                    'name': line.attribute_id.name,
                    'values': [{'id': v.id, 'name': v.name} for v in line.product_template_value_ids._only_active()],
                }
                for line in t.attribute_line_ids
            ],
            'variants': [
                {
                    'id': v.id,
                    'valueIds': v.product_template_attribute_value_ids.ids,
                    'price': v.lst_price,
                    'stock': self._stock(v),
                }
                for v in t.product_variant_ids
            ],
        }

    @api.model
    def lookbook(self):
        return [
            {
                'id': look.id,
                'title': look.name,
                'caption': look.caption or '',
                'productId': look.product_tmpl_id.rk_published and look.product_tmpl_id.id,
                'imageVersion': self._version(look),
            }
            for look in self.env['toko_baju.lookbook'].search([])
        ]

    @api.model
    def image(self, kind, record_id):
        """Foto dalam base64, atau False. Hanya produk yang tampil dan lookbook aktif."""
        model, extra = {'product': ('product.template', PUBLISHED), 'lookbook': ('toko_baju.lookbook', [])}.get(kind, (None, None))
        if not model:
            return False
        record = self.env[model].search([('id', '=', int(record_id))] + extra, limit=1)
        return record.image_1024.decode() if record.image_1024 else False

    def _card(self, t):
        return {
            'id': t.id,
            'name': t.name,
            'category': t.categ_id.name,
            'price': t.list_price,
            'inStock': t.type != 'product' or t.qty_available > 0,
            'imageVersion': self._version(t),
        }

    @staticmethod
    def _stock(variant):
        return int(variant.qty_available) if variant.type == 'product' else None

    @staticmethod
    def _version(record):
        # Berubah setiap kali admin menyimpan record, jadi browser mengambil foto baru.
        return int(record.write_date.timestamp())

    # ---------- pesanan ----------

    @api.model
    def quote(self, lines):
        """Harga dan total dihitung Odoo, tidak pernah dari browser."""
        order = self.env['sale.order'].new({
            'partner_id': self.env.ref('base.public_partner').id,
            'order_line': self._order_lines(lines),
        })
        return self._summary(order)

    @api.model
    def create_order(self, customer, lines):
        c = customer if isinstance(customer, dict) else {}
        name, email, phone, address, note = (str(c.get(k) or '').strip() for k in ('name', 'email', 'phone', 'address', 'note'))
        if not (2 <= len(name) <= 120 and '@' in email and len(email) <= 254 and 8 <= len(phone) <= 20 and 10 <= len(address) <= 500):
            raise UserError("Data pemesan belum lengkap. Periksa nama, email, nomor kontak, dan alamat.")
        line_commands = self._order_lines(lines)  # cek stok dulu supaya tidak ada kontak yatim
        partner = self.env['res.partner'].create({'name': name, 'email': email, 'phone': phone, 'street': address})
        order = self.env['sale.order'].create({'partner_id': partner.id, 'origin': ORIGIN, 'order_line': line_commands})
        if note:
            order.message_post(body=Markup('<p><b>Catatan pembeli:</b> %s</p>') % note[:2000], **_from_buyer(order))
        order._portal_ensure_token()
        return {'orderCode': order.name, 'accessToken': order.access_token, 'total': order.amount_total}

    @api.model
    def lookup(self, order_code, access_token):
        order = self._find(order_code, access_token)
        if not order:
            return False
        return {
            **self._summary(order),
            'orderCode': order.name,
            'status': order._rk_status(),
            'createdAt': _utc(order.create_date),
            'confirmedAt': order.state == 'sale' and _utc(order.date_order),
            'customerName': order.partner_id.name,
            'customerEmail': order.partner_id.email or '',
            'customerPhone': order.partner_id.phone or '',
            'rejectionNote': order.rk_payment_state == 'rejected' and (order.rk_rejection_note or 'Bukti tidak sesuai.'),
        }

    @api.model
    def submit_payment(self, order_code, access_token, payment, proof_base64, mimetype):
        order = self._find(order_code, access_token)
        if not order:
            return False
        if order._rk_status() != 'PENDING_PAYMENT':
            raise UserError("Pesanan ini tidak sedang menunggu pembayaran.")
        if mimetype not in PROOF_EXT:
            raise UserError("Bukti pembayaran harus gambar JPG, PNG, atau WebP.")
        p = payment if isinstance(payment, dict) else {}
        proof = self.env['ir.attachment'].create({
            'name': f'bukti-transfer-{order.name}.{PROOF_EXT[mimetype]}',
            'datas': proof_base64,
            'mimetype': mimetype,
            'res_model': 'sale.order',
            'res_id': order.id,
        })
        order.message_post(
            body=Markup(
                '<p><b>Bukti transfer dari pembeli.</b> Cocokkan dengan mutasi rekening, lalu klik Confirm.</p>'
                '<ul><li>Nominal: Rp %s</li><li>Nama pengirim: %s</li><li>Tanggal: %s</li><li>Referensi: %s</li></ul>'
            ) % (f"{int(p.get('amount') or 0):,}".replace(',', '.'), p.get('senderName') or '-', p.get('transferDate') or '-', p.get('reference') or '-'),
            attachment_ids=proof.ids,
            **_from_buyer(order),
        )
        order.write({'rk_payment_state': 'submitted', 'rk_rejection_note': False})
        return True

    def _find(self, order_code, access_token):
        """Pesanan RuangKarya, hanya bila kode akses cocok. Kode salah dan pesanan tidak ada tampak sama."""
        token = str(access_token or '').strip()
        order = self.env['sale.order'].search([('name', '=', str(order_code or '').strip().upper()), ('origin', '=', ORIGIN)], limit=1)
        if order and token and order.access_token and consteq(order.access_token, token):
            return order
        return self.env['sale.order']

    def _order_lines(self, lines):
        if not isinstance(lines, list) or not 1 <= len(lines) <= 20:
            raise UserError("Pilih 1 sampai 20 item untuk dipesan.")
        wanted = {}
        for line in lines:
            product_id, qty = int(line['productId']), int(line['quantity'])
            if not 1 <= qty <= 999:
                raise UserError("Jumlah per item harus 1 sampai 999.")
            wanted[product_id] = wanted.get(product_id, 0) + qty
        variants = self.env['product.product'].search([('id', 'in', list(wanted))] + [('product_tmpl_id.' + f, op, v) for f, op, v in PUBLISHED])
        if len(variants) != len(wanted):
            raise UserError("Salah satu produk sudah tidak dijual. Hapus dari keranjang lalu coba lagi.")
        for v in variants:
            stock = self._stock(v)
            if stock is not None and stock < wanted[v.id]:
                raise UserError(f'Stok "{v.display_name}" habis.' if stock <= 0 else f'Stok "{v.display_name}" tinggal {stock}. Kurangi jumlahnya lalu coba lagi.')
        # shortcut: stok dicek saat pesan, tapi baru dipesan (reserved) saat admin klik Confirm; dua pembeli bisa berebut sisa stok terakhir, admin yang memutuskan.
        return [Command.create({'product_id': v.id, 'product_uom_qty': wanted[v.id]}) for v in variants]

    @staticmethod
    def _summary(order):
        return {
            'lines': [
                {
                    'productId': line.product_id.id,
                    'name': line.product_id.display_name,
                    'quantity': int(line.product_uom_qty),
                    'unitPrice': line.price_unit,
                    'subtotal': line.price_total,
                }
                for line in order.order_line
            ],
            'total': order.amount_total,
        }
