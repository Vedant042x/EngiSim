/**
 * Dynamic Powertrain & Vehicle Physics Engine
 * Parameterized for all engine architectures (Single, Twin, Triple, 4, 6, 8, 12, 16 cyl).
 * Simulates engine rotational dynamics, diaphragm clutch friction with thermal fade & input-shaft inertia,
 * 6-speed manual transmission, driveshaft & rear differential, tyre traction limits, and stalling behavior.
 */

import { ENGINE_TYPES } from './engineConfig.js';

export class EnginePhysics {
  constructor(initialEngineId = 'i6') {
    // Current Engine Specification
    this.currentConfig = ENGINE_TYPES[initialEngineId] || ENGINE_TYPES['i6'];

    // Engine State
    this.isRunning = false;
    this.isStarting = false;
    this.isStalled = false;
    this.stallReason = '';
    this.rpm = 0;

    // Starter motor
    this.starterRpm = 280;
    this.starterTime = 0;
    this.startRequiredTime = 0.65; // seconds to start

    // Controls Input (0.0 to 1.0)
    this.throttle = 0.0;    // Gas pedal: 0 to 1
    this.brake = 0.0;       // Brake pedal: 0 to 1
    this.clutchPedal = 0.0; // 0 = pedal released (clutch ENGAGED), 1 = pedal fully down (clutch DISENGAGED)
    this.handbrake = false;

    // 6-Speed Manual Transmission
    this.gearRatios = {
      'R': -3.85,
      'N': 0.0,
      1: 4.21,
      2: 2.49,
      3: 1.66,
      4: 1.24,
      5: 1.00,
      6: 0.82
    };
    this.currentGear = 'N';
    this.finalDriveRatio = 3.46;

    // Vehicle Dynamics
    this.vehicleMass = 1480; // kg
    this.aeroDragArea = 0.31 * 2.15; // Cd * A (m^2)
    this.wheelRadius = 0.33; // m
    this.speedKmh = 0.0;
    this.speedMs = 0.0;
    this.totalDistanceM = 0;
    this.wheelRpm = 0.0;
    this.wheelSpinRpm = 0.0;
    this.wheelSlipRatio = 0.0;
    this.transInputRpm = 0.0;

    // Clutch Friction & Input Shaft Model
    this.clutchEngagement = 1.0;
    this.clutchSlip = 0.0;
    this.clutchLockRatio = 1.0;
    this.clutchTorqueCapacity = 850; // Nm maximum friction capacity
    this.clutchHeat = 0; // 0..100
    this.clutchDiscRpm = 0.0;
    this.clutchDiscInertia = 0.032; // kg*m^2 (friction disc + input shaft)
    this.transmittedTorqueNm = 0.0;

    // Real-time Drivetrain Shaft Speeds & Angles (radians)
    this.crankAngle = 0;
    this.inputShaftRpm = 0;
    this.inputShaftAngle = 0;
    this.layshaftRpm = 0;
    this.layshaftAngle = 0;
    this.driveshaftRpm = 0;
    this.driveshaftAngle = 0;
    this.diffCarrierRpm = 0;
    this.diffCarrierAngle = 0;
    this.leftWheelRpm = 0;
    this.rightWheelRpm = 0;
    this.leftWheelAngle = 0;
    this.rightWheelAngle = 0;

    // Idle & Rev Limiter Controllers
    this.idleIntegral = 0;
    this.isRevLimiting = false;
    this.revLimiterTimer = 0;

    // Telemetry & Output Metrics
    this.currentTorqueNm = 0;
    this.currentHorsepower = 0;
    this.shudderIntensity = 0;

    // Callbacks
    this.onStall = null;
    this.onStart = null;
    this.onRevLimitPop = null;

    // Apply Dynamic Engine Specs after defaults are initialized
    this.applyEngineConfig(this.currentConfig);
  }

