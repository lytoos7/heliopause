// HELIOPAUSE — radiation storms, asteroid impacts, corona heat, shield recovery.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const T = H.TUNING;

  // Shield drinks damage first; whatever spills over reaches the hull.
  function applyDamage(game, amount) {
    const ship = game.ship;
    if (amount <= 0) return;
    ship.sinceDamage = 0;
    const absorbed = Math.min(ship.shield, amount);
    ship.shield -= absorbed;
    ship.hull -= amount - absorbed;
  }

  function insideStorm(ship, storm) {
    const dx = ship.x - storm.x;
    const dy = ship.y - storm.y;
    const cos = Math.cos(-storm.rotation), sin = Math.sin(-storm.rotation);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return (lx * lx) / (storm.rx * storm.rx) + (ly * ly) / (storm.ry * storm.ry) <= 1;
  }

  function applyRadiationDamage(game, dt) {
    const ship = game.ship;
    game.inRadiation = game.sector.storms.some((s) => insideStorm(ship, s));
    if (!game.inRadiation) return;
    const cut = 1 - game.stats.radResist;
    if (ship.shield > 0) applyDamage(game, T.radiationShieldDps * cut * dt);
    else applyDamage(game, T.radiationHullDps * cut * dt);
  }

  function applyStarCoronaHeat(game, dt) {
    const ship = game.ship;
    const star = game.sector.star;
    const d = Math.hypot(ship.x - star.x, ship.y - star.y);
    game.inCorona = d < star.radius + T.coronaInnerPad;
    game.inScoopZone = !game.inCorona && d < star.radius + T.coronaOuterPad;
    if (game.inCorona) applyDamage(game, T.coronaDamage * dt);
  }

  function resolveAsteroidCollisions(game, dt) {
    const ship = game.ship;
    ship.immunity = Math.max(0, ship.immunity - dt);
    if (ship.immunity > 0 || ship.orbiting) return;
    for (const belt of game.sector.belts) {
      for (const rock of belt.rocks) {
        const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
        if (d < rock.radius + T.shipHitbox) {
          const dmg = game.rng.range(T.asteroidDamageMin, T.asteroidDamageMax);
          applyDamage(game, dmg);
          const nx = (ship.x - rock.x) / (d || 1), ny = (ship.y - rock.y) / (d || 1);
          ship.vx += nx * 190;
          ship.vy += ny * 190;
          ship.immunity = T.collisionImmunity;
          game.shake = Math.max(game.shake, 0.35);
          game.audio.playHazardHit();
          game.spawnParticleBurst(ship.x, ship.y, { count: 16, color: H.PALETTE.asteroidEdge, speed: 190, life: 0.5 });
          return;
        }
      }
    }
  }

  function updateShieldRegeneration(game, dt) {
    const ship = game.ship;
    ship.sinceDamage += dt;
    if (ship.sinceDamage > T.shieldRegenDelay && ship.shield < game.stats.maxShield) {
      ship.shield = Math.min(game.stats.maxShield, ship.shield + T.shieldRegenRate * dt);
    }
  }

  function updateHazardInteractions(game, dt) {
    applyRadiationDamage(game, dt);
    applyStarCoronaHeat(game, dt);
    resolveAsteroidCollisions(game, dt);
    updateShieldRegeneration(game, dt);
    game.hazardAlert = game.inRadiation || game.inCorona
      || game.ship.fuel < game.stats.fuelCapacity * 0.2
      || game.ship.hull < game.stats.maxHull * 0.3;
  }

  H.updateHazardInteractions = updateHazardInteractions;
  H.resolveAsteroidCollisions = resolveAsteroidCollisions;
  H.applyRadiationDamage = applyRadiationDamage;
  H.applyStarCoronaHeat = applyStarCoronaHeat;
  H.updateShieldRegeneration = updateShieldRegeneration;
})();
