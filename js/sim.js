/* Solo simulation: player, AI patrols, beam missions, melee, round flow. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;
  const MOVE = DVZ.MOVE;

  const SPAWNS = {
    dobro: [
      { x: 48, y: 768 },
      { x: 288, y: 768 },
      { x: 48, y: 588 },
      { x: 288, y: 588 },
    ],
    zlo: [
      { x: 1248, y: 408 },
      { x: 1008, y: 408 },
      { x: 1248, y: 588 },
      { x: 1488, y: 408 },
    ],
  };

  const OBJ_TYPES = {
    vault: { r: 7.5, hold: 1.5 },
    beacon: { r: 7, hold: 1.5 },
    zone: { r: 12, hold: 1.5 },
    intercept: { r: 6.5, hold: 1.5 },
  };

  const HIT_RANGE = 2.55;
  const HIT_DAMAGE = 36;
  const HIT_CD = 0.38;
  const CAPTURE_PLAYER = 1.5;
  const CAPTURE_GRAB = 0.85;
  const CAPTURE_AI = 4.6;

  function t(key, vars) {
    return DVZ.I18n ? DVZ.I18n.t(key, vars) : key;
  }

  function districtLabel(x, y) {
    const d = DVZ.districtAt(x, y);
    return DVZ.I18n ? DVZ.I18n.districtName(d.id) : d.name;
  }

  function startRound(state, team) {
    const city = DVZ.generateCity(0x51f15e);
    state.city = city;
    state.phase = "play";
    state.time = 0;
    state.roundLeft = DVZ.ROUND_SECONDS;
    state.playerTeam = team;
    state.score = { dobro: 0, zlo: 0 };
    state.objectives = [];
    state.particles = [];
    state.smokes = [];
    state.pulses = [];
    state.hits = [];
    state.pops = [];
    state.feed = [];
    state.toast = null;
    state.ping = null;
    state.nextObjId = 1;
    state.spawnTimer = 0;
    state.winner = null;
    state.actors = [];
    state.tipT = 7.5;
    state.tipOpen = true;
    state.activeObjId = null;
    state.nearObjId = null;
    state.alerted = false;
    state.mapOpen = false;
    state.capturing = null;
    state.inBeam = false;

    const namesD = [t("you"), "Mira", "Holt", "Vesper"];
    const namesZ = [t("you"), "Nox", "Kite", "Rook"];
    for (let i = 0; i < 4; i++) {
      const d = SPAWNS.dobro[i];
      const spot = DVZ.findOpenSpot(city, d.x, d.y);
      state.actors.push(DVZ.createActor({
        id: i + 1,
        team: "dobro",
        isPlayer: team === "dobro" && i === 0,
        name: team === "dobro" && i === 0 ? t("you") : namesD[i],
        x: spot.x,
        y: spot.y,
        patrolI: i * 3,
      }));
    }
    for (let i = 0; i < 4; i++) {
      const d = SPAWNS.zlo[i];
      const spot = DVZ.findOpenSpot(city, d.x, d.y);
      state.actors.push(DVZ.createActor({
        id: i + 5,
        team: "zlo",
        isPlayer: team === "zlo" && i === 0,
        name: team === "zlo" && i === 0 ? t("you") : namesZ[i],
        x: spot.x,
        y: spot.y,
        patrolI: i * 4 + 2,
      }));
    }
    state.playerId = team === "dobro" ? 1 : 5;
    const player = getPlayer(state);
    player.z = DVZ.groundHeight(city, player.x, player.y);
    state.camera.x = player.x;
    state.camera.y = player.y;
    state.camera.yaw = Math.PI / 2 - (player.angle || 0);
    state.camera.pitch = 0.30;
    state.camera.lookHold = 0;
    spawnObjective(state, "vault");
    spawnObjective(state, "beacon");
    spawnObjective(state, "zone");
    DVZ.AudioFX.start();
  }

  function getPlayer(state) {
    for (let i = 0; i < state.actors.length; i++) {
      if (state.actors[i].id === state.playerId) return state.actors[i];
    }
    return state.actors[0];
  }

  function spawnObjective(state, forceType) {
    const city = state.city;
    const player = state.actors.length ? getPlayer(state) : { x: WORLD.w * 0.5, y: WORLD.h * 0.35 };
    const types = ["vault", "beacon", "zone", "intercept"];
    const type = forceType || types[Math.floor(Math.random() * types.length)];
    const nearby = city.waypoints
      .map(function (p) { return { p: p, d: DVZ.dist(player, p) }; })
      .filter(function (it) { return it.d > 56 && it.d < 220; })
      .sort(function (a, b) { return a.d - b.d; });
    let spot = null;
    for (let i = 0; i < nearby.length; i++) {
      const cand = DVZ.findOpenSpot(city, nearby[i].p.x, nearby[i].p.y);
      if (DVZ.blocked(city, cand.x, cand.y, 1.2)) continue;
      const crowded = state.actors.some(function (a) { return DVZ.dist(a, cand) < 36; });
      const overlap = state.objectives.some(function (o) { return DVZ.dist(o, cand) < 42; });
      if (!crowded && !overlap) {
        spot = cand;
        break;
      }
    }
    if (!spot) {
      const road = DVZ.randomRoadPoint(city, Math.random);
      spot = DVZ.findOpenSpot(city, road.x, road.y);
    }
    const meta = OBJ_TYPES[type];
    state.objectives.push({
      id: state.nextObjId++,
      type: type,
      name: DVZ.I18n ? DVZ.I18n.objName(type) : type,
      x: spot.x,
      y: spot.y,
      r: meta.r,
      hold: meta.hold,
      progress: 0,
      district: districtLabel(spot.x, spot.y),
      districtId: DVZ.districtAt(spot.x, spot.y).id,
      active: true,
      armed: true,
      owner: null,
      claim: null,
      ttl: 70,
      tick: 0,
      courierAngle: Math.random() * Math.PI * 2,
    });
  }

  function pickActiveObjective(state) {
    const p = getPlayer(state);
    let best = null;
    let bestD = 1e9;
    state.objectives.forEach(function (o) {
      const d = DVZ.dist(p, o);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    });
    return best || state.objectives[0] || null;
  }

  function objectiveTask(state, o) {
    if (!o) return t("taskZone");
    if (state.playerTeam === "zlo") {
      if (o.type === "vault") return t("taskVaultZlo");
      if (o.type === "beacon") return t("taskBeaconZlo");
      if (o.type === "intercept") return t("taskInterceptZlo");
      return t("taskZone");
    }
    if (o.type === "vault") return t("taskVaultDobro");
    if (o.type === "beacon") return t("taskBeaconDobro");
    if (o.type === "intercept") return t("taskInterceptDobro");
    return t("taskZone");
  }

  function step(state, input, dt) {
    if (state.phase !== "play") return;
    if (input.mapPressed) state.mapOpen = !state.mapOpen;
    if (state.mapOpen) {
      state.time += dt;
      if (state.toast) {
        state.toast.t -= dt;
        if (state.toast.t <= 0) state.toast = null;
      }
      updateFx(state, dt);
      return;
    }
    state.time += dt;
    state.roundLeft = Math.max(0, state.roundLeft - dt);
    state.spawnTimer -= dt;
    if (state.tipOpen) {
      state.tipT -= dt;
      if (state.tipT <= 0) state.tipOpen = false;
    }
    if (state.toast) {
      state.toast.t -= dt;
      if (state.toast.t <= 0) state.toast = null;
    }
    if (state.ping) {
      state.ping.t -= dt;
      if (state.ping.t <= 0) state.ping = null;
    }

    DVZ.updateCars(state.city, dt);

    const livingObjs = state.objectives.filter(function (o) { return o.ttl > 0; });
    state.objectives = livingObjs;
    if (state.objectives.length < 3 && state.spawnTimer <= 0) {
      spawnObjective(state);
      state.spawnTimer = 7;
    }

    updateActors(state, input, dt);
    updateObjectives(state, input, dt);
    updateFx(state, dt);
    updateCamera(state, input, dt);

    const active = pickActiveObjective(state);
    state.activeObjId = active ? active.id : null;
    const p = getPlayer(state);
    const near = nearestObjective(state, p, 18);
    const inside = nearestObjective(state, p, near ? near.r + 0.4 : 0);
    state.inBeam = !!(inside && DVZ.dist(p, inside) <= inside.r + 0.35);
    if (state.inBeam && state.nearObjId !== inside.id) {
      state.nearObjId = inside.id;
      if (!state.muted) DVZ.AudioFX.arrive();
    } else if (!state.inBeam) {
      state.nearObjId = null;
    }

    if (state.roundLeft <= 0) endRound(state);
  }

  function nearestObjective(state, p, range) {
    let best = null;
    let bd = range;
    state.objectives.forEach(function (o) {
      const d = DVZ.dist(p, o);
      if (d < bd) {
        bd = d;
        best = o;
      }
    });
    return best;
  }

  function endRound(state) {
    state.phase = "results";
    state.mapOpen = false;
    if (state.score.dobro > state.score.zlo) state.winner = "dobro";
    else if (state.score.zlo > state.score.dobro) state.winner = "zlo";
    else state.winner = "draw";
    DVZ.pushToast(state, t("feedEnd"), "info");
  }

  function updateCamera(state, input, dt) {
    const p = getPlayer(state);
    state.camera.x += (p.x - state.camera.x) * Math.min(1, 8 * dt);
    state.camera.y += (p.y - state.camera.y) * Math.min(1, 8 * dt);
    if (input.looking) {
      state.camera.yaw += input.lookX * 0.0055;
      state.camera.pitch = DVZ.clamp(state.camera.pitch + input.lookY * 0.004, 0.16, 0.92);
      state.camera.lookHold = 1.4;
    } else {
      state.camera.lookHold = Math.max(0, state.camera.lookHold - dt);
      const moving = Math.hypot(input.moveX, input.moveY) > 0.12;
      if (moving && state.camera.lookHold <= 0) {
        let diff = (Math.PI / 2 - p.angle) - state.camera.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.camera.yaw += diff * Math.min(1, 3.2 * dt);
      }
    }
  }

  function approach(cur, target, rate, dt) {
    const d = target - cur;
    const stepSize = rate * dt;
    if (Math.abs(d) <= stepSize) return target;
    return cur + Math.sign(d) * stepSize;
  }

  function updateActors(state, input, dt) {
    for (let i = 0; i < state.actors.length; i++) {
      const a = state.actors[i];
      a.dashCd = Math.max(0, a.dashCd - dt);
      a.hitCd = Math.max(0, a.hitCd - dt);
      a.hitT = Math.max(0, a.hitT - dt);
      a.dashT = Math.max(0, a.dashT - dt);
      a.stunT = Math.max(0, a.stunT - dt);
      a.smokeT = Math.max(0, a.smokeT - dt);
      a.scoreFlash = Math.max(0, a.scoreFlash - dt);
      a.combatT = Math.max(0, a.combatT - dt);
      a.hurtT = Math.max(0, a.hurtT - dt);
      a.wanted = Math.max(0, a.wanted - dt);

      if (a.captured) {
        a.respawnT -= dt;
        if (a.respawnT <= 0) respawn(state, a);
        continue;
      }

      if (a.combatT <= 0 && a.hp < a.maxHp) {
        a.hp = Math.min(a.maxHp, a.hp + (a.isPlayer ? 14 : 8) * dt);
      }

      let mx = 0;
      let my = 0;
      let wantDash = false;
      let wantHit = false;
      let holdDash = false;

      if (a.isPlayer) {
        const basis = DVZ.cameraBasis(state.camera.yaw);
        mx = input.moveX * basis.rx + (-input.moveY) * basis.fx;
        my = input.moveX * basis.ry + (-input.moveY) * basis.fy;
        wantDash = input.dashPressed;
        holdDash = input.dash;
        wantHit = input.hitPressed;
      } else {
        const ai = think(state, a, dt);
        mx = ai.mx;
        my = ai.my;
        wantDash = ai.dash;
        holdDash = ai.holdDash;
        wantHit = ai.hit;
      }

      if (a.stunT > 0) {
        mx = 0;
        my = 0;
        wantDash = wantHit = holdDash = false;
      }

      if (wantDash && a.dashCd <= 0 && a.stamina >= 16) {
        a.dashT = 0.24;
        a.dashCd = 1.8;
        a.stamina -= 16;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.dash();
        burst(state, a.x, a.y, a.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
      }

      if (wantHit) tryHit(state, a);

      const moving = Math.hypot(mx, my) > 0.08;
      if (moving) {
        const targetAng = Math.atan2(my, mx);
        let diff = targetAng - a.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.angle += diff * Math.min(1, MOVE.turn * dt);
      }

      let speed = MOVE.run;
      if (a.dashT > 0) speed = MOVE.dash;
      else if (holdDash && a.stamina > 3) {
        speed = MOVE.sprint;
        a.stamina = Math.max(0, a.stamina - 20 * dt);
      }
      if (moving && a.dashT <= 0 && !holdDash) a.stamina = Math.min(100, a.stamina + 10 * dt);
      else if (!moving) a.stamina = Math.min(100, a.stamina + 18 * dt);

      let tx = 0;
      let ty = 0;
      if (moving) {
        const mag = Math.min(1, Math.hypot(mx, my));
        tx = (mx / (Math.hypot(mx, my) || 1)) * speed * mag;
        ty = (my / (Math.hypot(mx, my) || 1)) * speed * mag;
      } else if (a.dashT > 0) {
        tx = Math.cos(a.angle) * speed;
        ty = Math.sin(a.angle) * speed;
      }
      const rate = moving || a.dashT > 0 ? MOVE.accel : MOVE.brake;
      a.vx = approach(a.vx, tx, rate, dt);
      a.vy = approach(a.vy, ty, rate, dt);
      DVZ.resolveMove3(state.city, a, a.x + a.vx * dt, a.y + a.vy * dt);

      a.vz -= 18 * dt;
      a.z += a.vz * dt;
      const support = DVZ.supportHeight(state.city, a.x, a.y, a.z);
      if (a.z <= support) {
        a.z = support;
        a.vz = 0;
        a.grounded = true;
      } else {
        a.grounded = false;
      }

      if (a.isPlayer && a.grounded && Math.hypot(a.vx, a.vy) > 1.1 && !state.muted) {
        DVZ.AudioFX.footstep(speed >= MOVE.sprint - 0.1);
      }

      a.acting = a.hitT > 0;
    }

    const player = getPlayer(state);
    let threat = false;
    state.actors.forEach(function (o) {
      if (o.team === player.team || o.captured) return;
      if (DVZ.dist(player, o) < 22) threat = true;
    });
    if (threat && !state.alerted) {
      state.alerted = true;
      if (!state.muted) DVZ.AudioFX.alert();
    } else if (!threat) {
      state.alerted = false;
    }
  }

  function tryHit(state, a) {
    if (a.hitCd > 0 || a.captured || a.stunT > 0) return;
    a.hitCd = HIT_CD;
    a.hitT = 0.26;
    a.vx += Math.cos(a.angle) * 5.4;
    a.vy += Math.sin(a.angle) * 5.4;
    state.hits.push({
      x: a.x + Math.cos(a.angle) * 1.1,
      y: a.y + Math.sin(a.angle) * 1.1,
      angle: a.angle,
      life: 0.18,
      team: a.team,
    });
    if (a.isPlayer && !state.muted) DVZ.AudioFX.punch();

    let landed = false;
    for (let i = 0; i < state.actors.length; i++) {
      const o = state.actors[i];
      if (o === a || o.captured || o.team === a.team) continue;
      const d = DVZ.dist(a, o);
      if (d > HIT_RANGE) continue;
      const ang = Math.atan2(o.y - a.y, o.x - a.x);
      let diff = ang - a.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 1.15 && d > 1.15) continue;
      applyHit(state, a, o);
      landed = true;
    }
    if (landed) burst(state, a.x + Math.cos(a.angle) * 1.2, a.y + Math.sin(a.angle) * 1.2, "#ffe08a", 10);
  }

  function applyHit(state, a, o) {
    o.hp -= HIT_DAMAGE;
    o.stunT = 0.32;
    o.hurtT = 2.4;
    o.combatT = 2.8;
    a.combatT = 2.8;
    o.vx += Math.cos(a.angle) * 8.5;
    o.vy += Math.sin(a.angle) * 8.5;
    if ((a.isPlayer || o.isPlayer) && !state.muted) DVZ.AudioFX.hit();
    if (o.hp <= 0) knockout(state, a, o);
  }

  function knockout(state, a, o) {
    o.hp = 0;
    o.captured = true;
    o.respawnT = o.isPlayer ? 2 : 3.4;
    o.capture = 0;
    o.vx = 0;
    o.vy = 0;
    DVZ.addScore(state, a.team, 5, t("scoreKo"));
    state.pops.push({ x: o.x, y: o.y, z: (o.z || 0) + 2.1, text: t("ko"), t: 1.2, life: 1.2 });
    if (a.isPlayer) DVZ.pushToast(state, t("ko"), "ko");
    if ((a.isPlayer || o.isPlayer) && !state.muted) DVZ.AudioFX.ko();
  }

  function respawn(state, a) {
    const pool = SPAWNS[a.team];
    const p = pool[Math.floor(Math.random() * pool.length)];
    const spot = DVZ.findOpenSpot(state.city, p.x, p.y);
    a.x = spot.x;
    a.y = spot.y;
    a.z = DVZ.groundHeight(state.city, a.x, a.y);
    a.vz = 0;
    a.vx = 0;
    a.vy = 0;
    a.grounded = true;
    a.captured = false;
    a.capture = 0;
    a.hp = 100;
    a.stunT = 0;
    a.smokeT = 0;
    a.combatT = 0;
    a.hurtT = 0;
  }

  function captureLabel(state, grabbing) {
    if (grabbing) return t("grabbing");
    return state.playerTeam === "dobro" ? t("defusing") : t("capturing");
  }

  function updateObjectives(state, input, dt) {
    const player = getPlayer(state);
    state.capturing = null;

    for (let i = 0; i < state.objectives.length; i++) {
      const o = state.objectives[i];
      o.ttl -= dt;
      o.district = districtLabel(o.x, o.y);
      o.name = DVZ.I18n ? DVZ.I18n.objName(o.type) : o.name;
      if (o.type === "intercept") {
        o.courierAngle += dt * 0.7;
        const nx = o.x + Math.cos(o.courierAngle) * 4.2 * dt * 8;
        const ny = o.y + Math.sin(o.courierAngle * 0.8) * 4.2 * dt * 8;
        if (!DVZ.blocked(state.city, nx, ny, 1.4)) {
          o.x = nx;
          o.y = ny;
        } else {
          o.courierAngle += 1.2;
        }
      }

      const inside = { dobro: [], zlo: [] };
      state.actors.forEach(function (a) {
        if (a.captured || a.stunT > 0) return;
        if (DVZ.dist(a, o) <= o.r + 0.35) inside[a.team].push(a);
      });

      let team = null;
      if (inside.dobro.length && !inside.zlo.length) team = "dobro";
      else if (inside.zlo.length && !inside.dobro.length) team = "zlo";

      if (!team) {
        o.progress = Math.max(0, o.progress - dt * 0.55);
        if (o.progress <= 0) o.claim = null;
        continue;
      }

      if (o.claim && o.claim !== team) o.progress = 0;
      o.claim = team;

      const grabbers = inside[team];
      const playerInside = grabbers.some(function (a) { return a.isPlayer; });
      const grabbing = playerInside && !!input.grab;
      let duration = CAPTURE_AI;
      if (playerInside) duration = grabbing ? CAPTURE_GRAB : CAPTURE_PLAYER;
      o.progress += dt / duration;

      if (playerInside) {
        state.capturing = {
          id: o.id,
          progress: Math.min(1, o.progress),
          label: captureLabel(state, grabbing),
          x: o.x,
          y: o.y,
        };
        player.interactT += dt;
        if (!state.muted && Math.floor(player.interactT * 5) !== Math.floor((player.interactT - dt) * 5)) {
          DVZ.AudioFX.tick();
        }
        if (grabbing && input.grabPressed && !state.muted) DVZ.AudioFX.grab();
      }

      if (o.progress >= 1) {
        DVZ.addScore(state, team, 10, t("scoreMission"));
        grabbers.forEach(function (a) { a.scoreFlash = 0.6; });
        o.ttl = 0;
        if (playerInside && !state.muted) DVZ.AudioFX.complete();
        state.spawnTimer = Math.min(state.spawnTimer, 4.5);
      }
    }
  }

  function think(state, a, dt) {
    a.aiTimer -= dt;
    const enemies = state.actors.filter(function (o) { return o.team !== a.team && !o.captured; });
    let nearestEnemy = null;
    let enemyD = 9999;
    enemies.forEach(function (e) {
      const d = DVZ.dist(a, e);
      if (d < enemyD) {
        enemyD = d;
        nearestEnemy = e;
      }
    });

    const out = { mx: 0, my: 0, dash: false, holdDash: false, hit: false };

    if (nearestEnemy && enemyD < 16) {
      a.aiState = "fight";
      out.mx = (nearestEnemy.x - a.x) / enemyD;
      out.my = (nearestEnemy.y - a.y) / enemyD;
      out.hit = enemyD < HIT_RANGE - 0.15 && a.hitCd <= 0;
      if (enemyD > 8 && a.dashCd <= 0) out.dash = true;
      steer(state, a, out);
      return out;
    }

    const obj = pickObjective(state, a);
    if (obj) {
      a.aiState = "objective";
      const d = DVZ.dist(a, obj);
      if (d > 1.4) {
        out.mx = (obj.x - a.x) / d;
        out.my = (obj.y - a.y) / d;
      }
      if (d > 28) out.holdDash = true;
      if (d > 36 && a.dashCd <= 0) out.dash = true;
      steer(state, a, out);
      return out;
    }

    a.aiState = "patrol";
    const wps = state.city.waypoints;
    const wp = wps[a.patrolI % wps.length];
    const d = DVZ.dist(a, wp);
    if (d < 6) a.patrolI = (a.patrolI + 3 + (a.id % 5)) % wps.length;
    else {
      out.mx = (wp.x - a.x) / d;
      out.my = (wp.y - a.y) / d;
    }
    steer(state, a, out);
    return out;
  }

  function pickObjective(state, a) {
    let best = null;
    let bestD = 1e9;
    state.objectives.forEach(function (o) {
      const d = DVZ.dist(a, o);
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    });
    return best;
  }

  function steer(state, a, out) {
    const look = 6.5;
    const nx = a.x + out.mx * look;
    const ny = a.y + out.my * look;
    if (DVZ.blocked(state.city, nx, ny, a.radius + 0.3)) {
      const left = { mx: -out.my, my: out.mx };
      const right = { mx: out.my, my: -out.mx };
      if (!DVZ.blocked(state.city, a.x + left.mx * look, a.y + left.my * look, a.radius + 0.3)) {
        out.mx = left.mx;
        out.my = left.my;
      } else if (!DVZ.blocked(state.city, a.x + right.mx * look, a.y + right.my * look, a.radius + 0.3)) {
        out.mx = right.mx;
        out.my = right.my;
      } else {
        out.mx = -out.mx;
        out.my = -out.my;
      }
    }
  }

  function burst(state, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 6 + Math.random() * 10;
      state.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.3,
        color: color,
      });
    }
    if (state.particles.length > 80) state.particles.splice(0, state.particles.length - 80);
  }

  function updateFx(state, dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.smokes.length - 1; i >= 0; i--) {
      state.smokes[i].life -= dt;
      if (state.smokes[i].life <= 0) state.smokes.splice(i, 1);
    }
    for (let i = state.pulses.length - 1; i >= 0; i--) {
      const p = state.pulses[i];
      p.life -= dt;
      p.r += (p.max - p.r) * 8 * dt;
      if (p.life <= 0) state.pulses.splice(i, 1);
    }
    if (state.hits) {
      for (let i = state.hits.length - 1; i >= 0; i--) {
        state.hits[i].life -= dt;
        if (state.hits[i].life <= 0) state.hits.splice(i, 1);
      }
    }
    if (state.pops) {
      for (let i = state.pops.length - 1; i >= 0; i--) {
        state.pops[i].t -= dt;
        if (state.pops[i].t <= 0) state.pops.splice(i, 1);
      }
    }
  }

  function attractStep(state, dt) {
    state.attract.t += dt;
    state.attract.x = 1260 + Math.cos(state.attract.t * 0.07) * 620;
    state.attract.y = 820 + Math.sin(state.attract.t * 0.05) * 480;
    state.camera.x += (state.attract.x - state.camera.x) * Math.min(1, 1.6 * dt);
    state.camera.y += (state.attract.y - state.camera.y) * Math.min(1, 1.6 * dt);
    state.camera.yaw = state.attract.t * 0.08;
    state.camera.pitch = 0.72;
    state.camera.dist = 280;
    state.time += dt;
  }

  DVZ.Sim = {
    startRound: startRound,
    step: step,
    attractStep: attractStep,
    getPlayer: getPlayer,
    pickActiveObjective: pickActiveObjective,
    objectiveTask: objectiveTask,
    nearestObjective: nearestObjective,
    tryHit: tryHit,
    OBJ_TYPES: OBJ_TYPES,
    SPAWNS: SPAWNS,
  };
})(window);
