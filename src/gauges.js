/**
 * Dynamic Analog Gauge Cluster (Tachometer & Speedometer)
 * Dynamically adapts to engine redline and max RPM (e.g. 7000 vs 9000 vs 14000 RPM),
 * renders illuminated tick marks, needle rotation with realistic inertia,
 * sequential F1/GT shift light array, and digital telemetry readouts.
 */

export class GaugeCluster {
  constructor(tachometerContainer, speedometerContainer, initialConfig) {
    this.tachoContainer = tachometerContainer;
    this.speedoContainer = speedometerContainer;
    this.currentConfig = initialConfig;

    this.currentTachoAngle = -120;
    this.targetTachoAngle = -120;
    this.currentSpeedoAngle = -120;
    this.targetSpeedoAngle = -120;

    this.minAngle = -120;
    this.maxAngle = 120;
    this.angleSweep = 240;

    this.maxTachoRpm = 8000;
    this.redlineRpm = 6500;

    this.init();
  }

  init() {
    if (this.currentConfig) {
      this.applyEngineConfig(this.currentConfig);
    } else {
      this.renderTachometer();
    }
    this.renderSpeedometer();
    this.cacheElements();
  }

  applyEngineConfig(config) {
    this.currentConfig = config;
    // Scale max RPM on dial nicely (e.g. rounded to thousands: 8000, 10000, 12000, 14000)
    const rawMax = config.maxRpm || 8000;
    this.maxTachoRpm = Math.ceil(rawMax / 1000) * 1000;
    this.redlineRpm = config.redlineRpm || 6500;

    this.renderTachometer();
    this.cacheElements();
  }

  renderTachometer() {
    let ticksHtml = '';
    const maxRpm = this.maxTachoRpm;
    const redlineRpm = this.redlineRpm;
    const step = maxRpm >= 10000 ? 500 : 200;
    const majorStep = maxRpm >= 10000 ? 1000 : 1000;

    for (let r = 0; r <= maxRpm; r += step) {
      const fraction = r / maxRpm;
      const angle = this.minAngle + fraction * this.angleSweep;
      const isMajor = (r % majorStep === 0);
      const isRedline = (r >= redlineRpm);
      
      const rad = (angle - 90) * (Math.PI / 180);
      const outerR = 90;
      const innerR = isMajor ? 75 : 82;

      const x1 = 100 + outerR * Math.cos(rad);
      const y1 = 100 + outerR * Math.sin(rad);
      const x2 = 100 + innerR * Math.cos(rad);
      const y2 = 100 + innerR * Math.sin(rad);

      const strokeColor = isRedline ? '#ff3b30' : (isMajor ? '#e4ecf7' : '#5a6678');
      const strokeWidth = isMajor ? 2.5 : 1.2;

      ticksHtml += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;

      if (isMajor) {
        const textR = 64;
        const tx = 100 + textR * Math.cos(rad);
        const ty = 100 + textR * Math.sin(rad) + 4.5;
        const textVal = r / 1000;
        const textColor = isRedline ? '#ff453a' : '#d1d9e6';
        ticksHtml += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${textColor}" font-family="'Chakra Petch', sans-serif" font-weight="700" font-size="10.5" text-anchor="middle">${textVal}</text>`;
      }
    }

    const redlineStartAngle = this.minAngle + (redlineRpm / maxRpm) * this.angleSweep;
    const redlineEndAngle = this.maxAngle;
    const arcStartRad = (redlineStartAngle - 90) * (Math.PI / 180);
    const arcEndRad = (redlineEndAngle - 90) * (Math.PI / 180);
    const rArc = 88;
    const rx1 = 100 + rArc * Math.cos(arcStartRad);
    const ry1 = 100 + rArc * Math.sin(arcStartRad);
    const rx2 = 100 + rArc * Math.cos(arcEndRad);
    const ry2 = 100 + rArc * Math.sin(arcEndRad);
    const redlineArc = `<path d="M ${rx1.toFixed(1)} ${ry1.toFixed(1)} A ${rArc} ${rArc} 0 0 1 ${rx2.toFixed(1)} ${ry2.toFixed(1)}" fill="none" stroke="#ff3333" stroke-width="4.5" stroke-linecap="round" opacity="0.85"/>`;

    let shiftLedsHtml = '<div class="shift-lights" id="shiftLights">';
    for (let i = 0; i < 8; i++) {
      let colorClass = 'green';
      if (i >= 4 && i < 6) colorClass = 'amber';
      if (i >= 6) colorClass = 'red';
      shiftLedsHtml += `<div class="shift-led ${colorClass}" data-index="${i}"></div>`;
    }
    shiftLedsHtml += '</div>';

    this.tachoContainer.innerHTML = `
      <div class="gauge-wrapper">
        ${shiftLedsHtml}
        <svg class="gauge-svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" class="gauge-outer-ring"/>
          <circle cx="100" cy="100" r="92" class="gauge-face"/>
          ${redlineArc}
          ${ticksHtml}
          <text x="100" y="86" class="gauge-unit-label" text-anchor="middle">RPM</text>
          <text x="100" y="96" class="gauge-sub-label" text-anchor="middle">x1000 r/min</text>
          <g id="tachoNeedleGroup" style="transform-origin: 100px 100px; transform: rotate(-120deg);">
            <polygon points="98.5,100 100,16 101.5,100 100,108" fill="rgba(0,0,0,0.5)" transform="translate(1.5, 2.5)"/>
            <polygon points="98.2,100 100,16 101.8,100 100,108" fill="#ff3344" class="needle-glow"/>
          </g>
          <circle cx="100" cy="100" r="11" class="needle-hub"/>
          <circle cx="100" cy="100" r="5" fill="#ff3344"/>
        </svg>
        <div class="digital-readout">
          <span class="digital-val" id="digitalRpm">0</span>
          <span class="digital-sub">RPM</span>
        </div>
      </div>
    `;
  }

