# Art asset prompts

Generated originals (no third-party licensed material). Model: Higgsfield `gpt_image_2_6`, free unlimited generations (0 credits, `use_unlim: true`).
Style reference on every job: background job `9115d9d2-39c6-409b-afa6-c0771cc7d8c2` (`assets/bg-winter-mobile.webp`).
Post-processing: Pillow chroma-key (magenta for trees, green for ornaments/mailbox), trim, resize, WebP. Trees: `-mask` = solid silhouette alpha, `-ink` = line art alpha (ink fraction = 1 - min(R,B)/255), both 1200px tall, same crop.

Common ornament suffix: "drawn in hand-drawn dark ink outline (brush pen storybook style matching the reference) ... on a completely flat solid pure green (#00FF00) background. No shadow, no text." Jobs 6, 8 and 11 add "The ENTIRE background must be a perfectly flat uniform solid bright green (#00FF00), edge to edge, NOT black, no glow, no vignette." (first attempts of stocking/snowman came back on black).

## Trees (3:4, background magenta #FF00FF, white fill, ink outline)
| File | Job | Subject |
|---|---|---|
| classic | e8141113-fcb1-4a16-b7bb-46d22fc64656 | classic three-tier layered fir, small trunk, pointed top |
| round | 437ef517-cebe-407d-ba1b-2fe68b6474d3 | round plump rounded-triangle tree, scalloped cloud edges |
| slim | 94ca6d71-797b-403c-be72-c3b043596e94 | tall slim conical fir, drooping tiers |

Prompt: "A single <subject> Christmas tree, front-facing, symmetric ... Hand-drawn dark ink outline (brush pen, slightly wobbly cozy storybook line, matching the reference style), tree body filled with flat pure white, closed continuous outline with no gaps. Centered, filling most of the frame, on a completely flat solid pure magenta (#FF00FF) background. No ornaments, no snow, no shadow, no text, no ground."

## Ornaments (1:1, red as the only color)
| File | Job | Subject |
|---|---|---|
| preset-01 | 200ad7ab-75b6-46c6-9400-c4cb6a328fad | five-pointed star |
| preset-02 | 0e697123-5eb7-4122-946b-2c79bcb8f224 | jingle bell (방울) |
| preset-03 | 486fae2b-3a8f-4b29-a63e-470074b36181 | candy cane |
| preset-04 | 5b512268-d6ad-45c0-a113-6a66518a8c47 | stocking with white cuff |
| preset-05 | fcdae1cc-38be-4fd9-bb5b-31a28ccdeed2 | wreath of red berries and bow |
| preset-06 | f212eada-009c-4b3d-bf1d-477fcbcf63a7 | snowman, red scarf and hat |
| preset-07 | b051f77f-2b1b-40c8-8ac8-a98d9a1b53cd | gift box with bow |
| preset-08 | dbcade11-39a8-4aa4-8565-a6297b9b2e25 | church hand bell (종) with red bow |

Prompt pattern: "A single Christmas ornament icon: <subject>, drawn in hand-drawn dark ink outline ... filled with one flat solid red color only. Centered with padding, on a completely flat solid pure green (#00FF00) background. No shadow, no text, no other colors."

Rejected (black background): stocking `b4818477-e5dd-4a5e-af8a-7c34354211e3`, snowman `9e993af0-59bf-4ffd-a553-6e572ceb5f5e`.

## Mailbox (1:1)
Job 06c5d4cc-7a69-459d-a596-1ad5fa24a80c: "A single cute vintage mailbox (post box with a small flag up and a tiny heart), front three-quarter view, drawn in hand-drawn dark ink outline (brush pen storybook style matching the reference) with soft red and cream flat colors. Centered with padding, on a completely flat solid pure green (#00FF00) background. No shadow, no text."
