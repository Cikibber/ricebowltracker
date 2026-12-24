import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { db } from '../../firebase';
import { useStoreSettings } from '../../hooks/useStoreSettings';
import { fetchPublicOrder, readStatusParams, type PublicOrder } from '../../lib/lookup';
import '../../styles/public/page.css';
import { Masthead } from './Masthead';
import { OrderResult } from './OrderResult';
import { PublicFooter } from './PublicFooter';
import { ORDER_LABEL } from './publicCopy';

const TITLE = 'Cek status pesanan, RiceBowl Daily Kitchen';
const CODE_LENGTH = 8;

type View =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'invalid' }
  | { kind: 'not-found' }
  | { kind: 'error' }
  | { kind: 'found'; order: PublicOrder };

/** Runs the lookup and maps every outcome to a view. The code never reaches a log. */
async function lookup(ref: string, code: string): Promise<View> {
  try {
    const result = await fetchPublicOrder(db, ref, code);
    return result.kind === 'found' ? { kind: 'found', order: result.order } : { kind: result.kind };
  } catch {
    return { kind: 'error' };
  }
}

function Feedback({ view }: { view: View }) {
  switch (view.kind) {
    case 'invalid':
      return (
        <p role="alert" className="rb-status__msg">
          Format belum cocok. Nomor pesanan seperti RB-261211-007, kodenya 8 huruf dan angka.
        </p>
      );
    case 'not-found':
      return (
        <p role="alert" className="rb-status__msg">
          Pesanan tidak ditemukan. Periksa lagi nomor pesanan dan kode dari pesan admin.
        </p>
      );
    case 'error':
      return (
        <p role="alert" className="rb-status__msg">
          Status belum bisa dicek. Periksa koneksi lalu coba lagi, atau tanyakan admin lewat WhatsApp.
        </p>
      );
    default:
      return null;
  }
}

export default function StatusPage() {
  const location = useLocation();
  const { ref: urlRef, code: urlCode } = readStatusParams(location.hash, location.search);
  const hasUrlKey = urlRef !== '' && urlCode !== '';

  const { settings, loading: isStoreLoading } = useStoreSettings();
  const [ref, setRef] = useState(urlRef);
  const [code, setCode] = useState(urlCode);
  const [view, setView] = useState<View>(hasUrlKey ? { kind: 'loading' } : { kind: 'idle' });

  useEffect(() => {
    const previous = document.title;
    document.title = TITLE;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    if (!hasUrlKey) return undefined;
    let isCurrent = true;
    void lookup(urlRef, urlCode).then((next) => {
      if (isCurrent) setView(next);
    });
    return () => {
      isCurrent = false;
    };
  }, [hasUrlKey, urlRef, urlCode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setView({ kind: 'loading' });
    setView(await lookup(ref, code));
  }

  return (
    <div className="rb">
      <Masthead settings={settings} isLoading={isStoreLoading} showOrder={false} />
      <main>
        <section className="rb-status-band" aria-labelledby="rb-status-head">
          <div className="rb-container rb-status-band__grid">
            <div>
              <h1 id="rb-status-head" className="rb-status-h">Cek status pesanan</h1>
              <p className="lead">Nomor pesanan dan kodenya ada di pesan WhatsApp dari admin.</p>
            </div>
            <form className="rb-form" onSubmit={handleSubmit}>
              <label className="rb-field">
                <span>Nomor pesanan</span>
                <input
                  name="ref"
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  placeholder="RB-261211-007"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                />
              </label>
              <label className="rb-field">
                <span>Kode (8 karakter)</span>
                <input
                  name="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={CODE_LENGTH}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                />
              </label>
              <button type="submit" className="rb-btn" disabled={view.kind === 'loading'} aria-busy={view.kind === 'loading'}>
                Cek status
              </button>
            </form>
          </div>
        </section>
        <div className="rb-container rb-status__feedback">
          <Feedback view={view} />
          {/* One region that stays mounted, so screen readers hear both the wait and the result. */}
          <p role="status" className={view.kind === 'loading' ? 'rb-status__msg' : 'visually-hidden'}>
            {view.kind === 'loading' && 'Mencari pesanan…'}
            {view.kind === 'found' && `Pesanan ${view.order.orderId} ditemukan. Status: ${ORDER_LABEL[view.order.orderStatus]}.`}
          </p>
        </div>
        {view.kind === 'found' && <OrderResult order={view.order} />}
      </main>
      <PublicFooter />
    </div>
  );
}
