// OutRun-inspired branching multi-biome track builder

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2480;
export const LANES = 4;

const VALID_SPRITES = new Set([
  'palm_tall',
  'palm_left',
  'palm_right',
  'bush_beach',
  'cactus',
  'redwood',
  'mesa_rock',
  'cypress',
  'pine',
  'boulder',
  'bush_green',
  'billboard_pacific',
  'billboard_drivein',
  'billboard_turbo',
  'billboard_resort',
  'billboard_beach',
  'chevron_left',
  'chevron_right',
  'lamp_left',
  'lamp_right',
  'umbrella_coral',
  'umbrella_teal',
  'column_arch',
  'neon_palm_l',
  'neon_palm_r',
  'neon_sign',
  'milepost',
  'sailboat',
  'lighthouse',
]);

export const BIOMES = {
  beach: {
    id: 'beach',
    name: 'Coconut Beach',
    shortName: 'BEACH',
    subtitle: 'Coast 2 Coast Highway',
    durationBonus: 36,
    fogDensity: 2.2,
    fogColor: '#bfeaff',
    sky: {
      top: '#0867c9',
      mid: '#2daeff',
      horizon: '#c7f0ff',
      sunColor: '#fff6be',
      sunGlow: 'rgba(255, 232, 130, 0.72)',
      sunY: 0.44,
      cloudsColor: 'rgba(255, 255, 255, 0.96)',
      stars: 0,
    },
    colors: {
      light: {
        road: '#585b63',
        grass: '#45b258',
        rumble: '#f23d32',
        lane: '#fffdf7',
        shoulder: '#f6d891',
      },
      dark: {
        road: '#4f525a',
        grass: '#3ca34f',
        rumble: '#fffaf0',
        lane: null,
        shoulder: '#ecc779',
      },
      start: '#ffffff',
      finish: '#f24e42',
      checkpoint: '#ffd23f',
    },
    parallax: {
      farColor: '#2ea8c7',
      midColor: '#1f8ea8',
      nearColor: '#3f9c60',
      waterColor: '#1ec0d6',
      style: 'ocean',
    },
    nextLeft: 'canyon',
    nextRight: 'riviera',
    sceneryPool: {
      trees: ['palm_tall', 'palm_left', 'palm_right'],
      accents: ['bush_beach', 'umbrella_coral', 'umbrella_teal'],
      billboards: ['billboard_beach', 'billboard_pacific', 'billboard_resort'],
      props: ['milepost'],
    },
  },

  canyon: {
    id: 'canyon',
    name: 'Redwood Canyon',
    shortName: 'CANYON',
    subtitle: 'Golden Hour Redwoods',
    durationBonus: 34,
    fogDensity: 3.4,
    fogColor: '#f7c58a',
    sky: {
      top: '#2466a8',
      mid: '#e88e4e',
      horizon: '#ffd08e',
      sunColor: '#fff1b8',
      sunGlow: 'rgba(255, 176, 72, 0.62)',
      sunY: 0.42,
      cloudsColor: 'rgba(255, 226, 186, 0.82)',
      stars: 0.05,
    },
    colors: {
      light: {
        road: '#645c59',
        grass: '#d27c44',
        rumble: '#e05824',
        lane: '#fff5de',
        shoulder: '#dfae6f',
      },
      dark: {
        road: '#57504d',
        grass: '#bd6b37',
        rumble: '#fff2dc',
        lane: null,
        shoulder: '#cc9858',
      },
      start: '#ffffff',
      finish: '#e05824',
      checkpoint: '#ffb703',
    },
    parallax: {
      farColor: '#d97f50',
      midColor: '#b35531',
      nearColor: '#7f3422',
      waterColor: '#e9b06b',
      style: 'mesa',
    },
    nextLeft: 'alpine',
    nextRight: 'neon',
    sceneryPool: {
      trees: ['redwood', 'mesa_rock'],
      accents: ['cactus', 'boulder', 'bush_green'],
      billboards: ['billboard_drivein', 'billboard_turbo', 'billboard_pacific'],
      props: ['milepost'],
    },
  },

  riviera: {
    id: 'riviera',
    name: 'Palm Riviera',
    shortName: 'RIVIERA',
    subtitle: 'Mediterranean Corniche',
    durationBonus: 34,
    fogDensity: 2.9,
    fogColor: '#ffd4bc',
    sky: {
      top: '#3c7ec4',
      mid: '#f28f79',
      horizon: '#ffd6b0',
      sunColor: '#fff3cc',
      sunGlow: 'rgba(255, 168, 120, 0.58)',
      sunY: 0.36,
      cloudsColor: 'rgba(255, 232, 220, 0.84)',
      stars: 0.05,
    },
    colors: {
      light: {
        road: '#5b636e',
        grass: '#74a86e',
        rumble: '#d96244',
        lane: '#fffdf7',
        shoulder: '#efe1c4',
      },
      dark: {
        road: '#505761',
        grass: '#63965e',
        rumble: '#fff6e8',
        lane: null,
        shoulder: '#dccba8',
      },
      start: '#ffffff',
      finish: '#d96244',
      checkpoint: '#26a69a',
    },
    parallax: {
      farColor: '#6da5b3',
      midColor: '#4c8899',
      nearColor: '#3a6e7d',
      waterColor: '#2ea8a4',
      style: 'coast',
    },
    nextLeft: 'alpine',
    nextRight: 'neon',
    sceneryPool: {
      trees: ['cypress', 'palm_tall', 'palm_left', 'palm_right'],
      accents: ['umbrella_coral', 'umbrella_teal', 'bush_green'],
      billboards: ['billboard_resort', 'billboard_pacific'],
      props: ['column_arch', 'lamp_left', 'lamp_right', 'milepost'],
    },
  },

  alpine: {
    id: 'alpine',
    name: 'Alpine Pass',
    shortName: 'ALPINE',
    subtitle: 'Twilight Summit Run',
    durationBonus: 32,
    fogDensity: 3.8,
    fogColor: '#e8c9a8',
    sky: {
      top: '#1e3a78',
      mid: '#5f73b5',
      horizon: '#f6c48c',
      sunColor: '#ffe7b3',
      sunGlow: 'rgba(255, 200, 118, 0.52)',
      sunY: 0.48,
      cloudsColor: 'rgba(255, 234, 212, 0.72)',
      stars: 0.42,
    },
    colors: {
      light: {
        road: '#505660',
        grass: '#2f6d4a',
        rumble: '#d62839',
        lane: '#f8fafc',
        shoulder: '#d9e3ea',
      },
      dark: {
        road: '#454b54',
        grass: '#265c3e',
        rumble: '#ffffff',
        lane: null,
        shoulder: '#c1cfd9',
      },
      start: '#ffffff',
      finish: '#d62839',
      checkpoint: '#38bdf8',
    },
    parallax: {
      farColor: '#6b82b2',
      midColor: '#445982',
      nearColor: '#283d3b',
      waterColor: '#7eb2d6',
      style: 'mountain',
    },
    nextLeft: null,
    nextRight: null,
    sceneryPool: {
      trees: ['pine', 'cypress'],
      accents: ['boulder', 'bush_green'],
      billboards: ['billboard_turbo', 'billboard_drivein', 'billboard_pacific'],
      props: ['lamp_left', 'lamp_right', 'milepost'],
    },
  },

  neon: {
    id: 'neon',
    name: 'Sunset Strip',
    shortName: 'STRIP',
    subtitle: 'Miami Boulevard Finale',
    durationBonus: 32,
    fogDensity: 3.2,
    fogColor: '#ff9a76',
    sky: {
      top: '#2b3a8c',
      mid: '#e04e8e',
      horizon: '#ffab5e',
      sunColor: '#ffea80',
      sunGlow: 'rgba(255, 118, 128, 0.65)',
      sunY: 0.46,
      cloudsColor: 'rgba(255, 186, 152, 0.78)',
      stars: 0.35,
    },
    colors: {
      light: {
        road: '#3a3f4d',
        grass: '#e8c499',
        rumble: '#ff4d6d',
        lane: '#ffe169',
        shoulder: '#f2b880',
      },
      dark: {
        road: '#303442',
        grass: '#d4ab7e',
        rumble: '#ffd166',
        lane: null,
        shoulder: '#de9d68',
      },
      start: '#ffffff',
      finish: '#ff4d6d',
      checkpoint: '#00d2d3',
    },
    parallax: {
      farColor: '#d45d87',
      midColor: '#78487a',
      nearColor: '#3a3159',
      waterColor: '#f58478',
      style: 'city',
    },
    nextLeft: null,
    nextRight: null,
    sceneryPool: {
      trees: ['neon_palm_l', 'neon_palm_r', 'palm_tall'],
      accents: ['neon_sign', 'column_arch'],
      billboards: ['billboard_turbo', 'billboard_drivein', 'billboard_resort'],
      props: ['lamp_left', 'lamp_right', 'milepost'],
    },
  },
};

