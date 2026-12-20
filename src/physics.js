// Pure, deterministic OutRun 2006: Coast 2 Coast arcade vehicle & traffic physics
// Zero DOM or Three.js dependencies so it can be unit-tested directly in Node.js.

export const TOP_SPEED = 82.0;        // m/s ≈ 295 KM/H
export const BOOST_SPEED = 94.5;      // m/s ≈ 340 KM/H
export const SLIP_BONUS = 9.0;        // m/s ≈ +32 KM/H
export const DRIFT_BOOST_MIN_TIME = 0.40; // Require 0.40s sustained drift (0.3-0.5s window) to earn boost!
export const DRIFT_SUPER_TIME = 0.90;     // Longer drift earns Super Turbo bonus!
export const MS_TO_KMH = 3.6;

// Phase 2.5 Grand Prix pacing & arcade checkpoint balance (5 stages, ~45-55s/stage)
export const START_TIME = 68.0;
export const CHECKPOINT_TIME_BONUSES = {
  beach: 52,
  canyon: 52,
  riviera: 52,
  cliffside: 50,
  desert: 48,
  viaduct: 48,
  alpine: 48,
  neon: 46,
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

export class CarPhysics {
  constructor() {
    this.reset();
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
    this.combo = 1;
    this.comboTimer = 0;
    this.prevBoostKey = false;
    this.prevBrakeHeld = false;
  }

  // input: { left, right, up, down, drift, autoGas }
  // roadSample: { curvature, halfWidth, forkPhase, wedgeHalfWidth, stageLength, isFinal }
  step(dt, input, roadSample) {
    const events = [];
    const safeDt = clamp(dt, 0.001, 0.05);

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - safeDt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - safeDt * 2.8);
    if (this.comboTimer > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const steerRate = steerInput !== 0 ? 7.8 : 10.5;
    this.steerAngle = lerp(this.steerAngle, steerInput, 1 - Math.exp(-steerRate * safeDt));

    const brakeJustPressed = input.down && !this.prevBrakeHeld;
    this.prevBrakeHeld = !!input.down;

    // 1. OutRun 2006 Powerslide / Drift Logic (No free press-to-boost; earn boost after 0.40s drift!)
    const canShiftDrift = input.drift && this.speed > 26 && Math.abs(steerInput) > 0 && !this.offroad;
    const canBrakeTapDrift = brakeJustPressed && this.speed > 34 && Math.abs(steerInput) > 0 && !this.offroad;

    if (!this.drifting) {
      this.driftBoostReady = false;
      this.driftSuperReady = false;
      if (canShiftDrift || canBrakeTapDrift) {
        this.drifting = true;
        this.driftDir = steerInput;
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

    const deepAngle = 0.56 + 0.12 * (steerInput === this.driftDir ? 1 : 0);
    const targetDriftAngle = this.drifting
      ? -this.driftDir * deepAngle
      : normalSlip;
    this.driftAngle = lerp(this.driftAngle, targetDriftAngle, 1 - Math.exp(-(this.drifting ? 8.5 : 8.2) * safeDt));

    // 2. Progressive 5-Gear Longitudinal Speed & Aero-Drag Acceleration Curve
    const slipAdd = this.slipstream * SLIP_BONUS;
    const baseMax = this.boostTimer > 0 ? BOOST_SPEED : TOP_SPEED;
    const maxSpeed = baseMax + slipAdd;
    const speedFrac = clamp(this.speed / Math.max(1, maxSpeed), 0, 1);
    const throttleHeld = Boolean(input.up || (input.autoGas && !input.down));

    if (throttleHeld || this.boostTimer > 0) {
      // Punchy launch in Gears 1-3, realistic aerodynamic drag climb across Gears 4-5 toward 295 km/h
      const dragCurve = Math.pow(Math.max(0, 1 - speedFrac), 1.55);
      const accelBase = this.boostTimer > 0 ? 27.5 : 18.0 + slipAdd * 0.6;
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
      this.speed -= 3.6 * safeDt;
    } else if (Math.abs(this.steerAngle) > 0.15 && this.speed > 35) {
      // Realistic slight tire scrub on hard high-speed normal steering
      this.speed -= Math.abs(this.steerAngle) * speedFrac * 2.2 * safeDt;
    }

    // 3. Lateral Grip, Weight-Transfer Inertia & Centrifugal Pull
    const halfW = roadSample.halfWidth || 9.0;
    const grip = this.drifting ? 6.0 : 7.6;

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

    // 4. Shoulder, Outer Guardrails & Y-Fork Gore Wedge
    this.offroad = Math.abs(this.d) > halfW;
    if (this.offroad) {
      const offCap = 50.0; // ~180 km/h
      if (this.speed > offCap) {
        this.speed -= 34 * safeDt;
      } else {
        this.speed -= 4.5 * safeDt;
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

  // Update traffic cars, clean overtaking, fork routing, slipstream draft, bumps, and near misses
  stepTraffic(dt, cars, course, passive = false) {
    const events = [];
    const safeDt = clamp(dt, 0.001, 0.05);
    const lanes = [-6.4, -2.15, 2.15, 6.4];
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

        // Gentle lane-change overtaking when catching a slower car ahead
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
              car.targetD = clamp(lanes[altIdx], -maxLaneD, maxLaneD);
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

      // Recycle far-behind cars ahead of player (never spawn inside a Y-fork gore wedge or clamped end!)
      if (car.s < this.s - 35) {
        let nextS = this.s + 260 + Math.random() * 240;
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
          car.targetD = clamp(lanes[Math.floor(Math.random() * lanes.length)], -maxLaneD, maxLaneD);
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

      // Forgiving arcade collision check (car box ≈ 2.0m x 4.4m)
      if (dz > -3.6 && dz < 4.2 && dx < 1.95 && this.invulnTimer <= 0) {
        const pushDir = this.d >= car.d ? 1 : -1;
        this.d = car.d + pushDir * 2.6;
        this.latVel = pushDir * 7.5;
        this.speed = Math.max(car.speed * 0.78, this.speed * 0.72);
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
        dx < 4.2 &&
        this.speed > 44
      ) {
        car.nearMissAwarded = true;
        this.nearMissCount += 1;
        this.combo = Math.min(5, this.combo + 1);
        this.comboTimer = 4.2;
        const pts = 500 * this.combo;
        this.score += pts;
        this.boostCharge = Math.min(100, this.boostCharge + 14);
        events.push({ type: 'near_miss', points: pts, combo: this.combo });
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
