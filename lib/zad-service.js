const crypto = require('node:crypto');
const { GoogleGenAI, ThinkingLevel } = require('@google/genai');
const {
  ZAD_MODEL,
  ZAD_WELCOME_MESSAGE,
  ZAD_QUICK_PROMPTS,
  ZAD_SYSTEM_INSTRUCTION,
  getDailyTokenLimit,
  extractUsageMetadata,
  normalizeRequestId,
  validateChatRequest,
  buildGeminiContents,
  mapGeminiError,
} = require('./zad');
const ZadUsage = require('./zad-usage');
const ZadHistory = require('./zad-history');
const {
  resolveApkDownloadUrl,
  resolvePublishedApkVersion,
  resolvePrivateReleaseSignedUrl,
  resetApkConfigCache,
} = require('./apk-config');

const MAX_BODY_BYTES = 1024 * 1024;
const DEFAULT_RATE_LIMIT_COOLDOWN_SECONDS = 15;
const MAX_COOLDOWN_SECONDS = 12 * 3600;
const DEFAULT_ALLOWED_ORIGINS = [
  'https://hassana-sandy.vercel.app',
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:3000',
];
const UPSTREAM_TIMEOUT_MS = 25000;
const TOTAL_RETRY_BUDGET_MS = 30000;
const IP_WINDOW_MS = 10 * 60 * 1000;
const IP_MAX_REQUESTS_PER_WINDOW = 20;
const DEFAULT_IP_DAILY_TOKEN_FACTOR = 4;

let cachedClient = null;
let cachedKey = null;

// Note: In-memory limiters and caches are best-effort on serverless functions (cold starts reset state per isolate).
const inFlightRequests = new Map();
const upstreamCooldowns = new Map();
const userDailyUsage = new Map();
const ipRequestWindows = new Map();
const ipDailyUsage = new Map();

function resetZadServiceState() {
  inFlightRequests.clear();
  upstreamCooldowns.clear();
  userDailyUsage.clear();
  ipRequestWindows.clear();
  ipDailyUsage.clear();
  cachedClient = null;
  cachedKey = null;
  resetApkConfigCache();
}

function getAllowedOrigins(envOverride) {
  const env = envOverride || process.env;
  const raw = env && typeof env.ZAD_ALLOWED_ORIGINS === 'string' ? env.ZAD_ALLOWED_ORIGINS.trim() : '';
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  const list = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length ? list : DEFAULT_ALLOWED_ORIGINS;
}

function resolveCorsHeaders(req, envOverride) {
  const rawOrigin =
    req && req.headers
      ? req.headers.origin || req.headers.Origin || ''
      : '';
  const origin = typeof rawOrigin === 'string' ? rawOrigin.trim().replace(/\/+$/, '') : '';
  const baseHeaders = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key',
    Vary: 'Origin',
  };
  if (!origin) {
    return { allowed: true, headers: baseHeaders };
  }
  const allowlist = getAllowedOrigins(envOverride);
  if (allowlist.includes(origin)) {
    return {
      allowed: true,
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': origin,
      },
    };
  }
  const hasCustomAllowlist = Boolean(
    (envOverride && typeof envOverride.ZAD_ALLOWED_ORIGINS === 'string' && envOverride.ZAD_ALLOWED_ORIGINS.trim()) ||
    (!envOverride && typeof process.env.ZAD_ALLOWED_ORIGINS === 'string' && process.env.ZAD_ALLOWED_ORIGINS.trim())
  );
  if (!hasCustomAllowlist && req && req.headers) {
    const rawHost = req.headers['x-forwarded-host'] || req.headers['X-Forwarded-Host'] || req.headers.host || req.headers.Host || '';
    const reqHost = typeof rawHost === 'string' ? rawHost.split(',')[0].trim().toLowerCase() : '';
    if (reqHost) {
      try {
        const parsedOrigin = new URL(origin);
        if ((parsedOrigin.protocol === 'https:' || parsedOrigin.protocol === 'http:') && parsedOrigin.host.toLowerCase() === reqHost) {
          return {
            allowed: true,
            headers: {
              ...baseHeaders,
              'Access-Control-Allow-Origin': origin,
            },
          };
        }
      } catch {}
    }
  }
  return { allowed: false, headers: baseHeaders };
}

