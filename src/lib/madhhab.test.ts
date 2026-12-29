import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MADHHABS, asrMethodForMadhhab, madhhabFromAsrMethod, parseMadhhab } from './madhhab.ts';

test('Hanafi prays Asr at twice the shadow, the other schools at one', () => {
  assert.equal(asrMethodForMadhhab('hanafi'), 'shadow_2x');
  assert.equal(asrMethodForMadhhab('shafii'), 'shadow_1x');
  assert.equal(asrMethodForMadhhab('maliki'), 'shadow_1x');
  assert.equal(asrMethodForMadhhab('hanbali'), 'shadow_1x');
});

test('only a stored 2x shadow choice says which school someone follows', () => {
  assert.equal(madhhabFromAsrMethod('shadow_2x'), 'hanafi');
  assert.equal(madhhabFromAsrMethod('shadow_1x'), null);
  assert.equal(madhhabFromAsrMethod('irn'), null);
  assert.equal(madhhabFromAsrMethod('wusta'), null);
  assert.equal(madhhabFromAsrMethod(null), null);
  assert.equal(madhhabFromAsrMethod(undefined), null);
});

test('a stored school is read defensively', () => {
  for (const madhhab of MADHHABS) assert.equal(parseMadhhab(madhhab), madhhab);
  assert.equal(parseMadhhab('jafari'), null);
  assert.equal(parseMadhhab(3), null);
  assert.equal(parseMadhhab(undefined), null);
});
