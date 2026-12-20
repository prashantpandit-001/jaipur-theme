# Changelog

All notable changes to the Jaipur theme. Versions follow `theme_version` in
`config/settings_schema.json`.

## 1.0.0 (unreleased)

<!-- INPUT NEEDED: release date, once the theme is approved. -->

First release.

### Added
- Two presets: Jaipur (bold and editorial) and Udaipur (calm, airy and luxurious).
- Home page sections: hero, slideshow, split banner, collection list, featured collection,
  featured collection tabs, featured product, image with text, lookbook, multicolumn, testimonials,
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
