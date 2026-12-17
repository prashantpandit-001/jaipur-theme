/**
 * <collection-facets data-section data-form data-drawer [data-breakpoint]>: Storefront Filtering,
 * sorting and pagination through the Section Rendering API, for collections and search.
 * - Filters and sort apply on change (price inputs and the price slider after a short pause)
 * - Filter groups are buttons with panels: dropdowns in the horizontal bar (one open at a time,
 *   closed by a click outside, Escape or tabbing away) and accordions in the sidebar and drawer
 * - Active filter chips, clear all and page links load in place
 * - Load more appends the next page (and "Load previous" prepends the one before); infinite scroll
 *   loads pages one at a time as the end of the grid nears and stops after the last page. Both
 *   keep filters and sort, update ?page=, fade the new cards in and announce what loaded; after
 *   a failure a short message shows and the Load more button tries again
 * - History: every change gets its own URL; back and forward re-render the results
 * - Focus stays on the control that changed; after links, focus moves to the results count;
 *   the new result count is announced
 * - Below the breakpoint the form (and the sort group) moves into the drawer while it is open;
 *   the "Filter drawer" layout keeps the form in the drawer on every screen size
 * - View: column numbers in the toolbar (the section's allowed desktop columns, and 1 or 2 on
 *   phones) change the grid at once and are remembered for the visit, so filtering, sorting,
 *   load more and other collections keep them
 * Product cards set themselves up when inserted, so swapped and appended results just work.
 * Without JavaScript, the form and links work as normal page loads.
 */
import { announce, debounce, fetchSection, t } from '@theme/utils';

const COLUMNS_KEY = 'theme:collection-columns';
const MOBILE_COLUMNS_KEY = 'theme:collection-columns-mobile';

