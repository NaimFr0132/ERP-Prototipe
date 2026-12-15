const env = process.env;
const missing = ['ODOO_URL', 'ODOO_DB', 'ODOO_USER', 'ODOO_PASSWORD'].filter((k) => !env[k]);
if (missing.length) throw new Error(`Belum diisi di backend/.env: ${missing.join(', ')}. Lihat docs/AKTIVASI.md.`);

export const config = {
  port: Number(env.PORT || 4000),
  production: env.NODE_ENV === 'production',
  trustProxy: env.TRUST_PROXY === 'true',
  odoo: {
    url: env.ODOO_URL.replace(/\/+$/, ''),
    db: env.ODOO_DB,
    user: env.ODOO_USER,
    password: env.ODOO_PASSWORD,
  },
  site: {
    paymentChannel: env.PAYMENT_CHANNEL || '[REKENING TOKO]',
    paymentAccountName: env.PAYMENT_ACCOUNT_NAME || '[NAMA PEMILIK REKENING]',
    contact: env.CONTACT_INFO || '[KONTAK TOKO]',
  },
};
