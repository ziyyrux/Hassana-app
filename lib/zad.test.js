const test = require('node:test');
const assert = require('node:assert/strict');

const {
  ZAD_MODEL,
  ZAD_WELCOME_MESSAGE,
  ZAD_REFUSAL_MESSAGE,
  ZAD_QUICK_PROMPTS,
  ZAD_APP_KNOWLEDGE,
  ZAD_SYSTEM_INSTRUCTION,
  MAX_MESSAGE_LENGTH,
  MAX_HISTORY_ITEMS,
  DEFAULT_DAILY_TOKEN_LIMIT,
  getDailyTokenLimit,
  extractUsageMetadata,
  normalizeHistory,
  normalizeRequestId,
  parseRetryAfterSeconds,
  validateChatRequest,
  buildGeminiContents,
  mapGeminiError,
} = require('./zad');

const { formatZadMarkup, escapeHtml, getDefaultFabPos, clampFabPos } = require('./zad-format');
const ZadHistory = require('./zad-history');
const ZadUsage = require('./zad-usage');

test('Zad identity, scope, and reliability rules are embedded in system instruction', () => {
  assert.equal(ZAD_MODEL, 'gemini-3.5-flash-lite');
  assert.ok(ZAD_WELCOME_MESSAGE.includes('زاد'));
  assert.ok(ZAD_WELCOME_MESSAGE.includes('مساعد حسنة'));
  assert.ok(ZAD_REFUSAL_MESSAGE.includes('الإسلام والقرآن الكريم والسنة النبوية والأذكار والأدعية'));
  assert.equal(ZAD_QUICK_PROMPTS.length, 6);
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('زاد'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('صحيح البخاري وصحيح مسلم'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('كتاب الدعوات'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('لا تخترع أرقامًا أبدًا'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('لا أعلم'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes(ZAD_REFUSAL_MESSAGE));
});

test('validateChatRequest validates empty, missing, overlong, and valid payloads', () => {
  assert.equal(validateChatRequest(null).ok, false);
  assert.equal(validateChatRequest({ message: '   ' }).ok, false);
  assert.equal(validateChatRequest({ message: 'أ'.repeat(MAX_MESSAGE_LENGTH + 1) }).ok, false);

  const valid = validateChatRequest({
    message: '  ما هو دعاء الاستخارة؟  ',
    history: [{ role: 'user', text: 'السلام عليكم' }],
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.message, 'ما هو دعاء الاستخارة؟');
  assert.equal(valid.history.length, 1);
});

test('normalizeHistory repairs consecutive turns, starts with user, caps items and 12000 chars', () => {
  const { MAX_HISTORY_CHARS } = require('./zad');
  assert.equal(MAX_HISTORY_CHARS, 12000);

  const raw = [
    null,
    { role: 'system', text: 'ignore' },
    { role: 'user', text: '  ' },
    { role: 'assistant', text: 'مقدمة نموذجية مرفوضة في البداية' },
    { role: 'user', text: 'سؤال أول' },
    { role: 'user', text: 'تفصيل السؤال الأول' },
    { role: 'model', text: 'جواب أول' },
    { role: 'assistant', text: 'تكملة الجواب الأول' },
    ...Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'model',
      text: `دور ${i}`,
    })),
  ];
  const out = normalizeHistory(raw);
  assert.ok(out.length <= MAX_HISTORY_ITEMS);
  assert.equal(out[0].role, 'user');
  for (let i = 1; i < out.length; i++) {
    assert.notEqual(out[i].role, out[i - 1].role);
  }

  const merged = normalizeHistory([
    { role: 'model', text: 'بداية يتيمة' },
    { role: 'user', text: 'أ' },
    { role: 'user', text: 'ب' },
    { role: 'assistant', text: 'ج' },
    { role: 'model', text: 'د' },
  ]);
  assert.deepEqual(merged, [
    { role: 'user', text: 'أ\nب' },
    { role: 'model', text: 'ج\nد' },
  ]);

  const huge = Array.from({ length: 10 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'model',
    text: 'س'.repeat(2500),
  }));
  const capped = normalizeHistory(huge);
  const totalLen = capped.reduce((s, t) => s + t.text.length, 0);
  assert.ok(totalLen <= 12000);
  assert.equal(capped[0].role, 'user');
});

test('buildGeminiContents appends the new user turn after history', () => {
  const contents = buildGeminiContents(
    [
      { role: 'user', text: 'أول سؤال' },
      { role: 'model', text: 'أول جواب' },
    ],
    'ثاني سؤال'
  );
  assert.equal(contents.length, 3);
  assert.deepEqual(contents[2], { role: 'user', parts: [{ text: 'ثاني سؤال' }] });
});

test('mapGeminiError maps missing key, invalid key, rate limit, unavailable, timeout (504), network, and fallback errors', () => {
  assert.equal(mapGeminiError(new Error('MISSING_API_KEY')).status, 503);
  assert.equal(mapGeminiError({ status: 403, message: 'PERMISSION_DENIED' }).status, 401);
  assert.equal(mapGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).status, 429);
  assert.equal(mapGeminiError({ status: 503, message: 'UNAVAILABLE' }).code, 'SERVICE_UNAVAILABLE');
  const timeoutErr = mapGeminiError(Object.assign(new Error('UPSTREAM_TIMEOUT'), { name: 'TimeoutError' }));
  assert.equal(timeoutErr.status, 504);
  assert.equal(timeoutErr.code, 'UPSTREAM_TIMEOUT');
  assert.equal(timeoutErr.error, 'استغرق الرد وقتًا أطول من المعتاد، حاول مرة أخرى بعد قليل.');
  assert.equal(mapGeminiError(new Error('fetch failed')).code, 'NETWORK_ERROR');
  assert.equal(mapGeminiError(new Error('unexpected failure')).status, 502);
});

test('formatZadMarkup escapes HTML and formats Quranic verses, citations, lists, and sources', () => {
  const unsafe = escapeHtml('<script>alert(1)</script>');
  assert.equal(unsafe, '&lt;script&gt;alert(1)&lt;/script&gt;');

  const formatted = formatZadMarkup(
    'قال الله تعالى: ﴿رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً﴾ [سورة البقرة: 201]\n«إنما الأعمال بالنيات» [صحيح البخاري، كتاب بدء الوحي — صحيح]\n\n**فائدة:**\n- داوم على الذكر.\n\nالمصادر والمراجع:\n- سورة البقرة: آية 201.'
  );
  assert.ok(formatted.includes('<span class="zq">﴿رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً﴾</span>'));
  assert.ok(formatted.includes('<span class="zref">[سورة البقرة: 201]</span>'));
  assert.ok(formatted.includes('<span class="zref">[صحيح البخاري، كتاب بدء الوحي — صحيح]</span>'));
  assert.ok(formatted.includes('<strong>فائدة:</strong>'));
  assert.ok(formatted.includes('<ul><li>'));
  assert.ok(formatted.includes('<div class="zsrc"><p class="zsrc-t">المصادر والمراجع</p>'));
  assert.ok(!formatted.includes('<script>'));
});

test('clampFabPos and getDefaultFabPos keep floating button safely inside viewport bounds', () => {
  const defMobile = getDefaultFabPos(390, 844);
  assert.equal(defMobile.x, 16);
  assert.equal(defMobile.y, 694);

  const defDesktop = getDefaultFabPos(1440, 900);
  assert.ok(defDesktop.x >= 420 && defDesktop.x <= 450);
  assert.equal(defDesktop.y, 750);

  const clampedOut = clampFabPos({ x: -100, y: 2000 }, 390, 844);
  assert.deepEqual(clampedOut, { x: 12, y: 694 });

  const preserved = clampFabPos({ x: 240, y: 310 }, 390, 844);
  assert.deepEqual(preserved, { x: 240, y: 310 });
});

const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const configHandler = require('../api/zad/config');
const chatHandler = require('../api/zad/chat');
const {
  getAiClient,
  generateWithRetry,
  handleZadChat,
  resetZadServiceState,
} = require('./zad-service');
const { buildStaticDist } = require('../scripts/build');

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    ended: false,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      this.ended = true;
      return this;
    },
    end(chunk) {
      if (chunk !== undefined && this.body === null) {
        try {
          this.body = JSON.parse(String(chunk));
        } catch {
          this.body = String(chunk);
        }
      }
      this.ended = true;
      return this;
    },
  };
}

test('Vercel serverless /api/zad/config returns config with token limit, resetAt, and rejects POST', async () => {
  resetZadServiceState();
  const getRes = createMockRes();
  await configHandler({ method: 'GET' }, getRes);
  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.body.name, 'زاد');
  assert.equal(getRes.body.quickPrompts.length, 6);
  assert.equal(getRes.body.dailyTokenLimit, DEFAULT_DAILY_TOKEN_LIMIT);
  assert.ok(Number.isFinite(getRes.body.resetAt) && getRes.body.resetAt > Date.now());
  assert.equal(getRes.body.cooldown, null);

  const postRes = createMockRes();
  await configHandler({ method: 'POST' }, postRes);
  assert.equal(postRes.statusCode, 405);
  assert.equal(postRes.body.code, 'METHOD_NOT_ALLOWED');
});

test('Vercel serverless /api/zad/chat validates method, body, userId, and missing API key cleanly', async () => {
  resetZadServiceState();
  const getRes = createMockRes();
  await chatHandler({ method: 'GET' }, getRes);
  assert.equal(getRes.statusCode, 405);

  const badJsonReq = Readable.from(['{invalid json']);
  badJsonReq.method = 'POST';
  const badJsonRes = createMockRes();
  await chatHandler(badJsonReq, badJsonRes);
  assert.equal(badJsonRes.statusCode, 400);
  assert.equal(badJsonRes.body.code, 'INVALID_REQUEST');

  const emptyReq = { method: 'POST', body: { message: '   ', userId: 'u_valid_1' } };
  const emptyRes = createMockRes();
  await chatHandler(emptyReq, emptyRes);
  assert.equal(emptyRes.statusCode, 400);

  const missingUidReq = { method: 'POST', body: { message: 'ما هو دعاء الاستخارة؟' } };
  const missingUidRes = createMockRes();
  await chatHandler(missingUidReq, missingUidRes);
  assert.equal(missingUidRes.statusCode, 400);
  assert.equal(missingUidRes.body.code, 'INVALID_USER_ID');

  const badUidReq = { method: 'POST', body: { message: 'ما هو دعاء الاستخارة؟', userId: 'bad user id !' } };
  const badUidRes = createMockRes();
  await chatHandler(badUidReq, badUidRes);
  assert.equal(badUidRes.statusCode, 400);
  assert.equal(badUidRes.body.code, 'INVALID_USER_ID');

  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const noKeyReq = { method: 'POST', body: { message: 'ما هو دعاء الاستخارة؟', userId: 'u_valid_1' } };
    const noKeyRes = createMockRes();
    await chatHandler(noKeyReq, noKeyRes);
    assert.equal(noKeyRes.statusCode, 503);
    assert.equal(noKeyRes.body.code, 'MISSING_API_KEY');
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('handleZadChat invokes Gemini client with Zad system instruction, maxOutputTokens, and returns reply', async () => {
  resetZadServiceState();
  let capturedParams = null;
  const mockClient = {
    models: {
      async generateContent(params) {
        capturedParams = params;
        return { text: 'وعليكم السلام ورحمة الله وبركاته 🌿' };
      },
    },
  };

  const rawBodyReq = Readable.from([
    JSON.stringify({
      message: 'ما هي أذكار الصباح؟',
      userId: 'u_valid_chat',
      history: [
        { role: 'user', text: 'السلام عليكم' },
        { role: 'assistant', text: 'وعليكم السلام' },
      ],
    }),
  ]);
  rawBodyReq.method = 'POST';
  const res = createMockRes();

  await handleZadChat(rawBodyReq, res, { getClient: () => mockClient });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.reply, 'وعليكم السلام ورحمة الله وبركاته 🌿');
  assert.equal(capturedParams.model, ZAD_MODEL);
  assert.equal(capturedParams.contents.length, 3);
  assert.equal(capturedParams.config.systemInstruction, ZAD_SYSTEM_INSTRUCTION);
  assert.equal(capturedParams.config.maxOutputTokens, 2048);
});

test('buildStaticDist creates complete Vercel dist directory with root, sw, formatter, history, usage, and Zad logo', () => {
  const rootDir = path.resolve(__dirname, '..');
  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'index.html')));
  assert.ok(fs.existsSync(path.join(distDir, 'sw.js')));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-format.js')));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-history.js')));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-usage.js')));
  assert.ok(
    fs.existsSync(
      path.join(distDir, 'assets', 'aistudio', 'file_00000000ab4c81f4a4f16195c38363ee_a5eaba5d.png')
    )
  );
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
  assert.equal(vercelCfg.outputDirectory, 'dist');
});

test('parseRetryAfterSeconds and mapGeminiError classify Google Free Tier 20 RPD quota cleanly', () => {
  const realGoogleErr = {
    status: 429,
    message:
      '{"error":{"code":429,"message":"You exceeded your current quota... Please retry in 11h34m46.100851308s.","status":"RESOURCE_EXHAUSTED","details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier","quotaValue":"20"},{"@type":"type.googleapis.com/google.rpc.RetryInfo","retryDelay":"41686s"}]}}',
  };

  assert.equal(parseRetryAfterSeconds(realGoogleErr), 41686);
  const mapped = mapGeminiError(realGoogleErr);
  assert.equal(mapped.status, 429);
  assert.equal(mapped.code, 'QUOTA_EXHAUSTED');
  assert.equal(mapped.source, 'gemini');
  assert.equal(mapped.retryAfterSeconds, 41686);
  assert.ok(mapped.error.includes('الحد اليومي'));
  assert.ok(!/Secrets|Settings|API|Free Tier|مفتاح/i.test(mapped.error));
  assert.ok(!/Secrets|Settings|API|مفتاح/i.test(mapGeminiError(new Error('MISSING_API_KEY')).error));
  assert.ok(!/Secrets|Settings|API|مفتاح/i.test(mapGeminiError({ status: 401, message: 'API_KEY_INVALID' }).error));

  assert.equal(
    parseRetryAfterSeconds({ headers: { get: (k) => (k === 'retry-after' ? '42' : null) }, message: '' }),
    42
  );
  assert.equal(
    parseRetryAfterSeconds({ message: 'Please retry in 2m15.2s.' }),
    136
  );
  assert.equal(normalizeRequestId('req_123-abc.456'), 'req_123-abc.456');
  assert.equal(normalizeRequestId('bad id with spaces!'), '');
});

test('getAiClient trims API key, sets 25s timeout, and disables SDK internal retry storm (attempts=1)', () => {
  resetZadServiceState();
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '  test-key-with-whitespace \n';
  try {
    const client = getAiClient();
    assert.equal(client.apiClient.getApiKey(), 'test-key-with-whitespace');
    const httpOpts = client.apiClient.clientOptions.httpOptions;
    assert.equal(httpOpts.retryOptions.attempts, 1);
    assert.equal(httpOpts.timeout, 25000);
  } finally {
    resetZadServiceState();
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
  }
});

test('generateWithRetry never retries 4xx/RESOURCE_EXHAUSTED, uses 1000-1500ms backoff for 503, and enforces 504 UPSTREAM_TIMEOUT', async () => {
  let calls429 = 0;
  const mock429 = {
    models: {
      async generateContent() {
        calls429++;
        const err = new Error('RESOURCE_EXHAUSTED');
        err.status = 429;
        throw err;
      },
    },
  };
  await assert.rejects(() => generateWithRetry(mock429, {}, { sleep: async () => {} }));
  assert.equal(calls429, 1);

  let calls503 = 0;
  const sleepDurations = [];
  const mock503 = {
    models: {
      async generateContent() {
        calls503++;
        if (calls503 === 1) {
          const err = new Error('UNAVAILABLE');
          err.status = 503;
          throw err;
        }
        return { text: 'تمت الإجابة' };
      },
    },
  };
  const ok = await generateWithRetry(mock503, {}, {
    sleep: async (ms) => {
      sleepDurations.push(ms);
    },
  });
  assert.equal(calls503, 2);
  assert.equal(ok.text, 'تمت الإجابة');
  assert.equal(sleepDurations.length, 1);
  assert.ok(sleepDurations[0] >= 1000 && sleepDurations[0] <= 1500);

  resetZadServiceState();
  const slowClient = {
    models: {
      generateContent() {
        return new Promise((resolve) => setTimeout(() => resolve({ text: 'late' }), 200));
      },
    },
  };
  const slowRes = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال بطيء', userId: 'u_timeout' } },
    slowRes,
    { getClient: () => slowClient, keyFingerprint: 'fp-timeout', timeoutMs: 25, totalTimeoutMs: 40 }
  );
  assert.equal(slowRes.statusCode, 504);
  assert.equal(slowRes.body.code, 'UPSTREAM_TIMEOUT');

  resetZadServiceState();
  const abortWrappedClient = {
    models: {
      generateContent({ config }) {
        return new Promise((_, reject) => {
          config.abortSignal.addEventListener('abort', () => {
            reject(new Error('Wrapped SDK cancel'));
          });
        });
      },
    },
  };
  const abortRes = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال معلق', userId: 'u_abort_wrap' } },
    abortRes,
    { getClient: () => abortWrappedClient, keyFingerprint: 'fp-abort-wrap', timeoutMs: 25, totalTimeoutMs: 40 }
  );
  assert.equal(abortRes.statusCode, 504);
  assert.equal(abortRes.body.code, 'UPSTREAM_TIMEOUT');
});

