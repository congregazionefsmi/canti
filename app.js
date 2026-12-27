(() => {
  const STYLE_ID = "sky-floating-songbook-styles";
  const songs = Array.isArray(window.SONGS_DATA) ? window.SONGS_DATA : [];

  const createTabState = (num) => ({
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: `Song ${num}`,
    song: null,
    page: 1,
    totalPages: 1,
    scale: 1.2,
    fitMode: "fit", // "fit" = full page(s) uncropped | "manual" = user zoomed
    spread: false, // false = 1-page | true = 2-page facing spread
    query: "",
    book: "", // "" = ALL songbooks
    section: "", // "" = ALL liturgical sections
    pickerOpen: true,
  });

  let tabs = [createTabState(1)];
  let activeIdx = 0;
  let tabCounter = 1;
  let renderSeq = 0;

  const ui = {
    root: null,
    status: null,
    title: null,
    meta: null,
    changeBtn: null,
    prevBtn: null,
    nextBtn: null,
    spreadBtn: null,
    zoomOutBtn: null,
    zoomInBtn: null,
    zoomLabel: null,
    fsBtn: null,
    hideBarBtn: null,
    revealBarBtn: null,
    topbarOpen: false, // defaults to OFF in reading mode
    immersive: false,
    viewport: null,
    pickerPanel: null,
    pickerHeading: null,
    searchInput: null,
    bookSelect: null,
    sectionSelect: null,
    resultsMeta: null,
    resultsList: null,
    spreadRow: null,
    canvas: null,
    canvas2: null,
    dock: null,
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      :root {
        --sky-50: #f0f9ff;
        --sky-100: #e0f2fe;
        --sky-200: #bae6fd;
        --sky-400: #38bdf8;
        --sky-500: #0ea5e9;
        --sky-600: #0284c7;
        --sky-700: #0369a1;
        --ink: #0f172a;
        --muted: #475569;
        --glass: rgba(255, 255, 255, 0.9);
        --glass-border: rgba(14, 165, 233, 0.24);
        --shadow-lg: 0 14px 34px rgba(2, 132, 199, 0.16);
      }

      * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

      html, body {
        margin: 0;
        width: 100%;
        height: 100dvh;
        overflow: hidden;
        background: radial-gradient(circle at top, var(--sky-100), var(--sky-50) 60%);
        color: var(--ink);
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      }

      .stage-root {
        position: relative;
        width: 100%;
        height: 100dvh;
        overflow: hidden;
        background: radial-gradient(circle at top, var(--sky-100), var(--sky-50) 60%);
      }

      /* Floating Top Bar */
      .top-floating {
        position: fixed;
        top: calc(10px + env(safe-area-inset-top));
        left: 12px;
        right: 12px;
        z-index: 30;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .top-group {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        pointer-events: auto;
      }

      .stage-root.topbar-hidden .top-floating {
        opacity: 0;
        pointer-events: none;
        transform: translateY(-10px);
      }

      /* Faded Reveal Button (shown only when top bar is off in reading mode) */
      .topbar-reveal-btn {
        position: fixed;
        top: calc(10px + env(safe-area-inset-top));
        right: 12px;
        z-index: 31;
        width: 38px;
        height: 38px;
        border-radius: 999px;
        border: 1px solid var(--glass-border);
        background: var(--glass);
        backdrop-filter: blur(8px);
        box-shadow: var(--shadow-lg);
        color: var(--ink);
        font-size: 0.96rem;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        opacity: 0;
        pointer-events: none;
        transform: translateY(-4px);
        transition: opacity 0.18s ease, transform 0.18s ease, background 0.14s ease;
      }
      .stage-root.topbar-hidden .topbar-reveal-btn {
        opacity: 0.28;
        pointer-events: auto;
        transform: translateY(0);
      }
      .stage-root.topbar-hidden .topbar-reveal-btn:hover,
      .stage-root.topbar-hidden .topbar-reveal-btn:active,
      .stage-root.topbar-hidden .topbar-reveal-btn:focus-visible {
        opacity: 0.92;
        background: #fff;
      }

      .glass-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 40px;
        padding: 0 13px;
        border-radius: 999px;
        border: 1px solid var(--glass-border);
        background: var(--glass);
        backdrop-filter: blur(14px);
        box-shadow: var(--shadow-lg);
        color: var(--ink);
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.14s ease;
        white-space: nowrap;
      }
      .glass-pill:hover:not(:disabled) {
        background: #fff;
        border-color: var(--sky-400);
      }
      .glass-pill:disabled {
        opacity: 0.42;
        cursor: not-allowed;
      }
      .glass-pill.accent {
        background: linear-gradient(135deg, var(--sky-600), var(--sky-500));
        color: #fff;
        border-color: rgba(255, 255, 255, 0.35);
      }
      .glass-pill.active-toggle {
        background: var(--sky-100);
        border-color: var(--sky-600);
        color: var(--sky-700);
      }
      .icon-pill {
        width: 38px;
        height: 38px;
        padding: 0;
        justify-content: center;
      }

      .song-chip {
        padding: 6px 12px;
        border-radius: 14px;
        background: var(--glass);
        border: 1px solid var(--glass-border);
        backdrop-filter: blur(14px);
        box-shadow: var(--shadow-lg);
        min-width: 0;
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .song-chip-title {
        font-size: 0.82rem;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 32vw;
      }
      .song-chip-meta {
        font-size: 0.69rem;
        color: var(--muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 32vw;
      }

      .zoom-readout {
        font-size: 0.74rem;
        font-weight: 700;
        color: var(--sky-700);
        padding: 0 3px;
        white-space: nowrap;
        cursor: pointer;
      }
      .status-dot {
        font-size: 0.72rem;
        font-weight: 700;
        color: var(--sky-700);
        background: var(--sky-100);
        border: 1px solid var(--sky-200);
        padding: 4px 9px;
        border-radius: 999px;
        white-space: nowrap;
        transition: opacity 0.18s ease, transform 0.18s ease;
      }

      /* Main Viewport */
      .pdf-viewport {
        width: 100%;
        height: 100%;
        overflow: auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: calc(68px + env(safe-area-inset-top)) 14px calc(92px + env(safe-area-inset-bottom));
        transition: padding 0.18s ease;
      }
      .pdf-viewport.reading {
        padding: env(safe-area-inset-top) 6px calc(68px + env(safe-area-inset-bottom));
        justify-content: center;
        overflow: hidden;
      }
      .pdf-viewport.reading.zoomed {
        justify-content: flex-start;
        align-items: center;
        overflow: auto;
      }

      /* Inline Page Search & Song List */
      .inline-picker {
        width: min(900px, 100%);
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        border-radius: 24px;
        background: #fff;
        border: 1px solid var(--sky-200);
        box-shadow: var(--shadow-lg);
        overflow: hidden;
      }
      .inline-picker.hidden { display: none; }

      .picker-top {
        padding: 16px;
        background: linear-gradient(135deg, var(--sky-600), var(--sky-500));
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .picker-top h2 {
        margin: 0;
        font-size: 1.02rem;
        font-weight: 700;
      }
      .picker-top span {
        font-size: 0.78rem;
        opacity: 0.92;
        font-weight: 600;
      }
      .picker-controls {
        padding: 12px 14px;
        display: grid;
        grid-template-columns: 1fr 205px 195px;
        gap: 10px;
        background: var(--sky-50);
        border-bottom: 1px solid var(--sky-200);
      }
      .search-input, .filter-select {
        width: 100%;
        padding: 11px 14px;
        border-radius: 13px;
        border: 1.5px solid var(--sky-200);
        background: #fff;
        color: var(--ink);
        font-size: 0.92rem;
        outline: none;
      }
      .search-input:focus, .filter-select:focus {
        border-color: var(--sky-500);
        box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.16);
      }
      .picker-subbar {
        padding: 8px 16px;
        font-size: 0.76rem;
        font-weight: 700;
        color: var(--sky-700);
        background: var(--sky-100);
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
      }
      .results-list {
        flex: 1;
        overflow-y: auto;
        padding: 10px 14px 18px;
      }
      .group-lbl {
        font-size: 0.72rem;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--sky-700);
        padding: 12px 4px 5px;
      }
      .result-item {
        width: 100%;
        text-align: left;
        padding: 12px 14px;
        margin-bottom: 7px;
        border-radius: 15px;
        border: 1px solid var(--sky-200);
        background: #fff;
        color: var(--ink);
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .result-item:hover {
        background: var(--sky-50);
        border-color: var(--sky-400);
        transform: translateY(-1px);
      }
      .result-item.selected {
        background: var(--sky-100);
        border-color: var(--sky-600);
      }
      .result-title {
        font-size: 0.93rem;
        font-weight: 700;
        margin-bottom: 5px;
      }
      .result-sub {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 0.75rem;
        color: var(--muted);
      }
      .source-tag {
        background: var(--sky-100);
        color: var(--sky-700);
        border: 1px solid var(--sky-200);
        padding: 2px 8px;
        border-radius: 999px;
        font-weight: 700;
        font-size: 0.7rem;
      }
      .source-tag.alt-book {
        background: #e0f7fa;
        color: #0e7490;
        border-color: #a5f3fc;
      }

      /* PDF Spread Row & Canvases */
      .spread-row {
        display: none;
        align-items: center;
        justify-content: center;
        gap: 10px;
        max-width: 100%;
        max-height: 100%;
      }
      .spread-row.active {
        display: flex;
      }
      .pdf-canvas {
        display: none;
        background: #fff;
        border-radius: 14px;
        box-shadow: 0 16px 40px rgba(15, 23, 42, 0.14);
      }
      .pdf-viewport.reading .pdf-canvas {
        max-width: 100%;
        max-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
        border-radius: 6px;
      }
      .pdf-viewport.reading .spread-row.is-spread .pdf-canvas {
        max-width: calc(50% - 5px);
      }
      .pdf-viewport.reading.zoomed .pdf-canvas,
      .pdf-viewport.reading.zoomed .spread-row.is-spread .pdf-canvas {
        max-width: none;
        max-height: none;
      }

      /* Floating Bottom Tab Dock (always preserved, including fullscreen) */
      .floating-dock-wrap {
        position: fixed;
        bottom: calc(12px + env(safe-area-inset-bottom));
        left: 50%;
        transform: translateX(-50%);
        z-index: 30;
        max-width: calc(100vw - 20px);
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      .floating-dock {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px;
        border-radius: 999px;
        background: var(--glass);
        border: 1px solid var(--glass-border);
        backdrop-filter: blur(16px);
        box-shadow: var(--shadow-lg);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .floating-dock::-webkit-scrollbar { display: none; }

      .nav-tab {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 40px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--ink);
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .nav-tab:hover { background: var(--sky-100); }
      .nav-tab.active {
        background: linear-gradient(135deg, var(--sky-600), var(--sky-500));
        color: #fff;
      }
      .tab-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        font-size: 0.78rem;
        background: rgba(15, 23, 42, 0.12);
      }
      .nav-tab.active .tab-close { background: rgba(255, 255, 255, 0.24); }

      .add-tab-btn {
        width: 40px;
        height: 40px;
        border-radius: 999px;
        border: 1.5px dashed var(--sky-500);
        background: var(--sky-50);
        color: var(--sky-700);
        font-size: 1.25rem;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .add-tab-btn:hover {
        background: var(--sky-500);
        border-style: solid;
        color: #fff;
      }

      /* Fullscreen & Immersive Mode (keeps floating bottom tabs visible) */
      .stage-root.immersive .top-floating .song-chip,
      .stage-root.immersive .top-floating .status-dot {
        opacity: 0;
        pointer-events: none;
        transform: translateY(8px);
      }
      .stage-root.immersive .pdf-viewport.reading {
        padding: env(safe-area-inset-top) 4px calc(66px + env(safe-area-inset-bottom));
      }
      :fullscreen .pdf-viewport,
      :-webkit-full-screen .pdf-viewport {
        height: 100dvh;
      }

      @media (max-width: 820px) {
        .picker-controls { grid-template-columns: 1fr; }
        .song-chip-title, .song-chip-meta { max-width: 28vw; }
        .zoom-readout, .status-dot { display: none; }
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(v) {
    return String(v || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getSongKey(song) {
    if (!song) return "";
    return `${song.pdfSource || ""}::${song.page || ""}::${song.title || ""}`;
  }

  function getPdfBadge(pdfSource) {
    return window.PdfViewerEngine?.resolveSource
      ? window.PdfViewerEngine.resolveSource(pdfSource).badge
      : String(pdfSource || "").replace(/\.pdf$/i, "");
  }

  function getBookBadgeClass(pdfSource) {
    return String(pdfSource || "").toLowerCase().includes("songbook")
      ? "source-tag alt-book"
      : "source-tag";
  }

  function getBooks() {
    return [
      ...new Set([
        ...Object.keys(window.PDF_SOURCES || {}),
        ...songs.map((s) => s.pdfSource).filter(Boolean),
      ]),
    ];
  }

  function getSections(bookFilter = "") {
    const sourceSongs = bookFilter
      ? songs.filter((s) => s.pdfSource === bookFilter)
      : songs;
    return [...new Set(sourceSongs.map((s) => s.section).filter(Boolean))];
  }

  function populateSectionOptions(bookFilter, selectedSection) {
    const sections = getSections(bookFilter);
    const current = sections.includes(selectedSection) ? selectedSection : "";
    ui.sectionSelect.innerHTML =
      `<option value="">ALL Sections</option>` +
      sections
        .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
        .join("");
    ui.sectionSelect.value = current;
    return current;
  }

  function syncTopbarVisibility() {
    const t = tabs[activeIdx];
    const inPicker = !t?.song || t.pickerOpen;
    const isVisible = inPicker || ui.topbarOpen;
    if (ui.root) ui.root.classList.toggle("topbar-hidden", !isVisible);
    if (ui.hideBarBtn) ui.hideBarBtn.disabled = inPicker;
    if (ui.revealBarBtn) {
      ui.revealBarBtn.setAttribute("aria-expanded", String(isVisible));
      ui.revealBarBtn.title = isVisible ? "Top bar visible" : "Show top bar";
    }
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function syncFullscreenUI() {
    const isNativeFs = Boolean(getFullscreenElement());
    const isActive = isNativeFs || ui.immersive;
    if (ui.root) ui.root.classList.toggle("immersive", isActive);
    if (ui.fsBtn) {
      ui.fsBtn.textContent = isActive ? "✕" : "⛶";
      ui.fsBtn.title = isActive ? "Exit fullscreen" : "Enter fullscreen";
      ui.fsBtn.setAttribute("aria-pressed", String(isActive));
    }
  }

  async function toggleFullscreen() {
    const root = ui.root;
    const fsEl = getFullscreenElement();

    try {
      if (fsEl) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        ui.immersive = false;
      } else if (root?.requestFullscreen) {
        await root
          .requestFullscreen({ navigationUI: "hide" })
          .catch(() => root.requestFullscreen());
        ui.immersive = true;
      } else if (root?.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
        ui.immersive = true;
      } else {
        ui.immersive = !ui.immersive;
      }
    } catch (_) {
      ui.immersive = !ui.immersive;
    }

    syncFullscreenUI();
    if (tabs[activeIdx]?.song && !tabs[activeIdx].pickerOpen) {
      setTimeout(renderActiveTab, 180);
    }
  }

  function syncSpreadButton(t) {
    if (!ui.spreadBtn) return;
    const enabled = Boolean(t?.spread);
    ui.spreadBtn.textContent = enabled ? "2P" : "1P";
    ui.spreadBtn.title = enabled
      ? "Two-page spread active (click for 1-page)"
      : "Single-page view (click for 2-page spread)";
    ui.spreadBtn.setAttribute("aria-pressed", String(enabled));
    ui.spreadBtn.classList.toggle("active-toggle", enabled);
  }

  async function computeFitScale(pdfSource, pageNumber, isSpread = false) {
    const doc = await window.PdfViewerEngine.getDocument(pdfSource);
    const p1Num = Math.max(1, Math.min(Number(pageNumber) || 1, doc.numPages));
    const p1 = await doc.getPage(p1Num);
    const vp1 = p1.getViewport({ scale: 1 });

    let totalW = vp1.width;
    let maxH = vp1.height;

    if (isSpread && p1Num < doc.numPages) {
      const p2 = await doc.getPage(p1Num + 1);
      const vp2 = p2.getViewport({ scale: 1 });
      totalW += vp2.width + 10; // matches .spread-row gap
      maxH = Math.max(maxH, vp2.height);
    }

    const rect = ui.viewport.getBoundingClientRect();
    const availW = Math.max(240, rect.width - 14);
    const availH = Math.max(240, rect.height - 10);
    return Math.max(0.3, Number(Math.min(availW / totalW, availH / maxH).toFixed(3)));
  }

  function stepPage(delta) {
    const t = tabs[activeIdx];
    if (!t?.song) return;
    const step = t.spread ? 2 : 1;
    const nextPage = Math.max(1, Math.min(t.totalPages, t.page + delta * step));
    if (nextPage !== t.page) {
      t.page = nextPage;
      renderActiveTab();
    }
  }

  function buildUI() {
    injectStyles();
    document.body.innerHTML = "";

    const root = document.createElement("div");
    root.className = "stage-root";

    // Top Floating Controls
    const top = document.createElement("header");
    top.className = "top-floating";
    top.innerHTML = `
      <div class="top-group">
        <div class="song-chip">
          <div id="chip-title" class="song-chip-title">Song 1</div>
          <div id="chip-meta" class="song-chip-meta">Choose a song below</div>
        </div>
        <button id="btn-change-song" type="button" class="glass-pill accent" style="display:none;">Search / Change</button>
      </div>
      <div class="top-group">
        <button id="btn-prev" type="button" class="glass-pill icon-pill" title="Previous page" disabled>‹</button>
        <button id="btn-next" type="button" class="glass-pill icon-pill" title="Next page" disabled>›</button>
        <button id="btn-spread" type="button" class="glass-pill icon-pill" title="Toggle two-page spread" aria-pressed="false" disabled>1P</button>
        <button id="btn-zoom-out" type="button" class="glass-pill icon-pill" title="Zoom out">−</button>
        <span id="zoom-label" class="zoom-readout" title="Click to fit full page">FIT</span>
        <button id="btn-zoom-in" type="button" class="glass-pill icon-pill" title="Zoom in">+</button>
        <button id="btn-fullscreen" type="button" class="glass-pill icon-pill" title="Enter fullscreen" aria-pressed="false">⛶</button>
        <button id="btn-hide-topbar" type="button" class="glass-pill icon-pill" title="Hide top bar">▴</button>
        <span id="status-dot" class="status-dot">Loading…</span>
      </div>
    `;

    // Faded Reveal Pill (visible when top bar is off in reading mode)
    const revealBtn = document.createElement("button");
    revealBtn.id = "btn-reveal-topbar";
    revealBtn.type = "button";
    revealBtn.className = "topbar-reveal-btn";
    revealBtn.title = "Show top bar";
    revealBtn.setAttribute("aria-label", "Show top bar");
    revealBtn.setAttribute("aria-expanded", "false");
    revealBtn.textContent = "☰";

    // Main Viewport (Inline Songbook List + Full-Screen PDF Spread)
    const viewport = document.createElement("main");
    viewport.className = "pdf-viewport";

    const books = getBooks();
    const picker = document.createElement("section");
    picker.className = "inline-picker";
    picker.innerHTML = `
      <div class="picker-top">
        <h2 id="picker-heading">Song 1 — Mixed Songbook</h2>
        <span>Auto-loaded PDFs</span>
      </div>
      <div class="picker-controls">
        <input id="inline-search" type="search" class="search-input" placeholder="Search song title, composer, page, or PDF…" />
        <select id="inline-book" class="filter-select" aria-label="Songbook">
          <option value="">ALL Songbooks</option>
          ${books
            .map(
              (b) =>
                `<option value="${escapeHtml(b)}">${escapeHtml(getPdfBadge(b))}</option>`
            )
            .join("")}
        </select>
        <select id="inline-section" class="filter-select" aria-label="Liturgical Section">
          <option value="">ALL Sections</option>
        </select>
      </div>
      <div class="picker-subbar">
        <span id="results-meta">0 songs</span>
        <span>Tap any song to open full-screen</span>
      </div>
      <div id="results-list" class="results-list"></div>
    `;

    const spreadRow = document.createElement("div");
    spreadRow.className = "spread-row";

    const canvas = document.createElement("canvas");
    canvas.className = "pdf-canvas";

    const canvas2 = document.createElement("canvas");
    canvas2.className = "pdf-canvas";

    spreadRow.append(canvas, canvas2);
    viewport.append(picker, spreadRow);

    // Floating Bottom Dock
    const dockWrap = document.createElement("div");
    dockWrap.className = "floating-dock-wrap";
    const dock = document.createElement("nav");
    dock.className = "floating-dock";
    dockWrap.appendChild(dock);

    root.append(top, revealBtn, viewport, dockWrap);
    document.body.appendChild(root);

    ui.root = root;
    ui.title = top.querySelector("#chip-title");
    ui.meta = top.querySelector("#chip-meta");
    ui.changeBtn = top.querySelector("#btn-change-song");
    ui.prevBtn = top.querySelector("#btn-prev");
    ui.nextBtn = top.querySelector("#btn-next");
    ui.spreadBtn = top.querySelector("#btn-spread");
    ui.zoomOutBtn = top.querySelector("#btn-zoom-out");
    ui.zoomInBtn = top.querySelector("#btn-zoom-in");
    ui.zoomLabel = top.querySelector("#zoom-label");
    ui.fsBtn = top.querySelector("#btn-fullscreen");
    ui.hideBarBtn = top.querySelector("#btn-hide-topbar");
    ui.revealBarBtn = revealBtn;
    ui.status = top.querySelector("#status-dot");
    ui.viewport = viewport;
    ui.pickerPanel = picker;
    ui.pickerHeading = picker.querySelector("#picker-heading");
    ui.searchInput = picker.querySelector("#inline-search");
    ui.bookSelect = picker.querySelector("#inline-book");
    ui.sectionSelect = picker.querySelector("#inline-section");
    ui.resultsMeta = picker.querySelector("#results-meta");
    ui.resultsList = picker.querySelector("#results-list");
    ui.spreadRow = spreadRow;
    ui.canvas = canvas;
    ui.canvas2 = canvas2;
    ui.dock = dock;

    ui.hideBarBtn.addEventListener("click", () => {
      ui.topbarOpen = false;
      syncTopbarVisibility();
    });

    ui.revealBarBtn.addEventListener("click", () => {
      ui.topbarOpen = true;
      syncTopbarVisibility();
    });

    ui.changeBtn.addEventListener("click", () => {
      const t = tabs[activeIdx];
      t.pickerOpen = true;
      syncPickerControls();
      renderActiveTab();
    });

    ui.searchInput.addEventListener("input", () => {
      tabs[activeIdx].query = ui.searchInput.value;
      renderSearchResults();
    });

    ui.bookSelect.addEventListener("change", () => {
      const t = tabs[activeIdx];
      t.book = ui.bookSelect.value;
      t.section = populateSectionOptions(t.book, t.section);
      renderSearchResults();
    });

    ui.sectionSelect.addEventListener("change", () => {
      tabs[activeIdx].section = ui.sectionSelect.value;
      renderSearchResults();
    });

    ui.prevBtn.addEventListener("click", () => stepPage(-1));
    ui.nextBtn.addEventListener("click", () => stepPage(1));

    ui.spreadBtn.addEventListener("click", () => {
      const t = tabs[activeIdx];
      if (!t?.song) return;
      t.spread = !t.spread;
      t.fitMode = "fit";
      syncSpreadButton(t);
      renderActiveTab();
    });

    ui.zoomOutBtn.addEventListener("click", () => {
      const t = tabs[activeIdx];
      if (!t?.song) return;
      t.fitMode = "manual";
      t.scale = Math.max(0.4, Number((t.scale - 0.15).toFixed(2)));
      renderActiveTab();
    });
    ui.zoomInBtn.addEventListener("click", () => {
      const t = tabs[activeIdx];
      if (!t?.song) return;
      t.fitMode = "manual";
      t.scale = Math.min(2.6, Number((t.scale + 0.15).toFixed(2)));
      renderActiveTab();
    });
    ui.zoomLabel.addEventListener("click", () => {
      const t = tabs[activeIdx];
      if (!t?.song) return;
      t.fitMode = "fit";
      renderActiveTab();
    });
    ui.fsBtn.addEventListener("click", toggleFullscreen);

    // Double-tap spread to reset back to full-page uncropped fit
    let lastTap = 0;
    spreadRow.addEventListener(
      "touchend",
      () => {
        const now = Date.now();
        if (now - lastTap < 300) {
          const t = tabs[activeIdx];
          if (t?.song && t.fitMode !== "fit") {
            t.fitMode = "fit";
            renderActiveTab();
          }
        }
        lastTap = now;
      },
      { passive: true }
    );
    spreadRow.addEventListener("dblclick", () => {
      const t = tabs[activeIdx];
      if (t?.song && t.fitMode !== "fit") {
        t.fitMode = "fit";
        renderActiveTab();
      }
    });

    // Horizontal swipe-to-flip (step-by-2 in spread mode, ignores pinch zoom & vertical scroll)
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipeStartCount = 0;
    let swipeCanceled = false;

    viewport.addEventListener(
      "touchstart",
      (e) => {
        const t = tabs[activeIdx];
        if (!t?.song || t.pickerOpen) return;
        swipeStartCount = Math.max(swipeStartCount, e.touches.length);
        if (e.touches.length !== 1) {
          swipeCanceled = true;
          return;
        }
        swipeCanceled = false;
        swipeStartX = e.touches[0].clientX;
        swipeStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    viewport.addEventListener(
      "touchmove",
      (e) => {
        if (swipeCanceled || e.touches.length !== 1) {
          swipeCanceled = true;
          return;
        }
        if (Math.abs(e.touches[0].clientY - swipeStartY) > 45) swipeCanceled = true;
      },
      { passive: true }
    );

    viewport.addEventListener(
      "touchend",
      (e) => {
        const wasMulti = swipeStartCount > 1;
        if (e.touches.length === 0) swipeStartCount = 0;
        const t = tabs[activeIdx];
        const touch = e.changedTouches[0];
        if (!t?.song || t.pickerOpen || swipeCanceled || wasMulti || !touch) return;
        if (e.target.closest("button, .floating-dock-wrap, .top-floating, .topbar-reveal-btn")) return;

        const dx = touch.clientX - swipeStartX;
        const dy = Math.abs(touch.clientY - swipeStartY);
        if (Math.abs(dx) < 65 || Math.abs(dx) < dy * 1.6) return;

        if (dx < 0) stepPage(1);
        else stepPage(-1);
      },
      { passive: true }
    );

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (ui.immersive && !getFullscreenElement()) {
          ui.immersive = false;
          syncFullscreenUI();
          return;
        }
        const t = tabs[activeIdx];
        if (t?.song && !t.pickerOpen && ui.topbarOpen) {
          ui.topbarOpen = false;
          syncTopbarVisibility();
          return;
        }
      }
      const t = tabs[activeIdx];
      if (!t?.song || t.pickerOpen || e.target === ui.searchInput) return;
      if (e.key === "ArrowLeft") stepPage(-1);
      else if (e.key === "ArrowRight") stepPage(1);
    });

    window.addEventListener("orientationchange", () => {
      const t = tabs[activeIdx];
      if (t?.song && !t.pickerOpen) setTimeout(renderActiveTab, 250);
    });
    window.addEventListener("resize", () => {
      const t = tabs[activeIdx];
      if (t?.song && !t.pickerOpen && t.fitMode === "fit") {
        clearTimeout(window.__songbookFitTimer);
        window.__songbookFitTimer = setTimeout(renderActiveTab, 140);
      }
    });

    document.addEventListener("fullscreenchange", syncFullscreenUI);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUI);
  }

  function syncPickerControls() {
    const t = tabs[activeIdx];
    const bookLabel = t.book ? getPdfBadge(t.book) : "ALL Songbooks";
    ui.pickerHeading.textContent = `${t.label} — ${bookLabel}`;
    ui.searchInput.value = t.query;
    ui.bookSelect.value = t.book;
    t.section = populateSectionOptions(t.book, t.section);
    renderSearchResults();
  }

  function renderSearchResults() {
    const t = tabs[activeIdx];
    const q = t.query.trim().toLowerCase();
    const book = t.book;
    const sec = t.section;

    const filtered = songs.filter((s) => {
      const okBook = !book || s.pdfSource === book;
      const okSec = !sec || s.section === sec;
      const badge = getPdfBadge(s.pdfSource).toLowerCase();
      const okQ =
        !q ||
        s.title.toLowerCase().includes(q) ||
        (s.composer || "").toLowerCase().includes(q) ||
        (s.section || "").toLowerCase().includes(q) ||
        badge.includes(q) ||
        String(s.page).includes(q);
      return okBook && okSec && okQ;
    });

    const groups = new Map();
    for (const s of filtered) {
      const key = s.section || "Other";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }

    const activeBookLabel = book ? getPdfBadge(book) : "ALL Songbooks";
    ui.resultsMeta.textContent = `${filtered.length} song${filtered.length === 1 ? "" : "s"} · ${activeBookLabel}`;
    ui.resultsList.innerHTML = "";
    const activeKey = getSongKey(t.song);

    if (!filtered.length) {
      ui.resultsList.innerHTML = `<div style="text-align:center;color:var(--muted);padding:28px;">No matching songs.</div>`;
      return;
    }

    for (const [group, items] of groups.entries()) {
      const lbl = document.createElement("div");
      lbl.className = "group-lbl";
      lbl.textContent = `${group} (${items.length})`;
      ui.resultsList.appendChild(lbl);

      for (const song of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "result-item" + (getSongKey(song) === activeKey ? " selected" : "");
        btn.innerHTML = `
          <div class="result-title">${escapeHtml(song.title)}</div>
          <div class="result-sub">
            <span class="${getBookBadgeClass(song.pdfSource)}">${escapeHtml(getPdfBadge(song.pdfSource))}</span>
            <span>Page ${song.page}</span>
            ${song.composer ? `<span>· ${escapeHtml(song.composer)}</span>` : ""}
          </div>
        `;
        btn.addEventListener("click", () => {
          t.song = song;
          t.page = Number(song.page) || 1;
          t.fitMode = "fit";
          t.pickerOpen = false;
          ui.topbarOpen = false;
          renderDock();
          renderActiveTab();
        });
        ui.resultsList.appendChild(btn);
      }
    }
  }

  function renderDock() {
    ui.dock.innerHTML = "";
    const hasSelectedSong = Boolean(tabs[0]?.song);

    tabs.forEach((t, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-tab" + (idx === activeIdx ? " active" : "");
      btn.innerHTML = `<span>${escapeHtml(t.song ? t.song.title : t.label)}</span>`;

      if (tabs.length > 1) {
        const close = document.createElement("span");
        close.className = "tab-close";
        close.title = "Close tab";
        close.textContent = "×";
        close.addEventListener("click", (e) => {
          e.stopPropagation();
          tabs.splice(idx, 1);
          if (activeIdx >= tabs.length) activeIdx = tabs.length - 1;
          syncPickerControls();
          renderDock();
          renderActiveTab();
        });
        btn.appendChild(close);
      }

      btn.addEventListener("click", () => {
        activeIdx = idx;
        syncPickerControls();
        renderDock();
        renderActiveTab();
      });

      ui.dock.appendChild(btn);
    });

    if (hasSelectedSong) {
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "add-tab-btn";
      addBtn.title = "Add another song tab";
      addBtn.textContent = "+";
      addBtn.addEventListener("click", () => {
        tabCounter++;
        tabs.push(createTabState(tabCounter));
        activeIdx = tabs.length - 1;
        syncPickerControls();
        renderDock();
        renderActiveTab();
        ui.searchInput.focus();
      });
      ui.dock.appendChild(addBtn);
    }
  }

  async function renderActiveTab() {
    const t = tabs[activeIdx];
    if (!t) return;

    const seq = ++renderSeq;

    if (!t.song || t.pickerOpen) {
      if (window.PdfViewerEngine?.cancelRender) {
        await window.PdfViewerEngine.cancelRender(ui.canvas);
        await window.PdfViewerEngine.cancelRender(ui.canvas2);
      }
      ui.viewport.classList.remove("reading", "zoomed");
      ui.zoomLabel.textContent = "FIT";
      ui.spreadRow.classList.remove("active", "is-spread");
      ui.canvas.style.display = "none";
      ui.canvas2.style.display = "none";
      ui.pickerPanel.classList.remove("hidden");
      ui.changeBtn.style.display = "none";
      ui.prevBtn.disabled = true;
      ui.nextBtn.disabled = true;
      ui.spreadBtn.disabled = true;
      syncSpreadButton(t);
      ui.title.textContent = t.song ? t.song.title : t.label;
      ui.meta.textContent = "Select a song from the list";
      syncTopbarVisibility();
      syncPickerControls();
      return;
    }

    ui.pickerPanel.classList.add("hidden");
    ui.viewport.classList.add("reading");
    ui.viewport.classList.toggle("zoomed", t.fitMode === "manual");
    ui.spreadRow.classList.add("active");
    ui.changeBtn.style.display = "inline-flex";
    ui.spreadBtn.disabled = false;
    syncSpreadButton(t);
    syncTopbarVisibility();
    ui.status.textContent = "Rendering…";

    try {
      const targetScale =
        t.fitMode === "fit"
          ? await computeFitScale(t.song.pdfSource, t.page, t.spread)
          : t.scale;

      if (seq !== renderSeq) return;

      const info1 = await window.PdfViewerEngine.renderPage(
        t.song.pdfSource,
        t.page,
        ui.canvas,
        targetScale
      );

      if (seq !== renderSeq) return;

      t.scale = targetScale;
      t.page = info1.page;
      t.totalPages = info1.numPages;
      ui.canvas.style.display = "block";

      const showSecond = t.spread && t.page < t.totalPages;
      if (showSecond) {
        ui.spreadRow.classList.add("is-spread");
        ui.canvas2.style.display = "block";
        await window.PdfViewerEngine.renderPage(
          t.song.pdfSource,
          t.page + 1,
          ui.canvas2,
          targetScale
        );
        if (seq !== renderSeq) return;
        ui.meta.textContent = `${getPdfBadge(t.song.pdfSource)} · ${t.song.section} · p. ${t.page}–${t.page + 1}/${t.totalPages}`;
      } else {
        ui.spreadRow.classList.remove("is-spread");
        ui.canvas2.style.display = "none";
        if (window.PdfViewerEngine?.cancelRender) {
          await window.PdfViewerEngine.cancelRender(ui.canvas2);
        }
        ui.meta.textContent = `${getPdfBadge(t.song.pdfSource)} · ${t.song.section} · p. ${t.page}/${t.totalPages}`;
      }

      ui.zoomLabel.textContent =
        t.fitMode === "fit" ? "FIT" : `${Math.round(t.scale * 100)}%`;
      ui.title.textContent = t.song.title;
      ui.prevBtn.disabled = t.page <= 1;
      ui.nextBtn.disabled = t.page >= t.totalPages;
      ui.status.textContent = "Ready";
    } catch (err) {
      if (err?.name === "RenderingCancelledException" || seq !== renderSeq) return;
      ui.status.textContent = "Error";
      t.pickerOpen = true;
      renderActiveTab();
      ui.resultsMeta.textContent = `Could not load ${t.song.pdfSource}: ${err.message}`;
    }
  }

  buildUI();
  renderDock();
  renderActiveTab();

  window.PdfViewerEngine.preloadAll().then((results) => {
    const failed = results.filter((r) => r.status === "rejected").length;
    ui.status.textContent = failed ? `${failed} PDF issue` : "Ready";
  });
})();