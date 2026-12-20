/* Crisp Canvas 2D renderer for the full-map portrait labyrinth. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const COLS = DVZ.COLS;
  const ROWS = DVZ.ROWS;

  let view = { cssW: 0, cssH: 0, tile: 16, ox: 0, oy: 0, dpr: 1 };

  function resize(canvas) {
    const arena = document.getElementById("arena");
    const rect = arena.getBoundingClientRect();
    const pad = 8;
    const availW = Math.max(80, rect.width - pad * 2);
    const availH = Math.max(80, rect.height - pad * 2);
    const tile = Math.max(8, Math.floor(Math.min(availW / COLS, availH / ROWS)));
    const cssW = tile * COLS;
    const cssH = tile * ROWS;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    const bw = Math.round(cssW * dpr);
    const bh = Math.round(cssH * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    view = { cssW: cssW, cssH: cssH, tile: tile, ox: 0, oy: 0, dpr: dpr };
    return view;
  }

  function worldToCanvas(x, y) {
    return { x: x * view.tile, y: y * view.tile };
  }

  function drawSolid(ctx, x, y, t) {
    const px = x * t;
    const py = y * t;
    ctx.fillStyle = "#151c28";
    ctx.fillRect(px, py, t, t);
    ctx.fillStyle = "#2a3548";
    ctx.fillRect(px + 1, py + 1, t - 2, 3);
    ctx.fillStyle = "#0b1018";
    ctx.fillRect(px + 1, py + t - 4, t - 2, 3);
    ctx.strokeStyle = "#d7e7ff";
    ctx.lineWidth = Math.max(1.5, t * 0.08);
    ctx.strokeRect(px + 1.2, py + 1.2, t - 2.4, t - 2.4);
    ctx.strokeStyle = "rgba(92, 225, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 3.2, py + 3.2, t - 6.4, t - 6.4);
  }

  function drawGrate(ctx, x, y, t, time) {
    const px = x * t;
    const py = y * t;
    const pulse = 0.55 + Math.sin(time * 4 + x + y) * 0.12;
    ctx.fillStyle = "rgba(92, 225, 255, " + (0.12 + pulse * 0.08) + ")";
    ctx.fillRect(px + 1, py + 1, t - 2, t - 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 1, py + 1, t - 2, t - 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(244, 210, 122, 0.9)";
    ctx.lineWidth = Math.max(1.2, t * 0.07);
    for (let i = -t; i < t * 2; i += Math.max(4, t * 0.28)) {
      ctx.beginPath();
      ctx.moveTo(px + i, py);
      ctx.lineTo(px + i + t, py + t);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(92, 225, 255, 0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + t * 0.5, py + 2);
    ctx.lineTo(px + t * 0.5, py + t - 2);
    ctx.moveTo(px + 2, py + t * 0.5);
    ctx.lineTo(px + t - 2, py + t * 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(92, 225, 255, 0.95)";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 1.5, py + 1.5, t - 3, t - 3);
  }

  function drawFloor(ctx, maze, t) {
    ctx.fillStyle = "#070b14";
    ctx.fillRect(0, 0, COLS * t, ROWS * t);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const tile = maze.grid[y][x];
        if (tile !== 0) continue;
        ctx.fillStyle = ((x + y) % 2 === 0) ? "#0b1220" : "#0d1524";
        ctx.fillRect(x * t, y * t, t, t);
        ctx.strokeStyle = "rgba(92, 225, 255, 0.05)";
        ctx.strokeRect(x * t + 0.5, y * t + 0.5, t - 1, t - 1);
      }
    }
  }

  function drawPortal(ctx, p, t, time) {
    const c = worldToCanvas(p.x, p.y);
    const r = Math.max(4, t * 0.38);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(time * (p.label === "B" ? -2.4 : 2.2));
    for (let i = 0; i < 3; i++) {
      const ring = Math.max(1.2, r - i * Math.max(1.4, t * 0.08));
      ctx.beginPath();
      ctx.strokeStyle = p.hue;
      ctx.globalAlpha = 0.35 + i * 0.18;
      ctx.lineWidth = 2;
      ctx.arc(0, 0, ring, i * 0.8, i * 0.8 + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.fillStyle = "rgba(4, 10, 18, 0.82)";
    ctx.arc(c.x, c.y, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.hue;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = p.hue;
    ctx.font = "700 " + Math.max(10, Math.floor(t * 0.42)) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.label, c.x, c.y + 0.5);
  }

  function drawPickup(ctx, p, t, time) {
    if (!p.ready) return;
    const c = worldToCanvas(p.x, p.y);
    const bob = Math.sin(time * 5 + p.id) * t * 0.04;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    if (p.kind === "medkit") {
      ctx.fillStyle = "#7dffb3";
      ctx.fillRect(-t * 0.16, -t * 0.05, t * 0.32, t * 0.1);
      ctx.fillRect(-t * 0.05, -t * 0.16, t * 0.1, t * 0.32);
    } else if (p.kind === "shield") {
      ctx.strokeStyle = "#5ce1ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, t * 0.18, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#f4d27a";
      ctx.beginPath();
      ctx.moveTo(0, -t * 0.18);
      ctx.lineTo(t * 0.14, t * 0.12);
      ctx.lineTo(-t * 0.14, t * 0.12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFlag(ctx, flag, t) {
    const c = worldToCanvas(flag.x, flag.y);
    const color = flag.team === "dobro" ? "#5ce1ff" : "#ff4d6d";
    ctx.strokeStyle = "#f4efe2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x - t * 0.08, c.y + t * 0.22);
    ctx.lineTo(c.x - t * 0.08, c.y - t * 0.24);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(c.x - t * 0.06, c.y - t * 0.24);
    ctx.lineTo(c.x + t * 0.22, c.y - t * 0.12);
    ctx.lineTo(c.x - t * 0.06, c.y);
    ctx.closePath();
    ctx.fill();
    if (flag.dropped) {
      ctx.strokeStyle = "#f4d27a";
      ctx.strokeRect(c.x - t * 0.28, c.y - t * 0.28, t * 0.56, t * 0.56);
    }
  }

  function drawActor(ctx, a, t) {
    if (a.dead) return;
    const c = worldToCanvas(a.x, a.y);
    const color = a.team === "dobro" ? "#5ce1ff" : "#ff4d6d";
    const r = t * 0.32;
    ctx.save();
    ctx.translate(c.x, c.y);
    if (a.hurtT > 0) {
      ctx.shadowColor = "#fff";
      ctx.shadowBlur = 12;
    } else if (a.isPlayer) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.fillStyle = a.hurtT > 0 ? "#ffffff" : color;
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = a.isPlayer ? 2.4 : 1.4;
    ctx.strokeStyle = a.isPlayer ? "#f4d27a" : "rgba(255,255,255,0.7)";
    ctx.stroke();

    const d = DVZ.DIRS[a.facing] || DVZ.DIRS.down;
    ctx.fillStyle = "#071018";
    ctx.beginPath();
    ctx.moveTo(d.dx * r * 1.28, d.dy * r * 1.28);
    ctx.lineTo(-d.dy * r * 0.46 - d.dx * r * 0.08, d.dx * r * 0.46 - d.dy * r * 0.08);
    ctx.lineTo(d.dy * r * 0.46 - d.dx * r * 0.08, -d.dx * r * 0.46 - d.dy * r * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f4efe2";
    ctx.fillRect(d.dx * r * 0.72 - 1.6, d.dy * r * 0.72 - 1.6, 3.2, 3.2);

    if (a.carrying) {
      ctx.fillStyle = a.carrying === "dobro" ? "#5ce1ff" : "#ff4d6d";
      ctx.fillRect(-3, -r - 7, 10, 6);
    }
    ctx.restore();

    const pips = 5;
    const filled = Math.ceil((a.hp / a.maxHp) * pips);
    const pipW = Math.max(3, t * 0.1);
    const total = pips * (pipW + 1);
    for (let i = 0; i < pips; i++) {
      ctx.fillStyle = i < filled ? color : "rgba(255,255,255,0.15)";
      ctx.fillRect(c.x - total / 2 + i * (pipW + 1), c.y + r + 3, pipW, 3);
    }
    if (a.shield > 0) {
      ctx.strokeStyle = "rgba(192, 132, 252, 0.9)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (a.spawnProtT > 0) {
      ctx.strokeStyle = "rgba(244, 210, 122, 0.7)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawBolt(ctx, b, t) {
    const color = b.team === "dobro" ? "#9af0ff" : "#ff8aa0";
    if (b.trail && b.trail.length) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = Math.max(2, t * 0.08);
      ctx.beginPath();
      ctx.moveTo(b.trail[0].x * t, b.trail[0].y * t);
      for (let i = 1; i < b.trail.length; i++) ctx.lineTo(b.trail[i].x * t, b.trail[i].y * t);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(b.x * t, b.y * t, Math.max(2.4, t * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function draw(canvas, state) {
    resize(canvas);
    const ctx = canvas.getContext("2d");
    const dpr = view.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.cssW, view.cssH);
    const maze = state.maze;
    if (!maze) return;
    const t = view.tile;
    const time = state.time || 0;

    drawFloor(ctx, maze, t);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const tile = maze.grid[y][x];
        if (tile === DVZ.SOLID) drawSolid(ctx, x, y, t);
        else if (tile === DVZ.GRATE) drawGrate(ctx, x, y, t, time);
      }
    }

    maze.portals.forEach(function (p) { drawPortal(ctx, p, t, time); });
    (state.pickups || []).forEach(function (p) { drawPickup(ctx, p, t, time); });
    if (state.flags && state.flags.dobro) {
      drawFlag(ctx, state.flags.dobro, t);
      drawFlag(ctx, state.flags.zlo, t);
    }
    (state.bolts || []).forEach(function (b) { drawBolt(ctx, b, t); });
    (state.actors || []).forEach(function (a) { drawActor(ctx, a, t); });

    (state.particles || []).forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.t * 3);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * t - 1.5, p.y * t - 1.5, 3, 3);
      ctx.globalAlpha = 1;
    });
    (state.pops || []).forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.t / (p.life || 0.7));
      ctx.fillStyle = "#ffe08a";
      ctx.font = "700 " + Math.max(11, Math.floor(t * 0.38)) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x * t, p.y * t);
      ctx.globalAlpha = 1;
    });
  }

  function layout() {
    const canvas = document.getElementById("game");
    const controls = document.getElementById("controls");
    const hud = document.getElementById("hud");
    const arena = document.getElementById("arena");
    return {
      canvas: canvas.getBoundingClientRect(),
      controls: controls.getBoundingClientRect(),
      hud: hud.getBoundingClientRect(),
      arena: arena.getBoundingClientRect(),
      view: view,
    };
  }

  DVZ.Render = {
    draw: draw,
    resize: resize,
    layout: layout,
    view: function () { return view; },
  };
})(window);
