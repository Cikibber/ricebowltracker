import { Link } from 'react-router-dom';

export function PublicFooter() {
  return (
    <footer className="rb-footer">
      <div className="rb-container rb-footer__grid">
        <p className="rb-footer__mark">RiceBowl Daily Kitchen</p>
        <ul className="rb-footer__links" role="list">
          <li>
            <Link to="/#menu">Menu hari ini</Link>
          </li>
          <li>
            <Link to="/#cara-pesan">Cara pesan</Link>
          </li>
          <li>
            <Link to="/status">Cek status pesanan</Link>
          </li>
        </ul>
        <p className="rb-footer__legal">Dapur rumahan di Jakarta. © {new Date().getFullYear()} RiceBowl Daily Kitchen.</p>
      </div>
    </footer>
  );
}
