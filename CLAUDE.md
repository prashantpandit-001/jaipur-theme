# CLAUDE.md — Jaipur theme rules

These rules apply to every change in this repository. Read them before editing.

## Project
- Shopify Online Store 2.0 theme "Jaipur", built for the Shopify Theme Store.
- Base: Shopify Skeleton Theme only. All other code is original.
- Two presets that differ in structure: **Jaipur** (bold, editorial) and **Udaipur** (calm, airy, luxurious).
  Theme Store rule 18: one preset must take the theme name, so the default preset is named "Jaipur".
- Dev store: `mirage-dev-jtssf8la.myshopify.com`. Preview with `shopify theme dev --store mirage-dev-jtssf8la.myshopify.com`.
  Test pushes only with `shopify theme push --unpublished`. Never use `--live`; never overwrite the published theme.
- Source of truth for compliance: `REQUIREMENTS-CHECKLIST.md`. Architecture: `ARCHITECTURE.md`.

## Hard rules
1. 100% original code. Never copy from the reference themes in ./reference/ or from any other theme.
2. No designer credits, personal links, affiliate links or marketing material in theme files.
3. No jQuery or heavy libraries. Vanilla JS, custom elements, ES modules, import map, Section Rendering API.
   Load JS only in the sections that need it (`<script type="module">` inside the section).
4. All user-facing text comes from `locales/*.json` (storefront) and `locales/*.schema.json` (editor, `t:` keys).
   No hard-coded strings in Liquid or JS. JS reads strings from `window.Theme.strings` (rendered from locales).
5. `shopify theme check` must pass with 0 errors and 0 warnings before every commit.
6. No fake reviews, fake urgency, fake brands, or real brand logos.
7. No secrets, tokens or `.env` files.
8. Settings copy: sentence case, American English, no ampersands, Theme Store terminology
   (heading, subheading, slideshow, home page, signup, main menu, footer menu, social media icons).

## Design direction (premium pastel)
- Elegant, calm, photography-first. Restraint: fewer elements, more space, better type.
- Pastels are for backgrounds and surfaces only. Text is deep; CTAs use the rich accent.
  Never light text on pastel; never pastel for small text. Decorative colors never carry text.
- Every text/background pair in every color scheme must pass 4.5:1 (3:1 for large text and
  input borders). Input borders use the scheme's muted color.
- 1px dividers, no heavy shadows, no emojis, 1.5px-stroke icons, 300-500ms hovers,
  image zoom max 1.03, underline-grow links, 4:5 product imagery, 12-column grid, page width set by Page width (70 to 100% of the screen minus the page margins, no fixed limit).
- Typography is fully token driven: never hard-code font-size, font-family or line-height.
  Use `--text-xs|s|m|l`, `--heading-s|m|l|xl|2xl`, `--line-height-*`, `--label-*` from
  `snippets/css-variables.liquid`. Sections with text expose heading size (S/M/L/XL),
  text size (S/M/L), alignment and heading tag. Exception (owner decision 2026-12-22): Shop ready has no
  text size setting; its product and tab text is fixed at `text-m`.
- Two-layout sections: setting id `layout_style`, values `classic` (default, the original look) and `editorial`, with the
  shared keys `t:labels.layout_style` and `t:options.layout_style.*` (main product, hero, rich text, scrolling text).
- No zoom animations: the slideshow fades only, and Image scroll zoom skips the hero.
- Section settings: Theme Check allows at most 40 per section (`ExcessiveSettingsCount`). Main product has 37; its
  gallery arrows follow Theme settings, then Carousel arrows (owner decision 2026-12-22).

## Research material
- `reference/` holds private market research. It is git-ignored and Shopify-ignored.
  Never commit it, never copy code, markup, naming or layouts from other themes, and never
  name other themes or their authors in theme files, docs or commit messages.

## Code conventions
- CSS: native CSS only (no Sass). Global tokens in `snippets/css-variables.liquid`; base styles in `assets/base.css`;
  component/section CSS in `assets/<name>.css`, loaded by the section that renders it.
