/**
 * Announcement bar scripts (sections/announcement-bar.liquid). Loaded only when the bar rotates
 * or shows a timer.
 *
 * <announcement-rotator>: one message at a time, and the matching button. The shown message moves
 * out (.is-leaving) as the next one moves in, in the direction the bar's class sets (CSS).
 * Autoplays every data-interval ms; holds while focus is on a message or its button, while the
 * pointer is over the bar ([data-hover-pause]), while the tab is hidden and while the theme editor
 * selects a message. The pause and play button ([data-rotation-toggle]) stops and restarts it.
 * With reduced motion it starts paused (the button can still play it, with no movement) and it
 * pauses when that preference turns on.
 *
 * <bar-timer>: days, hours, minutes and optional seconds to data-end (seconds since 1970),
 * one interval per timer, cleared when the element leaves the page. After the end it hides,
 * or keeps zeros with data-ended="zeros". The time-left sentence is not live (it changes once a
 * minute for reading only); a live region announces once, when the countdown ends while the page
 * is open.
 */
import { prefersReducedMotion, t } from '@theme/utils';

class AnnouncementRotator extends HTMLElement {
  connectedCallback() {
    this.slides = [...this.querySelectorAll('[data-slide]')];
    this.actions = [...this.querySelectorAll('[data-slide-action]')];
    /** @type {HTMLButtonElement | null} */
    this.toggle = this.querySelector('[data-rotation-toggle]');
    const interval = Number(this.dataset.interval);
    if (this.slides.length < 2 || !interval) return;

    this.index = 0;
    /** @type {Set<string>} */
    this.holds = new Set();
    this.abort = new AbortController();
    const { signal } = this.abort;
    const hold = (/** @type {string} */ reason, /** @type {boolean} */ on) => {
      if (on) this.holds.add(reason);
      else this.holds.delete(reason);
    };

    this.hold = hold;

    // Focus on the pause and play button does not hold, so a click on Play starts it at once.
    const holdsFocus = (/** @type {EventTarget | null} */ target) =>
      target instanceof Node && this.contains(target) && target !== this.toggle;
    this.addEventListener('focusin', (event) => hold('focus', holdsFocus(event.target)), { signal });
    this.addEventListener('focusout', (event) => hold('focus', holdsFocus(event.relatedTarget)), { signal });
    if (this.hasAttribute('data-hover-pause')) {
      this.addEventListener('pointerenter', () => hold('hover', true), { signal });
      this.addEventListener('pointerleave', () => hold('hover', false), { signal });
    }
    // Theme editor: show the selected message and hold it until it is deselected.
    this.addEventListener('shopify:block:select', (event) => {
      const index = this.slides.indexOf(/** @type {HTMLElement} */ (event.target));
      if (index < 0) return;
      hold('editor', true);
      this.show(index);
    }, { signal });
    this.addEventListener('shopify:block:deselect', () => hold('editor', false), { signal });

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', () => {
      if (motion.matches) this.setPaused(true);
    }, { signal });
    if (this.toggle) {
      this.toggle.hidden = false;
      this.toggle.addEventListener('click', () => this.setPaused(!this.holds.has('user')), { signal });
    }
    this.setPaused(prefersReducedMotion());

    this.timer = window.setInterval(() => {
      if (this.holds.size || document.hidden) return;
      this.show(this.index + 1);
    }, interval);
  }

  disconnectedCallback() {
    this.abort?.abort();
    window.clearInterval(this.timer);
  }

  /** @param {boolean} paused */
  setPaused(paused) {
    this.hold?.('user', paused);
    if (!this.toggle) return;
    this.toggle.toggleAttribute('data-paused', paused);
    this.toggle.setAttribute('aria-label', (paused ? this.toggle.dataset.labelPlay : this.toggle.dataset.labelPause) || '');
  }

  /** @param {number} next */
  show(next) {
    const previous = this.slides[this.index];
    this.index = (next + this.slides.length) % this.slides.length;
    const incoming = this.slides[this.index];
    if (incoming === previous) return;
    // A message still on its way out returns to the entry edge first, without a transition.
    if (incoming.classList.contains('is-leaving')) {
      incoming.classList.remove('is-leaving');
      incoming.getBoundingClientRect();
    }
    this.slides.forEach((slide) => slide.classList.toggle('is-leaving', slide === previous));
    for (const list of [this.slides, this.actions]) {
      list.forEach((item, i) => {
        const active = i === this.index;
        item.classList.toggle('is-active', active);
        item.toggleAttribute('inert', !active);
        if (active) item.removeAttribute('aria-hidden');
        else item.setAttribute('aria-hidden', 'true');
      });
    }
  }
}

