import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * Last line of defence against a blank page. The usual cause is a screen that fails to
 * download: bad signal, or an old tab asking for files a new deploy replaced. Plain
 * elements only, because the UI library may be the part that did not load.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen failed to render', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main style={{ padding: '2rem 1rem', textAlign: 'center' }}>
        <h1>Halaman gagal dimuat</h1>
        <p>Periksa koneksi, lalu muat ulang. / This page did not load. Check your connection and reload.</p>
        <button type="button" className="rb-btn" onClick={() => window.location.reload()}>
          Muat ulang / Reload
        </button>
      </main>
    );
  }
}