function getClientIpHash(req) {
  const xff = req && req.headers ? req.headers['x-forwarded-for'] || req.headers['X-Forwarded-For'] : '';
  let rawIp = '';
  if (typeof xff === 'string' && xff.trim()) {
    rawIp = xff.split(',')[0].trim();
  } else if (Array.isArray(xff) && xff.length) {
    rawIp = String(xff[0]).split(',')[0].trim();
  } else if (req && req.socket && typeof req.socket.remoteAddress === 'string') {
    rawIp = req.socket.remoteAddress.trim();
  } else if (req && req.connection && typeof req.connection.remoteAddress === 'string') {
    rawIp = req.connection.remoteAddress.trim();
  }
  if (!rawIp) return '';
  return crypto.createHash('sha256').update(rawIp).digest('hex');
}

function getKeyFingerprint(deps) {
  if (deps && typeof deps.keyFingerprint === 'string' && deps.keyFingerprint) {
    return deps.keyFingerprint;
  }
  const rawKey = typeof process.env.GEMINI_API_KEY === 'string' ? process.env.GEMINI_API_KEY.trim() : '';
  if (rawKey) {
    return crypto.createHash('sha256').update(rawKey).digest('hex').slice(0, 12);
  }
  if (deps && typeof deps.getClient === 'function') {
    return 'custom-client';
  }
  return 'missing';
}

function getAiClient() {
  const rawKey = process.env.GEMINI_API_KEY;
  const apiKey = typeof rawKey === 'string' ? rawKey.trim() : '';
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: UPSTREAM_TIMEOUT_MS,
        retryOptions: {
          attempts: 1,
        },
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function isNonRetryableError(err) {
  if (!err) return false;
  if (err.code === 'UPSTREAM_TIMEOUT' || err.name === 'AbortError' || err.name === 'TimeoutError') {
    return true;
  }
  const status = err.status || err.statusCode || err.code;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return true;
  }
  const raw = String(err.message || err.toString() || '');
  return (
    raw.includes('UPSTREAM_TIMEOUT') ||
    raw.includes('MISSING_API_KEY') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('INVALID_ARGUMENT') ||
    raw.includes('NOT_FOUND')
  );
}

function isRetryable503(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.code;
  const raw = String(err.message || err.toString() || '').toLowerCase();
  return status === 503 || raw.includes('unavailable') || raw.includes('overloaded');
}

function callWithTimeout(promiseFactory, timeoutMs) {
  const limit = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : UPSTREAM_TIMEOUT_MS;
  const controller = new AbortController();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        controller.abort();
      } catch {}
      const err = new Error('UPSTREAM_TIMEOUT');
      err.code = 'UPSTREAM_TIMEOUT';
      err.name = 'TimeoutError';
      reject(err);
    }, limit);
    Promise.resolve()
      .then(() => promiseFactory(controller.signal))
      .then(
        (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        (err) => {
          clearTimeout(timer);
          if (controller.signal.aborted) {
            const timeoutErr = new Error('UPSTREAM_TIMEOUT');
            timeoutErr.code = 'UPSTREAM_TIMEOUT';
            timeoutErr.name = 'TimeoutError';
            reject(timeoutErr);
          } else {
            reject(err);
          }
        }
      );
  });
}

