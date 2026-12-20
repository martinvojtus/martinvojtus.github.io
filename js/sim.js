/* Arena simulation: movement, plasma combat, CTF, TDM, pickups, portals, and bot AI. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const MOVE = DVZ.MOVE;
  const FIRE_CD = 0.14;
  const MELEE_CD = 0.42;
  const MELEE_RANGE = 2.35;
  const BOLT_SPEED = 60;
  const BOLT_DAMAGE = 18;
  const MELEE_DAMAGE = 32;
  const RESPAWN = 2.4;
  const HIT_R = 0.95;
  const PLAYER_HP = 125;
  const PLAYER_SHIELD = 50;
  const BOT_HP = 85;
  const SHIELD_REGEN = 16;
  const COMBAT_REGEN_DELAY = 3.5;
  const SPAWN_PROT = 1.5;
  const SPEED_BOOST = 2.5;
  const PORTAL_CD = 1.5;
  const MAX_FOCUS = 2;

  function t(key, vars) {
    return DVZ.I18n ? DVZ.I18n.t(key, vars) : key;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function applyLoadout(a) {
    if (a.isPlayer) {
      a.maxHp = PLAYER_HP;
      a.hp = PLAYER_HP;
      a.maxShield = PLAYER_SHIELD;
      a.shield = PLAYER_SHIELD;
    } else {
      a.maxHp = BOT_HP;
      a.hp = BOT_HP;
      a.maxShield = 20;
      a.shield = 0;
    }
    a.combatT = 0;
    a.spawnProtT = SPAWN_PROT;
    a.speedT = 0;
    a.portalCd = 0;
    a.seeT = 0;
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
    state.nextBoltId = 1;
    state.lockId = null;
    state.lockT = 0;
    state.reticleHot = false;
    state.warpFlash = 0;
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
      const actor = DVZ.createActor({
        id: i + 1,
        team: "dobro",
        isPlayer: team === "dobro" && i === 0,
        name: team === "dobro" && i === 0 ? t("you") : namesD[i],
        x: d.x,
        y: d.y,
        angle: d.angle,
      });
      applyLoadout(actor);
      state.actors.push(actor);
    }
    for (let i = 0; i < 4; i++) {
      const d = city.spawns.zlo[i];
      const actor = DVZ.createActor({
        id: i + 5,
        team: "zlo",
        isPlayer: team === "zlo" && i === 0,
        name: team === "zlo" && i === 0 ? t("you") : namesZ[i],
        x: d.x,
        y: d.y,
        angle: d.angle,
      });
      applyLoadout(actor);
      state.actors.push(actor);
    }
    state.playerId = team === "dobro" ? 1 : 5;
    const player = getPlayer(state);
    player.z = DVZ.supportHeight(city, player.x, player.y, 0);
    state.camera.x = player.x;
    state.camera.y = player.y;
    state.camera.yaw = Math.PI / 2 - (player.angle || 0);
    state.camera.pitch = 0.16;
    state.camera.lookHold = 0;
    state.camera.arm = 7.6;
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
    state.time += dt;
    state.roundLeft = Math.max(0, state.roundLeft - dt);
    state.hitmarker = Math.max(0, state.hitmarker - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.warpFlash = Math.max(0, (state.warpFlash || 0) - dt);
    if (state.toast) {
      state.toast.t -= dt;
      if (state.toast.t <= 0) state.toast = null;
    }
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }

    state.autoFire = !!input.autoFire;
    updateAim(state, input, dt);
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

  function lerpYaw(cur, target, rate, dt) {
    return cur + wrapAngle(target - cur) * Math.min(1, rate * dt);
  }

  function updateCamera(state, input, dt) {
    const p = getPlayer(state);
    state.camera.x += (p.x - state.camera.x) * Math.min(1, 12 * dt);
    state.camera.y += (p.y - state.camera.y) * Math.min(1, 12 * dt);
    if (input.looking) {
      state.camera.yaw += input.lookX * 0.0052;
      state.camera.pitch = DVZ.clamp(state.camera.pitch + input.lookY * 0.0034, -0.42, 0.52);
      state.camera.lookHold = 1.4;
    } else {
      state.camera.lookHold = Math.max(0, state.camera.lookHold - dt);
    }
  }

  function approach(cur, target, rate, dt) {
    const d = target - cur;
    const stepN = rate * dt;
    if (Math.abs(d) <= stepN) return target;
    return cur + Math.sign(d) * stepN;
  }

  function facingFromCamera(state) {
    return Math.PI / 2 - state.camera.yaw;
  }

  function aimBasis(yaw, pitch) {
    const cp = Math.cos(pitch);
    return {
      x: Math.cos(yaw) * cp,
      y: Math.sin(yaw) * cp,
      z: -Math.sin(pitch),
    };
  }

  function pitchTo(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = ((to.z || 0) + 1.18) - ((from.z || 0) + 1.22);
    return -Math.atan2(dz, Math.hypot(dx, dy) || 0.001);
  }

  function findReticleTarget(state, player) {
    const yaw = facingFromCamera(state);
    const pitch = state.camera.pitch || 0;
    const basis = aimBasis(yaw, pitch);
    let best = null;
    let bestScore = 0.34;
    for (let i = 0; i < state.actors.length; i++) {
      const o = state.actors[i];
      if (o.team === player.team || o.dead) continue;
      const dx = o.x - player.x;
      const dy = o.y - player.y;
      const dz = ((o.z || 0) + 1.18) - ((player.z || 0) + 1.22);
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.4 || dist > 34) continue;
      if (!DVZ.hasLos(state.city, player, o)) continue;
      const dot = (dx / dist) * basis.x + (dy / dist) * basis.y + (dz / dist) * basis.z;
      if (dot < 0.78) continue;
      const score = (1 - dot) + dist * 0.003;
      if (score < bestScore) {
        bestScore = score;
        best = o;
      }
    }
    return best;
  }

  function magnetAim3(state, a, yaw, pitch) {
    const target = findReticleTarget(state, a);
    if (!target) return { yaw: yaw, pitch: pitch, target: null };
    const wantYaw = Math.atan2(target.y - a.y, target.x - a.x);
    const wantPitch = pitchTo(a, target);
    return {
      yaw: yaw + wrapAngle(wantYaw - yaw) * 0.72,
      pitch: pitch + (wantPitch - pitch) * 0.72,
      target: target,
    };
  }

  function updateAim(state, input, dt) {
    const player = getPlayer(state);
    if (player.dead) {
      state.lockId = null;
      state.reticleHot = false;
      return;
    }
    const target = findReticleTarget(state, player);
    state.reticleHot = !!target;
    state.lockId = target ? target.id : null;
    if (target && (input.autoFire || input.usingTouch || input.usingGamepad) && state.camera.lookHold <= 0.05) {
      const wantYaw = Math.PI / 2 - Math.atan2(target.y - player.y, target.x - player.x);
      const wantPitch = pitchTo(player, target);
      state.camera.yaw = lerpYaw(state.camera.yaw, wantYaw, input.autoFire ? 3.4 : 2.2, dt);
      state.camera.pitch += (wantPitch - state.camera.pitch) * Math.min(1, 2.4 * dt);
    }
  }

  function updateActors(state, input, dt) {
    const focus = { n: 0 };
    for (let i = 0; i < state.actors.length; i++) {
      const a = state.actors[i];
      a.dashCd = Math.max(0, a.dashCd - dt);
      a.fireCd = Math.max(0, a.fireCd - dt);
      a.meleeCd = Math.max(0, a.meleeCd - dt);
      a.dashT = Math.max(0, a.dashT - dt);
      a.jumpPadCd = Math.max(0, a.jumpPadCd - dt);
      a.portalCd = Math.max(0, (a.portalCd || 0) - dt);
      a.hurtT = Math.max(0, a.hurtT - dt);
      a.boostT = Math.max(0, a.boostT - dt);
      a.speedT = Math.max(0, (a.speedT || 0) - dt);
      a.combatT = Math.max(0, (a.combatT || 0) - dt);
      a.spawnProtT = Math.max(0, (a.spawnProtT || 0) - dt);
      a.streakT = Math.max(0, a.streakT - dt);
      if (a.streakT <= 0) a.streak = 0;
      a.scoreFlash = Math.max(0, a.scoreFlash - dt);

      if (!a.dead && a.combatT <= 0 && a.shield < a.maxShield) {
        a.shield = Math.min(a.maxShield, a.shield + SHIELD_REGEN * dt);
      }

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
      let aimPitch = 0;

      if (a.isPlayer) {
        const basis = DVZ.cameraBasis(state.camera.yaw);
        mx = input.moveX * basis.rx + (-input.moveY) * basis.fx;
        my = input.moveX * basis.ry + (-input.moveY) * basis.fy;
        wantDash = input.dashPressed;
        aimYaw = facingFromCamera(state);
        aimPitch = state.camera.pitch || 0;
        wantFire = !!input.fire;
        if (input.autoFire && state.reticleHot) wantFire = true;
        a.angle = aimYaw;
      } else {
        const ai = think(state, a, dt, focus);
        mx = ai.mx;
        my = ai.my;
        wantDash = ai.dash;
        wantFire = ai.fire;
        aimYaw = ai.aim;
        aimPitch = ai.pitch || 0;
      }

      if (wantDash && a.dashCd <= 0) {
        a.dashT = 0.18;
        a.dashCd = 1.35;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.dash();
        burst(state, a.x, a.y, a.z + 0.4, a.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
      }

      const moving = Math.hypot(mx, my) > 0.08;
      if (!a.isPlayer) {
        if (wantFire) {
          a.angle = aimYaw;
        } else if (moving) {
          const targetAng = Math.atan2(my, mx);
          a.angle += wrapAngle(targetAng - a.angle) * Math.min(1, MOVE.turn * dt);
        }
      }

      let speed = MOVE.run;
      if (a.dashT > 0) speed = MOVE.dash;
      if (a.speedT > 0) speed *= 1.48;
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

      if (a.grounded) {
        const strip = DVZ.boostAt(state.city, a.x, a.y);
        if (strip) {
          const fresh = a.speedT <= 0.05;
          a.speedT = SPEED_BOOST;
          a.vx += (strip.dx || 0) * 3.4;
          a.vy += (strip.dy || 0) * 3.4;
          if (fresh && a.isPlayer) {
            if (!state.muted) DVZ.AudioFX.boost();
            DVZ.pushToast(state, t("pickupSpeed"), "info");
          }
        }
      }

      tryPortal(state, a);

      if (a.isPlayer && a.grounded && Math.hypot(a.vx, a.vy) > 1.1 && !state.muted) {
        DVZ.AudioFX.footstep(a.dashT > 0 || a.speedT > 0);
      }

      a.acting = !!wantFire;
      a.firing = !!wantFire;
      if (wantFire) tryFire(state, a, aimYaw, aimPitch);
      tryPickup(state, a);
    }
  }

  function tryPortal(state, a) {
    if (a.portalCd > 0 || a.dead) return;
    const portal = DVZ.portalAt(state.city, a.x, a.y, a.z || 0);
    if (!portal) return;
    const dest = DVZ.portalById(state.city, portal.pair);
    if (!dest) return;
    a.x = dest.exitX;
    a.y = dest.exitY;
    a.z = dest.z || DVZ.supportHeight(state.city, dest.exitX, dest.exitY, dest.z || 0);
    a.vx *= 0.35;
    a.vy *= 0.35;
    a.portalCd = PORTAL_CD;
    burst(state, portal.x, portal.y, (portal.z || 0) + 1.1, "#c084fc", 16);
    burst(state, dest.x, dest.y, (dest.z || 0) + 1.1, "#7af0ff", 16);
    if (a.isPlayer) {
      state.warpFlash = 0.28;
      state.camera.x = a.x;
      state.camera.y = a.y;
      DVZ.pushToast(state, t("wormhole"), "info");
      if (!state.muted) DVZ.AudioFX.warp();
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
    applyLoadout(a);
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

  function tryFire(state, a, yaw, pitch) {
    const meleeTarget = nearestEnemy(state, a, MELEE_RANGE);
    if (meleeTarget && Math.abs((meleeTarget.z || 0) - (a.z || 0)) < 1.6) {
      if (a.meleeCd <= 0) doMelee(state, a, meleeTarget);
      return;
    }
    if (a.fireCd > 0) return;
    a.fireCd = FIRE_CD;
    let dirYaw = yaw;
    let dirPitch = pitch || 0;
    if (a.isPlayer) {
      const mag = magnetAim3(state, a, yaw, dirPitch);
      dirYaw = mag.yaw;
      dirPitch = mag.pitch;
    }
    const dmgMul = a.boostT > 0 ? 1.45 : 1;
    const speed = BOLT_SPEED;
    const basis = aimBasis(dirYaw, dirPitch);
    const spawnZ = (a.z || 0) + 1.22;
    state.bolts.push({
      id: state.nextBoltId++,
      team: a.team,
      ownerId: a.id,
      x: a.x + basis.x * 0.7,
      y: a.y + basis.y * 0.7,
      z: spawnZ + basis.z * 0.35,
      vx: basis.x * speed,
      vy: basis.y * speed,
      vz: basis.z * speed,
      life: 1.2,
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
    if ((target.spawnProtT || 0) > 0) return;
    let left = amount;
    if (target.shield > 0) {
      const absorb = Math.min(target.shield, left);
      target.shield -= absorb;
      left -= absorb;
    }
    target.hp -= left;
    target.hurtT = 0.18;
    target.combatT = COMBAT_REGEN_DELAY;
    state.pops.push({
      x: target.x,
      y: target.y,
      z: (target.z || 0) + 2.1,
      text: String(Math.round(amount)),
      t: 0.7,
      life: 0.7,
    });
    if (attacker && attacker.isPlayer) {
      state.hitmarker = 0.18;
      state.shake = Math.max(state.shake, 0.1);
      if (!state.muted) {
        DVZ.AudioFX.hit();
        if (DVZ.AudioFX.hitTick) DVZ.AudioFX.hitTick();
      }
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
        DVZ.pushBanner(state, t("ko"), "ko");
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
      let hit = b.life <= 0 || b.z < -0.4;
      if (!hit && DVZ.blocked3(state.city, b.x, b.y, 0.12, b.z - 0.4)) {
        hit = true;
        burst(state, b.x, b.y, b.z, "#d7e7ff", 5);
      }
      if (!hit) {
        for (let k = 0; k < state.actors.length; k++) {
          const o = state.actors[k];
          if (o.dead || o.team === b.team) continue;
          const dx = o.x - b.x;
          const dy = o.y - b.y;
          const dz = ((o.z || 0) + 1.05) - b.z;
          if (Math.hypot(dx, dy, dz) < HIT_R) {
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
      } else if (p.kind === "overcharge") {
        a.shield = Math.min(a.maxShield, a.shield + 40);
        a.boostT = 9;
        if (a.isPlayer) DVZ.pushToast(state, t("pickupOvercharge"), "ko");
      }
      p.ready = false;
      p.respawn = p.kind === "power" || p.kind === "overcharge" ? 16 : 12;
      burst(state, p.x, p.y, (a.z || 0) + 0.8, p.kind === "medkit" ? "#7dffb3" : p.kind === "overcharge" ? "#f4d27a" : "#5ce1ff", 10);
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

  function portalToward(state, a, tx, ty) {
    if (!state.city.portals || a.portalCd > 0) return null;
    const direct = Math.hypot(tx - a.x, ty - a.y);
    if (direct < 16) return null;
    let best = null;
    let bestScore = direct - 6;
    state.city.portals.forEach(function (p) {
      const dest = DVZ.portalById(state.city, p.pair);
      if (!dest) return;
      const toPortal = Math.hypot(p.x - a.x, p.y - a.y);
      const fromExit = Math.hypot(tx - dest.exitX, ty - dest.exitY);
      const score = toPortal + fromExit;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    });
    return best;
  }

  function think(state, a, dt, focus) {
    a.aiTimer -= dt;
    const out = { mx: 0, my: 0, dash: false, fire: false, aim: a.angle, pitch: 0 };
    const enemy = nearestEnemy(state, a, 40);
    const low = a.hp < 36 || (a.hp < 58 && a.shield < 8);
    const pickup = nearestPickup(state, a, low ? 22 : 10);
    const player = getPlayer(state);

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

    const hop = portalToward(state, a, tx, ty);
    if (hop) {
      tx = hop.x;
      ty = hop.y;
    }

    const d = Math.hypot(tx - a.x, ty - a.y);
    if (d > 0.55) {
      out.mx = (tx - a.x) / d;
      out.my = (ty - a.y) / d;
    }

    if (enemy) {
      const ed = DVZ.dist(a, enemy);
      out.aim = Math.atan2(enemy.y - a.y, enemy.x - a.x);
      out.pitch = pitchTo(a, enemy);
      const sees = ed < 22 && DVZ.hasLos(state.city, a, enemy);
      if (sees) a.seeT = (a.seeT || 0) + dt;
      else a.seeT = 0;
      const targetingPlayer = enemy.isPlayer;
      const canFocus = !targetingPlayer || focus.n < MAX_FOCUS;
      if (sees && a.seeT > 0.42 && canFocus) {
        out.fire = true;
        out.aim += (Math.random() - 0.5) * 0.11;
        out.pitch += (Math.random() - 0.5) * 0.06;
        if (targetingPlayer) focus.n += 1;
        if (role !== "return" && ed > 7 && ed < 16) {
          out.mx = out.mx * 0.35 + Math.cos(out.aim + Math.PI / 2) * ((a.id % 2) ? 0.7 : -0.7);
          out.my = out.my * 0.35 + Math.sin(out.aim + Math.PI / 2) * ((a.id % 2) ? 0.7 : -0.7);
        }
      }
      if (ed < 9 && a.dashCd <= 0 && Math.random() < 0.025) out.dash = true;
    } else if (d > 0.4) {
      out.aim = Math.atan2(out.my, out.mx);
    }

    a.aiState = role;
    steer(state, a, out);
    void player;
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
    if (state.particles.length > 140) state.particles.splice(0, state.particles.length - 140);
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
    findReticleTarget: findReticleTarget,
    magnetAim3: magnetAim3,
    facingFromCamera: facingFromCamera,
  };
})(window);
