/**
 * Motion for the whole theme (Theme settings > Art direction > Motion), in plain JavaScript with
 * IntersectionObserver and requestAnimationFrame. snippets/motion-scripts.liquid loads it, once, in
 * every layout, and sets html[data-motion-style] first: "reveal" or "zoom". Motion None loads
 * nothing. The animations themselves are CSS (assets/base.css, assets/section-header.css); this
 * file only says when they start.
 *
 * Smooth reveal (reveal):
 * - Labels, headings, text and buttons fade up as they come into view, in page order, 0.12s apart.
 *   They wait hidden only while html has .motion-reveal, which the inline script in
 *   motion-scripts.liquid adds and takes away again if this file has not started within 3 seconds,
 *   so the page never stays hidden.
 * - Dropdown and mega menu links and images get their place in line, so they fade in one by one
 *   after the menu unfolds.
 * - Drawers and popups slide or fade out before they close (they open by CSS).
 *
 * Image scroll zoom (zoom): images zoom from 1 to 1.15 as the page scrolls down and back as it
 * scrolls up, inside their frames; only images on screen are updated, once per animation frame.
 *
 * Both run on content added later (theme editor sections, filtering, Load more). Prices, forms with
 * their errors and Add to cart, slideshows and galleries are never touched; product cards only zoom
 * their images. Visitors who prefer reduced motion get none of it.
 */
const root = document.documentElement;
const style = root.dataset.motionStyle;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Where page motion applies: the page content and the footer, never the header or drawers. */
const SCOPE = ':is(#main-content, .shopify-section-group-footer-group)';
/** Left alone: their own motion, prices, forms and anything that must never wait. Keep in step with
 * the hidden state in assets/base.css (Motion). */
const SKIP = [
  'shop-card',
  '.card',
  '.mini-card',
  'slide-show',
  'slide-rail',
  'hover-banner',
  '.marquee',
  '.carousel-track',
  'media-viewer',
  '.gallery',
  'form',
  'buy-form',
  '.sticky-buy',
  'button[type="submit"]',
  'button[form]',
  '.price',
  '.gift-card__balance',
  'dialog',
  'details',
  '[role="alert"]',
  '[aria-live]',
].join(',');
/** What fades up under Smooth reveal. Keep in step with assets/base.css (Motion). */
const TEXT = 'h1, h2, h3, h4, h5, h6, p, blockquote, .label, .eyebrow, .button, .button-link, .rte > ul, .rte > ol';
/** What zooms under Image scroll zoom: images in their frames, product card images included. */
const IMAGE = ':is(.media, .hero__media) img';
/** Left alone by Image scroll zoom: images with their own motion or zoom, and forms. */
const ZOOM_SKIP = 'slide-show, hover-banner, .marquee, media-viewer, .gallery, form, buy-form, dialog';
const STAGGER = 0.12;
const MAX_STEPS = 8;
const ZOOM = 0.15;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DIALOG_DURATION = 400;

/** Elements of `selector` in `node` and `node` itself. @param {Element} node @param {string} selector */
function within(node, selector) {
  const found = [...node.querySelectorAll(selector)];
  if (node.matches(selector)) found.unshift(node);
  return found;
}

/** Smooth reveal of page text: label, heading, text and button fade up in order. */
class TextReveal {
  constructor() {
    /** @type {Set<Element>} */
    this.watched = new Set();
    this.observer = new IntersectionObserver((entries) => this.onIntersect(entries), { threshold: [0, 0.15] });
  }

  /** @param {Element} node */
  add(node) {
    within(node, `${SCOPE} :is(${TEXT})`).forEach((element) => {
      if (this.watched.has(element) || element.hasAttribute('data-revealed')) return;
      // The same rule as the hidden state in base.css: outside skipped parts, and not inside other
      // text that fades as a whole.
      if (element.closest(SKIP) || element.parentElement?.closest(TEXT)) return;
      this.watched.add(element);
      this.observer.observe(element);
    });
  }

