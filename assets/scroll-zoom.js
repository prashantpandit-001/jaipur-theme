/**
 * Image zoom on scroll, for browsers without CSS view timelines (Firefox, Safari before 26).
 * Loaded by layout/theme.liquid only then. Sets --zoom-progress (0 when an image's frame enters at
 * the bottom of the viewport, 1 when it leaves at the top) and base.css scales the image from it.
 * Only images on screen are measured, once per frame, and the scroll listener is off when none are.
 */
import { prefersReducedMotion } from '@theme/utils';

const visible = new Set();
let frame = 0;
let listening = false;

const frameOf = (image) => image.closest('.media') || image;

function update() {
  frame = 0;
  const viewport = window.innerHeight;
  for (const image of visible) {
    const rect = frameOf(image).getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (viewport - rect.top) / (viewport + rect.height)));
    image.style.setProperty('--zoom-progress', progress.toFixed(4));
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}

function listen(on) {
  if (on === listening) return;
  listening = on;
  const method = on ? 'addEventListener' : 'removeEventListener';
  window[method]('scroll', schedule, { passive: true });
  window[method]('resize', schedule, { passive: true });
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      visible.add(entry.target);
    } else {
      visible.delete(entry.target);
      // Settle at the end it left through, so it is right when it comes back.
      entry.target.style.setProperty('--zoom-progress', entry.boundingClientRect.top > 0 ? '0' : '1');
    }
  }
  listen(visible.size > 0);
  if (visible.size) schedule();
});

function watch(root) {
  for (const image of root.querySelectorAll('.scroll-zoom')) observer.observe(image);
}

function forget(root) {
  for (const image of root.querySelectorAll('.scroll-zoom')) {
    observer.unobserve(image);
    visible.delete(image);
  }
  listen(visible.size > 0);
}

if (!prefersReducedMotion()) {
  watch(document);
  document.addEventListener('shopify:section:load', (event) => watch(/** @type {Element} */ (event.target)));
  document.addEventListener('shopify:section:unload', (event) => forget(/** @type {Element} */ (event.target)));
}
