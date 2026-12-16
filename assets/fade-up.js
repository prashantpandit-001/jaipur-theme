/**
 * Fade-up for headings and text (Theme settings > Art direction > Motion). layout/theme.liquid loads
 * this unless Motion is None; visitors who prefer reduced motion get no movement at all.
 *
 * Headings and paragraphs in the page's sections that start below the screen are held a few pixels
 * down and transparent (.fade-up), then rise into place once they scroll into view (.is-shown), a
 * little after the one before when several appear together. Text already on screen when the page
 * loads is left alone, so the first view never blinks and the main heading paints at once. Carousels,
 * slideshows, product cards, forms and dialogs keep their own behavior and are skipped. Sections the
 * theme editor loads are picked up as they arrive.
 */
import { prefersReducedMotion } from '@theme/utils';

const TEXT = ':is(h1, h2, h3, h4, h5, h6, p, blockquote)';
const SKIP = [
  'shop-card',
  'slide-show',
  'slide-rail',
  'hover-banner',
  '.marquee',
  '.carousel-track',
  'form',
  'dialog',
  'details:not([open])',
].join(',');
const STAGGER = 80;
const MAX_STAGGER = 4;

if (!prefersReducedMotion()) {
  const observer = new IntersectionObserver(
    (entries) => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = /** @type {HTMLElement} */ (entry.target);
        observer.unobserve(element);
        element.style.setProperty('--fade-delay', `${Math.min(order, MAX_STAGGER) * STAGGER}ms`);
        element.classList.add('is-shown');
        order += 1;
      }
    },
    { rootMargin: '0px 0px -8% 0px' }
  );

  /** @param {ParentNode} root */
  const watch = (root) => {
    const fold = window.innerHeight;
    for (const node of root.querySelectorAll(`.shopify-section ${TEXT}`)) {
      const element = /** @type {HTMLElement} */ (node);
      if (element.closest(SKIP) || element.classList.contains('fade-up')) continue;
      if (element.closest('.shopify-section-group-header-group, .shopify-section-group-footer-group')) continue;
      const box = element.getBoundingClientRect();
      // Hidden (no box) or already on screen: leave it as it is.
      if (!box.height || box.top < fold) continue;
      element.classList.add('fade-up');
      observer.observe(element);
    }
  };

  watch(document);
  document.addEventListener('shopify:section:load', (event) => watch(/** @type {HTMLElement} */ (event.target)));
}
