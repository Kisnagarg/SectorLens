/**
 * NSE Sector Lens v2 — content.js
 * Manifest V3 content script for TradingView
 * Displays Sector & Subsector for NSE stocks from a local CSV.
 * Includes full Watchlist Manager (expandable panel).
 */

'use strict';

// ─── Sector State ─────────────────────────────────────────────────────────────
let sectorMap = null;
let nseSymbols = []; // [{symbol, name}, ...]
let loadError = false;
let isPanelVisible = true;
let currentSymbol = null;

// ─── DOM references ───────────────────────────────────────────────────────────
let panel = null;
let toggleBtn = null;
let accentBar = null;
let sectorVal = null;
let subsectorVal = null;

// ─── Watchlist State ──────────────────────────────────────────────────────────
const WL_STORAGE_KEY = 'nse_lens_watchlists';
const WL_ACTIVE_KEY = 'nse_lens_active_wl';
const WL_EXPANDED_KEY = 'nse_lens_wl_expanded';
let watchlists = []; // [{id, name, sections:[{id,name,symbols:[{id,note}]}]}]
let activeWatchlistId = null;
let isWatchlistExpanded = false;
let wlSearchResults = [];
let wlSearchFocused = false;
let activeNoteSymbol = null; // {watchlistId, sectionId, symbolId}
let toastTimer = null;
let dragState = null; // {sectionId, symbolId, fromIndex}
// For confirm/import modals
let pendingImportData = null;
// Keyboard nav
let wlSelectedIndex = -1;
let wlKeyboardListener = null;
let wlPanelHovered = false;
let isSwitchingSymbol = false;

// ─── ID generator ─────────────────────────────────────────────────────────────
function genId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ─── 1. CSV + Symbol Loaders ──────────────────────────────────────────────────

async function loadCSV() {
  try {
    if (!chrome.runtime?.getURL) return;
    const url = chrome.runtime.getURL('nse_sector_subsector.csv');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    sectorMap = parseCSV(text);
    console.log(`[SectorLens] Loaded ${Object.keys(sectorMap).length} sector symbols`);
  } catch (err) {
    console.error('[SectorLens] CSV load failed:', err);
    loadError = true;
  }
}

async function loadNseSymbols() {
  try {
    if (!chrome.runtime?.getURL) return;
    const url = chrome.runtime.getURL('nseSymbols.json');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    nseSymbols = await res.json();
    console.log(`[SectorLens] Loaded ${nseSymbols.length} NSE symbols`);
  } catch (err) {
    console.error('[SectorLens] NSE symbols load failed:', err);
    nseSymbols = [];
  }
}

function parseCSV(text) {
  const map = Object.create(null);
  const lines = text.split(/\r?\n/);
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const c1 = line.indexOf(',');
    if (c1 === -1) continue;
    const c2 = line.indexOf(',', c1 + 1);
    if (c2 === -1) continue;
    const symbol = line.slice(0, c1).trim().toUpperCase();
    const subsector = line.slice(c1 + 1, c2).trim();
    const sector = line.slice(c2 + 1).trim();
    if (symbol) map[symbol] = { sector, subsector };
  }
  return map;
}

// ─── 2. Symbol Detection ──────────────────────────────────────────────────────

function getSymbolFromTitle() {
  try {
    const title = document.title.trim();
    if (!title) return null;
    const firstToken = title.split(/[\s,]/)[0].trim().toUpperCase();
    const sym = firstToken.includes(':') ? firstToken.split(':').pop() : firstToken;
    if (/^[A-Z0-9&_-]{2,20}$/.test(sym)) return sym;
  } catch (_) { }
  return null;
}

function getSymbolFromURL() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('symbol') || '';
    if (raw) {
      const sym = raw.includes(':') ? raw.split(':').pop().trim().toUpperCase() : raw.trim().toUpperCase();
      if (/^[A-Z0-9&_-]{2,20}$/.test(sym)) return sym;
    }
  } catch (_) { }
  return null;
}

function getSymbolFromDOM() {
  const selectors = [
    '[data-name="legend-series-item"] [class*="title"]',
    '[class*="symbolTitle"]',
    '[class*="tickerHeadline"]',
    '[class*="chart-header"] [class*="symbol"]',
    'div[class*="header-chart-panel"] [class*="title"]',
  ];
  for (const sel of selectors) {
    try {
      const el = document.querySelector(sel);
      if (el && el.textContent) {
        const text = el.textContent.trim().toUpperCase();
        const clean = text.split(/[\s:,&]/)[0];
        if (clean && /^[A-Z0-9_-]{2,20}$/.test(clean)) return clean;
      }
    } catch (_) { }
  }
  return null;
}

function detectSymbol() {
  return getSymbolFromTitle() || getSymbolFromURL() || getSymbolFromDOM();
}

// ─── 3. NSE Search ────────────────────────────────────────────────────────────

function searchNse(query, limit = 10) {
  const q = query.trim().toLowerCase();
  if (!q || nseSymbols.length === 0) return [];
  const startsWith = [], includes = [], nameMatches = [];
  for (const item of nseSymbols) {
    const sl = item.symbol.toLowerCase();
    const nl = (item.name || '').toLowerCase();
    if (sl.startsWith(q)) startsWith.push(item);
    else if (sl.includes(q)) includes.push(item);
    else if (nl.includes(q)) nameMatches.push(item);
    if (startsWith.length >= limit) break;
  }
  return [...startsWith, ...includes, ...nameMatches].slice(0, limit);
}

