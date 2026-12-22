# Jaipur

Jaipur is a Shopify Online Store 2.0 theme for fashion and clothing brands. It is photography-first,
with calm pastel color schemes, deep text colors and 4:5 product imagery.

## Presets

| | Jaipur (default) | Udaipur |
|---|---|---|
| Mood | Bold and editorial | Calm, airy and luxurious |
| Type | Bodoni Moda headings, DM Sans body | Cormorant light headings and accent, Jost body |
| Product cards | Editorial style, second image on hover, quick view | Simple style, size list, no quick add |
| Spacing | Tighter grid and page margins | Wider grid gaps, margins and section spacing |
| Buttons and inputs | Slightly rounded | Square, underlined signup field |
| Sale badge | Percentage | Text |

Both presets use the same sections, so a merchant can switch presets without losing content.

## Documentation

Merchant documentation (setup, sections, settings, presets and FAQ) lives in `docs/`.
<!-- INPUT NEEDED: public documentation URL and support form URL before release. -->

## Structure

| Folder | Contents |
|---|---|
| `assets/` | Native CSS and unminified ES modules, mapped through the import map in `layout/theme.liquid` |
| `blocks/` | Theme blocks (`_` prefix: private blocks used by one section) |
| `config/` | Theme settings schema and preset values |
| `layout/` | `theme.liquid` and `password.liquid` |
| `listings/` | Preset files that differ from the root (Udaipur; Jaipur uses the root files) |
| `locales/` | Storefront strings and theme editor strings |
| `sections/`, `snippets/`, `templates/` | Liquid sections, snippets and JSON templates |

## Development

```bash
shopify theme dev --store <your-dev-store>.myshopify.com
shopify theme check
```

Push tests to an unpublished theme only:

```bash
shopify theme push --unpublished --store <your-dev-store>.myshopify.com
```

Build the submission zip with `scripts/package.sh`. It includes only the theme folders and
removes setting values that are no longer in the schema from the packaged copy.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

Jaipur is built on Shopify's Skeleton Theme. The Skeleton portions remain under Shopify's license,
reproduced in [LICENSE.md](LICENSE.md).
