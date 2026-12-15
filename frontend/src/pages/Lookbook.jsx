import { useApi } from '../api.js';
import { LookCard } from '../cards.jsx';
import { Async, EmptyState, useTitle } from '../ui.jsx';

export default function Lookbook() {
  useTitle('Lookbook');
  const looks = useApi('/lookbook');

  return (
    <div className="container page">
      <header className="page-head">
        <h1>Lookbook</h1>
        <p className="lead">Inspirasi padu padan dari koleksi kami. Klik foto untuk melihat produknya.</p>
      </header>
      <Async state={looks} isEmpty={(d) => d.length === 0} empty={<EmptyState title="Lookbook belum diisi" />}>
        {(d) => (
          <ul className="grid">
            {d.map((l) => <li key={l.id}><LookCard look={l} /></li>)}
          </ul>
        )}
      </Async>
    </div>
  );
}
