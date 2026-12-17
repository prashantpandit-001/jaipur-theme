/**
 * <video-stage>: the video section's player (sections/video.liquid). Supports a Shopify-hosted
 * video (with an optional mobile video) or a YouTube or Vimeo link.
 * - Autoplay (data-autoplay): starts muted and looping once the section is on screen. Under
 *   reduced motion, or when the browser refuses to start it, the cover image stays with its
 *   centered play button instead.
 * - Without autoplay the cover image shows with a play button; a click starts the video with sound,
 *   once through.
 * - The video pauses while the section is off screen and carries on when it comes back, unless
 *   the visitor paused it.
 * - Play/pause and sound buttons ([data-video-toggle], [data-video-sound]) change their icon and
 *   label with the state (is-playing, is-muted on the element). YouTube and Vimeo get the same
 *   commands through their players' message interface, so no player script loads; the cover
 *   stays over their start screen until they report playing, and if they never start, their own
 *   controls take over (is-player-controls). With both buttons off (data-native-controls), the
 *   player's own controls show.
 * - The video is only added when it starts, so nothing heavy loads up front. Inline on iPhone
 *   (playsinline). A section reloaded in the theme editor starts again with fresh listeners.
 */
import { prefersReducedMotion } from '@theme/utils';

const MOBILE = '(max-width: 749px)';
const ORIGINS = { youtube: 'https://www.youtube-nocookie.com', vimeo: 'https://player.vimeo.com' };

