/**
 * <signup-dialog>: the newsletter pop-up (Theme settings > Newsletter pop-up,
 * snippets/signup-dialog.liquid). It opens once after the set delay, and again only when the set
 * number of days has passed since the visitor closed it; after a signup it stays away. It waits
 * while another dialog (the cart, a menu) is open or the visitor is typing. It closes with the X
 * button, Esc or a click outside, and focus returns to where it was. After the visitor signs up
 * through it, the page comes back with the form's id in the address, so it opens again at once
 * to show the thank-you or the error. In the theme editor it opens at once, and reopens when its
 * settings change, without remembering anything for real visitors.
 */
const STORE_KEY = 'theme:signup-dialog';
const DAY = 24 * 60 * 60 * 1000;
const RETRY = 2000;

class SignupDialog extends HTMLElement {
  connectedCallback() {
    this.dialog = this.querySelector('dialog');
    if (!this.dialog) return;
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.designMode = this.hasAttribute('data-design-mode');

    this.querySelector('[data-signup-close]')?.addEventListener('click', () => this.dialog.close(), { signal });
    // A click on the dialog itself, not inside its content, is a click on the backdrop.
    this.dialog.addEventListener('click', (event) => event.target === this.dialog && this.dialog.close(), { signal });
    this.dialog.addEventListener('close', () => this.remember(), { signal });

    const signedUp = new URLSearchParams(window.location.search).get('customer_posted') === 'true';
    if (signedUp) this.write({ subscribed: true });

    if (window.location.hash === `#${this.dataset.formId}`) {
      // Drop the form's id from the address: the browser's jump to it would take focus away from
      // the message, and a reload should not reopen the pop-up.
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
      const reopen = () => this.open(this.dialog.querySelector('.form-message[tabindex], [aria-invalid="true"]'));
      if (document.readyState === 'complete') reopen();
      else window.addEventListener('load', reopen, { once: true, signal });
      return;
    }

    if (this.designMode) {
      if (this.session() !== this.dataset.signature) this.open();
      return;
    }

    if (this.waitDays()) return;
    const image = this.dialog.querySelector('img[loading="lazy"]');
    if (image) image.loading = 'eager';
    this.timer = setTimeout(() => this.whenFree(), Number(this.dataset.delay || 8) * 1000);
  }

  disconnectedCallback() {
    this.abort?.abort();
    clearTimeout(this.timer);
  }

  /** True when the visitor signed up, or closed it fewer than the set days ago. */
  waitDays() {
    const saved = this.read();
    if (saved.subscribed) return true;
    return Boolean(saved.closedAt) && Date.now() - saved.closedAt < Number(this.dataset.days || 7) * DAY;
  }

  /** Opens once nothing else needs the visitor: no other dialog open and no field being typed in. */
  whenFree() {
    const busy =
      document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
    if (busy) {
      this.timer = setTimeout(() => this.whenFree(), RETRY);
      return;
    }
    this.open();
  }

  /** @param {Element | null} [focusTarget] */
  open(focusTarget = null) {
    if (this.dialog.open) return;
    this.dialog.showModal();
    const target = /** @type {HTMLElement | null} */ (focusTarget || this.dialog.querySelector('[data-signup-panel]'));
    target?.focus({ preventScroll: true });
  }

  remember() {
    if (this.designMode) {
      try {
        sessionStorage.setItem(STORE_KEY, this.dataset.signature || '');
      } catch {}
      return;
    }
    const subscribed = this.read().subscribed || Boolean(this.dialog.querySelector('.form-message:not(.form-message--error)'));
    this.write(subscribed ? { subscribed: true } : { closedAt: Date.now() });
  }

  session() {
    try {
      return sessionStorage.getItem(STORE_KEY);
    } catch {
      return null;
    }
  }

  read() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  /** @param {object} value */
  write(value) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(value));
    } catch {}
  }
}

if (!customElements.get('signup-dialog')) customElements.define('signup-dialog', SignupDialog);
