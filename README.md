# Lieferoo · The last 100 m

A mobile web demo where a foreign customer enters a delivery address and rider notes in English, and the rider reads the same order in Korean on one screen.

**Live demo:** https://barc0d2.github.io/lieferoo-last-100m/ · kept live after the project ends
**Rider screen:** https://barc0d2.github.io/lieferoo-last-100m/rider.html
**Figma:** see the D1 handoff (Customer screens and rider screen) on the workboard · **My role:** Developer

## Problem and solution

- **Problem:** Lieferoo shows its screens in English, but the detailed address and the rider note reach Korean-speaking riders exactly as the customer typed them. In the 20 English-app sample orders, 11 hide a door code inside a free-text note, 3 notes are in Japanese, Chinese or Vietnamese, and the unit is written in a different format almost every time ("1203, Bldg 101", "102-1501", "#715", "Flat 2B").
- **Solution:** The customer picks instead of typing, and each pick has a fixed Korean label.
  1. The customer searches the address, then chooses the building (동), enters the unit number (호), says how the rider gets in (with a door code field) and picks clues to find the building. Under each field, "Rider sees" shows the Korean value.
  2. The customer picks a request. Each option shows the Korean sentence the rider reads. A free note is kept as typed.
  3. The rider screen shows, in a fixed order: door code → building name, road address, 동/호 → clues to find the building → request and the original note.
  4. The rider taps "확인했어요" or "정보가 불명확해요", then "배달 완료". The customer sees "✓ Delivered, rider confirmed".

The free note is never translated. Only the original is saved and shown, with the label "고객 메모 · 원문 (번역 안 됨)". Every Korean line on the rider screen comes from a fixed label or from the Korean fields of the sample address data.

## Screenshots

| Customer · search | Customer · notes | Customer · check | Rider · order detail |
| --- | --- | --- | --- |
| ![Address search](docs/screenshots/01-search.png) | ![Notes for the rider](docs/screenshots/03-notes.png) | ![Check and order](docs/screenshots/04-review.png) | ![Rider order detail](docs/screenshots/06-rider-detail.png) |

More: [address details](docs/screenshots/02-details.png) · [no search results](docs/screenshots/05-no-results.png) · [rider list](docs/screenshots/07-rider-list.png) · [a sample order on the rider screen](docs/screenshots/08-rider-sample-order.png)

## How to run

```bash
git clone https://github.com/barc0d2/lieferoo-last-100m.git
cd lieferoo-last-100m
npx serve .     # opens http://localhost:3000
```

There is no build step and no `npm install`. Any static file server works. Opening `index.html` by double-click does not work, because the browser blocks loading the JSON files from `file://`.

Node version: any version that runs `npx serve` (checked with Node 22). Environment variables: None.

## Scope

**Built** (includes the change request of 2026-11-27, RQ1–RQ11)
- 01 Address search — every result shows the Korean building name and the Korean road address. A "Similar name" warning marks buildings that are easy to mix up (Green Ville, Saebom, Hanbit, Ivy).
- 01b No results — empty state with tips and a "Pin it on the map" button.
- 02 Address details — building (동), unit number (호), entry method, door code and landmark tags. "Rider sees" + the Korean value updates under each field while typing.
- 02b Missing 동/호 — field errors, an error callout at the top, and a disabled "Save address" button.
- 02c Similar name — warning callout with "Change building" / "Yes, this one".
- 03 Request — preset options with the Korean sentence under each, a free note of up to 200 characters, and the "What your rider sees" card in the R1 layout (Rider Preview, with an empty state and an error state for a missing unit number).
- 04 Rider · accept and 05 Rider · delivering — the same R1 card in a fixed order: door code card → building name · road address · 동/호 → landmarks → request preset + original note.
- 05 Rider confirmation — "확인했어요" / "정보가 불명확해요" at the bottom, logged per order as `rider_confirmation`.
- Delivered — "배달 완료" logs a `delivered` event.
- 06 Customer · order status — "✓ Delivered, rider confirmed" badge, the time the rider tapped "Got it", and the rider preview card (read only).
- Launch — customer popup and "How it works" screen (customer launch: Dec 8, 10:00 KST), rider notice on the order list (Dec 7, 10:00 KST), Help Center and 라이더센터 links.
- Rider order list — "배달 중" and "배달 완료" tabs with the 24 sample orders and any order placed in this demo.
- Rider link — the order travels inside the link, so the rider screen opens on another phone.

