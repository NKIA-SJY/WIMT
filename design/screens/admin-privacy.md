# Admin / Privacy / Account deletion

No Higgsfield comp: the one allowed attempt (9:16 privacy page, free generation) was rejected
("use_free_gens is not supported for gpt_image_2_6"); per ruling R14 no paid model was used. This analysis
is written from DESIGN.md, design/reference/ and the implemented look.

- Privacy: document on a paper panel (surface #FDFAF5 at .95), 64ch measure, line-height 1.75, h1 Black Han Sans in
  primary red, h2 700/20px with a hairline divider, plain lists, `word-break: keep-all`. On desktop the panel is a centred
  column so the ink mountains frame it and never sit under text (first mobile pass had text over the mountains: fixed).
- Admin: plain list in the Sent-list style (56px ornament, status in pressed red, KST time, sender email, reason as
  pre-wrap text, three 44px outline buttons). No admin link anywhere in the UI.
- Delete: bottom of the menu stays a quiet link; confirmation Modal with the two sentences and a typed "탈퇴" gate.
- Screens: privacy-impl-{mobile,desktop}, admin-impl-{mobile,desktop,forbidden}, delete-impl-confirm, story-impl-recheck.