test('handleZadChat deduplicates concurrent in-flight requestId calls', async () => {
  resetZadServiceState();
  let upstreamCalls = 0;
  const mockClient = {
    models: {
      async generateContent() {
        upstreamCalls++;
        await new Promise((r) => setTimeout(r, 25));
        return { text: 'جواب موحد' };
      },
    },
  };

  const makeReq = () => ({
    method: 'POST',
    headers: { 'idempotency-key': 'dup-req-001' },
    body: { message: 'ما فضل الذكر؟', history: [], userId: 'u_dedupe' },
  });

  const res1 = createMockRes();
  const res2 = createMockRes();
  await Promise.all([
    handleZadChat(makeReq(), res1, { getClient: () => mockClient, keyFingerprint: 'fp-dedupe' }),
    handleZadChat(makeReq(), res2, { getClient: () => mockClient, keyFingerprint: 'fp-dedupe' }),
  ]);

  assert.equal(upstreamCalls, 1);
  assert.equal(res1.statusCode, 200);
  assert.equal(res2.statusCode, 200);
  assert.equal(res1.body.reply, 'جواب موحد');
  assert.equal(res2.body.reply, 'جواب موحد');
});

test('handleZadChat enforces Retry-After cooldown after 429 and resets when API key fingerprint changes', async () => {
  resetZadServiceState();
  let clock = 1_000_000;
  let upstreamCalls = 0;

  const failingClient = {
    models: {
      async generateContent() {
        upstreamCalls++;
        const err = new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"},{"retryDelay":"120s"}]}}');
        err.status = 429;
        throw err;
      },
    },
  };
  const workingClient = {
    models: {
      async generateContent() {
        upstreamCalls++;
        return { text: 'تم التبديل بنجاح' };
      },
    },
  };

  const r1 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ١', userId: 'u_cool' } },
    r1,
    { getClient: () => failingClient, keyFingerprint: 'key-old', now: () => clock }
  );
  assert.equal(r1.statusCode, 429);
  assert.equal(r1.body.code, 'QUOTA_EXHAUSTED');
  assert.equal(r1.body.source, 'gemini');
  assert.equal(r1.body.retryAfterSeconds, 120);
  assert.equal(r1.headers['Retry-After'], '120');
  assert.equal(upstreamCalls, 1);

  clock += 30_000;
  const r2 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٢', userId: 'u_cool' } },
    r2,
    { getClient: () => failingClient, keyFingerprint: 'key-old', now: () => clock }
  );
  assert.equal(r2.statusCode, 429);
  assert.equal(r2.body.source, 'zad_limiter');
  assert.equal(r2.body.retryAfterSeconds, 90);
  assert.equal(r2.headers['Retry-After'], '90');
  assert.equal(upstreamCalls, 1);

  const r3 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٣', userId: 'u_cool' } },
    r3,
    { getClient: () => workingClient, keyFingerprint: 'key-new', now: () => clock }
  );
  assert.equal(r3.statusCode, 200);
  assert.equal(r3.body.reply, 'تم التبديل بنجاح');
  assert.equal(upstreamCalls, 2);
});

test('Zad embeds Hassana application knowledge base and strict dual-domain contextual intent rules', () => {
  assert.ok(ZAD_APP_KNOWLEDGE.includes('فاستبقوا الخيرات'));
  assert.ok(ZAD_APP_KNOWLEDGE.includes('ختمة القرآن'));
  assert.ok(ZAD_APP_KNOWLEDGE.includes('114 سورة'));
  assert.ok(ZAD_APP_KNOWLEDGE.includes('المسبحة'));
  assert.ok(ZAD_APP_KNOWLEDGE.includes('التقويم الهجري'));
  assert.ok(ZAD_APP_KNOWLEDGE.includes('مواقيت الصلاة'));
  assert.ok(ZAD_APP_KNOWLEDGE.includes('لا يوجد إعداد لتغيير لغة الواجهة'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes(ZAD_APP_KNOWLEDGE));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('كيف أستخدم المسبحة'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('كيف أبرمج تطبيق مسبحة'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('How do I change the app language?'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('How do I implement language switching in JavaScript?'));
  assert.ok(ZAD_REFUSAL_MESSAGE.includes('تطبيق حسنة'));
});

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
  };
}

test('ZadHistory generates meaningful titles, strips greetings, and truncates cleanly', () => {
  assert.equal(ZadHistory.generateConversationTitle('   '), ZadHistory.DEFAULT_CONVERSATION_TITLE);
  assert.equal(
    ZadHistory.generateConversationTitle('السلام عليكم ورحمة الله وبركاته يا زاد، كيف أصلي صلاة الاستخارة؟'),
    'كيف أصلي صلاة الاستخارة؟'
  );
  const longTitle = ZadHistory.generateConversationTitle(
    'من فضلك ما هو فضل قراءة سورة الكهف يوم الجمعة وما الآيات المستحب تدبرها في الصباح والمساء؟'
  );
  assert.ok(longTitle.endsWith('…'));
  assert.ok(longTitle.length <= 44);
});

test('ZadHistory persists per-user isolated conversations, migrates legacy messages, and supports delete/clear', () => {
  const storage = createMemoryStorage({
    zad_msgs: [
      { role: 'user', text: 'السلام عليكم، ما هي أذكار الصباح؟' },
      { role: 'model', text: 'أذكار الصباح تشمل آية الكرسي والمعوذات.' },
    ],
  });

  const userA = ZadHistory.getOrCreateUserId(storage);
  assert.ok(userA.startsWith('u_'));
  assert.equal(ZadHistory.getOrCreateUserId(storage), userA);

  let storeA = ZadHistory.loadStore(storage, userA, 1000);
  assert.equal(storeA.conversations.length, 1);
  assert.equal(storeA.conversations[0].title, 'ما هي أذكار الصباح؟');
  const conv1Id = storeA.activeId;

  // Start a fresh second conversation -> context must be strictly isolated
  storeA = ZadHistory.createConversation(storeA, 2000);
  const conv2Id = storeA.activeId;
  assert.notEqual(conv2Id, conv1Id);
  assert.deepEqual(ZadHistory.getConversationMessages(storeA, conv2Id), []);

  storeA = ZadHistory.appendMessage(storeA, conv2Id, { role: 'user', text: 'كيف أستخدم المسبحة في حسنة؟' }, 2100);
  storeA = ZadHistory.appendMessage(storeA, conv2Id, { role: 'model', text: 'افتح تبويب المسبحة بالأسفل.' }, 2200);
  ZadHistory.saveStore(storage, userA, storeA, 2200);

  // Re-load from storage as if after page refresh
  const reloaded = ZadHistory.loadStore(storage, userA, 3000);
  assert.equal(reloaded.conversations.length, 2);
  assert.equal(reloaded.activeId, conv2Id);

  // Reopen first conversation -> exact isolated messages restored
  const switched = ZadHistory.selectConversation(reloaded, conv1Id, 3100);
  assert.equal(switched.activeId, conv1Id);
  assert.equal(ZadHistory.getConversationMessages(switched, conv1Id).length, 2);
  assert.equal(ZadHistory.getConversationMessages(switched, conv1Id)[0].text, 'السلام عليكم، ما هي أذكار الصباح؟');
  assert.equal(ZadHistory.getConversationMessages(switched, conv2Id)[0].text, 'كيف أستخدم المسبحة في حسنة؟');

  // Different user ID is isolated from userA (note: empty store for userB ignores already-migrated or keeps separate key)
  const storeB = ZadHistory.saveStore(storage, 'u_other_user', ZadHistory.clearHistory(), 3200);
  assert.equal(storeB.conversations.length, 0);
  assert.equal(ZadHistory.loadStore(storage, userA, 3300).conversations.length, 2);

  // Delete single conversation
  const afterDel = ZadHistory.deleteConversation(switched, conv1Id, 3400);
  assert.equal(afterDel.conversations.length, 1);
  assert.equal(afterDel.activeId, conv2Id);

  // Clear entire history
  const cleared = ZadHistory.clearHistory();
  ZadHistory.saveStore(storage, userA, cleared, 3500);
  assert.equal(ZadHistory.loadStore(storage, userA, 3600).conversations.length, 0);
});

test('extractUsageMetadata normalizes Gemini token counts accurately', () => {
  const full = extractUsageMetadata({
    usageMetadata: {
      promptTokenCount: 4100,
      candidatesTokenCount: 620,
      thoughtsTokenCount: 80,
      totalTokenCount: 4800,
    },
  });
  assert.deepEqual(full, {
    promptTokens: 4100,
    candidatesTokens: 620,
    thoughtsTokens: 80,
    totalTokens: 4800,
  });

  const computedTotal = extractUsageMetadata({
    usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 150 },
  });
  assert.equal(computedTotal.totalTokens, 450);
  assert.equal(extractUsageMetadata({}).totalTokens, 0);
});

test('ZadUsage tracks daily remaining tokens, computes Pacific midnight reset, and resets on new day', () => {
  const storage = createMemoryStorage();
  // 2026-11-26T14:58:30-08:00 -> 2026-11-26T22:58:30Z (PST, UTC-8)
  const t1 = Date.parse('2026-11-26T22:58:30Z');
  assert.equal(ZadUsage.getPacificDayKey(t1), '2026-11-26');
  const nextMidnight = ZadUsage.getNextPacificMidnightMs(t1);
  // Next PT midnight is 2026-11-27T00:00:00-08:00 = 2026-11-27T08:00:00Z
  assert.equal(nextMidnight, Date.parse('2026-11-27T08:00:00Z'));

  let st = ZadUsage.loadUsage(storage, 'u_test', 10000, t1);
  assert.equal(ZadUsage.getUsageSummary(st, t1).remainingTokens, 10000);

  st = ZadUsage.recordUsage(st, { promptTokens: 3200, candidatesTokens: 800, totalTokens: 4000 }, 10000, t1 + 1000);
  ZadUsage.saveUsage(storage, 'u_test', st, t1 + 1000);

  const summary = ZadUsage.getUsageSummary(ZadUsage.loadUsage(storage, 'u_test', 10000, t1 + 2000), t1 + 2000);
  assert.equal(summary.remainingTokens, 6000);
  assert.equal(summary.percentRemaining, 60);
  assert.ok(ZadUsage.formatRemainingResetTime(summary.msUntilReset).includes('س'));

  // After Pacific midnight -> resets automatically to full quota
  const afterReset = nextMidnight + 5000;
  const resetSummary = ZadUsage.getUsageSummary(
    ZadUsage.loadUsage(storage, 'u_test', 10000, afterReset),
    afterReset
  );
  assert.equal(resetSummary.dayKey, '2026-11-27');
  assert.equal(resetSummary.remainingTokens, 10000);
  assert.equal(resetSummary.usedTokens, 0);

  // Stale upstream quota block clears when backend modelTag changes and reports cooldown: null
  const blocked = ZadUsage.recordUpstreamBlock(st, 3600, 'QUOTA_EXHAUSTED', t1 + 1500, 'old_tag');
  assert.equal(ZadUsage.getUsageSummary(blocked, t1 + 2000).isUpstreamDailyBlocked, true);
  const unblocked = ZadUsage.applyServerConfig(blocked, { cooldown: null, modelTag: 'new_tag', dailyTokenLimit: 10000 }, t1 + 2000);
  assert.equal(ZadUsage.getUsageSummary(unblocked, t1 + 2000).isUpstreamDailyBlocked, false);
});

test('handleZadChat returns usage metadata and enforces per-user daily token limit and IP sliding/daily limits on warm instances', async () => {
  resetZadServiceState();
  const clock = Date.parse('2026-11-26T22:00:00Z');
  let calls = 0;
  const mockClient = {
    models: {
      async generateContent() {
        calls++;
        return {
          text: 'جواب من زاد',
          usageMetadata: {
            promptTokenCount: 400,
            candidatesTokenCount: 200,
            totalTokenCount: 600,
          },
        };
      },
    },
  };

  const res1 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ١', userId: 'u_quota_test' } },
    res1,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, now: () => clock }
  );
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.usage.totalTokens, 600);
  assert.equal(res1.body.dailyTokenLimit, 500);
  assert.equal(calls, 1);

  const res2 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٢', userId: 'u_quota_test' } },
    res2,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, now: () => clock + 1000 }
  );
  assert.equal(res2.statusCode, 429);
  assert.equal(res2.body.code, 'USER_DAILY_LIMIT');
  assert.equal(calls, 1);

  const res3 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٣', userId: 'u_other' } },
    res3,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, now: () => clock + 2000 }
  );
  assert.equal(res3.statusCode, 200);
  assert.equal(calls, 2);

  const res4 = createMockRes();
  await handleZadChat(
    { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }, body: { message: 'سؤال ٤', userId: 'u_ip_1' } },
    res4,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, ipDailyTokenLimit: 600, now: () => clock + 3000 }
  );
  assert.equal(res4.statusCode, 200);
  const res5 = createMockRes();
  await handleZadChat(
    { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }, body: { message: 'سؤال ٥', userId: 'u_ip_2' } },
    res5,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, ipDailyTokenLimit: 600, now: () => clock + 4000 }
  );
  assert.equal(res5.statusCode, 429);
  assert.equal(res5.body.code, 'IP_DAILY_LIMIT');

  for (let i = 0; i < 20; i++) {
    const winRes = createMockRes();
    await handleZadChat(
      { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.77' }, body: { message: `سؤال ${i}`, userId: `u_win_${i}` } },
      winRes,
      { getClient: () => mockClient, keyFingerprint: 'fp-win', now: () => clock + 5000 + i }
    );
    assert.equal(winRes.statusCode, 200);
  }
  const winBlocked = createMockRes();
  await handleZadChat(
    { method: 'POST', headers: { 'x-forwarded-for': '198.51.100.77' }, body: { message: 'سؤال 21', userId: 'u_win_21' } },
    winBlocked,
    { getClient: () => mockClient, keyFingerprint: 'fp-win', now: () => clock + 6000 }
  );
  assert.equal(winBlocked.statusCode, 429);
  assert.equal(winBlocked.body.code, 'IP_RATE_LIMIT');
});

test('Zad endpoints enforce strict CORS origin allowlist, Vary: Origin, and Express security headers', async () => {
  const { handleZadConfig, handleApkDownload, getClientIpHash } = require('./zad-service');
  assert.equal(getClientIpHash({ headers: { 'x-forwarded-for': '203.0.113.10, 10.0.0.1' } }).length, 64);

  const optCfg = createMockRes();
  await handleZadConfig({ method: 'OPTIONS', headers: { origin: 'capacitor://localhost' } }, optCfg);
  assert.equal(optCfg.statusCode, 204);
  assert.equal(optCfg.headers['Access-Control-Allow-Origin'], 'capacitor://localhost');
  assert.equal(optCfg.headers.Vary, 'Origin');

  const getCfg = createMockRes();
  await handleZadConfig({ method: 'GET', headers: { origin: 'https://hassana-sandy.vercel.app' } }, getCfg);
  assert.equal(getCfg.statusCode, 200);
  assert.equal(getCfg.headers['Access-Control-Allow-Origin'], 'https://hassana-sandy.vercel.app');
  assert.equal(getCfg.headers.Vary, 'Origin');

  const noOriginCfg = createMockRes();
  await handleZadConfig({ method: 'GET' }, noOriginCfg);
  assert.equal(noOriginCfg.statusCode, 200);
  assert.equal(noOriginCfg.headers['Access-Control-Allow-Origin'], undefined);
  assert.equal(noOriginCfg.headers.Vary, 'Origin');

  const evilCfg = createMockRes();
  await handleZadConfig({ method: 'GET', headers: { origin: 'https://evil.example' } }, evilCfg);
  assert.equal(evilCfg.statusCode, 403);
  assert.equal(evilCfg.body.code, 'ORIGIN_NOT_ALLOWED');

  const evilChat = createMockRes();
  await handleZadChat({ method: 'POST', headers: { origin: 'https://evil.example' }, body: { message: 'test', userId: 'u_1' } }, evilChat);
  assert.equal(evilChat.statusCode, 403);

  const evilApk = createMockRes();
  await handleApkDownload({ method: 'GET', headers: { origin: 'https://evil.example', host: 'ais-dev.run.app' } }, evilApk);
  assert.equal(evilApk.statusCode, 403);

  const sameOriginChat = createMockRes();
  await handleZadConfig(
    { method: 'GET', headers: { origin: 'https://ais-dev-example.europe-west2.run.app', host: 'ais-dev-example.europe-west2.run.app' } },
    sameOriginChat
  );
  assert.equal(sameOriginChat.statusCode, 200);
  assert.equal(sameOriginChat.headers['Access-Control-Allow-Origin'], 'https://ais-dev-example.europe-west2.run.app');

  const customCors = createMockRes();
  await handleZadConfig(
    { method: 'GET', headers: { origin: 'https://preview.hassana.app' } },
    customCors,
    { env: { ZAD_ALLOWED_ORIGINS: 'https://preview.hassana.app, http://localhost:4000' } }
  );
  assert.equal(customCors.statusCode, 200);
  assert.equal(customCors.headers['Access-Control-Allow-Origin'], 'https://preview.hassana.app');

  const app = require('../server');
  assert.equal(app.get('x-powered-by'), false);
  const http = require('node:http');
  await new Promise((resolve, reject) => {
    const srv = http.createServer(app);
    srv.listen(0, '127.0.0.1', async () => {
      try {
        const { port } = srv.address();
        const r = await fetch(`http://127.0.0.1:${port}/api/zad/config`);
        assert.equal(r.status, 200);
        assert.equal(r.headers.get('x-powered-by'), null);
        assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
        assert.equal(r.headers.get('permissions-policy'), 'geolocation=(self), camera=(), microphone=()');
        resolve();
      } catch (e) {
        reject(e);
      } finally {
        srv.close();
      }
    });
  });
});

