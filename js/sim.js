/* Solo simulation: player, AI patrols, asymmetric objectives, round flow. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;

  const SPAWNS = {
    dobro: [
      { x: 300, y: 1180 },
      { x: 360, y: 1220 },
      { x: 250, y: 1260 },
      { x: 420, y: 1160 },
    ],
    zlo: [
      { x: 1760, y: 620 },
      { x: 1880, y: 700 },
      { x: 1640, y: 780 },
      { x: 1980, y: 540 },
    ],
  };

  const OBJ_TYPES = {
    vault: { name: "Trezor", r: 28, hold: 2.8 },
    beacon: { name: "Maják chaosu", r: 26, hold: 2.4 },
    zone: { name: "Mestská zóna", r: 54, hold: 0 },
    intercept: { name: "Kuriér", r: 24, hold: 1.6 },
  };

  function startRound(state, team) {
    const city = state.city || DVZ.generateCity(0x51f15e);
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

    const namesD = ["Ty", "Mira", "Holt", "Vesper"];
    const namesZ = ["Ty", "Nox", "Kite", "Rook"];
    for (let i = 0; i < 4; i++) {
      const d = SPAWNS.dobro[i];
      const spot = DVZ.findOpenSpot(city, d.x, d.y);
      state.actors.push(DVZ.createActor({
        id: i + 1,
        team: "dobro",
        isPlayer: team === "dobro" && i === 0,
        name: team === "dobro" && i === 0 ? "Ty" : namesD[i],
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
        name: team === "zlo" && i === 0 ? "Ty" : namesZ[i],
        x: spot.x,
        y: spot.y,
        patrolI: i * 4 + 2,
      }));
    }
    state.playerId = team === "dobro" ? 1 : 5;
    const player = getPlayer(state);
    state.camera.x = player.x;
    state.camera.y = player.y;
    state.camera.yaw = Math.PI / 2 - (player.angle || 0);
    state.camera.pitch = 0.28;
    state.camera.lookHold = 0;
    spawnObjective(state, "vault");
    spawnObjective(state, "beacon");
    spawnObjective(state, "zone");
    spawnObjective(state, "intercept");
    DVZ.pushFeed(state, "Nočná hliadka začína. Mesto nespí.", "info");
    DVZ.AudioFX.start(state.muted);
  }

  function getPlayer(state) {
    for (let i = 0; i < state.actors.length; i++) {
      if (state.actors[i].id === state.playerId) return state.actors[i];
    }
    return state.actors[0];
  }

  function spawnObjective(state, forceType) {
    const city = state.city;
    const types = ["vault", "beacon", "zone", "intercept"];
    const type = forceType || types[Math.floor(Math.random() * types.length)];
    const districts = ["centrum", "pristav", "priemysel", "park", "namestie", "policia", "nemocnica"];
    const district = districts[Math.floor(Math.random() * districts.length)];
    const road = DVZ.randomRoadPoint(city, Math.random, district);
    const spot = DVZ.findOpenSpot(city, road.x + (Math.random() - 0.5) * 40, road.y + (Math.random() - 0.5) * 40);
    const meta = OBJ_TYPES[type];
    state.objectives.push({
      id: state.nextObjId++,
      type: type,
      name: meta.name,
      x: spot.x,
      y: spot.y,
      r: meta.r,
      hold: meta.hold,
      progress: 0,
      district: DVZ.districtAt(spot.x, spot.y).name,
      active: type === "zone",
      armed: false,
      owner: type === "zone" ? null : null,
      ttl: type === "zone" ? 55 : 42,
      tick: 0,
      courierAngle: Math.random() * Math.PI * 2,
    });
  }

  function step(state, input, dt) {
    if (state.phase !== "play") return;
    state.time += dt;
    state.roundLeft = Math.max(0, state.roundLeft - dt);
    state.spawnTimer -= dt;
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

    if (state.roundLeft <= 0) endRound(state);
  }

  function endRound(state) {
    state.phase = "results";
    if (state.score.dobro > state.score.zlo) state.winner = "dobro";
    else if (state.score.zlo > state.score.dobro) state.winner = "zlo";
    else state.winner = "draw";
    DVZ.pushFeed(state, "Kolo skončilo.", "info");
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
        const yaw = state.camera.yaw;
        const fx = Math.sin(yaw);
        const fy = Math.cos(yaw);
        const rx = Math.cos(yaw);
        const ry = -Math.sin(yaw);
        mx = input.moveX * rx + (-input.moveY) * fx;
        my = input.moveX * ry + (-input.moveY) * fy;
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
        if (a.isPlayer) DVZ.AudioFX.dash(state.muted);
        burst(state, a.x, a.y, a.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
      }
      if (wantJump && a.jumpCd <= 0 && a.grounded) {
        a.jumpT = 0.42;
        a.jumpCd = 2.8;
        a.vz = a.isPlayer ? 118 : 86;
        a.grounded = false;
        if (a.isPlayer) DVZ.AudioFX.jump(state.muted);
        burst(state, a.x, a.y, "#f4d27a", 6);
      }
      if (wantGadget && a.gadgetCd <= 0) {
        useGadget(state, a);
      }

      const moving = Math.hypot(mx, my) > 0.08;
      if (moving) a.angle = Math.atan2(my, mx);
      let speed = 148;
      if (a.dashT > 0) speed = 340;
      else if (a.jumpT > 0) speed = 260;
      else if (a.smokeT > 0) speed = 176;
      if (moving && a.dashT <= 0) a.stamina = Math.min(100, a.stamina + 8 * dt);
      else a.stamina = Math.min(100, a.stamina + 16 * dt);

      let vx = 0;
      let vy = 0;
      if (moving) {
        const mag = Math.min(1, Math.hypot(mx, my));
        vx = (mx / (Math.hypot(mx, my) || 1)) * speed * mag;
        vy = (my / (Math.hypot(mx, my) || 1)) * speed * mag;
      } else if (a.dashT > 0 || a.jumpT > 0) {
        vx = Math.cos(a.angle) * speed;
        vy = Math.sin(a.angle) * speed;
      }
      a.vx = vx;
      a.vy = vy;
      if (a.isPlayer) DVZ.resolveMove3(state.city, a, a.x + vx * dt, a.y + vy * dt);
      else DVZ.resolveMove(state.city, a, a.x + vx * dt, a.y + vy * dt);

      a.vz -= 260 * dt;
      a.z += a.vz * dt;
      const support = a.isPlayer ? DVZ.supportHeight(state.city, a.x, a.y) : 0;
      if (a.z <= support) {
        a.z = support;
        a.vz = 0;
        a.grounded = true;
      } else {
        a.grounded = false;
      }

      a.acting = !!wantAction;
      handleAction(state, a, wantAction, dt);
      handleCapture(state, a, wantAction, dt);
    }
  }

  function respawn(state, a) {
    const pool = SPAWNS[a.team];
    const p = pool[Math.floor(Math.random() * pool.length)];
    const spot = DVZ.findOpenSpot(state.city, p.x, p.y);
    a.x = spot.x;
    a.y = spot.y;
    a.z = 0;
    a.vz = 0;
    a.grounded = true;
    a.captured = false;
    a.capture = 0;
    a.hp = 100;
    a.stunT = 0;
    a.smokeT = 0;
    DVZ.pushFeed(state, a.name + " sa vracia do ulíc.", a.team);
  }

  function useGadget(state, a) {
    a.gadgetCd = 8;
    if (a.isPlayer) DVZ.AudioFX.gadget(state.muted);
    if (a.team === "dobro") {
      state.pulses.push({ x: a.x, y: a.y, r: 8, life: 0.45, max: 118 });
      for (let i = 0; i < state.actors.length; i++) {
        const o = state.actors[i];
        if (o.team === "zlo" && !o.captured && DVZ.dist(a, o) < 118) {
          o.stunT = 1.35;
          o.capture += 0.25;
        }
      }
      burst(state, a.x, a.y, "#5ce1ff", 16);
    } else {
      a.smokeT = 2.4;
      state.smokes.push({ x: a.x, y: a.y, r: 70, life: 3.2 });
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
      if (d < o.r + 18 && d < best) {
        best = d;
        nearest = o;
      }
    }
    if (!nearest) return;

    if (nearest.type === "vault" && a.team === "zlo") {
      nearest.progress += dt / nearest.hold;
      nearest.armed = true;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "zlo", 25, "vykradnutý trezor v " + nearest.district);
        a.wanted = 8;
        a.scoreFlash = 0.6;
        nearest.ttl = 0;
        if (a.isPlayer) DVZ.AudioFX.score(state.muted);
      }
    } else if (nearest.type === "vault" && a.team === "dobro" && nearest.armed) {
      nearest.progress = Math.max(0, nearest.progress - dt / 1.6);
      if (nearest.progress <= 0) {
        nearest.armed = false;
        DVZ.addScore(state, "dobro", 12, "zastavená lúpež");
        nearest.ttl = 0;
      }
    } else if (nearest.type === "beacon" && a.team === "zlo" && !nearest.active) {
      nearest.progress += dt / nearest.hold;
      if (nearest.progress >= 1) {
        nearest.active = true;
        nearest.progress = 0;
        nearest.ttl = 28;
        DVZ.addScore(state, "zlo", 15, "maják chaosu v " + nearest.district);
        a.wanted = 7;
        if (a.isPlayer) DVZ.AudioFX.score(state.muted);
      }
    } else if (nearest.type === "beacon" && a.team === "dobro" && nearest.active) {
      nearest.progress += dt / nearest.hold;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "dobro", 18, "zneškodnený maják");
        nearest.ttl = 0;
        if (a.isPlayer) DVZ.AudioFX.score(state.muted);
      }
    } else if (nearest.type === "intercept" && a.team === "dobro") {
      nearest.progress += dt / nearest.hold;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "dobro", 16, "zadržaný kuriér");
        nearest.ttl = 0;
        if (a.isPlayer) DVZ.AudioFX.score(state.muted);
      }
    } else if (nearest.type === "intercept" && a.team === "zlo") {
      nearest.progress += dt / 2.2;
      if (nearest.progress >= 1) {
        DVZ.addScore(state, "zlo", 14, "kuriér unikol s lupom");
        nearest.ttl = 0;
      }
    }
  }

  function handleCapture(state, a, holding, dt) {
    if (a.team !== "dobro" || a.captured) return;
    let target = null;
    let best = 34;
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
    if (holding || a.stunT === 0 && target.stunT > 0) {
      target.capture += dt * (target.stunT > 0 ? 1.3 : 0.85);
      if (target.capture >= 1) {
        target.captured = true;
        target.respawnT = 5.5;
        target.capture = 0;
        DVZ.addScore(state, "dobro", 20, "zadržaný " + target.name);
        if (a.isPlayer) DVZ.AudioFX.capture(state.muted);
      }
    } else {
      target.capture = Math.max(0, target.capture - dt * 0.4);
    }
  }

  function think(state, a, dt) {
    a.aiTimer -= dt;
    const enemies = state.actors.filter(function (o) { return o.team !== a.team && !o.captured; });
    const allies = state.actors.filter(function (o) { return o.team === a.team && o.id !== a.id && !o.captured; });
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

    if (a.team === "zlo" && nearestEnemy && enemyD < 150) {
      a.aiState = "flee";
      const ang = Math.atan2(a.y - nearestEnemy.y, a.x - nearestEnemy.x);
      out.mx = Math.cos(ang);
      out.my = Math.sin(ang);
      if (enemyD < 90 && a.gadgetCd <= 0) out.gadget = true;
      if (enemyD < 120 && a.dashCd <= 0) out.dash = true;
      steer(state, a, out);
      return out;
    }

    if (a.team === "dobro" && nearestEnemy && enemyD < 210) {
      a.aiState = "chase";
      out.mx = (nearestEnemy.x - a.x) / enemyD;
      out.my = (nearestEnemy.y - a.y) / enemyD;
      out.action = enemyD < 36;
      if (enemyD < 130 && a.gadgetCd <= 0) out.gadget = true;
      if (enemyD > 80 && a.dashCd <= 0) out.dash = true;
      steer(state, a, out);
      return out;
    }

    const obj = pickObjective(state, a);
    if (obj) {
      a.aiState = "objective";
      const d = DVZ.dist(a, obj);
      if (d > 8) {
        out.mx = (obj.x - a.x) / d;
        out.my = (obj.y - a.y) / d;
      }
      out.action = d < obj.r + 12;
      if (d > 160 && a.jumpCd <= 0 && Math.random() < 0.01) out.jump = true;
      steer(state, a, out);
      return out;
    }

    a.aiState = "patrol";
    const wps = state.city.waypoints;
    const wp = wps[a.patrolI % wps.length];
    const d = DVZ.dist(a, wp);
    if (d < 28) a.patrolI = (a.patrolI + 3 + (a.id % 5)) % wps.length;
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
      const score = desire * 200 - d;
      if (score > bestScore) {
        bestScore = score;
        best = o;
      }
    });
    return best;
  }

  function steer(state, a, out) {
    const look = 28;
    const nx = a.x + out.mx * look;
    const ny = a.y + out.my * look;
    if (DVZ.blocked(state.city, nx, ny, a.radius + 2)) {
      const left = { mx: -out.my, my: out.mx };
      const right = { mx: out.my, my: -out.mx };
      if (!DVZ.blocked(state.city, a.x + left.mx * look, a.y + left.my * look, a.radius + 2)) {
        out.mx = left.mx;
        out.my = left.my;
      } else if (!DVZ.blocked(state.city, a.x + right.mx * look, a.y + right.my * look, a.radius + 2)) {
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
      if (o.type === "intercept") {
        o.courierAngle += dt * 0.7;
        const nx = o.x + Math.cos(o.courierAngle) * 18 * dt * 8;
        const ny = o.y + Math.sin(o.courierAngle * 0.8) * 18 * dt * 8;
        if (!DVZ.blocked(state.city, nx, ny, 12)) {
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
          DVZ.addScore(state, "zlo", 2, "chaos v " + o.district);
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
          DVZ.addScore(state, o.owner, 1, "kontrola zóny");
        }
      }
      if (o.type === "vault" && o.armed) {
        let guarded = false;
        state.actors.forEach(function (a) {
          if (a.team === "zlo" && !a.captured && DVZ.dist(a, o) < o.r + 16) guarded = true;
        });
        if (!guarded) o.progress = Math.max(0, o.progress - dt * 0.25);
      }
    }
  }

  function burst(state, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 90;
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
    state.attract.x = 1800 + Math.cos(state.attract.t * 0.07) * 980;
    state.attract.y = 1200 + Math.sin(state.attract.t * 0.05) * 820;
    state.camera.x += (state.attract.x - state.camera.x) * Math.min(1, 1.6 * dt);
    state.camera.y += (state.attract.y - state.camera.y) * Math.min(1, 1.6 * dt);
    state.camera.yaw = state.attract.t * 0.08;
    state.camera.pitch = 0.72;
    state.camera.dist = 460;
    state.time += dt;
  }

  DVZ.Sim = {
    startRound: startRound,
    step: step,
    attractStep: attractStep,
    getPlayer: getPlayer,
    OBJ_TYPES: OBJ_TYPES,
  };
})(window);
