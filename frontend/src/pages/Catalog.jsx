import { useNavigate, useSearchParams } from 'react-router';
import { imageUrl, qs, rupiah, useApi } from '../api.js';
import Masonry from '../Masonry.jsx';
import { Async, EmptyState, Pagination, useTitle } from '../ui.jsx';

// Fixed per product, so tiles vary in height without waiting for photos to load. Photos are cropped to fit.
const TILE_HEIGHTS = [750, 900, 660, 820];

const toTile = (p) => ({
  id: p.id,
  img: imageUrl('product', p.id, p.imageVersion),
  width: 600,
  height: TILE_HEIGHTS[p.id % TILE_HEIGHTS.length],
  title: p.name,
  description: [rupiah(p.price), p.category, !p.inStock && 'Stok habis'].filter(Boolean).join(' · '),
  url: `/produk/${p.id}`,
});

export default function Catalog() {
  useTitle('Koleksi');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const kategori = params.get('kategori') ?? '';
  const urut = params.get('urut') ?? 'terbaru';
  const page = Number(params.get('page')) || 1;
  const products = useApi(`/products${qs({ q, kategori, urut, page, pageSize: 24 })}`);
  const categories = useApi('/categories');

  const set = (patch) => setParams(Object.fromEntries(Object.entries({ q, kategori, urut, page: 1, ...patch }).filter(([k, v]) => v && !(k === 'page' && v === 1) && !(k === 'urut' && v === 'terbaru'))));
  const filtered = q || kategori;

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Koleksi</h1>
        <p className="lead">Harga per potong. Klik foto untuk memilih ukuran dan warna.</p>
      </header>

      <div className="filter-bar">
        <form role="search" className="search search-wide" onSubmit={(e) => { e.preventDefault(); set({ q: new FormData(e.currentTarget).get('q').trim() }); }}>
          <label htmlFor="cari-produk" className="visually-hidden">Cari nama produk</label>
          <input id="cari-produk" name="q" type="search" defaultValue={q} key={q} placeholder="Cari nama produk" />
          <button type="submit" className="btn btn-secondary">Cari</button>
        </form>
        {categories.data?.length > 0 && (
          <ul className="chips" aria-label="Filter kategori">
            <li><button type="button" className="chip" aria-pressed={!kategori} onClick={() => set({ kategori: '' })}>Semua</button></li>
            {categories.data.map((c) => (
              <li key={c.id}><button type="button" className="chip" aria-pressed={kategori === String(c.id)} onClick={() => set({ kategori: String(c.id) })}>{c.name}</button></li>
            ))}
          </ul>
        )}
        <div className="field field-inline">
          <label htmlFor="urut">Urutkan</label>
          <select id="urut" value={urut} onChange={(e) => set({ urut: e.target.value })}>
            <option value="terbaru">Terbaru</option>
            <option value="harga-terendah">Harga terendah</option>
            <option value="harga-tertinggi">Harga tertinggi</option>
          </select>
        </div>
      </div>

      <Async
        state={products}
        isEmpty={(d) => d.items.length === 0}
        empty={
          <EmptyState title={filtered ? 'Tidak ada produk untuk filter ini' : 'Koleksi belum berisi produk'}>
            {filtered && <button type="button" className="btn btn-secondary" onClick={() => setParams({})}>Tampilkan semua</button>}
          </EmptyState>
        }
      >
        {(d) => (
          <>
            <p className="result-count" aria-live="polite">{d.total} produk</p>
            <Masonry
              className="catalog-masonry"
              items={d.items.map(toTile)}
              columnWidth={300}
              gap={16}
              captions="always"
              lightbox={false}
              onItemClick={(item, _index, event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return; // let the browser open a new tab
                event.preventDefault();
                navigate(item.url);
              }}
            />
            <Pagination page={d.page} pageSize={d.pageSize} total={d.total} onPage={(p) => set({ page: p })} />
          </>
        )}
      </Async>
    </div>
  );
}
