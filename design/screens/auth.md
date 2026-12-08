# Auth screens (/, /verify, /reset) — design analysis

Reference comp: NOT generated. The Higgsfield job (gpt_image_2_6, 9:16, reference assets/bg-winter-mobile.webp,
job 3f63f107-ca70-44e0-9f31-3184e6630d70) stayed `pending` for 30+ min (free-gen queue), so per the fallback rule this
analysis is derived from DESIGN.md + design/reference/hero-comp.png. `auth.png` is therefore absent.

## Tokens used (tokens.css)
- Colour: primary #E33529 (headline, tabs, CTA, links), primary-pressed #C62B20 (hover, error text), surface #FDFAF5 (field fill at 86-92% alpha), ink #1A1A1A (field borders, body text), on-primary #FFF.
- Fonts: Bayon (brand line, uppercase), Black Han Sans (Korean headline), Pretendard (body/inputs, 16px).
- Spacing: --gutter side padding; 12px form rhythm; touch targets >= 44px (tabs 44, checkboxes row 44, inputs 48, CTA 52).
- Radius: --r-full pills for tabs/CTA, 10px fields. Motion: --t-fast on tab/CTA state only.

## Composition (mobile 390x844, from DESIGN.md "Mobile")
Left-aligned stack on the snow-free ink-mountain background (mountains = lower 40%):
brand line -> 2-line red headline -> pill tabs (가입 active solid red / 로그인 outlined) -> open fields (label above, no cards)
-> two checkboxes -> full-width red pill CTA -> underlined link. Max column 520px; on desktop the column stays left
(gutter) and the mountains fill the right. Text that lands on mountains sits on a paper-tint chip (checks, hints) for legibility.

## Verify / Reset
Same shell. One real input styled as six cells (letter-spacing + divider gradient), `autocomplete=one-time-code`,
`inputmode=numeric`, accepts paste/autofill; auto-submits at 6 digits. Resend is a ghost pill with a 60s countdown.
