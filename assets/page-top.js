/**
 * <page-top>: the back to top button (Theme settings > Back to top button, snippets/page-top.liquid).
 * It fades in once the visitor has scrolled down one screen and scrolls smoothly to the top (at
 * once under reduced motion). Keyboard users land on the skip link, the first stop of the page.
 * It never covers another floating element: when something fixed, such as the sticky add to cart
 * bar or a chat button, takes its corner, it moves up above it, and back down when it goes.
 */
import { prefersReducedMotion } from '@theme/utils';

const GAP = 12;
const CHECK_EVERY = 250;

class PageTop extends HTMLElement {
  connectedCallback() {
    this.button = this.querySelector('button');
    if (!this.button) return;
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.shown = false;
    this.lift = 0;
    this.checked = 0;
    this.button.addEventListener('click', (event) => this.toTop(event), { signal });
    window.addEventListener('scroll', () => this.queue(), { passive: true, signal });
    window.addEventListener('resize', () => this.queue(true), { passive: true, signal });
    this.update(true);
  }

  disconnectedCallback() {
    this.abort?.abort();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
  }

  queue(force = false) {
    this.force ||= force;
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.update(this.force);
      this.force = false;
    });
  }

  update(force = false) {
    const show = window.scrollY > window.innerHeight;
    if (show !== this.shown) {
      this.shown = show;
      this.toggleAttribute('data-shown', show);
      force = true;
    }
    if (!show) return;
    // Check the corner now and once more after scrolling stops, when a bar may have slid in.
    if (force || performance.now() - this.checked > CHECK_EVERY) this.clear();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.clear(), CHECK_EVERY + 100);
  }

  /** Moves the button above any fixed element that covers its resting place. */
  clear() {
    this.checked = performance.now();
    const rest = this.getBoundingClientRect();
    const xs = [rest.left + 2, rest.left + rest.width / 2, rest.right - 2];
    const ys = [rest.top + 2, rest.bottom - 2];
    let top = Infinity;
    for (const x of xs) {
      for (const y of ys) {
        const cover = document.elementsFromPoint(x, y).find((element) => !this.contains(element));
        const fixed = cover && this.fixedAncestor(cover);
        if (fixed) top = Math.min(top, fixed.getBoundingClientRect().top);
      }
    }
    const lift = top < rest.bottom ? Math.ceil(rest.bottom - top + GAP) : 0;
    if (lift === this.lift) return;
    this.lift = lift;
    this.style.setProperty('--page-top-lift', `${lift}px`);
  }

  /** @param {Element} element */
  fixedAncestor(element) {
    for (let node = element; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
      if (getComputedStyle(node).position === 'fixed') return node;
    }
    return null;
  }

  /** @param {MouseEvent} event */
  toTop(event) {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    // detail is 0 for Enter or Space: keep the keyboard at the top of the page too.
    if (event.detail === 0) document.querySelector('.skip-link')?.focus({ preventScroll: true });
  }
}

if (!customElements.get('page-top')) customElements.define('page-top', PageTop);
