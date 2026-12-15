(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.ZadLayout = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const LAYOUT_STORAGE_KEY = 'hassana_layout_v1';
  const LAYOUT_VERSION = 1;

  const DEFAULT_HOME_ORDER = Object.freeze([
    'pair',
    'feat',
    'stats',
    'log',
    'search',
    'daily',
    'lib',
    'pt',
  ]);

  const DEFAULT_PAIR_ORDER = Object.freeze(['ded', 'fa']);

  const DEFAULT_LIB_ORDER = Object.freeze(['adhkar', 'duas', 'khetma']);

  const HOME_SECTION_META = Object.freeze({
    pair: Object.freeze({
      title: 'صدقة جارية وفاستبقوا الخيرات',
      desc: 'البطاقتان المربعتان المتجاورتان',
    }),
    feat: Object.freeze({
      title: 'أذكاري اليوم',
      desc: 'بطاقة الورد الحالي ومؤشر الإنجاز',
    }),
    stats: Object.freeze({
      title: 'ملخص إنجاز اليوم',
      desc: 'حلقات الصباح والمساء والنوم',
    }),
    log: Object.freeze({
      title: 'آخر ١٤ يومًا',
      desc: 'سجل الأيام والالتزام اليومي',
    }),
    search: Object.freeze({
      title: 'البحث السريع',
      desc: 'البحث في جميع الأدعية والأذكار',
    }),
    daily: Object.freeze({
      title: 'دعاء اليوم',
      desc: 'بطاقة الدعاء اليومي والمشاركة',
    }),
    lib: Object.freeze({
      title: 'المكتبة',
      desc: 'بطاقات الأذكار والأدعية والختمة',
    }),
    pt: Object.freeze({
      title: 'مواقيت الصلاة',
      desc: 'المواقيت حسب مدينتك',
    }),
  });

  const PAIR_META = Object.freeze({
    ded: 'صدقة جارية',
    fa: 'فاستبقوا الخيرات',
  });

  const LIB_META = Object.freeze({
    adhkar: Object.freeze({ title: 'الأذكار', desc: 'أذكار اليوم والأحوال والأقسام الخاصة' }),
    duas: Object.freeze({ title: 'الأدعية', desc: 'الأدعية المأثورة والأدعية الخاصة' }),
    khetma: Object.freeze({ title: 'ختمة القرآن', desc: 'تتبّع ورد قراءتك بالآيات' }),
  });

  function isPlainObject(val) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
    const proto = Object.getPrototypeOf(val);
    return proto === Object.prototype || proto === null;
  }

  function uniqueStrings(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (typeof item !== 'string') continue;
      const clean = item.trim();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
    }
    return out;
  }

  function normalizeOrderList(rawList, allowedIds) {
    const allowed = uniqueStrings(allowedIds);
    const allowedSet = new Set(allowed);
    const seen = new Set();
    const out = [];

    if (Array.isArray(rawList)) {
      for (const item of rawList) {
        if (typeof item !== 'string') continue;
        const clean = item.trim();
        if (!clean || !allowedSet.has(clean) || seen.has(clean)) continue;
        seen.add(clean);
        out.push(clean);
      }
    }

    for (const id of allowed) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }

    return out;
  }

  function normalizeLayout(raw, options = {}) {
    const src = isPlainObject(raw) ? raw : {};
    const adhkarIds = Array.isArray(options.adhkarIds) ? uniqueStrings(options.adhkarIds) : null;
    const duasIds = Array.isArray(options.duasIds) ? uniqueStrings(options.duasIds) : null;

    return {
      version: LAYOUT_VERSION,
      home: normalizeOrderList(src.home, DEFAULT_HOME_ORDER),
      pair: normalizeOrderList(src.pair, DEFAULT_PAIR_ORDER),
      lib: normalizeOrderList(src.lib, DEFAULT_LIB_ORDER),
      adhkar: adhkarIds ? normalizeOrderList(src.adhkar, adhkarIds) : uniqueStrings(src.adhkar),
      duas: duasIds ? normalizeOrderList(src.duas, duasIds) : uniqueStrings(src.duas),
    };
  }

  function moveItem(list, index, delta) {
    const arr = Array.isArray(list) ? list.slice() : [];
    if (!Number.isInteger(index) || index < 0 || index >= arr.length) return arr;
    const step = delta < 0 ? -1 : delta > 0 ? 1 : 0;
    if (!step) return arr;
    const target = index + step;
    if (target < 0 || target >= arr.length) return arr;
    const tmp = arr[index];
    arr[index] = arr[target];
    arr[target] = tmp;
    return arr;
  }

  function moveItemToIndex(list, fromIndex, toIndex) {
    const arr = Array.isArray(list) ? list.slice() : [];
    if (
      !Number.isInteger(fromIndex) ||
      !Number.isInteger(toIndex) ||
      fromIndex < 0 ||
      fromIndex >= arr.length ||
      toIndex < 0 ||
      toIndex >= arr.length ||
      fromIndex === toIndex
    ) {
      return arr;
    }
    const [picked] = arr.splice(fromIndex, 1);
    arr.splice(toIndex, 0, picked);
    return arr;
  }

  function swapPairOrder(pair) {
    const norm = normalizeOrderList(pair, DEFAULT_PAIR_ORDER);
    return [norm[1], norm[0]];
  }

  function resetScope(layout, scope, options = {}) {
    const current = normalizeLayout(layout, options);
    if (scope === 'home') {
      current.home = DEFAULT_HOME_ORDER.slice();
      current.pair = DEFAULT_PAIR_ORDER.slice();
      return current;
    }
    if (scope === 'pair') {
      current.pair = DEFAULT_PAIR_ORDER.slice();
      return current;
    }
    if (scope === 'lib') {
      current.lib = DEFAULT_LIB_ORDER.slice();
      return current;
    }
    if (scope === 'adhkar') {
      current.adhkar = Array.isArray(options.adhkarIds) ? uniqueStrings(options.adhkarIds) : [];
      return current;
    }
    if (scope === 'duas') {
      current.duas = Array.isArray(options.duasIds) ? uniqueStrings(options.duasIds) : [];
      return current;
    }
    return normalizeLayout({}, options);
  }

  function isValidStoredLayout(val) {
    if (!isPlainObject(val)) return false;
    if (val.version !== undefined && val.version !== LAYOUT_VERSION) return false;
    const checkArr = (v, max = 120) =>
      v === undefined || (Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'string' && x.length <= 80));
    return (
      checkArr(val.home, 20) &&
      checkArr(val.pair, 4) &&
      checkArr(val.lib, 10) &&
      checkArr(val.adhkar, 200) &&
      checkArr(val.duas, 200)
    );
  }

  function loadLayout(storage, options = {}) {
    let parsed = null;
    try {
      const raw = storage && typeof storage.getItem === 'function' ? storage.getItem(LAYOUT_STORAGE_KEY) : null;
      if (raw) parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    return normalizeLayout(parsed, options);
  }

  function saveLayout(storage, layout, options = {}) {
    const normalized = normalizeLayout(layout, options);
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // Storage failures handled at caller level if needed
      }
    }
    return normalized;
  }

  return {
    LAYOUT_STORAGE_KEY,
    LAYOUT_VERSION,
    DEFAULT_HOME_ORDER,
    DEFAULT_PAIR_ORDER,
    DEFAULT_LIB_ORDER,
    HOME_SECTION_META,
    PAIR_META,
    LIB_META,
    normalizeOrderList,
    normalizeLayout,
    moveItem,
    moveItemToIndex,
    swapPairOrder,
    resetScope,
    isValidStoredLayout,
    loadLayout,
    saveLayout,
  };
});
