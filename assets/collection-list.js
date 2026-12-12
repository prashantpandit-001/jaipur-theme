/**
 * <collection-video>: a Shopify-hosted video over its poster image, used by the collection list,
 * multicolumn columns, editorial tiles and image with text. A muted ambient video.
 *
 * Markup (snippets/card-video.liquid): the poster (image or placeholder), a <template data-video>
 * holding the video (autoplay, muted, playsinline, preload="none", loop unless turned off) and an
 * optional pause/play button [data-video-toggle], rendered hidden.
 *
 * - With the button: it shows once the script runs and pauses or plays at the visitor's request;
 *   a video that does not loop shows Play when it ends.
 * - Reduced motion, data saver or a slow connection: the poster only; with the button, the video
 *   plays on request.
 * - The video is added only when the card comes near the viewport, plays while at least half of
 *   it is visible (a carousel's overflow clips that, so only visible cards play) and pauses when
 *   it leaves, when the tab is hidden, or while a surrounding marquee is paused.
 * - At most MAX_PLAYING videos play at once; the others keep their poster until a slot frees.
 * - A video that fails to load is removed, so the poster stays.
 * - Copies made by the marquee ([data-marquee-copy]) keep the poster and never load the video.
 */
import { prefersReducedData, prefersReducedMotion, whenVisible } from '@theme/utils';

const MAX_PLAYING = 3;

/** @type {Set<CollectionVideo>} Videos playing now. */
const playing = new Set();
/** @type {Set<CollectionVideo>} Videos that want to play and wait for a free slot. */
const waiting = new Set();

/** Frees an element's slot and offers it to the videos that wait. @param {CollectionVideo} element */
function release(element) {
  waiting.delete(element);
  if (!playing.delete(element)) return;
  for (const next of [...waiting]) {
    if (playing.size >= MAX_PLAYING) break;
    waiting.delete(next);
    next.sync();
  }
}

class CollectionVideo extends HTMLElement {
  connectedCallback() {
    // A marquee copy shows the poster only: drop anything copied from the playing original.
    if (this.closest('[data-marquee-copy]')) {
      this.querySelectorAll('video').forEach((video) => video.remove());
      this.classList.remove('is-playing');
      return;
    }
    this.template = /** @type {HTMLTemplateElement | null} */ (this.querySelector('template[data-video]'));
    this.toggle = /** @type {HTMLButtonElement | null} */ (this.querySelector(':scope > [data-video-toggle]'));
    // Paused at the visitor's request: from the start when they prefer less motion or data.
    this.userPaused = prefersReducedMotion() || prefersReducedData();
    if (!this.template || (this.userPaused && !this.toggle)) return;

    this.near = false;
    this.visible = false;
    this.abort = new AbortController();
    const { signal } = this.abort;
    document.addEventListener('visibilitychange', () => this.sync(), { signal });

    if (this.toggle) {
      this.toggle.addEventListener('click', () => {
        this.userPaused = !this.userPaused;
        this.sync();
      }, { signal });
      this.toggle.hidden = false;
      this.updateToggle();
    }

    // A marquee pauses through its data-paused attribute (its button, out of view, the editor).
    const marquee = this.closest('column-marquee');
    if (marquee) {
      this.marqueeWatch = new MutationObserver(() => this.sync());
      this.marqueeWatch.observe(marquee, { attributes: true, attributeFilter: ['data-paused'] });
    }

    // Near the viewport: from now on the video may load (it is added on its first play).
    whenVisible(this, () => {
      this.near = true;
      this.sync();
    });

    // At least half visible: play; less: pause.
    this.seen = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.sync();
    }, { threshold: 0.5 });
    this.seen.observe(this);
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.abort = undefined;
    this.seen?.disconnect();
    this.marqueeWatch?.disconnect();
    this.video?.pause();
    release(this);
  }

  /** Adds the video from its template, once. @returns {HTMLVideoElement | null} */
  ensureVideo() {
    if (this.video || this.failed || !this.abort) return this.video || null;
    const video = /** @type {HTMLVideoElement | null} */ (this.template?.content.querySelector('video')?.cloneNode(true) || null);
    if (!video) return null;
    // This element decides when to play: the browser must not start it on insertion.
    video.autoplay = false;
    video.muted = true;
    // Decoration: the card's own text names it.
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    const { signal } = this.abort;
    video.addEventListener('playing', () => this.classList.add('is-playing'), { signal });
    // A video that does not loop: at its end the button offers to play it again.
    video.addEventListener('ended', () => {
      this.userPaused = true;
      this.sync();
    }, { signal });
    // A <source> error does not bubble, so listen in the capture phase.
    video.addEventListener('error', () => this.fail(), { capture: true, signal });
    // In the template's place, so an overlay after it stays on top.
    this.template?.before(video);
    this.video = video;
    return video;
  }

  /** Plays or pauses to match the state: near, visible, tab shown, marquee running, not paused by the visitor. */
  sync() {
    if (!this.abort || this.failed) return;
    const marqueePaused = this.closest('column-marquee')?.hasAttribute('data-paused');
    if (this.near && this.visible && !document.hidden && !marqueePaused && !this.userPaused) this.requestPlay();
    else this.stop();
    this.updateToggle();
  }

  /** The button shows the action it will take: Pause while the video should play, Play otherwise. */
  updateToggle() {
    if (!this.toggle) return;
    this.toggle.classList.toggle('is-paused', this.userPaused);
    this.toggle.setAttribute('aria-label', this.toggle.dataset[this.userPaused ? 'labelPlay' : 'labelPause'] || '');
  }

  requestPlay() {
    const video = this.ensureVideo();
    if (!video) return;
    if (!playing.has(this)) {
      if (playing.size >= MAX_PLAYING) {
        waiting.add(this);
        return;
      }
      waiting.delete(this);
      playing.add(this);
    }
    video.play().catch((error) => {
      // Blocked by the browser (such as low power mode): the poster stays. A pause that
      // interrupts the start rejects too, with an AbortError; the state is already right.
      if (error?.name === 'NotAllowedError') {
        this.userPaused = true;
        this.stop();
        this.updateToggle();
      }
    });
  }

  stop() {
    if (this.video && !this.video.paused) this.video.pause();
    release(this);
  }

  /** The video could not load: remove it, so the poster stays. */
  fail() {
    this.failed = true;
    this.stop();
    this.video?.remove();
    this.video = undefined;
    this.classList.remove('is-playing');
    if (this.toggle) this.toggle.hidden = true;
  }
}

if (!customElements.get('collection-video')) customElements.define('collection-video', CollectionVideo);
