/**
 * <slide-show>: full-width slides that crossfade, with optional arrows, pagination and
 * auto-rotate.
 * - The slides share one place. The shown slide (is-active) fades in over the one it replaces
 *   (is-leaving), which stays visible beneath until the change ends, so the fade never passes
 *   through the background. The fade and the slow zoom are CSS (assets/section-slideshow.css);
 *   data-still makes a slide appear without fading (first paint, theme editor selection).
 * - A change starts only when the incoming slide is ready: its images are loaded and decoded
 *   (lazy images are switched to eager first). After the page has loaded, and after every
 *   change, the neighbours of the shown slide are loaded and decoded ahead of time.
 * - One change runs at a time. Requests that arrive meanwhile (rapid clicks, swipes, keys,
 *   auto-rotate) fold into one queued change, which runs when the current one ends.
 * - Auto-rotate (data-interval): the next change is timed from the end of the last one. It
 *   holds while a mouse pointer is over the slideshow, while keyboard focus is inside it, while
 *   the tab is hidden and while a slide is selected in the theme editor. It never runs under
 *   reduced motion.
 * - Navigation: arrows (Middle left and right), the cursor arrow, pagination, a horizontal
 *   swipe on touch screens, and the left and right arrow keys while focus is in the slideshow.
 *   The slides loop.
 * - Cursor arrow ([data-slideshow-cursor]): with a mouse, an arrow in the slider arrows' style
 *   follows the pointer and points to the half it is on; a click there goes to the previous or
 *   next slide. Over links and buttons it hides, and they keep the normal pointer.
 * - User changes are announced politely; automatic changes are not.
 * - Background videos (<ambient-video data-suspended>) play only on the shown slide.
 * - In the theme editor, when slides are added, removed or reordered, the pagination and the
 *   slide labels follow the track. A reloaded section reconnects with fresh listeners.
 */
import { prefersReducedMotion, prepareImages as prepare, wait } from '@theme/utils';

const SWIPE_PX = 40;
/** Elements that keep their own pointer and click: the cursor arrow steps aside for them. */
const INTERACTIVE =
  'a[href], button, input, select, textarea, label, summary, [role="button"], [tabindex]:not([tabindex="-1"], slide-show)';
const TYPING = 'input, select, textarea, [contenteditable]:not([contenteditable="false"])';

