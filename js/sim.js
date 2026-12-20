/* Solo simulation: player, AI patrols, asymmetric objectives, round flow. */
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
    vault: { r: 7.5, hold: 2.8 },
    beacon: { r: 7, hold: 2.4 },
    zone: { r: 14, hold: 0 },
    intercept: { r: 6.5, hold: 1.6 },
  };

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
    state.feed = [];
    state.ping = null;
    state.nextObjId = 1;
    state.spawnTimer = 0;
    state.winner = null;
    state.actors = [];
    state.tipT = 8.5;
    state.tipOpen = true;
    state.activeObjId = null;
    state.nearObjId = null;
    state.alerted = false;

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
    spawnObjective(state, "intercept");
    DVZ.pushFeed(state, t("feedStart"), "info");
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
      .filter(function (it) { return it.d > 48 && it.d < 210; })
      .sort(function (a, b) { return a.d - b.d; });
    let spot = null;
    for (let i = 0; i < nearby.length; i++) {
      const cand = DVZ.findOpenSpot(city, nearby[i].p.x, nearby[i].p.y);
      if (!DVZ.blocked(city, cand.x, cand.y, 1.2)) {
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
      active: type === "zone",
      armed: false,
      owner: null,
      ttl: type === "zone" ? 55 : 42,
      tick: 0,
      courierAngle: Math.random() * Math.PI * 2,
    });
  }

  function pickActiveObjective(state) {
    const p = getPlayer(state);
    let best = null;
    let bestScore = -1e9;
    state.objectives.forEach(function (o) {
      let desire = 0;
      if (state.playerTeam === "zlo") {
        if (o.type === "vault") desire = 3.2;
        if (o.type === "beacon" && !o.active) desire = 2.8;
        if (o.type === "intercept") desire = 2.3;
        if (o.type === "zone") desire = 1.4;
      } else {
        if (o.type === "vault" && o.armed) desire = 3.4;
        if (o.type === "beacon" && o.active) desire = 3.3;
        if (o.type === "intercept") desire = 2.5;
        if (o.type === "zone") desire = 2.1;
        if (o.type === "vault") desire = 1.2;
        if (o.type === "beacon") desire = 1.1;
      }
      if (!desire) return;
      const score = desire * 180 - DVZ.dist(p, o);
      if (score > bestScore) {
        bestScore = score;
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
    if (o.type === "vault") return o.armed ? t("taskVaultDobro") : t("taskVaultDobroWait");
    if (o.type === "beacon") return o.active ? t("taskBeaconDobro") : t("taskBeaconDobroWait");
    if (o.type === "intercept") return t("taskInterceptDobro");
    return t("taskZone");
  }

  function step(state, input, dt) {
    if (state.phase !== "play") return;
    state.time += dt;
    state.roundLeft = Math.max(0, state.roundLeft - dt);
    state.spawnTimer -= dt;
    if (state.tipOpen) {
      state.tipT -= dt;
      if (state.tipT <= 0) state.tipOpen = false;
    }
    if (state.feed) {
      for (let i = state.feed.length - 1; i >= 0; i--) {
        state.feed[i].t -= dt;
        if (state.feed[i].t <= 0) state.feed.splice(i, 1);
      }
    }
    if (state.ping) {
      state.ping.t -= dt;
      if (state.ping.t <= 0) state.ping = null;
    }

    DVZ.updateCars(state.city, dt);

    const livingObjs = state.objectives.filter(function (o) { return o.ttl > 0; });
    state.objectives = livingObjs;
    if (state.objectives.length < 4 && state.spawnTimer <= 0) {
      spawnObjective(state);
      state.spawnTimer = 6;
    }

    updateActors(state, input, dt);
    updateObjectives(state, dt);
    updateFx(state, dt);
    updateCamera(state, input, dt);

    const active = pickActiveObjective(state);
    state.activeObjId = active ? active.id : null;
    const p = getPlayer(state);
    const near = nearestObjective(state, p, 16);
    if (near && state.nearObjId !== near.id) {
      state.nearObjId = near.id;
      if (!state.muted) DVZ.AudioFX.arrive();
    } else if (!near) {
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
    if (state.score.dobro > state.score.zlo) state.winner = "dobro";
    else if (state.score.zlo > state.score.dobro) state.winner = "zlo";
    else state.winner = "draw";
    DVZ.pushFeed(state, t("feedEnd"), "info");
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
    const step = rate * dt;
    if (Math.abs(d) <= step) return target;
    return cur + Math.sign(d) * step;
  }

  function updateActors(state, input, dt) {
    for (let i = 0; i < state.actors.length; i++) {
      const a = state.actors[i];
      a.dashCd = Math.max(0, a.dashCd - dt);
      a.jumpCd = Math.max(0, a.jumpCd - dt);
      a.gadgetCd = Math.max(0, a.gadgetCd - dt);
      a.dashT = Math.max(0, a.dashT - dt);
      a.jumpT = Math.max(0, a.jumpT - dt);
      a.stunT = Math.max(0, a.stunT - dt);
      a.smokeT = Math.max(0, a.smokeT - dt);
      a.scoreFlash = Math.max(0, a.scoreFlash - dt);
      a.wanted = Math.max(0, a.wanted - dt);

      if (a.captured) {
        a.respawnT -= dt;
        if (a.respawnT <= 0) respawn(state, a);
        continue;
      }

      let mx = 0;
      let my = 0;
      let wantDash = false;
      let wantJump = false;
      let wantGadget = false;
      let wantAction = false;

      if (a.isPlayer) {
        const basis = DVZ.cameraBasis(state.camera.yaw);
        mx = input.moveX * basis.rx + (-input.moveY) * basis.fx;
        my = input.moveX * basis.ry + (-input.moveY) * basis.fy;
        wantDash = input.dashPressed;
        wantJump = input.jumpPressed;
        wantGadget = input.gadgetPressed;
        wantAction = input.action;
        if (input.pointer.down && !input.pointer.drag && !input.usingTouch) wantAction = true;
      } else {
        const ai = think(state, a, dt);
        mx = ai.mx;
        my = ai.my;
        wantDash = ai.dash;
        wantJump = ai.jump;
        wantGadget = ai.gadget;
        wantAction = ai.action;
      }

      if (a.stunT > 0) {
        mx = 0;
        my = 0;
        wantDash = wantJump = wantGadget = wantAction = false;
      }

      if (wantDash && a.dashCd <= 0 && a.stamina >= 18) {
        a.dashT = 0.22;
        a.dashCd = 2.6;
        a.stamina -= 18;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.dash();
        burst(state, a.x, a.y, a.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
      }
      if (wantJump && a.jumpCd <= 0 && a.grounded) {
        a.jumpT = 0.42;
        a.jumpCd = 2.8;
        a.vz = a.isPlayer ? 6.6 : 5.4;
        a.grounded = false;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.jump();
        burst(state, a.x, a.y, "#f4d27a", 6);
      }
      if (wantGadget && a.gadgetCd <= 0) {
        useGadget(state, a);
      }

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
      else if (a.jumpT > 0) speed = MOVE.jump;
      else if (a.smokeT > 0) speed = MOVE.smoke;
      else if (a.isPlayer && input.dash && a.stamina > 4) {
        speed = MOVE.sprint;
        a.stamina = Math.max(0, a.stamina - 18 * dt);
      }
      if (moving && a.dashT <= 0 && !(a.isPlayer && input.dash)) a.stamina = Math.min(100, a.stamina + 8 * dt);
      else if (!moving) a.stamina = Math.min(100, a.stamina + 16 * dt);

      let tx = 0;
      let ty = 0;
      if (moving) {
        const mag = Math.min(1, Math.hypot(mx, my));
        tx = (mx / (Math.hypot(mx, my) || 1)) * speed * mag;
        ty = (my / (Math.hypot(mx, my) || 1)) * speed * mag;
      } else if (a.dashT > 0 || a.jumpT > 0) {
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

      a.acting = !!wantAction;
      handleAction(state, a, wantAction, dt);
      handleCapture(state, a, wantAction, dt);
    }

    const player = getPlayer(state);
    let threat = false;
    state.actors.forEach(function (o) {
      if (o.team === player.team || o.captured) return;
      if (DVZ.dist(player, o) < 28) threat = true;
    });
    if (threat && !state.alerted) {
      state.alerted = true;
      if (!state.muted) DVZ.AudioFX.alert();
    } else if (!threat) {
      state.alerted = false;
    }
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
    DVZ.pushFeed(state, t("feedRespawn", { name: a.name }), a.team);
  }

  function useGadget(state, a) {
    a.gadgetCd = 8;
    if (a.isPlayer && !state.muted) DVZ.AudioFX.gadget();
    if (a.team === "dobro") {
      state.pulses.push({ x: a.x, y: a.y, r: 2, life: 0.45, max: 28 });
      for (let i = 0; i < state.actors.length; i++) {
        const o = state.actors[i];
        if (o.team === "zlo" && !o.captured && DVZ.dist(a, o) < 28) {
          o.stunT = 1.35;
          o.capture += 0.25;
        }
      }
      burst(state, a.x, a.y, "#5ce1ff", 16);
    } else {
      a.smokeT = 2.4;
      state.smokes.push({ x: a.x, y: a.y, r: 16, life: 3.2 });
      burst(state, a.x, a.y, "#c084fc", 14);
    }
  }

  function handleAction(state, a, holding, dt) {
    if (!holding) {
      a.interactT = Math.max(0, a.interactT - dt * 1.6);
      return;
    }
    let nearest = null;
    let best = 999;
    for (let i = 0; i < state.objectives.length; i++) {
      const o = state.objectives[i];
      const d = DVZ.dist(a, o);
      if (d < o.r + 3.2 && d < best) {
        best = d;
        nearest = o;
      }
    }
    if (!nearest) return;
    a.interactT += dt;
    if (a.isPlayer && !state.muted && Math.floor(a.interactT * 4) !== Math.floor((a.interactT - dt) * 4)) {
      DVZ.AudioFX.tick();
    }

    if (nearest.type === "vault" && a.team === "zlo") {
      nearest.progress += dt / nearest.hold;
      nearest.armed = true;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "zlo", 25, t("scoreVault", { district: nearest.district }));
        a.wanted = 8;
        a.scoreFlash = 0.6;
        nearest.ttl = 0;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.complete();
      }
    } else if (nearest.type === "vault" && a.team === "dobro" && nearest.armed) {
      nearest.progress = Math.max(0, nearest.progress - dt / 1.6);
      if (nearest.progress <= 0) {
        nearest.armed = false;
        DVZ.addScore(state, "dobro", 12, t("scoreStopHeist"));
        nearest.ttl = 0;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.complete();
      }
    } else if (nearest.type === "beacon" && a.team === "zlo" && !nearest.active) {
      nearest.progress += dt / nearest.hold;
      if (nearest.progress >= 1) {
        nearest.active = true;
        nearest.progress = 0;
        nearest.ttl = 28;
        DVZ.addScore(state, "zlo", 15, t("scoreBeaconOn", { district: nearest.district }));
        a.wanted = 7;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.complete();
      }
    } else if (nearest.type === "beacon" && a.team === "dobro" && nearest.active) {
      nearest.progress += dt / nearest.hold;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "dobro", 18, t("scoreBeaconOff"));
        nearest.ttl = 0;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.complete();
      }
    } else if (nearest.type === "intercept" && a.team === "dobro") {
      nearest.progress += dt / nearest.hold;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "dobro", 16, t("scoreCourierCaught"));
        nearest.ttl = 0;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.complete();
      }
    } else if (nearest.type === "intercept" && a.team === "zlo") {
      nearest.progress += dt / 2.2;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "zlo", 14, t("scoreCourierGone"));
        nearest.ttl = 0;
      }
    }
  }

  function handleCapture(state, a, holding, dt) {
    if (a.team !== "dobro" || a.captured) return;
    let target = null;
    let best = 3.4;
    for (let i = 0; i < state.actors.length; i++) {
      const o = state.actors[i];
      if (o.team !== "zlo" || o.captured || o.smokeT > 0) continue;
      const d = DVZ.dist(a, o);
      if (d < best) {
        best = d;
        target = o;
      }
    }
    if (!target) return;
    if (holding || (a.stunT === 0 && target.stunT > 0)) {
      target.capture += dt * (target.stunT > 0 ? 1.3 : 0.85);
      if (target.capture >= 1) {
        target.captured = true;
        target.respawnT = 5.5;
        target.capture = 0;
        DVZ.addScore(state, "dobro", 20, t("scoreCapture", { name: target.name }));
        if (a.isPlayer && !state.muted) DVZ.AudioFX.capture();
      }
    } else {
      target.capture = Math.max(0, target.capture - dt * 0.4);
    }
  }

  function think(state, a, dt) {
    a.aiTimer -= dt;
    const enemies = state.actors.filter(function (o) { return o.team !== a.team && !o.captured; });
    let nearestEnemy = null;
    let enemyD = 9999;
    enemies.forEach(function (e) {
      if (e.smokeT > 0 && a.team === "dobro") return;
      const d = DVZ.dist(a, e);
      if (d < enemyD) {
        enemyD = d;
        nearestEnemy = e;
      }
    });

    const out = { mx: 0, my: 0, dash: false, jump: false, gadget: false, action: false };

    if (a.team === "zlo" && nearestEnemy && enemyD < 36) {
      a.aiState = "flee";
      const ang = Math.atan2(a.y - nearestEnemy.y, a.x - nearestEnemy.x);
      out.mx = Math.cos(ang);
      out.my = Math.sin(ang);
      if (enemyD < 22 && a.gadgetCd <= 0) out.gadget = true;
      if (enemyD < 28 && a.dashCd <= 0) out.dash = true;
      steer(state, a, out);
      return out;
    }

    if (a.team === "dobro" && nearestEnemy && enemyD < 48) {
      a.aiState = "chase";
      out.mx = (nearestEnemy.x - a.x) / enemyD;
      out.my = (nearestEnemy.y - a.y) / enemyD;
      out.action = enemyD < 3.6;
      if (enemyD < 30 && a.gadgetCd <= 0) out.gadget = true;
      if (enemyD > 18 && a.dashCd <= 0) out.dash = true;
      steer(state, a, out);
      return out;
    }

    const obj = pickObjective(state, a);
    if (obj) {
      a.aiState = "objective";
      const d = DVZ.dist(a, obj);
      if (d > 1.6) {
        out.mx = (obj.x - a.x) / d;
        out.my = (obj.y - a.y) / d;
      }
      out.action = d < obj.r + 2.4;
      if (d > 40 && a.jumpCd <= 0 && Math.random() < 0.01) out.jump = true;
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
    let bestScore = -1;
    state.objectives.forEach(function (o) {
      let desire = 0;
      if (a.team === "zlo") {
        if (o.type === "vault") desire = 3;
        if (o.type === "beacon" && !o.active) desire = 2.6;
        if (o.type === "intercept") desire = 2.2;
        if (o.type === "zone") desire = 1.1;
      } else {
        if (o.type === "beacon" && o.active) desire = 3.2;
        if (o.type === "vault" && o.armed) desire = 3;
        if (o.type === "intercept") desire = 2.4;
        if (o.type === "zone") desire = 2;
        if (o.type === "vault") desire = 1.3;
      }
      if (!desire) return;
      const d = DVZ.dist(a, o);
      const score = desire * 80 - d;
      if (score > bestScore) {
        bestScore = score;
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
        if (a.jumpCd <= 0) out.jump = true;
      }
    }
  }

  function updateObjectives(state, dt) {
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
      if (o.type === "beacon" && o.active) {
        o.tick += dt;
        if (o.tick >= 4) {
          o.tick = 0;
          DVZ.addScore(state, "zlo", 2, t("scoreChaos", { district: o.district }));
        }
      }
      if (o.type === "zone") {
        let d = 0;
        let z = 0;
        state.actors.forEach(function (a) {
          if (a.captured) return;
          if (DVZ.dist(a, o) < o.r) {
            if (a.team === "dobro") d++;
            else z++;
          }
        });
        if (d > z) o.owner = "dobro";
        else if (z > d) o.owner = "zlo";
        o.tick += dt;
        if (o.owner && o.tick >= 2) {
          o.tick = 0;
          DVZ.addScore(state, o.owner, 1, t("scoreZone"));
        }
      }
      if (o.type === "vault" && o.armed) {
        let guarded = false;
        state.actors.forEach(function (a) {
          if (a.team === "zlo" && !a.captured && DVZ.dist(a, o) < o.r + 3) guarded = true;
        });
        if (!guarded) o.progress = Math.max(0, o.progress - dt * 0.25);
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
    OBJ_TYPES: OBJ_TYPES,
    SPAWNS: SPAWNS,
  };
})(window);
