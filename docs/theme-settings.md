# Theme settings

Generated from `config/settings_schema.json` by `scripts/build-docs.py`. Do not edit by hand.
Open them in the theme editor under **Theme settings** (the gear icon).

## Logo and favicon

| Setting | What it does | Values |
|---|---|---|
| Logo | Works with landscape and portrait logos. .png or .svg recommended. |  |
| Logo width on desktop |  | 60 to 300px. Default: 140 |
| Logo width on mobile |  | 40 to 200px. Default: 100 |
| Favicon | 32 x 32px .png recommended |  |

## Colors

| Setting | What it does | Values |
|---|---|---|
| Color schemes | Each scheme sets these colors, and sections pick a scheme. | Background, Background gradient, Text, Secondary text, Accent, Primary button, Primary button label, Secondary button label, Lines, Soft accent, Badge background, Badge text |

## Typography

| Setting | What it does | Values |
|---|---|---|
| **Headings** | | |
| Heading font |  | Default: Bodoni Moda |
| Heading weight | Falls back to the font's own weight when a weight isn't available. | Options: Light, Regular, Medium, Semibold. Default: Regular |
| Heading line height |  | 90 to 140%. Default: 108 |
| Heading letter spacing | In hundredths of an em. | -4 to 10. Default: -1 |
| Heading capitalization |  | Options: As written, Uppercase. Default: As written |
| **Body text** | | |
| Body font |  | Default: Dm Sans |
| Body weight | Falls back to the font's own weight when a weight isn't available. | Options: Light, Regular, Medium. Default: Regular |
| Body line height |  | 130 to 190%. Default: 165 |
| **Type scale** | | |
| Text size | Scales headings and body text together. Medium is the standard size. | Options: Small, Medium, Large. Default: Medium |
| Text size on mobile | Scales headings and body text on small screens. | 85 to 110%. Default: 92 |
| **Labels and buttons** | | |
| Label capitalization | Applies to buttons, navigation and small labels. | Options: Uppercase, As written. Default: Uppercase |
| Label letter spacing | In hundredths of an em. | 0 to 30. Default: 16 |
| **Accent font** | | |
| Use an accent font | Used for quotes and marquee text. Uses the heading font when off. | Default: Off |
| Accent font |  | Default: Cormorant. Shown only when it applies |

## Layout

| Setting | What it does | Values |
|---|---|---|
| Page width | Share of the screen the page uses on desktop, after the page margins. 100% fills the screen minus the margins. Full-width banners stay full width, and long paragraphs keep a readable line length. Tablets and phones use the full width. | 70 to 100%. Default: 100 |
| Page margin | Space between the content and the screen edges on desktop and tablet, at every page width. Phones use at most 16px. | 0 to 50px. Default: 24 |
| Row spacing | Space between rows in product, collection and content grids, including featured collection, collection list, search, recommendations and recently viewed. Phones use at most 24px. | 1 to 96px. Default: 48 |
| Column spacing | Space between columns in the same grids. Phones use at most 12px. | 1 to 48px. Default: 24 |
| Show breadcrumbs | Shows a trail of links above the content on product, collection, blog, article and page templates. | Default: Off |

## Art direction

| Setting | What it does | Values |
|---|---|---|
| Motion | Image scroll zoom: images show at full size when their section is at the center of the screen, and zoom in as it moves away. Smooth reveal: labels, headings, text and buttons fade up as they appear, menus unfold and drawers slide. None turns motion off. Visitors who prefer reduced motion never see it. | Options: Image scroll zoom, Smooth reveal, None. Default: Image scroll zoom |
| Image zoom amount | How far images zoom with Image scroll zoom. 0% turns zoom off. | 0 to 15%. Default: 8. Shown only when it applies |
| Smooth scrolling | Anchor links and back to top glide to their place. Scrolling with a mouse, trackpad or touch is unchanged. | Default: On |
| Input corner radius |  | 0 to 12px. Default: 2 |
| Signup form style |  | Options: Bordered field and filled button, Underlined field and text button. Default: Bordered field and filled button |

## Buttons

| Setting | What it does | Values |
|---|---|---|
| Button height | Every button, the quantity selector and compact controls follow it. Small is 32px tall; on touch screens every size keeps a 44px tap area. | Options: Small, Medium, Large. Default: Medium |
| Button corner radius |  | 0 to 24px. Default: 2 |
| Default button style | Buttons set to Theme default use this style. Primary is filled; Secondary has a border and no fill. | Options: Primary, Secondary. Default: Primary |
| Button border width |  | Options: 1px, 2px. Default: 1px |
| Show arrow on secondary buttons |  | Default: On |

## Carousel arrows

