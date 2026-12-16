/**
 * Motion for the whole theme (Theme settings > Art direction > Motion: GSAP scroll zoom), built on
 * GSAP with its ScrollTrigger and SplitText plugins. snippets/motion-scripts.liquid loads them,
 * deferred, just before this file, in every layout. All theme animation lives here.
 *
 * What moves, marked with data-motion (set in the markup, or added here so pages, sections added
 * later in the theme editor, filtered products and loaded products work the same way):
 * - heading: words rise out of a mask, one after another
 * - text: labels, paragraphs, buttons and links fade up, a label before its heading and the rest
 *   after the heading
 * - image: the frame reveals the image from bottom to top; the image then zooms in (1 to 1.15) as
 *   the page scrolls down and back out as it scrolls up, inside its frame, so nothing around moves
 * - video: fades in
 * - card: cards rise one after another, their images fading in; their text and prices never hide
 * - none: this element and everything in it is left alone
 * Slideshows: each new slide's image eases from 1.15 to 1, then its heading, text and button
 * appear. Dropdowns and mega menus unfold from top to bottom, then their links and images appear
 * one by one. Drawers and popups slide or fade in and out, then their content appears.
 *
 * The first screen animates on page load without blinking: motion-scripts.liquid holds it hidden
 * (.motion-pending, assets/base.css) until this file has set the starting states, and shows it
 * anyway after a short wait if this file never runs. Everything else plays once as it scrolls into
 * view. Prices, forms (with their errors and Add to cart), the cart drawer's content, the
 * announcement bar and the marquee are never touched. Visitors who prefer reduced motion get none
 * of it.
 */
const { gsap, ScrollTrigger, SplitText } = /** @type {any} */ (window);
const root = document.documentElement;

/** 85% down the screen, or the furthest the page can scroll for content near its end. */
const START = 'clamp(top 85%)';
const SCOPE = ':is(#main-content, .shopify-section-group-footer-group)';
/** Left alone: their own motion, prices, forms and anything that must never wait. */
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
  '.gift-card__balance',
  'dialog',
  'details:not([open])',
].join(',');
const HEADING = ':is(h1, h2, h3, h4, h5, h6)';
const TEXT = ':is(p, blockquote, .button, .button-link, .rte > ul, .rte > ol)';
const IMAGE = ':is(.media, .hero__media) > img, :is(.media, .hero__media) > picture > img';
const CARD = 'shop-card, .article-card, .testimonial-card, .mini-card';

