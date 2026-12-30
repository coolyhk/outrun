import * as THREE from 'three';
import { createTextureLibrary } from './textures.js?v=20261230a';
import { createPlayerCar, createHeroCar, createTrafficCar, createLandingJetliner } from './models.js?v=20261230a';
import {
  BIOMES,
  STAGE_LEN,
  CHECKPOINT_LOCAL_S,
  FINISH_LOCAL_S,
  FORK_WIDEN_START,
  FORK_SPLIT_START,
  FORK_COMMIT_S,
  RoadCourse,
  buildStageGroup,
  createStageBuildJob,
  disposeObjectTree,
} from './track3d.js?v=20261230a';
import {
  CarPhysics,
  TOP_SPEED,
  BOOST_SPEED,
  MS_TO_KMH,
  START_TIME,
  MAX_TIME_CAP,
  CHECKPOINT_TIME_BONUSES,
} from './physics.js?v=20261230a';
import { SoundEngine, RADIO_STATIONS } from './audio.js?v=20261230a';
import { PostFxPipeline } from './postfx.js?v=20261230a';

const STORAGE_BEST_KEY = 'sunset_drive_86_3d_best';
const STORAGE_STATION_KEY = 'sunset_drive_86_station';
const STORAGE_CRT_KEY = 'sunset_drive_86_crt';
const STORAGE_TRAFFIC_KEY = 'sunset_drive_86_traffic';
const STORAGE_QUALITY_KEY = 'sunset_drive_86_quality';
const STORAGE_RES_KEY = 'sunset_drive_86_res';
const STORAGE_POSTFX_KEY = 'sunset_drive_86_postfx';
const STORAGE_FPS_KEY = 'sunset_drive_86_fps';
const STORAGE_ROAD_TONE_KEY = 'sunset_drive_86_road_tone';
const STORAGE_ROAD_SHEEN_KEY = 'sunset_drive_86_road_sheen';
const STORAGE_LIGHTING_KEY = 'sunset_drive_86_lighting_pct';
const STORAGE_STEER_KEY = 'sunset_drive_86_steer';
const STORAGE_BGM_VOL_KEY = 'sunset_drive_86_bgm_vol';
const STORAGE_SFX_VOL_KEY = 'sunset_drive_86_sfx_vol';
const STORAGE_COURSE_KEY = 'sunset_drive_86_course';
const STORAGE_CAR_KEY = 'sunset_drive_86_car';
const STORAGE_MODE_KEY = 'sunset_drive_86_mode';
const STORAGE_DEV_KEY = 'sunset_drive_86_dev';

const QUALITY_PRESETS = {
  LOW:  { id: 'LOW',  maxDpr: 1.0, shadows: false, shadowSize: 512,  camFar: 560, fogMul: 1.25, particleRate: 0.45, trafficCap: 12, shadowSkip: 0 },
  MED:  { id: 'MED',  maxDpr: 1.5, shadows: true,  shadowSize: 512,  camFar: 800, fogMul: 1.05, particleRate: 0.78, trafficCap: 20, shadowSkip: 2 },
  HIGH: { id: 'HIGH', maxDpr: 2.0, shadows: true,  shadowSize: 1024, camFar: 960, fogMul: 1.00, particleRate: 1.00, trafficCap: 30, shadowSkip: 1 },
};

const RES_PRESETS = {
  ECO:    'ECO',
  AUTO:   'AUTO',
  NATIVE: 'NATIVE',
  MAX:    'MAX',
};

const ROAD_TONE_PRESETS = {
  DARK:   { id: 'DARK',   mul: 0.72 },
  STD:    { id: 'STD',    mul: 1.00 },
  BRIGHT: { id: 'BRIGHT', mul: 1.24 },
};

const ROAD_SHEEN_MODES = {
  DRY:  'DRY',
  AUTO: 'AUTO',
  WET:  'WET',
};

const DEV_STAGE_LISTS = {
  wangan: [
    { biomeId: 'tokyo_c1', stageIndex: 0, tag: 'STG 1', label: 'TOKYO C1 LOOP', hist: ['tokyo_c1'] },
    { biomeId: 'shibuya', stageIndex: 1, tag: 'STG 2L', label: 'SHIBUYA CROSSING', hist: ['tokyo_c1', 'shibuya'] },
    { biomeId: 'tokyo_tower', stageIndex: 1, tag: 'STG 2R', label: 'TOKYO TOWER', hist: ['tokyo_c1', 'tokyo_tower'] },
    { biomeId: 'airport', stageIndex: 2, tag: 'STG 3L', label: 'NARITA AIRPORT', hist: ['tokyo_c1', 'shibuya', 'airport'] },
    { biomeId: 'factory', stageIndex: 2, tag: 'STG 3R', label: 'YOKOHAMA FACTORY', hist: ['tokyo_c1', 'tokyo_tower', 'factory'] },
    { biomeId: 'harbor_tunnel', stageIndex: 3, tag: 'STG 4L', label: 'KASUMIGASEKI TUNNEL', hist: ['tokyo_c1', 'shibuya', 'airport', 'harbor_tunnel'] },
    { biomeId: 'daikoku', stageIndex: 3, tag: 'STG 4R', label: 'DAIKOKU PA', hist: ['tokyo_c1', 'tokyo_tower', 'factory', 'daikoku'] },
    { biomeId: 'tokyo_port', stageIndex: 4, tag: 'STG 5', label: 'TOKYO PORT', hist: ['tokyo_c1', 'shibuya', 'airport', 'daikoku', 'tokyo_port'] },
  ],
  coastal: [
    { biomeId: 'beach', stageIndex: 0, tag: 'STG 1', label: 'COCONUT BEACH', hist: ['beach'] },
    { biomeId: 'canyon', stageIndex: 1, tag: 'STG 2L', label: 'REDWOOD CANYON', hist: ['beach', 'canyon'] },
    { biomeId: 'riviera', stageIndex: 1, tag: 'STG 2R', label: 'PALM RIVIERA', hist: ['beach', 'riviera'] },
    { biomeId: 'alpine', stageIndex: 2, tag: 'STG 3L', label: 'ALPINE PASS', hist: ['beach', 'canyon', 'alpine'] },
    { biomeId: 'cliffside', stageIndex: 2, tag: 'STG 3C', label: 'GOLDEN CLIFFSIDE', hist: ['beach', 'riviera', 'cliffside'] },
    { biomeId: 'causeway', stageIndex: 2, tag: 'STG 3R', label: 'CORAL CAUSEWAY', hist: ['beach', 'riviera', 'causeway'] },
    { biomeId: 'desert', stageIndex: 3, tag: 'STG 4L', label: 'MIRAGE DESERT', hist: ['beach', 'riviera', 'cliffside', 'desert'] },
    { biomeId: 'viaduct', stageIndex: 3, tag: 'STG 4R', label: 'BAYFRONT VIADUCT', hist: ['beach', 'riviera', 'cliffside', 'viaduct'] },
    { biomeId: 'neon', stageIndex: 4, tag: 'STG 5', label: 'SUNSET STRIP', hist: ['beach', 'riviera', 'cliffside', 'viaduct', 'neon'] },
  ],
  hongkong: [
    { biomeId: 'hk_mongkok', stageIndex: 0, tag: 'STG 1', label: 'MONG KOK', hist: ['hk_mongkok'] },
    { biomeId: 'hk_tst', stageIndex: 1, tag: 'STG 2', label: 'TSIM SHA TSUI', hist: ['hk_mongkok', 'hk_tst'] },
    { biomeId: 'hk_cht', stageIndex: 2, tag: 'STG 3', label: 'CROSS-HARBOUR TUNNEL', hist: ['hk_mongkok', 'hk_tst', 'hk_cht'] },
    { biomeId: 'hk_cwb', stageIndex: 3, tag: 'STG 4', label: 'CAUSEWAY BAY', hist: ['hk_mongkok', 'hk_tst', 'hk_cht', 'hk_cwb'] },
    { biomeId: 'hk_iec', stageIndex: 4, tag: 'STG 5', label: 'ISLAND EASTERN CORRIDOR', hist: ['hk_mongkok', 'hk_tst', 'hk_cht', 'hk_cwb', 'hk_iec'] },
    { biomeId: 'hk_taikoo', stageIndex: 5, tag: 'STG 6', label: 'TAIKOO SHING', hist: ['hk_mongkok', 'hk_tst', 'hk_cht', 'hk_cwb', 'hk_iec', 'hk_taikoo'] },
  ],
  hongkong_west: [
    { biomeId: 'hk_lantau', stageIndex: 0, tag: 'STG 1', label: 'LANTAU ISLAND', hist: ['hk_lantau'] },
    { biomeId: 'hk_tsingyi', stageIndex: 1, tag: 'STG 2', label: 'TSING MA BRIDGE', hist: ['hk_lantau', 'hk_tsingyi'] },
    { biomeId: 'hk_route3', stageIndex: 2, tag: 'STG 3', label: 'ROUTE 3 · TSING KWAI', hist: ['hk_lantau', 'hk_tsingyi', 'hk_route3'] },
    { biomeId: 'hk_whc', stageIndex: 3, tag: 'STG 4', label: 'WESTERN HARBOUR CROSSING', hist: ['hk_lantau', 'hk_tsingyi', 'hk_route3', 'hk_whc'] },
    { biomeId: 'hk_sheungwan', stageIndex: 4, tag: 'STG 5', label: 'SHEUNG WAN', hist: ['hk_lantau', 'hk_tsingyi', 'hk_route3', 'hk_whc', 'hk_sheungwan'] },
    { biomeId: 'hk_cwb_tunnel', stageIndex: 5, tag: 'STG 6', label: 'WAN CHAI BYPASS TUNNEL', hist: ['hk_lantau', 'hk_tsingyi', 'hk_route3', 'hk_whc', 'hk_sheungwan', 'hk_cwb_tunnel'] },
    { biomeId: 'hk_taikoo', stageIndex: 6, tag: 'STG 7', label: 'TAIKOO SHING', hist: ['hk_lantau', 'hk_tsingyi', 'hk_route3', 'hk_whc', 'hk_sheungwan', 'hk_cwb_tunnel', 'hk_taikoo'] },
  ],
};

const PLAYER_CARS = {
  f40:       { id: 'f40',       label: 'F40',       spec: 'V8 TWIN-TURBO · SUPERCAR FLAGSHIP', stats: { spd: 95, acc: 94, grp: 88, drf: 92, stb: 83 } },
  blackbird: { id: 'blackbird', label: 'BLACKBIRD', spec: 'FLAT-6 TURBO · WANGAN TOP SPEED',   stats: { spd: 99, acc: 83, grp: 91, drf: 79, stb: 92 } },
  devilz:    { id: 'devilz',    label: 'DEVIL Z',   spec: 'L28 TWIN-TURBO · DRIFT MONSTER',    stats: { spd: 96, acc: 90, grp: 77, drf: 97, stb: 74 } },
  r34:       { id: 'r34',       label: 'GT-R R34',  spec: 'RB26 TWIN-TURBO · AWD PRECISION',   stats: { spd: 90, acc: 94, grp: 97, drf: 78, stb: 96 } },
  model3:    { id: 'model3',    label: 'MODEL 3',   spec: 'DUAL-MOTOR EV · INSTANT TORQUE',    stats: { spd: 84, acc: 99, grp: 90, drf: 83, stb: 95 } },
  modely:    { id: 'modely',    label: 'MODEL Y',   spec: 'AWD EV SUV · MAX STABILITY',        stats: { spd: 81, acc: 94, grp: 93, drf: 79, stb: 99 } },
  tofu:      { id: 'tofu',      label: 'TOFU',      spec: '4A-GE 16V · TOUGE DRIFT KING',      stats: { spd: 79, acc: 90, grp: 92, drf: 99, stb: 70 } },
  imp:       { id: 'imp',       label: 'THE IMP',   spec: 'EJ20 BOXER AWD · RALLY WEAPON',     stats: { spd: 92, acc: 96, grp: 98, drf: 92, stb: 90 } },
};

const COURSES = {
  coastal: {
    id: 'coastal',
    name: 'COASTAL GP',
    kicker: 'COASTAL GRAND PRIX · 1986',
    stageCount: 5,
    initialBiome: 'beach',
    tagline: 'Five branching coastal highways · Golden coast to neon night',
    clearTitle: 'SUNSET CLEAR!',
    bestScoreKey: STORAGE_BEST_KEY,
    bestTimeKey: 'sunset_drive_86_coastal_best_time',
  },
  wangan: {
    id: 'wangan',
    name: 'WANGAN DAY',
    kicker: 'TOKYO WANGAN DAY · 1986',
    stageCount: 5,
    initialBiome: 'tokyo_c1',
    tagline: 'Five Branching Daylight Tokyo Bayside & Yokohane Highways',
    clearTitle: 'WANGAN DAY CLEAR!',
    bestScoreKey: 'sunset_drive_86_wangan_best_5stg',
    bestTimeKey: 'sunset_drive_86_wangan_best_time_5stg',
  },
  wangan_night: {
    id: 'wangan_night',
    name: 'WANGAN NIGHT',
    kicker: 'TOKYO WANGAN MIDNIGHT · 1986',
    stageCount: 5,
    initialBiome: 'tokyo_c1',
    tagline: 'Five Branching Midnight-to-Dawn Tokyo Highways',
    clearTitle: 'WANGAN NIGHT CLEAR!',
    bestScoreKey: 'sunset_drive_86_wangan_night_best_5stg',
    bestTimeKey: 'sunset_drive_86_wangan_night_best_time_5stg',
  },
  hongkong: {
    id: 'hongkong',
    name: 'HK KOWLOON',
    kicker: 'HONG KONG EXPRESS · 1986',
    stageCount: 6,
    initialBiome: 'hk_mongkok',
    tagline: 'Mong Kok → TST → Cross-Harbour Tunnel → Causeway Bay → East Corridor → Taikoo Shing',
    clearTitle: 'HONG KONG CLEAR!',
    bestScoreKey: 'sunset_drive_86_hk_best_6stg',
    bestTimeKey: 'sunset_drive_86_hk_best_time_6stg',
  },
  hongkong_west: {
    id: 'hongkong_west',
    name: 'HK LANTAU',
    kicker: 'HONG KONG LANTAU EXPRESS · 1986',
    stageCount: 7,
    initialBiome: 'hk_lantau',
    tagline: 'Lantau → Tsing Ma → Route 3 → West Harbour → Sheung Wan → CWB Bypass → Taikoo',
    clearTitle: 'LANTAU EXPRESS CLEAR!',
    bestScoreKey: 'sunset_drive_86_hkw_best_7stg',
    bestTimeKey: 'sunset_drive_86_hkw_best_time_7stg',
  },
};
DEV_STAGE_LISTS.wangan_night = DEV_STAGE_LISTS.wangan;

const BASE_TRAFFIC_COUNT = 20;
const TRAFFIC_PRESETS = {
  LOW: { mult: 0.45, count: Math.round(BASE_TRAFFIC_COUNT * 0.45) },  // 9
  MID: { mult: 0.70, count: Math.round(BASE_TRAFFIC_COUNT * 0.70) },  // 14
  HIGH: { mult: 1.00, count: BASE_TRAFFIC_COUNT },                    // 20 (baseline)
  JAM: { mult: 1.50, count: Math.round(BASE_TRAFFIC_COUNT * 1.50) },  // 30
};
const MAX_TRAFFIC_POOL = TRAFFIC_PRESETS.JAM.count; // 30 (>= 1.5x HIGH cap)

const CAMERA_MODES = [
  { id: 'chase', label: 'CHASE', back: 6.2, height: 2.08, lookAhead: 24.0, baseFov: 54 },
  { id: 'close', label: 'CLOSE', back: 4.75, height: 2.16, lookAhead: 25.0, baseFov: 56 },
  { id: 'hood', label: 'HOOD', back: 0.34, height: 1.24, lookAhead: 34.0, baseFov: 64 },
];

// Per-car hood-cam eye offsets in bodyGroup local space (cleanly above cowl/windshield base, zero body clipping!)
const HOOD_CAM_BY_CAR = {
  f40:       { y: 1.06, z: -0.82, lookY: 0.84 },
  blackbird: { y: 1.08, z: -0.80, lookY: 0.86 },
  devilz:    { y: 1.10, z: -0.54, lookY: 0.88 },
  r34:       { y: 1.12, z: -0.82, lookY: 0.90 },
  model3:    { y: 1.12, z: -0.84, lookY: 0.90 },
  modely:    { y: 1.32, z: -0.86, lookY: 1.06 },
  tofu:      { y: 1.09, z: -0.78, lookY: 0.87 },
  imp:       { y: 1.14, z: -0.82, lookY: 0.92 },
};

const TRAFFIC_SPECS = [
  { variant: 'sport', color: 0xe63946, minSpd: 34, maxSpd: 45 },
  { variant: 'hiace200', color: 0xf2f4f7, minSpd: 26, maxSpd: 36 },
  { variant: 'mpv', color: 0xf0f3f7, minSpd: 26, maxSpd: 35 },
  { variant: 'sedan', color: 0x2b394a, minSpd: 28, maxSpd: 38 },
  { variant: 'lorry', color: 0x2674c4, minSpd: 21, maxSpd: 27 },
  { variant: 'coupe', color: 0xf5b800, minSpd: 32, maxSpd: 42 },
  { variant: 'hiace200', color: 0xc6cdd6, minSpd: 26, maxSpd: 35 },
  { variant: 'mpv', color: 0x1a1e26, minSpd: 26, maxSpd: 35 },
  { variant: 'sport', color: 0x2892f0, minSpd: 35, maxSpd: 46 },
  { variant: 'van', color: 0xd9483b, minSpd: 25, maxSpd: 33 },
  { variant: 'sedan', color: 0xcbd2dc, minSpd: 28, maxSpd: 37 },
  { variant: 'lorry', color: 0x2a9d8f, minSpd: 21, maxSpd: 27 },
  { variant: 'convertible', color: 0xff7b36, minSpd: 31, maxSpd: 41 },
  { variant: 'pickup', color: 0x3b8ea5, minSpd: 26, maxSpd: 34 },
];

// Authentic Hong Kong street & expressway fleet: HK Red Taxis, KMB/Citybus double-deckers, Green/Red Minibuses, HK Fire Engine, Yellow Flatbed Lorry, HiAce 200 貨Van & Alphard MPVs!
const HK_TRAFFIC_SPECS = [
  { variant: 'hk_taxi', color: 0xcc1622, minSpd: 30, maxSpd: 40 },     // Urban HK Red Taxi (Crown Comfort + silver roof)
  { variant: 'hk_bus', color: 0xdc241f, minSpd: 19, maxSpd: 25 },      // Modern KMB Red Heartbeat (42A)
  { variant: 'hk_minibus', color: 0x117a48, minSpd: 27, maxSpd: 37 },  // HK 19-Seater Green Public Light Bus (綠Van)
  { variant: 'hiace200', color: 0xf2f4f7, minSpd: 26, maxSpd: 36 },    // Pearl White HiAce 200 貨Van
  { variant: 'hk_taxi', color: 0xcc1622, minSpd: 30, maxSpd: 40 },     // Urban HK Red Taxi
  { variant: 'hk_bus', color: 0xf4d818, minSpd: 19, maxSpd: 25 },      // Citybus Yellow & Blue (796X)
  { variant: 'hk_flatbed', color: 0xebb414, minSpd: 21, maxSpd: 28 },  // HK Yellow Flatbed Construction Lorry
  { variant: 'mpv', color: 0xf0f3f7, minSpd: 28, maxSpd: 37 },         // Pearl White Alphard 7-seater
  { variant: 'hk_minibus', color: 0xc61c26, minSpd: 28, maxSpd: 39 },  // HK Red Minibus (紅Van — brisk Mong Kok flyer!)
  { variant: 'hk_fire', color: 0xd81820, minSpd: 24, maxSpd: 32 },     // HK Fire Services Rescue Engine (消防車)
  { variant: 'sport', color: 0x2892f0, minSpd: 35, maxSpd: 46 },
  { variant: 'hk_taxi', color: 0xcc1622, minSpd: 30, maxSpd: 40 },     // Urban HK Red Taxi
  { variant: 'hiace200', color: 0xc6cdd6, minSpd: 26, maxSpd: 35 },    // Commercial Silver HiAce 200
  { variant: 'hk_bus', color: 0xc81c1e, minSpd: 18, maxSpd: 24 },      // Classic KMB Retro Cream/Red (77)
  { variant: 'mpv', color: 0x1a1e26, minSpd: 28, maxSpd: 37 },         // Obsidian Black Alphard
  { variant: 'lorry', color: 0xf0f3f7, minSpd: 21, maxSpd: 27 },       // White HK Refrigerated Box Truck
];

const MAP_NODE_POS = {
  beach: { x: 14, y: 34 },
  canyon: { x: 52, y: 18 },
  riviera: { x: 52, y: 50 },
  alpine: { x: 90, y: 10 },
  cliffside: { x: 90, y: 34 },
  causeway: { x: 90, y: 58 },
  desert: { x: 128, y: 18 },
  viaduct: { x: 128, y: 50 },
  neon: { x: 166, y: 34 },
  tokyo_c1: { x: 14, y: 34 },
  shibuya: { x: 52, y: 18 },
  tokyo_tower: { x: 52, y: 50 },
  airport: { x: 90, y: 18 },
  factory: { x: 90, y: 50 },
  harbor_tunnel: { x: 128, y: 18 },
  daikoku: { x: 128, y: 50 },
  tokyo_port: { x: 166, y: 34 },
  hk_mongkok: { x: 14, y: 34 },
  hk_tst: { x: 44, y: 34 },
  hk_cht: { x: 74, y: 34 },
  hk_cwb: { x: 104, y: 34 },
  hk_iec: { x: 135, y: 34 },
  hk_taikoo: { x: 166, y: 34 },
};

const ROUTE_EDGE_IDS = [
  ['beach', 'canyon', 'edge-beach-canyon'],
  ['beach', 'riviera', 'edge-beach-riviera'],
  ['canyon', 'alpine', 'edge-canyon-alpine'],
  ['canyon', 'cliffside', 'edge-canyon-cliffside'],
  ['riviera', 'cliffside', 'edge-riviera-cliffside'],
  ['riviera', 'causeway', 'edge-riviera-causeway'],
  ['alpine', 'desert', 'edge-alpine-desert'],
  ['alpine', 'viaduct', 'edge-alpine-viaduct'],
  ['cliffside', 'desert', 'edge-cliffside-desert'],
  ['cliffside', 'viaduct', 'edge-cliffside-viaduct'],
  ['causeway', 'desert', 'edge-causeway-desert'],
  ['causeway', 'viaduct', 'edge-causeway-viaduct'],
  ['desert', 'neon', 'edge-desert-neon'],
  ['viaduct', 'neon', 'edge-viaduct-neon'],
  ['tokyo_c1', 'shibuya', 'edge-tokyo_c1-shibuya'],
  ['tokyo_c1', 'tokyo_tower', 'edge-tokyo_c1-tokyo_tower'],
  ['shibuya', 'airport', 'edge-shibuya-airport'],
  ['shibuya', 'factory', 'edge-shibuya-factory'],
  ['tokyo_tower', 'airport', 'edge-tokyo_tower-airport'],
  ['tokyo_tower', 'factory', 'edge-tokyo_tower-factory'],
  ['airport', 'harbor_tunnel', 'edge-airport-harbor_tunnel'],
  ['airport', 'daikoku', 'edge-airport-daikoku'],
  ['factory', 'harbor_tunnel', 'edge-factory-harbor_tunnel'],
  ['factory', 'daikoku', 'edge-factory-daikoku'],
  ['harbor_tunnel', 'tokyo_port', 'edge-harbor_tunnel-tokyo_port'],
  ['daikoku', 'tokyo_port', 'edge-daikoku-tokyo_port'],
  ['hk_mongkok', 'hk_tst', 'edge-hk_mongkok-hk_tst'],
  ['hk_tst', 'hk_cht', 'edge-hk_tst-hk_cht'],
  ['hk_cht', 'hk_cwb', 'edge-hk_cht-hk_cwb'],
  ['hk_cwb', 'hk_iec', 'edge-hk_cwb-hk_iec'],
  ['hk_iec', 'hk_taikoo', 'edge-hk_iec-hk_taikoo'],
];

const MAP_NODE_POS_HKW = {
  hk_lantau: { x: 14, y: 34 },
  hk_tsingyi: { x: 39, y: 34 },
  hk_route3: { x: 64, y: 34 },
  hk_whc: { x: 90, y: 34 },
  hk_sheungwan: { x: 116, y: 34 },
  hk_cwb_tunnel: { x: 141, y: 34 },
  hk_taikoo: { x: 166, y: 34 },
};

const ROUTE_EDGE_IDS_HKW = [
  ['hk_lantau', 'hk_tsingyi', 'edge-hkw-hk_lantau-hk_tsingyi'],
  ['hk_tsingyi', 'hk_route3', 'edge-hkw-hk_tsingyi-hk_route3'],
  ['hk_route3', 'hk_whc', 'edge-hkw-hk_route3-hk_whc'],
  ['hk_whc', 'hk_sheungwan', 'edge-hkw-hk_whc-hk_sheungwan'],
  ['hk_sheungwan', 'hk_cwb_tunnel', 'edge-hkw-hk_sheungwan-hk_cwb_tunnel'],
  ['hk_cwb_tunnel', 'hk_taikoo', 'edge-hkw-hk_cwb_tunnel-hk_taikoo'],
];

