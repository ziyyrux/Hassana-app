(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.ZadCustom = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEDICATION_KEY = 'hassana_dedication_v1';
  const CUSTOM_KEY = 'hassana_custom_duas_v1';
  const DEFAULT_CUSTOM_CAT_ID = 'u_cat_mine';
  const DEFAULT_CUSTOM_CAT_NAME = 'أدعيتي الخاصة';
  const DEFAULT_CUSTOM_CAT_DESC = 'أدعية وأذكار خاصة أضفتها لنفسي ولمن أحب';
  const DEFAULT_ADHKAR_CAT_ID = 'u_cat_azkar_mine';
  const DEFAULT_ADHKAR_CAT_NAME = 'أذكاري الخاصة';
  const DEFAULT_ADHKAR_CAT_DESC = 'أذكار وأوراد خاصة أضفتها لنفسي ولمن أحب';

  const DEDICATION_PRESETS = [
    { id: 'deceased_m', label: 'عن متوفى', prefix: 'صدقة جارية عن روح' },
    { id: 'deceased_f', label: 'عن متوفاة', prefix: 'صدقة جارية عن روح' },
    { id: 'parents', label: 'للوالدين', prefix: 'صدقة جارية وبرًا بـ' },
    { id: 'shifa', label: 'نية شفاء', prefix: 'بنية الشفاء والعافية لـ' },
    { id: 'custom', label: 'نية خاصة', prefix: 'صدقة جارية بنية' },
  ];

  const CARD_THEMES = {
    emerald: {
      id: 'emerald',
      name: 'زمردي حسنة',
      bg1: '#164A3E',
      bg2: '#0B2720',
      panel: 'rgba(255, 255, 255, 0.06)',
      border: '#B49A63',
      ink: '#F6F2E4',
      sub: '#D4CCB2',
      accent: '#DEC486',
      badgeBg: 'rgba(180, 154, 99, 0.16)',
    },
    night: {
      id: 'night',
      name: 'ليل هادئ',
      bg1: '#16241F',
      bg2: '#09120F',
      panel: 'rgba(255, 255, 255, 0.045)',
      border: '#9C8554',
      ink: '#ECF0E8',
      sub: '#9CB0A5',
      accent: '#CEB275',
      badgeBg: 'rgba(180, 154, 99, 0.14)',
    },
    ivory: {
      id: 'ivory',
      name: 'عاجي نهاري',
      bg1: '#F9F7EE',
      bg2: '#ECE8DA',
      panel: 'rgba(255, 255, 255, 0.72)',
      border: '#B49A63',
      ink: '#111111',
      sub: '#444444',
      accent: '#8D7035',
      badgeBg: 'rgba(180, 154, 99, 0.14)',
    },
    gold: {
      id: 'gold',
      name: 'ذهبي دافئ',
      bg1: '#26322B',
      bg2: '#131B17',
      panel: 'rgba(218, 192, 132, 0.08)',
      border: '#D5B878',
      ink: '#FBF7EA',
      sub: '#D7CBB0',
      accent: '#E6CA87',
      badgeBg: 'rgba(228, 200, 134, 0.16)',
    },
  };

  const CARD_FORMATS = {
    story: { id: 'story', label: 'ستوري (9:16)', width: 1080, height: 1920 },
    square: { id: 'square', label: 'منشور (1:1)', width: 1080, height: 1080 },
  };

  function cleanText(val, maxLen) {
    return String(val == null ? '' : val)
      .replace(/\r\n?/g, '\n')
      .trim()
      .slice(0, maxLen);
  }

  function cleanSingleLine(val, maxLen) {
    return cleanText(val, maxLen).replace(/\s+/g, ' ');
  }

  function validPreset(id) {
    return DEDICATION_PRESETS.some((p) => p.id === id) ? id : 'deceased_m';
  }

  function normalizeDedication(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const name = cleanSingleLine(src.name, 70);
    const note = cleanSingleLine(src.note, 120);
    const preset = validPreset(src.preset);
    const enabled = Boolean(src.enabled && (name || note));
    const updatedAt = Number.isFinite(Number(src.updatedAt)) ? Number(src.updatedAt) : 0;
    return { enabled, preset, name, note, updatedAt };
  }

  function loadDedication(storage) {
    if (!storage || typeof storage.getItem !== 'function') {
      return normalizeDedication(null);
    }
    try {
      const raw = storage.getItem(DEDICATION_KEY);
      return normalizeDedication(raw ? JSON.parse(raw) : null);
    } catch {
      return normalizeDedication(null);
    }
  }

  function saveDedication(storage, input) {
    const normalized = normalizeDedication({
      ...(input && typeof input === 'object' ? input : {}),
      updatedAt: Date.now(),
    });
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(DEDICATION_KEY, JSON.stringify(normalized));
      } catch {
        /* ignore quota errors */
      }
    }
    return normalized;
  }

  function clearDedication(storage) {
    const empty = normalizeDedication({ enabled: false, preset: 'deceased_m', name: '', note: '', updatedAt: Date.now() });
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(DEDICATION_KEY, JSON.stringify(empty));
      } catch {
        /* ignore */
      }
    }
    return empty;
  }

  function dedicationSubjectPhrase(ded) {
    const d = normalizeDedication(ded);
    if (!d.enabled) return '';
    const nm = d.name;
    if (d.preset === 'deceased_m') {
      return nm ? `روح ${nm} رحمه الله` : 'من نحبهم من أموات المسلمين';
    }
    if (d.preset === 'deceased_f') {
      return nm ? `روح ${nm} رحمها الله` : 'من نحبهم من أموات المسلمين';
    }
    if (d.preset === 'parents') {
      return nm ? `${nm}` : 'الوالدين';
    }
    if (d.preset === 'shifa') {
      return nm ? `${nm} (بنية الشفاء والعافية)` : 'بنية الشفاء والعافية';
    }
    return nm || d.note || 'نية خاصة';
  }

  function formatDedicationBanner(ded) {
    const d = normalizeDedication(ded);
    if (!d.enabled) return null;
    let title = '';
    if (d.preset === 'deceased_m') {
      title = d.name ? `صدقة جارية عن روح ${d.name} رحمه الله` : 'صدقة جارية';
    } else if (d.preset === 'deceased_f') {
      title = d.name ? `صدقة جارية عن روح ${d.name} رحمها الله` : 'صدقة جارية';
    } else if (d.preset === 'parents') {
      title = d.name ? `صدقة جارية لـ ${d.name}` : 'صدقة جارية وبرًا بالوالدين';
    } else if (d.preset === 'shifa') {
      title = d.name ? `بنية الشفاء العاجل لـ ${d.name}` : 'بنية الشفاء والعافية';
    } else {
      title = d.name ? `صدقة جارية بنية: ${d.name}` : 'صدقة جارية بنية خاصة';
    }
    const subtitle = d.note || 'تقبّل الله طاعتك وجعلها نورًا وأجرًا جاريًا';
    return { title, subtitle };
  }

  function formatDedicationCompletion(ded) {
    const d = normalizeDedication(ded);
    if (!d.enabled) return '';
    if (d.preset === 'deceased_m') {
      return d.name
        ? `اللهم اجعل ثواب هذا الذكر نورًا وصدقة جارية لـ ${d.name}، واغفر له وارحمه`
        : 'اللهم تقبّل هذا الذكر واجعله صدقة جارية';
    }
    if (d.preset === 'deceased_f') {
      return d.name
        ? `اللهم اجعل ثواب هذا الذكر نورًا وصدقة جارية لـ ${d.name}، واغفر لها وارحمها`
        : 'اللهم تقبّل هذا الذكر واجعله صدقة جارية';
    }
    if (d.preset === 'parents') {
      return d.name
        ? `اللهم تقبّل هذا العمل واجعل أجره برًا وصدقة جارية لـ ${d.name}`
        : 'اللهم تقبّل هذا الذكر واجعله صدقة جارية لوالديّ';
    }
    if (d.preset === 'shifa') {
      return d.name
        ? `اللهم اشفِ ${d.name} شفاءً لا يغادر سقمًا وتقبّل هذا الذكر بنية العافية`
        : 'اللهم تقبّل هذا الذكر بنية الشفاء والعافية';
    }
    const target = d.name || d.note;
    return target
      ? `اللهم تقبّل هذا الذكر واجعله صدقة جارية لـ ${target}`
      : 'اللهم تقبّل هذا الذكر واجعله صدقة جارية';
  }

  function formatDedicationCardLine(ded) {
    const d = normalizeDedication(ded);
    if (!d.enabled) return '';
    const banner = formatDedicationBanner(d);
    return banner ? banner.title : '';
  }

  function isCustomCatId(id) {
    return typeof id === 'string' && id.startsWith('u_cat_');
  }

  function isCustomDuaId(id) {
    return typeof id === 'string' && id.startsWith('u_dua_');
  }

  function makeId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function clampTarget(val) {
    if (val === '' || val == null) return 1;
    const n = Math.round(Number(val));
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(1000, n);
  }

  function validGroup(g) {
    return g === 'adhkar' ? 'adhkar' : 'duas';
  }

  function normalizeCustomStore(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const rawCats = Array.isArray(src.categories) ? src.categories : [];
    const rawDuas = Array.isArray(src.duas) ? src.duas : [];

    const seenCat = new Set();
    const categories = [];
    for (const c of rawCats) {
      if (!c || typeof c !== 'object') continue;
      const id = cleanSingleLine(c.id, 48);
      const name = cleanSingleLine(c.name, 50);
      if (!isCustomCatId(id) || !name || seenCat.has(id)) continue;
      seenCat.add(id);
      const inferredGroup = id === DEFAULT_ADHKAR_CAT_ID ? 'adhkar' : c.group;
      categories.push({
        id,
        name,
        desc: cleanSingleLine(c.desc, 140),
        group: validGroup(inferredGroup),
        createdAt: Number.isFinite(Number(c.createdAt)) ? Number(c.createdAt) : 0,
      });
    }

    const seenDua = new Set();
    const duas = [];
    for (const d of rawDuas) {
      if (!d || typeof d !== 'object') continue;
      const id = cleanSingleLine(d.id, 48);
      const text = cleanText(d.text, 1500);
      const catId = cleanSingleLine(d.catId, 48) || DEFAULT_CUSTOM_CAT_ID;
      if (!isCustomDuaId(id) || !text || seenDua.has(id)) continue;
      seenDua.add(id);
      duas.push({
        id,
        text,
        note: cleanSingleLine(d.note, 140),
        target: clampTarget(d.target),
        catId,
        createdAt: Number.isFinite(Number(d.createdAt)) ? Number(d.createdAt) : 0,
      });
    }

    return { version: 1, categories, duas };
  }

  function loadCustomStore(storage) {
    if (!storage || typeof storage.getItem !== 'function') {
      return { version: 1, categories: [], duas: [] };
    }
    try {
      const raw = storage.getItem(CUSTOM_KEY);
      return normalizeCustomStore(raw ? JSON.parse(raw) : null);
    } catch {
      return { version: 1, categories: [], duas: [] };
    }
  }

  function saveCustomStore(storage, store) {
    const normalized = normalizeCustomStore(store);
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(CUSTOM_KEY, JSON.stringify(normalized));
      } catch {
        /* ignore quota errors */
      }
    }
    return normalized;
  }

  function ensureDefaultCat(cats, catId, group) {
    if (catId === DEFAULT_ADHKAR_CAT_ID && !cats.some((c) => c.id === DEFAULT_ADHKAR_CAT_ID)) {
      cats.unshift({
        id: DEFAULT_ADHKAR_CAT_ID,
        name: DEFAULT_ADHKAR_CAT_NAME,
        desc: DEFAULT_ADHKAR_CAT_DESC,
        group: 'adhkar',
        createdAt: Date.now(),
      });
    } else if (catId === DEFAULT_CUSTOM_CAT_ID && !cats.some((c) => c.id === DEFAULT_CUSTOM_CAT_ID)) {
      cats.unshift({
        id: DEFAULT_CUSTOM_CAT_ID,
        name: DEFAULT_CUSTOM_CAT_NAME,
        desc: DEFAULT_CUSTOM_CAT_DESC,
        group: group === 'adhkar' ? 'duas' : 'duas',
        createdAt: Date.now(),
      });
    }
  }

  function addCustomCategory(store, input) {
    const s = normalizeCustomStore(store);
    const name = cleanSingleLine(input && input.name, 50);
    const desc = cleanSingleLine(input && input.desc, 140);
    const group = validGroup(input && input.group);
    if (!name) {
      return { ok: false, error: 'اكتب اسم القسم أولًا', store: s, category: null };
    }
    if (s.categories.some((c) => validGroup(c.group) === group && c.name === name)) {
      return { ok: false, error: 'يوجد قسم بهذا الاسم بالفعل', store: s, category: null };
    }
    const category = {
      id: makeId('u_cat'),
      name,
      desc,
      group,
      createdAt: Date.now(),
    };
    const next = normalizeCustomStore({
      ...s,
      categories: s.categories.concat([category]),
    });
    return { ok: true, error: '', store: next, category };
  }

  function updateCustomCategory(store, catId, input) {
    const s = normalizeCustomStore(store);
    const idx = s.categories.findIndex((c) => c.id === catId);
    if (idx < 0) {
      return { ok: false, error: 'القسم غير موجود', store: s, category: null };
    }
    const name = cleanSingleLine(input && input.name, 50);
    const desc = cleanSingleLine(input && input.desc, 140);
    const group = validGroup((input && input.group) || s.categories[idx].group);
    if (!name) {
      return { ok: false, error: 'اكتب اسم القسم أولًا', store: s, category: null };
    }
    if (s.categories.some((c, i) => i !== idx && validGroup(c.group) === group && c.name === name)) {
      return { ok: false, error: 'يوجد قسم بهذا الاسم بالفعل', store: s, category: null };
    }
    const updated = { ...s.categories[idx], name, desc, group };
    const cats = s.categories.slice();
    cats[idx] = updated;
    return { ok: true, error: '', store: normalizeCustomStore({ ...s, categories: cats }), category: updated };
  }

  function deleteCustomCategory(store, catId) {
    const s = normalizeCustomStore(store);
    const removedDuaIds = s.duas.filter((d) => d.catId === catId).map((d) => d.id);
    const next = normalizeCustomStore({
      ...s,
      categories: s.categories.filter((c) => c.id !== catId),
      duas: s.duas.filter((d) => d.catId !== catId),
    });
    return { ok: true, store: next, removedDuaIds };
  }

  function addCustomDua(store, input) {
    const s = normalizeCustomStore(store);
    const text = cleanText(input && input.text, 1500);
    if (!text) {
      return { ok: false, error: 'اكتب نص الدعاء أو الذكر أولًا', store: s, dua: null };
    }
    const note = cleanSingleLine(input && input.note, 140);
    const target = clampTarget(input && input.target);
    const group = validGroup(input && input.group);
    const defaultCat = group === 'adhkar' ? DEFAULT_ADHKAR_CAT_ID : DEFAULT_CUSTOM_CAT_ID;
    const catId = cleanSingleLine(input && input.catId, 48) || defaultCat;

    const cats = s.categories.slice();
    ensureDefaultCat(cats, catId, group);

    const dua = {
      id: makeId('u_dua'),
      text,
      note,
      target,
      catId,
      createdAt: Date.now(),
    };

    const next = normalizeCustomStore({
      ...s,
      categories: cats,
      duas: s.duas.concat([dua]),
    });
    return { ok: true, error: '', store: next, dua };
  }

  function updateCustomDua(store, duaId, input) {
    const s = normalizeCustomStore(store);
    const idx = s.duas.findIndex((d) => d.id === duaId);
    if (idx < 0) {
      return { ok: false, error: 'الدعاء غير موجود', store: s, dua: null };
    }
    const text = cleanText(input && input.text, 1500);
    if (!text) {
      return { ok: false, error: 'اكتب نص الدعاء أو الذكر أولًا', store: s, dua: null };
    }
    const note = cleanSingleLine(input && input.note, 140);
    const target = clampTarget(input && input.target);
    const group = validGroup(input && input.group);
    const defaultCat = group === 'adhkar' ? DEFAULT_ADHKAR_CAT_ID : DEFAULT_CUSTOM_CAT_ID;
    const catId = cleanSingleLine(input && input.catId, 48) || s.duas[idx].catId || defaultCat;

    const cats = s.categories.slice();
    ensureDefaultCat(cats, catId, group);

    const updated = { ...s.duas[idx], text, note, target, catId };
    const duas = s.duas.slice();
    duas[idx] = updated;
    return {
      ok: true,
      error: '',
      store: normalizeCustomStore({ ...s, categories: cats, duas }),
      dua: updated,
    };
  }

  function deleteCustomDua(store, duaId) {
    const s = normalizeCustomStore(store);
    return {
      ok: true,
      store: normalizeCustomStore({
        ...s,
        duas: s.duas.filter((d) => d.id !== duaId),
      }),
    };
  }

  function wrapArabicLines(measureWidth, text, maxWidth) {
    const limit = Math.max(80, Number(maxWidth) || 600);
    const rawLines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    for (const para of rawLines) {
      const trimmed = para.trim();
      if (!trimmed) continue;
      const words = trimmed.split(/\s+/);
      let current = '';
      for (const word of words) {
        const candidate = current ? current + ' ' + word : word;
        if (!current || measureWidth(candidate) <= limit) {
          current = candidate;
        } else {
          out.push(current);
          current = word;
        }
      }
      if (current) out.push(current);
    }
    return out;
  }

  const DEFAULT_APP_SHARE_URL = 'https://hassana-sandy.vercel.app/';

  function normalizeShareUrl(originOrUrl) {
    const raw = String(originOrUrl || '').trim();
    if (!raw) return DEFAULT_APP_SHARE_URL;
    if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(raw)) {
      return DEFAULT_APP_SHARE_URL;
    }
    if (/^capacitor:|^file:/i.test(raw)) {
      return DEFAULT_APP_SHARE_URL;
    }
    if (/^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(raw)) {
      return DEFAULT_APP_SHARE_URL;
    }
    if (/^https?:\/\/hassana-sandy\.vercel\.app\/?$/i.test(raw)) {
      return DEFAULT_APP_SHARE_URL;
    }
    return raw.replace(/\/+$/, '');
  }

  function buildShareCaption(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const text = cleanText(o.text, 1500);
    const source = cleanSingleLine(o.source, 140);
    const dedicationLine = cleanSingleLine(o.dedicationLine, 140);
    const appUrl = normalizeShareUrl(o.appUrl);
    const parts = [];
    if (text) parts.push(text);
    if (source) parts.push(`(${source})`);
    if (dedicationLine) parts.push(dedicationLine);
    parts.push(`من تطبيق حسنة – صدقة جارية`);
    if (o.includeUrl !== false && appUrl) parts.push(appUrl);
    return parts.join('\n\n');
  }

  function getCardBodyFont(sizeId, isSquare) {
    const sq = Boolean(isSquare);
    const sz = sizeId === 'lg' ? 'lg' : sizeId === 'sm' ? 'sm' : 'md';
    const startSize = sz === 'lg' ? (sq ? 48 : 58) : sz === 'sm' ? (sq ? 34 : 42) : (sq ? 42 : 50);
    return {
      fontFamily: '"Amiri Quran","Amiri","Noto Naskh Arabic",serif',
      fontWeight: '400',
      startSize,
      minSize: 22,
      step: 2,
      lineHeightRatio: 2.18,
    };
  }

  function buildCardFilename(nowMs) {
    const d = Number.isFinite(Number(nowMs)) ? new Date(Number(nowMs)) : new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
    return `hassana-card-${stamp}.png`;
  }

  return {
    DEDICATION_KEY,
    CUSTOM_KEY,
    DEFAULT_CUSTOM_CAT_ID,
    DEFAULT_CUSTOM_CAT_NAME,
    DEFAULT_CUSTOM_CAT_DESC,
    DEFAULT_ADHKAR_CAT_ID,
    DEFAULT_ADHKAR_CAT_NAME,
    DEFAULT_ADHKAR_CAT_DESC,
    DEFAULT_APP_SHARE_URL,
    DEDICATION_PRESETS,
    CARD_THEMES,
    CARD_FORMATS,
    validGroup,
    normalizeDedication,
    loadDedication,
    saveDedication,
    clearDedication,
    dedicationSubjectPhrase,
    formatDedicationBanner,
    formatDedicationCompletion,
    formatDedicationCardLine,
    isCustomCatId,
    isCustomDuaId,
    clampTarget,
    normalizeCustomStore,
    loadCustomStore,
    saveCustomStore,
    addCustomCategory,
    updateCustomCategory,
    deleteCustomCategory,
    addCustomDua,
    updateCustomDua,
    deleteCustomDua,
    wrapArabicLines,
    normalizeShareUrl,
    buildShareCaption,
    getCardBodyFont,
    buildCardFilename,
  };
});
