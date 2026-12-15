# Panduan Aktivasi RuangKarya + Odoo

Panduan ini menyalakan seluruh sistem di laptop Windows, dari nol sampai bisa belanja.

```
Pembeli ──> RuangKarya (React)  ──>  Backend Express  ──JSON-RPC──>  Odoo 17  ──>  PostgreSQL
            toko di :4000/:5173       penghubung, :4000                  back office, :8069
Admin  ─────────────────────────────────────────────────────────────>  Odoo (seperti biasa)
```

- **Odoo** menyimpan semuanya: produk, varian ukuran/warna, foto, stok, pesanan, dan bukti transfer.
- **RuangKarya** hanya etalase. Backend-nya masuk ke Odoo sebagai user terbatas **RuangKarya API**, bukan sebagai admin.
- **Admin bekerja di Odoo seperti biasa.** RuangKarya tidak punya halaman admin sendiri.

## 1. Yang perlu ada

| Kebutuhan | Cek |
|---|---|
| Odoo 17 + virtualenv-nya (Python 3.10–3.12) | `D:\ERP\belajar-odoo\odoo-src\venv\Scripts\python.exe --version` |
| PostgreSQL berjalan, user `odoo` | `pg_isready` menjawab `accepting connections` |
| Node.js 22+ | `node --version` |

Python 3.13 ke atas belum didukung Odoo 17.

## 2. Hubungkan Odoo ke modul toko

Buka `D:\ERP\belajar-odoo\odoo-src\odoo.conf`. Baris pertama **wajib** `[options]`:

```ini
[options]
addons_path = addons,D:/Difa/ruangkarya/odoo_addons
db_host = localhost
db_port = 5432
db_user = odoo
db_password = PASSWORD_POSTGRES_ANDA
```

## 3. Buat database dan pasang modul

Di Windows, buat database dulu dengan `createdb`. Kalau dibuat oleh Odoo, PostgreSQL menolaknya dengan error
`collations with different collate and ctype values are not supported`.

```powershell
createdb -h localhost -U odoo -T template0 -E UTF8 toko_baju_dev
cd D:\ERP\belajar-odoo\odoo-src
.\venv\Scripts\python.exe odoo-bin -c odoo.conf -d toko_baju_dev -i toko_baju --stop-after-init
```

Perintah ini memasang Sales, Inventory, dan modul `toko_baju`, beserta **data contoh**: 5 produk dengan
ukuran S–XL dan beberapa warna, stok awal (ada yang banyak, sedikit, dan habis), serta 3 foto lookbook.
Semua foto masih gambar polos berisi tulisan "foto contoh". Ganti di Odoo kapan saja.

Untuk database tanpa data contoh, tambahkan `--without-demo=all`.

## 4. Nyalakan Odoo dan beri password ke user API

```powershell
.\venv\Scripts\python.exe odoo-bin -c odoo.conf -d toko_baju_dev
```

1. Buka http://localhost:8069, login `admin` / `admin`. Ganti password admin di menu profil.
2. **Settings > Users & Companies > Users > RuangKarya API**.
3. Klik **Action (ikon gerigi) > Change Password**, lalu isi password panjang dan acak. Simpan.

User ini haknya setara staf penjualan: boleh membuat kontak dan pesanan, dan membaca produk serta stok.
Dia tidak bisa mengubah pengaturan atau user lain.

## 5. Nyalakan RuangKarya

```powershell
cd D:\Difa\ruangkarya
copy backend\.env.example backend\.env      # lalu isi ODOO_PASSWORD dengan password langkah 4
npm install
npm run dev:backend      # terminal 1: API di http://localhost:4000
npm run dev:frontend     # terminal 2: toko di http://localhost:5173
```

Isi `ODOO_DB` dengan nama database dari langkah 3. Bila backend gagal start, pesannya menyebut variabel yang belum diisi.

Mode produksi, satu proses untuk toko dan API: `npm run build` lalu `npm start`, kemudian buka http://localhost:4000.

