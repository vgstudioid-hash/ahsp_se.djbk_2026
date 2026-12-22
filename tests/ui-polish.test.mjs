import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../theme.css', import.meta.url), 'utf8');
const rabApp = fs.readFileSync(new URL('../rab-app.js', import.meta.url), 'utf8');
const qtyUi = fs.readFileSync(new URL('../quantity-ui.js', import.meta.url), 'utf8');
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('v5.20.0.0: Theme toggle is allowed before project unlock', () => {
  assert.match(rabApp, /#menu-button,#sidebar-toggle,#nav-overlay,#theme-toggle,\.theme-mode-toggle/);
});

test('v5.20.0.0: Dual-palette design system tokens match exact Light & Dark palettes', () => {
  // Light palette: #1E3B2F, #7F8C6A, #C8B48A, #F5F0E6
  assert.match(css, /--ds-bg:\s*#F5F0E6/);
  assert.match(css, /--ds-primary:\s*#1E3B2F/);
  assert.match(css, /--ds-secondary:\s*#7F8C6A/);
  assert.match(css, /--ds-accent:\s*#C8B48A/);
  // Dark palette: #37353E, #44444E, #715A5A, #D3DAD9
  assert.match(css, /--ds-bg:\s*#37353E/);
  assert.match(css, /--ds-surface:\s*#44444E/);
  assert.match(css, /--ds-primary:\s*#715A5A/);
  assert.match(css, /--ds-ink-body:\s*#D3DAD9/);
});

test('v5.20.0.0: Zero warna mati on labels/notes & zero residu garis on search bar and freeze header', () => {
  assert.match(css, /\.project-identity-form label[\s\S]*?\.setting-note[\s\S]*?color:\s*var\(--ds-ink-muted\)\s*!important/);
  assert.match(css, /\.title-filter input\[type="search"\][\s\S]*?background:\s*transparent\s*!important;[\s\S]*?border:\s*none\s*!important/);
  assert.match(css, /\.page-freeze-controls,[\s\S]*?border-bottom:\s*none\s*!important/);
  assert.match(css, /\.app-home-footer\s*\{[\s\S]*?border-top:\s*none\s*!important;[\s\S]*?background:\s*transparent\s*!important/);
  assert.match(css, /\.app-build-version\s*\{[\s\S]*?color:\s*transparent\s*!important;[\s\S]*?opacity:\s*0\s*!important/);
});

test('v5.20.0.0: Compact auto-sizing textareas, inline project switcher & standardized headings', () => {
  assert.match(rabApp, /function autoSizeWbsTextarea/);
  assert.match(rabApp, /exportActions\(\)\+compactProjectToolbar\(\)/);
  assert.match(rabApp, /data-action="print-recap">Cetak \/ PDF<\/button>'\+compactProjectToolbar\(\)/);
  assert.match(rabApp, /<h1>\$\{title\}<\/h1><div class="eyebrow">AHSP SE DJBK NO\. 47 TAHUN 2026<\/div>/);
  assert.match(qtyUi, /<h2 id="analysis-title">Pilih Jenis Perhitungan Volume<\/h2><span class="eyebrow">/);
  assert.match(css, /\.scope-recap-table th:nth-child\(1\)[\s\S]*?white-space:\s*nowrap\s*!important/);
  assert.equal(pkg.appVersion, 'v5.20.0.1');
});

test('v5.20.0.0: Website logo, brand mark, and favicon adapt cleanly to Light & Dark palettes', () => {
  const fav = fs.readFileSync(new URL('../favicon.svg', import.meta.url), 'utf8');
  const st = fs.readFileSync(new URL('../sidebar-toggle.js', import.meta.url), 'utf8');
  assert.match(fav, /#1E3B2F/);
  assert.match(fav, /#37353E/);
  assert.match(fav, /#715A5A/);
  assert.match(fav, /prefers-color-scheme:dark/);
  assert.match(st, /function syncBrandFavicon/);
  assert.match(css, /html\[data-theme="dark"\] \.app-home-brand-mark/);
});

test('v5.20.0.1: High-specificity html[data-theme] beats legacy dark mode, secondary components covered & @media print safe', () => {
  assert.match(css, /@media screen\s*\{[\s\S]*?html\[data-theme\] body/);
  assert.match(css, /html\[data-theme\] #main #rab-table \.wbs-source > \.text-action/);
  assert.match(css, /html\[data-theme\] \.balloon-control:disabled/);
  assert.match(css, /html\[data-theme\] \.component-editor-row > td/);
  assert.match(css, /@media print\s*\{[\s\S]*?html\[data-theme="dark"\] #printout/);
});
