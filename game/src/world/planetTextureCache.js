// HELIOPAUSE — offscreen planet sprites and nebula backdrops, rendered once per sector.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const P = H.PALETTE;

  function makeCanvas(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  }

  class PlanetTextureCache {
    constructor() {
      this.nebulaSprites = {};
    }

    buildSectorTextures(sector) {
      for (const planet of sector.planets) {
        planet.sprite = this.renderPlanetSprite(planet);
      }
      if (!this.nebulaSprites.cyan) {
        this.nebulaSprites.cyan = this.renderNebulaBackdrop(P.nebulaCyan);
        this.nebulaSprites.violet = this.renderNebulaBackdrop(P.nebulaViolet);
        this.nebulaSprites.magenta = this.renderNebulaBackdrop(P.nebulaMagenta);
      }
    }

    renderNebulaBackdrop(color) {
      const size = 512;
      const c = makeCanvas(size);
      const ctx = c.getContext('2d');
      const rng = new H.SeededRandom(color.length * 7919 + size);
      for (let i = 0; i < 9; i++) {
        const x = rng.range(90, size - 90);
        const y = rng.range(90, size - 90);
        const r = rng.range(70, 170);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = rng.range(0.10, 0.22);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.globalAlpha = 1;
      return c;
    }

    renderPlanetSprite(planet) {
      const size = Math.ceil(planet.radius * 2.8);
      const c = makeCanvas(size);
      const ctx = c.getContext('2d');
      const cx = size / 2, cy = size / 2, r = planet.radius;
      const rng = new H.SeededRandom(planet.seed);
      const spec = H.PLANET_TYPES[planet.type];
      const [base, mid, bright] = spec.colors;

      // Ring back half, behind the disc.
      if (planet.hasRing) this.drawRing(ctx, cx, cy, r, mid, true);

      // Atmosphere halo.
      const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.4);
      halo.addColorStop(0, mid);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);
      ctx.globalAlpha = 1;

      // Disc.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = base;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      this.drawSurfaceBiome(ctx, planet, rng, cx, cy, r, { base, mid, bright });
      this.drawTerminatorLighting(ctx, cx, cy, r);
      ctx.restore();

      // Rim light on the star-facing edge.
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.strokeStyle = mid;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (planet.hasRing) this.drawRing(ctx, cx, cy, r, mid, false);
      return c;
    }

    drawRing(ctx, cx, cy, r, color, backHalf) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, backHalf ? Math.PI : 0, backHalf ? Math.PI * 2 : Math.PI);
      ctx.strokeStyle = color;
      ctx.globalAlpha = backHalf ? 0.35 : 0.75;
      ctx.lineWidth = r * 0.16;
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawSurfaceBiome(ctx, planet, rng, cx, cy, r, colors) {
      const { mid, bright } = colors;
      if (planet.type === 'oceanic') {
        ctx.fillStyle = mid;
        for (let i = 0; i < 7; i++) {
          const x = cx + rng.range(-r * 0.75, r * 0.75);
          const y = cy + rng.range(-r * 0.75, r * 0.75);
          ctx.globalAlpha = rng.range(0.35, 0.7);
          ctx.beginPath();
          ctx.ellipse(x, y, rng.range(r * 0.14, r * 0.4), rng.range(r * 0.1, r * 0.28), rng.range(0, 3), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = bright;
        ctx.globalAlpha = 0.8;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 0.16);
        ctx.fillRect(cx - r, cy + r * 0.84, r * 2, r * 0.16);
      } else if (planet.type === 'crystalline') {
        ctx.strokeStyle = bright;
        for (let i = 0; i < 12; i++) {
          ctx.globalAlpha = rng.range(0.3, 0.85);
          ctx.lineWidth = rng.range(0.8, 2.0);
          let x = cx + rng.range(-r, r) * 0.8;
          let y = cy + rng.range(-r, r) * 0.8;
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let s = 0; s < 3; s++) {
            x += rng.range(-r * 0.3, r * 0.3);
            y += rng.range(-r * 0.3, r * 0.3);
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = mid;
        for (let i = 0; i < 5; i++) {
          ctx.globalAlpha = rng.range(0.15, 0.35);
          ctx.beginPath();
          ctx.arc(cx + rng.range(-r * 0.7, r * 0.7), cy + rng.range(-r * 0.7, r * 0.7), rng.range(r * 0.1, r * 0.3), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (planet.type === 'volcanic') {
        ctx.strokeStyle = mid;
        for (let i = 0; i < 10; i++) {
          ctx.globalAlpha = rng.range(0.5, 1.0);
          ctx.lineWidth = rng.range(1.2, 3.0);
          let x = cx + rng.range(-r * 0.8, r * 0.8);
          let y = cy + rng.range(-r * 0.8, r * 0.8);
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let s = 0; s < 4; s++) {
            x += rng.range(-r * 0.35, r * 0.35);
            y += rng.range(-r * 0.35, r * 0.35);
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = bright;
        for (let i = 0; i < 14; i++) {
          ctx.globalAlpha = rng.range(0.4, 0.95);
          ctx.beginPath();
          ctx.arc(cx + rng.range(-r * 0.85, r * 0.85), cy + rng.range(-r * 0.85, r * 0.85), rng.range(1, 3), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (planet.type === 'gasgiant') {
        const bands = 9;
        for (let i = 0; i < bands; i++) {
          const y0 = cy - r + (i / bands) * r * 2;
          ctx.fillStyle = i % 2 === 0 ? mid : bright;
          ctx.globalAlpha = 0.30 + (i % 3) * 0.12;
          ctx.beginPath();
          ctx.moveTo(cx - r, y0);
          for (let x = -r; x <= r; x += 8) {
            ctx.lineTo(cx + x, y0 + Math.sin(x * 0.05 + i * 1.7) * r * 0.05);
          }
          ctx.lineTo(cx + r, y0 + (r * 2) / bands + 4);
          ctx.lineTo(cx - r, y0 + (r * 2) / bands + 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = bright;
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.3, cy + r * 0.25, r * 0.22, r * 0.12, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (planet.type === 'relic') {
        ctx.strokeStyle = mid;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.6;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.arc(cx, cy, Math.abs(i) * r * 0.28 + r * 0.12, 0, Math.PI * 2);
          ctx.globalAlpha = 0.25 + Math.abs(2 - Math.abs(i)) * 0.2;
          ctx.stroke();
        }
        ctx.globalAlpha = 0.9;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
          ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
          ctx.stroke();
        }
        ctx.fillStyle = bright;
        for (let i = 0; i < 10; i++) {
          const a = rng.range(0, Math.PI * 2);
          const d = rng.range(r * 0.2, r * 0.9);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.range(1.5, 3.2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    drawTerminatorLighting(ctx, cx, cy, r) {
      // Light falls from the sector star (world origin); sprites shade the far side.
      const shade = ctx.createLinearGradient(cx - r, cy - r * 0.4, cx + r, cy + r * 0.4);
      shade.addColorStop(0, 'rgba(255,255,255,0.10)');
      shade.addColorStop(0.45, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(2,4,12,0.55)');
      ctx.fillStyle = shade;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }

  H.PlanetTextureCache = PlanetTextureCache;
})();
