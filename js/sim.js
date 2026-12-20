/* 2D labyrinth simulation: 4-way movement, cardinal shots, CTF, TDM, wormholes, bots. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const MOVE = DVZ.MOVE;
  const FIRE_CD_PLAYER = 0.18;
  const FIRE_CD_BOT = 0.46;
  const BOLT_SPEED = 11.5;
  const BOLT_DAMAGE_PLAYER = 16;
  const BOLT_DAMAGE_BOT = 11;
  const RESPAWN = 2.4;
  const PORTAL_CD = 1.5;
  const DASH_CD = 1.25;
  const SHIELD_REGEN = 7;
  const COMBAT_REGEN_DELAY = 2.4;
  const HIT_R = 0.38;

  function t(key, vars) {
    return DVZ.I18n ? DVZ.I18n.t(key, vars) : key;
  }

  function startRound(state, team, mode) {
    const maze = DVZ.generateMaze();
    state.maze = maze;
    state.phase = "play";
    state.time = 0;
    state.roundLeft = DVZ.ROUND_SECONDS;
    state.mode = mode || state.selectedMode || "ctf";
    state.playerTeam = team;
    state.score = { dobro: 0, zlo: 0 };
    state.particles = [];
    state.pops = [];
    state.bolts = [];
    state.toast = null;
    state.banner = null;
    state.hitmarker = 0;
    state.shake = 0;
    state.winner = null;
    state.nextBoltId = 1;
    state.warpFlash = 0;
    state.actors = [];
    state.flags = {
      dobro: DVZ.createFlag("dobro", maze.flags.dobro.x, maze.flags.dobro.y),
      zlo: DVZ.createFlag("zlo", maze.flags.zlo.x, maze.flags.zlo.y),
    };
    state.pickups = maze.pickups.map(function (p) {
      return { id: p.id, kind: p.kind, x: p.x, y: p.y, ready: true, respawn: 0 };
    });

    const namesD = [t("you"), "Mira", "Holt"];
    const namesZ = [t("you"), "Nox", "Kite"];
    for (let i = 0; i < DVZ.TEAM_SIZE; i++) {
      const d = maze.spawns.dobro[i];
      state.actors.push(DVZ.createActor({
        id: i + 1,
        team: "dobro",
        isPlayer: team === "dobro" && i === 0,
        name: team === "dobro" && i === 0 ? t("you") : namesD[i],
        x: d.x,
        y: d.y,
        facing: d.facing,
      }));
    }
    for (let i = 0; i < DVZ.TEAM_SIZE; i++) {
      const d = maze.spawns.zlo[i];
      state.actors.push(DVZ.createActor({
        id: i + 1 + DVZ.TEAM_SIZE,
        team: "zlo",
        isPlayer: team === "zlo" && i === 0,
        name: team === "zlo" && i === 0 ? t("you") : namesZ[i],
        x: d.x,
        y: d.y,
        facing: d.facing,
      }));
    }
    state.playerId = team === "dobro" ? 1 : 1 + DVZ.TEAM_SIZE;
    state.actors.forEach(function (a) { a.spawnProtT = 1.15; });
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

  function attractStep(state, dt) {
    state.time += dt;
    if (!state.maze) state.maze = DVZ.generateMaze();
  }

  function step(state, input, dt) {
    if (state.phase !== "play") return;
    state.time += dt;
    state.roundLeft = Math.max(0, state.roundLeft - dt);
    state.hitmarker = Math.max(0, state.hitmarker - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.warpFlash = Math.max(0, state.warpFlash - dt);
    if (state.toast) {
      state.toast.t -= dt;
      if (state.toast.t <= 0) state.toast = null;
    }
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }

    updateActors(state, input, dt);
    updateBolts(state, dt);
    updatePickups(state, dt);
    if (state.mode === "ctf") updateFlags(state, dt);
    updateFx(state, dt);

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

  function burst(state, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1.2 + Math.random() * 3.4;
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        t: 0.28 + Math.random() * 0.22,
        color: color,
      });
    }
  }

  function updateFx(state, dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.t -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.t <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.pops.length - 1; i >= 0; i--) {
      const p = state.pops[i];
      p.t -= dt;
      p.y -= dt * 0.7;
      if (p.t <= 0) state.pops.splice(i, 1);
    }
  }

  function updateActors(state, input, dt) {
    for (let i = 0; i < state.actors.length; i++) {
      const a = state.actors[i];
      a.dashCd = Math.max(0, a.dashCd - dt);
      a.fireCd = Math.max(0, a.fireCd - dt);
      a.dashT = Math.max(0, a.dashT - dt);
      a.portalCd = Math.max(0, a.portalCd - dt);
      a.hurtT = Math.max(0, a.hurtT - dt);
      a.boostT = Math.max(0, a.boostT - dt);
      a.speedT = Math.max(0, a.speedT - dt);
      a.combatT = Math.max(0, a.combatT - dt);
      a.spawnProtT = Math.max(0, a.spawnProtT - dt);
      a.streakT = Math.max(0, a.streakT - dt);
      if (a.streakT <= 0) a.streak = 0;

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
        a.firing = false;
        continue;
      }

      let dir = null;
      let wantDash = false;
      let wantFire = false;

      if (a.isPlayer) {
        dir = input.dir;
        wantDash = !!input.dashPressed;
        wantFire = !!input.fire;
      } else {
        const ai = think(state, a, dt);
        dir = ai.dir;
        wantDash = ai.dash;
        wantFire = ai.fire;
        if (ai.face) a.facing = ai.face;
      }

      if (dir) a.facing = dir;

      if (wantDash && a.dashCd <= 0) {
        a.dashT = 0.16;
        a.dashCd = DASH_CD;
        if (a.isPlayer && !state.muted) DVZ.AudioFX.dash();
        burst(state, a.x, a.y, a.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
      }

      const moveDir = dir || (a.dashT > 0 ? a.facing : null);
      if (moveDir) {
        const d = DVZ.DIRS[moveDir];
        let speed = MOVE.run;
        if (a.dashT > 0) speed = MOVE.dash;
        if (a.speedT > 0) speed *= 1.38;
        if (a.carrying) speed *= 0.92;
        DVZ.cornerAssist(state.maze, a, moveDir, dt);
        DVZ.resolveMove(state.maze, a, a.x + d.dx * speed * dt, a.y + d.dy * speed * dt);
        a.vx = d.dx * speed;
        a.vy = d.dy * speed;
      } else {
        a.vx = 0;
        a.vy = 0;
      }

      tryPortal(state, a);

      if (a.isPlayer && (a.vx || a.vy) && !state.muted) {
        DVZ.AudioFX.footstep(a.dashT > 0 || a.speedT > 0);
      }

      a.firing = !!wantFire;
      if (wantFire) tryFire(state, a);
      tryPickup(state, a);
    }
  }

  function tryPortal(state, a) {
    if (a.portalCd > 0 || a.dead) return;
    const portal = DVZ.portalAt(state.maze, a.x, a.y);
    if (!portal) return;
    const dest = DVZ.portalById(state.maze, portal.pair);
    if (!dest) return;
    burst(state, portal.x, portal.y, portal.hue, 14);
    a.x = dest.x;
    a.y = dest.y;
    a.vx = 0;
    a.vy = 0;
    a.portalCd = PORTAL_CD;
    burst(state, dest.x, dest.y, dest.hue, 16);
    if (a.isPlayer) {
      state.warpFlash = 0.28;
      DVZ.pushToast(state, t("wormhole") + " " + portal.label, "info");
      if (!state.muted) DVZ.AudioFX.warp();
    }
  }

  function respawn(state, a) {
    const pool = state.maze.spawns[a.team];
    const p = pool[Math.floor(Math.random() * pool.length)];
    a.x = p.x;
    a.y = p.y;
    a.vx = 0;
    a.vy = 0;
    a.dead = false;
    a.hp = a.maxHp;
    a.shield = 0;
    a.carrying = null;
    a.facing = p.facing;
    a.spawnProtT = 1.15;
    a.portalCd = 0.4;
    DVZ.pushToast(state, t("feedRespawn", { name: a.name }), a.team);
  }

  function tryFire(state, a) {
    if (a.fireCd > 0) return;
    a.fireCd = a.isPlayer ? FIRE_CD_PLAYER : FIRE_CD_BOT;
    const d = DVZ.DIRS[a.facing] || DVZ.DIRS.down;
    const dmg = (a.isPlayer ? BOLT_DAMAGE_PLAYER : BOLT_DAMAGE_BOT) * (a.boostT > 0 ? 1.25 : 1);
    state.bolts.push({
      id: state.nextBoltId++,
      team: a.team,
      ownerId: a.id,
      x: a.x + d.dx * 0.38,
      y: a.y + d.dy * 0.38,
      vx: d.dx * BOLT_SPEED,
      vy: d.dy * BOLT_SPEED,
      life: 1.35,
      damage: dmg,
      fromPlayer: !!a.isPlayer,
      trail: [],
    });
    if ((a.isPlayer || DVZ.dist(a, getPlayer(state)) < 10) && !state.muted) DVZ.AudioFX.fire(a.team);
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
      y: target.y - 0.45,
      text: String(Math.round(amount)),
      t: 0.7,
      life: 0.7,
    });
    if (attacker && attacker.isPlayer) {
      state.hitmarker = 0.18;
      if (!state.muted) {
        DVZ.AudioFX.hit();
        if (DVZ.AudioFX.hitTick) DVZ.AudioFX.hitTick();
      }
    }
    if (target.hp <= 0) eliminate(state, target, attacker);
  }

  function eliminate(state, target, attacker) {
    target.hp = 0;
    target.dead = true;
    target.respawnT = RESPAWN;
    target.vx = 0;
    target.vy = 0;
    burst(state, target.x, target.y, target.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 16);
    state.pops.push({
      x: target.x,
      y: target.y - 0.55,
      text: t("ko"),
      t: 0.9,
      life: 0.9,
    });
    if (state.mode === "ctf") dropFlag(state, target);
    if (attacker && attacker.team !== target.team) {
      attacker.kills += 1;
      attacker.streak += 1;
      attacker.streakT = 4.2;
      if (state.mode === "tdm") DVZ.addScore(state, attacker.team, 1);
      if (attacker.isPlayer) {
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
      const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 0.08));
      let hit = b.life <= 0;
      for (let s = 0; s < steps && !hit; s++) {
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 8) b.trail.shift();
        if (DVZ.blockedBolt(state.maze, b.x, b.y, 0.08)) {
          hit = true;
          burst(state, b.x, b.y, "#d7e7ff", 6);
          if (!state.muted) DVZ.AudioFX.spark();
          break;
        }
        for (let k = 0; k < state.actors.length; k++) {
          const o = state.actors[k];
          if (o.dead || o.team === b.team) continue;
          if (Math.hypot(o.x - b.x, o.y - b.y) < HIT_R) {
            hurt(state, o, b.damage, actorById(state, b.ownerId));
            burst(state, b.x, b.y, o.team === "dobro" ? "#5ce1ff" : "#ff4d6d", 8);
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
    if (state.mode === "ctf") {
      ["dobro", "zlo"].forEach(function (team) {
        const flag = state.flags[team];
        if (flag.dropped) {
          flag.dropT -= dt;
          if (flag.dropT <= 0) returnFlag(state, flag);
        }
      });
    }
  }

  function tryPickup(state, a) {
    if (a.dead) return;
    for (let i = 0; i < state.pickups.length; i++) {
      const p = state.pickups[i];
      if (!p.ready) continue;
      if (Math.hypot(a.x - p.x, a.y - p.y) > 0.48) continue;
      if (p.kind === "medkit") {
        if (a.hp >= a.maxHp) continue;
        a.hp = Math.min(a.maxHp, a.hp + 40);
        if (a.isPlayer) DVZ.pushToast(state, t("pickupMed"), "dobro");
      } else if (p.kind === "shield") {
        a.shield = Math.min(a.maxShield, a.shield + 50);
        if (a.isPlayer) DVZ.pushToast(state, t("pickupShield"), "info");
      } else if (p.kind === "speed") {
        a.speedT = 6.5;
        if (a.isPlayer) DVZ.pushToast(state, t("pickupSpeed"), "ko");
      }
      p.ready = false;
      p.respawn = 12;
      burst(state, p.x, p.y, p.kind === "medkit" ? "#7dffb3" : p.kind === "speed" ? "#f4d27a" : "#5ce1ff", 10);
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
        if (!carrier || carrier.dead) dropFlag(state, carrier);
        else {
          flag.x = carrier.x;
          flag.y = carrier.y;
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
        if (Math.hypot(a.x - fx, a.y - fy) < 0.55) grabFlag(state, a, enemyFlag);
      }

      if (ownFlag.dropped && Math.hypot(a.x - ownFlag.x, a.y - ownFlag.y) < 0.55) {
        returnFlag(state, ownFlag);
      }

      if (a.carrying === enemyTeam && flagHome(ownFlag)) {
        if (Math.hypot(a.x - ownFlag.homeX, a.y - ownFlag.homeY) < 0.62) {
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
    flag.dropT = 16;
    carrier.carrying = null;
    DVZ.pushToast(state, t("flagDropped"), "info");
  }

  function returnFlag(state, flag) {
    flag.carrierId = null;
    flag.dropped = false;
    flag.x = flag.homeX;
    flag.y = flag.homeY;
    DVZ.pushToast(state, t("flagReturned"), flag.team);
    if (!state.muted) DVZ.AudioFX.pickup();
  }

  function captureFlag(state, a, flag) {
    a.carrying = null;
    flag.carrierId = null;
    flag.dropped = false;
    flag.x = flag.homeX;
    flag.y = flag.homeY;
    DVZ.addScore(state, a.team, 1);
    DVZ.pushBanner(state, t("flagCaptured", { team: a.team === "dobro" ? t("scoreDobro") : t("scoreZlo") }), a.team);
    if (!state.muted) DVZ.AudioFX.flagCapture();
  }

  function nearestEnemy(state, a) {
    let best = null;
    let bd = 999;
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

  function nearestPickup(state, a, needHeal) {
    let best = null;
    let bd = 999;
    for (let i = 0; i < state.pickups.length; i++) {
      const p = state.pickups[i];
      if (!p.ready) continue;
      if (needHeal && p.kind !== "medkit" && p.kind !== "shield") continue;
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  function portalShortcut(state, a, target) {
    if (a.portalCd > 0) return null;
    const direct = DVZ.findPath(state.maze, a, target).length;
    let best = null;
    let bestLen = direct > 0 ? direct - 3 : 999;
    state.maze.portals.forEach(function (p) {
      const dest = DVZ.portalById(state.maze, p.pair);
      if (!dest) return;
      const toPortal = DVZ.findPath(state.maze, a, p).length;
      const fromExit = DVZ.findPath(state.maze, dest, target).length;
      const score = toPortal + fromExit;
      if (toPortal >= 0 && fromExit >= 0 && score < bestLen) {
        bestLen = score;
        best = p;
      }
    });
    return best;
  }

  function think(state, a, dt) {
    a.aiTimer -= dt;
    const out = { dir: null, dash: false, fire: false, face: a.facing };
    const enemy = nearestEnemy(state, a);
    const low = a.hp < 38;
    let goal = enemy ? { x: enemy.x, y: enemy.y } : { x: a.x, y: a.y };

    if (state.mode === "ctf") {
      const enemyTeam = a.team === "dobro" ? "zlo" : "dobro";
      const enemyFlag = state.flags[enemyTeam];
      const ownFlag = state.flags[a.team];
      if (a.carrying) {
        goal = { x: ownFlag.homeX, y: ownFlag.homeY };
      } else if (ownFlag.dropped) {
        goal = { x: ownFlag.x, y: ownFlag.y };
      } else if (enemyFlag.carrierId) {
        const carrier = actorById(state, enemyFlag.carrierId);
        if (carrier) goal = { x: carrier.x, y: carrier.y };
      } else if (!enemyFlag.carrierId) {
        goal = enemyFlag.dropped ? { x: enemyFlag.x, y: enemyFlag.y } : { x: enemyFlag.homeX, y: enemyFlag.homeY };
      }
    }

    if (low) {
      const kit = nearestPickup(state, a, true);
      if (kit) goal = { x: kit.x, y: kit.y };
    }

    const losDir = enemy ? DVZ.cardinalLos(state.maze, a, enemy) : null;
    if (losDir) {
      a.seeT += dt;
      out.face = losDir;
      if (a.seeT > 0.38 && a.fireCd <= 0) out.fire = true;
    } else {
      a.seeT = Math.max(0, a.seeT - dt * 1.6);
    }

    if (a.aiTimer <= 0 || !a.aiPath.length) {
      a.aiTimer = 0.28;
      const hop = portalShortcut(state, a, goal);
      const dest = hop || goal;
      a.aiPath = DVZ.findPath(state.maze, a, dest);
    }

    if (a.aiPath.length) {
      const step = a.aiPath[0];
      if (Math.hypot(a.x - step.x, a.y - step.y) < 0.18) a.aiPath.shift();
      const next = a.aiPath[0];
      if (next) {
        out.dir = next.dir;
        if (!losDir) out.face = next.dir;
      }
    }

    if (enemy && DVZ.dist(a, enemy) < 2.4 && a.dashCd <= 0 && Math.random() < 0.02) out.dash = true;
    if (low && a.dashCd <= 0 && Math.random() < 0.015) out.dash = true;
    return out;
  }

  DVZ.Sim = {
    startRound: startRound,
    step: step,
    attractStep: attractStep,
    getPlayer: getPlayer,
    tryFire: tryFire,
    tryPortal: tryPortal,
    actorById: actorById,
  };
})(window);
