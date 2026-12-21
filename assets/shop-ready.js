/**
 * <shop-ready>: the Shop ready section (sections/shop-ready.liquid).
 * Every tab and product is rendered on the server; this only switches what is shown.
 * Each tab has one group per column (image, tab text, thumbnails), joined by data-tab-group; the
 * tab text group is the tab panel, and the image group keeps the active product in data-active.
 * - Tabs follow the ARIA tabs pattern (aria-selected, roving tabindex, automatic activation;
 *   Left/Right swapped in right-to-left, Home and End). A tab opens at its first product.
 * - The thumbnail strip shows three slots: previous, active (middle) and next product. It scrolls
 *   natively and snaps one slot at a time, so a swipe or scroll picks the product that settles in
 *   the middle. Arrows, thumbnail clicks and arrow keys (strip focused) move one product, without
 *   looping. The image changes once it has loaded (the neighbours load ahead), so it never
 *   flashes empty. A live region announces "Product 3 of 12: title".
 * - Theme editor: the section re-renders as a new element (connects again); selecting a tab
 *   block opens that tab; on deselect and section load the strip is centered again.
 */
import { prefersReducedMotion, wait } from '@theme/utils';

/** How long a scroll must be still before the middle slot counts as chosen. */
const SETTLE_MS = 120;
/** Longest wait for a product image before it shows anyway. */
const IMAGE_WAIT_MS = 800;

