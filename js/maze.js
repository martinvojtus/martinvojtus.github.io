/* 15×21 portrait labyrinth: solid walls, shoot-through grates, three wormhole pairs. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const COLS = DVZ.COLS;
  const ROWS = DVZ.ROWS;
  const SOLID = 1;
  const GRATE = 2;

  const RAW = [
    "###############",
    "#d.d..1..d....#",
    "#.##.###.##.#.#",
    "#.............#",
    "#.#.#.#C#.#.#.#",
    "#.#...m.....#.#",
    "##.#.##.##.#.##",
    "#A.#.......#.B#",
    "#..#.##=##.#..#",
    "#s...........s#",
    "#.=.#..v..#.=.#",
    "#s...........s#",
    "#..#.##=##.#..#",
    "#B.#.......#.A#",
    "##.#.##.##.#.##",
    "#.#...m.....#.#",
    "#.#.#.#C#.#.#.#",
    "#.............#",
    "#.#.##.###.##.#",
    "#z.z..2..z....#",
    "###############",
  ];

  function cellCenter(tx, ty) {
    return { x: tx + 0.5, y: ty + 0.5 };
  }

  function tileAt(maze, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return SOLID;
    return maze.grid[ty][tx];
  }

  function walkableTile(maze, tx, ty) {
    return tileAt(maze, tx, ty) === 0;
  }

  function generateMaze() {
    if (RAW.length !== ROWS) throw new Error("maze rows");
    const grid = [];
    const portals = [];
    const pickups = [];
    const flags = { dobro: null, zlo: null };
    const spawns = { dobro: [], zlo: [] };
    const pairIds = { A: [], B: [], C: [] };

    for (let y = 0; y < ROWS; y++) {
      const row = RAW[y];
      if (row.length !== COLS) throw new Error("maze cols at " + y);
      const line = [];
      for (let x = 0; x < COLS; x++) {
        const ch = row.charAt(x);
        let tile = 0;
        if (ch === "#") tile = SOLID;
        else if (ch === "=") tile = GRATE;
        line.push(tile);
        const c = cellCenter(x, y);
        if (ch === "A" || ch === "B" || ch === "C") {
          pairIds[ch].push({ x: c.x, y: c.y, tx: x, ty: y, label: ch });
        } else if (ch === "1") {
          flags.dobro = { x: c.x, y: c.y };
        } else if (ch === "2") {
          flags.zlo = { x: c.x, y: c.y };
        } else if (ch === "m") {
          pickups.push({ id: pickups.length + 1, kind: "medkit", x: c.x, y: c.y });
        } else if (ch === "s") {
          pickups.push({ id: pickups.length + 1, kind: "shield", x: c.x, y: c.y });
        } else if (ch === "v") {
          pickups.push({ id: pickups.length + 1, kind: "speed", x: c.x, y: c.y });
        } else if (ch === "d") {
          spawns.dobro.push({ x: c.x, y: c.y, facing: "down" });
        } else if (ch === "z") {
          spawns.zlo.push({ x: c.x, y: c.y, facing: "up" });
        }
      }
      grid.push(line);
    }

    ["A", "B", "C"].forEach(function (label, idx) {
      const pair = pairIds[label];
      if (pair.length !== 2) throw new Error("portal pair " + label);
      const a = pair[0];
      const b = pair[1];
      const idA = idx * 2 + 1;
      const idB = idx * 2 + 2;
      portals.push({
        id: idA, pair: idB, label: label, x: a.x, y: a.y, tx: a.tx, ty: a.ty,
        hue: label === "A" ? "#5ce1ff" : label === "B" ? "#ff4dff" : "#f4d27a",
      });
      portals.push({
        id: idB, pair: idA, label: label, x: b.x, y: b.y, tx: b.tx, ty: b.ty,
        hue: label === "A" ? "#5ce1ff" : label === "B" ? "#ff4dff" : "#f4d27a",
      });
    });

    while (spawns.dobro.length < 3) {
      spawns.dobro.push({ x: flags.dobro.x, y: flags.dobro.y + 0.9, facing: "down" });
    }
    while (spawns.zlo.length < 3) {
      spawns.zlo.push({ x: flags.zlo.x, y: flags.zlo.y - 0.9, facing: "up" });
    }

    const maze = {
      cols: COLS,
      rows: ROWS,
      grid: grid,
      portals: portals,
      pickups: pickups,
      flags: flags,
      spawns: spawns,
    };
    if (!isConnected(maze)) throw new Error("maze disconnected");
    return maze;
  }

  function isConnected(maze) {
    const start = maze.spawns.dobro[0];
    const sx = Math.floor(start.x);
    const sy = Math.floor(start.y);
    const seen = {};
    const q = [[sx, sy]];
    seen[sx + "," + sy] = true;
    let n = 0;
    while (q.length) {
      const cur = q.pop();
      n += 1;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        const nx = cur[0] + d[0];
        const ny = cur[1] + d[1];
        const key = nx + "," + ny;
        if (seen[key] || !walkableTile(maze, nx, ny)) return;
        seen[key] = true;
        q.push([nx, ny]);
      });
    }
    let open = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (walkableTile(maze, x, y)) open += 1;
      }
    }
    return n === open;
  }

  function circleHitsAabb(x, y, r, bx, by, bw, bh) {
    const nx = DVZ.clamp(x, bx, bx + bw);
    const ny = DVZ.clamp(y, by, by + bh);
    const dx = x - nx;
    const dy = y - ny;
    return dx * dx + dy * dy < r * r;
  }

  function hitsBlocking(maze, x, y, r, boltsPassGrate) {
    const minX = Math.floor(x - r);
    const maxX = Math.floor(x + r);
    const minY = Math.floor(y - r);
    const maxY = Math.floor(y + r);
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const tile = tileAt(maze, tx, ty);
        if (tile === SOLID || (!boltsPassGrate && tile === GRATE)) {
          if (circleHitsAabb(x, y, r, tx, ty, 1, 1)) return tile;
        }
      }
    }
    return 0;
  }

  function blockedMove(maze, x, y, r) {
    return hitsBlocking(maze, x, y, r, false) !== 0;
  }

  function blockedBolt(maze, x, y, r) {
    return hitsBlocking(maze, x, y, r, true) === SOLID;
  }

  function approach(cur, target, step) {
    const d = target - cur;
    if (Math.abs(d) <= step) return target;
    return cur + Math.sign(d) * step;
  }

  function resolveMove(maze, actor, nx, ny) {
    const r = actor.radius;
    if (!blockedMove(maze, nx, ny, r)) {
      actor.x = nx;
      actor.y = ny;
      return true;
    }
    if (!blockedMove(maze, nx, actor.y, r)) {
      actor.x = nx;
      return true;
    }
    if (!blockedMove(maze, actor.x, ny, r)) {
      actor.y = ny;
      return true;
    }
    return false;
  }

  function cornerAssist(maze, actor, dir, dt) {
    const d = DVZ.DIRS[dir];
    if (!d) return;
    const snap = DVZ.MOVE.snap * dt;
    if (d.dx !== 0) {
      const cy = Math.floor(actor.y) + 0.5;
      if (Math.abs(actor.y - cy) < 0.46 && !blockedMove(maze, actor.x, cy, actor.radius)) {
        actor.y = approach(actor.y, cy, snap);
      } else {
        const tryY = actor.y + Math.sign(cy - actor.y) * Math.min(snap, Math.abs(cy - actor.y) || snap);
        if (!blockedMove(maze, actor.x + d.dx * 0.08, tryY, actor.radius)) {
          actor.y = tryY;
        }
      }
    } else if (d.dy !== 0) {
      const cx = Math.floor(actor.x) + 0.5;
      if (Math.abs(actor.x - cx) < 0.46 && !blockedMove(maze, cx, actor.y, actor.radius)) {
        actor.x = approach(actor.x, cx, snap);
      } else {
        const tryX = actor.x + Math.sign(cx - actor.x) * Math.min(snap, Math.abs(cx - actor.x) || snap);
        if (!blockedMove(maze, tryX, actor.y + d.dy * 0.08, actor.radius)) {
          actor.x = tryX;
        }
      }
    }
  }

  function portalAt(maze, x, y) {
    for (let i = 0; i < maze.portals.length; i++) {
      const p = maze.portals[i];
      if (Math.hypot(x - p.x, y - p.y) <= 0.42) return p;
    }
    return null;
  }

  function portalById(maze, id) {
    for (let i = 0; i < maze.portals.length; i++) {
      if (maze.portals[i].id === id) return maze.portals[i];
    }
    return null;
  }

  function findPath(maze, from, to) {
    const sx = DVZ.clamp(Math.floor(from.x), 0, COLS - 1);
    const sy = DVZ.clamp(Math.floor(from.y), 0, ROWS - 1);
    const gx = DVZ.clamp(Math.floor(to.x), 0, COLS - 1);
    const gy = DVZ.clamp(Math.floor(to.y), 0, ROWS - 1);
    if (!walkableTile(maze, sx, sy) || !walkableTile(maze, gx, gy)) return [];
    const key = function (x, y) { return x + "," + y; };
    const q = [[sx, sy]];
    const prev = {};
    prev[key(sx, sy)] = null;
    const dirs = [[1, 0, "right"], [-1, 0, "left"], [0, 1, "down"], [0, -1, "up"]];
    while (q.length) {
      const cur = q.shift();
      if (cur[0] === gx && cur[1] === gy) break;
      for (let i = 0; i < dirs.length; i++) {
        const nx = cur[0] + dirs[i][0];
        const ny = cur[1] + dirs[i][1];
        const k = key(nx, ny);
        if (prev[k] !== undefined || !walkableTile(maze, nx, ny)) continue;
        prev[k] = { x: cur[0], y: cur[1], dir: dirs[i][2] };
        q.push([nx, ny]);
      }
    }
    if (prev[key(gx, gy)] === undefined && !(sx === gx && sy === gy)) return [];
    const path = [];
    let cx = gx;
    let cy = gy;
    while (!(cx === sx && cy === sy)) {
      const p = prev[key(cx, cy)];
      if (!p) break;
      path.push({ x: cx + 0.5, y: cy + 0.5, dir: p.dir, tx: cx, ty: cy });
      cx = p.x;
      cy = p.y;
    }
    path.reverse();
    return path;
  }

  function cardinalLos(maze, a, b) {
    const ax = a.x;
    const ay = a.y;
    const bx = b.x;
    const by = b.y;
    const sameCol = Math.abs(ax - bx) < 0.42;
    const sameRow = Math.abs(ay - by) < 0.42;
    if (!sameCol && !sameRow) return null;
    if (sameCol && sameRow) return null;
    let dir = null;
    if (sameRow) dir = bx > ax ? "right" : "left";
    else dir = by > ay ? "down" : "up";
    const d = DVZ.DIRS[dir];
    let x = ax;
    let y = ay;
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(4, Math.ceil(dist / 0.12));
    for (let i = 1; i <= steps; i++) {
      x = ax + d.dx * dist * (i / steps);
      y = ay + d.dy * dist * (i / steps);
      if (blockedBolt(maze, x, y, 0.08)) return null;
    }
    return dir;
  }

  DVZ.SOLID = SOLID;
  DVZ.GRATE = GRATE;
  DVZ.generateMaze = generateMaze;
  DVZ.tileAt = tileAt;
  DVZ.walkableTile = walkableTile;
  DVZ.blockedMove = blockedMove;
  DVZ.blockedBolt = blockedBolt;
  DVZ.resolveMove = resolveMove;
  DVZ.cornerAssist = cornerAssist;
  DVZ.portalAt = portalAt;
  DVZ.portalById = portalById;
  DVZ.findPath = findPath;
  DVZ.cardinalLos = cardinalLos;
  DVZ.cellCenter = cellCenter;
})(window);