- Animations use `transform`/`opacity` only and are disabled under `prefers-reduced-motion: reduce`.
- Images: `image_url` + `image_tag` with `widths`, `sizes`, width/height. Only the LCP image gets
  `loading: 'eager'` and `fetchpriority: 'high'` (use `section.index == 1` logic); everything else is lazy.
- Accessibility: WCAG 2.1 AA. Native `<dialog>` for drawers/modals with focus restore, `aria-live` regions,
  visible `:focus-visible`, 44px touch targets, labelled controls.
- JS files are unminified ES modules in `assets/`, mapped through the import map in `layout/theme.liquid`.
- Naming (set by the originality audits of 2026-12-08 and 2026-12-12; keep it): custom elements use our own names
  (`buy-form`, `option-picker`, `media-viewer`, `cart-panel`, `cart-lines`, `slide-rail`,
  `search-suggestions`, `quantity-stepper`, `collection-tabs`, `poster-media`, `recommended-products`, `viewed-products`,
  `shop-card`, `ambient-video`, `video-stage`, `faq-accordion`, `form-guard`, `page-top`, `signup-dialog`, `shop-ready`,
  `product-editorial`);
  storefront events use the `theme:` namespace (`theme:cart-add`, `theme:cart-updated`,
  `theme:cart-open`, `theme:cart-close`, `theme:cart-refresh`, `theme:variant-change`);
  asset and snippet files follow the element names (`buy-form.js`, `option-picker.js`, `media-viewer.js`,
  `poster-media.js`, `quantity-stepper.js`, `search-suggestions.js`, `viewed-products.js`, `shop-ready.js`, `shop-card.liquid`, `product-editorial.js`, `marquee-images.liquid`,
  `hero-pair-ratio.liquid`);
  product gallery parts live in `gallery-frame.liquid` with `gallery-pager.liquid`, `gallery-dots.liquid` and `gallery-shape.liquid`;
  collapsible and drawer rows share `product-row-content.liquid`; drawers reuse `<dialog class="drawer">` and theme.js;
  arrow icons come from the existing `snippets/icon-arrow-chevron.liquid` and `snippets/icon-arrow-long.liquid`
  (24 x 24, 1.5px stroke in currentColor; rotate them with CSS for other directions);
  buttons always come from `snippets/button.liquid` (two styles, Primary and Secondary, with Theme default in every style select);
  swatches always come from `snippets/swatch.liquid` and `.swatch` in base.css, shaped by the Swatch style theme setting;
  component classes include `buy-actions`, `cart-line`, `shipping-goal`, `gallery-frame`, `stepper`;
  element ids are kebab-case; the main landmark is `#main-content`; the page container is `.site-width`.
  Before adding a name, check it does not match the private reports in ./reference/.
- Never rename section files, block files or setting ids casually: saved templates and settings
  on the test theme depend on them.

## Standing rules (summary)
1. Original code only: Skeleton base plus our own work. Never copy or name other themes.
2. Work on `main` only. Never force-push or rewrite history.
3. Push to the unpublished test theme #190496374877 only, code files only. Never `--live`.
4. `shopify theme check` must show 0 errors and 0 warnings before every commit.
5. Use Conventional Commits.
6. No fake urgency, fake reviews, fake brands or real brand logos.
7. No app-like features (wishlists, Instagram feeds, cart discount code fields).
8. All text comes from locales.

## Test theme
- Push code files only to the unpublished test theme #190496374877 with `--nodelete --only <file>`.
  Never push `config/settings_data.json` or `templates/*.json` there: the owner edits them in the editor.
- See HANDOFF.md for the current status, known bugs, next 5 tasks and daily commands. Old copies of renamed files can stay on the test theme because of `--nodelete`; they are not rendered.

## Git
- Work directly on `main` (owner decision). Push with `git push origin main` at the end of each phase.
- Never force-push or rewrite published history.
- Conventional Commits (`feat:`, `fix:`, `perf:`, `a11y:`, `docs:`, `chore:`, `refactor:`, `style:`).
- Run theme check before each commit. Push at the end of each phase.
- Do not change git config or remotes.
