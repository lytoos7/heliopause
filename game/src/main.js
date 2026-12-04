// HELIOPAUSE — bootstrap, expedition state, the frame loop and click routing.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const P = H.PALETTE;
  const T = H.TUNING;

  class HeliopauseGame {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.input = new H.InputManager(canvas);
      this.audio = new H.AudioSynthesizer();
      this.textures = new H.PlanetTextureCache();
      this.spaceRenderer = new H.SpaceRenderer();
      this.hudRenderer = new H.HudRenderer();
      this.overlayRenderer = new H.OverlayRenderer();
      this.rng = new H.SeededRandom(T.worldSeed);
      this.time = 0;
      this.lastTs = 0;
      this.particles = [];
      this.camera = { x: 0, y: 0 };
      this.shake = 0;
      this.uiButtons = [];
      this.modal = 'title';
      this.paused = false;
      this.started = false;
      this.gateMessage = '';
      this.gateMessageT = 0;
      this.hover = null;
      this.target = null;
      this.highlightTrack = null;
    }

    init() {
      this.startNewExpedition();
      const shotParam = new URLSearchParams(window.location.search).get('shot');
      if (shotParam) this.setupShotScene(parseInt(shotParam, 10));
      const loop = (ts) => {
        const dt = Math.min(0.033, this.lastTs ? (ts - this.lastTs) / 1000 : 0.016);
        this.lastTs = ts;
        this.handleModalInteractions();
        this.stepSimulation(dt);
        this.renderFrame();
        this.input.endFrame();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    startNewExpedition() {
      this.levels = { thrusters: 1, tank: 1, scanner: 1, aegis: 1, warp: 1 };
      this.resources = { data: 0, relics: [] };
      this.ship = {
        x: 0, y: 0, vx: 0, vy: 0, angle: -0.7,
        fuel: 120, hull: 100, shield: 60,
        orbiting: null, orbitAngle: 0, orbitRadius: 0,
        immunity: 0, sinceDamage: 99, strandedTimer: 0, reserveUsed: false,
        thrusting: false, boosting: false, braking: false,
      };
      this.stats = {};
      H.recalculateShipStats(this);
      this.log = [];
      this.sectorProgress = {};
      this.statsDerived = { scannedTotal: 0, dataEarned: 0 };
      this.time = 0;
      this.particles = [];
      this.modal = 'title';
      this.started = false;
      this.paused = false;
      this.outcome = null;
      this.loadSector(1);
      H.appendDiscoveryLog(this, {
        planet: { name: 'HELIOS BEACON', type: 'relic' },
        tag: 'LAUNCH',
        desc: 'Expedition launched · Sector 01 calibrated',
        gold: false,
      });
    }

    loadSector(index) {
      const profile = H.SECTOR_PROFILES[index - 1];
      const rng = new H.SeededRandom(T.worldSeed + index * 7919);
      this.sector = H.generateSectorState(rng, profile);
      this.textures.buildSectorTextures(this.sector);
      this.ship.x = this.sector.spawn.x;
      this.ship.y = this.sector.spawn.y;
      this.ship.vx = 0;
      this.ship.vy = 0;
      this.ship.orbiting = null;
      this.camera.x = this.ship.x;
      this.camera.y = this.ship.y;
      this.scan = { target: null, progress: 0, active: false, pulseTimer: 0 };
      this.orbitOp = null;
      this.target = null;
      if (this.modal === 'orbit') this.modal = null;
      H.updateAsteroidOrbits(this, 0);
    }

    // Screenshot scenes (?shot=1..4): real game states, arranged for the camera.
    // Each scene drives the game's own state and systems; nothing is composited.
    setupShotScene(n) {
      this.shotMode = n;
      this.launch();
      const nameRng = new H.SeededRandom(4242);
      if (n === 1) {
        const planet = this.sector.planets[1]; // the ringed crystalline world
        planet.hasRing = true;
        planet.sprite = this.textures.renderPlanetSprite(planet);
        for (const p of [this.sector.planets[0], this.sector.planets[2]]) {
          p.scanned = true;
          this.statsDerived.scannedTotal += 1;
          this.statsDerived.dataEarned += p.dataValue;
          H.appendDiscoveryLog(this, {
            planet: p,
            tag: `+${p.dataValue} TB`,
            desc: `${H.PLANET_TYPES[p.type].label} · ${H.BIOME_NOTES[p.type]}`,
            gold: false,
          });
        }
        this.resources.data = 260;
        this.resources.relics = [H.generateRelicName(nameRng)];
        this.ship.fuel = 88;
        const away = Math.atan2(planet.y, planet.x) + 2.55;
        const d = planet.radius + 178;
        this.ship.x = planet.x + Math.cos(away) * d;
        this.ship.y = planet.y + Math.sin(away) * d;
        this.ship.angle = Math.atan2(planet.y - this.ship.y, planet.x - this.ship.x);
        this.shotAnchor = { x: this.ship.x, y: this.ship.y, angle: this.ship.angle, planet };
        this.camera.x = (this.ship.x + planet.x) / 2 + 60;
        this.camera.y = (this.ship.y + planet.y) / 2;
        this.target = { kind: 'planet', body: planet };
      } else if (n === 2) {
        const planet = this.sector.planets[4]; // the relic world of Sector 01
        planet.anomaly = true;
        planet.hasRelic = true;
        planet.relicName = H.generateRelicName(nameRng);
        planet.scanned = true;
        planet.landerDone = true;
        for (const p of [this.sector.planets[0], this.sector.planets[1]]) {
          p.scanned = true;
          this.statsDerived.scannedTotal += 1;
          H.appendDiscoveryLog(this, {
            planet: p,
            tag: `+${p.dataValue} TB`,
            desc: `${H.PLANET_TYPES[p.type].label} · ${H.BIOME_NOTES[p.type]}`,
            gold: false,
          });
        }
        this.statsDerived.scannedTotal += 1;
        this.resources.data = 420;
        this.resources.relics = [planet.relicName];
        H.appendDiscoveryLog(this, {
          planet,
          tag: '+1 RELIC',
          desc: `Relic: ${planet.relicName} · recovered intact`,
          gold: true,
        });
        this.ship.fuel = 96;
        this.ship.orbiting = planet;
        this.ship.orbitRadius = planet.radius + 88;
        this.ship.orbitAngle = -0.85;
        this.ship.x = planet.x + Math.cos(this.ship.orbitAngle) * this.ship.orbitRadius;
        this.ship.y = planet.y + Math.sin(this.ship.orbitAngle) * this.ship.orbitRadius;
        this.camera.x = planet.x - 130;
        this.camera.y = planet.y;
        this.modal = 'orbit';
        this.target = { kind: 'planet', body: planet };
      } else if (n === 3) {
        this.sectorProgress[1] = { scanned: 5, total: 5 };
        this.sectorProgress[2] = { scanned: 6, total: 6 };
        this.loadSector(3);
        this.levels = { thrusters: 2, tank: 2, scanner: 2, aegis: 3, warp: 3 };
        H.recalculateShipStats(this);
        this.resources.data = 340;
        this.resources.relics = [H.generateRelicName(nameRng), H.generateRelicName(nameRng)];
        this.statsDerived.scannedTotal = 11;
        this.ship.fuel = 121;
        this.ship.shield = 41;
        const gate = this.sector.gate;
        const dirx = gate.x / Math.hypot(gate.x, gate.y), diry = gate.y / Math.hypot(gate.x, gate.y);
        const storm = this.sector.storms[0];
        storm.x = gate.x - dirx * 520;
        storm.y = gate.y - diry * 520;
        this.ship.x = storm.x;
        this.ship.y = storm.y;
        this.ship.angle = Math.atan2(gate.y - this.ship.y, gate.x - this.ship.x);
        this.shotAnchor = { x: this.ship.x, y: this.ship.y, angle: this.ship.angle };
        this.camera.x = this.ship.x + dirx * 250;
        this.camera.y = this.ship.y + diry * 250;
        this.target = { kind: 'gate', body: gate };
      } else if (n === 4) {
        this.sectorProgress[1] = { scanned: 5, total: 5 };
        this.loadSector(2);
        this.levels = { thrusters: 2, tank: 2, scanner: 2, aegis: 1, warp: 2 };
        H.recalculateShipStats(this);
        this.resources.data = 300; // Quantum Scanner Lv.3 (220 TB) is affordable
        this.resources.relics = [H.generateRelicName(nameRng)];
        this.highlightTrack = 'scanner';
        this.ship.fuel = 150;
        this.modal = 'hangar';
      }
    }

    maintainShotScene() {
      const ship = this.ship;
      if (this.shotMode === 1 && this.shotAnchor) {
        const a = this.shotAnchor;
        ship.x = a.x; ship.y = a.y; ship.angle = a.angle;
        ship.vx = 0; ship.vy = 0;
        ship.thrusting = true;
        ship.boosting = false;
        this.scan.active = true;
        this.scan.target = a.planet;
        this.scan.progress = 0.72;
      } else if (this.shotMode === 3 && this.shotAnchor) {
        const a = this.shotAnchor;
        ship.x = a.x; ship.y = a.y; ship.angle = a.angle;
        ship.vx = 0; ship.vy = 0;
        ship.thrusting = true;
        ship.boosting = true;
      } else if (this.shotMode === 2 && ship.orbiting) {
        ship.orbitAngle = -2.35; // hold the ship up-left of the relic world, in frame
      }
    }

    launch() {
      this.audio.unlock();
      this.started = true;
      this.modal = null;
    }

    loseExpedition(reason) {
      this.modal = 'lost';
      this.outcome = { won: false, reason };
      this.spawnParticleBurst(this.ship.x, this.ship.y, { count: 46, color: P.critical, speed: 240, life: 0.9 });
    }

    stepSimulation(dt) {
      this.time += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.3);
      if (this.gateMessageT > 0) this.gateMessageT = Math.max(0, this.gateMessageT - dt);
      H.updateAsteroidOrbits(this, dt);
      H.updateOrbitMotion(this, dt);
      if (!this.started || this.modal === 'won' || this.modal === 'lost') {
        this.updateParticles(dt);
        return;
      }
      const frozen = this.paused || this.modal === 'hangar' || this.modal === 'starmap';
      if (!frozen) {
        if (this.modal !== 'orbit') H.updateShipKinematics(this, dt);
        if (this.ship.thrusting) {
          const tailX = this.ship.x - Math.cos(this.ship.angle) * 19;
          const tailY = this.ship.y - Math.sin(this.ship.angle) * 19;
          this.spawnParticleBurst(tailX, tailY, {
            count: 1,
            color: this.ship.boosting ? P.boostA : P.thrusterA,
            speed: 24, life: 0.42,
          });
        }
        H.updatePlanetScanner(this, dt);
        if (H.updateSurveyOperations) H.updateSurveyOperations(this, dt);
        H.updateSolarScoop(this, dt);
        H.updateHazardInteractions(this, dt);
        H.clampShipToSectorBoundary(this);
        this.updateExpeditionState(dt);
      }
      if (this.shotMode) this.maintainShotScene(dt);
      else H.updateCameraFollow(this, dt);
      this.updateParticles(dt);
      H.updateTargetSelection(this);
      const gate = this.sector.gate;
      this.nearGate = Math.hypot(this.ship.x - gate.x, this.ship.y - gate.y) < gate.radius + 34;
      this.scanCandidate = null;
      let bestD = Infinity;
      for (const planet of this.sector.planets) {
        if (planet.scanned) continue;
        const d = Math.hypot(this.ship.x - planet.x, this.ship.y - planet.y) - planet.radius;
        if (d < this.stats.scanRange && d < bestD) { bestD = d; this.scanCandidate = planet; }
      }
    }

    updateExpeditionState(dt) {
      const ship = this.ship;
      if (ship.fuel <= 0 && !ship.reserveUsed && !ship.orbiting) {
        ship.reserveUsed = true;
        ship.fuel += T.emergencyReserveFuel;
        this.gateMessage = `EMERGENCY RESERVE CELL FIRED · +${T.emergencyReserveFuel} FUEL`;
        this.gateMessageT = 3;
        this.audio.playDiscoveryChime();
      }
      if (ship.fuel <= 0 && !ship.orbiting && !this.scooping) {
        ship.strandedTimer += dt;
        if (ship.strandedTimer > T.strandedLimit) {
          this.loseExpedition('stranded');
          return;
        }
      } else {
        ship.strandedTimer = 0;
      }
      if (ship.hull <= 0) this.loseExpedition('hull');
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.985;
        pt.vy *= 0.985;
      }
    }

    spawnParticleBurst(x, y, opts) {
      const count = opts.count || 12;
      const speed = opts.speed || 140;
      const life = opts.life || 0.6;
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= T.maxParticles) this.particles.shift();
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.7);
        this.particles.push({
          x, y,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: life * (0.5 + Math.random() * 0.5), maxLife: life,
          size: 1.2 + Math.random() * 2.2,
          color: opts.color || P.dataAccent,
        });
      }
    }

    renderFrame() {
      this.uiButtons = [];
      this.spaceRenderer.renderWorld(this.ctx, this);
      this.hudRenderer.renderHud(this.ctx, this);
      this.overlayRenderer.renderActiveOverlay(this.ctx, this);
    }

    handleModalInteractions() {
      const input = this.input;
      let click;
      while ((click = input.consumeClick()) !== null) this.handleClick(click);
      if (this.modal === 'title') {
        if (input.wasPressed('Enter')) this.launch();
        return;
      }
      if (this.modal === 'won' || this.modal === 'lost') return;
      if (input.wasPressed('Escape') || input.wasPressed('KeyP')) {
        if (this.modal === 'orbit') H.enterPlanetOrbit(this);
        else if (this.modal) this.modal = null;
        else this.paused = !this.paused;
        return;
      }
      if (this.paused) return;
      if (input.wasPressed('KeyU')) { this.modal = this.modal === 'hangar' ? null : 'hangar'; return; }
      if (input.wasPressed('KeyM')) { this.modal = this.modal === 'starmap' ? null : 'starmap'; return; }
      if (this.modal) return;
      if (input.wasPressed('KeyE')) {
        if (this.ship.orbiting) H.enterPlanetOrbit(this);
        else if (!H.enterPlanetOrbit(this)) H.attemptSectorJump(this);
      }
      if (this.ship.orbiting) {
        if (input.wasPressed('Digit1')) H.triggerSurfaceExtraction(this);
        if (input.wasPressed('Digit2')) H.launchRelicLander(this);
      }
    }

    handleClick(click) {
      this.audio.unlock();
      if (this.modal === 'title') {
        this.launch();
        return;
      }
      if (this.modal === 'won' || this.modal === 'lost') {
        for (const btn of this.uiButtons) {
          if (this.pointInRect(click, btn) && btn.action === 'restart') {
            this.startNewExpedition();
            this.launch();
          }
        }
        return;
      }
      for (const btn of this.uiButtons) {
        if (this.pointInRect(click, btn)) {
          this.runUiAction(btn.action);
          return;
        }
      }
      if (this.modal) return;
      // World click: set a target.
      const wx = this.camera.x + (click.x - T.canvasW / 2);
      const wy = this.camera.y + (click.y - T.canvasH / 2);
      for (const planet of this.sector.planets) {
        if (Math.hypot(wx - planet.x, wy - planet.y) < planet.radius + 14) {
          this.target = { kind: 'planet', body: planet };
          return;
        }
      }
      const gate = this.sector.gate;
      if (Math.hypot(wx - gate.x, wy - gate.y) < gate.radius + 16) {
        this.target = { kind: 'gate', body: gate };
        return;
      }
      if (this.sector.nexus && Math.hypot(wx - this.sector.nexus.x, wy - this.sector.nexus.y) < this.sector.nexus.radius + 16) {
        this.target = { kind: 'nexus', body: this.sector.nexus };
      }
    }

    pointInRect(point, rect) {
      return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
    }

    runUiAction(action) {
      if (action === 'hangar') this.modal = 'hangar';
      else if (action === 'starmap') this.modal = 'starmap';
      else if (action === 'extract') H.triggerSurfaceExtraction(this);
      else if (action === 'lander') H.launchRelicLander(this);
      else if (action === 'repair') H.purchaseHullRepair(this);
      else if (action === 'emergencyFuel') H.purchaseEmergencyFuel(this);
      else if (action.startsWith('buy:')) H.purchaseShipUpgrade(this, action.slice(4));
    }
  }

  H.HeliopauseGame = HeliopauseGame;

  window.addEventListener('load', () => {
    const canvas = document.getElementById('game');
    const game = new HeliopauseGame(canvas);
    H.game = game;
    game.init();
    const status = document.getElementById('status');
    if (status) status.textContent = 'HELIOPAUSE ready. Press Enter to launch the expedition.';
  });
})();
