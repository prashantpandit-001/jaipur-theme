# Changelog

All notable changes to the Jaipur theme. Versions follow `theme_version` in
`config/settings_schema.json`.

## 1.0.0 (unreleased)

<!-- INPUT NEEDED: release date, once the theme is approved. -->

First release.

### Added
- Two presets: Jaipur (bold and editorial) and Udaipur (calm, airy and luxurious).
- Home page sections: hero, slideshow, split banner, collection list, featured collection,
  featured collection tabs, shop ready (featured looks with tabs and a thumbnail strip), featured product, image with text, lookbook, multicolumn, testimonials,
  scrolling text, video, rich text, collapsible content, email signup, blog posts,
  custom section, custom Liquid and apps.
- Product page: variant picker with swatches, buy buttons, size chart, pickup availability,
  inventory, social proof, collapsible rows, complementary products, share links, gallery
  filtered by color, product recommendations and recently viewed products.
- Collection and search pages: filters (horizontal dropdowns or a filter drawer), sorting,
  promotional tile and three product card styles, including Hover reveal with the info below
  the image or on it.
- Header with mega menu blocks, predictive search and a cart drawer or cart page.
- Newsletter pop-up, back to top button, color schemes and right-to-left language support.

### Added (product page)
- Main product Layout style: Classic (unchanged) or Editorial: a slider of two images side by side (or two by two),
  thumbnails and arrows with a page counter, sticky details, and the description and rows under them at 50/50; one
  image per view with dots on phones. Settings: Image rows, Image ratio (Adapt to image, Portrait 3:4, Portrait 2:3,
  Square) and Show thumbnails.
- Main product Section width: Page width or Full width with Side padding (0 to 80px).
- Drawer row block: a collapsible row that opens its content in a drawer from the side.
- Presets: Jaipur uses Classic with Page width; Udaipur uses Editorial with Full width, 1 image row, Adapt to image.

### Added (final section changes)
- Shared Layout style setting (`layout_style`: Classic, the default and the original look, or Editorial) with shared
  translation keys; main product now uses them too.
- Hero Editorial: Left image and Right image side by side (stacked on phones, left on top) with the same overlay,
  content positions and link; Gap between images. With one image the other half shows the color scheme.
- Rich text Editorial: the heading on the left and the other blocks on the right from 990px, with Column spacing
  (Space between or Space around).
- Scrolling text Editorial: Image blocks (image and link, up to 12 blocks in all) scroll in one height with
  Direction, Image height and Pause on hover; reduced motion shows a row that scrolls by hand.
- Image with text: Content position (Automatic, Top, Middle, Bottom). Automatic keeps the old placement.
- Shop ready: a Text setting under the heading.
- Shop ready: the active product's title and price under the main image; they change with the arrows, thumbnails and tabs.
- Presets: Jaipur keeps Classic everywhere; Udaipur uses Editorial for the hero, the rich text intro and a new
  scrolling images section.

### Removed (final section changes)
- Slideshow slow zoom: slides change with a plain fade.
- Scrolling text pause and play button (both styles); hover and keyboard focus still pause it.
- Image scroll zoom no longer applies to the hero.
- Divider section (it was not used in any template).
- Shop ready product form: product title list, variant picker, swatches, price, Add to cart and its errors, with the
  Variant picker style, Show description and Add to cart button style settings. Saved values of those settings are
  ignored; nothing else needs migrating.

### Changed (button system)
- Buttons come in two styles, drawn by `snippets/button.liquid`: Primary (filled; the fill changes on hover) and
  Secondary (no fill at rest or on hover, a border and a trailing arrow that moves forward on hover; without the
  arrow the label is underlined on hover). The other button looks the theme had are gone; saved values from them
  show as Secondary.
- Theme settings > Buttons: Default button style (Primary or Secondary), Button border width (1 or 2px) and Show
  arrow on secondary buttons, beside Button height and Button corner radius.
- Every button style setting offers Theme default, Primary and Secondary with shared labels: the button block,
  View all (collection banner, collection list, featured collection, featured collection tabs), collection banner
  buttons, collection pagination, Shop ready tabs and Shop now, and the split banner's two buttons.
- Shop ready Secondary tabs no longer fill: the other tabs are muted and the selected one is underlined.
- Secondary links that lead somewhere (blog View all, Continue shopping) carry the arrow; secondary action buttons
  (form buttons, Clear filters, Retry, View in your space, Load more, Previous page) do not.
- Presets: Jaipur uses Primary as the default button style, Udaipur Secondary. Templates now save Theme default
  where they saved Primary, so each preset's choice applies.

### Changed (audit fixes)
- Announcement bar: a pause and play button when messages take turns (a 14px icon at the end of the bar with a
  44px tap area; the bar's height and the centered message do not move). With reduced motion the messages start
  paused and the button can still play them; turning that preference on pauses them.
- Announcement bar timer: the time-left text is no longer a live region (`aria-live="off"`); a separate status
  region announces once, "The countdown has ended", when the countdown ends while the page is open.
- Announcement bar contrast checked: the text passes in every color scheme of both presets (5.89:1 or more); the
  earlier 2.99:1 reading was a message caught halfway through its fade, so no colors changed.
- Shop ready: the arrows have no background circle on tablets; on phones and tablets a soft halo on the icon keeps it
  readable over photos. Every arrow keeps a 44px tap area.
- Image zoom amount info no longer mentions the slideshow.
- Removed the unused storefront string `accessibility.filters_updated`.

### Changed (pre-release audit)
- Main product gallery arrows follow Theme settings, then Carousel arrows; the section's own eight arrow look settings
  were removed to stay within 40 settings.
- Reverted the mobile pagination dots work (Shop ready phone dots and swipe, and the shared
  `--pagination-dot-gap` token): the Shop ready phone strip and arrows and the earlier dot gaps are back.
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
- New settings: Tab style and Shop now button style (Theme default, Primary or Secondary), Image transition (none or quick), and Image ratio with a new Adapt to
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
