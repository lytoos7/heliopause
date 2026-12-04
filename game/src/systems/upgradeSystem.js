// HELIOPAUSE — the five upgrade tracks and the ship stats they produce.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const T = H.TUNING;
  const CATALOG = H.UPGRADE_CATALOG;

  function levelOf(game, track) {
    return game.levels[track];
  }

  function recalculateShipStats(game) {
    const s = game.stats;
    const th = CATALOG.thrusters.levels[levelOf(game, 'thrusters') - 1];
    const tk = CATALOG.tank.levels[levelOf(game, 'tank') - 1];
    const sc = CATALOG.scanner.levels[levelOf(game, 'scanner') - 1];
    const ag = CATALOG.aegis.levels[levelOf(game, 'aegis') - 1];
    const wp = CATALOG.warp.levels[levelOf(game, 'warp') - 1];
    const prevHull = s.maxHull, prevShield = s.maxShield;
    s.maxSpeed = th.maxSpeed;
    s.burnMult = th.burn;
    s.fuelCapacity = tk.capacity;
    s.scoopRate = tk.scoop;
    s.scanRange = sc.range;
    s.scanTime = sc.time;
    s.relicRadar = levelOf(game, 'scanner') >= 4;
    s.maxHull = ag.hull;
    s.maxShield = ag.shield;
    s.radResist = ag.radResist;
    s.warpTier = wp.tier;
    // Growing the frame grows the ship: top up by the delta just gained.
    if (prevHull !== undefined && s.maxHull > prevHull) game.ship.hull += s.maxHull - prevHull;
    if (prevShield !== undefined && s.maxShield > prevShield) game.ship.shield += s.maxShield - prevShield;
    game.ship.fuel = Math.min(game.ship.fuel, s.fuelCapacity);
    game.ship.hull = Math.min(game.ship.hull, s.maxHull);
    game.ship.shield = Math.min(game.ship.shield, s.maxShield);
    return s;
  }

  function costFor(game, track) {
    const lvl = levelOf(game, track);
    if (lvl >= 4) return null;
    return CATALOG[track].costs[lvl - 1];
  }

  function canAffordUpgrade(game, track) {
    const cost = costFor(game, track);
    if (!cost) return { ok: false, reason: 'MAX LEVEL' };
    if (game.resources.data < cost.data) return { ok: false, reason: `NEEDS ${cost.data} TB` };
    if (cost.relics && game.resources.relics.length < cost.relics) return { ok: false, reason: `NEEDS ${cost.relics} RELIC${cost.relics > 1 ? 'S' : ''}` };
    return { ok: true, reason: '' };
  }

  function purchaseShipUpgrade(game, track) {
    const verdict = canAffordUpgrade(game, track);
    if (!verdict.ok) return false;
    const cost = costFor(game, track);
    game.resources.data -= cost.data;
    if (cost.relics) game.resources.relics.splice(0, cost.relics);
    game.levels[track] += 1;
    recalculateShipStats(game);
    game.audio.playUpgradeClick();
    return true;
  }

  function purchaseHullRepair(game) {
    if (game.resources.data < T.repairDataCost || game.ship.hull >= game.stats.maxHull) return false;
    game.resources.data -= T.repairDataCost;
    game.ship.hull = Math.min(game.stats.maxHull, game.ship.hull + T.repairHullAmount);
    game.audio.playUpgradeClick();
    return true;
  }

  function purchaseEmergencyFuel(game) {
    if (game.resources.data < T.emergencyFuelDataCost || game.ship.fuel >= game.stats.fuelCapacity) return false;
    game.resources.data -= T.emergencyFuelDataCost;
    game.ship.fuel = Math.min(game.stats.fuelCapacity, game.ship.fuel + T.emergencyFuelAmount);
    game.audio.playUpgradeClick();
    return true;
  }

  function hasAffordableUpgrade(game) {
    return Object.keys(CATALOG).some((track) => canAffordUpgrade(game, track).ok)
      || (game.resources.data >= T.repairDataCost && game.ship.hull < game.stats.maxHull);
  }

  H.recalculateShipStats = recalculateShipStats;
  H.canAffordUpgrade = canAffordUpgrade;
  H.purchaseShipUpgrade = purchaseShipUpgrade;
  H.purchaseHullRepair = purchaseHullRepair;
  H.purchaseEmergencyFuel = purchaseEmergencyFuel;
  H.hasAffordableUpgrade = hasAffordableUpgrade;
})();
