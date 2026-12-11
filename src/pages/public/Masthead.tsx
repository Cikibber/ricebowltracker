import { Link } from 'react-router-dom';
import type { StoreSettings } from '../../hooks/useStoreSettings';
import { waLink } from '../../lib/whatsapp';
import { GREETING, NO_WA_NUMBER } from './publicCopy';

type OrderActionProps = {
  phone: string;
  message: string;
  label: string;
  /** Accessible name when the visible label is shorter than the context needs. */
  ariaLabel?: string;
  variant?: 'fill' | 'frame';
};

/** WhatsApp order link, or a disabled button when the store has no number yet. */
export function OrderAction({ phone, message, label, ariaLabel, variant = 'fill' }: OrderActionProps) {
  const className = variant === 'fill' ? 'rb-btn' : 'rb-btn rb-btn--frame';
  const href = phone ? waLink(phone, message) : null;
  if (!href) {
    return (
      <button type="button" className={className} disabled aria-label={ariaLabel} title={NO_WA_NUMBER}>
        {label}
      </button>
    );
  }
  return (
    <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={ariaLabel}>
      {label}
    </a>
  );
}

type MastheadProps = {
  settings: StoreSettings;
  isLoading: boolean;
  /** The status page links back to the menu instead of ordering. */
  showOrder?: boolean;
};

function OpenState({ settings, isLoading }: Pick<MastheadProps, 'settings' | 'isLoading'>) {
  if (isLoading) return <span className="rb-slab__state">Memeriksa jam buka…</span>;
  return <span className="rb-slab__state">{settings.isOpen ? 'Buka hari ini' : 'Tutup hari ini'}</span>;
}

export function Masthead({ settings, isLoading, showOrder = true }: MastheadProps) {
  return (
    <>
      {settings.announcement && (
        <aside className="rb-notice" aria-label="Pengumuman">
          <p className="rb-container">{settings.announcement}</p>
        </aside>
      )}
      <header className="rb-slab">
        <nav className="rb-container rb-slab__row" aria-label="Utama">
          <Link to="/" className="rb-wordmark" aria-label="RiceBowl Daily Kitchen, beranda">
            RiceBowl<span className="rb-wordmark__rest"> Daily Kitchen</span>
          </Link>
          <OpenState settings={settings} isLoading={isLoading} />
          <Link to="/status" className="rb-slab__link">
            Cek status
          </Link>
          {showOrder ? (
            <OrderAction phone={settings.waNumber} message={GREETING} label="Pesan" ariaLabel="Pesan lewat WhatsApp" />
          ) : (
            <Link to="/#menu" className="rb-btn">
              Lihat menu
            </Link>
          )}
        </nav>
      </header>
    </>
  );
}
