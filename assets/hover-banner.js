/**
 * <hover-banner>: a banner whose slides are chosen from a list of their headings
 * (sections/hover-banner.liquid). The list is a tablist of real buttons; each slide's copy is
 * its tabpanel.
 * - A slide is chosen by pointing at its item (Switch on: Hover, mouse only, after a short intent
 *   delay so sweeping across the list does not run every slide), by clicking or tapping it (always;
 *   the only way on touch screens and without hover), by keyboard focus, and with the arrow keys,
 *   Home and End inside the list (roving tabindex; Left and Right swap in right-to-left pages).
 * - A change starts only when the new slide's images are loaded and decoded, so a slide never
 *   shows empty. Pointing at an item starts that loading at once; the neighbours of the shown
 *   slide load ahead after the page has, and after every change.
 * - One change runs at a time; requests meanwhile fold into one queued change (the latest wins),
 *   so rapid moves never leave a stuck state. The list follows the request at once.
 * - The change: is-entering on the new slide and copy, is-leaving on the old ones, for the length
 *   of --hb-speed (and the copy's --hb-info-speed). --hb-dir tells the Slide effect where the new
 *   slide comes from: a higher number from the inline end, a lower one from the start (mirrored in
 *   right-to-left pages). Reduced motion: an instant change.
 * - Only the shown slide and copy are exposed to assistive tech (the others are inert and hidden).
 * - Background videos play only on the shown slide, once its change has ended; the still shows at once.
 * - Autoplay (off by default) waits for the end of each change, pauses on hover, on focus inside,
 *   while the tab is hidden and with the pause button, and never runs under reduced motion.
 * - Theme editor: selecting a slide block shows that slide at once and holds the autoplay. Adding,
 *   removing or reordering slides renders the section again, which connects a fresh element; every
 *   listener is tied to one AbortController, released when the element leaves the page.
 */
import { prefersReducedMotion, prepareImages, wait } from '@theme/utils';

/** Pointer rest before a hover changes the slide, in milliseconds. */
const INTENT = 80;

/** @param {string} value A CSS time such as 800ms or 0.8s @returns {number} milliseconds */
const toMs = (value) => {
  const number = parseFloat(value);
  if (!Number.isFinite(number)) return 0;
  return value.trim().endsWith('ms') ? number : number * 1000;
};

class HoverBanner extends HTMLElement {
  connectedCallback() {
    this.list = /** @type {HTMLElement | null} */ (this.querySelector('[role="tablist"]'));
    this.tabs = /** @type {HTMLButtonElement[]} */ ([...this.querySelectorAll('[data-tab]')]);
    this.slides = /** @type {HTMLElement[]} */ ([...this.querySelectorAll('[data-slide]')]);
    this.infos = /** @type {HTMLElement[]} */ ([...this.querySelectorAll('[data-info]')]);
    if (!this.list || this.tabs.length < 2) return;

    this.index = 0;
    /** @type {number | undefined} Slide a running change goes to. */
    this.pending = undefined;
    /** @type {{ target: number, instant: boolean } | null} */
    this.queued = null;
    this.busy = false;
    this.held = false;
    this.paused = false;
    this.reduced = prefersReducedMotion();
    this.abort = new AbortController();
    const { signal } = this.abort;
    const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');

    this.list.addEventListener('pointerover', (event) => {
      if (event.pointerType !== 'mouse' || this.dataset.trigger !== 'hover' || !fineHover.matches) return;
      const index = this.indexOf(event.target);
      if (index < 0) return;
      window.clearTimeout(this.intent);
      prepareImages(this.slides[index], 'high');
      this.intent = window.setTimeout(() => this.go(index), INTENT);
    }, { signal });
    this.list.addEventListener('pointerleave', () => window.clearTimeout(this.intent), { signal });
    this.list.addEventListener('click', (event) => {
      const index = this.indexOf(event.target);
      if (index < 0) return;
      window.clearTimeout(this.intent);
      this.go(index);
      this.reveal(this.tabs[index]);
    }, { signal });
    // Keyboard focus (a click focuses too, and is handled above).
    this.list.addEventListener('focusin', (event) => {
      const tab = /** @type {HTMLElement} */ (event.target);
      if (tab.matches(':focus-visible')) this.go(this.indexOf(tab));
    }, { signal });
    this.list.addEventListener('keydown', (event) => this.onKey(event), { signal });

    document.addEventListener('shopify:block:select', (event) => {
      const index = this.slides.indexOf(/** @type {HTMLElement} */ (event.target));
      if (index < 0) return;
      this.held = true;
      this.go(index, true);
    }, { signal });
    document.addEventListener('shopify:block:deselect', () => {
      this.held = false;
      this.schedule();
    }, { signal });

    if (document.readyState === 'complete') this.warm();
    else window.addEventListener('load', () => this.warm(), { once: true, signal });

    this.setupAutoplay();
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.abort = undefined;
    window.clearTimeout(this.intent);
    window.clearTimeout(this.timer);
  }