  /** @param {IntersectionObserverEntry[]} entries */
  onIntersect(entries) {
    const height = window.innerHeight;
    const show = [];
    for (const entry of entries) {
      const box = entry.boundingClientRect;
      if (!box.width && !box.height) {
        // Not laid out (a closed tab, a size-only block): it fades in once it shows.
      } else if (box.bottom <= 0) {
        // Already scrolled past (a page opened partway down): shown at once, not animated.
        this.done(entry.target, 'done');
      } else if (entry.isIntersecting && (entry.intersectionRatio >= 0.15 || box.height > height / 2)) {
        show.push(entry.target);
      }
    }
    // One batch fades in page order: label, heading, text, button.
    show.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    show.forEach((element, index) => {
      /** @type {HTMLElement} */ (element).style.setProperty('--reveal-delay', `${Math.min(index, MAX_STEPS) * STAGGER}s`);
      element.addEventListener('animationend', () => this.settle(element), { once: true });
      element.addEventListener('animationcancel', () => this.settle(element), { once: true });
      this.done(element, 'in');
    });
  }

  /** @param {Element} element @param {'in' | 'done'} state */
  done(element, state) {
    element.setAttribute('data-revealed', state);
    this.observer.unobserve(element);
    this.watched.delete(element);
  }

  /** After its fade, the element is plain again: no delay left over for later changes. @param {Element} element */
  settle(element) {
    element.setAttribute('data-revealed', 'done');
    /** @type {HTMLElement} */ (element).style.removeProperty('--reveal-delay');
  }

  /** Lets go of elements that left the page. */
  prune() {
    this.watched.forEach((element) => {
      if (element.isConnected) return;
      this.observer.unobserve(element);
      this.watched.delete(element);
    });
  }

  /** Shows everything still waiting (reduced motion was turned on). */
  stop() {
    this.watched.forEach((element) => this.done(element, 'done'));
  }
}

/** Image scroll zoom: on-screen images scale with their frame's place in the viewport. */
class ScrollZoom {
  constructor() {
    /** @type {Set<HTMLElement>} */
    this.watched = new Set();
    /** @type {Set<HTMLElement>} */
    this.visible = new Set();
    this.frame = 0;
    this.abort = new AbortController();
    this.observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const image = /** @type {HTMLElement} */ (entry.target);
        if (entry.isIntersecting) this.visible.add(image);
        else {
          this.visible.delete(image);
          this.update(image);
        }
      });
      this.request();
    });
    const { signal } = this.abort;
    window.addEventListener('scroll', () => this.request(), { passive: true, signal });
    window.addEventListener('resize', () => this.request(), { passive: true, signal });
  }

  /** @param {Element} node */
  add(node) {
    within(node, `${SCOPE} :is(${IMAGE})`).forEach((element) => {
      const image = /** @type {HTMLElement} */ (element);
      if (this.watched.has(image) || image.closest(ZOOM_SKIP)) return;
      this.watched.add(image);
      this.observer.observe(image);
    });
  }

  request() {
    if (this.frame) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      this.visible.forEach((image) => this.update(image));
    });
  }

  /** 1 when the frame's top enters at the bottom of the screen, 1.15 when its bottom leaves at the top. @param {HTMLElement} image */
  update(image) {
    const frame = image.closest('.media, .hero__media') ?? image;
    const box = frame.getBoundingClientRect();
    const height = window.innerHeight;
    const progress = Math.min(1, Math.max(0, (height - box.top) / (height + box.height)));
    image.style.transform = `scale(${(1 + ZOOM * progress).toFixed(4)})`;
  }

  prune() {
    this.watched.forEach((image) => {
      if (image.isConnected) return;
      this.observer.unobserve(image);
      this.watched.delete(image);
      this.visible.delete(image);
    });
  }

  stop() {
    this.abort.abort();
    this.observer.disconnect();
    window.cancelAnimationFrame(this.frame);
    this.watched.forEach((image) => image.style.removeProperty('transform'));
    this.watched.clear();
    this.visible.clear();
  }
}

/** Smooth reveal of menus and dialogs. */
class Overlays {
  constructor() {
    /** @type {WeakSet<HTMLDialogElement>} */
    this.dialogs = new WeakSet();
  }

