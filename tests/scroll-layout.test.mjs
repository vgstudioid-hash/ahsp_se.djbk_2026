import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { computeTableFrozenLayout, computeDialogFrozenLayout } from '../freeze-layout.js';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900, workspaceLeft: 72, controlsBottom: 120, expectedPinned: 2 },
  { name: 'tablet', width: 820, height: 1180, workspaceLeft: 72, controlsBottom: 148, expectedPinned: 2 },
  { name: 'phone', width: 390, height: 844, workspaceLeft: 0, controlsBottom: 210, expectedPinned: 1 },
];

test('4-direction scroll (up, down, left, right) across desktop, tablet, and phone keeps frozen table headers aligned and non-overlapping', () => {
  for (const vp of VIEWPORTS) {
    const workspaceRect = { left: vp.workspaceLeft, right: vp.width };
    const wrapRect = { left: vp.workspaceLeft + 16, right: vp.width - 16 };
    const headHeight = 46;

    // 1. Scroll UP (at top): table head is below sticky controls -> frozen header MUST hide.
    const atTop = computeTableFrozenLayout({
      tableRect: { top: vp.controlsBottom + 24, bottom: vp.controlsBottom + 920 },
      headRect: { top: vp.controlsBottom + 24, height: headHeight },
      wrapRect,
      workspaceRect,
      controlsBottom: vp.controlsBottom,
      scrollLeft: 0,
      viewportWidth: vp.width,
      viewportHeight: vp.height,
    });
    assert.equal(atTop.visible, false, `${vp.name}: frozen header must stay hidden at top`);

    // 2. Scroll DOWN (mid table): frozen header is visible, clamped to workspace, and never overlaps controls/sidebar.
    const midDown = computeTableFrozenLayout({
      tableRect: { top: vp.controlsBottom - 320, bottom: vp.controlsBottom + 600 },
      headRect: { top: vp.controlsBottom - 320, height: headHeight },
      wrapRect,
      workspaceRect,
      controlsBottom: vp.controlsBottom,
      scrollLeft: 0,
      viewportWidth: vp.width,
      viewportHeight: vp.height,
    });
    assert.equal(midDown.visible, true, `${vp.name}: frozen header should appear while scrolled inside table`);
    assert.ok(midDown.top >= vp.controlsBottom, `${vp.name}: frozen header must not overlap sticky controls`);
    assert.ok(midDown.left >= workspaceRect.left, `${vp.name}: frozen header must not overlap sidebar`);
    assert.ok(midDown.left + midDown.width <= vp.width, `${vp.name}: frozen header must stay inside viewport width`);
    assert.equal(midDown.pinned, vp.expectedPinned, `${vp.name}: pinned column count mismatch`);

    // 3. Scroll RIGHT (horizontal scroll inside table-wrap): translateX and pinOffset track scrollLeft cleanly.
    const scrollRight = computeTableFrozenLayout({
      tableRect: { top: vp.controlsBottom - 320, bottom: vp.controlsBottom + 600 },
      headRect: { top: vp.controlsBottom - 320, height: headHeight },
      wrapRect,
      workspaceRect,
      controlsBottom: vp.controlsBottom,
      scrollLeft: 260,
      viewportWidth: vp.width,
      viewportHeight: vp.height,
    });
    assert.equal(scrollRight.visible, true);
    assert.equal(scrollRight.translateX, -260);
    assert.equal(scrollRight.pinOffset, 260);

    // 4. Scroll LEFT (back to 0): horizontal offset resets cleanly without drift.
    const scrollLeftBack = computeTableFrozenLayout({
      tableRect: { top: vp.controlsBottom - 320, bottom: vp.controlsBottom + 600 },
      headRect: { top: vp.controlsBottom - 320, height: headHeight },
      wrapRect,
      workspaceRect,
      controlsBottom: vp.controlsBottom,
      scrollLeft: 0,
      viewportWidth: vp.width,
      viewportHeight: vp.height,
    });
    assert.equal(scrollLeftBack.translateX, 0);
    assert.equal(scrollLeftBack.pinOffset, 0);

    // 5. Scroll DOWN past table bottom (including HSD resource-category extra row): must hide before overhanging footer/buttons.
    const extraCategoryHeight = 42;
    const nearBottom = computeTableFrozenLayout({
      tableRect: { top: vp.controlsBottom - 800, bottom: vp.controlsBottom + headHeight + extraCategoryHeight - 2 },
      headRect: { top: vp.controlsBottom - 800, height: headHeight },
      wrapRect,
      workspaceRect,
      controlsBottom: vp.controlsBottom,
      extraHeaderHeight: extraCategoryHeight,
      scrollLeft: 0,
      viewportWidth: vp.width,
      viewportHeight: vp.height,
      supportsPin: false,
    });
    assert.equal(nearBottom.visible, false, `${vp.name}: frozen header with category row must hide before overhanging table bottom`);
    assert.equal(nearBottom.pinned, 0);
  }
});

