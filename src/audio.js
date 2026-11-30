/**
 * Procedural Multi-Engine Sound Synthesizer
 * Built entirely with HTML5 Web Audio API.
 * Dynamically synthesizes acoustics for:
 * Single (Thumper), Twins (Crossplane & V-Twin), Triples, Fours,
 * Sixes (Inline-6, V6, Boxer Flat-6), V8 (Crossplane Muscle), V12 (F1 Screamer),
 * and W16 (Bugatti Quad-Turbo).
 */

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.masterGain = null;
    this.isInitialized = false;

    // Oscillators
    this.cylinderOsc1 = null;
    this.cylinderOsc2 = null;
    this.cylinderSubOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.distortionNode = null;

    // Intake / Exhaust noise
    this.intakeNoiseNode = null;
    this.intakeFilter = null;
    this.intakeGain = null;

    // Starter motor
    this.starterOsc = null;
    this.starterGain = null;

    // Transmission whine
    this.whineOsc = null;
    this.whineGain = null;
  }

  init() {
    if (this.isInitialized) return;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();

      // Master Output
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Waveshaper distortion
      this.distortionNode = this.ctx.createWaveShaper();
      this.distortionNode.curve = this.makeDistortionCurve(22);
      this.distortionNode.oversample = '2x';

      // Engine low-pass & resonance filter
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setValueAtTime(400, this.ctx.currentTime);
      this.engineFilter.Q.setValueAtTime(3.2, this.ctx.currentTime);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

      // Primary Cylinder Osc
      this.cylinderOsc1 = this.ctx.createOscillator();
      this.cylinderOsc1.type = 'sawtooth';
      this.cylinderOsc1.frequency.setValueAtTime(40, this.ctx.currentTime);

      // Secondary Osc
      this.cylinderOsc2 = this.ctx.createOscillator();
      this.cylinderOsc2.type = 'triangle';
      this.cylinderOsc2.frequency.setValueAtTime(80, this.ctx.currentTime);

      // Sub-harmonic
      this.cylinderSubOsc = this.ctx.createOscillator();
      this.cylinderSubOsc.type = 'sine';
      this.cylinderSubOsc.frequency.setValueAtTime(20, this.ctx.currentTime);

      this.cylinderOsc1.connect(this.distortionNode);
      this.cylinderOsc2.connect(this.distortionNode);
      this.cylinderSubOsc.connect(this.distortionNode);

      this.distortionNode.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.cylinderOsc1.start();
      this.cylinderOsc2.start();
      this.cylinderSubOsc.start();

      this.setupIntakeNoise();
      this.setupStarterSound();
      this.setupTransmissionWhine();

      this.isInitialized = true;
    } catch (e) {
      console.warn('Audio initialization warning:', e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  makeDistortionCurve(amount) {
    const k = typeof amount === 'number' ? amount : 20;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  setupIntakeNoise() {
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    this.intakeNoiseNode = this.ctx.createBufferSource();
    this.intakeNoiseNode.buffer = noiseBuffer;
    this.intakeNoiseNode.loop = true;

    this.intakeFilter = this.ctx.createBiquadFilter();
    this.intakeFilter.type = 'bandpass';
    this.intakeFilter.frequency.setValueAtTime(600, this.ctx.currentTime);
    this.intakeFilter.Q.setValueAtTime(2.2, this.ctx.currentTime);

    this.intakeGain = this.ctx.createGain();
    this.intakeGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    this.intakeNoiseNode.connect(this.intakeFilter);
    this.intakeFilter.connect(this.intakeGain);
    this.intakeGain.connect(this.masterGain);

    this.intakeNoiseNode.start();
  }

  setupStarterSound() {
    this.starterOsc = this.ctx.createOscillator();
    this.starterOsc.type = 'sawtooth';
    this.starterOsc.frequency.setValueAtTime(28, this.ctx.currentTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, this.ctx.currentTime);

    this.starterGain = this.ctx.createGain();
    this.starterGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    this.starterOsc.connect(filter);
    filter.connect(this.starterGain);
    this.starterGain.connect(this.masterGain);

    this.starterOsc.start();
  }

  setupTransmissionWhine() {
    this.whineOsc = this.ctx.createOscillator();
    this.whineOsc.type = 'sine';
    this.whineOsc.frequency.setValueAtTime(120, this.ctx.currentTime);

    this.whineGain = this.ctx.createGain();
    this.whineGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    this.whineOsc.connect(this.whineGain);
    this.whineGain.connect(this.masterGain);

    this.whineOsc.start();
  }

  update(physics) {
    if (!this.isInitialized || !this.ctx) return;

    const now = this.ctx.currentTime;
    const config = physics.currentConfig;

    // 1. Starter Motor
    if (physics.isStarting) {
      this.starterGain.gain.setTargetAtTime(0.35, now, 0.04);
      this.starterOsc.frequency.setTargetAtTime(30 + Math.random() * 4, now, 0.05);
    } else {
      this.starterGain.gain.setTargetAtTime(0.0, now, 0.08);
    }

    // 2. Engine Firing Audio (scales with cylinder count!)
    // For 4-stroke: pulses per sec = (RPM / 60) * (cylinders / 2)
    const pulsesPerRev = config.cylinders / 2;
    const baseFreq = Math.max(12, (physics.rpm / 60) * pulsesPerRev);

    if (physics.isRunning && physics.rpm > 80) {
      // Dynamic oscillator waveforms based on cylinder count
      this.cylinderOsc1.frequency.setTargetAtTime(baseFreq, now, 0.025);
      this.cylinderOsc2.frequency.setTargetAtTime(baseFreq * 2, now, 0.025);
      this.cylinderSubOsc.frequency.setTargetAtTime(Math.max(10, baseFreq * 0.5), now, 0.025);

      // Volume & Throatiness
      const baseVol = 0.28 + (physics.rpm / config.redlineRpm) * 0.32;
      const throttleVol = physics.throttle * 0.36;
      this.engineGain.gain.setTargetAtTime(Math.min(0.88, baseVol + throttleVol), now, 0.03);

      // Filter opens up with throttle and RPM
      const filterFreq = 280 + (physics.rpm * 0.58) + (physics.throttle * 1600);
      this.engineFilter.frequency.setTargetAtTime(Math.min(7500, filterFreq), now, 0.04);

      // Intake suction
      const intakeVol = physics.throttle * 0.22 * (physics.rpm / config.redlineRpm);
      this.intakeGain.gain.setTargetAtTime(intakeVol, now, 0.05);
      this.intakeFilter.frequency.setTargetAtTime(800 + physics.rpm * 0.65, now, 0.05);

    } else if (physics.isStarting) {
      this.cylinderOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.engineGain.gain.setTargetAtTime(0.12, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(220, now, 0.05);
    } else {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.intakeGain.gain.setTargetAtTime(0.0, now, 0.08);
    }

    // 3. Transmission whine
    if (Math.abs(physics.speedKmh) > 5 && physics.currentGear !== 'N') {
      const whineFreq = 160 + Math.abs(physics.transInputRpm) * 0.42;
      this.whineOsc.frequency.setTargetAtTime(Math.min(2600, whineFreq), now, 0.05);
      const whineVol = Math.min(0.14, (Math.abs(physics.speedKmh) / 220) * 0.12);
      this.whineGain.gain.setTargetAtTime(whineVol, now, 0.05);
    } else {
      this.whineGain.gain.setTargetAtTime(0.0, now, 0.1);
    }
  }

  playBackfire() {
    if (!this.isInitialized || !this.ctx || this.isMuted) return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.12;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850 + Math.random() * 600, now);

      const popGain = this.ctx.createGain();
      popGain.gain.setValueAtTime(0.72, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      noise.connect(filter);
      filter.connect(popGain);
      popGain.connect(this.masterGain);

      noise.start(now);
    } catch (e) {}
  }

  playStallSound() {
    if (!this.isInitialized || !this.ctx || this.isMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(90, now);
      osc.frequency.exponentialRampToValueAtTime(14, now + 0.24);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.75, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.26);
    } catch (e) {}
  }

  playGearClick() {
    if (!this.isInitialized || !this.ctx || this.isMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.05);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.07);
    } catch (e) {}
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.7, this.ctx.currentTime);
    }
    return this.isMuted;
  }
}