  renderSpeedometer() {
    let ticksHtml = '';
    const maxSpeed = 340;

    for (let s = 0; s <= maxSpeed; s += 10) {
      const fraction = s / maxSpeed;
      const angle = this.minAngle + fraction * this.angleSweep;
      const isMajor = (s % 20 === 0);

      const rad = (angle - 90) * (Math.PI / 180);
      const outerR = 90;
      const innerR = isMajor ? 76 : 82;

      const x1 = 100 + outerR * Math.cos(rad);
      const y1 = 100 + outerR * Math.sin(rad);
      const x2 = 100 + innerR * Math.cos(rad);
      const y2 = 100 + innerR * Math.sin(rad);

      const strokeColor = isMajor ? '#00f0ff' : '#45607a';
      const strokeWidth = isMajor ? 2.2 : 1.0;

      ticksHtml += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`;

      if (isMajor) {
        const textR = 64;
        const tx = 100 + textR * Math.cos(rad);
        const ty = 100 + textR * Math.sin(rad) + 4.5;
        ticksHtml += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#c0d8f0" font-family="'Chakra Petch', sans-serif" font-weight="700" font-size="9" text-anchor="middle">${s}</text>`;
      }
    }

    this.speedoContainer.innerHTML = `
      <div class="gauge-wrapper">
        <svg class="gauge-svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" class="gauge-outer-ring cyan-accent"/>
          <circle cx="100" cy="100" r="92" class="gauge-face"/>
          ${ticksHtml}
          <text x="100" y="86" class="gauge-unit-label cyan-text" text-anchor="middle">SPEED</text>
          <text x="100" y="96" class="gauge-sub-label" text-anchor="middle">km/h</text>
          <g id="speedoNeedleGroup" style="transform-origin: 100px 100px; transform: rotate(-120deg);">
            <polygon points="98.5,100 100,16 101.5,100 100,108" fill="rgba(0,0,0,0.5)" transform="translate(1.5, 2.5)"/>
            <polygon points="98.2,100 100,16 101.8,100 100,108" fill="#00e5ff" class="needle-glow-cyan"/>
          </g>
          <circle cx="100" cy="100" r="11" class="needle-hub"/>
          <circle cx="100" cy="100" r="5" fill="#00e5ff"/>
        </svg>
        <div class="digital-readout">
          <span class="digital-val cyan-text" id="digitalSpeed">0</span>
          <span class="digital-sub">km/h</span>
        </div>
        <div class="gear-display-badge" id="gearBadge">N</div>
        <div class="trip-odometer" id="tripOdo">000.0 km</div>
      </div>
    `;
  }

  cacheElements() {
    this.tachoNeedle = document.getElementById('tachoNeedleGroup');
    this.speedoNeedle = document.getElementById('speedoNeedleGroup');
    this.digitalRpm = document.getElementById('digitalRpm');
    this.digitalSpeed = document.getElementById('digitalSpeed');
    this.gearBadge = document.getElementById('gearBadge');
    this.tripOdo = document.getElementById('tripOdo');
    this.shiftLeds = document.querySelectorAll('.shift-led');
  }

  update(physics, dt) {
    dt = Math.min(dt, 0.05);

    // 1. Calculate Target Angles
    const rpmFrac = Math.min(1.0, Math.max(0, physics.rpm / this.maxTachoRpm));
    this.targetTachoAngle = this.minAngle + rpmFrac * this.angleSweep;

    const speedFrac = Math.min(1.0, Math.max(0, Math.abs(physics.speedKmh) / 340));
    this.targetSpeedoAngle = this.minAngle + speedFrac * this.angleSweep;

    // 2. Smooth Damped Spring Needle Physics
    const needleSpeed = 24.0;
    this.currentTachoAngle += (this.targetTachoAngle - this.currentTachoAngle) * needleSpeed * dt;
    this.currentSpeedoAngle += (this.targetSpeedoAngle - this.currentSpeedoAngle) * needleSpeed * dt;

    if (this.tachoNeedle) {
      this.tachoNeedle.style.transform = `rotate(${this.currentTachoAngle.toFixed(2)}deg)`;
    }
    if (this.speedoNeedle) {
      this.speedoNeedle.style.transform = `rotate(${this.currentSpeedoAngle.toFixed(2)}deg)`;
    }

    // 3. Digital Readouts
    if (this.digitalRpm) {
      this.digitalRpm.textContent = Math.round(physics.rpm);
    }
    if (this.digitalSpeed) {
      this.digitalSpeed.textContent = Math.abs(Math.round(physics.speedKmh));
    }
    if (this.gearBadge) {
      this.gearBadge.textContent = physics.currentGear;
      if (physics.currentGear === 'R') {
        this.gearBadge.className = 'gear-display-badge reverse';
      } else if (physics.currentGear === 'N') {
        this.gearBadge.className = 'gear-display-badge neutral';
      } else {
        this.gearBadge.className = 'gear-display-badge active';
      }
    }
    if (this.tripOdo) {
      const tripKm = (physics.totalDistanceM / 1000).toFixed(1);
      this.tripOdo.textContent = `${tripKm.padStart(5, '0')} km`;
    }

    // 4. Sequential Shift Lights
    if (this.shiftLeds && this.shiftLeds.length === 8) {
      const startRpm = this.redlineRpm * 0.72;
      const endRpm = this.redlineRpm;
      const isRedlineFlashing = physics.rpm >= (this.redlineRpm * 0.98);
      const flashState = (Date.now() % 160 < 80);

      this.shiftLeds.forEach((led, index) => {
        const threshold = startRpm + (index / 7) * (endRpm - startRpm);
        if (physics.rpm >= threshold) {
          if (index >= 6 && isRedlineFlashing) {
            led.classList.toggle('active', flashState);
          } else {
            led.classList.add('active');
          }
        } else {
          led.classList.remove('active');
        }
      });
    }
  }
}