## 6. Coba belanja

1. Buka toko, pilih **Kaos Polos Premium**, pilih ukuran dan warna. Kombinasi yang stoknya habis tidak bisa dipilih.
2. Masukkan ke keranjang, isi data pengiriman, lalu kirim pesanan.
3. Simpan **kode pesanan** (misalnya `S00012`) dan **kode akses**. Lalu unggah gambar apa saja sebagai bukti transfer.

## 7. Pekerjaan admin sehari-hari (semua di Odoo)

Menu baru ada di **Sales > RuangKarya**.

| Tugas | Caranya |
|---|---|
| Tambah atau ubah produk | **Sales > RuangKarya > Produk Toko**. Isi nama, harga, kategori, dan foto. Centang **Tampil di RuangKarya**. |
| Ukuran dan warna | Tab **Attributes & Variants**: tambah atribut *Ukuran* dan *Warna* beserta nilainya. Odoo membuat varian otomatis. |
| Isi atau koreksi stok | Di form produk, klik **On Hand**, lalu **Update Quantity** per varian. Atau lewat **Inventory > Operations**. |
| Peringatan stok menipis | Isi **Stok Minimum per Varian** di produk. Varian yang stoknya kurang muncul di **RuangKarya > Stok Rendah**. |
| Cek bukti transfer | **RuangKarya > Bukti Transfer Masuk**. Buka pesanannya: bukti ada di chatter bagian kanan bawah. |
| Transfer cocok | Klik **Confirm**. Pembeli melihat status "Lunas, sedang dikemas", dan stok dipesan untuk pengiriman. |
| Transfer tidak cocok | Ubah **Bukti Transfer** menjadi *Bukti ditolak*, isi alasannya, lalu simpan. Pembeli melihat alasan itu dan bisa kirim ulang. |
| Kirim barang | Klik tombol **Delivery** di pesanan, lalu **Validate**. Pembeli melihat status "Sudah dikirim". |
| Batalkan pesanan | Klik **Cancel**. |
| Lookbook | **RuangKarya > Lookbook**: unggah foto, beri judul, dan hubungkan ke produk. |
| Sembunyikan produk | Hapus centang **Tampil di RuangKarya**. Produk langsung hilang dari toko. |

Harga, foto, dan stok yang diubah di Odoo langsung tampil di toko tanpa restart.

## 8. Tes

```powershell
# Odoo: 11 tes (stok rendah, katalog, harga, stok, alur pesan-bayar-konfirmasi, lewat jalur RPC)
cd D:\ERP\belajar-odoo\odoo-src
.\venv\Scripts\python.exe odoo-bin -c odoo.conf -d toko_baju_dev -u toko_baju --test-tags /toko_baju --stop-after-init
# Lulus bila ada baris: 0 failed, 0 error(s) of 11 tests

# Backend: 9 tes
cd D:\Difa\ruangkarya
npm test
```

Jalankan perintah tes Odoo dari PowerShell. Git Bash mengubah `/toko_baju` menjadi path folder, sehingga tes tidak jalan.

## Masalah yang sering muncul

| Gejala | Penyebab |
|---|---|
| `MissingSectionHeaderError` | Baris `[options]` tidak ada di `odoo.conf`. |
| `collations with different collate and ctype` | Database dibuat oleh Odoo. Buat dengan `createdb` (langkah 3). |
| Toko menampilkan "Toko sedang tidak bisa dihubungi" | Odoo belum menyala, atau `ODOO_URL` salah. |
| Backend log: `Login ke Odoo gagal` | `ODOO_DB`, `ODOO_USER`, atau `ODOO_PASSWORD` salah. Ulangi langkah 4. |
| Produk tidak muncul di toko | **Tampil di RuangKarya** belum dicentang, atau **Can be Sold** mati. |
| Sesudah mengubah kode Python modul | Restart Odoo dan jalankan `-u toko_baju`. |
