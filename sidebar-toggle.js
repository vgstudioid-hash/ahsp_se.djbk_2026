export const sidebarStateKey = 'rab-studio-sidebar-expanded';
export const themeStateKey = 'rab-studio-theme-mode';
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

function storedThemeMode() {
  try {
    const saved = localStorage.getItem(themeStateKey);
    return saved === 'dark' || saved === 'light' ? saved : 'light';
  } catch {
    return 'light';
  }
}

function persistThemeMode(mode) {
  try {
    localStorage.setItem(themeStateKey, mode);
  } catch {
    /* The toggle still works when browser storage is unavailable. */
  }
}

const moonSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const sunSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';

export function initThemeToggle() {
  const root = document.documentElement;
  let btn = document.querySelector('#theme-toggle');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'theme-toggle';
    btn.className = 'theme-mode-toggle';
    document.body.appendChild(btn);
  }

  const applyTheme = (mode, persist = false) => {
    const isDark = mode === 'dark';
    root.dataset.theme = isDark ? 'dark' : 'light';
    btn.setAttribute('aria-pressed', String(isDark));
    const label = isDark ? 'Ubah ke Light mode' : 'Ubah ke Dark mode';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.innerHTML = isDark
      ? `${sunSvg}<span>Light</span>`
      : `${moonSvg}<span>Dark</span>`;
    if (persist) persistThemeMode(isDark ? 'dark' : 'light');
  };

  applyTheme(storedThemeMode());
  if (!btn.dataset.themeBound) {
    btn.dataset.themeBound = '1';
    btn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
    });
  }
}

export function initPersistentSidebar() {
  initThemeToggle();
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