test('Static PWA manifest, icons, Capacitor config, and Android APK build helpers work cleanly', () => {
  const rootDir = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'public', 'manifest.json'), 'utf8'));
  assert.equal(manifest.name, 'حسنة – صدقة جارية');
  assert.equal(manifest.dir, 'rtl');
  assert.equal(manifest.icons.length, 3);
  for (const ic of manifest.icons) {
    assert.ok(fs.existsSync(path.join(rootDir, 'public', ic.src.replace(/^\//, ''))));
  }
  assert.ok(fs.existsSync(path.join(rootDir, 'public', 'icons', 'apple-touch-icon.png')));

  const capCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'capacitor.config.json'), 'utf8'));
  assert.equal(capCfg.appId, 'com.hassana.app');
  assert.equal(capCfg.webDir, 'dist');
  assert.equal(capCfg.server.androidScheme, 'https');

  const workflowPath = path.join(rootDir, '.github', 'workflows', 'build-apk.yml');
  assert.ok(fs.existsSync(workflowPath));
  const wf = fs.readFileSync(workflowPath, 'utf8');
  assert.ok(wf.includes('android-actions/setup-android@v4'));
  assert.ok(wf.includes('platform-tools'));
  assert.ok(wf.includes('platforms;android-34'));
  assert.ok(wf.includes('build-tools;34.0.0'));
  assert.ok(wf.includes('sdkmanager --licenses'));
  assert.ok(wf.includes('@capacitor/local-notifications@6'));
  assert.ok(!/npm install\s+--no-save[^\n]*@capacitor\/local-notifications/.test(wf));
  const packagesMatch = wf.match(/packages:\s*([^\n]+)/);
  assert.ok(packagesMatch);
  const packageTokens = packagesMatch[1].trim().split(/\s+/);
  assert.ok(!packageTokens.includes('tools'));
  assert.ok(wf.includes('assembleDebug'));
  assert.ok(wf.includes('Hassana-Android.apk'));

  assert.ok(capCfg.plugins && capCfg.plugins.LocalNotifications);
  assert.equal(capCfg.plugins.LocalNotifications.smallIcon, 'ic_stat_hassana');

  const {
    normalizeApiOrigin,
    injectApiOriginIntoHtml,
    patchAndroidManifestXml,
    prepareApkDist,
    configureAndroidProject,
  } = require('../scripts/build-apk');

  assert.equal(normalizeApiOrigin('https://hassana.vercel.app/api'), 'https://hassana.vercel.app');
  assert.equal(normalizeApiOrigin('javascript:alert(1)'), '');

  const injected = injectApiOriginIntoHtml(
    '<head><meta name="zad-api-origin" content=""></head>',
    'https://hassana.vercel.app/'
  );
  assert.ok(injected.includes('<meta name="zad-api-origin" content="https://hassana.vercel.app">'));

  const patchedManifest = patchAndroidManifestXml(
    '<manifest><application android:label="حسنة"></application></manifest>'
  );
  assert.ok(patchedManifest.includes('android.permission.ACCESS_FINE_LOCATION'));
  assert.ok(patchedManifest.includes('android.permission.ACCESS_COARSE_LOCATION'));
  assert.ok(patchedManifest.includes('android.permission.POST_NOTIFICATIONS'));
  assert.ok(patchedManifest.includes('android.permission.SCHEDULE_EXACT_ALARM'));
  assert.ok(patchedManifest.includes('android.permission.USE_EXACT_ALARM'));
  assert.ok(patchedManifest.includes('android.permission.RECEIVE_BOOT_COMPLETED'));
  assert.ok(patchedManifest.includes('android:supportsRtl="true"'));

  const tmpAndroidRoot = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'hassana-cap-check-'));
  try {
    const assetsDir = path.join(tmpAndroidRoot, 'android', 'app', 'src', 'main', 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.writeFileSync(path.join(assetsDir, 'capacitor.plugins.json'), '[]', 'utf8');
    assert.throws(() => configureAndroidProject(tmpAndroidRoot), /local-notifications/);
    fs.writeFileSync(
      path.join(assetsDir, 'capacitor.plugins.json'),
      JSON.stringify([{ pkg: '@capacitor/local-notifications' }]),
      'utf8'
    );
    configureAndroidProject(tmpAndroidRoot);
  } finally {
    fs.rmSync(tmpAndroidRoot, { recursive: true, force: true });
  }

  const indexSrc = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(indexSrc.includes('const stand=()=>zadIsNativeApp()||'));
  assert.ok(indexSrc.includes('cap.registerPlugin("LocalNotifications")'));

  const { distDir } = prepareApkDist(rootDir, 'https://hassana.vercel.app');
  assert.ok(fs.existsSync(path.join(distDir, 'manifest.json')));
  assert.ok(fs.existsSync(path.join(distDir, 'icons', 'icon-512.png')));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-notifications.js')));
  const distIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  assert.ok(distIndex.includes('content="https://hassana.vercel.app"'));
  // Restore clean relative dist for local web serving
  buildStaticDist(rootDir);
});

test('ZadNotifications normalizes settings, schedules prayer & daily reminders, and detects due web alerts', () => {
  const ZadNotifications = require('./zad-notifications');
  const storage = createMemoryStorage();

  const defaults = ZadNotifications.loadSettings(storage);
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.prayer.offsetMinutes, 0);

  const normalized = ZadNotifications.saveSettings(storage, {
    enabled: true,
    prayer: {
      enabled: true,
      offsetMinutes: 10,
      prayers: { fajr: true, dhuhr: false, asr: true, maghrib: true, isha: false },
    },
    morning: { enabled: true, time: '6:05' },
    evening: { enabled: true, time: '17:15' },
    sleep: { enabled: false, time: '99:99' },
    khetma: { enabled: true, time: '20:45' },
    fridaySalawat: { enabled: true, time: '10:00' },
  });
  assert.equal(normalized.prayer.offsetMinutes, 10);
  assert.equal(normalized.morning.time, '06:05');
  assert.equal(normalized.sleep.time, '22:30');
  assert.equal(normalized.khetma.time, '20:45');

  const reloaded = ZadNotifications.loadSettings(storage);
  assert.equal(reloaded.enabled, true);
  assert.equal(reloaded.prayer.prayers.dhuhr, false);

  // Friday Nov 27, 2026 at 04:00 local time
  const baseDate = new Date(2026, 10, 27, 4, 0, 0, 0);
  const getDayPrayers = (d) => {
    const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
    return {
      fajr: new Date(y, m, day, 5, 30, 0, 0).getTime(),
      sunrise: new Date(y, m, day, 6, 50, 0, 0).getTime(),
      dhuhr: new Date(y, m, day, 12, 10, 0, 0).getTime(),
      asr: new Date(y, m, day, 15, 20, 0, 0).getTime(),
      maghrib: new Date(y, m, day, 17, 45, 0, 0).getTime(),
      isha: new Date(y, m, day, 19, 10, 0, 0).getTime(),
    };
  };

  const plan = ZadNotifications.buildScheduledPlan({
    settings: reloaded,
    getDayPrayers,
    nowMs: baseDate.getTime(),
    daysAhead: 3,
  });

  // 3 days * 3 enabled prayers (fajr, asr, maghrib) = 9 prayer alerts + 4 daily/weekly reminders (morning, evening, khetma, fridaySalawat) = 13
  assert.equal(plan.length, 13);
  const firstPrayer = plan[0];
  assert.equal(firstPrayer.title, 'اقترب وقت صلاة الفجر');
  assert.ok(firstPrayer.body.includes('10 دقائق'));
  assert.equal(firstPrayer.schedule.at.getHours(), 5);
  assert.equal(firstPrayer.schedule.at.getMinutes(), 20); // 5:30 - 10m

  const fridayAlert = plan.find((n) => n.id === 2005);
  assert.ok(fridayAlert);
  assert.equal(fridayAlert.schedule.on.weekday, 6);

  // Due web check at 05:20:15 (10 min before Fajr)
  const sentMap = {};
  const dueAtFajrAlert = ZadNotifications.getDueWebNotifications({
    settings: reloaded,
    getDayPrayers,
    nowMs: new Date(2026, 10, 27, 5, 20, 15, 0).getTime(),
    sentMap,
  });
  assert.equal(dueAtFajrAlert.length, 1);
  assert.equal(dueAtFajrAlert[0].title, 'اقترب وقت صلاة الفجر');
  sentMap[dueAtFajrAlert[0].dedupeKey] = 1;
  assert.equal(
    ZadNotifications.getDueWebNotifications({
      settings: reloaded,
      getDayPrayers,
      nowMs: new Date(2026, 10, 27, 5, 20, 45, 0).getTime(),
      sentMap,
    }).length,
    0
  );

  // Due web check at 10:00:10 on Friday -> Friday Salawat
  const dueFriday = ZadNotifications.getDueWebNotifications({
    settings: reloaded,
    getDayPrayers,
    nowMs: new Date(2026, 10, 27, 10, 0, 10, 0).getTime(),
    sentMap,
  });
  assert.equal(dueFriday.length, 1);
  assert.ok(dueFriday[0].title.includes('يوم الجمعة'));
});

test('APK download resolution, /api/apk handler, and GitHub Release publishing work cleanly', async () => {
  const os = require('node:os');
  const rootDir = path.resolve(__dirname, '..');
  const {
    normalizeApkUrl,
    resolveApkDownloadUrl,
    injectApkUrlIntoHtml,
  } = require('./apk-config');
  const { handleApkDownload, handleZadConfig } = require('./zad-service');
  const { buildStaticDist } = require('../scripts/build');

  assert.equal(normalizeApkUrl('javascript:alert(1)'), '');
  assert.equal(normalizeApkUrl('//evil.example/a.apk'), '');
  assert.equal(normalizeApkUrl('/Hassana-Android.apk'), '/Hassana-Android.apk');
  assert.equal(
    normalizeApkUrl('https://github.com/ziad/Hassana-app/releases/latest/download/Hassana-Android.apk'),
    'https://github.com/ziad/Hassana-app/releases/latest/download/Hassana-Android.apk'
  );

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hassana-apk-test-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'public'), { recursive: true });

    const fromGitEnv = resolveApkDownloadUrl({
      rootDir: tmpRoot,
      env: {
        VERCEL_GIT_PROVIDER: 'github',
        VERCEL_GIT_REPO_OWNER: 'ziad',
        VERCEL_GIT_REPO_SLUG: 'Hassana-app',
      },
    });
    assert.equal(fromGitEnv.source, 'github_release');
    assert.equal(
      fromGitEnv.url,
      'https://github.com/ziad/Hassana-app/releases/latest/download/Hassana-Android.apk'
    );

    const fromExplicitEnv = resolveApkDownloadUrl({
      rootDir: tmpRoot,
      env: {
        HASSANA_APK_URL: 'https://cdn.example.com/Hassana-Android.apk',
        VERCEL_GIT_PROVIDER: 'github',
        VERCEL_GIT_REPO_OWNER: 'ziad',
        VERCEL_GIT_REPO_SLUG: 'Hassana-app',
      },
    });
    assert.equal(fromExplicitEnv.source, 'env');
    assert.equal(fromExplicitEnv.url, 'https://cdn.example.com/Hassana-Android.apk');

    const injected = injectApkUrlIntoHtml(
      '<head><meta name="hassana-apk-url" content=""></head>',
      fromGitEnv.url
    );
    assert.ok(injected.includes(`content="${fromGitEnv.url}"`));

    // Local public/Hassana-Android.apk detection
    fs.writeFileSync(path.join(tmpRoot, 'public', 'Hassana-Android.apk'), 'apk-bytes');
    const fromLocal = resolveApkDownloadUrl({ rootDir: tmpRoot, env: {} });
    assert.equal(fromLocal.source, 'local');
    assert.equal(fromLocal.url, '/Hassana-Android.apk');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // Test /api/apk?format=json, 302 redirect, and 404 when not configured
  const jsonRes = createMockRes();
  await handleApkDownload(
    { method: 'GET', url: '/api/apk?format=json' },
    jsonRes,
    {
      env: {
        VERCEL_GIT_PROVIDER: 'github',
        VERCEL_GIT_REPO_OWNER: 'ziad',
        VERCEL_GIT_REPO_SLUG: 'Hassana-app',
      },
      rootDir: os.tmpdir(),
    }
  );
  assert.equal(jsonRes.statusCode, 200);
  assert.equal(jsonRes.body.available, true);

  const redirectRes = createMockRes();
  await handleApkDownload(
    { method: 'GET', url: '/api/apk' },
    redirectRes,
    {
      env: { HASSANA_APK_URL: 'https://example.com/Hassana-Android.apk' },
      rootDir: os.tmpdir(),
    }
  );
  assert.equal(redirectRes.statusCode, 302);
  assert.equal(redirectRes.headers.Location, 'https://example.com/Hassana-Android.apk');

  const missingRes = createMockRes();
  await handleApkDownload(
    { method: 'GET', url: '/api/apk' },
    missingRes,
    { env: {}, rootDir: os.tmpdir() }
  );
  assert.equal(missingRes.statusCode, 404);
  assert.equal(missingRes.body.code, 'APK_NOT_CONFIGURED');

  const cfgRes = createMockRes();
  await handleZadConfig(
    { method: 'GET' },
    cfgRes,
    { env: { HASSANA_APK_URL: 'https://example.com/Hassana-Android.apk' }, rootDir: os.tmpdir() }
  );
  assert.equal(cfgRes.statusCode, 200);
  assert.equal(cfgRes.body.apkUrl, 'https://example.com/Hassana-Android.apk');

  // Verify buildStaticDist injects meta when HASSANA_APK_URL is set during Vercel build
  const prevApkEnv = process.env.HASSANA_APK_URL;
  process.env.HASSANA_APK_URL = 'https://example.com/Hassana-Android.apk';
  try {
    const distDir = buildStaticDist(rootDir);
    const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.ok(html.includes('<meta name="hassana-apk-url" content="https://example.com/Hassana-Android.apk">'));
  } finally {
    if (prevApkEnv === undefined) delete process.env.HASSANA_APK_URL;
    else process.env.HASSANA_APK_URL = prevApkEnv;
    buildStaticDist(rootDir);
  }

  // Verify private GitHub Release resolution & signed CDN redirect via HASSANA_GITHUB_TOKEN
  const privInfo = resolveApkDownloadUrl({
    rootDir: os.tmpdir(),
    env: {
      HASSANA_GITHUB_TOKEN: 'ghp_test_token',
      HASSANA_APK_URL: 'https://github.com/ziad/Hassana-app/releases/latest/download/Hassana-Android.apk',
    },
  });
  assert.equal(privInfo.source, 'github_private_release');
  assert.equal(privInfo.url, '/api/apk');
  assert.equal(privInfo.owner, 'ziad');
  assert.equal(privInfo.slug, 'Hassana-app');

  const privRes = createMockRes();
  const seenFetches = [];
  await handleApkDownload(
    { method: 'GET', url: '/api/apk' },
    privRes,
    {
      env: {
        HASSANA_GITHUB_TOKEN: 'ghp_test_token',
        VERCEL_GIT_PROVIDER: 'github',
        VERCEL_GIT_REPO_OWNER: 'ziad',
        VERCEL_GIT_REPO_SLUG: 'Hassana-app',
      },
      rootDir: os.tmpdir(),
      fetchImpl: async (url, init) => {
        seenFetches.push({ url, init });
        if (url.endsWith('/releases/latest')) {
          return {
            ok: true,
            json: async () => ({
              assets: [{ id: 777, name: 'Hassana-Android.apk' }],
            }),
          };
        }
        if (url.endsWith('/releases/assets/777')) {
          return {
            status: 302,
            headers: {
              get: (name) =>
                name.toLowerCase() === 'location'
                  ? 'https://objects.githubusercontent.com/github-production-release-asset/signed-test-url'
                  : null,
            },
          };
        }
        return { ok: false, status: 404 };
      },
    }
  );
  assert.equal(privRes.statusCode, 302);
  assert.equal(
    privRes.headers.Location,
    'https://objects.githubusercontent.com/github-production-release-asset/signed-test-url'
  );
  assert.equal(privRes.headers['Cache-Control'], 'no-store');
  assert.equal(seenFetches.length, 2);
  assert.equal(seenFetches[1].init.redirect, 'manual');

  const privFailRes = createMockRes();
  await handleApkDownload(
    { method: 'GET', url: '/api/apk' },
    privFailRes,
    {
      env: {
        HASSANA_GITHUB_TOKEN: 'ghp_test_token',
        HASSANA_GITHUB_REPO: 'ziad/Hassana-app',
      },
      rootDir: os.tmpdir(),
      fetchImpl: async () => ({ ok: false, status: 404 }),
    }
  );
  assert.equal(privFailRes.statusCode, 502);
  assert.equal(privFailRes.body.code, 'APK_UPSTREAM_ERROR');

  // Verify workflow has release upload + push fallback API origin
  const wf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.ok(wf.includes('contents: write'));
  assert.ok(wf.includes('gh release'));
  assert.ok(wf.includes("vars.HASSANA_API_ORIGIN || 'https://hassana-sandy.vercel.app'"));
});