function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function easeIn(a, b, percent) {
  return a + (b - a) * Math.pow(percent, 2);
}

function easeOut(a, b, percent) {
  return a + (b - a) * (1 - Math.pow(1 - percent, 2));
}

function easeInOut(a, b, percent) {
  return a + (b - a) * (-Math.cos(percent * Math.PI) / 2 + 0.5);
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * Computes road geometry sections [enter, hold, leave, curve, hillDelta] for each biome.
 * Curves use smooth ease-in/hold/ease-out; hillDelta is total elevation change (in world units).
 * Kept readable and thrilling with zero sudden teleport kinks.
 */
function getBiomeBlueprint(biomeId) {
  switch (biomeId) {
    case 'beach':
      // Total core = 335 segs (plus 20 entry + 65 fork = 420)
      return [
        [10, 18, 10, -2.4, 420],    // Sweeping ocean left
        [8, 14, 8, 2.2, -320],      // Gentle S right
        [8, 16, 8, -2.5, 680],      // Coastal rise left
        [6, 10, 6, 0, -980],        // Sunny crest dip
        [10, 20, 10, 4.1, 220],     // Sharp right horseshoe (chevrons)
        [6, 22, 6, 0, -340],        // Fast seaside straightaway
        [8, 14, 8, -3.4, 520],      // Flowing left climb (chevrons)
        [8, 14, 8, 3.0, -480],      // Flowing right drop
        [10, 20, 10, -3.9, 900],    // Dramatic left crest (chevrons)
        [8, 14, 8, 0, -920],        // Blind crest drop-off
        [8, 14, 8, 2.6, 280],       // Rhythm right
        [6, 17, 6, -1.5, -260],     // Gentle approach toward fork
      ];

    case 'canyon':
      // Total core = 375 segs (plus 20 entry + 65 fork = 460)
      return [
        [8, 16, 8, 2.8, 1050],      // Climb into redwood canyon
        [10, 18, 10, 3.8, 420],     // Sweeping canyon right (chevrons)
        [8, 16, 8, 0, -1350],       // Deep valley plunge
        [10, 20, 10, -4.5, 360],    // Sharp canyon left (chevrons)
        [6, 10, 6, 3.7, 260],       // Tight slalom right (chevrons)
        [6, 10, 6, -3.7, -380],     // Tight slalom left (chevrons)
        [6, 10, 6, 3.4, 480],       // Tight slalom exit (chevrons)
        [8, 22, 8, 0, 960],         // High mesa straight climb
        [8, 14, 8, -2.5, -1420],    // Blind crest drop to canyon floor
        [10, 22, 10, 4.4, 340],     // Grand double-apex right (chevrons)
        [10, 18, 10, -3.6, 620],    // Sweeping left climb (chevrons)
        [6, 11, 6, 0, -680],        // Fast drop toward fork
      ];

    case 'riviera':
      // Total core = 375 segs (plus 20 entry + 65 fork = 460)
      return [
        [6, 20, 6, 0, 560],         // Fast cliffside sprint
        [8, 16, 8, -2.9, 640],      // Ribbon left
        [8, 16, 8, 3.1, -540],      // Ribbon right
        [10, 20, 10, 3.6, 1020],    // High terrace wide arc (chevrons)
        [8, 14, 8, 0, -1280],       // Swooping coastal plunge
        [10, 20, 10, -4.2, 240],    // Sharp sea-wall left (chevrons)
        [6, 10, 6, 3.5, 420],       // Chicane burst right (chevrons)
        [6, 10, 6, -3.3, -380],     // Chicane burst left (chevrons)
        [8, 22, 8, 0, 620],         // Panoramic straightaway
        [10, 18, 10, 4.3, -980],    // Terrace drop right (chevrons)
        [10, 18, 10, -4.0, 420],    // Sweeping bay left (chevrons)
        [7, 13, 7, 1.8, -460],      // Lead-in toward fork
      ];

    case 'alpine':
      // Total core = 415 segs (plus 20 entry + 65 finish straight = 500)
      return [
        [8, 18, 8, 2.8, 1280],      // Switchback climb
        [10, 20, 10, 4.9, 640],     // Sharp right hairpin (chevrons)
        [8, 14, 8, 0, -1480],       // Summit crest drop-off
        [10, 18, 10, -4.6, 560],    // Mountain S left (chevrons)
        [10, 18, 10, 4.6, -640],    // Mountain S right (chevrons)
        [8, 22, 8, 0, 1100],        // Glacial straight blast
        [8, 16, 8, -3.3, -1580],    // Deep alpine plunge (chevrons)
        [10, 20, 10, -4.8, 880],    // Double switchback left (chevrons)
        [10, 20, 10, 4.4, 720],     // Double switchback right (chevrons)
        [8, 18, 8, -3.2, -960],     // High ridge sweep (chevrons)
        [8, 16, 8, 3.6, -840],      // Final crest descent (chevrons)
        [7, 13, 7, 0, -320],        // Settle onto finish straight
      ];

    case 'neon':
    default:
      // Total core = 415 segs (plus 20 entry + 65 finish straight = 500)
      return [
        [6, 22, 6, 0, 280],         // Neon boulevard launch sprint
        [10, 20, 10, -3.6, 620],    // Sweeping bay left (chevrons)
        [8, 14, 8, 0, -1180],       // Overpass drop-off
        [8, 16, 8, 4.0, 560],       // Fast chicane right (chevrons)
        [8, 16, 8, -4.0, -520],     // Fast chicane left (chevrons)
        [8, 14, 8, 3.8, 480],       // Fast chicane exit (chevrons)
        [8, 24, 8, 0, -760],        // Palm-lined straight sprint
        [10, 22, 10, 4.6, 660],     // Dusk horseshoe right (chevrons)
        [8, 16, 8, 0, -1080],       // Underpass dip
        [10, 20, 10, -4.4, 920],    // Double-apex left rise (chevrons)
        [8, 16, 8, 3.4, -760],      // High-speed right drop (chevrons)
        [6, 17, 6, -2.0, -240],     // Final neon strip bend
      ];
  }
}

/**
 * Ensures every placed sprite obeys the exact sprite key allowlist and safe road clearance.
 */
function addSprite(segment, source, offset, minAbsOffset = 1.25) {
  if (!VALID_SPRITES.has(source)) {
    throw new Error(`Invalid sprite key: ${source}`);
  }
  const sign = offset < 0 ? -1 : 1;
  const clamped = Math.max(minAbsOffset, Math.abs(offset)) * sign;
  // Push sprites outward proportionally as the road splits at a fork so nothing clips the tarmac.
  const forkPush = segment.isFork ? segment.forkSplit * 1.15 : 0;
  segment.sprites.push({
    source,
    offset: Number((clamped + sign * forkPush).toFixed(3)),
  });
}

function populateBiomeScenery(segments, biome, rng, forkStartIndex, finishIndex) {
  const id = biome.id;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const isEndZone =
      seg.isStart ||
      seg.isCheckpoint ||
      seg.isFinish ||
      (finishIndex >= 0 && Math.abs(i - finishIndex) <= 3);

    // 1. Automatic chevron warning signs on the outside of sharp curves (|curve| >= 3.2)
    if (
      Math.abs(seg.curve) >= 3.2 &&
      !seg.isFork &&
      !isEndZone &&
      i % 4 === 0
    ) {
      if (seg.curve > 0) {
        addSprite(seg, 'chevron_right', -1.32, 1.25);
      } else {
        addSprite(seg, 'chevron_left', 1.32, 1.25);
      }
    }

    // 2. Clean celebratory framing right along start / finish straight
    if (seg.isStart || seg.isFinish || seg.isCheckpoint) {
      continue;
    }

    // Keep fork approach signage clean
    if (seg.isForkSign) {
      addSprite(seg, 'milepost', -1.35, 1.25);
      addSprite(seg, 'milepost', 1.35, 1.25);
      continue;
    }

    // During active fork split, only put clean framing trees far outside the widened road
    if (seg.isFork) {
      if (i % 6 === 0) {
        if (id === 'beach') {
          addSprite(seg, 'palm_left', -2.0, 1.55);
          addSprite(seg, 'palm_right', 2.0, 1.55);
        } else if (id === 'canyon') {
          addSprite(seg, 'redwood', -2.1, 1.55);
          addSprite(seg, 'redwood', 2.1, 1.55);
        } else if (id === 'riviera') {
          addSprite(seg, 'cypress', -2.0, 1.55);
          addSprite(seg, 'cypress', 2.0, 1.55);
        } else if (id === 'alpine') {
          addSprite(seg, 'pine', -2.1, 1.55);
          addSprite(seg, 'pine', 2.1, 1.55);
        } else {
          addSprite(seg, 'neon_palm_l', -2.0, 1.55);
          addSprite(seg, 'neon_palm_r', 2.0, 1.55);
        }
      }
      continue;
    }

    // Celebratory run-out after the checkered finish line
    if (finishIndex >= 0 && i > finishIndex) {
      if ((i - finishIndex) % 5 === 0) {
        if (id === 'neon') {
          addSprite(seg, 'neon_palm_l', -1.75, 1.55);
          addSprite(seg, 'neon_palm_r', 1.75, 1.55);
          addSprite(seg, 'lamp_left', -1.3, 1.25);
          addSprite(seg, 'lamp_right', 1.3, 1.25);
        } else {
          addSprite(seg, 'palm_left', -1.75, 1.55);
          addSprite(seg, 'palm_right', 1.75, 1.55);
          if ((i - finishIndex) % 10 === 0) {
            addSprite(seg, 'umbrella_coral', -1.38, 1.25);
            addSprite(seg, 'umbrella_teal', 1.38, 1.25);
          }
        }
      }
      continue;
    }

    // Skip duplicating right on top of sharp-curve chevron side
    const leftHasChevron = seg.sprites.some((s) => s.offset < 0);
    const rightHasChevron = seg.sprites.some((s) => s.offset > 0);

    // 3. Regular roadside mileposts along calmer stretches
    if (i > 18 && i % 40 === 0 && !leftHasChevron && !rightHasChevron) {
      addSprite(seg, 'milepost', -1.32, 1.25);
      addSprite(seg, 'milepost', 1.32, 1.25);
    }

    // 4. Periodic billboards (high readability, generous clearance >= 1.75)
    if (
      i >= 28 &&
      i % 34 === 0 &&
      (forkStartIndex < 0 || i < forkStartIndex - 8)
    ) {
      const side = (Math.floor(i / 34) % 2 === 0) ? 1 : -1;
      const blocked = side < 0 ? leftHasChevron : rightHasChevron;
      if (!blocked) {
        const board = pick(rng, biome.sceneryPool.billboards);
        addSprite(seg, board, side * (1.85 + rng() * 0.35), 1.55);
      }
    }

    // 5. Biome-specific rich roadside scenery
    if (id === 'beach') {
      // Left side: lush asymmetric tropical palm clusters & bushes
      if (i % 4 === 0 && rng() < 0.85) {
        addSprite(seg, rng() < 0.72 ? 'palm_left' : 'palm_tall', -(1.58 + rng() * 0.65), 1.55);
      }
      if (i % 7 === 3) {
        addSprite(seg, 'palm_tall', -(2.35 + rng() * 1.4), 1.55);
      }
      if (i % 9 === 2 && !leftHasChevron) {
        addSprite(seg, 'bush_beach', -(1.32 + rng() * 0.35), 1.25);
      }
      // Right side: breezy golden sand beach with umbrellas, occasional leaning palms, sailboats & lighthouse
      if (i % 7 === 1 && rng() < 0.7) {
        addSprite(seg, 'palm_right', 1.66 + rng() * 0.45, 1.55);
      }
      if (i % 10 === 4 && !rightHasChevron) {
        addSprite(seg, rng() < 0.5 ? 'umbrella_coral' : 'umbrella_teal', 1.42 + rng() * 0.45, 1.25);
      }
      if (i % 26 === 10) {
        addSprite(seg, 'sailboat', 3.4 + rng() * 1.4, 2.2);
      }
      if (i === 92 || i === 248) {
        addSprite(seg, 'lighthouse', 2.85, 2.0);
      }
    } else if (id === 'canyon') {
      if (i % 6 === 0) {
        const side = i % 12 === 0 ? -1 : 1;
        addSprite(seg, 'redwood', side * (1.85 + rng() * 0.85), 1.55);
        addSprite(seg, rng() < 0.65 ? 'redwood' : 'mesa_rock', -side * (2.15 + rng() * 1.15), 1.55);
      }
      if (i % 9 === 3 && !leftHasChevron) {
        addSprite(seg, rng() < 0.55 ? 'cactus' : 'boulder', -(1.34 + rng() * 0.35), 1.25);
      }
      if (i % 10 === 7 && !rightHasChevron) {
        addSprite(seg, rng() < 0.5 ? 'bush_green' : 'cactus', 1.36 + rng() * 0.35, 1.25);
      }
      if (i % 15 === 5) {
        const side = rng() < 0.5 ? -1 : 1;
        addSprite(seg, 'mesa_rock', side * (3.1 + rng() * 1.5), 1.55);
      }
    } else if (id === 'riviera') {
      if (i % 7 === 0) {
        addSprite(seg, 'cypress', -(1.78 + rng() * 0.55), 1.55);
        addSprite(seg, rng() < 0.55 ? 'palm_right' : 'cypress', 1.78 + rng() * 0.55, 1.55);
      }
      if (i % 12 === 0 && !leftHasChevron && !rightHasChevron) {
        addSprite(seg, 'lamp_left', -1.32, 1.25);
        addSprite(seg, 'lamp_right', 1.32, 1.25);
      }
      if (i % 24 === 12) {
        addSprite(seg, 'column_arch', -(1.95 + rng() * 0.3), 1.55);
        addSprite(seg, 'column_arch', 1.95 + rng() * 0.3, 1.55);
      }
      if (i % 11 === 4 && !rightHasChevron) {
        addSprite(seg, rng() < 0.5 ? 'umbrella_coral' : 'umbrella_teal', 1.4 + rng() * 0.28, 1.25);
      }
      if (i % 9 === 5 && !leftHasChevron) {
        addSprite(seg, 'bush_green', -(1.32 + rng() * 0.32), 1.25);
      }
      if (i % 13 === 6) {
        addSprite(seg, 'palm_tall', (rng() < 0.5 ? -1 : 1) * (2.6 + rng() * 1.2), 1.55);
      }
    } else if (id === 'alpine') {
      if (i % 4 === 0) {
        addSprite(seg, 'pine', -(1.75 + rng() * 0.75), 1.55);
        addSprite(seg, 'pine', 1.75 + rng() * 0.75, 1.55);
      }
      if (i % 14 === 2 && !leftHasChevron && !rightHasChevron) {
        addSprite(seg, 'lamp_left', -1.32, 1.25);
        addSprite(seg, 'lamp_right', 1.32, 1.25);
      }
      if (i % 9 === 5 && !leftHasChevron) {
        addSprite(seg, rng() < 0.55 ? 'boulder' : 'bush_green', -(1.35 + rng() * 0.35), 1.25);
      }
      if (i % 11 === 7 && !rightHasChevron) {
        addSprite(seg, rng() < 0.5 ? 'boulder' : 'bush_green', 1.35 + rng() * 0.35, 1.25);
      }
      if (i % 7 === 3) {
        const side = rng() < 0.5 ? -1 : 1;
        addSprite(seg, rng() < 0.75 ? 'pine' : 'cypress', side * (2.8 + rng() * 1.3), 1.55);
      }
    } else {
      // Sunset Strip ('neon')
      if (i % 6 === 0) {
        addSprite(seg, 'neon_palm_l', -(1.72 + rng() * 0.35), 1.55);
        addSprite(seg, 'neon_palm_r', 1.72 + rng() * 0.35, 1.55);
      }
      if (i % 10 === 0 && !leftHasChevron && !rightHasChevron) {
        addSprite(seg, 'lamp_left', -1.32, 1.25);
        addSprite(seg, 'lamp_right', 1.32, 1.25);
      }
      if (i % 15 === 7) {
        const side = (Math.floor(i / 15) % 2 === 0) ? -1 : 1;
        addSprite(seg, 'neon_sign', side * (1.82 + rng() * 0.45), 1.55);
      }
      if (i % 28 === 14) {
        addSprite(seg, 'column_arch', -2.05, 1.55);
        addSprite(seg, 'column_arch', 2.05, 1.55);
      }
      if (i % 8 === 3 && rng() < 0.6) {
        addSprite(seg, 'palm_tall', (rng() < 0.5 ? -1 : 1) * (2.75 + rng() * 1.2), 1.55);
      }
    }
  }
}