**Not built (and why)**
- `tip_amount` (0 / 1000 / 2000 / 3000 / custom) — on hold until the PM confirms it. No field and no screen yet.
- Quick replies and the customer "Message" button — removed from the scope in the change request.
- Translation of the free note — by team decision (RQ1 · RQ6). The note is saved and shown as typed.
- Sign-up, payment, choosing a shop or menu — out of scope in the brief. The demo uses one fixed store and cart.
- Real map and address API — out of scope in the brief. Search runs on the 30 sample addresses. "Pin it on the map" and "길찾기" only show a message.
- A server or database — a static site was enough for the core flow. Orders and events are kept in the browser, and the order also travels in the rider link.
- Calling the customer — the sample phone numbers are dummy values, so the "전화" button only shows a message.
- Help Center and 라이더센터 pages — the links are in place, but the real addresses are not set yet (`HELP_CENTER_URL`, `RIDER_CENTER_URL` in `js/shared.js`).

## Data

- Sample data used: `data/B1_sample_addresses.json` (30 addresses) · `data/B2_sample_orders.json` (24 orders). Both files are unchanged.
- Data changes: no existing field was renamed or deleted, and `store_request` is unchanged. Orders placed in this demo use the same shape as the sample orders, with these added fields (`snake_case`):

| Field | Type | Example | Description |
| --- | --- | --- | --- |
| `delivery_address.sub_building` | string \| null | `"101"` | Building (동) the customer chose. `null` if the address has one building |
| `delivery_address.unit_number` | string | `"1203"` | Unit number (호) only. `""` if left empty (houses only) |
| `delivery_address.entry_method` | string \| null | `"door_code"` | `door_code`, `no_code`, `call_at_gate` or `security_desk`. `null` if not set |
| `delivery_address.door_code` | string | `"4826#"` | Door code as a string (2–12 numbers, letters, `#`, `*`). `""` unless `entry_method` is `door_code` |
| `delivery_address.landmark_tags` | string[] | `["near_main_gate"]` | `first_left_of_main_gate`, `near_main_gate`, `next_to_convenience_store`, `no_sign`. `[]` if none |
| `delivery_address.building_type` | string | `"apartment"` | Copy of the B1 field |
| `rider_display_ko` | object | see the example | The Korean values the rider sees for the structured fields, saved under the same order ID as the original note |
| `source` | string | `"web_demo"` | Marks an order placed in this demo |

Existing fields used as they are: `building_name_en` / `building_name_ko`, `road_address_en` / `road_address_ko`, `rider_request.preset`, `rider_request.text` (max 200 characters, saved as typed). The road name address is the main address (`address_type` is always `road`), and the lot number address is shown small below it. `delivery_address.detail` is still filled, built from the fields above (for example `"Bldg 101, Unit 1203"`), so anything that reads the old field keeps working.

`tip_amount` is not added yet. It is on hold until the PM confirms it.

Landmark tags:

| Code | Customer app (English) | Rider app (Korean) |
| --- | --- | --- |
| `first_left_of_main_gate` | First building on the left of the main gate | 정문 왼쪽 첫 번째 건물 |
| `near_main_gate` | Near the main gate | 정문 근처 |
| `next_to_convenience_store` | Next to a convenience store | 편의점 옆 |
| `no_sign` | No sign on the building | 간판 없음 |

Events are logged per order ID (browser storage key `lieferoo.events.v1`, also printed to the console):

| Event | Shape | When |
| --- | --- | --- |
| `order_accepted` | `{order_id, timestamp}` | The rider taps "주문 수락" (04) |
| `rider_confirmation` | `{order_id, value: "got_it" \| "info_unclear", timestamp}` | The rider taps "확인했어요" or "정보가 불명확해요" (05) |
| `delivered` | `{order_id, timestamp}` | The rider taps "배달 완료" |

One full example:

