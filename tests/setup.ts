import '@testing-library/jest-dom/vitest';
// Global so every jsdom test can render Astryx Dialog/Drawer.
const proto = HTMLDialogElement.prototype as HTMLDialogElement & { __polyfilled?: boolean };
if (!proto.__polyfilled) {
  proto.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto.show = proto.showModal;
  proto.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  proto.__polyfilled = true;
}
