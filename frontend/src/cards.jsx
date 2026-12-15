import { Link } from 'react-router';
import { imageUrl, rupiah } from './api.js';
import { Picture, StatusBadge, WallLabel } from './ui.jsx';

export function ProductCard({ product }) {
  return (
    <article className="card catalog-card">
      <Picture src={imageUrl('product', product.id, product.imageVersion)} alt={product.name} width={480} height={600} />
      <div className="card-body">
        <p className="card-type">{product.category}</p>
        <h3 className="card-title">{product.name}</h3>
        <p className="price">{rupiah(product.price)}</p>
        {!product.inStock && <StatusBadge status="SOLD_OUT" />}
        <Link to={`/produk/${product.id}`} className="btn btn-secondary card-cta" aria-label={`Lihat detail ${product.name}`}>Pilih Ukuran</Link>
      </div>
    </article>
  );
}

export function LookCard({ look }) {
  const photo = <Picture src={imageUrl('lookbook', look.id, look.imageVersion)} alt={look.title} width={480} height={600} />;
  return (
    <figure className="card artwork-card">
      {look.productId ? <Link to={`/produk/${look.productId}`} aria-label={`${look.title}, lihat produknya`}>{photo}</Link> : photo}
      <WallLabel as="figcaption" title={look.title} meta={look.caption} />
    </figure>
  );
}
