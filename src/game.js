import {
  SEGMENT_LENGTH,
  RUMBLE_LENGTH,
  ROAD_WIDTH,
  LANES,
  BIOMES,
  buildStage,
} from './tracks.js';
import { createSpriteLibrary } from './sprites.js';
import { SoundEngine, RADIO_STATIONS } from './audio.js';

const STORAGE_BEST_KEY = 'sunset_drive_86_best';
const STORAGE_STATION_KEY = 'sunset_drive_86_station';

const DRAW_DISTANCE = 260;
const FIELD_OF_VIEW = 100;
const CAMERA_HEIGHT = 1050;
const BASE_MAX_SPEED = 14200; // units/sec -> displayed ~295 KM/H
const BOOST_MAX_SPEED = 17600; // units/sec -> displayed ~365 KM/H
const DISPLAY_KMH_FACTOR = 295 / BASE_MAX_SPEED;
const START_TIME = 62.0;

const TRAFFIC_KEYS = [
  'car_convertible',
  'car_pickup',
  'car_coupe',
  'car_van',
  'car_sedan',
];

const BIOME_ORDER_NODE_POS = {
  beach: { x: 22, y: 34 },
  canyon: { x: 118, y: 16 },
  riviera: { x: 118, y: 52 },
  alpine: { x: 160, y: 16 },
  neon: { x: 160, y: 52 },
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIn = (a, b, p) => a + (b - a) * p * p;

function parseHexColor(hex) {
  const clean = (hex || '#000000').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbStr({ r, g, b }, a = 1) {
  return a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}

function mixHex(hexA, hexB, t) {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  return rgbStr({
    r: lerp(a.r, b.r, t),
    g: lerp(a.g, b.g, t),
    b: lerp(a.b, b.b, t),
  });
}

function formatScore(n) {
  return String(Math.floor(Math.max(0, n))).padStart(6, '0');
}

function formatRaceTime(sec) {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

class OutrunGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    this.sprites = createSpriteLibrary();
    this.audio = new SoundEngine();

    this.width = 1280;
    this.height = 720;
    this.dpr = 1;

    this.cameraDepth = 1 / Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
    this.playerZ = CAMERA_HEIGHT * this.cameraDepth;

    // Game lifecycle state: 'title' | 'countdown' | 'playing' | 'paused' | 'finished' | 'gameover'
    this.mode = 'title';
    this.bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);
    const savedStation = localStorage.getItem(STORAGE_STATION_KEY);
    if (savedStation !== null) {
      this.audio.setStation(Number(savedStation) || 0);
    }

    // Track & route state
    this.stageIndex = 0;
    this.routeHistory = ['beach'];
    this.stage = null;
    this.cars = [];
    this.particles = [];
    this.fireworks = [];

    // Player physics
    this.position = 0;
    this.playerX = 0;
    this.speed = 0;
    this.gear = 1;
    this.rpm = 0.2;
    this.steerInput = 0;
    this.steerVisual = 0;
    this.drifting = false;
    this.driftDir = 0;
    this.driftTime = 0;
    this.boostCharge = 0; // 0..100
    this.boostTimer = 0;
    this.offroad = false;
    this.wheelPhase = 0;
    this.damageFlash = 0;
    this.invulnTimer = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.stageFlash = 0;
    this.horizonRoll = 0;
    this.slipstream = 0;
    this.slipstreamNotified = false;
    this.driftScore = 0;
    this.lastLowTimeSec = 11;

    // Parallax scroll offsets
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.cloudOffset = 0;
    this.globalTime = 0;

    // Race scoring & timers
    this.timeLeft = START_TIME;
    this.elapsedTime = 0;
    this.score = 0;
    this.distanceTotal = 0;
    this.topSpeedKmh = 0;
    this.nearMissCount = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.countdownTimer = 0;
    this.lastCountdownDigit = 0;
    this.forkAnnounced = false;
    this.finishCelebration = 0;
    this.calloutTimer = 0;

    // Input state
    this.keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      drift: false,
    };
    this.prevDriftHeld = false;

    // Cache DOM refs
    this.ui = this.bindDom();
    this.buildStationButtons();
    this.syncAudioUi();
    this.bindEvents();
    this.handleResize();

    // Load initial attract-mode stage
    this.loadStage('beach', 0, false);
    this.position = 18 * SEGMENT_LENGTH;
    this.speed = BASE_MAX_SPEED * 0.62;

    this.lastFrameTime = performance.now();
    this.exposeDebugHook();
    requestAnimationFrame((t) => this.loop(t));
  }

  bindDom() {
    const id = (s) => document.getElementById(s);
    return {
      hudTop: id('hud-top'),
      hudBottom: id('hud-bottom'),
      hudScore: id('hud-score'),
      hudCombo: id('hud-combo'),
      hudTime: id('hud-time'),
      timerPlate: id('timer-plate'),
      hudStageLabel: id('hud-stage-label'),
      hudDistLabel: id('hud-dist-label'),
      hudProgressFill: id('hud-progress-fill'),
      hudProgressCar: id('hud-progress-car'),
      hudRadioName: id('hud-radio-name'),
      btnRadio: id('btn-radio'),
      btnMute: id('btn-mute'),
      iconSoundOn: id('icon-sound-on'),
      iconSoundOff: id('icon-sound-off'),
      btnPause: id('btn-pause'),
      forkBanner: id('fork-banner'),
      forkLeftName: id('fork-left-name'),
      forkRightName: id('fork-right-name'),
      callout: id('callout'),
      countdownOverlay: id('countdown-overlay'),
      countdownText: id('countdown-text'),
      mapCaption: id('map-caption'),
      mapPlayer: id('map-player'),
      mapNodes: {
        beach: id('map-beach'),
        canyon: id('map-canyon'),
        riviera: id('map-riviera'),
        alpine: id('map-alpine'),
        neon: id('map-neon'),
      },
      hudGear: id('hud-gear'),
      hudBoostFill: id('hud-boost-fill'),
      hudRpmFill: id('hud-rpm-fill'),
      hudNeedle: id('hud-needle'),
      hudRpmArc: id('hud-rpm-arc'),
      hudBoostArc: id('hud-boost-arc'),
      hudStatusBadge: id('hud-status-badge'),
      hudSpeed: id('hud-speed'),
      titleScreen: id('title-screen'),
      stationButtons: id('station-buttons'),
      btnPlay: id('btn-play'),
      titleBest: id('title-best'),
      pauseScreen: id('pause-screen'),
      btnResume: id('btn-resume'),
      btnRestartPause: id('btn-restart-pause'),
      btnQuit: id('btn-quit'),
      resultScreen: id('result-screen'),
      resultEyebrow: id('result-eyebrow'),
      resultTitle: id('result-title'),
      resultRoute: id('result-route'),
      resScore: id('res-score'),
      resBest: id('res-best'),
      resTime: id('res-time'),
      resTopSpeed: id('res-topspeed'),
      resNearMiss: id('res-nearmiss'),
      resDistance: id('res-distance'),
      resNewBest: id('res-newbest'),
      btnRaceAgain: id('btn-race-again'),
      btnBackTitle: id('btn-back-title'),
      tcLeft: id('tc-left'),
      tcRight: id('tc-right'),
      tcBrake: id('tc-brake'),
      tcDrift: id('tc-drift'),
      tcGas: id('tc-gas'),
    };
  }

  buildStationButtons() {
    this.ui.stationButtons.innerHTML = '';
    RADIO_STATIONS.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'station-btn' + (idx === this.audio.getStation() ? ' selected' : '');
      btn.textContent = st.shortName;
      btn.title = `${st.name} — ${st.genre}`;
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.setStation(idx);
        localStorage.setItem(STORAGE_STATION_KEY, String(idx));
        this.audio.playSfx('ui_click');
        this.syncAudioUi();
      });
      this.ui.stationButtons.appendChild(btn);
    });
    this.ui.titleBest.textContent = `BEST ${formatScore(this.bestScore)}`;
  }

  syncAudioUi() {
    const stationIdx = this.audio.getStation();
    const st = RADIO_STATIONS[stationIdx] || RADIO_STATIONS[0];
    this.ui.hudRadioName.textContent = st.shortName;

    const buttons = this.ui.stationButtons.querySelectorAll('.station-btn');
    buttons.forEach((btn, i) => btn.classList.toggle('selected', i === stationIdx));

    const muted = this.audio.isMuted();
    this.ui.iconSoundOn.classList.toggle('hidden', muted);
    this.ui.iconSoundOff.classList.toggle('hidden', !muted);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.handleResize());

    const setKey = (code, down) => {
      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          this.keys.left = down;
          return true;
        case 'ArrowRight':
        case 'KeyD':
          this.keys.right = down;
          return true;
        case 'ArrowUp':
        case 'KeyW':
          this.keys.up = down;
          return true;
        case 'ArrowDown':
        case 'KeyS':
          this.keys.down = down;
          return true;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'Space':
          this.keys.drift = down;
          return true;
        default:
          return false;
      }
    };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (setKey(e.code, true)) {
        this.audio.unlock();
      }
      if (e.repeat) return;

      if (e.code === 'KeyM') {
        this.toggleMute();
      } else if (e.code === 'KeyT') {
        this.cycleRadio();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'countdown') {
          this.setPaused(true);
        } else if (this.mode === 'paused') {
          this.setPaused(false);
        }
      } else if (e.code === 'KeyR' && (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'finished' || this.mode === 'gameover')) {
        this.startNewRace();
      } else if (e.code === 'Enter') {
        if (this.mode === 'title' || this.mode === 'finished' || this.mode === 'gameover') {
          this.startNewRace();
        } else if (this.mode === 'paused') {
          this.setPaused(false);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      setKey(e.code, false);
    });

    window.addEventListener('blur', () => {
      this.keys.left = this.keys.right = this.keys.up = this.keys.down = this.keys.drift = false;
    });

    // Buttons
    this.ui.btnPlay.addEventListener('click', () => this.startNewRace());
    this.ui.btnRaceAgain.addEventListener('click', () => this.startNewRace());
    this.ui.btnRestartPause.addEventListener('click', () => this.startNewRace());
    this.ui.btnResume.addEventListener('click', () => this.setPaused(false));
    this.ui.btnQuit.addEventListener('click', () => this.returnToTitle());
    this.ui.btnBackTitle.addEventListener('click', () => this.returnToTitle());
    this.ui.btnPause.addEventListener('click', () => {
      if (this.mode === 'playing' || this.mode === 'countdown') this.setPaused(true);
      else if (this.mode === 'paused') this.setPaused(false);
    });
    this.ui.btnMute.addEventListener('click', () => this.toggleMute());
    this.ui.btnRadio.addEventListener('click', () => this.cycleRadio());

    // Touch / pointer arcade buttons
    const bindHold = (el, keyName) => {
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.keys[keyName] = true;
        el.classList.add('pressed');
      };
      const up = (e) => {
        e.preventDefault();
        this.keys[keyName] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };
    bindHold(this.ui.tcLeft, 'left');
    bindHold(this.ui.tcRight, 'right');
    bindHold(this.ui.tcBrake, 'down');
    bindHold(this.ui.tcDrift, 'drift');
    bindHold(this.ui.tcGas, 'up');
  }

  toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.syncAudioUi();
  }

  cycleRadio() {
    this.audio.unlock();
    const st = this.audio.nextStation();
    localStorage.setItem(STORAGE_STATION_KEY, String(this.audio.getStation()));
    this.audio.playSfx('ui_click');
    this.syncAudioUi();
    if (this.mode === 'playing') {
      this.showCallout(`FM · ${st.name}`, 'normal', 1.1);
    }
  }

  handleResize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(240, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  exposeDebugHook() {
    window.__OUTRUN_DEBUG__ = () => ({
      mode: this.mode,
      stageIndex: this.stageIndex,
      biomeId: this.stage ? this.stage.biome.id : null,
      route: [...this.routeHistory],
      speedKmh: Math.round(this.speed * DISPLAY_KMH_FACTOR),
      score: Math.floor(this.score),
      timeLeft: Number(this.timeLeft.toFixed(1)),
      playerX: Number(this.playerX.toFixed(3)),
      position: Math.round(this.position),
      segIndex: Math.floor(this.position / SEGMENT_LENGTH),
      boostCharge: Math.round(this.boostCharge),
      drifting: this.drifting,
      nearMissCount: this.nearMissCount,
    });
  }

  // ==================== STAGE & TRAFFIC ====================
  loadStage(biomeId, stageIndex, isFinalStage) {
    this.stageIndex = stageIndex;
    this.stage = buildStage(biomeId, stageIndex, isFinalStage);
    this.forkAnnounced = false;
    this.resetTraffic();
    this.updateRouteMap();
  }

  resetTraffic() {
    this.cars = [];
    const segs = this.stage.segments;
    for (const s of segs) {
      s.cars = [];
      s.skidMarks = [];
    }

    const count = this.stage.trafficDensity || 16;
    const maxSpawnZ = (this.stage.segmentCount - 48) * SEGMENT_LENGTH;
    const minSpawnZ = 34 * SEGMENT_LENGTH;
    const laneOffsets = LANES === 4 ? [-0.74, -0.25, 0.25, 0.74] : [-0.66, 0, 0.66];
    const minGap = 16 * SEGMENT_LENGTH;
    const laneLastZ = laneOffsets.map(() => -99999);

    for (let i = 0; i < count; i++) {
      const sprite = TRAFFIC_KEYS[Math.floor(Math.random() * TRAFFIC_KEYS.length)];
      let laneIdx = i % laneOffsets.length;
      const frac = (i + 0.15 + Math.random() * 0.7) / count;
      let z = minSpawnZ + frac * (maxSpawnZ - minSpawnZ);
      // Ensure clean longitudinal gap inside same lane so traffic never stacks
      for (let attempt = 0; attempt < laneOffsets.length; attempt++) {
        const tryLane = (laneIdx + attempt) % laneOffsets.length;
        if (Math.abs(z - laneLastZ[tryLane]) >= minGap) {
          laneIdx = tryLane;
          break;
        }
      }
      if (z < laneLastZ[laneIdx] + minGap) {
        z = Math.min(maxSpawnZ, laneLastZ[laneIdx] + minGap);
      }
      laneLastZ[laneIdx] = z;

      const offset = laneOffsets[laneIdx] + (Math.random() - 0.5) * 0.06;
      const speedRatio = 0.24 + Math.random() * 0.26;
      const car = {
        sprite,
        laneIdx,
        offset,
        targetOffset: offset,
        z,
        speed: BASE_MAX_SPEED * speedRatio,
        baseSpeed: BASE_MAX_SPEED * speedRatio,
        passed: false,
        nearMissAwarded: false,
        widthFactor: sprite === 'car_van' || sprite === 'car_pickup' ? 0.31 : 0.27,
      };
      this.cars.push(car);
      const seg = this.findSegment(car.z);
      if (seg) seg.cars.push(car);
    }
  }

  findSegment(z) {
    const segs = this.stage.segments;
    const len = segs.length;
    let idx = Math.floor(z / SEGMENT_LENGTH);
    idx = clamp(idx, 0, len - 1);
    return segs[idx];
  }

  // ==================== FLOW TRANSITIONS ====================
  startNewRace() {
    this.audio.unlock();
    this.audio.playSfx('ui_click');

    this.routeHistory = ['beach'];
    this.loadStage('beach', 0, false);

    this.position = 4 * SEGMENT_LENGTH;
    this.playerX = 0;
    this.speed = 0;
    this.gear = 1;
    this.rpm = 0.22;
    this.steerVisual = 0;
    this.drifting = false;
    this.driftDir = 0;
    this.driftTime = 0;
    this.boostCharge = 35; // start with a friendly teaser boost bar
    this.boostTimer = 0;
    this.offroad = false;
    this.damageFlash = 0;
    this.invulnTimer = 0;
    this.shakeTime = 0;
    this.stageFlash = 0;
    this.horizonRoll = 0;

    this.timeLeft = START_TIME;
    this.elapsedTime = 0;
    this.score = 0;
    this.distanceTotal = 0;
    this.topSpeedKmh = 0;
    this.nearMissCount = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.particles = [];
    this.fireworks = [];

    this.mode = 'countdown';
    this.countdownTimer = 2.6;
    this.lastCountdownDigit = 4;

    this.ui.titleScreen.classList.add('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.resultScreen.classList.add('hidden');
    this.ui.hudTop.classList.remove('hidden');
    this.ui.hudBottom.classList.remove('hidden');
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.remove('hidden');

    this.audio.startMusic();
    this.updateHud();
  }

  setPaused(pause) {
    if (pause && (this.mode === 'playing' || this.mode === 'countdown')) {
      this.prevActiveMode = this.mode;
      this.mode = 'paused';
      this.ui.pauseScreen.classList.remove('hidden');
      this.audio.updateEngine({ active: false, speedRatio: 0, rpm: 0, gear: 1 });
    } else if (!pause && this.mode === 'paused') {
      this.mode = this.prevActiveMode || 'playing';
      this.ui.pauseScreen.classList.add('hidden');
      this.lastFrameTime = performance.now();
    }
  }

  returnToTitle() {
    this.audio.stopMusic();
    this.audio.updateEngine({ active: false, speedRatio: 0, rpm: 0, gear: 1 });
    this.mode = 'title';
    this.routeHistory = ['beach'];
    this.loadStage('beach', 0, false);
    this.position = 18 * SEGMENT_LENGTH;
    this.playerX = 0;
    this.speed = BASE_MAX_SPEED * 0.62;
    this.particles = [];
    this.fireworks = [];

    this.ui.titleScreen.classList.remove('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.resultScreen.classList.add('hidden');
    this.ui.hudTop.classList.add('hidden');
    this.ui.hudBottom.classList.add('hidden');
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.add('hidden');
    this.ui.titleBest.textContent = `BEST ${formatScore(this.bestScore)}`;
  }

  finishRace(victory) {
    this.mode = victory ? 'finished' : 'gameover';
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.add('hidden');

    if (victory) {
      const timeBonus = Math.floor(this.timeLeft * 250);
      this.score += timeBonus;
      this.finishCelebration = 4.0;
      this.audio.playSfx('finish');
      this.showCallout(`CLEAR BONUS +${timeBonus}!`, 'good', 2.0);
    } else {
      this.audio.playSfx('gameover');
      this.showCallout('TIME UP!', 'warn', 1.5);
    }

    const finalScore = Math.floor(this.score);
    const isNewBest = finalScore > this.bestScore;
    if (isNewBest) {
      this.bestScore = finalScore;
      localStorage.setItem(STORAGE_BEST_KEY, String(finalScore));
    }

    this.ui.resultEyebrow.textContent = victory ? 'STARLIGHT FINISH' : 'OUT OF TIME';
    this.ui.resultTitle.textContent = victory ? 'SUNSET CLEAR!' : 'RACE OVER';
    this.ui.resultRoute.textContent = this.routeHistory
      .map((id) => (BIOMES[id] ? BIOMES[id].name : id))
      .join('  →  ');
    this.ui.resScore.textContent = formatScore(finalScore);
    this.ui.resBest.textContent = formatScore(this.bestScore);
    this.ui.resTime.textContent = formatRaceTime(this.elapsedTime);
    this.ui.resTopSpeed.textContent = `${Math.round(this.topSpeedKmh)} KM/H`;
    this.ui.resNearMiss.textContent = String(this.nearMissCount);
    this.ui.resDistance.textContent = `${(this.distanceTotal / 12000).toFixed(1)} KM`;
    this.ui.resNewBest.classList.toggle('hidden', !isNewBest);

    // Reveal modal slightly after victory flare or immediately on timeout
    setTimeout(() => {
      if (this.mode === 'finished' || this.mode === 'gameover') {
        this.ui.resultScreen.classList.remove('hidden');
      }
    }, victory ? 1400 : 650);
  }

  showCallout(text, tone = 'normal', duration = 1.0) {
    const el = this.ui.callout;
    el.textContent = text;
    el.className = 'callout' + (tone === 'good' ? ' good' : tone === 'warn' ? ' warn' : '');
    // restart animation
    void el.offsetWidth;
    this.calloutTimer = duration;
  }

  // ==================== MAIN LOOP ====================
  loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.globalTime += dt;

    if (this.mode !== 'paused') {
      this.update(dt);
    }
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.ui.callout.classList.add('hidden');
      }
    }

    if (this.stageFlash > 0) this.stageFlash = Math.max(0, this.stageFlash - dt * 1.9);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // Attract mode cruising on title screen
    if (this.mode === 'title') {
      this.updateAttract(dt);
      this.updateParticles(dt);
      return;
    }

    // Countdown sequence
    if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const digit = Math.ceil(this.countdownTimer);
      if (digit < this.lastCountdownDigit && digit >= 1 && digit <= 3) {
        this.lastCountdownDigit = digit;
        this.ui.countdownText.textContent = String(digit);
        this.ui.countdownText.style.animation = 'none';
        void this.ui.countdownText.offsetWidth;
        this.ui.countdownText.style.animation = '';
        this.audio.playSfx('countdown');
      }
      // Rev engine softly while holding gas during countdown
      this.rpm = this.keys.up ? lerp(this.rpm, 0.85, dt * 6) : lerp(this.rpm, 0.2, dt * 4);
      this.audio.updateEngine({
        speedRatio: 0.08,
        rpm: this.rpm,
        gear: 1,
        braking: false,
        drifting: false,
        offroad: false,
        boosting: false,
        active: true,
      });
      this.updateTraffic(dt, true);
      if (this.countdownTimer <= 0) {
        this.mode = 'playing';
        this.ui.countdownText.textContent = 'GO!';
        this.audio.playSfx('go');
        // Quick launch bonus if holding gas
        if (this.keys.up) {
          this.speed = BASE_MAX_SPEED * 0.28;
          this.spawnSmokeBurst(6);
        }
        setTimeout(() => {
          this.ui.countdownOverlay.classList.add('hidden');
        }, 520);
      }
      this.updateHud();
      return;
    }

    // Post-race coasting
    if (this.mode === 'finished' || this.mode === 'gameover') {
      this.speed = Math.max(0, this.speed - BASE_MAX_SPEED * 0.35 * dt);
      this.advancePosition(dt);
      this.updateTraffic(dt, true);
      this.updateParticles(dt);
      if (this.mode === 'finished') {
        this.updateFireworks(dt);
      }
      this.audio.updateEngine({
        speedRatio: this.speed / BASE_MAX_SPEED,
        rpm: 0.2,
        gear: 1,
        braking: false,
        drifting: false,
        offroad: false,
        boosting: false,
        active: this.speed > 400,
      });
      return;
    }

    // Active racing physics
    this.elapsedTime += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    const wholeSec = Math.ceil(this.timeLeft);
    if (wholeSec <= 10 && wholeSec >= 1 && wholeSec < this.lastLowTimeSec) {
      this.lastLowTimeSec = wholeSec;
      this.audio.playSfx('low_time');
    } else if (wholeSec > 10) {
      this.lastLowTimeSec = 11;
    }
    if (this.timeLeft <= 0) {
      this.finishRace(false);
      return;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    const playerSegment = this.findSegment(this.position + this.playerZ);
    const speedRatio = clamp(this.speed / BASE_MAX_SPEED, 0, 1.35);

    // Steering input
    const targetSteer = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    this.steerInput = targetSteer;
    this.steerVisual = lerp(this.steerVisual, targetSteer, dt * 11);

    // Drift & Boost mechanics (OutRun 2006 dramatic powerslide + twin smoke + skid marks!)
    const driftHeld = this.keys.drift;
    const canDrift = speedRatio > 0.34 && Math.abs(targetSteer) > 0 && !this.offroad;
    if (driftHeld && canDrift) {
      if (!this.drifting) {
        this.drifting = true;
        this.driftDir = targetSteer;
        this.driftScore = 0;
      }
      this.driftTime += dt;
      this.driftScore += Math.round(dt * 850 * speedRatio);
      this.score += dt * 520 * speedRatio;
      this.boostCharge = Math.min(100, this.boostCharge + dt * 46);
      // Record twin rubber skid marks right on road segments
      if (playerSegment.skidMarks && playerSegment.skidMarks.length < 4) {
        playerSegment.skidMarks.push({
          leftX: this.playerX - 0.14,
          rightX: this.playerX + 0.14,
          alpha: 0.42,
        });
      }
      // Twin billowing tire smoke plumes anchored to left & right rear wheels
      if (Math.random() < 0.95) {
        this.spawnParticle('smoke', -52 - this.driftDir * 14, -2);
        this.spawnParticle('smoke', 52 - this.driftDir * 14, -2);
        if (this.driftTime > 0.25 && Math.random() < 0.65) {
          this.spawnParticle('spark', -this.driftDir * 44, -2);
        }
      }
    } else {
      // Release drift to trigger mini-boost if charged enough!
      if (this.drifting && this.driftTime >= 0.4 && this.boostCharge >= 30 && this.boostTimer <= 0) {
        this.activateBoost();
      } else if (this.drifting && this.driftScore >= 250) {
        this.showCallout(`DRIFT +${this.driftScore}`, 'good', 0.75);
      }
      this.drifting = false;
      this.driftTime = 0;
      this.driftScore = 0;
    }

    // Pressing Space/Shift while going straight with charge triggers manual turbo boost!
    if (driftHeld && !this.prevDriftHeld && targetSteer === 0 && this.boostCharge >= 35 && this.boostTimer <= 0 && speedRatio > 0.25) {
      this.activateBoost();
    }
    this.prevDriftHeld = driftHeld;

    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }

    // Acceleration / Braking (with Slipstream draft boost!)
    const slipBonus = this.slipstream * 2800;
    const maxSpeed = (this.boostTimer > 0 ? BOOST_MAX_SPEED : BASE_MAX_SPEED) + slipBonus;
    const accel = (this.boostTimer > 0 ? 11400 : 7200 + slipBonus * 1.1) * (1 - 0.34 * clamp(this.speed / maxSpeed, 0, 1));
    if (this.keys.up || this.boostTimer > 0) {
      this.speed += accel * dt;
    } else if (this.keys.down) {
      this.speed -= 14200 * dt;
      if (speedRatio > 0.45 && Math.random() < 0.5) {
        this.spawnParticle('smoke', 0, 0);
      }
    } else {
      // Natural coasting drag
      this.speed -= 3400 * dt;
    }

    // Extra brake if down while boosting
    if (this.keys.down && this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt * 2.5);
    }

    // Drift mild speed cost compensated by exiting boost
    if (this.drifting) {
      this.speed -= 1200 * dt;
    }

    // Check if player is on road (accounting for fork split!)
    let effectivePlayerX = this.playerX;
    let onMedian = false;
    if (playerSegment.isFork && playerSegment.forkSplit > 0.12) {
      const splitOffset = playerSegment.forkSplit * 1.1;
      const distLeft = Math.abs(this.playerX - -splitOffset);
      const distRight = Math.abs(this.playerX - splitOffset);
      effectivePlayerX = Math.min(distLeft, distRight);
      if (playerSegment.forkSplit > 0.38 && Math.abs(this.playerX) < playerSegment.forkSplit * 0.32) {
        onMedian = true;
      }
    } else {
      effectivePlayerX = Math.abs(this.playerX);
    }

    this.offroad = effectivePlayerX > 1.04 || onMedian;
    if (this.offroad) {
      const offLimit = BASE_MAX_SPEED * 0.44;
      if (this.speed > offLimit) {
        this.speed -= (onMedian ? 9500 : 10800) * dt;
      }
      if (this.speed > 1800 && Math.random() < 0.8) {
        this.spawnParticle('sand', this.playerX > 0 ? 18 : -18, 0);
      }
    }

    this.speed = clamp(this.speed, 0, maxSpeed);

    // Steering + centrifugal pull
    const steerStrength = this.drifting ? 2.75 : 2.15;
    const dx = dt * steerStrength * (0.28 + 0.9 * clamp(this.speed / BASE_MAX_SPEED, 0, 1));
    this.playerX += targetSteer * dx;
    if (this.drifting) {
      this.playerX += this.driftDir * dt * 0.38;
    }
    this.playerX -= dx * speedRatio * playerSegment.curve * 0.34;
    this.playerX = clamp(this.playerX, -2.55, 2.55);

    // Dynamic screen roll into turns & powerslides
    this.horizonRoll = lerp(
      this.horizonRoll,
      clamp(
        -playerSegment.curve * speedRatio * 0.0055 -
          targetSteer * speedRatio * (this.drifting ? 0.024 : 0.015),
        -0.055,
        0.055
      ),
      dt * 6
    );

    // Advance road position & parallax
    this.advancePosition(dt);

    // Gear & RPM feel
    const prevGear = this.gear;
    const normSpeed = clamp(this.speed / BASE_MAX_SPEED, 0, 1.32);
    this.gear = clamp(Math.floor(normSpeed * 4.9) + 1, 1, 5);
    const gearFloor = (this.gear - 1) / 5;
    this.rpm = clamp((normSpeed - gearFloor) / 0.22, 0.16, 1.0);
    if (this.gear !== prevGear && this.gear > prevGear && this.speed > 2000) {
      this.audio.playSfx('gear_shift');
    }

    // Score & telemetry
    const kmh = this.speed * DISPLAY_KMH_FACTOR;
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
    this.distanceTotal += this.speed * dt;
    this.score += (this.speed / BASE_MAX_SPEED) * dt * 420 * (this.boostTimer > 0 ? 1.5 : 1);

    // Traffic & obstacle collisions
    this.updateTraffic(dt, false);
    this.checkSpriteCollisions(playerSegment);

    // Fork signage & stage transitions
    const segIdx = Math.floor(this.position / SEGMENT_LENGTH);
    if (!this.stage.isFinalStage && this.stage.forkStartIndex) {
      if (!this.forkAnnounced && segIdx >= this.stage.forkStartIndex - 42) {
        this.forkAnnounced = true;
        const leftBiome = BIOMES[this.stage.biome.nextLeft];
        const rightBiome = BIOMES[this.stage.biome.nextRight];
        this.ui.forkLeftName.textContent = leftBiome.name.toUpperCase();
        this.ui.forkRightName.textContent = rightBiome.name.toUpperCase();
        this.ui.forkBanner.classList.remove('hidden');
        this.audio.playSfx('fork');
      }

      if (segIdx >= this.stage.checkpointIndex) {
        this.transitionNextStage();
      }
    } else if (this.stage.isFinalStage) {
      const finishIdx = this.stage.finishIndex || this.stage.segmentCount - 42;
      if (segIdx >= finishIdx) {
        this.finishRace(true);
      }
    }

    this.updateParticles(dt);
    this.audio.updateEngine({
      speedRatio: clamp(this.speed / BASE_MAX_SPEED, 0, 1.32),
      rpm: this.rpm,
      gear: this.gear,
      braking: this.keys.down && this.speed > 400,
      drifting: this.drifting,
      offroad: this.offroad && this.speed > 1200,
      boosting: this.boostTimer > 0,
      slipstream: this.slipstream,
      active: true,
    });
    this.updateHud();
  }

  activateBoost() {
    this.boostTimer = 1.65;
    this.boostCharge = Math.max(0, this.boostCharge - 45);
    this.speed = Math.min(BOOST_MAX_SPEED, this.speed + 2600);
    this.shake(0.18, 5);
    this.audio.playSfx('drift_boost');
    this.showCallout('TURBO BOOST!', 'good', 0.85);
    this.spawnSmokeBurst(10);
  }

  transitionNextStage() {
    const chooseRight = this.playerX >= 0;
    const nextBiomeId = chooseRight ? this.stage.biome.nextRight : this.stage.biome.nextLeft;
    const nextBiome = BIOMES[nextBiomeId];
    const nextIndex = this.stageIndex + 1;
    const isFinal = !nextBiome.nextLeft && !nextBiome.nextRight;

    const bonus = nextBiome.durationBonus || 34;
    this.timeLeft += bonus;
    this.score += 3500;
    this.stageFlash = 0.85;
    this.position = 4 * SEGMENT_LENGTH;
    this.playerX *= 0.25;
    this.routeHistory.push(nextBiomeId);
    this.ui.forkBanner.classList.add('hidden');
    this.loadStage(nextBiomeId, nextIndex, isFinal);
    this.audio.playSfx('checkpoint');
    this.showCallout(`CHECKPOINT +${bonus}s · ${nextBiome.shortName}`, 'good', 1.45);
  }

  advancePosition(dt) {
    const prevSeg = this.findSegment(this.position);
    this.position += this.speed * dt;
    const maxPos = (this.stage.segmentCount - 2) * SEGMENT_LENGTH;
    if (this.position >= maxPos) {
      if (this.mode === 'title') {
        this.position = 10 * SEGMENT_LENGTH;
      } else {
        this.position = maxPos;
      }
    }
    const currSeg = this.findSegment(this.position);
    const stepFrac = (this.speed * dt) / SEGMENT_LENGTH;
    this.skyOffset += currSeg.curve * stepFrac * 0.0042;
    this.hillOffset += currSeg.curve * stepFrac * 0.0086;
    this.cloudOffset += dt * 0.009 + currSeg.curve * stepFrac * 0.0018;
    this.wheelPhase = (this.wheelPhase + (this.speed * dt) / 280) % 1;
    void prevSeg;
  }

  updateAttract(dt) {
    const aheadSeg = this.findSegment(this.position + 14 * SEGMENT_LENGTH);
    this.speed = BASE_MAX_SPEED * 0.64;
    // Gently center on road & dodge nearby cars
    let targetX = clamp(-aheadSeg.curve * 0.04, -0.35, 0.35);
    for (const c of this.cars) {
      const dz = c.z - this.position;
      if (dz > 0 && dz < 22 * SEGMENT_LENGTH && Math.abs(c.offset - targetX) < 0.42) {
        targetX = c.offset > 0 ? -0.58 : 0.58;
      }
    }
    this.steerVisual = lerp(this.steerVisual, clamp((targetX - this.playerX) * 2.5, -0.6, 0.6), dt * 4);
    this.playerX = lerp(this.playerX, targetX, dt * 2.2);
    this.horizonRoll = lerp(this.horizonRoll, -aheadSeg.curve * 0.003, dt * 4);
    this.advancePosition(dt);
    this.updateTraffic(dt, true);
  }

  updateTraffic(dt, passive) {
    const maxZ = (this.stage.segmentCount - 12) * SEGMENT_LENGTH;
    const minZ = 18 * SEGMENT_LENGTH;
    const laneOffsets = LANES === 4 ? [-0.74, -0.25, 0.25, 0.74] : [-0.66, 0, 0.66];
    let draftingNow = false;

    for (const car of this.cars) {
      const oldSeg = this.findSegment(car.z);
      car.z += car.speed * dt;
      if (car.z > maxZ) {
        car.z = minZ + Math.random() * 14 * SEGMENT_LENGTH;
        car.laneIdx = Math.floor(Math.random() * laneOffsets.length);
        car.targetOffset = laneOffsets[car.laneIdx];
        car.offset = car.targetOffset;
        car.nearMissAwarded = false;
        car.passed = false;
      }

      const newSeg = this.findSegment(car.z);

      // Gentle overtaking lane selection & fork routing
      if (newSeg.isFork && newSeg.forkSplit > 0.08) {
        const branchSign = car.offset >= 0 ? 1 : -1;
        car.targetOffset = branchSign * (newSeg.forkSplit * 1.1 + 0.12);
      } else {
        let blockedAhead = false;
        for (const other of this.cars) {
          if (other === car) continue;
          const oz = other.z - car.z;
          if (oz > 0 && oz < 10 * SEGMENT_LENGTH && Math.abs(other.offset - car.offset) < 0.34) {
            blockedAhead = true;
            if (car.speed > other.speed) {
              const tryIdx = car.laneIdx === 0 ? 1 : car.laneIdx === laneOffsets.length - 1 ? laneOffsets.length - 2 : car.laneIdx + (other.offset >= car.offset ? -1 : 1);
              car.targetOffset = laneOffsets[clamp(tryIdx, 0, laneOffsets.length - 1)];
              car.speed = Math.max(other.speed * 0.96, car.speed - 1400 * dt);
            }
            break;
          }
        }
        if (!blockedAhead) {
          car.speed = lerp(car.speed, car.baseSpeed || car.speed, dt * 1.5);
        }
      }
      car.offset = lerp(car.offset, car.targetOffset, dt * 2.2);

      if (oldSeg !== newSeg) {
        const idx = oldSeg.cars.indexOf(car);
        if (idx >= 0) oldSeg.cars.splice(idx, 1);
        newSeg.cars.push(car);
      }

      if (passive) continue;

      const dz = car.z - (this.position + this.playerZ);
      const dx = Math.abs(this.playerX - car.offset);

      // Signature OutRun 2006 SLIPSTREAM draft tunnel behind traffic!
      if (
        dz > 220 &&
        dz < 3200 &&
        dx < car.widthFactor + 0.3 &&
        this.speed > BASE_MAX_SPEED * 0.45 &&
        !this.offroad
      ) {
        draftingNow = true;
      }

      // Forgiving arcade collision check
      if (dz > -110 && dz < 165 && dx < car.widthFactor + 0.14 && this.invulnTimer <= 0) {
        const pushDir = this.playerX >= car.offset ? 1 : -1;
        this.playerX = clamp(car.offset + pushDir * (car.widthFactor + 0.34), -2.2, 2.2);
        this.speed = Math.max(car.speed * 0.72, this.speed * 0.56);
        this.combo = 1;
        this.comboTimer = 0;
        this.slipstream = 0;
        this.damageFlash = 0.85;
        this.invulnTimer = 0.55;
        this.shake(0.28, 9);
        this.audio.playSfx('bump');
        this.spawnSparkBurst(12, pushDir > 0 ? -24 : 24);
        car.nearMissAwarded = true;
      } else if (
        !car.nearMissAwarded &&
        dz < -80 &&
        dz > -420 &&
        dx < car.widthFactor + 0.62 &&
        this.speed > BASE_MAX_SPEED * 0.55
      ) {
        car.nearMissAwarded = true;
        this.nearMissCount += 1;
        this.combo = Math.min(5, this.combo + 1);
        this.comboTimer = 4.2;
        const pts = 500 * this.combo;
        this.score += pts;
        this.boostCharge = Math.min(100, this.boostCharge + 14);
        this.audio.playSfx('near_miss');
        this.showCallout(`NEAR MISS +${pts}`, 'good', 0.85);
      }
    }

    if (!passive) {
      if (draftingNow) {
        this.slipstream = Math.min(1, this.slipstream + dt * 1.45);
        this.boostCharge = Math.min(100, this.boostCharge + dt * 22);
        this.score += dt * 360 * this.slipstream;
        if (!this.slipstreamNotified && this.slipstream > 0.35) {
          this.slipstreamNotified = true;
          this.audio.playSfx('slipstream');
          this.showCallout('SLIPSTREAM!', 'good', 0.9);
        }
      } else {
        this.slipstream = Math.max(0, this.slipstream - dt * 1.2);
        if (this.slipstream < 0.1) this.slipstreamNotified = false;
      }
    }
  }

  checkSpriteCollisions(seg) {
    if (!seg || this.invulnTimer > 0) return;
    if (Math.abs(this.playerX) < 1.15) return;

    for (const sp of seg.sprites) {
      // Skip overhead signs and small foliage
      if (
        sp.source === 'bush_beach' ||
        sp.source === 'bush_green' ||
        sp.source === 'milepost' ||
        sp.source === 'chevron_left' ||
        sp.source === 'chevron_right'
      ) {
        continue;
      }
      const dist = Math.abs(this.playerX - sp.offset);
      if (dist < 0.34) {
        const pushDir = this.playerX > 0 ? -1 : 1;
        this.playerX = clamp(this.playerX + pushDir * 0.55, -2.0, 2.0);
        this.speed = Math.max(1800, this.speed * 0.42);
        this.combo = 1;
        this.comboTimer = 0;
        this.damageFlash = 1.0;
        this.invulnTimer = 0.7;
        this.shake(0.32, 12);
        this.audio.playSfx('crash');
        this.spawnSparkBurst(14, 0);
        this.showCallout('WATCH OUT!', 'warn', 0.7);
        break;
      }
    }
  }

  // ==================== PARTICLES & JUICE ====================
  shake(duration, mag) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  spawnParticle(type, offsetX = 0, offsetY = 0) {
    if (this.particles.length > 90) return;
    const baseX = this.width * 0.5 + offsetX;
    const baseY = this.height * 0.87 + offsetY;
    this.particles.push({
      type,
      x: baseX + (Math.random() - 0.5) * 24,
      y: baseY + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * (type === 'spark' ? 280 : 120),
      vy: type === 'spark' ? -(80 + Math.random() * 190) : -(20 + Math.random() * 70),
      life: 0,
      maxLife: type === 'spark' ? 0.28 + Math.random() * 0.18 : 0.42 + Math.random() * 0.28,
      size: type === 'spark' ? 3 + Math.random() * 3 : 10 + Math.random() * 14,
    });
  }

  spawnSmokeBurst(count) {
    for (let i = 0; i < count; i++) {
      this.spawnParticle('smoke', (Math.random() - 0.5) * 90, 0);
    }
  }

  spawnSparkBurst(count, offsetX) {
    for (let i = 0; i < count; i++) {
      this.spawnParticle('spark', offsetX, -12);
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'spark') {
        p.vy += 480 * dt;
      } else {
        p.size += dt * 36;
      }
    }
  }

  updateFireworks(dt) {
    this.finishCelebration -= dt;
    if (this.finishCelebration > 0 && Math.random() < dt * 4.5) {
      const cx = this.width * (0.18 + Math.random() * 0.64);
      const cy = this.height * (0.16 + Math.random() * 0.3);
      const palette = ['#ffd454', '#ff5b3e', '#21c6be', '#fff6e6', '#ff8fb8'];
      const color = palette[Math.floor(Math.random() * palette.length)];
      for (let i = 0; i < 20; i++) {
        const ang = (Math.PI * 2 * i) / 20;
        const spd = 70 + Math.random() * 150;
        this.fireworks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.45,
        });
      }
    }
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const f = this.fireworks[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.fireworks.splice(i, 1);
        continue;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 120 * dt;
      f.vx *= 0.985;
    }
  }

  // ==================== HUD UPDATE ====================
  updateRouteMap() {
    const currId = this.stage.biome.id;
    Object.entries(this.ui.mapNodes).forEach(([id, el]) => {
      if (!el) return;
      el.classList.toggle('active', id === currId);
      el.classList.toggle('visited', this.routeHistory.includes(id) && id !== currId);
    });
    const pos = BIOME_ORDER_NODE_POS[currId] || { x: 22, y: 34 };
    this.ui.mapPlayer.setAttribute('cx', String(pos.x));
    this.ui.mapPlayer.setAttribute('cy', String(pos.y));
    this.ui.mapCaption.textContent = this.stage.biome.name.toUpperCase();
  }

  updateHud() {
    this.ui.hudScore.textContent = formatScore(this.score);
    if (this.combo > 1) {
      this.ui.hudCombo.textContent = `×${this.combo}`;
      this.ui.hudCombo.classList.remove('hidden');
    } else {
      this.ui.hudCombo.classList.add('hidden');
    }

    this.ui.hudTime.textContent = this.timeLeft.toFixed(1);
    this.ui.timerPlate.classList.toggle('low-time', this.timeLeft <= 10 && this.mode === 'playing');

    this.ui.hudStageLabel.textContent = `STG ${this.stageIndex + 1} · ${this.stage.biome.name.toUpperCase()}`;
    this.ui.hudDistLabel.textContent = `${(this.distanceTotal / 12000).toFixed(1)} KM`;

    const progressPct = clamp((this.position / (this.stage.segmentCount * SEGMENT_LENGTH)) * 100, 0, 100);
    this.ui.hudProgressFill.style.width = `${progressPct}%`;
    this.ui.hudProgressCar.style.left = `${progressPct}%`;

    const speedKmh = Math.round(this.speed * DISPLAY_KMH_FACTOR);
    this.ui.hudSpeed.textContent = String(speedKmh).padStart(3, '0');
    this.ui.hudGear.textContent = String(this.gear);
    if (this.ui.hudBoostFill) {
      this.ui.hudBoostFill.style.width = `${this.boostCharge}%`;
    }
    if (this.ui.hudRpmFill) {
      this.ui.hudRpmFill.style.width = `${Math.round(this.rpm * 100)}%`;
    }
    if (this.ui.hudNeedle) {
      const needleDeg = -90 + clamp(speedKmh / 340, 0, 1.05) * 180;
      this.ui.hudNeedle.setAttribute('transform', `rotate(${needleDeg.toFixed(1)} 105 106)`);
    }
    if (this.ui.hudRpmArc) {
      const len = 273.3;
      this.ui.hudRpmArc.setAttribute('stroke-dashoffset', (len * (1 - clamp(this.rpm, 0, 1))).toFixed(1));
    }
    if (this.ui.hudBoostArc) {
      const bLen = 210.5;
      this.ui.hudBoostArc.setAttribute('stroke-dashoffset', (bLen * (1 - clamp(this.boostCharge / 100, 0, 1))).toFixed(1));
      this.ui.hudBoostArc.classList.toggle('ready', this.boostCharge >= 35 || this.boostTimer > 0);
    }
    if (this.ui.hudStatusBadge) {
      if (this.drifting && this.driftScore > 40) {
        this.ui.hudStatusBadge.textContent = `DRIFT +${this.driftScore}`;
        this.ui.hudStatusBadge.className = 'status-badge drift';
      } else if (this.slipstream > 0.25) {
        this.ui.hudStatusBadge.textContent = 'SLIPSTREAM';
        this.ui.hudStatusBadge.className = 'status-badge';
      } else {
        this.ui.hudStatusBadge.className = 'status-badge hidden';
      }
    }
  }

  // ==================== RENDERING ====================
  render() {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const biome = this.stage.biome;

    ctx.save();

    // Camera shake
    if (this.shakeTime > 0) {
      const m = this.shakeMag * clamp(this.shakeTime * 3.5, 0, 1);
      ctx.translate((Math.random() - 0.5) * m * 2, (Math.random() - 0.5) * m * 2);
    }

    // Subtle dynamic curve roll around bottom center
    if (Math.abs(this.horizonRoll) > 0.001) {
      ctx.translate(W / 2, H * 0.85);
      ctx.rotate(this.horizonRoll);
      ctx.translate(-W / 2, -H * 0.85);
    }

    // 1. Sky, Sun, Clouds, Parallax Backdrop
    this.renderBackdrop(ctx, W, H, biome);

    // 2. Pseudo-3D Road & Fork Rendering
    this.renderRoad(ctx, W, H, biome);

    // 3. Speed Lines at high speed / boost
    const speedRatio = this.speed / BASE_MAX_SPEED;
    if ((speedRatio > 0.82 || this.boostTimer > 0) && this.mode !== 'title') {
      this.renderSpeedLines(ctx, W, H, clamp((speedRatio - 0.78) * 3.2 + (this.boostTimer > 0 ? 0.65 : 0), 0, 1));
    }

    // 3b. Slipstream wind-tunnel draft arcs (OutRun 2006 signature!)
    if (this.slipstream > 0.15 && this.mode === 'playing') {
      this.renderSlipstreamArcs(ctx, W, H, this.slipstream);
    }

    // 4. Particles (tire smoke, sand, sparks)
    this.renderParticles(ctx);

    // 5. Player Car (foreground center)
    this.renderPlayerCar(ctx, W, H);

    // 6. Victory Fireworks
    if (this.fireworks.length > 0) {
      this.renderFireworks(ctx);
    }

    // 7. Subtle warm vignette + stage flash
    if (this.stageFlash > 0) {
      ctx.fillStyle = `rgba(255, 246, 224, ${this.stageFlash * 0.55})`;
      ctx.fillRect(-30, -30, W + 60, H + 60);
    }

    ctx.restore();
  }

  renderBackdrop(ctx, W, H, biome) {
    const horizonY = H * 0.51;
    const sky = biome.sky;

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
    skyGrad.addColorStop(0, sky.top);
    skyGrad.addColorStop(0.56, sky.mid);
    skyGrad.addColorStop(1, sky.horizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-40, -40, W + 80, horizonY + 60);

    // Twinkling stars (alpine/neon stages)
    if (sky.stars > 0) {
      ctx.fillStyle = `rgba(255,250,235,${sky.stars * 0.85})`;
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 197 + 43) % 1000) / 1000 * W;
        const sy = ((i * 89 + 19) % 1000) / 1000 * horizonY * 0.72;
        const twinkle = 0.55 + 0.45 * Math.sin(this.globalTime * 2.4 + i * 1.7);
        ctx.globalAlpha = twinkle * sky.stars;
        ctx.fillRect(sx, sy, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
      }
      ctx.globalAlpha = 1;
    }

    // Glowing retro sun (slightly off-center right to frame beautifully below HUD)
    const sunX = W * 0.64 + ((0.0 - this.skyOffset * 0.5) % 1) * W * 0.25;
    const sunY = horizonY * (sky.sunY || 0.78);
    const sunR = Math.min(W, H) * 0.118;

    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 2.7);
    glow.addColorStop(0, sky.sunGlow || 'rgba(255, 214, 102, 0.55)');
    glow.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Sun disc with classic subtle horizontal sunset bands
    const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
    sunGrad.addColorStop(0, '#fff7cf');
    sunGrad.addColorStop(0.5, sky.sunColor || '#ffd454');
    sunGrad.addColorStop(1, '#ff6842');
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    // Subtle lower horizon stripe cuts
    ctx.fillStyle = sky.horizon;
    for (let s = 0; s < 4; s++) {
      const bandY = sunY + sunR * (0.28 + s * 0.16);
      const bandH = 2 + s * 1.4;
      ctx.globalAlpha = 0.25 + s * 0.12;
      ctx.fillRect(sunX - sunR, bandY, sunR * 2, bandH);
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // Subtle lens-flare ghosts along sun -> screen center vector (OutRun 2006 HD feel)
    if (sky.stars < 0.2) {
      const fxDirX = W * 0.5 - sunX;
      const fxDirY = H * 0.55 - sunY;
      const flares = [
        { t: 0.35, r: 16, col: 'rgba(255, 240, 175, 0.22)' },
        { t: 0.68, r: 28, col: 'rgba(130, 226, 255, 0.16)' },
        { t: 1.05, r: 12, col: 'rgba(255, 210, 150, 0.18)' },
      ];
      for (const fl of flares) {
        ctx.fillStyle = fl.col;
        ctx.beginPath();
        ctx.arc(sunX + fxDirX * fl.t, sunY + fxDirY * fl.t, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp seam-free cumulus clouds (cool blue underside pass, then bright white sunlit top pass)
    const cloudBase = sky.cloudsColor || 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 6; i++) {
      const cx = ((((i * 0.22 - this.cloudOffset) % 1) + 1) % 1) * (W + 340) - 170;
      const cy = horizonY * (0.2 + (i % 3) * 0.16);
      const cw = 68 + (i % 4) * 24;
      const ch = 15 + (i % 3) * 6;
      const puffs = [
        { dx: -cw * 0.44, dy: 4, rx: cw * 0.46, ry: ch * 0.72 },
        { dx: cw * 0.42, dy: 4, rx: cw * 0.44, ry: ch * 0.7 },
        { dx: -cw * 0.08, dy: -ch * 0.5, rx: cw * 0.42, ry: ch * 0.92 },
        { dx: cw * 0.16, dy: -ch * 0.35, rx: cw * 0.32, ry: ch * 0.75 },
        { dx: 0, dy: 2, rx: cw * 0.85, ry: ch * 0.78 },
      ];
      // Soft cool underside shadow silhouette
      ctx.fillStyle = sky.stars > 0.3 ? 'rgba(90, 95, 130, 0.36)' : 'rgba(176, 218, 244, 0.72)';
      ctx.beginPath();
      for (const pf of puffs) {
        ctx.moveTo(cx + pf.dx + pf.rx, cy + pf.dy + 4);
        ctx.ellipse(cx + pf.dx, cy + pf.dy + 4, pf.rx, pf.ry, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      // Bright sunlit top silhouette (drawn as clean union fill — zero seam overlap!)
      ctx.fillStyle = cloudBase;
      ctx.beginPath();
      for (const pf of puffs) {
        ctx.moveTo(cx + pf.dx + pf.rx, cy + pf.dy);
        ctx.ellipse(cx + pf.dx, cy + pf.dy, pf.rx, pf.ry, 0, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Parallax terrain layers based on biome.parallax.style
    const p = biome.parallax;
    this.drawMountainLayer(ctx, W, horizonY - 2, p.farColor, this.skyOffset * 0.85, p.style, 0.145, 1.0, 1);
    this.drawMountainLayer(ctx, W, horizonY + 4, p.midColor, this.hillOffset * 0.65, p.style, 0.088, 1.5, 2);

    // Coastal hills on left only for beach/riviera, opening right side cleanly to sparkling turquoise ocean!
    if (p.waterColor) {
      const oceanTop = horizonY - 6;
      const oceanH = 34;
      const oceanGrad = ctx.createLinearGradient(0, oceanTop, 0, oceanTop + oceanH);
      oceanGrad.addColorStop(0, '#0eb8da');
      oceanGrad.addColorStop(0.55, p.waterColor);
      oceanGrad.addColorStop(1, '#08799e');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(-40, oceanTop, W + 80, oceanH);
      // Golden sun shimmer waves on ocean
      for (let i = 0; i < 7; i++) {
        const y = oceanTop + 3 + i * 3.8;
        const w = 150 - i * 14 + Math.sin(this.globalTime * 4.5 + i * 1.1) * 18;
        ctx.fillStyle = `rgba(255, 245, 190, ${0.72 - i * 0.08})`;
        ctx.fillRect(sunX - w / 2, y, w, 2.2);
      }
      // Sparkling whitecaps drifting gently
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      for (let i = 0; i < 14; i++) {
        const wx = ((((i * 0.095 - this.hillOffset * 0.28) % 1) + 1) % 1) * W;
        const wy = oceanTop + 5 + (i % 4) * 5.8;
        ctx.fillRect(wx, wy, 20 + (i % 3) * 12, 1.6);
      }
      // Draw lush headland silhouette only across the left side of horizon
      ctx.save();
      ctx.beginPath();
      ctx.rect(-40, 0, W * 0.56, H);
      ctx.clip();
      this.drawMountainLayer(ctx, W, horizonY + 12, p.nearColor, this.hillOffset * 1.15, p.style, 0.056, 2.2, 3);
      ctx.restore();
    } else {
      this.drawMountainLayer(ctx, W, horizonY + 14, p.nearColor, this.hillOffset * 1.15, p.style, 0.052, 2.2, 3);
    }
  }

  drawMountainLayer(ctx, W, baseY, color, scroll, style, ampFactor, freq, seed) {
    const H = this.height;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-40, baseY + 60);

    const steps = 44;
    for (let i = -2; i <= steps + 2; i++) {
      const t = i / steps;
      const x = t * W;
      const phase = (t * freq + scroll) * Math.PI * 2 + seed * 1.9;
      let h = 0;
      if (style === 'mesa') {
        const raw = Math.sin(phase) * 0.6 + Math.sin(phase * 2.3 + seed) * 0.4;
        h = clamp(raw * 1.5, -0.3, 0.85) * H * ampFactor;
      } else if (style === 'city' && seed >= 2) {
        const bucket = Math.floor((t * 28 + scroll * 6) % 100);
        const bh = Math.abs(Math.sin(bucket * 12.9898 + seed * 78.233)) % 1;
        h = (0.25 + bh * 0.95) * H * ampFactor;
      } else if (style === 'mountain') {
        h = (Math.abs(Math.sin(phase * 1.15)) * 0.78 + Math.abs(Math.cos(phase * 2.4 + seed)) * 0.32) * H * ampFactor;
      } else {
        h = (Math.sin(phase) * 0.48 + Math.sin(phase * 2.1 + seed) * 0.28 + 0.55) * H * ampFactor * 0.85;
      }
      ctx.lineTo(x, baseY - Math.max(0, h));
    }
    ctx.lineTo(W + 40, baseY + 60);
    ctx.closePath();
    ctx.fill();

    // Subtle city lights on sunset strip skyline
    if (style === 'city' && seed === 2) {
      ctx.fillStyle = 'rgba(255, 224, 130, 0.58)';
      const count = 26;
      for (let i = 0; i < count; i++) {
        const tx = ((((i / count) - scroll * 0.35) % 1) + 1) % 1;
        const wx = tx * W;
        const wy = baseY - 10 - (i % 4) * 7;
        ctx.fillRect(wx, wy, 3, 3);
        ctx.fillRect(wx + 6, wy + 4, 3, 2.5);
      }
    }
  }

  project(p, cameraX, cameraY, cameraZ, width, height, roadWidth) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    const zSafe = Math.max(1, p.camera.z);
    p.screen.scale = this.cameraDepth / zSafe;
    p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
    p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
    p.screen.w = Math.round((p.screen.scale * roadWidth * width) / 2);
  }

  renderRoad(ctx, W, H, biome) {
    const segs = this.stage.segments;
    const baseSegment = this.findSegment(this.position);
    const basePercent = (this.position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerSegment = this.findSegment(this.position + this.playerZ);
    const playerPercent = ((this.position + this.playerZ) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);

    // Fill lower canvas background with biome grass so there are never empty gaps
    ctx.fillStyle = biome.colors.dark.grass;
    ctx.fillRect(-40, H * 0.5, W + 80, H * 0.6);

    let maxy = H;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);

    const drawCount = Math.min(DRAW_DISTANCE, segs.length - baseSegment.index - 1);
    const drawList = [];

    for (let n = 0; n < drawCount; n++) {
      const seg = segs[baseSegment.index + n];
      const cameraZ = this.position;

      this.project(
        seg.p1,
        this.playerX * ROAD_WIDTH - x,
        playerY + CAMERA_HEIGHT,
        cameraZ,
        W,
        H,
        ROAD_WIDTH
      );
      this.project(
        seg.p2,
        this.playerX * ROAD_WIDTH - x - dx,
        playerY + CAMERA_HEIGHT,
        cameraZ,
        W,
        H,
        ROAD_WIDTH
      );

      x += dx;
      dx += seg.curve;

      seg.clip = maxy;
      if (
        seg.p1.camera.z <= this.cameraDepth ||
        seg.p2.screen.y >= seg.p1.screen.y ||
        seg.p2.screen.y >= maxy
      ) {
        continue;
      }

      const fogFactor = Math.exp(-Math.pow((n / DRAW_DISTANCE) * (biome.fogDensity * 0.56), 2));
      this.drawRoadSegment(ctx, W, seg, fogFactor, biome);
      drawList.push(seg);
      maxy = Math.round(seg.p2.screen.y);
    }

    // Back-to-front pass for sprites, gantries, and traffic cars
    for (let i = drawList.length - 1; i >= 0; i--) {
      const seg = drawList[i];
      const spriteScale = seg.p1.screen.scale;

      // Roadside sprites (tracks.js already places fork sprites outside the split branches)
      for (const sp of seg.sprites) {
        const entry = this.sprites.get(sp.source);
        if (!entry) continue;
        const sx = seg.p1.screen.x + spriteScale * sp.offset * ROAD_WIDTH * (W / 2);
        const sy = seg.p1.screen.y;
        const scale = spriteScale * (W / 2) * (sp.scale || 1) * 3.15;
        this.drawClippedSprite(ctx, entry, sx, sy, scale, seg.clip);
      }

      // Fork signpost
      if (seg.isForkSign && !this.stage.isFinalStage) {
        const leftBiome = BIOMES[biome.nextLeft];
        const rightBiome = BIOMES[biome.nextRight];
        const scale = spriteScale * (W / 2) * 3.1;
        ctx.save();
        ctx.beginPath();
        ctx.rect(-40, -40, W + 80, seg.clip + 40);
        ctx.clip();
        this.sprites.drawSignpost(ctx, seg.p1.screen.x, seg.p1.screen.y, scale, leftBiome.shortName, rightBiome.shortName);
        ctx.restore();
      }

      // Gantries (start / checkpoint / finish)
      if (seg.isStart || seg.isCheckpoint || seg.isFinish) {
        const scale = spriteScale * (W / 2) * 3.85;
        const type = seg.isFinish ? 'finish' : seg.isCheckpoint ? 'checkpoint' : 'start';
        const label = seg.isFinish ? 'FINISH' : seg.isCheckpoint ? 'CHECKPOINT' : 'START';
        const sub = seg.isStart ? biome.shortName : seg.isCheckpoint ? 'EXTEND TIME' : 'STARLIGHT PIER';
        ctx.save();
        ctx.beginPath();
        ctx.rect(-40, -40, W + 80, seg.clip + 40);
        ctx.clip();
        this.sprites.drawGantry(ctx, seg.p1.screen.x, seg.p1.screen.y, scale, type, label, sub);
        ctx.restore();
      }

      // Traffic cars on this segment (sorted back-to-front so nearer cars cleanly overlap)
      const sortedCars = seg.cars.length > 1 ? [...seg.cars].sort((a, b) => b.z - a.z) : seg.cars;
      for (const car of sortedCars) {
        const entry = this.sprites.get(car.sprite);
        if (!entry) continue;
        const pct = (car.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
        const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
        const cx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + scale * car.offset * ROAD_WIDTH * (W / 2);
        const cy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
        const drawScale = scale * (W / 2) * 2.95;
        this.drawClippedSprite(ctx, entry, cx, cy, drawScale, seg.clip);
      }
    }
  }

  drawClippedSprite(ctx, entry, cx, cy, scale, clipY) {
    const dw = entry.w * scale;
    const dh = entry.h * scale;
    if (dw < 2 || dh < 2 || dw > 2400) return;

    // Support both pixel anchorY (from sprites.js) and normalized 0..1 anchorY
    const anchorRatio =
      typeof entry.anchorY === 'number'
        ? entry.anchorY > 2
          ? entry.anchorY / entry.h
          : entry.anchorY
        : 1;
    const topY = cy - dh * anchorRatio;
    if (topY >= clipY) return;

    const clipH = clipY - topY;
    const drawH = Math.min(dh, clipH);
    const ratio = drawH / dh;
    const srcH = entry.canvas.height * ratio;

    ctx.drawImage(
      entry.canvas,
      0,
      0,
      entry.canvas.width,
      srcH,
      cx - dw / 2,
      topY,
      dw,
      drawH
    );
  }

  drawRoadSegment(ctx, W, seg, fogFactor, biome) {
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const c = seg.color;
    // Exact integer vertical bounds avoid both cracks AND overwriting the nearer segment's asphalt
    const y1 = Math.round(p1.y);
    const y2 = Math.round(p2.y);
    const h = y1 - y2;
    if (h <= 0) return;

    const isCoastal = biome.id === 'beach' || biome.id === 'riviera';
    const isAlt = c.road === biome.colors.dark.road;

    // 1. Paint ground strictly OUTSIDE the road shoulders so zero green lines ever bleed across asphalt!
    const outerLeft1 = seg.isFork && seg.forkSplit > 0.04 ? p1.x - seg.forkSplit * p1.w * 1.1 - p1.w * 1.2 : p1.x - p1.w * 1.38;
    const outerLeft2 = seg.isFork && seg.forkSplit > 0.04 ? p2.x - seg.forkSplit * p2.w * 1.1 - p2.w * 1.2 : p2.x - p2.w * 1.38;
    const outerRight1 = seg.isFork && seg.forkSplit > 0.04 ? p1.x + seg.forkSplit * p1.w * 1.1 + p1.w * 1.2 : p1.x + p1.w * 1.38;
    const outerRight2 = seg.isFork && seg.forkSplit > 0.04 ? p2.x + seg.forkSplit * p2.w * 1.1 + p2.w * 1.2 : p2.x + p2.w * 1.38;

    // Left terrain (lush tropical verge / canyon floor / alpine meadow)
    ctx.fillStyle = c.grass;
    ctx.beginPath();
    ctx.moveTo(-60, y1);
    ctx.lineTo(-60, y2);
    ctx.lineTo(outerLeft2 + 2, y2);
    ctx.lineTo(outerLeft1 + 2, y1);
    ctx.closePath();
    ctx.fill();

    // Right terrain: on beach/riviera, golden sandy beach fading into sparkling turquoise ocean!
    if (isCoastal) {
      const sandEnd1 = outerRight1 + p1.w * 1.75;
      const sandEnd2 = outerRight2 + p2.w * 1.75;
      // Golden sand band
      ctx.fillStyle = isAlt ? '#eac374' : '#f7d894';
      ctx.beginPath();
      ctx.moveTo(outerRight1 - 2, y1);
      ctx.lineTo(outerRight2 - 2, y2);
      ctx.lineTo(sandEnd2 + 2, y2);
      ctx.lineTo(sandEnd1 + 2, y1);
      ctx.closePath();
      ctx.fill();

      // White foaming shoreline surf strip
      const foamW1 = p1.w * 0.24;
      const foamW2 = p2.w * 0.24;
      ctx.fillStyle = isAlt ? '#9cebf7' : '#e8fbff';
      ctx.beginPath();
      ctx.moveTo(sandEnd1 - 2, y1);
      ctx.lineTo(sandEnd2 - 2, y2);
      ctx.lineTo(sandEnd2 + foamW2, y2);
      ctx.lineTo(sandEnd1 + foamW1, y1);
      ctx.closePath();
      ctx.fill();

      // Sparkling turquoise ocean stretching to the right horizon
      ctx.fillStyle = isAlt ? '#0893bd' : '#0db8da';
      ctx.beginPath();
      ctx.moveTo(sandEnd1 + foamW1 - 2, y1);
      ctx.lineTo(sandEnd2 + foamW2 - 2, y2);
      ctx.lineTo(W + 60, y2);
      ctx.lineTo(W + 60, y1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = c.grass;
      ctx.beginPath();
      ctx.moveTo(outerRight1 - 2, y1);
      ctx.lineTo(outerRight2 - 2, y2);
      ctx.lineTo(W + 60, y2);
      ctx.lineTo(W + 60, y1);
      ctx.closePath();
      ctx.fill();
    }

    const drawRibbon = (x1, w1, x2, w2) => {
      // Shoulder (sand/dirt outer apron)
      const s1 = w1 * 1.38;
      const s2 = w2 * 1.38;
      if (c.shoulder) {
        this.drawTrap(ctx, x1, y1, s1, x2, y2, s2, c.shoulder);
      }
      // Rumble curbs
      const r1 = w1 * 1.14;
      const r2 = w2 * 1.14;
      this.drawTrap(ctx, x1, y1, r1, x2, y2, r2, c.rumble);
      // Road surface (0.6px vertical overlap seals Canvas2D AA cracks so background never shines through)
      this.drawTrap(ctx, x1, y1 + 0.6, w1 + 0.5, x2, y2 - 0.6, w2 + 0.5, c.road);

      // Subtle glossy center highlight on asphalt for HD Coast 2 Coast road texture
      const sheenCol = isAlt ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.055)';
      this.drawTrap(ctx, x1, y1, w1 * 0.42, x2, y2, w2 * 0.42, sheenCol);

      // Crisp 4-lane dashed markings (left, center, right)
      if (c.lane) {
        const laneW1 = w1 * 0.018;
        const laneW2 = w2 * 0.018;
        const laneFracs = LANES === 4 ? [-0.5, 0, 0.5] : [-0.34, 0.34];
        for (const f of laneFracs) {
          this.drawTrap(ctx, x1 + w1 * f, y1, laneW1, x2 + w2 * f, y2, laneW2, c.lane);
        }
      }
      // Start/finish/checkpoint painted road strip
      if (seg.isStart || seg.isFinish || seg.isCheckpoint) {
        const stripCol = seg.isFinish ? '#ffffff' : seg.isCheckpoint ? '#ffd454' : '#fff6e6';
        this.drawTrap(ctx, x1, y1, w1, x2, y2, w2, stripCol);
      }
    };

    if (seg.isFork && seg.forkSplit > 0.04) {
      const split1 = seg.forkSplit * p1.w * 1.1;
      const split2 = seg.forkSplit * p2.w * 1.1;
      // Fill median island between the two diverging branches
      ctx.fillStyle = isCoastal ? (isAlt ? '#eac374' : '#f7d894') : c.grass;
      ctx.beginPath();
      ctx.moveTo(p1.x - split1, y1);
      ctx.lineTo(p2.x - split2, y2);
      ctx.lineTo(p2.x + split2, y2);
      ctx.lineTo(p1.x + split1, y1);
      ctx.closePath();
      ctx.fill();

      // Painted chevron gore wedge right at the split nose
      if (seg.forkSplit > 0.16 && seg.forkSplit < 0.72) {
        const wedgeCol = isAlt ? '#f23d32' : '#fffaf0';
        this.drawTrap(ctx, p1.x, y1, split1 * 0.28, p2.x, y2, split2 * 0.28, wedgeCol);
      }
      drawRibbon(p1.x - split1, p1.w * 0.86, p2.x - split2, p2.w * 0.86);
      drawRibbon(p1.x + split1, p1.w * 0.86, p2.x + split2, p2.w * 0.86);
    } else {
      drawRibbon(p1.x, p1.w, p2.x, p2.w);
    }

    // Persistent twin rubber skid marks painted onto asphalt from powerslides!
    if (seg.skidMarks && seg.skidMarks.length > 0) {
      const skidW1 = Math.max(2, p1.w * 0.042);
      const skidW2 = Math.max(1.5, p2.w * 0.042);
      for (const sm of seg.skidMarks) {
        const lx1 = p1.x + (sm.leftX - 0) * p1.w * 0.92;
        const lx2 = p2.x + (sm.leftX - 0) * p2.w * 0.92;
        const rx1 = p1.x + (sm.rightX - 0) * p1.w * 0.92;
        const rx2 = p2.x + (sm.rightX - 0) * p2.w * 0.92;
        const col = `rgba(22, 22, 28, ${sm.alpha})`;
        this.drawTrap(ctx, lx1, y1, skidW1, lx2, y2, skidW2, col);
        this.drawTrap(ctx, rx1, y1, skidW1, rx2, y2, skidW2, col);
      }
    }

    // Distance atmospheric fog blend
    if (fogFactor < 0.985) {
      ctx.fillStyle = biome.fogColor || 'rgba(255, 224, 196, 1)';
      ctx.globalAlpha = clamp(1 - fogFactor, 0, 0.78);
      ctx.fillRect(-60, y2, W + 120, h);
      ctx.globalAlpha = 1;
    }
  }

  drawTrap(ctx, x1, y1, w1, x2, y2, w2, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1);
    ctx.lineTo(x2 - w2, y2);
    ctx.lineTo(x2 + w2, y2);
    ctx.lineTo(x1 + w1, y1);
    ctx.closePath();
    ctx.fill();
  }

  renderSlipstreamArcs(ctx, W, H, strength) {
    ctx.save();
    const cx = W * 0.5;
    const baseY = H * 0.88;
    const apexY = H * 0.58;
    ctx.strokeStyle = `rgba(210, 248, 255, ${0.42 * strength})`;
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const t = ((this.globalTime * 4.5 + i * 0.25) % 1);
      const y = lerp(apexY, baseY, t);
      const span = lerp(24, 155, t);
      ctx.globalAlpha = (1 - t) * strength * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - span, y);
      ctx.quadraticCurveTo(cx, y - 22 * (1 - t * 0.4), cx + span, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderPlayerCar(ctx, W, H) {
    const seg = this.findSegment(this.position + this.playerZ);
    const nextSeg = this.findSegment(this.position + this.playerZ + SEGMENT_LENGTH * 3);
    const slope = clamp((nextSeg.p1.world.y - seg.p1.world.y) / 140, -1, 1);

    const bounce =
      (this.speed > 500 ? Math.sin(this.globalTime * (14 + (this.speed / BASE_MAX_SPEED) * 18)) : 0) *
      (this.offroad ? 4.2 : 1.4);

    const cx = W * 0.5;
    const cy = H * 0.91 + bounce;
    const scale = clamp(W / 1080, 0.72, 1.32);

    this.sprites.drawPlayerCar(ctx, cx, cy, scale, {
      steer: this.steerVisual,
      pitch: slope,
      braking: this.keys.down && this.speed > 400,
      boosting: this.boostTimer > 0,
      drifting: this.drifting,
      driftDir: this.driftDir,
      wheelPhase: this.wheelPhase,
      damageFlash: this.damageFlash,
      offroad: this.offroad,
      speedRatio: clamp(this.speed / BASE_MAX_SPEED, 0, 1.32),
      slipstream: this.slipstream,
      time: this.globalTime,
    });
  }

  renderSpeedLines(ctx, W, H, intensity) {
    ctx.save();
    const cx = W * 0.5;
    const cy = H * 0.5;
    const count = 18;
    ctx.strokeStyle = this.boostTimer > 0 ? `rgba(255, 226, 130, ${0.42 * intensity})` : `rgba(255, 246, 230, ${0.26 * intensity})`;
    ctx.lineWidth = this.boostTimer > 0 ? 2.6 : 1.8;

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.sin(this.globalTime * 11 + i) * 0.08;
      const rInner = Math.min(W, H) * (0.34 + ((this.globalTime * 7 + i * 0.37) % 0.18));
      const rOuter = Math.max(W, H) * 0.72;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
      ctx.lineTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderParticles(ctx) {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = 1 - t;
      if (p.type === 'spark') {
        ctx.fillStyle = `rgba(255, 214, 92, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'sand') {
        ctx.fillStyle = mixHex('#f0cfa0', '#d9a468', t);
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = `rgba(244, 240, 234, ${alpha * 0.52})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  renderFireworks(ctx) {
    for (const f of this.fireworks) {
      const alpha = 1 - f.life / f.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new OutrunGame();
});
