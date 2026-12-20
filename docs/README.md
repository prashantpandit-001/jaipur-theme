# Jaipur theme documentation

<!-- INPUT NEEDED: this draft becomes the public documentation site. Add its URL to
     theme_documentation_url in config/settings_schema.json. -->

Jaipur is a photography-first theme for fashion and clothing stores. It uses calm pastel
backgrounds, deep text colors and 4:5 product images.

- [Get started](#get-started)
- [Presets](#presets)
- [Theme settings](theme-settings.md) (every setting, generated from the theme)
- [Sections and blocks](sections.md) (every section, block and setting, generated from the theme)
- [Common tasks](#common-tasks)
- [FAQ](#faq)
- [Get support](#get-support)

## Get started

1. In Shopify admin, go to **Online Store > Themes**, find Jaipur and click **Customize**.
2. Choose a preset (see [Presets](#presets)). You can switch later in **Theme settings > Theme style**.
   <!-- INPUT NEEDED: confirm the menu path for switching presets on your store. -->
3. Open **Theme settings** (the gear icon):
   - **Logo and favicon**: upload your logo and set its width on desktop and on mobile.
   - **Colors**: edit the color schemes. Every section picks one scheme.
   - **Typography**: choose heading and body fonts and the text size.
   - **Social media**: add your account links to show social media icons in the footer.
4. Build the header: choose your main menu in the **Header** section. To show a mega menu, add a
   **Mega menu** block to the header and pick its style: image with text, image columns, or menu
   columns and images.
5. Build the home page with sections from **Add section**. The default home page uses Hero,
   Scrolling text, Collection list, Featured collection, Image with text, Lookbook, Multicolumn,
   Testimonials, Email signup and Featured product.
6. Set up the product page. The default product template has title, price, social proof,
   variant picker, size chart, buy buttons, inventory, pickup availability, description,
   collapsible rows, complementary products and share blocks, followed by product
   recommendations and recently viewed products.
7. Choose the cart type in **Theme settings > Cart**: a drawer that slides in, or the cart page.
8. Preview on a phone and a desktop, then publish.

## Presets

| | Jaipur (default) | Udaipur |
|---|---|---|
| Mood | Bold and editorial | Calm, airy and luxurious |
| Fonts | Bodoni Moda headings, DM Sans body | Cormorant light headings and accent, Jost body |
| Product cards | Editorial style, second image on hover, quick view | Simple style, size list, no quick add |
| Spacing | Tighter grid and page margins | Wider grid gaps, page margins and section spacing |
| Buttons and inputs | Slightly rounded corners | Square corners, underlined signup field |
| Sale badge | Percentage off | Text |

Both presets use the same sections. Switching presets changes theme settings only; your sections
and content stay in place.

<!-- INPUT NEEDED: add preset screenshots (desktop and mobile) for both presets. -->

## Common tasks

### Change colors
Go to **Theme settings > Colors** and edit a color scheme. Each scheme has background, text,
secondary text, accent, button and line colors. Keep text and background contrast at 4.5:1 or more
so text stays readable.

### Choose how product cards look
Go to **Theme settings > Product card**. Pick a card style, then the image ratio, swatches,
quick add and details. With **Hover reveal**, choose where the product info shows on hover:
**Below image** (a panel under the card) or **On image**. On touch screens the info always shows
below the image.

### Show color swatches
Set swatch colors or images on your product options in Shopify admin. Choose the swatch shape for
the product page in **Theme settings > Swatches**, and for product cards in **Theme settings >
Product card**.

### Add a size chart
Add the **Size chart** block to the product information section. It can show a product
metafield (by default `custom.size_chart`), a page, or custom content. When a product has no
size chart of its own, the collection's metafield, then the page, then the custom content is used.

### Show a signup pop-up
Turn it on in **Theme settings > Newsletter pop-up**. Choose the image, text, the delay before it
opens, and after how many days it shows again to a visitor who closed it. Visitors who sign up
don't see it again. Signups are saved as customers who accept email marketing.

### Filter and sort collections
Turn on filters in **Shopify admin > Online Store > Navigation > Collection and search filters**
(Search and Discovery app). On desktop, choose horizontal dropdowns or a filter drawer in the
**Product grid** section. Under 750px, filters and sorting always open in a drawer.

### Use custom code
Use the **Custom Liquid** section or block for small snippets. Code added there is your
responsibility and isn't covered by theme support.

## FAQ

**Will switching presets delete my content?**
No. Presets change theme settings such as fonts, colors, spacing and card style. Sections and
their content stay.

**Why does the product info show below the image on my phone, but over it on desktop?**
Phones and tablets have no hover, so Hover reveal cards always show the info below the image.

**Why doesn't my second product image show on hover?**
The product needs at least two images, and **Show second image on hover** must be on in
**Theme settings > Product card**. Hover effects only run with a mouse.

**How do I translate the theme?**
Go to **Online Store > Themes > ... > Edit default theme content**, or use the Translate and
Adapt app for other languages. The theme supports right-to-left languages.

**Why are animations missing?**
Jaipur turns off motion for visitors who ask their device to reduce motion.

**Can I add apps?**
Yes. Use **Add block > Apps** in sections that support app blocks, or the **Apps** section.

<!-- INPUT NEEDED: add questions you get from merchants after launch. -->

## Get support

<!-- INPUT NEEDED: support form URL, response time, and what support covers.
     The form must ask for name, email, store URL, a description of the problem and a file upload. -->

Before you contact us, please:
- Preview the theme with apps turned off to check whether an app causes the problem.
- Note your store URL, the page and the steps that show the problem.
