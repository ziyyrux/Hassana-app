(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ZadDhikrPath = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TARGET_STEPS = 100;
  const STORAGE_KEY = 'hassana_dhikr_path_v1';
  const MILESTONES = [25, 50, 75, 100];

  const DHIKR_PRESETS = [
    { id: 'istighfar', text: 'أستغفر الله', label: 'الاستغفار', hint: 'استغفر الله مع كل قفزة' },
    { id: 'tasbih', text: 'سبحان الله', label: 'التسبيح', hint: 'سبّح الله في كل خطوة' },
    { id: 'tahmid', text: 'الحمد لله', label: 'التحميد', hint: 'احمد الله على نعمه' },
    { id: 'tahlil', text: 'لا إله إلا الله', label: 'التهليل', hint: 'جدّد التوحيد في قلبك' },
    { id: 'takbir', text: 'الله أكبر', label: 'التكبير', hint: 'عظّم الله في كل خطوة' },
    { id: 'salawat', text: 'اللهم صلِّ على محمد', label: 'الصلاة على النبي', hint: 'أكثر من الصلاة على النبي ﷺ' },
  ];

  function getPreset(presetId) {
    return DHIKR_PRESETS.find((p) => p.id === presetId) || DHIKR_PRESETS[0];
  }

  function seededHash(n) {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function createCourse(targetSteps = TARGET_STEPS, seed = 1) {
    const count = Math.max(10, Math.min(300, Math.round(Number(targetSteps) || TARGET_STEPS)));
    const stones = [];
    const stepSpacing = 4.2;

    for (let i = 0; i <= count; i++) {
      const n1 = seededHash(i * 3 + seed);
      const n2 = seededHash(i * 7 + seed + 19);
      const n3 = seededHash(i * 11 + seed + 41);

      const wave = i === 0 ? 0 : Math.sin(i * 0.42) * 1.15 + Math.cos(i * 0.17) * 0.65;
      const jitterX = i === 0 ? 0 : (n1 - 0.5) * 0.42;
      const isFinal = i === count;
      const isMilestone = i > 0 && i % 25 === 0;

      stones.push({
        index: i,
        x: isFinal ? wave * 0.35 : wave + jitterX,
        y: isFinal ? 0.32 : (n2 - 0.5) * 0.14 + (isMilestone ? 0.12 : 0),
        z: i * stepSpacing,
        radiusX: isFinal ? 2.55 : isMilestone ? 1.52 : 1.08 + n3 * 0.24,
        radiusZ: isFinal ? 2.3 : isMilestone ? 1.38 : 0.92 + n1 * 0.22,
        thickness: isFinal ? 0.72 : 0.42 + n2 * 0.14,
        tilt: (n3 - 0.5) * 0.08,
        seed: n1,
        isMilestone,
        isFinal,
        // Subtle 7-vertex polygon shape factors for jagged natural rock slabs
        verts: Array.from({ length: 8 }, (_, k) => {
          const vRand = seededHash(i * 19 + k * 5 + seed);
          return 0.84 + vRand * 0.26;
        }),
      });
    }

    return {
      targetSteps: count,
      stepSpacing,
      stones,
    };
  }

  function createGameState(options = {}) {
    const targetSteps = Math.max(10, Math.min(300, Math.round(Number(options.targetSteps) || TARGET_STEPS)));
    const preset = getPreset(options.presetId);
    const course = createCourse(targetSteps, options.seed || 1);
    const startPhase = options.autostart ? 'playing' : 'title';
    const startStone = course.stones[0];

    return {
      phase: startPhase, // 'title' | 'playing' | 'completed'
      presetId: preset.id,
      targetSteps,
      course,
      step: 0,
      fromStep: 0,
      toStep: 0,
      isJumping: false,
      jumpProgress: 0,
      jumpDuration: 0.27,
      bufferedJump: false,
      landImpact: 0,
      milestoneFlash: 0,
      lastMilestone: 0,
      elapsedMs: 0,
      sessionJumps: 0,
      cameraX: startStone.x,
      cameraY: startStone.y + 2.35,
      cameraZ: startStone.z - 2.4,
      ambientTime: 0,
      muted: Boolean(options.muted),
    };
  }

  function setPreset(state, presetId) {
    const preset = getPreset(presetId);
    return Object.assign({}, state, { presetId: preset.id });
  }

  function startRun(state, options = {}) {
    const targetSteps = state && state.targetSteps ? state.targetSteps : TARGET_STEPS;
    const presetId = options.presetId || (state && state.presetId) || 'istighfar';
    const fresh = createGameState({
      targetSteps,
      presetId,
      autostart: true,
      muted: state ? state.muted : Boolean(options.muted),
    });
    return fresh;
  }

  function resetToTitle(state) {
    const targetSteps = state && state.targetSteps ? state.targetSteps : TARGET_STEPS;
    const presetId = (state && state.presetId) || 'istighfar';
    return createGameState({
      targetSteps,
      presetId,
      autostart: false,
      muted: state ? state.muted : false,
    });
  }

  function beginJumpInternal(state) {
    if (state.phase !== 'playing' || state.step >= state.targetSteps) {
      return { state, jumped: false, landed: false, milestone: 0, completed: false };
    }
    const nextStep = Math.min(state.targetSteps, state.step + 1);
    return {
      state: Object.assign({}, state, {
        fromStep: state.step,
        toStep: nextStep,
        isJumping: true,
        jumpProgress: 0,
        bufferedJump: false,
      }),
      jumped: true,
      landed: false,
      milestone: 0,
      completed: false,
    };
  }

  function triggerJump(state) {
    if (!state) return { state, jumped: false, landed: false, milestone: 0, completed: false };
    if (state.phase === 'title') {
      const started = startRun(state);
      return beginJumpInternal(started);
    }
    if (state.phase !== 'playing') {
      return { state, jumped: false, landed: false, milestone: 0, completed: false };
    }
    if (state.step >= state.targetSteps) {
      return { state, jumped: false, landed: false, milestone: 0, completed: false };
    }
    if (state.isJumping) {
      // Allow crisp input buffering in the second half of an active jump arc
      if (state.jumpProgress >= 0.35 && state.toStep < state.targetSteps && !state.bufferedJump) {
        return {
          state: Object.assign({}, state, { bufferedJump: true }),
          jumped: false,
          landed: false,
          milestone: 0,
          completed: false,
        };
      }
      return { state, jumped: false, landed: false, milestone: 0, completed: false };
    }
    return beginJumpInternal(state);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function tickSimulation(state, rawDt) {
    if (!state) {
      return { state, landed: false, milestone: 0, completed: false, autoJumped: false };
    }
    const dt = Math.min(Math.max(Number(rawDt) || 0, 0), 0.05);
    const stones = state.course.stones;
    const eyeHeight = 2.35;
    const camBackOffset = 2.4;

    let next = Object.assign({}, state, {
      ambientTime: state.ambientTime + dt,
      landImpact: Math.max(0, state.landImpact - dt * 3.4),
      milestoneFlash: Math.max(0, state.milestoneFlash - dt * 1.4),
    });

    let landed = false;
    let milestone = 0;
    let completed = false;
    let autoJumped = false;

    if (next.phase === 'title') {
      const s0 = stones[0];
      next.cameraX = s0.x + Math.sin(next.ambientTime * 0.7) * 0.25;
      next.cameraY = s0.y + eyeHeight + Math.sin(next.ambientTime * 1.1) * 0.09;
      next.cameraZ = s0.z - camBackOffset + Math.cos(next.ambientTime * 0.6) * 0.16;
      return { state: next, landed, milestone, completed, autoJumped };
    }

    if (next.phase === 'playing') {
      next.elapsedMs += dt * 1000;

      if (next.isJumping) {
        const u = Math.min(1, next.jumpProgress + dt / Math.max(0.12, next.jumpDuration));
        const fromS = stones[next.fromStep] || stones[0];
        const toS = stones[next.toStep] || fromS;
        const easeU = 1 - Math.pow(1 - u, 2.2);
        const arcY = 4 * 1.05 * u * (1 - u);

        next.jumpProgress = u;
        next.cameraX = lerp(fromS.x, toS.x, easeU);
        next.cameraZ = lerp(fromS.z, toS.z, easeU) - camBackOffset;
        next.cameraY = lerp(fromS.y, toS.y, easeU) + eyeHeight + arcY;

        if (u >= 1) {
          next.isJumping = false;
          next.jumpProgress = 0;
          next.step = next.toStep;
          next.fromStep = next.toStep;
          next.sessionJumps += 1;
          next.landImpact = 1;
          landed = true;

          if (MILESTONES.includes(next.step) && next.step > next.lastMilestone) {
            milestone = next.step;
            next.lastMilestone = next.step;
            next.milestoneFlash = 1;
          }

          if (next.step >= next.targetSteps) {
            next.phase = 'completed';
            next.bufferedJump = false;
            completed = true;
          } else if (next.bufferedJump) {
            const chained = beginJumpInternal(next);
            next = chained.state;
            autoJumped = chained.jumped;
          }
        }
      } else {
        const curS = stones[next.step] || stones[0];
        const targetX = curS.x;
        const targetZ = curS.z - camBackOffset;
        const dip = Math.sin(next.landImpact * Math.PI) * 0.22;
        const idleBob = Math.sin(next.ambientTime * 2.1) * 0.035;
        const targetY = curS.y + eyeHeight - dip + idleBob;
        const damp = Math.min(1, dt * 14);
        next.cameraX = lerp(next.cameraX, targetX, damp);
        next.cameraZ = lerp(next.cameraZ, targetZ, damp);
        next.cameraY = lerp(next.cameraY, targetY, damp);
      }
    } else if (next.phase === 'completed') {
      const endS = stones[next.targetSteps] || stones[stones.length - 1];
      const damp = Math.min(1, dt * 8);
      next.cameraX = lerp(next.cameraX, endS.x, damp);
      next.cameraZ = lerp(next.cameraZ, endS.z - camBackOffset - 0.5, damp);
      next.cameraY = lerp(next.cameraY, endS.y + eyeHeight + 0.15 + Math.sin(next.ambientTime * 1.4) * 0.04, damp);
    }

    return { state: next, landed, milestone, completed, autoJumped };
  }

  function projectPoint3D(wx, wy, wz, camX, camY, camZ, width, height, fov) {
    const relX = wx - camX;
    const relY = wy - camY;
    const relZ = wz - camZ;

    if (relZ <= 0.25) {
      return { sx: 0, sy: 0, scale: 0, depth: relZ, visible: false };
    }

    // Slight downward pitch (~11 deg) so foreground stones and chasm below fill lower 65%
    const pitch = 0.21;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const viewY = relY * cosP - relZ * sinP;
    const viewZ = relY * sinP + relZ * cosP;

    if (viewZ <= 0.25) {
      return { sx: 0, sy: 0, scale: 0, depth: viewZ, visible: false };
    }

    const focal = Math.min(width, height) * (fov || 1.05);
    const scale = focal / viewZ;
    const sx = width * 0.5 + relX * scale;
    const sy = height * 0.36 - viewY * scale;

    return {
      sx,
      sy,
      scale,
      depth: viewZ,
      visible: Number.isFinite(sx) && Number.isFinite(sy),
    };
  }

  function normalizeProgress(raw) {
    const obj = raw && typeof raw === 'object' ? raw : {};
    return {
      totalJumps: Math.max(0, Math.round(Number(obj.totalJumps) || 0)),
      completedRuns: Math.max(0, Math.round(Number(obj.completedRuns) || 0)),
      bestTimeSec: Number.isFinite(Number(obj.bestTimeSec)) && Number(obj.bestTimeSec) > 0
        ? Math.round(Number(obj.bestTimeSec))
        : null,
      lastPresetId: getPreset(obj.lastPresetId).id,
      muted: Boolean(obj.muted),
    };
  }

  function loadProgress(storage) {
    if (!storage || typeof storage.getItem !== 'function') {
      return normalizeProgress(null);
    }
    try {
      const raw = storage.getItem(STORAGE_KEY);
      return normalizeProgress(raw ? JSON.parse(raw) : null);
    } catch {
      return normalizeProgress(null);
    }
  }

  function saveProgress(storage, progress) {
    const clean = normalizeProgress(progress);
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch {
        // Ignore quota errors
      }
    }
    return clean;
  }

  function recordStepCompletion(storage, opts = {}) {
    const prev = loadProgress(storage);
    const addJumps = Math.max(0, Math.round(Number(opts.addJumps) || 0));
    const completed = Boolean(opts.completed);
    const elapsedSec = Number.isFinite(Number(opts.elapsedSec)) && Number(opts.elapsedSec) > 0
      ? Math.max(1, Math.round(Number(opts.elapsedSec)))
      : null;

    const next = normalizeProgress({
      totalJumps: prev.totalJumps + addJumps,
      completedRuns: prev.completedRuns + (completed ? 1 : 0),
      bestTimeSec:
        completed && elapsedSec !== null
          ? prev.bestTimeSec === null
            ? elapsedSec
            : Math.min(prev.bestTimeSec, elapsedSec)
          : prev.bestTimeSec,
      lastPresetId: opts.presetId || prev.lastPresetId,
      muted: opts.muted !== undefined ? Boolean(opts.muted) : prev.muted,
    });

    return saveProgress(storage, next);
  }

  return {
    TARGET_STEPS,
    STORAGE_KEY,
    MILESTONES,
    DHIKR_PRESETS,
    getPreset,
    createCourse,
    createGameState,
    setPreset,
    startRun,
    resetToTitle,
    triggerJump,
    tickSimulation,
    projectPoint3D,
    normalizeProgress,
    loadProgress,
    saveProgress,
    recordStepCompletion,
  };
});
