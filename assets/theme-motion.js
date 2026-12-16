/**
 * Motion for the whole theme, built on GSAP with its ScrollTrigger and SplitText plugins
 * (assets/gsap.js, assets/gsap-scroll-trigger.js, assets/gsap-split-text.js, loaded deferred in
 * layout/theme.liquid just before this file). All theme animation lives here.
 *
 * What moves, marked with data-motion (set in the markup, or added here so sections added later in
 * the theme editor work the same way):
 * - heading: words rise out of a mask as the block scrolls into view
 * - text: labels, paragraphs, buttons and links fade up, a label before its heading and the rest
 *   just after the heading starts
 * - image: the image inside its frame scales from 1.1 to 1 with the scroll (the frame clips it, so
 *   nothing around it moves)
 * - card: cards rise in batches, their images fading in; their text and prices never hide
 * - none: this element and everything in it is left alone
 * Dropdowns and mega menus fade and slide down when they open (header.js opens them); drawers and
 * popups slide or fade in and out, then their content fades up.
 *
 * Rules: everything runs once (image zoom follows the scroll instead); content already on screen
 * when it is found is left alone, so the first view never blinks; prices, forms (with their errors
 * and Add to cart) and the cart drawer's content are never delayed or hidden. Without GSAP the
 * page shows everything at once (and the CSS fallbacks for menus and drawers stay), and visitors
 * who prefer reduced motion get none of it.
 */
const { gsap, ScrollTrigger, SplitText } = /** @type {any} */ (window);

/** 85% down the screen, or the furthest the page can scroll for content near its end. */
const START = 'clamp(top 85%)';
const EASE = 'power3.out';
/** Left alone: their own motion, prices, forms, dialogs, the header and the announcement bar. */
const SKIP = [
  '[data-motion="none"]',
  '.shopify-section-group-header-group',
  'shop-card',
  '.card',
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
  'dialog',
  'details:not([open])',
].join(',');
const HEADING = ':is(h1, h2, h3, h4, h5, h6)';
const TEXT = ':is(p, blockquote, .button, .button-link, .rte > ul, .rte > ol)';
const IMAGE = '.media > img, .media > picture > img';
const CARD = 'shop-card, .article-card, .testimonial-card, .mini-card';

