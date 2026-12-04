// HELIOPAUSE — exploration: targeting, scanning, orbits, surveys, scoop, jumps.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const T = H.TUNING;
  const P = H.PALETTE;

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function scannedCount(game) {
    return game.sector.planets.filter((p) => p.scanned).length;
  }

  function gateRequirementsMet(game) {
    const req = game.sector.profile.gateRequires;
    if (!req) return false;
    return game.stats.warpTier >= req.warpTier
      && scannedCount(game) >= req.scanned
      && game.resources.relics.length >= req.relics;
  }

  function updateTargetSelection(game) {
    // Hover telemetry: whatever world body sits under the cursor becomes the hover.
    const m = game.input.mouse;
    const wx = game.camera.x + (m.x - T.canvasW / 2);
    const wy = game.camera.y + (m.y - T.canvasH / 2);
    game.hover = null;
    for (const planet of game.sector.planets) {
      if (Math.hypot(wx - planet.x, wy - planet.y) < planet.radius + 14) {
        game.hover = { kind: 'planet', body: planet, x: m.x, y: m.y };
        return;
      }
    }
    const gate = game.sector.gate;
    if (Math.hypot(wx - gate.x, wy - gate.y) < gate.radius + 16) {
      game.hover = { kind: 'gate', body: gate, x: m.x, y: m.y };
      return;
    }
    if (game.sector.nexus && Math.hypot(wx - game.sector.nexus.x, wy - game.sector.nexus.y) < game.sector.nexus.radius + 16) {
      game.hover = { kind: 'nexus', body: game.sector.nexus, x: m.x, y: m.y };
    }
  }

  function nearestScannable(game) {
    const ship = game.ship;
    let best = null, bestD = Infinity;
    for (const planet of game.sector.planets) {
      if (planet.scanned) continue;
      const d = dist(ship, planet) - planet.radius;
      if (d > game.stats.scanRange) continue;
      const ang = Math.atan2(planet.y - ship.y, planet.x - ship.x);
      let diff = Math.abs(ang - ship.angle) % (Math.PI * 2);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const cone = (T.scanConeDeg * Math.PI) / 180 / 2;
      if (diff <= cone || d < 60) {
        if (d < bestD) { best = planet; bestD = d; }
      }
    }
    return best;
  }

  function completeScan(game, planet) {
    planet.scanned = true;
    game.statsDerived.scannedTotal += 1;
    game.resources.data += planet.dataValue;
    game.statsDerived.dataEarned += planet.dataValue;
    appendDiscoveryLog(game, {
      planet,
      tag: `+${planet.dataValue} TB`,
      desc: `${H.PLANET_TYPES[planet.type].label} · ${H.BIOME_NOTES[planet.type]}`,
      gold: false,
    });
    game.audio.playDiscoveryChime();
    game.spawnParticleBurst(planet.x, planet.y, { count: 22, color: P.dataAccent, speed: 130, life: 0.7 });
    if (!game.sector.bonusAwarded && game.sector.planets.every((p) => p.scanned)) {
      game.sector.bonusAwarded = true;
      game.resources.data += T.sectorScanBonus;
      game.statsDerived.dataEarned += T.sectorScanBonus;
      appendDiscoveryLog(game, {
        planet: null,
        tag: `+${T.sectorScanBonus} TB`,
        desc: `Sector ${game.sector.index} fully charted · survey bonus`,
        gold: false,
      });
    }
  }

  function updatePlanetScanner(game, dt) {
    const scan = game.scan;
    const want = game.input.isDown('Space') && !game.ship.orbiting && game.modal === null && !game.paused;
    const target = want ? nearestScannable(game) : null;
    if (target) {
      if (scan.target !== target) { scan.target = target; scan.progress = 0; }
      scan.active = true;
      scan.progress += dt / game.stats.scanTime;
      scan.pulseTimer -= dt;
      if (scan.pulseTimer <= 0) {
        scan.pulseTimer = 0.28;
        game.audio.playScanPulse();
      }
      if (scan.progress >= 1) {
        completeScan(game, target);
        scan.target = null;
        scan.progress = 0;
        scan.active = false;
      }
    } else {
      scan.active = false;
      scan.target = null;
      scan.progress = Math.max(0, scan.progress - dt * 1.5);
    }
  }

  function orbitCandidate(game) {
    const ship = game.ship;
    if (Math.hypot(ship.vx, ship.vy) > T.orbitMaxSpeed) return null;
    for (const planet of game.sector.planets) {
      const d = dist(ship, planet);
      if (d > planet.radius + T.orbitInnerPad - 14 && d < planet.radius + T.orbitOuterPad + 30) return planet;
    }
    if (game.sector.nexus) {
      const n = game.sector.nexus;
      const d = dist(ship, n);
      if (d > n.radius + 40 && d < n.radius + 170) return n;
    }
    return null;
  }

  function enterPlanetOrbit(game) {
    const ship = game.ship;
    if (ship.orbiting) {
      const planet = ship.orbiting;
      ship.orbiting = null;
      game.orbitOp = null;
      if (game.modal === 'orbit') game.modal = null;
      const away = Math.atan2(ship.y - planet.y, ship.x - planet.x);
      ship.vx = Math.cos(away) * 90;
      ship.vy = Math.sin(away) * 90;
      return true;
    }
    const body = orbitCandidate(game);
    if (!body) return false;
    ship.orbiting = body;
    ship.orbitAngle = Math.atan2(ship.y - body.y, ship.x - body.x);
    ship.orbitRadius = Math.min(Math.max(dist(ship, body), body.radius + T.orbitInnerPad + 12), body.radius + T.orbitOuterPad - 12);
    if (body.isNexus) {
      attemptNexusActivation(game);
    } else {
      game.modal = 'orbit';
    }
    return true;
  }

  function triggerSurfaceExtraction(game) {
    const planet = game.ship.orbiting;
    if (!planet || planet.isNexus || planet.extracted || game.orbitOp) return false;
    game.orbitOp = { type: 'extract', t: 0, dur: T.extractTime, planet };
    return true;
  }

  function launchRelicLander(game) {
    const planet = game.ship.orbiting;
    if (!planet || planet.isNexus || !planet.anomaly || planet.landerDone || game.orbitOp) return false;
    game.orbitOp = { type: 'lander', t: 0, dur: T.landerTime, planet };
    return true;
  }

  function updateSolarScoop(game, dt) {
    const ship = game.ship;
    game.scooping = false;
    if (!game.input.isDown('KeyR') || game.modal !== null || ship.orbiting) return;
    let inZone = game.inScoopZone;
    if (!inZone) {
      for (const planet of game.sector.planets) {
        if (planet.type === 'gasgiant' && dist(ship, planet) < planet.radius + 95 && dist(ship, planet) > planet.radius + 8) {
          inZone = true;
          break;
        }
      }
    }
    if (!inZone || ship.fuel >= game.stats.fuelCapacity) return;
    game.scooping = true;
    ship.fuel = Math.min(game.stats.fuelCapacity, ship.fuel + game.stats.scoopRate * dt);
    ship.shield = Math.max(0, ship.shield - T.scoopShieldDrain * dt);
    if (Math.random() < dt * 14) {
      game.spawnParticleBurst(ship.x, ship.y, { count: 2, color: P.fuelGreen, speed: 60, life: 0.45 });
    }
  }

  function appendDiscoveryLog(game, entry) {
    game.log.unshift({
      sectorIndex: game.sector.index,
      planetName: entry.planet ? entry.planet.name : `SECTOR ${game.sector.index}`,
      biome: entry.planet ? entry.planet.type : 'oceanic',
      tag: entry.tag,
      desc: entry.desc,
      gold: !!entry.gold,
      at: game.time,
    });
    if (game.log.length > 12) game.log.length = 12;
  }

  function gateBlockedReason(game) {
    const req = game.sector.profile.gateRequires;
    if (!req) return '';
    const parts = [];
    if (game.stats.warpTier < req.warpTier) parts.push(`WARP TIER ${req.warpTier} REQUIRED`);
    if (scannedCount(game) < req.scanned) parts.push(`SCAN ${req.scanned} WORLDS (${scannedCount(game)}/${req.scanned})`);
    if (game.resources.relics.length < req.relics) parts.push(`NEEDS ${req.relics} RELIC${req.relics > 1 ? 'S' : ''} (${game.resources.relics.length}/${req.relics})`);
    return parts.join(' · ');
  }

  function attemptSectorJump(game) {
    const ship = game.ship;
    const gate = game.sector.gate;
    if (dist(ship, gate) > gate.radius + 34) return false;
    if (!gateRequirementsMet(game)) {
      game.gateMessage = `JUMP GATE LOCKED — ${gateBlockedReason(game)}`;
      game.gateMessageT = 3.2;
      return false;
    }
    game.audio.playWarpJump();
    game.spawnParticleBurst(gate.x, gate.y, { count: 60, color: P.gateActive, speed: 320, life: 1.0 });
    game.sectorProgress[game.sector.index] = {
      scanned: scannedCount(game),
      total: game.sector.planets.length,
    };
    game.loadSector(game.sector.index + 1);
    game.ship.fuel = game.stats.fuelCapacity; // gate refuel on arrival, once per sector
    appendDiscoveryLog(game, {
      planet: null,
      tag: 'JUMP',
      desc: `Entered Sector ${game.sector.index} · ${game.sector.name}`,
      gold: false,
    });
    return true;
  }

  function attemptNexusActivation(game) {
    const ship = game.ship;
    if (game.stats.warpTier >= 4 && game.resources.relics.length >= T.relicGoal) {
      game.modal = 'won';
      game.outcome = { won: true };
      game.audio.playRelicFanfare();
      game.spawnParticleBurst(game.sector.nexus.x, game.sector.nexus.y, { count: 90, color: P.relicGold, speed: 380, life: 1.3 });
    } else {
      game.gateMessage = `NEXUS DORMANT — NEEDS WARP TIER 4 AND ${T.relicGoal} RELICS (${game.resources.relics.length}/${T.relicGoal})`;
      game.gateMessageT = 3.4;
      ship.orbiting = null;
    }
  }

  // Timed orbit operations: the drone and the lander run here until they land.
  function updateSurveyOperations(game, dt) {
    const op = game.orbitOp;
    if (!op) return;
    op.t += dt;
    if (op.type === 'lander' && Math.random() < dt * 8) {
      const p = op.planet;
      game.spawnParticleBurst(p.x, p.y - p.radius, { count: 1, color: P.relicGold, speed: 40, life: 0.5 });
    }
    if (op.t < op.dur) return;
    game.orbitOp = null;
    const planet = op.planet;
    if (op.type === 'extract') {
      planet.extracted = true;
      game.resources.data += planet.surveyData;
      game.statsDerived.dataEarned += planet.surveyData;
      game.ship.fuel = Math.min(game.stats.fuelCapacity, game.ship.fuel + planet.fuelValue);
      appendDiscoveryLog(game, {
        planet,
        tag: `+${planet.surveyData} TB`,
        desc: `Surface extraction · +${planet.fuelValue} fuel skimmed`,
        gold: false,
      });
      game.audio.playDiscoveryChime();
      game.spawnParticleBurst(planet.x, planet.y, { count: 18, color: P.fuelGreen, speed: 120, life: 0.6 });
    } else if (op.type === 'lander') {
      planet.landerDone = true;
      if (planet.hasRelic) {
        game.resources.relics.push(planet.relicName);
        appendDiscoveryLog(game, {
          planet,
          tag: '+1 RELIC',
          desc: `Relic: ${planet.relicName} · recovered intact`,
          gold: true,
        });
        game.audio.playRelicFanfare();
        game.spawnParticleBurst(planet.x, planet.y, { count: 30, color: P.relicGold, speed: 170, life: 0.9 });
      } else {
        game.resources.data += T.falseAnomalyData;
        game.statsDerived.dataEarned += T.falseAnomalyData;
        appendDiscoveryLog(game, {
          planet,
          tag: `+${T.falseAnomalyData} TB`,
          desc: 'False anomaly · dense data core recovered instead',
          gold: false,
        });
        game.audio.playDiscoveryChime();
      }
    }
  }

  H.updateTargetSelection = updateTargetSelection;
  H.updatePlanetScanner = updatePlanetScanner;
  H.updateSurveyOperations = updateSurveyOperations;
  H.enterPlanetOrbit = enterPlanetOrbit;
  H.triggerSurfaceExtraction = triggerSurfaceExtraction;
  H.launchRelicLander = launchRelicLander;
  H.updateSolarScoop = updateSolarScoop;
  H.appendDiscoveryLog = appendDiscoveryLog;
  H.attemptSectorJump = attemptSectorJump;
  H.gateRequirementsMet = gateRequirementsMet;
  H.gateBlockedReason = gateBlockedReason;
  H.scannedCount = scannedCount;
})();
