(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.ZadWidgets = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const VALID_TARGETS = new Set(['daily', 'duas', 'prayer']);

  function normalizeWidgetTarget(raw) {
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().toLowerCase();
    return VALID_TARGETS.has(cleaned) ? cleaned : '';
  }

  function readUrlWidgetTarget(search) {
    if (typeof search !== 'string' || !search) return '';
    try {
      const q = search.startsWith('?') ? search : `?${search}`;
      const params = new URLSearchParams(q);
      return normalizeWidgetTarget(params.get('widget') || '');
    } catch {
      return '';
    }
  }

  const VALID_WIDGET_THEMES = new Set(['app', 'system', 'light', 'dark']);

  function normalizeWidgetTheme(raw) {
    if (typeof raw !== 'string') return 'app';
    const cleaned = raw.trim().toLowerCase();
    return VALID_WIDGET_THEMES.has(cleaned) ? cleaned : 'app';
  }

  function normalizeAppTheme(raw) {
    if (typeof raw !== 'string') return 'dark';
    return raw.trim().toLowerCase() === 'light' ? 'light' : 'dark';
  }

  function toNonNegInt(value, fallback = 0) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.floor(n);
  }

  function buildWidgetSyncPayload({ loc, pmKey, dayKey, progress, appTheme, widgetTheme } = {}) {
    const hasLoc =
      Array.isArray(loc) &&
      loc.length >= 2 &&
      Number.isFinite(Number(loc[0])) &&
      Number.isFinite(Number(loc[1]));

    const p = progress && typeof progress === 'object' ? progress : {};
    const m = Array.isArray(p.morning) ? p.morning : [0, 22];
    const e = Array.isArray(p.evening) ? p.evening : [0, 22];
    const s = Array.isArray(p.sleep) ? p.sleep : [0, 8];
    const w = Array.isArray(p.wake) ? p.wake : [0, 2];

    return {
      hasLoc,
      lat: hasLoc ? Number(loc[0]) : 0,
      lng: hasLoc ? Number(loc[1]) : 0,
      pmKey: typeof pmKey === 'string' && pmKey.trim() ? pmKey.trim() : 'mwl',
      dayKey: typeof dayKey === 'string' ? dayKey.trim() : '',
      appTheme: normalizeAppTheme(appTheme),
      widgetTheme: normalizeWidgetTheme(widgetTheme),
      morningDone: toNonNegInt(m[0], 0),
      morningTotal: toNonNegInt(m[1], 22),
      eveningDone: toNonNegInt(e[0], 0),
      eveningTotal: toNonNegInt(e[1], 22),
      sleepDone: toNonNegInt(s[0], 0),
      sleepTotal: toNonNegInt(s[1], 8),
      wakeDone: toNonNegInt(w[0], 0),
      wakeTotal: toNonNegInt(w[1], 2),
    };
  }

  return {
    VALID_TARGETS: ['daily', 'duas', 'prayer'],
    VALID_WIDGET_THEMES: ['app', 'system', 'light', 'dark'],
    normalizeWidgetTarget,
    normalizeWidgetTheme,
    normalizeAppTheme,
    readUrlWidgetTarget,
    buildWidgetSyncPayload,
  };
});
