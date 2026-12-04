// HELIOPAUSE — constants: palette, HUD geometry, sector profiles, upgrades, tuning.
// Everything the other modules agree on lives here, under window.Heliopause.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});

  H.PALETTE = {
    void: '#050814',
    sectorGradient: '#0B1228',
    grid: '#162447',
    nebulaCyan: '#00C2FF',
    nebulaViolet: '#7B2CBF',
    nebulaMagenta: '#E01E84',
    hull: '#E6F1FF',
    wingPanel: '#5A769A',
    cockpit: '#00F0FF',
    thrusterA: '#38BDF8',
    thrusterB: '#FFFFFF',
    boostA: '#F472B6',
    boostB: '#00F0FF',
    starCore: '#FFF4CC',
    starMid: '#FF9E2C',
    starEdge: '#FF4D6D',
    gateLocked: '#A855F7',
    gateActive: '#00F5D4',
    glass: 'rgba(8,15,34,0.82)',
    panelBorder: '#1E3A5F',
    cornerTick: '#00E5FF',
    text: '#F1F5F9',
    textDim: '#8BA3C7',
    dataAccent: '#00E5FF',
    relicGold: '#FACC15',
    fuelGreen: '#34D399',
    hullBlue: '#38BDF8',
    shieldViolet: '#A855F7',
    radiationA: '#FF2A6D',
    radiationB: '#D946EF',
    asteroid: '#64748B',
    asteroidEdge: '#94A3B8',
    critical: '#FF3B5C',
    markerRing: '#38BDF8',
  };

  // Planet biomes: surface colours, relic odds and whether a ring can appear.
  H.PLANET_TYPES = {
    oceanic:     { label: 'OCEANIC',     colors: ['#1D4ED8', '#00E5FF', '#34D399'], relicChance: 0.25, anomalyChance: 0.40, ringChance: 0.15 },
    crystalline: { label: 'CRYSTALLINE', colors: ['#A5F3FC', '#38BDF8', '#E0F2FE'], relicChance: 0.45, anomalyChance: 0.60, ringChance: 0.55 },
    volcanic:    { label: 'VOLCANIC',    colors: ['#2B141A', '#FF5722', '#FFB703'], relicChance: 0.35, anomalyChance: 0.50, ringChance: 0.05 },
    gasgiant:    { label: 'GAS GIANT',   colors: ['#4C1D95', '#C084FC', '#F472B6'], relicChance: 0.15, anomalyChance: 0.30, ringChance: 1.00 },
    relic:       { label: 'RELIC WORLD', colors: ['#0F172A', '#00F5D4', '#FACC15'], relicChance: 0.95, anomalyChance: 0.98, ringChance: 0.25 },
  };

  H.HUD_LAYOUT = {
    margin: 16,
    telemetry: { x: 16, y: 16, w: 316, h: 164 },
    objective: { x: 352, y: 16, w: 576, h: 68 },
    radar: { x: 1054, y: 16, w: 210, h: 236, cx: 1159, cy: 126, r: 88 },
    log: { x: 16, y: 576, w: 368, h: 208 },
    actionCapsule: { x: 404, y: 694, w: 472, h: 44 },
    controlStrip: { x: 404, y: 748, w: 472, h: 36 },
    nav: { x: 896, y: 652, w: 368, h: 132 },
    orbitCard: { x: 840, y: 270, w: 396, h: 270 },
    hangar: { x: 250, y: 130, w: 780, h: 540 },
    starMap: { x: 220, y: 140, w: 840, h: 520 },
    playArea: { x: 340, y: 96, w: 705, h: 584 },
  };

  H.TUNING = {
    canvasW: 1280,
    canvasH: 800,
    worldSeed: 20261205,
    thrustAccel: 290,
    retroAccel: 210,
    turnRate: 3.4,
    dampingPerFrame: 0.985,
    boostSpeedMult: 1.75,
    boostBurnMult: 2.6,
    shipRadius: 18,
    shipHitbox: 14,
    thrustBurn: 3.8,
    boostBurn: 9.8,
    cameraLerp: 0.10,
    cameraLead: 55,
    gridStep: 240,
    scanConeDeg: 65,
    orbitInnerPad: 55,
    orbitOuterPad: 135,
    orbitCaptureRadius: 88,
    orbitMaxSpeed: 125,
    extractTime: 1.8,
    landerTime: 2.2,
    scoopShieldDrain: 2.0,
    coronaDamage: 28,
    coronaInnerPad: 50,
    coronaOuterPad: 135,
    radiationShieldDps: 18,
    radiationHullDps: 11,
    asteroidDamageMin: 18,
    asteroidDamageMax: 26,
    collisionImmunity: 0.45,
    shieldRegenDelay: 3.5,
    shieldRegenRate: 14,
    emergencyReserveFuel: 25,
    strandedLimit: 4.5,
    maxParticles: 350,
    repairDataCost: 30,
    repairHullAmount: 40,
    emergencyFuelDataCost: 40,
    emergencyFuelAmount: 60,
    sectorScanBonus: 200,
    falseAnomalyData: 150,
    relicGoal: 5,
  };

  // Gate requirement = what leaving that sector demands. Sector 5 has the Nexus instead.
  H.SECTOR_PROFILES = [
    { index: 1, name: 'INNER RIM', starRadius: 118, starKind: 'gold', radius: 2600, planetCount: 5,
      typeWeights: ['oceanic', 'crystalline', 'oceanic', 'volcanic', 'relic'],
      belts: [{ rocks: 32, width: 90 }], stormCount: 1, stormRadius: [190, 240],
      gateRequires: { warpTier: 2, scanned: 2, relics: 0 } },
    { index: 2, name: 'AMBER DRIFT', starRadius: 126, starKind: 'orange', radius: 3000, planetCount: 6,
      typeWeights: ['oceanic', 'volcanic', 'crystalline', 'gasgiant', 'oceanic', 'relic'],
      belts: [{ rocks: 42, width: 100 }], stormCount: 2, stormRadius: [200, 270],
      gateRequires: { warpTier: 3, scanned: 0, relics: 1 } },
    { index: 3, name: 'CRYO VEIL', starRadius: 122, starKind: 'blue', radius: 3400, planetCount: 6,
      typeWeights: ['crystalline', 'crystalline', 'oceanic', 'gasgiant', 'volcanic', 'relic'],
      belts: [{ rocks: 30, width: 90 }, { rocks: 30, width: 110 }], stormCount: 2, stormRadius: [210, 290],
      gateRequires: { warpTier: 3, scanned: 0, relics: 2 } },
    { index: 4, name: 'CINDER EXPANSE', starRadius: 134, starKind: 'magma', radius: 3800, planetCount: 7,
      typeWeights: ['volcanic', 'volcanic', 'relic', 'gasgiant', 'crystalline', 'oceanic', 'volcanic'],
      belts: [{ rocks: 38, width: 110 }, { rocks: 38, width: 120 }], stormCount: 3, stormRadius: [220, 300],
      gateRequires: { warpTier: 4, scanned: 0, relics: 3 } },
    { index: 5, name: 'HELIOPAUSE CORE', starRadius: 142, starKind: 'pulsar', radius: 4200, planetCount: 6,
      typeWeights: ['relic', 'crystalline', 'gasgiant', 'volcanic', 'oceanic', 'relic'],
      belts: [{ rocks: 42, width: 120 }, { rocks: 42, width: 130 }], stormCount: 4, stormRadius: [230, 310],
      gateRequires: null },
  ];

  // Five upgrade tracks, levels 1..4. costs[i] buys level i+2.
  H.UPGRADE_CATALOG = {
    thrusters: { name: 'ION THRUSTERS', unit: 'u/s',
      levels: [{ maxSpeed: 240, burn: 1.00 }, { maxSpeed: 285, burn: 0.85 }, { maxSpeed: 330, burn: 0.72 }, { maxSpeed: 380, burn: 0.60 }],
      costs: [{ data: 120 }, { data: 240 }, { data: 420 }] },
    tank: { name: 'CRYO FUEL TANK', unit: 'fuel',
      levels: [{ capacity: 120, scoop: 18 }, { capacity: 165, scoop: 24 }, { capacity: 220, scoop: 30 }, { capacity: 290, scoop: 38 }],
      costs: [{ data: 100 }, { data: 210 }, { data: 380 }] },
    scanner: { name: 'QUANTUM SCANNER', unit: 'px',
      levels: [{ range: 260, time: 1.60 }, { range: 340, time: 1.25 }, { range: 430, time: 0.95 }, { range: 540, time: 0.70 }],
      costs: [{ data: 110 }, { data: 220 }, { data: 390 }] },
    aegis: { name: 'AEGIS SHIELD & HULL', unit: 'hp',
      levels: [{ hull: 100, shield: 60, radResist: 0 }, { hull: 130, shield: 90, radResist: 0.25 }, { hull: 165, shield: 125, radResist: 0.50 }, { hull: 210, shield: 170, radResist: 0.70 }],
      costs: [{ data: 130 }, { data: 260 }, { data: 450 }] },
    warp: { name: 'WARP CORE', unit: 'tier',
      levels: [{ tier: 1 }, { tier: 2 }, { tier: 3 }, { tier: 4 }],
      costs: [{ data: 160 }, { data: 320, relics: 1 }, { data: 520, relics: 3 }] },
  };

  H.RELIC_PREFIXES = ['Resonant', 'Cryo', 'Solar', 'Void', 'Quantum', 'Paleo', 'Astral', 'Obsidian', 'Lumen', 'Ion'];
  H.RELIC_SUFFIXES = ['Astrolabe', 'Monolith', 'Chalice', 'Compass', 'Seed Vault', 'Diadem', 'Orrery', 'Codex', 'Harmonic Bell', 'Star Chart'];
  H.PLANET_NAME_HEADS = ['Vela', 'Cygnus', 'Lyra', 'Orin', 'Talis', 'Kael', 'Sorin', 'Astra', 'Nyx', 'Vesper', 'Helio', 'Meridian', 'Canto', 'Rhea', 'Ondine', 'Zephyr'];
  H.BIOME_NOTES = {
    oceanic: 'Liquid oceans · stable biosignatures',
    crystalline: 'Ice lattice fields · resonant cores',
    volcanic: 'Active magma veins · rich isotopes',
    gasgiant: 'Deep atmosphere · harvestable rings',
    relic: 'Ancient structures · pre-human signals',
  };
})();
