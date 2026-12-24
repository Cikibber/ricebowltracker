import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMenu } from '../../hooks/useMenu';
import { useStoreSettings, type StoreSettings } from '../../hooks/useStoreSettings';
import { orderMessage } from '../../lib/whatsapp';
import '../../styles/public/page.css';
import { Masthead, OrderAction } from './Masthead';
import { MenuList } from './MenuList';
import { PublicFooter } from './PublicFooter';
import { GREETING, NO_WA_NUMBER, orderBlock } from './publicCopy';

function OpenLine({ settings, isLoading }: { settings: StoreSettings; isLoading: boolean }) {
  if (isLoading) return <p className="rb-open">Memeriksa jam buka…</p>;
  const state = settings.isOpen ? 'Buka hari ini' : 'Tutup hari ini';
  return (
    <p className={settings.isOpen ? 'rb-open is-open' : 'rb-open'}>
      <strong>{state}</strong>
      {settings.openHours && <span>{settings.openHours}</span>}
    </p>
  );
}

function Hero({ settings, isLoading }: { settings: StoreSettings; isLoading: boolean }) {
  const phone = settings.waNumber;
  const blocked = orderBlock({ settings, isLoading });
  return (
    <section className="rb-hero" aria-labelledby="rb-hero-head">
      <div className="rb-container rb-hero__grid">
        <div className="rb-hero__text">
          <h1 id="rb-hero-head">Rice bowl rumahan, dimasak tiap pagi</h1>
          <p className="lead">Untuk makan siang kantor dan katering acara di Jakarta. Pilih menu, lalu pesan lewat WhatsApp.</p>
          <div className="rb-actions">
            <OrderAction phone={phone} blocked={blocked} message={GREETING} label="Pesan lewat WhatsApp" />
            <a className="rb-btn rb-btn--frame" href="#menu">
              Lihat menu
            </a>
          </div>
          {blocked && <p className="rb-note">{blocked}</p>}
          <OpenLine settings={settings} isLoading={isLoading} />
        </div>
        <figure className="rb-hero__photo rb-frame" data-slot="hero" data-alt="Ricebowl dari dapur, utuh dan dari samping">
          <img src="/menu/ricebowl.webp" width={1200} height={1200} alt="Ricebowl dengan lauk harian" fetchPriority="high" decoding="async" />
        </figure>
      </div>
    </section>
  );
}

function Steps({ phone, blocked, sampleMessage }: { phone: string; blocked: string; sampleMessage: string }) {
  return (
    <section id="cara-pesan" className="rb-section rb-steps" aria-labelledby="rb-steps-head">
      <div className="rb-container">
        <h2 id="rb-steps-head">Cara pesan</h2>
        <ol className="rb-steps__list">
          <li className="rb-step">
            <h3 className="rb-step__head">Kirim pesanan lewat WhatsApp</h3>
            <div className="rb-step__object">
              <p className="rb-chat">
                <span className="visually-hidden">Contoh pesan: </span>
                {sampleMessage}
              </p>
              <OrderAction phone={phone} blocked={blocked} message={GREETING} label="Mulai chat" variant="frame" />
            </div>
          </li>
          <li className="rb-step">
            <h3 className="rb-step__head">Bayar dengan transfer atau QRIS</h3>
            <dl className="rb-rows rb-step__object">
              <div>
                <dt>Transfer bank</dt>
                <dd>Nomor rekening dikirim admin di chat.</dd>
              </div>
              <div>
                <dt>QRIS</dt>
                <dd>Kode QRIS dikirim admin di chat.</dd>
              </div>
            </dl>
          </li>
          <li className="rb-step">
            <h3 className="rb-step__head">Pantau pesanan sampai diantar</h3>
            <div className="rb-step__object">
              <p>
                Admin mengirim tautan status setelah pesanan dicatat. Tautan hilang? Masukkan nomor pesanan dan kodenya di{' '}
                <Link to="/status">halaman cek status</Link>.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}

function Particulars({ settings, isLoading }: { settings: StoreSettings; isLoading: boolean }) {
  const state = settings.isOpen ? 'Buka, pesanan diterima' : 'Tutup, pesanan belum diterima';
  return (
    <section id="jam-buka" className="rb-section rb-section--last" aria-labelledby="rb-hours-head">
      <div className="rb-container rb-hours">
        <h2 id="rb-hours-head">Jam buka dan kontak</h2>
        <dl className="rb-rows rb-rows--bill">
          <div>
            <dt>Hari ini</dt>
            <dd>{isLoading ? 'Memeriksa…' : state}</dd>
          </div>
          <div>
            <dt>Jam buka</dt>
            <dd>
              {settings.openHours || (
                <span className="fill" data-fill="hours">
                  Jam buka belum diumumkan
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt>WhatsApp</dt>
            <dd className="num">{settings.waNumber ? `+${settings.waNumber}` : NO_WA_NUMBER}</dd>
          </div>
          <div>
            <dt>Pembayaran</dt>
            <dd>Transfer bank atau QRIS</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/** Router links such as "/#menu" change the URL without scrolling, so do it here. */
function useScrollToHash() {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash, key]);
}

export default function LandingPage() {
  const { items, loading: isMenuLoading, error } = useMenu();
  const { settings, loading: isStoreLoading } = useStoreSettings();
  const phone = settings.waNumber;
  const first = items.find((i) => i.isAvailable);
  const blocked = orderBlock({ settings, isLoading: isStoreLoading });
  useScrollToHash();
  const sampleMessage = first ? orderMessage(first.name, first.price) : GREETING;

  return (
    <div className="rb">
      <Masthead settings={settings} isLoading={isStoreLoading} />
      <main>
        <Hero settings={settings} isLoading={isStoreLoading} />
        <section id="menu" className="rb-section rb-menu" aria-labelledby="rb-menu-head">
          <div className="rb-container">
            <h2 id="rb-menu-head">Menu hari ini</h2>
            {blocked && <p className="rb-note">{blocked}</p>}
            <MenuList items={items} isLoading={isMenuLoading} error={error} phone={phone} blocked={blocked} />
          </div>
        </section>
        <Steps phone={phone} blocked={blocked} sampleMessage={sampleMessage} />
        <section className="rb-soon" aria-labelledby="rb-soon-head">
          <div className="rb-container rb-soon__grid">
            <h2 id="rb-soon-head">Aplikasi DonburiX segera hadir</h2>
            <p className="lead">Racik bowl sendiri dan pesan langsung dari ponsel, masuk dengan akun Google.</p>
          </div>
        </section>
        <Particulars settings={settings} isLoading={isStoreLoading} />
      </main>
      <PublicFooter />
    </div>
  );
}
