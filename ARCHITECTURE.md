# Jaipur — architecture plan

## 1. Folder structure

```
assets/        base.css (critical), component CSS, ES module JS, SVG icons
blocks/        theme blocks (product info blocks, text, button, group, accordion, custom liquid…)
config/        settings_schema.json, settings_data.json (presets: Jaipur, Udaipur)
layout/        theme.liquid, password.liquid
listings/      per-preset templates and section groups (Theme Store multi-preset format)
  udaipur/templates/*.json    udaipur/sections/*.json   (Jaipur, the default preset, uses the root templates/ and sections/)
locales/       en.default.json (storefront), en.default.schema.json (editor)
sections/      sections + header-group.json / footer-group.json / overlay-group.json
snippets/      shared partials (shop-card, price, icon, image, facets, cart-items…)
templates/     JSON templates (default = Jaipur preset), gift_card.liquid, customers/*
```

## 2. CSS variable system

Tokens are rendered in `snippets/css-variables.liquid` from theme settings.

| Layer | Variables |
| --- | --- |
| Typography | `--font-heading-family/weight/style`, `--font-body-family/weight/style`, `--font-heading-scale`, `--font-body-scale`, `--heading-letter-spacing`, `--heading-text-transform` |
| Layout | `--site-width`, `--page-margin`, `--section-space`, `--grid-gap`, `--radius-button`, `--radius-input`, `--radius-card` |
| Color (per scheme) | `--color-background`, `--color-foreground`, `--color-muted`, `--color-accent`, `--color-button`, `--color-button-text`, `--color-secondary-button`, `--color-border`, `--color-badge-sale`, `--color-badge-text` |
| Art direction | `--motion-duration` (400ms, small interface changes) and `--reveal-ease` (Smooth reveal); dividers and section borders are 1px lines in the scheme's border color; signup form style (`signup_style`: bordered in Jaipur, underline in Udaipur) styles the one shared `newsletter-form` snippet |

Color schemes use Shopify's `color_scheme_group`; every section has a `color_scheme` setting and outputs `class="color-{{ section.settings.color_scheme }}"`.