async function generateWithRetry(ai, params, opts) {
  const sleep =
    opts && typeof opts.sleep === 'function'
      ? opts.sleep
      : (ms) => new Promise((r) => setTimeout(r, ms));
  const perAttemptTimeoutMs =
    opts && Number.isFinite(Number(opts.timeoutMs)) && Number(opts.timeoutMs) > 0
      ? Number(opts.timeoutMs)
      : UPSTREAM_TIMEOUT_MS;
  const totalBudgetMs =
    opts && Number.isFinite(Number(opts.totalTimeoutMs)) && Number(opts.totalTimeoutMs) > 0
      ? Number(opts.totalTimeoutMs)
      : TOTAL_RETRY_BUDGET_MS;
  const startedAt = Date.now();
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    const elapsed = Date.now() - startedAt;
    const remainingBudget = totalBudgetMs - elapsed;
    if (remainingBudget <= 0) {
      const timeoutErr = new Error('UPSTREAM_TIMEOUT');
      timeoutErr.code = 'UPSTREAM_TIMEOUT';
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    const callTimeout = Math.min(perAttemptTimeoutMs, remainingBudget);
    try {
      const response = await callWithTimeout(
        (signal) =>
          ai.models.generateContent({
            ...params,
            config: {
              ...(params && params.config ? params.config : {}),
              abortSignal: signal,
            },
          }),
        callTimeout
      );
      return response;
    } catch (err) {
      lastErr = err;
      if (err && typeof err === 'object') {
        err._retryCount = attempt;
      }
      if (isNonRetryableError(err) || attempt > 0 || !isRetryable503(err)) {
        throw err;
      }
      const backoffMs = 1000 + Math.floor(Math.random() * 501);
      const leftAfterCall = totalBudgetMs - (Date.now() - startedAt);
      if (leftAfterCall <= backoffMs + 100) {
        throw err;
      }
      await sleep(backoffMs);
    }
  }
  throw lastErr;
}

function sendJson(res, statusCode, payload, extraHeaders, req, envOverride) {
  const cors = resolveCorsHeaders(req, envOverride);
  const mergedHeaders = { ...cors.headers, ...(extraHeaders || {}) };
  if (typeof res.setHeader === 'function') {
    for (const [k, v] of Object.entries(mergedHeaders)) {
      res.setHeader(k, v);
    }
  }
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  if (typeof res.writeHead === 'function') {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      ...mergedHeaders,
    });
  }
  return res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req && req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return { ok: true, body: req.body };
    }
    const rawStr = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    if (!rawStr.trim()) {
      return { ok: true, body: {} };
    }
    try {
      return { ok: true, body: JSON.parse(rawStr) };
    } catch {
      return { ok: false, status: 400, error: 'تعذّر قراءة بيانات الطلب.' };
    }
  }

  if (!req || typeof req.on !== 'function') {
    return { ok: true, body: {} };
  }

  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        resolve({ ok: false, status: 413, error: 'حجم الطلب يتجاوز الحد المسموح.' });
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: true, body: {} });
        return;
      }
      try {
        resolve({ ok: true, body: JSON.parse(raw) });
      } catch {
        resolve({ ok: false, status: 400, error: 'تعذّر قراءة بيانات الطلب.' });
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, status: 400, error: 'تعذّر قراءة الطلب.' });
    });
  });
}

