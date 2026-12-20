/* Lightweight Three.js night city with shared canvas textures and instanced props. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;
  const SIDEWALK_HEIGHT = DVZ.SIDEWALK_HEIGHT;

  let renderer = null;
  let scene = null;
  let camera = null;
  let cityRoot = null;
  let actorRoot = null;
  let fxRoot = null;
  let beaconRoot = null;
  let guideRoot = null;
  let builtSeed = null;
  let actorMeshes = {};
  let beaconMeshes = {};
  let searchNodes = [];
  let carMeshes = [];
  let lampLights = [];
  let lampIndex = [];
  let tactical = null;
  let tactCtx = null;
  let guideArrow = null;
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
    renderer.setClearColor(0x0a1220, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x101828, 0.00038);
    scene.background = new THREE.Color(0x0a1220);
    camera = new THREE.PerspectiveCamera(62, 1, 0.2, 4200);
    scene.add(new THREE.HemisphereLight(0x9ec4f0, 0x3a2a1c, 1.05));
    scene.add(new THREE.AmbientLight(0x4a5d7a, 0.72));
    const moon = new THREE.DirectionalLight(0xc5dcff, 0.82);
    moon.position.set(-180, 320, 110);
    scene.add(moon);
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffc078, 2.2, 42, 1.6);
      pl.position.set(0, 6, 0);
      scene.add(pl);
      lampLights.push(pl);
    }
    const heroLight = new THREE.PointLight(0xe8f2ff, 2.6, 16, 1.2);
    heroLight.name = "heroLight";
    scene.add(heroLight);
    cityRoot = new THREE.Group();
    actorRoot = new THREE.Group();
    fxRoot = new THREE.Group();
    beaconRoot = new THREE.Group();
    guideRoot = new THREE.Group();
    scene.add(cityRoot);
    scene.add(actorRoot);
    scene.add(fxRoot);
    scene.add(beaconRoot);
    scene.add(guideRoot);
    tactical = document.getElementById("tactical-map");
    tactCtx = tactical ? tactical.getContext("2d") : null;
    buildTextures();
    buildGuide();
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
      g.fillStyle = "#243044";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        g.fillStyle = "rgba(180,210,230," + (0.02 + Math.random() * 0.05) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      g.fillStyle = "rgba(210,230,255,0.10)";
      g.fillRect(0, 0, w, 3);
      g.fillRect(0, h - 3, w, 3);
      g.fillStyle = "#d8c27a";
      for (let y = 8; y < h; y += 28) g.fillRect(w * 0.5 - 3, y, 6, 16);
      g.fillStyle = "#c9b56a";
      g.fillRect(8, 0, 3, h);
      g.fillRect(w - 11, 0, 3, h);
    }, 128, 128);

    tex.sidewalk = canvasTex(function (g, w, h) {
      g.fillStyle = "#7a8190";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#5c6370";
      for (let y = 0; y < h; y += 16) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      for (let x = 0; x < w; x += 16) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      g.fillStyle = "#9aa1ad";
      g.fillRect(0, 0, w, 4);
    }, 64, 64);

    tex.crosswalk = canvasTex(function (g, w, h) {
      g.fillStyle = "#171e28";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#efe8d6";
      for (let x = 6; x < w - 6; x += 14) g.fillRect(x, 8, 8, h - 16);
    }, 64, 64);

    tex.glass = canvasTex(function (g, w, h) {
      g.fillStyle = "#1a283c";
      g.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 8; y += 18) {
        for (let x = 5; x < w - 6; x += 14) {
          const lit = Math.random() > 0.32;
          g.fillStyle = lit ? (Math.random() > 0.45 ? "#ffd089" : "#9fd4ff") : "#0c1420";
          g.fillRect(x, y, 10, 12);
          g.fillStyle = "rgba(255,255,255,0.08)";
          g.fillRect(x, y, 10, 2);
        }
      }
    }, 128, 256);

    tex.brick = canvasTex(function (g, w, h) {
      g.fillStyle = "#4a342c";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#3a2822";
      for (let y = 0; y < h; y += 10) {
        const off = (y / 10) % 2 === 0 ? 0 : 8;
        for (let x = -8; x < w; x += 16) g.strokeRect(x + off, y, 16, 10);
      }
      for (let x = 8; x < w - 8; x += 28) {
        g.fillStyle = Math.random() > 0.3 ? "#ffcc7a" : "#1a1410";
        g.fillRect(x, h - 24, 18, 16);
        g.fillStyle = Math.random() > 0.4 ? "#ffe0a0" : "#241810";
        g.fillRect(x + 4, 22, 12, 14);
        g.fillRect(x + 4, 48, 12, 14);
      }
    }, 128, 128);

    tex.industrial = canvasTex(function (g, w, h) {
      g.fillStyle = "#3a3d42";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#2c2f34";
      for (let y = 0; y < h; y += 12) g.fillRect(0, y, w, 2);
      g.fillStyle = "#4a4030";
      g.fillRect(10, h - 36, 36, 28);
      for (let x = 16; x < w - 10; x += 22) {
        g.fillStyle = Math.random() > 0.5 ? "#d7b56a" : "#1a1c20";
        g.fillRect(x, 18, 12, 10);
      }
    }, 128, 128);

    tex.store = canvasTex(function (g, w, h) {
      g.fillStyle = "#2a221c";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#3a2c22";
      g.fillRect(0, 0, w, 10);
      for (let x = 8; x < w - 8; x += 30) {
        g.fillStyle = Math.random() > 0.25 ? "#ffd089" : "#3a2418";
        g.fillRect(x, 18, 22, 28);
        g.fillStyle = "#1a1410";
        g.fillRect(x + 8, 50, 8, 14);
      }
      g.fillStyle = "#c9a24a";
      g.fillRect(0, h - 8, w, 4);
    }, 128, 64);

    tex.pool = canvasTex(function (g, w, h) {
      const grd = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      grd.addColorStop(0, "rgba(255,186,92,0.42)");
      grd.addColorStop(0.4, "rgba(255,150,60,0.16)");
      grd.addColorStop(1, "rgba(255,140,40,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    }, 64, 64);
    tex.pool.wrapS = THREE.ClampToEdgeWrapping;
    tex.pool.wrapT = THREE.ClampToEdgeWrapping;

    mats.asphalt = offsetMat(new THREE.MeshPhongMaterial({ map: tex.asphalt, shininess: 48, specular: 0x557088 }), 1, 1);
    mats.sidewalk = new THREE.MeshLambertMaterial({ map: tex.sidewalk });
    mats.crosswalk = offsetMat(new THREE.MeshLambertMaterial({ map: tex.crosswalk }), -1, -1);
    mats.glass = new THREE.MeshLambertMaterial({ map: tex.glass, emissive: 0x3a2c18, emissiveMap: tex.glass, emissiveIntensity: 0.72 });
    mats.brick = new THREE.MeshLambertMaterial({ map: tex.brick, emissive: 0x2a1c10, emissiveMap: tex.brick, emissiveIntensity: 0.42 });
    mats.industrial = new THREE.MeshLambertMaterial({ map: tex.industrial, emissive: 0x241c10, emissiveMap: tex.industrial, emissiveIntensity: 0.35 });
    mats.store = new THREE.MeshLambertMaterial({ map: tex.store, emissive: 0x5a3a14, emissiveMap: tex.store, emissiveIntensity: 0.78 });
    mats.pool = offsetMat(new THREE.MeshBasicMaterial({
      map: tex.pool,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }), -2, -2);
    mats.curb = new THREE.MeshLambertMaterial({ color: 0x8a8174 });
    mats.cornice = new THREE.MeshLambertMaterial({ color: 0x2a3140 });
  }

  function tileBoxUVs(geo, sx, sy, sz, tile) {
    const uv = geo.attributes.uv;
    const faces = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
    for (let f = 0; f < 6; f++) {
      const ru = Math.max(1, faces[f][0] / tile);
      const rv = Math.max(1, faces[f][1] / tile);
      for (let i = 0; i < 4; i++) {
        const idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * ru, uv.getY(idx) * rv);
      }
    }
    uv.needsUpdate = true;
  }

  function facadeFor(b) {
    if (b.district === "centrum" || b.kind === "tower") return mats.glass;
    if (b.district === "priemysel" || b.district === "pristav" || b.kind === "factory" || b.kind === "warehouse" || b.kind === "plant") {
      return mats.industrial;
    }
    return mats.brick;
  }

  function addInstanced(geo, mat, items, yFn) {
    const THREE = global.THREE;
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    const dummy = new THREE.Object3D();
    items.forEach(function (it, i) {
      dummy.position.set(it.x, yFn ? yFn(it) : it.y || 0, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    cityRoot.add(mesh);
    return mesh;
  }

  function buildGuide() {
    const THREE = global.THREE;
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x7af0ff, transparent: true, opacity: 0.9 });
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 5), mat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.28;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 5), mat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.56;
    g.add(shaft);
    g.add(head);
    g.visible = false;
    guideRoot.add(g);
    guideArrow = g;
  }

  function buildCity(city) {
    const THREE = global.THREE;
    while (cityRoot.children.length) cityRoot.remove(cityRoot.children[0]);
    searchNodes = [];
    carMeshes = [];
    lampIndex = city.lights.slice();

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.w, WORLD.h),
      new THREE.MeshLambertMaterial({ color: 0x121820 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(WORLD.w * 0.5, -0.08, WORLD.h * 0.5);
    cityRoot.add(ground);

    city.waters.forEach(function (w) {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(w.w, w.h),
        new THREE.MeshPhongMaterial({ color: 0x14506a, emissive: 0x0a3044, emissiveIntensity: 0.35, shininess: 40 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(w.x + w.w * 0.5, -0.03, w.y + w.h * 0.5);
      cityRoot.add(water);
    });

    city.parks.forEach(function (p) {
      const park = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshLambertMaterial({ color: 0x1c4a2c }));
      park.rotation.x = -Math.PI / 2;
      park.position.set(p.x + p.w * 0.5, 0.04, p.y + p.h * 0.5);
      cityRoot.add(park);
    });
    city.plazas.forEach(function (p) {
      const plaza = new THREE.Mesh(new THREE.BoxGeometry(p.w, SIDEWALK_HEIGHT, p.h), mats.sidewalk);
      plaza.position.set(p.x + p.w * 0.5, SIDEWALK_HEIGHT * 0.5, p.y + p.h * 0.5);
      cityRoot.add(plaza);
    });

    city.roads.forEach(function (r) {
      const geo = new THREE.PlaneGeometry(r.w, r.h);
      const uv = geo.attributes.uv;
      const ru = Math.max(1, r.w / 16);
      const rv = Math.max(1, r.h / 16);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
      uv.needsUpdate = true;
      const road = new THREE.Mesh(geo, mats.asphalt);
      road.rotation.x = -Math.PI / 2;
      road.position.set(r.x + r.w * 0.5, 0.0, r.y + r.h * 0.5);
      cityRoot.add(road);
    });

    city.sidewalks.forEach(function (s) {
      addSidewalk(s.x, s.y, s.w, s.h);
    });
    addCurbs(city);
    addCrosswalks(city);
    addBridges(city);

    city.buildings.forEach(function (b) {
      addBuilding(b);
    });

    addRooftopProps(city);
    addStreetProps(city);
    addLamps(city);
    addHarborProps(city);
    addCars(city);

    city.searchlights.forEach(function (s) {
      const pivot = new THREE.Group();
      pivot.position.set(s.x, 14, s.y);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(10, s.reach, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xb8d8ff,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.z = s.reach * 0.5;
      pivot.add(cone);
      cityRoot.add(pivot);
      searchNodes.push({ pivot: pivot, speed: s.speed, angle: s.angle });
    });

    DVZ.DISTRICTS.forEach(function (d) {
      const label = makeLabel(DVZ.I18n ? DVZ.I18n.districtName(d.id) : d.name, "#f4d27a");
      label.position.set(d.x + d.w * 0.5, 42, d.y + 18);
      label.scale.set(36, 9, 1);
      cityRoot.add(label);
    });

    builtSeed = city.seed;
  }

  function addBuilding(b) {
    const THREE = global.THREE;
    const h = b.height || 14;
    const storeH = Math.min(4.4, h * 0.32);
    const corniceH = 0.7;
    const shaftH = Math.max(2.2, h - storeH - corniceH);
    const cx = b.x + b.w * 0.5;
    const cz = b.y + b.h * 0.5;

    const store = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.35, storeH, b.h + 0.35), mats.store);
    store.position.set(cx, storeH * 0.5, cz);
    cityRoot.add(store);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(b.w, shaftH, b.h), facadeFor(b));
    tileBoxUVs(shaft.geometry, b.w, shaftH, b.h, b.district === "centrum" ? 8 : 7);
    shaft.position.set(cx, storeH + shaftH * 0.5, cz);
    cityRoot.add(shaft);

    if ((b.tiers || 1) >= 3) {
      const setW = b.w * 0.72;
      const setD = b.h * 0.72;
      const setH = Math.min(10, h * 0.22);
      const top = new THREE.Mesh(new THREE.BoxGeometry(setW, setH, setD), facadeFor(b));
      top.position.set(cx, h + setH * 0.5 - 0.2, cz);
      cityRoot.add(top);
    }

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.55, corniceH, b.h + 0.55), mats.cornice);
    cornice.position.set(cx, h - corniceH * 0.15, cz);
    cityRoot.add(cornice);

    if (b.landmark) {
      const sign = makeLabel(DVZ.I18n ? DVZ.I18n.landmarkName(b.id) : b.id, "#f4e6be");
      sign.position.set(cx, h + 6, cz);
      cityRoot.add(sign);
    }
  }

  function addSidewalk(x, y, w, h) {
    const THREE = global.THREE;
    if (w <= 0.2 || h <= 0.2) return;
    const geo = new THREE.BoxGeometry(w, SIDEWALK_HEIGHT, h);
    tileBoxUVs(geo, w, SIDEWALK_HEIGHT, h, 8);
    const mesh = new THREE.Mesh(geo, mats.sidewalk);
    mesh.position.set(x + w * 0.5, SIDEWALK_HEIGHT * 0.5, y + h * 0.5);
    cityRoot.add(mesh);
  }

  function addCurbs(city) {
    const THREE = global.THREE;
    const curbH = 0.1;
    city.roads.forEach(function (r) {
      if (r.axis === "v") {
        [-1, 1].forEach(function (side) {
          const curb = new THREE.Mesh(new THREE.BoxGeometry(city.curbW, curbH, r.h), mats.curb);
          const x = side < 0 ? r.x - city.curbW * 0.5 : r.x + r.w + city.curbW * 0.5;
          curb.position.set(x, curbH * 0.5, r.y + r.h * 0.5);
          cityRoot.add(curb);
        });
      }
    });
  }

  function addCrosswalks(city) {
    const THREE = global.THREE;
    const v = city.roads.filter(function (r) { return r.axis === "v"; });
    const h = city.roads.filter(function (r) { return r.axis === "h"; });
    v.forEach(function (vr) {
      h.forEach(function (hr) {
        if (vr.x < hr.x + hr.w && vr.x + vr.w > hr.x && vr.y < hr.y + hr.h && vr.y + vr.h > hr.y) {
          const mark = new THREE.Mesh(new THREE.PlaneGeometry(vr.w - 2.2, 2.4), mats.crosswalk);
          mark.rotation.x = -Math.PI / 2;
          mark.position.set(vr.x + vr.w * 0.5, 0.02, hr.y - 1.6);
          cityRoot.add(mark);
        }
      });
    });
  }

  function addBridges(city) {
    const THREE = global.THREE;
    city.bridges.forEach(function (b) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(b.w, DVZ.BRIDGE_HEIGHT, b.h), mats.asphalt);
      deck.position.set(b.x + b.w * 0.5, DVZ.BRIDGE_HEIGHT * 0.5, b.y + b.h * 0.5);
      cityRoot.add(deck);
      const railMat = new THREE.MeshLambertMaterial({ color: 0x8aa0b8, emissive: 0x1a3044, emissiveIntensity: 0.25 });
      [-1, 1].forEach(function (side) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.4, b.h), railMat);
        rail.position.set(b.x + (side < 0 ? 0.3 : b.w - 0.3), DVZ.BRIDGE_HEIGHT + 0.7, b.y + b.h * 0.5);
        cityRoot.add(rail);
      });
    });
  }

  function addRooftopProps(city) {
    const THREE = global.THREE;
    const ac = [];
    const tanks = [];
    const antennas = [];
    const signs = [];
    city.buildings.forEach(function (b, i) {
      const h = b.height || 14;
      if (i % 2 === 0) ac.push({ x: b.x + b.w * 0.35, z: b.y + b.h * 0.4, y: h + 0.55 });
      if (b.district === "centrum" && i % 4 === 0) tanks.push({ x: b.x + b.w * 0.7, z: b.y + b.h * 0.65, y: h + 1.8 });
      if (i % 5 === 0) antennas.push({ x: b.x + b.w * 0.2, z: b.y + b.h * 0.25, y: h + 2.4 });
      if ((b.neon || b.district === "centrum") && i % 3 === 0) {
        signs.push({ x: b.x + b.w * 0.5, z: b.y - 0.2, y: Math.min(h - 2.2, 7.2), ry: 0 });
      }
    });
    addInstanced(new THREE.BoxGeometry(2.2, 1.1, 1.6), new THREE.MeshLambertMaterial({ color: 0x6a7380 }), ac);
    addInstanced(new THREE.CylinderGeometry(1.1, 1.25, 2.6, 7), new THREE.MeshLambertMaterial({ color: 0x5a4634 }), tanks);
    addInstanced(new THREE.CylinderGeometry(0.08, 0.12, 4.6, 5), new THREE.MeshLambertMaterial({ color: 0x8aa0b0 }), antennas);
    addInstanced(new THREE.BoxGeometry(5.2, 1.4, 0.28), new THREE.MeshBasicMaterial({ color: 0xff4fd8 }), signs);
    const hospital = city.buildings.find(function (b) { return b.kind === "hospital"; });
    if (hospital) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(5.2, 5.2, 0.18, 16),
        new THREE.MeshLambertMaterial({ color: 0x2a3340, emissive: 0x224433, emissiveIntensity: 0.3 })
      );
      pad.position.set(hospital.x + hospital.w * 0.5, (hospital.height || 18) + 0.2, hospital.y + hospital.h * 0.5);
      cityRoot.add(pad);
    }
  }

  function addStreetProps(city) {
    const THREE = global.THREE;
    const trees = [];
    const benches = [];
    city.props.forEach(function (p) {
      if (p.type === "tree") trees.push({ x: p.x, z: p.y, y: 0, s: p.r });
      if (p.type === "bench") benches.push({ x: p.x, z: p.y, y: SIDEWALK_HEIGHT + 0.3 });
    });
    addInstanced(new THREE.CylinderGeometry(0.28, 0.38, 2.6, 5), new THREE.MeshLambertMaterial({ color: 0x3a2a1c }), trees, function () { return 1.3; });
    addInstanced(new THREE.ConeGeometry(1.8, 3.6, 6), new THREE.MeshLambertMaterial({ color: 0x1f5a34 }), trees, function () { return 3.6; });
    addInstanced(new THREE.BoxGeometry(2.6, 0.45, 0.8), new THREE.MeshLambertMaterial({ color: 0x4a3828 }), benches);

    const lights = [];
    city.vRoads.forEach(function (x) {
      city.hRoads.forEach(function (y) {
        lights.push({ x: x + city.roadW + 1.2, z: y - 1.4, y: 0 });
      });
    });
    addInstanced(new THREE.CylinderGeometry(0.12, 0.16, 3.6, 5), new THREE.MeshLambertMaterial({ color: 0x2a3038 }), lights, function () { return 1.8; });
    lights.forEach(function (L, i) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0x3dff7a : 0xff4d4d })
      );
      lamp.position.set(L.x, 3.7, L.z);
      cityRoot.add(lamp);
    });
  }

  function addCars(city) {
    const THREE = global.THREE;
    city.cars.forEach(function (c) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(c.axis === "v" ? 2.0 : 4.2, 1.15, c.axis === "v" ? 4.2 : 2.0),
        new THREE.MeshLambertMaterial({ color: c.moving ? 0x8a3030 : 0x3a4a62 })
      );
      body.position.y = 0.7;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(c.axis === "v" ? 1.7 : 2.2, 0.7, c.axis === "v" ? 2.2 : 1.7),
        new THREE.MeshLambertMaterial({ color: 0x1a2430 })
      );
      cabin.position.y = 1.45;
      g.add(body);
      g.add(cabin);
      g.position.set(c.x + c.w * 0.5, 0, c.y + c.h * 0.5);
      cityRoot.add(g);
      carMeshes.push({ mesh: g, car: c });
    });
  }

  function addLamps(city) {
    const THREE = global.THREE;
    const poles = [];
    const heads = [];
    const pools = [];
    city.lights.forEach(function (L) {
      poles.push({ x: L.x, z: L.y, y: 2.3 });
      heads.push({ x: L.x, z: L.y, y: 4.7 });
      pools.push({ x: L.x, z: L.y });
    });
    addInstanced(new THREE.CylinderGeometry(0.12, 0.18, 4.6, 5), new THREE.MeshLambertMaterial({ color: 0x2c333c }), poles);
    addInstanced(new THREE.SphereGeometry(0.42, 7, 7), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), heads);
    const poolMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 12), mats.pool, Math.max(1, pools.length));
    const dummy = new THREE.Object3D();
    pools.forEach(function (p, i) {
      dummy.position.set(p.x, 0.035, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      poolMesh.setMatrixAt(i, dummy.matrix);
    });
    poolMesh.instanceMatrix.needsUpdate = true;
    cityRoot.add(poolMesh);
  }

  function addHarborProps(city) {
    const THREE = global.THREE;
    city.props.forEach(function (p) {
      if (p.type === "container") {
        const box = new THREE.Mesh(new THREE.BoxGeometry(p.w, 2.6, p.h), new THREE.MeshLambertMaterial({ color: new THREE.Color(p.color) }));
        box.position.set(p.x + p.w * 0.5, 1.3, p.y + p.h * 0.5);
        cityRoot.add(box);
      } else if (p.type === "crane") {
        const mast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 22, 1.1), new THREE.MeshLambertMaterial({ color: 0x8a7340 }));
        mast.position.set(p.x, 11, p.y);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 0.7), new THREE.MeshLambertMaterial({ color: 0xc9a24a }));
        arm.position.set(p.x + 7, 21, p.y);
        cityRoot.add(mast);
        cityRoot.add(arm);
      } else if (p.type === "stack") {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(p.r * 0.7, p.r, 16, 8), new THREE.MeshLambertMaterial({ color: 0x3a3228 }));
        stack.position.set(p.x, 8, p.y);
        cityRoot.add(stack);
      } else if (p.type === "tank") {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 7, 8), new THREE.MeshLambertMaterial({ color: 0x3a444c }));
        tank.position.set(p.x, 3.5, p.y);
        cityRoot.add(tank);
      } else if (p.type === "fountain") {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 1.1, 12), new THREE.MeshLambertMaterial({ color: 0x2a6080, emissive: 0x0a3048, emissiveIntensity: 0.4 }));
        f.position.set(p.x, 0.55, p.y);
        cityRoot.add(f);
      } else if (p.type === "pier") {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(p.w, DVZ.BRIDGE_HEIGHT, p.h), new THREE.MeshLambertMaterial({ color: 0x3a4048 }));
        pier.position.set(p.x + p.w * 0.5, DVZ.BRIDGE_HEIGHT * 0.5, p.y + p.h * 0.5);
        cityRoot.add(pier);
      } else if (p.type === "statue") {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x8a8478 }));
        s.position.set(p.x, 1.7, p.y);
        cityRoot.add(s);
      }
    });
  }

  function makeLabel(text, color) {
    const THREE = global.THREE;
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 96);
    g.font = "700 42px 'Space Grotesk', 'Chakra Petch', sans-serif";
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(text, 256, 60);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(28, 6, 1);
    return spr;
  }

  function makeActor(a) {
    const g = DVZ.Characters.create(a);
    actorRoot.add(g);
    return g;
  }

  function syncActors(state) {
    const seen = {};
    state.actors.forEach(function (a) {
      seen[a.id] = true;
      if (!actorMeshes[a.id]) actorMeshes[a.id] = makeActor(a);
      const m = actorMeshes[a.id];
      m.visible = !a.captured;
      m.position.set(a.x, a.z || 0, a.y);
      m.rotation.y = Math.PI / 2 - a.angle;
      DVZ.Characters.animate(m, a, state.time);
    });
    Object.keys(actorMeshes).forEach(function (id) {
      if (!seen[id]) actorMeshes[id].visible = false;
    });
  }

  function makeEmblem(team) {
    const THREE = global.THREE;
    const g = new THREE.Group();
    if (team === "zlo") {
      const diamond = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.4, 0),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d })
      );
      g.add(diamond);
    } else {
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 1.5, 0.35, 6),
        new THREE.MeshBasicMaterial({ color: 0x5ce1ff })
      );
      shield.rotation.x = Math.PI / 2;
      g.add(shield);
    }
    return g;
  }

  function syncBeacons(state) {
    const THREE = global.THREE;
    const seen = {};
    const activeId = state.activeObjId;
    state.objectives.forEach(function (o) {
      seen[o.id] = true;
      const isActive = o.id === activeId;
      if (!beaconMeshes[o.id]) {
        const color = state.playerTeam === "zlo" ? 0xff4d6d : 0x5ce1ff;
        const g = new THREE.Group();
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 11, 520, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })
        );
        beam.position.y = 260;
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6, 1.6, 520, 8),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 1, fog: false })
        );
        core.position.y = 260;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(4.6, 0.22, 8, 24),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.12;
        const emblem = makeEmblem(state.playerTeam);
        emblem.position.y = 72;
        g.add(beam);
        g.add(core);
        g.add(ring);
        g.add(emblem);
        g.userData.ring = ring;
        g.userData.emblem = emblem;
        g.userData.beam = beam;
        g.userData.core = core;
        beaconRoot.add(g);
        beaconMeshes[o.id] = g;
      }
      const mesh = beaconMeshes[o.id];
      mesh.position.set(o.x, DVZ.groundHeight(state.city, o.x, o.y), o.y);
      mesh.visible = true;
      const pulse = 1 + Math.sin(state.time * 4.2) * 0.12;
      mesh.userData.ring.scale.set(pulse, pulse, pulse);
      mesh.userData.emblem.rotation.y = state.time * 1.6;
      const player = state.phase === "play" ? DVZ.Sim.getPlayer(state) : null;
      const inside = player && DVZ.dist(player, o) < o.r + 2.4;
      mesh.userData.beam.material.opacity = inside ? 0.16 : (isActive ? 0.62 : 0.22);
      mesh.userData.core.material.opacity = inside ? 0.22 : (isActive ? 0.92 : 0.45);
      mesh.userData.beam.material.depthWrite = false;
      mesh.scale.setScalar(isActive ? 1 : 0.72);
    });
    Object.keys(beaconMeshes).forEach(function (id) {
      if (!seen[id]) {
        beaconRoot.remove(beaconMeshes[id]);
        delete beaconMeshes[id];
      }
    });
  }

  function syncGuide(state) {
    if (!guideArrow) return;
    if (state.phase !== "play") {
      guideArrow.visible = false;
      return;
    }
    const p = DVZ.Sim.getPlayer(state);
    const obj = DVZ.Sim.pickActiveObjective(state);
    if (!obj) {
      guideArrow.visible = false;
      return;
    }
    const dx = obj.x - p.x;
    const dy = obj.y - p.y;
    const dist = Math.hypot(dx, dy);
    guideArrow.visible = dist > 8;
    guideArrow.position.set(p.x, (p.z || 0) + 2.55, p.y);
    guideArrow.rotation.y = Math.atan2(dx, dy);
  }

  function syncFx(state) {
    const THREE = global.THREE;
    while (fxRoot.children.length) fxRoot.remove(fxRoot.children[0]);
    state.pulses.forEach(function (p) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.r, 0.28, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0x5ce1ff, transparent: true, opacity: Math.max(0.1, p.life * 1.6) })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(p.x, 0.4, p.y);
      fxRoot.add(ring);
    });
    state.smokes.forEach(function (s) {
      const cloud = new THREE.Mesh(
        new THREE.SphereGeometry(s.r * 0.45, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xb9a6d4, transparent: true, opacity: 0.22 })
      );
      cloud.position.set(s.x, 3.2, s.y);
      fxRoot.add(cloud);
    });
    (state.hits || []).forEach(function (h) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.08, 6, 16, Math.PI * 0.95),
        new THREE.MeshBasicMaterial({
          color: h.team === "dobro" ? 0x9af0ff : 0xff8aa0,
          transparent: true,
          opacity: Math.max(0.15, h.life * 5),
        })
      );
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = -h.angle;
      arc.position.set(h.x, 1.15, h.y);
      fxRoot.add(arc);
    });
  }

  function updateCars() {
    carMeshes.forEach(function (entry) {
      const c = entry.car;
      entry.mesh.position.set(c.x + c.w * 0.5, 0, c.y + c.h * 0.5);
      if (c.moving) entry.mesh.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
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
      pl.position.set(hit.L.x, 4.8, hit.L.y);
      pl.intensity = 2.4;
    });
  }

  function placeCamera(state) {
    const cam = state.camera;
    let dist = state.phase === "menu" ? (cam.dist || 280) : 7.4;
    const pitch = state.phase === "play" ? Math.min(Math.max(cam.pitch || 0.36, 0.28), 0.52) : (cam.pitch || 0.42);
    const yaw = cam.yaw || 0;
    const targetY = state.phase === "play" ? ((DVZ.Sim.getPlayer(state).z || 0) + 1.28) : 28;
    if (state.city && state.phase === "play") {
      for (let d = dist; d > 4.2; d -= 0.6) {
        const tx = cam.x - Math.sin(yaw) * Math.cos(pitch) * d;
        const tz = cam.y - Math.cos(yaw) * Math.cos(pitch) * d;
        if (!DVZ.blocked3(state.city, tx, tz, 0.8, 1.4)) {
          dist = d;
          break;
        }
      }
    }
    const cx = cam.x - Math.sin(yaw) * Math.cos(pitch) * dist;
    const cz = cam.y - Math.cos(yaw) * Math.cos(pitch) * dist;
    const cy = targetY + Math.sin(pitch) * dist;
    camera.position.set(cx, cy, cz);
    camera.lookAt(cam.x, targetY, cam.y);
  }

  function drawTacticalMap(state) {
    if (!tactical || !tactCtx || state.phase !== "play" || !state.mapOpen || !state.city) return;
    const cssW = tactical.clientWidth || 960;
    const cssH = tactical.clientHeight || 720;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (tactical.width !== Math.floor(cssW * dpr) || tactical.height !== Math.floor(cssH * dpr)) {
      tactical.width = Math.floor(cssW * dpr);
      tactical.height = Math.floor(cssH * dpr);
    }
    tactCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mw = cssW;
    const mh = cssH;
    tactCtx.fillStyle = "#070b12";
    tactCtx.fillRect(0, 0, mw, mh);
    const pad = 18;
    const sx = (mw - pad * 2) / WORLD.w;
    const sy = (mh - pad * 2) / WORLD.h;
    const ox = pad;
    const oy = pad;
    DVZ.DISTRICTS.forEach(function (d) {
      tactCtx.fillStyle = d.tint;
      tactCtx.fillRect(ox + d.x * sx, oy + d.y * sy, d.w * sx, d.h * sy);
    });
    tactCtx.fillStyle = "rgba(8, 28, 40, 0.95)";
    state.city.waters.forEach(function (w) {
      tactCtx.fillRect(ox + w.x * sx, oy + w.y * sy, w.w * sx, Math.max(3, w.h * sy));
    });
    tactCtx.fillStyle = "#2a3548";
    state.city.roads.forEach(function (r) {
      tactCtx.fillRect(ox + r.x * sx, oy + r.y * sy, Math.max(2, r.w * sx), Math.max(2, r.h * sy));
    });
    const shortNames = {
      priemysel: "Priemysel",
      centrum: "Centrum",
      park: "Park",
      namestie: "Námestie",
      policia: "Polícia",
      pristav: "Prístav",
      nemocnica: "Nemocnica",
    };
    tactCtx.fillStyle = "rgba(244, 230, 180, 0.92)";
    tactCtx.font = "700 12px 'Space Grotesk', sans-serif";
    tactCtx.textAlign = "center";
    DVZ.DISTRICTS.forEach(function (d) {
      const name = shortNames[d.id] || (DVZ.I18n ? DVZ.I18n.districtName(d.id) : d.name);
      const cx = ox + (d.x + d.w * 0.5) * sx;
      const cy = oy + (d.y + 18) * sy;
      tactCtx.fillText(name, cx, cy, Math.max(40, d.w * sx - 8));
    });
    const pulse = 0.55 + Math.sin(state.time * 5) * 0.35;
    state.objectives.forEach(function (o) {
      const color = state.playerTeam === "zlo" ? "#ff4d6d" : "#5ce1ff";
      const x = ox + o.x * sx;
      const y = oy + o.y * sy;
      tactCtx.beginPath();
      tactCtx.strokeStyle = color;
      tactCtx.lineWidth = 2;
      tactCtx.globalAlpha = 0.45 + pulse * 0.5;
      tactCtx.arc(x, y, 9 + pulse * 6, 0, Math.PI * 2);
      tactCtx.stroke();
      tactCtx.globalAlpha = 1;
      tactCtx.beginPath();
      tactCtx.fillStyle = color;
      tactCtx.arc(x, y, 5, 0, Math.PI * 2);
      tactCtx.fill();
    });
    state.actors.forEach(function (a) {
      if (a.captured) return;
      const x = ox + a.x * sx;
      const y = oy + a.y * sy;
      if (a.isPlayer) {
        tactCtx.save();
        tactCtx.translate(x, y);
        tactCtx.rotate(a.angle);
        tactCtx.fillStyle = "#f4efe2";
        tactCtx.beginPath();
        tactCtx.moveTo(11, 0);
        tactCtx.lineTo(-7, 6);
        tactCtx.lineTo(-7, -6);
        tactCtx.closePath();
        tactCtx.fill();
        tactCtx.restore();
        return;
      }
      tactCtx.fillStyle = a.team === "dobro" ? "#5ce1ff" : "#ff4d6d";
      tactCtx.beginPath();
      tactCtx.arc(x, y, a.team === state.playerTeam ? 4 : 5, 0, Math.PI * 2);
      tactCtx.fill();
    });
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

  let lastDraw = 0;
  function draw(canvas, state) {
    if (!global.THREE) return;
    ensure(canvas);
    resize(canvas);
    if (state.city && builtSeed !== state.city.seed) buildCity(state.city);
    const now = state.time;
    lastDraw = now;
    searchNodes.forEach(function (s) {
      s.pivot.rotation.y = s.angle + state.time * s.speed;
    });
    updateCars();
    updateLampLights(state);
    const hero = scene.getObjectByName("heroLight");
    if (hero) {
      if (state.phase === "play") {
        const p = DVZ.Sim.getPlayer(state);
        hero.position.set(p.x, (p.z || 0) + 2.1, p.y);
        hero.intensity = 2.8;
      } else {
        hero.intensity = 0;
      }
    }
    if (state.phase === "play") {
      syncActors(state);
      syncBeacons(state);
      syncGuide(state);
      syncFx(state);
      actorRoot.visible = true;
      beaconRoot.visible = true;
      guideRoot.visible = true;
    } else {
      actorRoot.visible = false;
      beaconRoot.visible = false;
      guideRoot.visible = false;
    }
    placeCamera(state);
    renderer.render(scene, camera);
    drawTacticalMap(state);
  }

  function minimapHit() {
    return null;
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

  function worldToScreen(x, y, z) {
    if (!camera) return null;
    return project(x, y, z);
  }

  DVZ.Render = {
    draw: draw,
    minimapHit: minimapHit,
    playerScreen: playerScreen,
    playerSoleY: playerSoleY,
    worldToScreen: worldToScreen,
  };
})(window);
