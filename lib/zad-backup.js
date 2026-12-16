(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.ZadBackup = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const BACKUP_APP = 'hassana';
  const BACKUP_VERSION = 1;
  const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
  const ZAD_CHATS_PREFIX = 'zad_chats_v1:';

  const LS_BACKUP_KEYS = Object.freeze([
    'cnt',
    'csPrefs',
    'day',
    'fav',
    'gm',
    'hjo',
    'kh2',
    'loc',
    'locInfo',
    'locT',
    'log',
    'pm',
    'pa',
    'tas',
    'tasPrev',
    'theme',
    'widgetTheme',
    'hero_seen',
    'hero_compact',
    'zad_fab_hidden',
    'zad_pos',
  ]);

  const MODULE_BACKUP_KEYS = Object.freeze([
    'hassana_dedication_v1',
    'hassana_custom_duas_v1',
    'hassana_layout_v1',
    'hasana_notif_v1',
    'zad_msgs',
  ]);

  const STATIC_WHITELIST = new Set([...LS_BACKUP_KEYS, ...MODULE_BACKUP_KEYS]);

  function isPlainObject(val) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
    const proto = Object.getPrototypeOf(val);
    return proto === Object.prototype || proto === null;
  }

  function isFiniteInt(val, min = -Infinity, max = Infinity) {
    return typeof val === 'number' && Number.isFinite(val) && Math.floor(val) === val && val >= min && val <= max;
  }

  function isStringArray(val, maxItems = 5000) {
    return Array.isArray(val) && val.length <= maxItems && val.every((x) => typeof x === 'string');
  }

  function isWhitelistedKey(key) {
    if (typeof key !== 'string') return false;
    if (key === 'zad_uid' || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return false;
    }
    if (STATIC_WHITELIST.has(key)) return true;
    return /^zad_chats_v1:[A-Za-z0-9_-]{1,80}$/.test(key);
  }

  function getUtf8ByteLength(str) {
    if (typeof str !== 'string') return 0;
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.byteLength(str, 'utf8');
    }
    return str.length * 3;
  }

  function cloneJsonSafe(val) {
    return JSON.parse(JSON.stringify(val));
  }

  function validateValueForKey(key, val) {
    if (key.startsWith(ZAD_CHATS_PREFIX)) {
      if (!isPlainObject(val)) return false;
      if (val.activeId !== undefined && val.activeId !== null && typeof val.activeId !== 'string') return false;
      if (!Array.isArray(val.conversations)) return false;
      return val.conversations.every((c) => isPlainObject(c) && typeof c.id === 'string' && Array.isArray(c.messages));
    }

    switch (key) {
      case 'cnt':
        return (
          isPlainObject(val) &&
          Object.keys(val).every((k) => k !== '__proto__' && isFiniteInt(val[k], 0, 1000000))
        );
      case 'csPrefs':
        return (
          isPlainObject(val) &&
          (val.theme === undefined || typeof val.theme === 'string') &&
          (val.format === undefined || typeof val.format === 'string') &&
          (val.size === undefined || typeof val.size === 'string')
        );
      case 'day':
        return typeof val === 'string' && val.length <= 40;
      case 'fav':
        return isStringArray(val, 2000);
      case 'gm':
        return (
          isPlainObject(val) &&
          (val.d === undefined || isPlainObject(val.d)) &&
          (val.a === undefined || isPlainObject(val.a)) &&
          (val.kf === undefined || isStringArray(val.kf, 2000))
        );
      case 'hjo':
        return isFiniteInt(val, -2, 2);
      case 'kh2':
        return val === null || isPlainObject(val);
      case 'loc':
        return (
          val === null ||
          (Array.isArray(val) &&
            val.length === 2 &&
            typeof val[0] === 'number' &&
            Number.isFinite(val[0]) &&
            val[0] >= -90 &&
            val[0] <= 90 &&
            typeof val[1] === 'number' &&
            Number.isFinite(val[1]) &&
            val[1] >= -180 &&
            val[1] <= 180)
        );
      case 'locInfo':
        return (
          val === null ||
          (isPlainObject(val) &&
            typeof val.key === 'string' &&
            val.key.length <= 48 &&
            typeof val.label === 'string' &&
            val.label.length <= 120)
        );
      case 'locT':
        return typeof val === 'number' && Number.isFinite(val) && val >= 0;
      case 'log':
        return (
          isPlainObject(val) &&
          Object.keys(val).every((dKey) => /^\d{4}-\d{2}-\d{2}$/.test(dKey) && isPlainObject(val[dKey]))
        );
      case 'pm':
        return typeof val === 'string' && val.length <= 32;
      case 'pa':
        return val === 'shafi' || val === 'hanafi';
      case 'tas':
      case 'tasPrev':
        return isFiniteInt(val, 0, 100000000);
      case 'theme':
        return val === 'light' || val === 'dark' || val === '';
      case 'widgetTheme':
        return val === 'app' || val === 'system' || val === 'light' || val === 'dark';
      case 'hero_seen':
      case 'hero_compact':
      case 'zad_fab_hidden':
        return typeof val === 'boolean' || val === 0 || val === 1;
      case 'zad_pos':
        return (
          val === null ||
          (isPlainObject(val) &&
            typeof val.x === 'number' &&
            Number.isFinite(val.x) &&
            typeof val.y === 'number' &&
            Number.isFinite(val.y))
        );
      case 'hassana_dedication_v1':
        return (
          isPlainObject(val) &&
          (val.enabled === undefined || typeof val.enabled === 'boolean') &&
          (val.preset === undefined || typeof val.preset === 'string') &&
          (val.name === undefined || typeof val.name === 'string') &&
          (val.note === undefined || typeof val.note === 'string')
        );
      case 'hassana_custom_duas_v1':
        return (
          isPlainObject(val) &&
          (val.categories === undefined || Array.isArray(val.categories)) &&
          (val.duas === undefined || Array.isArray(val.duas))
        );
      case 'hassana_layout_v1': {
        if (!isPlainObject(val)) return false;
        if (val.version !== undefined && val.version !== 1) return false;
        const okArr = (a, max = 200) =>
          a === undefined ||
          (Array.isArray(a) && a.length <= max && a.every((x) => typeof x === 'string' && x.length <= 80));
        return (
          okArr(val.home, 20) &&
          okArr(val.pair, 4) &&
          okArr(val.lib, 10) &&
          okArr(val.adhkar, 200) &&
          okArr(val.duas, 200)
        );
      }
      case 'hasana_notif_v1':
        return isPlainObject(val);
      case 'zad_msgs':
        return Array.isArray(val) && val.every((m) => isPlainObject(m));
      default:
        return false;
    }
  }

  function listStorageKeys(storage) {
    if (!storage) return [];
    const keys = [];
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k) keys.push(k);
      }
      return keys;
    }
    return Object.keys(storage);
  }

  function exportBackup(storage, options = {}) {
    const now = Number.isFinite(options.now) ? options.now : Date.now();
    const data = {};
    const keysToCheck = new Set([...LS_BACKUP_KEYS, ...MODULE_BACKUP_KEYS]);

    for (const k of listStorageKeys(storage)) {
      if (isWhitelistedKey(k)) {
        keysToCheck.add(k);
      }
    }

    for (const key of Array.from(keysToCheck).sort()) {
      if (!isWhitelistedKey(key)) continue;
      let raw = null;
      try {
        raw = storage && typeof storage.getItem === 'function' ? storage.getItem(key) : null;
      } catch {
        raw = null;
      }
      if (raw === null || raw === undefined || raw === '') continue;
      try {
        const parsed = JSON.parse(raw);
        if (validateValueForKey(key, parsed)) {
          data[key] = cloneJsonSafe(parsed);
        }
      } catch {
        // Ignore corrupt single keys when exporting
      }
    }

    return {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date(now).toISOString(),
      data,
    };
  }

  function buildBackupFilename(nowMs = Date.now()) {
    const d = new Date(Number.isFinite(nowMs) ? nowMs : Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    return `hassana-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(
      d.getMinutes()
    )}${pad(d.getSeconds())}.json`;
  }

  function stringifyBackup(backup) {
    return JSON.stringify(backup, null, 2);
  }

  function parseAndValidateBackup(rawText) {
    if (typeof rawText !== 'string') {
      return { ok: false, error: 'INVALID_INPUT' };
    }
    if (!rawText.trim()) {
      return { ok: false, error: 'EMPTY_FILE' };
    }
    if (getUtf8ByteLength(rawText) > MAX_BACKUP_BYTES) {
      return { ok: false, error: 'FILE_TOO_LARGE' };
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return { ok: false, error: 'INVALID_JSON' };
    }

    if (!isPlainObject(parsed)) {
      return { ok: false, error: 'INVALID_STRUCTURE' };
    }
    if (parsed.app !== BACKUP_APP) {
      return { ok: false, error: 'UNSUPPORTED_APP' };
    }
    if (parsed.version !== BACKUP_VERSION) {
      return { ok: false, error: 'UNSUPPORTED_VERSION' };
    }
    if (!isPlainObject(parsed.data)) {
      return { ok: false, error: 'INVALID_DATA' };
    }

    const sanitizedData = {};
    let rejectedUnknown = 0;
    for (const [key, value] of Object.entries(parsed.data)) {
      if (!isWhitelistedKey(key)) {
        rejectedUnknown += 1;
        continue;
      }
      if (!validateValueForKey(key, value)) {
        return { ok: false, error: 'INVALID_KEY_VALUE', key };
      }
      sanitizedData[key] = cloneJsonSafe(value);
    }

    return {
      ok: true,
      rejectedUnknown,
      backup: {
        app: BACKUP_APP,
        version: BACKUP_VERSION,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
        data: sanitizedData,
      },
    };
  }

  function readParsedKey(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      if (raw === null || raw === undefined || raw === '') return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function mergeCounts(existing, incoming) {
    const out = isPlainObject(existing) ? { ...existing } : {};
    if (!isPlainObject(incoming)) return out;
    for (const [k, v] of Object.entries(incoming)) {
      if (!isFiniteInt(v, 0, 1000000)) continue;
      const cur = isFiniteInt(out[k], 0, 1000000) ? out[k] : 0;
      out[k] = Math.max(cur, v);
    }
    return out;
  }

  function mergeFavs(existing, incoming) {
    const seen = new Set();
    const out = [];
    for (const arr of [existing, incoming]) {
      if (!Array.isArray(arr)) continue;
      for (const id of arr) {
        if (typeof id === 'string' && !seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    }
    return out;
  }

  function mergeLog(existing, incoming) {
    const out = isPlainObject(existing) ? cloneJsonSafe(existing) : {};
    if (!isPlainObject(incoming)) return out;
    for (const [dayKey, entry] of Object.entries(incoming)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey) || !isPlainObject(entry)) continue;
      if (!isPlainObject(out[dayKey])) {
        out[dayKey] = cloneJsonSafe(entry);
        continue;
      }
      const cur = out[dayKey];
      for (const g of ['morning', 'evening', 'sleep']) {
        if (typeof entry[g] === 'number' && Number.isFinite(entry[g])) {
          cur[g] = Math.max(typeof cur[g] === 'number' ? cur[g] : 0, entry[g]);
        }
      }
      if (isPlainObject(entry.c)) {
        cur.c = mergeCounts(cur.c, entry.c);
      }
    }
    return out;
  }

  function mergeGm(existing, incoming) {
    const base = isPlainObject(existing) ? cloneJsonSafe(existing) : { d: {}, a: {}, kf: [] };
    if (!isPlainObject(base.d)) base.d = {};
    if (!isPlainObject(base.a)) base.a = {};
    if (!Array.isArray(base.kf)) base.kf = [];
    if (!isPlainObject(incoming)) return base;

    if (isPlainObject(incoming.d)) {
      for (const [dayKey, incDay] of Object.entries(incoming.d)) {
        if (!isPlainObject(incDay)) continue;
        if (!isPlainObject(base.d[dayKey])) {
          base.d[dayKey] = cloneJsonSafe(incDay);
          continue;
        }
        const curDay = base.d[dayKey];
        curDay.p = Math.max(curDay.p || 0, incDay.p || 0);
        curDay.c = Math.max(curDay.c || 0, incDay.c || 0);
        curDay.a = Math.max(curDay.a || 0, incDay.a || 0);
        curDay.s = mergeFavs(curDay.s, incDay.s);
        curDay.u = mergeFavs(curDay.u, incDay.u);
        curDay.q = mergeFavs(curDay.q, incDay.q);
      }
    }
    if (isPlainObject(incoming.a)) {
      for (const [k, v] of Object.entries(incoming.a)) {
        if (base.a[k] === undefined) base.a[k] = cloneJsonSafe(v);
      }
    }
    if (Array.isArray(incoming.kf)) {
      base.kf = mergeFavs(base.kf, incoming.kf);
    }
    return base;
  }

  function mergeCustomStore(existing, incoming) {
    const out = {
      version: 1,
      categories: Array.isArray(existing && existing.categories) ? cloneJsonSafe(existing.categories) : [],
      duas: Array.isArray(existing && existing.duas) ? cloneJsonSafe(existing.duas) : [],
    };
    const catIds = new Set(out.categories.map((c) => c && c.id).filter(Boolean));
    const duaIds = new Set(out.duas.map((d) => d && d.id).filter(Boolean));
    for (const c of (incoming && Array.isArray(incoming.categories) ? incoming.categories : [])) {
      if (isPlainObject(c) && typeof c.id === 'string' && !catIds.has(c.id)) {
        catIds.add(c.id);
        out.categories.push(cloneJsonSafe(c));
      }
    }
    for (const d of (incoming && Array.isArray(incoming.duas) ? incoming.duas : [])) {
      if (isPlainObject(d) && typeof d.id === 'string' && !duaIds.has(d.id)) {
        duaIds.add(d.id);
        out.duas.push(cloneJsonSafe(d));
      }
    }
    return out;
  }

  function mergeZadStores(stores) {
    const byId = new Map();
    let activeId = null;
    for (const st of stores) {
      if (!isPlainObject(st)) continue;
      if (!activeId && typeof st.activeId === 'string' && st.activeId) {
        activeId = st.activeId;
      }
      const list = Array.isArray(st.conversations) ? st.conversations : [];
      for (const conv of list) {
        if (!isPlainObject(conv) || typeof conv.id !== 'string') continue;
        const prev = byId.get(conv.id);
        if (!prev || (conv.updatedAt || 0) > (prev.updatedAt || 0)) {
          byId.set(conv.id, cloneJsonSafe(conv));
        }
      }
    }
    const conversations = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (activeId && !byId.has(activeId)) {
      activeId = conversations[0] ? conversations[0].id : null;
    } else if (!activeId && conversations[0]) {
      activeId = conversations[0].id;
    }
    return { version: 1, activeId, conversations };
  }

  function sanitizeCurrentUid(uid) {
    if (typeof uid !== 'string') return 'default';
    const clean = uid.trim().replace(/[^A-Za-z0-9_-]/g, '');
    return clean ? clean.slice(0, 80) : 'default';
  }

  function applyBackup(storage, validatedBackup, options = {}) {
    if (!storage || typeof storage.setItem !== 'function') {
      throw new Error('INVALID_STORAGE');
    }
    const mode = options.mode === 'replace' ? 'replace' : 'merge';
    const currentUid = sanitizeCurrentUid(options.currentUid);
    const targetChatKey = ZAD_CHATS_PREFIX + currentUid;
    const data = validatedBackup && isPlainObject(validatedBackup.data) ? validatedBackup.data : {};

    const importedChatStores = [];
    const standardEntries = [];

    for (const [key, value] of Object.entries(data)) {
      if (!isWhitelistedKey(key)) continue;
      if (key.startsWith(ZAD_CHATS_PREFIX)) {
        importedChatStores.push(value);
      } else {
        standardEntries.push([key, value]);
      }
    }

    let appliedKeys = 0;

    if (mode === 'replace') {
      const existingKeys = listStorageKeys(storage);
      for (const existingKey of existingKeys) {
        if (isWhitelistedKey(existingKey)) {
          try {
            storage.removeItem(existingKey);
          } catch {
            // Ignore remove failures cleanly
          }
        }
      }
      for (const [key, value] of standardEntries) {
        storage.setItem(key, JSON.stringify(value));
        appliedKeys += 1;
      }
      if (importedChatStores.length > 0) {
        const mergedChats = mergeZadStores(importedChatStores);
        storage.setItem(targetChatKey, JSON.stringify(mergedChats));
        appliedKeys += 1;
      }
      return { ok: true, mode, appliedKeys, targetChatKey };
    }

    // Merge mode
    for (const [key, value] of standardEntries) {
      let nextVal = value;
      if (key === 'cnt') {
        nextVal = mergeCounts(readParsedKey(storage, 'cnt', {}), value);
      } else if (key === 'fav') {
        nextVal = mergeFavs(readParsedKey(storage, 'fav', []), value);
      } else if (key === 'log') {
        nextVal = mergeLog(readParsedKey(storage, 'log', {}), value);
      } else if (key === 'gm') {
        nextVal = mergeGm(readParsedKey(storage, 'gm', null), value);
      } else if (key === 'tas') {
        const prevTas = readParsedKey(storage, 'tas', 0);
        nextVal = Math.max(isFiniteInt(prevTas, 0) ? prevTas : 0, value);
      } else if (key === 'hassana_custom_duas_v1') {
        nextVal = mergeCustomStore(readParsedKey(storage, 'hassana_custom_duas_v1', null), value);
      } else if (key === 'kh2') {
        const prevKh = readParsedKey(storage, 'kh2', null);
        if (isPlainObject(prevKh) && isPlainObject(value)) {
          const prevScore = (prevKh.c || 0) * 10000 + (prevKh.p || 0);
          const incScore = (value.c || 0) * 10000 + (value.p || 0);
          nextVal = incScore >= prevScore ? value : prevKh;
        } else if (prevKh !== null && value === null) {
          nextVal = prevKh;
        }
      } else if (key === 'zad_msgs') {
        const prevMsgs = readParsedKey(storage, 'zad_msgs', []);
        nextVal = Array.isArray(prevMsgs) && prevMsgs.length > 0 ? prevMsgs : value;
      }
      storage.setItem(key, JSON.stringify(nextVal));
      appliedKeys += 1;
    }

    if (importedChatStores.length > 0) {
      const existingCurrentStore = readParsedKey(storage, targetChatKey, null);
      const mergedChats = mergeZadStores(
        existingCurrentStore ? [existingCurrentStore, ...importedChatStores] : importedChatStores
      );
      storage.setItem(targetChatKey, JSON.stringify(mergedChats));
      appliedKeys += 1;
    }

    return { ok: true, mode, appliedKeys, targetChatKey };
  }

  return {
    BACKUP_APP,
    BACKUP_VERSION,
    MAX_BACKUP_BYTES,
    LS_BACKUP_KEYS,
    MODULE_BACKUP_KEYS,
    ZAD_CHATS_PREFIX,
    isWhitelistedKey,
    validateValueForKey,
    exportBackup,
    stringifyBackup,
    buildBackupFilename,
    parseAndValidateBackup,
    applyBackup,
  };
});
