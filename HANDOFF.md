# QA handoff note · V1 Build the mobile web flow and live link · v1

**Test link:** https://barc0d2.github.io/lieferoo-last-100m/ — opens on a phone-sized screen
**Rider screen:** https://barc0d2.github.io/lieferoo-last-100m/rider.html
**Repository:** https://github.com/barc0d2/lieferoo-last-100m · **Commit / tag:** v1
**Tested on:** Chrome, mobile view 390×844 and 320×640 (automated run, 43 checks)

## How to test the core flow

1. Open the test link. Type `Hanbit` in the search field. Three addresses appear.
2. Tap **Hanbit Village Complex 2 Apt.** (`ADR-002` in sample_addresses.json). A warning lists the two other "Hanbit" buildings.
3. Choose **Bldg 101 · 101동**, enter unit `1203`, choose floor `12F`, tap **Next**.
4. Choose **Leave at door, don't ring** → **There is a door code** → enter `4826#` → tick **It's the building at the back** → type the free note `Baby is sleeping, please be quiet` → **Next**.
5. On **Check and order**, the "What your rider sees" card already shows the order in Korean. Tap **Place order**.
6. Tap **Open the rider screen**. Check that the top of the screen shows, in Korean:
   - `한빛마을2단지아파트` and `101동 1203호` `12층`
   - `도로명 서울특별시 마포구 동교로51길 10`
   - `공동현관 비밀번호 4826#`
   - `문 앞에 두고 벨은 누르지 말아주세요`
   - `뒤쪽 건물입니다`
   - the free note, exactly as typed
7. Tap **배달 완료**. The badge changes to "배달 완료" and a "완료 시각" row appears. Go back: the order is now under the **배달 완료** tab.
8. To test on a second phone: on the Done screen tap **Copy the rider link** and open that link on the other phone.

## Built

- Address search in English or Korean — first screen of the test link
- Address details with building (동) picker, unit number and floor — after tapping a search result
- Similar name warning — search `Green`, tap any "Green Ville"
- Notes for the rider (handover, entrance, door code, seven notes, free note) — step 3
- Check and order, with a Korean preview of the rider screen — step 4
- Rider order list with "배달 중" and "배달 완료" tabs — `rider.html`
- Rider order detail in Korean — tap any order in the list
- Mark as delivered, and undo — buttons at the bottom of the order detail
- Rider link that carries the order to another device — Done screen
- The 24 sample orders on the rider screen, with door codes found in the note — `rider.html`, for example order `HN-20261012-0001`

## Not built (and why)

- Sign-up, payment, shop and menu — out of scope in the brief. One fixed store and cart is used.
- Real map and address API — out of scope in the brief. "길찾기" shows a message only.
- Machine translation of the free note — not required. The note is shown as typed, marked as not translated.
- Server and database — a static site covers the core flow. Orders live in the browser and in the rider link.
- Calling the customer — sample phone numbers are dummy values. "전화" shows a message only.

## States handled

| State | Where | How to see it |
| --- | --- | --- |
| Empty field | Search | Open the test link. With nothing typed, a prompt asks for a building or road name |
| Empty field | Address details | Tap **Next** without a building or unit. Both fields show an error and the first one gets focus |
| Empty field | Notes for the rider | Choose **There is a door code** and tap **Next** with the code empty |
| No search results | Search | Type `zzzz`. A message with three tips appears |
| Wrong or incomplete address | Address details | Unit `12 03!` → "Use letters, numbers and hyphens only." |
| Wrong or incomplete address | Address details | Pick a "Green Ville", "Saebom", "Hanbit" or "Ivy" building → similar name warning |
| Wrong or incomplete address | Address details | Search `Sinheung-ro 20`, tap the result → notice that the building has no registered name |
| Wrong door code | Notes for the rider | Code `abc` → "Use 3 to 10 digits, # and * only." |
| Note too long | Notes for the rider | The field stops at 200 characters and shows a counter |
| Data did not load | Both screens | Turn the network off and reload → message with a **Try again** button |
| No orders in a tab | Rider list | Shown when a tab has no orders |
| Broken rider link | Rider screen | Open `rider.html#o=abc` → "주문 링크를 읽을 수 없습니다" |
| Unknown order | Rider screen | Open `rider.html#/order/NOPE` → "주문을 찾을 수 없습니다" |
| Sample order with an empty detailed address | Rider screen | Open order `HN-20261012-0003` → warning to check the customer note |

## Known bugs

- An order placed on one phone is not on another phone's rider list — place an order, open `rider.html` on a different phone — workaround: open the rider link from the Done screen.
- "배달 완료" is not sent back to the customer's device — mark an order as delivered, then look at the customer phone — workaround: none (needs a server).
- A door code without `#` or `*` is not found in old sample orders — open order `HN-20261012-0019` ("bimilbeonho 6262 byeol") — workaround: the original note is always shown below.
- After a full reload on step 2, 3 or 4, the flow returns to the search screen — reload the page on **Notes for the rider** — workaround: none; the form is kept only while the page stays open.
