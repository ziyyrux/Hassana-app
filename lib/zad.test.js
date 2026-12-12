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
  assert.equal(ZAD_MODEL, 'gemini-4-hydrogen');
  assert.ok(ZAD_WELCOME_MESSAGE.includes('زاد'));
  assert.ok(ZAD_WELCOME_MESSAGE.includes('مساعد حسنة'));
  assert.ok(ZAD_REFUSAL_MESSAGE.includes('الإسلام والقرآن الكريم والسنة النبوية والأذكار والأدعية'));
  assert.equal(ZAD_QUICK_PROMPTS.length, 6);
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('زاد'));
  assert.ok(ZAD_SYSTEM_INSTRUCTION.includes('صحيح البخاري وصحيح مسلم'));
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

test('normalizeHistory filters invalid turns, maps assistant to model, and caps length', () => {
  const raw = [
    null,
    { role: 'system', text: 'ignore' },
    { role: 'user', text: '  ' },
    { role: 'assistant', text: 'وعليكم السلام' },
    ...Array.from({ length: 20 }, (_, i) => ({ role: 'user', text: `سؤال ${i}` })),
  ];
  const out = normalizeHistory(raw);
  assert.equal(out.length, MAX_HISTORY_ITEMS);
  assert.equal(out[0].text, 'سؤال 4');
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

test('mapGeminiError maps missing key, invalid key, rate limit, unavailable, network, and fallback errors', () => {
  assert.equal(mapGeminiError(new Error('MISSING_API_KEY')).status, 503);
  assert.equal(mapGeminiError({ status: 403, message: 'PERMISSION_DENIED' }).status, 401);
  assert.equal(mapGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).status, 429);
  assert.equal(mapGeminiError({ status: 503, message: 'UNAVAILABLE' }).code, 'SERVICE_UNAVAILABLE');
  assert.equal(mapGeminiError(new Error('fetch failed')).code, 'NETWORK_ERROR');
  assert.equal(mapGeminiError(new Error('unexpected failure')).status, 502);
});

test('formatZadMarkup escapes HTML and formats Quranic verses, citations, lists, and sources', () => {
  const unsafe = escapeHtml('<script>alert(1)</script>');
  assert.equal(unsafe, '&lt;script&gt;alert(1)&lt;/script&gt;');

  const formatted = formatZadMarkup(
    'قال الله تعالى: ﴿رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً﴾ [سورة البقرة: 201]\n\n**فائدة:**\n- داوم على الذكر.\n\nالمصادر والمراجع:\n- سورة البقرة: آية 201.'
  );
  assert.ok(formatted.includes('<span class="zq">﴿رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً﴾</span>'));
  assert.ok(formatted.includes('<span class="zref">[سورة البقرة: 201]</span>'));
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

test('Vercel serverless /api/zad/chat validates method, body, and missing API key cleanly', async () => {
  const getRes = createMockRes();
  await chatHandler({ method: 'GET' }, getRes);
  assert.equal(getRes.statusCode, 405);

  const badJsonReq = Readable.from(['{invalid json']);
  badJsonReq.method = 'POST';
  const badJsonRes = createMockRes();
  await chatHandler(badJsonReq, badJsonRes);
  assert.equal(badJsonRes.statusCode, 400);
  assert.equal(badJsonRes.body.code, 'INVALID_REQUEST');

  const emptyReq = { method: 'POST', body: { message: '   ' } };
  const emptyRes = createMockRes();
  await chatHandler(emptyReq, emptyRes);
  assert.equal(emptyRes.statusCode, 400);

  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const noKeyReq = { method: 'POST', body: { message: 'ما هو دعاء الاستخارة؟' } };
    const noKeyRes = createMockRes();
    await chatHandler(noKeyReq, noKeyRes);
    assert.equal(noKeyRes.statusCode, 503);
    assert.equal(noKeyRes.body.code, 'MISSING_API_KEY');
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('handleZadChat invokes Gemini client with Zad system instruction and returns reply', async () => {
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
      history: [{ role: 'assistant', text: 'مرحبًا' }],
    }),
  ]);
  rawBodyReq.method = 'POST';
  const res = createMockRes();

  await handleZadChat(rawBodyReq, res, { getClient: () => mockClient });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.reply, 'وعليكم السلام ورحمة الله وبركاته 🌿');
  assert.equal(capturedParams.model, ZAD_MODEL);
  assert.equal(capturedParams.contents.length, 2);
  assert.equal(capturedParams.config.systemInstruction, ZAD_SYSTEM_INSTRUCTION);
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

test('getAiClient trims API key and disables SDK internal retry storm (attempts=1)', () => {
  resetZadServiceState();
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '  test-key-with-whitespace \n';
  try {
    const client = getAiClient();
    assert.equal(client.apiClient.getApiKey(), 'test-key-with-whitespace');
    const httpOpts = client.apiClient.clientOptions.httpOptions;
    assert.equal(httpOpts.retryOptions.attempts, 1);
  } finally {
    resetZadServiceState();
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
  }
});

test('generateWithRetry never retries 4xx/RESOURCE_EXHAUSTED and retries transient 503 once', async () => {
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
  const ok = await generateWithRetry(mock503, {}, { sleep: async () => {} });
  assert.equal(calls503, 2);
  assert.equal(ok.text, 'تمت الإجابة');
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
    body: { message: 'ما فضل الذكر؟', history: [] },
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
    { method: 'POST', body: { message: 'سؤال ١' } },
    r1,
    { getClient: () => failingClient, keyFingerprint: 'key-old', now: () => clock }
  );
  assert.equal(r1.statusCode, 429);
  assert.equal(r1.body.code, 'QUOTA_EXHAUSTED');
  assert.equal(r1.body.source, 'gemini');
  assert.equal(r1.body.retryAfterSeconds, 120);
  assert.equal(r1.headers['Retry-After'], '120');
  assert.equal(upstreamCalls, 1);

  // Advance 30s -> still in cooldown, must short-circuit without calling upstream
  clock += 30_000;
  const r2 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٢' } },
    r2,
    { getClient: () => failingClient, keyFingerprint: 'key-old', now: () => clock }
  );
  assert.equal(r2.statusCode, 429);
  assert.equal(r2.body.source, 'zad_limiter');
  assert.equal(r2.body.retryAfterSeconds, 90);
  assert.equal(r2.headers['Retry-After'], '90');
  assert.equal(upstreamCalls, 1);

  // Rotating key fingerprint bypasses old key cooldown immediately
  const r3 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٣' } },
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
});