// ─── 4. Watchlist Storage ─────────────────────────────────────────────────────

async function loadWatchlists() {
  return new Promise((resolve) => {
    chrome.storage.local.get([WL_STORAGE_KEY, WL_ACTIVE_KEY, WL_EXPANDED_KEY], (result) => {
      const raw = result[WL_STORAGE_KEY];
      const wls = Array.isArray(raw) ? raw : [];
      watchlists = wls.length > 0 ? wls : [createDefaultWatchlist()];
      const savedActive = result[WL_ACTIVE_KEY];
      activeWatchlistId = (savedActive && watchlists.find(w => w.id === savedActive))
        ? savedActive
        : watchlists[0].id;
      // Restore expanded state set before navigation
      if (result[WL_EXPANDED_KEY]) isWatchlistExpanded = true;
      resolve();
    });
  });
}

async function saveWatchlists() {
  return new Promise((resolve) => {
    chrome.storage.local.set({
      [WL_STORAGE_KEY]: watchlists,
      [WL_ACTIVE_KEY]: activeWatchlistId,
      [WL_EXPANDED_KEY]: isWatchlistExpanded
    }, resolve);
  });
}

function createDefaultWatchlist() {
  return {
    id: genId(),
    name: 'My Watchlist',
    sections: [{ id: genId(), name: 'Default', symbols: [] }]
  };
}

function getActiveWatchlist() {
  return watchlists.find(w => w.id === activeWatchlistId) || watchlists[0] || null;
}

// ─── 5. UI Builder ────────────────────────────────────────────────────────────