async function handleZadConfig(req, res, deps) {
  const env = (deps && deps.env) || process.env;
  const cors = resolveCorsHeaders(req, env);
  if (!cors.allowed) {
    return sendJson(res, 403, { error: 'Origin not allowed.', code: 'ORIGIN_NOT_ALLOWED' }, null, req, env);
  }
  const now = deps && typeof deps.now === 'function' ? deps.now : () => Date.now();
  const currentNow = now();
  const method = req && req.method ? String(req.method).toUpperCase() : 'GET';
  if (method === 'OPTIONS') {
    const optHeaders = { ...cors.headers, Allow: 'GET, HEAD, OPTIONS' };
    if (typeof res.setHeader === 'function') {
      for (const [k, v] of Object.entries(optHeaders)) {
        res.setHeader(k, v);
      }
    }
    if (typeof res.status === 'function' && typeof res.end === 'function') {
      return res.status(204).end();
    }
    if (typeof res.writeHead === 'function') res.writeHead(204, optHeaders);
    return res.end();
  }
  if (method !== 'GET' && method !== 'HEAD') {
    return sendJson(res, 405, { error: 'طريقة الطلب غير مدعومة.', code: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET, HEAD, OPTIONS' }, req, env);
  }

  const activeModel =
    process.env.ZAD_MODEL && process.env.ZAD_MODEL.trim() ? process.env.ZAD_MODEL.trim() : ZAD_MODEL;
  const keyFingerprint = getKeyFingerprint(deps);
  const cooldownKey = `${keyFingerprint}:${activeModel}`;
  const existingCooldown = upstreamCooldowns.get(cooldownKey);
  let cooldown = null;
  if (existingCooldown) {
    if (existingCooldown.until > currentNow) {
      cooldown = {
        code: existingCooldown.code,
        retryAfterSeconds: Math.max(1, Math.ceil((existingCooldown.until - currentNow) / 1000)),
        until: existingCooldown.until,
      };
    } else {
      upstreamCooldowns.delete(cooldownKey);
    }
  }

  const dailyTokenLimit =
    deps && Number.isFinite(Number(deps.dailyTokenLimit)) && Number(deps.dailyTokenLimit) > 0
      ? Math.round(Number(deps.dailyTokenLimit))
      : getDailyTokenLimit();
  const resetAt = ZadUsage.getNextPacificMidnightMs(currentNow);
  const rootDir = deps && deps.rootDir;
  const apkInfo = resolveApkDownloadUrl({ env, rootDir });
  const apkVersion = apkInfo.url
    ? await resolvePublishedApkVersion({
        env,
        rootDir,
        info: apkInfo,
        fetchImpl: deps && 'fetchImpl' in deps ? deps.fetchImpl : undefined,
        now,
      })
    : '';

  const modelTag = crypto.createHash('sha256').update(activeModel).digest('hex').slice(0, 8);
  return sendJson(
    res,
    200,
    {
      name: 'زاد',
      welcomeMessage: ZAD_WELCOME_MESSAGE,
      quickPrompts: ZAD_QUICK_PROMPTS,
      dailyTokenLimit,
      resetAt,
      resetTimezone: ZadUsage.RESET_TIMEZONE,
      cooldown,
      modelTag,
      apkUrl: apkInfo.url,
      apkFilename: apkInfo.filename,
      apkVersion: apkVersion || '',
    },
    { 'Cache-Control': 'no-store' },
    req,
    env
  );
}

async function handleApkDownload(req, res, deps) {
  const env = (deps && deps.env) || process.env;
  const cors = resolveCorsHeaders(req, env);
  if (!cors.allowed) {
    return sendJson(res, 403, { error: 'Origin not allowed.', code: 'ORIGIN_NOT_ALLOWED' }, null, req, env);
  }
  const method = req && req.method ? String(req.method).toUpperCase() : 'GET';
  if (method === 'OPTIONS') {
    const optHeaders = { ...cors.headers, Allow: 'GET, HEAD, OPTIONS' };
    if (typeof res.setHeader === 'function') {
      for (const [k, v] of Object.entries(optHeaders)) {
        res.setHeader(k, v);
      }
    }
    if (typeof res.status === 'function' && typeof res.end === 'function') {
      return res.status(204).end();
    }
    if (typeof res.writeHead === 'function') res.writeHead(204, optHeaders);
    return res.end();
  }
  if (method !== 'GET' && method !== 'HEAD') {
    return sendJson(res, 405, { error: 'طريقة الطلب غير مدعومة.', code: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET, HEAD, OPTIONS' }, req, env);
  }
  const info = resolveApkDownloadUrl({
    env,
    rootDir: deps && deps.rootDir,
  });

  let format = req && req.query && req.query.format ? String(req.query.format) : '';
  if (!format && req && req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      format = parsed.searchParams.get('format') || '';
    } catch {}
  }

  if (format === 'json') {
    const publishedVersion = info.url
      ? await resolvePublishedApkVersion({
          env,
          rootDir: deps && deps.rootDir,
          info,
          fetchImpl: deps && 'fetchImpl' in deps ? deps.fetchImpl : undefined,
          now: deps && deps.now,
        })
      : '';
    return sendJson(
      res,
      200,
      {
        available: Boolean(info.url),
        url: info.url,
        source: info.source,
        filename: info.filename,
        version: publishedVersion || '',
      },
      { 'Cache-Control': 'no-store' },
      req,
      env
    );
  }

  if (!info.url) {
    return sendJson(res, 404, {
      available: false,
      error: 'ملف APK غير متاح للتنزيل المباشر بعد.',
      code: 'APK_NOT_CONFIGURED',
    }, null, req, env);
  }

  let targetUrl = info.url;
  let cacheControl = 'no-cache';

  if (info.source === 'github_private_release') {
    try {
      const signedUrl = await resolvePrivateReleaseSignedUrl({
        owner: info.owner,
        slug: info.slug,
        filename: info.filename,
        token: env && typeof env.HASSANA_GITHUB_TOKEN === 'string' ? env.HASSANA_GITHUB_TOKEN.trim() : '',
        fetchImpl: deps && deps.fetchImpl,
      });
      if (!signedUrl) {
        return sendJson(res, 502, {
          available: false,
          error: 'تعذّر تجهيز رابط تنزيل APK من الإصدار الخاص حاليًا.',
          code: 'APK_UPSTREAM_ERROR',
        }, null, req, env);
      }
      targetUrl = signedUrl;
      cacheControl = 'no-store';
    } catch {
      return sendJson(res, 502, {
        available: false,
        error: 'تعذّر الاتصال بخادم الإصدارات حاليًا.',
        code: 'APK_UPSTREAM_ERROR',
      }, null, req, env);
    }
  }

  if (typeof res.setHeader === 'function') {
    for (const [k, v] of Object.entries(cors.headers)) {
      res.setHeader(k, v);
    }
    res.setHeader('Location', targetUrl);
    res.setHeader('Cache-Control', cacheControl);
  }
  if (typeof res.status === 'function' && typeof res.end === 'function') {
    return res.status(302).end();
  }
  if (typeof res.writeHead === 'function') {
    res.writeHead(302, {
      ...cors.headers,
      Location: targetUrl,
      'Cache-Control': cacheControl,
    });
  }
  return res.end();
}

async function handleZadChat(req, res, deps) {
  const env = (deps && deps.env) || process.env;
  const cors = resolveCorsHeaders(req, env);
  if (!cors.allowed) {
    return sendJson(res, 403, { error: 'Origin not allowed.', code: 'ORIGIN_NOT_ALLOWED' }, null, req, env);
  }
  const now = deps && typeof deps.now === 'function' ? deps.now : () => Date.now();
  const startedAt = now();
  const method = req && req.method ? String(req.method).toUpperCase() : 'POST';
  if (method === 'OPTIONS') {
    const optHeaders = { ...cors.headers, Allow: 'POST, OPTIONS' };
    if (typeof res.setHeader === 'function') {
      for (const [k, v] of Object.entries(optHeaders)) {
        res.setHeader(k, v);
      }
    }
    if (typeof res.status === 'function' && typeof res.end === 'function') {
      return res.status(204).end();
    }
    if (typeof res.writeHead === 'function') res.writeHead(204, optHeaders);
    return res.end();
  }
  if (method !== 'POST') {
    return sendJson(res, 405, { error: 'طريقة الطلب غير مدعومة.', code: 'METHOD_NOT_ALLOWED' }, { Allow: 'POST, OPTIONS' }, req, env);
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    return sendJson(res, parsed.status, { error: parsed.error, code: 'INVALID_REQUEST' }, null, req, env);
  }

  const check = validateChatRequest(parsed.body);
  if (!check.ok) {
    return sendJson(res, check.status, { error: check.error, code: 'INVALID_REQUEST' }, null, req, env);
  }

  const userId = ZadHistory.sanitizeUserId(parsed.body && parsed.body.userId);
  if (!userId) {
    return sendJson(res, 400, { error: 'معرّف المستخدم غير صالح أو مفقود.', code: 'INVALID_USER_ID' }, null, req, env);
  }

  const headerReqId =
    req && req.headers
      ? req.headers['idempotency-key'] || req.headers['Idempotency-Key']
      : '';
  const requestId =
    normalizeRequestId(headerReqId) ||
    normalizeRequestId(parsed.body && parsed.body.requestId) ||
    '';

  const dailyTokenLimit =
    deps && Number.isFinite(Number(deps.dailyTokenLimit)) && Number(deps.dailyTokenLimit) > 0
      ? Math.round(Number(deps.dailyTokenLimit))
      : getDailyTokenLimit();
  const ipDailyTokenLimit =
    deps && Number.isFinite(Number(deps.ipDailyTokenLimit)) && Number(deps.ipDailyTokenLimit) > 0
      ? Math.round(Number(deps.ipDailyTokenLimit))
      : dailyTokenLimit * DEFAULT_IP_DAILY_TOKEN_FACTOR;
  const currentNow = now();
  const dayKey = ZadUsage.getPacificDayKey(currentNow);
  const resetAt = ZadUsage.getNextPacificMidnightMs(currentNow);

  const resolveClient = deps && typeof deps.getClient === 'function' ? deps.getClient : getAiClient;
  const activeModel =
    process.env.ZAD_MODEL && process.env.ZAD_MODEL.trim() ? process.env.ZAD_MODEL.trim() : ZAD_MODEL;
  const keyFingerprint = getKeyFingerprint(deps);
  const cooldownKey = `${keyFingerprint}:${activeModel}`;

  const existingCooldown = upstreamCooldowns.get(cooldownKey);
  if (existingCooldown) {
    if (existingCooldown.until > now()) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existingCooldown.until - now()) / 1000));
      console.warn(
        JSON.stringify({
          event: 'zad_chat_cooldown',
          requestId: requestId || undefined,
          status: 429,
          code: existingCooldown.code,
          source: 'zad_limiter',
          retryAfterSeconds,
          durationMs: now() - startedAt,
        })
      );
      return sendJson(
        res,
        429,
        {
          error: existingCooldown.error,
          code: existingCooldown.code,
          source: 'zad_limiter',
          retryAfterSeconds,
          resetAt,
          dailyTokenLimit,
        },
        { 'Retry-After': String(retryAfterSeconds) },
        req,
        env
      );
    }
    upstreamCooldowns.delete(cooldownKey);
  }

  const ipHash = getClientIpHash(req);
  if (ipHash) {
    const prevHits = ipRequestWindows.get(ipHash) || [];
    const recentHits = prevHits.filter((ts) => currentNow - ts < IP_WINDOW_MS);
    if (recentHits.length >= IP_MAX_REQUESTS_PER_WINDOW) {
      const oldest = recentHits[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + IP_WINDOW_MS - currentNow) / 1000));
      ipRequestWindows.set(ipHash, recentHits);
      return sendJson(
        res,
        429,
        {
          error: 'تم تجاوز الحد المؤقت للطلبات. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.',
          code: 'IP_RATE_LIMIT',
          source: 'zad_limiter',
          retryAfterSeconds,
          resetAt,
          dailyTokenLimit,
        },
        { 'Retry-After': String(retryAfterSeconds) },
        req,
        env
      );
    }
    recentHits.push(currentNow);
    ipRequestWindows.set(ipHash, recentHits);

    const ipUsageKey = `${cooldownKey}:${dayKey}:${ipHash}`;
    if ((ipDailyUsage.get(ipUsageKey) || 0) >= ipDailyTokenLimit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now()) / 1000));
      return sendJson(
        res,
        429,
        {
          error: 'تم استهلاك الحد اليومي المتاح من التوكنز. يرجى الانتظار حتى يتجدد الحد اليومي.',
          code: 'IP_DAILY_LIMIT',
          source: 'zad_limiter',
          retryAfterSeconds,
          resetAt,
          dailyTokenLimit,
        },
        { 'Retry-After': String(retryAfterSeconds) },
        req,
        env
      );
    }
  }

  const userUsageKey = `${cooldownKey}:${dayKey}:${userId}`;
  const usedSoFar = userDailyUsage.get(userUsageKey) || 0;
  if (usedSoFar >= dailyTokenLimit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now()) / 1000));
    return sendJson(
      res,
      429,
      {
        error: 'تم استهلاك الحد اليومي المتاح من التوكنز. يرجى الانتظار حتى يتجدد الحد اليومي.',
        code: 'USER_DAILY_LIMIT',
        source: 'zad_limiter',
        retryAfterSeconds,
        resetAt,
        dailyTokenLimit,
      },
      { 'Retry-After': String(retryAfterSeconds) },
      req,
      env
    );
  }

  const dedupeKey = requestId ? `${cooldownKey}:${requestId}` : '';

  const executeChat = async () => {
    try {
      const ai = resolveClient();
      const contents = buildGeminiContents(check.history, check.message);
      const response = await generateWithRetry(
        ai,
        {
          model: activeModel,
          contents,
          config: {
            systemInstruction: ZAD_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            maxOutputTokens: 2048,
          },
        },
        {
          sleep: deps && deps.sleep,
          timeoutMs: deps && deps.timeoutMs,
          totalTimeoutMs: deps && deps.totalTimeoutMs,
        }
      );

      const reply = typeof response.text === 'string' ? response.text.trim() : '';
      if (!reply) {
        return {
          status: 502,
          payload: {
            error: 'لم يصل رد واضح من مساعد زاد. يرجى المحاولة مرة أخرى.',
            code: 'EMPTY_RESPONSE',
            source: 'gemini',
          },
        };
      }

      const usage = extractUsageMetadata(response);
      if (usage.totalTokens > 0) {
        userDailyUsage.set(userUsageKey, (userDailyUsage.get(userUsageKey) || 0) + usage.totalTokens);
        if (ipHash) {
          const ipUsageKey = `${cooldownKey}:${dayKey}:${ipHash}`;
          ipDailyUsage.set(ipUsageKey, (ipDailyUsage.get(ipUsageKey) || 0) + usage.totalTokens);
        }
      }

      return {
        status: 200,
        payload: {
          reply,
          usage,
          dailyTokenLimit,
          resetAt,
        },
      };
    } catch (err) {
      const mapped = mapGeminiError(err);
      const retryCount = err && typeof err._retryCount === 'number' ? err._retryCount : 0;
      const headers = {};
      const payload = {
        error: mapped.error,
        code: mapped.code,
        source: mapped.source,
        dailyTokenLimit,
        resetAt,
      };

      if (mapped.status === 429) {
        const retryAfterSeconds = mapped.retryAfterSeconds || DEFAULT_RATE_LIMIT_COOLDOWN_SECONDS;
        const cappedCooldown = Math.min(MAX_COOLDOWN_SECONDS, Math.max(1, retryAfterSeconds));
        upstreamCooldowns.set(cooldownKey, {
          until: now() + cappedCooldown * 1000,
          code: mapped.code,
          error: mapped.error,
        });
        payload.retryAfterSeconds = retryAfterSeconds;
        headers['Retry-After'] = String(retryAfterSeconds);
      }

      console.error(
        JSON.stringify({
          event: 'zad_chat_error',
          requestId: requestId || undefined,
          status: mapped.status,
          code: mapped.code,
          source: mapped.source,
          retryCount,
          retryAfterSeconds: payload.retryAfterSeconds,
          durationMs: now() - startedAt,
        })
      );

      return { status: mapped.status, payload, headers };
    }
  };

  let outcome;
  if (dedupeKey && inFlightRequests.has(dedupeKey)) {
    outcome = await inFlightRequests.get(dedupeKey);
  } else if (dedupeKey) {
    const promise = executeChat().finally(() => {
      inFlightRequests.delete(dedupeKey);
    });
    inFlightRequests.set(dedupeKey, promise);
    outcome = await promise;
  } else {
    outcome = await executeChat();
  }

  return sendJson(res, outcome.status, outcome.payload, outcome.headers, req, env);
}

module.exports = {
  resolveCorsHeaders,
  getClientIpHash,
  getAiClient,
  generateWithRetry,
  readJsonBody,
  sendJson,
  handleZadConfig,
  handleApkDownload,
  handleZadChat,
  resetZadServiceState,
};
