/**
 * <product-editorial>: the lower area of the Editorial product layout. Moves the description and
 * the collapsible and drawer rows (blocks marked data-editorial-place) out of the details column
 * into its two columns ([data-editorial-slot]), in block order. It repeats this whenever the
 * details column changes, so blocks the theme editor adds or renders again land here too; a
 * section the editor renders again starts over with a new element. Variant changes replace only
 * the [data-update-key] regions (option-picker.js), wherever they sit, so nothing moves back.
 * Without JavaScript the blocks stay in the details column and the CSS hides this empty area.
 */
class ProductEditorial extends HTMLElement {
  connectedCallback() {
    this.source = this.closest('[data-product-root]')?.querySelector('.main-product__blocks') || null;
    if (!this.source) return;
    this.place();
    this.watcher = new MutationObserver(() => this.place());
    this.watcher.observe(this.source, { childList: true });
  }

  disconnectedCallback() {
    this.watcher?.disconnect();
  }

  /** Moves each marked block (with its block wrapper) to the slot it names. */
  place() {
    if (!this.source) return;
    for (const item of [...this.source.children]) {
      const block = item.matches('[data-editorial-place]') ? item : item.querySelector(':scope > [data-editorial-place]');
      const slot = block ? this.querySelector(`[data-editorial-slot="${block.getAttribute('data-editorial-place')}"]`) : null;
      slot?.append(item);
    }
  }
}

if (!customElements.get('product-editorial')) customElements.define('product-editorial', ProductEditorial);
