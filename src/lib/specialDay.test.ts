import assert from 'node:assert/strict';
import { test } from 'node:test';
import { specialDayTitle } from './specialDay.ts';

test('a special day title drops the hijri date the subtitle already shows', () => {
  assert.equal(specialDayTitle('27. Rajab \u2013 Isra og miraj-natten', '1448-7-27'), 'Isra og miraj-natten');
  assert.equal(
    specialDayTitle("15. Sha'ban \u2013 Laylat-ul-Bara'ah (Tilgivelsesnatten)", '1448-8-15'),
    "Laylat-ul-Bara'ah (Tilgivelsesnatten)",
  );
  assert.equal(specialDayTitle('10. Dhu al-Hijjah - Eid al-Adha', '1448-12-10'), 'Eid al-Adha');
});

test('a special day title without a matching date prefix is kept', () => {
  assert.equal(specialDayTitle("Sha'ban", '1448-8-1'), "Sha'ban");
  assert.equal(specialDayTitle('Laylat-ul-Qadr', '1448-9-27'), 'Laylat-ul-Qadr');
  assert.equal(specialDayTitle('27. Rajab \u2013 Isra', '1448-7-26'), '27. Rajab \u2013 Isra');
  assert.equal(specialDayTitle('10 dager igjen - Hajj', 'ugyldig'), '10 dager igjen - Hajj');
});
