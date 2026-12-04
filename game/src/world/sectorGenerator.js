// HELIOPAUSE — procedural sector construction: star, planets, belts, storms, gate.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const T = H.TUNING;

  function createStarEntity(rng, profile) {
    return {
      x: 0, y: 0,
      radius: profile.starRadius,
      kind: profile.starKind,
      pulsePhase: rng.range(0, Math.PI * 2),
      binary: profile.starKind === 'pulsar',
    };
  }

  function planetPositionOk(x, y, placed, profile) {
    const dStar = Math.hypot(x, y);
    if (dStar < profile.starRadius + 330 || dStar > profile.radius - 240) return false;
    for (const p of placed) {
      if (Math.hypot(p.x - x, p.y - y) < 380) return false;
    }
    return true;
  }

  function generateSectorPlanets(rng, profile) {
    const planets = [];
    const spawn = { x: 900, y: 500 };
    for (let i = 0; i < profile.planetCount; i++) {
      const type = profile.typeWeights[i % profile.typeWeights.length];
      const spec = H.PLANET_TYPES[type];
      let x = 0, y = 0, tries = 0;
      if (i === 0 && profile.index === 1) {
        x = spawn.x + 500; y = spawn.y - 440; // first world sits up-right of the spawn point
      } else {
        do {
          const angle = rng.range(0, Math.PI * 2);
          const dist = rng.range(profile.starRadius + 420, profile.radius - 320);
          x = Math.cos(angle) * dist;
          y = Math.sin(angle) * dist;
          tries++;
        } while (!planetPositionOk(x, y, planets, profile) && tries < 60);
      }
      const radius = type === 'gasgiant' ? rng.range(60, 72) : rng.range(34, 62);
      const anomaly = rng.chance(spec.anomalyChance);
      const planet = {
        id: `${profile.index}-${i}`,
        seed: rng.int(1, 0x7fffffff),
        name: H.generatePlanetName(rng, profile.index),
        type,
        x, y,
        orbitRadius: Math.hypot(x, y),
        orbitAngle: Math.atan2(y, x),
        orbitSpeed: rng.range(0.004, 0.010) * (rng.chance(0.5) ? 1 : -1),
        radius,
        hasRing: rng.chance(spec.ringChance),
        anomaly,
        hasRelic: anomaly && rng.chance(spec.relicChance / Math.max(spec.anomalyChance, 0.01)),
        relicName: null,
        scanned: false,
        extracted: false,
        landerDone: false,
        dataValue: 50 + 20 * profile.index + rng.int(0, 40),
        surveyData: 90 + 30 * profile.index + rng.int(0, 50),
        fuelValue: rng.int(35, 55),
        sprite: null,
      };
      if (planet.hasRelic) planet.relicName = H.generateRelicName(rng);
      planets.push(planet);
    }
    // Guarantee the expedition economy: at least two true relics in sectors 1-4.
    if (profile.index <= 4) {
      let relics = planets.filter((p) => p.hasRelic);
      for (const p of planets) {
        if (relics.length >= 2) break;
        if (!p.hasRelic) {
          p.anomaly = true;
          p.hasRelic = true;
          p.relicName = H.generateRelicName(rng);
          relics.push(p);
        }
      }
    }
    return planets;
  }

  function generateAsteroidBelts(rng, profile) {
    return profile.belts.map((beltSpec, bi) => {
      const orbitRadius = rng.range(profile.starRadius + 620 + bi * 420, profile.radius - 620);
      const rocks = [];
      for (let i = 0; i < beltSpec.rocks; i++) {
        const verts = [];
        const n = rng.int(6, 9);
        for (let v = 0; v < n; v++) {
          const a = (v / n) * Math.PI * 2;
          const rr = rng.range(0.65, 1.15);
          verts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
        }
        rocks.push({
          angle: (i / beltSpec.rocks) * Math.PI * 2 + rng.range(-0.06, 0.06),
          radialOffset: rng.range(-beltSpec.width / 2, beltSpec.width / 2),
          radius: rng.range(8, 22),
          rotation: rng.range(0, Math.PI * 2),
          rotSpeed: rng.range(-0.9, 0.9),
          verts,
          x: 0, y: 0,
        });
      }
      return { orbitRadius, width: beltSpec.width, orbitSpeed: rng.range(0.010, 0.020), rocks };
    });
  }

  function generateRadiationStorms(rng, profile) {
    const storms = [];
    for (let i = 0; i < profile.stormCount; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        const angle = rng.range(0, Math.PI * 2);
        const dist = rng.range(profile.starRadius + 560, profile.radius - 420);
        x = Math.cos(angle) * dist;
        y = Math.sin(angle) * dist;
        tries++;
      } while (Math.hypot(x - 900, y - 500) < 650 && tries < 40);
      const r = rng.range(profile.stormRadius[0], profile.stormRadius[1]);
      storms.push({ x, y, rx: r * rng.range(1.0, 1.35), ry: r * rng.range(0.7, 0.95), rotation: rng.range(0, Math.PI), phase: rng.range(0, Math.PI * 2) });
    }
    return storms;
  }

  function createJumpGate(rng, profile) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = profile.radius * 0.86;
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, angle, radius: 46, spin: rng.range(0, Math.PI * 2) };
  }

  function generateSectorState(rng, profile) {
    const star = createStarEntity(rng, profile);
    const planets = generateSectorPlanets(rng, profile);
    const belts = generateAsteroidBelts(rng, profile);
    const storms = generateRadiationStorms(rng, profile);
    const gate = createJumpGate(rng, profile);
    let nexus = null;
    if (profile.index === 5) {
      const a = gate.angle + 2.2;
      const d = profile.radius * 0.78;
      nexus = { x: Math.cos(a) * d, y: Math.sin(a) * d, radius: 64, spin: 0, name: 'HELIOPAUSE NEXUS', isNexus: true };
    }
    const nebulaBlobs = [];
    const nebulaColors = ['nebulaCyan', 'nebulaViolet', 'nebulaMagenta'];
    for (let i = 0; i < 7; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(300, profile.radius - 300);
      nebulaBlobs.push({
        x: Math.cos(angle) * dist, y: Math.sin(angle) * dist,
        scale: rng.range(700, 1300), colorKey: nebulaColors[i % 3], alpha: rng.range(0.08, 0.16),
      });
    }
    // Spawn: sector 1 uses the authored point; later sectors arrive opposite their gate.
    const spawn = profile.index === 1
      ? { x: 900, y: 500 }
      : { x: Math.cos(gate.angle + Math.PI) * 950, y: Math.sin(gate.angle + Math.PI) * 950 };
    return {
      index: profile.index, name: profile.name, radius: profile.radius, profile,
      star, planets, belts, storms, gate, nexus, nebulaBlobs, spawn,
      bonusAwarded: false,
    };
  }

  H.generateSectorState = generateSectorState;
  H.createStarEntity = createStarEntity;
  H.generateSectorPlanets = generateSectorPlanets;
  H.generateAsteroidBelts = generateAsteroidBelts;
  H.generateRadiationStorms = generateRadiationStorms;
  H.createJumpGate = createJumpGate;
})();
