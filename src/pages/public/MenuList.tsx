import { useState } from 'react';
import type { MenuItem } from '../../hooks/useMenu';
import { formatRupiah } from '../../lib/format';
import { orderMessage } from '../../lib/whatsapp';
import { OrderAction } from './Masthead';
import { fallbackPhoto, menuPhotoSrc } from './publicCopy';

const PHOTO_SIZE = 1024;

function MenuPhoto({ item }: { item: MenuItem }) {
  const fallback = fallbackPhoto(item.name);
  const [src, setSrc] = useState(() => menuPhotoSrc(item.imagePath, item.name));
  return (
    <figure className="rb-menu__photo rb-frame" data-slot={`menu-${item.id}`} data-alt={`${item.name}, foto dari dapur`}>
      <img
        src={src}
        width={PHOTO_SIZE}
        height={PHOTO_SIZE}
        loading="lazy"
        decoding="async"
        alt={item.name}
        onError={() => setSrc((current) => (current === fallback ? current : fallback))}
      />
    </figure>
  );
}

function MenuRow({ item, phone, blocked }: { item: MenuItem; phone: string; blocked: string }) {
  return (
    <li className={item.isAvailable ? 'rb-menu__row' : 'rb-menu__row is-out'}>
      <MenuPhoto item={item} />
      <div className="rb-menu__body">
        <h3>{item.name}</h3>
        {item.description && <p className="rb-menu__desc">{item.description}</p>}
        <p className="rb-menu__price num">{formatRupiah(item.price)}</p>
        {item.isAvailable ? (
          <OrderAction
            phone={phone}
            blocked={blocked}
            message={orderMessage(item.name, item.price)}
            label="Pesan via WhatsApp"
            ariaLabel={`Pesan ${item.name} lewat WhatsApp`}
            variant="frame"
          />
        ) : (
          <p className="rb-menu__out">Habis</p>
        )}
      </div>
    </li>
  );
}

type MenuListProps = {
  items: MenuItem[];
  isLoading: boolean;
  error: Error | null;
  phone: string;
  blocked: string;
};

export function MenuList({ items, isLoading, error, phone, blocked }: MenuListProps) {
  if (isLoading) {
    return (
      <p role="status" className="rb-menu__state">
        Memuat menu hari ini…
      </p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="rb-menu__state">
        Menu belum bisa dimuat. Muat ulang halaman, atau tanyakan menu langsung lewat WhatsApp.
      </p>
    );
  }
  if (items.length === 0) {
    return <p className="rb-menu__state">Menu hari ini belum diisi. Tanyakan menu hari ini lewat WhatsApp.</p>;
  }
  return (
    <ul className="rb-menu__list" role="list">
      {items.map((item) => (
        <MenuRow key={item.id} item={item} phone={phone} blocked={blocked} />
      ))}
    </ul>
  );
}