class ThemeMotion {
  /** @param {any} context The matchMedia context: what it records is reverted with it. */
  constructor(context) {
    this.context = context;
    this.abort = new AbortController();
    /** @type {Set<any>} */
    this.splits = new Set();
    /** @type {WeakMap<Element, any>} */
    this.tweens = new WeakMap();
    /** @type {Set<HTMLDialogElement>} */
    this.dialogs = new Set();
    const { signal } = this.abort;
    root.classList.add('has-motion');

    // The first screen plays now, unless the page was already shown without motion (the wait in
    // motion-scripts.liquid ran out first): then what is on screen stays as it is.
    this.firstScreen = root.classList.contains('motion-pending');
    this.run(() => this.scan(document));
    this.firstScreen = false;
    root.classList.remove('motion-pending');
    this.watchDialogs(document);

    // New content (theme editor sections, filtering, Load more, recommendations): set it up and
    // drop what left the page, so nothing animates twice or keeps a stale trigger.
    let pending = 0;
    this.observer = new MutationObserver((records) => {
      let added = false;
      for (const record of records) {
        if (record.type === 'childList') added = true;
        else this.onAttribute(/** @type {HTMLElement} */ (record.target), record.attributeName, record.oldValue);
      }
      if (!added) return;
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
      attributeOldValue: true,
      attributeFilter: ['aria-expanded', 'open', 'class'],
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
    root.classList.remove('has-motion', 'motion-pending');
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

  /* ---------- Page content ---------- */

  /** @param {ParentNode} scope */
  scan(scope) {
    this.tag(scope, `${SCOPE} ${CARD}`, 'card', '[data-motion="none"], .shopify-section-group-header-group');
    this.tag(scope, `${SCOPE} ${HEADING}`, 'heading');
    this.tag(scope, `${SCOPE} ${TEXT}`, 'text');
    this.tag(scope, `${SCOPE} video`, 'video');
    scope.querySelectorAll(`${SCOPE} :is(${IMAGE})`).forEach((image) => {
      const frame = /** @type {HTMLElement} */ (image.parentElement?.closest('.media, .hero__media'));
      if (frame && !frame.dataset.motion && !frame.closest(SKIP) && !frame.closest('[data-motion="card"]')) frame.dataset.motion = 'image';
    });

    const fresh = (/** @type {string} */ kind) =>
      /** @type {HTMLElement[]} */ ([...scope.querySelectorAll(`[data-motion="${kind}"]:not([data-motion-done])`)]);
    fresh('heading').forEach((heading) => this.revealGroup(heading));
    fresh('text').forEach((text) => this.revealText(text));
    fresh('image').forEach((frame) => this.revealImage(frame));
    fresh('video').forEach((video) => this.play(video, { autoAlpha: 0, duration: 0.8, ease: 'power2.out' }));
    this.revealCards(fresh('card'));
    scope.querySelectorAll('slide-show:not([data-motion-done])').forEach((show) => this.firstSlide(/** @type {HTMLElement} */ (show)));
  }

  /** Marks elements of one kind, skipping what has its own motion or must never wait.
   * @param {ParentNode} scope @param {string} selector @param {string} kind @param {string} [skip] */
  tag(scope, selector, kind, skip = SKIP) {
    scope.querySelectorAll(selector).forEach((node) => {
      const element = /** @type {HTMLElement} */ (node);
      // Already marked, skipped, or inside something that moves as a whole (a card, a text block).
      if (element.dataset.motion || element.closest(skip)) return;
      if (element.parentElement?.closest('[data-motion="card"], [data-motion="text"], [data-motion="heading"]')) return;
      element.dataset.motion = kind;
    });
  }

  /**
   * How an element plays, decided once: 'now' (on the first screen at page load), 'scroll' (when it
   * scrolls into view), 'still' (already on screen and shown) or '' (not laid out yet: asked again
   * when content changes). @param {Element} element @returns {'' | 'now' | 'scroll' | 'still'}
   */
  claim(element) {
    const box = element.getBoundingClientRect();
    if (!box.height && !box.width) return '';
    /** @type {HTMLElement} */ (element).dataset.motionDone = '';
    if (box.top >= window.innerHeight || box.bottom <= 0) return 'scroll';
    return this.firstScreen ? 'now' : 'still';
  }

  /** Plays a from-tween now or when `trigger` scrolls into view. @param {Element | Element[]} targets @param {object} vars @param {Element} [trigger] @param {'now' | 'scroll'} [mode] */
  play(targets, vars, trigger, mode) {
    const element = Array.isArray(targets) ? targets[0] : targets;
    const how = mode ?? this.claim(element);
    if (how !== 'now' && how !== 'scroll') return undefined;
    return gsap.from(targets, {
      ...vars,
      scrollTrigger: how === 'scroll' ? { trigger: trigger ?? element, start: START, once: true } : undefined,
    });
  }

  /** A heading with its label before it and its text, buttons and links after it, in that order. @param {HTMLElement} heading */
  revealGroup(heading) {
    const mode = this.claim(heading);
    const group = heading.parentElement ?? heading;
    const texts = /** @type {HTMLElement[]} */ ([...group.querySelectorAll('[data-motion="text"]:not([data-motion-done])')]);
    texts.forEach((text) => this.claim(text));
    if (mode !== 'now' && mode !== 'scroll') return;
    const labels = texts.filter((text) => text.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING);
    const rest = texts.filter((text) => !labels.includes(text));
    const headingDelay = labels.length ? 0.15 : 0;
    const fade = { y: 20, autoAlpha: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out' };

    if (labels.length) this.play(labels, fade, group, mode);
    this.splits.add(
      SplitText.create(heading, {
        type: 'words',
        mask: 'words',
        autoSplit: true,
        onSplit: (/** @type {any} */ self) => {
          // A later re-split (fonts, resize) never plays the reveal again.
          if (heading.dataset.motionShown != null) return undefined;
          return this.play(
            self.words,
            {
              yPercent: 100,
              autoAlpha: 0,
              duration: 1,
              stagger: 0.06,
              ease: 'power4.out',
              delay: headingDelay,
              onComplete: () => (heading.dataset.motionShown = ''),
            },
            group,
            mode
          );
        },
      })
    );
    if (rest.length) this.play(rest, { ...fade, delay: headingDelay + 0.35 }, group, mode);
  }

  /** Text without a heading of its own. @param {HTMLElement} text */
  revealText(text) {
    this.play(text, { y: 20, autoAlpha: 0, duration: 0.8, ease: 'power3.out' });
  }

  /** The frame reveals its image from bottom to top; the image zooms with the scroll inside it. @param {HTMLElement} frame */
  revealImage(frame) {
    const image = frame.querySelector('img');
    if (!image) return;
    gsap.set(frame, { overflow: 'hidden' });
    const reveal = this.play(frame, { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut' });
    reveal?.eventCallback('onComplete', () => gsap.set(frame, { clearProps: 'clipPath' }));
    gsap.fromTo(
      image,
      { scale: 1 },
      {
        scale: 1.15,
        ease: 'none',
        scrollTrigger: { trigger: frame, start: 'clamp(top bottom)', end: 'bottom top', scrub: 1 },
      }
    );
  }

  /** Cards rise one after another; only their images fade, so names and prices are never hidden. @param {HTMLElement[]} cards */
  revealCards(cards) {
    const images = (/** @type {Element[]} */ batch) => batch.map((card) => card.querySelector('.media')).filter(Boolean);
    const rise = (/** @type {Element[]} */ batch) => {
      gsap.fromTo(batch, { y: 30 }, { y: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' });
      gsap.fromTo(images(batch), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, stagger: 0.1, ease: 'power3.out' });
    };
    const now = [];
    const later = [];
    cards.forEach((card) => {
      const mode = this.claim(card);
      if (mode === 'now') now.push(card);
      else if (mode === 'scroll') later.push(card);
    });
    if (now.length) rise(now);
    if (!later.length) return;
    gsap.set(later, { y: 30 });
    gsap.set(images(later), { autoAlpha: 0 });
    ScrollTrigger.batch(later, { start: START, once: true, onEnter: rise });
  }

  /* ---------- Slideshows ---------- */

  /** The slide showing when the slideshow is found plays on load or when it scrolls into view. @param {HTMLElement} show */
  firstSlide(show) {
    const mode = this.claim(show);
    const slide = show.querySelector('.slideshow__slide.is-active') ?? show.querySelector('.slideshow__slide');
    if (!slide || (mode !== 'now' && mode !== 'scroll')) return;
    if (mode === 'now') this.slide(slide);
    else {
      gsap.set(slide.querySelectorAll('.hero__content > *'), { autoAlpha: 0 });
      ScrollTrigger.create({ trigger: show, start: START, once: true, onEnter: () => this.slide(slide) });
    }
  }

  /** The slide's image eases from 1.15 to 1, then its heading, text and button appear. @param {Element} slide */
  slide(slide) {
    this.tweens.get(slide)?.kill();
    const image = slide.querySelector('.hero__media img');
    const copy = slide.querySelectorAll('.hero__content > *');
    let timeline;
    this.run(() => {
      timeline = gsap.timeline();
      if (image) timeline.fromTo(image, { scale: 1.15 }, { scale: 1, duration: 1.6, ease: 'power3.out' }, 0);
      if (copy.length) timeline.fromTo(copy, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, 0.35);
    });
    this.tweens.set(slide, timeline);
  }

  /* ---------- Menus and dialogs ---------- */

  /** @param {HTMLElement} target @param {string | null} name @param {string | null} old */
  onAttribute(target, name, old) {
    if (name === 'aria-expanded' && target.matches('[data-dropdown] > [aria-controls]')) {
      const panel = document.getElementById(target.getAttribute('aria-controls') ?? '');
      if (panel) this.menu(panel, target.getAttribute('aria-expanded') === 'true');
    } else if (name === 'open' && target instanceof HTMLDialogElement && this.dialogs.has(target) && target.open) {
      this.dialogIn(target);
    } else if (
      name === 'class' &&
      target.classList.contains('slideshow__slide') &&
      target.classList.contains('is-active') &&
      !/\bis-active\b/.test(old ?? '') &&
      target.closest('slide-show')?.hasAttribute('data-motion-done')
    ) {
      this.slide(target);
    }
  }

  /** Dropdowns and mega menus unfold from top to bottom, then their links and images appear one by
   * one; closing fades them out. The state comes from header.js; a new tween stops the one before.
   * @param {HTMLElement} panel @param {boolean} open */
  menu(panel, open) {
    this.tweens.get(panel)?.kill();
    const items = [...panel.querySelectorAll('a, .media')];
    const clear = () => gsap.set([panel, ...items], { clearProps: 'clipPath,opacity,visibility,transform' });
    let timeline;
    this.run(() => {
      timeline = gsap.timeline({ onComplete: clear });
      if (open) {
        // A mega panel's clip also draws the soft shade below it, so it ends past the panel.
        const height = panel.offsetHeight;
        const end = panel.classList.contains('mega__panel') ? -window.innerHeight * 2 : 0;
        timeline
          .fromTo(
            panel,
            { autoAlpha: 1, clipPath: `inset(0px 0px ${height}px 0px)` },
            { clipPath: `inset(0px 0px ${end}px 0px)`, duration: 0.5, ease: 'power3.inOut' }
          )
          .from(items, { autoAlpha: 0, y: 8, duration: 0.35, stagger: Math.min(0.04, 0.5 / items.length), ease: 'power3.out' }, 0.25);
      } else {
        gsap.set(items, { clearProps: 'opacity,visibility,transform' });
        timeline.fromTo(panel, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.25, ease: 'power2.in' });
      }
    });
    this.tweens.set(panel, timeline);
  }

  /** Drawers and popups animate out before they close, however they are closed. @param {ParentNode} scope */
  watchDialogs(scope) {
    scope.querySelectorAll('dialog.drawer, dialog.modal').forEach((node) => {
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
    this.tweens.get(dialog)?.kill();
    delete dialog.dataset.closing;
    // The cart drawer's lines and prices, and anything with a form to buy, show at once.
    const still = dialog.matches('.cart-panel') || dialog.querySelector('buy-form');
    const items = still ? [] : [...dialog.querySelectorAll('.nav-drawer__list > li, .dialog__body > :not(nav)')];
    let timeline;
    this.run(() => {
      timeline = gsap.timeline({ onComplete: () => gsap.set([dialog, ...items], { clearProps: 'all' }) });
      timeline.fromTo(dialog, this.dialogFrom(dialog), { autoAlpha: 1, xPercent: 0, y: 0, duration: 0.4, ease: 'power3.out' });
      if (items.length) timeline.from(items, { autoAlpha: 0, y: 12, duration: 0.3, stagger: 0.04, ease: 'power3.out' }, 0.2);
    });
    this.tweens.set(dialog, timeline);
  }

  /** @param {HTMLDialogElement} dialog @param {() => void} done */
  dialogOut(dialog, done) {
    this.tweens.get(dialog)?.kill();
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
    this.tweens.set(dialog, timeline);
  }
}

if (gsap && ScrollTrigger && SplitText) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', (/** @type {any} */ context) => {
    const motion = new ThemeMotion(context);
    return () => motion.destroy();
  });
}