function isInTunnelBore(biomeId, frac) {
  if (biomeId === 'harbor_tunnel') return true;
  if (biomeId === 'hk_cht') return frac >= 0.145 && frac <= 0.86;
  if (biomeId === 'hk_tsingyi') return frac >= 0.88;
  if (biomeId === 'hk_route3') return frac <= 0.24;
  if (biomeId === 'hk_whc') return frac >= 0.16 && frac <= 0.84;
  if (biomeId === 'hk_cwb_tunnel') return frac >= 0.11 && frac <= 0.85;
  return false;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmtScore = (n) => String(Math.floor(Math.max(0, n))).padStart(6, '0');
const fmtTime = (sec) => {
  const s = Math.max(0, sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};
const fmtSplit = (sec) => {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const mins = Math.floor(totalMs / 60000);
  const remSec = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${mins}'${String(remSec).padStart(2, '0')}"${String(ms).padStart(3, '0')}`;
};

// Vibrant 1986 Sega OutRun multi-stop palettes: full road-trip sun arc from golden afternoon (Stage 1) to midnight-neon (Stage 5)
const STAGE_VISUALS = {
  beach: {
    top: 0x0a54b5,
    upperMid: 0x22a8f0,
    lowerMid: 0xffb870,
    horizon: 0xffe6b4,
    sunColor: 0xfff4b5,
    sunBottom: 0xff6b38,
    sunAzim: 0.30,
    sunElev: 0.24,
    sunLightColor: 0xffdfa4,
    sunIntensity: 2.35,
    hemiSky: 0x7ad0ff,
    hemiGround: 0x628044,
    hemiIntensity: 0.92,
    ambient: 0.28,
    fogColor: 0xf4cfa8,
    fogDensity: 0.00210,
    exposure: 1.06,
    silNear: 0x1b4e70,
    silFar: 0x3b7699,
    cityMix: 0.0,
    stars: 0.0,
    waterDeep: 0x05689a,
    waterShallow: 0x17bed9,
    shoreFoam: 1.0,
  },
  canyon: {
    top: 0x1b336b,
    upperMid: 0xb64b42,
    lowerMid: 0xf5843c,
    horizon: 0xffcb78,
    sunColor: 0xffe89c,
    sunBottom: 0xff4c24,
    sunAzim: -0.22,
    sunElev: 0.16,
    sunLightColor: 0xffb870,
    sunIntensity: 2.30,
    hemiSky: 0xffb67a,
    hemiGround: 0x803f20,
    hemiIntensity: 0.88,
    ambient: 0.26,
    fogColor: 0xeba86c,
    fogDensity: 0.00240,
    exposure: 1.04,
    silNear: 0x5c2b22,
    silFar: 0x8a4834,
    cityMix: 0.0,
    stars: 0.08,
    waterDeep: 0x125478,
    waterShallow: 0x2692b0,
    shoreFoam: 0.0,
  },
  riviera: {
    top: 0x1d377d,
    upperMid: 0x8e59a8,
    lowerMid: 0xff8078,
    horizon: 0xffd1a8,
    sunColor: 0xffeeb0,
    sunBottom: 0xff4d6d,
    sunAzim: 0.34,
    sunElev: 0.17,
    sunLightColor: 0xffc694,
    sunIntensity: 2.20,
    hemiSky: 0xffb2aa,
    hemiGround: 0x4b5c48,
    hemiIntensity: 0.90,
    ambient: 0.28,
    fogColor: 0xf4b29c,
    fogDensity: 0.00220,
    exposure: 1.06,
    silNear: 0x3b2c5c,
    silFar: 0x6b477a,
    cityMix: 0.18,
    stars: 0.18,
    waterDeep: 0x124c85,
    waterShallow: 0x29a6c8,
    shoreFoam: 1.0,
  },
  cliffside: {
    top: 0x161c52,
    upperMid: 0x9e283b,
    lowerMid: 0xf25c2a,
    horizon: 0xffa654,
    sunColor: 0xffe28f,
    sunBottom: 0xe82424,
    sunAzim: 0.22,
    sunElev: 0.085,
    sunLightColor: 0xff9b5e,
    sunIntensity: 2.25,
    hemiSky: 0xff8c62,
    hemiGround: 0x5c2a22,
    hemiIntensity: 0.88,
    ambient: 0.26,
    fogColor: 0xe0784e,
    fogDensity: 0.00235,
    exposure: 1.05,
    silNear: 0x381924,
    silFar: 0x6b2c32,
    cityMix: 0.0,
    stars: 0.28,
    waterDeep: 0x24163c,
    waterShallow: 0xa63c32,
    shoreFoam: 0.72,
  },
  desert: {
    top: 0x110e38,
    upperMid: 0x542073,
    lowerMid: 0xb8367a,
    horizon: 0xf27b72,
    sunColor: 0xffcb84,
    sunBottom: 0xe6296b,
    sunAzim: -0.16,
    sunElev: 0.025,
    sunLightColor: 0xff9d88,
    sunIntensity: 1.75,
    hemiSky: 0xc2629e,
    hemiGround: 0x4a292b,
    hemiIntensity: 0.86,
    ambient: 0.28,
    fogColor: 0x9c4870,
    fogDensity: 0.00245,
    exposure: 1.07,
    silNear: 0x2a1438,
    silFar: 0x542454,
    cityMix: 0.0,
    stars: 0.68,
    waterDeep: 0x18153d,
    waterShallow: 0x4c285e,
    shoreFoam: 0.0,
  },
  viaduct: {
    top: 0x081336,
    upperMid: 0x1d346b,
    lowerMid: 0x6b3a78,
    horizon: 0xe07a68,
    sunColor: 0xffc87e,
    sunBottom: 0xd9385a,
    sunAzim: 0.18,
    sunElev: 0.020,
    sunLightColor: 0xffaa84,
    sunIntensity: 1.65,
    hemiSky: 0x7692d4,
    hemiGround: 0x1c2540,
    hemiIntensity: 0.88,
    ambient: 0.29,
    fogColor: 0x4c446e,
    fogDensity: 0.00230,
    exposure: 1.08,
    silNear: 0x121833,
    silFar: 0x263259,
    cityMix: 0.78,
    stars: 0.72,
    waterDeep: 0x071329,
    waterShallow: 0x122b52,
    shoreFoam: 0.0,
  },
  alpine: {
    top: 0x162452,
    upperMid: 0x6c426e,
    lowerMid: 0xd97d54,
    horizon: 0xfac282,
    sunColor: 0xffe8a6,
    sunBottom: 0xf05838,
    sunAzim: -0.14,
    sunElev: 0.095,
    sunLightColor: 0xffc686,
    sunIntensity: 2.15,
    hemiSky: 0xffc494,
    hemiGround: 0x3b4844,
    hemiIntensity: 0.88,
    ambient: 0.27,
    fogColor: 0xdca47a,
    fogDensity: 0.00230,
    exposure: 1.06,
    silNear: 0x263248,
    silFar: 0x4c5870,
    cityMix: 0.0,
    stars: 0.26,
    waterDeep: 0x113660,
    waterShallow: 0x2a769a,
    shoreFoam: 0.0,
  },
  causeway: {
    top: 0x1a2a64,
    upperMid: 0xc24c6c,
    lowerMid: 0xf57e6e,
    horizon: 0xffc292,
    sunColor: 0xffeaa6,
    sunBottom: 0xf24658,
    sunAzim: 0.28,
    sunElev: 0.088,
    sunLightColor: 0xffb88c,
    sunIntensity: 2.25,
    hemiSky: 0xffb49a,
    hemiGround: 0x346a76,
    hemiIntensity: 0.92,
    ambient: 0.28,
    fogColor: 0xf49e86,
    fogDensity: 0.00215,
    exposure: 1.07,
    silNear: 0x3c264e,
    silFar: 0x764266,
    cityMix: 0.08,
    stars: 0.22,
    waterDeep: 0x165e7a,
    waterShallow: 0x3ec8c6,
    shoreFoam: 0.92,
    dualShore: 1.0,
  },
  neon: {
    top: 0x050718,
    upperMid: 0x1e0e3d,
    lowerMid: 0x6b1a56,
    horizon: 0xb8385c,
    sunColor: 0xffb25c,
    sunBottom: 0xd91c64,
    sunAzim: -0.04,
    sunElev: -0.055,
    sunLightColor: 0xd97cff,
    sunIntensity: 1.35,
    hemiSky: 0x8654bd,
    hemiGround: 0x1c1c36,
    hemiIntensity: 0.90,
    ambient: 0.34,
    fogColor: 0x2c153c,
    fogDensity: 0.00255,
    exposure: 1.10,
    silNear: 0x0c0a20,
    silFar: 0x1d1238,
    cityMix: 1.0,
    stars: 1.0,
    waterDeep: 0x0a0d29,
    waterShallow: 0x251a4a,
    shoreFoam: 0.0,
  },
  tokyo_c1: {
    top: 0x4aa4d8,
    upperMid: 0x94c8e6,
    lowerMid: 0x92a8ba,
    horizon: 0xdbe4ec,
    sunColor: 0xfff8e8,
    sunBottom: 0xdde8f2,
    sunAzim: 0.24,
    sunElev: 0.34,
    sunLightColor: 0xfff6ea,
    sunIntensity: 2.25,
    hemiSky: 0xd8ecfc,
    hemiGround: 0x4d5664,
    hemiIntensity: 1.08,
    ambient: 0.48,
    fogColor: 0xc6d3de,
    fogDensity: 0.00132,
    exposure: 1.08,
    silNear: 0x5c6d7e,
    silFar: 0x8ea0b0,
    cityMix: 1.0,
    stars: 0.0,
    waterDeep: 0x265272,
    waterShallow: 0x5a8ca6,
    shoreFoam: 0.25,
  },
  shibuya: {
    top: 0x2c6eb8,
    upperMid: 0x629cd8,
    lowerMid: 0x8ea8c8,
    horizon: 0xd2dce8,
    sunColor: 0xfff0d4,
    sunBottom: 0xd8c8dc,
    sunAzim: 0.18,
    sunElev: 0.20,
    sunLightColor: 0xf4f0ff,
    sunIntensity: 1.85,
    hemiSky: 0xbcd4f5,
    hemiGround: 0x444c5e,
    hemiIntensity: 1.02,
    ambient: 0.46,
    fogColor: 0xb0c2d8,
    fogDensity: 0.00138,
    exposure: 1.08,
    silNear: 0x465a78,
    silFar: 0x768ca8,
    cityMix: 1.0,
    stars: 0.0,
    waterDeep: 0x224a72,
    waterShallow: 0x4c7ca2,
    shoreFoam: 0.0,
  },
  tokyo_tower: {
    top: 0x4298d0,
    upperMid: 0x8cc2e2,
    lowerMid: 0x9aaec0,
    horizon: 0xdfe6ec,
    sunColor: 0xfff2d6,
    sunBottom: 0xe6d4c4,
    sunAzim: 0.16,
    sunElev: 0.28,
    sunLightColor: 0xfff2e0,
    sunIntensity: 2.20,
    hemiSky: 0xd4eaf8,
    hemiGround: 0x4c5460,
    hemiIntensity: 1.06,
    ambient: 0.46,
    fogColor: 0xc8d4de,
    fogDensity: 0.00134,
    exposure: 1.08,
    silNear: 0x58687a,
    silFar: 0x8a9cae,
    cityMix: 1.0,
    stars: 0.0,
    waterDeep: 0x245276,
    waterShallow: 0x548aa6,
    shoreFoam: 0.0,
  },
  airport: {
    top: 0x48a0d6,
    upperMid: 0x92c8e6,
    lowerMid: 0x8ea4b8,
    horizon: 0xd8e4ee,
    sunColor: 0xfff8e6,
    sunBottom: 0xd4e2ee,
    sunAzim: 0.22,
    sunElev: 0.30,
    sunLightColor: 0xf8f6f0,
    sunIntensity: 2.18,
    hemiSky: 0xd4eafc,
    hemiGround: 0x4c5868,
    hemiIntensity: 1.06,
    ambient: 0.46,
    fogColor: 0xc2d2e0,
    fogDensity: 0.00130,
    exposure: 1.08,
    silNear: 0x54687c,
    silFar: 0x8498ac,
    cityMix: 0.55,
    stars: 0.0,
    waterDeep: 0x22547a,
    waterShallow: 0x528ea8,
    shoreFoam: 0.40,
  },
  factory: {
    top: 0x4e9ec8,
    upperMid: 0x8eb8d0,
    lowerMid: 0x7c8e9c,
    horizon: 0xcfd9e0,
    sunColor: 0xfff5e0,
    sunBottom: 0xcad6df,
    sunAzim: 0.20,
    sunElev: 0.26,
    sunLightColor: 0xf5f2ea,
    sunIntensity: 2.15,
    hemiSky: 0xcce2f0,
    hemiGround: 0x4a525c,
    hemiIntensity: 1.04,
    ambient: 0.46,
    fogColor: 0xbcc8d2,
    fogDensity: 0.00136,
    exposure: 1.08,
    silNear: 0x52606e,
    silFar: 0x7e8f9e,
    cityMix: 0.85,
    stars: 0.0,
    waterDeep: 0x224c68,
    waterShallow: 0x4e8296,
    shoreFoam: 0.35,
  },
  daikoku: {
    top: 0x2b6cb4,
    upperMid: 0x80a6cc,
    lowerMid: 0xdc9a74,
    horizon: 0xf8cfa0,
    sunColor: 0xfff2be,
    sunBottom: 0xff8a4c,
    sunAzim: 0.12,
    sunElev: 0.14,
    sunLightColor: 0xffd8a4,
    sunIntensity: 2.25,
    hemiSky: 0xf4d4b0,
    hemiGround: 0x464e5c,
    hemiIntensity: 1.02,
    ambient: 0.42,
    fogColor: 0xdca888,
    fogDensity: 0.00148,
    exposure: 1.09,
    silNear: 0x4c4c64,
    silFar: 0x8a7888,
    cityMix: 0.65,
    stars: 0.0,
    waterDeep: 0x224e7a,
    waterShallow: 0x6c8ca4,
    shoreFoam: 0.45,
  },
  harbor_tunnel: {
    top: 0x05060a,
    upperMid: 0x0c0d14,
    lowerMid: 0x18161e,
    horizon: 0x221d24,
    sunColor: 0xffb85c,
    sunBottom: 0xd96832,
    sunAzim: 0.0,
    sunElev: -0.18,
    sunLightColor: 0xffc078,
    sunIntensity: 0.35,
    hemiSky: 0xffc688,
    hemiGround: 0x24262e,
    hemiIntensity: 0.52,
    ambient: 0.42,
    fogColor: 0x16141a,
    fogDensity: 0.00520,
    exposure: 1.12,
    silNear: 0x0a0b10,
    silFar: 0x14151c,
    cityMix: 0.0,
    stars: 0.0,
    waterDeep: 0x070912,
    waterShallow: 0x121520,
    shoreFoam: 0.0,
  },
  tokyo_port: {
    top: 0x46a0d6,
    upperMid: 0x90c6e4,
    lowerMid: 0x8ea4b8,
    horizon: 0xd8e4ee,
    sunColor: 0xfff6e2,
    sunBottom: 0xd8e4ee,
    sunAzim: 0.24,
    sunElev: 0.28,
    sunLightColor: 0xfff4e6,
    sunIntensity: 2.22,
    hemiSky: 0xd4eafc,
    hemiGround: 0x4c5666,
    hemiIntensity: 1.06,
    ambient: 0.46,
    fogColor: 0xc2d2e0,
    fogDensity: 0.00132,
    exposure: 1.08,
    silNear: 0x526478,
    silFar: 0x869aae,
    cityMix: 0.72,
    stars: 0.0,
    waterDeep: 0x1f5682,
    waterShallow: 0x4b94b4,
    shoreFoam: 0.60,
  },
  tokyo_port_dawn: {
    top: 0x2a6cb8,
    upperMid: 0x84a4d0,
    lowerMid: 0xe6a088,
    horizon: 0xffd8aa,
    sunColor: 0xfff4c6,
    sunBottom: 0xff8a5e,
    sunAzim: 0.24,
    sunElev: 0.18,
    sunLightColor: 0xffd6a2,
    sunIntensity: 2.30,
    hemiSky: 0xffd6b4,
    hemiGround: 0x4a5a6c,
    hemiIntensity: 1.02,
    ambient: 0.40,
    fogColor: 0xe4bca4,
    fogDensity: 0.00142,
    exposure: 1.09,
    silNear: 0x4a4664,
    silFar: 0x846c88,
    cityMix: 0.55,
    stars: 0.0,
    waterDeep: 0x1c5686,
    waterShallow: 0x4ba8c4,
    shoreFoam: 0.85,
  },
  // ==================== HONG KONG EXPRESS STAGE VISUALS ====================
  hk_mongkok: {
    top: 0x050b24,
    upperMid: 0x0f1b42,
    lowerMid: 0x1d2b58,
    horizon: 0x343a68,
    sunColor: 0xffd288,
    sunBottom: 0xd86c58,
    sunAzim: 0.14,
    sunElev: -0.09,
    sunLightColor: 0xffe2b8,
    sunIntensity: 1.28,
    hemiSky: 0x6b88d8,
    hemiGround: 0x362b22,
    hemiIntensity: 0.96,
    ambient: 0.40,
    fogColor: 0x141d3d,
    fogDensity: 0.00168,
    exposure: 1.14,
    silNear: 0x0b122b,
    silFar: 0x192344,
    cityMix: 1.0,
    stars: 0.52,
    waterDeep: 0x061028,
    waterShallow: 0x142c58,
    shoreFoam: 0.0,
  },
  hk_tst: {
    top: 0x050c28,
    upperMid: 0x0e1e4c,
    lowerMid: 0x1c346e,
    horizon: 0x32508a,
    sunColor: 0xb4dcff,
    sunBottom: 0x4878c8,
    sunAzim: 0.16,
    sunElev: -0.09,
    sunLightColor: 0xd8e4ff,
    sunIntensity: 1.26,
    hemiSky: 0x6c96e4,
    hemiGround: 0x2c2824,
    hemiIntensity: 0.94,
    ambient: 0.40,
    fogColor: 0x102046,
    fogDensity: 0.00142,
    exposure: 1.15,
    silNear: 0x091636,
    silFar: 0x162b58,
    cityMix: 1.0,
    stars: 0.72,
    waterDeep: 0x05102a,
    waterShallow: 0x14386c,
    shoreFoam: 0.35,
  },
  hk_cht: {
    top: 0x060a18,
    upperMid: 0x12182c,
    lowerMid: 0x20243a,
    horizon: 0x30324a,
    sunColor: 0xffd288,
    sunBottom: 0xd87c42,
    sunAzim: 0.0,
    sunElev: -0.14,
    sunLightColor: 0xeaf2ff,
    sunIntensity: 0.82,
    hemiSky: 0xdde8f8,
    hemiGround: 0x2a2e38,
    hemiIntensity: 0.88,
    ambient: 0.48,
    fogColor: 0x141620,
    fogDensity: 0.00225,
    exposure: 1.12,
    silNear: 0x0c0e18,
    silFar: 0x1a1e2e,
    cityMix: 0.5,
    stars: 0.20,
    waterDeep: 0x060a18,
    waterShallow: 0x10182a,
    shoreFoam: 0.0,
  },
  hk_cwb: {
    top: 0x060e2c,
    upperMid: 0x102050,
    lowerMid: 0x1f366e,
    horizon: 0x3a4d84,
    sunColor: 0xffd698,
    sunBottom: 0x5c7ec8,
    sunAzim: 0.14,
    sunElev: -0.08,
    sunLightColor: 0xffe4be,
    sunIntensity: 1.32,
    hemiSky: 0x729be6,
    hemiGround: 0x362c22,
    hemiIntensity: 0.98,
    ambient: 0.42,
    fogColor: 0x132248,
    fogDensity: 0.00154,
    exposure: 1.15,
    silNear: 0x0a1636,
    silFar: 0x182e5c,
    cityMix: 1.0,
    stars: 0.46,
    waterDeep: 0x06122c,
    waterShallow: 0x163464,
    shoreFoam: 0.0,
  },
  hk_iec: {
    top: 0x0b153c,
    upperMid: 0x2b2964,
    lowerMid: 0x763c72,
    horizon: 0xd86e82,
    sunColor: 0xffc878,
    sunBottom: 0xe64e64,
    sunAzim: 0.22,
    sunElev: -0.02,
    sunLightColor: 0xffbc96,
    sunIntensity: 1.48,
    hemiSky: 0x8c8cd0,
    hemiGround: 0x222a3c,
    hemiIntensity: 0.90,
    ambient: 0.38,
    fogColor: 0x342c58,
    fogDensity: 0.00155,
    exposure: 1.12,
    silNear: 0x121836,
    silFar: 0x282c58,
    cityMix: 0.90,
    stars: 0.42,
    waterDeep: 0x091c3e,
    waterShallow: 0x204e7c,
    shoreFoam: 0.45,
  },
  hk_taikoo: {
    top: 0x1c2c64,
    upperMid: 0x744874,
    lowerMid: 0xd8746c,
    horizon: 0xffb86c,
    sunColor: 0xffea9c,
    sunBottom: 0xff7048,
    sunAzim: 0.16,
    sunElev: 0.08,
    sunLightColor: 0xffc888,
    sunIntensity: 2.05,
    hemiSky: 0xffbe86,
    hemiGround: 0x2e3646,
    hemiIntensity: 0.94,
    ambient: 0.36,
    fogColor: 0xc88062,
    fogDensity: 0.00155,
    exposure: 1.12,
    silNear: 0x262448,
    silFar: 0x523c62,
    cityMix: 0.85,
    stars: 0.08,
    waterDeep: 0x123e6e,
    waterShallow: 0x3686ac,
    shoreFoam: 0.65,
  },
  hk_taikoo_dawn: {
    top: 0x2256a8,
    upperMid: 0x7c68b0,
    lowerMid: 0xf49276,
    horizon: 0xffd898,
    sunColor: 0xfff5c4,
    sunBottom: 0xff8252,
    sunAzim: 0.16,
    sunElev: 0.18,
    sunLightColor: 0xffd49a,
    sunIntensity: 2.38,
    hemiSky: 0xffd0ac,
    hemiGround: 0x3e5268,
    hemiIntensity: 0.98,
    ambient: 0.34,
    fogColor: 0xf0b898,
    fogDensity: 0.00145,
    exposure: 1.12,
    silNear: 0x362e56,
    silFar: 0x6a4e76,
    cityMix: 0.70,
    stars: 0.0,
    waterDeep: 0x18528a,
    waterShallow: 0x42b0cc,
    shoreFoam: 0.82,
  },
  // --- Hong Kong West / Lantau Express ---
  hk_lantau: {
    top: 0x1858b4,
    upperMid: 0x3b86dc,
    lowerMid: 0x8cc4f4,
    horizon: 0xe6f2fc,
    sunColor: 0xfff8dc,
    sunBottom: 0xffd288,
    sunAzim: -0.26,
    sunElev: 0.34,
    sunLightColor: 0xfff4de,
    sunIntensity: 2.45,
    hemiSky: 0x9ad0ff,
    hemiGround: 0x3c5d3a,
    hemiIntensity: 1.02,
    ambient: 0.42,
    fogColor: 0xc2def4,
    fogDensity: 0.00118,
    exposure: 1.12,
    silNear: 0x36607a,
    silFar: 0x628eb8,
    cityMix: 0.15,
    stars: 0.0,
    waterDeep: 0x0e548e,
    waterShallow: 0x269ec4,
    shoreFoam: 0.85,
  },
  hk_tsingyi: {
    top: 0x1b52a4,
    upperMid: 0x4b8ad6,
    lowerMid: 0x9ec0e8,
    horizon: 0xf4dec0,
    sunColor: 0xfff2cc,
    sunBottom: 0xffc478,
    sunAzim: 0.22,
    sunElev: 0.24,
    sunLightColor: 0xffedd0,
    sunIntensity: 2.38,
    hemiSky: 0xa8d0ff,
    hemiGround: 0x3a4958,
    hemiIntensity: 1.0,
    ambient: 0.42,
    fogColor: 0xc6d6e8,
    fogDensity: 0.00122,
    exposure: 1.12,
    silNear: 0x344e6e,
    silFar: 0x6684a8,
    cityMix: 0.35,
    stars: 0.0,
    waterDeep: 0x104c84,
    waterShallow: 0x2e94b8,
    shoreFoam: 0.78,
  },
  hk_route3: {
    top: 0x20488e,
    upperMid: 0x5c7eb8,
    lowerMid: 0xb6a8c4,
    horizon: 0xf2c69c,
    sunColor: 0xffe4b6,
    sunBottom: 0xff9d5c,
    sunAzim: -0.18,
    sunElev: 0.17,
    sunLightColor: 0xffdfba,
    sunIntensity: 2.24,
    hemiSky: 0xbac8e8,
    hemiGround: 0x3a404c,
    hemiIntensity: 0.96,
    ambient: 0.40,
    fogColor: 0xc4bcc4,
    fogDensity: 0.00142,
    exposure: 1.10,
    silNear: 0x323b56,
    silFar: 0x626c8c,
    cityMix: 0.65,
    stars: 0.0,
    waterDeep: 0x124272,
    waterShallow: 0x3282a4,
    shoreFoam: 0.65,
  },
  hk_whc: {
    top: 0x101c3c,
    upperMid: 0x283a68,
    lowerMid: 0x6c5474,
    horizon: 0xc27e6c,
    sunColor: 0xffc684,
    sunBottom: 0xe66850,
    sunAzim: -0.10,
    sunElev: 0.06,
    sunLightColor: 0xd0e2f8,
    sunIntensity: 1.15,
    hemiSky: 0xc8daf0,
    hemiGround: 0x2a3444,
    hemiIntensity: 1.05,
    ambient: 0.48,
    fogColor: 0x222c3a,
    fogDensity: 0.00205,
    exposure: 1.10,
    silNear: 0x1a2238,
    silFar: 0x344260,
    cityMix: 0.85,
    stars: 0.22,
    waterDeep: 0x0c203e,
    waterShallow: 0x1e4c6c,
    shoreFoam: 0.35,
  },
  hk_sheungwan: {
    top: 0x07102e,
    upperMid: 0x142454,
    lowerMid: 0x2a3c74,
    horizon: 0x5c5280,
    sunColor: 0xffd698,
    sunBottom: 0xd87664,
    sunAzim: 0.16,
    sunElev: -0.02,
    sunLightColor: 0xffdfb4,
    sunIntensity: 1.48,
    hemiSky: 0x80a2ea,
    hemiGround: 0x342c24,
    hemiIntensity: 0.96,
    ambient: 0.42,
    fogColor: 0x1a284e,
    fogDensity: 0.00148,
    exposure: 1.14,
    silNear: 0x0d1838,
    silFar: 0x20305e,
    cityMix: 0.95,
    stars: 0.48,
    waterDeep: 0x071430,
    waterShallow: 0x183c6c,
    shoreFoam: 0.45,
  },
  hk_cwb_tunnel: {
    top: 0x14244c,
    upperMid: 0x3e4876,
    lowerMid: 0xa26674,
    horizon: 0xf0a26c,
    sunColor: 0xffda94,
    sunBottom: 0xee7856,
    sunAzim: 0.12,
    sunElev: 0.07,
    sunLightColor: 0xdcf0ff,
    sunIntensity: 1.10,
    hemiSky: 0xd8eef8,
    hemiGround: 0x2e3848,
    hemiIntensity: 1.08,
    ambient: 0.50,
    fogColor: 0x243240,
    fogDensity: 0.00195,
    exposure: 1.12,
    silNear: 0x1e2840,
    silFar: 0x3e4a66,
    cityMix: 0.85,
    stars: 0.16,
    waterDeep: 0x102e54,
    waterShallow: 0x286a8c,
    shoreFoam: 0.45,
  },
};

const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();
function lerpHex(hexA, hexB, t) {
  return _tmpColA.setHex(hexA).lerp(_tmpColB.setHex(hexB), t).getHex();
}

// Classic Midnight-to-Dawn Tokyo Wangan lighting presets (for the "WANGAN NIGHT" route)
const WANGAN_NIGHT_VISUALS = {
  tokyo_c1: {
    top: 0x03060e, upperMid: 0x0a1120, lowerMid: 0x162034, horizon: 0x2c3c52,
    sunColor: 0xdce8ff, sunBottom: 0x5c7ca8, sunAzim: 0.10, sunElev: -0.09,
    sunLightColor: 0xdce8ff, sunIntensity: 1.15, hemiSky: 0x8aa8d8, hemiGround: 0x1a1e28, hemiIntensity: 0.88,
    ambient: 0.30, fogColor: 0x121826, fogDensity: 0.00175, exposure: 1.14,
    silNear: 0x090d18, silFar: 0x172034, cityMix: 1.0, stars: 1.0,
    waterDeep: 0x060a16, waterShallow: 0x141d32, shoreFoam: 0.0,
  },
  shibuya: {
    top: 0x051842, upperMid: 0x0b3278, lowerMid: 0x1652a8, horizon: 0x2c72c8,
    sunColor: 0x9cd0ff, sunBottom: 0x3b7ad8, sunAzim: 0.14, sunElev: -0.08,
    sunLightColor: 0xc2dbff, sunIntensity: 1.26, hemiSky: 0x6ea6f5, hemiGround: 0x242a3c, hemiIntensity: 0.96,
    ambient: 0.42, fogColor: 0x132b56, fogDensity: 0.00162, exposure: 1.12,
    silNear: 0x0a1c40, silFar: 0x1a3870, cityMix: 1.0, stars: 0.24,
    waterDeep: 0x081634, waterShallow: 0x183464, shoreFoam: 0.0,
  },
  tokyo_tower: {
    top: 0x05081a, upperMid: 0x15183a, lowerMid: 0x362248, horizon: 0x6c3852,
    sunColor: 0xff9244, sunBottom: 0xe64428, sunAzim: 0.12, sunElev: -0.09,
    sunLightColor: 0xffb87e, sunIntensity: 1.08, hemiSky: 0x706ca8, hemiGround: 0x221d30, hemiIntensity: 0.86,
    ambient: 0.35, fogColor: 0x201a34, fogDensity: 0.00238, exposure: 1.08,
    silNear: 0x0c0e24, silFar: 0x201a3c, cityMix: 1.0, stars: 0.92,
    waterDeep: 0x080c24, waterShallow: 0x181c3a, shoreFoam: 0.0,
  },
  airport: {
    top: 0x04091b, upperMid: 0x101c3f, lowerMid: 0x1e2c54, horizon: 0x354878,
    sunColor: 0x8cd2ff, sunBottom: 0x3c76c4, sunAzim: 0.18, sunElev: -0.10,
    sunLightColor: 0x9ac6ff, sunIntensity: 0.98, hemiSky: 0x5c7ec2, hemiGround: 0x1a2030, hemiIntensity: 0.82,
    ambient: 0.34, fogColor: 0x151f3c, fogDensity: 0.00225, exposure: 1.08,
    silNear: 0x091228, silFar: 0x172448, cityMix: 0.55, stars: 0.95,
    waterDeep: 0x061026, waterShallow: 0x12264a, shoreFoam: 0.25,
  },
  factory: {
    top: 0x04081c, upperMid: 0x0e1842, lowerMid: 0x1b2a52, horizon: 0x2a4066,
    sunColor: 0x78e6d0, sunBottom: 0x249688, sunAzim: 0.16, sunElev: -0.11,
    sunLightColor: 0x8ad8f0, sunIntensity: 0.96, hemiSky: 0x5278b8, hemiGround: 0x18222e, hemiIntensity: 0.84,
    ambient: 0.34, fogColor: 0x141e3a, fogDensity: 0.00232, exposure: 1.09,
    silNear: 0x081024, silFar: 0x162442, cityMix: 0.85, stars: 0.90,
    waterDeep: 0x061428, waterShallow: 0x1a5664, shoreFoam: 0.30,
  },
  daikoku: {
    top: 0x1c2452, upperMid: 0x7c3e68, lowerMid: 0xe86e42, horizon: 0xffb35c,
    sunColor: 0xfff0a6, sunBottom: 0xff6e32, sunAzim: 0.08, sunElev: 0.08,
    sunLightColor: 0xffc67c, sunIntensity: 2.15, hemiSky: 0xffb878, hemiGround: 0x2c3040, hemiIntensity: 0.94,
    ambient: 0.34, fogColor: 0xd97d54, fogDensity: 0.00200, exposure: 1.11,
    silNear: 0x2b2442, silFar: 0x5c3c5c, cityMix: 0.65, stars: 0.14,
    waterDeep: 0x183462, waterShallow: 0x5c6882, shoreFoam: 0.45,
  },
  tokyo_port: {
    top: 0x081234, upperMid: 0x24245a, lowerMid: 0x7a3a6c, horizon: 0xd6687c,
    sunColor: 0xffcf82, sunBottom: 0xe84862, sunAzim: 0.24, sunElev: -0.04,
    sunLightColor: 0xffa886, sunIntensity: 1.35, hemiSky: 0x7682c4, hemiGround: 0x1c2638, hemiIntensity: 0.86,
    ambient: 0.32, fogColor: 0x3b2f58, fogDensity: 0.00225, exposure: 1.08,
    silNear: 0x121832, silFar: 0x282b52, cityMix: 0.72, stars: 0.72,
    waterDeep: 0x091a38, waterShallow: 0x1c3f66, shoreFoam: 0.55,
  },
  tokyo_port_dawn: {
    top: 0x1e4c9c, upperMid: 0x7c5ca8, lowerMid: 0xf48472, horizon: 0xffd296,
    sunColor: 0xfff2ba, sunBottom: 0xff7852, sunAzim: 0.24, sunElev: 0.16,
    sunLightColor: 0xffcf94, sunIntensity: 2.35, hemiSky: 0xffcaa6, hemiGround: 0x3e5266, hemiIntensity: 0.96,
    ambient: 0.30, fogColor: 0xf2b094, fogDensity: 0.00195, exposure: 1.10,
    silNear: 0x3a2c54, silFar: 0x6e4a74, cityMix: 0.55, stars: 0.0,
    waterDeep: 0x164e82, waterShallow: 0x3ba8c4, shoreFoam: 0.85,
  },
};

function getStageVisual(biomeOrId, stageProgress = 0, courseId = null) {
  const id = typeof biomeOrId === 'string' ? biomeOrId : biomeOrId?.id;
  const isNightWangan = courseId === 'wangan_night';
  if ((id === 'tokyo_port' || id === 'hk_taikoo') && stageProgress > 0.001) {
    const a = id === 'hk_taikoo'
      ? STAGE_VISUALS.hk_taikoo
      : isNightWangan ? WANGAN_NIGHT_VISUALS.tokyo_port : STAGE_VISUALS.tokyo_port;
    const b = id === 'hk_taikoo'
      ? STAGE_VISUALS.hk_taikoo_dawn
      : isNightWangan ? WANGAN_NIGHT_VISUALS.tokyo_port_dawn : STAGE_VISUALS.tokyo_port_dawn;
    const t = clamp(stageProgress, 0, 1);
    return {
      top: lerpHex(a.top, b.top, t),
      upperMid: lerpHex(a.upperMid, b.upperMid, t),
      lowerMid: lerpHex(a.lowerMid, b.lowerMid, t),
      horizon: lerpHex(a.horizon, b.horizon, t),
      sunColor: lerpHex(a.sunColor, b.sunColor, t),
      sunBottom: lerpHex(a.sunBottom, b.sunBottom, t),
      sunAzim: lerp(a.sunAzim, b.sunAzim, t),
      sunElev: lerp(a.sunElev, b.sunElev, t),
      sunLightColor: lerpHex(a.sunLightColor, b.sunLightColor, t),
      sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
      hemiSky: lerpHex(a.hemiSky, b.hemiSky, t),
      hemiGround: lerpHex(a.hemiGround, b.hemiGround, t),
      hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
      ambient: lerp(a.ambient, b.ambient, t),
      fogColor: lerpHex(a.fogColor, b.fogColor, t),
      fogDensity: lerp(a.fogDensity, b.fogDensity, t),
      exposure: lerp(a.exposure, b.exposure, t),
      silNear: lerpHex(a.silNear, b.silNear, t),
      silFar: lerpHex(a.silFar, b.silFar, t),
      cityMix: lerp(a.cityMix, b.cityMix, t),
      stars: lerp(a.stars, b.stars, t),
      waterDeep: lerpHex(a.waterDeep, b.waterDeep, t),
      waterShallow: lerpHex(a.waterShallow, b.waterShallow, t),
      shoreFoam: lerp(a.shoreFoam, b.shoreFoam, t),
    };
  }
  if (isNightWangan && WANGAN_NIGHT_VISUALS[id]) return WANGAN_NIGHT_VISUALS[id];
  return STAGE_VISUALS[id] || STAGE_VISUALS.beach;
}

// Custom 1986 OutRun multi-stop sky dome with retro segmented sunset sun, sunlit clouds & curvature-parallax silhouettes
function createSkyDome() {
  const v = STAGE_VISUALS.beach;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(v.top) },
      uUpperMid: { value: new THREE.Color(v.upperMid) },
      uLowerMid: { value: new THREE.Color(v.lowerMid) },
      uHor: { value: new THREE.Color(v.horizon) },
      uFogColor: { value: new THREE.Color(v.fogColor) },
      uSunColor: { value: new THREE.Color(v.sunColor) },
      uSunBottom: { value: new THREE.Color(v.sunBottom) },
      uSunDir: { value: new THREE.Vector3(v.sunAzim, v.sunElev, -0.92).normalize() },
      uSilNear: { value: new THREE.Color(v.silNear) },
      uSilFar: { value: new THREE.Color(v.silFar) },
      uCityMix: { value: v.cityMix },
      uParallax: { value: 0.0 },
      uStars: { value: v.stars },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uUpperMid;
      uniform vec3 uLowerMid;
      uniform vec3 uHor;
      uniform vec3 uFogColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunBottom;
      uniform vec3 uSunDir;
      uniform vec3 uSilNear;
      uniform vec3 uSilFar;
      uniform float uCityMix;
      uniform float uParallax;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float hash1(float n) {
        return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 sDir = normalize(uSunDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Rich 4-stop vertical 1986 OutRun sky palette
        vec3 col;
        if (h < 0.14) {
          col = mix(uHor, uLowerMid, smoothstep(0.0, 0.14, h));
        } else if (h < 0.42) {
          col = mix(uLowerMid, uUpperMid, smoothstep(0.14, 0.42, h));
        } else {
          col = mix(uUpperMid, uTop, smoothstep(0.42, 0.94, h));
        }

        // Below horizon blends cleanly into atmospheric fog color
        if (d.y < 0.0) {
          col = mix(uHor, uFogColor, smoothstep(0.0, -0.08, d.y));
        }

        // Atmospheric horizon bloom & Mie solar scattering
        float sunDot = max(dot(d, sDir), 0.0);
        float horizonGlow = exp(-abs(d.y) * 9.5) * (0.28 + 0.55 * pow(sunDot, 3.0));
        col += mix(uSunBottom, uSunColor, 0.55) * horizonGlow * 0.48;

        float wideHalo = pow(sunDot, 14.0) * 0.42 + pow(sunDot, 95.0) * 0.72;
        col += mix(uSunBottom, uSunColor, 0.65) * wideHalo;

        // Iconic 1986 retro segmented glowing sunset sun disc (clips cleanly at horizon as sun sets in Stage 5!)
        float sunAngle = acos(clamp(dot(d, sDir), -1.0, 1.0));
        float sunRadius = 0.068;
        float aboveHorizon = smoothstep(-0.006, 0.008, d.y);
        float discMask = (1.0 - smoothstep(sunRadius - 0.0028, sunRadius + 0.0028, sunAngle)) * aboveHorizon;
        if (discMask > 0.001) {
          float localY = clamp((d.y - sDir.y) / sunRadius, -1.0, 1.0);
          float sliceMask = 1.0;
          if (localY < 0.08) {
            float bandPos = fract((0.08 - localY) * 5.2);
            float gapWidth = mix(0.12, 0.54, clamp((0.08 - localY) / 1.08, 0.0, 1.0));
            sliceMask = smoothstep(gapWidth - 0.04, gapWidth + 0.04, bandPos);
          }
          vec3 sunGrad = mix(uSunBottom, uSunColor, smoothstep(-0.85, 0.65, localY));
          col = mix(col, sunGrad * 1.48, discMask * sliceMask);
        }

        // Rich drifting coastal cloud bands (crisp white-and-slate cumulus in daytime, sunlit rim at sunset)
        if (d.y > 0.035) {
          vec2 cu1 = d.xz / (d.y + 0.26) * 0.52 + vec2(uTime * 0.006 + uParallax * 0.12, 0.0);
          vec2 cu2 = d.xz / (d.y + 0.18) * 1.12 + vec2(-uTime * 0.003 + uParallax * 0.18, 1.7);
          float c1 = sin(cu1.x * 2.1 + sin(cu1.y * 1.8)) * 0.5 + 0.5;
          float c2 = sin(cu1.x * 4.4 - cu1.y * 2.9 + 1.3) * 0.5 + 0.5;
          float c3 = sin(cu2.x * 2.8 + cos(cu2.y * 2.4)) * 0.5 + 0.5;
          float rawCloud = c1 * 0.48 + c2 * 0.30 + c3 * 0.22;
          float cloudShape = smoothstep(0.46, 0.86, rawCloud);
          float cloudFade = smoothstep(0.035, 0.16, d.y) * smoothstep(0.90, 0.22, d.y);
          float cloudAlpha = cloudShape * cloudFade;
          vec3 cloudShadow = mix(uLowerMid * 0.72, uUpperMid * 0.84, 0.45);
          vec3 cloudLit = mix(vec3(0.99, 0.98, 0.96), uSunColor, 0.32);
          float ridgeLit = smoothstep(0.54, 0.88, rawCloud);
          vec3 cloudCol = mix(cloudShadow, cloudLit, 0.35 + 0.45 * ridgeLit + 0.28 * pow(sunDot, 2.0));
          col = mix(col, cloudCol, cloudAlpha * 0.72);
        }

        // Subtle twinkling twilight/neon stars
        if (uStars > 0.01 && d.y > 0.13) {
          vec2 sg = floor(d.xz / (d.y + 0.12) * 150.0);
          float st = hash(sg);
          if (st > 0.9935) {
            float tw = 0.58 + 0.42 * sin(uTime * 3.1 + st * 95.0);
            col += vec3(1.0, 0.97, 0.92) * uStars * tw * smoothstep(0.13, 0.38, d.y);
          }
        }

        // Layered distant mountain ranges & 1986 Sunset Strip skyline silhouettes with road-curvature parallax!
        if (d.y > -0.025 && d.y < 0.145) {
          float az = atan(d.x, -d.z);
          float azFar = az + uParallax * 0.35;
          float azNear = az + uParallax * 0.72;

          // Far mountain silhouette layer
          float farPeak = 0.020
            + 0.032 * (0.5 + 0.5 * sin(azFar * 3.0 + 0.6))
            + 0.018 * (0.5 + 0.5 * sin(azFar * 7.0 - 1.1))
            + 0.008 * (0.5 + 0.5 * cos(azFar * 15.0 + 0.4));
          float farMask = 1.0 - smoothstep(farPeak - 0.003, farPeak + 0.003, d.y);
          vec3 farCol = mix(uSilFar, uFogColor, 0.44);
          col = mix(col, farCol, farMask * 0.85);

          // Near ridge silhouette blended smoothly with retro city skyscrapers on Riviera/Neon stages
          float nearMtn = 0.008
            + 0.020 * (0.5 + 0.5 * sin(azNear * 5.0 + 2.3))
            + 0.011 * (0.5 + 0.5 * cos(azNear * 11.0 - 0.8));

          float cityCell = floor(azNear * 28.0);
          float bRand = hash1(cityCell);
          float bRand2 = hash1(cityCell + 41.7);
          float cityH = bRand > 0.24 ? (0.014 + pow(bRand, 2.2) * 0.068) : 0.007;
          float nearH = mix(nearMtn, max(nearMtn * 0.6, cityH), uCityMix);
          float nearMask = 1.0 - smoothstep(nearH - 0.0022, nearH + 0.0022, d.y);
          vec3 nearCol = mix(uSilNear, uFogColor, 0.22);

          // Subtle glowing skyscraper window grid on Sunset Strip / twilight skylines
          if (uCityMix > 0.05 && nearMask > 0.5 && d.y > 0.006 && d.y < cityH - 0.004) {
            float wx = fract(azNear * 28.0);
            float wy = fract(d.y * 210.0);
            float winRow = floor(d.y * 210.0);
            float winOn = step(0.24, wx) * step(wx, 0.76) * step(0.32, wy) * step(wy, 0.72);
            float lit = step(0.56, hash(vec2(cityCell, winRow)));
            vec3 winCol = mix(vec3(1.0, 0.82, 0.42), vec3(0.38, 0.94, 1.0), step(0.65, bRand2));
            nearCol += winCol * winOn * lit * uCityMix * 0.58;
          }

          col = mix(col, nearCol, nearMask);
          // Feather bottom edge right at horizon into fog for zero hard band
          col = mix(col, uFogColor, smoothstep(0.004, -0.018, d.y) * 0.72);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(720, 40, 24), mat);
  return { mesh, mat };
}

// Animated sunlit coastal ocean shader: dual scrolling ripples, sunset specular sparkle, shoreline surf foam & FogExp2 match
function createOceanMaterial(textures) {
  const v = STAGE_VISUALS.beach;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    fog: false,
    uniforms: {
      uWaterMap: { value: textures.water },
      uBumpMap: { value: textures.waterBump },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(v.sunAzim, v.sunElev, -0.92).normalize() },
      uSunColor: { value: new THREE.Color(v.sunColor) },
      uDeepColor: { value: new THREE.Color(v.waterDeep) },
      uShallowColor: { value: new THREE.Color(v.waterShallow) },
      uSkyHor: { value: new THREE.Color(v.horizon) },
      uFogColor: { value: new THREE.Color(v.fogColor) },
      uFogDensity: { value: v.fogDensity },
      uShoreFoam: { value: v.shoreFoam ?? 1.0 },
      uDualShore: { value: v.dualShore ?? 0.0 },
      uRoadOrigin: { value: new THREE.Vector2(0.0, 0.0) },
      uRoadRight: { value: new THREE.Vector2(1.0, 0.0) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uWaterMap;
      uniform sampler2D uBumpMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyHor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uShoreFoam;
      uniform float uDualShore;
      uniform vec2 uRoadOrigin;
      uniform vec2 uRoadRight;
      varying vec3 vWorldPos;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Dual counter-scrolling world-space water ripples (zero visible tiling grid!)
        vec2 uv1 = vWorldPos.xz * 0.017 + vec2(uTime * 0.032, uTime * 0.018);
        vec2 uv2 = vWorldPos.xz * 0.029 + vec2(-uTime * 0.022, uTime * 0.026);
        vec3 tex1 = texture2D(uWaterMap, uv1).rgb;
        vec3 tex2 = texture2D(uWaterMap, uv2).rgb;
        float b1 = texture2D(uBumpMap, uv1).r;
        float b2 = texture2D(uBumpMap, uv2).r;

        // Perturbed wave normal for Fresnel sky sheen & solar specular glitter
        vec3 N = normalize(vec3((b1 - 0.5) * 0.42 + (b2 - 0.5) * 0.24, 1.0, (b2 - 0.5) * 0.42 - (b1 - 0.5) * 0.24));

        // Coastal shallows near the beach edge (or both sides on Coral Causeway) -> deep turquoise ocean offshore
        float latDist = dot(vWorldPos.xz - uRoadOrigin, uRoadRight);
        float shoreDist = mix(latDist, abs(latDist), uDualShore);
        float shallowMask = (1.0 - smoothstep(24.0, 88.0, shoreDist)) * uShoreFoam;
        vec3 waterBase = mix(uDeepColor, uShallowColor, shallowMask * 0.72 + (tex1.g * 0.5 + tex2.g * 0.5) * 0.28);
        waterBase *= 0.76 + 0.36 * (tex1 * 0.55 + tex2 * 0.45);

        // Fresnel sunset horizon reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 col = mix(waterBase, mix(uSkyHor, uSunColor, 0.28), fresnel * 0.62);

        // Blazing sunlit specular sparkle path across wave crests
        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0);
        float glint = pow(ndh, 130.0) * 2.1 + pow(ndh, 24.0) * 0.34;
        float microSparkle = smoothstep(0.66, 0.92, b1 * 0.55 + b2 * 0.45) * pow(ndh, 36.0) * 1.45;
        col += uSunColor * (glint + microSparkle);

        // Animated white shoreline surf foam lapping along the sandy coastal beach (suppressed on open bay viaduct)
        float shoreBand = smoothstep(14.0, 22.0, shoreDist) * (1.0 - smoothstep(32.0, 48.0, shoreDist)) * uShoreFoam;
        if (shoreBand > 0.005) {
          float surfWave = sin(shoreDist * 0.52 - uTime * 2.8 + (b1 + b2) * 3.8);
          float foamLine = smoothstep(0.45, 0.88, surfWave) * shoreBand;
          float shoreEdge = (1.0 - smoothstep(18.0, 30.0, shoreDist)) * smoothstep(13.0, 19.0, shoreDist) * (0.55 + 0.45 * b1) * uShoreFoam;
          float foam = clamp(foamLine * 0.78 + shoreEdge * 0.85, 0.0, 1.0);
          col = mix(col, vec3(0.96, 0.98, 1.0), foam * 0.82);
        }

        // Exact FogExp2 exponential horizon blend matching Three.js scene.fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

class Outrun3DGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ui = this.bindDom();

    // Parse optional QA preview / autotest / hidden dev query params
    const params = new URLSearchParams(window.location.search);
    this.autotest = params.get('autotest');
    const devParam = params.get('dev') ?? params.get('debug');
    if (devParam === '1' || devParam === 'true') {
      this.devMode = true;
      try { localStorage.setItem(STORAGE_DEV_KEY, '1'); } catch {}
    } else if (devParam === '0' || devParam === 'false') {
      this.devMode = false;
      try { localStorage.removeItem(STORAGE_DEV_KEY); } catch {}
    } else {
      this.devMode = localStorage.getItem(STORAGE_DEV_KEY) === '1';
    }
    this.devSpawnFrac = 0;
    this._devTapTimes = [];

    const savedCourse = (localStorage.getItem(STORAGE_COURSE_KEY) || 'coastal').toLowerCase();
    this.courseId = COURSES[savedCourse] ? savedCourse : 'coastal';
    const previewBiome = params.get('previewStage');
    if (previewBiome && BIOMES[previewBiome]) {
      this.initialBiome = previewBiome;
      this.isPreviewOnly = true;
    } else {
      this.initialBiome = COURSES[this.courseId].initialBiome;
      this.isPreviewOnly = false;
    }

    // Early touch / coarse-pointer detection so mobile pixel ratio is capped cleanly before first frame
    const isCoarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    this.isTouch =
      'ontouchstart' in window ||
      (navigator.maxTouchPoints || 0) > 0 ||
      isCoarse ||
      params.get('mobilePreview') === '1';
    // Visual Quality preset: flagship high-DPI phones (e.g. iPhone 17 ProMotion) default to HIGH; other phones MED; desktop HIGH
    const isFlagshipMobile = this.isTouch && (window.devicePixelRatio || 1) >= 2.8 && (navigator.hardwareConcurrency || 0) >= 6;
    const defaultQuality = (this.isTouch || isCoarse) ? (isFlagshipMobile ? 'HIGH' : 'MED') : 'HIGH';
    const urlQuality = (params.get('quality') || '').toUpperCase();
    const savedQuality = (localStorage.getItem(STORAGE_QUALITY_KEY) || defaultQuality).toUpperCase();
    this.visualQuality = QUALITY_PRESETS[urlQuality]
      ? urlQuality
      : (QUALITY_PRESETS[savedQuality] ? savedQuality : defaultQuality);
    this.qualityPreset = QUALITY_PRESETS[this.visualQuality];
    this.maxDpr = this.qualityPreset.maxDpr;

    // Render resolution mode (desktop & mobile) and WebGL2 PostFX toggle
    const urlRes = (params.get('res') || '').toUpperCase();
    const savedRes = (localStorage.getItem(STORAGE_RES_KEY) || 'AUTO').toUpperCase();
    this.resMode = RES_PRESETS[urlRes]
      ? urlRes
      : (RES_PRESETS[savedRes] ? savedRes : 'AUTO');

    const urlPostFx = params.get('postfx');
    const savedPostFx = localStorage.getItem(STORAGE_POSTFX_KEY);
    this.postFxEnabled = urlPostFx !== null
      ? (urlPostFx !== '0' && urlPostFx.toLowerCase() !== 'false')
      : (savedPostFx !== null ? savedPostFx === '1' : true);

    const urlFps = params.get('fps');
    const savedFps = localStorage.getItem(STORAGE_FPS_KEY);
    this.showFps = urlFps !== null
      ? (urlFps !== '0' && urlFps.toLowerCase() !== 'false')
      : savedFps === '1';
    this._fpsUiTimer = 0;

    // Road tone, road surface sheen, and lighting brightness settings (persisted in localStorage)
    const urlRoadTone = (params.get('roadTone') || '').toUpperCase();
    const savedRoadTone = (localStorage.getItem(STORAGE_ROAD_TONE_KEY) || 'STD').toUpperCase();
    this.roadTone = ROAD_TONE_PRESETS[urlRoadTone]
      ? urlRoadTone
      : (ROAD_TONE_PRESETS[savedRoadTone] ? savedRoadTone : 'STD');

    const urlRoadSheen = (params.get('roadSheen') || '').toUpperCase();
    const savedRoadSheen = (localStorage.getItem(STORAGE_ROAD_SHEEN_KEY) || 'AUTO').toUpperCase();
    this.roadSheen = ROAD_SHEEN_MODES[urlRoadSheen]
      ? urlRoadSheen
      : (ROAD_SHEEN_MODES[savedRoadSheen] ? savedRoadSheen : 'AUTO');

    const urlLight = params.get('light');
    const savedLight = localStorage.getItem(STORAGE_LIGHTING_KEY);
    const parsedLight = Number(urlLight !== null ? urlLight : (savedLight !== null ? savedLight : 100));
    this.lightingPct = Number.isFinite(parsedLight) ? clamp(Math.round(parsedLight), 75, 125) : 100;
    this._asphaltMats = new Set();
    this._lastRoadVis = null;
    this._lastRoadInBore = false;

    // Color management & ACES Filmic WebGL Renderer (Three.js r170 native APIs)
    if (THREE.ColorManagement) {
      THREE.ColorManagement.enabled = true;
    }
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.visualQuality !== 'LOW',
      powerPreference: 'high-performance',
    });
    this.postFx = new PostFxPipeline(this.renderer, { quality: this.visualQuality });
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = getStageVisual(this.initialBiome, 0, this.courseId).exposure;
    this.renderer.shadowMap.enabled = this.qualityPreset.shadows;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._shadowFrameCounter = 0;
    if (THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy?.() || 8;
    this.textures = createTextureLibrary(THREE, maxAniso);
    this.audio = new SoundEngine();

    const initVis = getStageVisual(this.initialBiome, 0, this.courseId);
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(initVis.fogColor, initVis.fogDensity * this.qualityPreset.fogMul);
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.3, this.qualityPreset.camFar);
    // Add camera to scene so camera-space peripheral speed-line pool renders!
    this.scene.add(this.camera);

    // Pre-allocated zero-GC scratch math objects for hot loops (smoke, skids, sparks, wake, hood cam)
    this._tmpColor = new THREE.Color();
    this._tmpSunVec = new THREE.Vector3();
    this._v0 = new THREE.Vector3();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._v5 = new THREE.Vector3();
    this._v6 = new THREE.Vector3();
    this._v7 = new THREE.Vector3();
    this._v8 = new THREE.Vector3();
    this._v9 = new THREE.Vector3();
    this._m0 = new THREE.Matrix4();
    this._mZero = new THREE.Matrix4().makeScale(0, 0, 0);
    this._upVec = new THREE.Vector3(0, 1, 0);
    this._hudCache = {};

    // Zero-lag background stage streaming & GPU pre-warm queues
    this._uploadedTextures = new WeakSet();
    this._compiledMaterials = new WeakSet();
    this._stageBuildJobs = [];
    this._gpuWarmQueue = [];
    this._disposeQueue = [];

    // Custom sky dome + pre-cached procedural sunset PMREM env maps for all stages (0ms runtime swap!)
    this.sky = createSkyDome();
    this.sky.mesh.scale.setScalar((this.camera.far * 0.82) / 720);
    this.scene.add(this.sky.mesh);
    this.envMaps = {};
    this.prebuildEnvMaps();
    this.applyEnvMap(BIOMES[this.initialBiome]);

    // Stage-synced low-angle golden grazing sunlight + complementary sky/ground HemisphereLight
    this.hemiLight = new THREE.HemisphereLight(initVis.hemiSky, initVis.hemiGround, initVis.hemiIntensity);
    this.scene.add(this.hemiLight);
    this.ambientLight = new THREE.AmbientLight(0xffffff, initVis.ambient);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(initVis.sunLightColor, initVis.sunIntensity);
    this.sunLight.castShadow = this.qualityPreset.shadows;
    this.sunLight.shadow.mapSize.set(this.qualityPreset.shadowSize, this.qualityPreset.shadowSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const sc = 36;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Real-time dynamic road lighting (zero shadow cost, disabled on LOW spec):
    // 1. Forward headlight PointLight grazing wet granular asphalt & guardrails ahead (photo-1.jpg!)
    // 2. Rear crimson taillight PointLight casting warm red road glow & braking surge behind tires
    this.headlightLight = new THREE.PointLight(0xeef6ff, 0, 48, 1.55);
    this.taillightLight = new THREE.PointLight(0xff1e16, 0, 11.5, 1.85);
    this.scene.add(this.headlightLight, this.taillightLight);

    // Animated sunlit coastal ocean shader plane anchored to absolute stage seaLevel
    const oceanGeo = new THREE.PlaneGeometry(1800, 1800);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = createOceanMaterial(this.textures);
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanY = -2.4;
    this.oceanOpacity = 1.0;
    this.oceanMesh.position.y = this.oceanY;
    this.scene.add(this.oceanMesh);

    // Hero Player Car (F40 / Blackbird 911 Turbo / Devil Z S30 / GT-R R34) + glossy sunset reflection tuning
    const savedCar = (localStorage.getItem(STORAGE_CAR_KEY) || 'f40').toLowerCase();
    this.carId = PLAYER_CARS[savedCar] ? savedCar : 'f40';
    this.player = createHeroCar(THREE, this.textures, this.carId);
    this.enhanceVehicleReflections(this.player.group);
    this.scene.add(this.player.group);
    const savedMode = (localStorage.getItem(STORAGE_MODE_KEY) || 'arcade').toLowerCase();
    this.gameMode = savedMode === 'freerun' ? 'freerun' : 'arcade';
    this.freeRunLap = 1;
    this.prevSpeedMs = 0;
    this.evPowerSmooth = 0;
    this.syncModeUi();
    this.syncEvHudMode();

    // Zero-allocation pooled VFX: smoke/sparks, age-fading skid marks, slipstream wind ribbons, speed lines & pass flash
    this.initParticlePool();
    this.initSkidMarks();
    this.initSlipstreamRibbons();
    this.initSpeedLines();
    this.initPassFlash();

    // State
    this.physics = new CarPhysics();
    this.physics.setCarProfile(this.carId);
    this.mode = 'title'; // 'title' | 'countdown' | 'playing' | 'paused' | 'finished' | 'gameover'
    this.loadCourseRecords();
    this.syncCourseUi();
    this.syncCarUi();
    const savedSt = localStorage.getItem(STORAGE_STATION_KEY);
    if (savedSt !== null) {
      const parsed = Number(savedSt);
      const clampedSt = Number.isFinite(parsed)
        ? clamp(Math.floor(parsed), 0, RADIO_STATIONS.length - 1)
        : 0;
      this.audio.setStation(clampedSt);
    } else {
      this.audio.setStation(0);
    }

    this.crtEnabled = localStorage.getItem(STORAGE_CRT_KEY) === '1';
    this.syncCrtUi();

    const savedBgm = localStorage.getItem(STORAGE_BGM_VOL_KEY);
    const savedSfx = localStorage.getItem(STORAGE_SFX_VOL_KEY);
    const initBgm = savedBgm !== null && Number.isFinite(Number(savedBgm)) ? clamp(Number(savedBgm), 0, 1) : 0.70;
    const initSfx = savedSfx !== null && Number.isFinite(Number(savedSfx)) ? clamp(Number(savedSfx), 0, 1) : 0.85;
    this.audio.setBgmVolume(initBgm);
    this.audio.setSfxVolume(initSfx);
    this.syncVolumeUi();

    const savedTraffic = (localStorage.getItem(STORAGE_TRAFFIC_KEY) || 'MID').toUpperCase();
    this.trafficDensity = TRAFFIC_PRESETS[savedTraffic] ? savedTraffic : 'MID';
    this.syncTrafficUi();
    this.syncQualityUi();

    const savedSteer = (localStorage.getItem(STORAGE_STEER_KEY) || 'SLIDER').toUpperCase();
    this.steerMode = savedSteer === 'BTNS' ? 'BTNS' : 'SLIDER';
    this.analogSteer = 0;
    this.analogSteerActive = false;
    this.steerSliderPointerId = null;
    this.syncSteerModeUi();

    this.autoGas = this.isTouch;
    if (this.isTouch) {
      document.body.classList.add('touch-mode');
    }
    this.syncAutoGasUi();

    this.camModeIdx = 0;
    this.camPos = new THREE.Vector3(0, 3, 10);
    this.camLook = new THREE.Vector3(0, 1, -20);
    this.camInitialized = false;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.globalTime = 0;
    this.horizonParallax = 0;
    this.smoothedFps = 60;

    // Phase 3 chassis dynamics, exhaust pops, pass flash, pre-checkpoint bell & split timing
    this.preCheckpointDingedFor = -1;
    this.lastPreCheckpointStage = -1;
    this.stageStartElapsed = 0;
    this.stageSplits = [];
    this.nextStagePending = null;
    this.cpBannerTimer = 0;
    this.chassisSquat = 0;
    this.chassisDive = 0;
    this.chassisDriftRoll = 0;
    this.chassisDriftYaw = 0;
    this._extraChassisPitch = 0;
    this._extraChassisRoll = 0;
    this.prevGear = 1;
    this.prevThrottle = false;
    this.exhaustPopTimer = 0;
    this.passFlashTimer = 0;
    this.passFlashSide = 1;
    this.headlightIntensity = 0;
    this.tunnelGlareTimer = 0;
    this.tunnelGlareDuration = 0.9;
    this.tunnelGlarePeak = 0.95;
    this._lastUiGear = -1;
    this._flameOutColor = new THREE.Color();
    this._flameCoreColor = new THREE.Color();

    this.course = null;
    this.stageGroups = []; // { stageIndex, group, animated, startGlobalS, endGlobalS }
    this.trafficPool = []; // Pre-sized pool (>= 1.5x HIGH = 30) so JAM never caps/nulls
    this.traffic = [];     // Active subset rendered & stepped
    this.routeHistory = [this.initialBiome];
    this.activeBiome = BIOMES[this.initialBiome];
    this.targetBiome = BIOMES[this.initialBiome];
    this.biomeBlend = 1.0;

    this.timeLeft = START_TIME;
    this.elapsedTime = 0;
    this.countdownTimer = 0;
    this.lastDigit = 4;
    this.lastLowSec = 11;
    this.forkAnnounced = false;
    this.checkpointCrossedFor = -1;
    this.calloutTimer = 0;
    this.finishCelebration = 0;

    this.keys = { left: false, right: false, up: false, down: false, drift: false };

    this.buildStationButtons();
    this.renderDevStageButtons();
    this.syncDevUi();
    this.syncAudioUi();
    this.syncRoadVisualUi();
    this.syncResolutionAndPostFxUi();
    this.bindEvents();
    this.handleResize();

    // Load initial course & attract mode
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    this.physics.reset(26, 0);
    this.physics.speed = 52;
    this.camInitialized = false;

    if (this.autotest === 'fork' || this.autotest === 'fork1') {
      this.startRace(true);
      this.ensurePreviewMounted(0, 'left');
      this.ensurePreviewMounted(0, 'right');
      this.physics.reset(FORK_WIDEN_START - 120, 0);
      this.physics.speed = 68;
      this.mode = 'playing';
      this.ui.countdownOverlay.classList.add('hidden');
      this.camInitialized = false;
    } else if (this.autotest === 'fork2') {
      this.startRace(true);
      this.initCourse('cliffside', 2, ['beach', 'riviera', 'cliffside']);
      this.applyBiomeImmediate(BIOMES.cliffside);
      this.ensurePreviewMounted(2, 'left');
      this.ensurePreviewMounted(2, 'right');
      this.physics.reset(FORK_WIDEN_START - 120, 0);
      this.physics.speed = 68;
      this.mode = 'playing';
      this.ui.countdownOverlay.classList.add('hidden');
      this.camInitialized = false;
    } else if (this.autotest === 'finish') {
      this.startRace(true);
      this.initCourse('neon', 4, ['beach', 'riviera', 'cliffside', 'viaduct', 'neon']);
      this.applyBiomeImmediate(BIOMES.neon);
      this.physics.reset(FINISH_LOCAL_S - 180, 0);
      this.physics.distance = 18620;
      this.physics.score = 182400;
      this.physics.speed = 76;
      this.stageSplits = [
        { stageIndex: 0, biomeId: 'beach', name: BIOMES.beach.name, splitSec: 49.42 },
        { stageIndex: 1, biomeId: 'riviera', name: BIOMES.riviera.name, splitSec: 48.85 },
        { stageIndex: 2, biomeId: 'cliffside', name: BIOMES.cliffside.name, splitSec: 50.14 },
        { stageIndex: 3, biomeId: 'viaduct', name: BIOMES.viaduct.name, splitSec: 49.68 },
      ];
      this.stageStartElapsed = 198.09;
      this.elapsedTime = 244.5;
      this.mode = 'playing';
      this.ui.countdownOverlay.classList.add('hidden');
      this.camInitialized = false;
    } else if (params.get('previewResult') === '1') {
      this.startRace(true);
      this.physics.score = 214850;
      this.physics.topSpeedKmh = 340;
      this.physics.nearMissCount = 29;
      this.physics.distance = 18800;
      this.stageSplits = [
        { stageIndex: 0, biomeId: 'beach', name: BIOMES.beach.name, splitSec: 49.42 },
        { stageIndex: 1, biomeId: 'riviera', name: BIOMES.riviera.name, splitSec: 48.85 },
        { stageIndex: 2, biomeId: 'cliffside', name: BIOMES.cliffside.name, splitSec: 50.14 },
        { stageIndex: 3, biomeId: 'viaduct', name: BIOMES.viaduct.name, splitSec: 49.68 },
      ];
      this.stageStartElapsed = 198.09;
      this.elapsedTime = 248.4;
      this.routeHistory = ['beach', 'riviera', 'cliffside', 'viaduct', 'neon'];
      this.finishRace(true);
      this.ui.resultScreen.classList.remove('hidden');
      this.camInitialized = false;
    } else if (this.isPreviewOnly) {
      this.startRace(true);
      this.physics.reset(80, 0);
      this.physics.speed = 62;
      this.mode = 'playing';
      this.ui.countdownOverlay.classList.add('hidden');
      this.camInitialized = false;
    }

    this.exposeDebugHook();
    if (this.devMode) {
      const carParam = (params.get('car') || '').toLowerCase();
      if (carParam && PLAYER_CARS[carParam]) {
        this.setPlayerCar(carParam);
      }
      const camParam = (params.get('cam') || '').toLowerCase();
      if (camParam) {
        const idx = CAMERA_MODES.findIndex((m) => m.id === camParam);
        if (idx >= 0) {
          this.camModeIdx = idx;
          if (this.ui?.btnCam) this.ui.btnCam.textContent = CAMERA_MODES[idx].label;
        }
      }
      const warpParam = params.get('warp');
      if (warpParam) {
        const [wBiome, wFracStr, wSpdStr] = warpParam.split(',');
        const allSpecs = [...DEV_STAGE_LISTS.wangan, ...DEV_STAGE_LISTS.coastal, ...DEV_STAGE_LISTS.hongkong, ...DEV_STAGE_LISTS.hongkong_west];
        const prefCourse = (params.get('course') || '').toLowerCase();
        const spec = prefCourse === 'hongkong_west'
          ? (DEV_STAGE_LISTS.hongkong_west.find((s) => s.biomeId === wBiome) || allSpecs.find((s) => s.biomeId === wBiome))
          : allSpecs.find((s) => s.biomeId === wBiome);
        if (spec) {
          this.courseId = DEV_STAGE_LISTS.wangan.includes(spec)
            ? ((prefCourse === 'wangan_night' || this.courseId === 'wangan_night') ? 'wangan_night' : 'wangan')
            : DEV_STAGE_LISTS.hongkong_west.includes(spec)
              ? 'hongkong_west'
              : DEV_STAGE_LISTS.hongkong.includes(spec)
                ? 'hongkong'
                : 'coastal';
          this.syncCourseUi();
          this.renderDevStageButtons();
          this.devSpawnFrac = clamp(Number(wFracStr) || 0, 0, 0.92);
          this.jumpToDevStage(spec);
          this.physics.speed = Number(wSpdStr) || 52;
          this.update(0.016);
          this.update(0.016);
          this.update(0.016);
          const vfxTest = (params.get('vfxTest') || '').toLowerCase();
          if (vfxTest === 'drift') {
            this.keys.up = true;
            this.keys.right = true;
            this.keys.drift = true;
            for (let i = 0; i < 48; i++) {
              this.globalTime += 0.016;
              this.update(0.016);
            }
            this.keys.up = false;
            this.keys.right = false;
            this.keys.drift = false;
          } else if (vfxTest === 'crash') {
            const lead = this.traffic[0];
            if (lead) {
              lead.s = this.physics.s + 3.2;
              lead.d = this.physics.d + 0.3;
              lead.targetD = lead.d;
              lead.speed = 22;
              lead.baseSpeed = 22;
              lead.previewBranch = null;
            }
            this.keys.up = true;
            for (let i = 0; i < 24; i++) {
              this.globalTime += 0.016;
              this.update(0.016);
            }
            this.keys.up = false;
          } else if (vfxTest === 'slip') {
            const lead = this.traffic[0];
            if (lead) {
              lead.s = this.physics.s + 24;
              lead.d = this.physics.d;
              lead.targetD = lead.d;
              lead.speed = this.physics.speed - 3;
              lead.baseSpeed = this.physics.speed - 3;
              lead.previewBranch = null;
            }
            this.keys.up = true;
            for (let i = 0; i < 36; i++) {
              this.globalTime += 0.016;
              this.update(0.016);
            }
            this.keys.up = false;
          }
          if (this.ui.callout) this.ui.callout.classList.add('hidden');
        }
      }
      if (params.get('pauseRender') === '1') {
        if (!warpParam) this.update(0.016);
        this._devRenderHold = true;
        if (this.renderer?.shadowMap) this.renderer.shadowMap.needsUpdate = true;
        this.renderScene();
        return;
      }
    }
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  // Lazy-cache procedural multi-stop reflection maps per biome on first visit (avoids building 23 PMREM cube maps at startup!)
  prebuildEnvMaps() {
    try {
      this._envPmrem = new THREE.PMREMGenerator(this.renderer);
      this._envPmrem.compileEquirectangularShader?.();
      this._envScene = new THREE.Scene();

      this._envUniforms = {
        uTop: { value: new THREE.Color(0x0a4ea8) },
        uUpperMid: { value: new THREE.Color(0x1ea1ec) },
        uLowerMid: { value: new THREE.Color(0xffb36c) },
        uHor: { value: new THREE.Color(0xffe4b0) },
        uGround: { value: new THREE.Color(0x3ca652) },
        uSunColor: { value: new THREE.Color(0xfff2ad) },
        uSunDir: { value: new THREE.Vector3(0.30, 0.165, -0.92).normalize() },
      };
      const envSkyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: this._envUniforms,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uUpperMid;
          uniform vec3 uLowerMid;
          uniform vec3 uHor;
          uniform vec3 uGround;
          uniform vec3 uSunColor;
          uniform vec3 uSunDir;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 col;
            if (d.y >= 0.0) {
              float h = d.y;
              col = h < 0.18
                ? mix(uHor, uLowerMid, smoothstep(0.0, 0.18, h))
                : h < 0.48
                  ? mix(uLowerMid, uUpperMid, smoothstep(0.18, 0.48, h))
                  : mix(uUpperMid, uTop, smoothstep(0.48, 0.95, h));
              // Procedural Wangan overhead highway lamp strips & luminous city-skyline reflection bands!
              // Gives glossy clearcoat cars & wet specular asphalt dramatic arcade-grade reflections at 0ms runtime cost.
              float az = atan(d.x, -d.z);
              float cityBand = smoothstep(0.01, 0.06, h) * (1.0 - smoothstep(0.16, 0.30, h));
              float winGrid = pow(max(0.0, sin(az * 24.0) * sin(h * 75.0)), 4.0);
              float nightFactor = clamp(1.15 - (uHor.r + uHor.g + uHor.b) * 0.42, 0.25, 1.0);
              col += mix(vec3(1.0, 0.86, 0.64), vec3(0.74, 0.90, 1.0), 0.5 + 0.5 * sin(az * 7.0)) * cityBand * (0.28 + 0.95 * winGrid) * nightFactor;
              // Crisp overhead highway lamp specular streak along the upper reflection dome (car roof & fender sheen!)
              float lampArc = exp(-pow((h - 0.56) * 8.5, 2.0)) * (0.45 + 0.55 * pow(max(0.0, cos(az * 2.0)), 6.0));
              col += vec3(0.95, 0.97, 1.0) * lampArc * (0.55 + 0.45 * nightFactor);
            } else {
              col = mix(uHor * 0.55, uGround * 0.38, smoothstep(0.0, -0.45, d.y));
            }
            float s = max(dot(d, normalize(uSunDir)), 0.0);
            col += uSunColor * (pow(s, 14.0) * 0.95 + pow(s, 120.0) * 3.6);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      const skyGeo = new THREE.SphereGeometry(24, 24, 16);
      this._envScene.add(new THREE.Mesh(skyGeo, envSkyMat));
    } catch {
      this._envPmrem = null;
    }
  }

  warmEnvMap(biome) {
    if (!biome) return null;
    const envKey = this.courseId === 'wangan_night' ? `${biome.id}_night` : biome.id;
    let cached = this.envMaps?.[envKey];
    if (!cached && this._envPmrem && this._envScene && this._envUniforms) {
      try {
        const vis = getStageVisual(biome.id, 0, this.courseId);
        this._envUniforms.uTop.value.setHex(vis.top);
        this._envUniforms.uUpperMid.value.setHex(vis.upperMid);
        this._envUniforms.uLowerMid.value.setHex(vis.lowerMid);
        this._envUniforms.uHor.value.setHex(vis.horizon);
        this._envUniforms.uGround.value.setHex(biome.groundColor);
        this._envUniforms.uSunColor.value.setHex(vis.sunColor);
        this._envUniforms.uSunDir.value.set(vis.sunAzim, vis.sunElev, -0.92).normalize();
        cached = this._envPmrem.fromScene(this._envScene, 0.020).texture;
        this.envMaps[envKey] = cached;
      } catch {
        cached = null;
      }
    }
    return cached;
  }

  applyEnvMap(biome) {
    if (!biome) return;
    const cached = this.warmEnvMap(biome);
    if (cached && this.scene.environment !== cached) {
      this.scene.environment = cached;
    }
  }

  enhanceVehicleReflections(group) {
    group.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) continue;
        if (m.userData?.lockEnvMap) {
          // Subtle boost on clearcoat car bodies so they catch the new overhead highway reflection streaks cleanly
          if (m.clearcoat && m.clearcoat >= 0.8 && m.envMapIntensity < 1.25) {
            m.envMapIntensity = Math.min(1.25, (m.envMapIntensity || 0.9) * 1.22);
            m.needsUpdate = true;
          }
          continue;
        }
        if (m.metalness >= 0.55 || m.transparent || m.roughness <= 0.35) {
          m.envMapIntensity = Math.max(m.envMapIntensity || 1.0, 1.32);
          m.needsUpdate = true;
        }
      }
    });
  }

  // Non-invasively apply Phase 1 procedural PBR roughnessMap/bumpMap/emissiveMap sets onto mounted stage geometry
  enhanceStageMaterials(group, stageData) {
    const t = this.textures;
    const isCanyon = stageData.biomeId === 'canyon';
    const isDesert = stageData.biomeId === 'desert';
    const isNeon = stageData.biomeId === 'neon';
    const seen = new Set();

    group.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m || seen.has(m) || !m.isMeshStandardMaterial) continue;
        if (m.map === t.asphalt && this._asphaltMats) {
          this._asphaltMats.add(m);
        }
        if (m.userData?.pbrEnhanced) continue;
        seen.add(m);

        if (m.map === t.asphalt) {
          m.roughnessMap = t.asphaltRoughness;
          m.bumpMap = t.asphaltBump;
          m.needsUpdate = true;
        } else if (m.map === t.curb) {
          m.roughnessMap = t.curbRoughness;
          m.bumpMap = t.curbBump;
          m.bumpScale = 0.05;
          m.roughness = 0.85;
          m.needsUpdate = true;
        } else if (m.map === t.sand) {
          m.roughnessMap = t.sandRoughness;
          m.bumpMap = t.sandBump;
          m.bumpScale = 0.055;
          m.roughness = 0.96;
          m.needsUpdate = true;
        } else if (m.map === t.hill || m.map === t.grass) {
          if (isCanyon) {
            m.map = t.canyonRock;
            m.roughnessMap = t.canyonRockRoughness;
            m.bumpMap = t.canyonRockBump;
            m.bumpScale = 0.075;
          } else if (isDesert) {
            m.map = t.sand;
            m.roughnessMap = t.sandRoughness;
            m.bumpMap = t.sandBump;
            m.bumpScale = 0.065;
          } else {
            m.roughnessMap = t.hillRoughness;
            m.bumpMap = t.hillBump;
            m.bumpScale = 0.05;
          }
          m.roughness = 0.96;
          m.needsUpdate = true;
        } else if (m.map?.userData?.isBillboard && m.map.userData.emissiveMap) {
          m.emissive = new THREE.Color(0xffffff);
          m.emissiveMap = m.map.userData.emissiveMap;
          m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, isNeon || isDesert ? 1.25 : 0.55);
          m.roughness = 0.45;
          m.needsUpdate = true;
        }
      }
    });
    this.updateRoadAppearance();
  }

  disposeStageExtras(group) {
    group.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m?.emissiveMap && m.emissiveMap.userData?.shared === false) {
          m.emissiveMap.dispose();
        }
      }
    });
  }

  bindDom() {
    const id = (s) => document.getElementById(s);
    const mapEdges = {};
    for (const [, , eid] of ROUTE_EDGE_IDS) mapEdges[eid] = id(eid);
    const mapEdgesHkWest = {};
    for (const [, , eid] of ROUTE_EDGE_IDS_HKW) mapEdgesHkWest[eid] = id(eid);
    return {
      hudTop: id('hud-top'),
      hudBottom: id('hud-bottom'),
      hudTotalTime: id('hud-total-time'),
      hudNextStage: id('hud-next-stage'),
      hudNextStageName: id('hud-next-stage-name'),
      hudScore: id('hud-score'),
      hudCombo: id('hud-combo'),
      hudStatusBadge: id('hud-status-badge'),
      checkpointBanner: id('checkpoint-banner'),
      checkpointExtend: id('checkpoint-extend'),
      checkpointSplit: id('checkpoint-split'),
      passStack: id('pass-stack'),
      hudTime: id('hud-time'),
      timerPlate: id('timer-plate'),
      hudStageLabel: id('hud-stage-label'),
      hudDistLabel: id('hud-dist-label'),
      hudProgressFill: id('hud-progress-fill'),
      hudProgressCar: id('hud-progress-car'),
      hudRadioName: id('hud-radio-name'),
      btnRadio: id('btn-radio'),
      btnCam: id('btn-cam'),
      btnCrt: id('btn-crt'),
      btnCrtTitle: id('btn-crt-title'),
      btnCrtPause: id('btn-crt-pause'),
      btnFullscreen: id('btn-fullscreen'),
      iconFsEnter: id('icon-fs-enter'),
      iconFsExit: id('icon-fs-exit'),
      btnTitleFs: id('btn-title-fs'),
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
      mapPlayerWangan: id('map-player-wangan'),
      mapPlayerHk: id('map-player-hk'),
      mapPlayerHkWest: id('map-player-hkw'),
      routeSvgCoastal: id('route-svg'),
      routeSvgWangan: id('route-svg-wangan'),
      routeSvgHk: id('route-svg-hk'),
      routeSvgHkWest: id('route-svg-hkw'),
      mapEdges,
      mapEdgesHkWest,
      mapNodes: {
        beach: id('map-beach'),
        canyon: id('map-canyon'),
        riviera: id('map-riviera'),
        alpine: id('map-alpine'),
        cliffside: id('map-cliffside'),
        causeway: id('map-causeway'),
        desert: id('map-desert'),
        viaduct: id('map-viaduct'),
        neon: id('map-neon'),
        tokyo_c1: id('map-tokyo_c1'),
        shibuya: id('map-shibuya'),
        tokyo_tower: id('map-tokyo_tower'),
        airport: id('map-airport'),
        factory: id('map-factory'),
        harbor_tunnel: id('map-harbor_tunnel'),
        daikoku: id('map-daikoku'),
        tokyo_port: id('map-tokyo_port'),
        hk_mongkok: id('map-hk_mongkok'),
        hk_tst: id('map-hk_tst'),
        hk_cht: id('map-hk_cht'),
        hk_cwb: id('map-hk_cwb'),
        hk_iec: id('map-hk_iec'),
        hk_taikoo: id('map-hk_taikoo'),
      },
      mapNodesHkWest: {
        hk_lantau: id('map-hkw-hk_lantau'),
        hk_tsingyi: id('map-hkw-hk_tsingyi'),
        hk_route3: id('map-hkw-hk_route3'),
        hk_whc: id('map-hkw-hk_whc'),
        hk_sheungwan: id('map-hkw-hk_sheungwan'),
        hk_cwb_tunnel: id('map-hkw-hk_cwb_tunnel'),
        hk_taikoo: id('map-hkw-hk_taikoo'),
      },
      hudGear: id('hud-gear'),
      gearSegments: Array.from(document.querySelectorAll('#gear-bar .gear-seg')),
      mobGearSegments: Array.from(document.querySelectorAll('#mob-gear-bar .mob-gear-dot')),
      hudNeedle: id('hud-needle'),
      hudRpmArc: id('hud-rpm-arc'),
      tachIceFace: id('tach-ice-face'),
      tachEvFace: id('tach-ev-face'),
      hudEvRpmNum: id('hud-ev-rpm-num'),
      hudBoostArc: id('hud-boost-arc'),
      hudBoostFill: id('hud-boost-fill'),
      hudTurboLabel: id('hud-turbo-label'),
      hudTurboState: id('hud-turbo-state'),
      hudSpeed: id('hud-speed'),
      mobGear: id('mob-gear'),
      mobSpeed: id('mob-speed'),
      mobRpmFill: id('mob-rpm-fill'),
      mobBoostFill: id('mob-boost-fill'),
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
      resSplits: id('res-splits'),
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
      tcAuto: id('tc-auto'),
      touchSteerPad: id('touch-steer-pad'),
      touchSteerSlider: id('touch-steer-slider'),
      steerSliderTrack: id('steer-slider-track'),
      steerSliderPuck: id('steer-slider-puck'),
      btnSteerTitle: id('btn-steer-title'),
      btnSteerPause: id('btn-steer-pause'),
      titleKicker: id('title-kicker'),
      titleTagline: id('title-tagline'),
      btnSettingsTitle: id('btn-settings-title'),
      titleSettingsDrawer: id('title-settings-drawer'),
      courseBtns: Array.from(document.querySelectorAll('.course-btn')),
      modeBtns: Array.from(document.querySelectorAll('.mode-btn')),
      carBtns: Array.from(document.querySelectorAll('.car-btn')),
      carSpecLine: id('car-spec-line'),
      gearBar: id('gear-bar'),
      mobGearBar: id('mob-gear-bar'),
      hudGearLabel: id('hud-gear-label') || document.querySelector('.gear-row .mini-label'),
      evPowerWrap: id('ev-power-wrap'),
      evRegenFill: id('ev-regen-fill'),
      evPowerFill: id('ev-power-fill'),
      evStateLabel: id('ev-state-label'),
      mobEvBar: id('mob-ev-bar'),
      mobEvRegenFill: id('mob-ev-regen-fill'),
      mobEvPowerFill: id('mob-ev-power-fill'),
      trafficBtns: Array.from(document.querySelectorAll('.traffic-btn')),
      qualityBtns: Array.from(document.querySelectorAll('.quality-btn')),
      resBtns: Array.from(document.querySelectorAll('.res-btn')),
      btnPostFxTitle: id('btn-postfx-title'),
      btnPostFxPause: id('btn-postfx-pause'),
      btnFpsTitle: id('btn-fps-title'),
      btnFpsPause: id('btn-fps-pause'),
      fpsBadge: id('fps-badge'),
      fpsValue: id('fps-value'),
      roadToneBtns: Array.from(document.querySelectorAll('.road-tone-btn')),
      roadSheenBtns: Array.from(document.querySelectorAll('.road-sheen-btn')),
      lightExpTitle: id('light-exp-title'),
      lightExpTitleVal: id('light-exp-title-val'),
      lightExpPause: id('light-exp-pause'),
      lightExpPauseVal: id('light-exp-pause-val'),
      volBgmTitle: id('vol-bgm-title'),
      volBgmTitleVal: id('vol-bgm-title-val'),
      volSfxTitle: id('vol-sfx-title'),
      volSfxTitleVal: id('vol-sfx-title-val'),
      volBgmPause: id('vol-bgm-pause'),
      volBgmPauseVal: id('vol-bgm-pause-val'),
      volSfxPause: id('vol-sfx-pause'),
      volSfxPauseVal: id('vol-sfx-pause-val'),
      btnDismissRotate: id('btn-dismiss-rotate'),
      titleGameHeading: id('title-game-heading'),
      pauseModalHeading: id('pause-modal-heading'),
      devPanelTitle: id('dev-stage-panel-title'),
      devPanelPause: id('dev-stage-panel-pause'),
      devGridTitle: id('dev-stage-grid-title'),
      devGridPause: id('dev-stage-grid-pause'),
      devSpawnBtns: Array.from(document.querySelectorAll('.dev-spawn-btn')),
      devHideBtns: Array.from(document.querySelectorAll('.dev-stage-hide')),
    };
  }

  _createBillboardPool(maxCount, texture, blending) {
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    geo.setIndex(base.getIndex());
    geo.instanceCount = maxCount;
    base.dispose();

    const centers = new Float32Array(maxCount * 3);
    const scaleAlpha = new Float32Array(maxCount * 2);
    const tints = new Float32Array(maxCount * 3);
    const centerAttr = new THREE.InstancedBufferAttribute(centers, 3);
    const scaleAlphaAttr = new THREE.InstancedBufferAttribute(scaleAlpha, 2);
    const tintAttr = new THREE.InstancedBufferAttribute(tints, 3);
    centerAttr.setUsage(THREE.DynamicDrawUsage);
    scaleAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    tintAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCenter', centerAttr);
    geo.setAttribute('aScaleAlpha', scaleAlphaAttr);
    geo.setAttribute('aTint', tintAttr);

    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture } },
      vertexShader: `
        attribute vec3 aCenter;
        attribute vec2 aScaleAlpha;
        attribute vec3 aTint;
        varying vec2 vUv;
        varying vec3 vTint;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vTint = aTint;
          vAlpha = aScaleAlpha.y;
          if (aScaleAlpha.y <= 0.001 || aScaleAlpha.x <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 worldPos = aCenter + (camRight * position.x + camUp * position.y) * aScaleAlpha.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying vec3 vTint;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          float a = tex.a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(tex.rgb * vTint, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
      blending,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = blending === THREE.AdditiveBlending ? 12 : 10;
    this.particleGroup.add(mesh);

    const slots = [];
    for (let i = 0; i < maxCount; i++) {
      slots.push({
        active: false,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.5,
        sz: 1, grow: 1,
        baseAlpha: 0.5,
        type: 'smoke',
      });
    }
    return {
      maxCount,
      mesh,
      centers,
      scaleAlpha,
      tints,
      centerAttr,
      scaleAlphaAttr,
      tintAttr,
      slots,
      cursor: 0,
      dirty: false,
    };
  }

  initParticlePool() {
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
    // 2 total draw calls for ALL smoke/sand/dark_smoke + spark/cyan_spark/ember/firework particles!
    this.smokePool = this._createBillboardPool(320, this.textures.smoke, THREE.NormalBlending);
    this.sparkPool = this._createBillboardPool(240, this.textures.glow, THREE.AdditiveBlending);
    this.particles = [...this.smokePool.slots, ...this.sparkPool.slots];
  }

  spawnParticle(wx, wy, wz, type = 'smoke', vx = 0, vy = 1.2, vz = 0, sz = 0.8) {
    const pRate = this.qualityPreset?.particleRate ?? 1.0;
    if (pRate < 0.99 && type !== 'firework' && type !== 'ember' && Math.random() > pRate) return;
    const isAdditive = type === 'spark' || type === 'cyan_spark' || type === 'firework' || type === 'ember';
    const pool = isAdditive ? this.sparkPool : this.smokePool;
    const idx = pool.cursor;
    pool.cursor = (idx + 1) % pool.maxCount;
    const p = pool.slots[idx];

    p.active = true;
    p.type = type;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife =
      type === 'spark' || type === 'cyan_spark' || type === 'ember' ? 0.34
      : type === 'firework' ? 0.95
      : type === 'dark_smoke' ? 0.95
      : type === 'smoke' ? 1.18
      : 0.62;
    p.sz = sz;
    p.grow = type === 'smoke' ? 2.75 : type === 'dark_smoke' ? 2.45 : type === 'sand' ? 2.2 : 0.24;
    p.baseAlpha = type === 'dark_smoke' ? 0.56 : type === 'smoke' ? 0.48 : 0.94;

    const hex =
      type === 'spark' ? 0xffa832
      : type === 'cyan_spark' ? 0x5ef0ff
      : type === 'ember' ? 0xffe596
      : type === 'sand' ? 0xebc682
      : type === 'dark_smoke' ? 0x363a42
      : type === 'firework' ? 0xff5b3e
      : 0xffffff;
    this._tmpColor.setHex(hex);
    const i3 = idx * 3;
    const i2 = idx * 2;
    pool.centers[i3] = wx;
    pool.centers[i3 + 1] = wy;
    pool.centers[i3 + 2] = wz;
    pool.scaleAlpha[i2] = sz;
    pool.scaleAlpha[i2 + 1] = p.baseAlpha;
    pool.tints[i3] = this._tmpColor.r;
    pool.tints[i3 + 1] = this._tmpColor.g;
    pool.tints[i3 + 2] = this._tmpColor.b;
    pool.dirty = true;
  }

  initSkidMarks() {
    this.maxSkids = 900;
    this.skidWrite = 0;
    this.skidLife = 10.0;
    this.skidFadeStart = 6.0;
    this.skidAges = new Float32Array(this.maxSkids);
    this.skidAges.fill(-1);
    this.skidBasePos = new Float32Array(this.maxSkids * 3);
    this.skidBasis = new Float32Array(this.maxSkids * 9);
    this.skidWidth = new Float32Array(this.maxSkids);
    this.skidLen = new Float32Array(this.maxSkids);

    this.skidGroup = new THREE.Group();
    this.scene.add(this.skidGroup);
    // Unit quad in XZ plane using procedural vulcanized rubber tread texture
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.textures.tireTrack || null,
      transparent: true,
      opacity: 0.72,
      alphaTest: 0.02,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.skidMesh = new THREE.InstancedMesh(geo, mat, this.maxSkids);
    this._tmpColor.setHex(0x0c0e14);
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, this._mZero);
      this.skidMesh.setColorAt(i, this._tmpColor);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    this.skidMesh.frustumCulled = false;
    this.skidGroup.add(this.skidMesh);
    this.prevSkidL = new THREE.Vector3();
    this.prevSkidR = new THREE.Vector3();
    this.prevSkidFL = new THREE.Vector3();
    this.prevSkidFR = new THREE.Vector3();
    this.hasPrevSkid = false;
    this.hasPrevFrontSkid = false;
  }

  stampSkidSegment(prevPt, currPt, width = 0.34, colorHex = 0x0c0e14) {
    const dx = currPt.x - prevPt.x;
    const dy = currPt.y - prevPt.y;
    const dz = currPt.z - prevPt.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.08 || len > 24.0) return;

    const fwd = this._v4.set(dx, dy, dz).divideScalar(len);
    const right = this._v5.crossVectors(this._upVec, fwd);
    if (right.lengthSq() < 1e-5) return;
    right.normalize();
    const realUp = this._v6.crossVectors(fwd, right).normalize();

    const mx = (prevPt.x + currPt.x) * 0.5;
    const my = (prevPt.y + currPt.y) * 0.5 + 0.025;
    const mz = (prevPt.z + currPt.z) * 0.5;
    const segLen = len + 0.14;

    const idx = this.skidWrite;
    const b3 = idx * 3;
    const b9 = idx * 9;
    this.skidAges[idx] = 0;
    this.skidBasePos[b3] = mx;
    this.skidBasePos[b3 + 1] = my;
    this.skidBasePos[b3 + 2] = mz;
    this.skidBasis[b9] = right.x;
    this.skidBasis[b9 + 1] = right.y;
    this.skidBasis[b9 + 2] = right.z;
    this.skidBasis[b9 + 3] = realUp.x;
    this.skidBasis[b9 + 4] = realUp.y;
    this.skidBasis[b9 + 5] = realUp.z;
    this.skidBasis[b9 + 6] = fwd.x;
    this.skidBasis[b9 + 7] = fwd.y;
    this.skidBasis[b9 + 8] = fwd.z;
    this.skidWidth[idx] = width;
    this.skidLen[idx] = segLen;

    right.multiplyScalar(width);
    fwd.multiplyScalar(segLen);
    this._m0.makeBasis(right, realUp, fwd);
    this._m0.setPosition(mx, my, mz);
    this.skidMesh.setMatrixAt(idx, this._m0);
    this._tmpColor.setHex(colorHex);
    this.skidMesh.setColorAt(idx, this._tmpColor);
    this.skidWrite = (idx + 1) % this.maxSkids;
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
  }

  updateSkidMarks(dt) {
    let dirty = false;
    const life = this.skidLife;
    const fadeStart = this.skidFadeStart;
    const fadeSpan = life - fadeStart;
    for (let i = 0; i < this.maxSkids; i++) {
      const age = this.skidAges[i];
      if (age < 0) continue;
      const nextAge = age + dt;
      if (nextAge >= life) {
        this.skidAges[i] = -1;
        this.skidMesh.setMatrixAt(i, this._mZero);
        dirty = true;
        continue;
      }
      this.skidAges[i] = nextAge;
      if (nextAge > fadeStart) {
        const fade = Math.max(0, 1 - (nextAge - fadeStart) / fadeSpan);
        const w = this.skidWidth[i] * fade;
        const l = this.skidLen[i];
        const b3 = i * 3;
        const b9 = i * 9;
        this._v5.set(this.skidBasis[b9] * w, this.skidBasis[b9 + 1] * w, this.skidBasis[b9 + 2] * w);
        this._v6.set(this.skidBasis[b9 + 3], this.skidBasis[b9 + 4], this.skidBasis[b9 + 5]);
        this._v4.set(this.skidBasis[b9 + 6] * l, this.skidBasis[b9 + 7] * l, this.skidBasis[b9 + 8] * l);
        this._m0.makeBasis(this._v5, this._v6, this._v4);
        this._m0.setPosition(this.skidBasePos[b3], this.skidBasePos[b3 + 1], this.skidBasePos[b3 + 2]);
        this.skidMesh.setMatrixAt(i, this._m0);
        dirty = true;
      }
    }
    if (dirty) this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  clearSkidMarks() {
    this.skidAges.fill(-1);
    for (let i = 0; i < this.maxSkids; i++) this.skidMesh.setMatrixAt(i, this._mZero);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.hasPrevSkid = false;
    this.hasPrevFrontSkid = false;
  }

  initSlipstreamRibbons() {
    this.slipGroup = new THREE.Group();
    this.slipGroup.visible = false;

    const stripGeo = new THREE.PlaneGeometry(0.24, 3.6);
    stripGeo.rotateX(-Math.PI / 2);
    this.slipStrips = [];
    // 12 contoured airflow ribbons wrapping fenders, hood shoulders & roofline
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2); // 0..5
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.slipStreak || this.textures.glow,
        color: i % 4 < 2 ? 0xe8fbff : 0x6ddcff,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const strip = new THREE.Mesh(stripGeo, mat);
      const isRoof = tier >= 4;
      strip.position.set(
        isRoof ? side * (0.42 + (tier - 4) * 0.34) : side * (1.06 + tier * 0.14),
        isRoof ? 1.24 + (tier - 4) * 0.18 : 0.36 + (tier % 2) * 0.34,
        -2.6
      );
      strip.rotation.z = isRoof ? side * 0.08 : side * (0.28 + (tier % 2) * 0.35);
      this.slipGroup.add(strip);
      this.slipStrips.push({ mesh: strip, phase: (tier / 6) + (side > 0 ? 0.08 : 0), side, tier, isRoof });
    }

    const arcGeo = new THREE.TorusGeometry(1.65, 0.042, 6, 24, Math.PI * 1.15);
    arcGeo.rotateZ(-Math.PI * 0.075);
    this.slipRings = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0x7ceeff : 0xdff8ff,
        transparent: true,
        opacity: 0.30,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(arcGeo, mat);
      ring.position.set(0, 0.34, -3.4 - i * 1.4);
      this.slipGroup.add(ring);
      this.slipRings.push(ring);
    }
    this.player.group.add(this.slipGroup);

    // World-space aerodynamic wake tether filaments linking the drafted lead car straight into our front fenders!
    this.slipWakeGroup = new THREE.Group();
    this.slipWakeGroup.visible = false;
    const wakeGeo = new THREE.PlaneGeometry(0.34, 1.0);
    wakeGeo.rotateX(-Math.PI / 2);
    this.slipWakeFilaments = [];
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.slipStreak || this.textures.glow,
        color: i === 0 ? 0xaef0ff : 0xdaf8ff,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const m = new THREE.Mesh(wakeGeo, mat);
      m.frustumCulled = false;
      this.slipWakeGroup.add(m);
      this.slipWakeFilaments.push(m);
    }
    this.scene.add(this.slipWakeGroup);
  }

  initSpeedLines() {
    this.speedLinesGroup = new THREE.Group();
    this.speedLinesGroup.visible = false;
    this.speedLines = [];
    const geo = new THREE.PlaneGeometry(0.032, 1.15);
    const count = 32;
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.slipStreak || this.textures.glow,
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.speedLinesMesh = new THREE.InstancedMesh(geo, mat, count);
    this.speedLinesMesh.renderOrder = 50;
    this.speedLinesMesh.frustumCulled = false;
    this._tmpColor.setHex(0xfff4d4);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + ((i % 3) - 1) * 0.06;
      const baseR = 1.16 + (i % 4) * 0.16;
      this.speedLinesMesh.setMatrixAt(i, this._mZero);
      this.speedLinesMesh.setColorAt(i, this._tmpColor);
      this.speedLines.push({ angle, baseR, phase: (i * 0.37) % 1, isCyan: i % 3 === 0 });
    }
    this.speedLinesMesh.instanceMatrix.needsUpdate = true;
    if (this.speedLinesMesh.instanceColor) this.speedLinesMesh.instanceColor.needsUpdate = true;
    this.speedLinesGroup.add(this.speedLinesMesh);
    this.camera.add(this.speedLinesGroup);
  }

  updateSpeedLines(dt) {
    const kmh = this.physics.speed * MS_TO_KMH;
    const boosting = this.physics.boostTimer > 0;
    const slipAmt = this.physics.slipstream || 0;
    const active = this.mode === 'playing' && (kmh > 215 || boosting || slipAmt > 0.25);
    if (!active) {
      this.speedLinesGroup.visible = false;
      return;
    }
    this.speedLinesGroup.visible = true;
    const baseInt = clamp((kmh - 215) / 95, 0, 1);
    const intensity = Math.min(1, baseInt + (boosting ? 0.55 : 0) + slipAmt * 0.35);
    const rate = boosting ? 5.8 : slipAmt > 0.25 ? 4.4 : 3.2;
    const aspect = clamp(this.camera.aspect || 1.77, 0.65, 2.2);
    this.speedLinesMesh.material.opacity = boosting ? 0.58 : slipAmt > 0.25 ? 0.48 : 0.34;
    const q = this._qTmp || (this._qTmp = new THREE.Quaternion());
    const zAxis = this._zAxis || (this._zAxis = new THREE.Vector3(0, 0, 1));
    const useCyan = boosting || slipAmt > 0.28;
    for (let i = 0; i < this.speedLines.length; i++) {
      const sl = this.speedLines[i];
      sl.phase = (sl.phase + dt * rate) % 1;
      const pulse = Math.sin(sl.phase * Math.PI);
      const r = sl.baseR + sl.phase * 0.58;
      this._v4.set(
        Math.cos(sl.angle) * r * (aspect * 0.72),
        Math.sin(sl.angle) * r * 0.85,
        -2.35
      );
      q.setFromAxisAngle(zAxis, sl.angle - Math.PI * 0.5);
      const lenScale = (0.65 + intensity * 1.25) * (0.4 + pulse * 0.8);
      this._v5.set((0.8 + intensity * 0.5) * pulse, lenScale, 1);
      this._m0.compose(this._v4, q, this._v5);
      this.speedLinesMesh.setMatrixAt(i, this._m0);
      this._tmpColor.setHex(useCyan && (sl.isCyan || i % 2 === 0) ? 0x7ceeff : 0xfff4d4);
      this.speedLinesMesh.setColorAt(i, this._tmpColor);
    }
    this.speedLinesMesh.instanceMatrix.needsUpdate = true;
    if (this.speedLinesMesh.instanceColor) this.speedLinesMesh.instanceColor.needsUpdate = true;
  }

  initPassFlash() {
    const geo = new THREE.PlaneGeometry(0.45, 4.2);
    geo.rotateX(-Math.PI / 2);
    geo.rotateZ(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.slipStreak || this.textures.glow,
      color: 0xbff5ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.passFlashMesh = new THREE.Mesh(geo, mat);
    this.passFlashMesh.visible = false;
    this.player.group.add(this.passFlashMesh);
  }

  // ==================== COURSE & STAGE LIFECYCLE ====================
  _disposeSingleObject(child) {
    if (child.geometry && !child.geometry.userData?.shared) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (let mIdx = 0; mIdx < mats.length; mIdx++) {
        const m = mats[mIdx];
        if (!m) continue;
        if (m.emissiveMap && m.emissiveMap.userData?.shared === false) {
          m.emissiveMap.dispose();
        }
        if (m.userData?.shared) continue;
        if (m.map && m.map.userData?.shared === false) {
          m.map.dispose();
        }
        m.dispose();
      }
    }
  }

  _enqueueDisposeTree(group) {
    group.traverse((child) => {
      if (child.geometry || child.material) this._disposeQueue.push(child);
    });
  }

  clearCourseMeshes() {
    // Cancel & dispose any in-flight incremental builds or warming queues so nothing leaks or mounts late
    for (const q of this._stageBuildJobs) {
      const partial = q.job?.getResult?.()?.group;
      if (partial) {
        this.disposeStageExtras(partial);
        disposeObjectTree(THREE, partial);
      }
    }
    this._stageBuildJobs = [];
    for (const w of this._gpuWarmQueue) {
      this.disposeStageExtras(w.group);
      disposeObjectTree(THREE, w.group);
    }
    this._gpuWarmQueue = [];
    while (this._disposeQueue.length > 0) {
      this._disposeSingleObject(this._disposeQueue.pop());
    }

    for (const sg of this.stageGroups) {
      this.scene.remove(sg.group);
      this.disposeStageExtras(sg.group);
      disposeObjectTree(THREE, sg.group);
    }
    this.stageGroups = [];
    for (const t of this.trafficPool) {
      this.scene.remove(t.mesh.group);
      disposeObjectTree(THREE, t.mesh.group);
    }
    this.trafficPool = [];
    this.traffic = [];
    if (this.slipWakeGroup) this.slipWakeGroup.visible = false;
    for (const pool of [this.smokePool, this.sparkPool]) {
      if (!pool) continue;
      for (let i = 0; i < pool.maxCount; i++) {
        pool.slots[i].active = false;
        pool.scaleAlpha[i * 2 + 1] = 0;
      }
      pool.scaleAlphaAttr.needsUpdate = true;
      pool.dirty = false;
    }
    this.clearSkidMarks();
  }

  initCourse(biomeId, initialStageIndex = 0, historyOverride = null) {
    this.clearCourseMeshes();
    this.course = new RoadCourse(biomeId, this.isPreviewOnly, initialStageIndex);
    this.routeHistory = historyOverride ? [...historyOverride] : [biomeId];
    this.mountStage(this.course.stages[0]);
    this.spawnTraffic(this.getEffectiveTrafficCount());
    this.forkAnnounced = false;
    this.checkpointCrossedFor = initialStageIndex;
    this.preCheckpointDingedFor = -1;
    this.lastPreCheckpointStage = -1;
    this.stageStartElapsed = 0;
    this.stageSplits = [];
    this.nextStagePending = null;
    this.cpBannerTimer = 0;
    this._wasInTunnelBore = false;
    if (this.renderer?.shadowMap) this.renderer.shadowMap.needsUpdate = true;
    if (this.ui.hudNextStage) this.ui.hudNextStage.classList.add('hidden');
    if (this.ui.checkpointBanner) this.ui.checkpointBanner.classList.add('hidden');
    if (this.ui.passStack) this.ui.passStack.innerHTML = '';
    this.updateRouteMap();
  }

  _collectWarmTargets(group) {
    const texSet = new Set();
    const texturesToUpload = [];
    const meshesToCompile = [];
    const matSeen = new Set();
    group.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      let needsCompile = false;
      for (const m of mats) {
        if (!m) continue;
        const maps = [m.map, m.emissiveMap, m.roughnessMap, m.bumpMap];
        for (const t of maps) {
          if (t && !this._uploadedTextures.has(t) && !texSet.has(t)) {
            texSet.add(t);
            texturesToUpload.push(t);
          }
        }
        if (!this._compiledMaterials.has(m) && !matSeen.has(m)) {
          matSeen.add(m);
          needsCompile = true;
        }
      }
      if (needsCompile) meshesToCompile.push(child);
    });
    return { texturesToUpload, meshesToCompile };
  }

  queueStageBuild(stageData, previewSide = null) {
    if (!stageData) return;
    const match = (x) => x.stageData?.stageIndex === stageData.stageIndex || x.stageIndex === stageData.stageIndex;
    if (this.stageGroups.some((sg) => sg.stageIndex === stageData.stageIndex && sg.previewSide === previewSide)) return;
    if (this._stageBuildJobs.some((q) => match(q) && q.previewSide === previewSide)) return;
    if (this._gpuWarmQueue.some((w) => match(w) && w.previewSide === previewSide)) return;
    const job = createStageBuildJob(THREE, stageData, this.textures, {
      wanganNight: this.courseId === 'wangan_night',
    });
    this._stageBuildJobs.push({ stageData, previewSide, job });
  }

  stepBackgroundStreaming() {
    // One budgeted slice per frame so frame times stay locked <8.3ms at 120fps!
    if (this._stageBuildJobs.length > 0) {
      const q = this._stageBuildJobs[0];
      const done = q.job.step(2.4);
      if (done) {
        this._stageBuildJobs.shift();
        const { group, animated, stubs } = q.job.getResult();
        this.enhanceStageMaterials(group, q.stageData);
        group.visible = false;
        const { texturesToUpload, meshesToCompile } = this._collectWarmTargets(group);
        this._gpuWarmQueue.push({
          stageData: q.stageData,
          previewSide: q.previewSide,
          group,
          animated,
          stubs,
          envWarmed: false,
          texturesToUpload,
          texIdx: 0,
          meshesToCompile,
          compileIdx: 0,
        });
      }
      return;
    }

    if (this._gpuWarmQueue.length > 0) {
      const w = this._gpuWarmQueue[0];
      if (!w.envWarmed) {
        this.warmEnvMap(w.stageData.biome);
        w.envWarmed = true;
        return;
      }
      if (w.texIdx < w.texturesToUpload.length) {
        const end = Math.min(w.texturesToUpload.length, w.texIdx + 2);
        for (let i = w.texIdx; i < end; i++) {
          const tex = w.texturesToUpload[i];
          try {
            this.renderer.initTexture?.(tex);
          } catch {}
          this._uploadedTextures.add(tex);
        }
        w.texIdx = end;
        return;
      }
      if (w.compileIdx < w.meshesToCompile.length) {
        const end = Math.min(w.meshesToCompile.length, w.compileIdx + 3);
        for (let i = w.compileIdx; i < end; i++) {
          const mesh = w.meshesToCompile[i];
          try {
            this.renderer.compile?.(mesh, this.camera, this.scene);
          } catch {}
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) if (m) this._compiledMaterials.add(m);
        }
        w.compileIdx = end;
        return;
      }
      this._gpuWarmQueue.shift();
      w.group.visible = w.previewSide === null;
      this.scene.add(w.group);
      this.stageGroups.push({
        stageIndex: w.stageData.stageIndex,
        previewSide: w.previewSide,
        group: w.group,
        animated: w.animated,
        stubs: w.stubs,
        startGlobalS: w.stageData.startGlobalS,
        endGlobalS: w.stageData.endGlobalS,
        discardAfterS: null,
      });
      return;
    }

    if (this._disposeQueue.length > 0) {
      const count = Math.min(30, this._disposeQueue.length);
      for (let i = 0; i < count; i++) {
        this._disposeSingleObject(this._disposeQueue.pop());
      }
    }
  }

  flushQueuedStage(stageIndex, previewSide) {
    const existing = this.stageGroups.find(
      (sg) => sg.stageIndex === stageIndex && sg.previewSide === previewSide
    );
    if (existing) return existing;

    const jobIdx = this._stageBuildJobs.findIndex(
      (q) => q.stageData.stageIndex === stageIndex && q.previewSide === previewSide
    );
    if (jobIdx >= 0) {
      const q = this._stageBuildJobs.splice(jobIdx, 1)[0];
      while (!q.job.isDone()) q.job.step(Infinity);
      const { group, animated, stubs } = q.job.getResult();
      this.enhanceStageMaterials(group, q.stageData);
      group.visible = previewSide === null;
      this.scene.add(group);
      const entry = {
        stageIndex: q.stageData.stageIndex,
        previewSide,
        group,
        animated,
        stubs,
        startGlobalS: q.stageData.startGlobalS,
        endGlobalS: q.stageData.endGlobalS,
        discardAfterS: null,
      };
      this.stageGroups.push(entry);
      return entry;
    }

    const warmIdx = this._gpuWarmQueue.findIndex(
      (w) => w.stageData.stageIndex === stageIndex && w.previewSide === previewSide
    );
    if (warmIdx >= 0) {
      const w = this._gpuWarmQueue.splice(warmIdx, 1)[0];
      w.group.visible = previewSide === null;
      this.scene.add(w.group);
      const entry = {
        stageIndex: w.stageData.stageIndex,
        previewSide,
        group: w.group,
        animated: w.animated,
        stubs: w.stubs,
        startGlobalS: w.stageData.startGlobalS,
        endGlobalS: w.stageData.endGlobalS,
        discardAfterS: null,
      };
      this.stageGroups.push(entry);
      return entry;
    }
    return null;
  }

  _cancelQueuedStage(stageIndex, previewSide) {
    const jobIdx = this._stageBuildJobs.findIndex(
      (q) => q.stageData.stageIndex === stageIndex && q.previewSide === previewSide
    );
    if (jobIdx >= 0) {
      const q = this._stageBuildJobs.splice(jobIdx, 1)[0];
      const partial = q.job?.getResult?.()?.group;
      if (partial) this._enqueueDisposeTree(partial);
    }
    const warmIdx = this._gpuWarmQueue.findIndex(
      (w) => w.stageData.stageIndex === stageIndex && w.previewSide === previewSide
    );
    if (warmIdx >= 0) {
      const w = this._gpuWarmQueue.splice(warmIdx, 1)[0];
      this._enqueueDisposeTree(w.group);
    }
  }

  mountStage(stageData, previewSide = null) {
    const existing = this.stageGroups.find(
      (sg) => sg.stageIndex === stageData.stageIndex && sg.previewSide === previewSide
    );
    if (existing) return existing;

    const flushed = this.flushQueuedStage(stageData.stageIndex, previewSide);
    if (flushed) return flushed;

    const { group, animated, stubs } = buildStageGroup(THREE, stageData, this.textures, {
      wanganNight: this.courseId === 'wangan_night',
    });
    this.enhanceStageMaterials(group, stageData);
    if (previewSide !== null) {
      group.visible = false;
    }
    this.scene.add(group);
    const entry = {
      stageIndex: stageData.stageIndex,
      previewSide,
      group,
      animated,
      stubs,
      startGlobalS: stageData.startGlobalS,
      endGlobalS: stageData.endGlobalS,
      discardAfterS: null,
    };
    this.stageGroups.push(entry);
    return entry;
  }

  ensurePreviewMounted(stageIndex, side) {
    const previewData = this.course.ensurePreviewStage(stageIndex, side);
    if (!previewData) return null;
    this.queueStageBuild(previewData, side);
    return this.stageGroups.find(
      (sg) => sg.stageIndex === previewData.stageIndex && sg.previewSide === side
    ) || null;
  }

  getTrafficPreset() {
    return TRAFFIC_PRESETS[this.trafficDensity] || TRAFFIC_PRESETS.MID;
  }

  getEffectiveTrafficCount() {
    const presetCount = this.getTrafficPreset().count;
    const cap = this.qualityPreset?.trafficCap ?? MAX_TRAFFIC_POOL;
    return Math.min(presetCount, cap);
  }

  getTrafficDensityMult() {
    return this.getTrafficPreset().mult;
  }

  _placeTrafficCarSafe(car, baseS, lanes, existingCars) {
    let candS = baseS;
    let chosenLane = Math.floor(Math.random() * lanes.length);
    let placed = false;
    for (let attempt = 0; attempt < 6 && !placed; attempt++) {
      const tryS = baseS + attempt * 28;
      const startIdx = Math.floor(Math.random() * lanes.length);
      for (let k = 0; k < lanes.length; k++) {
        const li = (startIdx + k) % lanes.length;
        if (this.physics._lanePlacementSafe(existingCars, car, tryS, li, null, lanes)) {
          candS = tryS;
          chosenLane = li;
          placed = true;
          break;
        }
      }
    }
    const lane = lanes[chosenLane];
    car.s = candS;
    car.d = lane;
    car.targetD = lane;
    car.previewBranch = null;
    car.nearMissAwarded = false;
  }

  spawnTraffic(activeCount = BASE_TRAFFIC_COUNT) {
    const lanes = [-6.4, -2.15, 2.15, 6.4];
    const poolTarget = Math.max(MAX_TRAFFIC_POOL, activeCount);
    const spacing = Math.max(18, Math.round(28 / Math.sqrt(this.getTrafficDensityMult())));
    const specs = (this.courseId === 'hongkong' || this.courseId === 'hongkong_west') ? HK_TRAFFIC_SPECS : TRAFFIC_SPECS;
    for (let i = 0; i < poolTarget; i++) {
      const spec = specs[i % specs.length];
      const mesh = createTrafficCar(THREE, this.textures, spec.variant, spec.color, i);
      this.enhanceVehicleReflections(mesh.group);
      this.scene.add(mesh.group);
      const minSpd = spec.minSpd ?? 24;
      const maxSpd = spec.maxSpd ?? 44;
      const spd = minSpd + Math.random() * (maxSpd - minSpd);
      const car = {
        mesh,
        variant: spec.variant,
        halfLen: mesh.halfLen || 2.2,
        halfWid: mesh.halfWid || 0.96,
        s: 65 + i * spacing + Math.random() * 14,
        d: lanes[i % lanes.length],
        targetD: lanes[i % lanes.length],
        speed: spd,
        baseSpeed: spd,
        previewBranch: null,
        nearMissAwarded: false,
      };
      this.trafficPool.push(car);
      if (i < activeCount) {
        this._placeTrafficCarSafe(car, 65 + i * spacing + Math.random() * 14, lanes, this.traffic);
        mesh.group.visible = true;
        this.traffic.push(car);
      } else {
        mesh.group.visible = false;
      }
    }
  }

  applyTrafficDensityLive() {
    if (!this.course || !this.trafficPool.length) return;
    const targetCount = this.getEffectiveTrafficCount();
    const lanes = [-6.4, -2.15, 2.15, 6.4];

    // Scale UP: activate pooled inactive cars safely ahead of player (respecting anti-wall rule)
    if (this.traffic.length < targetCount) {
      const activeSet = new Set(this.traffic);
      const curStage = this.course.getCurrentStage();
      let idxOffset = 0;
      for (const car of this.trafficPool) {
        if (this.traffic.length >= targetCount) break;
        if (activeSet.has(car)) continue;
        let nextS = this.physics.s + 220 + idxOffset * 26 + Math.random() * 60;
        if (!curStage.committedSide && !curStage.isFinal && curStage.hasFork !== false && nextS >= curStage.endGlobalS) {
          nextS = Math.max(this.physics.s + 90, curStage.endGlobalS - 40 - idxOffset * 20);
        }
        this._placeTrafficCarSafe(car, nextS, lanes, this.traffic);
        car.speed = car.baseSpeed;
        car.mesh.group.visible = true;
        this.traffic.push(car);
        activeSet.add(car);
        idxOffset++;
      }
    } else if (this.traffic.length > targetCount) {
      // Scale DOWN: trim excess far-ahead cars first so nothing pops right in front of the player
      const excess = this.traffic.length - targetCount;
      const ranked = [...this.traffic].sort((a, b) => {
        const da = a.s - this.physics.s;
        const db = b.s - this.physics.s;
        const aAhead = da > 35 ? 1 : 0;
        const bAhead = db > 35 ? 1 : 0;
        if (aAhead !== bAhead) return bAhead - aAhead;
        return Math.abs(db) - Math.abs(da);
      });
      const toRemove = new Set(ranked.slice(0, excess));
      this.traffic = this.traffic.filter((car) => {
        if (toRemove.has(car)) {
          car.mesh.group.visible = false;
          car.previewBranch = null;
          car.nearMissAwarded = false;
          return false;
        }
        return true;
      });
    }
  }

  applyBiomeImmediate(biome) {
    const vis = getStageVisual(biome, 0, this.courseId);
    this.activeBiome = biome;
    this.targetBiome = biome;
    this.biomeBlend = 1.0;
    this.currentSunAzim = vis.sunAzim;
    this.currentSunElev = vis.sunElev;

    const su = this.sky.mat.uniforms;
    su.uTop.value.setHex(vis.top);
    su.uUpperMid.value.setHex(vis.upperMid);
    su.uLowerMid.value.setHex(vis.lowerMid);
    su.uHor.value.setHex(vis.horizon);
    su.uFogColor.value.setHex(vis.fogColor);
    su.uSunColor.value.setHex(vis.sunColor);
    su.uSunBottom.value.setHex(vis.sunBottom);
    su.uSunDir.value.set(vis.sunAzim, vis.sunElev, -0.92).normalize();
    su.uSilNear.value.setHex(vis.silNear);
    su.uSilFar.value.setHex(vis.silFar);
    su.uCityMix.value = vis.cityMix;
    su.uStars.value = vis.stars;

    // FogExp2 color & density synced with sky dome and sunlit ocean shader
    const fogMul = this.qualityPreset?.fogMul ?? 1.0;
    this.scene.fog.color.setHex(vis.fogColor);
    this.scene.fog.density = vis.fogDensity * fogMul;

    // Grazing golden sunlight + complementary sky/ground hemisphere fill + balanced filmic exposure
    this.sunLight.color.setHex(vis.sunLightColor);
    this.sunLight.intensity = vis.sunIntensity;
    this.hemiLight.color.setHex(vis.hemiSky);
    this.hemiLight.groundColor.setHex(vis.hemiGround);
    this.hemiLight.intensity = vis.hemiIntensity;
    this.ambientLight.intensity = vis.ambient;
    this.renderer.toneMappingExposure = vis.exposure * ((this.lightingPct || 100) / 100);
    this.updateRoadAppearance(vis, false);

    const ou = this.oceanMat.uniforms;
    ou.uSunDir.value.copy(su.uSunDir.value);
    ou.uSunColor.value.setHex(vis.sunColor);
    ou.uDeepColor.value.setHex(vis.waterDeep);
    ou.uShallowColor.value.setHex(vis.waterShallow);
    ou.uSkyHor.value.setHex(vis.horizon);
    ou.uFogColor.value.setHex(vis.fogColor);
    ou.uFogDensity.value = vis.fogDensity * fogMul;
    ou.uShoreFoam.value = vis.shoreFoam ?? 1.0;
    ou.uDualShore.value = vis.dualShore ?? 0.0;

    const activeStage = this.course?.stages?.[0];
    this.oceanY = activeStage ? activeStage.seaLevel : (biome.coastal ? -(biome.seaDrop ?? 2.4) : -40);
    this.oceanOpacity = biome.coastal ? 1.0 : 0.0;
    this.oceanMesh.position.y = this.oceanY;
    ou.uOpacity.value = this.oceanOpacity;
    this.oceanMesh.visible = this.oceanOpacity > 0.01;
    this.applyEnvMap(biome);
  }

  blendBiomeTowards(nextBiome, dt) {
    const activeStage = this.course ? this.course.getActiveStage(this.physics.s) : null;
    const stageProgress = activeStage
      ? clamp((this.physics.s - activeStage.startGlobalS) / STAGE_LEN, 0, 1)
      : 0;
    const activeId = activeStage ? activeStage.biomeId : nextBiome?.id;

    // Sync hero headlights & tunnel reverb cleanly to active biome/progress
    const inBore = isInTunnelBore(activeId, stageProgress);
    const isWanganDay = this.courseId === 'wangan';
    let targetHeadlights = 0.0;
    if (
      inBore ||
      (!isWanganDay && (
        activeId === 'tokyo_c1' ||
        activeId === 'tokyo_tower' ||
        activeId === 'airport' ||
        activeId === 'factory' ||
        activeId === 'harbor_tunnel'
      )) ||
      activeId === 'hk_mongkok' ||
      activeId === 'hk_tst' ||
      activeId === 'hk_cht' ||
      activeId === 'hk_whc' ||
      activeId === 'hk_cwb_tunnel'
    ) {
      targetHeadlights = 1.0;
    } else if ((!isWanganDay && activeId === 'shibuya') || activeId === 'hk_cwb') {
      targetHeadlights = 0.85;
    } else if (activeId === 'hk_sheungwan') {
      targetHeadlights = 0.78;
    } else if (activeId === 'hk_iec') {
      targetHeadlights = 0.72;
    } else if (!isWanganDay && activeId === 'daikoku') {
      targetHeadlights = lerp(0.65, 0.20, stageProgress);
    } else if ((!isWanganDay && activeId === 'tokyo_port') || activeId === 'hk_taikoo') {
      targetHeadlights = clamp(0.85 * (1 - stageProgress / 0.78), 0, 0.85);
    } else if (activeId === 'neon') {
      targetHeadlights = 0.72;
    } else if (activeId === 'hk_route3' || activeId === 'sunset' || activeId === 'canyon' || activeId === 'desert') {
      targetHeadlights = 0.36;
    } else {
      targetHeadlights = 0.0;
    }
    this.setHeadlightsIntensity(lerp(this.headlightIntensity, targetHeadlights, Math.min(1, dt * 4.5)));
    if (this._wasInTunnelBore && !inBore) {
      this.triggerTunnelExitGlare(0.85, 0.90);
    }
    if (this._wasInTunnelBore !== inBore) {
      this.updateRoadAppearance(null, inBore);
    }
    this._wasInTunnelBore = inBore;
    this.audio.setTunnelReverb(inBore ? 0.55 : 0.0);

    const needsDawnTick = activeId === 'tokyo_port' || activeId === 'hk_taikoo';
    if (!needsDawnTick && this.biomeBlend >= 1 && this.tunnelGlareTimer <= 0) return;
    const vis = getStageVisual(nextBiome, needsDawnTick ? stageProgress : 0, this.courseId);
    this.updateRoadAppearance(vis, inBore);
    this.biomeBlend = Math.min(1, this.biomeBlend + dt * 0.42);
    const kFast = 1 - Math.exp(-2.2 * dt);
    const kMed = 1 - Math.exp(-1.8 * dt);
    const tmp = this._tmpColor;

    const su = this.sky.mat.uniforms;
    su.uTop.value.lerp(tmp.setHex(vis.top), kFast);
    su.uUpperMid.value.lerp(tmp.setHex(vis.upperMid), kFast);
    su.uLowerMid.value.lerp(tmp.setHex(vis.lowerMid), kFast);
    su.uHor.value.lerp(tmp.setHex(vis.horizon), kFast);
    su.uFogColor.value.lerp(tmp.setHex(vis.fogColor), kFast);
    su.uSunColor.value.lerp(tmp.setHex(vis.sunColor), kFast);
    su.uSunBottom.value.lerp(tmp.setHex(vis.sunBottom), kFast);
    su.uSilNear.value.lerp(tmp.setHex(vis.silNear), kFast);
    su.uSilFar.value.lerp(tmp.setHex(vis.silFar), kFast);
    su.uCityMix.value = lerp(su.uCityMix.value, vis.cityMix, kMed);
    su.uStars.value = lerp(su.uStars.value, vis.stars, kFast);

    this.currentSunAzim = lerp(this.currentSunAzim ?? vis.sunAzim, vis.sunAzim, kMed);
    this.currentSunElev = lerp(this.currentSunElev ?? vis.sunElev, vis.sunElev, kMed);
    su.uSunDir.value.set(this.currentSunAzim, this.currentSunElev, -0.92).normalize();

    // Smooth FogExp2 color & density transition across stages
    const fogMul = this.qualityPreset?.fogMul ?? 1.0;
    this.scene.fog.color.lerp(tmp.setHex(vis.fogColor), kFast);
    this.scene.fog.density = lerp(this.scene.fog.density, vis.fogDensity * fogMul, kMed);

    // Smooth stage lighting & exposure transition
    this.sunLight.color.lerp(tmp.setHex(vis.sunLightColor), kFast);
    this.sunLight.intensity = lerp(this.sunLight.intensity, vis.sunIntensity, kFast);
    this.hemiLight.color.lerp(tmp.setHex(vis.hemiSky), kFast);
    this.hemiLight.groundColor.lerp(tmp.setHex(vis.hemiGround), kFast);
    this.hemiLight.intensity = lerp(this.hemiLight.intensity, vis.hemiIntensity, kMed);
    this.ambientLight.intensity = lerp(this.ambientLight.intensity, vis.ambient, kMed);
    const glareFrac = this.tunnelGlareTimer > 0 && this.tunnelGlareDuration > 0
      ? clamp(this.tunnelGlareTimer / this.tunnelGlareDuration, 0, 1)
      : 0;
    const lightScale = (this.lightingPct || 100) / 100;
    const targetExposure = vis.exposure * lightScale + Math.pow(glareFrac, 1.6) * this.tunnelGlarePeak;
    this.renderer.toneMappingExposure = lerp(this.renderer.toneMappingExposure, targetExposure, glareFrac > 0 ? Math.min(1, dt * 16) : kMed);

    // Keep sunlit ocean shader uniforms in exact lockstep with sky & FogExp2
    const ou = this.oceanMat.uniforms;
    ou.uSunDir.value.copy(su.uSunDir.value);
    ou.uSunColor.value.copy(su.uSunColor.value);
    ou.uDeepColor.value.lerp(tmp.setHex(vis.waterDeep), kFast);
    ou.uShallowColor.value.lerp(tmp.setHex(vis.waterShallow), kFast);
    ou.uSkyHor.value.copy(su.uHor.value);
    ou.uFogColor.value.copy(this.scene.fog.color);
    ou.uFogDensity.value = this.scene.fog.density;
    ou.uShoreFoam.value = lerp(ou.uShoreFoam.value, vis.shoreFoam ?? 1.0, kMed);
    ou.uDualShore.value = lerp(ou.uDualShore.value, vis.dualShore ?? 0.0, kMed);

    if (this.biomeBlend >= 1) {
      this.activeBiome = nextBiome;
      this.applyEnvMap(nextBiome);
    }
  }

  setHeadlightsIntensity(amount = 0) {
    this.headlightIntensity = clamp(Number(amount) || 0, 0, 1);
    if (this.player?.setHeadlightsIntensity) {
      this.player.setHeadlightsIntensity(this.headlightIntensity);
    }
  }

  triggerTunnelExitGlare(duration = 0.9, peakBoost = 0.95) {
    this.tunnelGlareDuration = Math.max(0.15, Number(duration) || 0.9);
    this.tunnelGlarePeak = Math.max(0, Number(peakBoost) || 0.95);
    this.tunnelGlareTimer = this.tunnelGlareDuration;
  }

  /**
   * Pooled zero-allocation helper guiding a low-flying landing jetliner diagonally across
   * the sky ahead of the player toward the airport runway during `C1 Airport Route`.
   */
  updateOverheadJetliner(dt, active, roadPose) {
    if (!this.overheadJetliner) {
      this.overheadJetliner = createLandingJetliner(THREE, this.textures);
      this.overheadJetliner.visible = false;
      this.overheadJetlinerCycle = 0;
      this._jetPos = new THREE.Vector3();
      this._jetTarget = new THREE.Vector3();
      this._jetRight = new THREE.Vector3();
      this._jetFwd = new THREE.Vector3();
      this.scene.add(this.overheadJetliner);
    }
    if (!active || !roadPose) {
      this.overheadJetliner.visible = false;
      return;
    }

    const cycleLen = 12.0;
    const activeSpan = 8.4; // glides across for 8.4s, then short breather before next approach
    this.overheadJetlinerCycle = (this.overheadJetlinerCycle + Math.max(0, dt)) % cycleLen;
    if (this.overheadJetlinerCycle > activeSpan) {
      this.overheadJetliner.visible = false;
      return;
    }

    const t = this.overheadJetlinerCycle / activeSpan; // 0..1
    this.overheadJetliner.visible = true;

    const fx = roadPose.fx ?? roadPose.fwd?.x ?? 0;
    const fz = roadPose.fz ?? roadPose.fwd?.z ?? -1;
    this._jetFwd.set(fx, 0, fz).normalize();
    if (roadPose.rx !== undefined && roadPose.rz !== undefined) {
      this._jetRight.set(roadPose.rx, 0, roadPose.rz).normalize();
    } else {
      this._jetRight.set(-this._jetFwd.z, 0, this._jetFwd.x);
    }

    const bx = roadPose.x ?? roadPose.pos?.x ?? 0;
    const by = roadPose.y ?? roadPose.pos?.y ?? 0;
    const bz = roadPose.z ?? roadPose.pos?.z ?? 0;

    // Cross diagonally from far right/high over the highway down toward the left/inland runway
    const lat = lerp(145, -135, t);
    const fwdDist = lerp(260, 110, t);
    const alt = lerp(64, 24, t);

    const nextT = Math.min(1.0, t + 0.02);
    const nLat = lerp(145, -135, nextT);
    const nFwd = lerp(260, 110, nextT);
    const nAlt = lerp(64, 24, nextT);

    this._jetPos.set(
      bx + this._jetFwd.x * fwdDist + this._jetRight.x * lat,
      by + alt,
      bz + this._jetFwd.z * fwdDist + this._jetRight.z * lat
    );
    this._jetTarget.set(
      bx + this._jetFwd.x * nFwd + this._jetRight.x * nLat,
      by + nAlt,
      bz + this._jetFwd.z * nFwd + this._jetRight.z * nLat
    );

    this.overheadJetliner.position.copy(this._jetPos);
    this.overheadJetliner.lookAt(this._jetTarget);
  }

  getCourseConfig() {
    return COURSES[this.courseId] || COURSES.coastal;
  }

  loadCourseRecords() {
    const cfg = this.getCourseConfig();
    this.bestScore = Number(localStorage.getItem(cfg.bestScoreKey) || 0);
    const rawTime = localStorage.getItem(cfg.bestTimeKey);
    this.bestTime = rawTime !== null && Number.isFinite(Number(rawTime)) && Number(rawTime) > 0
      ? Number(rawTime)
      : null;
  }

  syncCourseUi() {
    const cfg = this.getCourseConfig();
    const isWangan = cfg.id === 'wangan' || cfg.id === 'wangan_night';
    const isHk = cfg.id === 'hongkong';
    const isHkWest = cfg.id === 'hongkong_west';
    if (this.ui?.courseBtns) {
      for (const btn of this.ui.courseBtns) {
        const active = btn.dataset.course === cfg.id;
        btn.classList.toggle('selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
    if (this.ui?.titleKicker) this.ui.titleKicker.textContent = cfg.kicker;
    if (this.ui?.titleTagline) this.ui.titleTagline.textContent = cfg.tagline;
    if (this.ui?.titleBest) {
      const timeSuffix = this.bestTime !== null ? ` · ${fmtSplit(this.bestTime)}` : '';
      this.ui.titleBest.textContent = `BEST ${fmtScore(this.bestScore)}${timeSuffix}`;
    }
    if (this.ui?.routeSvgCoastal) this.ui.routeSvgCoastal.classList.toggle('hidden', isWangan || isHk || isHkWest);
    if (this.ui?.routeSvgWangan) this.ui.routeSvgWangan.classList.toggle('hidden', !isWangan);
    if (this.ui?.routeSvgHk) this.ui.routeSvgHk.classList.toggle('hidden', !isHk);
    if (this.ui?.routeSvgHkWest) this.ui.routeSvgHkWest.classList.toggle('hidden', !isHkWest);
  }

  toggleTitleSettings(forceState = null) {
    const drawer = this.ui?.titleSettingsDrawer;
    const btn = this.ui?.btnSettingsTitle;
    if (!drawer || !btn) return;
    const shouldOpen = forceState !== null ? Boolean(forceState) : drawer.classList.contains('hidden');
    drawer.classList.toggle('hidden', !shouldOpen);
    btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    if (forceState === null) {
      this.audio.unlock();
      this.audio.playSfx('ui_click');
    }
  }

  syncModeUi() {
    if (this.ui?.modeBtns) {
      for (const btn of this.ui.modeBtns) {
        const active = btn.dataset.mode === this.gameMode;
        btn.classList.toggle('selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
  }

  setGameMode(modeId) {
    const key = String(modeId || '').toLowerCase() === 'freerun' ? 'freerun' : 'arcade';
    if (this.gameMode === key) return;
    this.audio.unlock();
    this.gameMode = key;
    try {
      localStorage.setItem(STORAGE_MODE_KEY, key);
    } catch {
      // Ignore storage quota errors
    }
    this.syncModeUi();
    this.audio.playSfx('ui_click');
  }

  isEvActive() {
    return Boolean(this.player?.isEV || this.carId === 'model3' || this.carId === 'modely');
  }

  syncEvHudMode() {
    const isEV = this.isEvActive();
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('ev-mode', isEV);
    }
    if (this.ui?.gearBar) this.ui.gearBar.classList.toggle('hidden', isEV);
    if (this.ui?.mobGearBar) this.ui.mobGearBar.classList.toggle('hidden', isEV);
    if (this.ui?.evPowerWrap) this.ui.evPowerWrap.classList.toggle('hidden', !isEV);
    if (this.ui?.mobEvBar) this.ui.mobEvBar.classList.toggle('hidden', !isEV);
    if (this.ui?.tachIceFace) this.ui.tachIceFace.classList.toggle('hidden', isEV);
    if (this.ui?.tachEvFace) this.ui.tachEvFace.classList.toggle('hidden', !isEV);
    if (this.ui?.hudRpmArc) {
      this.ui.hudRpmArc.setAttribute('stroke', isEV ? 'url(#evRpmGrad)' : 'url(#rpmGrad)');
    }
    if (this.ui?.hudGearLabel) {
      this.ui.hudGearLabel.textContent = isEV ? 'REGEN / POWER' : 'GEAR';
    }
    if (this.ui?.hudTurboLabel) {
      this.ui.hudTurboLabel.textContent = isEV ? 'OVERDRIVE' : 'TURBO';
    }
    if (this.ui?.mobGear) {
      this.ui.mobGear.classList.toggle('ev-badge', isEV);
      if (isEV) this.ui.mobGear.textContent = 'EV';
    }
    this._hudCache = {};
  }

  syncDevUi() {
    const show = Boolean(this.devMode);
    if (this.ui?.devPanelTitle) this.ui.devPanelTitle.classList.toggle('hidden', !show);
    if (this.ui?.devPanelPause) this.ui.devPanelPause.classList.toggle('hidden', !show);
    if (this.ui?.devSpawnBtns) {
      for (const btn of this.ui.devSpawnBtns) {
        const val = Number(btn.dataset.spawn || 0);
        btn.classList.toggle('selected', Math.abs(val - (this.devSpawnFrac || 0)) < 0.005);
      }
    }
  }

  setDevMode(enabled, announce = false) {
    this.devMode = Boolean(enabled);
    try {
      if (this.devMode) localStorage.setItem(STORAGE_DEV_KEY, '1');
      else localStorage.removeItem(STORAGE_DEV_KEY);
    } catch {
      // Ignore storage quota errors
    }
    this.renderDevStageButtons();
    this.syncDevUi();
    if (announce) {
      this.showCallout(this.devMode ? 'DEV STAGE SELECTOR UNLOCKED' : 'DEV STAGE SELECTOR HIDDEN', this.devMode ? 'good' : 'neutral', 2.0);
    }
  }

  registerDevSecretTap() {
    const now = performance.now();
    this._devTapTimes = (this._devTapTimes || []).filter((t) => now - t < 2400);
    this._devTapTimes.push(now);
    if (this._devTapTimes.length >= 5) {
      this._devTapTimes = [];
      this.audio.unlock();
      this.audio.playSfx('ui_click');
      this.setDevMode(!this.devMode, true);
      if (this.devMode && this.mode === 'title') {
        this.toggleTitleSettings(true);
      }
    }
  }

  setDevSpawnFrac(frac) {
    const v = clamp(Number(frac) || 0, 0, 0.9);
    this.devSpawnFrac = v;
    this.syncDevUi();
    this.audio.unlock();
    this.audio.playSfx('ui_click');
  }

  renderDevStageButtons() {
    const list = DEV_STAGE_LISTS[this.courseId] || DEV_STAGE_LISTS.coastal;
    const grids = [this.ui?.devGridTitle, this.ui?.devGridPause].filter(Boolean);
    for (const grid of grids) {
      grid.innerHTML = '';
      for (const spec of list) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dev-stage-btn';
        btn.dataset.biome = spec.biomeId;
        btn.innerHTML = `<span class="dev-stg-num">${spec.tag}</span><span class="dev-stg-name">${spec.label}</span>`;
        btn.addEventListener('click', () => this.jumpToDevStage(spec));
        grid.appendChild(btn);
      }
    }
  }

  jumpToDevStage(spec) {
    if (!spec || !BIOMES[spec.biomeId]) return;
    this.audio.unlock();
    this.audio.playSfx('ui_click');
    this.startRace(true);
    this.initCourse(spec.biomeId, spec.stageIndex, spec.hist);
    this.applyBiomeImmediate(BIOMES[spec.biomeId]);
    const spawnS = Math.max(24, STAGE_LEN * (this.devSpawnFrac || 0));
    this.physics.reset(spawnS, 0);
    this.physics.speed = 54;
    const darkBiomes = new Set([
      'tokyo_c1', 'shibuya', 'tokyo_tower', 'airport', 'factory', 'harbor_tunnel', 'daikoku', 'tokyo_port', 'neon',
      'hk_mongkok', 'hk_tst', 'hk_cht', 'hk_cwb', 'hk_iec',
      'hk_whc', 'hk_sheungwan', 'hk_cwb_tunnel',
    ]);
    const inBore = isInTunnelBore(spec.biomeId, this.devSpawnFrac || 0);
    this._wasInTunnelBore = inBore;
    this.setHeadlightsIntensity(inBore || darkBiomes.has(spec.biomeId) ? 1.0 : 0.0);
    this.audio.setTunnelReverb(inBore ? 0.85 : 0.0);
    this.mode = 'playing';
    this.ui.countdownOverlay.classList.add('hidden');
    this.camInitialized = false;
    this.syncEvHudMode();
    this.updateRouteMap();
    this.updateHud();
    this.showCallout(`WARP · ${spec.label}`, 'good', 1.6);
  }

  setCourse(courseId) {
    const key = String(courseId || '').toLowerCase();
    if (!COURSES[key] || this.courseId === key) return;
    this.audio.unlock();
    this.courseId = key;
    try {
      localStorage.setItem(STORAGE_COURSE_KEY, key);
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    if (!this.isPreviewOnly) {
      this.initialBiome = COURSES[key].initialBiome;
    }
    this.loadCourseRecords();
    const targetStationId = key === 'wangan' || key === 'wangan_night' || key === 'hongkong' || key === 'hongkong_west' ? 'wangan_max' : 'outrun';
    const stIdx = RADIO_STATIONS.findIndex((s) => s.id === targetStationId);
    if (stIdx >= 0) {
      this.audio.setStation(stIdx);
      try {
        localStorage.setItem(STORAGE_STATION_KEY, String(stIdx));
      } catch {
        // Ignore storage quota errors in private browsing.
      }
      this.syncAudioUi();
    }
    this.tunnelGlareTimer = 0;
    this._wasInTunnelBore = false;
    this.audio.setTunnelReverb(0.0);
    this.setHeadlightsIntensity(key === 'wangan_night' || this.initialBiome === 'hk_mongkok' ? 1.0 : 0.0);
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    this.syncCourseUi();
    this.renderDevStageButtons();
    this.syncDevUi();
    this.updateRouteMap();
    if (this._devRenderHold) {
      this.update(0.016);
      this.renderer.render(this.scene, this.camera);
    }
    this.audio.playSfx('ui_click');
  }

  syncCarUi() {
    const car = PLAYER_CARS[this.carId] || PLAYER_CARS.f40;
    if (this.ui?.carBtns) {
      for (const btn of this.ui.carBtns) {
        const active = btn.dataset.car === car.id;
        btn.classList.toggle('selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
    if (this.ui?.carSpecLine) {
      this.ui.carSpecLine.textContent = car.spec;
    }
    const stats = car.stats;
    if (stats && typeof document !== 'undefined') {
      if (!this._statEls) {
        const keys = ['spd', 'acc', 'grp', 'drf', 'stb'];
        this._statEls = {};
        for (const k of keys) {
          const bar = document.getElementById(`stat-${k}`);
          const val = document.getElementById(`stat-val-${k}`);
          const wrap = bar ? bar.closest('.car-stat') : null;
          this._statEls[k] = { bar, val, wrap };
        }
      }
      for (const k of ['spd', 'acc', 'grp', 'drf', 'stb']) {
        const v = Number(stats[k]) || 80;
        const el = this._statEls[k];
        if (!el) continue;
        // High-contrast relative scale (62..100 -> 12%..100%) so differences between cars pop at a glance!
        const pct = Math.round(clamp(((v - 62) / 38) * 88 + 12, 12, 100));
        if (el.bar) el.bar.style.width = `${pct}%`;
        if (el.val) el.val.textContent = String(v);
        if (el.wrap) {
          el.wrap.classList.toggle('tier-s', v >= 93);
          el.wrap.classList.toggle('tier-a', v >= 85 && v < 93);
          el.wrap.classList.toggle('tier-b', v < 85);
        }
      }
    }
  }

  setPlayerCar(carId) {
    const key = String(carId || '').toLowerCase();
    if (!PLAYER_CARS[key] || this.carId === key) return;
    this.audio.unlock();
    this.carId = key;
    try {
      localStorage.setItem(STORAGE_CAR_KEY, key);
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    this.physics.setCarProfile(key);

    // Swap active 3D hero car live while preserving world pose, VFX children & headlight intensity
    const prev = this.player;
    const prevPos = prev?.group?.position?.clone();
    const prevRot = prev?.group?.rotation?.clone();
    const prevVis = prev?.group?.visible ?? true;

    if (prev?.group) {
      if (this.slipGroup && this.slipGroup.parent === prev.group) prev.group.remove(this.slipGroup);
      if (this.passFlashMesh && this.passFlashMesh.parent === prev.group) prev.group.remove(this.passFlashMesh);
      this.scene.remove(prev.group);
      disposeObjectTree(THREE, prev.group);
    }

    this.player = createHeroCar(THREE, this.textures, key);
    this.syncEvHudMode();
    this.enhanceVehicleReflections(this.player.group);
    if (prevPos) this.player.group.position.copy(prevPos);
    if (prevRot) {
      this.player.group.rotation.order = prevRot.order;
      this.player.group.rotation.copy(prevRot);
    }
    this.player.group.visible = prevVis;
    if (this.slipGroup) this.player.group.add(this.slipGroup);
    if (this.passFlashMesh) this.player.group.add(this.passFlashMesh);
    this.scene.add(this.player.group);
    this.setHeadlightsIntensity(this.headlightIntensity);
    this.syncCarUi();
    this.audio.playSfx('ui_click');
  }

  // ==================== UI & EVENTS ====================
  buildStationButtons() {
    this.ui.stationButtons.innerHTML = '';
    const activeIdx = this.audio.getStationIndex();
    RADIO_STATIONS.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'station-btn' + (idx === activeIdx ? ' selected' : '');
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
    this.ui.titleBest.textContent = `BEST ${fmtScore(this.bestScore)}`;
  }

  syncAudioUi() {
    const idx = this.audio.getStationIndex();
    this.ui.hudRadioName.textContent = (RADIO_STATIONS[idx] || RADIO_STATIONS[0]).shortName;
    this.ui.stationButtons.querySelectorAll('.station-btn').forEach((b, i) => b.classList.toggle('selected', i === idx));
    const muted = this.audio.isMuted();
    this.ui.iconSoundOn.classList.toggle('hidden', muted);
    this.ui.iconSoundOff.classList.toggle('hidden', !muted);
  }

  syncAutoGasUi() {
    if (!this.ui.tcAuto) return;
    this.ui.tcAuto.classList.toggle('active', this.autoGas);
    this.ui.tcAuto.setAttribute('aria-pressed', this.autoGas ? 'true' : 'false');
    const cluster = this.ui.tcAuto.closest('.pedal-cluster');
    if (cluster) cluster.classList.toggle('auto-on', this.autoGas);
  }

  syncCrtUi() {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('crt-enabled', this.crtEnabled);
    }
    const label = this.crtEnabled ? 'CRT: ON' : 'CRT: OFF';
    if (this.ui?.btnCrt) {
      this.ui.btnCrt.classList.toggle('active', this.crtEnabled);
      this.ui.btnCrt.setAttribute('aria-pressed', this.crtEnabled ? 'true' : 'false');
    }
    if (this.ui?.btnCrtTitle) {
      this.ui.btnCrtTitle.textContent = label;
      this.ui.btnCrtTitle.classList.toggle('active', this.crtEnabled);
      this.ui.btnCrtTitle.setAttribute('aria-pressed', this.crtEnabled ? 'true' : 'false');
    }
    if (this.ui?.btnCrtPause) {
      this.ui.btnCrtPause.textContent = label;
      this.ui.btnCrtPause.classList.toggle('active', this.crtEnabled);
      this.ui.btnCrtPause.setAttribute('aria-pressed', this.crtEnabled ? 'true' : 'false');
    }
  }

  toggleCrt() {
    this.audio.unlock();
    this.crtEnabled = !this.crtEnabled;
    try {
      localStorage.setItem(STORAGE_CRT_KEY, this.crtEnabled ? '1' : '0');
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    this.syncCrtUi();
    this.audio.playSfx('ui_click');
  }

  syncTrafficUi() {
    if (!this.ui?.trafficBtns) return;
    for (const btn of this.ui.trafficBtns) {
      const active = btn.dataset.traffic === this.trafficDensity;
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  setTrafficDensity(level) {
    const key = String(level || '').toUpperCase();
    if (!TRAFFIC_PRESETS[key]) return;
    this.audio.unlock();
    this.trafficDensity = key;
    try {
      localStorage.setItem(STORAGE_TRAFFIC_KEY, key);
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    this.syncTrafficUi();
    this.applyTrafficDensityLive();
    this.audio.playSfx('ui_click');
  }

  syncQualityUi() {
    if (!this.ui?.qualityBtns) return;
    for (const btn of this.ui.qualityBtns) {
      const active = btn.dataset.quality === this.visualQuality;
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  setVisualQuality(level, silent = false) {
    const key = String(level || '').toUpperCase();
    const preset = QUALITY_PRESETS[key];
    if (!preset) return;
    if (!silent) this.audio.unlock();
    this.visualQuality = key;
    this.qualityPreset = preset;
    this.maxDpr = preset.maxDpr;
    try {
      localStorage.setItem(STORAGE_QUALITY_KEY, key);
    } catch {
      // Ignore storage quota errors in private browsing.
    }

    // Live GPU scaling: DPR cap, shadow map toggle & resolution, camera far plane, fog & traffic cap
    if (this.renderer && this.sunLight) {
      this.renderer.shadowMap.enabled = preset.shadows;
      this.sunLight.castShadow = preset.shadows;
      if (this.sunLight.shadow.mapSize.x !== preset.shadowSize) {
        this.sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.camera) {
      this.camera.far = preset.camFar;
      this.camera.updateProjectionMatrix();
      if (this.sky?.mesh) {
        this.sky.mesh.scale.setScalar((this.camera.far * 0.82) / 720);
      }
    }
    if (this.activeBiome && this.scene?.fog) {
      const vis = getStageVisual(this.activeBiome, 0, this.courseId);
      this.scene.fog.density = vis.fogDensity * preset.fogMul;
      if (this.oceanMat?.uniforms?.uFogDensity) {
        this.oceanMat.uniforms.uFogDensity.value = this.scene.fog.density;
      }
    }
    this.handleResize();
    this.applyTrafficDensityLive();
    this.syncQualityUi();
    this.syncResolutionAndPostFxUi();
    if (!silent) this.audio.playSfx('ui_click');
  }

  isPostFxActive() {
    return Boolean(this.postFx && this.postFxEnabled && this.visualQuality !== 'LOW');
  }

  getEffectivePixelRatio() {
    const nativeDpr = Math.max(1, window.devicePixelRatio || 1);
    const postActive = this.isPostFxActive();
    if (this.resMode === 'ECO') {
      // 75% performance saver on 1x desktop, ~0.62x cap (<=1.25) on HiDPI mobile
      return nativeDpr > 1.3 ? clamp(nativeDpr * 0.62, 0.85, 1.25) : 0.75;
    }
    if (this.resMode === 'NATIVE') {
      // Crisp 100% native on 1x/2x desktop & 2x Retina mobile
      return Math.min(nativeDpr, 2.0);
    }
    if (this.resMode === 'MAX') {
      // Full native Retina (up to 3x on flagship mobile/4K) or subtle 1.25x SSAA on 1x desktop
      return nativeDpr < 1.25 ? 1.25 : Math.min(nativeDpr, 3.0);
    }
    // AUTO: Protect 120fps mobile tile-memory bandwidth by capping at 1.75 DPR when PostFX is active
    const cap = postActive
      ? Math.min(this.qualityPreset?.maxDpr ?? 2.0, 1.75)
      : (this.qualityPreset?.maxDpr ?? 2.0);
    return Math.min(nativeDpr, cap);
  }

  syncResolutionAndPostFxUi() {
    if (this.ui?.resBtns) {
      for (const btn of this.ui.resBtns) {
        const active = btn.dataset.res === this.resMode;
        btn.classList.toggle('selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
    const isLow = this.visualQuality === 'LOW';
    const active = this.isPostFxActive();
    const label = isLow ? 'POSTFX: LOW' : (active ? 'POSTFX: ON' : 'POSTFX: OFF');
    for (const btn of [this.ui?.btnPostFxTitle, this.ui?.btnPostFxPause]) {
      if (!btn) continue;
      btn.textContent = label;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    const fpsOn = Boolean(this.showFps);
    if (this.ui?.fpsBadge) {
      this.ui.fpsBadge.classList.toggle('hidden', !fpsOn);
    }
    for (const btn of [this.ui?.btnFpsTitle, this.ui?.btnFpsPause]) {
      if (!btn) continue;
      btn.textContent = fpsOn ? 'FPS: ON' : 'FPS: OFF';
      btn.classList.toggle('active', fpsOn);
      btn.setAttribute('aria-pressed', fpsOn ? 'true' : 'false');
    }
  }

  toggleFps() {
    this.audio.unlock();
    this.showFps = !this.showFps;
    try {
      localStorage.setItem(STORAGE_FPS_KEY, this.showFps ? '1' : '0');
    } catch {
      // Ignore storage quota errors.
    }
    this._fpsUiTimer = 99;
    this.syncResolutionAndPostFxUi();
    this.audio.playSfx('ui_click');
  }

  setResMode(mode, silent = false) {
    const key = String(mode || '').toUpperCase();
    if (!RES_PRESETS[key]) return;
    if (!silent) this.audio.unlock();
    this.resMode = key;
    try {
      localStorage.setItem(STORAGE_RES_KEY, key);
    } catch {
      // Ignore storage quota errors.
    }
    this.handleResize();
    this.syncResolutionAndPostFxUi();
    if (this.mode === 'paused') this._pausedRendered = false;
    if (!silent) this.audio.playSfx('ui_click');
  }

  togglePostFx() {
    this.audio.unlock();
    this.postFxEnabled = !this.postFxEnabled;
    try {
      localStorage.setItem(STORAGE_POSTFX_KEY, this.postFxEnabled ? '1' : '0');
    } catch {
      // Ignore storage quota errors.
    }
    this.handleResize();
    this.syncResolutionAndPostFxUi();
    if (this.mode === 'paused') this._pausedRendered = false;
    this.audio.playSfx('ui_click');
  }

  updateRoadAppearance(visOverride = null, inBoreOverride = null) {
    if (visOverride) this._lastRoadVis = visOverride;
    if (typeof inBoreOverride === 'boolean') this._lastRoadInBore = inBoreOverride;
    const vis = this._lastRoadVis || (this.activeBiome ? getStageVisual(this.activeBiome, 0, this.courseId) : null);
    if (!vis || !this._asphaltMats || this._asphaltMats.size === 0) return;

    const inBore = Boolean(this._lastRoadInBore);
    // Compute smooth 0 (bright daytime) -> 1 (midnight/tunnel) darkness factor
    let nightFactor = 0;
    if (inBore) {
      nightFactor = 1.0;
    } else {
      const starFactor = clamp((vis.stars || 0) * 1.15, 0, 1);
      const elevFactor = clamp((0.16 - (vis.sunElev ?? 0.2)) / 0.24, 0, 1);
      nightFactor = clamp(Math.max(starFactor, elevFactor), 0, 1);
    }

    // Surface sheen mode: DRY (matte tarmac), AUTO (dry day / glossy damp night), WET (always glossy specular)
    let wetness = nightFactor;
    if (this.roadSheen === 'DRY') {
      wetness = 0.0;
    } else if (this.roadSheen === 'WET') {
      wetness = Math.max(0.78, nightFactor);
    }

    const toneMul = ROAD_TONE_PRESETS[this.roadTone]?.mul ?? 1.0;
    // Daytime dry asphalt uses a deeper charcoal tint & matte roughness so bright sky/sun never washes it out pale
    const baseTint = lerp(0.62, 0.94, nightFactor);
    const cVal = clamp(baseTint * toneMul, 0.36, 1.18);
    const useWetMap = wetness > 0.18;
    const roughness = lerp(0.96, 0.68, wetness);
    const metalness = lerp(0.01, 0.16, wetness);
    const envMapIntensity = lerp(0.18, 1.35, wetness);
    const bumpScale = lerp(0.058, 0.080, wetness);
    const targetRoughMap = useWetMap ? (this.textures?.asphaltRoughness || null) : null;

    for (const m of this._asphaltMats) {
      if (!m || !m.color) continue;
      m.color.setRGB(cVal, cVal, Math.min(1.2, cVal * 1.02));
      m.roughness = roughness;
      m.metalness = metalness;
      m.envMapIntensity = envMapIntensity;
      m.bumpScale = bumpScale;
      if (m.roughnessMap !== targetRoughMap) {
        m.roughnessMap = targetRoughMap;
        m.needsUpdate = true;
      }
    }
  }

  syncRoadVisualUi() {
    if (this.ui?.roadToneBtns) {
      for (const btn of this.ui.roadToneBtns) {
        const active = btn.dataset.roadTone === this.roadTone;
        btn.classList.toggle('selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
    if (this.ui?.roadSheenBtns) {
      for (const btn of this.ui.roadSheenBtns) {
        const active = btn.dataset.roadSheen === this.roadSheen;
        btn.classList.toggle('selected', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
    const pct = clamp(Math.round(this.lightingPct || 100), 75, 125);
    const apply = (input, valEl) => {
      if (input) {
        input.value = String(pct);
        input.setAttribute('aria-valuenow', String(pct));
      }
      if (valEl) valEl.textContent = `${pct}%`;
    };
    apply(this.ui?.lightExpTitle, this.ui?.lightExpTitleVal);
    apply(this.ui?.lightExpPause, this.ui?.lightExpPauseVal);
  }

  setRoadTone(tone, silent = false) {
    const key = String(tone || '').toUpperCase();
    if (!ROAD_TONE_PRESETS[key]) return;
    if (!silent) this.audio.unlock();
    this.roadTone = key;
    try {
      localStorage.setItem(STORAGE_ROAD_TONE_KEY, key);
    } catch {
      // Ignore storage quota errors.
    }
    this.updateRoadAppearance();
    this.syncRoadVisualUi();
    if (!silent) this.audio.playSfx('ui_click');
  }

  setRoadSheen(mode, silent = false) {
    const key = String(mode || '').toUpperCase();
    if (!ROAD_SHEEN_MODES[key]) return;
    if (!silent) this.audio.unlock();
    this.roadSheen = key;
    try {
      localStorage.setItem(STORAGE_ROAD_SHEEN_KEY, key);
    } catch {
      // Ignore storage quota errors.
    }
    this.updateRoadAppearance();
    this.syncRoadVisualUi();
    if (!silent) this.audio.playSfx('ui_click');
  }

  setLightingPct(pct) {
    const val = clamp(Math.round(Number(pct) || 100), 75, 125);
    this.lightingPct = val;
    try {
      localStorage.setItem(STORAGE_LIGHTING_KEY, String(val));
    } catch {
      // Ignore storage quota errors.
    }
    const vis = this._lastRoadVis || (this.activeBiome ? getStageVisual(this.activeBiome, 0, this.courseId) : null);
    if (vis && this.renderer) {
      this.renderer.toneMappingExposure = vis.exposure * (val / 100);
    }
    this.syncRoadVisualUi();
  }

  syncVolumeUi() {
    const bgmPct = Math.round(this.audio.getBgmVolume() * 100);
    const sfxPct = Math.round(this.audio.getSfxVolume() * 100);
    const apply = (input, valEl, pct) => {
      if (input) {
        input.value = String(pct);
        input.style.setProperty('--pct', `${pct}%`);
      }
      if (valEl) valEl.textContent = `${pct}%`;
    };
    apply(this.ui?.volBgmTitle, this.ui?.volBgmTitleVal, bgmPct);
    apply(this.ui?.volBgmPause, this.ui?.volBgmPauseVal, bgmPct);
    apply(this.ui?.volSfxTitle, this.ui?.volSfxTitleVal, sfxPct);
    apply(this.ui?.volSfxPause, this.ui?.volSfxPauseVal, sfxPct);
  }

  setBgmVolumePct(pct) {
    const clamped = clamp(Math.round(Number(pct) || 0), 0, 100);
    const vol = clamped / 100;
    this.audio.unlock();
    this.audio.setBgmVolume(vol);
    try {
      localStorage.setItem(STORAGE_BGM_VOL_KEY, String(vol));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    this.syncVolumeUi();
  }

  setSfxVolumePct(pct) {
    const clamped = clamp(Math.round(Number(pct) || 0), 0, 100);
    const vol = clamped / 100;
    this.audio.unlock();
    this.audio.setSfxVolume(vol);
    try {
      localStorage.setItem(STORAGE_SFX_VOL_KEY, String(vol));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    this.syncVolumeUi();
  }

  syncSteerModeUi() {
    const isSlider = this.steerMode === 'SLIDER';
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('steer-buttons', !isSlider);
    }
    const label = isSlider ? 'STEER: SLIDER' : 'STEER: BTNS';
    if (this.ui?.btnSteerTitle) {
      this.ui.btnSteerTitle.textContent = label;
      this.ui.btnSteerTitle.classList.toggle('active', isSlider);
      this.ui.btnSteerTitle.setAttribute('aria-pressed', isSlider ? 'true' : 'false');
    }
    if (this.ui?.btnSteerPause) {
      this.ui.btnSteerPause.textContent = label;
      this.ui.btnSteerPause.classList.toggle('active', isSlider);
      this.ui.btnSteerPause.setAttribute('aria-pressed', isSlider ? 'true' : 'false');
    }
  }

  toggleSteerMode() {
    this.audio.unlock();
    this.steerMode = this.steerMode === 'SLIDER' ? 'BTNS' : 'SLIDER';
    try {
      localStorage.setItem(STORAGE_STEER_KEY, this.steerMode);
    } catch {
      // Ignore storage quota errors in private browsing.
    }
    this.resetAnalogSteer();
    this.syncSteerModeUi();
    this.audio.playSfx('ui_click');
  }

  resetAnalogSteer() {
    this.steerSliderPointerId = null;
    this.analogSteer = 0;
    this.analogSteerActive = false;
    if (this.ui?.touchSteerSlider) {
      this.ui.touchSteerSlider.classList.remove('active', 'steer-left', 'steer-right');
      this.ui.touchSteerSlider.setAttribute('aria-valuenow', '0');
      this.ui.touchSteerSlider.style.setProperty('--steer-abs', '0');
      this.ui.touchSteerSlider.style.setProperty('--steer-shift', '0%');
    }
    if (this.ui?.steerSliderPuck) {
      this.ui.steerSliderPuck.style.transform = 'translate(-50%, -50%)';
    }
  }

  pushPassPopup(points, combo = 1) {
    const stack = this.ui.passStack;
    if (!stack) return;
    const item = document.createElement('div');
    item.className = 'pass-item';
    const word = document.createElement('span');
    word.className = 'pass-word';
    word.textContent = combo > 1 ? `PASS!! ×${combo}` : 'PASS!!';
    const pts = document.createElement('span');
    pts.className = 'pass-pts';
    pts.textContent = `+${Math.round(points)}`;
    item.append(word, pts);
    stack.prepend(item);
    while (stack.children.length > 3) {
      stack.lastElementChild?.remove();
    }
    setTimeout(() => item.remove(), 1100);
  }

  renderGoalSplits() {
    const container = this.ui.resSplits;
    if (!container) return;
    container.innerHTML = '';
    const count = this.getCourseConfig().stageCount;
    for (let i = 0; i < count; i++) {
      const split = this.stageSplits.find((sp) => sp.stageIndex === i);
      const fallbackId = this.routeHistory[i];
      const fallbackName = fallbackId ? (BIOMES[fallbackId]?.name || fallbackId) : '---';
      const row = document.createElement('div');
      row.className = 'split-row';

      const stgEl = document.createElement('span');
      stgEl.className = 'split-stg';
      stgEl.textContent = `STG ${i + 1}`;

      const nameEl = document.createElement('span');
      nameEl.className = 'split-name';
      nameEl.textContent = (split ? split.name : fallbackName).toUpperCase();

      const timeEl = document.createElement('span');
      timeEl.className = 'split-time' + (split ? '' : ' pending');
      timeEl.textContent = split ? fmtSplit(split.splitSec) : '--\'--"---';

      row.append(stgEl, nameEl, timeEl);
      container.appendChild(row);
    }
  }

  bindEvents() {
    const syncViewportAndScroll = () => {
      window.scrollTo(0, 0);
      this.handleResize();
    };
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('orientationchange', syncViewportAndScroll);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewportAndScroll);
    }

    // iOS WebKit (Safari & iOS Chrome) pinch-gesture zoom lock
    const blockGesture = (e) => e.preventDefault();
    document.addEventListener('gesturestart', blockGesture, { passive: false });
    document.addEventListener('gesturechange', blockGesture, { passive: false });
    document.addEventListener('gestureend', blockGesture, { passive: false });

    // Mobile pinch-zoom lock (preserves dual-thumb PointerEvent driving)
    document.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1 || (typeof e.scale === 'number' && e.scale !== 1)) {
        e.preventDefault();
      }
    }, { passive: false });

    // Double-tap zoom lock (including Android Chrome Desktop Site mode)
    document.addEventListener('dblclick', (e) => {
      e.preventDefault();
    }, { capture: true });

    // Desktop Chrome trackpad pinch / Ctrl+scroll zoom lock
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

    // Desktop Chrome Ctrl/Cmd +/-/=/_/0 keyboard zoom lock
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) {
        e.preventDefault();
      }
    });

    window.addEventListener('pointerdown', () => this.audio.unlock(), { passive: true });

    const setKey = (code, down) => {
      switch (code) {
        case 'ArrowLeft': case 'KeyA': this.keys.left = down; return true;
        case 'ArrowRight': case 'KeyD': this.keys.right = down; return true;
        case 'ArrowUp': case 'KeyW': this.keys.up = down; return true;
        case 'ArrowDown': case 'KeyS': this.keys.down = down; return true;
        case 'ShiftLeft': case 'ShiftRight': case 'Space': this.keys.drift = down; return true;
        default: return false;
      }
    };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (setKey(e.code, true)) this.audio.unlock();
      if (e.repeat) return;

      if (e.code === 'KeyM') this.toggleMute();
      else if (e.code === 'KeyT') this.cycleRadio();
      else if (e.code === 'KeyC') this.cycleCamera();
      else if (e.code === 'KeyF') this.toggleFullscreen();
      else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'countdown') this.setPaused(true);
        else if (this.mode === 'paused') this.setPaused(false);
      } else if (e.code === 'KeyR' && this.mode !== 'title') this.startRace(false);
      else if (e.code === 'Enter' && (this.mode === 'title' || this.mode === 'finished' || this.mode === 'gameover')) {
        this.startRace(false);
      }
    });
    window.addEventListener('keyup', (e) => setKey(e.code, false));
    window.addEventListener('blur', () => {
      this.keys.left = this.keys.right = this.keys.up = this.keys.down = this.keys.drift = false;
      this.resetAnalogSteer();
    });

    this.ui.btnPlay.addEventListener('click', () => this.startRace(false));
    this.ui.btnRaceAgain.addEventListener('click', () => this.startRace(false));
    this.ui.btnRestartPause.addEventListener('click', () => this.startRace(false));
    this.ui.btnResume.addEventListener('click', () => this.setPaused(false));
    this.ui.btnQuit.addEventListener('click', () => this.returnToTitle());
    this.ui.btnBackTitle.addEventListener('click', () => this.returnToTitle());
    this.ui.btnPause.addEventListener('click', () => this.setPaused(this.mode !== 'paused'));
    this.ui.btnMute.addEventListener('click', () => this.toggleMute());
    this.ui.btnRadio.addEventListener('click', () => this.cycleRadio());
    if (this.ui.btnCam) this.ui.btnCam.addEventListener('click', () => this.cycleCamera());
    if (this.ui.btnCrt) this.ui.btnCrt.addEventListener('click', () => this.toggleCrt());
    if (this.ui.btnCrtTitle) this.ui.btnCrtTitle.addEventListener('click', () => this.toggleCrt());
    if (this.ui.btnCrtPause) this.ui.btnCrtPause.addEventListener('click', () => this.toggleCrt());
    if (this.ui.btnSteerTitle) this.ui.btnSteerTitle.addEventListener('click', () => this.toggleSteerMode());
    if (this.ui.btnSteerPause) this.ui.btnSteerPause.addEventListener('click', () => this.toggleSteerMode());
    if (this.ui.btnSettingsTitle) this.ui.btnSettingsTitle.addEventListener('click', () => this.toggleTitleSettings());
    if (this.ui.titleGameHeading) this.ui.titleGameHeading.addEventListener('click', () => this.registerDevSecretTap());
    if (this.ui.pauseModalHeading) this.ui.pauseModalHeading.addEventListener('click', () => this.registerDevSecretTap());
    if (this.ui.devSpawnBtns) {
      for (const btn of this.ui.devSpawnBtns) {
        btn.addEventListener('click', () => this.setDevSpawnFrac(btn.dataset.spawn));
      }
    }
    if (this.ui.devHideBtns) {
      for (const btn of this.ui.devHideBtns) {
        btn.addEventListener('click', () => this.setDevMode(false, true));
      }
    }
    if (this.ui.modeBtns) {
      for (const btn of this.ui.modeBtns) {
        btn.addEventListener('click', () => this.setGameMode(btn.dataset.mode));
      }
    }
    if (this.ui.courseBtns) {
      for (const btn of this.ui.courseBtns) {
        btn.addEventListener('click', () => this.setCourse(btn.dataset.course));
      }
    }
    if (this.ui.carBtns) {
      for (const btn of this.ui.carBtns) {
        btn.addEventListener('click', () => this.setPlayerCar(btn.dataset.car));
      }
    }
    if (this.ui.trafficBtns) {
      for (const btn of this.ui.trafficBtns) {
        btn.addEventListener('click', () => this.setTrafficDensity(btn.dataset.traffic));
      }
    }
    if (this.ui.qualityBtns) {
      for (const btn of this.ui.qualityBtns) {
        btn.addEventListener('click', () => this.setVisualQuality(btn.dataset.quality));
      }
    }
    if (this.ui.resBtns) {
      for (const btn of this.ui.resBtns) {
        btn.addEventListener('click', () => this.setResMode(btn.dataset.res));
      }
    }
    if (this.ui.btnPostFxTitle) {
      this.ui.btnPostFxTitle.addEventListener('click', () => this.togglePostFx());
    }
    if (this.ui.btnPostFxPause) {
      this.ui.btnPostFxPause.addEventListener('click', () => this.togglePostFx());
    }
    if (this.ui.btnFpsTitle) {
      this.ui.btnFpsTitle.addEventListener('click', () => this.toggleFps());
    }
    if (this.ui.btnFpsPause) {
      this.ui.btnFpsPause.addEventListener('click', () => this.toggleFps());
    }
    if (this.ui.roadToneBtns) {
      for (const btn of this.ui.roadToneBtns) {
        btn.addEventListener('click', () => this.setRoadTone(btn.dataset.roadTone));
      }
    }
    if (this.ui.roadSheenBtns) {
      for (const btn of this.ui.roadSheenBtns) {
        btn.addEventListener('click', () => this.setRoadSheen(btn.dataset.roadSheen));
      }
    }
    const bindVol = (el, fn) => {
      if (el) el.addEventListener('input', (e) => fn(e.target.value));
    };
    bindVol(this.ui.lightExpTitle, (v) => this.setLightingPct(v));
    bindVol(this.ui.lightExpPause, (v) => this.setLightingPct(v));
    bindVol(this.ui.volBgmTitle, (v) => this.setBgmVolumePct(v));
    bindVol(this.ui.volBgmPause, (v) => this.setBgmVolumePct(v));
    bindVol(this.ui.volSfxTitle, (v) => this.setSfxVolumePct(v));
    bindVol(this.ui.volSfxPause, (v) => this.setSfxVolumePct(v));
    if (this.ui.btnFullscreen) this.ui.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());
    if (this.ui.btnTitleFs) this.ui.btnTitleFs.addEventListener('click', () => this.toggleFullscreen());
    document.addEventListener('fullscreenchange', () => this.syncFullscreenUi());
    document.addEventListener('webkitfullscreenchange', () => this.syncFullscreenUi());

    if (this.ui.btnDismissRotate) {
      this.ui.btnDismissRotate.addEventListener('click', () => {
        document.body.classList.add('rotate-dismissed');
      });
    }

    if (this.ui.tcAuto) {
      this.ui.tcAuto.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.autoGas = !this.autoGas;
        this.syncAutoGasUi();
        this.audio.playSfx('ui_click');
      });
    }

    // True multi-touch pointer Sets per action so drifting while steering/braking works seamlessly!
    const activePointers = {
      left: new Set(),
      right: new Set(),
      up: new Set(),
      down: new Set(),
      drift: new Set(),
    };
    const syncBtnVisual = (el, on) => {
      if (el) el.classList.toggle('pressed', on);
    };
    const setActionPointer = (k, el, pid, down) => {
      const s = activePointers[k];
      if (!s) return;
      if (down) s.add(pid);
      else s.delete(pid);
      const isDown = s.size > 0;
      this.keys[k] = isDown;
      syncBtnVisual(el, isDown);
    };

    const bindMultiHold = (el, k) => {
      if (!el) return;
      const dn = (e) => {
        e.preventDefault();
        this.audio.unlock();
        el.setPointerCapture?.(e.pointerId);
        setActionPointer(k, el, e.pointerId, true);
      };
      const up = (e) => {
        e.preventDefault();
        setActionPointer(k, el, e.pointerId, false);
      };
      el.addEventListener('pointerdown', dn);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    bindMultiHold(this.ui.tcBrake, 'down');
    bindMultiHold(this.ui.tcDrift, 'drift');
    bindMultiHold(this.ui.tcGas, 'up');

    // Left-thumb binary steering pad (BTNS mode) with fluid slide left <-> right tracking
    if (this.ui.touchSteerPad) {
      const steerPad = this.ui.touchSteerPad;
      const steerTouches = new Map(); // pointerId -> 'left' | 'right'
      const applySteerState = () => {
        let l = false;
        let r = false;
        for (const dir of steerTouches.values()) {
          if (dir === 'left') l = true;
          else if (dir === 'right') r = true;
        }
        this.keys.left = l;
        this.keys.right = r;
        syncBtnVisual(this.ui.tcLeft, l);
        syncBtnVisual(this.ui.tcRight, r);
      };
      const pickDir = (clientX) => {
        const rect = this._steerPadRect || (this._steerPadRect = steerPad.getBoundingClientRect());
        return clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
      };
      steerPad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this._steerPadRect = steerPad.getBoundingClientRect();
        steerPad.setPointerCapture?.(e.pointerId);
        steerTouches.set(e.pointerId, pickDir(e.clientX));
        applySteerState();
      });
      steerPad.addEventListener('pointermove', (e) => {
        if (!steerTouches.has(e.pointerId)) return;
        e.preventDefault();
        steerTouches.set(e.pointerId, pickDir(e.clientX));
        applySteerState();
      });
      const clearSteer = (e) => {
        if (!steerTouches.has(e.pointerId)) return;
        e.preventDefault();
        steerTouches.delete(e.pointerId);
        applySteerState();
      };
      steerPad.addEventListener('pointerup', clearSteer);
      steerPad.addEventListener('pointercancel', clearSteer);
      steerPad.addEventListener('lostpointercapture', clearSteer);
    }

    // Left-thumb spring-centered analog steering slider (SLIDER mode, dedicated pointerId + zero-reflow rect cache)
    if (this.ui.touchSteerSlider && this.ui.steerSliderTrack && this.ui.steerSliderPuck) {
      const sliderEl = this.ui.touchSteerSlider;
      const trackEl = this.ui.steerSliderTrack;
      const puckEl = this.ui.steerSliderPuck;
      const DEADZONE = 0.035;

      const updateFromClientX = (clientX) => {
        const rect = this._sliderTrackRect || (this._sliderTrackRect = trackEl.getBoundingClientRect());
        const puckHalf = this._sliderPuckHalf || (this._sliderPuckHalf = (puckEl.offsetWidth || 44) * 0.5);
        const usableHalf = Math.max(12, rect.width * 0.5 - puckHalf - 4);
        const centerX = rect.left + rect.width * 0.5;
        const raw = clamp((clientX - centerX) / usableHalf, -1, 1);

        let v = 0;
        if (Math.abs(raw) > DEADZONE) {
          v = Math.sign(raw) * ((Math.abs(raw) - DEADZONE) / (1 - DEADZONE));
        }
        const av = Math.abs(v);
        const shaped = Math.sign(v) * (0.55 * av + 0.45 * Math.pow(av, 1.85));

        this.analogSteer = shaped;
        this.analogSteerActive = true;
        const px = raw * usableHalf;
        puckEl.style.transform = `translate(calc(-50% + ${px.toFixed(1)}px), -50%)`;
        sliderEl.style.setProperty('--steer-abs', Math.abs(raw).toFixed(3));
        sliderEl.style.setProperty('--steer-shift', raw < 0 ? '-100%' : '0%');
        sliderEl.classList.add('active');
        sliderEl.classList.toggle('steer-left', shaped < -0.04);
        sliderEl.classList.toggle('steer-right', shaped > 0.04);
        sliderEl.setAttribute('aria-valuenow', String(Math.round(shaped * 100)));
      };

      sliderEl.addEventListener('pointerdown', (e) => {
        if (this.steerSliderPointerId !== null) return;
        e.preventDefault();
        this.audio.unlock();
        this._sliderTrackRect = trackEl.getBoundingClientRect();
        this._sliderPuckHalf = (puckEl.offsetWidth || 44) * 0.5;
        this.steerSliderPointerId = e.pointerId;
        sliderEl.setPointerCapture?.(e.pointerId);
        updateFromClientX(e.clientX);
      });

      sliderEl.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.steerSliderPointerId) return;
        e.preventDefault();
        updateFromClientX(e.clientX);
      });

      const releaseSlider = (e) => {
        if (e.pointerId !== this.steerSliderPointerId) return;
        e.preventDefault();
        this.resetAnalogSteer();
      };
      sliderEl.addEventListener('pointerup', releaseSlider);
      sliderEl.addEventListener('pointercancel', releaseSlider);
      sliderEl.addEventListener('lostpointercapture', releaseSlider);
    }
  }

  isFullscreen() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      window.navigator.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches
    );
  }

  syncFullscreenUi() {
    const active = this.isFullscreen();
    if (this.ui.iconFsEnter) this.ui.iconFsEnter.classList.toggle('hidden', active);
    if (this.ui.iconFsExit) this.ui.iconFsExit.classList.toggle('hidden', !active);
    if (this.ui.btnTitleFs) this.ui.btnTitleFs.textContent = active ? 'EXIT FULL' : 'FULLSCREEN';
    this.handleResize();
  }

  showIosFullscreenHint() {
    const toast = document.getElementById('ios-fs-toast');
    if (toast) {
      toast.classList.remove('hidden');
      const closeBtn = document.getElementById('ios-fs-toast-close');
      if (closeBtn && !closeBtn.dataset.bound) {
        closeBtn.dataset.bound = '1';
        closeBtn.addEventListener('click', () => toast.classList.add('hidden'));
      }
      clearTimeout(this._iosFsToastTimer);
      this._iosFsToastTimer = setTimeout(() => toast.classList.add('hidden'), 6000);
    }
    this.showCallout('iOS: SHARE → ADD TO HOME SCREEN', 'normal', 2.4);
  }

  async toggleFullscreen() {
    this.audio.unlock();
    this.audio.playSfx('ui_click');
    const docEl = document.documentElement;
    const isPwaStandalone = Boolean(
      window.navigator.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches
    );
    if (isPwaStandalone && !document.fullscreenElement && !document.webkitFullscreenElement) {
      this.syncFullscreenUi();
      return;
    }
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } else {
        const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (req) {
          await req.call(docEl);
          if (screen.orientation?.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } else {
          // iPhone Safari/Chrome do not support Fullscreen API on non-video elements
          this.showIosFullscreenHint();
        }
      }
    } catch {
      this.showIosFullscreenHint();
    }
    this.syncFullscreenUi();
  }

  toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.syncAudioUi();
  }

  cycleRadio() {
    this.audio.unlock();
    const st = this.audio.nextStation();
    localStorage.setItem(STORAGE_STATION_KEY, String(this.audio.getStationIndex()));
    this.audio.playSfx('ui_click');
    this.syncAudioUi();
    if (this.mode === 'playing') this.showCallout(`FM · ${st.name}`, 'normal', 1.1);
  }

  cycleCamera() {
    this.camModeIdx = (this.camModeIdx + 1) % CAMERA_MODES.length;
    const cm = CAMERA_MODES[this.camModeIdx];
    if (this.ui.btnCam) this.ui.btnCam.textContent = cm.label;
    // Keep F40 visible in ALL views including Hood/Bonnet cam so its curved red nose frames the lower edge!
    this.player.group.visible = true;
    this.showCallout(`CAM · ${cm.label}`, 'normal', 0.75);
  }

  handleResize() {
    this._steerPadRect = null;
    this._sliderTrackRect = null;
    this._sliderPuckHalf = 0;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    const dpr = this.getEffectivePixelRatio();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    if (this.postFx) {
      this.postFx.configure(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)), this.visualQuality);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  startRace(silent = false) {
    if (!silent) {
      this.audio.unlock();
      this.audio.playSfx('ui_click');
      // On real touch devices, politely attempt fullscreen + landscape lock on Start gesture
      if (this.isTouch && !window.location.search.includes('mobilePreview=1')) {
        try {
          if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
          }
          if (screen.orientation?.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } catch {
          // Silently ignored on iOS Safari / desktop browsers
        }
      }
    }
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    if (this.renderer?.shadowMap) this.renderer.shadowMap.needsUpdate = true;
    this.physics.reset(18, 0);
    this.timeLeft = START_TIME;
    this.elapsedTime = 0;
    this.stageStartElapsed = 0;
    this.stageSplits = [];
    this.preCheckpointDingedFor = -1;
    this.lastPreCheckpointStage = -1;
    this.nextStagePending = null;
    this.cpBannerTimer = 0;
    this.exhaustPopTimer = 0;
    this.tunnelGlareTimer = 0;
    this.audio.setTunnelReverb(0.0);
    this.setHeadlightsIntensity((this.courseId === 'wangan_night' || this.initialBiome === 'hk_mongkok') ? 1.0 : 0.0);
    this.passFlashTimer = 0;
    this.prevGear = 1;
    this.prevThrottle = false;
    this.lastLowSec = 11;
    this.countdownTimer = 2.6;
    this.lastDigit = 4;
    this.camInitialized = false;
    this.player.group.visible = true;
    this.mode = 'countdown';

    this.toggleTitleSettings(false);
    this.ui.titleScreen.classList.add('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.resultScreen.classList.add('hidden');
    this.ui.hudTop.classList.remove('hidden');
    this.ui.hudBottom.classList.remove('hidden');
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.remove('hidden');
    if (this.ui.hudNextStage) this.ui.hudNextStage.classList.add('hidden');
    if (this.ui.checkpointBanner) this.ui.checkpointBanner.classList.add('hidden');
    if (this.ui.passStack) this.ui.passStack.innerHTML = '';
    if (!silent) {
      this.audio.startMusic();
      this.audio.playVoiceCue('get_ready');
    }
    this._hudCache = {};
    this.updateHud();
  }

  setPaused(pause) {
    if (pause && (this.mode === 'playing' || this.mode === 'countdown')) {
      this.prevMode = this.mode;
      this.mode = 'paused';
      this.resetAnalogSteer();
      this.ui.pauseScreen.classList.remove('hidden');
      this.audio.updateEngine({ active: false, speedRatio: 0, rpm: 0, gear: 1, carId: this.carId });
    } else if (!pause && this.mode === 'paused') {
      this.mode = this.prevMode || 'playing';
      this.ui.pauseScreen.classList.add('hidden');
      this.lastFrame = performance.now();
    }
  }

  returnToTitle() {
    this.audio.stopMusic();
    this.audio.cancelVoice();
    this.audio.setTunnelReverb(0.0);
    this.tunnelGlareTimer = 0;
    this.audio.updateEngine({ active: false, speedRatio: 0, rpm: 0, gear: 1, carId: this.carId });
    this.mode = 'title';
    this.resetAnalogSteer();
    this.setHeadlightsIntensity((this.courseId === 'wangan_night' || this.initialBiome === 'hk_mongkok') ? 1.0 : 0.0);
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    this.physics.reset(26, 0);
    this.physics.speed = 52;
    this.camInitialized = false;
    this.player.group.visible = true;
    this.speedLinesGroup.visible = false;
    this.passFlashMesh.visible = false;
    this.ui.titleScreen.classList.remove('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.resultScreen.classList.add('hidden');
    this.ui.hudTop.classList.add('hidden');
    this.ui.hudBottom.classList.add('hidden');
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.add('hidden');
    this.syncCourseUi();
  }

  finishRace(victory) {
    this.mode = victory ? 'finished' : 'gameover';
    this.audio.setTunnelReverb(0.0);
    this.resetAnalogSteer();
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.add('hidden');
    if (this.ui.hudNextStage) this.ui.hudNextStage.classList.add('hidden');

    const cfg = this.getCourseConfig();
    if (victory) {
      const finalStageIdx = cfg.stageCount - 1;
      if (!this.stageSplits.some((sp) => sp.stageIndex === finalStageIdx)) {
        const finalId = this.routeHistory[this.routeHistory.length - 1]
          || (cfg.id === 'wangan' || cfg.id === 'wangan_night' ? 'tokyo_port' : (cfg.id === 'hongkong' || cfg.id === 'hongkong_west') ? 'hk_taikoo' : 'neon');
        this.stageSplits.push({
          stageIndex: finalStageIdx,
          biomeId: finalId,
          name: BIOMES[finalId]?.name || finalId,
          splitSec: Math.max(0.1, this.elapsedTime - this.stageStartElapsed),
        });
      }
      const bonus = Math.floor(this.timeLeft * 250);
      this.physics.score += bonus;
      this.finishCelebration = 4.5;
      this.audio.playSfx('finish');
      this.audio.playVoiceCue('congratulations');
      this.showCallout(`GOAL! BONUS +${bonus}!`, 'good', 2.0);
    } else {
      this.audio.playSfx('gameover');
      this.showCallout('TIME UP!', 'warn', 1.5);
    }

    const finalScore = Math.floor(this.physics.score);
    const isNewBest = finalScore > this.bestScore;
    if (isNewBest) {
      this.bestScore = finalScore;
      localStorage.setItem(cfg.bestScoreKey, String(finalScore));
    }
    if (victory && (this.bestTime === null || this.elapsedTime < this.bestTime)) {
      this.bestTime = this.elapsedTime;
      localStorage.setItem(cfg.bestTimeKey, String(this.elapsedTime));
    }

    this.ui.resultEyebrow.textContent = victory ? 'GOAL' : 'TIME UP';
    this.ui.resultTitle.textContent = victory ? cfg.clearTitle : 'RACE OVER';
    this.ui.resultRoute.textContent = this.routeHistory.map((id) => BIOMES[id]?.name || id).join('  →  ');
    this.renderGoalSplits();
    this.ui.resScore.textContent = fmtScore(finalScore);
    this.ui.resBest.textContent = fmtScore(this.bestScore);
    this.ui.resTime.textContent = fmtSplit(this.elapsedTime);
    this.ui.resTopSpeed.textContent = `${Math.round(this.physics.topSpeedKmh)} KM/H`;
    this.ui.resNearMiss.textContent = String(this.physics.nearMissCount);
    this.ui.resDistance.textContent = `${(this.physics.distance / 1000).toFixed(2)} KM`;
    this.ui.resNewBest.classList.toggle('hidden', !isNewBest);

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
    void el.offsetWidth;
    this.calloutTimer = duration;
  }

  shake(dur, mag) {
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  exposeDebugHook() {
    window.__OUTRUN_DEBUG__ = () => {
      const samp = this.course.sample(this.physics.s);
      const pw = this.course.worldPos(this.physics.s, this.physics.d, 0.04);
      const activeStage = this.course.getActiveStage(this.physics.s);
      return {
        mode: this.mode,
        stageIndex: samp.stageIndex,
        biomeId: samp.biomeId,
        route: [...this.routeHistory],
        s: Number(this.physics.s.toFixed(1)),
        d: Number(this.physics.d.toFixed(2)),
        playerY: Number(pw.y.toFixed(2)),
        oceanY: Number(this.oceanY.toFixed(2)),
        oceanOpacity: Number(this.oceanOpacity.toFixed(2)),
        seaLevel: Number(activeStage.seaLevel.toFixed(2)),
        speedKmh: Math.round(this.physics.speed * MS_TO_KMH),
        score: Math.floor(this.physics.score),
        timeLeft: Number(this.timeLeft.toFixed(1)),
        drifting: this.physics.drifting,
        driftDir: this.physics.driftDir,
        driftAngle: Number(this.physics.driftAngle.toFixed(3)),
        driftIntensity: Number(this.physics.driftIntensity.toFixed(2)),
        driftScore: this.physics.driftScore,
        slipstream: Number(this.physics.slipstream.toFixed(2)),
        boostCharge: Math.round(this.physics.boostCharge),
        boosting: this.physics.boostTimer > 0,
        gear: this.physics.gear,
        cameraMode: CAMERA_MODES[this.camModeIdx].id,
        autoGas: this.autoGas,
        isTouch: this.isTouch,
        steerMode: this.steerMode,
        analogSteer: Number(this.analogSteer.toFixed(3)),
        trafficDensity: this.trafficDensity,
        trafficCount: this.traffic.length,
        trafficPoolSize: this.trafficPool.length,
        station: this.audio.getStation().shortName,
        fps: Math.round(this.smoothedFps),
        fogDensity: Number((this.scene.fog?.density ?? 0).toFixed(5)),
        exposure: Number(this.renderer.toneMappingExposure.toFixed(2)),
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        preCheckpointDingedFor: this.preCheckpointDingedFor,
        lastPreCheckpointStage: this.lastPreCheckpointStage,
        stageSplitsCount: this.stageSplits.length,
        crtEnabled: this.crtEnabled,
        visualQuality: this.visualQuality,
        resMode: this.resMode,
        postFxEnabled: this.postFxEnabled,
        postFxActive: this.isPostFxActive(),
        postFxInfo: this.postFx ? this.postFx.getInfo() : null,
        shadowsEnabled: this.renderer.shadowMap.enabled,
        cameraFar: this.camera.far,
        pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
        renderWidth: this.canvas.width,
        renderHeight: this.canvas.height,
        nextStagePending: this.nextStagePending?.id || null,
        f40AnchorsOk: Boolean(
          this.player?.bodyGroup &&
          this.player?.frontWheels?.length === 2 &&
          this.player?.rearWheels?.length === 2 &&
          this.player?.brakeLightFlares?.length === 4 &&
          this.player?.rearLeftContact &&
          this.player?.rearRightContact &&
          this.player?.diffuserEdge &&
          this.player?.exhaustLeft &&
          this.player?.exhaustCenter &&
          this.player?.exhaustRight
        ),
      };
    };

    if (this.devMode) {
      window.__OUTRUN_DEV__ = {
        setCar: (id) => {
          this.setPlayerCar(id);
          this.renderScene();
        },
        warp: (biomeId, frac = 0, speedMs = 52) => {
          const allSpecs = [...DEV_STAGE_LISTS.wangan, ...DEV_STAGE_LISTS.coastal, ...DEV_STAGE_LISTS.hongkong, ...DEV_STAGE_LISTS.hongkong_west];
          const spec = allSpecs.find((s) => s.biomeId === biomeId);
          if (!spec) return false;
          this.devSpawnFrac = clamp(Number(frac) || 0, 0, 0.92);
          this.jumpToDevStage(spec);
          this.physics.speed = speedMs;
          this.update(0.016);
          this.update(0.016);
          if (this.renderer?.shadowMap) this.renderer.shadowMap.needsUpdate = true;
          this.renderScene();
          return true;
        },
        pauseRender: (flag) => {
          this._devRenderHold = Boolean(flag);
        },
        snap: () => {
          if (this.renderer?.shadowMap) this.renderer.shadowMap.needsUpdate = true;
          this.renderScene();
          return this.canvas.toDataURL('image/png');
        },
      };
    }
  }

  renderScene() {
    if (!this.isPostFxActive()) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const vis = this._lastRoadVis || (this.activeBiome ? getStageVisual(this.activeBiome, 0, this.courseId) : null);
    let nightMix = 0.0;
    if (this._lastRoadInBore) {
      nightMix = 1.0;
    } else if (vis) {
      const starFactor = clamp((vis.stars || 0) * 1.15, 0, 1);
      const elevFactor = clamp((0.16 - (vis.sunElev ?? 0.2)) / 0.24, 0, 1);
      nightMix = clamp(Math.max(starFactor, elevFactor), 0, 1);
    }

    // Edge-only speed radial blur (masked to outer periphery in shader) + subtle boost chroma
    const speedKmh = (this.physics?.speed || 0) * MS_TO_KMH;
    const speedFrac = clamp((speedKmh - 205) / 135, 0, 1);
    const boostAmt = this.physics?.boostTimer > 0 ? 1.0 : 0.0;
    const slipAmt = clamp(this.physics?.slipstream || 0, 0, 1);
    const radialBlur = (speedFrac * 0.009 + boostAmt * 0.008 + slipAmt * 0.005);
    const chroma = boostAmt * 0.0042 + slipAmt * 0.0022;

    this.postFx.render(this.scene, this.camera, {
      nightMix,
      radialBlur,
      chroma,
    });
  }

  // ==================== MAIN LOOP ====================
  loop(now) {
    const rawDt = (now - this.lastFrame) / 1000;
    const dt = clamp(rawDt, 0.001, 0.05);
    this.lastFrame = now;
    this.globalTime += dt;
    if (rawDt > 0.001 && rawDt < 0.25) {
      this.smoothedFps = lerp(this.smoothedFps, 1 / rawDt, 1 - Math.exp(-7.5 * dt));
    }
    if (this.showFps && this.ui?.fpsValue && this.ui?.fpsBadge) {
      this._fpsUiTimer = (this._fpsUiTimer || 0) + dt;
      if (this._fpsUiTimer >= 0.25) {
        this._fpsUiTimer = 0;
        const fpsInt = Math.max(1, Math.round(this.smoothedFps));
        this.ui.fpsValue.textContent = String(fpsInt);
        this.ui.fpsBadge.classList.toggle('fps-mid', fpsInt < 55 && fpsInt >= 30);
        this.ui.fpsBadge.classList.toggle('fps-low', fpsInt < 30);
      }
    }

    const requestShadowRefresh = () => {
      if (!this.renderer.shadowMap.enabled) return;
      this._shadowFrameCounter = (this._shadowFrameCounter + 1) | 0;
      const skip = this.smoothedFps > 75
        ? Math.max(2, this.qualityPreset?.shadowSkip || 1)
        : (this.qualityPreset?.shadowSkip || 1);
      if (skip <= 1 || (this._shadowFrameCounter % skip) === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    };

    if (this.mode !== 'paused') {
      this._pausedRendered = false;
      this.update(dt);
      if (!this._devRenderHold) {
        requestShadowRefresh();
        this.renderScene();
      }
    } else if (!this._pausedRendered) {
      this._pausedRendered = true;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderScene();
    }
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.ui.callout.classList.add('hidden');
    }
    if (this.cpBannerTimer > 0) {
      this.cpBannerTimer -= dt;
      if (this.cpBannerTimer <= 0 && this.ui.checkpointBanner) {
        this.ui.checkpointBanner.classList.add('hidden');
      }
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.exhaustPopTimer > 0) this.exhaustPopTimer = Math.max(0, this.exhaustPopTimer - dt);
    if (this.tunnelGlareTimer > 0) this.tunnelGlareTimer = Math.max(0, this.tunnelGlareTimer - dt);
    if (this.passFlashTimer > 0) this.passFlashTimer = Math.max(0, this.passFlashTimer - dt);

    // Animate sky dome, sunlit ocean shader & lighthouse beams
    this.sky.mat.uniforms.uTime.value = this.globalTime;
    this.oceanMat.uniforms.uTime.value = this.globalTime;
    for (const sg of this.stageGroups) {
      for (const beam of sg.animated) beam.rotation.y += dt * 1.1;
    }

    this.blendBiomeTowards(this.targetBiome, dt);
    this.stepBackgroundStreaming();

    const throttleHeld = Boolean(this.keys.up || (this.autoGas && !this.keys.down));

    // Update active mode physics
    if (this.mode === 'title') {
      this.updateAttract(dt);
    } else if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const dig = Math.ceil(this.countdownTimer);
      if (dig < this.lastDigit && dig >= 1 && dig <= 3) {
        this.lastDigit = dig;
        this.ui.countdownText.textContent = String(dig);
        this.audio.playSfx('countdown');
      }
      this.physics.rpm = throttleHeld ? lerp(this.physics.rpm, 0.88, dt * 6) : lerp(this.physics.rpm, 0.2, dt * 4);
      this.audio.updateEngine({ speedRatio: 0.08, rpm: this.physics.rpm, gear: 1, active: true, isEV: Boolean(this.player?.isEV), carId: this.carId, throttle: throttleHeld ? 1 : 0 });
      this.physics.stepTraffic(dt, this.traffic, this.course, true, this.getTrafficDensityMult());
      if (this.countdownTimer <= 0) {
        this.mode = 'playing';
        this.ui.countdownText.textContent = 'GO!';
        this.audio.playSfx('go');
        if (throttleHeld) this.physics.speed = 10;
        setTimeout(() => this.ui.countdownOverlay.classList.add('hidden'), 500);
      }
    } else if (this.mode === 'finished' || this.mode === 'gameover') {
      this.physics.speed = Math.max(0, this.physics.speed - 18 * dt);
      this.physics.s += this.physics.speed * dt;
      this.physics.stepTraffic(dt, this.traffic, this.course, true, this.getTrafficDensityMult());
      if (this.mode === 'finished') this.updateFireworks(dt);
      this.audio.updateEngine({ speedRatio: this.physics.speed / TOP_SPEED, rpm: 0.2, gear: 1, active: this.physics.speed > 4, isEV: Boolean(this.player?.isEV), carId: this.carId, throttle: 0 });
    } else {
      // Active Racing!
      this.elapsedTime += dt;
      if (!this.isPreviewOnly && this.gameMode !== 'freerun') {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        const ws = Math.ceil(this.timeLeft);
        if (ws <= 10 && ws >= 1 && ws < this.lastLowSec) {
          this.lastLowSec = ws;
          this.audio.playSfx('low_time');
        } else if (ws > 10) this.lastLowSec = 11;
        if (this.timeLeft <= 0) {
          this.finishRace(false);
          return;
        }
      }

      const roadSample = this.course.sample(this.physics.s);
      const physEvents = this.physics.step(
        dt,
        {
          ...this.keys,
          autoGas: this.autoGas,
          analogSteer: this.analogSteer,
          analogSteerActive: this.analogSteerActive,
        },
        roadSample
      );
      const trafEvents = this.physics.stepTraffic(dt, this.traffic, this.course, false, this.getTrafficDensityMult());
      this.handleEvents(physEvents);
      this.handleEvents(trafEvents);

      // Subtle micro camera shake when riding textured rumble strips at speed
      if (
        Math.abs(this.physics.d) > roadSample.halfWidth - 1.35 &&
        !this.physics.offroad &&
        this.physics.speed > 28
      ) {
        this.shake(0.06, 0.085);
      }

      // Fork banner, early time-sliced background builds & zero-teleport branch/linear stage transitions!
      const curStage = this.course.getCurrentStage();
      const localS = this.physics.s - curStage.startGlobalS;
      if (!curStage.isFinal && !curStage.committedSide) {
        if (curStage.hasFork) {
          // Kick off time-sliced background build & GPU warm well before fork (>2000m ahead)
          if (localS >= STAGE_LEN * 0.32) {
            this.ensurePreviewMounted(curStage.stageIndex, 'left');
            const leftBuilding = this._stageBuildJobs.some(
              (q) => q.stageData.stageIndex === curStage.stageIndex + 1 && q.previewSide === 'left'
            );
            if (localS >= STAGE_LEN * 0.50 || !leftBuilding) {
              this.ensurePreviewMounted(curStage.stageIndex, 'right');
            }
          }

          if (!this.forkAnnounced && localS >= FORK_WIDEN_START - 210) {
            this.forkAnnounced = true;
            const lb = BIOMES[curStage.biome.nextLeft];
            const rb = BIOMES[curStage.biome.nextRight];
            this.ui.forkLeftName.textContent = lb.name.toUpperCase();
            this.ui.forkRightName.textContent = rb.name.toUpperCase();
            this.ui.forkBanner.classList.remove('hidden');
            this.audio.playSfx('fork');
          }

          // Capture exact pre-commit world camera position & look target so commit has 0.00m camera jump!
          let preCamX = 0, preCamZ = 0, preLookX = 0, preLookZ = 0;
          const cm = CAMERA_MODES[this.camModeIdx];
          if (this.camInitialized && localS >= FORK_COMMIT_S - 16) {
            const prePose = this.course.sample(this.physics.s);
            preCamX = prePose.x + prePose.rx * this.camLatD - prePose.fx * this.camBackDist;
            preCamZ = prePose.z + prePose.rz * this.camLatD - prePose.fz * this.camBackDist;
            const preLookPose = this.course.sample(this.physics.s + cm.lookAhead);
            preLookX = preLookPose.x + preLookPose.rx * this.camLookD;
            preLookZ = preLookPose.z + preLookPose.rz * this.camLookD;
          }

          // Seamless commit BEFORE gore barrels so next stage is already mounted ahead!
          const commit = this.course.checkForkCommit(this.physics.s, this.physics.d);
          if (commit) {
            this.physics.s = commit.newS;
            this.physics.d = commit.newD; // EXACT sub-millimeter jump!

            // Re-project camera spline-relative offsets into the committed branch basis -> 0.00m camera teleport!
            if (this.camInitialized) {
              const postPose = this.course.sample(this.physics.s);
              const dxC = preCamX - postPose.x;
              const dzC = preCamZ - postPose.z;
              this.camLatD = dxC * postPose.rx + dzC * postPose.rz;
              if (cm.id !== 'hood') {
                const projectedBack = -(dxC * postPose.fx + dzC * postPose.fz);
                this.camBackDist = clamp(projectedBack, cm.back - 2.0, cm.back + 2.0);
              }
              const postLookPose = this.course.sample(this.physics.s + cm.lookAhead);
              this.camLookD = (preLookX - postLookPose.x) * postLookPose.rx + (preLookZ - postLookPose.z) * postLookPose.rz;
            }

            // Hand off preview traffic smoothly (0m jump on chosen branch!) & project in-fork traffic identically
            const oldStart = commit.oldStage.startGlobalS;
            const lanes = [-6.4, -2.15, 2.15, 6.4];
            for (const car of this.traffic) {
              if (car.previewBranch) {
                if (car.previewBranch === commit.side) {
                  car.previewBranch = null; // Already at exact s/d on commit.nextStage!
                } else {
                  car.previewBranch = null;
                  car.s = commit.nextStage.startGlobalS + 280 + Math.random() * 260;
                  car.targetD = lanes[Math.floor(Math.random() * lanes.length)];
                  car.d = car.targetD;
                  car.nearMissAwarded = false;
                }
                continue;
              }
              const cLocal = car.s - oldStart;
              if (cLocal >= FORK_SPLIT_START) {
                const onRight = car.d >= 0;
                const chosenRight = commit.side === 'right';
                if (onRight === chosenRight) {
                  const t = clamp((cLocal - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START), 0, 1);
                  const u = t * t * (3 - 2 * t);
                  const center = (chosenRight ? 1 : -1) * (9.0 + 22.0 * u);
                  const duDs = (6 * t * (1 - t)) / (STAGE_LEN - FORK_SPLIT_START);
                  const angle = Math.atan((chosenRight ? 1 : -1) * 22.0 * duDs);
                  const relD = car.d - center;
                  car.d = clamp(relD * Math.cos(angle), -6.8, 6.8);
                  car.targetD = car.d;
                  car.s += relD * Math.sin(angle);
                } else {
                  car.s = commit.nextStage.startGlobalS + 280 + Math.random() * 260;
                  car.targetD = lanes[Math.floor(Math.random() * lanes.length)];
                  car.d = car.targetD;
                  car.nearMissAwarded = false;
                }
              }
            }

            // Promote & reveal already-built chosen stage (zero rebuild hitch!), hide its fork stub, and cancel/expire unchosen!
            const oldGroup = this.stageGroups.find(
              (sg) => sg.stageIndex === commit.oldStage.stageIndex && sg.previewSide === null
            );
            if (oldGroup?.stubs?.[commit.side]) {
              oldGroup.stubs[commit.side].visible = false;
            }
            let chosenGroup = this.stageGroups.find(
              (sg) => sg.stageIndex === commit.nextStage.stageIndex && sg.previewSide === commit.side
            );
            if (!chosenGroup) {
              chosenGroup = this.flushQueuedStage(commit.nextStage.stageIndex, commit.side);
            }
            if (chosenGroup) {
              chosenGroup.group.visible = true;
              chosenGroup.previewSide = null;
              chosenGroup.discardAfterS = null;
            } else {
              this.mountStage(commit.nextStage, null);
            }
            this._cancelQueuedStage(commit.nextStage.stageIndex, commit.unchosenSide);
            const unchosenGroup = this.stageGroups.find(
              (sg) => sg.stageIndex === commit.nextStage.stageIndex && sg.previewSide === commit.unchosenSide
            );
            if (unchosenGroup) {
              unchosenGroup.group.visible = false;
              unchosenGroup.discardAfterS = commit.oldStage.endGlobalS + 120;
            }

            this.forkAnnounced = false;
            this.ui.forkBanner.classList.add('hidden');
            // Surface NEXT STAGE badge until crossing the checkpoint arch
            this.nextStagePending = commit.nextStage.biome;
            if (this.ui.hudNextStage && this.ui.hudNextStageName) {
              this.ui.hudNextStageName.textContent = commit.nextStage.biome.name.toUpperCase();
              this.ui.hudNextStage.classList.remove('hidden');
            }
          }
        } else if (curStage.nextStageId) {
          if (localS >= STAGE_LEN * 0.35 && localS < STAGE_LEN - 1100) {
            const linPreview = this.course.ensureLinearPreviewStage(curStage.stageIndex);
            if (linPreview) this.queueStageBuild(linPreview, 'linear');
          }
          if (localS >= STAGE_LEN - 1100) {
            // Linear converging stage (e.g., Stage 2 -> Stage 3 Golden Cliffside, HK stages):
            // reveal already-built & GPU-warmed preview beyond fog so road & checkpoint gate connect seamlessly!
            const lin = this.course.commitLinearStage(curStage.stageIndex);
            if (lin) {
              let linGroup = this.stageGroups.find(
                (sg) => sg.stageIndex === lin.nextStage.stageIndex && sg.previewSide === 'linear'
              );
              if (!linGroup) {
                linGroup = this.flushQueuedStage(lin.nextStage.stageIndex, 'linear');
              }
              if (linGroup) {
                linGroup.group.visible = true;
                linGroup.previewSide = null;
                linGroup.discardAfterS = null;
              } else {
                this.mountStage(lin.nextStage, null);
              }
            }
          }
        }
      }

      // Pre-checkpoint "ding-ding-ding" warning bell (~2.5–3.5s before every checkpoint & Stage 5 Finish Line)
      const activeForDing = this.course.getActiveStage(this.physics.s);
      const localSForDing = this.physics.s - activeForDing.startGlobalS;
      const targetArchS = activeForDing.isFinal ? FINISH_LOCAL_S : CHECKPOINT_LOCAL_S;
      const remDist = targetArchS - localSForDing;
      const eta = remDist / Math.max(45, this.physics.speed);
      if (
        !this.isPreviewOnly &&
        remDist > 24 &&
        (eta <= 3.2 || remDist <= 230) &&
        this.preCheckpointDingedFor !== activeForDing.stageIndex
      ) {
        this.preCheckpointDingedFor = activeForDing.stageIndex;
        this.lastPreCheckpointStage = activeForDing.stageIndex;
        this.audio.playSfx('pre_checkpoint');
      }

      // Detect crossing checkpoint gantry (exact end of previous stage)
      const activeStage = activeForDing;
      if (activeStage.stageIndex > this.checkpointCrossedFor && activeStage.stageIndex > 0) {
        const prevBiomeId = this.routeHistory[this.routeHistory.length - 1];
        const splitSec = Math.max(0.1, this.elapsedTime - this.stageStartElapsed);
        this.stageSplits.push({
          stageIndex: activeStage.stageIndex - 1,
          biomeId: prevBiomeId,
          name: BIOMES[prevBiomeId]?.name || prevBiomeId,
          splitSec,
        });
        this.stageStartElapsed = this.elapsedTime;
        this.nextStagePending = null;
        if (this.ui.hudNextStage) this.ui.hudNextStage.classList.add('hidden');

        this.checkpointCrossedFor = activeStage.stageIndex;
        const nb = activeStage.biome;
        const bonus = CHECKPOINT_TIME_BONUSES[nb.id] ?? nb.timeBonus;
        this.timeLeft = Math.min(MAX_TIME_CAP, this.timeLeft + bonus);
        this.physics.score += 3500;
        if (this.routeHistory[this.routeHistory.length - 1] !== nb.id) {
          this.routeHistory.push(nb.id);
        }
        this.targetBiome = nb;
        this.biomeBlend = 0.0;
        if ((prevBiomeId === 'harbor_tunnel' && nb.id === 'tokyo_port') || (prevBiomeId === 'hk_cht' && nb.id === 'hk_cwb')) {
          this.triggerTunnelExitGlare(0.9, 0.95);
          this.audio.setTunnelReverb(0.0);
        }
        this.audio.playSfx('checkpoint');
        this.audio.playVoiceCue('checkpoint');

        if (this.ui.checkpointBanner && this.ui.checkpointExtend && this.ui.checkpointSplit) {
          this.ui.checkpointExtend.textContent = `EXTEND TIME +${bonus}s`;
          this.ui.checkpointSplit.textContent = fmtSplit(splitSec);
          this.ui.checkpointBanner.classList.remove('hidden');
          void this.ui.checkpointBanner.offsetWidth;
          this.cpBannerTimer = 2.6;
        }
        this.updateRouteMap();
      }

      // Enqueue old stage & unchosen preview meshes for chunked disposal once safely behind player
      for (let i = this.stageGroups.length - 1; i >= 0; i--) {
        const sg = this.stageGroups[i];
        const expireS = sg.discardAfterS !== null ? sg.discardAfterS : sg.endGlobalS + 220;
        if (this.physics.s > expireS) {
          this.scene.remove(sg.group);
          this.disposeStageExtras(sg.group);
          this._enqueueDisposeTree(sg.group);
          this.stageGroups.splice(i, 1);
        }
      }

      // Finish line detection on final stage
      if (!this.isPreviewOnly && activeStage.isFinal && this.physics.s - activeStage.startGlobalS >= FINISH_LOCAL_S) {
        if (this.gameMode === 'freerun') {
          this.freeRunLap += 1;
          const keepSpeed = this.physics.speed;
          const keepDist = this.physics.distance;
          const keepScore = this.physics.score;
          const keepTop = this.physics.topSpeedKmh;
          const keepNear = this.physics.nearMissCount;
          const keepD = clamp(this.physics.d, -6.5, 6.5);
          this.initCourse(this.initialBiome);
          this.applyBiomeImmediate(BIOMES[this.initialBiome]);
          this.physics.reset(24, keepD);
          this.physics.speed = Math.max(48, keepSpeed);
          this.physics.distance = keepDist;
          this.physics.score = keepScore;
          this.physics.topSpeedKmh = keepTop;
          this.physics.nearMissCount = keepNear;
          this.camInitialized = false;
          this.audio.playSfx('checkpoint');
          this.showCallout(`FREE RUN · LOOP ${this.freeRunLap}`, 'good', 1.8);
        } else {
          this.finishRace(true);
        }
      }

      this.audio.updateEngine({
        speedRatio: clamp(this.physics.speed / TOP_SPEED, 0, 1.32),
        rpm: this.physics.rpm,
        gear: this.physics.gear,
        braking: this.keys.down && this.physics.speed > 5,
        drifting: this.physics.drifting,
        driftIntensity: this.physics.driftIntensity || 0,
        crashSkid: clamp((this.physics.crashSkidTimer || 0) / 0.55, 0, 1),
        throttle: Boolean(this.keys.up || (this.autoGas && !this.keys.down)) ? 1 : 0,
        offroad: this.physics.offroad && this.physics.speed > 8,
        boosting: this.physics.boostTimer > 0,
        slipstream: this.physics.slipstream,
        active: true,
        isEV: Boolean(this.player?.isEV),
        carId: this.carId,
      });
    }

    this.syncWorldTransforms(dt);
    this.updateSkidMarks(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);
    this.updateSpeedLines(dt);
    this.updateHud(dt);
  }

  updateAttract(dt) {
    this.physics.speed = 50;
    const ahead = this.course.sample(this.physics.s + 26);
    let targetD = clamp(-ahead.curvature * 180, -3.5, 3.5);
    for (const c of this.traffic) {
      const dz = c.s - this.physics.s;
      if (dz > 0 && dz < 42 && Math.abs(c.d - targetD) < 3.2) {
        targetD = c.d > 0 ? -4.2 : 4.2;
      }
    }
    this.physics.steerAngle = lerp(this.physics.steerAngle, clamp((targetD - this.physics.d) * 0.25, -0.45, 0.45), dt * 4);
    this.physics.d = lerp(this.physics.d, targetD, dt * 1.8);
    this.physics.s += this.physics.speed * dt;
    // Loop attract mode cleanly before the fork
    if (this.physics.s > FORK_WIDEN_START - 260) {
      this.physics.s = 30;
      for (const c of this.traffic) c.s = 65 + Math.random() * 600;
    }
    this.physics.stepTraffic(dt, this.traffic, this.course, true, this.getTrafficDensityMult());
  }

  handleEvents(events) {
    for (let ei = 0; ei < events.length; ei++) {
      const ev = events[ei];
      if (ev.type === 'boost') {
        this.audio.playSfx('drift_boost');
        const isEvCar = Boolean(this.player?.isEV);
        if (!isEvCar) this.exhaustPopTimer = Math.max(this.exhaustPopTimer, 0.22);
        this.shake(0.24, ev.tier === 2 ? 0.36 : 0.24);
        const boostMsg = isEvCar
          ? (ev.tier === 2 ? 'MAX OVERDRIVE!' : 'OVERDRIVE!')
          : (ev.tier === 2 ? 'SUPER TURBO!' : 'TURBO BOOST!');
        this.showCallout(boostMsg, 'good', 0.9);
      } else if (ev.type === 'drift_ready') {
        this.audio.playSfx('ui_click');
        navigator.vibrate?.(8);
      } else if (ev.type === 'drift_end') {
        this.showCallout(`DRIFT +${ev.score}`, 'good', 0.75);
      } else if (ev.type === 'gear_shift') {
        if (!this.player?.isEV) {
          const isUpshift = ev.isUpshift !== false;
          this.audio.playSfx('gear_shift', { carId: this.carId, isUpshift });
          if (isUpshift) {
            this.exhaustPopTimer = 0.16;
          }
        }
      } else if (ev.type === 'bump') {
        const sev = clamp(ev.severity || 0.8, 0.45, 1.45);
        this.audio.playSfx('bump');
        this.shake(0.28, 0.38 + sev * 0.16);
        navigator.vibrate?.(18);
        const wp = this.player.group.position;
        const sideBias = ev.side ? ev.side * 0.75 : 0;
        for (let i = 0; i < 14; i++) {
          this.spawnParticle(
            wp.x + sideBias + (Math.random() - 0.5) * 0.7,
            wp.y + 0.65 + Math.random() * 0.35,
            wp.z + (Math.random() - 0.5) * 1.1,
            i % 3 === 0 ? 'ember' : 'spark',
            (Math.random() - 0.5) * 11 * sev + sideBias * 2.5,
            2.2 + Math.random() * 4.5 * sev,
            (Math.random() - 0.5) * 11 * sev,
            (0.55 + Math.random() * 0.35) * sev
          );
        }
        for (let i = 0; i < 4; i++) {
          this.spawnParticle(
            wp.x + (Math.random() - 0.5) * 1.2,
            wp.y + 0.22 + Math.random() * 0.18,
            wp.z + 0.6 + (Math.random() - 0.5) * 0.8,
            'dark_smoke',
            (Math.random() - 0.5) * 2.8,
            0.8 + Math.random() * 1.2,
            (Math.random() - 0.5) * 2.8,
            (0.95 + Math.random() * 0.45) * sev
          );
        }
      } else if (ev.type === 'scrape') {
        this.shake(0.1, 0.16);
        if (Math.random() < 0.7) {
          const wp = this.player.group.position;
          this.spawnParticle(
            wp.x + ev.side * 0.9,
            wp.y + 0.4,
            wp.z,
            Math.random() < 0.35 ? 'ember' : 'spark',
            -ev.side * (4.5 + Math.random() * 2.5),
            1.8 + Math.random() * 3.0,
            (Math.random() - 0.5) * 2.0,
            0.52 + Math.random() * 0.22
          );
        }
      } else if (ev.type === 'near_miss') {
        this.audio.playSfx('pass');
        let bestDist = Infinity;
        let passSide = this.physics.d >= 0 ? -1 : 1;
        for (let ti = 0; ti < this.traffic.length; ti++) {
          const c = this.traffic[ti];
          const dz = c.s - this.physics.s;
          if (dz >= -18 && dz <= 4) {
            const dist = Math.abs(dz) + Math.abs(c.d - this.physics.d);
            if (dist < bestDist) {
              bestDist = dist;
              passSide = c.d >= this.physics.d ? 1 : -1;
            }
          }
        }
        this.passFlashTimer = 0.24;
        this.passFlashSide = passSide;
        this.shake(0.11, 0.14);
        this._v0.set(passSide * 1.18, 0.48, 0.3).applyMatrix4(this.player.group.matrixWorld);
        for (let i = 0; i < 8; i++) {
          this.spawnParticle(
            this._v0.x + (Math.random() - 0.5) * 0.35,
            this._v0.y + (Math.random() - 0.5) * 0.25,
            this._v0.z + (Math.random() - 0.5) * 0.5,
            i % 2 === 0 ? 'cyan_spark' : 'spark',
            passSide * (1.8 + Math.random() * 3.0),
            1.2 + Math.random() * 2.4,
            (Math.random() - 0.5) * 3.0,
            0.48 + Math.random() * 0.22
          );
        }
        this.pushPassPopup(ev.points, ev.combo || this.physics.combo);
      } else if (ev.type === 'slipstream') {
        this.audio.playSfx('slipstream');
        this.showCallout('SLIPSTREAM!', 'good', 0.85);
      }
    }
  }

  syncWorldTransforms(dt) {
    // Player world pose from continuous spline
    const pw = this.course.worldPos(this.physics.s, this.physics.d, 0.04);
    const roadPose = this.course.sample(this.physics.s);
    const activeStage = this.course.getActiveStage(this.physics.s);
    this.updateOverheadJetliner(dt, activeStage?.biomeId === 'airport' || activeStage?.biomeId === 'hk_lantau', roadPose);
    const throttleHeld = Boolean(this.keys.up || (this.autoGas && !this.keys.down));
    const brakingNow = this.keys.down && this.physics.speed > 5;
    const boostingNow = this.physics.boostTimer > 0;
    const kDyn = 1 - Math.exp(-10 * dt);

    // Trigger crisp orange-blue exhaust pop when slamming throttle back on at speed (gas cars only)
    if (!this.player?.isEV && throttleHeld && !this.prevThrottle && this.physics.speed > 26 && this.mode === 'playing') {
      this.exhaustPopTimer = Math.max(this.exhaustPopTimer, 0.14);
    }
    this.prevThrottle = throttleHeld;
    this.prevGear = this.physics.gear;

    // Extra OutRun 2SP drift yaw so the F40's wide Pininfarina wedge profile shines in powerslides
    const targetVisualYaw = this.physics.drifting
      ? this.physics.driftDir * 0.12 * this.physics.driftIntensity
      : 0;
    this.chassisDriftYaw = lerp(this.chassisDriftYaw, targetVisualYaw, kDyn);

    this.player.group.position.set(pw.x, pw.y, pw.z);
    // Align car forward (-Z) to road heading yaw + drift slip yaw offset + damped collision yaw wobble
    this.player.group.rotation.order = 'YXZ';
    this.player.group.rotation.y =
      -pw.yaw + this.physics.driftAngle + this.chassisDriftYaw + (this.physics.crashYawImpulse || 0);
    this.player.group.rotation.x = Math.atan(pw.slope);
    this.player.group.rotation.z = pw.bank;

    // Remove previous frame's additive Phase 3 chassis offsets so models.js update() lerp stays clean
    const body = this.player.bodyGroup;
    if (body) {
      body.rotation.x -= this._extraChassisPitch;
      body.rotation.z -= this._extraChassisRoll;
    }

    this.player.update(dt, {
      speed: this.physics.speed,
      steer: this.physics.steerAngle,
      braking: brakingNow,
      boosting: boostingNow,
      drifting: this.physics.drifting,
      driftDir: this.physics.driftDir,
      pitch: pw.slope,
      time: this.globalTime,
      damageFlash: this.physics.damageFlash,
      accelFactor: throttleHeld ? 1 : 0,
    });

    // Apply OutRun 2SP sprung chassis rear squat, braking nose-dive & pronounced drift body roll (wheels stay grounded!)
    const targetSquat = boostingNow ? 1.0 : throttleHeld && this.physics.speed > 10 ? 0.42 : 0;
    const targetDive = brakingNow ? 1.0 : 0;
    const targetDriftRoll = this.physics.drifting ? this.physics.driftDir * 0.068 * this.physics.driftIntensity : 0;
    this.chassisSquat = lerp(this.chassisSquat, targetSquat, kDyn);
    this.chassisDive = lerp(this.chassisDive, targetDive, kDyn);
    this.chassisDriftRoll = lerp(this.chassisDriftRoll, targetDriftRoll, kDyn);

    this._extraChassisPitch = this.chassisSquat * 0.032 - this.chassisDive * 0.056;
    this._extraChassisRoll = this.chassisDriftRoll;
    if (body) {
      body.rotation.x += this._extraChassisPitch;
      body.rotation.z += this._extraChassisRoll;
      body.position.y -= this.chassisSquat * 0.028 + this.chassisDive * 0.022;
    }

    // Punch up rear brakeLightFlares & emissive intensity under hard braking
    if (brakingNow && this.player.brakeLightFlares) {
      if (this.player.brakeLightMat) this.player.brakeLightMat.emissiveIntensity = 5.8;
      const sx = this.carId === 'modely' ? 1.42 : 1.0;
      for (let i = 0; i < this.player.brakeLightFlares.length; i++) {
        const fl = this.player.brakeLightFlares[i];
        fl.material.opacity = 1.0;
        fl.scale.set(1.26 * sx, 1.26, 1);
      }
    }

    // Variable-count exhaust pops & roaring Turbo flames (3 F40, 2 Blackbird/Devil Z, 1 R34; hidden for EV Model 3)
    const flames = this.player.flames;
    if (flames && flames.length > 0) {
      if (this.player.isEV) {
        for (let i = 0; i < flames.length; i++) {
          if (flames[i]) flames[i].visible = false;
        }
      } else {
        const count = flames.length;
        const baseScale = this.player.exhaustFlameScale || 1.0;
        const popAmt = this.exhaustPopTimer > 0 ? clamp(this.exhaustPopTimer / 0.16, 0, 1) : 0;
        const showFlame = boostingNow || popAmt > 0.02;
        for (let i = 0; i < count; i++) {
          const fg = flames[i];
          if (!fg) continue;
          fg.visible = showFlame;
          if (!showFlame) continue;
          const flick = 0.85 + 0.38 * Math.sin(this.globalTime * 68 + i * 2.25);
          const outerM = fg.children[0]?.material;
          const coreM = fg.children[1]?.material;
          if (boostingNow) {
            const isCenter = count === 3 ? i === 1 : count === 1;
            if (outerM) {
              outerM.color.setHex(isCenter ? 0x28d7ff : 0xff6a1a);
              outerM.opacity = isCenter ? 0.90 : 0.78;
            }
            if (coreM) {
              coreM.color.setHex(isCenter ? 0xffffff : 0x66e8ff);
              coreM.opacity = 0.98;
            }
            const lenS = (isCenter ? 1.55 : 1.08) * flick * baseScale;
            const widS = (isCenter ? 1.18 : 0.96) * baseScale;
            fg.scale.set(widS, widS, lenS);
          } else {
            // Crisp orange-blue upshift/throttle backfire pops (gas cars only)
            if (outerM) {
              outerM.color.setHex(0xff5510);
              outerM.opacity = 0.85 * popAmt;
            }
            if (coreM) {
              coreM.color.setHex(0x8ae8ff);
              coreM.opacity = 0.95 * popAmt;
            }
            const s = (0.45 + 0.65 * popAmt) * flick * (count === 3 && i === 1 ? 1.15 : 0.92) * baseScale;
            fg.scale.set(0.85 * baseScale, 0.85 * baseScale, s);
          }
        }
      }
    }

    this.player.group.updateMatrixWorld(true);

    // Slipstream aerodynamic silver-cyan airflow ribbons + overhead crest arcs
    const slipStr = this.physics.slipstream || 0;
    this.slipGroup.visible = slipStr > 0.14 && this.mode === 'playing';
    if (this.slipGroup.visible) {
      for (let i = 0; i < this.slipStrips.length; i++) {
        const st = this.slipStrips[i];
        const t = (this.globalTime * (4.6 + (st.tier % 2) * 0.8) + st.phase) % 1;
        st.mesh.position.z = lerp(-3.9, 3.8, t);
        if (st.isRoof) {
          const arc = Math.sin(t * Math.PI);
          st.mesh.position.x = st.side * (0.40 + (st.tier - 4) * 0.34 + (1 - arc) * 0.12);
          st.mesh.position.y = 0.88 + arc * 0.56 + (st.tier - 4) * 0.14;
          st.mesh.rotation.x = Math.cos(t * Math.PI) * 0.24;
        } else {
          st.mesh.position.x = st.side * (1.04 + st.tier * 0.12 + Math.sin(t * Math.PI) * 0.18);
          st.mesh.position.y = 0.34 + (st.tier % 2) * 0.34 + Math.sin(t * Math.PI) * 0.08;
          st.mesh.rotation.x = 0;
        }
        st.mesh.scale.set(0.85 + 0.35 * slipStr, 1.0, 0.78 + 0.65 * slipStr);
        st.mesh.material.opacity = Math.sin(t * Math.PI) * slipStr * (st.isRoof ? 0.46 : 0.62);
      }
      for (let i = 0; i < this.slipRings.length; i++) {
        const t = (this.globalTime * 4.2 + i / this.slipRings.length) % 1;
        const r = this.slipRings[i];
        r.position.z = lerp(-5.0, 2.9, t);
        r.scale.setScalar(lerp(0.60, 1.28, t));
        r.material.opacity = (1 - t) * Math.min(1, t * 5.0) * slipStr * 0.36;
      }
    }

    // World-space wake tether filaments connecting drafted lead car's rear corners to player front fenders
    const slipTarget = this.physics.slipTarget;
    if (this.slipWakeGroup && this.slipWakeFilaments) {
      if (slipStr > 0.14 && slipTarget && this.mode === 'playing') {
        const halfW = slipTarget.halfWid || 0.92;
        const tailS = slipTarget.s - (slipTarget.halfLen || 2.1);
        if (tailS > this.physics.s + 1.8) {
          this.slipWakeGroup.visible = true;
          for (let i = 0; i < 2; i++) {
            const side = i === 0 ? -1 : 1;
            const leadCorner = this.course.worldPos(tailS, slipTarget.d + side * halfW * 0.86, 0.56);
            this._v4.set(side * 0.94, 0.56, -2.05).applyMatrix4(this.player.group.matrixWorld);
            this._v5.set(leadCorner.x, leadCorner.y, leadCorner.z);
            const dist = this._v4.distanceTo(this._v5);
            const m = this.slipWakeFilaments[i];
            if (dist > 0.5 && dist < 80) {
              m.visible = true;
              m.position.set(
                (this._v4.x + this._v5.x) * 0.5,
                (this._v4.y + this._v5.y) * 0.5,
                (this._v4.z + this._v5.z) * 0.5
              );
              m.lookAt(this._v5);
              m.scale.set(0.8 + 0.55 * slipStr, 1.0, dist);
              m.material.opacity = (0.28 + 0.34 * slipStr) * (0.78 + 0.22 * Math.sin(this.globalTime * 22 + i * 2.1));
            } else {
              m.visible = false;
            }
          }
        } else {
          this.slipWakeGroup.visible = false;
        }
      } else {
        this.slipWakeGroup.visible = false;
      }
    }

    // Directional PASS!! side-whoosh flash ribbon
    if (this.passFlashTimer > 0) {
      const ft = this.passFlashTimer / 0.24;
      this.passFlashMesh.visible = true;
      this.passFlashMesh.position.set(this.passFlashSide * 1.32, 0.58, lerp(-2.0, 2.6, 1 - ft));
      this.passFlashMesh.material.opacity = ft * 0.72;
    } else {
      this.passFlashMesh.visible = false;
    }

    // Exact world-space 4-wheel & diffuser anchor socket extraction (zero allocations!)
    this.player.rearLeftContact.getWorldPosition(this._v0);
    this.player.rearRightContact.getWorldPosition(this._v1);
    this.player.diffuserEdge.getWorldPosition(this._v2);
    if (this.player.frontLeftContact) {
      this.player.frontLeftContact.getWorldPosition(this._v8);
    } else {
      this._v8.copy(this._v0);
    }
    if (this.player.frontRightContact) {
      this.player.frontRightContact.getWorldPosition(this._v9);
    } else {
      this._v9.copy(this._v1);
    }

    const emitRearTireBurst = (type, puffsPerTire = 1, driftBillow = false) => {
      const dd = this.physics.driftDir || 0;
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const base = sideIdx === 0 ? this._v0 : this._v1;
        for (let k = 0; k < puffsPerTire; k++) {
          const px = base.x + (Math.random() - 0.5) * (driftBillow ? 0.28 : 0.12);
          const py = base.y + 0.18 + Math.random() * 0.08;
          const pz = base.z + (Math.random() - 0.5) * 0.20;
          if (driftBillow) {
            this.spawnParticle(
              px,
              py,
              pz,
              type,
              -roadPose.fx * 6.0 - dd * roadPose.rx * 2.5 + (Math.random() - 0.5) * 1.5,
              0.9 + Math.random() * 1.0,
              -roadPose.fz * 6.0 - dd * roadPose.rz * 2.5 + (Math.random() - 0.5) * 1.5,
              1.12 + Math.random() * 0.36
            );
          } else {
            this.spawnParticle(
              px,
              py,
              pz,
              type,
              (Math.random() - 0.5) * 1.4,
              0.85 + Math.random() * 1.1,
              (Math.random() - 0.5) * 1.4,
              type === 'smoke' || type === 'dark_smoke' ? 0.92 : 0.70
            );
          }
        }
      }
    };

    if (this.mode === 'playing') {
      const lW = this._v0;
      const rW = this._v1;
      const flW = this._v8;
      const frW = this._v9;
      let skidMode = '';
      if ((this.physics.crashSkidTimer || 0) > 0 && this.physics.speed > 8) {
        skidMode = 'crash';
      } else if (this.physics.drifting) {
        skidMode = 'drift';
      } else if (brakingNow && this.physics.speed > 22 && !this.physics.offroad) {
        skidMode = 'brake';
      } else if (this.physics.offroad && this.physics.speed > 12) {
        skidMode = 'offroad';
      } else if (this.physics.normalSlipFactor > 0.62 && !this.physics.offroad) {
        skidMode = 'corner';
      }

      if (skidMode !== this._prevSkidMode) {
        this._prevSkidMode = skidMode;
        this.hasPrevSkid = false;
        this.hasPrevFrontSkid = false;
      }

      if (skidMode === 'crash') {
        if (this.hasPrevSkid) {
          if (this.prevSkidL.distanceTo(lW) >= 0.40 || this.prevSkidR.distanceTo(rW) >= 0.40) {
            this.stampSkidSegment(this.prevSkidL, lW, 0.42, 0x050609);
            this.stampSkidSegment(this.prevSkidR, rW, 0.42, 0x050609);
            this.prevSkidL.copy(lW);
            this.prevSkidR.copy(rW);
          }
        } else {
          this.prevSkidL.copy(lW);
          this.prevSkidR.copy(rW);
          this.hasPrevSkid = true;
        }
        if (this.hasPrevFrontSkid) {
          if (this.prevSkidFL.distanceTo(flW) >= 0.40 || this.prevSkidFR.distanceTo(frW) >= 0.40) {
            this.stampSkidSegment(this.prevSkidFL, flW, 0.34, 0x050609);
            this.stampSkidSegment(this.prevSkidFR, frW, 0.34, 0x050609);
            this.prevSkidFL.copy(flW);
            this.prevSkidFR.copy(frW);
          }
        } else {
          this.prevSkidFL.copy(flW);
          this.prevSkidFR.copy(frW);
          this.hasPrevFrontSkid = true;
        }
        if (Math.random() < Math.min(1, dt * 32)) {
          emitRearTireBurst('dark_smoke', 1, false);
        }
        if (Math.random() < Math.min(1, dt * 22)) {
          const sidePt = Math.random() < 0.5 ? flW : frW;
          this.spawnParticle(
            sidePt.x + (Math.random() - 0.5) * 0.25,
            sidePt.y + 0.08,
            sidePt.z,
            Math.random() < 0.38 ? 'ember' : 'spark',
            -roadPose.fx * 7.5 + (Math.random() - 0.5) * 3.8,
            1.4 + Math.random() * 2.6,
            -roadPose.fz * 7.5 + (Math.random() - 0.5) * 3.8,
            0.38 + Math.random() * 0.22
          );
        }
      } else if (skidMode === 'drift') {
        const dd = this.physics.driftDir || 0;
        if (this.hasPrevSkid) {
          const distL = this.prevSkidL.distanceTo(lW);
          const distR = this.prevSkidR.distanceTo(rW);
          if (distL >= 0.42 || distR >= 0.42) {
            this.stampSkidSegment(this.prevSkidL, lW, 0.36, 0x0c0e14);
            this.stampSkidSegment(this.prevSkidR, rW, 0.36, 0x0c0e14);

            // Distance-gated continuous thick tire smoke trailing behind exact rear contact sockets (120fps invariant!)
            const tbX = -roadPose.fx * 1.05;
            const tbZ = -roadPose.fz * 1.05;
            for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
              const prevA = sideIdx === 0 ? this.prevSkidL : this.prevSkidR;
              const currB = sideIdx === 0 ? lW : rW;
              const dist = sideIdx === 0 ? distL : distR;
              if (dist < 24.0) {
                const steps = Math.max(1, Math.min(4, Math.ceil(dist / 0.95)));
                for (let s = 0; s < steps; s++) {
                  const frac = s / steps;
                  this.spawnParticle(
                    lerp(prevA.x, currB.x, frac) + tbX + (Math.random() - 0.5) * 0.22,
                    lerp(prevA.y, currB.y, frac) + 0.14 + Math.random() * 0.10,
                    lerp(prevA.z, currB.z, frac) + tbZ + (Math.random() - 0.5) * 0.22,
                    'smoke',
                    -roadPose.fx * 6.5 - dd * roadPose.rx * 2.1 + (Math.random() - 0.5) * 1.2,
                    0.55 + Math.random() * 0.65,
                    -roadPose.fz * 6.5 - dd * roadPose.rz * 2.1 + (Math.random() - 0.5) * 1.2,
                    1.08 + Math.random() * 0.36
                  );
                }
              }
            }
            this.prevSkidL.copy(lW);
            this.prevSkidR.copy(rW);
          }
        } else {
          emitRearTireBurst('smoke', 2, true);
          this.prevSkidL.copy(lW);
          this.prevSkidR.copy(rW);
          this.hasPrevSkid = true;
        }

        // Outer front wheel lays subtle scrubbing rubber under deep drift angle
        if (this.physics.driftIntensity > 0.65) {
          if (this.hasPrevFrontSkid) {
            const useLeft = dd >= 0;
            const prevF = useLeft ? this.prevSkidFL : this.prevSkidFR;
            const currF = useLeft ? flW : frW;
            if (prevF.distanceTo(currF) >= 0.45) {
              this.stampSkidSegment(prevF, currF, 0.24, 0x0f1218);
              this.prevSkidFL.copy(flW);
              this.prevSkidFR.copy(frW);
            }
          } else {
            this.prevSkidFL.copy(flW);
            this.prevSkidFR.copy(frW);
            this.hasPrevFrontSkid = true;
          }
        } else {
          this.hasPrevFrontSkid = false;
        }

        // Deep sustained drift directional sparks from diffuserEdge & outside rear tire (dt-scaled)
        const driftTime = this.physics.driftTime ?? this.physics.driftIntensity * 0.5;
        if (driftTime > 0.25 || this.physics.driftIntensity > 0.65) {
          const sparkType = this.physics.driftSuperReady ? 'cyan_spark' : 'spark';
          const outTire = dd >= 0 ? lW : rW;
          if (Math.random() < Math.min(1, dt * 48)) {
            this.spawnParticle(
              this._v2.x + (Math.random() - 0.5) * 0.4,
              this._v2.y + 0.04,
              this._v2.z,
              sparkType,
              -roadPose.fx * 11.0 - dd * roadPose.rx * 3.0 + (Math.random() - 0.5) * 3.2,
              1.6 + Math.random() * 2.5,
              -roadPose.fz * 11.0 - dd * roadPose.rz * 3.0 + (Math.random() - 0.5) * 3.2,
              0.38 + Math.random() * 0.22
            );
          }
          if (Math.random() < Math.min(1, dt * 32)) {
            this.spawnParticle(
              outTire.x,
              outTire.y + 0.06,
              outTire.z,
              Math.random() < 0.35 ? 'ember' : 'spark',
              -roadPose.fx * 9.5 - dd * roadPose.rx * 2.2 + (Math.random() - 0.5) * 2.4,
              1.3 + Math.random() * 2.2,
              -roadPose.fz * 9.5 - dd * roadPose.rz * 2.2 + (Math.random() - 0.5) * 2.4,
              0.32 + Math.random() * 0.18
            );
          }
        }

        // Low outer-front-tire smoke wisp streaming past rear fender (dt-scaled)
        if (Math.random() < Math.min(1, dt * 34)) {
          const outFront = dd >= 0 ? flW : frW;
          this.spawnParticle(
            outFront.x,
            outFront.y + 0.12,
            outFront.z,
            'smoke',
            -roadPose.fx * 6.0 - dd * roadPose.rx * 1.8 + (Math.random() - 0.5) * 0.6,
            0.42 + Math.random() * 0.35,
            -roadPose.fz * 6.0 - dd * roadPose.rz * 1.8 + (Math.random() - 0.5) * 0.6,
            0.68 + Math.random() * 0.22
          );
        }
      } else if (skidMode === 'brake') {
        if (this.hasPrevSkid) {
          if (this.prevSkidL.distanceTo(lW) >= 0.48 || this.prevSkidR.distanceTo(rW) >= 0.48) {
            this.stampSkidSegment(this.prevSkidL, lW, 0.28, 0x181b22);
            this.stampSkidSegment(this.prevSkidR, rW, 0.28, 0x181b22);
            this.prevSkidL.copy(lW);
            this.prevSkidR.copy(rW);
          }
        } else {
          this.prevSkidL.copy(lW);
          this.prevSkidR.copy(rW);
          this.hasPrevSkid = true;
        }
        if (this.hasPrevFrontSkid) {
          if (this.prevSkidFL.distanceTo(flW) >= 0.48 || this.prevSkidFR.distanceTo(frW) >= 0.48) {
            this.stampSkidSegment(this.prevSkidFL, flW, 0.24, 0x181b22);
            this.stampSkidSegment(this.prevSkidFR, frW, 0.24, 0x181b22);
            this.prevSkidFL.copy(flW);
            this.prevSkidFR.copy(frW);
          }
        } else {
          this.prevSkidFL.copy(flW);
          this.prevSkidFR.copy(frW);
          this.hasPrevFrontSkid = true;
        }
        if (Math.random() < Math.min(1, dt * 32)) emitRearTireBurst('smoke', 1, false);
      } else if (skidMode === 'offroad') {
        if (this.hasPrevSkid) {
          if (this.prevSkidL.distanceTo(lW) >= 0.50 || this.prevSkidR.distanceTo(rW) >= 0.50) {
            this.stampSkidSegment(this.prevSkidL, lW, 0.34, 0x765e40);
            this.stampSkidSegment(this.prevSkidR, rW, 0.34, 0x765e40);
            this.prevSkidL.copy(lW);
            this.prevSkidR.copy(rW);
          }
        } else {
          this.prevSkidL.copy(lW);
          this.prevSkidR.copy(rW);
          this.hasPrevSkid = true;
        }
        if (Math.random() < Math.min(1, dt * 38)) emitRearTireBurst('sand', 1, false);
      } else if (skidMode === 'corner') {
        const useLeft = this.physics.steerAngle >= 0;
        const base = useLeft ? lW : rW;
        if (this.hasPrevSkid) {
          const prevC = useLeft ? this.prevSkidL : this.prevSkidR;
          if (prevC.distanceTo(base) >= 0.55) {
            this.stampSkidSegment(prevC, base, 0.24, 0x1d2028);
            this.prevSkidL.copy(lW);
            this.prevSkidR.copy(rW);
          }
        } else {
          this.prevSkidL.copy(lW);
          this.prevSkidR.copy(rW);
          this.hasPrevSkid = true;
        }
        if (Math.random() < Math.min(1, dt * 18)) {
          this.spawnParticle(
            base.x,
            base.y + 0.16,
            base.z + 0.25,
            'smoke',
            -roadPose.fx * 4.0 + (Math.random() - 0.5) * 0.8,
            0.35 + Math.random() * 0.3,
            -roadPose.fz * 4.0 + (Math.random() - 0.5) * 0.8,
            0.52 + Math.random() * 0.18
          );
        }
      }
    } else {
      this._prevSkidMode = '';
      this.hasPrevSkid = false;
      this.hasPrevFrontSkid = false;
    }

    // Update all traffic cars on spline (including preview-stage cars ahead of uncommitted forks)
    for (const c of this.traffic) {
      const cw = this.course.worldPos(c.s, c.d, 0.04, c.previewBranch || null);
      c.mesh.group.position.set(cw.x, cw.y, cw.z);
      c.mesh.group.rotation.order = 'YXZ';
      c.mesh.group.rotation.y = -cw.yaw;
      c.mesh.group.rotation.x = Math.atan(cw.slope);
      c.mesh.group.rotation.z = cw.bank;
      const spin = -(c.speed / c.mesh.wheelR) * dt;
      for (const w of c.mesh.wheels) w.rotation.x += spin;
    }

    // Anchor sky dome to camera & shift distant mountain/skyline horizon naturally with road curvature!
    this.sky.mesh.position.copy(this.camera.position);
    this.horizonParallax += roadPose.curvature * this.physics.speed * dt * 0.65;
    this.sky.mat.uniforms.uParallax.value = this.horizonParallax;

    // Lock ocean Y to absolute stage seaLevel so water NEVER floods valleys or snaps!
    this.oceanMesh.position.x = pw.x;
    this.oceanMesh.position.z = pw.z;
    const oceanBlend = 1 - Math.exp(-2.8 * dt);
    if (activeStage.biome.coastal) {
      if (this.oceanOpacity <= 0.03) {
        this.oceanY = activeStage.seaLevel;
      } else {
        this.oceanY = lerp(this.oceanY, activeStage.seaLevel, oceanBlend);
      }
      if (this.oceanY > pw.y - 2.0) this.oceanY = activeStage.seaLevel;
      this.oceanOpacity = lerp(this.oceanOpacity, 1.0, oceanBlend);
    } else {
      // Smooth opacity fade without abrupt vertical Y snap; only sink once invisible or if road dips close
      this.oceanOpacity = lerp(this.oceanOpacity, 0.0, oceanBlend);
      if (this.oceanOpacity <= 0.015) {
        this.oceanY = activeStage.seaLevel;
      } else if (this.oceanY > pw.y - 1.8) {
        this.oceanY = pw.y - 1.8;
      }
    }
    this.oceanMesh.position.y = this.oceanY;
    const ou = this.oceanMat.uniforms;
    ou.uOpacity.value = this.oceanOpacity;
    ou.uRoadOrigin.value.set(roadPose.x, roadPose.z);
    ou.uRoadRight.value.set(roadPose.rx, roadPose.rz);
    this.oceanMesh.visible = this.oceanOpacity > 0.01;

    // Texel-snapped low grazing-angle golden DirectionalLight aligned with sky sun direction
    const snap = 2.0;
    const tx = Math.round(pw.x / snap) * snap;
    const tz = Math.round(pw.z / snap) * snap;
    const sDir = this.sky.mat.uniforms.uSunDir.value;
    const shadowElev = Math.max(0.24, sDir.y + 0.14);
    this.sunLight.target.position.set(tx, pw.y, tz);
    this.sunLight.position.set(tx + sDir.x * 72, pw.y + shadowElev * 68 + 8, tz + sDir.z * 72);

    // Sync real-time dynamic headlight & taillight road lighting (wet asphalt specular & crimson brake bounce!)
    if (this.headlightLight && this.taillightLight) {
      const allowDynLights = this.visualQuality !== 'LOW';
      const hl = allowDynLights ? this.headlightIntensity : 0;
      const fx = roadPose.fx;
      const fz = roadPose.fz;
      if (hl > 0.05) {
        const isCool = this.carId === 'r34' || this.carId === 'model3' || this.carId === 'modely';
        this.headlightLight.color.setHex(isCool ? 0xe6f4ff : 0xfff0d4);
        this.headlightLight.position.set(pw.x + fx * 13.5, pw.y + 2.15, pw.z + fz * 13.5);
        this.headlightLight.intensity = hl * 13.5;
      } else {
        this.headlightLight.intensity = 0;
      }
      if (allowDynLights) {
        const brakingNow = Boolean(this.physics?.braking);
        this.taillightLight.color.setHex(0xff1410);
        this.taillightLight.position.set(pw.x - fx * 3.25, pw.y + 0.50, pw.z - fz * 3.25);
        this.taillightLight.intensity = (0.20 + hl * 0.80) * (brakingNow ? 5.6 : 2.1);
      } else {
        this.taillightLight.intensity = 0;
      }
    }
  }

  updateParticles(dt) {
    const pools = [this.smokePool, this.sparkPool];
    for (let pi = 0; pi < pools.length; pi++) {
      const pool = pools[pi];
      if (!pool) continue;
      let dirty = pool.dirty;
      const { slots, centers, scaleAlpha, maxCount } = pool;
      for (let i = 0; i < maxCount; i++) {
        const p = slots[i];
        if (!p.active) continue;
        p.life += dt;
        const i2 = i * 2;
        if (p.life >= p.maxLife) {
          p.active = false;
          scaleAlpha[i2 + 1] = 0;
          dirty = true;
          continue;
        }
        const t = p.life / p.maxLife;
        const i3 = i * 3;
        centers[i3] += p.vx * dt;
        centers[i3 + 1] += p.vy * dt;
        centers[i3 + 2] += p.vz * dt;
        if (p.type === 'spark' || p.type === 'cyan_spark' || p.type === 'ember' || p.type === 'firework') {
          p.vy -= 9.5 * dt;
        }
        scaleAlpha[i2] = p.sz + p.grow * t;
        const isSmoke = p.type === 'smoke' || p.type === 'dark_smoke';
        scaleAlpha[i2 + 1] = isSmoke
          ? (1 - t) * (1 - t * 0.25) * p.baseAlpha
          : (1 - t) * p.baseAlpha;
        dirty = true;
      }
      if (dirty) {
        pool.centerAttr.needsUpdate = true;
        pool.scaleAlphaAttr.needsUpdate = true;
        if (pool.dirty) pool.tintAttr.needsUpdate = true;
        pool.dirty = false;
      }
    }
  }

  updateFireworks(dt) {
    this.finishCelebration -= dt;
    if (this.finishCelebration > 0 && Math.random() < dt * 4.5) {
      const wp = this.player.group.position;
      const cx = wp.x + (Math.random() - 0.5) * 45;
      const cy = wp.y + 18 + Math.random() * 14;
      const cz = wp.z - 40 - Math.random() * 20;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.spawnParticle(cx, cy, cz, 'firework', Math.cos(a) * 14, Math.sin(a) * 14 + 4, 0, 1.5);
      }
    }
  }

  updateCamera(dt) {
    const cm = CAMERA_MODES[this.camModeIdx];
    const isHood = cm.id === 'hood';
    const speedNorm = clamp(this.physics.speed / TOP_SPEED, 0, 1.3);
    const roadPose = this.course.sample(this.physics.s);
    const di = isHood ? 0 : this.physics.driftIntensity;
    const pPos = this.player.group.position;
    const aspect = this.camera.aspect || (16 / 9);
    const isPortrait = aspect < 1.05;

    if (isHood) {
      // Thrilling Hood/Bonnet Cam calibrated per car so it always sits cleanly above the cowl & frames the hood with zero clipping!
      const hoodCfg = HOOD_CAM_BY_CAR[this.carId] || HOOD_CAM_BY_CAR.f40;
      const hoodMat = (this.player.bodyGroup || this.player.group).matrixWorld;
      this._v0.set(0, hoodCfg.y, hoodCfg.z).applyMatrix4(hoodMat);
      this._v1.set(0, hoodCfg.lookY, -28.0).applyMatrix4(hoodMat);
      const rawLook = this.course.worldPos(this.physics.s + cm.lookAhead, this.physics.d * 0.9, hoodCfg.lookY + 0.14);
      this.camPos.copy(this._v0);
      this.camLook.set(
        lerp(this._v1.x, rawLook.x, 0.42),
        lerp(this._v1.y, rawLook.y, 0.42),
        lerp(this._v1.z, rawLook.z, 0.42)
      );
      this.camLatD = this.physics.d;
      this.camBackDist = cm.back;
      this.camHeight = hoodCfg.y;
      this.camLookD = this.physics.d * 0.9;
      this.camLookYOff = hoodCfg.lookY + 0.14;
      this.camInitialized = true;
    } else {
      // Smooth ONLY spline-relative offsets (never world-space longitudinal s!), so camera NEVER rubber-bands far behind at 300+ km/h!
      const driftSwing = this.physics.driftDir * 1.55 * di;
      const attractSwing = this.mode === 'title' ? Math.sin(this.globalTime * 0.45) * 1.4 : 0;
      const targetLatD = clamp(this.physics.d + driftSwing + attractSwing, -(roadPose.halfWidth + 1.6), roadPose.halfWidth + 1.6);
      const targetBack = cm.back + (isPortrait ? 0.95 : 0) - 0.35 * di + (this.physics.boostTimer > 0 ? 0.36 : 0);
      const activeStg = this.course.getActiveStage(this.physics.s);
      const localS = activeStg ? this.physics.s - activeStg.startGlobalS : 0;
      const inTunnel = isInTunnelBore(roadPose.biomeId, localS / STAGE_LEN);
      const suvLift = this.carId === 'modely' ? (cm.id === 'close' ? 0.24 : 0.14) : 0;
      const tunnelDrop = inTunnel ? (cm.id === 'close' ? 0.22 : 0.36) : 0;
      const targetHeight = cm.height + suvLift + (isPortrait ? 0.35 : 0) - 0.14 * di + (this.mode === 'title' ? 0.45 : 0) - tunnelDrop;
      const targetLookD = this.physics.d * 0.68;
      const targetLookYOff = cm.id === 'close' ? 1.06 : 0.95;

      if (!this.camInitialized) {
        this.camLatD = targetLatD;
        this.camBackDist = targetBack;
        this.camHeight = targetHeight;
        this.camLookD = targetLookD;
        this.camLookYOff = targetLookYOff;
        this.camInitialized = true;
      } else {
        const kLat = 1 - Math.exp(-9.5 * dt);
        const kDist = 1 - Math.exp(-8.5 * dt);
        const kLook = 1 - Math.exp(-12.0 * dt);
        this.camLatD = lerp(this.camLatD, targetLatD, kLat);
        this.camBackDist = lerp(this.camBackDist, targetBack, kDist);
        this.camHeight = lerp(this.camHeight, targetHeight, kDist);
        this.camLookD = lerp(this.camLookD, targetLookD, kLook);
        this.camLookYOff = lerp(this.camLookYOff, targetLookYOff, kLook);
      }

      // Exact world camera position anchored to player's longitudinal s (0m rubber-band lag at any speed!)
      this.camPos.set(
        roadPose.x + roadPose.rx * this.camLatD - roadPose.fx * this.camBackDist,
        roadPose.y + this.camHeight,
        roadPose.z + roadPose.rz * this.camLatD - roadPose.fz * this.camBackDist
      );

      const rawLook = this.course.worldPos(this.physics.s + cm.lookAhead, this.camLookD, this.camLookYOff);
      // Anchor look pitch partially to the Ferrari so uphill slopes NEVER shove the car off the bottom edge!
      const yBlend = 0.42 + 0.15 * di;
      this.camLook.set(
        lerp(rawLook.x, pPos.x + roadPose.fx * 8.0, 0.36 * di),
        lerp(rawLook.y, pPos.y + (isPortrait ? 0.55 : 0.72), yBlend),
        lerp(rawLook.z, pPos.z + roadPose.fz * 8.0, 0.36 * di)
      );
    }

    // Dynamic FOV rush sensation + portrait aspect compensation
    let targetFov = cm.baseFov + speedNorm * 7.5 + (this.physics.boostTimer > 0 ? 5.2 : 0) + this.physics.slipstream * 3.0;
    if (aspect < 1.25) {
      targetFov = Math.min(82, targetFov * Math.pow(1.25 / Math.max(0.45, aspect), 0.48));
    }
    const nextFov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.5 * dt));
    if (Math.abs(nextFov - this.camera.fov) > 0.002) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    let sx = 0, sy = 0;
    if (this.shakeTime > 0) {
      const m = this.shakeMag * clamp(this.shakeTime * 3.5, 0, 1);
      sx = (Math.random() - 0.5) * m;
      sy = (Math.random() - 0.5) * m;
    }
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
    // Subtle Dutch horizon tilt leaning into the powerslide!
    this.camera.rotateZ(isHood ? this.physics.steerAngle * -0.025 : this.physics.driftDir * 0.040 * di);
  }

  updateRouteMap() {
    const active = this.course.getActiveStage(this.physics.s);
    const currId = active.biomeId;
    const isHkw = this.courseId === 'hongkong_west';
    const nodeMap = isHkw ? this.ui.mapNodesHkWest : this.ui.mapNodes;
    const edgeList = isHkw ? ROUTE_EDGE_IDS_HKW : ROUTE_EDGE_IDS;
    const edgeMap = isHkw ? this.ui.mapEdgesHkWest : this.ui.mapEdges;
    const posMap = isHkw ? MAP_NODE_POS_HKW : MAP_NODE_POS;

    Object.entries(nodeMap || {}).forEach(([id, el]) => {
      if (!el) return;
      el.classList.toggle('active', id === currId);
      el.classList.toggle('visited', this.routeHistory.includes(id) && id !== currId);
    });
    for (let i = 0; i < edgeList.length; i++) {
      const [fromId, toId, eid] = edgeList[i];
      const edgeEl = edgeMap?.[eid];
      if (!edgeEl) continue;
      let visited = false;
      for (let h = 0; h < this.routeHistory.length - 1; h++) {
        if (this.routeHistory[h] === fromId && this.routeHistory[h + 1] === toId) {
          visited = true;
          break;
        }
      }
      edgeEl.classList.toggle('visited', visited);
    }
    const pt = posMap[currId] || { x: 14, y: 34 };
    const activeDot = this.courseId === 'wangan' || this.courseId === 'wangan_night'
      ? this.ui.mapPlayerWangan
      : this.courseId === 'hongkong'
        ? this.ui.mapPlayerHk
        : isHkw
          ? this.ui.mapPlayerHkWest
          : this.ui.mapPlayer;
    if (activeDot) {
      activeDot.setAttribute('cx', String(pt.x));
      activeDot.setAttribute('cy', String(pt.y));
    }
    this.ui.mapCaption.textContent = active.biome.name.toUpperCase();
  }

  updateHud(dt = 0.016) {
    const hc = this._hudCache || (this._hudCache = {});
    const setText = (el, key, val) => {
      if (el && hc[key] !== val) { hc[key] = val; el.textContent = val; }
    };
    const setClass = (el, key, val) => {
      if (el && hc[key] !== val) { hc[key] = val; el.className = val; }
    };
    const setToggle = (el, key, cls, on) => {
      if (el && hc[key] !== on) { hc[key] = on; el.classList.toggle(cls, on); }
    };
    const setWidthQ = (el, key, qVal, strVal) => {
      if (el && hc[key] !== qVal) { hc[key] = qVal; el.style.width = strVal; }
    };
    const setLeftQ = (el, key, qVal, strVal) => {
      if (el && hc[key] !== qVal) { hc[key] = qVal; el.style.left = strVal; }
    };
    const setAttrQ = (el, key, attr, qVal, strVal) => {
      if (el && hc[key] !== qVal) { hc[key] = qVal; el.setAttribute(attr, strVal); }
    };

    const active = this.course.getActiveStage(this.physics.s);
    const localS = clamp(this.physics.s - active.startGlobalS, 0, STAGE_LEN);
    const kmh = Math.round(this.physics.speed * MS_TO_KMH);
    const spdStr = String(kmh).padStart(3, '0');
    const displayGear =
      this.physics.gear === 5 && (this.physics.boostTimer > 0 || this.physics.speed > TOP_SPEED * 0.96)
        ? 6
        : this.physics.gear;
    const gearStr = String(displayGear);
    const rpmFrac = clamp(this.physics.rpm, 0, 1);
    const isEV = Boolean(this.player?.isEV);
    const dtSafe = Math.max(0.001, dt);
    const speedRate = (this.physics.speed - (this.prevSpeedMs ?? this.physics.speed)) / dtSafe;
    this.prevSpeedMs = this.physics.speed;
    const throttleOn = Boolean(this.keys.up || (this.autoGas && !this.keys.down));
    const brakingOn = Boolean(this.keys.down && this.physics.speed > 2);
    let targetEv = 0;
    if (isEV) {
      if (this.physics.boostTimer > 0) {
        targetEv = 1.0;
      } else if (brakingOn) {
        targetEv = -clamp(0.45 + (this.physics.speed / TOP_SPEED) * 0.55, 0.25, 1.0);
      } else if (speedRate < -2.4 && !throttleOn && this.physics.speed > 3) {
        targetEv = -clamp(Math.abs(speedRate) * 0.036 + 0.16, 0.14, 0.85);
      } else if (throttleOn) {
        targetEv = clamp(0.28 + (this.physics.speed / TOP_SPEED) * 0.62 + Math.max(0, speedRate) * 0.023, 0.22, 0.96);
      }
    }
    this.evPowerSmooth = lerp(this.evPowerSmooth ?? 0, targetEv, 1 - Math.exp(-12.0 * dtSafe));
    // Authentic single-speed direct-drive EV motor RPM: 0 RPM at 0 km/h -> 18,000 RPM at TOP_SPEED, surging to 20,000 RPM in Overdrive!
    const evBaseRpm = (Math.max(0, this.physics.speed) / TOP_SPEED) * 18000;
    const evOverdriveExtra = this.physics.boostTimer > 0 ? clamp(this.physics.boostTimer, 0, 1.2) * 1650 : 0;
    const evMotorRpm = isEV ? Math.round(clamp(evBaseRpm + evOverdriveExtra, 0, 20000)) : 0;
    const dialFrac = isEV ? clamp(evMotorRpm / 20000, 0, 1) : rpmFrac;
    const boostFrac = clamp(this.physics.boostCharge / 100, 0, 1);
    const boostReady = Boolean(this.physics.driftBoostReady || this.physics.boostTimer > 0);

    setText(this.ui.hudTotalTime, 'totalTime', fmtSplit(this.elapsedTime));
    setText(this.ui.hudScore, 'score', fmtScore(this.physics.score));
    setText(this.ui.hudCombo, 'combo', `×${this.physics.combo}`);
    setToggle(this.ui.hudCombo, 'comboHidden', 'hidden', this.physics.combo <= 1);

    if (this.physics.drifting && this.physics.driftScore > 20) {
      if (this.physics.driftSuperReady) {
        setText(this.ui.hudStatusBadge, 'statusTxt', `${isEV ? 'MAX OVERDRIVE' : 'SUPER DRIFT'}! +${this.physics.driftScore}`);
        setClass(this.ui.hudStatusBadge, 'statusCls', 'status-badge drift-ready');
      } else if (this.physics.driftBoostReady) {
        setText(this.ui.hudStatusBadge, 'statusTxt', `${isEV ? 'OVERDRIVE' : 'BOOST'} READY! +${this.physics.driftScore}`);
        setClass(this.ui.hudStatusBadge, 'statusCls', 'status-badge drift-ready');
      } else {
        setText(this.ui.hudStatusBadge, 'statusTxt', `DRIFT +${this.physics.driftScore}`);
        setClass(this.ui.hudStatusBadge, 'statusCls', 'status-badge drift');
      }
    } else if (this.physics.slipstream > 0.25) {
      setText(this.ui.hudStatusBadge, 'statusTxt', 'SLIPSTREAM');
      setClass(this.ui.hudStatusBadge, 'statusCls', 'status-badge');
    } else {
      setClass(this.ui.hudStatusBadge, 'statusCls', 'status-badge hidden');
    }

    const isFreeRun = this.gameMode === 'freerun';
    setText(this.ui.hudTime, 'timeLeft', isFreeRun ? 'FREE' : this.timeLeft.toFixed(1));
    setToggle(this.ui.timerPlate, 'lowTime', 'low-time', !isFreeRun && this.timeLeft <= 10 && this.mode === 'playing');
    setText(this.ui.hudStageLabel, 'stageLabel', `STG ${active.stageIndex + 1} · ${active.biome.name.toUpperCase()}`);
    setText(this.ui.hudDistLabel, 'distLabel', `${(this.physics.distance / 1000).toFixed(2)} KM`);

    const pctQ = Math.round(clamp((localS / STAGE_LEN) * 100, 0, 100) * 5) / 5;
    const pctStr = `${pctQ.toFixed(1)}%`;
    setWidthQ(this.ui.hudProgressFill, 'progFill', pctQ, pctStr);
    setLeftQ(this.ui.hudProgressCar, 'progCar', pctQ, pctStr);

    setText(this.ui.hudSpeed, 'spdStr', spdStr);
    setText(this.ui.hudGear, 'gearStr', gearStr);

    // Circular analog RPM tachometer (-130° to +130° sweep around 78, 78)
    const needleQ = Math.round((-130 + dialFrac * 260) * 2) / 2;
    setAttrQ(this.ui.hudNeedle, 'needleDeg', 'transform', needleQ, `rotate(${needleQ.toFixed(1)} 78 78)`);
    const rpmOffQ = Math.round((267.7 * (1 - dialFrac)) * 2) / 2;
    setAttrQ(this.ui.hudRpmArc, 'rpmOff', 'stroke-dashoffset', rpmOffQ, rpmOffQ.toFixed(1));

    // EV Regen (Green) / Power (Orange) + real direct-drive Motor RPM readout (Model 3 Highland)
    if (isEV) {
      const evRpmRounded = Math.round(evMotorRpm / 50) * 50;
      setText(this.ui.hudEvRpmNum, 'evRpmTxt', evRpmRounded.toLocaleString('en-US'));
      const evVal = clamp(this.evPowerSmooth ?? 0, -1, 1);
      const regenQ = evVal < 0 ? Math.round(-evVal * 500) / 5 : 0;
      const powerQ = evVal > 0 ? Math.round(evVal * 500) / 5 : 0;
      const regenStr = `${regenQ.toFixed(1)}%`;
      const powerStr = `${powerQ.toFixed(1)}%`;
      const evBoost = this.physics.boostTimer > 0;
      setWidthQ(this.ui.evRegenFill, 'evRegen', regenQ, regenStr);
      setWidthQ(this.ui.evPowerFill, 'evPower', powerQ, powerStr);
      setToggle(this.ui.evPowerFill, 'evPowerBoost', 'boost', evBoost);
      setWidthQ(this.ui.mobEvRegenFill, 'mobEvRegen', regenQ, regenStr);
      setWidthQ(this.ui.mobEvPowerFill, 'mobEvPower', powerQ, powerStr);
      setToggle(this.ui.mobEvPowerFill, 'mobEvPowerBoost', 'boost', evBoost);
      if (this.ui.evStateLabel) {
        if (evBoost) {
          setText(this.ui.evStateLabel, 'evStateTxt', 'OVERDRIVE');
          setClass(this.ui.evStateLabel, 'evStateCls', 'ev-state-label power');
        } else if (evVal < -0.08) {
          setText(this.ui.evStateLabel, 'evStateTxt', 'REGEN');
          setClass(this.ui.evStateLabel, 'evStateCls', 'ev-state-label regen');
        } else if (evVal > 0.08) {
          setText(this.ui.evStateLabel, 'evStateTxt', 'POWER');
          setClass(this.ui.evStateLabel, 'evStateCls', 'ev-state-label power');
        } else {
          setText(this.ui.evStateLabel, 'evStateTxt', 'READY');
          setClass(this.ui.evStateLabel, 'evStateCls', 'ev-state-label');
        }
      }
    }

    // Horizontal 6-gear indicator bar (1–6 with cyan/gold overdrive glow on gear 6)
    if (displayGear !== this._lastUiGear) {
      this._lastUiGear = displayGear;
      for (let i = 0; i < this.ui.gearSegments.length; i++) {
        const seg = this.ui.gearSegments[i];
        const g = i + 1;
        seg.classList.toggle('active', g === displayGear);
        seg.classList.toggle('overdrive', g === 6 && g === displayGear);
      }
      for (let i = 0; i < this.ui.mobGearSegments.length; i++) {
        const dot = this.ui.mobGearSegments[i];
        const g = i + 1;
        dot.classList.toggle('active', g <= displayGear);
        dot.classList.toggle('overdrive', g === 6 && displayGear === 6);
      }
    }

    // Sleek horizontal Turbo / EV Overdrive meter
    const boostQ = Math.round(boostFrac * 500) / 5;
    const boostStr = `${boostQ.toFixed(1)}%`;
    setWidthQ(this.ui.hudBoostFill, 'boostFill', boostQ, boostStr);
    setToggle(this.ui.hudBoostFill, 'boostReady', 'ready', boostReady);
    const turboTxt = this.physics.boostTimer > 0
      ? (isEV ? 'OVERDRIVE!' : 'BOOST!')
      : boostReady
        ? 'READY!'
        : `${Math.round(boostFrac * 100)}%`;
    setText(this.ui.hudTurboState, 'turboTxt', turboTxt);
    setToggle(this.ui.hudTurboState, 'turboReady', 'ready', boostReady);

    // Sync compact mobile telemetry pod (docked above steer pad)
    setText(this.ui.mobSpeed, 'mobSpd', spdStr);
    if (this.ui.mobGear) {
      setText(this.ui.mobGear, 'mobGearTxt', isEV ? 'EV' : gearStr);
      setToggle(this.ui.mobGear, 'mobGearEv', 'ev-badge', isEV);
    }
    const dialQ = Math.round(dialFrac * 500) / 5;
    setWidthQ(this.ui.mobRpmFill, 'mobRpm', dialQ, `${dialQ.toFixed(1)}%`);
    setWidthQ(this.ui.mobBoostFill, 'mobBoost', boostQ, boostStr);
    setToggle(this.ui.mobBoostFill, 'mobBoostReady', 'ready', boostReady);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Outrun3DGame();
});
