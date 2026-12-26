(() => {
  'use strict';

  const DATA = window.WORKOUT_DATA;
  const STORAGE_KEY = 'fp_workout_state_v2';
  const SYNC_CFG_KEY = 'fp_gist_sync_cfg_v1';
  const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  // --- App State ---
  let state = loadState();
  let syncCfg = loadSyncCfg();
  let currentView = 'today'; // 'today' | 'plan' | 'progress'
  let currentDayIndex = new Date().getDay();
  let lastActiveDateKey = getTodayDateKey();
  let currentPhase = 'all'; // 'all' | 'warmup' | 'lift' | 'cardio'
  let cardioDemoIndex = {};

  // Timer state
  let timerInterval = null;
  let timerTotalSec = 0;
  let timerRemainSec = 0;
  let timerLabel = '';

  // Guided session state
  let guidedItems = [];
  let guidedIndex = 0;
  let guidedCueTab = 'exec'; // 'setup' | 'exec' | 'safe'
  let guidedUserPaused = false;
  let guidedClockInterval = null;
  let guidedStartMs = 0;

  // Weight modal state
  let editingWeightEx = null;

  // Video observers
  const MAX_ACTIVE_VIDEOS = 3;
  let videoLoadObserver = null;
  let videoPlayObserver = null;
  let loadedVideos = [];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Wake Lock & Music-Safe Short WAV Chime (zero AudioContext)
  let wakeLock = null;
  let chimeAudio = null;
  let chimeBlobUrl = null;
  let silentBlobUrl = null;
  let chimeUnlocked = false;
  let toastTimeout = null;
  let autoSyncTimer = null;
  let swRegistration = null;
  let swReloading = false;
  let mediaCacheStatus = { cached: 0, total: getAllUniqueVideos().length, caching: false };

  // --- Persistence & State Helpers ---
  function formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getCurrentWeekStartMs(now = new Date()) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // Week runs Monday 00:00 -> Sunday 23:59:59 (matching DAY_ORDER = [1..6, 0])
    const daysSinceMonday = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - daysSinceMonday);
    return d.getTime();
  }

  function pruneExpiredDone(targetState) {
    if (!targetState || !targetState.done) return false;
    const weekStart = getCurrentWeekStartMs();
    let changed = false;
    Object.keys(targetState.done).forEach((k) => {
      const ts = targetState.done[k];
      if (typeof ts !== 'number' || ts < weekStart) {
        delete targetState.done[k];
        changed = true;
      }
    });
    const curWeekKey = formatDateKey(new Date(weekStart));
    if (targetState.weekKey !== curWeekKey) {
      targetState.weekKey = curWeekKey;
      changed = true;
    }
    return changed;
  }

  function defaultState() {
    return {
      version: 2,
      updatedAt: Date.now(),
      weekKey: formatDateKey(new Date(getCurrentWeekStartMs())),
      weights: {},     // { [exId]: { value: number, updatedAt: number } }
      done: {},        // { [key]: number (timestamp) }
      completedDays: {} // { 'YYYY-MM-DD': dayIndex }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const loaded = {
          ...defaultState(),
          ...parsed,
          weights: parsed.weights || {},
          done: parsed.done || {},
          completedDays: parsed.completedDays || {}
        };
        if (pruneExpiredDone(loaded)) {
          loaded.updatedAt = Date.now();
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(loaded));
          } catch (_) {}
        }
        return loaded;
      }
    } catch (_) {}
    return defaultState();
  }

  function saveState(triggerCloudSync = true) {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
    if (triggerCloudSync && syncCfg.token && syncCfg.gistId && syncCfg.autoSync) {
      clearTimeout(autoSyncTimer);
      autoSyncTimer = setTimeout(() => syncWithGist('auto'), 2500);
    }
  }

  function loadSyncCfg() {
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      if (raw) return { token: '', gistId: '', autoSync: true, lastSyncAt: 0, ...JSON.parse(raw) };
    } catch (_) {}
    return { token: '', gistId: '', autoSync: true, lastSyncAt: 0 };
  }

  function saveSyncCfg() {
    try {
      localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(syncCfg));
    } catch (_) {}
    updateHeaderSyncUI();
  }

  function getWeight(exId, fallback) {
    const rec = state.weights[exId];
    if (rec && typeof rec.value === 'number' && !Number.isNaN(rec.value)) {
      return rec.value;
    }
    return fallback;
  }

  function setWeight(exId, value) {
    const clean = Math.max(0, Math.round(value * 100) / 100);
    state.weights[exId] = { value: clean, updatedAt: Date.now() };
    saveState(true);
    return clean;
  }

  function formatWeight(val) {
    return val === 0 ? '自重' : `${val} kg`;
  }

  function isDone(key) {
    const ts = state.done[key];
    return typeof ts === 'number' && ts >= getCurrentWeekStartMs();
  }

  function setDone(key, done) {
    if (done) {
      state.done[key] = Date.now();
    } else {
      delete state.done[key];
    }
    recordTodayIfComplete(currentDayIndex);
    saveState(true);
  }

  function getTodayDateKey() {
    return formatDateKey(new Date());
  }

  function getDayByIndex(dIdx) {
    return DATA.days.find((d) => d.dayIndex === dIdx) || DATA.days[0];
  }

  function getDayProgress(dIdx) {
    const day = getDayByIndex(dIdx);
    if (day.type === 'rest') {
      const total = day.restChecklist.length;
      const doneCount = day.restChecklist.filter((item) => isDone(`rest_${dIdx}_${item.id}`)).length;
      const pct = total ? doneCount / total : 0;
      return {
        type: 'rest',
        warmupPct: pct,
        liftPct: pct,
        cardioPct: pct,
        totalPct: pct,
        warmupDone: doneCount,
        warmupTotal: total,
        liftDone: doneCount,
        liftTotal: total,
        cardioDone: doneCount === total ? 1 : 0,
        cardioTotal: 1
      };
    }

    const warmupTotal = DATA.warmupRoutine.length;
    const warmupDone = DATA.warmupRoutine.filter((w) => isDone(`${dIdx}_${w.id}`)).length;

    let liftTotal = 0;
    let liftDone = 0;
    day.exercises.forEach((ex) => {
      liftTotal += ex.sets;
      for (let s = 1; s <= ex.sets; s++) {
        if (isDone(`${ex.id}_${s}`)) liftDone++;
      }
    });

    const cardioDone = isDone(`cardio_${dIdx}`) ? 1 : 0;
    const totalUnits = warmupTotal + liftTotal + 1;
    const doneUnits = warmupDone + liftDone + cardioDone;

    return {
      type: 'training',
      warmupPct: warmupTotal ? warmupDone / warmupTotal : 0,
      liftPct: liftTotal ? liftDone / liftTotal : 0,
      cardioPct: cardioDone,
      totalPct: totalUnits ? doneUnits / totalUnits : 0,
      warmupDone,
      warmupTotal,
      liftDone,
      liftTotal,
      cardioDone,
      cardioTotal: 1
    };
  }

  function recordTodayIfComplete(dIdx) {
    const prog = getDayProgress(dIdx);
    const todayKey = getTodayDateKey();
    if (prog.totalPct >= 0.85) {
      state.completedDays[todayKey] = dIdx;
    }
  }

  function getAllUniqueVideos() {
    const list = [];
    DATA.warmupRoutine.forEach((w) => w.video && list.push(w.video));
    DATA.days.forEach((d) => {
      if (d.exercises) d.exercises.forEach((e) => e.video && list.push(e.video));
      if (d.cardio && d.cardio.demos) d.cardio.demos.forEach((dm) => dm.video && list.push(dm.video));
    });
    return [...new Set(list)];
  }

  // --- Music-Safe Audio Session, Short WAV Chime & Haptics ---
  // Uses navigator.audioSession = 'ambient' (iOS mixes with background music)
  // and a 0.6s <audio> PCM WAV (< 5s Chromium audio-focus threshold, never pauses Android music)
  // instead of a persistent Web Audio AudioContext.
  function enforceAmbientAudioSession() {
    try {
      if ('audioSession' in navigator && navigator.audioSession) {
        if (navigator.audioSession.type !== 'ambient') {
          navigator.audioSession.type = 'ambient';
        }
      }
    } catch (_) {}
  }

  function encodeWavBlobUrl(samples, sampleRate) {
    const dataSize = samples.length * 2;
    const buf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buf);
    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }

  function getSilentBlobUrl() {
    if (!silentBlobUrl) {
      const sampleRate = 22050;
      const samples = new Float32Array(Math.floor(sampleRate * 0.03)); // 30ms pure silence
      silentBlobUrl = encodeWavBlobUrl(samples, sampleRate);
    }
    return silentBlobUrl;
  }

  function getChimeBlobUrl() {
    if (!chimeBlobUrl) {
      const sampleRate = 22050;
      const durationSec = 0.6; // < 5s Chromium threshold so Android never steals AudioFocus
      const total = Math.floor(sampleRate * durationSec);
      const samples = new Float32Array(total);
      const notes = [
        { freq: 587.33, start: 0.0, dur: 0.44 }, // D5
        { freq: 880.0, start: 0.14, dur: 0.45 } // A5
      ];
      for (const n of notes) {
        const startIdx = Math.floor(n.start * sampleRate);
        const len = Math.floor(n.dur * sampleRate);
        const attack = Math.floor(0.015 * sampleRate);
        for (let i = 0; i < len && startIdx + i < total; i++) {
          const t = i / sampleRate;
          const env = i < attack ? i / attack : Math.exp(-7.5 * ((i - attack) / sampleRate));
          samples[startIdx + i] += Math.sin(2 * Math.PI * n.freq * t) * 0.28 * env;
        }
      }
      chimeBlobUrl = encodeWavBlobUrl(samples, sampleRate);
    }
    return chimeBlobUrl;
  }

  function ensureChimeElement() {
    if (!chimeAudio) {
      chimeAudio = new Audio();
      chimeAudio.preload = 'auto';
      chimeAudio.playsInline = true;
      chimeAudio.volume = 0.75;
      if ('disableRemotePlayback' in chimeAudio) {
        chimeAudio.disableRemotePlayback = true;
      }
    }
    return chimeAudio;
  }

  function unlockChimeAudio() {
    try {
      enforceAmbientAudioSession();
      const el = ensureChimeElement();
      if (chimeUnlocked) {
        if (el.src !== getChimeBlobUrl()) {
          el.src = getChimeBlobUrl();
        }
        return;
      }
      // Play a 30ms silent WAV synchronously inside the user tap so iOS Safari blesses
      // this <audio> node for delayed setInterval playback without holding an AudioContext.
      el.src = getSilentBlobUrl();
      el.muted = false;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
          el.src = getChimeBlobUrl();
          el.load();
          chimeUnlocked = true;
        }).catch(() => {});
      }
    } catch (_) {}
  }

  function stopChimeAudio() {
    if (chimeAudio && !chimeAudio.paused) {
      try {
        chimeAudio.pause();
        chimeAudio.currentTime = 0;
      } catch (_) {}
    }
  }

  function playCompletionChime() {
    if (navigator.vibrate) {
      navigator.vibrate([80, 60, 120]);
    }
    try {
      enforceAmbientAudioSession();
      const el = ensureChimeElement();
      const url = getChimeBlobUrl();
      if (el.src !== url) {
        el.src = url;
      }
      el.muted = false;
      el.currentTime = 0;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch (_) {}
  }

  function hapticTap() {
    if (navigator.vibrate) {
      navigator.vibrate(14);
    }
  }

  // --- Wake Lock ---
  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      if (!wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => {
          wakeLock = null;
          updateWakeLockUI();
        });
        updateWakeLockUI();
      }
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
      updateWakeLockUI();
    }
  }

  function updateWakeLockUI() {
    const pill = document.getElementById('wakelock-pill');
    if (pill) pill.hidden = !wakeLock;
  }

  // --- Toast ---
  function showToast(msg) {
    const el = document.getElementById('toast-banner');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  // --- Floating Dynamic Island Timer ---
  function startTimer(seconds, label) {
    unlockChimeAudio();
    clearInterval(timerInterval);
    timerTotalSec = Math.max(1, seconds);
    timerRemainSec = timerTotalSec;
    timerLabel = label || `倒计时 ${seconds} 秒`;
    document.getElementById('timer-island').hidden = false;
    const gStrip = document.getElementById('guided-timer-strip');
    if (gStrip) gStrip.hidden = false;
    updateTimerDisplay();
    requestWakeLock();

    timerInterval = setInterval(() => {
      timerRemainSec--;
      updateTimerDisplay();
      if (timerRemainSec <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        timerLabel = '✓ 计时结束 · 准备下一组';
        updateTimerDisplay();
        playCompletionChime();
        showToast('⏱️ 计时完成，准备下一组！');
      }
    }, 1000);
  }

  function adjustTimer(delta) {
    if (!timerTotalSec) return;
    timerRemainSec = Math.max(0, timerRemainSec + delta);
    if (timerRemainSec > timerTotalSec) timerTotalSec = timerRemainSec;
    updateTimerDisplay();
    if (timerRemainSec === 0 && timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerLabel = '✓ 计时结束 · 准备下一组';
      updateTimerDisplay();
    }
  }

  function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
    timerTotalSec = 0;
    timerRemainSec = 0;
    document.getElementById('timer-island').hidden = true;
    const gStrip = document.getElementById('guided-timer-strip');
    if (gStrip) gStrip.hidden = true;
    if (!document.getElementById('guided-dialog').open) {
      releaseWakeLock();
    }
  }

  function updateTimerDisplay() {
    const m = String(Math.floor(timerRemainSec / 60)).padStart(2, '0');
    const s = String(timerRemainSec % 60).padStart(2, '0');
    const timeStr = `${m}:${s}`;
    const circ = 2 * Math.PI * 16; // 100.53
    const ratio = timerTotalSec > 0 ? timerRemainSec / timerTotalSec : 0;
    const dashOffset = String(circ * (1 - ratio));

    document.getElementById('island-timer-display').textContent = timeStr;
    document.getElementById('island-timer-label').textContent = timerLabel;
    const fg = document.getElementById('island-ring-fg');
    if (fg) fg.setAttribute('stroke-dashoffset', dashOffset);

    const gDisp = document.getElementById('guided-timer-display');
    const gLbl = document.getElementById('guided-timer-label');
    const gFg = document.getElementById('guided-ring-fg');
    if (gDisp) gDisp.textContent = timeStr;
    if (gLbl) gLbl.textContent = timerLabel;
    if (gFg) gFg.setAttribute('stroke-dashoffset', dashOffset);
  }

  // --- SVG Ring Generators ---
  function renderActivityRingsSVG(prog) {
    const rings = [
      { r: 34, pct: prog.liftPct, color: '#A4FF00', track: 'rgba(164,255,0,0.18)' },
      { r: 24.5, pct: prog.warmupPct, color: '#FA114F', track: 'rgba(250,17,79,0.20)' },
      { r: 15, pct: prog.cardioPct, color: '#00D9FF', track: 'rgba(0,217,255,0.20)' }
    ];
    const pctNum = Math.round(prog.totalPct * 100);
    const circles = rings
      .map((rg) => {
        const c = 2 * Math.PI * rg.r;
        const clamped = Math.max(0.02, Math.min(1, rg.pct));
        const offset = rg.pct === 0 ? c : c * (1 - clamped);
        return `
          <circle cx="41" cy="41" r="${rg.r}" fill="none" stroke="${rg.track}" stroke-width="6.5"/>
          <circle class="ring-progress" cx="41" cy="41" r="${rg.r}" fill="none" stroke="${rg.color}" stroke-width="6.5"
            stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
            transform="rotate(-90 41 41)"/>
        `;
      })
      .join('');
    return `
      <div class="rings-widget" aria-label="今日完成度 ${pctNum}%">
        <svg class="rings-svg" viewBox="0 0 82 82" aria-hidden="true">${circles}</svg>
        <span class="rings-pct">${pctNum}%</span>
      </div>
    `;
  }

  function renderMiniRingSVG(pct, isRest) {
    const r = 7;
    const c = 2 * Math.PI * r;
    const offset = pct === 0 ? c : c * (1 - Math.max(0.08, Math.min(1, pct)));
    const color = isRest ? '#00D9FF' : '#A4FF00';
    const track = isRest ? 'rgba(0,217,255,0.22)' : 'rgba(164,255,0,0.20)';
    return `
      <svg class="dp-ring" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <circle cx="10" cy="10" r="${r}" fill="none" stroke="${track}" stroke-width="2.6"/>
        <circle cx="10" cy="10" r="${r}" fill="none" stroke="${color}" stroke-width="2.6"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
          transform="rotate(-90 10 10)"/>
      </svg>
    `;
  }

  // --- Video Lifecycle Management ---
  function configureSilentVideo(v) {
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.volume = 0;
    v.playsInline = true;
    v.disablePictureInPicture = true;
    if ('disableRemotePlayback' in v) {
      v.disableRemotePlayback = true;
    }
  }

  function pauseAllVideos(except) {
    document.querySelectorAll('video.demo-video').forEach((v) => {
      if (v !== except && !v.paused) {
        v.pause();
        syncPlayToggleLabel(v);
      }
    });
  }

  function syncPlayToggleLabel(v) {
    const stage = v.closest('.media-stage, .guided-video-wrap');
    if (!stage) return;
    const btn = stage.querySelector('[data-action="toggle-video"]');
    if (!btn) return;
    const playing = !v.paused && !v.ended && v.readyState >= 2;
    btn.textContent = playing ? '⏸ 暂停' : '▶ 播放';
    btn.setAttribute('aria-label', playing ? '暂停动作演示视频' : '播放动作演示视频');
  }

  function unloadVideo(v) {
    if (!v) return;
    loadedVideos = loadedVideos.filter((x) => x !== v);
    delete v.dataset.loadedSrc;
    if (v.getAttribute('src')) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
  }

  function unloadAllStreamVideos() {
    if (videoLoadObserver) {
      videoLoadObserver.disconnect();
      videoLoadObserver = null;
    }
    if (videoPlayObserver) {
      videoPlayObserver.disconnect();
      videoPlayObserver = null;
    }
    document.querySelectorAll('#workout-stream video.demo-video').forEach(unloadVideo);
    loadedVideos = [];
  }

  function attachVideo(v, autoPlay) {
    if (!v || !v.dataset.src) return;
    const src = v.dataset.src;
    enforceAmbientAudioSession();
    configureSilentVideo(v);
    if (!v.dataset.wired) {
      v.dataset.wired = '1';
      v.addEventListener('playing', () => {
        syncPlayToggleLabel(v);
        setMediaStatus(v, '');
      });
      v.addEventListener('pause', () => syncPlayToggleLabel(v));
      v.addEventListener('canplay', () => setMediaStatus(v, ''));
      v.addEventListener('error', () => setMediaStatus(v, '加载失败，可看原片'));
    }

    if (v.dataset.loadedSrc !== src) {
      while (loadedVideos.length >= MAX_ACTIVE_VIDEOS) {
        const victim = loadedVideos.find((x) => x !== v && x.dataset.visible !== '1');
        if (!victim) break;
        unloadVideo(victim);
      }
      v.dataset.loadedSrc = src;
      loadedVideos = loadedVideos.filter((x) => x !== v);
      loadedVideos.push(v);
      v.src = src;
      v.load();
    }

    if (autoPlay && !prefersReducedMotion.matches && v.dataset.userPaused !== '1') {
      pauseAllVideos(v);
      configureSilentVideo(v);
      v.play().catch(() => syncPlayToggleLabel(v));
    }
  }

  function setMediaStatus(v, text) {
    const stage = v.closest('.media-stage, .guided-video-wrap');
    const el = stage ? stage.querySelector('.media-status-pill') : null;
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  function setupStreamVideoObservers() {
    unloadAllStreamVideos();
    const vids = document.querySelectorAll('#workout-stream video.demo-video');
    if (!vids.length || !('IntersectionObserver' in window)) return;

    videoLoadObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            attachVideo(e.target, false);
          }
        });
      },
      { rootMargin: '260px 0px', threshold: 0.01 }
    );

    videoPlayObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          const v = e.target;
          if (e.isIntersecting) {
            v.dataset.visible = '1';
            attachVideo(v, true);
          } else {
            v.dataset.visible = '0';
            if (!v.paused) v.pause();
          }
        });
      },
      { threshold: 0.5 }
    );

    vids.forEach((v) => {
      videoLoadObserver.observe(v);
      videoPlayObserver.observe(v);
    });
  }

  // --- Rendering: View 1 (Today / Workout) ---
  function renderWeekStrip() {
    const todayIdx = new Date().getDay();
    const strip = document.getElementById('week-strip');
    strip.innerHTML = DAY_ORDER.map((idx) => {
      const d = getDayByIndex(idx);
      const prog = getDayProgress(idx);
      const selected = idx === currentDayIndex;
      const isToday = idx === todayIdx;
      return `
        <button type="button" class="day-pill ${selected ? 'selected' : ''} ${isToday ? 'is-today' : ''}"
          data-select-day="${idx}" aria-pressed="${selected}" aria-label="${d.fullDay} ${d.tag}">
          <span class="dp-weekday">${d.short}</span>
          <span class="dp-tag">${d.tag}</span>
          ${renderMiniRingSVG(prog.totalPct, d.type === 'rest')}
        </button>
      `;
    }).join('');
  }

  function renderHeroCard() {
    const day = getDayByIndex(currentDayIndex);
    const prog = getDayProgress(currentDayIndex);
    const container = document.getElementById('hero-card-container');
    const started = prog.totalPct > 0;
    const finished = prog.totalPct >= 1;
    const ctaText = finished ? '再次复练' : started ? '继续跟练' : '开始跟练';

    container.innerHTML = `
      <article class="hero-card" data-theme="${day.theme}">
        <div class="hero-content">
          <div class="hero-top-row">
            <div class="hero-copy">
              <div class="hero-kicker">${day.category}</div>
              <h2 class="hero-title">${day.title}</h2>
              <div class="hero-meta-pills">
                <span class="meta-pill">⏱ ${day.duration}</span>
                <span class="meta-pill">${day.caloriesEst}</span>
              </div>
            </div>
            ${renderActivityRingsSVG(prog)}
          </div>

          ${
            day.type === 'training'
              ? `
            <div class="hero-legend-row">
              <span class="legend-item"><span class="legend-dot" style="background:#FA114F"></span>热身 ${prog.warmupDone}/${prog.warmupTotal}</span>
              <span class="legend-item"><span class="legend-dot" style="background:#A4FF00"></span>器械 ${prog.liftDone}/${prog.liftTotal}组</span>
              <span class="legend-item"><span class="legend-dot" style="background:#00D9FF"></span>有氧 ${prog.cardioDone}/1</span>
            </div>
            <div class="hero-cta-row">
              <button type="button" class="btn-volt-cta" data-action="start-guided">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>
                <span>${ctaText}</span>
              </button>
              <button type="button" class="btn-hero-ghost" data-action="confirm-reset">重置</button>
            </div>
          `
              : `
            <div class="hero-legend-row">
              <span class="legend-item"><span class="legend-dot" style="background:#00D9FF"></span>恢复打卡 ${prog.warmupDone}/${prog.warmupTotal}</span>
            </div>
          `
          }
        </div>
      </article>
    `;
  }

  function renderMediaStage(videoSrc, badgeClass, badgeNum, badgeLabel, ytUrl, ytUrl2, focusStepIndex, customVideoId) {
    return `
      <div class="media-stage">
        <video ${customVideoId ? `id="${customVideoId}"` : ''} class="demo-video" data-src="${videoSrc}" width="640" height="360" loading="lazy" muted loop playsinline webkit-playsinline disablepictureinpicture disableremoteplayback preload="none"></video>
        <div class="media-scrim-top"></div>
        <div class="media-scrim-bottom"></div>
        <div class="media-overlay-top">
          <span class="step-badge-glass ${badgeClass}">
            <span class="accent-num">${badgeNum}</span>
            <span class="badge-text">${badgeLabel}</span>
          </span>
          <div class="media-actions-glass">
            <button type="button" class="glass-icon-btn" data-action="toggle-video" aria-label="播放或暂停动作演示">▶ 播放</button>
            ${
              focusStepIndex !== null
                ? `<button type="button" class="glass-icon-btn" data-action="open-guided-at" data-step="${focusStepIndex}" aria-label="进入沉浸跟练">⤢ 专注</button>`
                : ''
            }
            ${
              ytUrl
                ? `<a class="glass-icon-btn" href="${ytUrl}" target="_blank" rel="noopener noreferrer" aria-label="打开 YouTube 原片">原片 ↗</a>`
                : ''
            }
            ${
              ytUrl2
                ? `<a class="glass-icon-btn" href="${ytUrl2}" target="_blank" rel="noopener noreferrer" aria-label="打开参考视频 2">原片2 ↗</a>`
                : ''
            }
          </div>
        </div>
        <span class="media-status-pill" hidden></span>
      </div>
    `;
  }

  function renderExerciseMetrics(ex, idPrefix, topMargin) {
    const marginStyle = topMargin ? ` style="margin-top:${topMargin}"` : '';
    if (Array.isArray(ex.weightSlots) && ex.weightSlots.length > 0) {
      return `
        <div class="metrics-stack"${marginStyle}>
          <div class="metric-box metric-inline">
            <span class="metric-label">组次</span>
            <span class="metric-value">${ex.sets} 组 × ${ex.reps}</span>
          </div>
          <div class="metrics-grid cols-equal">
            ${ex.weightSlots
              .map((slot) => {
                const val = getWeight(slot.id, slot.defaultWeight);
                const modalName = `${ex.name} · ${slot.label}`;
                return `
                  <div class="metric-box">
                    <span class="metric-label">${slot.label}配重</span>
                    <div class="weight-stepper">
                      <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${slot.id}" data-fallback="${slot.defaultWeight}" data-delta="-2.5" aria-label="${slot.label}减重 2.5 公斤">−</button>
                      <button type="button" class="weight-val-btn" id="${idPrefix}_${slot.id}" data-action="open-weight-modal" data-ex="${slot.id}" data-name="${modalName}" data-fallback="${slot.defaultWeight}">${formatWeight(val)}</button>
                      <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${slot.id}" data-fallback="${slot.defaultWeight}" data-delta="2.5" aria-label="${slot.label}增重 2.5 公斤">+</button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }
    const wVal = getWeight(ex.id, ex.defaultWeight);
    return `
      <div class="metrics-grid"${marginStyle}>
        <div class="metric-box">
          <span class="metric-label">组次</span>
          <span class="metric-value">${ex.sets} 组 × ${ex.reps}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">配重</span>
          <div class="weight-stepper">
            <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${ex.id}" data-fallback="${ex.defaultWeight}" data-delta="-2.5" aria-label="减重 2.5 公斤">−</button>
            <button type="button" class="weight-val-btn" id="${idPrefix}_${ex.id}" data-action="open-weight-modal" data-ex="${ex.id}" data-name="${ex.name}" data-fallback="${ex.defaultWeight}">${formatWeight(wVal)}</button>
            <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${ex.id}" data-fallback="${ex.defaultWeight}" data-delta="2.5" aria-label="增重 2.5 公斤">+</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderWorkoutStream() {
    const day = getDayByIndex(currentDayIndex);
    const segWrap = document.getElementById('phase-segment-wrap');
    const stream = document.getElementById('workout-stream');

    unloadAllStreamVideos();

    if (day.type === 'rest') {
      segWrap.hidden = true;
      stream.innerHTML = `
        <div class="rest-list">
          ${day.restChecklist
            .map((item) => {
              const key = `rest_${currentDayIndex}_${item.id}`;
              const done = isDone(key);
              return `
                <button type="button" class="rest-item-card ${done ? 'done' : ''}" data-action="toggle-rest" data-key="${key}">
                  <span class="rest-check-circle" aria-hidden="true">${done ? '✓' : ''}</span>
                  <div>
                    <div class="rest-item-title">${item.title}</div>
                    <div class="rest-item-desc">${item.desc}</div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
      return;
    }

    segWrap.hidden = false;
    let html = '';

    // Phase 1: Warmup
    if (currentPhase === 'all' || currentPhase === 'warmup') {
      if (currentPhase === 'all') {
        html += `<div class="phase-divider"><span class="section-dot" style="background:#FA114F"></span>热身 · 约 8 分钟</div>`;
      }
      html += DATA.warmupRoutine
        .map((w, idx) => {
          const key = `${currentDayIndex}_${w.id}`;
          const done = isDone(key);
          const numStr = `热身 0${idx + 1}`;
          const hasWeight = typeof w.defaultWeight === 'number';
          const wVal = hasWeight ? getWeight(w.id, w.defaultWeight) : null;
          return `
            <article class="exercise-card ${done ? 'all-done' : ''}" data-card-key="${key}">
              ${renderMediaStage(w.video, 'warmup', numStr, w.badge, w.ytUrl, null, idx, null)}
              <div class="card-body">
                <div class="card-title-row">
                  <div>
                    <h4 class="card-title">${w.name}</h4>
                    <p class="card-subtitle">${w.machine}</p>
                  </div>
                  <span class="rest-chip">${w.badge}</span>
                </div>
                ${
                  hasWeight
                    ? `
                  <div class="metrics-grid">
                    <div class="metric-box">
                      <span class="metric-label">组次</span>
                      <span class="metric-value">${w.badge}</span>
                    </div>
                    <div class="metric-box">
                      <span class="metric-label">配重</span>
                      <div class="weight-stepper">
                        <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${w.id}" data-fallback="${w.defaultWeight}" data-delta="-2.5" aria-label="减重 2.5 公斤">−</button>
                        <button type="button" class="weight-val-btn" id="wval_${w.id}" data-action="open-weight-modal" data-ex="${w.id}" data-name="${w.name}" data-fallback="${w.defaultWeight}">${formatWeight(wVal)}</button>
                        <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${w.id}" data-fallback="${w.defaultWeight}" data-delta="2.5" aria-label="增重 2.5 公斤">+</button>
                      </div>
                    </div>
                  </div>
                `
                    : ''
                }
                <div class="cues-box">
                  <div class="cue-item"><span class="cue-tag setup">站位</span><span>${w.setup}</span></div>
                  <div class="cue-item"><span class="cue-tag exec">做法</span><span>${w.exec}</span></div>
                  <div class="cue-item safety"><span class="cue-tag safe">护腰线</span><span>${w.safe}</span></div>
                </div>
                <div class="action-pair-row">
                  <button type="button" class="btn-action-timer" data-action="start-timer" data-sec="${w.timerSec}" data-label="${w.name}">
                    ⏱ 倒计时 ${w.timerSec >= 120 ? Math.round(w.timerSec / 60) + 'm' : w.timerSec + 's'}
                  </button>
                  <button type="button" class="btn-action-check ${done ? 'done' : ''}" data-action="toggle-warmup" data-key="${key}">
                    ${done ? '✓ 已完成' : '完成'}
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // Phase 2: Strength Exercises
    if (currentPhase === 'all' || currentPhase === 'lift') {
      if (currentPhase === 'all') {
        html += `<div class="phase-divider"><span class="section-dot" style="background:#A4FF00"></span>器械 · ${day.exercises.length} 项（留力 2–3 次）</div>`;
      }
      const baseStep = DATA.warmupRoutine.length;
      html += day.exercises
        .map((ex, idx) => {
          let doneSets = 0;
          let setButtons = '';
          for (let s = 1; s <= ex.sets; s++) {
            const k = `${ex.id}_${s}`;
            const done = isDone(k);
            if (done) doneSets++;
            setButtons += `
              <button type="button" class="set-pill-btn ${done ? 'done' : ''}"
                data-action="toggle-set" data-key="${k}" data-rest="${ex.restSec}" data-label="${ex.name} · 组间休息" data-reps="${ex.reps}">
                <span class="set-idx">第 ${s} 组</span>
                <span class="set-reps">${done ? '✓ 完成' : ex.reps}</span>
              </button>
            `;
          }
          const allDone = doneSets === ex.sets;
          const numStr = `动作 0${idx + 1}`;
          return `
            <article class="exercise-card ${allDone ? 'all-done' : ''}" data-ex-id="${ex.id}">
              ${renderMediaStage(ex.video, 'lift', numStr, ex.target, ex.ytUrl, ex.ytUrl2, baseStep + idx, null)}
              <div class="card-body">
                <div class="card-title-row">
                  <div>
                    <h4 class="card-title">${ex.name}</h4>
                    <p class="card-subtitle">${ex.en}</p>
                  </div>
                  <span class="rest-chip">休 ${ex.restSec}s</span>
                </div>

                ${renderExerciseMetrics(ex, 'wval', null)}

                ${
                  ex.holdSec
                    ? `
                  <div style="margin-top: 10px;">
                    <button type="button" class="btn-action-timer" style="width: 100%;" data-action="start-timer" data-sec="${ex.holdSec}" data-label="${ex.name} · ${ex.holdSec} 秒分段">
                      ⏱ ${ex.holdSec} 秒分段倒计时
                    </button>
                  </div>
                `
                    : ''
                }

                <div class="sets-grid ${ex.sets === 3 ? 'cols-3' : 'cols-4'}">${setButtons}</div>

                <div class="cues-box">
                  <div class="cue-item"><span class="cue-tag setup">调器械</span><span>${ex.setup}</span></div>
                  <div class="cue-item"><span class="cue-tag exec">怎么练</span><span>${ex.exec}</span></div>
                  <div class="cue-item safety"><span class="cue-tag safe">护腰线</span><span>${ex.safe}</span></div>
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // Phase 3: Cardio Finisher
    if (currentPhase === 'all' || currentPhase === 'cardio') {
      const c = day.cardio;
      const cKey = `cardio_${currentDayIndex}`;
      const cDone = isDone(cKey);
      const demoIdx = cardioDemoIndex[currentDayIndex] || 0;
      const demo = c.demos[demoIdx] || c.demos[0];
      const cardioStepIdx = DATA.warmupRoutine.length + day.exercises.length;

      if (currentPhase === 'all') {
        html += `<div class="phase-divider"><span class="section-dot" style="background:#00D9FF"></span>有氧收尾 · ${c.duration}</div>`;
      }
      html += `
        <article class="exercise-card ${cDone ? 'all-done' : ''}" data-card-key="${cKey}">
          ${renderMediaStage(demo.video, 'cardio', '有氧收尾', c.duration, demo.ytUrl, null, cardioStepIdx, `cardio_vid_${currentDayIndex}`)}
          <div class="card-body">
            <div class="card-title-row">
              <div>
                <h4 class="card-title">${c.name}</h4>
                <p class="card-subtitle">${c.params}</p>
              </div>
              <span class="rest-chip">${c.duration}</span>
            </div>
            ${
              c.demos.length > 1
                ? `
              <div class="demo-chip-row">
                ${c.demos
                  .map(
                    (dm, i) => `
                  <button type="button" class="demo-chip ${i === demoIdx ? 'active' : ''}" data-action="switch-cardio" data-demo="${i}">${dm.label}</button>
                `
                  )
                  .join('')}
              </div>
            `
                : ''
            }
            <div class="cues-box">
              ${c.decompress ? `<div class="cue-item safety"><span class="cue-tag safe">先解压</span><span>${c.decompress}</span></div>` : ''}
              <div class="cue-item"><span class="cue-tag exec">节奏</span><span>${c.tips}</span></div>
            </div>
            ${
              c.decompress
                ? `
              <div style="margin-top: 10px;">
                <button type="button" class="btn-action-timer" style="width: 100%;" data-action="start-timer" data-sec="30" data-label="半悬垂解压 30 秒">
                  ⏱ 半悬垂解压 30s
                </button>
              </div>
            `
                : ''
            }
            <div class="action-pair-row">
              <button type="button" class="btn-action-timer" data-action="start-timer" data-sec="${c.timerSec}" data-label="${c.name}">
                ⏱ ${Math.round(c.timerSec / 60)} 分钟计时
              </button>
              <button type="button" class="btn-action-check ${cDone ? 'done' : ''}" data-action="toggle-cardio" data-key="${cKey}">
                ${cDone ? '✓ 已完成' : '完成'}
              </button>
            </div>
          </div>
        </article>
      `;
    }

    stream.innerHTML = html;
    setupStreamVideoObservers();
  }

  // --- Rendering: View 2 (Weekly Plan) ---
  function renderPlanView() {
    const todayIdx = new Date().getDay();
    const list = document.getElementById('plan-cards-list');
    list.innerHTML = DAY_ORDER.map((idx) => {
      const d = getDayByIndex(idx);
      const prog = getDayProgress(idx);
      const isToday = idx === todayIdx;
      const pct = Math.round(prog.totalPct * 100);
      return `
        <button type="button" class="plan-day-card ${isToday ? 'today' : ''}" data-jump-day="${idx}">
          <div>
            <div class="plan-day-badge ${d.type === 'rest' ? 'rest' : ''}">
              <span>${d.fullDay} · ${d.tag}</span>
              ${isToday ? '<span style="color:#FA114F">● 今日</span>' : ''}
            </div>
            <div class="plan-day-title">${d.title}</div>
            <div class="plan-day-meta">${d.duration} · ${d.muscles.join(' / ')}</div>
          </div>
          <div class="plan-day-right">
            ${renderMiniRingSVG(prog.totalPct, d.type === 'rest')}
            <span class="tabular" style="font-size:12px;font-weight:800;color:var(--text-2);min-width:34px;text-align:right">${pct}%</span>
          </div>
        </button>
      `;
    }).join('');
  }

  // --- Rendering: View 3 (Progress, Cloud Sync & Gym Guide) ---
  function renderProgressView() {
    const container = document.getElementById('progress-dashboard');

    let weekSetsDone = 0;
    let weekSetsTotal = 0;
    let weekWarmupsDone = 0;
    let activeDaysDone = 0;

    const barsHtml = DAY_ORDER.map((idx) => {
      const d = getDayByIndex(idx);
      const prog = getDayProgress(idx);
      if (d.type === 'training') {
        weekSetsDone += prog.liftDone;
        weekSetsTotal += prog.liftTotal;
        weekWarmupsDone += prog.warmupDone;
        if (prog.totalPct >= 0.85) activeDaysDone++;
      }
      const h = Math.max(8, Math.round(prog.totalPct * 100));
      return `
        <div class="week-bar-col">
          <div class="week-bar-track">
            <div class="week-bar-fill ${d.type === 'rest' ? 'rest-fill' : ''}" style="height:${h}%"></div>
          </div>
          <span class="week-bar-lbl">${d.short}</span>
        </div>
      `;
    }).join('');

    const lastSyncLabel = syncCfg.lastSyncAt
      ? `上次同步：${new Date(syncCfg.lastSyncAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`
      : '尚未连接云端 Gist';

    const cachePct = mediaCacheStatus.total > 0 ? Math.round((mediaCacheStatus.cached / mediaCacheStatus.total) * 100) : 0;

    container.innerHTML = `
      <div class="dashboard-stack">
        <!-- Weekly Activity Summary -->
        <article class="panel-card">
          <div class="panel-title">
            <span>本周训练</span>
            <span style="font-size:12px;color:var(--volt);font-weight:700">${activeDaysDone} / 4 训练日</span>
          </div>
          <div class="stats-row-3">
            <div class="stat-tile">
              <div class="stat-num">${weekSetsDone}<span style="font-size:12px;color:var(--text-3)">/${weekSetsTotal}</span></div>
              <div class="stat-lbl">器械组数</div>
            </div>
            <div class="stat-tile">
              <div class="stat-num coral">${weekWarmupsDone}</div>
              <div class="stat-lbl">热身项</div>
            </div>
            <div class="stat-tile">
              <div class="stat-num cyan">${Object.keys(state.weights).length}</div>
              <div class="stat-lbl">已记配重</div>
            </div>
          </div>
          <div class="week-bars" aria-label="七日完成度柱状图">${barsHtml}</div>
        </article>

        <!-- Cross-Device Cloud Sync (GitHub Gist) -->
        <article class="panel-card">
          <div class="panel-title">
            <span>跨设备同步</span>
            <span style="font-size:11px;color:var(--cyan);font-weight:700">GitHub Gist</span>
          </div>
          <p class="panel-desc">双机填入同一 Token（仅需 <code>gist</code> 权限）与 Gist ID 双向合并。${lastSyncLabel}</p>
          <div class="form-stack">
            <div>
              <label class="field-label" for="sync-token-input">GitHub Token（仅存本机）</label>
              <input id="sync-token-input" type="password" class="text-input" placeholder="ghp_... 或 github_pat_..." value="${escapeAttr(syncCfg.token)}">
            </div>
            <div>
              <label class="field-label" for="sync-gist-input">Gist ID（首次留空）</label>
              <input id="sync-gist-input" type="text" class="text-input" placeholder="例如 a1b2c3d4e5f6..." value="${escapeAttr(syncCfg.gistId)}">
            </div>
            <div class="btn-row">
              <button type="button" class="btn-pill volt" data-action="gist-sync-now">🔄 立即同步</button>
              <button type="button" class="btn-pill" data-action="gist-create">✨ 新建云盘</button>
            </div>
          </div>
        </article>

        <!-- Zero-Config Offline Backup Code -->
        <article class="panel-card">
          <div class="panel-title"><span>备份码</span></div>
          <p class="panel-desc">复制备份码到另一台手机粘贴导入。</p>
          <div class="form-stack">
            <textarea id="backup-code-area" class="text-area" placeholder="点击「复制备份码」生成，或粘贴后点击导入..."></textarea>
            <div class="btn-row">
              <button type="button" class="btn-pill" data-action="export-backup">📋 复制备份码</button>
              <button type="button" class="btn-pill volt" data-action="import-backup">📥 合并导入</button>
            </div>
          </div>
        </article>

        <!-- Offline Video Cache & App Update -->
        <article class="panel-card">
          <div class="panel-title">
            <span>离线视频与更新</span>
            <span class="tabular" id="cache-count-label" style="font-size:12px;color:var(--volt)">${mediaCacheStatus.cached} / ${mediaCacheStatus.total} · v${DATA.version}</span>
          </div>
          <p class="panel-desc">缓存全部 ${mediaCacheStatus.total} 个视频（约 25 MB），无网可播。</p>
          <div class="cache-bar-track"><div class="cache-bar-fill" id="cache-bar-fill" style="width:${cachePct}%"></div></div>
          <div class="btn-row">
            <button type="button" class="btn-pill volt" id="btn-precache-videos" data-action="precache-videos" ${mediaCacheStatus.caching ? 'disabled' : ''}>
              ${mediaCacheStatus.caching ? '⏳ 缓存中...' : '⬇ 缓存全部视频'}
            </button>
            <button type="button" class="btn-pill" data-action="check-app-update">🔄 检查更新</button>
            <button type="button" class="btn-pill danger" data-action="clear-video-cache">清理视频</button>
          </div>
        </article>

        <!-- L4-L5 Gym Machine Traffic Light Guide -->
        <article class="panel-card">
          <div class="panel-title"><span>护腰原则与器械</span></div>
          <div class="guide-sublabel">核心原则</div>
          <ul class="guide-list rules">
            ${DATA.equipmentGuide.safeRules.map((r) => `<li>${r}</li>`).join('')}
          </ul>
          <div class="guide-sublabel ok">首选器械</div>
          <ul class="guide-list">
            ${DATA.equipmentGuide.preferred.map((r) => `<li>${r}</li>`).join('')}
          </ul>
          <div class="guide-sublabel ban">避雷器械</div>
          <ul class="guide-list banned">
            ${DATA.equipmentGuide.banned.map((r) => `<li>${r}</li>`).join('')}
          </ul>
        </article>
      </div>
    `;
    queryMediaCacheStatus();
  }

  function escapeAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  // --- Apple Fitness+ Immersive Guided Session ---
  function buildGuidedPlaylist(dIdx) {
    const day = getDayByIndex(dIdx);
    const items = [];
    DATA.warmupRoutine.forEach((w, idx) => {
      items.push({
        kind: 'warmup',
        phaseLabel: `热身 ${idx + 1}/${DATA.warmupRoutine.length}`,
        key: `${dIdx}_${w.id}`,
        data: w
      });
    });
    day.exercises.forEach((ex, idx) => {
      items.push({
        kind: 'lift',
        phaseLabel: `器械 ${idx + 1}/${day.exercises.length}`,
        data: ex
      });
    });
    items.push({
      kind: 'cardio',
      phaseLabel: '有氧收尾',
      key: `cardio_${dIdx}`,
      data: day.cardio
    });
    return items;
  }

  function findFirstIncompleteIndex(items) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.kind === 'warmup' || it.kind === 'cardio') {
        if (!isDone(it.key)) return i;
      } else if (it.kind === 'lift') {
        for (let s = 1; s <= it.data.sets; s++) {
          if (!isDone(`${it.data.id}_${s}`)) return i;
        }
      }
    }
    return 0;
  }

  function openGuidedSession(startAtIdx = null) {
    enforceAmbientAudioSession();
    const day = getDayByIndex(currentDayIndex);
    if (day.type !== 'training') return;

    guidedItems = buildGuidedPlaylist(currentDayIndex);
    guidedIndex = startAtIdx !== null ? Math.max(0, Math.min(guidedItems.length - 1, startAtIdx)) : findFirstIncompleteIndex(guidedItems);
    guidedCueTab = 'exec';
    guidedUserPaused = false;

    pauseAllVideos(null);
    const dialog = document.getElementById('guided-dialog');
    if (!dialog.open) {
      dialog.showModal();
    }
    const gStrip = document.getElementById('guided-timer-strip');
    if (gStrip) gStrip.hidden = !timerTotalSec;
    if (timerTotalSec) updateTimerDisplay();

    guidedStartMs = Date.now();
    clearInterval(guidedClockInterval);
    updateGuidedClock();
    guidedClockInterval = setInterval(updateGuidedClock, 1000);
    requestWakeLock();
    renderGuidedStep();
  }

  function closeGuidedSession() {
    clearInterval(guidedClockInterval);
    guidedClockInterval = null;
    const dialog = document.getElementById('guided-dialog');
    const gv = dialog.querySelector('video');
    if (gv) {
      gv.pause();
      gv.removeAttribute('src');
      gv.load();
    }
    if (dialog.open) dialog.close();
    if (!timerInterval) releaseWakeLock();
    renderWeekStrip();
    renderHeroCard();
    renderWorkoutStream();
  }

  function updateGuidedClock() {
    const sec = Math.max(0, Math.floor((Date.now() - guidedStartMs) / 1000));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    const el = document.getElementById('guided-session-clock');
    if (el) el.textContent = `${m}:${s}`;
  }

  function renderGuidedStep() {
    const item = guidedItems[guidedIndex];
    if (!item) return;

    document.getElementById('guided-phase-pill').textContent = `${item.phaseLabel} · ${guidedIndex + 1}/${guidedItems.length}`;
    document.getElementById('guided-progress-fill').style.width = `${((guidedIndex + 1) / guidedItems.length) * 100}%`;

    const prevBtn = document.getElementById('btn-guided-prev');
    const nextBtn = document.getElementById('btn-guided-next');
    prevBtn.disabled = guidedIndex === 0;
    nextBtn.textContent = guidedIndex === guidedItems.length - 1 ? '🎉 完成今日训练' : '下一项 →';

    const body = document.getElementById('guided-body');
    let videoSrc = '';
    let title = '';
    let sub = '';
    let ytUrl = '';
    let controlsHtml = '';
    let cues = { setup: '', exec: '', safe: '' };

    if (item.kind === 'warmup') {
      const w = item.data;
      const done = isDone(item.key);
      const hasWeight = typeof w.defaultWeight === 'number';
      const wVal = hasWeight ? getWeight(w.id, w.defaultWeight) : null;
      videoSrc = w.video;
      title = w.name;
      sub = `${w.machine} · ${w.badge}`;
      ytUrl = w.ytUrl;
      cues = { setup: w.setup, exec: w.exec, safe: w.safe };
      controlsHtml = `
        ${
          hasWeight
            ? `
          <div class="metrics-grid" style="margin-top:14px">
            <div class="metric-box">
              <span class="metric-label">组次</span>
              <span class="metric-value">${w.badge}</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">配重</span>
              <div class="weight-stepper">
                <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${w.id}" data-fallback="${w.defaultWeight}" data-delta="-2.5" aria-label="减重 2.5 公斤">−</button>
                <button type="button" class="weight-val-btn" id="gwval_${w.id}" data-action="open-weight-modal" data-ex="${w.id}" data-name="${w.name}" data-fallback="${w.defaultWeight}">${formatWeight(wVal)}</button>
                <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${w.id}" data-fallback="${w.defaultWeight}" data-delta="2.5" aria-label="增重 2.5 公斤">+</button>
              </div>
            </div>
          </div>
        `
            : ''
        }
        <div class="action-pair-row" style="margin-top:${hasWeight ? '10px' : '14px'}">
          <button type="button" class="btn-action-timer" data-action="start-timer" data-sec="${w.timerSec}" data-label="${w.name}">
            ⏱ 倒计时 ${w.timerSec >= 120 ? Math.round(w.timerSec / 60) + 'm' : w.timerSec + 's'}
          </button>
          <button type="button" class="btn-action-check ${done ? 'done' : ''}" data-action="guided-toggle-check" data-key="${item.key}">
            ${done ? '✓ 已完成本步' : '打卡完成'}
          </button>
        </div>
      `;
    } else if (item.kind === 'lift') {
      const ex = item.data;
      videoSrc = ex.video;
      title = ex.name;
      sub = `${ex.en} · ${ex.target}`;
      ytUrl = ex.ytUrl;
      cues = { setup: ex.setup, exec: ex.exec, safe: ex.safe };
      let setBtns = '';
      for (let s = 1; s <= ex.sets; s++) {
        const k = `${ex.id}_${s}`;
        const done = isDone(k);
        setBtns += `
          <button type="button" class="set-pill-btn ${done ? 'done' : ''}"
            data-action="guided-toggle-set" data-key="${k}" data-rest="${ex.restSec}" data-label="${ex.name} · 组间休息" data-reps="${ex.reps}">
            <span class="set-idx">第 ${s} 组</span>
            <span class="set-reps">${done ? '✓ 完成' : ex.reps}</span>
          </button>
        `;
      }
      controlsHtml = `
        ${renderExerciseMetrics(ex, 'gwval', '14px')}
        ${
          ex.holdSec
            ? `<button type="button" class="btn-action-timer" style="width:100%;margin-top:10px" data-action="start-timer" data-sec="${ex.holdSec}" data-label="${ex.name} · ${ex.holdSec} 秒分段">⏱ ${ex.holdSec} 秒分段倒计时</button>`
            : ''
        }
        <div class="sets-grid ${ex.sets === 3 ? 'cols-3' : 'cols-4'}">${setBtns}</div>
      `;
    } else {
      const c = item.data;
      const done = isDone(item.key);
      const demo = c.demos[cardioDemoIndex[currentDayIndex] || 0] || c.demos[0];
      videoSrc = demo.video;
      title = c.name;
      sub = `${c.params} · ${c.duration}`;
      ytUrl = demo.ytUrl;
      cues = {
        setup: `${c.decompress ? c.decompress + ' ' : ''}参数：${c.params}，时长 ${c.duration}。`,
        exec: c.tips,
        safe: '自然呼吸不憋气，心率 120–135；若左腿牵拉感明显加重即降速或提前结束。'
      };
      controlsHtml = `
        ${
          c.decompress
            ? `<button type="button" class="btn-action-timer" style="width:100%;margin-top:14px" data-action="start-timer" data-sec="30" data-label="半悬垂解压 30 秒">⏱ 半悬垂解压 30s</button>`
            : ''
        }
        <div class="action-pair-row" style="margin-top:${c.decompress ? '8px' : '14px'}">
          <button type="button" class="btn-action-timer" data-action="start-timer" data-sec="${c.timerSec}" data-label="${c.name}">
            ⏱ ${Math.round(c.timerSec / 60)} 分钟计时
          </button>
          <button type="button" class="btn-action-check ${done ? 'done' : ''}" data-action="guided-toggle-check" data-key="${item.key}">
            ${done ? '✓ 已完成' : '完成'}
          </button>
        </div>
      `;
    }

    const activeCueText = cues[guidedCueTab] || cues.exec;
    const detailsHtml = `
      <h1 class="guided-title" id="guided-step-title">${title}</h1>
      <p class="guided-en">${sub}</p>

      ${controlsHtml}

      <div class="guided-cue-tabs" role="group" aria-label="动作要点切换">
        <button type="button" class="guided-cue-tab ${guidedCueTab === 'setup' ? 'active' : ''}" data-guided-cue="setup">调器械</button>
        <button type="button" class="guided-cue-tab ${guidedCueTab === 'exec' ? 'active' : ''}" data-guided-cue="exec">怎么练</button>
        <button type="button" class="guided-cue-tab ${guidedCueTab === 'safe' ? 'active' : ''}" data-guided-cue="safe">护腰线</button>
      </div>
      <div class="guided-cue-panel ${guidedCueTab === 'safe' ? 'safe-mode' : ''}">${activeCueText}</div>
    `;

    // Reuse existing video node when toggling sets or cue tabs on the same exercise so pause state is preserved and media never reloads unnecessarily
    const existingVideo = body.querySelector('.guided-video-wrap video');
    const existingDetails = body.querySelector('.guided-step-details');
    if (existingVideo && existingDetails && existingVideo.dataset.src === videoSrc) {
      existingDetails.innerHTML = detailsHtml;
      syncPlayToggleLabel(existingVideo);
      return;
    }

    const shouldAutoPlay = !prefersReducedMotion.matches && !guidedUserPaused;
    body.innerHTML = `
      <div class="guided-video-wrap">
        <video class="demo-video" data-src="${videoSrc}" src="${videoSrc}" width="640" height="360" muted loop playsinline webkit-playsinline disablepictureinpicture disableremoteplayback ${shouldAutoPlay ? 'autoplay' : ''}></video>
        <div class="media-overlay-top">
          <span class="step-badge-glass"><span class="accent-num">●</span> 沉浸跟练</span>
          <div class="media-actions-glass">
            <button type="button" class="glass-icon-btn" data-action="toggle-video">${shouldAutoPlay ? '⏸ 暂停' : '▶ 播放'}</button>
            ${ytUrl ? `<a class="glass-icon-btn" href="${ytUrl}" target="_blank" rel="noopener noreferrer">原片 ↗</a>` : ''}
          </div>
        </div>
      </div>
      <div class="guided-step-details">${detailsHtml}</div>
    `;

    const v = body.querySelector('video');
    if (v) {
      enforceAmbientAudioSession();
      configureSilentVideo(v);
      v.addEventListener('playing', () => syncPlayToggleLabel(v));
      v.addEventListener('pause', () => syncPlayToggleLabel(v));
      if (shouldAutoPlay) {
        const playPromise = v.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.then(() => syncPlayToggleLabel(v)).catch(() => syncPlayToggleLabel(v));
        }
      } else {
        syncPlayToggleLabel(v);
      }
    }
  }

  // --- Cloud Sync (GitHub Gist) & Backup Code ---
  function mergeStates(local, remote) {
    if (!remote || typeof remote !== 'object') return local;
    const merged = defaultState();
    merged.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0, Date.now());

    // Merge weights by newest per-exercise timestamp
    const allEx = new Set([...Object.keys(local.weights || {}), ...Object.keys(remote.weights || {})]);
    allEx.forEach((exId) => {
      const lw = local.weights && local.weights[exId];
      const rw = remote.weights && remote.weights[exId];
      if (lw && rw) {
        merged.weights[exId] = (lw.updatedAt || 0) >= (rw.updatedAt || 0) ? lw : rw;
      } else {
        merged.weights[exId] = lw || rw;
      }
    });

    // Merge done flags (keep entries from newer side; drop entries from previous weeks)
    const localNewer = (local.updatedAt || 0) >= (remote.updatedAt || 0);
    merged.done = localNewer ? { ...(remote.done || {}), ...(local.done || {}) } : { ...(local.done || {}), ...(remote.done || {}) };
    pruneExpiredDone(merged);
    merged.completedDays = { ...(remote.completedDays || {}), ...(local.completedDays || {}) };
    return merged;
  }

  function updateHeaderSyncUI(mode) {
    const dot = document.getElementById('header-sync-dot');
    const txt = document.getElementById('header-sync-text');
    if (!dot || !txt) return;
    dot.className = 'sync-dot';
    if (mode === 'syncing') {
      dot.classList.add('syncing');
      txt.textContent = '同步中';
    } else if (mode === 'error') {
      dot.classList.add('error');
      txt.textContent = '同步失败';
    } else if (syncCfg.token && syncCfg.gistId) {
      dot.classList.add('synced');
      txt.textContent = '已同步';
    } else {
      txt.textContent = '本地';
    }
  }

  function readSyncInputsIfPresent() {
    const tEl = document.getElementById('sync-token-input');
    const gEl = document.getElementById('sync-gist-input');
    if (tEl) syncCfg.token = tEl.value.trim();
    if (gEl) syncCfg.gistId = gEl.value.trim();
    saveSyncCfg();
  }

  async function createSyncGist() {
    readSyncInputsIfPresent();
    if (!syncCfg.token) {
      showToast('请先填写带 gist 权限的 GitHub Token');
      return;
    }
    updateHeaderSyncUI('syncing');
    try {
      const resp = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${syncCfg.token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          description: 'Fitness+ Workout Companion Cross-Device Sync',
          public: false,
          files: {
            'fitness-plus-sync.json': {
              content: JSON.stringify(state, null, 2)
            }
          }
        })
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      syncCfg.gistId = data.id;
      syncCfg.lastSyncAt = Date.now();
      saveSyncCfg();
      updateHeaderSyncUI('synced');
      showToast('✨ 专属私有云盘创建成功！');
      if (currentView === 'progress') renderProgressView();
    } catch (err) {
      updateHeaderSyncUI('error');
      showToast(`创建失败：请检查 Token 权限 (${err.message})`);
    }
  }

  async function syncWithGist(trigger = 'manual') {
    if (trigger === 'manual') readSyncInputsIfPresent();
    if (!syncCfg.token || !syncCfg.gistId) {
      if (trigger === 'manual') showToast('请先填写 Token 和 Gist ID，或点创建新云盘');
      return;
    }
    updateHeaderSyncUI('syncing');
    try {
      const getResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(syncCfg.gistId)}`, {
        headers: {
          Authorization: `Bearer ${syncCfg.token}`,
          Accept: 'application/vnd.github+json'
        }
      });
      if (!getResp.ok) throw new Error(`拉取失败 ${getResp.status}`);
      const gist = await getResp.json();
      const file = gist.files && gist.files['fitness-plus-sync.json'];
      if (file && file.content) {
        const remote = JSON.parse(file.content);
        state = mergeStates(state, remote);
        saveState(false);
      }

      const patchResp = await fetch(`https://api.github.com/gists/${encodeURIComponent(syncCfg.gistId)}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${syncCfg.token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          files: {
            'fitness-plus-sync.json': {
              content: JSON.stringify(state, null, 2)
            }
          }
        })
      });
      if (!patchResp.ok) throw new Error(`推送失败 ${patchResp.status}`);
      syncCfg.lastSyncAt = Date.now();
      saveSyncCfg();
      updateHeaderSyncUI('synced');
      if (trigger === 'manual') {
        showToast('✓ 已完成跨设备双向同步');
        renderAllViews();
      }
    } catch (err) {
      updateHeaderSyncUI('error');
      if (trigger === 'manual') showToast(`同步失败：${err.message}`);
    }
  }

  function encodeBackup(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  }

  function decodeBackup(str) {
    const bin = atob(str.trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  // --- Service Worker & Offline Video Cache ---
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !swReloading) {
        swReloading = true;
        window.location.reload();
      }
    });

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        swRegistration = reg;
        reg.update().catch(() => {});
        navigator.serviceWorker.addEventListener('message', (event) => {
          const msg = event.data || {};
          if (msg.type === 'CACHE_STATUS') {
            mediaCacheStatus = { cached: msg.cached, total: msg.total, caching: false };
            updateCacheUI();
          } else if (msg.type === 'CACHE_PROGRESS') {
            mediaCacheStatus = { cached: msg.done, total: msg.total, caching: true };
            updateCacheUI();
          } else if (msg.type === 'CACHE_COMPLETE') {
            mediaCacheStatus = { cached: msg.total, total: msg.total, caching: false };
            updateCacheUI();
            showToast(`✓ 全部 ${msg.total} 个动作视频已离线缓存完成！`);
          }
        });
        queryMediaCacheStatus();
      })
      .catch(() => {});
  }

  async function forceCheckAppUpdate() {
    showToast('正在检查最新版本...');
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.includes('shell')).map((k) => caches.delete(k)));
      }
      if (swRegistration) {
        await swRegistration.update();
      }
    } catch (_) {}
    window.location.reload();
  }

  function postToSW(message) {
    if (!('serviceWorker' in navigator)) return false;
    const ctrl = navigator.serviceWorker.controller;
    if (ctrl) {
      ctrl.postMessage(message);
      return true;
    }
    navigator.serviceWorker.ready
      .then((reg) => {
        if (reg.active) reg.active.postMessage(message);
      })
      .catch(() => {});
    return true;
  }

  function queryMediaCacheStatus() {
    postToSW({ type: 'GET_CACHE_STATUS', videos: getAllUniqueVideos() });
  }

  function updateCacheUI() {
    const lbl = document.getElementById('cache-count-label');
    const bar = document.getElementById('cache-bar-fill');
    const btn = document.getElementById('btn-precache-videos');
    if (lbl) lbl.textContent = `${mediaCacheStatus.cached} / ${mediaCacheStatus.total} · v${DATA.version}`;
    if (bar) {
      const pct = mediaCacheStatus.total > 0 ? Math.round((mediaCacheStatus.cached / mediaCacheStatus.total) * 100) : 0;
      bar.style.width = `${pct}%`;
    }
    if (btn) {
      btn.disabled = mediaCacheStatus.caching;
      btn.textContent = mediaCacheStatus.caching
        ? `⏳ 缓存中 (${mediaCacheStatus.cached}/${mediaCacheStatus.total})...`
        : '⬇ 缓存全部视频';
    }
  }

  // --- Navigation & Full Re-render ---
  function switchView(view) {
    currentView = view;
    const titles = {
      today: '今日训练',
      plan: '每周计划',
      progress: '记录与同步'
    };
    document.getElementById('header-title').textContent = titles[view] || '今日训练';

    ['today', 'plan', 'progress'].forEach((v) => {
      document.getElementById(`view-${v}`).hidden = v !== view;
    });

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (view === 'today') {
      renderWeekStrip();
      renderHeroCard();
      renderWorkoutStream();
    } else {
      unloadAllStreamVideos();
      if (view === 'plan') renderPlanView();
      if (view === 'progress') renderProgressView();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderAllViews() {
    if (currentView === 'today') {
      renderWeekStrip();
      renderHeroCard();
      renderWorkoutStream();
    } else if (currentView === 'plan') {
      renderPlanView();
    } else {
      renderProgressView();
    }
  }

  function resetDayProgress(dIdx) {
    const day = getDayByIndex(dIdx);
    if (day.type === 'rest') {
      day.restChecklist.forEach((it) => delete state.done[`rest_${dIdx}_${it.id}`]);
    } else {
      DATA.warmupRoutine.forEach((w) => delete state.done[`${dIdx}_${w.id}`]);
      day.exercises.forEach((ex) => {
        for (let s = 1; s <= ex.sets; s++) delete state.done[`${ex.id}_${s}`];
      });
      delete state.done[`cardio_${dIdx}`];
    }
    saveState(true);
    renderWeekStrip();
    renderHeroCard();
    renderWorkoutStream();
    showToast('已重置本日打卡状态');
  }

  // --- Dialog Light-Dismiss Fallback for Safari / iOS (Modern Web Guidance) ---
  function installDialogLightDismissFallback() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          dialog.close();
        }
      });
    });
  }

  // --- Global Event Delegation ---
  function bindEvents() {
    // Bottom navigation tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        hapticTap();
        switchView(btn.dataset.view);
      });
    });

    // Header actions
    document.getElementById('btn-quick-timer').addEventListener('click', () => {
      document.getElementById('timer-sheet').showModal();
    });

    document.getElementById('btn-header-sync').addEventListener('click', () => {
      if (syncCfg.token && syncCfg.gistId) {
        syncWithGist('manual');
      } else {
        switchView('progress');
      }
    });

    // Timer Island & Guided Timer Strip Controls
    document.getElementById('btn-timer-minus').addEventListener('click', () => adjustTimer(-15));
    document.getElementById('btn-timer-plus').addEventListener('click', () => adjustTimer(15));
    document.getElementById('btn-timer-stop').addEventListener('click', stopTimer);
    document.getElementById('btn-gtimer-minus').addEventListener('click', () => adjustTimer(-15));
    document.getElementById('btn-gtimer-plus').addEventListener('click', () => adjustTimer(15));
    document.getElementById('btn-gtimer-stop').addEventListener('click', stopTimer);

    // Timer Preset Sheet
    document.querySelectorAll('.preset-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = parseInt(btn.dataset.preset, 10);
        const label = btn.dataset.label;
        document.getElementById('timer-sheet').close();
        startTimer(sec, label);
      });
    });

    // Phase Segmented Control
    document.querySelectorAll('.segment-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentPhase = btn.dataset.phase;
        document.querySelectorAll('.segment-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderWorkoutStream();
      });
    });

    // Guided Dialog Controls
    document.getElementById('btn-guided-close').addEventListener('click', closeGuidedSession);
    document.getElementById('guided-dialog').addEventListener('close', () => {
      clearInterval(guidedClockInterval);
      guidedClockInterval = null;
      if (!timerInterval) releaseWakeLock();
      document.getElementById('guided-dialog').returnValue = '';
    });

    document.getElementById('btn-guided-prev').addEventListener('click', () => {
      if (guidedIndex > 0) {
        guidedIndex--;
        guidedUserPaused = false;
        renderGuidedStep();
      }
    });

    document.getElementById('btn-guided-next').addEventListener('click', () => {
      if (guidedIndex < guidedItems.length - 1) {
        guidedIndex++;
        guidedUserPaused = false;
        renderGuidedStep();
      } else {
        closeGuidedSession();
        playCompletionChime();
        showToast('🎉 太棒了！今日健身房训练圆满完成！');
      }
    });

    // Confirm Reset Dialog
    const confirmDialog = document.getElementById('confirm-dialog');
    confirmDialog.addEventListener('close', () => {
      if (confirmDialog.returnValue === 'confirm') {
        resetDayProgress(currentDayIndex);
      }
      confirmDialog.returnValue = '';
    });

    // Weight Fine-Tune Modal (keyboard-safe visualViewport positioning for iOS Safari / PWA)
    const wDialog = document.getElementById('weight-dialog');
    const wInput = document.getElementById('wd-input');
    const syncWeightDialogPosition = () => {
      if (!wDialog || !wDialog.open) return;
      const vv = window.visualViewport;
      const safeTop = parseFloat(getComputedStyle(document.body).paddingTop) || 0;
      const vh = vv ? vv.height : window.innerHeight;
      const vTop = vv ? vv.offsetTop : 0;
      const dialogH = wDialog.getBoundingClientRect().height || 220;
      const minTop = vTop + safeTop + 12;
      const maxTop = Math.max(minTop, vTop + vh - dialogH - 12);
      const idealTop = vTop + Math.max(safeTop + 16, (vh - dialogH) * 0.36);
      const finalTop = Math.max(minTop, Math.min(idealTop, maxTop));
      wDialog.style.top = `${Math.round(finalTop)}px`;
    };
    const saveWeightDialog = () => {
      if (editingWeightEx) {
        const val = setWeight(editingWeightEx.id, parseFloat(wInput.value) || 0);
        const mainEl = document.getElementById(`wval_${editingWeightEx.id}`);
        if (mainEl) mainEl.textContent = formatWeight(val);
        const guidedEl = document.getElementById(`gwval_${editingWeightEx.id}`);
        if (guidedEl) guidedEl.textContent = formatWeight(val);
        showToast(`已保存重量：${formatWeight(val)}`);
      }
      wInput.blur();
      wDialog.close();
    };
    const bumpInput = (delta) => {
      const cur = parseFloat(wInput.value) || 0;
      wInput.value = String(Math.max(0, Math.round((cur + delta) * 100) / 100));
    };
    document.getElementById('wd-minus-5').addEventListener('click', () => bumpInput(-5));
    document.getElementById('wd-minus-1').addEventListener('click', () => bumpInput(-1.25));
    document.getElementById('wd-plus-1').addEventListener('click', () => bumpInput(1.25));
    document.getElementById('wd-plus-5').addEventListener('click', () => bumpInput(5));
    document.getElementById('wd-bodyweight').addEventListener('click', () => {
      wInput.value = '0';
    });
    document.getElementById('wd-save').addEventListener('click', saveWeightDialog);
    wInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        saveWeightDialog();
      }
    });
    wInput.addEventListener('focus', () => {
      syncWeightDialogPosition();
      setTimeout(syncWeightDialogPosition, 120);
      setTimeout(syncWeightDialogPosition, 350);
    });
    wInput.addEventListener('blur', () => {
      setTimeout(syncWeightDialogPosition, 120);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncWeightDialogPosition);
      window.visualViewport.addEventListener('scroll', syncWeightDialogPosition);
    }
    window.addEventListener('resize', syncWeightDialogPosition);
    wDialog.addEventListener('close', () => {
      wInput.blur();
      wDialog.style.top = '';
      wDialog.returnValue = '';
    });

    // Native app feel: block text selection & long-press callout outside editable fields
    const isEditableTarget = (el) =>
      Boolean(el && el.closest && el.closest('input, textarea, [contenteditable="true"]'));
    document.addEventListener('selectstart', (ev) => {
      if (!isEditableTarget(ev.target)) ev.preventDefault();
    });
    document.addEventListener('contextmenu', (ev) => {
      if (!isEditableTarget(ev.target)) ev.preventDefault();
    });

    // Document-wide click delegation for dynamic content
    document.addEventListener('click', (e) => {
      const dayBtn = e.target.closest('[data-select-day]');
      if (dayBtn) {
        hapticTap();
        currentDayIndex = parseInt(dayBtn.dataset.selectDay, 10);
        renderWeekStrip();
        renderHeroCard();
        renderWorkoutStream();
        return;
      }

      const jumpBtn = e.target.closest('[data-jump-day]');
      if (jumpBtn) {
        hapticTap();
        currentDayIndex = parseInt(jumpBtn.dataset.jumpDay, 10);
        switchView('today');
        return;
      }

      const cueBtn = e.target.closest('[data-guided-cue]');
      if (cueBtn) {
        guidedCueTab = cueBtn.dataset.guidedCue;
        renderGuidedStep();
        return;
      }

      const actEl = e.target.closest('[data-action]');
      if (!actEl) return;
      const action = actEl.dataset.action;

      if (action === 'start-guided') {
        openGuidedSession(null);
      } else if (action === 'open-guided-at') {
        openGuidedSession(parseInt(actEl.dataset.step, 10));
      } else if (action === 'confirm-reset') {
        document.getElementById('confirm-dialog').showModal();
      } else if (action === 'start-timer') {
        startTimer(parseInt(actEl.dataset.sec, 10), actEl.dataset.label);
      } else if (action === 'toggle-video') {
        const stage = actEl.closest('.media-stage, .guided-video-wrap');
        const v = stage ? stage.querySelector('video') : null;
        if (!v) return;
        const inGuided = Boolean(stage && stage.classList.contains('guided-video-wrap'));
        enforceAmbientAudioSession();
        configureSilentVideo(v);
        if (!v.getAttribute('src') && v.dataset.src) {
          v.dataset.userPaused = '0';
          if (inGuided) guidedUserPaused = false;
          attachVideo(v, false);
          v.play().catch(() => {});
        } else if (v.paused) {
          v.dataset.userPaused = '0';
          if (inGuided) guidedUserPaused = false;
          pauseAllVideos(v);
          v.play().catch(() => {});
        } else {
          v.dataset.userPaused = '1';
          if (inGuided) guidedUserPaused = true;
          v.pause();
        }
        syncPlayToggleLabel(v);
      } else if (action === 'step-weight') {
        hapticTap();
        const exId = actEl.dataset.ex;
        const fb = parseFloat(actEl.dataset.fallback);
        const delta = parseFloat(actEl.dataset.delta);
        const next = setWeight(exId, getWeight(exId, fb) + delta);
        const el1 = document.getElementById(`wval_${exId}`);
        if (el1) el1.textContent = formatWeight(next);
        const el2 = document.getElementById(`gwval_${exId}`);
        if (el2) el2.textContent = formatWeight(next);
      } else if (action === 'open-weight-modal') {
        const exId = actEl.dataset.ex;
        const fb = parseFloat(actEl.dataset.fallback);
        editingWeightEx = { id: exId, name: actEl.dataset.name };
        document.getElementById('weight-dialog-exname').textContent = actEl.dataset.name;
        document.getElementById('wd-input').value = String(getWeight(exId, fb));
        wDialog.showModal();
        requestAnimationFrame(syncWeightDialogPosition);
      } else if (action === 'toggle-set') {
        hapticTap();
        const key = actEl.dataset.key;
        const nowDone = !isDone(key);
        setDone(key, nowDone);
        actEl.classList.toggle('done', nowDone);
        const sub = actEl.querySelector('.set-reps');
        if (sub) sub.textContent = nowDone ? '✓ 完成' : actEl.dataset.reps;
        const card = actEl.closest('.exercise-card');
        if (card) {
          const allBtns = Array.from(card.querySelectorAll('.set-pill-btn'));
          card.classList.toggle('all-done', allBtns.every((b) => b.classList.contains('done')));
        }
        if (nowDone) {
          const rest = parseInt(actEl.dataset.rest, 10);
          if (rest > 0) startTimer(rest, actEl.dataset.label);
        }
        renderWeekStrip();
        renderHeroCard();
      } else if (action === 'toggle-warmup' || action === 'toggle-cardio') {
        hapticTap();
        const key = actEl.dataset.key;
        const nowDone = !isDone(key);
        setDone(key, nowDone);
        actEl.classList.toggle('done', nowDone);
        actEl.textContent = nowDone ? '✓ 已完成' : '完成';
        const card = actEl.closest('.exercise-card');
        if (card) card.classList.toggle('all-done', nowDone);
        renderWeekStrip();
        renderHeroCard();
      } else if (action === 'toggle-rest') {
        hapticTap();
        const key = actEl.dataset.key;
        const nowDone = !isDone(key);
        setDone(key, nowDone);
        actEl.classList.toggle('done', nowDone);
        const circle = actEl.querySelector('.rest-check-circle');
        if (circle) circle.textContent = nowDone ? '✓' : '';
        renderWeekStrip();
        renderHeroCard();
      } else if (action === 'guided-toggle-set') {
        hapticTap();
        const key = actEl.dataset.key;
        const nowDone = !isDone(key);
        setDone(key, nowDone);
        if (nowDone) {
          const rest = parseInt(actEl.dataset.rest, 10);
          if (rest > 0) startTimer(rest, actEl.dataset.label);
        }
        renderGuidedStep();
      } else if (action === 'guided-toggle-check') {
        hapticTap();
        const key = actEl.dataset.key;
        setDone(key, !isDone(key));
        renderGuidedStep();
      } else if (action === 'switch-cardio') {
        const idx = parseInt(actEl.dataset.demo, 10);
        cardioDemoIndex[currentDayIndex] = idx;
        renderWorkoutStream();
      } else if (action === 'gist-create') {
        createSyncGist();
      } else if (action === 'gist-sync-now') {
        syncWithGist('manual');
      } else if (action === 'export-backup') {
        const code = encodeBackup(state);
        const area = document.getElementById('backup-code-area');
        if (area) area.value = code;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(code).then(() => showToast('✓ 备份码已复制到剪贴板')).catch(() => showToast('已生成备份码，请全选复制'));
        } else {
          showToast('已生成备份码，请全选复制');
        }
      } else if (action === 'import-backup') {
        const area = document.getElementById('backup-code-area');
        if (!area || !area.value.trim()) {
          showToast('请先粘贴备份码');
          return;
        }
        try {
          const imported = decodeBackup(area.value);
          state = mergeStates(state, imported);
          saveState(true);
          renderAllViews();
          showToast('✓ 已成功合并导入配重与打卡记录！');
        } catch (_) {
          showToast('备份码格式无效，请检查是否完整复制');
        }
      } else if (action === 'precache-videos') {
        mediaCacheStatus.caching = true;
        updateCacheUI();
        postToSW({ type: 'PRECACHE_VIDEOS', videos: getAllUniqueVideos() });
      } else if (action === 'check-app-update') {
        forceCheckAppUpdate();
      } else if (action === 'clear-video-cache') {
        postToSW({ type: 'CLEAR_MEDIA_CACHE', total: getAllUniqueVideos().length });
        showToast('已清理本地离线视频缓存');
      }
    });

    // Respect live changes to prefers-reduced-motion
    if (prefersReducedMotion.addEventListener) {
      prefersReducedMotion.addEventListener('change', (ev) => {
        if (ev.matches) pauseAllVideos(null);
      });
    }

    // Re-acquire Wake Lock, auto-rollover day/week, keep audio session ambient, and pause media on visibility change
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pauseAllVideos(null);
        stopChimeAudio();
      } else {
        enforceAmbientAudioSession();
        if (swRegistration) swRegistration.update().catch(() => {});
        const guidedOpen = document.getElementById('guided-dialog').open;
        if (timerInterval || guidedOpen) {
          requestWakeLock();
        }
        const pruned = pruneExpiredDone(state);
        const todayKey = getTodayDateKey();
        const dayChanged = todayKey !== lastActiveDateKey;
        if (dayChanged) {
          lastActiveDateKey = todayKey;
          if (!guidedOpen) {
            currentDayIndex = new Date().getDay();
          }
        }
        if (pruned) {
          saveState(true);
        }
        if ((pruned || dayChanged) && !guidedOpen) {
          renderAllViews();
        }
      }
    });
  }

  // --- Boot ---
  enforceAmbientAudioSession();
  installDialogLightDismissFallback();
  bindEvents();
  updateHeaderSyncUI();
  registerServiceWorker();
  switchView('today');

  // Silently pull latest state from Gist on startup if already configured
  if (syncCfg.token && syncCfg.gistId) {
    syncWithGist('auto');
  }
})();
