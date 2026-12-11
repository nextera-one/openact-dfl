import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { isValidTps, compareTps, isEffectiveAt, isActiveAt, resolveVersionAt } from '../dist/tps.js';

const require = createRequire(import.meta.url);
const { TPS } = require('@nextera.one/tps-standard');
const point = (iso, calendar = 'greg', options) => TPS.fromDate(new Date(iso), calendar, options);
const epoch = '1999-08-11T07:00:00.000Z';
const instant = '2026-04-06T07:00:00.123Z';
const legacy = 'TPS.y29.M02.W01.D1.H00.m00';

test('existing legacy syntax and component ordering stay separate from current instants', () => {
  for (const value of [legacy, 'TPS.y0.M01.W01.D1.H00.m00', 'TPS.y30.M12.W04.D28.H23.m59']) {
    assert.equal(isValidTps(value), true);
    assert.equal(compareTps(value, value), 0);
  }
  assert.equal(compareTps('TPS.y29.M01.W04.D7.H23.m59', legacy), -1);
  assert.equal(compareTps(legacy, 'TPS.y30.M01.W01.D1.H00.m00'), -1);
  assert.equal(compareTps('TPS.y30.M01.W01.D1.H00.m01', 'TPS.y30.M01.W01.D1.H00.m00'), 1);
  assert.throws(() => compareTps(legacy, point(instant)), /legacy.*current/);
  assert.throws(() => compareTps(point(instant), legacy), /legacy.*current/);
});

test('published built-in calendar points compare the same representative instant', () => {
  const reference = point(instant);
  for (const calendar of ['greg', 'tps', 'per', 'hij', 'jul', 'holo', 'chin']) {
    const value = point(instant, calendar);
    assert.equal(isValidTps(value), true, calendar);
    assert.equal(compareTps(value, reference), 0, calendar);
    const ascending = point(instant, calendar, { order: 'asc' });
    assert.equal(isValidTps(ascending), true, calendar + ' ascending');
    assert.equal(compareTps(ascending, reference), 0);
  }
  const second = '2026-04-06T07:00:00.000Z';
  assert.equal(compareTps(point(second, 'unix'), point(second)), 0);
  assert.equal(compareTps(point('2026-04-06T07:00:00.124Z', 'tps'), reference), 1);
  assert.equal(compareTps(point('2026-04-06T07:00:00.122Z', 'per'), reference), -1);
});

test('native epoch, indexed rounding, day boundary and year rollover use TPS0.8 semantics', () => {
  assert.equal(compareTps('T:tps.i0', point(epoch)), 0);
  assert.equal(compareTps('T:tps.i0.5', point('1999-08-11T19:00:00.000Z')), 0);
  assert.equal(compareTps('T:tps.i0.000000000000000001', point(epoch)), 0);
  assert.equal(compareTps('T:tps.i0.999999999999999', point('1999-08-12T07:00:00.000Z')), 0);
  const boundary = '2026-04-06T07:00:00.000Z';
  assert.equal(compareTps(point('2026-04-06T06:59:59.999Z', 'tps'), point(boundary)), -1);
  assert.equal(compareTps(point(boundary, 'tps'), point(boundary)), 0);
  // A native year contains336days; the final millisecond precedes the next year.
  const rollover = new Date(Date.parse(epoch) + 336 * 86_400_000);
  assert.equal(compareTps(TPS.fromDate(new Date(rollover.getTime() - 1), 'tps'), TPS.fromDate(rollover, 'tps')), -1);
});

test('only complete time points and explicit unknown-location wrappers are admitted', () => {
  const value = point(instant);
  for (const prefix of ['tps://unknown@', 'tps://L:unknown@', 'tps://-@', 'tps://L:-@']) {
    assert.equal(isValidTps(prefix + value), true);
    assert.equal(compareTps(prefix + value, value), 0);
  }
  for (const value of [
    'T:greg', 'T:greg.y2026.m4.d6', 'T:greg.m3.c1.y26.m4.d6.h7.m0.s0',
    'T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0.d7',
    'T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0junk',
    ' T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0',
    'T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0;tz=Asia/Amman',
    'T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0!signature',
    'T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0#C:role=admin',
    'tps://L:31,35@T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0',
    'tps://unknown/A:actor@T:greg.m3.c1.y26.m4.d6.h7.m0.s0.m0',
    'T:abcd.m3.c1.y26.m4.d6.h7.m0.s0.m0',
    'T:tps.i0.50', 'T:tps.i0.999999999999999999', 'T:tps.i-1', 'T:tps.i0.1234567890123456789',
  ]) {
    assert.equal(isValidTps(value), false, value);
    assert.throws(() => compareTps(value, point(instant)), /Invalid|legacy/);
  }
  assert.equal(isValidTps(null), false);
  assert.equal(isValidTps({}), false);
});

