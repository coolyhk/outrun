// Pure Web Audio API soundtrack, FM synth engine & arcade SFX module.
// Zero external audio files. Safe when AudioContext is unavailable or locked.

export const RADIO_STATIONS = [
  { id: 'touge', shortName: 'EUROBEAT', name: 'TOUGE EUROBEAT', genre: 'Eurobeat', bpm: 156 },
  { id: 'wangan_max', shortName: 'WANGAN MAX', name: 'WANGAN MAX', genre: 'Midnight Trance', bpm: 142 },
  { id: 'outrun', shortName: 'OUTRUN', name: 'OUTRUN · SUNRISE MAX', genre: 'Highway Trance', bpm: 140 },
];

// Drop self-supplied Genesis-style .wav clips at assets/sfx/{get_ready,checkpoint,congratulations}.wav
// and flip USE_CUSTOM_VOICE_FILES to true to play them through the retro arcade speaker chain.
const USE_CUSTOM_VOICE_FILES = false;
const VOICE_FILES = {
  get_ready: 'assets/sfx/get_ready.wav',
  checkpoint: 'assets/sfx/checkpoint.wav',
  congratulations: 'assets/sfx/congratulations.wav',
};
const VOICE_PHRASES = {
  get_ready: 'Get ready!',
  checkpoint: 'Checkpoint!',
  congratulations: 'Congratulations!',
};

const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// Distinct per-car engine, modified turbo inlet-pipe (whistle/whoosh/flutter), gear shift & EV audio signatures
export const CAR_AUDIO_PROFILES = {
  f40: {
    // 2.9L flat-plane twin-turbo V8 — exotic titanium shriek, crisp twin BOV hiss + tight 3-pulse flutter, gated shift bang
    osc1Type: 'sawtooth', osc2Type: 'sawtooth', osc2Mult: 2.0, osc2Detune: 3, osc2Mix: 0.46,
    osc3Type: 'triangle', osc3Mult: 1.5, osc3Detune: -4, osc3Mix: 0.30,
    baseFreq: 64, rpmSpan: 144, gearStep: 10, lpBase: 340, lpMax: 3800, filterQ: 2.9,
    subMix: 0.36, exhaustResHz: 620, raspGain: 0.055, crackleCount: 3, crackleGain: 0.13,
    hasTurbo: true, spoolRate: 3.4, bleedRate: 2.1,
    whistleMinHz: 2400, whistleMaxHz: 7400, whistleGain: 0.072,
    whooshMinHz: 1850, whooshMaxHz: 4800, whooshQ: 2.0, whooshGain: 0.115,
    bovHissGain: 0.17, flutterPulses: 3, flutterRateHz: 23, flutterStartHz: 4300, flutterEndHz: 2100, flutterGain: 0.16,
    shiftCutMs: 50, shiftClackHz: 1480, shiftClackGain: 0.11, shiftPopGain: 0.145, downBlipPeak: 325,
  },
  blackbird: {
    // 3.6L air-cooled flat-6 big turbo — deep sub growl, heavy spool + aggressive 5-pulse "STU-TU-TU-TU-TU" surge flutter & flame pops
    osc1Type: 'sawtooth', osc2Type: 'square', osc2Mult: 1.5, osc2Detune: -5, osc2Mix: 0.38,
    osc3Type: 'triangle', osc3Mult: 0.5, osc3Detune: 0, osc3Mix: 0.40,
    baseFreq: 50, rpmSpan: 112, gearStep: 8.5, lpBase: 250, lpMax: 2600, filterQ: 2.5,
    subMix: 0.48, exhaustResHz: 430, raspGain: 0.068, crackleCount: 4, crackleGain: 0.155,
    hasTurbo: true, spoolRate: 2.3, bleedRate: 1.5,
    whistleMinHz: 1950, whistleMaxHz: 6800, whistleGain: 0.078,
    whooshMinHz: 1450, whooshMaxHz: 4200, whooshQ: 1.85, whooshGain: 0.138,
    bovHissGain: 0.08, flutterPulses: 5, flutterRateHz: 18, flutterStartHz: 3600, flutterEndHz: 1400, flutterGain: 0.24,
    shiftCutMs: 66, shiftClackHz: 880, shiftClackGain: 0.105, shiftPopGain: 0.165, downBlipPeak: 245,
  },
  devilz: {
    // 3.1L L28 twin-turbo I6 — raw raspy straight-6 roar, piercing metallic inlet whistle & choppy 4-pulse flutter + loud exhaust pops
    osc1Type: 'sawtooth', osc2Type: 'sawtooth', osc2Mult: 1.5, osc2Detune: 7, osc2Mix: 0.48,
    osc3Type: 'square', osc3Mult: 0.5, osc3Detune: -2, osc3Mix: 0.32,
    baseFreq: 54, rpmSpan: 122, gearStep: 9.2, lpBase: 280, lpMax: 3150, filterQ: 3.1,
    subMix: 0.44, exhaustResHz: 510, raspGain: 0.076, crackleCount: 4, crackleGain: 0.165,
    hasTurbo: true, spoolRate: 3.0, bleedRate: 1.75,
    whistleMinHz: 2550, whistleMaxHz: 7800, whistleGain: 0.082,
    whooshMinHz: 1650, whooshMaxHz: 4600, whooshQ: 2.2, whooshGain: 0.132,
    bovHissGain: 0.11, flutterPulses: 4, flutterRateHz: 20, flutterStartHz: 4100, flutterEndHz: 1600, flutterGain: 0.23,
    shiftCutMs: 60, shiftClackHz: 1040, shiftClackGain: 0.105, shiftPopGain: 0.175, downBlipPeak: 270,
  },
  r34: {
    // 2.6L RB26DETT twin-turbo I6 — iconic silky straight-6 sixth-harmonic wail, titanium inlet whistle & crisp JDM "stututu" flutter
    osc1Type: 'sawtooth', osc2Type: 'triangle', osc2Mult: 1.5, osc2Detune: 2, osc2Mix: 0.46,
    osc3Type: 'sine', osc3Mult: 3.0, osc3Detune: 0, osc3Mix: 0.28,
    baseFreq: 58, rpmSpan: 138, gearStep: 9.5, lpBase: 310, lpMax: 3600, filterQ: 2.8,
    subMix: 0.38, exhaustResHz: 580, raspGain: 0.064, crackleCount: 3, crackleGain: 0.145,
    hasTurbo: true, spoolRate: 3.6, bleedRate: 2.1,
    whistleMinHz: 2700, whistleMaxHz: 8200, whistleGain: 0.080,
    whooshMinHz: 1950, whooshMaxHz: 5100, whooshQ: 2.4, whooshGain: 0.125,
    bovHissGain: 0.15, flutterPulses: 4, flutterRateHz: 23, flutterStartHz: 4500, flutterEndHz: 1900, flutterGain: 0.21,
    shiftCutMs: 44, shiftClackHz: 1340, shiftClackGain: 0.10, shiftPopGain: 0.14, downBlipPeak: 305,
  },
  model3: {
    // 2026 Tesla Model 3 Highland Dual-Motor EV — silent ICE/shift, 4-layer inverter + regen whine calibrated at 75% vol
    isEV: true,
    hasTurbo: false,
    evBaseHz: 170,
    evSpanHz: 810,
    evVolScale: 0.75,
  },
  modely: {
    // 2026 Tesla Model Y Juniper Dual-Motor AWD EV SUV — slightly deeper insulated inverter hum + crisp Overdrive surge at 75% vol
    isEV: true,
    hasTurbo: false,
    evBaseHz: 152,
    evSpanHz: 755,
    evVolScale: 0.75,
  },
  tofu: {
    // AE86 4A-GE 16V NA I4 with open ITBs — screaming 10k shriek, raw trumpet induction bark, zero turbo whistle/flutter
    osc1Type: 'sawtooth', osc2Type: 'sawtooth', osc2Mult: 2.0, osc2Detune: 4, osc2Mix: 0.42,
    osc3Type: 'triangle', osc3Mult: 4.0, osc3Detune: -3, osc3Mix: 0.22,
    baseFreq: 66, rpmSpan: 156, gearStep: 10.5, lpBase: 380, lpMax: 4200, filterQ: 3.0,
    subMix: 0.28, exhaustResHz: 710, raspGain: 0.052, crackleCount: 2, crackleGain: 0.085,
    hasTurbo: false,
    naItb: true, itbMinHz: 780, itbMaxHz: 2450, itbQ: 1.5, itbGain: 0.135,
    shiftCutMs: 42, shiftClackHz: 1200, shiftClackGain: 0.095, shiftPopGain: 0.075, downBlipPeak: 345,
  },
  imp: {
    // Subaru Impreza WRX STI GC8 EJ20 Boxer-4 Turbo — uneven-header boxer rumble, rally BOV + anti-lag gunshot exhaust pops!
    osc1Type: 'sawtooth', osc2Type: 'square', osc2Mult: 0.5, osc2Detune: -3, osc2Mix: 0.40,
    osc3Type: 'triangle', osc3Mult: 1.5, osc3Detune: 5, osc3Mix: 0.32,
    baseFreq: 48, rpmSpan: 116, gearStep: 8.8, lpBase: 260, lpMax: 2850, filterQ: 2.6,
    subMix: 0.50, exhaustResHz: 410, raspGain: 0.072, crackleCount: 5, crackleGain: 0.185,
    boxerLfo: true,
    hasTurbo: true, spoolRate: 3.5, bleedRate: 1.9,
    whistleMinHz: 2450, whistleMaxHz: 7600, whistleGain: 0.076,
    whooshMinHz: 1650, whooshMaxHz: 4500, whooshQ: 1.95, whooshGain: 0.132,
    bovHissGain: 0.17, flutterPulses: 4, flutterRateHz: 21, flutterStartHz: 3900, flutterEndHz: 1650, flutterGain: 0.22,
    shiftCutMs: 46, shiftClackHz: 1280, shiftClackGain: 0.115, shiftPopGain: 0.19, downBlipPeak: 260,
  },
};