  /** @param {Element} node */
  add(node) {
    within(node, '.dropdown__panel, .mega__panel').forEach((panel) => this.indexMenu(panel));
    within(node, 'dialog.drawer, dialog.modal').forEach((dialog) => this.watchDialog(/** @type {HTMLDialogElement} */ (dialog)));
  }

  /** Gives each link and image its place in line, so they fade in one by one, all within 0.5s. @param {Element} panel */
  indexMenu(panel) {
    const items = [...panel.querySelectorAll('a, .media')].filter((item) => !item.parentElement?.closest('a'));
    const step = Math.min(0.05, 0.5 / Math.max(items.length, 1));
    items.forEach((item, index) => {
      item.setAttribute('data-menu-item', '');
      /** @type {HTMLElement} */ (item).style.setProperty('--menu-delay', `${(index * step).toFixed(3)}s`);
    });
  }

  /** Drawers and popups slide or fade out before they close, however they are closed. @param {HTMLDialogElement} dialog */
  watchDialog(dialog) {
    if (this.dialogs.has(dialog)) return;
    this.dialogs.add(dialog);
    const close = HTMLDialogElement.prototype.close;
    /** @param {string} [value] */
    dialog.close = (value) => {
      if (!dialog.open || dialog.hasAttribute('data-closing')) return;
      if (reducedMotion.matches) {
        close.call(dialog, value);
        return;
      }
      dialog.setAttribute('data-closing', '');
      const options = { duration: DIALOG_DURATION, easing: EASE, fill: /** @type {FillMode} */ ('forwards') };
      const animations = [dialog.animate(this.exit(dialog), options)];
      try {
        animations.push(dialog.animate([{ opacity: 1 }, { opacity: 0 }], { ...options, pseudoElement: '::backdrop' }));
      } catch {
        // Browsers that cannot animate the backdrop simply drop it at the end.
      }
      animations[0].finished
        .catch(() => undefined)
        .then(() => {
          dialog.removeAttribute('data-closing');
          close.call(dialog, value);
          animations.forEach((animation) => animation.cancel());
        });
    };
    // Escape: the same animated close instead of the instant one.
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      dialog.close();
    });
  }

  /** @param {HTMLDialogElement} dialog @returns {Keyframe[]} */
  exit(dialog) {
    if (!dialog.classList.contains('drawer')) {
      return [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(1rem)' }];
    }
    const rtl = getComputedStyle(dialog).direction === 'rtl';
    const start = dialog.classList.contains('drawer--start') !== rtl;
    return [{ transform: 'none' }, { transform: `translateX(${start ? -100 : 100}%)` }];
  }
}

/** Starts the chosen motion and follows content added later and the reduced motion preference. */
function start() {
  /** @type {Array<TextReveal | ScrollZoom | Overlays>} */
  let parts = [];

  const run = () => {
    if (style === 'reveal') {
      parts.push(new Overlays());
      // Text waits hidden only while the inline script's class is there (it is not, if this file
      // came too late or the visitor prefers reduced motion).
      if (root.classList.contains('motion-reveal')) parts.push(new TextReveal());
    } else if (style === 'zoom') {
      parts.push(new ScrollZoom());
    }
    parts.forEach((part) => part.add(document.body));
  };

  const stop = () => {
    // Nothing waits hidden any more, also content added later, for the rest of the visit.
    root.classList.remove('motion-reveal');
    parts.forEach((part) => {
      if (part instanceof TextReveal || part instanceof ScrollZoom) part.stop();
    });
    parts = parts.filter((part) => part instanceof Overlays);
  };

  if (!reducedMotion.matches) run();
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stop();
    else if (style === 'zoom' && !parts.length) run();
  });

  // New content (theme editor sections, filtering, Load more, recommendations): set it up, and let
  // go of what left the page.
  /** @type {Set<Element>} */
  const added = new Set();
  let frame = 0;
  new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach((node) => node instanceof Element && added.add(node)));
    if (frame || !added.size) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      parts.forEach((part) => {
        if (!(part instanceof Overlays)) part.prune();
        added.forEach((node) => node.isConnected && part.add(node));
      });
      added.clear();
    });
  }).observe(document.body, { childList: true, subtree: true });
}

root.dataset.motionReady = '';
start();
