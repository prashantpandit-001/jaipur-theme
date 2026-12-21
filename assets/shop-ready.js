/**
 * <shop-ready>: the Shop ready section (sections/shop-ready.liquid, snippets/shop-ready-product.liquid).
 * Every tab, product and variant is rendered on the server; this only switches what is shown.
 * Each tab has one group per column (details, image, tab text, thumbnails), joined by
 * data-tab-group; the details group is the tab panel and keeps the active product in data-active.
 * - Tabs follow the ARIA tabs pattern (aria-selected, roving tabindex, automatic activation;
 *   Left/Right swapped in right-to-left, Home and End). A tab opens at its first product.
 * - Tablets and desktops: the thumbnail strip shows three slots: previous, active (middle) and next product. It scrolls
 *   natively and snaps one slot at a time, so a swipe or scroll picks the product that settles in
 *   the middle. Arrows, thumbnail clicks and arrow keys (strip focused) move one product, without
 *   looping. The details change at once; the image changes once it has loaded (the neighbours
 *   load ahead), so it never flashes empty. A live region announces "Product 3 of 12: title".
 * - Phones (under 768px): no strip (it is hidden and never scrolled or centered there). Dots
 *   under the image pick a product (Left/Right, Home and End move between them, roving
 *   tabindex); at most seven show, in a window that follows the active product. A horizontal
 *   swipe on the image moves one product (mirrored in right-to-left). Crossing 768px needs no
 *   reload: the strip is centered again when it comes back.
 * - Variant picker: the chosen options pick the variant, sold-out values are disabled, and the
 *   price, the form's variant, the Add to cart button and the variant's image follow. Swatch
 *   options also update their "Color: value" label and their sold-out tooltips.
 * - Add to cart posts to the Ajax Cart API and fires the shared cart events (`theme:cart-add`,
 *   which opens the cart drawer, and `theme:cart-updated`).
 * - Theme editor: the section re-renders as a new element (connects again); selecting a tab
 *   block opens that tab; on deselect and section load the strip is centered again.
 */
import { announce, config, postJSON, prefersReducedMotion, t, wait } from '@theme/utils';

/** How long a scroll must be still before the middle slot counts as chosen. */
const SETTLE_MS = 120;
/** Longest wait for a product image before it shows anyway. */
const IMAGE_WAIT_MS = 800;
/** Most dots shown at once on phones. */
const DOT_WINDOW = 7;
/** Shortest horizontal finger movement that counts as a swipe on the image. */
const SWIPE_PX = 40;
/** Phones: dots and swipe instead of the thumbnail strip. */
const phone = window.matchMedia('(max-width: 767px)');

/**
 * @typedef {{ src: string, srcset: string, width: number, height: number, ratio: number, alt: string }} VariantImage
 * @typedef {{ id: number, available: boolean, options: string[], price: string, compare: string, unit: string, image: VariantImage | null }} Variant
 */

