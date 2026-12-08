# Letters (card modal, moderation, /sent)

Higgsfield generation (gpt_image_2_6, free) was rejected ("use_free_gens is not supported"), so per ruling R14 no comp was made.
This is written from DESIGN.md (Winter Ink), design/reference/, and the implemented look (mytree-impl-menu.png, decorate-impl-letter.png).

## Letter card (modal, mobile 390x844)
- Paper surface #FDFAF5, 20px radius, Bayon-style display title in primary red "OO님의 편지"; ink body.
- Letter body: 17px / 1.65, tinted well (ink 4%), max-height 40svh and scrolls inside; pre-wrap + overflow-wrap:anywhere, text nodes only.
- Date: 13px muted, tabular-nums, KST. Actions: two outlined pill buttons 신고 / 지우기 (52px), then the modal's 닫기.
- Confirm: second modal over the card; report has a labelled textarea + 0/200 counter; delete is one sentence + full-width red button.
## Locked (before Dec 25)
Same modal, title "12월 25일에 열려요", countdown sentence, 신고/지우기 only, no letter content.
## /sent
Brand, back link, display h1, list of open rows (paper at 92%, 1.5px hairline, 16px radius): 56px ornament, recipient "OO님의 트리", date, body clamped to 3 lines with 펼치기/접기 only when cut off. Column max 640px centered on desktop.
