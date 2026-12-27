window.PDF_SOURCES = {
  "Filipino Music Sheet.pdf": {
    url: "./Filipino Music Sheet.pdf",
    badge: "Filipino Music Sheet",
  },
  // Add future PDFs right here:
  // "Latin Mass Book.pdf": {
  //   url: "./Latin Mass Book.pdf",
  //   badge: "Latin Mass",
  // },
};

window.PdfViewerEngine = (() => {
  const PDFJS_CDN_BASE = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168";
  const docCache = new Map();
  const loadingDocs = new Map();
  const renderTasks = new WeakMap();

  let pdfjsPromise = null;

  async function ensurePdfJs() {
    if (window.pdfjsLib) return window.pdfjsLib;
    if (!pdfjsPromise) {
      pdfjsPromise = import(`${PDFJS_CDN_BASE}/pdf.min.mjs`)
        .then((lib) => {
          lib.GlobalWorkerOptions.workerSrc = `${PDFJS_CDN_BASE}/pdf.worker.min.mjs`;
          window.pdfjsLib = lib;
          return lib;
        })
        .catch((err) => {
          pdfjsPromise = null;
          throw err;
        });
    }
    return pdfjsPromise;
  }

  function resolveSource(pdfSource) {
    const raw = String(pdfSource || "").trim();
    const entry = window.PDF_SOURCES?.[raw];
    const cleanBadge = raw.replace(/\.pdf$/i, "") || "PDF";

    if (entry) {
      return {
        name: raw,
        url: entry.url || `./${encodeURIComponent(raw)}`,
        badge: entry.badge || cleanBadge,
      };
    }

    return {
      name: raw,
      url: `./${encodeURIComponent(raw)}`,
      badge: cleanBadge,
    };
  }

  async function getDocument(pdfSource) {
    const key = String(pdfSource || "").trim();
    if (!key) throw new Error("Missing pdfSource.");
    if (docCache.has(key)) return docCache.get(key);
    if (loadingDocs.has(key)) return loadingDocs.get(key);

    const promise = (async () => {
      const pdfjsLib = await ensurePdfJs();
      const { url } = resolveSource(key);
      const task = pdfjsLib.getDocument(url);
      const doc = await task.promise;
      docCache.set(key, doc);
      return doc;
    })().finally(() => {
      loadingDocs.delete(key);
    });

    loadingDocs.set(key, promise);
    return promise;
  }

  async function preloadAll() {
    const names = new Set([
      ...Object.keys(window.PDF_SOURCES || {}),
      ...(window.SONGS_DATA || []).map((s) => s?.pdfSource).filter(Boolean),
    ]);
    if (!names.size) return [];

    await ensurePdfJs();
    return Promise.allSettled([...names].map((name) => getDocument(name)));
  }

  async function cancelRender(canvas) {
    const prevTask = renderTasks.get(canvas);
    if (!prevTask) return;
    renderTasks.delete(canvas);
    try {
      prevTask.cancel();
      await prevTask.promise;
    } catch (_) {
      // Expected when cancelling an in-flight render
    }
  }

  async function renderPage(pdfSource, pageNumber, canvas, scale = 1.2) {
    if (!canvas) throw new Error("Target canvas is missing.");

    await cancelRender(canvas);

    const doc = await getDocument(pdfSource);
    const requested = Number(pageNumber) || 1;
    const clampedPage = Math.max(1, Math.min(requested, doc.numPages));
    const page = await doc.getPage(clampedPage);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale });
    const ctx = canvas.getContext("2d");

    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const transform = dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null;
    const task = page.render({ canvasContext: ctx, viewport, transform });
    renderTasks.set(canvas, task);

    try {
      await task.promise;
    } finally {
      if (renderTasks.get(canvas) === task) {
        renderTasks.delete(canvas);
      }
    }

    return { page: clampedPage, numPages: doc.numPages };
  }

  function clearCache() {
    docCache.clear();
    loadingDocs.clear();
  }

  return {
    ensurePdfJs,
    resolveSource,
    getDocument,
    preloadAll,
    renderPage,
    cancelRender,
    clearCache,
  };
})();