test('Native APK update control and subtle footer links are present and cleanly wired in index.html', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

  // Top bar APK button supports both PWA download and update-gated native APK mode via #apk-slot
  assert.ok(html.includes('id="apk-btn" aria-label="تحديث تطبيق أندرويد APK"'));
  assert.ok(html.includes('<span>تحديث APK</span>'));
  assert.ok(html.includes('id="apk-btn" aria-label="تنزيل تطبيق أندرويد APK"'));
  assert.ok(html.includes('<span>تنزيل APK</span>'));
  assert.ok(html.includes('<div class="top"><span id="apk-slot">${apkTopButton()}</span><span class="top-sp"></span>${topActions()}</div>'));
  assert.ok(html.includes('function apkResolveUrl(raw)'));
  assert.ok(html.includes('return s.startsWith("/")?zadApiUrl(s):s'));
  assert.ok(html.includes('<h2 id="apk-mt">تحديث تطبيق حسنة</h2>'));
  assert.ok(html.includes('تنزيل التحديث (APK)'));

  // Subtle footer directly under By ziad with transparent Instagram icon & email
  assert.ok(html.includes('.by-links{'));
  assert.ok(html.includes('fill:none'));
  assert.ok(html.includes('ig:\'<rect x="3" y="3" width="18" height="18" rx="5"/>'));
  assert.ok(
    html.includes(
      '<p class="by" data-hs="1">By ziad</p><div class="by-links" data-hs="1"><a href="https://www.instagram.com/hassana.app?cnvx=MWFnbHhjZjBhdXA2dw==" target="_blank" rel="noopener noreferrer" aria-label="Instagram hassana.app">${ic("ig")}<span>hassana.app</span></a><a href="mailto:ziyyrux@gmail.com">ziyyrux@gmail.com</a></div>'
    )
  );

  // Verify prepareApkDist preserves features and injects zad-api-origin + hassana-apk-version cleanly
  const { prepareApkDist, patchAndroidBuildGradle } = require('../scripts/build-apk');
  const sampleGradle = `android {
    defaultConfig {
        applicationId "com.hassana.app"
        versionCode 1
        versionName "1.0"
    }
    buildTypes {
        debug {
            minifyEnabled false
        }
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
        }
    }
}`;
  const patchedGradle = patchAndroidBuildGradle(sampleGradle, { versionCode: 42, releaseSigning: false });
  assert.ok(patchedGradle.includes('versionCode 142'));
  assert.ok(patchedGradle.includes('versionName "1.0.42"'));
  assert.ok(!patchedGradle.includes('signingConfigs'));

  const releaseOnce = patchAndroidBuildGradle(sampleGradle, { versionCode: 42, releaseSigning: true });
  assert.ok(releaseOnce.includes('versionCode 142'));
  assert.ok(releaseOnce.includes('signingConfigs {'));
  assert.ok(releaseOnce.includes('storeFile file("hassana-release.keystore")'));
  assert.ok(releaseOnce.includes('System.getenv("HASSANA_KEYSTORE_PASSWORD")'));
  assert.ok(releaseOnce.includes('System.getenv("HASSANA_KEY_ALIAS")'));
  assert.ok(releaseOnce.includes('System.getenv("HASSANA_KEY_PASSWORD")'));
  assert.ok(releaseOnce.includes('signingConfig signingConfigs.release'));
  // Ensure debug block does NOT receive release signingConfig
  const debugBlockMatch = releaseOnce.match(/debug\s*\{([\s\S]*?)\}/);
  assert.ok(debugBlockMatch && !debugBlockMatch[1].includes('signingConfigs.release'));

  const releaseTwice = patchAndroidBuildGradle(releaseOnce, { versionCode: 42, releaseSigning: true });
  assert.equal((releaseTwice.match(/signingConfigs\s*\{/g) || []).length, 1);
  assert.equal((releaseTwice.match(/signingConfig\s+signingConfigs\.release/g) || []).length, 1);

  const wfRelease = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.ok(wfRelease.includes('ANDROID_KEYSTORE_BASE64'));
  assert.ok(wfRelease.includes('ANDROID_KEYSTORE_PASSWORD'));
  assert.ok(wfRelease.includes('ANDROID_KEY_ALIAS'));
  assert.ok(wfRelease.includes('ANDROID_KEY_PASSWORD'));
  assert.ok(wfRelease.includes('assembleRelease'));
  assert.ok(wfRelease.includes('actions/cache@v4'));

  const { distDir, apiOrigin, apkVersion } = prepareApkDist(
    rootDir,
    'https://hassana-sandy.vercel.app',
    'v2026.12.05'
  );
  assert.equal(apiOrigin, 'https://hassana-sandy.vercel.app');
  assert.equal(apkVersion, 'v2026.12.05');
  const distHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  assert.ok(distHtml.includes('<meta name="zad-api-origin" content="https://hassana-sandy.vercel.app">'));
  assert.ok(distHtml.includes('<meta name="hassana-apk-version" content="v2026.12.05">'));
  assert.ok(distHtml.includes('https://www.instagram.com/hassana.app?cnvx=MWFnbHhjZjBhdXA2dw=='));
  assert.ok(distHtml.includes('mailto:ziyyrux@gmail.com'));
  assert.ok(distHtml.includes('apkInitStartupCheck'));
  assert.ok(distHtml.includes('apkAutoUpdatePopup'));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-custom.js')));
  assert.ok(fs.existsSync(path.join(distDir, 'icons', 'logo-transparent.png')));
  assert.ok(fs.existsSync(path.join(distDir, 'assets', 'aistudio', 'file_00000000ab4c81f4a4f16195c38363ee_a5eaba5d.png')));
});

test('Native APK entry checks installed vs published GitHub Release version and avoids unbuilt commit false positives', async () => {
  const os = require('node:os');
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const {
    resolveApkVersion,
    resolveApkDownloadUrl,
    extractApkVersionFromReleaseBody,
    resolvePublishedApkVersion,
    resetApkConfigCache,
  } = require('./apk-config');
  const { handleApkDownload, handleZadConfig } = require('./zad-service');

  // Verify server version resolution priority
  assert.equal(
    resolveApkVersion({
      env: { HASSANA_APK_VERSION: 'rel-99', VERCEL_GIT_COMMIT_SHA: 'sha-v', GITHUB_SHA: 'sha-g' },
      rootDir: os.tmpdir(),
    }),
    'rel-99'
  );
  assert.equal(
    resolveApkVersion({
      env: { VERCEL_GIT_COMMIT_SHA: 'abc123def', GITHUB_SHA: 'sha-g' },
      rootDir: os.tmpdir(),
    }),
    'abc123def'
  );

  assert.equal(
    extractApkVersionFromReleaseBody('Release notes\n\n<!-- hassana-apk-version:deadbeef1234 -->\n'),
    'deadbeef1234'
  );
  assert.equal(extractApkVersionFromReleaseBody('No version tag yet'), '');

  const vInfo = resolveApkDownloadUrl({
    env: { VERCEL_GIT_COMMIT_SHA: 'abc123def', HASSANA_APK_URL: 'https://example.com/Hassana-Android.apk' },
    rootDir: os.tmpdir(),
  });
  assert.equal(vInfo.version, 'abc123def');

  const apkJsonRes = createMockRes();
  await handleApkDownload(
    { method: 'GET', url: '/api/apk?format=json' },
    apkJsonRes,
    {
      env: { VERCEL_GIT_COMMIT_SHA: 'abc123def', HASSANA_APK_URL: 'https://example.com/Hassana-Android.apk' },
      rootDir: os.tmpdir(),
    }
  );
  assert.equal(apkJsonRes.statusCode, 200);
  assert.equal(apkJsonRes.body.version, 'abc123def');

  const cfgRes = createMockRes();
  await handleZadConfig(
    { method: 'GET' },
    cfgRes,
    {
      env: { VERCEL_GIT_COMMIT_SHA: 'abc123def', HASSANA_APK_URL: 'https://example.com/Hassana-Android.apk' },
      rootDir: os.tmpdir(),
    }
  );
  assert.equal(cfgRes.statusCode, 200);
  assert.equal(cfgRes.body.apkVersion, 'abc123def');

  // Verify GitHub Release version wins over unbuilt VERCEL_GIT_COMMIT_SHA and caches cleanly
  resetApkConfigCache();
  let releaseBody = 'النسخة الأحدث\n<!-- hassana-apk-version:published_sha_1 -->';
  let ghFetches = 0;
  let nowClock = 1_000_000;
  const ghEnv = {
    VERCEL_GIT_COMMIT_SHA: 'newer_unbuilt_vercel_sha_2',
    VERCEL_GIT_PROVIDER: 'github',
    VERCEL_GIT_REPO_OWNER: 'ziad',
    VERCEL_GIT_REPO_SLUG: 'Hassana-app',
  };
  const mockGhFetch = async () => {
    ghFetches++;
    return {
      ok: true,
      json: async () => ({
        body: releaseBody,
        assets: [{ id: 1, name: 'Hassana-Android.apk' }],
      }),
    };
  };

  const ghJson1 = createMockRes();
  await handleApkDownload(
    { method: 'GET', url: '/api/apk?format=json' },
    ghJson1,
    { env: ghEnv, rootDir: os.tmpdir(), fetchImpl: mockGhFetch, now: () => nowClock }
  );
  assert.equal(ghJson1.body.version, 'published_sha_1');
  assert.equal(ghJson1.headers['Cache-Control'], 'no-store');
  assert.equal(ghFetches, 1);

  // Within TTL window -> cached without hitting GitHub again
  nowClock += 20_000;
  const ghCfgCached = createMockRes();
  await handleZadConfig(
    { method: 'GET' },
    ghCfgCached,
    { env: ghEnv, rootDir: os.tmpdir(), fetchImpl: mockGhFetch, now: () => nowClock }
  );
  assert.equal(ghCfgCached.body.apkVersion, 'published_sha_1');
  assert.equal(ghFetches, 1);

  // After TTL expires and CI publishes newer APK -> updates cleanly
  nowClock += 70_000;
  releaseBody = '<!-- hassana-apk-version:newer_unbuilt_vercel_sha_2 -->';
  const updatedVer = await resolvePublishedApkVersion({
    env: ghEnv,
    rootDir: os.tmpdir(),
    fetchImpl: mockGhFetch,
    now: () => nowClock,
  });
  assert.equal(updatedVer, 'newer_unbuilt_vercel_sha_2');
  assert.equal(ghFetches, 2);

  // Unstamped release body returns empty string rather than false-positive VERCEL_GIT_COMMIT_SHA
  resetApkConfigCache();
  releaseBody = 'Old release without version stamp';
  const unstamped = await resolvePublishedApkVersion({
    env: ghEnv,
    rootDir: os.tmpdir(),
    fetchImpl: mockGhFetch,
    now: () => nowClock,
  });
  assert.equal(unstamped, '');

  // Verify HTML gates both top-bar button and startup pop-up behind apkHasUpdate()
  assert.ok(html.includes('<meta name="hassana-apk-version" content="">'));
  assert.ok(html.includes('function apkHasUpdate()'));
  assert.ok(html.includes('if(!url||!srv)return false;\n return cur!==srv;'));
  assert.ok(html.includes('function apkAutoUpdatePopup()'));
  assert.ok(html.includes('if(!apkHasUpdate())return;'));
  assert.ok(html.includes('zadIsNativeApp()?(apkHasUpdate()?'));
  assert.ok(html.includes('draw();\napkInitStartupCheck();'));
  assert.ok(html.includes('e.remove();if(typeof apkAutoUpdatePopup==="function")apkAutoUpdatePopup()'));
  assert.ok(html.includes('يوجد تحديث متاح لتطبيق حسنة'));
  assert.ok(html.includes('<span class="apk-file-tag">ملف التنزيل</span><span class="apk-file-name">Hassana-Android.apk</span>'));
  assert.ok(html.includes('onclick="apkModalClose()">لاحقًا</button>'));

  // Workflow passes HASSANA_APK_VERSION matching github.sha and stamps release notes
  const wf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.ok(wf.includes('HASSANA_APK_VERSION: ${{ github.sha }}'));
  assert.ok(wf.includes('<!-- hassana-apk-version:%s -->'));
});

test('ZadWidgets sync/deep-link logic and unified Android home-screen widgets (incl. Calendar) generate valid assets', () => {
  const os = require('node:os');
  const rootDir = path.resolve(__dirname, '..');
  const ZadWidgets = require('./zad-widgets');
  const { patchAndroidManifestXml, configureAndroidProject } = require('../scripts/build-apk');
  const { buildStaticDist } = require('../scripts/build');

  assert.equal(ZadWidgets.normalizeWidgetTarget('daily'), 'daily');
  assert.equal(ZadWidgets.normalizeWidgetTarget(' DUAS '), 'duas');
  assert.equal(ZadWidgets.normalizeWidgetTarget('Prayer'), 'prayer');
  assert.equal(ZadWidgets.normalizeWidgetTarget('CAL'), 'cal');
  assert.equal(ZadWidgets.normalizeWidgetTarget('calendar'), 'cal');
  assert.equal(ZadWidgets.normalizeWidgetTarget('unknown'), '');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?widget=daily'), 'daily');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?widget=cal'), 'cal');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?foo=1&widget=duas'), 'duas');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?widget=evil'), '');

  assert.equal(ZadWidgets.normalizeWidgetKind('prayer'), 'prayer');
  assert.equal(ZadWidgets.normalizeWidgetKind('calendar'), 'calendar');
  assert.equal(ZadWidgets.normalizeWidgetKind('cal'), 'calendar');
  assert.equal(ZadWidgets.normalizeWidgetKind('duas'), 'dua');
  assert.equal(ZadWidgets.normalizeWidgetKind('daily'), 'adhkar');
  assert.equal(ZadWidgets.normalizeWidgetKind('bad'), '');

  const payload = ZadWidgets.buildWidgetSyncPayload({
    loc: [36.7538, 3.0588],
    locName: 'الجزائر، ولاية الجزائر',
    pmKey: 'dz',
    hjo: -1,
    dayKey: '2026-12-05',
    appTheme: 'light',
    widgetTheme: 'SYSTEM',
    progress: { morning: [5, 22], evening: [0, 22], sleep: [8, 8], wake: [1, 2] },
  });
  assert.equal(payload.hasLoc, true);
  assert.equal(payload.lat, 36.7538);
  assert.equal(payload.lng, 3.0588);
  assert.equal(payload.locName, 'الجزائر، ولاية الجزائر');
  assert.equal(payload.pmKey, 'dz');
  assert.equal(payload.hjo, -1);
  assert.equal(payload.appTheme, 'light');
  assert.equal(payload.widgetTheme, 'system');
  assert.equal(payload.morningDone, 5);
  assert.equal(payload.morningTotal, 22);
  assert.equal(payload.sleepDone, 8);

  assert.equal(ZadWidgets.normalizeWidgetTheme('LIGHT'), 'light');
  assert.equal(ZadWidgets.normalizeWidgetTheme('invalid'), 'app');
  assert.equal(ZadWidgets.normalizeAppTheme('LIGHT'), 'light');
  assert.equal(ZadWidgets.normalizeAppTheme(''), 'dark');
  assert.equal(ZadWidgets.clampHijriOffset(9), 2);
  assert.equal(ZadWidgets.clampHijriOffset(-9), -2);
  assert.equal(ZadWidgets.clampHijriOffset(1), 1);

  const emptyPayload = ZadWidgets.buildWidgetSyncPayload({});
  assert.equal(emptyPayload.hasLoc, false);
  assert.equal(emptyPayload.locName, '');
  assert.equal(emptyPayload.pmKey, 'mwl');
  assert.equal(emptyPayload.hjo, 0);
  assert.equal(emptyPayload.appTheme, 'dark');
  assert.equal(emptyPayload.widgetTheme, 'app');

  // Verify AndroidManifest patching adds all 4 widget receivers idempotently
  const baseManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="حسنة">
    </application>