| Setting | What it does | Values |
|---|---|---|
| Arrow style |  | Options: Long arrow, Chevron. Default: Long arrow |
| Arrow button style | Icon only shows the arrow without a background or border. | Options: Background, Border, Background and border, Icon only. Default: Icon only |
| Arrow shape |  | Options: Square, Round. Default: Round. Shown only when it applies |
| Arrow size | Every size keeps a 44px tap area. | Options: Small, Medium, Large. Default: Medium |
| Arrow icon color | Leave empty to use the color scheme text color. |  |
| Arrow background color | Leave empty to use a color from the color scheme. | Shown only when it applies |
| Border width |  | 1 to 3px. Default: 1. Shown only when it applies |
| Border color | Leave empty to use the arrow icon color. | Shown only when it applies |

## Product card

| Setting | What it does | Values |
|---|---|---|
| Card style | Hover reveal and Editorial show more on hover on devices with a mouse. On touch screens the name and price always show, customers swipe through images and tap to see sizes. | Options: Hover reveal, Editorial, Simple. Default: Simple |
| Simple card layout | Overlay places badges and quick add on the image. Minimal places them below the image. | Options: Overlay, Minimal. Default: Overlay. Shown only when it applies |
| Image ratio | Adapt to image shows each product's first image in its own shape, without cropping. Hover reveal uses Portrait instead so its rows line up. Product card sections can override this. | Options: Portrait, Tall, Square, Adapt to image. Default: Portrait |
| Info alignment |  | Options: Left, Center. Default: Left. Shown only when it applies |
| **Hover reveal** | | |
| Show product name on hover |  | Default: On. Shown only when it applies |
| Product name lines | Longer names end with an ellipsis. | Options: 1 line, 2 lines. Default: 1 line. Shown only when it applies |
| Price | On image only. With Below image the price shows in the panel. On touch screens it always shows. | Options: Show on hover, Always show. Default: Show on hover. Shown only when it applies |
| Name and price layout |  | Options: Name left, price right, Name, then price below. Default: Name, then price below. Shown only when it applies |
| Show sizes on hover | Sizes show in a bar at the bottom of the image; a click adds that size to the cart. Sold-out sizes are crossed out. | Default: On. Shown only when it applies |
| Show color swatches on hover | Swatches show over the image under the price. Cards too small to fit them leave them out. | Default: On. Shown only when it applies |
| Info position on hover | Below image opens a panel under the image that covers the top of the next row while it shows; with no room below, it shows on the image instead. Touch screens always show the name and price below the image. | Options: Below image, On image. Default: Below image. Shown only when it applies |
| Info background | Keeps the name, price and swatches readable over the image on hover. None can be hard to read on busy photos. | Options: Soft gradient, Solid panel, None. Default: Soft gradient. Shown only when it applies |
| **Editorial** | | |
| Name and price layout |  | Options: Name left, price right, Name, then price below. Default: Name left, price right. Shown only when it applies |
| Show subtitle | Uses the subtitle metafield, or the product type when the metafield is empty. | Default: On. Shown only when it applies |
| Subtitle metafield | Namespace and key of a single line text product metafield, such as custom.subtitle. | Default: custom.subtitle. Shown only when it applies |
| Show color swatches on hover |  | Default: On. Shown only when it applies |
| Show image arrows on hover |  | Default: On. Shown only when it applies |
| Show sizes on hover | Sizes replace the product name while the card is hovered; a click adds that size to the cart. Sold-out sizes are crossed out. | Default: On. Shown only when it applies |
| **Card swatches** | | |
| Swatch direction | Swatches sit at the top left of the image. With Hover reveal on desktop they sit under the price. | Options: Horizontal, Vertical. Default: Horizontal. Shown only when it applies |
| Swatch type | Variant image shows each color's first image. Colors without one use their swatch color. | Options: Color, Variant image. Default: Color. Shown only when it applies |
| Swatch shape | Shape of the color swatches on Hover reveal and Editorial cards. Simple cards follow Theme settings > Swatches. | Options: Circle, Square. Default: Circle. Shown only when it applies |
| Maximum swatches shown | More colors show as a count, such as +2. | 2 to 8. Default: 4. Shown only when it applies |
| **Image** | | |
| Show image gallery arrows | Needs products with 2 or more images. Arrows show on hover on desktop; on mobile, customers swipe and small dots show the position. | Default: On. Shown only when it applies |
| Arrow style |  | Options: Long arrow, Chevron. Default: Long arrow. Shown only when it applies |
| Show arrow background |  | Default: Off. Shown only when it applies |
| Arrow size | Size of the arrow icon on the card images. Every size keeps a 44px tap area. | Options: Small, Medium, Large. Default: Small. Shown only when it applies |
| Show second image on hover |  | Default: On. Shown only when it applies |
| **Quick add** | | |
| Quick add style | Size selector on image lists the sizes in a bar at the bottom of the image, and a click adds that size to the cart. Products without a size option show the quick add button instead. | Options: None, Quick view button, Size selector on image. Default: Quick view button. Shown only when it applies |
| Show quick view button | Products with one variant are added to the cart. Products with options open quick view. Not used with Hover reveal. | Default: On. Shown only when it applies |
| After adding to cart | What happens when a customer clicks a size on a card, in every card style. With the cart set to a page, only the cart count updates. | Options: Open cart drawer, Update cart count only. Default: Open cart drawer |
| **Details** | | |
| Show vendor |  | Default: Off |
| Color swatches | On touch screens, Show on hover shows the swatches all the time. | Options: Always show, Show on hover, Hide. Default: Always show. Shown only when it applies |
| Swatch size |  | Options: Small, Medium. Default: Small. Shown only when it applies |
| Show sizes | Lists the sizes under the price; a click adds that size to the cart. Products with one size show none. | Default: Off. Shown only when it applies |
| Size option name | Matches the product option used for sizes, size guides and size buttons. | Default: Size |
| Color option name |  | Default: Color |

