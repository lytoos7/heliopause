// HELIOPAUSE — world rendering: starfield, nebula, star, hazards, planets, ship.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const P = H.PALETTE;
  const T = H.TUNING;

  function starLayer(count, seed) {
    const rng = new H.SeededRandom(seed);
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({ x: rng.range(0, T.canvasW), y: rng.range(0, T.canvasH), r: rng.range(0.5, 1.7), tw: rng.range(0, Math.PI * 2), warm: rng.chance(0.25) });
    }
    return stars;
  }

  class SpaceRenderer {
    constructor() {
      this.layers = [
        { factor: 0.12, stars: starLayer(180, 101), alpha: 0.55 },
        { factor: 0.30, stars: starLayer(110, 202), alpha: 0.8 },
        { factor: 0.65, stars: starLayer(45, 303), alpha: 1.0 },
      ];
    }

    renderWorld(ctx, game) {
      const cam = game.camera;
      ctx.fillStyle = P.sectorGradient;
      ctx.fillRect(0, 0, T.canvasW, T.canvasH);
      const grad = ctx.createRadialGradient(T.canvasW / 2, T.canvasH / 2, 80, T.canvasW / 2, T.canvasH / 2, 720);
      grad.addColorStop(0, 'rgba(11,18,40,0)');
      grad.addColorStop(1, P.void);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, T.canvasW, T.canvasH);

      this.drawParallaxStarfield(ctx, game);

      ctx.save();
      if (game.shake > 0) {
        ctx.translate((Math.random() - 0.5) * game.shake * 14, (Math.random() - 0.5) * game.shake * 14);
      }
      ctx.translate(T.canvasW / 2 - cam.x, T.canvasH / 2 - cam.y);

      // Nebula blobs live in world space, far behind everything.
      const sprites = { nebulaCyan: game.textures.nebulaSprites.cyan, nebulaViolet: game.textures.nebulaSprites.violet, nebulaMagenta: game.textures.nebulaSprites.magenta };
      ctx.globalCompositeOperation = 'lighter';
      for (const blob of game.sector.nebulaBlobs) {
        const img = sprites[blob.colorKey];
        if (!img) continue;
        ctx.globalAlpha = blob.alpha;
        ctx.drawImage(img, blob.x - blob.scale / 2, blob.y - blob.scale / 2, blob.scale, blob.scale);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      this.drawTacticalGrid(ctx, game);
      this.drawStar(ctx, game);
      this.drawRadiationStorms(ctx, game);
      this.drawAsteroidBelts(ctx, game);
      this.drawPlanetsAndOrbits(ctx, game);
      this.drawJumpGate(ctx, game);
      if (game.sector.nexus) this.drawNexus(ctx, game);
      this.drawScanConeAndLander(ctx, game);
      this.drawParticles(ctx, game);
      this.drawPlayerShip(ctx, game);
      ctx.restore();
    }

    drawParallaxStarfield(ctx, game) {
      const cam = game.camera;
      for (const layer of this.layers) {
        for (const s of layer.stars) {
          let x = (s.x - cam.x * layer.factor) % T.canvasW;
          let y = (s.y - cam.y * layer.factor) % T.canvasH;
          if (x < 0) x += T.canvasW;
          if (y < 0) y += T.canvasH;
          const twinkle = 0.7 + 0.3 * Math.sin(game.time * 1.7 + s.tw);
          ctx.globalAlpha = layer.alpha * twinkle;
          ctx.fillStyle = s.warm ? '#FFE9B8' : '#CBD5E1';
          ctx.fillRect(x, y, s.r, s.r);
        }
      }
      ctx.globalAlpha = 1;
    }

    drawTacticalGrid(ctx, game) {
      const cam = game.camera;
      const step = T.gridStep;
      const x0 = Math.floor((cam.x - T.canvasW / 2) / step) * step;
      const x1 = cam.x + T.canvasW / 2;
      const y0 = Math.floor((cam.y - T.canvasH / 2) / step) * step;
      const y1 = cam.y + T.canvasH / 2;
      ctx.strokeStyle = P.grid;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = x0; x <= x1; x += step) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
      for (let y = y0; y <= y1; y += step) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
      // Sector boundary.
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = P.gateLocked;
      ctx.setLineDash([14, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, game.sector.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    drawStar(ctx, game) {
      const star = game.sector.star;
      const pulse = 1 + 0.05 * Math.sin(game.time * 1.3 + star.pulsePhase);
      const r = star.radius * pulse;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const corona = ctx.createRadialGradient(star.x, star.y, r * 0.4, star.x, star.y, r * 2.6);
      corona.addColorStop(0, P.starCore);
      corona.addColorStop(0.35, P.starMid);
      corona.addColorStop(0.7, P.starEdge);
      corona.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(star.x, star.y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = P.starCore;
      ctx.beginPath();
      ctx.arc(star.x, star.y, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      if (star.binary) {
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(star.x + r * 1.15, star.y - r * 0.5, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Scoop zone ring.
      ctx.strokeStyle = P.fuelGreen;
      ctx.globalAlpha = 0.35;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius + T.coronaOuterPad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    drawRadiationStorms(ctx, game) {
      for (const storm of game.sector.storms) {
        const pulse = 0.82 + 0.18 * Math.sin(game.time * 1.6 + storm.phase);
        ctx.save();
        ctx.translate(storm.x, storm.y);
        ctx.rotate(storm.rotation);
        ctx.scale(1, storm.ry / storm.rx);
        const g = ctx.createRadialGradient(0, 0, storm.rx * 0.1, 0, 0, storm.rx);
        g.addColorStop(0, P.radiationB);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.30 * pulse;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, storm.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.65 * pulse;
        ctx.strokeStyle = P.radiationA;
        ctx.lineWidth = 2;
        for (let i = 1; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, storm.rx * (0.38 + i * 0.2), game.time * 0.4 + i, game.time * 0.4 + i + 4.2);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    drawAsteroidBelts(ctx, game) {
      ctx.lineWidth = 1.2;
      for (const belt of game.sector.belts) {
        for (const rock of belt.rocks) {
          ctx.save();
          ctx.translate(rock.x, rock.y);
          ctx.rotate(rock.rotation);
          ctx.beginPath();
          rock.verts.forEach((v, i) => {
            const x = v.x * rock.radius, y = v.y * rock.radius;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.closePath();
          ctx.fillStyle = P.asteroid;
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.strokeStyle = P.asteroidEdge;
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }

    drawPlanetsAndOrbits(ctx, game) {
      for (const planet of game.sector.planets) {
        const size = planet.radius * 2.8;
        if (planet.sprite) ctx.drawImage(planet.sprite, planet.x - size / 2, planet.y - size / 2);
        // Orbit capture ring.
        ctx.strokeStyle = planet.scanned ? P.fuelGreen : P.markerRing;
        ctx.globalAlpha = planet.scanned ? 0.30 : 0.22;
        ctx.beginPath();
        ctx.arc(planet.x, planet.y, planet.radius + (T.orbitInnerPad + T.orbitOuterPad) / 2, 0, Math.PI * 2);
        ctx.stroke();
        // Scan state marker ring.
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2;
        if (!planet.scanned) {
          ctx.strokeStyle = P.markerRing;
          ctx.setLineDash([7, 9]);
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(planet.x, planet.y, planet.radius + 16, game.time * 0.25, game.time * 0.25 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = H.PLANET_TYPES[planet.type].colors[1];
          ctx.beginPath();
          ctx.arc(planet.x, planet.y, planet.radius + 10, 0, Math.PI * 2);
          ctx.stroke();
          if (planet.anomaly && !planet.landerDone) {
            ctx.fillStyle = P.relicGold;
            ctx.beginPath();
            ctx.arc(planet.x + planet.radius + 10, planet.y - planet.radius - 6, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
        // Labels.
        ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        if (planet.scanned) {
          ctx.fillStyle = P.text;
          ctx.fillText(planet.name, planet.x, planet.y - planet.radius - 26);
          ctx.font = '10px Consolas, monospace';
          ctx.fillStyle = H.PLANET_TYPES[planet.type].colors[1];
          ctx.fillText(H.PLANET_TYPES[planet.type].label, planet.x, planet.y - planet.radius - 13);
        } else {
          ctx.fillStyle = P.textDim;
          ctx.fillText('UNKNOWN SIGNAL', planet.x, planet.y - planet.radius - 20);
        }
        if (game.stats.relicRadar && planet.hasRelic && !planet.landerDone) {
          ctx.fillStyle = P.relicGold;
          ctx.font = '11px Consolas, monospace';
          ctx.fillText('◆ RELIC SIGNATURE', planet.x, planet.y + planet.radius + 30);
        }
      }
    }

    drawJumpGate(ctx, game) {
      const gate = game.sector.gate;
      const open = H.gateRequirementsMet(game);
      const color = open ? P.gateActive : P.gateLocked;
      gate.spin += 0.006;
      ctx.save();
      ctx.translate(gate.x, gate.y);
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, gate.radius * 2.1);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = open ? 0.55 : 0.25;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, gate.radius * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      for (let ring = 0; ring < 2; ring++) {
        ctx.save();
        ctx.rotate(gate.spin * (ring === 0 ? 1 : -1.6));
        ctx.beginPath();
        const rr = gate.radius - ring * 12;
        for (let s = 0; s < 3; s++) {
          const a0 = (s / 3) * Math.PI * 2;
          ctx.arc(0, 0, rr, a0, a0 + Math.PI * 0.52);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(open ? 'JUMP GATE · READY' : 'JUMP GATE · LOCKED', 0, gate.radius + 26);
      ctx.restore();
    }

    drawNexus(ctx, game) {
      const nexus = game.sector.nexus;
      nexus.spin += 0.004;
      ctx.save();
      ctx.translate(nexus.x, nexus.y);
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, nexus.radius * 2.4);
      glow.addColorStop(0, P.gateActive);
      glow.addColorStop(0.6, P.relicGold);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, nexus.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = P.relicGold;
      ctx.lineWidth = 2.5;
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.rotate(nexus.spin * (ring + 1) * (ring % 2 === 0 ? 1 : -1));
        ctx.strokeRect(-nexus.radius + ring * 12, -nexus.radius + ring * 12, (nexus.radius - ring * 12) * 2, (nexus.radius - ring * 12) * 2);
        ctx.restore();
      }
      ctx.fillStyle = P.gateActive;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = P.relicGold;
      ctx.fillText('HELIOPAUSE NEXUS', 0, nexus.radius + 30);
      ctx.restore();
    }

    drawScanConeAndLander(ctx, game) {
      const ship = game.ship;
      const scan = game.scan;
      if (scan.active && scan.target) {
        const planet = scan.target;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = P.dataAccent;
        ctx.globalAlpha = 0.13;
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.arc(ship.x, ship.y, game.stats.scanRange + planet.radius, ship.angle - 0.57, ship.angle + 0.57);
        ctx.closePath();
        ctx.fill();
        // Pulse rings travelling down the cone.
        for (let i = 0; i < 3; i++) {
          const frac = ((game.time * 0.9 + i / 3) % 1);
          const rr = frac * (game.stats.scanRange + planet.radius) * 0.92;
          ctx.globalAlpha = 0.30 * (1 - frac);
          ctx.strokeStyle = P.dataAccent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ship.x, ship.y, rr, ship.angle - 0.57, ship.angle + 0.57);
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
        // Progress arc around the target world.
        ctx.strokeStyle = P.dataAccent;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(planet.x, planet.y, planet.radius + 20, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
        ctx.stroke();
      }
      // Relic lander: descent capsule while the op runs, beacon once it is down.
      const op = game.orbitOp;
      if (op && op.type === 'lander') {
        const planet = op.planet;
        const frac = Math.min(1, op.t / op.dur);
        const lx = ship.x + (planet.x - ship.x) * frac;
        const ly = ship.y + (planet.y - ship.y) * frac;
        ctx.strokeStyle = P.relicGold;
        ctx.globalAlpha = 0.6;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(frac * 2.2);
        ctx.fillStyle = P.relicGold;
        ctx.fillRect(-4, -6, 8, 12);
        ctx.fillStyle = P.cockpit;
        ctx.fillRect(-4, -6, 8, 4);
        ctx.restore();
      }
      for (const planet of game.sector.planets) {
        if (!planet.landerDone) continue;
        const bx = planet.x + planet.radius * 0.55, by = planet.y - planet.radius * 0.55;
        ctx.fillStyle = P.relicGold;
        ctx.fillRect(bx - 3, by - 5, 6, 10);
        if (Math.sin(game.time * 4) > 0) {
          ctx.fillStyle = P.critical;
          ctx.beginPath();
          ctx.arc(bx, by - 8, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Extraction beam while the drone works.
      if (op && op.type === 'extract') {
        const planet = op.planet;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = P.fuelGreen;
        ctx.globalAlpha = 0.5 + 0.25 * Math.sin(game.time * 9);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.lineTo(planet.x, planet.y);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }

    drawParticles(ctx, game) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const pt of game.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * 0.9;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawPlayerShip(ctx, game) {
      const ship = game.ship;
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(ship.angle);
      // Thruster flame.
      if (ship.thrusting) {
        const flicker = 0.8 + Math.random() * 0.45;
        const len = (ship.boosting ? 44 : 28) * flicker;
        const grad = ctx.createLinearGradient(-16, 0, -16 - len, 0);
        grad.addColorStop(0, ship.boosting ? P.boostA : P.thrusterA);
        grad.addColorStop(0.4, ship.boosting ? P.boostB : P.thrusterB);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-14, -6);
        ctx.lineTo(-16 - len, 0);
        ctx.lineTo(-14, 6);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      // Neon interceptor silhouette.
      const body = new Path2D();
      body.moveTo(20, 0);
      body.lineTo(4, -6);
      body.lineTo(-8, -17);
      body.lineTo(-12, -17);
      body.lineTo(-10, -5);
      body.lineTo(-15, 0);
      body.lineTo(-10, 5);
      body.lineTo(-12, 17);
      body.lineTo(-8, 17);
      body.lineTo(4, 6);
      body.closePath();
      ctx.fillStyle = P.hull;
      ctx.fill(body);
      ctx.fillStyle = P.wingPanel;
      const wing = new Path2D();
      wing.moveTo(2, -6);
      wing.lineTo(-8, -17);
      wing.lineTo(-12, -17);
      wing.lineTo(-9, -4);
      wing.closePath();
      ctx.fill(wing);
      const wing2 = new Path2D();
      wing2.moveTo(2, 6);
      wing2.lineTo(-8, 17);
      wing2.lineTo(-12, 17);
      wing2.lineTo(-9, 4);
      wing2.closePath();
      ctx.fill(wing2);
      ctx.fillStyle = P.cockpit;
      ctx.beginPath();
      ctx.ellipse(8, 0, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P.cockpit;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.2;
      ctx.stroke(body);
      ctx.globalAlpha = 1;
      ctx.restore();
      // Orbit tether.
      if (ship.orbiting) {
        const planet = ship.orbiting;
        ctx.strokeStyle = P.dataAccent;
        ctx.globalAlpha = 0.4;
        ctx.setLineDash([4, 7]);
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.lineTo(planet.x, planet.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }
  }

  H.SpaceRenderer = SpaceRenderer;
})();