</manifest>`;
  const patchedOnce = patchAndroidManifestXml(baseManifest);
  assert.ok(patchedOnce.includes('.PrayerWidgetProvider'));
  assert.ok(patchedOnce.includes('.CalendarWidgetProvider'));
  assert.ok(patchedOnce.includes('.DuaWidgetProvider'));
  assert.ok(patchedOnce.includes('.AdhkarWidgetProvider'));
  assert.equal((patchedOnce.match(/android:exported="true"/g) || []).length, 4);
  assert.ok(!patchedOnce.includes('android:exported="false"'));
  assert.ok(patchedOnce.includes('android.appwidget.action.APPWIDGET_UPDATE'));
  assert.ok(patchedOnce.includes('com.hassana.app.ACTION_NEXT_DUA'));
  assert.ok(patchedOnce.includes('com.hassana.app.ACTION_REFRESH_CALENDAR'));
  assert.ok(patchedOnce.includes('@xml/widget_prayer_info'));
  assert.ok(patchedOnce.includes('@xml/widget_calendar_info'));
  assert.ok(patchedOnce.includes('@xml/widget_dua_info'));
  assert.ok(patchedOnce.includes('@xml/widget_adhkar_info'));
  const patchedTwice = patchAndroidManifestXml(patchedOnce);
  assert.equal(patchedTwice.match(/PrayerWidgetProvider/g).length, 1);
  assert.equal(patchedTwice.match(/CalendarWidgetProvider/g).length, 1);
  const staleManifest = patchedOnce.replace(/android:exported="true"/g, 'android:exported="false"');
  const upgradedManifest = patchAndroidManifestXml(staleManifest);
  assert.equal((upgradedManifest.match(/android:exported="true"/g) || []).length, 4);
  assert.ok(!upgradedManifest.includes('android:exported="false"'));

  // Verify configureAndroidProject creates all Java + XML + shared resource files cleanly
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hassana-widgets-test-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'public', 'icons'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'public', 'icons', 'icon-512.png'), 'png');
    const mainDir = path.join(tmpRoot, 'android', 'app', 'src', 'main');
    fs.mkdirSync(path.join(mainDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(mainDir, 'res'), { recursive: true });
    fs.writeFileSync(path.join(mainDir, 'AndroidManifest.xml'), baseManifest, 'utf8');
    fs.writeFileSync(
      path.join(mainDir, 'assets', 'capacitor.plugins.json'),
      JSON.stringify([{ pkg: '@capacitor/local-notifications' }]),
      'utf8'
    );

    configureAndroidProject(tmpRoot);

    const expectedJava = [
      'MainActivity.java',
      'HassanaWidgetBridgePlugin.java',
      'HassanaPrayerCalc.java',
      'HassanaCalendarCalc.java',
      'HassanaDuaBank.java',
      'HassanaWidgetTextRenderer.java',
      'HassanaWidgetUpdater.java',
      'PrayerWidgetProvider.java',
      'CalendarWidgetProvider.java',
      'DuaWidgetProvider.java',
      'AdhkarWidgetProvider.java',
    ];
    for (const file of expectedJava) {
      const p = path.join(mainDir, 'java', 'com', 'hassana', 'app', file);
      assert.ok(fs.existsSync(p), `Missing Java file: ${file}`);
      const src = fs.readFileSync(p, 'utf8');
      const opens = (src.match(/\{/g) || []).length;
      const closes = (src.match(/\}/g) || []).length;
      assert.equal(opens, closes, `Unbalanced braces in ${file}`);
    }

    const rendererJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'HassanaWidgetTextRenderer.java'), 'utf8');
    assert.ok(rendererJava.includes('widget_fonts/'));
    assert.ok(rendererJava.includes('Typeface.createFromAsset'));
    assert.ok(rendererJava.includes('applyBitmapText'));
    assert.ok(rendererJava.includes('renderCalCellNumbersBitmap'));

    const mainJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'MainActivity.java'), 'utf8');
    assert.ok(mainJava.includes('onConfigurationChanged'));
    assert.ok(mainJava.includes('HassanaWidgetUpdater.updateAll(this)'));

    const updaterJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'HassanaWidgetUpdater.java'), 'utf8');
    assert.ok(updaterJava.includes('isDarkTheme(Context context)'));
    assert.ok(updaterJava.includes('CalendarWidgetProvider.updateWidgets'));

    const bridgeJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'HassanaWidgetBridgePlugin.java'), 'utf8');
    assert.ok(bridgeJava.includes('optInt(call, "morningDone", 0)'));
    assert.ok(bridgeJava.includes('optInt(call, "hjo",'));
    assert.ok(bridgeJava.includes('loc_name'));
    assert.ok(bridgeJava.includes('public void pinWidget(PluginCall call)'));
    assert.ok(bridgeJava.includes('public void reverseGeocode(PluginCall call)'));
    assert.ok(bridgeJava.includes('requestPinAppWidget'));
    assert.ok(!bridgeJava.includes('call.getBoolean("hasLoc", false)'));
    assert.ok(bridgeJava.includes('public void saveCardImage(PluginCall call)'));
    assert.ok(bridgeJava.includes('public void shareCardImage(PluginCall call)'));

    const calJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'CalendarWidgetProvider.java'), 'utf8');
    assert.ok(calJava.includes('import android.graphics.Bitmap;'));
    assert.ok(!calJava.includes('renderCalendarGridBitmap'));
    assert.ok(calJava.includes('renderCalCellNumbersBitmap'));
    assert.ok(calJava.includes('NUMS_IMG_IDS') && calJava.includes('WK_IMG_IDS'));
    assert.ok(calJava.includes('widget_calendar_dark') && calJava.includes('widget_calendar_light'));
    assert.ok(calJava.includes('0xFFF1F0E6') && calJava.includes('0xFF9DB3A8') && calJava.includes('0xFFB89A62'));
    assert.ok(calJava.includes('0xFF202B27') && calJava.includes('0xFF5E6F65') && calJava.includes('0xFF82693A'));
    assert.ok(calJava.includes('widget_cal_today_dark') && calJava.includes('widget_cal_ring_dark'));
    assert.ok(calJava.includes('TypedValue.COMPLEX_UNIT_SP') && calJava.includes('setTextViewTextSize'));
    assert.ok(calJava.includes('widget_cal_row_5') && calJava.includes('WEEKDAY_IDS') && calJava.includes('DOT_IDS'));
    assert.ok(calJava.includes('"●"') && calJava.includes('widget_cal_event_dot'));

    const prayerJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'PrayerWidgetProvider.java'), 'utf8');
    assert.ok(prayerJava.includes('"الصلاة القادمة"'));
    assert.ok(prayerJava.includes('HassanaPrayerCalc.formatRemainingShort'));
    assert.ok(!prayerJava.includes('scheduleMinuteTick'));
    assert.ok(prayerJava.includes('widget_prayer_countdown, View.VISIBLE'));
    assert.ok(prayerJava.includes('setChronometerCountDown') && prayerJava.includes('setChronometer'));
    assert.ok(prayerJava.includes('"00:%s"') && prayerJava.includes('"0%s"'));
    assert.ok(prayerJava.includes('3600000L') && prayerJava.includes('36000000L'));
    assert.ok(prayerJava.includes('setViewPadding') && prayerJava.includes('TypedValue.COMPLEX_UNIT_SP'));
    assert.ok(prayerJava.includes('HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM'));

    const duaJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'DuaWidgetProvider.java'), 'utf8');
    assert.ok(!duaJava.includes('حسنة ·') && !duaJava.includes('widget_dua_badge'));
    const adhkarJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'AdhkarWidgetProvider.java'), 'utf8');
    assert.ok(!adhkarJava.includes('حسنة ·') && !adhkarJava.includes('widget_adhkar_eyebrow'));

    const expectedLayouts = [
      'widget_prayer.xml',
      'widget_prayer_light.xml',
      'widget_prayer_dark.xml',
      'widget_prayer_preview.xml',
      'widget_calendar.xml',
      'widget_calendar_light.xml',
      'widget_calendar_dark.xml',
      'widget_calendar_preview.xml',
      'widget_dua.xml',
      'widget_dua_light.xml',
      'widget_dua_dark.xml',
      'widget_adhkar.xml',
      'widget_adhkar_light.xml',
      'widget_adhkar_dark.xml',
    ];
    for (const file of expectedLayouts) {
      const p = path.join(mainDir, 'res', 'layout', file);
      assert.ok(fs.existsSync(p), `Missing layout: ${file}`);
      const xml = fs.readFileSync(p, 'utf8');
      assert.ok(!xml.includes('paddingHorizontal'), `${file} must avoid API 26 paddingHorizontal`);
      assert.ok(!xml.includes('paddingVertical'), `${file} must avoid API 26 paddingVertical`);
      assert.ok(!xml.includes('حسنة ·'), `${file} must not include top Hassana badge label`);
      assert.ok(!xml.includes('HassanaWidgetBadge'), `${file} must not render HassanaWidgetBadge`);
      if (file.endsWith('_light.xml') || file.endsWith('_dark.xml')) {
        assert.ok(!xml.includes('@color/widget_'), `${file} must use concrete hex colors`);
        assert.ok(!xml.includes('android:tint='), `${file} must not tint rendered bitmaps`);
      }
    }

    const calLayout = fs.readFileSync(path.join(mainDir, 'res', 'layout', 'widget_calendar.xml'), 'utf8');
    assert.ok(calLayout.includes('style="@style/HassanaWidgetCard"'));
    assert.ok(calLayout.includes('@drawable/widget_cal_event_bg'));
    assert.ok(!calLayout.includes('widget_cal_grid_img'));
    assert.ok(calLayout.includes('cal_wk_0') && calLayout.includes('cal_wk_6'));
    assert.ok(calLayout.includes('cal_wk_img_0') && calLayout.includes('cal_wk_img_6'));
    assert.ok(calLayout.includes('cal_nums_img_0') && calLayout.includes('cal_nums_img_41'));
    assert.ok(calLayout.includes('cal_cell_0') && calLayout.includes('cal_cell_41'));
    assert.ok(calLayout.includes('cal_outline_0') && calLayout.includes('cal_dot_41'));
    assert.ok(calLayout.includes('android:text="●"'));
    assert.ok(calLayout.includes('widget_cal_hijri_img') && calLayout.includes('widget_cal_event_rem'));

    const prayerLayout = fs.readFileSync(path.join(mainDir, 'res', 'layout', 'widget_prayer.xml'), 'utf8');
    assert.ok(prayerLayout.includes('<Chronometer'));
    assert.ok(prayerLayout.includes('android:fontFeatureSettings="tnum"'));
    assert.ok(prayerLayout.includes('android:textDirection="ltr"'));
    assert.ok(prayerLayout.includes('android:singleLine="true"'));
    assert.ok(prayerLayout.includes('widget_prayer_countdown_fallback_img'));
    assert.ok(!prayerLayout.includes('widget_countdown_box'));
    assert.ok(prayerLayout.includes('style="@style/HassanaWidgetCard"'));
    assert.ok(prayerLayout.includes('@font/alexandria_medium'));
    assert.ok(prayerLayout.includes('@color/widget_text_primary'));

    const prayerInfo = fs.readFileSync(path.join(mainDir, 'res', 'xml', 'widget_prayer_info.xml'), 'utf8');
    assert.ok(prayerInfo.includes('android:minHeight="56dp"') && prayerInfo.includes('android:minResizeHeight="40dp"'));

    const expectedDrawables = [
      'widget_bg_card.xml',
      'widget_bg_badge.xml',
      'widget_btn_circle.xml',
      'widget_btn_primary.xml',
      'widget_countdown_box.xml',
      'widget_cal_event_bg.xml',
      'widget_cal_today.xml',
      'widget_cal_ring.xml',
      'widget_cal_dot_fast.xml',
      'widget_cal_dot_event.xml',
      'widget_cal_dot_gold.xml',
      'ic_widget_dhikr.xml',
      'ic_widget_prayer.xml',
      'ic_widget_spark.xml',
      'ic_widget_refresh.xml',
      'ic_widget_book.xml',
    ];
    for (const file of expectedDrawables) {
      const lightXml = fs.readFileSync(path.join(mainDir, 'res', 'drawable', file), 'utf8');
      const darkXml = fs.readFileSync(path.join(mainDir, 'res', 'drawable-night', file), 'utf8');
      assert.ok(lightXml.length > 0 && darkXml.length > 0);
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'drawable', file.replace(/\.xml$/, '_light.xml'))), `Missing explicit light drawable: ${file}`);
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'drawable', file.replace(/\.xml$/, '_dark.xml'))), `Missing explicit dark drawable: ${file}`);
      assert.ok(!/#[0-9A-Fa-f]{0,2}(?:2563EB|3B82F6|0284C7|1D4ED8|0000FF)/i.test(lightXml + darkXml), `${file} must not introduce blue colors`);
    }

    // Shared dimens and styles resources
    const dimensXml = fs.readFileSync(path.join(mainDir, 'res', 'values', 'widget_dimens.xml'), 'utf8');
    assert.ok(dimensXml.includes('widget_corner_radius') && dimensXml.includes('20dp'));
    assert.ok(dimensXml.includes('widget_padding_h') && dimensXml.includes('16dp'));
    const stylesXml = fs.readFileSync(path.join(mainDir, 'res', 'values', 'widget_styles.xml'), 'utf8');
    assert.ok(stylesXml.includes('HassanaWidgetCard') && stylesXml.includes('HassanaWidgetCalWeekday'));

    // Unified dark & light palette resources (with readable light gold/muted contrast)
    const lightColors = fs.readFileSync(path.join(mainDir, 'res', 'values', 'widget_colors.xml'), 'utf8');
    assert.ok(lightColors.includes('#202B27'));
    assert.ok(lightColors.includes('#5E6F65'));
    assert.ok(lightColors.includes('#82693A'));
    assert.ok(lightColors.includes('#F1ECD9'));
    assert.ok(lightColors.includes('#1B5143'));

    const darkColors = fs.readFileSync(path.join(mainDir, 'res', 'values-night', 'widget_colors.xml'), 'utf8');
    assert.ok(darkColors.includes('#F1F0E6'));
    assert.ok(darkColors.includes('#9DB3A8'));
    assert.ok(darkColors.includes('#B89A62'));
    assert.ok(darkColors.includes('#4A5A54'));

    const lightCard = fs.readFileSync(path.join(mainDir, 'res', 'drawable', 'widget_bg_card.xml'), 'utf8');
    assert.ok(lightCard.includes('#FFFFFF') && lightCard.includes('#F7F6F0') && lightCard.includes('#EFECE0'));
    assert.ok(lightCard.includes('#E7E5D9') && lightCard.includes('android:angle="135"'));
    const darkCard = fs.readFileSync(path.join(mainDir, 'res', 'drawable-night', 'widget_bg_card.xml'), 'utf8');
    assert.ok(darkCard.includes('#36423F') && darkCard.includes('#1F3429') && darkCard.includes('#10261F'));
    assert.ok(darkCard.includes('#4A5A54') && darkCard.includes('android:angle="135"'));

    // Verify Calendar today/virtuous day drawables use outlines (no filled rectangle background)
    const todayDark = fs.readFileSync(path.join(mainDir, 'res', 'drawable', 'widget_cal_today_dark.xml'), 'utf8');
    assert.ok(todayDark.includes('#00000000') && todayDark.includes('#B89A62') && todayDark.includes('<stroke'));
    const ringLight = fs.readFileSync(path.join(mainDir, 'res', 'drawable', 'widget_cal_ring_light.xml'), 'utf8');
    assert.ok(ringLight.includes('android:shape="oval"') && ringLight.includes('#00000000') && ringLight.includes('#82693A'));

    // Check widget info files
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'xml', 'widget_prayer_info.xml')));
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'xml', 'widget_calendar_info.xml')));
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'xml', 'widget_dua_info.xml')));
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'xml', 'widget_adhkar_info.xml')));
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'values-ar', 'widget_strings.xml')));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-widgets.js')));
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes('/lib/zad-widgets.js'));
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('widgetSetTheme('));
  assert.ok(html.includes('widgetPin('));
  assert.ok(html.includes('appTheme:widgetAppTheme()'));
  assert.ok(html.includes('widgetTheme:loadWidgetTheme()'));
  assert.ok(html.includes('hjo:HJO'));
  assert.ok(html.includes('locName:locDisplayName()'));
  const wf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.ok(wf.includes('"feat/**"'));
});

test('ZadCustom supports Sadaqah Jariyah dedication normalization, persistence, and completion copy', () => {
  const {
    normalizeDedication,
    loadDedication,
    saveDedication,
    clearDedication,
    formatDedicationBanner,
    formatDedicationCompletion,
    formatDedicationCardLine,
  } = require('./zad-custom.js');

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  const empty = loadDedication(mockStorage);
  assert.equal(empty.enabled, false);
  assert.equal(formatDedicationBanner(empty), null);
  assert.equal(formatDedicationCompletion(empty), '');

  const saved = saveDedication(mockStorage, {
    enabled: true,
    preset: 'deceased_m',
    name: '  عبد الله   بن محمد  ',
    note: 'اللهم اجعل قبره روضة من رياض الجنة',
  });
  assert.equal(saved.enabled, true);
  assert.equal(saved.name, 'عبد الله بن محمد');
  const reloaded = loadDedication(mockStorage);
  assert.equal(reloaded.name, 'عبد الله بن محمد');
  const banner = formatDedicationBanner(reloaded);
  assert.ok(banner.title.includes('عبد الله بن محمد'));
  assert.ok(banner.title.includes('رحمه الله'));
  assert.equal(banner.subtitle, 'اللهم اجعل قبره روضة من رياض الجنة');
  assert.ok(formatDedicationCompletion(reloaded).includes('عبد الله بن محمد'));
  assert.ok(formatDedicationCardLine(reloaded).includes('صدقة جارية'));

  const female = normalizeDedication({ enabled: true, preset: 'deceased_f', name: 'فاطمة' });
  assert.ok(formatDedicationBanner(female).title.includes('رحمها الله'));
  const shifa = normalizeDedication({ enabled: true, preset: 'shifa', name: 'سعيد' });
  assert.ok(formatDedicationCompletion(shifa).includes('اشفِ سعيد'));

  const cleared = clearDedication(mockStorage);
  assert.equal(cleared.enabled, false);
  assert.equal(loadDedication(mockStorage).enabled, false);
});

test('ZadCustom supports custom categories and custom duas CRUD offline', () => {
  const {
    DEFAULT_CUSTOM_CAT_ID,
    loadCustomStore,
    saveCustomStore,
    addCustomCategory,
    updateCustomCategory,
    deleteCustomCategory,
    addCustomDua,
    updateCustomDua,
    deleteCustomDua,
    clampTarget,
  } = require('./zad-custom.js');

  assert.equal(clampTarget(-5), 0);
  assert.equal(clampTarget(5000), 1000);
  assert.equal(clampTarget(33), 33);

  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  let s = loadCustomStore(mockStorage);
  assert.equal(s.categories.length, 0);
  assert.equal(s.duas.length, 0);

  const badCat = addCustomCategory(s, { name: '   ' });
  assert.equal(badCat.ok, false);

  const catRes = addCustomCategory(s, { name: 'أدعية لوالديّ', desc: 'برًا بهما' });
  assert.equal(catRes.ok, true);
  assert.ok(catRes.category.id.startsWith('u_cat_'));
  s = catRes.store;

  const dupCat = addCustomCategory(s, { name: 'أدعية لوالديّ' });
  assert.equal(dupCat.ok, false);

  const updCat = updateCustomCategory(s, catRes.category.id, { name: 'أدعية الوالدين والأحبة', desc: 'دعاء دائم' });
  assert.equal(updCat.ok, true);
  s = updCat.store;

  const badDua = addCustomDua(s, { text: '' });
  assert.equal(badDua.ok, false);

  const d1 = addCustomDua(s, { text: 'اللهم اغفر لوالديّ وارحمهما', note: 'بعد الصلاة', target: 3 });
  assert.equal(d1.ok, true);
  assert.equal(d1.dua.catId, DEFAULT_CUSTOM_CAT_ID);
  assert.ok(d1.store.categories.some((c) => c.id === DEFAULT_CUSTOM_CAT_ID));
  s = d1.store;

  const d2 = addCustomDua(s, { text: 'اللهم بارك في أهلي', catId: catRes.category.id, target: 7 });
  assert.equal(d2.ok, true);
  s = d2.store;

  const d2Edit = updateCustomDua(s, d2.dua.id, { text: 'اللهم احفظ أهلي وبارك فيهم', catId: catRes.category.id, target: 10 });
  assert.equal(d2Edit.ok, true);
  assert.equal(d2Edit.dua.target, 10);
  s = saveCustomStore(mockStorage, d2Edit.store);

  const reloaded = loadCustomStore(mockStorage);
  assert.equal(reloaded.duas.length, 2);

  const delDua = deleteCustomDua(reloaded, d1.dua.id);
  assert.equal(delDua.store.duas.length, 1);

  const delCat = deleteCustomCategory(delDua.store, catRes.category.id);
  assert.equal(delCat.removedDuaIds.length, 1);
  assert.equal(delCat.store.duas.length, 0);
  assert.ok(!delCat.store.categories.some((c) => c.id === catRes.category.id));

  // Adhkar custom categories and dhikrs stay separated in group 'adhkar'
  const { DEFAULT_ADHKAR_CAT_ID } = require('./zad-custom.js');
  let az = loadCustomStore({ getItem: () => null, setItem: () => {} });
  const azCat = addCustomCategory(az, { name: 'أذكار ما بعد الفجر', desc: 'أوراد خاصة', group: 'adhkar' });
  assert.equal(azCat.ok, true);
  assert.equal(azCat.category.group, 'adhkar');
  az = azCat.store;

  // Same name in 'duas' group should still be allowed while duplicate in 'adhkar' is rejected
  const azDup = addCustomCategory(az, { name: 'أذكار ما بعد الفجر', group: 'adhkar' });
  assert.equal(azDup.ok, false);
  const duaSameName = addCustomCategory(az, { name: 'أذكار ما بعد الفجر', group: 'duas' });
  assert.equal(duaSameName.ok, true);
  assert.equal(duaSameName.category.group, 'duas');
  az = duaSameName.store;

  const azDefault = addCustomDua(az, { text: 'سبحان الله وبحمده عدد خلقه', note: 'ذكر خاص', target: 3, group: 'adhkar' });
  assert.equal(azDefault.ok, true);
  assert.equal(azDefault.dua.catId, DEFAULT_ADHKAR_CAT_ID);
  const defAzCat = azDefault.store.categories.find((c) => c.id === DEFAULT_ADHKAR_CAT_ID);
  assert.ok(defAzCat && defAzCat.group === 'adhkar');

  const azCatUpd = updateCustomCategory(azDefault.store, azCat.category.id, { name: 'أوراد الشروق', desc: 'صباحية' });
  assert.equal(azCatUpd.ok, true);
  assert.equal(azCatUpd.category.group, 'adhkar');
});

test('ZadCustom wraps Arabic lines, normalizes share URLs, and builds card captions cleanly', () => {
  const {
    CARD_THEMES,
    CARD_FORMATS,
    DEFAULT_APP_SHARE_URL,
    wrapArabicLines,
    normalizeShareUrl,
    buildShareCaption,
  } = require('./zad-custom.js');

  assert.equal(DEFAULT_APP_SHARE_URL, 'https://hassana-sandy.vercel.app/');
  assert.ok(CARD_THEMES.emerald && CARD_THEMES.ivory && CARD_THEMES.night && CARD_THEMES.gold);
  assert.equal(CARD_THEMES.ivory.ink, '#111111');
  assert.equal(CARD_THEMES.ivory.sub, '#444444');
  assert.equal(CARD_FORMATS.story.width, 1080);
  assert.equal(CARD_FORMATS.story.height, 1920);
  assert.equal(CARD_FORMATS.square.width, 1080);
  assert.equal(CARD_FORMATS.square.height, 1080);

  const lines = wrapArabicLines(
    (s) => s.length * 10,
    'اللهم إني أسألك العفو والعافية في الدنيا والآخرة\nيا حي يا قيوم برحمتك أستغيث',
    180
  );
  assert.ok(lines.length >= 3);
  assert.ok(lines.every((l) => l.length * 10 <= 180 || !l.includes(' ')));

  assert.equal(normalizeShareUrl('capacitor://localhost'), 'https://hassana-sandy.vercel.app/');
  assert.equal(normalizeShareUrl('http://localhost:3000/'), 'https://hassana-sandy.vercel.app/');
  assert.equal(normalizeShareUrl('https://hassana-sandy.vercel.app'), 'https://hassana-sandy.vercel.app/');
  assert.equal(normalizeShareUrl('https://hassana.example.com/'), 'https://hassana.example.com');

  const caption = buildShareCaption({
    text: 'سبحان الله وبحمده',
    source: 'صحيح مسلم',
    dedicationLine: 'صدقة جارية عن روح عبد الله',
    appUrl: '',
  });
  assert.ok(caption.includes('سبحان الله وبحمده'));
  assert.ok(caption.includes('(صحيح مسلم)'));
  assert.ok(caption.includes('\n\nصدقة جارية عن روح عبد الله\n\n'));
  assert.ok(!caption.includes('🌿'));
  assert.ok(caption.includes('حسنة – صدقة جارية'));
  assert.ok(caption.includes('https://hassana-sandy.vercel.app/'));

  const captionUserEmoji = buildShareCaption({
    text: 'سبحان الله',
    dedicationLine: 'صدقة جارية عن روح والدي 🤍',
  });
  assert.ok(captionUserEmoji.includes('صدقة جارية عن روح والدي 🤍'));

  const { getCardBodyFont, buildCardFilename } = require('./zad-custom.js');
  const mdFont = getCardBodyFont('md', false);
  assert.ok(mdFont.fontFamily.includes('"Amiri Quran"'));
  assert.ok(mdFont.fontFamily.includes('"Amiri"'));
  assert.equal(mdFont.fontWeight, '400');
  assert.ok(mdFont.lineHeightRatio >= 2.15);
  assert.match(buildCardFilename(Date.UTC(2026, 11, 7, 11, 30, 5)), /^hassana-card-\d{8}-\d{6}\.png$/);
});

test('Custom features are wired into index.html, sw.js, server.js, and static dist output', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('/lib/zad-custom.js'));
  assert.ok(html.includes('dedHomeBanner()'));
  assert.ok(html.includes('cardShareById('));
  assert.ok(html.includes('cardShareAyah('));
  assert.ok(html.includes('customDuasSection()'));
  assert.ok(html.includes('customGroupSection("adhkar")'));
  assert.ok(html.includes('swc swc-sp'));
  assert.ok(html.includes('BASE_ADHKAR_C'));
  assert.ok(html.includes('data-testid="share-card-canvas"'));
  assert.ok(html.includes('https://hassana-sandy.vercel.app/'));
  assert.ok(html.includes('/icons/logo-transparent.png'));
  assert.ok(html.includes('csLoadImg(ZAD_LOGO)'));
  assert.ok(html.includes('id="zad-fab-wrap"'));
  assert.ok(html.includes('id="zad-fab-close"'));
  assert.ok(html.includes('zadSetFabHidden(true)'));
  assert.ok(html.includes('.zad-fab-x{'));
  assert.ok(html.includes('Amiri:wght@400;700'));
  assert.ok(html.includes('csEnsureFonts'));
  assert.ok(html.includes('id="cs-dl-btn"'));
  assert.ok(html.includes('id="cs-sh-btn"'));
  assert.ok(html.includes('id="cs-status"'));
  assert.ok(html.includes('plug.saveCardImage'));
  assert.ok(html.includes('plug.shareCardImage'));

  const srv = fs.readFileSync(path.join(rootDir, 'server.js'), 'utf8');
  assert.ok(srv.includes('/lib/zad-custom.js'));

  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes('/lib/zad-custom.js'));
  assert.ok(sw.includes('/icons/logo-transparent.png'));
  assert.ok(sw.includes('Amiri:wght@400;700'));

  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-custom.js')));
  assert.ok(fs.existsSync(path.join(distDir, 'icons', 'logo-transparent.png')));
});

test('Phase 2 light-mode WCAG AA tokens, dark-card hero scoping, and >=11px minimum font sizes', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

  // Light-mode tokens updated; --gold preserved; dark tokens untouched
  assert.ok(style.includes('--mute:#5E6F65'));
  assert.ok(style.includes('--gold:#B49A63'));
  assert.ok(style.includes('--gold-ink:#82693A'));
  assert.ok(style.includes('--hero-mute:rgba(241,236,217,.82)'));
  assert.ok(style.includes('@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0F1915;--surface:#16241F;--ink:#E7ECE4;--mute:#8FA096;--line:#233630;--green:#0C2A23;--emerald:#1B5143;--btn:var(--emerald);--accent:var(--gold);--gold-ink:var(--gold)}}'));
  assert.ok(style.includes(':root[data-theme="dark"]{--bg:#0F1915;--surface:#16241F;--ink:#E7ECE4;--mute:#8FA096;--line:#233630;--green:#0C2A23;--emerald:#1B5143;--btn:var(--emerald);--accent:var(--gold);--gold-ink:var(--gold);color-scheme:dark}'));
  assert.ok(style.includes(':root[data-theme="light"] :is(.hero,.feat,.pn,.swc){--mute:var(--hero-mute);--gold-ink:#E6D29A}'));

  // Verify WCAG AA contrast (>= 4.5:1) for light-mode --gold-ink and --mute
  const relLum = (hex) => {
    const rgb = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((h) => {
      const v = parseInt(h, 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const ratio = (a, b) => {
    const l1 = relLum(a);
    const l2 = relLum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  assert.ok(ratio('#82693A', '#F7F6F0') >= 4.5);
  assert.ok(ratio('#5E6F65', '#F7F6F0') >= 4.5);
  assert.ok(ratio('#5E6F65', '#FFFFFF') >= 4.5);

  // .hcd small >= 11.5px and no font size in CSS < 11px
  assert.ok(style.includes('.hcd small{font:400 11.5px/1.2 var(--f-body);color:var(--mute)}'));
  for (const line of style.split('\n')) {
    const matches = [...line.matchAll(/font(?:-size)?\s*:[^;{}]*?(\d+(?:\.\d+)?)px/g)];
    for (const m of matches) {
      assert.ok(parseFloat(m[1]) >= 11, `Font size below 11px found: ${line.trim()}`);
    }
  }
});

test('Phase 3 ls.set single-toast safety and ZadBackup export/validate/merge/replace restore', () => {
  const vm = require('node:vm');
  const rootDir = path.resolve(__dirname, '..');
  const ZadBackup = require('./zad-backup');
  const { configureAndroidProject } = require('../scripts/build-apk');
  const { buildStaticDist } = require('../scripts/build');
  const os = require('node:os');

  // 1. Verify ls.set catches storage quota errors, toasts once per session, and returns false
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const lsMatch = html.match(/let lsErrShown=false;\nconst ls=\{[\s\S]*?\};/);
  assert.ok(lsMatch, 'Expected hardened ls helper in index.html');
  let toastCalls = 0;
  let lastToast = '';
  const lsCtx = vm.createContext({
    localStorage: {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    },
    toast: (msg) => {
      toastCalls += 1;
      lastToast = msg;
    },
  });
  vm.runInContext(`${lsMatch[0]}\nglobalThis.__ok1 = ls.set('cnt', {a:1});\nglobalThis.__ok2 = ls.set('cnt', {a:2});`, lsCtx);
  assert.equal(lsCtx.__ok1, false);
  assert.equal(lsCtx.__ok2, false);
  assert.equal(toastCalls, 1);
  assert.equal(lastToast, 'تعذّر حفظ البيانات على هذا الجهاز، خذ نسخة احتياطية');

  const makeStorage = (initialObj = {}) => {
    const map = new Map(Object.entries(initialObj).map(([k, v]) => [k, JSON.stringify(v)]));
    return {
      get length() {
        return map.size;
      },
      key(i) {
        return Array.from(map.keys())[i] || null;
      },
      getItem(k) {
        return map.has(k) ? map.get(k) : null;
      },
      setItem(k, v) {
        map.set(k, String(v));
      },
      removeItem(k) {
        map.delete(k);
      },
    };
  };

  // 2. Export excludes zad_uid and unknown keys while keeping whitelisted keys + zad_chats_v1:*
  const srcStore = makeStorage({
    zad_uid: 'u_device_secret',
    cnt: { 'morning:w1': 1 },
    fav: ['w1', 'sayyid'],
    tas: 99,
    pa: 'hanafi',
    theme: 'light',
    hassana_dedication_v1: { enabled: true, preset: 'deceased_m', name: 'أحمد', note: '' },
    hassana_custom_duas_v1: {
      version: 1,
      categories: [{ id: 'u_cat_1', name: 'دعاء', group: 'duas' }],
      duas: [{ id: 'u_dua_1', catId: 'u_cat_1', text: 'ربنا آتنا', target: 1 }],
    },
    'zad_chats_v1:u_old_1': {
      version: 1,
      activeId: 'c1',
      conversations: [{ id: 'c1', title: 'اختبار', updatedAt: 200, messages: [{ role: 'user', text: 'السلام' }] }],
    },
    evil_unknown_key: { hack: true },
  });

  const exported = ZadBackup.exportBackup(srcStore, { now: Date.UTC(2026, 11, 14, 12, 0, 0) });
  assert.equal(exported.app, 'hassana');
  assert.equal(exported.version, 1);
  assert.equal(exported.exportedAt, '2026-12-14T12:00:00.000Z');
  assert.equal(exported.data.zad_uid, undefined);
  assert.equal(exported.data.evil_unknown_key, undefined);
  assert.deepEqual(exported.data.cnt, { 'morning:w1': 1 });
  assert.deepEqual(exported.data.fav, ['w1', 'sayyid']);
  assert.equal(exported.data.tas, 99);
  assert.equal(exported.data.pa, 'hanafi');
  assert.ok(exported.data['zad_chats_v1:u_old_1']);

  // 3. Validation enforces app, version, max 2 MB, JSON.parse only, and per-key types
  const validText = ZadBackup.stringifyBackup(exported);
  const vRes = ZadBackup.parseAndValidateBackup(validText);
  assert.equal(vRes.ok, true);
  assert.equal(ZadBackup.parseAndValidateBackup('not-json').ok, false);
  assert.equal(ZadBackup.parseAndValidateBackup('{"app":"other","version":1,"data":{}}').ok, false);
  assert.equal(ZadBackup.parseAndValidateBackup('{"app":"hassana","version":2,"data":{}}').ok, false);
  assert.equal(ZadBackup.parseAndValidateBackup('{"app":"hassana","version":1,"data":{"cnt":"bad"}}').ok, false);
  const bigStr = JSON.stringify({ app: 'hassana', version: 1, data: { day: 'x'.repeat(2 * 1024 * 1024) } });
  assert.equal(ZadBackup.parseAndValidateBackup(bigStr).error, 'FILE_TOO_LARGE');

  // Strip unknown keys & zad_uid even if manually injected in JSON
  const injected = ZadBackup.parseAndValidateBackup(
    JSON.stringify({
      app: 'hassana',
      version: 1,
      data: { zad_uid: 'hijack', extra_bad: 123, tas: 12 },
    })
  );
  assert.equal(injected.ok, true);
  assert.equal(injected.rejectedUnknown, 2);
  assert.equal(injected.backup.data.zad_uid, undefined);
  assert.equal(injected.backup.data.extra_bad, undefined);
  assert.equal(injected.backup.data.tas, 12);

  // 4. Merge restore preserves zad_uid and merges collections + re-keys zad_chats_v1:<oldUid>
  const dstMerge = makeStorage({
    zad_uid: 'u_current_device',
    cnt: { 'morning:w1': 3, 'evening:sayyid': 1 },
    fav: ['mrn1'],
    tas: 150,
    'zad_chats_v1:u_current_device': {
      version: 1,
      activeId: 'c_cur',
      conversations: [{ id: 'c_cur', title: 'حالي', updatedAt: 100, messages: [{ role: 'user', text: 'مرحبًا' }] }],
    },
  });
  ZadBackup.applyBackup(dstMerge, vRes.backup, { mode: 'merge', currentUid: 'u_current_device' });
  assert.equal(JSON.parse(dstMerge.getItem('zad_uid')), 'u_current_device');
  assert.deepEqual(JSON.parse(dstMerge.getItem('cnt')), { 'morning:w1': 3, 'evening:sayyid': 1 });
  assert.deepEqual(JSON.parse(dstMerge.getItem('fav')), ['mrn1', 'w1', 'sayyid']);
  assert.equal(JSON.parse(dstMerge.getItem('tas')), 150);
  const mergedChats = JSON.parse(dstMerge.getItem('zad_chats_v1:u_current_device'));
  assert.equal(mergedChats.conversations.length, 2);
  assert.equal(dstMerge.getItem('zad_chats_v1:u_old_1'), null);

  // 5. Replace restore replaces data cleanly while preserving zad_uid & re-keying chats
  const dstReplace = makeStorage({
    zad_uid: 'u_current_device',
    fav: ['mrn1'],
    tas: 999,
  });
  ZadBackup.applyBackup(dstReplace, vRes.backup, { mode: 'replace', currentUid: 'u_current_device' });
  assert.equal(JSON.parse(dstReplace.getItem('zad_uid')), 'u_current_device');
  assert.deepEqual(JSON.parse(dstReplace.getItem('fav')), ['w1', 'sayyid']);
  assert.equal(JSON.parse(dstReplace.getItem('tas')), 99);
  const replacedChats = JSON.parse(dstReplace.getItem('zad_chats_v1:u_current_device'));
  assert.equal(replacedChats.conversations[0].id, 'c1');

  // 6. Verify wiring in index.html, server.js, buildStaticDist, and Android bridge
  assert.ok(html.includes('/lib/zad-backup.js'));
  assert.ok(html.includes('نسخة احتياطية'));
  assert.ok(html.includes('onclick="backupExport()"'));
  assert.ok(html.includes('onclick="backupImportAsk()"'));
  assert.ok(html.includes('id="bkm"'));
  assert.ok(html.includes("backupApply('merge')"));
  assert.ok(html.includes("backupApply('replace')"));

  const srv = fs.readFileSync(path.join(rootDir, 'server.js'), 'utf8');
  assert.ok(srv.includes('/lib/zad-backup.js'));

  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-backup.js')));

  // Verify Java bridge generates valid balanced methods saveBackupFile & shareBackupFile
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hassana-backup-java-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'public', 'icons'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'public', 'icons', 'icon-512.png'), 'png');
    const mainDir = path.join(tmpRoot, 'android', 'app', 'src', 'main');
    fs.mkdirSync(path.join(mainDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(mainDir, 'res'), { recursive: true });
    fs.writeFileSync(
      path.join(mainDir, 'AndroidManifest.xml'),
      '<?xml version="1.0" encoding="utf-8"?><manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:label="حسنة"></application></manifest>',
      'utf8'
    );
    fs.writeFileSync(
      path.join(mainDir, 'assets', 'capacitor.plugins.json'),
      JSON.stringify([{ pkg: '@capacitor/local-notifications' }]),
      'utf8'
    );
    configureAndroidProject(tmpRoot);
    const bridgeJava = fs.readFileSync(
      path.join(mainDir, 'java', 'com', 'hassana', 'app', 'HassanaWidgetBridgePlugin.java'),
      'utf8'
    );
    assert.ok(bridgeJava.includes('public void saveBackupFile(PluginCall call)'));
    assert.ok(bridgeJava.includes('public void shareBackupFile(PluginCall call)'));
    assert.equal((bridgeJava.match(/\{/g) || []).length, (bridgeJava.match(/\}/g) || []).length);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Phase 4 RTL counters, aria-atomic toast, modal focus traps + inert, >=44px hit targets, and hardened esc()', () => {
  const vm = require('node:vm');
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

  // 4.1 RTL counters use "من" instead of "/"
  assert.ok(html.includes('ar(c)+" من "+ar(n)'));
  assert.ok(html.includes('<small id="bs">${ar(cyc(n))} من ${ar(33)}</small>'));
  assert.ok(html.includes('$("#bs").textContent=ar(cyc(n))+" من "+ar(33)'));
  assert.ok(html.includes('أتممت ${ar(0)} من ${ar(5)}'));
  assert.ok(html.includes('"أتممت "+ar(spN)+" من "+ar(5)'));
  assert.ok(html.includes('<span class="dc">${c?ar(d)+" من "+ar(t):ar(pc)+"%"}</span>'));

  // 4.2 #toast has aria-atomic="true"
  assert.ok(html.includes('<div class="toast" id="toast" role="status" aria-live="polite" aria-atomic="true"></div>'));

  // 4.3 Unified focus trap & inert handling across modals
  assert.ok(html.includes('function trapSyncBg()'));
  assert.ok(html.includes('function trapFocusables(m)'));
  assert.ok(html.includes('function trapEnter(m,preferred)'));
  assert.ok(html.includes('TRAP_BG_SEL="#app,.tabbar,#zad-fab-wrap"'));
  assert.ok(html.includes('if(e.key==="Tab")'));
  assert.ok(html.includes('trapEnter(G("hcp"))'));
  assert.ok(html.includes('trapEnter(G("dayp"))'));
  assert.ok(html.includes('trapEnter(G("sp"))'));
  assert.ok(html.includes('trapEnter(G("apk-modal"))'));
  assert.ok(html.includes('trapEnter(G("zad-intro"))'));
  assert.ok(html.includes('trapEnter(G("zad-hist"))'));
  assert.ok(html.includes('trapEnter(G("ded-m"))'));
  assert.ok(html.includes('trapEnter(G("cs-m"))'));
  assert.ok(html.includes('trapEnter(G("cc-m"))'));
  assert.ok(html.includes('trapEnter(G("cd-m"))'));
  assert.ok(html.includes('trapEnter(G("bkm"))'));
  assert.ok(html.includes('trapEnter(document.getElementById("sw"))'));

  // 4.4 Hit targets >= 44px and >= 8px gap in .acts
  assert.ok(style.includes('.acts{flex-wrap:wrap;gap:8px}'));
  assert.ok(style.includes('.act{min-width:44px;min-height:44px;width:44px;height:44px}'));
  assert.ok(style.includes('.top-acts .back{min-width:44px;min-height:44px;width:44px;height:44px}'));
  assert.ok(style.includes('.cs-tog button{display:inline-flex;align-items:center;gap:6px;min-height:44px;'));

  // 4.5 Delegated keyboard activation for [role="button"]
  assert.ok(html.includes("const rb=e.target.closest('[role=\"button\"]')"));

  // 4.6 esc() handles nullish values, single quotes, and backticks
  const escMatch = html.match(/^const esc=s=>.+$/m);
  assert.ok(escMatch, 'Expected esc helper in index.html');
  const ctx = vm.createContext({});
  vm.runInContext(`${escMatch[0]}\nglobalThis.esc = esc;`, ctx);
  assert.equal(ctx.esc(null), '');
  assert.equal(ctx.esc(undefined), '');
  assert.equal(ctx.esc(42), '42');
  assert.equal(ctx.esc(`<div title="a" data-x='b'>\`x\` & y</div>`), '&lt;div title=&quot;a&quot; data-x=&#39;b&#39;&gt;&#96;x&#96; &amp; y&lt;/div&gt;');
});

