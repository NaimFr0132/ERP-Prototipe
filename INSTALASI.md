# Instalasi dan Cara Menggunakan RuangKarya

RuangKarya adalah toko baju online dengan Odoo 17 sebagai tempat kerja admin. Satu perintah Docker menyalakan semuanya:

| Bagian | Alamat | Dipakai oleh |
|---|---|---|
| Toko | http://localhost:4000 | Pembeli |
| Odoo | http://localhost:8069 | Admin |
| Database PostgreSQL | tidak dibuka keluar | Odoo |

## 1. Instalasi

### Yang dibutuhkan

- **Docker Desktop**. Di Windows, Docker memakai WSL 2. Unduh di https://www.docker.com/products/docker-desktop/
- Ruang kosong sekitar 5 GB dan koneksi internet saat pertama kali dijalankan.
- Port 4000 dan 8069 tidak sedang dipakai program lain.

Odoo, Python, Node.js, dan PostgreSQL tidak perlu dipasang sendiri.

### Langkah

1. Buka Docker Desktop dan tunggu sampai statusnya berjalan.
2. Buka PowerShell di folder proyek, lalu jalankan:

   ```powershell
   cd D:\Difa\ruangkarya
   docker compose up --build
   ```

3. Tunggu sampai muncul baris `RuangKarya API berjalan di http://localhost:4000`. Pertama kali butuh beberapa menit,
   karena Docker mengunduh Odoo lalu memasang modul dan data contoh.
4. Buka toko di http://localhost:4000 dan Odoo di http://localhost:8069. Login Odoo: `admin` / `admin`.
5. Ganti password admin: klik foto profil di kanan atas Odoo, **My Profile > Account Security > Change Password**.

### Isi rekening dan kontak toko

Selama belum diisi, toko menampilkan `[REKENING TOKO]` dan `[KONTAK TOKO]`. Buat file bernama `.env` di folder proyek:

```ini
PAYMENT_CHANNEL=BCA 1234567890
PAYMENT_ACCOUNT_NAME=Nama Pemilik Rekening
CONTACT_INFO=WhatsApp 0812-3456-7890
```

Lalu jalankan lagi `docker compose up --build`. File `.env` tidak ikut ke Git.

## 2. Menyalakan dan mematikan

Jalankan semua perintah di folder proyek.

| Keperluan | Perintah |
|---|---|
| Menyalakan | `docker compose up --build` |
| Menyalakan di latar belakang | `docker compose up --build -d` |
| Mematikan, data tetap ada | `docker compose down` |
| Melihat status | `docker compose ps` |
| Melihat log | `docker compose logs -f odoo` atau `docker compose logs -f toko` |
| **Menghapus semua data** dan mulai dari nol | `docker compose down -v` |

Setelah mengubah kode, jalankan lagi `docker compose up --build`. Produk dan pesanan tidak hilang.

## 3. Cara belanja (pembeli)

1. Buka **Koleksi**. Cari nama, pilih kategori, atau ubah urutan, lalu klik foto produk.
2. Pilih ukuran dan warna, lalu klik **Beli Sekarang** atau **Tambah ke Keranjang**. Pilihan yang stoknya habis tidak bisa dipesan.
3. Di halaman Pemesanan, klik **Lanjut isi data**, isi data pengiriman, klik **Tinjau pesanan**, lalu **Kirim Pesanan**.
4. Simpan **kode pesanan** dan **kode akses**. Keduanya dibutuhkan untuk membuka pesanan lagi.
5. Transfer sesuai total, isi data transfer, unggah buktinya (JPG, PNG, atau WebP, maksimal 5 MB), lalu klik **Kirim Bukti Pembayaran**.
6. Pantau status di **Cek Pesanan**.

| Status | Artinya |
|---|---|
| Menunggu pembayaran | Bukti transfer belum dikirim, atau ditolak dan perlu dikirim ulang |
| Menunggu verifikasi admin | Bukti sudah masuk dan sedang dicek |
| Lunas, sedang dikemas | Admin sudah menerima pembayaran |
| Sudah dikirim | Barang sudah dikirim |
| Dibatalkan | Pesanan dibatalkan |