  /** @param {EventTarget | null} target @returns {number} */
  indexOf(target) {
    const tab = target instanceof Element ? target.closest('[data-tab]') : null;
    return tab ? this.tabs.indexOf(/** @type {HTMLButtonElement} */ (tab)) : -1;
  }

  isRTL() {
    return getComputedStyle(this).direction === 'rtl';
  }

  /** @param {KeyboardEvent} event */
  onKey(event) {
    const current = this.indexOf(event.target);
    if (current < 0) return;
    const count = this.tabs.length;
    const back = this.isRTL() ? 'ArrowRight' : 'ArrowLeft';
    const forward = this.isRTL() ? 'ArrowLeft' : 'ArrowRight';
    let next;
    if (event.key === forward || event.key === 'ArrowDown') next = (current + 1) % count;
    else if (event.key === back || event.key === 'ArrowUp') next = (current - 1 + count) % count;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = count - 1;
    else return;
    event.preventDefault();
    this.tabs[next].focus();
    this.go(next);
    this.reveal(this.tabs[next]);
  }

  /** Phones: scrolls the list sideways so a chosen item is fully in view (never the page). @param {HTMLElement} tab */
  reveal(tab) {
    const list = /** @type {HTMLElement} */ (this.list);
    if (list.scrollWidth <= list.clientWidth) return;
    const box = list.getBoundingClientRect();
    const item = tab.getBoundingClientRect();
    let delta = 0;
    if (item.left < box.left) delta = item.left - box.left;
    else if (item.right > box.right) delta = item.right - box.right;
    if (delta) list.scrollBy({ left: delta, behavior: this.reduced ? 'auto' : 'smooth' });
  }

  /** Length of one change, copy included, in milliseconds. */
  duration() {
    if (this.reduced) return 0;
    const style = getComputedStyle(this);
    const speed = toMs(style.getPropertyValue('--hb-speed'));
    const info = toMs(style.getPropertyValue('--hb-info-speed'));
    return Math.max(speed, info * 1.2);
  }

  /* ---------- Changes ---------- */

  /**
   * @param {number} target Slide index
   * @param {boolean} [instant] Change without animating (theme editor)
   */
  go(target, instant = false) {
    if (target < 0 || target >= this.slides.length) return;
    const shown = this.busy && this.pending !== undefined ? this.pending : this.index;
    this.markTabs(target);
    if (this.busy) {
      this.queued = target === shown && !instant ? null : { target, instant };
      return;
    }
    if (target === this.index && !instant) return;
    this.change(target, instant);
  }

