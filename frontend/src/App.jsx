import { Route, Routes } from 'react-router';
import { CartProvider } from './cart.jsx';
import Layout from './Layout.jsx';
import Catalog from './pages/Catalog.jsx';
import Checkout from './pages/Checkout.jsx';
import Home from './pages/Home.jsx';
import { About, NotFound, Privacy } from './pages/Info.jsx';
import Lookbook from './pages/Lookbook.jsx';
import OrderLookup from './pages/OrderLookup.jsx';
import ProductDetail from './pages/ProductDetail.jsx';

// Admin work happens in Odoo; this app is only the shop buyers see.
export default function App() {
  return (
    <Routes>
      <Route element={<CartProvider><Layout /></CartProvider>}>
        <Route index element={<Home />} />
        <Route path="katalog" element={<Catalog />} />
        <Route path="produk/:id" element={<ProductDetail />} />
        <Route path="lookbook" element={<Lookbook />} />
        <Route path="pesan" element={<Checkout />} />
        <Route path="cek-pesanan" element={<OrderLookup />} />
        <Route path="tentang" element={<About />} />
        <Route path="privasi" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
