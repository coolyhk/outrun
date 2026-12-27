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
  hk_lantau: 44,
  hk_tsingyi: 44,
  hk_route3: 44,
  hk_whc: 44,
  hk_sheungwan: 44,
  hk_cwb_tunnel: 42,
};

// Near-miss tightening (1x per car, 0.35s cooldown, ~17% tighter lateral window)
export const NEAR_MISS_COOLDOWN = 0.35;
export const NEAR_MISS_MAX_DX = 3.5;

// Anti-wall longitudinal clearance window for traffic spawning & lane changes
export const ANTI_WALL_WINDOW = 26.0;

// Subtle, balanced per-car arcade personality profiles (all 7 easily clear the race clock while feeling distinct)
export const CAR_PROFILES = {
  f40: {
    // Ferrari F40 — flagship twin-turbo V8 supercar: blistering top speed, punchy boost acceleration & razor-sharp drift control
    id: 'f40',
    topSpeedMult: 1.036,
    boostSpeedMult: 1.038,
    accelMult: 1.052,
    gripMult: 1.04,
    steerMult: 1.05,
    driftAngleMult: 1.06,
    driftScrubMult: 0.90,
    driftChargeMult: 1.05,
    boostPowerMult: 1.06,
    collisionRetainMult: 0.63,
    wallRetainMult: 0.925,
    bumpBounceMult: 0.98,
  },
  blackbird: {
    // Porsche 911 Turbo (930) "BLACKBIRD" — Wangan highway king: #1 top speed, rock-steady grip & high-speed stability
    id: 'blackbird',
    topSpeedMult: 1.050,
    boostSpeedMult: 1.042,
    accelMult: 1.005,
    gripMult: 1.06,
    steerMult: 1.00,
    driftAngleMult: 0.96,
    driftScrubMult: 0.92,
    driftChargeMult: 0.99,
    boostPowerMult: 1.04,
    collisionRetainMult: 0.66,
    wallRetainMult: 0.935,
    bumpBounceMult: 0.94,
  },
  devilz: {
    // Nissan Fairlady S30Z "DEVIL Z" — twin-turbo drift monster: explosive boost, wild drift angle & strong top speed
    id: 'devilz',
    topSpeedMult: 1.038,
    boostSpeedMult: 1.048,
    accelMult: 1.040,
    gripMult: 0.97,
    steerMult: 1.04,
    driftAngleMult: 1.12,
    driftScrubMult: 0.86,
    driftChargeMult: 1.08,
    boostPowerMult: 1.09,
    collisionRetainMult: 0.59,
    wallRetainMult: 0.905,
    bumpBounceMult: 1.06,
  },
  r34: {
    id: 'r34',
    topSpeedMult: 1.015,
    boostSpeedMult: 1.015,
    accelMult: 1.055,
    gripMult: 1.09,
    steerMult: 1.02,
    driftAngleMult: 0.94,
    driftScrubMult: 0.90,
    driftChargeMult: 1.02,
    boostPowerMult: 1.03,
    collisionRetainMult: 0.69,
    wallRetainMult: 0.95,
    bumpBounceMult: 0.86,
  },
  model3: {
    // 2026 Tesla Model 3 Highland Dual-Motor EV:
    // Instant low-end EV torque, planted low-CoG chassis stability & balanced top speed
    id: 'model3',
    topSpeedMult: 1.002,
    boostSpeedMult: 1.012,
    accelMult: 1.072,
    evLowTorque: 1.10,
    gripMult: 1.04,
    steerMult: 1.01,
    driftAngleMult: 1.00,
    driftScrubMult: 0.93,
    driftChargeMult: 1.03,
    boostPowerMult: 1.04,
    collisionRetainMult: 0.68,
    wallRetainMult: 0.945,
    bumpBounceMult: 0.88,
  },
  modely: {
    // 2026 Tesla Model Y Juniper Dual-Motor AWD EV SUV:
    // Highest chassis impact stability, planted AWD grip & instant low-end EV torque with heavier SUV drift feel
    id: 'modely',
    topSpeedMult: 0.996,
    boostSpeedMult: 1.010,
    accelMult: 1.058,
    evLowTorque: 1.08,
    gripMult: 1.06,
    steerMult: 0.99,
    driftAngleMult: 0.96,
    driftScrubMult: 0.94,
    driftChargeMult: 1.02,
    boostPowerMult: 1.04,
    collisionRetainMult: 0.72,
    wallRetainMult: 0.955,
    bumpBounceMult: 0.82,
  },
  tofu: {
    // Initial D AE86 Sprinter Trueno GT-APEX ("TOFU"):
    // Lightweight touge drift specialist — ultra-agile steering, huge angle, minimal scrub & fastest boost charge
    id: 'tofu',
    topSpeedMult: 0.988,
    boostSpeedMult: 1.025,
    accelMult: 1.032,
    gripMult: 1.04,
    steerMult: 1.09,
    driftAngleMult: 1.14,
    driftScrubMult: 0.83,
    driftChargeMult: 1.12,
    boostPowerMult: 1.09,
    collisionRetainMult: 0.56,
    wallRetainMult: 0.89,
    bumpBounceMult: 1.14,
  },
  imp: {
    // Bunta's Subaru Impreza WRX STI Type R Version V GC8 ("THE IMP"):
    // Boxer AWD touge king — razor-sharp traction, explosive corner exit & balanced high-speed drift
    id: 'imp',
    topSpeedMult: 1.020,
    boostSpeedMult: 1.028,
    accelMult: 1.062,
    gripMult: 1.10,
    steerMult: 1.06,
    driftAngleMult: 1.05,
    driftScrubMult: 0.86,
    driftChargeMult: 1.06,
    boostPowerMult: 1.06,
    collisionRetainMult: 0.66,
    wallRetainMult: 0.94,
    bumpBounceMult: 0.90,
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
    this.driftChargeTime = 0;
    this.driftScore = 0;
    this.driftNeutralTime = 0;
    this.driftHeldByButton = false;
    this.driftBoostReady = false;
    this.driftSuperReady = false;
    this.driftBufferTimer = 0;
    this.driftBufferIsButton = false;
    this.brakeDriftGrace = 0;
    this.boostCharge = 0;   // 0..100 earned strictly through drifting!
    this.boostTimer = 0;
    this.slipstream = 0;    // 0..1
    this.slipstreamNotified = false;
    this.slipTarget = null; // { s, d, halfLen, halfWid } of closest lead car being drafted
    this.crashSkidTimer = 0;
    this.crashYawImpulse = 0;
    this.crashYawVel = 0;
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
    const prof = this.carProfile || CAR_PROFILES.f40;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - safeDt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - safeDt * 2.8);
    if (this.nearMissCooldown > 0) this.nearMissCooldown = Math.max(0, this.nearMissCooldown - safeDt);
    if (this.driftBufferTimer > 0) this.driftBufferTimer = Math.max(0, this.driftBufferTimer - safeDt);
    if (this.brakeDriftGrace > 0) this.brakeDriftGrace = Math.max(0, this.brakeDriftGrace - safeDt);
    if (this.crashSkidTimer > 0) this.crashSkidTimer = Math.max(0, this.crashSkidTimer - safeDt);
    if (this.comboTimer > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    // Damped impact yaw wobble spring (gives physical crash kick without locking player steering)
    if (Math.abs(this.crashYawImpulse) > 0.0005 || Math.abs(this.crashYawVel) > 0.0005) {
      const springAccel = -52.0 * this.crashYawImpulse - 9.5 * this.crashYawVel;
      this.crashYawVel += springAccel * safeDt;
      this.crashYawImpulse = clamp(this.crashYawImpulse + this.crashYawVel * safeDt, -0.36, 0.36);
    } else {
      this.crashYawImpulse = 0;
      this.crashYawVel = 0;
    }

    const canSteer = this.speed >= 0.25;
    const steerSpeedAuth = canSteer ? clamp((this.speed - 0.25) / 5.5, 0, 1) : 0;
    const useAnalog = Boolean(input.analogSteerActive) && Number.isFinite(input.analogSteer);
    let steerInput;
    if (!canSteer) {
      // Car cannot steer left or right when stopped (speed = 0); return steering cleanly to center
      steerInput = 0;
      this.steerAngle = lerp(this.steerAngle, 0, 1 - Math.exp(-16.0 * safeDt));
      if (Math.abs(this.steerAngle) < 0.002) this.steerAngle = 0;
    } else if (useAnalog) {
      // Ultra-low-latency analog filtering removes 120Hz touch micro-jitter while keeping crisp response
      steerInput = clamp(input.analogSteer, -1, 1);
      const analogRate = 32.0 * (prof.steerMult || 1);
      this.steerAngle = lerp(this.steerAngle, steerInput, 1 - Math.exp(-analogRate * safeDt));
    } else {
      steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const isCounterSteer = steerInput !== 0 && steerInput * this.steerAngle < -0.04;
      const baseRate = isCounterSteer ? 16.5 : steerInput !== 0 ? 8.6 : 12.5;
      const highSpeedDamp = !isCounterSteer && steerInput !== 0 && this.speed > 65 ? 0.90 : 1.0;
      const steerRate = baseRate * (prof.steerMult || 1) * highSpeedDamp;
      this.steerAngle = lerp(this.steerAngle, steerInput, 1 - Math.exp(-steerRate * safeDt));
    }

    const brakeJustPressed = input.down && !this.prevBrakeHeld;
    const driftJustPressed = Boolean(input.drift && !this.prevBoostKey);
    this.prevBrakeHeld = !!input.down;

    // 1. OutRun 2006 Powerslide / Drift Logic with 0.14s input buffer & brake-tap entry grace
    if ((driftJustPressed || brakeJustPressed) && !this.drifting && !this.offroad && this.speed > 24) {
      this.driftBufferTimer = 0.14;
      this.driftBufferIsButton = Boolean(input.drift);
    }

    const steerTrigger = Math.abs(steerInput) > 0.10;
    const canShiftDrift =
      (input.drift || (this.driftBufferTimer > 0 && this.driftBufferIsButton)) &&
      this.speed > 24 &&
      steerTrigger &&
      !this.offroad;
    const canBrakeTapDrift =
      (brakeJustPressed || (this.driftBufferTimer > 0 && !this.driftBufferIsButton)) &&
      this.speed > 30 &&
      steerTrigger &&
      !this.offroad;

    if (!this.drifting) {
      this.driftBoostReady = false;
      this.driftSuperReady = false;
      if (canShiftDrift || canBrakeTapDrift) {
        this.drifting = true;
        this.driftDir = Math.sign(steerInput);
        this.driftTime = 0;
        this.driftChargeTime = 0;
        this.driftScore = 0;
        this.driftNeutralTime = 0;
        this.driftHeldByButton = canShiftDrift;
        this.driftBufferTimer = 0;
        if (canBrakeTapDrift && !canShiftDrift) {
          this.brakeDriftGrace = 0.14;
        }
        events.push({ type: 'drift_start', dir: this.driftDir });
      } else if (this.boostTimer <= 0) {
        // Decay drift meter smoothly when not drifting so turbo gauge shows live earned readiness
        this.boostCharge = Math.max(0, this.boostCharge - safeDt * 18);
      }
    } else {
      // Sustain drift smoothly while turning or holding DRFT; release after >= 0.40s charge for Turbo Boost!
      this.driftTime += safeDt;
      this.driftChargeTime += safeDt * (prof.driftChargeMult || 1);
      const speedNorm = clamp(this.speed / TOP_SPEED, 0, 1.3);
      this.driftScore += Math.round(safeDt * 920 * speedNorm);
      this.score += safeDt * 520 * speedNorm;

      const wasReady = this.driftBoostReady;
      this.driftBoostReady = this.driftChargeTime >= DRIFT_BOOST_MIN_TIME;
      this.driftSuperReady = this.driftChargeTime >= DRIFT_SUPER_TIME;
      if (this.driftBoostReady && !wasReady) {
        events.push({ type: 'drift_ready' });
      }
      // Show live charge filling smoothly: ~44% at 0.40s (ready), 100% at 0.90s (super ready)
      this.boostCharge = clamp((this.driftChargeTime / DRIFT_SUPER_TIME) * 100, 0, 100);

      if (Math.abs(steerInput) < 0.05) {
        this.driftNeutralTime += safeDt;
      } else {
        this.driftNeutralTime = 0;
        if (Math.sign(steerInput) === this.driftDir) {
          this.driftTime = Math.min(this.driftTime, 8.0);
          this.driftChargeTime = Math.min(this.driftChargeTime, 8.0);
        }
      }

      const endBecauseOffroad = Math.abs(this.d) > (roadSample.halfWidth || 9.0) + 1.4 || this.speed < 20;
      const buttonReleased = this.driftHeldByButton && !input.drift && this.driftTime >= 0.14;
      const endBecauseRelease =
        buttonReleased ||
        (!input.drift && this.driftNeutralTime >= 0.22) ||
        this.driftNeutralTime >= 0.34;

      if (endBecauseOffroad || endBecauseRelease) {
        if (!endBecauseOffroad && this.driftChargeTime >= DRIFT_BOOST_MIN_TIME) {
          if (this.driftChargeTime >= DRIFT_SUPER_TIME) {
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
        this.driftChargeTime = 0;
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

    // Smooth dramatic OutRun 2006 tail-out drift slip angle (~32°–42°) & realistic subtle slide on normal steering (~5°–12°)
    this.driftIntensity = lerp(
      this.driftIntensity,
      this.drifting ? 1 : 0,
      1 - Math.exp(-(this.drifting ? 7.5 : 6.5) * safeDt)
    );
    const curvature = roadSample.curvature || 0;
    const speedFactor = clamp((this.speed - 16) / (TOP_SPEED - 16), 0, 1.15);
    const cornerLoad = clamp(-curvature * this.speed * 0.45, -0.38, 0.38);
    const normalSlip = -(this.steerAngle * (0.085 + 0.115 * speedFactor) * steerSpeedAuth + cornerLoad * 0.065 * speedFactor);
    this.normalSlipFactor = !this.drifting && !this.offroad
      ? clamp((Math.abs(this.steerAngle) * 0.85 + Math.abs(cornerLoad) * 0.5) * speedFactor, 0, 1)
      : 0;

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
      // Punchy launch in Gears 1-3, EV instant low-end surge when configured, aero drag climb toward car top speed
      const dragCurve = Math.pow(Math.max(0, 1 - speedFrac), 1.55);
      let accelBase = this.boostTimer > 0
        ? 27.5 * prof.boostPowerMult
        : (18.0 * prof.accelMult) + slipAdd * 0.6;
      if (this.boostTimer <= 0 && prof.evLowTorque && speedFrac < 0.65) {
        accelBase *= lerp(prof.evLowTorque, 1.0, speedFrac / 0.65);
      }
      const accel = this.boostTimer > 0
        ? accelBase * (0.36 + 0.92 * (1 - speedFrac))
        : accelBase * (0.12 + 1.18 * dragCurve);
      this.speed += accel * safeDt;
    } else if (input.down) {
      // Brake-tap drift grace avoids killing corner entry momentum on initiation
      const brakeDecel = this.brakeDriftGrace > 0 ? 16 : 48;
      this.speed -= brakeDecel * safeDt;
    } else {
      this.speed -= (9.5 + 8.5 * speedFrac) * safeDt;
    }

    if (input.down && this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - safeDt * 2.5);
    }

    if (this.drifting) {
      // Cornering scrub during deep powerslide, rewarded by exit Turbo Boost after >=0.40s charge
      this.speed -= 3.6 * prof.driftScrubMult * safeDt;
    } else if (Math.abs(this.steerAngle) > 0.15 && this.speed > 35) {
      // Realistic slight tire scrub on hard high-speed normal steering
      this.speed -= Math.abs(this.steerAngle) * speedFrac * 2.2 * safeDt;
    }

    // 3. Lateral Grip, Weight-Transfer Inertia, Drift Apex Control & Centrifugal Pull
    const halfW = roadSample.halfWidth || 9.0;
    const grip = (this.drifting ? 6.2 : 7.8) * prof.gripMult;

    let targetLat;
    if (!canSteer) {
      targetLat = 0;
    } else if (this.drifting) {
      const steerIntoDrift = steerInput * this.driftDir;
      const driftSteerLat = this.steerAngle * (steerIntoDrift > 0 ? 17.6 : 15.6) * (0.38 + 0.62 * clamp(this.speed / 35, 0, 1));
      targetLat = driftSteerLat + this.driftDir * 2.6;
    } else {
      targetLat = this.steerAngle * 16.8 * steerSpeedAuth * (0.35 + 0.65 * clamp(this.speed / 35, 0, 1));
    }

    // Thrilling yet forgiving centrifugal force pulling outward on bends
    const centrifugal = clamp(-this.speed * this.speed * curvature * 0.24, -12.0, 12.0);
    const combinedTargetLat = targetLat + centrifugal;

    if (!canSteer) {
      this.latVel = lerp(this.latVel, 0, 1 - Math.exp(-18.0 * safeDt));
      if (Math.abs(this.latVel) < 0.01) this.latVel = 0;
    } else {
      this.latVel = lerp(this.latVel, combinedTargetLat, 1 - Math.exp(-grip * safeDt));
    }
    this.d += this.latVel * safeDt;

    // 4. Shoulder, Outer Guardrails & Y-Fork Gore Wedge (per-car wall momentum retention!)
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
      const wallRetain = prof.wallRetainMult ?? 0.92;
      const bounce = prof.bumpBounceMult ?? 1.0;
      this.d = side * outerLimit;
      this.latVel = -side * (5.2 * bounce);
      this.speed = Math.max(18, this.speed * wallRetain);
      this.crashSkidTimer = Math.max(this.crashSkidTimer, 0.32);
      this.crashYawVel += side * 2.4 * bounce;
      this.scrapingWall = true;
      events.push({ type: 'scrape', side });
    }

    // Y-fork nose wedge protection prior to branch commit
    if (roadSample.forkPhase === 'split' && (roadSample.wedgeHalfWidth || 0) > 0) {
      const minAbsD = roadSample.wedgeHalfWidth + 1.1;
      if (Math.abs(this.d) < minAbsD) {
        const pushSide = this.d < 0 ? -1 : 1;
        this.d = pushSide * minAbsD;
        this.latVel = pushSide * 6.5 * (prof.bumpBounceMult ?? 1.0);
        this.speed = Math.max(20, this.speed * Math.min(0.96, (prof.wallRetainMult ?? 0.92) + 0.02));
        this.crashSkidTimer = Math.max(this.crashSkidTimer, 0.36);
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
      events.push({ type: 'gear_shift', gear: this.gear, isUpshift: this.gear > prevGear });
    }

    const kmh = this.speed * MS_TO_KMH;
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
    this.score += (this.speed / TOP_SPEED) * safeDt * 420 * (this.boostTimer > 0 ? 1.5 : 1);

    return events;
  }

  triggerBoost(events, duration = 1.25, speedKick = 6.0, tier = 1) {
    const prof = this.carProfile || CAR_PROFILES.f40;
    const boostMax = BOOST_SPEED * (prof.boostSpeedMult || 1) + this.slipstream * SLIP_BONUS;
    this.boostTimer = duration;
    this.speed = Math.min(boostMax, this.speed + speedKick * (prof.boostPowerMult || 1));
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
    const prof = this.carProfile || CAR_PROFILES.f40;
    const lanes = [-6.4, -2.15, 2.15, 6.4];
    const safeDensity = clamp(densityMult || 1.0, 0.35, 2.0);
    const invSqrtD = 1 / Math.sqrt(safeDensity);
    let draftingNow = false;
    let bestDraftCar = null;
    let bestDraftDz = Infinity;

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

      // Signature OutRun 2006 Slipstream draft cone + lead-car wake target tracking
      if (dz > 6.0 && dz < 62.0 && dx < 2.45 && this.speed > 34 && !this.offroad) {
        draftingNow = true;
        if (dz < bestDraftDz) {
          bestDraftDz = dz;
          bestDraftCar = car;
        }
      }

      // Arcade collision check with per-car momentum retention, bounce stability & crash skid trigger
      const halfLen = car.halfLen || 2.2;
      const halfWid = car.halfWid || 0.96;
      if (dz > -(halfLen + 1.4) && dz < (halfLen + 2.0) && dx < (halfWid + 0.99) && this.invulnTimer <= 0) {
        const pushDir = this.d >= car.d ? 1 : -1;
        const retain = prof.collisionRetainMult ?? 0.62;
        const bounce = prof.bumpBounceMult ?? 1.0;
        const heavyTraffic = car.variant === 'hk_bus' || car.variant === 'lorry' ? 0.92 : 1.0;
        const impactSpeed = this.speed;
        this.d = car.d + pushDir * (halfWid + 1.64);
        this.latVel = pushDir * (7.4 * bounce);
        this.speed = Math.max(car.speed * (retain + 0.06), this.speed * retain * heavyTraffic);
        this.crashSkidTimer = clamp(0.55 + (impactSpeed / TOP_SPEED) * 0.45, 0.55, 1.05);
        this.crashYawVel = pushDir * (4.2 * bounce);
        this.combo = 1;
        this.comboTimer = 0;
        this.slipstream = 0;
        this.damageFlash = 0.85;
        this.invulnTimer = 0.6;
        car.nearMissAwarded = true;
        events.push({ type: 'bump', side: pushDir, severity: clamp(impactSpeed / TOP_SPEED, 0.3, 1.2) });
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
      this.slipTarget = bestDraftCar
        ? {
            s: bestDraftCar.s,
            d: bestDraftCar.d,
            halfLen: bestDraftCar.halfLen || 2.2,
            halfWid: bestDraftCar.halfWid || 0.96,
          }
        : null;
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
