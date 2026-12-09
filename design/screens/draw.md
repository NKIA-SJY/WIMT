# 직접 그리기 (/t/:key/decorate, 종류 + 그리기 단계) — 디자인 분석

Higgsfield 시안은 만들지 못했습니다. 통제 결정 R14에 따라 9:16 시안 1장(gpt_image_2_6, `use_free_gens`)을 1회 시도했으나 "use_free_gens is not supported for gpt_image_2_6" 로 즉시 거부되었고, 유료 모델은 쓰지 않았습니다. DESIGN.md 와 구현된 `frame-impl-photo.png`, `decorate-impl-pick.png` 를 바탕으로 분석해 구현했습니다.

## 종류 — `draw-impl-kind.png`
세 가지 방법이 한눈에: 위에서부터 큰 선택 줄 "직접 그리기"(연필 아이콘, 틀도 그림도 내 손으로 그려요) · "사진 넣기"(별 틀 아이콘) · "완성 장식 8가지 중에 골라요" + 기존 4x2 그리드. 선택 줄은 72px, 먹색 2px 테두리, 반투명 종이 바탕. 그림이 가장 위라 가장 먼저 보임.

## 그리기 — `draw-impl-frame.png`, `draw-impl-paint.png`
제목 "직접 그려요" → 두 개의 토글 "그림 그리기 / 틀 모양" → 정사각 캔버스(min(86vw, 52svh, 360px)) → 도구. 틀 모양: 5종 + "내가 그리기"(한 손가락으로 닫힌 선, 너무 작으면 "조금 더 크게 그려 주세요", 성공하면 "다시 그리기"). 그림 그리기: 펜 5색 + 지우개 / 굵기 3 + 되돌리기(30) / 바탕 6색. 모든 도구 44px 이상, 선택 = 빨강.

## 데스크톱 — `draw-impl-desktop.png`
520px 열 가운데 정렬, 캔버스 360px.
