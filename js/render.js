/* Lightweight Three.js nocturnal arena with shared canvas textures and instanced props. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;

  let renderer = null;
  let scene = null;
  let camera = null;
  let arenaRoot = null;
  let actorRoot = null;
  let fxRoot = null;
  let boltRoot = null;
  let lockRoot = null;
  let lockMark = null;
  let builtSeed = null;
  let actorMeshes = {};
  let pickupMeshes = {};
  let flagMeshes = {};
  let boltMeshes = {};
  let lampLights = [];
  let lampIndex = [];
  let builtLayout = null;
  let radarCanvas = null;
  let radarCtx = null;
  let portalMeshes = [];
  const tex = {};
  const mats = {};

  function ensure(canvas) {
    if (renderer) return;
    const THREE = global.THREE;
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0x070b14, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b1220, 0.008);
    scene.background = new THREE.Color(0x070b14);
    camera = new THREE.PerspectiveCamera(62, 1, 0.12, 220);
    scene.add(new THREE.HemisphereLight(0xb7d4f5, 0x3a2a1c, 1.15));
    scene.add(new THREE.AmbientLight(0x6a7d9a, 0.78));
    const moon = new THREE.DirectionalLight(0xd5e6ff, 0.88);
    moon.position.set(-18, 32, 10);
    scene.add(moon);
    for (let i = 0; i < 5; i++) {
      const pl = new THREE.PointLight(0xffc078, 1.8, 18, 1.7);
      pl.position.set(0, 5, 0);
      scene.add(pl);
      lampLights.push(pl);
    }
    const heroLight = new THREE.PointLight(0xe8f2ff, 2.2, 12, 1.3);
    heroLight.name = "heroLight";
    scene.add(heroLight);
    arenaRoot = new THREE.Group();
    actorRoot = new THREE.Group();
    fxRoot = new THREE.Group();
    boltRoot = new THREE.Group();
    lockRoot = new THREE.Group();
    scene.add(arenaRoot);
    scene.add(actorRoot);
    scene.add(fxRoot);
    scene.add(boltRoot);
    scene.add(lockRoot);
    radarCanvas = document.getElementById("radar");
    radarCtx = radarCanvas ? radarCanvas.getContext("2d") : null;
    buildTextures();
  }

  function resize(canvas) {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function canvasTex(draw, w, h) {
    const THREE = global.THREE;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 1;
    return t;
  }

  function offsetMat(mat, factor, units) {
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = factor;
    mat.polygonOffsetUnits = units;
    return mat;
  }

  function buildTextures() {
    const THREE = global.THREE;
    tex.asphalt = canvasTex(function (g, w, h) {
      g.fillStyle = "#1a2230";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 220; i++) {
        g.fillStyle = "rgba(180,210,230," + (0.02 + Math.random() * 0.06) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      g.strokeStyle = "rgba(90,120,150,0.18)";
      for (let y = 0; y < h; y += 16) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      g.fillStyle = "rgba(210,230,255,0.08)";
      g.fillRect(0, 0, w, 3);
    }, 128, 128);

    tex.metal = canvasTex(function (g, w, h) {
      g.fillStyle = "#2a3344";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#232b3a";
      for (let y = 0; y < h; y += 10) g.fillRect(0, y, w, 2);
      for (let x = 8; x < w; x += 18) {
        g.fillStyle = "#3a465c";
        g.fillRect(x, 4, 3, 3);
        g.fillRect(x, h - 8, 3, 3);
      }
    }, 64, 64);

    tex.crate = canvasTex(function (g, w, h) {
      g.fillStyle = "#3a3228";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#2a241c";
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = "#c9a24a";
      g.fillRect(8, h * 0.45, w - 16, 6);
    }, 64, 64);

    tex.glass = canvasTex(function (g, w, h) {
      g.fillStyle = "#121a28";
      g.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 8; y += 16) {
        for (let x = 5; x < w - 6; x += 12) {
          g.fillStyle = Math.random() > 0.38 ? (Math.random() > 0.5 ? "#ffd089" : "#9fd4ff") : "#0c1420";
          g.fillRect(x, y, 8, 10);
        }
      }
    }, 64, 128);

    tex.neonD = canvasTex(function (g, w, h) {
      g.fillStyle = "#071018";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#5ce1ff";
      g.fillRect(0, h * 0.4, w, 8);
      g.fillStyle = "#f4d27a";
      g.fillRect(0, h * 0.62, w, 4);
    }, 64, 32);

    tex.neonZ = canvasTex(function (g, w, h) {
      g.fillStyle = "#14080e";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ff4d6d";
      g.fillRect(0, h * 0.4, w, 8);
      g.fillStyle = "#c084fc";
      g.fillRect(0, h * 0.62, w, 4);
    }, 64, 32);

    mats.asphalt = offsetMat(new THREE.MeshPhongMaterial({
      map: tex.asphalt,
      shininess: 62,
      specular: 0x6688aa,
    }), 1, 1);
    mats.metal = new THREE.MeshPhongMaterial({ map: tex.metal, shininess: 40, specular: 0x445566 });
    mats.crate = new THREE.MeshLambertMaterial({ map: tex.crate });
    mats.glass = new THREE.MeshLambertMaterial({
      map: tex.glass,
      emissive: 0x3a2c18,
      emissiveMap: tex.glass,
      emissiveIntensity: 0.7,
    });
    mats.wall = new THREE.MeshLambertMaterial({ color: 0x1c2433 });
    mats.dobro = new THREE.MeshLambertMaterial({
      map: tex.neonD,
      emissive: 0x1a6a88,
      emissiveMap: tex.neonD,
      emissiveIntensity: 0.85,
    });
    mats.zlo = new THREE.MeshLambertMaterial({
      map: tex.neonZ,
      emissive: 0x6a1830,
      emissiveMap: tex.neonZ,
      emissiveIntensity: 0.85,
    });
    mats.gold = new THREE.MeshBasicMaterial({ color: 0xf4d27a });
    mats.cyan = new THREE.MeshBasicMaterial({ color: 0x5ce1ff });
    mats.crimson = new THREE.MeshBasicMaterial({ color: 0xff4d6d });
  }

  function addBoxMesh(x, y, w, h, height, mat, y0) {
    const THREE = global.THREE;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, h), mat);
    mesh.position.set(x + w * 0.5, (y0 || 0) + height * 0.5, y + h * 0.5);
    arenaRoot.add(mesh);
    return mesh;
  }

  function addInstanced(geo, mat, items) {
    const THREE = global.THREE;
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const dummy = new THREE.Object3D();
    items.forEach(function (it, i) {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    arenaRoot.add(mesh);
    return mesh;
  }

  function buildArena(city) {
    const THREE = global.THREE;
    while (arenaRoot.children.length) arenaRoot.remove(arenaRoot.children[0]);
    pickupMeshes = {};
    flagMeshes = {};
    portalMeshes = [];
    lampIndex = city.lights.slice();

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.w, WORLD.h), mats.asphalt);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(WORLD.w * 0.5, 0, WORLD.h * 0.5);
    arenaRoot.add(floor);

    const deck = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w + 28, WORLD.h + 28),
      new THREE.MeshLambertMaterial({ color: 0x0b1018 })
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(WORLD.w * 0.5, -0.08, WORLD.h * 0.5);
    arenaRoot.add(deck);

    city.solids.forEach(function (b) {
      let mat = mats.wall;
      if (b.kind === "crate") mat = mats.crate;
      else if (b.kind === "base" && b.team === "dobro") mat = mats.dobro;
      else if (b.kind === "base" && b.team === "zlo") mat = mats.zlo;
      else if (b.kind === "barrier") mat = mats.metal;
      else if (b.kind === "platform") mat = mats.metal;
      addBoxMesh(b.x, b.y, b.w, b.h, b.top, mat, 0);
    });

    city.pillars.forEach(function (p) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.05, p.top, 8), mats.metal);
      mesh.position.set(p.x, p.top * 0.5, p.y);
      arenaRoot.add(mesh);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(p.r + 0.04, 0.05, 6, 12), mats.gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 1.1, p.y);
      arenaRoot.add(ring);
    });

    city.platforms.forEach(function (p) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.22, p.h), mats.metal);
      slab.position.set(p.x + p.w * 0.5, p.height - 0.11, p.y + p.h * 0.5);
      arenaRoot.add(slab);
      if (p.kind === "catwalk") {
        const railN = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.7, 0.08), mats.metal);
        railN.position.set(p.x + p.w * 0.5, p.height + 0.35, p.y + 0.04);
        const railS = railN.clone();
        railS.position.z = p.y + p.h - 0.04;
        arenaRoot.add(railN);
        arenaRoot.add(railS);
      }
      if (p.kind === "center") {
        const glow = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 2.1, 20),
          new THREE.MeshBasicMaterial({ color: 0xf4d27a, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(p.x + p.w * 0.5, p.height + 0.02, p.y + p.h * 0.5);
        arenaRoot.add(glow);
      }
    });

    city.ramps.forEach(function (r) {
      const rise = r.h1 - r.h0;
      const len = Math.hypot(r.w, rise);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, r.h), mats.metal);
      mesh.position.set(r.x + r.w * 0.5, (r.h0 + r.h1) * 0.5, r.y + r.h * 0.5);
      mesh.rotation.z = Math.atan2(rise, r.w);
      arenaRoot.add(mesh);
    });

    city.pads.forEach(function (p) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(p.r, p.r, 0.12, 16),
        new THREE.MeshPhongMaterial({ color: 0x1a3048, emissive: 0x2a88aa, emissiveIntensity: 0.7, shininess: 50 })
      );
      pad.position.set(p.x, 0.06, p.y);
      arenaRoot.add(pad);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.r * 0.72, 0.07, 6, 16),
        mats.cyan
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 0.14, p.y);
      arenaRoot.add(ring);
    });

    (city.boosts || []).forEach(function (b) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, 0.06, b.h),
        new THREE.MeshPhongMaterial({ color: 0x143044, emissive: 0x1ec8ff, emissiveIntensity: 0.85, shininess: 70 })
      );
      strip.position.set(b.x + b.w * 0.5, 0.04, b.y + b.h * 0.5);
      arenaRoot.add(strip);
      const chev = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.55, 3),
        mats.cyan
      );
      chev.rotation.x = Math.PI / 2;
      chev.rotation.z = Math.atan2(b.dx || 0, b.dy || 0);
      chev.position.set(b.x + b.w * 0.5, 0.12, b.y + b.h * 0.5);
      arenaRoot.add(chev);
    });

    (city.portals || []).forEach(function (p) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.09, 8, 22),
        new THREE.MeshBasicMaterial({ color: p.hue || 0x7af0ff })
      );
      const core = new THREE.Mesh(
        new THREE.CircleGeometry(1.02, 20),
        new THREE.MeshBasicMaterial({ color: p.hue || 0x7af0ff, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
      );
      const swirl = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.05, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
      );
      g.add(ring);
      g.add(core);
      g.add(swirl);
      g.position.set(p.x, (p.z || 0) + 1.25, p.y);
      g.userData.swirl = swirl;
      g.userData.core = core;
      arenaRoot.add(g);
      portalMeshes.push(g);
    });

    addBaseDressing(city, "dobro");
    addBaseDressing(city, "zlo");

    const lampItems = [];
    const headItems = [];
    city.lights.forEach(function (L) {
      lampItems.push({ x: L.x, y: 2.1, z: L.y, sy: 4.2 });
      headItems.push({ x: L.x, y: 4.3, z: L.y });
    });
    addInstanced(new THREE.CylinderGeometry(0.08, 0.1, 1, 6), mats.metal, lampItems);
    addInstanced(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
      headItems
    );

    city.skyline.forEach(function (b) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.height, b.h), mats.glass);
      mesh.position.set(b.x, b.height * 0.5 - 2, b.y);
      arenaRoot.add(mesh);
    });

    builtSeed = city.seed;
    builtLayout = city.layout || 1;
  }

  function addBaseDressing(city, team) {
    const THREE = global.THREE;
    const flag = city.flags[team];
    const color = team === "dobro" ? 0x5ce1ff : 0xff4d6d;
    const accent = team === "dobro" ? 0xf4d27a : 0xc084fc;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.3, 0.08, 18),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.28 })
    );
    pad.position.set(flag.x, 0.04, flag.y);
    arenaRoot.add(pad);
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.16, 8, 18, Math.PI),
      new THREE.MeshBasicMaterial({ color: accent })
    );
    arch.rotation.y = team === "dobro" ? Math.PI / 2 : -Math.PI / 2;
    arch.position.set(team === "dobro" ? 16.6 : 73.4, 3.5, 28);
    arenaRoot.add(arch);
  }

  function makeFlagMesh(team) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const color = team === "dobro" ? 0x5ce1ff : 0xff4d6d;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), mats.metal);
    pole.position.y = 1.2;
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.7),
      new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide })
    );
    cloth.position.set(0.58, 1.9, 0);
    const trail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.18, 3.4, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.45, depthWrite: false })
    );
    trail.position.y = 2.6;
    trail.visible = false;
    g.add(pole);
    g.add(cloth);
    g.add(trail);
    g.userData.cloth = cloth;
    g.userData.trail = trail;
    return g;
  }

  function syncFlags(state) {
    if (state.mode !== "ctf") {
      Object.keys(flagMeshes).forEach(function (k) { flagMeshes[k].visible = false; });
      return;
    }
    ["dobro", "zlo"].forEach(function (team) {
      if (!flagMeshes[team]) {
        flagMeshes[team] = makeFlagMesh(team);
        actorRoot.add(flagMeshes[team]);
      }
      const flag = state.flags[team];
      const mesh = flagMeshes[team];
      mesh.visible = true;
      mesh.position.set(flag.x, flag.z || 0, flag.y);
      mesh.userData.cloth.rotation.y = state.time * 2.2;
      mesh.userData.trail.visible = !!flag.carrierId;
    });
  }

  function syncPickups(state) {
    const THREE = global.THREE;
    state.pickups.forEach(function (p) {
      if (!pickupMeshes[p.id]) {
        const g = new THREE.Group();
        const color = p.kind === "medkit" ? 0x7dffb3 : (p.kind === "power" || p.kind === "overcharge") ? 0xf4d27a : 0x5ce1ff;
        const item = new THREE.Mesh(
          p.kind === "medkit" ? new THREE.BoxGeometry(0.55, 0.38, 0.55) : new THREE.OctahedronGeometry(0.38),
          new THREE.MeshBasicMaterial({ color: color })
        );
        item.position.y = 0.7;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.85, 0.05, 6, 16),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.7 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.06;
        g.add(item);
        g.add(ring);
        g.userData.item = item;
        const z = DVZ.supportHeight(state.city, p.x, p.y, 8);
        g.position.set(p.x, z, p.y);
        actorRoot.add(g);
        pickupMeshes[p.id] = g;
      }
      const mesh = pickupMeshes[p.id];
      mesh.userData.item.visible = !!p.ready;
      mesh.userData.item.rotation.y = state.time * 2.4;
      mesh.userData.item.position.y = 0.7 + Math.sin(state.time * 3 + p.id) * 0.08;
    });
  }

  function syncActors(state) {
    const seen = {};
    state.actors.forEach(function (a) {
      seen[a.id] = true;
      if (!actorMeshes[a.id]) {
        actorMeshes[a.id] = DVZ.Characters.create(a);
        actorRoot.add(actorMeshes[a.id]);
      }
      const m = actorMeshes[a.id];
      m.visible = !a.dead;
      m.position.set(a.x, a.z || 0, a.y);
      m.rotation.y = Math.PI / 2 - a.angle;
      DVZ.Characters.animate(m, a, state.time);
      if (m.userData.ring) m.userData.ring.visible = !!a.isPlayer;
      if (DVZ.Characters.setFlag) DVZ.Characters.setFlag(m, a.carrying);
    });
    Object.keys(actorMeshes).forEach(function (id) {
      if (!seen[id]) {
        actorRoot.remove(actorMeshes[id]);
        delete actorMeshes[id];
      }
    });
  }

  function makeBoltMesh(b) {
    const THREE = global.THREE;
    const color = b.team === "dobro" ? 0x7af0ff : 0xff6b9a;
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(b.fromPlayer ? 0.2 : 0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: color })
    );
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(b.fromPlayer ? 0.34 : 0.26, 8, 8),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.28, depthWrite: false })
    );
    const trail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.12, b.fromPlayer ? 1.55 : 1.15, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.55, depthWrite: false })
    );
    trail.rotation.x = Math.PI / 2;
    trail.position.z = b.fromPlayer ? -0.72 : -0.52;
    g.add(trail);
    g.add(glow);
    g.add(core);
    return g;
  }

  function syncBolts(state) {
    const seen = {};
    state.bolts.forEach(function (b) {
      seen[b.id] = true;
      if (!boltMeshes[b.id]) {
        boltMeshes[b.id] = makeBoltMesh(b);
        boltRoot.add(boltMeshes[b.id]);
      }
      const mesh = boltMeshes[b.id];
      mesh.position.set(b.x, b.z, b.y);
      mesh.rotation.y = Math.atan2(b.vx, b.vy);
    });
    Object.keys(boltMeshes).forEach(function (id) {
      if (!seen[id]) {
        boltRoot.remove(boltMeshes[id]);
        delete boltMeshes[id];
      }
    });
  }

  function syncLockMark(state) {
    const THREE = global.THREE;
    if (!lockMark) {
      lockMark = new THREE.Group();
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95 })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.035, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = Math.PI / 2;
      lockMark.add(diamond);
      lockMark.add(ring);
      lockMark.userData.diamond = diamond;
      lockMark.userData.ring = ring;
      lockRoot.add(lockMark);
    }
    const lock = state.phase === "play" && state.lockId
      ? state.actors.find(function (a) { return a.id === state.lockId && !a.dead; })
      : null;
    lockMark.visible = !!lock;
    if (!lock) return;
    const pulse = 1 + Math.sin(state.time * 9.5) * 0.12;
    lockMark.position.set(lock.x, (lock.z || 0) + 2.35, lock.y);
    lockMark.scale.setScalar(pulse);
    lockMark.userData.diamond.rotation.y = state.time * 3.4;
    lockMark.userData.ring.rotation.z = state.time * 2.2;
  }

  function syncFx(state) {
    const THREE = global.THREE;
    while (fxRoot.children.length) fxRoot.remove(fxRoot.children[0]);
    state.particles.forEach(function (p) {
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 5, 5),
        new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: Math.max(0.15, p.life * 2) })
      );
      spark.position.set(p.x, p.z || 0.5, p.y);
      fxRoot.add(spark);
    });
  }

  function updateLampLights(state) {
    const px = state.phase === "play" ? DVZ.Sim.getPlayer(state).x : state.camera.x;
    const pz = state.phase === "play" ? DVZ.Sim.getPlayer(state).y : state.camera.y;
    const ranked = lampIndex
      .map(function (L) { return { L: L, d: (L.x - px) * (L.x - px) + (L.y - pz) * (L.y - pz) }; })
      .sort(function (a, b) { return a.d - b.d; })
      .slice(0, lampLights.length);
    lampLights.forEach(function (pl, i) {
      const hit = ranked[i];
      if (!hit) return;
      pl.position.set(hit.L.x, 4.4, hit.L.y);
      pl.color.setHex(hit.L.neon ? 0x88ddff : 0xffc078);
      pl.intensity = 1.9;
    });
  }

  function desiredCameraPose(state, dist) {
    const cam = state.camera;
    const pitch = state.phase === "play" ? DVZ.clamp(cam.pitch || 0.16, -0.42, 0.52) : (cam.pitch || 0.42);
    const yaw = cam.yaw || 0;
    const targetY = state.phase === "play" ? ((DVZ.Sim.getPlayer(state).z || 0) + 1.42) : 6.5;
    const shoulder = state.phase === "play" ? Math.min(0.72, 0.28 + dist * 0.08) : 0;
    const cp = Math.cos(pitch);
    const lift = state.phase === "play" && dist < 2.4 ? (2.4 - dist) * 0.62 : 0;
    return {
      x: cam.x - Math.sin(yaw) * cp * dist + Math.cos(yaw) * shoulder,
      y: cam.y - Math.cos(yaw) * cp * dist - Math.sin(yaw) * shoulder,
      z: targetY + Math.sin(pitch) * dist + lift,
      yaw: yaw,
      pitch: pitch,
      targetY: targetY,
      shoulder: shoulder,
    };
  }

  function placeCamera(state) {
    const cam = state.camera;
    const want = state.phase === "menu" ? (cam.dist || 28) : 7.6;
    const poseWant = desiredCameraPose(state, want);
    let dist = want;
    if (state.city && state.phase === "play" && DVZ.resolveCameraArm) {
      const from = {
        x: cam.x,
        y: cam.y,
        z: poseWant.targetY,
      };
      const hit = DVZ.resolveCameraArm(state.city, from, { x: poseWant.x, y: poseWant.y, z: poseWant.z }, 0.36);
      dist = Math.max(0.55, want * (hit.t == null ? 1 : hit.t));
    }
    const prev = cam.arm == null ? dist : cam.arm;
    const pullingIn = dist < prev;
    cam.arm = prev + (dist - prev) * (pullingIn ? 0.62 : 0.16);
    if (pullingIn && dist < cam.arm) cam.arm = dist;
    const pose = desiredCameraPose(state, cam.arm);
    let cx = pose.x;
    let cy = pose.z;
    let cz = pose.y;
    if (state.city && state.phase === "play" && DVZ.cameraOccluded) {
      let guard = 0;
      while (guard < 16 && DVZ.cameraOccluded(state.city, cx, cz, cy, 0.38)) {
        cam.arm = Math.max(0.42, cam.arm - 0.22);
        const pulled = desiredCameraPose(state, cam.arm);
        cx = pulled.x;
        cy = pulled.z;
        cz = pulled.y;
        guard += 1;
      }
      const m = 1.95;
      cx = DVZ.clamp(cx, m, WORLD.w - m);
      cz = DVZ.clamp(cz, m, WORLD.h - m);
      if (DVZ.cameraOccluded(state.city, cx, cz, cy, 0.38)) {
        cx = DVZ.clamp(cam.x + Math.sin(pose.yaw) * 0.35, m, WORLD.w - m);
        cz = DVZ.clamp(cam.y + Math.cos(pose.yaw) * 0.35, m, WORLD.h - m);
        cy = pose.targetY + 0.55;
        cam.arm = 0.42;
      }
    }
    const shake = state.shake || 0;
    camera.position.set(
      cx + (Math.random() - 0.5) * shake,
      cy + (Math.random() - 0.5) * shake * 0.4,
      cz + (Math.random() - 0.5) * shake
    );
    if (state.phase === "play") {
      const look = 16;
      const cp = Math.cos(pose.pitch);
      camera.lookAt(
        cam.x + Math.sin(pose.yaw) * cp * look + Math.cos(pose.yaw) * pose.shoulder * 0.2,
        pose.targetY - Math.sin(pose.pitch) * look,
        cam.y + Math.cos(pose.yaw) * cp * look - Math.sin(pose.yaw) * pose.shoulder * 0.2
      );
    } else {
      camera.lookAt(cam.x, pose.targetY, cam.y);
    }
    cam.x3 = camera.position.x;
    cam.y3 = camera.position.z;
    cam.z3 = camera.position.y;
  }

  function drawRadar(state) {
    if (!radarCtx || state.phase !== "play" || !state.city) return;
    const mw = radarCanvas.width;
    const mh = radarCanvas.height;
    radarCtx.clearRect(0, 0, mw, mh);
    radarCtx.fillStyle = "rgba(7, 11, 18, 0.78)";
    radarCtx.beginPath();
    radarCtx.arc(mw * 0.5, mh * 0.5, mw * 0.48, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.strokeStyle = "rgba(244, 210, 122, 0.45)";
    radarCtx.lineWidth = 2;
    radarCtx.stroke();
    const pad = 10;
    const s = Math.min((mw - pad * 2) / WORLD.w, (mh - pad * 2) / WORLD.h);
    const ox = (mw - WORLD.w * s) * 0.5;
    const oy = (mh - WORLD.h * s) * 0.5;
    radarCtx.fillStyle = "rgba(21, 32, 51, 0.9)";
    radarCtx.fillRect(ox, oy, WORLD.w * s, WORLD.h * s);
    radarCtx.fillStyle = "rgba(92,225,255,0.16)";
    radarCtx.fillRect(ox + 3 * s, oy + 17 * s, 14 * s, 22 * s);
    radarCtx.fillStyle = "rgba(255,77,109,0.16)";
    radarCtx.fillRect(ox + 73 * s, oy + 17 * s, 14 * s, 22 * s);
    (state.city.pads || []).forEach(function (p) {
      radarCtx.fillStyle = "#f4d27a";
      radarCtx.beginPath();
      radarCtx.arc(ox + p.x * s, oy + p.y * s, 2.4, 0, Math.PI * 2);
      radarCtx.fill();
    });
    (state.city.portals || []).forEach(function (p) {
      radarCtx.strokeStyle = "#c084fc";
      radarCtx.lineWidth = 1.4;
      radarCtx.beginPath();
      radarCtx.arc(ox + p.x * s, oy + p.y * s, 3.2, 0, Math.PI * 2);
      radarCtx.stroke();
    });
    if (state.mode === "ctf") {
      ["dobro", "zlo"].forEach(function (team) {
        const f = state.flags[team];
        radarCtx.fillStyle = team === "dobro" ? "#5ce1ff" : "#ff4d6d";
        radarCtx.fillRect(ox + f.x * s - 2.5, oy + f.y * s - 4, 5, 7);
      });
    }
    const player = DVZ.Sim.getPlayer(state);
    state.actors.forEach(function (a) {
      if (a.dead) return;
      radarCtx.fillStyle = a.isPlayer ? "#ffffff" : DVZ.TEAMS[a.team].color;
      radarCtx.beginPath();
      radarCtx.arc(ox + a.x * s, oy + a.y * s, a.isPlayer ? 3.4 : 2.3, 0, Math.PI * 2);
      radarCtx.fill();
    });
    radarCtx.strokeStyle = "#ffffff";
    radarCtx.beginPath();
    radarCtx.moveTo(ox + player.x * s, oy + player.y * s);
    radarCtx.lineTo(
      ox + player.x * s + Math.cos(player.angle) * 7,
      oy + player.y * s + Math.sin(player.angle) * 7
    );
    radarCtx.stroke();
  }

  function project(x, y, z) {
    const THREE = global.THREE;
    const v = new THREE.Vector3(x, z || 0, y);
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * (renderer.domElement.clientWidth || window.innerWidth),
      y: (-v.y * 0.5 + 0.5) * (renderer.domElement.clientHeight || window.innerHeight),
    };
  }

  function draw(canvas, state) {
    if (!global.THREE) return;
    ensure(canvas);
    resize(canvas);
    if (state.city && (builtSeed !== state.city.seed || builtLayout !== state.city.layout)) buildArena(state.city);
    updateLampLights(state);
    const hero = scene.getObjectByName("heroLight");
    if (hero) {
      if (state.phase === "play") {
        const p = DVZ.Sim.getPlayer(state);
        hero.position.set(p.x, (p.z || 0) + 2.1, p.y);
        hero.intensity = 2.2;
      } else {
        hero.intensity = 0.4;
        hero.position.set(45, 8, 28);
      }
    }
    if (state.phase === "play") {
      syncActors(state);
      syncFlags(state);
      syncPickups(state);
      syncBolts(state);
      syncFx(state);
      syncLockMark(state);
      portalMeshes.forEach(function (g, i) {
        if (g.userData.swirl) g.userData.swirl.rotation.z = state.time * (2.4 + i);
        if (g.userData.core) g.userData.core.material.opacity = 0.28 + Math.sin(state.time * 5 + i) * 0.1;
        g.rotation.y = Math.sin(state.time * 0.7 + i) * 0.15;
      });
      actorRoot.visible = true;
      lockRoot.visible = true;
    } else {
      actorRoot.visible = false;
      if (lockRoot) lockRoot.visible = false;
      Object.keys(boltMeshes).forEach(function (id) {
        boltRoot.remove(boltMeshes[id]);
        delete boltMeshes[id];
      });
    }
    placeCamera(state);
    renderer.render(scene, camera);
    drawRadar(state);
  }

  function worldToScreen(x, y, z) {
    if (!camera) return null;
    return project(x, y, z);
  }

  function playerScreen(state) {
    if (!camera || state.phase !== "play") return null;
    const p = DVZ.Sim.getPlayer(state);
    return project(p.x, p.y, (p.z || 0) + 0.9);
  }

  function playerSoleY(state) {
    const p = DVZ.Sim.getPlayer(state);
    const mesh = actorMeshes[p.id];
    if (!mesh || !DVZ.Characters.soleY) return p.z || 0;
    return DVZ.Characters.soleY(mesh);
  }

  function cameraState(state) {
    if (!camera) return null;
    const city = state.city;
    const x = camera.position.x;
    const y = camera.position.z;
    const z = camera.position.y;
    return {
      x: x,
      y: y,
      z: z,
      arm: state.camera.arm,
      occluded: city && DVZ.cameraOccluded ? DVZ.cameraOccluded(city, x, y, z, 0.38) : false,
      inside: x > 1.9 && y > 1.9 && x < WORLD.w - 1.9 && y < WORLD.h - 1.9,
    };
  }

  DVZ.Render = {
    draw: draw,
    worldToScreen: worldToScreen,
    playerScreen: playerScreen,
    playerSoleY: playerSoleY,
    cameraState: cameraState,
  };
})(window);
