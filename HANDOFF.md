# QA handoff note · V1 Build the mobile web flow and live link · v2

**Test link:** https://barc0d2.github.io/lieferoo-last-100m/ — opens on a phone-sized screen
**Rider screen:** https://barc0d2.github.io/lieferoo-last-100m/rider.html
**Repository:** https://github.com/barc0d2/lieferoo-last-100m · **Commit / tag:** v2
**Change:** change request of 2026-11-27 (RQ1–RQ11) applied
**Tested on:** scripted run of both screens (66 checks). Not yet re-checked by hand on a phone after this change.

## How to test the core flow

Use one browser for both screens: the rider's taps reach the customer screen through browser storage.

1. Open the test link. A launch popup appears once. Tap **How it works**, then **Got it**.
2. Type `Hanbit` in the search field. Three addresses appear, each with the Korean building name and a **Similar name** warning.
3. Tap **Hanbit Village Complex 2 Apt.** (`ADR-002`). The warning callout asks if this is the right building. Tap **Yes, this one**.
4. Choose **Bldg 101 · 101동** and enter unit `1203`. Under each field, "Rider sees" shows `101동` and `1203호`.
5. Choose **There is a door code** → enter `4826#` → pick **Near the main gate** and **No sign on the building**. "Rider sees" shows `공동현관 비밀번호 4826#` and `정문 근처 · 간판 없음`. Tap **Save address**.
6. Choose **Leave at door, don't ring** (the Korean sentence is under it) and type the note `Baby is sleeping, please be quiet`. The "What your rider sees" card updates. Tap **Place order**.
7. On **Your order**, tap **Open the rider screen**. The screen title is **주문 수락** (04). Check the order from top to bottom:
   - `공동현관 비밀번호` `4826#`
   - `한빛마을2단지아파트` · `도로명 서울특별시 마포구 동교로51길 10` · the lot number address in small text · `101동 1203호`
   - `건물 찾는 단서`: `정문 근처`, `간판 없음`
   - `요청사항`: `문 앞에 두고 벨은 누르지 말아주세요`, then `고객 메모 · 원문 (번역 안 됨)` with the note exactly as typed
8. Tap **주문 수락**. The title changes to **배달 중** (05) with the same card in the same order.
9. Tap **확인했어요**. A line shows the time it was recorded. The browser console prints `rider_confirmation {"order_id":…,"value":"got_it","timestamp":…}`. All events of the order are in browser storage under `lieferoo.events.v1`.
10. Tap **배달 완료**. A `delivered` event is logged and the order moves to the **배달 완료** tab.
11. Go back to the customer screen (`index.html#status`). It shows **✓ Delivered, rider confirmed**, "Rider tapped “Got it” at HH:MM" and the rider preview card, read only.
12. To test on a second phone: on **Your order** tap **Copy the rider link** and open that link on the other phone. The delivered badge does not come back to the first phone (see Known bugs).

## Built

- 01 search with Korean building names and the "Similar name" warning — first screen
- 01b no results with "Pin it on the map" — type `zzzz`
- 02 address details: 동, 호, entry method, door code, landmark tags, each with "Rider sees" — after tapping a result
- 02b and 02c edge cases — see "States handled"
- 03 request presets with Korean sentences, free note, and the rider preview card (R1 layout) — after **Save address**
- 04 rider accept and 05 rider delivering with the fixed R1 order — `rider.html`
- 05 "확인했어요" / "정보가 불명확해요" and the `rider_confirmation` log
- "배달 완료" and the `delivered` event
- 06 customer order status with the delivered badge, the "Got it" time and the read-only preview — `index.html#status`
- Launch popup, "How it works" (no "translation" wording), rider notice (12/7 10:00 KST), customer launch date (12/8 10:00 KST)
- The 24 sample orders on the rider screen in the same R1 layout, with door codes found in the note — for example order `HN-20261012-0001`

## Not built (and why)

- `tip_amount` — on hold until the PM confirms it.
- Quick replies and the customer "Message" button — out of scope in the change request.
- Translation of the free note — by team decision. Saved and shown as typed.
- Sign-up, payment, shop and menu — out of scope in the brief. One fixed store and cart is used.
- Real map and address API — out of scope in the brief. "Pin it on the map" and "길찾기" show a message only.
- Server and database — a static site covers the core flow. Orders and events live in the browser, and the order travels in the rider link.
- Help Center and 라이더센터 pages — the links show a message until the real addresses are set.

## States handled

| State | Where | How to see it |
| --- | --- | --- |
| Empty field | 01 Search | With nothing typed, a prompt asks for a building or road name |
| No search results (01b) | 01 Search | Type `zzzz`. Tips and a **Pin it on the map** button appear |
| Missing 동 / 호 (02b) | 02 Address details | Tap **Save address** (shown disabled) with the fields empty. Both fields show an error and a callout appears at the top. The button stays disabled until they are filled |
| Similar name (02c) | 02 Address details | Pick a "Green Ville", "Saebom", "Hanbit" or "Ivy" building → callout with **Change building** / **Yes, this one** |
| Wrong unit number | 02 Address details | Unit `12 03!` → "Use letters, numbers and hyphens only." |
| Door code missing or wrong | 02 Address details | Choose **There is a door code** and leave it empty, or type `!!` |
| Preview · empty | 02 Address details | Before anything is entered, the preview card says there is nothing to show yet |
| Preview · error | 02 Address details | Choose a building (동) but leave the unit empty → the preview shows "호수가 없습니다" |
| Note too long | 03 Request | The field stops at 200 characters and shows a counter |
| Data did not load | Both screens | Turn the network off and reload → message with a **Try again** button |
| No orders in a tab | Rider list | Shown when a tab has no orders |
| Broken rider link | Rider screen | Open `rider.html#o=abc` → "주문 링크를 읽을 수 없습니다" |
| Unknown order | Rider screen | Open `rider.html#/order/NOPE` → "주문을 찾을 수 없습니다" |
| No door code | Rider screen | An order without a code says so in the door code card |

## Known bugs

- The delivered badge and the "Got it" time do not reach a customer on another device — place an order on phone A, open the rider link on phone B, tap **확인했어요** and **배달 완료** — workaround: use one browser for both screens (a server is needed to fix this).
- An order placed on one phone is not on another phone's rider list — workaround: open the rider link from **Your order**.
- A rider link made before this change no longer opens — it shows "주문 링크를 읽을 수 없습니다" — workaround: place the order again.
- A door code without `#` or `*` is not found in old sample orders — open order `HN-20261012-0019` — workaround: the original note is always shown below.
- After a full reload on step 2 or 3, the flow returns to the search screen — workaround: none; the form is kept only while the page stays open.
- Screenshots in the README show the layout before this change.
