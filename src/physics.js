// Pure, deterministic OutRun 2006: Coast 2 Coast arcade vehicle & traffic physics
// Zero DOM or Three.js dependencies so it can be unit-tested directly in Node.js.

export const TOP_SPEED = 82.0;        // m/s ≈ 295 KM/H
export const BOOST_SPEED = 94.5;      // m/s ≈ 340 KM/H
export const SLIP_BONUS = 9.0;        // m/s ≈ +32 KM/H
export const DRIFT_BOOST_MIN_TIME = 0.40; // Require 0.40s sustained drift (0.3-0.5s window) to earn boost!
export const DRIFT_SUPER_TIME = 0.90;     // Longer drift earns Super Turbo bonus!
export const MS_TO_KMH = 3.6;

// Calibrated 5-stage Grand Prix timer (~42–48s per stage, 60s banked cap)
export const START_TIME = 56.0;
export const MAX_TIME_CAP = 60.0;
export const CHECKPOINT_TIME_BONUSES = {
  beach: 44,
  canyon: 44,
  riviera: 44,
  alpine: 42,
  cliffside: 42,
  causeway: 42,
  desert: 44,
  viaduct: 44,
  neon: 40,
  tokyo_c1: 44,
  shibuya: 44,
  tokyo_tower: 44,
  airport: 42,
  factory: 42,
  harbor_tunnel: 44,
  daikoku: 44,
  tokyo_port: 40,
  hk_mongkok: 44,
  hk_tst: 44,
  hk_cht: 44,
  hk_cwb: 44,
  hk_iec: 42,
  hk_taikoo: 40,
};

// Near-miss tightening (1x per car, 0.35s cooldown, ~17% tighter lateral window)
export const NEAR_MISS_COOLDOWN = 0.35;
export const NEAR_MISS_MAX_DX = 3.5;

// Anti-wall longitudinal clearance window for traffic spawning & lane changes
export const ANTI_WALL_WINDOW = 26.0;

