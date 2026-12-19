(() => {
  'use strict';

  const DATA = window.WORKOUT_DATA;
  const STORAGE_KEY = 'fp_workout_state_v2';
  const SYNC_CFG_KEY = 'fp_gist_sync_cfg_v1';
  const PREFS_KEY = 'fp_audio_prefs_v1';
  const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  // --- App State ---
  let state = loadState();
  let syncCfg = loadSyncCfg();
  let prefs = loadPrefs();
  let currentView = 'today'; // 'today' | 'plan' | 'progress'
  let currentDayIndex = new Date().getDay();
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

  // Wake Lock & Audio
  let wakeLock = null;
  let audioCtx = null;
  let audioCloseTimer = null;
  let toastTimeout = null;
  let autoSyncTimer = null;
  let mediaCacheStatus = { cached: 0, total: getAllUniqueVideos().length, caching: false };

  // --- Persistence & State Helpers ---
  function defaultState() {
    return {
      version: 2,
      updatedAt: Date.now(),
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
        return {
          ...defaultState(),
          ...parsed,
          weights: parsed.weights || {},
          done: parsed.done || {},
          completedDays: parsed.completedDays || {}
        };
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

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        return { timerChime: false, autoPlayVideos: true, ...JSON.parse(raw) };
      }
    } catch (_) {}
    return { timerChime: false, autoPlayVideos: true };
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {}
    syncAudioPrefUI();
  }

  function syncAudioPrefUI() {
    const sheetBtn = document.getElementById('btn-sheet-chime-toggle');
    if (sheetBtn) {
      sheetBtn.setAttribute('aria-pressed', String(prefs.timerChime));
      sheetBtn.classList.toggle('active', prefs.timerChime);
      sheetBtn.textContent = prefs.timerChime ? '🔔 提示音已开（可能暂停音乐）' : '🔇 护音乐静音模式（仅震动+弹窗）';
    }
    const chimeSwitch = document.getElementById('pref-timer-chime');
    if (chimeSwitch) chimeSwitch.checked = prefs.timerChime;
    const autoPlaySwitch = document.getElementById('pref-autoplay-videos');
    if (autoPlaySwitch) autoPlaySwitch.checked = prefs.autoPlayVideos;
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
    return Boolean(state.done[key]);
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
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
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

  // --- Audio Session, Optional Chime & Haptics (Music-Safe) ---
  function enforceAmbientAudioSession() {
    try {
      if ('audioSession' in navigator && navigator.audioSession) {
        if (navigator.audioSession.type !== 'ambient') {
          navigator.audioSession.type = 'ambient';
        }
      }
    } catch (_) {}
  }

  function closeAudioContext() {
    clearTimeout(audioCloseTimer);
    audioCloseTimer = null;
    if (!audioCtx) return;
    const ctx = audioCtx;
    audioCtx = null;
    try {
      if (ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    } catch (_) {}
  }

  function playCompletionChime() {
    if (navigator.vibrate) {
      navigator.vibrate([80, 60, 120]);
    }
    // By default timerChime is OFF so Web Audio API is never initialized and never steals OS audio focus from music apps.
    if (!prefs.timerChime) return;
    try {
      enforceAmbientAudioSession();
      closeAudioContext();
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtx = ctx;
      const playNotes = () => {
        if (audioCtx !== ctx || ctx.state === 'closed') return;
        const now = ctx.currentTime;
        const freqs = [587.33, 880]; // Pleasant D5 -> A5 Apple-like chime
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.14);
          gain.gain.setValueAtTime(0.001, now + idx * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.14);
          osc.stop(now + idx * 0.14 + 0.45);
        });
        // Immediately tear down AudioContext after the brief chime so returning from a music app never reclaims audio focus
        clearTimeout(audioCloseTimer);
        audioCloseTimer = setTimeout(() => {
          if (audioCtx === ctx) closeAudioContext();
        }, 700);
      };
      if (ctx.state === 'suspended') {
        ctx.resume().then(playNotes).catch(() => closeAudioContext());
      } else {
        playNotes();
      }
    } catch (_) {
      closeAudioContext();
    }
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
        setMediaStatus(v, '循环演示中');
      });
      v.addEventListener('pause', () => syncPlayToggleLabel(v));
      v.addEventListener('canplay', () => setMediaStatus(v, '已就绪'));
      v.addEventListener('error', () => setMediaStatus(v, '视频加载失败，可看原片'));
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

    if (autoPlay && prefs.autoPlayVideos && !prefersReducedMotion.matches && v.dataset.userPaused !== '1') {
      pauseAllVideos(v);
      configureSilentVideo(v);
      v.play().catch(() => syncPlayToggleLabel(v));
    }
  }

  function setMediaStatus(v, text) {
    const stage = v.closest('.media-stage, .guided-video-wrap');
    const el = stage ? stage.querySelector('.media-status-pill') : null;
    if (el) el.textContent = text;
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
    const ctaText = finished ? '再次沉浸复练' : started ? '继续沉浸跟练' : '开始沉浸跟练';

    container.innerHTML = `
      <article class="hero-card" data-theme="${day.theme}">
        <div class="hero-content">
          <div class="hero-top-row">
            <div class="hero-copy">
              <div class="hero-kicker">${day.category}</div>
              <h2 class="hero-title">${day.title}</h2>
              <div class="hero-meta-pills">
                <span class="meta-pill">⏱ ${day.duration}</span>
                ${day.type === 'training' ? '<span class="meta-pill gym-pill">100% 健身房 · 零躺地</span>' : '<span class="meta-pill">🌿 主动恢复</span>'}
                <span class="meta-pill">${day.caloriesEst}</span>
              </div>
            </div>
            ${renderActivityRingsSVG(prog)}
          </div>

          <p class="hero-focus-text">${day.focus}</p>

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
              <button type="button" class="btn-hero-ghost" data-action="confirm-reset">重置本日</button>
            </div>
          `
              : `
            <div class="hero-legend-row">
              <span class="legend-item"><span class="legend-dot" style="background:#00D9FF"></span>今日恢复打卡 ${prog.warmupDone}/${prog.warmupTotal}</span>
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
        <span class="media-status-pill">点击播放演示</span>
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
        <div class="section-header-row">
          <h3 class="section-title"><span class="section-dot" style="background:#00D9FF"></span>今日恢复打卡清单</h3>
          <span class="section-sub">轻点即可记录</span>
        </div>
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

    // Phase 1: 100% Gym-Only Warmup
    if (currentPhase === 'all' || currentPhase === 'warmup') {
      html += `
        <div class="section-header-row">
          <h3 class="section-title"><span class="section-dot" style="background:#FA114F"></span>阶段一 · 健身房热身</h3>
          <span class="section-sub">约 8 分钟 · 零躺地</span>
        </div>
      `;
      html += DATA.warmupRoutine
        .map((w, idx) => {
          const key = `${currentDayIndex}_${w.id}`;
          const done = isDone(key);
          const numStr = `热身 0${idx + 1}`;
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
                    ${done ? '✓ 热身已完成' : '打卡完成'}
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }

    // Phase 2: Gym Strength Exercises
    if (currentPhase === 'all' || currentPhase === 'lift') {
      html += `
        <div class="section-header-row">
          <h3 class="section-title"><span class="section-dot" style="background:#A4FF00"></span>阶段二 · 正式器械训练</h3>
          <span class="section-sub">共 ${day.exercises.length} 项 · 留力 2–3 次</span>
        </div>
      `;
      const baseStep = DATA.warmupRoutine.length;
      html += day.exercises
        .map((ex, idx) => {
          const wVal = getWeight(ex.id, ex.defaultWeight);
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

                <div class="metrics-grid">
                  <div class="metric-box">
                    <span class="metric-label">目标容量</span>
                    <span class="metric-value">${ex.sets} 组 × ${ex.reps}</span>
                  </div>
                  <div class="metric-box">
                    <span class="metric-label">配重（轻点可精调）</span>
                    <div class="weight-stepper">
                      <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${ex.id}" data-fallback="${ex.defaultWeight}" data-delta="-2.5" aria-label="减重 2.5 公斤">−</button>
                      <button type="button" class="weight-val-btn" id="wval_${ex.id}" data-action="open-weight-modal" data-ex="${ex.id}" data-name="${ex.name}" data-fallback="${ex.defaultWeight}">${formatWeight(wVal)}</button>
                      <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${ex.id}" data-fallback="${ex.defaultWeight}" data-delta="2.5" aria-label="增重 2.5 公斤">+</button>
                    </div>
                  </div>
                </div>

                ${
                  ex.holdSec
                    ? `
                  <div style="margin-top: 10px;">
                    <button type="button" class="btn-action-timer" style="width: 100%;" data-action="start-timer" data-sec="${ex.holdSec}" data-label="${ex.name} · 静力保持">
                      ⏱ 开始 ${ex.holdSec} 秒静力支撑倒计时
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

      html += `
        <div class="section-header-row">
          <h3 class="section-title"><span class="section-dot" style="background:#00D9FF"></span>阶段三 · 零冲击有氧收尾</h3>
          <span class="section-sub">${c.duration}</span>
        </div>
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
              <div class="cue-item"><span class="cue-tag exec">节奏</span><span>${c.tips}</span></div>
            </div>
            <div class="action-pair-row">
              <button type="button" class="btn-action-timer" data-action="start-timer" data-sec="${c.timerSec}" data-label="${c.name}">
                ⏱ ${Math.round(c.timerSec / 60)} 分钟计时
              </button>
              <button type="button" class="btn-action-check ${cDone ? 'done' : ''}" data-action="toggle-cardio" data-key="${cKey}">
                ${cDone ? '✓ 有氧已完成' : '打卡完成有氧'}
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
          <h2 class="panel-title">
            <span>本周训练圆环汇总</span>
            <span style="font-size:12px;color:var(--volt);font-weight:700">${activeDaysDone} / 4 训练日达标</span>
          </h2>
          <div class="stats-row-3">
            <div class="stat-tile">
              <div class="stat-num">${weekSetsDone}<span style="font-size:12px;color:var(--text-3)">/${weekSetsTotal}</span></div>
              <div class="stat-lbl">本周器械组数</div>
            </div>
            <div class="stat-tile">
              <div class="stat-num coral">${weekWarmupsDone}</div>
              <div class="stat-lbl">健身房热身项</div>
            </div>
            <div class="stat-tile">
              <div class="stat-num cyan">${Object.keys(state.weights).length}</div>
              <div class="stat-lbl">已记器械配重</div>
            </div>
          </div>
          <div class="week-bars" aria-label="七日完成度柱状图">${barsHtml}</div>
        </article>

        <!-- Cross-Device Cloud Sync (GitHub Gist) -->
        <article class="panel-card">
          <h2 class="panel-title">
            <span>Android ↔ iPhone 云端同步</span>
            <span style="font-size:11px;color:var(--cyan);font-weight:700">GitHub Gist</span>
          </h2>
          <p class="panel-desc">
            两台手机填入同一个 GitHub Token（仅需勾选 <code>gist</code> 权限）与 Gist ID，即可一键双向合并器械配重与每日打卡进度。${lastSyncLabel}
          </p>
          <div class="form-stack">
            <div>
              <label class="field-label" for="sync-token-input">GitHub Personal Access Token（仅保存于本机）</label>
              <input id="sync-token-input" type="password" class="text-input" placeholder="ghp_... 或 github_pat_..." value="${escapeAttr(syncCfg.token)}">
            </div>
            <div>
              <label class="field-label" for="sync-gist-input">私有同步 Gist ID（首次可留空，点下方一键创建）</label>
              <input id="sync-gist-input" type="text" class="text-input" placeholder="例如 a1b2c3d4e5f6..." value="${escapeAttr(syncCfg.gistId)}">
            </div>
            <div class="btn-row">
              <button type="button" class="btn-pill volt" data-action="gist-sync-now">🔄 立即双向同步</button>
              <button type="button" class="btn-pill" data-action="gist-create">✨ 创建新云盘</button>
            </div>
          </div>
        </article>

        <!-- Zero-Config Offline Backup Code -->
        <article class="panel-card">
          <h2 class="panel-title"><span>免配置快速备份码（备选）</span></h2>
          <p class="panel-desc">不想配置 Token？直接复制备份码发给自己（微信/备忘录），在另一台手机粘贴导入即可秒传重量与打卡记录。</p>
          <div class="form-stack">
            <textarea id="backup-code-area" class="text-area" placeholder="点击「导出备份码」生成，或在此粘贴另一台手机的备份码后点击导入..."></textarea>
            <div class="btn-row">
              <button type="button" class="btn-pill" data-action="export-backup">📋 复制备份码</button>
              <button type="button" class="btn-pill volt" data-action="import-backup">📥 合并导入</button>
            </div>
          </div>
        </article>

        <!-- Offline Video Cache Manager -->
        <article class="panel-card">
          <h2 class="panel-title">
            <span>健身房离线视频缓存</span>
            <span class="tabular" id="cache-count-label" style="font-size:12px;color:var(--volt)">${mediaCacheStatus.cached} / ${mediaCacheStatus.total}</span>
          </h2>
          <p class="panel-desc">将全部 ${mediaCacheStatus.total} 个动作演示视频（约 25 MB）缓存至本机 PWA，地下室健身房无信号也能秒开流畅循环。</p>
          <div class="cache-bar-track"><div class="cache-bar-fill" id="cache-bar-fill" style="width:${cachePct}%"></div></div>
          <div class="btn-row">
            <button type="button" class="btn-pill volt" id="btn-precache-videos" data-action="precache-videos" ${mediaCacheStatus.caching ? 'disabled' : ''}>
              ${mediaCacheStatus.caching ? '⏳ 正在缓存视频...' : '⬇ 缓存全部视频离线用'}
            </button>
            <button type="button" class="btn-pill danger" data-action="clear-video-cache">清理缓存</button>
          </div>
        </article>

        <!-- Music-Safe Playback & Audio Preferences -->
        <article class="panel-card">
          <h2 class="panel-title">
            <span>🎧 护音乐与视频播放设置</span>
            <span style="font-size:11px;color:var(--volt);font-weight:700">防切歌保护</span>
          </h2>
          <p class="panel-desc">已禁用常驻 Web Audio 音频通道并声明 <code>ambient</code> 混音会话，避免切换音乐 APP 时被打断。</p>
          <div class="pref-list">
            <label class="pref-row" for="pref-timer-chime">
              <div class="pref-copy">
                <div class="pref-title">计时结束播放提示音</div>
                <div class="pref-sub">默认关闭（仅震动+弹窗），彻底杜绝抢占音乐焦点</div>
              </div>
              <input type="checkbox" id="pref-timer-chime" class="pref-switch" ${prefs.timerChime ? 'checked' : ''}>
            </label>
            <label class="pref-row" for="pref-autoplay-videos">
              <div class="pref-copy">
                <div class="pref-title">动作演示视频自动循环</div>
                <div class="pref-sub">所有切片均无音轨；关闭后可改为手动点击播放</div>
              </div>
              <input type="checkbox" id="pref-autoplay-videos" class="pref-switch" ${prefs.autoPlayVideos ? 'checked' : ''}>
            </label>
          </div>
        </article>

        <!-- L4-L5 Gym Machine Traffic Light Guide -->
        <article class="panel-card">
          <h2 class="panel-title"><span>🛡️ 护腰与血压安全铁律</span></h2>
          <ul class="guide-list rules">
            ${DATA.equipmentGuide.safeRules.map((r) => `<li>${r}</li>`).join('')}
          </ul>
          <h3 style="margin:14px 0 0;font-size:14px;font-weight:800;color:var(--volt)">✅ 绿灯首选 Precor 器械</h3>
          <ul class="guide-list">
            ${DATA.equipmentGuide.preferred.map((r) => `<li>${r}</li>`).join('')}
          </ul>
          <h3 style="margin:14px 0 0;font-size:14px;font-weight:800;color:var(--move)">⛔ 绝对红灯避雷器械</h3>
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
      videoSrc = w.video;
      title = w.name;
      sub = `${w.machine} · ${w.badge}`;
      ytUrl = w.ytUrl;
      cues = { setup: w.setup, exec: w.exec, safe: w.safe };
      controlsHtml = `
        <div class="action-pair-row" style="margin-top:14px">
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
      const wVal = getWeight(ex.id, ex.defaultWeight);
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
        <div class="metrics-grid" style="margin-top:14px">
          <div class="metric-box">
            <span class="metric-label">目标容量</span>
            <span class="metric-value">${ex.sets} 组 × ${ex.reps}</span>
          </div>
          <div class="metric-box">
            <span class="metric-label">当前配重</span>
            <div class="weight-stepper">
              <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${ex.id}" data-fallback="${ex.defaultWeight}" data-delta="-2.5">−</button>
              <button type="button" class="weight-val-btn" id="gwval_${ex.id}" data-action="open-weight-modal" data-ex="${ex.id}" data-name="${ex.name}" data-fallback="${ex.defaultWeight}">${formatWeight(wVal)}</button>
              <button type="button" class="step-circle-btn" data-action="step-weight" data-ex="${ex.id}" data-fallback="${ex.defaultWeight}" data-delta="2.5">+</button>
            </div>
          </div>
        </div>
        ${
          ex.holdSec
            ? `<button type="button" class="btn-action-timer" style="width:100%;margin-top:10px" data-action="start-timer" data-sec="${ex.holdSec}" data-label="${ex.name} · 静力保持">⏱ 开始 ${ex.holdSec} 秒静力支撑倒计时</button>`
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
        setup: `器械参数设定：${c.params}，目标时长 ${c.duration}。`,
        exec: c.tips,
        safe: '全程自然呼吸不憋气，心率维持在 120–135 次/分，切勿弯腰抓扶手。'
      };
      controlsHtml = `
        <div class="action-pair-row" style="margin-top:14px">
          <button type="button" class="btn-action-timer" data-action="start-timer" data-sec="${c.timerSec}" data-label="${c.name}">
            ⏱ 开始 ${Math.round(c.timerSec / 60)} 分钟计时
          </button>
          <button type="button" class="btn-action-check ${done ? 'done' : ''}" data-action="guided-toggle-check" data-key="${item.key}">
            ${done ? '✓ 有氧已完成' : '打卡完成有氧'}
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

    const shouldAutoPlay = prefs.autoPlayVideos && !prefersReducedMotion.matches && !guidedUserPaused;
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

    // Merge done flags (keep entries from newer side; union if within same day)
    const localNewer = (local.updatedAt || 0) >= (remote.updatedAt || 0);
    merged.done = localNewer ? { ...(remote.done || {}), ...(local.done || {}) } : { ...(local.done || {}), ...(remote.done || {}) };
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
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => {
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
    if (lbl) lbl.textContent = `${mediaCacheStatus.cached} / ${mediaCacheStatus.total}`;
    if (bar) {
      const pct = mediaCacheStatus.total > 0 ? Math.round((mediaCacheStatus.cached / mediaCacheStatus.total) * 100) : 0;
      bar.style.width = `${pct}%`;
    }
    if (btn) {
      btn.disabled = mediaCacheStatus.caching;
      btn.textContent = mediaCacheStatus.caching
        ? `⏳ 正在缓存 (${mediaCacheStatus.cached}/${mediaCacheStatus.total})...`
        : '⬇ 缓存全部视频离线用';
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
      syncAudioPrefUI();
      document.getElementById('timer-sheet').showModal();
    });

    const sheetChimeBtn = document.getElementById('btn-sheet-chime-toggle');
    if (sheetChimeBtn) {
      sheetChimeBtn.addEventListener('click', () => {
        prefs.timerChime = !prefs.timerChime;
        if (!prefs.timerChime) closeAudioContext();
        savePrefs();
        showToast(prefs.timerChime ? '已开启计时提示音（部分机型可能暂停音乐）' : '已开启护音乐静音模式（仅震动+弹窗）');
      });
    }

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

    // Weight Fine-Tune Modal
    const wDialog = document.getElementById('weight-dialog');
    const wInput = document.getElementById('wd-input');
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
    document.getElementById('wd-save').addEventListener('click', () => {
      if (editingWeightEx) {
        const val = setWeight(editingWeightEx.id, parseFloat(wInput.value) || 0);
        const mainEl = document.getElementById(`wval_${editingWeightEx.id}`);
        if (mainEl) mainEl.textContent = formatWeight(val);
        const guidedEl = document.getElementById(`gwval_${editingWeightEx.id}`);
        if (guidedEl) guidedEl.textContent = formatWeight(val);
        showToast(`已保存重量：${formatWeight(val)}`);
      }
      wDialog.close();
    });
    wDialog.addEventListener('close', () => {
      wDialog.returnValue = '';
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
        document.getElementById('weight-dialog').showModal();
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
        actEl.textContent =
          action === 'toggle-warmup'
            ? nowDone
              ? '✓ 热身已完成'
              : '打卡完成'
            : nowDone
            ? '✓ 有氧已完成'
            : '打卡完成有氧';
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
      } else if (action === 'clear-video-cache') {
        postToSW({ type: 'CLEAR_MEDIA_CACHE', total: getAllUniqueVideos().length });
        showToast('已清理本地离线视频缓存');
      }
    });

    // Audio & playback preference switches (Progress view)
    document.addEventListener('change', (e) => {
      if (e.target.id === 'pref-timer-chime') {
        prefs.timerChime = e.target.checked;
        if (!prefs.timerChime) closeAudioContext();
        savePrefs();
        showToast(prefs.timerChime ? '已开启计时提示音' : '已开启护音乐静音模式');
      } else if (e.target.id === 'pref-autoplay-videos') {
        prefs.autoPlayVideos = e.target.checked;
        savePrefs();
        if (!prefs.autoPlayVideos) {
          pauseAllVideos(null);
          showToast('已关闭视频自动循环，改为点击播放');
        } else {
          showToast('已开启静音演示视频自动循环');
        }
      }
    });

    // Respect live changes to prefers-reduced-motion
    if (prefersReducedMotion.addEventListener) {
      prefersReducedMotion.addEventListener('change', (ev) => {
        if (ev.matches) pauseAllVideos(null);
      });
    }

    // Re-acquire Wake Lock, keep audio session ambient, and tear down any AudioContext on visibility change
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pauseAllVideos(null);
        closeAudioContext();
      } else {
        enforceAmbientAudioSession();
        if (timerInterval || document.getElementById('guided-dialog').open) {
          requestWakeLock();
        }
      }
    });
  }

  // --- Boot ---
  enforceAmbientAudioSession();
  installDialogLightDismissFallback();
  bindEvents();
  syncAudioPrefUI();
  updateHeaderSyncUI();
  registerServiceWorker();
  switchView('today');

  // Silently pull latest state from Gist on startup if already configured
  if (syncCfg.token && syncCfg.gistId) {
    syncWithGist('auto');
  }
})();