class ShopReady extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    const { signal } = this.abort;
    /** @type {WeakMap<HTMLElement, number>} */
    this.settleTimers = new WeakMap();
    /** @type {WeakMap<HTMLElement, number>} */
    this.imageTokens = new WeakMap();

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

    const tab = this.selectedTab;
    if (tab) this.preload(tab.dataset.tab || '', 0);
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.resizeObserver?.disconnect();
  }

  /** @returns {HTMLElement[]} */
  get tabs() {
    return [...this.querySelectorAll('[role="tab"]')];
  }

  /** @returns {HTMLElement | undefined} */
  get selectedTab() {
    return this.tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
  }

  /** @param {string} id @param {string} part @returns {HTMLElement | null} */
  group(id, part) {
    return this.querySelector(`.shop-ready__${part}[data-tab-group="${id}"]`);
  }

  /** @param {Element} element */
  tabIdOf(element) {
    return /** @type {HTMLElement | null} */ (element.closest('[data-tab-group]'))?.dataset.tabGroup || '';
  }

  /** @param {string} id */
  activeIndex(id) {
    return Number(this.group(id, 'stage')?.dataset.active || 0);
  }

  /** @param {string} id */
  productCount(id) {
    return this.group(id, 'thumbs')?.querySelectorAll('.shop-ready__thumb').length || 0;
  }

  /** @param {string} id @returns {HTMLElement[]} */
  looks(id) {
    return [...(this.group(id, 'stage')?.querySelectorAll('.shop-ready__look') || [])];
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
    const id = this.tabIdOf(target);
    if (target.hasAttribute('data-step')) this.show(id, this.activeIndex(id) + Number(target.dataset.step));
    else this.show(id, Number(target.dataset.index));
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
      const id = this.tabIdOf(target);
      const current = this.activeIndex(id);
      /** @type {Record<string, number>} */
      const moves = {
        ArrowUp: current - 1,
        [back]: current - 1,
        ArrowDown: current + 1,
        [forward]: current + 1,
        Home: 0,
        End: this.productCount(id) - 1,
      };
      if (!(event.key in moves)) return;
      event.preventDefault();
      this.show(id, moves[event.key]);
    }
  }

  /** Opens a tab at its first product. @param {HTMLElement} tab */
  selectTab(tab) {
    for (const item of this.tabs) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    }
    const id = tab.dataset.tab || '';
    const wasHidden = this.group(id, 'stage')?.hidden;
    for (const group of this.querySelectorAll('[data-tab-group]')) {
      /** @type {HTMLElement} */ (group).hidden = /** @type {HTMLElement} */ (group).dataset.tabGroup !== id;
    }
    if (wasHidden) this.show(id, 0, { force: true, announce: false, smooth: false });
  }

  /**
   * Makes one product of a tab active: its image once loaded, its thumbnail
   * in the middle slot, and the arrows' disabled state at the ends.
   * @param {string} id
   * @param {number} index
   * @param {{ force?: boolean, announce?: boolean, smooth?: boolean, scroll?: boolean }} [options]
   */
  show(id, index, { force = false, announce = true, smooth = true, scroll = true } = {}) {
    const stage = this.group(id, 'stage');
    const count = this.productCount(id);
    if (!stage || !count) return;
    const next = Math.min(Math.max(index, 0), count - 1);
    if (next === this.activeIndex(id) && !force) return;
    stage.dataset.active = String(next);
    this.revealLook(id, next);
    for (const caption of this.group(id, 'captions')?.querySelectorAll('.shop-ready__caption') || []) {
      /** @type {HTMLElement} */ (caption).hidden = Number(/** @type {HTMLElement} */ (caption).dataset.index) !== next;
    }

    const thumbs = this.group(id, 'thumbs');
    for (const thumb of thumbs?.querySelectorAll('.shop-ready__thumb') || []) {
      if (Number(/** @type {HTMLElement} */ (thumb).dataset.index) === next) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    }
    for (const arrow of thumbs?.querySelectorAll('[data-step]') || []) {
      const step = Number(/** @type {HTMLElement} */ (arrow).dataset.step);
      /** @type {HTMLButtonElement} */ (arrow).disabled = step < 0 ? next === 0 : next === count - 1;
    }

    const status = stage.querySelector('[data-status]');
    if (status && announce) status.textContent = this.looks(id)[next]?.dataset.statusText || '';

    const strip = /** @type {HTMLElement | null} */ (thumbs?.querySelector('.shop-ready__strip'));
    if (strip && scroll) this.center(strip, smooth);
    this.preload(id, next);
  }

  /**
   * Shows a product's image. If it has not loaded yet the current image stays until it has (or a
   * short wait passes), so the image never flashes empty.
   * @param {string} id
   * @param {number} index
   */
  async revealLook(id, index) {
    const stage = this.group(id, 'stage');
    const looks = this.looks(id);
    const target = looks[index];
    if (!stage || !target) return;
    const token = (this.imageTokens.get(stage) || 0) + 1;
    this.imageTokens.set(stage, token);

    const image = target.querySelector('img');
    if (image && !image.complete) {
      image.loading = 'eager';
      await Promise.race([image.decode().catch(() => {}), wait(IMAGE_WAIT_MS)]);
      if (this.imageTokens.get(stage) !== token) return;
    }
    for (const look of looks) look.classList.toggle('is-active', look === target);
  }

  /** Starts loading the previous and next product images. @param {string} id @param {number} index */
  preload(id, index) {
    const looks = this.looks(id);
    for (const look of [looks[index - 1], looks[index + 1]]) {
      const image = look?.querySelector('img');
      if (image && image.loading === 'lazy') image.loading = 'eager';
    }
  }

  /** @param {HTMLElement} strip */
  isVertical(strip) {
    const track = strip.firstElementChild;
    return !!track && getComputedStyle(track).flexDirection === 'column';
  }

  /**
   * Scrolls a strip so the active product's slot sits in the middle.
   * @param {HTMLElement} strip
   * @param {boolean} smooth
   */
  center(strip, smooth) {
    const id = this.tabIdOf(strip);
    const group = this.group(id, 'thumbs');
    if (!group || group.hidden) return;
    const slot = strip.querySelector(`[data-index="${this.activeIndex(id)}"]`)?.closest('li');
    if (!slot) return;
    const box = strip.getBoundingClientRect();
    if (!box.width) return;
    const target = slot.getBoundingClientRect();
    // An absolute scrollTo (not scrollBy): snap-stop would halt a relative scroll at the next slot.
    const behavior = smooth && !prefersReducedMotion() ? 'smooth' : 'instant';
    if (this.isVertical(strip)) {
      strip.scrollTo({ top: strip.scrollTop + target.top + target.height / 2 - (box.top + box.height / 2), behavior });
    } else {
      strip.scrollTo({ left: strip.scrollLeft + target.left + target.width / 2 - (box.left + box.width / 2), behavior });
    }
  }

  /** Re-centers the open tab's strip (theme editor). */
  recenter() {
    const id = this.selectedTab?.dataset.tab || '';
    const strip = /** @type {HTMLElement | null} */ (this.group(id, 'thumbs')?.querySelector('.shop-ready__strip'));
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
    const id = this.tabIdOf(strip);
    if (this.group(id, 'thumbs')?.hidden) return;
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
    if (closest >= 0 && closest !== this.activeIndex(id)) this.show(id, closest, { scroll: false });
  }
}

if (!customElements.get('shop-ready')) customElements.define('shop-ready', ShopReady);
