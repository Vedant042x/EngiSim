/**
 * Ultra-Realistic CAD-Style 3D Engine Model
 * Exact match to high-end engineering CAD renders:
 * - Exposed front racing timing belt drive with anodized red 5-spoke sprockets & wide flat toothed belt
 * - Alternator with cooling fan blades & water pump housing on the front face
 * - Individual Throttle Bodies (ITBs) with gold/brass bodies & flared silver velocity stacks
 * - Dual fuel rails with blue anodized AN-6 fittings, round fuel pressure gauges & arched yellow ignition wires
 * - Prominently visible M14 spark plugs with ribbed white ceramic insulators and brass terminals
 * - Sculpted realistic V-bank / inline engine block with freeze plugs & deep valley (no primitive boxes!)
 * - Thick swept tubular stainless steel exhaust headers (big 2.25-inch pipes) with head flanges & merge collectors
 * - Translucent amber/golden oil sump pan matching the CAD reference
 * - Precision slider-crank kinematics with exact crankpin-to-rod alignment
 * - Universal format across all engine configurations (Single to 16-cylinder)!
 */

import { ENGINE_TYPES } from './engineConfig.js';

export class Engine3D {
  constructor(containerElement, initialEngineId = 'v8') {
    this.container = containerElement;
    this.currentConfig = ENGINE_TYPES[initialEngineId] || ENGINE_TYPES['v8'];
    
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    
    // Component groups
    this.engineGroup = null;
    this.drivetrainGroup = null;
    this.crankshaftGroup = null;
    this.blockGroup = null;
    this.valvetrainGroup = null;
    this.timingDriveGroup = null;
    
    // Dynamic animation components
    this.cylinders = [];
    this.camshafts = [];
    this.timingPulleys = [];
    this.timingBeltMesh = null;
    this.valves = [];
    this.exhaustMaterials = [];
    this.flywheelMesh = null;
    this.clutchPlate = null;
    this.clutchDiscGroup = null;
    this.clutchFrictionMat = null;
    this.pressurePlateGroup = null;
    this.diaphragmFingers = [];
    this.throwoutBearing = null;
    this.clutchFork = null;
    this.inputShaftGroup = null;
    this.layshaftGroup = null;
    this.outputShaftGroup = null;
    this.gearSelectorSleeve = null;
    this.gearSlotPositions = {};
    this.driveshaftGroup = null;
    this.diffPinionGroup = null;
    this.diffCarrierGroup = null;
    this.diffSpiderGears = [];
    this.leftAxleGroup = null;
    this.rightAxleGroup = null;
    this.leftWheelGroup = null;
    this.rightWheelGroup = null;
    this.brakeCaliperMats = [];
    this.rearZ = -2.0;
    this.diffZ = -5.75;
    this.sparkParticles = null;
    this.solidBlockMeshes = [];
    
    // Materials
    this.materials = {};
    this.viewMode = 'cutaway';

    this.init();
  }

  init() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    // 1. Scene
    this.scene = new window.THREE.Scene();
    this.scene.background = new window.THREE.Color(0x151922);
    this.scene.fog = new window.THREE.FogExp2(0x151922, 0.035);

    // 2. Camera
    this.camera = new window.THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(4.6, 3.2, 5.0);

    // 3. Renderer
    this.renderer = new window.THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = window.THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = window.THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.container.appendChild(this.renderer.domElement);

    // 4. OrbitControls
    if (window.THREE.OrbitControls) {
      this.controls = new window.THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.maxPolarAngle = Math.PI * 0.88;
      this.controls.minDistance = 1.0;
      this.controls.maxDistance = 32.0;
      this.controls.target.set(0, 0.85, 0);
    }

    // 5. Lighting & Floor
    this.setupLighting();
    this.setupFloor();

    // 6. Materials
    this.buildMaterials();

    // 7. Build Engine
    this.rebuildEngine(this.currentConfig.id);

    // 8. Particle System
    this.buildSparkParticleSystem();