class CollectionFacets extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.large = window.matchMedia(`(min-width: ${Number(this.dataset.breakpoint) || 990}px)`);

    this.addEventListener('change', this.onChange, { signal });
    this.addEventListener('input', this.onInput, { signal });
    this.addEventListener('click', this.onClick, { signal });
    this.addEventListener('keydown', this.onKeydown, { signal });
    this.addEventListener('focusout', this.onFocusOut, { signal });
    // Only the filter form re-renders the results. Product card forms (size bar, quick add)
    // also submit inside this element and must be left to their own handlers.
    this.addEventListener('submit', (event) => {
      if (event.target !== this.form) return;
      event.preventDefault();
      this.render(this.queryFromForm());
    }, { signal });
    document.addEventListener('pointerdown', this.onPointerDown, { signal, passive: true });
    window.addEventListener('popstate', () => {
      this.closeDropdowns();
      this.render(window.location.search.slice(1), { push: false });
    }, { signal });

    this.debouncedPrice = debounce(() => this.render(this.queryFromForm()), 700);

    // One form: in the bar or sidebar on large screens, in the drawer while it is open on small
    // ones (with the Filter drawer layout its home is the drawer itself).
    this.drawer = /** @type {HTMLDialogElement|null} */ (document.getElementById(this.dataset.drawer || ''));
    this.formHome = this.form?.parentElement || null;
    // The bar styles the form as a row of dropdowns; in the drawer it is plain accordions.
    this.barForm = Boolean(this.form?.classList.contains('facets--bar'));
    this.infiniteFailed = false;
    this.sortGroup = this.querySelector('[data-sort-slot] [data-facet-sort]');
    this.sortHome = this.sortGroup?.parentElement || null;
    this.querySelector('[data-facets-open]')?.addEventListener('click', () => this.placeForm(true), { signal });
    this.drawer?.addEventListener('close', () => this.placeForm(false), { signal });
    this.large.addEventListener('change', () => {
      if (this.drawer?.open) this.drawer.close();
      this.placeForm(false);
    }, { signal });

    this.querySelectorAll('[data-price-range]').forEach((fieldset) => this.paintSlider(fieldset));
    this.applyColumns();
    this.observeInfinite();
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.request?.abort();
    this.infinite?.disconnect();
  }

  get form() {
    return /** @type {HTMLFormElement|null} */ (document.getElementById(this.dataset.form || ''));
  }

  /* ---------- Where the form lives ---------- */

  /** @param {boolean} opening */
  placeForm(opening) {
    const form = this.form;
    const drawerSlot = this.drawer?.querySelector('[data-facets-slot="drawer"]');
    if (!form || !drawerSlot || !this.formHome) return;
    const toDrawer = opening && !this.large.matches;
    const target = toDrawer ? drawerSlot : this.formHome;
    if (form.parentElement !== target) target.append(form);
    // In the drawer the bar's dropdown row becomes stacked accordions.
    if (this.barForm) form.classList.toggle('facets--bar', !toDrawer);
    if (this.sortGroup && this.sortHome) {
      const sortTarget = toDrawer ? drawerSlot : this.sortHome;
      if (this.sortGroup.parentElement !== sortTarget) sortTarget.append(this.sortGroup);
    }
    // Dropdowns start closed; in the drawer on small screens, groups with a selection start open.
    this.querySelectorAll('[data-facet-toggle]').forEach((toggle) => {
      const group = toggle.closest('.facet');
      const active = Boolean(group?.querySelector('.facet__count')?.textContent?.trim());
      if (this.isDropdown(toggle)) this.setOpen(toggle, false);
      else if (toDrawer) this.setOpen(toggle, active);
    });
  }

  /* ---------- Groups: dropdowns and accordions ---------- */

  /** @param {Element} toggle */
  isDropdown(toggle) {
    if (toggle.closest('dialog')) return false;
    return Boolean(toggle.closest('[data-facets-slot="bar"], [data-sort-slot]'));
  }

  /** The dropdown an element sits in. @param {EventTarget|null} element */
  dropdownFacet(element) {
    let facet = element instanceof Element ? element.closest('.facet') : null;
    while (facet) {
      const toggle = facet.querySelector(':scope > [data-facet-toggle]');
      if (toggle && this.isDropdown(toggle)) return { facet, toggle: /** @type {HTMLElement} */ (toggle) };
      facet = facet.parentElement?.closest('.facet') || null;
    }
    return null;
  }

  /** @param {Element} toggle @param {boolean} open */
  setOpen(toggle, open) {
    const panel = document.getElementById(toggle.getAttribute('aria-controls') || '');
    if (!panel) return;
    toggle.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    toggle.closest('.facet')?.classList.toggle('is-open', open);
  }

  /** @param {Element|null} [except] */
  closeDropdowns(except = null) {
    this.querySelectorAll('[data-facet-toggle][aria-expanded="true"]').forEach((toggle) => {
      if (toggle !== except && this.isDropdown(toggle)) this.setOpen(toggle, false);
    });
  }

  /** @param {HTMLElement} toggle */
  onToggle(toggle) {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    if (this.isDropdown(toggle)) {
      this.closeDropdowns(toggle);
      this.setOpen(toggle, open);
      if (open) {
        const panel = document.getElementById(toggle.getAttribute('aria-controls') || '');
        const first = panel?.querySelector('input:checked:not([disabled]), input:not([disabled]):not([tabindex="-1"])');
        if (first instanceof HTMLElement) first.focus({ preventScroll: true });
      }
    } else {
      this.setOpen(toggle, open);
    }
  }

  /** @param {PointerEvent} event */
  onPointerDown = (event) => {
    const target = event.target;
    const open = [...this.querySelectorAll('[data-facet-toggle][aria-expanded="true"]')].find((toggle) => this.isDropdown(toggle));
    if (!open) return;
    if (target instanceof Node && open.closest('.facet')?.contains(target)) return;
    this.closeDropdowns();
  };

  /** @param {KeyboardEvent} event */
  onKeydown = (event) => {
    if (event.key !== 'Escape') return;
    const dropdown = this.dropdownFacet(event.target);
    if (dropdown && dropdown.toggle.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      event.stopPropagation();
      this.setOpen(dropdown.toggle, false);
      dropdown.toggle.focus();
    }
  };

  /** Tabbing out of an open dropdown closes it. @param {FocusEvent} event */
  onFocusOut = (event) => {
    const dropdown = this.dropdownFacet(event.target);
    if (!dropdown) return;
    const next = event.relatedTarget;
    if (next instanceof Node && dropdown.facet.contains(next)) return;
    // Focus moves to nothing while results re-render; keep the panel open then.
    if (!next) return;
    this.setOpen(dropdown.toggle, false);
  };

  /* ---------- Reading the form ---------- */

  /** @returns {string} */
  queryFromForm() {
    const form = this.form;
    if (!form) return '';
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (typeof value === 'string' && value.trim() !== '') params.append(key, value);
    }
    return params.toString();
  }

  /** @param {Event} event */
  onChange = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target.matches('[data-price-input], [data-range-min], [data-range-max]')) return;
    if (target.form !== this.form && !target.matches('[data-sort]')) return;
    // A sort choice is final: close its dropdown and return to the button.
    if (target.matches('[data-sort]')) {
      const toggle = target.closest('.facet')?.querySelector('[data-facet-toggle]');
      if (toggle instanceof HTMLElement && this.isDropdown(toggle)) {
        this.setOpen(toggle, false);
        toggle.focus({ preventScroll: true });
      }
    }
    this.render(this.queryFromForm());
  };

  /** @param {Event} event */
  onInput = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.matches('[data-range-min], [data-range-max]')) {
      this.syncSlider(target);
      this.debouncedPrice();
    } else if (target.matches('[data-price-input]')) {
      this.syncNumbers(target);
      this.debouncedPrice();
    }
  };

  /** The slider moved: keep the two handles apart and copy the values into the number fields. @param {HTMLInputElement} range */
  syncSlider(range) {
    const fieldset = range.closest('[data-price-range]');
    if (!fieldset) return;
    const max = Number(fieldset.getAttribute('data-max')) || 0;
    const low = /** @type {HTMLInputElement} */ (fieldset.querySelector('[data-range-min]'));
    const high = /** @type {HTMLInputElement} */ (fieldset.querySelector('[data-range-max]'));
    if (Number(low.value) > Number(high.value)) {
      if (range === low) low.value = high.value;
      else high.value = low.value;
    }
    const minInput = /** @type {HTMLInputElement} */ (fieldset.querySelector('[data-price-input="min"]'));
    const maxInput = /** @type {HTMLInputElement} */ (fieldset.querySelector('[data-price-input="max"]'));
    minInput.value = Number(low.value) > 0 ? low.value : '';
    maxInput.value = Number(high.value) < max ? high.value : '';
    this.paintSlider(fieldset);
  }

  /** A number field changed: move the matching handle. @param {HTMLInputElement} input */
  syncNumbers(input) {
    const fieldset = input.closest('[data-price-range]');
    if (!fieldset) return;
    const max = Number(fieldset.getAttribute('data-max')) || 0;
    const low = /** @type {HTMLInputElement} */ (fieldset.querySelector('[data-range-min]'));
    const high = /** @type {HTMLInputElement} */ (fieldset.querySelector('[data-range-max]'));
    if (input.dataset.priceInput === 'min') low.value = input.value || '0';
    else high.value = input.value || String(max);
    this.paintSlider(fieldset);
  }

  /** @param {Element} fieldset */
  paintSlider(fieldset) {
    const max = Number(fieldset.getAttribute('data-max')) || 1;
    const low = /** @type {HTMLInputElement|null} */ (fieldset.querySelector('[data-range-min]'));
    const high = /** @type {HTMLInputElement|null} */ (fieldset.querySelector('[data-range-max]'));
    const slider = fieldset.querySelector('.price-slider');
    if (!low || !high || !(slider instanceof HTMLElement)) return;
    slider.style.setProperty('--from', `${(Number(low.value) / max) * 100}%`);
    slider.style.setProperty('--to', `${(Number(high.value) / max) * 100}%`);
  }

  /* ---------- Links, toggles, columns, load more ---------- */

  /** @param {MouseEvent} event */
  onClick = (event) => {
    if (!(event.target instanceof Element)) return;

    const toggle = event.target.closest('[data-facet-toggle]');
    if (toggle instanceof HTMLElement) {
      this.onToggle(toggle);
      return;
    }

    const columns = event.target.closest('[data-columns], [data-columns-mobile]');
    if (columns instanceof HTMLElement) {
      const mobile = columns.hasAttribute('data-columns-mobile');
      const value = (mobile ? columns.dataset.columnsMobile : columns.dataset.columns) || '';
      try {
        sessionStorage.setItem(mobile ? MOBILE_COLUMNS_KEY : COLUMNS_KEY, value);
      } catch {
        // Storage can be blocked; the switch still applies to this page.
      }
      this.applyColumns();
      return;
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;

    const loadMore = event.target.closest('[data-load-more], [data-load-previous]');
    if (loadMore instanceof HTMLAnchorElement) {
      event.preventDefault();
      this.loadMore(loadMore, { prepend: loadMore.hasAttribute('data-load-previous') });
      return;
    }

    const link = event.target.closest('[data-filter-link], [data-pagination] a');
    if (link instanceof HTMLAnchorElement) {
      event.preventDefault();
      const fromPagination = !!link.closest('[data-pagination]');
      this.render(new URL(link.href).searchParams.toString(), { focusResults: true, scroll: fromPagination });
      if (this.drawer?.open && link.closest('dialog')) this.drawer.close();
    }
  };

  /**
   * Applies the remembered View choices to the grid: desktop columns and phone columns. A choice
   * this section does not offer is ignored. Also runs after every re-render and page load.
   */
  applyColumns() {
    const grid = this.querySelector('[data-product-grid]');
    for (const [attribute, key] of [['data-columns', COLUMNS_KEY], ['data-columns-mobile', MOBILE_COLUMNS_KEY]]) {
      const buttons = [...this.querySelectorAll(`[${attribute}]`)];
      if (!buttons.length) continue;
      let columns = '';
      try {
        columns = sessionStorage.getItem(key) || '';
      } catch {
        // Storage can be blocked; the section's own columns stay.
      }
      if (!columns || !buttons.some((button) => button.getAttribute(attribute) === columns)) continue;
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.getAttribute(attribute) === columns)));
      if (!(grid instanceof HTMLElement)) continue;
      if (attribute === 'data-columns') {
        grid.style.setProperty('--columns', columns);
      } else {
        grid.style.setProperty('--columns-mobile', columns);
        grid.classList.toggle('collection-products--mobile-1', columns === '1');
        grid.classList.toggle('collection-products--mobile-2', columns === '2');
      }
      // The images' sizes follow, so fewer, wider cards load sharper images.
      grid.querySelectorAll('img[sizes]').forEach((image) => {
        const sizes = image.getAttribute('sizes') || '';
        const next = attribute === 'data-columns'
          ? sizes.replace(/\/ \d\)/, `/ ${columns})`)
          : sizes.replace(/(?:50|100)vw$/, columns === '1' ? '100vw' : '50vw');
        if (next !== sizes) image.setAttribute('sizes', next);
      });
    }
  }

  /**
   * Infinite scroll: the pagination block under the grid is the sentinel. A page loads when it
   * comes within 600px of the viewport, one at a time; the block is gone after the last page, so
   * loading stops. After a failure the hidden Load more button shows and takes over.
   */
  observeInfinite() {
    this.infinite?.disconnect();
    const block = this.querySelector('[data-infinite]');
    const link = block?.querySelector('[data-load-more]');
    if (!(block instanceof HTMLElement) || !(link instanceof HTMLAnchorElement)) return;
    if (this.infiniteFailed || !('IntersectionObserver' in window)) {
      link.hidden = false;
      return;
    }
    this.infinite = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) this.loadMore(link, { auto: true });
    }, { rootMargin: '600px 0px' });
    this.infinite.observe(block);
  }

  /* ---------- Rendering ---------- */

  /**
   * @param {string} query
   * @param {{ push?: boolean, focusResults?: boolean, scroll?: boolean }} [options]
   */
  async render(query, { push = true, focusResults = false, scroll = false } = {}) {
    this.request?.abort();
    this.request = new AbortController();
    const url = `${window.location.pathname}${query ? `?${query}` : ''}`;
    this.setAttribute('aria-busy', 'true');

    try {
      const doc = await fetchSection(url, this.dataset.section || '', this.request.signal);
      const source = doc.querySelector('collection-facets');
      if (!source) throw new Error('Missing results');
      this.swap(source);
      if (push) window.history.pushState({ facets: true }, '', url);
      this.applyColumns();
      // New results start from their first page: appended pages are gone, infinite scroll restarts.
      this.infiniteFailed = false;
      this.observeInfinite();

      const count = this.querySelector('[data-update-key="count"]') || source.querySelector('[data-update-key="count"]');
      if (count) announce(count.textContent?.trim() || '');
      if (scroll) (this.querySelector('.collection-bar, .collection-toolbar') || this).scrollIntoView({ block: 'start' });
      const focusTarget = this.querySelector('[data-update-key="count"]');
      if (focusResults && focusTarget instanceof HTMLElement && focusTarget.offsetParent) focusTarget.focus({ preventScroll: !scroll });
    } catch (error) {
      if (/** @type {Error} */ (error).name !== 'AbortError') window.location.assign(url);
    } finally {
      this.removeAttribute('aria-busy');
    }
  }

  /** @param {Element} source */
  swap(source) {
    const active = document.activeElement;
    const activeId = active?.id;
    document.querySelectorAll('[data-update-key]').forEach((current) => {
      // The form can sit in the drawer, which is still part of this element.
      if (!this.contains(current)) return;
      // Don't replace the price fields while the visitor types in them or drags the slider.
      if (active instanceof HTMLInputElement && active.closest('[data-price-range]') && current.contains(active)) return;
      const key = current.getAttribute('data-update-key') || '';
      const next = source.querySelector(`[data-update-key="${CSS.escape(key)}"]`);
      if (next) current.replaceWith(next);
    });
    this.querySelectorAll('[data-price-range]').forEach((fieldset) => this.paintSlider(fieldset));
    if (activeId && document.activeElement !== active) document.getElementById(activeId)?.focus({ preventScroll: true });
  }

  /**
   * Appends the next page (or prepends the previous one) to the grid. Only the clicked link
   * changes while it loads: it is marked disabled and reads "Loading".
   * @param {HTMLAnchorElement} link
   * @param {{ auto?: boolean, prepend?: boolean }} [options]
   */
  async loadMore(link, { auto = false, prepend = false } = {}) {
    const grid = this.querySelector('[data-product-grid]');
    const block = link.closest('[data-pagination], [data-previous]');
    if (!grid || !block || this.loadingMore) return;
    this.loadingMore = true;
    this.infinite?.disconnect();

    const label = link.querySelector('[data-load-label]') || link;
    const idleLabel = label.textContent;
    const error = /** @type {HTMLElement|null} */ (block.querySelector('[data-load-error]'));
    if (error) error.hidden = true;
    link.setAttribute('aria-disabled', 'true');
    block.setAttribute('aria-busy', 'true');
    if (!auto && link.dataset.labelLoading) label.textContent = link.dataset.labelLoading;

    try {
      const url = new URL(link.href);
      const doc = await fetchSection(url.toString(), this.dataset.section || '');
      const items = [...(doc.querySelector('[data-product-grid]')?.children || [])];
      if (!items.length) throw new Error('No products');
      const products = items.filter((item) => !item.hasAttribute('data-editorial-tile'));
      this.fadeIn(items);

      if (prepend) {
        grid.prepend(...items);
        this.applyColumns();
        const previous = doc.querySelector('[data-previous]');
        if (previous) block.replaceWith(previous);
        else block.remove();
      } else {
        grid.append(...items);
        this.applyColumns();
        const next = doc.querySelector('[data-pagination]');
        if (next) block.replaceWith(next);
        else block.remove();
        // Reloading or coming back keeps the visitor on the page they reached.
        window.history.replaceState({ facets: true }, '', `${url.pathname}${url.search}`);
      }

      announce(t(products.length === 1 ? 'products_loaded_one' : 'products_loaded_other', { count: products.length }));
      // A click moves focus to the first new product; automatic loads leave focus alone.
      const firstLink = products[0]?.querySelector('a[href]:not([tabindex="-1"])');
      if (!auto && firstLink instanceof HTMLElement) firstLink.focus();
    } catch {
      label.textContent = idleLabel;
      link.removeAttribute('aria-disabled');
      if (error) {
        error.hidden = false;
        announce(error.textContent?.trim() || '');
      }
      // After a failure the button takes over from infinite scroll; a click tries again.
      if (!prepend) this.infiniteFailed = true;
    } finally {
      // On success the block was replaced; after a failure it stays and is no longer busy.
      block.removeAttribute('aria-busy');
      this.loadingMore = false;
      this.observeInfinite();
    }
  }

  /**
   * New cards fade in, opacity only, 40ms apart (capped so a page is in within half a second).
   * Skipped when motion is reduced. @param {Element[]} items
   */
  fadeIn(items) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    items.forEach((item, index) => {
      if (!(item instanceof HTMLElement)) return;
      item.style.setProperty('--enter-index', String(Math.min(index, 6)));
      item.classList.add('is-entering');
      const done = (/** @type {AnimationEvent} */ event) => {
        if (event.target !== item) return;
        item.classList.remove('is-entering');
        item.style.removeProperty('--enter-index');
        item.removeEventListener('animationend', done);
      };
      item.addEventListener('animationend', done);
    });
  }
}

if (!customElements.get('collection-facets')) customElements.define('collection-facets', CollectionFacets);
