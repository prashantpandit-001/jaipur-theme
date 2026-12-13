/**
 * Image zoom on scroll, for browsers without CSS view timelines (Firefox, Safari before 26).
 * Loaded by layout/theme.liquid only then. Sets --zoom-progress on each image frame (0 when it
 * enters at the bottom of the viewport, 1 when it leaves at the top; for the LCP image, 0 until it
 * reaches the top) and base.css scales the images inside from it, slides added later included.
 * Only frames on screen are measured, all reads before all writes, once per animation frame; the
 * scroll listener is off when none are on screen.
 */
import { prefersReducedMotion } from '@theme/utils';

const visible = new Set();
let frame = 0;
let listening = false;

const frameOf = (image) => image.closest('.media, .zoom-frame') || image;

function progressOf(zoomFrame, rect, viewport) {
  const value = zoomFrame.querySelector('.scroll-zoom--lead')
    ? -rect.top / rect.height
    : (viewport - rect.top) / (viewport + rect.height);
  return Math.min(1, Math.max(0, value));
}

function update() {
  frame = 0;
  const viewport = window.innerHeight;
  const frames = [...visible];
  const values = frames.map((zoomFrame) => progressOf(zoomFrame, zoomFrame.getBoundingClientRect(), viewport));
  frames.forEach((zoomFrame, index) => zoomFrame.style.setProperty('--zoom-progress', values[index].toFixed(4)));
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

/** Observing an element twice is a no-op, so re-running this after an editor change adds nothing. */
function watch(root) {
  for (const image of root.querySelectorAll('.scroll-zoom')) observer.observe(frameOf(image));
}

function forget(root) {
  for (const image of root.querySelectorAll('.scroll-zoom')) {
    observer.unobserve(frameOf(image));
    visible.delete(frameOf(image));
  }
  listen(visible.size > 0);
}

if (!prefersReducedMotion()) {
  watch(document);
  const target = (event) => /** @type {Element} */ (event.target);
  document.addEventListener('shopify:section:load', (event) => watch(target(event)));
  document.addEventListener('shopify:section:unload', (event) => forget(target(event)));
  document.addEventListener('shopify:block:select', (event) => watch(target(event)));
}