  applyEngineConfig(config) {
    this.currentConfig = config;
    this.targetIdleRpm = config.idleRpm;
    this.stallRpmThreshold = Math.max(350, config.idleRpm * 0.52);
    this.redlineRpm = config.redlineRpm;
    this.revLimiterRpm = config.maxRpm;

    // Scale minimum rotational inertia with engine torque so high-output engines stay numerically crisp
    this.flywheelInertia = Math.max(config.flywheelInertia, config.baseTorque * 0.00045);

    // Proportional clutch capacity (approx 1.45x peak torque)
    this.clutchTorqueCapacity = Math.max(40, config.baseTorque * 1.45);

    // Matched chassis mass, aero drag area, and final drive ratio for this engine class
    this.vehicleMass = config.vehicleMass || 1480;
    this.aeroDragArea = config.aeroDragArea || (0.31 * 2.15);
    this.finalDriveRatio = config.finalDriveRatio || 3.46;

    this.idleIntegral = 0;
    this.isRevLimiting = false;
    this.revLimiterTimer = 0;
    this.isStalled = false;
    this.stallReason = '';

    // If running, keep RPM safely within the new engine's operating range
    if (this.isRunning) {
      this.rpm = Math.max(this.targetIdleRpm, Math.min(this.revLimiterRpm, this.rpm));
    }
  }

  // Continuous torque curve tailored to the engine architecture
  getEngineMaxTorque(rpm) {
    const base = this.currentConfig.baseTorque;
    const redline = this.currentConfig.redlineRpm;
    const idle = this.currentConfig.idleRpm;

    if (rpm < 200) return base * 0.25;
    if (rpm < idle) {
      const t = (rpm - 200) / Math.max(100, idle - 200);
      return base * (0.25 + 0.40 * t);
    }

    const span = Math.max(1, redline - idle);
    const normalized = (rpm - idle) / span;

    if (normalized <= 1.0) {
      const curve = Math.sin(Math.min(Math.PI * 0.85, normalized * Math.PI));
      return base * (0.65 + 0.35 * curve);
    }

    // Gentle taper from redline to rev limiter
    const overSpan = Math.max(1, this.revLimiterRpm - redline);
    const overFrac = Math.min(1.0, (rpm - redline) / overSpan);
    const redlineTorque = base * (0.65 + 0.35 * Math.sin(Math.PI * 0.85));
    return redlineTorque * (1.0 - 0.18 * overFrac);
  }

  // Internal friction & pumping loss scaled proportionally to the engine's size/torque
  getMechanicalLoss(rpm) {
    const base = this.currentConfig.baseTorque;
    const rNorm = Math.max(0, rpm / Math.max(1000, this.redlineRpm));
    return base * (0.045 + 0.055 * rNorm + 0.075 * rNorm * rNorm);
  }

  // Diaphragm spring clutch clamping curve: free play (0..0.20), smooth bite zone (0.20..0.78), disengaged (0.78..1.0)
  getClutchEngagementFromPedal(pedal) {
    if (pedal <= 0.20) return 1.0;
    if (pedal >= 0.78) return 0.0;
    const normalized = (0.78 - pedal) / (0.78 - 0.20);
    return normalized * normalized * (3 - 2 * normalized);
  }

  startIgnition() {
    if (this.isRunning) return;
    this.isStarting = true;
    this.isStalled = false;
    this.stallReason = '';
    this.starterTime = 0;
    this.idleIntegral = 0;
    this.isRevLimiting = false;
  }

  stopIgnition() {
    this.isRunning = false;
    this.isStarting = false;
    this.isStalled = false;
    this.isRevLimiting = false;
    this.stallReason = 'Ignition switched off';
  }

  shiftGear(newGear) {
    if (this.gearRatios[newGear] === undefined) return false;
    this.currentGear = newGear;
    return true;
  }

