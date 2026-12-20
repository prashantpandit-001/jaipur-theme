/**
 * <shop-ready>: tabs and looks of the Shop ready section (sections/shop-ready.liquid).
 * Everything is rendered on the server; this only switches what is shown.
 * - Tabs follow the ARIA tabs pattern: role tablist/tab/tabpanel, aria-selected, roving
 *   tabindex, automatic activation; Left/Right (swapped in right-to-left), Home and End.
 *   A new tab starts at its middle product.
 * - Thumbnails (buttons with aria-pressed) and the previous/next buttons pick the active
 *   product: its details and large image show, the others are hidden.
 * - Add to cart posts the product's first available variant to the Ajax Cart API, shows a
 *   loading state on the button and fires the shared cart events (`theme:cart-add`, which opens
 *   the cart drawer, and `theme:cart-updated`). Without JavaScript the form posts to /cart/add.
 * - The theme editor re-renders the section (the element connects again) and selecting a tab
 *   block opens that tab.
 */
import { announce, config, postJSON, t } from '@theme/utils';

class ShopReady extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.addEventListener('click', (event) => this.onClick(event), { signal });
    this.addEventListener('submit', (event) => this.onSubmit(event), { signal });
    this.querySelector('[role="tablist"]')?.addEventListener('keydown', (event) => this.onKey(event), { signal });
    document.addEventListener(
      'shopify:block:select',
      (event) => {
        const tab = event.target;
        if (tab instanceof HTMLElement && tab.getAttribute('role') === 'tab' && this.contains(tab)) this.selectTab(tab);
      },
      { signal }
    );
  }

  disconnectedCallback() {
    this.abort?.abort();
  }

  /** @returns {HTMLElement[]} */
  get tabs() {
    return [...this.querySelectorAll('[role="tab"]')];
  }

  /** @param {Element} tab @returns {HTMLElement | null} */
  panelFor(tab) {
    return document.getElementById(tab.getAttribute('aria-controls') || '');
  }

  /** @param {MouseEvent} event */
  onClick(event) {
    const target = /** @type {HTMLElement} */ (event.target).closest('[role="tab"], [data-look], [data-step]');
    if (!(target instanceof HTMLElement) || !this.contains(target)) return;
    if (target.getAttribute('role') === 'tab') {
      this.selectTab(target);
      return;
    }
    const panel = /** @type {HTMLElement | null} */ (target.closest('[role="tabpanel"]'));
    if (!panel) return;
    if (target.hasAttribute('data-look')) this.showLook(panel, Number(target.dataset.look), true);
    else this.step(panel, Number(target.dataset.step));
  }

  /** @param {KeyboardEvent} event */
  onKey(event) {
    const tabs = this.tabs;
    const index = tabs.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    if (index < 0) return;
    const rtl = getComputedStyle(this).direction === 'rtl';
    /** @type {Record<string, number>} */
    const moves = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: -index, End: tabs.length - 1 - index };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const next = tabs[(index + moves[event.key] + tabs.length) % tabs.length];
    this.selectTab(next);
    next.focus();
  }

  /** Opens a tab's panel at its middle product. @param {HTMLElement} tab */
  selectTab(tab) {
    for (const item of this.tabs) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      const panel = this.panelFor(item);
      if (!panel) continue;
      panel.hidden = !selected;
      if (selected) this.showLook(panel, Number(panel.dataset.default || 0));
    }
  }

  /**
   * Shows one product of a panel: its details and image, and marks its thumbnail.
   * @param {HTMLElement} panel
   * @param {number} index
   * @param {boolean} [speak] Announce the product (a visitor chose it)
   */
  showLook(panel, index, speak = false) {
    panel.dataset.active = String(index);
    for (const item of panel.querySelectorAll('[data-look-item]')) {
      /** @type {HTMLElement} */ (item).hidden = Number(/** @type {HTMLElement} */ (item).dataset.lookItem) !== index;
    }
    for (const thumb of panel.querySelectorAll('[data-look]')) {
      thumb.setAttribute('aria-pressed', String(Number(/** @type {HTMLElement} */ (thumb).dataset.look) === index));
    }
    if (speak) {
      const title = panel.querySelector(`.shop-ready__product[data-look-item="${index}"] .shop-ready__title`);
      if (title?.textContent) announce(title.textContent.trim());
    }
  }

  /** Previous or next product, wrapping around. @param {HTMLElement} panel @param {number} direction */
  step(panel, direction) {
    const count = panel.querySelectorAll('[data-look]').length;
    if (count < 2) return;
    this.showLook(panel, (Number(panel.dataset.active || 0) + direction + count) % count, true);
  }

  /** @param {SubmitEvent} event */
  async onSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.hasAttribute('data-shop-ready-form')) return;
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (!(button instanceof HTMLButtonElement) || button.getAttribute('aria-busy') === 'true') return;

    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    const error = /** @type {HTMLElement | null} */ (form.querySelector('[data-error]'));
    if (error) error.hidden = true;

    const body = new FormData(form);
    const sectionIds = [...(config.cartSections || [])];
    if (sectionIds.length) {
      body.append('sections', sectionIds.join(','));
      body.append('sections_url', window.location.pathname);
    }

    try {
      const item = await postJSON(`${config.routes.cartAdd}.js`, body);
      const cart = await fetch(`${config.routes.cart}.js`).then((response) => response.json());
      document.dispatchEvent(
        new CustomEvent('theme:cart-add', { cancelable: true, detail: { item, sections: item.sections, source: this, opener: button } })
      );
      document.dispatchEvent(
        new CustomEvent('theme:cart-updated', { detail: { cart, itemCount: cart.item_count, sections: item.sections, source: this } })
      );
      announce(t('added_to_cart'));
    } catch (failure) {
      // The cart's own message (for example, not enough stock); a network failure gets the generic one.
      const cartError = /** @type {Error & { data?: unknown }} */ (failure);
      const message = (cartError.data && cartError.message) || t('error_generic');
      if (error) {
        error.textContent = message;
        error.hidden = false;
      }
      announce(message);
    } finally {
      button.removeAttribute('aria-busy');
      button.removeAttribute('aria-disabled');
    }
  }
}

if (!customElements.get('shop-ready')) customElements.define('shop-ready', ShopReady);
