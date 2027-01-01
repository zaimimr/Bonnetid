# Fixed info field on the TV screens

**Goal:** A mosque can keep Vipps and its own text on screen at all times, on every TV layout.

**Spec:** `docs/superpowers/specs/2027-01-01-tv-fixed-info-design.md`

**Execution:** inline, straight on `main`.

## Constraints

- `fixed`: `off` | `side` | `bottom`, default `off`. `fixedText`: max 80 characters. `fixedHide`: list of screen ids.
- Side: 360 px column, screen laid out at 1920x1329, scale 0.8125. Bottom: 150 px strip, screen laid out at 2230x1080, scale 930/1080.
- The worker is deployed before any new TV build.

## Review focus

- No Vipps and no text: the field is not drawn and the screen keeps its full size.
- Vipps number without a link: number only, no code.
- The text is only spaces: counts as empty.
- The field is hidden on a screen: that screen shows its own Vipps again.
- Typing text on the phone: the caret and letters survive a re-render and a save.

## Tasks

1. **Model** (`tv/src/tvModel.ts`, `tv/src/tvModel.test.ts`): `fixedFieldOf(screen, config, vipps)` returns the field to draw or `null`, `fixedLayout(position)` returns the layout size and scale. Tests first, one per line in Review focus that is pure logic.
2. **TV screens** (`settings.ts`, `remote.ts`, `screens.tsx`, `App.tsx`, `Setup.tsx`): the three synced keys, one `Framed` component that draws screen plus field and is used by both the board and the previews, roots that take the layout size, screens that drop their own Vipps while the field shows it.
3. **TV menu** (`Setup.tsx`): page "Fast felt" with Av / Høyre side / Nederst and one switch per screen.
4. **Phone page** (`tv-web/src/index.js`, `public/app.js`, `public/screens.js`, `public/screens.css`, `public/index.html`): validation, `vippsUrl` in the preview, controls, text field, previews.
5. **Verify**: `npm test` and typecheck in `tv/`, eslint, all 12 screens in both positions with a long mosque name, scan the code from a screenshot, a phone change reaches the TV.
6. **Ship**: commit, push, deploy the worker, TV builds.
