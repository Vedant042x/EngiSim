/**
 * Interactive Controls & Input Manager
 * Handles pedals, 6-speed shifter, push-to-start, camera presets,
 * keyboard controls, and engine architecture selection.
 */

import { ENGINE_TYPES } from './engineConfig.js';

export class ControlsManager {
  constructor(physics, audio, engine3d, gauges, onEngineChange) {
    this.physics = physics;
    this.audio = audio;
    this.engine3d = engine3d;
    this.gauges = gauges;
    this.onEngineChange = onEngineChange;

    this.keys = {
      throttle: false,
      brake: false,
      clutch: false
    };

    this.targetThrottle = 0.0;
    this.targetBrake = 0.0;
    this.targetClutch = 0.0;

    this.gearPositions = {
      'R': { x: -68, y: -45 },
      'N': { x: 0, y: 0 },
      1: { x: -28, y: -45 },
      2: { x: -28, y: 45 },
      3: { x: 28, y: -45 },
      4: { x: 28, y: 45 },
      5: { x: 68, y: -45 },
      6: { x: 68, y: 45 }
    };

    this.shifterKnobEl = null;
    this.pedalElements = {};
    this.warningLightEls = {};
    
    this.init();
  }

  init() {
    this.setupKeyboardListeners();
    this.setupPedalInteractions();
    this.setupShifter();
    this.setupIgnitionButton();
    this.setupWarningLights();
    this.setupViewControls();
    this.setupEngineSelector();
    this.updateEngineSpecsCard(this.physics.currentConfig);
  }

  setupEngineSelector() {
    const selectEl = document.getElementById('engineTypeSelect');
    if (!selectEl) return;

    // Populate dropdown with all requested engines grouped by category
    const categories = [
      '1 Cylinder',
      '2 Cylinder',
      '3 Cylinder',
      '4 Cylinder',
      '6 Cylinder',
      '8 Cylinder',
      '12 Cylinder',
      '16 Cylinder'
    ];

    selectEl.innerHTML = '';
    categories.forEach(cat => {
      const optGroup = document.createElement('optgroup');
      optGroup.label = cat.toUpperCase();

      Object.values(ENGINE_TYPES).filter(e => e.category === cat).forEach(eng => {
        const opt = document.createElement('option');
        opt.value = eng.id;
        opt.textContent = `${eng.name} (${eng.displacementL.toFixed(1)}L)`;
        if (eng.id === this.physics.currentConfig.id) {
          opt.selected = true;
        }
        optGroup.appendChild(opt);
      });

      selectEl.appendChild(optGroup);
    });

    selectEl.addEventListener('change', (e) => {
      const newId = e.target.value;
      if (this.onEngineChange) {
        this.onEngineChange(newId);
      }
      this.updateEngineSpecsCard(ENGINE_TYPES[newId]);
    });
  }

  updateEngineSpecsCard(config) {
    if (!config) return;

    const elTitle = document.getElementById('engineSpecTitle');
    const elSub = document.getElementById('engineSpecSub');
    const elCyl = document.getElementById('specCylinders');
    const elDisp = document.getElementById('specDisplacement');
    const elLayout = document.getElementById('specLayout');
    const elOrder = document.getElementById('specFiringOrder');
    const elRedline = document.getElementById('specRedline');
    const elDesc = document.getElementById('specDescription');

    if (elTitle) elTitle.textContent = config.name.toUpperCase();
    if (elSub) elSub.textContent = `${config.category} • ${config.displacementL.toFixed(1)}L • ${config.peakHp} HP / ${config.baseTorque} Nm`;
    if (elCyl) elCyl.textContent = config.cylinders;
    if (elDisp) elDisp.textContent = `${config.displacementL.toFixed(1)}L`;
    if (elLayout) elLayout.textContent = config.type.toUpperCase() + (config.bankAngle ? ` (${Math.round(config.bankAngle * 180 / Math.PI)}°)` : '');
    if (elOrder) elOrder.textContent = config.firingOrder;
    if (elRedline) elRedline.textContent = `${config.redlineRpm} RPM`;
    if (elDesc) elDesc.textContent = config.description;
  }