class ShopReady extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    const { signal } = this.abort;
    /** @type {WeakMap<HTMLElement, number>} */
    this.settleTimers = new WeakMap();
    /** @type {WeakMap<HTMLElement, Variant[]>} */
    this.variantCache = new WeakMap();
    /** @type {WeakMap<HTMLElement, number>} */
    this.imageTokens = new WeakMap();
    /** Where a touch on the image started (phones). @type {{ x: number, y: number, id: string } | null} */
    this.swipe = null;
    /** True for a moment after a swipe, so the image link does not open. */
    this.swiped = false;

    this.addEventListener('click', (event) => this.onClick(event), { signal });
    this.addEventListener('keydown', (event) => this.onKey(event), { signal });
    this.addEventListener('change', (event) => this.onChange(event), { signal });
    this.addEventListener('submit', (event) => this.onSubmit(event), { signal });
    // Scroll does not bubble: listen in the capture phase for every strip.
    this.addEventListener('scroll', (event) => this.onScroll(event), { signal, capture: true });
    this.addEventListener('pointerdown', (event) => this.onPointerDown(event), { signal });
    this.addEventListener('pointerup', (event) => this.onPointerUp(event), { signal });
    this.addEventListener('pointercancel', () => (this.swipe = null), { signal });
    // A swipe that ends on the image link must not open the product.
    this.addEventListener(
      'click',
      (event) => {
        if (!this.swiped) return;
        this.swiped = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { signal, capture: true }
    );
    // Back above the phone width, the strip is shown again: center it on the active product.
    phone.addEventListener('change', () => (phone.matches ? null : this.recenter()), { signal });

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
    return Number(this.group(id, 'info')?.dataset.active || 0);
  }

  /** @param {string} id */
  productCount(id) {
    return this.group(id, 'info')?.querySelectorAll('.shop-ready__product').length || 0;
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
    const target = /** @type {HTMLElement} */ (event.target).closest('[role="tab"], [data-step], .shop-ready__thumb, [data-dot]');
    if (!(target instanceof HTMLElement) || !this.contains(target)) return;
    if (target.getAttribute('role') === 'tab') {
      this.selectTab(target);
      return;
    }
    const id = this.tabIdOf(target);
    if (target.hasAttribute('data-step')) this.show(id, this.activeIndex(id) + Number(target.dataset.step));
    else if (target.hasAttribute('data-dot')) this.show(id, Number(target.dataset.dot));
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
      return;
    }

    if (target.hasAttribute('data-dot')) {
      const id = this.tabIdOf(target);
      const current = this.activeIndex(id);
      /** @type {Record<string, number>} */
      const moves = { [back]: current - 1, [forward]: current + 1, Home: 0, End: this.productCount(id) - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      this.show(id, moves[event.key]);
      /** @type {HTMLElement | null} */ (this.group(id, 'dots')?.querySelector('[aria-current="true"]'))?.focus();
    }
  }

  /* ---------- Phones: swipe on the image ---------- */

  /** @param {PointerEvent} event */
  onPointerDown(event) {
    this.swipe = null;
    if (!phone.matches || event.pointerType === 'mouse' || !event.isPrimary) return;
    const stage = /** @type {HTMLElement} */ (event.target).closest('.shop-ready__stage');
    if (stage instanceof HTMLElement) this.swipe = { x: event.clientX, y: event.clientY, id: this.tabIdOf(stage) };
  }

  /** @param {PointerEvent} event */
  onPointerUp(event) {
    const start = this.swipe;
    this.swipe = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    // Left-to-right pages: a swipe to the left shows the next product; mirrored in right-to-left.
    const rtl = getComputedStyle(this).direction === 'rtl';
    const step = (dx < 0) !== rtl ? 1 : -1;
    this.swiped = true;
    window.setTimeout(() => (this.swiped = false), 400);
    this.show(start.id, this.activeIndex(start.id) + step);
  }

  /**
   * Marks the active dot and shows a window of at most seven dots around it, so a tab with many
   * products never runs off the screen.
   * @param {string} id
   * @param {number} index
   */
  updateDots(id, index) {
    const group = this.group(id, 'dots');
    if (!group) return;
    const dots = /** @type {HTMLElement[]} */ ([...group.querySelectorAll('[data-dot]')]);
    const first = Math.min(Math.max(index - Math.floor(DOT_WINDOW / 2), 0), Math.max(dots.length - DOT_WINDOW, 0));
    dots.forEach((dot, i) => {
      const active = i === index;
      dot.hidden = i < first || i >= first + DOT_WINDOW;
      dot.tabIndex = active ? 0 : -1;
      if (active) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    const current = group.querySelector('[data-dot-current]');
    if (current) current.textContent = String(index + 1);
  }

  /** Opens a tab at its first product. @param {HTMLElement} tab */
  selectTab(tab) {
    for (const item of this.tabs) {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
    }
    const id = tab.dataset.tab || '';
    const wasHidden = this.group(id, 'info')?.hidden;
    for (const group of this.querySelectorAll('[data-tab-group]')) {
      /** @type {HTMLElement} */ (group).hidden = /** @type {HTMLElement} */ (group).dataset.tabGroup !== id;
    }
    if (wasHidden) this.show(id, 0, { force: true, announce: false, smooth: false });
  }

  /**
   * Makes one product of a tab active: its details at once, its image once loaded, its thumbnail
   * in the middle slot, and the arrows' disabled state at the ends.
   * @param {string} id
   * @param {number} index
   * @param {{ force?: boolean, announce?: boolean, smooth?: boolean, scroll?: boolean }} [options]
   */
  show(id, index, { force = false, announce = true, smooth = true, scroll = true } = {}) {
    const info = this.group(id, 'info');
    const count = this.productCount(id);
    if (!info || !count) return;
    const next = Math.min(Math.max(index, 0), count - 1);
    if (next === this.activeIndex(id) && !force) return;
    info.dataset.active = String(next);

    for (const product of info.querySelectorAll('.shop-ready__product')) {
      /** @type {HTMLElement} */ (product).hidden = Number(/** @type {HTMLElement} */ (product).dataset.index) !== next;
    }
    this.revealLook(id, next);

    const thumbs = this.group(id, 'thumbs');
    for (const thumb of thumbs?.querySelectorAll('.shop-ready__thumb') || []) {
      if (Number(/** @type {HTMLElement} */ (thumb).dataset.index) === next) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    }
    for (const arrow of thumbs?.querySelectorAll('[data-step]') || []) {
      const step = Number(/** @type {HTMLElement} */ (arrow).dataset.step);
      /** @type {HTMLButtonElement} */ (arrow).disabled = step < 0 ? next === 0 : next === count - 1;
    }

    this.updateDots(id, next);

    const status = this.group(id, 'stage')?.querySelector('[data-status]');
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
    if (phone.matches) return;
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

  /* ---------- Variant picker ---------- */

  /** @param {HTMLElement} product @returns {Variant[]} */
  variants(product) {
    let list = this.variantCache.get(product);
    if (!list) {
      const data = product.querySelector('script[data-variants]');
      list = data?.textContent ? JSON.parse(data.textContent) : [];
      this.variantCache.set(product, list || []);
    }
    return list || [];
  }

  /** @param {Event} event */
  onChange(event) {
    const control = event.target;
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement)) return;
    if (!control.hasAttribute('data-option')) return;
    const product = /** @type {HTMLElement | null} */ (control.closest('.shop-ready__product'));
    if (product) this.updateVariant(product, Number(control.dataset.option));
  }

  /**
   * Reads the picker, keeps the options after the changed one on available values, marks sold-out
   * values and applies the chosen variant.
   * @param {HTMLElement} product
   * @param {number} changed Position of the option that changed
   */
  updateVariant(product, changed) {
    const variants = this.variants(product);
    const options = [...product.querySelectorAll('.shop-ready__option')];
    /** @param {Element} option */
    const valueOf = (option) =>
      /** @type {HTMLInputElement | HTMLSelectElement | null} */ (option.querySelector('select, input:checked'))?.value || '';
    const selected = options.map(valueOf);
    /** @param {Variant} variant @param {number} upTo */
    const sharesStart = (variant, upTo) => selected.slice(0, upTo).every((value, i) => variant.options[i] === value);

    for (let i = changed + 1; i < options.length; i += 1) {
      const fits = variants.some((v) => v.available && sharesStart(v, i) && v.options[i] === selected[i]);
      if (fits) continue;
      const fallback = variants.find((v) => v.available && sharesStart(v, i)) || variants.find((v) => sharesStart(v, i));
      if (fallback) selected[i] = fallback.options[i];
    }

    options.forEach((option, i) => {
      for (const control of option.querySelectorAll('input[data-option], option')) {
        const value = /** @type {HTMLInputElement | HTMLOptionElement} */ (control).value;
        const usable = variants.some((v) => v.available && sharesStart(v, i) && v.options[i] === value);
        /** @type {HTMLInputElement | HTMLOptionElement} */ (control).disabled = !usable && value !== selected[i];
        if (control instanceof HTMLInputElement) {
          control.checked = value === selected[i];
          // Swatch tooltips name the value and say when it is sold out.
          const swatch = /** @type {HTMLElement | null} */ (control.nextElementSibling);
          if (swatch?.classList.contains('shop-ready__swatch')) {
            swatch.title = (control.disabled ? swatch.dataset.titleSold : swatch.dataset.title) || '';
          }
        }
      }
      const select = option.querySelector('select');
      if (select) select.value = selected[i];
      // Swatch options name the chosen value next to the option name ("Color: Terracotta").
      const label = option.querySelector('[data-selected-label]');
      const checked = /** @type {HTMLInputElement | null} */ (option.querySelector('input:checked'));
      if (label && checked?.dataset.label) label.textContent = checked.dataset.label;
    });

    const variant = variants.find((v) => v.options.every((value, i) => value === selected[i]));
    this.applyVariant(product, variant);
  }

  /** @param {HTMLElement} product @param {Variant | undefined} variant */
  applyVariant(product, variant) {
    const idField = /** @type {HTMLSelectElement | null} */ (product.querySelector('select[name="id"]'));
    if (idField && variant) idField.value = String(variant.id);

    const price = /** @type {HTMLElement | null} */ (product.querySelector('[data-price]'));
    if (price && variant) this.renderPrice(price, variant);

    const button = /** @type {HTMLButtonElement | null} */ (product.querySelector('[data-add]'));
    const label = button?.querySelector('[data-add-label]');
    if (button && label) {
      const available = !!variant?.available;
      button.disabled = !available;
      label.textContent = available ? button.dataset.labelAdd || '' : t(variant ? 'sold_out' : 'unavailable');
    }

    if (variant?.image) {
      const look = this.looks(this.tabIdOf(product))[Number(product.dataset.index)];
      if (look) this.swapImage(look, variant.image);
    }
  }

  /**
   * Builds the price the same way snippets/price.liquid does, from preformatted amounts.
   * @param {HTMLElement} wrapper
   * @param {Variant} variant
   */
  renderPrice(wrapper, variant) {
    /** @param {string} tag @param {string} className @param {string} text */
    const make = (tag, className, text) => {
      const element = document.createElement(tag);
      if (className) element.className = className;
      element.textContent = text;
      return element;
    };
    const price = make('div', variant.compare ? 'price price--on-sale' : 'price', '');
    const labels = wrapper.dataset;
    price.append(make('span', 'visually-hidden', (variant.compare ? labels.labelSale : labels.labelRegular) || ''));
    price.append(make('span', 'price__current', variant.price));
    if (variant.compare) {
      price.append(make('span', 'visually-hidden', labels.labelRegular || ''));
      price.append(make('s', 'price__compare', variant.compare));
    }
    if (variant.unit) {
      const unit = make('span', 'price__unit', '');
      unit.append(make('span', 'visually-hidden', labels.labelUnit || ''), variant.unit);
      price.append(unit);
    }
    wrapper.replaceChildren(price);
  }

  /**
   * Shows a variant's image in the product's frame once it has loaded.
   * @param {HTMLElement} look
   * @param {VariantImage} data
   */
  async swapImage(look, data) {
    const image = look.querySelector('img');
    const frame = /** @type {HTMLElement | null} */ (look.querySelector('.shop-ready__frame'));
    if (!image || !frame || image.currentSrc.split('?')[0] === data.src.split('?')[0]) return;
    const token = (this.imageTokens.get(look) || 0) + 1;
    this.imageTokens.set(look, token);

    const next = new Image();
    next.sizes = image.sizes;
    next.srcset = data.srcset;
    next.src = data.src;
    await Promise.race([next.decode().catch(() => {}), wait(IMAGE_WAIT_MS)]);
    if (this.imageTokens.get(look) !== token) return;

    image.srcset = data.srcset;
    image.src = data.src;
    image.width = data.width;
    image.height = data.height;
    image.alt = data.alt;
    frame.style.setProperty('--shop-ready-natural', `${data.width}px`);
    if (this.closest('.shop-ready--adapt')) frame.style.setProperty('--shop-ready-ratio', String(data.ratio));
  }

  /* ---------- Add to cart ---------- */

  /** @param {SubmitEvent} event */
  async onSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.hasAttribute('data-shop-ready-form')) return;
    event.preventDefault();
    const button = /** @type {HTMLButtonElement | null} */ (form.querySelector('[data-add]'));
    const idField = /** @type {HTMLInputElement | HTMLSelectElement | null} */ (form.querySelector('[name="id"]'));
    if (!button || !idField || button.disabled || button.getAttribute('aria-busy') === 'true') return;

    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    const error = /** @type {HTMLElement | null} */ (form.querySelector('[data-error]'));
    if (error) error.hidden = true;

    const body = new FormData();
    body.append('id', idField.value);
    body.append('quantity', '1');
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
      if (error) {
        error.textContent = (cartError.data && cartError.message) || t('error_generic');
        error.hidden = false;
      }
    } finally {
      button.removeAttribute('aria-busy');
      button.removeAttribute('aria-disabled');
    }
  }
}

if (!customElements.get('shop-ready')) customElements.define('shop-ready', ShopReady);
