/**
 * <faq-accordion>: smooth opening and closing for the native <details> rows inside it (the FAQ
 * section, sections/collapsible-content.liquid). The rows stay native, so keyboard use (Tab,
 * Enter, Space), screen readers, find in page and no-JavaScript visitors work as usual; this only
 * animates the answer's height, bottom padding and opacity; the plus turns back as it starts to close
 * (data-closing). Under reduced motion the rows open at once.
 */
import { prefersReducedMotion } from '@theme/utils';

const DURATION = 350;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

class FaqAccordion extends HTMLElement {
  connectedCallback() {
    this.abort = new AbortController();
    this.addEventListener('click', (event) => this.onClick(event), { signal: this.abort.signal });
  }

  disconnectedCallback() {
    this.abort?.abort();
  }

  /** @param {MouseEvent} event */
  onClick(event) {
    const summary = /** @type {Element} */ (event.target).closest('summary');
    const details = summary?.parentElement;
    if (!(details instanceof HTMLDetailsElement) || details.parentElement !== this) return;
    const content = /** @type {HTMLElement | null} */ (summary?.nextElementSibling ?? null);
    if (!content || prefersReducedMotion()) return;
    event.preventDefault();
    if (details.dataset.closing !== undefined || !details.open) this.open(details, content);
    else this.close(details, content);
  }

  /** @param {HTMLDetailsElement} details @param {HTMLElement} content */
  open(details, content) {
    this.running(content)?.cancel();
    delete details.dataset.closing;
    details.open = true;
    const height = content.offsetHeight;
    const padding = getComputedStyle(content).paddingBlockEnd;
    content.animate(
      [
        { height: '0px', paddingBlockEnd: '0px', opacity: 0, overflow: 'hidden' },
        { height: `${height}px`, paddingBlockEnd: padding, opacity: 1, overflow: 'hidden' },
      ],
      { duration: DURATION, easing: EASE },
    );
  }

  /** @param {HTMLDetailsElement} details @param {HTMLElement} content */
  close(details, content) {
    this.running(content)?.cancel();
    details.dataset.closing = '';
    const padding = getComputedStyle(content).paddingBlockEnd;
    const animation = content.animate(
      [
        { height: `${content.offsetHeight}px`, paddingBlockEnd: padding, opacity: 1, overflow: 'hidden' },
        { height: '0px', paddingBlockEnd: '0px', opacity: 0, overflow: 'hidden' },
      ],
      { duration: DURATION, easing: EASE, fill: 'forwards' },
    );
    animation.onfinish = () => {
      details.open = false;
      delete details.dataset.closing;
      animation.cancel();
    };
  }

  /** @param {HTMLElement} content */
  running(content) {
    return content.getAnimations()[0];
  }
}

if (!customElements.get('faq-accordion')) customElements.define('faq-accordion', FaqAccordion);
