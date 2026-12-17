/**
 * <form-guard>: checks the contact form (sections/contact-form.liquid) before it is sent and
 * shows a clear message under each field that needs attention, instead of the browser's bubbles.
 * Each field is a [data-field] wrapper from snippets/contact-field.liquid with an empty
 * .field__error inside. It covers required text, email format, dropdowns, radio buttons, a
 * single checkbox and "at least one" for several checkboxes, which the browser cannot check.
 * Without JavaScript the browser's own checks still run, since novalidate is only set here.
 * A message clears as soon as the field is fixed.
 */
import { config } from '@theme/utils';

class FormGuard extends HTMLElement {
  connectedCallback() {
    this.form = this.querySelector('form');
    if (!this.form) return;
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.form.noValidate = true;
    this.form.addEventListener('submit', (event) => this.onSubmit(event), { signal });
    this.form.addEventListener('input', (event) => this.recheck(event), { signal });
    this.form.addEventListener('change', (event) => this.recheck(event), { signal });
  }

  disconnectedCallback() {
    this.abort?.abort();
  }

  /** @param {SubmitEvent} event */
  onSubmit(event) {
    const fields = /** @type {HTMLElement[]} */ ([...this.form.querySelectorAll('[data-field]')]);
    const invalid = fields.filter((field) => !this.check(field));
    if (!invalid.length) return;
    event.preventDefault();
    this.controls(invalid[0])[0]?.focus();
  }

  /** Clears or updates a message that is showing, once the visitor changes that field. */
  recheck(event) {
    const field = /** @type {Element} */ (event.target).closest('[data-field]');
    if (field instanceof HTMLElement && field.hasAttribute('data-invalid')) this.check(field);
  }

  /** @param {HTMLElement} field @returns {HTMLInputElement[]} */
  controls(field) {
    return [...field.querySelectorAll('input, select, textarea')];
  }

  /**
   * Shows the field's message, or hides it; true when the field is fine.
   * @param {HTMLElement} field
   */
  check(field) {
    const message = this.problem(field);
    const error = field.querySelector('.field__error');
    field.toggleAttribute('data-invalid', Boolean(message));
    for (const control of this.controls(field)) {
      if (message) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
    }
    if (error) {
      error.textContent = message;
      error.hidden = !message;
    }
    return !message;
  }

  /** @param {HTMLElement} field @returns {string} */
  problem(field) {
    const strings = config.strings;
    const type = field.dataset.field;
    const controls = this.controls(field);
    const required = field.hasAttribute('data-required');

    if (type === 'checkbox') {
      if (!required || controls.some((control) => control.checked)) return '';
      return controls.length > 1 ? strings.form_choose : strings.form_checkbox;
    }
    if (type === 'radio') {
      return required && !controls.some((control) => control.checked) ? strings.form_choose : '';
    }

    const control = controls[0];
    if (!control) return '';
    const value = control.value.trim();
    if (required && !value) return type === 'dropdown' ? strings.form_choose : strings.form_required;
    if (value && control.validity.typeMismatch) return type === 'email' ? strings.form_email : control.validationMessage;
    return '';
  }
}

if (!customElements.get('form-guard')) customElements.define('form-guard', FormGuard);