  update(dt) {
    // Guard delta time against tab pauses or large frame drops
    dt = Math.max(0.001, Math.min(dt, 0.05));

    // Ensure inputs are bounded
    this.throttle = Math.max(0.0, Math.min(1.0, this.throttle));
    this.brake = Math.max(0.0, Math.min(1.0, this.brake));
    this.clutchPedal = Math.max(0.0, Math.min(1.0, this.clutchPedal));

    // 1. Calculate Clutch Engagement Factor & Thermal Fade
    this.clutchEngagement = this.getClutchEngagementFromPedal(this.clutchPedal);
    const thermalGrip = 1.0 - 0.25 * Math.max(0, (this.clutchHeat - 70) / 30);
    const effectiveClutchCapacity = this.clutchTorqueCapacity * thermalGrip;

    // 2. Starter Motor Logic
    if (this.isStarting) {
      this.starterTime += dt;
      this.rpm += (this.starterRpm - this.rpm) * 12.0 * dt;

      const canStart = (this.currentGear === 'N' || this.clutchPedal > 0.6);
      if (this.starterTime >= this.startRequiredTime) {
        if (canStart) {
          this.isRunning = true;
          this.isStarting = false;
          this.isStalled = false;
          this.idleIntegral = 0;
          this.rpm = Math.max(this.rpm, this.targetIdleRpm + 200);
          if (this.onStart) this.onStart();
        } else {
          this.triggerStall('Stalled: Starter engaged in gear without depressing clutch', true);
        }
      }
    }

    const currentRatio = this.gearRatios[this.currentGear] || 0.0;
    const airDensity = 1.225;
    const rollingResistanceForce = 0.015 * this.vehicleMass * 9.81;
    let brakingTorque = this.brake * 4500;
    if (this.handbrake) brakingTorque += 3000;
    const totalBrakeAndRollForce = rollingResistanceForce + (brakingTorque / this.wheelRadius);

    const id = this.currentConfig.id;
    const drivenWeightFrac = (id === 'w16' || id === 'v16' || id === 'v6') ? 0.95 : 0.72;
    const maxTyreTractionForce = 1.22 * this.vehicleMass * 9.81 * drivenWeightFrac;

    // 3. Sub-stepped Coupled Engine, Clutch, Gearbox, Differential & Tyre Integration
    const subSteps = 8;
    const subDt = dt / subSteps;
    let lastCombustionTorque = 0;
    let lastTransmittedTorque = 0;
    let clutchHeatAccum = 0;

    for (let s = 0; s < subSteps; s++) {
      const roadWheelRpm = (this.speedMs / (2 * Math.PI * this.wheelRadius)) * 60;
      const activeWheelRpm = roadWheelRpm + this.wheelSpinRpm;
      const transInputRpm = (this.currentGear === 'N')
        ? this.clutchDiscRpm
        : activeWheelRpm * currentRatio * this.finalDriveRatio;

      let combustionTorque = 0;
      let engineBrakingTorque = 0;

      if (this.isRunning) {
        // Rev limiter with clean hysteresis band
        if (this.rpm >= this.revLimiterRpm) {
          this.isRevLimiting = true;
        } else if (this.rpm <= this.revLimiterRpm - 100) {
          this.isRevLimiting = false;
        }

        if (this.isRevLimiting) {
          this.revLimiterTimer += subDt;
          if (this.revLimiterTimer > 0.065) {
            this.revLimiterTimer = 0;
            if (this.onRevLimitPop) this.onRevLimitPop();
          }
        } else {
          // Smooth PI Idle Speed Controller with anti-windup and realistic torque authority
          let idleThrottle = 0;
          if (this.throttle < 0.15 && this.rpm < this.targetIdleRpm + 200) {
            const rpmError = (this.targetIdleRpm - this.rpm) / Math.max(400, this.targetIdleRpm);
            const ffTorque = this.getMechanicalLoss(this.targetIdleRpm);
            const idleBaseTorque = Math.max(10, this.getEngineMaxTorque(this.targetIdleRpm));
            const ffThrottle = ffTorque / idleBaseTorque;

            if (this.rpm > this.stallRpmThreshold) {
              this.idleIntegral = Math.max(-0.10, Math.min(0.20, this.idleIntegral + rpmError * subDt * 1.8));
            }

            const fade = this.rpm > this.targetIdleRpm
              ? Math.max(0, 1.0 - (this.rpm - this.targetIdleRpm) / 200)
              : 1.0;

            idleThrottle = Math.max(0, Math.min(0.35, (ffThrottle + rpmError * 1.8 + this.idleIntegral) * fade));
          } else {
            this.idleIntegral *= Math.max(0, 1.0 - 4.0 * subDt);
          }

          const effectiveThrottle = Math.max(this.throttle, idleThrottle);
          combustionTorque = this.getEngineMaxTorque(this.rpm) * effectiveThrottle;
        }

        engineBrakingTorque = this.getMechanicalLoss(this.rpm);
      } else {
        engineBrakingTorque = this.getMechanicalLoss(Math.max(300, this.rpm)) * 1.6;
      }

      lastCombustionTorque = combustionTorque;

      const aeroDragForce = 0.5 * airDensity * this.aeroDragArea * (this.speedMs * this.speedMs);
      const Ie = this.flywheelInertia;

      if (this.currentGear !== 'N' && this.clutchEngagement > 0.01) {
        // Synchromesh locks clutch disc to gearbox input shaft in gear
        this.clutchDiscRpm = activeWheelRpm * currentRatio * this.finalDriveRatio;

        const G = Math.abs(currentRatio) * this.finalDriveRatio;
        const Iv = this.vehicleMass * Math.pow(this.wheelRadius / G, 2);

        const motionSign = Math.abs(this.speedMs) > 0.01 ? Math.sign(this.speedMs) : 0;
        const resistiveForce = motionSign * (aeroDragForce + totalBrakeAndRollForce);
        const roadAccelMs = -resistiveForce / this.vehicleMass;

        // Implicit backward-Euler clutch torque eliminates frame-to-frame RPM oscillation
        const rpmFree = this.rpm + ((combustionTorque - engineBrakingTorque) / Ie) * 9.549 * subDt;
        const targetRpmFree = this.clutchDiscRpm + (roadAccelMs / (2 * Math.PI * this.wheelRadius)) * 60 * currentRatio * this.finalDriveRatio * subDt;
        const rpmDiffFree = rpmFree - targetRpmFree;

        const clutchK = Math.max(1.5, this.currentConfig.baseTorque * 0.012) * this.clutchEngagement;
        const maxTransmissibleTorque = effectiveClutchCapacity * this.clutchEngagement;
        const denom = 1.0 + clutchK * 9.549 * (1.0 / Ie + 1.0 / Iv) * subDt;
        const transmittedTorque = Math.max(
          -maxTransmissibleTorque,
          Math.min(maxTransmissibleTorque, (rpmDiffFree * clutchK) / denom)
        );
        lastTransmittedTorque = transmittedTorque;

        if (this.isRunning) {
          const netEngineTorque = combustionTorque - engineBrakingTorque - transmittedTorque;
          this.rpm += (netEngineTorque / Ie) * 9.549 * subDt;
        } else if (!this.isStarting) {
          const netEngineTorque = -engineBrakingTorque - transmittedTorque;
          this.rpm = Math.max(0, this.rpm + (netEngineTorque / Ie) * 9.549 * subDt);
        }

        // Clutch thermal power dissipation during slip
        const slipOmega = Math.abs(this.rpm - this.clutchDiscRpm) * (Math.PI / 30);
        const slipWatts = Math.abs(transmittedTorque) * slipOmega;
        clutchHeatAccum += (slipWatts / Math.max(2500, this.currentConfig.baseTorque * 45)) * subDt;

        const direction = currentRatio < 0 ? -1 : 1;
        const requestedTractiveForce = (transmittedTorque * G * direction) / this.wheelRadius;

        // Tyre traction limit & bounded wheelspin when exceeding grip
        let tractiveForce = requestedTractiveForce;
        if (Math.abs(requestedTractiveForce) > maxTyreTractionForce && this.brake < 0.3 && !this.handbrake) {
          const gripLimit = maxTyreTractionForce * 0.94;
          tractiveForce = Math.sign(requestedTractiveForce) * gripLimit;
          const excessWheelTorque = (Math.abs(requestedTractiveForce) - gripLimit) * this.wheelRadius;
          const targetSpin = Math.min(420, (excessWheelTorque / (2.2 * 10)) * 60);
          const spinSign = Math.sign(requestedTractiveForce);
          this.wheelSpinRpm += (spinSign * targetSpin - this.wheelSpinRpm) * Math.min(1, 10 * subDt);
        } else {
          this.wheelSpinRpm *= Math.exp(-16 * subDt);
          if (Math.abs(this.wheelSpinRpm) < 0.5) this.wheelSpinRpm = 0;
        }

        let netVehicleForce = 0;
        if (Math.abs(this.speedMs) <= 0.02) {
          if (Math.abs(tractiveForce) <= totalBrakeAndRollForce) {
            netVehicleForce = 0;
            this.speedMs = 0;
          } else {
            netVehicleForce = tractiveForce - Math.sign(tractiveForce) * totalBrakeAndRollForce;
          }
        } else {
          netVehicleForce = tractiveForce - resistiveForce;
        }

        const prevSpeed = this.speedMs;
        this.speedMs += (netVehicleForce / this.vehicleMass) * subDt;
        if (prevSpeed * this.speedMs < 0 && brakingTorque > 10) {
          this.speedMs = 0;
        }
      } else {
        // Neutral or Clutch Disengaged
        if (this.currentGear === 'N') {
          // Neutral: clutch disc & input shaft couple to flywheel when clutch is engaged, coast on oil drag when pressed
          const Id = this.clutchDiscInertia;
          const dragTorque = Math.sign(this.clutchDiscRpm) * (0.4 + Math.abs(this.clutchDiscRpm) * 0.0008);
          const clutchK = Math.max(0.4, this.currentConfig.baseTorque * 0.004) * this.clutchEngagement;
          const maxT = effectiveClutchCapacity * this.clutchEngagement;
          const rpmFreeE = this.rpm + ((combustionTorque - engineBrakingTorque) / Ie) * 9.549 * subDt;
          const rpmFreeD = this.clutchDiscRpm - (dragTorque / Id) * 9.549 * subDt;
          const denom = 1.0 + clutchK * 9.549 * (1.0 / Ie + 1.0 / Id) * subDt;
          const discTorque = this.clutchEngagement > 0.01
            ? Math.max(-maxT, Math.min(maxT, ((rpmFreeE - rpmFreeD) * clutchK) / denom))
            : 0;
          lastTransmittedTorque = discTorque;

          if (this.isRunning) {
            this.rpm += ((combustionTorque - engineBrakingTorque - discTorque) / Ie) * 9.549 * subDt;
          } else if (!this.isStarting) {
            this.rpm = Math.max(0, this.rpm - ((engineBrakingTorque + discTorque) / Ie) * 9.549 * subDt);
          }
          this.clutchDiscRpm += ((discTorque - dragTorque) / Id) * 9.549 * subDt;
          if (Math.abs(this.clutchDiscRpm) < 1.0 && this.clutchEngagement < 0.05) {
            this.clutchDiscRpm = 0;
          }
        } else {
          // In gear with clutch pedal pushed in: synchro holds disc at transInputRpm, engine spins freely
          this.clutchDiscRpm = activeWheelRpm * currentRatio * this.finalDriveRatio;
          if (this.isRunning) {
            const netEngineTorque = combustionTorque - engineBrakingTorque;
            this.rpm += (netEngineTorque / Ie) * 9.549 * subDt;
          } else if (!this.isStarting) {
            this.rpm = Math.max(0, this.rpm - (engineBrakingTorque / Ie) * 9.549 * subDt);
          }
        }

        // Decay any wheelspin when clutch disengaged
        this.wheelSpinRpm *= Math.exp(-18 * subDt);
        if (Math.abs(this.wheelSpinRpm) < 0.5) this.wheelSpinRpm = 0;

        // Vehicle coasting / braking
        if (Math.abs(this.speedMs) > 0.02) {
          const motionSign = Math.sign(this.speedMs);
          const resistiveForce = motionSign * (aeroDragForce + totalBrakeAndRollForce);
          const prevSpeed = this.speedMs;
          this.speedMs -= (resistiveForce / this.vehicleMass) * subDt;
          if (prevSpeed * this.speedMs <= 0) {
            this.speedMs = 0;
          }
        } else {
          this.speedMs = 0;
        }
      }

      // Stall conditions & safety bounds
      if (this.isRunning) {
        if (this.rpm < this.stallRpmThreshold) {
          if (this.currentGear !== 'N' && this.clutchEngagement > 0.25) {
            this.triggerStall('Engine Stalled: Clutch released at low RPM with high load');
          } else if (this.rpm < 200) {
            this.triggerStall('Engine Stalled: RPM dropped below sustainable idle');
          }
        }
        if (this.rpm > this.revLimiterRpm + 80) {
          this.rpm = this.revLimiterRpm + 80;
        }
      }

      if (isNaN(this.rpm) || !isFinite(this.rpm) || this.rpm < 0) {
        this.rpm = 0;
      }

      // Clamp speed bounds: max reverse -15 m/s (~54 km/h), max forward 100 m/s (~360 km/h)
      this.speedMs = Math.max(-15, Math.min(100, this.speedMs));
      if (isNaN(this.speedMs) || !isFinite(this.speedMs)) {
        this.speedMs = 0;
      }

      this.totalDistanceM += Math.abs(this.speedMs) * subDt;

      // Update real-time shaft & wheel rotation angles
      const currRoadWheelRpm = (this.speedMs / (2 * Math.PI * this.wheelRadius)) * 60;
      const currWheelRpm = currRoadWheelRpm + this.wheelSpinRpm;
      const currDriveshaftRpm = currWheelRpm * this.finalDriveRatio;
      const currLayshaftRpm = -this.clutchDiscRpm * 0.72;

      const TAU = Math.PI * 2;
      this.crankAngle = (this.crankAngle + ((this.rpm * Math.PI) / 30) * subDt) % (Math.PI * 4);
      this.inputShaftAngle = (this.inputShaftAngle + ((this.clutchDiscRpm * Math.PI) / 30) * subDt) % TAU;
      this.layshaftAngle = (this.layshaftAngle + ((currLayshaftRpm * Math.PI) / 30) * subDt) % TAU;
      this.driveshaftAngle = (this.driveshaftAngle + ((currDriveshaftRpm * Math.PI) / 30) * subDt) % TAU;
      this.leftWheelAngle = (this.leftWheelAngle + ((currWheelRpm * Math.PI) / 30) * subDt) % TAU;
      this.rightWheelAngle = this.leftWheelAngle;
      this.diffCarrierAngle = this.leftWheelAngle;
    }

    // 4. Update Derived Telemetry & Clutch Heat
    const roadWheelRpm = (this.speedMs / (2 * Math.PI * this.wheelRadius)) * 60;
    this.wheelRpm = roadWheelRpm + this.wheelSpinRpm;
    this.leftWheelRpm = this.wheelRpm;
    this.rightWheelRpm = this.wheelRpm;
    this.diffCarrierRpm = this.wheelRpm;
    this.driveshaftRpm = this.wheelRpm * this.finalDriveRatio;
    this.inputShaftRpm = this.clutchDiscRpm;
    this.layshaftRpm = -this.clutchDiscRpm * 0.72;

    this.transInputRpm = (this.currentGear === 'N')
      ? this.clutchDiscRpm
      : this.wheelRpm * currentRatio * this.finalDriveRatio;
    this.clutchSlip = Math.abs(this.rpm - this.clutchDiscRpm);
    this.clutchLockRatio = this.clutchEngagement > 0.05
      ? Math.max(0, 1.0 - this.clutchSlip / 400)
      : 0;
    this.transmittedTorqueNm = lastTransmittedTorque;
    this.wheelSlipRatio = Math.min(1.0, Math.abs(this.wheelSpinRpm) / Math.max(120, Math.abs(roadWheelRpm) + 120));

    // Clutch cooling proportional to airflow & spin
    const coolingRate = (6.0 + (this.rpm / 1000) * 1.5 + Math.abs(this.speedMs) * 0.4) * dt;
    this.clutchHeat = Math.max(0, Math.min(100, this.clutchHeat + clutchHeatAccum * 28 - coolingRate));

    this.speedKmh = this.speedMs * 3.6;
    if (isNaN(this.speedKmh) || !isFinite(this.speedKmh)) {
      this.speedKmh = 0;
    }

    // Stall if braked to a stop in gear without depressing clutch
    if (this.isRunning && this.currentGear !== 'N' && this.clutchEngagement > 0.7 && Math.abs(this.speedKmh) < 2.0 && this.brake > 0.6 && this.throttle < 0.15) {
      this.triggerStall('Engine Stalled: Braked to a complete stop in gear without clutch');
    }

    // Shudder Intensity
    if (this.isStalled) {
      this.shudderIntensity = Math.max(0, this.shudderIntensity - dt * 2.5);
    } else if (this.isRunning && this.currentGear !== 'N' && this.rpm < (this.targetIdleRpm * 0.85) && this.clutchEngagement > 0.4) {
      this.shudderIntensity = Math.min(1.0, ((this.targetIdleRpm * 0.85) - this.rpm) / 250);
    } else {
      this.shudderIntensity = Math.max(0, this.shudderIntensity - dt * 4.0);
    }

    // Telemetry
    this.currentTorqueNm = Math.max(0, lastCombustionTorque);
    this.currentHorsepower = (this.currentTorqueNm * this.rpm) / 7127;
  }

  triggerStall(reason, force = false) {
    if (!this.isRunning && !force) return;
    this.isRunning = false;
    this.isStarting = false;
    this.isStalled = true;
    this.isRevLimiting = false;
    this.stallReason = reason;
    this.shudderIntensity = 1.0;
    if (this.onStall) this.onStall(reason);
  }
}
