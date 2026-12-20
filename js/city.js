/* Procedural night metropolis: districts, roads, collision, landmarks. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rectsOverlap(a, b, pad) {
    const p = pad || 0;
    return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
  }

  function pointInRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function generateCity(seed) {
    const rng = mulberry32(seed || 0x51f15e);
    const city = {
      seed: seed || 0x51f15e,
      roads: [],
      buildings: [],
      waters: [],
      bridges: [],
      parks: [],
      plazas: [],
      props: [],
      lights: [],
      searchlights: [],
      landmarks: [],
      waypoints: [],
      hash: null,
    };

    const vRoads = [70, 400, 730, 1060, 1390, 1720, 2050, 2380, 2710, 3040, 3370];
    const hRoads = [70, 370, 670, 970, 1270, 1570, 1870, 2170, 2470];
    const roadW = 78;

    city.waters.push({ x: 0, y: 1588, w: WORLD.w, h: 212, kind: "river" });
    city.waters.push({ x: 0, y: 2490, w: 2520, h: 210, kind: "harbor" });
    city.waters.push({ x: 2480, y: 2520, w: 420, h: 180, kind: "basin" });

    vRoads.forEach(function (x) {
      city.roads.push({ x: x, y: 0, w: roadW, h: 1588, axis: "v" });
      city.roads.push({ x: x, y: 1800, w: roadW, h: 690, axis: "v" });
    });
    hRoads.forEach(function (y) {
      if (y > 1540 && y < 1840) return;
      city.roads.push({ x: 0, y: y, w: WORLD.w, h: roadW, axis: "h" });
    });
    city.roads.push({ x: 0, y: 1800, w: WORLD.w, h: 70, axis: "h" });
    city.roads.push({ x: 0, y: 2420, w: 2520, h: 70, axis: "h" });

    const bridgeXs = [400, 1390, 2380, 3040];
    bridgeXs.forEach(function (x) {
      city.bridges.push({ x: x - 8, y: 1578, w: roadW + 16, h: 232, name: "Most" });
    });
    city.bridges.push({ x: 1060, y: 2478, w: 96, h: 222, name: "Mólový most" });

    city.parks.push({ x: 2460, y: 90, w: 1060, h: 700, kind: "park" });
    city.plazas.push({ x: 2500, y: 900, w: 980, h: 620, kind: "namestie" });

    addLandmark(city, {
      id: "elektraren",
      name: "Elektráreň",
      district: "priemysel",
      x: 150,
      y: 160,
      w: 300,
      h: 220,
      kind: "plant",
    });
    addLandmark(city, {
      id: "stanica",
      name: "Policajná stanica",
      district: "policia",
      x: 160,
      y: 1040,
      w: 280,
      h: 200,
      kind: "police",
    });
    addLandmark(city, {
      id: "nemocnica",
      name: "Nemocnica",
      district: "nemocnica",
      x: 2680,
      y: 1960,
      w: 320,
      h: 230,
      kind: "hospital",
    });
    addLandmark(city, {
      id: "radnica",
      name: "Radnica",
      district: "namestie",
      x: 2920,
      y: 980,
      w: 240,
      h: 180,
      kind: "hall",
    });
    addLandmark(city, {
      id: "vez",
      name: "Nočná veža",
      district: "centrum",
      x: 1680,
      y: 430,
      w: 160,
      h: 200,
      kind: "tower",
    });

    fillBlocks(city, rng, vRoads, hRoads, roadW);
    scatterPark(city, rng);
    scatterPlaza(city, rng);
    scatterHarbor(city, rng);
    scatterIndustrial(city, rng);
    placeStreetlights(city, vRoads, hRoads, roadW);
    placeSearchlights(city);
    buildWaypoints(city, vRoads, hRoads, roadW);
    city.hash = buildHash(city);
    return city;
  }

  function addLandmark(city, lm) {
    city.landmarks.push(lm);
    city.buildings.push({
      x: lm.x,
      y: lm.y,
      w: lm.w,
      h: lm.h,
      kind: lm.kind,
      district: lm.district,
      landmark: true,
      name: lm.name,
      roof: roofFor(lm.kind, lm.district),
      windows: makeWindows(lm, lm.kind === "tower" ? 0.85 : 0.55),
      neon: lm.kind === "tower" || lm.kind === "hall",
      height: heightFor(lm.kind, lm.district, 1),
    });
  }

  function heightFor(kind, district, t) {
    if (kind === "tower") return 240;
    if (kind === "plant") return 62;
    if (kind === "police" || kind === "hospital" || kind === "hall") return 54;
    if (kind === "warehouse") return 26 + t * 14;
    if (kind === "factory") return 34 + t * 22;
    if (district === "centrum") return 78 + t * 120;
    if (district === "pristav") return 24 + t * 16;
    if (district === "priemysel") return 30 + t * 24;
    return 32 + t * 38;
  }

  function roofFor(kind, district) {
    if (kind === "plant") return "#3a2c18";
    if (kind === "police") return "#1c3148";
    if (kind === "hospital") return "#2a3a48";
    if (kind === "hall") return "#32283a";
    if (kind === "tower") return "#1c2a44";
    if (kind === "warehouse") return "#243038";
    if (kind === "factory") return "#322818";
    if (district === "centrum") return "#1a2740";
    if (district === "pristav") return "#1c2830";
    if (district === "priemysel") return "#2c2618";
    if (district === "policia") return "#1a2a3c";
    if (district === "nemocnica") return "#243240";
    return "#1a2230";
  }

  function makeWindows(b, litChance) {
    const wins = [];
    const cols = Math.max(2, Math.floor((b.w - 16) / 18));
    const rows = Math.max(2, Math.floor((b.h - 16) / 18));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = Math.random() < litChance;
        wins.push({
          x: 8 + c * 18,
          y: 8 + r * 18,
          lit: lit,
          warm: Math.random() < 0.55,
          neon: Math.random() < 0.12,
        });
      }
    }
    return wins;
  }

  function overlapsAny(city, rect, pad) {
    for (let i = 0; i < city.buildings.length; i++) {
      if (rectsOverlap(rect, city.buildings[i], pad || 10)) return true;
    }
    for (let i = 0; i < city.waters.length; i++) {
      if (rectsOverlap(rect, city.waters[i], 4)) return true;
    }
    for (let i = 0; i < city.landmarks.length; i++) {
      if (rectsOverlap(rect, city.landmarks[i], 16)) return true;
    }
    return false;
  }

  function fillBlocks(city, rng, vRoads, hRoads, roadW) {
    const xs = [0].concat(vRoads.map(function (x) { return x + roadW; }));
    const xe = vRoads.concat([WORLD.w]);
    const ys = [0].concat(hRoads.map(function (y) { return y + roadW; }));
    const ye = hRoads.concat([WORLD.h]);

    for (let ix = 0; ix < xs.length; ix++) {
      for (let iy = 0; iy < ys.length; iy++) {
        const x0 = xs[ix] + 10;
        const y0 = ys[iy] + 10;
        const x1 = xe[ix] - 10;
        const y1 = ye[iy] - 10;
        if (x1 - x0 < 70 || y1 - y0 < 70) continue;
        const cx = (x0 + x1) * 0.5;
        const cy = (y0 + y1) * 0.5;
        if (cy > 1560 && cy < 1830) continue;
        if (cy > 2470 && cx < 2520) continue;
        const d = DVZ.districtAt(cx, cy);
        if (d.id === "park" || d.id === "namestie") {
          if (rng() < 0.55) continue;
        }
        placeBlockBuildings(city, rng, x0, y0, x1, y1, d.id);
      }
    }
  }

  function placeBlockBuildings(city, rng, x0, y0, x1, y1, district) {
    const alley = district === "centrum" && rng() < 0.7;
    const gap = alley ? 34 : 14;
    let x = x0;
    while (x < x1 - 50) {
      const maxW = Math.min(district === "priemysel" || district === "pristav" ? 210 : 150, x1 - x);
      const w = 58 + rng() * (maxW - 58);
      let y = y0;
      while (y < y1 - 50) {
        const maxH = Math.min(district === "centrum" ? 170 : 140, y1 - y);
        const h = 54 + rng() * (maxH - 54);
        const rect = { x: x, y: y, w: w, h: h };
        if (!overlapsAny(city, rect, 8) && rng() > 0.08) {
          const kind =
            district === "priemysel" ? "factory" :
            district === "pristav" ? "warehouse" :
            district === "centrum" ? "towerlet" : "block";
          city.buildings.push({
            x: x,
            y: y,
            w: w,
            h: h,
            kind: kind,
            district: district,
            roof: roofFor(kind, district),
            windows: makeWindows(rect, district === "centrum" ? 0.62 : 0.38),
            neon: district === "centrum" && rng() < 0.35,
            alley: alley,
            height: heightFor(kind, district, rng()),
          });
        }
        y += h + gap + rng() * 10;
      }
      x += w + gap + rng() * 12;
    }
  }

  function scatterPark(city, rng) {
    const p = city.parks[0];
    for (let i = 0; i < 70; i++) {
      const x = p.x + 20 + rng() * (p.w - 40);
      const y = p.y + 20 + rng() * (p.h - 40);
      city.props.push({ type: "tree", x: x, y: y, r: 10 + rng() * 10 });
    }
    city.props.push({ type: "fountain", x: p.x + p.w * 0.5, y: p.y + p.h * 0.48, r: 28 });
    city.props.push({ type: "path", x: p.x + 40, y: p.y + p.h * 0.48 - 10, w: p.w - 80, h: 20 });
    city.props.push({ type: "path", x: p.x + p.w * 0.5 - 10, y: p.y + 40, w: 20, h: p.h - 80 });
  }

  function scatterPlaza(city, rng) {
    const p = city.plazas[0];
    city.props.push({ type: "statue", x: p.x + p.w * 0.42, y: p.y + p.h * 0.5, r: 18 });
    for (let i = 0; i < 10; i++) {
      city.props.push({
        type: "bench",
        x: p.x + 80 + rng() * (p.w - 160),
        y: p.y + 70 + rng() * (p.h - 140),
        w: 28,
        h: 10,
      });
    }
    for (let i = 0; i < 8; i++) {
      city.lights.push({
        x: p.x + 60 + (i % 4) * 220,
        y: p.y + 80 + Math.floor(i / 4) * 420,
        warm: true,
        neon: i % 2 === 0,
      });
    }
  }

  function scatterHarbor(city, rng) {
    for (let i = 0; i < 28; i++) {
      const x = 80 + rng() * 2200;
      const y = 1880 + rng() * 520;
      if (overlapsAny(city, { x: x, y: y, w: 46, h: 22 }, 6)) continue;
      city.props.push({
        type: "container",
        x: x,
        y: y,
        w: 46,
        h: 22,
        color: ["#7a2a2a", "#2a4a6a", "#6a5a22", "#2f5a3a", "#4a2a5a"][Math.floor(rng() * 5)],
      });
    }
    for (let i = 0; i < 5; i++) {
      city.props.push({ type: "crane", x: 180 + i * 420, y: 2460, h: 90 });
    }
    city.props.push({ type: "pier", x: 200, y: 2488, w: 70, h: 160 });
    city.props.push({ type: "pier", x: 900, y: 2488, w: 70, h: 160 });
    city.props.push({ type: "pier", x: 1600, y: 2488, w: 70, h: 160 });
  }

  function scatterIndustrial(city, rng) {
    city.props.push({ type: "stack", x: 200, y: 200, r: 22 });
    city.props.push({ type: "stack", x: 280, y: 210, r: 18 });
    city.props.push({ type: "stack", x: 360, y: 205, r: 20 });
    for (let i = 0; i < 8; i++) {
      city.props.push({
        type: "pylon",
        x: 520 + i * 70,
        y: 180 + (i % 2) * 40,
      });
    }
    for (let i = 0; i < 6; i++) {
      city.props.push({
        type: "tank",
        x: 140 + rng() * 800,
        y: 420 + rng() * 400,
        r: 22 + rng() * 10,
      });
    }
  }

  function placeStreetlights(city, vRoads, hRoads, roadW) {
    vRoads.forEach(function (x) {
      for (let y = 36; y < WORLD.h; y += 78) {
        if (y > 1590 && y < 1800) continue;
        city.lights.push({ x: x + roadW + 12, y: y, warm: true, neon: false });
        city.lights.push({ x: x - 12, y: y + 36, warm: true, neon: y % 312 < 78 });
      }
    });
    hRoads.forEach(function (y) {
      if (y > 1540 && y < 1840) return;
      for (let x = 40; x < WORLD.w; x += 86) {
        city.lights.push({ x: x, y: y - 12, warm: true, neon: false });
        city.lights.push({ x: x + 40, y: y + roadW + 12, warm: true, neon: false });
      }
    });
    city.bridges.forEach(function (b) {
      city.lights.push({ x: b.x + 12, y: b.y + 30, warm: false, neon: true });
      city.lights.push({ x: b.x + b.w - 12, y: b.y + b.h - 30, warm: false, neon: true });
    });
  }

  function placeSearchlights(city) {
    city.searchlights.push({ x: 300, y: 1140, angle: 0.4, speed: 0.35, reach: 420, color: "rgba(120,190,255,0.09)" });
    city.searchlights.push({ x: 1760, y: 520, angle: 2.1, speed: -0.22, reach: 380, color: "rgba(255,220,140,0.07)" });
    city.searchlights.push({ x: 260, y: 250, angle: 1.2, speed: 0.18, reach: 360, color: "rgba(255,170,70,0.08)" });
    city.searchlights.push({ x: 420, y: 2460, angle: -0.6, speed: 0.28, reach: 340, color: "rgba(180,220,255,0.08)" });
    city.searchlights.push({ x: 2840, y: 2060, angle: 0.9, speed: -0.2, reach: 300, color: "rgba(160,255,210,0.07)" });
  }

  function buildWaypoints(city, vRoads, hRoads, roadW) {
    vRoads.forEach(function (x) {
      hRoads.forEach(function (y) {
        if (y > 1540 && y < 1840) return;
        city.waypoints.push({ x: x + roadW * 0.5, y: y + roadW * 0.5 });
      });
      city.waypoints.push({ x: x + roadW * 0.5, y: 1700 });
      city.waypoints.push({ x: x + roadW * 0.5, y: 1900 });
    });
  }

  function buildHash(city) {
    const cell = 80;
    const cols = Math.ceil(WORLD.w / cell);
    const rows = Math.ceil(WORLD.h / cell);
    const buckets = new Array(cols * rows);
    for (let i = 0; i < buckets.length; i++) buckets[i] = [];
    city.buildings.forEach(function (b, idx) {
      const x0 = Math.max(0, Math.floor(b.x / cell));
      const y0 = Math.max(0, Math.floor(b.y / cell));
      const x1 = Math.min(cols - 1, Math.floor((b.x + b.w) / cell));
      const y1 = Math.min(rows - 1, Math.floor((b.y + b.h) / cell));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) buckets[y * cols + x].push(idx);
      }
    });
    return { cell: cell, cols: cols, rows: rows, buckets: buckets };
  }

  function nearbyBuildings(city, x, y, r) {
    const h = city.hash;
    const x0 = Math.max(0, Math.floor((x - r) / h.cell));
    const y0 = Math.max(0, Math.floor((y - r) / h.cell));
    const x1 = Math.min(h.cols - 1, Math.floor((x + r) / h.cell));
    const y1 = Math.min(h.rows - 1, Math.floor((y + r) / h.cell));
    const seen = {};
    const out = [];
    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
        const bucket = h.buckets[yy * h.cols + xx];
        for (let i = 0; i < bucket.length; i++) {
          const id = bucket[i];
          if (!seen[id]) {
            seen[id] = true;
            out.push(city.buildings[id]);
          }
        }
      }
    }
    return out;
  }

  function onBridge(city, x, y) {
    for (let i = 0; i < city.bridges.length; i++) {
      if (pointInRect(x, y, city.bridges[i])) return true;
    }
    for (let i = 0; i < city.props.length; i++) {
      const p = city.props[i];
      if (p.type === "pier" && pointInRect(x, y, p)) return true;
    }
    return false;
  }

  function inWater(city, x, y) {
    if (onBridge(city, x, y)) return false;
    for (let i = 0; i < city.waters.length; i++) {
      if (pointInRect(x, y, city.waters[i])) return true;
    }
    return false;
  }

  function circleHitsRect(x, y, r, b) {
    const nx = DVZ.clamp(x, b.x, b.x + b.w);
    const ny = DVZ.clamp(y, b.y, b.y + b.h);
    const dx = x - nx;
    const dy = y - ny;
    return dx * dx + dy * dy < r * r;
  }

  function blocked(city, x, y, r) {
    if (x < r + 8 || y < r + 8 || x > WORLD.w - r - 8 || y > WORLD.h - r - 8) return true;
    if (inWater(city, x, y)) return true;
    const near = nearbyBuildings(city, x, y, r + 4);
    for (let i = 0; i < near.length; i++) {
      if (circleHitsRect(x, y, r, near[i])) return true;
    }
    for (let i = 0; i < city.props.length; i++) {
      const p = city.props[i];
      if (p.type === "container" && circleHitsRect(x, y, r, p)) return true;
      if (p.type === "tank" && Math.hypot(x - p.x, y - p.y) < r + p.r) return true;
      if (p.type === "fountain" && Math.hypot(x - p.x, y - p.y) < r + p.r - 4) return true;
      if (p.type === "statue" && Math.hypot(x - p.x, y - p.y) < r + p.r - 2) return true;
    }
    return false;
  }

  function supportHeight(city, x, y) {
    let h = 0;
    const near = nearbyBuildings(city, x, y, 8);
    for (let i = 0; i < near.length; i++) {
      const b = near[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        h = Math.max(h, b.height || 0);
      }
    }
    if (onBridge(city, x, y)) h = Math.max(h, 6);
    return h;
  }

  function blocked3(city, x, y, r, feet) {
    if (x < r + 8 || y < r + 8 || x > WORLD.w - r - 8 || y > WORLD.h - r - 8) return true;
    if (inWater(city, x, y) && feet < 8) return true;
    const near = nearbyBuildings(city, x, y, r + 4);
    for (let i = 0; i < near.length; i++) {
      const b = near[i];
      if (feet + 4 < (b.height || 0) && circleHitsRect(x, y, r, b)) return true;
    }
    for (let i = 0; i < city.props.length; i++) {
      const p = city.props[i];
      if (p.type === "container" && feet < 16 && circleHitsRect(x, y, r, p)) return true;
      if (p.type === "tank" && feet < 22 && Math.hypot(x - p.x, y - p.y) < r + p.r) return true;
      if (p.type === "fountain" && feet < 10 && Math.hypot(x - p.x, y - p.y) < r + p.r - 4) return true;
      if (p.type === "statue" && feet < 16 && Math.hypot(x - p.x, y - p.y) < r + p.r - 2) return true;
    }
    return false;
  }

  function resolveMove3(city, actor, nx, ny) {
    const r = actor.radius;
    const feet = actor.z || 0;
    if (!blocked3(city, nx, ny, r, feet)) {
      actor.x = nx;
      actor.y = ny;
      return;
    }
    if (!blocked3(city, nx, actor.y, r, feet)) {
      actor.x = nx;
      return;
    }
    if (!blocked3(city, actor.x, ny, r, feet)) {
      actor.y = ny;
    }
  }

  function resolveMove(city, actor, nx, ny) {
    const r = actor.radius;
    if (!blocked(city, nx, ny, r)) {
      actor.x = nx;
      actor.y = ny;
      return;
    }
    if (!blocked(city, nx, actor.y, r)) {
      actor.x = nx;
      return;
    }
    if (!blocked(city, actor.x, ny, r)) {
      actor.y = ny;
    }
  }

  function findOpenSpot(city, x, y, rng) {
    for (let i = 0; i < 40; i++) {
      const a = (rng ? rng() : Math.random()) * Math.PI * 2;
      const d = 20 + i * 8;
      const nx = DVZ.clamp(x + Math.cos(a) * d, 40, WORLD.w - 40);
      const ny = DVZ.clamp(y + Math.sin(a) * d, 40, WORLD.h - 40);
      if (!blocked(city, nx, ny, 16)) return { x: nx, y: ny };
    }
    return { x: x, y: y };
  }

  function randomRoadPoint(city, rng, districtId) {
    const pts = city.waypoints.filter(function (p) {
      if (!districtId) return true;
      return DVZ.districtAt(p.x, p.y).id === districtId;
    });
    const pool = pts.length ? pts : city.waypoints;
    return pool[Math.floor((rng ? rng() : Math.random()) * pool.length)];
  }

  DVZ.generateCity = generateCity;
  DVZ.blocked = blocked;
  DVZ.blocked3 = blocked3;
  DVZ.supportHeight = supportHeight;
  DVZ.resolveMove = resolveMove;
  DVZ.resolveMove3 = resolveMove3;
  DVZ.findOpenSpot = findOpenSpot;
  DVZ.randomRoadPoint = randomRoadPoint;
  DVZ.inWater = inWater;
  DVZ.onBridge = onBridge;
  DVZ.mulberry32 = mulberry32;
})(window);
