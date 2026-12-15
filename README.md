# RuangKarya

Toko baju online dengan **Odoo 17 sebagai back office**. Pembeli belanja di RuangKarya, sedangkan admin
mengelola produk, varian ukuran/warna, stok, pesanan, dan verifikasi transfer di Odoo seperti biasa.

```
ruangkarya/
  odoo_addons/toko_baju/   Modul Odoo: field toko, stok minimum per varian, lookbook, API toko, data contoh
  backend/                 Node.js + Express: penghubung tipis ke Odoo lewat JSON-RPC
  frontend/                React + Vite: toko untuk pembeli
  docs/AKTIVASI.md         Cara menyalakan semuanya dan panduan kerja admin
```

## Alur

```
Pembeli ─> React ─> Express ─JSON-RPC─> toko_baju.storefront (Odoo) ─> sale.order, stock, product
Admin   ───────────────────────────────> Odoo: Confirm = lunas, Validate delivery = terkirim
```

## Keputusan desain

- **Odoo satu-satunya sumber data.** RuangKarya tidak punya database sendiri, jadi stok dan harga tidak pernah berbeda antara toko dan gudang.
- **Satu pintu API.** Backend hanya boleh memanggil model `toko_baju.storefront`. Model ini memeriksa ulang semua input, karena input berasal dari internet.
- **Hak akses minimal.** Backend masuk sebagai user `RuangKarya API` dengan hak staf penjualan, bukan admin. Tes Odoo berjalan sebagai user itu, jadi hak yang kurang langsung ketahuan.
- **Harga dihitung Odoo.** Keranjang di browser hanya menyimpan pilihan. Total pesanan selalu dihitung ulang oleh Odoo.
- **Pesanan tanpa akun.** Pembeli memakai kode pesanan dan kode akses (`access_token` portal Odoo), dibandingkan dengan `consteq`.
- **Bukti transfer** disimpan sebagai lampiran di chatter pesanan. Jenis file diperiksa dari isi file, bukan dari namanya.
- **Admin tidak perlu belajar alur baru.** Yang ditambahkan ke Odoo hanya menu *Sales > RuangKarya* dan dua field di pesanan.

## Menjalankan

### Dengan Docker (paling mudah)

Panduan lengkap instalasi dan cara pakai: [INSTALASI.md](INSTALASI.md).

Nyalakan Docker Desktop, lalu di folder ini:

```powershell
docker compose up --build
```

Pertama kali butuh beberapa menit: Odoo memasang modul dan data contoh. Toko ada di http://localhost:4000 dan
admin di http://localhost:8069 (`admin` / `admin`).

- Matikan: `Ctrl+C`, atau `docker compose down`. Data tetap tersimpan.
- Hapus semua data dan mulai dari nol: `docker compose down -v`.
- Rekening dan kontak toko: buat file `.env` di folder ini berisi `PAYMENT_CHANNEL=`, `PAYMENT_ACCOUNT_NAME=`, dan `CONTACT_INFO=`.
- Sebelum dibuka ke jaringan lain, isi juga `ODOO_API_PASSWORD` dan ganti password admin di Odoo. Isi `DB_PASSWORD` sebelum
  pertama kali dijalankan, karena password database tidak ikut berubah sesudahnya.

### Tanpa Docker

Lihat [docs/AKTIVASI.md](docs/AKTIVASI.md). Ringkasnya:

```powershell
createdb -h localhost -U odoo -T template0 -E UTF8 toko_baju_dev
odoo-bin -c odoo.conf -d toko_baju_dev -i toko_baju          # di folder Odoo 17
npm install; npm run dev:backend; npm run dev:frontend       # di folder ini, setelah mengisi backend/.env
```

## Tes

- Odoo: 11 tes di `odoo_addons/toko_baju/tests`. Isinya stok rendah per varian, katalog hanya menampilkan produk yang tampil, harga dari Odoo, penolakan stok kurang, dan alur pesan, bayar, tolak, lalu konfirmasi. Semua dipanggil lewat jalur RPC sebagai user API.
- Backend: `npm test` menjalankan 9 tes. Isinya validasi input, deteksi jenis gambar, penyamaran kontak, dan penghubung Odoo dengan `fetch` palsu.

## Batas yang diketahui

- Stok dicek saat pesanan dibuat, tapi baru dipesan (reserved) saat admin klik Confirm. Dua pembeli bisa berebut sisa stok terakhir, dan admin yang memutuskan.
- Pembayaran masih transfer manual dengan unggah bukti. Belum ada payment gateway.
- Rate limit disimpan di memori proses. Untuk banyak instance, pindahkan ke Redis.
- Foto produk dan lookbook di data contoh masih gambar polos.
