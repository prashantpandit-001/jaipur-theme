# Changelog

All notable changes to the Jaipur theme. Versions follow `theme_version` in
`config/settings_schema.json`.

## 1.0.0 (unreleased)

<!-- INPUT NEEDED: release date, once the theme is approved. -->

First release.

### Added
- Two presets: Jaipur (bold and editorial) and Udaipur (calm, airy and luxurious).
- Home page sections: hero, slideshow, split banner, collection list, featured collection,
  featured collection tabs, shop ready (featured looks with tabs, a thumbnail strip and add to cart), featured product, image with text, lookbook, multicolumn, testimonials,
  scrolling text, video, rich text, collapsible content, email signup, blog posts, divider,
  custom section, custom Liquid and apps.
- Product page: variant picker with swatches, buy buttons, size chart, pickup availability,
  inventory, social proof, collapsible rows, complementary products, share links, gallery
  filtered by color, product recommendations and recently viewed products.
- Collection and search pages: filters (horizontal dropdowns or a filter drawer), sorting,
  promotional tile and three product card styles, including Hover reveal with the info below
  the image or on it.
- Header with mega menu blocks, predictive search and a cart drawer or cart page.
- Newsletter pop-up, back to top button, color schemes and right-to-left language support.

### Changed (pre-release audit)
- One token for the space between pagination dots, `--pagination-dot-gap` (6px), used by every
  dot set: carousels (was 18px), slideshow dots style (was 28px), product gallery (was 24 to 38px)
  and product cards (already 6px). Dot size, colors, active style and position are unchanged; each
  dot keeps a 44px tap area without adding visual space.
- Shop ready on phones: dots under the main image and swipe on the image replace the thumbnail strip
  and its arrows; a "3 / 12" counter appears from 8 products. Tablet and desktop are unchanged.
- Removed an unused announcement bar setting, unused import map entries, unused script strings
  and unused translation keys.
- Event listeners on quick add buttons and deferred media are removed with their element.
- Share links and video embeds use protocol-relative URLs.
- Footer copyright links have a 24px tall tap area, with no change in how they look.
- The price slider's range inputs have labels.
- Deferred section stylesheets are switched on by `theme.js` instead of inline `onload`
  handlers, with the same loading speed.
- Rewrote the README and added merchant documentation in `docs/`.

### Shop ready
- Product details sit under the heading: the product title, a variant picker (buttons or dropdown),
  price with compare-at and unit price, Add to cart and an optional short description. The title
  and price under the main image are removed.
- Sold-out option values are crossed out and cannot be picked; sold-out products show a disabled
  Sold out button. The variant's own image is shown when it has one.
- Desktop uses four columns (details, image, tabs, thumbnails) with settings for column widths,
  gaps, padding and vertical alignment, plus separate tablet and mobile spacing.
- New settings: Tab style, Shop now button style and Add to cart button style (primary,
  secondary or tertiary), Image transition (none or quick), and Image ratio with a new Adapt to
  image default that never crops.
- Arrow style offers Chevron and Long arrow, using the theme's existing arrow icons. The circled
  chevron, Arrow size and Minimum height settings are removed.
- The empty slots at the ends of the thumbnail strip are fully invisible in dark color schemes.
- Color options show as swatches, the same as on the product page and in the theme's Swatch
  style (circle, square or variant image), with the chosen color named next to the option
  ("Color: Ivory"). A color without a swatch uses its name when it is a CSS color, and shows as a
  text button otherwise. Sold-out colors get a diagonal line and say so in their tooltip.
- On phones the main image runs edge to edge (new Mobile image width setting: Full width or
  Inside page margins), and the thumbnail arrows are plain icons with no circle behind them.
- The Gap between arrows setting is removed (the section is at the 40-setting limit); each arrow
  keeps its 44px tap area.
- Simpler theme editor: 19 settings instead of 40, using the same headings, labels and spacing
  settings as the other sections. New: Image column width (Narrow, Medium, Wide), Column gap
  (Small, Medium, Large), Content position (Top, Middle) and Full-width image on mobile.
  Renamed: Variant picker style (`variant_picker_style`), Shop now button style
  (`shop_now_button_style`), Add to cart button style (`add_to_cart_button_style`).
  Removed: Text size, Image transition, the four column widths, the three column gaps, Row gap,
  Gap between thumbnails, Gap between arrows and strip, Left and right padding, the four column
  alignments, every Tablet layout and Mobile layout setting, Mobile image width, and the H1, H4,
  H5 and H6 heading tags (H2, H3 or Paragraph, as in other sections). Values saved for removed or
  renamed settings are ignored; a store that changed them sees the defaults again.
- Side space now follows the theme's page margin, and Top and Bottom spacing work as in every
  other section (0 to 80px, three quarters on tablets and phones).
- Both presets include the section: Jaipur with chevrons and primary buttons, Udaipur with long
  arrows, text-style buttons and more space.

### Product cards
- Smaller gallery arrows, with a new Arrow size setting (default Small); every size keeps a 44px tap area.
- Size selector on image: hovering a size makes it bold instead of turning the bar black, and the
  sizes wrap inside the bar on narrow cards. The bar uses the color scheme.
- Hover reveal, On image: the details share the size bar's background, with a 1px line between
  them, and fade in together.
- Editorial: the sizes take the name's exact place and leave no gap under the name at rest.
- Touch screens: every card style shows the name, price, sale badge and one row of swatches
  (with a +N count); one Sizes button opens the sizes over the card, so nothing moves.