Art direction is driven by theme settings, not by duplicated code. Media has square corners in both presets, and dividers are always plain 1px lines.
- `card_layout` (Card style, one `shop-card` snippet for every product card): `simple` (default; keeps `card_style` below), `hover_reveal` (image only until hovered or focused with a mouse or keyboard, then a 1px frame, the second image, a size bar sliding up inside the image bottom and the name, price and swatches (Swatch shape, through --card-swatch-radius), placed by `card_reveal_info_position`: `below` (default) opens a solid panel hanging from the card's bottom edge that covers the top of the next row (shop-card.js moves it onto the image when the section or a clipping box such as a carousel track has no room; carousel tracks keep room for it with padding taken back by a negative margin), `over` shows them over the image just above the bar on the background set by `card_reveal_info_background`; the card is only the image, so the grid gaps alone space the rows; on the image shop-card.js keeps the details and bar within 45% of the image height by leaving out the swatches, then the compare-at price; `card_reveal_name_lines` clamps the name to 1 or 2 lines; no quick view, one image ratio; touch screens show the name, price and swatches below the image and open the sizes with a button; the classes come from `card-reveal-class`) or `editorial` (subtitle from a metafield or the product type; swatches, image arrows and sizes on hover). Both have a Name and price layout setting (side by side or stacked). Touch screens (anything without `(hover: hover) and (pointer: fine)`) always show the name, price, sale badge and one row of swatches below the price (shop-card.js hides swatches that do not fit and counts them in +N), swipe through images and open the sizes with one Sizes button; the sizes open over the card (the image bar, or the name's line on Editorial), so nothing moves. Every bar on the image and the On image details share `--card-bar-background`. The card arrows follow `card_arrow_style`, `card_arrow_background` and `card_arrow_size` (icon 12, 14 or 16px; 44px tap area). `card-swatches` renders the swatch group; `card-sizes` renders the sizes in every style as a form of submit buttons: a click adds that size (in the hovered, else selected, else first available color) through the Ajax Cart API, sold-out sizes are disabled, and products with fewer than two sizes show none. Cards show only the sale badge (`sale-badge`, placed by `badge_sale_position`) and the sold-out label; other badges stay on the product page. The collection list section has its own Card style with the same three looks for collections.
- `card_style` (Simple card layout): `editorial` (hover image swap, overlaid badges, quick add; labelled Overlay) or `minimal` (text below, size list on hover).
- `motion_style`: `image_scroll_zoom` (default, both presets), `smooth_reveal` or `none`; one at a time, no library. `snippets/motion-scripts.liquid` sets `html[data-motion-style]` (`reveal` or `zoom`) and loads `assets/theme-motion.js` (IntersectionObserver, requestAnimationFrame); the animations are CSS keyframes in `base.css` and `section-header.css`. Smooth reveal fades up labels, headings, text and buttons 0.12s apart, unfolds menus (0.45s) and slides drawers and popups (0.4s); Image scroll zoom scales on-screen images from 1, with their section centered, to the `image_zoom_amount` setting (0 to 15%, default 8% in both presets) as it moves away, inside their frames; hover zooms step aside so an image never zooms twice. The slideshow fades only and never zooms; 0% loads no motion script for Image scroll zoom. Prices, forms and Add to cart never wait; content shows without JavaScript and after a 3s failsafe; reduced motion turns it all off.
- Buttons: two styles drawn by `snippets/button.liquid` with the `.button` and `.button--secondary` classes in `base.css`. Primary is filled and its fill changes on hover; Secondary has no fill, a border and a trailing `icon-arrow-long` arrow (`.button__arrow`, Show arrow on secondary buttons) that moves forward on hover and focus (an underline instead when there is no arrow; still under reduced motion). Theme settings > Buttons: `button_height`, `button_radius`, `default_button_style` (Primary, Secondary; Jaipur Primary, Udaipur Secondary), `button_border_width` (1 or 2px, `--button-border-width`) and `secondary_button_arrow`. Every button style select (button block `style`, `view_all_style` in four sections, the collection banner button block, `pagination_button_style`, Shop ready `tab_style` and `shop_now_button_style`, split banner `button_1_style` and `button_2_style`) offers `default`, `primary` and `secondary` with the shared `t:options.button_style.*` labels. Blank and `default` follow the theme setting; any other saved value can only come from a removed style and shows as Secondary. `mode: 'class'` returns only the classes for controls with their own markup (Shop ready tabs). Secondary action buttons (forms, Clear filters, Load more, Previous page) carry no arrow.
- Carousel and slideshow arrows: one button snippet (`arrow-button`) and one stylesheet (`component-arrow-button.css`) serve the featured collection, collection list and slideshow. Each section exposes the same arrow settings (button style, shape, size, icon, background and border colors, border width); `arrow-button-style` writes the color variables.
- Header section `layout`: `center_mega` (centered logo, mega menu with image tiles) or `left_drawer` (left logo, minimal links, slide-in drawer).

## 3. JS strategy

