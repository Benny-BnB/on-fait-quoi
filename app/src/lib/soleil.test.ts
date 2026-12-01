import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leverCoucherSoleil } from './soleil.ts';
import { formatHeureDansFuseau } from './temps.ts';

test('Bangkok en décembre : lever vers 06:30, coucher vers 17:50 (à quelques minutes près)', () => {
  const s = leverCoucherSoleil('2026-12-15', 13.75, 100.5);
  assert.ok(s);
  const lever = formatHeureDansFuseau(s.leverMs, 'Asia/Bangkok');
  const coucher = formatHeureDansFuseau(s.coucherMs, 'Asia/Bangkok');
  assert.ok(lever >= '06:15' && lever <= '06:45', lever);
  assert.ok(coucher >= '17:35' && coucher <= '18:00', coucher);
});

test('Dubaï en décembre : lever vers 06:55, coucher vers 17:25', () => {
  const s = leverCoucherSoleil('2026-12-25', 25.2, 55.3);
  assert.ok(s);
  const lever = formatHeureDansFuseau(s.leverMs, 'Asia/Dubai');
  const coucher = formatHeureDansFuseau(s.coucherMs, 'Asia/Dubai');
  assert.ok(lever >= '06:45' && lever <= '07:10', lever);
  assert.ok(coucher >= '17:15' && coucher <= '17:40', coucher);
});

test('Bruxelles en juin : jours longs ; au pôle en décembre : pas de lever', () => {
  const s = leverCoucherSoleil('2027-06-21', 50.85, 4.35);
  assert.ok(s && s.coucherMs - s.leverMs > 15 * 3600000);
  assert.equal(leverCoucherSoleil('2026-12-21', 89, 0), null);
});
