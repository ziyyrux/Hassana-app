(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.ZadWidgets = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const VALID_TARGETS = new Set(['daily', 'duas', 'prayer', 'cal']);
  const VALID_PIN_KINDS = new Set(['prayer', 'calendar', 'dua', 'adhkar']);

  const TZ_CITIES = {
    'Africa/Algiers': 'الجزائر',
    'Africa/Casablanca': 'الدار البيضاء، المغرب',
    'Africa/Tunis': 'تونس',
    'Africa/Cairo': 'القاهرة، مصر',
    'Africa/Tripoli': 'طرابلس، ليبيا',
    'Africa/Khartoum': 'الخرطوم، السودان',
    'Africa/Nouakchott': 'نواكشوط، موريتانيا',
    'Asia/Riyadh': 'الرياض، السعودية',
    'Asia/Dubai': 'دبي، الإمارات',
    'Asia/Kuwait': 'مدينة الكويت، الكويت',
    'Asia/Qatar': 'الدوحة، قطر',
    'Asia/Bahrain': 'المنامة، البحرين',
    'Asia/Muscat': 'مسقط، عُمان',
    'Asia/Amman': 'عمّان، الأردن',
    'Asia/Jerusalem': 'القدس، فلسطين',
    'Asia/Gaza': 'غزة، فلسطين',
    'Asia/Hebron': 'الخليل، فلسطين',
    'Asia/Beirut': 'بيروت، لبنان',
    'Asia/Baghdad': 'بغداد، العراق',
    'Asia/Damascus': 'دمشق، سوريا',
    'Asia/Aden': 'صنعاء، اليمن',
    'Europe/Istanbul': 'إسطنبول، تركيا',
    'Asia/Istanbul': 'إسطنبول، تركيا',
    'Asia/Karachi': 'كراتشي، باكستان',
    'Asia/Kuala_Lumpur': 'كوالالمبور، ماليزيا',
    'Asia/Jakarta': 'جاكرتا، إندونيسيا',
    'Europe/London': 'لندن، المملكة المتحدة',
    'Europe/Paris': 'باريس، فرنسا',
    'Europe/Berlin': 'برلين، ألمانيا',
    'America/New_York': 'نيويورك، الولايات المتحدة',
    'America/Chicago': 'شيكاغو، الولايات المتحدة',
    'America/Los_Angeles': 'لوس أنجلوس، الولايات المتحدة',
    'America/Toronto': 'تورونتو، كندا',
  };

  function normalizeWidgetTarget(raw) {
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().toLowerCase();
    if (cleaned === 'calendar') return 'cal';
    return VALID_TARGETS.has(cleaned) ? cleaned : '';
  }

  function normalizeWidgetKind(raw) {
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().toLowerCase();
    if (cleaned === 'cal') return 'calendar';
    if (cleaned === 'duas') return 'dua';
    if (cleaned === 'daily') return 'adhkar';
    return VALID_PIN_KINDS.has(cleaned) ? cleaned : '';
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

  function clampHijriOffset(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    const rounded = Math.trunc(n);
    return Math.max(-2, Math.min(2, rounded));
  }

  function locCoordKey(lat, lng) {
    const a = Number(lat);
    const b = Number(lng);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return '';
    return `${a.toFixed(2)},${b.toFixed(2)}`;
  }

  function cleanPlacePart(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed) return '';
    // Never accept raw coordinate degrees or lat/lng strings
    if (/^-?\d+(\.\d+)?\s*[°,]?\s*-?\d+(\.\d+)?$/.test(trimmed)) return '';
    if (/[°]|شمالًا|جنوبًا|شرقًا|غربًا/.test(trimmed) && /\d/.test(trimmed)) return '';
    return trimmed;
  }

  function formatLocationName(geoOrCity, stateArg, countryArg) {
    let city = '';
    let state = '';
    let country = '';
    if (geoOrCity && typeof geoOrCity === 'object') {
      const addr = geoOrCity.address && typeof geoOrCity.address === 'object' ? geoOrCity.address : geoOrCity;
      city = cleanPlacePart(
        addr.city ||
          addr.town ||
          addr.village ||
          addr.municipality ||
          addr.locality ||
          addr.suburb ||
          addr.county ||
          ''
      );
      state = cleanPlacePart(
        addr.principalSubdivision ||
          addr.state ||
          addr.governorate ||
          addr.province ||
          addr.region ||
          addr.state_district ||
          ''
      );
      country = cleanPlacePart(addr.countryName || addr.country || '');
    } else {
      city = cleanPlacePart(typeof geoOrCity === 'string' ? geoOrCity : '');
      state = cleanPlacePart(typeof stateArg === 'string' ? stateArg : '');
      country = cleanPlacePart(typeof countryArg === 'string' ? countryArg : '');
    }

    const parts = [];
    if (city) parts.push(city);
    if (state && state !== city && (!city || (!state.includes(city) && !city.includes(state)))) {
      parts.push(state);
    } else if (!state && country && country !== city) {
      parts.push(country);
    }
    if (!parts.length && state) parts.push(state);
    if (!parts.length && country) parts.push(country);
    return parts.join('، ').slice(0, 90);
  }

  function fallbackLocationByTimezone(timeZone) {
    const tz = typeof timeZone === 'string' ? timeZone.trim() : '';
    if (tz && TZ_CITIES[tz]) return TZ_CITIES[tz];
    return 'مدينتك الحالية';
  }

  function buildWidgetSyncPayload({ loc, pmKey, dayKey, progress, appTheme, widgetTheme, hjo, locName } = {}) {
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
      locName: cleanPlacePart(typeof locName === 'string' ? locName : ''),
      pmKey: typeof pmKey === 'string' && pmKey.trim() ? pmKey.trim() : 'mwl',
      dayKey: typeof dayKey === 'string' ? dayKey.trim() : '',
      hjo: clampHijriOffset(hjo),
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
    VALID_TARGETS: ['daily', 'duas', 'prayer', 'cal'],
    VALID_PIN_KINDS: ['prayer', 'calendar', 'dua', 'adhkar'],
    VALID_WIDGET_THEMES: ['app', 'system', 'light', 'dark'],
    TZ_CITIES,
    normalizeWidgetTarget,
    normalizeWidgetKind,
    normalizeWidgetTheme,
    normalizeAppTheme,
    clampHijriOffset,
    locCoordKey,
    formatLocationName,
    fallbackLocationByTimezone,
    readUrlWidgetTarget,
    buildWidgetSyncPayload,
  };
});
