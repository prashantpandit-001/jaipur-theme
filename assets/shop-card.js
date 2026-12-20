/**
 * <shop-card>: the shared product card's interactive parts.
 * - Image gallery: arrows on devices with a mouse, swipe and dots on touch screens.
 *   Images after the first wait in a <template> and are inserted when the card is
 *   hovered, focused or touched, and on touch screens when it nears the viewport.
 *   Hover reveal cards show their second image on hover instead, so with a mouse their
 *   other images wait until a color is chosen.
 * - Color swatches: hovering previews a color, a click selects it. The image shows the
 *   color's images and the card links gain ?variant=. Colors without images change nothing.
 *   A swatch row kept on one line (below the price on touch screens, Hover reveal details)
 *   hides the swatches that do not fit and adds them to its +N count.
 * - Sizes (every card style, snippets/card-sizes.liquid): each size is a submit button for
 *   the matching variant in the color being hovered, else the selected color, else the first
 *   available color. Sold-out sizes are disabled. A click adds the size through the Ajax Cart
 *   API and fires the shared cart events, so the cart drawer opens (or only the cart count
 *   updates, per the theme setting). The clicked button shows a short loading state; a
 *   failure shows as plain text under the sizes. Touch screens have no hover, so a Sizes
 *   button opens the list first. Hover reveal cards measure their size bar and the details
 *   over the image into --card-bar and --card-lift (details sit above the bar, bottom badges
 *   above both), and keep both within 45% of the image height: swatches go first, then the
 *   compare-at price. A Below image panel shows on the image instead when the section, or a
 *   box that clips it (carousel track, scroll box), has no room for it under the card. Without JavaScript the form posts to /cart/add.
 * The element sets itself up whenever it connects, so section re-renders, filtering,
 * recommendations and the theme editor need no extra code.
 */
import { announce, config, postJSON, prefersReducedMotion, t } from '@theme/utils';

const MOUSE = window.matchMedia('(hover: hover) and (pointer: fine)');
let uid = 0;

/** @typedef {[number, boolean, string[], number]} VariantRow  id, available, options, featured media position */

