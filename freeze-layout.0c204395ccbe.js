// Pure viewport-aware layout geometry for frozen table headers across desktop, tablet, and phone.
export const MOBILE_BREAKPOINT = 760;
export const MOBILE_TOP_BAR_HEIGHT = 60;

export function computeTableFrozenLayout({
  tableRect,
  headRect,
  wrapRect,
  workspaceRect = null,
  controlsBottom = 0,
  extraHeaderHeight = 0,
  scrollLeft = 0,
  viewportWidth = 1440,
  viewportHeight = 900,
  mobileBreakpoint = MOBILE_BREAKPOINT,
  mobileTopBarHeight = MOBILE_TOP_BAR_HEIGHT,
  minVisibleBodyHeight = 72,
  supportsPin = true,
}) {
  const isMobile = viewportWidth <= mobileBreakpoint;
  const minTop = isMobile ? mobileTopBarHeight : 0;
  const top = Math.max(minTop, Number.isFinite(controlsBottom) ? controlsBottom : 0);
  const headHeight = Math.max(0, headRect?.height || 0);
  const extraHeight = Math.max(0, extraHeaderHeight || 0);
  const height = headHeight + extraHeight;

  const wsLeft = workspaceRect ? Math.max(workspaceRect.left, 0) : 0;
  const wsRight = workspaceRect ? Math.min(workspaceRect.right, viewportWidth) : viewportWidth;
  const left = Math.max(wrapRect.left, wsLeft, 0);
  const right = Math.min(wrapRect.right, wsRight, viewportWidth);
  const width = Math.max(0, right - left);
  const clipped = Math.max(0, left - wrapRect.left);
  const safeScrollLeft = Math.max(0, scrollLeft || 0);
  const availableBelow = viewportHeight - top;
  const pinned = !supportsPin ? 0 : isMobile ? 1 : 2;

  const visible =
    width > 1 &&
    height > 0 &&
    headRect.top < top &&
    tableRect.bottom > top + height &&
    availableBelow >= height + minVisibleBodyHeight;

  return {
    visible,
    left,
    top,
    width,
    height,
    clipped,
    pinned,
    translateX: -(safeScrollLeft + clipped) || 0,
    pinOffset: safeScrollLeft + clipped,
  };
}

export function computeDialogFrozenLayout({
  dialogRect,
  headingBottom = 0,
  titleRect,
  tableRect,
  headRect,
  wrapRect,
  wrapClientWidth,
  scrollLeft = 0,
  viewportWidth = 1440,
  viewportHeight = 900,
  mobileBreakpoint = MOBILE_BREAKPOINT,
  minVisibleBodyHeight = 64,
}) {
  const isMobile = viewportWidth <= mobileBreakpoint;
  const top = Math.max(
    dialogRect.top,
    Number.isFinite(headingBottom) ? headingBottom : dialogRect.top,
    0,
  );
  const height = Math.max(0, headRect?.height || 0) + Math.max(0, titleRect?.height || 0);
  const left = Math.max(wrapRect.left, dialogRect.left, 0);
  const effectiveWrapRight =
    Number.isFinite(wrapClientWidth) ? wrapRect.left + wrapClientWidth : wrapRect.right;
  const right = Math.min(effectiveWrapRight, dialogRect.right, viewportWidth);
  const width = Math.max(0, right - left);
  const clipped = Math.max(0, left - wrapRect.left);
  const safeScrollLeft = Math.max(0, scrollLeft || 0);
  const effectiveBottom = Math.min(tableRect.bottom, dialogRect.bottom, viewportHeight);
  const availableBelow = Math.min(dialogRect.bottom, viewportHeight) - top;
  const pinned = isMobile ? 1 : 2;

  const visible =
    width > 1 &&
    height > 0 &&
    titleRect.top < top &&
    effectiveBottom > top + height &&
    availableBelow >= height + minVisibleBodyHeight;

  return {
    visible,
    left,
    top,
    width,
    height,
    clipped,
    pinned,
    translateX: -(safeScrollLeft + clipped) || 0,
    pinOffset: safeScrollLeft + clipped,
  };
}