class SlideShow extends HTMLElement {
  connectedCallback() {
    this.track = /** @type {HTMLElement | null} */ (this.querySelector('[data-slideshow-track]'));
    if (!this.track) return;
    this.pagination = /** @type {HTMLElement | null} */ (this.querySelector('[data-slideshow-pagination]'));
    this.cursor = /** @type {HTMLElement | null} */ (this.querySelector('[data-slideshow-cursor]'));
    this.status = this.querySelector('[data-slideshow-status]');
    this.index = 0;
    this.hovered = false;
    this.focused = false;
    this.selected = false;
    this.busy = false;
    /** @type {number | undefined} Slide a running change goes to. */
    this.pending = undefined;
    /** @type {{ target: number, announce: boolean, instant: boolean } | null} */
    this.queued = null;
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.collect();

    this.querySelector('[data-slideshow-prev]')?.addEventListener('click', () => this.step(-1), { signal });
    this.querySelector('[data-slideshow-next]')?.addEventListener('click', () => this.step(1), { signal });
    this.pagination?.addEventListener('click', (event) => {
      const dot = /** @type {HTMLElement} */ (event.target).closest('[data-slideshow-dot]');
      if (dot) this.go(this.dots.indexOf(/** @type {HTMLButtonElement} */ (dot)), true);
    }, { signal });

    this.addEventListener('keydown', (event) => this.onKey(event), { signal });
    this.listenSwipe(signal);
    if (this.cursor) this.listenCursor(this.cursor, signal);

    this.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') this.hovered = true;
    }, { signal });
    this.addEventListener('pointerleave', () => (this.hovered = false), { signal });
    // Only keyboard focus holds the slides: a mouse click must not stop them for good.
    this.addEventListener('focusin', (event) => {
      this.focused = /** @type {Element} */ (event.target).matches(':focus-visible');
    }, { signal });
    this.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Node && this.contains(next))) this.focused = false;
    }, { signal });

    this.observer = new MutationObserver(() => this.collect());
    this.observer.observe(this.track, { childList: true });

    document.addEventListener('shopify:block:select', (event) => {
      const slide = this.slides.indexOf(/** @type {HTMLElement} */ (event.target));
      if (slide < 0) return;
      this.selected = true;
      this.go(slide, false, true);
    }, { signal });
    document.addEventListener('shopify:block:deselect', () => (this.selected = false), { signal });

    // Neighbours load once the page itself has, so they never compete with the first image.
    if (document.readyState === 'complete') this.warm();
    else window.addEventListener('load', () => this.warm(), { once: true, signal });

    this.interval = prefersReducedMotion() ? 0 : Number(this.dataset.interval) || 0;
    this.schedule();
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.abort = undefined;
    this.observer?.disconnect();
    window.clearTimeout(this.timer);
  }

  isRTL() {
    return getComputedStyle(this).direction === 'rtl';
  }

  /** Length of one change in milliseconds, from --slide-time. */
  duration() {
    const value = getComputedStyle(this).getPropertyValue('--slide-time').trim();
    const number = parseFloat(value);
    if (!Number.isFinite(number)) return 0;
    return value.endsWith('ms') ? number : number * 1000;
  }

  /* ---------- Input ---------- */

  /** @param {KeyboardEvent} event */
  onKey(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (/** @type {Element} */ (event.target).closest(TYPING)) return;
    event.preventDefault();
    const right = event.key === 'ArrowRight';
    this.step(right !== this.isRTL() ? 1 : -1);
  }

  /**
   * A horizontal swipe with a finger or pen changes the slide; vertical scrolling stays free
   * (touch-action: pan-y on the track).
   * @param {AbortSignal} signal
   */
  listenSwipe(signal) {
    const track = /** @type {HTMLElement} */ (this.track);
    /** @type {{ x: number, y: number } | null} */
    let start = null;
    track.addEventListener('pointerdown', (event) => {
      start = event.isPrimary && event.pointerType !== 'mouse' ? { x: event.clientX, y: event.clientY } : null;
    }, { signal });
    track.addEventListener('pointercancel', () => (start = null), { signal });
    track.addEventListener('pointerup', (event) => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return;
      this.step((dx < 0) !== this.isRTL() ? 1 : -1);
    }, { signal });
  }

  /**
   * Cursor arrow: the arrow follows a mouse pointer and a click changes the slide. The left half
   * always shows a left-pointing arrow: previous, or next in right-to-left languages.
   * @param {HTMLElement} cursor
   * @param {AbortSignal} signal
   */
  listenCursor(cursor, signal) {
    const arrow = cursor.firstElementChild;
    if (!arrow) return;
    this.classList.add('is-cursor-ready');
    /** @param {MouseEvent} event @returns {number} 1 next, -1 previous */
    const side = (event) => {
      const box = this.getBoundingClientRect();
      const left = event.clientX < box.left + box.width / 2;
      return left === this.isRTL() ? 1 : -1;
    };
    const hide = () => cursor.classList.remove('is-visible');

    this.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || /** @type {Element} */ (event.target).closest(INTERACTIVE)) {
        hide();
        return;
      }
      const box = this.getBoundingClientRect();
      cursor.style.transform = `translate(${event.clientX - box.left}px, ${event.clientY - box.top}px)`;
      const direction = side(event);
      arrow.classList.toggle('arrow-button--next', direction === 1);
      arrow.classList.toggle('arrow-button--prev', direction === -1);
      cursor.classList.add('is-visible');
    }, { signal });
    this.addEventListener('pointerleave', hide, { signal });

    let pointer = '';
    this.addEventListener('pointerdown', (event) => (pointer = event.pointerType), { signal });
    this.addEventListener('click', (event) => {
      if (pointer !== 'mouse' || event.button !== 0) return;
      if (/** @type {Element} */ (event.target).closest(INTERACTIVE)) return;
      if (window.getSelection()?.toString()) return; // The visitor selected text.
      this.step(side(event));
    }, { signal });
  }

  /* ---------- Auto-rotate ---------- */

  schedule() {
    window.clearTimeout(this.timer);
    if (!this.interval || !this.abort) return;
    this.timer = window.setTimeout(() => this.tick(), this.interval);
  }

  tick() {
    if (this.busy) return; // The running change schedules the next tick when it ends.
    if (this.hovered || this.focused || this.selected || document.hidden || this.slides.length < 2) {
      this.schedule();
      return;
    }
    this.go(this.index + 1);
  }

  /* ---------- Slides ---------- */

  /** Reads the slides and brings the pagination and labels in line with them. */
  collect() {
    if (!this.track) return;
    this.slides = /** @type {HTMLElement[]} */ ([...this.track.querySelectorAll('[data-slide]')]);
    const count = this.slides.length;
    const fill = (/** @type {string | undefined} */ text, /** @type {number} */ index) =>
      (text || '').replace('[index]', String(index)).replace('[count]', String(count));
    this.slides.forEach((slide, i) => {
      if (this.dataset.slideLabel) slide.setAttribute('aria-label', fill(this.dataset.slideLabel, i + 1));
    });

    if (this.pagination) {
      const dots = [...this.pagination.querySelectorAll('[data-slideshow-dot]')];
      const template = dots[0];
      if (template) {
        while (dots.length < count) {
          const dot = /** @type {HTMLButtonElement} */ (template.cloneNode(true));
          this.pagination.append(dot);
          dots.push(dot);
        }
        while (dots.length > count) dots.pop()?.remove();
      }
      dots.forEach((dot, i) => {
        dot.setAttribute('aria-label', fill(this.pagination?.dataset.label, i + 1));
        const number = dot.querySelector('span');
        if (number) number.textContent = String(i + 1);
      });
    }
    this.dots = /** @type {HTMLButtonElement[]} */ ([...this.querySelectorAll('[data-slideshow-dot]')]);

    for (const part of this.querySelectorAll('[data-slideshow-arrows], [data-slideshow-controls], [data-slideshow-cursor]')) {
      /** @type {HTMLElement} */ (part).hidden = count < 2;
    }
    this.index = Math.min(this.index, Math.max(count - 1, 0));
    this.show(-1, true);
    this.syncVideos();
  }

  /** Loads and decodes the slides next to the shown one, ahead of time. */
  warm() {
    const count = this.slides?.length || 0;
    if (count < 2) return;
    prepare(this.slides[(this.index + 1) % count]);
    prepare(this.slides[(this.index - 1 + count) % count]);
  }

  /** @param {number} direction 1 next, -1 previous, counted from a queued or running change */
  step(direction) {
    let base = this.index;
    if (this.queued) base = this.queued.target;
    else if (this.busy && this.pending !== undefined) base = this.pending;
    this.go(base + direction, true);
  }

  /**
   * @param {number} next Slide index (may run past either end: the slides loop)
   * @param {boolean} [announce] Announce the new slide (user action)
   * @param {boolean} [instant] Change without fading (theme editor)
   */
  go(next, announce = false, instant = false) {
    if (!this.slides?.length) return;
    const count = this.slides.length;
    const target = ((next % count) + count) % count;
    if (this.busy) {
      this.queued = { target, announce, instant };
      return;
    }
    this.change(target, announce, instant);
  }

  /**
   * Runs one change: waits for the slide to be ready, crossfades, then hands over to the queue.
   * @param {number} target
   * @param {boolean} announce
   * @param {boolean} instant
   */
  async change(target, announce, instant) {
    if (target === this.index && !instant) {
      this.schedule();
      return;
    }
    this.busy = true;
    this.pending = target;
    window.clearTimeout(this.timer);
    const slide = this.slides[target];
    if (!instant) await prepare(slide, 'high');
    if (!this.abort || !this.slides.includes(slide)) {
      this.busy = false;
      this.pending = undefined;
      return;
    }

    const previous = this.index;
    this.index = target;
    this.show(previous, instant);
    if (!instant) await wait(this.duration());
    for (const item of this.slides) item.classList.remove('is-leaving');
    if (announce && this.status) this.status.textContent = slide.getAttribute('aria-label') || '';

    this.busy = false;
    this.pending = undefined;
    if (!this.abort) return;
    this.syncVideos();
    this.warm();
    const queued = this.queued;
    this.queued = null;
    if (queued) this.change(queued.target, queued.announce, queued.instant);
    else this.schedule();
  }

  /**
   * Shows the current slide over the previous one and updates the pagination.
   * @param {number} previous Index of the slide being replaced (-1: none)
   * @param {boolean} [instant] No fade
   */
  show(previous, instant = false) {
    this.slides.forEach((slide, i) => {
      const active = i === this.index;
      slide.classList.toggle('is-active', active);
      slide.classList.toggle('is-leaving', !instant && i === previous && !active);
      if (active) slide.toggleAttribute('data-still', instant);
      slide.inert = !active;
    });
    this.dots?.forEach((dot, i) => {
      if (i === this.index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  /** Background videos play only on the shown slide. */
  syncVideos() {
    this.slides?.forEach((slide, i) => {
      for (const video of slide.querySelectorAll('ambient-video')) video.toggleAttribute('data-suspended', i !== this.index);
    });
  }
}

if (!customElements.get('slide-show')) customElements.define('slide-show', SlideShow);
