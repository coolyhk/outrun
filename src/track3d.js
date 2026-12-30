// Continuous C¹ 3D Road Spline, Exact Y-Fork Geometry & Watertight Three.js Mesh Builder
// Pure math (`BIOMES`, `RoadCourse`, `buildStageData`) is 100% Node.js testable with zero DOM/Three.js!

import {
  buildInstancedPropLayers,
  getBiomePropTemplates,
  createAlpineArch,
  createCanyonArch,
  createCliffOverpass,
  createDesertNeonSign,
  createViaductTower,
  createLighthouse,
  createBillboard,
  createChevronSign,
  createOverheadGantry,
  createForkGantry,
  createImpactBarrels,
  createJapaneseSignGantry,
  createTokyoTower,
  createTunnelPortal,
  createShibaTokyoTower,
  createShibaSignGantry,
  createShibuyaSignGantry,
  createAirportSignGantry,
  createFactorySignGantry,
  createAirportControlTower,
  createDaikokuCarMeetRows,
  createYokohamaBayBridge,
  createShutokoFlyover,
  createDaikokuTrussGantry,
  createZojojiTemple,
  createFactoryPipeGantry,
  createCargoFreighter,
  createYokohamaMarineTower,
  createRedBrickWarehouse,
  createYokohamaFerrisWheel,
  createOilTankerShip,
  createHachikoPlaza,
  createShibuyaCenterGaiArch,
  createMeijiJinguGate,
  createNaritaSakurayamaPark,
  createNaritaOmotesandoStreet,
  createNaritasanShinshoji,
  createKasumigasekiTunnelModule,
  createKasumigasekiTrenchStrut,
  createShibuya109Cylinder,
  createShibuyaQFrontHero,
  createShibuyaTsutayaHero,
  createSeibuSkybridgeCorridor,
  createShibuyaScrambleIntersection,
  createShibuyaScrambleSquareSkyscraper,
  createHkHighwayGantry,
  createHkNeonStreetArch,
  createLanghamPlace,
  createHkWaiFungPlaza,
  createHkHsbcMongKok,
  createHkSinoCentre,
  createTstClockTower,
  createHkPeninsulaHotel,
  createHkCulturalCentreAndSpaceMuseum,
  createVictoriaHarbourSkyline,
  createHkColiseum,
  createChtTollPlaza,
  createHkChtPortal,
  createHkPolyUBuilding,
  createHkChtExitInterchange,
  createChtExitBay,
  createSogoCausewayBay,
  createHkHysanPlace,
  createYeeWoCircularBridge,
  createHkDingDingTram,
  createHkFestiveGarland,
  createHkGreenFootbridge,
  createQuarryBayMonsterBuilding,
  createOneIslandEast,
  createCityplazaMall,
  createFireboatGrantham,
  createWanganTollPlaza,
  createWanganTealFlyover,
  createWanganNamcoTower,
  createHkAirportTerminal,
  createNgongPing360,
  createPoLinMonastery,
  createTianTanBuddha,
  createTsingMaTower,
  createHkModernPortal,
  createStonecuttersBridge,
  createContainerYardCluster,
  createHkIccTower,
  createWhcTollPlaza,
  createWhcPortal,
  createShunTakCentre,
  createWesternMarket,
  createBlakeGarden,
  createCwbTunnelPortal,
  createNamCheongArchFootbridge,
  createVWalkCullinanWest,
  createOlympianCity,
  createHkTunnelFeature,
} from './models.js?v=20261230a';

export const STEP = 4.0;               // meters per spline node
export const STAGE_LEN = 3600.0;       // meters per stage (1.8x, ~45-55s/stage, 900 steps)
export const BASE_HALF_W = 9.0;        // 18m total width -> 4 generous 4.5m lanes
export const FORK_WIDEN_START = 3240;  // 120m widen: [3240, 3360]
export const FORK_SPLIT_START = 3360;  // 240m split: [3360, 3600]
export const FORK_COMMIT_S = 3392;     // commit branch seamlessly BEFORE gore barrels!
export const CHECKPOINT_LOCAL_S = 3592;
export const FINISH_LOCAL_S = 3400;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

