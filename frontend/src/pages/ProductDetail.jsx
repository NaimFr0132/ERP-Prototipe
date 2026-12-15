import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { imageUrl, rupiah, useApi } from '../api.js';
import { useCart } from '../cart.jsx';
import { Async, EmptyState, Field, Picture, StatusBadge, useTitle } from '../ui.jsx';

// The variant whose values match every picked option, e.g. { Ukuran: M, Warna: Hitam }.
const findVariant = (product, picked) =>
  product.variants.find((v) => product.attributes.every((a) => v.valueIds.includes(picked[a.id])));

// A value is pickable if some variant with it (and the other current picks) still has stock.
function inStockWith(product, picked, attrId, valueId) {
  const trial = { ...picked, [attrId]: valueId };
  return product.variants.some((v) => v.stock !== 0
    && product.attributes.every((a) => trial[a.id] == null || v.valueIds.includes(trial[a.id])));
}

function OrderBox({ product }) {
  const cart = useCart();
  const navigate = useNavigate();
  const [picked, setPicked] = useState({});
  const [added, setAdded] = useState(false);
  const variant = findVariant(product, picked);
  const maxQty = variant?.stock ?? 999;

  function add(e, goToCheckout) {
    const form = e.currentTarget.form;
    if (!variant || !form.reportValidity()) return;
    const option = product.attributes.map((a) => a.values.find((v) => v.id === picked[a.id]).name).join(' / ');
    cart.add({ variantId: variant.id, productId: product.id, name: product.name, option, price: variant.price, imageVersion: product.imageVersion },
      Number(new FormData(form).get('quantity')));
    if (goToCheckout) navigate('/pesan');
    else setAdded(true);
  }

  return (
    <form className="form order-box" onSubmit={(e) => e.preventDefault()}>
      {product.attributes.map((a) => (
        <fieldset key={a.id} className="option-group">
          <legend>{a.name}</legend>
          <ul className="chips">
            {a.values.map((v) => (
              <li key={v.id}>
                <button type="button" className="chip" aria-pressed={picked[a.id] === v.id}
                  disabled={!inStockWith(product, picked, a.id, v.id)}
                  onClick={() => { setPicked((p) => ({ ...p, [a.id]: v.id })); setAdded(false); }}>
                  {v.name}
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}

      {variant ? (
        <p className="stock-note" aria-live="polite">
          <strong>{rupiah(variant.price)}</strong>
          {' · '}
          {variant.stock === null ? 'Tersedia' : variant.stock === 0 ? 'Stok habis' : variant.stock <= 5 ? `Sisa ${variant.stock} lagi` : 'Stok tersedia'}
        </p>
      ) : (
        <p className="stock-note muted" aria-live="polite">Pilih {product.attributes.map((a) => a.name.toLowerCase()).join(' dan ')} dulu.</p>
      )}

      <Field label="Jumlah" name="quantity" required>
        <input type="number" min="1" max={maxQty} defaultValue="1" inputMode="numeric" key={variant?.id} />
      </Field>
      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={!variant || variant.stock === 0} onClick={(e) => add(e, true)}>Beli Sekarang</button>
        <button type="button" className="btn btn-secondary" disabled={!variant || variant.stock === 0} onClick={(e) => add(e, false)}>Tambah ke Keranjang</button>
      </div>
      {added && <p className="alert alert-ok" role="status">Masuk keranjang. <Link to="/pesan" className="text-link">Lanjut ke pembayaran</Link></p>}
    </form>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const product = useApi(`/products/${encodeURIComponent(id)}`);
  useTitle(product.data?.name ?? 'Detail produk');

  if (product.error?.status === 404) {
    return (
      <div className="container page">
        <EmptyState title="Produk tidak tersedia">
          <Link to="/katalog" className="btn btn-secondary">Kembali ke Koleksi</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="container page">
      <Link to="/katalog" className="text-link back-link">Koleksi</Link>
      <Async state={product}>
        {(p) => (
          <article className="item-detail">
            <div className="artwork-stage">
              <Picture src={imageUrl('product', p.id, p.imageVersion)} alt={p.name} fit="contain" width={1200} height={1500} priority />
            </div>
            <div className="item-info">
              <p className="card-type">{p.category}</p>
              <h1>{p.name}</h1>
              <p className="price price-lg">{rupiah(p.price)}</p>
              {!p.inStock && <StatusBadge status="SOLD_OUT" />}
              {p.description && <p className="prose">{p.description}</p>}
              {p.inStock && <OrderBox product={p} />}
            </div>
          </article>
        )}
      </Async>
    </div>
  );
}
