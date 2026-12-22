import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../theme.css', import.meta.url), 'utf8');
const rabApp = fs.readFileSync(new URL('../rab-app.js', import.meta.url), 'utf8');
const qtyUi = fs.readFileSync(new URL('../quantity-ui.js', import.meta.url), 'utf8');
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('v5.19.0.0: Theme toggle is allowed before project unlock (Item 1)', () => {
  assert.match(rabApp, /#menu-button,#sidebar-toggle,#nav-overlay,#theme-toggle,\.theme-mode-toggle/);
});

test('v5.19.0.0: Splash page dark mode diagonal & borderless transparent footer (Items 2 & 3)', () => {
  assert.match(css, /html\[data-theme="dark"\] \.app-home\s*\{[\s\S]*?#0d3b38/);
  assert.match(css, /\.app-home-footer\s*\{[\s\S]*?border-top:\s*none\s*!important;[\s\S]*?background:\s*transparent\s*!important/);
});

test('v5.19.0.0: Build version text is camouflaged in both modes (Item 4)', () => {
  assert.match(css, /\.app-build-version\s*\{[\s\S]*?color:\s*transparent\s*!important;[\s\S]*?opacity:\s*0\s*!important/);
});

test('v5.19.0.0: Compact auto-sizing textareas & inline project switcher (Items 6 & 8)', () => {
  assert.match(rabApp, /function autoSizeWbsTextarea/);
  assert.match(rabApp, /exportActions\(\)\+compactProjectToolbar\(\)/);
  assert.match(rabApp, /data-action="print-recap">Cetak \/ PDF<\/button>'\+compactProjectToolbar\(\)/);
  assert.match(css, /\.wbs-table textarea\s*\{[\s\S]*?min-height:\s*34px\s*!important/);
});

test('v5.19.0.0: Standardized heading hierarchy across pages & dialogs (Item 7)', () => {
  assert.match(rabApp, /<h1>\$\{title\}<\/h1><div class="eyebrow">AHSP SE DJBK NO\. 47 TAHUN 2026<\/div>/);
  assert.match(qtyUi, /<h2 id="analysis-title">Pilih Jenis Perhitungan Volume<\/h2><span class="eyebrow">/);
});

test('v5.19.0.0: Dark mode coverage for Kelola Project, Rekapitulasi, & Quantity cards (Items 9, 10, Pages 9-12)', () => {
  assert.match(css, /html\[data-theme="dark"\] \.compact-project/);
  assert.match(css, /html\[data-theme="dark"\] \.budget-summary/);
  assert.match(css, /html\[data-theme="dark"\] \.scope-recap-table tfoot th/);
  assert.match(css, /html\[data-theme="dark"\] \.structural-result-grid > article/);
  assert.match(css, /html\[data-theme="dark"\] \.used-ahs-entry > summary/);
  assert.match(css, /\.scope-recap-table th:nth-child\(1\)[\s\S]*?white-space:\s*nowrap\s*!important/);
  assert.equal(pkg.appVersion, 'v5.19.0.0');
});
