/**
 * <shop-ready>: tabs and the active product of the Shop ready section (sections/shop-ready.liquid).
 * Every tab and product is rendered on the server; this only switches what is shown.
 * - Tabs follow the ARIA tabs pattern (aria-selected, roving tabindex, automatic activation;
 *   Left/Right swapped in right-to-left, Home and End). A tab opens at its first product.
 * - The thumbnail strip shows three slots: previous, active (middle) and next product, with an
 *   empty slot before the first and after the last. It scrolls natively and snaps one slot at a
 *   time, so a swipe or a scroll picks the product that settles in the middle. The arrow buttons,
 *   a click on a thumbnail and the arrow keys (strip focused) move one product without looping.
 * - Each change shows the product's image, title and price (a short cross-fade unless reduced
 *   motion is on) and announces "Product 3 of 12: title" in the panel's live region.
 * - Theme editor: the section re-renders as a new element (connects again); selecting a tab
 *   block opens that tab; on deselect and section load the strip is centered again.
 */
import { prefersReducedMotion } from '@theme/utils';

/** How long a scroll must be still before the middle slot counts as chosen. */
const SETTLE_MS = 120;
/** Fallback for the cross-fade cleanup when animationend does not fire. */
const FADE_MS = 400;

class ShopReady extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    const { signal } = this.abort;
    /** @type {WeakMap<HTMLElement, number>} */
    this.settleTimers = new WeakMap();

    this.addEventListener('click', (event) => this.onClick(event), { signal });
    this.addEventListener('keydown', (event) => this.onKey(event), { signal });
    // Scroll does not bubble: listen in the capture phase for every strip.
    this.addEventListener('scroll', (event) => this.onScroll(event), { signal, capture: true });

    document.addEventListener('shopify:block:select', (event) => this.onBlockSelect(event), { signal });
    document.addEventListener('shopify:block:deselect', () => this.recenter(), { signal });
    document.addEventListener(
      'shopify:section:load',
      (event) => {
        if (event.target instanceof Node && event.target.contains(this)) this.recenter();
      },
      { signal }
    );

    // Centers each strip on its active product now and whenever the layout changes size
    // (the strip turns from horizontal to vertical at the desktop width).
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) this.center(/** @type {HTMLElement} */ (entry.target), false);
    });
    for (const strip of this.querySelectorAll('.shop-ready__strip')) this.resizeObserver.observe(strip);
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.resizeObserver?.disconnect();
  }

  /** @returns {HTMLElement[]} */
  get tabs() {
    return [...this.querySelectorAll('[role="tab"]')];
  }

  /** @returns {HTMLElement | null} */
  get activePanel() {
    return this.querySelector('.shop-ready__panel:not([hidden])');
  }

  /** @param {HTMLElement} panel */
  activeIndex(panel) {
    return Number(panel.dataset.active || 0);
  }

  /** @param {HTMLElement} panel @returns {HTMLElement[]} */
  looks(panel) {
    return [...panel.querySelectorAll('.shop-ready__look')];
  }

  /** @param {Event} event */
  onBlockSelect(event) {
    const tab = event.target;
    if (tab instanceof HTMLElement && tab.getAttribute('role') === 'tab' && this.contains(tab)) this.selectTab(tab);
  }

  /** @param {MouseEvent} event */
  onClick(event) {
    const target = /** @type {HTMLElement} */ (event.target).closest('[role="tab"], [data-step], .shop-ready__thumb');
    if (!(target instanceof HTMLElement) || !this.contains(target)) return;
    if (target.getAttribute('role') === 'tab') {
      this.selectTab(target);
      return;
    }
    const panel = /** @type {HTMLElement | null} */ (target.closest('[role="tabpanel"]'));
    if (!panel) return;
    if (target.hasAttribute('data-step')) this.show(panel, this.activeIndex(panel) + Number(target.dataset.step));
    else this.show(panel, Number(target.dataset.index));
  }

  /** @param {KeyboardEvent} event */
  onKey(event) {
    const target = /** @type {HTMLElement} */ (event.target);
    const rtl = getComputedStyle(this).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';

    if (target.getAttribute('role') === 'tab') {
      const tabs = this.tabs;
      const index = tabs.indexOf(target);
      /** @type {Record<string, number>} */
      const moves = { [forward]: index + 1, [back]: index - 1, Home: 0, End: tabs.length - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      const next = tabs[(moves[event.key] + tabs.length) % tabs.length];
      this.selectTab(next);
      next.focus();
      return;
    }

    if (target.classList.contains('shop-ready__strip')) {
      const panel = /** @type {HTMLElement | null} */ (target.closest('[role="tabpanel"]'));
      if (!panel) return;
      const current = this.activeIndex(panel);
      const last = this.looks(panel).length - 1;
      /** @type {Record<string, number>} */
      const moves = { ArrowUp: current - 1, [back]: current - 1, ArrowDown: current + 1, [forward]: current + 1, Home: 0, End: last };
      if (!(event.key in moves)) return;
      event.preventDefault();
      this.show(panel, moves[event.key]);
    }
  }

  /** Opens a tab's panel at its first product. @param {HTMLElement} tab */
  selectTab(tab) {
    for (const item of this.tabs) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(item.getAttribute('aria-controls') || '');
      if (!panel) continue;
      const wasHidden = panel.hidden;
      panel.hidden = !selected;
      if (selected && wasHidden) this.show(panel, 0, { force: true, announce: false, smooth: false });
    }
  }

  /**
   * Makes one product of a panel active: its image, title and price, its thumbnail in the middle
   * slot, and the arrows' disabled state at the ends.
   * @param {HTMLElement} panel
   * @param {number} index
   * @param {{ force?: boolean, announce?: boolean, smooth?: boolean, scroll?: boolean }} [options]
   */
  show(panel, index, { force = false, announce = true, smooth = true, scroll = true } = {}) {
    const looks = this.looks(panel);
    if (!looks.length) return;
    const next = Math.min(Math.max(index, 0), looks.length - 1);
    const current = this.activeIndex(panel);
    if (next === current && !force) return;
    panel.dataset.active = String(next);

    const animate = !prefersReducedMotion();
    looks.forEach((look, i) => {
      look.classList.remove('is-entering', 'is-leaving');
      if (i === next) {
        look.classList.add('is-active');
        if (animate) this.fade(look, 'is-entering');
      } else if (look.classList.contains('is-active')) {
        look.classList.remove('is-active');
        if (animate) this.fade(look, 'is-leaving');
      }
    });

    for (const thumb of panel.querySelectorAll('.shop-ready__thumb')) {
      if (Number(/** @type {HTMLElement} */ (thumb).dataset.index) === next) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    }
    for (const arrow of panel.querySelectorAll('[data-step]')) {
      const step = Number(/** @type {HTMLElement} */ (arrow).dataset.step);
      /** @type {HTMLButtonElement} */ (arrow).disabled = step < 0 ? next === 0 : next === looks.length - 1;
    }

    const status = panel.querySelector('[data-status]');
    if (status && announce) status.textContent = looks[next].dataset.statusText || '';

    const strip = /** @type {HTMLElement | null} */ (panel.querySelector('.shop-ready__strip'));
    if (strip && scroll) this.center(strip, smooth);
  }

  /** Plays a cross-fade class once, then removes it. @param {HTMLElement} look @param {string} name */
  fade(look, name) {
    look.classList.add(name);
    const done = () => look.classList.remove(name);
    look.addEventListener('animationend', done, { once: true });
    window.setTimeout(done, FADE_MS);
  }

  /**
   * Scrolls a strip so the active product's slot sits in the middle.
   * @param {HTMLElement} strip
   * @param {boolean} smooth
   */
  center(strip, smooth) {
    const panel = /** @type {HTMLElement | null} */ (strip.closest('[role="tabpanel"]'));
    if (!panel || panel.hidden) return;
    const slot = strip.querySelector(`[data-index="${this.activeIndex(panel)}"]`)?.closest('li');
    if (!slot) return;
    const box = strip.getBoundingClientRect();
    const target = slot.getBoundingClientRect();
    if (!box.width) return;
    const vertical = this.isVertical(strip);
    // An absolute scrollTo (not scrollBy): snap-stop would halt a relative scroll at the next slot.
    const behavior = smooth && !prefersReducedMotion() ? 'smooth' : 'instant';
    if (vertical) strip.scrollTo({ top: strip.scrollTop + target.top + target.height / 2 - (box.top + box.height / 2), behavior });
    else strip.scrollTo({ left: strip.scrollLeft + target.left + target.width / 2 - (box.left + box.width / 2), behavior });
  }

  /** The strip runs top to bottom on desktop. @param {HTMLElement} strip */
  isVertical(strip) {
    const track = strip.firstElementChild;
    return !!track && getComputedStyle(track).flexDirection === 'column';
  }

  /** Re-centers the open panel's strip (theme editor). */
  recenter() {
    const strip = /** @type {HTMLElement | null} */ (this.activePanel?.querySelector('.shop-ready__strip'));
    if (strip) this.center(strip, false);
  }

  /** @param {Event} event */
  onScroll(event) {
    const strip = event.target;
    if (!(strip instanceof HTMLElement) || !strip.classList.contains('shop-ready__strip')) return;
    window.clearTimeout(this.settleTimers.get(strip));
    this.settleTimers.set(
      strip,
      window.setTimeout(() => this.settle(strip), SETTLE_MS)
    );
  }

  /** After a swipe or scroll, the product whose slot is in the middle becomes active. @param {HTMLElement} strip */
  settle(strip) {
    const panel = /** @type {HTMLElement | null} */ (strip.closest('[role="tabpanel"]'));
    if (!panel || panel.hidden) return;
    const box = strip.getBoundingClientRect();
    const vertical = this.isVertical(strip);
    const middle = vertical ? box.top + box.height / 2 : box.left + box.width / 2;
    let closest = -1;
    let distance = Infinity;
    for (const thumb of strip.querySelectorAll('.shop-ready__thumb')) {
      const rect = thumb.getBoundingClientRect();
      const gap = Math.abs((vertical ? rect.top + rect.height / 2 : rect.left + rect.width / 2) - middle);
      if (gap < distance) {
        distance = gap;
        closest = Number(/** @type {HTMLElement} */ (thumb).dataset.index);
      }
    }
    if (closest >= 0 && closest !== this.activeIndex(panel)) this.show(panel, closest, { scroll: false });
  }
}

if (!customElements.get('shop-ready')) customElements.define('shop-ready', ShopReady);
