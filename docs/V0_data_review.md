# V0 · How address and request data is stored and passed today

> Developer review for the PM · Lieferoo "The last 100 m" · v1 · 2026-11-27
> Sources: `B1_sample_addresses.json` (30 addresses), `B2_sample_orders.json` (24 orders), `B3_data_spec.md`, current app screens 01–04.
> All counts below were computed from the sample files.

## 1. Summary

- The address itself is safe. Every order carries the Korean building name and both Korean addresses, copied from the address record.
- Everything after the building is free text: the detailed address (`delivery_address.detail`) and the rider note (`rider_request.text`). Both are saved as typed and shown to the rider as typed. Nothing is translated or checked.
- That free text is where the rider needs the most help: which building, which unit, the door code, and how to get in. So the fix belongs in what we **store**, not only in how the rider screen looks.

## 2. How the data is stored today

**Address (`B1`, one record per building)** — stored in both languages.

| What | Fields | Language |
| --- | --- | --- |
| Building name | `building_name_ko`, `building_name_en` | Korean and English. `null` for 9 of 30 buildings |
| Buildings inside one address | `sub_buildings` (for example `["101동", "102동"]`) | Korean only. 7 of 30 addresses have them |
| Road name address | `road_address_ko`, `road_address_en` | Both |
| Lot number address | `jibun_address_ko`, `jibun_address_en` | Both |
| Pin | `location.lat`, `location.lng` | — |

**Order (`B2`)** — what the customer adds at order time.

| What | Field | Type | Stored as |
| --- | --- | --- | --- |
| Which address | `delivery_address.address_id` + copies of the B1 fields | string | Fixed values, both languages |
| Address type | `delivery_address.address_type` | `road` \| `jibun` | Fixed value |
| Detailed address | `delivery_address.detail` | string | **Free text, as typed** |
| How to receive | `rider_request.preset` | one of 4 codes \| `null` | Fixed value with a Korean label |
| Note to the rider | `rider_request.text` | string, max 200 | **Free text, as typed** |
| Note to the store | `store_request.text` | string | Free text, as typed |

## 3. How the data is passed today

| Step | Screen | What happens to the data |
| --- | --- | --- |
| 1. Search | Customer app 01 | The keyword is split into words. A building matches only when **every word equals a whole word** of its English name or address |
| 2. Address details | Customer app 02 | The customer chooses `road` or `jibun` and types one free-text line → `delivery_address.detail` |
| 3. Checkout | Customer app 03 | One optional preset + one free-text note → `rider_request` |
| 4. Order record | — | B1 fields are copied into the order. `detail` and `text` are saved unchanged |
| 5. Rider order detail | Rider app 04 (Korean) | Shows `building_name_ko`, the Korean address of the chosen type, `detail` as typed, the Korean preset label, `text` as typed |

Only the preset changes language on the way. `sub_buildings` is never used: the customer is not asked which building (동), and the rider is not shown one.

## 4. What breaks on the way

Counts are for the 20 orders placed in the English app.

| # | Finding | Count | Examples (order number) |
| --- | --- | --- | --- |
| 1 | The door code is inside the free-text note | 11 of 20 | `0001` "Gate code is 4826#…", `0002` "Door pw *2580" |
| 2 | The note is not in English or Korean | 4 of 20 | `0004` Japanese, `0007` Chinese, `0018` Vietnamese, `0019` Korean in Latin letters ("mun ape dueseyo") |
| 3 | The unit is written in a different format each time | 16 formats in 20 orders | "1203, Bldg 101", "102-1501", "#715", "Flat 2B", "201号室", "Phòng 312", "rooftop" |
| 4 | The address has several buildings, but the building is free text or missing | 5 of 5 such orders | "Bldg 101", "Building B", "102-" prefix, and `0003` has an empty detail with the building only in the note |
| 5 | The detailed address is empty | 1 of 20 | `0003` (the unit is in the rider note instead) |
| 6 | The building has no registered name, so the rider gets only an address and an English description | 5 of 20 | `0002` "White building next to a small laundry", `0017` "glass door next to the pilates studio" |
| 7 | The customer has to warn about a building with a similar name | 3 of 20 | `0005` "Green Ville 2 not Green Ville!", `0014` "Saebom PARK, not Saebom Apt", `0016` "Ivy Officetel, NOT Ivy Residence" |
| 8 | A request for the store is written in the rider note | 3 of 20 | `0009` "No pickles", `0012` "No cilantro", `0016` "No spicy" |
| 9 | No preset chosen, so the rider gets no Korean line at all | 2 of 20 | `0003`, `0018` |

**Search (step 1) fails on normal input**, because it needs whole words:

| The customer types | Result today | Why |
| --- | --- | --- |
| `Yeonnam` | 0 addresses | The stored word is `Yeonnam-dong` |
| `Donggyo-ro 51` | 0 addresses | The stored word is `51-gil` |
| `hanbit vil` | 0 addresses | A part of a word never matches |
| `Green Ville` | 3 addresses in two districts | Nothing tells the customer which one is theirs |

## 5. Technical limits

- **No translation.** We have no translation service, and the brief does not ask for one. Korean text on the rider screen can come only from fixed labels or from the Korean fields in B1.
- **No server.** The demo is a static site. An order is kept in the browser that placed it. To reach another device it has to travel in a link.
- **30 addresses only.** Search runs on the sample file. There is no real address API.
- **Pins and phone numbers are fictional.** Navigation and calling can be shown as buttons but must not be connected.
- **Existing fields cannot be renamed or deleted** (data spec §5). We can only add fields.
- **Old orders stay as they are.** The 24 sample orders have only free text. The rider screen must still show them.

## 6. Proposed data structure (first version)

Keep every existing field. Add structured fields beside the free text, so each thing the rider needs has its own field and a fixed Korean label.

| Field | Type | Example | Rider sees |
| --- | --- | --- | --- |
| `delivery_address.sub_building` | string \| null | `"101동"` | `101동` (chosen from `sub_buildings`, required when the address has them) |
| `delivery_address.unit` | string | `"1203"` | `1203호` |
| `delivery_address.floor` | string \| null | `"12"`, `"B1"`, `"RF"` | `12층`, `지하 1층`, `옥탑` |
| `delivery_address.building_type` | string | `"apartment"` | `아파트` (copy of B1) |
| `rider_request.entry_method` | string \| null | `"GATE_CODE"` | `공동현관 비밀번호` |
| `rider_request.entry_code` | string | `"4826#"` | `4826#` (digits, `#`, `*`) |
| `rider_request.clues` | string[] | `["BACK_BUILDING"]` | `뒤쪽 건물입니다` |
| `rider_request.preset` (existing) | string \| null | `"LEAVE_AT_DOOR_NO_RING"` | `문 앞에 두고 벨은 누르지 말아주세요` |
| `rider_request.text` (existing) | string | `"Baby is sleeping"` | As typed, marked "고객이 쓴 그대로" |
| `delivery_address.detail` (existing) | string | `"Bldg 101, Unit 1203, 12F"` | Not shown for new orders. Built from the fields above so old readers keep working |

`entry_method` values: `GATE_CODE` · `CALL_UNIT` · `GUARD` · `OPEN`.
`clues` values: `BACK_BUILDING` · `UNDERGROUND_ONLY` · `OUTSIDE_STAIRS` · `NO_SIGN` · `NOT_WITH_GUARD` · `MEET_LOBBY` · `KNOCK`. Each one comes from a note that appears in the sample orders.

One example:

```json
{
  "delivery_address": {
    "address_id": "ADR-002",
    "address_type": "road",
    "building_name_ko": "한빛마을2단지아파트",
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

**How each finding is covered**

| Finding | Covered by |
| --- | --- |
| 1 Door code in the note | `entry_method` + `entry_code` |
| 2 Note in another language | Pick lists carry the important parts. The free note stays, marked as not translated |
| 3 Unit formats | `unit` holds the number only, shown as `…호` |
| 4 Building missing | `sub_building`, required when the address has several buildings |
| 5 Empty detail | `unit` is required, except for houses |
| 6 No building name | `clues` (`NO_SIGN`, `OUTSIDE_STAIRS`, `BACK_BUILDING`) and a notice on the customer screen |
| 7 Similar names | A warning on the customer screen that lists the other buildings. No data change |
| 8 Store request in the rider note | Not covered. See question 3 below |
| 9 No preset | Not forced. The rider screen says that the customer did not choose one |
| Search | Match the start of any word, split hyphenated words, and search the Korean fields too |

## 7. Questions for the PM

1. **Is the door code allowed on the rider screen as plain text?** It is shown that way today (inside the note). The proposal keeps that, but in its own field.
2. **Is the list of seven notes (`clues`) right?** They come from the sample orders. Tell me which to add or drop before the screens are built.
3. **Should the checkout screen separate "for the store" from "for the rider" more clearly?** Three customers wrote food requests in the rider note. This is a design question more than a data question.
4. **Old orders:** is it acceptable to show a door code found by a pattern in the note (for example `4826#`), marked as "found automatically"? If not, old orders are shown exactly as today.

## 8. Dev setup

- Repository: https://github.com/barc0d2/lieferoo-last-100m (public, `README.md` at the root)
- Live link: https://barc0d2.github.io/lieferoo-last-100m/
- The README "Data" section lists the same added fields as section 6.