test('Phase 5 Shafi/Hanafi Asr calculation, Qibla figure-8 calibration text, and Zad local HH:MM reset time', () => {
  const vm = require('node:vm');
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const zadUsage = require('./zad-usage');

  // 5.1 pmCalc supports asrFactor=1 (Shafi) vs asrFactor=2 (Hanafi)
  const start = html.indexOf('const RAD=Math.PI/180');
  const end = html.indexOf('/* ── مواقيت الصلاة: الواجهة');
  assert.ok(start !== -1 && end > start, 'Expected astronomical pmCalc block in index.html');
  const mathSrc = html.slice(start, end);
  const ctx = vm.createContext({});
  vm.runInContext(`${mathSrc}\nglobalThis.pmCalc = pmCalc;`, ctx);

  const sampleDate = new Date(2026, 4, 15, 12, 0, 0);
  const method = { n: 'رابطة العالم الإسلامي', f: 18, i: 17, d: 1 };
  const shafi = ctx.pmCalc(24.7136, 46.6753, sampleDate, method, false, 1);
  const hanafi = ctx.pmCalc(24.7136, 46.6753, sampleDate, method, false, 2);
  const defaultCalc = ctx.pmCalc(24.7136, 46.6753, sampleDate, method, false);
  assert.ok(shafi && hanafi && defaultCalc);
  assert.equal(defaultCalc.asr, shafi.asr);
  assert.equal(hanafi.fajr, shafi.fajr);
  assert.equal(hanafi.dhuhr, shafi.dhuhr);
  assert.equal(hanafi.maghrib, shafi.maghrib);
  assert.equal(hanafi.isha, shafi.isha);
  assert.ok(hanafi.asr - shafi.asr >= 30 * 60 * 1000, 'Hanafi Asr must be significantly later than Shafi Asr');
  assert.ok(hanafi.asr < hanafi.maghrib, 'Hanafi Asr must remain before Maghrib');

  // ptDay cache key includes paKey, and ptRender shows Shafi/Hanafi buttons + Karachi hint
  assert.ok(html.includes('function paKey(){return ls.get("pa","shafi")==="hanafi"?"hanafi":"shafi"}'));
  assert.ok(html.includes('const k=pmKey(),pa=paKey(),id=d.toDateString()+"|"+l+"|"+k+"|"+pa'));
  assert.ok(html.includes('onclick="paSet(\'shafi\')">شافعي</button>'));
  assert.ok(html.includes('onclick="paSet(\'hanafi\')">حنفي</button>'));
  assert.ok(html.includes('pmCur==="kar"?`<p class="note pa-note">غالبًا يُستخدم مع العصر الحنفي</p>`:""'));

  // 5.2 Qibla figure-8 calibration text
  assert.ok(html.includes('ضع الهاتف أفقيًا، وحرّكه على شكل 8 للمعايرة'));

  // 5.3 ZadUsage.formatResetLocalTime formats local HH:MM with 24h zero-padding
  assert.equal(typeof zadUsage.formatResetLocalTime, 'function');
  const utcSample = Date.UTC(2026, 4, 15, 7, 5, 0);
  assert.equal(zadUsage.formatResetLocalTime(utcSample, { timeZone: 'UTC' }), 'يتجدد الحد اليومي عند 07:05');
  assert.equal(zadUsage.formatResetLocalTime(utcSample, { timeZone: 'Asia/Riyadh' }), 'يتجدد الحد اليومي عند 10:05');
  assert.equal(zadUsage.formatResetLocalTime(Date.UTC(2026, 4, 15, 0, 0, 0), { timeZone: 'UTC' }), 'يتجدد الحد اليومي عند 00:00');
  assert.ok(html.includes('window.ZadUsage.formatResetLocalTime(sum.resetAt)'));
});