// High-octane Initial D / Dave Rodgers ("Deja Vu" 0:30–1:38) style Super Eurobeat tracks.
// drumHat values: 0 = rest, 1 = tight closed hat, 2 = sizzling offbeat open hat.
// lead entries: [step, midi, durationInSixteenths] played on detuned Euro-brass / anthem lead.
const TRACKS = {
  outrun: { bpm: 140, totalSteps: 512, loopBackStep: 0 },
  touge: {
    bpm: 156,
    totalSteps: 256, // Full 16-bar structure: Bars 0-3 Brass Riff -> Bars 4-7 Pre-Chorus Build -> Bars 8-15 Anthem Chorus
    chorusStartBar: 8,
    crashBars: [0, 8, 12],
    orchHitBars: [0, 4, 8, 12],
    fillBars: [7, 15],
    // C minor Dave Rodgers / A-Beat C progression:
    // Riff:       Cm - Ab - Bb - G7
    // Pre-Chorus: Fm - Bb - Eb - G7
    // Chorus:     Cm - Ab - Bb - Eb | Fm - Cm - Ab - G7
    chords: [
      [48, 51, 55, 60], // 0: Cm
      [44, 48, 51, 56], // 1: Ab
      [46, 50, 53, 58], // 2: Bb
      [43, 47, 50, 53], // 3: G7
      [41, 44, 48, 53], // 4: Fm
      [46, 50, 53, 58], // 5: Bb
      [51, 55, 58, 63], // 6: Eb
      [43, 47, 50, 53], // 7: G7 (snare-roll build!)
      [48, 51, 55, 60], // 8: Cm (CHORUS DROP!)
      [44, 48, 51, 56], // 9: Ab
      [46, 50, 53, 58], // 10: Bb
      [51, 55, 58, 63], // 11: Eb
      [41, 44, 48, 53], // 12: Fm (CHORUS CLIMAX!)
      [48, 51, 55, 60], // 13: Cm
      [44, 48, 51, 56], // 14: Ab
      [43, 47, 50, 53], // 15: G7 (turnaround fill!)
    ],
    bassRoots: [36, 32, 34, 31, 29, 34, 39, 31, 36, 32, 34, 39, 29, 36, 32, 31],
    bassPattern: [0, 12, 0, 12, 0, 12, 7, 12, 0, 12, 0, 12, 10, 12, 7, 12],
    guitarPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], // Dave Rodgers driving 8th-note rock power-chord chug
    arpOffsets: [0, 2, 1, 3, 2, 3, 1, 2],
    stabPattern: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1],
    lead: [
      // === BARS 0–3: BLAZING SYNTH-BRASS INTRO RIFF (0:30–0:55 energy) ===
      // Bar 0 (Cm)
      [0, 72, 2], [2, 72, 1], [3, 74, 1], [4, 75, 2], [6, 79, 2], [8, 77, 2], [10, 75, 2], [12, 74, 2], [14, 72, 2],
      // Bar 1 (Ab)
      [16, 68, 2], [18, 72, 2], [20, 75, 2], [22, 80, 2], [24, 79, 2], [26, 75, 2], [28, 72, 4],
      // Bar 2 (Bb)
      [32, 70, 2], [34, 74, 2], [36, 77, 2], [38, 82, 2], [40, 80, 2], [42, 77, 2], [44, 74, 2], [46, 77, 2],
      // Bar 3 (G7) - razor brass turnaround
      [48, 79, 2], [50, 79, 1], [51, 77, 1], [52, 74, 2], [54, 71, 2], [56, 74, 2], [58, 77, 2], [60, 79, 4],

      // === BARS 4–7: ROCK-EUROBEAT PRE-CHORUS LIFT (0:55–1:18 energy) ===
      // Bar 4 (Fm)
      [64, 77, 3], [67, 75, 1], [68, 72, 2], [70, 75, 2], [72, 77, 4], [76, 80, 4],
      // Bar 5 (Bb)
      [80, 77, 3], [83, 74, 1], [84, 77, 2], [86, 80, 2], [88, 82, 4], [92, 77, 4],
      // Bar 6 (Eb)
      [96, 79, 3], [99, 77, 1], [100, 75, 2], [102, 79, 2], [104, 82, 4], [108, 84, 4],
      // Bar 7 (G7) - rising tension into explosive chorus drop!
      [112, 83, 2], [114, 79, 2], [116, 83, 2], [118, 86, 2], [120, 83, 2], [122, 86, 2], [124, 91, 4],

      // === BARS 8–15: EXPLOSIVE ANTHEM CHORUS (1:18–1:38 full-throttle hook!) ===
      // Bar 8 (Cm) - bold anthemic vocal-style shout hook!
      [128, 84, 3], [131, 82, 1], [132, 79, 2], [134, 84, 2], [136, 87, 3], [139, 86, 1], [140, 84, 2], [142, 79, 2],
      // Bar 9 (Ab)
      [144, 80, 3], [147, 79, 1], [148, 75, 2], [150, 80, 2], [152, 84, 4], [156, 82, 2], [158, 80, 2],
      // Bar 10 (Bb)
      [160, 82, 3], [163, 80, 1], [164, 77, 2], [166, 82, 2], [168, 86, 3], [171, 84, 1], [172, 82, 2], [174, 77, 2],
      // Bar 11 (Eb)
      [176, 79, 2], [178, 82, 2], [180, 87, 4], [184, 86, 2], [186, 84, 2], [188, 82, 4],
      // Bar 12 (Fm) - soaring chorus peak!
      [192, 89, 3], [195, 87, 1], [196, 84, 2], [198, 80, 2], [200, 84, 2], [202, 87, 2], [204, 89, 4],
      // Bar 13 (Cm)
      [208, 87, 2], [210, 84, 2], [212, 82, 2], [214, 79, 2], [216, 84, 4], [220, 82, 2], [222, 79, 2],
      // Bar 14 (Ab)
      [224, 80, 2], [226, 84, 2], [228, 87, 3], [231, 86, 1], [232, 84, 2], [234, 80, 2], [236, 84, 4],
      // Bar 15 (G7) - screaming high finish back into Bar 0 riff!
      [240, 83, 2], [242, 86, 2], [244, 89, 2], [246, 86, 2], [248, 83, 2], [250, 79, 2], [252, 83, 2], [254, 86, 2],
    ],
  },

  midnight: {
    bpm: 160,
    totalSteps: 128,
    chorusStartBar: 4,
    crashBars: [0, 4],
    orchHitBars: [0, 4],
    fillBars: [7],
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
    bassRoots: [41, 37, 39, 36, 34, 41, 37, 36],
    bassPattern: [0, 12, 12, 0, 0, 12, 12, 0, 0, 12, 12, 0, 7, 12, 10, 12],
    guitarPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    arpOffsets: [0, 3, 2, 1, 3, 2, 1, 0],
    stabPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 1],
    lead: [
      [0, 77, 1], [2, 80, 1], [3, 84, 2], [6, 82, 2], [8, 80, 2], [10, 79, 2], [12, 77, 2], [14, 72, 2],
      [16, 73, 2], [18, 77, 2], [20, 80, 2], [22, 85, 2], [24, 84, 2], [26, 80, 2], [28, 77, 4],
      [32, 75, 2], [34, 79, 2], [36, 82, 2], [38, 87, 2], [40, 85, 2], [42, 82, 2], [44, 79, 2], [46, 75, 2],
      [48, 84, 2], [50, 82, 2], [52, 79, 2], [54, 76, 2], [56, 79, 2], [58, 82, 2], [60, 84, 4],
      [64, 82, 2], [66, 85, 2], [68, 89, 2], [70, 85, 2], [72, 82, 2], [74, 80, 2], [76, 77, 4],
      [80, 80, 2], [82, 84, 2], [84, 89, 2], [86, 87, 2], [88, 84, 2], [90, 80, 2], [92, 77, 4],
      [96, 85, 2], [98, 84, 2], [100, 80, 2], [102, 77, 2], [104, 80, 2], [106, 85, 2], [108, 84, 2], [110, 82, 2],
      [112, 79, 2], [114, 76, 2], [116, 79, 2], [118, 84, 2], [120, 82, 2], [122, 80, 2], [124, 79, 4],
    ],
  },

  deja: {
    bpm: 152,
    totalSteps: 128,
    chorusStartBar: 4,
    crashBars: [0, 4],
    orchHitBars: [0, 4],
    fillBars: [7],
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
    bassRoots: [40, 36, 38, 35, 33, 40, 36, 35],
    bassPattern: [0, 12, -1, 12, 0, 12, 7, 12, 0, 12, -1, 12, 10, 12, 7, 12],
    guitarPattern: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    arpOffsets: [0, 1, 2, 3, 2, 1, 3, 2],
    stabPattern: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1],
    lead: [
      [0, 76, 2], [2, 76, 1], [3, 79, 1], [4, 83, 3], [8, 81, 2], [10, 79, 2], [12, 76, 4],
      [16, 72, 2], [18, 76, 2], [20, 79, 2], [22, 84, 2], [24, 83, 2], [26, 79, 2], [28, 76, 4],
      [32, 74, 2], [34, 78, 2], [36, 81, 2], [38, 86, 2], [40, 83, 2], [42, 81, 2], [44, 78, 4],
      [48, 79, 2], [50, 78, 2], [52, 74, 2], [54, 71, 2], [56, 74, 2], [58, 78, 2], [60, 79, 4],
      [64, 81, 2], [66, 84, 2], [68, 88, 3], [72, 84, 2], [74, 81, 2], [76, 79, 2], [78, 76, 2],
      [80, 79, 2], [82, 83, 2], [84, 88, 2], [86, 86, 2], [88, 83, 2], [90, 79, 2], [92, 76, 4],
      [96, 84, 2], [98, 83, 2], [100, 79, 2], [102, 76, 2], [104, 79, 2], [106, 84, 2], [108, 83, 4],
      [112, 83, 2], [114, 81, 2], [116, 78, 2], [118, 75, 2], [120, 78, 2], [122, 81, 2], [124, 83, 4],
    ],
  },

  // High-speed nocturnal Wangan Trance (inspired by Yuzo Koshiro / "Maximum Acceleration" 0:00–2:20 arc)
  // Structure: Bars 0-3 Hypnotic Midnight Pulse -> Bars 4-7 Rising Build -> Bars 8-15 Full Trance Drop
  wangan: {
    bpm: 140,
    totalSteps: 256,
    chorusStartBar: 8,
    crashBars: [0, 8, 12],
    orchHitBars: [0, 4, 8, 12],
    fillBars: [7, 15],
    // D minor dark midnight highway progression:
    // Intro:  Dm - Bb - C - Am
    // Build:  Gm - Dm - Bb - A7
    // Drop:   Dm - Bb - F - C | Gm - Dm - Bb - A7
    chords: [
      [50, 53, 57, 62], // 0: Dm
      [46, 50, 53, 58], // 1: Bb
      [48, 52, 55, 60], // 2: C
      [45, 48, 52, 57], // 3: Am
      [43, 46, 50, 55], // 4: Gm
      [50, 53, 57, 62], // 5: Dm
      [46, 50, 53, 58], // 6: Bb
      [45, 49, 52, 55], // 7: A7 (build!)
      [50, 53, 57, 62], // 8: Dm (DROP!)
      [46, 50, 53, 58], // 9: Bb
      [41, 45, 48, 53], // 10: F
      [48, 52, 55, 60], // 11: C
      [43, 46, 50, 55], // 12: Gm (CLIMAX!)
      [50, 53, 57, 62], // 13: Dm
      [46, 50, 53, 58], // 14: Bb
      [45, 49, 52, 55], // 15: A7 (turnaround!)
    ],
    bassRoots: [38, 34, 36, 33, 31, 38, 34, 33, 38, 34, 41, 36, 31, 38, 34, 33],
    // Relentless rolling 16th-note trance bassline (octave + fifth pulse)
    bassPattern: [0, 12, 12, 0, 0, 12, 7, 12, 0, 12, 12, 0, 10, 12, 7, 12],
    guitarPattern: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    arpOffsets: [0, 1, 2, 3, 2, 1, 3, 2],
    stabPattern: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    drumHat: [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
    lead: [
      // === BARS 0–3: HYPNOTIC MIDNIGHT PULSE (0:00–0:40 vibe) ===
      // Bar 0 (Dm)
      [0, 74, 2], [2, 74, 1], [3, 77, 1], [4, 81, 2], [6, 79, 2], [8, 77, 2], [10, 74, 2], [12, 72, 2], [14, 74, 2],
      // Bar 1 (Bb)
      [16, 70, 2], [18, 74, 2], [20, 77, 2], [22, 82, 2], [24, 81, 2], [26, 77, 2], [28, 74, 4],
      // Bar 2 (C)
      [32, 72, 2], [34, 76, 2], [36, 79, 2], [38, 84, 2], [40, 81, 2], [42, 79, 2], [44, 76, 2], [46, 79, 2],
      // Bar 3 (Am)
      [48, 81, 3], [51, 79, 1], [52, 76, 2], [54, 72, 2], [56, 74, 2], [58, 76, 2], [60, 79, 4],

      // === BARS 4–7: RISING TUNNEL BUILD & TENSION (0:40–1:20 vibe) ===
      // Bar 4 (Gm)
      [64, 79, 3], [67, 77, 1], [68, 74, 2], [70, 79, 2], [72, 82, 4], [76, 81, 4],
      // Bar 5 (Dm)
      [80, 77, 2], [82, 81, 2], [84, 86, 4], [88, 84, 2], [90, 81, 2], [92, 77, 4],
      // Bar 6 (Bb)
      [96, 82, 3], [99, 81, 1], [100, 77, 2], [102, 82, 2], [104, 86, 4], [108, 89, 4],
      // Bar 7 (A7) - sharp rising climb into full drop!
      [112, 85, 2], [114, 81, 2], [116, 85, 2], [118, 88, 2], [120, 85, 2], [122, 88, 2], [124, 93, 4],

      // === BARS 8–15: MAXIMUM ACCELERATION TRANCE DROP (1:20–2:20 vibe) ===
      // Bar 8 (Dm) - piercing hypnotic trance anthem hook!
      [128, 86, 2], [130, 86, 1], [131, 84, 1], [132, 81, 2], [134, 86, 2], [136, 89, 3], [139, 88, 1], [140, 86, 2], [142, 81, 2],
      // Bar 9 (Bb)
      [144, 82, 3], [147, 81, 1], [148, 77, 2], [150, 82, 2], [152, 86, 4], [156, 84, 2], [158, 82, 2],
      // Bar 10 (F)
      [160, 81, 2], [162, 84, 2], [164, 89, 4], [168, 88, 2], [170, 86, 2], [172, 84, 4],
      // Bar 11 (C)
      [176, 84, 2], [178, 88, 2], [180, 91, 4], [184, 88, 2], [186, 84, 2], [188, 79, 4],
      // Bar 12 (Gm) - soaring midnight climax!
      [192, 91, 3], [195, 89, 1], [196, 86, 2], [198, 82, 2], [200, 86, 2], [202, 89, 2], [204, 91, 4],
      // Bar 13 (Dm)
      [208, 89, 2], [210, 86, 2], [212, 84, 2], [214, 81, 2], [216, 86, 4], [220, 84, 2], [222, 81, 2],
      // Bar 14 (Bb)
      [224, 82, 2], [226, 86, 2], [228, 89, 3], [231, 88, 1], [232, 86, 2], [234, 82, 2], [236, 86, 4],
      // Bar 15 (A7) - blazing turnaround back into the midnight pulse!
      [240, 85, 2], [242, 88, 2], [244, 91, 2], [246, 88, 2], [248, 85, 2], [250, 81, 2], [252, 85, 2], [254, 88, 2],
    ],
  },

  // 2000s Japanese midnight hard-trance (142 BPM, F# minor, 36 bars -> loops back into Main Drive at bar 8)
  wangan_max: (() => {
    const chords = [
      // Intro (0-7): F#m - D - E - C#m x2
      [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64], [49, 52, 56, 61],
      [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64], [49, 52, 56, 61],
      // Main Drive (8-15): F#m - D - E - C#m | Bm - F#m - D - E
      [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64], [49, 52, 56, 61],
      [47, 50, 54, 59], [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64],
      // Tension Build (16-19): Bm - D - E - C#7
      [47, 50, 54, 59], [50, 54, 57, 62], [52, 56, 59, 64], [49, 53, 56, 59],
      // Climax Chorus (20-35): F#m - D - E - C#m | Bm - F#m - D - E x2
      [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64], [49, 52, 56, 61],
      [47, 50, 54, 59], [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64],
      [42, 45, 49, 54], [50, 54, 57, 62], [52, 56, 59, 64], [49, 52, 56, 61],
      [47, 50, 54, 59], [42, 45, 49, 54], [50, 54, 57, 62], [49, 53, 56, 59],
    ];
    const bassRoots = chords.map((c) => c[0] - 12);
    const barLead = [
      // Bars 20-27 (Climax A: soaring F#m octave hook)
      [[0, 78, 2], [2, 78, 1], [3, 81, 1], [4, 85, 2], [6, 83, 2], [8, 81, 2], [10, 78, 2], [12, 81, 2], [14, 85, 2]],
      [[0, 86, 3], [3, 85, 1], [4, 81, 2], [6, 78, 2], [8, 86, 4], [12, 85, 2], [14, 81, 2]],
      [[0, 83, 2], [2, 83, 1], [3, 85, 1], [4, 88, 3], [7, 86, 1], [8, 85, 2], [10, 83, 2], [12, 80, 4]],
      [[0, 85, 2], [2, 81, 2], [4, 76, 2], [6, 81, 2], [8, 85, 4], [12, 88, 4]],
      [[0, 86, 3], [3, 83, 1], [4, 78, 2], [6, 83, 2], [8, 86, 4], [12, 90, 4]],
      [[0, 90, 2], [2, 88, 2], [4, 85, 2], [6, 81, 2], [8, 85, 4], [12, 81, 4]],
      [[0, 86, 2], [2, 90, 2], [4, 93, 4], [8, 90, 2], [10, 86, 2], [12, 85, 4]],
      [[0, 83, 2], [2, 88, 2], [4, 92, 4], [8, 90, 2], [10, 88, 2], [12, 83, 4]],
      // Bars 28-35 (Climax B: double-octane peak + turnaround into Main Drive!)
      [[0, 90, 2], [2, 90, 1], [3, 88, 1], [4, 85, 2], [6, 90, 2], [8, 93, 3], [11, 92, 1], [12, 90, 2], [14, 85, 2]],
      [[0, 86, 3], [3, 85, 1], [4, 81, 2], [6, 86, 2], [8, 90, 4], [12, 88, 2], [14, 86, 2]],
      [[0, 88, 2], [2, 92, 2], [4, 95, 4], [8, 92, 2], [10, 88, 2], [12, 83, 4]],
      [[0, 89, 2], [2, 85, 2], [4, 81, 2], [6, 85, 2], [8, 89, 4], [12, 85, 4]],
      [[0, 90, 3], [3, 88, 1], [4, 86, 2], [6, 83, 2], [8, 86, 4], [12, 90, 4]],
      [[0, 93, 2], [2, 90, 2], [4, 85, 2], [6, 81, 2], [8, 85, 4], [12, 90, 4]],
      [[0, 86, 2], [2, 90, 2], [4, 93, 3], [7, 92, 1], [8, 90, 2], [10, 86, 2], [12, 85, 4]],
      [[0, 85, 2], [2, 89, 2], [4, 92, 2], [6, 89, 2], [8, 85, 2], [10, 80, 2], [12, 85, 2], [14, 89, 2]],
    ];
    const lead = [];
    barLead.forEach((notes, bi) => {
      const base = (20 + bi) * 16;
      for (const [st, m, dur] of notes) lead.push([base + st, m, dur]);
    });
    return {
      isHardTrance: true,
      bpm: 142,
      totalSteps: 576,      // 36 bars total
      loopBackStep: 128,    // seamless loop back into Main Drive (bar 8)
      crashBars: [0, 8, 20, 28],
      fillBars: [19, 35],
      chords,
      bassRoots,
      bassPattern: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 7, 12, 10, 12],
      arpOffsets: [0, 2, 1, 3, 2, 3, 0, 1],
      stabPattern: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      drumKick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      drumSnare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      drumHat: [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 1],
      lead,
    };
  })(),
};