  /** @param {number} target @param {boolean} instant */
  async change(target, instant) {
    this.busy = true;
    this.pending = target;
    window.clearTimeout(this.timer);
    if (!instant) await prepareImages(this.slides[target], 'high');
    if (!this.abort) return;

    const previous = this.index;
    this.index = target;
    const duration = instant ? 0 : this.duration();
    const direction = target > previous ? 1 : -1;
    this.style.setProperty('--hb-dir', String(this.isRTL() ? -direction : direction));
    this.slides.forEach((slide, i) => this.mark(slide, i, previous, duration > 0));
    this.infos.forEach((info, i) => this.mark(info, i, previous, duration > 0));
    this.syncVideos(true);
    if (duration) await wait(duration);
    for (const part of [...this.slides, ...this.infos]) part.classList.remove('is-entering', 'is-leaving');

    this.busy = false;
    this.pending = undefined;
    if (!this.abort) return;
    this.syncVideos(false);
    this.warm();
    const queued = this.queued;
    this.queued = null;
    if (queued && (queued.target !== this.index || queued.instant)) this.change(queued.target, queued.instant);
    else this.schedule();
  }

  /**
   * Shows one part (slide or copy) or hides it from sight and from assistive tech.
   * @param {HTMLElement} part @param {number} i @param {number} previous @param {boolean} animate
   */
  mark(part, i, previous, animate) {
    const active = i === this.index;
    part.classList.toggle('is-active', active);
    part.classList.toggle('is-entering', animate && active);
    part.classList.toggle('is-leaving', animate && i === previous && !active);
    part.inert = !active;
    if (active) part.removeAttribute('aria-hidden');
    else part.setAttribute('aria-hidden', 'true');
  }

  /** The list's state: the selected item, and the only one reached with Tab. @param {number} target */
  markTabs(target) {
    this.tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === target));
      tab.tabIndex = i === target ? 0 : -1;
    });
  }

  /**
   * Background videos play only on the shown slide, and only once it is fully in place.
   * @param {boolean} changing The shown slide is still moving in: every video waits
   */
  syncVideos(changing) {
    this.slides.forEach((slide, i) => {
      for (const video of slide.querySelectorAll('ambient-video')) {
        video.toggleAttribute('data-suspended', changing || i !== this.index);
      }
    });
  }

  /** Loads and decodes the slides next to the shown one, ahead of time. */
  warm() {
    const count = this.slides.length;
    prepareImages(this.slides[(this.index + 1) % count]);
    prepareImages(this.slides[(this.index - 1 + count) % count]);
  }

  /* ---------- Autoplay ---------- */

  setupAutoplay() {
    this.interval = Number(this.dataset.interval) || 0;
    const button = /** @type {HTMLButtonElement | null} */ (this.querySelector('[data-pause]'));
    if (!this.interval) return;
    if (this.reduced) {
      this.interval = 0;
      if (button) button.hidden = true;
      return;
    }
    const signal = /** @type {AbortSignal} */ (this.abort?.signal);
    this.hovered = false;
    this.focused = false;
    this.addEventListener('pointerenter', () => (this.hovered = true), { signal });
    this.addEventListener('pointerleave', () => {
      this.hovered = false;
      this.schedule();
    }, { signal });
    this.addEventListener('focusin', () => (this.focused = true), { signal });
    this.addEventListener('focusout', (event) => {
      if (event.relatedTarget instanceof Node && this.contains(event.relatedTarget)) return;
      this.focused = false;
      this.schedule();
    }, { signal });
    button?.addEventListener('click', () => {
      this.paused = !this.paused;
      const label = this.paused ? button.dataset.labelPlay : button.dataset.labelPause;
      if (label) button.setAttribute('aria-label', label);
      button.classList.toggle('is-paused', this.paused);
      this.schedule();
    }, { signal });
    this.schedule();
  }

  schedule() {
    window.clearTimeout(this.timer);
    if (!this.interval || !this.abort || this.busy) return;
    this.timer = window.setTimeout(() => this.tick(), this.interval);
  }

  tick() {
    if (this.busy) return;
    if (this.held || this.paused || this.hovered || this.focused || document.hidden) {
      this.schedule();
      return;
    }
    this.go((this.index + 1) % this.slides.length);
  }
}

if (!customElements.get('hover-banner')) customElements.define('hover-banner', HoverBanner);
