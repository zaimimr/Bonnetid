# Fixed info field on the TV screens

## Why
Many mosques want information that never leaves the screen, above all Vipps and its QR code, on every layout. Today the code follows each screen and disappears when screens rotate. Sal 2, Iqamah, Ramadan iftar, dua and night have no Vipps at all, and Bønnesal shows only the number.

## Goals
- One field that stays put while the screens change beside it, available on all 12 screens.
- The mosque picks the position: right side (default) or bottom strip.
- Set up from the TV or the phone page.

## Non-goals
- Images, posters, sound and several rotating messages.
- Editing the Vipps number. It comes from IRN's register.
- Mac, Windows and web screen. Separate project, next in line.

## Approaches
- Right side: large code, smaller prayer times. Chosen as default.
- Bottom strip: smaller code, slightly larger prayer times. Chosen as option.
- Floating code in a corner: rejected, it covers prayer times.
- Rebuilding all 12 layouts for the smaller area: rejected, too much to get wrong. The screens are scaled instead.

User decision 2027-01-01: "Both, let the user choose. But right side default".

## Design
Settings, synced between TV and phone:

| Key | Values | Default |
|---|---|---|
| `fixed` | `off`, `side`, `bottom` | `off` |
| `fixedText` | up to 80 characters | empty |
| `fixedHide` | list of screen ids | empty |

- Turning the field on picks `side`. It is off until then, so no installed screen changes by itself.
- Content: "Støtt moskeen", Vipps code, Vipps number, own text. Without a Vipps link only the number shows. With neither number nor text the field is not drawn.
- Side: 360 px column. The screen is laid out at 1920 x 1329 and scaled to 81 %, which fills the remaining 1560 x 1080.
- Bottom: 150 px strip. The screen is laid out at 2230 x 1080 and scaled to 86 %, which fills the remaining 1920 x 930.
- The field takes dark colours on the dark screens and follows the night dimming.
- While the field shows Vipps, the screen beside it hides its own Vipps.
- TV menu: new "Fast felt" page with position and one switch per screen, live preview as today. Own text is typed on the phone, since the TV menu has no keyboard.
- Phone page: same choices plus the text field. Previews show the field.

## Touches
- `tv/src`: `settings.ts`, `remote.ts`, `App.tsx`, `screens.tsx`, `Setup.tsx`, pure helpers and tests in `tvModel.ts`.
- `tv-web`: validation and Vipps link in `src/index.js`, `public/app.js`, `public/screens.js`, `public/screens.css`.

## Rollout
Deploy the phone page first, since the old server drops unknown settings. The TV app has no OTA, so it needs new Apple TV and Android TV builds. Both before the freeze on 15 January 2027.

## Verified when
- Tests cover field visibility, hidden screens, missing Vipps and the layout sizes.
- All 12 screens are rendered in both positions with a long mosque name, with nothing clipped or overlapping.
- The code scans from a screenshot, and a change on the phone page reaches the TV.