test('Phone without sticky controls respects 60px mobile top bar and hides frozen header on cramped viewports', () => {
  const phoneNoControls = computeTableFrozenLayout({
    tableRect: { top: -180, bottom: 520 },
    headRect: { top: -180, height: 44 },
    wrapRect: { left: 12, right: 378 },
    workspaceRect: { left: 0, right: 390 },
    controlsBottom: 0,
    scrollLeft: 90,
    viewportWidth: 390,
    viewportHeight: 844,
  });
  assert.equal(phoneNoControls.visible, true);
  assert.equal(phoneNoControls.top, 60);
  assert.equal(phoneNoControls.pinned, 1);

  const crampedPhone = computeTableFrozenLayout({
    tableRect: { top: -180, bottom: 520 },
    headRect: { top: -180, height: 52 },
    wrapRect: { left: 12, right: 378 },
    workspaceRect: { left: 0, right: 390 },
    controlsBottom: 380,
    scrollLeft: 0,
    viewportWidth: 390,
    viewportHeight: 480,
  });
  assert.equal(crampedPhone.visible, false, 'Frozen header must not swallow remaining view when viewport below controls is cramped');
});

test('Desktop and tablet sidebar expansion re-clamps frozen header to workspace without overlapping sidebar', () => {
  for (const width of [1440, 820]) {
    const expandedWorkspace = { left: 280, right: width };
    const staleWrap = { left: 88, right: width - 16 };
    const layout = computeTableFrozenLayout({
      tableRect: { top: -200, bottom: 650 },
      headRect: { top: -200, height: 46 },
      wrapRect: staleWrap,
      workspaceRect: expandedWorkspace,
      controlsBottom: 120,
      scrollLeft: 100,
      viewportWidth: width,
      viewportHeight: 900,
    });
    assert.equal(layout.visible, true);
    assert.equal(layout.left, 280);
    assert.equal(layout.clipped, 192);
    assert.equal(layout.translateX, -292);
    assert.equal(layout.pinOffset, 292);
  }
});

test('AHS dialog frozen header stays inside dialog bounds and switches to single pinned column on phone', () => {
  const desktopDialog = computeDialogFrozenLayout({
    dialogRect: { left: 140, right: 1300, top: 36, bottom: 864 },
    headingBottom: 112,
    titleRect: { top: 40, height: 42 },
    tableRect: { top: 82, bottom: 780 },
    headRect: { top: 82, height: 44 },
    wrapRect: { left: 164, right: 1276 },
    wrapClientWidth: 1112,
    scrollLeft: 120,
    viewportWidth: 1440,
    viewportHeight: 900,
  });
  assert.equal(desktopDialog.visible, true);
  assert.equal(desktopDialog.pinned, 2);
  assert.equal(desktopDialog.left, 164);
  assert.equal(desktopDialog.width, 1112);

  const phoneDialog = computeDialogFrozenLayout({
    dialogRect: { left: 10, right: 380, top: 20, bottom: 800 },
    headingBottom: 96,
    titleRect: { top: 20, height: 44 },
    tableRect: { top: 64, bottom: 740 },
    headRect: { top: 64, height: 46 },
    wrapRect: { left: 2, right: 410 },
    wrapClientWidth: 390,
    scrollLeft: 150,
    viewportWidth: 390,
    viewportHeight: 844,
  });
  assert.equal(phoneDialog.visible, true);
  assert.equal(phoneDialog.pinned, 1);
  assert.equal(phoneDialog.left, 10);
  assert.ok(phoneDialog.left + phoneDialog.width <= 380);
});

test('CSS layering, mobile top scrim, opaque sticky SMKK cells, and sidebar sync are wired in app, build, and server', async () => {
  const [css, app, build, server] = await Promise.all([
    readFile(new URL('../theme.css', import.meta.url), 'utf8'),
    readFile(new URL('../rab-app.js', import.meta.url), 'utf8'),
    readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../scripts/server.mjs', import.meta.url), 'utf8'),
  ]);

  assert.match(css, /\.smkk-analysis-table>tbody>tr>td:nth-child\(-n\+2\):not\(\[colspan\]\)\{background:var\(--surface\)/);
  assert.match(css, /@media screen and \(min-width:761px\)\{\s*\.sidebar\{z-index:60\}/);
  assert.match(css, /\.workspace::before\{[^}]*position:fixed;top:0;left:0;right:0;height:60px;z-index:32/);
  assert.match(css, /#analysis-dialog \.workbook-ahs \.ahs-component-row>td:nth-child\(2\)\{position:static!important/);
  assert.match(css, /\.page-freeze-controls,\.hsd-controls\{max-height:36dvh\}/);
  assert.match(css, /\.page-freeze-controls:has\(\.rab-export-menu\[open\]\)\{max-height:none;overflow:visible\}/);

  assert.match(app, /import \{ computeTableFrozenLayout, computeDialogFrozenLayout \} from '\.\/freeze-layout\.js'/);
  assert.match(app, /ResizeObserver/);
  assert.match(app, /#sidebar-toggle/);
  assert.match(build, /'freeze-layout\.js'/);
  assert.match(server, /'freeze-layout\.js'/);
});

test('GitHub Actions auto-deploy workflow runs tests and deploys to gh-pages on push', async () => {
  const workflow = await readFile(new URL('../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');
  assert.match(workflow, /branches:\s*\n\s*- migration-chatgpt\s*\n\s*- main/);
  assert.match(workflow, /contents:\s*write/);
  assert.match(workflow, /run:\s*npm test/);
  assert.match(workflow, /run:\s*npm run deploy/);
});
