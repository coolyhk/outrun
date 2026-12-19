// Pure Web Audio API soundtrack, FM synth engine & arcade SFX module.
// Zero external audio files. Safe when AudioContext is unavailable or locked.

export const RADIO_STATIONS = [
  { id: 'breeze', name: 'MAGICAL BREEZE', shortName: 'BREEZE', bpm: 126, genre: 'Coastal Synth' },
  { id: 'sunset', name: 'SUNSET CRUISER', shortName: 'SUNSET', bpm: 112, genre: 'Dreamwave' },
  { id: 'turbo', name: 'TURBO HIGHWAY', shortName: 'TURBO', bpm: 138, genre: 'Arcade Rush' },
  { id: 'off', name: 'RADIO OFF', shortName: 'OFF', bpm: 0, genre: 'Engine Only' },
];

const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// Distinct 4-bar (64 sixteenth-note step) FM/synthwave patterns per station.
// Chords are MIDI arrays; bass is root MIDI per bar (with octave/syncopation pattern);
// lead entries are [step, midi, durationInSixteenths] for clear catchy melodies.
const TRACKS = {
  breeze: {
    bpm: 126,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [55, 59, 62, 67], // G6
      [52, 55, 59, 62], // Em7
      [57, 60, 64, 67], // Am7
    ],
    bassRoots: [41, 43, 40, 45], // F2, G2, E2, A2
    bassPattern: [0, 12, -1, 0, 7, 12, -1, 10, 0, 12, -1, 0, 7, 12, 10, 7],
    arpOffsets: [0, 1, 2, 3, 2, 1, 3, 2],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    drumHat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
    leadType: 'triangle',
    leadFmRatio: 2,
    leadFmDepth: 110,
    lead: [
      // Bar 1 (Fmaj7) - sunlit hook
      [0, 72, 2], [2, 74, 2], [4, 76, 3], [8, 79, 2], [10, 76, 2], [12, 74, 4],
      // Bar 2 (G)
      [16, 74, 2], [18, 76, 2], [20, 79, 3], [24, 83, 2], [26, 79, 2], [28, 76, 4],
      // Bar 3 (Em7)
      [32, 76, 2], [34, 79, 2], [36, 81, 3], [40, 79, 2], [42, 76, 2], [44, 74, 2], [46, 72, 2],
      // Bar 4 (Am7)
      [48, 72, 2], [50, 69, 2], [52, 72, 3], [56, 76, 3], [60, 74, 4],
    ],
  },

  sunset: {
    bpm: 112,
    chords: [
      [57, 61, 64, 68], // Amaj7
      [54, 57, 61, 64], // F#m7
      [50, 54, 57, 61], // Dmaj7
      [52, 56, 59, 64], // E6
    ],
    bassRoots: [45, 42, 38, 40], // A2, F#2, D2, E2
    bassPattern: [0, -1, 0, 12, -1, 0, 7, -1, 0, -1, 12, 0, -1, 7, 12, -1],
    arpOffsets: [0, 2, 1, 3, 2, 3, 1, 2],
    drumKick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    leadType: 'sine',
    leadFmRatio: 3,
    leadFmDepth: 75,
    lead: [
      // Dreamy golden-hour soaring melody
      [0, 73, 6], [6, 76, 2], [8, 80, 4], [12, 78, 4],
      [16, 76, 6], [22, 73, 2], [24, 69, 6], [30, 71, 2],
      [32, 73, 4], [36, 76, 4], [40, 81, 4], [44, 78, 4],
      [48, 76, 6], [54, 73, 2], [56, 71, 4], [60, 76, 4],
    ],
  },

  turbo: {
    bpm: 138,
    chords: [
      [52, 55, 59, 62], // Em7
      [48, 52, 55, 59], // Cmaj7
      [50, 54, 57, 62], // D
      [47, 50, 54, 59], // Bm7
    ],
    bassRoots: [40, 36, 38, 35], // E2, C2, D2, B1
    bassPattern: [0, 12, 0, 12, 0, 12, 7, 12, 0, 12, 0, 12, 10, 12, 7, 12],
    arpOffsets: [0, 1, 2, 3, 3, 2, 1, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    drumHat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    leadType: 'sawtooth',
    leadFmRatio: 2,
    leadFmDepth: 165,
    lead: [
      // Driving arcade rush riff
      [0, 76, 2], [2, 76, 1], [3, 79, 1], [4, 83, 2], [6, 79, 2], [8, 81, 2], [10, 79, 2], [12, 76, 4],
      [16, 72, 2], [18, 76, 2], [20, 79, 3], [24, 84, 3], [28, 83, 2], [30, 79, 2],
      [32, 78, 2], [34, 81, 2], [36, 86, 3], [40, 81, 2], [42, 78, 2], [44, 74, 4],
      [48, 79, 2], [50, 78, 2], [52, 74, 2], [54, 71, 2], [56, 76, 2], [58, 79, 2], [60, 83, 4],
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
      while (this._nextStepTime < this._ctx.currentTime + lookaheadSec) {
        this._scheduleStep(track, this._currentStep, this._nextStepTime, stepDur);
        this._nextStepTime += stepDur;
        this._currentStep = (this._currentStep + 1) % 64;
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
    const bar = Math.floor(step / 16);
    const localStep = step % 16;
    const chord = track.chords[bar];
    const bassRoot = track.bassRoots[bar];

    // Drums
    if (track.drumKick[localStep]) this._playKick(time);
    if (track.drumSnare[localStep]) this._playSnare(time);
    if (track.drumHat[localStep]) this._playHat(time, localStep % 4 === 2 ? 0.08 : 0.045);

    // Rolling octave synth bass
    const bassOffset = track.bassPattern[localStep];
    if (bassOffset !== -1) {
      this._playBass(midiToFreq(bassRoot + bassOffset), time, stepDur * 0.88);
    }

    // Lush chord stab / pad on bar downbeat (and mid-bar accent on breeze/turbo)
    if (localStep === 0) {
      this._playChordPad(chord, time, stepDur * 15.2, track.bpm < 120 ? 0.085 : 0.06);
    }

    // Sparkling coastal arpeggio
    if (localStep % 2 === 0) {
      const arpIdx = track.arpOffsets[(localStep / 2) % track.arpOffsets.length];
      const note = chord[arpIdx] + 12;
      this._playArp(midiToFreq(note), time, stepDur * 1.4);
    }

    // Upbeat FM lead melody
    for (const [leadStep, midi, durSteps] of track.lead) {
      if (leadStep === step) {
        this._playFmLead(
          midiToFreq(midi),
          time,
          stepDur * durSteps * 0.94,
          track.leadType,
          track.leadFmRatio,
          track.leadFmDepth
        );
      }
    }
  }

  _playKick(time) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    g.gain.setValueAtTime(0.46, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.19);

    osc.connect(g);
    g.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  _playSnare(time) {
    const ctx = this._ctx;
    // Gated 80s white noise burst
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.85;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, time);
    g.gain.setValueAtTime(0.22, time + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    src.connect(filter);
    filter.connect(g);
    g.connect(this._musicGain);
    src.start(time);
    src.stop(time + 0.15);

    // Body tone punch
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, time);
    osc.frequency.exponentialRampToValueAtTime(105, time + 0.07);
    og.gain.setValueAtTime(0.18, time);
    og.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    osc.connect(og);
    og.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + 0.09);
  }

  _playHat(time, volume) {
    const ctx = this._ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;

    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    src.connect(hp);
    hp.connect(g);
    g.connect(this._musicGain);
    src.start(time);
    src.stop(time + 0.05);
  }

  _playBass(freq, time, dur) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 6.5, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.8), time + dur);
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.24, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playChordPad(midiNotes, time, dur, gainPerVoice) {
    const ctx = this._ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, time);
    filter.frequency.exponentialRampToValueAtTime(950, time + dur);
    filter.connect(this._musicGain);

    for (const midi of midiNotes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midi), time);
      osc.detune.value = (Math.random() - 0.5) * 10;

      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(gainPerVoice, time + 0.04);
      g.gain.setValueAtTime(gainPerVoice * 0.72, time + dur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc.connect(g);
      g.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    }
  }

  _playArp(freq, time, dur) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.075, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(g);
    g.connect(this._musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playFmLead(freq, time, dur, carrierType, fmRatio, fmDepth) {
    const ctx = this._ctx;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const out = ctx.createGain();

    carrier.type = carrierType;
    carrier.frequency.setValueAtTime(freq, time);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * fmRatio, time);

    modGain.gain.setValueAtTime(fmDepth * 1.4, time);
    modGain.gain.exponentialRampToValueAtTime(Math.max(12, fmDepth * 0.25), time + dur * 0.55);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.Q.value = 1.4;

    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(carrierType === 'sawtooth' ? 0.14 : 0.19, time + 0.015);
    out.gain.setValueAtTime(carrierType === 'sawtooth' ? 0.1 : 0.14, time + dur * 0.72);
    out.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.04);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filter);
    filter.connect(out);
    out.connect(this._musicGain);

    mod.start(time);
    carrier.start(time);
    mod.stop(time + dur + 0.06);
    carrier.stop(time + dur + 0.06);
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
