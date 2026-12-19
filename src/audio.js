// Pure Web Audio API soundtrack, FM synth engine & arcade SFX module.
// Zero external audio files. Safe when AudioContext is unavailable or locked.

export const RADIO_STATIONS = [
  { id: 'touge', name: 'TOUGE OVERDRIVE', shortName: 'EUROBEAT', bpm: 156, genre: 'Super Eurobeat' },
  { id: 'midnight', name: 'MIDNIGHT DRIFT', shortName: 'NIGHT', bpm: 160, genre: 'Initial Eurobeat' },
  { id: 'deja', name: 'COASTAL EURO', shortName: 'COAST', bpm: 150, genre: 'Hyper Eurobeat' },
  { id: 'off', name: 'RADIO OFF', shortName: 'OFF', bpm: 0, genre: 'Engine Only' },
];

const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// Distinct 8-bar (128 sixteenth-note step) Initial D Super Eurobeat tracks per station.
// drumHat values: 0 = rest, 1 = tight closed hat, 2 = sizzling offbeat open hat.
// lead entries: [step, midi, durationInSixteenths] played on detuned Euro-brass lead.
const TRACKS = {
  touge: {
    bpm: 156,
    totalSteps: 128,
    // D minor anthemic Initial D progression: Dm - Bb - C - A7 | Gm - Dm - Bb - A7
    chords: [
      [50, 53, 57, 62], // Dm
      [46, 50, 53, 58], // Bb
      [48, 52, 55, 60], // C
      [45, 49, 52, 55], // A7
      [43, 46, 50, 55], // Gm
      [50, 53, 57, 62], // Dm
      [46, 50, 53, 58], // Bb
      [45, 49, 52, 55], // A7
    ],
    bassRoots: [38, 34, 36, 33, 31, 38, 34, 33], // D2 Bb1 C2 A1 | G1 D2 Bb1 A1
    bassPattern: [0, 12, 0, 12, 0, 12, 7, 12, 0, 12, 0, 12, 10, 12, 7, 12],
    arpOffsets: [0, 2, 1, 3, 2, 3, 1, 2],
    stabPattern: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1],
    lead: [
      // Bar 1 (Dm) - explosive Euro-brass hook
      [0, 74, 2], [2, 74, 1], [3, 77, 1], [4, 81, 2], [6, 79, 2], [8, 77, 2], [10, 76, 2], [12, 74, 4],
      // Bar 2 (Bb)
      [16, 70, 2], [18, 74, 2], [20, 77, 2], [22, 82, 2], [24, 81, 2], [26, 77, 2], [28, 74, 4],
      // Bar 3 (C)
      [32, 72, 2], [34, 76, 2], [36, 79, 2], [38, 84, 2], [40, 82, 2], [42, 79, 2], [44, 76, 2], [46, 79, 2],
      // Bar 4 (A7) - tension turnaround
      [48, 81, 3], [51, 79, 1], [52, 76, 2], [54, 73, 2], [56, 76, 2], [58, 79, 2], [60, 81, 4],
      // Bar 5 (Gm) - soaring chorus climb
      [64, 79, 2], [66, 82, 2], [68, 86, 3], [72, 84, 2], [74, 82, 2], [76, 79, 2], [78, 74, 2],
      // Bar 6 (Dm)
      [80, 77, 2], [82, 81, 2], [84, 86, 2], [86, 84, 2], [88, 81, 2], [90, 79, 2], [92, 77, 2], [94, 74, 2],
      // Bar 7 (Bb)
      [96, 82, 2], [98, 81, 2], [100, 79, 2], [102, 77, 2], [104, 74, 2], [106, 77, 2], [108, 82, 4],
      // Bar 8 (A7) - dramatic brass stab finale into loop
      [112, 81, 2], [114, 81, 1], [115, 79, 1], [116, 76, 2], [118, 73, 2], [120, 76, 2], [122, 81, 2], [124, 85, 4],
    ],
  },

  midnight: {
    bpm: 160,
    totalSteps: 128,
    // F minor relentless midnight touge riff: Fm - Db - Eb - C7 | Bbm - Fm - Db - C7
    chords: [
      [53, 56, 60, 65], // Fm
      [49, 53, 56, 61], // Db
      [51, 55, 58, 63], // Eb
      [48, 52, 55, 58], // C7
      [46, 49, 53, 58], // Bbm
      [53, 56, 60, 65], // Fm
      [49, 53, 56, 61], // Db
      [48, 52, 55, 58], // C7
    ],
    bassRoots: [41, 37, 39, 36, 34, 41, 37, 36], // F2 Db2 Eb2 C2 | Bb1 F2 Db2 C2
    bassPattern: [0, 12, 12, 0, 0, 12, 12, 0, 0, 12, 12, 0, 7, 12, 10, 12],
    arpOffsets: [0, 3, 2, 1, 3, 2, 1, 0],
    stabPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 1],
    lead: [
      // Bar 1 (Fm) - staccato razor lead
      [0, 77, 1], [2, 80, 1], [3, 84, 2], [6, 82, 2], [8, 80, 2], [10, 79, 2], [12, 77, 2], [14, 72, 2],
      // Bar 2 (Db)
      [16, 73, 2], [18, 77, 2], [20, 80, 2], [22, 85, 2], [24, 84, 2], [26, 80, 2], [28, 77, 4],
      // Bar 3 (Eb)
      [32, 75, 2], [34, 79, 2], [36, 82, 2], [38, 87, 2], [40, 85, 2], [42, 82, 2], [44, 79, 2], [46, 75, 2],
      // Bar 4 (C7)
      [48, 84, 2], [50, 82, 2], [52, 79, 2], [54, 76, 2], [56, 79, 2], [58, 82, 2], [60, 84, 4],
      // Bar 5 (Bbm)
      [64, 82, 2], [66, 85, 2], [68, 89, 2], [70, 85, 2], [72, 82, 2], [74, 80, 2], [76, 77, 4],
      // Bar 6 (Fm)
      [80, 80, 2], [82, 84, 2], [84, 89, 2], [86, 87, 2], [88, 84, 2], [90, 80, 2], [92, 77, 4],
      // Bar 7 (Db)
      [96, 85, 2], [98, 84, 2], [100, 80, 2], [102, 77, 2], [104, 80, 2], [106, 85, 2], [108, 84, 2], [110, 82, 2],
      // Bar 8 (C7)
      [112, 79, 2], [114, 76, 2], [116, 79, 2], [118, 84, 2], [120, 82, 2], [122, 80, 2], [124, 79, 4],
    ],
  },

  deja: {
    bpm: 150,
    totalSteps: 128,
    // E minor sunlit coastal eurobeat: Em - C - D - Bm | Am - Em - C - B7
    chords: [
      [52, 55, 59, 64], // Em
      [48, 52, 55, 60], // C
      [50, 54, 57, 62], // D
      [47, 50, 54, 59], // Bm
      [45, 48, 52, 57], // Am
      [52, 55, 59, 64], // Em
      [48, 52, 55, 60], // C
      [47, 51, 54, 57], // B7
    ],
    bassRoots: [40, 36, 38, 35, 33, 40, 36, 35], // E2 C2 D2 B1 | A1 E2 C2 B1
    bassPattern: [0, 12, -1, 12, 0, 12, 7, 12, 0, 12, -1, 12, 10, 12, 7, 12],
    arpOffsets: [0, 1, 2, 3, 2, 1, 3, 2],
    stabPattern: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1],
    lead: [
      // Bar 1 (Em) - bright anthem riff
      [0, 76, 2], [2, 76, 1], [3, 79, 1], [4, 83, 3], [8, 81, 2], [10, 79, 2], [12, 76, 4],
      // Bar 2 (C)
      [16, 72, 2], [18, 76, 2], [20, 79, 2], [22, 84, 2], [24, 83, 2], [26, 79, 2], [28, 76, 4],
      // Bar 3 (D)
      [32, 74, 2], [34, 78, 2], [36, 81, 2], [38, 86, 2], [40, 83, 2], [42, 81, 2], [44, 78, 4],
      // Bar 4 (Bm)
      [48, 79, 2], [50, 78, 2], [52, 74, 2], [54, 71, 2], [56, 74, 2], [58, 78, 2], [60, 79, 4],
      // Bar 5 (Am)
      [64, 81, 2], [66, 84, 2], [68, 88, 3], [72, 84, 2], [74, 81, 2], [76, 79, 2], [78, 76, 2],
      // Bar 6 (Em)
      [80, 79, 2], [82, 83, 2], [84, 88, 2], [86, 86, 2], [88, 83, 2], [90, 79, 2], [92, 76, 4],
      // Bar 7 (C)
      [96, 84, 2], [98, 83, 2], [100, 79, 2], [102, 76, 2], [104, 79, 2], [106, 84, 2], [108, 83, 4],
      // Bar 8 (B7)
      [112, 83, 2], [114, 81, 2], [116, 78, 2], [118, 75, 2], [120, 78, 2], [122, 81, 2], [124, 83, 4],
    ],
  },
};