function buildUI() {
  panel = document.createElement('div');
  panel.id = 'nse-sector-panel';
  panel.innerHTML = `
    <div class="nse-header">
      <span class="nse-logo">SECTOR LENS</span>
      <div class="nse-header-actions">
        <button class="nse-close-btn" title="Hide panel">✕</button>
      </div>
    </div>
    <div class="nse-accent-bar"></div>
    <div class="nse-row">
      <span class="nse-label">Sector</span>
      <span class="nse-value nse-loading" id="nse-sector-val">Loading…</span>
    </div>
    <div class="nse-row">
      <span class="nse-label">Subsector</span>
      <span class="nse-value nse-loading" id="nse-sub-val">Loading…</span>
    </div>
    <div class="nse-divider"></div>
    <button class="nse-wl-toggle-btn" id="nse-wl-toggle" title="Expand Watchlist">
      <span class="nse-wl-toggle-icon">☰</span>
      <span>Watchlist</span>
      <span class="nse-wl-chevron">▸</span>
    </button>
    <div class="nse-wl-panel" id="nse-wl-panel">
      <div class="nse-wl-tabs-row" id="nse-wl-tabs"></div>
      <div class="nse-wl-search-wrap">
        <input type="text" class="nse-wl-search" id="nse-wl-search" placeholder="Search NSE stocks…" autocomplete="off" />
        <div class="nse-wl-dropdown" id="nse-wl-dropdown"></div>
      </div>
      <div class="nse-wl-toolbar">
        <span class="nse-wl-toolbar-label">Sections & Symbols</span>
        <div class="nse-wl-toolbar-actions">
          <button class="nse-wl-btn" id="nse-wl-clear-btn" title="Clear all symbols">Clear</button>
          <button class="nse-wl-btn" id="nse-wl-add-section-btn" title="Add section">+ Section</button>
        </div>
      </div>
      <div class="nse-wl-body" id="nse-wl-body"></div>
      <div class="nse-wl-footer">
        <span class="nse-wl-footer-hint">↑↓ Nav · Enter Open</span>
        <div class="nse-wl-footer-actions">
          <button class="nse-wl-btn" id="nse-wl-export-btn">Export</button>
          <button class="nse-wl-btn" id="nse-wl-import-btn">Import</button>
        </div>
      </div>
    </div>
    <div class="nse-wl-note-panel" id="nse-wl-note-panel" style="display:none">
      <div class="nse-wl-note-header">
        <span class="nse-wl-note-title" id="nse-wl-note-title">Note</span>
        <button class="nse-close-btn" id="nse-wl-note-close">✕</button>
      </div>
      <textarea class="nse-wl-note-textarea" id="nse-wl-note-textarea" placeholder="Add a note…" rows="3"></textarea>
      <button class="nse-wl-note-save" id="nse-wl-note-save">Save & Close</button>
    </div>
    <div class="nse-toast" id="nse-toast"></div>
    <input type="file" id="nse-import-file" accept=".json" style="display:none" />
    <div class="nse-modal-overlay" id="nse-import-modal" style="display:none">
      <div class="nse-modal">
        <h3 class="nse-modal-title">Import Watchlists</h3>
        <p class="nse-modal-msg" id="nse-import-modal-msg"></p>
        <div class="nse-modal-actions">
          <button class="nse-modal-btn nse-modal-btn-primary" id="nse-import-replace-btn">Replace Existing</button>
          <button class="nse-modal-btn nse-modal-btn-secondary" id="nse-import-merge-btn">Merge</button>
          <button class="nse-modal-btn nse-modal-btn-ghost" id="nse-import-cancel-btn">Cancel</button>
        </div>
      </div>
    </div>
    <div class="nse-modal-overlay" id="nse-confirm-modal" style="display:none">
      <div class="nse-modal">
        <h3 class="nse-modal-title" id="nse-confirm-title">Confirm</h3>
        <p class="nse-modal-msg" id="nse-confirm-msg"></p>
        <div class="nse-modal-actions">
          <button class="nse-modal-btn nse-modal-btn-danger" id="nse-confirm-ok-btn">Confirm</button>
          <button class="nse-modal-btn nse-modal-btn-ghost" id="nse-confirm-cancel-btn">Cancel</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(panel);

  toggleBtn = document.createElement('button');
  toggleBtn.id = 'nse-toggle-btn';
  toggleBtn.className = 'nse-panel-visible';
  toggleBtn.title = 'Show NSE Sector Lens';
  toggleBtn.textContent = '📊';
  document.body.appendChild(toggleBtn);

  accentBar = panel.querySelector('.nse-accent-bar');
  sectorVal = panel.querySelector('#nse-sector-val');
  subsectorVal = panel.querySelector('#nse-sub-val');

  panel.querySelector('.nse-close-btn').addEventListener('click', hidePanel);
  toggleBtn.addEventListener('click', showPanel);
  panel.querySelector('#nse-wl-toggle').addEventListener('click', toggleWatchlist);

  // Search
  const searchInput = panel.querySelector('#nse-wl-search');
  searchInput.addEventListener('input', onSearchInput);
  searchInput.addEventListener('focus', () => { wlSearchFocused = true; renderSearchDropdown(); });
  searchInput.addEventListener('blur', () => { setTimeout(() => { wlSearchFocused = false; renderSearchDropdown(); }, 150); });

  // Toolbar
  panel.querySelector('#nse-wl-clear-btn').addEventListener('click', () => showConfirm(
    'Clear Watchlist', 'Remove all symbols from this watchlist?', clearWatchlist
  ));
  panel.querySelector('#nse-wl-add-section-btn').addEventListener('click', addSectionPrompt);

  // Footer
  panel.querySelector('#nse-wl-export-btn').addEventListener('click', exportWatchlists);
  panel.querySelector('#nse-wl-import-btn').addEventListener('click', () => panel.querySelector('#nse-import-file').click());

  // Import file
  panel.querySelector('#nse-import-file').addEventListener('change', onImportFile);

  // Import modal buttons
  panel.querySelector('#nse-import-replace-btn').addEventListener('click', () => {
    if (!pendingImportData) return;
    watchlists = pendingImportData;
    activeWatchlistId = watchlists[0]?.id || null;
    saveWatchlists();
    closeImportModal();
    renderWatchlistUI();
    showToast('Watchlists replaced');
  });
  panel.querySelector('#nse-import-merge-btn').addEventListener('click', () => {
    if (!pendingImportData) return;
    watchlists = mergeWatchlists(watchlists, pendingImportData);
    saveWatchlists();
    closeImportModal();
    renderWatchlistUI();
    showToast('Watchlists merged');
  });
  panel.querySelector('#nse-import-cancel-btn').addEventListener('click', closeImportModal);

  // Confirm modal
  panel.querySelector('#nse-confirm-cancel-btn').addEventListener('click', closeConfirmModal);

  // Notes panel
  panel.querySelector('#nse-wl-note-close').addEventListener('click', closeNotePanel);
  panel.querySelector('#nse-wl-note-save').addEventListener('click', saveNote);

  restorePosition();
  makeDraggable();
  renderWatchlistUI();
}

// ─── Drag & Drop panel ────────────────────────────────────────────────────────

const STORAGE_KEY = 'nse_lens_pos';

function restorePosition() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const { top, left } = JSON.parse(saved);
      panel.style.right = 'auto';
      panel.style.top = clampY(top) + 'px';
      panel.style.left = clampX(left) + 'px';
    }
  } catch (_) { }
}

function savePosition(top, left) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ top, left })); } catch (_) { }
}

function clampX(x) { return Math.max(0, Math.min(window.innerWidth - panel.offsetWidth, x)); }
function clampY(y) { return Math.max(0, Math.min(window.innerHeight - panel.offsetHeight, y)); }

function makeDraggable() {
  const handle = panel.querySelector('.nse-header');
  let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

  handle.addEventListener('mousedown', (e) => {
    if (e.target.closest('.nse-close-btn') || e.target.closest('.nse-header-actions')) return;
    dragging = true;
    const rect = panel.getBoundingClientRect();
    panel.style.right = 'auto';
    panel.style.left = rect.left + 'px';
    panel.style.top = rect.top + 'px';
    origLeft = rect.left;
    origTop = rect.top;
    startX = e.clientX;
    startY = e.clientY;
    panel.classList.add('nse-dragging');
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const newL = clampX(origLeft + (e.clientX - startX));
    const newT = clampY(origTop + (e.clientY - startY));
    panel.style.left = newL + 'px';
    panel.style.top = newT + 'px';
  });

  document.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    panel.classList.remove('nse-dragging');
    savePosition(parseFloat(panel.style.top), parseFloat(panel.style.left));
  });
}

function showPanel() {
  isPanelVisible = true;
  panel.classList.remove('nse-hidden');
  toggleBtn.classList.add('nse-panel-visible');
  if (currentSymbol) updateDisplay(currentSymbol);
}

function hidePanel() {
  isPanelVisible = false;
  panel.classList.add('nse-hidden');
  toggleBtn.classList.remove('nse-panel-visible');
}

// ─── 6. Sector Display ────────────────────────────────────────────────────────

function accentClass(sector) {
  if (!sector) return 'default';
  const key = sector.replace(/[\s\/&]+/g, '-');
  const known = [
    'Financials', 'Finance', 'Banks', 'IT', 'Energy', 'Crude-Oil', 'Auto',
    'FMCG', 'Chemicals', 'Healthcare', 'Pharma', 'Construction-Materials',
    'Realty', 'Capital-Goods', 'Metals', 'Defence', 'Textile'
  ];
  return known.find(k => key.toLowerCase().includes(k.toLowerCase())) || 'default';
}

function updateDisplay(symbol) {
  if (!panel) return;
  sectorVal.classList.remove('nse-loading', 'nse-not-found');
  subsectorVal.classList.remove('nse-loading', 'nse-not-found');

  if (loadError) {
    sectorVal.textContent = 'CSV Error';
    subsectorVal.textContent = 'Reload ext.';
    accentBar.className = 'nse-accent-bar nse-accent-default';
    return;
  }

  if (!sectorMap) {
    sectorVal.textContent = 'Loading…';
    subsectorVal.textContent = 'Loading…';
    sectorVal.classList.add('nse-loading');
    subsectorVal.classList.add('nse-loading');
    return;
  }

  const info = sectorMap[symbol];
  if (!info) {
    sectorVal.textContent = 'Not found';
    subsectorVal.textContent = symbol || '—';
    sectorVal.classList.add('nse-not-found');
    subsectorVal.classList.add('nse-not-found');
    accentBar.className = 'nse-accent-bar nse-accent-default';
    return;
  }

  sectorVal.textContent = info.sector || '—';
  subsectorVal.textContent = info.subsector || '—';
  accentBar.className = `nse-accent-bar nse-accent-${accentClass(info.sector)}`;
}

// ─── 7. Watchlist Toggle ──────────────────────────────────────────────────────

function toggleWatchlist() {
  isWatchlistExpanded = !isWatchlistExpanded;
  applyWatchlistExpanded();
  try { localStorage.setItem('nse_lens_wl_open', isWatchlistExpanded ? '1' : '0'); } catch (_) { }
}

function applyWatchlistExpanded() {
  const wlPanel = panel.querySelector('#nse-wl-panel');
  const chevron = panel.querySelector('.nse-wl-chevron');
  if (isWatchlistExpanded) {
    wlPanel.classList.add('nse-wl-expanded');
    chevron.textContent = '▾';
    panel.style.width = '320px';
    wlSelectedIndex = -1;
    attachKeyboardNav();
  } else {
    wlPanel.classList.remove('nse-wl-expanded');
    chevron.textContent = '▸';
    panel.style.width = '200px';
    wlSelectedIndex = -1;
    closeNotePanel();
  }
}

// ─── 8. Watchlist Render ──────────────────────────────────────────────────────

function renderWatchlistUI() {
  renderTabs();
  renderWatchlistBody();
}

function renderTabs() {
  const tabsRow = panel.querySelector('#nse-wl-tabs');
  tabsRow.innerHTML = '';

  watchlists.forEach(wl => {
    const isActive = wl.id === activeWatchlistId;
    const tab = document.createElement('div');
    tab.className = `nse-wl-tab${isActive ? ' nse-wl-tab-active' : ''}`;
    tab.dataset.id = wl.id;

    const nameEl = document.createElement('span');
    nameEl.className = 'nse-wl-tab-name';
    nameEl.textContent = wl.name;
    nameEl.title = wl.name;
    nameEl.addEventListener('click', () => selectWatchlist(wl.id));
    nameEl.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      // The preceding click fired selectWatchlist → renderTabs(), rebuilding the
      // DOM. Re-query so we use the fresh live elements, not stale detached ones.
      const freshTab = panel.querySelector(`.nse-wl-tab[data-id="${wl.id}"]`);
      const freshName = freshTab && freshTab.querySelector('.nse-wl-tab-name');
      if (freshTab && freshName) startRenameTab(wl.id, freshTab, freshName);
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'nse-wl-tab-del';
    delBtn.textContent = '×';
    delBtn.title = `Delete ${wl.name}`;
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showConfirm('Delete Watchlist', `Delete "${wl.name}"?`, () => deleteWatchlist(wl.id));
    });

    tab.appendChild(nameEl);
    tab.appendChild(delBtn);
    tabsRow.appendChild(tab);
  });

  const addBtn = document.createElement('button');
  addBtn.className = 'nse-wl-tab-add';
  addBtn.textContent = '+';
  addBtn.title = 'Add watchlist';
  addBtn.addEventListener('click', addWatchlistPrompt);
  tabsRow.appendChild(addBtn);
}

function startRenameTab(id, tabEl, nameEl) {
  const wl = watchlists.find(w => w.id === id);
  if (!wl) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'nse-wl-tab-input';
  input.value = wl.name;
  tabEl.replaceChild(input, nameEl);
  input.focus();
  input.select();
  const commit = () => {
    const val = input.value.trim();
    if (val) wl.name = val;
    saveWatchlists();
    renderTabs();
  };
  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') { renderTabs(); }
  });
}

function selectWatchlist(id) {
  activeWatchlistId = id;
  saveWatchlists();
  renderWatchlistUI();
}

function addWatchlistPrompt() {
  const name = prompt('Watchlist name:');
  if (!name || !name.trim()) return;
  const wl = { id: genId(), name: name.trim(), sections: [{ id: genId(), name: 'Default', symbols: [] }] };
  watchlists.push(wl);
  activeWatchlistId = wl.id;
  saveWatchlists();
  renderWatchlistUI();
}

function deleteWatchlist(id) {
  watchlists = watchlists.filter(w => w.id !== id);
  if (watchlists.length === 0) watchlists = [createDefaultWatchlist()];
  if (!watchlists.find(w => w.id === activeWatchlistId)) activeWatchlistId = watchlists[0].id;
  saveWatchlists();
  renderWatchlistUI();
}

function renderWatchlistBody() {
  const body = panel.querySelector('#nse-wl-body');
  body.innerHTML = '';
  const wl = getActiveWatchlist();
  if (!wl) return;

  wl.sections.forEach(section => {
    const secEl = renderSection(wl, section);
    body.appendChild(secEl);
  });
}

function renderSection(wl, section) {
  const secWrap = document.createElement('div');
  secWrap.className = 'nse-wl-section';
  secWrap.dataset.sectionId = section.id;

  // Section header
  const hdr = document.createElement('div');
  hdr.className = 'nse-wl-section-hdr';

  const nameEl = document.createElement('span');
  nameEl.className = 'nse-wl-section-name';
  nameEl.textContent = section.name;
  nameEl.addEventListener('dblclick', () => startRenameSection(wl, section, nameEl));

  const hdrRight = document.createElement('div');
  hdrRight.className = 'nse-wl-section-hdr-right';

  const addSymBtn = document.createElement('button');
  addSymBtn.className = 'nse-wl-btn nse-wl-btn-sm';
  addSymBtn.textContent = '+ Add';
  addSymBtn.addEventListener('click', () => {
    const search = panel.querySelector('#nse-wl-search');
    search.focus();
    search.dataset.targetSection = section.id;
  });

  const delSecBtn = document.createElement('button');
  delSecBtn.className = 'nse-wl-section-del';
  delSecBtn.textContent = '×';
  delSecBtn.title = 'Delete section';
  delSecBtn.addEventListener('click', () => {
    showConfirm('Delete Section', `Delete section "${section.name}"?`, () => {
      wl.sections = wl.sections.filter(s => s.id !== section.id);
      if (wl.sections.length === 0) wl.sections = [{ id: genId(), name: 'Default', symbols: [] }];
      saveWatchlists();
      renderWatchlistBody();
    });
  });

  hdrRight.appendChild(addSymBtn);
  hdrRight.appendChild(delSecBtn);
  hdr.appendChild(nameEl);
  hdr.appendChild(hdrRight);
  secWrap.appendChild(hdr);

  // Symbols list
  const symList = document.createElement('div');
  symList.className = 'nse-wl-sym-list';
  symList.dataset.sectionId = section.id;

  section.symbols.forEach((entry, idx) => {
    const row = renderSymbolRow(wl, section, entry, idx);
    symList.appendChild(row);
  });

  if (section.symbols.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'nse-wl-empty';
    empty.textContent = 'No symbols yet';
    symList.appendChild(empty);
  }

  secWrap.appendChild(symList);
  setupSectionDrop(section, symList);
  return secWrap;
}

function startRenameSection(wl, section, nameEl) {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'nse-wl-section-input';
  input.value = section.name;
  nameEl.parentNode.replaceChild(input, nameEl);
  input.focus();
  input.select();
  const commit = () => {
    const val = input.value.trim();
    if (val) section.name = val;
    saveWatchlists();
    renderWatchlistBody();
  };
  input.addEventListener('blur', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'Escape') renderWatchlistBody();
  });
}

function renderSymbolRow(wl, section, entry, idx) {
  const isCurrentSymbol = currentSymbol && entry.id.toUpperCase() === currentSymbol.toUpperCase();
  const hasNote = entry.note && entry.note.trim().length > 0;

  const row = document.createElement('div');
  row.className = `nse-wl-sym-row${isCurrentSymbol ? ' nse-wl-sym-current' : ''}`;
  row.dataset.symbolId = entry.id;
  row.dataset.sectionId = section.id;
  row.draggable = true;

  const drag = document.createElement('span');
  drag.className = 'nse-wl-drag-handle';
  drag.innerHTML = '⠿';
  drag.title = 'Drag to reorder';

  const symName = document.createElement('span');
  symName.className = 'nse-wl-sym-name';
  symName.textContent = entry.id;
  symName.addEventListener('click', () => openOnTradingView(entry.id));

  // Sector badge
  const sectorInfo = sectorMap && sectorMap[entry.id.toUpperCase()];
  if (sectorInfo) {
    const badge = document.createElement('span');
    badge.className = 'nse-wl-sym-badge';
    badge.textContent = sectorInfo.sector ? sectorInfo.sector.split(' ')[0] : '';
    symName.appendChild(badge);
  }

  const actions = document.createElement('div');
  actions.className = 'nse-wl-sym-actions';

  const noteBtn = document.createElement('button');
  noteBtn.className = `nse-wl-sym-note-btn${hasNote ? ' nse-wl-sym-note-active' : ''}`;
  noteBtn.title = hasNote ? 'Edit note' : 'Add note';
  noteBtn.innerHTML = '📝';
  noteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    openNotePanel(wl.id, section.id, entry.id, entry.note || '');
  });

  const delBtn = document.createElement('button');
  delBtn.className = 'nse-wl-sym-del';
  delBtn.title = 'Remove';
  delBtn.textContent = '×';
  delBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    section.symbols = section.symbols.filter(s => s.id !== entry.id);
    saveWatchlists();
    renderWatchlistBody();
  });

  actions.appendChild(noteBtn);
  actions.appendChild(delBtn);

  row.appendChild(drag);
  row.appendChild(symName);
  row.appendChild(actions);

  // Drag events
  row.addEventListener('dragstart', (e) => {
    dragState = { sectionId: section.id, symbolId: entry.id, fromIndex: idx };
    row.classList.add('nse-wl-dragging-row');
    e.dataTransfer.effectAllowed = 'move';
  });
  row.addEventListener('dragend', () => {
    row.classList.remove('nse-wl-dragging-row');
    dragState = null;
    panel.querySelectorAll('.nse-wl-sym-row').forEach(r => r.classList.remove('nse-wl-drag-over'));
  });
  row.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    panel.querySelectorAll('.nse-wl-sym-row').forEach(r => r.classList.remove('nse-wl-drag-over'));
    row.classList.add('nse-wl-drag-over');
  });
  row.addEventListener('drop', (e) => {
    e.preventDefault();
    if (!dragState || dragState.sectionId !== section.id) return;
    const fromIdx = dragState.fromIndex;
    const toIdx = idx;
    if (fromIdx === toIdx) return;
    const syms = [...section.symbols];
    const [moved] = syms.splice(fromIdx, 1);
    syms.splice(toIdx, 0, moved);
    section.symbols = syms;
    saveWatchlists();
    renderWatchlistBody();
  });

  return row;
}

function setupSectionDrop(section, symList) {
  symList.addEventListener('dragover', (e) => e.preventDefault());
  symList.addEventListener('drop', (e) => {
    e.preventDefault();
    if (!dragState || dragState.sectionId !== section.id) return;
    // Dropped on the list but not on a specific row — append to end
    const syms = [...section.symbols];
    const fromIdx = dragState.fromIndex;
    const [moved] = syms.splice(fromIdx, 1);
    syms.push(moved);
    section.symbols = syms;
    saveWatchlists();
    renderWatchlistBody();
  });
}

// ─── 9. Search & Add Symbol ───────────────────────────────────────────────────

function onSearchInput(e) {
  const q = e.target.value;
  wlSearchResults = searchNse(q, 10);
  renderSearchDropdown();
}

function renderSearchDropdown() {
  const dropdown = panel.querySelector('#nse-wl-dropdown');
  const query = panel.querySelector('#nse-wl-search').value.trim();
  if (!wlSearchFocused || !query) {
    dropdown.style.display = 'none';
    return;
  }
  dropdown.style.display = 'block';
  dropdown.innerHTML = '';
  if (wlSearchResults.length === 0) {
    const msg = document.createElement('div');
    msg.className = 'nse-wl-dropdown-empty';
    msg.textContent = 'No NSE stock found';
    dropdown.appendChild(msg);
    return;
  }
  const wl = getActiveWatchlist();
  const searchEl = panel.querySelector('#nse-wl-search');
  const targetSectionId = searchEl.dataset.targetSection || (wl?.sections[0]?.id);

  wlSearchResults.forEach((item) => {
    const existing = wl?.sections.some(s => s.symbols.some(sym => sym.id.toUpperCase() === item.symbol.toUpperCase()));
    const btn = document.createElement('button');
    btn.className = `nse-wl-dropdown-item${existing ? ' nse-wl-dropdown-item-dup' : ''}`;
    btn.disabled = existing;
    btn.innerHTML = `<span class="nse-wl-dropdown-sym">${item.symbol}</span><span class="nse-wl-dropdown-name">${item.name || ''}</span>${existing ? '<span class="nse-wl-dropdown-added">(added)</span>' : ''}`;
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (existing) return;
      addSymbolToSection(targetSectionId, item.symbol);
      searchEl.value = '';
      searchEl.dataset.targetSection = '';
      wlSearchResults = [];
      renderSearchDropdown();
    });
    dropdown.appendChild(btn);
  });
}

function addSymbolToSection(sectionId, symbol) {
  const wl = getActiveWatchlist();
  if (!wl) return;
  const sec = wl.sections.find(s => s.id === sectionId) || wl.sections[0];
  if (!sec) return;
  if (sec.symbols.some(s => s.id.toUpperCase() === symbol.toUpperCase())) return;
  sec.symbols.push({ id: symbol, note: '' });
  saveWatchlists();
  renderWatchlistBody();
  showToast(`${symbol} added`);
}

// ─── 10. Sections management ──────────────────────────────────────────────────

function addSectionPrompt() {
  const name = prompt('Section name:');
  if (!name || !name.trim()) return;
  const wl = getActiveWatchlist();
  if (!wl) return;
  wl.sections.push({ id: genId(), name: name.trim(), symbols: [] });
  saveWatchlists();
  renderWatchlistBody();
}

function clearWatchlist() {
  const wl = getActiveWatchlist();
  if (!wl) return;
  wl.sections.forEach(s => s.symbols = []);
  saveWatchlists();
  renderWatchlistBody();
}

// ─── 11. Notes ────────────────────────────────────────────────────────────────

function openNotePanel(watchlistId, sectionId, symbolId, currentNote) {
  activeNoteSymbol = { watchlistId, sectionId, symbolId };
  const notePanel = panel.querySelector('#nse-wl-note-panel');
  panel.querySelector('#nse-wl-note-title').textContent = symbolId;
  panel.querySelector('#nse-wl-note-textarea').value = currentNote;
  notePanel.style.display = 'flex';
}

function closeNotePanel() {
  activeNoteSymbol = null;
  panel.querySelector('#nse-wl-note-panel').style.display = 'none';
}

function saveNote() {
  if (!activeNoteSymbol) return;
  const { watchlistId, sectionId, symbolId } = activeNoteSymbol;
  const note = panel.querySelector('#nse-wl-note-textarea').value.trim();
  const wl = watchlists.find(w => w.id === watchlistId);
  const sec = wl?.sections.find(s => s.id === sectionId);
  const sym = sec?.symbols.find(s => s.id === symbolId);
  if (sym) sym.note = note;
  saveWatchlists();
  closeNotePanel();
  renderWatchlistBody();
  showToast('Note saved');
}

// ─── 12. Import / Export ──────────────────────────────────────────────────────

function exportWatchlists() {
  const payload = JSON.stringify({ watchlists }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nse_watchlists_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exported!');
}

function onImportFile(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const list = Array.isArray(data.watchlists) ? data.watchlists : null;
      if (!list || list.length === 0) { showToast('Invalid or empty file'); return; }
      pendingImportData = normalizeImportedWatchlists(list);
      panel.querySelector('#nse-import-modal-msg').textContent =
        `${pendingImportData.length} watchlist(s) found. How do you want to import?`;
      panel.querySelector('#nse-import-modal').style.display = 'flex';
    } catch {
      showToast('Failed to read file');
    }
  };
  reader.readAsText(file);
}

function normalizeImportedWatchlists(list) {
  return list.map(w => ({
    id: typeof w.id === 'string' ? w.id : genId(),
    name: (typeof w.name === 'string' ? w.name.trim() : '') || 'Watchlist',
    sections: (Array.isArray(w.sections) ? w.sections : []).map(s => ({
      id: typeof s.id === 'string' ? s.id : genId(),
      name: (typeof s.name === 'string' ? s.name.trim() : '') || 'Section',
      symbols: (Array.isArray(s.symbols) ? s.symbols : []).map(sym => {
        if (typeof sym === 'string') return { id: sym.trim(), note: '' };
        return { id: (typeof sym.id === 'string' ? sym.id.trim() : '') || 'SYMBOL', note: typeof sym.note === 'string' ? sym.note : '' };
      })
    }))
  }));
}

function mergeWatchlists(existing, imported) {
  const existingIds = new Set(existing.map(w => w.id));
  const sectionIds = new Set(existing.flatMap(w => w.sections.map(s => s.id)));
  const result = [...existing];
  for (const w of imported) {
    let wid = w.id;
    while (existingIds.has(wid)) wid = genId();
    existingIds.add(wid);
    const newSections = w.sections.map(sec => {
      let sid = sec.id;
      while (sectionIds.has(sid)) sid = genId();
      sectionIds.add(sid);
      return { ...sec, id: sid };
    });
    result.push({ ...w, id: wid, sections: newSections });
  }
  return result;
}

function closeImportModal() {
  pendingImportData = null;
  panel.querySelector('#nse-import-modal').style.display = 'none';
}

// ─── 13. Confirm Modal ────────────────────────────────────────────────────────

let confirmCallback = null;
function showConfirm(title, msg, onConfirm) {
  confirmCallback = onConfirm;
  panel.querySelector('#nse-confirm-title').textContent = title;
  panel.querySelector('#nse-confirm-msg').textContent = msg;
  panel.querySelector('#nse-confirm-modal').style.display = 'flex';

  const okBtn = panel.querySelector('#nse-confirm-ok-btn');
  // Remove old listener by cloning
  const newOk = okBtn.cloneNode(true);
  okBtn.parentNode.replaceChild(newOk, okBtn);
  newOk.addEventListener('click', () => {
    if (confirmCallback) confirmCallback();
    closeConfirmModal();
  });
}

function closeConfirmModal() {
  confirmCallback = null;
  panel.querySelector('#nse-confirm-modal').style.display = 'none';
}

// ─── 14. Toast ────────────────────────────────────────────────────────────────

function showToast(message) {
  const toast = panel.querySelector('#nse-toast');
  toast.textContent = message;
  toast.classList.add('nse-toast-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('nse-toast-visible');
    toastTimer = null;
  }, 2500);
}

// ─── 15. Open on TradingView ──────────────────────────────────────────────────

function openOnTradingView(symbol) {
  if (isSwitchingSymbol) return;
  isSwitchingSymbol = true;
  const clean = symbol.includes(':') ? symbol.split(':').pop() : symbol;
  // Save expanded state BEFORE reload so init() instantly restores it
  chrome.storage.local.set({ [WL_EXPANDED_KEY]: isWatchlistExpanded }, () => {
    window.location.href = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent('NSE:' + clean)}`;
  });
}

