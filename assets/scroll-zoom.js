/**
 * Image zoom on scroll (Theme settings > Art direction > Image zoom on scroll). layout/theme.liquid
 * loads this only when the setting is Zoom in and prints it on <html data-motion>.
 *
 * Finds every image at least 150px wide in the page's sections, except the ones in SKIP, and scales
 * it with the CSS scale property (the hover zoom's transform adds on top) from 1 as its box enters
 * at the bottom of the screen to 1.08 as it leaves at the top, eased toward the scroll position.
 * A box is the image's own frame, or, for slides in a sideways track (slideshow, product gallery),
 * the track: every slide then shares one scale, so a slide moving in already matches the others.
 * A box already on screen when it is found starts at 1, so the first image never jumps.
 * An ancestor with data-zoom-scope receives the scale as --scroll-zoom (lookbook hotspots use it to
 * stay on their product). Layout is read only inside requestAnimationFrame, only for boxes near the
 * screen, and the loop stops once every box has settled. ?zoomdebug=1 logs the count and labels each box.
 */
const SKIP = [
  '[data-no-zoom]',
  '.shopify-section-group-header-group',
  '.main-product:not(.featured-product) media-viewer',
  'dialog',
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
const TRACKS = '.slideshow__track, .gallery__track';
const MIN_WIDTH = 150;
const RANGE = 0.08;
const EASE = 0.12;

/** @typedef {{images: Set<HTMLImageElement>, start: number | null, now: number, target: number}} Box */
/** @type {Map<HTMLElement, Box>} */
const boxes = new Map();
/** @type {Map<HTMLImageElement, {box: HTMLElement, frame: HTMLElement, scope: HTMLElement | null}>} */
const owners = new Map();
/** @type {Set<HTMLElement>} */
const near = new Set();
const debug = new URLSearchParams(location.search).has('zoomdebug');
let ticking = 0;
let finding = 0;
let found = 0;
let rebox = false;

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const box = /** @type {HTMLElement} */ (entry.target);
      if (entry.isIntersecting) near.add(box);
      else near.delete(box);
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
  const list = [...near];
  const rects = list.map((box) => box.getBoundingClientRect());
  let moving = false;
  list.forEach((element, index) => {
    const box = boxes.get(element);
    const rect = rects[index];
    const progress = Math.min(1, Math.max(0, (viewport - rect.top) / (viewport + rect.height)));
    if (box.start === null) box.start = rect.top < viewport && rect.bottom > 0 ? progress : 0;
    const span = 1 - box.start || 1;
    box.target = 1 + RANGE * Math.min(1, Math.max(0, (progress - box.start) / span));
    const gap = box.target - box.now;
    box.now = Math.abs(gap) < 0.0005 ? box.target : box.now + gap * EASE;
    if (box.now !== box.target) moving = true;
    const value = box.now.toFixed(4);
    for (const image of box.images) {
      image.style.scale = value;
      owners.get(image).scope?.style.setProperty('--scroll-zoom', value);
    }
    if (debug) element.dataset.zoomDebug = box.now.toFixed(3);
  });
  if (moving) request();
}

/** @param {HTMLImageElement} image @param {HTMLElement} frame */
function boxFor(image, frame) {
  const track = /** @type {HTMLElement | null} */ (image.closest(TRACKS));
  return track && getComputedStyle(track).overflowX !== 'visible' ? track : frame;
}

/** @param {HTMLImageElement} image @param {HTMLElement} element @param {Box | undefined} from */
function attach(image, element, from) {
  let box = boxes.get(element);
  if (!box) {
    box = { images: new Set(), start: from ? from.start : null, now: from ? from.now : 1, target: 1 };
    boxes.set(element, box);
    observer.observe(element);
    if (debug) element.style.outline = '1px solid red';
  }
  box.images.add(image);
}

/** @param {HTMLImageElement} image */
function detach(image) {
  const element = owners.get(image).box;
  const box = boxes.get(element);
  box.images.delete(image);
  if (box.images.size) return box;
  observer.unobserve(element);
  near.delete(element);
  boxes.delete(element);
  return box;
}

function find() {
  finding = 0;
  for (const [image, owner] of owners) {
    if (!image.isConnected) {
      detach(image);
      owners.delete(image);
    } else if (rebox) {
      // A breakpoint can turn a sideways track into a stack, or back: keep the current scale.
      const element = boxFor(image, owner.frame);
      if (element === owner.box) continue;
      attach(image, element, detach(image));
      owner.box = element;
    }
  }
  rebox = false;
  for (const image of document.querySelectorAll('.shopify-section img')) {
    if (owners.has(image) || image.closest(SKIP)) continue;
    let frame = image.parentElement;
    if (frame.tagName === 'PICTURE') frame = frame.parentElement;
    if (frame.offsetWidth < MIN_WIDTH) {
      if (!image.complete) image.addEventListener('load', schedule, { once: true });
      continue;
    }
    const style = getComputedStyle(frame);
    if (style.overflowX === 'visible' || style.overflowY === 'visible') frame.classList.add('zoom-frame');
    const element = boxFor(image, frame);
    attach(image, element, undefined);
    owners.set(image, { box: element, frame, scope: image.closest('[data-zoom-scope]') });
  }
  if (debug && owners.size !== found) console.log('[scroll-zoom] images:', (found = owners.size));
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
  // A track's overflow is known once its section's stylesheet has loaded, and can change at a breakpoint.
  const recheck = () => {
    rebox = true;
    schedule();
  };
  window.addEventListener('load', recheck, { once: true });
  window.addEventListener('resize', recheck, { passive: true });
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
