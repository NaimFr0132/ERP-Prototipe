import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, rupiah } from '../api.js';
import { useCart } from '../cart.jsx';
import { EmptyState, ErrorState, Field, FormAlert, Loading, useTitle } from '../ui.jsx';
import { OrderAccess, PaymentPanel } from './OrderLookup.jsx';

const STEPS = ['Keranjang', 'Data pengiriman', 'Tinjau pesanan', 'Konfirmasi pembayaran'];
const EMPTY_CUSTOMER = { customerName: '', customerEmail: '', customerPhone: '', shippingAddress: '', customerNote: '' };

// Mirrors the backend rules so most mistakes are caught before a round trip.
function checkCustomer(c) {
  const e = {};
  if (c.customerName.trim().length < 2) e.customerName = 'Nama wajib diisi';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.customerEmail.trim())) e.customerEmail = 'Email tidak valid';
  if (!/^\+?[0-9][0-9 -]{7,18}$/.test(c.customerPhone.trim())) e.customerPhone = 'Nomor kontak tidak valid, contoh 081234567890';
  if (c.shippingAddress.trim().length < 10) e.shippingAddress = 'Alamat pengiriman wajib diisi lengkap';
  return e;
}

export default function Checkout() {
  useTitle('Pemesanan');
  const cart = useCart();
  const [step, setStep] = useState(0);
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [errors, setErrors] = useState({});
  const [quote, setQuote] = useState({ loading: false, data: null, error: null });
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const headingRef = useRef(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    headingRef.current?.focus(); // announce the new step to screen readers
  }, [step]);

  const items = cart.items.map((i) => ({ productId: i.variantId, quantity: i.quantity }));

  async function loadQuote() {
    setQuote({ loading: true, data: null, error: null });
    try {
      setQuote({ loading: false, data: await api('/orders/quote', { method: 'POST', body: { items } }), error: null });
    } catch (error) {
      setQuote({ loading: false, data: null, error });
    }
  }

  function toReview(e) {
    e.preventDefault();
    const errs = checkCustomer(customer);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setStep(2);
    loadQuote();
  }

  async function submit() {
    setSubmitting(true);
    try {
      const res = await api('/orders', { method: 'POST', body: { ...customer, items } });
      setCreated(res);
      cart.clear();
      setStep(3);
    } catch (error) {
      if (Object.keys(error.fields).some((k) => k in EMPTY_CUSTOMER)) {
        setErrors(error.fields);
        setStep(1);
      } else {
        setQuote((q) => ({ ...q, error }));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const bind = (name) => ({ value: customer[name], onChange: (e) => setCustomer((c) => ({ ...c, [name]: e.target.value })) });

  return (
    <div className="container page checkout">
      <h1>Pemesanan</h1>
      <ol className="progress" aria-label="Langkah pemesanan">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'is-current' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
            <span className="step-no">{String(i + 1).padStart(2, '0')}</span> {s}
          </li>
        ))}
      </ol>

      <h2 ref={headingRef} tabIndex={-1} className="step-heading">{STEPS[step]}</h2>

      {step === 0 && (cart.items.length === 0 ? (
        <EmptyState title="Keranjang masih kosong">
          <Link to="/katalog" className="btn btn-primary">Lihat Koleksi</Link>
        </EmptyState>
      ) : (
        <>
          <ul className="cart-list">
            {cart.items.map((i) => (
              <li key={i.variantId} className="cart-row">
                <div>
                  <p className="cart-name">{i.name}</p>
                  <p className="muted">{i.option} · {rupiah(i.price)} per potong</p>
                </div>
                <div className="field field-inline">
                  <label htmlFor={`qty-${i.variantId}`}>Jumlah</label>
                  <input id={`qty-${i.variantId}`} type="number" min="1" max="999" inputMode="numeric" value={i.quantity}
                    onChange={(e) => cart.update(i.variantId, Math.min(999, Math.max(1, Number(e.target.value) || 1)))} />
                </div>
                <button type="button" className="btn btn-ghost" onClick={() => cart.remove(i.variantId)} aria-label={`Hapus ${i.name} ${i.option}`}>Hapus</button>
              </li>
            ))}
          </ul>
          <div className="actions">
            <Link to="/katalog" className="btn btn-secondary">Belanja lagi</Link>
            <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>Lanjut isi data</button>
          </div>
        </>
      ))}

      {step === 1 && (
        <form className="form form-narrow" onSubmit={toReview} noValidate>
          <FormAlert message={Object.keys(errors).length ? 'Periksa kembali isian yang ditandai.' : null} />
          <Field label="Nama lengkap" name="customerName" error={errors.customerName} required><input autoComplete="name" maxLength="120" {...bind('customerName')} /></Field>
          <Field label="Email" name="customerEmail" error={errors.customerEmail} required><input type="email" autoComplete="email" {...bind('customerEmail')} /></Field>
          <Field label="Nomor WhatsApp atau telepon" name="customerPhone" error={errors.customerPhone} required><input type="tel" autoComplete="tel" {...bind('customerPhone')} /></Field>
          <Field label="Alamat pengiriman" name="shippingAddress" error={errors.shippingAddress} hint="Nama jalan, nomor rumah, kelurahan, kota, dan kode pos." required>
            <textarea rows="3" maxLength="500" autoComplete="street-address" {...bind('shippingAddress')} />
          </Field>
          <Field label="Catatan untuk toko" name="customerNote" error={errors.customerNote}><textarea rows="3" maxLength="2000" {...bind('customerNote')} /></Field>
          <p className="muted small">Data Anda hanya dipakai untuk memproses pesanan. <Link to="/privasi" className="text-link">Kebijakan privasi</Link></p>
          <div className="actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(0)}>Kembali</button>
            <button type="submit" className="btn btn-primary">Tinjau pesanan</button>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="review">
          {quote.loading && <Loading label="Menghitung total" />}
          {quote.error && <ErrorState error={quote.error} onRetry={loadQuote} />}
          {quote.data && (
            <>
              <table className="table">
                <caption className="visually-hidden">Ringkasan pesanan</caption>
                <thead><tr><th scope="col">Item</th><th scope="col">Jumlah</th><th scope="col" className="num">Harga</th><th scope="col" className="num">Subtotal</th></tr></thead>
                <tbody>
                  {quote.data.lines.map((l) => (
                    <tr key={l.productId}>
                      <td>{l.name}</td>
                      <td>{l.quantity}</td>
                      <td className="num">{rupiah(l.unitPrice)}</td>
                      <td className="num">{rupiah(l.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><th scope="row" colSpan="3">Total</th><td className="num total">{rupiah(quote.data.total)}</td></tr></tfoot>
              </table>
              <dl className="specs">
                <dt>Pemesan</dt><dd>{customer.customerName}, {customer.customerEmail}, {customer.customerPhone}</dd>
                <dt>Alamat pengiriman</dt><dd>{customer.shippingAddress}</dd>
              </dl>
            </>
          )}
          <div className="actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>Ubah data</button>
            <button type="button" className="btn btn-primary" disabled={!quote.data || submitting} onClick={submit}>{submitting ? 'Mengirim…' : 'Kirim Pesanan'}</button>
          </div>
        </div>
      )}

      {step === 3 && created && (
        <div className="done">
          <div className="alert alert-ok" role="status">Pesanan diterima dengan status menunggu pembayaran.</div>
          <OrderAccess orderCode={created.orderCode} accessToken={created.accessToken} />
          <PaymentPanel orderCode={created.orderCode} accessToken={created.accessToken} total={created.total} />
        </div>
      )}
    </div>
  );
}