// ─── 15b. Keyboard Navigation ─────────────────────────────────────────────────

function getFlatSymbols() {
  const wl = getActiveWatchlist();
  if (!wl) return [];
  const flat = [];
  for (const sec of wl.sections) {
    for (const sym of sec.symbols) {
      flat.push({ symbol: sym.id, sectionId: sec.id });
    }
  }
  return flat;
}

function setWlSelectedIndex(idx) {
  const flat = getFlatSymbols();
  if (flat.length === 0) return;
  wlSelectedIndex = Math.max(0, Math.min(flat.length - 1, idx));
  // Update visual highlight
  panel.querySelectorAll('.nse-wl-sym-row').forEach(row => row.classList.remove('nse-wl-kbd-selected'));
  const allRows = panel.querySelectorAll('.nse-wl-sym-row');
  const targetRow = allRows[wlSelectedIndex];
  if (targetRow) {
    targetRow.classList.add('nse-wl-kbd-selected');
    targetRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function attachKeyboardNav() {
  if (wlKeyboardListener) return;
  wlKeyboardListener = (e) => {
    if (!isWatchlistExpanded) return;
    // Don't intercept when typing in search or rename inputs
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (isSwitchingSymbol) return; // TV search is open; don't re-trigger
    const flat = getFlatSymbols();
    if (flat.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setWlSelectedIndex(wlSelectedIndex < flat.length - 1 ? wlSelectedIndex + 1 : 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setWlSelectedIndex(wlSelectedIndex > 0 ? wlSelectedIndex - 1 : flat.length - 1);
    } else if (e.key === 'Enter') {
      const item = flat[wlSelectedIndex];
      if (item) openOnTradingView(item.symbol);
    }
  };
  document.addEventListener('keydown', wlKeyboardListener);
}

// ─── 16. Symbol Change Watcher ───────────────────────────────────────────────

function checkSymbolChange() {
  const sym = detectSymbol();
  if (sym && sym !== currentSymbol) {
    console.log(`[SectorLens] Symbol: ${currentSymbol} → ${sym}`);
    currentSymbol = sym;
    if (isPanelVisible) {
      updateDisplay(sym);
      // Refresh watchlist to update current symbol highlights
      if (isWatchlistExpanded) renderWatchlistBody();
    }
  }
}

function startWatcher() {
  const titleEl = document.querySelector('head > title');
  if (titleEl) {
    new MutationObserver(checkSymbolChange)
      .observe(titleEl, { childList: true, subtree: true, characterData: true });
  }

  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);
  history.pushState = (...a) => { origPush(...a); checkSymbolChange(); };
  history.replaceState = (...a) => { origReplace(...a); checkSymbolChange(); };
  window.addEventListener('popstate', checkSymbolChange);

  setInterval(checkSymbolChange, 800);

  // Self-healing: if TradingView SPA navigation removes our panel, re-inject it
  watchPanel();
}

function watchPanel() {
  let reinjecting = false;
  const observer = new MutationObserver(() => {
    if (reinjecting) return;
    if (!document.getElementById('nse-sector-panel')) {
      reinjecting = true;
      // Small delay to let TV finish its DOM updates
      setTimeout(() => {
        if (!document.getElementById('nse-sector-panel')) {
          buildUI();
          if (isWatchlistExpanded) applyWatchlistExpanded();
          updateDisplay(currentSymbol);
        }
        reinjecting = false;
      }, 300);
    }
    if (!document.getElementById('nse-toggle-btn') && !isWatchlistExpanded) {
      document.body.appendChild(toggleBtn);
    }
  });
  observer.observe(document.body, { childList: true });
}

// ─── 17. Init ────────────────────────────────────────────────────────────────

async function init() {
  await Promise.all([loadCSV(), loadNseSymbols(), loadWatchlists()]);
  // loadWatchlists() already set isWatchlistExpanded from chrome.storage
  buildUI();
  if (isWatchlistExpanded) {
    // Apply expanded state with transitions disabled so it snaps open
    // instantly — no visible collapse/re-expand after page reload
    panel.classList.add('nse-no-transition');
    applyWatchlistExpanded();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => panel.classList.remove('nse-no-transition'));
    });
  }
  currentSymbol = detectSymbol();
  console.log(`[SectorLens] Initial symbol: ${currentSymbol}`);
  updateDisplay(currentSymbol);
  startWatcher();
}

if (document.body) {
  init();
} else {
  document.addEventListener('DOMContentLoaded', init);
}
