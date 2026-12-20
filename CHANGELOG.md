# Changelog

All notable changes to the Jaipur theme. Versions follow `theme_version` in
`config/settings_schema.json`.

## 1.0.0 (unreleased)

<!-- INPUT NEEDED: release date, once the theme is approved. -->

First release.

### Added
- Two presets: Jaipur (bold and editorial) and Udaipur (calm, airy and luxurious).
- Home page sections: hero, slideshow, split banner, collection list, featured collection,
  featured collection tabs, shop ready (full-screen featured looks with tabs and a thumbnail strip), featured product, image with text, lookbook, multicolumn, testimonials,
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
- Removed an unused announcement bar setting, unused import map entries, unused script strings
  and unused translation keys.
- Event listeners on quick add buttons and deferred media are removed with their element.
- Share links and video embeds use protocol-relative URLs.
- Footer copyright links have a 24px tall tap area, with no change in how they look.
- The price slider's range inputs have labels.
- Deferred section stylesheets are switched on by `theme.js` instead of inline `onload`
  handlers, with the same loading speed.
- Rewrote the README and added merchant documentation in `docs/`.

### Product cards
- Smaller gallery arrows, with a new Arrow size setting (default Small); every size keeps a 44px tap area.
- Size selector on image: hovering a size makes it bold instead of turning the bar black, and the
  sizes wrap inside the bar on narrow cards. The bar uses the color scheme.
- Hover reveal, On image: the details share the size bar's background, with a 1px line between
  them, and fade in together.
- Editorial: the sizes take the name's exact place and leave no gap under the name at rest.
- Touch screens: every card style shows the name, price, sale badge and one row of swatches
  (with a +N count); one Sizes button opens the sizes over the card, so nothing moves.