  setupKeyboardListeners() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      if (this.audio) {
        this.audio.init();
        this.audio.resume();
      }

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.throttle = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.brake = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'Space':
        case 'KeyC':
          this.keys.clutch = true;
          break;
        case 'KeyH':
        case 'KeyP':
          this.physics.handbrake = !this.physics.handbrake;
          this.updateHandbrakeUI();
          break;
        case 'KeyI':
        case 'Enter':
          this.handleIgnitionPress();
          break;
        case 'Digit1':
        case 'Numpad1':
          this.shiftToGear(1);
          break;
        case 'Digit2':
        case 'Numpad2':
          this.shiftToGear(2);
          break;
        case 'Digit3':
        case 'Numpad3':
          this.shiftToGear(3);
          break;
        case 'Digit4':
        case 'Numpad4':
          this.shiftToGear(4);
          break;
        case 'Digit5':
        case 'Numpad5':
          this.shiftToGear(5);
          break;
        case 'Digit6':
        case 'Numpad6':
          this.shiftToGear(6);
          break;
        case 'KeyN':
          this.shiftToGear('N');
          break;
        case 'KeyR':
          this.shiftToGear('R');
          break;
        case 'KeyQ':
          this.sequentialShift(-1);
          break;
        case 'KeyE':
          this.sequentialShift(1);
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.throttle = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.brake = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'Space':
        case 'KeyC':
          this.keys.clutch = false;
          break;
      }
    });

    // Safety: Clear all keys if window loses focus or visibility changes
    this.releaseAllInputs = () => {
      this.keys.throttle = false;
      this.keys.brake = false;
      this.keys.clutch = false;
      this.targetThrottle = 0.0;
      this.targetBrake = 0.0;
      this.targetClutch = 0.0;
      if (this.physics) {
        this.physics.throttle = 0.0;
        this.physics.brake = 0.0;
        this.physics.clutchPedal = 0.0;
      }
    };

    // Only release on window focus loss (tab switch, alt+tab) - NOT on every pointer up!
    window.addEventListener('blur', this.releaseAllInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAllInputs();
    });
    // Prevent stale touches
    window.addEventListener('touchcancel', this.releaseAllInputs);
    window.addEventListener('contextmenu', this.releaseAllInputs);
  }

  setupPedalInteractions() {
    const pedalTracking = { clutch: false, brake: false, throttle: false };

    const bindPedal = (pedalId, keyName) => {
      const el = document.getElementById(pedalId);
      if (!el) return;
      this.pedalElements[keyName] = el;

      const press = (e) => {
        e.preventDefault();
        if (this.audio) {
          this.audio.init();
          this.audio.resume();
        }
        pedalTracking[keyName] = true;
        this.keys[keyName] = true;
      };

      const release = (e) => {
        if (e) e.preventDefault();
        if (pedalTracking[keyName]) {
          pedalTracking[keyName] = false;
          // Only clear if keyboard isn't also holding this key
          // Keyboard state managed separately - only clear mouse-triggered state
          // We use a separate "mouseHeld" flag to avoid clearing keyboard state
        }
      };

      el.addEventListener('mousedown', press);
      el.addEventListener('touchstart', press, { passive: false });
      el.addEventListener('pointerdown', press);
    };

    bindPedal('pedalClutch', 'clutch');
    bindPedal('pedalBrake', 'brake');
    bindPedal('pedalGas', 'throttle');

    // Global release - only clear mouse-pressed pedals when pointer lifts
    window.addEventListener('mouseup', () => {
      Object.keys(pedalTracking).forEach(k => {
        if (pedalTracking[k]) {
          pedalTracking[k] = false;
          this.keys[k] = false;
        }
      });
    });
    window.addEventListener('touchend', () => {
      Object.keys(pedalTracking).forEach(k => {
        if (pedalTracking[k]) {
          pedalTracking[k] = false;
          this.keys[k] = false;
        }
      });
    });
    window.addEventListener('pointerup', (e) => {
      // Only release pedals if not coming from a keyboard key event
      if (e.pointerType !== 'mouse' && e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
      Object.keys(pedalTracking).forEach(k => {
        if (pedalTracking[k]) {
          pedalTracking[k] = false;
          this.keys[k] = false;
        }
      });
    });
  }

  setupShifter() {
    this.shifterKnobEl = document.getElementById('shifterKnob');
    const shifterGates = document.querySelectorAll('.shifter-slot');

    shifterGates.forEach(slot => {
      slot.addEventListener('click', () => {
        const gear = slot.getAttribute('data-gear');
        this.shiftToGear(gear === 'R' || gear === 'N' ? gear : parseInt(gear, 10));
      });
    });

    this.updateShifterKnob('N');
  }

  shiftToGear(gear) {
    if (this.audio) {
      this.audio.init();
      this.audio.resume();
      this.audio.playGearClick();
    }
    const success = this.physics.shiftGear(gear);
    if (success) {
      this.updateShifterKnob(gear);
    }
  }

  updateShifterKnob(gear) {
    if (!this.shifterKnobEl) return;
    const pos = this.gearPositions[gear] || this.gearPositions['N'];
    this.shifterKnobEl.style.transform = `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`;

    document.querySelectorAll('.shifter-slot').forEach(slot => {
      const slotGear = slot.getAttribute('data-gear');
      slot.classList.toggle('active', slotGear == gear);
    });
  }

  sequentialShift(direction) {
    const gearSequence = ['R', 'N', 1, 2, 3, 4, 5, 6];
    const currentIndex = gearSequence.indexOf(this.physics.currentGear);
    if (currentIndex === -1) return;

    const newIndex = Math.max(0, Math.min(gearSequence.length - 1, currentIndex + direction));
    this.shiftToGear(gearSequence[newIndex]);
  }

  setupIgnitionButton() {
    const btn = document.getElementById('btnStartStop');
    if (!btn) return;

    btn.addEventListener('click', () => {
      if (this.audio) {
        this.audio.init();
        this.audio.resume();
      }
      this.handleIgnitionPress();
    });
  }

  handleIgnitionPress() {
    if (this.physics.isRunning) {
      this.physics.stopIgnition();
    } else {
      this.physics.startIgnition();
    }
    this.updateIgnitionButtonUI();
  }

  updateIgnitionButtonUI() {
    const btn = document.getElementById('btnStartStop');
    if (!btn) return;

    if (this.physics.isRunning) {
      btn.classList.add('engine-running');
      btn.querySelector('.start-status').textContent = 'STOP';
    } else if (this.physics.isStarting) {
      btn.classList.add('engine-cranking');
      btn.querySelector('.start-status').textContent = 'CRANKING...';
    } else {
      btn.classList.remove('engine-running', 'engine-cranking');
      btn.querySelector('.start-status').textContent = 'START';
    }
  }

  setupWarningLights() {
    this.warningLightEls.stall = document.getElementById('warnStall');
    this.warningLightEls.battery = document.getElementById('warnBattery');
    this.warningLightEls.oil = document.getElementById('warnOil');
    this.warningLightEls.handbrake = document.getElementById('warnHandbrake');
    this.warningLightEls.clutchBite = document.getElementById('clutchBiteBar');
  }

  updateHandbrakeUI() {
    const hbBtn = document.getElementById('btnHandbrake');
    if (hbBtn) {
      hbBtn.classList.toggle('active', this.physics.handbrake);
    }
    if (this.warningLightEls.handbrake) {
      this.warningLightEls.handbrake.classList.toggle('active', this.physics.handbrake);
    }
  }

  setupViewControls() {
    document.querySelectorAll('.view-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.view-mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.getAttribute('data-mode');
        if (this.engine3d) this.engine3d.setViewMode(mode);
      });
    });

    document.querySelectorAll('.camera-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-preset');
        if (this.engine3d) this.engine3d.setCameraPreset(preset);
      });
    });

    const muteBtn = document.getElementById('btnSoundToggle');
    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        if (this.audio) {
          this.audio.init();
          this.audio.resume();
          const muted = this.audio.toggleMute();
          muteBtn.classList.toggle('muted', muted);
          muteBtn.querySelector('.sound-icon').textContent = muted ? '🔇' : '🔊';
        }
      });
    }

    const resetBtn = document.getElementById('btnResetDyno');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.physics.speedKmh = 0;
        this.physics.speedMs = 0;
        this.physics.rpm = 0;
        this.physics.currentGear = 'N';
        this.physics.isRunning = false;
        this.physics.isStarting = false;
        this.physics.isStalled = false;
        this.physics.isRevLimiting = false;
        this.physics.revLimiterTimer = 0;
        this.physics.idleIntegral = 0;
        this.physics.stallReason = '';
        this.physics.totalDistanceM = 0;
        this.physics.clutchDiscRpm = 0;
        this.physics.wheelSpinRpm = 0;
        this.physics.wheelSlipRatio = 0;
        this.physics.clutchHeat = 0;
        this.physics.transmittedTorqueNm = 0;
        this.physics.inputShaftRpm = 0;
        this.physics.layshaftRpm = 0;
        this.physics.driveshaftRpm = 0;
        this.physics.diffCarrierRpm = 0;
        this.physics.leftWheelRpm = 0;
        this.physics.rightWheelRpm = 0;
        this.updateShifterKnob('N');
        this.updateIgnitionButtonUI();
      });
    }
  }

  update(dt) {
    dt = Math.min(dt, 0.05);

    const pedalSpeed = 16.0;
    this.targetThrottle = this.keys.throttle ? 1.0 : 0.0;
    this.targetBrake = this.keys.brake ? 1.0 : 0.0;
    this.targetClutch = this.keys.clutch ? 1.0 : 0.0;

    this.physics.throttle += (this.targetThrottle - this.physics.throttle) * pedalSpeed * dt;
    this.physics.brake += (this.targetBrake - this.physics.brake) * pedalSpeed * dt;
    this.physics.clutchPedal += (this.targetClutch - this.physics.clutchPedal) * pedalSpeed * dt;

    const updatePedalVisual = (el, val, maxTilt) => {
      if (!el) return;
      const tilt = val * maxTilt;
      const plate = el.querySelector('.pedal-plate');
      const depthFill = el.querySelector('.pedal-depth-fill');
      if (plate) {
        plate.style.transform = `rotateX(${tilt}deg) translateY(${val * 8}px)`;
      }
      if (depthFill) {
        depthFill.style.height = `${(val * 100).toFixed(0)}%`;
      }
    };

    updatePedalVisual(this.pedalElements.clutch, this.physics.clutchPedal, 24);
    updatePedalVisual(this.pedalElements.brake, this.physics.brake, 20);
    updatePedalVisual(this.pedalElements.throttle, this.physics.throttle, 28);

    if (this.warningLightEls.clutchBite) {
      const inBiteZone = (this.physics.clutchPedal > 0.28 && this.physics.clutchPedal < 0.72);
      this.warningLightEls.clutchBite.classList.toggle('in-bite-zone', inBiteZone);
      const engagementPercent = Math.round(this.physics.clutchEngagement * 100);
      this.warningLightEls.clutchBite.style.width = `${engagementPercent}%`;
    }

    if (this.warningLightEls.stall) {
      this.warningLightEls.stall.classList.toggle('active', this.physics.isStalled);
    }
    if (this.warningLightEls.battery) {
      this.warningLightEls.battery.classList.toggle('active', !this.physics.isRunning);
    }
    if (this.warningLightEls.oil) {
      this.warningLightEls.oil.classList.toggle('active', !this.physics.isRunning || this.physics.isStalled);
    }

    const stallBanner = document.getElementById('stallBanner');
    if (stallBanner) {
      if (this.physics.isStalled) {
        stallBanner.classList.add('visible');
        stallBanner.querySelector('.stall-msg').textContent = this.physics.stallReason || 'ENGINE STALLED';
      } else {
        stallBanner.classList.remove('visible');
      }
    }

    const hpVal = document.getElementById('hudHp');
    const tqVal = document.getElementById('hudTorque');
    const clutchVal = document.getElementById('hudClutch');
    const gearRatioVal = document.getElementById('hudGearRatio');

    if (hpVal) hpVal.textContent = Math.round(this.physics.currentHorsepower);
    if (tqVal) tqVal.textContent = Math.round(this.physics.currentTorqueNm);
    if (clutchVal) clutchVal.textContent = `${Math.round(this.physics.clutchEngagement * 100)}%`;
    if (gearRatioVal) {
      const r = this.physics.gearRatios[this.physics.currentGear];
      gearRatioVal.textContent = (r !== undefined && r !== 0) ? `${Math.abs(r).toFixed(2)}:1` : '---';
    }

    this.updateIgnitionButtonUI();
  }
}
