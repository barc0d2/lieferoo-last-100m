# Lieferoo · The last 100 m

A mobile web demo where a foreign customer enters a delivery address and rider notes in English, and the rider reads the same order in Korean on one screen.

**Live demo:** https://barc0d2.github.io/lieferoo-last-100m/ · kept live after the project ends
**Rider screen:** https://barc0d2.github.io/lieferoo-last-100m/rider.html
**Figma:** see the D1 handoff (Customer screens and rider screen) on the workboard · **My role:** Developer

## Problem and solution

- **Problem:** Lieferoo shows its screens in English, but the detailed address and the rider note reach Korean-speaking riders exactly as the customer typed them. In the 20 English-app sample orders, 11 hide a door code inside a free-text note, 3 notes are in Japanese, Chinese or Vietnamese, and the unit is written in a different format almost every time ("1203, Bldg 101", "102-1501", "#715", "Flat 2B").
- **Solution:** The customer picks instead of typing, and each pick has a fixed Korean label.
  1. The customer searches the address, then chooses the building (동) and enters only the unit number.
  2. The customer chooses how to receive the order, how the rider gets in (with a door code field), and other notes from a list.
  3. The rider screen shows the building, unit, door code and notes in Korean at the top. The free note is still shown, exactly as typed, below them.

No translation service is used. Every Korean line on the rider screen comes from a fixed label or from the Korean fields of the sample address data.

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

**Built**
- Address search — finds a building by the start of any word in its name or address, in English or Korean ("Hanbit", "Donggyo-ro 51", "Yeonnam", "한빛마을").
- Address details — address type (road name or lot number), building (동) picker for addresses with several buildings, unit number, optional floor.
- Similar name warning — tells the customer when other buildings start with the same name (Green Ville, Saebom, Hanbit, Ivy).
- Notes for the rider — how to receive, how to get in (door code, lobby panel, guard, open door), seven common notes, and a free note of up to 200 characters.
- Check and order — a summary with an "Edit" link for each row, plus a preview of the rider screen in Korean.
- Rider order list — "배달 중" and "배달 완료" tabs with the 24 sample orders and any order placed in this demo.
- Rider order detail — building, unit, address, entrance, handover, notes and the customer's free note, in Korean.
- Order status — the rider marks an order as delivered (`delivering` → `delivered`, with `delivered_at`).
- Rider link — the order travels inside the link, so the rider screen opens on another phone.

**Not built (and why)**
- Sign-up, payment, choosing a shop or menu — out of scope in the brief. The demo uses one fixed store and cart.
- Real map and address API — out of scope in the brief. Search runs on the 30 sample addresses, and the "길찾기" button only shows a message.
- Machine translation of the free note — not required by the brief. The note is shown as typed and marked as not translated.
- A server or database — a static site was enough for the core flow. Orders are kept in the browser and in the rider link.
- Calling the customer — the sample phone numbers are dummy values, so the "전화" button only shows a message.

## Data

- Sample data used: `data/B1_sample_addresses.json` (30 addresses) · `data/B2_sample_orders.json` (24 orders). Both files are unchanged.
- Data changes: no field was renamed or deleted. Orders placed in this demo use the same shape as the sample orders, with these added fields:

| Field | Type | Example | Description |
| --- | --- | --- | --- |
| `delivery_address.building_type` | string | `"apartment"` | Copy of the B1 field, so the rider screen can show the building type |
| `delivery_address.sub_building` | string \| null | `"101동"` | Building the customer chose from `sub_buildings`. `null` if the address has one building |
| `delivery_address.unit` | string | `"1203"` | Unit or room number only. `""` if the customer left it empty (houses only) |
| `delivery_address.floor` | string \| null | `"12"` | `"B1"`, `"1"`–`"40"` or `"RF"` (rooftop). `null` if not set |
| `rider_request.entry_method` | string \| null | `"GATE_CODE"` | `GATE_CODE`, `CALL_UNIT`, `GUARD` or `OPEN`. `null` if not set |
| `rider_request.entry_code` | string | `"4826#"` | Door code (3–10 digits, `#`, `*`). `""` unless `entry_method` is `GATE_CODE` |
| `rider_request.clues` | string[] | `["BACK_BUILDING"]` | Notes picked from a list. `[]` if none |
| `source` | string | `"web_demo"` | Marks an order placed in this demo |

`delivery_address.detail` is still filled, built from the fields above (for example `"Bldg 101, Unit 1203, 12F"`), so anything that reads the old field keeps working.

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
    "detail": "Bldg 101, Unit 1203, 12F",
    "sub_building": "101동",
    "unit": "1203",
    "floor": "12"
  },
  "rider_request": {
    "preset": "LEAVE_AT_DOOR_NO_RING",
    "text": "Baby is sleeping, please be quiet",
    "entry_method": "GATE_CODE",
    "entry_code": "4826#",
    "clues": ["BACK_BUILDING"]
  }
}
```

Codes and their labels (`preset`, `entry_method`, `clues`) are in `js/shared.js`. The review of how the data is stored and passed today is in [docs/V0_data_review.md](docs/V0_data_review.md).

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
- **Hardest problem:** with no server, an order placed on one phone did not exist on another. I put only what the customer entered into the rider link (about 350 characters) and rebuild the full order from the sample address data when the link opens.

## AI usage

- The first version of the code and of this README was generated with Claude Code (Anthropic).
- An automated browser run (Chrome at 390×844 and 320×640) was used to check the core flow, the empty and error states, the rider link on a second device, and text escaping. The steps are listed in [HANDOFF.md](HANDOFF.md).
- No AI runs inside the app. It makes no API calls.

## Known issues

- Orders are not shared between devices automatically — open the rider link (Done screen → "Copy the rider link") on the other phone.
- "배달 완료" is saved in the rider's browser only — the customer's phone is not told. A server is needed for that.
- The free note is not translated — a note written in another language reaches the rider as typed. The pick lists exist so the important parts do not depend on it.
- Door codes shown for the sample orders are found by a simple pattern in the note (for example `4826#`). A code written without `#` or `*` is not found, so the original note is always shown below.
- The address search knows only the 30 sample addresses.
- Floors stop at 40, and only one basement level (B1) can be chosen.

## Team

| Role | Name | GitHub | What they built |
|---|---|---|---|
| Developer | 전진영 | @barc0d2 | Customer and rider screens, data structure, deployment |
| Designer | Koready (bot teammate) | — | Customer screens, rider screen, design foundations |
| PM | Clare | — | PRD, QA and review |
| Marketer | Keenjio | — | Launch plan, creative set and promise list |
