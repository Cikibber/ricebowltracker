import { Link } from 'react-router-dom';
import { useMenu } from '../../hooks/useMenu';
import { useStoreSettings, type StoreSettings } from '../../hooks/useStoreSettings';
import { orderMessage } from '../../lib/whatsapp';
import '../../styles/public/page.css';
import { Masthead, OrderAction } from './Masthead';
import { MenuList } from './MenuList';
import { PublicFooter } from './PublicFooter';
import { GREETING, NO_WA_NUMBER } from './publicCopy';

function Hero({ phone }: { phone: string }) {
  return (
    <section className="rb-hero" aria-labelledby="rb-hero-head">
      <div className="rb-container rb-hero__grid">
        <div className="rb-hero__text">
          <h1 id="rb-hero-head" className="rb-fit">
            <span className="rb-fit__line rb-fit__line--a">Rice bowl</span>
            <span className="rb-fit__line rb-fit__line--b">dapur rumah</span>
            <span className="rb-fit__line rb-fit__line--c rb-red">Jakarta</span>
          </h1>
          <p className="lead">Dimasak pagi untuk makan siang kantor dan katering. Pesan lewat WhatsApp.</p>
          <div className="rb-actions">
            <OrderAction phone={phone} message={GREETING} label="Pesan lewat WhatsApp" />
            <a className="rb-btn rb-btn--frame" href="#menu">
              Lihat menu
            </a>
          </div>
          {!phone && <p className="rb-note">{NO_WA_NUMBER}</p>}
        </div>
        <figure className="rb-hero__photo rb-frame" data-slot="hero" data-alt="Ricebowl dari dapur, utuh dan dari samping">
          <img src="/menu/ricebowl.webp" width={1200} height={1200} alt="Ricebowl dengan lauk harian" fetchPriority="high" decoding="async" />
        </figure>
      </div>
    </section>
  );
}

function Steps({ phone, sampleMessage }: { phone: string; sampleMessage: string }) {
  return (
    <section id="cara-pesan" className="rb-section rb-steps" aria-labelledby="rb-steps-head">
      <div className="rb-container">
        <h2 id="rb-steps-head">Dari chat sampai diantar</h2>
        <ol className="rb-steps__list">
          <li className="rb-step">
            <h3 className="rb-step__head">Chat pesanan di WhatsApp</h3>
            <div className="rb-step__object">
              <pre className="rb-chat">{sampleMessage}</pre>
              <OrderAction phone={phone} message={GREETING} label="Mulai chat" variant="frame" />
            </div>
          </li>
          <li className="rb-step">
            <h3 className="rb-step__head">Bayar lewat transfer atau QRIS</h3>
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
            <h3 className="rb-step__head">Cek status dengan Ref # dan kode</h3>
            <div className="rb-step__object">
              <p className="rb-ticket">
                <span className="rb-ticket__ref num">RB-261211-007</span>
                <span className="rb-ticket__code">dan kode 8 karakter</span>
              </p>
              <p>
                Admin mengirim tautan status. Atau ketik sendiri di <Link to="/status">halaman cek status</Link>.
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
        <h2 id="rb-hours-head">Jam buka dan pemesanan</h2>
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

export default function LandingPage() {
  const { items, loading: isMenuLoading, error } = useMenu();
  const { settings, loading: isStoreLoading } = useStoreSettings();
  const phone = settings.waNumber;
  const first = items.find((i) => i.isAvailable);
  const sampleMessage = first ? orderMessage(first.name, first.price) : GREETING;

  return (
    <div className="rb">
      <Masthead settings={settings} isLoading={isStoreLoading} />
      <main>
        <Hero phone={phone} />
        <section id="menu" className="rb-section rb-menu" aria-labelledby="rb-menu-head">
          <div className="rb-container">
            <h2 id="rb-menu-head">Menu hari ini</h2>
            {!phone && <p className="rb-note">{NO_WA_NUMBER}</p>}
            <MenuList items={items} isLoading={isMenuLoading} error={error} phone={phone} />
          </div>
        </section>
        <Steps phone={phone} sampleMessage={sampleMessage} />
        <section className="rb-soon" aria-labelledby="rb-soon-head">
          <div className="rb-container rb-soon__grid">
            <h2 id="rb-soon-head" className="rb-fit rb-soon__head">
              <span className="rb-fit__line">DonburiX</span>
              <span className="rb-fit__line rb-red">segera</span>
            </h2>
            <p className="lead">Aplikasi untuk meracik bowl sendiri, masuk dengan akun Google.</p>
          </div>
        </section>
        <Particulars settings={settings} isLoading={isStoreLoading} />
      </main>
      <PublicFooter />
    </div>
  );
}
