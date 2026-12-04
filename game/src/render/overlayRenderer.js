// HELIOPAUSE — overlays: title, orbit survey card, hangar, star map, outcomes.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const P = H.PALETTE;
  const T = H.TUNING;
  const L = H.HUD_LAYOUT;
  const CATALOG = H.UPGRADE_CATALOG;

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = P.glass;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = P.panelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = P.cornerTick;
    ctx.lineWidth = 2;
    const c = 10;
    ctx.beginPath();
    ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
    ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
    ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
    ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
    ctx.stroke();
  }

  function dim(ctx) {
    ctx.fillStyle = 'rgba(5,8,20,0.72)';
    ctx.fillRect(0, 0, T.canvasW, T.canvasH);
  }

  function costText(cost) {
    if (!cost) return 'MAX';
    return cost.relics ? `${cost.data} TB + ${cost.relics} RELIC${cost.relics > 1 ? 'S' : ''}` : `${cost.data} TB`;
  }

  function levelEffect(track, levelIdx) {
    const lv = CATALOG[track].levels[levelIdx];
    switch (track) {
      case 'thrusters': return `${lv.maxSpeed} u/s · burn ×${lv.burn.toFixed(2)}`;
      case 'tank': return `${lv.capacity} fuel · scoop ${lv.scoop}/s`;
      case 'scanner': return `${lv.range}px · ${lv.time.toFixed(2)}s${levelIdx === 3 ? ' · RELIC RADAR' : ''}`;
      case 'aegis': return `${lv.hull} hull · ${lv.shield} shld · rad −${Math.round(lv.radResist * 100)}%`;
      case 'warp': return `TIER ${lv.tier}`;
      default: return '';
    }
  }

  class OverlayRenderer {
    renderActiveOverlay(ctx, game) {
      if (game.modal === 'title') this.drawTitleOverlay(ctx, game);
      else if (game.modal === 'orbit') this.drawOrbitSurveyCard(ctx, game);
      else if (game.modal === 'hangar') this.drawUpgradeHangarModal(ctx, game);
      else if (game.modal === 'starmap') this.drawSectorStarMapModal(ctx, game);
      else if (game.modal === 'won' || game.modal === 'lost') this.drawMissionOutcomeModal(ctx, game);
    }

    drawTitleOverlay(ctx, game) {
      dim(ctx);
      ctx.textAlign = 'center';
      ctx.font = '700 74px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.dataAccent;
      ctx.shadowColor = P.dataAccent;
      ctx.shadowBlur = 26;
      ctx.fillText('HELIOPAUSE', T.canvasW / 2, 268);
      ctx.shadowBlur = 0;
      ctx.font = '400 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.text;
      ctx.fillText('Five neon sectors. Thirty unknown worlds. One way home: through the edge of the star.', T.canvasW / 2, 306);
      ctx.font = '13px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      const lines = [
        'SCAN worlds for Data · ORBIT them to extract fuel and land for relics',
        'DODGE radiation storms and asteroid belts · SCOOP fuel from star coronas',
        'UPGRADE five ship systems · OPEN the jump gates · ACTIVATE the Nexus',
      ];
      lines.forEach((s, i) => ctx.fillText(s, T.canvasW / 2, 356 + i * 24));
      const pulse = 0.55 + 0.45 * Math.sin(game.time * 3.2);
      ctx.globalAlpha = pulse;
      ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.relicGold;
      ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', T.canvasW / 2, 470);
      ctx.globalAlpha = 1;
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('[WASD] Fly · [SHIFT] Boost · [SPACE] Scan · [E] Orbit / Gate · [R] Scoop · [U] Hangar · [M] Star Map', T.canvasW / 2, 512);
      ctx.textAlign = 'left';
    }

    drawOrbitSurveyCard(ctx, game) {
      const planet = game.ship.orbiting;
      if (!planet) return;
      const C = L.orbitCard;
      panel(ctx, C.x, C.y, C.w, C.h);
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.text;
      ctx.fillText(planet.name, C.x + 18, C.y + 30);
      ctx.font = '600 11px Consolas, monospace';
      ctx.fillStyle = H.PLANET_TYPES[planet.type].colors[1];
      ctx.fillText(H.PLANET_TYPES[planet.type].label, C.x + 18, C.y + 50);
      ctx.fillStyle = P.textDim;
      ctx.font = '12px "Segoe UI", system-ui, sans-serif';
      const rows = [
        `Surface: ${H.BIOME_NOTES[planet.type]}`,
        `Survey yield: +${planet.surveyData} TB · +${planet.fuelValue} FUEL`,
        planet.anomaly
          ? (planet.landerDone ? 'Relic signal: RECOVERED' : 'Relic signal: STRANGE MASS BELOW SURFACE')
          : 'Relic signal: NONE',
        `Status: ${planet.extracted ? 'EXTRACTED' : 'UNTOUCHED'} · orbit stable`,
      ];
      rows.forEach((s, i) => ctx.fillText(s, C.x + 18, C.y + 80 + i * 22));

      const btns = [
        { key: 'extract', label: planet.extracted ? 'EXTRACTION COMPLETE' : '[1] EXTRACT DATA & FUEL', enabled: !planet.extracted && !game.orbitOp, x: C.x + 18, y: C.y + 166, w: 360, h: 36 },
        { key: 'lander', label: planet.landerDone ? 'LANDER RECOVERED' : '[2] LAUNCH RELIC LANDER', enabled: planet.anomaly && !planet.landerDone && !game.orbitOp, x: C.x + 18, y: C.y + 208, w: 360, h: 36 },
      ];
      for (const btn of btns) {
        game.uiButtons.push({ ...btn, action: btn.key });
        ctx.strokeStyle = btn.enabled ? P.dataAccent : P.panelBorder;
        ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
        ctx.font = '600 12px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = btn.enabled ? P.text : P.textDim;
        let label = btn.label;
        if (game.orbitOp && ((game.orbitOp.type === 'extract' && btn.key === 'extract') || (game.orbitOp.type === 'lander' && btn.key === 'lander'))) {
          label = `${game.orbitOp.type === 'extract' ? 'EXTRACTING' : 'LANDER AWAY'} · ${Math.round((game.orbitOp.t / game.orbitOp.dur) * 100)}%`;
        }
        ctx.fillText(label, btn.x + btn.w / 2, btn.y + 23);
        ctx.textAlign = 'left';
      }
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('[E] BREAK ORBIT', C.x + 18, C.y + C.h - 10);
    }

    drawUpgradeHangarModal(ctx, game) {
      dim(ctx);
      const M = L.hangar;
      panel(ctx, M.x, M.y, M.w, M.h);
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.dataAccent;
      ctx.fillText('SHIP HANGAR', M.x + 22, M.y + 34);
      ctx.font = '600 12px Consolas, monospace';
      ctx.fillStyle = P.relicGold;
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.floor(game.resources.data)} TB · ${game.resources.relics.length} RELICS`, M.x + M.w - 22, M.y + 34);
      ctx.textAlign = 'left';

      // Left: wireframe ship + current stats.
      const sx = M.x + 130, sy = M.y + 150;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(2.6, 2.6);
      ctx.strokeStyle = P.cockpit;
      ctx.lineWidth = 1;
      const body = new Path2D();
      body.moveTo(20, 0); body.lineTo(4, -6); body.lineTo(-8, -17); body.lineTo(-12, -17); body.lineTo(-10, -5);
      body.lineTo(-15, 0); body.lineTo(-10, 5); body.lineTo(-12, 17); body.lineTo(-8, 17); body.lineTo(4, 6); body.closePath();
      ctx.stroke(body);
      ctx.restore();
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      const stats = game.stats;
      const statLines = [
        `MAX SPEED   ${stats.maxSpeed} u/s`,
        `FUEL CAP    ${stats.fuelCapacity}`,
        `SCOOP       ${stats.scoopRate}/s`,
        `SCANNER     ${stats.scanRange}px · ${stats.scanTime.toFixed(2)}s`,
        `HULL        ${Math.ceil(game.ship.hull)} / ${stats.maxHull}`,
        `SHIELD      ${Math.ceil(game.ship.shield)} / ${stats.maxShield}`,
        `RAD RESIST  ${Math.round(stats.radResist * 100)}%`,
        `WARP        TIER ${stats.warpTier}`,
      ];
      statLines.forEach((s, i) => ctx.fillText(s, M.x + 30, M.y + 268 + i * 21));

      // Repair + emergency fuel buttons.
      const repairBtn = { x: M.x + 30, y: M.y + 452, w: 200, h: 32, action: 'repair' };
      const fuelBtn = { x: M.x + 30, y: M.y + 492, w: 200, h: 32, action: 'emergencyFuel' };
      game.uiButtons.push(repairBtn, fuelBtn);
      ctx.font = '600 11px Consolas, monospace';
      for (const [btn, label] of [[repairBtn, `REPAIR HULL +${T.repairHullAmount} · ${T.repairDataCost} TB`], [fuelBtn, `EMERGENCY FUEL +${T.emergencyFuelAmount} · ${T.emergencyFuelDataCost} TB`]]) {
        ctx.strokeStyle = P.panelBorder;
        ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
        ctx.fillStyle = P.text;
        ctx.fillText(label, btn.x + 10, btn.y + 20);
      }

      // Right: five upgrade cards.
      const tracks = Object.keys(CATALOG);
      tracks.forEach((track, i) => {
        const cx = M.x + 268, cy = M.y + 58 + i * 84, cw = 480, ch = 74;
        const lvl = game.levels[track];
        const verdict = H.canAffordUpgrade(game, track);
        const cost = lvl < 4 ? CATALOG[track].costs[lvl - 1] : null;
        const affordable = verdict.ok && game.highlightTrack === track;
        ctx.strokeStyle = affordable ? P.relicGold : P.panelBorder;
        ctx.lineWidth = affordable ? 2 : 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
        ctx.lineWidth = 1;
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = P.text;
        ctx.fillText(CATALOG[track].name, cx + 14, cy + 22);
        // Level pips.
        for (let p = 0; p < 4; p++) {
          ctx.fillStyle = p < lvl ? P.dataAccent : 'rgba(139,163,199,0.25)';
          ctx.fillRect(cx + 14 + p * 22, cy + 32, 16, 7);
        }
        ctx.font = '10px Consolas, monospace';
        ctx.fillStyle = P.textDim;
        ctx.fillText(`NOW  ${levelEffect(track, lvl - 1)}`, cx + 118, cy + 39);
        if (lvl < 4) {
          ctx.fillText(`NEXT ${levelEffect(track, lvl)}`, cx + 118, cy + 57);
        }
        const buyBtn = { x: cx + cw - 158, y: cy + 14, w: 144, h: 46, action: `buy:${track}` };
        game.uiButtons.push(buyBtn);
        ctx.strokeStyle = verdict.ok ? P.fuelGreen : P.panelBorder;
        ctx.strokeRect(buyBtn.x + 0.5, buyBtn.y + 0.5, buyBtn.w - 1, buyBtn.h - 1);
        ctx.textAlign = 'center';
        ctx.font = '700 12px Consolas, monospace';
        ctx.fillStyle = verdict.ok ? P.fuelGreen : P.textDim;
        ctx.fillText(lvl >= 4 ? 'MAX LEVEL' : 'UPGRADE', buyBtn.x + buyBtn.w / 2, buyBtn.y + 20);
        ctx.font = '10px Consolas, monospace';
        ctx.fillText(lvl >= 4 ? '—' : costText(cost), buyBtn.x + buyBtn.w / 2, buyBtn.y + 36);
        ctx.textAlign = 'left';
        if (!verdict.ok && lvl < 4) {
          ctx.fillStyle = P.critical;
          ctx.font = '10px Consolas, monospace';
          ctx.fillText(verdict.reason, cx + 14, cy + 64);
        }
      });
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.textAlign = 'right';
      ctx.fillText('[U] CLOSE', M.x + M.w - 22, M.y + M.h - 14);
      ctx.textAlign = 'left';
    }

    drawSectorStarMapModal(ctx, game) {
      dim(ctx);
      const M = L.starMap;
      panel(ctx, M.x, M.y, M.w, M.h);
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.dataAccent;
      ctx.fillText('SECTOR STAR MAP', M.x + 24, M.y + 36);
      const nodes = H.SECTOR_PROFILES.map((profile, i) => ({
        profile,
        x: M.x + 110 + i * 155,
        y: M.y + 250 + Math.sin(i * 1.35) * 105,
      }));
      ctx.strokeStyle = P.panelBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      nodes.forEach((n, i) => { if (i === 0) ctx.moveTo(n.x, n.y); else ctx.lineTo(n.x, n.y); });
      ctx.stroke();
      ctx.lineWidth = 1;
      nodes.forEach((n, i) => {
        const idx = i + 1;
        const cleared = idx < game.sector.index || (game.sectorProgress[idx] !== undefined);
        const current = idx === game.sector.index;
        const reached = game.sectorProgress[idx];
        const scanned = current ? H.scannedCount(game) : reached ? reached.scanned : 0;
        const total = current ? game.sector.planets.length : n.profile.planetCount;
        ctx.fillStyle = current ? P.dataAccent : cleared ? P.fuelGreen : 'rgba(90,118,154,0.5)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, current ? 17 : 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.void;
        ctx.font = '700 13px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(idx), n.x, n.y + 5);
        ctx.fillStyle = current ? P.text : P.textDim;
        ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(n.profile.name, n.x, n.y + 40);
        ctx.font = '10px Consolas, monospace';
        ctx.fillStyle = P.textDim;
        ctx.fillText(current ? 'CURRENT' : cleared ? 'CLEARED' : 'LOCKED', n.x, n.y + 58);
        ctx.fillText(`${scanned}/${total} WORLDS FOUND`, n.x, n.y + 74);
        ctx.textAlign = 'left';
      });
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      ctx.fillText('[M] CLOSE', M.x + 24, M.y + M.h - 16);
    }

    drawMissionOutcomeModal(ctx, game) {
      dim(ctx);
      const won = game.modal === 'won';
      const cx = T.canvasW / 2;
      ctx.textAlign = 'center';
      ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = won ? P.relicGold : P.critical;
      ctx.fillText(won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST', cx, 268);
      ctx.font = '14px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = P.text;
      if (won) {
        ctx.fillText('The Nexus opens. The HELIOPAUSE is breached, and the way home is lit.', cx, 302);
      } else {
        ctx.fillText(game.outcome && game.outcome.reason === 'stranded'
          ? 'Out of fuel, the ship drifts silent between the stars.'
          : 'The hull gives way under fire and stone. The log ends here.', cx, 302);
      }
      const mins = Math.floor(game.time / 60);
      const secs = Math.floor(game.time % 60);
      const score = game.statsDerived.dataEarned + game.resources.relics.length * 500 + game.statsDerived.scannedTotal * 100;
      ctx.font = '13px Consolas, monospace';
      ctx.fillStyle = P.textDim;
      const lines = [
        `TIME            ${mins}:${String(secs).padStart(2, '0')}`,
        `WORLDS SCANNED  ${game.statsDerived.scannedTotal}`,
        `DATA RECOVERED  ${game.statsDerived.dataEarned} TB`,
        `SCORE           ${score}`,
      ];
      lines.forEach((s, i) => ctx.fillText(s, cx, 352 + i * 24));
      ctx.fillStyle = P.relicGold;
      ctx.fillText('RELICS RECOVERED', cx, 352 + lines.length * 24 + 14);
      ctx.fillStyle = P.text;
      const relicLines = game.resources.relics.length > 0 ? game.resources.relics : ['— none —'];
      relicLines.forEach((name, i) => ctx.fillText(name, cx, 352 + lines.length * 24 + 40 + i * 20));
      const btn = { x: cx - 110, y: 640, w: 220, h: 42, action: 'restart' };
      game.uiButtons.push(btn);
      ctx.strokeStyle = P.dataAccent;
      ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
      ctx.font = '700 13px Consolas, monospace';
      ctx.fillStyle = P.text;
      ctx.fillText('NEW EXPEDITION', cx, btn.y + 27);
      ctx.textAlign = 'left';
    }
  }

  H.OverlayRenderer = OverlayRenderer;
})();