test('Phase 6 Zad .zq quote box-decoration-break and persistent disclaimer above input & in intro dialog', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  const disclaimer = 'زاد مساعد آلي وقد يخطئ. راجع المصادر المذكورة، وللفتوى اسأل أهل العلم.';

  assert.ok(style.includes('.zq{display:inline;font-family:var(--f-quran);font-size:1.14em;line-height:2;color:var(--accent);background:color-mix(in srgb,var(--gold) 12%,transparent);padding:2px 6px;border-radius:8px;-webkit-box-decoration-break:clone;box-decoration-break:clone}'));
  assert.ok(style.includes('.zad-dock{'));
  assert.ok(style.includes('.zad-disc{'));
  assert.ok(style.includes('font-size:12px'));
  assert.ok(style.includes('padding-bottom:132px'));
  assert.ok(html.includes(`<div class="zad-dock"><p class="zad-disc">${disclaimer}</p><div class="zad-bar">`));
  assert.ok(html.includes(`<p class="zintro-disc">${disclaimer}</p>`));
});

test('Phase 7 compact repeat hero, reordered home cards, dismissible install banner, compact welc, and Zad FAB scroll tuck', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

  // 7.1 User-controlled hero size toggle (large by default, toggles compact via hero_compact)
  assert.ok(style.includes('.hero.compact{'));
  assert.ok(style.includes('.hero-sz{'));
  assert.ok(html.includes('function heroToggleSize()'));
  assert.ok(html.includes('const heroCompact=!!ls.get("hero_compact",0);'));
  assert.ok(html.includes('<button type="button" class="hero${heroCompact?" compact":""}" id="hero-card"'));
  assert.ok(html.includes('onclick="heroToggleSize()"'));
  assert.ok(!html.includes('ls.set("hero_seen",1)'), 'hero must not auto-shrink on first view');

  // 7.2 Home card order: dynamic layoutHomeOrder() defaulting to pair (ded, fa) -> feat -> #ins -> stats
  const ZadLayout = require('./zad-layout');
  assert.deepEqual(ZadLayout.DEFAULT_HOME_ORDER, ['pair', 'feat', 'stats', 'log', 'search', 'daily', 'lib', 'pt']);
  assert.deepEqual(ZadLayout.DEFAULT_PAIR_ORDER, ['ded', 'fa']);
  const homeStart = html.indexOf('function home(){');
  const homeEnd = html.indexOf('/* ── فاستبقوا الخيرات', homeStart);
  const homeSrc = html.slice(homeStart, homeEnd);
  assert.ok(homeSrc.includes('const pairOrder=layoutPairOrder(),libOrder=layoutLibOrder(),homeOrder=layoutHomeOrder();'));
  assert.ok(homeSrc.includes('pair:`<div class="home-pair" data-hs="1">${pairOrder.map(k=>k==="fa"?faCard():dedHomeBanner()).join("")}</div>`'));
  assert.ok(homeSrc.includes('feat:`<button class="feat" data-hs="1"'));
  assert.ok(homeSrc.includes("'<div id=\"ins\" data-hs=\"1\"></div>'"));
  assert.ok(homeSrc.includes('stats:`<div class="stats" data-hs="1">'));
  assert.ok(homeSrc.includes('${homeOrder.map((k,idx)=>layWrapHome(k,idx,homeOrder.length,blocks[k]||"")).join("")}'));

  // 7.3 Dismissible install banner
  assert.ok(style.includes('.ins-row{'));
  assert.ok(style.includes('.ins-x{'));
  assert.ok(html.includes('function insDismiss(){ls.set("ins_dismiss",1);insUpd()}'));
  assert.ok(html.includes('if(stand()||ls.get("ins_dismiss",0)){e.innerHTML="";return}'));
  assert.ok(html.includes('onclick="insDismiss()"'));

  // 7.4 Compact .welc
  assert.ok(style.includes('.welc{display:flex;align-items:center;justify-content:space-between;'));
  assert.ok(html.includes('<div class="welc"><div class="welc-t"><h2>لم تبدأ بعد</h2>'));

  // 7.5 Zad FAB inline-start default, 0.8 opacity, 3s scroll tuck + restore
  assert.ok(style.includes('opacity:.8;'));
  assert.ok(style.includes('--fab-tuck'));
  assert.ok(html.includes('function zadDefaultFabPos()'));
  assert.ok(html.includes('function zadFabTuck()'));
  assert.ok(html.includes('function zadFabUntuck()'));
  assert.ok(html.includes('zadTuckStartTimer=setTimeout(()=>{zadTuckStartTimer=null;zadFabTuck()},3000)'));
});