class ShopCard extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    const { signal } = this.abort;

    this.track = /** @type {HTMLElement|null} */ (this.querySelector('[data-card-track]'));
    this.template = /** @type {HTMLTemplateElement|null} */ (this.querySelector('template[data-card-slides]'));
    this.prevButton = /** @type {HTMLButtonElement|null} */ (this.querySelector('[data-card-prev]'));
    this.nextButton = /** @type {HTMLButtonElement|null} */ (this.querySelector('[data-card-next]'));
    this.dots = this.querySelector('[data-card-dots]');
    this.card = this.querySelector('.card');
    this.swatchGroups = [...this.querySelectorAll('[data-card-swatches]')];
    this.sizesToggle = /** @type {HTMLButtonElement|null} */ (this.querySelector('[data-card-sizes-toggle]'));
    this.sizeForm = /** @type {HTMLFormElement|null} */ (this.querySelector('[data-card-size-form]'));
    this.link = /** @type {HTMLAnchorElement|null} */ (this.querySelector('[data-card-link]'));
    this.productUrl = this.link ? this.link.pathname : '';
    this.gallery = Boolean(this.track && this.card?.classList.contains('card--gallery'));
    this.reveal = Boolean(this.card?.classList.contains('card--hover_reveal'));
    /** @type {string|null} Selected color. */
    this.color = null;
    /** @type {string|null} Color whose images are shown (differs from `color` during a hover preview). */
    this.shownColor = null;
    /** @type {string|null} Color under the mouse; the sizes add it while the card is hovered. */
    this.hoverColor = null;
    this.index = 0;
    this.data = this.readData();

    if (this.template) {
      const load = () => this.loadSlides();
      const triggers = this.reveal ? ['touchstart'] : ['pointerenter', 'focusin', 'touchstart'];
      for (const type of triggers) {
        this.addEventListener(type, load, { signal, once: true, passive: true });
      }
      // Touch screens have no hover, so the gallery loads its images near the viewport, ready to swipe.
      if (this.gallery && !MOUSE.matches && 'IntersectionObserver' in window) {
        this.observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) load();
          },
          { rootMargin: '200px 0px' }
        );
        this.observer.observe(this);
      }
    }

    if (this.gallery && this.track) {
      this.track.id ||= `CardTrack-${++uid}`;
      [this.prevButton, this.nextButton].forEach((button) => button?.setAttribute('aria-controls', this.track.id));
      this.prevButton?.addEventListener('click', () => this.go(this.index - 1), { signal });
      this.nextButton?.addEventListener('click', () => this.go(this.index + 1), { signal });
      this.track.addEventListener('scroll', () => this.onScroll(), { signal, passive: true });
      this.updateGallery();
    }

    for (const group of this.swatchGroups) {
      group.addEventListener('click', (event) => this.onSwatchClick(event), { signal });
      group.addEventListener('pointerover', (event) => this.onSwatchHover(event), { signal, passive: true });
      group.addEventListener('pointerleave', () => this.showColor(this.hoverColor ?? this.color), { signal, passive: true });
    }

    const rows = this.swatchGroups.filter((group) => !group.classList.contains('card__swatches--corner'));
    if (rows.length && 'ResizeObserver' in window) {
      const fit = () => rows.forEach((row) => this.fitSwatches(/** @type {HTMLElement} */ (row)));
      this.swatchObserver = new ResizeObserver(fit);
      rows.forEach((row) => this.swatchObserver?.observe(row));
      MOUSE.addEventListener('change', fit, { signal });
    }

    // Leaving the card ends a hover preview: the image and the sizes return to the selected color.
    if (this.swatchGroups.length) {
      this.addEventListener('pointerleave', () => this.endPreview(), { signal, passive: true });
    }

    // The touch button opens the sizes.
    if (this.sizesToggle && this.sizeForm) {
      // getAttribute: on a form, .id returns the controls named "id" (the size buttons).
      if (!this.sizeForm.getAttribute('id')) this.sizeForm.setAttribute('id', `CardSizes-${++uid}`);
      this.sizesToggle.setAttribute('aria-controls', this.sizeForm.getAttribute('id') || '');
      this.sizesToggle.hidden = false;
      this.sizesToggle.addEventListener('click', () => this.toggleSizes(), { signal });
    }

    this.sizeForm?.addEventListener('submit', (event) => this.onSizeSubmit(event), { signal });

    // Sizes on the image (Simple size bar, Hover reveal bar) and Hover reveal details shown over
    // the image: their heights stack the details above the bar (--card-bar) and lift a sale badge
    // at the bottom of the image above both while they show (--card-lift).
    const bar = this.sizeForm?.matches('.card__size-bar, .card__reveal-bar') ? this.sizeForm : null;
    const info = this.reveal ? this.card?.querySelector('.card__info') ?? null : null;
    if ((bar || info) && 'ResizeObserver' in window) {
      const measure = () => this.measureLift(bar, info);
      this.liftObserver = new ResizeObserver(measure);
      for (const element of [bar, info]) if (element) this.liftObserver.observe(element);
      MOUSE.addEventListener('change', measure, { signal });
    }
    if (info instanceof HTMLElement && this.card?.classList.contains('card--reveal-below')) {
      const place = () => this.placePanel(info, bar);
      this.addEventListener('pointerenter', place, { signal });
      this.addEventListener('focusin', place, { signal });
    }
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.observer?.disconnect();
    this.liftObserver?.disconnect();
    this.swatchObserver?.disconnect();
  }

  /**
   * One-line swatch rows: shows every swatch, then hides them from the end until the row fits,
   * and writes the number left out (including colors past the maximum) into the +N count.
   * Rows that wrap, or that are not shown, keep every swatch.
   * @param {HTMLElement} row
   */
  fitSwatches(row) {
    const swatches = /** @type {HTMLElement[]} */ ([...row.querySelectorAll('.card__swatch')]);
    const more = /** @type {HTMLElement|null} */ (row.querySelector('[data-card-swatch-more]'));
    const total = Number(row.dataset.total) || swatches.length;
    let shown = swatches.length;
    const count = () => {
      const extra = total - shown;
      if (!more) return;
      more.hidden = extra < 1;
      const number = more.querySelector('[data-count]');
      const label = more.querySelector('[data-label]');
      if (number) number.textContent = `+${extra}`;
      if (label) label.textContent = t('card_more_colors', { count: extra });
    };
    swatches.forEach((swatch) => {
      swatch.hidden = false;
    });
    count();
    if (!row.offsetParent || getComputedStyle(row).flexWrap !== 'nowrap') return;
    while (shown > 1 && row.scrollWidth > row.clientWidth) {
      shown -= 1;
      swatches[shown].hidden = true;
      count();
    }
  }

  /**
   * Writes the bar and lift heights. A bar that is hidden (touch screens, closed) keeps its last
   * height; details count only where they are over the image (with a mouse: On image, or a
   * Below image panel moved onto the image). Starts from the full details each time, so a wider
   * card gets back what fitDetails left out.
   * @param {HTMLElement|null} bar
   * @param {Element|null} info
   */
  measureLift(bar, info) {
    if (!this.card) return;
    const barHeight = bar ? bar.offsetHeight : 0;
    if (bar && barHeight === 0) return;
    this.card.classList.remove('card--fit-swatches', 'card--fit-price');
    const onImage = info instanceof HTMLElement && MOUSE.matches && this.card.matches('.card--reveal-over, .card--panel-up');
    const infoHeight = onImage ? this.fitDetails(info, barHeight) : 0;
    this.card.style.setProperty('--card-bar', `${barHeight}px`);
    this.card.style.setProperty('--card-lift', `${barHeight + infoHeight}px`);
  }

  /**
   * Below image: the panel hangs under the card unless the section, or a box between them that
   * clips (a carousel track, a scroll box), ends before the panel would; then it shows on the
   * image, above the size bar.
   * @param {HTMLElement} info
   * @param {HTMLElement|null} bar
   */
  placePanel(info, bar) {
    if (!this.card || !MOUSE.matches) return;
    this.card.classList.remove('card--panel-up', 'card--fit-swatches', 'card--fit-price');
    let limit = Infinity;
    for (let element = this.parentElement; element; element = element.parentElement) {
      const section = element.classList.contains('shopify-section');
      if (section || getComputedStyle(element).overflowY !== 'visible') {
        limit = Math.min(limit, element.getBoundingClientRect().bottom);
      }
      if (section) break;
    }
    const room = this.card.getBoundingClientRect().bottom + info.offsetHeight <= limit;
    this.card.classList.toggle('card--panel-up', !room);
    this.measureLift(bar, info);
  }

  /**
   * Keeps the details over the image and the size bar within 45% of the image height. When they
   * do not fit, the swatches are left out first, then the compare-at price (also when the price
   * line is too wide).
   * @param {HTMLElement} info
   * @param {number} barHeight
   * @returns {number} The height of the details as shown
   */
  fitDetails(info, barHeight) {
    const card = /** @type {HTMLElement} */ (this.card);
    const media = card.querySelector('.card__media');
    if (!(media instanceof HTMLElement)) return info.offsetHeight;
    const room = media.offsetHeight * 0.45 - barHeight;
    if (info.offsetHeight > room && info.querySelector('.card__swatches')) card.classList.add('card--fit-swatches');
    const price = info.querySelector('.card__price .price');
    const priceTooWide = price instanceof HTMLElement && price.scrollWidth > price.clientWidth;
    if ((info.offsetHeight > room || priceTooWide) && info.querySelector('.price__compare')) {
      card.classList.add('card--fit-price');
    }
    return info.offsetHeight;
  }

  /** @returns {{ color: number|null, size: number|null, variants: VariantRow[] }|null} */
  readData() {
    const script = this.querySelector('script[data-card-data]');
    if (!script) return null;
    try {
      return JSON.parse(script.textContent || '');
    } catch {
      return null;
    }
  }

  /** All slides in the track, in product order. @returns {HTMLElement[]} */
  get slides() {
    return this.track ? [...this.track.querySelectorAll('.card__slide')] : [];
  }

  /** Slides not filtered out by the shown color. */
  get visibleSlides() {
    return this.slides.filter((slide) => !slide.hidden);
  }

  /** Moves the waiting images from the template into the track (once). */
  loadSlides() {
    if (!this.template || !this.track) return;
    this.track.append(this.template.content.cloneNode(true));
    this.template.remove();
    this.template = null;
    this.observer?.disconnect();
    if (this.variantUrl) this.setLinks(this.variantUrl);
    this.updateGallery();
  }

  /* ---------- Gallery ---------- */

  /** @param {number} index */
  go(index) {
    this.loadSlides();
    const slides = this.visibleSlides;
    if (!this.track || !slides.length) return;
    const target = Math.max(0, Math.min(index, slides.length - 1));
    // Fetch the image now rather than when it scrolls in.
    slides.slice(target, target + 2).forEach((slide) => slide.querySelector('img')?.setAttribute('loading', 'eager'));
    const direction = getComputedStyle(this.track).direction === 'rtl' ? -1 : 1;
    this.track.scrollTo({
      left: direction * target * this.track.clientWidth,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
    this.index = target;
    this.updateGallery();
  }

  onScroll() {
    if (this.scrollFrame) return;
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      if (!this.track) return;
      const index = Math.round(Math.abs(this.track.scrollLeft) / Math.max(this.track.clientWidth, 1));
      if (index !== this.index) {
        this.index = index;
        this.updateGallery();
      }
    });
  }

  /** Syncs arrows and dots with the current image and the number of images shown. */
  updateGallery() {
    if (!this.gallery) return;
    // Until the template is inserted, its slides still count.
    const pending = this.template ? this.template.content.querySelectorAll('.card__slide').length : 0;
    const count = this.visibleSlides.length + pending;
    this.toggleAttribute('data-single', count < 2);
    if (this.prevButton) this.prevButton.disabled = this.index <= 0;
    if (this.nextButton) this.nextButton.disabled = this.index >= count - 1;
    if (this.dots) {
      if (this.dots.children.length !== count) {
        this.dots.replaceChildren(
          ...Array.from({ length: count }, () => Object.assign(document.createElement('span'), { className: 'card__dot' }))
        );
      }
      [...this.dots.children].forEach((dot, i) => dot.classList.toggle('is-active', i === this.index));
    }
  }

  /* ---------- Colors ---------- */

  /** @param {Event} event */
  onSwatchClick(event) {
    const button = /** @type {HTMLElement} */ (event.target).closest('[data-color]');
    if (!(button instanceof HTMLButtonElement)) return;
    const color = button.dataset.color || '';
    const same = this.color === color;
    this.color = same ? null : color;
    // A card can hold two copies of its swatches (one per screen type): both show the choice.
    this.querySelectorAll('[data-card-swatches] [data-color]').forEach((swatch) => {
      swatch.setAttribute('aria-pressed', String(!same && /** @type {HTMLElement} */ (swatch).dataset.color === color));
    });
    this.hoverColor = null;
    this.showColor(this.color);
    const variant = this.color ? this.variantFor(this.color) : null;
    this.setLinks(variant ? `${this.productUrl}?variant=${variant[0]}` : this.productUrl);
    this.updateSizes();
  }

  /** Previews a color while the mouse is over its swatch. @param {PointerEvent} event */
  onSwatchHover(event) {
    if (event.pointerType !== 'mouse') return;
    const button = /** @type {HTMLElement} */ (event.target).closest('[data-color]');
    if (!(button instanceof HTMLElement)) return;
    const color = button.dataset.color || null;
    this.showColor(color);
    if (color !== this.hoverColor) {
      this.hoverColor = color;
      this.updateSizes();
    }
  }

  /** The mouse left the card: back to the selected color. */
  endPreview() {
    if (this.hoverColor === null) return;
    this.hoverColor = null;
    this.showColor(this.color);
    this.updateSizes();
  }

  /**
   * First available variant with this color, else the first with it.
   * @param {string} color
   * @returns {VariantRow|null}
   */
  variantFor(color) {
    const { variants = [], color: index = null } = this.data || {};
    if (index === null) return null;
    const matches = variants.filter((variant) => variant[2][index] === color);
    return matches.find((variant) => variant[1]) || matches[0] || null;
  }

  /**
   * The slides that belong to a color: from its variants' featured image up to the
   * next color's first image. Null when the color has no image of its own.
   * @param {string} color
   */
  slidesFor(color) {
    const { variants = [], color: index = null } = this.data || {};
    if (index === null) return null;
    const starts = new Map();
    for (const [, , options, position] of variants) {
      if (position > 0 && !starts.has(options[index])) starts.set(options[index], position);
    }
    const start = starts.get(color);
    if (!start) return null;
    const end = Math.min(...[...starts.values()].filter((position) => position > start), Infinity);
    const slides = this.slides.filter((slide) => {
      const position = Number(slide.dataset.position);
      return position >= start && position < end;
    });
    return slides.length ? slides : null;
  }

  /** Shows a color's images, or every image when `color` is null. @param {string|null} color */
  showColor(color) {
    if (!this.track || color === this.shownColor) return;
    if (color) this.loadSlides();
    const group = color ? this.slidesFor(color) : null;
    // A color without its own images leaves the image as it is.
    if (color && !group) return;
    this.shownColor = color;
    const shown = group ? (this.gallery ? group : group.slice(0, 1)) : this.slides;
    this.slides.forEach((slide) => {
      slide.hidden = !shown.includes(slide);
    });
    shown.slice(0, 1).forEach((slide) => slide.querySelector('img')?.setAttribute('loading', 'eager'));
    this.classList.toggle('is-color-shown', Boolean(group));
    this.track.scrollTo({ left: 0, behavior: 'auto' });
    this.index = 0;
    this.updateGallery();
  }

  /* ---------- Sizes ---------- */

  /** Touch screens: the button shows or hides the sizes. */
  toggleSizes() {
    if (!this.sizesToggle || !this.card) return;
    const open = this.sizesToggle.getAttribute('aria-expanded') !== 'true';
    this.sizesToggle.setAttribute('aria-expanded', String(open));
    this.card.classList.toggle('is-sizes-open', open);
  }

  /** @param {string} url */
  setLinks(url) {
    this.variantUrl = url;
    if (this.link) this.link.href = url;
    this.slides.forEach((slide) => slide.setAttribute('href', url));
    this.querySelectorAll('[data-product-url]').forEach((button) => {
      /** @type {HTMLElement} */ (button).dataset.productUrl = url;
    });
  }

  /** Points each size button at the variant for the hovered, else the selected, else the first available color. */
  updateSizes() {
    if (!this.sizeForm || !this.data || this.data.size === null) return;
    const { variants, size: sizeIndex, color: colorIndex } = this.data;
    const color = this.hoverColor ?? this.color ?? (colorIndex !== null ? this.initialColor() : null);
    this.sizeForm.querySelectorAll('button[data-size]').forEach((element) => {
      const button = /** @type {HTMLButtonElement} */ (element);
      const size = button.dataset.size;
      const matches = variants.filter(
        (variant) => variant[2][sizeIndex] === size && (color === null || colorIndex === null || variant[2][colorIndex] === color)
      );
      const variant = matches.find((row) => row[1]) || matches[0];
      button.value = variant ? String(variant[0]) : '';
      button.disabled = !variant || !variant[1];
      button.setAttribute('aria-label', t(button.disabled ? 'card_size_sold_out' : 'card_add_size', { size: size || '' }));
    });
  }

  /** The color the server rendered the sizes for (first available variant). */
  initialColor() {
    const { variants = [], color } = this.data || {};
    if (color === null || color === undefined) return null;
    const variant = variants.find((row) => row[1]) || variants[0];
    return variant ? variant[2][color] : null;
  }

  /**
   * Adds the clicked size. While the request runs that button shows a loading state and the
   * other sizes wait; nothing else on the card changes. "Open cart drawer" fires `theme:cart-add` (the drawer opens itself);
   * "Update cart count only" fires just `theme:cart-updated`, which updates the header count.
   * @param {SubmitEvent} event
   */
  async onSizeSubmit(event) {
    // Stop here so a surrounding form handler (collection filtering) never sees this submit.
    event.preventDefault();
    event.stopPropagation();
    const button = event.submitter;
    const form = this.sizeForm;
    if (!(button instanceof HTMLButtonElement) || !form || button.disabled || !button.value || this.adding) return;

    // Blocks the button without the sold-out look (sold-out sizes are the :disabled ones).
    this.adding = true;
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    form.classList.add('is-adding');
    const error = /** @type {HTMLElement|null} */ (form.querySelector('[data-card-size-error]'));
    if (error) error.hidden = true;

    const body = new FormData();
    body.append('id', button.value);
    body.append('quantity', '1');
    const sectionIds = [...(config.cartSections || [])];
    if (sectionIds.length) {
      body.append('sections', sectionIds.join(','));
      body.append('sections_url', window.location.pathname);
    }

    try {
      const item = await postJSON(`${config.routes.cartAdd}.js`, body);
      const cart = await fetch(`${config.routes.cart}.js`).then((response) => response.json());
      if (form.dataset.afterAdd === 'count') {
        // The drawer stays closed; it refreshes its contents for the next time it opens.
        document.dispatchEvent(new CustomEvent('theme:cart-refresh'));
      } else {
        document.dispatchEvent(
          new CustomEvent('theme:cart-add', { cancelable: true, detail: { item, sections: item.sections, source: this, opener: button } })
        );
      }
      document.dispatchEvent(
        new CustomEvent('theme:cart-updated', { detail: { cart, itemCount: cart.item_count, sections: item.sections, source: this } })
      );
      announce(t('added_to_cart'));
    } catch (failure) {
      const message = /** @type {Error} */ (failure).message || t('error_generic');
      if (error) {
        error.textContent = message;
        error.hidden = false;
      }
      announce(message);
    } finally {
      this.adding = false;
      button.removeAttribute('aria-disabled');
      button.removeAttribute('aria-busy');
      form.classList.remove('is-adding');
    }
  }
}

if (!customElements.get('shop-card')) customElements.define('shop-card', ShopCard);