// ==================== OUTRUN FM SYNTH (140 BPM WANGAN-MAX STYLE UPLIFTING HIGHWAY TRANCE) ====================
const _outrunNoiseCache = new WeakMap();

function _outrunMidi(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function _getOutrunNoise(ctx) {
  let buf = _outrunNoiseCache.get(ctx);
  if (!buf) {
    const len = Math.floor(ctx.sampleRate * 0.25);
    buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    _outrunNoiseCache.set(ctx, buf);
  }
  return buf;
}

// Driving Wangan-style 8-bar euphoric highway progression (Am - F - C - G -> Dm - F - G - E/G#)
const OUTRUN_TRANCE_ROOTS = [45, 41, 48, 43, 38, 41, 43, 44]; // A2 F2 C3 G2 D2 F2 G2 G#2
const OUTRUN_TRANCE_CHORDS = [
  [57, 60, 64, 69], // Am
  [53, 57, 60, 65], // F
  [60, 64, 67, 72], // C
  [55, 59, 62, 67], // G
  [50, 53, 57, 62], // Dm
  [53, 57, 60, 65], // F
  [55, 59, 62, 67], // G
  [56, 59, 64, 68], // E/G# lift
];

// Rolling 16th-note Wangan trance octave bass pattern (sidechained off beat 0/4/8/12)
const OUTRUN_ROLL_BASS = [null, 0, 12, 0, null, 0, 12, 0, null, 0, 12, 0, null, 0, 12, 7];

// Shimmering 16th-note trance arpeggio chord-tone indices
const OUTRUN_ARP_IDX = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 3, 2, 1, 2, 3, 1];

// Soaring 8-bar Wangan-Max style euphoric supersaw lead (128 steps)
const OUTRUN_TRANCE_LEAD = [
  // Bar 0 (Am)
  76, null, null, 79, null, 81, null, 79, 76, null, 72, null, 74, null, 76, null,
  // Bar 1 (F)
  77, null, null, 81, null, 84, null, 81, 79, null, 77, null, 76, null, 72, null,
  // Bar 2 (C)
  79, null, null, 84, null, 83, null, 79, 76, null, 79, null, 81, null, 79, null,
  // Bar 3 (G)
  74, null, null, 79, null, 77, null, 74, 71, null, 74, null, 76, null, 79, null,
  // Bar 4 (Dm)
  81, null, null, 84, null, 86, null, 84, 81, null, 77, null, 79, null, 81, null,
  // Bar 5 (F)
  84, null, null, 81, null, 79, null, 77, 81, null, 84, null, 86, null, 84, null,
  // Bar 6 (G)
  83, null, null, 86, null, 88, null, 86, 83, null, 79, null, 83, null, 86, null,
  // Bar 7 (E/G# -> resolve to A)
  88, null, null, 86, null, 83, null, 80, 83, null, 86, null, 88, null, 86, null,
];

function scheduleOutrunStep(ctx, dest, stepIndex, time, stepDur) {
  if (!ctx || !dest) return;
  const s = ((stepIndex % 512) + 512) % 512; // 32-bar seamless loop
  const bar = (s >> 4) & 31;
  const sub = s & 15;
  const chordIdx = bar & 7;
  const root = OUTRUN_TRANCE_ROOTS[chordIdx];
  const chord = OUTRUN_TRANCE_CHORDS[chordIdx];

  const isBuild = bar < 8;
  const isDrive = bar >= 8 && bar < 16;
  const isClimax = bar >= 16;

  // 1. Punchy 4-on-the-floor Wangan Trance Kick
  if (sub === 0 || sub === 4 || sub === 8 || sub === 12) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.08);
    g.gain.setValueAtTime(0.58, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  // 2. Crisp Trance Clap/Snare on 2 & 4 + Offbeat Open Hi-Hat
  if (!isBuild && (sub === 4 || sub === 12)) {
    const src = ctx.createBufferSource();
    src.buffer = _getOutrunNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, time);
    bp.Q.setValueAtTime(0.9, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.30, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    src.connect(bp).connect(g).connect(dest);
    src.start(time);
    src.stop(time + 0.14);
  }
  if (sub === 2 || sub === 6 || sub === 10 || sub === 14) {
    const src = ctx.createBufferSource();
    src.buffer = _getOutrunNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(8400, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.095);
    src.connect(hp).connect(g).connect(dest);
    src.start(time);
    src.stop(time + 0.105);
  }

  // 3. Rolling 16th-Note Sidechained Wangan Trance Bassline
  const bOff = OUTRUN_ROLL_BASS[sub];
  if (bOff !== null) {
    const freq = _outrunMidi(root + bOff - 12);
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(isClimax ? 2100 : 1550, time);
    flt.frequency.exponentialRampToValueAtTime(220, time + stepDur * 0.92);
    flt.Q.setValueAtTime(2.6, time);
    g.gain.setValueAtTime(0.38, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.95);
    osc.connect(flt).connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + stepDur + 0.02);
  }

  // 4. Shimmering 16th-Note Supersaw Trance Pluck Arpeggio
  const arpNote = chord[OUTRUN_ARP_IDX[sub]] + (isClimax && (sub & 3) === 3 ? 12 : 0);
  {
    const f = _outrunMidi(arpNote);
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, time);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(isBuild ? 2200 : 3800, time);
    flt.frequency.exponentialRampToValueAtTime(520, time + stepDur * 1.15);
    g.gain.setValueAtTime(isBuild ? 0.12 : 0.10, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.2);
    osc.connect(flt).connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + stepDur * 1.25);
  }

  // 5. Lush Sidechained Supersaw Highway Pad (on bar downbeat)
  if (sub === 0) {
    const padDur = stepDur * 15.2;
    for (let i = 0; i < chord.length; i++) {
      const f = _outrunMidi(chord[i]);
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.setValueAtTime((i % 2 === 0 ? -7 : 7), time);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1650, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.048, time + stepDur * 1.5);
      g.gain.exponentialRampToValueAtTime(0.0001, time + padDur);
      osc.connect(flt).connect(g).connect(dest);
      osc.start(time);
      osc.stop(time + padDur + 0.04);
    }
  }

  // 6. Soaring Detuned Supersaw Lead Melody (Drive Bars 8–15 & Full Climax Bars 16–31)
  if (isDrive || isClimax) {
    const melIdx = (chordIdx << 4) + sub;
    const note = OUTRUN_TRANCE_LEAD[melIdx];
    if (note !== null && note !== undefined) {
      const f = _outrunMidi(note);
      const dur = stepDur * 2.4;
      for (const det of [-9, 9]) {
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(det, time);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(4200, time);
        flt.frequency.exponentialRampToValueAtTime(1400, time + dur);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(isClimax ? 0.11 : 0.088, time + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        osc.connect(flt).connect(g).connect(dest);
        osc.start(time);
        osc.stop(time + dur + 0.03);
      }
    }
  }
}

export class SoundEngine {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._bgmGain = null;
    this._musicGain = null; // Alias of _bgmGain for existing music nodes
    this._sfxGain = null;
    this._voiceBus = null;
    this._voiceBuffers = {};
    this._voiceLoadStarted = false;
    this._guitarBus = null;
    this._clapBus = null;
    this._hatOpenBus = null;
    this._hatClosedBus = null;
    this._crashBus = null;
    this._engineGain = null;
    this._engineFilter = null;
    this._engineOsc1 = null;
    this._engineOsc2 = null;
    this._engineOsc3 = null;
    this._engineOsc2Mix = null;
    this._engineOsc3Mix = null;
    this._engineSubOsc = null;
    this._engineSubMix = null;
    this._exhaustResFilter = null;
    this._exhaustRaspFilter = null;
    this._exhaustRaspGain = null;
    this._engineDrive = null;
    this._engineBoxerLfo = null;
    this._engineBoxerLfoGain = null;
    this._turboWhistleOsc = null;
    this._turboWhistleOsc2 = null;
    this._turboWhistle2Mix = null;
    this._turboWhistleFilter = null;
    this._turboWhistleGain = null;
    this._turboTunnelTap = null;
    this._turboWhooshSrc = null;
    this._turboWhooshFilter = null;
    this._turboWhooshGain = null;
    this._wastegateFilter = null;
    this._wastegateGain = null;
    this._noiseBuffer = null;
    this._screechGain = null;
    this._screechFilter = null;
    this._screechFilter2 = null;
    this._screechHiMix = null;
    this._screechTunnelTap = null;
    this._scrubFilter = null;
    this._scrubGain = null;
    this._offroadGain = null;
    this._offroadFilter = null;
    this._windGain = null;
    this._windFilter = null;
    this._windSrc = null;
    this._tunnelSend = null;
    this._tunnelDelay = null;
    this._tunnelFilter = null;
    this._tunnelReverbAmount = 0;
    this._activeCarId = 'f40';
    this._turboSpool = 0;
    this._prevThrottle = false;
    this._lastFlutterTime = -10;
    this._lastCrackleTime = -10;
    this._engineDipUntil = 0;
    this._lastUpdateNow = 0;

    this._muted = false;
    this._bgmVolume = 0.70; // 0..1 user slider (0.70 * 0.80 = 0.56 baseline)
    this._sfxVolume = 0.85; // 0..1 user slider (0.85 * 0.88 = 0.75 baseline)
    this._stationIndex = 0;
    this._musicPlaying = false;
    this._schedulerTimer = null;
    this._nextStepTime = 0;
    this._currentStep = 0;
    this._lastGear = 1;
    this._disposed = false;
    this._initialized = false;
    this._pageHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;

