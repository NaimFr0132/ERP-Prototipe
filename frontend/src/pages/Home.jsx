import { useRef } from 'react';
import { Link } from 'react-router';
import { imageUrl, useApi } from '../api.js';
import { LookCard, ProductCard } from '../cards.jsx';
import { Async, EmptyState, Loading, Picture, useTitle, WallLabel } from '../ui.jsx';

const STEPS = [
  ['01', 'Pilih produk', 'Tentukan ukuran dan warna, lalu masukkan ke keranjang.'],
  ['02', 'Data pengiriman', 'Isi nama, kontak, dan alamat pengiriman.'],
  ['03', 'Tinjau pesanan', 'Periksa rincian dan total sebelum mengirim.'],
  ['04', 'Konfirmasi pembayaran', 'Transfer ke rekening toko lalu unggah buktinya.'],
];

function Rail({ title, to, linkLabel, state, items, render, empty }) {
  const track = useRef(null);
  const scroll = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="section container" aria-labelledby={`rail-${to}`}>
      <div className="section-head">
        <h2 id={`rail-${to}`}>{title}</h2>
        <div className="rail-controls">
          <button type="button" className="btn btn-ghost" onClick={() => scroll(-1)} aria-label={`Geser ${title} ke kiri`}>‹</button>
          <button type="button" className="btn btn-ghost" onClick={() => scroll(1)} aria-label={`Geser ${title} ke kanan`}>›</button>
          <Link to={to} className="text-link">{linkLabel}</Link>
        </div>
      </div>
      <Async state={state} isEmpty={(d) => items(d).length === 0} empty={empty} loading={<Loading rows={1} />}>
        {(d) => (
          <ul className="rail" ref={track} tabIndex={0} aria-label={title}>
            {items(d).map((it) => <li key={it.id}>{render(it)}</li>)}
          </ul>
        )}
      </Async>
    </section>
  );
}

export default function Home() {
  useTitle('Toko baju lokal');
  const products = useApi('/products?pageSize=12');
  const looks = useApi('/lookbook');
  const categories = useApi('/categories');
  const featured = looks.data?.[0];

  return (
    <>
      <section className={`hero container${featured ? '' : ' hero-text-only'}`}>
        <div className="hero-text">
          <h1>Pakaian Nyaman, <span className="accent-underline">Gaya Tanpa Ribet.</span></h1>
          <p className="lead">Kaos, kemeja, outer, dan celana untuk dipakai setiap hari. Pilih ukuran dan warna, stok selalu terbaru.</p>
          <div className="actions">
            <Link className="btn btn-primary btn-lg" to="/katalog">Lihat Koleksi</Link>
            <Link className="btn btn-secondary btn-lg" to="/lookbook">Inspirasi Lookbook</Link>
          </div>
        </div>
        {looks.loading && !featured && <div className="hero-art skeleton" aria-hidden="true" />}
        {featured && (
          <figure className="hero-art">
            <Link to={featured.productId ? `/produk/${featured.productId}` : '/lookbook'} className="hero-frame">
              <Picture src={imageUrl('lookbook', featured.id, featured.imageVersion)} alt={featured.title} width={960} height={1200} priority />
            </Link>
            <WallLabel as="figcaption" kicker="Lookbook" title={featured.title} meta={featured.caption} />
          </figure>
        )}
      </section>

      <Rail
        title="Produk Terbaru" to="/katalog" linkLabel="Semua produk" state={products} items={(d) => d.items}
        render={(p) => <ProductCard product={p} />}
        empty={<EmptyState title="Produk belum tersedia">Produk tampil di sini setelah admin mencentang "Tampil di RuangKarya" di Odoo.</EmptyState>}
      />

      <section className="section container" aria-labelledby="kategori-title">
        <h2 id="kategori-title">Belanja per Kategori</h2>
        <Async state={categories} isEmpty={(d) => d.length === 0} loading={<Loading rows={1} />}
          empty={<p className="muted">Kategori belum tersedia.</p>}>
          {(cats) => (
            <ul className="chips">
              {cats.map((c) => <li key={c.id}><Link className="chip" to={`/katalog?kategori=${c.id}`}>{c.name}</Link></li>)}
            </ul>
          )}
        </Async>
      </section>

      <Rail
        title="Lookbook" to="/lookbook" linkLabel="Semua inspirasi" state={looks} items={(d) => d}
        render={(l) => <LookCard look={l} />}
        empty={<EmptyState title="Lookbook belum diisi">Foto lookbook ditambahkan admin di Odoo.</EmptyState>}
      />

      <section className="section container steps-section" aria-labelledby="cara-pesan">
        <h2 id="cara-pesan">Cara Belanja</h2>
        <ol className="steps">
          {STEPS.map(([n, title, text]) => (
            <li key={n}><span className="step-no" aria-hidden="true">{n}</span><strong>{title}</strong><span className="muted">{text}</span></li>
          ))}
        </ol>
        <p className="muted">Pesanan diproses setelah admin memeriksa bukti transfer. Status terbaru bisa dilihat di halaman <Link to="/cek-pesanan" className="text-link">Cek Pesanan</Link>.</p>
      </section>
    </>
  );
}
