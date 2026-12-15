from odoo import fields, models


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    rk_payment_state = fields.Selection(
        [('none', 'Belum ada bukti'), ('submitted', 'Bukti masuk, perlu dicek'), ('rejected', 'Bukti ditolak')],
        string='Bukti Transfer', default='none', tracking=True,
        help='Pilih "Bukti ditolak" dan isi alasannya bila transfer tidak cocok. Pembeli lalu bisa kirim ulang.',
    )
    rk_rejection_note = fields.Char(string='Alasan Bukti Ditolak', help='Ditampilkan ke pembeli di halaman Cek Pesanan.')

    def _rk_status(self):
        """Status yang dilihat pembeli. Admin cukup memakai tombol Odoo biasa: Confirm = lunas, Validate pengiriman = selesai."""
        self.ensure_one()
        if self.state == 'cancel':
            return 'CANCELLED'
        if self.state == 'sale':
            return 'COMPLETED' if self.delivery_status == 'full' else 'PAID'
        return 'WAITING_VERIFICATION' if self.rk_payment_state == 'submitted' else 'PENDING_PAYMENT'
