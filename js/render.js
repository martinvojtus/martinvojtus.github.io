/* Low-GPU canvas renderer: baked-feel city, lights, actors, minimap. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const WORLD = DVZ.WORLD;

  const glowCache = {};

  function glowSprite(kind) {
    if (glowCache[kind]) return glowCache[kind];
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(48, 48, 2, 48, 48, 46);
    if (kind === "neon") {
      grd.addColorStop(0, "rgba(92,225,255,0.42)");
      grd.addColorStop(1, "rgba(92,225,255,0)");
    } else {
      grd.addColorStop(0, "rgba(255,186,92,0.46)");
      grd.addColorStop(1, "rgba(255,186,92,0)");
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 96, 96);
    glowCache[kind] = c;
    return c;
  }

  function viewSize(canvas) {
    return { w: canvas.clientWidth, h: canvas.clientHeight };
  }

  function camOrigin(state, view) {
    return {
      x: DVZ.clamp(state.camera.x - view.w * 0.5, 0, Math.max(0, WORLD.w - view.w)),
      y: DVZ.clamp(state.camera.y - view.h * 0.5, 0, Math.max(0, WORLD.h - view.h)),
    };
  }

  function visible(cam, view, x, y, pad) {
    const p = pad || 80;
    return x > cam.x - p && y > cam.y - p && x < cam.x + view.w + p && y < cam.y + view.h + p;
  }

  function draw(ctx, canvas, state) {
    const view = viewSize(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(view.w * dpr) || canvas.height !== Math.floor(view.h * dpr)) {
      canvas.width = Math.floor(view.w * dpr);
      canvas.height = Math.floor(view.h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.w, view.h);

    const city = state.city;
    if (!city) return;
    const cam = camOrigin(state, view);

    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawGround(ctx, city, cam, view, state.time);
    drawWater(ctx, city, cam, view, state.time);
    drawRoads(ctx, city, cam, view);
    drawBridges(ctx, city, cam, view, state.time);
    drawParks(ctx, city);
    drawPlazas(ctx, city);
    drawProps(ctx, city, cam, view, state.time);
    drawBuildings(ctx, city, cam, view, state.time);
    drawStreetlights(ctx, city, cam, view, state.time);
    drawCars(ctx, city, cam, view, state.time);
    drawSearchlights(ctx, city, state.time);
    drawObjectives(ctx, state, cam, view);
    drawFx(ctx, state);
    drawActors(ctx, state);
    if (state.ping) drawPing(ctx, state.ping);
    ctx.restore();

    drawVignette(ctx, view);
    drawRain(ctx, view, state.time);
    if (state.phase === "play") drawMinimap(ctx, view, state, cam);
    drawOffscreenMarkers(ctx, view, state, cam);
  }

  function drawGround(ctx, city, cam, view, time) {
    ctx.fillStyle = "#070b12";
    ctx.fillRect(cam.x, cam.y, view.w, view.h);

    DVZ.DISTRICTS.forEach(function (d) {
      if (!visible(cam, view, d.x + d.w * 0.5, d.y + d.h * 0.5, 400)) return;
      ctx.fillStyle = d.tint;
      ctx.globalAlpha = 0.42;
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.globalAlpha = 1;
    });

    ctx.fillStyle = "rgba(255,255,255,0.015)";
    const step = 48;
    const x0 = Math.floor(cam.x / step) * step;
    const y0 = Math.floor(cam.y / step) * step;
    for (let x = x0; x < cam.x + view.w; x += step) {
      for (let y = y0; y < cam.y + view.h; y += step) {
        if (((x + y) / step) % 2 === 0) ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  function drawWater(ctx, city, cam, view, time) {
    city.waters.forEach(function (w) {
      if (!visible(cam, view, w.x + w.w * 0.5, w.y + w.h * 0.5, 200)) return;
      const g = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      g.addColorStop(0, "#082030");
      g.addColorStop(0.5, "#0d3348");
      g.addColorStop(1, "#0a2838");
      ctx.fillStyle = g;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "rgba(90,170,210,0.12)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        const yy = w.y + 18 + i * (w.h / 8) + Math.sin(time * 0.8 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(Math.max(w.x, cam.x - 20), yy);
        for (let x = Math.max(w.x, cam.x - 20); x < Math.min(w.x + w.w, cam.x + view.w + 20); x += 28) {
          ctx.lineTo(x, yy + Math.sin(time * 1.4 + x * 0.02 + i) * 2.2);
        }
        ctx.stroke();
      }
    });
  }

  function drawRoads(ctx, city, cam, view) {
    city.roads.forEach(function (r) {
      if (!visible(cam, view, r.x + r.w * 0.5, r.y + r.h * 0.5, 60)) return;
      ctx.fillStyle = "#2a3140";
      ctx.fillRect(r.x - 8, r.y - 8, r.w + 16, r.h + 16);
      ctx.fillStyle = "#171e2b";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = "#222b3b";
      if (r.axis === "v") ctx.fillRect(r.x + 6, r.y, r.w - 12, r.h);
      else ctx.fillRect(r.x, r.y + 6, r.w, r.h - 12);
      ctx.strokeStyle = "rgba(244, 210, 122, 0.18)";
      ctx.setLineDash([16, 18]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (r.axis === "v") {
        ctx.moveTo(r.x + r.w * 0.5, r.y);
        ctx.lineTo(r.x + r.w * 0.5, r.y + r.h);
      } else {
        ctx.moveTo(r.x, r.y + r.h * 0.5);
        ctx.lineTo(r.x + r.w, r.y + r.h * 0.5);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    });
  }

  function drawBridges(ctx, city, cam, view, time) {
    city.bridges.forEach(function (b) {
      if (!visible(cam, view, b.x + b.w * 0.5, b.y + b.h * 0.5, 40)) return;
      ctx.fillStyle = "#2a3140";
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = "#1a2130";
      ctx.fillRect(b.x + 8, b.y, b.w - 16, b.h);
      ctx.strokeStyle = "rgba(92, 225, 255, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      ctx.fillStyle = "rgba(92,225,255," + (0.18 + Math.sin(time * 2) * 0.05) + ")";
      ctx.fillRect(b.x + 4, b.y + 10, 4, b.h - 20);
      ctx.fillRect(b.x + b.w - 8, b.y + 10, 4, b.h - 20);
    });
  }

  function drawParks(ctx, city) {
    city.parks.forEach(function (p) {
      ctx.fillStyle = "#0d1c14";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#13281b";
      ctx.fillRect(p.x + 16, p.y + 16, p.w - 32, p.h - 32);
    });
  }

  function drawPlazas(ctx, city) {
    city.plazas.forEach(function (p) {
      ctx.fillStyle = "#1a2030";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = "rgba(244,210,122,0.12)";
      ctx.lineWidth = 1;
      for (let x = p.x; x < p.x + p.w; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, p.y);
        ctx.lineTo(x, p.y + p.h);
        ctx.stroke();
      }
      for (let y = p.y; y < p.y + p.h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(p.x, y);
        ctx.lineTo(p.x + p.w, y);
        ctx.stroke();
      }
    });
  }

  function drawProps(ctx, city, cam, view, time) {
    city.props.forEach(function (p) {
      if (!visible(cam, view, p.x, p.y, 50)) return;
      if (p.type === "tree") {
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(p.x + 4, p.y + 6, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#163322";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#1f4a30";
        ctx.beginPath();
        ctx.arc(p.x - 2, p.y - 2, p.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "fountain") {
        ctx.fillStyle = "#1a3040";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(120,210,255,0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r - 6 + Math.sin(time * 2) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === "path") {
        ctx.fillStyle = "#243044";
        ctx.fillRect(p.x, p.y, p.w, p.h);
      } else if (p.type === "statue") {
        ctx.fillStyle = "#3a4150";
        ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
        ctx.fillStyle = "#c9b27a";
        ctx.fillRect(p.x - 4, p.y - 18, 8, 16);
      } else if (p.type === "bench") {
        ctx.fillStyle = "#3a2e22";
        ctx.fillRect(p.x, p.y, p.w, p.h);
      } else if (p.type === "container") {
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(p.x + 3, p.y + 4, p.w, p.h);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
      } else if (p.type === "crane") {
        ctx.strokeStyle = "#8a7340";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, p.y - p.h);
        ctx.lineTo(p.x + 70, p.y - p.h + 10);
        ctx.stroke();
        ctx.fillStyle = "#c9a24a";
        ctx.fillRect(p.x - 6, p.y - 8, 12, 12);
      } else if (p.type === "pier") {
        ctx.fillStyle = "#2a3038";
        ctx.fillRect(p.x, p.y, p.w, p.h);
      } else if (p.type === "stack") {
        ctx.fillStyle = "#2a241c";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(180,180,180,0.08)";
        ctx.beginPath();
        ctx.arc(p.x + Math.sin(time + p.x) * 6, p.y - 18 - (time * 12 % 20), 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "pylon") {
        ctx.strokeStyle = "#6a5a30";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 16);
        ctx.lineTo(p.x, p.y - 18);
        ctx.lineTo(p.x + 16, p.y - 10);
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 210, 90, 0.7)";
        ctx.fillRect(p.x - 2, p.y - 20, 4, 4);
      } else if (p.type === "tank") {
        ctx.fillStyle = "#2a3034";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,180,70,0.25)";
        ctx.stroke();
      }
    });
  }

  function drawBuildings(ctx, city, cam, view, time) {
    city.buildings.forEach(function (b) {
      if (!visible(cam, view, b.x + b.w * 0.5, b.y + b.h * 0.5, 40)) return;
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(b.x + 7, b.y + 9, b.w, b.h);
      ctx.fillStyle = shade(b.roof, -18);
      ctx.fillRect(b.x, b.y + b.h - 2, b.w, 7);
      ctx.fillStyle = b.roof;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

      if (b.windows) {
        for (let i = 0; i < b.windows.length; i++) {
          const w = b.windows[i];
          if (!w.lit) {
            ctx.fillStyle = "rgba(8,12,18,0.7)";
          } else if (w.neon) {
            ctx.fillStyle = (Math.sin(time * 3 + i) > 0.2) ? "#ff4fd8" : "#5ce1ff";
          } else {
            ctx.fillStyle = w.warm ? "rgba(255, 196, 110, 0.85)" : "rgba(150, 210, 255, 0.7)";
          }
          ctx.fillRect(b.x + w.x, b.y + w.y, 8, 8);
        }
      }

      if (b.neon) {
        ctx.fillStyle = "rgba(255, 70, 180, 0.8)";
        ctx.fillRect(b.x + 8, b.y + 4, Math.min(46, b.w - 16), 3);
        ctx.fillStyle = "rgba(92, 225, 255, 0.75)";
        ctx.fillRect(b.x + b.w - 28, b.y + b.h - 8, 18, 3);
      }

      if (b.landmark) {
        ctx.fillStyle = "rgba(244, 230, 190, 0.92)";
        ctx.font = "700 13px Rajdhani, sans-serif";
        ctx.fillText(b.name, b.x + 8, b.y - 8);
        if (b.kind === "hospital") {
          ctx.fillStyle = "#ff5d6c";
          ctx.fillRect(b.x + b.w * 0.5 - 3, b.y + 16, 6, 18);
          ctx.fillRect(b.x + b.w * 0.5 - 9, b.y + 22, 18, 6);
        }
        if (b.kind === "police") {
          ctx.fillStyle = Math.sin(time * 8) > 0 ? "#5ce1ff" : "#ff4d6d";
          ctx.fillRect(b.x + 12, b.y + 12, 10, 6);
        }
        if (b.kind === "plant") {
          ctx.fillStyle = "rgba(255, 170, 60, " + (0.4 + Math.sin(time * 3) * 0.2) + ")";
          ctx.fillRect(b.x + b.w - 22, b.y + 12, 10, 10);
        }
      }
    });
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt;
    let g = ((n >> 8) & 255) + amt;
    let b = (n & 255) + amt;
    r = DVZ.clamp(r, 0, 255);
    g = DVZ.clamp(g, 0, 255);
    b = DVZ.clamp(b, 0, 255);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function drawStreetlights(ctx, city, cam, view, time) {
    city.lights.forEach(function (L, i) {
      if (!visible(cam, view, L.x, L.y, 70)) return;
      const flicker = 0.82 + Math.sin(time * 2.2 + i) * 0.08;
      const spr = glowSprite(L.neon ? "neon" : "warm");
      const size = (L.neon ? 78 : 68) * flicker;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(spr, L.x - size * 0.5, L.y - size * 0.5, size, size);
      ctx.globalAlpha = 1;
      ctx.fillStyle = L.neon ? "#9af0ff" : "#ffd59a";
      ctx.fillRect(L.x - 1.5, L.y - 1.5, 3, 3);
    });
  }

  function drawCars(ctx, city, cam, view, time) {
    const roads = city.roads;
    for (let i = 0; i < 18; i++) {
      const road = roads[i % roads.length];
      let x;
      let y;
      if (road.axis === "v") {
        x = road.x + 22 + (i % 2) * 28;
        y = road.y + ((time * (38 + (i % 5) * 8) + i * 180) % Math.max(80, road.h));
      } else {
        y = road.y + 22 + (i % 2) * 28;
        x = road.x + ((time * (42 + (i % 4) * 7) + i * 210) % Math.max(80, road.w));
      }
      if (!visible(cam, view, x, y, 20)) continue;
      ctx.fillStyle = i % 3 === 0 ? "rgba(255, 210, 120, 0.9)" : "rgba(180, 220, 255, 0.85)";
      ctx.fillRect(x, y, road.axis === "v" ? 6 : 12, road.axis === "v" ? 12 : 6);
    }
  }

  function drawSearchlights(ctx, city, time) {
    city.searchlights.forEach(function (s) {
      const ang = s.angle + time * s.speed;
      const x2 = s.x + Math.cos(ang) * s.reach;
      const y2 = s.y + Math.sin(ang) * s.reach;
      const x3 = s.x + Math.cos(ang + 0.18) * s.reach;
      const y3 = s.y + Math.sin(ang + 0.18) * s.reach;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawObjectives(ctx, state, cam, view) {
    state.objectives.forEach(function (o) {
      if (!visible(cam, view, o.x, o.y, 40)) return;
      const color =
        o.type === "vault" ? "#f4d27a" :
        o.type === "beacon" ? "#ff4d6d" :
        o.type === "zone" ? (o.owner === "zlo" ? "#ff4d6d" : o.owner === "dobro" ? "#5ce1ff" : "#d7dde8") :
        "#c084fc";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r + Math.sin(state.time * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (o.progress > 0) {
        ctx.strokeStyle = "#fff";
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r + 6, -Math.PI / 2, -Math.PI / 2 + o.progress * Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#f4efe2";
      ctx.font = "600 11px Rajdhani, sans-serif";
      ctx.fillText(o.name, o.x - 22, o.y - o.r - 8);
    });
  }

  function drawFx(ctx, state) {
    state.smokes.forEach(function (s) {
      ctx.fillStyle = "rgba(160,140,190," + Math.min(0.35, s.life * 0.12) + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    state.pulses.forEach(function (p) {
      ctx.strokeStyle = "rgba(92,225,255," + Math.max(0, p.life * 1.6) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
    });
    state.particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 3, 3);
      ctx.globalAlpha = 1;
    });
  }

  function drawActors(ctx, state) {
    state.actors.forEach(function (a) {
      if (a.captured) return;
      const team = DVZ.TEAMS[a.team];
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(a.x + 3, a.y + 8, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (a.smokeT > 0) {
        ctx.fillStyle = "rgba(180,160,210,0.25)";
        ctx.beginPath();
        ctx.arc(a.x, a.y, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.isPlayer ? 12 : 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0b1018";
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = a.isPlayer ? team.accent : "rgba(255,255,255,0.35)";
      ctx.lineWidth = a.isPlayer ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.isPlayer ? 15 : 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = team.accent;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + Math.cos(a.angle) * 16, a.y + Math.sin(a.angle) * 16);
      ctx.stroke();

      if (a.stunT > 0) {
        ctx.strokeStyle = "#f4d27a";
        ctx.beginPath();
        ctx.arc(a.x, a.y, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (a.capture > 0) {
        ctx.strokeStyle = "#5ce1ff";
        ctx.beginPath();
        ctx.arc(a.x, a.y, 20, -Math.PI / 2, -Math.PI / 2 + a.capture * Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(244,239,226,0.85)";
      ctx.font = "600 10px Rajdhani, sans-serif";
      ctx.fillText(a.name, a.x - 10, a.y - 18);
    });
  }

  function drawPing(ctx, ping) {
    ctx.strokeStyle = "rgba(244,210,122,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ping.x, ping.y, 16 + (1.6 - ping.t) * 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawVignette(ctx, view) {
    const g = ctx.createRadialGradient(view.w * 0.5, view.h * 0.5, view.h * 0.2, view.w * 0.5, view.h * 0.5, view.h * 0.78);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  function drawRain(ctx, view, time) {
    ctx.strokeStyle = "rgba(170,200,230,0.08)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 36; i++) {
      const x = ((i * 97 + time * 80) % (view.w + 40)) - 20;
      const y = ((i * 53 + time * 220) % (view.h + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12);
      ctx.stroke();
    }
  }

  function drawMinimap(ctx, view, state, cam) {
    const mw = Math.min(168, view.w * 0.28);
    const mh = mw * (WORLD.h / WORLD.w);
    const mx = view.w - mw - 14;
    const my = 14;
    ctx.fillStyle = "rgba(6,10,16,0.78)";
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = "rgba(244,210,122,0.35)";
    ctx.strokeRect(mx, my, mw, mh);

    const sx = mw / WORLD.w;
    const sy = mh / WORLD.h;
    DVZ.DISTRICTS.forEach(function (d) {
      ctx.fillStyle = d.tint;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(mx + d.x * sx, my + d.y * sy, d.w * sx, d.h * sy);
      ctx.globalAlpha = 1;
    });
    ctx.fillStyle = "#0a2230";
    state.city.waters.forEach(function (w) {
      ctx.fillRect(mx + w.x * sx, my + w.y * sy, w.w * sx, Math.max(2, w.h * sy));
    });
    state.objectives.forEach(function (o) {
      ctx.fillStyle = o.type === "beacon" ? "#ff4d6d" : o.type === "vault" ? "#f4d27a" : "#c084fc";
      ctx.fillRect(mx + o.x * sx - 1.5, my + o.y * sy - 1.5, 3, 3);
    });
    state.actors.forEach(function (a) {
      if (a.captured) return;
      ctx.fillStyle = DVZ.TEAMS[a.team].color;
      const r = a.isPlayer ? 3 : 2;
      ctx.beginPath();
      ctx.arc(mx + a.x * sx, my + a.y * sy, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, view.w * sx, view.h * sy);

    state._minimap = { x: mx, y: my, w: mw, h: mh, sx: sx, sy: sy };
  }

  function drawOffscreenMarkers(ctx, view, state, cam) {
    if (state.phase !== "play") return;
    state.objectives.forEach(function (o) {
      const sx = o.x - cam.x;
      const sy = o.y - cam.y;
      if (sx >= 20 && sy >= 20 && sx <= view.w - 20 && sy <= view.h - 20) return;
      const cx = view.w * 0.5;
      const cy = view.h * 0.5;
      const ang = Math.atan2(sy - cy, sx - cx);
      const px = DVZ.clamp(cx + Math.cos(ang) * (view.w * 0.42), 24, view.w - 24);
      const py = DVZ.clamp(cy + Math.sin(ang) * (view.h * 0.38), 48, view.h - 48);
      ctx.fillStyle = o.type === "beacon" ? "#ff4d6d" : "#f4d27a";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function minimapHit(state, x, y) {
    const m = state._minimap;
    if (!m) return null;
    if (x < m.x || y < m.y || x > m.x + m.w || y > m.y + m.h) return null;
    return { x: (x - m.x) / m.sx, y: (y - m.y) / m.sy };
  }

  DVZ.Render = { draw: draw, minimapHit: minimapHit, camOrigin: camOrigin, viewSize: viewSize };
})(window);