// Complete 5-Stage Branching Grand Prix Route Graph:
// Stage 1: Coconut Beach -> Fork 1: Redwood Canyon (L) | Palm Riviera (R)
// -> Stage 3 (Converge): Golden Cliffside -> Fork 2: Mirage Desert (L) | Bayfront Viaduct (R)
// -> Stage 5 (Finale): Sunset Strip
export const BIOMES = {
  beach: {
    id: 'beach',
    name: 'Coconut Beach',
    shortName: 'BEACH',
    timeBonus: 52,
    coastal: true,
    seaDrop: 2.4,
    sky: {
      top: 0x0966c8,
      mid: 0x38b6ff,
      horizon: 0xccefff,
      sunColor: 0xfff6c2,
      sunElev: 0.34,
      sunAzim: 0.36,
      stars: 0.0,
    },
    fogColor: 0xbfeaff,
    fogNear: 140,
    fogFar: 520,
    groundColor: 0x3ca652,
    shoulderColor: 0xf2d288,
    hillAmp: 1.0,
    sunIntensity: 1.9,
    hemiSky: 0x8ad8ff,
    hemiGround: 0x4b7f42,
    ambient: 0.65,
    nextLeft: 'canyon',
    nextRight: 'riviera',
    nextStage: null,
  },
  canyon: {
    id: 'canyon',
    name: 'Redwood Canyon',
    shortName: 'CANYON',
    timeBonus: 52,
    coastal: false,
    sky: {
      top: 0x205b9e,
      mid: 0xe6894b,
      horizon: 0xffd089,
      sunColor: 0xfff0b5,
      sunElev: 0.24,
      sunAzim: -0.25,
      stars: 0.05,
    },
    fogColor: 0xf2b980,
    fogNear: 130,
    fogFar: 490,
    groundColor: 0xc47341,
    shoulderColor: 0xdca56a,
    hillAmp: 1.85,
    sunIntensity: 1.85,
    hemiSky: 0xffc692,
    hemiGround: 0x7d4222,
    ambient: 0.6,
    nextLeft: 'alpine',
    nextRight: 'cliffside',
    nextStage: null,
  },
  riviera: {
    id: 'riviera',
    name: 'Palm Riviera',
    shortName: 'RIVIERA',
    timeBonus: 52,
    coastal: true,
    seaDrop: 2.4,
    sky: {
      top: 0x1f59a6,
      mid: 0xff9670,
      horizon: 0xffe0b2,
      sunColor: 0xfff2ba,
      sunElev: 0.26,
      sunAzim: 0.42,
      stars: 0.05,
    },
    fogColor: 0xffd2b3,
    fogNear: 135,
    fogFar: 500,
    groundColor: 0x4f9e5e,
    shoulderColor: 0xf0d29c,
    hillAmp: 1.15,
    sunIntensity: 1.85,
    hemiSky: 0xffcba4,
    hemiGround: 0x4c6e44,
    ambient: 0.62,
    nextLeft: 'cliffside',
    nextRight: 'causeway',
    nextStage: null,
  },
  cliffside: {
    id: 'cliffside',
    name: 'Golden Cliffside',
    shortName: 'CLIFFSIDE',
    timeBonus: 50,
    coastal: true,
    isCliff: true,
    seaDrop: 7.5,
    sky: {
      top: 0x181f54,
      mid: 0xd44a38,
      horizon: 0xffa652,
      sunColor: 0xffdf94,
      sunElev: 0.14,
      sunAzim: 0.22,
      stars: 0.25,
    },
    fogColor: 0xe68452,
    fogNear: 130,
    fogFar: 500,
    groundColor: 0x9b543c,
    shoulderColor: 0xc29e7d,
    hillAmp: 2.05,
    sunIntensity: 1.9,
    hemiSky: 0xff9d6c,
    hemiGround: 0x5c3024,
    ambient: 0.58,
    nextLeft: 'desert',
    nextRight: 'viaduct',
    nextStage: null,
  },
  desert: {
    id: 'desert',
    name: 'Mirage Desert',
    shortName: 'DESERT',
    timeBonus: 48,
    coastal: false,
    sky: {
      top: 0x120f3c,
      mid: 0x762b78,
      horizon: 0xf27b72,
      sunColor: 0xffc688,
      sunElev: 0.06,
      sunAzim: -0.16,
      stars: 0.68,
    },
    fogColor: 0xa84d72,
    fogNear: 125,
    fogFar: 480,
    groundColor: 0x9a644e,
    shoulderColor: 0xc99672,
    hillAmp: 0.65,
    sunIntensity: 1.5,
    hemiSky: 0xc76ca0,
    hemiGround: 0x4e2d2c,
    ambient: 0.56,
    nextLeft: null,
    nextRight: null,
    nextStage: 'neon',
  },
  viaduct: {
    id: 'viaduct',
    name: 'Bayfront Viaduct',
    shortName: 'VIADUCT',
    timeBonus: 48,
    coastal: true,
    isViaduct: true,
    seaDrop: 12.0,
    sky: {
      top: 0x0a1438,
      mid: 0x2d3b74,
      horizon: 0xe07a68,
      sunColor: 0xffc882,
      sunElev: 0.05,
      sunAzim: 0.18,
      stars: 0.72,
    },
    fogColor: 0x544b74,
    fogNear: 125,
    fogFar: 480,
    groundColor: 0x262c3d,
    shoulderColor: 0x707b8f,
    hillAmp: 0.2,
    sunIntensity: 1.45,
    hemiSky: 0x7a8ec8,
    hemiGround: 0x1e2840,
    ambient: 0.58,
    nextLeft: null,
    nextRight: null,
    nextStage: 'neon',
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Pass',
    shortName: 'ALPINE',
    timeBonus: 50,
    coastal: false,
    sky: {
      top: 0x1a2858,
      mid: 0x7a5078,
      horizon: 0xf6b876,
      sunColor: 0xffe49e,
      sunElev: 0.15,
      sunAzim: -0.14,
      stars: 0.28,
    },
    fogColor: 0xdca57c,
    fogNear: 125,
    fogFar: 490,
    groundColor: 0x56646e,
    shoulderColor: 0xb7bcc4,
    hillAmp: 2.35,
    sunIntensity: 2.0,
    hemiSky: 0xffc896,
    hemiGround: 0x3b4844,
    ambient: 0.58,
    nextLeft: 'desert',
    nextRight: 'viaduct',
    nextStage: null,
  },
  causeway: {
    id: 'causeway',
    name: 'Coral Causeway',
    shortName: 'CAUSEWAY',
    timeBonus: 50,
    coastal: true,
    isCauseway: true,
    seaDrop: 1.9,
    sky: {
      top: 0x1c2c66,
      mid: 0xe06872,
      horizon: 0xffb88c,
      sunColor: 0xffe6a6,
      sunElev: 0.13,
      sunAzim: 0.28,
      stars: 0.22,
    },
    fogColor: 0xf4a088,
    fogNear: 135,
    fogFar: 510,
    groundColor: 0xe5c49c,
    shoulderColor: 0xf2dfc2,
    hillAmp: 0.35,
    sunIntensity: 2.1,
    hemiSky: 0xffb89c,
    hemiGround: 0x406c78,
    ambient: 0.60,
    nextLeft: 'desert',
    nextRight: 'viaduct',
    nextStage: null,
  },
  neon: {
    id: 'neon',
    name: 'Sunset Strip',
    shortName: 'STRIP',
    timeBonus: 46,
    coastal: false,
    sky: {
      top: 0x06081a,
      mid: 0x34134e,
      horizon: 0xb8385c,
      sunColor: 0xffa852,
      sunElev: -0.05,
      sunAzim: -0.04,
      stars: 1.0,
    },
    fogColor: 0x2a143a,
    fogNear: 115,
    fogFar: 460,
    groundColor: 0x1d1f33,
    shoulderColor: 0x454a60,
    hillAmp: 0.72,
    sunIntensity: 1.15,
    hemiSky: 0x7c48a8,
    hemiGround: 0x1a1a32,
    ambient: 0.58,
    nextLeft: null,
    nextRight: null,
    nextStage: null,
  },
  tokyo_c1: {
    id: 'tokyo_c1',
    name: 'Tokyo C1 Loop',
    shortName: 'C1 LOOP',
    timeBonus: 44,
    coastal: false,
    isTokyoC1: true,
    sky: {
      top: 0x4aa4d8,
      mid: 0x94c8e6,
      horizon: 0xdbe4ec,
      sunColor: 0xfff8e8,
      sunElev: 0.34,
      sunAzim: 0.24,
      stars: 0.0,
    },
    fogColor: 0xc6d3de,
    fogNear: 165,
    fogFar: 640,
    groundColor: 0x56606c,
    shoulderColor: 0x8e96a0,
    hillAmp: 0.15,
    sunIntensity: 2.25,
    hemiSky: 0xd8ecfc,
    hemiGround: 0x4d5664,
    ambient: 0.48,
    nextLeft: 'shibuya',
    nextRight: 'tokyo_tower',
    nextStage: null,
  },
  shibuya: {
    id: 'shibuya',
    name: 'Shibuya Crossing',
    shortName: 'SHIBUYA',
    timeBonus: 44,
    coastal: false,
    isShibuya: true,
    sky: {
      top: 0x2c6eb8,
      mid: 0x629cd8,
      horizon: 0xd2dce8,
      sunColor: 0xfff0d4,
      sunElev: 0.20,
      sunAzim: 0.18,
      stars: 0.0,
    },
    fogColor: 0xb0c2d8,
    fogNear: 155,
    fogFar: 600,
    groundColor: 0x4a5260,
    shoulderColor: 0x8a92a0,
    hillAmp: 0.0,
    sunIntensity: 1.85,
    hemiSky: 0xbcd4f5,
    hemiGround: 0x444c5e,
    ambient: 0.46,
    nextLeft: 'airport',
    nextRight: 'factory',
    nextStage: null,
  },
  tokyo_tower: {
    id: 'tokyo_tower',
    name: 'Tokyo Tower',
    shortName: 'TOKYO TWR',
    timeBonus: 44,
    coastal: false,
    isTokyoTower: true,
    sky: {
      top: 0x4298d0,
      mid: 0x8cc2e2,
      horizon: 0xdfe6ec,
      sunColor: 0xfff2d6,
      sunElev: 0.28,
      sunAzim: 0.16,
      stars: 0.0,
    },
    fogColor: 0xc8d4de,
    fogNear: 165,
    fogFar: 640,
    groundColor: 0x525c68,
    shoulderColor: 0x8c949e,
    hillAmp: 0.10,
    sunIntensity: 2.20,
    hemiSky: 0xd4eaf8,
    hemiGround: 0x4c5460,
    ambient: 0.46,
    nextLeft: 'airport',
    nextRight: 'factory',
    nextStage: null,
  },
  airport: {
    id: 'airport',
    name: 'C1 Airport Route',
    shortName: 'AIRPORT',
    timeBonus: 42,
    coastal: true,
    isAirport: true,
    seaDrop: 4.5,
    sky: {
      top: 0x48a0d6,
      mid: 0x92c8e6,
      horizon: 0xd8e4ee,
      sunColor: 0xfff8e6,
      sunElev: 0.30,
      sunAzim: 0.22,
      stars: 0.0,
    },
    fogColor: 0xc2d2e0,
    fogNear: 165,
    fogFar: 640,
    groundColor: 0x54606c,
    shoulderColor: 0x8a929e,
    hillAmp: 0.0,
    sunIntensity: 2.18,
    hemiSky: 0xd4eafc,
    hemiGround: 0x4c5868,
    ambient: 0.46,
    nextLeft: 'harbor_tunnel',
    nextRight: 'daikoku',
    nextStage: null,
  },
  factory: {
    id: 'factory',
    name: 'Yokohama Factory',
    shortName: 'FACTORY',
    timeBonus: 42,
    coastal: true,
    isFactory: true,
    seaDrop: 4.5,
    sky: {
      top: 0x4e9ec8,
      mid: 0x8eb8d0,
      horizon: 0xcfd9e0,
      sunColor: 0xfff5e0,
      sunElev: 0.26,
      sunAzim: 0.20,
      stars: 0.0,
    },
    fogColor: 0xbcc8d2,
    fogNear: 160,
    fogFar: 620,
    groundColor: 0x565e68,
    shoulderColor: 0x88909a,
    hillAmp: 0.0,
    sunIntensity: 2.15,
    hemiSky: 0xcce2f0,
    hemiGround: 0x4a525c,
    ambient: 0.46,
    nextLeft: 'harbor_tunnel',
    nextRight: 'daikoku',
    nextStage: null,
  },
  harbor_tunnel: {
    id: 'harbor_tunnel',
    name: 'Harbor Tunnel',
    shortName: 'TUNNEL',
    timeBonus: 44,
    coastal: false,
    isTunnel: true,
    sky: {
      top: 0x06070c,
      mid: 0x10121a,
      horizon: 0x1c1922,
      sunColor: 0xffb864,
      sunElev: -0.18,
      sunAzim: 0.0,
      stars: 0.0,
    },
    fogColor: 0x16141a,
    fogNear: 75,
    fogFar: 320,
    groundColor: 0x1a1d24,
    shoulderColor: 0x626874,
    hillAmp: 0.0,
    sunIntensity: 0.35,
    hemiSky: 0xffc688,
    hemiGround: 0x262830,
    ambient: 0.42,
    nextLeft: null,
    nextRight: null,
    nextStage: 'tokyo_port',
  },
  daikoku: {
    id: 'daikoku',
    name: 'Daikoku PA',
    shortName: 'DAIKOKU PA',
    timeBonus: 44,
    coastal: true,
    isDaikoku: true,
    seaDrop: 5.5,
    sky: {
      top: 0x2b6cb4,
      mid: 0x80a6cc,
      horizon: 0xf8cfa0,
      sunColor: 0xfff2be,
      sunElev: 0.14,
      sunAzim: 0.12,
      stars: 0.0,
    },
    fogColor: 0xdca888,
    fogNear: 150,
    fogFar: 600,
    groundColor: 0x4c525e,
    shoulderColor: 0x868e9a,
    hillAmp: 0.0,
    sunIntensity: 2.25,
    hemiSky: 0xf4d4b0,
    hemiGround: 0x464e5c,
    ambient: 0.42,
    nextLeft: null,
    nextRight: null,
    nextStage: 'tokyo_port',
  },
  tokyo_port: {
    id: 'tokyo_port',
    name: 'Tokyo Port',
    shortName: 'TOKYO PORT',
    timeBonus: 40,
    coastal: true,
    isPort: true,
    seaDrop: 4.5,
    sky: {
      top: 0x46a0d6,
      mid: 0x90c6e4,
      horizon: 0xd8e4ee,
      sunColor: 0xfff6e2,
      sunElev: 0.28,
      sunAzim: 0.24,
      stars: 0.0,
    },
    fogColor: 0xc2d2e0,
    fogNear: 165,
    fogFar: 640,
    groundColor: 0x56606c,
    shoulderColor: 0x8c94a0,
    hillAmp: 0.25,
    sunIntensity: 2.22,
    hemiSky: 0xd4eafc,
    hemiGround: 0x4c5666,
    ambient: 0.46,
    nextLeft: null,
    nextRight: null,
    nextStage: null,
  },
  // ==================== HONG KONG EXPRESS (6-STAGE LINEAR ROUTE) ====================
  hk_mongkok: {
    id: 'hk_mongkok',
    name: 'Mong Kok',
    shortName: 'MONG KOK',
    timeBonus: 44,
    coastal: false,
    isHk: true,
    isHkCity: true,
    sky: {
      top: 0x07102c,
      mid: 0x162452,
      horizon: 0x3b2c66,
      sunColor: 0xff6e9c,
      sunElev: -0.08,
      sunAzim: 0.14,
      stars: 0.55,
    },
    fogColor: 0x1b1f42,
    fogNear: 115,
    fogFar: 465,
    groundColor: 0x1b1f2c,
    shoulderColor: 0x626b7a,
    hillAmp: 0.0,
    sunIntensity: 1.15,
    hemiSky: 0x7a88d8,
    hemiGround: 0x262236,
    ambient: 0.40,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_tst',
  },
  hk_tst: {
    id: 'hk_tst',
    name: 'Tsim Sha Tsui',
    shortName: 'TST',
    timeBonus: 44,
    coastal: true,
    isHk: true,
    isHkTst: true,
    seaDrop: 4.0,
    sky: {
      top: 0x051234,
      mid: 0x102860,
      horizon: 0x2c4b86,
      sunColor: 0x9cd6ff,
      sunElev: -0.08,
      sunAzim: 0.16,
      stars: 0.72,
    },
    fogColor: 0x14264e,
    fogNear: 120,
    fogFar: 490,
    groundColor: 0x1c2230,
    shoulderColor: 0x687282,
    hillAmp: 0.0,
    sunIntensity: 1.16,
    hemiSky: 0x6c96e6,
    hemiGround: 0x202638,
    ambient: 0.40,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_cht',
  },
  hk_cht: {
    id: 'hk_cht',
    name: 'Cross-Harbour Tunnel',
    shortName: 'HUNG HOM CHT',
    timeBonus: 44,
    coastal: false,
    isHk: true,
    isTunnel: true,
    isHkCht: true,
    sky: {
      top: 0x060a18,
      mid: 0x12182c,
      horizon: 0x24263c,
      sunColor: 0xffc670,
      sunElev: -0.14,
      sunAzim: 0.0,
      stars: 0.30,
    },
    fogColor: 0x161822,
    fogNear: 85,
    fogFar: 350,
    groundColor: 0x1b1e28,
    shoulderColor: 0x666e7c,
    hillAmp: 0.0,
    sunIntensity: 0.75,
    hemiSky: 0xdce6f5,
    hemiGround: 0x262a34,
    ambient: 0.46,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_cwb',
  },
  hk_cwb: {
    id: 'hk_cwb',
    name: 'Causeway Bay',
    shortName: 'CAUSEWAY BAY',
    timeBonus: 44,
    coastal: false,
    isHk: true,
    isHkCity: true,
    isHkCwb: true,
    sky: {
      top: 0x07163e,
      mid: 0x142e72,
      horizon: 0x354a92,
      sunColor: 0xff82d0,
      sunElev: -0.07,
      sunAzim: 0.14,
      stars: 0.42,
    },
    fogColor: 0x182654,
    fogNear: 115,
    fogFar: 470,
    groundColor: 0x1c2130,
    shoulderColor: 0x6a7484,
    hillAmp: 0.0,
    sunIntensity: 1.22,
    hemiSky: 0x769ae8,
    hemiGround: 0x26243a,
    ambient: 0.42,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_iec',
  },
  hk_iec: {
    id: 'hk_iec',
    name: 'Island Eastern Corridor',
    shortName: 'EAST CORRIDOR',
    timeBonus: 42,
    coastal: true,
    isHk: true,
    isHkIec: true,
    seaDrop: 10.5,
    sky: {
      top: 0x0d163c,
      mid: 0x352c68,
      horizon: 0xa8527a,
      sunColor: 0xffb868,
      sunElev: -0.02,
      sunAzim: 0.22,
      stars: 0.45,
    },
    fogColor: 0x322b58,
    fogNear: 125,
    fogFar: 500,
    groundColor: 0x202634,
    shoulderColor: 0x6c7584,
    hillAmp: 0.0,
    sunIntensity: 1.42,
    hemiSky: 0x8d88cc,
    hemiGround: 0x242838,
    ambient: 0.38,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_taikoo',
  },
  hk_taikoo: {
    id: 'hk_taikoo',
    name: 'Taikoo Shing',
    shortName: 'TAIKOO SHING',
    timeBonus: 40,
    coastal: true,
    isHk: true,
    isHkTaikoo: true,
    seaDrop: 4.5,
    sky: {
      top: 0x1c2c62,
      mid: 0x7c4a72,
      horizon: 0xffa652,
      sunColor: 0xffe48c,
      sunElev: 0.08,
      sunAzim: 0.14,
      stars: 0.10,
    },
    fogColor: 0xd4845a,
    fogNear: 128,
    fogFar: 530,
    groundColor: 0x262c38,
    shoulderColor: 0x747c8a,
    hillAmp: 0.0,
    sunIntensity: 2.15,
    hemiSky: 0xffbe80,
    hemiGround: 0x2c3040,
    ambient: 0.36,
    nextLeft: null,
    nextRight: null,
    nextStage: null,
  },
  // --- Hong Kong West / Lantau Express (7-stage linear route terminating at existing hk_taikoo) ---
  hk_lantau: {
    id: 'hk_lantau',
    name: 'Lantau Island',
    shortName: 'LANTAU ISLAND',
    timeBonus: 44,
    coastal: true,
    isHk: true,
    isHkLantau: true,
    seaDrop: 4.0,
    sky: {
      top: 0x1e60b8,
      mid: 0x5ca4e6,
      horizon: 0xd8ecf8,
      sunColor: 0xfff6dc,
      sunElev: 0.36,
      sunAzim: -0.26,
      stars: 0.0,
    },
    fogColor: 0xb8d6ee,
    fogNear: 155,
    fogFar: 620,
    groundColor: 0x3b6e3e,
    shoulderColor: 0xa4adb8,
    hillAmp: 2.2,
    sunIntensity: 2.45,
    hemiSky: 0x9ad0ff,
    hemiGround: 0x385838,
    ambient: 0.44,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_tsingyi',
  },
  hk_tsingyi: {
    id: 'hk_tsingyi',
    name: 'Tsing Yi · Tsing Ma',
    shortName: 'TSING MA',
    timeBonus: 44,
    coastal: true,
    isHk: true,
    isHkTsingYi: true,
    seaDrop: 18.0,
    sky: {
      top: 0x2058a8,
      mid: 0x6298dc,
      horizon: 0xf4dcbe,
      sunColor: 0xffefd0,
      sunElev: 0.24,
      sunAzim: 0.22,
      stars: 0.0,
    },
    fogColor: 0xbcd0e4,
    fogNear: 155,
    fogFar: 640,
    groundColor: 0x3a5d3d,
    shoulderColor: 0x96a0ae,
    hillAmp: 1.6,
    sunIntensity: 2.38,
    hemiSky: 0xa8d0ff,
    hemiGround: 0x364454,
    ambient: 0.44,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_route3',
  },
  hk_route3: {
    id: 'hk_route3',
    name: 'Route 3 · Tsing Kwai',
    shortName: 'ROUTE 3',
    timeBonus: 44,
    coastal: true,
    isHk: true,
    isHkRoute3: true,
    seaDrop: 8.5,
    sky: {
      top: 0x234c8f,
      mid: 0x6e88be,
      horizon: 0xf2c89c,
      sunColor: 0xffdfb0,
      sunElev: 0.17,
      sunAzim: -0.18,
      stars: 0.0,
    },
    fogColor: 0xc2b8bc,
    fogNear: 140,
    fogFar: 560,
    groundColor: 0x424a56,
    shoulderColor: 0x86909e,
    hillAmp: 0.0,
    sunIntensity: 2.24,
    hemiSky: 0xbac8e8,
    hemiGround: 0x383c48,
    ambient: 0.42,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_whc',
  },
  hk_whc: {
    id: 'hk_whc',
    name: 'Western Harbour Crossing',
    shortName: 'WEST HARBOUR',
    timeBonus: 44,
    coastal: false,
    isHk: true,
    isTunnel: true,
    isHkWhc: true,
    sky: {
      top: 0x101c3c,
      mid: 0x344672,
      horizon: 0xb87a68,
      sunColor: 0xffb874,
      sunElev: 0.06,
      sunAzim: -0.10,
      stars: 0.22,
    },
    fogColor: 0x202836,
    fogNear: 95,
    fogFar: 380,
    groundColor: 0x202630,
    shoulderColor: 0x727c8c,
    hillAmp: 0.0,
    sunIntensity: 1.05,
    hemiSky: 0xc8daf0,
    hemiGround: 0x28303e,
    ambient: 0.48,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_sheungwan',
  },
  hk_sheungwan: {
    id: 'hk_sheungwan',
    name: 'Sheung Wan',
    shortName: 'SHEUNG WAN',
    timeBonus: 44,
    coastal: true,
    isHk: true,
    isHkSheungWan: true,
    seaDrop: 3.8,
    sky: {
      top: 0x121f48,
      mid: 0x3a3e6c,
      horizon: 0xe6926c,
      sunColor: 0xffc688,
      sunElev: 0.09,
      sunAzim: 0.16,
      stars: 0.18,
    },
    fogColor: 0x5c5472,
    fogNear: 120,
    fogFar: 500,
    groundColor: 0x282e3c,
    shoulderColor: 0x6e7888,
    hillAmp: 0.0,
    sunIntensity: 1.75,
    hemiSky: 0xaab4e8,
    hemiGround: 0x2a2e3e,
    ambient: 0.42,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_cwb_tunnel',
  },
  hk_cwb_tunnel: {
    id: 'hk_cwb_tunnel',
    name: 'Wan Chai Bypass Tunnel',
    shortName: 'CWB BYPASS',
    timeBonus: 42,
    coastal: false,
    isHk: true,
    isTunnel: true,
    isHkCwbTunnel: true,
    sky: {
      top: 0x122248,
      mid: 0x424a78,
      horizon: 0xee9c68,
      sunColor: 0xffd088,
      sunElev: 0.07,
      sunAzim: 0.12,
      stars: 0.16,
    },
    fogColor: 0x24303e,
    fogNear: 100,
    fogFar: 400,
    groundColor: 0x202832,
    shoulderColor: 0x768290,
    hillAmp: 0.0,
    sunIntensity: 1.0,
    hemiSky: 0xd8eef8,
    hemiGround: 0x2c3644,
    ambient: 0.50,
    nextLeft: null,
    nextRight: null,
    nextStage: 'hk_taikoo',
  },
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Cosine-eased stage profile generator (guaranteed zero curvature/slope kinks across 3.8km!)
function createStageProfile(biomeId, stageIndex, isFinal, hasFork) {
  const rng = makeRng(biomeId.charCodeAt(0) * 9973 + biomeId.charCodeAt(biomeId.length - 1) * 419 + stageIndex * 313 + 86);
  const segs = [];

  const push = (len, curv, slope) => {
    const start = segs.length ? segs[segs.length - 1].end : 0;
    segs.push({ start, end: start + len, curv, slope });
  };

  // Bespoke Cross-Harbour Tunnel (hk_cht) elevation & curve profile:
  // Steep downhill plunge into the submerged tunnel (-0.084), sweeping underwater seabed bore,
  // steep uphill climb bursting out onto HK Island (+0.084), and curved exit ramp toward Causeway Bay!
  if (biomeId === 'hk_cht') {
    push(300, 0, -0.012);          // 0..300m (0..8.3%): Hung Hom Coliseum & Toll Plaza approach
    push(780, 0.0008, -0.084);     // 300..1080m (8.3..30%): Dramatic steep downhill dive through portal into harbour!
    push(480, 0.0022, -0.010);     // 1080..1560m: Deep underwater right sweep
    push(520, -0.0024, 0.006);     // 1560..2080m: Deep underwater left sweep
    push(420, 0.0018, 0.012);      // 2080..2500m: Deep underwater right sweep
    push(680, -0.0010, 0.084);     // 2500..3180m (69.4..88.3%): Steep uphill climb out of HK Island exit portal!
    push(280, -0.0036, 0.010);     // 3180..3460m (88.3..96.1%): Sweeping Gloucester Rd / Canal Rd Flyover ramp to Causeway Bay!
    push(STAGE_LEN - 3460, 0, 0);  // 3460..3600m: Clean alignment into Stage 4 Causeway Bay
    return (localS) => {
      for (const seg of segs) {
        if (localS >= seg.start && localS <= seg.end) {
          const span = Math.max(1, seg.end - seg.start);
          const t = (localS - seg.start) / span;
          const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
          return {
            curvature: clamp(seg.curv * env, -0.0082, 0.0082),
            slope: clamp(seg.slope * env, -0.088, 0.088),
          };
        }
      }
      return { curvature: 0, slope: 0 };
    };
  }

  // Bespoke Island Eastern Corridor (hk_iec) elevation & curve profile:
  // Dramatic upslope climbing from Causeway Bay onto the high elevated marine viaduct (+14.5m -> ~25m over harbour!),
  // sweeping high-altitude expressway curves above Victoria Harbour & North Point, and downslope descending before Taikoo Shing!
  if (biomeId === 'hk_iec') {
    push(140, 0, 0);               // 0..140m (0..3.9%): Clean entry from Causeway Bay
    push(560, 0.0014, 0.052);      // 140..700m (3.9..19.4%): Dramatic upslope climbing +14.5m onto elevated IEC viaduct!
    push(520, -0.0028, 0.006);     // 700..1220m: High coastal sweep past Causeway Bay Typhoon Shelter / Fortress Hill
    push(580, 0.0032, -0.004);     // 1220..1800m: High sweeping viaduct above North Point piers & blue noise barriers
    push(540, -0.0026, 0.005);     // 1800..2340m: Elevated marine viaduct passing Quarry Bay Monster Building
    push(520, 0.0024, -0.005);     // 2340..2860m: High harbourfront sweep approaching Taikoo Shing
    push(580, -0.0016, -0.050);    // 2860..3440m (79.4..95.6%): Dramatic downslope descending ~14.5m off the IEC viaduct!
    push(STAGE_LEN - 3440, 0, 0);  // 3440..3600m: Level alignment into Stage 6 Taikoo Shing
    return (localS) => {
      for (const seg of segs) {
        if (localS >= seg.start && localS <= seg.end) {
          const span = Math.max(1, seg.end - seg.start);
          const t = (localS - seg.start) / span;
          const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
          return {
            curvature: clamp(seg.curv * env, -0.0082, 0.0082),
            slope: clamp(seg.slope * env, -0.088, 0.088),
          };
        }
      }
      return { curvature: 0, slope: 0 };
    };
  }

  // Bespoke Tsing Ma Bridge & Cheung Tsing Tunnel Approach (hk_tsingyi):
  // Steep climb (+18m) onto the soaring double-deck suspension viaduct, high panoramic Ma Wan Channel sweep,
  // descent through Tsing Yi Northwestern Interchange into the Cheung Tsing Tunnel west portal (88..100%).
  if (biomeId === 'hk_tsingyi') {
    push(100, 0, 0);               // 0..100m: Level approach from Lantau Link / North Lantau Highway
    push(380, 0.0008, 0.072);      // 100..480m: Climb ~14m onto Tsing Ma Bridge deck
    push(1960, -0.0004, 0.004);    // 480..2440m (13.3..67.8%): Soaring straight-sweeping Tsing Ma main span & back-stays
    push(540, 0.0018, -0.022);     // 2440..2980m: Tsing Yi hillside curve toward Northwestern Interchange
    push(480, 0.0008, -0.014);     // 2980..3460m (82.8..96.1%): Approach & entry into Cheung Tsing Tunnel west portal
    push(STAGE_LEN - 3460, 0, 0);  // 3460..3600m: Level bore alignment into Stage 3 Route 3
    return (localS) => {
      for (const seg of segs) {
        if (localS >= seg.start && localS <= seg.end) {
          const span = Math.max(1, seg.end - seg.start);
          const t = (localS - seg.start) / span;
          const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
          return {
            curvature: clamp(seg.curv * env, -0.0082, 0.0082),
            slope: clamp(seg.slope * env, -0.088, 0.088),
          };
        }
      }
      return { curvature: 0, slope: 0 };
    };
  }

  // Bespoke Route 3 / Tsing Kwai Highway (hk_route3):
  // Emerges from Cheung Tsing Tunnel east portal (0..24%), climbs smoothly onto elevated Cheung Tsing Bridge &
  // Tsing Kwai viaduct above Kwai Chung Container Terminals (+10m), descending cleanly toward West Kowloon.
  if (biomeId === 'hk_route3') {
    push(840, 0.0006, 0.012);      // 0..840m (0..23.3%): Cheung Tsing Tunnel east bore emerging to daylight
    push(460, -0.0012, 0.044);     // 840..1300m: Climb onto Cheung Tsing Bridge & Rambler Channel viaduct
    push(1480, 0.0016, 0.002);     // 1300..2780m: High viaduct flanking Kwai Chung container terminals & Stonecutters view
    push(620, -0.0018, -0.036);    // 2780..3400m: Smooth descent toward West Kowloon Toll Plaza
    push(STAGE_LEN - 3400, 0, 0);  // 3400..3600m: Clean alignment into Stage 4 WHC
    return (localS) => {
      for (const seg of segs) {
        if (localS >= seg.start && localS <= seg.end) {
          const span = Math.max(1, seg.end - seg.start);
          const t = (localS - seg.start) / span;
          const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
          return {
            curvature: clamp(seg.curv * env, -0.0082, 0.0082),
            slope: clamp(seg.slope * env, -0.088, 0.088),
          };
        }
      }
      return { curvature: 0, slope: 0 };
    };
  }

  // Bespoke Western Harbour Crossing (hk_whc):
  // West Kowloon ICC & Toll Plaza (0..16%), steep plunge (-0.082) into 2.2km modern immersed tube bore (16..84%),
  // steep climb (+0.082) bursting out at Sai Ying Pun / Central-Western toward Sheung Wan.
  if (biomeId === 'hk_whc') {
    push(340, 0, -0.010);          // 0..340m (0..9.4%): ICC backdrop & West Kowloon Toll Plaza
    push(740, 0.0007, -0.082);     // 340..1080m: Steep dive through WHC portal beneath Victoria Harbour
    push(480, -0.0016, -0.008);    // 1080..1560m: Deep immersed tube sweep
    push(560, 0.0018, 0.006);      // 1560..2120m: Mid-harbour tube curve
    push(380, -0.0012, 0.010);     // 2120..2500m: Harbour rise transition
    push(680, 0.0008, 0.082);      // 2500..3180m: Steep climb out of Sai Ying Pun portal
    push(260, 0.0018, 0.004);      // 3180..3440m: Connaught Rd West ramp into Sheung Wan
    push(STAGE_LEN - 3440, 0, 0);
    return (localS) => {
      for (const seg of segs) {
        if (localS >= seg.start && localS <= seg.end) {
          const span = Math.max(1, seg.end - seg.start);
          const t = (localS - seg.start) / span;
          const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
          return {
            curvature: clamp(seg.curv * env, -0.0082, 0.0082),
            slope: clamp(seg.slope * env, -0.088, 0.088),
          };
        }
      }
      return { curvature: 0, slope: 0 };
    };
  }

  // Bespoke Central–Wan Chai Bypass Tunnel (hk_cwb_tunnel):
  // Rumsey St portal (0..11%), modern flat VE-lined bore curving smoothly under Central/Wan Chai harbourfront (11..85%),
  // emerging out past North Point "Urban Floating Oasis" green-roofed portal toward Taikoo Shing!
  if (biomeId === 'hk_cwb_tunnel') {
    push(260, 0, -0.012);          // 0..260m: Central Rumsey St portal approach
    push(540, 0.0010, -0.056);     // 260..800m: Smooth dive beneath Central harbourfront
    push(660, -0.0018, -0.004);    // 800..1460m: Fast modern flat VE/teal bore curve
    push(680, 0.0018, 0.004);      // 1460..2140m: Wan Chai bypass S-curve
    push(520, -0.0014, 0.008);     // 2140..2660m: Causeway Bay Typhoon Shelter underpass
    push(560, 0.0006, 0.056);      // 2660..3220m: Smooth climb out past North Point Urban Floating Oasis portal
    push(STAGE_LEN - 3220, 0, 0);
    return (localS) => {
      for (const seg of segs) {
        if (localS >= seg.start && localS <= seg.end) {
          const span = Math.max(1, seg.end - seg.start);
          const t = (localS - seg.start) / span;
          const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
          return {
            curvature: clamp(seg.curv * env, -0.0082, 0.0082),
            slope: clamp(seg.slope * env, -0.088, 0.088),
          };
        }
      }
      return { curvature: 0, slope: 0 };
    };
  }

  // Smooth straight entry (240m on stage 2+ so pre-mounted stages align strictly past forks & checkpoints)
  const startStraight = stageIndex > 0 ? 240 : 160;
  push(startStraight, 0, 0);

  const biome = BIOMES[biomeId];
  const isCoastal = Boolean(biome && biome.coastal);
  const isViaduct = Boolean(biome && biome.isViaduct);
  const isDesert = biomeId === 'desert';
  const maxBody = hasFork ? FORK_WIDEN_START - 40 : isFinal ? FINISH_LOCAL_S - 120 : STAGE_LEN - 260;

  let curLen = startStraight;
  let lastDir = rng() < 0.5 ? 1 : -1;
  let phaseIdx = 0;

  while (curLen < maxBody - 120) {
    const r = rng();
    const dir = -lastDir;
    lastDir = dir;
    phaseIdx++;

    if (phaseIdx % 4 === 0) {
      // High-speed overtake straightaway + rolling crest (gives turbo/slipstream breathing room!)
      const l = 200 + Math.floor(rng() * 70);
      const slAmp = isViaduct ? 0.022 : isCoastal ? 0.044 : isDesert ? 0.036 : 0.060;
      const sl = (rng() < 0.5 ? 1 : -1) * slAmp;
      push(l, dir * (0.0010 + rng() * 0.0012), sl);
      curLen += l;
    } else if (r < 0.34) {
      // Long sweeping coastal / expressway corner
      const l = 200 + Math.floor(rng() * 90);
      const cMag = isViaduct ? (0.0032 + rng() * 0.0022) : (0.0044 + rng() * 0.0032);
      const sl = isViaduct ? (rng() - 0.5) * 0.026 : isCoastal ? (rng() * 0.046) : (rng() - 0.5) * 0.078;
      push(l, dir * cMag, sl);
      curLen += l;
    } else if (r < 0.68) {
      // Exhilarating S-curve + crest/dip combo (returns cleanly on coastal stages)
      const l1 = 140 + Math.floor(rng() * 45);
      const l2 = 140 + Math.floor(rng() * 45);
      const cMag = isViaduct ? 0.0042 : 0.0062;
      const slMag = isViaduct ? 0.028 : isCoastal ? 0.056 : 0.068;
      push(l1, dir * cMag, slMag);
      push(l2, -dir * (cMag * 0.96), -slMag);
      curLen += l1 + l2;
    } else {
      // Dramatic technical double-sweep / scenic crest bend
      const l = 170 + Math.floor(rng() * 60);
      const cMag = isViaduct ? 0.0036 : isDesert ? 0.0048 : 0.0068;
      const sl = isViaduct ? (rng() - 0.5) * 0.022 : isCoastal ? (rng() < 0.5 ? 0.042 : -0.036) : (rng() - 0.5) * 0.072;
      push(l, dir * cMag, sl);
      curLen += l;
    }
  }

  // Smooth calm straight into Y-fork, Checkpoint Gate, or Finish Line
  const calmTarget = hasFork ? FORK_WIDEN_START : STAGE_LEN;
  if (calmTarget > curLen) {
    push(calmTarget - curLen, 0, 0);
  }
  if (hasFork) {
    // Perfectly flat, straight fork zone for unmistakable readability & zero overlap
    push(STAGE_LEN - FORK_WIDEN_START, 0, 0);
  }

  return (localS) => {
    for (const seg of segs) {
      if (localS >= seg.start && localS <= seg.end) {
        const span = Math.max(1, seg.end - seg.start);
        const t = (localS - seg.start) / span;
        // Raised cosine envelope: 0 at both edges -> guaranteed C¹ smoothness!
        const env = 0.5 * (1 - Math.cos(t * Math.PI * 2));
        return {
          curvature: clamp(seg.curv * env, -0.0082, 0.0082),
          slope: clamp(seg.slope * env, -0.088, 0.088),
        };
      }
    }
    return { curvature: 0, slope: 0 };
  };
}

// Compute exact branch centerline offset & derivative angle at split parameter t in [0..1]
// Left center goes -9m -> -31m, Right goes +9m -> +31m. At t=0 edges touch seamlessly at x=0!
function forkOffsetAndAngle(t, side) {
  const c = clamp(t, 0, 1);
  const u = c * c * (3 - 2 * c);
  const duDs = (6 * c * (1 - c)) / (STAGE_LEN - FORK_SPLIT_START);
  const sign = side === 'left' ? -1 : 1;
  const center = sign * (BASE_HALF_W + 22.0 * u);
  const dOffsetDs = sign * 22.0 * duDs;
  return { center, angle: Math.atan(dOffsetDs) };
}

// Pure C¹ spline builder for a single stage starting at exact world pose `startPose`
export function buildStageData(
  biomeId,
  stageIndex,
  startGlobalS,
  startPose,
  isFinal,
  entryFromSide = null,
  prevBiome = null,
  prevSeaLevel = null,
  hasForkOverride = null
) {
  const biome = BIOMES[biomeId];
  if (!biome) throw new Error(`Unknown biome: ${biomeId}`);

  const hasFork = hasForkOverride !== null
    ? Boolean(hasForkOverride)
    : (!isFinal && Boolean(biome.nextLeft && biome.nextRight));

  const profile = createStageProfile(biomeId, stageIndex, isFinal, hasFork);
  const count = Math.round(STAGE_LEN / STEP); // 950 segments -> 951 nodes

  const nodes = [];
  const seaBaseY = startPose.y;
  const seaDrop = biome.seaDrop ?? 2.4;
  const seaLevel = biome.coastal ? seaBaseY - seaDrop : startPose.y - 40;
  let x = startPose.x;
  let y = startPose.y;
  let z = startPose.z;
  let yaw = startPose.yaw;

  const returnEndS = hasFork ? FORK_WIDEN_START : STAGE_LEN - 80;
  const maxCoastalRise = biome.isHkTsingYi
    ? 19.0
    : biome.isHkIec
      ? 16.5
      : biome.isHkRoute3
        ? 12.0
        : biome.isViaduct
          ? 4.5
          : biome.isCauseway
            ? 3.5
            : biome.isCliff
              ? 12.5
              : 10.0;

  for (let i = 0; i <= count; i++) {
    const localS = i * STEP;
    const { curvature, slope: rawSlope } = profile(localS);
    // Guarantee coastal road never dips below seaBaseY (and returns cleanly to seaBaseY before stage transitions!)
    let slope = rawSlope;
    if (biome.coastal && i < count) {
      if (!isFinal && localS >= returnEndS - 220 && localS < returnEndS) {
        const rem = Math.max(STEP, returnEndS - localS);
        const maxRet = (biome.isHkTsingYi || biome.isHkIec || biome.isHkRoute3) ? 0.082 : 0.055;
        slope = clamp((seaBaseY - y) / rem, -maxRet, maxRet);
      } else if (!isFinal && localS >= returnEndS) {
        slope = 0;
      } else {
        const nextY = y + rawSlope * STEP;
        if (nextY < seaBaseY) slope = (seaBaseY - y) / STEP;
        else if (nextY > seaBaseY + maxCoastalRise) slope = (seaBaseY + maxCoastalRise - y) / STEP;
      }
    }
    const bank = clamp(-curvature * 8.5, -0.085, 0.085);

    // Widen smoothly before split ONLY on forking stages
    let halfWidth = BASE_HALF_W;
    let forkPhase = 'none';
    if (hasFork) {
      if (localS >= FORK_WIDEN_START && localS < FORK_SPLIT_START) {
        const tw = smoothstep((localS - FORK_WIDEN_START) / (FORK_SPLIT_START - FORK_WIDEN_START));
        halfWidth = BASE_HALF_W + BASE_HALF_W * tw; // 9m -> 18m
        forkPhase = 'widen';
      } else if (localS >= FORK_SPLIT_START) {
        halfWidth = BASE_HALF_W * 2; // span covers both branches prior to commit
        forkPhase = 'split';
      }
    }

    nodes.push({
      i,
      s: startGlobalS + localS,
      localS,
      x,
      y,
      z,
      yaw,
      curvature,
      slope,
      bank,
      halfWidth,
      forkPhase,
    });

    if (i < count) {
      // Forward vector matches vehicle local -Z: (sin(yaw), 0, -cos(yaw))
      const fx = Math.sin(yaw);
      const fz = -Math.cos(yaw);
      x += fx * STEP;
      z += fz * STEP;
      y += slope * STEP;
      if (biome.coastal) y = Math.max(seaBaseY, y);
      yaw += curvature * STEP;
    }
  }

  // Build exact world-space nodes for left & right Y-fork branches starting at FORK_SPLIT_START
  const buildBranch = (side) => {
    const startIdx = Math.round(FORK_SPLIT_START / STEP);
    const bNodes = [];
    for (let i = startIdx; i <= count; i++) {
      const base = nodes[i];
      const t = (base.localS - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START);
      const { center, angle } = forkOffsetAndAngle(t, side);
      const rx = Math.cos(base.yaw);
      const rz = Math.sin(base.yaw);
      bNodes.push({
        i,
        s: base.s,
        localS: base.localS,
        x: base.x + rx * center,
        y: base.y,
        z: base.z + rz * center,
        yaw: base.yaw + angle,
        curvature: 0,
        slope: 0,
        bank: 0,
        halfWidth: BASE_HALF_W,
        forkPhase: 'branch',
        branchCenterOffset: center,
      });
    }
    return bNodes;
  };

  const leftBranch = hasFork ? buildBranch('left') : null;
  const rightBranch = hasFork ? buildBranch('right') : null;

  return {
    biomeId,
    biome,
    prevBiome,
    prevSeaLevel,
    stageIndex,
    isFinal,
    hasFork,
    nextStageId: !isFinal && !hasFork ? (biome.nextStage || null) : null,
    entryFromSide,
    seaLevel,
    startGlobalS,
    endGlobalS: startGlobalS + STAGE_LEN,
    nodes,
    leftBranch,
    rightBranch,
    committedSide: null,
    previewStages: { left: null, right: null },
  };
}

function interpNodes(arr, localIdxFloat) {
  const maxI = arr.length - 1;
  const c = clamp(localIdxFloat, 0, maxI);
  const i0 = Math.floor(c);
  const i1 = Math.min(maxI, i0 + 1);
  const t = c - i0;
  const a = arr[i0];
  const b = arr[i1];
  return {
    s: lerp(a.s, b.s, t),
    localS: lerp(a.localS, b.localS, t),
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
    yaw: lerp(a.yaw, b.yaw, t),
    curvature: lerp(a.curvature, b.curvature, t),
    slope: lerp(a.slope, b.slope, t),
    bank: lerp(a.bank, b.bank, t),
    halfWidth: lerp(a.halfWidth, b.halfWidth, t),
    forkPhase: a.forkPhase,
    branchCenterOffset: lerp(a.branchCenterOffset || 0, b.branchCenterOffset || 0, t),
  };
}

// ============================================================================
// CONTINUOUS 5-STAGE BRANCHING ROAD COURSE (PURE MATH)
// ============================================================================
export class RoadCourse {
  constructor(initialBiome = 'beach', previewSingle = false, initialStageIndex = 0) {
    this.stages = [];
    this.previewSingle = previewSingle;
    const b = BIOMES[initialBiome];
    const hasNext = Boolean((b.nextLeft && b.nextRight) || b.nextStage);
    const isFinal = previewSingle || !hasNext;
    const stage0 = buildStageData(initialBiome, initialStageIndex, 0, { x: 0, y: 0, z: 0, yaw: 0 }, isFinal, null, null, null);
    this.stages.push(stage0);
  }

  getActiveStage(s) {
    for (let i = this.stages.length - 1; i >= 0; i--) {
      if (s >= this.stages[i].startGlobalS - 0.001) return this.stages[i];
    }
    return this.stages[0];
  }

  getCurrentStage() {
    return this.stages[this.stages.length - 1];
  }

  // Pre-build a candidate next stage ('left' | 'right') well before the fork enters fog range
  // so ZERO road void or pop-in occurs when approaching or entering the next stage!
  ensurePreviewStage(stageIndex, side) {
    const st = this.stages.find((x) => x.stageIndex === stageIndex);
    if (!st || st.isFinal || !st.hasFork) return null;
    if (st.previewStages[side]) return st.previewStages[side];

    const chosenArr = side === 'left' ? st.leftBranch : st.rightBranch;
    const endNode = chosenArr[chosenArr.length - 1];
    const nextBiomeId = side === 'left' ? st.biome.nextLeft : st.biome.nextRight;
    if (!nextBiomeId || !BIOMES[nextBiomeId]) return null;
    const nextBiome = BIOMES[nextBiomeId];
    const nextIsFinal = !nextBiome.nextLeft && !nextBiome.nextRight && !nextBiome.nextStage;

    const preview = buildStageData(
      nextBiomeId,
      st.stageIndex + 1,
      st.endGlobalS,
      { x: endNode.x, y: endNode.y, z: endNode.z, yaw: endNode.yaw },
      nextIsFinal,
      side,
      st.biome,
      st.seaLevel
    );
    st.previewStages[side] = preview;
    return preview;
  }

  // Pre-build a linear converging next stage early (without appending to this.stages yet)
  // so it can be constructed and GPU-warmed incrementally before the checkpoint enters fog range!
  ensureLinearPreviewStage(stageIndex) {
    const st = this.stages.find((x) => x.stageIndex === stageIndex);
    if (!st || st.isFinal || st.hasFork || !st.nextStageId) return null;
    if (st.previewStages.linear) return st.previewStages.linear;

    const nextBiomeId = st.nextStageId;
    const nextBiome = BIOMES[nextBiomeId];
    if (!nextBiome) return null;

    const endNode = st.nodes[st.nodes.length - 1];
    const nextIsFinal = !nextBiome.nextLeft && !nextBiome.nextRight && !nextBiome.nextStage;
    const preview = buildStageData(
      nextBiomeId,
      st.stageIndex + 1,
      st.endGlobalS,
      { x: endNode.x, y: endNode.y, z: endNode.z, yaw: endNode.yaw },
      nextIsFinal,
      null,
      st.biome,
      st.seaLevel
    );
    st.previewStages.linear = preview;
    return preview;
  }

  // Seamlessly append the converging single next stage (reusing pre-built linear preview when available)
  commitLinearStage(stageIndex) {
    const st = this.stages.find((x) => x.stageIndex === stageIndex);
    if (!st || st.isFinal || st.hasFork || st.committedSide || !st.nextStageId) return null;
    const nextStage = st.previewStages.linear || this.ensureLinearPreviewStage(stageIndex);
    if (!nextStage) return null;
    st.committedSide = 'linear';
    this.stages.push(nextStage);
    return {
      oldStage: st,
      nextStage,
      chosenBiomeId: nextStage.biomeId,
      checkpointS: st.startGlobalS + CHECKPOINT_LOCAL_S,
      timeBonus: nextStage.biome.timeBonus,
    };
  }

  sample(globalS, branchHint = null) {
    let st = this.getActiveStage(globalS);
    // Allow ahead traffic on uncommitted fork branches to flow smoothly onto pre-built next stages
    if (
      st.hasFork &&
      !st.committedSide &&
      !st.isFinal &&
      globalS > st.endGlobalS + 0.001 &&
      branchHint &&
      st.previewStages?.[branchHint]
    ) {
      st = st.previewStages[branchHint];
    }

    const localS = clamp(globalS - st.startGlobalS, 0, STAGE_LEN);
    const idxF = localS / STEP;

    let pose;
    if (st.hasFork && st.committedSide && localS >= FORK_SPLIT_START) {
      const bArr = st.committedSide === 'left' ? st.leftBranch : st.rightBranch;
      const bIdxF = (localS - FORK_SPLIT_START) / STEP;
      pose = interpNodes(bArr, bIdxF);
      pose.halfWidth = BASE_HALF_W;
      pose.wedgeHalfWidth = 0;
    } else {
      pose = interpNodes(st.nodes, idxF);
      if (st.hasFork && !st.isFinal && localS >= FORK_SPLIT_START) {
        const t = (localS - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START);
        const { center } = forkOffsetAndAngle(t, 'right'); // positive
        pose.wedgeHalfWidth = Math.max(0, center - BASE_HALF_W);
        pose.halfWidth = center + BASE_HALF_W;
      } else {
        pose.wedgeHalfWidth = 0;
      }
    }

    pose.biomeId = st.biomeId;
    pose.biome = st.biome;
    pose.stageIndex = st.stageIndex;
    pose.isFinal = st.isFinal;
    pose.hasFork = st.hasFork;
    pose.fx = Math.sin(pose.yaw);
    pose.fz = -Math.cos(pose.yaw);
    pose.rx = Math.cos(pose.yaw);
    pose.rz = Math.sin(pose.yaw);
    return pose;
  }

  worldPos(globalS, d, yOffset = 0, branchHint = null) {
    const p = this.sample(globalS, branchHint);
    return {
      x: p.x + p.rx * d,
      y: p.y + yOffset + Math.sin(p.bank) * d,
      z: p.z + p.rz * d,
      yaw: p.yaw,
      slope: p.slope,
      bank: p.bank,
      sample: p,
    };
  }

  // Returns commit info when crossing FORK_COMMIT_S on an uncommitted forking stage
  checkForkCommit(playerS, playerD) {
    const st = this.getCurrentStage();
    if (st.isFinal || !st.hasFork || st.committedSide) return null;
    const localS = playerS - st.startGlobalS;
    if (localS < FORK_COMMIT_S) return null;

    const side = playerD < 0 ? 'left' : 'right';
    return this.commitFork(st.stageIndex, side, playerS, playerD);
  }

  commitFork(stageIndex, side, playerS, playerD) {
    const st = this.stages.find((x) => x.stageIndex === stageIndex);
    if (!st || st.committedSide || st.isFinal || !st.hasFork) return null;

    const localS = clamp(playerS - st.startGlobalS, FORK_SPLIT_START, STAGE_LEN);
    const t = (localS - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START);
    const { center, angle } = forkOffsetAndAngle(t, side);

    // Commit chosen branch & project (playerD - center) exactly onto branch (F, R) basis -> 0.000m jump!
    st.committedSide = side;
    const relD = playerD - center;
    const newD = relD * Math.cos(angle);
    const newS = playerS + relD * Math.sin(angle);

    const nextStage = this.ensurePreviewStage(st.stageIndex, side);
    this.stages.push(nextStage);
    const unchosenSide = side === 'left' ? 'right' : 'left';

    return {
      side,
      unchosenSide,
      center,
      angle,
      newS,
      newD,
      oldStage: st,
      nextStage,
      chosenBiomeId: nextStage.biomeId,
      checkpointS: st.startGlobalS + CHECKPOINT_LOCAL_S,
      timeBonus: nextStage.biome.timeBonus,
    };
  }
}

// ============================================================================
// WATERTIGHT THREE.JS MESH BUILDER FOR ONE STAGE
// ============================================================================
function buildRibbonGeo(THREE, nodes, halfWidthFn, yOff, uRepeatFn, vScale, edgeHeightDrop = 0, fixedOffsetFn = null, applyBank = true, colorFn = null) {
  const n = nodes.length;
  const pos = new Float32Array(n * 2 * 3);
  const uv = new Float32Array(n * 2 * 2);
  const cols = colorFn ? new Float32Array(n * 2 * 3) : null;
  const idx = [];

  for (let i = 0; i < n; i++) {
    const nd = nodes[i];
    // Global arc-length V coordinate keeps lane dashes, curbs & terrain 100% phase-locked across forks & stage seams!
    const vAccum = (nd.s ?? i * STEP) / vScale;

    const rx = Math.cos(nd.yaw);
    const rz = Math.sin(nd.yaw);
    const [dL, dR] = halfWidthFn(nd);
    const cOff = fixedOffsetFn ? fixedOffsetFn(nd) : 0;
    const xL = dL + cOff;
    const xR = dR + cOff;

    const lx = nd.x + rx * xL;
    const lz = nd.z + rz * xL;
    const rxx = nd.x + rx * xR;
    const rzz = nd.z + rz * xR;
    const bankL = applyBank ? Math.sin(nd.bank) * xL : 0;
    const bankR = applyBank ? Math.sin(nd.bank) * xR : 0;
    const ly = nd.y + yOff + bankL + (typeof edgeHeightDrop === 'function' ? edgeHeightDrop(dL, nd) : 0);
    const ry = nd.y + yOff + bankR + (typeof edgeHeightDrop === 'function' ? edgeHeightDrop(dR, nd) : 0);

    const pBase = i * 6;
    pos[pBase] = lx;
    pos[pBase + 1] = ly;
    pos[pBase + 2] = lz;
    pos[pBase + 3] = rxx;
    pos[pBase + 4] = ry;
    pos[pBase + 5] = rzz;

    const uBase = i * 4;
    const [uL, uR] = uRepeatFn ? uRepeatFn(nd) : [0, 1];
    uv[uBase] = uL;
    uv[uBase + 1] = vAccum;
    uv[uBase + 2] = uR;
    uv[uBase + 3] = vAccum;

    if (cols) {
      const col = colorFn(nd);
      cols[pBase] = col.r;
      cols[pBase + 1] = col.g;
      cols[pBase + 2] = col.b;
      cols[pBase + 3] = col.r;
      cols[pBase + 4] = col.g;
      cols[pBase + 5] = col.b;
    }

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (cols) {
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function mountDaikokuBridgeAndFlyovers(THREE, group, textures, sampleLocal, stageLen, seaLevel) {
  // Pre-sample the full Daikoku road spline to guarantee Bay Bridge stays >= 95u offshore at EVERY curve
  const roadPts = [];
  for (let s = 0; s <= stageLen; s += 60) {
    const pt = sampleLocal(s);
    if (pt) roadPts.push(pt);
  }

  // 1. Yokohama Bay Bridge — strictly offshore on the LEFT (harbor water) side, ZERO road/apron collision
  const mid = sampleLocal(stageLen * 0.52);
  if (mid) {
    const midYaw = mid.yaw ?? 0;
    const rx = mid.rx ?? Math.cos(midYaw);
    const rz = mid.rz ?? Math.sin(midYaw);
    const leftX = -rx;
    const leftZ = -rz;
    const bridgeYaw = -midYaw;
    // createYokohamaBayBridge spans 380u along local Z (-190..+190)
    const spanDirX = Math.sin(bridgeYaw);
    const spanDirZ = Math.cos(bridgeYaw);

    let offshoreDist = 200;
    let bx = mid.x + leftX * offshoreDist;
    let bz = mid.z + leftZ * offshoreDist;

    for (let iter = 0; iter < 12; iter++) {
      bx = mid.x + leftX * offshoreDist;
      bz = mid.z + leftZ * offshoreDist;
      let minClearance = Infinity;
      for (let t = -190; t <= 190; t += 47.5) {
        const px = bx + spanDirX * t;
        const pz = bz + spanDirZ * t;
        for (let i = 0; i < roadPts.length; i++) {
          const d = Math.hypot(px - roadPts[i].x, pz - roadPts[i].z);
          if (d < minClearance) minClearance = d;
        }
      }
      if (minClearance >= 95) break;
      offshoreDist += 35;
    }

    const bridge = createYokohamaBayBridge(THREE, textures);
    bridge.position.set(bx, Number.isFinite(seaLevel) ? seaLevel : (mid.y - 3.5), bz);
    bridge.rotation.y = bridgeYaw;
    group.add(bridge);
  }

  // 2. Two high-clearance elevated Shutoko highway flyovers crossing cleanly OVER the Daikoku road
  // (deck soffit >= 13.5u high; T-piers strictly at ±38 and ±68 outside road & inner parking aprons)
  const flyoverSpecs = [
    { s: stageLen * 0.28, angleOffset: 0.22 },
    { s: stageLen * 0.68, angleOffset: -0.20 },
  ];
  for (let i = 0; i < flyoverSpecs.length; i++) {
    const p = sampleLocal(flyoverSpecs[i].s);
    if (!p) continue;
    const flyover = createShutokoFlyover(THREE, textures, 150, 14.5);
    flyover.position.set(p.x, p.y, p.z);
    flyover.rotation.y = -(p.yaw ?? 0) + flyoverSpecs[i].angleOffset;
    group.add(flyover);
  }
}

function mountYokohamaToKawasakiLandmarks(THREE, group, textures, sampleLocal, stageLen, seaLevel, animated) {
  const groundY = (p) => p.y;
  const waterY = (p) => (Number.isFinite(seaLevel) ? seaLevel : p.y - 3.2);
  const place = (obj, s, latOffset, yVal, yawAdd = 0) => {
    const p = sampleLocal(s);
    if (!p) return;
    const yaw = p.yaw ?? 0;
    const rx = p.rx ?? Math.cos(yaw);
    const rz = p.rz ?? Math.sin(yaw);
    obj.position.set(p.x + rx * latOffset, yVal, p.z + rz * latOffset);
    obj.rotation.y = -yaw + yawAdd;
    group.add(obj);
  };

  // 1. Yokohama Marine Tower (~12% along right waterfront)
  const marineTower = createYokohamaMarineTower(THREE, textures);
  const pMT = sampleLocal(stageLen * 0.12);
  if (pMT) {
    place(marineTower, stageLen * 0.12, 46, groundY(pMT) - 1.0, 0);
    if (marineTower.userData?.beamGroup && Array.isArray(animated)) {
      animated.push(marineTower.userData.beamGroup);
    }
  }

  // 2. Twin Yokohama Red Brick Warehouses (Akarenga Soko, ~22% & ~27% along right waterfront quay)
  for (const frac of [0.22, 0.27]) {
    const pRB = sampleLocal(stageLen * frac);
    if (pRB) {
      const warehouse = createRedBrickWarehouse(THREE, textures);
      place(warehouse, stageLen * frac, 40, groundY(pRB) - 0.8, 0);
    }
  }

  // 3. Cosmo Clock 21 Giant Ferris Wheel (~38% along right bayfront, angled 3/4 toward approaching traffic)
  const pFW = sampleLocal(stageLen * 0.38);
  if (pFW) {
    const ferris = createYokohamaFerrisWheel(THREE, textures);
    place(ferris, stageLen * 0.38, 62, groundY(pFW) - 1.2, -0.38);
  }

  // 4. Two huge docked Oil Tanker Ships moored alongside Kawasaki oil-terminal piers (~64% & ~84%)
  for (const frac of [0.64, 0.84]) {
    const pOT = sampleLocal(stageLen * frac);
    if (pOT) {
      const tanker = createOilTankerShip(THREE, textures);
      place(tanker, stageLen * frac, 66, waterY(pOT), 0);
    }
  }
}

function mountShibuyaOverhaul(THREE, group, textures, sampleLocal, stageLen, tpl) {
  const place = (obj, s, latOffset, yOff = 0, yawAdd = 0) => {
    const p = sampleLocal(s);
    if (!p) return;
    const yaw = p.yaw ?? 0;
    const rx = p.rx ?? Math.cos(yaw);
    const rz = p.rz ?? Math.sin(yaw);
    obj.position.set(p.x + rx * latOffset, p.y + yOff, p.z + rz * latOffset);
    obj.rotation.y = -yaw + yawAdd;
    group.add(obj);
  };

  // --- ZONE 1 (0%–27%): Iconic Shibuya Scramble Crossing (Photo-3 composition!), QFRONT, Tsutaya, Hachiko, 109 Cylinder & Center-Gai ---
  // Full multi-directional Scramble crosswalk + white lane arrows + red corner curbs + sidewalk crowds at ~14%
  const pScramble = sampleLocal(stageLen * 0.14);
  if (pScramble) {
    const scramble = createShibuyaScrambleIntersection(THREE, textures);
    scramble.position.set(pScramble.x, pScramble.y, pScramble.z);
    scramble.rotation.y = -(pScramble.yaw ?? 0);
    group.add(scramble);
  }

  // Right foreground of Scramble: QFRONT / Tsutaya / Starbucks dark glass curtain-wall tower + giant LED screen (~14.2%)
  place(createShibuyaTsutayaHero(THREE, textures), stageLen * 0.142, 32, -0.4, 0);

  // Left corner of Scramble: L'Occitane / Yakult curved corner building with twin white rooftop mega-billboards (~14.8%)
  place(createShibuyaQFrontHero(THREE, textures), stageLen * 0.148, -33, -0.4, 0);

  // Right side just past Scramble: Hachiko Memorial Statue Plaza & JR Shibuya Station Awning (~17.2%)
  place(createHachikoPlaza(THREE, textures), stageLen * 0.172, 30, -0.4, 0);

  // Iconic Cylindrical SHIBUYA 109 Tower rising straight ahead past the Scramble (~20.6%, well clear of sidewalk guardrail!)
  place(createShibuya109Cylinder(THREE, textures), stageLen * 0.206, 34, -0.4, 0);

  // Shibuya Center-Gai Neon Gateway Arch (~24.2%, left roadside)
  place(createShibuyaCenterGaiArch(THREE, textures), stageLen * 0.242, -26, -0.4, Math.PI);

  // Tall modern blue-silver reflective glass skyscrapers (Scramble Square / Shibuya Stream) rising behind the skyline
  place(createShibuyaScrambleSquareSkyscraper(THREE, textures), stageLen * 0.18, 64, -1.0, 0);
  place(createShibuyaScrambleSquareSkyscraper(THREE, textures), stageLen * 0.25, -66, -1.0, Math.PI);
  place(createShibuyaScrambleSquareSkyscraper(THREE, textures), stageLen * 0.33, 70, -1.0, 0.18);

  // --- ZONE 2 (34%–58%): Iconic Seibu Shibuya Triple-Skybridge Canyon (drive straight underneath!) ---
  for (const frac of [0.38, 0.52]) {
    const pSeibu = sampleLocal(stageLen * frac);
    if (!pSeibu) continue;
    const seibu = createSeibuSkybridgeCorridor(THREE, textures);
    seibu.position.set(pSeibu.x, pSeibu.y, pSeibu.z);
    seibu.rotation.y = -(pSeibu.yaw ?? 0);
    group.add(seibu);
  }

  // --- ZONE 3 (62%–100%): Yoyogi Park Forest & Meiji Jingu Grand Cypress Otorii ---
  place(createMeijiJinguGate(THREE, textures), stageLen * 0.78, 36, -0.4, 0);

  const treeLayers = tpl?.shibaParkTree || tpl?.shibuyaStreetTree;
  if (treeLayers) {
    const trees = [];
    let idx = 0;
    for (let s = stageLen * 0.64; s <= stageLen * 0.96; s += 24) {
      const p = sampleLocal(s);
      if (!p) continue;
      const yaw = p.yaw ?? 0;
      const rx = p.rx ?? Math.cos(yaw);
      const rz = p.rz ?? Math.sin(yaw);
      const inMeijiClearing = s >= stageLen * 0.73 && s <= stageLen * 0.83;

      for (const side of [-1, 1]) {
        if (side > 0 && inMeijiClearing) continue;
        for (const row of [0, 1]) {
          const lat = side * (22 + row * 12 + ((idx * 7) % 5));
          const sc = 1.25 + ((idx * 13) % 6) * 0.11;
          trees.push({
            x: p.x + rx * lat,
            y: p.y - 0.5,
            z: p.z + rz * lat,
            ry: ((idx * 1.7) % (Math.PI * 2)),
            sx: sc,
            sy: sc * 1.08,
            sz: sc,
            color: idx % 2 === 0 ? 0x2d5e3a : 0x3b6e42,
          });
          idx++;
        }
      }
    }
    if (trees.length > 0) {
      group.add(buildInstancedPropLayers(THREE, treeLayers, trees));
    }
  }
}

function mountNaritaAirportLandmarks(THREE, group, textures, sampleLocal, stageLen) {
  const place = (obj, s, latOffset, yOff = 0, yawAdd = 0) => {
    const p = sampleLocal(s);
    if (!p) return;
    const yaw = p.yaw ?? 0;
    const rx = p.rx ?? Math.cos(yaw);
    const rz = p.rz ?? Math.sin(yaw);
    obj.position.set(p.x + rx * latOffset, p.y + yOff, p.z + rz * latOffset);
    obj.rotation.y = -yaw + yawAdd;
    group.add(obj);
  };

  // 1. 成田市櫻山公園 (Narita Sakurayama Park — illuminated night sakura plane-spotting hill, ~48% right)
  place(createNaritaSakurayamaPark(THREE, textures), stageLen * 0.48, 42, -0.6, 0);

  // 2. 成田山表參道 (Naritasan Omotesando — lantern-lit Edo Machiya shopping street framing both sides, ~66% & ~71%)
  place(createNaritaOmotesandoStreet(THREE, textures), stageLen * 0.66, 30, -0.4, 0);
  place(createNaritaOmotesandoStreet(THREE, textures), stageLen * 0.71, -30, -0.4, Math.PI);

  // 3. 成田山新勝寺 (Naritasan Shinshoji Temple — Niomon Gate, Three-Story Pagoda & Dai-Hondo, ~85% right)
  place(createNaritasanShinshoji(THREE, textures), stageLen * 0.85, 46, -0.6, 0);
}

function mountKasumigasekiTunnelDetails(THREE, group, textures, sampleLocal, stageLen, tpl) {
  const trenchStart = stageLen * 0.44;
  const trenchEnd = stageLen * 0.56;

  // 1. Mid-Stage C1 Kasumigaseki Sunken Open-Sky Trench Portals (Exit Bore 1 -> Trench -> Enter Bore 2)
  const pExit = sampleLocal(trenchStart);
  if (pExit) {
    const exitPortal = createTunnelPortal(THREE, textures, 'exit', 28);
    exitPortal.position.set(pExit.x, pExit.y, pExit.z);
    exitPortal.rotation.y = -(pExit.yaw ?? 0);
    group.add(exitPortal);
  }
  const pReenter = sampleLocal(trenchEnd);
  if (pReenter) {
    const enterPortal = createTunnelPortal(THREE, textures, 'entrance', 28);
    enterPortal.position.set(pReenter.x, pReenter.y, pReenter.z);
    enterPortal.rotation.y = -(pReenter.yaw ?? 0);
    group.add(enterPortal);
  }

  // 2. Overhead Concrete Trench Retaining Walls & Cross-Struts + Towering C1 Skyscrapers Above Trench
  const towerTransforms = [];
  let tIdx = 0;
  for (let s = trenchStart + 12; s <= trenchEnd - 12; s += 22) {
    const p = sampleLocal(s);
    if (!p) continue;
    const yaw = p.yaw ?? 0;
    const rx = p.rx ?? Math.cos(yaw);
    const rz = p.rz ?? Math.sin(yaw);

    const strut = createKasumigasekiTrenchStrut(THREE);
    strut.position.set(p.x, p.y, p.z);
    strut.rotation.y = -yaw;
    group.add(strut);

    if (tpl?.tokyoSkyscraper) {
      for (const side of [-1, 1]) {
        const lat = side * (36 + (tIdx % 2) * 14);
        const hScale = 1.05 + ((tIdx * 5) % 4) * 0.22;
        towerTransforms.push({
          x: p.x + rx * lat,
          y: p.y + 4.0,
          z: p.z + rz * lat,
          ry: -yaw,
          sx: 1.05,
          sy: hScale,
          sz: 1.05,
          color: tIdx % 2 === 0 ? 0xffffff : 0xcce0ff,
        });
        tIdx++;
      }
    }
  }
  if (towerTransforms.length > 0 && tpl?.tokyoSkyscraper) {
    group.add(buildInstancedPropLayers(THREE, tpl.tokyoSkyscraper, towerTransforms));
  }

  // 3. Spline-Aligned C1 Kasumigaseki Jet Ventilation Fans, Overhead Directional Signs & Curve Warnings
  const bore1Configs = [
    { mode: 'fan' },
    { mode: 'sign', title: '霞が関 · 三宅坂 JCT', sub: 'C1 KASUMIGASEKI · MIYAKEZAKA' },
    { mode: 'warn', title: '急カーブ注意', sub: 'SHARP CURVE AHEAD · 60 KM/H' },
  ];
  const bore2Configs = [
    { mode: 'fan' },
    { mode: 'sign', title: '千代田トンネル · 銀座', sub: 'C1 CHIYODA TUNNEL · GINZA' },
    { mode: 'warn', title: '合流 · カーブ注意', sub: 'MERGE & CURVE AHEAD' },
  ];

  const mountBore = (sStart, sEnd, configs) => {
    let idx = 0;
    for (let s = sStart; s <= sEnd; s += 85) {
      const p = sampleLocal(s);
      if (!p) continue;
      const cfg = configs[idx % configs.length];
      const mod = createKasumigasekiTunnelModule(THREE, textures, cfg.mode, cfg.title, cfg.sub);
      mod.position.set(p.x, p.y, p.z);
      mod.rotation.y = -(p.yaw ?? 0);
      group.add(mod);
      idx++;
    }
  };

  mountBore(85, trenchStart - 55, bore1Configs);
  mountBore(trenchEnd + 55, stageLen - 85, bore2Configs);
}

const _stageMatCache = new WeakMap();

function getSharedStageMaterials(THREE, textures) {
  let cache = _stageMatCache.get(THREE);
  if (cache) return cache;

  const markMat = (opts) => {
    const m = new THREE.MeshStandardMaterial(opts);
    m.userData = { shared: true, pbrEnhanced: true };
    return m;
  };
  const markGeo = (g) => {
    g.userData = { shared: true };
    return g;
  };

  const rail = markMat({ color: 0xd4dde6, metalness: 0.78, roughness: 0.28 });
  const barrierStyles = {
    canyon: {
      rail: markMat({ color: 0x7c4f2e, roughness: 0.88, metalness: 0.05 }),
      face: markMat({ color: 0x6f4426, roughness: 0.90, metalness: 0.04, side: THREE.DoubleSide }),
      post: markMat({ color: 0xb97a54, roughness: 0.95, metalness: 0.04 }),
      postGeo: markGeo(new THREE.BoxGeometry(0.46, 0.98, 0.46)),
      postY: 0.49,
    },
    alpine: {
      rail: markMat({ color: 0x8e98a6, roughness: 0.90, metalness: 0.06 }),
      face: markMat({ color: 0x768191, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide }),
      post: markMat({ color: 0x6c7788, roughness: 0.94, metalness: 0.06 }),
      postGeo: markGeo(new THREE.BoxGeometry(0.50, 1.00, 0.50)),
      postY: 0.44,
    },
    causeway: {
      rail: markMat({ color: 0xf4f6f9, roughness: 0.34, metalness: 0.25 }),
      face: markMat({ color: 0xeef2f7, roughness: 0.36, metalness: 0.22, side: THREE.DoubleSide }),
      post: null,
      postGeo: markGeo(new THREE.BoxGeometry(0.18, 0.92, 0.18)),
      postY: 0.44,
    },
    cliff: {
      rail: markMat({ color: 0xd4c6b4, roughness: 0.90, metalness: 0.04 }),
      face: markMat({ color: 0xc2b29e, roughness: 0.92, metalness: 0.04, side: THREE.DoubleSide }),
      post: markMat({ color: 0xbaa894, roughness: 0.94, metalness: 0.04 }),
      postGeo: markGeo(new THREE.BoxGeometry(0.54, 1.02, 0.54)),
      postY: 0.49,
    },
    desert: {
      rail: markMat({ color: 0x6f5038, roughness: 0.90, metalness: 0.06 }),
      face: markMat({ color: 0x624630, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide }),
      post: null,
      postGeo: markGeo(new THREE.BoxGeometry(0.18, 0.92, 0.18)),
      postY: 0.44,
    },
    viaduct: {
      rail: markMat({ color: 0x9ea8b8, roughness: 0.62, metalness: 0.28 }),
      face: markMat({ color: 0x8692a6, roughness: 0.68, metalness: 0.24, side: THREE.DoubleSide }),
      post: markMat({ color: 0x525d72, roughness: 0.72, metalness: 0.35 }),
      postGeo: markGeo(new THREE.BoxGeometry(0.36, 1.04, 0.36)),
      postY: 0.49,
    },
    riviera: {
      rail: markMat({ color: 0xe8e4dc, metalness: 0.42, roughness: 0.36 }),
      face: markMat({ color: 0xddd7cc, metalness: 0.38, roughness: 0.38, side: THREE.DoubleSide }),
      post: null,
      postGeo: markGeo(new THREE.BoxGeometry(0.18, 0.92, 0.18)),
      postY: 0.44,
    },
    default: {
      rail,
      face: markMat({ color: 0xc8d4e0, metalness: 0.72, roughness: 0.32, side: THREE.DoubleSide }),
      post: rail,
      postGeo: markGeo(new THREE.BoxGeometry(0.18, 0.92, 0.18)),
      postY: 0.44,
    },
  };
  for (const s of Object.values(barrierStyles)) {
    if (!s.post) s.post = s.rail;
  }

  cache = {
    asphalt: markMat({
      map: textures.asphalt,
      roughnessMap: textures.asphaltRoughness || null,
      bumpMap: textures.asphaltBump || null,
      bumpScale: 0.068,
      roughness: 0.90,
      metalness: 0.05,
      envMapIntensity: 0.45,
    }),
    curbClassic: markMat({
      map: textures.curb,
      roughnessMap: textures.curbRoughness || null,
      bumpMap: textures.curbBump || null,
      bumpScale: 0.05,
      roughness: 0.85,
      metalness: 0.05,
    }),
    curbCity: markMat({ color: 0x3b4352, roughness: 0.78, metalness: 0.12 }),
    gore: markMat({ map: textures.gore, roughness: 0.6 }),
    sand: markMat({
      map: textures.sand,
      roughnessMap: textures.sandRoughness || null,
      bumpMap: textures.sandBump || null,
      bumpScale: 0.055,
      roughness: 0.96,
    }),
    hillDefault: markMat({
      map: textures.hill || textures.grass,
      roughnessMap: textures.hillRoughness || null,
      bumpMap: textures.hillBump || null,
      bumpScale: 0.05,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    hillCanyon: markMat({
      map: textures.canyonRock || textures.hill || textures.grass,
      roughnessMap: textures.canyonRockRoughness || null,
      bumpMap: textures.canyonRockBump || null,
      bumpScale: 0.075,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    hillDesert: markMat({
      map: textures.sand || textures.hill || textures.grass,
      roughnessMap: textures.sandRoughness || null,
      bumpMap: textures.sandBump || null,
      bumpScale: 0.065,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    shCoastal: markMat({
      map: textures.sand,
      roughnessMap: textures.sandRoughness || null,
      bumpMap: textures.sandBump || null,
      bumpScale: 0.055,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    shDefault: markMat({
      map: textures.hill || textures.grass,
      roughnessMap: textures.hillRoughness || null,
      bumpMap: textures.hillBump || null,
      bumpScale: 0.05,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    shCanyon: markMat({
      map: textures.canyonRock || textures.hill || textures.grass,
      roughnessMap: textures.canyonRockRoughness || null,
      bumpMap: textures.canyonRockBump || null,
      bumpScale: 0.075,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    shDesert: markMat({
      map: textures.sand || textures.hill || textures.grass,
      roughnessMap: textures.sandRoughness || null,
      bumpMap: textures.sandBump || null,
      bumpScale: 0.065,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
    }),
    cliff: markMat({
      map: textures.cliffRock || textures.canyonRock,
      roughnessMap: textures.cliffRockRoughness || textures.canyonRockRoughness || null,
      bumpMap: textures.cliffRockBump || textures.canyonRockBump || null,
      bumpScale: 0.085,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.94,
    }),
    viaductDeck: markMat({ color: 0x5c6678, roughness: 0.82, metalness: 0.16 }),
    rail,
    barrierStyles,
  };
  _stageMatCache.set(THREE, cache);
  return cache;
}

export function buildStageGroup(THREE, stageData, textures, options = {}) {
  const job = createStageBuildJob(THREE, stageData, textures, options);
  while (!job.isDone()) job.step(Infinity);
  return job.getResult();
}

export function createStageBuildJob(THREE, stageData, textures, options = {}) {
  const isWanganNight = Boolean(options?.wanganNight);
  const group = new THREE.Group();
  const biome = stageData.biome;
  const prevBiome = stageData.prevBiome || biome;
  const rng = makeRng(stageData.biomeId.charCodeAt(0) * 541 + stageData.stageIndex * 887);
  const mats = getSharedStageMaterials(THREE, textures);
  const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

  // Per-vertex biome transition colors so ground & shoulders melt seamlessly over the first 240m of each new stage!
  const prevGroundCol = new THREE.Color(prevBiome.groundColor);
  const currGroundCol = new THREE.Color(biome.groundColor);
  const prevShoulderCol = new THREE.Color(prevBiome.shoulderColor);
  const currShoulderCol = new THREE.Color(biome.shoulderColor);
  const tmpCol = new THREE.Color();
  const groundColorFn = (nd) => {
    const t = stageData.stageIndex > 0 ? smoothstep(nd.localS / 240) : 1.0;
    return tmpCol.copy(prevGroundCol).lerp(currGroundCol, t);
  };
  const shoulderColorFn = (nd) => {
    const t = stageData.stageIndex > 0 ? smoothstep(nd.localS / 240) : 1.0;
    return tmpCol.copy(prevShoulderCol).lerp(currShoulderCol, t);
  };

  const isBiomeCanyon = biome.id === 'canyon';
  const isBiomeDesert = biome.id === 'desert';
  const asphaltMat = mats.asphalt;
  const curbMat = (biome.isShibuya || biome.isHkCity || biome.isHkTst || biome.isHkSheungWan) ? mats.curbCity : mats.curbClassic;
  const goreMat = mats.gore;
  const sandMat = mats.sand;
  const hillMat = isBiomeCanyon ? mats.hillCanyon : isBiomeDesert ? mats.hillDesert : mats.hillDefault;
  const shMat = biome.coastal
    ? mats.shCoastal
    : isBiomeCanyon
      ? mats.shCanyon
      : isBiomeDesert
        ? mats.shDesert
        : mats.shDefault;
  const railMat = mats.rail;

  const addRoadAndCurbs = (nodes, hwFn, isSplitBranch = false, skipInnerSide = 0) => {
    // 1. Main asphalt deck at y + 0.04 (smooth UV ramp across Y-fork widening!)
    const roadGeo = buildRibbonGeo(
      THREE,
      nodes,
      (nd) => [-hwFn(nd), hwFn(nd)],
      0.04,
      (nd) => (isSplitBranch ? [0, 1] : [0, hwFn(nd) / BASE_HALF_W]),
      14.0
    );
    const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // 2. Raised beveled 3D rumble curbs
    const curbW = 1.25;
    for (const side of [-1, 1]) {
      if (skipInnerSide && side === skipInnerSide) continue;
      const curbGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = hwFn(nd);
          return side < 0 ? [-(hw + curbW), -hw] : [hw, hw + curbW];
        },
        0.09,
        () => [0, 1],
        8.0
      );
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.receiveShadow = true;
      group.add(curbMesh);
    }

    // 3. Outer shoulder apron + downward watertight skirt (vertex-color blended across stages!)
    const shW = 3.4;
    for (const side of [-1, 1]) {
      if (skipInnerSide && side === skipInnerSide) continue;
      const shGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = hwFn(nd);
          return side < 0 ? [-(hw + curbW + shW), -(hw + curbW)] : [hw + curbW, hw + curbW + shW];
        },
        0.02,
        () => [0, 1],
        12.0,
        0,
        null,
        true,
        shoulderColorFn
      );
      const shMesh = new THREE.Mesh(shGeo, shMat);
      shMesh.receiveShadow = true;
      group.add(shMesh);

      // Vertical downward skirt tucked 1.2m deep under shoulder edge
      const skirtGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = hwFn(nd);
          const edge = side * (hw + curbW + shW);
          return side < 0 ? [edge - 0.1, edge] : [edge, edge + 0.1];
        },
        0.02,
        () => [0, 1],
        12.0,
        (d, nd) => {
          const hw = hwFn(nd);
          const edge = Math.abs(hw + curbW + shW);
          return Math.abs(d) > edge + 0.02 ? -1.4 : 0;
        },
        null,
        true,
        shoulderColorFn
      );
      const skirtMesh = new THREE.Mesh(skirtGeo, shMat);
      group.add(skirtMesh);
    }
  };

  const cliffMat = mats.cliff;
  const viaductDeckMat = mats.viaductDeck;

  // Build single pre-split road (full length for linear converging & final stages; up to split for forking stages)
  const splitIdx = Math.round(FORK_SPLIT_START / STEP);
  const mainNodes = stageData.hasFork ? stageData.nodes.slice(0, splitIdx + 1) : stageData.nodes;
  const innerCurbStartOffset = 11; // localS = FORK_SPLIT_START + 44 (right behind impact barrels)
  const innerRailStartOffset = 18; // localS = FORK_SPLIT_START + 72 (full curb + shoulder + guardrail!)
  const runRoadsCore = () => {
  addRoadAndCurbs(mainNodes, (nd) => nd.halfWidth, false, 0);

  // Build diverging Left & Right Y-fork branches with SEAMLESS inner curbs, shoulders, guardrails & landscaped median!
  if (stageData.hasFork && stageData.leftBranch && stageData.rightBranch) {
    addRoadAndCurbs(stageData.leftBranch, () => BASE_HALF_W, true, 1);
    addRoadAndCurbs(stageData.rightBranch, () => BASE_HALF_W, true, -1);

    // Add seamless inner curbs & tapered inner shoulders on BOTH branches into Stage N+1!
    const curbW = 1.25;
    for (const [bNodes, innerSign] of [[stageData.leftBranch, 1], [stageData.rightBranch, -1]]) {
      const innerCurbNodes = bNodes.slice(innerCurbStartOffset);
      const innerCurbGeo = buildRibbonGeo(
        THREE,
        innerCurbNodes,
        () => (innerSign < 0 ? [-(BASE_HALF_W + curbW), -BASE_HALF_W] : [BASE_HALF_W, BASE_HALF_W + curbW]),
        0.09,
        () => [0, 1],
        8.0
      );
      const innerCurbMesh = new THREE.Mesh(innerCurbGeo, curbMat);
      innerCurbMesh.receiveShadow = true;
      group.add(innerCurbMesh);

      const innerShGeo = buildRibbonGeo(
        THREE,
        innerCurbNodes,
        (nd) => {
          const avail = Math.max(0.25, Math.abs(nd.branchCenterOffset || 0) - BASE_HALF_W - curbW);
          const w = Math.min(3.4, avail);
          return innerSign < 0
            ? [-(BASE_HALF_W + curbW + w), -(BASE_HALF_W + curbW)]
            : [BASE_HALF_W + curbW, BASE_HALF_W + curbW + w];
        },
        0.02,
        () => [0, 1],
        12.0,
        0,
        null,
        true,
        shoulderColorFn
      );
      const innerShMesh = new THREE.Mesh(innerShGeo, shMat);
      innerShMesh.receiveShadow = true;
      group.add(innerShMesh);
    }

    // Crisp chevron gore triangle ONLY at the split nose behind the crash barrels
    const goreNodes = stageData.nodes.slice(splitIdx, splitIdx + innerRailStartOffset + 1);
    const goreGeo = buildRibbonGeo(
      THREE,
      goreNodes,
      (nd) => {
        const t = (nd.localS - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START);
        const { center } = forkOffsetAndAngle(t, 'right');
        const inner = Math.max(0.05, center - BASE_HALF_W + 0.15);
        return [-inner, inner];
      },
      0.06,
      () => [0, 1],
      9.0
    );
    const goreMesh = new THREE.Mesh(goreGeo, goreMat);
    goreMesh.receiveShadow = true;
    group.add(goreMesh);

    // Natural landscaped center median island seamlessly joining Stage N+1's blended ground!
    const medianNodes = stageData.nodes.slice(splitIdx + innerRailStartOffset);
    const medianGeo = buildRibbonGeo(
      THREE,
      medianNodes,
      (nd) => {
        const t = (nd.localS - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START);
        const { center } = forkOffsetAndAngle(t, 'right');
        const inner = Math.max(0.15, center - BASE_HALF_W - 4.45);
        return [-inner, inner];
      },
      0.005,
      (nd) => {
        const t = (nd.localS - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START);
        const { center } = forkOffsetAndAngle(t, 'right');
        const w = Math.max(0.15, center - BASE_HALF_W - 4.45);
        return [-w / 24, w / 24];
      },
      24.0,
      0,
      null,
      true,
      groundColorFn
    );
    const medianMesh = new THREE.Mesh(medianGeo, biome.isCliff ? cliffMat : hillMat);
    medianMesh.receiveShadow = true;
    group.add(medianMesh);

    // Yellow/black impact barrels guarding the split nose
    const noseNode = stageData.nodes[Math.round((FORK_SPLIT_START + 36) / STEP)];
    if (noseNode) {
      const barrels = createImpactBarrels(THREE);
      barrels.position.set(noseNode.x, noseNode.y, noseNode.z);
      barrels.rotation.y = -noseNode.yaw;
      group.add(barrels);
    }
  }

  };

  // Smooth stage-boundary hill ramp: stays flat near checkpoint then rises gently over 340m
  const boundaryHillScale = (nd) => {
    const startRamp = stageData.stageIndex > 0 ? smoothstep((nd.localS - 100) / 340) : 1.0;
    const endRamp = !stageData.isFinal ? smoothstep((STAGE_LEN - nd.localS) / 320) : 1.0;
    return startRamp * endRamp;
  };

  // Sculpted watertight rounded-ridge terrain ribbons (plus viaduct box-girder & coastal cliff plunge!)
  const innerSide = stageData.entryFromSide === 'left' ? 1 : stageData.entryFromSide === 'right' ? -1 : 0;
  const addTerrain = (nodes, side, isBranchOuter = false) => {
    // Hung Hom Cross-Harbour Tunnel: concrete approach/exit aprons outside the submerged bore (0..16.5% & 85..100%)
    if (biome.isHkCht) {
      const entryNodes = nodes.filter((nd) => nd.localS <= STAGE_LEN * 0.165);
      const exitNodes = nodes.filter((nd) => nd.localS >= STAGE_LEN * 0.85);
      for (const slice of [entryNodes, exitNodes]) {
        if (slice.length < 2) continue;
        const apronGeo = buildRibbonGeo(
          THREE,
          slice,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 82.0), -(hw + 4.45)] : [hw + 4.45, hw + 82.0];
          },
          -0.01,
          () => [0, 1],
          20.0,
          () => 0,
          null,
          true
        );
        const m = new THREE.Mesh(apronGeo, viaductDeckMat);
        m.receiveShadow = true;
        group.add(m);
      }
      return;
    }

    // Western Harbour Crossing (hk_whc): West Kowloon & Sai Ying Pun aprons outside immersed tube (0..17% & 83.5..100%)
    if (biome.isHkWhc) {
      const entryNodes = nodes.filter((nd) => nd.localS <= STAGE_LEN * 0.17);
      const exitNodes = nodes.filter((nd) => nd.localS >= STAGE_LEN * 0.835);
      for (const slice of [entryNodes, exitNodes]) {
        if (slice.length < 2) continue;
        const apronGeo = buildRibbonGeo(
          THREE,
          slice,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 88.0), -(hw + 4.45)] : [hw + 4.45, hw + 88.0];
          },
          -0.01,
          () => [0, 1],
          20.0,
          () => 0,
          null,
          true
        );
        const m = new THREE.Mesh(apronGeo, viaductDeckMat);
        m.receiveShadow = true;
        group.add(m);
      }
      return;
    }

    // Central–Wan Chai Bypass Tunnel (hk_cwb_tunnel): Rumsey St & North Point aprons outside bore (0..12% & 84.5..100%)
    if (biome.isHkCwbTunnel) {
      const entryNodes = nodes.filter((nd) => nd.localS <= STAGE_LEN * 0.12);
      const exitNodes = nodes.filter((nd) => nd.localS >= STAGE_LEN * 0.845);
      for (const slice of [entryNodes, exitNodes]) {
        if (slice.length < 2) continue;
        const apronGeo = buildRibbonGeo(
          THREE,
          slice,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 86.0), -(hw + 4.45)] : [hw + 4.45, hw + 86.0];
          },
          -0.01,
          () => [0, 1],
          20.0,
          () => 0,
          null,
          true
        );
        const m = new THREE.Mesh(apronGeo, viaductDeckMat);
        m.receiveShadow = true;
        group.add(m);
      }
      return;
    }

    // Lantau Island (hk_lantau): Left = 22m airport waterfront reclamation + -12m seawall; Right = coastal apron + lush green Lantau mountains!
    if (biome.isHkLantau) {
      if (side < 0) {
        const leftEdge = 22.0;
        const stripGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [-(hw + leftEdge), -(hw + 4.45)];
          },
          -0.01,
          () => [0, 1],
          22.0,
          () => 0,
          null,
          true
        );
        const sm = new THREE.Mesh(stripGeo, viaductDeckMat);
        sm.receiveShadow = true;
        group.add(sm);
        const wallGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [-(hw + leftEdge + 1.0), -(hw + leftEdge - 0.2)];
          },
          -0.01,
          () => [0, 1],
          22.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + leftEdge + 0.2 ? -12.0 : 0;
          },
          null,
          true
        );
        group.add(new THREE.Mesh(wallGeo, viaductDeckMat));
      } else {
        const hillGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [hw + 4.45, hw + 135.0];
          },
          -0.02,
          () => [0, 1],
          24.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            const out = Math.max(0, d - (hw + 12.0));
            const ridge = Math.sin(nd.localS * 0.0085) * 4.2 + Math.cos(nd.localS * 0.0042) * 3.0;
            return out <= 0 ? 0 : Math.min(44, out * 0.34 + (ridge + 6.0) * smoothstep(out / 55));
          },
          null,
          true,
          groundColorFn
        );
        const hm = new THREE.Mesh(hillGeo, hillMat);
        hm.receiveShadow = true;
        group.add(hm);
      }
      return;
    }

    // Tsing Yi · Tsing Ma Bridge (hk_tsingyi):
    // 0..68% double-deck marine viaduct lips; 68..88% Tsing Yi hillside embankments; 88..100% Cheung Tsing Tunnel bore (skip!)
    if (biome.isHkTsingYi) {
      const bridgeNodes = nodes.filter((nd) => nd.localS <= STAGE_LEN * 0.685);
      if (bridgeNodes.length >= 2) {
        const girderGeo = buildRibbonGeo(
          THREE,
          bridgeNodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 5.15), -(hw + 4.45)] : [hw + 4.45, hw + 5.15];
          },
          0.02,
          () => [0, 1],
          12.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + 4.85 ? -1.2 : 0;
          },
          null,
          true
        );
        const gm = new THREE.Mesh(girderGeo, viaductDeckMat);
        gm.receiveShadow = true;
        group.add(gm);
      }
      const hillNodes = nodes.filter((nd) => nd.localS >= STAGE_LEN * 0.675 && nd.localS <= STAGE_LEN * 0.885);
      if (hillNodes.length >= 2) {
        const slopeGeo = buildRibbonGeo(
          THREE,
          hillNodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 95.0), -(hw + 4.45)] : [hw + 4.45, hw + 95.0];
          },
          -0.02,
          () => [0, 1],
          22.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            const out = Math.max(0, Math.abs(d) - (hw + 7.5));
            const endBlend = smoothstep((nd.localS - STAGE_LEN * 0.675) / 80);
            return out * 0.42 * endBlend;
          },
          null,
          true,
          groundColorFn
        );
        const hm = new THREE.Mesh(slopeGeo, hillMat);
        hm.receiveShadow = true;
        group.add(hm);
      }
      return;
    }

    // Route 3 · Tsing Kwai Highway (hk_route3):
    // 0..24% Cheung Tsing Tunnel east bore (skip!); 24..100% elevated viaduct + Kwai Chung Container quay (R) + Lai Chi Kok apron (L)!
    if (biome.isHkRoute3) {
      const baseGroundY = nodes[0] ? nodes[0].y : 0;
      const openNodes = nodes.filter((nd) => nd.localS >= STAGE_LEN * 0.235);
      if (openNodes.length >= 2) {
        const girderGeo = buildRibbonGeo(
          THREE,
          openNodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 5.4), -(hw + 4.45)] : [hw + 4.45, hw + 5.4];
          },
          0.02,
          () => [0, 1],
          12.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + 4.85 ? -2.8 : 0;
          },
          null,
          true
        );
        const gm = new THREE.Mesh(girderGeo, viaductDeckMat);
        gm.receiveShadow = true;
        group.add(gm);
      }
      const quayStart = side > 0 ? 0.46 : 0.48;
      const quayNodes = nodes.filter((nd) => nd.localS >= STAGE_LEN * quayStart && nd.localS <= STAGE_LEN * 0.985);
      if (quayNodes.length >= 2) {
        const quayGeo = buildRibbonGeo(
          THREE,
          quayNodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return side < 0 ? [-(hw + 125.0), -(hw + 5.2)] : [hw + 5.2, hw + 135.0];
          },
          -0.04,
          () => [0, 1],
          24.0,
          (d, nd) => Math.min(-0.04, baseGroundY - nd.y),
          null,
          true
        );
        const qm = new THREE.Mesh(quayGeo, viaductDeckMat);
        qm.receiveShadow = true;
        group.add(qm);
      }
      return;
    }

    // Sheung Wan (hk_sheungwan): Left = 26m Victoria Harbour waterfront promenade + -12m seawall; Right = 86m urban sidewalk!
    if (biome.isHkSheungWan) {
      const leftEdge = 26.0;
      const stripGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + leftEdge), -(hw + 4.45)] : [hw + 4.45, hw + 86.0];
        },
        -0.01,
        () => [0, 1],
        22.0,
        () => 0,
        null,
        true
      );
      const sm = new THREE.Mesh(stripGeo, viaductDeckMat);
      sm.receiveShadow = true;
      group.add(sm);
      if (side < 0) {
        const wallGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [-(hw + leftEdge + 1.0), -(hw + leftEdge - 0.2)];
          },
          -0.01,
          () => [0, 1],
          22.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + leftEdge + 0.2 ? -12.0 : 0;
          },
          null,
          true
        );
        group.add(new THREE.Mesh(wallGeo, viaductDeckMat));
      }
      return;
    }

    // Harbor Tunnel: enclosed by arched tunnel rings (skip open outdoor terrain ribbons)
    if (biome.isTunnel) return;

    // Bayfront Viaduct, Tokyo C1 Loop & Tokyo Tower (Shiba Park): elevated bridge box-girder lip on BOTH sides!
    if (biome.isViaduct || biome.isTokyoC1 || biome.isTokyoTower) {
      const girderGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + 5.2), -(hw + 4.45)] : [hw + 4.45, hw + 5.2];
        },
        0.02,
        () => [0, 1],
        12.0,
        (d, nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return Math.abs(d) > hw + 4.85 ? -2.2 : 0;
        },
        null,
        true
      );
      const girderMesh = new THREE.Mesh(girderGeo, viaductDeckMat);
      girderMesh.receiveShadow = true;
      group.add(girderMesh);
      return;
    }

    // Shibuya Crossing, Mong Kok & Causeway Bay: wide flat urban sidewalks on BOTH sides
    if (biome.isShibuya || biome.isHkCity) {
      const walkGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + 82.0), -(hw + 4.45)] : [hw + 4.45, hw + 82.0];
        },
        -0.01,
        () => [0, 1],
        20.0,
        () => 0,
        null,
        true
      );
      const walkMesh = new THREE.Mesh(walkGeo, viaductDeckMat);
      walkMesh.receiveShadow = true;
      group.add(walkMesh);
      return;
    }

    // Tsim Sha Tsui: Left = wide Salisbury Road urban sidewalk; Right = 28m granite harbourfront promenade + -12m seawall into Victoria Harbour!
    if (biome.isHkTst) {
      const rightEdge = 28.0;
      const stripGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + 86.0), -(hw + 4.45)] : [hw + 4.45, hw + rightEdge];
        },
        -0.01,
        () => [0, 1],
        22.0,
        () => 0,
        null,
        true
      );
      const stripMesh = new THREE.Mesh(stripGeo, viaductDeckMat);
      stripMesh.receiveShadow = true;
      group.add(stripMesh);
      if (side > 0) {
        const wallGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [hw + rightEdge - 0.2, hw + rightEdge + 1.0];
          },
          -0.01,
          () => [0, 1],
          22.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + rightEdge + 0.2 ? -12.0 : 0;
          },
          null,
          true
        );
        group.add(new THREE.Mesh(wallGeo, viaductDeckMat));
      }
      return;
    }

    // Island Eastern Corridor (IEC): High elevated marine viaduct with box-girder lips on BOTH sides!
    // Left = open Victoria Harbour 25m below; Right = ground-level North Point / Quarry Bay shoreline apron below the elevated deck!
    if (biome.isHkIec) {
      const baseGroundY = nodes[0] ? nodes[0].y : 0;
      const girderGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + 5.45), -(hw + 4.45)] : [hw + 4.45, hw + 5.45];
        },
        0.02,
        () => [0, 1],
        12.0,
        (d, nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return Math.abs(d) > hw + 4.88 ? -2.8 : 0;
        },
        null,
        true
      );
      const girderMesh = new THREE.Mesh(girderGeo, viaductDeckMat);
      girderMesh.receiveShadow = true;
      group.add(girderMesh);

      if (side > 0) {
        // Right-side urban shoreline / East Coast promenade stays anchored at ground level (baseGroundY),
        // dropping cleanly underneath the viaduct as the IEC climbs its +14.5m entry upslope!
        const landGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [hw + 5.2, hw + 96.0];
          },
          -0.04,
          () => [0, 1],
          22.0,
          (d, nd) => Math.min(-0.04, baseGroundY - nd.y),
          null,
          true
        );
        const landMesh = new THREE.Mesh(landGeo, viaductDeckMat);
        landMesh.receiveShadow = true;
        group.add(landMesh);

        // Seawall drop from right shoreline edge down into harbour water beneath the marine viaduct
        const seawallGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [hw + 4.4, hw + 5.3];
          },
          -0.04,
          () => [0, 1],
          18.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            const groundOff = Math.min(-0.04, baseGroundY - nd.y);
            return d < hw + 4.9 ? groundOff - 12.0 : groundOff;
          },
          null,
          true
        );
        group.add(new THREE.Mesh(seawallGeo, viaductDeckMat));
      }
      return;
    }

    // Taikoo Shing: Left = 24m Quarry Bay Park waterfront promenade + -12m seawall into Golden Sunrise Harbour; Right = Taikoo Place & Cityplaza urban plaza!
    if (biome.isHkTaikoo) {
      const leftEdge = 24.0;
      const stripGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + leftEdge), -(hw + 4.45)] : [hw + 4.45, hw + 88.0];
        },
        -0.01,
        () => [0, 1],
        22.0,
        () => 0,
        null,
        true
      );
      const stripMesh = new THREE.Mesh(stripGeo, viaductDeckMat);
      stripMesh.receiveShadow = true;
      group.add(stripMesh);
      if (side < 0) {
        const wallGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [-(hw + leftEdge + 1.0), -(hw + leftEdge - 0.2)];
          },
          -0.01,
          () => [0, 1],
          22.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + leftEdge + 0.2 ? -12.0 : 0;
          },
          null,
          true
        );
        group.add(new THREE.Mesh(wallGeo, viaductDeckMat));
      }
      return;
    }

    // Daikoku PA: wide concrete parking aprons on BOTH sides (painted bays texture), with -12 seawall drop into bay water!
    if (biome.isDaikoku) {
      const apronMat = new THREE.MeshStandardMaterial({
        color: 0xd6dce6,
        map: textures.daikokuApron || null,
        roughness: 0.88,
        metalness: 0.08,
      });
      const apronGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + 42.0), -(hw + 4.45)] : [hw + 4.45, hw + 42.0];
        },
        -0.02,
        () => [0, 1],
        24.0,
        () => 0,
        null,
        true
      );
      const apronMesh = new THREE.Mesh(apronGeo, apronMat);
      apronMesh.receiveShadow = true;
      group.add(apronMesh);

      // -12 concrete seawall skirt dropping cleanly into bay water along outer edge
      const wallGeo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + 43.2), -(hw + 41.8)] : [hw + 41.8, hw + 43.2];
        },
        -0.02,
        () => [0, 1],
        24.0,
        (d, nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return Math.abs(d) > hw + 42.2 ? -12.0 : 0;
        },
        null,
        true
      );
      group.add(new THREE.Mesh(wallGeo, viaductDeckMat));
      return;
    }

    // Tokyo Port, C1 Airport Route & Yokohama Factory:
    // Left (inland) = wide solid dark concrete/tarmac apron; Right (waterfront) = concrete quay/runway strip + -12 seawall drop into bay/canal water!
    if (biome.isPort || biome.isAirport || biome.isFactory) {
      const rightEdge = biome.isPort ? 38.0 : 24.0;
      if (side < 0) {
        const apronGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [-(hw + 88.0), -(hw + 4.45)];
          },
          -0.02,
          () => [0, 1],
          24.0,
          () => 0,
          null,
          true
        );
        const apronMesh = new THREE.Mesh(apronGeo, viaductDeckMat);
        apronMesh.receiveShadow = true;
        group.add(apronMesh);
      } else {
        const quayGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [hw + 4.45, hw + rightEdge];
          },
          -0.02,
          () => [0, 1],
          24.0,
          () => 0,
          null,
          true
        );
        const quayMesh = new THREE.Mesh(quayGeo, viaductDeckMat);
        quayMesh.receiveShadow = true;
        group.add(quayMesh);

        // Deep -12.0 vertical concrete seawall skirt dropping into bay/canal water
        const wallGeo = buildRibbonGeo(
          THREE,
          nodes,
          (nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return [hw + rightEdge - 0.2, hw + rightEdge + 1.0];
          },
          -0.02,
          () => [0, 1],
          24.0,
          (d, nd) => {
            const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
            return Math.abs(d) > hw + rightEdge + 0.2 ? -12.0 : 0;
          },
          null,
          true
        );
        const wallMesh = new THREE.Mesh(wallGeo, viaductDeckMat);
        wallMesh.receiveShadow = true;
        group.add(wallMesh);
      }
      return;
    }

    const isCausewaySide = Boolean(biome.isCauseway);
    const isBeachRight = side > 0 && biome.coastal && !biome.isCliff && !isCausewaySide;
    const isCliffRight = side > 0 && biome.isCliff;
    const isDesert = biome.id === 'desert';
    const mat = (isBeachRight || isCausewaySide)
      ? sandMat
      : (biome.isCliff ? cliffMat : (isDesert ? hillMat : hillMat));

    const stops = isCausewaySide
      ? [4.45, 11, 28, 48]
      : isBeachRight
        ? [4.45, 16, 52]
        : isCliffRight
          ? [4.45, 9, 22, 46]
          : [4.45, 10, 28, 56, 86, 118];

    const blendFromCoastalRight =
      stageData.stageIndex > 0 &&
      side > 0 &&
      !biome.coastal &&
      Boolean(stageData.prevBiome?.coastal) &&
      (stageData.entryFromSide === 'right' || stageData.entryFromSide === null);
    const prevSeaY = stageData.prevSeaLevel ?? -2.4;

    for (let st = 0; st < stops.length - 1; st++) {
      const oA = stops[st];
      const oB = stops[st + 1];
      const geo = buildRibbonGeo(
        THREE,
        nodes,
        (nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          return side < 0 ? [-(hw + oB), -(hw + oA)] : [hw + oA, hw + oB];
        },
        0.005,
        () => [oA / 24, oB / 24],
        24.0,
        (d, nd) => {
          const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
          const distOut = Math.max(0, Math.abs(d) - (hw + 4.45));
          if (distOut <= 0.5) return 0;
          const bRamp = boundaryHillScale(nd);
          if (isCausewaySide) {
            // Coral Causeway: low sandy embankment plunging cleanly into shallow turquoise water on BOTH sides,
            // with intermittent gentle tropical coral islets rising just above sea level!
            const frac = clamp(distOut / (48 - 4.45), 0, 1);
            const targetWorldY = stageData.seaLevel - 1.5;
            const isletWave = Math.sin(nd.s * 0.011 + (side < 0 ? 0.5 : 3.4));
            const isletMask = isletWave > 0.30 ? smoothstep((isletWave - 0.30) / 0.50) * Math.sin(frac * Math.PI) : 0;
            const baseDrop = (targetWorldY - nd.y) * Math.pow(frac, 0.72);
            return baseDrop + isletMask * 2.15 * bRamp;
          }
          if (isBeachRight) {
            const frac = clamp(distOut / (52 - 4.45), 0, 1);
            const targetWorldY = stageData.seaLevel - 1.4;
            return (targetWorldY - nd.y) * Math.pow(frac, 0.85);
          }
          if (isCliffRight) {
            // Dramatic rocky cliff plunge right from the coastal parapet into deep-orange ocean!
            const frac = clamp(distOut / (46 - 4.45), 0, 1);
            const targetWorldY = stageData.seaLevel - 2.2;
            return (targetWorldY - nd.y) * Math.pow(frac, 0.58);
          }
          // Natural rounded ridge profile returning smoothly to y=0 at distOut=112m
          const u = clamp(distOut / 112, 0, 1);
          const ridge = Math.pow(Math.sin(u * Math.PI), 1.15);
          const wave = 0.60 + 0.40 * Math.sin(nd.s * 0.013 + (side < 0 ? 0 : 2.1));
          let h = Math.min(44, Math.max(0, ridge * 28 * biome.hillAmp * wave * bRamp));

          if (blendFromCoastalRight && nd.localS < 240) {
            const coastFade = 1 - smoothstep(nd.localS / 240);
            const beachFrac = clamp(distOut / (52 - 4.45), 0, 1);
            const coastalDrop = ((prevSeaY - 1.4) - nd.y) * Math.pow(beachFrac, 0.85);
            h = lerp(h, coastalDrop, coastFade);
          }
          return h;
        },
        null,
        true,
        (isBeachRight || isCausewaySide) ? null : groundColorFn
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  const runTerrainPhase = () => {
    addTerrain(mainNodes, -1, false);
    addTerrain(mainNodes, 1, false);
    if (stageData.hasFork && stageData.leftBranch && stageData.rightBranch) {
      addTerrain(stageData.leftBranch, -1, true);
      addTerrain(stageData.rightBranch, 1, true);
    }
  };

  // Biome-specific barriers (shared cached PBR materials & post geometries!)
  const isCanyon = biome.id === 'canyon';
  const isRiviera = biome.id === 'riviera';
  const isCliff = biome.id === 'cliffside';
  const isAlpine = biome.id === 'alpine';
  const isCauseway = biome.id === 'causeway';
  const isDesert = biome.id === 'desert';
  const isViaduct = biome.id === 'viaduct';

  const barrierKey = isCanyon
    ? 'canyon'
    : isAlpine
      ? 'alpine'
      : isCauseway
        ? 'causeway'
        : isCliff
          ? 'cliff'
          : isDesert
            ? 'desert'
            : isViaduct
              ? 'viaduct'
              : isRiviera
                ? 'riviera'
                : 'default';
  const bStyle = mats.barrierStyles[barrierKey] || mats.barrierStyles.default;
  const barrierRailMat = bStyle.rail;
  const barrierFaceMat = bStyle.face;
  const barrierPostMat = bStyle.post;
  const barrierPostGeo = bStyle.postGeo;

  const addGuardrail = (nodes, side, isBranchOuter = false, targetGroup = group) => {
    const railTopY = isCliff || isAlpine || isViaduct ? 0.92 : 0.84;
    const railHalfW = isCliff || isAlpine || isViaduct ? 0.24 : 0.14;
    const railGeo = buildRibbonGeo(
      THREE,
      nodes,
      (nd) => {
        const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
        const off = side * (hw + 4.25);
        return [off - railHalfW, off + railHalfW];
      },
      railTopY,
      () => [0, 1],
      10.0
    );
    targetGroup.add(new THREE.Mesh(railGeo, barrierRailMat));

    // Vertical barrier face so guardrail reads as a solid highway barrier from chase camera
    const faceDrop = isCliff || isAlpine || isViaduct ? -0.78 : -0.32;
    const beamFaceGeo = buildRibbonGeo(
      THREE,
      nodes,
      (nd) => {
        const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
        const off = side * (hw + 4.18);
        return [off - 0.01, off + 0.01];
      },
      railTopY,
      () => [0, 1],
      10.0,
      (d, nd) => {
        const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
        const off = side * (hw + 4.18);
        return d < off ? faceDrop : 0;
      }
    );
    targetGroup.add(new THREE.Mesh(beamFaceGeo, barrierFaceMat));

    const postNodes = [];
    for (let i = 0; i < nodes.length; i += 3) {
      postNodes.push(nodes[i]);
    }
    const inst = new THREE.InstancedMesh(barrierPostGeo, barrierPostMat, postNodes.length);
    inst.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < postNodes.length; i++) {
      const nd = postNodes[i];
      const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
      const rx = Math.cos(nd.yaw);
      const rz = Math.sin(nd.yaw);
      const off = side * (hw + 4.35);
      dummy.position.set(nd.x + rx * off, nd.y + (isCanyon || isCliff || isViaduct ? 0.49 : 0.44), nd.z + rz * off);
      dummy.rotation.set(0, -nd.yaw, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    targetGroup.add(inst);
  };

  const stubs = { left: null, right: null };
  const runRoadsPhase = () => {
    runRoadsCore();
    if (!biome.isTunnel && !biome.isTokyoC1 && !biome.isTokyoTower && !biome.isShibuya && !biome.isHkCity && !biome.isHkTst && !biome.isHkSheungWan) {
      if (biome.isHkTsingYi) {
        const gNodes = mainNodes.filter((nd) => nd.localS >= STAGE_LEN * 0.68 && nd.localS <= STAGE_LEN * 0.88);
        if (gNodes.length >= 2) {
          addGuardrail(gNodes, -1, false);
          addGuardrail(gNodes, 1, false);
        }
      } else if (biome.isHkRoute3) {
        const gNodes = mainNodes.filter((nd) => nd.localS >= STAGE_LEN * 0.24);
        if (gNodes.length >= 2) {
          addGuardrail(gNodes, -1, false);
          addGuardrail(gNodes, 1, false);
        }
      } else {
        addGuardrail(mainNodes, -1, false);
        addGuardrail(mainNodes, 1, false);
      }
    }
    if (stageData.hasFork && stageData.leftBranch && stageData.rightBranch) {
      addGuardrail(stageData.leftBranch, -1, true);
      addGuardrail(stageData.rightBranch, 1, true);
      addGuardrail(stageData.leftBranch.slice(innerRailStartOffset), 1, true);
      addGuardrail(stageData.rightBranch.slice(innerRailStartOffset), -1, true);

      const buildForkStub = (branchArr, side) => {
        const stubGroup = new THREE.Group();
        const end = branchArr[branchArr.length - 1];
        const fx = Math.sin(end.yaw);
        const fz = -Math.cos(end.yaw);
        const stubNodes = [];
        const steps = 12; // 48m
        for (let i = 0; i <= steps; i++) {
          stubNodes.push({
            x: end.x + fx * i * STEP,
            y: end.y,
            z: end.z + fz * i * STEP,
            yaw: end.yaw,
            bank: 0,
            halfWidth: BASE_HALF_W,
            localS: STAGE_LEN + i * STEP,
            s: end.s + i * STEP,
          });
        }
        const roadGeo = buildRibbonGeo(THREE, stubNodes, () => [-BASE_HALF_W, BASE_HALF_W], 0.03, () => [0, 1], 14.0);
        const roadM = new THREE.Mesh(roadGeo, asphaltMat);
        roadM.receiveShadow = true;
        stubGroup.add(roadM);
        const curbW = 1.25;
        for (const sgn of [-1, 1]) {
          const cGeo = buildRibbonGeo(
            THREE,
            stubNodes,
            () => (sgn < 0 ? [-(BASE_HALF_W + curbW), -BASE_HALF_W] : [BASE_HALF_W, BASE_HALF_W + curbW]),
            0.08,
            () => [0, 1],
            8.0
          );
          stubGroup.add(new THREE.Mesh(cGeo, curbMat));
        }
        addGuardrail(stubNodes, -1, true, stubGroup);
        addGuardrail(stubNodes, 1, true, stubGroup);
        group.add(stubGroup);
        return stubGroup;
      };
      stubs.left = buildForkStub(stageData.leftBranch, 'left');
      stubs.right = buildForkStub(stageData.rightBranch, 'right');
    }
  };

  // Animated landmark tracker (e.g. rotating lighthouse beams)
  const animated = [];

  // Place standalone hero landmarks, signs, billboards & gantries
  const placeOn = (nd, sideOffset, obj, extraY = 0, yawAdd = 0) => {
    if (innerSide !== 0 && nd.localS < 72 && sideOffset * innerSide > 20) {
      disposeObjectTree(THREE, obj);
      return;
    }
    const rx = Math.cos(nd.yaw);
    const rz = Math.sin(nd.yaw);
    obj.position.set(nd.x + rx * sideOffset, nd.y + extraY, nd.z + rz * sideOffset);
    obj.rotation.y = -nd.yaw + yawAdd;
    group.add(obj);
  };

  // Instanced prop transform buckets (flushed once per biome template -> dramatically fewer draw calls!)
  const tpl = getBiomePropTemplates(THREE, textures);
  const buckets = {
    palm: [],
    neonPalm: [],
    umbrella: [],
    lifeguard: [],
    sailboat: [],
    redwood: [],
    canyonMesa: [],
    alpineRock: [],
    pine: [],
    cactus: [],
    sunbeam: [],
    resortVilla: [],
    marinaPost: [],
    streetLampLeftLit: [],
    streetLampRightLit: [],
    lightPool: [],
    neonTower: [],
    cliffBoulder: [],
    coastalCypress: [],
    desertMesa: [],
    joshuaTree: [],
    desertMarker: [],
    viaductPier: [],
    viaductBollard: [],
    alpineCliff: [],
    pierPost: [],
    buoyLight: [],
    tokyoJerseyWall: [],
    tokyoSodiumLampLeft: [],
    tokyoSodiumLampRight: [],
    tokyoSkyscraper: [],
    wanganHedgeFence: [],
    wanganCyanChevron: [],
    wanganOfficeA: [],
    wanganOfficeB: [],
    wanganWarehouse: [],
    wanganIndustrialPipes: [],
    tunnelRing: [],
    portGantryCrane: [],
    portGantryCraneHoist: [],
    shippingContainerStack: [],
    portLightMast: [],
    daikokuRestBuilding: [],
    daikokuFloodlight: [],
    daikokuApronSlab: [],
    shibaChevronBarrierLeft: [],
    shibaChevronBarrierRight: [],
    shibaParkTree: [],
    shibaGlassSkyscraper: [],
    toranomonGlassTower: [],
    shibuyaNeonBuilding: [],
    shibuyaTsutayaBlock: [],
    shibuyaMagnetBlock: [],
    shibuyaModernRetail: [],
    shibuyaGlassTower: [],
    shibuyaStreetTree: [],
    shibuyaSidewalkGuardrail: [],
    shibuyaPedestrianSignal: [],
    factoryCrackingTower: [],
    factoryGasSpheres: [],
    factorySmokestack: [],
    factoryTankCluster: [],
    factoryFloodlightMast: [],
    airportTerminalBlock: [],
    airportApronMast: [],
    airportPerimeterFence: [],
    airportRunwayLightBlue: [],
    airportRunwayLightBar: [],
    hkStreetBlockA: [],
    hkStreetBlockB: [],
    hkStreetBlockC: [],
    hkStreetBlockD: [],
    hkStreetBlockE: [],
    hkStreetBlockF: [],
    hkSidewalkRail: [],
    hkTrafficLight: [],
    hkTramShelter: [],
    hkRedMinibus: [],
    hkHighRise: [],
    hkChtRing: [],
    hkNoiseBarrier: [],
    hkHarbourBoat: [],
    tsingMaDeckBay: [],
    hkModernTunnelRing: [],
    hkCwbTunnelRing: [],
  };

  const pushProp = (key, nd, sideOffset, opts = {}) => {
    if (innerSide !== 0 && nd.localS < 72 && sideOffset * innerSide > 20) return;
    const rx = Math.cos(nd.yaw);
    const rz = Math.sin(nd.yaw);
    const sc = opts.scale ?? 1;
    if (!buckets[key]) buckets[key] = [];
    buckets[key].push({
      x: nd.x + rx * sideOffset,
      y: nd.y + (opts.y || 0),
      z: nd.z + rz * sideOffset,
      rx: opts.rx || 0,
      ry: -nd.yaw + (opts.yawAdd || 0),
      rz: opts.rz || 0,
      sx: opts.sx ?? sc,
      sy: opts.sy ?? sc,
      sz: opts.sz ?? sc,
      color: opts.color,
    });
  };

  const boardTitles = [
    ['COAST 2 COAST', 'SUNSET EXPRESS', '#ff5b3e'],
    ['PACIFIC PIER', 'OPEN 24 HOURS', '#21c6be'],
    ['TURBO RESORT', 'ROUTE 86 WEST', '#ff9c2a'],
    ['DRIVE-IN', 'MIDNIGHT SYNTH', '#ff4d7e'],
  ];
  const desertSignTitles = [
    ['MIRAGE MOTEL', 'VACANCY · POOL', '#ff4db8'],
    ['STARLIGHT DINER', 'OPEN 24 HOURS', '#38e8ff'],
    ['SUNSET GAS', 'LAST STOP 80 MI', '#ff9e2c'],
    ['MOJAVE LOUNGE', 'COCKTAILS · 86', '#ff5b5b'],
    ['ROUTE 86 INN', 'COLOR TV · A/C', '#c864ff'],
  ];
  const neonBoardTitles = [
    ['STARLIGHT CLUB', 'OPEN TILL DAWN', '#ff3ea5'],
    ['SYNTHWAVE 86', 'FM STEREO LIVE', '#21f0e6'],
    ['TURBO ARCADE', 'INSERT COIN', '#ff9e2c'],
    ['NEON PALMS', 'MOTEL & LOUNGE', '#ff4d7e'],
    ['PACIFIC NIGHTS', 'COASTAL EXPRESS', '#6e8bff'],
    ['OUTRUN MOTEL', 'VACANCY · 24H', '#ff6438'],
  ];

  const umbrellaColors = [0xf24b4b, 0x17a2c4, 0xf7b825, 0xff6f61];
  const mesaColors = [0xc96a42, 0xb85838, 0xd4834e, 0xa84e34];
  const cliffColors = [0xa85b42, 0x8f4938, 0xc26e4a, 0x7b3e30];
  const desertMesaColors = [0xa65d58, 0x8c4c58, 0xb86d54, 0x7d4554];
  const villaColors = [0xfae6d2, 0xffb8a8, 0xc7ebd8, 0xffd2b8, 0xf2e8c9];
  const alpineRockColors = [0x7d8d9e, 0x677586, 0x8e9cac];
  const towerTints = [0xffffff, 0xffe4f2, 0xd8f4ff];

  const hillHeightAt = (nd, distOut, side) => {
    if (distOut <= 0.5) return 0;
    const bRamp = boundaryHillScale(nd);
    const u = clamp(distOut / 112, 0, 1);
    const ridge = Math.pow(Math.sin(u * Math.PI), 1.15);
    const wave = 0.60 + 0.40 * Math.sin(nd.s * 0.013 + (side < 0 ? 0 : 2.1));
    return Math.min(44, Math.max(0, ridge * 28 * biome.hillAmp * wave * bRamp));
  };

  const propEndS = stageData.hasFork
    ? FORK_WIDEN_START - 80
    : stageData.isFinal
      ? FINISH_LOCAL_S - 80
      : STAGE_LEN - 120;

  let propCursor = 3;
  const propEndIdx = mainNodes.length - 4;
  const runPropScanStep = (budgetMs, t0) => {
    let processed = 0;
    for (; propCursor < propEndIdx; propCursor++) {
      const i = propCursor;
      if (processed >= 120 && nowMs() - t0 >= budgetMs) {
        return false;
      }
      processed++;
    const nd = mainNodes[i];
    const ls = nd.localS;
    const hw = nd.halfWidth;

    // Curve chevron signs automatically on outer edge of sharp bends (skip inside enclosed tunnel)
    if (!biome.isTunnel && Math.abs(nd.curvature) >= 0.0044 && i % 5 === 0) {
      const outerSide = nd.curvature > 0 ? -1 : 1;
      const chev = createChevronSign(THREE, nd.curvature > 0 ? 1 : -1);
      placeOn(nd, outerSide * (hw + 5.6), chev);
    }

    // Periodic crisp retro billboards (Mojave neon pole signs in Desert, dense neon boards on Strip, skip on Viaduct & Tokyo Wangan)
    const isTokyoBiome = Boolean(
      biome.isTokyoC1 || biome.isShibuya || biome.isTokyoTower ||
      biome.isAirport || biome.isFactory || biome.isTunnel || biome.isDaikoku || biome.isPort || biome.isHk
    );
    if (biome.id === 'neon') {
      if (ls > 80 && ls < propEndS && i % 40 === 16) {
        const idx = Math.floor(i / 40);
        const side = idx % 2 === 0 ? -1 : 1;
        const [t, s, c] = neonBoardTitles[idx % neonBoardTitles.length];
        placeOn(nd, side * (hw + 11.8), createBillboard(THREE, textures, t, s, c, true), 0, side * -0.18);
      }
    } else if (biome.id === 'desert') {
      if (ls > 100 && ls < propEndS && i % 54 === 20) {
        const idx = Math.floor(i / 54);
        const side = idx % 2 === 0 ? -1 : 1;
        const [t, s, c] = desertSignTitles[idx % desertSignTitles.length];
        placeOn(nd, side * (hw + 10.2), createDesertNeonSign(THREE, textures, t, s, c), -0.4, side * -0.22);
      }
    } else if (!biome.isViaduct && !biome.isCauseway && !isTokyoBiome && ls > 120 && ls < propEndS && i % 62 === 22) {
      const idx = Math.floor(i / 62);
      const side = biome.isCliff ? -1 : (idx % 2 === 0 ? -1 : 1);
      const [t, s, c] = boardTitles[idx % boardTitles.length];
      placeOn(nd, side * (hw + 11.5), createBillboard(THREE, textures, t, s, c, false), 0, side * -0.12);
    }

    // Biome-specific rich 3D scenery
    if (biome.id === 'beach') {
      if (i % 5 === 0 && rng() < 0.90) {
        pushProp('palm', nd, -(hw + 8.5 + rng() * 14), { y: 0.3, scale: 0.92 + rng() * 0.45, yawAdd: (rng() - 0.5) * 0.7 });
      }
      if (i % 9 === 3) {
        pushProp('palm', nd, -(hw + 24 + rng() * 20), { y: 1.4, scale: 1.15 + rng() * 0.4, yawAdd: (rng() - 0.5) * 0.9 });
      }
      if (i % 8 === 1 && rng() < 0.70) {
        pushProp('palm', nd, hw + 8.5 + rng() * 8, { y: lerp(0, stageData.seaLevel - nd.y, 0.14), scale: 0.85 + rng() * 0.35, yawAdd: Math.PI + (rng() - 0.5) * 0.6 });
      }
      if (i % 13 === 5 && ls < propEndS) {
        pushProp('umbrella', nd, hw + 14 + rng() * 12, {
          y: lerp(0, stageData.seaLevel - nd.y, 0.30),
          scale: 0.95 + rng() * 0.25,
          yawAdd: rng() * Math.PI * 2,
          color: umbrellaColors[Math.floor(rng() * umbrellaColors.length)],
        });
      }
      if (i % 64 === 24 && ls < propEndS) {
        pushProp('lifeguard', nd, hw + 19, {
          y: lerp(0, stageData.seaLevel - nd.y, 0.24),
          yawAdd: -Math.PI * 0.35,
          scale: 1.0,
        });
      }
      if (i % 32 === 12) {
        pushProp('sailboat', nd, hw + 68 + rng() * 38, {
          y: stageData.seaLevel - nd.y,
          yawAdd: Math.PI * 0.4 + rng() * 0.4,
          scale: 0.95 + rng() * 0.35,
        });
      }
      if (i === 130 || i === 420 || i === 700) {
        const lh = createLighthouse(THREE, textures);
        placeOn(nd, hw + 32, lh, stageData.seaLevel - nd.y);
        if (lh.userData.beamGroup) animated.push(lh.userData.beamGroup);
      }
    } else if (biome.id === 'canyon') {
      if (i % 6 === 0) {
        const sx = 1.2 + rng() * 1.4;
        pushProp('canyonMesa', nd, -(hw + 14 + rng() * 24), {
          y: 0.4,
          sx: sx * (0.9 + rng() * 0.35),
          sy: sx * (1.0 + rng() * 0.45),
          sz: sx * (0.9 + rng() * 0.35),
          yawAdd: rng() * Math.PI * 2,
          color: mesaColors[Math.floor(rng() * mesaColors.length)],
        });
      }
      if (i % 7 === 3) {
        const sx = 1.1 + rng() * 1.25;
        pushProp('canyonMesa', nd, hw + 14 + rng() * 24, {
          y: 0.4,
          sx: sx * (0.9 + rng() * 0.35),
          sy: sx * (0.95 + rng() * 0.45),
          sz: sx * (0.9 + rng() * 0.35),
          yawAdd: rng() * Math.PI * 2,
          color: mesaColors[Math.floor(rng() * mesaColors.length)],
        });
      }
      if (i % 9 === 4) {
        const rwSide = (i % 18 === 4) ? -1 : 1;
        pushProp('redwood', nd, rwSide * (hw + 10.5 + rng() * 14), {
          y: 0.15,
          scale: 0.95 + rng() * 0.55,
          yawAdd: rng() * Math.PI * 2,
        });
      }
      if (i % 11 === 2) {
        pushProp('cactus', nd, (rng() < 0.5 ? -1 : 1) * (hw + 7.5 + rng() * 10), {
          y: 0.1,
          scale: 0.9 + rng() * 0.42,
          yawAdd: rng() * Math.PI,
        });
      }
      // Dramatic natural terracotta rock arches spaced across the 3.8km canyon
      if (i === 55 || i === 260 || i === 510 || i === 740) {
        placeOn(nd, 0, createCanyonArch(THREE, textures, 31));
      }
      // Angled warm sunbeam / god-ray planes slanting from left canyon crest across the road
      if (i % 72 === 34 && ls > 100 && ls < propEndS) {
        pushProp('sunbeam', nd, -4.0, {
          y: 18.0,
          rz: 0.58,
          scale: 1.0,
        });
      }
    } else if (biome.id === 'riviera') {
      if (i % 24 === 6 && ls < propEndS) {
        const vOff = 18.5;
        pushProp('resortVilla', nd, -(hw + vOff), {
          y: hillHeightAt(nd, vOff - 4.45, -1) - 0.5,
          scale: 0.95 + rng() * 0.30,
          color: villaColors[Math.floor(rng() * villaColors.length)],
        });
      }
      if (i % 6 === 0) {
        pushProp('palm', nd, -(hw + 8.8 + rng() * 8), { y: 0.3, scale: 0.95 + rng() * 0.4, yawAdd: (rng() - 0.5) * 0.7 });
      }
      if (i % 10 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.2));
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
      }
      if (i % 14 === 2 && ls < propEndS) {
        pushProp('marinaPost', nd, hw + 14.5, { y: lerp(0, stageData.seaLevel - nd.y, 0.25) });
      }
      if (i % 13 === 4 && ls < propEndS) {
        pushProp('umbrella', nd, hw + 14 + rng() * 12, {
          y: lerp(0, stageData.seaLevel - nd.y, 0.32),
          scale: 0.92 + rng() * 0.25,
          yawAdd: rng() * Math.PI * 2,
          color: umbrellaColors[Math.floor(rng() * umbrellaColors.length)],
        });
      }
      if (i % 30 === 14) {
        pushProp('sailboat', nd, hw + 68 + rng() * 32, {
          y: stageData.seaLevel - nd.y,
          yawAdd: Math.PI * 0.42 + rng() * 0.3,
          scale: 0.95 + rng() * 0.35,
        });
      }
    } else if (biome.id === 'cliffside') {
      // Golden Cliffside (Stage 3): Crimson sunset cliffs, coastal cypresses, concrete gallery overpasses & deep-orange sea drop-off!
      if (i % 6 === 0) {
        const off = 11.5 + rng() * 20;
        const sc = 1.05 + rng() * 1.35;
        pushProp('cliffBoulder', nd, -(hw + off), {
          y: hillHeightAt(nd, off - 4.45, -1) - 0.8,
          sx: sc * (0.9 + rng() * 0.4),
          sy: sc * (1.0 + rng() * 0.55),
          sz: sc * (0.9 + rng() * 0.4),
          yawAdd: rng() * Math.PI * 2,
          color: cliffColors[Math.floor(rng() * cliffColors.length)],
        });
      }
      if (i % 8 === 3) {
        const off = 9.0 + rng() * 12;
        pushProp('coastalCypress', nd, -(hw + off), {
          y: hillHeightAt(nd, off - 4.45, -1) - 0.2,
          scale: 0.95 + rng() * 0.55,
          yawAdd: (rng() - 0.5) * 0.6,
        });
      }
      // Sea stacks & crag boulders poking out of the shimmering deep-orange ocean drop-off
      if (i % 15 === 5 && ls < propEndS) {
        pushProp('cliffBoulder', nd, hw + 38 + rng() * 28, {
          y: stageData.seaLevel - nd.y - 0.8,
          scale: 1.4 + rng() * 1.4,
          yawAdd: rng() * Math.PI * 2,
          color: cliffColors[Math.floor(rng() * cliffColors.length)],
        });
      }
      if (i % 34 === 16) {
        pushProp('sailboat', nd, hw + 78 + rng() * 38, {
          y: stageData.seaLevel - nd.y,
          yawAdd: Math.PI * 0.42 + rng() * 0.3,
          scale: 0.95 + rng() * 0.3,
        });
      }
      // Occasional dramatic short coastal rock/concrete gallery overpasses (PCH / Big Sur style)
      if ((i === 90 || i === 360 || i === 650) && ls < propEndS - 60) {
        placeOn(nd, 0, createCliffOverpass(THREE, textures, 28));
      }
      if (i === 230 || i === 540) {
        const lh = createLighthouse(THREE, textures);
        placeOn(nd, hw + 34, lh, stageData.seaLevel - nd.y + 1.2);
        if (lh.userData.beamGroup) animated.push(lh.userData.beamGroup);
      }
    } else if (biome.id === 'desert') {
      // Mirage Desert (Stage 4 Left): Violet dusk flat-topped mesas, Joshua trees, saguaro cacti & wooden mile markers!
      if (i % 9 === 0) {
        const sc = 1.25 + rng() * 1.6;
        const side = i % 18 === 0 ? -1 : 1;
        const off = 28 + rng() * 38;
        const groundY = Math.min(0, hillHeightAt(nd, off - 4.45, side));
        pushProp('desertMesa', nd, side * (hw + off), {
          y: groundY - 3.0,
          sx: sc * (1.1 + rng() * 0.45),
          sy: sc * (0.9 + rng() * 0.45),
          sz: sc * (1.0 + rng() * 0.4),
          yawAdd: rng() * Math.PI * 2,
          color: desertMesaColors[Math.floor(rng() * desertMesaColors.length)],
        });
      }
      if (i % 7 === 2) {
        const side = rng() < 0.5 ? -1 : 1;
        const off = 8.5 + rng() * 18;
        pushProp('joshuaTree', nd, side * (hw + off), {
          y: hillHeightAt(nd, off - 4.45, side) - 0.4,
          scale: 0.88 + rng() * 0.48,
          yawAdd: rng() * Math.PI * 2,
        });
      }
      if (i % 9 === 5) {
        const side = rng() < 0.5 ? -1 : 1;
        const off = 7.5 + rng() * 14;
        pushProp('cactus', nd, side * (hw + off), {
          y: hillHeightAt(nd, off - 4.45, side) - 0.45,
          scale: 0.92 + rng() * 0.42,
          yawAdd: rng() * Math.PI,
        });
      }
      if (i % 10 === 0) {
        pushProp('desertMarker', nd, -(hw + 5.2), { y: -0.35 });
        pushProp('desertMarker', nd, hw + 5.2, { y: -0.35 });
      }
    } else if (biome.id === 'viaduct') {
      // Bayfront Viaduct (Stage 4 Right): Illuminated cable-stayed towers, deck bollards, piers & distant harbor skyline!
      if (i % 11 === 0) {
        pushProp('viaductPier', nd, 0);
      }
      if (i % 5 === 0) {
        const colL = (i % 10 === 0) ? 0x38e8ff : 0xffb347;
        const colR = (i % 10 === 0) ? 0xffb347 : 0x38e8ff;
        pushProp('viaductBollard', nd, -(hw + 4.25), { y: 0.85, color: colL });
        pushProp('viaductBollard', nd, hw + 4.25, { y: 0.85, color: colR });
      }
      if (i % 12 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 4.9));
        pushProp('streetLampRightLit', nd, hw + 4.9);
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      // Illuminated cable-stayed suspension towers spanning the twilight expressway
      if (i > 40 && i < mainNodes.length - 50 && i % 85 === 60) {
        placeOn(nd, 0, createViaductTower(THREE, textures, 27));
      }
      // Distant lit harbor skyline rising cleanly from across the dark bay water
      if (i % 18 === 6) {
        for (const side of [-1, 1]) {
          const sx = 12 + rng() * 16;
          const sy = 26 + rng() * 48;
          const sz = 12 + rng() * 14;
          pushProp('neonTower', nd, side * (hw + 82 + rng() * 48), {
            y: (stageData.seaLevel - nd.y) + sy * 0.5 - 2.0,
            sx,
            sy,
            sz,
            color: towerTints[Math.floor(rng() * towerTints.length)],
          });
        }
      }
    } else if (biome.id === 'alpine') {
      // Alpine Pass (Stage 3 Left): Cool-slate granite cliff walls, clustered alpine pines & mountain rock arches!
      if (i % 7 === 0) {
        const side = i % 14 === 0 ? -1 : 1;
        const off = 14 + rng() * 20;
        const sc = 1.05 + rng() * 1.15;
        pushProp('alpineCliff', nd, side * (hw + off), {
          y: hillHeightAt(nd, off - 4.45, side) - 1.2,
          sx: sc * (0.95 + rng() * 0.45),
          sy: sc * (1.05 + rng() * 0.55),
          sz: sc * (0.95 + rng() * 0.40),
          yawAdd: rng() * Math.PI * 2,
          color: alpineRockColors[Math.floor(rng() * alpineRockColors.length)],
        });
      }
      if (i % 4 === 0) {
        const offL = 8.0 + rng() * 14;
        pushProp('pine', nd, -(hw + offL), {
          y: hillHeightAt(nd, offL - 4.45, -1) - 0.15,
          scale: 1.0 + rng() * 0.65,
          yawAdd: rng() * Math.PI,
        });
      }
      if (i % 5 === 2) {
        const offR = 8.0 + rng() * 14;
        pushProp('pine', nd, hw + offR, {
          y: hillHeightAt(nd, offR - 4.45, 1) - 0.15,
          scale: 1.0 + rng() * 0.65,
          yawAdd: rng() * Math.PI,
        });
      }
      if (i % 13 === 6) {
        const side = rng() < 0.5 ? -1 : 1;
        const off = 22 + rng() * 24;
        pushProp('alpineRock', nd, side * (hw + off), {
          y: hillHeightAt(nd, off - 4.45, side) - 0.2,
          scale: 1.3 + rng() * 1.2,
          yawAdd: rng() * Math.PI * 2,
          color: alpineRockColors[Math.floor(rng() * alpineRockColors.length)],
        });
      }
      // Occasional dramatic short granite mountain arches spanning the highway
      if ((i === 110 || i === 390 || i === 660) && ls < propEndS - 60) {
        placeOn(nd, 0, createAlpineArch(THREE, textures, 28));
      }
    } else if (biome.id === 'causeway') {
      // Coral Causeway (Stage 3 Right): Dual-side rose-gold/turquoise water, tropical islets with palms & pier posts, sailboats & buoy lights!
      for (const side of [-1, 1]) {
        const isletWave = Math.sin(nd.s * 0.011 + (side < 0 ? 0.5 : 3.4));
        if (isletWave > 0.36 && i % 5 === (side < 0 ? 0 : 2)) {
          const off = 11.5 + rng() * 14;
          pushProp('palm', nd, side * (hw + off), {
            y: stageData.seaLevel - nd.y + 0.15,
            scale: 0.90 + rng() * 0.42,
            yawAdd: (side < 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.8,
          });
        }
        if (i % 11 === (side < 0 ? 3 : 7)) {
          pushProp('pierPost', nd, side * (hw + 9.2 + rng() * 4.5), {
            y: stageData.seaLevel - nd.y - 0.5,
            scale: 0.92 + rng() * 0.24,
            yawAdd: rng() * Math.PI,
          });
        }
        if (i % 19 === (side < 0 ? 4 : 13)) {
          const buoyCol = (i % 38 < 19) ? 0xffb85c : 0x38f0e8;
          pushProp('buoyLight', nd, side * (hw + 22 + rng() * 16), {
            y: stageData.seaLevel - nd.y - 0.1,
            scale: 0.95 + rng() * 0.2,
            color: buoyCol,
          });
        }
        if (i % 32 === (side < 0 ? 10 : 24)) {
          pushProp('sailboat', nd, side * (hw + 52 + rng() * 38), {
            y: stageData.seaLevel - nd.y,
            yawAdd: Math.PI * 0.42 + rng() * 0.35,
            scale: 0.90 + rng() * 0.35,
          });
        }
      }
    } else if (biome.id === 'tokyo_c1') {
      if (isWanganNight) {
        // WANGAN NIGHT — Classic Midnight Tokyo C1 Loop: jersey sound walls, sodium lamps, glowing midnight skyscrapers & C1 gantries
        if (i % 2 === 0) {
          pushProp('tokyoJerseyWall', nd, -(hw + 4.35));
          pushProp('tokyoJerseyWall', nd, hw + 4.35);
        }
        if (i % 10 === 0) {
          pushProp('tokyoSodiumLampLeft', nd, -(hw + 4.8));
          pushProp('tokyoSodiumLampRight', nd, hw + 4.8);
          pushProp('lightPool', nd, -(hw - 1.4), { y: 0.068 });
          pushProp('lightPool', nd, hw - 1.4, { y: 0.068 });
        }
        if (i % 8 === 2) {
          for (const side of [-1, 1]) {
            const sx = 0.85 + rng() * 0.9;
            const sy = 0.72 + rng() * 1.15;
            const sz = 0.85 + rng() * 0.8;
            pushProp('tokyoSkyscraper', nd, side * (hw + 22 + rng() * 28), {
              y: -4.0,
              sx,
              sy,
              sz,
              color: towerTints[Math.floor(rng() * towerTints.length)],
            });
          }
        }
        if (i === 140) {
          placeOn(nd, 0, createJapaneseSignGantry(THREE, textures, 'C1', '銀座  霞が関  芝浦', 'GINZA · KASUMIGASEKI · SHIBAURA', 28));
        } else if (i === 430) {
          placeOn(nd, 0, createJapaneseSignGantry(THREE, textures, 'C1', '芝公園  渋谷  都心環状', 'SHIBA PARK · SHIBUYA · C1 LOOP', 28));
        } else if (i === 720) {
          placeOn(nd, 0, createJapaneseSignGantry(THREE, textures, 'C1', '渋谷  東京タワー  分岐', 'SHIBUYA / TOKYO TOWER AHEAD', 28));
        }
        if (i === 280) {
          placeOn(nd, -(hw + 115), createTokyoTower(THREE, textures), -10);
        }
      } else {
        // WANGAN DAY — Tokyo Wangan / C1 Yokohane Express (Wangan Midnight Maximum Tune daylight style!):
        const inHedgeZone = (i >= 50 && i <= 190) || (i >= 360 && i <= 470) || (i >= 620 && i <= 730);
        if (i % 2 === 0) {
          if (inHedgeZone) {
            pushProp('wanganHedgeFence', nd, -(hw + 4.35), { yawAdd: Math.PI });
            pushProp('wanganHedgeFence', nd, hw + 4.35);
          } else {
            pushProp('tokyoJerseyWall', nd, -(hw + 4.35));
            pushProp('tokyoJerseyWall', nd, hw + 4.35);
          }
        }
        const inFlyoverZone = Math.abs(i - 295) < 28 || Math.abs(i - 645) < 24;
        if (i % 4 === 0 && (Math.abs(nd.curvature) >= 0.0026 || inFlyoverZone) && ls < propEndS) {
          const outerSide = Math.abs(nd.curvature) >= 0.0026 ? (nd.curvature > 0 ? -1 : 1) : -1;
          pushProp('wanganCyanChevron', nd, outerSide * (hw + 4.05), {
            y: 0.1,
            yawAdd: outerSide < 0 ? 0 : Math.PI,
          });
        }
        if (i % 10 === 0 && Math.abs(i - 130) > 10) {
          pushProp('tokyoSodiumLampLeft', nd, -(hw + 4.8));
          pushProp('tokyoSodiumLampRight', nd, hw + 4.8);
        }
        const nearToll = Math.abs(i - 130) < 22;
        const nearFly1 = Math.abs(i - 295) < 18;
        const nearNamco = Math.abs(i - 485) < 24;
        const nearFly2 = Math.abs(i - 645) < 18;
        if (i % 7 === 2 && !nearFly1 && !nearFly2) {
          const slot = Math.floor(i / 7);
          const wanganArch = [
            'wanganOfficeA',
            'wanganOfficeB',
            'wanganWarehouse',
            'wanganIndustrialPipes',
            'wanganOfficeA',
            'wanganOfficeB',
          ];
          for (const side of [-1, 1]) {
            if (side < 0 && nearNamco) continue;
            if (nearToll && i > 118 && i < 142) continue;
            const pick = wanganArch[(slot * 5 + (side > 0 ? 1 : 0)) % wanganArch.length];
            const isInd = pick === 'wanganIndustrialPipes' || pick === 'wanganWarehouse';
            pushProp(pick, nd, side * (hw + (isInd ? 21.0 : 23.0) + rng() * 14.0), {
              y: -2.0,
              yawAdd: side > 0 ? 0 : Math.PI,
              sx: 0.92 + rng() * 0.34,
              sy: isInd ? (0.85 + rng() * 0.35) : (0.80 + rng() * 0.65),
              sz: 0.92 + rng() * 0.28,
            });
          }
        }
        if (i % 24 === 12) {
          pushProp('factorySmokestack', nd, hw + 58 + rng() * 24, { y: -4.0, scale: 0.88 + rng() * 0.28 });
          pushProp('wanganOfficeA', nd, -(hw + 52 + rng() * 18), { y: -4.0, sx: 1.1, sy: 0.95 + rng() * 0.55, sz: 1.1 });
        }
        if (i === 130) {
          placeOn(nd, 0, createWanganTollPlaza(THREE, textures, 28));
        }
        if (i === 295) {
          placeOn(nd, 0, createWanganTealFlyover(THREE, textures, 0.26));
        }
        if (i === 485) {
          placeOn(nd, -(hw + 26.0), createWanganNamcoTower(THREE, textures), -1.0, 0.22);
        }
        if (i === 645) {
          placeOn(nd, 0, createWanganTealFlyover(THREE, textures, -0.24));
        }
        if (i === 410) {
          placeOn(nd, 0, createJapaneseSignGantry(THREE, textures, 'C1', '芝公園  羽田  都心環状', 'SHIBA PARK · HANEDA · C1 LOOP', 28));
        } else if (i === 740) {
          placeOn(nd, 0, createJapaneseSignGantry(THREE, textures, 'C1', '渋谷  東京タワー  分岐', 'SHIBUYA / TOKYO TOWER AHEAD', 28));
        }
        if (i === 240) {
          placeOn(nd, -(hw + 110), createTokyoTower(THREE, textures), -10);
        }
      }
    } else if (biome.id === 'shibuya') {
      // Shibuya Crossing (Stage 2 Left — Blue-Hour / Neon Night):
      // Wide urban boulevard, scramble zebra crosswalk decals, curved corner video billboards, 109 tower, neon storefronts, trees & curb rails
      if (i % 2 === 0 && ls < propEndS) {
        pushProp('shibuyaSidewalkGuardrail', nd, -(hw + 4.35));
        pushProp('shibuyaSidewalkGuardrail', nd, hw + 4.35);
      }
      if (i % 10 === 0) {
        pushProp('shibuyaStreetTree', nd, -(hw + 7.2), { scale: 0.92 + rng() * 0.28 });
        if (Math.abs(ls - STAGE_LEN * 0.206) > 22) {
          pushProp('shibuyaStreetTree', nd, hw + 7.2, { scale: 0.92 + rng() * 0.28 });
        }
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      if (i % 16 === 4 && ls < propEndS) {
        pushProp('shibuyaPedestrianSignal', nd, -(hw + 5.1));
        pushProp('shibuyaPedestrianSignal', nd, hw + 5.1, { yawAdd: Math.PI });
      }
      // Diverse Shibuya architectural commercial blocks along both sides (4 distinct Tokyo archetypes, zero copy-paste feel!)
      if (i % 7 === 2 && ls < propEndS) {
        const s = ls;
        const inHeroCorner = s >= STAGE_LEN * 0.115 && s <= STAGE_LEN * 0.258;
        const inSeibuCanyon =
          Math.abs(s - STAGE_LEN * 0.38) < 34 || Math.abs(s - STAGE_LEN * 0.52) < 34;
        if (s < STAGE_LEN * 0.61 && !inHeroCorner && !inSeibuCanyon) {
          const shibuyaTypes = [
            'shibuyaNeonBuilding',
            'shibuyaTsutayaBlock',
            'shibuyaMagnetBlock',
            'shibuyaModernRetail',
          ];
          const slotIdx = Math.floor(i / 7);
          for (const side of [-1, 1]) {
            const typeKey = shibuyaTypes[(slotIdx * 3 + (side > 0 ? 1 : 0)) % shibuyaTypes.length];
            const hVar = typeKey === 'shibuyaTsutayaBlock'
              ? 0.92 + rng() * 0.42
              : typeKey === 'shibuyaMagnetBlock'
                ? 0.80 + rng() * 0.34
                : 0.84 + rng() * 0.52;
            pushProp(typeKey, nd, side * (hw + 17.8 + rng() * 4.8), {
              y: 0,
              sx: 0.92 + rng() * 0.32,
              sy: hVar,
              sz: 0.94 + rng() * 0.28,
              yawAdd: side < 0 ? 0 : Math.PI,
              color: 0xffffff,
            });
          }
        }
      }
      // Tall reflective cobalt-silver glass high-rises rising behind the Shibuya street wall
      if (i % 13 === 5) {
        const glassTints = [0xd4e8ff, 0xc0dcff, 0xe2eeff, 0xaecdf5];
        for (const side of [-1, 1]) {
          pushProp('shibuyaGlassTower', nd, side * (hw + 44 + rng() * 24), {
            y: 0,
            sx: 0.9 + rng() * 0.65,
            sy: 0.85 + rng() * 0.92,
            sz: 0.9 + rng() * 0.65,
            color: glassTints[Math.floor(rng() * glassTints.length)],
          });
        }
      }
      if (i === 110 || i === 490) {
        placeOn(nd, 0, createShibuyaSignGantry(THREE, textures, 28));
      }
    } else if (biome.id === 'tokyo_tower') {
      // Tokyo Tower (Stage 2 Right — Elevated C1 Shiba Park Midnight):
      // Bold red/white chevron curve barriers, warm sodium lamps, sculpted warm-lit Shiba Park trees,
      // Toranomon Hills / Minato-ku left skyline, Zojoji Temple complex & EXACTLY ONE colossal Hero Tokyo Tower!
      if (i % 2 === 0 && ls < propEndS) {
        pushProp('shibaChevronBarrierLeft', nd, -(hw + 4.35));
        pushProp('shibaChevronBarrierRight', nd, hw + 4.35);
      }
      if (i % 10 === 0) {
        pushProp('tokyoSodiumLampLeft', nd, -(hw + 4.9));
        pushProp('tokyoSodiumLampRight', nd, hw + 4.9);
        pushProp('lightPool', nd, -(hw - 1.4), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.4, { y: 0.068 });
      }
      // Sculpted multi-tiered Shiba Park zelkova/ginkgo tree clusters (skipping clear sightline for Zojoji Temple & Hero Tower)
      const inTempleSightline = i >= 415 && i <= 545;
      if (!inTempleSightline && i % 6 === 1 && ls < propEndS) {
        const treeCol = i % 12 === 1 ? 0x3b6036 : 0x4b6a38;
        pushProp('shibaParkTree', nd, hw + 10.5 + rng() * 9.0, { y: -1.4, scale: 0.92 + rng() * 0.42, color: treeCol });
        if (i % 12 === 1) {
          pushProp('shibaParkTree', nd, -(hw + 10.0 + rng() * 5.0), { y: -1.6, scale: 0.85 + rng() * 0.35, color: 0x305232 });
        }
      }
      // Left skyline: glowing midnight glass skyscrapers (WANGAN NIGHT) or daylight Wangan office towers (WANGAN DAY)
      if (i % 8 === 3) {
        if (i % 32 === 11) {
          pushProp('toranomonGlassTower', nd, -(hw + 32 + rng() * 14), {
            y: -4.0,
            scale: 0.92 + rng() * 0.25,
          });
        } else if (isWanganNight) {
          pushProp('shibaGlassSkyscraper', nd, -(hw + 22 + rng() * 26), {
            y: -4.0,
            sx: 0.9 + rng() * 0.78,
            sy: 0.88 + rng() * 1.15,
            sz: 0.9 + rng() * 0.72,
            color: 0xa8c8ff,
          });
        } else {
          const tKey = i % 16 === 3 ? 'wanganOfficeA' : 'wanganOfficeB';
          pushProp(tKey, nd, -(hw + 24 + rng() * 22), {
            y: -4.0,
            yawAdd: Math.PI,
            sx: 0.9 + rng() * 0.55,
            sy: 0.85 + rng() * 0.85,
            sz: 0.9 + rng() * 0.55,
          });
        }
      }
      if (!isWanganNight && i === 250) {
        placeOn(nd, 0, createWanganTealFlyover(THREE, textures, 0.25));
      }
      // Zojoji Temple (Sangedatsumon vermilion gate + Dai-den Main Hall) framing the Tokyo Tower sightline on the RIGHT
      if (i === 435) {
        placeOn(nd, hw + 42.0, createZojojiTemple(THREE, textures), -1.5, -Math.PI / 2);
      }
      // SINGLE-INSTANCE LANDMARK RULE: EXACTLY ONE colossal Hero Tokyo Tower at ~58% along the stage!
      if (i === 520) {
        placeOn(nd, hw + 62.0, createShibaTokyoTower(THREE, textures), -2.5);
      }
      if (i === 130 || i === 360 || i === 660) {
        placeOn(nd, 0, createShibaSignGantry(THREE, textures, 28));
      }
    } else if (biome.id === 'airport') {
      // C1 Airport Route (Stage 3 Left — Haneda Expressway)
      if (i % 2 === 0 && ls < propEndS) {
        pushProp('airportPerimeterFence', nd, hw + 5.0);
        if (!isWanganNight) pushProp('tokyoJerseyWall', nd, -(hw + 4.35));
      }
      if (i % 10 === 0) {
        pushProp('tokyoSodiumLampLeft', nd, -(hw + 4.8));
        if (isWanganNight) pushProp('lightPool', nd, -(hw - 1.4), { y: 0.068 });
      }
      // Left/inland illuminated terminal concourses & tall apron masts
      if (i % 22 === 6 && ls < propEndS) {
        pushProp('airportTerminalBlock', nd, -(hw + 32.0 + rng() * 10.0), {
          y: -0.1,
          sx: 1.0 + rng() * 0.45,
          sy: 0.95 + rng() * 0.3,
          sz: 1.0 + rng() * 0.35,
          yawAdd: Math.PI / 2,
        });
      }
      if (i % 16 === 2) {
        pushProp('airportApronMast', nd, -(hw + 14.5), { y: -0.2 });
      }
      // Right/outer parallel blue taxiway lights & amber/white runway approach light bars (on concrete strip inside seawall)
      if (i % 5 === 0) {
        pushProp('airportRunwayLightBlue', nd, hw + 10.5, { y: -0.05 });
      }
      if (i % 14 === 4) {
        pushProp('airportRunwayLightBar', nd, hw + 18.2, { y: -0.05 });
      }
      // Hero Haneda ATC Control Tower with rotating green/white rooftop aviation beacon
      if (i === 240 || i === 580) {
        const atc = createAirportControlTower(THREE, textures);
        placeOn(nd, -(hw + 36.0), atc, -0.2);
        if (atc.userData?.beaconGroup) animated.push(atc.userData.beaconGroup);
      }
      if (i === 140 || i === 480) {
        placeOn(nd, 0, createAirportSignGantry(THREE, textures, 28));
      }
    } else if (biome.id === 'factory') {
      // Yokohama Factory (Stage 3 Right — Keihin Refinery Nightscape in WANGAN NIGHT, Industrial Bayside Daylight in WANGAN DAY)
      if (!isWanganNight && i % 2 === 0 && ls < propEndS) {
        pushProp('tokyoJerseyWall', nd, -(hw + 4.35));
        pushProp('tokyoJerseyWall', nd, hw + 4.35);
      }
      if (i % 8 === 0) {
        pushProp('factoryFloodlightMast', nd, -(hw + 6.5), { y: -0.1 });
        pushProp('tokyoSodiumLampRight', nd, hw + 5.2, { y: -0.1 });
        if (isWanganNight) {
          pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
          pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
        }
      }
      if (i % 7 === 2 && ls < propEndS) {
        if (!isWanganNight && i % 14 === 2) {
          pushProp('wanganIndustrialPipes', nd, -(hw + 19.5 + rng() * 6.0), {
            y: -0.4,
            yawAdd: Math.PI,
            sx: 0.95 + rng() * 0.25,
            sy: 0.95 + rng() * 0.30,
            sz: 0.95 + rng() * 0.20,
          });
        } else {
          pushProp('factoryCrackingTower', nd, -(hw + 19.5 + rng() * 14.0), {
            y: -0.2,
            scale: 0.92 + rng() * 0.42,
            yawAdd: (rng() - 0.5) * 0.5,
          });
        }
      }
      // Glossy metallic spherical gas tanks & wide oil tanks alternating along the LEFT refinery yard
      if (i % 15 === 6 && ls < propEndS) {
        pushProp('factoryGasSpheres', nd, -(hw + 44.0 + rng() * 12.0), {
          y: -0.2,
          scale: 0.95 + rng() * 0.25,
          yawAdd: (rng() - 0.5) * 0.35,
        });
      }
      // Towering red-and-white striped smokestacks with red obstruction beacons & lit vertical steam plumes
      if (i % 18 === 9 && ls < propEndS) {
        pushProp('factorySmokestack', nd, -(hw + 34.0 + rng() * 24.0), {
          y: -0.3,
          scale: 0.95 + rng() * 0.28,
        });
      }
      // Overhead industrial steel pipe-bridge gantries + teal flyover in WANGAN DAY
      if (i === 210 || i === 610 || (isWanganNight && i === 390)) {
        placeOn(nd, 0, createFactoryPipeGantry(THREE, textures, 28));
      }
      if (!isWanganNight && i === 380) {
        placeOn(nd, 0, createWanganTealFlyover(THREE, textures, -0.22));
      }
      // Waterfront tank & marine loading-arm pier clusters seated squarely on RIGHT concrete quay edge
      if (i % 20 === 8 && ls < propEndS - 100) {
        pushProp('factoryTankCluster', nd, hw + 17.5, {
          y: -0.05,
          scale: 0.88 + rng() * 0.14,
          yawAdd: 0,
        });
      }
      // Shimmering cyan / amber / emerald reflection buoys along right industrial canal
      if (i % 12 === 4) {
        const canalCols = [0x36f5e8, 0xffaa3c, 0x26f598];
        pushProp('buoyLight', nd, hw + 36 + rng() * 36, {
          y: stageData.seaLevel - nd.y - 0.1,
          scale: 0.95 + rng() * 0.22,
          color: canalCols[i % canalCols.length],
        });
      }
      if (i === 140 || i === 480) {
        placeOn(nd, 0, createFactorySignGantry(THREE, textures, 28));
      }
    } else if (biome.id === 'harbor_tunnel') {
      // Harbor Tunnel (Stage 4 Left — Undersea Expressway):
      // Entrance Portal at start of branch (i === 6), continuous overlapping rings (i >= 6), Exit Portal at Checkpoint!
      if (i === 6) {
        placeOn(nd, 0, createTunnelPortal(THREE, textures, 'entrance', 28));
      }
      if (i >= 6 && i % 2 === 0 && i < mainNodes.length - 1) {
        const s = nd.localS;
        if (s < STAGE_LEN * 0.44 || s > STAGE_LEN * 0.56) {
          pushProp('tunnelRing', nd, 0);
        }
      }
      if (i === Math.round(CHECKPOINT_LOCAL_S / STEP)) {
        placeOn(nd, 0, createTunnelPortal(THREE, textures, 'exit', 28));
      }
    } else if (biome.id === 'daikoku') {
      // Daikoku PA (Stage 4 Right — Golden Sunrise Car Meet):
      // STRICT BRANCH ISOLATION: ZERO tunnel rings! Wide asphalt parking aprons on BOTH sides packed with 4 parallel rows of 90s JDM meet cars,
      // Daikoku PA rest buildings (konbini/vending glow + 大黒PA roof sign), stadium floodlights, steel truss gantries,
      // and Yokohama Bay Bridge positioned cleanly OFF the road over the far-left bay water!
      if (i % 10 === 0) {
        pushProp('daikokuFloodlight', nd, -(hw + 26.5), { y: -0.05 });
        pushProp('daikokuFloodlight', nd, hw + 26.5, { y: -0.05 });
        pushProp('lightPool', nd, -(hw + 14.5), { y: 0.05, scale: 1.5 });
        pushProp('lightPool', nd, hw + 14.5, { y: 0.05, scale: 1.5 });
      }
      // Modern Daikoku PA main rest-area buildings along the outer right lot edge (facing the parked cars & road)
      if (i % 44 === 18 && ls < propEndS - 80) {
        pushProp('daikokuRestBuilding', nd, hw + 33.0, {
          y: -0.05,
          yawAdd: -Math.PI / 2,
        });
      }
      // Silhouetted Yokohama skyline far across the left bay water
      if (i % 24 === 10) {
        pushProp('tokyoSkyscraper', nd, -(hw + 185 + rng() * 45), {
          y: stageData.seaLevel - nd.y - 2.0,
          sx: 1.15 + rng() * 0.7,
          sy: 0.8 + rng() * 0.9,
          sz: 1.15 + rng() * 0.6,
          color: 0x3b3556,
        });
      }
      // Tall steel highway truss gantries with glowing 大黒PA / DAIKOKU PARKING AREA signs
      if (i === 130 || i === 440 || i === 710) {
        placeOn(nd, 0, createDaikokuTrussGantry(THREE, textures, 28));
      }
    } else if (biome.id === 'tokyo_port') {
      // Tokyo Port (Stage 5 Night -> Dawn Finale):
      // - Right (harbor quay): giant 2.6x STS red/white gantry cranes (standard + mid-air hoisting variant),
      //   colorful shipping containers stacked DIRECTLY BENEATH the wide crane portal legs, and 3 huge docked cargo freighters in harbor water!
      // - Left (inland terminal): solid concrete apron + harbor light masts + shipping container stacks + low port warehouses set back inland.
      const containerColors = [0xd4382c, 0x1d68b8, 0x159a8e, 0xe87b22, 0x268a4c, 0x2e4a7d];
      if (i % 10 === 0) {
        pushProp('portLightMast', nd, -(hw + 8.5), { y: -0.4 });
        pushProp('portLightMast', nd, hw + 9.2, { y: -0.1 });
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      // Left (inland) shipping container stacks
      if (i % 9 === 3) {
        pushProp('shippingContainerStack', nd, -(hw + 16 + rng() * 14), {
          y: -0.4,
          scale: 0.95 + rng() * 0.28,
          yawAdd: (rng() - 0.5) * 0.14,
          color: containerColors[Math.floor(rng() * containerColors.length)],
        });
      }
      // Right concrete quay: colorful shipping containers stacked DIRECTLY UNDERNEATH & BETWEEN the giant STS crane portal legs!
      if (i % 8 === 4 && ls < propEndS - 90) {
        pushProp('shippingContainerStack', nd, hw + 21.5 + (i % 16 === 4 ? -3.0 : 3.5), {
          y: -0.05,
          scale: 0.92 + rng() * 0.18,
          yawAdd: Math.PI / 2,
          color: containerColors[(i + 2) % containerColors.length],
        });
      }
      // Low port warehouses / terminal buildings strictly on the LEFT (inland) apron behind containers
      if (i % 24 === 12) {
        const sx = 1.05 + rng() * 0.65;
        const sy = 0.28 + rng() * 0.24;
        const sz = 1.2 + rng() * 0.7;
        pushProp('tokyoSkyscraper', nd, -(hw + 48 + rng() * 18), {
          y: -0.5,
          sx,
          sy,
          sz,
          color: 0xbac6d8,
        });
      }
      // Giant 2.6x red-and-white STS container gantry cranes seated squarely on the RIGHT concrete quay (hw+24.5, rear boom clears guardrail!),
      // alternating hoisting variant with suspended mid-air container over the docked cargo freighters!
      if (i % 26 === 10 && ls < propEndS - 110) {
        const nearShip = (Math.abs(i - 180) < 60) || (Math.abs(i - 440) < 60) || (Math.abs(i - 700) < 60);
        pushProp(nearShip ? 'portGantryCraneHoist' : 'portGantryCrane', nd, hw + 24.5, {
          y: -0.05,
          scale: 1.0 + rng() * 0.10,
          yawAdd: 0,
          color: containerColors[i % containerColors.length],
        });
      }
      // 3 huge docked Container Cargo Ships / Freighters moored in harbor water directly alongside the right concrete quay!
      if (i === 180 || i === 440 || i === 700) {
        placeOn(nd, hw + 56.0, createCargoFreighter(THREE, textures), stageData.seaLevel - nd.y, 0);
      }
      if (i % 16 === 6) {
        const buoyCol = (i % 32 < 16) ? 0xffb85c : 0x38f0e8;
        pushProp('buoyLight', nd, hw + 86 + rng() * 34, {
          y: stageData.seaLevel - nd.y - 0.1,
          scale: 0.95 + rng() * 0.2,
          color: buoyCol,
        });
      }
      if (i === 180 || i === 520) {
        placeOn(nd, 0, createJapaneseSignGantry(THREE, textures, 'B', '東京港  レインボーブリッジ', 'TOKYO PORT · BAYSIDE EXPRESS', 28));
      }
    } else if (biome.id === 'neon') {
      // Sunset Strip (Stage 5 Midnight-Neon Finale): Glowing neon palms, highway lamps with pools & skyline!
      if (i % 6 === 0) {
        const lOff = 6.4 + rng() * 1.6;
        const rOff = 6.4 + rng() * 1.6;
        pushProp('neonPalm', nd, -(hw + lOff), { y: hillHeightAt(nd, lOff - 4.45, -1) - 0.15, scale: 0.88 + rng() * 0.45, yawAdd: (rng() - 0.5) * 0.8 });
        pushProp('neonPalm', nd, hw + rOff, { y: hillHeightAt(nd, rOff - 4.45, 1) - 0.15, scale: 0.88 + rng() * 0.45, yawAdd: Math.PI + (rng() - 0.5) * 0.8 });
      }
      if (i % 9 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.2));
        pushProp('streetLampRightLit', nd, hw + 5.2);
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      if (i % 11 === 4) {
        for (const side of [-1, 1]) {
          const sx = 10 + rng() * 14;
          const sy = 22 + rng() * 44;
          const sz = 10 + rng() * 12;
          pushProp('neonTower', nd, side * (hw + 28 + rng() * 34), {
            y: sy * 0.5 - 1.0,
            sx,
            sy,
            sz,
            color: towerTints[Math.floor(rng() * towerTints.length)],
          });
        }
      }
    } else if (biome.id === 'hk_mongkok') {
      // STG 1: Mong Kok (Nathan Road / Argyle St / Sai Yeung Choi St South) — hyper-varied 6-style Tong Lau + dense protruding neon + Red Minibuses!
      const mkBlocks = ['hkStreetBlockA', 'hkStreetBlockB', 'hkStreetBlockC', 'hkStreetBlockD', 'hkStreetBlockE', 'hkStreetBlockF'];
      if (i % 9 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.8));
        pushProp('streetLampRightLit', nd, hw + 5.8);
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      // Classic HK galvanized pedestrian curb guardrails & black-hooded roadside traffic signals (photo-3/5/8!)
      if (i % 3 === 1 && ls > 16 && ls < propEndS - 20) {
        pushProp('hkSidewalkRail', nd, -(hw + 1.15), { y: 0.02 });
        pushProp('hkSidewalkRail', nd, hw + 1.15, { y: 0.02 });
      }
      if (i % 24 === 12 && ls > 48 && ls < propEndS - 48) {
        pushProp('hkTrafficLight', nd, -(hw + 1.9), { y: 0.02 });
        pushProp('hkTrafficLight', nd, hw + 1.9, { y: 0.02 });
      }
      if (i % 4 === 2 && ls > 20 && ls < propEndS - 28) {
        const nearLangham = ls > STAGE_LEN * 0.155 - 64 && ls < STAGE_LEN * 0.155 + 42;
        const nearHsbc = ls > STAGE_LEN * 0.245 - 68 && ls < STAGE_LEN * 0.245 + 44;
        const nearWaiFung = ls > STAGE_LEN * 0.255 - 68 && ls < STAGE_LEN * 0.255 + 42;
        const nearSino = ls > STAGE_LEN * 0.62 - 68 && ls < STAGE_LEN * 0.62 + 42;
        for (const side of [-1, 1]) {
          if (side > 0 && (nearLangham || nearWaiFung)) continue;
          if (side < 0 && (nearHsbc || nearSino)) continue;
          // Non-repeating shuffled index across 6 totally distinct Mong Kok block designs & sign clusters!
          const slot = Math.floor(i / 4);
          const pickIdx = (slot * 5 + (side > 0 ? 0 : 3) + Math.floor(slot / 6)) % mkBlocks.length;
          const bKey = mkBlocks[pickIdx];
          pushProp(bKey, nd, side * (hw + 16.0 + ((slot + (side > 0 ? 1 : 0)) % 3) * 1.15), {
            y: -0.4,
            yawAdd: side > 0 ? 0 : Math.PI,
            sx: 0.94 + rng() * 0.20,
            sy: 0.78 + rng() * 0.56,
            sz: 0.98 + rng() * 0.18,
          });
        }
      }
      // Iconic Mong Kok Red Minibuses (紅Van, photo-4!) parked in neat roadside stands outside the driving lanes!
      if (i % 6 === 0 && ls > STAGE_LEN * 0.07 && ls < STAGE_LEN * 0.78) {
        const inBusPocket =
          (ls > STAGE_LEN * 0.10 && ls < STAGE_LEN * 0.14) ||
          (ls > STAGE_LEN * 0.30 && ls < STAGE_LEN * 0.36) ||
          (ls > STAGE_LEN * 0.46 && ls < STAGE_LEN * 0.52) ||
          (ls > STAGE_LEN * 0.68 && ls < STAGE_LEN * 0.74);
        if (inBusPocket) {
          const busSide = ls > STAGE_LEN * 0.40 && ls < STAGE_LEN * 0.60 ? -1 : 1;
          pushProp('hkRedMinibus', nd, busSide * (hw + 5.6), {
            y: 0.02,
            yawAdd: busSide > 0 ? Math.PI : 0,
          });
        }
      }
      // Tall Kowloon backdrop high-rises towering behind the Tong Lau wall
      if (i % 16 === 6) {
        const tints = [0xd4dce8, 0xe8dfd0, 0xc2d4e8, 0xd8d4dc, 0xe0d2c8];
        for (const side of [-1, 1]) {
          pushProp('hkHighRise', nd, side * (hw + 44 + rng() * 20), {
            y: -0.8,
            sx: 1.0 + rng() * 0.45,
            sy: 0.85 + rng() * 0.70,
            sz: 1.0 + rng() * 0.45,
            color: tints[Math.floor(rng() * tints.length)],
          });
        }
      }
    } else if (biome.id === 'hk_tst') {
      // STG 2: Tsim Sha Tsui (Salisbury Rd Waterfront) — Left = luxury hotel street, Right = Victoria Harbour Promenade!
      const tstBlocks = ['hkStreetBlockD', 'hkStreetBlockB', 'hkStreetBlockF', 'hkStreetBlockA', 'hkStreetBlockC'];
      if (i % 10 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.8));
        pushProp('streetLampRightLit', nd, hw + 5.8);
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      // Waterfront promenade steel pedestrian railing along Salisbury Rd harbour edge (photo-1!)
      if (i % 3 === 1 && ls > 16 && ls < propEndS - 20) {
        pushProp('hkSidewalkRail', nd, -(hw + 1.15), { y: 0.02 });
        pushProp('hkSidewalkRail', nd, hw + 1.15, { y: 0.02 });
      }
      if (i % 6 === 2 && ls > 24 && ls < propEndS - 28) {
        const nearPeninsula = Math.abs(ls - STAGE_LEN * 0.165) < 56;
        if (!nearPeninsula) {
          const bKey = tstBlocks[Math.floor(i / 6) % tstBlocks.length];
          pushProp(bKey, nd, -(hw + 18.5 + (i % 3) * 1.6), {
            y: -0.4,
            yawAdd: Math.PI,
            sx: 1.0 + rng() * 0.2,
            sy: 0.95 + rng() * 0.45,
            sz: 1.08,
          });
        }
      }
      // Tall TST Kowloon commercial towers behind left roadside
      if (i % 18 === 8) {
        pushProp('hkHighRise', nd, -(hw + 50 + rng() * 18), {
          y: -0.8,
          sx: 1.05 + rng() * 0.4,
          sy: 0.9 + rng() * 0.65,
          sz: 1.05 + rng() * 0.4,
          color: i % 36 === 8 ? 0xd2dff0 : 0xe4dcd0,
        });
      }
      // Harbour promenade palms/trees + illuminated Victoria Harbour boats floating on right water
      if (i % 14 === 5) {
        const nearLandmark = Math.abs(ls - STAGE_LEN * 0.17) < 38 || Math.abs(ls - STAGE_LEN * 0.27) < 52;
        if (!nearLandmark) {
          pushProp('shibaParkTree', nd, hw + 13.5, { y: -0.2, scale: 1.15 });
        }
      }
      if (i % 28 === 12) {
        pushProp('hkHarbourBoat', nd, hw + 62 + rng() * 68, {
          y: stageData.seaLevel - nd.y - 0.15,
          yawAdd: (rng() - 0.5) * 0.8 + Math.PI * 0.5,
          scale: 0.9 + rng() * 0.4,
          color: i % 56 === 12 ? 0x166846 : 0xf2f6fa,
        });
      }
    } else if (biome.id === 'hk_cht') {
      // STG 3: Hung Hom Cross-Harbour Tunnel — Toll Plaza + PolyU approach (0..14.5%), Curved Cream Bore (14.5..86%), HK Island Exit -> Causeway Bay (86..100%)
      const boreStart = STAGE_LEN * 0.145;
      const boreEnd = STAGE_LEN * 0.86;
      if (ls >= boreStart && ls <= boreEnd) {
        if (i % 2 === 0 && i < mainNodes.length - 1) {
          pushProp('hkChtRing', nd, 0);
        }
      } else {
        // Open Hung Hom approach & HK Island exit streetlamps (clear of Toll Plaza, Portal & Exit Flyover)
        const nearPlazaOrPortal =
          Math.abs(ls - STAGE_LEN * 0.082) < 38 ||
          Math.abs(ls - STAGE_LEN * 0.145) < 42 ||
          Math.abs(ls - STAGE_LEN * 0.86) < 32 ||
          Math.abs(ls - STAGE_LEN * 0.905) < 36;
        if (i % 9 === 0 && !nearPlazaOrPortal) {
          pushProp('streetLampLeftLit', nd, -(hw + 6.0));
          pushProp('streetLampRightLit', nd, hw + 6.0);
          pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
          pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
        }
        // Hong Kong Island Exit -> Gloucester Road / Causeway Bay dense commercial avenue (92.5..99%)
        if (ls > STAGE_LEN * 0.925 && ls < propEndS - 20 && i % 5 === 2) {
          const exitBlocks = ['hkStreetBlockD', 'hkStreetBlockA', 'hkStreetBlockF', 'hkStreetBlockB'];
          const slot = Math.floor(i / 5);
          for (const side of [-1, 1]) {
            const bKey = exitBlocks[(slot + (side > 0 ? 0 : 2)) % exitBlocks.length];
            pushProp(bKey, nd, side * (hw + 20.5 + (slot % 2) * 1.4), {
              y: -0.4,
              yawAdd: side > 0 ? 0 : Math.PI,
              sx: 0.96 + rng() * 0.18,
              sy: 0.95 + rng() * 0.48,
              sz: 1.0,
            });
          }
        }
        // Set-back Hong Kong Island skyline towers behind the exit ramp (keep right Hung Hom approach clear for brown PolyU campus!)
        if (i % 12 === 4 && ls > STAGE_LEN * 0.885) {
          pushProp('hkHighRise', nd, -(hw + 48 + rng() * 14), { y: -0.8, sx: 1.05, sy: 0.95 + rng() * 0.55, sz: 1.05, color: 0xcfdbe8 });
          pushProp('hkHighRise', nd, hw + 48 + rng() * 14, { y: -0.8, sx: 1.05, sy: 0.95 + rng() * 0.55, sz: 1.05, color: 0xe2dcd2 });
        }
      }
    } else if (biome.id === 'hk_cwb') {
      // STG 4: Causeway Bay — Blazing SOGO LED wall, Yee Wo Circular Bridge, Green Footbridge, Ding Ding Trams, Tram Shelters & Neon Street Canyon
      const cwbBlocks = ['hkStreetBlockD', 'hkStreetBlockA', 'hkStreetBlockF', 'hkStreetBlockB', 'hkStreetBlockC', 'hkStreetBlockE'];
      if (i % 9 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.8));
        pushProp('streetLampRightLit', nd, hw + 5.8);
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      // Classic HK galvanized pedestrian curb guardrails, traffic signals & teal tram stop shelters (photo-2/3/4/9!)
      if (i % 3 === 1 && ls > 16 && ls < propEndS - 20) {
        pushProp('hkSidewalkRail', nd, -(hw + 1.15), { y: 0.02 });
        pushProp('hkSidewalkRail', nd, hw + 1.15, { y: 0.02 });
      }
      if (i % 22 === 10 && ls > 40 && ls < propEndS - 44) {
        pushProp('hkTrafficLight', nd, -(hw + 1.9), { y: 0.02 });
        pushProp('hkTrafficLight', nd, hw + 1.9, { y: 0.02 });
      }
      if (i % 45 === 18 && ls > 120 && ls < propEndS - 180) {
        pushProp('hkTramShelter', nd, hw + 6.4, { y: 0.02 });
      }
      if (i % 5 === 2 && ls > 24 && ls < propEndS - 28) {
        const nearHysan = Math.abs(ls - STAGE_LEN * 0.145) < 44;
        const nearSogo = ls > STAGE_LEN * 0.175 - 42 && ls < STAGE_LEN * 0.175 + 64;
        const nearBridge = Math.abs(ls - STAGE_LEN * 0.30) < 40;
        const nearTimes = Math.abs(ls - STAGE_LEN * 0.56) < 42;
        for (const side of [-1, 1]) {
          if (nearBridge) continue;
          if (side < 0 && (nearSogo || nearTimes)) continue;
          if (side > 0 && nearHysan) continue;
          const slot = Math.floor(i / 5);
          const bKey = cwbBlocks[(slot * 5 + (side > 0 ? 0 : 3)) % cwbBlocks.length];
          pushProp(bKey, nd, side * (hw + 17.0 + (i % 3) * 1.4), {
            y: -0.4,
            yawAdd: side > 0 ? 0 : Math.PI,
            sx: 0.98 + rng() * 0.22,
            sy: 0.95 + rng() * 0.5,
            sz: 1.04,
          });
        }
      }
      if (i % 16 === 6) {
        for (const side of [-1, 1]) {
          pushProp('hkHighRise', nd, side * (hw + 48 + rng() * 20), {
            y: -0.8,
            sx: 1.05 + rng() * 0.4,
            sy: 0.95 + rng() * 0.65,
            sz: 1.05 + rng() * 0.4,
            color: side > 0 ? 0xc8daf0 : 0xe4dcd4,
          });
        }
      }
    } else if (biome.id === 'hk_iec') {
      // STG 5: Island Eastern Corridor — High Elevated Marine Viaduct over Victoria Harbour (Left) + North Point / Quarry Bay High-Rise Wall (Right)!
      const iecGroundY = mainNodes[0] ? mainNodes[0].y : 0;
      const groundOff = Math.min(-0.4, iecGroundY - nd.y - 0.6);
      if (i % 10 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 4.8));
        pushProp('streetLampRightLit', nd, hw + 4.8);
        pushProp('lightPool', nd, -(hw - 1.0), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.0, { y: 0.068 });
      }
      // Twin concrete viaduct piers centered directly beneath the elevated marine highway deck!
      if (i % 8 === 0) {
        pushProp('viaductPier', nd, 0, { y: -0.45 });
      }
      // Iconic IEC curved white-ribbed sky-blue acoustic noise-barrier canopies along the elevated North Point / Quarry Bay corridor!
      if (i % 3 === 0 && ls > STAGE_LEN * 0.14 && ls < STAGE_LEN * 0.82) {
        const nearMonster = Math.abs(ls - STAGE_LEN * 0.415) < 42;
        if (!nearMonster) {
          pushProp('hkNoiseBarrier', nd, hw + 5.15, { y: -0.06 });
        }
      }
      // Dense North Point / Quarry Bay 40-story HK pastel pencil towers anchored at shoreline ground level below the viaduct!
      if (i % 7 === 2 && ls > 20 && ls < propEndS - 28) {
        const nearMonster = Math.abs(ls - STAGE_LEN * 0.415) < 48;
        if (!nearMonster) {
          const hkPastels = [0xe8dfd0, 0xd4dce6, 0xdfc8b8, 0xcad8dc, 0xebe6dc];
          pushProp('hkHighRise', nd, hw + 25.5 + (i % 3) * 5.0, {
            y: groundOff,
            sx: 0.92 + rng() * 0.35,
            sy: 1.05 + rng() * 0.72,
            sz: 0.95 + rng() * 0.35,
            color: hkPastels[Math.floor(rng() * hkPastels.length)],
          });
          if (i % 14 === 2) {
            pushProp('hkHighRise', nd, hw + 55 + rng() * 16, {
              y: groundOff,
              sx: 1.05 + rng() * 0.4,
              sy: 1.15 + rng() * 0.75,
              sz: 1.05 + rng() * 0.4,
              color: hkPastels[Math.floor(rng() * hkPastels.length)],
            });
          }
        }
      }
      // Causeway Bay Typhoon Shelter yachts & harbour boats gleaming on Victoria Harbour far below
      if (i % 24 === 8) {
        pushProp('hkHarbourBoat', nd, -(hw + 38 + rng() * 82), {
          y: stageData.seaLevel - nd.y - 0.15,
          yawAdd: (rng() - 0.5) * 0.6,
          scale: 0.85 + rng() * 0.45,
          color: 0xf4f7fa,
        });
      }
    } else if (biome.id === 'hk_taikoo') {
      // STG 6: Taikoo Shing — Golden Victoria Harbour Dawn Finale!
      // Left = Quarry Bay Park greenery + Fireboat Grantham + Dawn Harbour; Right = One Island East, Cityplaza & Taikoo Shing cruciform towers!
      if (i % 10 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.2));
        pushProp('streetLampRightLit', nd, hw + 5.2);
        pushProp('lightPool', nd, -(hw - 1.0), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.0, { y: 0.068 });
      }
      // Quarry Bay Park lush harbourfront trees on left promenade
      if (i % 8 === 3 && ls < propEndS - 40) {
        const nearFireboat = Math.abs(ls - STAGE_LEN * 0.23) < 36;
        if (!nearFireboat) {
          pushProp('shibaParkTree', nd, -(hw + 12.5 + (i % 2) * 4.5), { y: -0.3, scale: 1.2 + rng() * 0.35 });
        }
      }
      // Iconic white/warm-beige Taikoo Shing waterfront cruciform apartment clusters on right!
      if (i % 8 === 2 && ls > 24 && ls < propEndS - 32) {
        const nearOie = Math.abs(ls - STAGE_LEN * 0.225) < 42;
        const nearCityplaza = Math.abs(ls - STAGE_LEN * 0.34) < 48;
        const nearOie2 = Math.abs(ls - STAGE_LEN * 0.68) < 40;
        if (!nearOie && !nearCityplaza && !nearOie2) {
          const taikooCols = [0xf2ece2, 0xe8e4dc, 0xdfe4ea, 0xeee6d6];
          pushProp('hkHighRise', nd, hw + 25.0 + (i % 3) * 4.5, {
            y: -0.8,
            sx: 1.02 + rng() * 0.25,
            sy: 0.82 + rng() * 0.48,
            sz: 1.02 + rng() * 0.25,
            color: taikooCols[i % taikooCols.length],
          });
        }
      }
      if (i % 28 === 10) {
        pushProp('hkHarbourBoat', nd, -(hw + 52 + rng() * 72), {
          y: stageData.seaLevel - nd.y - 0.15,
          yawAdd: (rng() - 0.5) * 0.5,
          scale: 0.9 + rng() * 0.35,
          color: 0xffffff,
        });
      }
    } else if (biome.id === 'hk_lantau') {
      // HK WEST STG 1: Lantau Island — HKIA Terminal 1 & low-rise airport blocks (Left), modest mid-rise Tung Chung + Lush Lantau Hills & Ngong Ping / Po Lin / Tian Tan Buddha (Right)!
      const hkPastels = [0xebe3d5, 0xd4dfec, 0xe2cebe, 0xcad9df, 0xf0ebe2, 0xd8dce8];
      if (i % 10 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.6));
        pushProp('streetLampRightLit', nd, hw + 5.6);
      }
      // Airport reclamation perimeter fence, apron masts & low-rise airport cargo/hotel blocks on left (0.01..0.30)
      if (i % 3 === 0 && ls > 20 && ls < STAGE_LEN * 0.30) {
        pushProp('airportPerimeterFence', nd, -(hw + 14.5), { y: -0.05 });
      }
      if (i % 16 === 4 && ls > 36 && ls < STAGE_LEN * 0.29) {
        pushProp('airportApronMast', nd, -(hw + 20.5), { y: -0.1 });
      }
      // Strictly low-rise Airport SuperTerminal / cargo sheds on left (clear of Terminal 1 at 0.06..0.16 & flight path!)
      if (i % 14 === 2 && ls > 28 && ls < STAGE_LEN * 0.28 && (ls < STAGE_LEN * 0.065 || ls > STAGE_LEN * 0.165)) {
        pushProp('wanganWarehouse', nd, -(hw + 44 + (i % 2) * 14), {
          y: -0.4,
          yawAdd: Math.PI,
          sx: 1.05 + rng() * 0.25,
          sy: 0.28 + rng() * 0.12,
          sz: 1.05 + rng() * 0.22,
        });
      }
      // Modest, low/mid-rise Tung Chung New Town cluster pushed well back from airport flight path (RIGHT 0.24..0.36)
      const inTungChungR = ls > STAGE_LEN * 0.24 && ls < STAGE_LEN * 0.36;
      if (inTungChungR) {
        if (i % 12 === 2) {
          pushProp('hkHighRise', nd, hw + 56 + (i % 3) * 10.0, {
            y: 1.5,
            sx: 0.86 + rng() * 0.18,
            sy: 0.38 + rng() * 0.22,
            sz: 0.86 + rng() * 0.18,
            color: hkPastels[Math.floor(rng() * hkPastels.length)],
          });
        }
        if (i % 14 === 6) {
          pushProp('wanganOfficeA', nd, hw + 34 + (i % 2) * 8, {
            y: -0.4,
            sx: 0.90 + rng() * 0.18,
            sy: 0.28 + rng() * 0.12,
            sz: 0.92,
          });
        }
      }
      // Sparse low/mid-rise Sunny Bay / North Lantau foothill blocks well set back on RIGHT (0.64..0.88); left stays open sea!
      if (ls > STAGE_LEN * 0.64 && ls < STAGE_LEN * 0.88 && i % 20 === 4) {
        pushProp(i % 40 === 4 ? 'wanganOfficeA' : 'hkHighRise', nd, hw + 58 + rng() * 24, {
          y: 2.5,
          sx: 0.84 + rng() * 0.18,
          sy: 0.34 + rng() * 0.18,
          sz: 0.84 + rng() * 0.18,
          color: hkPastels[Math.floor(rng() * hkPastels.length)],
        });
      }
      // Lush tropical Lantau mountainside greenery climbing the right slope (framing Ngong Ping / Po Lin / Buddha!)
      if (i % 5 === 1 && ls > 24 && ls < propEndS - 28) {
        const nearNgongPing = ls > STAGE_LEN * 0.37 && ls < STAGE_LEN * 0.56;
        if (!nearNgongPing) {
          const outD = inTungChungR ? (hw + 74 + rng() * 32.0) : (hw + 14.0 + rng() * 38.0);
          const out = Math.max(0, outD - (hw + 12.0));
          const ridge = Math.sin(ls * 0.0085) * 4.2 + Math.cos(ls * 0.0042) * 3.0;
          const hy = out <= 0 ? 0 : Math.min(44, out * 0.34 + (ridge + 6.0) * smoothstep(out / 55));
          pushProp(i % 2 === 0 ? 'pine' : 'shibaParkTree', nd, outD, {
            y: hy - 0.5,
            scale: 1.05 + rng() * 0.65,
          });
        }
      }
      // Sparkling boats on South China Sea / Tung Chung bay
      if (i % 26 === 8 && ls > STAGE_LEN * 0.30) {
        pushProp('hkHarbourBoat', nd, -(hw + 62 + rng() * 78), {
          y: stageData.seaLevel - nd.y - 0.15,
          yawAdd: (rng() - 0.5) * 0.6,
          scale: 0.9 + rng() * 0.4,
          color: 0xf4f7fa,
        });
      }
    } else if (biome.id === 'hk_tsingyi') {
      // HK WEST STG 2: Tsing Yi — Open panoramic Tsing Ma Bridge (0..68%, ZERO buildings beside bridge!), Short + Mixed Mid-Tall Tsing Yi Estates (68..88%), Cheung Tsing Tunnel (88..100%)
      const tyPastels = [0xeae2d4, 0xd4dfec, 0xdfc9b8, 0xcad8df, 0xf2ede4];
      if (ls <= STAGE_LEN * 0.68) {
        if (i % 3 === 0) {
          // 12m bay spacing matches tsingMaDeckBay depth perfectly on both sides!
          pushProp('tsingMaDeckBay', nd, hw + 4.85, { y: -0.05 });
          pushProp('tsingMaDeckBay', nd, -(hw + 4.85), { y: -0.05, yawAdd: Math.PI });
        }
        if (i % 10 === 0) {
          pushProp('streetLampLeftLit', nd, -(hw + 4.6));
          pushProp('streetLampRightLit', nd, hw + 4.6);
        }
        // Marine viaduct piers outside the main suspended channel span
        if (i % 10 === 0 && (ls < STAGE_LEN * 0.21 || ls > STAGE_LEN * 0.57)) {
          pushProp('viaductPier', nd, 0, { y: -7.5 });
        }
        // Distant low-rise Ma Wan village blocks tucked far away on the western approach only (0.02..0.10) — bridge span stays completely open!
        if (ls > STAGE_LEN * 0.02 && ls < STAGE_LEN * 0.10 && i % 12 === 3) {
          for (const side of [-1, 1]) {
            pushProp('wanganOfficeA', nd, side * (hw + 96 + rng() * 28), {
              y: stageData.seaLevel - nd.y - 1.0,
              sx: 0.9 + rng() * 0.25,
              sy: 0.34 + rng() * 0.18,
              sz: 0.9 + rng() * 0.25,
            });
          }
        }
        if (i % 24 === 10) {
          const bSide = i % 48 === 10 ? 1 : -1;
          pushProp('hkHarbourBoat', nd, bSide * (hw + 62 + rng() * 88), {
            y: stageData.seaLevel - nd.y - 0.15,
            yawAdd: (rng() - 0.5) * 0.7,
            scale: 0.95 + rng() * 0.45,
            color: bSide > 0 ? 0xf2f6fa : 0x166846,
          });
        }
      } else if (ls < STAGE_LEN * 0.88) {
        if (i % 9 === 0 && Math.abs(ls - STAGE_LEN * 0.88) > 36) {
          pushProp('streetLampLeftLit', nd, -(hw + 5.6));
          pushProp('streetLampRightLit', nd, hw + 5.6);
        }
        // Authentic Tsing Yi mix: short low-rise industrial/estate buildings mixed with some spaced mid-tall blocks on the hillsides (no super-tall wall!)
        if (ls > STAGE_LEN * 0.695 && ls < STAGE_LEN * 0.855) {
          if (i % 8 === 2) {
            for (const side of [-1, 1]) {
              const shortType = ((i + (side > 0 ? 1 : 0)) % 16 === 2) ? 'wanganWarehouse' : 'wanganOfficeA';
              pushProp(shortType, nd, side * (hw + 32 + (i % 2) * 10), {
                y: 2.0,
                yawAdd: side < 0 ? Math.PI : 0,
                sx: 0.92 + rng() * 0.24,
                sy: 0.36 + rng() * 0.22,
                sz: 0.92 + rng() * 0.24,
              });
            }
          }
          if (i % 10 === 5) {
            for (const side of [-1, 1]) {
              pushProp('hkHighRise', nd, side * (hw + 46 + rng() * 24), {
                y: 3.5,
                sx: 0.90 + rng() * 0.24,
                sy: 0.56 + rng() * 0.30,
                sz: 0.90 + rng() * 0.24,
                color: tyPastels[Math.floor(rng() * tyPastels.length)],
              });
            }
          }
        }
        if (i % 7 === 3 && ls < STAGE_LEN * 0.85) {
          for (const side of [-1, 1]) {
            const outD = hw + 14.0 + rng() * 14.0;
            const out = Math.max(0, outD - (hw + 7.5));
            const endBlend = smoothstep((ls - STAGE_LEN * 0.675) / 80);
            const hy = out * 0.42 * endBlend;
            pushProp((i + (side > 0 ? 1 : 0)) % 2 === 0 ? 'pine' : 'shibaParkTree', nd, side * outD, {
              y: hy - 0.4,
              scale: 1.0 + rng() * 0.45,
            });
          }
        }
      } else if (i % 2 === 0 && i < mainNodes.length - 1) {
        pushProp('hkModernTunnelRing', nd, 0, { rx: Math.atan(nd.slope || 0) });
      }
    } else if (biome.id === 'hk_route3') {
      // HK WEST STG 3: Route 3 — Cheung Tsing Tunnel east bore (0..24%), Open Cheung Tsing Bridge (24..48%), Kwai Chung Container Terminals + Short Industrial & Spaced Mid-Tall Blocks (48..100%)
      const r3Tints = [0xe8dfd0, 0xd4dce8, 0xdfc8b8, 0xd8dfe8, 0xf0e9de];
      if (ls <= STAGE_LEN * 0.24) {
        if (i % 2 === 0) {
          pushProp('hkModernTunnelRing', nd, 0, { rx: Math.atan(nd.slope || 0) });
        }
      } else {
        const r3GroundY = mainNodes[0] ? mainNodes[0].y : 0;
        const groundOff = Math.min(-0.4, r3GroundY - nd.y - 0.4);
        if (i % 9 === 0 && Math.abs(ls - STAGE_LEN * 0.24) > 36) {
          pushProp('streetLampLeftLit', nd, -(hw + 5.0));
          pushProp('streetLampRightLit', nd, hw + 5.0);
        }
        if (i % 8 === 0) {
          pushProp('viaductPier', nd, 0, { y: -0.45 });
        }
        // Acoustic noise barrier stretch shielding Lai Chi Kok / Mei Foo residential side on left (ends cleanly before Pic-5 walking bridge!)
        if (i % 3 === 0 && ls > STAGE_LEN * 0.54 && ls < STAGE_LEN * 0.66) {
          pushProp('hkNoiseBarrier', nd, -(hw + 5.15), { y: -0.06, yawAdd: Math.PI });
        }
        // Sparse low/mid-rise Tsing Yi / Tsuen Wan shoreline buildings set far back on RIGHT past Cheung Tsing Bridge (0.31..0.46) — bridge stays wide open!
        if (ls > STAGE_LEN * 0.31 && ls < STAGE_LEN * 0.46 && i % 12 === 4) {
          pushProp(i % 24 === 4 ? 'wanganWarehouse' : 'hkHighRise', nd, hw + 80 + rng() * 28, {
            y: groundOff,
            sx: 0.92 + rng() * 0.24,
            sy: 0.38 + rng() * 0.26,
            sz: 0.92 + rng() * 0.24,
            color: r3Tints[Math.floor(rng() * r3Tints.length)],
          });
        }
        // Kwai Chung Container Terminals quay along RIGHT shoreline (48..66%):
        // Clean spaced row of few port cranes on outer quay (hw+76), stacked containers on apron (hw+22..44),
        // and short logistics buildings strictly staggered 48m between cranes (ZERO building clipping inside cranes!)
        if (ls > STAGE_LEN * 0.48 && ls < STAGE_LEN * 0.66) {
          if (i % 8 === 2) {
            pushProp('shippingContainerStack', nd, hw + 22 + (i % 2) * 14, {
              y: groundOff,
              yawAdd: (i % 2 === 0 ? 0 : Math.PI * 0.5),
              scale: 1.05 + rng() * 0.18,
            });
          }
          if (i % 24 === 6) {
            pushProp(i % 48 === 6 ? 'portGantryCraneHoist' : 'portGantryCrane', nd, hw + 76, {
              y: groundOff,
              yawAdd: 0,
              scale: 1.04,
            });
          }
          if (i % 16 === 10) {
            pushProp('portLightMast', nd, hw + 18, { y: groundOff });
          }
          if (i % 24 === 18) {
            // Short low-rise port terminal building set cleanly beside/between cranes (never inside crane legs!)
            pushProp('wanganWarehouse', nd, hw + 30, {
              y: groundOff,
              sx: 0.92,
              sy: 0.34 + rng() * 0.10,
              sz: 0.96,
            });
          }
        }
        // Balanced Kwai Chung / Mei Foo / Lai Chi Kok corridor on LEFT (0.50..0.67, clear of Pic-5 bridge at 0.705 & Olympian City at 0.895!)
        if (ls > STAGE_LEN * 0.50 && ls < STAGE_LEN * 0.67) {
          if (i % 9 === 3) {
            pushProp(i % 18 === 3 ? 'wanganWarehouse' : 'wanganOfficeA', nd, -(hw + 28 + (i % 2) * 12), {
              y: groundOff,
              yawAdd: Math.PI,
              sx: 0.96 + rng() * 0.24,
              sy: 0.44 + rng() * 0.24,
              sz: 0.96 + rng() * 0.24,
            });
          }
          if (i % 11 === 1) {
            pushProp('hkHighRise', nd, -(hw + 46 + rng() * 26), {
              y: groundOff,
              sx: 0.92 + rng() * 0.26,
              sy: 0.62 + rng() * 0.34,
              sz: 0.92 + rng() * 0.26,
              color: r3Tints[Math.floor(rng() * r3Tints.length)],
            });
          }
        }
        // Nam Cheong inland LEFT side (0.74..0.83) across from RIGHT-side V Walk, plus final transition past Olympian City toward WHC (0.945..0.985)
        if (ls > STAGE_LEN * 0.74 && ls < STAGE_LEN * 0.83 && i % 10 === 2) {
          pushProp('hkHighRise', nd, -(hw + 48 + rng() * 22), {
            y: groundOff,
            sx: 0.92 + rng() * 0.22,
            sy: 0.66 + rng() * 0.28,
            sz: 0.92 + rng() * 0.22,
            color: r3Tints[Math.floor(rng() * r3Tints.length)],
          });
        }
        if (ls > STAGE_LEN * 0.945 && ls < STAGE_LEN * 0.985 && i % 6 === 2) {
          for (const side of [-1, 1]) {
            pushProp('hkHighRise', nd, side * (hw + 38 + rng() * 22), {
              y: groundOff,
              sx: 0.94 + rng() * 0.26,
              sy: 0.72 + rng() * 0.36,
              sz: 0.94 + rng() * 0.26,
              color: r3Tints[Math.floor(rng() * r3Tints.length)],
            });
          }
        }
        if (i % 26 === 12 && ls > STAGE_LEN * 0.28 && ls < STAGE_LEN * 0.52) {
          pushProp('hkHarbourBoat', nd, -(hw + 58 + rng() * 72), {
            y: stageData.seaLevel - nd.y - 0.15,
            yawAdd: (rng() - 0.5) * 0.5,
            scale: 0.9 + rng() * 0.35,
            color: 0xf4f7fa,
          });
        }
      }
    } else if (biome.id === 'hk_whc') {
      // HK WEST STG 4: Western Harbour Crossing — Dense Union Square / West Kowloon Skyscrapers (0..16%), Modern Immersed Tube (16..84%), Dense Sai Ying Pun / Central-Western Exit (84..100%)!
      const boreStart = STAGE_LEN * 0.16;
      const boreEnd = STAGE_LEN * 0.84;
      const whcTints = [0xcfdbe8, 0xe4dcd2, 0xd4e2f2, 0xdcccb8, 0xe6e0d6];
      const whcBlocks = ['hkStreetBlockD', 'hkStreetBlockA', 'hkStreetBlockF', 'hkStreetBlockB', 'hkStreetBlockC'];
      if (ls >= boreStart && ls <= boreEnd) {
        if (i % 2 === 0 && i < mainNodes.length - 1) {
          pushProp('hkModernTunnelRing', nd, 0, { rx: Math.atan(nd.slope || 0) });
        }
      } else {
        const nearHero =
          Math.abs(ls - STAGE_LEN * 0.112) < 40 ||
          Math.abs(ls - boreStart) < 42 ||
          Math.abs(ls - boreEnd) < 38;
        if (i % 9 === 0 && !nearHero) {
          pushProp('streetLampLeftLit', nd, -(hw + 5.8));
          pushProp('streetLampRightLit', nd, hw + 5.8);
          pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
          pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
        }
        // Dense Union Square / Kowloon Station & Olympic / West Kowloon skyscrapers flanking the WHC approach (0.005..0.152) with unobstructed hero zone for ICC on LEFT!
        if (ls < STAGE_LEN * 0.152) {
          const nearIcc = ls > STAGE_LEN * 0.025 && ls < STAGE_LEN * 0.145;
          const nearAdmin = Math.abs(ls - STAGE_LEN * 0.112) < 38;
          if (i % 3 === 1) {
            // Left: Sorrento / The Arch behind & before ICC (never blocking ICC on left!)
            if (!nearIcc) {
              pushProp('hkHighRise', nd, -(hw + 28 + (i % 3) * 6.5), {
                y: -0.8,
                sx: 1.05 + rng() * 0.35,
                sy: 1.15 + rng() * 0.82,
                sz: 1.05 + rng() * 0.35,
                color: whcTints[Math.floor(rng() * whcTints.length)],
              });
              pushProp('hkHighRise', nd, -(hw + 64 + rng() * 24), {
                y: -0.8,
                sx: 1.12 + rng() * 0.42,
                sy: 1.3 + rng() * 0.85,
                sz: 1.12 + rng() * 0.42,
                color: whcTints[Math.floor(rng() * whcTints.length)],
              });
            }
            // Right: modern West Kowloon high-rise towers set comfortably back so WHC approach stays open & authentic (photo-4.png!)
            if (!nearAdmin && i % 9 === 1) {
              pushProp('hkHighRise', nd, hw + 62 + rng() * 26, {
                y: -0.8,
                sx: 1.0 + rng() * 0.35,
                sy: 0.95 + rng() * 0.65,
                sz: 1.0 + rng() * 0.35,
                color: whcTints[Math.floor(rng() * whcTints.length)],
              });
            }
          }
        }
        // Dense Sai Ying Pun / Western District HK neon & high-rise canyon bursting out of the exit portal (0.855..0.99)!
        if (ls > STAGE_LEN * 0.855 && ls < propEndS - 18) {
          if (i % 4 === 2) {
            const slot = Math.floor(i / 4);
            for (const side of [-1, 1]) {
              const bKey = whcBlocks[(slot + (side > 0 ? 0 : 2)) % whcBlocks.length];
              pushProp(bKey, nd, side * (hw + 19.5 + (slot % 2) * 1.6), {
                y: -0.4,
                yawAdd: side > 0 ? 0 : Math.PI,
                sx: 0.96 + rng() * 0.18,
                sy: 0.96 + rng() * 0.52,
                sz: 1.0,
              });
            }
          }
          if (i % 4 === 1) {
            for (const side of [-1, 1]) {
              pushProp('hkHighRise', nd, side * (hw + 44 + rng() * 22), {
                y: -0.8,
                sx: 1.05 + rng() * 0.35,
                sy: 1.1 + rng() * 0.75,
                sz: 1.05 + rng() * 0.35,
                color: whcTints[Math.floor(rng() * whcTints.length)],
              });
            }
          }
        }
      }
    } else if (biome.id === 'hk_sheungwan') {
      // HK WEST STG 5: Sheung Wan & Central — Left = Shun Tak Centre + Central Piers + Panoramic Kowloon Skyline; Right = Dense Hong Kong Street Canyon + Mid-Levels & Central Skyscraper Wall!
      const swBlocks = ['hkStreetBlockC', 'hkStreetBlockE', 'hkStreetBlockA', 'hkStreetBlockD', 'hkStreetBlockF', 'hkStreetBlockB'];
      const swTints = [0xd2e0f0, 0xe8dfd2, 0xc8daf0, 0xdfd2c6, 0xe4e8f0];
      if (i % 9 === 0) {
        pushProp('streetLampLeftLit', nd, -(hw + 5.6));
        pushProp('streetLampRightLit', nd, hw + 5.6);
        pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
        pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
      }
      // Waterfront promenade steel pedestrian guardrails, traffic signals & teal tram stop shelters (photo-1/2/9!)
      if (i % 3 === 1 && ls > 16 && ls < propEndS - 20) {
        pushProp('hkSidewalkRail', nd, -(hw + 1.15), { y: 0.02 });
        pushProp('hkSidewalkRail', nd, hw + 1.15, { y: 0.02 });
      }
      if (i % 24 === 12 && ls > 48 && ls < propEndS - 48) {
        pushProp('hkTrafficLight', nd, -(hw + 1.9), { y: 0.02 });
        pushProp('hkTrafficLight', nd, hw + 1.9, { y: 0.02 });
      }
      if (i % 48 === 20 && ls > 140 && ls < propEndS - 180) {
        pushProp('hkTramShelter', nd, hw + 6.4, { y: 0.02 });
      }
      // Left harbourfront promenade trees, Central Piers commercial blocks & boats (clear of Shun Tak Centre at 0.145)
      if (i % 12 === 5) {
        const nearShunTak = ls > STAGE_LEN * 0.095 && ls < STAGE_LEN * 0.19;
        if (!nearShunTak) {
          pushProp('shibaParkTree', nd, -(hw + 14.0), { y: -0.2, scale: 1.15 });
        }
      }
      if (ls > STAGE_LEN * 0.68 && ls < STAGE_LEN * 0.94 && i % 10 === 3) {
        pushProp('hkHighRise', nd, -(hw + 44 + rng() * 16), {
          y: -0.8,
          sx: 1.05 + rng() * 0.3,
          sy: 1.25 + rng() * 0.72,
          sz: 1.05 + rng() * 0.3,
          color: 0xc6dcf2,
        });
      }
      if (i % 22 === 10) {
        pushProp('hkHarbourBoat', nd, -(hw + 58 + rng() * 72), {
          y: stageData.seaLevel - nd.y - 0.15,
          yawAdd: (rng() - 0.5) * 0.5,
          scale: 0.9 + rng() * 0.4,
          color: i % 44 === 10 ? 0xb81e24 : 0xf4f7fa,
        });
      }
      // Tightly packed authentic HK Sheung Wan / Des Voeux Rd street canyon on RIGHT (clear of Western Market 0.30 & Blake Garden 0.51)
      if (i % 4 === 2 && ls > 20 && ls < propEndS - 24) {
        const nearWestern = Math.abs(ls - STAGE_LEN * 0.30) < 44;
        const nearBlake = ls > STAGE_LEN * 0.475 && ls < STAGE_LEN * 0.545;
        if (!nearWestern && !nearBlake) {
          const slot = Math.floor(i / 4);
          const bKey = swBlocks[(slot * 5) % swBlocks.length];
          pushProp(bKey, nd, hw + 16.8 + (slot % 3) * 1.2, {
            y: -0.4,
            sx: 0.96 + rng() * 0.22,
            sy: 0.95 + rng() * 0.58,
            sz: 1.02,
          });
        }
      }
      // TWO deep towering rows of Central / Sheung Wan / Mid-Levels HK skyscrapers climbing behind right side!
      if (i % 5 === 1) {
        pushProp('hkHighRise', nd, hw + 40 + (i % 3) * 6.5, {
          y: -0.8,
          sx: 1.04 + rng() * 0.38,
          sy: 1.15 + rng() * 0.85,
          sz: 1.04 + rng() * 0.38,
          color: swTints[Math.floor(rng() * swTints.length)],
        });
      }
      if (i % 9 === 3) {
        pushProp('hkHighRise', nd, hw + 72 + rng() * 24, {
          y: -0.8,
          sx: 1.15 + rng() * 0.42,
          sy: 1.35 + rng() * 0.90,
          sz: 1.15 + rng() * 0.42,
          color: swTints[Math.floor(rng() * swTints.length)],
        });
      }
    } else if (biome.id === 'hk_cwb_tunnel') {
      // HK WEST STG 6: Central–Wan Chai Bypass Tunnel — Dense Central / IFC approach (0..11%), Glossy VE+Teal Bore (11..85%), Dense North Point / Fortress Hill Exit (85..100%)!
      const boreStart = STAGE_LEN * 0.11;
      const boreEnd = STAGE_LEN * 0.85;
      const cwbTints = [0xcfdbe8, 0xe8e0d4, 0xd2e2f2, 0xdfd0c2, 0xece6dc];
      const cwbBlocks = ['hkStreetBlockD', 'hkStreetBlockF', 'hkStreetBlockA', 'hkStreetBlockB'];
      if (ls >= boreStart && ls <= boreEnd) {
        if (i % 2 === 0 && i < mainNodes.length - 1) {
          pushProp('hkCwbTunnelRing', nd, 0, { rx: Math.atan(nd.slope || 0) });
        }
      } else {
        const nearPortal = Math.abs(ls - boreStart) < 42 || Math.abs(ls - boreEnd) < 44;
        if (i % 9 === 0 && !nearPortal) {
          pushProp('streetLampLeftLit', nd, -(hw + 5.8));
          pushProp('streetLampRightLit', nd, hw + 5.8);
          pushProp('lightPool', nd, -(hw - 1.2), { y: 0.068 });
          pushProp('lightPool', nd, hw - 1.2, { y: 0.068 });
        }
        // Dense Central IFC/Exchange Square skyline (0..10%) & North Point/Fortress Hill residential canyon (86.5..99%)!
        if (ls < STAGE_LEN * 0.098 || ls > STAGE_LEN * 0.865) {
          if (i % 3 === 1) {
            for (const side of [-1, 1]) {
              pushProp('hkHighRise', nd, side * (hw + 28 + (i % 3) * 6.5), {
                y: -0.8,
                sx: 1.02 + rng() * 0.36,
                sy: 1.15 + rng() * 0.82,
                sz: 1.02 + rng() * 0.36,
                color: cwbTints[Math.floor(rng() * cwbTints.length)],
              });
              if (i % 6 === 1) {
                pushProp('hkHighRise', nd, side * (hw + 60 + rng() * 20), {
                  y: -0.8,
                  sx: 1.1 + rng() * 0.4,
                  sy: 1.3 + rng() * 0.85,
                  sz: 1.1 + rng() * 0.4,
                  color: cwbTints[Math.floor(rng() * cwbTints.length)],
                });
              }
            }
          }
          if (i % 4 === 2 && !nearPortal) {
            const slot = Math.floor(i / 4);
            for (const side of [-1, 1]) {
              pushProp(cwbBlocks[(slot + (side > 0 ? 0 : 2)) % cwbBlocks.length], nd, side * (hw + 19.2), {
                y: -0.4,
                yawAdd: side > 0 ? 0 : Math.PI,
                sx: 0.96,
                sy: 0.95 + rng() * 0.48,
                sz: 1.0,
              });
            }
          }
        }
      }
    }
  }

    return true;
  };

  let bucketEntries = null;
  let bucketIdx = 0;
  let landmarkTasks = null;
  let landmarkIdx = 0;
  const buildLandmarkTasks = () => {
    const tasks = [];
    // Yokohama-to-Kawasaki waterfront landmarks (Marine Tower, Red Brick Warehouses, Cosmo Clock 21, Oil Tankers)
    if (biome.id === 'factory') {
      tasks.push(() => {
        mountYokohamaToKawasakiLandmarks(
          THREE,
          group,
          textures,
          (s) => mainNodes[Math.max(0, Math.min(mainNodes.length - 1, Math.round(s / STEP)))],
          STAGE_LEN,
          stageData.seaLevel,
          group.userData?.animatedBeams
        );
      });
    }
    if (biome.id === 'shibuya') {
      tasks.push(() => {
        mountShibuyaOverhaul(
          THREE,
          group,
          textures,
          (s) => mainNodes[Math.max(0, Math.min(mainNodes.length - 1, Math.round(s / STEP)))],
          STAGE_LEN,
          tpl
        );
      });
    }
    if (biome.id === 'airport') {
      tasks.push(() => {
        mountNaritaAirportLandmarks(
          THREE,
          group,
          textures,
          (s) => mainNodes[Math.max(0, Math.min(mainNodes.length - 1, Math.round(s / STEP)))],
          STAGE_LEN
        );
      });
    }
    if (biome.id === 'harbor_tunnel') {
      tasks.push(() => {
        mountKasumigasekiTunnelDetails(
          THREE,
          group,
          textures,
          (s) => mainNodes[Math.max(0, Math.min(mainNodes.length - 1, Math.round(s / STEP)))],
          STAGE_LEN,
          tpl
        );
      });
    }
    if (biome.isHk) {
      tasks.push(() => {
        mountHongKongStageLandmarks(
          THREE,
          group,
          textures,
          biome.id,
          (s) => mainNodes[Math.max(0, Math.min(mainNodes.length - 1, Math.round(s / STEP)))],
          STAGE_LEN,
          stageData.seaLevel
        );
      });
    }
    // Daikoku PA Instanced 90s JDM Car Meet Fleet: split bridge/flyovers and car meet rows into separate slices
    if (biome.id === 'daikoku') {
      tasks.push(() => {
        mountDaikokuBridgeAndFlyovers(
          THREE,
          group,
          textures,
          (s) => mainNodes[Math.max(0, Math.min(mainNodes.length - 1, Math.round(s / STEP)))],
          STAGE_LEN,
          stageData.seaLevel
        );
      });
      tasks.push(() => {
        const meetPlacements = [];
        for (let i = 16; i < mainNodes.length - 26; i += 4) {
          const nd = mainNodes[i];
          if (nd.localS > propEndS - 40) break;
          const hw = nd.halfWidth;
          const rx = Math.cos(nd.yaw);
          const rz = Math.sin(nd.yaw);
          for (const side of [-1, 1]) {
            const rows = [
              { off: 10.8, faceOut: false },
              { off: 19.6, faceOut: true },
            ];
            for (const row of rows) {
              if (rng() < 0.14) continue;
              const dist = side * (hw + row.off);
              const baseYaw = side < 0
                ? (row.faceOut ? -Math.PI * 0.5 : Math.PI * 0.5)
                : (row.faceOut ? Math.PI * 0.5 : -Math.PI * 0.5);
              meetPlacements.push({
                x: nd.x + rx * dist,
                y: nd.y - 0.02,
                z: nd.z + rz * dist,
                ry: -nd.yaw + baseYaw + (rng() - 0.5) * 0.06,
                variant: rng() < 0.45 ? 'supercar' : 'coupe',
              });
            }
          }
        }
        if (meetPlacements.length > 0) {
          group.add(createDaikokuCarMeetRows(THREE, textures, meetPlacements));
        }
      });
    }
    // Overhead Gantries (Start, Fork Sign + Branch Checkpoints, Linear Stage Checkpoint Arch, or Checkered Finish!)
    tasks.push(() => {
      if (stageData.stageIndex === 0) {
        const startNode = stageData.nodes[Math.round(32 / STEP)];
        if (startNode) {
          placeOn(startNode, 0, createOverheadGantry(THREE, textures, 'start', 'START', biome.name.toUpperCase(), 22));
        }
      }

      if (stageData.hasFork) {
        const forkNode = stageData.nodes[Math.round((FORK_WIDEN_START - 60) / STEP)];
        const leftB = BIOMES[biome.nextLeft];
        const rightB = BIOMES[biome.nextRight];
        if (forkNode && leftB && rightB) {
          placeOn(forkNode, 0, createForkGantry(THREE, textures, leftB.name, rightB.name, 28));
        }
        const chkLocalIdx = Math.round((CHECKPOINT_LOCAL_S - FORK_SPLIT_START) / STEP);
        if (stageData.leftBranch[chkLocalIdx] && leftB) {
          placeOn(
            stageData.leftBranch[chkLocalIdx],
            0,
            createOverheadGantry(THREE, textures, 'checkpoint', 'CHECKPOINT', `${leftB.shortName} · +${leftB.timeBonus}s`, 21)
          );
        }
        if (stageData.rightBranch[chkLocalIdx] && rightB) {
          placeOn(
            stageData.rightBranch[chkLocalIdx],
            0,
            createOverheadGantry(THREE, textures, 'checkpoint', 'CHECKPOINT', `${rightB.shortName} · +${rightB.timeBonus}s`, 21)
          );
        }
      } else if (!stageData.isFinal && stageData.nextStageId) {
        const nextB = BIOMES[stageData.nextStageId];
        const chkNode = stageData.nodes[Math.round(CHECKPOINT_LOCAL_S / STEP)];
        if (chkNode && nextB) {
          placeOn(
            chkNode,
            0,
            createOverheadGantry(THREE, textures, 'checkpoint', 'CHECKPOINT', `${nextB.name.toUpperCase()} · +${nextB.timeBonus}s`, 22)
          );
        }
      } else {
        const finNode = stageData.nodes[Math.round(FINISH_LOCAL_S / STEP)];
        if (finNode) {
          const finLabel = biome.id === 'hk_taikoo'
            ? 'TAIKOO SHING · 太古城'
            : biome.id === 'tokyo_port'
              ? 'TOKYO BAY · 東京港'
              : 'STARLIGHT PIER';
          placeOn(finNode, 0, createOverheadGantry(THREE, textures, 'finish', 'FINISH', finLabel, 22));
        }
      }
    });
    return tasks;
  };

  let phase = 'roads';
  const step = (budgetMs = 3.0) => {
    const t0 = nowMs();
    while (phase !== 'done') {
      if (phase === 'roads') {
        runRoadsPhase();
        phase = 'terrain';
      } else if (phase === 'terrain') {
        runTerrainPhase();
        phase = 'prop_scan';
      } else if (phase === 'prop_scan') {
        const finishedScan = runPropScanStep(budgetMs, t0);
        if (finishedScan) {
          bucketEntries = Object.entries(buckets).filter(([k, list]) => list.length > 0 && tpl[k]);
          bucketIdx = 0;
          phase = 'instanced_props';
        } else {
          return false;
        }
      } else if (phase === 'instanced_props') {
        let built = 0;
        while (bucketIdx < bucketEntries.length) {
          if (built >= 2 && nowMs() - t0 >= budgetMs) return false;
          const [key, list] = bucketEntries[bucketIdx++];
          group.add(buildInstancedPropLayers(THREE, tpl[key], list));
          built++;
        }
        landmarkTasks = buildLandmarkTasks();
        landmarkIdx = 0;
        phase = 'landmarks';
      } else if (phase === 'landmarks') {
        let ran = 0;
        while (landmarkIdx < landmarkTasks.length) {
          if (ran >= 1 && nowMs() - t0 >= budgetMs) return false;
          landmarkTasks[landmarkIdx++]();
          ran++;
        }
        phase = 'done';
        return true;
      }
      if (nowMs() - t0 >= budgetMs) return false;
    }
    return true;
  };

  return {
    step,
    isDone: () => phase === 'done',
    getResult: () => ({ group, animated, stubs }),
  };
}