class VideoStage extends HTMLElement {
  connectedCallback() {
    this.source = this.dataset.source || 'none';
    if (this.source === 'none') return;
    this.media = /** @type {HTMLElement | null} */ (this.querySelector('[data-video-media]'));
    this.startButton = /** @type {HTMLButtonElement | null} */ (this.querySelector('[data-video-start]'));
    this.toggleButton = /** @type {HTMLButtonElement | null} */ (this.querySelector('[data-video-toggle]'));
    this.soundButton = /** @type {HTMLButtonElement | null} */ (this.querySelector('[data-video-sound]'));
    this.native = this.hasAttribute('data-native-controls');
    /** @type {HTMLVideoElement | HTMLIFrameElement | null} */
    this.player = null;
    /** The visitor (or autoplay) wants the video playing; pausing off screen keeps this. */
    this.wanted = false;
    this.muted = true;
    this.onScreen = false;
    /** Timer that lifts the cover once YouTube has reported playing. */
    this.revealing = 0;
    this.autostart = this.hasAttribute('data-autoplay') && !prefersReducedMotion();

    this.abort = new AbortController();
    const { signal } = this.abort;
    this.startButton?.addEventListener('click', () => this.start(false), { signal });
    this.toggleButton?.addEventListener('click', () => (this.wanted ? this.pause() : this.play()), { signal });
    this.soundButton?.addEventListener('click', () => this.setMuted(!this.muted), { signal });
    window.addEventListener('message', (event) => this.onMessage(event), { signal });
    this.observer = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      this.sync();
    });
    this.observer.observe(this);
    // Embedded players are 16:9: sized to cover the frame, whatever shape the text gives it.
    if (this.source !== 'hosted') {
      this.resizer = new ResizeObserver(() => this.fitEmbed());
      this.resizer.observe(this);
    }
    this.render();
  }

  fitEmbed() {
    const { width, height } = this.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.max(width / 16, height / 9);
    this.style.setProperty('--embed-width', `${Math.ceil(scale * 16)}px`);
    this.style.setProperty('--embed-height', `${Math.ceil(scale * 9)}px`);
  }

  disconnectedCallback() {
    this.abort?.abort();
    this.observer?.disconnect();
    this.resizer?.disconnect();
    if (this.player instanceof HTMLVideoElement) this.player.pause();
  }

  /**
   * Adds the player: muted and looping for autoplay, with sound and once through after a click.
   * @param {boolean} auto
   */
  start(auto) {
    if (this.player || !this.media) return;
    const mobile = window.matchMedia(MOBILE).matches && this.querySelector('template[data-video="mobile"]');
    const template = /** @type {HTMLTemplateElement | null} */ (mobile || this.querySelector('template[data-video="default"]'));
    const node = template?.content.firstElementChild?.cloneNode(true);
    if (!(node instanceof HTMLVideoElement || node instanceof HTMLIFrameElement)) return;

    this.muted = auto;
    if (node instanceof HTMLVideoElement) {
      node.muted = auto;
      node.loop = auto;
      node.playsInline = true;
      node.controls = this.native;
      // The first frame that plays hides the cover (some browsers are late with "playing").
      const ready = () => node.currentTime > 0 && this.classList.add('is-ready');
      node.addEventListener('playing', ready, { signal: this.abort?.signal });
      node.addEventListener('timeupdate', ready, { signal: this.abort?.signal });
      node.addEventListener('ended', () => {
        this.wanted = false;
        this.render();
      });
      node.addEventListener('volumechange', () => {
        this.muted = node.muted;
        this.render();
      });
    } else {
      const url = new URL(node.src);
      if (this.source === 'youtube') {
        url.searchParams.set('mute', auto ? '1' : '0');
        if (auto) url.searchParams.set('loop', '1');
        else url.searchParams.delete('playlist');
      } else {
        url.searchParams.set('muted', auto ? '1' : '0');
        url.searchParams.set('loop', auto ? '1' : '0');
      }
      node.src = url.toString();
      node.addEventListener('load', () => {
        // YouTube answers commands, and reports its state, once it knows someone is listening.
        if (this.source === 'youtube') this.post({ event: 'listening', id: 1, channel: 'widget' });
        else this.post({ method: 'addEventListener', value: 'play' });
        // The cover stays over the player's own start screen until it reports playing. With the
        // player's controls it goes at once. If the player does not start (a browser that blocks
        // it), its own controls take over, so the visitor can always start it.
        if (this.native) this.classList.add('is-ready');
        else {
          window.setTimeout(() => {
            if (this.player !== node || this.revealing || this.classList.contains('is-ready')) return;
            this.classList.add('is-ready', 'is-player-controls');
          }, 4000);
        }
        this.last = undefined;
        this.sync();
      }, { once: true });
    }

    const hadFocus = this.startButton?.matches(':focus');
    this.player = node;
    this.wanted = true;
    this.last = 'play';
    this.media.append(node);
    this.classList.add('is-started');
    this.render();
    if (hadFocus) (this.toggleButton ?? node).focus();
    this.sync();
  }

  /** Autoplay that the browser refused: back to the cover and its play button. */
  fallBack() {
    this.player?.remove();
    this.player = null;
    this.autostart = false;
    this.wanted = false;
    this.classList.remove('is-started', 'is-ready');
    this.render();
  }

  play() {
    this.wanted = true;
    this.sync();
    this.render();
  }

  pause() {
    this.wanted = false;
    this.sync();
    this.render();
  }

  /** Plays while wanted and on screen; otherwise pauses. Autoplay starts on first sight. */
  sync() {
    if (!this.player) {
      if (this.autostart && this.onScreen) this.start(true);
      return;
    }
    const command = this.wanted && this.onScreen ? 'play' : 'pause';
    const player = this.player;
    if (player instanceof HTMLVideoElement) {
      if (command === 'pause') player.pause();
      else if (player.paused) {
        // Only a refusal sends autoplay back to the cover; a play interrupted by a pause (the
        // section scrolled away while loading) is not one.
        player.play().catch((/** @type {DOMException} */ error) => {
          if (error?.name !== 'NotAllowedError' || this.player !== player) return;
          if (this.muted && !this.classList.contains('is-ready')) this.fallBack();
        });
      }
      return;
    }
    if (command === this.last) return;
    this.last = command;
    if (this.source === 'youtube') this.post({ event: 'command', func: command === 'play' ? 'playVideo' : 'pauseVideo', args: [] });
    else this.post({ method: command });
  }

  /**
   * YouTube and Vimeo report back: once the video really plays, the cover goes.
   * @param {MessageEvent} event
   */
  onMessage(event) {
    const frame = this.player instanceof HTMLIFrameElement ? this.player : null;
    if (!frame || event.source !== frame.contentWindow) return;
    let data;
    try {
      data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    } catch {
      return;
    }
    // YouTube: playerState 1 is playing; on touch screens it lays its title and buttons over the
    // first seconds, so the cover stays a little longer. Vimeo: the play event it was asked for.
    if (this.source === 'youtube' && data?.info?.playerState === 1 && !this.revealing) {
      this.revealing = window.setTimeout(() => this.classList.add('is-ready'), 4000);
    } else if (this.source === 'vimeo' && data?.event === 'play') {
      this.classList.add('is-ready');
    }
  }

  /** @param {boolean} muted */
  setMuted(muted) {
    this.muted = muted;
    const player = this.player;
    if (player instanceof HTMLVideoElement) {
      player.muted = muted;
    } else if (this.source === 'youtube') {
      this.post({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] });
    } else {
      this.post({ method: 'setMuted', value: muted });
      if (!muted) this.post({ method: 'setVolume', value: 1 });
    }
    this.render();
  }

  /** @param {object} message */
  post(message) {
    const frame = this.player instanceof HTMLIFrameElement ? this.player : null;
    const origin = ORIGINS[/** @type {'youtube' | 'vimeo'} */ (this.source)];
    if (frame && origin) frame.contentWindow?.postMessage(JSON.stringify(message), origin);
  }

  /** State classes, button labels and the play button over the cover. */
  render() {
    this.classList.toggle('is-playing', this.wanted);
    this.classList.toggle('is-muted', this.muted);
    const labels = this.dataset;
    const toggleLabel = this.wanted ? labels.labelPause : labels.labelPlay;
    if (toggleLabel) this.toggleButton?.setAttribute('aria-label', toggleLabel);
    const soundLabel = this.muted ? labels.labelSoundOn : labels.labelSoundOff;
    if (soundLabel) this.soundButton?.setAttribute('aria-label', soundLabel);
    if (this.startButton) this.startButton.hidden = Boolean(this.player) || this.autostart;
  }
}

if (!customElements.get('video-stage')) customElements.define('video-stage', VideoStage);
