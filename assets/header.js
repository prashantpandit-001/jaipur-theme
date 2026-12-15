/**
 * <header-bar>: menu behavior, header height tracking, equal side columns and the scrolled state
 * (adds .is-scrolled once the page moves, used for the shrink, transparent and island styles).
 * Mega menus use native <details>, so Enter/Space toggle them. Dropdowns ([data-dropdown]) are a
 * button (aria-expanded, aria-controls) and a box: they open on mouse hover and on keyboard focus,
 * each after a short delay so passing over the menu does not flicker, and with a click or tap.
 * For both:
 * - only one menu open at a time
 * - Escape closes the open menu and returns focus to its button
 * - closing when focus leaves the menu, or a click lands outside it
 * - a dropdown that would run past the screen turns to its item's end edge
 * In the theme editor, selecting a Mega menu block opens its menu and deselecting closes it.
 */
/** Pointer rest before a dropdown opens, and grace before it closes, in milliseconds. */
const OPEN_DELAY = 120;
const CLOSE_DELAY = 250;

class HeaderBar extends HTMLElement {
  connectedCallback() {
    this.menus = [...this.querySelectorAll('details[data-mega]')];
    this.dropdowns = /** @type {HTMLElement[]} */ ([...this.querySelectorAll('[data-dropdown]')]);
    /** @type {Map<HTMLElement, number>} */
    this.timers = new Map();
    this.abort = new AbortController();
    const { signal } = this.abort;

    this.menus.forEach((menu) => {
      menu.addEventListener('toggle', () => this.onToggle(menu), { signal });
      menu.addEventListener('focusout', (event) => this.onFocusOut(event, menu), { signal });
    });
    this.dropdowns.forEach((dropdown) => this.setupDropdown(dropdown, signal));

    this.addEventListener('keydown', (event) => this.onKeyDown(event), { signal });
    // Theme editor: selecting a Mega menu block opens its menu, so the merchant sees what they edit.
    document.addEventListener('shopify:block:select', (event) => this.onBlockSelect(event, true), { signal });
    document.addEventListener('shopify:block:deselect', (event) => this.onBlockSelect(event, false), { signal });
    document.addEventListener('click', (event) => this.onDocumentClick(event), { signal });

    // Side columns (logo, menu button, actions) share one width so the middle column sits at the true center.
    this.sides = [...this.querySelectorAll('[data-header-side]')];
    // The logo when it is the middle column (a middle menu wraps instead, so it always fits).
    this.middle = this.querySelector('.header__logo:not([data-header-side])');
    this.inner = this.querySelector('.header__inner');
    this.navItems = [...this.querySelectorAll('.header__nav-list > li')];
    this.observer = new ResizeObserver(() => {
      this.setSideWidth();
      this.fitMenu();
      this.setHeight();
    });
    this.observer.observe(this);
    this.sides.forEach((side) => this.observer.observe(side));

    // The island waits a little longer so a small nudge of the page does not morph the bar.
    const island = this.classList.contains('header--island');
    const threshold = island ? 40 : 24;
    let ticking = false;
    const update = () => {
      ticking = false;
      const scrolled = window.scrollY > threshold;
      if (scrolled === this.classList.contains('is-scrolled')) return;
      this.classList.toggle('is-scrolled', scrolled);
      if (island && !scrolled) this.setHeight();
    };
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      },
      { signal, passive: true }
    );
    update();
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.observer?.disconnect();
    this.timers?.forEach((timer) => window.clearTimeout(timer));
  }

  /* ---------- Dropdowns ---------- */

  /** @param {HTMLElement} dropdown @param {AbortSignal} signal */
  setupDropdown(dropdown, signal) {
    const button = /** @type {HTMLButtonElement | null} */ (dropdown.querySelector(':scope > [aria-controls]'));
    if (!button) return;
    let pointer = '';
    dropdown.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') this.later(dropdown, true, OPEN_DELAY);
    }, { signal });
    dropdown.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') this.later(dropdown, false, CLOSE_DELAY);
    }, { signal });
    button.addEventListener('pointerdown', (event) => (pointer = event.pointerType), { signal });
    // A mouse click opens (hover may already have); a tap or the keyboard (detail 0) toggles.
    button.addEventListener('click', (event) => {
      const open = button.getAttribute('aria-expanded') === 'true';
      this.setDropdown(dropdown, event.detail > 0 && pointer === 'mouse' ? true : !open);
    }, { signal });
    // Keyboard focus on the button opens it, after the same short delay.
    button.addEventListener('focus', () => {
      if (!this.refocusing && button.matches(':focus-visible')) this.later(dropdown, true, OPEN_DELAY);
    }, { signal });
    dropdown.addEventListener('focusout', (event) => {
      const next = /** @type {Node | null} */ (event.relatedTarget);
      if (!next || !dropdown.contains(next)) this.setDropdown(dropdown, false);
    }, { signal });
  }

  /** @param {HTMLElement} dropdown @param {boolean} open @param {number} delay */
  later(dropdown, open, delay) {
    window.clearTimeout(this.timers.get(dropdown));
    this.timers.set(dropdown, window.setTimeout(() => this.setDropdown(dropdown, open), delay));
  }

  /** @param {HTMLElement} dropdown @param {boolean} open */
  setDropdown(dropdown, open) {
    window.clearTimeout(this.timers.get(dropdown));
    const button = dropdown.querySelector(':scope > [aria-controls]');
    const panel = /** @type {HTMLElement | null} */ (dropdown.querySelector('.dropdown__panel'));
    if (!button || !panel) return;
    if ((button.getAttribute('aria-expanded') === 'true') === open) return;
    if (open) {
      this.closeAll(dropdown);
      // Measured from the item's start edge; turned to its end edge if it would leave the screen.
      panel.classList.remove('dropdown__panel--end');
      const box = panel.getBoundingClientRect();
      const rtl = getComputedStyle(this).direction === 'rtl';
      const margin = 8;
      if (rtl ? box.left < margin : box.right > document.documentElement.clientWidth - margin) {
        panel.classList.add('dropdown__panel--end');
      }
    }
    button.setAttribute('aria-expanded', String(open));
  }

  /** Closes every menu except `keep`. @param {Element} [keep] */
  closeAll(keep) {
    this.menus.forEach((menu) => {
      if (menu !== keep) menu.open = false;
    });
    this.dropdowns.forEach((dropdown) => {
      if (dropdown !== keep) this.setDropdown(dropdown, false);
    });
  }

  /** The island keeps the resting height reserved, so the page below never moves while it floats. */
  setHeight() {
    const island = this.classList.contains('header--island');
    if (island && this.classList.contains('is-scrolled')) return;
    const height = this.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--header-height', `${Math.round(height)}px`);
    // Exact, unrounded, so the reserved space matches to the subpixel.
    if (island) this.parentElement?.style.setProperty('--header-rest-height', `${height}px`);
  }

  setSideWidth() {
    const width = Math.ceil(Math.max(0, ...this.sides.map((side) => side.offsetWidth)));
    // When two sides that wide and the logo do not fit (a narrow island with many actions), each
    // side keeps its own width instead: the logo moves a little off center rather than the
    // actions spilling out of the bar.
    if (this.middle && this.inner) {
      const gap = parseFloat(getComputedStyle(this.inner).columnGap) || 0;
      if (width * 2 + this.middle.offsetWidth + gap * 2 > this.inner.clientWidth) {
        this.style.removeProperty('--header-side');
        return;
      }
    }
    const value = `${width}px`;
    if (this.style.getPropertyValue('--header-side') !== value) this.style.setProperty('--header-side', value);
  }

  /** A menu that would wrap first tries tighter gaps (.is-tight); it wraps only if that is not enough. */
  fitMenu() {
    const first = this.navItems[0];
    const last = this.navItems[this.navItems.length - 1];
    if (!first || first === last) return;
    this.classList.remove('is-tight');
    if (last.offsetTop > first.offsetTop) this.classList.add('is-tight');
  }

  /** @param {HTMLDetailsElement} menu */
  onToggle(menu) {
    if (menu.open) this.closeAll(menu);
  }

  /** @param {FocusEvent} event @param {HTMLDetailsElement} menu */
  onFocusOut(event, menu) {
    const next = /** @type {Node|null} */ (event.relatedTarget);
    if (next && !menu.contains(next)) menu.open = false;
  }

  /** @param {KeyboardEvent} event */
  onKeyDown(event) {
    if (event.key !== 'Escape') return;
    const open = this.menus.find((menu) => menu.open);
    if (open) {
      open.open = false;
      open.querySelector('summary')?.focus();
      return;
    }
    const dropdown = this.dropdowns.find((item) => item.querySelector(':scope > [aria-expanded="true"]'));
    if (!dropdown) return;
    this.setDropdown(dropdown, false);
    // Back on its button without opening it again.
    this.refocusing = true;
    /** @type {HTMLElement | null} */ (dropdown.querySelector(':scope > [aria-controls]'))?.focus();
    this.refocusing = false;
  }

  /** @param {Event} event @param {boolean} open */
  onBlockSelect(event, open) {
    const target = /** @type {Element} */ (event.target);
    const menu = /** @type {HTMLDetailsElement | null} */ (target.closest?.('details[data-mega]'));
    if (menu && this.contains(menu)) menu.open = open;
  }

  /** @param {MouseEvent} event */
  onDocumentClick(event) {
    const target = /** @type {Node} */ (event.target);
    this.menus.forEach((menu) => {
      if (menu.open && !menu.contains(target)) menu.open = false;
    });
    this.dropdowns.forEach((dropdown) => {
      if (!dropdown.contains(target)) this.setDropdown(dropdown, false);
    });
  }
}

if (!customElements.get('header-bar')) customElements.define('header-bar', HeaderBar);
