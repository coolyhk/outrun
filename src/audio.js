// Pure Web Audio API soundtrack, FM synth engine & arcade SFX module.
// Zero external audio files. Safe when AudioContext is unavailable or locked.

export const RADIO_STATIONS = [
  { id: 'touge', shortName: 'EUROBEAT', name: 'TOUGE EUROBEAT', genre: 'Eurobeat', bpm: 156 },
  { id: 'wangan_max', shortName: 'WANGAN MAX', name: 'WANGAN MAX', genre: 'Midnight Trance', bpm: 142 },
  { id: 'outrun', shortName: 'OUTRUN', name: 'OUTRUN · COAST BREEZE', genre: 'Jazz Fusion', bpm: 128 },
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

// High-octane Initial D / Dave Rodgers ("Deja Vu" 0:30–1:38) style Super Eurobeat tracks.
// drumHat values: 0 = rest, 1 = tight closed hat, 2 = sizzling offbeat open hat.
// lead entries: [step, midi, durationInSixteenths] played on detuned Euro-brass / anthem lead.
const TRACKS = {
  outrun: { bpm: 128, totalSteps: 512, loopBackStep: 0 },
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

// ==================== OUTRUN FM SYNTH (128 BPM COASTAL JAZZ-FUSION / CITY-POP) ====================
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

// 8-bar harmonic cycle in F Major / D Minor-7 repeated across 32 bars:
// [Fmaj7, G6, Em7, Am7, Dm7, G9, Cmaj7, C9]
const OUTRUN_CHORDS = [
  [53, 57, 60, 64, 67], // Fmaj9
  [55, 59, 62, 64, 69], // G6/9
  [52, 55, 59, 62, 67], // Em7
  [57, 60, 64, 67, 71], // Am9
  [50, 53, 57, 60, 64], // Dm9
  [55, 59, 62, 65, 69], // G9
  [48, 52, 55, 59, 62], // Cmaj9
  [48, 52, 55, 58, 62], // C9 turnaround
];
const OUTRUN_BASS_ROOTS = [41, 43, 40, 45, 38, 43, 36, 36]; // F2 G2 E2 A2 D2 G2 C2 C2

// 16-step funk slap-bass offset pattern (semitones from bar root; null = rest)
const OUTRUN_BASS_PAT = [0, null, null, 0, null, 12, 0, null, 7, null, 10, 12, null, 7, 5, null];

// Syncopated intro brass fanfare stabs (steps within bar)
const OUTRUN_INTRO_STABS = [0, 3, 6, 10, 14];

// Soaring 8-bar chorus lead melody (16 steps per bar -> 128 entries, MIDI note or null)
const OUTRUN_CHORUS_MELODY = [
  // Bar 0 (Fmaj7)
  72, null, 74, 76, null, 79, null, 76, 74, null, 72, null, 69, null, null, null,
  // Bar 1 (G6)
  74, null, 76, 79, null, 81, null, 79, 76, null, 74, null, 71, null, null, null,
  // Bar 2 (Em7)
  76, null, 79, 83, null, 81, null, 79, 76, null, 74, null, 71, null, 74, null,
  // Bar 3 (Am7)
  72, null, null, 74, 76, null, 79, null, 76, null, 72, null, null, null, 69, null,
  // Bar 4 (Dm7)
  74, null, 76, 77, null, 81, null, 77, 76, null, 74, null, 72, null, null, null,
  // Bar 5 (G9)
  79, null, 81, 83, null, 86, null, 83, 81, null, 79, null, 74, null, null, null,
  // Bar 6 (Cmaj7)
  84, null, 83, 81, null, 79, null, 76, 74, null, 72, null, 76, null, 79, null,
  // Bar 7 (C9 turnaround)
  81, null, 79, 76, null, 74, null, 72, 70, null, 72, 74, null, 76, null, null,
];

function scheduleOutrunStep(ctx, dest, stepIndex, time, stepDur) {
  if (!ctx || !dest) return;
  const s = ((stepIndex % 512) + 512) % 512; // 32-bar seamless loop
  const bar = (s >> 4) & 31;
  const sub = s & 15;
  const chordIdx = bar & 7;
  const chord = OUTRUN_CHORDS[chordIdx];
  const root = OUTRUN_BASS_ROOTS[chordIdx];

  const isIntro = bar < 8;
  const isGroove = bar >= 8 && bar < 16;
  const isChorus = bar >= 16 && bar < 24;
  const isTurnaround = bar >= 24;

  // 1. Crisp 128-BPM Coastal Fusion Kit (Kick, Snare/Rim, Swinging Hats)
  if (sub === 0 || sub === 8 || (sub === 10 && (bar & 1) === 1)) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.085);
    g.gain.setValueAtTime(0.30, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + 0.15);
  }
  if (sub === 4 || sub === 12) {
    const src = ctx.createBufferSource();
    src.buffer = _getOutrunNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, time);
    bp.Q.setValueAtTime(1.1, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    src.connect(bp).connect(g).connect(dest);
    src.start(time);
    src.stop(time + 0.14);
  }
  // 16th-note fusion hi-hat with open accent on offbeats
  if ((sub & 1) === 0 || isChorus || isGroove) {
    const open = sub === 2 || sub === 14;
    const src = ctx.createBufferSource();
    src.buffer = _getOutrunNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7800, time);
    const g = ctx.createGain();
    const dur = open ? 0.11 : 0.04;
    g.gain.setValueAtTime(open ? 0.075 : ((sub & 1) ? 0.032 : 0.052), time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(hp).connect(g).connect(dest);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  // 2. Bouncy Funk Slap-Bass (short bright filter pluck + warm body)
  const bassOff = OUTRUN_BASS_PAT[sub];
  if (bassOff !== null) {
    const freq = _outrunMidi(root + bassOff);
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(bassOff === 12 ? 2600 : 1750, time);
    flt.frequency.exponentialRampToValueAtTime(240, time + stepDur * 1.4);
    flt.Q.setValueAtTime(3.2, time);
    g.gain.setValueAtTime(0.19, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.65);
    osc.connect(flt).connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + stepDur * 1.75);
  }

  // 3. Shimmering Rhodes Electric Piano Major-7th Comping
  if (sub === 0 || sub === 6 || sub === 12) {
    const dur = sub === 0 ? stepDur * 5.2 : stepDur * 3.4;
    for (let i = 0; i < chord.length; i++) {
      const f = _outrunMidi(chord[i]);
      const osc = ctx.createOscillator();
      const bell = ctx.createOscillator();
      const g = ctx.createGain();
      const bg = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      bell.type = 'sine';
      bell.frequency.setValueAtTime(f * 3, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.042, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      bg.gain.setValueAtTime(0.014, time);
      bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
      osc.connect(g).connect(dest);
      bell.connect(bg).connect(dest);
      osc.start(time);
      bell.start(time);
      osc.stop(time + dur + 0.02);
      bell.stop(time + 0.09);
    }
  }

  // 4. Punchy Syncopated Brass Fanfare Stabs (Intro & Turnaround)
  if ((isIntro && OUTRUN_INTRO_STABS.includes(sub)) || (isTurnaround && (sub === 0 || sub === 3 || sub === 6 || sub === 11))) {
    const stabDur = stepDur * 1.85;
    for (let i = 1; i < chord.length; i++) {
      const f = _outrunMidi(chord[i] + 12);
      for (const det of [-5, 5]) {
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(det, time);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(750, time);
        flt.frequency.linearRampToValueAtTime(3400, time + 0.045);
        flt.frequency.exponentialRampToValueAtTime(1100, time + stabDur);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(0.028, time + 0.022);
        g.gain.exponentialRampToValueAtTime(0.0001, time + stabDur);
        osc.connect(flt).connect(g).connect(dest);
        osc.start(time);
        osc.stop(time + stabDur + 0.02);
      }
    }
  }

  // 5. Breezy Funk Guitar Plucks (Groove Bars 8–15)
  if (isGroove && (sub === 2 || sub === 5 || sub === 9 || sub === 11 || sub === 14)) {
    const note = chord[2 + (sub % 3)] + 12;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(_outrunMidi(note), time);
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(2200, time);
    flt.Q.setValueAtTime(2.0, time);
    g.gain.setValueAtTime(0.055, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.85);
    osc.connect(flt).connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + stepDur * 0.95);
  }

  // 6. Soaring OutRun Brass/Synth Lead Melody (Chorus Bars 16–23 & Final 4 Bars 28–31)
  if (isChorus || bar >= 28) {
    const melIdx = (chordIdx << 4) + sub;
    const note = OUTRUN_CHORUS_MELODY[melIdx];
    if (note !== null && note !== undefined) {
      const f = _outrunMidi(note);
      const dur = stepDur * 2.1;
      for (const det of [-6, 6]) {
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, time);
        osc.detune.setValueAtTime(det, time);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1200, time);
        flt.frequency.linearRampToValueAtTime(3800, time + 0.04);
        flt.frequency.exponentialRampToValueAtTime(1600, time + dur);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(0.048, time + 0.018);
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
    this._noiseBuffer = null;
    this._screechGain = null;
    this._screechFilter = null;
    this._offroadGain = null;
    this._offroadFilter = null;
    this._windGain = null;
    this._windFilter = null;
    this._windSrc = null;
    this._tunnelSend = null;
    this._tunnelDelay = null;
    this._tunnelFilter = null;
    this._tunnelReverbAmount = 0;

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

    // Lightweight V8 tunnel echo send (0.072s delay, 0.26 feedback, 2400Hz lowpass -> _sfxGain)
    this._tunnelSend = ctx.createGain();
    this._tunnelSend.gain.value = this._tunnelReverbAmount;
    this._tunnelDelay = ctx.createDelay(0.25);
    this._tunnelDelay.delayTime.value = 0.072;
    this._tunnelFilter = ctx.createBiquadFilter();
    this._tunnelFilter.type = 'lowpass';
    this._tunnelFilter.frequency.value = 2400;
    const tunnelFb = ctx.createGain();
    tunnelFb.gain.value = 0.26;
    this._tunnelSend.connect(this._tunnelDelay);
    this._tunnelDelay.connect(this._tunnelFilter);
    this._tunnelFilter.connect(this._sfxGain);
    this._tunnelFilter.connect(tunnelFb);
    tunnelFb.connect(this._tunnelDelay);
    this._engineGain.connect(this._tunnelSend);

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
      // Only play automatic downshift blip here (upshift SFX is triggered via playSfx('gear_shift'))
      if (clampedSpeed > 0.12 && gear < this._lastGear) {
        this._playGearBlip(now, false);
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
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 1.6;
        f.frequency.setValueAtTime(1350, now);
        f.frequency.exponentialRampToValueAtTime(3600, now + 0.15);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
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
        src.stop(now + 0.18);
        tone(1318.51, 1318.51, 0.075, 'triangle', 0.14, 0);
        this._playBellChime(ctx, 1760.0, now + 0.045, 0.16, 0.14);
        break;
      }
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
        if (this._tunnelSend && this._tunnelReverbAmount > 0.02) {
          const pop = ctx.createBufferSource();
          pop.buffer = this._noiseBuffer;
          const pf = ctx.createBiquadFilter();
          pf.type = 'bandpass';
          pf.frequency.value = 620;
          const pg = ctx.createGain();
          pg.gain.setValueAtTime(0.18, now);
          pg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
          pop.connect(pf);
          pf.connect(pg);
          pg.connect(this._tunnelSend);
          pop.start(now);
          pop.stop(now + 0.08);
        }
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
