---
name: print-ready-visiting-cards
description: Generate modern, double-sided React and Tailwind business-card templates with editable slots, orientation-aware layouts, user overrides, and print-preflight safeguards.
---

# Print-Ready Visiting Cards

## Design Direction

Use original compositions inspired by broad patterns from Canva, Adobe Express, MOO, VistaPrint, and editorial cards on Dribbble/Behance. Do not copy proprietary designs.

Choose one archetype:
- Split-column
- Asymmetric Swiss grid
- Editorial serif
- Minimal monogram
- Dark-mode tech
- Bold duotone
- QR-hero back

Keep the **front identity-led** and the **back brand/utility-led**. Coordinate fonts, accents, and alignment without repeating every contact.

## Required Output

Import the host’s types and export:

```tsx
export function renderFront(
  ctx: TemplateRenderContext
): React.ReactNode;

export function renderBack(
  ctx: TemplateRenderContext
): React.ReactNode;

export const preset: CardTemplateConfig;
```

Use the existing registry schema; do not redefine types to conceal incompatibilities.

The preset must include colors, heading/body fonts, `defaultQrPlacement`, `defaultBackBgColor`, and `defaultBackAccent`.

## Editable Contract

Wrap every present editable group with `ctx.wrapElement(id, jsx)`.

**Front:**  
`logo`, `company`, `tagline`, `fullName`, `jobTitle`, `department`, `contacts`

**Back:**  
`backBrand`, `backTagline`, `backContact`, `qr`

Use each ID at most once per side. Do not nest wrappers or invent IDs.

Use:

```tsx
ctx.renderLogo(className, fallbackIcon)
ctx.renderQRCode(qrSizePx)
ctx.showContact(key)
ctx.isPortrait
```

Read identity and contact content from:

```ts
card.fullName
card.jobTitle
card.department
card.companyName
card.tagline
card.phone
card.email
card.website
card.address
card.linkedin
card.github
card.twitter
```

Filter contacts on both sides:

```tsx
const keys = [
  "phone", "email", "website", "address",
  "linkedin", "github", "twitter",
] as const;

const visible = keys.filter(
  key => ctx.showContact(key) && ctx.card[key]?.trim()
);
```

## Geometry and Layout

The parent already owns the trim dimensions:

- Landscape: **88.9 × 50.8mm**
- Portrait: **50.8 × 88.9mm**

Use:

```tsx
<div className="relative box-border h-full w-full p-4">
```

Keep essential content inside a **≥3.175mm safe inset**. With default Tailwind spacing, `p-4` is 16px—approximately 4.23mm, not exactly 3.175mm. Verify computed padding.

Recommended composition:
- Landscape: identity/contact columns near **44:56**, with a **12px gutter**.
- Portrait: stacked identity, then contacts.
- Back: concise brand area plus QR and one or two useful contacts.

Use `ctx.isPortrait`, not viewport breakpoints.

Place editable content in normal flow. Reserve absolute positioning for decorative geometry. Prefer restrained whitespace and simple SVG accents; avoid fragile full-card borders.

## Typography and Colors

- Names: **≥16px**, preferably 18–22px.
- Contacts, captions, and other text: **≥10px**, preferably 11px.
- Honor stricter application minimums.
- Use readable line heights, typically 1.2–1.35 for small text.
- Use at most two font families.
- Require **≥4.5:1 contrast** for informational text.

Respect overrides using inline styles:

```tsx
style={{
  color: resolvedTextColor,
  fontFamily: ctx.card.fontFamilyBody,
}}
```

Use `card.fontFamilyHeading` for headings and `ctx.accentColor` for accents, with preset fallbacks. Validate user-selected colors rather than silently replacing them.

## Wrapping and Overflow

Apply throughout text-bearing flex/grid hierarchies:

```tsx
className="min-w-0 break-words [overflow-wrap:anywhere]"
```

Use flexible grid columns:

```tsx
grid-cols-[minmax(0,44fr)_minmax(0,56fr)]
```

Never conceal content with:
- `truncate`, ellipsis, or line clamps
- `whitespace-nowrap`
- Clipping or fixed-height text boxes
- Negative margins or absolute text positioning
- Whole-card scaling
- Font sizes below the minimum

Wrapping prevents horizontal overflow, **not vertical overflow**. For dense content, widen contacts, remove decorative labels, and reduce optional spacing. Report remaining overflow; never silently remove visible fields.

## Logo and QR

Always use the host helpers.

Preserve the QR helper’s existing:

```text
data-card-qr
alt="QR Code"
```

Do not duplicate markers or replace the QR output.

Start around **96px** for utility QR layouts, increasing for QR-hero backs when space permits. Measure the helper’s complete rendered box, including captions and padding.

Ensure:
- Four-module quiet zone on all sides
- Dark modules on a light background
- No distortion, cropping, or decoration over the symbol
- Caption computed size ≥10px
- Actual-size exported QR decodes

If the helper explicitly sizes its caption too small, fix the helper or use a narrowly scoped override. Outer font-size inheritance alone may not work.

## Pre-Output Checklist

- [ ] Correct exports and compatible preset.
- [ ] All present editable slots wrapped correctly.
- [ ] Hidden contacts absent on both sides.
- [ ] Landscape and portrait layouts tested.
- [ ] Essential content inside verified safe padding.
- [ ] Name ≥16px; all other text and QR captions ≥10px.
- [ ] Font and color overrides work.
- [ ] Informational text passes 4.5:1 contrast.
- [ ] Long names, titles, URLs, addresses, and all-visible contacts tested.
- [ ] No clipping, overlap, truncation, or forced scaling.
- [ ] QR attributes, quiet zone, caption, and decoding verified.
- [ ] Exporter handles printer-specific bleed, physical scale, fonts, resolution, and color preparation.

Return complete TSX and the preset. Claim **“preflight passed” only after measured validation**; otherwise state that validation remains required.
