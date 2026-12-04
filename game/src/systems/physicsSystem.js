// HELIOPAUSE — movement, inertia, orbits, asteroid drift and the camera.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});
  const T = H.TUNING;

  function speedOf(ship) {
    return Math.hypot(ship.vx, ship.vy);
  }

  function updateShipKinematics(game, dt) {
    const ship = game.ship;
    const input = game.input;
    const stats = game.stats;
    ship.thrusting = false;
    ship.boosting = false;
    if (game.modal !== null || game.paused || ship.orbiting) return;

    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) ship.angle -= T.turnRate * dt;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) ship.angle += T.turnRate * dt;

    const boosting = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && ship.fuel > 0;
    if ((input.isDown('KeyW') || input.isDown('ArrowUp')) && ship.fuel > 0) {
      const accel = T.thrustAccel * (boosting ? 1.35 : 1);
      ship.vx += Math.cos(ship.angle) * accel * dt;
      ship.vy += Math.sin(ship.angle) * accel * dt;
      ship.thrusting = true;
      ship.boosting = boosting;
      const burn = (boosting ? T.boostBurn * T.boostBurnMult : T.thrustBurn) * stats.burnMult;
      ship.fuel = Math.max(0, ship.fuel - burn * dt);
    }
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) {
      const sp = speedOf(ship);
      if (sp > 1) {
        const dec = Math.min(sp, T.retroAccel * dt);
        ship.vx -= (ship.vx / sp) * dec;
        ship.vy -= (ship.vy / sp) * dec;
      }
      ship.braking = true;
    } else {
      ship.braking = false;
    }

    const damp = Math.pow(T.dampingPerFrame, dt * 60);
    ship.vx *= damp;
    ship.vy *= damp;

    const maxSpeed = stats.maxSpeed * (boosting && ship.thrusting ? T.boostSpeedMult : 1);
    const sp = speedOf(ship);
    if (sp > maxSpeed) {
      ship.vx = (ship.vx / sp) * maxSpeed;
      ship.vy = (ship.vy / sp) * maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
  }

  function updateOrbitMotion(game, dt) {
    const ship = game.ship;
    for (const planet of game.sector.planets) {
      planet.orbitAngle += planet.orbitSpeed * dt;
      planet.x = Math.cos(planet.orbitAngle) * planet.orbitRadius;
      planet.y = Math.sin(planet.orbitAngle) * planet.orbitRadius;
    }
    if (ship.orbiting) {
      const planet = ship.orbiting;
      ship.orbitAngle += (42 / Math.max(ship.orbitRadius, 1)) * dt;
      ship.x = planet.x + Math.cos(ship.orbitAngle) * ship.orbitRadius;
      ship.y = planet.y + Math.sin(ship.orbitAngle) * ship.orbitRadius;
      ship.angle = ship.orbitAngle + Math.PI / 2;
      ship.vx = 0;
      ship.vy = 0;
    }
  }

  function updateAsteroidOrbits(game, dt) {
    const star = game.sector.star;
    for (const belt of game.sector.belts) {
      for (const rock of belt.rocks) {
        rock.angle += belt.orbitSpeed * dt;
        rock.rotation += rock.rotSpeed * dt;
        const d = belt.orbitRadius + rock.radialOffset;
        rock.x = star.x + Math.cos(rock.angle) * d;
        rock.y = star.y + Math.sin(rock.angle) * d;
      }
    }
  }

  function updateCameraFollow(game, dt) {
    const ship = game.ship;
    const lead = Math.min(T.cameraLead, speedOf(ship) * 0.22);
    const sp = speedOf(ship) || 1;
    const tx = ship.x + (ship.vx / sp) * lead;
    const ty = ship.y + (ship.vy / sp) * lead;
    const k = 1 - Math.pow(1 - T.cameraLerp, dt * 60);
    game.camera.x += (tx - game.camera.x) * k;
    game.camera.y += (ty - game.camera.y) * k;
  }

  function clampShipToSectorBoundary(game) {
    const ship = game.ship;
    const d = Math.hypot(ship.x, ship.y);
    const max = game.sector.radius;
    if (d > max) {
      const nx = ship.x / d, ny = ship.y / d;
      ship.x = nx * max;
      ship.y = ny * max;
      const radial = ship.vx * nx + ship.vy * ny;
      if (radial > 0) {
        ship.vx -= nx * radial;
        ship.vy -= ny * radial;
      }
      game.atBoundary = true;
    } else {
      game.atBoundary = false;
    }
  }

  H.updateShipKinematics = updateShipKinematics;
  H.updateOrbitMotion = updateOrbitMotion;
  H.updateAsteroidOrbits = updateAsteroidOrbits;
  H.updateCameraFollow = updateCameraFollow;
  H.clampShipToSectorBoundary = clampShipToSectorBoundary;
})();