/**
 * Returns the route progression path from the starting beach stage to `biomeId`.
 * Optional `previousBiomeId` disambiguates the stage 2 branch when querying stage 3.
 */
export function getRoutePath(biomeId, previousBiomeId = null) {
  if (biomeId === 'beach' || !BIOMES[biomeId]) {
    return ['beach'];
  }
  if (biomeId === 'canyon' || biomeId === 'riviera') {
    return ['beach', biomeId];
  }
  const mid =
    previousBiomeId === 'canyon' || previousBiomeId === 'riviera'
      ? previousBiomeId
      : biomeId === 'alpine'
        ? 'canyon'
        : 'riviera';
  return ['beach', mid, biomeId];
}

/**
 * Builds a complete, playable arcade stage for the requested biome.
 * @param {string} biomeId
 * @param {number} stageIndex - 0 (start), 1 (mid), or 2 (final)
 * @param {boolean} isFinalStage - true for final finish-line stage, false for branching fork stage
 */
export function buildStage(biomeId = 'beach', stageIndex = 0, isFinalStage = false) {
  const biome = BIOMES[biomeId] || BIOMES.beach;
  const rng = createRng(hashSeed(`${biome.id}:${stageIndex}:${isFinalStage ? 1 : 0}`));
  const segments = [];

  const targetCount = stageIndex <= 0 ? 420 : stageIndex === 1 ? 460 : 500;
  const forkLength = 65;
  const finishRunout = 42;
  const entryLength = 20;

  let currentY = 0;

  const pushSegment = (curve, y2) => {
    const index = segments.length;
    const y1 = currentY;
    const safeY2 = Number.isFinite(y2) ? y2 : y1;
    const safeCurve = Number.isFinite(curve) ? curve : 0;
    const color =
      Math.floor(index / RUMBLE_LENGTH) % 2
        ? biome.colors.dark
        : biome.colors.light;

    segments.push({
      index,
      p1: {
        world: { x: 0, y: y1, z: index * SEGMENT_LENGTH },
        camera: {},
        screen: {},
      },
      p2: {
        world: { x: 0, y: safeY2, z: (index + 1) * SEGMENT_LENGTH },
        camera: {},
        screen: {},
      },
      curve: safeCurve,
      sprites: [],
      cars: [],
      color,
      fog: biome.fogDensity,
      isFork: false,
      forkSplit: 0,
      isForkSign: false,
      isStart: false,
      isCheckpoint: false,
      isFinish: false,
      biomeId: biome.id,
    });

    currentY = safeY2;
  };

  const addRoad = (enter, hold, leave, curve, hillDelta) => {
    const startY = currentY;
    const endY = startY + hillDelta;
    const total = enter + hold + leave;
    if (total <= 0) return;

    for (let n = 0; n < enter; n++) {
      const t = (n + 1) / total;
      pushSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, t));
    }
    for (let n = 0; n < hold; n++) {
      const t = (enter + n + 1) / total;
      pushSegment(curve, easeInOut(startY, endY, t));
    }
    for (let n = 0; n < leave; n++) {
      const t = (enter + hold + n + 1) / total;
      pushSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, t));
    }
  };

  // 1. Clean launch/entry straight
  addRoad(0, entryLength, 0, 0, 0);

  // 2. Choreographed biome setpieces, scaled gently if needed to match targetCount
  const blueprint = getBiomeBlueprint(biome.id);
  const tailLength = isFinalStage ? finishRunout + 23 : forkLength;
  const desiredCore = Math.max(120, targetCount - entryLength - tailLength);
  const rawCore = blueprint.reduce((sum, s) => sum + s[0] + s[1] + s[2], 0);
  const scale = desiredCore / rawCore;

  let builtCore = 0;
  for (let sIdx = 0; sIdx < blueprint.length; sIdx++) {
    const [rawEnter, rawHold, rawLeave, curve, hillDelta] = blueprint[sIdx];
    let enter = Math.max(4, Math.round(rawEnter * scale));
    let hold = Math.max(6, Math.round(rawHold * scale));
    let leave = Math.max(4, Math.round(rawLeave * scale));

    if (sIdx === blueprint.length - 1) {
      const remaining = desiredCore - builtCore;
      const diff = remaining - (enter + hold + leave);
      hold = Math.max(4, hold + diff);
    }

    // Clamp max per-segment hill slope so crests stay dramatic yet always readable
    const total = enter + hold + leave;
    const maxSafeDelta = total * 40;
    const safeHill = Math.max(-maxSafeDelta, Math.min(maxSafeDelta, hillDelta));

    addRoad(enter, hold, leave, curve, safeHill);
    builtCore += total;
  }

  // 3. Smooth tail: either dramatic fork zone (non-final) or grand finish straight (final)
  let forkStartIndex = -1;
  let forkSignIndex = -1;
  let checkpointIndex = -1;
  let finishIndex = -1;

  if (!isFinalStage) {
    // Reserve exact fork zone and ease elevation softly to a clean plateau
    forkStartIndex = segments.length;
    const settleLen = 14;
    const flatDelta = -Math.max(-420, Math.min(420, currentY * 0.25));
    addRoad(0, settleLen, 0, 0, flatDelta);
    addRoad(0, forkLength - settleLen, 0, 0, 0);

    // Ensure fork zone is visibly splitting from 0 -> 1 across the last ~65 segments
    checkpointIndex = segments.length - 6;
    const splitSpan = Math.max(1, checkpointIndex - forkStartIndex);

    for (let i = forkStartIndex; i < segments.length; i++) {
      const seg = segments[i];
      seg.isFork = true;
      seg.curve = 0;
      const rawT = (i - forkStartIndex) / splitSpan;
      seg.forkSplit = rawT >= 1 ? 1 : easeOut(0, 1, Math.max(0, rawT));
    }

    forkSignIndex = Math.max(0, forkStartIndex - 35);
    segments[forkSignIndex].isForkSign = true;
    segments[checkpointIndex].isCheckpoint = true;
  } else {
    // Straighten softly and lead into checkered finish arch + celebratory run-out
    const leadIn = Math.max(10, targetCount - segments.length - finishRunout);
    const flatDelta = -Math.max(-360, Math.min(360, currentY * 0.2));
    addRoad(0, leadIn, 0, 0, flatDelta);
    finishIndex = segments.length;
    addRoad(0, finishRunout, 0, 0, 0);
    segments[finishIndex].isFinish = true;
  }

  // Mark start arch at segment 12 on stage 0
  const startIndex = stageIndex === 0 && segments.length > 12 ? 12 : -1;
  if (startIndex >= 0) {
    segments[startIndex].isStart = true;
  }

  // Final pass: clamp extreme per-segment elevation kink just in case
  for (let i = 1; i < segments.length; i++) {
    const prev = segments[i - 1];
    const seg = segments[i];
    seg.p1.world.y = prev.p2.world.y;
    const dy = seg.p2.world.y - seg.p1.world.y;
    const maxStep = 65;
    if (Math.abs(dy) > maxStep) {
      seg.p2.world.y = seg.p1.world.y + Math.sign(dy) * maxStep;
    }
  }

  // 4. Populate biome scenery, billboards, chevrons, lamps, and run-out props
  populateBiomeScenery(segments, biome, rng, forkStartIndex, finishIndex);

  const trafficDensity = stageIndex <= 0 ? 14 : stageIndex === 1 ? 19 : 24;

  return {
    biomeId: biome.id,
    biome,
    stageIndex,
    isFinalStage,
    segments,
    segmentCount: segments.length,
    trackLength: segments.length * SEGMENT_LENGTH,
    startIndex,
    forkStartIndex,
    forkSignIndex,
    checkpointIndex,
    finishIndex,
    trafficDensity,
    nextLeft: isFinalStage ? null : biome.nextLeft,
    nextRight: isFinalStage ? null : biome.nextRight,
  };
}
