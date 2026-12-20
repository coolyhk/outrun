// Continuous C¹ 3D Road Spline, Exact Y-Fork Geometry & Watertight Three.js Mesh Builder
// Pure math (`BIOMES`, `RoadCourse`, `buildStageData`) is 100% Node.js testable with zero DOM/Three.js!

import {
  createPalmTree,
  createPineTree,
  createCactus,
  createMesaRock,
  createBeachUmbrella,
  createSailboat,
  createLighthouse,
  createBillboard,
  createChevronSign,
  createStreetLamp,
  createOverheadGantry,
  createForkGantry,
  createImpactBarrels,
} from './models.js';

export const STEP = 4.0;               // meters per spline node
export const STAGE_LEN = 2000.0;       // meters per stage (500 steps)
export const BASE_HALF_W = 9.0;        // 18m total width -> 4 generous 4.5m lanes
export const FORK_WIDEN_START = 1640;  // 120m widen: [1640, 1760]
export const FORK_SPLIT_START = 1760;  // 240m split: [1760, 2000]
export const FORK_COMMIT_S = 1792;     // commit branch seamlessly BEFORE gore barrels!
export const CHECKPOINT_LOCAL_S = 1992;
export const FINISH_LOCAL_S = 1800;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

export const BIOMES = {
  beach: {
    id: 'beach',
    name: 'Coconut Beach',
    shortName: 'BEACH',
    timeBonus: 36,
    coastal: true,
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
  },
  canyon: {
    id: 'canyon',
    name: 'Redwood Canyon',
    shortName: 'CANYON',
    timeBonus: 34,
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
    nextRight: 'neon',
  },
  riviera: {
    id: 'riviera',
    name: 'Palm Riviera',
    shortName: 'RIVIERA',
    timeBonus: 34,
    coastal: true,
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
    nextLeft: 'alpine',
    nextRight: 'neon',
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Pass',
    shortName: 'ALPINE',
    timeBonus: 32,
    coastal: false,
    sky: {
      top: 0x162a59,
      mid: 0x3b69a8,
      horizon: 0xf0b89c,
      sunColor: 0xffe0a3,
      sunElev: 0.16,
      sunAzim: 0.12,
      stars: 0.55,
    },
    fogColor: 0xaabfe0,
    fogNear: 120,
    fogFar: 460,
    groundColor: 0x3b7a54,
    shoulderColor: 0xcbd4df,
    hillAmp: 2.35,
    sunIntensity: 1.55,
    hemiSky: 0x9abbe8,
    hemiGround: 0x2d4d3a,
    ambient: 0.58,
    nextLeft: null,
    nextRight: null,
  },
  neon: {
    id: 'neon',
    name: 'Sunset Strip',
    shortName: 'STRIP',
    timeBonus: 32,
    coastal: false,
    sky: {
      top: 0x151c3d,
      mid: 0x7a366e,
      horizon: 0xff8863,
      sunColor: 0xffd266,
      sunElev: 0.15,
      sunAzim: -0.05,
      stars: 0.85,
    },
    fogColor: 0x9e5078,
    fogNear: 115,
    fogFar: 460,
    groundColor: 0x32374a,
    shoulderColor: 0x5c6074,
    hillAmp: 0.75,
    sunIntensity: 1.45,
    hemiSky: 0xc26c9a,
    hemiGround: 0x26293a,
    ambient: 0.62,
    nextLeft: null,
    nextRight: null,
  },
};

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Cosine-eased stage profile generator (guaranteed zero curvature/slope kinks!)
function createStageProfile(biomeId, stageIndex, isFinal) {
  const rng = makeRng(biomeId.charCodeAt(0) * 9973 + stageIndex * 313 + 86);
  const segs = [];

  const push = (len, curv, slope) => {
    const start = segs.length ? segs[segs.length - 1].end : 0;
    segs.push({ start, end: start + len, curv, slope });
  };

  // Gentle dramatic start straight (240m on stage 2+ so pre-mounted left/right candidates run strictly parallel past the fork!)
  const startStraight = stageIndex > 0 ? 240 : 160;
  push(startStraight, 0, 0);

  // Rhythmic OutRun sweeping corners & rolling rollercoaster hills
  const biome = BIOMES[biomeId];
  const isCoastal = Boolean(biome && biome.coastal);
  const maxBody = isFinal ? FINISH_LOCAL_S - 120 : FORK_WIDEN_START - 40;
  let curLen = startStraight;
  let lastDir = rng() < 0.5 ? 1 : -1;
  while (curLen < maxBody - 100) {
    const r = rng();
    const dir = -lastDir;
    lastDir = dir;

    if (r < 0.34) {
      // Long sweeping coastal corner
      const l = 180 + Math.floor(rng() * 80);
      const sl = isCoastal ? (rng() * 0.042) : (rng() - 0.5) * 0.08;
      push(l, dir * (0.0044 + rng() * 0.0032), sl);
      curLen += l;
    } else if (r < 0.64) {
      // Exhilarating S-curve + crest combo (returns cleanly back down on coastal stages)
      const l1 = 130 + Math.floor(rng() * 35);
      const l2 = 130 + Math.floor(rng() * 35);
      push(l1, dir * 0.0062, isCoastal ? 0.056 : 0.068);
      push(l2, -dir * 0.0060, isCoastal ? -0.056 : -0.068);
      curLen += l1 + l2;
    } else {
      // Fast hill straight / gentle bend
      const l = 150 + Math.floor(rng() * 50);
      const sl = isCoastal ? (rng() < 0.5 ? 1 : -1) * 0.045 : (rng() < 0.5 ? 1 : -1) * 0.062;
      push(l, dir * 0.0022, sl);
      curLen += l;
    }
  }

  // Smooth calm entry into Y-fork or finish line
  const calmTarget = isFinal ? STAGE_LEN : FORK_WIDEN_START;
  if (calmTarget > curLen) {
    push(calmTarget - curLen, 0, 0);
  }
  if (!isFinal) {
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
export function buildStageData(biomeId, stageIndex, startGlobalS, startPose, isFinal, entryFromSide = null, prevBiome = null, prevSeaLevel = null) {
  const biome = BIOMES[biomeId];
  if (!biome) throw new Error(`Unknown biome: ${biomeId}`);

  const profile = createStageProfile(biomeId, stageIndex, isFinal);
  const count = Math.round(STAGE_LEN / STEP); // 500 segments -> 501 nodes

  const nodes = [];
  const seaBaseY = startPose.y;
  const seaLevel = biome.coastal ? seaBaseY - 2.4 : startPose.y - 40;
  let x = startPose.x;
  let y = startPose.y;
  let z = startPose.z;
  let yaw = startPose.yaw;

  for (let i = 0; i <= count; i++) {
    const localS = i * STEP;
    const { curvature, slope: rawSlope } = profile(localS);
    // Guarantee coastal road never dips below seaBaseY (and stays capped under +10m scenic overlook)
    let slope = rawSlope;
    if (biome.coastal && i < count) {
      // Gently return coastal road to seaBaseY before the Y-fork so consecutive coastal stages share identical seaLevel!
      if (!isFinal && localS >= FORK_WIDEN_START - 200 && localS < FORK_WIDEN_START) {
        const rem = Math.max(STEP, FORK_WIDEN_START - localS);
        slope = clamp((seaBaseY - y) / rem, -0.055, 0.055);
      } else {
        const nextY = y + rawSlope * STEP;
        if (nextY < seaBaseY) slope = (seaBaseY - y) / STEP;
        else if (nextY > seaBaseY + 10.0) slope = (seaBaseY + 10.0 - y) / STEP;
      }
    }
    const bank = clamp(-curvature * 8.5, -0.085, 0.085);

    // Widen smoothly before split on non-final stages
    let halfWidth = BASE_HALF_W;
    let forkPhase = 'none';
    if (!isFinal) {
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

  const leftBranch = !isFinal ? buildBranch('left') : null;
  const rightBranch = !isFinal ? buildBranch('right') : null;

  return {
    biomeId,
    biome,
    prevBiome,
    prevSeaLevel,
    stageIndex,
    isFinal,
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
// CONTINUOUS MULTI-STAGE ROAD COURSE (PURE MATH)
// ============================================================================
export class RoadCourse {
  constructor(initialBiome = 'beach', previewSingle = false) {
    this.stages = [];
    this.previewSingle = previewSingle;
    const isFinal = previewSingle || (!BIOMES[initialBiome].nextLeft && !BIOMES[initialBiome].nextRight);
    const stage0 = buildStageData(initialBiome, 0, 0, { x: 0, y: 0, z: 0, yaw: 0 }, isFinal, null, null, null);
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
    if (!st || st.isFinal) return null;
    if (st.previewStages[side]) return st.previewStages[side];

    const chosenArr = side === 'left' ? st.leftBranch : st.rightBranch;
    const endNode = chosenArr[chosenArr.length - 1];
    const nextBiomeId = side === 'left' ? st.biome.nextLeft : st.biome.nextRight;
    if (!nextBiomeId || !BIOMES[nextBiomeId]) return null;
    const nextBiome = BIOMES[nextBiomeId];
    const nextIsFinal = !nextBiome.nextLeft && !nextBiome.nextRight;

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

  sample(globalS, branchHint = null) {
    let st = this.getActiveStage(globalS);
    // Allow ahead traffic on uncommitted fork branches to flow smoothly onto pre-built next stages
    if (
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
    if (st.committedSide && localS >= FORK_SPLIT_START) {
      const bArr = st.committedSide === 'left' ? st.leftBranch : st.rightBranch;
      const bIdxF = (localS - FORK_SPLIT_START) / STEP;
      pose = interpNodes(bArr, bIdxF);
      pose.halfWidth = BASE_HALF_W;
      pose.wedgeHalfWidth = 0;
    } else {
      pose = interpNodes(st.nodes, idxF);
      if (!st.isFinal && localS >= FORK_SPLIT_START) {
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

  // Returns commit info when crossing FORK_COMMIT_S on an uncommitted non-final stage
  checkForkCommit(playerS, playerD) {
    const st = this.getCurrentStage();
    if (st.isFinal || st.committedSide) return null;
    const localS = playerS - st.startGlobalS;
    if (localS < FORK_COMMIT_S) return null;

    const side = playerD < 0 ? 'left' : 'right';
    return this.commitFork(st.stageIndex, side, playerS, playerD);
  }

  commitFork(stageIndex, side, playerS, playerD) {
    const st = this.stages.find((x) => x.stageIndex === stageIndex);
    if (!st || st.committedSide || st.isFinal) return null;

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

export function buildStageGroup(THREE, stageData, textures) {
  const group = new THREE.Group();
  const biome = stageData.biome;
  const prevBiome = stageData.prevBiome || biome;
  const rng = makeRng(stageData.biomeId.charCodeAt(0) * 541 + stageData.stageIndex * 887);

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

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    roughness: 0.78,
    metalness: 0.08,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curb,
    roughness: 0.65,
    metalness: 0.05,
  });
  const goreMat = new THREE.MeshStandardMaterial({
    map: textures.gore,
    roughness: 0.6,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sand,
    roughness: 0.92,
  });
  const hillMat = new THREE.MeshStandardMaterial({
    map: textures.hill || textures.grass,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.96,
  });
  const shMat = new THREE.MeshStandardMaterial({
    map: biome.coastal ? textures.sand : textures.hill || textures.grass,
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.94,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xd4dde6,
    metalness: 0.78,
    roughness: 0.28,
  });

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

  // Build single pre-split road
  const splitIdx = Math.round(FORK_SPLIT_START / STEP);
  const mainNodes = stageData.isFinal ? stageData.nodes : stageData.nodes.slice(0, splitIdx + 1);
  addRoadAndCurbs(mainNodes, (nd) => nd.halfWidth, false, 0);

  // Build diverging Left & Right Y-fork branches with SEAMLESS inner curbs, shoulders, guardrails & landscaped median!
  const innerCurbStartOffset = 11; // localS = 1804 (right behind impact barrels where inner clearance > 1.25m)
  const innerRailStartOffset = 18; // localS = 1832 (where inner median opens > 4.65m per branch -> full curb + shoulder + guardrail!)
  if (!stageData.isFinal && stageData.leftBranch && stageData.rightBranch) {
    addRoadAndCurbs(stageData.leftBranch, () => BASE_HALF_W, true, 1);
    addRoadAndCurbs(stageData.rightBranch, () => BASE_HALF_W, true, -1);

    // Add seamless inner curbs & tapered inner shoulders on BOTH branches from localS = 1804 -> 2000
    // so the branch highway flows unbroken into Stage N+1's curbs, shoulders & guardrails!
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

    // Crisp chevron gore triangle ONLY at the split nose (localS = 1760..1832) behind the crash barrels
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

    // Natural landscaped center median island (localS = 1832..2000) seamlessly joining Stage N+1's blended ground!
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
    const medianMesh = new THREE.Mesh(medianGeo, hillMat);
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

  // Smooth stage-boundary hill ramp: stays flat near checkpoint then rises gently over 340m
  const boundaryHillScale = (nd) => {
    const startRamp = stageData.stageIndex > 0 ? smoothstep((nd.localS - 100) / 340) : 1.0;
    const endRamp = !stageData.isFinal ? smoothstep((STAGE_LEN - nd.localS) / 320) : 1.0;
    return startRamp * endRamp;
  };

  // Sculpted watertight rounded-ridge terrain ribbons (bell curve returning to y=0 at outer edge -> ZERO open cliff rims or waves!)
  const innerSide = stageData.entryFromSide === 'left' ? 1 : stageData.entryFromSide === 'right' ? -1 : 0;
  const addTerrain = (nodes, side, isBranchOuter = false) => {
    const isBeachRight = side > 0 && biome.coastal;
    const mat = isBeachRight ? sandMat : hillMat;
    // Rounded mountain ridge bell curve: rises smoothly to crest at ~56m then slopes back down to ground at 112m!
    const stops = isBeachRight ? [4.45, 16, 52] : [4.45, 10, 28, 56, 86, 118];
    const blendFromCoastalRight =
      stageData.stageIndex > 0 &&
      side > 0 &&
      !biome.coastal &&
      Boolean(stageData.prevBiome?.coastal) &&
      stageData.entryFromSide === 'right';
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
          if (isBeachRight) {
            // Slope smoothly from road shoulder (nd.y) down to seafloor beneath absolute stageData.seaLevel
            const frac = clamp(distOut / (52 - 4.45), 0, 1);
            const targetWorldY = stageData.seaLevel - 1.4;
            return (targetWorldY - nd.y) * Math.pow(frac, 0.85);
          }
          // Natural rounded ridge profile returning smoothly to y=0 at distOut=112m (never forms open-backface wave/shark-fin!)
          const u = clamp(distOut / 112, 0, 1);
          const ridge = Math.pow(Math.sin(u * Math.PI), 1.15);
          const wave = 0.60 + 0.40 * Math.sin(nd.s * 0.013 + (side < 0 ? 0 : 2.1));
          let h = Math.min(44, Math.max(0, ridge * 28 * biome.hillAmp * wave * bRamp));

          // When continuing from coastal outer beach (e.g. Riviera -> Neon), smoothly lift seafloor slope up to inland level!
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
        isBeachRight ? null : groundColorFn
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  addTerrain(mainNodes, -1, false);
  addTerrain(mainNodes, 1, false);
  if (!stageData.isFinal && stageData.leftBranch && stageData.rightBranch) {
    addTerrain(stageData.leftBranch, -1, true);
    addTerrain(stageData.rightBranch, 1, true);
  }

  // Continuous solid 3D metallic W-beam guardrails along outer & inner highway shoulders
  const addGuardrail = (nodes, side, isBranchOuter = false, targetGroup = group) => {
    const railGeo = buildRibbonGeo(
      THREE,
      nodes,
      (nd) => {
        const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
        const off = side * (hw + 4.25);
        return [off - 0.14, off + 0.14];
      },
      0.84,
      () => [0, 1],
      10.0
    );
    targetGroup.add(new THREE.Mesh(railGeo, railMat));

    // Vertical W-beam face so guardrail reads as a solid metallic highway barrier from chase camera
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xc8d4e0,
      metalness: 0.72,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    const beamFaceGeo = buildRibbonGeo(
      THREE,
      nodes,
      (nd) => {
        const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
        const off = side * (hw + 4.18);
        return side < 0 ? [off - 0.01, off + 0.01] : [off - 0.01, off + 0.01];
      },
      0.84,
      () => [0, 1],
      10.0,
      (d, nd) => {
        const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
        const off = side * (hw + 4.18);
        return d < off ? -0.32 : 0;
      }
    );
    targetGroup.add(new THREE.Mesh(beamFaceGeo, faceMat));

    const postGeo = new THREE.BoxGeometry(0.18, 0.92, 0.18);
    const postNodes = [];
    for (let i = 0; i < nodes.length; i += 3) {
      postNodes.push(nodes[i]);
    }
    const inst = new THREE.InstancedMesh(postGeo, railMat, postNodes.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < postNodes.length; i++) {
      const nd = postNodes[i];
      const hw = isBranchOuter ? BASE_HALF_W : nd.halfWidth;
      const rx = Math.cos(nd.yaw);
      const rz = Math.sin(nd.yaw);
      const off = side * (hw + 4.35);
      dummy.position.set(nd.x + rx * off, nd.y + 0.44, nd.z + rz * off);
      dummy.rotation.set(0, -nd.yaw, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    targetGroup.add(inst);
  };

  addGuardrail(mainNodes, -1, false);
  addGuardrail(mainNodes, 1, false);
  const stubs = { left: null, right: null };
  if (!stageData.isFinal && stageData.leftBranch && stageData.rightBranch) {
    addGuardrail(stageData.leftBranch, -1, true);
    addGuardrail(stageData.rightBranch, 1, true);
    // Seamless inner guardrails starting cleanly at localS = 1832 -> 2000 into Stage N+1's guardrail!
    addGuardrail(stageData.leftBranch.slice(innerRailStartOffset), 1, true);
    addGuardrail(stageData.rightBranch.slice(innerRailStartOffset), -1, true);

    // Compact 48m continuation road stubs past BOTH checkpoints before commit
    // (exits camera FOV naturally before you reach the checkpoint so unchosen stub never cuts across Stage 2 grass!)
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

  // Animated landmark tracker (e.g. rotating lighthouse beams)
  const animated = [];

  // Place roadside scenery, billboards, chevrons, lamps, umbrellas, sailboats & lighthouse
  const placeOn = (nd, sideOffset, obj, extraY = 0, yawAdd = 0) => {
    // Keep wide props out of the unchosen 48m fork stub corridor right at stage entry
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

  const boardTitles = [
    ['COAST 2 COAST', 'SUNSET EXPRESS', '#ff5b3e'],
    ['PACIFIC PIER', 'OPEN 24 HOURS', '#21c6be'],
    ['TURBO RESORT', 'ROUTE 86 WEST', '#ff9c2a'],
    ['DRIVE-IN', 'MIDNIGHT SYNTH', '#ff4d7e'],
  ];

  for (let i = 3; i < mainNodes.length - 4; i++) {
    const nd = mainNodes[i];
    const ls = nd.localS;

    // Curve chevron signs automatically on outer edge of sharp bends
    if (Math.abs(nd.curvature) >= 0.0044 && i % 5 === 0) {
      const outerSide = nd.curvature > 0 ? -1 : 1;
      const chev = createChevronSign(THREE, nd.curvature > 0 ? 1 : -1);
      placeOn(nd, outerSide * (nd.halfWidth + 5.6), chev);
    }

    // Periodic crisp retro billboards
    if (ls > 120 && ls < FORK_WIDEN_START - 120 && i % 46 === 18) {
      const side = (i / 46) % 2 < 1 ? -1 : 1;
      const [t, s, c] = boardTitles[Math.floor(i / 46) % boardTitles.length];
      placeOn(nd, side * (nd.halfWidth + 11.5), createBillboard(THREE, textures, t, s, c), 0, 0);
    }

    // Biome-specific rich 3D scenery
    if (biome.id === 'beach') {
      if (i % 5 === 0 && rng() < 0.88) {
        placeOn(nd, -(nd.halfWidth + 8.5 + rng() * 14), createPalmTree(THREE, false, 0.9 + rng() * 0.45), 0.3, rng() * Math.PI);
      }
      if (i % 9 === 3) {
        placeOn(nd, -(nd.halfWidth + 24 + rng() * 20), createPalmTree(THREE, false, 1.15 + rng() * 0.4), 1.4, rng() * Math.PI);
      }
      if (i % 8 === 1 && rng() < 0.65) {
        placeOn(nd, nd.halfWidth + 8.5 + rng() * 8, createPalmTree(THREE, false, 0.85 + rng() * 0.35), lerp(0, stageData.seaLevel - nd.y, 0.14), Math.PI + (rng() - 0.5) * 0.6);
      }
      if (i % 13 === 5 && ls < FORK_WIDEN_START - 40) {
        placeOn(nd, nd.halfWidth + 14 + rng() * 12, createBeachUmbrella(THREE, rng() < 0.5 ? 0xf24b4b : 0x17a2c4), lerp(0, stageData.seaLevel - nd.y, 0.32));
      }
      if (i % 28 === 12) {
        placeOn(nd, nd.halfWidth + 68 + rng() * 38, createSailboat(THREE), stageData.seaLevel - nd.y, Math.PI * 0.4 + rng() * 0.4);
      }
      if (i === 130 || i === 310) {
        const lh = createLighthouse(THREE, textures);
        placeOn(nd, nd.halfWidth + 32, lh, stageData.seaLevel - nd.y);
        if (lh.userData.beamGroup) animated.push(lh.userData.beamGroup);
      }
    } else if (biome.id === 'canyon') {
      if (i % 6 === 0) {
        placeOn(nd, -(nd.halfWidth + 14 + rng() * 24), createMesaRock(THREE, 1.2 + rng() * 1.4, 0xb85e3c), 0.5, rng() * Math.PI);
      }
      if (i % 7 === 3) {
        placeOn(nd, nd.halfWidth + 14 + rng() * 24, createMesaRock(THREE, 1.1 + rng() * 1.2, 0xc76d44), 0.5, rng() * Math.PI);
      }
      if (i % 9 === 2) {
        placeOn(nd, (rng() < 0.5 ? -1 : 1) * (nd.halfWidth + 8 + rng() * 10), createCactus(THREE, 0.9 + rng() * 0.4), 0.1, rng() * Math.PI);
      }
      if (i % 10 === 5) {
        placeOn(nd, (rng() < 0.5 ? -1 : 1) * (nd.halfWidth + 11 + rng() * 16), createPineTree(THREE, 0.95 + rng() * 0.5, 0x2d6e44), 0.2, rng() * Math.PI);
      }
    } else if (biome.id === 'riviera') {
      if (i % 6 === 0) {
        placeOn(nd, -(nd.halfWidth + 9 + rng() * 14), createPalmTree(THREE, false, 0.95 + rng() * 0.4), 0.4, rng() * Math.PI);
      }
      if (i % 10 === 0) {
        placeOn(nd, -(nd.halfWidth + 5.4), createStreetLamp(THREE, textures, -1, false));
      }
      if (i % 12 === 4) {
        placeOn(nd, nd.halfWidth + 14 + rng() * 12, createBeachUmbrella(THREE, rng() < 0.5 ? 0xf25c54 : 0x21c6be), lerp(0, stageData.seaLevel - nd.y, 0.32));
      }
      if (i % 26 === 14) {
        placeOn(nd, nd.halfWidth + 68 + rng() * 32, createSailboat(THREE), stageData.seaLevel - nd.y, Math.PI * 0.42);
      }
    } else if (biome.id === 'alpine') {
      if (i % 5 === 0) {
        placeOn(nd, -(nd.halfWidth + 8.5 + rng() * 18), createPineTree(THREE, 1.0 + rng() * 0.55, 0x1d5f42), 0.4, rng() * Math.PI);
      }
      if (i % 6 === 2) {
        placeOn(nd, nd.halfWidth + 8.5 + rng() * 18, createPineTree(THREE, 1.0 + rng() * 0.55, 0x236b4a), 0.4, rng() * Math.PI);
      }
      if (i % 18 === 8) {
        placeOn(nd, (rng() < 0.5 ? -1 : 1) * (nd.halfWidth + 24 + rng() * 20), createMesaRock(THREE, 1.6 + rng() * 1.4, 0x6f7f91), 0.6, rng() * Math.PI);
      }
    } else {
      // Sunset Strip — varied neon palms, glowing skyline towers & warm highway lamps!
      if (i % 6 === 0) {
        placeOn(nd, -(nd.halfWidth + 8.5 + rng() * 3.5), createPalmTree(THREE, true, 0.88 + rng() * 0.45), 0, (rng() - 0.5) * 0.8);
        placeOn(nd, nd.halfWidth + 8.5 + rng() * 3.5, createPalmTree(THREE, true, 0.88 + rng() * 0.45), 0, Math.PI + (rng() - 0.5) * 0.8);
      }
      if (i % 9 === 0) {
        placeOn(nd, -(nd.halfWidth + 5.2), createStreetLamp(THREE, textures, -1, true));
        placeOn(nd, nd.halfWidth + 5.2, createStreetLamp(THREE, textures, 1, true));
      }
      if (i % 14 === 4) {
        for (const side of [-1, 1]) {
          const bw = 10 + rng() * 14;
          const bh = 18 + rng() * 38;
          const bd = 10 + rng() * 12;
          const bMesh = new THREE.Mesh(
            new THREE.BoxGeometry(bw, bh, bd),
            new THREE.MeshStandardMaterial({
              color: 0x1d1c30,
              emissive: rng() < 0.5 ? 0x3b1838 : 0x152c4a,
              emissiveIntensity: 0.55,
              roughness: 0.65,
            })
          );
          placeOn(nd, side * (nd.halfWidth + 28 + rng() * 34), bMesh, bh * 0.5 - 1.0);
        }
      }
    }
  }

  // Overhead Gantries (Start, Fork Sign, Checkpoints on both branches, or Finish!)
  if (stageData.stageIndex === 0) {
    const startNode = stageData.nodes[Math.round(32 / STEP)];
    if (startNode) {
      placeOn(startNode, 0, createOverheadGantry(THREE, textures, 'start', 'START', biome.name.toUpperCase(), 22));
    }
  }

  if (!stageData.isFinal) {
    const forkNode = stageData.nodes[Math.round(1600 / STEP)];
    const leftB = BIOMES[biome.nextLeft];
    const rightB = BIOMES[biome.nextRight];
    if (forkNode && leftB && rightB) {
      placeOn(forkNode, 0, createForkGantry(THREE, textures, leftB.shortName, rightB.shortName, 26));
    }
    // Place CHECKPOINT gantries at the end of BOTH diverging branches!
    const chkLocalIdx = Math.round((CHECKPOINT_LOCAL_S - FORK_SPLIT_START) / STEP);
    if (stageData.leftBranch[chkLocalIdx]) {
      placeOn(
        stageData.leftBranch[chkLocalIdx],
        0,
        createOverheadGantry(THREE, textures, 'checkpoint', 'CHECKPOINT', `${leftB.shortName} · +${leftB.timeBonus}s`, 21)
      );
    }
    if (stageData.rightBranch[chkLocalIdx]) {
      placeOn(
        stageData.rightBranch[chkLocalIdx],
        0,
        createOverheadGantry(THREE, textures, 'checkpoint', 'CHECKPOINT', `${rightB.shortName} · +${rightB.timeBonus}s`, 21)
      );
    }
  } else {
    const finNode = stageData.nodes[Math.round(FINISH_LOCAL_S / STEP)];
    if (finNode) {
      placeOn(finNode, 0, createOverheadGantry(THREE, textures, 'finish', 'FINISH', 'STARLIGHT PIER', 22));
    }
  }

  return { group, animated, stubs };
}

export function disposeObjectTree(THREE, obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m.map && m.map.userData && m.map.userData.shared === false) {
          m.map.dispose();
        }
        m.dispose();
      });
    }
  });
  void THREE;
}