- No dependencies. Custom elements in ES modules, wired through one import map in `theme.liquid`.
- `assets/announcement.js` (announcement bar, loaded only when it rotates or shows a timer): `announcement-rotator` (one message at a time; holds on hover, focus, hidden tab, theme editor and its pause and play button; starts paused with reduced motion) and `bar-timer` (time-left text with `aria-live="off"`, one status announcement when the countdown ends).
- `assets/theme.js` (global, ~4 KB): `window.Theme` config, `<dialog>` helpers (`modal-opener`, `theme-dialog`), cart count live region.
- `assets/utils.js`: `debounce`, `fetchSections` (Section Rendering API), `trapFocus` fallback, `announce`.
- Each section loads only its own module via `<script src="…" type="module" defer>`:
  `header.js`, `cart.js`, `buy-form.js`, `option-picker.js`, `media-viewer.js`, `search-suggestions.js`,
  `product-editorial.js` (main product, Editorial layout only: moves the description and the collapsible and drawer rows,
  marked `data-editorial-place`, into the area under the gallery; a MutationObserver repeats it for blocks the editor adds;
  without JavaScript they stay in the details column),
  `quick-add.js`, `shop-card.js` (product card: gallery, swatches, size list toggle, size quick add), `facets.js` (filtering, sorting, load more and the toolbar's View column numbers, kept for the visit), `carousel.js`, `viewed-products.js`, `recommendations.js`, `lookbook.js`, `slider.js`, `marquee.js`, `poster-media.js`, `video-stage.js` (video section: autoplay, play/pause and sound buttons for uploaded, YouTube and Vimeo videos), `faq-accordion.js` (FAQ section: smooth opening and closing of the native question rows), `form-guard.js` (contact form: a clear message under each field before sending, including required dropdowns, radio buttons and checkboxes), `page-top.js` (back to top button, Theme settings; rises above fixed bars and chat buttons), `signup-dialog.js` (newsletter pop-up, Theme settings; delay, days before showing again, never after signup), `read-more.js`, `shop-ready.js` (Shop ready section: a four-column layout (heading and text, main image, tabs with description and Shop now, thumbnail strip with arrows; 20, 40, 24 and 12 parts) that stacks to heading and text, tabs, image, strip below 1200px. Each tab renders one group per column (`data-tab-group`); the tab text group (description and Shop now) is the tab panel and the image group keeps the active product. A three-slot strip (previous, active, next) scrolls natively with snapping; arrows, thumbnail clicks, swipes and arrow keys move one product without looping. The main image switches only after the new image has decoded, with no transition. Layout settings are presets, not numbers: image column width (Narrow, Medium, Wide), column gap (Small, Medium, Large) and content position pick modifier classes; side space is the theme's page margin (`.site-width`) and top and bottom spacing come from `.section` like every other section.) The section has no product form: the main image links to the product, and the active product's title and price sit under it (the stage height leaves room for them on the screen). Its arrows use the existing `icon-arrow-chevron` and `icon-arrow-long` snippets.
- Below-the-fold features start on `IntersectionObserver` (recommendations, recently viewed) or user interaction (quick add, search).
- Budget: < 50 KB JS on first load of any template (uncompressed source).

## 4. Performance plan

- One critical stylesheet (`base.css`) preloaded; section CSS loaded inside the section, so pages pay only for what they render.
- Only the primary body font is preloaded; heading font uses `font_display: swap`.
- LCP: first section's first image is eager and high priority; everything else lazy; all images carry width/height.
- Header and announcement bar reserve height through CSS variables; no CLS from injected banners.

## 5. Design tokens (premium pastel)

All values are color-scheme or theme settings, so merchants can change them.

### Jaipur preset (default) — soft rose, warm
| Scheme | Background | Text | Muted | Accent / CTA | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 Ivory | `#FBF6F1` | `#3A2A2C` (12.6:1) | `#6E5B5D` (5.9:1) | `#9E4A56`, white label 5.9:1 | Default |
| 2 Blush | `#F4DCD6` | `#3A2A2C` | `#6E5B5D` (4.8:1) | `#8A3D49` (5.6:1) | Surface |
| 3 Peach | `#F6D5B8` | `#3A2A2C` | `#644F52` (5.4:1) | `#8A3D49` (5.3:1) | Surface |
| 4 Deep rose | `#9E4A56` | `#FFFFFF` | `#F8E9E6` | white button, rose label | Inverse |
| 5 Plum | `#3A2A2C` | `#FBF6F1` | `#D9C9C5` | dusty pink accent (7.5:1) | Inverse |

Lines `#E6D3CC` and dusty pink `#E8B4B8` are decorative only.
Type: Bodoni Moda 400 headings, DM Sans 400/500 body, scale 1.333, 1px dividers, 2px corners.