test('handleZadChat returns usage metadata and enforces per-user daily token limit on warm instances', async () => {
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

  // Second request for same userId exceeds 500 dailyTokenLimit -> short-circuited before calling Gemini
  const res2 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٢', userId: 'u_quota_test' } },
    res2,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, now: () => clock + 1000 }
  );
  assert.equal(res2.statusCode, 429);
  assert.equal(res2.body.code, 'USER_DAILY_LIMIT');
  assert.equal(calls, 1);

  // Different userId is unaffected
  const res3 = createMockRes();
  await handleZadChat(
    { method: 'POST', body: { message: 'سؤال ٣', userId: 'u_other' } },
    res3,
    { getClient: () => mockClient, keyFingerprint: 'fp-quota', dailyTokenLimit: 500, now: () => clock + 2000 }
  );
  assert.equal(res3.statusCode, 200);
  assert.equal(calls, 2);
});

test('Zad endpoints send CORS headers and handle OPTIONS preflight for Android WebView', async () => {
  const { handleZadConfig } = require('./zad-service');
  const optCfg = createMockRes();
  await handleZadConfig({ method: 'OPTIONS' }, optCfg);
  assert.equal(optCfg.statusCode, 204);
  assert.equal(optCfg.headers['Access-Control-Allow-Origin'], '*');

  const getCfg = createMockRes();
  await handleZadConfig({ method: 'GET' }, getCfg);
  assert.equal(getCfg.statusCode, 200);
  assert.equal(getCfg.headers['Access-Control-Allow-Origin'], '*');

  const optChat = createMockRes();
  await handleZadChat({ method: 'OPTIONS' }, optChat);
  assert.equal(optChat.statusCode, 204);
  assert.equal(optChat.headers['Access-Control-Allow-Origin'], '*');
  assert.ok(optChat.headers['Access-Control-Allow-Headers'].includes('Idempotency-Key'));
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
      '<p class="by">By ziad</p><div class="by-links"><a href="https://www.instagram.com/hassana.app?cnvx=MWFnbHhjZjBhdXA2dw==" target="_blank" rel="noopener noreferrer" aria-label="Instagram hassana.app">${ic("ig")}<span>hassana.app</span></a><a href="mailto:ziyyrux@gmail.com">ziyyrux@gmail.com</a></div>'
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

test('ZadWidgets sync/deep-link logic and Android home-screen widgets generate valid assets', () => {
  const os = require('node:os');
  const rootDir = path.resolve(__dirname, '..');
  const ZadWidgets = require('./zad-widgets');
  const { patchAndroidManifestXml, configureAndroidProject } = require('../scripts/build-apk');
  const { buildStaticDist } = require('../scripts/build');

  assert.equal(ZadWidgets.normalizeWidgetTarget('daily'), 'daily');
  assert.equal(ZadWidgets.normalizeWidgetTarget(' DUAS '), 'duas');
  assert.equal(ZadWidgets.normalizeWidgetTarget('Prayer'), 'prayer');
  assert.equal(ZadWidgets.normalizeWidgetTarget('unknown'), '');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?widget=daily'), 'daily');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?foo=1&widget=duas'), 'duas');
  assert.equal(ZadWidgets.readUrlWidgetTarget('?widget=evil'), '');

  const payload = ZadWidgets.buildWidgetSyncPayload({
    loc: [36.7538, 3.0588],
    pmKey: 'dz',
    dayKey: '2026-12-05',
    appTheme: 'light',
    widgetTheme: 'SYSTEM',
    progress: { morning: [5, 22], evening: [0, 22], sleep: [8, 8], wake: [1, 2] },
  });
  assert.equal(payload.hasLoc, true);
  assert.equal(payload.lat, 36.7538);
  assert.equal(payload.lng, 3.0588);
  assert.equal(payload.pmKey, 'dz');
  assert.equal(payload.appTheme, 'light');
  assert.equal(payload.widgetTheme, 'system');
  assert.equal(payload.morningDone, 5);
  assert.equal(payload.morningTotal, 22);
  assert.equal(payload.sleepDone, 8);

  assert.equal(ZadWidgets.normalizeWidgetTheme('LIGHT'), 'light');
  assert.equal(ZadWidgets.normalizeWidgetTheme('invalid'), 'app');
  assert.equal(ZadWidgets.normalizeAppTheme('LIGHT'), 'light');
  assert.equal(ZadWidgets.normalizeAppTheme(''), 'dark');

  const emptyPayload = ZadWidgets.buildWidgetSyncPayload({});
  assert.equal(emptyPayload.hasLoc, false);
  assert.equal(emptyPayload.pmKey, 'mwl');
  assert.equal(emptyPayload.appTheme, 'dark');
  assert.equal(emptyPayload.widgetTheme, 'app');

  // Verify AndroidManifest patching adds all 3 widget receivers idempotently
  const baseManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="حسنة">
    </application>
</manifest>`;
  const patchedOnce = patchAndroidManifestXml(baseManifest);
  assert.ok(patchedOnce.includes('.PrayerWidgetProvider'));
  assert.ok(patchedOnce.includes('.DuaWidgetProvider'));
  assert.ok(patchedOnce.includes('.AdhkarWidgetProvider'));
  assert.equal((patchedOnce.match(/android:exported="true"/g) || []).length, 3);
  assert.ok(!patchedOnce.includes('android:exported="false"'));
  assert.ok(patchedOnce.includes('android.appwidget.action.APPWIDGET_UPDATE'));
  assert.ok(patchedOnce.includes('com.hassana.app.ACTION_NEXT_DUA'));
  assert.ok(patchedOnce.includes('@xml/widget_prayer_info'));
  assert.ok(patchedOnce.includes('@xml/widget_dua_info'));
  assert.ok(patchedOnce.includes('@xml/widget_adhkar_info'));
  // Calling twice should not duplicate receivers, and stale exported="false" receivers get upgraded to "true"
  const patchedTwice = patchAndroidManifestXml(patchedOnce);
  assert.equal(patchedTwice.match(/PrayerWidgetProvider/g).length, 1);
  const staleManifest = patchedOnce.replace(/android:exported="true"/g, 'android:exported="false"');
  const upgradedManifest = patchAndroidManifestXml(staleManifest);
  assert.equal((upgradedManifest.match(/android:exported="true"/g) || []).length, 3);
  assert.ok(!upgradedManifest.includes('android:exported="false"'));

  // Verify configureAndroidProject creates all Java + XML files cleanly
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
      'HassanaDuaBank.java',
      'HassanaWidgetTextRenderer.java',
      'HassanaWidgetUpdater.java',
      'PrayerWidgetProvider.java',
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
    assert.ok(rendererJava.includes('int textColor'));
    assert.ok(rendererJava.includes('paint.setColor(textColor)'));

    const mainJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'MainActivity.java'), 'utf8');
    assert.ok(mainJava.includes('onConfigurationChanged'));
    assert.ok(mainJava.includes('HassanaWidgetUpdater.updateAll(this)'));

    const updaterJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'HassanaWidgetUpdater.java'), 'utf8');
    assert.ok(updaterJava.includes('isDarkTheme(Context context)'));
    assert.ok(updaterJava.includes('widget_theme'));
    assert.ok(updaterJava.includes('app_theme'));

    const bridgeJava = fs.readFileSync(path.join(mainDir, 'java', 'com', 'hassana', 'app', 'HassanaWidgetBridgePlugin.java'), 'utf8');
    assert.ok(bridgeJava.includes('optInt(call, "morningDone", 0)'));
    assert.ok(!bridgeJava.includes('call.getBoolean("hasLoc", false)'));
    assert.ok(bridgeJava.includes('app_theme'));
    assert.ok(bridgeJava.includes('widget_theme'));
    assert.ok(bridgeJava.includes('public void saveCardImage(PluginCall call)'));
    assert.ok(bridgeJava.includes('public void shareCardImage(PluginCall call)'));
    assert.ok(bridgeJava.includes('MediaStore.Images.Media.EXTERNAL_CONTENT_URI'));
    assert.ok(bridgeJava.includes('FileProvider.getUriForFile'));

    const expectedLayouts = [
      'widget_prayer.xml',
      'widget_prayer_light.xml',
      'widget_prayer_dark.xml',
      'widget_prayer_preview.xml',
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
      if (file.endsWith('_light.xml') || file.endsWith('_dark.xml')) {
        assert.ok(!xml.includes('@color/widget_'), `${file} must use concrete hex colors`);
        assert.ok(!xml.includes('android:tint='), `${file} must not tint rendered bitmaps`);
      }
    }

    const prayerLayout = fs.readFileSync(path.join(mainDir, 'res', 'layout', 'widget_prayer.xml'), 'utf8');
    assert.ok(prayerLayout.includes('<Chronometer'));
    assert.ok(prayerLayout.includes('حسنة · الصلاة القادمة'));
    assert.ok(prayerLayout.includes('@font/alexandria_semibold'));
    assert.ok(prayerLayout.includes('@color/widget_text_primary'));
    assert.ok(prayerLayout.includes('widget_prayer_name_img'));
    assert.ok(prayerLayout.includes('android:tintMode="src_in"'));
    assert.ok(prayerLayout.indexOf('widget_prayer_time') < prayerLayout.indexOf('widget_prayer_date'));
    const prayerPreview = fs.readFileSync(path.join(mainDir, 'res', 'layout', 'widget_prayer_preview.xml'), 'utf8');
    assert.ok(!prayerPreview.includes('<Chronometer'));
    assert.ok(prayerPreview.includes('الأحد 6 ديسمبر'));

    const adhkarLayout = fs.readFileSync(path.join(mainDir, 'res', 'layout', 'widget_adhkar.xml'), 'utf8');
    assert.ok(adhkarLayout.includes('ابدأ أذكارك'));
    assert.ok(adhkarLayout.includes('أذكاري'));
    assert.ok(adhkarLayout.includes('widget_adhkar_title_img'));
    assert.ok(adhkarLayout.includes('@drawable/widget_bg_badge'));
    assert.ok(adhkarLayout.includes('@drawable/widget_btn_primary'));
    assert.ok(adhkarLayout.includes('@font/amiri_quran'));

    const duaLayout = fs.readFileSync(path.join(mainDir, 'res', 'layout', 'widget_dua.xml'), 'utf8');
    assert.ok(duaLayout.includes('widget_dua_refresh'));
    assert.ok(duaLayout.includes('widget_dua_text_img'));
    assert.ok(duaLayout.includes('@drawable/widget_btn_circle'));
    assert.ok(duaLayout.includes('@font/ibm_plex_sans_arabic_medium'));

    const expectedDrawables = [
      'widget_bg_card.xml',
      'widget_bg_badge.xml',
      'widget_btn_circle.xml',
      'widget_btn_primary.xml',
      'widget_countdown_box.xml',
      'ic_widget_dhikr.xml',
      'ic_widget_prayer.xml',
      'ic_widget_spark.xml',
      'ic_widget_refresh.xml',
      'ic_widget_book.xml',
    ];
    for (const file of expectedDrawables) {
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'drawable', file)), `Missing light drawable: ${file}`);
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'drawable-night', file)), `Missing dark drawable: ${file}`);
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'drawable', file.replace(/\.xml$/, '_light.xml'))), `Missing explicit light drawable: ${file}`);
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'drawable', file.replace(/\.xml$/, '_dark.xml'))), `Missing explicit dark drawable: ${file}`);
    }

    const lightColors = fs.readFileSync(path.join(mainDir, 'res', 'values', 'widget_colors.xml'), 'utf8');
    assert.ok(lightColors.includes('#202B27'));
    assert.ok(lightColors.includes('#78877E'));
    assert.ok(lightColors.includes('#8D7035'));
    assert.ok(lightColors.includes('#F1ECD9'));

    const darkColors = fs.readFileSync(path.join(mainDir, 'res', 'values-night', 'widget_colors.xml'), 'utf8');
    assert.ok(darkColors.includes('#F1ECD9'));
    assert.ok(darkColors.includes('#B7C4BC'));
    assert.ok(darkColors.includes('#E2C77D'));

    const lightCard = fs.readFileSync(path.join(mainDir, 'res', 'drawable', 'widget_bg_card.xml'), 'utf8');
    assert.ok(lightCard.includes('#FFFFFF') && lightCard.includes('#F7F6F0'));
    const darkCard = fs.readFileSync(path.join(mainDir, 'res', 'drawable-night', 'widget_bg_card.xml'), 'utf8');
    assert.ok(darkCard.includes('#123C32') && darkCard.includes('#0B231D'));

    const expectedFonts = [
      'alexandria_medium.ttf',
      'alexandria_semibold.ttf',
      'amiri_quran.ttf',
      'ibm_plex_sans_arabic_regular.ttf',
      'ibm_plex_sans_arabic_medium.ttf',
    ];
    for (const fontFile of expectedFonts) {
      assert.ok(fs.existsSync(path.join(mainDir, 'res', 'font', fontFile)), `Missing widget font: ${fontFile}`);
      assert.ok(fs.existsSync(path.join(mainDir, 'assets', 'widget_fonts', fontFile)), `Missing widget asset font: ${fontFile}`);
    }

    const adhkarInfo = fs.readFileSync(path.join(mainDir, 'res', 'xml', 'widget_adhkar_info.xml'), 'utf8');
    assert.ok(adhkarInfo.includes('android:minHeight="110dp"'));
    assert.ok(adhkarInfo.includes('android:targetCellHeight="2"'));

    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'xml', 'widget_prayer_info.xml')));
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'xml', 'widget_dua_info.xml')));
    assert.ok(fs.existsSync(path.join(mainDir, 'res', 'values-ar', 'widget_strings.xml')));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // Verify buildStaticDist & sw.js include zad-widgets.js and build-apk.yml supports feat/** without publishing Release
  const distDir = buildStaticDist(rootDir);
  assert.ok(fs.existsSync(path.join(distDir, 'lib', 'zad-widgets.js')));
  const sw = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
  assert.ok(sw.includes('/lib/zad-widgets.js'));
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('widgetSetTheme('));
  assert.ok(html.includes('appTheme:widgetAppTheme()'));
  assert.ok(html.includes('widgetTheme:loadWidgetTheme()'));
  const wf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'build-apk.yml'), 'utf8');
  assert.ok(wf.includes('"feat/**"'));
  assert.ok(wf.includes("if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/master'"));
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







