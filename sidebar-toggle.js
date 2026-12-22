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


function syncBrandFavicon(isDark) {
  const bg = isDark ? '#37353E' : '#1E3B2F';
  const ring = isDark ? '#715A5A' : '#7F8C6A';
  const fg = isDark ? '#D3DAD9' : '#F5F0E6';
  const dot = isDark ? '#715A5A' : '#C8B48A';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="10" fill="${bg}" stroke="${ring}" stroke-width="2"/><path d="M11 27 19 11h5l6 16h-6l-1-4h-6l-2 4zm8-8h3l-1-5z" fill="${fg}"/><circle cx="31" cy="29" r="3.2" fill="${dot}"/></svg>`;
  const link = document.querySelector('link[rel="icon"]');
  if (link) link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', bg);
}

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
    syncBrandFavicon(isDark);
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
