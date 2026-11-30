/**
 * Multi-Engine Powertrain Simulator Coordinator
 * Connects 3D engine rendering, powertrain physics, audio synthesis,
 * analog gauge dials, and real-time controls into a 60 FPS animation loop.
 */

import { ENGINE_TYPES } from './engineConfig.js';
import { EnginePhysics } from './physics.js';
import { EngineAudio } from './audio.js';
import { Engine3D } from './engine3d.js';
import { GaugeCluster } from './gauges.js';
import { ControlsManager } from './controls.js';

class SimulatorApp {
  constructor() {
    this.initialEngineId = 'v8';
    this.currentConfig = ENGINE_TYPES[this.initialEngineId];

    this.physics = null;
    this.audio = null;
    this.engine3d = null;
    this.gauges = null;
    this.controls = null;
    this.lastTime = performance.now();

    this.init();
  }

  init() {
    // 1. Powertrain Physics
    this.physics = new EnginePhysics(this.initialEngineId);

    // 2. Procedural Audio Synthesizer
    this.audio = new EngineAudio();

    // 3. Physics Callbacks
    this.physics.onStall = (reason) => {
      if (this.audio) this.audio.playStallSound();
    };

    this.physics.onRevLimitPop = () => {
      if (this.audio) this.audio.playBackfire();
      if (this.engine3d) this.engine3d.triggerSparkBurst();
    };

    // 4. 3D Engine Viewport
    const canvasContainer = document.getElementById('engineCanvasContainer');
    if (canvasContainer) {
      this.engine3d = new Engine3D(canvasContainer, this.initialEngineId);
    }

    // 5. Analog Instrument Cluster
    const tachoEl = document.getElementById('tachometerContainer');
    const speedoEl = document.getElementById('speedometerContainer');
    if (tachoEl && speedoEl) {
      this.gauges = new GaugeCluster(tachoEl, speedoEl, this.currentConfig);
    }

    // 6. Controls Manager with dynamic engine switching
    this.controls = new ControlsManager(
      this.physics,
      this.audio,
      this.engine3d,
      this.gauges,
      (newEngineId) => this.switchEngine(newEngineId)
    );

    // 7. Click to unlock Web Audio on first user interaction
    const unlockAudio = () => {
      if (this.audio) {
        this.audio.init();
        this.audio.resume();
      }
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('click', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // 8. Start Loop
    requestAnimationFrame((t) => this.loop(t));
  }

  switchEngine(engineId) {
    const config = ENGINE_TYPES[engineId];
    if (!config) return;
    this.currentConfig = config;

    // 1. Rebuild 3D Engine Model
    if (this.engine3d) {
      this.engine3d.rebuildEngine(engineId);
    }

    // 2. Apply specs to Physics
    if (this.physics) {
      this.physics.applyEngineConfig(config);
    }

    // 3. Adapt Gauges to new redline/rev range
    if (this.gauges) {
      this.gauges.applyEngineConfig(config);
    }
  }

  loop(currentTime) {
    const dt = Math.min((currentTime - this.lastTime) / 1000, 0.05);
    this.lastTime = currentTime;

    if (this.controls) {
      this.controls.update(dt);
    }

    if (this.physics) {
      this.physics.update(dt);
    }

    if (this.audio) {
      this.audio.update(this.physics);
    }

    if (this.engine3d) {
      this.engine3d.update(this.physics, dt);
    }

    if (this.gauges) {
      this.gauges.update(this.physics, dt);
    }

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new SimulatorApp();
});