    this._onVisibilityChange = () => {
      if (this._disposed) return;
      this._pageHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
      if (!this._pageHidden && this._ctx) {
        if (this._ctx.state !== 'running') {
          this._ctx.resume().catch(() => {});
        }
        if (this._musicPlaying) {
          this._nextStepTime = this._ctx.currentTime + 0.05;
          if (!this._schedulerTimer && this.getStation().id !== 'off') {
            this._startScheduler();
          }
        }
      }
    };
    this._onPageShow = () => {
      if (!this._disposed && this._musicPlaying) {
        this.unlock();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pageshow', this._onPageShow);
    }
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

      // Auto-resync scheduler cleanly whenever mobile OS resumes from 'suspended' or iOS 'interrupted'
      ctx.addEventListener?.('statechange', () => {
        if (this._disposed || !this._ctx) return;
        if (this._ctx.state === 'running' && this._musicPlaying) {
          if (this._nextStepTime < this._ctx.currentTime - 0.02) {
            this._nextStepTime = this._ctx.currentTime + 0.05;
          }
          if (!this._schedulerTimer && this.getStation().id !== 'off') {
            this._startScheduler();
          }
        }
      });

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

      this._bgmGain = ctx.createGain();
      this._bgmGain.gain.value = this._getBgmTargetGain();
      this._bgmGain.connect(this._masterGain);
      this._musicGain = this._bgmGain;

      this._sfxGain = ctx.createGain();
      this._sfxGain.gain.value = this._getSfxTargetGain();
      this._sfxGain.connect(this._masterGain);

      // Retro 1991 Genesis speaker crunch chain for optional custom voice .wav clips (300Hz–3.6kHz + soft clip)
      this._voiceBus = ctx.createGain();
      this._voiceBus.gain.value = 1.0;
      const vHp = ctx.createBiquadFilter();
      vHp.type = 'highpass';
      vHp.frequency.value = 300;
      vHp.Q.value = 0.7;
      const vLp = ctx.createBiquadFilter();
      vLp.type = 'lowpass';
      vLp.frequency.value = 3600;
      vLp.Q.value = 0.9;
      const vClip = ctx.createWaveShaper();
      vClip.curve = this._makeOverdriveCurve(6);
      vClip.oversample = '2x';
      this._voiceBus.connect(vHp);
      vHp.connect(vLp);
      vLp.connect(vClip);
      vClip.connect(this._sfxGain);

      this._noiseBuffer = this._createNoiseBuffer(ctx, 2.0);
      this._guitarCurve = this._makeOverdriveCurve(26);
      this._setupMusicBuses(ctx);
      this._setupEngineNodes(ctx);
      this._preloadVoiceFiles(ctx);
      this._initialized = true;
      return ctx;
    } catch {
      return null;
    }
  }

  _setupMusicBuses(ctx) {
    // Persistent shared rock-guitar overdrive + cab bus (eliminates per-note WaveShaperNode churn!)
    this._guitarBus = ctx.createGain();
    const guitarCab = ctx.createBiquadFilter();
    guitarCab.type = 'bandpass';
    guitarCab.frequency.value = 1150;
    guitarCab.Q.value = 0.9;
    if (ctx.createWaveShaper && this._guitarCurve) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this._guitarCurve;
      this._guitarBus.connect(shaper);
      shaper.connect(guitarCab);
    } else {
      this._guitarBus.connect(guitarCab);
    }
    guitarCab.connect(this._musicGain);

    // Persistent shared percussion filter buses (slashes BiquadFilterNode allocations by >60%)
    this._clapBus = ctx.createGain();
    const clapFilter = ctx.createBiquadFilter();
    clapFilter.type = 'bandpass';
    clapFilter.frequency.value = 1650;
    clapFilter.Q.value = 1.1;
    this._clapBus.connect(clapFilter);
    clapFilter.connect(this._musicGain);

    this._hatOpenBus = ctx.createGain();
    const hatOpenFilter = ctx.createBiquadFilter();
    hatOpenFilter.type = 'highpass';
    hatOpenFilter.frequency.value = 6800;
    this._hatOpenBus.connect(hatOpenFilter);
    hatOpenFilter.connect(this._musicGain);

    this._hatClosedBus = ctx.createGain();
    const hatClosedFilter = ctx.createBiquadFilter();
    hatClosedFilter.type = 'highpass';
    hatClosedFilter.frequency.value = 8200;
    this._hatClosedBus.connect(hatClosedFilter);
    hatClosedFilter.connect(this._musicGain);

    this._crashBus = ctx.createGain();
    const crashFilter = ctx.createBiquadFilter();
    crashFilter.type = 'highpass';
    crashFilter.frequency.value = 5400;
    this._crashBus.connect(crashFilter);
    crashFilter.connect(this._musicGain);

    // Tempo-synced trance lead feedback delay (strictly routed to _bgmGain, never into V8 tunnel reverb)
    this._tranceDelayBus = ctx.createGain();
    this._tranceDelayBus.gain.value = 0.28;
    this._tranceDelay = ctx.createDelay(0.6);
    this._tranceDelay.delayTime.value = (60 / 142) * 0.75; // dotted 8th at 142 BPM ≈ 0.317s
    const tLp = ctx.createBiquadFilter();
    tLp.type = 'lowpass';
    tLp.frequency.value = 3400;
    const tFb = ctx.createGain();
    tFb.gain.value = 0.34;
    this._tranceDelayBus.connect(this._tranceDelay);
    this._tranceDelay.connect(tLp);
    tLp.connect(this._bgmGain);
    tLp.connect(tFb);
    tFb.connect(this._tranceDelay);
  }

  _makeOverdriveCurve(amount = 24) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * (amount * 0.14));
    }
    return curve;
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
    // 4-oscillator harmonic ICE engine + sub-bass exhaust chest growl + sweeping metallic exhaust pipe resonator + throttle-load rasp!
    this._engineFilter = ctx.createBiquadFilter();
    this._engineFilter.type = 'lowpass';
    this._engineFilter.frequency.value = 340;
    this._engineFilter.Q.value = 2.8;

    // Sweeping titanium/stainless exhaust pipe formant resonator (gives authentic hollow motorsport scream in upper revs!)
    this._exhaustResFilter = ctx.createBiquadFilter();
    this._exhaustResFilter.type = 'peaking';
    this._exhaustResFilter.frequency.value = 540;
    this._exhaustResFilter.Q.value = 2.3;
    this._exhaustResFilter.gain.value = 6.5;

    this._engineGain = ctx.createGain();
    this._engineGain.gain.value = 0;

    this._engineOsc1 = ctx.createOscillator();
    this._engineOsc1.type = 'sawtooth';
    this._engineOsc1.frequency.value = 64;

    this._engineOsc2 = ctx.createOscillator();
    this._engineOsc2.type = 'sawtooth';
    this._engineOsc2.frequency.value = 128;
    this._engineOsc2Mix = ctx.createGain();
    this._engineOsc2Mix.gain.value = 0.44;

    this._engineOsc3 = ctx.createOscillator();
    this._engineOsc3.type = 'triangle';
    this._engineOsc3.frequency.value = 96;
    this._engineOsc3Mix = ctx.createGain();
    this._engineOsc3Mix.gain.value = 0.28;

    // Dedicated sub-octave (0.5x) exhaust fundamental for deep throaty chest rumble!
    this._engineSubOsc = ctx.createOscillator();
    this._engineSubOsc.type = 'triangle';
    this._engineSubOsc.frequency.value = 32;
    this._engineSubMix = ctx.createGain();
    this._engineSubMix.gain.value = 0.40;

    this._engineOsc1.connect(this._engineFilter);
    this._engineOsc2.connect(this._engineOsc2Mix);
    this._engineOsc2Mix.connect(this._engineFilter);
    this._engineOsc3.connect(this._engineOsc3Mix);
    this._engineOsc3Mix.connect(this._engineFilter);
    this._engineSubOsc.connect(this._engineSubMix);
    this._engineSubMix.connect(this._engineFilter);

    this._engineFilter.connect(this._exhaustResFilter);
    if (ctx.createWaveShaper) {
      this._engineDrive = ctx.createWaveShaper();
      this._engineDrive.curve = this._makeOverdriveCurve(14);
      this._exhaustResFilter.connect(this._engineDrive);
      this._engineDrive.connect(this._engineGain);
    } else {
      this._exhaustResFilter.connect(this._engineGain);
    }

    // Continuous throttle-load metallic exhaust rasp & combustion air-rush layer
    this._exhaustRaspSrc = ctx.createBufferSource();
    this._exhaustRaspSrc.buffer = this._noiseBuffer;
    this._exhaustRaspSrc.loop = true;
    this._exhaustRaspFilter = ctx.createBiquadFilter();
    this._exhaustRaspFilter.type = 'bandpass';
    this._exhaustRaspFilter.frequency.value = 780;
    this._exhaustRaspFilter.Q.value = 1.9;
    this._exhaustRaspGain = ctx.createGain();
    this._exhaustRaspGain.gain.value = 0;
    this._exhaustRaspSrc.connect(this._exhaustRaspFilter);
    this._exhaustRaspFilter.connect(this._exhaustRaspGain);
    this._exhaustRaspGain.connect(this._engineGain);
    this._exhaustRaspSrc.start();

    // Subtle uneven-header Boxer-4 rumble AM LFO (active on Subaru Impreza STI "The Imp")
    this._engineBoxerLfo = ctx.createOscillator();
    this._engineBoxerLfo.type = 'sine';
    this._engineBoxerLfo.frequency.value = 16;
    this._engineBoxerLfoGain = ctx.createGain();
    this._engineBoxerLfoGain.gain.value = 0;
    this._engineBoxerLfo.connect(this._engineBoxerLfoGain);
    this._engineBoxerLfoGain.connect(this._engineGain.gain);

    this._engineGain.connect(this._sfxGain);

    // Rich dual-tap tunnel acoustic reverb (0.056s concrete wall slapback + 0.118s tunnel tail -> _sfxGain)
    this._tunnelSend = ctx.createGain();
    this._tunnelSend.gain.value = this._tunnelReverbAmount;
    this._tunnelDelay = ctx.createDelay(0.28);
    this._tunnelDelay.delayTime.value = 0.058;
    const tunnelDelay2 = ctx.createDelay(0.28);
    tunnelDelay2.delayTime.value = 0.118;
    this._tunnelFilter = ctx.createBiquadFilter();
    this._tunnelFilter.type = 'lowpass';
    this._tunnelFilter.frequency.value = 2850;
    const tunnelFb = ctx.createGain();
    tunnelFb.gain.value = 0.30;
    const tunnelTap2Gain = ctx.createGain();
    tunnelTap2Gain.gain.value = 0.55;
    this._tunnelSend.connect(this._tunnelDelay);
    this._tunnelDelay.connect(this._tunnelFilter);
    this._tunnelDelay.connect(tunnelDelay2);
    tunnelDelay2.connect(tunnelTap2Gain);
    tunnelTap2Gain.connect(this._tunnelFilter);
    this._tunnelFilter.connect(this._sfxGain);
    this._tunnelFilter.connect(tunnelFb);
    tunnelFb.connect(this._tunnelDelay);
    this._engineGain.connect(this._tunnelSend);

    // Modified Turbo Inlet Pipe persistent rig: dual-harmonic high-freq spool whistle + cone-filter intake whoosh + external wastegate screamer!
    this._turboWhistleOsc = ctx.createOscillator();
    this._turboWhistleOsc.type = 'sine';
    this._turboWhistleOsc.frequency.value = 2400;
    this._turboWhistleOsc2 = ctx.createOscillator();
    this._turboWhistleOsc2.type = 'triangle';
    this._turboWhistleOsc2.frequency.value = 3600;
    this._turboWhistle2Mix = ctx.createGain();
    this._turboWhistle2Mix.gain.value = 0.24;
    this._turboWhistleFilter = ctx.createBiquadFilter();
    this._turboWhistleFilter.type = 'bandpass';
    this._turboWhistleFilter.frequency.value = 2600;
    this._turboWhistleFilter.Q.value = 3.8;
    this._turboWhistleGain = ctx.createGain();
    this._turboWhistleGain.gain.value = 0;
    this._turboWhistleOsc.connect(this._turboWhistleFilter);
    this._turboWhistleOsc2.connect(this._turboWhistle2Mix);
    this._turboWhistle2Mix.connect(this._turboWhistleFilter);
    this._turboWhistleFilter.connect(this._turboWhistleGain);
    this._turboWhistleGain.connect(this._sfxGain);
    this._turboTunnelTap = ctx.createGain();
    this._turboTunnelTap.gain.value = 0.42;
    this._turboWhistleGain.connect(this._turboTunnelTap);
    this._turboTunnelTap.connect(this._tunnelSend);

    this._turboWhooshSrc = ctx.createBufferSource();
    this._turboWhooshSrc.buffer = this._noiseBuffer;
    this._turboWhooshSrc.loop = true;
    this._turboWhooshFilter = ctx.createBiquadFilter();
    this._turboWhooshFilter.type = 'bandpass';
    this._turboWhooshFilter.frequency.value = 1800;
    this._turboWhooshFilter.Q.value = 2.1;
    this._turboWhooshGain = ctx.createGain();
    this._turboWhooshGain.gain.value = 0;
    this._turboWhooshSrc.connect(this._turboWhooshFilter);
    this._turboWhooshFilter.connect(this._turboWhooshGain);
    this._turboWhooshGain.connect(this._sfxGain);

    // External wastegate screamer-pipe hiss at peak boost / redline pulls
    this._wastegateFilter = ctx.createBiquadFilter();
    this._wastegateFilter.type = 'bandpass';
    this._wastegateFilter.frequency.value = 2950;
    this._wastegateFilter.Q.value = 3.2;
    this._wastegateGain = ctx.createGain();
    this._wastegateGain.gain.value = 0;
    this._turboWhooshSrc.connect(this._wastegateFilter);
    this._wastegateFilter.connect(this._wastegateGain);
    this._wastegateGain.connect(this._sfxGain);
    this._wastegateGain.connect(this._turboTunnelTap);

    this._engineOsc1.start();
    this._engineOsc2.start();
    this._engineOsc3.start();
    this._engineSubOsc.start();
    this._engineBoxerLfo.start();
    this._turboWhistleOsc.start();
    this._turboWhistleOsc2.start();
    this._turboWhooshSrc.start();

    // Dual-formant continuous tire squeal + low-mid asphalt rubber scrub loop (drift & heavy crash lockup!)
    const screechSrc = ctx.createBufferSource();
    screechSrc.buffer = this._noiseBuffer;
    screechSrc.loop = true;

    this._screechFilter = ctx.createBiquadFilter();
    this._screechFilter.type = 'bandpass';
    this._screechFilter.frequency.value = 1480;
    this._screechFilter.Q.value = 7.2;

    this._screechFilter2 = ctx.createBiquadFilter();
    this._screechFilter2.type = 'bandpass';
    this._screechFilter2.frequency.value = 2520;
    this._screechFilter2.Q.value = 8.8;
    this._screechHiMix = ctx.createGain();
    this._screechHiMix.gain.value = 0.55;

    this._screechGain = ctx.createGain();
    this._screechGain.gain.value = 0;

    screechSrc.connect(this._screechFilter);
    this._screechFilter.connect(this._screechGain);
    screechSrc.connect(this._screechFilter2);
    this._screechFilter2.connect(this._screechHiMix);
    this._screechHiMix.connect(this._screechGain);
    this._screechGain.connect(this._sfxGain);
    this._screechTunnelTap = ctx.createGain();
    this._screechTunnelTap.gain.value = 0.25;
    this._screechGain.connect(this._screechTunnelTap);
    this._screechTunnelTap.connect(this._tunnelSend);

    this._scrubFilter = ctx.createBiquadFilter();
    this._scrubFilter.type = 'bandpass';
    this._scrubFilter.frequency.value = 600;
    this._scrubFilter.Q.value = 2.4;
    this._scrubGain = ctx.createGain();
    this._scrubGain.gain.value = 0;
    screechSrc.connect(this._scrubFilter);
    this._scrubFilter.connect(this._scrubGain);
    this._scrubGain.connect(this._sfxGain);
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
    this._applyCarAudioProfile(this._activeCarId || 'f40');
  }

  unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    // Handle both 'suspended' and iOS Safari 'interrupted' states
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
    if (this._musicPlaying && this.getStation().id !== 'off') {
      if (this._nextStepTime < ctx.currentTime - 0.02) {
        this._nextStepTime = ctx.currentTime + 0.05;
      }
      if (!this._schedulerTimer) {
        this._startScheduler();
      }
    }
  }

  _getBgmTargetGain() {
    return this._bgmVolume * 0.80; // 0.70 -> 0.56 baseline
  }

  _getSfxTargetGain() {
    return this._sfxVolume * 0.88; // 0.85 -> 0.75 baseline
  }

  setBgmVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol) || 0));
    this._bgmVolume = v;
    if (this._bgmGain && this._ctx) {
      const now = this._ctx.currentTime;
      this._bgmGain.gain.setTargetAtTime(this._getBgmTargetGain(), now, 0.02);
    }
  }

  getBgmVolume() {
    return this._bgmVolume;
  }

  setSfxVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol) || 0));
    this._sfxVolume = v;
    if (this._sfxGain && this._ctx) {
      const now = this._ctx.currentTime;
      this._sfxGain.gain.setTargetAtTime(this._getSfxTargetGain(), now, 0.02);
    }
  }

  getSfxVolume() {
    return this._sfxVolume;
  }

  setTunnelReverb(amount = 0) {
    const v = Math.max(0, Math.min(1, Number(amount) || 0));
    this._tunnelReverbAmount = v;
    if (this._tunnelSend && this._ctx) {
      const now = this._ctx.currentTime;
      this._tunnelSend.gain.setTargetAtTime(v, now, 0.08);
    }
  }

  getTunnelReverb() {
    return this._tunnelReverbAmount;
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    if (this._masterGain && this._ctx) {
      const now = this._ctx.currentTime;
      this._masterGain.gain.setTargetAtTime(this._muted ? 0 : 0.72, now, 0.03);
    }
    if (this._muted) this.cancelVoice();
  }

  isMuted() {
    return this._muted;
  }

  setStation(index) {
    const safeIdx = Number.isFinite(Number(index))
      ? Math.max(0, Math.min(RADIO_STATIONS.length - 1, Math.floor(Number(index))))
      : 0;
    this._stationIndex = safeIdx;
    this._currentStep = 0;
    if (this._ctx) {
      const now = this._ctx.currentTime;
      this._nextStepTime = now + 0.06;
      if (this._bgmGain) {
        // Brief click-free duck on station switch so old lookahead tails don't clash
        this._bgmGain.gain.cancelScheduledValues(now);
        this._bgmGain.gain.setTargetAtTime(0.001, now, 0.015);
        this._bgmGain.gain.setTargetAtTime(this._getBgmTargetGain(), now + 0.05, 0.025);
      }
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

  startMusic(resetPosition = false) {
    const wasPlaying = this._musicPlaying;
    this._musicPlaying = true;
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
    if (this.getStation().id === 'off') {
      this._stopScheduler();
      return;
    }
    // If already smoothly playing the active station and reset wasn't requested, don't restart & clash tails
    if (wasPlaying && !resetPosition && this._schedulerTimer) {
      if (this._nextStepTime < ctx.currentTime - 0.02) {
        this._nextStepTime = ctx.currentTime + 0.05;
      }
      return;
    }
    if (resetPosition) {
      this._currentStep = 0;
    }
    this._stopScheduler();
    this._startScheduler();
  }

  stopMusic() {
    this._musicPlaying = false;
    this._stopScheduler();
  }

  _startScheduler() {
    if (this._schedulerTimer || !this._ctx) return;
    this._nextStepTime = this._ctx.currentTime + 0.06;
    const lookaheadSec = 0.24; // Generous 240ms cushion prevents dropouts during mobile GC or frame spikes
    const intervalMs = 25;
    const maxStepsPerTick = 6;

    this._schedulerTimer = setInterval(() => {
      if (!this._ctx || !this._musicPlaying || this._disposed || this._pageHidden) return;
      if (this._ctx.state !== 'running') return;

      const station = this.getStation();
      const track = TRACKS[station.id];
      if (!track) return;

      const now = this._ctx.currentTime;
      const stepDur = 60 / track.bpm / 4; // 16th note
      const totalSteps = track.totalSteps || 128;

      // Guard against stale _nextStepTime after tab hide, iOS interruption, or long frame spike:
      // NEVER dump dozens of past-scheduled notes at once (which overloads mobile WebAudio & breaks BGM!)
      if (this._nextStepTime < now - stepDur * 0.5) {
        const missedSteps = Math.max(1, Math.floor((now - this._nextStepTime) / stepDur));
        const nextS = this._currentStep + missedSteps;
        const loopTo = track.loopBackStep || 0;
        this._currentStep = nextS >= totalSteps ? loopTo + ((nextS - totalSteps) % (totalSteps - loopTo)) : nextS;
        this._nextStepTime = now + 0.04;
      }

      let scheduled = 0;
      while (this._nextStepTime < now + lookaheadSec && scheduled < maxStepsPerTick) {
        try {
          if (station.id === 'outrun') {
            scheduleOutrunStep(this._ctx, this._bgmGain, this._currentStep, this._nextStepTime, stepDur);
          } else {
            this._scheduleStep(track, this._currentStep, this._nextStepTime, stepDur);
          }
        } catch {
          // Never let a single Web Audio node glitch halt the scheduler loop
        }
        this._nextStepTime += stepDur;
        this._currentStep++;
        if (this._currentStep >= totalSteps) {
          this._currentStep = track.loopBackStep || 0;
        }
        scheduled++;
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
    if (track.isHardTrance) {
      this._scheduleHardTranceStep(track, step, time, stepDur);
      return;
    }
    const bar = Math.floor(step / 16) % track.chords.length;
    const localStep = step % 16;
    const chord = track.chords[bar];
    const bassRoot = track.bassRoots[bar];
    const isChorus = bar >= (track.chorusStartBar ?? 4);
    const isFillBar = track.fillBars ? track.fillBars.includes(bar) : bar === track.chords.length - 1;

    // Section-drop Crash Cymbal & 90s Eurobeat Orchestra Hit!
    if (localStep === 0) {
      if (track.crashBars?.includes(bar)) this._playCrash(time);
      if (track.orchHitBars?.includes(bar)) this._playOrchHit(chord, time, stepDur * 2.8);
    }

    // Driving Eurobeat drums + accelerating 8th->16th snare roll on build/turnaround bars
    if (track.drumKick[localStep]) this._playEuroKick(time);
    const isRoll = isFillBar && (localStep === 8 || localStep === 10 || localStep >= 12);
    if (track.drumSnare[localStep] || isRoll) {
      const accent = isRoll ? 0.65 + ((localStep - 8) / 7) * 0.45 : 1.0;
      this._playClapSnare(time, accent);
    }
    const hatType = track.drumHat[localStep];
    if (hatType === 2) this._playOpenHat(time, true);
    else if (hatType === 1) this._playOpenHat(time, false);

    // Galloping 16th-note Eurobeat octave bass
    const bassOffset = track.bassPattern[localStep];
    if (bassOffset !== -1) {
      this._playEuroBass(midiToFreq(bassRoot + bassOffset), time, stepDur * 0.86);
    }

    // Dave Rodgers signature distorted rock power-chord guitar chug!
    if (track.guitarPattern && track.guitarPattern[localStep]) {
      const gDur = isChorus && localStep % 4 === 0 ? stepDur * 2.4 : stepDur * 1.45;
      this._playPowerGuitar(bassRoot + 12, time, gDur, isChorus ? 0.085 : 0.062);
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

    // Iconic Initial D detuned Euro-brass riff & layered chorus anthem lead
    for (const [leadStep, midi, durSteps] of track.lead) {
      if (leadStep === step) {
        this._playEuroBrass(midi, time, stepDur * durSteps * 0.94, isChorus);
      }
    }
  }

  _playEuroKick(time) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.072);

    g.gain.setValueAtTime(0.58, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.155);

    osc.connect(g);
    g.connect(this._musicGain);
    osc.onended = () => { try { g.disconnect(); } catch {} };
    osc.start(time);
    osc.stop(time + 0.165);

    // Tight high-frequency beater click for dance-floor punch
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1450, time);
    click.frequency.exponentialRampToValueAtTime(220, time + 0.014);
    cg.gain.setValueAtTime(0.19, time);
    cg.gain.exponentialRampToValueAtTime(0.001, time + 0.018);
    click.connect(cg);
    cg.connect(this._musicGain);
    click.onended = () => { try { cg.disconnect(); } catch {} };
    click.start(time);
    click.stop(time + 0.02);
  }

  _playClapSnare(time, accent = 1.0) {
    const ctx = this._ctx;
    const clapTarget = this._clapBus || this._musicGain;
    // Crisp dual micro-flam clap into shared bandpass bus (zero per-hit filter allocation!)
    const offsets = [0, 0.014];
    for (let idx = 0; idx < offsets.length; idx++) {
      const off = offsets[idx];
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;

      const g = ctx.createGain();
      const peak = (idx === 1 ? 0.28 : 0.16) * accent;
      const tail = idx === 1 ? 0.13 : 0.028;
      g.gain.setValueAtTime(peak, time + off);
      g.gain.exponentialRampToValueAtTime(0.001, time + off + tail);

      src.connect(g);
      g.connect(clapTarget);
      src.onended = () => { try { g.disconnect(); } catch {} };
      src.start(time + off);
      src.stop(time + off + tail + 0.01);
    }

    // Snappy snare body tone
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, time);
    osc.frequency.exponentialRampToValueAtTime(108, time + 0.06);
    og.gain.setValueAtTime(0.22 * accent, time);
    og.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
    osc.connect(og);
    og.connect(this._musicGain);
    osc.onended = () => { try { og.disconnect(); } catch {} };
    osc.start(time);
    osc.stop(time + 0.085);
  }

  _playOpenHat(time, isOpen) {
    const ctx = this._ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const dur = isOpen ? 0.105 : 0.032;
    const g = ctx.createGain();
    g.gain.setValueAtTime(isOpen ? 0.095 : 0.045, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(g);
    g.connect(isOpen ? (this._hatOpenBus || this._musicGain) : (this._hatClosedBus || this._musicGain));
    src.onended = () => { try { g.disconnect(); } catch {} };
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  _playCrash(time) {
    const ctx = this._ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.65);

    src.connect(g);
    g.connect(this._crashBus || this._musicGain);
    src.onended = () => { try { g.disconnect(); } catch {} };
    src.start(time);
    src.stop(time + 0.68);
  }

  _playOrchHit(midiNotes, time, dur) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.06, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(5800, time);
    filter.frequency.exponentialRampToValueAtTime(1100, time + safeDur);
    filter.Q.value = 1.6;

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(0.14, time + 0.006);
    out.gain.exponentialRampToValueAtTime(0.001, time + safeDur);

    filter.connect(out);
    out.connect(this._musicGain);

    // Classic 90s Eurobeat stacked brass/orchestra stab with dramatic attack snap
    const stack = [midiNotes[0], midiNotes[0] + 7, midiNotes[1] + 12, midiNotes[2] + 12];
    for (let i = 0; i < stack.length; i++) {
      const f = midiToFreq(stack[i]);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = (i - 1.5) * 7;
      osc.frequency.setValueAtTime(f * 1.035, time);
      osc.frequency.exponentialRampToValueAtTime(f, time + 0.028);
      osc.connect(filter);
      if (i === 0) {
        osc.onended = () => { try { out.disconnect(); filter.disconnect(); } catch {} };
      }
      osc.start(time);
      osc.stop(time + safeDur + 0.03);
    }
  }

  _playPowerGuitar(rootMidi, time, dur, volume = 0.075) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.04, dur);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(volume, time + 0.006);
    out.gain.exponentialRampToValueAtTime(0.001, time + safeDur);
    out.connect(this._guitarBus || this._musicGain);

    // Rock power chord: Root + Fifth + Octave routed into persistent shared overdrive+cab bus
    const notes = [rootMidi, rootMidi + 7, rootMidi + 12];
    for (let i = 0; i < notes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(midiToFreq(notes[i]), time);
      osc.detune.value = (i - 1) * 4;
      osc.connect(out);
      if (i === 0) {
        osc.onended = () => { try { out.disconnect(); } catch {} };
      }
      osc.start(time);
      osc.stop(time + safeDur + 0.02);
    }
  }

  _playEuroBass(freq, time, dur) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.04, dur);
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
    filter.frequency.exponentialRampToValueAtTime(Math.max(190, freq * 2.1), time + safeDur);
    filter.Q.value = 2.8;

    g.gain.setValueAtTime(0.24, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + safeDur);

    saw.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(g);
    g.connect(this._musicGain);
    saw.onended = () => { try { g.disconnect(); filter.disconnect(); subGain.disconnect(); } catch {} };
    saw.start(time);
    sub.start(time);
    saw.stop(time + safeDur + 0.02);
    sub.stop(time + safeDur + 0.02);
  }

  _playEuroStab(midiNotes, time, dur) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.05, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3800, time);
    filter.frequency.exponentialRampToValueAtTime(1400, time + safeDur);
    filter.Q.value = 1.8;

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(0.052, time + 0.006);
    out.gain.exponentialRampToValueAtTime(0.001, time + safeDur);
    filter.connect(out);
    out.connect(this._musicGain);

    for (let i = 0; i < midiNotes.length; i++) {
      const midi = midiNotes[i];
      const f = midiToFreq(midi + 12);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.value = (midi % 2 === 0 ? -5 : 5);
      osc.connect(filter);
      if (i === 0) {
        osc.onended = () => { try { out.disconnect(); filter.disconnect(); } catch {} };
      }
      osc.start(time);
      osc.stop(time + safeDur + 0.02);
    }
  }

  _playArp(freq, time, dur) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.035, dur);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.044, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, time + safeDur);

    osc.connect(g);
    g.connect(this._musicGain);
    osc.onended = () => { try { g.disconnect(); } catch {} };
    osc.start(time);
    osc.stop(time + safeDur + 0.02);
  }

  _playEuroBrass(midi, time, dur, isChorus = false) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.045, dur);
    const baseFreq = midiToFreq(midi);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, time);
    filter.frequency.linearRampToValueAtTime(isChorus ? 7400 : 6400, time + 0.020);
    filter.frequency.exponentialRampToValueAtTime(3500, time + Math.max(0.05, safeDur));
    filter.Q.value = 2.0;

    const out = ctx.createGain();
    const peak = isChorus ? 0.125 : 0.108;
    const holdTime = Math.max(0.014, safeDur * 0.72);
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(peak, time + 0.007);
    // Smooth ramp (no abrupt step click!) down into crisp release tail
    out.gain.linearRampToValueAtTime(peak * 0.82, time + holdTime);
    out.gain.exponentialRampToValueAtTime(0.001, time + safeDur + 0.04);

    filter.connect(out);
    out.connect(this._musicGain);

    // 4-voice detuned Super Euro-brass with consistent proportional +3% brass pitch punch
    const detunes = [-11, -3, 3, 11];
    for (let i = 0; i < detunes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = detunes[i];
      osc.frequency.setValueAtTime(baseFreq * 1.03, time);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.018);
      osc.connect(filter);
      if (i === 0) {
        osc.onended = () => { try { out.disconnect(); filter.disconnect(); } catch {} };
      }
      osc.start(time);
      osc.stop(time + safeDur + 0.05);
    }

    // During anthem chorus, add a bright octave-up square/saw shimmer so the hook soars like Initial D!
    if (isChorus) {
      const hi = ctx.createOscillator();
      const hg = ctx.createGain();
      hi.type = 'square';
      hi.frequency.setValueAtTime(baseFreq * 2.0, time);
      hg.gain.value = 0.22;
      hi.connect(hg);
      hg.connect(filter);
      hi.onended = () => { try { hg.disconnect(); } catch {} };
      hi.start(time);
      hi.stop(time + safeDur + 0.05);
    }
  }

  _scheduleHardTranceStep(track, step, time, stepDur) {
    const bar = Math.floor(step / 16) % track.chords.length;
    const localStep = step % 16;
    const chord = track.chords[bar];
    const bassRoot = track.bassRoots[bar];
    const isIntro = bar < 8;
    const isMainDrive = bar >= 8 && bar < 16;
    const isBuild = bar >= 16 && bar < 20;
    const isChorus = bar >= 20;

    if (localStep === 0 && track.crashBars?.includes(bar)) {
      this._playCrash(time);
    }

    // Punchy four-on-the-floor kick (drops briefly during Tension Build bars 16-19)
    if (!isBuild && track.drumKick[localStep]) {
      this._playEuroKick(time);
    }
    // Crisp offbeat open hat & tight snare/clap on 2 & 4
    const hatType = track.drumHat[localStep];
    if (hatType === 2 && (!isBuild || localStep % 4 === 2)) this._playOpenHat(time, true);
    else if (hatType === 1 && !isIntro) this._playOpenHat(time, false);

    const buildRoll = isBuild && (
      (bar === 16 && localStep % 8 === 4) ||
      (bar === 17 && localStep % 4 === 0) ||
      (bar === 18 && localStep % 2 === 0) ||
      (bar === 19)
    );
    const turnaroundRoll = bar === 35 && localStep >= 8;
    if (buildRoll || turnaroundRoll) {
      const frac = isBuild ? ((bar - 16) * 16 + localStep) / 63 : (localStep - 8) / 7;
      this._playClapSnare(time, 0.45 + frac * 0.65);
    } else if (!isIntro && track.drumSnare[localStep]) {
      this._playClapSnare(time, 1.0);
    }

    // Rolling 16th-note octave sawtooth bass with rising resonant lowpass sweep
    const bassOff = track.bassPattern[localStep];
    if (bassOff !== -1 && !(isBuild && bar === 19 && localStep >= 12)) {
      const cutoff = isIntro
        ? 300 + (step / 128) * 1900
        : isBuild
          ? 700 + ((step - 256) / 64) * 2600
          : isChorus ? 1850 : 1250;
      this._playTranceBass(midiToFreq(bassRoot + bassOff), time, stepDur * 0.88, cutoff, isChorus ? 0.24 : 0.20);
    }

    // Intro: subtle rhythmic bandpass synth pulses
    if (isIntro && localStep % 2 === 0) {
      const pulseNote = chord[track.arpOffsets[(localStep / 2) % track.arpOffsets.length]] + 12;
      const bpFreq = 600 + (step / 128) * 2200;
      this._playTrancePulse(midiToFreq(pulseNote), time, stepDur * 0.9, bpFreq);
    }

    // Main Drive: punchy staccato detuned supersaw chord stabs
    if (isMainDrive && track.stabPattern[localStep]) {
      this._playTranceStab(chord, time, stepDur * 1.15);
    }

    // Tension Build & Climax Chorus: shimmering 16th-note synth arpeggio
    if (isBuild || isChorus) {
      const arpNote = chord[track.arpOffsets[localStep % track.arpOffsets.length]] + (isChorus ? 24 : 12);
      const arpCut = isBuild ? 1200 + ((step - 256) / 64) * 4800 : 4200;
      this._playTrancePulse(midiToFreq(arpNote), time, stepDur * 0.82, arpCut);
    }

    // Climax Chorus: soaring detuned supersaw trance lead melody with dotted-8th delay
    if (isChorus) {
      for (const [leadStep, midi, durSteps] of track.lead) {
        if (leadStep === step) {
          this._playTranceLead(midi, time, stepDur * durSteps * 0.96);
        }
      }
    }
  }

  _playTranceBass(freq, time, dur, cutoff = 1250, peak = 0.22) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 4.2;
    f.frequency.setValueAtTime(Math.min(4800, cutoff * 1.65), time);
    f.frequency.exponentialRampToValueAtTime(Math.max(160, cutoff * 0.52), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peak, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(this._bgmGain);
    osc.onended = () => { try { g.disconnect(); f.disconnect(); } catch {} };
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playTrancePulse(freq, time, dur, bpFreq = 1600) {
    const ctx = this._ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = bpFreq;
    f.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.068, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(this._bgmGain);
    osc.onended = () => { try { g.disconnect(); f.disconnect(); } catch {} };
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _playTranceStab(chord, time, dur) {
    const ctx = this._ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(5200, time);
    filter.frequency.exponentialRampToValueAtTime(980, time + dur);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(0.11, time + 0.005);
    out.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.03);
    filter.connect(out);
    out.connect(this._bgmGain);
    if (this._tranceDelayBus) out.connect(this._tranceDelayBus);
    let first = true;
    for (const midi of chord) {
      for (const det of [-8, 8]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToFreq(midi + 12), time);
        osc.detune.value = det;
        osc.connect(filter);
        if (first) {
          first = false;
          osc.onended = () => { try { out.disconnect(); filter.disconnect(); } catch {} };
        }
        osc.start(time);
        osc.stop(time + dur + 0.04);
      }
    }
  }

  _playTranceLead(midi, time, dur) {
    const ctx = this._ctx;
    const safeDur = Math.max(0.05, dur);
    const baseFreq = midiToFreq(midi);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(2200, time);
    filter.frequency.linearRampToValueAtTime(8400, time + 0.018);
    filter.frequency.exponentialRampToValueAtTime(3600, time + safeDur);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, time);
    out.gain.linearRampToValueAtTime(0.115, time + 0.006);
    out.gain.linearRampToValueAtTime(0.095, time + safeDur * 0.72);
    out.gain.exponentialRampToValueAtTime(0.001, time + safeDur + 0.05);
    filter.connect(out);
    out.connect(this._bgmGain);
    if (this._tranceDelayBus) out.connect(this._tranceDelayBus);
    const detunes = [-14, -5, 5, 14];
    for (let i = 0; i < detunes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.detune.value = detunes[i];
      osc.frequency.setValueAtTime(baseFreq, time);
      osc.connect(filter);
      if (i === 0) {
        osc.onended = () => { try { out.disconnect(); filter.disconnect(); } catch {} };
      }
      osc.start(time);
      osc.stop(time + safeDur + 0.06);
    }
  }

  _applyCarAudioProfile(carId) {
    const key = CAR_AUDIO_PROFILES[carId] ? carId : 'f40';
    const prof = CAR_AUDIO_PROFILES[key];
    this._activeCarId = key;
    if (!this._ctx || !this._engineOsc1) return prof;
    const now = this._ctx.currentTime;
    if (prof.isEV) return prof;
    this._engineOsc1.type = prof.osc1Type || 'sawtooth';
    if (this._engineOsc2) this._engineOsc2.type = prof.osc2Type || 'triangle';
    if (this._engineOsc3) this._engineOsc3.type = prof.osc3Type || 'triangle';
    if (this._engineOsc2Mix) this._engineOsc2Mix.gain.setTargetAtTime(prof.osc2Mix ?? 0.42, now, 0.03);
    if (this._engineOsc3Mix) this._engineOsc3Mix.gain.setTargetAtTime(prof.osc3Mix ?? 0.20, now, 0.03);
    if (this._engineOsc2) this._engineOsc2.detune.setTargetAtTime(prof.osc2Detune || 0, now, 0.03);
    if (this._engineOsc3) this._engineOsc3.detune.setTargetAtTime(prof.osc3Detune || 0, now, 0.03);
    if (this._engineFilter) this._engineFilter.Q.setTargetAtTime(prof.filterQ ?? 2.6, now, 0.04);
    if (this._engineBoxerLfoGain && !prof.boxerLfo) {
      this._engineBoxerLfoGain.gain.setTargetAtTime(0, now, 0.03);
    }
    return prof;
  }

  _ensureEvNodes(now) {
    if (this.evGain && this.evOsc1) return;
    const ctx = this._ctx;
    this.evFilter = ctx.createBiquadFilter();
    this.evFilter.type = 'lowpass';
    this.evFilter.frequency.setValueAtTime(2800, now);
    this.evFilter.Q.setValueAtTime(0.8, now);

    this.evGain = ctx.createGain();
    this.evGain.gain.setValueAtTime(0.0001, now);

    // Layer 1: Primary inverter sine whine (170 -> 980Hz)
    this.evOsc1 = ctx.createOscillator();
    this.evOsc1.type = 'sine';
    this.evOsc1.frequency.setValueAtTime(170, now);
    this.evOsc = this.evOsc1;

    // Layer 2: Upper harmonic inverter shimmer (triangle @ 2.004x)
    this.evOsc2 = ctx.createOscillator();
    this.evOsc2.type = 'triangle';
    this.evOsc2.frequency.setValueAtTime(340.7, now);
    this.evOsc2Mix = ctx.createGain();
    this.evOsc2Mix.gain.setValueAtTime(0.22, now);

    // Layer 3: Deep dual-motor torque sub-hum (triangle @ 0.5x under load)
    this.evOscSub = ctx.createOscillator();
    this.evOscSub.type = 'triangle';
    this.evOscSub.frequency.setValueAtTime(85, now);
    this.evOscSubMix = ctx.createGain();
    this.evOscSubMix.gain.setValueAtTime(0.16, now);

    // Layer 4: Regenerative braking whine on lift-off / braking (descending 560 -> 165Hz)
    this.evRegenOsc = ctx.createOscillator();
    this.evRegenOsc.type = 'sine';
    this.evRegenOsc.frequency.setValueAtTime(320, now);
    this.evRegenGain = ctx.createGain();
    this.evRegenGain.gain.setValueAtTime(0.0001, now);

    this.evOsc1.connect(this.evFilter);
    this.evOsc2.connect(this.evOsc2Mix);
    this.evOsc2Mix.connect(this.evFilter);
    this.evOscSub.connect(this.evOscSubMix);
    this.evOscSubMix.connect(this.evFilter);
    this.evRegenOsc.connect(this.evRegenGain);
    this.evRegenGain.connect(this.evFilter);

    this.evFilter.connect(this.evGain);
    this.evGain.connect(this._sfxGain);
    if (this._tunnelSend) {
      this._evTunnelTap = ctx.createGain();
      this._evTunnelTap.gain.setValueAtTime(0.25, now);
      this.evGain.connect(this._evTunnelTap);
      this._evTunnelTap.connect(this._tunnelSend);
    }

    this.evOsc1.start(now);
    this.evOsc2.start(now);
    this.evOscSub.start(now);
    this.evRegenOsc.start(now);
  }

  _playExhaustCrackle(now, prof, intensity = 0.85) {
    const ctx = this._ctx;
    if (!ctx || !this._sfxGain || !prof || prof.isEV || !this._noiseBuffer) return;
    if (now - this._lastCrackleTime < 0.24) return;
    this._lastCrackleTime = now;
    const amt = Math.max(0.25, Math.min(1.2, intensity));
    const count = Math.max(1, prof.crackleCount || 3);
    const baseGain = (prof.crackleGain ?? 0.13) * amt;

    for (let i = 0; i < count; i++) {
      const t0 = now + 0.025 + i * (0.048 + (i % 2) * 0.022);
      const decay = Math.pow(0.80, i);
      // Crisp metallic exhaust pop transient
      const popSrc = ctx.createBufferSource();
      popSrc.buffer = this._noiseBuffer;
      const pf = ctx.createBiquadFilter();
      pf.type = 'bandpass';
      pf.frequency.setValueAtTime((prof.exhaustResHz || 520) * (0.85 + (i % 3) * 0.28), t0);
      pf.Q.setValueAtTime(1.5, t0);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, t0);
      pg.gain.linearRampToValueAtTime(baseGain * decay, t0 + 0.005);
      pg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.068);
      popSrc.connect(pf);
      pf.connect(pg);
      pg.connect(this._sfxGain);
      if (this._tunnelSend && this._tunnelReverbAmount > 0.02) pg.connect(this._tunnelSend);
      popSrc.onended = () => { try { pf.disconnect(); pg.disconnect(); } catch {} };
      popSrc.start(t0);
      popSrc.stop(t0 + 0.075);

      // Sub-bass tailpipe thump on primary pops
      if (i < 2) {
        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(155 - i * 24, t0);
        sub.frequency.exponentialRampToValueAtTime(42, t0 + 0.055);
        sg.gain.setValueAtTime(baseGain * 0.72 * decay, t0);
        sg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.06);
        sub.connect(sg);
        sg.connect(this._sfxGain);
        if (this._tunnelSend && this._tunnelReverbAmount > 0.02) sg.connect(this._tunnelSend);
        sub.onended = () => { try { sg.disconnect(); } catch {} };
        sub.start(t0);
        sub.stop(t0 + 0.068);
      }
    }
  }

  _playTurboFlutter(now, prof, intensity = 0.8) {
    const ctx = this._ctx;
    if (!ctx || !this._sfxGain || !prof || !prof.hasTurbo || !this._noiseBuffer) return;
    if (now - this._lastFlutterTime < 0.14) return;
    this._lastFlutterTime = now;
    const amt = Math.max(0.2, Math.min(1.2, intensity));

    // 1. Sharp pressurized BOV "PSSSHH!" release hiss through modified metal inlet pipe
    const hissGainAmt = (prof.bovHissGain ?? 0.12) * amt;
    if (hissGainAmt > 0.01) {
      const hSrc = ctx.createBufferSource();
      hSrc.buffer = this._noiseBuffer;
      const hFlt = ctx.createBiquadFilter();
      hFlt.type = 'bandpass';
      hFlt.Q.setValueAtTime(2.6, now);
      hFlt.frequency.setValueAtTime((prof.flutterStartHz || 3800) * 1.22, now);
      hFlt.frequency.exponentialRampToValueAtTime(Math.max(1250, (prof.flutterEndHz || 1700) * 0.9), now + 0.17);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, now);
      hg.gain.linearRampToValueAtTime(hissGainAmt, now + 0.010);
      hg.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
      hSrc.connect(hFlt);
      hFlt.connect(hg);
      hg.connect(this._sfxGain);
      if (this._tunnelSend && this._tunnelReverbAmount > 0.02) hg.connect(this._tunnelSend);
      hSrc.onended = () => { try { hFlt.disconnect(); hg.disconnect(); } catch {} };
      hSrc.start(now);
      hSrc.stop(now + 0.22);
    }

    // 2. Hyper-crisp metallic compressor-surge flutter ("STU-TU-TU-TU-TU" through aluminum intake pipe!)
    const pulses = Math.max(1, prof.flutterPulses || 4);
    const rateHz = prof.flutterRateHz || 20;
    const period = 1 / rateHz;
    const fStart = prof.flutterStartHz || 3800;
    const fEnd = prof.flutterEndHz || 1600;
    const fGain = (prof.flutterGain ?? 0.20) * amt;

    for (let i = 0; i < pulses; i++) {
      const t0 = now + 0.016 + i * period;
      const decay = Math.pow(0.77, i);
      const freq = fStart * Math.pow(fEnd / fStart, i / Math.max(1, pulses));
      const pSrc = ctx.createBufferSource();
      pSrc.buffer = this._noiseBuffer;
      const pFlt = ctx.createBiquadFilter();
      pFlt.type = 'bandpass';
      pFlt.Q.setValueAtTime(6.8, t0);
      pFlt.frequency.setValueAtTime(freq, t0);
      pFlt.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 0.70), t0 + period * 0.78);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, t0);
      pg.gain.linearRampToValueAtTime(fGain * decay, t0 + 0.006);
      pg.gain.exponentialRampToValueAtTime(0.0008, t0 + period * 0.84);
      pSrc.connect(pFlt);
      pFlt.connect(pg);
      pg.connect(this._sfxGain);
      if (this._tunnelSend && this._tunnelReverbAmount > 0.02) pg.connect(this._tunnelSend);
      pSrc.onended = () => { try { pFlt.disconnect(); pg.disconnect(); } catch {} };
      pSrc.start(t0);
      pSrc.stop(t0 + period * 0.92);

      // Pitched metallic impeller-stall harmonic ping layered onto each flutter chop
      const ping = ctx.createOscillator();
      const pingG = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(freq * 0.92, t0);
      ping.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 0.64), t0 + period * 0.72);
      pingG.gain.setValueAtTime(0.0001, t0);
      pingG.gain.linearRampToValueAtTime(fGain * 0.22 * decay, t0 + 0.005);
      pingG.gain.exponentialRampToValueAtTime(0.0006, t0 + period * 0.78);
      ping.connect(pingG);
      pingG.connect(this._sfxGain);
      if (this._tunnelSend && this._tunnelReverbAmount > 0.02) pingG.connect(this._tunnelSend);
      ping.onended = () => { try { pingG.disconnect(); } catch {} };
      ping.start(t0);
      ping.stop(t0 + period * 0.82);
    }

    // 3. Crisp high-pitch impeller blade-stall whistle drop on lift-off
    const chirp = ctx.createOscillator();
    const cg = ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime((prof.whistleMaxHz || 7200) * (0.72 + 0.24 * amt), now);
    chirp.frequency.exponentialRampToValueAtTime(Math.max(1450, (prof.whistleMinHz || 2200) * 0.85), now + 0.18);
    cg.gain.setValueAtTime(0.0001, now);
    cg.gain.linearRampToValueAtTime(0.042 * amt, now + 0.01);
    cg.gain.exponentialRampToValueAtTime(0.0006, now + 0.19);
    chirp.connect(cg);
    cg.connect(this._sfxGain);
    if (this._tunnelSend && this._tunnelReverbAmount > 0.02) cg.connect(this._tunnelSend);
    chirp.onended = () => { try { cg.disconnect(); } catch {} };
    chirp.start(now);
    chirp.stop(now + 0.21);
  }

  _playGearBlip(now, isUpshift = true, carId = null) {
    const ctx = this._ctx;
    if (!ctx || !this._sfxGain) return;
    const prof = CAR_AUDIO_PROFILES[carId || this._activeCarId] || CAR_AUDIO_PROFILES.f40;
    if (prof.isEV) return;

    const clackHz = prof.shiftClackHz || 1050;
    const clackGain = prof.shiftClackGain ?? 0.095;
    if (isUpshift) {
      // Brief drivetrain ignition-cut torque dip on _engineGain for authentic aggressive shift feel
      const cutSec = (prof.shiftCutMs || 52) / 1000;
      this._engineDipUntil = Math.max(this._engineDipUntil, now + cutSec);
      if (this._engineGain) {
        this._engineGain.gain.setTargetAtTime(0.016, now, 0.007);
      }

      // Heavy mechanical dog-box / gated-shifter engagement thump + metallic clack
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(clackHz * 0.24, now);
      thump.frequency.exponentialRampToValueAtTime(Math.max(52, clackHz * 0.08), now + 0.072);
      tg.gain.setValueAtTime(0.14, now);
      tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
      thump.connect(tg);
      tg.connect(this._sfxGain);
      thump.onended = () => { try { tg.disconnect(); } catch {} };
      thump.start(now);
      thump.stop(now + 0.088);

      if (this._noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(clackHz, now);
        filter.Q.setValueAtTime(2.8, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(clackGain, now);
        ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.052);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this._sfxGain);
        src.onended = () => { try { filter.disconnect(); ng.disconnect(); } catch {} };
        src.start(now);
        src.stop(now + 0.06);
      }

      // Twin-layer exhaust upshift BANG/BARK (sub punch + fiery mid-band crackle, huge inside tunnels!)
      const popGain = prof.shiftPopGain ?? 0.13;
      if (this._noiseBuffer && popGain > 0.01) {
        const pop = ctx.createBufferSource();
        pop.buffer = this._noiseBuffer;
        const pf = ctx.createBiquadFilter();
        pf.type = 'bandpass';
        pf.frequency.setValueAtTime(prof.boxerLfo ? 480 : 680, now + 0.022);
        pf.Q.setValueAtTime(1.3, now + 0.022);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.0001, now + 0.022);
        pg.gain.linearRampToValueAtTime(popGain, now + 0.028);
        pg.gain.exponentialRampToValueAtTime(0.0008, now + 0.125);
        pop.connect(pf);
        pf.connect(pg);
        pg.connect(this._sfxGain);
        if (this._tunnelSend && this._tunnelReverbAmount > 0.02) pg.connect(this._tunnelSend);
        pop.onended = () => { try { pf.disconnect(); pg.disconnect(); } catch {} };
        pop.start(now + 0.022);
        pop.stop(now + 0.135);

        const bangSub = ctx.createOscillator();
        const bsg = ctx.createGain();
        bangSub.type = 'sine';
        bangSub.frequency.setValueAtTime(165, now + 0.022);
        bangSub.frequency.exponentialRampToValueAtTime(44, now + 0.088);
        bsg.gain.setValueAtTime(popGain * 0.85, now + 0.022);
        bsg.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
        bangSub.connect(bsg);
        bsg.connect(this._sfxGain);
        if (this._tunnelSend && this._tunnelReverbAmount > 0.02) bsg.connect(this._tunnelSend);
        bangSub.onended = () => { try { bsg.disconnect(); } catch {} };
        bangSub.start(now + 0.022);
        bangSub.stop(now + 0.105);
      }

      // Release pressurized turbo spool on upshift with signature inlet-pipe BOV + flutter!
      if (prof.hasTurbo && this._turboSpool > 0.22) {
        this._playTurboFlutter(now + 0.014, prof, Math.min(1.12, this._turboSpool * 1.08));
        this._turboSpool *= 0.44;
      }
    } else {
      // Aggressive heel-toe rev-match downshift bark + overrun crackle
      const peak = prof.downBlipPeak || 275;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(peak * 0.54, now);
      osc.frequency.exponentialRampToValueAtTime(peak * 1.06, now + 0.052);
      osc.frequency.exponentialRampToValueAtTime(peak * 0.70, now + 0.135);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.min(3200, peak * 7.2), now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.115, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this._sfxGain);
      if (this._tunnelSend && this._tunnelReverbAmount > 0.02) g.connect(this._tunnelSend);
      osc.onended = () => { try { flt.disconnect(); g.disconnect(); } catch {} };
      osc.start(now);
      osc.stop(now + 0.15);

      if (this._noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(clackHz * 1.15, now);
        filter.Q.setValueAtTime(2.0, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(clackGain * 0.75, now);
        ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this._sfxGain);
        src.onended = () => { try { filter.disconnect(); ng.disconnect(); } catch {} };
        src.start(now);
        src.stop(now + 0.056);
      }
      this._playExhaustCrackle(now + 0.05, prof, 0.72);
    }
  }

  updateEngine(params = {}) {
    if (!this._ctx || !this._engineGain || this._ctx.state !== 'running') return;
    const {
      speedRatio = 0,
      rpm = 0,
      gear = 1,
      throttle = true,
      braking = false,
      drifting = false,
      driftIntensity = 0,
      crashSkid = 0,
      offroad = false,
      boosting = false,
      slipstream = 0,
      active = false,
      isEV = false,
      carId = null,
    } = params;

    const now = this._ctx.currentTime;
    const dt = Math.max(0.001, Math.min(0.1, this._lastUpdateNow > 0 ? now - this._lastUpdateNow : 0.016));
    this._lastUpdateNow = now;

    if (!active) {
      this._engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this._exhaustRaspGain) this._exhaustRaspGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.evGain) this.evGain.gain.setTargetAtTime(0.0001, now, 0.06);
      if (this.evRegenGain) this.evRegenGain.gain.setTargetAtTime(0.0001, now, 0.05);
      if (this._turboWhistleGain) this._turboWhistleGain.gain.setTargetAtTime(0.0001, now, 0.05);
      if (this._turboWhooshGain) this._turboWhooshGain.gain.setTargetAtTime(0.0001, now, 0.05);
      if (this._wastegateGain) this._wastegateGain.gain.setTargetAtTime(0.0001, now, 0.05);
      if (this._engineBoxerLfoGain) this._engineBoxerLfoGain.gain.setTargetAtTime(0, now, 0.05);
      this._screechGain.gain.setTargetAtTime(0, now, 0.06);
      if (this._scrubGain) this._scrubGain.gain.setTargetAtTime(0, now, 0.06);
      this._offroadGain.gain.setTargetAtTime(0, now, 0.06);
      if (this._windGain) this._windGain.gain.setTargetAtTime(0, now, 0.08);
      this._turboSpool = 0;
      this._prevThrottle = false;
      return;
    }

    const resolvedId = carId && CAR_AUDIO_PROFILES[carId]
      ? carId
      : (isEV ? 'model3' : this._activeCarId || 'f40');
    const prof = resolvedId !== this._activeCarId
      ? this._applyCarAudioProfile(resolvedId)
      : (CAR_AUDIO_PROFILES[resolvedId] || CAR_AUDIO_PROFILES.f40);

    const clampedRpm = Math.max(0, Math.min(1.25, rpm || speedRatio));
    const clampedSpeed = Math.max(0, Math.min(1.3, speedRatio));
    const clampedSlip = Math.max(0, Math.min(1, slipstream || 0));
    const isThrottle = Boolean(throttle && !braking);
    const evActive = Boolean(isEV || prof.isEV);

    if (evActive) {
      // Mute all combustion/ICE/turbo oscillators completely
      this._engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
      if (this._exhaustRaspGain) this._exhaustRaspGain.gain.setTargetAtTime(0.0001, now, 0.03);
      if (this._turboWhistleGain) this._turboWhistleGain.gain.setTargetAtTime(0.0001, now, 0.04);
      if (this._turboWhooshGain) this._turboWhooshGain.gain.setTargetAtTime(0.0001, now, 0.04);
      if (this._wastegateGain) this._wastegateGain.gain.setTargetAtTime(0.0001, now, 0.03);
      if (this._engineBoxerLfoGain) this._engineBoxerLfoGain.gain.setTargetAtTime(0, now, 0.03);
      this._turboSpool = 0;
      this._lastGear = gear;

      // Persistent 4-layer EV sound rig (preserving user's 75% EV volume calibration!)
      this._ensureEvNodes(now);
      const evScale = prof.evVolScale ?? 0.75;

      if (clampedSpeed < 0.02) {
        this.evGain.gain.setTargetAtTime(0.0001, now, 0.05);
        this.evRegenGain.gain.setTargetAtTime(0.0001, now, 0.05);
      } else {
        const evFreq = (prof.evBaseHz || 170) + clampedSpeed * (prof.evSpanHz || 810);
        const load = boosting ? 1.15 : isThrottle ? 0.92 : 0.36;
        const evVol = (0.045 + clampedSpeed * 0.085 + (boosting ? 0.035 : 0)) * evScale;
        this.evOsc1.frequency.setTargetAtTime(evFreq, now, 0.045);
        this.evOsc2.frequency.setTargetAtTime(evFreq * 2.004, now, 0.045);
        this.evOscSub.frequency.setTargetAtTime(evFreq * 0.5, now, 0.05);
        this.evOscSubMix.gain.setTargetAtTime(0.14 + 0.22 * load, now, 0.05);
        this.evGain.gain.setTargetAtTime(evVol, now, 0.05);

        // Layer 4: Regenerative braking whine on throttle lift-off or braking
        const regenActive = (braking || !isThrottle) && clampedSpeed > 0.08;
        const regenAmt = regenActive
          ? (braking ? 0.26 : 0.14) * Math.min(1, clampedSpeed * 1.15)
          : 0.0001;
        const regenFreq = 165 + clampedSpeed * 395;
        this.evRegenOsc.frequency.setTargetAtTime(regenFreq, now, 0.05);
        this.evRegenGain.gain.setTargetAtTime(regenAmt, now, 0.055);
      }
    } else {
      if (this.evGain) this.evGain.gain.setTargetAtTime(0.0001, now, 0.04);
      if (this.evRegenGain) this.evRegenGain.gain.setTargetAtTime(0.0001, now, 0.04);

      if (gear !== this._lastGear) {
        if (clampedSpeed > 0.12 && gear < this._lastGear) {
          this._playGearBlip(now, false, resolvedId);
        }
        this._lastGear = gear;
      }

      // Multi-layered per-car harmonic ICE synthesis + sub-octave exhaust growl + sweeping pipe resonator + metallic rasp!
      const baseFreq = (prof.baseFreq || 56) + clampedRpm * (prof.rpmSpan || 122) + (gear - 1) * (prof.gearStep || 9) + (boosting ? 26 : 0);
      this._engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.028);
      this._engineOsc2.frequency.setTargetAtTime(baseFreq * (prof.osc2Mult || 2.0), now, 0.028);
      if (this._engineOsc3) {
        this._engineOsc3.frequency.setTargetAtTime(baseFreq * (prof.osc3Mult || 1.5), now, 0.028);
      }
      if (this._engineSubOsc && this._engineSubMix) {
        this._engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.032);
        this._engineSubMix.gain.setTargetAtTime((prof.subMix ?? 0.38) * (isThrottle ? 1.12 : 0.78), now, 0.04);
      }

      const lpBase = prof.lpBase || 280;
      const lpMax = prof.lpMax || 3200;
      const cutoff = lpBase + clampedRpm * (lpMax - lpBase) * 0.78 + (isThrottle ? 340 : -140) + (boosting ? 840 : 0) - (braking ? 180 : 0);
      this._engineFilter.frequency.setTargetAtTime(Math.max(160, Math.min(5800, cutoff)), now, 0.034);

      if (this._exhaustResFilter) {
        const resBase = prof.exhaustResHz || 520;
        this._exhaustResFilter.frequency.setTargetAtTime(resBase * (0.72 + clampedRpm * 0.85), now, 0.04);
      }
      if (this._exhaustRaspFilter && this._exhaustRaspGain) {
        const raspAmt = isThrottle && clampedSpeed > 0.05
          ? (prof.raspGain ?? 0.06) * (0.35 + clampedRpm * 0.95) * (boosting ? 1.35 : 1.0)
          : 0.008;
        this._exhaustRaspFilter.frequency.setTargetAtTime(480 + clampedRpm * 1350, now, 0.04);
        this._exhaustRaspGain.gain.setTargetAtTime(raspAmt, now, 0.04);
      }

      const engDip = now < this._engineDipUntil;
      const engVol = engDip ? 0.020 : (0.072 + clampedSpeed * 0.105 + (isThrottle ? 0.022 : -0.014) + (boosting ? 0.055 : 0));
      this._engineGain.gain.setTargetAtTime(Math.max(0.01, engVol), now, engDip ? 0.010 : 0.042);

      // Subtle uneven-header Boxer-4 rumble modulation for Subaru Impreza STI ("The Imp")
      if (this._engineBoxerLfo && this._engineBoxerLfoGain) {
        if (prof.boxerLfo) {
          this._engineBoxerLfo.frequency.setTargetAtTime(12 + clampedRpm * 16, now, 0.05);
          this._engineBoxerLfoGain.gain.setTargetAtTime(engDip ? 0 : 0.022 + clampedRpm * 0.018, now, 0.05);
        } else {
          this._engineBoxerLfoGain.gain.setTargetAtTime(0, now, 0.04);
        }
      }

      // Authentic Exhaust Overrun Crackle / Burble when lifting off throttle at high RPM!
      if (!isThrottle && this._prevThrottle && clampedRpm > 0.52 && clampedSpeed > 0.25) {
        this._playExhaustCrackle(now + 0.03, prof, Math.min(1.1, clampedRpm));
      }

      // Modified Turbo Inlet Pipe Acoustics (dual-harmonic spool whistle + cone-filter whoosh + wastegate screamer + lift-off flutter!)
      if (prof.hasTurbo) {
        const spoolTarget = isThrottle
          ? Math.min(1.18, Math.max(0.10, (clampedRpm * 0.80 + clampedSpeed * 0.26) + (boosting ? 0.30 : 0)))
          : 0;
        const rate = spoolTarget > this._turboSpool ? (prof.spoolRate || 3.0) : (prof.bleedRate || 1.9);
        this._turboSpool += (spoolTarget - this._turboSpool) * (1 - Math.exp(-rate * dt));

        // Lift-off compressor surge flutter when lifting throttle off boost
        if (!isThrottle && this._prevThrottle && this._turboSpool > 0.30 && (now - this._lastFlutterTime > 0.28)) {
          this._playTurboFlutter(now, prof, Math.min(1.15, this._turboSpool * 1.05));
          this._turboSpool *= 0.40;
        }

        const sp = Math.max(0, Math.min(1.18, this._turboSpool));
        const wMin = prof.whistleMinHz || 2300;
        const wMax = prof.whistleMaxHz || 7600;
        const whistleFreq = wMin + (wMax - wMin) * Math.min(1, sp * 0.94);
        const whistleGain = sp > 0.12 ? Math.max(0, (sp - 0.12)) * (prof.whistleGain ?? 0.072) * (boosting ? 1.38 : 1.0) : 0.0001;
        if (this._turboWhistleOsc && this._turboWhistleFilter && this._turboWhistleGain) {
          this._turboWhistleOsc.frequency.setTargetAtTime(whistleFreq, now, 0.032);
          if (this._turboWhistleOsc2) {
            this._turboWhistleOsc2.frequency.setTargetAtTime(Math.min(12500, whistleFreq * 1.5), now, 0.032);
          }
          this._turboWhistleFilter.frequency.setTargetAtTime(whistleFreq, now, 0.038);
          this._turboWhistleGain.gain.setTargetAtTime(whistleGain, now, 0.042);
        }

        const whMin = prof.whooshMinHz || 1550;
        const whMax = prof.whooshMaxHz || 4700;
        const whooshFreq = whMin + (whMax - whMin) * Math.min(1, sp);
        const whooshGain = isThrottle && sp > 0.10
          ? Math.max(0, (sp - 0.10)) * (prof.whooshGain ?? 0.115) * (boosting ? 1.32 : 1.0)
          : 0.0001;
        if (this._turboWhooshFilter && this._turboWhooshGain) {
          this._turboWhooshFilter.frequency.setTargetAtTime(whooshFreq, now, 0.042);
          this._turboWhooshFilter.Q.setTargetAtTime(prof.whooshQ ?? 2.1, now, 0.055);
          this._turboWhooshGain.gain.setTargetAtTime(whooshGain, now, 0.045);
        }

        // External wastegate screamer-pipe surge on full boost / high-RPM pulls!
        if (this._wastegateGain && this._wastegateFilter) {
          const wgActive = isThrottle && (boosting || (sp > 0.82 && clampedRpm > 0.80));
          const wgGain = wgActive ? (boosting ? 0.068 : 0.036) * Math.min(1.2, sp) : 0.0001;
          this._wastegateFilter.frequency.setTargetAtTime(2400 + clampedRpm * 1450, now, 0.04);
          this._wastegateGain.gain.setTargetAtTime(wgGain, now, 0.04);
        }
      } else if (prof.naItb) {
        // AE86 4A-GE open-trumpet NA ITB induction roar (no turbo whistle/flutter!)
        this._turboSpool = 0;
        if (this._turboWhistleGain) this._turboWhistleGain.gain.setTargetAtTime(0.0001, now, 0.03);
        if (this._wastegateGain) this._wastegateGain.gain.setTargetAtTime(0.0001, now, 0.03);
        const itbFreq = (prof.itbMinHz || 780) + clampedRpm * ((prof.itbMaxHz || 2450) - (prof.itbMinHz || 780));
        const itbVol = isThrottle && clampedSpeed > 0.04
          ? (0.022 + Math.pow(clampedRpm, 1.25) * (prof.itbGain ?? 0.13))
          : 0.0001;
        if (this._turboWhooshFilter && this._turboWhooshGain) {
          this._turboWhooshFilter.frequency.setTargetAtTime(itbFreq, now, 0.04);
          this._turboWhooshFilter.Q.setTargetAtTime(prof.itbQ ?? 1.5, now, 0.05);
          this._turboWhooshGain.gain.setTargetAtTime(itbVol, now, 0.042);
        }
      } else {
        this._turboSpool = 0;
        if (this._turboWhistleGain) this._turboWhistleGain.gain.setTargetAtTime(0.0001, now, 0.04);
        if (this._turboWhooshGain) this._turboWhooshGain.gain.setTargetAtTime(0.0001, now, 0.04);
        if (this._wastegateGain) this._wastegateGain.gain.setTargetAtTime(0.0001, now, 0.04);
      }
    }
    this._prevThrottle = isThrottle;

    // Dual-formant Tire Squeal + Low-Mid Rubber Scrub (drift & heavy crash lockup!)
    const di = Math.max(0, Math.min(1, driftIntensity || (drifting ? 0.65 : 0)));
    const crashAmt = Math.max(0, Math.min(1, crashSkid ? 1 : 0));
    let screechAmt = 0;
    let scrubAmt = 0;
    let screechF1 = 1350;
    let screechF2 = 2400;
    let scrubF = 620;

    if (crashAmt > 0 && clampedSpeed > 0.08) {
      screechAmt = 0.14 + clampedSpeed * 0.085;
      scrubAmt = 0.16 + clampedSpeed * 0.10;
      screechF1 = 1120 + clampedSpeed * 320;
      screechF2 = 2050 + clampedSpeed * 420;
      scrubF = 470 + clampedSpeed * 180;
    } else if (drifting) {
      const wob = Math.sin(now * 23.0) * 95;
      screechAmt = 0.10 + di * 0.095 + clampedSpeed * 0.055;
      scrubAmt = 0.085 + di * 0.085 + clampedSpeed * 0.045;
      screechF1 = 1180 + clampedSpeed * 560 + di * 220 + wob;
      screechF2 = 2120 + clampedSpeed * 780 + di * 260 + wob * 1.15;
      scrubF = 510 + clampedSpeed * 240 + di * 90;
    } else if (braking && clampedSpeed > 0.35) {
      screechAmt = 0.075 * clampedSpeed;
      scrubAmt = 0.09 * clampedSpeed;
      screechF1 = 1280 + clampedSpeed * 420;
      screechF2 = 2280 + clampedSpeed * 520;
      scrubF = 500 + clampedSpeed * 160;
    }
    this._screechGain.gain.setTargetAtTime(screechAmt, now, 0.04);
    this._screechFilter.frequency.setTargetAtTime(screechF1, now, 0.045);
    if (this._screechFilter2) this._screechFilter2.frequency.setTargetAtTime(screechF2, now, 0.045);
    if (this._scrubGain && this._scrubFilter) {
      this._scrubGain.gain.setTargetAtTime(scrubAmt, now, 0.045);
      this._scrubFilter.frequency.setTargetAtTime(scrubF, now, 0.05);
    }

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

  // Synthesize crisp metallic 1986 Sega OutRun arcade bell chime (auto-routed through _sfxGain / mute)
  _playBellChime(ctx, freq, startTime, decay = 0.23, vol = 0.20) {
    const partials = [
      { mult: 1.0, gain: vol, dur: decay },
      { mult: 2.0, gain: vol * 0.44, dur: decay * 0.65 },
      { mult: 3.01, gain: vol * 0.22, dur: decay * 0.46 },
      { mult: 2.756, gain: vol * 0.16, dur: 0.055 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, startTime);
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(p.gain, startTime + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, startTime + p.dur);
      osc.connect(g);
      g.connect(this._sfxGain);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // Ignore cleanup errors on already-disconnected nodes.
        }
      };
      osc.start(startTime);
      osc.stop(startTime + p.dur + 0.03);
    }
  }

  playPreCheckpointBell() {
    this.playSfx('pre_checkpoint');
  }

  playSfx(type, opts = {}) {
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
      case 'pre_checkpoint':
        this._playBellChime(ctx, 987.77, now + 0.0, 0.22, 0.22);
        this._playBellChime(ctx, 987.77, now + 0.185, 0.22, 0.22);
        this._playBellChime(ctx, 1318.51, now + 0.370, 0.28, 0.24);
        break;
      case 'checkpoint':
        tone(523.25, 523.25, 0.09, 'square', 0.16, 0);
        tone(659.25, 659.25, 0.09, 'square', 0.16, 0.07);
        tone(783.99, 783.99, 0.1, 'square', 0.18, 0.14);
        tone(1046.5, 1046.5, 0.28, 'triangle', 0.22, 0.22);
        this._playBellChime(ctx, 1046.5, now + 0.20, 0.24, 0.16);
        this._playBellChime(ctx, 1567.98, now + 0.29, 0.34, 0.18);
        break;
      case 'pass': {
        // High-speed Doppler air-displacement whoosh (high -> low sweep) + crisp overtake chime
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 1.7;
        f.frequency.setValueAtTime(2600, now);
        f.frequency.exponentialRampToValueAtTime(520, now + 0.17);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.20, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        src.connect(f);
        f.connect(g);
        g.connect(this._sfxGain);
        src.onended = () => {
          try {
            src.disconnect();
            f.disconnect();
            g.disconnect();
          } catch {
            // Ignore cleanup errors.
          }
        };
        src.start(now);
        src.stop(now + 0.20);
        tone(1318.51, 1318.51, 0.075, 'triangle', 0.14, 0);
        this._playBellChime(ctx, 1760.0, now + 0.045, 0.16, 0.14);
        break;
      }
      case 'near_miss': {
        // Dramatic street-racing Doppler wind-shear swoosh + sub-bass air pressure thump + sharp chime
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 1.9;
        f.frequency.setValueAtTime(3200, now);
        f.frequency.exponentialRampToValueAtTime(380, now + 0.19);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.022);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
        src.connect(f);
        f.connect(g);
        g.connect(this._sfxGain);
        src.onended = () => {
          try {
            src.disconnect();
            f.disconnect();
            g.disconnect();
          } catch {
            // Ignore cleanup errors.
          }
        };
        src.start(now);
        src.stop(now + 0.22);
        tone(165, 52, 0.11, 'sine', 0.22, 0);
        tone(680, 1360, 0.12, 'sine', 0.17, 0);
        break;
      }
      case 'bump':
        tone(140, 48, 0.14, 'sawtooth', 0.28, 0);
        noise(0.12, 'lowpass', 580, 0.24, 0);
        break;
      case 'crash':
        tone(180, 32, 0.42, 'sawtooth', 0.34, 0);
        noise(0.45, 'lowpass', 1200, 0.38, 0);
        noise(0.28, 'bandpass', 3200, 0.18, 0.04);
        break;
      case 'drift_boost': {
        const cId = opts?.carId || this._activeCarId || 'f40';
        const prof = CAR_AUDIO_PROFILES[cId] || CAR_AUDIO_PROFILES.f40;
        if (prof.isEV) {
          // Crisp EV Overdrive harmonic surge
          tone(380, 1280, 0.30, 'sine', 0.18, 0);
          tone(570, 1920, 0.34, 'triangle', 0.14, 0.03);
          noise(0.22, 'bandpass', 3400, 0.09, 0);
        } else {
          // Turbo wastegate/boost ignition surge + exhaust bang + arcade power shimmer
          tone(135, 46, 0.11, 'triangle', 0.26, 0);
          tone(340, 960, 0.28, 'sawtooth', 0.19, 0);
          tone(480, 1320, 0.32, 'triangle', 0.15, 0.04);
          noise(0.28, 'bandpass', 2900, 0.18, 0);
          if (prof.hasTurbo) {
            tone(2600, 5600, 0.24, 'sine', 0.09, 0.01);
          }
        }
        break;
      }
      case 'gear_shift': {
        const cId = opts?.carId || this._activeCarId || 'f40';
        const prof = CAR_AUDIO_PROFILES[cId] || CAR_AUDIO_PROFILES.f40;
        if (prof.isEV) break;
        const isUp = opts?.isUpshift !== false;
        this._playGearBlip(now, isUp, cId);
        break;
      }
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

  // Optional silent preload of self-supplied Genesis-style .wav clips (gated by USE_CUSTOM_VOICE_FILES)
  _preloadVoiceFiles(ctx) {
    if (!USE_CUSTOM_VOICE_FILES || this._voiceLoadStarted || typeof fetch !== 'function') return;
    this._voiceLoadStarted = true;
    for (const [cue, url] of Object.entries(VOICE_FILES)) {
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded && !this._disposed) this._voiceBuffers[cue] = decoded;
        })
        .catch(() => {
          // Silently fall back to speechSynthesis when optional .wav files are absent.
        });
    }
  }

  cancelVoice() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancellation errors in restricted browsers.
      }
    }
  }

  // OutRun-style arcade voice announcer ('get_ready' | 'checkpoint' | 'congratulations')
  playVoiceCue(cue) {
    if (this._disposed) return;
    const phrase = VOICE_PHRASES[cue];
    if (!phrase) return;

    const ctx = this._ensureContext();
    // Crisp arcade radio-click / chime transient so the cue pops like a 1991 cabinet
    if (ctx && ctx.state === 'running' && this._sfxGain) {
      const now = ctx.currentTime;
      const click = ctx.createOscillator();
      const cg = ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(cue === 'congratulations' ? 1320 : 1046.5, now);
      click.frequency.exponentialRampToValueAtTime(cue === 'congratulations' ? 1760 : 784, now + 0.045);
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.linearRampToValueAtTime(0.11, now + 0.004);
      cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
      click.connect(cg);
      cg.connect(this._sfxGain);
      click.start(now);
      click.stop(now + 0.065);

      const customBuf = this._voiceBuffers[cue];
      if (customBuf && this._voiceBus) {
        const src = ctx.createBufferSource();
        src.buffer = customBuf;
        src.connect(this._voiceBus);
        src.start(now + 0.03);
        return;
      }
    }

    if (this._muted || this._sfxVolume <= 0.005) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utt = new SpeechSynthesisUtterance(phrase);
      const voices = synth.getVoices ? synth.getVoices() : [];
      const preferred = voices.find((v) => /^en[-_](US|GB)/i.test(v.lang) && /google|samantha|alex|daniel|fred/i.test(v.name))
        || voices.find((v) => /^en[-_](US|GB)/i.test(v.lang))
        || voices.find((v) => /^en/i.test(v.lang));
      if (preferred) utt.voice = preferred;
      utt.rate = 1.15;
      utt.pitch = 1.10;
      utt.volume = this._muted ? 0 : Math.max(0, Math.min(1, this._sfxVolume));
      synth.speak(utt);
    } catch {
      // Gracefully ignore speechSynthesis failures when blocked by autoplay policy.
    }
  }

  dispose() {
    this._disposed = true;
    this.stopMusic();
    this.cancelVoice();
    if (typeof document !== 'undefined' && this._onVisibilityChange) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (typeof window !== 'undefined' && this._onPageShow) {
      window.removeEventListener('pageshow', this._onPageShow);
    }
    try {
      if (this._engineOsc1) this._engineOsc1.stop();
      if (this._engineOsc2) this._engineOsc2.stop();
      if (this._engineOsc3) this._engineOsc3.stop();
      if (this._engineSubOsc) this._engineSubOsc.stop();
      if (this._exhaustRaspSrc) this._exhaustRaspSrc.stop();
      if (this._engineBoxerLfo) this._engineBoxerLfo.stop();
      if (this._turboWhistleOsc) this._turboWhistleOsc.stop();
      if (this._turboWhistleOsc2) this._turboWhistleOsc2.stop();
      if (this._turboWhooshSrc) this._turboWhooshSrc.stop();
      if (this.evOsc1) this.evOsc1.stop();
      if (this.evOsc2) this.evOsc2.stop();
      if (this.evOscSub) this.evOscSub.stop();
      if (this.evRegenOsc) this.evRegenOsc.stop();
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
