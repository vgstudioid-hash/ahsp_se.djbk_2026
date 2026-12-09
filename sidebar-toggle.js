export const sidebarStateKey = 'rab-studio-sidebar-expanded';
let applySidebarState;

function storedSidebarState() {
  try {
    return localStorage.getItem(sidebarStateKey) === 'true';
  } catch {
    return false;
  }
}

function persistSidebarState(expanded) {
  try {
    localStorage.setItem(sidebarStateKey, String(expanded));
  } catch {
    /* The toggle still works when browser storage is unavailable. */
  }
}

export function initPersistentSidebar() {
  const sidebar = document.querySelector('#sidebar');
  const toggle = document.querySelector('#sidebar-toggle');
  if (!sidebar || !toggle) return;

  const apply = (expanded, persist = false) => {
    sidebar.classList.toggle('sidebar-pinned', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    const label = expanded ? 'Tutup sidebar' : 'Buka sidebar';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    if (persist) persistSidebarState(expanded);
  };

  applySidebarState = apply;

  apply(storedSidebarState());
  toggle.addEventListener('click', () => {
    apply(!sidebar.classList.contains('sidebar-pinned'), true);
  });
}

export function setSidebarExpanded(expanded, persist = false) {
  applySidebarState?.(Boolean(expanded), persist);
}
