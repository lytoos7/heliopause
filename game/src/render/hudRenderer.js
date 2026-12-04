// HELIOPAUSE — HUD rendering: telemetry, objective, radar, discovery log, nav.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const P = H.PALETTE;
  const T = H.TUNING;
  const L = H.HUD_LAYOUT;

  function drawPanel(ctx, x, y, w, h) {
    ctx.fillStyle = P.glass;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = P.panelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = P.cornerTick;
    ctx.lineWidth = 2;
    const c = 9;
    ctx.beginPath();
    ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
    ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
    ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
    ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
    ctx.stroke();
  }

  function bar(ctx, x, y, w, h, frac, color) {
    ctx.fillStyle = 'rgba(148,163,184,0.16)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  }

  function objectiveText(game) {
    const sector = game.sector;
    if (sector.index === 5) {
      return {
        line: `OBJECTIVE: Activate the Heliopause Nexus · Warp T4 + ${T.relicGoal} Relics [${Math.min(game.resources.relics.length, T.relicGoal)}/${T.relicGoal}]`,
        target: game.target,
      };
    }
    const req = sector.profile.gateRequires;
    const bits = [];
    if (req.scanned > 0) bits.push(`Scan ${req.scanned} Worlds`);
    bits.push(`Warp T${req.warpTier}`);
    if (req.relics > 0) bits.push(`${req.relics} Relic${req.relics > 1 ? 's' : ''}`);
    const done = H.gateRequirementsMet(game);
    const progress = req.scanned > 0 ? `[${Math.min(H.scannedCount(game), req.scanned)}/${req.scanned}]` : `[${game.resources.relics.length}/${Math.max(req.relics, 1)}]`;
    return {
      line: done
        ? 'OBJECTIVE: Jump Gate open — burn for the gate and press E'
        : `OBJECTIVE: ${bits.join(' · ')} to open the Jump Gate ${progress}`,
      target: game.target,
    };
  }

  class HudRenderer {
    renderHud(ctx, game) {
      if (!game.started) return;
      this.drawResourceTelemetryPanel(ctx, game);
      this.drawObjectiveTargetBar(ctx, game);
      this.drawSectorRadarMinimap(ctx, game);
      this.drawDiscoveryLogPanel(ctx, game);
      this.drawContextualActionBar(ctx, game);
      this.drawNavigationSystemsPanel(ctx, game);
      this.drawOffscreenTargetPointer(ctx, game);
      this.drawHoverTooltip(ctx, game);
      if (game.gateMessageT > 0 && game.gateMessage) {
        ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        const w = ctx.measureText(game.gateMessage).width + 36;
        drawPanel(ctx, (T.canvasW - w) / 2, 96, w, 34);
        ctx.fillStyle = P.critical;
        ctx.fillText(game.gateMessage, T.canvasW / 2, 118);
      }
      if (game.paused && game.modal === null) {
        ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = P.text;
        ctx.fillText('PAUSED', T.canvasW / 2, T.canvasH / 2);
      }
      ctx.textAlign = 'left';
    }

    drawResourceTelemetryPanel(ctx, game) {
      const { x, y, w } = L.telemetry;
      const ship = game.ship, stats = game.stats;
      drawPanel(ctx, x, y, w, L.telemetry.h);
      ctx.textAlign = 'left';
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.dataAccent;
      ctx.fillText('HELIOPAUSE', x + 12, y + 20);
      ctx.font = '600 11px Consolas, monospace';
      ctx.fillStyle = P.relicGold;
      const badge = `SECTOR 0${game.sector.index} · ${game.sector.name}`;
      ctx.textAlign = 'right';
      ctx.fillText(badge, x + w - 12, y + 20);
      ctx.textAlign = 'left';

      const rows = [
        { label: 'FUEL', value: ship.fuel, max: stats.fuelCapacity, color: ship.fuel < stats.fuelCapacity * 0.2 ? P.critical : P.fuelGreen },
        { label: 'HULL', value: ship.hull, max: stats.maxHull, color: P.hullBlue },
        { label: 'SHLD', value: ship.shield, max: stats.maxShield, color: P.shieldViolet },
      ];
      rows.forEach((row, i) => {
        const ry = y + 34 + i * 26;
        ctx.font = '600 11px Consolas, monospace';
        ctx.fillStyle = P.textDim;
        ctx.fillText(row.label, x + 12, ry + 13);
        bar(ctx, x + 58, ry + 2, 168, 11, row.value / row.max, row.color);
        ctx.fillStyle = P.text;
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.ceil(row.value)} / ${row.max}`, x + w - 12, ry + 13);
        ctx.textAlign = 'left';
      });

      const boxes = [
        { label: 'DATA', value: `${Math.floor(game.resources.data)} TB`, color: P.text },
        { label: 'RELICS', value: `${game.resources.relics.length} / ${T.relicGoal}`, color: P.relicGold },
        { label: 'WARP', value: `TIER ${stats.warpTier}`, color: P.gateActive },
      ];
      boxes.forEach((box, i) => {
        const bx = x + 12 + i * 100;
        const by = y + 122;
        ctx.strokeStyle = P.panelBorder;
        ctx.strokeRect(bx + 0.5, by + 0.5, 94, 32);
        ctx.font = '600 9px Consolas, monospace';
        ctx.fillStyle = P.textDim;
        ctx.fillText(box.label, bx + 8, by + 12);
        ctx.font = '700 14px Consolas, monospace';
        ctx.fillStyle = box.color;
        ctx.fillText(box.value, bx + 8, by + 28);
      });
    }

    drawObjectiveTargetBar(ctx, game) {
      const { x, y, w, h } = L.objective;
      drawPanel(ctx, x, y, w, h);
      const obj = objectiveText(game);
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.dataAccent;
      ctx.fillText('◇', x + 12, y + 24);
      ctx.fillStyle = P.text;
      ctx.fillText(obj.line, x + 32, y + 24);
      ctx.strokeStyle = P.panelBorder;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 34);
      ctx.lineTo(x + w - 12, y + 34);
      ctx.stroke();
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      let line2;
      const target = game.target;
      if (game.gateMessageT > 0 && game.gateMessage) {
        ctx.fillStyle = P.critical;
        line2 = game.gateMessage;
      } else if (target && target.kind === 'planet') {
        const p = target.body;
        const d = Math.round(Math.hypot(game.ship.x - p.x, game.ship.y - p.y));
        line2 = `TARGET: ${p.name} [${H.PLANET_TYPES[p.type].label}] · ${d}u · ${p.scanned ? 'CHARTED' : 'UNSCANNED'}`;
      } else if (target && target.kind === 'gate') {
        const g = target.body;
        const d = Math.round(Math.hypot(game.ship.x - g.x, game.ship.y - g.y));
        line2 = `TARGET: JUMP GATE · ${d}u · ${H.gateRequirementsMet(game) ? 'READY' : 'LOCKED'}`;
      } else if (target && target.kind === 'nexus') {
        line2 = 'TARGET: HELIOPAUSE NEXUS · ORBIT TO ACTIVATE';
      } else {
        const g = game.sector.gate;
        const d = Math.round(Math.hypot(game.ship.x - g.x, game.ship.y - g.y));
        line2 = `JUMP GATE · ${d}u ${this.bearing(game.ship, g)} · click a planet to set a target`;
      }
      ctx.fillText(line2, x + 12, y + 54);
    }

    bearing(from, to) {
      const dirs = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
      const a = Math.atan2(-(to.y - from.y), to.x - from.x);
      const idx = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
      return dirs[idx];
    }

    drawSectorRadarMinimap(ctx, game) {
      const R = L.radar;
      drawPanel(ctx, R.x, R.y, R.w, R.h);
      ctx.font = '600 10px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('SECTOR RADAR', R.x + 12, R.y + 16);
      ctx.textAlign = 'right';
      ctx.fillText('1:18', R.x + R.w - 12, R.y + 16);
      ctx.textAlign = 'left';
      const jitter = game.inRadiation ? Math.sin(game.time * 40) * 1.6 : 0;
      const cx = R.cx + jitter, cy = R.cy;
      const scale = R.r / game.sector.radius;
      ctx.strokeStyle = P.panelBorder;
      ctx.beginPath(); ctx.arc(cx, cy, R.r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R.r * 0.55, 0, Math.PI * 2); ctx.stroke();
      // Star.
      ctx.fillStyle = P.starMid;
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      // Planet orbit rings + dots.
      for (const planet of game.sector.planets) {
        ctx.strokeStyle = 'rgba(139,163,199,0.25)';
        ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.arc(cx, cy, planet.orbitRadius * scale, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = planet.scanned ? H.PLANET_TYPES[planet.type].colors[1] : '#5A769A';
        ctx.beginPath();
        ctx.arc(cx + planet.x * scale, cy + planet.y * scale, planet.scanned ? 3 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Storms.
      ctx.fillStyle = P.radiationA;
      ctx.globalAlpha = 0.5;
      for (const s of game.sector.storms) {
        ctx.beginPath();
        ctx.arc(cx + s.x * scale, cy + s.y * scale, Math.max(3, s.rx * scale), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Gate diamond.
      const gate = game.sector.gate;
      ctx.save();
      ctx.translate(cx + gate.x * scale, cy + gate.y * scale);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = H.gateRequirementsMet(game) ? P.gateActive : P.gateLocked;
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();
      if (game.sector.nexus) {
        ctx.fillStyle = P.relicGold;
        ctx.fillRect(cx + game.sector.nexus.x * scale - 3, cy + game.sector.nexus.y * scale - 3, 6, 6);
      }
      // Ship wedge.
      ctx.save();
      ctx.translate(cx + game.ship.x * scale, cy + game.ship.y * scale);
      ctx.rotate(game.ship.angle);
      ctx.fillStyle = P.text;
      ctx.beginPath();
      ctx.moveTo(5, 0); ctx.lineTo(-3.4, -3); ctx.lineTo(-3.4, 3); ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Footer.
      ctx.font = '10px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      const sx = Math.round(game.ship.x), sy = Math.round(game.ship.y);
      ctx.fillText(`X:${sx >= 0 ? '+' : ''}${sx} Y:${sy >= 0 ? '+' : ''}${sy}`, R.x + 12, R.y + R.h - 10);
      const gd = Math.round(Math.hypot(game.ship.x - gate.x, game.ship.y - gate.y));
      ctx.textAlign = 'right';
      ctx.fillText(`GATE ${gd}u`, R.x + R.w - 12, R.y + R.h - 10);
      ctx.textAlign = 'left';
    }

    drawDiscoveryLogPanel(ctx, game) {
      const { x, y, w, h } = L.log;
      drawPanel(ctx, x, y, w, h);
      ctx.font = '600 11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('DISCOVERY LOG', x + 12, y + 18);
      ctx.fillStyle = P.dataAccent;
      ctx.textAlign = 'right';
      ctx.fillText(`${String(game.statsDerived.scannedTotal).padStart(2, '0')} FOUND`, x + w - 12, y + 18);
      ctx.textAlign = 'left';
      const entries = game.log.slice(0, 4);
      entries.forEach((entry, i) => {
        const ey = y + 28 + i * 43;
        const fresh = game.time - entry.at < 3;
        if (fresh) {
          ctx.fillStyle = 'rgba(0,229,255,0.08)';
          ctx.fillRect(x + 6, ey, w - 12, 40);
        }
        ctx.fillStyle = H.PLANET_TYPES[entry.biome].colors[1];
        ctx.fillRect(x + 12, ey + 6, 6, 26);
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = entry.gold ? P.relicGold : P.text;
        ctx.fillText(`S${entry.sectorIndex} · ${entry.planetName}`, x + 26, ey + 16);
        ctx.font = '600 11px Consolas, monospace';
        ctx.fillStyle = entry.gold ? P.relicGold : P.dataAccent;
        ctx.textAlign = 'right';
        ctx.fillText(entry.tag, x + w - 12, ey + 16);
        ctx.textAlign = 'left';
        ctx.font = '11px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = P.textDim;
        ctx.fillText(entry.desc.slice(0, 52), x + 26, ey + 32);
      });
    }

    drawContextualActionBar(ctx, game) {
      const A = L.actionCapsule;
      drawPanel(ctx, A.x, A.y, A.w, A.h);
      ctx.font = '600 12px Consolas, monospace';
      ctx.textAlign = 'center';
      let text = null;
      let progress = -1;
      if (game.orbitOp) {
        text = game.orbitOp.type === 'extract' ? 'EXTRACTING SURFACE…' : 'RELIC LANDER DESCENDING…';
        progress = game.orbitOp.t / game.orbitOp.dur;
      } else if (game.scan.active && game.scan.target) {
        text = `SCANNING ${game.scan.target.name}…`;
        progress = game.scan.progress;
      } else if (game.ship.orbiting) {
        text = '[1] EXTRACT DATA & FUEL   [2] RELIC LANDER   [E] BREAK ORBIT';
      } else if (game.nearGate) {
        text = '[E] ENGAGE JUMP GATE';
      } else if (game.inScoopZone) {
        text = '[R] SOLAR FUEL SCOOP';
      } else if (game.scanCandidate) {
        text = `[SPACE] SCAN ${game.scanCandidate.name}`;
      }
      if (text) {
        ctx.fillStyle = P.text;
        ctx.fillText(text, A.x + A.w / 2, A.y + 20);
        if (progress >= 0) bar(ctx, A.x + 60, A.y + 28, A.w - 120, 6, progress, P.dataAccent);
      }
      const C = L.controlStrip;
      drawPanel(ctx, C.x, C.y, C.w, C.h);
      ctx.font = '10.5px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('[WASD] Fly  [SHIFT] Boost  [SPACE] Scan  [E] Orbit  [U] Hangar  [M] Star Map', C.x + C.w / 2, C.y + 22);
      ctx.textAlign = 'left';
    }

    drawNavigationSystemsPanel(ctx, game) {
      const N = L.nav;
      drawPanel(ctx, N.x, N.y, N.w, N.h);
      const ship = game.ship;
      const speed = Math.round(Math.hypot(ship.vx, ship.vy));
      const heading = ((Math.round((ship.angle * 180) / Math.PI) % 360) + 360) % 360;
      ctx.font = '600 12px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('VEL', N.x + 14, N.y + 26);
      ctx.fillStyle = P.text;
      ctx.fillText(`${speed} u/s`, N.x + 52, N.y + 26);
      ctx.fillStyle = P.textDim;
      ctx.fillText('HDG', N.x + 140, N.y + 26);
      ctx.fillStyle = P.text;
      ctx.fillText(`${String(heading).padStart(3, '0')}°`, N.x + 178, N.y + 26);
      // Hazard lamp.
      const alert = game.hazardAlert && Math.sin(game.time * 6) > -0.2;
      ctx.fillStyle = game.hazardAlert ? (alert ? P.critical : 'rgba(255,59,92,0.25)') : P.fuelGreen;
      ctx.beginPath();
      ctx.arc(N.x + 268, N.y + 21, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = game.hazardAlert ? P.critical : P.textDim;
      ctx.font = '600 11px Consolas, monospace';
      const alertLabel = game.inCorona ? 'THERMAL' : game.inRadiation ? 'RADIATION' : game.ship.fuel < game.stats.fuelCapacity * 0.2 ? 'LOW FUEL' : 'CLEAR';
      ctx.fillText(game.hazardAlert ? alertLabel : 'CLEAR', N.x + 282, N.y + 26);
      // Nexus progress.
      ctx.fillStyle = P.textDim;
      ctx.fillText('HELIOPAUSE NEXUS:', N.x + 14, N.y + 58);
      ctx.fillStyle = P.relicGold;
      ctx.fillText(`${game.resources.relics.length} / ${T.relicGoal} RELICS`, N.x + 168, N.y + 58);
      for (let i = 0; i < T.relicGoal; i++) {
        ctx.fillStyle = i < game.resources.relics.length ? P.relicGold : 'rgba(139,163,199,0.25)';
        ctx.beginPath();
        ctx.arc(N.x + 268 + i * 18, N.y + 53, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Buttons (click rects are registered for main's click routing).
      const hangarBtn = { x: N.x + 14, y: N.y + 76, w: 160, h: 34, action: 'hangar' };
      const mapBtn = { x: N.x + 182, y: N.y + 76, w: 160, h: 34, action: 'starmap' };
      game.uiButtons.push(hangarBtn, mapBtn);
      for (const btn of [hangarBtn, mapBtn]) {
        ctx.strokeStyle = P.panelBorder;
        ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
        ctx.font = '600 11px Consolas, monospace';
        ctx.fillStyle = P.text;
        ctx.textAlign = 'center';
        ctx.fillText(btn.action === 'hangar' ? '[U] SHIP HANGAR' : '[M] SECTOR MAP', btn.x + btn.w / 2, btn.y + 21);
        ctx.textAlign = 'left';
      }
      if (H.hasAffordableUpgrade(game)) {
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 5);
        ctx.fillStyle = P.dataAccent;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(hangarBtn.x + hangarBtn.w - 10, hangarBtn.y + 9, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    drawOffscreenTargetPointer(ctx, game) {
      let body = null, label = '', color = P.dataAccent;
      if (game.target) {
        body = game.target.body;
        label = game.target.kind === 'planet' ? body.name : game.target.kind === 'gate' ? 'JUMP GATE' : 'NEXUS';
        color = game.target.kind === 'planet' ? P.text : P.gateActive;
      } else if (game.sector.index === 5 && game.sector.nexus) {
        body = game.sector.nexus;
        label = 'NEXUS';
        color = P.relicGold;
      } else if (H.gateRequirementsMet(game)) {
        body = game.sector.gate;
        label = 'JUMP GATE';
        color = P.gateActive;
      }
      if (!body) return;
      const sx = body.x - game.camera.x + T.canvasW / 2;
      const sy = body.y - game.camera.y + T.canvasH / 2;
      if (sx > -30 && sx < T.canvasW + 30 && sy > -30 && sy < T.canvasH + 30) return; // already visible
      const ang = Math.atan2(sy - T.canvasH / 2, sx - T.canvasW / 2);
      const ex = Math.max(52, Math.min(T.canvasW - 52, sx));
      const ey = Math.max(120, Math.min(T.canvasH - 120, sy));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-8, -7);
      ctx.lineTo(-8, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const d = Math.round(Math.hypot(game.ship.x - body.x, game.ship.y - body.y));
      ctx.font = '600 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(`${label} · ${d}u`, ex, ey + 24);
      ctx.textAlign = 'left';
    }

    drawHoverTooltip(ctx, game) {
      const hover = game.hover;
      if (!hover || game.modal !== null) return;
      let lines;
      if (hover.kind === 'planet') {
        const p = hover.body;
        const d = Math.round(Math.hypot(game.ship.x - p.x, game.ship.y - p.y));
        lines = p.scanned
          ? [`${p.name} · ${H.PLANET_TYPES[p.type].label}`, `${d}u · ${p.anomaly && !p.landerDone ? 'RELIC SIGNAL' : 'CHARTED'}`]
          : [`UNKNOWN SIGNAL`, `${d}u · UNSCANNED`];
      } else if (hover.kind === 'gate') {
        const d = Math.round(Math.hypot(game.ship.x - hover.body.x, game.ship.y - hover.body.y));
        lines = ['JUMP GATE', `${d}u · ${H.gateRequirementsMet(game) ? 'READY' : H.gateBlockedReason(game) || 'LOCKED'}`];
      } else {
        lines = ['HELIOPAUSE NEXUS', 'ORBIT TO ACTIVATE'];
      }
      ctx.font = '11px Consolas, monospace';
      const w = Math.max(...lines.map((s) => ctx.measureText(s).width)) + 20;
      let tx = hover.x + 16, ty = hover.y + 14;
      if (tx + w > T.canvasW - 8) tx = hover.x - w - 10;
      drawPanel(ctx, tx, ty, w, 40);
      ctx.fillStyle = P.text;
      ctx.fillText(lines[0], tx + 10, ty + 16);
      ctx.fillStyle = P.textDim;
      ctx.fillText(lines[1], tx + 10, ty + 31);
    }
  }

  H.HudRenderer = HudRenderer;
})();