export class SoundEngine {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._musicGain = null;
    this._sfxGain = null;
    this._engineGain = null;
    this._engineFilter = null;
    this._engineOsc1 = null;
    this._engineOsc2 = null;
    this._noiseBuffer = null;
    this._screechGain = null;
    this._screechFilter = null;
    this._offroadGain = null;
    this._offroadFilter = null;
    this._windGain = null;
    this._windFilter = null;
    this._windSrc = null;

    this._muted = false;
    this._stationIndex = 0;
    this._musicPlaying = false;
    this._schedulerTimer = null;
    this._nextStepTime = 0;
    this._currentStep = 0;
    this._lastGear = 1;
    this._disposed = false;
    this._initialized = false;
  }

  _getAudioContextClass() {
    if (typeof window === 'undefined') return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  _ensureContext() {
    if (this._disposed) return null;
    if (this._ctx) return this._ctx;

    const AudioCtx = this._getAudioContextClass();
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      this._ctx = ctx;

      // Master bus with soft dynamics limiter
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.12;
      compressor.connect(ctx.destination);

      this._masterGain = ctx.createGain();
      this._masterGain.gain.value = this._muted ? 0 : 0.72;
      this._masterGain.connect(compressor);

      this._musicGain = ctx.createGain();
      this._musicGain.gain.value = 0.56;
      this._musicGain.connect(this._masterGain);

      this._sfxGain = ctx.createGain();
      this._sfxGain.gain.value = 0.75;
      this._sfxGain.connect(this._masterGain);

      this._noiseBuffer = this._createNoiseBuffer(ctx, 2.0);
      this._setupEngineNodes(ctx);
      this._initialized = true;
      return ctx;
    } catch {
      return null;
    }
  }

  _createNoiseBuffer(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _setupEngineNodes(ctx) {
    // Dual detuned sawtooth/triangle Ferrari V12-inspired drone
    this._engineFilter = ctx.createBiquadFilter();
    this._engineFilter.type = 'lowpass';
    this._engineFilter.frequency.value = 320;
    this._engineFilter.Q.value = 2.6;

    this._engineGain = ctx.createGain();
    this._engineGain.gain.value = 0;

    this._engineOsc1 = ctx.createOscillator();
    this._engineOsc1.type = 'sawtooth';
    this._engineOsc1.frequency.value = 65;

    this._engineOsc2 = ctx.createOscillator();
    this._engineOsc2.type = 'triangle';
    this._engineOsc2.frequency.value = 130.6;

    const osc2Mix = ctx.createGain();
    osc2Mix.gain.value = 0.45;

    this._engineOsc1.connect(this._engineFilter);
    this._engineOsc2.connect(osc2Mix);
    osc2Mix.connect(this._engineFilter);
    this._engineFilter.connect(this._engineGain);
    this._engineGain.connect(this._sfxGain);

    this._engineOsc1.start();
    this._engineOsc2.start();

    // Continuous tire screech noise loop
    const screechSrc = ctx.createBufferSource();
    screechSrc.buffer = this._noiseBuffer;
    screechSrc.loop = true;

    this._screechFilter = ctx.createBiquadFilter();
    this._screechFilter.type = 'bandpass';
    this._screechFilter.frequency.value = 1650;
    this._screechFilter.Q.value = 6.5;

    this._screechGain = ctx.createGain();
    this._screechGain.gain.value = 0;

    screechSrc.connect(this._screechFilter);
    this._screechFilter.connect(this._screechGain);
    this._screechGain.connect(this._sfxGain);
    screechSrc.start();

    // Continuous offroad gravel/sand rumble loop
    const offroadSrc = ctx.createBufferSource();
    offroadSrc.buffer = this._noiseBuffer;
    offroadSrc.loop = true;

    this._offroadFilter = ctx.createBiquadFilter();
    this._offroadFilter.type = 'lowpass';
    this._offroadFilter.frequency.value = 240;
    this._offroadFilter.Q.value = 1.4;

    this._offroadGain = ctx.createGain();
    this._offroadGain.gain.value = 0;

    offroadSrc.connect(this._offroadFilter);
    this._offroadFilter.connect(this._offroadGain);
    this._offroadGain.connect(this._sfxGain);
    offroadSrc.start();

    this._screechSrc = screechSrc;
    this._offroadSrc = offroadSrc;

    // Continuous filtered noise wind-rush / slipstream loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this._noiseBuffer;
    windSrc.loop = true;

    this._windFilter = ctx.createBiquadFilter();
    this._windFilter.type = 'bandpass';
    this._windFilter.frequency.value = 650;
    this._windFilter.Q.value = 1.1;

    this._windGain = ctx.createGain();
    this._windGain.gain.value = 0;

    windSrc.connect(this._windFilter);
    this._windFilter.connect(this._windGain);
    this._windGain.connect(this._sfxGain);
    windSrc.start();

    this._windSrc = windSrc;
  }

  unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this._musicPlaying && !this._schedulerTimer) {
      this._startScheduler();
    }
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    if (this._masterGain && this._ctx) {
      const now = this._ctx.currentTime;
      this._masterGain.gain.setTargetAtTime(this._muted ? 0 : 0.72, now, 0.03);
    }
  }

  isMuted() {
    return this._muted;
  }

  setStation(index) {
    const safeIdx = ((Math.floor(index) % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    this._stationIndex = safeIdx;
    this._currentStep = 0;
    if (this._ctx) {
      this._nextStepTime = this._ctx.currentTime + 0.05;
    }
    const station = this.getStation();
    if (station.id === 'off') {
      this._stopScheduler();
    } else if (this._musicPlaying && this._ctx) {
      this._stopScheduler();
      this._startScheduler();
    }
    return station;
  }

  getStation() {
    return RADIO_STATIONS[this._stationIndex];
  }

  getStationIndex() {
    return this._stationIndex;
  }

  nextStation() {
    return this.setStation((this._stationIndex + 1) % RADIO_STATIONS.length);
  }

  startMusic() {
    this._musicPlaying = true;
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.getStation().id !== 'off') {
      this._stopScheduler();
      this._startScheduler();
    }
  }

  stopMusic() {
    this._musicPlaying = false;
    this._stopScheduler();
  }

  _startScheduler() {
    if (this._schedulerTimer || !this._ctx) return;
    this._nextStepTime = this._ctx.currentTime + 0.06;
    const lookaheadSec = 0.12;
    const intervalMs = 25;

    this._schedulerTimer = setInterval(() => {
      if (!this._ctx || !this._musicPlaying || this._disposed) return;
      if (this._ctx.state !== 'running') return;

      const station = this.getStation();
      const track = TRACKS[station.id];
      if (!track) return;

      const stepDur = 60 / track.bpm / 4; // 16th note
      const totalSteps = track.totalSteps || 128;
      while (this._nextStepTime < this._ctx.currentTime + lookaheadSec) {
        this._scheduleStep(track, this._currentStep, this._nextStepTime, stepDur);
        this._nextStepTime += stepDur;
        this._currentStep = (this._currentStep + 1) % totalSteps;
      }
    }, intervalMs);
  }

  _stopScheduler() {
    if (this._schedulerTimer) {
      clearInterval(this._schedulerTimer);
      this._schedulerTimer = null;
    }
  }

  _scheduleStep(track, step, time, stepDur) {
    const bar = Math.floor(step / 16) % track.chords.length;
    const localStep = step % 16;
    const chord = track.chords[bar];
    const bassRoot = track.bassRoots[bar];

    // Driving Eurobeat drums (with snare fill on final beat of bar 8)
    if (track.drumKick[localStep]) this._playEuroKick(time);
    const isBar8Fill = bar === track.chords.length - 1 && localStep >= 12;
    if (track.drumSnare[localStep] || isBar8Fill) this._playClapSnare(time);
    const hatType = track.drumHat[localStep];
    if (hatType === 2) this._playOpenHat(time, true);
    else if (hatType === 1) this._playOpenHat(time, false);

    // Galloping 16th-note Eurobeat octave bass
    const bassOffset = track.bassPattern[localStep];
    if (bassOffset !== -1) {
      this._playEuroBass(midiToFreq(bassRoot + bassOffset), time, stepDur * 0.86);
    }

    // Punchy Eurobeat synth-brass chord stabs
    if (track.stabPattern && track.stabPattern[localStep]) {
      this._playEuroStab(chord, time, stepDur * 2.2);
    }

    // Crisp fast background arpeggio sparkle
    if (localStep % 2 === 0) {
      const arpIdx = track.arpOffsets[(localStep / 2) % track.arpOffsets.length];
      const note = chord[arpIdx] + 12;
      this._playArp(midiToFreq(note), time, stepDur * 1.15);
    }

    // Iconic Initial D detuned Euro-brass lead riff
    for (const [leadStep, midi, durSteps] of track.lead) {
      if (leadStep === step) {
        this._playEuroBrass(midi, time, stepDur * durSteps * 0.94);
      }
    }
  }

  _playEuroKick(time) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.075);

    g.gain.setValueAtTime(0.56, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.155);

    osc.connect(g);
    g.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + 0.165);

    // Tight high-frequency beater click for dance-floor punch
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1400, time);
    click.frequency.exponentialRampToValueAtTime(220, time + 0.014);
    cg.gain.setValueAtTime(0.18, time);
    cg.gain.exponentialRampToValueAtTime(0.001, time + 0.018);
    click.connect(cg);
    cg.connect(this._musicGain);
    click.start(time);
    click.stop(time + 0.02);
  }

  _playClapSnare(time) {
    const ctx = this._ctx;
    // Layered triple micro-flam clap burst
    const offsets = [0, 0.010, 0.020];
    offsets.forEach((off, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1600;
      filter.Q.value = 1.1;

      const g = ctx.createGain();
      const peak = idx === 2 ? 0.24 : 0.13;
      const tail = idx === 2 ? 0.13 : 0.025;
      g.gain.setValueAtTime(peak, time + off);
      g.gain.exponentialRampToValueAtTime(0.001, time + off + tail);

      src.connect(filter);
      filter.connect(g);
      g.connect(this._musicGain);
      src.start(time + off);
      src.stop(time + off + tail + 0.01);
    });

    // Snappy snare body tone
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, time);
    osc.frequency.exponentialRampToValueAtTime(108, time + 0.06);
    og.gain.setValueAtTime(0.22, time);
    og.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
    osc.connect(og);
    og.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + 0.085);
  }

  _playOpenHat(time, isOpen) {
    const ctx = this._ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = isOpen ? 6800 : 8200;

    const dur = isOpen ? 0.105 : 0.032;
    const g = ctx.createGain();
    g.gain.setValueAtTime(isOpen ? 0.095 : 0.045, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(hp);
    hp.connect(g);
    g.connect(this._musicGain);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  _playEuroBass(freq, time, dur) {
    const ctx = this._ctx;
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, time);

    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.setValueAtTime(freq * 0.5, time);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.24;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4200, freq * 8.0), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(190, freq * 2.1), time + dur);
    filter.Q.value = 2.8;

    g.gain.setValueAtTime(0.24, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    saw.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(g);
    g.connect(this._musicGain);
    saw.start(time);
    sub.start(time);
    saw.stop(time + dur + 0.02);
    sub.stop(time + dur + 0.02);
  }

  _playEuroStab(midiNotes, time, dur) {
    const ctx = this._ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3800, time);
    filter.frequency.exponentialRampToValueAtTime(1400, time + dur);
    filter.Q.value = 1.8;
    filter.connect(this._musicGain);

    for (const midi of midiNotes) {
      const f = midiToFreq(midi + 12);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.value = (midi % 2 === 0 ? -5 : 5);

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.055, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(g);
      g.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  _playArp(freq, time, dur) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.048, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(g);
    g.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playEuroBrass(midi, time, dur) {
    const ctx = this._ctx;
    const baseFreq = midiToFreq(midi);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.frequency.linearRampToValueAtTime(6400, time + 0.022);
    filter.frequency.exponentialRampToValueAtTime(3400, time + Math.max(0.05, dur));
    filter.Q.value = 1.9;

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(0.11, time + 0.008);
    out.gain.setValueAtTime(0.088, time + dur * 0.72);
    out.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.035);

    filter.connect(out);
    out.connect(this._musicGain);

    // Trio of detuned sawtooth oscillators (-9 / 0 / +9 cents) with snappy +16Hz brass pitch punch
    const detunes = [-9, 0, 9];
    for (const dtCents of detunes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = dtCents;
      osc.frequency.setValueAtTime(baseFreq + 16, time);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.018);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  _playGearBlip(now, isUpshift = true) {
    const ctx = this._ctx;
    if (!ctx || !this._sfxGain) return;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isUpshift ? 185 : 150, now);
    osc.frequency.exponentialRampToValueAtTime(isUpshift ? 115 : 240, now + 0.065);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this._sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);

    if (this._noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = isUpshift ? 950 : 1250;
      filter.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.065, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this._sfxGain);
      src.start(now);
      src.stop(now + 0.065);
    }
  }

  updateEngine(params = {}) {
    if (!this._ctx || !this._engineGain || this._ctx.state !== 'running') return;
    const {
      speedRatio = 0,
      rpm = 0,
      gear = 1,
      braking = false,
      drifting = false,
      offroad = false,
      boosting = false,
      slipstream = 0,
      active = false,
    } = params;

    const now = this._ctx.currentTime;
    if (!active) {
      this._engineGain.gain.setTargetAtTime(0, now, 0.08);
      this._screechGain.gain.setTargetAtTime(0, now, 0.06);
      this._offroadGain.gain.setTargetAtTime(0, now, 0.06);
      if (this._windGain) this._windGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const clampedRpm = Math.max(0, Math.min(1.25, rpm || speedRatio));
    const clampedSpeed = Math.max(0, Math.min(1.3, speedRatio));
    const clampedSlip = Math.max(0, Math.min(1, slipstream || 0));

    if (gear !== this._lastGear) {
      if (clampedSpeed > 0.12) {
        this._playGearBlip(now, gear > this._lastGear);
      }
      this._lastGear = gear;
    }

    const baseFreq = 52 + clampedRpm * 112 + (gear - 1) * 9 + (boosting ? 24 : 0);
    this._engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.035);
    this._engineOsc2.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.035);

    const cutoff = 260 + clampedRpm * 1250 + (boosting ? 650 : 0) - (braking ? 140 : 0);
    this._engineFilter.frequency.setTargetAtTime(Math.max(160, cutoff), now, 0.04);

    const engVol = 0.06 + clampedSpeed * 0.1 + (boosting ? 0.05 : 0);
    this._engineGain.gain.setTargetAtTime(engVol, now, 0.05);

    // Tire screech during drift or heavy braking at speed
    const screechAmt = drifting
      ? 0.13 + clampedSpeed * 0.06
      : braking && clampedSpeed > 0.45
        ? 0.07 * clampedSpeed
        : 0;
    this._screechGain.gain.setTargetAtTime(screechAmt, now, 0.04);
    this._screechFilter.frequency.setTargetAtTime(1400 + clampedSpeed * 650, now, 0.05);

    // Gravel / sand offroad rumble
    const offroadAmt = offroad && clampedSpeed > 0.08 ? 0.16 * Math.min(1, clampedSpeed * 1.2) : 0;
    this._offroadGain.gain.setTargetAtTime(offroadAmt, now, 0.05);
    this._offroadFilter.frequency.setTargetAtTime(180 + clampedSpeed * 220, now, 0.05);

    // Wind-rush & slipstream drafting surge
    if (this._windGain && this._windFilter) {
      const windBase = Math.max(0, clampedSpeed - 0.18) * 0.075;
      const slipSurge = clampedSlip * (0.14 + clampedSpeed * 0.09);
      const windVol = Math.min(0.32, windBase + slipSurge);
      const windFreq = 420 + clampedSpeed * 1100 + clampedSlip * 1450;
      const windQ = 0.9 + clampedSlip * 2.1;
      this._windGain.gain.setTargetAtTime(windVol, now, 0.05);
      this._windFilter.frequency.setTargetAtTime(windFreq, now, 0.05);
      this._windFilter.Q.setTargetAtTime(windQ, now, 0.06);
    }
  }

  playSfx(type) {
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const tone = (freqStart, freqEnd, dur, wave = 'square', vol = 0.2, offset = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freqStart, now + offset);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + offset + dur);
      }
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(g);
      g.connect(this._sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    const noise = (dur, filterType, freq, vol, offset = 0) => {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this._sfxGain);
      src.start(now + offset);
      src.stop(now + offset + dur + 0.02);
    };

    switch (type) {
      case 'countdown':
        tone(523.25, 523.25, 0.16, 'square', 0.16);
        break;
      case 'low_time':
        tone(1046.5, 1396.9, 0.075, 'square', 0.15, 0);
        tone(1567.98, 1567.98, 0.055, 'triangle', 0.12, 0.045);
        break;
      case 'slipstream':
        noise(0.28, 'bandpass', 1800, 0.16, 0);
        tone(587.33, 1174.66, 0.18, 'sine', 0.14, 0);
        tone(880, 1760, 0.22, 'triangle', 0.11, 0.045);
        break;
      case 'go':
        tone(783.99, 783.99, 0.12, 'sawtooth', 0.2, 0);
        tone(1046.5, 1046.5, 0.36, 'sawtooth', 0.24, 0.06);
        break;
      case 'checkpoint':
        tone(523.25, 523.25, 0.09, 'square', 0.16, 0);
        tone(659.25, 659.25, 0.09, 'square', 0.16, 0.07);
        tone(783.99, 783.99, 0.1, 'square', 0.18, 0.14);
        tone(1046.5, 1046.5, 0.28, 'triangle', 0.22, 0.22);
        break;
      case 'near_miss':
        tone(620, 1240, 0.12, 'sine', 0.18, 0);
        noise(0.11, 'bandpass', 2400, 0.11, 0);
        break;
      case 'bump':
        tone(140, 48, 0.14, 'sawtooth', 0.28, 0);
        noise(0.12, 'lowpass', 580, 0.24, 0);
        break;
      case 'crash':
        tone(180, 32, 0.42, 'sawtooth', 0.34, 0);
        noise(0.45, 'lowpass', 1200, 0.38, 0);
        noise(0.28, 'bandpass', 3200, 0.18, 0.04);
        break;
      case 'drift_boost':
        tone(330, 880, 0.28, 'sawtooth', 0.2, 0);
        tone(440, 1174, 0.32, 'triangle', 0.16, 0.04);
        noise(0.26, 'bandpass', 2600, 0.12, 0);
        break;
      case 'gear_shift':
        tone(220, 150, 0.05, 'triangle', 0.14, 0);
        noise(0.04, 'highpass', 1800, 0.06, 0);
        break;
      case 'finish': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        notes.forEach((f, i) => {
          tone(f, f, i === notes.length - 1 ? 0.65 : 0.13, 'sawtooth', 0.17, i * 0.09);
        });
        break;
      }
      case 'gameover': {
        const notes = [440, 415.3, 392, 349.23, 293.66];
        notes.forEach((f, i) => {
          tone(f, f * 0.96, i === notes.length - 1 ? 0.55 : 0.18, 'triangle', 0.2, i * 0.16);
        });
        break;
      }
      case 'fork':
        tone(587.33, 587.33, 0.1, 'triangle', 0.16, 0);
        tone(880, 880, 0.2, 'triangle', 0.18, 0.09);
        break;
      case 'ui_click':
        tone(960, 1280, 0.045, 'square', 0.1, 0);
        break;
      default:
        break;
    }
  }

  dispose() {
    this._disposed = true;
    this.stopMusic();
    try {
      if (this._engineOsc1) this._engineOsc1.stop();
      if (this._engineOsc2) this._engineOsc2.stop();
      if (this._screechSrc) this._screechSrc.stop();
      if (this._offroadSrc) this._offroadSrc.stop();
      if (this._windSrc) this._windSrc.stop();
      if (this._ctx) this._ctx.close().catch(() => {});
    } catch {
      // Ignore shutdown errors on already-stopped nodes.
    }
    this._ctx = null;
  }
}
