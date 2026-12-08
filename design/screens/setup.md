# Setup screen (트리 고르기) — design analysis

Status of the comp: Higgsfield job 91ad0042-6c54-4d60-9eca-7d87c758d18d (gpt_image_2_6, 9:16, reference `assets/bg-winter-mobile.webp`)
see "Comp status" at the bottom. Analysis below is derived from DESIGN.md, `design/reference/` and the look of `auth-impl-mobile.png`.

## Direction
Same world as Auth: paper `#FDFAF5` field, ink-brush mountains in the lower 40%, one red `#E33529`, live snow in front.
Open layout, no cards: controls sit directly on the background (readable via the 86% paper tint behind small labels).

## Mobile 390x844, top to bottom
1. Brand line, Bayon 20px red, uppercase (same as Auth).
2. Title "트리를 골라요" (edit mode: "트리를 바꿔요"), Black Han Sans, clamp(36px,10vw,56px), red, line-height 1.05.
3. "모양" label, 14px/700. Row of 3 equal tiles (1fr each, 8px gap): ink line-art thumbnail 72px tall + Korean name 14px/700.
   Selected tile: 2px red border, 12px radius, red label. Unselected: transparent border, paper 86% fill.
4. "색" label. Five round swatches, 36px dot inside a 48px hit area, 14px gap, 1.5px ink outline.
   Selected: paper gap ring + 2px red ring. Selected colour's Korean name under the row (13px/600).
5. Large live preview (TreeView): flex-grows, min 280px / 38svh, tree tinted with the chosen colour, ink outline on top, mountains behind.
6. Full-width red pill button "이 트리로 할게요", 52px tall, white 17px/700 (same `.btn` as Auth), 20px side gutters.

Spacing: 12px vertical rhythm between blocks, 14px between the two option groups, 20px gutters (`--gutter`).

## Desktop 1440x900
Two columns (max-width 1240, 56px gap): left column 320-440px holds title, shape tiles, swatches, button;
right column is the preview (min(68svh, 640px) tall) so the tree is never clipped. Left edge stays on the same gutter as Auth.

## Colours
Tree fills: red #E33529, green #3C7A57, ice #AFD8FB, ink #1A1A1A, gold #D9A62E (green and gold are not DESIGN.md tokens; chosen to sit with the red/ice/ink set).
Text ink #1A1A1A, accents red only. No second accent, no gradients, no shadows except the selection ring.

## Behaviour
Radios (native inputs, visually hidden, full-size hit area) so arrows/Tab work; visible 3px red focus ring on the label.
Locked shape (decorations present): shape fieldset disabled, hint "장식이 달려서 모양은 바꿀 수 없어요".

## Comp status
Generation had not completed within the ~10 minute budget (Controller ruling R14), so `design/screens/setup.png` was not produced;
this analysis was written from DESIGN.md + design/reference + the Auth implementation look. No paid model was used.