### Udaipur — soft lake, cool
| Scheme | Background | Text | Muted | Accent / CTA | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 Pearl | `#FAF9F7` | `#2B3440` (12.0:1) | `#5D6773` (5.5:1) | `#2F4858`, white label 9.6:1 | Default |
| 2 Mist | `#DCE8EE` | `#2B3440` | `#4E5864` (5.8:1) | `#2F4858` (7.7:1) | Surface |
| 3 Sage | `#D5E0D3` | `#2B3440` | `#4E5864` (5.3:1) | `#2F4858` (7.1:1) | Surface |
| 4 Lavender | `#E4DDEF` | `#2B3440` | `#4E5864` (5.5:1) | `#2F4858` (7.3:1) | Surface |
| 5 Lake | `#2F4858` | `#FFFFFF` | `#D6DEE4` | champagne accent (4.8:1) | Inverse |

Lines `#DDE3E6` and champagne `#C9B58A` are decorative only.
Type: Cormorant 300 headings, Jost 400/500 body, Cormorant italic accent, scale 1.2 at 125%, 1px dividers, 0px corners, slow fades.

### Typography tokens
`--text-xs|s|m|l` and `--heading-s|m|l|xl|2xl` are computed in Liquid from base size x ratio^n,
then output as `clamp(mobile, fluid, desktop)` between 375px and 1440px viewports.
Other tokens: `--line-height-heading|body|tight`, `--heading-letter-spacing`,
`--label-letter-spacing`, `--label-text-transform`, `--font-heading|body|accent-*`.

## 6. Structural differences between presets

| Area | Jaipur | Udaipur |
| --- | --- | --- |
| Header | Logo top center, mega menu with image tiles below, marquee announcement | Logo left, menu centered, static announcement |
| Home order | Marquee → full-width hero → collection list (grid) → featured collection (4 col) → lookbook → testimonials → image with text → newsletter | Full-bleed hero (Editorial, two images) → rich text (Editorial) → asymmetric image with text → scrolling images (Editorial) → featured collection (3 col) → shop ready → video → multicolumn → lookbook → newsletter |
| Product card | Image swap on hover, badges overlaid, quick add button | Text below, no overlay, available sizes revealed on hover |
| Product page | Layout style Classic, Page width: gallery with thumbnails left, dense info stack | Layout style Editorial, Full width (24px side padding), 1 image row, Adapt to image: two images per view, sticky details, description and rows below |
| Collection | Banner header, filter drawer, 4 columns, page numbers | Editorial header, filter drawer, 3 columns, load more |
| Footer | 4 columns, top border, Blush scheme, denser preset spacing | Same columns layout on preset tokens: more space and wider gaps, lighter heading weight, wider label tracking, Pearl scheme, no border |

## 7. Main product: Layout style, Section width and Drawer row

- **Layout style** (`layout_style`): Classic (default; older saved sections stay Classic) or Editorial. Settings that only
  apply to one style use `visible_if`. The section has 37 settings (Theme Check allows 40), because the gallery arrows'
  look now follows Theme settings, then Carousel arrows (`arrow_settings: settings` in `snippets/gallery-frame.liquid`);
  the featured product section keeps its own arrow settings.
- **Section width** (`section_width`, `full_width_padding`): Page width uses `.site-width`; Full width uses
  `.main-product__full`, whose side padding (0 to 80px, three quarters below 990px through `--space-scale`) stands in for
  `--page-margin` inside the section, so the mobile edge-to-edge rules follow it. The full-screen viewer keeps the theme's
  page margin.
