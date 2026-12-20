import fs from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyResourceTkdn, applyQuickTkdn } from '../tkdn-defaults.js';
import { rateKey, resourceMetadata } from '../rab-core.js';
import { markPriceFieldManual } from '../price-catalog.js';

const item = components => ({
  id: 'ahs-1',
  docId: 'iv',
  code: 'A.1',
  title: 'Pekerjaan Uji',
  group: 'Pekerjaan',
  unit: 'm3',
  volume: 10,
  components
});

const makeProject = components => ({
  name: 'Uji TKDN',
  location: 'Bekasi',
  owner: 'PJT II',
  date: '2026-12-20',
  overhead: 10,
  tax: 12,
  items: [item(components)],
  smkk: [],
  rates: {},
  resourceMeta: {}
});

test('classifyResourceTkdn classifies local labor, natural materials, manufactured goods, and equipment accurately', () => {
  assert.equal(classifyResourceTkdn({ group: 'Tenaga kerja', name: 'Pekerja' }).suggestedKdn, 100);
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Pasir Beton' }).suggestedKdn, 100);
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Batu Kali / Belah' }).suggestedKdn, 100);
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Air Kerja' }).suggestedKdn, 100);
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Semen Portland' }).suggestedKdn, null);
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Besi beton polos' }).suggestedKdn, null);
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Pipa PVC Ø 4"' }).suggestedKdn, null);
  assert.equal(classifyResourceTkdn({ group: 'Peralatan', name: 'Excavator 80 HP' }).suggestedKdn, null);
});

test('applyQuickTkdn fills only local labor and natural materials, preserving existing and manually cleared values', () => {
  const comps = [
    { group: 'Tenaga kerja', name: 'Pekerja', unit: 'OH', code: 'L.01', coefficient: 1 },
    { group: 'Tenaga kerja', name: 'Mandor', unit: 'OH', code: 'L.04', coefficient: 0.1 },
    { group: 'Bahan', name: 'Pasir Pasang', unit: 'm3', code: 'M.05', coefficient: 0.5 },
    { group: 'Bahan', name: 'Batu Belah', unit: 'm3', code: 'M.02', coefficient: 1.2 },
    { group: 'Bahan', name: 'Semen Portland', unit: 'kg', code: 'M.10', coefficient: 150 },
    { group: 'Peralatan', name: 'Concrete Mixer', unit: 'Jam', code: 'E.06', coefficient: 0.2 }
  ];
  const p = makeProject(comps);
  const mandorKey = rateKey(p.items[0], comps[1]);
  markPriceFieldManual(p, mandorKey, 'kdn');

  const s = applyQuickTkdn(p);
  assert.equal(s.filledLabor, 1);
  assert.equal(s.filledNatural, 2);
  assert.equal(s.skippedManual, 1);
  assert.equal(s.pendingManufactured, 1);
  assert.equal(s.pendingEquipment, 1);

  assert.equal(resourceMetadata(p, { ...comps[0], key: rateKey(p.items[0], comps[0]) }).kdn, '100%');
  assert.equal(resourceMetadata(p, { ...comps[1], key: mandorKey }).kdn, undefined);
  assert.equal(resourceMetadata(p, { ...comps[2], key: rateKey(p.items[0], comps[2]) }).kdn, '100%');
  assert.equal(resourceMetadata(p, { ...comps[4], key: rateKey(p.items[0], comps[4]) }).kdn, undefined);
  assert.equal(resourceMetadata(p, { ...comps[5], key: rateKey(p.items[0], comps[5]) }).kdn, undefined);
});

test('v5.18.0.1: mixed natural+manufactured item (Kawat Bronjong) stays null and tkdn-defaults.js is listed in scripts/build.mjs', () => {
  assert.equal(classifyResourceTkdn({ group: 'Bahan', name: 'Batu alam/Batu Kali 12-25cm Kawat Bronjong' }).suggestedKdn, null);
  assert.match(fs.readFileSync('scripts/build.mjs', 'utf8'), /'tkdn-defaults\.js'/);
});
