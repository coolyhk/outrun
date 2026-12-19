// Pure, deterministic OutRun 2006: Coast 2 Coast arcade vehicle & traffic physics
// Zero DOM or Three.js dependencies so it can be unit-tested directly in Node.js.

export const TOP_SPEED = 82.0;        // m/s ≈ 295 KM/H
export const BOOST_SPEED = 97.2;      // m/s ≈ 350 KM/H
export const SLIP_BONUS = 11.0;       // m/s ≈ +40 KM/H
export const MS_TO_KMH = 3.6;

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
    this.driftTime = 0;
    this.driftScore = 0;
    this.driftNeutralTime = 0;
    this.boostCharge = 35;  // 0..100 (friendly starting charge)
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
    const steerRate = steerInput !== 0 ? 8.5 : 11.5;
    this.steerAngle = lerp(this.steerAngle, steerInput, 1 - Math.exp(-steerRate * safeDt));

    const brakeJustPressed = input.down && !this.prevBrakeHeld;
    this.prevBrakeHeld = !!input.down;

    // 1. OutRun 2006 Effortless Powerslide / Drift Logic
    const canShiftDrift = input.drift && this.speed > 28 && Math.abs(steerInput) > 0 && !this.offroad;
    const canBrakeTapDrift = brakeJustPressed && this.speed > 36 && Math.abs(steerInput) > 0 && !this.offroad;

    if (!this.drifting) {
      if (canShiftDrift || canBrakeTapDrift) {
        this.drifting = true;
        this.driftDir = steerInput;
        this.driftTime = 0;
        this.driftScore = 0;
        this.driftNeutralTime = 0;
        events.push({ type: 'drift_start', dir: this.driftDir });
      }
    } else {
      // Sustain drift smoothly while turning, counter-steering, or holding drift; release neutral to Turbo Boost!
      this.driftTime += safeDt;
      const speedNorm = clamp(this.speed / TOP_SPEED, 0, 1.3);
      this.driftScore += Math.round(safeDt * 920 * speedNorm);
      this.score += safeDt * 520 * speedNorm;
      this.boostCharge = Math.min(100, this.boostCharge + safeDt * 42);

      if (Math.abs(steerInput) < 0.05) {
        this.driftNeutralTime += safeDt;
      } else {
        this.driftNeutralTime = 0;
        if (Math.sign(steerInput) === this.driftDir) {
          this.driftTime = Math.min(this.driftTime, 8.0);
        }
      }

      const endBecauseOffroad = Math.abs(this.d) > (roadSample.halfWidth || 9.0) + 1.4 || this.speed < 20;
      const endBecauseRelease =
        (!input.drift && this.driftNeutralTime >= 0.24) ||
        this.driftNeutralTime >= 0.36;

      if (endBecauseOffroad || endBecauseRelease) {
        if (!endBecauseOffroad && this.driftTime >= 0.42 && this.boostCharge >= 25 && this.boostTimer <= 0) {
          this.triggerBoost(events, 1.5, 28);
        } else if (this.driftScore >= 240) {
          events.push({ type: 'drift_end', score: this.driftScore });
        }
        this.drifting = false;
        this.driftDir = 0;
        this.driftTime = 0;
        this.driftScore = 0;
        this.driftNeutralTime = 0;
      }
    }

    // Manual straight-line turbo boost on fresh Shift/Space press
    if (
      input.drift &&
      !this.prevBoostKey &&
      !this.drifting &&
      steerInput === 0 &&
      this.boostCharge >= 35 &&
      this.boostTimer <= 0 &&
      this.speed > 20
    ) {
      this.triggerBoost(events, 1.6, 38);
    }
    this.prevBoostKey = !!input.drift;

    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - safeDt);
    }

    // Smooth dramatic OutRun 2006 tail-out drift slip angle (~32°–39°) & intensity blend
    this.driftIntensity = lerp(
      this.driftIntensity,
      this.drifting ? 1 : 0,
      1 - Math.exp(-(this.drifting ? 7.5 : 6.5) * safeDt)
    );
    const deepAngle = 0.56 + 0.12 * (steerInput === this.driftDir ? 1 : 0);
    const targetDriftAngle = this.drifting
      ? -this.driftDir * deepAngle
      : -this.steerAngle * 0.045;
    this.driftAngle = lerp(this.driftAngle, targetDriftAngle, 1 - Math.exp(-(this.drifting ? 8.5 : 10.5) * safeDt));

    // 2. Longitudinal Speed & Acceleration (with optional Auto-Gas for mobile landscape!)
    const slipAdd = this.slipstream * SLIP_BONUS;
    const baseMax = this.boostTimer > 0 ? BOOST_SPEED : TOP_SPEED;
    const maxSpeed = baseMax + slipAdd;
    const speedFrac = clamp(this.speed / Math.max(1, maxSpeed), 0, 1);
    const throttleHeld = Boolean(input.up || (input.autoGas && !input.down));

    if (throttleHeld || this.boostTimer > 0) {
      const accelBase = this.boostTimer > 0 ? 44 : 29 + slipAdd * 0.7;
      const accel = accelBase * (1.15 - 0.68 * speedFrac);
      this.speed += accel * safeDt;
    } else if (input.down) {
      this.speed -= 48 * safeDt;
    } else {
      this.speed -= (10.5 + 8.0 * speedFrac) * safeDt;
    }

    if (input.down && this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - safeDt * 2.5);
    }

    if (this.drifting) {
      // Slight cornering drag during deep slide, well compensated by exit turbo
      this.speed -= 2.4 * safeDt;
    }

    // 3. Lateral Grip, Steering & Centrifugal Pull
    const halfW = roadSample.halfWidth || 9.0;
    const curvature = roadSample.curvature || 0;
    const grip = this.drifting ? 6.5 : 11.5;

    // Desired lateral velocity from player steering (comfortably overpowers curve pull!)
    const steerLatMax = this.drifting ? 16.5 : 17.5;
    let targetLat = this.steerAngle * steerLatMax * (0.35 + 0.65 * clamp(this.speed / 35, 0, 1));
    if (this.drifting) {
      // Gentle heroic sweep bias without throwing player off-track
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
      const offCap = 52.0; // ~187 km/h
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

  triggerBoost(events, duration = 1.5, cost = 30) {
    this.boostTimer = duration;
    this.boostCharge = Math.max(0, this.boostCharge - cost);
    this.speed = Math.min(BOOST_SPEED + this.slipstream * SLIP_BONUS, this.speed + 11.5);
    events.push({ type: 'boost' });
  }

  // Update traffic cars, clean overtaking, fork routing, slipstream draft, bumps, and near misses
  stepTraffic(dt, cars, course, passive = false) {
    const events = [];
    const safeDt = clamp(dt, 0.001, 0.05);
    const lanes = [-6.4, -2.15, 2.15, 6.4];
    let draftingNow = false;

    for (const car of cars) {
      car.s += car.speed * safeDt;

      // Keep car smoothly routed around road bounds and Y-forks
      const samp = course.sample(car.s);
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

      // Recycle far-behind cars ahead of player (never spawn inside a Y-fork gore wedge!)
      if (car.s < this.s - 35) {
        let nextS = this.s + 260 + Math.random() * 240;
        let nextSamp = course.sample(nextS);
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
        car.nearMissAwarded = false;
      }

      if (passive) continue;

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