- **Editorial** (`main-product--editorial`, `gallery--editorial`): the gallery is a scroll-snap slider of
  `--gallery-per-page` images (1 on phones; 2 from 768px, or 4 with Image rows 2, filled row by row with
  `grid-auto-flow: column dense` and `:nth-child(… of :not([hidden]))`). Every frame has one shape
  (`snippets/gallery-shape.liquid`): Adapt to image keeps each image whole in a 4:5 frame and never larger than its file
  (`--media-max`), the other ratios crop; a frame is never taller than the screen. Under the slider,
  `snippets/gallery-pager.liquid` renders the thumbnail row (active one marked by the Shop ready 1px short line) and the
  icon-only theme arrows around a "1 / 6" page counter with a polite status line; phones show `snippets/gallery-dots.liquid`
  dots in a window of seven. `media-viewer.js` pages instantly (no fade), follows swipes and trackpads through the scroll
  position, keeps the color filter and jumps to the selected variant's media. Desktop (1200px and up): gallery 62 parts,
  sticky details 38; `<product-editorial>` (after the grid, so the sticky details stop above it) holds the description
  with a label and the rows at 50/50 from 768px.
- **Drawer row** (`blocks/_product-drawer-row.liquid`): the collapsible row's settings (without Open by default) and look,
  with a chevron; it opens the theme's `<dialog class="drawer">` (theme.js: open, focus return, editor select and
  deselect; the browser: focus trap and Escape; base.css: scroll lock, 30rem wide, full width on phones, slide-in under
  Smooth reveal). Content comes from `snippets/product-row-content.liquid`, shared with the collapsible row. Without
  JavaScript the content shows under the row.

## 8. Layout style naming and the final section changes

- **Naming.** Every section with two layouts has a `layout_style` select, values `classic` (default, the original look,
  so older saved sections stay as they were) and `editorial`, labeled with the shared keys `t:labels.layout_style` and
  `t:options.layout_style.classic|editorial`; the info sentence is the section's own
  (`sections.<name>.settings.layout_style.info`). Settings for one style only use `visible_if`. Sections with it: main
  product, hero, rich text and scrolling text. Other "style" settings (card style, button and tab styles, the header's
  menu style) pick a look, not a layout, and keep their names.
- **No zoom.** The slideshow changes slides with an opacity fade only (`slide-fade`; none under reduced motion). The hero
  is skipped by Image scroll zoom (`ZOOM_SKIP` in `assets/theme-motion.js`); the setting still zooms other images.
- **Hero Editorial** (`hero--editorial`): `.hero__pair` holds two `.hero__half` frames, each a `snippets/hero-media.liquid`
  with the overlay, and `--hero-gap` (Gap between images) between them; phones stack them in the hero's height. With one
  image (`hero--single`) the other half shows the color scheme (hidden on phones) and the copy keeps to one half: a
  center position moves to the empty half, and copy over the empty half takes the scheme's colors
  (`hero__overlay--plain`). Adapt to image uses `snippets/hero-pair-ratio.liquid`.
- **Rich text Editorial** (`rich-text__inner--editorial`): from 990px a two-track grid (30rem and 36rem at most); the first
  heading block spans the rows on the left (found with `:has()`, as theme blocks report no type in Liquid), the other
  blocks fill the right in order, `--rows` comes from the block count and a last `1fr` row takes extra height. Column
  spacing sets `justify-content` (space between or around). One column of 44rem below 990px.
- **Scrolling text Editorial** (`marquee--images`, `snippets/marquee-images.liquid`): image blocks in one height (160,
  240 or 320px; 62.5% on phones) and their own shapes, repeated until a track is wider than 4000px, plus an aria-hidden
  copy, moving with the existing `marquee-scroll` keyframes (reversed for Right). Scroll duration is scaled by the
  track's length so the pace stays the same. Only the first set is read and focusable; hover (setting) and focus pause
  it. Neither style has a pause button. Reduced motion: the first set as a centered row that scrolls by hand. Fewer than two
  image blocks: an editor-only note.
- **Image with text Content position** (`content_position`): Automatic (default, no class: middle, or bottom with
  Offset), Top, Middle or Bottom set the copy's `align-self` from 990px; Content alignment stays the horizontal part.
- **Removed:** the divider section, and the Shop ready product form (see section 3).