// Subtle, balanced per-car arcade personality profiles (all 4 easily clear the 5-stage clock)
export const CAR_PROFILES = {
  f40: {
    id: 'f40',
    topSpeedMult: 1.00,
    boostSpeedMult: 1.00,
    accelMult: 1.00,
    gripMult: 1.00,
    driftAngleMult: 1.00,
    driftScrubMult: 1.00,
    boostPowerMult: 1.00,
  },
  blackbird: {
    id: 'blackbird',
    topSpeedMult: 1.028,
    boostSpeedMult: 1.02,
    accelMult: 0.985,
    gripMult: 1.04,
    driftAngleMult: 0.96,
    driftScrubMult: 0.94,
    boostPowerMult: 1.00,
  },
  devilz: {
    id: 'devilz',
    topSpeedMult: 1.012,
    boostSpeedMult: 1.035,
    accelMult: 1.01,
    gripMult: 0.97,
    driftAngleMult: 1.07,
    driftScrubMult: 0.92,
    boostPowerMult: 1.06,
  },
  r34: {
    id: 'r34',
    topSpeedMult: 1.005,
    boostSpeedMult: 1.01,
    accelMult: 1.055,
    gripMult: 1.08,
    driftAngleMult: 0.94,
    driftScrubMult: 0.90,
    boostPowerMult: 1.02,
  },
  model3: {
    // 2026 Tesla Model 3 Highland Dual-Motor EV:
    // +4.5% instant launch/acceleration, +2% planted low-CoG grip, balanced arcade top speed & clean drift
    id: 'model3',
    topSpeedMult: 1.005,
    boostSpeedMult: 1.01,
    accelMult: 1.045,
    gripMult: 1.02,
    driftAngleMult: 1.01,
    driftScrubMult: 0.92,
    boostPowerMult: 1.03,
  },
  tofu: {
    // Initial D AE86 Sprinter Trueno GT-APEX ("TOFU"):
    // Lightweight touge drift specialist — huge drift angle, minimal speed scrub & punchy exit boost
    id: 'tofu',
    topSpeedMult: 0.992,
    boostSpeedMult: 1.02,
    accelMult: 1.035,
    gripMult: 1.03,
    driftAngleMult: 1.12,
    driftScrubMult: 0.85,
    boostPowerMult: 1.08,
  },
  imp: {
    // Bunta's Subaru Impreza WRX STI Type R Version V GC8 ("THE IMP"):
    // Boxer AWD touge king — razor-sharp traction, explosive corner exit & balanced high-speed drift
    id: 'imp',
    topSpeedMult: 1.015,
    boostSpeedMult: 1.025,
    accelMult: 1.06,
    gripMult: 1.09,
    driftAngleMult: 1.04,
    driftScrubMult: 0.87,
    boostPowerMult: 1.05,
  },
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

export class CarPhysics {
  constructor() {
    this.carProfile = CAR_PROFILES.f40;
    this.reset();
  }

  setCarProfile(carId = 'f40') {
    const key = String(carId || 'f40').toLowerCase();
    this.carProfile = CAR_PROFILES[key] || CAR_PROFILES.f40;
  }

  reset(startS = 16, startD = 0) {
    this.s = startS;
    this.d = startD;
    this.speed = 0;         // m/s
    this.latVel = 0;        // m/s lateral velocity across road
    this.steerAngle = 0;    // -1..1 normalized wheel steer
    this.drifting = false;
    this.driftDir = 0;      // -1 left, +1 right
    this.driftAngle = 0;    // visual chassis yaw offset (rad)
    this.driftIntensity = 0; // 0..1 smooth drift camera/effect blend
    this.normalSlipFactor = 0; // 0..1 realistic subtle rear-end slide during fast normal steering
    this.driftTime = 0;
    this.driftScore = 0;
    this.driftNeutralTime = 0;
    this.driftHeldByButton = false;
    this.driftBoostReady = false;
    this.driftSuperReady = false;
    this.boostCharge = 0;   // 0..100 earned strictly through drifting!
    this.boostTimer = 0;
    this.slipstream = 0;    // 0..1
    this.slipstreamNotified = false;
    this.gear = 1;
    this.rpm = 0.18;
    this.offroad = false;
    this.scrapingWall = false;
    this.invulnTimer = 0;
    this.damageFlash = 0;
    this.topSpeedKmh = 0;
    this.score = 0;
    this.distance = 0;
    this.nearMissCount = 0;
    this.nearMissCooldown = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.prevBoostKey = false;
    this.prevBrakeHeld = false;
  }

  // input: { left, right, up, down, drift, autoGas, analogSteer, analogSteerActive }
  // roadSample: { curvature, halfWidth, forkPhase, wedgeHalfWidth, stageLength, isFinal }
  step(dt, input, roadSample) {
    const events = [];
    const safeDt = clamp(dt, 0.001, 0.05);

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - safeDt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - safeDt * 2.8);
    if (this.nearMissCooldown > 0) this.nearMissCooldown = Math.max(0, this.nearMissCooldown - safeDt);
    if (this.comboTimer > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    const useAnalog = Boolean(input.analogSteerActive) && Number.isFinite(input.analogSteer);
    let steerInput;
    if (useAnalog) {
      // Direct continuous analog steering — bypasses binary keyboard ramp/damping
      steerInput = clamp(input.analogSteer, -1, 1);
      this.steerAngle = steerInput;
    } else {
      steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const steerRate = steerInput !== 0 ? 7.8 : 10.5;
      this.steerAngle = lerp(this.steerAngle, steerInput, 1 - Math.exp(-steerRate * safeDt));
    }

    const brakeJustPressed = input.down && !this.prevBrakeHeld;
    this.prevBrakeHeld = !!input.down;

    // 1. OutRun 2006 Powerslide / Drift Logic (No free press-to-boost; earn boost after 0.40s drift!)
    const steerTrigger = Math.abs(steerInput) > 0.12;
    const canShiftDrift = input.drift && this.speed > 26 && steerTrigger && !this.offroad;
    const canBrakeTapDrift = brakeJustPressed && this.speed > 34 && steerTrigger && !this.offroad;

    if (!this.drifting) {
      this.driftBoostReady = false;
      this.driftSuperReady = false;
      if (canShiftDrift || canBrakeTapDrift) {
        this.drifting = true;
        this.driftDir = Math.sign(steerInput);
        this.driftTime = 0;
        this.driftScore = 0;
        this.driftNeutralTime = 0;
        this.driftHeldByButton = canShiftDrift;
        events.push({ type: 'drift_start', dir: this.driftDir });
      } else if (this.boostTimer <= 0) {
        // Decay drift meter smoothly when not drifting so turbo gauge shows live earned readiness
        this.boostCharge = Math.max(0, this.boostCharge - safeDt * 18);
      }
    } else {
      // Sustain drift smoothly while turning or holding DRFT; release after >= 0.40s for Turbo Boost!
      this.driftTime += safeDt;
      const speedNorm = clamp(this.speed / TOP_SPEED, 0, 1.3);
      this.driftScore += Math.round(safeDt * 920 * speedNorm);
      this.score += safeDt * 520 * speedNorm;

      const wasReady = this.driftBoostReady;
      this.driftBoostReady = this.driftTime >= DRIFT_BOOST_MIN_TIME;
      this.driftSuperReady = this.driftTime >= DRIFT_SUPER_TIME;
      if (this.driftBoostReady && !wasReady) {
        events.push({ type: 'drift_ready' });
      }
      // Show live charge filling smoothly: ~44% at 0.40s (ready), 100% at 0.90s (super ready)
      this.boostCharge = clamp((this.driftTime / DRIFT_SUPER_TIME) * 100, 0, 100);

      if (Math.abs(steerInput) < 0.05) {
        this.driftNeutralTime += safeDt;
      } else {
        this.driftNeutralTime = 0;
        if (Math.sign(steerInput) === this.driftDir) {
          this.driftTime = Math.min(this.driftTime, 8.0);
        }
      }

      const endBecauseOffroad = Math.abs(this.d) > (roadSample.halfWidth || 9.0) + 1.4 || this.speed < 20;
      const buttonReleased = this.driftHeldByButton && !input.drift && this.driftTime >= 0.14;
      const endBecauseRelease =
        buttonReleased ||
        (!input.drift && this.driftNeutralTime >= 0.22) ||
        this.driftNeutralTime >= 0.34;

      if (endBecauseOffroad || endBecauseRelease) {
        if (!endBecauseOffroad && this.driftTime >= DRIFT_BOOST_MIN_TIME) {
          if (this.driftTime >= DRIFT_SUPER_TIME) {
            this.triggerBoost(events, 1.85, 8.5, 2);
          } else {
            this.triggerBoost(events, 1.25, 6.0, 1);
          }
        } else if (this.driftScore >= 200) {
          events.push({ type: 'drift_end', score: this.driftScore });
        }
        this.drifting = false;
        this.driftDir = 0;
        this.driftTime = 0;
        this.driftScore = 0;
        this.driftNeutralTime = 0;
        this.driftHeldByButton = false;
        this.driftBoostReady = false;
        this.driftSuperReady = false;
      }
    }

    this.prevBoostKey = !!input.drift;

    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - safeDt);
      this.boostCharge = clamp((this.boostTimer / 1.85) * 100, 0, 100);
    }

    // Smooth dramatic OutRun 2006 tail-out drift slip angle (~32°–39°) & realistic subtle slide on normal steering (~5°–12°)
    this.driftIntensity = lerp(
      this.driftIntensity,
      this.drifting ? 1 : 0,
      1 - Math.exp(-(this.drifting ? 7.5 : 6.5) * safeDt)
    );
    const curvature = roadSample.curvature || 0;
    const speedFactor = clamp((this.speed - 16) / (TOP_SPEED - 16), 0, 1.15);
    const cornerLoad = clamp(-curvature * this.speed * 0.45, -0.38, 0.38);
    const normalSlip = -(this.steerAngle * (0.085 + 0.115 * speedFactor) + cornerLoad * 0.065 * speedFactor);
    this.normalSlipFactor = !this.drifting && !this.offroad
      ? clamp((Math.abs(this.steerAngle) * 0.85 + Math.abs(cornerLoad) * 0.5) * speedFactor, 0, 1)
      : 0;

    const prof = this.carProfile || CAR_PROFILES.f40;
    const deepAngle = (0.56 + 0.12 * (steerInput * this.driftDir > 0.25 ? 1 : 0)) * prof.driftAngleMult;
    const targetDriftAngle = this.drifting
      ? -this.driftDir * deepAngle
      : normalSlip;
    this.driftAngle = lerp(this.driftAngle, targetDriftAngle, 1 - Math.exp(-(this.drifting ? 8.5 : 8.2) * safeDt));

    // 2. Progressive 5-Gear Longitudinal Speed & Aero-Drag Acceleration Curve
    const slipAdd = this.slipstream * SLIP_BONUS;
    const carTopSpeed = TOP_SPEED * prof.topSpeedMult;
    const carBoostSpeed = BOOST_SPEED * prof.boostSpeedMult;
    const baseMax = this.boostTimer > 0 ? carBoostSpeed : carTopSpeed;
    const maxSpeed = baseMax + slipAdd;
    const speedFrac = clamp(this.speed / Math.max(1, maxSpeed), 0, 1);
    const throttleHeld = Boolean(input.up || (input.autoGas && !input.down));

    if (throttleHeld || this.boostTimer > 0) {
      // Punchy launch in Gears 1-3, realistic aerodynamic drag climb across Gears 4-5 toward ~295+ km/h
      const dragCurve = Math.pow(Math.max(0, 1 - speedFrac), 1.55);
      const accelBase = this.boostTimer > 0
        ? 27.5 * prof.boostPowerMult
        : (18.0 * prof.accelMult) + slipAdd * 0.6;
      const accel = this.boostTimer > 0
        ? accelBase * (0.36 + 0.92 * (1 - speedFrac))
        : accelBase * (0.12 + 1.18 * dragCurve);
      this.speed += accel * safeDt;
    } else if (input.down) {
      this.speed -= 48 * safeDt;
    } else {
      this.speed -= (9.5 + 8.5 * speedFrac) * safeDt;
    }

    if (input.down && this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - safeDt * 2.5);
    }

    if (this.drifting) {
      // Cornering scrub during deep powerslide, rewarded by exit Turbo Boost after >=0.40s
      this.speed -= 3.6 * prof.driftScrubMult * safeDt;
    } else if (Math.abs(this.steerAngle) > 0.15 && this.speed > 35) {
      // Realistic slight tire scrub on hard high-speed normal steering
      this.speed -= Math.abs(this.steerAngle) * speedFrac * 2.2 * safeDt;
    }

    // 3. Lateral Grip, Weight-Transfer Inertia & Centrifugal Pull
    const halfW = roadSample.halfWidth || 9.0;
    const grip = (this.drifting ? 6.0 : 7.6) * prof.gripMult;

    // Desired lateral velocity from player steering (progressive weight inertia, never rigid/on-rails)
    const steerLatMax = this.drifting ? 16.2 : 16.8;
    let targetLat = this.steerAngle * steerLatMax * (0.35 + 0.65 * clamp(this.speed / 35, 0, 1));
    if (this.drifting) {
      targetLat += this.driftDir * 1.8;
    }

    // Thrilling yet forgiving centrifugal force pulling outward on bends
    const centrifugal = clamp(-this.speed * this.speed * curvature * 0.24, -12.0, 12.0);
    const combinedTargetLat = targetLat + centrifugal;

    this.latVel = lerp(this.latVel, combinedTargetLat, 1 - Math.exp(-grip * safeDt));
    this.d += this.latVel * safeDt;

    // 4. Shoulder, Outer Guardrails & Y-Fork Gore Wedge (firmer ~14% off-road shoulder drag)
    this.offroad = Math.abs(this.d) > halfW;
    if (this.offroad) {
      const offCap = 48.0; // ~173 km/h
      if (this.speed > offCap) {
        this.speed -= 39.0 * safeDt;
      } else {
        this.speed -= 5.2 * safeDt;
      }
    }

    this.scrapingWall = false;
    const outerLimit = halfW + 3.2;
    if (Math.abs(this.d) > outerLimit) {
      const side = Math.sign(this.d);
      this.d = side * outerLimit;
      this.latVel = -side * 5.5;
      this.speed = Math.max(18, this.speed * 0.92);
      this.scrapingWall = true;
      events.push({ type: 'scrape', side });
    }

    // Y-fork nose wedge protection prior to branch commit
    if (roadSample.forkPhase === 'split' && (roadSample.wedgeHalfWidth || 0) > 0) {
      const minAbsD = roadSample.wedgeHalfWidth + 1.1;
      if (Math.abs(this.d) < minAbsD) {
        const pushSide = this.d < 0 ? -1 : 1;
        this.d = pushSide * minAbsD;
        this.latVel = pushSide * 6.5;
        this.speed = Math.max(20, this.speed * 0.94);
        this.damageFlash = Math.max(this.damageFlash, 0.4);
        events.push({ type: 'scrape', side: -pushSide });
      }
    }

    this.speed = clamp(this.speed, 0, maxSpeed);

    // Advance arc-length position
    const ds = this.speed * safeDt;
    this.s += ds;
    this.distance += ds;

    // Gear & RPM telemetry (5 crisp arcade gears)
    const prevGear = this.gear;
    const norm = clamp(this.speed / TOP_SPEED, 0, 1.32);
    this.gear = clamp(Math.floor(norm * 4.85) + 1, 1, 5);
    const gFloor = (this.gear - 1) / 5;
    this.rpm = clamp((norm - gFloor) / 0.215, 0.16, 1.0);
    if (this.gear > prevGear && this.speed > 10) {
      events.push({ type: 'gear_shift', gear: this.gear });
    }

    const kmh = this.speed * MS_TO_KMH;
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
    this.score += (this.speed / TOP_SPEED) * safeDt * 420 * (this.boostTimer > 0 ? 1.5 : 1);

    return events;
  }

  triggerBoost(events, duration = 1.25, speedKick = 6.0, tier = 1) {
    this.boostTimer = duration;
    this.speed = Math.min(BOOST_SPEED + this.slipstream * SLIP_BONUS, this.speed + speedKick);
    events.push({ type: 'boost', tier });
  }

  // Helper: check if placing/moving a car into laneIdx at candS leaves >=1 open navigable lane in ANTI_WALL_WINDOW
  _lanePlacementSafe(cars, skipCar, candS, laneIdx, previewBranch, lanes) {
    let mask = 1 << laneIdx;
    const candD = lanes[laneIdx];
    for (let i = 0; i < cars.length; i++) {
      const other = cars[i];
      if (other === skipCar) continue;
      if ((other.previewBranch || null) !== (previewBranch || null)) continue;
      const ds = Math.abs(other.s - candS);
      if (ds >= ANTI_WALL_WINDOW) continue;
      // Avoid stacking directly on top of another car in the same lane
      if (Math.abs(other.targetD - candD) < 2.2 || Math.abs(other.d - candD) < 2.2) {
        return false;
      }
      // Track which lanes are occupied inside this longitudinal window
      let nearest = 0;
      let bestDist = Infinity;
      for (let li = 0; li < lanes.length; li++) {
        const dLane = Math.abs(other.targetD - lanes[li]);
        if (dLane < bestDist) {
          bestDist = dLane;
          nearest = li;
        }
      }
      mask |= 1 << nearest;
      // All 4 lanes occupied = impassable wall!
      if (mask === 0b1111) return false;
    }
    return true;
  }

  // Update traffic cars, clean overtaking, fork routing, slipstream draft, bumps, and near misses
  stepTraffic(dt, cars, course, passive = false, densityMult = 1.0) {
    const events = [];
    const safeDt = clamp(dt, 0.001, 0.05);
    const lanes = [-6.4, -2.15, 2.15, 6.4];
    const safeDensity = clamp(densityMult || 1.0, 0.35, 2.0);
    const invSqrtD = 1 / Math.sqrt(safeDensity);
    let draftingNow = false;

    const curStage = course.getCurrentStage();
    for (const car of cars) {
      car.s += car.speed * safeDt;

      // Seamlessly hand off traffic crossing an uncommitted stage end onto its pre-built branch stage
      // so cars NEVER clamp or stack up in mid-air at s = 2000 before the player commits!
      if (
        !car.previewBranch &&
        !curStage.committedSide &&
        !curStage.isFinal &&
        curStage.hasFork !== false &&
        car.s >= curStage.endGlobalS
      ) {
        const side = car.d < 0 ? 'left' : 'right';
        if (curStage.previewStages?.[side]) {
          const branchCenter = side === 'right' ? 31.0 : -31.0;
          car.d = clamp(car.d - branchCenter, -6.4, 6.4);
          car.targetD = clamp(car.targetD - branchCenter, -6.4, 6.4);
          car.previewBranch = side;
        }
      }

      // Keep car smoothly routed around road bounds and Y-forks
      const samp = course.sample(car.s, car.previewBranch || null);
      if (samp.forkPhase === 'split') {
        const branchSign = car.targetD >= 0 ? 1 : -1;
        const inner = (samp.wedgeHalfWidth || 0) + 2.4;
        const outer = samp.halfWidth - 2.2;
        const desired = branchSign * lerp(inner + 1.2, Math.max(inner + 1.5, outer - 1.2), 0.5);
        car.targetD = branchSign * clamp(Math.abs(desired), inner, Math.max(inner, outer));
      } else {
        const maxLaneD = Math.max(2.0, samp.halfWidth - 2.1);
        // Clamp any car exiting fork widening/branch cleanly back inside highway lanes!
        car.targetD = clamp(car.targetD, -maxLaneD, maxLaneD);
        if (Math.abs(car.d) > maxLaneD + 0.8) {
          car.d = clamp(car.d, -maxLaneD - 0.8, maxLaneD + 0.8);
        }

        // Gentle lane-change overtaking when catching a slower car ahead (respecting anti-wall rule)
        let blocked = false;
        for (const other of cars) {
          if (other === car) continue;
          if ((other.previewBranch || null) !== (car.previewBranch || null)) continue;
          const dz = other.s - car.s;
          if (dz > 0 && dz < 36 && Math.abs(other.d - car.d) < 3.0) {
            blocked = true;
            if (car.speed > other.speed) {
              const curIdx = lanes.reduce((best, val, idx) =>
                Math.abs(val - car.targetD) < Math.abs(lanes[best] - car.targetD) ? idx : best, 0);
              const altIdx = curIdx === 0 ? 1 : curIdx === lanes.length - 1 ? lanes.length - 2 : curIdx + (other.d >= car.d ? -1 : 1);
              if (this._lanePlacementSafe(cars, car, car.s, altIdx, car.previewBranch, lanes)) {
                car.targetD = clamp(lanes[altIdx], -maxLaneD, maxLaneD);
              }
              car.speed = Math.max(other.speed * 0.94, car.speed - 9 * safeDt);
            }
            break;
          }
        }
        if (!blocked) {
          car.speed = lerp(car.speed, car.baseSpeed, safeDt * 1.4);
        }
      }
      car.d = lerp(car.d, car.targetD, 1 - Math.exp(-3.4 * safeDt));

      // Recycle far-behind cars ahead of player (never spawn inside a Y-fork gore wedge or 4-lane wall!)
      if (car.s < this.s - 35) {
        const minAhead = 240 * invSqrtD;
        const aheadSpan = 250 * invSqrtD;
        let nextS = this.s + minAhead + Math.random() * aheadSpan;
        let previewBranch = null;
        if (!curStage.committedSide && !curStage.isFinal && curStage.hasFork !== false && nextS >= curStage.endGlobalS) {
          if (curStage.previewStages?.left && curStage.previewStages?.right) {
            previewBranch = Math.random() < 0.5 ? 'left' : 'right';
          } else {
            nextS = Math.min(nextS, curStage.endGlobalS - 32);
          }
        }
        const nextSamp = course.sample(nextS, previewBranch);
        if (nextSamp.forkPhase === 'split') {
          const branchSign = Math.random() < 0.5 ? -1 : 1;
          const inner = (nextSamp.wedgeHalfWidth || 0) + 2.6;
          const outer = nextSamp.halfWidth - 2.2;
          car.targetD = branchSign * lerp(inner, Math.max(inner, outer), 0.5);
        } else {
          const maxLaneD = Math.max(2.0, nextSamp.halfWidth - 2.1);
          // Anti-wall placement: try random lanes across up to 6 longitudinal offsets so >=1 lane stays open
          let placed = false;
          for (let attempt = 0; attempt < 6 && !placed; attempt++) {
            const tryS = nextS + attempt * 28;
            const startIdx = Math.floor(Math.random() * lanes.length);
            for (let k = 0; k < lanes.length; k++) {
              const li = (startIdx + k) % lanes.length;
              if (this._lanePlacementSafe(cars, car, tryS, li, previewBranch, lanes)) {
                nextS = tryS;
                car.targetD = clamp(lanes[li], -maxLaneD, maxLaneD);
                placed = true;
                break;
              }
            }
          }
          if (!placed) {
            nextS += 140;
            car.targetD = clamp(lanes[Math.floor(Math.random() * lanes.length)], -maxLaneD, maxLaneD);
          }
        }
        car.s = nextS;
        car.d = car.targetD;
        car.previewBranch = previewBranch;
        car.nearMissAwarded = false;
      }

      if (passive) continue;
      // Ignore collision checks with cars on an uncommitted preview stage until player enters it
      if (car.previewBranch) continue;

      const dz = car.s - this.s;
      const dx = Math.abs(this.d - car.d);

      // Signature OutRun 2006 Slipstream draft cone
      if (dz > 6.0 && dz < 58.0 && dx < 2.3 && this.speed > 34 && !this.offroad) {
        draftingNow = true;
      }

      // Arcade collision check with firmer (~14% stronger) speed loss on traffic bumps
      const halfLen = car.halfLen || 2.2;
      const halfWid = car.halfWid || 0.96;
      if (dz > -(halfLen + 1.4) && dz < (halfLen + 2.0) && dx < (halfWid + 0.99) && this.invulnTimer <= 0) {
        const pushDir = this.d >= car.d ? 1 : -1;
        this.d = car.d + pushDir * (halfWid + 1.64);
        this.latVel = pushDir * 7.5;
        this.speed = Math.max(car.speed * 0.68, this.speed * 0.62);
        this.combo = 1;
        this.comboTimer = 0;
        this.slipstream = 0;
        this.damageFlash = 0.85;
        this.invulnTimer = 0.6;
        car.nearMissAwarded = true;
        events.push({ type: 'bump', side: pushDir });
      } else if (
        !car.nearMissAwarded &&
        dz < -2.6 &&
        dz > -14.0 &&
        dx < NEAR_MISS_MAX_DX &&
        this.speed > 44
      ) {
        // Mark car passed once regardless of cooldown so dense JAM clusters never fire delayed ghost popups
        car.nearMissAwarded = true;
        if (this.nearMissCooldown <= 0) {
          this.nearMissCooldown = NEAR_MISS_COOLDOWN;
          this.nearMissCount += 1;
          this.combo = Math.min(5, this.combo + 1);
          this.comboTimer = 4.2;
          const pts = 500 * this.combo;
          this.score += pts;
          this.boostCharge = Math.min(100, this.boostCharge + 14);
          events.push({ type: 'near_miss', points: pts, combo: this.combo });
        }
      }
    }

    if (!passive) {
      if (draftingNow) {
        this.slipstream = Math.min(1, this.slipstream + safeDt * 1.45);
        this.boostCharge = Math.min(100, this.boostCharge + safeDt * 20);
        this.score += safeDt * 360 * this.slipstream;
        if (!this.slipstreamNotified && this.slipstream > 0.35) {
          this.slipstreamNotified = true;
          events.push({ type: 'slipstream' });
        }
      } else {
        this.slipstream = Math.max(0, this.slipstream - safeDt * 1.25);
        if (this.slipstream < 0.08) this.slipstreamNotified = false;
      }
    }

    return events;
  }
}