    // 9. Resize Listener
    window.addEventListener('resize', () => this.onWindowResize());
  }

  setupLighting() {
    const ambient = new window.THREE.AmbientLight(0x444e60, 1.2);
    this.scene.add(ambient);

    const mainLight = new window.THREE.DirectionalLight(0xffffff, 1.6);
    mainLight.position.set(6, 10, 7);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.bias = -0.0005;
    this.scene.add(mainLight);

    const rimLight = new window.THREE.DirectionalLight(0x99d4ff, 1.2);
    rimLight.position.set(-7, 5, -6);
    this.scene.add(rimLight);

    const underLight = new window.THREE.DirectionalLight(0xffeedd, 0.6);
    underLight.position.set(0, -3.5, 0);
    this.scene.add(underLight);

    const topLight = new window.THREE.DirectionalLight(0xffffff, 0.8);
    topLight.position.set(0, 9, 0);
    this.scene.add(topLight);
  }

  setupFloor() {
    const floorGeo = new window.THREE.PlaneGeometry(54, 54);
    const floorMat = new window.THREE.MeshStandardMaterial({
      color: 0x10131a,
      roughness: 0.75,
      metalness: 0.35
    });
    const floor = new window.THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.55;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new window.THREE.GridHelper(44, 88, 0x00f0ff, 0x1e2736);
    grid.position.y = -1.54;
    this.scene.add(grid);
  }

  buildMaterials() {
    // 1. Red Anodized Racing Pulleys
    this.materials.anodizedRed = new window.THREE.MeshStandardMaterial({
      color: 0xd81226,
      metalness: 0.8,
      roughness: 0.18,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1
    });

    // 2. Black Rubber Timing Belt
    this.materials.timingBelt = new window.THREE.MeshStandardMaterial({
      color: 0x121417,
      metalness: 0.15,
      roughness: 0.85
    });

    // 3. Satin White / Ceramic Intake Runners
    this.materials.intakeRunner = new window.THREE.MeshStandardMaterial({
      color: 0xf0f3f8,
      metalness: 0.45,
      roughness: 0.25
    });

    // 4. Machined Gold / Brass Throttle Body Chokes
    this.materials.throttleBrass = new window.THREE.MeshStandardMaterial({
      color: 0xc89838,
      metalness: 0.85,
      roughness: 0.22
    });

    // 5. Flared Silver Velocity Stacks
    this.materials.velocityStack = new window.THREE.MeshStandardMaterial({
      color: 0xf5f8fc,
      metalness: 0.95,
      roughness: 0.12
    });

    // 6. Bright Yellow Fuel / Ignition Lines
    this.materials.yellowLine = new window.THREE.MeshStandardMaterial({
      color: 0xffcc00,
      metalness: 0.25,
      roughness: 0.3
    });

    // 7. Blue Anodized AN Fittings
    this.materials.blueAnodized = new window.THREE.MeshStandardMaterial({
      color: 0x0066d6,
      metalness: 0.8,
      roughness: 0.2
    });

    // 8. Stainless Steel & Polished Chrome Headers
    this.materials.polishedChrome = new window.THREE.MeshStandardMaterial({
      color: 0xf2f6fc,
      metalness: 0.98,
      roughness: 0.10
    });

    this.materials.exhaustHeader = new window.THREE.MeshStandardMaterial({
      color: 0xe8ecf2,
      metalness: 0.95,
      roughness: 0.15,
      emissive: new window.THREE.Color(0x000000)
    });

    // 9. Transparent Crystal-Clear Block & Valve Covers
    this.materials.blockCutaway = new window.THREE.MeshPhysicalMaterial({
      color: 0x22354a,
      metalness: 0.15,
      roughness: 0.12,
      transparent: true,
      opacity: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transmission: 0.65,
      ior: 1.45
    });

    // Realistic Cast Aluminum for Solid Block - looks like machined/cast engine
    this.materials.blockSolid = new window.THREE.MeshStandardMaterial({
      color: 0x6a7280,        // Realistic cast aluminum grey
      metalness: 0.72,
      roughness: 0.38,
      envMapIntensity: 1.2
    });

    // 10. Translucent Amber / Golden Oil Sump
    this.materials.amberSump = new window.THREE.MeshPhysicalMaterial({
      color: 0xdfb455,
      metalness: 0.25,
      roughness: 0.2,
      transparent: true,
      opacity: 0.45,
      clearcoat: 0.8,
      transmission: 0.55
    });

    // 11. Mechanical internals
    this.materials.forgedSteel = new window.THREE.MeshStandardMaterial({
      color: 0xa8b0bc,
      metalness: 0.88,
      roughness: 0.25
    });

    this.materials.darkTitanium = new window.THREE.MeshStandardMaterial({
      color: 0x323842,
      metalness: 0.92,
      roughness: 0.22
    });

    this.materials.bronzeBushing = new window.THREE.MeshStandardMaterial({
      color: 0xc48c48,
      metalness: 0.82,
      roughness: 0.26
    });

    this.materials.pistonCrown = new window.THREE.MeshStandardMaterial({
      color: 0xe6edf6,
      metalness: 0.88,
      roughness: 0.16
    });

    this.materials.pistonRings = new window.THREE.MeshStandardMaterial({
      color: 0x181c22,
      metalness: 0.95,
      roughness: 0.1
    });

    this.materials.valveSpring = new window.THREE.MeshStandardMaterial({
      color: 0x2e3540,
      metalness: 0.92,
      roughness: 0.2
    });

    this.materials.sparkPlugCeramic = new window.THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.15,
      metalness: 0.05
    });

    this.materials.combustionFlame = new window.THREE.MeshBasicMaterial({
      color: 0xff6600,
      transparent: true,
      opacity: 0.0,
      blending: window.THREE.AdditiveBlending
    });

    this.materials.sparkArc = new window.THREE.MeshBasicMaterial({
      color: 0x88ddff,
      transparent: true,
      opacity: 0.0,
      blending: window.THREE.AdditiveBlending
    });

    // 12. Clutch, Transmission, Differential & Wheel Materials
    this.materials.clutchFriction = new window.THREE.MeshStandardMaterial({
      color: 0x4a3525,
      metalness: 0.22,
      roughness: 0.80,
      emissive: new window.THREE.Color(0x000000)
    });

    this.materials.gearSteel = new window.THREE.MeshStandardMaterial({
      color: 0x8f99a8,
      metalness: 0.90,
      roughness: 0.20
    });

    this.materials.gearBrass = new window.THREE.MeshStandardMaterial({
      color: 0xd6a53a,
      metalness: 0.86,
      roughness: 0.22
    });

    this.materials.carbonShaft = new window.THREE.MeshStandardMaterial({
      color: 0x20242c,
      metalness: 0.45,
      roughness: 0.35
    });

    this.materials.tyreRubber = new window.THREE.MeshStandardMaterial({
      color: 0x17191f,
      metalness: 0.06,
      roughness: 0.90
    });

    this.materials.alloyRim = new window.THREE.MeshStandardMaterial({
      color: 0xd4dce8,
      metalness: 0.92,
      roughness: 0.16
    });

    this.materials.brakeDisc = new window.THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      metalness: 0.85,
      roughness: 0.28
    });

    this.materials.brakeCaliper = new window.THREE.MeshStandardMaterial({
      color: 0xe01b24,
      metalness: 0.55,
      roughness: 0.28,
      emissive: new window.THREE.Color(0x000000)
    });
  }

  // Switch engine architecture dynamically
  rebuildEngine(engineId) {
    const config = ENGINE_TYPES[engineId] || ENGINE_TYPES['v8'];
    this.currentConfig = config;

    if (this.engineGroup) {
      this.scene.remove(this.engineGroup);
      this.disposeHierarchy(this.engineGroup);
    }
    if (this.drivetrainGroup) {
      this.scene.remove(this.drivetrainGroup);
      this.disposeHierarchy(this.drivetrainGroup);
    }

    this.engineGroup = new window.THREE.Group();
    this.scene.add(this.engineGroup);

    this.drivetrainGroup = new window.THREE.Group();
    this.scene.add(this.drivetrainGroup);

    this.cylinders = [];
    this.camshafts = [];
    this.timingPulleys = [];
    this.valves = [];
    this.exhaustMaterials = [];
    this.solidBlockMeshes = [];
    this.drivetrainHousingMeshes = [];
    this.diaphragmFingers = [];
    this.diffSpiderGears = [];
    this.brakeCaliperMats = [];
    this.gearSlotPositions = {};

    const numPins = (config.type === 'v' || config.type === 'boxer' || config.type === 'w')
      ? Math.ceil(config.cylinders / (config.type === 'w' ? 4 : 2))
      : config.cylinders;

    // 1. Build Crankshaft Assembly
    this.buildCrankshaft(numPins);

    // 2. Build Cylinders, Forged H-Beam Rods & CNC Pistons
    this.buildCylindersAndKinematics(numPins);

    // 3. Build Realistic Sculpted CAD Block & Amber Sump
    this.buildSculptedBlockAndSump(numPins);

    // 4. Build Valvetrain & DOHC Camshafts & Prominent Spark Plugs
    this.buildValvetrainCAD(numPins);

    // 5. Build Top Velocity Stacks, ITBs & Fuel System
    this.buildIntakeAndVelocityStacksCAD(numPins);

    // 6. Build Front Timing Belt System, Alternator & Water Pump
    this.buildFrontTimingDriveCAD(numPins);

    // 7. Build Thick Mandrel-Bent Swept Tubular Exhaust Headers
    this.buildExhaustHeadersCAD(numPins);

    // 8. Build Multi-Part Flywheel & Diaphragm Clutch Assembly
    this.buildFlywheelAndClutch(numPins);

    // 9. Build 6-Speed Manual Gearbox, Driveshaft, Rear Differential & Wheels/Tyres
    this.buildTransmissionAndDrivetrain(numPins);

    this.setViewMode(this.viewMode);

    if (this.controls) {
      this.controls.target.set(0, 0.45, this.rearZ * 0.45);
      if (config.cylinders >= 12 && config.type === 'inline') {
        this.camera.position.set(8.2, 4.8, 6.2);
      } else if (config.cylinders === 1) {
        this.camera.position.set(5.4, 3.0, 2.8);
      } else {
        this.camera.position.set(6.4, 3.6, 3.8);
      }
    }
  }

  // Build Crankshaft with Counterweights & Lubrication Holes
  buildCrankshaft(numPins) {
    this.crankshaftGroup = new window.THREE.Group();
    this.engineGroup.add(this.crankshaftGroup);

    const config = this.currentConfig;
    const spacing = config.cylinderSpacing;
    const crankRadius = config.stroke;
    const totalLength = numPins * spacing + 0.8;

    const shaftGeo = new window.THREE.CylinderGeometry(0.12, 0.12, totalLength, 28);
    const mainShaft = new window.THREE.Mesh(shaftGeo, this.materials.polishedChrome);
    mainShaft.rotation.x = Math.PI / 2;
    this.crankshaftGroup.add(mainShaft);

    for (let p = 0; p < numPins; p++) {
      const zPos = (p - (numPins - 1) / 2) * spacing;
      const angle = config.crankOffsets[p] || 0;

      const throwGroup = new window.THREE.Group();
      throwGroup.position.z = zPos;
      this.crankshaftGroup.add(throwGroup);

      const pinLength = (config.type === 'v' || config.type === 'w') ? 0.38 : 0.28;
      const pinGeo = new window.THREE.CylinderGeometry(0.10, 0.10, pinLength, 24);
      const pin = new window.THREE.Mesh(pinGeo, this.materials.polishedChrome);
      pin.rotation.x = Math.PI / 2;
      // Position crankpin in crankshaft frame at angle
      pin.position.set(crankRadius * Math.sin(angle), crankRadius * Math.cos(angle), 0);
      throwGroup.add(pin);

      // Knife-edged counterweights
      const cwShape = new window.THREE.Shape();
      cwShape.moveTo(-0.16, 0.04);
      cwShape.lineTo(0.16, 0.04);
      cwShape.lineTo(0.25, -0.46);
      cwShape.bezierCurveTo(0.18, -0.54, -0.18, -0.54, -0.25, -0.46);
      cwShape.closePath();

      const hole = new window.THREE.Path();
      hole.absarc(0, -0.32, 0.07, 0, Math.PI * 2, true);
      cwShape.holes.push(hole);

      const extrudeSettings = { depth: 0.09, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.02, bevelThickness: 0.02 };
      const cwGeo = new window.THREE.ExtrudeGeometry(cwShape, extrudeSettings);

      const cw1 = new window.THREE.Mesh(cwGeo, this.materials.forgedSteel);
      cw1.rotation.z = angle + Math.PI;
      cw1.position.z = -pinLength * 0.5 - 0.09;
      throwGroup.add(cw1);

      const cw2 = cw1.clone();
      cw2.position.z = pinLength * 0.5;
      throwGroup.add(cw2);
    }
  }

  // Build Cylinders, Forged H-Beam Rods & CNC Pistons
  buildCylindersAndKinematics(numPins) {
    const config = this.currentConfig;
    this.cylinders = [];
    this.rodLength = config.stroke * 3.3;

    for (let c = 0; c < config.cylinders; c++) {
      let bankAngle = 0;
      let pinIndex = 0;
      let zOffset = 0;

      if (config.type === 'inline') {
        bankAngle = 0;
        pinIndex = c;
        zOffset = (c - (config.cylinders - 1) / 2) * config.cylinderSpacing;
      } else if (config.type === 'v') {
        const bank = c % 2;
        pinIndex = Math.floor(c / 2);
        bankAngle = config.bankOffsets[bank];
        const pinZ = (pinIndex - (numPins - 1) / 2) * config.cylinderSpacing;
        zOffset = pinZ + (bank === 0 ? -0.09 : 0.09);
      } else if (config.type === 'boxer') {
        const bank = c % 2;
        pinIndex = Math.floor(c / 2);
        bankAngle = config.bankOffsets[bank];
        const pinZ = (pinIndex - (numPins - 1) / 2) * config.cylinderSpacing;
        zOffset = pinZ + (bank === 0 ? -0.09 : 0.09);
      } else if (config.type === 'w') {
        const bank = c % 4;
        pinIndex = Math.floor(c / 4);
        bankAngle = config.bankOffsets[bank];
        const pinZ = (pinIndex - (numPins - 1) / 2) * config.cylinderSpacing;
        zOffset = pinZ + ((bank - 1.5) * 0.08);
      }

      const crankOffset = config.crankOffsets[pinIndex] || 0;
      const cycleOffset = config.firingCycleOffsets[c] || 0;

      const pistonGroup = this.createDetailedPiston(config.bore);
      this.engineGroup.add(pistonGroup);

      const rodGroup = this.createDetailedConnectingRod(this.rodLength);
      this.engineGroup.add(rodGroup);

      const fireGeo = new window.THREE.SphereGeometry(config.bore * 0.88, 16, 16);
      const fireMesh = new window.THREE.Mesh(fireGeo, this.materials.combustionFlame.clone());
      this.engineGroup.add(fireMesh);

      const sparkLight = new window.THREE.PointLight(0xff6600, 0, 2.4);
      this.engineGroup.add(sparkLight);

      const sparkArcGeo = new window.THREE.SphereGeometry(0.045, 8, 8);
      const sparkArc = new window.THREE.Mesh(sparkArcGeo, this.materials.sparkArc.clone());
      this.engineGroup.add(sparkArc);

      this.cylinders.push({
        index: c,
        pinIndex: pinIndex,
        bankAngle: bankAngle,
        z: zOffset,
        crankOffset: crankOffset,
        cycleOffset: cycleOffset,
        pistonGroup: pistonGroup,
        rodGroup: rodGroup,
        fireMesh: fireMesh,
        sparkLight: sparkLight,
        sparkArc: sparkArc
      });
    }
  }

  // Create Forged H-Beam Connecting Rod - Exactly Centered on Crankpin & Wrist Pin
  createDetailedConnectingRod(length) {
    const rodGroup = new window.THREE.Group();

    // Big End Split Bearing Eye (centered at 0, 0, 0 with axis along Z!)
    const bigEndUpperGeo = new window.THREE.CylinderGeometry(0.18, 0.18, 0.14, 24, 1, false, -Math.PI / 2, Math.PI);
    const bigEndUpper = new window.THREE.Mesh(bigEndUpperGeo, this.materials.forgedSteel);
    bigEndUpper.rotation.x = Math.PI / 2;
    rodGroup.add(bigEndUpper);

    const bigEndCapGeo = new window.THREE.CylinderGeometry(0.18, 0.18, 0.14, 24, 1, false, Math.PI / 2, Math.PI);
    const bigEndCap = new window.THREE.Mesh(bigEndCapGeo, this.materials.darkTitanium);
    bigEndCap.rotation.x = Math.PI / 2;
    rodGroup.add(bigEndCap);

    // Two Chrome Hex Head Rod Bolts
    const boltGeo = new window.THREE.CylinderGeometry(0.032, 0.032, 0.05, 6);
    const bolt1 = new window.THREE.Mesh(boltGeo, this.materials.polishedChrome);
    bolt1.position.set(-0.13, -0.06, 0);
    bolt1.rotation.z = Math.PI / 2;
    rodGroup.add(bolt1);

    const bolt2 = bolt1.clone();
    bolt2.position.set(0.13, -0.06, 0);
    rodGroup.add(bolt2);

    // H-Beam Shank (points along +Y axis towards small end)
    const shankLength = length - 0.28;
    const shankGeo = new window.THREE.BoxGeometry(0.11, shankLength, 0.08);
    const shank = new window.THREE.Mesh(shankGeo, this.materials.forgedSteel);
    shank.position.y = length * 0.5;
    rodGroup.add(shank);

    const troughGeo = new window.THREE.BoxGeometry(0.065, shankLength * 0.85, 0.02);
    const troughFront = new window.THREE.Mesh(troughGeo, this.materials.darkTitanium);
    troughFront.position.set(0, length * 0.5, 0.038);
    rodGroup.add(troughFront);

    const troughRear = troughFront.clone();
    troughRear.position.z = -0.038;
    rodGroup.add(troughRear);

    // Small End with Bronze Bushing (centered at 0, length, 0 with axis along Z!)
    const smallEndGeo = new window.THREE.CylinderGeometry(0.11, 0.11, 0.12, 20);
    const smallEnd = new window.THREE.Mesh(smallEndGeo, this.materials.forgedSteel);
    smallEnd.rotation.x = Math.PI / 2;
    smallEnd.position.y = length;
    rodGroup.add(smallEnd);

    const bushingGeo = new window.THREE.CylinderGeometry(0.075, 0.075, 0.125, 20);
    const bushing = new window.THREE.Mesh(bushingGeo, this.materials.bronzeBushing);
    bushing.rotation.x = Math.PI / 2;
    bushing.position.y = length;
    rodGroup.add(bushing);

    return rodGroup;
  }

  // Create CNC-Machined Piston with Valve Reliefs, 3 Rings & Slipper Skirts
  createDetailedPiston(radius) {
    const pistonGroup = new window.THREE.Group();
    const height = radius * 1.35;

    const bodyGeo = new window.THREE.CylinderGeometry(radius, radius, height, 32);
    const bodyMesh = new window.THREE.Mesh(bodyGeo, this.materials.pistonCrown);
    bodyMesh.castShadow = true;
    pistonGroup.add(bodyMesh);

    // Valve reliefs on crown
    const pocketGeo = new window.THREE.CylinderGeometry(radius * 0.35, radius * 0.35, 0.04, 16);
    const pocketIntake = new window.THREE.Mesh(pocketGeo, this.materials.darkTitanium);
    pocketIntake.position.set(-radius * 0.42, height * 0.5 - 0.015, 0);
    pistonGroup.add(pocketIntake);

    const pocketExhaust = new window.THREE.Mesh(pocketGeo, this.materials.darkTitanium);
    pocketExhaust.position.set(radius * 0.42, height * 0.5 - 0.015, 0);
    pistonGroup.add(pocketExhaust);

    // 3 Piston Rings
    const ring1Geo = new window.THREE.TorusGeometry(radius + 0.005, 0.012, 8, 32);
    const ring1 = new window.THREE.Mesh(ring1Geo, this.materials.pistonRings);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = height * 0.35;
    pistonGroup.add(ring1);

    const ring2 = ring1.clone();
    ring2.position.y = height * 0.22;
    pistonGroup.add(ring2);

    const ring3 = ring1.clone();
    ring3.position.y = height * 0.09;
    pistonGroup.add(ring3);

    // Slipper skirts
    const scoopGeo = new window.THREE.BoxGeometry(radius * 0.8, height * 0.55, radius * 0.5);
    const scoop = new window.THREE.Mesh(scoopGeo, this.materials.darkTitanium);
    scoop.position.set(0, -height * 0.24, radius * 0.7);
    pistonGroup.add(scoop);

    const scoopRear = scoop.clone();
    scoopRear.position.z = -radius * 0.7;
    pistonGroup.add(scoopRear);

    // Hollow Steel Wrist Pin (centered at 0, 0, 0 along Z)
    const pinGeo = new window.THREE.CylinderGeometry(0.07, 0.07, radius * 1.85, 20);
    const pin = new window.THREE.Mesh(pinGeo, this.materials.polishedChrome);
    pin.rotation.x = Math.PI / 2;
    pistonGroup.add(pin);

    return pistonGroup;
  }

  // Build Realistic Sculpted CAD Engine Block with full detail
  buildSculptedBlockAndSump(numPins) {
    this.blockGroup = new window.THREE.Group();
    this.engineGroup.add(this.blockGroup);
    this.solidBlockMeshes = [];

    const config = this.currentConfig;
    const blockLength = numPins * config.cylinderSpacing + 0.65;
    const boreRadius = config.bore;
    const linerLength = this.rodLength * 1.15;
    const isV = (config.type === 'v' || config.type === 'w');
    const blockW = boreRadius * 2.8;
    const headH = 0.52;

    // Helper: add casting rib between cylinders
    const addRib = (group, zPos, ribH, ribW, ribD, material) => {
      const ribGeo = new window.THREE.BoxGeometry(ribD, ribH, ribW);
      const rib = new window.THREE.Mesh(ribGeo, material);
      rib.position.set(0, 0, zPos);
      group.add(rib);
    };

    // 1. Honed Cast-Iron Cylinder Liners (visible as chrome bores through block)
    for (const cyl of this.cylinders) {
      const linerGeo = new window.THREE.CylinderGeometry(boreRadius + 0.022, boreRadius + 0.022, linerLength, 32, 1, true);
      const liner = new window.THREE.Mesh(linerGeo, this.materials.forgedSteel);
      const bankDirX = Math.sin(cyl.bankAngle);
      const bankDirY = Math.cos(cyl.bankAngle);
      liner.position.set(bankDirX * 1.05, bankDirY * 1.05, cyl.z);
      liner.rotation.z = -cyl.bankAngle;
      this.blockGroup.add(liner);
    }

    if (isV) {
      const bankAngles = config.bankOffsets || [-config.bankAngle * 0.5, config.bankAngle * 0.5];
      for (const a of bankAngles) {
        const bankGroup = new window.THREE.Group();
        const dist = 1.15;
        bankGroup.position.set(Math.sin(a) * dist, Math.cos(a) * dist, 0);
        bankGroup.rotation.z = -a;

        // === MAIN CYLINDER BLOCK BODY ===
        // Use a tall rounded shape profile instead of flat box
        const blockShape = new window.THREE.Shape();
        const hw = blockW * 0.5;
        const bh = linerLength * 0.96;
        blockShape.moveTo(-hw, -bh * 0.5);
        blockShape.lineTo(-hw * 1.08, -bh * 0.18);
        blockShape.quadraticCurveTo(-hw * 1.18, bh * 0.4, -hw * 0.95, bh * 0.5);
        blockShape.lineTo(hw * 0.95, bh * 0.5);
        blockShape.quadraticCurveTo(hw * 1.18, bh * 0.4, hw * 1.08, -bh * 0.18);
        blockShape.lineTo(hw, -bh * 0.5);
        blockShape.closePath();

        const blockExtrudeSettings = { depth: blockLength, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 };
        const blockGeo = new window.THREE.ExtrudeGeometry(blockShape, blockExtrudeSettings);
        const blockMesh = new window.THREE.Mesh(blockGeo, this.materials.blockCutaway);
        blockMesh.position.z = -blockLength * 0.5;
        bankGroup.add(blockMesh);
        this.solidBlockMeshes.push(blockMesh);

        // === CYLINDER HEAD (DOHC) ===
        const headShape = new window.THREE.Shape();
        headShape.moveTo(-hw * 1.06, 0);
        headShape.quadraticCurveTo(-hw * 1.22, headH * 0.5, -hw * 0.92, headH);
        headShape.lineTo(hw * 0.92, headH);
        headShape.quadraticCurveTo(hw * 1.22, headH * 0.5, hw * 1.06, 0);
        headShape.closePath();

        const headGeo = new window.THREE.ExtrudeGeometry(headShape, {
          depth: blockLength, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2
        });
        const headMesh = new window.THREE.Mesh(headGeo, this.materials.blockCutaway);
        headMesh.position.set(0, bh * 0.5, -blockLength * 0.5);
        bankGroup.add(headMesh);
        this.solidBlockMeshes.push(headMesh);

        // Valve cover on head top
        const vcGeo = new window.THREE.BoxGeometry(blockW * 0.95, 0.14, blockLength * 0.97);
        const vcMesh = new window.THREE.Mesh(vcGeo, this.materials.blockCutaway);
        vcMesh.position.y = bh * 0.5 + headH + 0.07;
        bankGroup.add(vcMesh);
        this.solidBlockMeshes.push(vcMesh);

        // Casting ribs between cylinders on block side
        for (let p = 0; p <= numPins; p++) {
          const rz = (p - numPins * 0.5) * config.cylinderSpacing;
          addRib(bankGroup, rz, bh * 0.82, 0.06, blockW * 1.1, this.materials.blockCutaway);
        }

        // Freeze plugs / core plugs
        const sign = a > 0 ? 1 : -1;
        for (let p = 0; p < numPins; p++) {
          const zPos = (p - (numPins - 1) / 2) * config.cylinderSpacing;
          const plugGeo = new window.THREE.CylinderGeometry(0.12, 0.12, 0.04, 16);
          const plug = new window.THREE.Mesh(plugGeo, this.materials.darkTitanium);
          plug.rotation.z = Math.PI / 2;
          plug.position.set(sign * hw * 1.05, -bh * 0.15, zPos);
          bankGroup.add(plug);

          // Drain/threaded bung
          const bungGeo = new window.THREE.CylinderGeometry(0.055, 0.055, 0.05, 8);
          const bung = new window.THREE.Mesh(bungGeo, this.materials.darkTitanium);
          bung.rotation.z = Math.PI / 2;
          bung.position.set(sign * hw * 1.08, -bh * 0.38, zPos);
          bankGroup.add(bung);
        }

        this.blockGroup.add(bankGroup);
      }

      // Main Crankcase / Bedplate (V-style with deep valley)
      const crankCaseGeo = new window.THREE.CylinderGeometry(1.05, 1.15, blockLength, 16, 1, false, 0, Math.PI * 2);
      const crankCase = new window.THREE.Mesh(crankCaseGeo, this.materials.blockCutaway);
      crankCase.rotation.x = Math.PI / 2;
      crankCase.position.y = -0.35;
      this.blockGroup.add(crankCase);
      this.solidBlockMeshes.push(crankCase);

      // Main bearing caps
      for (let i = 0; i <= numPins; i++) {
        const capGeo = new window.THREE.BoxGeometry(1.6, 0.22, 0.12);
        const cap = new window.THREE.Mesh(capGeo, this.materials.darkTitanium);
        cap.position.set(0, -0.5, (i - numPins * 0.5) * config.cylinderSpacing);
        this.blockGroup.add(cap);
      }

    } else {
      // === INLINE ENGINE BLOCK ===
      // Realistic tall inline engine block profile
      const blockShape = new window.THREE.Shape();
      const hw = blockW * 0.5;
      const bh = linerLength * 1.04;

      // Left side - slightly wider at bottom (draft angle like real casting)
      blockShape.moveTo(-hw * 1.04, -bh * 0.5);
      blockShape.lineTo(-hw * 1.12, -bh * 0.15);
      blockShape.quadraticCurveTo(-hw * 1.08, bh * 0.42, -hw * 0.95, bh * 0.5);
      blockShape.lineTo(hw * 0.95, bh * 0.5);
      blockShape.quadraticCurveTo(hw * 1.08, bh * 0.42, hw * 1.12, -bh * 0.15);
      blockShape.lineTo(hw * 1.04, -bh * 0.5);
      blockShape.closePath();

      const blockExtrudeSettings = {
        depth: blockLength,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 3
      };
      const blockGeo = new window.THREE.ExtrudeGeometry(blockShape, blockExtrudeSettings);
      const blockMesh = new window.THREE.Mesh(blockGeo, this.materials.blockCutaway);
      blockMesh.rotation.y = Math.PI / 2;
      blockMesh.position.set(0, linerLength * 0.5 - bh * 0.5, blockLength * 0.5);
      blockMesh.rotation.y = Math.PI;
      blockMesh.position.z = blockLength * 0.5;
      this.blockGroup.add(blockMesh);
      this.solidBlockMeshes.push(blockMesh);

      // Bolt-on cylinder head (DOHC)
      const headShape = new window.THREE.Shape();
      headShape.moveTo(-hw * 1.10, 0);
      headShape.quadraticCurveTo(-hw * 1.25, headH * 0.5, -hw * 0.94, headH);
      headShape.lineTo(hw * 0.94, headH);
      headShape.quadraticCurveTo(hw * 1.25, headH * 0.5, hw * 1.10, 0);
      headShape.closePath();

      const headGeo = new window.THREE.ExtrudeGeometry(headShape, {
        depth: blockLength - 0.04,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2
      });
      const headMesh = new window.THREE.Mesh(headGeo, this.materials.blockCutaway);
      headMesh.rotation.y = Math.PI;
      headMesh.position.set(0, bh * 0.5 + linerLength * 0.5 - bh * 0.5, (blockLength - 0.04) * 0.5);
      // Simpler head position for inline
      const headGroup = new window.THREE.Group();
      headGroup.position.set(0, linerLength * 0.42 + 0.28, 0);

      const simpleHeadGeo = new window.THREE.BoxGeometry(blockW * 1.05, headH, blockLength - 0.04);
      const simpleHead = new window.THREE.Mesh(simpleHeadGeo, this.materials.blockCutaway);
      headGroup.add(simpleHead);
      this.blockGroup.add(headGroup);
      this.solidBlockMeshes.push(simpleHead);

      // Valve cover (DOHC cam cover on top of head)
      const vcGeo = new window.THREE.BoxGeometry(blockW * 0.96, 0.16, blockLength * 0.97);
      const vcMesh = new window.THREE.Mesh(vcGeo, this.materials.blockCutaway);
      vcMesh.position.y = linerLength * 0.42 + 0.28 + headH + 0.08;
      this.blockGroup.add(vcMesh);
      this.solidBlockMeshes.push(vcMesh);

      // Casting ribs (cooling fins between cylinders on block sides)
      for (let p = 0; p <= numPins; p++) {
        const ribZPos = (p - numPins * 0.5) * config.cylinderSpacing;
        // Left-side rib
        const leftRibGeo = new window.THREE.BoxGeometry(0.06, linerLength * 0.88, 0.09);
        const leftRib = new window.THREE.Mesh(leftRibGeo, this.materials.blockCutaway);
        leftRib.position.set(-blockW * 0.56, linerLength * 0.5 - linerLength * 0.46, ribZPos);
        this.blockGroup.add(leftRib);
        this.solidBlockMeshes.push(leftRib);

        // Right-side rib
        const rightRib = leftRib.clone();
        rightRib.position.x = blockW * 0.56;
        this.blockGroup.add(rightRib);
        this.solidBlockMeshes.push(rightRib);
      }

      // Freeze plugs (expansion plugs)
      const freezePlugSide = blockW * 0.56;
      for (let p = 0; p < numPins; p++) {
        const zFP = (p - (numPins - 1) * 0.5) * config.cylinderSpacing;
        const pGeo = new window.THREE.CylinderGeometry(0.10, 0.10, 0.038, 16);
        // Left side
        const pL = new window.THREE.Mesh(pGeo, this.materials.darkTitanium);
        pL.rotation.z = Math.PI / 2;
        pL.position.set(-freezePlugSide - 0.028, linerLength * 0.1, zFP);
        this.blockGroup.add(pL);
        // Right side
        const pR = pL.clone();
        pR.position.x = freezePlugSide + 0.028;
        this.blockGroup.add(pR);
      }

      // Main bearing caps (bolted to underside of block)
      for (let i = 0; i <= numPins; i++) {
        const capGeo = new window.THREE.BoxGeometry(blockW * 0.92, 0.20, 0.10);
        const cap = new window.THREE.Mesh(capGeo, this.materials.darkTitanium);
        cap.position.set(0, -0.12, (i - numPins * 0.5) * config.cylinderSpacing);
        this.blockGroup.add(cap);

        const capBoltGeo = new window.THREE.CylinderGeometry(0.025, 0.025, 0.20, 8);
        for (const bx of [-blockW * 0.38, blockW * 0.38]) {
          const cb = new window.THREE.Mesh(capBoltGeo, this.materials.polishedChrome);
          cb.position.set(bx, -0.04, (i - numPins * 0.5) * config.cylinderSpacing);
          this.blockGroup.add(cb);
        }
      }

      // Block base plate
      const basePlateGeo = new window.THREE.BoxGeometry(blockW * 1.1, 0.09, blockLength + 0.06);
      const basePlate = new window.THREE.Mesh(basePlateGeo, this.materials.blockCutaway);
      basePlate.position.y = -0.25;
      this.blockGroup.add(basePlate);
      this.solidBlockMeshes.push(basePlate);
    }

    // 3. Translucent Amber / Golden Oil Sump Pan
    const sumpWidth = isV ? 2.1 : blockW * 1.08;
    const sumpDepth = 0.50;

    // Create sculpted sump shape - deeper in center with ribs
    const sumpShape = new window.THREE.Shape();
    const sw = sumpWidth * 0.5;
    sumpShape.moveTo(-sw, 0);
    sumpShape.lineTo(-sw * 0.85, -sumpDepth);
    sumpShape.quadraticCurveTo(-sw * 0.6, -sumpDepth * 1.12, 0, -sumpDepth * 1.08);
    sumpShape.quadraticCurveTo(sw * 0.6, -sumpDepth * 1.12, sw * 0.85, -sumpDepth);
    sumpShape.lineTo(sw, 0);
    sumpShape.closePath();

    const sumpExtrudeSettings = { depth: blockLength * 0.94, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 };
    const sumpGeo2 = new window.THREE.ExtrudeGeometry(sumpShape, sumpExtrudeSettings);
    const sump = new window.THREE.Mesh(sumpGeo2, this.materials.amberSump);
    sump.rotation.y = Math.PI;
    sump.position.set(0, -0.28, blockLength * 0.47);
    this.blockGroup.add(sump);

    // Sump drain plug (M18)
    const drainGeo = new window.THREE.CylinderGeometry(0.04, 0.04, 0.06, 8);
    const drain = new window.THREE.Mesh(drainGeo, this.materials.darkTitanium);
    drain.rotation.z = Math.PI / 2;
    drain.position.set(sumpWidth * 0.35, -0.72, 0);
    this.blockGroup.add(drain);

    // Front timing cover / mounting plate
    const coverLength = numPins * config.cylinderSpacing;
    const tcGeo = new window.THREE.BoxGeometry(blockW * 1.22, linerLength * 0.72, 0.09);
    const tc = new window.THREE.Mesh(tcGeo, this.materials.blockCutaway);
    tc.position.set(0, linerLength * 0.52 - 0.15, coverLength * 0.5 + 0.36);
    this.blockGroup.add(tc);
    this.solidBlockMeshes.push(tc);
  }

  // Build Valvetrain & DOHC Camshafts & Prominently Visible M14 Spark Plugs
  buildValvetrainCAD(numPins) {
    this.valvetrainGroup = new window.THREE.Group();
    this.engineGroup.add(this.valvetrainGroup);

    const config = this.currentConfig;
    const camLength = numPins * config.cylinderSpacing + 0.4;
    this.camshafts = [];
    this.valves = [];

    const stemGeo = new window.THREE.CylinderGeometry(0.018, 0.018, 0.38, 8);
    const headGeo = new window.THREE.ConeGeometry(0.12, 0.06, 16);
    const springGeo = new window.THREE.CylinderGeometry(0.052, 0.052, 0.22, 12, 6, true);

    for (const cyl of this.cylinders) {
      const bankA = cyl.bankAngle;
      const bankDirX = Math.sin(bankA);
      const bankDirY = Math.cos(bankA);
      const perpX = Math.cos(bankA);
      const perpY = -Math.sin(bankA);

      const headDistance = this.rodLength + config.stroke + 0.35;
      const headX = bankDirX * headDistance;
      const headY = bankDirY * headDistance;

      cyl.fireMesh.position.set(headX - bankDirX * 0.22, headY - bankDirY * 0.22, cyl.z);
      cyl.sparkLight.position.copy(cyl.fireMesh.position);
      cyl.sparkArc.position.copy(cyl.fireMesh.position);

      // Intake & Exhaust Valves
      for (let v = -1; v <= 1; v += 2) {
        const valveGroup = new window.THREE.Group();
        const stem = new window.THREE.Mesh(stemGeo, this.materials.polishedChrome);
        const head = new window.THREE.Mesh(headGeo, this.materials.polishedChrome);
        head.position.y = -0.19;
        const spring = new window.THREE.Mesh(springGeo, this.materials.valveSpring);
        spring.position.y = 0.02;
        valveGroup.add(stem, head, spring);

        const vx = headX - perpX * 0.22;
        const vy = headY - perpY * 0.22;
        valveGroup.position.set(vx, vy, cyl.z + v * 0.11);
        valveGroup.rotation.z = -bankA - 0.14;
        this.valvetrainGroup.add(valveGroup);

        this.valves.push({
          group: valveGroup,
          basePos: valveGroup.position.clone(),
          direction: new window.THREE.Vector3(bankDirX, bankDirY, 0),
          cylIndex: cyl.index,
          isExhaust: false
        });
      }

      for (let v = -1; v <= 1; v += 2) {
        const valveGroup = new window.THREE.Group();
        const stem = new window.THREE.Mesh(stemGeo, this.materials.polishedChrome);
        const head = new window.THREE.Mesh(headGeo, this.materials.polishedChrome);
        head.position.y = -0.19;
        const spring = new window.THREE.Mesh(springGeo, this.materials.valveSpring);
        spring.position.y = 0.02;
        valveGroup.add(stem, head, spring);

        const vx = headX + perpX * 0.22;
        const vy = headY + perpY * 0.22;
        valveGroup.position.set(vx, vy, cyl.z + v * 0.11);
        valveGroup.rotation.z = -bankA + 0.14;
        this.valvetrainGroup.add(valveGroup);

        this.valves.push({
          group: valveGroup,
          basePos: valveGroup.position.clone(),
          direction: new window.THREE.Vector3(bankDirX, bankDirY, 0),
          cylIndex: cyl.index,
          isExhaust: true
        });
      }

      // 4. PROMINENTLY VISIBLE M14 SPARK PLUG on exterior cylinder head flank!
      const signX = (cyl.bankAngle > 0) ? 1 : (cyl.bankAngle < 0 ? -1 : 1);
      const sparkPlug = this.createDetailedSparkPlug();
      const spX = headX + (signX * 0.38);
      const spY = headY + 0.05;
      sparkPlug.position.set(spX, spY, cyl.z);
      sparkPlug.rotation.z = -bankA + (signX * 0.45);
      this.valvetrainGroup.add(sparkPlug);
      cyl.sparkPlugPos = new window.THREE.Vector3(spX, spY + 0.15, cyl.z);
    }

    // Camshaft Shafts
    const camGeo = new window.THREE.CylinderGeometry(0.045, 0.045, camLength, 16);
    if (config.type === 'inline') {
      const intakeCam = new window.THREE.Mesh(camGeo, this.materials.polishedChrome);
      intakeCam.rotation.x = Math.PI / 2;
      intakeCam.position.set(-0.28, 2.22, 0);
      this.valvetrainGroup.add(intakeCam);
      this.camshafts.push(intakeCam);

      const exhaustCam = new window.THREE.Mesh(camGeo, this.materials.polishedChrome);
      exhaustCam.rotation.x = Math.PI / 2;
      exhaustCam.position.set(0.28, 2.22, 0);
      this.valvetrainGroup.add(exhaustCam);
      this.camshafts.push(exhaustCam);

    } else if (config.type === 'v' || config.type === 'w') {
      const angles = [-config.bankAngle * 0.5, config.bankAngle * 0.5];
      for (const a of angles) {
        for (const side of [-0.22, 0.22]) {
          const cam = new window.THREE.Mesh(camGeo, this.materials.polishedChrome);
          cam.rotation.x = Math.PI / 2;
          const hx = Math.sin(a) * 2.15 + Math.cos(a) * side;
          const hy = Math.cos(a) * 2.15 - Math.sin(a) * side;
          cam.position.set(hx, hy, 0);
          this.valvetrainGroup.add(cam);
          this.camshafts.push(cam);
        }
      }
    }
  }

  // Create Detailed M14 Spark Plug
  createDetailedSparkPlug() {
    const plugGroup = new window.THREE.Group();

    // Hex body nut (16mm socket)
    const hexGeo = new window.THREE.CylinderGeometry(0.065, 0.065, 0.09, 6);
    const hex = new window.THREE.Mesh(hexGeo, this.materials.darkTitanium);
    plugGroup.add(hex);

    // Threaded shell base
    const threadGeo = new window.THREE.CylinderGeometry(0.048, 0.048, 0.12, 16);
    const thread = new window.THREE.Mesh(threadGeo, this.materials.forgedSteel);
    thread.position.y = -0.10;
    plugGroup.add(thread);

    // Ribbed white ceramic insulator
    const ceramicGeo = new window.THREE.CylinderGeometry(0.052, 0.055, 0.20, 16);
    const ceramic = new window.THREE.Mesh(ceramicGeo, this.materials.sparkPlugCeramic);
    ceramic.position.y = 0.14;
    plugGroup.add(ceramic);

    for (let r = 0.07; r <= 0.18; r += 0.038) {
      const ribGeo = new window.THREE.TorusGeometry(0.056, 0.009, 8, 16);
      const rib = new window.THREE.Mesh(ribGeo, this.materials.sparkPlugCeramic);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = r;
      plugGroup.add(rib);
    }

    // Brass terminal top
    const termGeo = new window.THREE.CylinderGeometry(0.024, 0.024, 0.05, 12);
    const term = new window.THREE.Mesh(termGeo, this.materials.bronzeBushing);
    term.position.y = 0.26;
    plugGroup.add(term);

    return plugGroup;
  }

  // Create Anodized Red 5-Spoke Racing Pulley
  createAnodized5SpokePulley(radius, width) {
    const pulleyGroup = new window.THREE.Group();

    const hubGeo = new window.THREE.CylinderGeometry(radius * 0.28, radius * 0.28, width * 1.1, 20);
    const hub = new window.THREE.Mesh(hubGeo, this.materials.polishedChrome);
    hub.rotation.x = Math.PI / 2;
    pulleyGroup.add(hub);

    const boltGeo = new window.THREE.CylinderGeometry(radius * 0.12, radius * 0.12, width * 1.3, 6);
    const bolt = new window.THREE.Mesh(boltGeo, this.materials.darkTitanium);
    bolt.rotation.x = Math.PI / 2;
    pulleyGroup.add(bolt);

    const spokeShape = new window.THREE.Shape();
    spokeShape.absarc(0, 0, radius * 0.88, 0, Math.PI * 2, false);

    for (let i = 0; i < 5; i++) {
      const holeAngle = (i * Math.PI * 2) / 5;
      const holeDist = radius * 0.56;
      const hx = Math.cos(holeAngle) * holeDist;
      const hy = Math.sin(holeAngle) * holeDist;

      const hole = new window.THREE.Path();
      hole.absarc(hx, hy, radius * 0.18, 0, Math.PI * 2, true);
      spokeShape.holes.push(hole);
    }

    const extrudeSettings = { depth: width * 0.8, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.015, bevelThickness: 0.015 };
    const spokeGeo = new window.THREE.ExtrudeGeometry(spokeShape, extrudeSettings);
    const spokeMesh = new window.THREE.Mesh(spokeGeo, this.materials.anodizedRed);
    spokeMesh.position.z = -width * 0.4;
    pulleyGroup.add(spokeMesh);

    const rimGeo = new window.THREE.TorusGeometry(radius, width * 0.35, 10, 36);
    const rim = new window.THREE.Mesh(rimGeo, this.materials.forgedSteel);
    pulleyGroup.add(rim);

    return pulleyGroup;
  }

  // Build Front Timing Drive with Realistic Wide Flat Toothed Belt Perfectly Aligned!
  buildFrontTimingDriveCAD(numPins) {
    this.timingDriveGroup = new window.THREE.Group();
    this.engineGroup.add(this.timingDriveGroup);
    this.timingPulleys = [];

    const config = this.currentConfig;
    const frontZ = (numPins * config.cylinderSpacing) * 0.5 + 0.52;
    const beltWidth = 0.14; // Wide racing belt

    // 1. Lower Crankshaft Pulley (Large Red 5-Spoke Sprocket)
    const crankPulley = this.createAnodized5SpokePulley(0.44, beltWidth);
    crankPulley.position.set(0, 0, frontZ);
    this.timingDriveGroup.add(crankPulley);
    this.timingPulleys.push({ mesh: crankPulley, ratio: 1.0 });

    // 2. Water Pump Housing & Pulley
    const wpGeo = new window.THREE.CylinderGeometry(0.24, 0.28, 0.28, 20);
    const wpMesh = new window.THREE.Mesh(wpGeo, this.materials.forgedSteel);
    wpMesh.rotation.x = Math.PI / 2;
    wpMesh.position.set(0.38, 0.42, frontZ - 0.14);
    this.timingDriveGroup.add(wpMesh);

    const pipeCurve = new window.THREE.CubicBezierCurve3(
      new window.THREE.Vector3(0.22, 0.42, frontZ - 0.05),
      new window.THREE.Vector3(-0.15, 0.38, frontZ - 0.05),
      new window.THREE.Vector3(-0.35, 0.25, frontZ - 0.05),
      new window.THREE.Vector3(-0.45, 0.15, frontZ - 0.20)
    );
    const pipeGeo = new window.THREE.TubeGeometry(pipeCurve, 12, 0.05, 10, false);
    const pipeMesh = new window.THREE.Mesh(pipeGeo, this.materials.forgedSteel);
    this.timingDriveGroup.add(pipeMesh);

    const wpPulley = this.createAnodized5SpokePulley(0.24, beltWidth);
    wpPulley.position.set(0.38, 0.42, frontZ);
    this.timingDriveGroup.add(wpPulley);
    this.timingPulleys.push({ mesh: wpPulley, ratio: 1.2 });

    // 3. Black Alternator with Vented Casing & Cooling Fan
    const altGroup = new window.THREE.Group();
    const altBodyGeo = new window.THREE.CylinderGeometry(0.26, 0.26, 0.38, 24);
    const altBody = new window.THREE.Mesh(altBodyGeo, this.materials.timingBelt);
    altBody.rotation.x = Math.PI / 2;
    altGroup.add(altBody);

    for (let f = 0; f < 10; f++) {
      const fAngle = (f * Math.PI * 2) / 10;
      const bladeGeo = new window.THREE.BoxGeometry(0.18, 0.035, 0.015);
      const blade = new window.THREE.Mesh(bladeGeo, this.materials.polishedChrome);
      blade.position.set(Math.cos(fAngle) * 0.16, Math.sin(fAngle) * 0.16, 0.20);
      blade.rotation.z = fAngle + 0.35;
      altGroup.add(blade);
    }

    const altPulley = this.createAnodized5SpokePulley(0.20, beltWidth);
    altPulley.position.set(0, 0, 0.22);
    altGroup.add(altPulley);

    const altX = (config.type === 'v' || config.type === 'w') ? 0.32 : 0.65;
    const altY = (config.type === 'v' || config.type === 'w') ? 1.05 : 0.95;
    altGroup.position.set(altX, altY, frontZ - 0.22);
    this.timingDriveGroup.add(altGroup);
    this.timingPulleys.push({ mesh: altPulley, ratio: 1.8 });

    // 4. Camshaft Timing Sprockets (Red 5-Spoke Pulleys)
    if (config.type === 'inline') {
      const p1 = this.createAnodized5SpokePulley(0.32, beltWidth);
      p1.position.set(-0.28, 2.22, frontZ);
      this.timingDriveGroup.add(p1);
      this.timingPulleys.push({ mesh: p1, ratio: 0.5 });

      const p2 = this.createAnodized5SpokePulley(0.32, beltWidth);
      p2.position.set(0.28, 2.22, frontZ);
      this.timingDriveGroup.add(p2);
      this.timingPulleys.push({ mesh: p2, ratio: 0.5 });

    } else if (config.type === 'v' || config.type === 'w') {
      const angles = [-config.bankAngle * 0.5, config.bankAngle * 0.5];
      for (const a of angles) {
        for (const side of [-0.24, 0.24]) {
          const px = Math.sin(a) * 2.15 + Math.cos(a) * side;
          const py = Math.cos(a) * 2.15 - Math.sin(a) * side;
          const p = this.createAnodized5SpokePulley(0.29, beltWidth);
          p.position.set(px, py, frontZ);
          this.timingDriveGroup.add(p);
          this.timingPulleys.push({ mesh: p, ratio: 0.5 });
        }
      }
    }

    // 5. Realistic Flat, Wide, Toothed Rubber Timing Belt
    // Precisely routes between all actual pulley positions with correct tangent offsets
    let beltHull = [];
    const crankR = 0.44, camR = 0.32, altPulleyR = 0.20, wpPulleyR = 0.24;
    const altPX = (config.type === 'v' || config.type === 'w') ? 0.32 : 0.65;
    const altPY = (config.type === 'v' || config.type === 'w') ? 1.05 : 0.95;

    if (config.type === 'v' || config.type === 'w') {
      const bankA = config.bankAngle || (Math.PI * 0.5);
      // Cam pulleys positions in V engine
      const leftCam1x = Math.sin(-bankA * 0.5) * 2.15 + Math.cos(-bankA * 0.5) * (-0.24);
      const leftCam1y = Math.cos(-bankA * 0.5) * 2.15 - Math.sin(-bankA * 0.5) * (-0.24);
      const leftCam2x = Math.sin(-bankA * 0.5) * 2.15 + Math.cos(-bankA * 0.5) * (0.24);
      const leftCam2y = Math.cos(-bankA * 0.5) * 2.15 - Math.sin(-bankA * 0.5) * (0.24);
      const rightCam1x = Math.sin(bankA * 0.5) * 2.15 + Math.cos(bankA * 0.5) * (-0.24);
      const rightCam1y = Math.cos(bankA * 0.5) * 2.15 - Math.sin(bankA * 0.5) * (-0.24);
      const rightCam2x = Math.sin(bankA * 0.5) * 2.15 + Math.cos(bankA * 0.5) * (0.24);
      const rightCam2y = Math.cos(bankA * 0.5) * 2.15 - Math.sin(bankA * 0.5) * (0.24);

      beltHull = [
        new window.THREE.Vector2(-crankR * 0.7, -crankR * 0.72),
        new window.THREE.Vector2(-altPX - altPulleyR * 0.5, altPY * 0.5),
        new window.THREE.Vector2(leftCam1x - 0.08, leftCam1y - camR),
        new window.THREE.Vector2(leftCam1x, leftCam1y + camR * 0.95),
        new window.THREE.Vector2(leftCam2x, leftCam2y + camR * 0.95),
        new window.THREE.Vector2(leftCam2x + 0.08, leftCam2y - camR),
        new window.THREE.Vector2(rightCam1x - 0.08, rightCam1y - camR),
        new window.THREE.Vector2(rightCam1x, rightCam1y + camR * 0.95),
        new window.THREE.Vector2(rightCam2x, rightCam2y + camR * 0.95),
        new window.THREE.Vector2(rightCam2x + 0.08, rightCam2y - camR),
        new window.THREE.Vector2(altPX + altPulleyR * 0.5, altPY * 0.5),
        new window.THREE.Vector2(crankR * 0.7, -crankR * 0.72),
      ];
    } else {
      // Inline engine belt: crank → WP(0.38,0.42) → alt(0.65,0.95) → R cam(-0.28,2.22) → L cam(0.28,2.22) → crank
      beltHull = [
        // Crank pulley (0,0) R=0.44 - leave from right side going up
        new window.THREE.Vector2(crankR * 0.88, -crankR * 0.48),
        // Water pump (0.38, 0.42) R=0.24 - wrap right side
        new window.THREE.Vector2(0.38 + wpPulleyR * 0.95, 0.42 - wpPulleyR * 0.3),
        new window.THREE.Vector2(0.38 + wpPulleyR * 0.95, 0.42 + wpPulleyR * 0.3),
        // Alternator (0.65, 0.95) R=0.20 - wrap right side
        new window.THREE.Vector2(altPX + altPulleyR * 0.9, altPY - altPulleyR * 0.4),
        new window.THREE.Vector2(altPX + altPulleyR * 0.9, altPY + altPulleyR * 0.4),
        new window.THREE.Vector2(altPX + altPulleyR * 0.4, altPY + altPulleyR),
        // Right cam sprocket (0.28, 2.22) R=0.32 - wrap right
        new window.THREE.Vector2(0.28 + camR * 0.88, 2.22 - camR * 0.48),
        new window.THREE.Vector2(0.28 + camR, 2.22),
        new window.THREE.Vector2(0.28 + camR * 0.65, 2.22 + camR * 0.76),
        // Cross to left cam sprocket (-0.28, 2.22) R=0.32 - wrap left
        new window.THREE.Vector2(-0.28 - camR * 0.65, 2.22 + camR * 0.76),
        new window.THREE.Vector2(-0.28 - camR, 2.22),
        new window.THREE.Vector2(-0.28 - camR * 0.88, 2.22 - camR * 0.48),
        // Return straight down the left side to crank
        new window.THREE.Vector2(-crankR * 0.55, crankR * 0.85),
        new window.THREE.Vector2(-crankR * 0.88, -crankR * 0.48),
      ];
    }

    const beltCurve = new window.THREE.CatmullRomCurve3(
      beltHull.map(p => new window.THREE.Vector3(p.x, p.y, frontZ)),
      true
    );

    // Build flat extruded ribbon belt (width along Z = 0.12, thickness = 0.025)
    // Custom cross-section shape: rectangle
    const beltCrossShape = new window.THREE.Shape();
    beltCrossShape.moveTo(-0.015, -0.06);
    beltCrossShape.lineTo(0.015, -0.06);
    beltCrossShape.lineTo(0.015, 0.06);
    beltCrossShape.lineTo(-0.015, 0.06);
    beltCrossShape.closePath();

    const beltGeo = new window.THREE.ExtrudeGeometry(beltCrossShape, {
      extrudePath: beltCurve,
      steps: 80,
      bevelEnabled: false
    });

    this.timingBeltMesh = new window.THREE.Mesh(beltGeo, this.materials.timingBelt);
    this.timingDriveGroup.add(this.timingBeltMesh);
  }

  // Build Top ITBs, Flared Velocity Stacks & Arched Yellow Lines
  buildIntakeAndVelocityStacksCAD(numPins) {
    const config = this.currentConfig;
    const intakeGroup = new window.THREE.Group();
    this.engineGroup.add(intakeGroup);

    const isV = (config.type === 'v' || config.type === 'w');
    const railLength = numPins * config.cylinderSpacing + 0.4;
    const railGeo = new window.THREE.CylinderGeometry(0.035, 0.035, railLength, 16);

    const railPositions = isV ? [
      new window.THREE.Vector3(-0.48, 2.15, 0),
      new window.THREE.Vector3(0.48, 2.15, 0)
    ] : [
      new window.THREE.Vector3(-0.55, 2.25, 0)
    ];

    for (const rPos of railPositions) {
      const rail = new window.THREE.Mesh(railGeo, this.materials.polishedChrome);
      rail.rotation.x = Math.PI / 2;
      rail.position.copy(rPos);
      intakeGroup.add(rail);

      const anGeo = new window.THREE.CylinderGeometry(0.055, 0.055, 0.08, 6);
      const anFront = new window.THREE.Mesh(anGeo, this.materials.blueAnodized);
      anFront.rotation.x = Math.PI / 2;
      anFront.position.set(rPos.x, rPos.y, railLength * 0.5);
      intakeGroup.add(anFront);

      const anRear = anFront.clone();
      anRear.position.z = -railLength * 0.5;
      intakeGroup.add(anRear);

      // Miniature Round Fuel Pressure Gauge
      const gaugeGeo = new window.THREE.CylinderGeometry(0.09, 0.09, 0.04, 20);
      const gaugeMesh = new window.THREE.Mesh(gaugeGeo, this.materials.darkTitanium);
      gaugeMesh.rotation.x = Math.PI / 2;
      gaugeMesh.position.set(rPos.x, rPos.y + 0.12, railLength * 0.5 + 0.06);
      intakeGroup.add(gaugeMesh);

      const dialGeo = new window.THREE.CircleGeometry(0.08, 20);
      const dialMesh = new window.THREE.Mesh(dialGeo, this.materials.velocityStack);
      dialMesh.position.set(rPos.x, rPos.y + 0.12, railLength * 0.5 + 0.082);
      intakeGroup.add(dialMesh);
    }

    for (const cyl of this.cylinders) {
      let runnerCurve = null;

      if (isV) {
        const isRightBank = (cyl.bankAngle > 0);
        const sign = isRightBank ? 1 : -1;
        const runnerStartX = sign * 0.85;
        const runnerStartY = 1.95;

        runnerCurve = new window.THREE.CubicBezierCurve3(
          new window.THREE.Vector3(runnerStartX, runnerStartY, cyl.z),
          new window.THREE.Vector3(sign * 0.65, 2.25, cyl.z),
          new window.THREE.Vector3(sign * 0.38, 2.45, cyl.z),
          new window.THREE.Vector3(sign * 0.28, 2.65, cyl.z)
        );
      } else {
        runnerCurve = new window.THREE.CubicBezierCurve3(
          new window.THREE.Vector3(-0.55, 2.15, cyl.z),
          new window.THREE.Vector3(-0.45, 2.35, cyl.z),
          new window.THREE.Vector3(-0.25, 2.55, cyl.z),
          new window.THREE.Vector3(-0.15, 2.75, cyl.z)
        );
      }

      // Curved White Intake Runner
      const runnerGeo = new window.THREE.TubeGeometry(runnerCurve, 16, 0.085, 12, false);
      const runnerMesh = new window.THREE.Mesh(runnerGeo, this.materials.intakeRunner);
      intakeGroup.add(runnerMesh);

      const topPoint = runnerCurve.getPoint(1.0);

      // Machined Gold Throttle Body
      const tbGeo = new window.THREE.BoxGeometry(0.20, 0.14, 0.18);
      const tbMesh = new window.THREE.Mesh(tbGeo, this.materials.throttleBrass);
      tbMesh.position.set(topPoint.x, topPoint.y + 0.07, topPoint.z);
      intakeGroup.add(tbMesh);

      // Flared Silver Velocity Stack Trumpet
      const trumpetGeo = new window.THREE.CylinderGeometry(0.12, 0.08, 0.20, 20, 1, true);
      const trumpet = new window.THREE.Mesh(trumpetGeo, this.materials.velocityStack);
      trumpet.position.set(topPoint.x, topPoint.y + 0.22, topPoint.z);
      intakeGroup.add(trumpet);

      const lipGeo = new window.THREE.TorusGeometry(0.12, 0.016, 8, 24);
      const lip = new window.THREE.Mesh(lipGeo, this.materials.velocityStack);
      lip.rotation.x = Math.PI / 2;
      lip.position.set(topPoint.x, topPoint.y + 0.32, topPoint.z);
      intakeGroup.add(lip);

      // Arched Yellow Ignition Wire plugged directly into the spark plug!
      const railRefPos = isV ? (cyl.bankAngle > 0 ? railPositions[1] : railPositions[0]) : railPositions[0];
      const plugTarget = cyl.sparkPlugPos || cyl.fireMesh.position;

      const yellowCurve = new window.THREE.CubicBezierCurve3(
        new window.THREE.Vector3(railRefPos.x, railRefPos.y, cyl.z),
        new window.THREE.Vector3(railRefPos.x * 1.35, railRefPos.y + 0.35, cyl.z),
        new window.THREE.Vector3(plugTarget.x * 1.15, plugTarget.y + 0.25, cyl.z),
        new window.THREE.Vector3(plugTarget.x, plugTarget.y, cyl.z)
      );

      const yellowGeo = new window.THREE.TubeGeometry(yellowCurve, 16, 0.022, 8, false);
      const yellowMesh = new window.THREE.Mesh(yellowGeo, this.materials.yellowLine);
      intakeGroup.add(yellowMesh);
    }
  }

  // Build Muscular, Thick Swept Tubular Exhaust Headers (2.25-inch Big Pipes!)
  buildExhaustHeadersCAD(numPins) {
    this.exhaustMaterials = [];
    const config = this.currentConfig;
    const isV = (config.type === 'v' || config.type === 'w');
    const pipeRadius = 0.145; // BIG THICK PIPES (double original size!)

    for (const cyl of this.cylinders) {
      let startX, startY;
      if (isV) {
        const sign = cyl.bankAngle > 0 ? 1 : -1;
        startX = sign * 1.35;
        startY = 1.65;
      } else {
        startX = 0.55;
        startY = 1.80;
      }

      const signX = startX > 0 ? 1 : -1;

      // Exhaust Flange Plate on head
      const flangeGeo = new window.THREE.BoxGeometry(0.08, 0.38, 0.34);
      const flange = new window.THREE.Mesh(flangeGeo, this.materials.forgedSteel);
      flange.position.set(startX, startY, cyl.z);
      this.engineGroup.add(flange);

      // Collector merge target
      const collX = signX * 1.55;
      const collY = -0.38;
      const collZ = (cyl.z > 0 ? 0.9 : -0.9) - 0.40;

      const curve = new window.THREE.CubicBezierCurve3(
        new window.THREE.Vector3(startX, startY, cyl.z),
        new window.THREE.Vector3(signX * 1.95, startY * 0.75, cyl.z),
        new window.THREE.Vector3(collX * 1.15, 0.35, collZ),
        new window.THREE.Vector3(collX, collY, collZ)
      );

      const tubeGeo = new window.THREE.TubeGeometry(curve, 22, pipeRadius, 16, false);
      const exMat = this.materials.exhaustHeader.clone();
      const exMesh = new window.THREE.Mesh(tubeGeo, exMat);
      exMesh.castShadow = true;
      this.engineGroup.add(exMesh);
      this.exhaustMaterials.push(exMat);
    }

    // Large 4.0-inch Collector Exit Cones
    const collectorPositions = isV ? [
      new window.THREE.Vector3(-1.55, -0.38, -1.35),
      new window.THREE.Vector3(1.55, -0.38, -1.35)
    ] : [
      new window.THREE.Vector3(1.55, -0.38, -1.35)
    ];

    for (const cPos of collectorPositions) {
      const coneGeo = new window.THREE.CylinderGeometry(0.24, 0.18, 0.55, 24);
      const cone = new window.THREE.Mesh(coneGeo, this.materials.polishedChrome);
      cone.rotation.x = Math.PI / 2;
      cone.position.copy(cPos);
      this.engineGroup.add(cone);
    }
  }

  // Helper: Create Detailed Toothed Spur / Bevel Gear (axis along Z by default)
  createGearWheel(radius, width, toothCount, gearMat, hubMat) {
    const group = new window.THREE.Group();

    const bodyGeo = new window.THREE.CylinderGeometry(radius * 0.88, radius * 0.88, width, 24);
    const body = new window.THREE.Mesh(bodyGeo, gearMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);

    const hubGeo = new window.THREE.CylinderGeometry(radius * 0.42, radius * 0.42, width * 1.25, 16);
    const hub = new window.THREE.Mesh(hubGeo, hubMat || this.materials.darkTitanium);
    hub.rotation.x = Math.PI / 2;
    group.add(hub);

    const toothH = Math.max(0.028, radius * 0.16);
    const toothW = Math.max(0.024, (2 * Math.PI * radius) / (toothCount * 2.1));
    const toothGeo = new window.THREE.BoxGeometry(toothW, toothH, width * 0.92);

    for (let i = 0; i < toothCount; i++) {
      const a = (i * Math.PI * 2) / toothCount;
      const tooth = new window.THREE.Mesh(toothGeo, gearMat);
      tooth.position.set(Math.sin(a) * (radius * 0.92), Math.cos(a) * (radius * 0.92), 0);
      tooth.rotation.z = -a;
      group.add(tooth);
    }

    return group;
  }

  // Build Multi-Part Flywheel, Torsion-Damper Friction Disc, Diaphragm Pressure Plate & Release Fork
  buildFlywheelAndClutch(numPins) {
    const config = this.currentConfig;
    const rearZ = -(numPins * config.cylinderSpacing) / 2 - 0.45;
    this.rearZ = rearZ;

    // 1. Machined Billet Flywheel + Starter Ring Gear Teeth (attached to crankshaftGroup)
    const flywheelGeo = new window.THREE.CylinderGeometry(0.86, 0.86, 0.12, 40);
    this.flywheelMesh = new window.THREE.Mesh(flywheelGeo, this.materials.forgedSteel);
    this.flywheelMesh.rotation.x = Math.PI / 2;
    this.flywheelMesh.position.set(0, 0, rearZ);
    this.crankshaftGroup.add(this.flywheelMesh);

    // Recessed friction surface ring
    const frictionFaceGeo = new window.THREE.RingGeometry(0.45, 0.78, 36);
    const frictionFace = new window.THREE.Mesh(frictionFaceGeo, this.materials.darkTitanium);
    frictionFace.rotation.y = Math.PI;
    frictionFace.position.set(0, 0, rearZ - 0.062);
    this.crankshaftGroup.add(frictionFace);

    // Starter ring gear with 36 perimeter teeth
    const ringGeo = new window.THREE.TorusGeometry(0.88, 0.028, 8, 54);
    const ring = new window.THREE.Mesh(ringGeo, this.materials.darkTitanium);
    ring.position.set(0, 0, rearZ);
    this.crankshaftGroup.add(ring);

    const starterToothGeo = new window.THREE.BoxGeometry(0.045, 0.05, 0.07);
    for (let t = 0; t < 36; t++) {
      const a = (t * Math.PI * 2) / 36;
      const tooth = new window.THREE.Mesh(starterToothGeo, this.materials.forgedSteel);
      tooth.position.set(Math.cos(a) * 0.90, Math.sin(a) * 0.90, rearZ);
      tooth.rotation.z = a + Math.PI / 2;
      this.crankshaftGroup.add(tooth);
    }

    // 6 Crank-to-Flywheel Bolts
    const boltGeo = new window.THREE.CylinderGeometry(0.025, 0.025, 0.15, 6);
    for (let b = 0; b < 6; b++) {
      const a = (b * Math.PI * 2) / 6;
      const bolt = new window.THREE.Mesh(boltGeo, this.materials.polishedChrome);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, rearZ);
      this.crankshaftGroup.add(bolt);
    }

    // 2. Clutch Friction Disc (splined to transmission input shaft, spins at inputShaftAngle!)
    this.clutchDiscGroup = new window.THREE.Group();
    this.clutchDiscGroup.position.set(0, 0, rearZ - 0.11);
    this.engineGroup.add(this.clutchDiscGroup);

    const discHubGeo = new window.THREE.CylinderGeometry(0.17, 0.17, 0.10, 20);
    const discHub = new window.THREE.Mesh(discHubGeo, this.materials.polishedChrome);
    discHub.rotation.x = Math.PI / 2;
    this.clutchDiscGroup.add(discHub);

    const carrierPlateGeo = new window.THREE.CylinderGeometry(0.76, 0.76, 0.022, 36);
    const carrierPlate = new window.THREE.Mesh(carrierPlateGeo, this.materials.forgedSteel);
    carrierPlate.rotation.x = Math.PI / 2;
    this.clutchDiscGroup.add(carrierPlate);

    this.clutchFrictionMat = this.materials.clutchFriction.clone();
    const padRingGeo = new window.THREE.RingGeometry(0.46, 0.75, 36);
    const padMat = this.clutchFrictionMat;
    const frontPad = new window.THREE.Mesh(padRingGeo, padMat);
    frontPad.position.z = 0.015;
    this.clutchDiscGroup.add(frontPad);

    const rearPad = new window.THREE.Mesh(padRingGeo, padMat);
    rearPad.rotation.y = Math.PI;
    rearPad.position.z = -0.015;
    this.clutchDiscGroup.add(rearPad);

    // 8 Radial Friction Pad Grooves / Rivets for unmistakable rotation visibility
    const rivetGeo = new window.THREE.CylinderGeometry(0.022, 0.022, 0.04, 8);
    for (let r = 0; r < 8; r++) {
      const a = (r * Math.PI * 2) / 8;
      const rivet = new window.THREE.Mesh(rivetGeo, this.materials.gearBrass);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(Math.cos(a) * 0.61, Math.sin(a) * 0.61, 0);
      this.clutchDiscGroup.add(rivet);
    }

    // 4 Torsion Damper Coil Springs around hub
    const springGeo = new window.THREE.CylinderGeometry(0.055, 0.055, 0.16, 12);
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI * 2) / 4 + Math.PI / 4;
      const damper = new window.THREE.Mesh(springGeo, this.materials.gearBrass);
      damper.position.set(Math.cos(a) * 0.30, Math.sin(a) * 0.30, 0);
      damper.rotation.z = a;
      this.clutchDiscGroup.add(damper);
    }

    // 3. Diaphragm Pressure Plate & Stamped Cover Housing (spins with crankshaft, translates along Z)
    this.pressurePlateGroup = new window.THREE.Group();
    this.clutchBaseZ = rearZ - 0.18;
    this.pressurePlateGroup.position.set(0, 0, this.clutchBaseZ);
    this.engineGroup.add(this.pressurePlateGroup);

    const ppRingGeo = new window.THREE.CylinderGeometry(0.78, 0.78, 0.055, 36);
    const ppRing = new window.THREE.Mesh(ppRingGeo, this.materials.forgedSteel);
    ppRing.rotation.x = Math.PI / 2;
    this.pressurePlateGroup.add(ppRing);

    // Anodized Red Outer Pressure Cover Ring with 6 Bolt Stand-Offs
    const coverRimGeo = new window.THREE.TorusGeometry(0.81, 0.045, 10, 36);
    const coverRim = new window.THREE.Mesh(coverRimGeo, this.materials.anodizedRed);
    coverRim.position.z = -0.05;
    this.pressurePlateGroup.add(coverRim);

    const strutGeo = new window.THREE.BoxGeometry(0.08, 0.08, 0.14);
    for (let b = 0; b < 6; b++) {
      const a = (b * Math.PI * 2) / 6;
      const strut = new window.THREE.Mesh(strutGeo, this.materials.darkTitanium);
      strut.position.set(Math.cos(a) * 0.81, Math.sin(a) * 0.81, 0.04);
      strut.rotation.z = a;
      this.pressurePlateGroup.add(strut);
    }

    // 16 Radial Diaphragm Spring Fingers (flex when clutch pedal is depressed)
    this.diaphragmFingers = [];
    const fingerGeo = new window.THREE.BoxGeometry(0.05, 0.36, 0.018);
    for (let f = 0; f < 16; f++) {
      const a = (f * Math.PI * 2) / 16;
      const fingerPivot = new window.THREE.Group();
      fingerPivot.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, -0.08);
      fingerPivot.rotation.z = a + Math.PI / 2;

      const fingerMesh = new window.THREE.Mesh(fingerGeo, this.materials.polishedChrome);
      fingerMesh.position.y = 0.18; // extends inward toward hub
      fingerMesh.rotation.x = -0.18;
      fingerPivot.add(fingerMesh);

      this.pressurePlateGroup.add(fingerPivot);
      this.diaphragmFingers.push(fingerMesh);
    }
    this.clutchPlate = this.pressurePlateGroup;

    // 4. Throwout (Release) Bearing & Actuating Clutch Fork
    this.throwoutBearing = new window.THREE.Group();
    this.throwoutBearingBaseZ = rearZ - 0.38;
    this.throwoutBearing.position.set(0, 0, this.throwoutBearingBaseZ);
    this.engineGroup.add(this.throwoutBearing);

    const bearingGeo = new window.THREE.CylinderGeometry(0.24, 0.24, 0.10, 24);
    const bearingMesh = new window.THREE.Mesh(bearingGeo, this.materials.polishedChrome);
    bearingMesh.rotation.x = Math.PI / 2;
    this.throwoutBearing.add(bearingMesh);

    const collarGeo = new window.THREE.CylinderGeometry(0.27, 0.27, 0.05, 24);
    const collarMesh = new window.THREE.Mesh(collarGeo, this.materials.darkTitanium);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.z = -0.04;
    this.throwoutBearing.add(collarMesh);

    // Clutch Release Fork pivoting on side of bellhousing
    this.clutchFork = new window.THREE.Group();
    this.clutchFork.position.set(-0.92, 0, this.throwoutBearingBaseZ - 0.05);
    this.engineGroup.add(this.clutchFork);

    const forkArmGeo = new window.THREE.BoxGeometry(0.95, 0.09, 0.06);
    const forkArm = new window.THREE.Mesh(forkArmGeo, this.materials.forgedSteel);
    forkArm.position.x = 0.45;
    this.clutchFork.add(forkArm);

    const slaveRodGeo = new window.THREE.CylinderGeometry(0.03, 0.03, 0.35, 10);
    const slaveRod = new window.THREE.Mesh(slaveRodGeo, this.materials.anodizedRed);
    slaveRod.rotation.x = Math.PI / 2;
    slaveRod.position.set(0, 0, -0.16);
    this.clutchFork.add(slaveRod);
  }

  // Build 6-Speed Manual Transmission Gearbox, Driveshaft, Rear Differential & Wheels with Tyres
  buildTransmissionAndDrivetrain(numPins) {
    const rearZ = this.rearZ;
    const gearboxStartZ = rearZ - 0.48;
    const gearboxEndZ = rearZ - 2.38;
    const gearboxLen = gearboxStartZ - gearboxEndZ;
    const gearboxMidZ = (gearboxStartZ + gearboxEndZ) * 0.5;
    const diffZ = rearZ - 3.85;
    this.diffZ = diffZ;
    const axleY = -0.05;

    // =========================================================================
    // 1. TRANSPARENT / CUTAWAY BELLHOUSING & 6-SPEED GEARBOX CASING
    // =========================================================================
    const bellGeo = new window.THREE.CylinderGeometry(0.58, 0.96, 0.52, 28, 1, true);
    const bellMesh = new window.THREE.Mesh(bellGeo, this.materials.blockCutaway);
    bellMesh.rotation.x = Math.PI / 2;
    bellMesh.position.set(0, 0, rearZ - 0.24);
    this.engineGroup.add(bellMesh);
    this.solidBlockMeshes.push(bellMesh);
    this.drivetrainHousingMeshes.push(bellMesh);

    const gbCaseShape = new window.THREE.Shape();
    gbCaseShape.moveTo(-0.58, -0.82);
    gbCaseShape.lineTo(-0.62, 0.15);
    gbCaseShape.quadraticCurveTo(-0.56, 0.56, 0, 0.56);
    gbCaseShape.quadraticCurveTo(0.56, 0.56, 0.62, 0.15);
    gbCaseShape.lineTo(0.58, -0.82);
    gbCaseShape.closePath();

    const gbCaseGeo = new window.THREE.ExtrudeGeometry(gbCaseShape, {
      depth: gearboxLen,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2
    });
    const gbCaseMesh = new window.THREE.Mesh(gbCaseGeo, this.materials.blockCutaway);
    gbCaseMesh.position.set(0, 0, gearboxEndZ);
    this.engineGroup.add(gbCaseMesh);
    this.solidBlockMeshes.push(gbCaseMesh);
    this.drivetrainHousingMeshes.push(gbCaseMesh);

    // =========================================================================
    // 2. INPUT SHAFT, COUNTERSHAFT (LAYSHAFT) & OUTPUT SHAFT WITH 6+R GEARS
    // =========================================================================
    this.inputShaftGroup = new window.THREE.Group();
    this.inputShaftGroup.position.set(0, 0, 0);
    this.engineGroup.add(this.inputShaftGroup);

    const inShaftLen = (rearZ - 0.08) - (gearboxStartZ - 0.34);
    const inShaftGeo = new window.THREE.CylinderGeometry(0.068, 0.068, inShaftLen, 16);
    const inShaft = new window.THREE.Mesh(inShaftGeo, this.materials.polishedChrome);
    inShaft.rotation.x = Math.PI / 2;
    inShaft.position.z = (rearZ - 0.08 + gearboxStartZ - 0.34) * 0.5;
    this.inputShaftGroup.add(inShaft);

    // Input head drive gear
    const inputGear = this.createGearWheel(0.22, 0.12, 14, this.materials.gearSteel, this.materials.darkTitanium);
    inputGear.position.z = gearboxStartZ - 0.25;
    this.inputShaftGroup.add(inputGear);

    // Countershaft (Layshaft) at y = -0.52 (spins opposite at 0.72x input speed)
    this.layshaftGroup = new window.THREE.Group();
    this.layshaftGroup.position.set(0, -0.52, 0);
    this.engineGroup.add(this.layshaftGroup);

    const layLen = gearboxLen - 0.14;
    const layShaftGeo = new window.THREE.CylinderGeometry(0.058, 0.058, layLen, 16);
    const layShaft = new window.THREE.Mesh(layShaftGeo, this.materials.forgedSteel);
    layShaft.rotation.x = Math.PI / 2;
    layShaft.position.z = gearboxMidZ;
    this.layshaftGroup.add(layShaft);

    // Primary countershaft gear meshing with input gear
    const layPrimaryGear = this.createGearWheel(0.30, 0.12, 20, this.materials.gearSteel);
    layPrimaryGear.position.z = gearboxStartZ - 0.25;
    this.layshaftGroup.add(layPrimaryGear);

    // Main Output Shaft (spins at driveshaftAngle)
    this.outputShaftGroup = new window.THREE.Group();
    this.outputShaftGroup.position.set(0, 0, 0);
    this.engineGroup.add(this.outputShaftGroup);

    const outShaftLen = (gearboxStartZ - 0.38) - (gearboxEndZ - 0.12);
    const outShaftGeo = new window.THREE.CylinderGeometry(0.068, 0.068, outShaftLen, 16);
    const outShaft = new window.THREE.Mesh(outShaftGeo, this.materials.polishedChrome);
    outShaft.rotation.x = Math.PI / 2;
    outShaft.position.z = ((gearboxStartZ - 0.38) + (gearboxEndZ - 0.12)) * 0.5;
    this.outputShaftGroup.add(outShaft);

    // 6 Forward Gears + Reverse Gear stepped along Z (1st largest -> 6th smallest)
    const gearSpecs = [
      { key: 1, z: gearboxStartZ - 0.54, layR: 0.14, outR: 0.38, teethLay: 10, teethOut: 26 },
      { key: 2, z: gearboxStartZ - 0.78, layR: 0.18, outR: 0.34, teethLay: 12, teethOut: 22 },
      { key: 3, z: gearboxStartZ - 1.02, layR: 0.22, outR: 0.30, teethLay: 15, teethOut: 20 },
      { key: 4, z: gearboxStartZ - 1.26, layR: 0.25, outR: 0.27, teethLay: 17, teethOut: 18 },
      { key: 5, z: gearboxStartZ - 1.48, layR: 0.28, outR: 0.24, teethLay: 19, teethOut: 16 },
      { key: 6, z: gearboxStartZ - 1.70, layR: 0.31, outR: 0.21, teethLay: 21, teethOut: 14 },
      { key: 'R', z: gearboxStartZ - 1.92, layR: 0.16, outR: 0.35, teethLay: 11, teethOut: 24, isRev: true }
    ];

    this.gearSlotPositions = { 'N': gearboxStartZ - 1.14 };
    const synchroGeo = new window.THREE.CylinderGeometry(0.11, 0.13, 0.032, 18);

    for (const gs of gearSpecs) {
      this.gearSlotPositions[gs.key] = gs.z;

      const layG = this.createGearWheel(gs.layR, 0.095, gs.teethLay, this.materials.gearSteel);
      layG.position.z = gs.z;
      this.layshaftGroup.add(layG);

      const outG = this.createGearWheel(
        gs.outR,
        0.095,
        gs.teethOut,
        gs.isRev ? this.materials.anodizedRed : this.materials.gearSteel,
        this.materials.gearBrass
      );
      outG.position.z = gs.z;
      this.outputShaftGroup.add(outG);

      // Brass synchromesh blocker ring beside each driven gear
      const synchro = new window.THREE.Mesh(synchroGeo, this.materials.gearBrass);
      synchro.rotation.x = Math.PI / 2;
      synchro.position.z = gs.z + 0.065;
      this.outputShaftGroup.add(synchro);
    }

    // Sliding Gear Selector Dog-Collar & Shift Fork (moves smoothly to active gear Z)
    this.gearSelectorSleeve = new window.THREE.Group();
    this.gearSelectorSleeve.position.set(0, 0, this.gearSlotPositions['N']);
    this.engineGroup.add(this.gearSelectorSleeve);

    const sleeveGeo = new window.THREE.CylinderGeometry(0.145, 0.145, 0.11, 18);
    const sleeveMesh = new window.THREE.Mesh(sleeveGeo, this.materials.anodizedRed);
    sleeveMesh.rotation.x = Math.PI / 2;
    this.gearSelectorSleeve.add(sleeveMesh);

    const forkTopGeo = new window.THREE.BoxGeometry(0.055, 0.32, 0.07);
    const forkTop = new window.THREE.Mesh(forkTopGeo, this.materials.gearBrass);
    forkTop.position.set(0, 0.24, 0);
    this.gearSelectorSleeve.add(forkTop);

    // Top shift rail inside gearbox
    const railGeo = new window.THREE.CylinderGeometry(0.025, 0.025, gearboxLen * 0.85, 10);
    const shiftRail = new window.THREE.Mesh(railGeo, this.materials.polishedChrome);
    shiftRail.rotation.x = Math.PI / 2;
    shiftRail.position.set(0, 0.38, gearboxMidZ);
    this.engineGroup.add(shiftRail);

    // =========================================================================
    // 3. PROPELLER DRIVESHAFT WITH UNIVERSAL JOINTS (Gearbox -> Differential)
    // =========================================================================
    const frontUJointZ = gearboxEndZ - 0.10;
    const rearUJointZ = diffZ + 0.56;
    const driveshaftLen = frontUJointZ - rearUJointZ;
    const driveshaftMidZ = (frontUJointZ + rearUJointZ) * 0.5;

    this.driveshaftGroup = new window.THREE.Group();
    this.driveshaftGroup.position.set(0, axleY * 0.5, driveshaftMidZ);
    this.drivetrainGroup.add(this.driveshaftGroup);

    const propGeo = new window.THREE.CylinderGeometry(0.09, 0.09, driveshaftLen, 20);
    const propTube = new window.THREE.Mesh(propGeo, this.materials.carbonShaft);
    propTube.rotation.x = Math.PI / 2;
    this.driveshaftGroup.add(propTube);

    // Spiral / Axial Stripes on driveshaft so rotation speed is immediately readable
    const stripeGeo = new window.THREE.BoxGeometry(0.20, 0.025, driveshaftLen * 0.86);
    const stripe1 = new window.THREE.Mesh(stripeGeo, this.materials.anodizedRed);
    this.driveshaftGroup.add(stripe1);
    const stripe2 = new window.THREE.Mesh(stripeGeo, this.materials.polishedChrome);
    stripe2.rotation.z = Math.PI / 2;
    this.driveshaftGroup.add(stripe2);

    // Front & Rear Universal Joint Yokes
    const uJointGeo = new window.THREE.CylinderGeometry(0.13, 0.13, 0.14, 12);
    const frontU = new window.THREE.Mesh(uJointGeo, this.materials.forgedSteel);
    frontU.rotation.x = Math.PI / 2;
    frontU.position.z = driveshaftLen * 0.5;
    this.driveshaftGroup.add(frontU);

    const rearU = frontU.clone();
    rearU.position.z = -driveshaftLen * 0.5;
    this.driveshaftGroup.add(rearU);

    // =========================================================================
    // 4. REAL-TIME REAR DIFFERENTIAL GEARBOX (Pinion, Ring Gear, Carrier & Spiders)
    // =========================================================================
    const diffHousingGroup = new window.THREE.Group();
    diffHousingGroup.position.set(0, axleY, diffZ);
    this.drivetrainGroup.add(diffHousingGroup);

    // Cutaway Differential Housing ("Pumpkin")
    const diffShellGeo = new window.THREE.SphereGeometry(0.76, 28, 22, 0, Math.PI * 2, 0.35, Math.PI - 0.55);
    const diffShell = new window.THREE.Mesh(diffShellGeo, this.materials.blockCutaway);
    diffHousingGroup.add(diffShell);
    this.solidBlockMeshes.push(diffShell);
    this.drivetrainHousingMeshes.push(diffShell);

    const pinionNeckGeo = new window.THREE.CylinderGeometry(0.20, 0.28, 0.56, 20, 1, true);
    const pinionNeck = new window.THREE.Mesh(pinionNeckGeo, this.materials.blockCutaway);
    pinionNeck.rotation.x = Math.PI / 2;
    pinionNeck.position.z = 0.48;
    diffHousingGroup.add(pinionNeck);
    this.solidBlockMeshes.push(pinionNeck);
    this.drivetrainHousingMeshes.push(pinionNeck);

    // Axle Tubes extending from differential out toward wheel hubs
    const axleTubeGeo = new window.THREE.CylinderGeometry(0.14, 0.14, 4.4, 20, 1, true);
    const axleTube = new window.THREE.Mesh(axleTubeGeo, this.materials.blockCutaway);
    axleTube.rotation.z = Math.PI / 2;
    diffHousingGroup.add(axleTube);
    this.solidBlockMeshes.push(axleTube);
    this.drivetrainHousingMeshes.push(axleTube);

    // Pinion Bevel Gear (spins at driveshaftAngle around Z)
    this.diffPinionGroup = new window.THREE.Group();
    this.diffPinionGroup.position.set(0, axleY, diffZ + 0.44);
    this.drivetrainGroup.add(this.diffPinionGroup);

    const pinionCone = this.createGearWheel(0.18, 0.14, 12, this.materials.gearSteel, this.materials.anodizedRed);
    this.diffPinionGroup.add(pinionCone);

    // Differential Ring Gear (Crown Wheel) + Carrier Cage + Spider Gears (spins around X at diffCarrierAngle)
    this.diffCarrierGroup = new window.THREE.Group();
    this.diffCarrierGroup.position.set(0, axleY, diffZ);
    this.drivetrainGroup.add(this.diffCarrierGroup);

    // Large Crown Wheel / Ring Gear offset at x = -0.22 so its teeth mesh cleanly with the pinion at x = 0!
    const ringGearGroup = this.createGearWheel(0.54, 0.11, 28, this.materials.gearSteel, this.materials.darkTitanium);
    ringGearGroup.rotation.y = Math.PI / 2; // align gear axis along X!
    ringGearGroup.position.x = -0.22;
    this.diffCarrierGroup.add(ringGearGroup);

    // Open Carrier Cage Side Plates & Cross-Pin
    const cageFlangeGeo = new window.THREE.CylinderGeometry(0.32, 0.32, 0.05, 24);
    const leftFlange = new window.THREE.Mesh(cageFlangeGeo, this.materials.forgedSteel);
    leftFlange.rotation.z = Math.PI / 2;
    leftFlange.position.x = -0.16;
    this.diffCarrierGroup.add(leftFlange);

    const rightFlange = leftFlange.clone();
    rightFlange.position.x = 0.22;
    this.diffCarrierGroup.add(rightFlange);

    const cageBridgeGeo = new window.THREE.BoxGeometry(0.42, 0.08, 0.08);
    for (const zOff of [-0.26, 0.26]) {
      const bridge = new window.THREE.Mesh(cageBridgeGeo, this.materials.forgedSteel);
      bridge.position.set(0.03, 0, zOff);
      this.diffCarrierGroup.add(bridge);
    }

    // Spider Cross-Pin (along carrier local Y)
    const spiderPinGeo = new window.THREE.CylinderGeometry(0.035, 0.035, 0.50, 12);
    const spiderPin = new window.THREE.Mesh(spiderPinGeo, this.materials.polishedChrome);
    spiderPin.position.x = 0.03;
    this.diffCarrierGroup.add(spiderPin);

    // 2 Side Bevel Gears (connected to Left & Right Half-Shafts)
    const sideGearL = this.createGearWheel(0.15, 0.06, 12, this.materials.gearBrass);
    sideGearL.rotation.y = Math.PI / 2;
    sideGearL.position.x = -0.10;
    this.diffCarrierGroup.add(sideGearL);

    const sideGearR = this.createGearWheel(0.15, 0.06, 12, this.materials.gearBrass);
    sideGearR.rotation.y = Math.PI / 2;
    sideGearR.position.x = 0.16;
    this.diffCarrierGroup.add(sideGearR);

    // 2 Orbiting Spider Bevel Gears on the cross-pin
    this.diffSpiderGears = [];
    for (const yOff of [-0.15, 0.15]) {
      const spGear = this.createGearWheel(0.11, 0.05, 10, this.materials.anodizedRed);
      spGear.rotation.x = Math.PI / 2;
      spGear.position.set(0.03, yOff, 0);
      this.diffCarrierGroup.add(spGear);
      this.diffSpiderGears.push(spGear);
    }

    // =========================================================================
    // 5. AXLE HALF-SHAFTS, VENTILATED DISC BRAKES & WHEELS WITH TYRES
    // =========================================================================
    const trackHalfWidth = 2.85;

    const buildSideWheelAssembly = (sideSign) => {
      const axleGroup = new window.THREE.Group();
      axleGroup.position.set(0, axleY, diffZ);
      this.drivetrainGroup.add(axleGroup);

      // Half-shaft extending from diff side gear out to wheel hub
      const shaftLen = trackHalfWidth - 0.18;
      const halfShaftGeo = new window.THREE.CylinderGeometry(0.065, 0.065, shaftLen, 16);
      const halfShaft = new window.THREE.Mesh(halfShaftGeo, this.materials.forgedSteel);
      halfShaft.rotation.z = Math.PI / 2;
      halfShaft.position.x = sideSign * (0.18 + shaftLen * 0.5);
      axleGroup.add(halfShaft);

      // Inner & Outer CV Joint Boots (ribbed dark rubber)
      const cvGeo = new window.THREE.CylinderGeometry(0.12, 0.09, 0.22, 16);
      const innerCv = new window.THREE.Mesh(cvGeo, this.materials.tyreRubber);
      innerCv.rotation.z = Math.PI / 2 * sideSign;
      innerCv.position.x = sideSign * 0.42;
      axleGroup.add(innerCv);

      const outerCv = new window.THREE.Mesh(cvGeo, this.materials.tyreRubber);
      outerCv.rotation.z = -Math.PI / 2 * sideSign;
      outerCv.position.x = sideSign * (trackHalfWidth - 0.44);
      axleGroup.add(outerCv);

      // Ventilated Brake Disc Rotor (spins with axle & wheel)
      const rotorX = sideSign * (trackHalfWidth - 0.34);
      const rotorGeo = new window.THREE.CylinderGeometry(0.68, 0.68, 0.08, 32);
      const rotor = new window.THREE.Mesh(rotorGeo, this.materials.brakeDisc);
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = rotorX;
      axleGroup.add(rotor);

      // Cooling slots/holes ring on rotor so rotor rotation is visible
      const slotGeo = new window.THREE.BoxGeometry(0.09, 0.16, 0.028);
      for (let s = 0; s < 12; s++) {
        const a = (s * Math.PI * 2) / 12;
        const slot = new window.THREE.Mesh(slotGeo, this.materials.darkTitanium);
        slot.position.set(rotorX, Math.cos(a) * 0.50, Math.sin(a) * 0.50);
        slot.rotation.x = a;
        axleGroup.add(slot);
      }

      // Stationary Performance Red Brake Caliper (attached to drivetrainGroup, does NOT spin)
      const calMat = this.materials.brakeCaliper.clone();
      this.brakeCaliperMats.push(calMat);
      const caliperGeo = new window.THREE.BoxGeometry(0.18, 0.42, 0.26);
      const caliper = new window.THREE.Mesh(caliperGeo, calMat);
      caliper.position.set(rotorX, axleY + 0.42, diffZ + 0.36);
      caliper.rotation.x = -0.65;
      this.drivetrainGroup.add(caliper);

      // Wheel + Tyre Assembly (outer radius = 1.50, touches floor at y = -0.05 - 1.50 = -1.55!)
      const wheelGroup = this.createWheelWithTyre(sideSign);
      wheelGroup.position.set(sideSign * trackHalfWidth, 0, 0);
      axleGroup.add(wheelGroup);

      return axleGroup;
    };

    this.leftAxleGroup = buildSideWheelAssembly(-1);
    this.rightAxleGroup = buildSideWheelAssembly(1);
    this.leftWheelGroup = this.leftAxleGroup;
    this.rightWheelGroup = this.rightAxleGroup;
  }

  // Create Detailed 5-Twin-Spoke Alloy Wheel + Sculpted Rubber Tyre (outer radius = 1.50)
  createWheelWithTyre(sideSign) {
    const wheel = new window.THREE.Group();
    const tyreRadius = 1.50;
    const rimRadius = 0.98;
    const tyreWidth = 0.72;

    // 1. Main Rubber Tyre Tread Barrel
    const treadGeo = new window.THREE.CylinderGeometry(tyreRadius, tyreRadius, tyreWidth * 0.84, 44);
    const tread = new window.THREE.Mesh(treadGeo, this.materials.tyreRubber);
    tread.rotation.z = Math.PI / 2;
    tread.castShadow = true;
    wheel.add(tread);

    // Rounded Tyre Sidewall Bulges (Left & Right)
    const sidewallGeo = new window.THREE.TorusGeometry(1.24, 0.26, 16, 44);
    const swOuter = new window.THREE.Mesh(sidewallGeo, this.materials.tyreRubber);
    swOuter.rotation.y = Math.PI / 2;
    swOuter.position.x = sideSign * (tyreWidth * 0.22);
    wheel.add(swOuter);

    const swInner = swOuter.clone();
    swInner.position.x = -sideSign * (tyreWidth * 0.22);
    wheel.add(swInner);

    // 24 Raised Tread Lugs around circumference so rolling forward/reverse & wheelspin are super visible!
    const lugGeo = new window.THREE.BoxGeometry(tyreWidth * 0.88, 0.035, 0.11);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      const lug = new window.THREE.Mesh(lugGeo, this.materials.carbonShaft);
      lug.position.set(0, Math.cos(a) * (tyreRadius - 0.005), Math.sin(a) * (tyreRadius - 0.005));
      lug.rotation.x = -a;
      wheel.add(lug);
    }

    // 2. Deep-Dish Alloy Rim Barrel & Polished Lip
    const barrelGeo = new window.THREE.CylinderGeometry(rimRadius, rimRadius, tyreWidth * 0.76, 36, 1, true);
    const barrel = new window.THREE.Mesh(barrelGeo, this.materials.darkTitanium);
    barrel.rotation.z = Math.PI / 2;
    wheel.add(barrel);

    const lipGeo = new window.THREE.TorusGeometry(rimRadius, 0.045, 12, 36);
    const lipOuter = new window.THREE.Mesh(lipGeo, this.materials.polishedChrome);
    lipOuter.rotation.y = Math.PI / 2;
    lipOuter.position.x = sideSign * (tyreWidth * 0.37);
    wheel.add(lipOuter);

    // 3. 5 Twin-Spoke Machined Alloy Rim Spokes
    const spokeGeo = new window.THREE.BoxGeometry(0.07, rimRadius * 0.88, 0.075);
    for (let s = 0; s < 5; s++) {
      const baseAngle = (s * Math.PI * 2) / 5;
      for (const delta of [-0.14, 0.14]) {
        const a = baseAngle + delta;
        const spoke = new window.THREE.Mesh(spokeGeo, this.materials.alloyRim);
        spoke.position.set(
          sideSign * (tyreWidth * 0.24),
          Math.cos(a) * (rimRadius * 0.50),
          Math.sin(a) * (rimRadius * 0.50)
        );
        spoke.rotation.x = -a;
        wheel.add(spoke);
      }
    }

    // Center Hub Cap & 5 Chrome Lug Bolts
    const capGeo = new window.THREE.CylinderGeometry(0.24, 0.26, 0.16, 20);
    const cap = new window.THREE.Mesh(capGeo, this.materials.anodizedRed);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = sideSign * (tyreWidth * 0.24);
    wheel.add(cap);

    const lugNutGeo = new window.THREE.CylinderGeometry(0.032, 0.032, 0.08, 6);
    for (let l = 0; l < 5; l++) {
      const a = (l * Math.PI * 2) / 5;
      const nut = new window.THREE.Mesh(lugNutGeo, this.materials.polishedChrome);
      nut.rotation.z = Math.PI / 2;
      nut.position.set(
        sideSign * (tyreWidth * 0.28),
        Math.cos(a) * 0.16,
        Math.sin(a) * 0.16
      );
      wheel.add(nut);
    }

    return wheel;
  }

  buildSparkParticleSystem() {
    const count = 220;
    const geometry = new window.THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -15;
      positions[i * 3 + 2] = 0;

      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.65;
      colors[i * 3 + 2] = 0.15;

      velocities.push({
        x: (Math.random() - 0.5) * 0.12,
        y: Math.random() * 0.18 + 0.05,
        z: (Math.random() - 0.5) * 0.12,
        life: 0
      });
    }

    geometry.setAttribute('position', new window.THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new window.THREE.BufferAttribute(colors, 3));

    const pMat = new window.THREE.PointsMaterial({
      size: 0.09,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: window.THREE.AdditiveBlending
    });

    this.sparkParticles = new window.THREE.Points(geometry, pMat);
    this.sparkParticles.userData = { velocities: velocities };
    this.scene.add(this.sparkParticles);
  }

  triggerSparkBurst() {
    if (!this.sparkParticles) return;
    const positions = this.sparkParticles.geometry.attributes.position.array;
    const vels = this.sparkParticles.userData.velocities;

    for (let i = 0; i < vels.length; i++) {
      positions[i * 3] = 1.4 + (Math.random() - 0.5) * 0.3;
      positions[i * 3 + 1] = -0.38 + (Math.random() - 0.5) * 0.2;
      positions[i * 3 + 2] = -1.35 + (Math.random() - 0.5) * 0.3;

      vels[i].x = Math.random() * 0.3 + 0.1;
      vels[i].y = (Math.random() - 0.2) * 0.18;
      vels[i].z = (Math.random() - 0.5) * 0.3;
      vels[i].life = 1.0;
    }
    this.sparkParticles.geometry.attributes.position.needsUpdate = true;
  }

  setViewMode(mode) {
    this.viewMode = mode;
    if (!this.blockGroup) return;

    if (mode === 'cutaway') {
      this.blockGroup.visible = true;
      for (const m of this.solidBlockMeshes) {
        m.material = this.materials.blockCutaway;
        m.visible = true;
      }
    } else if (mode === 'solid') {
      this.blockGroup.visible = true;
      for (const m of this.solidBlockMeshes) {
        m.material = this.materials.blockSolid;
        m.visible = true;
      }
    } else if (mode === 'skeleton') {
      this.blockGroup.visible = false;
      for (const m of this.drivetrainHousingMeshes) {
        m.visible = false;
      }
    } else if (mode === 'xray') {
      this.blockGroup.visible = true;
      for (const m of this.solidBlockMeshes) {
        m.material = this.materials.blockCutaway;
        m.visible = true;
      }
    }
  }

  setCameraPreset(preset) {
    if (!this.controls) return;
    const midZ = (this.rearZ || -2.0) * 0.45;
    const clutchZ = this.clutchBaseZ || -2.2;
    const diffZ = this.diffZ || -5.75;

    switch (preset) {
      case 'perspective':
        this.camera.position.set(6.4, 3.6, 3.8);
        this.controls.target.set(0, 0.45, midZ);
        break;
      case 'side':
        this.camera.position.set(7.5, 1.2, midZ);
        this.controls.target.set(0, 0.7, midZ);
        break;
      case 'top':
        this.camera.position.set(0.1, 8.8, midZ);
        this.controls.target.set(0, 0.5, midZ);
        break;
      case 'front':
        this.camera.position.set(0.0, 1.2, 6.5);
        this.controls.target.set(0, 0.7, 0);
        break;
      case 'clutch':
        this.camera.position.set(-2.5, 0.85, clutchZ - 1.1);
        this.controls.target.set(0, -0.1, clutchZ - 0.65);
        break;
      case 'drivetrain':
        this.camera.position.set(4.8, 2.3, diffZ - 3.8);
        this.controls.target.set(0, -0.05, diffZ + 0.6);
        break;
    }
  }

  // Animation Update Loop
  update(physics, dt) {
    if (this.controls) this.controls.update();

    const theta = physics.crankAngle;
    const R = this.currentConfig.stroke;
    const L = this.rodLength;

    // 1. Rotate Crankshaft Clockwise to align with world pin angles!
    // In Three.js, rotation.z = -theta rotates (R sin phi, R cos phi) into (R sin(phi + theta), R cos(phi + theta))
    if (this.crankshaftGroup) {
      this.crankshaftGroup.rotation.z = -theta;
    }

    // 2. Rotate Camshafts (1:2 ratio)
    for (const cam of this.camshafts) {
      cam.rotation.y = theta * 0.5;
    }

    // 3. Rotate Front Timing Pulleys in Sync
    for (const p of this.timingPulleys) {
      p.mesh.rotation.z = -theta * p.ratio;
    }

    // 4. Exact Mathematical Kinematics for All Cylinders
    for (const cyl of this.cylinders) {
      const pinTheta = theta + cyl.crankOffset;
      const bankA = cyl.bankAngle;

      // Exact pin position in world space:
      const pinX = R * Math.sin(pinTheta);
      const pinY = R * Math.cos(pinTheta);

      const diffAngle = pinTheta - bankA;
      const s = R * Math.cos(diffAngle);
      const d = R * Math.sin(diffAngle);
      const h = s + Math.sqrt(Math.max(0.01, L * L - d * d));

      const wristX = h * Math.sin(bankA);
      const wristY = h * Math.cos(bankA);

      // Piston is positioned at wrist pin
      cyl.pistonGroup.position.set(wristX, wristY, cyl.z);
      cyl.pistonGroup.rotation.z = -bankA;

      // Connecting rod big-end eye is positioned EXACTLY at (pinX, pinY, cyl.z)
      cyl.rodGroup.position.set(pinX, pinY, cyl.z);

      // Rod shank points towards (wristX, wristY)
      const dx = wristX - pinX;
      const dy = wristY - pinY;
      const rodAngle = Math.atan2(-dx, dy);
      cyl.rodGroup.rotation.z = rodAngle;

      // 4-Stroke Spark & Combustion Flame Flash
      const cycleAngle = (theta + cyl.cycleOffset) % (Math.PI * 4);

      if (physics.isRunning && cycleAngle >= 0 && cycleAngle < Math.PI * 0.85) {
        const flash = Math.pow(Math.max(0, 1.0 - (cycleAngle / (Math.PI * 0.85))), 1.8);
        const throttleBoost = 0.5 + physics.throttle * 0.5;

        cyl.fireMesh.material.opacity = flash * 0.9 * throttleBoost;
        cyl.fireMesh.scale.setScalar(0.75 + flash * 0.5);

        cyl.sparkLight.intensity = flash * 3.2 * throttleBoost;
        cyl.sparkArc.material.opacity = flash > 0.6 ? 1.0 : 0.0;
      } else {
        cyl.fireMesh.material.opacity = 0;
        cyl.sparkLight.intensity = 0;
        cyl.sparkArc.material.opacity = 0;
      }

      // Valve Lift
      const cylValves = this.valves.filter(v => v.cylIndex === cyl.index);
      for (const v of cylValves) {
        let lift = 0;
        if (!v.isExhaust) {
          if (cycleAngle >= Math.PI * 2.05 && cycleAngle <= Math.PI * 2.95) {
            const phase = (cycleAngle - Math.PI * 2.05) / (Math.PI * 0.90);
            lift = Math.sin(phase * Math.PI) * 0.085;
          }
        } else {
          if (cycleAngle >= Math.PI * 1.05 && cycleAngle <= Math.PI * 1.95) {
            const phase = (cycleAngle - Math.PI * 1.05) / (Math.PI * 0.90);
            lift = Math.sin(phase * Math.PI) * 0.085;
          }
        }
        v.group.position.set(
          v.basePos.x - v.direction.x * lift,
          v.basePos.y - v.direction.y * lift,
          v.basePos.z
        );
      }
    }

    // 5. Exhaust Thermal Heat Glow
    const targetGlow = physics.isRunning ? (physics.rpm / physics.redlineRpm) * (0.3 + physics.throttle * 0.7) : 0;
    for (const mat of this.exhaustMaterials) {
      if (targetGlow > 0.45) {
        const factor = (targetGlow - 0.45) / 0.55;
        mat.emissive.setRGB(factor * 0.95, factor * 0.28, 0.0);
      } else {
        mat.emissive.setRGB(0, 0, 0);
      }
    }

    // 6. Real-Time Multi-Part Clutch, 6-Speed Gearbox, Driveshaft, Differential & Wheels Animation
    if (this.clutchDiscGroup) {
      this.clutchDiscGroup.rotation.z = -physics.inputShaftAngle;
    }
    if (this.clutchFrictionMat) {
      if (physics.clutchHeat > 50) {
        const heatFactor = (physics.clutchHeat - 50) / 50;
        this.clutchFrictionMat.emissive.setRGB(heatFactor * 0.8, heatFactor * 0.2, 0.0);
      } else {
        this.clutchFrictionMat.emissive.setRGB(0, 0, 0);
      }
    }
    if (this.pressurePlateGroup) {
      const travel = physics.clutchPedal * 0.11;
      this.pressurePlateGroup.position.z = this.clutchBaseZ - travel;
      this.pressurePlateGroup.rotation.z = -theta;
    }
    for (const finger of this.diaphragmFingers) {
      finger.rotation.x = -0.18 + physics.clutchPedal * 0.28;
    }
    if (this.throwoutBearing) {
      this.throwoutBearing.position.z = this.throwoutBearingBaseZ + physics.clutchPedal * 0.10;
    }
    if (this.clutchFork) {
      this.clutchFork.rotation.y = -physics.clutchPedal * 0.22;
    }

    // 6-Speed Gearbox Shafts & Sliding Selector Sleeve
    if (this.inputShaftGroup) {
      this.inputShaftGroup.rotation.z = -physics.inputShaftAngle;
    }
    if (this.layshaftGroup) {
      this.layshaftGroup.rotation.z = -physics.layshaftAngle;
    }
    if (this.outputShaftGroup) {
      this.outputShaftGroup.rotation.z = -physics.driveshaftAngle;
    }
    if (this.gearSelectorSleeve) {
      const targetZ = this.gearSlotPositions[physics.currentGear] ?? this.gearSlotPositions['N'];
      if (targetZ !== undefined) {
        this.gearSelectorSleeve.position.z += (targetZ - this.gearSelectorSleeve.position.z) * Math.min(1, 18 * dt);
      }
    }

    // Driveshaft & Rear Differential (Pinion -> Ring Gear -> Carrier -> Half-Shafts -> Wheels/Tyres)
    if (this.driveshaftGroup) {
      this.driveshaftGroup.rotation.z = -physics.driveshaftAngle;
    }
    if (this.diffPinionGroup) {
      this.diffPinionGroup.rotation.z = -physics.driveshaftAngle;
    }
    if (this.diffCarrierGroup) {
      this.diffCarrierGroup.rotation.x = physics.diffCarrierAngle;
    }
    const diffDelta = (physics.leftWheelAngle - physics.rightWheelAngle) * 0.5;
    for (const sp of this.diffSpiderGears) {
      sp.rotation.z = diffDelta;
    }
    if (this.leftAxleGroup) {
      this.leftAxleGroup.rotation.x = physics.leftWheelAngle;
    }
    if (this.rightAxleGroup) {
      this.rightAxleGroup.rotation.x = physics.rightWheelAngle;
    }
    const brakeGlow = (physics.brake > 0.15 && Math.abs(physics.speedKmh) > 8)
      ? Math.min(1.0, physics.brake * (Math.abs(physics.speedKmh) / 140))
      : 0;
    for (const calMat of this.brakeCaliperMats) {
      calMat.emissive.setRGB(brakeGlow * 0.65, brakeGlow * 0.12, 0);
    }

    // 7. Shudder Vibration
    if (physics.shudderIntensity > 0.02) {
      const shake = (Math.random() - 0.5) * 0.05 * physics.shudderIntensity;
      this.engineGroup.position.set(shake, shake * 0.5, shake * 0.5);
    } else {
      this.engineGroup.position.set(0, 0, 0);
    }

    // 8. Spark Particles
    if (this.sparkParticles) {
      const positions = this.sparkParticles.geometry.attributes.position.array;
      const vels = this.sparkParticles.userData.velocities;
      let needsUpdate = false;

      for (let i = 0; i < vels.length; i++) {
        if (vels[i].life > 0) {
          positions[i * 3] += vels[i].x;
          positions[i * 3 + 1] += vels[i].y;
          positions[i * 3 + 2] += vels[i].z;
          vels[i].y -= 0.008;
          vels[i].life -= 0.035;
          needsUpdate = true;
          if (vels[i].life <= 0) {
            positions[i * 3 + 1] = -15;
          }
        }
      }
      if (needsUpdate) {
        this.sparkParticles.geometry.attributes.position.needsUpdate = true;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  disposeHierarchy(obj) {
    if (!obj) return;
    for (let i = obj.children.length - 1; i >= 0; i--) {
      const child = obj.children[i];
      this.disposeHierarchy(child);
      if (child.geometry) child.geometry.dispose();
      obj.remove(child);
    }
  }

  onWindowResize() {
    if (!this.container || !this.camera || !this.renderer) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
}