test('invalid dates, normalization and unsafe/out-of-range fields do not become valid instants', () => {
  for (const value of [
    'T:greg.m3.c1.y26.m2.d30.h0.m0.s0.m0',
    'T:greg.m3.c1.y26.m4.d6.h24.m0.s0.m0',
    'T:greg.m3.c1.y26.m4.d6.h0.m60.s0.m0',
    'T:greg.m3.c1.y26.m4.d6.h0.m0.s60.m0',
    'T:greg.m3.c1.y26.m4.d6.h0.m0.s0.m1000',
    'T:greg.m3.c11.y26.m4.d6.h0.m0.s0.m0',
    'T:greg.m9007199254740992.c1.y26.m4.d6.h0.m0.s0.m0',
    'T:tps.m1.c1.y0.m1.w2.d1.h0.m0.s0.m0',
    'T:tps.m1.c1.y0.m1.w4.d29.h0.m0.s0.m0',
    'T:tps.m0.c1.y0.m1.w1.d1.h0.m0.s0.m0',
    'T:tps.i9007199254740992',
    'T:unix.s8640000000001', 'T:unix.s-8640000000001',
  ]) assert.equal(isValidTps(value), false, value);
  assert.equal(isValidTps('T:unix.s8640000000000'), true);
  assert.equal(isValidTps('T:unix.s-8640000000000'), true);
  assert.equal(isValidTps('T:greg.m3.c1.y24.m2.d29.h0.m0.s0.m0'), true);
  assert.equal(isValidTps('T:greg.m3.c1.y23.m2.d29.h0.m0.s0.m0'), false);
});

test('known public0.8 precision/year traps are rejected instead of silently corrected', () => {
  const fraction = 'T:unix.s1775458800.123';
  assert.equal(TPS.toDate(fraction).toISOString(), '2026-04-06T07:00:00.000Z');
  assert.equal(isValidTps(fraction), false);
  assert.throws(() => compareTps(fraction, point(instant)), /Invalid/);
  const shortYear = 'T:greg.m1.c1.y99.m1.d1.h0.m0.s0.m0';
  assert.equal(TPS.toDate(shortYear).getUTCFullYear(), 1999);
  assert.equal(isValidTps(shortYear), false);
});

test('modern effectivity and retirement preserve their existing inclusive boundary rules', () => {
  const entity = { status: 'active', created_tps: point('2026-04-06T07:00:00.000Z'),
    effective_tps: point('2026-04-06T07:00:00.001Z', 'tps'), retired_tps: point('2026-04-06T07:00:01.000Z', 'unix') };
  assert.equal(isEffectiveAt(entity, point('2026-04-06T07:00:00.000Z')), false);
  assert.equal(isEffectiveAt(entity, point('2026-04-06T07:00:00.001Z')), true);
  assert.equal(isActiveAt(entity, point('2026-04-06T07:00:00.999Z', 'tps')), true);
  assert.equal(isActiveAt(entity, point('2026-04-06T07:00:01.000Z', 'tps')), false);
  assert.equal(isEffectiveAt({ status: 'active', created_tps: point(instant) }, point(instant, 'tps')), true);
  assert.throws(() => isActiveAt({ ...entity, created_tps: legacy, effective_tps: undefined }, point(instant)), /legacy.*current/);
});

test('version selection can compare complete current timestamps across calendars', () => {
  const versions = [
    { version: '1.1.0', status: 'active', created_tps: point(epoch), effective_tps: point('2026-04-06T07:00:02.000Z', 'tps') },
    { version: '1.0.0', status: 'active', created_tps: point(epoch), effective_tps: point('2026-04-06T07:00:01.000Z', 'greg') },
  ];
  assert.equal(resolveVersionAt(versions, point('2026-04-06T07:00:01.999Z', 'per'))?.version, '1.0.0');
  assert.equal(resolveVersionAt(versions, point('2026-04-06T07:00:02.000Z', 'unix'))?.version, '1.1.0');
  assert.equal(resolveVersionAt(versions, point('2026-04-06T07:00:00.999Z')), undefined);
});

test('legacy helpers still operate when the optional TPS package is genuinely unavailable', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'dfl-without-tps-'));
  try {
    const copied = join(temporary, 'tps.mjs');
    await copyFile(new URL('../dist/tps.js', import.meta.url), copied);
    const script = `
      import assert from 'node:assert/strict';
      import {createRequire} from 'node:module';
      import {pathToFileURL} from 'node:url';
      const url=pathToFileURL(process.argv[1]);
      assert.throws(()=>createRequire(url).resolve('@nextera.one/tps-standard'),{code:'MODULE_NOT_FOUND'});
      const m=await import(url.href);
      assert.equal(m.isValidTps('TPS.y29.M01.W01.D1.H00.m00'),true);
      assert.equal(m.compareTps('TPS.y29.M01.W01.D1.H00.m00','TPS.y29.M01.W01.D1.H00.m01'),-1);
      assert.equal(m.isEffectiveAt({status:'active',created_tps:'TPS.y29.M01.W01.D1.H00.m00'},'TPS.y29.M01.W01.D1.H00.m00'),true);
      assert.equal(m.isValidTps('T:tps.i0'),false);
      assert.throws(()=>m.compareTps('T:tps.i0','T:tps.i1'),/optional.*0.8.0/);
    `;
    execFileSync(process.execPath, ['--input-type=module', '--eval', script, copied], {
      cwd: temporary, env: { ...process.env, NODE_PATH: '' }, stdio: 'pipe', timeout: 10_000,
    });
  } finally { await rm(temporary, { recursive: true, force: true }); }
});