class BarTimer extends HTMLElement {
  connectedCallback() {
    this.end = Number(this.dataset.end) * 1000;
    if (!this.end) return;
    /** @type {Record<string, HTMLElement>} */
    this.parts = {};
    for (const part of this.querySelectorAll('[data-part]')) {
      const element = /** @type {HTMLElement} */ (part);
      this.parts[element.dataset.part || ''] = element;
    }
    this.status = this.querySelector('[data-timer-status]');
    this.alert = this.querySelector('[data-timer-alert]');
    this.lastMinute = -1;
    // Only a countdown that ends while the page is open is announced.
    this.running = this.end > Date.now();
    this.tick();
    if (this.running) this.timer = window.setInterval(() => this.tick(), 1000);
  }

  disconnectedCallback() {
    window.clearInterval(this.timer);
    this.timer = undefined;
  }

  tick() {
    const left = Math.max(0, Math.floor((this.end - Date.now()) / 1000));
    if (left === 0) {
      window.clearInterval(this.timer);
      this.timer = undefined;
      const announce = this.running && this.alert;
      if (announce) this.alert.textContent = t('announcement_timer_ended');
      this.running = false;
      if (this.dataset.ended !== 'zeros') {
        // The live region stays in the page (visually hidden) so the announcement is read.
        if (announce) {
          this.classList.add('is-ended');
          for (const part of this.querySelectorAll('.announcement__time, [data-timer-status]')) {
            /** @type {HTMLElement} */ (part).hidden = true;
          }
        } else this.hidden = true;
        return;
      }
    }
    let days = Math.floor(left / 86400);
    let hours = Math.floor((left % 86400) / 3600);
    // Without a days unit (rendered under a day out), whole days carry into the hours.
    if (!this.parts.days) {
      hours += days * 24;
      days = 0;
    }
    const minutes = Math.floor((left % 3600) / 60);
    const values = { days, hours, minutes, seconds: left % 60 };
    for (const [name, value] of Object.entries(values)) {
      const part = this.parts[name];
      const text = String(value).padStart(2, '0');
      if (part && part.textContent !== text) part.textContent = text;
    }

    if (!this.status || minutes === this.lastMinute) return;
    this.lastMinute = minutes;
    this.status.textContent = t('announcement_time_left', { time: describe(days, hours, minutes) });
  }
}

/**
 * "2 days, 4 hours and 5 minutes" in the page language, from the browser's own unit names.
 * @param {number} days @param {number} hours @param {number} minutes
 */
function describe(days, hours, minutes) {
  const lang = document.documentElement.lang || undefined;
  /** @type {Array<[string, number]>} */
  const units = [['day', days], ['hour', hours], ['minute', minutes]];
  const parts = units
    .filter(([unit, value]) => value > 0 || unit === 'minute')
    .map(([unit, value]) => new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'long' }).format(value));
  return new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' }).format(parts);
}

if (!customElements.get('announcement-rotator')) customElements.define('announcement-rotator', AnnouncementRotator);
if (!customElements.get('bar-timer')) customElements.define('bar-timer', BarTimer);