class ThemeMotion {
  /** @param {any} context The matchMedia context: what it records is reverted with it. */
  constructor(context) {
    this.context = context;
    this.abort = new AbortController();
    /** @type {Set<any>} */
    this.splits = new Set();
    /** @type {Map<HTMLElement, any>} */
    this.menuTweens = new Map();
    /** @type {WeakMap<HTMLDialogElement, any>} */
    this.dialogTweens = new WeakMap();
    /** @type {Set<HTMLDialogElement>} */
    this.dialogs = new Set();
    const { signal } = this.abort;
    document.documentElement.classList.add('has-motion');

    this.run(() => this.scan(document));
    this.watchDialogs(document);

    // New content (theme editor sections, filtering, more products, recommendations): set it up and
    // drop what left the page, so nothing animates twice or keeps a stale trigger.
    let pending = 0;
    this.observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') {
          this.onAttribute(/** @type {HTMLElement} */ (record.target), record.attributeName);
        }
      }
      if (!records.some((record) => record.type === 'childList')) return;
      window.clearTimeout(pending);
      pending = window.setTimeout(() => {
        this.cleanUp();
        this.run(() => this.scan(document));
        this.watchDialogs(document);
        this.refresh();
      }, 100);
    });
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'open'],
    });

    // Images that load later change heights: measure the triggers again.
    document.addEventListener('load', (event) => {
      if (event.target instanceof HTMLImageElement) this.refresh();
    }, { capture: true, signal });
    document.addEventListener('shopify:section:unload', () => window.setTimeout(() => this.cleanUp(), 0), { signal });
  }

  destroy() {
    this.abort.abort();
    this.observer.disconnect();
    this.splits.forEach((split) => split.revert());
    this.splits.clear();
    this.dialogs.forEach((dialog) => delete (/** @type {any} */ (dialog)).close);
    this.dialogs.clear();
    document.documentElement.classList.remove('has-motion');
    document.querySelectorAll('[data-motion-done]').forEach((element) => element.removeAttribute('data-motion-done'));
  }

  /** Runs `setup` now, inside the matchMedia context, so its tweens and triggers revert with it. @param {() => void} setup */
  run(setup) {
    this.context.add(setup);
  }

  refresh() {
    window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
  }

  /** Kills triggers and splits whose elements left the page. */
  cleanUp() {
    ScrollTrigger.getAll().forEach((/** @type {any} */ trigger) => {
      if (trigger.trigger && !trigger.trigger.isConnected) trigger.kill();
    });
    this.splits.forEach((split) => {
      if (!split.elements.some((/** @type {Element} */ element) => element.isConnected)) {
        split.revert();
        this.splits.delete(split);
      }
    });
  }

  /* ---------- Scroll reveals ---------- */

  /** @param {ParentNode} root */
  scan(root) {
    this.tag(root, `.shopify-section ${CARD}`, 'card', '[data-motion="none"], .shopify-section-group-header-group');
    this.tag(root, `.shopify-section ${HEADING}`, 'heading');
    this.tag(root, `.shopify-section ${TEXT}`, 'text');
    root.querySelectorAll(`.shopify-section ${IMAGE}`).forEach((image) => {
      const frame = /** @type {HTMLElement} */ (image.closest('.media'));
      if (!frame.dataset.motion && !frame.closest(SKIP) && !frame.closest('[data-motion="card"]')) frame.dataset.motion = 'image';
    });

    const fresh = (/** @type {string} */ kind) =>
      /** @type {HTMLElement[]} */ ([...root.querySelectorAll(`[data-motion="${kind}"]:not([data-motion-done])`)]).filter(
        (element) => this.claim(element)
      );
    fresh('heading').forEach((heading) => this.revealGroup(heading));
    this.revealText(fresh('text'));
    fresh('image').forEach((frame) => this.zoom(frame));
    this.revealCards(fresh('card'));
  }

  /** Marks elements of one kind, skipping what has its own motion or must never wait.
   * @param {ParentNode} root @param {string} selector @param {string} kind @param {string} [skip] */
  tag(root, selector, kind, skip = SKIP) {
    root.querySelectorAll(selector).forEach((node) => {
      const element = /** @type {HTMLElement} */ (node);
      // Already marked, skipped, or inside something that moves as a whole (a card, a text block).
      if (element.dataset.motion || element.closest(skip)) return;
      if (element.parentElement?.closest('[data-motion="card"], [data-motion="text"], [data-motion="heading"]')) return;
      element.dataset.motion = kind;
    });
  }

  /** True when the element should animate: laid out, and not on screen yet. Either way it is handled once. @param {HTMLElement} element */
  claim(element) {
    const box = element.getBoundingClientRect();
    if (!box.height && !box.width) return false;
    element.dataset.motionDone = '';
    return box.top >= window.innerHeight;
  }

  /** A heading with its label before it and its text, buttons and links after it, in that order. @param {HTMLElement} heading */
  revealGroup(heading) {
    const group = heading.parentElement ?? heading;
    const texts = /** @type {HTMLElement[]} */ ([...group.querySelectorAll('[data-motion="text"]:not([data-motion-done])')]).filter(
      (text) => this.claim(text)
    );
    const labels = texts.filter((text) => text.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING);
    const rest = texts.filter((text) => !labels.includes(text));
    const trigger = () => ({ trigger: group, start: START, once: true });
    const headingDelay = labels.length ? 0.15 * labels.length : 0;

    if (labels.length) this.fadeUp(labels, 0, trigger());
    this.splits.add(
      SplitText.create(heading, {
        type: 'words',
        mask: 'words',
        autoSplit: true,
        onSplit: (/** @type {any} */ self) => {
          // A later re-split (fonts, resize) never plays the reveal again.
          if (heading.dataset.motionShown != null) return undefined;
          return gsap.from(self.words, {
            yPercent: 100,
            autoAlpha: 0,
            duration: 0.8,
            stagger: 0.05,
            ease: EASE,
            delay: headingDelay,
            scrollTrigger: trigger(),
            onComplete: () => (heading.dataset.motionShown = ''),
          });
        },
      })
    );
    if (rest.length) this.fadeUp(rest, headingDelay + 0.15, trigger());
  }

  /** Text that has no heading of its own, grouped by its parent. @param {HTMLElement[]} texts */
  revealText(texts) {
    /** @type {Map<Element, HTMLElement[]>} */
    const groups = new Map();
    texts.forEach((text) => {
      const parent = text.parentElement ?? text;
      groups.set(parent, [...(groups.get(parent) ?? []), text]);
    });
    groups.forEach((items, parent) => this.fadeUp(items, 0, { trigger: parent, start: START, once: true }));
  }

  /** @param {HTMLElement[]} targets @param {number} delay @param {object} scrollTrigger */
  fadeUp(targets, delay, scrollTrigger) {
    gsap.from(targets, { y: 20, autoAlpha: 0, duration: 0.6, stagger: 0.15, ease: EASE, delay, scrollTrigger });
  }

  /** The image scales from 1.1 to 1 as its frame scrolls up into view; the frame clips it. @param {HTMLElement} frame */
  zoom(frame) {
    const image = frame.querySelector('img');
    if (!image) return;
    gsap.fromTo(
      image,
      { scale: 1.1 },
      { scale: 1, ease: 'none', scrollTrigger: { trigger: frame, start: 'top bottom', end: 'top 35%', scrub: true } }
    );
  }

  /** Cards rise in batches as they arrive; only their images fade, so names and prices are never hidden. @param {HTMLElement[]} cards */
  revealCards(cards) {
    if (!cards.length) return;
    const images = (/** @type {Element[]} */ batch) => batch.map((card) => card.querySelector('.media')).filter(Boolean);
    gsap.set(cards, { y: 24 });
    gsap.set(images(cards), { autoAlpha: 0 });
    ScrollTrigger.batch(cards, {
      start: START,
      once: true,
      onEnter: (/** @type {Element[]} */ batch) => {
        gsap.to(batch, { y: 0, duration: 0.6, stagger: 0.1, ease: EASE });
        gsap.to(images(batch), { autoAlpha: 1, duration: 0.6, stagger: 0.1, ease: EASE });
      },
    });
  }

  /* ---------- Menus and dialogs ---------- */

  /** @param {HTMLElement} target @param {string | null} name */
  onAttribute(target, name) {
    if (name === 'aria-expanded' && target.matches('[data-dropdown] > [aria-controls]')) {
      const panel = document.getElementById(target.getAttribute('aria-controls') ?? '');
      if (panel) this.menu(panel, target.getAttribute('aria-expanded') === 'true');
    } else if (name === 'open' && target instanceof HTMLDialogElement && this.dialogs.has(target) && target.open) {
      this.dialogIn(target);
    }
  }

  /** Dropdowns and mega menus: fade and slide down with their links following, or fade out. The
   * open or close state comes from header.js; a new tween stops the one before.
   * @param {HTMLElement} panel @param {boolean} open */
  menu(panel, open) {
    this.menuTweens.get(panel)?.kill();
    const links = panel.querySelectorAll('a');
    let timeline;
    this.run(() => {
      timeline = gsap.timeline({ onComplete: () => gsap.set([panel, ...links], { clearProps: 'opacity,visibility,transform' }) });
      if (open) {
        timeline
          .fromTo(panel, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' })
          .from(links, { autoAlpha: 0, y: -6, duration: 0.25, stagger: 0.03, ease: 'power2.out' }, 0.08);
      } else {
        gsap.set(links, { clearProps: 'opacity,visibility,transform' });
        timeline.fromTo(panel, { autoAlpha: 1 }, { autoAlpha: 0, y: -10, duration: 0.2, ease: 'power2.in' });
      }
    });
    this.menuTweens.set(panel, timeline);
  }

  /** Drawers and popups animate out before they close, however they are closed. @param {ParentNode} root */
  watchDialogs(root) {
    root.querySelectorAll('dialog.drawer, dialog.modal').forEach((node) => {
      const dialog = /** @type {HTMLDialogElement} */ (node);
      if (this.dialogs.has(dialog)) return;
      this.dialogs.add(dialog);
      const close = HTMLDialogElement.prototype.close;
      /** @param {string} [value] */
      (/** @type {any} */ (dialog)).close = (value) => {
        if (!dialog.open || dialog.dataset.closing != null) return;
        this.dialogOut(dialog, () => close.call(dialog, value));
      };
      // Escape: the same animated close instead of the instant one.
      dialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        dialog.close();
      }, { signal: this.abort.signal });
      if (dialog.open) this.dialogIn(dialog);
    });
  }

  /** @param {HTMLDialogElement} dialog */
  dialogFrom(dialog) {
    if (!dialog.classList.contains('drawer')) return { autoAlpha: 0, y: 16 };
    const rtl = getComputedStyle(dialog).direction === 'rtl';
    const start = dialog.classList.contains('drawer--start') !== rtl;
    return { xPercent: start ? -100 : 100 };
  }

  /** @param {HTMLDialogElement} dialog */
  dialogIn(dialog) {
    this.dialogTweens.get(dialog)?.kill();
    delete dialog.dataset.closing;
    // The cart drawer's lines and prices, and anything with a form, show at once.
    const still = dialog.matches('.cart-panel') || dialog.querySelector('buy-form');
    const items = still ? [] : dialog.querySelectorAll('.nav-drawer__list > li, .dialog__body > :not(nav)');
    let timeline;
    this.run(() => {
      timeline = gsap.timeline({ onComplete: () => gsap.set([dialog, ...items], { clearProps: 'all' }) });
      timeline.fromTo(dialog, this.dialogFrom(dialog), { autoAlpha: 1, xPercent: 0, y: 0, duration: 0.4, ease: EASE });
      if (items.length) timeline.from(items, { autoAlpha: 0, y: 12, duration: 0.3, stagger: 0.04, ease: EASE }, 0.2);
    });
    this.dialogTweens.set(dialog, timeline);
  }

  /** @param {HTMLDialogElement} dialog @param {() => void} done */
  dialogOut(dialog, done) {
    this.dialogTweens.get(dialog)?.kill();
    dialog.dataset.closing = '';
    const finish = () => {
      delete dialog.dataset.closing;
      done();
      gsap.set(dialog, { clearProps: 'all' });
    };
    let timeline;
    this.run(() => {
      timeline = gsap.to(dialog, { ...this.dialogFrom(dialog), duration: 0.3, ease: 'power2.in', onComplete: finish });
    });
    this.dialogTweens.set(dialog, timeline);
  }
}

if (gsap && ScrollTrigger && SplitText) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const media = gsap.matchMedia();
  media.add('(prefers-reduced-motion: no-preference)', (context) => {
    const motion = new ThemeMotion(context);
    return () => motion.destroy();
  });
}
