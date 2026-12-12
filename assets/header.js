/**
 * <header-bar>: mega menu disclosure behavior, header height tracking, equal side columns and
 * the scrolled state (adds .is-scrolled once the page moves, used for the shrink, transparent
 * and island styles).
 * Mega menus use native <details>, so Enter/Space toggle them. This adds:
 * - only one menu open at a time
 * - Escape closes the open menu and returns focus to its summary
 * - closing when focus or pointer leaves the menu
 */
class HeaderBar extends HTMLElement {
  connectedCallback() {
    this.menus = [...this.querySelectorAll('details[data-mega]')];
    this.abort = new AbortController();
    const { signal } = this.abort;

    this.menus.forEach((menu) => {
      menu.addEventListener('toggle', () => this.onToggle(menu), { signal });
      menu.addEventListener('focusout', (event) => this.onFocusOut(event, menu), { signal });
    });

    this.addEventListener('keydown', (event) => this.onKeyDown(event), { signal });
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
    if (!menu.open) return;
    this.menus.forEach((other) => {
      if (other !== menu) other.open = false;
    });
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
    if (!open) return;
    open.open = false;
    open.querySelector('summary')?.focus();
  }

  /** @param {MouseEvent} event */
  onDocumentClick(event) {
    this.menus.forEach((menu) => {
      if (menu.open && !menu.contains(/** @type {Node} */ (event.target))) menu.open = false;
    });
  }
}

if (!customElements.get('header-bar')) customElements.define('header-bar', HeaderBar);