## Swatches

| Setting | What it does | Values |
|---|---|---|
| Color swatch style | Applies to product cards everywhere. Variant image shows each color's variant image and falls back to a color circle if a color has no image. | Options: Circles, Squares, Variant image. Default: Circles |

## Badges

| Setting | What it does | Values |
|---|---|---|
| Show sale badge |  | Default: On |
| Sale badge text |  | Options: Sale, Percentage off, Amount saved. Default: Percentage off. Shown only when it applies |
| Sale badge position | Where the sale badge sits on product card images. It shows only on products with a compare-at price. | Options: Top left, Top right, Bottom left, Bottom right. Default: Top left. Shown only when it applies |
| Show low stock badge | Uses real inventory. Requires inventory tracking. Shows on the product page; product cards show only the sale badge and the sold-out label. | Default: Off |
| Low stock threshold |  | 1 to 10. Default: 3 |

## Cart

| Setting | What it does | Values |
|---|---|---|
| Cart type |  | Options: Drawer, Page. Default: Drawer |
| Show cart notes |  | Default: On |
| Free shipping threshold | In your store currency. Used by the cart progress bar and the free shipping announcement. Set to 0 to hide both. | Default: 0 |
| Show accelerated checkout buttons | Customers who use these buttons skip the terms checkbox. | Default: On |
| **Terms and conditions** | | |
| Require agreement to terms before checkout | Adds a required checkbox above the checkout button. | Default: Off |
| Terms page |  |  |

## Back to top button

| Setting | What it does | Values |
|---|---|---|
| Show back to top button | Appears after visitors scroll down one screen. | Default: Off |
| Position | The button moves up when a chat button or the sticky add to cart bar takes its corner. | Options: Bottom left, Bottom right. Default: Bottom right. Shown only when it applies |

## Newsletter pop-up

| Setting | What it does | Values |
|---|---|---|
| Show newsletter pop-up | Signups are saved as customers who accept email marketing. The pop-up doesn't open on account pages or for customers who already subscribed. In the theme editor it opens at once. | Default: Off |
| Color scheme |  | Default: scheme-1. Shown only when it applies |
| **Image** | | |
| Show image | Without an image the form is compact and centered. On mobile the image sits above the form. | Default: On. Shown only when it applies |
| Image |  | Shown only when it applies |
| Image position |  | Options: Left, Right. Default: Left. Shown only when it applies |
| **Content** | | |
| Heading |  | Default: Join our list. Shown only when it applies |
| Text |  | Shown only when it applies |
| Button label |  | Default: Subscribe. Shown only when it applies |
| Success message | Shown after signup. The pop-up doesn't show again for that visitor. | Default: Thank you for signing up. Shown only when it applies |
| **Timing** | | |
| Delay before showing |  | 3 to 30s. Default: 8. Shown only when it applies |
| Show again after | Days after a visitor closes the pop-up. | 1 to 30d. Default: 7. Shown only when it applies |

## Currency format

| Setting | What it does | Values |
|---|---|---|
| Show currency codes | Cart and checkout prices always show currency codes. | Default: Off |

## Social media

| Setting | What it does | Values |
|---|---|---|
| **Social media accounts** | | |
| Instagram |  |  |
| Facebook |  |  |
| Pinterest |  |  |
| TikTok |  |  |
| X |  |  |
| YouTube |  |  |
| Threads |  |  |
| Snapchat |  |  |