```json
{
  "order_id": "WEB-20261127-LEK9",
  "status": "delivering",
  "app_language": "en",
  "delivery_address": {
    "address_id": "ADR-002",
    "address_type": "road",
    "building_name_ko": "한빛마을2단지아파트",
    "road_address_ko": "서울특별시 마포구 동교로51길 10",
    "detail": "Bldg 101, Unit 1203",
    "sub_building": "101",
    "unit_number": "1203",
    "entry_method": "door_code",
    "door_code": "4826#",
    "landmark_tags": ["near_main_gate", "no_sign"]
  },
  "rider_request": {
    "preset": "LEAVE_AT_DOOR_NO_RING",
    "text": "Baby is sleeping, please be quiet"
  },
  "rider_display_ko": {
    "building_name": "한빛마을2단지아파트",
    "road_address": "서울특별시 마포구 동교로51길 10",
    "jibun_address": "서울특별시 마포구 연남동 240-15",
    "sub_building": "101동",
    "unit_number": "1203호",
    "entry": "공동현관 비밀번호 4826#",
    "landmark_tags": ["정문 근처", "간판 없음"],
    "preset": "문 앞에 두고 벨은 누르지 말아주세요"
  }
}
```

Codes and their labels (`preset`, `entry_method`, `landmark_tags`) are in `js/shared.js`. The review of how the data is stored and passed today is in [docs/V0_data_review.md](docs/V0_data_review.md); it describes the first structure, and this section is the current one.

## Tech stack

| Area | Choice | Why |
|---|---|---|
| Language · framework | HTML, CSS and plain JavaScript, no framework | Three screens and two JSON files do not need a build step. Nothing to install, and nothing that can break at deploy time |
| Styling | One CSS file with the Lieferoo design tokens (`B4_design_tokens.css`) | The team shares the same token names in Figma and in code |
| Data | Static JSON loaded with `fetch`, orders in `localStorage` and in the rider link | The brief allows the provided data only, and a static site stays live for free after the project |
| Hosting | GitHub Pages | Deploys from the same public repository on every push, with an https:// link |

## Open-source libraries

No library is used in the app. The pages load only the files in this repository.

| Library | Version | What we use it for | Why we chose it | Alternatives we considered |
|---|---|---|---|---|
| None (runtime) | — | — | The browser's own `fetch`, `localStorage` and `URL` cover everything the three screens need | React + Vite: more setup and a build step for three screens |
| serve (local preview only, not a dependency) | run with `npx` | Serves the folder on localhost | One command, no config file | `python -m http.server`: works the same, but not every Windows machine has Python |

## My role and contribution

- **Built:** both customer screens and the rider screens, the address search, the input rules, the order data structure, the rider link, and the GitHub Pages deployment.
- **Decisions:**
  - Pick lists with fixed Korean labels instead of machine translation — a wrong translation of a door code or a building is worse than no translation, and fixed labels can be checked by the PM.
  - Added fields only, and kept `detail` filled — the data guide says existing fields must not be renamed or deleted.
  - The same input rules run on the form and on the rider link — a changed link cannot put unchecked text into the structured fields.
- **Hardest problem:** with no server, an order placed on one phone did not exist on another. I put only what the customer entered into the rider link (about 300 characters) and rebuild the full order from the sample address data when the link opens.

## AI usage

- The first version of the code and of this README was generated with Claude Code (Anthropic).
- The first version was checked with an automated browser run (Chrome at 390×844 and 320×640). The change request of 2026-11-27 was checked with a scripted run of both screens (66 checks: fields, R1 order, events, edge cases, text escaping). The steps are listed in [HANDOFF.md](HANDOFF.md).
- No AI runs inside the app. It makes no API calls.

## Known issues

- Orders and events are not shared between devices automatically — open the rider link (order status screen → "Copy the rider link") on the other phone.
- "✓ Delivered, rider confirmed" reaches the customer screen only in the same browser as the rider screen — the events are kept in browser storage. A server is needed to send them to another device.
- The free note is not translated — by team decision. A note written in another language reaches the rider as typed.
- Door codes shown for the sample orders are found by a simple pattern in the note (for example `4826#`). A code written without `#` or `*` is not found, so the original note is always shown below.
- "Pin it on the map" only shows a message — the map is out of scope.
- The Help Center and 라이더센터 links only show a message until the real addresses are set.
- `tip_amount` is not built — on hold until the PM confirms it.
- The screenshots above were taken before the change request of 2026-11-27 and show the earlier layout.
- The address search knows only the 30 sample addresses.

## Team

| Role | Name | GitHub | What they built |
|---|---|---|---|
| Developer | 전진영 | @barc0d2 | Customer and rider screens, data structure, deployment |
| Designer | Koready (bot teammate) | — | Customer screens, rider screen, design foundations |
| PM | Clare | — | PRD, QA and review |
| Marketer | Keenjio | — | Launch plan, creative set and promise list |