## 4. Cara kerja admin (Odoo)

Buka aplikasi **Sales**, lalu menu **RuangKarya**.

### Memproses pesanan

1. Buka **RuangKarya > Bukti Transfer Masuk**, lalu pilih pesanannya. Gambar bukti ada di bagian pesan (chatter).
2. Cocokkan dengan mutasi rekening:
   - **Cocok:** klik **Confirm**.
   - **Tidak cocok:** ubah **Bukti Transfer** menjadi *Bukti ditolak*, isi **Alasan Bukti Ditolak**, lalu simpan. Pembeli melihat alasannya dan bisa mengirim ulang.
3. Setelah barang dikemas, klik tombol **Delivery** di pesanan, lalu **Validate**.

Stok baru dipesan saat **Confirm** diklik. Kalau dua pembeli berebut stok terakhir, admin yang menentukan.

### Menambah produk

1. Buka **RuangKarya > Produk Toko**, lalu klik **New**.
2. Isi nama, harga, kategori, dan foto.
3. Pastikan **Can be Sold** dan **Tampil di RuangKarya** tercentang. Kalau salah satunya mati, produk tidak muncul di toko.
4. Di tab **Attributes & Variants**, tambahkan Ukuran dan Warna, lalu simpan.
5. Klik **On Hand**, lalu isi jumlah stok tiap varian.
6. Isi **Stok Minimum per Varian** kalau ingin diingatkan saat stok menipis.

### Pekerjaan lain

| Keperluan | Tempatnya |
|---|---|
| Semua pesanan dari toko | **RuangKarya > Pesanan Online** |
| Varian yang perlu diisi ulang | **RuangKarya > Stok Rendah** |
| Foto inspirasi | **RuangKarya > Lookbook** |
| Menyembunyikan produk | Hapus centang **Tampil di RuangKarya** |

Perubahan harga, foto, dan stok langsung tampil di toko setelah halamannya dimuat ulang.

## 5. Cadangan data

Buka http://localhost:8069/web/database/manager, klik **Backup** pada `toko_baju`, isi master password (bawaannya `admin`),
lalu pilih format **zip**. File zip berisi database beserta foto dan bukti transfer.

Buat cadangan sebelum menjalankan `docker compose down -v`.

## 6. Kalau ada masalah

| Gejala | Solusi |
|---|---|
| `failed to connect to the docker API` | Docker Desktop belum menyala. Buka dulu dan tunggu sampai siap. |
| `port is already allocated` atau `ports are not available` | Port 4000 atau 8069 sedang dipakai, misalnya oleh Odoo yang dijalankan tanpa Docker. Matikan program itu. |
| Toko belum bisa dibuka | Toko menunggu Odoo siap. Cek dengan `docker compose ps`, lalu lihat `docker compose logs odoo`. |
| "Toko sedang tidak bisa dihubungi" | Odoo mati atau sedang menyala ulang. Cek `docker compose logs odoo`. |
| Produk tidak muncul di toko | Centang **Can be Sold** dan **Tampil di RuangKarya**. |
| `password authentication failed` setelah mengubah `DB_PASSWORD` | Password database hanya dibaca saat pertama kali dibuat. Kembalikan ke nilai lama. |

## 7. Sebelum dibuka ke orang lain

Pengaturan bawaan hanya untuk laptop sendiri, dan kedua port hanya bisa dibuka dari komputer ini. Sebelum dipasang di server:

- Ganti password admin Odoo.
- Tutup alamat `/web/database` di reverse proxy. Halaman itu bisa mengunduh dan menghapus database, dan master password-nya
  kembali ke `admin` setiap kali container dibuat ulang.
- Isi `ODOO_API_PASSWORD` di `.env` dengan password acak yang panjang.
- Isi `DB_PASSWORD` di `.env` **sebelum pertama kali dijalankan**.
- Pasang HTTPS lewat reverse proxy.

Untuk menjalankan tanpa Docker, lihat [docs/AKTIVASI.md](docs/AKTIVASI.md).
