---
name: "Winter Ink"
description: "Main-screen design system. Tokens from dembrandt (dontboardme.com), restyled for a winter ink-brush hero."
source:
  dembrandt: "output/dontboardme.com/DESIGN.md (raw, v0.45.1)"
  reference: "design/reference/ref-hero.png"
  comp: "design/reference/hero-comp.png"
colors:
  primary: "#E33529"        # brand red — headline, nav, CTA, icons
  primary-pressed: "#C62B20"
  surface: "#FDFAF5"        # off-white paper (sampled from background)
  ink: "#1A1A1A"            # brush strokes; reserved, not used for text in hero
  ice: "#AFD8FB"            # mountain shadow tint; accent only
  on-primary: "#FFFFFF"
typography:
  display:
    fontFamily: "Bayon"
    fontSize: "clamp(88px, 13vw, 260px)"
    fontWeight: 400
    lineHeight: 0.78
    letterSpacing: "-0.02em"
    textTransform: "uppercase"
  display-sm:
    fontFamily: "Bayon"
    fontSize: "clamp(56px, 7vw, 128px)"
    fontWeight: 400
    lineHeight: 0.8
    letterSpacing: "-0.02em"
  nav:
    fontFamily: "Inter Tight"      # stand-in for Neue Montreal (commercial)
    fontSize: "clamp(14px, 1.2vw, 20px)"
    fontWeight: 600
    lineHeight: 1
    textTransform: "uppercase"
  caption:
    fontFamily: "Inter Tight"
    fontSize: "clamp(13px, 1.15vw, 19px)"
    fontWeight: 600
    lineHeight: 1.15
    textTransform: "uppercase"
  body:
    fontFamily: "Inter Tight"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.5
spacing:
  gutter: "clamp(20px, 3vw, 56px)"
  nav-gap: "clamp(20px, 2.6vw, 56px)"
  icon-gap: "clamp(10px, 1vw, 16px)"
rounded:
  tab: "0 0 clamp(20px, 2.4vw, 40px) clamp(20px, 2.4vw, 40px)"
  full: "9999px"
breakpoints:
  mobile: "767px"
  tablet: "1023px"
  desktop: "1024px"
  wide: "1920px"
motion:
  ease: "cubic-bezier(.4, 0, .2, 1)"
  fast: "0.2s"      # links
  base: "0.45s"     # buttons
  slow: "1s"        # nav / entrance
---

# Winter Ink — Main Screen

## Direction
Bold Studio Solid × hand-drawn ink. One red (`primary`) does all the talking on an off-white paper field; a black ink-brush winter landscape fills the lower half; snow falls in front of everything. The layout copies the reference's **split headline** composition: a sentence starts top-left and finishes bottom-right, with the illustration in between.

Combo chosen (image-to-code engine): theme *Bold Studio Solid* · background *full-bleed illustration* · type *compressed statement* · hero *inline typography behemoth* · motion *staggered float-up* + *parallax drift*.

## Assets (`assets/`)
| File | Use | Size |
|---|---|---|
| `bg-winter-desktop.webp` | hero background ≥768px | 2560×1434, 126 KB |
| `bg-winter-mobile.webp` | hero background ≤767px | 1170×2089, 77 KB |
| `bg-winter-4k.png` | master (upscaled source) | 4096×2294 |
| `bg-winter-mobile-2k.png` | mobile master | — |

Background is snow-free on purpose: snowfall is rendered live (see Motion). Mountains sit in the lower ~45% (desktop) / lower ~40% (mobile); the sky above is empty for type.

Fonts: Bayon (Google Fonts, OFL). Inter Tight (Google Fonts) replaces Neue Montreal, which is commercial.

## Hero layout (desktop, from `hero-comp.png`)
Full viewport (`100svh`), `background: surface url(bg) center bottom / cover`. No containers, no cards.

```
┌──────────────────────────────────────────────────────────────┐
│ [logo]                 PRICING ABOUT SERVICES BLOG CONTACT [BOOK NOW]│ ← tab hangs from top edge
│ A COLD DAY                                                   │
│ IS                                                           │
│                       /\  /\/\    /\                         │
│   🌲          ~~~ mountains ~~~        A GOOD                │
│   🌲🌲                                 DAY!   YOUR TRUSTED   │
│ (◎)(♪)(✆)                                     WINTER OUTDOOR │
│                                               COMPANIONS     │
└──────────────────────────────────────────────────────────────┘
```

- **Gutter**: `spacing.gutter` left/right; ~3vw.
- **Nav**: top 2.5vw, links right-aligned before the CTA, `nav-gap` between. Red text, no underline; hover = opacity .6 (`motion.fast`).
- **CTA "BOOK NOW"**: solid `primary` tab glued to the top edge (top: 0), ~14vw × 5vw, bottom corners `rounded.tab`, white `nav` type. Hover: grows down 6px + `primary-pressed`.
- **Headline A** (top-left): `display`, 2 lines, starts ~1vw under the nav.
- **Headline B** (bottom-right): `display`, 2 lines, right-aligned, baseline ~2vw above the bottom; overlaps the mountains (text sits above the bg, below the snow).
- **Caption**: `caption`, 3 lines, right-aligned, next to Headline B's last line. Comp puts it right of B; reference puts it left. **Use left of B** (reference) so B keeps the right edge.
- **Social**: 3 solid `primary` circles, ~3vw (min 40px), white glyphs, bottom-left at gutter.
- Logo: red single-color mark, ~14vw wide in comp. **Placeholder until the product is decided.**

Copy in the comp (`A COLD DAY IS / A GOOD DAY!`) is placeholder too.

## Mobile (≤767px)
Mobile background; headline A top, headline B stacked under it (both left-aligned, `display` ≈ 22vw); caption under; nav collapses to logo + BOOK NOW tab + menu button; socials bottom-left above the mountains' tree line.

## Motion
- **Snowfall**: full-screen `<canvas>` (pointer-events none, `z-index` above text). ~120 flakes desktop / 60 mobile, white with a faint `ink` 15% edge so flakes read on paper, radius 1–3px, slow fall + sine drift. Off under `prefers-reduced-motion`.
- **Entrance**: headline lines float up 24px + fade, staggered 80ms, `motion.slow`.
- **Parallax**: background drifts up to 4% on scroll.

## Do / Don't
- Do: one red only; let empty sky breathe; keep headlines ≤2 lines each.
- Don't: add pills, badges, cards, gradients, or a second accent colour; don't put body copy in the hero; don't use `#0000EE` (browser-default link blue the extractor picked up).

## Raw extraction notes (dembrandt)
Kept from the source site: red `#E33529`, Bayon display at line-height 0.78 with tight tracking, ice `#AFD8FB`, CTA radius logic, breakpoints 767/1023/1024/1920, motion durations 0.2/0.45/1s. Dropped: 14 near-duplicate Bayon sizes (merged into `display`/`display-sm`), fractional spacing tokens (source rendered at 1.333× zoom), Times/Arial fallbacks.
