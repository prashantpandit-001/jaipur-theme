/**
 * Image zoom on scroll (Theme settings > Art direction > Image zoom on scroll). layout/theme.liquid
 * loads this only when the setting is Zoom in and prints it on <html data-motion>.
 *
 * Finds every image at least 150px wide in the page's sections, except the ones in SKIP, and scales
 * it with the CSS scale property (the hover zoom's transform adds on top) from 1 as its frame enters
 * at the bottom of the screen to 1.08 as it leaves at the top, eased toward the scroll position.
 * An image already on screen when it is found starts at 1, so the first image never jumps.
 * Layout is read only inside requestAnimationFrame, only for images near the screen, and the loop
 * stops once every image has settled. ?zoomdebug=1 logs the count and labels each image.
 */
const SKIP = [
  '[data-no-zoom]',
  '.shopify-section-group-header-group',
  '.slideshow',
  'media-viewer',
  'dialog',
  '.lookbook',
  '.video-section',
  'ambient-video',
  'collection-video',
  'poster-media',
  'model-viewer',
  '.search-results',
  '.result-card',
  '.cart-line',
  '.swatch',
  '.testimonial-card__product',
  '.testimonial-card__thumb',
  '.mini-card',
].join(',');
const MIN_WIDTH = 150;
const RANGE = 0.08;
const EASE = 0.12;

/** @type {Map<HTMLImageElement, {frame: HTMLElement, start: number | null, now: number, target: number}>} */
const items = new Map();
const near = new Set();
const debug = new URLSearchParams(location.search).has('zoomdebug');
let ticking = 0;
let finding = 0;
let found = 0;

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const image = /** @type {HTMLImageElement} */ (entry.target);
      if (entry.isIntersecting) near.add(image);
      else near.delete(image);
    }
    request();
  },
  { rootMargin: '25% 0px' }
);

function request() {
  if (!ticking && near.size) ticking = requestAnimationFrame(tick);
}

function tick() {
  ticking = 0;
  const viewport = window.innerHeight;
  const images = [...near];
  const rects = images.map((image) => items.get(image).frame.getBoundingClientRect());
  let moving = false;
  images.forEach((image, index) => {
    const item = items.get(image);
    const rect = rects[index];
    const progress = Math.min(1, Math.max(0, (viewport - rect.top) / (viewport + rect.height)));
    if (item.start === null) item.start = rect.top < viewport && rect.bottom > 0 ? progress : 0;
    const span = 1 - item.start || 1;
    item.target = 1 + RANGE * Math.min(1, Math.max(0, (progress - item.start) / span));
    const gap = item.target - item.now;
    item.now = Math.abs(gap) < 0.0005 ? item.target : item.now + gap * EASE;
    if (item.now !== item.target) moving = true;
    image.style.scale = item.now.toFixed(4);
    if (debug) item.frame.dataset.zoomDebug = item.now.toFixed(3);
  });
  if (moving) request();
}

function find() {
  finding = 0;
  for (const [image, item] of items) {
    if (image.isConnected) continue;
    observer.unobserve(image);
    near.delete(image);
    items.delete(image);
  }
  for (const image of document.querySelectorAll('.shopify-section img')) {
    if (items.has(image) || image.closest(SKIP)) continue;
    let frame = image.parentElement;
    if (frame.tagName === 'PICTURE') frame = frame.parentElement;
    if (frame.offsetWidth < MIN_WIDTH) {
      if (!image.complete) image.addEventListener('load', schedule, { once: true });
      continue;
    }
    const style = getComputedStyle(frame);
    if (style.overflowX === 'visible' || style.overflowY === 'visible') frame.classList.add('zoom-frame');
    items.set(image, { frame, start: null, now: 1, target: 1 });
    observer.observe(image);
    if (debug) frame.style.outline = '1px solid red';
  }
  if (debug && items.size !== found) console.log('[scroll-zoom] images:', (found = items.size));
  request();
}

function schedule() {
  if (!finding) finding = requestAnimationFrame(find);
}

if (document.documentElement.dataset.motion === 'zoom_in' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  if (debug) {
    document.head.insertAdjacentHTML(
      'beforeend',
      '<style>[data-zoom-debug]::after{content:attr(data-zoom-debug);position:absolute;top:0;background:#000;color:#fff;z-index:9}</style>'
    );
  }
  schedule();
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  for (const type of ['shopify:section:load', 'shopify:section:unload', 'shopify:block:select']) {
    document.addEventListener(type, schedule);
  }
  // Sections added in the editor, more products, card slides and opened tabs.
  new MutationObserver(schedule).observe(document.getElementById('main-content') || document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden'],
  });
}
