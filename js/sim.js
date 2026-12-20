/* Arena simulation: movement, plasma combat, CTF, TDM, pickups, and bot AI. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const MOVE = DVZ.MOVE;
  const FIRE_CD = 0.15;
  const MELEE_CD = 0.42;
  const MELEE_RANGE = 2.35;
  const BOLT_SPEED = 52;
  const BOLT_DAMAGE = 17;
  const MELEE_DAMAGE = 34;
  const RESPAWN = 2.5;
  const LOCK_RANGE = 38;
  const SNAP_RANGE = 26;
  const PLAYER_HIT_R = 0.95;
  const LOCK_STICKY = 0.28;

  function t(key, vars) {
    return DVZ.I18n ? DVZ.I18n.t(key, vars) : key;
  }

  function startRound(state, team, mode) {
    const city = DVZ.generateCity(0x51f15e);
    state.city = city;
    state.phase = "play";
    state.time = 0;
    state.roundLeft = DVZ.ROUND_SECONDS;
    state.mode = mode || state.selectedMode || "ctf";
    state.playerTeam = team;
    state.score = { dobro: 0, zlo: 0 };
    state.particles = [];
    state.pops = [];
    state.bolts = [];
    state.feed = [];
    state.toast = null;
    state.banner = null;
    state.hitmarker = 0;
    state.shake = 0;
    state.winner = null;
    state.mapOpen = false;
    state.nextBoltId = 1;
    state.lockId = null;
    state.lockT = 0;
    state.strongAim = false;
    state.actors = [];
    state.flags = {
      dobro: DVZ.createFlag("dobro", city.flags.dobro.x, city.flags.dobro.y),
      zlo: DVZ.createFlag("zlo", city.flags.zlo.x, city.flags.zlo.y),
    };
    state.pickups = city.pickups.map(function (p) {
      return { id: p.id, kind: p.kind, x: p.x, y: p.y, ready: true, respawn: 0 };
    });

    const namesD = [t("you"), "Mira", "Holt", "Vesper"];
    const namesZ = [t("you"), "Nox", "Kite", "Rook"];
    for (let i = 0; i < 4; i++) {
      const d = city.spawns.dobro[i];
      state.actors.push(DVZ.createActor({
        id: i + 1,
        team: "dobro",
        isPlayer: team === "dobro" && i === 0,
        name: team === "dobro" && i === 0 ? t("you") : namesD[i],
        x: d.x,
        y: d.y,
        angle: d.angle,
      }));
    }
    for (let i = 0; i < 4; i++) {
      const d = city.spawns.zlo[i];
      state.actors.push(DVZ.createActor({
        id: i + 5,
        team: "zlo",
        isPlayer: team === "zlo" && i === 0,
        name: team === "zlo" && i === 0 ? t("you") : namesZ[i],
        x: d.x,
        y: d.y,
        angle: d.angle,
      }));
    }
    state.playerId = team === "dobro" ? 1 : 5;
    const player = getPlayer(state);
    player.z = DVZ.supportHeight(city, player.x, player.y, 0);
    state.camera.x = player.x;
    state.camera.y = player.y;
    state.camera.yaw = Math.PI / 2 - (player.angle || 0);
    state.camera.pitch = 0.32;
    state.camera.lookHold = 0;
    DVZ.pushToast(state, state.mode === "tdm" ? t("feedStartTdm") : t("feedStartCtf"), "info");
    DVZ.AudioFX.start();
  }

  function getPlayer(state) {
    for (let i = 0; i < state.actors.length; i++) {
      if (state.actors[i].id === state.playerId) return state.actors[i];
    }
    return state.actors[0];
  }

  function actorById(state, id) {
    for (let i = 0; i < state.actors.length; i++) {
      if (state.actors[i].id === id) return state.actors[i];
    }
    return null;
  }

  function step(state, input, dt) {
    if (state.phase !== "play") return;
    if (state.mapOpen) {
      updateCamera(state, input, dt);
      return;
    }
    state.time += dt;
    state.roundLeft = Math.max(0, state.roundLeft - dt);
    state.hitmarker = Math.max(0, state.hitmarker - dt);
    state.shake = Math.max(0, state.shake - dt);
    if (state.toast) {
      state.toast.t -= dt;
      if (state.toast.t <= 0) state.toast = null;
    }
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }

    state.strongAim = !!(input.usingTouch || input.usingGamepad);
    state.autoFire = !!input.autoFire;
    updateLock(state, input, dt);
    updateActors(state, input, dt);
    updateBolts(state, dt);
    updatePickups(state, dt);
    if (state.mode === "ctf") updateFlags(state, dt);
    updateFx(state, dt);
    updateCamera(state, input, dt);

    if (checkWin(state) || state.roundLeft <= 0) endRound(state);
  }

  function checkWin(state) {
    if (state.mode === "ctf") {
      return state.score.dobro >= DVZ.CTF_CAPTURES || state.score.zlo >= DVZ.CTF_CAPTURES;
    }
    return state.score.dobro >= DVZ.TDM_KILLS || state.score.zlo >= DVZ.TDM_KILLS;
  }

  function endRound(state) {
    state.phase = "results";
    if (state.score.dobro > state.score.zlo) state.winner = "dobro";
    else if (state.score.zlo > state.score.dobro) state.winner = "zlo";
    else state.winner = "draw";
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpYaw(cur, target, rate, dt) {
    return cur + wrapAngle(target - cur) * Math.min(1, rate * dt);
  }

  function updateCamera(state, input, dt) {
    const p = getPlayer(state);
    state.camera.x += (p.x - state.camera.x) * Math.min(1, 10 * dt);
    state.camera.y += (p.y - state.camera.y) * Math.min(1, 10 * dt);
    if (input.looking) {
      state.camera.yaw += input.lookX * 0.0052;
      state.camera.pitch = DVZ.clamp(state.camera.pitch + input.lookY * 0.0038, 0.14, 0.72);
      state.camera.lookHold = 1.6;
      return;
    }
    state.camera.lookHold = Math.max(0, state.camera.lookHold - dt);
    const assist = !!(input.usingTouch || input.usingGamepad);
    if (!assist || state.camera.lookHold > 0 || p.dead) return;

    const lock = actorById(state, state.lockId);
    const firing = !!(p.firing || input.fire);
    if (firing && lock && !lock.dead) {
      const aim = Math.atan2(lock.y - p.y, lock.x - p.x);
      state.camera.yaw = lerpYaw(state.camera.yaw, Math.PI / 2 - aim, 6.4, dt);
      return;
    }

    const moving = Math.hypot(input.moveX, input.moveY) > 0.12 || Math.hypot(p.vx, p.vy) > 1.15;
    if (!moving) return;
    const face = Math.hypot(p.vx, p.vy) > 0.85 ? Math.atan2(p.vy, p.vx) : p.angle;
    state.camera.yaw = lerpYaw(state.camera.yaw, Math.PI / 2 - face, 2.35, dt);
  }

  function approach(cur, target, rate, dt) {
    const d = target - cur;
    const stepN = rate * dt;
    if (Math.abs(d) <= stepN) return target;
    return cur + Math.sign(d) * stepN;
  }

  function updateActors(state, input, dt) {
    for (let i = 0; i < state.actors.length; i++) {
      const a = state.actors[i];
      a.dashCd = Math.max(0, a.dashCd - dt);
      a.fireCd = Math.max(0, a.fireCd - dt);
      a.meleeCd = Math.max(0, a.meleeCd - dt);
      a.dashT = Math.max(0, a.dashT - dt);
      a.jumpPadCd = Math.max(0, a.jumpPadCd - dt);
      a.hurtT = Math.max(0, a.hurtT - dt);
      a.boostT = Math.max(0, a.boostT - dt);
      a.streakT = Math.max(0, a.streakT - dt);
      if (a.streakT <= 0) a.streak = 0;
      a.scoreFlash = Math.max(0, a.scoreFlash - dt);

      if (a.dead) {
        a.respawnT -= dt;
        a.firing = false;
        if (a.respawnT <= 0) respawn(state, a);
        continue;
      }
      if (a.holdT > 0) {
        a.holdT -= dt;
        a.vx = 0;
        a.vy = 0;
        a.firing = false;
        continue;
      }

      let mx = 0;
      let my = 0;
      let wantDash = false;
      let wantFire = false;
      let aimYaw = a.angle;

      if (a.isPlayer) {
        const basis = DVZ.cameraBasis(state.camera.yaw);
        mx = input.moveX * basis.rx + (-input.moveY) * basis.fx;
        my = input.moveX * basis.ry + (-input.moveY) * basis.fy;
        wantDash = input.dashPressed;
        wantFire = input.fire;
        aimYaw = Math.PI / 2 - state.camera.yaw;
        if (state.strongAim && state.lockId) {
          const locked = actorById(state, state.lockId);
          if (locked && !locked.dead) aimYaw = predictAim(a, locked);
        }
      } else {
        const ai = think(state, a, dt);
        mx = ai.mx;
        my = ai.my;
        wantDash = ai.dash;
        wantFire = ai.fire;
        aimYaw = ai.aim;
      }

      if (wantDash && a.dashCd <= 0) {
        a.dashT = 0.18;
        a.dashCd = 1.35;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.dash();
        burst(state, a.x, a.y, a.z + 0.4, a.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
      }

      const moving = Math.hypot(mx, my) > 0.08;
      if (wantFire) {
        a.angle = aimYaw;
      } else if (moving) {
        const targetAng = Math.atan2(my, mx);
        let diff = targetAng - a.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.angle += diff * Math.min(1, MOVE.turn * dt);
      }

      let speed = MOVE.run;
      if (a.dashT > 0) speed = MOVE.dash;
      if (a.carrying) speed *= 0.92;

      let tx = 0;
      let ty = 0;
      if (moving) {
        const mag = Math.min(1, Math.hypot(mx, my));
        const len = Math.hypot(mx, my) || 1;
        tx = (mx / len) * speed * mag;
        ty = (my / len) * speed * mag;
      } else if (a.dashT > 0) {
        tx = Math.cos(a.angle) * speed;
        ty = Math.sin(a.angle) * speed;
      }
      const rate = moving || a.dashT > 0 ? MOVE.accel : MOVE.brake;
      a.vx = approach(a.vx, tx, rate, dt);
      a.vy = approach(a.vy, ty, rate, dt);
      DVZ.resolveMove3(state.city, a, a.x + a.vx * dt, a.y + a.vy * dt);

      a.vz -= MOVE.gravity * dt;
      a.z += a.vz * dt;
      const support = DVZ.supportHeight(state.city, a.x, a.y, a.z);
      if (a.z <= support) {
        a.z = support;
        a.vz = 0;
        a.grounded = true;
      } else {
        a.grounded = false;
      }

      if (a.grounded && a.jumpPadCd <= 0) {
        const pad = DVZ.padAt(state.city, a.x, a.y);
        if (pad) {
          a.vz = pad.boostZ;
          a.vx += pad.boostX;
          a.vy += pad.boostY;
          a.grounded = false;
          a.jumpPadCd = 0.55;
          burst(state, a.x, a.y, a.z + 0.2, "#f4d27a", 12);
          if (a.isPlayer && !state.muted) DVZ.AudioFX.jumppad();
        }
      }

      if (a.isPlayer && a.grounded && Math.hypot(a.vx, a.vy) > 1.1 && !state.muted) {
        DVZ.AudioFX.footstep(a.dashT > 0);
      }

      a.acting = !!wantFire;
      a.firing = !!wantFire;
      if (wantFire) tryFire(state, a, aimYaw);
      tryPickup(state, a);
    }
  }

  function respawn(state, a) {
    const pool = state.city.spawns[a.team];
    const p = pool[Math.floor(Math.random() * pool.length)];
    const spot = DVZ.findOpenSpot(state.city, p.x, p.y);
    a.x = spot.x;
    a.y = spot.y;
    a.z = DVZ.supportHeight(state.city, a.x, a.y, 0);
    a.vz = 0;
    a.vx = 0;
    a.vy = 0;
    a.grounded = true;
    a.dead = false;
    a.hp = 100;
    a.shield = 0;
    a.boostT = 0;
    a.carrying = null;
    a.angle = p.angle;
    DVZ.pushToast(state, t("feedRespawn", { name: a.name }), a.team);
  }

  function nearestEnemy(state, a, range) {
    let best = null;
    let bd = range || 999;
    for (let i = 0; i < state.actors.length; i++) {
      const o = state.actors[i];
      if (o.team === a.team || o.dead) continue;
      const d = DVZ.dist(a, o);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  function facingFromCamera(state) {
    return Math.PI / 2 - state.camera.yaw;
  }

  function angleTo(from, to) {
    return Math.atan2(to.y - from.y, to.x - from.x);
  }

  function predictAim(a, target) {
    const dx = target.x - a.x;
    const dy = target.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const tLead = dist / BOLT_SPEED;
    const lead = 0.62;
    const px = target.x + (target.vx || 0) * tLead * lead;
    const py = target.y + (target.vy || 0) * tLead * lead;
    return Math.atan2(py - a.y, px - a.x);
  }

  function lockStillValid(state, player, target) {
    if (!target || target.dead || target.team === player.team) return false;
    const d = DVZ.dist(player, target);
    if (d > LOCK_RANGE + 2) return false;
    return DVZ.hasLos(state.city, player, target);
  }

  function acquireLockTarget(state, player) {
    const face = facingFromCamera(state);
    const fx = Math.cos(face);
    const fy = Math.sin(face);
    let bestCenter = null;
    let bestCenterScore = 1e9;
    let nearest = null;
    let nearestD = SNAP_RANGE + 0.01;
    let farCenter = null;
    let farScore = 1e9;

    for (let i = 0; i < state.actors.length; i++) {
      const o = state.actors[i];
      if (o.team === player.team || o.dead) continue;
      const d = DVZ.dist(player, o);
      if (d < 0.35 || d > LOCK_RANGE) continue;
      if (!DVZ.hasLos(state.city, player, o)) continue;
      const dx = (o.x - player.x) / d;
      const dy = (o.y - player.y) / d;
      const dot = dx * fx + dy * fy;
      const ang = Math.acos(DVZ.clamp(dot, -1, 1));
      const score = ang * 18 + d * 0.1;
      if (d <= SNAP_RANGE) {
        if (score < bestCenterScore) {
          bestCenterScore = score;
          bestCenter = o;
        }
        if (d < nearestD) {
          nearestD = d;
          nearest = o;
        }
      } else if (dot > -0.12 && score < farScore) {
        farScore = score;
        farCenter = o;
      }
    }

    if (bestCenter) {
      const d = DVZ.dist(player, bestCenter);
      const dx = (bestCenter.x - player.x) / d;
      const dy = (bestCenter.y - player.y) / d;
      const dot = dx * fx + dy * fy;
      if (dot > -0.2) return bestCenter;
      return nearest;
    }
    return nearest || farCenter;
  }

  function updateLock(state, input, dt) {
    const player = getPlayer(state);
    if (player.dead) {
      state.lockId = null;
      state.lockT = 0;
      return;
    }
    const current = actorById(state, state.lockId);
    const next = acquireLockTarget(state, player);
    if (next) {
      if (!current || current.id !== next.id) {
        if (current && lockStillValid(state, player, current) && state.lockT > 0) {
          const keepD = DVZ.dist(player, current);
          const nextD = DVZ.dist(player, next);
          const face = facingFromCamera(state);
          const keepAng = Math.abs(wrapAngle(angleTo(player, current) - face));
          const nextAng = Math.abs(wrapAngle(angleTo(player, next) - face));
          if (keepD <= SNAP_RANGE && nextAng > keepAng + 0.18 && nextD > keepD - 1.2) {
            state.lockT = Math.max(0, state.lockT - dt);
            return;
          }
        }
        state.lockId = next.id;
      }
      state.lockT = LOCK_STICKY;
      return;
    }
    if (current && lockStillValid(state, player, current) && state.lockT > 0) {
      state.lockT -= dt;
      return;
    }
    state.lockId = null;
    state.lockT = 0;
    void input;
  }

  function magnetAim(state, a, yaw) {
    let best = null;
    let bestScore = 0.28;
    const fx = Math.cos(yaw);
    const fy = Math.sin(yaw);
    for (let i = 0; i < state.actors.length; i++) {
      const o = state.actors[i];
      if (o.team === a.team || o.dead) continue;
      const dx = o.x - a.x;
      const dy = o.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.4 || d > 32) continue;
      if (!DVZ.hasLos(state.city, a, o)) continue;
      const dot = (dx / d) * fx + (dy / d) * fy;
      if (dot < 0.62) continue;
      const score = (1 - dot) + d * 0.0035;
      if (score < bestScore) {
        bestScore = score;
        best = o;
      }
    }
    if (!best) return yaw;
    const target = predictAim(a, best);
    return yaw + wrapAngle(target - yaw) * 0.42;
  }

  function tryFire(state, a, yaw) {
    const meleeTarget = nearestEnemy(state, a, MELEE_RANGE);
    if (meleeTarget && Math.abs((meleeTarget.z || 0) - (a.z || 0)) < 1.6) {
      if (a.meleeCd <= 0) doMelee(state, a, meleeTarget);
      return;
    }
    if (a.fireCd > 0) return;
    a.fireCd = FIRE_CD;
    let dir = yaw;
    if (a.isPlayer) {
      const lock = actorById(state, state.lockId);
      if (state.strongAim && lock && !lock.dead) dir = predictAim(a, lock);
      else dir = magnetAim(state, a, yaw);
    }
    const dmgMul = a.boostT > 0 ? 1.45 : 1;
    const speed = a.isPlayer ? BOLT_SPEED : 44;
    const spawnZ = (a.z || 0) + 1.22;
    let vz = 0;
    if (a.isPlayer) {
      const lock = actorById(state, state.lockId);
      if (lock && !lock.dead) {
        const dist = Math.hypot(lock.x - a.x, lock.y - a.y);
        const flight = Math.max(0.08, dist / speed);
        vz = (((lock.z || 0) + 1.08) - spawnZ) / flight;
      }
    }
    state.bolts.push({
      id: state.nextBoltId++,
      team: a.team,
      ownerId: a.id,
      x: a.x + Math.cos(dir) * 0.7,
      y: a.y + Math.sin(dir) * 0.7,
      z: spawnZ,
      vx: Math.cos(dir) * speed,
      vy: Math.sin(dir) * speed,
      vz: vz,
      life: 1.28,
      damage: BOLT_DAMAGE * dmgMul,
      fromPlayer: !!a.isPlayer,
    });
    if ((a.isPlayer || DVZ.dist(a, getPlayer(state)) < 22) && !state.muted) DVZ.AudioFX.fire(a.team);
  }

  function doMelee(state, a, target) {
    a.meleeCd = MELEE_CD;
    a.fireCd = Math.max(a.fireCd, 0.12);
    const dmg = MELEE_DAMAGE * (a.boostT > 0 ? 1.35 : 1);
    hurt(state, target, dmg, a);
    const ang = Math.atan2(target.y - a.y, target.x - a.x);
    target.vx += Math.cos(ang) * 8.5;
    target.vy += Math.sin(ang) * 8.5;
    burst(state, target.x, target.y, (target.z || 0) + 1.1, "#ffe08a", 14);
    if (a.isPlayer && !state.muted) DVZ.AudioFX.melee();
  }

  function hurt(state, target, amount, attacker) {
    if (target.dead) return;
    let left = amount;
    if (target.shield > 0) {
      const absorb = Math.min(target.shield, left);
      target.shield -= absorb;
      left -= absorb;
    }
    target.hp -= left;
    target.hurtT = 0.18;
    state.pops.push({
      x: target.x,
      y: target.y,
      z: (target.z || 0) + 2.1,
      text: String(Math.round(amount)),
      t: 0.7,
      life: 0.7,
    });
    if (attacker && attacker.isPlayer) {
      state.hitmarker = 0.2;
      state.shake = Math.max(state.shake, 0.1);
      if (!state.muted) DVZ.AudioFX.hit();
    }
    if (target.isPlayer) state.shake = Math.max(state.shake, 0.12);
    if (target.hp <= 0) eliminate(state, target, attacker);
  }

  function eliminate(state, target, attacker) {
    target.hp = 0;
    target.dead = true;
    target.respawnT = RESPAWN;
    target.vx = 0;
    target.vy = 0;
    burst(state, target.x, target.y, (target.z || 0) + 1, target.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 18);
    state.pops.push({
      x: target.x,
      y: target.y,
      z: (target.z || 0) + 2.3,
      text: t("ko"),
      t: 0.9,
      life: 0.9,
    });
    if (state.mode === "ctf") dropFlag(state, target);
    if (attacker && attacker.team !== target.team) {
      attacker.kills += 1;
      attacker.streak += 1;
      attacker.streakT = 4.2;
      if (state.mode === "tdm") DVZ.addScore(state, attacker.team, 1, "ko");
      if (attacker.isPlayer) {
        state.shake = 0.22;
        if (!state.muted) DVZ.AudioFX.ko();
        if (attacker.streak === 2) DVZ.pushBanner(state, t("doubleKill"), "ko");
        else if (attacker.streak === 3) DVZ.pushBanner(state, t("tripleKill"), "ko");
        else if (attacker.streak >= 5) DVZ.pushBanner(state, t("dominate"), "ko");
      }
    } else if (target.isPlayer && !state.muted) {
      DVZ.AudioFX.ko();
    }
  }

  function updateBolts(state, dt) {
    for (let i = state.bolts.length - 1; i >= 0; i--) {
      const b = state.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      let hit = b.life <= 0;
      if (!hit && DVZ.blocked3(state.city, b.x, b.y, 0.12, b.z - 0.4)) {
        hit = true;
        burst(state, b.x, b.y, b.z, "#d7e7ff", 5);
      }
      if (!hit) {
        for (let k = 0; k < state.actors.length; k++) {
          const o = state.actors[k];
          if (o.dead || o.team === b.team) continue;
          const dz = Math.abs((o.z || 0) + 1.05 - b.z);
          const hitR = b.fromPlayer ? PLAYER_HIT_R : o.radius + 0.38;
          const zTol = b.fromPlayer ? 1.45 : 1.15;
          if (dz < zTol && Math.hypot(o.x - b.x, o.y - b.y) < hitR) {
            hurt(state, o, b.damage, actorById(state, b.ownerId));
            burst(state, b.x, b.y, b.z, o.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
            hit = true;
            break;
          }
        }
      }
      if (hit) state.bolts.splice(i, 1);
    }
  }

  function updatePickups(state, dt) {
    for (let i = 0; i < state.pickups.length; i++) {
      const p = state.pickups[i];
      if (!p.ready) {
        p.respawn -= dt;
        if (p.respawn <= 0) p.ready = true;
      }
    }
  }

  function tryPickup(state, a) {
    if (a.dead) return;
    for (let i = 0; i < state.pickups.length; i++) {
      const p = state.pickups[i];
      if (!p.ready) continue;
      if (Math.hypot(a.x - p.x, a.y - p.y) > 1.25) continue;
      if (Math.abs((a.z || 0) - DVZ.supportHeight(state.city, p.x, p.y, a.z || 0)) > 1.4) continue;
      if (p.kind === "medkit") {
        if (a.hp >= a.maxHp) continue;
        a.hp = Math.min(a.maxHp, a.hp + 40);
        if (a.isPlayer) DVZ.pushToast(state, t("pickupMed"), "dobro");
      } else if (p.kind === "shield") {
        a.shield = Math.min(a.maxShield, a.shield + 50);
        if (a.isPlayer) DVZ.pushToast(state, t("pickupShield"), "info");
      } else if (p.kind === "power") {
        a.shield = Math.min(a.maxShield, a.shield + 35);
        a.boostT = 8;
        if (a.isPlayer) DVZ.pushToast(state, t("pickupPower"), "ko");
      }
      p.ready = false;
      p.respawn = p.kind === "power" ? 16 : 12;
      burst(state, p.x, p.y, (a.z || 0) + 0.8, p.kind === "medkit" ? "#7dffb3" : "#5ce1ff", 10);
      if (a.isPlayer && !state.muted) DVZ.AudioFX.pickup();
    }
  }

  function flagHome(flag) {
    return !flag.carrierId && !flag.dropped;
  }

  function updateFlags(state) {
    ["dobro", "zlo"].forEach(function (team) {
      const flag = state.flags[team];
      if (flag.carrierId) {
        const carrier = actorById(state, flag.carrierId);
        if (!carrier || carrier.dead) {
          dropFlag(state, carrier);
        } else {
          flag.x = carrier.x;
          flag.y = carrier.y;
          flag.z = (carrier.z || 0) + 1.35;
        }
      }
    });

    state.actors.forEach(function (a) {
      if (a.dead) return;
      const enemyTeam = a.team === "dobro" ? "zlo" : "dobro";
      const enemyFlag = state.flags[enemyTeam];
      const ownFlag = state.flags[a.team];

      if (!a.carrying && !enemyFlag.carrierId) {
        const fx = enemyFlag.dropped ? enemyFlag.x : enemyFlag.homeX;
        const fy = enemyFlag.dropped ? enemyFlag.y : enemyFlag.homeY;
        if (Math.hypot(a.x - fx, a.y - fy) < 1.7) grabFlag(state, a, enemyFlag);
      }

      if (ownFlag.dropped && Math.hypot(a.x - ownFlag.x, a.y - ownFlag.y) < 1.6) {
        returnFlag(state, ownFlag);
      }

      if (a.carrying === enemyTeam && flagHome(ownFlag)) {
        if (Math.hypot(a.x - ownFlag.homeX, a.y - ownFlag.homeY) < 1.9) {
          captureFlag(state, a, enemyFlag);
        }
      }
    });
  }

  function grabFlag(state, a, flag) {
    flag.carrierId = a.id;
    flag.dropped = false;
    a.carrying = flag.team;
    DVZ.pushToast(state, t("flagTaken", { name: a.name }), a.team);
    if (!state.muted) DVZ.AudioFX.flagStolen();
  }

  function dropFlag(state, carrier) {
    if (!carrier || !carrier.carrying) return;
    const flag = state.flags[carrier.carrying];
    if (!flag) return;
    flag.carrierId = null;
    flag.dropped = true;
    flag.x = carrier.x;
    flag.y = carrier.y;
    flag.z = carrier.z || 0;
    flag.dropT = 18;
    carrier.carrying = null;
    DVZ.pushToast(state, t("flagDropped"), "info");
  }

  function returnFlag(state, flag) {
    flag.carrierId = null;
    flag.dropped = false;
    flag.x = flag.homeX;
    flag.y = flag.homeY;
    flag.z = 0;
    DVZ.pushToast(state, t("flagReturned"), flag.team);
    if (!state.muted) DVZ.AudioFX.pickup();
  }

  function captureFlag(state, a, flag) {
    a.carrying = null;
    flag.carrierId = null;
    flag.dropped = false;
    flag.x = flag.homeX;
    flag.y = flag.homeY;
    flag.z = 0;
    DVZ.addScore(state, a.team, 1, "flag");
    DVZ.pushBanner(state, t("flagCaptured", { team: a.team === "dobro" ? t("scoreDobro") : t("scoreZlo") }), a.team);
    if (!state.muted) DVZ.AudioFX.flagCapture();
  }

  function think(state, a, dt) {
    a.aiTimer -= dt;
    const out = { mx: 0, my: 0, dash: false, fire: false, aim: a.angle };
    const enemy = nearestEnemy(state, a, 40);
    const low = a.hp < 42 || (a.hp < 70 && a.shield < 10);
    const pickup = nearestPickup(state, a, low ? 22 : 10);

    let tx = a.x;
    let ty = a.y;
    let role = "fight";

    if (state.mode === "ctf") {
      const enemyTeam = a.team === "dobro" ? "zlo" : "dobro";
      const enemyFlag = state.flags[enemyTeam];
      const ownFlag = state.flags[a.team];
      const enemyCarrier = enemyFlag.carrierId ? actorById(state, enemyFlag.carrierId) : null;
      const allyCarrier = ownFlag.carrierId ? actorById(state, ownFlag.carrierId) : null;

      if (a.carrying) {
        role = "return";
        tx = ownFlag.homeX;
        ty = ownFlag.homeY;
      } else if (enemyCarrier) {
        role = "chase";
        tx = enemyCarrier.x;
        ty = enemyCarrier.y;
      } else if (ownFlag.dropped) {
        role = "returnflag";
        tx = ownFlag.x;
        ty = ownFlag.y;
      } else if (allyCarrier && a.id % 2 === 0) {
        role = "escort";
        tx = allyCarrier.x + (a.team === "dobro" ? 1.6 : -1.6);
        ty = allyCarrier.y + ((a.id % 3) - 1) * 1.4;
      } else if (a.id % 4 === (a.team === "dobro" ? 2 : 6) % 4) {
        role = "defend";
        tx = ownFlag.homeX + (a.team === "dobro" ? 3.2 : -3.2);
        ty = ownFlag.homeY + ((a.id % 2) ? 2.4 : -2.4);
      } else {
        role = "attack";
        tx = enemyFlag.dropped ? enemyFlag.x : enemyFlag.homeX;
        ty = enemyFlag.dropped ? enemyFlag.y : enemyFlag.homeY;
      }
    } else if (enemy) {
      tx = enemy.x;
      ty = enemy.y;
    }

    if (pickup && (low || role === "fight" || role === "defend")) {
      tx = pickup.x;
      ty = pickup.y;
      role = "pickup";
    } else if (low && enemy && DVZ.dist(a, enemy) < 10) {
      const cover = nearestCover(state, a, enemy);
      if (cover) {
        tx = cover.x;
        ty = cover.y;
        role = "cover";
      }
    }

    const d = Math.hypot(tx - a.x, ty - a.y);
    if (d > 0.55) {
      out.mx = (tx - a.x) / d;
      out.my = (ty - a.y) / d;
    }

    if (enemy) {
      const ed = DVZ.dist(a, enemy);
      out.aim = Math.atan2(enemy.y - a.y, enemy.x - a.x);
      if (ed < 22 && DVZ.hasLos(state.city, a, enemy)) {
        out.fire = true;
        if (role !== "return" && ed > 7 && ed < 16) {
          out.mx = out.mx * 0.35 + Math.cos(out.aim + Math.PI / 2) * ((a.id % 2) ? 0.7 : -0.7);
          out.my = out.my * 0.35 + Math.sin(out.aim + Math.PI / 2) * ((a.id % 2) ? 0.7 : -0.7);
        }
      }
      if (ed < 9 && a.dashCd <= 0 && Math.random() < 0.03) out.dash = true;
    } else if (d > 0.4) {
      out.aim = Math.atan2(out.my, out.mx);
    }

    a.aiState = role;
    steer(state, a, out);
    return out;
  }

  function nearestPickup(state, a, range) {
    let best = null;
    let bd = range;
    state.pickups.forEach(function (p) {
      if (!p.ready) return;
      if (p.kind === "medkit" && a.hp >= a.maxHp) return;
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    });
    return best;
  }

  function nearestCover(state, a, enemy) {
    let best = null;
    let bestScore = -1e9;
    state.city.covers.forEach(function (c) {
      const d = Math.hypot(a.x - c.x, a.y - c.y);
      const away = Math.hypot(enemy.x - c.x, enemy.y - c.y);
      const score = away - d * 0.6;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    });
    return best;
  }

  function steer(state, a, out) {
    const look = 2.4;
    const nx = a.x + out.mx * look;
    const ny = a.y + out.my * look;
    if (DVZ.blocked3(state.city, nx, ny, a.radius + 0.18, a.z || 0)) {
      const left = { mx: -out.my, my: out.mx };
      const right = { mx: out.my, my: -out.mx };
      if (!DVZ.blocked3(state.city, a.x + left.mx * look, a.y + left.my * look, a.radius + 0.18, a.z || 0)) {
        out.mx = left.mx;
        out.my = left.my;
      } else if (!DVZ.blocked3(state.city, a.x + right.mx * look, a.y + right.my * look, a.radius + 0.18, a.z || 0)) {
        out.mx = right.mx;
        out.my = right.my;
      } else {
        out.mx *= -0.4;
        out.my *= -0.4;
      }
    }
  }

  function burst(state, x, y, z, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 4 + Math.random() * 8;
      state.particles.push({
        x: x,
        y: y,
        z: z || 0.6,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        vz: 1 + Math.random() * 3,
        life: 0.28 + Math.random() * 0.28,
        color: color,
      });
    }
    if (state.particles.length > 120) state.particles.splice(0, state.particles.length - 120);
  }

  function updateFx(state, dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += (p.vz || 0) * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
      p.vz = (p.vz || 0) - 8 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.pops.length - 1; i >= 0; i--) {
      state.pops[i].t -= dt;
      if (state.pops[i].t <= 0) state.pops.splice(i, 1);
    }
  }

  function attractStep(state, dt) {
    state.attract.t += dt;
    const t0 = state.attract.t;
    state.camera.x = 45 + Math.cos(t0 * 0.12) * 10;
    state.camera.y = 28 + Math.sin(t0 * 0.12) * 6;
    state.camera.yaw = t0 * 0.12;
    state.camera.pitch = 0.42;
    state.camera.dist = 28;
    state.time += dt;
  }

  DVZ.Sim = {
    startRound: startRound,
    step: step,
    attractStep: attractStep,
    getPlayer: getPlayer,
    tryFire: tryFire,
    hurt: hurt,
    grabFlag: grabFlag,
    acquireLockTarget: acquireLockTarget,
    predictAim: predictAim,
  };
})(window);