function mountHongKongStageLandmarks(THREE, group, textures, biomeId, sampleLocal, stageLen, seaLevel) {
  const place = (obj, s, latOffset, yOff = 0, yawAdd = 0, useSeaY = false) => {
    const p = sampleLocal(s);
    if (!p) return;
    const yaw = p.yaw ?? 0;
    const rx = Math.cos(yaw);
    const rz = Math.sin(yaw);
    const baseY = useSeaY ? seaLevel : p.y;
    obj.position.set(p.x + rx * latOffset, baseY + yOff, p.z + rz * latOffset);
    obj.rotation.y = -yaw + yawAdd;
    group.add(obj);
  };
  const placeTunnel = (obj, s) => {
    const p = sampleLocal(s);
    if (!p) return;
    const yaw = p.yaw ?? 0;
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.order = 'YXZ';
    obj.rotation.y = -yaw;
    obj.rotation.x = Math.atan(p.slope || 0);
    group.add(obj);
  };

  if (biomeId === 'hk_mongkok') {
    // 1. Blue HK Trunk-Road Gantry entering Nathan Road, Mong Kok
    place(createHkHighwayGantry(THREE, textures, '旺角 · 彌敦道', 'MONG KOK · NATHAN ROAD', '1', false, '朗豪坊 · 惠豐中心 · 西洋菜南街'), stageLen * 0.045, 0, 0, 0);
    // 2. Classic Nathan Road Mega-Neon Canopy + Festive Bauhinia Garlands (photo-1/6/9!)
    place(createHkNeonStreetArch(THREE, textures, 0), stageLen * 0.095, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.19, 0, 0, 0);
    // 3. Langham Place (朗豪坊) towering reflective blue glass skyscraper + glowing dome crown & blazing atrium on right!
    place(createLanghamPlace(THREE, textures), stageLen * 0.155, 26.5, -0.4, 0);
    // 4. HSBC Mong Kok Building (滙豐銀行旺角總行 · 673 Nathan Rd) crisp white tower & iconic red hexagon crown on left!
    place(createHkHsbcMongKok(THREE, textures), stageLen * 0.245, -25.5, -0.4, 0);
    // 5. Wai Fung Plaza (惠豐中心 · 664 Nathan Rd) giant wrap-around corner LED mega-screen directly across from HSBC on right!
    place(createHkWaiFungPlaza(THREE, textures), stageLen * 0.255, 25.5, -0.4, 0);
    // 6. Sai Yeung Choi Street South (西洋菜南街) Triple Dense Multi-Tier Photo-Faithful Neon Canopy Corridor (Photos 2, 3, 4, 5!)
    place(createHkNeonStreetArch(THREE, textures, 1), stageLen * 0.36, 0, 0, 0);
    place(createHkNeonStreetArch(THREE, textures, 2), stageLen * 0.44, 0, 0, 0);
    place(createHkNeonStreetArch(THREE, textures, 3), stageLen * 0.52, 0, 0, 0);
    // 7. Sino Centre (信和中心 · 582 Nathan Rd) iconic Mong Kok anime/gaming/vinyl shopping arcade tower on left!
    place(createHkSinoCentre(THREE, textures), stageLen * 0.62, -25.5, -0.4, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.68, 0, 0, 0);
    // 8. Approaching Tsim Sha Tsui & Cross-Harbour Tunnel overhead sign + classic Nathan Road neon farewell
    place(createHkHighwayGantry(THREE, textures, '尖沙咀 · 紅磡海隧', 'TSIM SHA TSUI · CROSS-HARBOUR TUNNEL', '1', false), stageLen * 0.73, 0, 0, 0);
    place(createHkNeonStreetArch(THREE, textures, 0), stageLen * 0.81, 0, 0, 0);
  } else if (biomeId === 'hk_tst') {
    // Salisbury Road, Tsim Sha Tsui Waterfront gantry + festive Bauhinia garlands (photo-1!)
    place(createHkHighwayGantry(THREE, textures, '尖沙咀 · 梳士巴利道', 'TSIM SHA TSUI · SALISBURY ROAD', '1', false, '維多利亞港 VICTORIA HARBOUR'), stageLen * 0.055, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.115, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.44, 0, 0, 0);
    // The Peninsula Hong Kong (半島酒店 — grand Edwardian neoclassical colonnade on left!)
    place(createHkPeninsulaHotel(THREE, textures), stageLen * 0.165, -31, -0.4, 0);
    // Tsim Sha Tsui Clock Tower (尖沙咀鐘樓 — red-brick & white granite bell tower plain to see right on waterfront promenade!)
    place(createTstClockTower(THREE, textures), stageLen * 0.17, 22, -0.2, 0);
    // Hong Kong Cultural Centre & Space Museum White Geodesic Dome (right waterfront!)
    place(createHkCulturalCentreAndSpaceMuseum(THREE, textures), stageLen * 0.27, 25, -0.2, 0);
    // Panoramic Victoria Harbour Hong Kong Island Skyline (Bank of China X-Truss, Two IFC, Central Plaza, HKCEC, M+ LED!) gleaming across right water!
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.21, 148, 0, 0, true);
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.56, 155, 0, 0.08, true);
    // Approaching Hung Hom Cross-Harbour Tunnel green expressway gantry
    place(createHkHighwayGantry(THREE, textures, '紅磡海底隧道 (C)', 'CROSS-HARBOUR TUNNEL · HUNG HOM', '1', true), stageLen * 0.74, 0, 0, 0);
  } else if (biomeId === 'hk_cht') {
    // Hong Kong Coliseum (紅磡體育館 — giant inverted pyramid illuminated arena plain to see on left approach!)
    place(createHkColiseum(THREE, textures), stageLen * 0.055, -44, -0.4, 0);
    // Hung Hom Cross-Harbour Tunnel Toll Plaza, Footbridge, Bus Interchange & Admin Building (photo-4!)
    place(createChtTollPlaza(THREE, textures, 30), stageLen * 0.082, 0, 0, 0);
    // The Hong Kong Polytechnic University (PolyU / 香港理工大學 — brown brick campus on RIGHT side of tunnel entry, photo-1!)
    place(createHkPolyUBuilding(THREE, textures), stageLen * 0.095, 34, -0.4, 0);
    // Authentic Cream Concrete "CROSS-HARBOUR TUNNEL" Entrance Portal (14.5%) & HK Island Exit Portal (86%)
    place(createHkChtPortal(THREE, textures, 'entrance', 30), stageLen * 0.145, 0, 0, 0);
    place(createHkChtPortal(THREE, textures, 'exit', 30), stageLen * 0.86, 0, 0, 0);
    // Cross-passage steel doors, wall-mounted green arrow lane signals & ceiling jet fans inside the curved cream bore (photo-5!)
    for (const frac of [0.24, 0.36, 0.48, 0.60, 0.72, 0.80]) {
      place(createChtExitBay(THREE), stageLen * frac, 0, 0, 0);
    }
    // Hong Kong Island Exit Interchange -> Causeway Bay (3-way split gantry, Canal Rd/Victoria Park Rd flyover & Gloucester Rd towers!)
    place(createHkChtExitInterchange(THREE, textures, 32), stageLen * 0.905, 0, 0, 0);
    // Final Gloucester Road -> Causeway Bay green expressway gantry leading right into Stage 4
    place(createHkHighwayGantry(THREE, textures, '銅鑼灣 · 告士打道', 'CAUSEWAY BAY · GLOUCESTER RD', '4', true), stageLen * 0.96, 0, 0, 0);
  } else if (biomeId === 'hk_cwb') {
    // Causeway Bay Hennessy Road gantry + Canal Rd West green-roof covered pedestrian footbridge (photo-2!)
    place(createHkHighwayGantry(THREE, textures, '銅鑼灣 · 軒尼詩道', 'CAUSEWAY BAY · HENNESSY ROAD', '4', false, '希慎廣場 HYSAN · 崇光百貨 SOGO'), stageLen * 0.055, 0, 0, 0);
    place(createHkGreenFootbridge(THREE, textures, 30), stageLen * 0.095, 0, 0, 0);
    // Hysan Place (希慎廣場 — diagonal charcoal podium, lime KITCHEN eleven & blue eslite sky-boxes on RIGHT, photo-4!)
    place(createHkHysanPlace(THREE, textures), stageLen * 0.145, 30, -0.4, 0);
    // SOGO Causeway Bay (崇光百貨 — crisp WHITE diamond cladding, royal blue SOGO corner logo & golden Island Beverley on LEFT, photo-1/2/5!)
    place(createSogoCausewayBay(THREE, textures), stageLen * 0.175, -29, -0.4, 0);
    // Festive overhead golden fairy-light & Bauhinia neon street garlands (photo-1/5/6/7/9!)
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.225, 0, 0, 0);
    // Yee Wo Street Circular Pedestrian Footbridge (怡和街圓形天橋 — solid salmon-pink ring with 24 scalloped cream arches, photo-3/7/8!)
    place(createYeeWoCircularBridge(THREE, textures), stageLen * 0.30, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.385, 0, 0, 0);
    // Causeway Bay Cantonese Neon Archways further down Yee Wo St / Causeway Rd
    place(createHkNeonStreetArch(THREE, textures, 4), stageLen * 0.46, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.61, 0, 0, 0);
    place(createHkNeonStreetArch(THREE, textures, 0), stageLen * 0.68, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.77, 0, 0, 0);
    // Times Square / Causeway Bay Plaza illuminated glass tower on left
    place(createOneIslandEast(THREE, textures), stageLen * 0.56, -34, -0.6, Math.PI);
    // Iconic Hong Kong "Ding Ding" Double-Decker Trams (#120 / #88 heritage green & classic red/blue, photo-1..9!)
    const tramCols = [0x0d5236, 0xb81d24, 0x0d5236, 0x1c68a8, 0x0d5236, 0xb81d24];
    const tramNums = ['120', '88', '120', '88', '120', '88'];
    [0.10, 0.165, 0.24, 0.35, 0.52, 0.72].forEach((frac, idx) => {
      place(createHkDingDingTram(THREE, textures, tramCols[idx % tramCols.length], tramNums[idx % tramNums.length]), stageLen * frac, 12.6, 0.04, 0);
    });
    // Approaching Island Eastern Corridor green expressway gantry
    place(createHkHighwayGantry(THREE, textures, '東區走廊 · 北角 · 太古', 'ISLAND EASTERN CORRIDOR', '4', true), stageLen * 0.84, 0, 0, 0);
  } else if (biomeId === 'hk_iec') {
    // Authentic HK Green Expressway Gantries (Route 4 — Island Eastern Corridor)
    place(createHkHighwayGantry(THREE, textures, '東區走廊 · 北角', 'ISLAND EASTERN CORRIDOR · NORTH POINT', '4', true, '維多利亞港 VICTORIA HARBOUR'), stageLen * 0.06, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '東區走廊 · 鰂魚涌', 'ISLAND EASTERN CORRIDOR · QUARRY BAY', '4', true, '往 太古城 TAIKOO SHING'), stageLen * 0.395, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '鰂魚涌 · 太古城', 'QUARRY BAY · TAIKOO SHING', '4', true), stageLen * 0.72, 0, 0, 0);
    // Iconic Quarry Bay "Monster Building" (怪獸大廈 海山樓 / Yick Cheong Building) rising dramatically from shoreline ground on the right!
    const iecStartNode = sampleLocal(0);
    const monsterNode = sampleLocal(stageLen * 0.415);
    const monsterGroundOff = (iecStartNode && monsterNode) ? Math.min(-0.4, iecStartNode.y - monsterNode.y - 0.6) : -0.4;
    place(createQuarryBayMonsterBuilding(THREE, textures), stageLen * 0.415, 32, monsterGroundOff, 0);
    // Distant Kowloon / Victoria Harbour skyline gleaming across the left harbour water!
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.26, -165, 0, Math.PI, true);
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.62, -170, 0, Math.PI + 0.1, true);
  } else if (biomeId === 'hk_taikoo') {
    // Taikoo Shing / Island East golden Victoria Harbour dawn finale!
    place(createHkHighwayGantry(THREE, textures, '太古城 · 港島東', 'TAIKOO SHING · ISLAND EAST', '4', true, '終點 FINISH · 太古城中心'), stageLen * 0.065, 0, 0, 0);
    // One Island East (港島東中心 — soaring 70-story silver-blue glass skyscraper with staggered fins on right!)
    place(createOneIslandEast(THREE, textures), stageLen * 0.225, 33, -0.6, 0);
    // Fireboat Alexander Grantham Monument (葛量洪號滅火輪 — red-and-white exhibition ship in Quarry Bay Park on left!)
    place(createFireboatGrantham(THREE), stageLen * 0.23, -18.5, 0.0, 0.14);
    // Cityplaza (太古城中心 — iconic glowing glass atrium mall with crimson signage on right!)
    place(createCityplazaMall(THREE, textures), stageLen * 0.34, 34, -0.4, 0);
    // Second Taikoo Place skyscraper framing the golden sunrise finish straight
    place(createOneIslandEast(THREE, textures), stageLen * 0.68, 35, -0.6, 0.05);
    // Distant dawn Kowloon skyline gleaming across golden left harbour water
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.36, -170, 0, Math.PI, true);
  } else if (biomeId === 'hk_lantau') {
    // HK WEST STG 1: Lantau Island — HKIA Terminal 1 + ATC, Ngong Ping 360, Po Lin Monastery, Tian Tan Buddha + Tung Chung Skyline!
    place(createHkHighwayGantry(THREE, textures, '北大嶼山公路 · 機場', 'NORTH LANTAU HWY · HKIA', '8', true, '天壇大佛 · 昂坪360'), stageLen * 0.045, 0, 0, 0);
    // Hong Kong International Airport Terminal 1 (yawAdd = 0 so 146m barrel-vault hall runs PARALLEL to highway on left, NEVER clipping lanes!)
    place(createHkAirportTerminal(THREE, textures), stageLen * 0.115, -50, -0.4, 0);
    // Ngong Ping 360 engineered cable car pylons & catenary gondolas climbing the green hillside on right
    place(createNgongPing360(THREE, textures), stageLen * 0.425, 53, 6.6, 0.08);
    // Po Lin Monastery (grounded retaining foundation, facing toward highway & approaching player!)
    place(createPoLinMonastery(THREE, textures), stageLen * 0.485, 60, 11.2, 0.25);
    // Tian Tan Buddha (34m sculpted bronze seated Buddha facing squarely toward approaching player on highway!)
    place(createTianTanBuddha(THREE, textures), stageLen * 0.515, 72, 17.0, 0.34);
    // Approach gantry toward Tsing Ma Bridge
    place(createHkHighwayGantry(THREE, textures, '青馬大橋 · 九龍', 'TSING MA BRIDGE · KOWLOON', '8', true, '青衣 TSING YI'), stageLen * 0.78, 0, 0, 0);
  } else if (biomeId === 'hk_tsingyi') {
    // HK WEST STG 2: Tsing Ma Bridge (wide-open sea channel!) + Cheung Tsing Tunnel West Portal!
    place(createHkHighwayGantry(THREE, textures, '青馬大橋 · 馬灣海峽', 'TSING MA BRIDGE · MA WAN', '8', true), stageLen * 0.065, 0, 0, 0);
    const sAnchorW = stageLen * 0.13;
    const sTowerW = stageLen * 0.24;
    const sTowerE = stageLen * 0.54;
    const sAnchorE = stageLen * 0.65;
    // Twin 206m-scale light concrete-grey H-frame towers straddling the double-deck bridge
    place(createTsingMaTower(THREE, textures), sTowerW, 0, 0, 0);
    place(createTsingMaTower(THREE, textures), sTowerE, 0, 0, 0);

    // Spline-fitted twin parabolic catenary suspension cables + back-stays + vertical suspender hanger rods
    const cableYAt = (s) => {
      const saddleY = 113.5;
      const anchorY = 2.0;
      const sagMinY = 12.0;
      if (s <= sTowerW) {
        const t = Math.max(0, Math.min(1, (s - sAnchorW) / (sTowerW - sAnchorW)));
        return anchorY + (saddleY - anchorY) * t - 6.0 * t * (1 - t);
      }
      if (s >= sTowerE) {
        const t = Math.max(0, Math.min(1, (s - sTowerE) / (sAnchorE - sTowerE)));
        return saddleY + (anchorY - saddleY) * t - 6.0 * t * (1 - t);
      }
      const u = (s - sTowerW) / (sTowerE - sTowerW);
      const v = 2 * u - 1;
      return sagMinY + (saddleY - sagMinY) * v * v;
    };
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.48, roughness: 0.38 });
    const hangerMat = new THREE.MeshStandardMaterial({ color: 0xcbd4de, metalness: 0.52, roughness: 0.36 });
    const hangerTransforms = [];
    for (const side of [-1, 1]) {
      const pts = [];
      for (let s = sAnchorW; s <= sAnchorE + 1; s += 16) {
        const sc = Math.min(sAnchorE, s);
        const nd = sampleLocal(sc);
        if (!nd) continue;
        const yaw = nd.yaw || 0;
        const rx = Math.cos(yaw);
        const rz = Math.sin(yaw);
        const cyOff = cableYAt(sc);
        pts.push(new THREE.Vector3(nd.x + rx * side * 16.5, nd.y + cyOff, nd.z + rz * side * 16.5));
      }
      if (pts.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, Math.max(36, pts.length * 2), 0.72, 6, false);
        group.add(new THREE.Mesh(tubeGeo, cableMat));
      }
      // Collect vertical hanger rod transforms at 24m spacing
      for (let s = sAnchorW + 24; s < sAnchorE - 12; s += 24) {
        if (Math.abs(s - sTowerW) < 16 || Math.abs(s - sTowerE) < 16) continue;
        const nd = sampleLocal(s);
        if (!nd) continue;
        const yaw = nd.yaw || 0;
        const rx = Math.cos(yaw);
        const rz = Math.sin(yaw);
        const cyOff = cableYAt(s);
        const hLen = Math.max(1.0, cyOff - 0.8);
        hangerTransforms.push({ x: nd.x + rx * side * 16.5, y: nd.y + 0.8 + hLen * 0.5, z: nd.z + rz * side * 16.5, hLen });
      }
    }
    if (hangerTransforms.length > 0) {
      const rodGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.0, 5);
      const rods = new THREE.InstancedMesh(rodGeo, hangerMat, hangerTransforms.length);
      const dm = new THREE.Object3D();
      hangerTransforms.forEach((ht, idx) => {
        dm.position.set(ht.x, ht.y, ht.z);
        dm.scale.set(1, ht.hLen, 1);
        dm.updateMatrix();
        rods.setMatrixAt(idx, dm.matrix);
      });
      rods.instanceMatrix.needsUpdate = true;
      group.add(rods);
    }

    // Approach gantry toward Cheung Tsing Tunnel + Modern West Portal + Tunnel Interior Feature
    place(createHkHighwayGantry(THREE, textures, '長青隧道 · 三號幹線', 'CHEUNG TSING TUNNEL · R3', '3', true), stageLen * 0.76, 0, 0, 0);
    place(createHkModernPortal(THREE, textures, '長青隧道', 'CHEUNG TSING TUNNEL', '3', 30), stageLen * 0.88, 0, 0, 0);
    placeTunnel(createHkTunnelFeature(THREE, textures, {
      zh: '長青隧道 · 往九龍',
      en: 'CHEUNG TSING TUNNEL · 80 km/h',
      accentHex: 0xffaa28,
      bgHex: '#0b2b1d',
      textHex: '#68ff9e',
      hasArch: true,
      crownY: 9.2,
    }), stageLen * 0.94);
  } else if (biomeId === 'hk_route3') {
    // HK WEST STG 3: Route 3 — Cheung Tsing Tunnel -> Cheung Tsing Bridge & Stonecutters -> Kwai Chung Port -> Nam Cheong (V Walk) -> Olympic (Olympian City 1 & 2)!
    placeTunnel(createHkTunnelFeature(THREE, textures, {
      zh: '長青隧道 · 東行 80',
      en: 'CHEUNG TSING TUNNEL · EASTBOUND',
      accentHex: 0x38d9ff,
      bgHex: '#0b2b1d',
      textHex: '#68ff9e',
      hasArch: true,
      crownY: 9.2,
    }), stageLen * 0.08);
    placeTunnel(createHkTunnelFeature(THREE, textures, {
      zh: '前方出口 · 葵涌貨櫃碼頭',
      en: 'TUNNEL EXIT · KWAI CHUNG PORT',
      accentHex: 0xffaa28,
      bgHex: '#102b38',
      textHex: '#7ef2ff',
      hasArch: false,
      crownY: 9.2,
    }), stageLen * 0.17);
    place(createHkModernPortal(THREE, textures, '長青隧道出口', 'CHEUNG TSING BRIDGE', '3', 30), stageLen * 0.24, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '青葵公路 · 葵涌貨櫃碼頭', 'TSING KWAI HWY · KWAI CHUNG', '3', true, '昂船洲大橋 STONECUTTERS'), stageLen * 0.30, 0, 0, 0);
    // Distant monumental single-pylon cable-stayed Stonecutters Bridge over Rambler Channel / harbour (left water!)
    place(createStonecuttersBridge(THREE, textures), stageLen * 0.44, -150, 0, Math.PI * 0.42, true);
    // Container freighters sailing cleanly in open harbour water — far clear of Cheung Tsing Bridge curve & concrete quay!
    const shipLeft = createCargoFreighter(THREE, textures);
    shipLeft.scale.setScalar(0.72);
    place(shipLeft, stageLen * 0.38, -138, -1.5, 0.0, true);
    const shipRight = createCargoFreighter(THREE, textures);
    shipRight.scale.setScalar(0.78);
    place(shipRight, stageLen * 0.68, 178, -1.5, 0.0, true);
    // Hero Kwai Chung Container Terminal clusters along right quay anchored at ground level (clear of Pic-5 bridge & V Walk!)
    const r3Base = sampleLocal(0);
    for (const [idx, frac] of [0.53, 0.62].entries()) {
      const nd = sampleLocal(stageLen * frac);
      const gOff = (r3Base && nd) ? Math.min(-0.4, r3Base.y - nd.y - 0.3) : -0.4;
      place(createContainerYardCluster(THREE, textures, idx), stageLen * frac, 48, gOff, 0);
    }
    // Real-world Route 3 West Kowloon Hwy southbound landmark sequence (matching uploaded Street View photos!):
    // 1st (0.705) -> Pic-5 Nam Cheong bowstring-arch walking bridge spanning highway BEFORE V Walk!
    // 2nd (0.785) -> Pic-2 V Walk & Cullinan West (匯璽) on RIGHT side (+50)!
    // 3rd (0.895) -> Pic-3 Olympian City (奧海城) & Bank of China Centre on LEFT side (-46) + cable-stayed pedestrian footbridge!
    place(createNamCheongArchFootbridge(THREE, textures), stageLen * 0.705, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '南昌 · V WALK · 奧海城', 'NAM CHEONG · OLYMPIAN CITY', '3', true), stageLen * 0.74, 0, 0, 0);
    const vwNode = sampleLocal(stageLen * 0.785);
    const vwGroundOff = (r3Base && vwNode) ? Math.min(-0.4, r3Base.y - vwNode.y - 0.3) : -0.4;
    place(createVWalkCullinanWest(THREE, textures), stageLen * 0.785, 50, vwGroundOff, 0);
    place(createOlympianCity(THREE, textures), stageLen * 0.895, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '西區海底隧道 · 港島', 'WESTERN HARBOUR CROSSING', '3', true), stageLen * 0.955, 0, 0, 0);
  } else if (biomeId === 'hk_whc') {
    // HK WEST STG 4: Western Harbour Crossing — Monumental ICC on LEFT (photo-4.png!) right before Toll Plaza & Tunnel Portal!
    place(createHkIccTower(THREE, textures), stageLen * 0.078, -42, -0.4, 0);
    place(createWhcTollPlaza(THREE, textures, 32), stageLen * 0.112, 0, 0, 0);
    place(createWhcPortal(THREE, textures, 'WEST KOWLOON', 30), stageLen * 0.16, 0, 0, 0);
    const whcFeatures = [
      { frac: 0.21, zh: '西區海底隧道 · 80 km/h', en: 'WESTERN HARBOUR CROSSING · 3 LANES', accentHex: 0x22d3ee, bgHex: '#0b2b1d', textHex: '#68ff9e', hasArch: true },
      { frac: 0.30, zh: '進入維港海底段 · 保持行車線', en: 'ENTERING IMMERSED TUBE · STAY IN LANE', accentHex: 0xffaa28, bgHex: '#0f2438', textHex: '#7ef2ff', hasArch: false },
      { frac: 0.39, zh: '維多利亞港海底 · -45m', en: 'UNDER VICTORIA HARBOUR · DEEPEST', accentHex: 0x22e0ff, bgHex: '#0b283c', textHex: '#84f4ff', hasArch: true },
      { frac: 0.49, zh: '港島西區出口 · 1000m', en: 'HONG KONG ISLAND EXIT · 1000m', accentHex: 0x32f096, bgHex: '#0b2b1d', textHex: '#68ff9e', hasArch: true },
      { frac: 0.59, zh: '往 上環 · 中環 · 灣仔', en: 'SHEUNG WAN · CENTRAL · WAN CHAI', accentHex: 0x22d3ee, bgHex: '#10283c', textHex: '#ffffff', hasArch: false },
      { frac: 0.68, zh: '上斜段 · 留意車速 80', en: 'UPGRADE TO HK ISLAND · 80 km/h', accentHex: 0x32f096, bgHex: '#0b2b1d', textHex: '#68ff9e', hasArch: true },
      { frac: 0.77, zh: '前方出口 · 留意陽光 300m', en: 'SAI YING PUN EXIT AHEAD · 300m', accentHex: 0xffb830, bgHex: '#331c08', textHex: '#ffd866', hasArch: true },
    ];
    for (const f of whcFeatures) {
      placeTunnel(createHkTunnelFeature(THREE, textures, { ...f, crownY: 9.2 }), stageLen * f.frac);
    }
    place(createWhcPortal(THREE, textures, 'SAI YING PUN', 30), stageLen * 0.84, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '上環 · 干諾道西', 'SHEUNG WAN · CONNAUGHT RD', '4', true), stageLen * 0.93, 0, 0, 0);
  } else if (biomeId === 'hk_sheungwan') {
    // HK WEST STG 5: Sheung Wan & Central — Shun Tak Centre (Left), Western Market, Blake Garden, Central Skyscrapers, Neon, Festive Garlands & Ding Ding Trams!
    place(createHkHighwayGantry(THREE, textures, '上環 · 干諾道中', 'SHEUNG WAN · CONNAUGHT RD', '4', false, '信德中心 · 西港城 · 卜公花園'), stageLen * 0.055, 0, 0, 0);
    // Shun Tak Centre twin crimson/white towers + Macau Ferry Terminal + rooftop helipad on left harbourfront
    place(createShunTakCentre(THREE, textures), stageLen * 0.145, -42, -0.4, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.185, 0, 0, 0);
    place(createHkGreenFootbridge(THREE, textures, 30), stageLen * 0.255, 0, 0, 0);
    // Western Market (1906 red-brick & white granite Edwardian landmark) on right
    place(createWesternMarket(THREE, textures), stageLen * 0.30, 32, -0.4, 0);
    // Iconic Cantonese Neon Street Arch & Central/Sheung Wan hero glass skyscraper
    place(createHkNeonStreetArch(THREE, textures, 1), stageLen * 0.40, 0, 0, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.46, 0, 0, 0);
    // Blake Garden (terraced stone-wall banyan garden 石牆樹 + red-brick emerald-roof pavilion) on right
    place(createBlakeGarden(THREE, textures), stageLen * 0.51, 28, -0.4, 0);
    // Central commercial glass tower (The Center / Exchange Square style) & neon arch approaching Rumsey St
    place(createOneIslandEast(THREE, textures), stageLen * 0.65, 36, -0.6, 0);
    place(createHkFestiveGarland(THREE, textures, 30), stageLen * 0.64, 0, 0, 0);
    place(createHkNeonStreetArch(THREE, textures, 4), stageLen * 0.72, 0, 0, 0);
    // Iconic Hong Kong "Ding Ding" Trams (#120 / #88 heritage green & red) running along Des Voeux Road side of Sheung Wan!
    const swTrams = [0x0d5236, 0xb81d24, 0x0d5236, 0x1c68a8];
    const swNums = ['120', '88', '120', '88'];
    [0.21, 0.38, 0.62, 0.86].forEach((frac, idx) => {
      place(createHkDingDingTram(THREE, textures, swTrams[idx % swTrams.length], swNums[idx % swNums.length]), stageLen * frac, 12.6, 0.04, 0);
    });
    // Panoramic Kowloon / West Kowloon skyline gleaming across left Victoria Harbour water
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.24, -162, 0, Math.PI, true);
    place(createVictoriaHarbourSkyline(THREE, textures), stageLen * 0.58, -166, 0, Math.PI + 0.06, true);
    place(createHkHighwayGantry(THREE, textures, '中環灣仔繞道 · 往東區', 'CENTRAL-WAN CHAI BYPASS', '4', true), stageLen * 0.82, 0, 0, 0);
  } else if (biomeId === 'hk_cwb_tunnel') {
    // HK WEST STG 6: Central–Wan Chai Bypass Tunnel — Rumsey St Entrance + Architectural VE/Cyan Bore Milestones + North Point "Urban Floating Oasis" Exit Portal!
    place(createHkHighwayGantry(THREE, textures, '中環灣仔繞道 · 林士街', 'CENTRAL-WAN CHAI BYPASS', '4', true, '往 北角 · 太古城'), stageLen * 0.055, 0, 0, 0);
    place(createCwbTunnelPortal(THREE, textures, 'entrance', 30), stageLen * 0.11, 0, 0, 0);
    const cwbFeatures = [
      { frac: 0.17, zh: '中環灣仔繞道 · 東行 80', en: 'CENTRAL-WAN CHAI BYPASS · EAST', accentHex: 0x32e8ff, bgHex: '#072a36', textHex: '#7ef4ff', hasArch: true },
      { frac: 0.26, zh: '中環海濱段 · 三線行車', en: 'CENTRAL WATERFRONT SECTION · 3 LANES', accentHex: 0x26d8a8, bgHex: '#0a2b20', textHex: '#70ffbe', hasArch: false },
      { frac: 0.35, zh: '出口 2A · 灣仔北 · 會展', en: 'EXIT 2A · WAN CHAI NORTH · HKCEC', accentHex: 0x38e4ff, bgHex: '#082c38', textHex: '#88f4ff', hasArch: true },
      { frac: 0.43, zh: '空氣淨化系統 · 銅鑼灣段', en: 'AIR PURIFICATION ZONE · CAUSEWAY BAY', accentHex: 0x2eeeff, bgHex: '#072a38', textHex: '#8cf6ff', hasArch: true },
      { frac: 0.52, zh: '銅鑼灣避風塘海底段', en: 'CAUSEWAY BAY TYPHOON SHELTER TUBE', accentHex: 0x32f096, bgHex: '#0a2b20', textHex: '#70ffbe', hasArch: false },
      { frac: 0.61, zh: '出口 2B · 銅鑼灣 · 天后', en: 'EXIT 2B · CAUSEWAY BAY · TIN HAU', accentHex: 0xffb830, bgHex: '#0d2638', textHex: '#ffe07a', hasArch: true },
      { frac: 0.70, zh: '往 北角 · 東區走廊 · 太古城', en: 'NORTH POINT · ISLAND EASTERN CORRIDOR', accentHex: 0x22e0ff, bgHex: '#0a2b1d', textHex: '#68ff9e', hasArch: false },
      { frac: 0.79, zh: '前方北角出口 · 300m', en: 'NORTH POINT EXIT · TAIKOO SHING 300m', accentHex: 0x48f0ff, bgHex: '#082c3a', textHex: '#92f8ff', hasArch: true },
    ];
    for (const f of cwbFeatures) {
      placeTunnel(createHkTunnelFeature(THREE, textures, { ...f, crownY: 8.9 }), stageLen * f.frac);
    }
    place(createCwbTunnelPortal(THREE, textures, 'exit', 30), stageLen * 0.85, 0, 0, 0);
    place(createHkHighwayGantry(THREE, textures, '太古城 · 東區走廊', 'TAIKOO SHING · ISLAND EAST', '4', true), stageLen * 0.93, 0, 0, 0);
  }
}

export function disposeObjectTree(THREE, obj) {
  obj.traverse((child) => {
    if (child.geometry && !child.geometry.userData?.shared) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m || m.userData?.shared) return;
        if (m.map && m.map.userData && m.map.userData.shared === false) {
          m.map.dispose();
        }
        if (m.emissiveMap && m.emissiveMap.userData && m.emissiveMap.userData.shared === false) {
          m.emissiveMap.dispose();
        }
        m.dispose();
      });
    }
  });
  void THREE;
}
