import { Link } from 'react-router';
import { useApi } from '../api.js';
import { EmptyState, useTitle } from '../ui.jsx';

export function About() {
  useTitle('Tentang');
  return (
    <div className="container page prose-page">
      <h1>Tentang RuangKarya</h1>
      <p className="lead">RuangKarya adalah toko baju lokal untuk pakaian sehari-hari: kaos, kemeja, outer, dan celana dengan bahan yang nyaman.</p>
      <h2>Yang bisa Anda lakukan di sini</h2>
      <ul className="prose-list">
        <li><Link to="/katalog" className="text-link">Koleksi</Link>: pilih produk, ukuran, dan warna. Stok yang tampil selalu sesuai gudang.</li>
        <li><Link to="/lookbook" className="text-link">Lookbook</Link>: inspirasi padu padan dari koleksi kami.</li>
        <li>Belanja daring: kirim pesanan, transfer ke rekening toko, lalu unggah bukti. Pesanan dikemas setelah admin memeriksa pembayaran.</li>
      </ul>
      <h2>Cara kerja di balik layar</h2>
      <p>Produk, stok, dan pesanan dikelola di sistem ERP Odoo. Toko ini membaca data langsung dari sana, jadi harga dan stok yang Anda lihat selalu sama dengan catatan toko.</p>
    </div>
  );
}

export function Privacy() {
  useTitle('Kebijakan Privasi');
  const site = useApi('/site');
  return (
    <div className="container page prose-page">
      <h1>Kebijakan Privasi</h1>
      <h2>Data yang kami kumpulkan</h2>
      <p>Saat memesan: nama, email, nomor kontak, alamat pengiriman, catatan pesanan, serta data dan bukti pembayaran yang Anda unggah.</p>
      <h2>Tujuan</h2>
      <p>Data hanya dipakai untuk memproses pesanan, memverifikasi pembayaran, mengirim barang, dan menghubungi Anda tentang pesanan tersebut.</p>
      <h2>Siapa yang dapat mengakses</h2>
      <p>Hanya admin toko. Bukti pembayaran disimpan secara privat dan tidak pernah tampil di halaman publik. Halaman status pesanan hanya dapat dibuka dengan kode akses milik Anda.</p>
      <h2>Lama penyimpanan</h2>
      <p>[KEBIJAKAN RETENSI DATA TOKO]</p>
      <h2>Kontak</h2>
      <p>{site.data?.contact ?? '…'}</p>
    </div>
  );
}

export function NotFound() {
  useTitle('Halaman tidak ditemukan');
  return (
    <div className="container page">
      <EmptyState title="Halaman tidak ditemukan">
        <Link to="/" className="btn btn-secondary">Kembali ke Beranda</Link>
      </EmptyState>
    </div>
  );
}