test('Phase 8 externalized Quran dataset, deferred lib scripts, async loading/retry UI, and sw.js precache', () => {
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  const quranPath = path.join(rootDir, 'public', 'data', 'quran-v1.txt');

  assert.ok(fs.existsSync(quranPath), 'public/data/quran-v1.txt must exist');
  const quranTxt = fs.readFileSync(quranPath, 'utf8');
  const ayahLines = quranTxt.split('\n').filter((l) => l && l[0] !== '#');
  assert.equal(ayahLines.length, 6236);
  assert.ok(ayahLines[0].startsWith('1|1|'));
  assert.ok(ayahLines[ayahLines.length - 1].startsWith('114|6|'));
  assert.ok(quranTxt.includes('Tanzil Project'));

  assert.ok(!html.includes('id="qtz"'), 'inline qtz script should be removed from index.html');
  assert.ok(Buffer.byteLength(html, 'utf8') < 450000, 'index.html should drop the ~659KB inline Quran dump');

  const libScripts = html.match(/<script\b[^>]*src="\/lib\/zad-[^"]+"[^>]*>/g) || [];
  assert.equal(libScripts.length, 8);
  for (const tag of libScripts) {
    assert.ok(/\bdefer\b/.test(tag), `Expected defer on ${tag}`);
  }
  assert.ok(html.includes('function hassanaBoot()'));
  assert.ok(html.includes('DOMContentLoaded'));

  assert.ok(html.includes('fetch("/data/quran-v1.txt")'));
  assert.ok(html.includes('جارٍ تحميل نص القرآن...'));
  assert.ok(html.includes('onclick="khRetry()"'));

  assert.ok(sw.includes("const VERSION = 'hasana-v33';"));
  assert.ok(sw.includes("isHtmlAssetMismatch"));
  assert.ok(sw.includes("'/lib/zad-backup.js'"));
  assert.ok(sw.includes("'/lib/zad-layout.js'"));
  assert.ok(sw.includes("'/data/quran-v1.txt'"));

  const srv = fs.readFileSync(path.join(rootDir, 'server.js'), 'utf8');
  assert.ok(srv.includes("res.status(404).type('text/plain').send('Not found')"));

  const { buildStaticDist } = require('../scripts/build');
  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'data', 'quran-v1.txt')));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-backup.js')));
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-layout.js')));
});

test('ZadLayout ordering normalization, move/swap/reset operations, storage persistence, backup round-trip, and UI wiring', () => {
  const rootDir = path.resolve(__dirname, '..');
  const ZadLayout = require('./zad-layout');
  const ZadBackup = require('./zad-backup');
  const { buildStaticDist } = require('../scripts/build');

  const opts = {
    adhkarIds: ['wake', 'morning', 'evening', 'sleep', 'u_cat_1'],
    duasIds: ['d1', 'd2', 'u_cat_2'],
  };

  // 1. Default normalization preserves defaults and custom IDs
  const def = ZadLayout.normalizeLayout(null, opts);
  assert.equal(def.version, 1);
  assert.deepEqual(def.home, ['pair', 'feat', 'stats', 'log', 'search', 'daily', 'lib', 'pt']);
  assert.deepEqual(def.pair, ['ded', 'fa']);
  assert.deepEqual(def.lib, ['adhkar', 'duas', 'khetma']);
  assert.deepEqual(def.adhkar, ['wake', 'morning', 'evening', 'sleep', 'u_cat_1']);
  assert.deepEqual(def.duas, ['d1', 'd2', 'u_cat_2']);

  // 2. Drops unknown/duplicate IDs and appends missing IDs cleanly
  const dirty = ZadLayout.normalizeLayout(
    {
      home: ['pt', 'bogus', 'pt', 'search'],
      pair: ['fa', 'extra'],
      lib: ['khetma', 'adhkar', 'khetma'],
      adhkar: ['u_cat_1', 'deleted_cat', 'morning'],
      duas: ['d2'],
    },
    opts
  );
  assert.deepEqual(dirty.home, ['pt', 'search', 'pair', 'feat', 'stats', 'log', 'daily', 'lib']);
  assert.deepEqual(dirty.pair, ['fa', 'ded']);
  assert.deepEqual(dirty.lib, ['khetma', 'adhkar', 'duas']);
  assert.deepEqual(dirty.adhkar, ['u_cat_1', 'morning', 'wake', 'evening', 'sleep']);
  assert.deepEqual(dirty.duas, ['d2', 'd1', 'u_cat_2']);

  // 3. Move item by delta, moveItemToIndex (drag), swapPairOrder, and resetScope
  assert.deepEqual(ZadLayout.moveItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(ZadLayout.moveItem(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.deepEqual(ZadLayout.moveItem(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
  assert.deepEqual(ZadLayout.moveItemToIndex(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(ZadLayout.moveItemToIndex(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(ZadLayout.swapPairOrder(['ded', 'fa']), ['fa', 'ded']);
  assert.deepEqual(ZadLayout.swapPairOrder(['fa', 'ded']), ['ded', 'fa']);

  const resetHome = ZadLayout.resetScope(dirty, 'home', opts);
  assert.deepEqual(resetHome.home, ZadLayout.DEFAULT_HOME_ORDER);
  assert.deepEqual(resetHome.pair, ZadLayout.DEFAULT_PAIR_ORDER);
  assert.deepEqual(resetHome.lib, dirty.lib);
  assert.deepEqual(resetHome.adhkar, dirty.adhkar);

  const resetAzk = ZadLayout.resetScope(dirty, 'adhkar', opts);
  assert.deepEqual(resetAzk.adhkar, opts.adhkarIds);
  assert.deepEqual(resetAzk.home, dirty.home);

  // 4. Storage loadLayout / saveLayout + corrupted JSON fallback
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    get length() { return mem.size; },
    key: (i) => Array.from(mem.keys())[i] || null,
  };
  mem.set(ZadLayout.LAYOUT_STORAGE_KEY, '{broken_json');
  const recovered = ZadLayout.loadLayout(mockStorage, opts);
  assert.deepEqual(recovered.home, ZadLayout.DEFAULT_HOME_ORDER);

  ZadLayout.saveLayout(mockStorage, dirty, opts);
  const reloaded = ZadLayout.loadLayout(mockStorage, opts);
  assert.deepEqual(reloaded, dirty);

  // 5. ZadBackup exports, validates, and restores hassana_layout_v1
  assert.ok(ZadBackup.isWhitelistedKey('hassana_layout_v1'));
  assert.equal(ZadBackup.validateValueForKey('hassana_layout_v1', dirty), true);
  assert.equal(ZadBackup.validateValueForKey('hassana_layout_v1', { version: 99, home: [] }), false);
  assert.equal(ZadBackup.validateValueForKey('hassana_layout_v1', { home: [123] }), false);

  const rawBackup = ZadBackup.stringifyBackup(ZadBackup.exportBackup(mockStorage, { now: 1700000000000 }));
  const parsed = ZadBackup.parseAndValidateBackup(rawBackup);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.backup.data.hassana_layout_v1, dirty);

  const dstMap = new Map();
  const dstStorage = {
    getItem: (k) => (dstMap.has(k) ? dstMap.get(k) : null),
    setItem: (k, v) => dstMap.set(k, String(v)),
    removeItem: (k) => dstMap.delete(k),
    get length() { return dstMap.size; },
    key: (i) => Array.from(dstMap.keys())[i] || null,
  };
  ZadBackup.applyBackup(dstStorage, parsed.backup, { mode: 'replace', currentUserId: 'u_test' });
  assert.deepEqual(ZadLayout.loadLayout(dstStorage, opts), dirty);

  // 5b. hero_compact is backed up and validated
  assert.ok(ZadBackup.isWhitelistedKey('hero_compact'));
  assert.equal(ZadBackup.validateValueForKey('hero_compact', 1), true);
  assert.equal(ZadBackup.validateValueForKey('hero_compact', 0), true);
  assert.equal(ZadBackup.validateValueForKey('hero_compact', true), true);
  assert.equal(ZadBackup.validateValueForKey('hero_compact', { bad: true }), false);

  // 6. UI, top-bar wiggle edit mode, server.js, sw.js, and dist wiring
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('/lib/zad-layout.js'));
  assert.ok(html.includes('id="lay-edit-btn"'));
  assert.ok(html.includes('onclick="layoutToggleEdit()"'));
  assert.ok(html.includes('@keyframes lay-wiggle'));
  assert.ok(html.includes('@keyframes lay-pulse-bd'));
  assert.ok(html.includes('data-lay-editing="1"'));
  assert.ok(html.includes('function layEditCardHtml('));
  assert.ok(html.includes('function layWrapHome('));
  assert.ok(html.includes('function layoutFlipElements('));
  assert.ok(html.includes('function layoutFlipReorder('));
  assert.ok(html.includes('function layoutSyncInlineControls('));
  assert.ok(html.includes('function layoutMoveInline('));
  assert.ok(html.includes('function layoutSwapPairInline('));
  assert.ok(html.includes('function layoutBindInlineDrag('));
  assert.ok(html.includes('main.no-fade{animation:none}'));
  assert.ok(html.includes('.lay-flipping{'));
  assert.ok(html.includes('if(layoutEditMode)layoutExitEdit()'));
  assert.ok(html.includes('else if(active.id==="lay-m")layoutClose()'));
  assert.ok(html.includes('id="home-sort-btn"'));
  assert.ok(html.includes("layoutOpen('home')"));
  assert.ok(html.includes("layoutOpen('lib')"));
  assert.ok(html.includes("layoutOpen('${V.c}')"));
  assert.ok(html.includes('id="lay-m"'));
  assert.ok(html.includes('onclick="layoutSwapPair()"'));
  assert.ok(html.includes('onclick="layoutResetTab()"'));
  assert.ok(html.includes('[data-hs][hidden]{display:none!important}'));

  const srv = fs.readFileSync(path.join(rootDir, 'server.js'), 'utf8');
  assert.ok(srv.includes('/lib/zad-layout.js'));

  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes('/lib/zad-layout.js'));

  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-layout.js')));
});

test('Phase 10 Hero smooth FLIP resize, merged Widgets pin card, removed customize card in notifView, and City/State location display', () => {
  const rootDir = path.resolve(__dirname, '..');
  const ZadWidgets = require('./zad-widgets');
  const ZadBackup = require('./zad-backup');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

  // 1. Location formatting & offline timezone fallback reject raw coordinates
  assert.equal(ZadWidgets.locCoordKey(36.75381, 3.05882), '36.75,3.06');
  assert.equal(ZadWidgets.formatLocationName('الجزائر', 'الجزائر', 'الجزائر'), 'الجزائر');
  assert.equal(ZadWidgets.formatLocationName('جدة', 'منطقة مكة المكرمة', 'السعودية'), 'جدة، منطقة مكة المكرمة');
  assert.equal(ZadWidgets.formatLocationName('', '36.75° شمالًا', 'الجزائر'), 'الجزائر');
  assert.equal(ZadWidgets.fallbackLocationByTimezone('Africa/Algiers'), 'الجزائر');
  assert.equal(ZadWidgets.fallbackLocationByTimezone('Asia/Riyadh'), 'الرياض، السعودية');
  assert.equal(ZadWidgets.fallbackLocationByTimezone('Unknown/Zone'), 'مدينتك الحالية');

  // 2. ZadBackup supports locInfo and widgetTheme
  assert.ok(ZadBackup.isWhitelistedKey('locInfo'));
  assert.ok(ZadBackup.isWhitelistedKey('widgetTheme'));
  assert.equal(ZadBackup.validateValueForKey('locInfo', { key: '36.75,3.06', label: 'الجزائر' }), true);
  assert.equal(ZadBackup.validateValueForKey('locInfo', { label: '' }), false);
  assert.equal(ZadBackup.validateValueForKey('widgetTheme', 'dark'), true);
  assert.equal(ZadBackup.validateValueForKey('widgetTheme', 'blue'), false);

  // 3. Hero smooth resize CSS & FLIP animation in index.html
  assert.ok(style.includes('.hero{position:relative;display:block;width:100%;overflow:hidden;'));
  assert.ok(style.includes('@keyframes hero-sz-pop'));
  assert.ok(html.includes('layoutFlipFromFirst(sibs,first,320)'));

  // 4. notifView merges pin buttons into Widgets card & removes "تخصيص الواجهة" card
  const notifStart = html.indexOf('function notifView(){');
  const notifEnd = html.indexOf('let backupPending=null;', notifStart);
  const notifSrc = html.slice(notifStart, notifEnd);
  assert.ok(notifSrc.includes('مظهر الويدجتس (الشاشة الرئيسية)'));
  assert.ok(notifSrc.includes('إضافة الويدجتس للشاشة الرئيسية'));
  assert.ok(notifSrc.includes("widgetPin('prayer')"));
  assert.ok(notifSrc.includes("widgetPin('cal')"));
  assert.ok(notifSrc.includes("widgetPin('dua')"));
  assert.ok(notifSrc.includes("widgetPin('adhkar')"));
  assert.ok(!notifSrc.includes('تخصيص الواجهة'), 'Customize layout card must be removed from notifView');
  assert.ok(!notifSrc.includes("layoutOpen('home')"), 'layoutOpen button must not appear inside notifView');
  assert.ok(notifSrc.includes('locDisplayName()'));

  // 5. ptRender uses locDisplayName() and never exposes raw coordinate formatting dgr(...)
  const ptStart = html.indexOf('function ptRender(){');
  const ptEnd = html.indexOf('function ptTick(){', ptStart);
  const ptSrc = html.slice(ptStart, ptEnd);
  assert.ok(ptSrc.includes('الموقع: ${esc(locDisplayName())}'));
  assert.ok(!html.includes('const dgr=('), 'Raw coordinate formatter dgr must be removed');
  assert.ok(!ptSrc.includes('شمالًا') && !ptSrc.includes('شرقًا'));
});



