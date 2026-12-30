// Sculpted 3D Vehicle, Vegetation, Landmark, Biome Architecture & Gantry Builders (Three.js r170)
// Convention: local -Z = forward, +X = right, +Y = up, tire bottoms sit precisely at y = 0.
// Zero external CDN imports. Repeated biome props use merged BufferGeometries + THREE.InstancedMesh.

const _assetCache = new WeakMap();

function markShared(obj) {
  if (!obj) return obj;
  obj.userData = { ...(obj.userData || {}), shared: true };
  return obj;
}

function getCache(THREE) {
  let c = _assetCache.get(THREE);
  if (!c) {
    c = {
      sharedTex: {},
      traffic: null,
      props: null,
      chevronTex: {},
      gantryShared: null,
    };
    _assetCache.set(THREE, c);
  }
  return c;
}

// Pure-Three.js non-indexed geometry merger (aligns position, normal, uv across primitives)
export function mergeGeometries(THREE, geometries) {
  const valid = geometries.filter(Boolean);
  if (valid.length === 0) return markShared(new THREE.BufferGeometry());

  const clones = [];
  let totalVerts = 0;

  for (const g of valid) {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.getAttribute('normal')) ni.computeVertexNormals();
    const pos = ni.getAttribute('position');
    if (!pos) {
      ni.dispose();
      continue;
    }
    if (!ni.getAttribute('uv')) {
      ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }
    totalVerts += pos.count;
    clones.push(ni);
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const uvOut = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of clones) {
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    posOut.set(pos.array, vOffset * 3);
    normOut.set(norm.array, vOffset * 3);
    uvOut.set(uv.array, vOffset * 2);
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvOut, 2));
  return markShared(merged);
}

// Build a group of InstancedMesh layers from a shared prop template & array of placement transforms
export function buildInstancedPropLayers(THREE, layers, transforms) {
  const group = new THREE.Group();
  if (!layers || !layers.length || !transforms || !transforms.length) return group;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const count = transforms.length;

  for (const layer of layers) {
    const inst = new THREE.InstancedMesh(layer.geometry, layer.material, count);
    inst.castShadow = Boolean(layer.castShadow);
    inst.receiveShadow = Boolean(layer.receiveShadow);
    // CRITICAL: disable frustum culling so 2km stages never drop instanced roadside props!
    inst.frustumCulled = false;

    const useCol = Boolean(layer.useInstanceColor);
    for (let i = 0; i < count; i++) {
      const t = transforms[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
      dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (useCol) {
        tmpColor.setHex(t.color ?? 0xffffff);
        inst.setColorAt(i, tmpColor);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (useCol && inst.instanceColor) {
      inst.instanceColor.needsUpdate = true;
    }
    group.add(inst);
  }
  return group;
}

// ==================== PROCEDURAL HELPER TEXTURES (SHARED) ====================
function getHelperTextures(THREE) {
  const cache = getCache(THREE);
  if (cache.sharedTex.ready) return cache.sharedTex;

  const makeTex = (w, h, draw, { repeat = false, srgb = true } = {}) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    if (srgb && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    } else {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    tex.needsUpdate = true;
    return markShared(tex);
  };

  // F40 perforated honeycomb black rear fascia mesh
  const rearMesh = makeTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#090a0e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b1e28';
    for (let y = 2; y < h; y += 6) {
      const off = ((y / 6) | 0) % 2 === 0 ? 0 : 3;
      for (let x = off; x < w; x += 6) {
        ctx.fillRect(x, y, 3.2, 2.6);
      }
    }
  }, { repeat: true });
  rearMesh.repeat.set(4, 1);

  // Radial striped coastal beach umbrella canopy (grayscale-friendly tint mask for instanceColor!)
  const umbrellaStripe = makeTex(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, w * 0.52, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#e6dfd3';
      ctx.fill();
    }
    // Slight dark scalloped rim shading
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Neutral white/gray striped umbrella alpha? Wait: tinting alternating stripes cleanly via UV
  const umbrellaCanopy = makeTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b4b4b4';
    for (let i = 0; i < 8; i += 2) {
      ctx.fillRect((i / 8) * w, 0, w / 8, h);
    }
    // Crisp dark seam between panels
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    for (let i = 0; i < 8; i++) {
      ctx.fillRect((i / 8) * w, 0, 1.5, h);
    }
  }, { repeat: true });

  // Soft additive warm sunbeam / god-ray shaft texture
  const sunbeam = makeTex(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const gx = ctx.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0.0, 'rgba(255,220,145,0)');
    gx.addColorStop(0.28, 'rgba(255,220,145,0.45)');
    gx.addColorStop(0.5, 'rgba(255,244,200,0.92)');
    gx.addColorStop(0.72, 'rgba(255,220,145,0.45)');
    gx.addColorStop(1.0, 'rgba(255,220,145,0)');
    ctx.fillStyle = gx;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gy = ctx.createLinearGradient(0, 0, 0, h);
    gy.addColorStop(0.0, 'rgba(255,255,255,0)');
    gy.addColorStop(0.18, 'rgba(255,255,255,0.85)');
    gy.addColorStop(0.62, 'rgba(255,255,255,0.45)');
    gy.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = gy;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });

  // 1980s Sunset Strip lit skyscraper window grid + matching emissive mask
  const towerAlbedo = makeTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#18192b';
    ctx.fillRect(0, 0, w, h);
    let seed = 8601;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let y = 18; y < h - 18; y += 20) {
      for (let x = 14; x < w - 14; x += 22) {
        const lit = rnd();
        if (lit > 0.36) {
          ctx.fillStyle = lit > 0.80 ? '#74f7ff' : lit > 0.64 ? '#ff7ad9' : '#ffd878';
          ctx.fillRect(x, y, 13, 10);
        } else {
          ctx.fillStyle = '#242946';
          ctx.fillRect(x, y, 13, 10);
        }
      }
    }
    // Neon rooftop trim band
    ctx.fillStyle = '#ff4d9e';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillStyle = '#22f2e8';
    ctx.fillRect(0, 32, w, 5);
  });

  const towerEmissive = makeTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    let seed = 8601;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let y = 18; y < h - 18; y += 20) {
      for (let x = 14; x < w - 14; x += 22) {
        const lit = rnd();
        if (lit > 0.36) {
          ctx.fillStyle = lit > 0.80 ? '#6ef7ff' : lit > 0.64 ? '#ff5fd2' : '#ffd068';
          ctx.fillRect(x, y, 13, 10);
        }
      }
    }
    ctx.fillStyle = '#ff4d9e';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillStyle = '#22f2e8';
    ctx.fillRect(0, 32, w, 5);
  });

  // High-contrast 1024×256 emissive fork highway sign helper (handles full stage names cleanly)
  const makeForkCanvasTex = (leftLabel, rightLabel) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d');
    const em = document.createElement('canvas');
    em.width = 1024;
    em.height = 256;
    const ectx = em.getContext('2d');

    const drawSign = (tCtx, isEmissive) => {
      // Highway green left, sunset coral right
      tCtx.fillStyle = isEmissive ? '#0b4728' : '#0f7e43';
      tCtx.fillRect(0, 0, 506, 256);
      tCtx.fillStyle = isEmissive ? '#6a1914' : '#d63829';
      tCtx.fillRect(518, 0, 506, 256);
      tCtx.fillStyle = isEmissive ? '#000000' : '#18222e';
      tCtx.fillRect(506, 0, 12, 256);

      // Reflective white outer frame
      tCtx.strokeStyle = isEmissive ? '#b8d8c8' : '#fffaf0';
      tCtx.lineWidth = 10;
      tCtx.strokeRect(10, 10, 486, 236);
      tCtx.strokeRect(528, 10, 486, 236);

      tCtx.textAlign = 'center';
      tCtx.textBaseline = 'middle';

      // Left route arrow + text
      tCtx.fillStyle = '#ffd454';
      tCtx.font = '900 84px system-ui, sans-serif';
      tCtx.fillText('←', 68, 128);
      tCtx.fillStyle = '#fffaf0';
      tCtx.font = '800 26px system-ui, sans-serif';
      tCtx.fillText('LEFT ROUTE', 292, 74, 340);
      tCtx.font = '900 50px "Arial Black", Impact, system-ui, sans-serif';
      tCtx.fillText(leftLabel.toUpperCase(), 292, 148, 355);

      // Right route arrow + text
      tCtx.fillStyle = '#ffd454';
      tCtx.font = '900 84px system-ui, sans-serif';
      tCtx.fillText('→', 956, 128);
      tCtx.fillStyle = '#fffaf0';
      tCtx.font = '800 26px system-ui, sans-serif';
      tCtx.fillText('RIGHT ROUTE', 732, 74, 340);
      tCtx.font = '900 50px "Arial Black", Impact, system-ui, sans-serif';
      tCtx.fillText(rightLabel.toUpperCase(), 732, 148, 355);
    };

    drawSign(ctx, false);
    drawSign(ectx, true);

    const map = new THREE.CanvasTexture(c);
    const emMap = new THREE.CanvasTexture(em);
    if (THREE.SRGBColorSpace) {
      map.colorSpace = THREE.SRGBColorSpace;
      emMap.colorSpace = THREE.SRGBColorSpace;
    }
    map.userData = { shared: false };
    emMap.userData = { shared: false };
    map.needsUpdate = true;
    emMap.needsUpdate = true;
    return { map, emMap };
  };

  cache.sharedTex = {
    ready: true,
    rearMesh,
    umbrellaStripe,
    umbrellaCanopy,
    sunbeam,
    towerAlbedo,
    towerEmissive,
    makeForkCanvasTex,
  };
  return cache.sharedTex;
}

// ==================== DEEP-DISH 5-STAR ALLOY WHEELS ====================
function createF40Wheel(THREE, radius = 0.34, width = 0.28, rimColor = 0xe2e8f0, hasCaliper = true, sharedMats = null) {
  const g = new THREE.Group();

  const tireMat = sharedMats?.tireMat || new THREE.MeshStandardMaterial({
    color: 0x13161d,
    roughness: 0.88,
    metalness: 0.06,
  });
  const rimMat = sharedMats?.rimMat || new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: 0.90,
    roughness: 0.18,
  });
  const lipMat = sharedMats?.lipMat || new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.95,
    roughness: 0.11,
  });
  const dishMat = sharedMats?.dishMat || new THREE.MeshStandardMaterial({
    color: 0x191d26,
    roughness: 0.58,
    metalness: 0.55,
  });
  const discMat = sharedMats?.discMat || new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.82,
    roughness: 0.34,
  });

  // Main low-profile radial tire with subtle sidewall shoulder
  const tireGeo = sharedMats?.getTireGeo
    ? sharedMats.getTireGeo(radius, width)
    : (() => {
        const tg = new THREE.CylinderGeometry(radius, radius, width, 24);
        tg.rotateZ(Math.PI / 2);
        return tg;
      })();
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  g.add(tire);

  // Outer stepped deep-dish chrome barrel lip
  const rimRingGeo = new THREE.TorusGeometry(radius * 0.67, radius * 0.055, 8, 22);
  rimRingGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(rimRingGeo, lipMat);
    lip.position.x = side * (width * 0.48);
    g.add(lip);
  }

  // Dark recessed wheel barrel
  const barrelGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.92, 18);
  barrelGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(barrelGeo, dishMat));

  // Cross-drilled silver brake rotor disc inside the dish
  const discGeo = new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, width * 0.24, 16);
  discGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(discGeo, discMat));

  // Iconic F40 recessed 5-star Speedline alloy spokes (slightly inset for authentic deep-dish!)
  const spokeGeo = new THREE.BoxGeometry(width * 0.20, radius * 0.62, radius * 0.14);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.set(
        side * (width * 0.34),
        Math.cos(a) * radius * 0.32,
        Math.sin(a) * radius * 0.32
      );
      sp.rotation.x = a;
      g.add(sp);
    }
  }

  // Center-lock anodized gold/silver nut
  const capGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.17, width + 0.025, 12);
  capGeo.rotateZ(Math.PI / 2);
  const capMat = sharedMats?.capMat || new THREE.MeshStandardMaterial({
    color: 0xf0be32,
    metalness: 0.85,
    roughness: 0.20,
  });
  g.add(new THREE.Mesh(capGeo, capMat));

  if (hasCaliper) {
    const calGeo = new THREE.BoxGeometry(width * 0.38, radius * 0.32, radius * 0.24);
    const cal = new THREE.Mesh(
      calGeo,
      new THREE.MeshStandardMaterial({ color: 0xd91620, roughness: 0.32, metalness: 0.35 })
    );
    cal.position.set(0, radius * 0.22, -radius * 0.24);
    g.add(cal);
  }

  return g;
}

function createContactShadow(THREE, textures, width, length, opacity = 0.68, matOverride = null) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = matOverride || new THREE.MeshBasicMaterial({
    color: 0x04060c,
    map: textures.glow,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.028;
  return mesh;
}

// ============================================================================
// HERO PLAYER CAR: 1987 Ferrari F40 Supercar (Phase 3 Anchor Contract Ready!)
// ============================================================================
/**
 * Shared smooth closed 3D multi-station lofted automotive shell builder (front -Z -> rear +Z)
 * with verified outward vertex normals for seamless organic bodywork & glass canopies.
 */
function buildLoftedCarShell(THREE, stations) {
  const ringPts = stations[0].pts.length;
  const positions = [];
  const indices = [];
  for (let k = 0; k < stations.length; k++) {
    const st = stations[k];
    for (let j = 0; j < ringPts; j++) {
      positions.push(st.pts[j][0], st.pts[j][1], st.z);
    }
  }
  for (let k = 0; k < stations.length - 1; k++) {
    const baseA = k * ringPts;
    const baseB = (k + 1) * ringPts;
    for (let j = 0; j < ringPts; j++) {
      const jn = (j + 1) % ringPts;
      const a = baseA + j;
      const b = baseA + jn;
      const c = baseB + jn;
      const d = baseB + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  // Front cap (facing -Z)
  const cFrontIdx = positions.length / 3;
  const s0 = stations[0];
  let cy0 = 0;
  for (let j = 0; j < ringPts; j++) cy0 += s0.pts[j][1];
  positions.push(0, cy0 / ringPts, s0.z - 0.015);
  for (let j = 0; j < ringPts; j++) {
    const jn = (j + 1) % ringPts;
    indices.push(cFrontIdx, jn, j);
  }
  // Rear cap (facing +Z)
  const cRearIdx = positions.length / 3;
  const sLast = stations[stations.length - 1];
  const baseLast = (stations.length - 1) * ringPts;
  let cyL = 0;
  for (let j = 0; j < ringPts; j++) cyL += sLast.pts[j][1];
  positions.push(0, cyL / ringPts, sLast.z + 0.015);
  for (let j = 0; j < ringPts; j++) {
    const jn = (j + 1) % ringPts;
    indices.push(cRearIdx, baseLast + j, baseLast + jn);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Symmetrical 12-point rounded automotive body cross-section (bottom -> right -> top -> left).
 * Optional centerOffset lifts (+) for a hood power-bulge or dips (-) for 911-style sculpted fender barrels.
 */
function makeCarBodyRing(yBot, yMid, yBelt, yTop, wBot, wMid, wShoulder, wTop, centerOffset = 0) {
  return [
    [0, yBot],
    [wBot, yBot + 0.03],
    [wMid, yMid],
    [wShoulder, yBelt - 0.04],
    [wTop, yBelt + 0.015],
    [wTop * 0.54, yTop - 0.008 + centerOffset * 0.45],
    [0, yTop + centerOffset],
    [-wTop * 0.54, yTop - 0.008 + centerOffset * 0.45],
    [-wTop, yBelt + 0.015],
    [-wShoulder, yBelt - 0.04],
    [-wMid, yMid],
    [-wBot, yBot + 0.03],
  ];
}

/**
 * Symmetrical 10-point curved teardrop glass/roof canopy cross-section.
 */
function makeCarCanopyRing(yBase, yMid, yPeak, wBase, wMid, wTop) {
  return [
    [0, yBase - 0.02],
    [wBase, yBase],
    [wMid, yMid],
    [wTop, yPeak - 0.028],
    [wTop * 0.52, yPeak - 0.006],
    [0, yPeak],
    [-wTop * 0.52, yPeak - 0.006],
    [-wTop, yPeak - 0.028],
    [-wMid, yMid],
    [-wBase, yBase],
  ];
}

export function createPlayerCar(THREE, textures) {
  const helperTex = getHelperTextures(THREE);
  const group = new THREE.Group();
  group.name = 'playerF40';

  // Sprung chassis group separated cleanly from wheel pivots so Phase 3 suspension keeps tires planted!
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'bodyGroup';
  group.add(bodyGroup);

  // Soft grounded contact shadow staying flat on the road plane
  group.add(createContactShadow(THREE, textures, 2.58, 5.10, 0.78));

  // Gloss Rosso Corsa clearcoat paint (balanced metalness + envMapIntensity to catch vibrant Phase 1 sunset!)
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xe61418,
    metalness: 0.16,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.15,
    emissive: 0x1c0100,
    emissiveIntensity: 0.14,
  });

  const blackTrimMat = new THREE.MeshStandardMaterial({
    color: 0x111319,
    roughness: 0.78,
    metalness: 0.18,
  });
  const beltlineMat = new THREE.MeshStandardMaterial({
    color: 0x101217,
    roughness: 0.62,
    metalness: 0.22,
  });
  const rearMeshMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: helperTex.rearMesh,
    roughness: 0.86,
    metalness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f6,
    metalness: 0.96,
    roughness: 0.10,
    envMapIntensity: 1.35,
  });
  const sootMat = new THREE.MeshStandardMaterial({
    color: 0x0a0b0e,
    roughness: 0.96,
    metalness: 0.04,
  });
  const engineBlockMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f38,
    metalness: 0.72,
    roughness: 0.42,
  });
  const plenumMat = new THREE.MeshStandardMaterial({
    color: 0xb81a1e,
    roughness: 0.52,
    metalness: 0.25,
  });
  const intercoolerMat = new THREE.MeshStandardMaterial({
    color: 0xc2cad6,
    metalness: 0.84,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x09111c,
    metalness: 0.22,
    roughness: 0.05,
    transparent: true,
    opacity: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.65,
  });
  const lexanMat = new THREE.MeshPhysicalMaterial({
    color: 0x17181f,
    metalness: 0.12,
    roughness: 0.09,
    transparent: true,
    opacity: 0.54,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.20,
    side: THREE.DoubleSide,
  });

  // 1. Sculpted Organic Multi-Station Lofted Pininfarina F40 Wedge Body (razor nose -> tucked waist -> wide rear haunches!)
  const f40BodyStations = [
    // Ultra-low razor F40 front nose tip
    { z: -2.23, pts: makeCarBodyRing(0.19, 0.28, 0.36, 0.38, 0.74, 0.85, 0.82, 0.72, -0.015) },
    // Sweeping front nose & headlight brow
    { z: -1.96, pts: makeCarBodyRing(0.19, 0.34, 0.49, 0.51, 0.84, 0.94, 0.91, 0.80, -0.02) },
    // Sculpted front fender crest over front wheels
    { z: -1.34, pts: makeCarBodyRing(0.19, 0.43, 0.66, 0.67, 0.88, 0.985, 0.955, 0.84, -0.025) },
    // Windshield cowl base
    { z: -0.84, pts: makeCarBodyRing(0.19, 0.46, 0.76, 0.77, 0.87, 0.96, 0.935, 0.83, -0.01) },
    // Tucked mid-door waist with NACA ducts
    { z: -0.10, pts: makeCarBodyRing(0.19, 0.48, 0.80, 0.81, 0.86, 0.955, 0.935, 0.83, 0) },
    // Rising dramatic F40 wide rear haunches
    { z: 0.62,  pts: makeCarBodyRing(0.20, 0.52, 0.85, 0.855, 0.90, 1.025, 1.005, 0.89, -0.03) },
    // Peak rear haunch width over fat rear tires
    { z: 1.32,  pts: makeCarBodyRing(0.21, 0.55, 0.86, 0.86, 0.92, 1.04, 1.015, 0.90, -0.04) },
    // Rear engine deck & wing root
    { z: 1.88,  pts: makeCarBodyRing(0.23, 0.56, 0.84, 0.85, 0.91, 1.02, 0.995, 0.89, -0.03) },
    // Crisp Pininfarina rear transom edge
    { z: 2.15,  pts: makeCarBodyRing(0.25, 0.54, 0.79, 0.82, 0.89, 0.99, 0.97, 0.86, -0.02) },
  ];
  const mainBody = new THREE.Mesh(buildLoftedCarShell(THREE, f40BodyStations), paintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // Continuous black horizontal F40 beltline groove, sculpted wheel-well arch liners, NACA ducts & aero mirrors
  for (const side of [-1, 1]) {
    const beltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.85, 0.35, -2.18),
      new THREE.Vector3(side * 0.985, 0.45, -1.34),
      new THREE.Vector3(side * 0.96, 0.49, -0.10),
      new THREE.Vector3(side * 1.04, 0.53, 1.32),
      new THREE.Vector3(side * 0.995, 0.54, 2.13),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(beltCurve, 24, 0.020, 6, false), beltlineMat));

    // Wheel-well dark arch liners (tucks wheels cleanly into rounded F40 fenders)
    const fArch = new THREE.TorusGeometry(0.355, 0.045, 8, 18, Math.PI);
    fArch.rotateY(Math.PI * 0.5);
    const fArchM = new THREE.Mesh(fArch, blackTrimMat);
    fArchM.position.set(side * 0.94, 0.33, -1.29);
    bodyGroup.add(fArchM);
    const rArch = new THREE.TorusGeometry(0.38, 0.050, 8, 18, Math.PI);
    rArch.rotateY(Math.PI * 0.5);
    const rArchM = new THREE.Mesh(rArch, blackTrimMat);
    rArchM.position.set(side * 0.99, 0.355, 1.27);
    bodyGroup.add(rArchM);

    // Side skirt rocker panel
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 1.98), blackTrimMat);
    skirt.position.set(side * 0.91, 0.21, 0.0);
    bodyGroup.add(skirt);

    // Recessed dual side NACA ducts (lower door cooling duct + upper rear haunch intercooler scoop)
    const lowerDuct = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.66), blackTrimMat);
    lowerDuct.position.set(side * 0.965, 0.38, 0.18);
    bodyGroup.add(lowerDuct);

    const upperNaca = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.58), blackTrimMat);
    upperNaca.position.set(side * 0.995, 0.67, 0.48);
    upperNaca.rotation.x = 0.08;
    bodyGroup.add(upperNaca);

    // Sculpted body-colored aero lip framing upper NACA scoop
    const nacaLip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.030, 0.54), paintMat);
    nacaLip.position.set(side * 1.03, 0.745, 0.48);
    bodyGroup.add(nacaLip);

    // Low aerodynamic Pininfarina side wing mirrors mounted near A-pillar
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.05), paintMat);
    stalk.position.set(side * 0.91, 0.85, -0.52);
    bodyGroup.add(stalk);
    const mirrorHousing = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), paintMat);
    mirrorHousing.scale.set(1.25, 0.62, 0.90);
    mirrorHousing.position.set(side * 1.03, 0.88, -0.50);
    bodyGroup.add(mirrorHousing);
  }

  // Front black beltline wrap, splitter, radiator intake, Ferrari badge, pop-up headlight seams & hood NACA ducts
  const frontBelt = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.042, 0.05), beltlineMat);
  frontBelt.position.set(0, 0.35, -2.235);
  bodyGroup.add(frontBelt);

  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.045, 0.22), blackTrimMat);
  frontSplitter.position.set(0, 0.19, -2.14);
  bodyGroup.add(frontSplitter);

  const fGrille = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.13, 0.07), rearMeshMat);
  fGrille.position.set(0, 0.265, -2.23);
  bodyGroup.add(fGrille);

  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.10, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xfad23c, metalness: 0.78, roughness: 0.18 })
  );
  badge.position.set(0, 0.43, -2.12);
  badge.rotation.x = -0.25;
  bodyGroup.add(badge);

  for (const hx of [-0.60, 0.60]) {
    // Retracted flush pop-up headlight panel outline on sloping hood
    const popSeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.26), blackTrimMat);
    popSeam.position.set(hx, 0.56, -1.68);
    popSeam.rotation.x = 0.23;
    bodyGroup.add(popSeam);
    const popLid = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.022, 0.225), paintMat);
    popLid.position.set(hx, 0.564, -1.68);
    popLid.rotation.x = 0.23;
    bodyGroup.add(popLid);

    // Clear glass lower driving/fog lamp units (always visible & lit)
    const fogLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.30, 0.082, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 1.25 })
    );
    fogLamp.position.set(hx, 0.35, -2.20);
    bodyGroup.add(fogLamp);

    // Twin recessed hood NACA ducts
    const hoodDuct = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.32), blackTrimMat);
    hoodDuct.position.set(hx * 0.58, 0.65, -1.26);
    hoodDuct.rotation.x = 0.22;
    bodyGroup.add(hoodDuct);
  }

  // 2. Seamless Sculpted Teardrop F40 Coupe Glass Canopy + Painted Curved Roof Cap + Twin Red Bucket Seats
  const f40GlassStations = [
    { z: -0.88, pts: makeCarCanopyRing(0.75, 0.78, 0.80, 0.76, 0.73, 0.66) },
    { z: -0.58, pts: makeCarCanopyRing(0.78, 0.94, 1.02, 0.78, 0.72, 0.61) },
    { z: -0.26, pts: makeCarCanopyRing(0.80, 1.03, 1.15, 0.79, 0.71, 0.60) },
    { z: 0.16,  pts: makeCarCanopyRing(0.81, 1.04, 1.155, 0.79, 0.71, 0.60) },
    { z: 0.50,  pts: makeCarCanopyRing(0.83, 1.01, 1.12, 0.79, 0.72, 0.62) },
    { z: 0.62,  pts: makeCarCanopyRing(0.84, 0.94, 1.04, 0.77, 0.72, 0.64) },
  ];
  bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, f40GlassStations), glassMat));

  // Sculpted painted Rosso Corsa curved roof cap hugging the upper coupe canopy cleanly
  const f40RoofStations = [
    { z: -0.34, pts: makeCarCanopyRing(1.07, 1.115, 1.155, 0.635, 0.61, 0.54) },
    { z: 0.08,  pts: makeCarCanopyRing(1.08, 1.13, 1.17, 0.64, 0.615, 0.55) },
    { z: 0.50,  pts: makeCarCanopyRing(1.06, 1.105, 1.145, 0.65, 0.625, 0.56) },
  ];
  const f40RoofMesh = new THREE.Mesh(buildLoftedCarShell(THREE, f40RoofStations), paintMat);
  f40RoofMesh.castShadow = true;
  bodyGroup.add(f40RoofMesh);

  // Dark cabin tub + twin red F40 bucket seats visible through tinted windows
  const cabinTub = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.22, 1.06), blackTrimMat);
  cabinTub.position.set(0, 0.74, 0.02);
  bodyGroup.add(cabinTub);
  const f40SeatMat = new THREE.MeshStandardMaterial({ color: 0xb81820, roughness: 0.72 });
  for (const sx of [-0.30, 0.30]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.14), f40SeatMat);
    seat.position.set(sx, 0.90, 0.22);
    seat.rotation.x = -0.18;
    bodyGroup.add(seat);
  }

  for (const side of [-1, 1]) {
    // Sleek curved Rosso Corsa A-pillar sweeping flush along the sculpted windshield edge
    const aCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.74, 0.77, -0.85),
      new THREE.Vector3(side * 0.69, 0.97, -0.58),
      new THREE.Vector3(side * 0.63, 1.12, -0.31),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(aCurve, 12, 0.026, 7, false), paintMat));

    // Classic F40 sliding-window horizontal black divider bar
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.020, 0.76), blackTrimMat);
    bar.position.set(side * 0.73, 0.92, 0.05);
    bodyGroup.add(bar);

    // Sweeping rear fastback flying-buttress C-pillars flowing cleanly from roof down to rear deck!
    const buttressShape = new THREE.Shape();
    buttressShape.moveTo(0, 0.27);
    buttressShape.lineTo(1.52, 0.0);
    buttressShape.lineTo(1.52, 0.065);
    buttressShape.lineTo(0.08, 0.33);
    buttressShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(buttressShape, { depth: 0.15, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2 });
    bGeo.rotateY(-Math.PI / 2);
    const buttress = new THREE.Mesh(bGeo, paintMat);
    buttress.position.set(side * 0.69 + 0.075, 0.83, 0.46);
    buttress.castShadow = true;
    bodyGroup.add(buttress);
  }

  // 3. Detailed Twin-Turbo V8 Engine Bay underneath smoked-translucent louvered Lexan decklid!
  const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 1.38), sootMat);
  bayFloor.position.set(0, 0.68, 1.24);
  bodyGroup.add(bayFloor);

  // Dark metallic V8 engine block
  const v8Block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.76), engineBlockMat);
  v8Block.position.set(0, 0.80, 1.18);
  bodyGroup.add(v8Block);

  // Twin Ferrari crinkle-red intake plenums & ribbed silver intercoolers flanking V8
  for (const side of [-1, 1]) {
    const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.66), plenumMat);
    plenum.position.set(side * 0.20, 0.94, 1.16);
    plenum.rotation.z = side * 0.14;
    bodyGroup.add(plenum);

    const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.38), intercoolerMat);
    intercooler.position.set(side * 0.44, 0.86, 1.34);
    bodyGroup.add(intercooler);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 8), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * 0.28, 0.88, 1.56);
    bodyGroup.add(pipe);
  }

  // Smoked translucent fastback rear Lexan cover (tilts cleanly from roof y=1.12 -> deck y=0.86)
  const decklid = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.56), lexanMat);
  decklid.position.set(0, 0.99, 1.25);
  decklid.rotation.x = -Math.PI / 2 + 0.165;
  bodyGroup.add(decklid);

  // Iconic horizontal heat-extraction louver slots along left/right edges of rear Lexan cover
  for (let l = 0; l < 6; l++) {
    const t = l / 5;
    const lz = 0.68 + t * 1.12;
    const ly = 1.09 - t * 0.19;
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.018, 0.055), blackTrimMat);
    louver.position.set(0, ly, lz);
    louver.rotation.x = 0.165;
    bodyGroup.add(louver);
  }

  // 4. SIGNATURE HERO REAR SILHOUETTE (Chase-Cam Focal Point!)
  // High-level fixed F40 rear wing with sweeping fender side uprights
  const uprightShape = new THREE.Shape();
  uprightShape.moveTo(0.0, 0.0);    // front fender root
  uprightShape.lineTo(0.58, 0.0);   // rear fender corner
  uprightShape.lineTo(0.68, 0.36);  // rear wing trailing tip
  uprightShape.lineTo(0.32, 0.36);  // rear wing leading edge
  uprightShape.closePath();

  const uprightGeo = new THREE.ExtrudeGeometry(uprightShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  uprightGeo.rotateY(-Math.PI / 2); // +X becomes +Z (rearward!)
  for (const side of [-1, 1]) {
    const upright = new THREE.Mesh(uprightGeo, paintMat);
    upright.position.set(side * 0.98 + 0.0375, 0.81, 1.56);
    upright.castShadow = true;
    bodyGroup.add(upright);
  }

  // Wide horizontal rear wing blade connecting both uprights
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.048, 0.36), paintMat);
  wingBlade.position.set(0, 1.165, 2.06);
  wingBlade.rotation.x = 0.06;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  // Full-width recessed black perforated mesh rear fascia
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.31, 0.08), rearMeshMat);
  rearFascia.position.set(0, 0.59, 2.18);
  bodyGroup.add(rearFascia);

  // Top & bottom thin red transom lip framing the black mesh fascia
  const topLip = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.06, 0.14), paintMat);
  topLip.position.set(0, 0.77, 2.16);
  bodyGroup.add(topLip);
  const botBumper = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.10, 0.18), paintMat);
  botBumper.position.set(0, 0.40, 2.16);
  bodyGroup.add(botBumper);

  // Quad circular glowing taillights + dark circular bezels + 4 additive brakeLightFlares!
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xff1414,
    emissiveIntensity: 1.45,
    roughness: 0.32,
  });
  const bezelMat = blackTrimMat;
  const bezelGeo = new THREE.TorusGeometry(0.105, 0.018, 8, 20);
  const lensGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 20);
  lensGeo.rotateX(Math.PI / 2);

  const brakeLightFlares = [];
  for (const lx of [-0.76, -0.50, 0.50, 0.76]) {
    const bezel = new THREE.Mesh(bezelGeo, bezelMat);
    bezel.position.set(lx, 0.59, 2.230);
    bodyGroup.add(bezel);

    const lens = new THREE.Mesh(lensGeo, brakeLightMat);
    lens.position.set(lx, 0.59, 2.222);
    bodyGroup.add(lens);

    const flareMat = new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xff2820,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.position.set(lx, 0.59, 2.30);
    flare.scale.set(0.46, 0.46, 1);
    bodyGroup.add(flare);
    brakeLightFlares.push(flare);
  }

  // Centered iconic `OUT 86` rear license plate cleanly between inner taillights
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.20),
    new THREE.MeshStandardMaterial({
      map: textures.makePlateTexture('OUT 86'),
      color: 0xe6e0d4,
      roughness: 0.65,
      metalness: 0.1,
    })
  );
  plate.position.set(0, 0.59, 2.238);
  bodyGroup.add(plate);

  // Sculpted matte-black rear diffuser with 4 vertical aero fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.21, 0.26), blackTrimMat);
  diffuser.position.set(0, 0.25, 2.10);
  bodyGroup.add(diffuser);
  for (const fx of [-0.66, -0.34, 0.34, 0.66]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.24), blackTrimMat);
    fin.position.set(fx, 0.24, 2.16);
    bodyGroup.add(fin);
  }

  // Iconic central triple round chrome exhaust tips (brushed stainless rim + pure soot bore!)
  const exhaustSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e2,
    metalness: 0.85,
    roughness: 0.25,
    envMapIntensity: 0.65,
  });
  const exhaustBoreMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const exOuterGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.24, 16);
  exOuterGeo.rotateX(Math.PI / 2);
  const exBoreGeo = new THREE.CylinderGeometry(0.041, 0.041, 0.06, 14);
  exBoreGeo.rotateX(Math.PI / 2);
  const exhaustXs = [-0.145, 0.0, 0.145];
  const exhaustAnchors = [];
  const flames = [];

  for (let i = 0; i < exhaustXs.length; i++) {
    const ex = exhaustXs[i];
    const outerPipe = new THREE.Mesh(exOuterGeo, exhaustSteelMat);
    outerPipe.position.set(ex, 0.27, 2.22);
    bodyGroup.add(outerPipe);

    const bore = new THREE.Mesh(exBoreGeo, exhaustBoreMat);
    bore.position.set(ex, 0.27, 2.315);
    bodyGroup.add(bore);

    // Phase 3 exact nozzle exit socket
    const anchor = new THREE.Object3D();
    anchor.name = i === 0 ? 'exhaustLeft' : i === 1 ? 'exhaustCenter' : 'exhaustRight';
    anchor.position.set(ex, 0.27, 2.34);
    bodyGroup.add(anchor);
    exhaustAnchors.push(anchor);

    // Additive boost flame cone attached at exact exhaust nozzle
    const fGroup = new THREE.Group();
    const oGeo = new THREE.ConeGeometry(0.072, 0.72, 8);
    oGeo.rotateX(Math.PI / 2);
    oGeo.translate(0, 0, 0.36);
    const outerF = new THREE.Mesh(
      oGeo,
      new THREE.MeshBasicMaterial({
        color: 0x22d5ff,
        transparent: true,
        opacity: 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const cGeo = new THREE.ConeGeometry(0.044, 0.44, 8);
    cGeo.rotateX(Math.PI / 2);
    cGeo.translate(0, 0, 0.22);
    const coreF = new THREE.Mesh(
      cGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff2a6,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    fGroup.add(outerF, coreF);
    fGroup.visible = false;
    anchor.add(fGroup);
    flames.push(fGroup);
  }

  const [exhaustLeft, exhaustCenter, exhaustRight] = exhaustAnchors;

  // Phase 3 rear diffuser scrape-spark lip socket
  const diffuserEdge = new THREE.Object3D();
  diffuserEdge.name = 'diffuserEdge';
  diffuserEdge.position.set(0, 0.16, 2.22);
  bodyGroup.add(diffuserEdge);

  // 5. Four Articulated Deep-Dish 5-Star Alloy Wheels (bottoms cleanly at y = 0!)
  const frontR = 0.34;
  const rearR = 0.36;

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-0.92, frontR, -1.26);
  const flWheel = createF40Wheel(THREE, frontR, 0.27);
  frontLeftPivot.add(flWheel);
  group.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(0.92, frontR, -1.26);
  const frWheel = createF40Wheel(THREE, frontR, 0.27);
  frontRightPivot.add(frWheel);
  group.add(frontRightPivot);

  const rlWheel = createF40Wheel(THREE, rearR, 0.36);
  rlWheel.position.set(-0.95, rearR, 1.22);
  group.add(rlWheel);

  const rrWheel = createF40Wheel(THREE, rearR, 0.36);
  rrWheel.position.set(0.95, rearR, 1.22);
  group.add(rrWheel);

  // Phase 3 exact road-plane tire contact anchors (attached to root group so they stay planted on the asphalt!)
  const frontLeftContact = new THREE.Object3D();
  frontLeftContact.name = 'frontLeftContact';
  frontLeftContact.position.set(-0.92, 0.02, -1.26);
  group.add(frontLeftContact);

  const frontRightContact = new THREE.Object3D();
  frontRightContact.name = 'frontRightContact';
  frontRightContact.position.set(0.92, 0.02, -1.26);
  group.add(frontRightContact);

  const rearLeftContact = new THREE.Object3D();
  rearLeftContact.name = 'rearLeftContact';
  rearLeftContact.position.set(-0.95, 0.02, 1.22);
  group.add(rearLeftContact);

  const rearRightContact = new THREE.Object3D();
  rearRightContact.name = 'rearRightContact';
  rearRightContact.position.set(0.95, 0.02, 1.22);
  group.add(rearRightContact);

  const frontWheels = [flWheel, frWheel];
  const rearWheels = [rlWheel, rrWheel];
  const wheels = [flWheel, frWheel, rlWheel, rrWheel];

  const update = (dt, state) => {
    const {
      speed = 0,
      steer = 0,
      braking = false,
      boosting = false,
      drifting = false,
      driftDir = 0,
      pitch = 0,
      time = 0,
      damageFlash = 0,
      accelFactor = 0,
    } = state;

    const speedRatio = Math.min(1.3, speed / 82);

    // Wheel spin (forward = -Z -> negative X rotation rolls forward!)
    const fSpin = -(speed / frontR) * dt;
    const rSpin = -(speed / rearR) * dt;
    for (const w of frontWheels) w.rotation.x += fSpin;
    for (const w of rearWheels) w.rotation.x += rSpin;

    // Physical front-wheel steer angle (visibly counter-steers into OutRun powerslides!)
    const targetFrontYaw = drifting
      ? driftDir * 0.52 - steer * 0.10
      : -steer * 0.42;
    frontLeftPivot.rotation.y += (targetFrontYaw - frontLeftPivot.rotation.y) * Math.min(1, dt * 14);
    frontRightPivot.rotation.y += (targetFrontYaw - frontRightPivot.rotation.y) * Math.min(1, dt * 14);

    // Dynamic sprung bodyGroup roll & pitch (wheels remain planted on y = 0!)
    const rollTarget = steer * 0.072 + (drifting ? driftDir * 0.088 : 0);
    const pitchTarget = (braking ? -0.042 : accelFactor * 0.022) + pitch * 0.14;
    bodyGroup.rotation.z += (rollTarget - bodyGroup.rotation.z) * Math.min(1, dt * 10);
    bodyGroup.rotation.x += (pitchTarget - bodyGroup.rotation.x) * Math.min(1, dt * 9);
    bodyGroup.position.y = Math.sin(time * (14 + speedRatio * 18)) * (speed > 6 ? 0.007 : 0.0);

    // Enhanced quad circular taillight glow, additive brakeLightFlares & rear asphalt crimson reflection
    const glowInt = braking ? 5.2 : boosting ? 3.1 : 2.1;
    brakeLightMat.emissiveIntensity = glowInt;
    const hOpacity = braking ? 1.0 : boosting ? 0.82 : 0.56;
    const hScale = braking ? 1.18 : boosting ? 0.84 : 0.60;
    for (const flare of brakeLightFlares) {
      flare.material.opacity = hOpacity;
      flare.scale.set(hScale, hScale, 1);
    }
    rearGlowMat.opacity = braking ? 0.62 : boosting ? 0.42 : 0.24;

    // Triple center exhaust boost flames
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      f.visible = boosting;
      if (boosting) {
        const flick = 0.84 + 0.36 * Math.sin(time * 54 + i * 2.1);
        const centerMul = i === 1 ? 1.18 : 0.96;
        f.scale.set(1, 1, flick * centerMul * (0.9 + speedRatio * 0.25));
      }
    }

    // Keep clean Rosso Corsa clearcoat without red collision highlight
    void damageFlash;
    paintMat.emissive.setHex(0x1c0100);
    paintMat.emissiveIntensity = 0.14;
  };

  // Rear asphalt crimson taillight reflection pool (glows softly on road, surges under braking!)
  const rearGlowMat = new THREE.MeshBasicMaterial({
    map: textures.glow,
    color: 0xff1e14,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rearGlowGeo = new THREE.PlaneGeometry(3.4, 3.8);
  rearGlowGeo.rotateX(-Math.PI / 2);
  const rearGlowPool = new THREE.Mesh(rearGlowGeo, rearGlowMat);
  rearGlowPool.position.set(0, 0.045, 3.35);
  bodyGroup.add(rearGlowPool);

  // 6. Enhanced Dual-Layer Additive Headlight Cones, Crisp Lens Flares & Forward Asphalt Light-Pool
  const headlightGroup = new THREE.Group();
  headlightGroup.name = 'headlightGroup';
  const beamConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff0cc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreConeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.glow,
    color: 0xffecc0,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lensFlareMat = new THREE.SpriteMaterial({
    map: textures.glow,
    color: 0xfff8e2,
    transparent: true,
    opacity: 0.30,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coneGeo = new THREE.ConeGeometry(0.92, 16.0, 12, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, -8.0);
  const coreGeo = new THREE.ConeGeometry(0.42, 12.0, 10, 1, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, -6.0);
  const beamMeshes = [];
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(coneGeo, beamConeMat);
    beam.position.set(side * 0.64, 0.38, -2.20);
    beam.scale.set(1.55, 0.24, 1.0);
    beam.rotation.x = -0.055;
    beam.rotation.y = side * -0.025;
    headlightGroup.add(beam);
    beamMeshes.push(beam);

    const core = new THREE.Mesh(coreGeo, coreConeMat);
    core.position.set(side * 0.64, 0.38, -2.20);
    core.scale.set(1.35, 0.22, 1.0);
    core.rotation.x = -0.050;
    core.rotation.y = side * -0.020;
    headlightGroup.add(core);
    beamMeshes.push(core);

    const flare = new THREE.Sprite(lensFlareMat);
    flare.position.set(side * 0.64, 0.44, -2.27);
    flare.scale.set(1.35, 0.85, 1);
    headlightGroup.add(flare);
  }
  const poolGeo = new THREE.PlaneGeometry(12.4, 38.0);
  poolGeo.rotateX(-Math.PI / 2);
  const asphaltPool = new THREE.Mesh(poolGeo, poolMat);
  asphaltPool.position.set(0, 0.048, -19.5);
  headlightGroup.add(asphaltPool);
  headlightGroup.visible = true;
  bodyGroup.add(headlightGroup);

  let _headlightIntensity = 0;
  const setHeadlightsIntensity = (amount = 0) => {
    const v = Math.max(0, Math.min(1, Number(amount) || 0));
    _headlightIntensity = v;
    const showBeams = v > 0.01;
    for (let i = 0; i < beamMeshes.length; i++) beamMeshes[i].visible = showBeams;
    asphaltPool.visible = showBeams;
    beamConeMat.opacity = v * 0.055;
    coreConeMat.opacity = v * 0.045;
    poolMat.opacity = v * 0.44;
    lensFlareMat.opacity = 0.28 + v * 0.68;
  };

  return {
    carId: 'f40',
    group,
    bodyGroup,
    chassisGroup: bodyGroup,
    frontLeftPivot,
    frontRightPivot,
    frontWheels,
    rearWheels,
    wheels,
    brakeLightMat,
    brakeLightFlares,
    brakeHalos: brakeLightFlares,
    flames,
    exhaustSockets: [exhaustLeft, exhaustCenter, exhaustRight],
    exhaustFlameScale: 1.0,
    frontLeftContact,
    frontRightContact,
    rearLeftContact,
    rearRightContact,
    diffuserEdge,
    exhaustLeft,
    exhaustCenter,
    exhaustRight,
    headlightGroup,
    headlights: headlightGroup,
    setHeadlightsIntensity,
    getHeadlightsIntensity: () => _headlightIntensity,
    update,
  };
}

// ============================================================================
// WANGAN HERO CARS: BLACKBIRD (911 TURBO), DEVIL Z (S30Z) & GT-R V·SPEC II (BNR34)
// Sculpted ExtrudeGeometry silhouettes, vertex-locked tumblehome greenhouse + interiors,
// daylight-safe PBR paint, Japanese plates, and 100% F40-compatible socket contract.
// ============================================================================

const _wanganExtraCache = new WeakMap();

function getWanganTexCache(THREE) {
  let c = _wanganExtraCache.get(THREE);
  if (!c) {
    c = { plates: new Map(), carbon: null };
    _wanganExtraCache.set(THREE, c);
  }
  return c;
}

function getCarbonWeaveTexture(THREE) {
  const cache = getWanganTexCache(THREE);
  if (cache.carbon) return cache.carbon;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#12151b';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) & 1;
      ctx.fillStyle = diag ? '#252a34' : '#181c24';
      ctx.fillRect(x, y, 7, 4);
      ctx.fillStyle = diag ? '#1a1f28' : '#2b313d';
      ctx.fillRect(x, y + 4, 7, 4);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  markShared(tex);
  cache.carbon = tex;
  return tex;
}

function getJapanesePlateTexture(THREE, code, topText = '横浜 33') {
  const cache = getWanganTexCache(THREE);
  const key = `${topText}|${code}`;
  if (cache.plates.has(key)) return cache.plates.get(key);

  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const ctx = cv.getContext('2d');

  // Crisp off-white aluminum Japanese plate with subtle dark bezel
  ctx.fillStyle = '#eef1eb';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#1a2420';
  ctx.lineWidth = 7;
  ctx.strokeRect(4, 4, 248, 120);

  // Subtle metallic corner mounting bolts
  ctx.fillStyle = '#8b9490';
  ctx.beginPath();
  ctx.arc(44, 24, 5, 0, Math.PI * 2);
  ctx.arc(212, 24, 5, 0, Math.PI * 2);
  ctx.fill();

  // Prefecture & vehicle class top header
  ctx.fillStyle = '#0e4c2a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Noto Sans JP", "Yu Gothic", system-ui, sans-serif';
  ctx.fillText(topText, 128, 30);

  // Bold main digits
  ctx.font = '900 58px "Arial Black", "Barlow Semi Condensed", system-ui, sans-serif';
  ctx.fillText(code, 128, 86, 224);

  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  markShared(tex);
  cache.plates.set(key, tex);
  return tex;
}

function getTeslaWordmarkTexture(THREE) {
  const cache = getWanganTexCache(THREE);
  if (cache.teslaWordmark) return cache.teslaWordmark;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 64);
  ctx.fillStyle = '#dde4ec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 34px "Barlow Semi Condensed", "Segoe UI", system-ui, sans-serif';
  const letters = ['T', 'E', 'S', 'L', 'A'];
  const xs = [96, 176, 256, 336, 416];
  for (let i = 0; i < letters.length; i++) {
    ctx.fillText(letters[i], xs[i], 34);
  }
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  markShared(tex);
  cache.teslaWordmark = tex;
  return tex;
}

// Extrude a 2D car side profile defined in ACTUAL car world coords [z, y] (-Z front, +Z rear, +Y up)
function extrudeSideProfile(THREE, ptsZY, width, bevel = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(-ptsZY[0][0], ptsZY[0][1]);
  for (let i = 1; i < ptsZY.length; i++) {
    shape.lineTo(-ptsZY[i][0], ptsZY[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel.enabled !== false,
    bevelThickness: bevel.thickness ?? 0.06,
    bevelSize: bevel.size ?? 0.04,
    bevelSegments: bevel.segments ?? 3,
    curveSegments: 8,
  });
  // Map shape X -> -Z, depth Z -> centered X, shape Y -> Y (matches F40 proven transform)
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Create a vertex-locked trapezoidal 4-corner panel (eliminates ALL inverted windshield / C-pillar bugs!)
function makeQuadGeo(THREE, p0, p1, p2, p3) {
  const pos = new Float32Array([
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p0[0], p0[1], p0[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2],
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1,
    0, 0, 1, 1, 0, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// Connect two exact 3D points with a flush structural pillar / window trim bar
function addExactStrut(THREE, parent, a, b, wX, wZ, mat) {
  const p0 = new THREE.Vector3(a[0], a[1], a[2]);
  const p1 = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  if (len < 0.001) return null;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(wX, len + 0.018, wZ), mat);
  mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

// Vertex-locked tumblehome greenhouse with flush windshields, A/B/C pillars, Recaro seats & half-rollcage
function addVertexLockedGreenhouse(THREE, parent, cfg, mats) {
  const {
    cowlZ, cowlY, cowlW,
    roofFZ, roofFY, roofFW,
    roofRZ, roofRY, roofRW,
    deckZ, deckY, deckW,
    cPillarWidth = 0.08,
    rearGlassInset = 0.03,
    chromeWindowTrim = false,
    fastbackRear = false,
    panoramicGlassRoof = false,
    evScreen = false,
  } = cfg;
  const { bodyMat, glassMat, trimMat, chromeMat, interiorMat, seatMat, cageMat } = mats;

  // 1. Dark interior tub, dashboard cowl, twin Recaro bucket seats & Wangan rear rollbar
  const midZ = (cowlZ + roofRZ) * 0.5 + 0.08;
  const tubLen = Math.max(1.0, (deckZ - cowlZ) * 0.72);
  const tub = new THREE.Mesh(new THREE.BoxGeometry(cowlW * 1.72, 0.24, tubLen), interiorMat);
  tub.position.set(0, cowlY - 0.06, midZ);
  parent.add(tub);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(cowlW * 1.70, 0.16, 0.34), interiorMat);
  dash.position.set(0, cowlY + 0.06, cowlZ + 0.24);
  parent.add(dash);

  const maxSeatTopY = Math.min(roofFY, roofRY) - 0.14;
  const seatBackH = Math.min(0.36, Math.max(0.22, maxSeatTopY - (cowlY - 0.14) - 0.12));
  const seatBackY = maxSeatTopY - 0.11 - seatBackH * 0.5;
  const headY = maxSeatTopY - 0.055;
  const seatZ = Math.min(roofRZ - 0.18, (roofFZ + roofRZ) * 0.5 + 0.10);
  for (const sx of [-0.30, 0.30]) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.34, seatBackH, 0.11), seatMat);
    back.position.set(sx, seatBackY, seatZ);
    back.rotation.x = 0.16;
    parent.add(back);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.09), seatMat);
    head.position.set(sx, headY, seatZ + 0.04);
    parent.add(head);
  }
  // Subtle metallic rear half-rollcage visible through rear glass
  const hoopZ = roofRZ - 0.02;
  addExactStrut(THREE, parent, [-roofRW * 0.82, cowlY + 0.04, hoopZ], [-roofRW * 0.78, roofRY - 0.06, hoopZ], 0.035, 0.035, cageMat);
  addExactStrut(THREE, parent, [roofRW * 0.82, cowlY + 0.04, hoopZ], [roofRW * 0.78, roofRY - 0.06, hoopZ], 0.035, 0.035, cageMat);
  addExactStrut(THREE, parent, [-roofRW * 0.78, roofRY - 0.06, hoopZ], [roofRW * 0.78, roofRY - 0.06, hoopZ], 0.035, 0.035, cageMat);
  addExactStrut(THREE, parent, [-roofRW * 0.76, roofRY - 0.07, hoopZ], [roofRW * 0.76, cowlY + 0.06, hoopZ], 0.032, 0.032, cageMat);

  // 2. Sculpted beveled roof cap (or continuous Panoramic All-Glass Roof for Model 3 Highland)
  const roofCapPts = [
    [roofFZ + 0.02, roofFY - 0.03],
    [roofFZ - 0.01, roofFY + 0.015],
    [(roofFZ + roofRZ) * 0.5, Math.max(roofFY, roofRY) + 0.032],
    [roofRZ + 0.02, roofRY + 0.012],
    [roofRZ - 0.02, roofRY - 0.03],
  ];
  if (panoramicGlassRoof) {
    const panGlassGeo = extrudeSideProfile(THREE, roofCapPts, Math.min(roofFW, roofRW) * 1.72, {
      thickness: 0.03,
      size: 0.018,
      segments: 2,
    });
    parent.add(new THREE.Mesh(panGlassGeo, glassMat));
    // Slim body-colored outer roof cant rails flanking the all-glass panoramic roof
    for (const side of [-1, 1]) {
      addExactStrut(THREE, parent, [side * roofFW, roofFY, roofFZ], [side * roofRW, roofRY, roofRZ], 0.075, 0.055, bodyMat);
    }
  } else {
    const roofGeo = extrudeSideProfile(THREE, roofCapPts, Math.min(roofFW, roofRW) * 1.92, {
      thickness: 0.04,
      size: 0.022,
      segments: 2,
    });
    const roofMesh = new THREE.Mesh(roofGeo, bodyMat);
    roofMesh.castShadow = true;
    parent.add(roofMesh);
  }
  if (evScreen) {
    // Minimalist floating 15.4" center landscape display subtly glowing inside Highland cabin
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x6ec8ff })
    );
    screen.position.set(0, cowlY + 0.11, cowlZ + 0.32);
    screen.rotation.x = -0.15;
    parent.add(screen);
  }

  // 3. Vertex-locked Front Windshield (normal verified +Y, -Z)
  const wsGeo = makeQuadGeo(
    THREE,
    [cowlW - 0.02, cowlY, cowlZ],
    [-(cowlW - 0.02), cowlY, cowlZ],
    [-(roofFW - 0.015), roofFY, roofFZ],
    [roofFW - 0.015, roofFY, roofFZ]
  );
  parent.add(new THREE.Mesh(wsGeo, glassMat));

  // Cowl seal + subtle wiper blades + roof header seal
  addExactStrut(THREE, parent, [-cowlW, cowlY, cowlZ], [cowlW, cowlY, cowlZ], 0.04, 0.05, trimMat);
  addExactStrut(THREE, parent, [-roofFW, roofFY, roofFZ], [roofFW, roofFY, roofFZ], 0.035, 0.045, trimMat);
  for (const wx of [-0.36, 0.16]) {
    addExactStrut(THREE, parent, [wx, cowlY + 0.02, cowlZ - 0.02], [wx + 0.34, cowlY + 0.08, cowlZ + 0.05], 0.018, 0.018, trimMat);
  }

  // 4. Vertex-locked Rear Window / Fastback Glass (normal verified +Y, +Z)
  const rwTopW = Math.max(0.28, roofRW - cPillarWidth * 0.92);
  const rwBotW = Math.max(0.32, deckW - cPillarWidth * 1.10);
  const rwGeo = makeQuadGeo(
    THREE,
    [-rwBotW, deckY + 0.005, deckZ - rearGlassInset],
    [rwBotW, deckY + 0.005, deckZ - rearGlassInset],
    [rwTopW, roofRY - 0.005, roofRZ + 0.01],
    [-rwTopW, roofRY - 0.005, roofRZ + 0.01]
  );
  parent.add(new THREE.Mesh(rwGeo, glassMat));

  // Rear glass upper/lower rubber seals
  addExactStrut(THREE, parent, [-rwTopW, roofRY, roofRZ + 0.01], [rwTopW, roofRY, roofRZ + 0.01], 0.034, 0.04, trimMat);
  addExactStrut(THREE, parent, [-rwBotW, deckY + 0.005, deckZ - rearGlassInset], [rwBotW, deckY + 0.005, deckZ - rearGlassInset], 0.034, 0.045, trimMat);

  // 5. Left & Right Side Windows, A-Pillars, B-Pillars & Solid Vertex-Locked C-Pillars (ZERO gaps!)
  const trimUse = chromeWindowTrim ? chromeMat : trimMat;
  const sideEndZ = fastbackRear ? deckZ - 0.18 : deckZ - 0.12;
  const sideEndW = fastbackRear ? deckW - 0.02 : deckW - 0.02;
  const sideEndY = fastbackRear ? deckY + 0.01 : deckY + 0.01;

  for (const side of [-1, 1]) {
    const sCowl = [side * cowlW, cowlY, cowlZ];
    const sRoofF = [side * roofFW, roofFY, roofFZ];
    const sRoofR = [side * roofRW, roofRY, roofRZ];
    const sDeck = [side * deckW, deckY, deckZ];
    const sSideEnd = [side * sideEndW, sideEndY, sideEndZ];

    // Flush A-pillar (painted body color)
    addExactStrut(THREE, parent, sCowl, sRoofF, 0.062, 0.062, bodyMat);

    // Flush B-pillar divider
    const bT = 0.56;
    const bBot = [
      side * (cowlW + (sideEndW - cowlW) * bT),
      cowlY + (sideEndY - cowlY) * bT,
      cowlZ + (sideEndZ - cowlZ) * bT,
    ];
    const bTop = [
      side * (roofFW + (roofRW - roofFW) * bT),
      roofFY + (roofRY - roofFY) * bT,
      roofFZ + (roofRZ - roofFZ) * bT,
    ];
    addExactStrut(THREE, parent, bBot, bTop, 0.046, 0.056, trimMat);

    // Side glass pane (vertex-locked trapezoid from beltline up to roofline, tucked 0.018 inward)
    const inX = side * -0.018;
    const gBL = [sCowl[0] + inX, sCowl[1], sCowl[2] + 0.04];
    const gBR = [sSideEnd[0] + inX, sSideEnd[1], sSideEnd[2] - 0.04];
    const gTR = [sRoofR[0] + inX, sRoofR[1] - 0.01, sRoofR[2] - 0.02];
    const gTL = [sRoofF[0] + inX, sRoofF[1] - 0.01, sRoofF[2] + 0.02];
    const sideGlassGeo = side > 0
      ? makeQuadGeo(THREE, gBR, gBL, gTL, gTR)
      : makeQuadGeo(THREE, gBL, gBR, gTR, gTL);
    parent.add(new THREE.Mesh(sideGlassGeo, glassMat));

    // Solid vertex-locked C-pillar / rear sail panel (fills outer rear slope cleanly between rear glass & side glass!)
    const cpOuterTop = sRoofR;
    const cpInnerTop = [side * rwTopW, roofRY, roofRZ + 0.01];
    const cpInnerBot = [side * rwBotW, deckY + 0.005, deckZ - rearGlassInset];
    const cpOuterBot = sDeck;

    // Rear-facing painted C-pillar face
    const cpRearGeo = side > 0
      ? makeQuadGeo(THREE, cpInnerBot, cpOuterBot, cpOuterTop, cpInnerTop)
      : makeQuadGeo(THREE, cpOuterBot, cpInnerBot, cpInnerTop, cpOuterTop);
    parent.add(new THREE.Mesh(cpRearGeo, bodyMat));

    // Side-facing painted C-pillar sail connecting side glass trailing edge to rear deck corner
    const cpSideGeo = side > 0
      ? makeQuadGeo(THREE, cpOuterBot, sSideEnd, cpOuterTop, cpOuterTop)
      : makeQuadGeo(THREE, sSideEnd, cpOuterBot, cpOuterTop, cpOuterTop);
    parent.add(new THREE.Mesh(cpSideGeo, bodyMat));

    // Solid painted structural spine along C-pillar outer edge so silhouette looks crisp & thick from every angle
    addExactStrut(THREE, parent, cpOuterBot, cpOuterTop, Math.max(0.085, cPillarWidth * 0.72), Math.max(0.085, cPillarWidth * 0.72), bodyMat);

    // Crisp upper & lower window surround trim (chrome on Devil Z, satin black on Blackbird/R34)
    addExactStrut(THREE, parent, sRoofF, sRoofR, 0.032, 0.034, trimUse);
    addExactStrut(THREE, parent, sCowl, sSideEnd, 0.030, 0.034, trimUse);
    if (chromeWindowTrim) {
      addExactStrut(THREE, parent, sCowl, sRoofF, 0.026, 0.028, chromeMat);
      addExactStrut(THREE, parent, sSideEnd, sRoofR, 0.028, 0.030, chromeMat);
    }
  }
}

// Realistic deep-dish wheel with neutral brushed-alloy barrel (NEVER green!), drilled rotor & caliper
function createProHeroWheel(THREE, style, radius, width, isRight, sharedMats) {
  const wg = new THREE.Group();
  const side = isRight ? 1 : -1;

  // Rounded-shoulder dark matte radial tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI * 0.5);
  const tire = new THREE.Mesh(tireGeo, sharedMats.tireMat);
  tire.castShadow = true;
  wg.add(tire);

  // Subtle rounded sidewall bevel rings
  const sideRingGeo = new THREE.TorusGeometry(radius * 0.85, radius * 0.13, 8, 22);
  sideRingGeo.rotateY(Math.PI * 0.5);
  const swOuter = new THREE.Mesh(sideRingGeo, sharedMats.tireMat);
  swOuter.position.x = side * (width * 0.37);
  wg.add(swOuter);

  // Neutral brushed-alloy deep-dish stepped barrel lip (lockEnvMap prevents green hill tint!)
  const lipGeo = new THREE.TorusGeometry(radius * 0.69, radius * 0.056, 8, 24);
  lipGeo.rotateY(Math.PI * 0.5);
  const outerLip = new THREE.Mesh(lipGeo, sharedMats.alloyLipMat);
  outerLip.position.x = side * (width * 0.48);
  wg.add(outerLip);

  const innerBarrelGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.94, 20);
  innerBarrelGeo.rotateZ(Math.PI * 0.5);
  wg.add(new THREE.Mesh(innerBarrelGeo, sharedMats.barrelDarkMat));

  // Drilled metallic brake rotor & painted brake caliper recessed inside wheel
  const rotorGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.18, 18);
  rotorGeo.rotateZ(Math.PI * 0.5);
  const rotor = new THREE.Mesh(rotorGeo, sharedMats.rotorMat);
  rotor.position.x = side * (width * 0.08);
  wg.add(rotor);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.30, radius * 0.34, radius * 0.24), sharedMats.caliperMat);
  caliper.position.set(side * (width * 0.14), radius * 0.18, -radius * 0.28);
  wg.add(caliper);

  // Style-specific 3D wheel face & spokes inset cleanly inside deep-dish lip
  const faceX = side * (width * 0.30);
  const hubGeo = new THREE.CylinderGeometry(radius * 0.20, radius * 0.22, width * 0.22, 14);
  hubGeo.rotateZ(Math.PI * 0.5);
  const hub = new THREE.Mesh(hubGeo, sharedMats.spokeMat);
  hub.position.x = faceX;
  wg.add(hub);

  const capGeo = new THREE.CylinderGeometry(radius * 0.11, radius * 0.11, width * 0.26, 12);
  capGeo.rotateZ(Math.PI * 0.5);
  const cap = new THREE.Mesh(capGeo, sharedMats.centerCapMat);
  cap.position.x = faceX + side * 0.01;
  wg.add(cap);

  if (style === 'bbs') {
    // Blackbird: Classic deep-dish BBS Y-mesh dark gunmetal spokes
    const spokeGeo = new THREE.BoxGeometry(width * 0.14, radius * 0.64, radius * 0.055);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      for (const spread of [-0.14, 0.14]) {
        const sp = new THREE.Mesh(spokeGeo, sharedMats.spokeMat);
        sp.position.set(faceX, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
        sp.rotation.x = a + spread;
        wg.add(sp);
      }
    }
  } else if (style === 'watanabe') {
    // Devil Z: Iconic 8-spoke dark gunmetal RS Watanabe banana spokes
    const spokeGeo = new THREE.BoxGeometry(width * 0.17, radius * 0.62, radius * 0.115);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, sharedMats.spokeMat);
      sp.position.set(faceX, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
      sp.rotation.x = a;
      wg.add(sp);
    }
  } else if (style === 'photon') {
    // 2026 Model 3 Highland 18" Photon / Nova sculpted 7-blade aero gunmetal wheels
    const bladeGeo = new THREE.BoxGeometry(width * 0.15, radius * 0.64, radius * 0.145);
    const finGeo = new THREE.BoxGeometry(width * 0.12, radius * 0.56, radius * 0.048);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, sharedMats.spokeMat);
      blade.position.set(faceX, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
      blade.rotation.x = a + 0.14;
      wg.add(blade);
      const fin = new THREE.Mesh(finGeo, sharedMats.alloyLipMat);
      fin.position.set(faceX + side * 0.012, Math.cos(a + 0.22) * radius * 0.33, Math.sin(a + 0.22) * radius * 0.33);
      fin.rotation.x = a + 0.32;
      wg.add(fin);
    }
  } else {
    // GT-R R34: Forged 6-spoke gunmetal GT-R star wheels
    const spokeGeo = new THREE.BoxGeometry(width * 0.16, radius * 0.65, radius * 0.125);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spokeGeo, sharedMats.spokeMat);
      sp.position.set(faceX, Math.cos(a) * radius * 0.35, Math.sin(a) * radius * 0.35);
      sp.rotation.x = a;
      wg.add(sp);
    }
  }

  return wg;
}

function getFujiwaraDoorTexture(THREE) {
  const cache = getWanganTexCache(THREE);
  if (cache.fujiwaraDoor) return cache.fujiwaraDoor;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = '#111318';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px "Noto Sans JP", "Yu Gothic", system-ui, sans-serif';
  ctx.fillText('藤原とうふ店 (自家用)', 256, 66, 480);
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  markShared(tex);
  cache.fujiwaraDoor = tex;
  return tex;
}

function buildWanganHeroCar(THREE, textures, carId) {
  const group = new THREE.Group();
  group.name = `HeroCar_${carId}`;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'bodyGroup';
  group.add(bodyGroup);

  const isBlackbird = carId === 'blackbird';
  const isDevilZ = carId === 'devilz';
  const isR34 = carId === 'r34';
  const isModel3 = carId === 'model3';
  const isModelY = carId === 'modely';
  const isTofu = carId === 'tofu';
  const isImp = carId === 'imp';

  // Ground contact shadow plane
  group.add(createContactShadow(THREE, textures, isModelY ? 2.80 : 2.62, isModelY ? 5.36 : 5.14, 0.78));

  // --- 1. Daylight-Safe Calibrated PBR Materials (userData.lockEnvMap prevents reflection washout!) ---
  const lock = { lockEnvMap: true };

  const paintMat = isBlackbird
    ? new THREE.MeshPhysicalMaterial({
        color: 0x161a24, // Liquid wet Obsidian Jet Black (catches cobalt & sunset fender highlights!)
        metalness: 0.24,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 0.90,
      })
    : isDevilZ
      ? new THREE.MeshPhysicalMaterial({
          color: 0x123da4, // Wangan Midnight Deep Sapphire Metallic Blue
          metalness: 0.34,
          roughness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: 0.86,
        })
      : isModel3
        ? new THREE.MeshPhysicalMaterial({
            color: 0x3b4048, // Official 2024-2026 Tesla Model 3 Highland Stealth Grey Gloss Metallic
            metalness: 0.56,
            roughness: 0.17,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            envMapIntensity: 0.96,
          })
        : isModelY
          ? new THREE.MeshPhysicalMaterial({
              color: 0xedf2f8, // 2026 Tesla Model Y Juniper Pearl White Multi-Coat
              metalness: 0.22,
              roughness: 0.16,
              clearcoat: 1.0,
              clearcoatRoughness: 0.04,
              envMapIntensity: 0.92,
            })
          : isTofu
            ? new THREE.MeshPhysicalMaterial({
                color: 0xf1f4f8, // Initial D High-Tech Two-Tone Panda White
                metalness: 0.12,
                roughness: 0.18,
                clearcoat: 1.0,
                clearcoatRoughness: 0.06,
                envMapIntensity: 0.82,
              })
            : isImp
              ? new THREE.MeshPhysicalMaterial({
                  color: 0x174dc8, // Bunta's Subaru Impreza WRX STI Sonic Blue Mica
                  metalness: 0.38,
                  roughness: 0.17,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.05,
                  envMapIntensity: 0.92,
                })
              : new THREE.MeshPhysicalMaterial({
                  color: 0xd4dce6, // Skyline GT-R V·spec II Sonic Metallic Silver
                  metalness: 0.52,
                  roughness: 0.20,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.06,
                  envMapIntensity: 0.90,
                });
  paintMat.userData = { ...lock };

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getCarbonWeaveTexture(THREE),
    metalness: 0.22,
    roughness: 0.34,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.42,
  });
  carbonMat.userData = { ...lock };

  const satinBlackMat = new THREE.MeshStandardMaterial({
    color: 0x13161c,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.25,
  });
  satinBlackMat.userData = { ...lock };

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f1116,
    roughness: 0.90,
    metalness: 0.04,
    envMapIntensity: 0.15,
  });
  rubberMat.userData = { ...lock };

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dfe8,
    metalness: 0.46,
    roughness: 0.22,
    envMapIntensity: 0.38,
  });
  chromeMat.userData = { ...lock };

  const intercoolerMat = new THREE.MeshStandardMaterial({
    color: 0xbcc5d1,
    metalness: 0.48,
    roughness: 0.32,
    envMapIntensity: 0.35,
  });
  intercoolerMat.userData = { ...lock };

  const exhaustSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd2dae4,
    metalness: 0.52,
    roughness: 0.22,
    envMapIntensity: 0.38,
  });
  exhaustSteelMat.userData = { ...lock };

  const burntTipMat = new THREE.MeshStandardMaterial({
    color: 0x5c8ad6,
    metalness: 0.55,
    roughness: 0.24,
    envMapIntensity: 0.42,
  });
  burntTipMat.userData = { ...lock };

  const sootMat = new THREE.MeshBasicMaterial({ color: 0x050608 });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1019,
    metalness: 0.14,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.76,
    envMapIntensity: 0.52,
    side: THREE.DoubleSide,
  });
  glassMat.userData = { ...lock };

  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.92, metalness: 0.04 });
  const seatMat = new THREE.MeshStandardMaterial({
    color: isBlackbird ? 0x1b1e26 : isDevilZ ? 0x182032 : isModelY ? 0xe6eaf0 : 0x202632,
    roughness: 0.78,
  });
  const cageMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.45,
    roughness: 0.32,
    envMapIntensity: 0.32,
  });
  cageMat.userData = { ...lock };

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xee1616,
    emissive: 0xff1812,
    emissiveIntensity: 2.25,
    roughness: 0.20,
  });
  brakeLightMat.userData = { ...lock };

  const amberLightMat = new THREE.MeshStandardMaterial({
    color: 0xff9a18,
    emissive: 0xff7800,
    emissiveIntensity: 1.65,
    roughness: 0.22,
  });
  amberLightMat.userData = { ...lock };

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    emissive: 0xdcecff,
    emissiveIntensity: 1.45,
    roughness: 0.20,
  });
  const headLensMat = new THREE.MeshStandardMaterial({
    color: 0xf8fcff,
    emissive: (isR34 || isModel3 || isModelY) ? 0xd2f0ff : 0xfff2d2,
    emissiveIntensity: 2.45,
    roughness: 0.12,
  });

  const addMesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = bodyGroup) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  const ghMats = {
    bodyMat: paintMat,
    glassMat,
    trimMat: satinBlackMat,
    chromeMat,
    interiorMat,
    seatMat,
    cageMat,
  };

  const brakeFlarePositions = [];
  const exhaustTipSpecs = [];
  let headlightCoords = [[-0.72, 0.62, -2.02], [0.72, 0.62, -2.02]];
  let wheelBaseFrontZ = -1.26;
  let wheelBaseRearZ = 1.24;
  let trackFrontX = 0.88;
  let trackRearX = 0.94;
  let frontRadius = 0.33;
  let rearRadius = 0.35;
  let plateSpec = { code: '33-036', top: '横浜 33', y: 0.42, z: 2.165 };

  // Shared sleek tinted clearcoat glass for lofted hero canopies
  const heroGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b111a,
    metalness: 0.16,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.40,
    transparent: true,
    opacity: 0.88,
  });
  heroGlassMat.userData = { ...lock };

  if (isBlackbird) {
    // =========================================================================
    // 1. BLACKBIRD — Porsche 911 Turbo (930 / 964 Wangan Midnight · Organic Lofted Sculpt)
    // =========================================================================
    wheelBaseFrontZ = -1.24;
    wheelBaseRearZ = 1.22;
    trackFrontX = 0.785;
    trackRearX = 0.835;
    frontRadius = 0.325;
    rearRadius = 0.345;
    plateSpec = { code: '33-036', top: '横浜 33', y: 0.42, z: 2.142 };

    // 1. Multi-station organic 911 Turbo body: frog-eye fender barrels + sunken center hood -> narrow waist -> wide 930 Turbo hips!
    const bbBodyStations = [
      // Rounded RUF/964 front bumper nose
      { z: -2.14, pts: makeCarBodyRing(0.22, 0.35, 0.48, 0.50, 0.64, 0.76, 0.73, 0.60, -0.04) },
      // Raised rounded 911 headlight barrels flanking low center trunk lid
      { z: -1.86, pts: makeCarBodyRing(0.20, 0.43, 0.72, 0.72, 0.78, 0.91, 0.87, 0.76, -0.11) },
      // Front fender crest over front wheels
      { z: -1.24, pts: makeCarBodyRing(0.20, 0.47, 0.78, 0.77, 0.82, 0.95, 0.91, 0.79, -0.085) },
      // Classic pinched 911 windshield cowl & doors
      { z: -0.78, pts: makeCarBodyRing(0.20, 0.48, 0.77, 0.78, 0.78, 0.885, 0.855, 0.76, -0.015) },
      // Slim door waist (accentuates massive Turbo rear hips!)
      { z: -0.05, pts: makeCarBodyRing(0.20, 0.49, 0.79, 0.80, 0.78, 0.885, 0.86, 0.77, 0) },
      // Dramatic widening 930 Turbo rear quarter flares
      { z: 0.68,  pts: makeCarBodyRing(0.21, 0.53, 0.84, 0.84, 0.88, 1.03, 0.99, 0.85, -0.02) },
      // Widest bulbous Turbo rear hips over deep-dish BBS wheels (~2.14m stance!)
      { z: 1.24,  pts: makeCarBodyRing(0.22, 0.56, 0.87, 0.86, 0.91, 1.07, 1.025, 0.87, -0.025) },
      // Sweeping rear engine lid deck tapering toward tail
      { z: 1.72,  pts: makeCarBodyRing(0.24, 0.56, 0.85, 0.85, 0.86, 1.01, 0.97, 0.82, -0.015) },
      // Classic rounded 911 rear bumper fascia
      { z: 2.02,  pts: makeCarBodyRing(0.26, 0.53, 0.78, 0.81, 0.79, 0.93, 0.90, 0.76, 0) },
      { z: 2.11,  pts: makeCarBodyRing(0.30, 0.50, 0.73, 0.76, 0.72, 0.84, 0.80, 0.68, 0) },
    ];
    const bbBodyMesh = new THREE.Mesh(buildLoftedCarShell(THREE, bbBodyStations), paintMat);
    bbBodyMesh.castShadow = true;
    bbBodyMesh.receiveShadow = true;
    bodyGroup.add(bbBodyMesh);

    // 2. Seamless Teardrop Porsche 911 Fastback Glass Canopy + Sculpted Obsidian Black Roof Shell (ZERO rollcage!)
    const bbGlassStations = [
      { z: -0.82, pts: makeCarCanopyRing(0.76, 0.79, 0.81, 0.72, 0.69, 0.61) },
      { z: -0.50, pts: makeCarCanopyRing(0.78, 0.98, 1.07, 0.74, 0.68, 0.56) },
      { z: -0.14, pts: makeCarCanopyRing(0.80, 1.08, 1.23, 0.75, 0.66, 0.53) },
      { z: 0.28,  pts: makeCarCanopyRing(0.81, 1.09, 1.235, 0.75, 0.66, 0.53) },
      { z: 0.68,  pts: makeCarCanopyRing(0.83, 1.04, 1.17, 0.76, 0.68, 0.55) },
      { z: 1.08,  pts: makeCarCanopyRing(0.85, 0.97, 1.05, 0.76, 0.69, 0.58) },
      { z: 1.44,  pts: makeCarCanopyRing(0.85, 0.89, 0.91, 0.72, 0.67, 0.59) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, bbGlassStations), heroGlassMat));

    // Painted Obsidian Black curved 911 roof cap & curved C-pillar sails hugging the teardrop glass
    const bbRoofStations = [
      { z: -0.34, pts: makeCarCanopyRing(1.13, 1.185, 1.23, 0.59, 0.565, 0.49) },
      { z: 0.04,  pts: makeCarCanopyRing(1.16, 1.215, 1.255, 0.58, 0.555, 0.48) },
      { z: 0.44,  pts: makeCarCanopyRing(1.14, 1.195, 1.235, 0.59, 0.565, 0.49) },
      { z: 0.80,  pts: makeCarCanopyRing(1.06, 1.105, 1.14, 0.62, 0.59, 0.51) },
    ];
    const bbRoofMesh = new THREE.Mesh(buildLoftedCarShell(THREE, bbRoofStations), paintMat);
    bbRoofMesh.castShadow = true;
    bodyGroup.add(bbRoofMesh);

    // Minimalist dark interior + twin Recaro headrests
    addMesh(new THREE.BoxGeometry(1.14, 0.18, 1.46), interiorMat, 0, 0.78, 0.12);
    for (const sx of [-0.26, 0.26]) {
      addMesh(new THREE.BoxGeometry(0.24, 0.22, 0.08), seatMat, sx, 0.97, 0.16, 0.16, 0, 0);
      addMesh(new THREE.BoxGeometry(0.18, 0.10, 0.07), seatMat, sx, 1.09, 0.19);
    }

    for (const s of [-1, 1]) {
      // Flush curved Obsidian roof cant rails sweeping seamlessly down the iconic 911 fastback arc
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.70, 0.78, -0.78),
        new THREE.Vector3(s * 0.58, 1.08, -0.34),
        new THREE.Vector3(s * 0.54, 1.215, 0.18),
        new THREE.Vector3(s * 0.56, 1.17, 0.66),
        new THREE.Vector3(s * 0.67, 1.00, 1.12),
        new THREE.Vector3(s * 0.73, 0.87, 1.46),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 22, 0.032, 8, false), paintMat));

      // Satin-black 911 window trim & wheel-well arch liners
      const fArch = new THREE.TorusGeometry(frontRadius + 0.025, 0.044, 8, 18, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.89, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(rearRadius + 0.025, 0.048, 8, 18, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 1.01, rearRadius, wheelBaseRearZ);

      // Matte lower side sill skirt
      addMesh(new THREE.BoxGeometry(0.09, 0.065, 1.82), satinBlackMat, s * 0.84, 0.205, -0.04);

      // Iconic upright rearward-raked round chrome-ringed 911 frogeye headlights
      const pod = new THREE.CylinderGeometry(0.155, 0.168, 0.22, 18);
      pod.rotateX(Math.PI * 0.5);
      addMesh(pod, paintMat, s * 0.72, 0.69, -1.94, 0.16, 0, 0);
      const bezel = new THREE.TorusGeometry(0.148, 0.019, 8, 20);
      addMesh(bezel, chromeMat, s * 0.72, 0.71, -2.05, 0.16, 0, 0);
      const lens = new THREE.CylinderGeometry(0.138, 0.138, 0.03, 18);
      lens.rotateX(Math.PI * 0.5);
      addMesh(lens, headLensMat, s * 0.72, 0.71, -2.04, 0.16, 0, 0);

      // Recessed front amber turn/fog lenses + aero teardrop side mirrors + door handle
      addMesh(new THREE.BoxGeometry(0.28, 0.068, 0.055), amberLightMat, s * 0.64, 0.36, -2.12);
      addMesh(new THREE.BoxGeometry(0.13, 0.03, 0.048), paintMat, s * 0.81, 0.82, -0.60);
      const mir = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 8), paintMat);
      mir.scale.set(1.25, 0.64, 0.88);
      mir.position.set(s * 0.92, 0.85, -0.58);
      bodyGroup.add(mir);
      addMesh(new THREE.BoxGeometry(0.024, 0.030, 0.16), satinBlackMat, s * 0.895, 0.66, 0.18);
    }
    headlightCoords = [[-0.72, 0.70, -2.08], [0.72, 0.70, -2.08]];

    // Deep RUF/964 front intercooler air dam with silver cooling slats + chin splitter
    addMesh(new THREE.BoxGeometry(1.04, 0.14, 0.07), satinBlackMat, 0, 0.30, -2.14);
    for (const sy of [0.255, 0.30, 0.345]) {
      addMesh(new THREE.BoxGeometry(0.96, 0.020, 0.08), intercoolerMat, 0, sy, -2.145);
    }
    addMesh(new THREE.BoxGeometry(1.56, 0.038, 0.18), rubberMat, 0, 0.195, -2.08);

    // 3. Sculpted Iconic 911 Turbo Whale-Tail / Tea-Tray Wing (smooth lofted deck + curved rubber perimeter lip + intercooler grille!)
    const whaleStations = [
      { z: 1.44, pts: makeCarCanopyRing(0.84, 0.89, 0.92, 0.76, 0.75, 0.68) },
      { z: 1.76, pts: makeCarCanopyRing(0.85, 0.915, 0.945, 0.81, 0.80, 0.73) },
      { z: 2.06, pts: makeCarCanopyRing(0.83, 0.925, 0.96, 0.83, 0.82, 0.76) },
    ];
    const whaleMesh = new THREE.Mesh(buildLoftedCarShell(THREE, whaleStations), paintMat);
    whaleMesh.castShadow = true;
    bodyGroup.add(whaleMesh);

    // Continuous sculpted matte-black rubber tea-tray perimeter lip wrapping rear & sides cleanly
    const lipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.79, 0.935, 1.46),
      new THREE.Vector3(-0.835, 0.965, 1.98),
      new THREE.Vector3(-0.72, 0.995, 2.095),
      new THREE.Vector3(0.0, 1.005, 2.11),
      new THREE.Vector3(0.72, 0.995, 2.095),
      new THREE.Vector3(0.835, 0.965, 1.98),
      new THREE.Vector3(0.79, 0.935, 1.46),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lipCurve, 28, 0.042, 8, false), rubberMat));
    // Recessed intercooler cooling grille slats on whale-tail deck
    addMesh(new THREE.BoxGeometry(1.16, 0.025, 0.42), satinBlackMat, 0, 0.955, 1.76);
    for (let g = 0; g < 6; g++) {
      addMesh(new THREE.BoxGeometry(1.10, 0.018, 0.024), rubberMat, 0, 0.970, 1.59 + g * 0.065);
    }

    // 4. Full-Width Curved Crimson Porsche 911 Turbo Reflector Lightbar + Outer Amber Corners + Rubber Bumperettes
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.76, 0.61, 2.045),
      new THREE.Vector3(-0.42, 0.61, 2.095),
      new THREE.Vector3(0.0, 0.61, 2.108),
      new THREE.Vector3(0.42, 0.61, 2.095),
      new THREE.Vector3(0.76, 0.61, 2.045),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 22, 0.064, 8, false), satinBlackMat));
    const glowBarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.66, 0.61, 2.108),
      new THREE.Vector3(-0.36, 0.61, 2.148),
      new THREE.Vector3(0.0, 0.61, 2.160),
      new THREE.Vector3(0.36, 0.61, 2.148),
      new THREE.Vector3(0.66, 0.61, 2.108),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(glowBarCurve, 22, 0.044, 8, false), brakeLightMat));
    for (const s of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.16, 0.088, 0.052), amberLightMat, s * 0.74, 0.61, 2.095, 0, s * 0.28, 0);
      addMesh(new THREE.BoxGeometry(0.14, 0.18, 0.12), rubberMat, s * 0.37, 0.42, 2.12);
    }
    addMesh(new THREE.BoxGeometry(0.56, 0.23, 0.03), satinBlackMat, 0, 0.42, 2.118);
    brakeFlarePositions.push([-0.64, 0.62, 2.20], [0.64, 0.62, 2.20]);

    // Dual brushed-stainless exhaust tips (left & right)
    exhaustTipSpecs.push({ x: -0.58, y: 0.25, z: 2.14 }, { x: 0.58, y: 0.25, z: 2.14 });
  } else if (isDevilZ) {
    // =========================================================================
    // 2. DEVIL Z — Nissan Fairlady Z (S30Z 240Z Wangan Midnight · Organic Lofted Sculpt)
    // =========================================================================
    wheelBaseFrontZ = -1.28;
    wheelBaseRearZ = 1.24;
    trackFrontX = 0.785;
    trackRearX = 0.805;
    frontRadius = 0.325;
    rearRadius = 0.345;
    plateSpec = { code: '53-68', top: '横浜 33', y: 0.41, z: 2.138 };

    // 1. Sculpted Long-Nose / Short-Deck S30Z Organic Lofted Body (iconic center hood bulge + slim athletic hips!)
    const zBodyStations = [
      // Tapered S30 front air dam & chin nose
      { z: -2.20, pts: makeCarBodyRing(0.20, 0.34, 0.52, 0.54, 0.66, 0.77, 0.74, 0.62, 0.015) },
      // Sugar-scoop headlight brow & long hood start
      { z: -1.90, pts: makeCarBodyRing(0.20, 0.42, 0.66, 0.67, 0.76, 0.87, 0.84, 0.73, 0.042) },
      // Long athletic S30 front hood with raised power-bulge over L28 twin-turbo
      { z: -1.28, pts: makeCarBodyRing(0.20, 0.46, 0.74, 0.74, 0.79, 0.895, 0.865, 0.76, 0.055) },
      // Set-back windshield cowl (signature S30Z long-nose proportion!)
      { z: -0.48, pts: makeCarBodyRing(0.20, 0.48, 0.78, 0.78, 0.78, 0.875, 0.85, 0.76, 0.02) },
      // Slim muscular door waist
      { z: 0.32,  pts: makeCarBodyRing(0.20, 0.49, 0.80, 0.81, 0.78, 0.885, 0.86, 0.76, 0) },
      // Rounded swelling rear quarter hips over Watanabe rear wheels
      { z: 1.22,  pts: makeCarBodyRing(0.22, 0.53, 0.83, 0.84, 0.81, 0.935, 0.905, 0.79, 0) },
      // Sweeping Kamm-tail rear haunches
      { z: 1.76,  pts: makeCarBodyRing(0.24, 0.54, 0.82, 0.83, 0.77, 0.89, 0.86, 0.75, 0) },
      // Crisp tapered S30Z tail fascia
      { z: 2.04,  pts: makeCarBodyRing(0.26, 0.52, 0.76, 0.79, 0.72, 0.83, 0.80, 0.70, 0) },
      { z: 2.11,  pts: makeCarBodyRing(0.29, 0.49, 0.71, 0.74, 0.67, 0.78, 0.75, 0.64, 0) },
    ];
    const zBodyMesh = new THREE.Mesh(buildLoftedCarShell(THREE, zBodyStations), paintMat);
    zBodyMesh.castShadow = true;
    zBodyMesh.receiveShadow = true;
    bodyGroup.add(zBodyMesh);

    // 2. Seamless Set-Back S30Z Fastback Hatch Glass Canopy + Sculpted Sapphire Blue Roof & Bright Chrome Trim (ZERO rollcage!)
    const zGlassStations = [
      { z: -0.50, pts: makeCarCanopyRing(0.77, 0.80, 0.82, 0.71, 0.68, 0.60) },
      { z: -0.18, pts: makeCarCanopyRing(0.79, 0.97, 1.06, 0.72, 0.66, 0.55) },
      { z: 0.16,  pts: makeCarCanopyRing(0.80, 1.05, 1.19, 0.73, 0.65, 0.53) },
      { z: 0.66,  pts: makeCarCanopyRing(0.81, 1.05, 1.18, 0.74, 0.66, 0.54) },
      { z: 1.18,  pts: makeCarCanopyRing(0.83, 0.98, 1.06, 0.74, 0.67, 0.57) },
      { z: 1.66,  pts: makeCarCanopyRing(0.82, 0.90, 0.94, 0.72, 0.67, 0.59) },
      { z: 1.92,  pts: makeCarCanopyRing(0.80, 0.83, 0.84, 0.69, 0.65, 0.58) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, zGlassStations), heroGlassMat));

    // Painted Deep Sapphire Blue curved S30 roof cap
    const zRoofStations = [
      { z: -0.02, pts: makeCarCanopyRing(1.10, 1.155, 1.195, 0.57, 0.55, 0.48) },
      { z: 0.40,  pts: makeCarCanopyRing(1.115, 1.17, 1.21, 0.575, 0.555, 0.485) },
      { z: 0.84,  pts: makeCarCanopyRing(1.07, 1.12, 1.16, 0.59, 0.565, 0.495) },
    ];
    const zRoofMesh = new THREE.Mesh(buildLoftedCarShell(THREE, zRoofStations), paintMat);
    zRoofMesh.castShadow = true;
    bodyGroup.add(zRoofMesh);

    // Minimalist cabin interior + classic sport headrests
    addMesh(new THREE.BoxGeometry(1.10, 0.18, 1.38), interiorMat, 0, 0.78, 0.42);
    for (const sx of [-0.25, 0.25]) {
      addMesh(new THREE.BoxGeometry(0.24, 0.22, 0.08), seatMat, sx, 0.96, 0.48, 0.18, 0, 0);
      addMesh(new THREE.BoxGeometry(0.17, 0.09, 0.07), seatMat, sx, 1.07, 0.51);
    }

    // Aggressive front chin air dam, recessed slatted grille, exposed silver intercooler & slim chrome bumper
    addMesh(new THREE.BoxGeometry(1.56, 0.11, 0.20), paintMat, 0, 0.24, -2.14);
    addMesh(new THREE.BoxGeometry(1.60, 0.038, 0.22), rubberMat, 0, 0.185, -2.15);
    addMesh(new THREE.BoxGeometry(1.16, 0.21, 0.07), satinBlackMat, 0, 0.39, -2.20);
    addMesh(new THREE.BoxGeometry(1.02, 0.15, 0.055), intercoolerMat, 0, 0.34, -2.22);
    for (const sy of [0.295, 0.34, 0.385]) {
      addMesh(new THREE.BoxGeometry(1.00, 0.015, 0.065), satinBlackMat, 0, sy, -2.225);
    }
    addMesh(new THREE.BoxGeometry(1.64, 0.058, 0.11), chromeMat, 0, 0.46, -2.235);

    for (const s of [-1, 1]) {
      // Curved Sapphire Blue fastback cant rails + iconic bright chrome S30Z window surround trim!
      const zRailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.69, 0.78, -0.46),
        new THREE.Vector3(s * 0.565, 1.09, -0.02),
        new THREE.Vector3(s * 0.555, 1.18, 0.52),
        new THREE.Vector3(s * 0.63, 1.03, 1.18),
        new THREE.Vector3(s * 0.70, 0.85, 1.88),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(zRailCurve, 22, 0.028, 8, false), paintMat));
      const zChromeTrim = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.71, 0.80, -0.26),
        new THREE.Vector3(s * 0.73, 0.82, 0.56),
        new THREE.Vector3(s * 0.70, 0.88, 1.24),
        new THREE.Vector3(s * 0.60, 1.10, 0.82),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(zChromeTrim, 16, 0.013, 6, false), chromeMat));

      addMesh(new THREE.BoxGeometry(0.22, 0.060, 0.055), amberLightMat, s * 0.62, 0.34, -2.21);
      // Deeply tunneled circular S30Z sugar-scoop headlight buckets
      const bucket = new THREE.CylinderGeometry(0.155, 0.175, 0.26, 16);
      bucket.rotateX(Math.PI * 0.5);
      addMesh(bucket, satinBlackMat, s * 0.62, 0.58, -2.07);
      const bezel = new THREE.TorusGeometry(0.142, 0.017, 8, 18);
      addMesh(bezel, chromeMat, s * 0.62, 0.58, -2.19);
      const lens = new THREE.CylinderGeometry(0.132, 0.132, 0.03, 16);
      lens.rotateX(Math.PI * 0.5);
      addMesh(lens, headLensMat, s * 0.62, 0.58, -2.16);

      // Curved bolt-on satin-charcoal ZG overfenders hugging the flush Watanabe wheels
      const fArch = new THREE.TorusGeometry(0.355, 0.044, 8, 20, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.885, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(0.375, 0.048, 8, 20, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 0.915, rearRadius, wheelBaseRearZ);

      // Sleek teardrop Sapphire Blue bullet mirrors & chrome door handles
      addMesh(new THREE.BoxGeometry(0.13, 0.030, 0.045), paintMat, s * 0.81, 0.81, -0.30);
      const mir = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), paintMat);
      mir.scale.set(1.20, 0.65, 1.05);
      mir.position.set(s * 0.91, 0.84, -0.30);
      bodyGroup.add(mir);
      addMesh(new THREE.BoxGeometry(0.024, 0.028, 0.15), chromeMat, s * 0.89, 0.66, 0.42);
    }
    headlightCoords = [[-0.62, 0.58, -2.20], [0.62, 0.58, -2.20]];

    // 3. Sculpted Curved Matte-Black S30Z Rear Ducktail Spoiler hugging the Kamm-tail edge cleanly
    const zDuckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.70, 0.825, 1.98),
      new THREE.Vector3(-0.36, 0.865, 2.04),
      new THREE.Vector3(0.0, 0.878, 2.055),
      new THREE.Vector3(0.36, 0.865, 2.04),
      new THREE.Vector3(0.70, 0.825, 1.98),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(zDuckCurve, 20, 0.032, 7, false), satinBlackMat));

    // 4. Recessed Satin-Black S30Z Tail Garnish Panel + Chrome-Framed Red/Amber Taillights + Chrome Bumperettes
    addMesh(new THREE.BoxGeometry(1.52, 0.23, 0.05), satinBlackMat, 0, 0.59, 2.095);
    for (const s of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.54, 0.155, 0.045), chromeMat, s * 0.47, 0.59, 2.12);
      addMesh(new THREE.BoxGeometry(0.34, 0.118, 0.05), brakeLightMat, s * 0.39, 0.59, 2.132);
      addMesh(new THREE.BoxGeometry(0.145, 0.118, 0.05), amberLightMat, s * 0.65, 0.59, 2.132);
      addMesh(new THREE.BoxGeometry(0.42, 0.068, 0.11), chromeMat, s * 0.58, 0.38, 2.14);
      addMesh(new THREE.BoxGeometry(0.075, 0.12, 0.12), rubberMat, s * 0.38, 0.39, 2.15);
    }
    addMesh(new THREE.BoxGeometry(0.56, 0.22, 0.03), satinBlackMat, 0, 0.41, 2.115);
    brakeFlarePositions.push([-0.42, 0.59, 2.20], [0.42, 0.59, 2.20]);

    // Twin side-by-side angled polished stainless JDM shotgun exhaust pipes on left-rear
    exhaustTipSpecs.push({ x: -0.52, y: 0.24, z: 2.16 }, { x: -0.35, y: 0.24, z: 2.16 });
  } else if (isR34) {
    // =========================================================================
    // 3. GT-R R34 — Nissan Skyline GT-R V·spec II (BNR34 · Organic Lofted Widebody Sculpt)
    // =========================================================================
    wheelBaseFrontZ = -1.32;
    wheelBaseRearZ = 1.28;
    trackFrontX = 0.800;
    trackRearX = 0.815;
    frontRadius = 0.33;
    rearRadius = 0.345;
    plateSpec = { code: 'BNR 34', top: '横浜 300', y: 0.42, z: 2.202 };

    // 1. Sculpted Muscular Widebody BNR34 Multi-Station Lofted Shell (sharp blistered fenders + proud GT-R stance!)
    const r34BodyStations = [
      // Aggressive squared-off BNR34 front bumper & carbon lip
      { z: -2.22, pts: makeCarBodyRing(0.20, 0.36, 0.56, 0.60, 0.78, 0.88, 0.86, 0.78, 0.01) },
      // Flat athletic hood & front headlight brow
      { z: -1.96, pts: makeCarBodyRing(0.20, 0.42, 0.69, 0.72, 0.84, 0.945, 0.925, 0.83, 0.01) },
      // Blistered front GT-R fender arch over front wheels
      { z: -1.32, pts: makeCarBodyRing(0.20, 0.46, 0.76, 0.78, 0.86, 0.98, 0.955, 0.85, 0.01) },
      // Windshield cowl base
      { z: -0.84, pts: makeCarBodyRing(0.20, 0.48, 0.80, 0.81, 0.84, 0.935, 0.915, 0.83, 0) },
      // Muscular mid-door waist
      { z: 0.0,   pts: makeCarBodyRing(0.20, 0.50, 0.82, 0.83, 0.84, 0.935, 0.915, 0.83, 0) },
      // Flaring widebody BNR34 rear blister haunches
      { z: 0.76,  pts: makeCarBodyRing(0.21, 0.53, 0.85, 0.86, 0.88, 1.005, 0.98, 0.86, 0) },
      // Peak rear blister width over fat rear GT-R wheels
      { z: 1.32,  pts: makeCarBodyRing(0.22, 0.56, 0.87, 0.88, 0.89, 1.015, 0.99, 0.86, 0) },
      // Athletic rear trunk deck
      { z: 1.84,  pts: makeCarBodyRing(0.23, 0.57, 0.86, 0.875, 0.86, 0.975, 0.95, 0.84, 0) },
      // Crisp upright BNR34 tail panel
      { z: 2.12,  pts: makeCarBodyRing(0.24, 0.56, 0.83, 0.855, 0.83, 0.935, 0.91, 0.81, 0) },
      { z: 2.17,  pts: makeCarBodyRing(0.26, 0.54, 0.80, 0.83, 0.78, 0.885, 0.86, 0.76, 0) },
    ];
    const r34BodyMesh = new THREE.Mesh(buildLoftedCarShell(THREE, r34BodyStations), paintMat);
    r34BodyMesh.castShadow = true;
    r34BodyMesh.receiveShadow = true;
    bodyGroup.add(r34BodyMesh);

    // 2. Seamless Muscular BNR34 Coupe Glass Greenhouse + Sculpted Sonic Silver Roof & Wide C-Pillars (ZERO rollcage!)
    const r34GlassStations = [
      { z: -0.84, pts: makeCarCanopyRing(0.79, 0.82, 0.84, 0.78, 0.75, 0.68) },
      { z: -0.52, pts: makeCarCanopyRing(0.81, 1.00, 1.11, 0.79, 0.73, 0.63) },
      { z: -0.22, pts: makeCarCanopyRing(0.82, 1.09, 1.255, 0.79, 0.72, 0.62) },
      { z: 0.36,  pts: makeCarCanopyRing(0.83, 1.10, 1.26, 0.79, 0.72, 0.62) },
      { z: 0.76,  pts: makeCarCanopyRing(0.85, 1.09, 1.24, 0.80, 0.73, 0.63) },
      { z: 1.14,  pts: makeCarCanopyRing(0.87, 1.00, 1.07, 0.80, 0.74, 0.65) },
      { z: 1.38,  pts: makeCarCanopyRing(0.87, 0.90, 0.91, 0.78, 0.74, 0.66) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, r34GlassStations), heroGlassMat));

    // Painted Sonic Metallic Silver sculpted R34 roof cap
    const r34RoofStations = [
      { z: -0.32, pts: makeCarCanopyRing(1.16, 1.22, 1.265, 0.665, 0.64, 0.57) },
      { z: 0.24,  pts: makeCarCanopyRing(1.175, 1.235, 1.28, 0.665, 0.64, 0.57) },
      { z: 0.78,  pts: makeCarCanopyRing(1.155, 1.215, 1.26, 0.675, 0.65, 0.58) },
    ];
    const r34RoofMesh = new THREE.Mesh(buildLoftedCarShell(THREE, r34RoofStations), paintMat);
    r34RoofMesh.castShadow = true;
    bodyGroup.add(r34RoofMesh);

    // Minimalist dark cabin interior + GT-R bucket headrests
    addMesh(new THREE.BoxGeometry(1.22, 0.18, 1.56), interiorMat, 0, 0.80, 0.12);
    for (const sx of [-0.28, 0.28]) {
      addMesh(new THREE.BoxGeometry(0.25, 0.24, 0.08), seatMat, sx, 0.99, 0.16, 0.14, 0, 0);
      addMesh(new THREE.BoxGeometry(0.18, 0.10, 0.07), seatMat, sx, 1.12, 0.19);
    }

    for (const s of [-1, 1]) {
      // Sculpted Metallic Silver A-pillar -> roof rail -> thick muscular R34 C-pillar
      const r34RailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.75, 0.80, -0.82),
        new THREE.Vector3(s * 0.64, 1.14, -0.34),
        new THREE.Vector3(s * 0.63, 1.24, 0.24),
        new THREE.Vector3(s * 0.64, 1.22, 0.76),
        new THREE.Vector3(s * 0.75, 0.98, 1.22),
        new THREE.Vector3(s * 0.78, 0.88, 1.40),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(r34RailCurve, 22, 0.036, 8, false), paintMat));
      // Thick swept metallic silver R34 C-pillar sail
      addExactStrut(THREE, bodyGroup, [s * 0.76, 0.88, 1.32], [s * 0.65, 1.21, 0.78], 0.12, 0.055, paintMat);

      // Dark wheel-well arch liners + carbon lower rocker skirts
      const fArch = new THREE.TorusGeometry(frontRadius + 0.025, 0.045, 8, 18, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.92, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(rearRadius + 0.025, 0.048, 8, 18, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 0.955, rearRadius, wheelBaseRearZ);

      addMesh(new THREE.BoxGeometry(0.09, 0.042, 1.92), carbonMat, s * 0.91, 0.195, -0.02);
      // Silver aero side mirrors & flush door handles
      addMesh(new THREE.BoxGeometry(0.14, 0.032, 0.048), paintMat, s * 0.86, 0.86, -0.60);
      const mir = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), paintMat);
      mir.scale.set(1.25, 0.62, 0.90);
      mir.position.set(s * 0.97, 0.89, -0.58);
      bodyGroup.add(mir);
      addMesh(new THREE.BoxGeometry(0.024, 0.030, 0.16), satinBlackMat, s * 0.94, 0.69, 0.14);
    }

    // V·spec II signature Woven Matte-Satin Carbon-Fiber Hood + recessed center NACA cooling duct
    const carbonHoodStations = [
      { z: -2.14, pts: makeCarCanopyRing(0.59, 0.63, 0.655, 0.64, 0.62, 0.54) },
      { z: -1.48, pts: makeCarCanopyRing(0.71, 0.755, 0.785, 0.69, 0.67, 0.58) },
      { z: -0.86, pts: makeCarCanopyRing(0.77, 0.805, 0.822, 0.70, 0.68, 0.59) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, carbonHoodStations), carbonMat));
    addMesh(new THREE.BoxGeometry(0.30, 0.022, 0.42), satinBlackMat, 0, 0.785, -1.48, -0.075, 0, 0);
    addMesh(new THREE.BoxGeometry(0.22, 0.018, 0.32), sootMat, 0, 0.790, -1.52, -0.075, 0, 0);

    // Aggressive R34 front bumper: carbon front splitter, wide silver intercooler core, side ducts, mesh grille & Xenon headlights
    addMesh(new THREE.BoxGeometry(1.80, 0.042, 0.22), carbonMat, 0, 0.195, -2.18);
    addMesh(new THREE.BoxGeometry(1.02, 0.19, 0.07), satinBlackMat, 0, 0.31, -2.23);
    addMesh(new THREE.BoxGeometry(0.94, 0.15, 0.055), intercoolerMat, 0, 0.31, -2.245);
    addMesh(new THREE.BoxGeometry(0.80, 0.105, 0.065), satinBlackMat, 0, 0.55, -2.22);
    addMesh(new THREE.BoxGeometry(0.11, 0.060, 0.035), brakeLightMat, 0.18, 0.55, -2.25);
    for (const s of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.26, 0.15, 0.07), satinBlackMat, s * 0.70, 0.31, -2.23);
      addMesh(new THREE.BoxGeometry(0.44, 0.125, 0.08), satinBlackMat, s * 0.64, 0.57, -2.20);
      addMesh(new THREE.BoxGeometry(0.38, 0.088, 0.045), headLensMat, s * 0.64, 0.57, -2.235);
    }
    headlightCoords = [[-0.64, 0.57, -2.26], [0.64, 0.57, -2.26]];

    // 3. High Bi-Plane R34 GT-R Rear Wing (sculpted silver endplates + carbon upper airfoil + lower deck plane)
    const r34WingEndplate = [
      [1.76, 0.85],
      [2.12, 0.85],
      [2.17, 1.20],
      [1.86, 1.20],
    ];
    const epGeo = extrudeSideProfile(THREE, r34WingEndplate, 0.055, { thickness: 0.015, size: 0.01, segments: 2 });
    for (const s of [-1, 1]) {
      addMesh(epGeo, paintMat, s * 0.80, 0, 0);
    }
    addMesh(new THREE.BoxGeometry(1.66, 0.052, 0.28), carbonMat, 0, 1.18, 2.02, 0.06, 0, 0);
    addMesh(new THREE.BoxGeometry(1.56, 0.034, 0.15), paintMat, 0, 1.00, 2.00);

    // 4. Iconic Asymmetric Quad Circular R34 "Afterburner" LED Taillights + Reverse Lamps + GT-R Badge
    const outerBezel = new THREE.TorusGeometry(0.115, 0.018, 8, 22);
    const outerLens = new THREE.CylinderGeometry(0.104, 0.104, 0.03, 22);
    outerLens.rotateX(Math.PI * 0.5);
    const innerBezel = new THREE.TorusGeometry(0.088, 0.016, 8, 20);
    const innerLens = new THREE.CylinderGeometry(0.078, 0.078, 0.03, 20);
    innerLens.rotateX(Math.PI * 0.5);
    for (const s of [-1, 1]) {
      addMesh(outerBezel, satinBlackMat, s * 0.67, 0.68, 2.178);
      addMesh(outerLens, brakeLightMat, s * 0.67, 0.68, 2.174);
      addMesh(innerBezel, satinBlackMat, s * 0.43, 0.68, 2.182);
      addMesh(innerLens, brakeLightMat, s * 0.43, 0.68, 2.178);
      addMesh(new THREE.BoxGeometry(0.145, 0.060, 0.032), reverseLightMat, s * 0.24, 0.63, 2.182);
      brakeFlarePositions.push([s * 0.67, 0.68, 2.25], [s * 0.43, 0.68, 2.25]);
    }
    addMesh(new THREE.BoxGeometry(0.12, 0.060, 0.028), brakeLightMat, 0.68, 0.50, 2.185);
    addMesh(new THREE.BoxGeometry(0.58, 0.23, 0.03), satinBlackMat, 0, 0.42, 2.18);

    // 5. Authentic V·spec II Woven-Carbon Rear Underbody Diffuser with 4 Crisp Vertical Strakes + Titanium Cannon Exhaust
    addMesh(new THREE.BoxGeometry(1.66, 0.13, 0.30), carbonMat, 0, 0.22, 2.06);
    for (const dx of [-0.52, -0.18, 0.18, 0.52]) {
      addMesh(new THREE.BoxGeometry(0.036, 0.145, 0.32), carbonMat, dx, 0.22, 2.08);
    }
    exhaustTipSpecs.push({ x: -0.60, y: 0.24, z: 2.22, wide: 1.25, titanium: true });
  } else if (isModel3) {
    // =========================================================================
    // 4. MODEL 3 — Official 2024-2026 Tesla Model 3 Highland (Stealth Grey Metallic)
    //    Rebuilt to match the official Tesla rear & elevated chase renderings:
    //    - Wide sculpted haunches + integrated body-colored upturned ducktail crest
    //    - Panoramic tinted fastback glass roof & smooth tapering body-colored C-pillars
    //    - Razor-sharp asymmetric C-shaped ("crab-claw") taillights (long tapered upper arm, shorter lower arm, luminous inner core)
    //    - Spaced "T E S L A" wordmark + horizontal trunk crease + curved trapezoidal trunk-lid seam & wide sleek white plate
    //    - Sculpted dark lower rear diffuser with bright upper arch border, dual slim horizontal red reflectors & undulating lower wave lip
    // =========================================================================
    wheelBaseFrontZ = -1.36;
    wheelBaseRearZ = 1.32;
    trackFrontX = 0.775;
    trackRearX = 0.790;
    frontRadius = 0.335;
    rearRadius = 0.34;
    plateSpec = { code: 'EV 2026', top: 'MODEL 3', y: 0.625, z: 2.150, w: 0.56, h: 0.145 };

    // Helper: smooth closed 3D lofted shell from front (-Z) to rear (+Z) with crisp flat-sculpted rear fascia cap
    const buildLoftedShell = (stations, rearBulge = 0.004) => {
      const ringPts = stations[0].pts.length;
      const positions = [];
      const indices = [];
      for (let k = 0; k < stations.length; k++) {
        const st = stations[k];
        for (let j = 0; j < ringPts; j++) {
          positions.push(st.pts[j][0], st.pts[j][1], st.z);
        }
      }
      for (let k = 0; k < stations.length - 1; k++) {
        const baseA = k * ringPts;
        const baseB = (k + 1) * ringPts;
        for (let j = 0; j < ringPts; j++) {
          const jn = (j + 1) % ringPts;
          const a = baseA + j;
          const b = baseA + jn;
          const c = baseB + jn;
          const d = baseB + j;
          indices.push(a, b, c, a, c, d);
        }
      }
      // Front cap (facing -Z)
      const cFrontIdx = positions.length / 3;
      const s0 = stations[0];
      let cy0 = 0;
      for (let j = 0; j < ringPts; j++) cy0 += s0.pts[j][1];
      positions.push(0, cy0 / ringPts, s0.z - 0.012);
      for (let j = 0; j < ringPts; j++) {
        const jn = (j + 1) % ringPts;
        indices.push(cFrontIdx, jn, j);
      }
      // Rear cap (facing +Z, crisp sculpted tailgate plane)
      const cRearIdx = positions.length / 3;
      const sLast = stations[stations.length - 1];
      const baseLast = (stations.length - 1) * ringPts;
      let cyL = 0;
      for (let j = 0; j < ringPts; j++) cyL += sLast.pts[j][1];
      positions.push(0, cyL / ringPts, sLast.z + rearBulge);
      for (let j = 0; j < ringPts; j++) {
        const jn = (j + 1) % ringPts;
        indices.push(cRearIdx, baseLast + j, baseLast + jn);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    // Build symmetrical 12-point smooth automotive cross-section (bottom -> right -> top -> left)
    const makeCarRing = (yBot, yMid, yBelt, yTop, wBot, wMid, wShoulder, wTop) => [
      [0, yBot],
      [wBot, yBot + 0.025],
      [wMid, yMid],
      [wShoulder, yBelt - 0.035],
      [wTop, yBelt + 0.015],
      [wTop * 0.56, yTop - 0.008],
      [0, yTop],
      [-wTop * 0.56, yTop - 0.008],
      [-wTop, yBelt + 0.015],
      [-wShoulder, yBelt - 0.035],
      [-wMid, yMid],
      [-wBot, yBot + 0.025],
    ];

    // 1. Sculpted Organic Model 3 Highland Body (wide planted haunches -> smooth body-colored upturned ducktail -> crisp rear tailgate!)
    const bodyStations = [
      // Razor grille-less Highland front nose tip
      { z: -2.22, pts: makeCarRing(0.24, 0.34, 0.44, 0.46, 0.62, 0.72, 0.68, 0.56) },
      // Sleek sloping nose & squinting headlight brow
      { z: -2.02, pts: makeCarRing(0.21, 0.40, 0.56, 0.59, 0.76, 0.87, 0.84, 0.72) },
      // Front fender crest over front wheels
      { z: -1.42, pts: makeCarRing(0.20, 0.46, 0.73, 0.75, 0.83, 0.945, 0.905, 0.78) },
      // Windshield cowl base
      { z: -0.84, pts: makeCarRing(0.20, 0.48, 0.81, 0.82, 0.82, 0.925, 0.895, 0.79) },
      // Mid-door sleek waist
      { z: -0.05, pts: makeCarRing(0.20, 0.50, 0.84, 0.85, 0.82, 0.935, 0.905, 0.80) },
      // Rising muscular rear fender haunch
      { z: 0.78,  pts: makeCarRing(0.21, 0.53, 0.875, 0.89, 0.85, 0.975, 0.95, 0.82) },
      // Widest sculpted rear quarter over tucked rear wheels
      { z: 1.34,  pts: makeCarRing(0.21, 0.56, 0.905, 0.92, 0.86, 0.99, 0.96, 0.82) },
      // Rear deck transition behind panoramic rear glass
      { z: 1.70,  pts: makeCarRing(0.22, 0.58, 0.915, 0.942, 0.83, 0.955, 0.925, 0.78) },
      // Integrated body-colored sculpted Highland upturned ducktail crest (no aftermarket black lip!)
      { z: 2.00,  pts: makeCarRing(0.23, 0.58, 0.905, 0.968, 0.79, 0.915, 0.885, 0.73) },
      // Rear tailgate shoulder bevel
      { z: 2.09,  pts: makeCarRing(0.23, 0.55, 0.875, 0.932, 0.75, 0.885, 0.855, 0.69) },
      // Clean vertical-sculpted Highland rear tailgate & lower bumper plane
      { z: 2.135, pts: makeCarRing(0.22, 0.50, 0.835, 0.880, 0.71, 0.845, 0.810, 0.64) },
    ];
    const m3BodyMesh = new THREE.Mesh(buildLoftedShell(bodyStations, 0.004), paintMat);
    m3BodyMesh.castShadow = true;
    m3BodyMesh.receiveShadow = true;
    bodyGroup.add(m3BodyMesh);

    // Subtle body-colored ducktail ridge catching crisp top highlights (matches photo-1 & photo-2!)
    const ducktailCrestCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.74, 0.905, 2.025),
      new THREE.Vector3(-0.38, 0.948, 2.055),
      new THREE.Vector3( 0.00, 0.962, 2.066),
      new THREE.Vector3( 0.38, 0.948, 2.055),
      new THREE.Vector3( 0.74, 0.905, 2.025),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ducktailCrestCurve, 22, 0.024, 8, false), paintMat));

    // 2. Seamless Teardrop Panoramic All-Glass Fastback Canopy (glossy dark tint showing sculpted cabin & headrests!)
    const makeGlassRing = (yBase, yMid, yPeak, wBase, wMid, wTop) => [
      [0, yBase - 0.02],
      [wBase, yBase],
      [wMid, yMid],
      [wTop, yPeak - 0.024],
      [wTop * 0.54, yPeak - 0.005],
      [0, yPeak],
      [-wTop * 0.54, yPeak - 0.005],
      [-wTop, yPeak - 0.024],
      [-wMid, yMid],
      [-wBase, yBase],
    ];
    const m3GlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b121c,
      metalness: 0.18,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.45,
      transparent: true,
      opacity: 0.84,
    });
    m3GlassMat.userData = { ...lock };

    const canopyStations = [
      { z: -0.84, pts: makeGlassRing(0.80, 0.82, 0.84, 0.75, 0.73, 0.67) },
      { z: -0.50, pts: makeGlassRing(0.82, 0.98, 1.07, 0.76, 0.70, 0.60) },
      { z: -0.10, pts: makeGlassRing(0.84, 1.10, 1.28, 0.77, 0.67, 0.55) },
      { z:  0.28, pts: makeGlassRing(0.85, 1.13, 1.31, 0.77, 0.67, 0.545) },
      { z:  0.68, pts: makeGlassRing(0.87, 1.11, 1.27, 0.77, 0.68, 0.545) },
      { z:  1.10, pts: makeGlassRing(0.89, 1.05, 1.16, 0.76, 0.68, 0.56) },
      { z:  1.46, pts: makeGlassRing(0.90, 0.98, 1.03, 0.73, 0.67, 0.59) },
      { z:  1.68, pts: makeGlassRing(0.90, 0.93, 0.945, 0.68, 0.64, 0.58) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedShell(canopyStations, 0.004), m3GlassMat));

    // Minimalist dark Tesla cabin interior visible cleanly through panoramic rear glass (front + rear headrests!)
    const m3SeatMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.78 });
    addMesh(new THREE.BoxGeometry(1.24, 0.18, 1.72), interiorMat, 0, 0.80, 0.24);
    for (const sx of [-0.28, 0.28]) {
      // Front sculpted Tesla seats + headrests
      addMesh(new THREE.BoxGeometry(0.24, 0.22, 0.08), m3SeatMat, sx, 0.99, 0.16, 0.16, 0, 0);
      addMesh(new THREE.BoxGeometry(0.18, 0.10, 0.07), m3SeatMat, sx, 1.11, 0.19);
      // Rear bench headrests visible through the panoramic rear glass (just like photo-1 & photo-2!)
      addMesh(new THREE.BoxGeometry(0.19, 0.12, 0.07), m3SeatMat, sx * 1.08, 1.02, 0.96, 0.12, 0, 0);
    }
    // Floating 15.4" center display
    addMesh(new THREE.BoxGeometry(0.28, 0.16, 0.02), new THREE.MeshBasicMaterial({ color: 0x74d4ff }), 0, 0.93, -0.44, -0.14, 0, 0);
    // Subtle high-mount center 3rd brake light tucked cleanly at base of panoramic rear glass
    addMesh(new THREE.BoxGeometry(0.42, 0.014, 0.020), brakeLightMat, 0, 1.255, 0.74, 0.34, 0, 0);

    // Sculpted Stealth-Grey Curved Roof Cant Rails / C-Pillars + Matte-Black Chrome-Delete Window Trim + Wing Mirrors
    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xdce6f2,
      emissive: 0x3b4858,
      emissiveIntensity: 0.45,
      metalness: 0.82,
      roughness: 0.12,
    });
    mirrorGlassMat.userData = { ...lock };

    for (const s of [-1, 1]) {
      // Smooth continuous body-colored A-pillar -> roof rail -> tapering C-pillar framing the panoramic glass (photo-2!)
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.72, 0.83, -0.80),
        new THREE.Vector3(s * 0.61, 1.08, -0.34),
        new THREE.Vector3(s * 0.545, 1.265, 0.24),
        new THREE.Vector3(s * 0.545, 1.235, 0.68),
        new THREE.Vector3(s * 0.635, 1.06, 1.24),
        new THREE.Vector3(s * 0.685, 0.935, 1.66),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.032, 8, false), paintMat));

      // Slim matte-black window surround & flush B-pillar
      const trimCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.755, 0.83, -0.68),
        new THREE.Vector3(s * 0.765, 0.86, 0.16),
        new THREE.Vector3(s * 0.755, 0.89, 1.06),
        new THREE.Vector3(s * 0.695, 0.96, 1.38),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(trimCurve, 14, 0.014, 6, false), satinBlackMat));
      addExactStrut(THREE, bodyGroup, [s * 0.755, 0.85, 0.24], [s * 0.56, 1.24, 0.24], 0.042, 0.020, satinBlackMat);

      // Sculpted dark wheel-well arch liners (wheels tucked cleanly inside wide fenders)
      const fArch = new THREE.TorusGeometry(frontRadius + 0.025, 0.046, 8, 18, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.905, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(rearRadius + 0.025, 0.050, 8, 18, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 0.935, rearRadius, wheelBaseRearZ);

      // Clean satin-black rocker sill skirt
      addMesh(new THREE.BoxGeometry(0.08, 0.045, 1.96), satinBlackMat, s * 0.885, 0.195, -0.02);

      // Sculpted Model 3 aero side wing mirrors with bright rear-facing mirror glass (visible in photo-1 & photo-2!)
      addMesh(new THREE.BoxGeometry(0.14, 0.026, 0.045), satinBlackMat, s * 0.855, 0.87, -0.56);
      const mirCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), paintMat);
      mirCap.scale.set(1.28, 0.62, 0.86);
      mirCap.position.set(s * 0.97, 0.89, -0.54);
      bodyGroup.add(mirCap);
      addMesh(new THREE.BoxGeometry(0.15, 0.072, 0.014), mirrorGlassMat, s * 0.975, 0.892, -0.472, 0, s * -0.10, 0);

      // Flush matte-black Highland front & rear door handles
      addMesh(new THREE.BoxGeometry(0.02, 0.024, 0.14), satinBlackMat, s * 0.94, 0.72, 0.04);
      addMesh(new THREE.BoxGeometry(0.02, 0.024, 0.14), satinBlackMat, s * 0.955, 0.75, 0.82);

      // Sleek squinting 2024-2026 Highland LED headlights + razor white DRL brow (tucked flush into sloping nose!)
      addMesh(new THREE.BoxGeometry(0.44, 0.048, 0.11), satinBlackMat, s * 0.58, 0.488, -2.075, 0.14, s * -0.28, 0);
      addMesh(new THREE.BoxGeometry(0.42, 0.022, 0.042), headLensMat, s * 0.59, 0.490, -2.118, 0.14, s * -0.28, 0);
      // Outer vertical Highland aero air-curtain intake slot
      addMesh(new THREE.BoxGeometry(0.045, 0.11, 0.04), satinBlackMat, s * 0.68, 0.34, -2.18);
    }
    headlightCoords = [[-0.60, 0.52, -2.16], [0.60, 0.52, -2.16]];

    // Clean grille-less nose + slim matte-black lower aero intake & subtle front splitter
    addMesh(new THREE.BoxGeometry(1.06, 0.085, 0.05), satinBlackMat, 0, 0.27, -2.21);
    addMesh(new THREE.BoxGeometry(1.52, 0.03, 0.16), satinBlackMat, 0, 0.20, -2.12);

    // 3. Official Highland Rear Taillights — Razor-Sharp Asymmetric C-Shaped ("Crab-Claw") LED Signature (photo-1 & photo-2!)
    //    Long tapering upper blade extending toward T E S L A, crisp angled outer corner, shorter lower return arm!
    const smokedTailHousingMat = new THREE.MeshPhysicalMaterial({
      color: 0x100507,
      roughness: 0.14,
      metalness: 0.20,
      clearcoat: 1.0,
      envMapIntensity: 0.85,
    });
    smokedTailHousingMat.userData = { ...lock };

    const highlandRedOuterMat = new THREE.MeshStandardMaterial({
      color: 0xc80008,
      emissive: 0xff0410,
      emissiveIntensity: 1.85,
      roughness: 0.18,
    });
    highlandRedOuterMat.userData = { ...lock };

    const highlandCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff1620,
      emissive: 0xff0a18,
      emissiveIntensity: 2.55,
      roughness: 0.14,
    });
    highlandCoreMat.userData = { ...lock };

    for (const s of [-1, 1]) {
      // Slim recessed dark smoked backing strictly BEHIND the glowing crimson C-blade (zero occlusion!)
      const backingFill = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.098, 0.018), smokedTailHousingMat);
      backingFill.position.set(s * 0.62, 0.782, 2.126);
      backingFill.rotation.y = s * -0.14;
      bodyGroup.add(backingFill);
      const cornerFill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.104, 0.020), smokedTailHousingMat);
      cornerFill.position.set(s * 0.79, 0.782, 2.082);
      cornerFill.rotation.y = s * -0.46;
      bodyGroup.add(cornerFill);

      // Continuous unobstructed blazing crimson-red asymmetric Highland C-blade (long upper arm -> sharp outer corner -> shorter lower arm!)
      const cBladeOuter = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.34,  0.818, 2.156), // sharp inner upper tip beside T E S L A
        new THREE.Vector3(s * 0.54,  0.824, 2.154), // long straight upper horizontal blade
        new THREE.Vector3(s * 0.73,  0.830, 2.134), // outer upper curve
        new THREE.Vector3(s * 0.835, 0.834, 2.084), // crisp outer upper apex
        new THREE.Vector3(s * 0.858, 0.782, 2.058), // crisp outer angled vertical spine
        new THREE.Vector3(s * 0.834, 0.734, 2.080), // outer lower corner turn
        new THREE.Vector3(s * 0.71,  0.730, 2.136), // shorter lower horizontal arm
        new THREE.Vector3(s * 0.56,  0.734, 2.154), // inner lower tip (shorter than upper arm!)
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cBladeOuter, 36, 0.0155, 8, false), highlandRedOuterMat));

      // Crisp inner luminous crimson LED filament core tracing the inner C-contour (photo-1 authentic double-line glow!)
      const cBladeCore = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.38,  0.814, 2.164),
        new THREE.Vector3(s * 0.56,  0.818, 2.162),
        new THREE.Vector3(s * 0.73,  0.820, 2.142),
        new THREE.Vector3(s * 0.816, 0.816, 2.098),
        new THREE.Vector3(s * 0.836, 0.782, 2.074),
        new THREE.Vector3(s * 0.814, 0.746, 2.096),
        new THREE.Vector3(s * 0.70,  0.742, 2.144),
        new THREE.Vector3(s * 0.58,  0.744, 2.162),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cBladeCore, 32, 0.007, 6, false), highlandCoreMat));

      brakeFlarePositions.push([s * 0.75, 0.785, 2.20]);
    }

    // 4. Crisp Spaced "T E S L A" Highland Rear Wordmark + Horizontal Trunk Character Crease (photo-1 & photo-2!)
    const wordMat = new THREE.MeshBasicMaterial({
      map: getTeslaWordmarkTexture(THREE),
      transparent: true,
      depthWrite: false,
    });
    const wordPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.056), wordMat);
    wordPlane.position.set(0, 0.812, 2.145);
    bodyGroup.add(wordPlane);

    // Signature straight horizontal trunk shadow crease connecting left & right taillights cleanly under T E S L A
    addMesh(new THREE.BoxGeometry(1.16, 0.011, 0.014), satinBlackMat, 0, 0.768, 2.141);

    // 5. Curved Trapezoidal Trunk-Lid Cutout Seam Framing the Sleek Wide White License Plate (photo-1 & photo-2!)
    const trunkSeamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.63, 0.755, 2.138),
      new THREE.Vector3(-0.57, 0.560, 2.141),
      new THREE.Vector3(-0.48, 0.495, 2.143),
      new THREE.Vector3( 0.00, 0.490, 2.144),
      new THREE.Vector3( 0.48, 0.495, 2.143),
      new THREE.Vector3( 0.57, 0.560, 2.141),
      new THREE.Vector3( 0.63, 0.755, 2.138),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(trunkSeamCurve, 30, 0.0075, 6, false), satinBlackMat));
    // Slim dark license plate frame + subtle overhead plate illumination bar
    addMesh(new THREE.BoxGeometry(0.585, 0.165, 0.016), satinBlackMat, 0, 0.625, 2.141);

    // 6. Signature Highland Sculpted Lower Rear Diffuser Valance (photo-1 & photo-2!)
    //    Deep gloss-black diffuser insert + bright sculpted upper arch outline + dual slim red reflectors + undulating lower wave lip!
    const highlandDiffuserMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e1015,
      roughness: 0.36,
      metalness: 0.18,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.45,
    });
    highlandDiffuserMat.userData = { ...lock };

    const diffuserAccentMat = new THREE.MeshStandardMaterial({
      color: 0xd6dde6,
      emissive: 0x454e5a,
      emissiveIntensity: 0.42,
      metalness: 0.62,
      roughness: 0.22,
      envMapIntensity: 0.75,
    });
    diffuserAccentMat.userData = { ...lock };

    // Clean deep-black lower rear diffuser valance recessed smoothly into lower bumper
    addMesh(new THREE.BoxGeometry(1.44, 0.175, 0.14), highlandDiffuserMat, 0, 0.295, 2.065);
    addMesh(new THREE.BoxGeometry(1.30, 0.155, 0.04), highlandDiffuserMat, 0, 0.298, 2.126);

    // Iconic bright sculpted upper diffuser arch border sweeping across top & curving down outer sides (photo-1 & photo-2!)
    const upperArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.75, 0.215, 2.092),
      new THREE.Vector3(-0.67, 0.360, 2.128),
      new THREE.Vector3(-0.56, 0.386, 2.142),
      new THREE.Vector3( 0.00, 0.392, 2.147),
      new THREE.Vector3( 0.56, 0.386, 2.142),
      new THREE.Vector3( 0.67, 0.360, 2.128),
      new THREE.Vector3( 0.75, 0.215, 2.092),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(upperArchCurve, 32, 0.0085, 6, false), diffuserAccentMat));

    // Dual razor-slim horizontal PURE CRIMSON-RED lower bumper reflectors tucked directly under the upper arch corners!
    const reflectorMat = new THREE.MeshStandardMaterial({
      color: 0xc80008,
      emissive: 0xff000c,
      emissiveIntensity: 1.45,
      roughness: 0.18,
    });
    reflectorMat.userData = { ...lock };
    for (const s of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.255, 0.022, 0.018), reflectorMat, s * 0.475, 0.362, 2.144, 0, s * -0.06, 0);
    }

    // Iconic undulating lower diffuser wave contour lip (rises smoothly across center, dips on sides — exact match to photo-1 & photo-2!)
    const lowerWaveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.68, 0.220, 2.118),
      new THREE.Vector3(-0.36, 0.222, 2.138),
      new THREE.Vector3(-0.20, 0.250, 2.144),
      new THREE.Vector3( 0.00, 0.254, 2.146),
      new THREE.Vector3( 0.20, 0.250, 2.144),
      new THREE.Vector3( 0.36, 0.222, 2.138),
      new THREE.Vector3( 0.68, 0.220, 2.118),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(lowerWaveCurve, 30, 0.0085, 6, false), diffuserAccentMat));

    // Hidden flush EV socket placeholders (flames stay hidden for EV in game3d.js)
    exhaustTipSpecs.push({ x: -0.36, y: 0.24, z: 2.14, evVent: true }, { x: 0.36, y: 0.24, z: 2.14, evVent: true });
  } else if (isModelY) {
    // =========================================================================
    // 4B. MODEL Y — 2026 Tesla Model Y Juniper (Pearl White Multi-Coat · Fastback EV SUV + Coast-to-Coast Light Bars)
    // =========================================================================
    wheelBaseFrontZ = -1.40;
    wheelBaseRearZ = 1.38;
    trackFrontX = 0.775;
    trackRearX = 0.790;
    frontRadius = 0.365;
    rearRadius = 0.37;
    plateSpec = { code: 'EV Y26', top: 'MODEL Y', y: 0.50, z: 2.248 };

    const buildLoftedShellY = (stations) => {
      const ringPts = stations[0].pts.length;
      const positions = [];
      const indices = [];
      for (let k = 0; k < stations.length; k++) {
        const st = stations[k];
        for (let j = 0; j < ringPts; j++) positions.push(st.pts[j][0], st.pts[j][1], st.z);
      }
      for (let k = 0; k < stations.length - 1; k++) {
        const baseA = k * ringPts;
        const baseB = (k + 1) * ringPts;
        for (let j = 0; j < ringPts; j++) {
          const jn = (j + 1) % ringPts;
          indices.push(baseA + j, baseA + jn, baseB + jn, baseA + j, baseB + jn, baseB + j);
        }
      }
      const cFrontIdx = positions.length / 3;
      const s0 = stations[0];
      let cy0 = 0;
      for (let j = 0; j < ringPts; j++) cy0 += s0.pts[j][1];
      positions.push(0, cy0 / ringPts, s0.z - 0.015);
      for (let j = 0; j < ringPts; j++) indices.push(cFrontIdx, (j + 1) % ringPts, j);
      const cRearIdx = positions.length / 3;
      const sLast = stations[stations.length - 1];
      const baseLast = (stations.length - 1) * ringPts;
      let cyL = 0;
      for (let j = 0; j < ringPts; j++) cyL += sLast.pts[j][1];
      positions.push(0, cyL / ringPts, sLast.z + 0.015);
      for (let j = 0; j < ringPts; j++) indices.push(cRearIdx, baseLast + j, baseLast + ((j + 1) % ringPts));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const makeSuvRing = (yBot, yMid, yBelt, yTop, wBot, wMid, wShoulder, wTop) => [
      [0, yBot],
      [wBot, yBot + 0.035],
      [wMid, yMid],
      [wShoulder, yBelt - 0.04],
      [wTop, yBelt + 0.02],
      [wTop * 0.56, yTop - 0.008],
      [0, yTop],
      [-wTop * 0.56, yTop - 0.008],
      [-wTop, yBelt + 0.02],
      [-wShoulder, yBelt - 0.04],
      [-wMid, yMid],
      [-wBot, yBot + 0.035],
    ];

    // 1. Taller, Fuller Sculpted 2026 Model Y Juniper Fastback SUV Body
    const myBodyStations = [
      { z: -2.28, pts: makeSuvRing(0.28, 0.44, 0.62, 0.65, 0.66, 0.78, 0.74, 0.62) },
      { z: -2.06, pts: makeSuvRing(0.25, 0.50, 0.74, 0.78, 0.80, 0.92, 0.89, 0.78) },
      { z: -1.44, pts: makeSuvRing(0.24, 0.56, 0.91, 0.94, 0.88, 0.99, 0.95, 0.84) },
      { z: -0.82, pts: makeSuvRing(0.24, 0.58, 0.97, 0.99, 0.87, 0.97, 0.94, 0.84) },
      { z:  0.00, pts: makeSuvRing(0.24, 0.60, 1.00, 1.02, 0.87, 0.98, 0.95, 0.85) },
      { z:  0.84, pts: makeSuvRing(0.25, 0.62, 1.03, 1.05, 0.89, 1.01, 0.98, 0.87) },
      { z:  1.42, pts: makeSuvRing(0.26, 0.65, 1.05, 1.07, 0.89, 1.015, 0.98, 0.86) },
      { z:  1.86, pts: makeSuvRing(0.28, 0.67, 1.05, 1.08, 0.84, 0.96, 0.92, 0.80) },
      { z:  2.12, pts: makeSuvRing(0.31, 0.67, 1.03, 1.085, 0.78, 0.90, 0.86, 0.74) },
      { z:  2.21, pts: makeSuvRing(0.34, 0.62, 0.98, 1.02, 0.72, 0.84, 0.79, 0.66) },
    ];
    const myBodyMesh = new THREE.Mesh(buildLoftedShellY(myBodyStations), paintMat);
    myBodyMesh.castShadow = true;
    myBodyMesh.receiveShadow = true;
    bodyGroup.add(myBodyMesh);

    // 2. Taller Panoramic All-Glass Fastback SUV Dome Canopy
    const makeGlassRingY = (yBase, yMid, yPeak, wBase, wMid, wTop) => [
      [0, yBase - 0.02],
      [wBase, yBase],
      [wMid, yMid],
      [wTop, yPeak - 0.03],
      [wTop * 0.52, yPeak - 0.006],
      [0, yPeak],
      [-wTop * 0.52, yPeak - 0.006],
      [-wTop, yPeak - 0.03],
      [-wMid, yMid],
      [-wBase, yBase],
    ];
    const myGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a1018,
      metalness: 0.16,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.90,
    });
    myGlassMat.userData = { ...lock };

    const myCanopyStations = [
      { z: -0.82, pts: makeGlassRingY(0.95, 0.98, 1.00, 0.81, 0.78, 0.72) },
      { z: -0.46, pts: makeGlassRingY(0.97, 1.18, 1.28, 0.82, 0.75, 0.65) },
      { z: -0.02, pts: makeGlassRingY(0.99, 1.32, 1.51, 0.83, 0.73, 0.61) },
      { z:  0.40, pts: makeGlassRingY(1.01, 1.36, 1.54, 0.83, 0.73, 0.60) },
      { z:  0.84, pts: makeGlassRingY(1.03, 1.33, 1.49, 0.83, 0.74, 0.60) },
      { z:  1.30, pts: makeGlassRingY(1.04, 1.24, 1.34, 0.81, 0.73, 0.61) },
      { z:  1.72, pts: makeGlassRingY(1.05, 1.14, 1.18, 0.77, 0.70, 0.62) },
      { z:  1.96, pts: makeGlassRingY(1.05, 1.07, 1.08, 0.72, 0.67, 0.61) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedShellY(myCanopyStations), myGlassMat));

    // Minimalist bright white-seat Tesla SUV cabin + floating center screen
    addMesh(new THREE.BoxGeometry(1.30, 0.22, 1.75), interiorMat, 0, 0.95, 0.18);
    for (const sx of [-0.30, 0.30]) {
      addMesh(new THREE.BoxGeometry(0.26, 0.26, 0.08), seatMat, sx, 1.18, 0.22, 0.16, 0, 0);
      addMesh(new THREE.BoxGeometry(0.19, 0.11, 0.07), seatMat, sx, 1.32, 0.25);
    }
    addMesh(new THREE.BoxGeometry(0.30, 0.17, 0.02), new THREE.MeshBasicMaterial({ color: 0x74d4ff }), 0, 1.12, -0.44, -0.14, 0, 0);

    // Sculpted Pearl-White Roof Cant Rails, Matte-Black SUV Fender Cladding & Flush Hardware
    for (const s of [-1, 1]) {
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.77, 0.98, -0.78),
        new THREE.Vector3(s * 0.65, 1.30, -0.26),
        new THREE.Vector3(s * 0.59, 1.50, 0.34),
        new THREE.Vector3(s * 0.59, 1.46, 0.84),
        new THREE.Vector3(s * 0.68, 1.24, 1.44),
        new THREE.Vector3(s * 0.73, 1.07, 1.92),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 22, 0.026, 8, false), paintMat));

      // Matte-black window surround + B-pillar
      const trimCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.81, 0.98, -0.66),
        new THREE.Vector3(s * 0.82, 1.01, 0.20),
        new THREE.Vector3(s * 0.81, 1.04, 1.15),
        new THREE.Vector3(s * 0.74, 1.12, 1.56),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(trimCurve, 14, 0.015, 6, false), satinBlackMat));
      addExactStrut(THREE, bodyGroup, [s * 0.81, 1.00, 0.28], [s * 0.61, 1.47, 0.28], 0.046, 0.022, satinBlackMat);

      // Matte-black SUV wheel-arch protective cladding & chunky lower rocker trim
      const fArch = new THREE.TorusGeometry(frontRadius + 0.032, 0.058, 8, 18, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.945, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(rearRadius + 0.032, 0.060, 8, 18, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 0.965, rearRadius, wheelBaseRearZ);
      addMesh(new THREE.BoxGeometry(0.10, 0.075, 2.04), satinBlackMat, s * 0.92, 0.245, -0.02);

      // Wing mirrors & flush matte-black handles
      addMesh(new THREE.BoxGeometry(0.15, 0.030, 0.048), satinBlackMat, s * 0.90, 1.03, -0.54);
      const mirCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), paintMat);
      mirCap.scale.set(1.28, 0.65, 0.88);
      mirCap.position.set(s * 1.02, 1.05, -0.52);
      bodyGroup.add(mirCap);
      addMesh(new THREE.BoxGeometry(0.022, 0.026, 0.145), satinBlackMat, s * 0.985, 0.87, 0.06);
      addMesh(new THREE.BoxGeometry(0.022, 0.026, 0.145), satinBlackMat, s * 0.995, 0.90, 0.88);

      // Lower recessed bumper matrix LED headlights + aero air curtain
      addMesh(new THREE.BoxGeometry(0.28, 0.068, 0.10), satinBlackMat, s * 0.64, 0.56, -2.18, 0.06, s * -0.18, 0);
      addMesh(new THREE.BoxGeometry(0.24, 0.040, 0.045), headLensMat, s * 0.64, 0.56, -2.215, 0.06, s * -0.18, 0);
    }

    // 3. Signature 2026 Model Y Juniper Full-Width Front Horizon White LED DRL Light Bar!
    const frontBarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 0.72, -2.14),
      new THREE.Vector3(-0.42, 0.735, -2.22),
      new THREE.Vector3( 0.00, 0.74, -2.245),
      new THREE.Vector3( 0.42, 0.735, -2.22),
      new THREE.Vector3( 0.78, 0.72, -2.14),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(frontBarCurve, 24, 0.022, 7, false), headLensMat));
    headlightCoords = [[-0.64, 0.58, -2.24], [0.64, 0.58, -2.24]];

    // Clean front lower aero grille & matte-black SUV skid lip
    addMesh(new THREE.BoxGeometry(1.14, 0.10, 0.05), satinBlackMat, 0, 0.34, -2.27);
    addMesh(new THREE.BoxGeometry(1.58, 0.045, 0.18), satinBlackMat, 0, 0.25, -2.18);

    // 4. Carbon-Black Tailgate Ducktail Spoiler Lip + High-Mount 3rd Brake Light (CHMSL)
    const spoilerCurveY = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.72, 1.045, 2.095),
      new THREE.Vector3(-0.36, 1.078, 2.135),
      new THREE.Vector3( 0.00, 1.090, 2.148),
      new THREE.Vector3( 0.36, 1.078, 2.135),
      new THREE.Vector3( 0.72, 1.045, 2.095),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(spoilerCurveY, 20, 0.025, 6, false), satinBlackMat));
    addMesh(new THREE.BoxGeometry(0.46, 0.018, 0.024), brakeLightMat, 0, 1.465, 0.96, 0.34, 0, 0);

    // 5. Signature 2026 Model Y Juniper Coast-to-Coast Straight Red Horizontal LED Light Bar!
    const juniperHousingMat = new THREE.MeshPhysicalMaterial({
      color: 0x160a0e,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 1.0,
      envMapIntensity: 0.85,
    });
    juniperHousingMat.userData = { ...lock };

    // Slim dark recessed tailgate housing behind the light bar (never occludes the red bar!)
    addMesh(new THREE.BoxGeometry(1.64, 0.082, 0.034), juniperHousingMat, 0, 0.918, 2.202);
    // Crisp, continuous STRAIGHT glowing crimson-red horizontal light bar spanning the entire rear tailgate
    addMesh(new THREE.BoxGeometry(1.62, 0.038, 0.030), brakeLightMat, 0, 0.920, 2.228);
    // Subtle straight indirect-glow crimson under-strip for Juniper diffused tailgate bar feel
    addMesh(new THREE.BoxGeometry(1.54, 0.016, 0.022), brakeLightMat, 0, 0.892, 2.222);

    // Subtle lower reflectors & flush reverse LED slits
    for (const s of [-1, 1]) {
      addMesh(new THREE.BoxGeometry(0.14, 0.016, 0.022), reverseLightMat, s * 0.62, 0.862, 2.214, 0, s * 0.14, 0);
      addMesh(new THREE.BoxGeometry(0.24, 0.022, 0.024), brakeLightMat, s * 0.58, 0.42, 2.185, 0, s * 0.20, 0);
    }
    brakeFlarePositions.push([-0.62, 0.92, 2.275], [0, 0.92, 2.278], [0.62, 0.92, 2.275]);

    // 6. Crisp Spaced Dark-Silver "T E S L A" Rear Wordmark + Recessed License Plate + SUV Rear Diffuser
    const wordMatY = new THREE.MeshBasicMaterial({
      map: getTeslaWordmarkTexture(THREE),
      color: 0xdbe4f0,
      transparent: true,
      depthWrite: false,
    });
    const wordPlaneY = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.072), wordMatY);
    wordPlaneY.position.set(0, 0.932, 2.264);
    bodyGroup.add(wordPlaneY);

    addMesh(new THREE.BoxGeometry(0.58, 0.24, 0.03), satinBlackMat, 0, 0.50, 2.226);
    addMesh(new THREE.BoxGeometry(0.38, 0.015, 0.018), reverseLightMat, 0, 0.615, 2.244);

    // Sculpted Matte-Black SUV Rear Diffuser Valance with 4 Aero Fins (ZERO exhaust pipes — pure EV!)
    addMesh(new THREE.BoxGeometry(1.52, 0.18, 0.26), satinBlackMat, 0, 0.30, 2.09);
    for (const dx of [-0.52, -0.18, 0.18, 0.52]) {
      addMesh(new THREE.BoxGeometry(0.036, 0.16, 0.28), satinBlackMat, dx, 0.295, 2.11);
    }
    exhaustTipSpecs.push({ x: -0.38, y: 0.28, z: 2.20, evVent: true }, { x: 0.38, y: 0.28, z: 2.20, evVent: true });
  } else if (isTofu) {
    // =========================================================================
    // 5. TOFU — Initial D AE86 Sprinter Trueno GT-APEX (High-Tech Two-Tone Panda · Organic Lofted Sculpt)
    // =========================================================================
    wheelBaseFrontZ = -1.24;
    wheelBaseRearZ = 1.22;
    trackFrontX = 0.765;
    trackRearX = 0.785;
    frontRadius = 0.305;
    rearRadius = 0.315;
    plateSpec = { code: '13-954', top: '群馬 55', y: 0.41, z: 2.105 };

    // 1. Crisp 1980s AE86 3-Door Hatchback Multi-Station Lofted Upper Body (Panda White!)
    const ae86BodyStations = [
      // Low sloping Trueno wedge nose (pop-up headlight prow)
      { z: -2.11, pts: makeCarBodyRing(0.24, 0.38, 0.54, 0.56, 0.72, 0.81, 0.79, 0.72, 0) },
      // Sleek sloping Trueno hood over retractable pop-up headlights
      { z: -1.82, pts: makeCarBodyRing(0.21, 0.42, 0.65, 0.67, 0.76, 0.86, 0.84, 0.76, 0.008) },
      // Crisp athletic front fender arch
      { z: -1.24, pts: makeCarBodyRing(0.20, 0.45, 0.73, 0.745, 0.78, 0.885, 0.86, 0.78, 0.008) },
      // Windshield cowl base
      { z: -0.76, pts: makeCarBodyRing(0.20, 0.47, 0.77, 0.78, 0.77, 0.87, 0.85, 0.77, 0) },
      // Clean straight AE86 door flanks
      { z: 0.14,  pts: makeCarBodyRing(0.20, 0.49, 0.79, 0.80, 0.77, 0.875, 0.855, 0.77, 0) },
      // Subtle flared rear hatchback quarter panels
      { z: 1.22,  pts: makeCarBodyRing(0.21, 0.52, 0.82, 0.83, 0.79, 0.90, 0.875, 0.78, 0) },
      // Tapered 3-door hatchback tail deck
      { z: 1.82,  pts: makeCarBodyRing(0.23, 0.53, 0.81, 0.82, 0.76, 0.865, 0.845, 0.75, 0) },
      { z: 2.04,  pts: makeCarBodyRing(0.25, 0.51, 0.77, 0.79, 0.73, 0.83, 0.81, 0.72, 0) },
      { z: 2.08,  pts: makeCarBodyRing(0.28, 0.49, 0.74, 0.76, 0.70, 0.795, 0.775, 0.68, 0) },
    ];
    const ae86BodyMesh = new THREE.Mesh(buildLoftedCarShell(THREE, ae86BodyStations), paintMat);
    ae86BodyMesh.castShadow = true;
    ae86BodyMesh.receiveShadow = true;
    bodyGroup.add(ae86BodyMesh);

    // 2. Iconic High-Tech Two-Tone PANDA Satin-Black Lower Body Skirt & Front/Rear Bumpers!
    const pandaSkirtStations = [
      { z: -2.13, pts: makeCarBodyRing(0.20, 0.34, 0.455, 0.465, 0.735, 0.83, 0.82, 0.75, 0) },
      { z: -1.78, pts: makeCarBodyRing(0.19, 0.35, 0.455, 0.465, 0.78, 0.878, 0.868, 0.79, 0) },
      { z: -1.24, pts: makeCarBodyRing(0.19, 0.35, 0.455, 0.465, 0.795, 0.896, 0.885, 0.80, 0) },
      { z: 0.14,  pts: makeCarBodyRing(0.19, 0.36, 0.465, 0.475, 0.785, 0.888, 0.878, 0.80, 0) },
      { z: 1.22,  pts: makeCarBodyRing(0.20, 0.37, 0.475, 0.485, 0.805, 0.912, 0.90, 0.81, 0) },
      { z: 2.05,  pts: makeCarBodyRing(0.24, 0.39, 0.485, 0.495, 0.745, 0.848, 0.838, 0.75, 0) },
      { z: 2.09,  pts: makeCarBodyRing(0.26, 0.39, 0.48, 0.49, 0.715, 0.812, 0.80, 0.72, 0) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, pandaSkirtStations), satinBlackMat));

    // 3. Seamless AE86 3-Door Hatchback Curved Glass Canopy + Panda White Roof Shell (ZERO rollcage!)
    const ae86GlassStations = [
      { z: -0.78, pts: makeCarCanopyRing(0.76, 0.79, 0.81, 0.74, 0.71, 0.63) },
      { z: -0.44, pts: makeCarCanopyRing(0.78, 0.98, 1.09, 0.75, 0.69, 0.59) },
      { z: -0.14, pts: makeCarCanopyRing(0.79, 1.07, 1.23, 0.75, 0.68, 0.58) },
      { z: 0.52,  pts: makeCarCanopyRing(0.80, 1.075, 1.23, 0.76, 0.69, 0.59) },
      { z: 0.98,  pts: makeCarCanopyRing(0.81, 1.03, 1.15, 0.76, 0.70, 0.61) },
      { z: 1.56,  pts: makeCarCanopyRing(0.82, 0.92, 0.97, 0.74, 0.69, 0.62) },
      { z: 1.94,  pts: makeCarCanopyRing(0.80, 0.83, 0.84, 0.71, 0.67, 0.60) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, ae86GlassStations), heroGlassMat));

    const ae86RoofStations = [
      { z: -0.24, pts: makeCarCanopyRing(1.135, 1.195, 1.24, 0.62, 0.595, 0.52) },
      { z: 0.24,  pts: makeCarCanopyRing(1.15, 1.21, 1.255, 0.62, 0.595, 0.52) },
      { z: 0.78,  pts: makeCarCanopyRing(1.12, 1.18, 1.225, 0.63, 0.605, 0.53) },
    ];
    const ae86RoofMesh = new THREE.Mesh(buildLoftedCarShell(THREE, ae86RoofStations), paintMat);
    ae86RoofMesh.castShadow = true;
    bodyGroup.add(ae86RoofMesh);

    // Classic AE86 interior + sport headrests
    addMesh(new THREE.BoxGeometry(1.14, 0.18, 1.48), interiorMat, 0, 0.77, 0.18);
    for (const sx of [-0.26, 0.26]) {
      addMesh(new THREE.BoxGeometry(0.24, 0.23, 0.08), seatMat, sx, 0.96, 0.22, 0.16, 0, 0);
      addMesh(new THREE.BoxGeometry(0.17, 0.09, 0.07), seatMat, sx, 1.08, 0.25);
    }

    // Iconic "藤原とうふ店 (自家用)" Door Lettering on right door panel (visible in 3/4 drift & attract views!)
    const tofuDoorMat = new THREE.MeshBasicMaterial({
      map: getFujiwaraDoorTexture(THREE),
      transparent: true,
      depthWrite: false,
    });
    const tofuDoorDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.20), tofuDoorMat);
    tofuDoorDecal.position.set(0.875, 0.61, 0.06);
    tofuDoorDecal.rotation.y = Math.PI / 2;
    bodyGroup.add(tofuDoorDecal);

    for (const s of [-1, 1]) {
      // Panda White curved A-pillar -> roof rail -> hatch pillar
      const a86Rail = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.71, 0.77, -0.76),
        new THREE.Vector3(s * 0.60, 1.12, -0.26),
        new THREE.Vector3(s * 0.59, 1.215, 0.30),
        new THREE.Vector3(s * 0.61, 1.175, 0.82),
        new THREE.Vector3(s * 0.69, 0.96, 1.48),
        new THREE.Vector3(s * 0.72, 0.83, 1.92),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(a86Rail, 22, 0.030, 8, false), paintMat));
      // Crisp satin-black B-pillar + Panda side beltline rub-strip
      addExactStrut(THREE, bodyGroup, [s * 0.75, 0.80, 0.36], [s * 0.61, 1.20, 0.36], 0.055, 0.025, satinBlackMat);
      addMesh(new THREE.BoxGeometry(0.03, 0.042, 3.62), satinBlackMat, s * 0.882, 0.505, -0.02);

      // Dark wheel-well arch liners
      const fArch = new THREE.TorusGeometry(frontRadius + 0.024, 0.042, 8, 18, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.86, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(rearRadius + 0.024, 0.044, 8, 18, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 0.88, rearRadius, wheelBaseRearZ);

      // Matte-black AE86 side mirrors & door handles
      addMesh(new THREE.BoxGeometry(0.13, 0.030, 0.045), satinBlackMat, s * 0.80, 0.83, -0.52);
      addMesh(new THREE.BoxGeometry(0.16, 0.088, 0.11), satinBlackMat, s * 0.90, 0.86, -0.50);
      addMesh(new THREE.BoxGeometry(0.024, 0.028, 0.15), satinBlackMat, s * 0.88, 0.68, 0.24);

      // Iconic retracted pop-up headlight lids on sloping Trueno hood + glowing bumper corner lamps
      addMesh(new THREE.BoxGeometry(0.32, 0.020, 0.28), satinBlackMat, s * 0.56, 0.635, -1.78, 0.16, 0, 0);
      addMesh(new THREE.BoxGeometry(0.28, 0.022, 0.24), paintMat, s * 0.56, 0.640, -1.78, 0.16, 0, 0);
      addMesh(new THREE.BoxGeometry(0.30, 0.068, 0.05), headLensMat, s * 0.56, 0.45, -2.125);
      addMesh(new THREE.BoxGeometry(0.14, 0.068, 0.05), amberLightMat, s * 0.76, 0.45, -2.115);
    }
    headlightCoords = [[-0.58, 0.46, -2.16], [0.58, 0.46, -2.16]];

    // Front black slatted intake & Trueno grille bar
    addMesh(new THREE.BoxGeometry(1.10, 0.11, 0.06), satinBlackMat, 0, 0.30, -2.13);
    addMesh(new THREE.BoxGeometry(0.92, 0.065, 0.05), satinBlackMat, 0, 0.49, -2.12);

    // 4. Subtle Matte-Black AE86 Rear Hatch Lip Spoiler hugging the hatch trailing edge
    const ae86LipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.70, 0.815, 1.98),
      new THREE.Vector3(-0.36, 0.845, 2.04),
      new THREE.Vector3(0.0, 0.855, 2.055),
      new THREE.Vector3(0.36, 0.845, 2.04),
      new THREE.Vector3(0.70, 0.815, 1.98),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ae86LipCurve, 18, 0.026, 6, false), satinBlackMat));

    // 5. Iconic AE86 Sprinter Trueno Horizontal Tail Lamp Clusters (black center garnish + red/amber/reverse bands!)
    addMesh(new THREE.BoxGeometry(1.54, 0.20, 0.05), satinBlackMat, 0, 0.625, 2.075);
    for (const s of [-1, 1]) {
      // Crisp wide crimson Sprinter Trueno brake bar + subtle horizontal black divider
      addMesh(new THREE.BoxGeometry(0.46, 0.135, 0.048), brakeLightMat, s * 0.44, 0.625, 2.092);
      addMesh(new THREE.BoxGeometry(0.48, 0.016, 0.054), satinBlackMat, s * 0.44, 0.625, 2.096);
      // Amber outer turn corner + crisp inner white reverse square
      addMesh(new THREE.BoxGeometry(0.14, 0.135, 0.048), amberLightMat, s * 0.72, 0.625, 2.088);
      addMesh(new THREE.BoxGeometry(0.11, 0.065, 0.052), reverseLightMat, s * 0.19, 0.625, 2.094);
      brakeFlarePositions.push([s * 0.52, 0.625, 2.18]);
    }
    // Recessed license plate pocket in Panda black lower bumper
    addMesh(new THREE.BoxGeometry(0.56, 0.22, 0.03), satinBlackMat, 0, 0.41, 2.085);
    // Single angled stainless touge exhaust tip on rear-left
    exhaustTipSpecs.push({ x: -0.52, y: 0.23, z: 2.13 });
  } else {
    // =========================================================================
    // 6. THE IMP — Bunta's Subaru Impreza WRX STI Type R Version V (GC8 · Sonic Blue Mica · Organic Lofted Sculpt)
    // =========================================================================
    wheelBaseFrontZ = -1.28;
    wheelBaseRearZ = 1.24;
    trackFrontX = 0.785;
    trackRearX = 0.800;
    frontRadius = 0.32;
    rearRadius = 0.33;
    plateSpec = { code: '13-600', top: '群馬 52', y: 0.42, z: 2.142 };

    // 1. Muscular 2-Door GC8 WRX STI Type R Multi-Station Lofted Coupe Body (taut rally shoulders & clean wheel arches!)
    const gc8BodyStations = [
      // Aggressive Version V rally front bumper with circular fog pods
      { z: -2.16, pts: makeCarBodyRing(0.21, 0.36, 0.54, 0.57, 0.74, 0.84, 0.82, 0.73, 0.008) },
      // Flat rally hood & aggressive crystal headlight brow
      { z: -1.88, pts: makeCarBodyRing(0.20, 0.42, 0.67, 0.70, 0.80, 0.905, 0.885, 0.79, 0.012) },
      // Sculpted GC8 front rally fender arch
      { z: -1.28, pts: makeCarBodyRing(0.20, 0.46, 0.75, 0.77, 0.82, 0.935, 0.91, 0.81, 0.01) },
      // Windshield cowl base
      { z: -0.80, pts: makeCarBodyRing(0.20, 0.48, 0.79, 0.80, 0.81, 0.905, 0.885, 0.80, 0) },
      // Muscular 2-door GC8 flank
      { z: 0.06,  pts: makeCarBodyRing(0.20, 0.50, 0.81, 0.82, 0.81, 0.91, 0.89, 0.80, 0) },
      // Taut GC8 wide rear quarter haunches over gold rally wheels
      { z: 1.24,  pts: makeCarBodyRing(0.21, 0.54, 0.85, 0.86, 0.83, 0.95, 0.925, 0.82, 0) },
      // Short crisp GC8 trunk deck
      { z: 1.82,  pts: makeCarBodyRing(0.23, 0.55, 0.84, 0.855, 0.80, 0.915, 0.89, 0.79, 0) },
      // Upright GC8 WRX rear fascia
      { z: 2.08,  pts: makeCarBodyRing(0.25, 0.53, 0.80, 0.82, 0.76, 0.87, 0.845, 0.75, 0) },
      { z: 2.12,  pts: makeCarBodyRing(0.28, 0.51, 0.77, 0.79, 0.72, 0.83, 0.80, 0.71, 0) },
    ];
    const gc8BodyMesh = new THREE.Mesh(buildLoftedCarShell(THREE, gc8BodyStations), paintMat);
    gc8BodyMesh.castShadow = true;
    gc8BodyMesh.receiveShadow = true;
    bodyGroup.add(gc8BodyMesh);

    // 2. Seamless GC8 2-Door Coupe Curved Glass Greenhouse + Sonic Blue Mica Roof Shell (ZERO rollcage!)
    const gc8GlassStations = [
      { z: -0.82, pts: makeCarCanopyRing(0.78, 0.81, 0.83, 0.75, 0.72, 0.65) },
      { z: -0.48, pts: makeCarCanopyRing(0.80, 1.00, 1.11, 0.76, 0.70, 0.61) },
      { z: -0.18, pts: makeCarCanopyRing(0.81, 1.09, 1.245, 0.76, 0.69, 0.60) },
      { z: 0.42,  pts: makeCarCanopyRing(0.82, 1.10, 1.25, 0.77, 0.70, 0.60) },
      { z: 0.80,  pts: makeCarCanopyRing(0.84, 1.08, 1.225, 0.77, 0.71, 0.61) },
      { z: 1.18,  pts: makeCarCanopyRing(0.85, 0.99, 1.06, 0.76, 0.71, 0.63) },
      { z: 1.44,  pts: makeCarCanopyRing(0.85, 0.89, 0.90, 0.74, 0.70, 0.63) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, gc8GlassStations), heroGlassMat));

    const gc8RoofStations = [
      { z: -0.28, pts: makeCarCanopyRing(1.15, 1.21, 1.255, 0.64, 0.615, 0.545) },
      { z: 0.28,  pts: makeCarCanopyRing(1.165, 1.225, 1.27, 0.64, 0.615, 0.545) },
      { z: 0.80,  pts: makeCarCanopyRing(1.14, 1.20, 1.245, 0.65, 0.625, 0.555) },
    ];
    const gc8RoofMesh = new THREE.Mesh(buildLoftedCarShell(THREE, gc8RoofStations), paintMat);
    gc8RoofMesh.castShadow = true;
    bodyGroup.add(gc8RoofMesh);

    // Rally interior + twin bucket headrests
    addMesh(new THREE.BoxGeometry(1.18, 0.18, 1.52), interiorMat, 0, 0.79, 0.14);
    for (const sx of [-0.27, 0.27]) {
      addMesh(new THREE.BoxGeometry(0.25, 0.24, 0.08), seatMat, sx, 0.98, 0.18, 0.14, 0, 0);
      addMesh(new THREE.BoxGeometry(0.18, 0.10, 0.07), seatMat, sx, 1.11, 0.21);
    }

    // 3. Signature Sculpted Central STI Intercooler Hood Scoop + Twin Side Hood Vents!
    const scoopStations = [
      { z: -1.56, pts: makeCarCanopyRing(0.73, 0.78, 0.815, 0.30, 0.28, 0.24) },
      { z: -1.32, pts: makeCarCanopyRing(0.75, 0.825, 0.855, 0.33, 0.31, 0.26) },
      { z: -1.04, pts: makeCarCanopyRing(0.78, 0.81, 0.82, 0.29, 0.27, 0.23) },
    ];
    bodyGroup.add(new THREE.Mesh(buildLoftedCarShell(THREE, scoopStations), paintMat));
    // Dark recessed mouth inside STI hood scoop facing forward (-Z)
    addMesh(new THREE.BoxGeometry(0.46, 0.075, 0.06), sootMat, 0, 0.79, -1.555);
    for (const s of [-1, 1]) {
      // Twin angled GC8 hood heat-extraction vents flanking the central scoop
      addMesh(new THREE.BoxGeometry(0.18, 0.022, 0.28), satinBlackMat, s * 0.48, 0.755, -1.30, -0.07, 0, 0);

      // Sonic Blue curved A-pillar -> roof rail -> C-pillar
      const gc8Rail = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.72, 0.79, -0.80),
        new THREE.Vector3(s * 0.62, 1.13, -0.30),
        new THREE.Vector3(s * 0.61, 1.23, 0.28),
        new THREE.Vector3(s * 0.62, 1.21, 0.78),
        new THREE.Vector3(s * 0.72, 0.98, 1.22),
        new THREE.Vector3(s * 0.74, 0.87, 1.44),
      ]);
      bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(gc8Rail, 22, 0.032, 8, false), paintMat));
      addExactStrut(THREE, bodyGroup, [s * 0.73, 0.87, 1.36], [s * 0.63, 1.20, 0.80], 0.10, 0.048, paintMat);

      // Dark wheel-well arch liners + Sonic Blue side skirts + aero mirrors
      const fArch = new THREE.TorusGeometry(frontRadius + 0.024, 0.044, 8, 18, Math.PI);
      fArch.rotateY(Math.PI * 0.5);
      addMesh(fArch, satinBlackMat, s * 0.89, frontRadius, wheelBaseFrontZ);
      const rArch = new THREE.TorusGeometry(rearRadius + 0.024, 0.046, 8, 18, Math.PI);
      rArch.rotateY(Math.PI * 0.5);
      addMesh(rArch, satinBlackMat, s * 0.92, rearRadius, wheelBaseRearZ);
      addMesh(new THREE.BoxGeometry(0.08, 0.055, 1.86), paintMat, s * 0.88, 0.21, -0.02);

      addMesh(new THREE.BoxGeometry(0.13, 0.030, 0.045), paintMat, s * 0.83, 0.85, -0.56);
      const mir = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), paintMat);
      mir.scale.set(1.22, 0.62, 0.88);
      mir.position.set(s * 0.94, 0.88, -0.54);
      bodyGroup.add(mir);
      addMesh(new THREE.BoxGeometry(0.024, 0.028, 0.15), paintMat, s * 0.915, 0.68, 0.14);

      // Aggressive GC8 crystal rectangular headlights + iconic LARGE round yellow/amber rally fog lamps!
      addMesh(new THREE.BoxGeometry(0.42, 0.125, 0.08), satinBlackMat, s * 0.60, 0.56, -2.14);
      addMesh(new THREE.BoxGeometry(0.37, 0.092, 0.045), headLensMat, s * 0.60, 0.56, -2.172);
      const fogPod = new THREE.CylinderGeometry(0.105, 0.105, 0.05, 16);
      fogPod.rotateX(Math.PI * 0.5);
      addMesh(fogPod, amberLightMat, s * 0.62, 0.34, -2.165);
      const fogRing = new THREE.TorusGeometry(0.11, 0.014, 6, 16);
      addMesh(fogRing, satinBlackMat, s * 0.62, 0.34, -2.185);
    }
    headlightCoords = [[-0.60, 0.56, -2.20], [0.60, 0.56, -2.20]];

    // Front STI mesh grille + iconic pink/magenta "i" Impreza badge + lower intercooler intake
    addMesh(new THREE.BoxGeometry(0.76, 0.11, 0.06), satinBlackMat, 0, 0.55, -2.16);
    addMesh(new THREE.BoxGeometry(0.10, 0.068, 0.035), new THREE.MeshBasicMaterial({ color: 0xff2c88 }), 0, 0.55, -2.185);
    addMesh(new THREE.BoxGeometry(0.92, 0.16, 0.06), satinBlackMat, 0, 0.31, -2.17);
    addMesh(new THREE.BoxGeometry(0.84, 0.12, 0.05), intercoolerMat, 0, 0.31, -2.18);
    addMesh(new THREE.BoxGeometry(1.72, 0.038, 0.18), satinBlackMat, 0, 0.195, -2.12);

    // 4. Iconic Tall Sweeping GC8 Version V STI Rear Wing (curved Sonic Blue endplates + thick cambered airfoil!)
    const stiEndplate = [
      [1.70, 0.84],
      [2.06, 0.84],
      [2.13, 1.24],
      [1.82, 1.24],
    ];
    const stiEpGeo = extrudeSideProfile(THREE, stiEndplate, 0.055, { thickness: 0.015, size: 0.01, segments: 2 });
    for (const s of [-1, 1]) {
      addMesh(stiEpGeo, paintMat, s * 0.77, 0, 0);
    }
    const stiWingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 1.22, 1.98),
      new THREE.Vector3(-0.38, 1.245, 2.00),
      new THREE.Vector3(0.0, 1.255, 2.01),
      new THREE.Vector3(0.38, 1.245, 2.00),
      new THREE.Vector3(0.78, 1.22, 1.98),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stiWingCurve, 18, 0.032, 6, false), paintMat));
    addMesh(new THREE.BoxGeometry(1.56, 0.048, 0.28), paintMat, 0, 1.23, 1.99, 0.06, 0, 0);
    // Subtle center high-mount LED brake strip on rear edge of STI wing
    addMesh(new THREE.BoxGeometry(0.42, 0.022, 0.025), brakeLightMat, 0, 1.225, 2.135);

    // 5. Iconic GC8 WRX STI Horizontal Two-Tone Red-Over-Clear/Amber Taillights + Pink STI Trunk Badge
    for (const s of [-1, 1]) {
      // Smoked backing housing wrapping the GC8 rear corner
      addMesh(new THREE.BoxGeometry(0.48, 0.165, 0.055), satinBlackMat, s * 0.56, 0.67, 2.105, 0, s * 0.14, 0);
      // Lower crisp glowing crimson brake bar
      addMesh(new THREE.BoxGeometry(0.44, 0.075, 0.052), brakeLightMat, s * 0.56, 0.635, 2.122, 0, s * 0.14, 0);
      // Upper clear/white reverse inner + amber outer turn band
      addMesh(new THREE.BoxGeometry(0.24, 0.062, 0.050), reverseLightMat, s * 0.48, 0.708, 2.124, 0, s * 0.14, 0);
      addMesh(new THREE.BoxGeometry(0.16, 0.062, 0.050), amberLightMat, s * 0.70, 0.708, 2.112, 0, s * 0.14, 0);
      brakeFlarePositions.push([s * 0.58, 0.65, 2.20]);
    }
    // Signature pink STI emblem on right rear trunk lid
    addMesh(new THREE.BoxGeometry(0.11, 0.055, 0.026), new THREE.MeshBasicMaterial({ color: 0xff2c88 }), 0.66, 0.52, 2.132);
    // Recessed license plate pocket & subtle rear diffuser valance
    addMesh(new THREE.BoxGeometry(0.56, 0.22, 0.03), satinBlackMat, 0, 0.42, 2.12);
    addMesh(new THREE.BoxGeometry(1.54, 0.10, 0.22), satinBlackMat, 0, 0.23, 2.02);

    // Single throaty large-bore stainless Boxer rally cannon exhaust on rear-right (classic Impreza layout!)
    exhaustTipSpecs.push({ x: 0.56, y: 0.235, z: 2.16, wide: 1.18 });
  }

  // --- 2. Crisp Illuminated Japanese License Plate (Mounted Proud of Rear Bumper — Zero Clipping!) ---
  const plateTex = getJapanesePlateTexture(THREE, plateSpec.code, plateSpec.top);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    color: 0xffffff,
    emissive: 0xfff8e6,
    emissiveMap: plateTex,
    emissiveIntensity: 0.24,
    roughness: 0.48,
    metalness: 0.08,
    envMapIntensity: 0.25,
  });
  plateMat.userData = { ...lock };
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(plateSpec.w || 0.52, plateSpec.h || 0.21), plateMat);
  plateMesh.position.set(0, plateSpec.y, plateSpec.z);
  bodyGroup.add(plateMesh);

  // --- 3. Bespoke Deep-Dish Wheels (BBS / Watanabe / Photon / Rally Gold STI / R34 6-Spoke + Painted Calipers) ---
  const wheelStyle = isBlackbird
    ? 'bbs'
    : (isDevilZ || isTofu)
      ? 'watanabe'
      : isModel3
        ? 'photon'
        : 'r34';
  const wheelMats = {
    tireMat: rubberMat,
    alloyLipMat: new THREE.MeshStandardMaterial({
      color: isImp ? 0xebc24c : isModel3 ? 0x454d5a : 0xd0d6de,
      metalness: isImp ? 0.62 : 0.42,
      roughness: isModel3 ? 0.34 : 0.26,
      envMapIntensity: isImp ? 0.58 : 0.36,
    }),
    barrelDarkMat: new THREE.MeshStandardMaterial({
      color: 0x161920,
      metalness: 0.28,
      roughness: 0.58,
      envMapIntensity: 0.22,
    }),
    spokeMat: new THREE.MeshStandardMaterial({
      color: isImp
        ? 0xe0b43c // Iconic Subaru WRC Rally Gold 6-spoke wheels!
        : isTofu
          ? 0x22262e // Classic Matte-Charcoal RS Watanabe 8-spokes!
          : isBlackbird
            ? 0x2c313b
            : isDevilZ
              ? 0x343a44
              : isModel3
                ? 0x2b313c
                : 0x525a68,
      metalness: isImp ? 0.62 : 0.40,
      roughness: isImp ? 0.26 : 0.34,
      envMapIntensity: isImp ? 0.56 : 0.34,
    }),
    centerCapMat: new THREE.MeshStandardMaterial({
      color: (isBlackbird || isImp) ? 0xe0b542 : (isModel3 || isTofu) ? 0x262b35 : 0xc6ced8,
      metalness: 0.48,
      roughness: 0.26,
      envMapIntensity: 0.34,
    }),
    rotorMat: new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      metalness: 0.48,
      roughness: 0.36,
      envMapIntensity: 0.32,
    }),
    caliperMat: new THREE.MeshStandardMaterial({
      color: (isBlackbird || isModel3 || isImp) ? 0xd91c22 : (isDevilZ || isTofu) ? 0x626c7a : 0xe4a520,
      metalness: 0.38,
      roughness: 0.32,
      envMapIntensity: 0.34,
    }),
  };
  Object.values(wheelMats).forEach((m) => { m.userData = { ...lock }; });

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-trackFrontX, frontRadius, wheelBaseFrontZ);
  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(trackFrontX, frontRadius, wheelBaseFrontZ);
  group.add(frontLeftPivot, frontRightPivot);

  const fWheelW = (isModel3 || isTofu) ? 0.24 : isImp ? 0.26 : 0.28;
  const rWheelW = isTofu ? 0.26 : (isModel3 || isImp) ? 0.28 : 0.35;
  const flWheel = createProHeroWheel(THREE, wheelStyle, frontRadius, fWheelW, false, wheelMats);
  const frWheel = createProHeroWheel(THREE, wheelStyle, frontRadius, fWheelW, true, wheelMats);
  frontLeftPivot.add(flWheel);
  frontRightPivot.add(frWheel);

  const rlWheel = createProHeroWheel(THREE, wheelStyle, rearRadius, rWheelW, false, wheelMats);
  rlWheel.position.set(-trackRearX, rearRadius, wheelBaseRearZ);
  const rrWheel = createProHeroWheel(THREE, wheelStyle, rearRadius, rWheelW, true, wheelMats);
  rrWheel.position.set(trackRearX, rearRadius, wheelBaseRearZ);
  group.add(rlWheel, rrWheel);

  const frontWheels = [flWheel, frWheel];
  const rearWheels = [rlWheel, rrWheel];
  const wheels = [flWheel, frWheel, rlWheel, rrWheel];

  // --- 4. Additive Brake Light Flare Sprites ---
  const brakeLightFlares = [];
  for (const [bx, by, bz] of brakeFlarePositions) {
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures?.glow || null,
      color: 0xff261a,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    fl.position.set(bx, by, bz);
    fl.scale.set(0.60, 0.60, 1);
    bodyGroup.add(fl);
    brakeLightFlares.push(fl);
  }

  // --- 5. Exhaust Pipes (Stainless + Dark Soot Bore + Optional Titanium Burnt Ring), Sockets & Flames ---
  const exhaustSockets = [];
  const flames = [];
  for (let i = 0; i < exhaustTipSpecs.length; i++) {
    const sp = exhaustTipSpecs[i];
    const pipeR = sp.wide ? 0.080 : 0.056;
    if (!sp.evVent) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(pipeR, pipeR * 0.94, 0.26, 16), exhaustSteelMat);
      pipe.rotation.x = Math.PI * 0.5;
      pipe.position.set(sp.x, sp.y, sp.z - 0.07);
      bodyGroup.add(pipe);

      if (sp.titanium) {
        const tipRing = new THREE.Mesh(new THREE.TorusGeometry(pipeR * 0.96, 0.012, 8, 18), burntTipMat);
        tipRing.position.set(sp.x, sp.y, sp.z + 0.055);
        bodyGroup.add(tipRing);
      }

      const bore = new THREE.Mesh(new THREE.CylinderGeometry(pipeR * 0.74, pipeR * 0.74, 0.05, 14), sootMat);
      bore.rotation.x = Math.PI * 0.5;
      bore.position.set(sp.x, sp.y, sp.z + 0.045);
      bodyGroup.add(bore);
    }

    const anchor = new THREE.Object3D();
    anchor.name = `exhaustSocket_${i}`;
    anchor.position.set(sp.x, sp.y, sp.z + 0.08);
    bodyGroup.add(anchor);
    exhaustSockets.push(anchor);

    const fg = new THREE.Group();
    const outerGeo = new THREE.ConeGeometry(pipeR * 1.42, 0.82, 10);
    outerGeo.rotateX(Math.PI * 0.5);
    outerGeo.translate(0, 0, 0.41);
    const coreGeo = new THREE.ConeGeometry(pipeR * 0.82, 0.52, 8);
    coreGeo.rotateX(Math.PI * 0.5);
    coreGeo.translate(0, 0, 0.26);
    const outer = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({
      color: 0xff6a1a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
      color: 0x8ae8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    fg.add(outer, core);
    fg.visible = false;
    anchor.add(fg);
    flames.push(fg);
  }

  // --- 6. Universal Ground Contact & Diffuser Sockets ---
  const frontLeftContact = new THREE.Object3D();
  frontLeftContact.name = 'frontLeftContact';
  frontLeftContact.position.set(-trackFrontX, 0.02, wheelBaseFrontZ);
  group.add(frontLeftContact);

  const frontRightContact = new THREE.Object3D();
  frontRightContact.name = 'frontRightContact';
  frontRightContact.position.set(trackFrontX, 0.02, wheelBaseFrontZ);
  group.add(frontRightContact);

  const rearLeftContact = new THREE.Object3D();
  rearLeftContact.name = 'rearLeftContact';
  rearLeftContact.position.set(-trackRearX, 0.02, wheelBaseRearZ);
  group.add(rearLeftContact);

  const rearRightContact = new THREE.Object3D();
  rearRightContact.name = 'rearRightContact';
  rearRightContact.position.set(trackRearX, 0.02, wheelBaseRearZ);
  group.add(rearRightContact);

  const diffuserEdge = new THREE.Object3D();
  diffuserEdge.name = 'diffuserEdge';
  diffuserEdge.position.set(0, 0.15, isR34 ? 2.18 : 2.12);
  bodyGroup.add(diffuserEdge);

  // --- 7. Enhanced Dual-Layer Additive Headlight Cones, Crisp DRL Flares & Asphalt Light Pool ---
  const headlightGroup = new THREE.Group();
  headlightGroup.name = 'headlightGroup';
  const isCoolLed = isR34 || isModel3 || isModelY;
  const beamConeMat = new THREE.MeshBasicMaterial({
    color: isCoolLed ? 0xdaf2ff : 0xfff0cc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreConeMat = new THREE.MeshBasicMaterial({
    color: isCoolLed ? 0xf2fbff : 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures?.glow || null,
    color: isCoolLed ? 0xcceeff : 0xffecc0,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lensFlareMat = new THREE.SpriteMaterial({
    map: textures?.glow || null,
    color: isCoolLed ? 0xecfaff : 0xfff8e2,
    transparent: true,
    opacity: 0.30,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coneGeo = new THREE.ConeGeometry(0.92, 16.0, 12, 1, true);
  coneGeo.rotateX(Math.PI * 0.5);
  coneGeo.translate(0, 0, -8.0);
  const coreGeo = new THREE.ConeGeometry(0.42, 12.0, 10, 1, true);
  coreGeo.rotateX(Math.PI * 0.5);
  coreGeo.translate(0, 0, -6.0);
  const beamMeshes = [];
  for (let i = 0; i < headlightCoords.length; i++) {
    const [hx, hy, hz] = headlightCoords[i];
    const side = i === 0 ? -1 : 1;
    const beam = new THREE.Mesh(coneGeo, beamConeMat);
    beam.position.set(hx, Math.min(hy, 0.42), hz);
    beam.scale.set(1.55, 0.24, 1.0);
    beam.rotation.x = -0.055;
    beam.rotation.y = side * -0.025;
    headlightGroup.add(beam);
    beamMeshes.push(beam);

    const core = new THREE.Mesh(coreGeo, coreConeMat);
    core.position.set(hx, Math.min(hy, 0.42), hz);
    core.scale.set(1.35, 0.22, 1.0);
    core.rotation.x = -0.050;
    core.rotation.y = side * -0.020;
    headlightGroup.add(core);
    beamMeshes.push(core);

    const flare = new THREE.Sprite(lensFlareMat);
    flare.position.set(hx, hy, hz - 0.06);
    flare.scale.set(1.35, 0.85, 1);
    headlightGroup.add(flare);
  }
  const poolGeo = new THREE.PlaneGeometry(12.4, 38.0);
  poolGeo.rotateX(-Math.PI / 2);
  const asphaltPool = new THREE.Mesh(poolGeo, poolMat);
  asphaltPool.position.set(0, 0.048, -19.5);
  headlightGroup.add(asphaltPool);
  headlightGroup.visible = true;
  bodyGroup.add(headlightGroup);

  // Rear asphalt crimson taillight reflection pool (glows softly on road, surges under braking!)
  const rearGlowMat = new THREE.MeshBasicMaterial({
    map: textures?.glow || null,
    color: 0xff1610,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rearGlowGeo = new THREE.PlaneGeometry(isModelY ? 4.0 : 3.6, 4.0);
  rearGlowGeo.rotateX(-Math.PI / 2);
  const rearGlowPool = new THREE.Mesh(rearGlowGeo, rearGlowMat);
  rearGlowPool.position.set(0, 0.048, isModelY ? 3.55 : 3.45);
  bodyGroup.add(rearGlowPool);

  let _headlightIntensity = 0;
  const setHeadlightsIntensity = (amount = 0) => {
    const v = Math.max(0, Math.min(1, Number(amount) || 0));
    _headlightIntensity = v;
    const showBeams = v > 0.01;
    for (let i = 0; i < beamMeshes.length; i++) beamMeshes[i].visible = showBeams;
    asphaltPool.visible = showBeams;
    beamConeMat.opacity = v * 0.055;
    coreConeMat.opacity = v * 0.045;
    poolMat.opacity = v * 0.44;
    lensFlareMat.opacity = 0.28 + v * 0.68;
  };

  // --- 8. Wheel Spin, Counter-Steer, Chassis Pitch/Roll & Enhanced Brake Flare Update ---
  const update = (dt, state = {}) => {
    const {
      speed = 0,
      steer = state.steerAngle || 0,
      braking = false,
      boosting = false,
      drifting = false,
      driftDir = 0,
      pitch = 0,
      time = 0,
      damageFlash = 0,
      accelFactor = 0,
    } = state;

    const speedRatio = Math.min(1.3, speed / 82);
    const spinFront = -(speed / frontRadius) * dt;
    const spinRear = -(speed / rearRadius) * dt;
    flWheel.rotation.x += spinFront;
    frWheel.rotation.x += spinFront;
    rlWheel.rotation.x += spinRear;
    rrWheel.rotation.x += spinRear;

    const targetFrontYaw = drifting
      ? driftDir * 0.52 - steer * 0.10
      : -steer * 0.42;
    frontLeftPivot.rotation.y += (targetFrontYaw - frontLeftPivot.rotation.y) * Math.min(1, dt * 14);
    frontRightPivot.rotation.y += (targetFrontYaw - frontRightPivot.rotation.y) * Math.min(1, dt * 14);

    const rollTarget = steer * 0.018 + (drifting ? driftDir * 0.016 : 0);
    const pitchTarget = (braking ? -0.024 : accelFactor * 0.014) + pitch * 0.10;
    bodyGroup.rotation.z += (rollTarget - bodyGroup.rotation.z) * Math.min(1, dt * 10);
    bodyGroup.rotation.x += (pitchTarget - bodyGroup.rotation.x) * Math.min(1, dt * 9);
    bodyGroup.position.y = Math.sin(time * (14 + speedRatio * 18)) * (speed > 6 ? 0.007 : 0.0);

    brakeLightMat.emissiveIntensity = braking ? 5.2 : boosting ? 3.2 : 2.25;
    const hOpacity = braking ? 1.0 : boosting ? 0.84 : 0.58;
    const hScale = braking ? 1.20 : boosting ? 0.86 : 0.62;
    const hStretchX = isModelY ? 1.38 : 1.0;
    for (let i = 0; i < brakeLightFlares.length; i++) {
      brakeLightFlares[i].material.opacity = hOpacity;
      brakeLightFlares[i].scale.set(hScale * hStretchX, hScale, 1);
    }
    rearGlowMat.opacity = braking ? 0.64 : boosting ? 0.44 : 0.24;

    // Keep clean car paint finish without red collision highlight
    void damageFlash;
    paintMat.emissive.setHex(0x000000);
    paintMat.emissiveIntensity = 0;
  };

  return {
    carId,
    isEV: isModel3 || isModelY,
    group,
    bodyGroup,
    chassisGroup: bodyGroup,
    frontLeftPivot,
    frontRightPivot,
    frontWheels,
    rearWheels,
    wheels,
    brakeLightMat,
    brakeLightFlares,
    brakeHalos: brakeLightFlares,
    flames,
    exhaustSockets,
    exhaustFlameScale: isR34 ? 1.25 : 1.0,
    frontLeftContact,
    frontRightContact,
    rearLeftContact,
    rearRightContact,
    diffuserEdge,
    exhaustLeft: exhaustSockets[0],
    exhaustCenter: exhaustSockets[Math.floor(exhaustSockets.length / 2)] || exhaustSockets[0],
    exhaustRight: exhaustSockets[exhaustSockets.length - 1] || exhaustSockets[0],
    headlightGroup,
    headlights: headlightGroup,
    setHeadlightsIntensity,
    getHeadlightsIntensity: () => _headlightIntensity,
    update,
  };
}

export function createHeroCar(THREE, textures, carId = 'f40') {
  const key = String(carId || 'f40').toLowerCase();
  if (
    key === 'blackbird' ||
    key === 'devilz' ||
    key === 'r34' ||
    key === 'model3' ||
    key === 'modely' ||
    key === 'tofu' ||
    key === 'imp'
  ) {
    return buildWanganHeroCar(THREE, textures, key);
  }
  return createPlayerCar(THREE, textures);
}

// ============================================================================
// DIVERSIFIED HIGH-DETAIL STREET TRAFFIC (SHARED LOFTED GEOMETRIES & MATERIALS)
// ============================================================================
const TRAFFIC_PLATES = ['品川 300', '横浜 502', '練馬 330', '千葉 800', '世田谷 31'];

function getTrafficAssets(THREE, textures) {
  const cache = getCache(THREE);
  if (cache.traffic) return cache.traffic;

  const box = (w, h, d) => markShared(new THREE.BoxGeometry(w, h, d));
  const loft = (stations) => markShared(buildLoftedCarShell(THREE, stations));

  const tireGeo = (r, w) => {
    const g = new THREE.CylinderGeometry(r, r, w, 14);
    g.rotateZ(Math.PI / 2);
    return markShared(g);
  };
  const rimGeo = (r, w) => {
    const g = new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.024, 10);
    g.rotateZ(Math.PI / 2);
    return markShared(g);
  };
  const hubGeo = (r, w) => {
    const g = new THREE.CylinderGeometry(r * 0.24, r * 0.24, w + 0.036, 8);
    g.rotateZ(Math.PI / 2);
    return markShared(g);
  };

  // --- 1. Sculpted Executive 4-Door Sedan (Toyota Crown / Chaser / E34) ---
  const sedanBody = loft([
    { z: -2.26, pts: makeCarBodyRing(0.24, 0.42, 0.66, 0.72, 0.72, 0.84, 0.82, 0.72) },
    { z: -2.02, pts: makeCarBodyRing(0.22, 0.48, 0.78, 0.82, 0.82, 0.92, 0.90, 0.80) },
    { z: -1.10, pts: makeCarBodyRing(0.21, 0.50, 0.84, 0.88, 0.85, 0.95, 0.93, 0.84) },
    { z: 0.15,  pts: makeCarBodyRing(0.21, 0.50, 0.86, 0.90, 0.86, 0.95, 0.93, 0.84) },
    { z: 1.25,  pts: makeCarBodyRing(0.22, 0.52, 0.88, 0.93, 0.85, 0.95, 0.92, 0.82) },
    { z: 2.08,  pts: makeCarBodyRing(0.24, 0.52, 0.86, 0.90, 0.80, 0.92, 0.88, 0.78) },
    { z: 2.26,  pts: makeCarBodyRing(0.27, 0.50, 0.80, 0.84, 0.72, 0.84, 0.80, 0.70) },
  ]);
  const sedanGlass = loft([
    { z: -1.04, pts: makeCarCanopyRing(0.84, 0.92, 0.96, 0.78, 0.74, 0.68) },
    { z: -0.46, pts: makeCarCanopyRing(0.86, 1.15, 1.38, 0.84, 0.75, 0.63) },
    { z: 0.62,  pts: makeCarCanopyRing(0.88, 1.16, 1.38, 0.84, 0.75, 0.63) },
    { z: 1.32,  pts: makeCarCanopyRing(0.90, 1.00, 1.04, 0.78, 0.73, 0.66) },
  ]);
  const sedanRoof = loft([
    { z: -0.48, pts: makeCarCanopyRing(1.32, 1.38, 1.42, 0.66, 0.63, 0.56) },
    { z: 0.64,  pts: makeCarCanopyRing(1.32, 1.38, 1.42, 0.66, 0.63, 0.56) },
  ]);

  // --- 2. Sleek JDM / Euro Sport Car (Supra / RX-7 / GT Coupe) ---
  const sportBody = loft([
    { z: -2.22, pts: makeCarBodyRing(0.18, 0.34, 0.52, 0.56, 0.76, 0.88, 0.84, 0.72) },
    { z: -1.86, pts: makeCarBodyRing(0.17, 0.42, 0.68, 0.73, 0.88, 0.98, 0.94, 0.82, 0.02) },
    { z: -1.02, pts: makeCarBodyRing(0.17, 0.44, 0.76, 0.81, 0.90, 0.99, 0.95, 0.84, 0.015) },
    { z: 0.10,  pts: makeCarBodyRing(0.17, 0.44, 0.79, 0.83, 0.88, 0.97, 0.94, 0.84) },
    { z: 1.18,  pts: makeCarBodyRing(0.18, 0.48, 0.84, 0.89, 0.91, 1.01, 0.98, 0.85) },
    { z: 1.98,  pts: makeCarBodyRing(0.21, 0.48, 0.84, 0.88, 0.86, 0.97, 0.93, 0.80) },
    { z: 2.22,  pts: makeCarBodyRing(0.25, 0.46, 0.78, 0.82, 0.76, 0.88, 0.84, 0.72) },
  ]);
  const sportGlass = loft([
    { z: -0.96, pts: makeCarCanopyRing(0.76, 0.84, 0.88, 0.78, 0.73, 0.66) },
    { z: -0.22, pts: makeCarCanopyRing(0.79, 1.04, 1.24, 0.84, 0.73, 0.58) },
    { z: 0.58,  pts: makeCarCanopyRing(0.81, 1.05, 1.23, 0.82, 0.70, 0.55) },
    { z: 1.48,  pts: makeCarCanopyRing(0.85, 0.92, 0.96, 0.74, 0.66, 0.56) },
  ]);
  const sportRoof = loft([
    { z: -0.26, pts: makeCarCanopyRing(1.18, 1.24, 1.27, 0.61, 0.57, 0.49) },
    { z: 0.58,  pts: makeCarCanopyRing(1.17, 1.23, 1.26, 0.59, 0.54, 0.46) },
  ]);

  // --- 3. Classic 1980s Wedge Coupe (Celica / 240SX / Starion) ---
  const coupeBody = loft([
    { z: -2.18, pts: makeCarBodyRing(0.22, 0.38, 0.58, 0.62, 0.76, 0.86, 0.84, 0.74) },
    { z: -1.80, pts: makeCarBodyRing(0.20, 0.44, 0.72, 0.76, 0.84, 0.94, 0.91, 0.82) },
    { z: -0.94, pts: makeCarBodyRing(0.20, 0.46, 0.79, 0.83, 0.86, 0.95, 0.93, 0.84) },
    { z: 0.40,  pts: makeCarBodyRing(0.20, 0.47, 0.82, 0.86, 0.86, 0.95, 0.93, 0.84) },
    { z: 1.88,  pts: makeCarBodyRing(0.23, 0.48, 0.84, 0.88, 0.82, 0.92, 0.89, 0.79) },
    { z: 2.18,  pts: makeCarBodyRing(0.26, 0.46, 0.78, 0.82, 0.74, 0.85, 0.82, 0.72) },
  ]);
  const coupeGlass = loft([
    { z: -0.88, pts: makeCarCanopyRing(0.79, 0.87, 0.91, 0.78, 0.74, 0.67) },
    { z: -0.24, pts: makeCarCanopyRing(0.81, 1.07, 1.28, 0.82, 0.73, 0.60) },
    { z: 0.52,  pts: makeCarCanopyRing(0.83, 1.08, 1.28, 0.81, 0.72, 0.59) },
    { z: 1.54,  pts: makeCarCanopyRing(0.85, 0.93, 0.97, 0.75, 0.68, 0.59) },
  ]);
  const coupeRoof = loft([
    { z: -0.28, pts: makeCarCanopyRing(1.22, 1.28, 1.31, 0.63, 0.59, 0.52) },
    { z: 0.54,  pts: makeCarCanopyRing(1.22, 1.28, 1.31, 0.62, 0.58, 0.51) },
  ]);

  // --- 4. Coastal Drop-Top Convertible ---
  const convBody = loft([
    { z: -2.14, pts: makeCarBodyRing(0.21, 0.39, 0.62, 0.66, 0.76, 0.88, 0.85, 0.76) },
    { z: -1.78, pts: makeCarBodyRing(0.20, 0.45, 0.75, 0.79, 0.86, 0.96, 0.93, 0.84) },
    { z: -0.82, pts: makeCarBodyRing(0.20, 0.47, 0.81, 0.85, 0.88, 0.96, 0.94, 0.85) },
    { z: 0.85,  pts: makeCarBodyRing(0.20, 0.48, 0.84, 0.88, 0.88, 0.97, 0.94, 0.85) },
    { z: 1.92,  pts: makeCarBodyRing(0.22, 0.48, 0.84, 0.87, 0.82, 0.93, 0.90, 0.80) },
    { z: 2.14,  pts: makeCarBodyRing(0.26, 0.46, 0.78, 0.81, 0.74, 0.85, 0.82, 0.72) },
  ]);

  // --- 5. Luxury Tokyo MPV (Alphard / Vellfire / Elgrand) ---
  const mpvBody = loft([
    { z: -2.42, pts: makeCarBodyRing(0.24, 0.56, 1.02, 1.08, 0.80, 0.92, 0.90, 0.80) },
    { z: -2.12, pts: makeCarBodyRing(0.23, 0.64, 1.14, 1.22, 0.90, 0.99, 0.97, 0.88) },
    { z: -1.48, pts: makeCarBodyRing(0.23, 0.74, 1.56, 1.84, 0.92, 1.00, 0.97, 0.84) },
    { z: -0.96, pts: makeCarBodyRing(0.23, 0.78, 1.72, 1.88, 0.92, 1.00, 0.97, 0.85) },
    { z: 1.78,  pts: makeCarBodyRing(0.24, 0.78, 1.72, 1.87, 0.92, 1.00, 0.97, 0.85) },
    { z: 2.30,  pts: makeCarBodyRing(0.26, 0.76, 1.66, 1.80, 0.88, 0.97, 0.94, 0.82) },
    { z: 2.44,  pts: makeCarBodyRing(0.30, 0.74, 1.52, 1.66, 0.80, 0.90, 0.88, 0.76) },
  ]);
  const mpvGlassBand = loft([
    { z: -1.78, pts: makeCarCanopyRing(1.12, 1.44, 1.68, 0.90, 0.88, 0.81) },
    { z: -1.16, pts: makeCarCanopyRing(1.12, 1.46, 1.72, 0.99, 0.97, 0.87) },
    { z: 2.18,  pts: makeCarCanopyRing(1.14, 1.46, 1.72, 0.99, 0.96, 0.86) },
    { z: 2.39,  pts: makeCarCanopyRing(1.16, 1.44, 1.66, 0.92, 0.89, 0.80) },
  ]);

  // --- 6. Classic Surf / HiAce Touring Van ---
  const vanBody = loft([
    { z: -2.38, pts: makeCarBodyRing(0.26, 0.62, 1.12, 1.24, 0.82, 0.94, 0.92, 0.82) },
    { z: -2.06, pts: makeCarBodyRing(0.26, 0.72, 1.58, 1.78, 0.92, 1.01, 0.98, 0.86) },
    { z: -1.42, pts: makeCarBodyRing(0.26, 0.76, 1.66, 1.84, 0.94, 1.02, 0.99, 0.88) },
    { z: 1.98,  pts: makeCarBodyRing(0.26, 0.76, 1.66, 1.84, 0.94, 1.02, 0.99, 0.88) },
    { z: 2.38,  pts: makeCarBodyRing(0.30, 0.72, 1.56, 1.74, 0.86, 0.96, 0.93, 0.82) },
  ]);

  // --- 7. Japanese Cab-Over Box Lorry (Isuzu Elf / Hino Dutro) ---
  const lorryCab = loft([
    { z: -3.12, pts: makeCarBodyRing(0.36, 0.82, 1.88, 2.08, 0.88, 0.98, 0.96, 0.84) },
    { z: -2.92, pts: makeCarBodyRing(0.36, 0.92, 2.04, 2.26, 0.95, 1.03, 1.01, 0.90) },
    { z: -1.55, pts: makeCarBodyRing(0.36, 0.92, 2.08, 2.28, 0.96, 1.04, 1.01, 0.90) },
    { z: -1.32, pts: makeCarBodyRing(0.38, 0.90, 2.04, 2.22, 0.92, 1.00, 0.98, 0.88) },
  ]);

  // --- 8. Toyota HiAce 200 Series Commercial Panel Van (貨Van — flat nose, boxy cargo bay, subtle upper tumblehome) ---
  const hiace200Body = loft([
    { z: -2.38, pts: makeCarBodyRing(0.28, 0.72, 1.12, 1.24, 0.84, 0.91, 0.90, 0.82) },
    { z: -2.14, pts: makeCarBodyRing(0.27, 0.84, 1.26, 1.38, 0.91, 0.94, 0.92, 0.84) },
    { z: -1.68, pts: makeCarBodyRing(0.27, 0.88, 1.84, 1.98, 0.92, 0.94, 0.91, 0.82) },
    { z: 1.98,  pts: makeCarBodyRing(0.27, 0.88, 1.84, 1.98, 0.92, 0.94, 0.91, 0.82) },
    { z: 2.34,  pts: makeCarBodyRing(0.28, 0.86, 1.80, 1.94, 0.90, 0.93, 0.90, 0.81) },
    { z: 2.39,  pts: makeCarBodyRing(0.32, 0.82, 1.72, 1.86, 0.84, 0.88, 0.85, 0.76) },
  ]);

  const plates = TRAFFIC_PLATES.map((txt) =>
    markShared(new THREE.MeshBasicMaterial({ map: markShared(textures.makePlateTexture(txt)) }))
  );

  // Cached procedural Hong Kong Double-Decker Bus liveries (KMB Red Heartbeat, Citybus Yellow/Blue, KMB Retro Cream/Red)
  const makeHkBusLivery = (kind) => {
    const makeCanvasTex = (w, h, drawFn) => {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      drawFn(cv.getContext('2d'), w, h);
      const tex = new THREE.CanvasTexture(cv);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return markShared(tex);
    };

    const cfg = kind === 'citybus'
      ? {
          base: '#f4d818',
          rearCol: '#0076d6',
          stripe: '#dc1e26',
          roof: 0xf4d818,
          route: '796X',
          dest: '796X 尖沙咀東',
          brand: 'CITYBUS 城巴',
        }
      : kind === 'kmb_retro'
        ? {
            base: '#c81c1e',
            cream: '#f3ebd8',
            stripe: '#181a20',
            roof: 0xf3ebd8,
            route: '77',
            dest: '77 上水太平',
            brand: 'KMB 九巴',
          }
        : {
            base: '#dc241f',
            silver: '#d8dee6',
            stripe: '#ffffff',
            roof: 0xcfd5de,
            route: '42A',
            dest: '42A 長亨',
            brand: 'KMB 九巴',
          };

    const drawSide = (ctx, w, h, mirror) => {
      ctx.save();
      if (mirror) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      // Base paint (front = left x=0, rear = right x=w)
      ctx.fillStyle = cfg.base;
      ctx.fillRect(0, 0, w, h);

      if (kind === 'citybus') {
        // Citybus canary yellow front + royal blue rear + diagonal crimson pinstripe
        ctx.fillStyle = cfg.rearCol;
        ctx.beginPath();
        ctx.moveTo(w * 0.64, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(w * 0.56, h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cfg.stripe;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(w * 0.64, 0);
        ctx.lineTo(w * 0.56, h);
        ctx.stroke();
        // Lower blue skirt accent along front
        ctx.fillStyle = cfg.rearCol;
        ctx.fillRect(0, h - 18, w, 18);
      } else if (kind === 'kmb_retro') {
        // Classic KMB heritage cream roof cap + broad cream waist band + diagonal retro black/red slash
        ctx.fillStyle = cfg.cream;
        ctx.fillRect(0, 0, w, 24);
        ctx.fillRect(0, h * 0.43, w, 34);
        ctx.fillStyle = '#181a20';
        ctx.beginPath();
        ctx.moveTo(w * 0.16, h * 0.43);
        ctx.lineTo(w * 0.23, h * 0.43);
        ctx.lineTo(w * 0.14, h * 0.88);
        ctx.lineTo(w * 0.08, h * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c81c1e';
        ctx.fillRect(0, h - 14, w, 14);
      } else {
        // Modern KMB Red "Heartbeat of the City" — metallic silver roof fascia & sleek white heartbeat wave
        ctx.fillStyle = '#cfd6e0';
        ctx.fillRect(0, 0, w, 18);
        ctx.fillStyle = '#a81816';
        ctx.fillRect(0, h - 16, w, 16);
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(w * 0.06, h * 0.50);
        ctx.lineTo(w * 0.28, h * 0.50);
        ctx.lineTo(w * 0.31, h * 0.43);
        ctx.lineTo(w * 0.34, h * 0.55);
        ctx.lineTo(w * 0.37, h * 0.46);
        ctx.lineTo(w * 0.40, h * 0.50);
        ctx.lineTo(w * 0.94, h * 0.50);
        ctx.stroke();
      }

      // Upper deck tinted window ribbon with subtle warm interior bus cabin glow + crisp dark mullions
      ctx.fillStyle = '#0e1622';
      ctx.fillRect(14, 26, w - 28, 72);
      ctx.fillStyle = 'rgba(255, 224, 158, 0.30)';
      ctx.fillRect(18, 36, w - 36, 48);
      ctx.fillStyle = '#121822';
      for (let i = 1; i < 7; i++) {
        ctx.fillRect(14 + ((w - 28) * i) / 7 - 3, 26, 6, 72);
      }

      // Lower deck windows with warm interior cabin glow + twin passenger doors (front + middle)
      ctx.fillStyle = '#0e1622';
      ctx.fillRect(18, 144, w - 58, 62);
      ctx.fillStyle = 'rgba(255, 224, 158, 0.26)';
      ctx.fillRect(22, 152, w - 66, 42);
      ctx.fillStyle = '#121822';
      for (let i = 1; i < 6; i++) {
        ctx.fillRect(18 + ((w - 58) * i) / 6 - 3, 144, 6, 62);
      }
      // Front & center boarding doors
      ctx.strokeStyle = '#161b24';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 144, 46, 98);
      ctx.strokeRect(w * 0.43, 144, 52, 98);
      // Glowing amber side LED route box above middle door
      ctx.fillStyle = '#0e1014';
      ctx.fillRect(w * 0.22, 110, 62, 24);
      ctx.restore();

      // Un-mirrored crisp branding & route numbers so text reads naturally on BOTH flanks
      const rx = mirror ? w - w * 0.22 - 62 : w * 0.22;
      ctx.fillStyle = '#ffb82e';
      ctx.font = 'bold 17px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.route, rx + 31, 128);

      const bx = mirror ? w * 0.34 : w * 0.66;
      ctx.fillStyle = kind === 'citybus' ? '#102850' : (kind === 'kmb_retro' ? '#a01418' : '#ffffff');
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(cfg.brand, bx, 128);
    };

    const sideTexL = makeCanvasTex(512, 256, (ctx, w, h) => drawSide(ctx, w, h, false));
    const sideTexR = makeCanvasTex(512, 256, (ctx, w, h) => drawSide(ctx, w, h, true));

    const frontTex = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = cfg.base;
      ctx.fillRect(0, 0, w, h);
      if (kind === 'kmb_retro') {
        ctx.fillStyle = cfg.cream;
        ctx.fillRect(0, 0, w, 24);
        ctx.fillRect(0, 114, w, 26);
      } else if (kind === 'citybus') {
        ctx.fillStyle = cfg.rearCol;
        ctx.fillRect(0, h - 22, w, 22);
        ctx.fillStyle = cfg.stripe;
        ctx.fillRect(0, h - 28, w, 6);
      } else {
        ctx.fillStyle = '#cfd6e0';
        ctx.fillRect(0, 0, w, 16);
      }
      // Upper panoramic windshield with black surround
      ctx.fillStyle = '#0d1520';
      ctx.fillRect(14, 24, w - 28, 72);
      ctx.fillStyle = 'rgba(255, 224, 158, 0.24)';
      ctx.fillRect(18, 32, w - 36, 48);
      // Glowing amber front LED route destination display between decks!
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(22, 102, w - 44, 30);
      ctx.fillStyle = '#ffbc32';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.dest, w / 2, 124);
      // Lower deck driver windshield
      ctx.fillStyle = '#0d1520';
      ctx.fillRect(14, 140, w - 28, 62);
      ctx.fillStyle = 'rgba(130, 190, 240, 0.20)';
      ctx.fillRect(18, 144, w - 36, 16);
      // Lower front grille & emblem
      ctx.fillStyle = '#181d26';
      ctx.fillRect(62, 214, w - 124, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(kind === 'citybus' ? 'CITYBUS' : 'KMB', w / 2, 229);
    });

    const rearTex = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = kind === 'citybus' ? cfg.rearCol : cfg.base;
      ctx.fillRect(0, 0, w, h);
      if (kind === 'kmb_retro') {
        ctx.fillStyle = cfg.cream;
        ctx.fillRect(0, 0, w, 24);
        ctx.fillRect(0, 114, w, 28);
      } else if (kind === 'citybus') {
        ctx.fillStyle = cfg.base;
        ctx.fillRect(0, 0, w, 22);
        ctx.fillStyle = cfg.stripe;
        ctx.fillRect(0, 22, w, 6);
      } else {
        ctx.fillStyle = '#cfd6e0';
        ctx.fillRect(0, 0, w, 16);
      }
      // Upper rear tinted window with soft interior cabin glow
      ctx.fillStyle = '#0d1520';
      ctx.fillRect(20, 30, w - 40, 62);
      ctx.fillStyle = 'rgba(255, 224, 158, 0.24)';
      ctx.fillRect(26, 38, w - 52, 42);
      // Glowing rear amber LED route display box!
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(80, 102, 96, 28);
      ctx.fillStyle = '#ffbe38';
      ctx.font = 'bold 21px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.route, w / 2, 123);
      // Brand badge + engine deck louver vents
      ctx.fillStyle = kind === 'kmb_retro' ? '#a01418' : '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(cfg.brand, w / 2, 158);
      ctx.fillStyle = 'rgba(12, 16, 22, 0.45)';
      for (let ly = 176; ly <= 216; ly += 8) {
        ctx.fillRect(36, ly, w - 72, 4);
      }
    });

    const mkFaceMat = (tex) => {
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.22,
        roughness: 0.56,
        metalness: 0.05,
        envMapIntensity: 0.35,
      });
      m.userData = { lockEnvMap: true };
      return markShared(m);
    };
    const sideMatR = mkFaceMat(sideTexR);
    const sideMatL = mkFaceMat(sideTexL);
    const roofMat = markShared(new THREE.MeshStandardMaterial({ color: cfg.roof, roughness: 0.54, metalness: 0.08, envMapIntensity: 0.35 }));
    roofMat.userData = { lockEnvMap: true };
    const bottomMat = markShared(new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.85 }));
    const rearMat = mkFaceMat(rearTex);
    const frontMat = mkFaceMat(frontTex);
    // Three.js BoxGeometry material faces: [+x (right), -x (left), +y (top), -y (bottom), +z (rear), -z (front)]
    return [sideMatR, sideMatL, roofMat, bottomMat, rearMat, frontMat];
  };

  const hkBusLiveries = {
    kmb_red: makeHkBusLivery('kmb_red'),
    citybus: makeHkBusLivery('citybus'),
    kmb_retro: makeHkBusLivery('kmb_retro'),
  };

  // Subtle corrugated cargo side texture for lorries (single small procedural canvas, zero perf hit)
  const lorryBoxTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#eceff4';
    ctx.fillRect(0, 0, 256, 128);
    // Fine vertical aluminum panel ribs
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(90,104,124,0.22)' : 'rgba(130,144,162,0.10)';
      ctx.fillRect(x, 0, 2, 128);
    }
    // Clean highway logistics stripe
    ctx.fillStyle = '#1d6fd8';
    ctx.fillRect(0, 82, 256, 12);
    ctx.fillStyle = '#ff9f1c';
    ctx.fillRect(0, 96, 256, 5);
    // Subtle top/bottom anodized aluminum rail
    ctx.fillStyle = '#adb8c7';
    ctx.fillRect(0, 0, 256, 6);
    ctx.fillRect(0, 122, 256, 6);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  })();

  // Rear red/white chevron hazard bar texture for lorries
  const hazardTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 32;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f4f6f9';
    ctx.fillRect(0, 0, 256, 32);
    ctx.fillStyle = '#e02424';
    for (let x = -32; x < 288; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 4, 32);
      ctx.lineTo(x - 12, 32);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  })();

  const shadowMat = markShared(new THREE.MeshBasicMaterial({
    color: 0x050810,
    map: textures.glow,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  }));

  const tailFlareMat = markShared(new THREE.SpriteMaterial({
    map: textures.glow,
    color: 0xff241c,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));

  // Procedural Hong Kong Taxi roof sign ("TAXI 的士"), Fire Services rear pump panel, and Minibus destination textures
  const taxiSignTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = '#fffaf0';
    x.fillRect(0, 0, 128, 48);
    x.strokeStyle = '#d42028';
    x.lineWidth = 4;
    x.strokeRect(3, 3, 122, 42);
    x.fillStyle = '#c81822';
    x.font = '900 22px "Barlow Semi Condensed", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('TAXI 的士', 64, 25);
    const t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return markShared(t);
  })();

  const fireRearTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#d41b22';
    x.fillRect(0, 0, 256, 256);
    // Yellow "FIRE SERVICES 消防" top header banner (photo-3!)
    x.fillStyle = '#ffd426';
    x.fillRect(14, 16, 228, 34);
    x.fillStyle = '#b41218';
    x.font = '900 20px "Barlow Semi Condensed", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('FIRE SERVICES 消防', 128, 34);
    // Recessed silver-grey rear pump bay with 4 pressure gauges & 4 hose couplings (photo-3!)
    x.fillStyle = '#2b323c';
    x.fillRect(24, 62, 208, 134);
    x.strokeStyle = '#b8c4d4';
    x.lineWidth = 4;
    x.strokeRect(24, 62, 208, 134);
    for (let i = 0; i < 4; i++) {
      const gx = 52 + i * 50;
      x.fillStyle = '#eef4fa';
      x.beginPath(); x.arc(gx, 96, 13, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#18202a'; x.lineWidth = 2; x.stroke();
      x.beginPath(); x.moveTo(gx, 96); x.lineTo(gx + 6, 89); x.stroke();
      x.fillStyle = '#8b98a8';
      x.beginPath(); x.arc(gx, 152, 16, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#1a2028';
      x.beginPath(); x.arc(gx, 152, 9, 0, Math.PI * 2); x.fill();
    }
    // Reflective yellow/red chevron lower warning bar
    for (let i = 0; i < 10; i++) {
      x.fillStyle = i % 2 === 0 ? '#ffe028' : '#d81e26';
      x.fillRect(14 + i * 23, 210, 23, 30);
    }
    const t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return markShared(t);
  })();

  const miniDestTex = (() => {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = '#121820';
    x.fillRect(0, 0, 160, 48);
    x.fillStyle = '#ffe268';
    x.font = '900 24px "PingFang TC", "Microsoft JhengHei", sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('銅鑼灣 · 旺角', 80, 25);
    const t = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return markShared(t);
  })();

  const assets = {
    bodyMats: new Map(),
    getBodyMat(hex) {
      let m = this.bodyMats.get(hex);
      if (!m) {
        // Balanced MeshStandardMaterial: glossy automotive reflection without expensive clearcoat pass on mobile GPUs
        m = markShared(new THREE.MeshStandardMaterial({
          color: hex,
          metalness: 0.38,
          roughness: 0.24,
        }));
        this.bodyMats.set(hex, m);
      }
      return m;
    },
    glassMat: markShared(new THREE.MeshStandardMaterial({ color: 0x101c2a, roughness: 0.10, metalness: 0.78 })),
    chromeMat: markShared(new THREE.MeshStandardMaterial({ color: 0xe2eaf4, metalness: 0.90, roughness: 0.16 })),
    trimMat: markShared(new THREE.MeshStandardMaterial({ color: 0x14171f, roughness: 0.76, metalness: 0.18 })),
    matteBumperMat: markShared(new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.86, metalness: 0.10 })),
    taxiRoofMat: markShared(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.58 })),
    taxiSignMat: markShared(new THREE.MeshStandardMaterial({ map: taxiSignTex, color: 0xffffff, emissive: 0xfff5dc, emissiveMap: taxiSignTex, emissiveIntensity: 1.55, roughness: 0.25 })),
    fireRedMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd81820, roughness: 0.26, metalness: 0.35 })),
    fireShutterMat: markShared(new THREE.MeshStandardMaterial({ color: 0xc2ccd8, roughness: 0.34, metalness: 0.72 })),
    fireRearMat: markShared(new THREE.MeshStandardMaterial({ map: fireRearTex, color: 0xffffff, emissive: 0xffd868, emissiveIntensity: 0.16, roughness: 0.42, metalness: 0.25 })),
    sirenBlueMat: markShared(new THREE.MeshStandardMaterial({ color: 0x38a8ff, emissive: 0x2496ff, emissiveIntensity: 2.8, roughness: 0.15 })),
    sirenRedMat: markShared(new THREE.MeshStandardMaterial({ color: 0xff2828, emissive: 0xff1e1e, emissiveIntensity: 2.8, roughness: 0.15 })),
    miniDestMat: markShared(new THREE.MeshStandardMaterial({ map: miniDestTex, color: 0xffffff, emissive: 0xffdf68, emissiveMap: miniDestTex, emissiveIntensity: 1.45, roughness: 0.3 })),
    miniWarmWinMat: markShared(new THREE.MeshStandardMaterial({ color: 0x263244, emissive: 0xffd896, emissiveIntensity: 0.48, roughness: 0.16, metalness: 0.65 })),
    flatYellowMat: markShared(new THREE.MeshStandardMaterial({ color: 0xebb414, roughness: 0.32, metalness: 0.28 })),
    flatCargoMat: markShared(new THREE.MeshStandardMaterial({ color: 0x9c7244, roughness: 0.82 })),
    flatPipeMat: markShared(new THREE.MeshStandardMaterial({ color: 0x7c8a98, roughness: 0.45, metalness: 0.65 })),
    alloyDarkMat: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4452, metalness: 0.72, roughness: 0.30 })),
    creamMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.44 })),
    tanMat: markShared(new THREE.MeshStandardMaterial({ color: 0x9c6230, roughness: 0.74 })),
    lorryBoxMat: markShared(new THREE.MeshStandardMaterial({ map: lorryBoxTex, color: 0xffffff, roughness: 0.46, metalness: 0.18 })),
    lorryRearMat: markShared(new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.50, metalness: 0.18 })),
    hazardMat: markShared(new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.38, emissive: 0x3a0808, emissiveIntensity: 0.35 })),
    hkBusLiveries,
    tailMat: markShared(new THREE.MeshStandardMaterial({ color: 0xff2626, emissive: 0xff1818, emissiveIntensity: 1.65 })),
    amberMat: markShared(new THREE.MeshStandardMaterial({ color: 0xffb326, emissive: 0xff9500, emissiveIntensity: 1.50 })),
    headMat: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d0, emissiveIntensity: 1.55 })),
    tireMat: markShared(new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.88 })),
    rimMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd0d8e4, metalness: 0.86, roughness: 0.22 })),
    shadowMat,
    tailFlareMat,
    plates,
    geos: {
      // Sculpted lofted shells
      sedanBody, sedanGlass, sedanRoof,
      sportBody, sportGlass, sportRoof,
      coupeBody, coupeGlass, coupeRoof,
      convBody,
      mpvBody, mpvGlassBand,
      vanBody,
      lorryCab,
      hiace200Body,

      // Variant-specific crisp detail accents
      mirror: box(0.16, 0.09, 0.14),
      sportWingBlade: box(1.74, 0.045, 0.22),
      sportWingStrut: box(0.05, 0.14, 0.14),
      sportDiffuser: box(1.66, 0.16, 0.14),
      sportTailBar: box(1.64, 0.09, 0.05),
      exhaustTip: (() => {
        const g = new THREE.CylinderGeometry(0.048, 0.048, 0.14, 8);
        g.rotateX(Math.PI / 2);
        return markShared(g);
      })(),
      coupeSpoiler: box(1.68, 0.05, 0.20),
      coupeRearPanel: box(1.74, 0.19, 0.05),
      sedanGrille: box(0.88, 0.18, 0.06),
      sedanTailGarnish: box(1.56, 0.12, 0.05),
      convWs: box(1.64, 0.40, 0.07),
      convTub: box(1.52, 0.16, 1.50),
      convSeat: box(0.42, 0.38, 0.16),
      convTonneau: box(1.60, 0.10, 0.62),

      // MPV accents (Alphard / Vellfire signature chrome grille & tall crimson pillars)
      mpvGrille: box(1.38, 0.68, 0.08),
      mpvChromeBar: box(1.52, 0.07, 0.06),
      mpvTailPillar: box(0.22, 0.56, 0.06),
      mpvSpoiler: box(1.66, 0.09, 0.24),

      // Van accents
      vanRoofCap: box(1.76, 0.14, 3.85),
      vanStripe: box(2.04, 0.15, 4.45),
      vanWinRear: box(1.62, 0.50, 0.07),
      vanWinFront: box(1.74, 0.54, 0.07),
      vanSideWin: box(2.04, 0.46, 2.35),
      vanRackBar: box(1.62, 0.06, 0.08),

      // Pickup accents
      pickupBed: box(1.94, 0.64, 4.74),
      pickupCab: box(1.80, 0.66, 1.88),
      pickupLiner: box(1.68, 0.12, 1.88),
      pickupWin: box(1.60, 0.42, 0.08),
      pickupRoll: box(1.62, 0.46, 0.10),

      // Lorry (Cab-over box truck) parts
      lorryBox: box(2.14, 2.12, 4.42),
      lorryChassis: box(1.88, 0.30, 5.75),
      lorryWs: box(1.84, 0.72, 0.08),
      lorrySideWin: box(2.06, 0.62, 0.92),
      lorryGrille: box(1.58, 0.38, 0.08),
      lorryMirror: box(0.14, 0.36, 0.12),
      lorryMarker: box(0.16, 0.09, 0.10),
      lorryHazard: box(1.96, 0.18, 0.12),
      lorryRearSeam: box(0.04, 2.02, 0.04),
      lorryMudflap: box(0.42, 0.34, 0.04),
      lorryTail: box(0.46, 0.16, 0.07),

      // Hong Kong 3-Axle Double-Decker Bus (KMB / Citybus) parts
      hkBusBody: box(2.24, 3.74, 8.36),
      hkBusAcPod: box(1.74, 0.28, 3.85),
      hkBusBumper: box(2.28, 0.28, 0.18),
      hkBusMirrorArm: box(0.28, 0.05, 0.28),
      hkBusMirrorHead: box(0.12, 0.38, 0.14),
      hkBusTailLamp: box(0.18, 0.52, 0.06),
      hkBusTopBrake: box(0.32, 0.10, 0.06),
      hkBusHeadLamp: box(0.32, 0.16, 0.06),

      // Toyota HiAce 200 Series Commercial Panel Van (貨Van) parts
      hiaceWs: box(1.66, 0.70, 0.07),
      hiaceFrontSideWin: box(1.89, 0.56, 1.02),
      hiaceRearWin: box(1.52, 0.56, 0.06),
      hiaceFrontBumper: box(1.88, 0.34, 0.16),
      hiaceRearBumper: box(1.88, 0.26, 0.14),
      hiaceLowerIntake: box(1.36, 0.17, 0.06),
      hiaceGrilleSlot: box(1.06, 0.26, 0.06),
      hiaceGrilleBar: box(1.02, 0.055, 0.07),
      hiaceBadge: box(0.16, 0.10, 0.08),
      hiaceHeadLamp: box(0.36, 0.20, 0.07),
      hiaceSlideRail: box(1.90, 0.045, 1.85),
      hiaceHandle: box(1.91, 0.06, 0.18),
      hiaceMirror: box(0.16, 0.24, 0.12),
      hiaceTailCol: box(0.16, 0.58, 0.06),
      hiaceTailAmber: box(0.16, 0.14, 0.07),
      hiaceHighBrake: box(0.42, 0.07, 0.06),
      hiaceRearGarnish: box(0.76, 0.08, 0.06),

      // HK Red Taxi (Crown Comfort) parts
      taxiSignBox: box(0.56, 0.18, 0.22),
      taxiSideStripe: box(1.93, 0.07, 4.18),

      // HK 19-Seater Public Light Bus (綠Van / 紅Van) parts
      miniLower: box(2.04, 1.08, 5.85),
      miniRoofCap: box(1.96, 0.44, 5.58),
      miniStripe: box(2.07, 0.16, 5.88),
      miniGlass: box(2.06, 0.66, 5.36),
      miniAc: box(1.32, 0.20, 2.35),
      miniDest: box(0.92, 0.28, 0.08),

      // HK Fire Services Rescue Engine (消防車) parts
      fireBody: box(2.18, 1.98, 4.75),
      fireShutter: box(2.22, 1.32, 1.25),
      fireRearFace: markShared(new THREE.PlaneGeometry(2.10, 1.94)),
      fireLightbar: box(1.66, 0.16, 0.26),
      fireLightHalf: box(0.74, 0.18, 0.28),
      fireLadderRail: box(0.08, 0.10, 4.55),
      fireLadderRung: box(0.52, 0.06, 0.06),
      fireHose: (() => {
        const g = new THREE.CylinderGeometry(0.10, 0.10, 4.15, 8);
        g.rotateX(Math.PI / 2);
        return markShared(g);
      })(),

      // HK Yellow Flatbed Construction Lorry parts
      flatDeck: box(2.12, 0.20, 4.35),
      flatSideWall: box(0.09, 0.44, 4.35),
      flatTailGate: box(2.12, 0.44, 0.09),
      flatHeadRack: box(2.06, 1.26, 0.12),
      flatCargoBox: box(1.42, 0.42, 2.95),
      flatPipe: (() => {
        const g = new THREE.CylinderGeometry(0.09, 0.09, 3.65, 8);
        g.rotateX(Math.PI / 2);
        return markShared(g);
      })(),
      flatBeacon: box(0.32, 0.18, 0.22),

      // Common lights, bumpers & wheel tiers
      bumper: box(1.82, 0.11, 0.14),
      bumperWide: box(2.00, 0.13, 0.16),
      tail: box(0.36, 0.13, 0.06),
      head: box(0.34, 0.13, 0.06),
      plate: markShared(new THREE.PlaneGeometry(0.46, 0.18)),
      shadow: (() => {
        const sg = new THREE.PlaneGeometry(1, 1);
        sg.rotateX(-Math.PI / 2);
        return markShared(sg);
      })(),
      tire31: tireGeo(0.31, 0.24),
      rim31: rimGeo(0.31, 0.24),
      hub31: hubGeo(0.31, 0.24),
      tire34: tireGeo(0.34, 0.26),
      rim34: rimGeo(0.34, 0.26),
      hub34: hubGeo(0.34, 0.26),
      tire38: tireGeo(0.38, 0.30),
      rim38: rimGeo(0.38, 0.30),
      hub38: hubGeo(0.38, 0.30),
    },
  };
  cache.traffic = assets;
  return assets;
}

export function createTrafficCar(THREE, textures, variant = 'sedan', paintHex = 0x2a88d8, idx = 0) {
  const a = getTrafficAssets(THREE, textures);
  const g = new THREE.Group();
  const bodyMat = a.getBodyMat(paintHex);

  let len = 4.52;
  let wid = 1.90;
  let wheelBaseHalf = 1.36;
  let wheelR = 0.31;
  let tailY = 0.68;
  let headY = 0.58;
  let plateY = 0.55;
  let wheelTrackX = 0.88;
  let useDefaultBumpers = true;
  let useDefaultTails = true;
  let useDefaultHeads = true;
  let useDarkRims = false;
  let extraRearAxleZ = null;

  if (variant === 'hk_bus') {
    // Iconic Hong Kong 3-Axle Double-Decker Bus (KMB Red Heartbeat, Citybus Yellow/Blue, KMB Retro Cream/Red)
    len = 8.40;
    wid = 2.26;
    wheelBaseHalf = 2.66;
    extraRearAxleZ = 1.56;
    wheelR = 0.38;
    tailY = 0.96;
    headY = 0.72;
    plateY = 0.52;
    wheelTrackX = 1.02;
    useDefaultBumpers = false;
    useDefaultTails = false;
    useDefaultHeads = false;

    const liveryKey = paintHex === 0xf4d818
      ? 'citybus'
      : paintHex === 0xc81c1e
        ? 'kmb_retro'
        : 'kmb_red';
    const busBody = new THREE.Mesh(a.geos.hkBusBody, a.hkBusLiveries[liveryKey]);
    busBody.position.set(0, 2.28, 0);
    busBody.castShadow = true;
    g.add(busBody);

    // Roof HVAC condenser pod
    const acPod = new THREE.Mesh(a.geos.hkBusAcPod, a.lorryRearMat);
    acPod.position.set(0, 4.26, -0.35);
    g.add(acPod);

    // Front & rear lower bumper skirts
    const fBump = new THREE.Mesh(a.geos.hkBusBumper, a.matteBumperMat);
    fBump.position.set(0, 0.42, -4.18);
    const rBump = new THREE.Mesh(a.geos.hkBusBumper, a.matteBumperMat);
    rBump.position.set(0, 0.42, 4.18);
    g.add(fBump, rBump);

    // Iconic long swan-neck front mirrors on left & right
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(a.geos.hkBusMirrorArm, a.trimMat);
      arm.position.set(sx * 1.18, 1.88, -4.22);
      const mh = new THREE.Mesh(a.geos.hkBusMirrorHead, a.trimMat);
      mh.position.set(sx * 1.30, 1.72, -4.34);
      g.add(arm, mh);
    }

    // Emissive vertical rear tail lamp stacks, amber turn indicators, high-mount upper brake lights & front headlights
    for (const sx of [-0.88, 0.88]) {
      const tl = new THREE.Mesh(a.geos.hkBusTailLamp, a.tailMat);
      tl.position.set(sx, 0.98, 4.20);
      const amb = new THREE.Mesh(a.geos.lorryMarker, a.amberMat);
      amb.position.set(sx, 1.32, 4.20);
      const hiBrk = new THREE.Mesh(a.geos.hkBusTopBrake, a.tailMat);
      hiBrk.position.set(sx * 0.86, 3.88, 4.20);
      const fl = new THREE.Sprite(a.tailFlareMat);
      fl.position.set(sx, 1.00, 4.35);
      fl.scale.set(0.68, 0.56, 1);
      const hl = new THREE.Mesh(a.geos.hkBusHeadLamp, a.headMat);
      hl.position.set(sx, 0.72, -4.20);
      g.add(tl, amb, hiBrk, fl, hl);
    }
  } else if (variant === 'hk_taxi') {
    // Iconic Hong Kong Urban Red Taxi (Toyota Crown Comfort — crimson lower body, metallic silver roof, glowing "TAXI 的士" roof lightbox!)
    len = 4.54;
    wid = 1.90;
    wheelBaseHalf = 1.38;
    tailY = 0.70;
    headY = 0.58;
    plateY = 0.54;
    wheelTrackX = 0.89;
    const taxiRedMat = a.getBodyMat(paintHex || 0xcc1622);
    const body = new THREE.Mesh(a.geos.sedanBody, taxiRedMat);
    body.castShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(a.geos.sedanGlass, a.glassMat));
    // Signature crisp metallic silver roof!
    g.add(new THREE.Mesh(a.geos.sedanRoof, a.taxiRoofMat));
    // Glowing illuminated "TAXI 的士" roof lightbox (pops cleanly with HDR bloom!)
    const sign = new THREE.Mesh(a.geos.taxiSignBox, a.taxiSignMat);
    sign.position.set(0, 1.43, -0.14);
    g.add(sign);
    // Silver side trim stripe + chrome grille + classic rear garnish
    const stripe = new THREE.Mesh(a.geos.taxiSideStripe, a.chromeMat);
    stripe.position.set(0, 0.64, 0);
    const grille = new THREE.Mesh(a.geos.sedanGrille, a.chromeMat);
    grille.position.set(0, 0.58, -2.26);
    const tGarnish = new THREE.Mesh(a.geos.sedanTailGarnish, a.trimMat);
    tGarnish.position.set(0, 0.70, 2.26);
    const pipe = new THREE.Mesh(a.geos.exhaustTip, a.chromeMat);
    pipe.position.set(0.56, 0.28, 2.26);
    g.add(stripe, grille, tGarnish, pipe);
    for (const sx of [-0.96, 0.96]) {
      const m = new THREE.Mesh(a.geos.mirror, taxiRedMat);
      m.position.set(sx, 0.90, -0.68);
      g.add(m);
    }
  } else if (variant === 'hk_minibus') {
    // Iconic Hong Kong 19-Seater Public Light Bus (Toyota Coaster 綠Van / 紅Van — cream body, emerald-green or crimson-red roof & stripe!)
    len = 5.88;
    wid = 2.04;
    wheelBaseHalf = 1.82;
    wheelR = 0.34;
    tailY = 0.84;
    headY = 0.72;
    plateY = 0.46;
    wheelTrackX = 0.94;
    useDefaultBumpers = false;

    const topMat = a.getBodyMat(paintHex || 0x117a48);
    const lower = new THREE.Mesh(a.geos.miniLower, a.creamMat);
    lower.position.set(0, 0.94, 0);
    lower.castShadow = true;
    const roof = new THREE.Mesh(a.geos.miniRoofCap, topMat);
    roof.position.set(0, 2.28, 0.04);
    roof.castShadow = true;
    const stripe = new THREE.Mesh(a.geos.miniStripe, topMat);
    stripe.position.set(0, 1.12, 0);
    const glass = new THREE.Mesh(a.geos.miniGlass, a.miniWarmWinMat);
    glass.position.set(0, 1.76, -0.02);
    const ac = new THREE.Mesh(a.geos.miniAc, a.lorryRearMat);
    ac.position.set(0, 2.58, 0.15);
    const destF = new THREE.Mesh(a.geos.miniDest, a.miniDestMat);
    destF.position.set(0, 2.18, -2.86);
    const destR = new THREE.Mesh(a.geos.miniDest, a.miniDestMat);
    destR.position.set(0, 2.18, 2.86);
    const fBump = new THREE.Mesh(a.geos.bumperWide, a.matteBumperMat);
    fBump.position.set(0, 0.42, -2.94);
    const rBump = new THREE.Mesh(a.geos.bumperWide, a.matteBumperMat);
    rBump.position.set(0, 0.42, 2.94);
    const hiBrake = new THREE.Mesh(a.geos.hiaceHighBrake, a.tailMat);
    hiBrake.position.set(0, 2.38, 2.86);
    g.add(lower, roof, stripe, glass, ac, destF, destR, fBump, rBump, hiBrake);
    for (const sx of [-1.06, 1.06]) {
      const mir = new THREE.Mesh(a.geos.hiaceMirror, a.trimMat);
      mir.position.set(sx, 1.48, -2.52);
      g.add(mir);
    }
  } else if (variant === 'hk_fire') {
    // Hong Kong Fire Services Rescue Appliance (FIRE SERVICES 消防 — red body, rear pump gauges, roof ladder, blue/red HDR siren bar!)
    len = 6.72;
    wid = 2.18;
    wheelBaseHalf = 2.12;
    wheelR = 0.38;
    tailY = 0.82;
    headY = 0.78;
    plateY = 0.46;
    wheelTrackX = 0.98;
    useDefaultBumpers = false;

    const cab = new THREE.Mesh(a.geos.lorryCab, a.fireRedMat);
    cab.position.set(0, 0, -0.35);
    cab.castShadow = true;
    const eqBody = new THREE.Mesh(a.geos.fireBody, a.fireRedMat);
    eqBody.position.set(0, 1.72, 0.94);
    eqBody.castShadow = true;
    const chassis = new THREE.Mesh(a.geos.lorryChassis, a.trimMat);
    chassis.position.set(0, 0.56, 0.2);
    const ws = new THREE.Mesh(a.geos.lorryWs, a.glassMat);
    ws.position.set(0, 1.72, -3.14);
    ws.rotation.x = 0.14;
    const sWin = new THREE.Mesh(a.geos.lorrySideWin, a.glassMat);
    sWin.position.set(0, 1.70, -2.54);
    const grille = new THREE.Mesh(a.geos.lorryGrille, a.chromeMat);
    grille.position.set(0, 0.96, -3.32);
    g.add(cab, eqBody, chassis, ws, sWin, grille);

    // Metallic silver side equipment roller shutters
    for (const sz of [-0.52, 0.96, 2.42]) {
      const sh = new THREE.Mesh(a.geos.fireShutter, a.fireShutterMat);
      sh.position.set(0, 1.56, sz);
      g.add(sh);
    }
    // Authentic textured rear pump control panel with pressure gauges & yellow/red chevrons (photo-3!)
    const rearPanel = new THREE.Mesh(a.geos.fireRearFace, a.fireRearMat);
    rearPanel.position.set(0, 1.72, 3.33);
    g.add(rearPanel);

    // Roof aluminum extension ladder + twin black suction hoses (photo-3!)
    for (const lx of [-0.26, 0.26]) {
      const rail = new THREE.Mesh(a.geos.fireLadderRail, a.chromeMat);
      rail.position.set(lx, 2.82, 0.92);
      g.add(rail);
    }
    for (let r = 0; r < 9; r++) {
      const rung = new THREE.Mesh(a.geos.fireLadderRung, a.chromeMat);
      rung.position.set(0, 2.82, -1.0 + r * 0.48);
      g.add(rung);
    }
    for (const hx of [-0.74, -0.52]) {
      const hose = new THREE.Mesh(a.geos.fireHose, a.trimMat);
      hose.position.set(hx, 2.82, 0.85);
      g.add(hose);
    }
    // HDR Blue/Red LED Emergency Lightbar across cab roof!
    const lbBase = new THREE.Mesh(a.geos.fireLightbar, a.trimMat);
    lbBase.position.set(0, 2.54, -2.55);
    const lbBlue = new THREE.Mesh(a.geos.fireLightHalf, a.sirenBlueMat);
    lbBlue.position.set(-0.44, 2.56, -2.55);
    const lbRed = new THREE.Mesh(a.geos.fireLightHalf, a.sirenRedMat);
    lbRed.position.set(0.44, 2.56, -2.55);
    g.add(lbBase, lbBlue, lbRed);
    for (const sx of [-1.06, 1.06]) {
      const mir = new THREE.Mesh(a.geos.lorryMirror, a.trimMat);
      mir.position.set(sx, 1.65, -3.10);
      g.add(mir);
    }
  } else if (variant === 'hk_flatbed') {
    // Iconic Hong Kong Yellow Flatbed Construction / Utility Lorry (photo-8, photo-9!)
    len = 6.26;
    wid = 2.12;
    wheelBaseHalf = 1.96;
    wheelR = 0.36;
    tailY = 0.66;
    headY = 0.78;
    plateY = 0.44;
    wheelTrackX = 0.94;
    useDefaultBumpers = false;

    const cab = new THREE.Mesh(a.geos.lorryCab, a.flatYellowMat);
    cab.castShadow = true;
    const chassis = new THREE.Mesh(a.geos.lorryChassis, a.trimMat);
    chassis.position.set(0, 0.54, 0.1);
    const ws = new THREE.Mesh(a.geos.lorryWs, a.glassMat);
    ws.position.set(0, 1.72, -2.79);
    ws.rotation.x = 0.14;
    const sWin = new THREE.Mesh(a.geos.lorrySideWin, a.glassMat);
    sWin.position.set(0, 1.70, -2.19);
    const grille = new THREE.Mesh(a.geos.lorryGrille, a.trimMat);
    grille.position.set(0, 0.96, -2.97);
    const deck = new THREE.Mesh(a.geos.flatDeck, a.flatYellowMat);
    deck.position.set(0, 0.84, 0.82);
    const sideL = new THREE.Mesh(a.geos.flatSideWall, a.flatYellowMat);
    sideL.position.set(-1.02, 1.12, 0.82);
    const sideR = new THREE.Mesh(a.geos.flatSideWall, a.flatYellowMat);
    sideR.position.set(1.02, 1.12, 0.82);
    const tailGate = new THREE.Mesh(a.geos.flatTailGate, a.flatYellowMat);
    tailGate.position.set(0, 1.12, 2.96);
    const headRack = new THREE.Mesh(a.geos.flatHeadRack, a.flatYellowMat);
    headRack.position.set(0, 1.56, -1.28);
    const cargo = new THREE.Mesh(a.geos.flatCargoBox, a.flatCargoMat);
    cargo.position.set(-0.18, 1.14, 0.72);
    const pipe1 = new THREE.Mesh(a.geos.flatPipe, a.flatPipeMat);
    pipe1.position.set(0.68, 1.06, 0.86);
    const pipe2 = new THREE.Mesh(a.geos.flatPipe, a.flatPipeMat);
    pipe2.position.set(0.68, 1.24, 0.86);
    const beacon = new THREE.Mesh(a.geos.flatBeacon, a.amberMat);
    beacon.position.set(0, 2.54, -2.20);
    const haz = new THREE.Mesh(a.geos.lorryHazard, a.hazardMat);
    haz.position.set(0, 0.62, 3.04);
    g.add(cab, chassis, ws, sWin, grille, deck, sideL, sideR, tailGate, headRack, cargo, pipe1, pipe2, beacon, haz);
    for (const sx of [-1.04, 1.04]) {
      const mir = new THREE.Mesh(a.geos.lorryMirror, a.trimMat);
      mir.position.set(sx, 1.65, -2.75);
      g.add(mir);
    }
  } else if (variant === 'hiace200') {
    // Toyota HiAce 200 Series Commercial Panel Van (貨Van — flat nose, matte charcoal bumpers, twin silver grille slats, blind cargo flanks)
    len = 4.78;
    wid = 1.88;
    wheelBaseHalf = 1.44;
    wheelR = 0.31;
    tailY = 0.96;
    headY = 0.84;
    plateY = 0.58;
    wheelTrackX = 0.86;
    useDefaultBumpers = false;
    useDefaultTails = false;
    useDefaultHeads = false;

    const body = new THREE.Mesh(a.geos.hiace200Body, bodyMat);
    body.castShadow = true;
    g.add(body);

    // Steep raked front windshield + front cab door side windows (cargo flanks stay solid blind panel!) + rear tailgate glass
    const ws = new THREE.Mesh(a.geos.hiaceWs, a.glassMat);
    ws.position.set(0, 1.56, -1.96);
    ws.rotation.x = -0.36;
    const fSideWin = new THREE.Mesh(a.geos.hiaceFrontSideWin, a.glassMat);
    fSideWin.position.set(0, 1.50, -1.16);
    const rearWin = new THREE.Mesh(a.geos.hiaceRearWin, a.glassMat);
    rearWin.position.set(0, 1.50, 2.37);
    g.add(ws, fSideWin, rearWin);

    // Matte dark-charcoal front & rear commercial bumpers + lower radiator intake
    const fBump = new THREE.Mesh(a.geos.hiaceFrontBumper, a.matteBumperMat);
    fBump.position.set(0, 0.44, -2.35);
    const fIntake = new THREE.Mesh(a.geos.hiaceLowerIntake, a.trimMat);
    fIntake.position.set(0, 0.42, -2.41);
    const rBump = new THREE.Mesh(a.geos.hiaceRearBumper, a.matteBumperMat);
    rBump.position.set(0, 0.38, 2.36);
    g.add(fBump, fIntake, rBump);

    // Signature HiAce 200 twin horizontal silver grille slats + central oval badge + large rectangular headlights
    const gSlot = new THREE.Mesh(a.geos.hiaceGrilleSlot, a.trimMat);
    gSlot.position.set(0, 0.84, -2.37);
    const gBarTop = new THREE.Mesh(a.geos.hiaceGrilleBar, a.chromeMat);
    gBarTop.position.set(0, 0.90, -2.39);
    const gBarBot = new THREE.Mesh(a.geos.hiaceGrilleBar, a.chromeMat);
    gBarBot.position.set(0, 0.78, -2.39);
    const badge = new THREE.Mesh(a.geos.hiaceBadge, a.chromeMat);
    badge.position.set(0, 0.84, -2.40);
    g.add(gSlot, gBarTop, gBarBot, badge);

    for (const sx of [-0.69, 0.69]) {
      const hl = new THREE.Mesh(a.geos.hiaceHeadLamp, a.headMat);
      hl.position.set(sx, 0.84, -2.38);
      g.add(hl);
    }

    // Blind panel side sliding-door track rail, black door handles & rectangular commercial wing mirrors
    const slideRail = new THREE.Mesh(a.geos.hiaceSlideRail, a.trimMat);
    slideRail.position.set(0, 1.12, 1.18);
    const hFront = new THREE.Mesh(a.geos.hiaceHandle, a.trimMat);
    hFront.position.set(0, 1.04, -0.78);
    const hSlide = new THREE.Mesh(a.geos.hiaceHandle, a.trimMat);
    hSlide.position.set(0, 1.04, -0.22);
    g.add(slideRail, hFront, hSlide);

    for (const sx of [-0.99, 0.99]) {
      const mir = new THREE.Mesh(a.geos.hiaceMirror, a.matteBumperMat);
      mir.position.set(sx, 1.32, -1.66);
      g.add(mir);
    }

    // Tall vertical HiAce 200 red/amber rear tail lamp columns + chrome tailgate garnish + high-mount brake bar
    const garnish = new THREE.Mesh(a.geos.hiaceRearGarnish, a.chromeMat);
    garnish.position.set(0, 0.92, 2.40);
    const hiBrk = new THREE.Mesh(a.geos.hiaceHighBrake, a.tailMat);
    hiBrk.position.set(0, 1.84, 2.38);
    g.add(garnish, hiBrk);

    for (const sx of [-0.80, 0.80]) {
      const tl = new THREE.Mesh(a.geos.hiaceTailCol, a.tailMat);
      tl.position.set(sx, 0.96, 2.40);
      const amb = new THREE.Mesh(a.geos.hiaceTailAmber, a.amberMat);
      amb.position.set(sx, 0.96, 2.41);
      const fl = new THREE.Sprite(a.tailFlareMat);
      fl.position.set(sx, 0.96, 2.52);
      fl.scale.set(0.46, 0.42, 1);
      g.add(tl, amb, fl);
    }
  } else if (variant === 'lorry') {
    len = 6.26;
    wid = 2.14;
    wheelBaseHalf = 1.92;
    wheelR = 0.38;
    tailY = 0.62;
    headY = 0.78;
    plateY = 0.58;
    wheelTrackX = 0.96;
    useDefaultBumpers = false;
    useDefaultTails = false;

    // Steel chassis frame + cab-over painted cabin
    const chassis = new THREE.Mesh(a.geos.lorryChassis, a.trimMat);
    chassis.position.set(0, 0.58, 0.05);
    g.add(chassis);

    const cab = new THREE.Mesh(a.geos.lorryCab, bodyMat);
    cab.castShadow = true;
    g.add(cab);

    const ws = new THREE.Mesh(a.geos.lorryWs, a.glassMat);
    ws.position.set(0, 1.66, -3.03);
    ws.rotation.x = -0.14;
    g.add(ws);

    const sWin = new THREE.Mesh(a.geos.lorrySideWin, a.glassMat);
    sWin.position.set(0, 1.66, -2.18);
    g.add(sWin);

    const grille = new THREE.Mesh(a.geos.lorryGrille, a.trimMat);
    grille.position.set(0, 1.04, -3.11);
    g.add(grille);

    const fBump = new THREE.Mesh(a.geos.bumperWide, a.chromeMat);
    fBump.position.set(0, 0.52, -3.14);
    g.add(fBump);

    // Tall Japanese side truck mirrors + 3 glowing amber roof markers
    for (const sx of [-1.14, 1.14]) {
      const m = new THREE.Mesh(a.geos.lorryMirror, a.trimMat);
      m.position.set(sx, 1.62, -2.92);
      g.add(m);
    }
    for (const mx of [-0.55, 0, 0.55]) {
      const mk = new THREE.Mesh(a.geos.lorryMarker, a.amberMat);
      mk.position.set(mx, 2.30, -2.92);
      g.add(mk);
    }

    // Corrugated white aluminum cargo box (side-textured + clean rear doors)
    const boxMats = [
      a.lorryBoxMat, a.lorryBoxMat,
      a.lorryRearMat, a.trimMat,
      a.lorryRearMat, a.lorryRearMat,
    ];
    const cargo = new THREE.Mesh(a.geos.lorryBox, boxMats);
    cargo.position.set(0, 1.84, 0.90);
    cargo.castShadow = true;
    g.add(cargo);

    // Rear door vertical center seam & lock bars
    const seam = new THREE.Mesh(a.geos.lorryRearSeam, a.alloyDarkMat);
    seam.position.set(0, 1.84, 3.12);
    g.add(seam);

    // Red/white highway hazard underrun bumper + mudflaps
    const hazard = new THREE.Mesh(a.geos.lorryHazard, a.hazardMat);
    hazard.position.set(0, 0.44, 3.12);
    g.add(hazard);
    for (const mx of [-0.82, 0.82]) {
      const flap = new THREE.Mesh(a.geos.lorryMudflap, a.trimMat);
      flap.position.set(mx, 0.34, 2.66);
      g.add(flap);

      const tl = new THREE.Mesh(a.geos.lorryTail, a.tailMat);
      tl.position.set(mx, 0.68, 3.13);
      g.add(tl);
      const fl = new THREE.Sprite(a.tailFlareMat);
      fl.position.set(mx, 0.68, 3.24);
      fl.scale.set(0.56, 0.38, 1);
      g.add(fl);
    }
  } else if (variant === 'mpv') {
    len = 4.88;
    wid = 1.98;
    wheelBaseHalf = 1.50;
    wheelR = 0.33;
    tailY = 1.06;
    headY = 0.84;
    plateY = 0.72;
    wheelTrackX = 0.92;
    useDefaultBumpers = false;
    useDefaultTails = false;

    const body = new THREE.Mesh(a.geos.mpvBody, bodyMat);
    body.castShadow = true;
    g.add(body);

    const glass = new THREE.Mesh(a.geos.mpvGlassBand, a.glassMat);
    g.add(glass);

    // Signature Alphard / Vellfire chrome shield grille
    const grille = new THREE.Mesh(a.geos.mpvGrille, a.chromeMat);
    grille.position.set(0, 0.68, -2.41);
    g.add(grille);

    // Roofline rear spoiler & chrome tailgate garnish
    const sp = new THREE.Mesh(a.geos.mpvSpoiler, bodyMat);
    sp.position.set(0, 1.82, 2.28);
    g.add(sp);
    const bar = new THREE.Mesh(a.geos.mpvChromeBar, a.chromeMat);
    bar.position.set(0, 1.04, 2.43);
    g.add(bar);

    for (const sx of [-1.03, 1.03]) {
      const m = new THREE.Mesh(a.geos.mirror, bodyMat);
      m.position.set(sx, 1.18, -1.24);
      g.add(m);
    }
    // Tall vertical crimson LED rear tail pillars
    for (const tx of [-0.82, 0.82]) {
      const tp = new THREE.Mesh(a.geos.mpvTailPillar, a.tailMat);
      tp.position.set(tx, 1.16, 2.42);
      g.add(tp);
      const fl = new THREE.Sprite(a.tailFlareMat);
      fl.position.set(tx, 1.12, 2.54);
      fl.scale.set(0.52, 0.56, 1);
      g.add(fl);
    }
  } else if (variant === 'sport') {
    len = 4.44;
    wid = 1.98;
    wheelBaseHalf = 1.36;
    wheelR = 0.32;
    tailY = 0.68;
    headY = 0.50;
    plateY = 0.44;
    wheelTrackX = 0.93;
    useDefaultBumpers = false;
    useDefaultTails = false;
    useDarkRims = true;

    const body = new THREE.Mesh(a.geos.sportBody, bodyMat);
    body.castShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(a.geos.sportGlass, a.glassMat));
    g.add(new THREE.Mesh(a.geos.sportRoof, bodyMat));

    // Low rear pedestal wing + rear diffuser + dual exhausts
    const wing = new THREE.Mesh(a.geos.sportWingBlade, a.trimMat);
    wing.position.set(0, 0.99, 2.02);
    g.add(wing);
    for (const sx of [-0.62, 0.62]) {
      const st = new THREE.Mesh(a.geos.sportWingStrut, a.trimMat);
      st.position.set(sx, 0.90, 2.02);
      g.add(st);
    }
    const diff = new THREE.Mesh(a.geos.sportDiffuser, a.trimMat);
    diff.position.set(0, 0.28, 2.18);
    g.add(diff);
    for (const ex of [-0.56, 0.56]) {
      const pipe = new THREE.Mesh(a.geos.exhaustTip, a.chromeMat);
      pipe.position.set(ex, 0.26, 2.24);
      g.add(pipe);
    }
    // Full-width sports LED taillight bar + bright outer pods
    const tBar = new THREE.Mesh(a.geos.sportTailBar, a.tailMat);
    tBar.position.set(0, 0.70, 2.22);
    g.add(tBar);
    for (const tx of [-0.68, 0.68]) {
      const fl = new THREE.Sprite(a.tailFlareMat);
      fl.position.set(tx, 0.70, 2.34);
      fl.scale.set(0.56, 0.36, 1);
      g.add(fl);
    }
    for (const sx of [-0.99, 0.99]) {
      const m = new THREE.Mesh(a.geos.mirror, bodyMat);
      m.position.set(sx, 0.84, -0.58);
      g.add(m);
    }
  } else if (variant === 'van') {
    len = 4.76;
    wid = 2.02;
    wheelBaseHalf = 1.48;
    wheelR = 0.34;
    tailY = 0.76;
    headY = 0.74;
    plateY = 0.58;
    wheelTrackX = 0.93;

    const body = new THREE.Mesh(a.geos.vanBody, bodyMat);
    body.castShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(a.geos.vanRoofCap, a.creamMat);
    roof.position.set(0, 1.84, 0.14);
    g.add(roof);
    const stripe = new THREE.Mesh(a.geos.vanStripe, a.creamMat);
    stripe.position.set(0, 0.86, 0.04);
    g.add(stripe);
    const rWin = new THREE.Mesh(a.geos.vanWinRear, a.glassMat);
    rWin.position.set(0, 1.36, 2.35);
    g.add(rWin);
    const fWin = new THREE.Mesh(a.geos.vanWinFront, a.glassMat);
    fWin.position.set(0, 1.36, -2.28);
    fWin.rotation.x = -0.22;
    g.add(fWin);
    const sWin = new THREE.Mesh(a.geos.vanSideWin, a.glassMat);
    sWin.position.set(0, 1.38, -0.25);
    g.add(sWin);
    for (const rz of [-0.9, 0.9]) {
      const bar = new THREE.Mesh(a.geos.vanRackBar, a.trimMat);
      bar.position.set(0, 1.94, rz);
      g.add(bar);
    }
  } else if (variant === 'pickup') {
    len = 4.74;
    wid = 1.96;
    wheelBaseHalf = 1.52;
    wheelR = 0.34;
    tailY = 0.74;
    headY = 0.68;
    plateY = 0.54;
    wheelTrackX = 0.92;
    const bed = new THREE.Mesh(a.geos.pickupBed, bodyMat);
    bed.position.set(0, 0.72, 0);
    bed.castShadow = true;
    g.add(bed);
    const cab = new THREE.Mesh(a.geos.pickupCab, bodyMat);
    cab.position.set(0, 1.34, -0.45);
    cab.castShadow = true;
    g.add(cab);
    const liner = new THREE.Mesh(a.geos.pickupLiner, a.trimMat);
    liner.position.set(0, 1.04, 1.25);
    g.add(liner);
    const rWin = new THREE.Mesh(a.geos.pickupWin, a.glassMat);
    rWin.position.set(0, 1.38, 0.52);
    g.add(rWin);
    const rollBar = new THREE.Mesh(a.geos.pickupRoll, a.chromeMat);
    rollBar.position.set(0, 1.26, 0.72);
    g.add(rollBar);
  } else if (variant === 'convertible') {
    len = 4.28;
    wid = 1.92;
    wheelBaseHalf = 1.32;
    tailY = 0.66;
    headY = 0.56;
    plateY = 0.52;
    wheelTrackX = 0.89;
    const base = new THREE.Mesh(a.geos.convBody, bodyMat);
    base.castShadow = true;
    g.add(base);
    const tub = new THREE.Mesh(a.geos.convTub, a.trimMat);
    tub.position.set(0, 0.80, 0.05);
    g.add(tub);
    const ws = new THREE.Mesh(a.geos.convWs, a.glassMat);
    ws.position.set(0, 1.04, -0.62);
    ws.rotation.x = -0.58;
    g.add(ws);
    for (const sx of [-0.40, 0.40]) {
      const seat = new THREE.Mesh(a.geos.convSeat, a.tanMat);
      seat.position.set(sx, 0.96, 0.24);
      g.add(seat);
    }
    const tonneau = new THREE.Mesh(a.geos.convTonneau, a.tanMat);
    tonneau.position.set(0, 0.89, 0.90);
    g.add(tonneau);
  } else if (variant === 'coupe') {
    len = 4.36;
    wid = 1.90;
    wheelBaseHalf = 1.32;
    tailY = 0.68;
    headY = 0.54;
    plateY = 0.50;
    wheelTrackX = 0.89;
    useDarkRims = true;
    const body = new THREE.Mesh(a.geos.coupeBody, bodyMat);
    body.castShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(a.geos.coupeGlass, a.glassMat));
    g.add(new THREE.Mesh(a.geos.coupeRoof, bodyMat));
    const spoiler = new THREE.Mesh(a.geos.coupeSpoiler, a.trimMat);
    spoiler.position.set(0, 0.90, 2.02);
    g.add(spoiler);
    const rPanel = new THREE.Mesh(a.geos.coupeRearPanel, a.trimMat);
    rPanel.position.set(0, 0.68, 2.18);
    g.add(rPanel);
    for (const sx of [-0.96, 0.96]) {
      const m = new THREE.Mesh(a.geos.mirror, bodyMat);
      m.position.set(sx, 0.86, -0.52);
      g.add(m);
    }
  } else {
    // Sculpted Executive 4-Door Sedan
    len = 4.52;
    wid = 1.90;
    wheelBaseHalf = 1.38;
    tailY = 0.70;
    headY = 0.58;
    plateY = 0.54;
    wheelTrackX = 0.89;
    const body = new THREE.Mesh(a.geos.sedanBody, bodyMat);
    body.castShadow = true;
    g.add(body);
    g.add(new THREE.Mesh(a.geos.sedanGlass, a.glassMat));
    g.add(new THREE.Mesh(a.geos.sedanRoof, bodyMat));
    const grille = new THREE.Mesh(a.geos.sedanGrille, a.trimMat);
    grille.position.set(0, 0.58, -2.26);
    g.add(grille);
    const tGarnish = new THREE.Mesh(a.geos.sedanTailGarnish, a.trimMat);
    tGarnish.position.set(0, 0.70, 2.26);
    g.add(tGarnish);
    const pipe = new THREE.Mesh(a.geos.exhaustTip, a.chromeMat);
    pipe.position.set(0.56, 0.28, 2.26);
    g.add(pipe);
    for (const sx of [-0.96, 0.96]) {
      const m = new THREE.Mesh(a.geos.mirror, bodyMat);
      m.position.set(sx, 0.90, -0.58);
      g.add(m);
    }
  }

  // Grounded contact shadow plane
  const shadow = new THREE.Mesh(a.geos.shadow, a.shadowMat);
  shadow.scale.set(wid + 0.58, 1, len + 0.68);
  shadow.position.y = 0.026;
  g.add(shadow);

  // Subtle trim bumpers for classic variants
  if (useDefaultBumpers) {
    const bumpGeo = wid > 1.95 ? a.geos.bumperWide : a.geos.bumper;
    const rBump = new THREE.Mesh(bumpGeo, a.trimMat);
    rBump.position.set(0, 0.34, len / 2 + 0.01);
    g.add(rBump);
    const fBump = new THREE.Mesh(bumpGeo, a.trimMat);
    fBump.position.set(0, 0.34, -len / 2 - 0.01);
    g.add(fBump);
  }

  // Active emissive taillights + subtle additive rear flare sprites + emissive headlights
  for (const tx of [-wid * 0.36, wid * 0.36]) {
    if (useDefaultTails) {
      const tl = new THREE.Mesh(a.geos.tail, a.tailMat);
      tl.position.set(tx, tailY, len / 2 + 0.02);
      g.add(tl);

      const fl = new THREE.Sprite(a.tailFlareMat);
      fl.position.set(tx, tailY, len / 2 + 0.14);
      fl.scale.set(0.48, 0.34, 1);
      g.add(fl);
    }

    if (useDefaultHeads) {
      const hl = new THREE.Mesh(a.geos.head, a.headMat);
      hl.position.set(tx, headY, -len / 2 - 0.01);
      g.add(hl);
    }
  }

  const plate = new THREE.Mesh(a.geos.plate, a.plates[idx % a.plates.length]);
  plate.position.set(0, plateY, len / 2 + 0.035);
  g.add(plate);

  // Spinning shared-geometry wheels with center hub cap (4 wheels standard; 6 wheels for 3-axle HK Double-Decker Bus)
  const tGeo = wheelR > 0.36 ? a.geos.tire38 : (wheelR > 0.32 ? a.geos.tire34 : a.geos.tire31);
  const rGeo = wheelR > 0.36 ? a.geos.rim38 : (wheelR > 0.32 ? a.geos.rim34 : a.geos.rim31);
  const hGeo = wheelR > 0.36 ? a.geos.hub38 : (wheelR > 0.32 ? a.geos.hub34 : a.geos.hub31);
  const rimM = useDarkRims ? a.alloyDarkMat : a.rimMat;
  const axleZs = extraRearAxleZ != null ? [-wheelBaseHalf, extraRearAxleZ, wheelBaseHalf] : [-wheelBaseHalf, wheelBaseHalf];
  const wheels = [];
  for (const wx of [-wheelTrackX, wheelTrackX]) {
    for (const wz of axleZs) {
      const wg = new THREE.Group();
      wg.position.set(wx, wheelR, wz);
      wg.add(new THREE.Mesh(tGeo, a.tireMat));
      wg.add(new THREE.Mesh(rGeo, rimM));
      wg.add(new THREE.Mesh(hGeo, a.trimMat));
      g.add(wg);
      wheels.push(wg);
    }
  }

  return { group: g, wheels, wheelR, halfLen: len * 0.5, halfWid: wid * 0.5 };
}

// ============================================================================
// CACHED MERGED-LAYER BIOME PROP TEMPLATES FOR INSTANCED RENDERING
// ============================================================================
const _shibuyaVisualCache = new WeakMap();

function getShibuyaVisualTextures(THREE) {
  let cache = _shibuyaVisualCache.get(THREE);
  if (cache) return cache;

  const makeTex = (w, h, drawFn, repeatX = 1, repeatY = 1) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    drawFn(cv.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.needsUpdate = true;
    markShared(tex);
    return tex;
  };

  // Helper: draw albedo + selective emissive pair so concrete/steel stays architecturally shaded while ONLY windows/LEDs/shops glow!
  const makePair = (w, h, drawBoth) => {
    const cvA = document.createElement('canvas'); cvA.width = w; cvA.height = h;
    const cvE = document.createElement('canvas'); cvE.width = w; cvE.height = h;
    const ctxA = cvA.getContext('2d');
    const ctxE = cvE.getContext('2d');
    ctxE.fillStyle = '#000000';
    ctxE.fillRect(0, 0, w, h);
    drawBoth(ctxA, ctxE, w, h);
    const map = new THREE.CanvasTexture(cvA);
    const emissiveMap = new THREE.CanvasTexture(cvE);
    if (THREE.SRGBColorSpace) {
      map.colorSpace = THREE.SRGBColorSpace;
      emissiveMap.colorSpace = THREE.SRGBColorSpace;
    }
    map.needsUpdate = true;
    emissiveMap.needsUpdate = true;
    markShared(map);
    markShared(emissiveMap);
    return { map, emissiveMap };
  };

  // 1. ARCHETYPE A — Classic Shibuya Corner Commercial (Photo-3 Left: warm stone/grid windows + golden cafe ground floor + slim vertical JP sign)
  const commercialPair = makePair(512, 1024, (a, e, w, h) => {
    // Muted warm architectural concrete/tile shell (unlit in emissive!)
    a.fillStyle = '#384152';
    a.fillRect(0, 0, w, h);
    a.fillStyle = '#28303e';
    for (let y = 0; y < h * 0.76; y += 54) a.fillRect(0, y, w, 10);
    for (let x = 0; x < w; x += 64) a.fillRect(x, 0, 6, h * 0.76);

    // Recessed architectural office/restaurant windows across floors 3..10 (varied warm amber, cool white & dark unlit panes!)
    let seed = 17;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let row = 0; row < 12; row++) {
      const y = 26 + row * 56;
      for (let col = 0; col < 6; col++) {
        const x = 14 + col * 62;
        if (x > 370) continue; // leave right strip for vertical blade/window
        const r = rnd();
        a.fillStyle = '#141a26';
        a.fillRect(x, y, 50, 38);
        if (r > 0.28) {
          const colHex = r > 0.72 ? '#ffe1a4' : r > 0.48 ? '#ffd086' : '#cbe4ff';
          a.fillStyle = colHex;
          a.fillRect(x + 3, y + 3, 44, 32);
          e.fillStyle = r > 0.60 ? '#d8a65a' : '#80a2c8';
          e.fillRect(x + 3, y + 3, 44, 32);
          // Subtle interior blinds/mullion
          a.fillStyle = 'rgba(20,28,42,0.35)';
          a.fillRect(x + 3, y + 3, 44, 9);
          a.fillRect(x + 23, y + 3, 3, 32);
        }
      }
    }

    // Two restrained authentic horizontal floor fascia signs (like photo-3 left corner)
    const drawMiniSign = (x, y, sw, sh, bg, fg, txt) => {
      a.fillStyle = bg; a.fillRect(x, y, sw, sh);
      e.fillStyle = bg; e.fillRect(x, y, sw, sh);
      a.fillStyle = fg; e.fillStyle = fg;
      a.font = '900 24px "Noto Sans JP", sans-serif';
      e.font = a.font;
      a.textAlign = 'center'; a.textBaseline = 'middle';
      e.textAlign = 'center'; e.textBaseline = 'middle';
      a.fillText(txt, x + sw * 0.5, y + sh * 0.52, sw - 12);
      e.fillText(txt, x + sw * 0.5, y + sh * 0.52, sw - 12);
    };
    drawMiniSign(14, 78, 358, 42, '#f0f4f8', '#c82026', 'しゃぶ葉  ·  SHIBUYA');
    drawMiniSign(14, 190, 358, 40, '#1e2430', '#ff9e38', 'Café レストラン ガスト');

    // Slim crisp teal vertical optical/clinic sign along right edge (exactly like photo-3!)
    a.fillStyle = '#0e78a8'; a.fillRect(398, 28, 96, 620);
    e.fillStyle = '#0d5e88'; e.fillRect(398, 28, 96, 620);
    a.strokeStyle = '#d8f4ff'; a.lineWidth = 4; a.strokeRect(398, 28, 96, 620);
    a.fillStyle = '#ffffff'; e.fillStyle = '#e8f8ff';
    a.font = '900 38px "Noto Sans JP", sans-serif'; e.font = a.font;
    a.textAlign = 'center'; a.textBaseline = 'middle';
    e.textAlign = 'center'; e.textBaseline = 'middle';
    const vTxt = ['渋', '谷', 'ス', 'ク', 'ラ', 'ン', 'ブ', 'ル'];
    for (let i = 0; i < vTxt.length; i++) {
      a.fillText(vTxt[i], 446, 76 + i * 68);
      e.fillText(vTxt[i], 446, 76 + i * 68);
    }

    // Warm golden 2-story glass retail storefront at street level (bottom 24%)
    const sg = a.createLinearGradient(0, h * 0.77, 0, h);
    sg.addColorStop(0, '#ffd988');
    sg.addColorStop(0.55, '#f2a63c');
    sg.addColorStop(1, '#c97220');
    a.fillStyle = sg; a.fillRect(10, h * 0.77, w - 20, h * 0.22);
    e.fillStyle = '#d49034'; e.fillRect(10, h * 0.77, w - 20, h * 0.22);
    a.fillStyle = '#181c24'; e.fillStyle = '#000000';
    for (let x = 10; x < w; x += 84) { a.fillRect(x, h * 0.77, 8, h * 0.22); e.fillRect(x, h * 0.77, 8, h * 0.22); }
    a.fillRect(10, h * 0.88, w - 20, 10); e.fillRect(10, h * 0.88, w - 20, 10);
    a.fillStyle = '#14171f'; a.fillRect(10, h * 0.725, w - 20, 44);
    e.fillStyle = '#000000'; e.fillRect(10, h * 0.725, w - 20, 44);
    a.fillStyle = '#fff5dc'; e.fillStyle = '#ffe8b4';
    a.font = '800 26px "Barlow Semi Condensed", system-ui, sans-serif'; e.font = a.font;
    a.fillText("L'OCCITANE  ·  SHIBUYA CAFE", w * 0.5, h * 0.725 + 22);
    e.fillText("L'OCCITANE  ·  SHIBUYA CAFE", w * 0.5, h * 0.725 + 22);
  });

  // 2. ARCHETYPE B — QFRONT / Tsutaya / Starbucks Glass Curtain-Wall Media Tower (Photo-3 Right Foreground!)
  const tsutayaPair = makePair(512, 1024, (a, e, w, h) => {
    // Deep reflective blue-steel curtain-wall glass facade
    const bg = a.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e3c68');
    bg.addColorStop(0.55, '#162c50');
    bg.addColorStop(1, '#101a2c');
    a.fillStyle = bg; a.fillRect(0, 0, w, h);

    // Embedded glowing bright white/cyan QFRONT LED screen in upper-mid curtain wall
    const led = a.createLinearGradient(44, 96, w - 44, 520);
    led.addColorStop(0, '#eaf8ff');
    led.addColorStop(0.5, '#9ce8ff');
    led.addColorStop(1, '#ffdfe8');
    a.fillStyle = led; a.fillRect(44, 96, w - 88, 420);
    e.fillStyle = '#b4e4ff'; e.fillRect(44, 96, w - 88, 420);
    // Red-gold traditional stamp accent + crisp "I LOVE TOKYO" graphic (just like photo-3 right screen!)
    a.fillStyle = '#d92820'; e.fillStyle = '#c82018';
    a.fillRect(w - 178, 128, 96, 172); e.fillRect(w - 178, 128, 96, 172);
    a.fillStyle = '#ffe588'; e.fillStyle = '#ffd564';
    a.font = '900 44px "Noto Sans JP", sans-serif'; e.font = a.font;
    a.textAlign = 'center'; a.textBaseline = 'middle';
    e.textAlign = 'center'; e.textBaseline = 'middle';
    a.fillText('渋', w - 130, 184); e.fillText('渋', w - 130, 184);
    a.fillText('谷', w - 130, 248); e.fillText('谷', w - 130, 248);
    a.fillStyle = '#142442';
    a.font = '900 42px "Arial Black", system-ui, sans-serif';
    a.fillText('TOKYO', 184, 240);
    a.font = '700 28px system-ui, sans-serif';
    a.fillText('SHIBUYA LIVE', 184, 300);

    // Warm golden glowing 2-story STARBUCKS / TSUTAYA glass atrium (bottom 32%, just like photo-3!)
    const sg = a.createLinearGradient(0, h * 0.66, 0, h);
    sg.addColorStop(0, '#ffe39a');
    sg.addColorStop(0.5, '#f0a238');
    sg.addColorStop(1, '#c46c1c');
    a.fillStyle = sg; a.fillRect(0, h * 0.67, w, h * 0.33);
    e.fillStyle = '#dc9434'; e.fillRect(0, h * 0.67, w, h * 0.33);

    // Sleek dark architectural vertical steel curtain-wall mullions overlaying EVERYTHING (authentic QFRONT grid!)
    a.fillStyle = '#101824'; e.fillStyle = '#000000';
    for (let x = 0; x < w; x += 36) {
      a.fillRect(x, 0, 5, h);
      e.fillRect(x, 0, 5, h);
    }
    for (let y = 0; y < h; y += 64) {
      a.fillRect(0, y, w, 6);
      e.fillRect(0, y, w, 6);
    }
    // Crisp backlit white "STARBUCKS · TSUTAYA" street-level sign band
    a.fillStyle = '#121820'; e.fillStyle = '#000000';
    a.fillRect(0, h * 0.72, w, 46); e.fillRect(0, h * 0.72, w, 46);
    a.fillStyle = '#ffffff'; e.fillStyle = '#e8fff0';
    a.font = '900 30px "Barlow Semi Condensed", system-ui, sans-serif'; e.font = a.font;
    a.fillText('STARBUCKS  ·  TSUTAYA', w * 0.5, h * 0.72 + 23);
    e.fillText('STARBUCKS  ·  TSUTAYA', w * 0.5, h * 0.72 + 23);
  });

  // 3. ARCHETYPE C — Magnet / DMM / Rakuten Warm Terracotta Media Corner (Photo-3 Center-Right!)
  const magnetPair = makePair(512, 1024, (a, e, w, h) => {
    // Warm architectural tan/terracotta precast cladding (stays shaded!)
    a.fillStyle = '#7c645a';
    a.fillRect(0, 0, w, h);
    a.fillStyle = '#5a463f';
    for (let y = 0; y < h; y += 48) a.fillRect(0, y, w, 4);

    // Upper glowing magenta/pink framed billboard (Rakuten style from photo-3!)
    const g1 = a.createLinearGradient(34, 62, w - 34, 300);
    g1.addColorStop(0, '#c81258');
    g1.addColorStop(0.55, '#ff4898');
    g1.addColorStop(1, '#ffe4f0');
    a.fillStyle = g1; a.fillRect(34, 62, w - 68, 240);
    e.fillStyle = '#c43a78'; e.fillRect(34, 62, w - 68, 240);
    a.fillStyle = '#ffffff'; e.fillStyle = '#ffffff';
    a.font = '900 48px "Arial Black", system-ui, sans-serif'; e.font = a.font;
    a.textAlign = 'center'; a.textBaseline = 'middle';
    e.textAlign = 'center'; e.textBaseline = 'middle';
    a.fillText('SHIBUYA', w * 0.5, 140); e.fillText('SHIBUYA', w * 0.5, 140);
    a.font = '800 32px "Noto Sans JP", sans-serif'; e.font = a.font;
    a.fillText('ファッション · MUSIC', w * 0.5, 224); e.fillText('ファッション · MUSIC', w * 0.5, 224);

    // Mid-wall framed dramatic anime/cyberpunk display (DMM style from photo-3!)
    const g2 = a.createLinearGradient(68, 356, w - 68, 636);
    g2.addColorStop(0, '#121834');
    g2.addColorStop(0.5, '#2c54c8');
    g2.addColorStop(1, '#5ce2ff');
    a.fillStyle = g2; a.fillRect(68, 356, w - 136, 280);
    e.fillStyle = '#2d72c8'; e.fillRect(68, 356, w - 136, 280);
    // Stylized anime hair/visor silhouette inside screen
    a.fillStyle = '#ff3878'; e.fillStyle = '#d82e68';
    a.beginPath(); a.arc(w * 0.5, 468, 72, Math.PI, 0); a.fill();
    e.beginPath(); e.arc(w * 0.5, 468, 72, Math.PI, 0); e.fill();
    a.fillStyle = '#f2f6ff'; e.fillStyle = '#d8ecff';
    a.fillRect(88, 560, w - 176, 56); e.fillRect(88, 560, w - 176, 56);
    a.fillStyle = '#121622';
    a.font = '900 38px "Arial Black", system-ui, sans-serif';
    a.fillText('MAGNET 109', w * 0.5, 588);

    // Warm street-level bookstore / retail glow ("大盛堂書店" vibe from photo-3)
    a.fillStyle = '#f2be62'; a.fillRect(16, h * 0.74, w - 32, h * 0.24);
    e.fillStyle = '#c8923c'; e.fillRect(16, h * 0.74, w - 32, h * 0.24);
    a.fillStyle = '#1a1e26'; e.fillStyle = '#000000';
    for (let x = 16; x < w; x += 96) { a.fillRect(x, h * 0.74, 8, h * 0.24); e.fillRect(x, h * 0.74, 8, h * 0.24); }
    a.fillStyle = '#f8f2e4'; e.fillStyle = '#e8dcc4';
    a.fillRect(16, h * 0.69, w - 32, 48); e.fillRect(16, h * 0.69, w - 32, 48);
    a.fillStyle = '#1a2030';
    a.font = '900 34px "Noto Sans JP", sans-serif';
    a.fillText('大盛堂書店 · BOOKS', w * 0.5, h * 0.69 + 24);
  });

  // 4. ARCHETYPE D — Modern Shibuya Parco / Modi Clean Architectural Retail
  const modernRetailPair = makePair(512, 1024, (a, e, w, h) => {
    a.fillStyle = '#8d929e';
    a.fillRect(0, 0, w, h);
    // Clean horizontal architectural glass ribbon bands (warm & cool interior boutique glow)
    for (let row = 0; row < 7; row++) {
      const y = 42 + row * 94;
      a.fillStyle = '#1c2434'; a.fillRect(18, y, w - 36, 54);
      const warm = row % 2 === 0;
      a.fillStyle = warm ? '#ffe0a8' : '#b8dcff';
      a.fillRect(24, y + 6, w - 48, 42);
      e.fillStyle = warm ? '#b88c48' : '#648cb8';
      e.fillRect(24, y + 6, w - 48, 42);
      // Clean vertical glass mullions
      a.fillStyle = '#252d3c'; e.fillStyle = '#000000';
      for (let x = 64; x < w - 40; x += 62) {
        a.fillRect(x, y, 5, 54); e.fillRect(x, y, 5, 54);
      }
    }
    // Sleek warm luxury ground-floor boutique window
    a.fillStyle = '#ffe5b0'; a.fillRect(14, h * 0.74, w - 28, h * 0.24);
    e.fillStyle = '#cc9c54'; e.fillRect(14, h * 0.74, w - 28, h * 0.24);
    a.fillStyle = '#181d26'; e.fillStyle = '#000000';
    a.fillRect(14, h * 0.70, w - 28, 38); e.fillRect(14, h * 0.70, w - 28, 38);
    a.fillStyle = '#ffffff'; e.fillStyle = '#eef4ff';
    a.font = '800 28px "Barlow Semi Condensed", sans-serif'; e.font = a.font;
    a.textAlign = 'center'; a.textBaseline = 'middle';
    e.textAlign = 'center'; e.textBaseline = 'middle';
    a.fillText('SHIBUYA  MODI  ·  PARCO', w * 0.5, h * 0.70 + 19);
    e.fillText('SHIBUYA  MODI  ·  PARCO', w * 0.5, h * 0.70 + 19);
  });

  // 5. ARCHETYPE E — Tall Reflective Blue-Silver Glass Skyscraper (Photo-3 Background Shibuya Mark City / Scramble Square)
  const glassTowerPair = makePair(512, 1024, (a, e, w, h) => {
    const g = a.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3e6da6');
    g.addColorStop(0.5, '#214272');
    g.addColorStop(1, '#122444');
    a.fillStyle = g; a.fillRect(0, 0, w, h);
    let seed = 73;
    const rnd = () => { seed = (seed * 48271) % 2147483647; return (seed - 1) / 2147483646; };
    for (let y = 18; y < h - 24; y += 26) {
      a.fillStyle = 'rgba(10, 18, 34, 0.55)';
      a.fillRect(0, y, w, 5);
      for (let x = 10; x < w - 10; x += 48) {
        const r = rnd();
        if (r > 0.62) {
          const lit = r > 0.85 ? '#ffe4ad' : '#cce6ff';
          a.fillStyle = lit;
          a.fillRect(x, y + 6, 38, 16);
          e.fillStyle = r > 0.85 ? '#b89452' : '#6c98c8';
          e.fillRect(x, y + 6, 38, 16);
        }
      }
    }
    a.fillStyle = 'rgba(180,220,255,0.22)';
    for (let x = 0; x < w; x += 48) a.fillRect(x, 0, 3, h);
  });

  // 6. Seibu Shibuya Brutalist Ribbed Precast Concrete Facade
  const seibuRibs = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b4b2a8';
    ctx.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 5;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        ctx.fillStyle = '#7e7d75';
        ctx.fillRect(x + 9, y + 10, cw - 18, rh - 18);
        ctx.fillStyle = '#97968d';
        ctx.fillRect(x + 14, y + 15, cw - 28, rh - 28);
        ctx.strokeStyle = '#d4d2c8';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 6, y + 7, cw - 12, rh - 12);
      }
      ctx.fillStyle = '#6c6b64';
      ctx.fillRect(0, r * rh, w, 6);
    }
  }, 2, 2);

  // 7. Authentic SHIBUYA 109 Cylinder Texture (ribbed silver-grey tower + bright glowing magenta 109 crown + Tokyo fashion editorial + mullioned lobby)
  const shibuya109Pair = makePair(1024, 1024, (a, e, w, h) => {
    a.fillStyle = '#7c8290';
    a.fillRect(0, 0, w, h);
    a.fillStyle = '#5f6574';
    for (let y = 0; y < h; y += 22) a.fillRect(0, y, w, 3);

    // Signature dark crown collar + large unmistakable glowing magenta-pink "109" + "SHIBUYA" (placed in upper-visible band!)
    a.fillStyle = '#363c4a';
    a.fillRect(0, 44, w, 210);
    a.fillStyle = '#ff46c8'; e.fillStyle = '#ff2ec0';
    a.font = '900 132px "Arial Black", system-ui, sans-serif'; e.font = a.font;
    a.textAlign = 'center'; a.textBaseline = 'middle';
    e.textAlign = 'center'; e.textBaseline = 'middle';
    a.fillText('109', w * 0.5, 134); e.fillText('109', w * 0.5, 134);
    a.strokeStyle = '#ffe0f6'; a.lineWidth = 5; a.strokeText('109', w * 0.5, 134);
    a.fillStyle = '#ffffff'; e.fillStyle = '#edf4ff';
    a.font = '800 34px system-ui, sans-serif'; e.font = a.font;
    a.fillText('SHIBUYA', w * 0.5, 218); e.fillText('SHIBUYA', w * 0.5, 218);

    // Stylish luminous Shibuya fashion editorial billboard centerpiece (clean editorial gradient + crisp fashion typography)
    const pGrad = a.createLinearGradient(0, 290, 0, 740);
    pGrad.addColorStop(0, '#ffd8ec');
    pGrad.addColorStop(0.45, '#ff9bc8');
    pGrad.addColorStop(1, '#4c3882');
    a.fillStyle = pGrad; a.fillRect(w * 0.5 - 128, 290, 256, 445);
    const peGrad = e.createLinearGradient(0, 290, 0, 740);
    peGrad.addColorStop(0, '#d8a8c4');
    peGrad.addColorStop(0.5, '#c46c9c');
    peGrad.addColorStop(1, '#3a2c68');
    e.fillStyle = peGrad; e.fillRect(w * 0.5 - 128, 290, 256, 445);
    a.strokeStyle = '#ffffff'; a.lineWidth = 6; a.strokeRect(w * 0.5 - 128, 290, 256, 445);

    // Clean graphic Tokyo fashion accents (overlapping luminous editorial rings + bold typography)
    a.strokeStyle = 'rgba(255,255,255,0.65)'; a.lineWidth = 5;
    a.beginPath(); a.arc(w * 0.5, 455, 74, 0, Math.PI * 2); a.stroke();
    a.fillStyle = 'rgba(255,255,255,0.22)';
    a.beginPath(); a.arc(w * 0.5 + 22, 438, 48, 0, Math.PI * 2); a.fill();
    a.fillStyle = '#ffffff'; e.fillStyle = '#ffffff';
    a.font = '900 44px "Barlow Semi Condensed", system-ui, sans-serif'; e.font = a.font;
    a.fillText('TOKYO', w * 0.5, 442); e.fillText('TOKYO', w * 0.5, 442);
    a.font = '800 32px "Barlow Semi Condensed", system-ui, sans-serif'; e.font = a.font;
    a.fillText('FASHION', w * 0.5, 486); e.fillText('FASHION', w * 0.5, 486);
    a.fillStyle = '#fff5d8'; e.fillStyle = '#ffe8a8';
    a.font = '800 26px "Noto Sans JP", system-ui, sans-serif'; e.font = a.font;
    a.fillText('渋谷 109 · STYLE', w * 0.5, 650); e.fillText('渋谷 109 · STYLE', w * 0.5, 650);
    a.fillStyle = '#1d1630'; a.fillRect(w * 0.5 - 110, 682, 220, 36);
    a.fillStyle = '#ff68d4'; e.fillStyle = '#ff58cc';
    a.font = '900 22px system-ui, sans-serif'; e.font = a.font;
    a.fillText('SPRING COLLECTION', w * 0.5, 700); e.fillText('SPRING COLLECTION', w * 0.5, 700);

    // Warm mullioned illuminated lower entrance lobby
    a.fillStyle = '#ffd98c'; a.fillRect(w * 0.5 - 180, 810, 360, 200);
    e.fillStyle = '#b88642'; e.fillRect(w * 0.5 - 180, 810, 360, 200);
    a.fillStyle = '#1e2432'; e.fillStyle = '#000000';
    for (let x = w * 0.5 - 180; x <= w * 0.5 + 180; x += 60) {
      a.fillRect(x, 810, 8, 200); e.fillRect(x, 810, 8, 200);
    }
    a.fillRect(w * 0.5 - 180, 895, 360, 10); e.fillRect(w * 0.5 - 180, 895, 360, 10);
  });

  // 7B. Illuminated Glass-Mullion Tokyo Ground-Floor Retail Arcade (replaces flat beige blocks on Tsutaya/QFRONT/109/Seibu!)
  const warmRetailPair = makePair(512, 256, (a, e, w, h) => {
    const g = a.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffe2a2');
    g.addColorStop(0.55, '#f2b85c');
    g.addColorStop(1, '#c48036');
    a.fillStyle = g; a.fillRect(0, 0, w, h);
    const eg = e.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, '#c89c52');
    eg.addColorStop(0.6, '#9c6e32');
    eg.addColorStop(1, '#68441e');
    e.fillStyle = eg; e.fillRect(0, 0, w, h);
    // Warm interior display silhouettes / shelving glow bands
    a.fillStyle = 'rgba(72, 42, 22, 0.32)';
    for (let x = 24; x < w; x += 128) {
      a.fillRect(x, h * 0.58, 76, h * 0.36);
    }
    // Dark architectural steel columns, transoms & sleek upper awning fascia
    a.fillStyle = '#181e2a'; e.fillStyle = '#000000';
    a.fillRect(0, 0, w, 24); e.fillRect(0, 0, w, 24);
    a.fillRect(0, h * 0.48, w, 12); e.fillRect(0, h * 0.48, w, 12);
    a.fillRect(0, h - 14, w, 14); e.fillRect(0, h - 14, w, 14);
    for (let x = 0; x < w; x += 64) {
      a.fillRect(x, 0, 10, h); e.fillRect(x, 0, 10, h);
    }
  }, 2, 1);

  // 8. Full Multi-Directional Shibuya Scramble Crosswalk + Bold White Road Lane Arrows (Photo-3 foreground!)
  const scrambleCrosswalk = makeTex(1024, 1024, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(244, 248, 255, 0.90)';
    const drawZebra = (x1, y1, x2, y2, stripeLen, count) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(ang);
      const pitch = len / count;
      for (let i = 0; i < count; i++) {
        ctx.fillRect(i * pitch + pitch * 0.2, -stripeLen * 0.5, pitch * 0.56, stripeLen);
      }
      ctx.restore();
    };
    drawZebra(110, 130, 914, 130, 125, 14);
    drawZebra(110, 894, 914, 894, 125, 14);
    drawZebra(120, 170, 120, 854, 110, 11);
    drawZebra(904, 170, 904, 854, 110, 11);
    drawZebra(150, 160, 874, 864, 132, 15);
    drawZebra(874, 160, 150, 864, 132, 15);
  });

  // Painted white Tokyo boulevard lane arrows decal (like photo-3 bottom-left!)
  const laneArrows = makeTex(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(242, 246, 255, 0.85)';
    ctx.fillStyle = 'rgba(242, 246, 255, 0.85)';
    ctx.lineWidth = 14;
    // Left lane straight/left outline arrow + right lane straight arrow
    for (const ax of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(ax, 420);
      ctx.lineTo(ax, 150);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax, 84);
      ctx.lineTo(ax - 36, 166);
      ctx.lineTo(ax + 36, 166);
      ctx.closePath();
      ctx.fill();
    }
    // White stop line bar ahead
    ctx.fillRect(24, 30, w - 48, 22);
  });

  cache = {
    commercialWall: commercialPair.map,
    commercialEmissive: commercialPair.emissiveMap,
    mediaWall: tsutayaPair.map,
    mediaEmissive: tsutayaPair.emissiveMap,
    magnetWall: magnetPair.map,
    magnetEmissive: magnetPair.emissiveMap,
    modernRetailWall: modernRetailPair.map,
    modernRetailEmissive: modernRetailPair.emissiveMap,
    glassTower: glassTowerPair.map,
    glassTowerEmissive: glassTowerPair.emissiveMap,
    seibuRibs,
    shibuya109Face: shibuya109Pair.map,
    shibuya109Emissive: shibuya109Pair.emissiveMap,
    warmRetailBase: warmRetailPair.map,
    warmRetailEmissive: warmRetailPair.emissiveMap,
    scrambleCrosswalk,
    laneArrows,
  };
  _shibuyaVisualCache.set(THREE, cache);
  return cache;
}

const _hkVisualCache = new WeakMap();

function makeHkNeonSignTex(THREE, lines, bgHex, borderHex, textHex, accentHex = null, w = 512, h = 192) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = Math.max(8, Math.round(h * 0.055));
  ctx.strokeRect(8, 8, w - 16, h - 16);
  if (accentHex) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  if (arr.length === 1) {
    ctx.fillStyle = textHex;
    ctx.font = `900 ${Math.round(h * 0.50)}px "Noto Sans HK", "PingFang HK", "Microsoft JhengHei", sans-serif`;
    ctx.fillText(arr[0], w * 0.5, h * 0.52, w - 42);
  } else {
    ctx.fillStyle = accentHex || borderHex;
    ctx.font = `800 ${Math.round(h * 0.24)}px "Noto Sans HK", "PingFang HK", system-ui, sans-serif`;
    ctx.fillText(arr[0], w * 0.5, h * 0.30, w - 40);
    ctx.fillStyle = textHex;
    ctx.font = `900 ${Math.round(h * 0.34)}px "Noto Sans HK", "PingFang HK", "Arial Black", sans-serif`;
    ctx.fillText(arr[1], w * 0.5, h * 0.68, w - 40);
  }
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return markShared(tex);
}

function makeHkHighwaySignTex(THREE, titleZh, titleEn, routeNum = '1', isGreen = true, extraSub = '') {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  // Authentic HK Transport Department Expressway Green (#006b42) or Trunk Road Blue (#0a4a94)
  ctx.fillStyle = isGreen ? '#006a42' : '#0b4a92';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, 1000, 232);

  // Authentic HK Route Shield badge (yellow shield with black number) on left
  if (routeNum) {
    ctx.fillStyle = '#f5c418';
    ctx.beginPath();
    ctx.moveTo(46, 56);
    ctx.lineTo(156, 56);
    ctx.lineTo(156, 154);
    ctx.quadraticCurveTo(156, 196, 101, 212);
    ctx.quadraticCurveTo(46, 196, 46, 154);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#11161f';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#11161f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Arial Black", system-ui, sans-serif';
    ctx.fillText(String(routeNum), 101, 134);
  }

  // Traditional Chinese + crisp English HK highway lettering
  const textX = routeNum ? 560 : 512;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Noto Sans HK", "PingFang HK", "Microsoft JhengHei", sans-serif';
  ctx.fillText(titleZh, textX, extraSub ? 82 : 92, 760);
  ctx.font = '800 42px "Barlow Semi Condensed", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(titleEn, textX, extraSub ? 154 : 168, 760);
  if (extraSub) {
    ctx.fillStyle = '#ffe15a';
    ctx.font = '800 30px "Noto Sans HK", "Arial", sans-serif';
    ctx.fillText(extraSub, textX, 208, 760);
  }

  // Upward lane arrows on far right
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px Arial, sans-serif';
  ctx.fillText('↑', 956, 132);

  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return markShared(tex);
}

function getHongKongVisualTextures(THREE) {
  let cache = _hkVisualCache.get(THREE);
  if (cache) return cache;

  const makePair = (w, h, drawBoth) => {
    const cvA = document.createElement('canvas'); cvA.width = w; cvA.height = h;
    const cvE = document.createElement('canvas'); cvE.width = w; cvE.height = h;
    const ctxA = cvA.getContext('2d');
    const ctxE = cvE.getContext('2d');
    ctxE.fillStyle = '#000000';
    ctxE.fillRect(0, 0, w, h);
    drawBoth(ctxA, ctxE, w, h);
    const map = new THREE.CanvasTexture(cvA);
    const emissiveMap = new THREE.CanvasTexture(cvE);
    if (THREE.SRGBColorSpace) {
      map.colorSpace = THREE.SRGBColorSpace;
      emissiveMap.colorSpace = THREE.SRGBColorSpace;
    }
    map.needsUpdate = true;
    emissiveMap.needsUpdate = true;
    markShared(map);
    markShared(emissiveMap);
    return { map, emissiveMap };
  };

  // 1. Authentic Diverse Kowloon / Mong Kok Tong Lau & Commercial Facades (6 distinct architectural styles!)
  // UV layout maps cleanly to bodyGeo y = 0..h (no buried ground floor!):
  //   0.00..0.70 (top)    : Upper residential/office floors (balconies, ceramic tiles, AC boxes, varied lit windows)
  //   0.70..0.838         : 1/F upstairs commercial podium windows + neat window-bay signs
  //   0.838..0.858        : Concrete street canopy fascia line (matches 3D canopy at y = h * 0.162!)
  //   0.858..1.00 (bottom): Ground-floor shopfront fascia + recessed illuminated retail arcade & pillars
  const buildTongLauPair = (cfg) => makePair(512, 1024, (cA, cE, w, h) => {
    const { wallBase, trimCol, style, shopBanner, upstairsSign, seedInit } = cfg;
    const canopyY = Math.round(h * 0.838); // matches 3D canopy at y = h * 0.162 from bottom
    const podiumTopY = Math.round(h * 0.70);

    // Subtle urban night-sky/street-glow bounce so walls read as real architecture at night, not black voids
    cA.fillStyle = wallBase;
    cA.fillRect(0, 0, w, h);
    cE.fillStyle = '#0c0f16';
    cE.fillRect(0, 0, w, canopyY);

    let seed = seedInit || 1337;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    // Architectural concrete weathering, ceramic mosaic tiles, or commercial curtain wall
    if (style === 'glass') {
      // Modern Nathan Road commercial glass tower with vertical aluminum mullions & spandrel bands
      const gWall = cA.createLinearGradient(0, 0, w, podiumTopY);
      gWall.addColorStop(0, '#3e526a');
      gWall.addColorStop(0.5, '#4c6480');
      gWall.addColorStop(1, '#32445a');
      cA.fillStyle = gWall;
      cA.fillRect(0, 0, w, podiumTopY);
      cA.fillStyle = 'rgba(180,220,255,0.12)';
      for (let x = 8; x < w; x += 64) cA.fillRect(x, 0, 26, podiumTopY);
      cA.fillStyle = trimCol;
      for (let y = 0; y < podiumTopY; y += 52) cA.fillRect(0, y, w, 9);
      for (let x = 0; x < w; x += 64) cA.fillRect(x, 0, 5, podiumTopY);
    } else if (style === 'balcony') {
      // Classic 1960s Mong Kok Tong Lau: recessed concrete veranda slabs, vertical piers & rain-stain streaks
      for (let y = 0; y < podiumTopY; y += 64) {
        cA.fillStyle = 'rgba(0,0,0,0.22)';
        cA.fillRect(0, y + 6, w, 12);
        cA.fillStyle = trimCol;
        cA.fillRect(0, y, w, 7);
        // Subtle weathered concrete rain streaks under ledges
        cA.fillStyle = 'rgba(20,18,16,0.14)';
        for (let sx = 12; sx < w; sx += 38) {
          cA.fillRect(sx, y + 18, 6 + (sx % 5), 22);
        }
      }
      // Structural corner & bay piers
      cA.fillStyle = trimCol;
      cA.fillRect(0, 0, 14, podiumTopY);
      cA.fillRect(w - 14, 0, 14, podiumTopY);
      cA.fillRect(w * 0.5 - 6, 0, 12, podiumTopY);
    } else {
      // 1970s-80s HK ceramic mosaic tile facade with fine horizontal floor bands & vertical pilasters
      cA.fillStyle = 'rgba(255,255,255,0.05)';
      for (let y = 0; y < podiumTopY; y += 16) cA.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += 16) cA.fillRect(x, 0, 1, podiumTopY);
      for (let y = 0; y < podiumTopY; y += 54) {
        cA.fillStyle = 'rgba(0,0,0,0.20)';
        cA.fillRect(0, y + 5, w, 8);
        cA.fillStyle = trimCol;
        cA.fillRect(0, y, w, 5);
      }
      cA.fillStyle = trimCol;
      for (let x = 0; x < w; x += 128) cA.fillRect(x, 0, 8, podiumTopY);
    }

    // Upper-floor lived-in HK apartment/office windows (0 .. podiumTopY)
    const winPalette = ['#ffe4a8', '#ffd280', '#d8eeff', '#fff3d4', '#b8e0ff', '#ffdfba'];
    const rowStep = style === 'balcony' ? 64 : style === 'glass' ? 52 : 54;
    const numRows = Math.floor((podiumTopY - 22) / rowStep);
    const cols = style === 'balcony' ? 6 : 7;
    const colSpan = (w - 36) / cols;
    for (let row = 0; row < numRows; row++) {
      const wy = 20 + row * rowStep;
      const wh = rowStep - 22;
      for (let col = 0; col < cols; col++) {
        const wx = 18 + col * colSpan + 4;
        const ww = colSpan - 12;
        // Recessed window frame
        cA.fillStyle = '#141a24';
        cA.fillRect(wx, wy, ww, wh);
        cE.fillStyle = '#05070b';
        cE.fillRect(wx, wy, ww, wh);

        const isLit = rand() > 0.48;
        if (isLit) {
          const colHex = winPalette[Math.floor(rand() * winPalette.length)];
          // Realistic interior gradient (brighter ceiling, dimmer sill) instead of flat neon block
          const wg = cA.createLinearGradient(0, wy + 2, 0, wy + wh - 2);
          wg.addColorStop(0, colHex);
          wg.addColorStop(0.65, colHex);
          wg.addColorStop(1, '#7a6850');
          cA.fillStyle = wg;
          cE.fillStyle = wg;
          cA.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
          cE.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
          // Occasional venetian blinds / upper curtain shadow
          if (rand() > 0.55) {
            cA.fillStyle = 'rgba(22,26,34,0.42)';
            cE.fillStyle = 'rgba(0,0,0,0.42)';
            cA.fillRect(wx + 3, wy + 3, ww - 6, wh * 0.34);
            cE.fillRect(wx + 3, wy + 3, ww - 6, wh * 0.34);
          }
          // Window mullions (2-pane or 3-pane HK aluminum window)
          cA.fillStyle = '#18202c';
          cE.fillStyle = '#000000';
          cA.fillRect(wx + ww * 0.5 - 1.5, wy + 3, 3, wh - 6);
          cE.fillRect(wx + ww * 0.5 - 1.5, wy + 3, 3, wh - 6);
          cA.fillRect(wx + 3, wy + wh * 0.42, ww - 6, 2);
          cE.fillRect(wx + 3, wy + wh * 0.42, ww - 6, 2);
        } else {
          // Dark unlit glass with faint night sky reflection
          cA.fillStyle = '#1f2a3a';
          cA.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
          cA.fillStyle = 'rgba(130,170,210,0.12)';
          cA.fillRect(wx + 4, wy + 4, (ww - 8) * 0.45, wh - 8);
        }

        // Classic Mong Kok window-type AC unit & iron cage bars on sill
        if (style !== 'glass' && rand() > 0.32) {
          const acW = Math.min(18, ww * 0.34);
          cA.fillStyle = '#929aa4';
          cA.fillRect(wx + ww - acW - 2, wy + wh - 13, acW, 12);
          cA.fillStyle = '#242b34';
          cA.fillRect(wx + ww - acW + 1, wy + wh - 10, acW * 0.55, 7);
        }
        if (style === 'balcony') {
          // Subtle iron balcony railing across lower third of opening
          cA.fillStyle = 'rgba(30,34,40,0.55)';
          cE.fillStyle = 'rgba(0,0,0,0.55)';
          cA.fillRect(wx, wy + wh - 9, ww, 2);
          cE.fillRect(wx, wy + wh - 9, ww, 2);
        }
      }
    }

    // 1/F Upstairs Commercial Podium (podiumTopY .. canopyY) — large shop windows + modest upstairs sign!
    cA.fillStyle = trimCol;
    cA.fillRect(0, podiumTopY, w, canopyY - podiumTopY);
    cA.fillStyle = '#181e28';
    cA.fillRect(14, podiumTopY + 12, w - 28, canopyY - podiumTopY - 22);
    const pWinY = podiumTopY + 16;
    const pWinH = canopyY - podiumTopY - 30;
    const pBays = 4;
    const pBayW = (w - 36) / pBays;
    for (let b = 0; b < pBays; b++) {
      const bx = 18 + b * pBayW + 4;
      const bw = pBayW - 8;
      const pg = cA.createLinearGradient(0, pWinY, 0, pWinY + pWinH);
      pg.addColorStop(0, b % 2 === 0 ? '#fff0c8' : '#d6efff');
      pg.addColorStop(0.7, b % 2 === 0 ? '#e6b86a' : '#8cb8d8');
      pg.addColorStop(1, '#4a3d30');
      cA.fillStyle = pg;
      cE.fillStyle = pg;
      cA.fillRect(bx, pWinY, bw, pWinH);
      cE.fillRect(bx, pWinY, bw, pWinH);
      // Interior silhouette / blinds on 1/F
      cA.fillStyle = 'rgba(18,22,30,0.30)';
      cE.fillStyle = 'rgba(0,0,0,0.30)';
      cA.fillRect(bx, pWinY + pWinH * 0.62, bw, pWinH * 0.38);
      cE.fillRect(bx, pWinY + pWinH * 0.62, bw, pWinH * 0.38);
    }
    // Modest 1/F upstairs-shop window sign (only spans 2 bays, NOT full building width!)
    if (upstairsSign) {
      const sx = 24;
      const sw = w * 0.54;
      const sy = pWinY + 10;
      const sh = 42;
      cA.fillStyle = upstairsSign.bg;
      cE.fillStyle = upstairsSign.bg;
      cA.fillRect(sx, sy, sw, sh);
      cE.fillRect(sx, sy, sw, sh);
      cA.strokeStyle = upstairsSign.border;
      cE.strokeStyle = upstairsSign.border;
      cA.lineWidth = 3;
      cE.lineWidth = 3;
      cA.strokeRect(sx + 2, sy + 2, sw - 4, sh - 4);
      cE.strokeRect(sx + 2, sy + 2, sw - 4, sh - 4);
      cA.fillStyle = upstairsSign.fg;
      cE.fillStyle = upstairsSign.fg;
      cA.textAlign = 'center';
      cE.textAlign = 'center';
      cA.textBaseline = 'middle';
      cE.textBaseline = 'middle';
      cA.font = '900 22px "Noto Sans HK", "PingFang HK", sans-serif';
      cE.font = '900 22px "Noto Sans HK", "PingFang HK", sans-serif';
      cA.fillText(upstairsSign.text, sx + sw * 0.5, sy + sh * 0.5 + 1, sw - 16);
      cE.fillText(upstairsSign.text, sx + sw * 0.5, sy + sh * 0.5 + 1, sw - 16);
    }

    // Concrete Canopy Slab Band (aligned with 3D protruding awning at y = h * 0.162!)
    cA.fillStyle = '#363c46';
    cA.fillRect(0, canopyY, w, 18);
    cE.fillStyle = '#000000';
    cE.fillRect(0, canopyY, w, 18);

    // Ground-Floor Shopfront & Sidewalk Arcade (canopyY + 18 .. h) — ALWAYS ABOVE GROUND!
    const gfTop = canopyY + 18;
    const fasciaH = 38;
    cA.fillStyle = '#181d26';
    cA.fillRect(0, gfTop, w, h - gfTop);

    // Neat street-level shopfront fascia sign directly under the concrete canopy
    cA.fillStyle = shopBanner.bg;
    cE.fillStyle = shopBanner.bg;
    cA.fillRect(16, gfTop + 3, w - 32, fasciaH - 6);
    cE.fillRect(16, gfTop + 3, w - 32, fasciaH - 6);
    cA.fillStyle = shopBanner.fg;
    cE.fillStyle = shopBanner.fg;
    cA.textAlign = 'center';
    cE.textAlign = 'center';
    cA.textBaseline = 'middle';
    cE.textBaseline = 'middle';
    cA.font = '900 24px "Noto Sans HK", "PingFang HK", sans-serif';
    cE.font = '900 24px "Noto Sans HK", "PingFang HK", sans-serif';
    cA.fillText(shopBanner.text, w * 0.5, gfTop + fasciaH * 0.5, w - 48);
    cE.fillText(shopBanner.text, w * 0.5, gfTop + fasciaH * 0.5, w - 48);

    // Bright recessed retail glass shop windows framed by thick concrete arcade pillars
    const glassY = gfTop + fasciaH + 4;
    const glassH = h - glassY - 12;
    const sg = cA.createLinearGradient(0, glassY, 0, glassY + glassH);
    sg.addColorStop(0, '#fff7dc');
    sg.addColorStop(0.45, '#ffd88a');
    sg.addColorStop(1, '#a86e2e');
    cA.fillStyle = sg;
    cE.fillStyle = sg;
    cA.fillRect(22, glassY, w - 44, glassH);
    cE.fillRect(22, glassY, w - 44, glassH);

    // Shop interior shelving / counter silhouette + glass door frames
    cA.fillStyle = 'rgba(28,22,18,0.28)';
    cE.fillStyle = 'rgba(0,0,0,0.28)';
    cA.fillRect(22, glassY + glassH * 0.58, w - 44, glassH * 0.42);
    cE.fillRect(22, glassY + glassH * 0.58, w - 44, glassH * 0.42);

    // Structural concrete arcade columns (left, center, right) + vertical window mullions
    cA.fillStyle = '#3d434e';
    cE.fillStyle = '#06080c';
    for (const px of [0, w * 0.5 - 12, w - 22]) {
      const pw = px === 0 || px === w - 22 ? 22 : 24;
      cA.fillRect(px, gfTop, pw, h - gfTop);
      cE.fillRect(px, gfTop, pw, h - gfTop);
    }
    cA.fillStyle = '#181e28';
    cE.fillStyle = '#000000';
    for (let mx = 86; mx < w - 40; mx += 72) {
      cA.fillRect(mx, glassY, 5, glassH);
      cE.fillRect(mx, glassY, 5, glassH);
    }
    // Sidewalk stone plinth kickplate at bottom
    cA.fillStyle = '#2d323c';
    cE.fillStyle = '#000000';
    cA.fillRect(0, h - 12, w, 12);
    cE.fillRect(0, h - 12, w, 12);
  });

  const tongLauA = buildTongLauPair({
    wallBase: '#8c8074', trimCol: '#5f554c', style: 'balcony', seedInit: 101,
    upstairsSign: { bg: '#21252e', border: '#ffd83b', fg: '#ffd83b', text: '大家樂 CAFÉ DE CORAL 1/F' },
    shopBanner: { bg: '#ffd21f', fg: '#0c3a94', text: '豐澤 FORTRESS · 電器專門店' },
  });
  const tongLauB = buildTongLauPair({
    wallBase: '#6d7a8c', trimCol: '#485260', style: 'tile', seedInit: 202,
    upstairsSign: { bg: '#0c5c3e', border: '#6affb4', fg: '#ffffff', text: '麗晶賓館 REGENT 1/F' },
    shopBanner: { bg: '#16388c', fg: '#ffd94a', text: '龍城中西大藥房 · 莎莎 Sasa' },
  });
  const tongLauC = buildTongLauPair({
    wallBase: '#968478', trimCol: '#64564d', style: 'balcony', seedInit: 303,
    upstairsSign: { bg: '#24150c', border: '#ff962e', fg: '#ffe484', text: '板長壽司 · 1/F' },
    shopBanner: { bg: '#f4ece0', fg: '#146b3e', text: '譚仔雲南米線 · 明苑茶餐廳' },
  });
  const tongLauD = buildTongLauPair({
    wallBase: '#455870', trimCol: '#2c3a4c', style: 'glass', seedInit: 404,
    upstairsSign: { bg: '#161822', border: '#ff64c8', fg: '#ff9ce0', text: 'SALON GOGO · 潮流特區' },
    shopBanner: { bg: '#101826', fg: '#ffffff', text: '百老滙 BROADWAY · 周生生' },
  });
  const tongLauE = buildTongLauPair({
    wallBase: '#8d8672', trimCol: '#5e594b', style: 'balcony', seedInit: 505,
    upstairsSign: { bg: '#1b4728', border: '#a8ff8a', fg: '#ffffff', text: '學生書屋 · 買賣課本 1/F' },
    shopBanner: { bg: '#e8b62c', fg: '#6b0c0c', text: '海天堂龜苓膏 · 宏發燒臘' },
  });
  const tongLauF = buildTongLauPair({
    wallBase: '#726a7d', trimCol: '#4d4756', style: 'tile', seedInit: 606,
    upstairsSign: { bg: '#0b2248', border: '#54f0ff', fg: '#ffe97a', text: '足滿堂 FOOT PALACE 1/F' },
    shopBanner: { bg: '#0b5c34', fg: '#ffffff', text: '永亨銀行 · 金行鐘錶' },
  });

  // 2. Authentic Slender Hong Kong 40-Story Residential High-Rise (North Point / Quarry Bay / Taikoo Shing)
  const hkHighRisePair = makePair(512, 1024, (cA, cE, w, h) => {
    cA.fillStyle = '#cfd4dc';
    cA.fillRect(0, 0, w, h);
    cA.fillStyle = '#e5e8ee';
    for (let x = 0; x < w; x += 64) cA.fillRect(x, 0, 12, h);
    cA.fillStyle = '#9aa3b2';
    for (let y = 0; y < h; y += 34) cA.fillRect(0, y, w, 4);

    let seed = 8521;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const cols = ['#ffe7b3', '#ffd485', '#e4f2ff', '#fff6dc', '#bfe4ff'];
    for (let row = 0; row < 29; row++) {
      const y = 8 + row * 34;
      for (let col = 0; col < 8; col++) {
        const x = 14 + col * 64;
        cA.fillStyle = '#1b2434';
        cA.fillRect(x, y, 42, 22);
        if (rand() > 0.46) {
          const hex = cols[Math.floor(rand() * cols.length)];
          cA.fillStyle = hex;
          cE.fillStyle = hex;
          cA.fillRect(x + 2, y + 2, 38, 18);
          cE.fillRect(x + 2, y + 2, 38, 18);
        }
      }
    }
  });

  // 3. Quarry Bay Monster Building (海山樓 / Yick Cheong Building — dense pastel stacked micro-flats)
  const monsterPair = makePair(512, 512, (cA, cE, w, h) => {
    const bandColors = ['#c9886b', '#6d9b94', '#d4b47c', '#98889e', '#c69878'];
    let seed = 4422;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let row = 0; row < 16; row++) {
      const y = row * 32;
      cA.fillStyle = bandColors[row % bandColors.length];
      cA.fillRect(0, y, w, 32);
      cA.fillStyle = 'rgba(20,22,28,0.45)';
      cA.fillRect(0, y + 28, w, 4);
      for (let col = 0; col < 16; col++) {
        const x = col * 32;
        cA.fillStyle = '#1a202b';
        cA.fillRect(x + 4, y + 5, 24, 20);
        if (rand() > 0.40) {
          const lit = rand() > 0.35 ? '#ffe39c' : '#cbeaff';
          cA.fillStyle = lit;
          cE.fillStyle = lit;
          cA.fillRect(x + 6, y + 7, 20, 16);
          cE.fillRect(x + 6, y + 7, 20, 16);
        }
      }
    }
  });

  // 4. Causeway Bay SOGO Giant Corner LED Mega-Screen
  const sogoLedPair = makePair(512, 512, (cA, cE, w, h) => {
    const grad = cA.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0a1c4a');
    grad.addColorStop(0.42, '#1f52b8');
    grad.addColorStop(0.75, '#c81d4e');
    grad.addColorStop(1, '#ff9c38');
    cA.fillStyle = grad;
    cE.fillStyle = grad;
    cA.fillRect(0, 0, w, h);
    cE.fillRect(0, 0, w, h);

    cA.strokeStyle = 'rgba(255,255,255,0.42)';
    cE.strokeStyle = 'rgba(255,255,255,0.42)';
    cA.lineWidth = 10;
    cE.lineWidth = 10;
    cA.beginPath(); cA.arc(w * 0.72, h * 0.32, 110, 0, Math.PI * 2); cA.stroke();
    cE.beginPath(); cE.arc(w * 0.72, h * 0.32, 110, 0, Math.PI * 2); cE.stroke();

    cA.fillStyle = '#ffffff';
    cE.fillStyle = '#ffffff';
    cA.textAlign = 'center';
    cE.textAlign = 'center';
    cA.textBaseline = 'middle';
    cE.textBaseline = 'middle';
    cA.font = '900 108px "Arial Black", system-ui, sans-serif';
    cE.font = '900 108px "Arial Black", system-ui, sans-serif';
    cA.fillText('SOGO', w * 0.5, h * 0.38);
    cE.fillText('SOGO', w * 0.5, h * 0.38);
    cA.fillStyle = '#ffe56b';
    cE.fillStyle = '#ffe56b';
    cA.font = '900 58px "Noto Sans HK", "PingFang HK", sans-serif';
    cE.font = '900 58px "Noto Sans HK", "PingFang HK", sans-serif';
    cA.fillText('崇光百貨 · 銅鑼灣', w * 0.5, h * 0.62, w - 40);
    cE.fillText('崇光百貨 · 銅鑼灣', w * 0.5, h * 0.62, w - 40);
    cA.fillStyle = '#9cf2ff';
    cE.fillStyle = '#9cf2ff';
    cA.font = '800 32px "Barlow Semi Condensed", sans-serif';
    cE.font = '800 32px "Barlow Semi Condensed", sans-serif';
    cA.fillText('CAUSEWAY BAY · HONG KONG', w * 0.5, h * 0.80);
    cE.fillText('CAUSEWAY BAY · HONG KONG', w * 0.5, h * 0.80);
  });

  // 5. Iconic Hong Kong Pawnshop Bat-Coin Neon Sign ("中信 押" / "當" — glowing emerald/red/gold, photo-3!)
  const pawnSign = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 320;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#120810';
    ctx.fillRect(0, 0, 256, 320);
    // Glowing emerald neon bat wings crown
    ctx.strokeStyle = '#38ffa6';
    ctx.lineWidth = 10;
    ctx.fillStyle = '#162848';
    ctx.beginPath();
    ctx.moveTo(128, 22);
    ctx.lineTo(222, 68);
    ctx.lineTo(192, 128);
    ctx.lineTo(64, 128);
    ctx.lineTo(34, 68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px "Noto Sans HK", "PingFang HK", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('中信', 128, 86);
    // Glowing neon coin circle with crimson "押"
    ctx.fillStyle = '#ffe878';
    ctx.beginPath();
    ctx.arc(128, 214, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38ffa6';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillStyle = '#e61c24';
    ctx.font = '900 104px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('押', 128, 218);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  })();

  // 6. Tsim Sha Tsui Clock Tower Illuminated Clock Face
  const clockFace = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1e26';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.strokeStyle = '#1a1e26';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 === 0 ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(76, 158); ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 42); ctx.stroke();
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  })();

  // 7. Crisp Vertical & Horizontal Cantilevered Hong Kong Signboards (directly inspired by real Mong Kok photos 2-6!)
  const makeVertSign = (chars, bgHex, borderHex, fgHex, subText = null) => {
    const cv = document.createElement('canvas');
    cv.width = 160;
    cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 160, 512);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 144, 496);
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 124, 476);
    ctx.fillStyle = fgHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const usableH = subText ? 385 : 440;
    const step = usableH / chars.length;
    ctx.font = `900 ${Math.min(82, Math.round(step * 0.80))}px "Noto Sans HK", "PingFang HK", "Microsoft JhengHei", sans-serif`;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], 80, 38 + step * (i + 0.5), 116);
    }
    if (subText) {
      ctx.fillStyle = borderHex;
      ctx.font = '900 24px "Arial Black", sans-serif';
      ctx.fillText(subText, 80, 456, 128);
    }
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };
  const vertSignA = makeVertSign(['發', '記', '甜', '品'], '#f5efe6', '#ff3418', '#ff2a12', 'LUCKY');
  const vertSignB = makeVertSign(['澤', '記', '茶', '餐', '廳'], '#3f8eb8', '#d9e6ee', '#e6241c');
  const vertSignC = makeVertSign(['永', '亨', '銀', '行'], '#0b6634', '#78ffb8', '#ffffff');
  const vertSignD = makeVertSign(['零', '食', '山', '莊'], '#3c3056', '#ffd25a', '#ffffff', '1027');
  const vertSignE = makeVertSign(['周', '生', '生', '金', '行'], '#8f0a14', '#ffd038', '#ffe452');
  const vertSignF = makeVertSign(['大', '藥', '房', '堂'], '#0a3a26', '#42ff9e', '#ffffff');
  const vertSignG = makeVertSign(['龍', '門', '酒', '家'], '#0c244c', '#46f2ff', '#ffffff');
  const vertSignH = makeVertSign(['鐘', '錶', '珠', '寶'], '#2b0e08', '#ffbe34', '#fff4cc');

  // Custom brand-faithful Mong Kok street signs (photo-2, photo-3, photo-4, photo-5, photo-6!)
  const makeCustomSign = (w, h, drawFn) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    drawFn(cv.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };

  // 美心 MX (photo-2: bright red with white starburst!)
  const mkSignMaxim = makeCustomSign(512, 224, (ctx, w, h) => {
    ctx.fillStyle = '#cf1020';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    // White sunburst rays on right half
    ctx.fillStyle = '#ffffff';
    const cx = w * 0.72;
    const cy = h * 0.52;
    for (let i = 0; i < 12; i++) {
      const a1 = (i / 12) * Math.PI * 2;
      const a2 = a1 + 0.14;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a1) * 140, cy + Math.sin(a1) * 120);
      ctx.lineTo(cx + Math.cos(a2) * 140, cy + Math.sin(a2) * 120);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('美心', 34, 78);
    ctx.font = '900 78px "Arial Black", sans-serif';
    ctx.fillText('MX', 36, 158);
  });

  // 大家樂 CAFÉ DE CORAL (photo-2: black & blazing yellow oval!)
  const mkSignCafeCoral = makeCustomSign(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#181a22';
    ctx.fillRect(0, 0, w, h * 0.68);
    ctx.fillStyle = '#ffdf24';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.strokeStyle = '#ffe238';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.34, 190, 62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffdf24';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 74px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('大家樂', w * 0.5, h * 0.31);
    ctx.font = '800 24px "Arial", sans-serif';
    ctx.fillText('CAFÉ DE CORAL', w * 0.5, h * 0.53);
    ctx.fillStyle = '#141418';
    ctx.font = '900 38px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('本商場一樓 >', w * 0.5, h * 0.84);
  });

  // 豐澤 FORTRESS (photo-2: blazing golden-yellow with royal-blue rook logo!)
  const mkSignFortress = makeCustomSign(384, 320, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff042');
    g.addColorStop(1, '#ffb818');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0e4ec2';
    ctx.fillRect(w * 0.28, 72, w * 0.44, 146);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(w * 0.36, 118, w * 0.28, 86);
    ctx.fillStyle = '#0e4ec2';
    ctx.fillRect(w * 0.43, 142, w * 0.14, 62);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 46px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('豐澤', w * 0.5, 40);
    ctx.fillStyle = '#0e4ec2';
    ctx.font = '900 44px "Arial Black", sans-serif';
    ctx.fillText('FORTRESS', w * 0.5, 268);
  });

  // 周生生珠寶金行 (photo-6: massive iconic Nathan Road crimson/gold neon + circular S emblem!)
  const mkSignChowSangSang = makeCustomSign(512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#6c0a10';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38a8ff';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w * 0.5, 60, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe552';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 46px "Arial Black", sans-serif';
    ctx.fillText('S', w * 0.5, 62);
    ctx.font = '900 132px "Noto Sans HK", "PingFang HK", serif';
    ctx.shadowColor = '#ff2814';
    ctx.shadowBlur = 18;
    ctx.fillText('周生生', w * 0.5, 210);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffcf38';
    ctx.font = '900 46px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('珠 寶 金 行', w * 0.5, 326);
  });

  // 北京酒樓 PEKING RESTAURANT (photo-6: deep blue/yellow border + glowing red calligraphy!)
  const mkSignPeking = makeCustomSign(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#122248';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffe838';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ff3624';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('北 京 酒 樓', w * 0.5, 76);
    ctx.fillStyle = '#3ef2ff';
    ctx.font = '900 24px "Arial Black", sans-serif';
    ctx.fillText('PEKING RESTAURANT · AUTHENTIC FOOD', w * 0.5, 148, w - 40);
  });

  // 海龍賓館 HOI LOON HOTEL (photo-5: blazing crimson + white & cyan neon!)
  const mkSignHoiLoon = makeCustomSign(512, 200, (ctx, w, h) => {
    ctx.fillStyle = '#d91220';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 88px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('海龍賓館', w * 0.5, 74);
    ctx.fillStyle = '#56fff2';
    ctx.font = '900 38px "Arial Black", sans-serif';
    ctx.fillText('HOI LOON HOTEL', w * 0.5, 150, w - 36);
  });

  // 麗晶賓館 REGENT HOTEL (photo-5: emerald turquoise neon!)
  const mkSignRegent = makeCustomSign(448, 192, (ctx, w, h) => {
    ctx.fillStyle = '#098a62';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#74ffd4';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 76px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('麗晶賓館', w * 0.5, 70);
    ctx.fillStyle = '#d4fff0';
    ctx.font = '900 34px "Arial Black", sans-serif';
    ctx.fillText('REGENT HOTEL', w * 0.5, 142);
  });

  // 龍城中西大藥房 (photo-5: royal blue + warm glowing yellow/orange!)
  const mkSignLungShing = makeCustomSign(448, 200, (ctx, w, h) => {
    ctx.fillStyle = '#1b3e96';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ff9c38';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 68px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('龍城中西大藥房', w * 0.5, 76, w - 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px "Noto Sans HK", sans-serif';
    ctx.fillText('政府註冊 · 免稅正貨', w * 0.5, 148);
  });

  // 明苑茶餐廳 (photo-3: bright cyan neon border + glowing red calligraphy!)
  const mkSignMingYuen = makeCustomSign(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#0c1f3b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#40f6ff';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ff3828';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('明苑茶餐廳', w * 0.5, 78, w - 36);
    ctx.fillStyle = '#ffe97a';
    ctx.font = '800 30px "Noto Sans HK", sans-serif';
    ctx.fillText('粉麵 · 牛什專家 · 24H', w * 0.5, 148);
  });

  // 鐳射 CITICALL (photo-2: deep royal navy + crisp silver-white!)
  const mkSignCiticall = makeCustomSign(448, 224, (ctx, w, h) => {
    ctx.fillStyle = '#122454';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8cb6ff';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 82px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('鐳射', w * 0.5, 80);
    ctx.fillStyle = '#8cd6ff';
    ctx.font = '900 46px "Arial Black", sans-serif';
    ctx.fillText('CITICALL', w * 0.5, 162);
  });

  // 譚仔雲南米線 (photo-3) & 宏發燒臘 (photo-4)
  const mkSignTamJai = makeCustomSign(512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#f4efe2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#197848';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#126b3e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 66px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('譚仔雲南米線', w * 0.5, 82, w - 34);
  });
  const mkSignWangFat = makeCustomSign(512, 176, (ctx, w, h) => {
    ctx.fillStyle = '#7c1218';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2d9a2';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#fff5e4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Noto Sans HK", "PingFang HK", serif';
    ctx.fillText('宏 發 燒 臘', w * 0.5, 88, w - 34);
  });

  // 8. Mong Kok Hero Landmark Custom Textures (惠豐中心 LED, HSBC 滙豐 Logo, 信和中心 Sino Centre)
  const waiFungLedPair = makePair(512, 512, (cA, cE, w, h) => {
    const grad = cA.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#c80e34');
    grad.addColorStop(0.45, '#ff4e28');
    grad.addColorStop(0.75, '#f5a61a');
    grad.addColorStop(1, '#1a2878');
    cA.fillStyle = grad;
    cE.fillStyle = grad;
    cA.fillRect(0, 0, w, h);
    cE.fillRect(0, 0, w, h);
    cA.strokeStyle = '#ffffff';
    cE.strokeStyle = '#ffffff';
    cA.lineWidth = 12;
    cE.lineWidth = 12;
    cA.strokeRect(10, 10, w - 20, h - 20);
    cE.strokeRect(10, 10, w - 20, h - 20);
    cA.fillStyle = '#ffffff';
    cE.fillStyle = '#ffffff';
    cA.textAlign = 'center';
    cE.textAlign = 'center';
    cA.textBaseline = 'middle';
    cE.textBaseline = 'middle';
    cA.font = '900 94px "Noto Sans HK", "PingFang HK", sans-serif';
    cE.font = '900 94px "Noto Sans HK", "PingFang HK", sans-serif';
    cA.fillText('惠豐中心', w * 0.5, h * 0.34, w - 40);
    cE.fillText('惠豐中心', w * 0.5, h * 0.34, w - 40);
    cA.fillStyle = '#fff06a';
    cE.fillStyle = '#fff06a';
    cA.font = '900 44px "Arial Black", sans-serif';
    cE.font = '900 44px "Arial Black", sans-serif';
    cA.fillText('WAI FUNG PLAZA', w * 0.5, h * 0.56, w - 40);
    cE.fillText('WAI FUNG PLAZA', w * 0.5, h * 0.56, w - 40);
    cA.fillStyle = '#ffffff';
    cE.fillStyle = '#ffffff';
    cA.font = '800 32px "Noto Sans HK", sans-serif';
    cE.font = '800 32px "Noto Sans HK", sans-serif';
    cA.fillText('旺角彌敦道 664 號 · MONG KOK', w * 0.5, h * 0.78, w - 40);
    cE.fillText('旺角彌敦道 664 號 · MONG KOK', w * 0.5, h * 0.78, w - 40);
  });

  // HSBC Mong Kok (滙豐銀行旺角總行) Crisp Red-and-White Hexagonal Logo Sign
  const hsbcSignTex = makeCustomSign(640, 224, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#db0011';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    // Iconic Red & White HSBC Hexagon (4 crimson triangles forming bowtie/diamond)
    const cx = 132;
    const cy = h * 0.5;
    const r = 68;
    ctx.fillStyle = '#db0011';
    // Left triangle
    ctx.beginPath(); ctx.moveTo(cx - r * 1.15, cy); ctx.lineTo(cx - r * 0.55, cy - r * 0.6); ctx.lineTo(cx - r * 0.55, cy + r * 0.6); ctx.closePath(); ctx.fill();
    // Right triangle
    ctx.beginPath(); ctx.moveTo(cx + r * 1.15, cy); ctx.lineTo(cx + r * 0.55, cy - r * 0.6); ctx.lineTo(cx + r * 0.55, cy + r * 0.6); ctx.closePath(); ctx.fill();
    // Top triangle
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - r * 0.55, cy - r * 0.6); ctx.lineTo(cx + r * 0.55, cy - r * 0.6); ctx.closePath(); ctx.fill();
    // Bottom triangle
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - r * 0.55, cy + r * 0.6); ctx.lineTo(cx + r * 0.55, cy + r * 0.6); ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#11141a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Arial Black", "Helvetica", sans-serif';
    ctx.fillText('HSBC', 236, 86);
    ctx.fillStyle = '#db0011';
    ctx.font = '900 54px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('滙豐銀行 · 旺角', 238, 162);
  });

  // 信和中心 SINO CENTRE Iconic Yellow/Red Marquee & Pop-Culture Arcade Sign
  const sinoSignTex = makeCustomSign(640, 224, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#c81224');
    g.addColorStop(0.5, '#e6242c');
    g.addColorStop(1, '#a60e1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffdf38';
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffea54';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 88px "Noto Sans HK", "PingFang HK", sans-serif';
    ctx.fillText('信 和 中 心', w * 0.5, 80);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px "Arial Black", sans-serif';
    ctx.fillText('SINO CENTRE · 582 NATHAN RD', w * 0.5, 164, w - 42);
  });

  // 9. The Peninsula Hong Kong Edwardian Neoclassical Cream-Stone Facade (albedo + emissive arched windows!)
  const peninsulaPair = makePair(512, 512, (cA, cE, w, h) => {
    cA.fillStyle = '#ddd2bc';
    cA.fillRect(0, 0, w, h);
    cA.fillStyle = '#c9bda6';
    for (let y = 0; y < h; y += 64) cA.fillRect(0, y, w, 6);
    cA.fillStyle = '#efe7d6';
    for (let x = 0; x < w; x += 64) cA.fillRect(x, 0, 12, h);
    for (let row = 0; row < 7; row++) {
      const wy = 16 + row * 68;
      for (let col = 0; col < 8; col++) {
        const wx = 18 + col * 64;
        const lit = (row + col) % 3 !== 0;
        cA.fillStyle = lit ? '#ffdf9a' : '#2a2c34';
        if (lit) cE.fillStyle = '#ffd078';
        cA.beginPath();
        cA.arc(wx + 18, wy + 14, 15, Math.PI, 0);
        cA.lineTo(wx + 33, wy + 44);
        cA.lineTo(wx + 3, wy + 44);
        cA.closePath();
        cA.fill();
        if (lit) {
          cE.beginPath();
          cE.arc(wx + 18, wy + 14, 15, Math.PI, 0);
          cE.lineTo(wx + 33, wy + 44);
          cE.lineTo(wx + 3, wy + 44);
          cE.closePath();
          cE.fill();
        }
        cA.fillStyle = '#4a4339';
        cE.fillStyle = '#000000';
        cA.fillRect(wx + 17, wy + 4, 2, 40);
        cA.fillRect(wx + 3, wy + 22, 30, 2);
        cE.fillRect(wx + 3, wy + 22, 30, 2);
      }
    }
  });

  // 10. Hong Kong Coliseum Ribbed Concrete & Architectural Accent Facade
  const coliseumPair = makePair(512, 256, (cA, cE, w, h) => {
    cA.fillStyle = '#bdb3a6';
    cA.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) {
      cA.fillStyle = '#9e9487';
      cA.fillRect(x, 0, 6, h);
      cA.fillStyle = '#d4cbc0';
      cA.fillRect(x + 6, 0, 4, h);
    }
    cA.fillStyle = '#756e66';
    cA.fillRect(0, 28, w, 10);
    cA.fillRect(0, 124, w, 12);
    cA.fillRect(0, 214, w, 14);
    cA.fillStyle = '#58f0ff';
    cE.fillStyle = '#58f0ff';
    cA.fillRect(0, 14, w, 8);
    cE.fillRect(0, 14, w, 8);
    cA.fillStyle = '#ff6ad8';
    cE.fillStyle = '#ff6ad8';
    cA.fillRect(0, 114, w, 6);
    cE.fillRect(0, 114, w, 6);
  });

  cache = {
    tongLauAMap: tongLauA.map, tongLauAEmissive: tongLauA.emissiveMap,
    tongLauBMap: tongLauB.map, tongLauBEmissive: tongLauB.emissiveMap,
    tongLauCMap: tongLauC.map, tongLauCEmissive: tongLauC.emissiveMap,
    tongLauDMap: tongLauD.map, tongLauDEmissive: tongLauD.emissiveMap,
    tongLauEMap: tongLauE.map, tongLauEEmissive: tongLauE.emissiveMap,
    tongLauFMap: tongLauF.map, tongLauFEmissive: tongLauF.emissiveMap,
    hkHighRiseMap: hkHighRisePair.map, hkHighRiseEmissive: hkHighRisePair.emissiveMap,
    monsterMap: monsterPair.map, monsterEmissive: monsterPair.emissiveMap,
    sogoLedMap: sogoLedPair.map, sogoLedEmissive: sogoLedPair.emissiveMap,
    waiFungLedMap: waiFungLedPair.map, waiFungLedEmissive: waiFungLedPair.emissiveMap,
    hsbcSignTex,
    sinoSignTex,
    pawnSign,
    clockFace,
    vertSignA, vertSignB, vertSignC, vertSignD, vertSignE, vertSignF, vertSignG, vertSignH,
    mkSignMaxim, mkSignCafeCoral, mkSignFortress, mkSignChowSangSang, mkSignPeking,
    mkSignHoiLoon, mkSignRegent, mkSignLungShing, mkSignMingYuen, mkSignCiticall,
    mkSignTamJai, mkSignWangFat,
    peninsulaMap: peninsulaPair.map, peninsulaEmissive: peninsulaPair.emissiveMap,
    coliseumMap: coliseumPair.map, coliseumEmissive: coliseumPair.emissiveMap,
  };
  _hkVisualCache.set(THREE, cache);
  return cache;
}

export function getBiomePropTemplates(THREE, textures) {
  const cache = getCache(THREE);
  if (cache.props) return cache.props;
  const ht = getHelperTextures(THREE);

  // --- 1. Curved Multi-Segment Bark-Ringed Palm Tree (normal + neon) ---
  const buildPalmGeoSet = () => {
    const trunkParts = [];
    const frondParts = [];
    const cocoParts = [];
    const segs = 10;
    const lean = 1.68;
    let py = -1.0; // rooted underground so hillside palms never float
    let px = 0;
    // Rooted flared base collar
    const rootFlare = new THREE.CylinderGeometry(0.36, 0.56, 1.4, 8);
    rootFlare.translate(0, -0.3, 0);
    trunkParts.push(rootFlare);

    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const rBot = 0.36 - t * 0.19;
      const rTop = 0.31 - t * 0.18;
      const segH = 1.24;
      const cyl = new THREE.CylinderGeometry(rTop, rBot, segH, 8);
      const nx = Math.pow(t, 1.55) * lean;
      const tilt = -((nx - px) / segH) * 0.88;
      cyl.rotateZ(tilt);
      cyl.translate(nx, py + segH * 0.5, 0);
      trunkParts.push(cyl);
      // Subtle bark-ring collar on every other segment for organic palm texture
      if (i > 0 && i % 2 === 0) {
        const ring = new THREE.CylinderGeometry(rTop + 0.035, rBot + 0.025, 0.16, 8);
        ring.rotateZ(tilt);
        ring.translate(nx, py + segH * 0.85, 0);
        trunkParts.push(ring);
      }
      py += segH * 0.92;
      px = nx;
    }

    // 15 lush arched palm fronds arranged in 3 natural crown tiers (lower drooping, mid sweeping, upper shoots)
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0);
    fShape.quadraticCurveTo(1.55, 0.92, 4.55, -0.88);
    fShape.quadraticCurveTo(2.75, 0.02, 1.65, 0.18);
    fShape.quadraticCurveTo(0.85, -0.02, 0, -0.18);
    fShape.closePath();

    const tiers = [
      { count: 6, pitchZ: -0.22, scaleL: 1.05, scaleW: 1.55, yawOff: 0.0, yOff: -0.08 },
      { count: 5, pitchZ:  0.14, scaleL: 0.96, scaleW: 1.45, yawOff: 0.32, yOff: 0.08 },
      { count: 4, pitchZ:  0.48, scaleL: 0.72, scaleW: 1.15, yawOff: 0.65, yOff: 0.22 },
    ];
    for (const tier of tiers) {
      for (let f = 0; f < tier.count; f++) {
        const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.08, bevelEnabled: false });
        fGeo.scale(tier.scaleL, 0.95, tier.scaleW);
        fGeo.rotateZ(tier.pitchZ + (f % 2 === 0 ? 0.04 : -0.04));
        fGeo.rotateX(f % 2 === 0 ? 0.16 : -0.16);
        fGeo.rotateY((f * Math.PI * 2) / tier.count + tier.yawOff);
        fGeo.translate(px, py + tier.yOff, 0);
        frondParts.push(fGeo);
      }
    }

    for (let c = 0; c < 5; c++) {
      const a = (c * Math.PI * 2) / 5;
      const coco = new THREE.DodecahedronGeometry(0.21, 0);
      coco.scale(0.92, 1.15, 0.92);
      coco.translate(px + Math.cos(a) * 0.36, py - 0.22 - (c % 2) * 0.10, Math.sin(a) * 0.36);
      cocoParts.push(coco);
    }

    const trunkGeo = mergeGeometries(THREE, trunkParts);
    const frondGeo = mergeGeometries(THREE, frondParts);
    const cocoGeo = mergeGeometries(THREE, cocoParts);
    [...trunkParts, ...frondParts, ...cocoParts].forEach((g) => g.dispose());
    return { trunkGeo, frondGeo, cocoGeo };
  };
  const palmGeos = buildPalmGeoSet();

  const palmTrunkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x8b5832, roughness: 0.88 }));
  const palmFrondMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2ba84a, roughness: 0.64, side: THREE.DoubleSide }));
  const cocoMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.9 }));

  const neonTrunkMat = markShared(new THREE.MeshStandardMaterial({ color: 0xff3b7d, emissive: 0x8a0f3b, emissiveIntensity: 0.72, roughness: 0.55 }));
  const neonFrondMat = markShared(new THREE.MeshStandardMaterial({ color: 0x26f0e0, emissive: 0x0b756c, emissiveIntensity: 0.72, roughness: 0.45, side: THREE.DoubleSide }));

  // --- 2. Striped Beach Umbrella ---
  const umbPoleParts = [
    (() => { const p = new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6); p.translate(0, 1.5, 0); return p; })(),
    (() => { const b = new THREE.CylinderGeometry(0.45, 0.52, 0.12, 8); b.translate(0, 0.06, 0); return b; })(),
  ];
  const umbPoleGeo = mergeGeometries(THREE, umbPoleParts);
  umbPoleParts.forEach((g) => g.dispose());
  const umbCanopyGeo = markShared(new THREE.ConeGeometry(2.25, 0.90, 8, 1, true));
  umbCanopyGeo.translate(0, 2.75, 0);
  const umbPoleMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.84 }));
  const umbCanopyMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ht.umbrellaCanopy,
    roughness: 0.62,
    side: THREE.DoubleSide,
  }));

  // --- 3. California Coastal Lifeguard Tower ---
  const lgWoodParts = [];
  for (const [sx, sz] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) {
    const leg = new THREE.BoxGeometry(0.18, 3.4, 0.18);
    leg.rotateZ(sx > 0 ? 0.12 : -0.12);
    leg.rotateX(sz > 0 ? -0.12 : 0.12);
    leg.translate(sx * 0.92, 1.65, sz * 0.92);
    lgWoodParts.push(leg);
  }
  const deck = new THREE.BoxGeometry(3.2, 0.22, 3.6);
  deck.translate(0, 3.25, 0.2);
  lgWoodParts.push(deck);
  const railF = new THREE.BoxGeometry(3.1, 0.12, 0.12);
  railF.translate(0, 3.95, 1.9);
  lgWoodParts.push(railF);
  const ramp = new THREE.BoxGeometry(1.1, 0.14, 3.8);
  ramp.rotateX(-0.78);
  ramp.translate(0, 1.85, 2.8);
  lgWoodParts.push(ramp);

  const lgBoothParts = [
    (() => { const b = new THREE.BoxGeometry(2.3, 1.9, 2.1); b.translate(0, 4.3, -0.35); return b; })(),
    (() => { const rf = new THREE.BoxGeometry(3.2, 0.24, 3.1); rf.rotateX(0.14); rf.translate(0, 5.42, -0.2); return rf; })(),
  ];
  const lgRedParts = [
    (() => { const s = new THREE.BoxGeometry(3.24, 0.16, 0.18); s.translate(0, 5.26, 1.28); return s; })(),
    (() => { const buoy = new THREE.BoxGeometry(0.95, 0.22, 0.12); buoy.translate(0, 4.1, 0.74); return buoy; })(),
  ];
  const lgWoodGeo = mergeGeometries(THREE, lgWoodParts);
  const lgBoothGeo = mergeGeometries(THREE, lgBoothParts);
  const lgRedGeo = mergeGeometries(THREE, lgRedParts);
  [...lgWoodParts, ...lgBoothParts, ...lgRedParts].forEach((g) => g.dispose());

  // --- 4. Offshore Sailboat ---
  const sbHullParts = [
    (() => { const h = new THREE.BoxGeometry(2.4, 1.0, 6.8); h.translate(0, 0.4, 0); return h; })(),
    (() => { const m = new THREE.CylinderGeometry(0.08, 0.10, 9.8, 6); m.translate(0, 5.5, -0.4); return m; })(),
  ];
  const sbStripeGeo = markShared(new THREE.BoxGeometry(2.46, 0.24, 6.9));
  sbStripeGeo.translate(0, 0.62, 0);

  const mainShape = new THREE.Shape();
  mainShape.moveTo(0, 0); mainShape.lineTo(4.0, 0); mainShape.quadraticCurveTo(2.4, 4.6, 0, 8.6); mainShape.closePath();
  const mainSail = new THREE.ShapeGeometry(mainShape); mainSail.rotateY(Math.PI / 2); mainSail.translate(0.15, 1.6, -0.4);
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0); jibShape.lineTo(-2.6, 0); jibShape.lineTo(0, 6.8); jibShape.closePath();
  const jibSail = new THREE.ShapeGeometry(jibShape); jibSail.rotateY(Math.PI / 2); jibSail.translate(-0.15, 1.8, -0.5);
  const sbHullGeo = mergeGeometries(THREE, sbHullParts);
  const sbSailGeo = mergeGeometries(THREE, [mainSail, jibSail]);
  [...sbHullParts, mainSail, jibSail].forEach((g) => g.dispose());

  // --- 5. Towering Buttressed Redwood Tree (2-tone multi-layered evergreen crown) ---
  const rwTrunkParts = [
    (() => { const r = new THREE.CylinderGeometry(0.68, 1.25, 5.2, 9); r.translate(0, 1.6, 0); return r; })(),
    (() => { const u = new THREE.CylinderGeometry(0.28, 0.68, 12.2, 8); u.translate(0, 10.2, 0); return u; })(),
    (() => { const b1 = new THREE.CylinderGeometry(0.14, 0.28, 3.2, 6); b1.rotateZ(0.65); b1.translate(1.3, 8.2, 0.4); return b1; })(),
    (() => { const b2 = new THREE.CylinderGeometry(0.14, 0.26, 2.8, 6); b2.rotateZ(-0.62); b2.translate(-1.2, 10.5, -0.5); return b2; })(),
  ];
  const rwLowerParts = [
    (() => { const c = new THREE.DodecahedronGeometry(2.6, 1); c.scale(1.35, 0.68, 1.25); c.translate(0.4, 7.2, 0.2); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(2.2, 1); c.scale(1.25, 0.65, 1.20); c.translate(-1.4, 8.0, -0.8); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(2.1, 1); c.scale(1.28, 0.66, 1.18); c.translate(1.3, 9.6, -0.6); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(2.2, 1); c.scale(1.22, 0.68, 1.24); c.translate(-0.8, 10.8, 1.0); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.9, 1); c.scale(1.18, 0.72, 1.15); c.translate(0.7, 12.6, 0.5); return c; })(),
  ];
  const rwUpperParts = [
    (() => { const c = new THREE.DodecahedronGeometry(2.0, 1); c.scale(1.18, 0.75, 1.12); c.translate(-0.3, 13.8, -0.3); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.65, 1); c.scale(1.05, 0.85, 1.05); c.translate(0.2, 15.6, 0.1); return c; })(),
    (() => { const c = new THREE.ConeGeometry(1.35, 3.2, 9); c.translate(0, 17.5, 0); return c; })(),
  ];
  const rwTrunkGeo = mergeGeometries(THREE, rwTrunkParts);
  const rwCanopyGeo = mergeGeometries(THREE, rwLowerParts);
  const rwUpperCanopyGeo = mergeGeometries(THREE, rwUpperParts);
  [...rwTrunkParts, ...rwLowerParts, ...rwUpperParts].forEach((g) => g.dispose());

  // --- 6. Stratified Terracotta Canyon Mesa Rock ---
  const mesaParts = [
    (() => { const m = new THREE.CylinderGeometry(2.8, 4.5, 4.2, 7); m.translate(0, 2.1, 0); return m; })(),
    (() => { const m = new THREE.CylinderGeometry(1.9, 2.6, 2.6, 6); m.translate(0.35, 5.1, -0.2); return m; })(),
  ];
  const mesaGeo = mergeGeometries(THREE, mesaParts);
  mesaParts.forEach((g) => g.dispose());
  const canyonRockMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.canyonRock,
    roughnessMap: textures.canyonRockRoughness,
    bumpMap: textures.canyonRockBump,
    bumpScale: 0.08,
    roughness: 0.94,
    flatShading: true,
  }));
  const alpineRockMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.90,
    flatShading: true,
  }));

  // --- 7. Lush Multi-Tiered Mountain Pine & Subtropical Canopy Tree (rooted trunk + 2-tone sculpted foliage!) ---
  const pineTrunkParts = [
    (() => { const t = new THREE.CylinderGeometry(0.24, 0.46, 5.6, 8); t.translate(0, 1.0, 0); return t; })(),
    (() => { const b1 = new THREE.CylinderGeometry(0.10, 0.20, 2.2, 6); b1.rotateZ(0.55); b1.translate(0.85, 3.3, 0.25); return b1; })(),
    (() => { const b2 = new THREE.CylinderGeometry(0.10, 0.19, 2.0, 6); b2.rotateZ(-0.52); b2.translate(-0.78, 3.6, -0.35); return b2; })(),
  ];
  const pineTrunkGeo = mergeGeometries(THREE, pineTrunkParts);
  pineTrunkParts.forEach((g) => g.dispose());

  const pineLowerParts = [
    (() => { const c = new THREE.DodecahedronGeometry(2.15, 1); c.scale(1.32, 0.62, 1.24); c.translate(0.15, 3.6, 0.1); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.65, 1); c.scale(1.22, 0.58, 1.15); c.translate(1.55, 4.1, 0.65); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.58, 1); c.scale(1.18, 0.58, 1.18); c.translate(-1.45, 4.3, -0.55); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.52, 1); c.scale(1.15, 0.60, 1.20); c.translate(-0.45, 4.4, 1.35); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.48, 1); c.scale(1.18, 0.60, 1.12); c.translate(0.65, 4.5, -1.25); return c; })(),
  ];
  const pineUpperParts = [
    (() => { const c = new THREE.DodecahedronGeometry(1.72, 1); c.scale(1.16, 0.68, 1.12); c.translate(0.1, 5.7, 0.15); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.32, 1); c.scale(1.10, 0.66, 1.08); c.translate(-0.85, 6.2, -0.35); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.24, 1); c.scale(1.06, 0.68, 1.06); c.translate(0.75, 6.4, 0.45); return c; })(),
    (() => { const c = new THREE.DodecahedronGeometry(1.02, 1); c.scale(1.02, 0.88, 1.02); c.translate(0.0, 7.6, 0.0); return c; })(),
  ];
  const pineLeafGeo = mergeGeometries(THREE, pineLowerParts);
  const pineUpperGeo = mergeGeometries(THREE, pineUpperParts);
  [...pineLowerParts, ...pineUpperParts].forEach((g) => g.dispose());

  // --- 8. Multi-Arm Saguaro Cactus ---
  const cacParts = [
    (() => { const m = new THREE.CylinderGeometry(0.32, 0.36, 4.4, 8); m.translate(0, 2.2, 0); return m; })(),
    (() => { const t = new THREE.SphereGeometry(0.32, 8, 6); t.translate(0, 4.4, 0); return t; })(),
    (() => { const h = new THREE.CylinderGeometry(0.22, 0.22, 1.0, 7); h.rotateZ(Math.PI / 2); h.translate(-0.65, 2.1, 0); return h; })(),
    (() => { const a = new THREE.CylinderGeometry(0.22, 0.22, 1.8, 7); a.translate(-1.08, 3.0, 0); return a; })(),
    (() => { const h = new THREE.CylinderGeometry(0.22, 0.22, 1.0, 7); h.rotateZ(Math.PI / 2); h.translate(0.65, 2.7, 0); return h; })(),
    (() => { const a = new THREE.CylinderGeometry(0.22, 0.22, 1.6, 7); a.translate(1.08, 3.5, 0); return a; })(),
  ];
  const cactusGeo = mergeGeometries(THREE, cacParts);
  cacParts.forEach((g) => g.dispose());

  // --- 9. Canyon Warm Sunbeam / God-Ray Plane ---
  const sunbeamGeo = markShared(new THREE.PlaneGeometry(16, 52));
  const sunbeamMat = markShared(new THREE.MeshBasicMaterial({
    color: 0xffd288,
    map: ht.sunbeam,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  // --- 10. Palm Riviera Pastel Coastal Resort Villa + Arched Colonnade ---
  const rvWallParts = [
    (() => { const b = new THREE.BoxGeometry(10.5, 6.2, 8.8); b.translate(0, 3.1, 0); return b; })(),
    (() => { const u = new THREE.BoxGeometry(7.2, 4.2, 6.4); u.translate(0, 8.2, 0); return u; })(),
    (() => { const p = new THREE.BoxGeometry(11.0, 0.6, 9.2); p.translate(0, 6.2, 0); return p; })(),
  ];
  const rvRoofParts = [
    (() => { const r = new THREE.BoxGeometry(7.8, 0.7, 7.0); r.translate(0, 10.55, 0); return r; })(),
    (() => { const c = new THREE.BoxGeometry(1.1, 3.0, 1.1); c.translate(5.2, 1.5, 3.8); return c; })(),
    (() => { const c = new THREE.BoxGeometry(1.1, 3.0, 1.1); c.translate(5.2, 1.5, -3.8); return c; })(),
  ];
  const rvWinParts = [];
  for (const wy of [4.1, 8.2]) {
    for (const wz of [-2.4, 0, 2.4]) {
      const w = new THREE.BoxGeometry(0.18, 1.35, 1.25);
      w.translate(wy > 6 ? 3.64 : 5.28, wy, wz);
      rvWinParts.push(w);
    }
  }
  const rvWallGeo = mergeGeometries(THREE, rvWallParts);
  const rvRoofGeo = mergeGeometries(THREE, rvRoofParts);
  const rvWinGeo = mergeGeometries(THREE, rvWinParts);
  [...rvWallParts, ...rvRoofParts, ...rvWinParts].forEach((g) => g.dispose());

  // --- 11. Palm Riviera Glowing Twilight Marina Post ---
  const mpPostGeo = markShared(new THREE.CylinderGeometry(0.16, 0.20, 2.8, 7));
  mpPostGeo.translate(0, 1.4, 0);
  const mpBulbGeo = markShared(new THREE.SphereGeometry(0.24, 8, 6));
  mpBulbGeo.translate(0, 2.95, 0);
  const haloCrossGeo = (() => {
    const p1 = new THREE.PlaneGeometry(3.2, 3.2); p1.translate(0, 2.95, 0);
    const p2 = new THREE.PlaneGeometry(3.2, 3.2); p2.rotateY(Math.PI / 2); p2.translate(0, 2.95, 0);
    const m = mergeGeometries(THREE, [p1, p2]); p1.dispose(); p2.dispose(); return m;
  })();

  // --- 12. Overhead Highway Streetlamp (poles + bulb + crossed additive halo planes) ---
  const buildLampGeoSet = (sideSign = -1) => {
    const metalParts = [
      (() => { const p = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8); p.translate(0, 3.8, 0); return p; })(),
      (() => { const a = new THREE.BoxGeometry(2.8, 0.14, 0.14); a.translate(-sideSign * 1.35, 7.45, 0); return a; })(),
    ];
    const bulbGeo = markShared(new THREE.BoxGeometry(0.68, 0.18, 0.36));
    bulbGeo.translate(-sideSign * 2.55, 7.35, 0);
    const p1 = new THREE.PlaneGeometry(4.8, 4.8); p1.translate(-sideSign * 2.55, 7.2, 0);
    const p2 = new THREE.PlaneGeometry(4.8, 4.8); p2.rotateY(Math.PI / 2); p2.translate(-sideSign * 2.55, 7.2, 0);
    const haloGeo = mergeGeometries(THREE, [p1, p2]);
    const poleGeo = mergeGeometries(THREE, metalParts);
    [...metalParts, p1, p2].forEach((g) => g.dispose());
    return { poleGeo, bulbGeo, haloGeo };
  };
  const lampLeftGeos = buildLampGeoSet(-1);
  const lampRightGeos = buildLampGeoSet(1);

  // Warm painted asphalt light pool plane directly beneath lit streetlamps
  const lightPoolGeo = markShared(new THREE.PlaneGeometry(9.5, 11.5));
  lightPoolGeo.rotateX(-Math.PI / 2);
  const lightPoolMat = markShared(new THREE.MeshBasicMaterial({
    color: 0xffb860,
    map: textures.glow,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));

  // --- 13. Sunset Strip Lit Skyscraper Tower ---
  const towerGeo = markShared(new THREE.BoxGeometry(1, 1, 1));
  const towerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ht.towerAlbedo,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: ht.towerEmissive,
    emissiveIntensity: 0.92,
    roughness: 0.52,
    metalness: 0.25,
  }));

  const lampMetalMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c6b7c, metalness: 0.74, roughness: 0.34 }));
  const lampBulbLitMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfff0b2 }));
  const lampHaloMat = markShared(new THREE.MeshBasicMaterial({
    color: 0xffc864,
    map: textures.glow,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  const props = {
    palm: [
      { geometry: palmGeos.trunkGeo, material: palmTrunkMat, castShadow: true, receiveShadow: false },
      { geometry: palmGeos.frondGeo, material: palmFrondMat, castShadow: true, receiveShadow: false },
      { geometry: palmGeos.cocoGeo, material: cocoMat, castShadow: false, receiveShadow: false },
    ],
    neonPalm: [
      { geometry: palmGeos.trunkGeo, material: neonTrunkMat, castShadow: false, receiveShadow: false },
      { geometry: palmGeos.frondGeo, material: neonFrondMat, castShadow: false, receiveShadow: false },
    ],
    umbrella: [
      { geometry: umbPoleGeo, material: umbPoleMat, castShadow: false, receiveShadow: false },
      { geometry: umbCanopyGeo, material: umbCanopyMat, castShadow: true, receiveShadow: false, useInstanceColor: true },
    ],
    lifeguard: [
      { geometry: lgWoodGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.88 })), castShadow: true },
      { geometry: lgBoothGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.55 })), castShadow: true },
      { geometry: lgRedGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xe63228, roughness: 0.45 })) },
    ],
    sailboat: [
      { geometry: sbHullGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.35 })) },
      { geometry: sbStripeGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xff5b3e, roughness: 0.42 })) },
      { geometry: sbSailGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, side: THREE.DoubleSide })) },
    ],
    redwood: [
      { geometry: rwTrunkGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x6c3522, roughness: 0.94 })), castShadow: true },
      { geometry: rwCanopyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1a5032, roughness: 0.84, flatShading: true })), castShadow: true },
      { geometry: rwUpperCanopyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2c7848, roughness: 0.78, flatShading: true })), castShadow: true },
    ],
    canyonMesa: [
      { geometry: mesaGeo, material: canyonRockMat, castShadow: true, receiveShadow: true, useInstanceColor: true },
    ],
    alpineRock: [
      { geometry: mesaGeo, material: alpineRockMat, castShadow: true, receiveShadow: true, useInstanceColor: true },
    ],
    pine: [
      { geometry: pineTrunkGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.92 })), castShadow: true },
      { geometry: pineLeafGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x23593a, roughness: 0.84, flatShading: true })), castShadow: true },
      { geometry: pineUpperGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b844c, roughness: 0.76, flatShading: true })), castShadow: true },
    ],
    cactus: [
      { geometry: cactusGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b8f4c, roughness: 0.82 })), castShadow: true },
    ],
    sunbeam: [
      { geometry: sunbeamGeo, material: sunbeamMat, castShadow: false, receiveShadow: false },
    ],
    resortVilla: [
      { geometry: rvWallGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 })), castShadow: true, receiveShadow: true, useInstanceColor: true },
      { geometry: rvRoofGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xc96244, roughness: 0.72 })) },
      { geometry: rvWinGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffc864, emissiveIntensity: 0.82, roughness: 0.35 })) },
    ],
    marinaPost: [
      { geometry: mpPostGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x62442c, roughness: 0.90 })) },
      { geometry: mpBulbGeo, material: lampBulbLitMat },
      { geometry: haloCrossGeo, material: lampHaloMat },
    ],
    streetLampLeftLit: [
      { geometry: lampLeftGeos.poleGeo, material: lampMetalMat },
      { geometry: lampLeftGeos.bulbGeo, material: lampBulbLitMat },
      { geometry: lampLeftGeos.haloGeo, material: lampHaloMat },
    ],
    streetLampRightLit: [
      { geometry: lampRightGeos.poleGeo, material: lampMetalMat },
      { geometry: lampRightGeos.bulbGeo, material: lampBulbLitMat },
      { geometry: lampRightGeos.haloGeo, material: lampHaloMat },
    ],
    lightPool: [
      { geometry: lightPoolGeo, material: lightPoolMat },
    ],
    neonTower: [
      { geometry: towerGeo, material: towerMat, useInstanceColor: true },
    ],

    // --- 14. Golden Cliffside: Coastal Basalt Crag Boulder & Windswept Coastal Cypress ---
    cliffBoulder: (() => {
      const p1 = new THREE.DodecahedronGeometry(3.2, 0);
      p1.scale(1.25, 0.88, 1.05);
      p1.translate(0, 2.2, 0);
      const p2 = new THREE.DodecahedronGeometry(2.1, 0);
      p2.scale(1.15, 0.72, 1.1);
      p2.translate(2.0, 1.2, 0.9);
      const geo = mergeGeometries(THREE, [p1, p2]);
      p1.dispose();
      p2.dispose();
      const mat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.cliffRock || textures.canyonRock,
        roughnessMap: textures.cliffRockRoughness || textures.canyonRockRoughness,
        bumpMap: textures.cliffRockBump || textures.canyonRockBump,
        bumpScale: 0.10,
        roughness: 0.94,
        flatShading: true,
      }));
      return [{ geometry: geo, material: mat, castShadow: true, receiveShadow: true, useInstanceColor: true }];
    })(),

    coastalCypress: (() => {
      const tParts = [
        (() => { const t = new THREE.CylinderGeometry(0.24, 0.48, 5.8, 8); t.rotateZ(-0.18); t.translate(0.32, 1.9, 0); return t; })(),
        (() => { const b1 = new THREE.CylinderGeometry(0.14, 0.24, 3.0, 6); b1.rotateZ(-0.66); b1.translate(1.45, 4.1, 0.15); return b1; })(),
        (() => { const b2 = new THREE.CylinderGeometry(0.12, 0.21, 2.4, 6); b2.rotateZ(0.42); b2.translate(-0.55, 4.3, -0.2); return b2; })(),
      ];
      const fLowParts = [
        (() => { const c = new THREE.DodecahedronGeometry(2.2, 1); c.scale(1.42, 0.44, 1.02); c.translate(0.95, 4.9, 0); return c; })(),
        (() => { const c = new THREE.DodecahedronGeometry(1.75, 1); c.scale(1.38, 0.40, 0.95); c.translate(2.45, 4.65, 0.35); return c; })(),
        (() => { const c = new THREE.DodecahedronGeometry(1.55, 1); c.scale(1.25, 0.42, 0.92); c.translate(-0.65, 5.15, -0.35); return c; })(),
      ];
      const fHighParts = [
        (() => { const c = new THREE.DodecahedronGeometry(1.65, 1); c.scale(1.32, 0.42, 0.92); c.translate(1.25, 5.65, 0.12); return c; })(),
        (() => { const c = new THREE.DodecahedronGeometry(1.25, 1); c.scale(1.26, 0.38, 0.88); c.translate(2.65, 5.25, -0.25); return c; })(),
        (() => { const c = new THREE.DodecahedronGeometry(1.15, 1); c.scale(1.18, 0.40, 0.85); c.translate(-0.25, 5.85, 0.25); return c; })(),
      ];
      const tGeo = mergeGeometries(THREE, tParts);
      const fLowGeo = mergeGeometries(THREE, fLowParts);
      const fHighGeo = mergeGeometries(THREE, fHighParts);
      [...tParts, ...fLowParts, ...fHighParts].forEach((g) => g.dispose());
      return [
        { geometry: tGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.92 })), castShadow: true },
        { geometry: fLowGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x204432, roughness: 0.84, flatShading: true })), castShadow: true },
        { geometry: fHighGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x356b46, roughness: 0.78, flatShading: true })), castShadow: true },
      ];
    })(),

    // --- 15. Mirage Desert: Wide Flat-Topped Butte Mesa, Joshua Tree & Wooden Mile Marker ---
    desertMesa: (() => {
      const mParts = [
        (() => { const skirt = new THREE.CylinderGeometry(7.2, 10.6, 14.0, 8); skirt.translate(0, -7.0, 0); return skirt; })(),
        (() => { const b = new THREE.CylinderGeometry(4.8, 7.2, 4.6, 8); b.translate(0, 2.3, 0); return b; })(),
        (() => { const m = new THREE.CylinderGeometry(3.6, 4.5, 3.8, 8); m.translate(0.2, 6.2, 0); return m; })(),
        (() => { const cap = new THREE.CylinderGeometry(3.55, 3.65, 0.75, 8); cap.translate(0.2, 8.4, 0); return cap; })(),
      ];
      const geo = mergeGeometries(THREE, mParts);
      mParts.forEach((g) => g.dispose());
      return [{ geometry: geo, material: canyonRockMat, castShadow: true, receiveShadow: true, useInstanceColor: true }];
    })(),

    joshuaTree: (() => {
      const tParts = [
        (() => { const m = new THREE.CylinderGeometry(0.22, 0.34, 4.2, 7); m.translate(0, 2.1, 0); return m; })(),
        (() => { const a = new THREE.CylinderGeometry(0.14, 0.20, 2.2, 6); a.rotateZ(0.68); a.translate(-0.78, 3.5, 0.15); return a; })(),
        (() => { const b = new THREE.CylinderGeometry(0.14, 0.20, 2.1, 6); b.rotateZ(-0.62); b.translate(0.76, 3.8, -0.18); return b; })(),
        (() => { const c = new THREE.CylinderGeometry(0.12, 0.16, 1.5, 6); c.rotateX(0.45); c.translate(0.08, 4.5, 0.35); return c; })(),
      ];
      const tuftParts = [
        (() => { const s = new THREE.DodecahedronGeometry(0.75, 0); s.translate(-1.55, 4.4, 0.18); return s; })(),
        (() => { const s = new THREE.DodecahedronGeometry(0.78, 0); s.translate(1.48, 4.75, -0.22); return s; })(),
        (() => { const s = new THREE.DodecahedronGeometry(0.72, 0); s.translate(0.08, 5.25, 0.65); return s; })(),
      ];
      const tGeo = mergeGeometries(THREE, tParts);
      const lGeo = mergeGeometries(THREE, tuftParts);
      [...tParts, ...tuftParts].forEach((g) => g.dispose());
      return [
        { geometry: tGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x6b533e, roughness: 0.94 })), castShadow: true },
        { geometry: lGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x4b6e3a, roughness: 0.86 })), castShadow: true },
      ];
    })(),

    desertMarker: (() => {
      const post = markShared(new THREE.BoxGeometry(0.20, 1.55, 0.20));
      post.translate(0, 0.77, 0);
      const ref = markShared(new THREE.BoxGeometry(0.23, 0.24, 0.23));
      ref.translate(0, 1.32, 0);
      return [
        { geometry: post, material: markShared(new THREE.MeshStandardMaterial({ color: 0x7d583c, roughness: 0.92 })) },
        { geometry: ref, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffb840 })) },
      ];
    })(),

    // --- 16. Bayfront Viaduct: Submerged Support Pier & Illuminated Deck Bollards ---
    viaductPier: (() => {
      const pParts = [
        // Tall reinforced concrete twin piers plunging deep into Victoria Harbour even at +25m elevated IEC height
        (() => { const c = new THREE.BoxGeometry(2.6, 34.0, 2.4); c.translate(-8.4, -17.1, 0); return c; })(),
        (() => { const c = new THREE.BoxGeometry(2.6, 34.0, 2.4); c.translate(8.4, -17.1, 0); return c; })(),
        // Chunky precast crosshead beam supporting the box-girder viaduct deck
        (() => { const cap = new THREE.BoxGeometry(26.5, 1.85, 3.0); cap.translate(0, -0.95, 0); return cap; })(),
        // Square water-level concrete pile-cap collars (matching IEC marine viaduct piers in Victoria Harbour)
        (() => { const collarL = new THREE.BoxGeometry(4.0, 2.8, 3.8); collarL.translate(-8.4, -24.5, 0); return collarL; })(),
        (() => { const collarR = new THREE.BoxGeometry(4.0, 2.8, 3.8); collarR.translate(8.4, -24.5, 0); return collarR; })(),
        (() => { const tie = new THREE.BoxGeometry(18.0, 1.1, 1.5); tie.translate(0, -14.0, 0); return tie; })(),
      ];
      const geo = mergeGeometries(THREE, pParts);
      pParts.forEach((g) => g.dispose());
      return [{ geometry: geo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x6b727d, roughness: 0.84, metalness: 0.10 })) }];
    })(),

    viaductBollard: (() => {
      const body = markShared(new THREE.CylinderGeometry(0.13, 0.16, 1.15, 8));
      body.translate(0, 0.58, 0);
      const cap = markShared(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8));
      cap.translate(0, 1.24, 0);
      const h1 = new THREE.PlaneGeometry(1.9, 1.9); h1.translate(0, 1.24, 0);
      const h2 = new THREE.PlaneGeometry(1.9, 1.9); h2.rotateY(Math.PI / 2); h2.translate(0, 1.24, 0);
      const hGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: body, material: markShared(new THREE.MeshStandardMaterial({ color: 0x334054, metalness: 0.65, roughness: 0.35 })) },
        { geometry: cap, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })), useInstanceColor: true },
        {
          geometry: hGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: textures.glow,
            transparent: true,
            opacity: 0.52,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
          useInstanceColor: true,
        },
      ];
    })(),

    // --- 17. Alpine Pass: Layered Cool-Slate Granite Cliff Wall ---
    alpineCliff: (() => {
      const cParts = [
        (() => { const a = new THREE.DodecahedronGeometry(4.4, 0); a.scale(1.15, 2.25, 0.95); a.translate(0, 6.2, 0); return a; })(),
        (() => { const b = new THREE.DodecahedronGeometry(3.4, 0); b.scale(1.25, 1.65, 1.05); b.translate(2.6, 3.8, 0.8); return b; })(),
        (() => { const c = new THREE.DodecahedronGeometry(3.1, 0); c.scale(1.1, 1.85, 0.95); c.translate(-2.4, 4.4, -0.7); return c; })(),
      ];
      const geo = mergeGeometries(THREE, cParts);
      cParts.forEach((g) => g.dispose());
      const mat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        bumpMap: textures.cliffRockBump || textures.canyonRockBump,
        bumpScale: 0.10,
        roughness: 0.92,
        flatShading: true,
      }));
      return [{ geometry: geo, material: mat, castShadow: true, receiveShadow: true, useInstanceColor: true }];
    })(),

    // --- 18. Coral Causeway: Wooden Pier Piling Cluster & Glowing Channel Buoy ---
    pierPost: (() => {
      const pParts = [
        (() => { const a = new THREE.CylinderGeometry(0.20, 0.24, 3.6, 7); a.translate(-0.45, 1.2, 0); return a; })(),
        (() => { const b = new THREE.CylinderGeometry(0.18, 0.22, 3.0, 7); b.translate(0.42, 0.9, 0.25); return b; })(),
        (() => { const c = new THREE.CylinderGeometry(0.17, 0.21, 2.6, 7); c.translate(0.05, 0.7, -0.42); return c; })(),
        (() => { const tie = new THREE.BoxGeometry(1.15, 0.16, 0.20); tie.translate(0, 1.55, 0.05); return tie; })(),
      ];
      const geo = mergeGeometries(THREE, pParts);
      pParts.forEach((g) => g.dispose());
      return [{ geometry: geo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x7c5a40, roughness: 0.93 })) }];
    })(),

    buoyLight: (() => {
      const base = new THREE.CylinderGeometry(0.55, 0.72, 0.75, 8);
      base.translate(0, 0.32, 0);
      const tower = new THREE.CylinderGeometry(0.14, 0.34, 1.35, 8);
      tower.translate(0, 1.32, 0);
      const bodyGeo = mergeGeometries(THREE, [base, tower]);
      base.dispose(); tower.dispose();
      const lamp = markShared(new THREE.SphereGeometry(0.24, 8, 6));
      lamp.translate(0, 2.08, 0);
      const h1 = new THREE.PlaneGeometry(2.6, 2.6); h1.translate(0, 2.08, 0);
      const h2 = new THREE.PlaneGeometry(2.6, 2.6); h2.rotateY(Math.PI / 2); h2.translate(0, 2.08, 0);
      const hGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: bodyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.45, metalness: 0.15 })) },
        { geometry: lamp, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })), useInstanceColor: true },
        {
          geometry: hGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: textures.glow,
            transparent: true,
            opacity: 0.58,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
          useInstanceColor: true,
        },
      ];
    })(),

    // --- 19. Tokyo C1 / Wangan Expressway: Authentic Shutoko Double-Beam Guardrail, Hedge Fence, Cyan Chevrons & Realistic Bayside Architecture ---
    tokyoJerseyWall: (() => {
      // Authentic Shutoko Expressway white concrete parapet + double-tier bright white/silver corrugated W-beam metal guardrail!
      const concParts = [
        // Deep -14 buried viaduct concrete skirt
        (() => { const s = new THREE.BoxGeometry(1.5, 14.0, 10.4); s.translate(0, -7.0, 0); return s; })(),
        // Crisp light-grey/white concrete jersey parapet wall
        (() => { const j = new THREE.BoxGeometry(0.95, 1.38, 10.4); j.translate(0, 0.69, 0); return j; })(),
        // Upper concrete coping lip
        (() => { const c = new THREE.BoxGeometry(1.06, 0.24, 10.4); c.translate(0, 1.48, 0); return c; })(),
      ];
      const concGeo = mergeGeometries(THREE, concParts);
      concParts.forEach((g) => g.dispose());

      // Bright white/silver double-tier corrugated W-beam steel guardrail rails + vertical galvanized posts
      const railParts = [
        (() => { const r1 = new THREE.BoxGeometry(1.18, 0.28, 10.45); r1.translate(0, 0.62, 0); return r1; })(),
        (() => { const r2 = new THREE.BoxGeometry(1.18, 0.28, 10.45); r2.translate(0, 1.12, 0); return r2; })(),
        (() => { const p1 = new THREE.CylinderGeometry(0.08, 0.08, 1.42, 6); p1.translate(0, 0.72, -3.2); return p1; })(),
        (() => { const p2 = new THREE.CylinderGeometry(0.08, 0.08, 1.42, 6); p2.translate(0, 0.72, 0.0); return p2; })(),
        (() => { const p3 = new THREE.CylinderGeometry(0.08, 0.08, 1.42, 6); p3.translate(0, 0.72, 3.2); return p3; })(),
      ];
      const railGeo = mergeGeometries(THREE, railParts);
      railParts.forEach((g) => g.dispose());

      // Amber Shutoko highway reflector studs along the rail
      const refGeo = markShared(new THREE.BoxGeometry(1.24, 0.14, 0.34));
      refGeo.translate(0, 0.90, 0);

      return [
        { geometry: concGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xc8ced6, roughness: 0.78, metalness: 0.06 })), receiveShadow: true },
        { geometry: railGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.36, metalness: 0.42 })), receiveShadow: true },
        { geometry: refGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffc838 })) },
      ];
    })(),

    tokyoSodiumLampLeft: (() => {
      const pParts = [
        (() => { const f = new THREE.CylinderGeometry(0.28, 0.34, 14.0, 7); f.translate(0, -7.0, 0); return f; })(),
        (() => { const p = new THREE.CylinderGeometry(0.11, 0.17, 9.6, 8); p.translate(0, 4.8, 0); return p; })(),
        (() => { const c = new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8); c.rotateZ(-0.62); c.translate(0.75, 10.1, 0); return c; })(),
        (() => { const arm = new THREE.BoxGeometry(2.6, 0.14, 0.16); arm.translate(2.55, 10.85, 0); return arm; })(),
      ];
      const poleGeo = mergeGeometries(THREE, pParts);
      pParts.forEach((g) => g.dispose());
      const bulbGeo = markShared(new THREE.BoxGeometry(0.95, 0.18, 0.38));
      bulbGeo.translate(3.5, 10.72, 0);
      const h1 = new THREE.PlaneGeometry(5.6, 5.6); h1.translate(3.5, 10.65, 0);
      const h2 = new THREE.PlaneGeometry(5.6, 5.6); h2.rotateY(Math.PI / 2); h2.translate(3.5, 10.65, 0);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x7e8896, metalness: 0.58, roughness: 0.38 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xfff0cc })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffd28a,
            map: textures.glow,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    tokyoSodiumLampRight: (() => {
      const pParts = [
        (() => { const f = new THREE.CylinderGeometry(0.28, 0.34, 14.0, 7); f.translate(0, -7.0, 0); return f; })(),
        (() => { const p = new THREE.CylinderGeometry(0.11, 0.17, 9.6, 8); p.translate(0, 4.8, 0); return p; })(),
        (() => { const c = new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8); c.rotateZ(0.62); c.translate(-0.75, 10.1, 0); return c; })(),
        (() => { const arm = new THREE.BoxGeometry(2.6, 0.14, 0.16); arm.translate(-2.55, 10.85, 0); return arm; })(),
      ];
      const poleGeo = mergeGeometries(THREE, pParts);
      pParts.forEach((g) => g.dispose());
      const bulbGeo = markShared(new THREE.BoxGeometry(0.95, 0.18, 0.38));
      bulbGeo.translate(-3.5, 10.72, 0);
      const h1 = new THREE.PlaneGeometry(5.6, 5.6); h1.translate(-3.5, 10.65, 0);
      const h2 = new THREE.PlaneGeometry(5.6, 5.6); h2.rotateY(Math.PI / 2); h2.translate(-3.5, 10.65, 0);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x7e8896, metalness: 0.58, roughness: 0.38 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xfff0cc })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffd28a,
            map: textures.glow,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    tokyoSkyscraper: (() => {
      // Main tower (y=0..44) + -16 buried concrete base skirt so buildings never float on elevated C1 viaducts
      const bGeo = markShared(new THREE.BoxGeometry(16.0, 60.0, 16.0));
      bGeo.translate(0, 14.0, 0); // spans y = -16.0 to +44.0
      const roofParts = [
        (() => { const p = new THREE.BoxGeometry(10.5, 2.8, 10.5); p.translate(0, 45.4, 0); return p; })(),
        (() => { const m = new THREE.CylinderGeometry(0.14, 0.22, 6.0, 6); m.translate(0, 49.5, 0); return m; })(),
      ];
      const roofGeo = mergeGeometries(THREE, roofParts);
      roofParts.forEach((g) => g.dispose());
      const beaconGeo = markShared(new THREE.SphereGeometry(0.55, 8, 6));
      beaconGeo.translate(0, 52.7, 0);
      const bh1 = new THREE.PlaneGeometry(4.8, 4.8); bh1.translate(0, 52.7, 0);
      const bh2 = new THREE.PlaneGeometry(4.8, 4.8); bh2.rotateY(Math.PI / 2); bh2.translate(0, 52.7, 0);
      const beaconHalo = mergeGeometries(THREE, [bh1, bh2]);
      bh1.dispose(); bh2.dispose();
      const towerMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.tokyoSkyscraper || null,
        emissive: 0xffffff,
        emissiveMap: textures.tokyoSkyscraperEmissive || null,
        emissiveIntensity: 0.72,
        roughness: 0.42,
        metalness: 0.35,
      }));
      return [
        { geometry: bGeo, material: towerMat, useInstanceColor: true },
        { geometry: roofGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x36404e, roughness: 0.76, metalness: 0.24 })) },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })) },
        {
          geometry: beaconHalo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff2424,
            map: textures.glow,
            transparent: true,
            opacity: 0.48,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // --- 19B. Wangan Midnight Maximum Tune Authentic Roadside & Bayside Props ---
    wanganHedgeFence: (() => {
      // Lush trimmed green Yokohane/Heiwajima highway hedge + green wire-mesh anti-climb fence behind white W-beam guardrail!
      const railParts = [
        (() => { const s = new THREE.BoxGeometry(1.4, 14.0, 10.4); s.translate(0, -7.0, 0); return s; })(),
        (() => { const c = new THREE.BoxGeometry(0.85, 0.55, 10.4); c.translate(0, 0.28, 0); return c; })(),
        (() => { const r1 = new THREE.BoxGeometry(0.95, 0.32, 10.45); r1.translate(-0.18, 0.96, 0); return r1; })(),
        (() => { const p1 = new THREE.CylinderGeometry(0.08, 0.08, 1.15, 6); p1.translate(-0.18, 0.58, -3.2); return p1; })(),
        (() => { const p2 = new THREE.CylinderGeometry(0.08, 0.08, 1.15, 6); p2.translate(-0.18, 0.58, 3.2); return p2; })(),
      ];
      const railGeo = mergeGeometries(THREE, railParts);
      railParts.forEach((g) => g.dispose());

      // Dense sculpted green shrubbery/hedge sitting behind the guardrail (+X = outward from road)
      const hedgeParts = [
        (() => { const h = new THREE.BoxGeometry(1.75, 2.05, 10.3); h.translate(1.35, 1.05, 0); return h; })(),
        (() => { const b1 = new THREE.DodecahedronGeometry(1.22, 0); b1.scale(0.85, 0.72, 1.25); b1.translate(1.45, 2.02, -3.2); return b1; })(),
        (() => { const b2 = new THREE.DodecahedronGeometry(1.28, 0); b2.scale(0.88, 0.76, 1.32); b2.translate(1.35, 2.12, 0.2); return b2; })(),
        (() => { const b3 = new THREE.DodecahedronGeometry(1.18, 0); b3.scale(0.84, 0.70, 1.22); b3.translate(1.48, 1.98, 3.5); return b3; })(),
      ];
      const hedgeGeo = mergeGeometries(THREE, hedgeParts);
      hedgeParts.forEach((g) => g.dispose());

      // Iconic green Shutoko highway mesh fence posts & horizontal bars right behind guardrail
      const fenceParts = [
        (() => { const fp1 = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6); fp1.translate(0.32, 1.75, -4.4); return fp1; })(),
        (() => { const fp2 = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6); fp2.translate(0.32, 1.75, 0.0); return fp2; })(),
        (() => { const fp3 = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6); fp3.translate(0.32, 1.75, 4.4); return fp3; })(),
        (() => { const fb1 = new THREE.BoxGeometry(0.06, 0.07, 10.4); fb1.translate(0.32, 2.85, 0); return fb1; })(),
        (() => { const fb2 = new THREE.BoxGeometry(0.06, 0.07, 10.4); fb2.translate(0.32, 2.05, 0); return fb2; })(),
        (() => { const fb3 = new THREE.BoxGeometry(0.06, 0.07, 10.4); fb3.translate(0.32, 1.45, 0); return fb3; })(),
      ];
      const fenceGeo = mergeGeometries(THREE, fenceParts);
      fenceParts.forEach((g) => g.dispose());

      return [
        { geometry: railGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.42, metalness: 0.34 })), receiveShadow: true },
        { geometry: hedgeGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3e7438, roughness: 0.88 })), receiveShadow: true },
        { geometry: fenceGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2d8a5e, roughness: 0.48, metalness: 0.32 })) },
      ];
    })(),

    wanganCyanChevron: (() => {
      // Iconic Wangan Midnight Maximum Tune glowing cyan-blue 3D chevron curve guide barrier (>>>)!
      const frameParts = [
        (() => { const u = new THREE.BoxGeometry(0.34, 2.15, 0.62); u.rotateX(0.64); u.translate(0, 2.65, 0); return u; })(),
        (() => { const l = new THREE.BoxGeometry(0.34, 2.15, 0.62); l.rotateX(-0.64); l.translate(0, 1.25, 0); return l; })(),
      ];
      const frameGeo = mergeGeometries(THREE, frameParts);
      frameParts.forEach((g) => g.dispose());
      const glowParts = [
        (() => { const u = new THREE.BoxGeometry(0.24, 1.95, 1.15); u.rotateX(0.64); u.translate(0.06, 2.65, 0.38); return u; })(),
        (() => { const l = new THREE.BoxGeometry(0.24, 1.95, 1.15); l.rotateX(-0.64); l.translate(0.06, 1.25, 0.38); return l; })(),
      ];
      const glowGeo = mergeGeometries(THREE, glowParts);
      glowParts.forEach((g) => g.dispose());
      return [
        { geometry: frameGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.45, metalness: 0.55 })) },
        { geometry: glowGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x48f2ff, transparent: true, opacity: 0.86 })) },
      ];
    })(),

    ...(() => {
      // Crisp Daylight Tokyo Bayside Office & Industrial Texture Factory
      const makeDayFacadeTex = (cfg) => {
        const cv = document.createElement('canvas');
        cv.width = 512; cv.height = 1024;
        const c = cv.getContext('2d');
        const { base, rib, glassA, glassB, rows, cols, style } = cfg;
        c.fillStyle = base;
        c.fillRect(0, 0, 512, 1024);

        if (style === 'taupe') {
          // Warm taupe-brown ribbed Tokyo high-rise office tower (Wangan Screenshot 1!)
          const rH = Math.floor(960 / rows);
          for (let r = 0; r < rows; r++) {
            const y = 24 + r * rH;
            c.fillStyle = rib;
            c.fillRect(0, y, 512, 8);
            for (let k = 0; k < cols; k++) {
              const x = 18 + k * Math.floor(476 / cols);
              const w = Math.floor(476 / cols) - 10;
              const g = c.createLinearGradient(x, y + 10, x, y + rH - 4);
              g.addColorStop(0, glassA);
              g.addColorStop(1, glassB);
              c.fillStyle = g;
              c.fillRect(x, y + 10, w, rH - 14);
            }
          }
          // Vertical structural mullions
          c.fillStyle = rib;
          for (let x = 10; x < 512; x += Math.floor(476 / cols)) c.fillRect(x, 0, 6, 1024);
        } else if (style === 'glass') {
          // Crisp silver-white concrete & sky-reflecting blue glass Tokyo office tower (Wangan Screenshot 6!)
          const rH = Math.floor(960 / rows);
          for (let r = 0; r < rows; r++) {
            const y = 20 + r * rH;
            const g = c.createLinearGradient(0, y + 10, 512, y + rH - 8);
            g.addColorStop(0, glassA);
            g.addColorStop(0.5, glassB);
            g.addColorStop(1, glassA);
            c.fillStyle = g;
            c.fillRect(14, y + 10, 484, rH - 18);
            c.fillStyle = base;
            for (let k = 0; k < cols; k++) c.fillRect(14 + k * Math.floor(484 / cols), y + 10, 7, rH - 18);
            c.fillStyle = rib;
            c.fillRect(0, y, 512, 10);
          }
        } else {
          // Dark bayside concrete logistics warehouse with crisp floor seams & subtle windows (Wangan Screenshot 2!)
          const rH = Math.floor(940 / rows);
          for (let r = 0; r < rows; r++) {
            const y = 32 + r * rH;
            c.fillStyle = rib;
            c.fillRect(0, y, 512, 12);
            c.fillStyle = glassA;
            c.fillRect(26, y + 20, 460, Math.max(14, rH * 0.34));
            c.fillStyle = base;
            for (let k = 1; k < cols; k++) c.fillRect(26 + k * Math.floor(460 / cols), y + 20, 10, Math.max(14, rH * 0.34));
          }
        }
        const tex = new THREE.CanvasTexture(cv);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return markShared(tex);
      };

      const taupeTex = makeDayFacadeTex({
        base: '#7a685c', rib: '#56473d', glassA: '#7a95a8', glassB: '#384b5c', rows: 18, cols: 7, style: 'taupe',
      });
      const glassTex = makeDayFacadeTex({
        base: '#cfd6de', rib: '#9aa4b0', glassA: '#4e7391', glassB: '#95bdd6', rows: 16, cols: 8, style: 'glass',
      });
      const wareTex = makeDayFacadeTex({
        base: '#5c626a', rib: '#3d424a', glassA: '#2a3440', glassB: '#3b4a5a', rows: 9, cols: 6, style: 'warehouse',
      });

      const concRoofMat = markShared(new THREE.MeshStandardMaterial({ color: 0x8e96a0, roughness: 0.78 }));
      const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x454e58, roughness: 0.56, metalness: 0.42 }));
      const pipeMetalMat = markShared(new THREE.MeshStandardMaterial({ color: 0xaeb6be, roughness: 0.46, metalness: 0.45 }));
      const plantConcMat = markShared(new THREE.MeshStandardMaterial({ color: 0xb6b2a6, roughness: 0.84 }));

      // 1. Wangan Office A: Tall warm taupe-brown Tokyo high-rise (Screenshot 1!)
      const officeABody = markShared(new THREE.BoxGeometry(16.0, 62.0, 16.0));
      officeABody.translate(0, 16.0, 0); // -15..+47
      const officeATrimParts = [
        (() => { const p = new THREE.BoxGeometry(16.6, 1.6, 16.6); p.translate(0, 47.8, 0); return p; })(),
        (() => { const ph = new THREE.BoxGeometry(10.8, 4.4, 10.8); ph.translate(0, 50.6, 0); return ph; })(),
      ];
      const officeATrim = mergeGeometries(THREE, officeATrimParts);
      officeATrimParts.forEach((g) => g.dispose());

      // 2. Wangan Office B: Crisp silver-white & blue glass office tower + blue/white Japanese rooftop billboard (Screenshot 6!)
      const officeBBody = markShared(new THREE.BoxGeometry(17.0, 54.0, 15.0));
      officeBBody.translate(0, 12.0, 0); // -15..+39
      const officeBTrimParts = [
        (() => { const p = new THREE.BoxGeometry(17.5, 1.4, 15.5); p.translate(0, 39.7, 0); return p; })(),
        (() => { const s1 = new THREE.BoxGeometry(0.4, 6.2, 0.4); s1.translate(-4.2, 43.2, 5.5); return s1; })(),
        (() => { const s2 = new THREE.BoxGeometry(0.4, 6.2, 0.4); s2.translate(4.2, 43.2, 5.5); return s2; })(),
      ];
      const officeBTrim = mergeGeometries(THREE, officeBTrimParts);
      officeBTrimParts.forEach((g) => g.dispose());
      const jpSignTex = makeHkNeonSignTex(THREE, ['TRAIN SPOT', 'Watanabe · 湾岸'], '#1a5cb8', '#ffffff', '#ffffff', null, 384, 160);
      const officeBSign = markShared(new THREE.BoxGeometry(11.4, 4.6, 0.55));
      officeBSign.translate(0, 43.8, 5.8);

      // 3. Wangan Logistics Warehouse with exterior steel zigzag fire-escape stairs (Screenshot 2!)
      const wareBody = markShared(new THREE.BoxGeometry(18.0, 42.0, 20.0));
      wareBody.translate(0, 7.0, 0); // -14..+28
      const stairParts = [
        (() => { const p = new THREE.BoxGeometry(18.4, 1.2, 20.4); p.translate(0, 28.6, 0); return p; })(),
        (() => { const c1 = new THREE.BoxGeometry(0.28, 26.0, 0.28); c1.translate(-9.4, 13.0, -3.5); return c1; })(),
        (() => { const c2 = new THREE.BoxGeometry(0.28, 26.0, 0.28); c2.translate(-9.4, 13.0, 3.5); return c2; })(),
      ];
      for (let sy = 4; sy <= 24; sy += 4) {
        const fl = new THREE.BoxGeometry(1.4, 0.28, 7.2);
        fl.rotateX(sy % 8 === 0 ? 0.42 : -0.42);
        fl.translate(-9.5, sy, 0);
        stairParts.push(fl);
      }
      const wareTrim = mergeGeometries(THREE, stairParts);
      stairParts.forEach((g) => g.dispose());

      // 4. Yokohane Massive Industrial Exhaust-Pipe Plant (Screenshot 3 signature foreground!)
      const plantBody = markShared(new THREE.BoxGeometry(18.0, 44.0, 22.0));
      plantBody.translate(0, 8.0, 0); // -14..+30
      const pipeParts = [];
      for (const pz of [-6.8, -1.2, 4.6]) {
        // Huge vertical silver-grey cylindrical exhaust stacks hugging the road-facing (-X) concrete wall
        const vPipe = new THREE.CylinderGeometry(1.45, 1.52, 32.0, 10);
        vPipe.translate(-9.6, 15.0, pz);
        pipeParts.push(vPipe);
        // Curved horizontal elbow duct sweeping out & down into the plant base
        const elbow = new THREE.CylinderGeometry(1.35, 1.35, 6.2, 10);
        elbow.rotateZ(Math.PI / 2);
        elbow.translate(-8.2, 10.5 + (pz > 0 ? 5.0 : 0), pz);
        pipeParts.push(elbow);
      }
      // Steel horizontal catwalk balconies across the industrial pipes
      for (const cy of [8.5, 16.5, 24.5]) {
        const walk = new THREE.BoxGeometry(2.8, 0.32, 21.0);
        walk.translate(-10.2, cy, 0);
        pipeParts.push(walk);
      }
      const plantPipes = mergeGeometries(THREE, pipeParts);
      pipeParts.forEach((g) => g.dispose());

      return {
        wanganOfficeA: [
          { geometry: officeABody, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, map: taupeTex, roughness: 0.56, metalness: 0.18 })) },
          { geometry: officeATrim, material: concRoofMat },
        ],
        wanganOfficeB: [
          { geometry: officeBBody, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, map: glassTex, roughness: 0.38, metalness: 0.28 })) },
          { geometry: officeBTrim, material: steelMat },
          { geometry: officeBSign, material: markShared(new THREE.MeshBasicMaterial({ map: jpSignTex })) },
        ],
        wanganWarehouse: [
          { geometry: wareBody, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, map: wareTex, roughness: 0.78, metalness: 0.12 })) },
          { geometry: wareTrim, material: steelMat },
        ],
        wanganIndustrialPipes: [
          { geometry: plantBody, material: plantConcMat },
          { geometry: plantPipes, material: pipeMetalMat },
        ],
      };
    })(),

    // --- 20. Harbor Tunnel (Undersea): High-Clearance Arched Ring (28u inner width x 12.6u crown height x 10.8u depth) ---
    tunnelRing: (() => {
      const innerHalfW = 14.0;
      const outerHalfW = 16.4;
      const wallH = 6.6;
      const crownY = 11.4;
      const outerCrownY = 13.6;
      const depth = 10.6;

      // C1 Kasumigaseki urban box-arch tunnel shell cross-section
      const shape = new THREE.Shape();
      shape.moveTo(-outerHalfW, -12.0);
      shape.lineTo(-outerHalfW, wallH + 2.4);
      shape.quadraticCurveTo(-outerHalfW, outerCrownY, -7.0, outerCrownY);
      shape.lineTo(7.0, outerCrownY);
      shape.quadraticCurveTo(outerHalfW, outerCrownY, outerHalfW, wallH + 2.4);
      shape.lineTo(outerHalfW, -12.0);
      shape.lineTo(innerHalfW, -12.0);
      shape.lineTo(innerHalfW, wallH);
      shape.quadraticCurveTo(innerHalfW, crownY, 7.6, crownY);
      shape.lineTo(-7.6, crownY);
      shape.quadraticCurveTo(-innerHalfW, crownY, -innerHalfW, wallH);
      shape.lineTo(-innerHalfW, -12.0);
      shape.closePath();

      const shellGeo = markShared(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }));
      shellGeo.translate(0, 0, -depth / 2);

      // Transverse structural concrete ceiling ribs & vertical wall pilasters for intense 300km/h speed rhythm!
      const ribParts = [
        (() => { const topRib = new THREE.BoxGeometry(20.5, 0.65, 0.72); topRib.translate(0, crownY - 0.30, 0); return topRib; })(),
        (() => { const pL = new THREE.BoxGeometry(0.55, wallH + 1.2, 0.68); pL.translate(-innerHalfW + 0.25, wallH * 0.5 + 0.4, 0); return pL; })(),
        (() => { const pR = new THREE.BoxGeometry(0.55, wallH + 1.2, 0.68); pR.translate(innerHalfW - 0.25, wallH * 0.5 + 0.4, 0); return pR; })(),
        // Raised concrete inspection walkways along both walls
        (() => { const cL = new THREE.BoxGeometry(1.55, 0.78, depth); cL.translate(-innerHalfW + 0.78, 0.39, 0); return cL; })(),
        (() => { const cR = new THREE.BoxGeometry(1.55, 0.78, depth); cR.translate(innerHalfW - 0.78, 0.39, 0); return cR; })(),
        // Continuous steel guardrail along tunnel walkway edge
        (() => { const gL = new THREE.BoxGeometry(0.18, 0.42, depth); gL.translate(-innerHalfW + 1.48, 0.96, 0); return gL; })(),
        (() => { const gR = new THREE.BoxGeometry(0.18, 0.42, depth); gR.translate(innerHalfW - 1.48, 0.96, 0); return gR; })(),
      ];
      const ribGeo = mergeGeometries(THREE, ribParts);
      ribParts.forEach((g) => g.dispose());

      // Clean glossy off-white ceramic tile lower tunnel dado (NO repeating EXIT box spam!)
      const tileParts = [
        (() => { const tL = new THREE.BoxGeometry(0.18, 4.6, depth); tL.translate(-innerHalfW + 0.08, 3.1, 0); return tL; })(),
        (() => { const tR = new THREE.BoxGeometry(0.18, 4.6, depth); tR.translate(innerHalfW - 0.08, 3.1, 0); return tR; })(),
      ];
      const tileGeo = mergeGeometries(THREE, tileParts);
      tileParts.forEach((g) => g.dispose());

      // Discrete twin angled Kasumigaseki warm-orange sodium ceiling luminaire housings (rhythmic light pools!)
      const sodiumParts = [
        (() => { const fL = new THREE.BoxGeometry(0.92, 0.22, 4.4); fL.rotateZ(0.22); fL.translate(-7.8, crownY - 0.92, -2.1); return fL; })(),
        (() => { const fR = new THREE.BoxGeometry(0.92, 0.22, 4.4); fR.rotateZ(-0.22); fR.translate(7.8, crownY - 0.92, -2.1); return fR; })(),
        // Bright reflective amber delineator reflector bars along both tunnel curbs
        (() => { const dL = new THREE.BoxGeometry(0.16, 0.24, 1.4); dL.translate(-innerHalfW + 1.56, 0.98, 0); return dL; })(),
        (() => { const dR = new THREE.BoxGeometry(0.16, 0.24, 1.4); dR.translate(innerHalfW - 1.56, 0.98, 0); return dR; })(),
      ];
      const sodiumGeo = mergeGeometries(THREE, sodiumParts);
      sodiumParts.forEach((g) => g.dispose());

      // Crisp discrete cool-white center-ceiling LED bar segments
      const whiteParts = [
        (() => { const wC = new THREE.BoxGeometry(0.55, 0.16, 3.8); wC.translate(0, crownY - 0.16, 2.2); return wC; })(),
      ];
      const whiteGeo = mergeGeometries(THREE, whiteParts);
      whiteParts.forEach((g) => g.dispose());

      // Subtle additive warm ceiling halo cones under each sodium fixture
      const h1 = new THREE.PlaneGeometry(5.6, 5.6); h1.translate(-7.8, crownY - 1.0, -2.1);
      const h2 = new THREE.PlaneGeometry(5.6, 5.6); h2.translate(7.8, crownY - 1.0, -2.1);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();

      return [
        { geometry: shellGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2c323d, roughness: 0.90, metalness: 0.10 })) },
        { geometry: ribGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x4b5360, roughness: 0.84, metalness: 0.14 })) },
        { geometry: tileGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xc9d0d6, roughness: 0.42, metalness: 0.12 })) },
        { geometry: sodiumGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffa638 })) },
        { geometry: whiteGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xebf8ff })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff9228,
            map: textures.glow,
            transparent: true,
            opacity: 0.42,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // --- 21. Tokyo Port (Night -> Dawn): Giant 2.6x STS Gantry Cranes (Standard + Hoisting), Containers & Harbor Light Masts ---
    portGantryCrane: (() => {
      // Massive ~42u tall STS portal crane (x legs at ±9.5, z legs at ±11.0 -> spacious bay underneath for container stacks!)
      // Rear land-side boom stops at x = -14.5 (safely clear of highway guardrail); sea-side boom extends to x = +62 over docked freighters!
      const buildCraneLayers = (withHoist = false) => {
        const redParts = [
          // Deep -16 buried dockside pier footings
          (() => { const f1 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f1.translate(-9.5, -8.0, -11.0); return f1; })(),
          (() => { const f2 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f2.translate(9.5, -8.0, -11.0); return f2; })(),
          (() => { const f3 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f3.translate(-9.5, -8.0, 11.0); return f3; })(),
          (() => { const f4 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f4.translate(9.5, -8.0, 11.0); return f4; })(),
          // Rail bogie sills running along Z
          (() => { const b1 = new THREE.BoxGeometry(2.4, 2.2, 25.0); b1.translate(-9.5, 1.1, 0); return b1; })(),
          (() => { const b2 = new THREE.BoxGeometry(2.4, 2.2, 25.0); b2.translate(9.5, 1.1, 0); return b2; })(),
          // Lower red A-frame portal legs (y = 2..20)
          (() => { const l1 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l1.translate(-9.5, 11.5, -11.0); return l1; })(),
          (() => { const l2 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l2.translate(9.5, 11.5, -11.0); return l2; })(),
          (() => { const l3 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l3.translate(-9.5, 11.5, 11.0); return l3; })(),
          (() => { const l4 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l4.translate(9.5, 11.5, 11.0); return l4; })(),
          // Upper red leg sections (y = 33..43)
          (() => { const u1 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u1.translate(-9.5, 38.0, -11.0); return u1; })(),
          (() => { const u2 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u2.translate(9.5, 38.0, -11.0); return u2; })(),
          (() => { const u3 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u3.translate(-9.5, 38.0, 11.0); return u3; })(),
          (() => { const u4 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u4.translate(9.5, 38.0, 11.0); return u4; })(),
          // Upper portal tie beams & massive 76.5m horizontal sea-side boom girder (x = -14.5 to +62.0)
          (() => { const top = new THREE.BoxGeometry(22.0, 2.4, 24.4); top.translate(0, 42.5, 0); return top; })(),
          (() => { const boom = new THREE.BoxGeometry(76.5, 3.0, 4.4); boom.translate(23.75, 36.8, 0); return boom; })(),
          // Tall A-frame apex mast + stay-rod forestay/backstay cables
          (() => { const p1 = new THREE.BoxGeometry(2.4, 15.0, 2.2); p1.translate(3.0, 50.0, -9.2); return p1; })(),
          (() => { const p2 = new THREE.BoxGeometry(2.4, 15.0, 2.2); p2.translate(3.0, 50.0, 9.2); return p2; })(),
          (() => { const cap = new THREE.BoxGeometry(3.4, 2.2, 21.0); cap.translate(3.0, 57.2, 0); return cap; })(),
          // Diagonal sea-side boom forestay tension bars
          (() => { const fs = new THREE.BoxGeometry(49.0, 0.75, 0.75); fs.rotateZ(-0.37); fs.translate(25.5, 47.6, -2.6); return fs; })(),
          (() => { const fs2 = new THREE.BoxGeometry(49.0, 0.75, 0.75); fs2.rotateZ(-0.37); fs2.translate(25.5, 47.6, 2.6); return fs2; })(),
        ];
        const whiteParts = [
          // Iconic white middle portal leg bands (y = 21..32.5)
          (() => { const w1 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w1.translate(-9.5, 27.0, -11.0); return w1; })(),
          (() => { const w2 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w2.translate(9.5, 27.0, -11.0); return w2; })(),
          (() => { const w3 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w3.translate(-9.5, 27.0, 11.0); return w3; })(),
          (() => { const w4 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w4.translate(9.5, 27.0, 11.0); return w4; })(),
          // Diagonal portal X-bracing on both sides (leaving center bay clear for containers!)
          (() => { const d1 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d1.rotateZ(0.45); d1.translate(0, 22.0, -11.0); return d1; })(),
          (() => { const d2 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d2.rotateZ(-0.45); d2.translate(0, 22.0, -11.0); return d2; })(),
          (() => { const d3 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d3.rotateZ(0.45); d3.translate(0, 22.0, 11.0); return d3; })(),
          (() => { const d4 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d4.rotateZ(-0.45); d4.translate(0, 22.0, 11.0); return d4; })(),
          // Upper machinery house & operator trolley cab
          (() => { const mh = new THREE.BoxGeometry(12.0, 5.2, 10.5); mh.translate(-2.0, 46.2, 0); return mh; })(),
          (() => { const cab = new THREE.BoxGeometry(5.6, 3.2, 4.0); cab.translate(withHoist ? 34.0 : 22.0, 33.4, 0); return cab; })(),
          // White boom tip warning stripe
          (() => { const tip = new THREE.BoxGeometry(10.0, 3.1, 4.5); tip.translate(57.0, 36.8, 0); return tip; })(),
        ];

        const redGeo = mergeGeometries(THREE, redParts);
        const whiteGeo = mergeGeometries(THREE, whiteParts);
        [...redParts, ...whiteParts].forEach((g) => g.dispose());

        const beaconGeo = markShared(new THREE.SphereGeometry(0.9, 8, 6));
        beaconGeo.translate(3.0, 59.0, 0);
        const bh1 = new THREE.PlaneGeometry(8.5, 8.5); bh1.translate(3.0, 59.0, 0);
        const bh2 = new THREE.PlaneGeometry(8.5, 8.5); bh2.rotateY(Math.PI / 2); bh2.translate(3.0, 59.0, 0);
        const haloGeo = mergeGeometries(THREE, [bh1, bh2]);
        bh1.dispose(); bh2.dispose();

        const layers = [
          { geometry: redGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xd93025, roughness: 0.52, metalness: 0.34 })), castShadow: true },
          { geometry: whiteGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.48, metalness: 0.24 })), castShadow: true },
          { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2222 })) },
          {
            geometry: haloGeo,
            material: markShared(new THREE.MeshBasicMaterial({
              color: 0xff2424,
              map: textures.glow,
              transparent: true,
              opacity: 0.82,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide,
            })),
          },
        ];

        if (withHoist) {
          // Vertical steel hoist cables + spreader frame + brightly colored container suspended mid-air over freighter!
          const cableParts = [
            (() => { const c1 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c1.translate(32.2, 24.5, -5.2); return c1; })(),
            (() => { const c2 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c2.translate(35.8, 24.5, -5.2); return c2; })(),
            (() => { const c3 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c3.translate(32.2, 24.5, 5.2); return c3; })(),
            (() => { const c4 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c4.translate(35.8, 24.5, 5.2); return c4; })(),
            (() => { const sp = new THREE.BoxGeometry(3.4, 0.7, 12.2); sp.translate(34.0, 17.1, 0); return sp; })(),
          ];
          const cableGeo = mergeGeometries(THREE, cableParts);
          cableParts.forEach((g) => g.dispose());
          const boxGeo = markShared(new THREE.BoxGeometry(3.0, 3.1, 12.2));
          boxGeo.translate(34.0, 15.2, 0);
          layers.push(
            { geometry: cableGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.72, roughness: 0.35 })) },
            {
              geometry: boxGeo,
              material: markShared(new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.shippingContainer || null,
                roughness: 0.62,
                metalness: 0.24,
              })),
              useInstanceColor: true,
            }
          );
        }
        return layers;
      };
      return buildCraneLayers(false);
    })(),

    portGantryCraneHoist: (() => {
      // Reuse identical giant STS crane structure with suspended trolley + cables + mid-air container
      const redParts = [
        (() => { const f1 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f1.translate(-9.5, -8.0, -11.0); return f1; })(),
        (() => { const f2 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f2.translate(9.5, -8.0, -11.0); return f2; })(),
        (() => { const f3 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f3.translate(-9.5, -8.0, 11.0); return f3; })(),
        (() => { const f4 = new THREE.BoxGeometry(2.8, 16.0, 2.8); f4.translate(9.5, -8.0, 11.0); return f4; })(),
        (() => { const b1 = new THREE.BoxGeometry(2.4, 2.2, 25.0); b1.translate(-9.5, 1.1, 0); return b1; })(),
        (() => { const b2 = new THREE.BoxGeometry(2.4, 2.2, 25.0); b2.translate(9.5, 1.1, 0); return b2; })(),
        (() => { const l1 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l1.translate(-9.5, 11.5, -11.0); return l1; })(),
        (() => { const l2 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l2.translate(9.5, 11.5, -11.0); return l2; })(),
        (() => { const l3 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l3.translate(-9.5, 11.5, 11.0); return l3; })(),
        (() => { const l4 = new THREE.BoxGeometry(2.0, 19.0, 2.0); l4.translate(9.5, 11.5, 11.0); return l4; })(),
        (() => { const u1 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u1.translate(-9.5, 38.0, -11.0); return u1; })(),
        (() => { const u2 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u2.translate(9.5, 38.0, -11.0); return u2; })(),
        (() => { const u3 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u3.translate(-9.5, 38.0, 11.0); return u3; })(),
        (() => { const u4 = new THREE.BoxGeometry(1.9, 11.0, 1.9); u4.translate(9.5, 38.0, 11.0); return u4; })(),
        (() => { const top = new THREE.BoxGeometry(22.0, 2.4, 24.4); top.translate(0, 42.5, 0); return top; })(),
        (() => { const boom = new THREE.BoxGeometry(76.5, 3.0, 4.4); boom.translate(23.75, 36.8, 0); return boom; })(),
        (() => { const p1 = new THREE.BoxGeometry(2.4, 15.0, 2.2); p1.translate(3.0, 50.0, -9.2); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(2.4, 15.0, 2.2); p2.translate(3.0, 50.0, 9.2); return p2; })(),
        (() => { const cap = new THREE.BoxGeometry(3.4, 2.2, 21.0); cap.translate(3.0, 57.2, 0); return cap; })(),
        (() => { const fs = new THREE.BoxGeometry(49.0, 0.75, 0.75); fs.rotateZ(-0.37); fs.translate(25.5, 47.6, -2.6); return fs; })(),
        (() => { const fs2 = new THREE.BoxGeometry(49.0, 0.75, 0.75); fs2.rotateZ(-0.37); fs2.translate(25.5, 47.6, 2.6); return fs2; })(),
      ];
      const whiteParts = [
        (() => { const w1 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w1.translate(-9.5, 27.0, -11.0); return w1; })(),
        (() => { const w2 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w2.translate(9.5, 27.0, -11.0); return w2; })(),
        (() => { const w3 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w3.translate(-9.5, 27.0, 11.0); return w3; })(),
        (() => { const w4 = new THREE.BoxGeometry(2.05, 12.0, 2.05); w4.translate(9.5, 27.0, 11.0); return w4; })(),
        (() => { const d1 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d1.rotateZ(0.45); d1.translate(0, 22.0, -11.0); return d1; })(),
        (() => { const d2 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d2.rotateZ(-0.45); d2.translate(0, 22.0, -11.0); return d2; })(),
        (() => { const d3 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d3.rotateZ(0.45); d3.translate(0, 22.0, 11.0); return d3; })(),
        (() => { const d4 = new THREE.BoxGeometry(22.0, 1.1, 1.1); d4.rotateZ(-0.45); d4.translate(0, 22.0, 11.0); return d4; })(),
        (() => { const mh = new THREE.BoxGeometry(12.0, 5.2, 10.5); mh.translate(-2.0, 46.2, 0); return mh; })(),
        (() => { const cab = new THREE.BoxGeometry(5.6, 3.2, 4.0); cab.translate(34.0, 33.4, 0); return cab; })(),
        (() => { const tip = new THREE.BoxGeometry(10.0, 3.1, 4.5); tip.translate(57.0, 36.8, 0); return tip; })(),
      ];
      const cableParts = [
        (() => { const c1 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c1.translate(32.2, 24.5, -5.2); return c1; })(),
        (() => { const c2 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c2.translate(35.8, 24.5, -5.2); return c2; })(),
        (() => { const c3 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c3.translate(32.2, 24.5, 5.2); return c3; })(),
        (() => { const c4 = new THREE.CylinderGeometry(0.14, 0.14, 15.0, 5); c4.translate(35.8, 24.5, 5.2); return c4; })(),
        (() => { const sp = new THREE.BoxGeometry(3.4, 0.7, 12.2); sp.translate(34.0, 17.1, 0); return sp; })(),
      ];
      const redGeo = mergeGeometries(THREE, redParts);
      const whiteGeo = mergeGeometries(THREE, whiteParts);
      const cableGeo = mergeGeometries(THREE, cableParts);
      [...redParts, ...whiteParts, ...cableParts].forEach((g) => g.dispose());
      const boxGeo = markShared(new THREE.BoxGeometry(3.0, 3.1, 12.2));
      boxGeo.translate(34.0, 15.2, 0);
      const beaconGeo = markShared(new THREE.SphereGeometry(0.9, 8, 6));
      beaconGeo.translate(3.0, 59.0, 0);
      const bh1 = new THREE.PlaneGeometry(8.5, 8.5); bh1.translate(3.0, 59.0, 0);
      const bh2 = new THREE.PlaneGeometry(8.5, 8.5); bh2.rotateY(Math.PI / 2); bh2.translate(3.0, 59.0, 0);
      const haloGeo = mergeGeometries(THREE, [bh1, bh2]);
      bh1.dispose(); bh2.dispose();
      return [
        { geometry: redGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xd93025, roughness: 0.52, metalness: 0.34 })), castShadow: true },
        { geometry: whiteGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.48, metalness: 0.24 })), castShadow: true },
        { geometry: cableGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.72, roughness: 0.35 })) },
        {
          geometry: boxGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: textures.shippingContainer || null,
            roughness: 0.62,
            metalness: 0.24,
          })),
          useInstanceColor: true,
        },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2222 })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff2424,
            map: textures.glow,
            transparent: true,
            opacity: 0.82,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    shippingContainerStack: (() => {
      const cParts = [
        (() => { const a = new THREE.BoxGeometry(11.8, 2.8, 2.6); a.translate(0, 1.4, -1.5); return a; })(),
        (() => { const b = new THREE.BoxGeometry(11.8, 2.8, 2.6); b.translate(0, 1.4, 1.5); return b; })(),
        (() => { const c = new THREE.BoxGeometry(11.8, 2.8, 2.6); c.translate(0.4, 4.2, -1.5); return c; })(),
        (() => { const d = new THREE.BoxGeometry(11.8, 2.8, 2.6); d.translate(-0.3, 4.2, 1.5); return d; })(),
        (() => { const e = new THREE.BoxGeometry(11.8, 2.8, 2.6); e.translate(0.2, 7.0, 0.0); return e; })(),
      ];
      const contGeo = mergeGeometries(THREE, cParts);
      cParts.forEach((g) => g.dispose());
      const skirtGeo = markShared(new THREE.BoxGeometry(12.4, 14.0, 6.2));
      skirtGeo.translate(0, -7.0, 0);
      return [
        {
          geometry: contGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: textures.shippingContainer || null,
            roughness: 0.68,
            metalness: 0.28,
          })),
          castShadow: true,
          receiveShadow: true,
          useInstanceColor: true,
        },
        { geometry: skirtGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.92 })) },
      ];
    })(),

    portLightMast: (() => {
      const mParts = [
        (() => { const f = new THREE.CylinderGeometry(0.45, 0.55, 14.0, 8); f.translate(0, -7.0, 0); return f; })(),
        (() => { const p = new THREE.CylinderGeometry(0.20, 0.36, 18.0, 8); p.translate(0, 9.0, 0); return p; })(),
        (() => { const bar = new THREE.BoxGeometry(3.8, 0.45, 0.55); bar.translate(0, 18.0, 0); return bar; })(),
      ];
      const mastGeo = mergeGeometries(THREE, mParts);
      mParts.forEach((g) => g.dispose());
      const lampGeo = markShared(new THREE.BoxGeometry(3.4, 0.55, 0.65));
      lampGeo.translate(0, 17.8, 0);
      const h1 = new THREE.PlaneGeometry(8.5, 8.5); h1.translate(0, 17.8, 0);
      const h2 = new THREE.PlaneGeometry(8.5, 8.5); h2.rotateY(Math.PI / 2); h2.translate(0, 17.8, 0);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: mastGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x687282, metalness: 0.62, roughness: 0.42 })) },
        { geometry: lampGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xfff0cc })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffd280,
            map: textures.glow,
            transparent: true,
            opacity: 0.65,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // --- 22. Daikoku PA: Instanced 90s JDM Car Meet Fleet, Rest Building, Sodium Floodlights & Apron Slab ---
    jdmMeetSupercar: (() => {
      // Wide wedge mid-engine 90s JDM supercar silhouette (NSX-inspired) with glowing parked headlights & taillights
      const bodyParts = [
        (() => { const b = new THREE.BoxGeometry(1.94, 0.50, 4.35); b.translate(0, 0.44, 0); return b; })(),
        (() => { const n = new THREE.BoxGeometry(1.88, 0.24, 1.10); n.rotateX(0.16); n.translate(0, 0.56, -1.62); return n; })(),
        (() => { const w = new THREE.BoxGeometry(1.88, 0.08, 0.24); w.translate(0, 0.80, 1.98); return w; })(),
      ];
      const glassParts = [
        (() => { const c = new THREE.BoxGeometry(1.42, 0.40, 1.75); c.translate(0, 0.84, -0.10); return c; })(),
      ];
      const wheelParts = [];
      for (const [wx, wz] of [[-0.94, -1.28], [0.94, -1.28], [-0.96, 1.24], [0.96, 1.24]]) {
        const t = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 8);
        t.rotateZ(Math.PI / 2);
        t.translate(wx, 0.32, wz);
        wheelParts.push(t);
      }
      const headParts = [
        (() => { const hl = new THREE.BoxGeometry(0.38, 0.11, 0.08); hl.translate(-0.62, 0.48, -2.18); return hl; })(),
        (() => { const hr = new THREE.BoxGeometry(0.38, 0.11, 0.08); hr.translate(0.62, 0.48, -2.18); return hr; })(),
      ];
      const tailGeo = markShared(new THREE.BoxGeometry(1.74, 0.12, 0.08));
      tailGeo.translate(0, 0.54, 2.18);
      const bodyGeo = mergeGeometries(THREE, bodyParts);
      const glassGeo = mergeGeometries(THREE, glassParts);
      const wheelGeo = mergeGeometries(THREE, wheelParts);
      const headGeo = mergeGeometries(THREE, headParts);
      [...bodyParts, ...glassParts, ...wheelParts, ...headParts].forEach((g) => g.dispose());
      return [
        { geometry: bodyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.52 })), castShadow: true, useInstanceColor: true },
        { geometry: glassGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x0e1828, roughness: 0.12, metalness: 0.35 })) },
        { geometry: wheelGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x191c22, roughness: 0.88 })) },
        { geometry: headGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffe6a8 })) },
        { geometry: tailGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })) },
      ];
    })(),

    jdmMeetCoupe: (() => {
      // Classic 90s twin-turbo JDM coupe with rear wing (Skyline GT-R / Supra / RX-7 inspired) + amber parking lights & quad taillights
      const bodyParts = [
        (() => { const b = new THREE.BoxGeometry(1.86, 0.58, 4.48); b.translate(0, 0.48, 0); return b; })(),
        (() => { const r = new THREE.BoxGeometry(1.46, 0.08, 1.55); r.translate(0, 1.18, 0.08); return r; })(),
        (() => { const u1 = new THREE.BoxGeometry(0.08, 0.30, 0.22); u1.translate(-0.76, 0.90, 2.00); return u1; })(),
        (() => { const u2 = new THREE.BoxGeometry(0.08, 0.30, 0.22); u2.translate(0.76, 0.90, 2.00); return u2; })(),
        (() => { const wing = new THREE.BoxGeometry(1.76, 0.07, 0.28); wing.translate(0, 1.05, 2.02); return wing; })(),
      ];
      const glassParts = [
        (() => { const g = new THREE.BoxGeometry(1.44, 0.44, 1.85); g.translate(0, 0.96, 0.06); return g; })(),
      ];
      const wheelParts = [];
      for (const [wx, wz] of [[-0.90, -1.32], [0.90, -1.32], [-0.90, 1.32], [0.90, 1.32]]) {
        const t = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 8);
        t.rotateZ(Math.PI / 2);
        t.translate(wx, 0.32, wz);
        wheelParts.push(t);
      }
      const headParts = [
        (() => { const hl = new THREE.BoxGeometry(0.42, 0.14, 0.08); hl.translate(-0.62, 0.56, -2.25); return hl; })(),
        (() => { const hr = new THREE.BoxGeometry(0.42, 0.14, 0.08); hr.translate(0.62, 0.56, -2.25); return hr; })(),
      ];
      const tailParts = [
        (() => { const tl = new THREE.BoxGeometry(0.46, 0.14, 0.08); tl.translate(-0.56, 0.60, 2.25); return tl; })(),
        (() => { const tr = new THREE.BoxGeometry(0.46, 0.14, 0.08); tr.translate(0.56, 0.60, 2.25); return tr; })(),
      ];
      const bodyGeo = mergeGeometries(THREE, bodyParts);
      const glassGeo = mergeGeometries(THREE, glassParts);
      const wheelGeo = mergeGeometries(THREE, wheelParts);
      const headGeo = mergeGeometries(THREE, headParts);
      const tailGeo = mergeGeometries(THREE, tailParts);
      [...bodyParts, ...glassParts, ...wheelParts, ...headParts, ...tailParts].forEach((g) => g.dispose());
      return [
        { geometry: bodyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26, metalness: 0.48 })), castShadow: true, useInstanceColor: true },
        { geometry: glassGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x0f1a2c, roughness: 0.14, metalness: 0.32 })) },
        { geometry: wheelGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x191c22, roughness: 0.88 })) },
        { geometry: headGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffcc68 })) },
        { geometry: tailGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })) },
      ];
    })(),

    daikokuRestBuilding: (() => {
      // Modern Daikoku PA rest-area building with glowing convenience-store/vending glass facade, 大黒PA roof sign & -14 buried skirt
      const mainParts = [
        (() => { const s = new THREE.BoxGeometry(32.0, 14.0, 15.0); s.translate(0, -7.0, 0); return s; })(),
        (() => { const b = new THREE.BoxGeometry(31.0, 6.2, 14.0); b.translate(0, 3.1, 0); return b; })(),
        (() => { const roof = new THREE.BoxGeometry(35.0, 1.0, 18.0); roof.translate(0, 6.6, 0.8); return roof; })(),
      ];
      const bodyGeo = mergeGeometries(THREE, mainParts);
      mainParts.forEach((g) => g.dispose());
      const facadeGeo = markShared(new THREE.PlaneGeometry(29.0, 5.2));
      facadeGeo.translate(0, 2.8, 7.06);
      const facadeBack = markShared(new THREE.PlaneGeometry(29.0, 5.2));
      facadeBack.rotateY(Math.PI);
      facadeBack.translate(0, 2.8, -7.06);
      const signGeo = markShared(new THREE.BoxGeometry(12.0, 2.8, 0.55));
      signGeo.translate(0, 8.5, 7.6);
      const facadeMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.daikokuRestFacade || null,
        emissive: 0xffffff,
        emissiveMap: textures.daikokuRestFacadeEmissive || null,
        emissiveIntensity: 1.45,
        roughness: 0.35,
      }));
      const signMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.daikokuRestSign || null,
        emissive: 0xffffff,
        emissiveMap: textures.daikokuRestSignEmissive || null,
        emissiveIntensity: 1.35,
        roughness: 0.38,
      }));
      return [
        { geometry: bodyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.78, metalness: 0.16 })), castShadow: true, receiveShadow: true },
        { geometry: facadeGeo, material: facadeMat },
        { geometry: facadeBack, material: facadeMat },
        { geometry: signGeo, material: signMat },
      ];
    })(),

    daikokuFloodlight: (() => {
      // Tall parking-lot sodium floodlight pole with twin fixture heads & -14 buried footing
      const mParts = [
        (() => { const f = new THREE.CylinderGeometry(0.32, 0.42, 14.0, 7); f.translate(0, -7.0, 0); return f; })(),
        (() => { const p = new THREE.CylinderGeometry(0.16, 0.28, 15.5, 8); p.translate(0, 7.75, 0); return p; })(),
        (() => { const bar = new THREE.BoxGeometry(3.2, 0.35, 0.45); bar.translate(0, 15.6, 0); return bar; })(),
      ];
      const poleGeo = mergeGeometries(THREE, mParts);
      mParts.forEach((g) => g.dispose());
      const lampGeo = markShared(new THREE.BoxGeometry(2.8, 0.48, 0.58));
      lampGeo.translate(0, 15.4, 0);
      const h1 = new THREE.PlaneGeometry(7.8, 7.8); h1.translate(0, 15.4, 0);
      const h2 = new THREE.PlaneGeometry(7.8, 7.8); h2.rotateY(Math.PI / 2); h2.translate(0, 15.4, 0);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x626c7c, metalness: 0.62, roughness: 0.40 })) },
        { geometry: lampGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffd088 })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffa842,
            map: textures.glow,
            transparent: true,
            opacity: 0.64,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    daikokuApronSlab: (() => {
      // Wide solid dark concrete parking apron slab with painted white parking bays & -14 buried skirt
      const topGeo = markShared(new THREE.BoxGeometry(34.0, 0.32, 48.0));
      topGeo.translate(0, -0.18, 0);
      const skirtGeo = markShared(new THREE.BoxGeometry(34.0, 14.0, 48.0));
      skirtGeo.translate(0, -7.34, 0);
      return [
        {
          geometry: topGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: textures.daikokuApron || null,
            roughness: 0.88,
            metalness: 0.06,
          })),
          receiveShadow: true,
        },
        { geometry: skirtGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.94 })) },
      ];
    })(),

    // --- 23. Tokyo Tower (Shiba Park): Chevron Curve Barriers, Acoustic Wall, Park Trees & Glass Towers ---
    shibaChevronBarrierLeft: (() => {
      const baseParts = [
        // Deep -14 buried concrete skirt
        (() => { const s = new THREE.BoxGeometry(1.5, 14.0, 10.4); s.translate(0, -7.0, 0); return s; })(),
        // Lower concrete jersey curb
        (() => { const j = new THREE.BoxGeometry(1.0, 0.72, 10.4); j.translate(0, 0.36, 0); return j; })(),
        // Tall gray ribbed acoustic sound-barrier wall behind the chevron face (outer -X side)
        (() => { const w = new THREE.BoxGeometry(0.36, 2.55, 10.4); w.translate(-0.42, 1.98, 0); return w; })(),
        // Vertical steel H-posts
        (() => { const p1 = new THREE.BoxGeometry(0.5, 3.15, 0.28); p1.translate(-0.42, 1.68, -2.6); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(0.5, 3.15, 0.28); p2.translate(-0.42, 1.68, 2.6); return p2; })(),
      ];
      const baseGeo = mergeGeometries(THREE, baseParts);
      baseParts.forEach((g) => g.dispose());
      const chevGeo = markShared(new THREE.PlaneGeometry(10.35, 1.02));
      chevGeo.rotateY(Math.PI / 2); // faces +X (toward road from left barrier)
      chevGeo.translate(0.52, 1.18, 0);
      const chevTex = textures.chevronBarrierLeft || null;
      return [
        { geometry: baseGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.86, metalness: 0.16 })), receiveShadow: true },
        {
          geometry: chevGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: chevTex,
            emissive: 0xffffff,
            emissiveMap: chevTex?.userData?.emissiveMap || null,
            emissiveIntensity: 0.62,
            roughness: 0.36,
          })),
        },
      ];
    })(),

    shibaChevronBarrierRight: (() => {
      const baseParts = [
        // Deep -14 buried concrete skirt
        (() => { const s = new THREE.BoxGeometry(1.5, 14.0, 10.4); s.translate(0, -7.0, 0); return s; })(),
        (() => { const j = new THREE.BoxGeometry(1.0, 0.72, 10.4); j.translate(0, 0.36, 0); return j; })(),
        // Tall gray ribbed acoustic sound-barrier wall behind the chevron face (outer +X side)
        (() => { const w = new THREE.BoxGeometry(0.36, 2.55, 10.4); w.translate(0.42, 1.98, 0); return w; })(),
        (() => { const p1 = new THREE.BoxGeometry(0.5, 3.15, 0.28); p1.translate(0.42, 1.68, -2.6); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(0.5, 3.15, 0.28); p2.translate(0.42, 1.68, 2.6); return p2; })(),
      ];
      const baseGeo = mergeGeometries(THREE, baseParts);
      baseParts.forEach((g) => g.dispose());
      const chevGeo = markShared(new THREE.PlaneGeometry(10.35, 1.02));
      chevGeo.rotateY(-Math.PI / 2); // faces -X (toward road from right barrier)
      chevGeo.translate(-0.52, 1.18, 0);
      const chevTex = textures.chevronBarrierRight || null;
      return [
        { geometry: baseGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.86, metalness: 0.16 })), receiveShadow: true },
        {
          geometry: chevGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: chevTex,
            emissive: 0xffffff,
            emissiveMap: chevTex?.userData?.emissiveMap || null,
            emissiveIntensity: 0.62,
            roughness: 0.36,
          })),
        },
      ];
    })(),

    shibaParkTree: (() => {
      // Realistic Weeping-Fig (Ficus benjamina) broad-leaf street/hillside tree:
      // Slender pale-grey/brown multi-stemmed trunk + branching limbs + lush alpha-cutout leafy canopy cards!
      const makeLeafCardTex = (variant = 0) => {
        const cv = document.createElement('canvas');
        cv.width = 256;
        cv.height = 256;
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, 256, 256);
        const palettes = [
          ['#1f4722', '#2c622c', '#3f7e34', '#589b3b', '#76b848'],
          ['#244d24', '#336b2f', '#4b8a36', '#68a840', '#8ac44e'],
        ];
        const pal = palettes[variant % palettes.length];
        // Seeded pseudo-random for consistent crisp foliage
        let seed = 1337 + variant * 919;
        const rnd = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        // Draw ~220 overlapping teardrop leaves forming a full organic leafy crown cluster
        for (let i = 0; i < 220; i++) {
          const ang = rnd() * Math.PI * 2;
          const rad = Math.pow(rnd(), 0.58) * 96;
          const lx = 128 + Math.cos(ang) * rad * 1.06;
          const ly = 132 + Math.sin(ang) * rad * 0.96 - (rad < 50 ? 6 : 0);
          const lr = 7 + rnd() * 11;
          const lw = lr * (0.48 + rnd() * 0.28);
          const rot = rnd() * Math.PI * 2;
          const litBias = (1 - (ly / 256)) * 0.65 + rnd() * 0.55;
          const pi = Math.min(pal.length - 1, Math.max(0, Math.floor(litBias * pal.length)));
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(rot);
          ctx.fillStyle = pal[pi];
          ctx.beginPath();
          ctx.moveTo(0, -lr);
          ctx.quadraticCurveTo(lw, -lr * 0.1, 0, lr * 0.72);
          ctx.quadraticCurveTo(-lw, -lr * 0.1, 0, -lr);
          ctx.fill();
          ctx.restore();
        }
        const tex = new THREE.CanvasTexture(cv);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return markShared(tex);
      };

      const leafTexDark = makeLeafCardTex(0);
      const leafTexBright = makeLeafCardTex(1);

      // Slender pale-grey/bark trunk extending deep underground (-14m) with natural upright fork branches
      const trunkParts = [
        (() => { const t = new THREE.CylinderGeometry(0.24, 0.42, 18.6, 8); t.translate(0, -4.9, 0); return t; })(),
        (() => { const b1 = new THREE.CylinderGeometry(0.11, 0.20, 4.2, 6); b1.rotateZ(0.36); b1.translate(0.75, 5.1, 0.18); return b1; })(),
        (() => { const b2 = new THREE.CylinderGeometry(0.11, 0.19, 4.0, 6); b2.rotateZ(-0.34); b2.translate(-0.72, 5.0, -0.22); return b2; })(),
        (() => { const b3 = new THREE.CylinderGeometry(0.09, 0.17, 3.6, 6); b3.rotateX(0.35); b3.translate(-0.18, 4.9, 0.68); return b3; })(),
        (() => { const b4 = new THREE.CylinderGeometry(0.09, 0.16, 3.5, 6); b4.rotateX(-0.33); b4.translate(0.22, 4.8, -0.66); return b4; })(),
      ];
      const trunkGeo = mergeGeometries(THREE, trunkParts);
      trunkParts.forEach((g) => g.dispose());

      // Crossed layered foliage cards forming a lush, airy, organic Weeping-Fig crown
      const innerCards = [];
      const outerCards = [];
      const addCard = (arr, x, y, z, w, h, ry, rx = 0) => {
        const p = new THREE.PlaneGeometry(w, h);
        p.rotateX(rx);
        p.rotateY(ry);
        p.translate(x, y, z);
        arr.push(p);
      };
      // Core shaded crossed canopy cards
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 4;
        addCard(innerCards, 0, 7.6, 0, 7.8, 7.2, a, 0.08);
      }
      // Outer sunlit scalloped crown puffs around the perimeter and top
      const puffSpots = [
        [ 1.8, 7.2,  1.2, 5.2, 4.8, 0.3],
        [-1.9, 7.1,  1.1, 5.0, 4.7, 1.1],
        [ 1.6, 7.4, -1.4, 5.0, 4.8, 2.0],
        [-1.7, 7.3, -1.2, 5.1, 4.8, 2.8],
        [ 0.2, 9.6,  0.1, 5.8, 5.0, 0.7],
        [-0.3, 9.5, -0.2, 5.6, 4.9, 2.3],
      ];
      for (const [px, py, pz, pw, ph, pry] of puffSpots) {
        addCard(outerCards, px, py, pz, pw, ph, pry, -0.06);
        addCard(outerCards, px, py, pz, pw, ph, pry + Math.PI * 0.5, 0.06);
      }

      const innerGeo = mergeGeometries(THREE, innerCards);
      const outerGeo = mergeGeometries(THREE, outerCards);
      [...innerCards, ...outerCards].forEach((g) => g.dispose());

      const darkLeafMat = markShared(new THREE.MeshStandardMaterial({
        map: leafTexDark,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.82,
        color: 0xffffff,
      }));
      const brightLeafMat = markShared(new THREE.MeshStandardMaterial({
        map: leafTexBright,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.76,
        color: 0xffffff,
      }));

      return [
        { geometry: trunkGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.88 })), castShadow: true },
        { geometry: innerGeo, material: darkLeafMat, castShadow: true },
        { geometry: outerGeo, material: brightLeafMat, castShadow: true },
      ];
    })(),

    shibaGlassSkyscraper: (() => {
      // Sleek dark-blue modern glass tower with cool white window strips & -14 buried skirt
      const bGeo = markShared(new THREE.BoxGeometry(15.0, 62.0, 15.0));
      bGeo.translate(0, 17.0, 0); // spans y = -14.0 to +48.0
      const roofParts = [
        (() => { const p = new THREE.BoxGeometry(11.6, 2.2, 11.6); p.translate(0, 49.1, 0); return p; })(),
        (() => { const m = new THREE.CylinderGeometry(0.12, 0.2, 5.5, 6); m.translate(0, 52.8, 0); return m; })(),
      ];
      const roofGeo = mergeGeometries(THREE, roofParts);
      roofParts.forEach((g) => g.dispose());
      const beaconGeo = markShared(new THREE.SphereGeometry(0.48, 8, 6));
      beaconGeo.translate(0, 55.7, 0);
      const towerMat = markShared(new THREE.MeshStandardMaterial({
        color: 0x8eb8ff,
        map: textures.tokyoSkyscraper || null,
        emissive: 0xbce2ff,
        emissiveMap: textures.tokyoSkyscraperEmissive || null,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        metalness: 0.68,
      }));
      return [
        { geometry: bGeo, material: towerMat, useInstanceColor: true },
        { geometry: roofGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x19253b, roughness: 0.45, metalness: 0.6 })) },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2c2c })) },
      ];
    })(),

    toranomonGlassTower: (() => {
      // Sleek curved-facade modern landmark skyscraper inspired by Toranomon Hills (Minato-ku) with -14 buried skirt
      const cylGeo = markShared(new THREE.CylinderGeometry(9.2, 10.6, 86.0, 14));
      cylGeo.scale(1.18, 1.0, 0.72);
      cylGeo.translate(0, 29.0, 0); // spans y = -14.0 to +72.0
      const crownGeo = markShared(new THREE.CylinderGeometry(9.4, 9.4, 2.2, 14));
      crownGeo.scale(1.18, 1.0, 0.72);
      crownGeo.translate(0, 72.8, 0);
      const ribParts = [
        (() => { const r1 = new THREE.BoxGeometry(0.65, 72.0, 15.2); r1.translate(-9.8, 36.0, 0); return r1; })(),
        (() => { const r2 = new THREE.BoxGeometry(0.65, 72.0, 15.2); r2.translate(9.8, 36.0, 0); return r2; })(),
      ];
      const ribGeo = mergeGeometries(THREE, ribParts);
      ribParts.forEach((g) => g.dispose());
      const beaconGeo = markShared(new THREE.SphereGeometry(0.62, 8, 6));
      beaconGeo.translate(0, 75.0, 0);
      const glassMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xa4c8ff,
        map: textures.tokyoSkyscraper || null,
        emissive: 0xd6ecff,
        emissiveMap: textures.tokyoSkyscraperEmissive || null,
        emissiveIntensity: 1.25,
        roughness: 0.16,
        metalness: 0.78,
      }));
      return [
        { geometry: cylGeo, material: glassMat },
        { geometry: crownGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xdaf2ff })) },
        { geometry: ribGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4d68, metalness: 0.75, roughness: 0.28 })) },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })) },
      ];
    })(),

    // --- 24. Shibuya Crossing: 4 Diverse Blue-Hour Commercial Building Archetypes, Reflective Glass Towers, Trees & Guardrails ---
    shibuyaNeonBuilding: (() => {
      const sTex = getShibuyaVisualTextures(THREE);
      // Archetype A — Classic Shibuya corner retail block (stone/grid facade + restrained floor signs + warm 2-story golden cafe)
      const mainGeo = markShared(new THREE.BoxGeometry(13.2, 42.0, 13.8));
      mainGeo.translate(0, 7.0, 0); // -14..+28
      const setbackGeo = markShared(new THREE.BoxGeometry(10.8, 7.5, 10.6));
      setbackGeo.translate(0.5, 31.75, 0);

      const frameParts = [
        (() => { const a = new THREE.BoxGeometry(13.9, 0.65, 14.3); a.translate(0, 5.4, 0); return a; })(),
        (() => { const c = new THREE.BoxGeometry(13.8, 0.9, 14.2); c.translate(0, 28.0, 0); return c; })(),
        (() => { const p1 = new THREE.BoxGeometry(0.42, 8.2, 1.35); p1.translate(6.95, 14.2, 3.6); return p1; })(),
      ];
      const frameGeo = mergeGeometries(THREE, frameParts);
      frameParts.forEach((g) => g.dispose());

      const bladeTeal = markShared(new THREE.BoxGeometry(0.28, 7.4, 1.12));
      bladeTeal.translate(7.22, 14.2, 3.6);

      const commercialMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: sTex.commercialWall,
        emissive: 0xffffff,
        emissiveMap: sTex.commercialEmissive,
        emissiveIntensity: 1.0,
        roughness: 0.58,
        metalness: 0.14,
      }));
      const concreteMat = markShared(new THREE.MeshStandardMaterial({ color: 0x384254, roughness: 0.72, metalness: 0.22 }));

      return [
        { geometry: mainGeo, material: commercialMat },
        { geometry: setbackGeo, material: concreteMat },
        { geometry: frameGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x202736, roughness: 0.65, metalness: 0.42 })) },
        { geometry: bladeTeal, material: markShared(new THREE.MeshBasicMaterial({ color: 0x3ce0cf })) },
      ];
    })(),

    shibuyaTsutayaBlock: (() => {
      const sTex = getShibuyaVisualTextures(THREE);
      // Archetype B — Sleek QFRONT / Tsutaya dark glass curtain-wall tower with bright embedded LED screen & golden atrium
      const mainGeo = markShared(new THREE.BoxGeometry(14.0, 48.0, 14.6));
      mainGeo.translate(0, 10.0, 0); // -14..+34
      const roofUnit = markShared(new THREE.BoxGeometry(12.2, 4.4, 12.6));
      roofUnit.translate(0, 36.2, 0);
      const finParts = [
        (() => { const f1 = new THREE.BoxGeometry(0.45, 32.0, 0.55); f1.translate(7.15, 18.0, 6.8); return f1; })(),
        (() => { const f2 = new THREE.BoxGeometry(0.45, 32.0, 0.55); f2.translate(7.15, 18.0, -6.8); return f2; })(),
        (() => { const top = new THREE.BoxGeometry(14.5, 0.9, 15.0); top.translate(0, 34.2, 0); return top; })(),
      ];
      const finGeo = mergeGeometries(THREE, finParts);
      finParts.forEach((g) => g.dispose());

      const mat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: sTex.mediaWall,
        emissive: 0xffffff,
        emissiveMap: sTex.mediaEmissive,
        emissiveIntensity: 1.05,
        roughness: 0.28,
        metalness: 0.54,
      }));
      return [
        { geometry: mainGeo, material: mat },
        { geometry: roofUnit, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1d2638, roughness: 0.52, metalness: 0.48 })) },
        { geometry: finGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2b364c, roughness: 0.36, metalness: 0.64 })) },
      ];
    })(),

    shibuyaMagnetBlock: (() => {
      const sTex = getShibuyaVisualTextures(THREE);
      // Archetype C — Warm terracotta / sandstone Shibuya Magnet / DMM corner with framed billboards & warm bookstore ground
      const mainGeo = markShared(new THREE.BoxGeometry(12.8, 39.0, 13.2));
      mainGeo.translate(0, 5.5, 0); // -14..+25
      const crownBoard = markShared(new THREE.BoxGeometry(11.4, 5.6, 1.2));
      crownBoard.translate(0, 28.0, 6.2);
      const frameParts = [
        (() => { const a = new THREE.BoxGeometry(13.4, 0.7, 13.8); a.translate(0, 5.0, 0); return a; })(),
        (() => { const p = new THREE.BoxGeometry(12.4, 1.2, 12.6); p.translate(0, 25.5, 0); return p; })(),
        (() => { const b = new THREE.BoxGeometry(0.42, 6.8, 1.2); b.translate(6.65, 13.0, -3.2); return b; })(),
      ];
      const frameGeo = mergeGeometries(THREE, frameParts);
      frameParts.forEach((g) => g.dispose());
      const bladeRed = markShared(new THREE.BoxGeometry(0.26, 6.2, 1.0));
      bladeRed.translate(6.92, 13.0, -3.2);

      const mat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: sTex.magnetWall,
        emissive: 0xffffff,
        emissiveMap: sTex.magnetEmissive,
        emissiveIntensity: 0.98,
        roughness: 0.62,
        metalness: 0.10,
      }));
      return [
        { geometry: mainGeo, material: mat },
        { geometry: crownBoard, material: markShared(new THREE.MeshBasicMaterial({ color: 0xf4f7fc })) },
        { geometry: frameGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262a34, roughness: 0.64, metalness: 0.36 })) },
        { geometry: bladeRed, material: markShared(new THREE.MeshBasicMaterial({ color: 0xe83858 })) },
      ];
    })(),

    shibuyaModernRetail: (() => {
      const sTex = getShibuyaVisualTextures(THREE);
      // Archetype D — Clean modern architectural precast & glass ribbon retail (Shibuya Modi / Parco style)
      const mainGeo = markShared(new THREE.BoxGeometry(13.6, 44.0, 14.0));
      mainGeo.translate(0, 8.0, 0); // -14..+30
      const capGeo = markShared(new THREE.BoxGeometry(13.0, 2.6, 13.4));
      capGeo.translate(0, 31.3, 0);
      const accentStrip = markShared(new THREE.BoxGeometry(13.9, 0.45, 14.3));
      accentStrip.translate(0, 30.0, 0);

      const mat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: sTex.modernRetailWall,
        emissive: 0xffffff,
        emissiveMap: sTex.modernRetailEmissive,
        emissiveIntensity: 0.92,
        roughness: 0.46,
        metalness: 0.24,
      }));
      return [
        { geometry: mainGeo, material: mat },
        { geometry: capGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2a3344, roughness: 0.55, metalness: 0.42 })) },
        { geometry: accentStrip, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffe4ad })) },
      ];
    })(),

    shibuyaGlassTower: (() => {
      const sTex = getShibuyaVisualTextures(THREE);
      // Archetype E — Tall reflective cobalt-silver glass high-rise behind Shibuya street wall (-14 buried skirt)
      const bGeo = markShared(new THREE.BoxGeometry(18.0, 78.0, 17.0));
      bGeo.translate(0, 25.0, 0); // spans y = -14.0 to +64.0
      const capGeo = markShared(new THREE.BoxGeometry(16.0, 3.2, 15.2));
      capGeo.translate(0, 65.6, 0);
      const crownStrip = markShared(new THREE.BoxGeometry(16.6, 0.75, 15.8));
      crownStrip.translate(0, 63.8, 0);
      const glassMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xd0e4ff,
        map: sTex.glassTower,
        emissive: 0xd8ecff,
        emissiveMap: sTex.glassTowerEmissive,
        emissiveIntensity: 0.95,
        roughness: 0.18,
        metalness: 0.76,
      }));
      return [
        { geometry: bGeo, material: glassMat, useInstanceColor: true },
        { geometry: capGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1b273d, roughness: 0.42, metalness: 0.58 })) },
        { geometry: crownStrip, material: markShared(new THREE.MeshBasicMaterial({ color: 0x8ad6ff })) },
      ];
    })(),

    shibuyaStreetTree: (() => {
      // Compact urban boulevard tree with dark planter & -14 buried footing
      const planterParts = [
        (() => { const f = new THREE.BoxGeometry(1.4, 14.0, 1.4); f.translate(0, -7.0, 0); return f; })(),
        (() => { const p = new THREE.BoxGeometry(2.0, 0.45, 2.0); p.translate(0, 0.22, 0); return p; })(),
      ];
      const planterGeo = mergeGeometries(THREE, planterParts);
      planterParts.forEach((g) => g.dispose());
      const trunkGeo = markShared(new THREE.CylinderGeometry(0.18, 0.26, 3.8, 6));
      trunkGeo.translate(0, 2.1, 0);
      const crownParts = [
        (() => { const c1 = new THREE.DodecahedronGeometry(1.85, 0); c1.scale(1.1, 0.92, 1.1); c1.translate(0, 4.4, 0); return c1; })(),
        (() => { const c2 = new THREE.DodecahedronGeometry(1.25, 0); c2.translate(0.9, 5.1, 0.4); return c2; })(),
      ];
      const crownGeo = mergeGeometries(THREE, crownParts);
      crownParts.forEach((g) => g.dispose());
      return [
        { geometry: planterGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x383e4a, roughness: 0.88 })) },
        { geometry: trunkGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x423326, roughness: 0.92 })) },
        { geometry: crownGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2a5436, roughness: 0.84 })), useInstanceColor: true },
      ];
    })(),

    shibuyaSidewalkGuardrail: (() => {
      // Crisp Japanese silver tubular metal sidewalk guardrail (10.2m span, -14 buried posts)
      const parts = [
        (() => { const rTop = new THREE.BoxGeometry(0.14, 0.14, 10.2); rTop.translate(0, 0.98, 0); return rTop; })(),
        (() => { const rMid = new THREE.BoxGeometry(0.10, 0.10, 10.2); rMid.translate(0, 0.56, 0); return rMid; })(),
        (() => { const p1 = new THREE.BoxGeometry(0.16, 15.1, 0.16); p1.translate(0, -6.45, -4.4); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(0.16, 15.1, 0.16); p2.translate(0, -6.45, 0.0); return p2; })(),
        (() => { const p3 = new THREE.BoxGeometry(0.16, 15.1, 0.16); p3.translate(0, -6.45, 4.4); return p3; })(),
        (() => { const k = new THREE.BoxGeometry(0.32, 0.24, 10.2); k.translate(0, 0.12, 0); return k; })(),
      ];
      const railGeo = mergeGeometries(THREE, parts);
      parts.forEach((g) => g.dispose());
      return [{ geometry: railGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xcbd4e0, metalness: 0.65, roughness: 0.34 })) }];
    })(),

    shibuyaPedestrianSignal: (() => {
      // Curbside illuminated green/red pedestrian traffic light pole (-14 buried footing)
      const poleParts = [
        (() => { const p = new THREE.CylinderGeometry(0.12, 0.16, 18.8, 7); p.translate(0, -4.6, 0); return p; })(),
        (() => { const arm = new THREE.BoxGeometry(1.1, 0.16, 0.18); arm.translate(0.45, 4.4, 0); return arm; })(),
        (() => { const box = new THREE.BoxGeometry(0.48, 1.05, 0.42); box.translate(0.92, 4.1, 0); return box; })(),
      ];
      const poleGeo = mergeGeometries(THREE, poleParts);
      poleParts.forEach((g) => g.dispose());
      const redGeo = markShared(new THREE.PlaneGeometry(0.28, 0.28));
      redGeo.translate(0.92, 4.32, 0.22);
      const greenGeo = markShared(new THREE.PlaneGeometry(0.28, 0.28));
      greenGeo.translate(0.92, 3.88, 0.22);
      const haloR = markShared(new THREE.PlaneGeometry(1.4, 1.4));
      haloR.translate(0.92, 4.32, 0.24);
      const haloG = markShared(new THREE.PlaneGeometry(1.4, 1.4));
      haloG.translate(0.92, 3.88, 0.24);
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3a4250, metalness: 0.62, roughness: 0.38 })) },
        { geometry: redGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff3434, side: THREE.DoubleSide })) },
        { geometry: greenGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x2cff90, side: THREE.DoubleSide })) },
        {
          geometry: haloR,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff2828, map: textures.glow, transparent: true, opacity: 0.55,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
        {
          geometry: haloG,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0x22ff88, map: textures.glow, transparent: true, opacity: 0.62,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // --- 25. Yokohama Factory (Night): Dense Keihin Refinery Complexes, Gas Spheres, Striped Smokestacks w/ Steam & Piers ---
    factoryCrackingTower: (() => {
      // Multi-tower petrochemical distillation complex: dual metallic columns, horizontal pressure drum,
      // steel lattice cage with ice-blue/amber/emerald LED work-lights, diagonal pipe bridge & -14 buried skirt
      const colParts = [
        (() => { const c1 = new THREE.CylinderGeometry(3.4, 4.0, 62.0, 12); c1.translate(-2.4, 17.0, 0); return c1; })(), // -14..+48
        (() => { const c2 = new THREE.CylinderGeometry(2.3, 2.7, 50.0, 10); c2.translate(4.8, 11.0, -2.5); return c2; })(), // -14..+36
        // Horizontal cylindrical pressure vessel drum on concrete saddles
        (() => { const d = new THREE.CylinderGeometry(2.1, 2.1, 10.5, 10); d.rotateZ(Math.PI / 2); d.translate(2.5, 5.2, 5.2); return d; })(),
        // Overhead diagonal pipe bridge linking towers
        (() => { const p1 = new THREE.CylinderGeometry(0.52, 0.52, 11.5, 7); p1.rotateZ(Math.PI / 2); p1.translate(1.5, 29.0, -1.2); return p1; })(),
        (() => { const p2 = new THREE.CylinderGeometry(0.45, 0.45, 10.0, 7); p2.rotateZ(1.15); p2.translate(6.2, 22.0, 2.2); return p2; })(),
      ];
      const colGeo = mergeGeometries(THREE, colParts);
      colParts.forEach((g) => g.dispose());

      const cageParts = [
        (() => { const s1 = new THREE.BoxGeometry(11.6, 54.0, 11.6); s1.translate(-1.5, 13.0, 0); return s1; })(),
        (() => { const s2 = new THREE.BoxGeometry(7.2, 38.0, 7.2); s2.translate(5.2, 5.0, -2.4); return s2; })(),
        // Catwalk decks
        (() => { const w1 = new THREE.BoxGeometry(14.5, 0.5, 13.5); w1.translate(0.5, 16.0, 0); return w1; })(),
        (() => { const w2 = new THREE.BoxGeometry(14.5, 0.5, 13.5); w2.translate(0.5, 31.0, 0); return w2; })(),
      ];
      const cageGeo = mergeGeometries(THREE, cageParts);
      cageParts.forEach((g) => g.dispose());

      const bandOrange = markShared(new THREE.CylinderGeometry(4.35, 4.35, 3.6, 12));
      bandOrange.translate(-2.4, 26.0, 0);
      const ledIceParts = [
        (() => { const l1 = new THREE.BoxGeometry(0.75, 36.0, 0.75); l1.translate(-7.4, 24.0, 5.8); return l1; })(),
        (() => { const l2 = new THREE.BoxGeometry(14.8, 0.65, 0.65); l2.translate(0.5, 31.4, 6.8); return l2; })(),
      ];
      const ledIce = mergeGeometries(THREE, ledIceParts);
      ledIceParts.forEach((g) => g.dispose());
      const ledEmerald = markShared(new THREE.BoxGeometry(12.2, 0.9, 12.2));
      ledEmerald.translate(-1.5, 16.4, 0);
      const ledAmber = markShared(new THREE.BoxGeometry(13.2, 1.5, 13.2));
      ledAmber.translate(-0.5, 2.4, 0);

      const latticeMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.refineryLattice || null,
        emissive: 0xffffff,
        emissiveMap: textures.refineryLatticeEmissive || null,
        emissiveIntensity: 1.72,
        roughness: 0.44,
        metalness: 0.62,
      }));
      return [
        { geometry: colGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c697a, roughness: 0.36, metalness: 0.74 })) },
        { geometry: cageGeo, material: latticeMat },
        { geometry: bandOrange, material: markShared(new THREE.MeshStandardMaterial({ color: 0xe04624, roughness: 0.44 })) },
        { geometry: ledIce, material: markShared(new THREE.MeshBasicMaterial({ color: 0xcaf5ff })) },
        { geometry: ledEmerald, material: markShared(new THREE.MeshBasicMaterial({ color: 0x26f5a0 })) },
        { geometry: ledAmber, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffac42 })) },
      ];
    })(),

    factoryGasSpheres: (() => {
      // Glossy metallic silver/white spherical gas storage tanks on steel legs + wide cylindrical oil tank (-14 buried pad)
      const padGeo = markShared(new THREE.BoxGeometry(26.0, 14.4, 20.0));
      padGeo.translate(0, -7.0, 0); // -14.2..+0.2
      const legParts = [];
      for (const sx of [-6.8, 6.8]) {
        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2 + Math.PI * 0.25;
          const leg = new THREE.CylinderGeometry(0.32, 0.38, 7.2, 6);
          leg.translate(sx + Math.cos(ang) * 4.4, 3.6, -2.5 + Math.sin(ang) * 4.4);
          legParts.push(leg);
        }
      }
      const legGeo = mergeGeometries(THREE, legParts);
      legParts.forEach((g) => g.dispose());

      const tankParts = [
        (() => { const s1 = new THREE.SphereGeometry(5.2, 14, 12); s1.translate(-6.8, 7.6, -2.5); return s1; })(),
        (() => { const s2 = new THREE.SphereGeometry(5.2, 14, 12); s2.translate(6.8, 7.6, -2.5); return s2; })(),
        (() => { const cyl = new THREE.CylinderGeometry(5.6, 5.6, 9.8, 16); cyl.translate(0, 4.9, 6.2); return cyl; })(),
      ];
      const tankGeo = mergeGeometries(THREE, tankParts);
      tankParts.forEach((g) => g.dispose());

      const cyanRing = markShared(new THREE.TorusGeometry(5.28, 0.22, 6, 18));
      cyanRing.rotateX(Math.PI / 2);
      cyanRing.translate(-6.8, 7.6, -2.5);
      const amberRing = markShared(new THREE.TorusGeometry(5.68, 0.24, 6, 18));
      amberRing.rotateX(Math.PI / 2);
      amberRing.translate(0, 8.6, 6.2);

      return [
        { geometry: padGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.92 })) },
        { geometry: legGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4554, metalness: 0.65, roughness: 0.45 })) },
        { geometry: tankGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 0.64, roughness: 0.24 })) },
        { geometry: cyanRing, material: markShared(new THREE.MeshBasicMaterial({ color: 0x52ecff })) },
        { geometry: amberRing, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffb244 })) },
      ];
    })(),

    factorySmokestack: (() => {
      // Tall tapered red-and-white striped smokestack (-14 buried skirt), red beacon rings + soft lit vertical steam plume!
      const stackGeo = markShared(new THREE.CylinderGeometry(1.75, 4.0, 76.0, 14));
      stackGeo.translate(0, 24.0, 0); // spans y = -14.0 to +62.0
      const capGeo = markShared(new THREE.CylinderGeometry(2.0, 1.9, 1.4, 14));
      capGeo.translate(0, 62.2, 0);
      const ringTop = markShared(new THREE.TorusGeometry(2.25, 0.30, 6, 16));
      ringTop.rotateX(Math.PI / 2);
      ringTop.translate(0, 61.6, 0);
      const ringMid = markShared(new THREE.TorusGeometry(3.05, 0.26, 6, 16));
      ringMid.rotateX(Math.PI / 2);
      ringMid.translate(0, 36.0, 0);
      const h1 = new THREE.PlaneGeometry(8.5, 8.5); h1.translate(0, 62.2, 0);
      const h2 = new THREE.PlaneGeometry(8.5, 8.5); h2.rotateY(Math.PI / 2); h2.translate(0, 62.2, 0);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      // Subtle vertical lit steam plume rising above chimney top
      const st1 = new THREE.PlaneGeometry(9.0, 24.0); st1.translate(1.4, 74.0, 0);
      const st2 = new THREE.PlaneGeometry(9.0, 24.0); st2.rotateY(Math.PI / 2); st2.translate(1.4, 74.0, 0);
      const steamGeo = mergeGeometries(THREE, [st1, st2]);
      st1.dispose(); st2.dispose();
      return [
        { geometry: stackGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.smokestackStripe || null, roughness: 0.60, metalness: 0.18 })) },
        { geometry: capGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.72 })) },
        { geometry: ringTop, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })) },
        { geometry: ringMid, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff3628 })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff2424, map: textures.glow, transparent: true, opacity: 0.88,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
        {
          geometry: steamGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xd8e8f8, map: textures.smoke || textures.glow, transparent: true, opacity: 0.26,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    factoryTankCluster: (() => {
      // Oil tanks + detailed illuminated refinery pump-house + overhead pipe rack & marine loading arms on concrete pier (-14 pilings)
      const pierParts = [
        (() => { const deck = new THREE.BoxGeometry(24.0, 1.4, 24.0); deck.translate(0, -0.7, 0); return deck; })(),
        (() => { const p1 = new THREE.BoxGeometry(1.8, 13.0, 1.8); p1.translate(-10.0, -7.5, -10.0); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(1.8, 13.0, 1.8); p2.translate(10.0, -7.5, -10.0); return p2; })(),
        (() => { const p3 = new THREE.BoxGeometry(1.8, 13.0, 1.8); p3.translate(-10.0, -7.5, 10.0); return p3; })(),
        (() => { const p4 = new THREE.BoxGeometry(1.8, 13.0, 1.8); p4.translate(10.0, -7.5, 10.0); return p4; })(),
        (() => { const s = new THREE.BoxGeometry(24.0, 12.6, 24.0); s.translate(0, -7.7, 0); return s; })(),
      ];
      const pierGeo = mergeGeometries(THREE, pierParts);
      pierParts.forEach((g) => g.dispose());

      const tankParts = [
        (() => { const t1 = new THREE.CylinderGeometry(4.5, 4.5, 11.2, 16); t1.translate(-5.2, 5.6, -4.6); return t1; })(),
        (() => { const t2 = new THREE.CylinderGeometry(3.8, 3.8, 9.2, 16); t2.translate(4.8, 4.6, -5.2); return t2; })(),
        (() => { const sp = new THREE.SphereGeometry(3.6, 14, 12); sp.translate(-5.0, 4.4, 5.8); return sp; })(),
        // Elevated horizontal silver manifold pipes linking tanks to pump-house & pier edge
        (() => { const mp1 = new THREE.CylinderGeometry(0.38, 0.38, 14.0, 8); mp1.rotateZ(Math.PI / 2); mp1.translate(1.2, 7.6, -0.4); return mp1; })(),
        (() => { const mp2 = new THREE.CylinderGeometry(0.32, 0.32, 11.0, 8); mp2.rotateX(Math.PI / 2); mp2.translate(4.8, 7.2, 0.5); return mp2; })(),
      ];
      const tankGeo = mergeGeometries(THREE, tankParts);
      tankParts.forEach((g) => g.dispose());

      // Detailed corrugated industrial pump-house with pitched roof, rooftop vents & external steel gantry frame
      const houseParts = [
        (() => { const b = new THREE.BoxGeometry(8.2, 5.8, 9.6); b.translate(4.8, 2.9, 5.2); return b; })(),
        (() => { const rf = new THREE.CylinderGeometry(0.6, 5.8, 2.0, 4); rf.rotateY(Math.PI / 4); rf.scale(1.05, 1.0, 1.22); rf.translate(4.8, 6.8, 5.2); return rf; })(),
        (() => { const v1 = new THREE.CylinderGeometry(0.45, 0.45, 2.2, 8); v1.translate(3.6, 8.2, 3.6); return v1; })(),
        (() => { const v2 = new THREE.CylinderGeometry(0.45, 0.45, 2.2, 8); v2.translate(6.0, 8.2, 6.8); return v2; })(),
        (() => { const walk = new THREE.BoxGeometry(9.2, 0.3, 10.6); walk.translate(4.8, 5.6, 5.2); return walk; })(),
      ];
      const houseGeo = mergeGeometries(THREE, houseParts);
      houseParts.forEach((g) => g.dispose());

      // Illuminated industrial window bands & bay floodlight strips on the pump-house (eliminates black box look!)
      const winParts = [
        (() => { const w1 = new THREE.BoxGeometry(8.45, 1.15, 7.4); w1.translate(4.8, 4.1, 5.2); return w1; })(),
        (() => { const w2 = new THREE.BoxGeometry(8.45, 0.65, 3.2); w2.translate(4.8, 1.6, 5.2); return w2; })(),
      ];
      const winGeo = mergeGeometries(THREE, winParts);
      winParts.forEach((g) => g.dispose());

      const armParts = [
        (() => { const a1 = new THREE.BoxGeometry(0.65, 7.4, 0.65); a1.translate(10.2, 3.7, -1.2); return a1; })(),
        (() => { const a2 = new THREE.BoxGeometry(4.8, 0.55, 0.55); a2.rotateZ(-0.25); a2.translate(12.4, 7.0, -1.2); return a2; })(),
        (() => { const a3 = new THREE.BoxGeometry(0.55, 4.4, 0.55); a3.translate(14.4, 4.6, -1.2); return a3; })(),
      ];
      const armGeo = mergeGeometries(THREE, armParts);
      armParts.forEach((g) => g.dispose());

      const amberParts = [
        (() => { const s1 = new THREE.CylinderGeometry(4.6, 4.6, 0.55, 16); s1.translate(-5.2, 9.6, -4.6); return s1; })(),
        (() => { const s2 = new THREE.BoxGeometry(8.6, 0.25, 10.0); s2.translate(4.8, 5.85, 5.2); return s2; })(),
      ];
      const amberStrip = mergeGeometries(THREE, amberParts);
      amberParts.forEach((g) => g.dispose());

      const emeraldStrip = markShared(new THREE.CylinderGeometry(3.9, 3.9, 0.55, 16));
      emeraldStrip.translate(4.8, 7.8, -5.2);

      return [
        { geometry: pierGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2c3440, roughness: 0.90 })) },
        { geometry: tankGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xbac4d2, metalness: 0.54, roughness: 0.34 })) },
        { geometry: houseGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x455060, roughness: 0.68, metalness: 0.35 })) },
        { geometry: winGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x9ef0ff })) },
        { geometry: armGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.38, metalness: 0.32 })) },
        { geometry: amberStrip, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffb244 })) },
        { geometry: emeraldStrip, material: markShared(new THREE.MeshBasicMaterial({ color: 0x26f5a0 })) },
      ];
    })(),

    factoryFloodlightMast: (() => {
      // Highway-side industrial floodlight mast (-14 buried footing) with cool-white & warm-amber additive halos
      const poleParts = [
        (() => { const p = new THREE.CylinderGeometry(0.16, 0.28, 28.0, 7); p.translate(0, 0.0, 0); return p; })(), // -14..+14
        (() => { const bar = new THREE.BoxGeometry(3.4, 0.28, 0.35); bar.translate(0, 14.0, 0); return bar; })(),
      ];
      const poleGeo = mergeGeometries(THREE, poleParts);
      poleParts.forEach((g) => g.dispose());
      const lampGeo = markShared(new THREE.BoxGeometry(3.1, 0.45, 0.55));
      lampGeo.translate(0, 13.85, 0.25);
      const h1 = new THREE.PlaneGeometry(7.2, 7.2); h1.translate(0, 13.8, 0.35);
      const h2 = new THREE.PlaneGeometry(7.2, 7.2); h2.rotateY(Math.PI / 2); h2.translate(0, 13.8, 0.35);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x455060, metalness: 0.65, roughness: 0.4 })) },
        { geometry: lampGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xe6f6ff })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0x99dcff, map: textures.glow, transparent: true, opacity: 0.65,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // --- 26. C1 Airport Route: Terminal Concourses, Apron Masts, Perimeter Fence & Runway Lights ---
    airportTerminalBlock: (() => {
      // Wide low-slung illuminated glass concourse terminal (-14 buried base skirt)
      const bodyGeo = markShared(new THREE.BoxGeometry(28.0, 26.0, 14.0));
      bodyGeo.translate(0, -1.0, 0); // spans y = -14.0 to +12.0
      const roofGeo = markShared(new THREE.BoxGeometry(31.0, 1.3, 17.5));
      roofGeo.translate(0, 12.6, 0);
      const edgeStrip = markShared(new THREE.BoxGeometry(31.2, 0.35, 0.45));
      edgeStrip.translate(0, 12.2, 8.8);
      const termMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.airportTerminal || null,
        emissive: 0xffffff,
        emissiveMap: textures.airportTerminalEmissive || null,
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.48,
      }));
      return [
        { geometry: bodyGeo, material: termMat },
        { geometry: roofGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x384556, roughness: 0.52, metalness: 0.45 })) },
        { geometry: edgeStrip, material: markShared(new THREE.MeshBasicMaterial({ color: 0x9beeff })) },
      ];
    })(),

    airportApronMast: (() => {
      // Tall multi-bulb apron floodlight tower (-14 buried footing)
      const parts = [
        (() => { const p = new THREE.CylinderGeometry(0.22, 0.42, 34.0, 8); p.translate(0, 3.0, 0); return p; })(), // -14..+20
        (() => { const h = new THREE.BoxGeometry(5.8, 0.65, 0.8); h.translate(0, 20.0, 0); return h; })(),
        (() => { const h2 = new THREE.BoxGeometry(4.4, 0.55, 0.7); h2.translate(0, 18.8, 0); return h2; })(),
      ];
      const poleGeo = mergeGeometries(THREE, parts);
      parts.forEach((g) => g.dispose());
      const bulbGeo = markShared(new THREE.BoxGeometry(5.4, 0.6, 0.9));
      bulbGeo.translate(0, 20.0, 0.2);
      const h1 = new THREE.PlaneGeometry(11.0, 11.0); h1.translate(0, 20.0, 0.35);
      const h2 = new THREE.PlaneGeometry(11.0, 11.0); h2.rotateY(Math.PI / 2); h2.translate(0, 20.0, 0.35);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c687a, metalness: 0.68, roughness: 0.35 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xf4fbff })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xdaf2ff, map: textures.glow, transparent: true, opacity: 0.72,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    airportPerimeterFence: (() => {
      // Highway perimeter security fence with angled top arm & -14 buried concrete curb base
      const parts = [
        (() => { const base = new THREE.BoxGeometry(0.65, 14.6, 10.2); base.translate(0, -6.7, 0); return base; })(), // -14..+0.6
        (() => { const p1 = new THREE.BoxGeometry(0.16, 2.8, 0.16); p1.translate(0, 2.0, -4.5); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(0.16, 2.8, 0.16); p2.translate(0, 2.0, 0); return p2; })(),
        (() => { const p3 = new THREE.BoxGeometry(0.16, 2.8, 0.16); p3.translate(0, 2.0, 4.5); return p3; })(),
        (() => { const rTop = new THREE.BoxGeometry(0.12, 0.12, 10.2); rTop.translate(0, 3.25, 0); return rTop; })(),
        (() => { const rMid = new THREE.BoxGeometry(0.10, 0.10, 10.2); rMid.translate(0, 2.0, 0); return rMid; })(),
        (() => { const mesh = new THREE.BoxGeometry(0.05, 2.55, 10.1); mesh.translate(0, 1.9, 0); return mesh; })(),
      ];
      const fGeo = mergeGeometries(THREE, parts);
      parts.forEach((g) => g.dispose());
      return [{ geometry: fGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x627082, roughness: 0.52, metalness: 0.65 })) }];
    })(),

    airportRunwayLightBlue: (() => {
      // Low-profile glowing blue taxiway edge marker (-4 buried base)
      const postGeo = markShared(new THREE.CylinderGeometry(0.12, 0.18, 4.6, 6));
      postGeo.translate(0, -1.7, 0); // -4.0..+0.6
      const bulbGeo = markShared(new THREE.SphereGeometry(0.26, 7, 6));
      bulbGeo.translate(0, 0.72, 0);
      const h1 = new THREE.PlaneGeometry(2.6, 2.6); h1.translate(0, 0.72, 0);
      const h2 = new THREE.PlaneGeometry(2.6, 2.6); h2.rotateY(Math.PI / 2); h2.translate(0, 0.72, 0);
      const haloGeo = mergeGeometries(THREE, [h1, h2]);
      h1.dispose(); h2.dispose();
      return [
        { geometry: postGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.7 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x2ca8ff })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0x1d96ff, map: textures.glow, transparent: true, opacity: 0.78,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    airportRunwayLightBar: (() => {
      // Amber/white sequenced runway approach light bar parallel to highway (-6 buried stanchions)
      const parts = [
        (() => { const bar = new THREE.BoxGeometry(5.2, 0.24, 0.28); bar.translate(0, 1.35, 0); return bar; })(),
        (() => { const p1 = new THREE.BoxGeometry(0.16, 7.4, 0.16); p1.translate(-2.1, -2.3, 0); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(0.16, 7.4, 0.16); p2.translate(2.1, -2.3, 0); return p2; })(),
      ];
      const frameGeo = mergeGeometries(THREE, parts);
      parts.forEach((g) => g.dispose());
      const bulbGeo = markShared(new THREE.BoxGeometry(4.8, 0.32, 0.4));
      bulbGeo.translate(0, 1.55, 0);
      const haloGeo = markShared(new THREE.PlaneGeometry(7.2, 3.0));
      haloGeo.translate(0, 1.55, 0.15);
      return [
        { geometry: frameGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.65 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffe09c })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xffb84d, map: textures.glow, transparent: true, opacity: 0.72,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // ==================== HONG KONG INSTANCED STREET & HARBOUR PROPS ====================
    ...(() => {
      const hkTex = getHongKongVisualTextures(THREE);
      const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x353c48, roughness: 0.66, metalness: 0.32 }));
      const roofConcMat = markShared(new THREE.MeshStandardMaterial({ color: 0x525864, roughness: 0.78, metalness: 0.08 }));
      // Procedural HK striped shopfront canvas awnings (classic red/cream & emerald/cream stripes, photo-8 & photo-9!)
      const makeAwningMat = (c1, c2) => {
        const cv = document.createElement('canvas');
        cv.width = 128; cv.height = 64;
        const cx = cv.getContext('2d');
        for (let i = 0; i < 16; i++) {
          cx.fillStyle = i % 2 === 0 ? c1 : c2;
          cx.fillRect(i * 8, 0, 8, 64);
        }
        cx.fillStyle = 'rgba(0,0,0,0.22)';
        cx.fillRect(0, 52, 128, 12);
        const tex = new THREE.CanvasTexture(cv);
        tex.wrapS = THREE.RepeatWrapping;
        tex.repeat.set(2, 1);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        return markShared(new THREE.MeshStandardMaterial({ map: markShared(tex), roughness: 0.74, metalness: 0.05 }));
      };
      const awningRedMat = makeAwningMat('#a81c24', '#f2e6cf');
      const awningGreenMat = makeAwningMat('#145a42', '#efe5ce');
      const awningGoldMat = makeAwningMat('#8c2620', '#e6b85c');
      // Procedural round backlit cantilevered shop medallions (港 / 藥 / 茶 / 金 / 書, photo-6 & photo-8!)
      const makeRoundEmblemMat = (ch, bgHex, fgHex) => {
        const cv = document.createElement('canvas');
        cv.width = 128; cv.height = 128;
        const cx = cv.getContext('2d');
        cx.fillStyle = bgHex;
        cx.fillRect(0, 0, 128, 128);
        cx.strokeStyle = fgHex;
        cx.lineWidth = 8;
        cx.beginPath(); cx.arc(64, 64, 54, 0, Math.PI * 2); cx.stroke();
        cx.fillStyle = fgHex;
        cx.font = '900 66px "PingFang TC", "Microsoft JhengHei", serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText(ch, 64, 68);
        const tex = markShared(new THREE.CanvasTexture(cv));
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        return markShared(new THREE.MeshStandardMaterial({
          map: tex, color: 0xffffff, emissive: 0xfff0d4, emissiveMap: tex, emissiveIntensity: 1.55, roughness: 0.3,
        }));
      };
      const emblemMats = [
        makeRoundEmblemMat('港', '#16382c', '#ffe8a8'),
        makeRoundEmblemMat('藥', '#faf2e0', '#b81c22'),
        makeRoundEmblemMat('茶', '#18423a', '#ffdd72'),
        makeRoundEmblemMat('金', '#6e1418', '#ffd858'),
        makeRoundEmblemMat('書', '#281812', '#ffe8bc'),
      ];
      const shopGlowMat = markShared(new THREE.MeshStandardMaterial({
        color: 0xffebb8, emissive: 0xffd27a, emissiveIntensity: 1.38, roughness: 0.25,
      }));
      const makeHdrSignMat = (tex) => markShared(new THREE.MeshStandardMaterial({
        map: tex, color: 0xffffff, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.48, roughness: 0.32,
      }));

      const makeBlock = (spec) => {
        const {
          w, h, d, map, emissiveMap, roofStyle,
          hSign1, hSign2, vSign, awningMat, emblemMat,
        } = spec;
        // Facade box spans exact ground-to-roof (0..h) so ground-floor retail arcade is NEVER buried underground!
        const bodyGeo = markShared(new THREE.BoxGeometry(w, h, d));
        bodyGeo.translate(0, h * 0.5, 0);

        const edgeX = -w * 0.5;
        const canopyY = h * 0.162; // exact match to canvas canopy line (1 - 0.838)
        const isCommercial = roofStyle === 'stepped';

        // Architectural 3D relief + foundation skirt + steel signboard brackets (merged into 1 draw call!)
        const trimParts = [
          // Foundation plinth below sidewalk (-14..0) for banked/sloped road sections
          (() => { const f = new THREE.BoxGeometry(w + 0.16, 14.0, d + 0.16); f.translate(0, -7.0, 0); return f; })(),
          // Street-level concrete shopfront canopy overhanging sidewalk (-X), cleanly above shop fascia!
          (() => { const a = new THREE.BoxGeometry(2.1, 0.52, d + 0.24); a.translate(edgeX - 0.95, canopyY, 0); return a; })(),
          // Ground-floor concrete arcade pillars framing the street-level retail shopfronts
          ...[-d * 0.46, 0, d * 0.46].map((pz) => {
            const col = new THREE.BoxGeometry(0.62, canopyY, 0.76);
            col.translate(edgeX - 0.22, canopyY * 0.5, pz);
            return col;
          }),
          // Vertical corner pilasters along street-facing (-X) wall for real architectural depth
          ...[-d * 0.5 + 0.36, d * 0.5 - 0.36].map((pz) => {
            const pil = new THREE.BoxGeometry(0.42, h - canopyY, 0.72);
            pil.translate(edgeX - 0.16, canopyY + (h - canopyY) * 0.5, pz);
            return pil;
          }),
          // Horizontal protruding concrete balcony slabs / floor spandrel ledges on upper floors
          ...[0.30, 0.46, 0.62, 0.78, 0.92].map((frac) => {
            const ledge = new THREE.BoxGeometry(isCommercial ? 0.32 : 0.58, isCommercial ? 0.26 : 0.38, d - 0.3);
            ledge.translate(edgeX - (isCommercial ? 0.14 : 0.26), h * frac, 0);
            return ledge;
          }),
          // Protruding 3D window AC condenser boxes on classic Tong Lau facades
          ...(!isCommercial
            ? [
                { y: h * 0.26, z: d * 0.28 },
                { y: h * 0.36, z: -d * 0.26 },
                { y: h * 0.52, z: d * 0.22 },
                { y: h * 0.68, z: -d * 0.14 },
                { y: h * 0.84, z: d * 0.30 },
              ].map((ac) => {
                const bx = new THREE.BoxGeometry(0.46, 0.56, 0.74);
                bx.translate(edgeX - 0.22, ac.y, ac.z);
                return bx;
              })
            : []),
          // Rooftop parapet / penthouse / water tank for varied HK skyline silhouettes
          ...(roofStyle === 'stepped'
            ? [
                (() => { const p = new THREE.BoxGeometry(w * 0.72, 5.2, d * 0.72); p.translate(0.7, h + 2.6, 0); return p; })(),
                (() => { const c = new THREE.BoxGeometry(w * 0.78, 0.65, d * 0.78); c.translate(0.7, h + 5.4, 0); return c; })(),
                (() => { const m = new THREE.BoxGeometry(0.24, 5.5, 0.24); m.translate(0.7, h + 8.2, 0); return m; })(),
              ]
            : roofStyle === 'tank'
              ? [
                  (() => { const p = new THREE.BoxGeometry(w + 0.4, 1.35, d + 0.4); p.translate(0, h + 0.68, 0); return p; })(),
                  (() => { const s = new THREE.BoxGeometry(3.8, 3.0, 3.6); s.translate(1.8, h + 2.5, 2.4); return s; })(),
                  (() => { const t = new THREE.BoxGeometry(3.6, 2.8, 3.6); t.translate(1.4, h + 3.4, -2.4); return t; })(),
                ]
              : [
                  (() => { const p = new THREE.BoxGeometry(w + 0.5, 1.65, d + 0.5); p.translate(0, h + 0.82, 0); return p; })(),
                  (() => { const s = new THREE.BoxGeometry(4.2, 2.8, 4.0); s.translate(1.2, h + 2.4, -1.6); return s; })(),
                ]),
        ];
        // Steel trusses supporting protruding road-facing (-X) signs
        const addTruss = (sx, sy, sz, len) => {
          const b1 = new THREE.BoxGeometry(len, 0.18, 0.18); b1.translate(sx, sy + 0.75, sz); trimParts.push(b1);
          const b2 = new THREE.BoxGeometry(len, 0.18, 0.18); b2.translate(sx, sy - 0.75, sz); trimParts.push(b2);
        };
        if (hSign1) addTruss(edgeX - hSign1.out * 0.5, hSign1.y, hSign1.z, hSign1.out + 0.8);
        if (hSign2) addTruss(edgeX - hSign2.out * 0.5, hSign2.y, hSign2.z, hSign2.out + 0.8);
        if (vSign) addTruss(edgeX - vSign.out * 0.5, vSign.y, vSign.z, vSign.out + 0.6);

        const trimGeo = mergeGeometries(THREE, trimParts);
        trimParts.forEach((g) => g.dispose());

        // 3D Sloped Striped Shopfront Canvas Awning + Warm Glowing Ground-Floor Retail Strip (photo-8 & photo-9!)
        const awningGeo = markShared(new THREE.BoxGeometry(1.75, 0.14, d * 0.82));
        awningGeo.rotateZ(0.36);
        awningGeo.translate(edgeX - 0.85, Math.min(canopyY - 0.55, 3.85), 0);

        const shopLightGeo = markShared(new THREE.BoxGeometry(0.18, 0.24, d * 0.86));
        shopLightGeo.translate(edgeX - 0.75, canopyY - 0.34, 0);

        const layers = [
          {
            geometry: bodyGeo,
            material: markShared(new THREE.MeshStandardMaterial({
              color: 0xffffff,
              map,
              emissive: 0xffffff,
              emissiveMap,
              emissiveIntensity: 0.94,
              roughness: 0.64,
              metalness: roofStyle === 'stepped' ? 0.26 : 0.10,
            })),
          },
          { geometry: trimGeo, material: roofStyle === 'stepped' ? steelMat : roofConcMat },
          { geometry: awningGeo, material: awningMat || awningRedMat },
          { geometry: shopLightGeo, material: shopGlowMat },
        ];

        // Circular backlit cantilevered Hong Kong shop emblem sign (photo-6 & photo-8!)
        if (emblemMat) {
          const discGeo = markShared(new THREE.CylinderGeometry(0.95, 0.95, 0.24, 14));
          discGeo.rotateX(Math.PI / 2);
          discGeo.translate(edgeX - 1.55, Math.min(canopyY + 1.25, 6.2), d * 0.34);
          layers.push({ geometry: discGeo, material: emblemMat });
        }

        // Protruding horizontal & vertical HDR emissive Mong Kok/CWB/Sheung Wan neon signboards!
        if (hSign1) {
          const g1 = markShared(new THREE.BoxGeometry(hSign1.w, hSign1.h, 0.34));
          g1.translate(edgeX - hSign1.out, hSign1.y, hSign1.z);
          layers.push({ geometry: g1, material: makeHdrSignMat(hSign1.tex) });
        }
        if (hSign2) {
          const g2 = markShared(new THREE.BoxGeometry(hSign2.w, hSign2.h, 0.34));
          g2.translate(edgeX - hSign2.out, hSign2.y, hSign2.z);
          layers.push({ geometry: g2, material: makeHdrSignMat(hSign2.tex) });
        }
        if (vSign) {
          const gv = markShared(new THREE.BoxGeometry(vSign.w, vSign.h, 0.34));
          gv.translate(edgeX - vSign.out, vSign.y, vSign.z);
          layers.push({ geometry: gv, material: makeHdrSignMat(vSign.tex) });
        }
        return layers;
      };

      return {
        // A: Sai Yeung Choi South Electronics & Fast-Food Block (photo-2: 美心MX, 豐澤FORTRESS, 發記甜品)
        hkStreetBlockA: makeBlock({
          w: 13.4, h: 31.0, d: 14.2, map: hkTex.tongLauAMap, emissiveMap: hkTex.tongLauAEmissive, roofStyle: 'tank',
          awningMat: awningRedMat, emblemMat: emblemMats[0],
          hSign1: { w: 5.4, h: 2.3, out: 3.1, y: 12.8, z: 3.2, tex: hkTex.mkSignMaxim },
          hSign2: { w: 3.8, h: 3.1, out: 2.3, y: 8.6, z: -2.4, tex: hkTex.mkSignFortress },
          vSign: { w: 2.2, h: 7.4, out: 1.5, y: 17.8, z: -4.2, tex: hkTex.vertSignA },
        }),
        // B: Nathan Road Neon Hotel & Pharmacy Block (photo-5: 海龍賓館, 麗晶賓館, 大藥房堂)
        hkStreetBlockB: makeBlock({
          w: 13.8, h: 37.0, d: 13.8, map: hkTex.tongLauBMap, emissiveMap: hkTex.tongLauBEmissive, roofStyle: 'stepped',
          awningMat: awningGreenMat, emblemMat: emblemMats[1],
          hSign1: { w: 5.8, h: 2.3, out: 3.3, y: 14.2, z: -2.6, tex: hkTex.mkSignHoiLoon },
          hSign2: { w: 4.8, h: 2.1, out: 2.7, y: 9.4, z: 3.6, tex: hkTex.mkSignRegent },
          vSign: { w: 2.1, h: 6.8, out: 1.5, y: 19.6, z: 4.2, tex: hkTex.vertSignF },
        }),
        // C: Mong Kok Night Market & Cha Chaan Teng Block (photo-3: 明苑茶餐廳, 譚仔雲南米線, 中信押)
        hkStreetBlockC: makeBlock({
          w: 12.8, h: 27.0, d: 14.6, map: hkTex.tongLauCMap, emissiveMap: hkTex.tongLauCEmissive, roofStyle: 'tank',
          awningMat: awningGoldMat, emblemMat: emblemMats[2],
          hSign1: { w: 5.6, h: 2.1, out: 3.2, y: 11.4, z: 2.4, tex: hkTex.mkSignMingYuen },
          hSign2: { w: 4.8, h: 1.6, out: 2.6, y: 7.8, z: -3.2, tex: hkTex.mkSignTamJai },
          vSign: { w: 2.8, h: 3.5, out: 2.1, y: 16.0, z: 4.4, tex: hkTex.pawnSign },
        }),
        // D: Modern Glass Commercial & Jewellery Plaza (photo-2/6: 大家樂, 鐳射CITICALL, 周生生金行)
        hkStreetBlockD: makeBlock({
          w: 14.2, h: 42.0, d: 14.0, map: hkTex.tongLauDMap, emissiveMap: hkTex.tongLauDEmissive, roofStyle: 'stepped',
          awningMat: awningRedMat, emblemMat: emblemMats[3],
          hSign1: { w: 5.0, h: 2.6, out: 2.9, y: 11.2, z: -3.0, tex: hkTex.mkSignCafeCoral },
          hSign2: { w: 4.4, h: 2.2, out: 2.5, y: 15.8, z: 3.0, tex: hkTex.mkSignCiticall },
          vSign: { w: 2.3, h: 7.6, out: 1.6, y: 22.0, z: -4.2, tex: hkTex.vertSignE },
        }),
        // E: Classic Old Mong Kok Tong Lau (photo-4: 宏發燒臘, 澤記茶餐廳, 零食山莊)
        hkStreetBlockE: makeBlock({
          w: 12.6, h: 24.5, d: 13.6, map: hkTex.tongLauEMap, emissiveMap: hkTex.tongLauEEmissive, roofStyle: 'parapet',
          awningMat: awningGreenMat, emblemMat: emblemMats[4],
          hSign1: { w: 5.4, h: 1.9, out: 3.0, y: 9.8, z: 2.8, tex: hkTex.mkSignWangFat },
          hSign2: { w: 4.8, h: 2.2, out: 2.7, y: 14.2, z: -3.2, tex: hkTex.mkSignLungShing },
          vSign: { w: 2.2, h: 8.0, out: 1.5, y: 15.2, z: 4.0, tex: hkTex.vertSignB },
        }),
        // F: Classic Nathan Road Neon Mansion (photo-6: 北京酒樓, 龍門酒家, 永亨銀行)
        hkStreetBlockF: makeBlock({
          w: 13.6, h: 35.0, d: 14.4, map: hkTex.tongLauFMap, emissiveMap: hkTex.tongLauFEmissive, roofStyle: 'stepped',
          awningMat: awningGoldMat, emblemMat: emblemMats[0],
          hSign1: { w: 5.8, h: 2.2, out: 3.3, y: 12.6, z: -2.2, tex: hkTex.mkSignPeking },
          hSign2: { w: 4.8, h: 2.2, out: 2.8, y: 17.6, z: 3.4, tex: hkTex.mkSignMaxim },
          vSign: { w: 2.0, h: 7.4, out: 1.4, y: 16.5, z: -4.4, tex: hkTex.vertSignC },
        }),
      };
    })(),

    hkSidewalkRail: (() => {
      // Authentic Hong Kong galvanized steel pedestrian roadside guardrail (10m modular section, photo-1/5/7/9!)
      const parts = [];
      const topRail = new THREE.BoxGeometry(0.08, 0.08, 10.0); topRail.translate(0, 1.02, 0); parts.push(topRail);
      const botRail = new THREE.BoxGeometry(0.08, 0.07, 10.0); botRail.translate(0, 0.24, 0); parts.push(botRail);
      for (let z = -4.8; z <= 4.81; z += 0.8) {
        const post = new THREE.BoxGeometry(0.06, 1.05, 0.06);
        post.translate(0, 0.52, z);
        parts.push(post);
      }
      const railGeo = mergeGeometries(THREE, parts);
      parts.forEach((p) => p.dispose());
      return [
        { geometry: railGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.42, metalness: 0.72 })) },
      ];
    })(),

    hkTrafficLight: (() => {
      // Classic Hong Kong black-hooded roadside traffic signal pole + glowing green signal lens + yellow refuge bollard (photo-3/4/8!)
      const poleParts = [
        (() => { const p = new THREE.CylinderGeometry(0.09, 0.11, 5.2, 8); p.translate(0, 2.6, 0); return p; })(),
        (() => { const h = new THREE.BoxGeometry(0.46, 1.35, 0.42); h.translate(0, 4.35, 0); return h; })(),
        (() => { const b = new THREE.BoxGeometry(0.48, 0.95, 0.36); b.translate(0, 0.48, 0.55); return b; })(),
      ];
      const poleGeo = mergeGeometries(THREE, poleParts);
      poleParts.forEach((p) => p.dispose());
      const greenLens = markShared(new THREE.CylinderGeometry(0.14, 0.14, 0.46, 10));
      greenLens.rotateX(Math.PI / 2);
      greenLens.translate(0, 3.96, 0);
      const amberBollard = markShared(new THREE.BoxGeometry(0.42, 0.46, 0.38));
      amberBollard.translate(0, 0.66, 0.55);
      return [
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.62, metalness: 0.42 })) },
        { geometry: greenLens, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2cff9c, emissive: 0x18ff88, emissiveIntensity: 2.8, roughness: 0.15 })) },
        { geometry: amberBollard, material: markShared(new THREE.MeshStandardMaterial({ color: 0xffc628, emissive: 0xffa818, emissiveIntensity: 1.65, roughness: 0.32 })) },
      ];
    })(),

    hkTramShelter: (() => {
      // Iconic Hong Kong Tramways teal-green arched-roof tram stop shelter with glowing white header (photo-2/3/9!)
      const frameParts = [
        (() => { const p1 = new THREE.CylinderGeometry(0.08, 0.08, 3.1, 8); p1.translate(-0.75, 1.55, -3.6); return p1; })(),
        (() => { const p2 = new THREE.CylinderGeometry(0.08, 0.08, 3.1, 8); p2.translate(0.75, 1.55, -3.6); return p2; })(),
        (() => { const p3 = new THREE.CylinderGeometry(0.08, 0.08, 3.1, 8); p3.translate(-0.75, 1.55, 3.6); return p3; })(),
        (() => { const p4 = new THREE.CylinderGeometry(0.08, 0.08, 3.1, 8); p4.translate(0.75, 1.55, 3.6); return p4; })(),
        (() => { const cur = new THREE.BoxGeometry(2.1, 0.24, 9.2); cur.translate(0, 0.12, 0); return cur; })(),
      ];
      const frameGeo = mergeGeometries(THREE, frameParts);
      frameParts.forEach((p) => p.dispose());
      const canopyGeo = markShared(new THREE.CylinderGeometry(1.18, 1.18, 8.8, 12, 1, false, 0, Math.PI));
      canopyGeo.rotateZ(Math.PI / 2);
      canopyGeo.rotateY(Math.PI / 2);
      canopyGeo.scale(1.0, 0.42, 1.0);
      canopyGeo.translate(0, 3.08, 0);
      const headerTex = makeHkNeonSignTex(THREE, ['銅鑼灣 · 跑馬地電車站'], '#115848', '#ffffff', '#7effd4', null, 256, 64);
      const headerGeo = markShared(new THREE.BoxGeometry(1.92, 0.48, 0.26));
      headerGeo.translate(0, 3.35, 4.35);
      const lightGeo = markShared(new THREE.BoxGeometry(0.45, 0.08, 7.6));
      lightGeo.translate(0, 3.06, 0);
      return [
        { geometry: frameGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x165e4c, roughness: 0.45, metalness: 0.45 })) },
        { geometry: canopyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x267c72, roughness: 0.36, metalness: 0.32 })) },
        { geometry: headerGeo, material: markShared(new THREE.MeshStandardMaterial({ map: headerTex, color: 0xffffff, emissive: 0xffffff, emissiveMap: headerTex, emissiveIntensity: 1.35 })) },
        { geometry: lightGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffe098, emissiveIntensity: 1.85 })) },
      ];
    })(),

    hkRedMinibus: (() => {
      // Iconic Mong Kok 16-Seater Red-Roof Cream Minibus (紅Van, photo-4!) parked in roadside bays
      const bodyGeo = markShared(new THREE.BoxGeometry(2.15, 1.38, 6.2));
      bodyGeo.translate(0, 1.05, 0);
      const roofGeo = markShared(new THREE.BoxGeometry(2.08, 0.72, 6.0));
      roofGeo.translate(0, 2.08, 0);
      const stripeGeo = markShared(new THREE.BoxGeometry(2.20, 0.22, 6.24));
      stripeGeo.translate(0, 1.18, 0);
      const redGeo = mergeGeometries(THREE, [roofGeo, stripeGeo]);
      roofGeo.dispose(); stripeGeo.dispose();
      const glassGeo = markShared(new THREE.BoxGeometry(2.18, 0.56, 5.75));
      glassGeo.translate(0, 1.56, 0.05);
      const wheelParts = [
        [-0.95, 0.42, 1.9], [0.95, 0.42, 1.9], [-0.95, 0.42, -1.9], [0.95, 0.42, -1.9],
      ].map(([wx, wy, wz]) => {
        const w = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 10);
        w.rotateZ(Math.PI / 2);
        w.translate(wx, wy, wz);
        return w;
      });
      const wheelGeo = mergeGeometries(THREE, wheelParts);
      wheelParts.forEach((g) => g.dispose());
      const destBoard = markShared(new THREE.BoxGeometry(0.95, 0.34, 0.12));
      destBoard.translate(0, 1.85, 3.06);
      const tailGeo = markShared(new THREE.BoxGeometry(1.85, 0.22, 0.10));
      tailGeo.translate(0, 0.88, -3.12);
      return [
        { geometry: bodyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xf4e8c6, roughness: 0.44, metalness: 0.18 })) },
        { geometry: redGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xc61822, roughness: 0.36, metalness: 0.28 })) },
        { geometry: glassGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.15, metalness: 0.72 })) },
        { geometry: wheelGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85 })) },
        { geometry: destBoard, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffe46b })) },
        { geometry: tailGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2824 })) },
      ];
    })(),

    hkHighRise: (() => {
      // Iconic Hong Kong slender cruciform 45-story residential tower (-14..+68)
      const hkTex = getHongKongVisualTextures(THREE);
      const coreParts = [
        (() => { const a = new THREE.BoxGeometry(15.5, 82.0, 10.5); a.translate(0, 27.0, 0); return a; })(),
        (() => { const b = new THREE.BoxGeometry(10.5, 82.0, 15.5); b.translate(0, 27.0, 0); return b; })(),
      ];
      const bodyGeo = mergeGeometries(THREE, coreParts);
      coreParts.forEach((g) => g.dispose());
      const capGeo = markShared(new THREE.BoxGeometry(12.0, 3.0, 12.0));
      capGeo.translate(0, 69.5, 0);
      const beaconGeo = markShared(new THREE.SphereGeometry(0.65, 6, 5));
      beaconGeo.translate(0, 72.0, 0);
      return [
        {
          geometry: bodyGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: hkTex.hkHighRiseMap,
            emissive: 0xfff0d4,
            emissiveMap: hkTex.hkHighRiseEmissive,
            emissiveIntensity: 0.88,
            roughness: 0.56,
            metalness: 0.16,
          })),
          useInstanceColor: true,
        },
        { geometry: capGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.62 })) },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2e28 })) },
      ];
    })(),

    hkChtRing: (() => {
      // Authentic Hung Hom Cross-Harbour Tunnel submerged tube (photo-5):
      // Curved cream-beige ribbed/tiled side walls curving into a flat weathered concrete ceiling,
      // continuous bright-white fluorescent strips in both upper coves, raised curbs, and iconic red left fire pipe!
      const innerHalfW = 14.0;
      const topHalfW = 11.4;
      const outerHalfW = 16.4;
      const crownY = 9.2;
      const outerCrownY = 11.6;
      const depth = 10.6;

      // Outer structural dark concrete shell + flat dark weathered ceiling
      const shape = new THREE.Shape();
      shape.moveTo(-outerHalfW, -12.0);
      shape.lineTo(-outerHalfW, outerCrownY);
      shape.lineTo(outerHalfW, outerCrownY);
      shape.lineTo(outerHalfW, -12.0);
      shape.lineTo(innerHalfW, -12.0);
      shape.lineTo(innerHalfW, 1.2);
      shape.quadraticCurveTo(innerHalfW - 0.1, 6.2, topHalfW, crownY);
      shape.lineTo(-topHalfW, crownY);
      shape.quadraticCurveTo(-innerHalfW + 0.1, 6.2, -innerHalfW, 1.2);
      shape.lineTo(-innerHalfW, -12.0);
      shape.closePath();

      const shellGeo = markShared(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }));
      shellGeo.translate(0, 0, -depth / 2);

      // Curved cream-beige ribbed tiled wall lining along both sides (curving inward as height rises, matching photo-5!)
      const wallSegs = [
        { y0: 0.9, y1: 3.1, x0: 13.75, x1: 13.55, tilt: 0.09 },
        { y0: 3.1, y1: 5.5, x0: 13.55, x1: 12.95, tilt: 0.24 },
        { y0: 5.5, y1: 8.1, x0: 12.95, x1: 11.85, tilt: 0.40 },
      ];
      const tileParts = [];
      for (const side of [-1, 1]) {
        for (const seg of wallSegs) {
          const sh = Math.hypot(seg.y1 - seg.y0, seg.x0 - seg.x1);
          const g = new THREE.BoxGeometry(0.26, sh + 0.16, depth * 1.01);
          g.rotateZ(side * seg.tilt);
          g.translate(side * (seg.x0 + seg.x1) * 0.5, (seg.y0 + seg.y1) * 0.5, 0);
          tileParts.push(g);
        }
      }
      const tileGeo = mergeGeometries(THREE, tileParts);
      tileParts.forEach((g) => g.dispose());

      // Procedural cream-beige ribbed/tiled wall texture (subtle vertical arch-rib bands + warm tile sheen)
      const wallCv = document.createElement('canvas');
      wallCv.width = 256; wallCv.height = 256;
      const wc = wallCv.getContext('2d');
      wc.fillStyle = '#e7dcc5';
      wc.fillRect(0, 0, 256, 256);
      // Subtle vertical concrete/tile rib shadow bands like real CHT circular tube lining
      for (let x = 0; x < 256; x += 32) {
        wc.fillStyle = 'rgba(110,98,80,0.16)';
        wc.fillRect(x, 0, 7, 256);
        wc.fillStyle = 'rgba(255,250,238,0.14)';
        wc.fillRect(x + 7, 0, 4, 256);
      }
      // Subtle horizontal tile courses + lower exhaust patina
      wc.fillStyle = 'rgba(90,82,68,0.08)';
      for (let y = 0; y < 256; y += 16) wc.fillRect(0, y, 256, 1);
      const wg = wc.createLinearGradient(0, 0, 0, 256);
      wg.addColorStop(0, 'rgba(255,252,240,0.18)');
      wg.addColorStop(0.55, 'rgba(0,0,0,0)');
      wg.addColorStop(1, 'rgba(72,62,48,0.28)');
      wc.fillStyle = wg;
      wc.fillRect(0, 0, 256, 256);
      const wallTex = new THREE.CanvasTexture(wallCv);
      wallTex.wrapS = THREE.RepeatWrapping;
      wallTex.wrapT = THREE.RepeatWrapping;
      if (THREE.SRGBColorSpace) wallTex.colorSpace = THREE.SRGBColorSpace;
      wallTex.needsUpdate = true;
      markShared(wallTex);

      // Raised concrete curbs, dark horizontal conduit rail, central ceiling concrete seam & upper vent boxes
      const ribParts = [
        (() => { const seam = new THREE.BoxGeometry(1.15, 0.22, depth * 1.01); seam.translate(0, crownY - 0.08, 0); return seam; })(),
        (() => { const cL = new THREE.BoxGeometry(1.55, 0.92, depth * 1.01); cL.translate(-innerHalfW + 0.78, 0.46, 0); return cL; })(),
        (() => { const cR = new THREE.BoxGeometry(1.55, 0.92, depth * 1.01); cR.translate(innerHalfW - 0.78, 0.46, 0); return cR; })(),
        // Mid-wall horizontal steel handrail / cable conduit on both curved walls
        (() => { const rL = new THREE.BoxGeometry(0.14, 0.14, depth * 1.01); rL.translate(-12.95, 5.1, 0); return rL; })(),
        (() => { const rR = new THREE.BoxGeometry(0.14, 0.14, depth * 1.01); rR.translate(12.95, 5.1, 0); return rR; })(),
        // Dark upper-cove exhaust/vent louver housings right below the continuous white light strips
        (() => { const vL = new THREE.BoxGeometry(0.32, 0.46, 2.2); vL.translate(-11.95, 7.65, 0); return vL; })(),
        (() => { const vR = new THREE.BoxGeometry(0.32, 0.46, 2.2); vR.translate(11.95, 7.65, 0); return vR; })(),
      ];
      const ribGeo = mergeGeometries(THREE, ribParts);
      ribParts.forEach((g) => g.dispose());

      // Continuous bright-white Cross-Harbour Tunnel fluorescent light strips tucked in BOTH upper wall-ceiling coves!
      const fluoParts = [
        (() => { const fL = new THREE.BoxGeometry(0.62, 0.34, depth * 1.01); fL.rotateZ(-0.42); fL.translate(-11.65, crownY - 0.58, 0); return fL; })(),
        (() => { const fR = new THREE.BoxGeometry(0.62, 0.34, depth * 1.01); fR.rotateZ(0.42); fR.translate(11.65, crownY - 0.58, 0); return fR; })(),
      ];
      const fluoGeo = mergeGeometries(THREE, fluoParts);
      fluoParts.forEach((g) => g.dispose());

      // Iconic red fire-main pipe running continuously along the lower-left curb (photo-5!)
      const pipeGeo = markShared(new THREE.BoxGeometry(0.24, 0.24, depth * 1.01));
      pipeGeo.translate(-innerHalfW + 1.48, 1.06, 0);

      return [
        { geometry: shellGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x32363e, roughness: 0.84 })) },
        {
          geometry: tileGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: wallTex,
            emissive: 0x5c503e,
            emissiveIntensity: 0.72,
            roughness: 0.34,
            metalness: 0.06,
          })),
        },
        { geometry: ribGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x454b54, roughness: 0.74 })) },
        { geometry: fluoGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xf6fbff })) },
        { geometry: pipeGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xc82424, emissive: 0x3a0808, roughness: 0.42 })) },
      ];
    })(),

    hkNoiseBarrier: (() => {
      // Iconic Island Eastern Corridor curved acoustic noise-barrier canopy (white steel arched ribs + sky-blue translucent panels)
      const baseGeo = markShared(new THREE.BoxGeometry(0.55, 1.35, 11.8));
      baseGeo.translate(0.1, 0.68, 0);

      // Curved steel rib profile: vertical wall rising to 4.1m, then sweeping inward over the highway edge up to 7.1m!
      const ribSegs = [
        { x: 0.0, y: 2.55, w: 0.28, h: 2.6, rot: 0.0 },
        { x: -0.42, y: 4.55, w: 0.26, h: 1.75, rot: 0.44 },
        { x: -1.48, y: 5.88, w: 0.24, h: 1.85, rot: 0.92 },
        { x: -3.05, y: 6.72, w: 0.22, h: 1.95, rot: 1.28 },
      ];
      const frameParts = [];
      // 3 arched white steel ribs per 11.8m bay (matching IEC close-spaced ribbed canopy on 12m pitch)
      for (const rz of [-5.2, 0.0, 5.2]) {
        for (const s of ribSegs) {
          const r = new THREE.BoxGeometry(s.w, s.h, 0.28);
          r.rotateZ(s.rot);
          r.translate(s.x, s.y, rz);
          frameParts.push(r);
        }
      }
      // Horizontal white steel purlins along the curved arch
      for (const p of [
        { x: -0.05, y: 3.75 },
        { x: -0.82, y: 5.25 },
        { x: -2.18, y: 6.38 },
        { x: -3.88, y: 7.02 },
      ]) {
        const purlin = new THREE.BoxGeometry(0.16, 0.16, 11.8);
        purlin.translate(p.x, p.y, 0);
        frameParts.push(purlin);
      }
      const frameGeo = mergeGeometries(THREE, frameParts);
      frameParts.forEach((g) => g.dispose());

      // Segmented translucent sky-blue polycarbonate acoustic panels following the arch
      const panelParts = [];
      for (const s of ribSegs) {
        const pan = new THREE.BoxGeometry(0.10, s.h - 0.08, 11.65);
        pan.rotateZ(s.rot);
        pan.translate(s.x + 0.02, s.y, 0);
        panelParts.push(pan);
      }
      const panelGeo = mergeGeometries(THREE, panelParts);
      panelParts.forEach((g) => g.dispose());

      return [
        { geometry: baseGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xb6bec6, roughness: 0.86 })) },
        { geometry: frameGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xeef3f8, metalness: 0.32, roughness: 0.36 })) },
        {
          geometry: panelGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0x5ab8f0,
            emissive: 0x164c72,
            emissiveIntensity: 0.24,
            transparent: true,
            opacity: 0.48,
            roughness: 0.16,
            metalness: 0.25,
          })),
        },
      ];
    })(),

    tsingMaDeckBay: (() => {
      // 12m Tsing Ma Bridge double-deck typhoon-resistant steel truss fascia (right-side orientation; mirror rotY=PI for left)
      const depth = 12.0;
      const bodyParts = [
        // Lower enclosed railway deck box (Airport Express / Tung Chung Line) + lower structural soffit
        (() => { const box = new THREE.BoxGeometry(2.6, 7.2, depth); box.translate(0.9, -3.7, 0); return box; })(),
        // Aerodynamic triangular wind-vane bullnose projecting outward from the fascia edge
        (() => { const nose = new THREE.BoxGeometry(1.5, 1.35, depth); nose.rotateZ(0.55); nose.translate(2.55, -1.6, 0); return nose; })(),
        (() => { const nose2 = new THREE.BoxGeometry(1.5, 1.35, depth); nose2.rotateZ(-0.55); nose2.translate(2.55, -3.1, 0); return nose2; })(),
        // Raised concrete highway walkway curb + inner steel barrier parapet
        (() => { const curb = new THREE.BoxGeometry(1.2, 0.92, depth); curb.translate(0.22, 0.44, 0); return curb; })(),
        // Suspender cable deck anchor gusset block
        (() => { const gus = new THREE.BoxGeometry(0.95, 1.35, 1.05); gus.translate(1.55, 0.95, 0); return gus; })(),
      ];
      const bodyGeo = mergeGeometries(THREE, bodyParts);
      bodyParts.forEach((g) => g.dispose());

      // Silver-grey stainless wind-vane guardrails, longitudinal beams & truss stiffener ribs
      const railParts = [
        (() => { const r1 = new THREE.BoxGeometry(0.14, 0.14, depth); r1.translate(0.06, 1.18, 0); return r1; })(),
        (() => { const r2 = new THREE.BoxGeometry(0.14, 0.14, depth); r2.translate(0.06, 1.56, 0); return r2; })(),
        (() => { const r3 = new THREE.BoxGeometry(0.14, 0.12, depth); r3.translate(0.06, 1.92, 0); return r3; })(),
      ];
      for (const rz of [-4.5, -1.5, 1.5, 4.5]) {
        const post = new THREE.BoxGeometry(0.14, 1.25, 0.14);
        post.translate(0.08, 1.38, rz);
        railParts.push(post);
        // External diagonal truss web bracing over the lower rail deck
        const rib = new THREE.BoxGeometry(0.28, 6.8, 0.24);
        rib.rotateX(rz > 0 ? 0.36 : -0.36);
        rib.translate(2.22, -3.65, rz);
        railParts.push(rib);
      }
      const railGeo = mergeGeometries(THREE, railParts);
      railParts.forEach((g) => g.dispose());

      // Dark horizontal typhoon louver slots exposing the enclosed lower-deck railway corridor
      const louverParts = [];
      for (const ly of [-1.45, -2.65, -4.35, -5.55]) {
        const slot = new THREE.BoxGeometry(0.18, 0.62, depth - 0.5);
        slot.translate(2.14, ly, 0);
        louverParts.push(slot);
      }
      const louverGeo = mergeGeometries(THREE, louverParts);
      louverParts.forEach((g) => g.dispose());

      return [
        { geometry: bodyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xbac3cd, metalness: 0.38, roughness: 0.52 })) },
        { geometry: railGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.58, roughness: 0.34 })) },
        { geometry: louverGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2a333e, roughness: 0.85, metalness: 0.2 })) },
      ];
    })(),

    hkModernTunnelRing: (() => {
      // Modern HK highway tunnel ring (Cheung Tsing Tunnel & Western Harbour Crossing):
      // Clean silver-grey ceramic tiled walls, chamfered haunches, raised concrete walkways,
      // flat dark acoustic ceiling, continuous cool-white LED coves & overhead lane-arrow gantry bracket.
      const innerHalfW = 14.0;
      const topHalfW = 12.1;
      const outerHalfW = 16.4;
      const crownY = 9.2;
      const outerCrownY = 11.6;
      const depth = 10.6;

      const shape = new THREE.Shape();
      shape.moveTo(-outerHalfW, -12.0);
      shape.lineTo(-outerHalfW, outerCrownY);
      shape.lineTo(outerHalfW, outerCrownY);
      shape.lineTo(outerHalfW, -12.0);
      shape.lineTo(innerHalfW, -12.0);
      shape.lineTo(innerHalfW, 6.2);
      shape.lineTo(topHalfW, crownY);
      shape.lineTo(-topHalfW, crownY);
      shape.lineTo(-innerHalfW, 6.2);
      shape.lineTo(-innerHalfW, -12.0);
      shape.closePath();

      const shellGeo = markShared(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
      shellGeo.translate(0, 0, -depth / 2);

      // Procedural silver-grey modern tunnel tile canvas texture
      const wcCv = document.createElement('canvas');
      wcCv.width = 256; wcCv.height = 256;
      const wc = wcCv.getContext('2d');
      wc.fillStyle = '#d4dce4';
      wc.fillRect(0, 0, 256, 256);
      wc.fillStyle = 'rgba(84,96,110,0.14)';
      for (let x = 0; x < 256; x += 32) wc.fillRect(x, 0, 2, 256);
      for (let y = 0; y < 256; y += 32) wc.fillRect(0, y, 256, 2);
      // Lower charcoal dado skirting + subtle safety stripe
      wc.fillStyle = '#4c5866';
      wc.fillRect(0, 224, 256, 32);
      wc.fillStyle = '#d98a1c';
      wc.fillRect(0, 218, 256, 6);
      const wg = wc.createLinearGradient(0, 0, 0, 256);
      wg.addColorStop(0, 'rgba(245,250,255,0.22)');
      wg.addColorStop(0.7, 'rgba(0,0,0,0)');
      wg.addColorStop(1, 'rgba(38,44,52,0.28)');
      wc.fillStyle = wg;
      wc.fillRect(0, 0, 256, 256);
      const wallTex = new THREE.CanvasTexture(wcCv);
      wallTex.wrapS = THREE.RepeatWrapping;
      wallTex.wrapT = THREE.RepeatWrapping;
      if (THREE.SRGBColorSpace) wallTex.colorSpace = THREE.SRGBColorSpace;
      wallTex.needsUpdate = true;
      markShared(wallTex);

      const wallParts = [];
      for (const side of [-1, 1]) {
        const w = new THREE.BoxGeometry(0.24, 5.5, depth * 1.01);
        w.translate(side * (innerHalfW - 0.14), 3.65, 0);
        wallParts.push(w);
        const chamfer = new THREE.BoxGeometry(0.24, 3.65, depth * 1.01);
        chamfer.rotateZ(side * 0.56);
        chamfer.translate(side * ((innerHalfW + topHalfW) * 0.5 - 0.1), 7.68, 0);
        wallParts.push(chamfer);
      }
      const wallGeo = mergeGeometries(THREE, wallParts);
      wallParts.forEach((g) => g.dispose());

      const trimParts = [
        // Raised concrete walkways
        (() => { const cL = new THREE.BoxGeometry(1.5, 0.92, depth * 1.01); cL.translate(-innerHalfW + 0.75, 0.46, 0); return cL; })(),
        (() => { const cR = new THREE.BoxGeometry(1.5, 0.92, depth * 1.01); cR.translate(innerHalfW - 0.75, 0.46, 0); return cR; })(),
        // Overhead steel lane-control / sign mounting bar + central exhaust grille beam
        (() => { const bar = new THREE.BoxGeometry(16.0, 0.24, 0.36); bar.translate(0, crownY - 0.72, 0); return bar; })(),
        (() => { const sL = new THREE.BoxGeometry(0.22, 0.65, 0.28); sL.translate(-6.5, crownY - 0.32, 0); return sL; })(),
        (() => { const sR = new THREE.BoxGeometry(0.22, 0.65, 0.28); sR.translate(6.5, crownY - 0.32, 0); return sR; })(),
        // Compact paired ceiling jet fan cylinders
        (() => { const jfL = new THREE.CylinderGeometry(0.42, 0.42, 1.9, 8); jfL.rotateX(Math.PI / 2); jfL.translate(-5.2, crownY - 0.95, 0); return jfL; })(),
        (() => { const jfR = new THREE.CylinderGeometry(0.42, 0.42, 1.9, 8); jfR.rotateX(Math.PI / 2); jfR.translate(5.2, crownY - 0.95, 0); return jfR; })(),
      ];
      const trimGeo = mergeGeometries(THREE, trimParts);
      trimParts.forEach((g) => g.dispose());

      const ledParts = [
        (() => { const lL = new THREE.BoxGeometry(0.58, 0.28, depth * 1.01); lL.rotateZ(-0.56); lL.translate(-12.2, crownY - 0.52, 0); return lL; })(),
        (() => { const lR = new THREE.BoxGeometry(0.58, 0.28, depth * 1.01); lR.rotateZ(0.56); lR.translate(12.2, crownY - 0.52, 0); return lR; })(),
        (() => { const cBar = new THREE.BoxGeometry(0.42, 0.16, depth * 0.72); cBar.translate(0, crownY - 0.14, 0); return cBar; })(),
      ];
      const ledGeo = mergeGeometries(THREE, ledParts);
      ledParts.forEach((g) => g.dispose());

      // Glowing amber roadside cat's-eye curb markers along both walkways (high-speed rhythm!)
      const studParts = [
        (() => { const sL = new THREE.BoxGeometry(0.18, 0.20, 1.35); sL.translate(-innerHalfW + 1.52, 0.72, 0); return sL; })(),
        (() => { const sR = new THREE.BoxGeometry(0.18, 0.20, 1.35); sR.translate(innerHalfW - 1.52, 0.72, 0); return sR; })(),
      ];
      const studGeo = mergeGeometries(THREE, studParts);
      studParts.forEach((g) => g.dispose());

      const exitGeo = markShared(new THREE.BoxGeometry(0.18, 0.62, 1.15));
      exitGeo.translate(-innerHalfW + 0.34, 2.35, 0);

      return [
        { geometry: shellGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.86 })) },
        {
          geometry: wallGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: wallTex,
            emissive: 0x4b5c6e,
            emissiveIntensity: 0.62,
            roughness: 0.26,
            metalness: 0.16,
          })),
        },
        { geometry: trimGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x56606d, roughness: 0.66, metalness: 0.25 })) },
        { geometry: ledGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xf4f9ff })) },
        { geometry: studGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffaa28 })) },
        { geometry: exitGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x2de07a })) },
      ];
    })(),

    hkCwbTunnelRing: (() => {
      // Central–Wan Chai Bypass Tunnel signature ring:
      // Glossy off-white Vitreous Enamel (VE) panels + glowing cyan-teal architectural accent band,
      // crisp overhead portal ribs, dual ice-white LED coves & rhythmic cyan/amber walkway safety reflectors!
      const innerHalfW = 14.0;
      const outerHalfW = 16.4;
      const crownY = 8.9;
      const outerCrownY = 11.4;
      const depth = 10.6;

      const shape = new THREE.Shape();
      shape.moveTo(-outerHalfW, -12.0);
      shape.lineTo(-outerHalfW, outerCrownY);
      shape.lineTo(outerHalfW, outerCrownY);
      shape.lineTo(outerHalfW, -12.0);
      shape.lineTo(innerHalfW, -12.0);
      shape.lineTo(innerHalfW, crownY);
      shape.lineTo(-innerHalfW, crownY);
      shape.lineTo(-innerHalfW, -12.0);
      shape.closePath();

      const shellGeo = markShared(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
      shellGeo.translate(0, 0, -depth / 2);

      // Glossy off-white Vitreous Enamel (VE) wall panels texture
      const veCv = document.createElement('canvas');
      veCv.width = 256; veCv.height = 256;
      const vc = veCv.getContext('2d');
      vc.fillStyle = '#eef2f4';
      vc.fillRect(0, 0, 256, 256);
      // Crisp large modular VE panel seams
      vc.fillStyle = 'rgba(72,88,104,0.22)';
      for (let x = 0; x < 256; x += 64) vc.fillRect(x, 0, 2, 256);
      for (let y = 0; y < 256; y += 64) vc.fillRect(0, y, 256, 2);
      // Subtle cool architectural sheen gradient
      const vg = vc.createLinearGradient(0, 0, 0, 256);
      vg.addColorStop(0, 'rgba(220,244,255,0.28)');
      vg.addColorStop(0.65, 'rgba(255,255,255,0)');
      vg.addColorStop(1, 'rgba(54,68,82,0.16)');
      vc.fillStyle = vg;
      vc.fillRect(0, 0, 256, 256);
      const veTex = new THREE.CanvasTexture(veCv);
      veTex.wrapS = THREE.RepeatWrapping;
      veTex.wrapT = THREE.RepeatWrapping;
      if (THREE.SRGBColorSpace) veTex.colorSpace = THREE.SRGBColorSpace;
      veTex.needsUpdate = true;
      markShared(veTex);

      const veParts = [];
      for (const side of [-1, 1]) {
        const p = new THREE.BoxGeometry(0.24, 8.2, depth * 1.01);
        p.translate(side * (innerHalfW - 0.14), 4.95, 0);
        veParts.push(p);
      }
      const veGeo = mergeGeometries(THREE, veParts);
      veParts.forEach((g) => g.dispose());

      // Signature CWB glowing cyan-teal architectural accent band along both VE walls
      const stripeParts = [];
      for (const side of [-1, 1]) {
        const s = new THREE.BoxGeometry(0.28, 0.78, depth * 1.01);
        s.translate(side * (innerHalfW - 0.18), 3.15, 0);
        stripeParts.push(s);
      }
      const stripeGeo = mergeGeometries(THREE, stripeParts);
      stripeParts.forEach((g) => g.dispose());

      // Raised concrete walkways + sleek metallic overhead ribs & ventilation duct seams
      const curbParts = [
        (() => { const cL = new THREE.BoxGeometry(1.45, 0.90, depth * 1.01); cL.translate(-innerHalfW + 0.73, 0.45, 0); return cL; })(),
        (() => { const cR = new THREE.BoxGeometry(1.45, 0.90, depth * 1.01); cR.translate(innerHalfW - 0.73, 0.45, 0); return cR; })(),
        (() => { const dL = new THREE.BoxGeometry(0.26, 0.14, depth * 1.01); dL.translate(-6.2, crownY - 0.08, 0); return dL; })(),
        (() => { const dR = new THREE.BoxGeometry(0.26, 0.14, depth * 1.01); dR.translate(6.2, crownY - 0.08, 0); return dR; })(),
        (() => { const rib = new THREE.BoxGeometry(27.2, 0.24, 0.36); rib.translate(0, crownY - 0.14, 0); return rib; })(),
        // Dark navy thin lower accent trim under teal band
        (() => { const tL = new THREE.BoxGeometry(0.29, 0.14, depth * 1.01); tL.translate(-innerHalfW + 0.18, 2.70, 0); return tL; })(),
        (() => { const tR = new THREE.BoxGeometry(0.29, 0.14, depth * 1.01); tR.translate(innerHalfW - 0.18, 2.70, 0); return tR; })(),
      ];
      const curbGeo = mergeGeometries(THREE, curbParts);
      curbParts.forEach((g) => g.dispose());

      // Dual sleek ice-blue/white LED cove lighting strips tucked along flat ceiling shoulders
      const ledParts = [
        (() => { const lL = new THREE.BoxGeometry(0.82, 0.22, depth * 1.01); lL.translate(-innerHalfW + 1.2, crownY - 0.16, 0); return lL; })(),
        (() => { const lR = new THREE.BoxGeometry(0.82, 0.22, depth * 1.01); lR.translate(innerHalfW - 1.2, crownY - 0.16, 0); return lR; })(),
        (() => { const cMidL = new THREE.BoxGeometry(0.36, 0.14, depth * 0.85); cMidL.translate(-3.4, crownY - 0.08, 0); return cMidL; })(),
        (() => { const cMidR = new THREE.BoxGeometry(0.36, 0.14, depth * 0.85); cMidR.translate(3.4, crownY - 0.08, 0); return cMidR; })(),
      ];
      const ledGeo = mergeGeometries(THREE, ledParts);
      ledParts.forEach((g) => g.dispose());

      // Glowing cyan-blue & amber roadside curb reflector markers for crisp high-speed perspective
      const cwbStudParts = [
        (() => { const sL = new THREE.BoxGeometry(0.18, 0.20, 1.45); sL.translate(-innerHalfW + 1.48, 0.72, 0); return sL; })(),
        (() => { const sR = new THREE.BoxGeometry(0.18, 0.20, 1.45); sR.translate(innerHalfW - 1.48, 0.72, 0); return sR; })(),
      ];
      const cwbStudGeo = mergeGeometries(THREE, cwbStudParts);
      cwbStudParts.forEach((g) => g.dispose());

      const markerGeo = markShared(new THREE.BoxGeometry(0.18, 0.68, 1.3));
      markerGeo.translate(innerHalfW - 0.34, 2.15, 0);

      return [
        { geometry: shellGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x2c333c, roughness: 0.78 })) },
        {
          geometry: veGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: veTex,
            emissive: 0x5c7486,
            emissiveIntensity: 0.68,
            roughness: 0.18,
            metalness: 0.16,
          })),
        },
        {
          geometry: stripeGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0x20a4c2,
            emissive: 0x105b70,
            emissiveIntensity: 0.62,
            roughness: 0.22,
            metalness: 0.18,
          })),
        },
        { geometry: curbGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.62 })) },
        { geometry: ledGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xedfaff })) },
        { geometry: cwbStudGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x32e0ff })) },
        { geometry: markerGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0x26ea7c })) },
      ];
    })(),

    hkHarbourBoat: (() => {
      // Illuminated Victoria Harbour yacht / Star Ferry / Typhoon Shelter boat
      const hullParts = [
        (() => { const h = new THREE.BoxGeometry(4.2, 1.6, 13.5); h.translate(0, 0.6, 0); return h; })(),
        (() => { const cab = new THREE.BoxGeometry(3.4, 1.8, 7.6); cab.translate(0, 2.2, 0.5); return cab; })(),
      ];
      const hullGeo = mergeGeometries(THREE, hullParts);
      hullParts.forEach((g) => g.dispose());
      const glowWin = markShared(new THREE.BoxGeometry(3.52, 0.85, 6.8));
      glowWin.translate(0, 2.2, 0.5);
      const mastLight = markShared(new THREE.SphereGeometry(0.32, 6, 5));
      mastLight.translate(0, 4.0, -2.5);
      return [
        { geometry: hullGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xedf2f7, roughness: 0.42 })), useInstanceColor: true },
        { geometry: glowWin, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffe49c })) },
        { geometry: mastLight, material: markShared(new THREE.MeshBasicMaterial({ color: 0x4effc8 })) },
      ];
    })(),
  };

  cache.props = props;
  return props;
}

// ============================================================================
// HERO STANDALONE LANDMARKS, BILLBOARDS, SIGNS & OVERHEAD GANTRIES
// ============================================================================
export function createAlpineArch(THREE, textures, spanWidth = 28) {
  const g = new THREE.Group();
  const mat = markShared(new THREE.MeshStandardMaterial({
    color: 0x6f7d8f,
    bumpMap: textures.cliffRockBump || textures.canyonRockBump,
    bumpScale: 0.12,
    roughness: 0.94,
    flatShading: true,
  }));

  const half = spanWidth / 2;
  const archShape = new THREE.Shape();
  archShape.moveTo(-(half + 8.5), 0);
  archShape.lineTo(-(half + 6.4), 18.8);
  archShape.quadraticCurveTo(0, 23.0, half + 6.4, 18.8);
  archShape.lineTo(half + 8.5, 0);
  archShape.lineTo(half + 1.8, 0);
  archShape.lineTo(half + 1.1, 10.6);
  archShape.quadraticCurveTo(0, 14.4, -(half + 1.1), 10.6);
  archShape.lineTo(-(half + 1.8), 0);
  archShape.closePath();

  const geo = new THREE.ExtrudeGeometry(archShape, { depth: 7.2, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.65, bevelSegments: 1 });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 11.4;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

export function createCanyonArch(THREE, textures, spanWidth = 28) {
  const g = new THREE.Group();
  const mat = markShared(new THREE.MeshStandardMaterial({
    color: 0xc9734a,
    map: textures.canyonRock,
    roughnessMap: textures.canyonRockRoughness,
    bumpMap: textures.canyonRockBump,
    bumpScale: 0.12,
    roughness: 0.95,
    flatShading: true,
  }));

  const half = spanWidth / 2;
  const archShape = new THREE.Shape();
  archShape.moveTo(-(half + 8.5), 0);
  archShape.lineTo(-(half + 6.0), 19.5);
  archShape.quadraticCurveTo(0, 23.8, half + 6.0, 19.5);
  archShape.lineTo(half + 8.5, 0);
  archShape.lineTo(half - 0.5, 0);
  archShape.lineTo(half - 0.5, 11.5);
  archShape.quadraticCurveTo(0, 17.6, -(half - 0.5), 11.5);
  archShape.lineTo(-(half - 0.5), 0);
  archShape.closePath();

  const geo = new THREE.ExtrudeGeometry(archShape, {
    depth: 9.5,
    bevelEnabled: true,
    bevelThickness: 0.85,
    bevelSize: 0.75,
    bevelSegments: 2,
  });
  geo.translate(0, -1.2, -4.75);
  const arch = new THREE.Mesh(geo, mat);
  arch.castShadow = true;
  arch.receiveShadow = true;
  g.add(arch);
  return g;
}

// Golden Cliffside coastal gallery overpass (solid mountain rock wall on left, ribbed concrete columns on ocean side!)
export function createCliffOverpass(THREE, textures, spanWidth = 28) {
  const g = new THREE.Group();
  const concreteMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xc8b8a4,
    roughness: 0.86,
    metalness: 0.06,
  }));
  const cliffMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x9c5742,
    map: textures.cliffRock || textures.canyonRock,
    roughnessMap: textures.cliffRockRoughness || textures.canyonRockRoughness,
    bumpMap: textures.cliffRockBump || textures.canyonRockBump,
    bumpScale: 0.12,
    roughness: 0.95,
    flatShading: true,
  }));
  const lampMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd282 }));

  const half = spanWidth / 2;
  const length = 26;
  const roofY = 9.4;

  // Solid rocky mountain buttress wall on left side
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(5.5, roofY + 3.0, length + 2.0), cliffMat);
  leftWall.position.set(-(half + 2.5), (roofY + 2.0) * 0.5, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  g.add(leftWall);

  // Heavy cantilevered concrete gallery roof slab + rocky overhang cap
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 5.5, 1.4, length), concreteMat);
  roofSlab.position.set(-1.2, roofY, 0);
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  g.add(roofSlab);

  const rockCap = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 3.0, 2.2, length - 1.5), cliffMat);
  rockCap.position.set(-2.2, roofY + 1.6, 0);
  g.add(rockCap);

  // Open ocean-side colonnade pillars framing golden sunset glare over the sea
  for (let z = -length * 0.42; z <= length * 0.42 + 0.1; z += 5.4) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.15, roofY, 1.35), concreteMat);
    col.position.set(half + 0.5, roofY * 0.5, z);
    col.castShadow = true;
    g.add(col);
  }
  // Overhead gallery warm tunnel ceiling strips
  for (const lz of [-7.5, 0, 7.5]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.14, 0.45), lampMat);
    strip.position.set(0, roofY - 0.76, lz);
    g.add(strip);
  }
  return g;
}

// Mirage Desert glowing retro 1980s roadside motel / diner neon pole sign
export function createDesertNeonSign(THREE, textures, title, sub, accentHex = '#ff4db8') {
  const g = new THREE.Group();
  const poleMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4a3d3d, metalness: 0.62, roughness: 0.48 }));
  const neonMat = new THREE.MeshBasicMaterial({ color: accentHex });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 9.6, 8), poleMat);
  pole.position.set(0, 4.8, 0);
  pole.castShadow = true;
  g.add(pole);

  const signBox = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 0.44), poleMat);
  signBox.position.set(0, 7.6, 0);
  signBox.castShadow = true;
  g.add(signBox);

  const bbTex = textures.makeBillboardTexture(title, sub, accentHex);
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bbTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: bbTex.userData?.emissiveMap || null,
    emissiveIntensity: 1.45,
    roughness: 0.4,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 3.2), faceMat);
  face.position.set(0, 7.6, 0.24);
  g.add(face);

  // Retro neon border tubes + glowing rooftop starburst arrow
  for (const by of [9.45, 5.75]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.13, 0.14), neonMat);
    bar.position.set(0, by, 0.26);
    g.add(bar);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), neonMat);
  star.position.set(0, 10.25, 0.1);
  g.add(star);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: accentHex,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.set(0, 9.8, 0.45);
  halo.scale.set(5.4, 3.2, 1);
  g.add(halo);
  return g;
}

// Bayfront Viaduct illuminated cable-stayed suspension tower with stay cables & aviation beacons
export function createViaductTower(THREE, textures, spanWidth = 26) {
  const g = new THREE.Group();
  const towerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xb8c4d4,
    metalness: 0.42,
    roughness: 0.42,
  }));
  const cableMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xdbe6f4,
    metalness: 0.72,
    roughness: 0.28,
  }));
  const cyanNeon = markShared(new THREE.MeshBasicMaterial({ color: 0x38e8ff }));
  const amberNeon = markShared(new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  const beaconMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff3b3b }));

  const half = spanWidth / 2;
  const towerH = 34.0;
  const subH = 14.0;

  for (const side of [-1, 1]) {
    // Sleek tapered concrete-steel bridge pylon extending down into bay water
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.55, towerH + subH, 2.2), towerMat);
    pylon.position.set(side * half, (towerH - subH) * 0.5, 0);
    pylon.castShadow = true;
    g.add(pylon);

    // Architectural glowing vertical twilight accent strip along inner pylon face
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, towerH - 4.0, 0.28), cyanNeon);
    strip.position.set(side * (half - 0.80), towerH * 0.5 + 1.0, 0);
    g.add(strip);

    // Top red aviation warning beacon + glow sprite
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), beaconMat);
    beacon.position.set(side * half, towerH + 0.4, 0);
    g.add(beacon);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xff453a,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(side * half, towerH + 0.4, 0);
    halo.scale.set(3.4, 3.4, 1);
    g.add(halo);

    // Fan of diagonal stay cables anchoring from upper pylon down to deck edge forward & aft
    for (const dir of [-1, 1]) {
      for (let c = 0; c < 4; c++) {
        const yTop = 18.0 + c * 4.2;
        const zDeck = dir * (11.0 + c * 9.5);
        const dx = 0;
        const dy = yTop - 0.8;
        const dz = zDeck;
        const len = Math.hypot(dx, dy, dz);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 5), cableMat);
        cable.position.set(side * (half - 0.35), (yTop + 0.8) * 0.5, zDeck * 0.5);
        cable.rotation.x = Math.atan2(zDeck, dy);
        g.add(cable);
      }
    }
  }

  // Twin upper portal crossbeams connecting left & right pylons high above expressway
  for (const cy of [15.5, 29.5]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.6, 1.35, 1.8), towerMat);
    beam.position.set(0, cy, 0);
    g.add(beam);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(spanWidth - 1.5, 0.18, 0.22), cy < 20 ? amberNeon : cyanNeon);
    accent.position.set(0, cy - 0.72, 0.92);
    g.add(accent);
  }

  return g;
}

export function createLighthouse(THREE, textures) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.8, 2.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x6f7c87, roughness: 0.92, flatShading: true })
  );
  base.position.y = 1.4;
  g.add(base);

  const towerWhite = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.6 });
  const towerRed = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.55 });
  for (let i = 0; i < 4; i++) {
    const rB = 2.1 - i * 0.25;
    const rT = 1.85 - i * 0.25;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, 3.8, 12), i % 2 === 0 ? towerWhite : towerRed);
    seg.position.y = 4.6 + i * 3.7;
    seg.castShadow = true;
    g.add(seg);
  }
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 2.1, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3a8 })
  );
  lantern.position.y = 18.2;
  g.add(lantern);

  const dome = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.6, 12), towerRed);
  dome.position.y = 19.9;
  g.add(dome);

  // Rotating golden light beam
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 18.2;
  const beamGeo = new THREE.ConeGeometry(2.8, 18, 10, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  beamGeo.translate(9, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff2a6,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  beamGroup.add(new THREE.Mesh(beamGeo, beamMat));
  g.add(beamGroup);
  g.userData.beamGroup = beamGroup;
  void textures;
  return g;
}

export function createBillboard(THREE, textures, title, sub, accentHex, neon = false) {
  const g = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, metalness: 0.68, roughness: 0.36 });
  for (const lx of [-2.8, 2.8]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.2, 8), legMat);
    leg.position.set(lx, 3.1, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8.9, 4.7, 0.38), legMat);
  frame.position.set(0, 6.8, 0);
  frame.castShadow = true;
  g.add(frame);

  const bbTex = textures.makeBillboardTexture(title, sub, accentHex);
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bbTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: bbTex.userData?.emissiveMap || null,
    emissiveIntensity: neon ? 1.35 : 0.55,
    roughness: 0.44,
    metalness: 0.10,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.1), faceMat);
  face.position.set(0, 6.8, 0.21);
  g.add(face);

  if (neon) {
    const tubeMat = new THREE.MeshBasicMaterial({ color: accentHex });
    for (const [w, h, yOff] of [[8.6, 0.12, 9.02], [8.6, 0.12, 4.58]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), tubeMat);
      bar.position.set(0, yOff, 0.26);
      g.add(bar);
    }
    for (const sx of [-2.5, 2.5]) {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.glow,
          color: accentHex,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.position.set(sx, 8.95, 0.45);
      glow.scale.set(3.2, 1.8, 1);
      g.add(glow);
    }
  }
  return g;
}

export function createChevronSign(THREE, dir = 1) {
  const cache = getCache(THREE);
  if (!cache.chevronTex[dir]) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#18202c';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64 - dir * 24, 24);
    ctx.lineTo(64 + dir * 24, 64);
    ctx.lineTo(64 - dir * 24, 104);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    markShared(tex);
    cache.chevronTex[dir] = {
      postGeo: markShared(new THREE.CylinderGeometry(0.09, 0.11, 2.8, 6)),
      postMat: markShared(new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.4 })),
      boardGeo: markShared(new THREE.BoxGeometry(1.6, 1.6, 0.12)),
      boardMat: markShared(new THREE.MeshBasicMaterial({ map: tex })),
    };
  }
  const ca = cache.chevronTex[dir];
  const g = new THREE.Group();
  const post = new THREE.Mesh(ca.postGeo, ca.postMat);
  post.position.y = 1.4;
  g.add(post);
  const board = new THREE.Mesh(ca.boardGeo, ca.boardMat);
  board.position.y = 2.6;
  g.add(board);
  return g;
}

export function createOverheadGantry(THREE, textures, type, title, subtitle, spanWidth = 22) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d9cb0, metalness: 0.74, roughness: 0.30 });
  const height = 9.8;

  for (const sx of [-spanWidth / 2, spanWidth / 2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, height, 0.85), steel);
    col.position.set(sx, height / 2, 0);
    col.castShadow = true;
    g.add(col);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.5), steel);
    foot.position.set(sx, 0.3, 0);
    g.add(foot);
  }

  // Steel support beam stays cleanly BEHIND the banner (front face at z = +0.34)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.4, 0.62, 0.68), steel);
  beam.position.set(0, height - 0.32, 0);
  beam.castShadow = true;
  g.add(beam);

  const bannerTex = textures.makeGantryBanner(type, title, subtitle);
  const signW = Math.min(spanWidth - 1.2, 18.5);
  const signH = signW * 0.23;
  const signY = height - signH * 0.44;

  // Short steel brackets bolting the banner frame in front of the crossbar
  for (const bx of [-signW * 0.32, signW * 0.32]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.32), steel);
    bracket.position.set(bx, height - 0.32, 0.42);
    g.add(bracket);
  }

  // Banner backing (z = 0.40..0.76) and front graphic (z = 0.78) sit 100% proud of the beam
  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.3, 0.36), steel);
  boardBack.position.set(0, signY, 0.58);
  g.add(boardBack);
  const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshBasicMaterial({ map: bannerTex }));
  boardFront.position.set(0, signY, 0.78);
  g.add(boardFront);
  return g;
}

// Upgraded 3D truss highway gantry ahead of the stage fork (diegetic route-split readability!)
export function createForkGantry(THREE, textures, leftLabel, rightLabel, spanWidth = 26) {
  const ht = getHelperTextures(THREE);
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa8ba, metalness: 0.76, roughness: 0.30 });
  const height = 10.6;
  const trussW = 1.05;

  // Twin steel lattice tower columns (4 corner posts + cross-bracing)
  const postGeo = new THREE.BoxGeometry(0.22, height, 0.22);
  const braceGeo = new THREE.BoxGeometry(trussW + 0.16, 0.14, 0.14);
  for (const sx of [-spanWidth / 2, spanWidth / 2]) {
    const colGrp = new THREE.Group();
    colGrp.position.x = sx;
    for (const [ox, oz] of [[-trussW / 2, -0.35], [trussW / 2, -0.35], [-trussW / 2, 0.35], [trussW / 2, 0.35]]) {
      const p = new THREE.Mesh(postGeo, steel);
      p.position.set(ox, height / 2, oz);
      p.castShadow = true;
      colGrp.add(p);
    }
    for (let y = 1.6; y < height; y += 2.2) {
      const br = new THREE.Mesh(braceGeo, steel);
      br.position.set(0, y, 0.35);
      colGrp.add(br);
      const brB = new THREE.Mesh(braceGeo, steel);
      brB.position.set(0, y, -0.35);
      colGrp.add(brB);
    }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 1.4), steel);
    foot.position.y = 0.32;
    colGrp.add(foot);
    g.add(colGrp);
  }

  // Overhead double-chord truss bridge beam
  for (const by of [height - 1.2, height - 0.1]) {
    const chord = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + trussW + 1.0, 0.26, 0.85), steel);
    chord.position.set(0, by, 0);
    g.add(chord);
  }
  for (let x = -spanWidth / 2; x <= spanWidth / 2; x += 2.4) {
    const vert = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.72), steel);
    vert.position.set(x, height - 0.65, 0);
    g.add(vert);
  }

  // High-contrast emissive dual-route sign panel
  const { map, emMap } = ht.makeForkCanvasTex(leftLabel, rightLabel);
  const signW = Math.min(spanWidth - 1.2, 22.0);
  const signH = signW * 0.25;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.38, signH + 0.38, 0.38), steel);
  backing.position.set(0, height - signH * 0.32, 0.26);
  g.add(backing);

  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: emMap,
      emissiveIntensity: 0.72,
      roughness: 0.42,
    })
  );
  front.position.set(0, height - signH * 0.32, 0.47);
  g.add(front);

  // Twin top amber highway warning beacons with additive halos seated cleanly above sign top edge
  const beaconY = height - signH * 0.32 + signH * 0.5 + 0.42;
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffd24d });
  for (const bx of [-signW * 0.35, signW * 0.35]) {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), steel);
    stem.position.set(bx, beaconY - 0.20, 0.30);
    g.add(stem);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), beaconMat);
    b.position.set(bx, beaconY, 0.30);
    g.add(b);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xffb840,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(bx, beaconY, 0.42);
    halo.scale.set(2.4, 2.4, 1);
    g.add(halo);
  }

  return g;
}

export function createImpactBarrels(THREE) {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffc81f, roughness: 0.45 });
  const black = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.7 });
  const coords = [
    [0, 0],
    [-0.95, 1.15],
    [0.95, 1.15],
    [-1.85, 2.35],
    [1.85, 2.35],
  ];
  for (const [x, z] of coords) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.15, 12), yellow);
    b.position.set(x, 0.575, z);
    b.castShadow = true;
    g.add(b);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.16, 12), black);
    lid.position.set(x, 1.12, z);
    g.add(lid);
  }
  return g;
}

// ============================================================================
// TOKYO C1 / HARBOR TUNNEL / TOKYO PORT STANDALONE HERO LANDMARKS
// ============================================================================
export function createJapaneseSignGantry(
  THREE,
  textures,
  routeCode = 'C1',
  jpText = '銀座  霞が関  芝浦',
  enText = 'GINZA · KASUMIGASEKI · SHIBAURA',
  spanWidth = 28
) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c6776, metalness: 0.72, roughness: 0.34 }));
  const half = spanWidth / 2;

  // Support legs with deep -14 buried footings
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 24.5, 0.85), steelMat);
    leg.position.set(side * (half + 0.9), -1.75, 0); // spans y = -14.0 to +10.5
    g.add(leg);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 2.8, 0.85, 0.85), steelMat);
  truss.position.set(0, 10.1, 0);
  g.add(truss);

  const signTex = textures.makeJapaneseSignTexture
    ? textures.makeJapaneseSignTexture(routeCode, jpText, enText)
    : null;
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex?.userData?.emissiveMap || null,
    emissiveIntensity: 1.25,
    roughness: 0.40,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(17.5, 4.2, 0.45), [
    steelMat, steelMat, steelMat, steelMat, signMat, signMat,
  ]);
  board.position.set(0, 9.4, 0.45);
  g.add(board);
  return g;
}

export function createTokyoTower(THREE, textures) {
  const g = new THREE.Group();
  const redMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xff3b24,
    emissive: 0xff4c1a,
    emissiveIntensity: 0.95,
    roughness: 0.45,
  }));
  const whiteMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xfff4ea,
    emissive: 0xffd6a6,
    emissiveIntensity: 0.72,
    roughness: 0.42,
  }));
  const deckMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: 0xffb85c,
    emissiveIntensity: 1.35,
  }));

  // Deep -18 buried base plinth
  const baseSkirt = new THREE.Mesh(new THREE.BoxGeometry(28, 18, 28), markShared(new THREE.MeshStandardMaterial({ color: 0x1e2432, roughness: 0.9 })));
  baseSkirt.position.y = -9;
  g.add(baseSkirt);

  // Iconic alternating red/white tapered lattice tiers
  const tiers = [
    { rTop: 9.5, rBot: 14.5, h: 24, y: 12, mat: redMat },
    { rTop: 6.4, rBot: 9.5, h: 20, y: 34, mat: whiteMat },
    { rTop: 4.0, rBot: 6.4, h: 24, y: 56, mat: redMat },
    { rTop: 2.2, rBot: 4.0, h: 20, y: 78, mat: whiteMat },
    { rTop: 1.0, rBot: 2.2, h: 18, y: 97, mat: redMat },
    { rTop: 0.35, rBot: 1.0, h: 18, y: 115, mat: whiteMat },
    { rTop: 0.14, rBot: 0.35, h: 16, y: 132, mat: redMat },
  ];
  for (const t of tiers) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 4), t.mat);
    seg.rotation.y = Math.PI / 4;
    seg.position.y = t.y;
    g.add(seg);
  }
  // Main & top observation decks
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.2, 15.5), deckMat);
  mainDeck.position.y = 46;
  g.add(mainDeck);
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.0, 6.8), deckMat);
  topDeck.position.y = 92;
  g.add(topDeck);

  // Warm ambient orange glow halo around the tower spire
  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xff6e2e,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    glow.position.y = 68;
    glow.scale.set(95, 155, 1);
    g.add(glow);
  }
  return g;
}

export function createTunnelPortal(THREE, textures, type = 'entrance', spanWidth = 28) {
  const g = new THREE.Group();
  const innerHalf = Math.max(14.0, spanWidth / 2);
  const outerHalf = innerHalf + 6.5;
  const crownY = 12.6;
  const topY = 17.5;
  const depth = 6.4;

  // Heavy concrete portal face with -16 buried wing walls
  const shape = new THREE.Shape();
  shape.moveTo(-outerHalf, -16.0);
  shape.lineTo(-outerHalf, topY);
  shape.lineTo(outerHalf, topY);
  shape.lineTo(outerHalf, -16.0);
  shape.lineTo(innerHalf, -16.0);
  shape.lineTo(innerHalf, 6.2);
  shape.quadraticCurveTo(innerHalf, crownY, 0, crownY);
  shape.quadraticCurveTo(-innerHalf, crownY, -innerHalf, 6.2);
  shape.lineTo(-innerHalf, -16.0);
  shape.closePath();

  const portalGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.35, bevelSegments: 1, curveSegments: 10 });
  portalGeo.translate(0, 0, -depth / 2);
  const concreteMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4b525e, roughness: 0.90, metalness: 0.08 }));
  const portalMesh = new THREE.Mesh(portalGeo, concreteMat);
  portalMesh.castShadow = true;
  portalMesh.receiveShadow = true;
  g.add(portalMesh);

  // Overhead Japanese portal header sign
  const isExit = type === 'exit';
  const signTex = textures.makeJapaneseSignTexture
    ? textures.makeJapaneseSignTexture(
      isExit ? 'B' : 'C1',
      isExit ? '東京港  出口' : '海底トンネル',
      isExit ? 'TOKYO PORT · EXIT' : 'HARBOR TUNNEL'
    )
    : null;
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex?.userData?.emissiveMap || null,
    emissiveIntensity: 1.35,
    roughness: 0.38,
  });
  const header = new THREE.Mesh(new THREE.BoxGeometry(16.0, 3.6, 0.5), [
    concreteMat, concreteMat, concreteMat, concreteMat, signMat, signMat,
  ]);
  header.position.set(0, 15.2, depth / 2 + 0.3);
  g.add(header);

  // Overhead glowing green/amber lane-open status arrows (↓) above each lane
  const arrowMat = markShared(new THREE.MeshBasicMaterial({ color: isExit ? 0xffb838 : 0x1eff7a }));
  const boxMat = markShared(new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.7 }));
  for (const lx of [-6.75, -2.25, 2.25, 6.75]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.45), boxMat);
    housing.position.set(lx, 12.1, depth / 2 + 0.35);
    g.add(housing);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.08), arrowMat);
    stem.position.set(lx, 12.25, depth / 2 + 0.60);
    g.add(stem);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.48, 3), arrowMat);
    tip.rotation.z = Math.PI;
    tip.position.set(lx, 11.82, depth / 2 + 0.60);
    g.add(tip);
  }
  return g;
}

// ============================================================================
// DAIKOKU PA (DAIKOKU CAR PARKING AREA) LANDMARKS & INSTANCED JDM CAR MEET
// ============================================================================
export const JDM_MEET_PALETTE = [
  0xf4f6f8, // Championship White
  0x1656d6, // Bayside Blue
  0xf5c818, // Sunburst Yellow
  0xd92128, // Crimson Red
  0x1a1d24, // Obsidian Black
  0x7a8490, // Gunmetal Silver
];

/**
 * Populates 100+ angled/perpendicular parked 90s JDM cars across 2 instanced groups
 * (`jdmMeetSupercar` + `jdmMeetCoupe`) with vibrant per-instance paint colors.
 * placements: Array<{ x, y, z, ry, type?: 'supercar'|'coupe', color?: number, scale?: number }>
 */
export function createDaikokuCarMeetRows(THREE, textures, placements = []) {
  const g = new THREE.Group();
  if (!placements.length) return g;
  const tpl = getBiomePropTemplates(THREE, textures);
  const supercarItems = [];
  const coupeItems = [];

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const color = p.color ?? JDM_MEET_PALETTE[i % JDM_MEET_PALETTE.length];
    const sc = p.scale ?? 1.0;
    const entry = {
      x: p.x,
      y: p.y ?? 0,
      z: p.z,
      rx: p.rx || 0,
      ry: p.ry || 0,
      rz: p.rz || 0,
      sx: sc,
      sy: sc,
      sz: sc,
      color,
    };
    const isSupercar = p.type ? p.type === 'supercar' : (i % 3 === 0);
    if (isSupercar) supercarItems.push(entry);
    else coupeItems.push(entry);
  }

  if (supercarItems.length > 0 && tpl.jdmMeetSupercar) {
    g.add(buildInstancedPropLayers(THREE, tpl.jdmMeetSupercar, supercarItems));
  }
  if (coupeItems.length > 0 && tpl.jdmMeetCoupe) {
    g.add(buildInstancedPropLayers(THREE, tpl.jdmMeetCoupe, coupeItems));
  }
  return g;
}

/**
 * Iconic white twin H-frame cable-stayed Yokohama Bay Bridge landmark with -14 buried piers,
 * fanned steel stay cables, double-deck viaduct spans, and elevated concrete approach ramps.
 */
export function createYokohamaBayBridge(THREE, textures) {
  const g = new THREE.Group();
  const whiteSteel = markShared(new THREE.MeshStandardMaterial({
    color: 0xf2f5f9,
    emissive: 0x3b4860,
    emissiveIntensity: 0.45,
    roughness: 0.42,
    metalness: 0.35,
  }));
  const deckMat = markShared(new THREE.MeshStandardMaterial({ color: 0x454e5c, roughness: 0.82, metalness: 0.16 }));
  const cableMat = markShared(new THREE.MeshBasicMaterial({ color: 0xd8e8ff }));
  const beaconMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff2c2c }));

  const pylonZ = [-96, 96];
  const pylonH = 128;

  for (const pz of pylonZ) {
    // Deep -14 buried concrete pier footing in harbor water
    const pier = new THREE.Mesh(new THREE.BoxGeometry(36, 18, 18), deckMat);
    pier.position.set(0, -5, pz); // y = -14 to +4
    g.add(pier);

    // Twin vertical white H-frame legs
    for (const lx of [-13.5, 13.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(4.2, pylonH, 5.2), whiteSteel);
      leg.position.set(lx, pylonH * 0.5, pz);
      g.add(leg);

      // Red aviation warning beacon atop each pylon leg
      const tip = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), beaconMat);
      tip.position.set(lx, pylonH + 1.4, pz);
      g.add(tip);
    }

    // H-frame horizontal crossbeams (top, upper-mid, lower deck saddle)
    for (const cy of [34, 86, 122]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(31.2, 4.4, 4.6), whiteSteel);
      beam.position.set(0, cy, pz);
      g.add(beam);
    }

    // Fanned diagonal steel stay cables radiating symmetrically along ±Z from both pylon legs
    const cableGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.0, 5);
    const up = new THREE.Vector3(0, 1, 0);
    for (const lx of [-13.5, 13.5]) {
      for (const dir of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const anchorY = 114 - k * 9.5;
          const deckZ = pz + dir * (22 + k * 17);
          const p0 = new THREE.Vector3(lx, anchorY, pz);
          const p1 = new THREE.Vector3(lx, 36, deckZ);
          const diff = new THREE.Vector3().subVectors(p1, p0);
          const cable = new THREE.Mesh(cableGeo, cableMat);
          cable.scale.set(1, diff.length(), 1);
          cable.position.copy(p0).add(p1).multiplyScalar(0.5);
          cable.quaternion.setFromUnitVectors(up, diff.normalize());
          g.add(cable);
        }
      }
    }
  }

  // Double-deck steel truss bridge span + elevated approach viaducts (total length 380m)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(26, 3.2, 380), whiteSteel);
  upperDeck.position.set(0, 36, 0);
  g.add(upperDeck);
  const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 2.8, 380), deckMat);
  lowerDeck.position.set(0, 29, 0);
  g.add(lowerDeck);

  // Elevated concrete approach ramp piers at both ends (-14 buried)
  for (const az of [-178, 178]) {
    const apPier = new THREE.Mesh(new THREE.BoxGeometry(20, 44, 6), deckMat);
    apPier.position.set(0, 8, az); // y = -14 to +30
    g.add(apPier);
  }

  return g;
}

/**
 * Tall steel highway truss gantry spanning the expressway with glowing 大黒PA / DAIKOKU PARKING AREA sign
 * and -14 buried support legs.
 */
export function createDaikokuTrussGantry(THREE, textures, spanWidth = 28) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4b5564, metalness: 0.72, roughness: 0.36 }));
  const trussMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.steelTruss || null,
    transparent: true,
    alphaTest: 0.35,
    metalness: 0.68,
    roughness: 0.38,
    side: THREE.DoubleSide,
  }));
  const half = spanWidth / 2;

  // Heavy steel tower legs with -14 buried concrete/steel footings
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.05, 26.5, 1.05), steelMat);
    leg.position.set(side * (half + 1.2), -0.75, 0); // spans y = -14.0 to +12.5
    g.add(leg);
  }

  // Open steel lattice truss bridge beam
  const trussSpan = spanWidth + 3.4;
  const frontTruss = new THREE.Mesh(new THREE.PlaneGeometry(trussSpan, 2.2), trussMat);
  frontTruss.position.set(0, 11.4, 0.55);
  g.add(frontTruss);
  const backTruss = new THREE.Mesh(new THREE.PlaneGeometry(trussSpan, 2.2), trussMat);
  backTruss.position.set(0, 11.4, -0.55);
  g.add(backTruss);
  const topChord = new THREE.Mesh(new THREE.BoxGeometry(trussSpan, 0.24, 1.15), steelMat);
  topChord.position.set(0, 12.45, 0);
  g.add(topChord);
  const botChord = new THREE.Mesh(new THREE.BoxGeometry(trussSpan, 0.24, 1.15), steelMat);
  botChord.position.set(0, 10.35, 0);
  g.add(botChord);

  // Glowing green 大黒PA / DAIKOKU PARKING AREA sign board with blue P icon
  const signTex = textures.makeDaikokuSignTexture ? textures.makeDaikokuSignTexture() : null;
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex?.userData?.emissiveMap || null,
    emissiveIntensity: 1.32,
    roughness: 0.38,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(18.0, 4.4, 0.45), [
    steelMat, steelMat, steelMat, steelMat, signMat, signMat,
  ]);
  board.position.set(0, 10.8, 0.85);
  g.add(board);

  return g;
}

// ============================================================================
// TOKYO TOWER (SHIBA PARK) & SHIBUYA CROSSING HERO LANDMARKS
// ============================================================================

/**
 * Grand close-up hero Tokyo Tower (154m tall, -14 buried concrete plinth) with flared 4-legged open lattice base,
 * Main & Top observatory decks, alternating orange/golden-white floodlit tiers, antenna spire, and red tip beacon.
 */
export function createShibaTokyoTower(THREE, textures) {
  const g = new THREE.Group();

  const plinthMat = markShared(new THREE.MeshStandardMaterial({ color: 0x202634, roughness: 0.9 }));
  const latticeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.tokyoTowerLattice || null,
    emissive: 0xffffff,
    emissiveMap: textures.tokyoTowerLatticeEmissive || null,
    emissiveIntensity: 1.45,
    alphaTest: 0.25,
    transparent: false,
    roughness: 0.42,
    metalness: 0.35,
    side: THREE.DoubleSide,
  }));
  const orangeSteelMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xff4c1e,
    emissive: 0xff681c,
    emissiveIntensity: 1.15,
    roughness: 0.38,
    metalness: 0.45,
  }));
  const whiteSteelMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xfff3de,
    emissive: 0xffd79c,
    emissiveIntensity: 0.95,
    roughness: 0.36,
    metalness: 0.42,
  }));
  const deckBodyMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: 0xffb34e,
    emissiveIntensity: 1.25,
    roughness: 0.35,
  }));
  const deckRimMat = markShared(new THREE.MeshBasicMaterial({ color: 0xe6ffe8 }));

  // Deep -14 buried reinforced foundation plinth
  const baseSkirt = new THREE.Mesh(new THREE.BoxGeometry(36, 15.2, 36), plinthMat);
  baseSkirt.position.y = -6.4; // spans y = -14.0 to +1.2
  g.add(baseSkirt);

  // Flared open 4-sided lattice shell (openEnded = true so interior arch reads airily!)
  const latticeTiers = [
    { rTop: 12.2, rBot: 20.5, h: 46, y: 24 },
    { rTop: 7.4, rBot: 12.2, h: 52, y: 74 },
  ];
  for (const t of latticeTiers) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 4, 1, true), latticeMat);
    shell.rotation.y = Math.PI / 4;
    shell.position.y = t.y;
    g.add(shell);
  }

  // 4 sculptural solid flared corner steel legs tying the base skirt into the Main Deck and Top Deck
  const legDefs = [
    { rBot: 14.5, rTop: 8.6, y0: 0, y1: 47, mat: orangeSteelMat, rad: 1.35 },
    { rBot: 8.6, rTop: 4.8, y0: 49, y1: 102, mat: whiteSteelMat, rad: 0.85 },
  ];
  for (const ld of legDefs) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p0 = new THREE.Vector3(sx * ld.rBot, ld.y0, sz * ld.rBot);
        const p1 = new THREE.Vector3(sx * ld.rTop, ld.y1, sz * ld.rTop);
        const dir = new THREE.Vector3().subVectors(p1, p0);
        const len = dir.length();
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(ld.rad * 0.72, ld.rad, len, 6), ld.mat);
        leg.position.copy(p0).addScaledVector(dir, 0.5);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        g.add(leg);
      }
    }
  }

  // Warm orange uplight pods at base corners
  if (textures?.glow) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const uplight = new THREE.Sprite(new THREE.SpriteMaterial({
          map: textures.glow,
          color: 0xff8c2b,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        uplight.position.set(sx * 14.0, 4.0, sz * 14.0);
        uplight.scale.set(16, 20, 1);
        g.add(uplight);
      }
    }
  }

  // Main Deck observatory collar (~y = 48) with dark window band + warm-white/greenish-gold rim light bands
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(20.5, 6.2, 20.5), deckBodyMat);
  mainDeck.position.y = 48.0;
  g.add(mainDeck);
  const mainWin = new THREE.Mesh(new THREE.BoxGeometry(21.0, 2.2, 21.0), markShared(new THREE.MeshBasicMaterial({ color: 0x1a2634 })));
  mainWin.position.y = 48.2;
  g.add(mainWin);
  for (const ry of [45.0, 51.0]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.65, 21.4), deckRimMat);
    rim.position.y = ry;
    g.add(rim);
  }

  // Compact Top Deck observatory collar (~y = 104)
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 5.0, 10.2), deckBodyMat);
  topDeck.position.y = 104.0;
  g.add(topDeck);
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.65, 10.8), deckRimMat);
  topRim.position.y = 106.5;
  g.add(topRim);

  // Alternating illuminated red-orange / white vertical antenna spire
  const spireSegs = [
    { rTop: 2.3, rBot: 3.6, h: 12, y: 112.5, mat: orangeSteelMat },
    { rTop: 1.4, rBot: 2.3, h: 12, y: 124.5, mat: whiteSteelMat },
    { rTop: 0.72, rBot: 1.4, h: 12, y: 136.5, mat: orangeSteelMat },
    { rTop: 0.25, rBot: 0.72, h: 12, y: 148.5, mat: whiteSteelMat },
  ];
  for (const s of spireSegs) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 8), s.mat);
    seg.position.y = s.y;
    g.add(seg);
  }

  // Red aviation tip beacon + halo
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), markShared(new THREE.MeshBasicMaterial({ color: 0xff2020 })));
  beacon.position.y = 155.2;
  g.add(beacon);
  if (textures?.glow) {
    const tipHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xff2626,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    tipHalo.position.y = 155.2;
    tipHalo.scale.set(14, 14, 1);
    g.add(tipHalo);

    // Grand warm-orange atmospheric glow wrapping the upper landmark
    const bodyGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xff7228,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    bodyGlow.position.y = 66;
    bodyGlow.scale.set(112, 165, 1);
    g.add(bodyGlow);
  }

  return g;
}

function buildCustomGreenGantry(THREE, textures, signTex, spanWidth = 28) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4f5a6b, metalness: 0.72, roughness: 0.35 }));
  const half = spanWidth / 2;

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 25.0, 0.9), steelMat);
    leg.position.set(side * (half + 1.0), -1.5, 0); // spans y = -14.0 to +11.0
    g.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 3.0, 0.9, 0.9), steelMat);
  beam.position.set(0, 10.6, 0);
  g.add(beam);

  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex?.userData?.emissiveMap || null,
    emissiveIntensity: 1.32,
    roughness: 0.38,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(18.0, 4.4, 0.45), [
    steelMat, steelMat, steelMat, steelMat, signMat, signMat,
  ]);
  board.position.set(0, 9.8, 0.55);
  g.add(board);
  return g;
}

export function createShibaSignGantry(THREE, textures, spanWidth = 28) {
  const tex = textures.makeTokyoTowerSignTexture ? textures.makeTokyoTowerSignTexture() : null;
  return buildCustomGreenGantry(THREE, textures, tex, spanWidth);
}

export function createShibuyaSignGantry(THREE, textures, spanWidth = 28) {
  const tex = textures.makeShibuyaSignTexture ? textures.makeShibuyaSignTexture() : null;
  return buildCustomGreenGantry(THREE, textures, tex, spanWidth);
}

/**
 * QFRONT-style corner commercial building crowned with a large curved emissive wraparound video screen
 * and -14 buried base skirt.
 */
export function createShibuyaCornerBillboard(THREE, textures, variant = 0) {
  const g = new THREE.Group();
  const frameMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1c2233, metalness: 0.55, roughness: 0.42 }));

  // Main building body (y = -14..32)
  const storeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.shibuyaStorefront || textures.tokyoSkyscraper || null,
    emissive: 0xffffff,
    emissiveMap: textures.shibuyaStorefrontEmissive || textures.tokyoSkyscraperEmissive || null,
    emissiveIntensity: 1.35,
    roughness: 0.4,
    metalness: 0.25,
  }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(22.0, 46.0, 18.0), storeMat);
  body.position.set(0, 9.0, 0); // spans y = -14.0 to +32.0
  g.add(body);

  // Curved wraparound steel bezel facing forward/roadside (+Z)
  const bezelGeo = new THREE.CylinderGeometry(12.2, 12.2, 13.8, 18, 1, true, -Math.PI * 0.44, Math.PI * 0.88);
  const bezel = new THREE.Mesh(bezelGeo, frameMat);
  bezel.position.set(0, 22.8, 3.2);
  g.add(bezel);

  // Brightly emissive curved video screen sitting just proud of the bezel
  const screenTex = textures.makeShibuyaBillboardTexture ? textures.makeShibuyaBillboardTexture(variant) : null;
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: screenTex,
    emissive: 0xffffff,
    emissiveMap: screenTex?.userData?.emissiveMap || null,
    emissiveIntensity: 1.75,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });
  const screenGeo = new THREE.CylinderGeometry(12.45, 12.45, 12.2, 18, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(0, 22.8, 3.2);
  g.add(screen);

  // Glowing top/bottom LED crown trims on billboard frame
  const rimCol = variant % 2 === 0 ? 0x26f2ff : 0xff3ec4;
  const rimMat = markShared(new THREE.MeshBasicMaterial({ color: rimCol }));
  for (const ry of [16.3, 29.3]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.6, 0.55, 18, 1, true, -Math.PI * 0.44, Math.PI * 0.88), rimMat);
    rim.position.set(0, ry, 3.2);
    g.add(rim);
  }

  // Rooftop mechanical crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(16.0, 3.2, 12.0), frameMat);
  crown.position.set(0, 33.6, -1.0);
  g.add(crown);

  return g;
}

/**
 * 109-style tall cylindrical landmark tower with sleek silver-gray facade, vertical signage ribs,
 * glowing magenta/violet top crown band, and -14 buried base skirt.
 */
export function createShibuya109Tower(THREE, textures) {
  const g = new THREE.Group();
  const baseMat = markShared(new THREE.MeshStandardMaterial({ color: 0x252c3c, roughness: 0.7, metalness: 0.35 }));
  const cylMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.shibuya109Crown || textures.tokyoSkyscraper || null,
    emissive: 0xffffff,
    emissiveMap: textures.shibuya109CrownEmissive || textures.tokyoSkyscraperEmissive || null,
    emissiveIntensity: 1.48,
    roughness: 0.32,
    metalness: 0.55,
  }));

  // Deep -14 buried foundation skirt
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.6, 15.0, 16), baseMat);
  plinth.position.y = -6.5; // spans y = -14.0 to +1.0
  g.add(plinth);

  // Main sleek cylindrical tower body
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.9, 44.0, 20), cylMat);
  tower.position.y = 22.0; // spans y = 0..44
  g.add(tower);

  // Glowing magenta top crown ring
  const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(9.05, 9.05, 1.1, 20), markShared(new THREE.MeshBasicMaterial({ color: 0xff46d4 })));
  crownRing.position.y = 43.8;
  g.add(crownRing);

  // Flanking retail annex wing (also -14 buried)
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.0, 42.0, 11.0), baseMat);
  wing.position.set(10.5, 7.0, -3.5);
  g.add(wing);

  // Vertical glowing cyan/magenta signage accent ribs along cylinder front
  const ribCyan = markShared(new THREE.MeshBasicMaterial({ color: 0x3ef0ff }));
  const ribMag = markShared(new THREE.MeshBasicMaterial({ color: 0xff4ad2 }));
  for (const [ang, mat] of [[-0.42, ribCyan], [0.42, ribMag]]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, 28.0, 0.45), mat);
    rib.position.set(Math.sin(ang) * 9.0, 19.5, Math.cos(ang) * 9.0);
    g.add(rib);
  }

  // Aviation mast & red beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 9.0, 6), baseMat);
  mast.position.y = 48.5;
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })));
  beacon.position.y = 53.2;
  g.add(beacon);

  return g;
}

/**
 * Flat lightweight Shibuya scramble crosswalk overlay plane (polygonOffset enabled to prevent Z-fighting).
 */
export function createShibuyaCrosswalkOverlay(THREE, textures, width = 18.4, length = 26.0) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: textures.shibuyaCrosswalk || null,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.035;
  mesh.renderOrder = 2;
  return mesh;
}

// ============================================================================
// C1 AIRPORT ROUTE & YOKOHAMA FACTORY STANDALONE HERO ASSETS
// ============================================================================

export function createAirportSignGantry(THREE, textures, spanWidth = 28) {
  const tex = textures.makeAirportSignTexture ? textures.makeAirportSignTexture() : null;
  return buildCustomGreenGantry(THREE, textures, tex, spanWidth);
}

export function createFactorySignGantry(THREE, textures, spanWidth = 28) {
  const tex = textures.makeFactorySignTexture ? textures.makeFactorySignTexture() : null;
  return buildCustomGreenGantry(THREE, textures, tex, spanWidth);
}

/**
 * Tall tapered Haneda-style ATC control tower (-14 buried base skirt), flared dark-glass cyan/amber
 * observation cab, and exposed userData.beaconGroup for rotating green/white rooftop aviation beacon.
 */
export function createAirportControlTower(THREE, textures) {
  const g = new THREE.Group();
  const shaftMat = markShared(new THREE.MeshStandardMaterial({ color: 0xbcc5d1, roughness: 0.68, metalness: 0.16 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x202938, roughness: 0.52, metalness: 0.5 }));

  // Tapered concrete shaft (-14..+46)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.4, 60.0, 12), shaftMat);
  shaft.position.y = 16.0;
  g.add(shaft);

  // Lower equipment collar & flared support bowl
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.0, 5.5, 12), darkMat);
  collar.position.y = 44.5;
  g.add(collar);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.8, 1.4, 12), shaftMat);
  deck.position.y = 47.6;
  g.add(deck);

  // Illuminated dark-glass flared observation cab (cool cyan/amber glow)
  const cabGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(7.8, 6.2, 5.8, 12),
    markShared(new THREE.MeshStandardMaterial({
      color: 0x243f54,
      emissive: 0x52d4ff,
      emissiveIntensity: 1.05,
      roughness: 0.18,
      metalness: 0.65,
    }))
  );
  cabGlass.position.y = 51.2;
  g.add(cabGlass);

  // Amber perimeter interior glow band
  const amberRing = new THREE.Mesh(new THREE.CylinderGeometry(6.85, 6.85, 0.45, 12), markShared(new THREE.MeshBasicMaterial({ color: 0xffc668 })));
  amberRing.position.y = 49.4;
  g.add(amberRing);

  // Roof cap & radar dome
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(8.1, 8.1, 1.4, 12), darkMat);
  roof.position.y = 54.6;
  g.add(roof);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 10, 8), markShared(new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.42 })));
  radome.position.y = 56.6;
  g.add(radome);

  // Rotating green/white rooftop aviation beacon
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 61.2, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 4.0, 6), darkMat);
  mast.position.set(0, 58.6, 0);
  g.add(mast);

  const gLight = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), markShared(new THREE.MeshBasicMaterial({ color: 0x2eff98 })));
  gLight.position.set(0.75, 0, 0);
  const wLight = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })));
  wLight.position.set(-0.75, 0, 0);
  beaconGroup.add(gLight, wLight);

  if (textures?.glow) {
    const gHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x2cff96, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    gHalo.position.set(0.75, 0, 0);
    gHalo.scale.set(9.0, 9.0, 1);
    const wHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffffff, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    wHalo.position.set(-0.75, 0, 0);
    wHalo.scale.set(8.0, 8.0, 1);
    beaconGroup.add(gHalo, wHalo);
  }
  g.add(beaconGroup);
  g.userData.beaconGroup = beaconGroup;
  return g;
}

/**
 * Lightweight procedural commercial jetliner facing +Z (nose at +Z, wings along +/-X)
 * with bright additive landing lights and red left / green right wingtip navigation beacons.
 */
export function createLandingJetliner(THREE, textures) {
  const g = new THREE.Group();
  const bodyMat = markShared(new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.34, metalness: 0.42 }));
  const stripeMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1a4ea8, roughness: 0.38, metalness: 0.3 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x222c3c, roughness: 0.48, metalness: 0.55 }));

  // Fuselage along Z (nose forward at +Z)
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.55, 16.5, 12), bodyMat);
  fuse.rotation.x = Math.PI / 2;
  g.add(fuse);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.65, 4.6, 12), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 10.55;
  g.add(nose);

  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 5.2, 12), bodyMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -10.85;
  g.add(tailCone);

  // Dark cockpit strip + subtle cabin window line
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.52, 1.3), markShared(new THREE.MeshBasicMaterial({ color: 0x99d9ff })));
  cockpit.position.set(0, 0.92, 9.2);
  g.add(cockpit);
  const winStrip = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.36, 11.2), markShared(new THREE.MeshBasicMaterial({ color: 0xffe8b8 })));
  winStrip.position.set(0, 0.36, 1.2);
  g.add(winStrip);

  // Swept main wings
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.35, 3.6), bodyMat);
    wing.position.set(side * 6.8, -0.35, -0.6);
    wing.rotation.y = side * -0.42;
    g.add(wing);

    // Underwing turbofan engine nacelle
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.68, 3.4, 10), darkMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(side * 4.4, -1.25, 0.7);
    g.add(eng);

    // Horizontal tail stabilizer
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.25, 1.8), bodyMat);
    hStab.position.set(side * 2.5, 0.35, -10.4);
    hStab.rotation.y = side * -0.38;
    g.add(hStab);
  }

  // Vertical tailfin
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.0, 3.6), stripeMat);
  fin.position.set(0, 2.7, -10.2);
  fin.rotation.x = -0.32;
  g.add(fin);

  // Forward landing lights + wingtip nav lights (red port / green starboard — facing +Z means +X is port/left!)
  const landBulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), markShared(new THREE.MeshBasicMaterial({ color: 0xfff8dc })));
  landBulb.position.set(0, -1.15, 10.6);
  g.add(landBulb);

  const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), markShared(new THREE.MeshBasicMaterial({ color: 0xff2424 })));
  navRed.position.set(13.0, -0.2, -3.2);
  g.add(navRed);

  const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), markShared(new THREE.MeshBasicMaterial({ color: 0x20ff78 })));
  navGreen.position.set(-13.0, -0.2, -3.2);
  g.add(navGreen);

  if (textures?.glow) {
    const landHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xfff2c2, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    landHalo.position.set(0, -1.15, 11.2);
    landHalo.scale.set(14.0, 14.0, 1);
    g.add(landHalo);

    const redHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff2828, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    redHalo.position.set(13.0, -0.2, -3.2);
    redHalo.scale.set(5.5, 5.5, 1);
    g.add(redHalo);

    const greenHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x24ff82, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    greenHalo.position.set(-13.0, -0.2, -3.2);
    greenHalo.scale.set(5.5, 5.5, 1);
    g.add(greenHalo);
  }

  return g;
}

// ============================================================================
// TOKYO WANGAN STAGE OVERHAUL LANDMARKS: ZOJOJI TEMPLE, PIPE GANTRY & FREIGHTER
// ============================================================================

/**
 * Zojoji Temple Complex (Shiba Park):
 * - Foreground: Iconic two-story vermilion-red lacquered Sangedatsumon Gate with curved dark-slate tiled roofs & warm lanterns.
 * - Background: Grand wide Dai-den Main Hall with massive upturned dark-slate tiled hip-and-gable roof & warm golden floodlighting.
 * Both structures include -14 buried stone foundation plinths.
 */
export function createZojojiTemple(THREE, textures) {
  const g = new THREE.Group();
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b404c, roughness: 0.92 }));
  const vermilionMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xd1261a,
    emissive: 0x6b1408,
    emissiveIntensity: 0.65,
    roughness: 0.42,
    metalness: 0.14,
  }));
  const darkWoodMat = markShared(new THREE.MeshStandardMaterial({ color: 0x382418, roughness: 0.82 }));
  const roofTileMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x262f3d,
    emissive: 0x161c26,
    emissiveIntensity: 0.35,
    roughness: 0.56,
    metalness: 0.32,
  }));
  const goldTrimMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd274 }));
  const lanternMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe6a8 }));

  // Helper to build a traditional sweeping curved dark-slate tiled hip-and-gable roof
  const addCurvedRoof = (parent, w, d, h, yBase) => {
    // Broad sweeping lower eaves skirt
    const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), roofTileMat);
    lowerEave.position.y = yBase;
    parent.add(lowerEave);
    // Upturned corner eave tips
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 2.4), roofTileMat);
        tip.position.set(sx * (w * 0.48), yBase + 0.55, sz * (d * 0.48));
        tip.rotation.z = sx * 0.24;
        tip.rotation.x = -sz * 0.24;
        parent.add(tip);
      }
    }
    // Sloped main tiled hip roof prism (4-sided tapered cylinder scaled to w x d)
    const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, h, 4), roofTileMat);
    hip.rotation.y = Math.PI / 4;
    hip.scale.set(w * 0.95, 1.0, d * 0.95);
    hip.position.y = yBase + h * 0.5;
    parent.add(hip);
    // Illuminated gold ridge beam & shachihoko finials
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.85, 0.85), goldTrimMat);
    ridge.position.y = yBase + h + 0.3;
    parent.add(ridge);
  };

  // --- 1. Sangedatsumon Gate (Foreground, z = +18 toward approaching road) ---
  const gate = new THREE.Group();
  gate.position.set(-4.0, 0, 18.0);
  const gatePlinth = new THREE.Mesh(new THREE.BoxGeometry(26.0, 15.0, 14.0), stoneMat);
  gatePlinth.position.y = -6.5; // -14..+1
  gate.add(gatePlinth);

  // Lower colonnade of 6 thick vermilion-red pillars
  for (const px of [-9.5, -5.0, 5.0, 9.5]) {
    for (const pz of [-4.2, 4.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 8.2, 8), vermilionMat);
      p.position.set(px, 5.1, pz);
      gate.add(p);
    }
  }
  // Vermilion upper gallery box + balcony balustrade
  const gateUpper = new THREE.Mesh(new THREE.BoxGeometry(21.5, 6.2, 10.2), vermilionMat);
  gateUpper.position.y = 12.6;
  gate.add(gateUpper);
  const gateDeck = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.9, 12.6), vermilionMat);
  gateDeck.position.y = 9.2;
  gate.add(gateDeck);
  // Two-story sweeping tiled roofs
  addCurvedRoof(gate, 26.5, 14.5, 2.8, 9.6);
  addCurvedRoof(gate, 29.0, 16.5, 5.4, 15.8);

  // Warm glowing paper lanterns under the gate eaves
  for (const lx of [-6.8, 0, 6.8]) {
    const lant = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), lanternMat);
    lant.scale.set(0.85, 1.35, 0.85);
    lant.position.set(lx, 7.6, 4.8);
    gate.add(lant);
  }
  if (textures?.glow) {
    const uplight = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff9b38, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    uplight.position.set(0, 10.0, 5.5);
    uplight.scale.set(34, 24, 1);
    gate.add(uplight);
  }
  g.add(gate);

  // --- 2. Dai-den Main Hall (Grand wide temple hall set behind Sangedatsumon Gate) ---
  const hall = new THREE.Group();
  hall.position.set(16.0, 0, -14.0);
  const hallPlinth = new THREE.Mesh(new THREE.BoxGeometry(48.0, 16.5, 32.0), stoneMat);
  hallPlinth.position.y = -5.75; // -14..+2.5
  hall.add(hallPlinth);

  const hallBody = new THREE.Mesh(new THREE.BoxGeometry(40.0, 12.0, 24.0), darkWoodMat);
  hallBody.position.y = 8.5;
  hall.add(hallBody);

  // Glowing golden temple interior shoji/altar doorway band
  const hallGlow = new THREE.Mesh(new THREE.BoxGeometry(28.0, 6.5, 24.4), markShared(new THREE.MeshBasicMaterial({ color: 0xffd27a })));
  hallGlow.position.y = 7.4;
  hall.add(hallGlow);

  // Exterior timber colonnade pillars
  for (let px = -18; px <= 18; px += 6) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 12.0, 7), darkWoodMat);
    col.position.set(px, 8.5, 12.6);
    hall.add(col);
  }
  // Massive upturned dark-slate hip-and-gable roof
  addCurvedRoof(hall, 52.0, 34.0, 12.5, 14.8);

  if (textures?.glow) {
    const hallFlood = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffb854, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    hallFlood.position.set(0, 14.0, 14.0);
    hallFlood.scale.set(58, 34, 1);
    hall.add(hallFlood);
  }
  g.add(hall);

  return g;
}

/**
 * Overhead industrial steel pipe-bridge gantry spanning Yokohama Factory expressway (-14 buried legs)
 * with bundled silver process pipes and cool-white / warm-amber work lamps.
 */
export function createFactoryPipeGantry(THREE, textures, spanWidth = 28) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b4656, metalness: 0.72, roughness: 0.38 }));
  const pipeMat = markShared(new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.68, roughness: 0.30 }));
  const half = spanWidth / 2;

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.15, 26.5, 1.4), steelMat);
    leg.position.set(side * (half + 1.2), -0.75, 0); // -14..+12.5
    g.add(leg);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 3.6, 2.1, 2.0), steelMat);
  truss.position.set(0, 11.4, 0);
  g.add(truss);

  // 3 parallel overhead silver industrial pipelines
  for (const py of [10.6, 11.6, 12.6]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, spanWidth + 4.4, 8), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, 0.95);
    g.add(pipe);
  }

  // Work lamps slung under the pipe bridge
  const lampCol = markShared(new THREE.MeshBasicMaterial({ color: 0xdaf4ff }));
  for (const lx of [-6.5, 0, 6.5]) {
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.45), lampCol);
    bulb.position.set(lx, 10.15, 0);
    g.add(bulb);
    if (textures?.glow) {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures.glow, color: 0x8ce2ff, transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      h.position.set(lx, 10.0, 0);
      h.scale.set(6.5, 6.5, 1);
      g.add(h);
    }
  }
  return g;
}

/**
 * Huge docked Container Cargo Ship / Freighter (~168m long, 28m beam) anchored parallel to the quay along ±Z.
 * Features dark-navy hull, oxide-red lower waterline extending to -12, tall white aft bridge superstructure
 * with glowing cabin windows & funnel, and dense multi-colored shipping container stacks along the main deck.
 */
export function createCargoFreighter(THREE, textures) {
  const g = new THREE.Group();
  const hullNavyMat = markShared(new THREE.MeshStandardMaterial({ color: 0x162030, roughness: 0.56, metalness: 0.35 }));
  const hullRedMat = markShared(new THREE.MeshStandardMaterial({ color: 0x8f221b, roughness: 0.64, metalness: 0.20 }));
  const deckMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.85 }));
  const whiteSuperMat = markShared(new THREE.MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.45, metalness: 0.16 }));
  const funnelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd13224, roughness: 0.48 }));
  const winGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe49e }));

  // Oxide-red lower hull waterline extending deep into harbor water (-12..+2.5)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(27.0, 14.5, 152.0), hullRedMat);
  lowerHull.position.set(0, -4.75, 0);
  g.add(lowerHull);

  // Dark-navy upper freeboard hull (y = +2.5..+11.5)
  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(28.0, 9.0, 156.0), hullNavyMat);
  upperHull.position.set(0, 7.0, 0);
  g.add(upperHull);

  // Tapered flared bow prow at -Z
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 14.2, 24.0, 4), hullNavyMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.0, 1.0, 0.52);
  bow.position.set(0, 6.8, -86.0);
  g.add(bow);

  // Main cargo deck surface
  const deck = new THREE.Mesh(new THREE.BoxGeometry(26.5, 0.6, 150.0), deckMat);
  deck.position.set(0, 11.7, 0);
  g.add(deck);

  // Multi-story white aft bridge / superstructure tower (z = +54)
  const superBase = new THREE.Mesh(new THREE.BoxGeometry(24.0, 18.0, 18.0), whiteSuperMat);
  superBase.position.set(0, 21.0, 54.0);
  g.add(superBase);
  const bridgeWing = new THREE.Mesh(new THREE.BoxGeometry(31.0, 3.6, 6.2), whiteSuperMat);
  bridgeWing.position.set(0, 30.8, 52.0);
  g.add(bridgeWing);

  // Glowing bridge & cabin window strips
  for (const wy of [16.5, 21.5, 26.5, 31.0]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(wy > 29 ? 29.5 : 24.4, 1.15, wy > 29 ? 6.5 : 18.4), winGlowMat);
    win.position.set(0, wy, wy > 29 ? 52.0 : 54.0);
    g.add(win);
  }
  // Red/black ship funnel + radar mast
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10.0, 7.2), funnelMat);
  funnel.position.set(0, 34.5, 60.5);
  g.add(funnel);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 12.0, 6), whiteSuperMat);
  mast.position.set(0, 38.5, 51.5);
  g.add(mast);

  // Dense multi-colored shipping container bays stacked 4–5 high along the cargo deck (z = -62..+38)
  const palette = [0xd4382c, 0x1d68b8, 0x159a8e, 0xe87b22, 0x268a4c, 0x3a4e82];
  const matCache = palette.map((hex) => markShared(new THREE.MeshStandardMaterial({
    color: hex,
    map: textures.shippingContainer || null,
    roughness: 0.64,
    metalness: 0.22,
  })));
  const bayGeo = markShared(new THREE.BoxGeometry(3.4, 3.0, 13.0));
  let idx = 0;
  for (let bz = -60; bz <= 36; bz += 15.5) {
    for (let bx = -10.0; bx <= 10.0; bx += 4.0) {
      const tiers = 2 + ((idx * 7 + 3) % 3); // 2 to 4 containers high
      for (let t = 0; t < tiers; t++) {
        const box = new THREE.Mesh(bayGeo, matCache[(idx + t * 2) % matCache.length]);
        box.position.set(bx, 13.5 + t * 3.05, bz);
        g.add(box);
      }
      idx++;
    }
  }

  return g;
}

/**
 * Continuous elevated Shutoko expressway flyover crossing cleanly OVER the main road (y = 14.5)
 * with smooth descending concrete approach viaduct ramps connecting solidly down to the ground/horizon
 * (ZERO chopped-off floating bridge ends!). Piers stay strictly outside [-34, +34].
 */
export function createShutokoFlyover(THREE, textures, spanLength = 460, deckY = 14.5) {
  const g = new THREE.Group();
  const concreteMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x646e7c,
    roughness: 0.86,
    metalness: 0.14,
  }));
  const girderMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x434c5a,
    roughness: 0.82,
    metalness: 0.18,
  }));
  const asphaltMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x1d212a,
    roughness: 0.92,
    metalness: 0.05,
  }));
  const poleMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x5c6676,
    metalness: 0.65,
    roughness: 0.36,
  }));
  const bulbMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffb84d }));
  const haloMat = textures?.glow
    ? markShared(new THREE.MeshBasicMaterial({
        color: 0xff9a2e,
        map: textures.glow,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }))
    : null;

  const deckW = 14.8;
  const girderH = 2.0;
  const centerLen = Math.min(210, spanLength * 0.46);
  const halfCenter = centerLen * 0.5;
  const rampRun = Math.max(125, (spanLength - centerLen) * 0.5);
  const rampDrop = deckY + 4.0; // descends cleanly below ground/water level (-4.0)
  const rampLen = Math.hypot(rampRun, rampDrop) + 2.0;
  const slopeAngle = Math.atan2(rampDrop, rampRun);

  const buildDeckSegment = (parent, segLen, offsetX = 0, yPos = 0, addLamps = true) => {
    const girder = new THREE.Mesh(new THREE.BoxGeometry(segLen, girderH, deckW), girderMat);
    girder.position.set(offsetX, yPos, 0);
    girder.castShadow = true;
    girder.receiveShadow = true;
    parent.add(girder);

    const top = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.14, deckW - 1.2), asphaltMat);
    top.position.set(offsetX, yPos + girderH * 0.5 + 0.06, 0);
    parent.add(top);

    for (const sz of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen, 1.35, 0.55), concreteMat);
      wall.position.set(offsetX, yPos + girderH * 0.5 + 0.68, sz * (deckW * 0.5 - 0.28));
      parent.add(wall);
    }

    if (addLamps) {
      const lampYBase = yPos + girderH * 0.5 + 1.2;
      const halfSeg = segLen * 0.45;
      for (let lx = -halfSeg; lx <= halfSeg; lx += 24) {
        const px = offsetX + lx;
        for (const sz of [-1, 1]) {
          const zEdge = sz * (deckW * 0.5 - 0.35);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.0, 6), poleMat);
          pole.position.set(px, lampYBase + 3.0, zEdge);
          parent.add(pole);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 2.2), poleMat);
          arm.position.set(px, lampYBase + 5.9, zEdge - sz * 1.0);
          parent.add(arm);

          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.78), bulbMat);
          bulb.position.set(px, lampYBase + 5.78, zEdge - sz * 1.9);
          parent.add(bulb);

          if (haloMat) {
            const h = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), haloMat);
            h.position.set(px, lampYBase + 5.7, zEdge - sz * 1.9);
            parent.add(h);
          }
        }
      }
    }
  };

  // 1. Flat high-clearance central crossing deck (x = -halfCenter..+halfCenter)
  buildDeckSegment(g, centerLen + 1.2, 0, deckY, true);

  // 2. Left & right descending approach viaduct ramps tying seamlessly into ground/horizon
  for (const side of [-1, 1]) {
    const rampGrp = new THREE.Group();
    rampGrp.position.set(side * halfCenter, deckY, 0);
    rampGrp.rotation.z = -side * slopeAngle;
    buildDeckSegment(rampGrp, rampLen, side * (rampLen * 0.5 - 1.0), 0, true);
    g.add(rampGrp);
  }

  // 3. Reinforced-concrete T-piers placed strictly outside [-34, +34], matched to exact local deck/ramp height
  const pierBottomY = -14.0;
  const pierXs = [-198, -156, -114, -74, -38, 38, 74, 114, 156, 198];
  for (let i = 0; i < pierXs.length; i++) {
    const px = pierXs[i];
    const absX = Math.abs(px);
    if (absX > halfCenter + rampRun - 10) continue;
    const localDeckY = absX <= halfCenter
      ? deckY
      : deckY - (absX - halfCenter) * (rampDrop / rampRun);
    const soffitY = localDeckY - girderH * 0.5;
    if (soffitY <= pierBottomY + 2.0) continue;

    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, deckW - 1.0), concreteMat);
    cap.position.set(px, soffitY - 0.8, 0);
    g.add(cap);

    const pierH = soffitY - pierBottomY;
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.6, pierH, 3.2), concreteMat);
    col.position.set(px, pierBottomY + pierH * 0.5, 0);
    col.castShadow = true;
    g.add(col);
  }

  return g;
}

/**
 * Yokohama Marine Tower (~96u tall, -14 buried base podium):
 * Iconic 10-sided tapering white-silver lighthouse tower, illuminated dual-tier observation deck,
 * vertical emerald/gold accent ribs, and rotating top beacon (`userData.beamGroup` rotates around Y).
 */
export function createYokohamaMarineTower(THREE, textures) {
  const g = new THREE.Group();
  const whiteMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xe6ecf4,
    roughness: 0.42,
    metalness: 0.35,
  }));
  const darkBaseMat = markShared(new THREE.MeshStandardMaterial({ color: 0x263040, roughness: 0.82 }));
  const glassGlowMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x7ef0ff,
    emissive: 0x3ad8ff,
    emissiveIntensity: 1.35,
    roughness: 0.22,
  }));
  const warmGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd584 }));
  const greenGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0x2effa4 }));

  // -14 buried waterfront podium + 3-story museum base hall
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(26, 16, 26), darkBaseMat);
  plinth.position.y = -6.0;
  g.add(plinth);
  const podium = new THREE.Mesh(new THREE.BoxGeometry(22, 9.5, 22), whiteMat);
  podium.position.y = 6.5;
  g.add(podium);
  const podWin = new THREE.Mesh(new THREE.BoxGeometry(22.4, 3.2, 22.4), warmGlowMat);
  podWin.position.y = 6.2;
  g.add(podWin);

  // Tapering 10-sided main shaft (y = 11..75)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 6.2, 64, 10), whiteMat);
  shaft.position.y = 43.0;
  g.add(shaft);

  // Illuminated vertical architectural light ribs around the tower
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 62, 0.42), i % 2 === 0 ? warmGlowMat : greenGlowMat);
    rib.position.set(Math.sin(a) * 4.85, 43.0, Math.cos(a) * 4.85);
    g.add(rib);
  }

  // Iconic dual-tier flared panoramic observation deck (y = 74..85)
  const lowerDeck = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 5.2, 3.6, 10), whiteMat);
  lowerDeck.position.y = 75.2;
  g.add(lowerDeck);
  const obsGlass = new THREE.Mesh(new THREE.CylinderGeometry(7.9, 7.6, 5.4, 10), glassGlowMat);
  obsGlass.position.y = 79.6;
  g.add(obsGlass);
  const deckCap = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 8.1, 2.2, 10), whiteMat);
  deckCap.position.y = 83.4;
  g.add(deckCap);

  // Upper lighthouse lantern & spire (y = 85..98)
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 5.5, 10), warmGlowMat);
  lantern.position.y = 87.2;
  g.add(lantern);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 1.2, 9.0, 8), whiteMat);
  spire.position.y = 94.2;
  g.add(spire);

  // Rotating green/red lighthouse beam (rotates cleanly around Y via stage animated[])
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 87.5;
  const beamGeo = new THREE.ConeGeometry(4.2, 34, 10, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  beamGeo.translate(17, 0, 0);
  const beamGreen = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    color: 0x36ffaa, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
  }));
  const beamRed = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    color: 0xff4638, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
  }));
  beamRed.rotation.y = Math.PI;
  beamGroup.add(beamGreen, beamRed);
  g.add(beamGroup);
  g.userData.beamGroup = beamGroup;

  if (textures?.glow) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x6effc8, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.y = 87.5;
    halo.scale.set(22, 22, 1);
    g.add(halo);
  }
  return g;
}

/**
 * Yokohama Red Brick Warehouse (Akarenga Soko, -14 buried quay plinth):
 * Historic 3-story Meiji terracotta-red brick building (46u long along local Z, facing -X toward road)
 * with cream stone cornices, pitched dark-slate roof with gables, and 3 rows of warm illuminated windows.
 */
export function createRedBrickWarehouse(THREE, textures) {
  const g = new THREE.Group();
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.78 }));
  const plinthMat = markShared(new THREE.MeshStandardMaterial({ color: 0x323944, roughness: 0.92 }));
  const brickMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xa63a2c,
    emissive: 0x3d120c,
    emissiveIntensity: 0.45,
    roughness: 0.80,
  }));
  const roofMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2a3340, roughness: 0.65, metalness: 0.22 }));
  const winGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd788 }));

  // -14 buried waterfront stone foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(20, 15, 50), plinthMat);
  plinth.position.y = -6.5;
  g.add(plinth);

  // Main 3-story red brick hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 13.5, 46), brickMat);
  hall.position.y = 7.75;
  g.add(hall);

  // Iconic horizontal cream granite cornice belts & corner quoins
  for (const cy of [1.5, 6.2, 10.6, 14.3]) {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.55, 46.6), stoneMat);
    belt.position.y = cy;
    g.add(belt);
  }
  for (const sx of [-7.9, 7.9]) {
    for (const sz of [-22.9, 22.9]) {
      const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 13.8, 0.95), stoneMat);
      quoin.position.set(sx, 7.8, sz);
      g.add(quoin);
    }
  }

  // Pitched dark-slate hip roof + central triangular gable dormer facing the road (-X)
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.72, 4.6, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(17.4, 1.0, 48.0);
  roof.position.y = 16.8;
  g.add(roof);

  const gable = new THREE.Mesh(new THREE.BoxGeometry(17.2, 4.2, 9.5), brickMat);
  gable.position.y = 15.2;
  g.add(gable);
  const gableCap = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.7, 10.2), stoneMat);
  gableCap.position.y = 17.5;
  g.add(gableCap);

  // 3 neat stories of warm golden illuminated arched/rectangular warehouse windows along both long sides
  const winGeo = markShared(new THREE.BoxGeometry(16.36, 1.95, 1.65));
  for (const wy of [3.8, 8.4, 12.5]) {
    for (let wz = -19.5; wz <= 19.5; wz += 3.9) {
      const w = new THREE.Mesh(winGeo, winGlowMat);
      w.position.set(0, wy, wz);
      g.add(w);
    }
  }

  if (textures?.glow) {
    for (const wz of [-14, 0, 14]) {
      const uplight = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures.glow, color: 0xffa644, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      uplight.position.set(-9.2, 6.5, wz);
      uplight.scale.set(18, 16, 1);
      g.add(uplight);
    }
  }
  return g;
}

/**
 * Iconic Yokohama Cosmo Clock 21 Giant Ferris Wheel (~82u tall, -14 buried A-frame legs):
 * Glowing multi-ring neon wheel in local XY plane, 24 radial LED spokes, 24 lit passenger gondolas,
 * and glowing central digital clock hub.
 */
export function createYokohamaFerrisWheel(THREE, textures) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.42, metalness: 0.45 }));
  const plinthMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262f3d, roughness: 0.90 }));

  const hubY = 44.0;
  const R = 35.0;

  // -14 buried waterfront base deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(46, 16, 22), plinthMat);
  base.position.y = -6.0;
  g.add(base);

  // Heavy white A-frame support legs anchoring hub to plinth
  const up = new THREE.Vector3(0, 1, 0);
  for (const sz of [-5.2, 5.2]) {
    for (const sx of [-19.0, 19.0]) {
      const p0 = new THREE.Vector3(sx, 0.5, sz);
      const p1 = new THREE.Vector3(0, hubY, sz * 0.42);
      const diff = new THREE.Vector3().subVectors(p1, p0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.45, diff.length(), 8), steelMat);
      leg.position.copy(p0).add(p1).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(up, diff.normalize());
      g.add(leg);
    }
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 11.0, 12), steelMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.y = hubY;
  g.add(axle);

  // Vibrant glowing outer/inner concentric neon wheel rims (classic Minato Mirai cyan/emerald/magenta look!)
  const wheelGrp = new THREE.Group();
  wheelGrp.position.y = hubY;
  const cyanNeon = markShared(new THREE.MeshBasicMaterial({ color: 0x2ef4ff }));
  const emeraldNeon = markShared(new THREE.MeshBasicMaterial({ color: 0x38ffaa }));
  const pinkNeon = markShared(new THREE.MeshBasicMaterial({ color: 0xff4ec8 }));
  const goldNeon = markShared(new THREE.MeshBasicMaterial({ color: 0xffe066 }));

  for (const rz of [-1.8, 1.8]) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.72, 8, 48), cyanNeon);
    outerRim.position.z = rz;
    wheelGrp.add(outerRim);
    const midRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.72, 0.46, 8, 36), emeraldNeon);
    midRim.position.z = rz * 0.8;
    wheelGrp.add(midRim);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.42, 0.40, 8, 28), pinkNeon);
    innerRim.position.z = rz * 0.6;
    wheelGrp.add(innerRim);
  }

  // 24 illuminated radial spokes + 24 glowing passenger gondolas
  const spokeGeo = markShared(new THREE.BoxGeometry(0.32, R * 2.0, 0.32));
  const podGeo = markShared(new THREE.BoxGeometry(2.6, 2.4, 3.2));
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI;
    const sp = new THREE.Mesh(spokeGeo, i % 2 === 0 ? cyanNeon : emeraldNeon);
    sp.rotation.z = ang;
    wheelGrp.add(sp);
  }
  const podMats = [goldNeon, cyanNeon, pinkNeon, emeraldNeon];
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const pod = new THREE.Mesh(podGeo, podMats[i % podMats.length]);
    pod.position.set(Math.cos(ang) * (R + 1.4), Math.sin(ang) * (R + 1.4), 0);
    wheelGrp.add(pod);
  }

  // Glowing central digital clock hub ("00:42" Cosmo Clock 21 face)
  const clkCv = document.createElement('canvas');
  clkCv.width = 256;
  clkCv.height = 256;
  const cctx = clkCv.getContext('2d');
  cctx.fillStyle = '#0a1424';
  cctx.beginPath();
  cctx.arc(128, 128, 124, 0, Math.PI * 2);
  cctx.fill();
  cctx.strokeStyle = '#36f4ff';
  cctx.lineWidth = 10;
  cctx.stroke();
  cctx.fillStyle = '#4affb4';
  cctx.font = '900 72px monospace';
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  cctx.fillText('00:42', 128, 128);
  const clkTex = new THREE.CanvasTexture(clkCv);
  if (THREE.SRGBColorSpace) clkTex.colorSpace = THREE.SRGBColorSpace;
  const clkMat = new THREE.MeshBasicMaterial({ map: clkTex });
  for (const cz of [-2.4, 2.4]) {
    const dial = new THREE.Mesh(new THREE.CircleGeometry(7.2, 24), clkMat);
    dial.position.z = cz;
    if (cz < 0) dial.rotation.y = Math.PI;
    wheelGrp.add(dial);
  }

  g.add(wheelGrp);
  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x32f0ff, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.y = hubY;
    glow.scale.set(96, 96, 1);
    g.add(glow);
  }
  return g;
}

/**
 * Huge docked Oil Tanker Ship (~164m long along local Z, 26m beam):
 * Deep oxide-red waterline hull (-12..+2.5), dark steel freeboard, flat oxide-red tanker deck lined
 * with silver crude-oil cargo pipelines, midship hose manifold cranes, and lit white aft bridge tower.
 */
export function createOilTankerShip(THREE, textures) {
  const g = new THREE.Group();
  const hullDarkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x181f2c, roughness: 0.56, metalness: 0.36 }));
  const hullRedMat = markShared(new THREE.MeshStandardMaterial({ color: 0x8e241b, roughness: 0.64, metalness: 0.18 }));
  const deckRedMat = markShared(new THREE.MeshStandardMaterial({ color: 0x6e241e, roughness: 0.78 }));
  const pipeMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd4dde8, roughness: 0.32, metalness: 0.65 }));
  const craneYellowMat = markShared(new THREE.MeshStandardMaterial({ color: 0xf0b828, roughness: 0.45, metalness: 0.32 }));
  const whiteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xedf2f8, roughness: 0.44 }));
  const funnelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd13224, roughness: 0.48 }));
  const winGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe49e }));

  // Oxide-red lower waterline hull (-12..+2.5) + dark steel freeboard (+2.5..+9.5)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(25.0, 14.5, 146.0), hullRedMat);
  lowerHull.position.set(0, -4.75, 0);
  g.add(lowerHull);
  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(26.0, 7.2, 150.0), hullDarkMat);
  upperHull.position.set(0, 6.0, 0);
  g.add(upperHull);

  // Flared bow prow at -Z
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 13.4, 22.0, 4), hullDarkMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1.0, 1.0, 0.55);
  bow.position.set(0, 5.8, -82.0);
  g.add(bow);

  // Flat oxide-red main oil tanker deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.6, 144.0), deckRedMat);
  deck.position.set(0, 9.8, 0);
  g.add(deck);

  // Long parallel silver crude-oil pipelines & center catwalk running down the tanker deck
  for (const px of [-5.2, -3.4, -1.6, 1.6, 3.4, 5.2]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 108.0, 8), pipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, 10.6, -10.0);
    g.add(pipe);
  }
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 106.0), whiteMat);
  catwalk.position.set(0, 11.4, -10.0);
  g.add(catwalk);

  // Cylindrical cargo tank hatch domes & midship yellow manifold hose-handling cranes
  for (let hz = -54; hz <= 26; hz += 16) {
    for (const hx of [-8.8, 8.8]) {
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 1.8, 10), whiteMat);
      hatch.position.set(hx, 10.8, hz);
      g.add(hatch);
    }
  }
  for (const cz of [-18, 6]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 12.0, 8), craneYellowMat);
    mast.position.set(-8.5, 15.8, cz);
    g.add(mast);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.75, 0.85), craneYellowMat);
    boom.rotation.z = -0.22;
    boom.position.set(-14.2, 20.5, cz);
    g.add(boom);
  }

  // Tall white aft bridge superstructure + glowing cabin windows + red funnel (z = +56)
  const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(22.0, 16.5, 16.0), whiteMat);
  bridgeBase.position.set(0, 18.2, 56.0);
  g.add(bridgeBase);
  const bridgeWing = new THREE.Mesh(new THREE.BoxGeometry(29.0, 3.2, 5.6), whiteMat);
  bridgeWing.position.set(0, 27.6, 54.0);
  g.add(bridgeWing);
  for (const wy of [14.0, 18.5, 23.0, 27.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(wy > 26 ? 27.4 : 22.4, 1.1, wy > 26 ? 6.0 : 16.4), winGlowMat);
    win.position.set(0, wy, wy > 26 ? 54.0 : 56.0);
    g.add(win);
  }
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 9.5, 6.8), funnelMat);
  funnel.position.set(0, 31.2, 62.5);
  g.add(funnel);

  // Subtle warm deck floodlights along the catwalk
  if (textures?.glow) {
    for (const lz of [-44, -12, 20]) {
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures.glow, color: 0xffd27a, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      fl.position.set(0, 13.5, lz);
      fl.scale.set(14, 14, 1);
      g.add(fl);
    }
  }
  return g;
}

function makeNeonCanvasSign(THREE, topText, mainText, bgHex, borderHex, textHex) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = borderHex;
  ctx.font = '800 28px "Noto Sans JP", system-ui, sans-serif';
  ctx.fillText(topText, 256, 44);
  ctx.fillStyle = textHex;
  ctx.font = '900 54px "Noto Sans JP", "Arial Black", system-ui, sans-serif';
  ctx.fillText(mainText, 256, 108, 470);
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hachiko Memorial Statue Plaza + Illuminated Shibuya Station Glass Canopy (-14 buried plinth).
 */
export function createHachikoPlaza(THREE, textures) {
  const g = new THREE.Group();
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0x525a66, roughness: 0.85 }));
  const brickMat = markShared(new THREE.MeshStandardMaterial({ color: 0x8a4838, roughness: 0.86 }));
  const graniteMat = markShared(new THREE.MeshStandardMaterial({ color: 0x7c8490, roughness: 0.58, metalness: 0.14 }));
  const bronzeMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5a4634, roughness: 0.34, metalness: 0.72 }));
  const shrubMat = markShared(new THREE.MeshStandardMaterial({ color: 0x265836, roughness: 0.86 }));
  const glassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x8cd8ff, emissive: 0x4fb8ff, emissiveIntensity: 0.95, roughness: 0.25, metalness: 0.45,
  }));

  // Landscaped corner brick plaza (-14 buried base)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(22, 15.0, 22), stoneMat);
  plinth.position.y = -6.5;
  g.add(plinth);
  const planter = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.9, 10.5), brickMat);
  planter.position.set(-4.0, 1.4, 2.5);
  g.add(planter);
  for (const [sx, sz] of [[-7.2, 5.5], [-0.8, 5.5], [-7.2, -0.5], [-0.8, -0.5]]) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), shrubMat);
    bush.position.set(sx, 2.4, sz);
    g.add(bush);
  }

  // Tiered granite memorial pedestal + sculpted bronze Akita dog silhouette (Hachiko!)
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 4.2), graniteMat);
  pedBase.position.set(-4.0, 2.35, 2.5);
  const pedTop = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.6, 3.0), graniteMat);
  pedTop.position.set(-4.0, 3.65, 2.5);
  g.add(pedBase, pedTop);

  const dog = new THREE.Group();
  dog.position.set(-4.0, 4.45, 2.5);
  dog.rotation.y = -0.65;
  // Seated torso, upright chest, front legs, Akita head, pointed ears & curled tail
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 1.65, 10), bronzeMat);
  body.rotation.x = 0.28;
  body.position.set(0, 0.95, 0.12);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), bronzeMat);
  chest.position.set(0, 1.48, -0.22);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), bronzeMat);
  head.position.set(0, 2.15, -0.36);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 8), bronzeMat);
  snout.rotation.x = -Math.PI / 2;
  snout.position.set(0, 2.08, -0.78);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 6, 12, Math.PI * 1.35), bronzeMat);
  tail.rotation.y = Math.PI / 2;
  tail.position.set(0, 0.85, 0.82);
  dog.add(body, chest, head, snout, tail);
  for (const ex of [-0.26, 0.26]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), bronzeMat);
    ear.position.set(ex, 2.62, -0.34);
    ear.rotation.z = -ex * 0.4;
    dog.add(ear);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 1.25, 8), bronzeMat);
    leg.position.set(ex * 1.1, 0.62, -0.36);
    dog.add(leg);
  }
  g.add(dog);

  // Illuminated Shibuya Station entrance awning behind Hachiko
  const stationWall = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 16), glassMat);
  stationWall.position.set(5.5, 7.0, -2.0);
  const signTex = makeNeonCanvasSign(THREE, 'JR 渋谷駅 · ハチ公口', 'HACHIKO SQUARE', '#0d1a2c', '#4eeeff', '#fff8e6');
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 12.0), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(0.35, 11.4, -2.0);
  g.add(stationWall, sign);

  if (textures?.glow) {
    const spot = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffd282, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    spot.position.set(-4.0, 6.2, 2.5);
    spot.scale.set(12, 12, 1);
    g.add(spot);
  }
  return g;
}

/**
 * Iconic Shibuya Center-Gai Neon Gateway Arch + Vertical Japanese Entertainment Signs (-14 buried base).
 */
export function createShibuyaCenterGaiArch(THREE, textures) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262e3e, metalness: 0.65, roughness: 0.36 }));
  const pinkNeon = markShared(new THREE.MeshBasicMaterial({ color: 0xff40b8 }));
  const cyanNeon = markShared(new THREE.MeshBasicMaterial({ color: 0x30f0ff }));
  const warmGlow = markShared(new THREE.MeshBasicMaterial({ color: 0xffe08a }));

  // Flanking illuminated steel gateway towers (-14..+14)
  for (const sz of [-6.8, 6.8]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 28.0, 1.8), steelMat);
    tower.position.set(0, 0, sz);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.05, 11.5, 0.45), sz < 0 ? pinkNeon : cyanNeon);
    strip.position.set(0, 7.2, sz);
    g.add(tower, strip);
  }

  // Arched neon overhead sign facing the road (-X)
  const archTex = makeNeonCanvasSign(THREE, 'SHIBUYA CENTER-GAI', '渋谷センター街', '#1c0c2e', '#ff48c4', '#fff7d6');
  const archMat = new THREE.MeshBasicMaterial({ map: archTex });
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 14.8), [
    archMat, archMat, steelMat, steelMat, steelMat, steelMat,
  ]);
  signBox.position.set(0, 12.2, 0);
  g.add(signBox);

  // Flanking neon vertical entertainment shop signs behind the arch
  const bladeColors = [pinkNeon, cyanNeon, warmGlow];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const depth = 6.5 + Math.floor(i / 2) * 5.8;
    const shop = new THREE.Mesh(new THREE.BoxGeometry(4.6, 26.0, 5.0), steelMat);
    shop.position.set(depth, -1.0, side * 7.8);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9.2, 1.8), bladeColors[i % 3]);
    blade.position.set(depth - 1.2, 9.5 + (i % 2) * 2.5, side * 4.8);
    g.add(shop, blade);
  }

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff52c8, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(-1.0, 12.2, 0);
    glow.scale.set(22, 14, 1);
    g.add(glow);
  }
  return g;
}

/**
 * Meiji Jingu Grand Cypress Otorii Gate + Illuminated Sake Barrel Wall (Kazaridaru) + Yoyogi Cedar Forest (-14 buried).
 */
export function createMeijiJinguGate(THREE, textures) {
  const g = new THREE.Group();
  const cypressMat = markShared(new THREE.MeshStandardMaterial({ color: 0x9c764e, roughness: 0.78 }));
  const darkBaseMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 }));
  const copperMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2c4a3e, roughness: 0.55, metalness: 0.35 }));
  const goldMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd55c }));
  const gravelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x62666c, roughness: 0.94 }));
  const trunkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.92 }));
  const foliageMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1e4a2e, emissive: 0x102216, emissiveIntensity: 0.35, roughness: 0.84 }));

  // Gravel shrine approach plinth (-14 buried)
  const pad = new THREE.Mesh(new THREE.BoxGeometry(36, 15.0, 38), gravelMat);
  pad.position.y = -6.5;
  g.add(pad);

  // Monumental Meiji Jingu Otorii Gate (rotated to face approaching traffic along -X)
  const torii = new THREE.Group();
  torii.position.set(-3.0, 1.0, 0);
  torii.rotation.y = Math.PI / 2;
  for (const tx of [-7.2, 7.2]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 3.2, 12), darkBaseMat);
    foot.position.set(tx, 1.6, 0);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.12, 18.5, 12), cypressMat);
    col.position.set(tx, 10.6, 0);
    torii.add(foot, col);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(20.4, 1.1, 1.2), cypressMat);
  nuki.position.set(0, 16.2, 0);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(24.6, 1.5, 1.85), cypressMat);
  kasagi.position.set(0, 20.1, 0);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.55, 2.05), copperMat);
  roofCap.position.set(0, 21.05, 0);
  // Central strut + golden imperial chrysanthemum crest
  const strut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 1.0), cypressMat);
  strut.position.set(0, 18.1, 0);
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.35, 14), goldMat);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 18.1, 0);
  torii.add(nuki, kasagi, roofCap, strut, crest);
  g.add(torii);

  // Famous illuminated Kazaridaru Sake Barrel Wall beside the forest path
  const barrelCv = document.createElement('canvas');
  barrelCv.width = 512;
  barrelCv.height = 192;
  const bctx = barrelCv.getContext('2d');
  bctx.fillStyle = '#241a14';
  bctx.fillRect(0, 0, 512, 192);
  const bCols = ['#f4efe2', '#d9382c', '#1e58a8', '#f2b830', '#2b8250'];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      bctx.fillStyle = bCols[(r * 3 + c) % bCols.length];
      bctx.fillRect(10 + c * 62, 12 + r * 58, 52, 48);
      bctx.strokeStyle = '#3a2b1c';
      bctx.lineWidth = 4;
      bctx.strokeRect(10 + c * 62, 12 + r * 58, 52, 48);
    }
  }
  const barrelTex = new THREE.CanvasTexture(barrelCv);
  if (THREE.SRGBColorSpace) barrelTex.colorSpace = THREE.SRGBColorSpace;
  const barrelMat = new THREE.MeshStandardMaterial({
    map: barrelTex, emissive: 0xffd59c, emissiveMap: barrelTex, emissiveIntensity: 0.52, roughness: 0.65,
  });
  const barrelWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.2, 14.5), barrelMat);
  barrelWall.position.set(3.5, 3.6, -12.0);
  const barrelRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 15.6), copperMat);
  barrelRoof.position.set(3.5, 6.4, -12.0);
  g.add(barrelWall, barrelRoof);

  // Deep Meiji Jingu / Yoyogi cedar forest backdrop framing the torii
  const treeCoords = [[-2, -16], [10, -14], [12, -4], [11, 6], [10, 15], [-2, 16], [4, 14]];
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz] = treeCoords[i];
    const h = 15 + (i % 3) * 4;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, h * 0.55, 7), trunkMat);
    tr.position.set(tx, h * 0.27, tz);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(4.8, h * 0.62, 8), foliageMat);
    c1.position.set(tx, h * 0.62, tz);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(3.5, h * 0.5, 8), foliageMat);
    c2.position.set(tx, h * 0.88, tz);
    g.add(tr, c1, c2);
  }

  if (textures?.glow) {
    const flood = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffc668, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    flood.position.set(-4.0, 12.0, 0);
    flood.scale.set(30, 26, 1);
    g.add(flood);
  }
  return g;
}

/**
 * 成田市櫻山公園 (Narita Sakurayama Park): Famous plane-spotting hillside covered in illuminated
 * night cherry-blossom (Yozakura) sakura trees + timber viewing pavilion overlooking the runway!
 */
export function createNaritaSakurayamaPark(THREE, textures) {
  const g = new THREE.Group();
  const hillMat = markShared(new THREE.MeshStandardMaterial({ color: 0x26422c, roughness: 0.90 }));
  const deckMat = markShared(new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.85 }));
  const trunkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x422d22, roughness: 0.90 }));
  const sakuraMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffb8d4, emissive: 0xff7eb6, emissiveIntensity: 0.68, roughness: 0.72,
  }));
  const sakuraPaleMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffe0ec, emissive: 0xffa6cb, emissiveIntensity: 0.62, roughness: 0.72,
  }));
  const lanternMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));

  // Sculpted grassy park mound (-14 buried base)
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(20, 29, 21.0, 12), hillMat);
  hill.scale.set(1.0, 1.0, 1.55);
  hill.position.y = -3.5; // -14..+7
  g.add(hill);

  // Timber plane-spotting observation deck & gazebo perched atop Sakurayama Hill
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.7, 14.0), deckMat);
  deck.position.set(-4.0, 7.2, 0);
  g.add(deck);
  for (const [px, pz] of [[-8.2, -5.2], [-8.2, 5.2], [0.2, -5.2], [0.2, 5.2]]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.4, 7), deckMat);
    col.position.set(px, 9.6, pz);
    g.add(col);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.2, 4), markShared(new THREE.MeshStandardMaterial({ color: 0x2d3846, roughness: 0.7 })));
  roof.rotation.y = Math.PI / 4;
  roof.position.set(-4.0, 13.2, 0);
  g.add(roof);
  const parkSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 1.9, 7.8),
    new THREE.MeshBasicMaterial({ map: makeNeonCanvasSign(THREE, 'NARITA SAKURAYAMA', '成田市櫻山公園', '#2a1224', '#ff9ecc', '#fff4f8') })
  );
  parkSign.position.set(-9.4, 9.2, 0);
  g.add(parkSign);

  // 12 lush illuminated Yozakura pink-white cherry-blossom trees across the hillside
  const spots = [
    [-14, -22, 4.2], [-10, -12, 6.2], [6, -18, 6.8], [12, -8, 6.5],
    [10, 4, 6.8], [12, 16, 6.2], [-12, 14, 6.0], [-15, 24, 4.0],
    [0, -26, 5.2], [2, 22, 5.6], [-4, -17, 6.8], [-2, 15, 6.8],
  ];
  for (let i = 0; i < spots.length; i++) {
    const [sx, sz, baseY] = spots[i];
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 5.4, 6), trunkMat);
    tr.position.set(sx, baseY + 2.4, sz);
    const mat = i % 2 === 0 ? sakuraMat : sakuraPaleMat;
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), mat);
    b1.scale.set(1.2, 0.78, 1.15);
    b1.position.set(sx, baseY + 5.6, sz);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), sakuraPaleMat);
    b2.position.set(sx + 1.4, baseY + 6.8, sz - 0.8);
    g.add(tr, b1, b2);
  }
  for (const lz of [-6, 0, 6]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lanternMat);
    l.position.set(-8.6, 11.2, lz);
    g.add(l);
  }

  if (textures?.glow) {
    const yozakuraGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff8ec4, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    yozakuraGlow.position.set(0, 12.0, 0);
    yozakuraGlow.scale.set(52, 32, 1);
    g.add(yozakuraGlow);
  }
  return g;
}

/**
 * 成田山表參道 (Naritasan Omotesando): Historic Edo-style timber Machiya shopping street
 * with pitched dark-slate tiled eaves, glowing shoji storefronts, hanging lanterns & wooden signage!
 */
export function createNaritaOmotesandoStreet(THREE, textures) {
  const g = new THREE.Group();
  const timberMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.86 }));
  const plasterMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.82 }));
  const tileMat = markShared(new THREE.MeshStandardMaterial({ color: 0x242c38, roughness: 0.62, metalness: 0.25 }));
  const shojiMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe09c }));
  const lanternRed = markShared(new THREE.MeshBasicMaterial({ color: 0xff4632 }));
  const lanternWhite = markShared(new THREE.MeshBasicMaterial({ color: 0xfff2cc }));

  // Cobblestone base plinth (-14..+0.4)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(18, 14.4, 68), markShared(new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.92 })));
  plinth.position.y = -6.8;
  g.add(plinth);

  // 5 varied two-story Edo Machiya townhouses along local Z (-26..+26), facing -X toward the road
  for (let i = 0; i < 5; i++) {
    const mz = -24 + i * 12;
    const h = i % 2 === 0 ? 9.2 : 8.2;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(11.0, 4.4, 11.2), timberMat);
    lower.position.set(1.5, 2.2, mz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(10.6, h - 4.4, 11.0), i % 3 === 0 ? plasterMat : timberMat);
    upper.position.set(1.7, 4.4 + (h - 4.4) * 0.5, mz);
    // Projecting tiled lower eave & pitched upper roof
    const eave = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.65, 11.6), tileMat);
    eave.rotation.z = 0.20;
    eave.position.set(0.4, 4.5, mz);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.72, 3.0, 4), tileMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(13.6, 1.0, 12.2);
    roof.position.set(1.4, h + 1.2, mz);
    // Warm glowing latticed shoji shopfront + upper floor windows
    const shopWin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 8.6), shojiMat);
    shopWin.position.set(-4.08, 2.0, mz);
    const upWin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 6.4), shojiMat);
    upWin.position.set(-3.68, 6.4, mz);
    g.add(lower, upper, eave, roof, shopWin, upWin);

    // Hanging red & white paper chochin lanterns under the storefront eaves
    for (const off of [-3.4, 0, 3.4]) {
      const lant = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), (i + Math.abs(off)) % 2 === 0 ? lanternRed : lanternWhite);
      lant.scale.set(0.85, 1.35, 0.85);
      lant.position.set(-5.2, 3.4, mz + off);
      g.add(lant);
    }
  }

  // Prominent Omotesando entrance wooden plaque facing traffic
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 2.6, 10.4),
    new THREE.MeshBasicMaterial({ map: makeNeonCanvasSign(THREE, 'NARITASAN OMOTESANDO', '成田山表參道', '#2e1c12', '#ffd274', '#fff6e0') })
  );
  sign.position.set(-5.8, 7.6, -24);
  g.add(sign);

  if (textures?.glow) {
    for (const gz of [-18, 0, 18]) {
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures.glow, color: 0xffa848, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      gl.position.set(-5.6, 4.5, gz);
      gl.scale.set(18, 14, 1);
      g.add(gl);
    }
  }
  return g;
}

/**
 * 成田山新勝寺 (Naritasan Shinshoji Temple): Grand vermilion Niomon Gate w/ giant lantern,
 * iconic illuminated Three-Story Pagoda (三重塔) & sweeping Dai-Hondo Main Hall (-14 buried plinth).
 */
export function createNaritasanShinshoji(THREE, textures) {
  const g = new THREE.Group();
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0x454b58, roughness: 0.90 }));
  const vermilionMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xd4281c, emissive: 0x6c1408, emissiveIntensity: 0.62, roughness: 0.44,
  }));
  const woodMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b261a, roughness: 0.82 }));
  const roofMat = markShared(new THREE.MeshStandardMaterial({ color: 0x232c3a, roughness: 0.56, metalness: 0.30 }));
  const goldMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd564 }));
  const giantLanternMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff3b24 }));
  const warmGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe29c }));

  const addTierRoof = (parent, w, d, h, y) => {
    const eave = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, d), roofMat);
    eave.position.y = y;
    const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, h, 4), roofMat);
    hip.rotation.y = Math.PI / 4;
    hip.scale.set(w * 0.96, 1.0, d * 0.96);
    hip.position.y = y + h * 0.5;
    parent.add(eave, hip);
  };

  // Stone temple precinct terrace (-14..+1.5)
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(54, 15.5, 62), stoneMat);
  terrace.position.y = -6.25;
  g.add(terrace);

  // 1. Vermilion Niomon Gate (foreground facing -X toward road) + Giant Red Chochin Lantern
  const gate = new THREE.Group();
  gate.position.set(-14.0, 1.5, 10.0);
  gate.rotation.y = Math.PI / 2;
  for (const px of [-8.0, -3.5, 3.5, 8.0]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 8.0, 8), vermilionMat);
    col.position.set(px, 4.0, 0);
    gate.add(col);
  }
  const gateUpper = new THREE.Mesh(new THREE.BoxGeometry(18.5, 4.8, 8.8), vermilionMat);
  gateUpper.position.y = 10.2;
  gate.add(gateUpper);
  addTierRoof(gate, 23.0, 13.0, 5.2, 12.6);
  const giantLantern = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 10), giantLanternMat);
  giantLantern.scale.set(0.95, 1.45, 0.95);
  giantLantern.position.set(0, 5.8, 0);
  gate.add(giantLantern);
  g.add(gate);

  // 2. Iconic Illuminated Three-Story Pagoda (三重塔, rising ~34u high!)
  const pagoda = new THREE.Group();
  pagoda.position.set(-10.0, 1.5, -16.0);
  const tiers = [
    { y: 0, bodyW: 9.2, bodyH: 6.4, roofW: 14.5, roofH: 3.4 },
    { y: 8.6, bodyW: 7.4, bodyH: 5.6, roofW: 12.2, roofH: 3.0 },
    { y: 16.0, bodyW: 5.8, bodyH: 5.2, roofW: 10.2, roofH: 3.2 },
  ];
  for (const t of tiers) {
    const core = new THREE.Mesh(new THREE.BoxGeometry(t.bodyW, t.bodyH, t.bodyW), vermilionMat);
    core.position.y = t.y + t.bodyH * 0.5;
    const accent = new THREE.Mesh(new THREE.BoxGeometry(t.bodyW + 0.3, 1.1, t.bodyW + 0.3), goldMat);
    accent.position.y = t.y + t.bodyH - 0.6;
    pagoda.add(core, accent);
    addTierRoof(pagoda, t.roofW, t.roofW, t.roofH, t.y + t.bodyH);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 8.8, 8), goldMat);
  spire.position.y = 28.4;
  pagoda.add(spire);
  g.add(pagoda);

  // 3. Grand Dai-Hondo Main Hall set behind gate & pagoda
  const hall = new THREE.Group();
  hall.position.set(12.0, 1.5, 0);
  const hallBody = new THREE.Mesh(new THREE.BoxGeometry(22.0, 12.0, 38.0), woodMat);
  hallBody.position.y = 6.0;
  const altarGlow = new THREE.Mesh(new THREE.BoxGeometry(22.5, 5.5, 24.0), warmGlowMat);
  altarGlow.position.y = 5.4;
  hall.add(hallBody, altarGlow);
  addTierRoof(hall, 30.0, 48.0, 11.5, 12.0);
  g.add(hall);

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 2.8, 12.2),
    new THREE.MeshBasicMaterial({ map: makeNeonCanvasSign(THREE, 'NARITASAN SHINSHOJI', '成田山新勝寺', '#2c0d0a', '#ffd564', '#fff5dc') })
  );
  plaque.position.set(-21.0, 9.8, 10.0);
  g.add(plaque);

  if (textures?.glow) {
    const flood = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff9e42, transparent: true, opacity: 0.54, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    flood.position.set(-10.0, 16.0, -4.0);
    flood.scale.set(56, 44, 1);
    g.add(flood);
  }
  return g;
}

/**
 * Kasumigaseki C1 Tunnel Suspended Twin Jet Ventilation Fans + Hanging Overhead Directional/Warning Sign + SOS Bay.
 */
export function createKasumigasekiTunnelModule(THREE, textures, mode = 'fan', signTitle = '霞が関 · 三宅坂 JCT', signSub = 'KASUMIGASEKI · CURVE AHEAD') {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x353e4c, metalness: 0.72, roughness: 0.36 }));
  const fanHousingMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4b5666, metalness: 0.65, roughness: 0.40 }));
  const sosRedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff342c }));
  const exitGreenMat = markShared(new THREE.MeshBasicMaterial({ color: 0x26f592 }));

  if (mode === 'fan') {
    // Twin cylindrical tunnel ventilation jet fans suspended beneath ceiling crown
    for (const fx of [-4.2, 4.2]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 0.6), steelMat);
      mount.position.set(fx, 10.6, 0);
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 3.8, 12), fanHousingMat);
      duct.rotation.x = Math.PI / 2;
      duct.position.set(fx, 9.45, 0);
      const intake = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.08, 6, 14), steelMat);
      intake.position.set(fx, 9.45, 1.9);
      g.add(mount, duct, intake);
    }
  } else {
    // Illuminated hanging C1 green expressway directional sign OR amber curve-warning matrix board
    const isWarn = mode === 'warn';
    const tex = makeNeonCanvasSign(
      THREE,
      signSub,
      signTitle,
      isWarn ? '#1c1206' : '#0a4f2c',
      isWarn ? '#ffae24' : '#eaf5ef',
      isWarn ? '#ffd254' : '#ffffff'
    );
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const board = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.6, 0.35), [
      steelMat, steelMat, steelMat, steelMat, mat, mat,
    ]);
    board.position.set(0, 9.2, 0);
    for (const sx of [-4.2, 4.2]) {
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), steelMat);
      hanger.position.set(sx, 10.7, 0);
      g.add(hanger);
    }
    g.add(board);
  }

  // Sparse wall-mounted bright red SOS Emergency Telephone box (left) & glowing green EXIT alcove (right)
  const sosBox = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.8, 1.2), sosRedMat);
  sosBox.position.set(-13.7, 2.2, 0);
  const exitBox = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 2.6), exitGreenMat);
  exitBox.position.set(13.7, 2.4, 0);
  g.add(sosBox, exitBox);
  void textures;
  return g;
}

/**
 * C1 Kasumigaseki Sunken Open-Sky Trench Cross-Beam (bridges left/right retaining walls overhead while revealing Tokyo skyscrapers above!).
 */
export function createKasumigasekiTrenchStrut(THREE) {
  const g = new THREE.Group();
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.86, metalness: 0.14 }));
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 26.0, 22.0), concMat);
  wallL.position.set(-14.6, 1.0, 0);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 26.0, 22.0), concMat);
  wallR.position.set(14.6, 1.0, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(30.4, 1.45, 2.4), concMat);
  beam.position.set(0, 12.2, 0);
  g.add(wallL, wallR, beam);
  return g;
}

/**
 * Authentic Cylindrical SHIBUYA 109 Tower + Rear Splayed Retail Wings & Red UQ/H&M Vertical Signs (-14 buried).
 * Local +Z faces the approaching player (u = 0.5 on CylinderGeometry rotated by PI - 0.24 aims straight at oncoming traffic!).
 */
export function createShibuya109Cylinder(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const wingMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xd0d4de,
    map: sTex.modernRetailWall,
    emissive: 0xffffff,
    emissiveMap: sTex.modernRetailEmissive,
    emissiveIntensity: 0.72,
    roughness: 0.58,
    metalness: 0.16,
  }));
  const stoneCapMat = markShared(new THREE.MeshStandardMaterial({ color: 0x626a7a, roughness: 0.62, metalness: 0.22 }));
  const cylMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sTex.shibuya109Face,
    emissive: 0xffffff,
    emissiveMap: sTex.shibuya109Emissive,
    emissiveIntensity: 1.18,
    roughness: 0.44,
    metalness: 0.18,
  }));
  const redSignMat = markShared(new THREE.MeshBasicMaterial({ color: 0xe6202a }));
  const warmRetailMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sTex.warmRetailBase,
    emissive: 0xffffff,
    emissiveMap: sTex.warmRetailEmissive,
    emissiveIntensity: 1.0,
    roughness: 0.36,
    metalness: 0.22,
  }));

  // Iconic central ribbed silver-grey cylinder (-14..+31 -> height 45 so magenta "109 SHIBUYA" crown sits proudly inside camera frame!)
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 45.0, 28), cylMat);
  cyl.position.set(0, 8.5, 0);
  cyl.rotation.y = Math.PI - 0.22;
  g.add(cyl);

  // Architectural crown collar + glowing magenta halo ring framing the "109" logo
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(7.35, 7.35, 1.2, 28), stoneCapMat);
  cap.position.set(0, 31.4, 0);
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(7.5, 0.24, 6, 28, Math.PI * 0.78),
    markShared(new THREE.MeshBasicMaterial({ color: 0xff46c8 }))
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.rotation.z = -Math.PI * 0.14;
  haloRing.position.set(0, 30.2, 0);
  g.add(cap, haloRing);

  // Flanking splayed retail wings set cleanly BEHIND the cylinder (-Z) so the circular tower projects forward toward the Scramble!
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(12.5, 39.0, 13.5), wingMat);
  wingL.position.set(-8.0, 5.5, -10.2);
  wingL.rotation.y = -0.30;
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(17.0, 41.0, 15.0), wingMat);
  wingR.position.set(10.6, 6.5, -9.2);
  wingR.rotation.y = 0.30;
  g.add(wingL, wingR);

  // Warm illuminated glass-mullion ground-floor entrance canopy wrapping the cylinder base
  const retailBase = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.9, 5.0, 24, 1, false, -Math.PI * 0.55, Math.PI * 1.1), warmRetailMat);
  retailBase.position.set(0, 2.5, 0);
  g.add(retailBase);

  // Vertical red fashion retail blade signs on the flanking wings facing +Z
  const uqSign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9.0, 1.0), redSignMat);
  uqSign.position.set(-10.4, 19.5, -2.4);
  const hmSign = new THREE.Mesh(new THREE.BoxGeometry(4.0, 8.2, 1.0), redSignMat);
  hmSign.position.set(12.2, 18.8, -1.5);
  g.add(uqSign, hmSign);

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff4ec8, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(-1.4, 26.5, 8.2);
    glow.scale.set(24, 16, 1);
    g.add(glow);
  }
  return g;
}

/**
 * Iconic Shibuya Scramble Left Corner Building (L'Occitane / Yakult Curved Corner w/ Twin White Rooftop Mega-Billboards, -14 buried).
 * Designed with yawAdd = 0 on the LEFT side of the road (-X) so its curved corner & rooftop billboards face (+X, +Z) toward approaching players!
 */
export function createShibuyaQFrontHero(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1e2534, roughness: 0.55, metalness: 0.48 }));
  const concreteMat = markShared(new THREE.MeshStandardMaterial({ color: 0x454e60, roughness: 0.72, metalness: 0.18 }));
  const bulbMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const commMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: sTex.commercialWall, emissive: 0xffffff, emissiveMap: sTex.commercialEmissive, emissiveIntensity: 1.02, roughness: 0.52,
  }));
  const warmAtriumMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: sTex.warmRetailBase, emissive: 0xffffff, emissiveMap: sTex.warmRetailEmissive, emissiveIntensity: 1.02, roughness: 0.34, metalness: 0.24,
  }));

  // Main stepped corner block (-14..+35)
  const core = new THREE.Mesh(new THREE.BoxGeometry(22.0, 49.0, 24.0), commMat);
  core.position.set(-2.0, 10.5, 0);
  g.add(core);

  // Curved corner facade cylinder projecting toward (+X, +Z) — the Scramble intersection!
  const cornerCyl = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.4, 48.0, 20), commMat);
  cornerCyl.position.set(7.5, 10.0, 9.2);
  cornerCyl.rotation.y = Math.PI * 0.25;
  g.add(cornerCyl);

  // Warm glowing mullioned 2-story corner cafe / L'Occitane glass base
  const cornerGlass = new THREE.Mesh(new THREE.CylinderGeometry(8.55, 8.6, 5.8, 20), warmAtriumMat);
  cornerGlass.position.set(7.5, 2.9, 9.2);
  g.add(cornerGlass);

  // Rooftop mechanical parapet
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(20.0, 2.2, 22.0), concreteMat);
  parapet.position.set(-2.0, 36.1, 0);
  g.add(parapet);

  // Twin bright white/cream rooftop mega-billboards (Photo-3 left iconic white illuminated rooftop signs!) facing (+X, +Z)
  const crownTexA = makeNeonCanvasSign(THREE, 'SHIBUYA SCRAMBLE', 'Yakult · 渋谷', '#f8fafc', '#e61e2a', '#d91824');
  const crownMatA = new THREE.MeshBasicMaterial({ map: crownTexA });
  const crownA = new THREE.Mesh(new THREE.BoxGeometry(14.5, 7.6, 1.1), [
    steelMat, steelMat, steelMat, steelMat, crownMatA, crownMatA,
  ]);
  crownA.position.set(6.5, 39.8, 10.8);
  crownA.rotation.y = 0.52;
  g.add(crownA);

  const crownTexB = makeNeonCanvasSign(THREE, 'SHIBUYA STATION', "L'OCCITANE · CAFE", '#fff9eb', '#d49a2a', '#262018');
  const crownMatB = new THREE.MeshBasicMaterial({ map: crownTexB });
  const crownB = new THREE.Mesh(new THREE.BoxGeometry(12.2, 6.8, 1.1), [
    steelMat, steelMat, steelMat, steelMat, crownMatB, crownMatB,
  ]);
  crownB.position.set(-5.8, 39.4, 12.2);
  crownB.rotation.y = 0.14;
  g.add(crownB);

  // Iconic bright white rooftop floodlight lamp array along top edge of main billboard
  const rad = 0.52;
  for (let i = -6; i <= 6; i += 2) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 6, 6), bulbMat);
    lamp.position.set(6.5 + Math.cos(rad) * i, 44.1, 10.8 - Math.sin(rad) * i);
    g.add(lamp);
  }

  if (textures?.glow) {
    const wash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffe6b8, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    wash.position.set(9.0, 39.0, 13.5);
    wash.scale.set(34, 24, 1);
    g.add(wash);
  }
  return g;
}

/**
 * Iconic Shibuya QFRONT / Tsutaya / Starbucks Right Foreground Glass Curtain-Wall Hero Tower (-14 buried).
 * Placed on the RIGHT foreground corner of Scramble (+X, yawAdd = 0) so its blazing LED screen & golden 2-story Starbucks atrium face (-X, +Z)!
 */
export function createShibuyaTsutayaHero(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const frameMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1d2638, roughness: 0.42, metalness: 0.62 }));
  const glassWallMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sTex.mediaWall,
    emissive: 0xffffff,
    emissiveMap: sTex.mediaEmissive,
    emissiveIntensity: 1.08,
    roughness: 0.24,
    metalness: 0.56,
  }));
  const warmAtriumMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: sTex.warmRetailBase, emissive: 0xffffff, emissiveMap: sTex.warmRetailEmissive, emissiveIntensity: 1.04, roughness: 0.34, metalness: 0.24,
  }));
  const screenTex = makeNeonCanvasSign(THREE, 'SHIBUYA TSUTAYA · QFRONT', 'SHIBUYA LIVE 4K', '#0a1e42', '#44e6ff', '#ffffff');
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });

  // Tall sleek vertical-mullion glass tower (-14..+44)
  const core = new THREE.Mesh(new THREE.BoxGeometry(22.0, 58.0, 26.0), glassWallMat);
  core.position.set(2.0, 15.0, 0);
  g.add(core);

  // Crisp architectural dark steel side mullions (kept strictly behind the angled corner LED screen!) & parapet crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(22.8, 1.8, 26.8), frameMat);
  crown.position.set(2.0, 44.8, 0);
  g.add(crown);
  for (const mz of [-12.6, -6.2, 0.2, 6.2]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.50, 50.0, 0.50), frameMat);
    fin.position.set(-9.15, 19.0, mz);
    g.add(fin);
  }

  // Signature QFRONT angled giant corner LED screen mounted cleanly PROUD in front of the facade (zero fin clipping!)
  const led = new THREE.Mesh(new THREE.BoxGeometry(14.8, 14.2, 1.1), [
    frameMat, frameMat, frameMat, frameMat, screenMat, screenMat,
  ]);
  led.position.set(-9.4, 21.0, 12.6);
  led.rotation.y = -0.38;
  g.add(led);

  // Golden illuminated glass-mullion 2-story Starbucks viewing atrium facing the Scramble
  const atrium = new THREE.Mesh(new THREE.BoxGeometry(18.0, 6.8, 22.0), warmAtriumMat);
  atrium.position.set(-0.6, 3.4, 2.5);
  g.add(atrium);
  const starbucksSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 1.6, 12.0),
    new THREE.MeshBasicMaterial({ map: makeNeonCanvasSign(THREE, '2F VIEW LOUNGE', 'STARBUCKS · TSUTAYA', '#0b3826', '#72e8b0', '#ffffff') })
  );
  starbucksSign.position.set(-9.75, 7.6, 3.0);
  g.add(starbucksSign);

  if (textures?.glow) {
    const wash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x58d4ff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    wash.position.set(-10.2, 21.0, 14.2);
    wash.scale.set(34, 24, 1);
    g.add(wash);
  }
  return g;
}

/**
 * Iconic Seibu Shibuya Department Store Canyon (Buildings A & B) with 3 Stacked Overhead Skybridges!
 * Inner building walls sit strictly at x = ±14.8 (29.6u clear highway width); lowest skybridge soffit >= 9.0u.
 */
export function createSeibuSkybridgeCorridor(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const ribMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xd2d0c8,
    map: sTex.seibuRibs,
    roughness: 0.78,
    metalness: 0.08,
  }));
  const soffitMat = markShared(new THREE.MeshStandardMaterial({ color: 0x626058, roughness: 0.85 }));
  const warmGlassMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe092 }));
  const coolGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x5c8ab8, emissive: 0x264872, emissiveIntensity: 0.85, roughness: 0.28, metalness: 0.45,
  }));
  const darkTrimMat = markShared(new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.65, metalness: 0.35 }));
  const shopGlowMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: sTex.warmRetailBase, emissive: 0xffffff, emissiveMap: sTex.warmRetailEmissive, emissiveIntensity: 1.0, roughness: 0.35, metalness: 0.22,
  }));
  const smbcMat = markShared(new THREE.MeshBasicMaterial({
    map: makeNeonCanvasSign(THREE, 'SMBC · SEIBU SHIBUYA', '三井住友銀行 · 西武渋谷', '#113a26', '#72e89c', '#ffffff'),
  }));
  const seibuLogoMat = markShared(new THREE.MeshBasicMaterial({
    map: makeNeonCanvasSign(THREE, 'DEPARTMENT STORE', 'S E I B U', '#262b34', '#d8dee8', '#ffffff'),
  }));

  const corridorLen = 54.0;
  // Flanking brutalist ribbed precast concrete Seibu A & B towers (-14..+32, clear road between -14.8..+14.8)
  for (const side of [-1, 1]) {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(13.0, 46.0, corridorLen), ribMat);
    bldg.position.set(side * 21.3, 9.0, 0); // inner wall at ±14.8
    g.add(bldg);

    // Bright illuminated glass-mullion luxury ground-floor retail arcade + dark mezzanine band
    const arcade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, corridorLen - 2.0), shopGlowMat);
    arcade.position.set(side * 14.72, 2.7, 0);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, corridorLen), darkTrimMat);
    fascia.position.set(side * 14.68, 5.8, 0);
    g.add(arcade, fascia);

    // Signature SEIBU brushed steel emblem & green SMBC sign on the right facade facing traffic
    const seibuSign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, 10.5), seibuLogoMat);
    seibuSign.position.set(side * 14.55, 7.6, -12.0);
    const bankSign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.0, 11.5), smbcMat);
    bankSign.position.set(side * 14.55, 5.8, 8.0);
    g.add(seibuSign, bankSign);
  }

  // 3 Stacked Pedestrian Skybridges Spanning Overhead Across the Road (widened to 36.4 so both ends seat solidly into Seibu A & B on curves!)
  const bridgeSpecs = [
    { y: 10.2, z: 10.0, h: 2.3, d: 4.8, warm: true },   // Lower glowing golden skybridge (soffit 9.05u)
    { y: 14.8, z: -4.0, h: 2.4, d: 5.0, warm: true },   // Middle glowing golden skybridge
    { y: 21.8, z: -14.0, h: 2.6, d: 5.4, warm: false }, // Upper tall blue-glass skybridge framing the night sky
  ];
  for (const br of bridgeSpecs) {
    // Concrete structural underside belly + roof slab
    const belly = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.72, br.d), soffitMat);
    belly.position.set(0, br.y - br.h * 0.5 + 0.36, br.z);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.48, br.d + 0.2), darkTrimMat);
    roof.position.set(0, br.y + br.h * 0.5 - 0.24, br.z);
    // Continuous glowing glass corridor walls (warm frosted gold on lower two, cool twilight glass on top)
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(36.0, br.h - 1.0, br.d - 0.35),
      br.warm ? warmGlassMat : coolGlassMat
    );
    glass.position.set(0, br.y + 0.08, br.z);
    g.add(belly, roof, glass);

    // Subtle dark window mullions along the bridge length
    for (let mx = -14; mx <= 14; mx += 4) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.22, br.h - 0.9, br.d - 0.2), darkTrimMat);
      mull.position.set(mx, br.y + 0.08, br.z);
      g.add(mull);
    }

    if (br.warm && textures?.glow) {
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textures.glow, color: 0xffc864, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      gl.position.set(0, br.y, br.z);
      gl.scale.set(28, 8, 1);
      g.add(gl);
    }
  }
  return g;
}

/**
 * Shibuya Scramble Full Multi-Directional Crosswalk + White Lane Arrows + Red Corner Curbs + Traffic Signal Poles + Sidewalk Crowds.
 * All poles & crowd silhouettes stay strictly outside |x| >= 13.0 (never on the driving lanes).
 */
export function createShibuyaScrambleIntersection(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);

  // Full criss-cross diagonal + perimeter Scramble zebra painting hugging the asphalt (lifted cleanly to y=0.11 so curved asphalt never clips it!)
  const crossMat = markShared(new THREE.MeshBasicMaterial({
    map: sTex.scrambleCrosswalk,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));
  const crossMesh = new THREE.Mesh(new THREE.PlaneGeometry(24.5, 36.0), crossMat);
  crossMesh.rotation.x = -Math.PI / 2;
  crossMesh.position.y = 0.11;
  g.add(crossMesh);

  // Painted white Tokyo boulevard lane arrows & stop bar right ahead of the Scramble (approaching from +Z!)
  const arrowMat = markShared(new THREE.MeshBasicMaterial({
    map: sTex.laneArrows,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }));
  const arrowMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 16.0), arrowMat);
  arrowMesh.rotation.x = -Math.PI / 2;
  arrowMesh.position.set(0, 0.112, 26.5);
  g.add(arrowMesh);

  // Subtle red Tokyo pedestrian-zone curb corner accents (photo-3 bottom-right touch!)
  const redCurbMat = markShared(new THREE.MeshStandardMaterial({ color: 0x9e242a, roughness: 0.72 }));
  for (const sx of [-1, 1]) {
    const rc = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 18.0), redCurbMat);
    rc.position.set(sx * 10.25, 0.14, 24.0);
    g.add(rc);
  }

  // 4 Corner Traffic Signal Masts with glowing red/green signals + warm streetlamps
  const poleMat = markShared(new THREE.MeshStandardMaterial({ color: 0x222834, metalness: 0.65, roughness: 0.38 }));
  const greenSig = markShared(new THREE.MeshBasicMaterial({ color: 0x26ff9c }));
  const redSig = markShared(new THREE.MeshBasicMaterial({ color: 0xff3228 }));
  const warmLamp = markShared(new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));

  for (const sx of [-1, 1]) {
    for (const sz of [-15.5, 15.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 8.2, 8), poleMat);
      pole.position.set(sx * 13.4, 4.1, sz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 0.2), poleMat);
      arm.position.set(sx * 11.8, 7.6, sz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.42), poleMat);
      box.position.set(sx * 11.0, 7.6, sz);
      const led = new THREE.Mesh(new THREE.CircleGeometry(0.18, 8), sz < 0 ? greenSig : redSig);
      led.position.set(sx * 11.0, 7.6, sz + 0.24);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), warmLamp);
      globe.position.set(sx * 13.4, 8.35, sz);
      g.add(pole, arm, box, led, globe);
    }
  }

  // Stylized pedestrian crowd silhouettes gathered on both sidewalks waiting to cross (strictly |x| >= 13.4)
  const coatColors = [0x1c2230, 0x2c3448, 0xd8dce6, 0x7c2e3e, 0x2e4a6e, 0xc29e74];
  const headMat = markShared(new THREE.MeshStandardMaterial({ color: 0x28242a, roughness: 0.8 }));
  const bodyGeo = markShared(new THREE.CylinderGeometry(0.22, 0.28, 1.35, 6));
  const headGeo = markShared(new THREE.SphereGeometry(0.18, 6, 5));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const px = side * (13.6 + (i % 4) * 0.95);
      const pz = -13.5 + (i * 1.28);
      const coatMat = markShared(new THREE.MeshStandardMaterial({ color: coatColors[i % coatColors.length], roughness: 0.82 }));
      const b = new THREE.Mesh(bodyGeo, coatMat);
      b.position.set(px, 0.72, pz);
      const hd = new THREE.Mesh(headGeo, headMat);
      hd.position.set(px, 1.56, pz);
      g.add(b, hd);
    }
  }
  void textures;
  return g;
}

/**
 * Tall Modern Cobalt-Blue Reflective Glass Skyscraper (Shibuya Scramble Square / Shibuya Stream backdrop, ~96u tall).
 */
export function createShibuyaScrambleSquareSkyscraper(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const glassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xd6e8ff,
    map: sTex.glassTower,
    emissive: 0xd8ecff,
    emissiveMap: sTex.glassTowerEmissive,
    emissiveIntensity: 0.92,
    roughness: 0.18,
    metalness: 0.74,
  }));
  const mediaScreenMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sTex.mediaWall,
    emissive: 0xffffff,
    emissiveMap: sTex.mediaEmissive,
    emissiveIntensity: 1.0,
    roughness: 0.28,
    metalness: 0.45,
  }));
  const beaconMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff3228 }));

  // Sleek tall reflective glass shaft (-14..+96)
  const tower = new THREE.Mesh(new THREE.BoxGeometry(28.0, 110.0, 22.0), glassMat);
  tower.position.set(0, 41.0, 0);
  g.add(tower);

  // Signature angular lower-facade glowing blue/magenta digital media wedge
  const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.6, 20.0, 18.0), mediaScreenMat);
  wedge.position.set(-14.2, 24.0, 0);
  g.add(wedge);

  // Rooftop sky-deck rim + aviation beacons
  const crown = new THREE.Mesh(new THREE.BoxGeometry(28.8, 1.6, 22.8), markShared(new THREE.MeshBasicMaterial({ color: 0x9cd8ff })));
  crown.position.set(0, 96.4, 0);
  g.add(crown);
  for (const bx of [-12, 12]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 6, 6), beaconMat);
    b.position.set(bx, 98.2, 0);
    g.add(b);
  }
  void textures;
  return g;
}

// ============================================================================
// HONG KONG HERO LANDMARKS (MONG KOK -> TST -> CHT -> CWB -> IEC -> TAIKOO)
// ============================================================================

/**
 * 1. Authentic Hong Kong Transport Department Overhead Highway Gantry
 * (Expressway Green #006a42 or Trunk Road Blue #0b4a92 with yellow HK Route Shield).
 */
export function createHkHighwayGantry(THREE, textures, titleZh, titleEn, routeNum = '1', isGreen = true, extraSub = '', spanWidth = 29) {
  const g = new THREE.Group();
  const halfW = spanWidth * 0.5;
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x7c8694, metalness: 0.72, roughness: 0.34 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262e3a, metalness: 0.58, roughness: 0.45 }));

  // Twin truss columns outside road clearance (|x| >= 14.5)
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 22.0, 8), steelMat);
    leg.position.set(sx * halfW, -1.0, 0);
    g.add(leg);
  }
  // Overhead horizontal steel truss beam at y = 8.4..9.4
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.0, 0.45, 0.55), steelMat);
  topBar.position.set(0, 9.6, 0);
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.0, 0.45, 0.55), steelMat);
  botBar.position.set(0, 7.6, 0);
  g.add(topBar, botBar);

  // Main illuminated HK sign board facing approaching driver (+Z & -Z)
  const signTex = makeHkHighwaySignTex(THREE, titleZh, titleEn, routeNum, isGreen, extraSub);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const board = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.9, 0.35), [
    darkMat, darkMat, darkMat, darkMat, signMat, signMat,
  ]);
  board.position.set(0, 9.4, 0.38);
  g.add(board);

  // Overhead sign floodlights
  const lampMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfff6dd }));
  for (const lx of [-5.2, 0, 5.2]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.35), lampMat);
    lamp.position.set(lx, 11.65, 0.85);
    g.add(lamp);
  }
  void textures;
  return g;
}

/**
 * 2. Mong Kok / Sai Yeung Choi St / Causeway Bay Photo-Faithful Multi-Tier Overhanging Neon Sign Canopy
 * Directly modeled on real Nathan Road & Sai Yeung Choi St South neon jungles (photos 2-6):
 * Dense staggered layers of protruding Cantonese neon signs, steel trusses, and iconic bat-coin pawn signs!
 */
export function createHkNeonStreetArch(THREE, textures, variant = 0) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const trussMat = markShared(new THREE.MeshStandardMaterial({ color: 0x222834, metalness: 0.65, roughness: 0.45 }));
  const sideMat = markShared(new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.7 }));

  // Vertical wall-edge steel support frames strictly off-road (|x| = 15.8)
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.65, 30.0, 0.65), trussMat);
    p.position.set(sx * 15.8, 3.0, 0);
    g.add(p);
  }
  // Overhead steel cross-trusses (two tiers for authentic layered Mong Kok sign density!)
  for (const ty of [12.4, 16.2]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.28, 0.28), trussMat);
    truss.position.set(0, ty, 0);
    g.add(truss);
  }

  const addSign = (tex, w, h, x, y, z = 0) => {
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.38), [
      sideMat, sideMat, sideMat, sideMat, mat, mat,
    ]);
    mesh.position.set(x, y, z);
    g.add(mesh);
    // Horizontal steel bracket to nearest side post if cantilevered
    if (Math.abs(x) > 4.5) {
      const postX = x < 0 ? -15.8 : 15.8;
      const len = Math.abs(postX - x);
      const br = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.16), trussMat);
      br.position.set((postX + x) * 0.5, y, z);
      g.add(br);
    }
  };

  let glowColor = 0xff4268;
  const v = ((variant % 5) + 5) % 5;

  if (v === 0) {
    // Variant 0: Classic Nathan Road Mega-Neon Jungle (Photo 6: 周生生珠寶金行, 北京酒樓, 艷桃花, 永亨銀行, 中信押)
    addSign(hkTex.mkSignChowSangSang, 9.6, 6.8, -3.2, 16.0, 0.2);
    addSign(hkTex.mkSignPeking, 10.6, 3.4, 5.2, 11.4, -1.6);
    const peachTex = makeHkNeonSignTex(THREE, ['艷桃花夜總會', 'NIGHT CLUB · 彌敦道'], '#2c0a24', '#ff5ad4', '#ffe678', '#52f2ff', 512, 144);
    addSign(peachTex, 9.4, 2.7, -5.8, 10.2, 2.2);
    addSign(hkTex.vertSignC, 2.3, 7.6, 12.6, 14.2, 2.8);
    addSign(hkTex.pawnSign, 3.2, 4.0, 9.2, 16.2, 3.6);
    glowColor = 0xff4828;
  } else if (v === 1) {
    // Variant 1: 西洋菜南街 Sai Yeung Choi Street South Dense Overlapping Sign Cluster (Photo 2!)
    const sycBanner = makeHkNeonSignTex(THREE, ['西洋菜南街 · 旺角', 'SAI YEUNG CHOI ST SOUTH'], '#12182c', '#3cf2ff', '#ffe97a', '#ffffff', 640, 176);
    addSign(sycBanner, 12.2, 3.0, 0, 16.4, -0.4);
    addSign(hkTex.mkSignMaxim, 8.6, 3.6, 7.6, 12.4, 1.8);
    addSign(hkTex.mkSignCafeCoral, 7.2, 3.6, 8.6, 8.6, 3.6);
    addSign(hkTex.mkSignFortress, 5.4, 4.4, -1.8, 11.8, 1.4);
    addSign(hkTex.mkSignCiticall, 6.6, 3.2, -8.8, 12.4, -1.6);
    const bookTex = makeHkNeonSignTex(THREE, ['學生書屋 · 買賣舊課本', 'LUSH · SALON GOGO'], '#0e482c', '#68ff9e', '#ffffff', '#ff90dc', 512, 160);
    addSign(bookTex, 7.2, 2.6, -9.2, 8.8, 2.8);
    glowColor = 0xffcf38;
  } else if (v === 2) {
    // Variant 2: 西洋菜南街 Midnight Dessert & Cha Chaan Teng Neon (Photo 3 & Photo 4!)
    addSign(hkTex.mkSignMingYuen, 10.2, 3.4, -2.6, 12.6, 0.8);
    addSign(hkTex.pawnSign, 3.6, 4.4, 5.6, 15.2, 2.0);
    addSign(hkTex.vertSignA, 2.8, 9.8, -11.4, 14.8, 2.6); // 發記甜品 tall glowing red neon!
    addSign(hkTex.mkSignTamJai, 7.8, 2.4, 9.4, 10.8, -1.8);
    addSign(hkTex.mkSignWangFat, 8.2, 2.7, -7.8, 8.8, -2.4);
    addSign(hkTex.vertSignB, 2.6, 8.8, 12.4, 15.0, 2.4); // 澤記茶餐廳 sky-blue neon!
    glowColor = 0x3ef2ff;
  } else if (v === 3) {
    // Variant 3: Mong Kok Hotel & Pharmacy Layered Neon Cluster (Photo 5!)
    addSign(hkTex.mkSignHoiLoon, 11.2, 3.8, -1.2, 15.2, 0.4);
    addSign(hkTex.mkSignRegent, 8.0, 3.2, 8.8, 13.4, -2.0);
    addSign(hkTex.mkSignLungShing, 8.6, 3.4, 7.2, 9.4, 2.2);
    const satayTex = makeHkNeonSignTex(THREE, ['沙嗲王 · 足滿堂', 'SATAY KING · FOOT PALACE'], '#1c1038', '#ff64d8', '#ffe45c', '#58f2ff', 512, 160);
    addSign(satayTex, 8.4, 2.8, -8.8, 10.4, 2.6);
    addSign(hkTex.vertSignD, 2.3, 7.4, -12.6, 15.8, -2.2);
    glowColor = 0xff3656;
  } else {
    // Variant 4: Causeway Bay Neon Archway
    const cwbTex = makeHkNeonSignTex(THREE, ['銅鑼灣 · 軒尼詩道', 'CAUSEWAY BAY'], '#180828', '#ff52d8', '#ffffff', null, 768, 224);
    const lTex = makeHkNeonSignTex(THREE, ['鐘錶名店', 'WATCHES'], '#082038', '#4cf4ff', '#ffffff');
    const rTex = makeHkNeonSignTex(THREE, ['翠華餐廳', 'TSUI WAH'], '#062c1c', '#44ff9c', '#fff8cc');
    addSign(cwbTex, 14.4, 3.5, 0, 12.6, 0);
    addSign(lTex, 7.4, 2.5, -11.2, 8.8, 2.2);
    addSign(rTex, 7.4, 2.5, 11.2, 9.2, -2.0);
    addSign(hkTex.pawnSign, 3.2, 4.0, -10.2, 12.8, 3.6);
    glowColor = 0xff52d8;
  }

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: glowColor, transparent: true, opacity: 0.42,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(0, 13.0, 0.8);
    glow.scale.set(28, 13, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 3. Langham Place (朗豪坊 — Mong Kok Iconic 59-Story Reflective Blue Tower, Glowing Dome Crown, Atrium & Skybridge).
 */
export function createLanghamPlace(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const blueGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x90ceff,
    map: sTex.glassTower,
    emissive: 0x5eb2ff,
    emissiveMap: sTex.glassTowerEmissive,
    emissiveIntensity: 1.05,
    roughness: 0.14,
    metalness: 0.80,
  }));
  const greyBandMat = markShared(new THREE.MeshStandardMaterial({ color: 0x647082, roughness: 0.34, metalness: 0.62 }));
  const domeMat = markShared(new THREE.MeshBasicMaterial({ color: 0x76ecff }));
  const podiumMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1d2638, roughness: 0.38, metalness: 0.52 }));
  const neonCyan = markShared(new THREE.MeshBasicMaterial({ color: 0x5cf2ff }));
  const neonPink = markShared(new THREE.MeshBasicMaterial({ color: 0xff66d4 }));

  // Vibrant glowing Langham Place 15-story Shopping Mall Atrium Podium (-14..+24)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(26.0, 38.0, 32.0), podiumMat);
  podium.position.set(0, 5.0, 0);
  g.add(podium);

  // Diagonal X-brace glowing cyan/magenta architectural LED ribs on the glass mall facade
  for (const ry of [12.0, 21.0]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.65, 32.6), ry > 16 ? neonCyan : neonPink);
    strip.position.set(0, ry, 0);
    g.add(strip);
  }

  // Bold "LANGHAM PLACE · 朗豪坊" LED signage facing BOTH roadside (-X) AND approaching driver (+Z)!
  const signTex = makeHkNeonSignTex(THREE, ['LANGHAM PLACE', '朗 豪 坊 · 旺 角'], '#0b1c40', '#5cf0ff', '#ffffff', '#ff70dc', 640, 256);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const facadeSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9.5, 24.0), [
    signMat, signMat, podiumMat, podiumMat, signMat, signMat,
  ]);
  facadeSide.position.set(-13.2, 15.5, 0);
  const facadeFront = new THREE.Mesh(new THREE.BoxGeometry(20.0, 8.8, 0.6), [
    podiumMat, podiumMat, podiumMat, podiumMat, signMat, signMat,
  ]);
  facadeFront.position.set(-2.0, 15.5, 16.2);
  g.add(facadeSide, facadeFront);

  // Warm golden 2-story atrium glass entrance glow
  const retailGlow = new THREE.Mesh(new THREE.BoxGeometry(26.5, 7.0, 30.5), markShared(new THREE.MeshBasicMaterial({ color: 0xffe8a6 })));
  retailGlow.position.set(0, 3.5, 0);
  g.add(retailGlow);

  // Soaring 59-story reflective light-blue office tower with 2 signature grey mechanical bands (+24..+94)
  const tower = new THREE.Mesh(new THREE.BoxGeometry(20.0, 76.0, 20.0), blueGlassMat);
  tower.position.set(2.0, 56.0, 0);
  g.add(tower);
  for (const by of [48.0, 72.0]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(20.5, 2.8, 20.5), greyBandMat);
    band.position.set(2.0, by, 0);
    g.add(band);
  }

  // Signature Illuminated Langham Place Geodesic Rooftop Dome + Pink Neon Crown Ring!
  const dome = new THREE.Mesh(new THREE.SphereGeometry(9.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
  dome.position.set(2.0, 94.0, 0);
  const domeRing = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 9.8, 1.5, 16), neonPink);
  domeRing.position.set(2.0, 94.2, 0);
  g.add(dome, domeRing);

  if (textures?.glow) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x62e8ff, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.set(2.0, 100.0, 0);
    halo.scale.set(38, 26, 1);
    g.add(halo);
  }
  return g;
}

/**
 * 3B. Wai Fung Plaza (惠豐中心 · 旺角彌敦道664號 — Iconic Mong Kok Corner Giant Wrap-Around LED Mega-Screen & Retail Arcade).
 */
export function createHkWaiFungPlaza(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const sTex = getShibuyaVisualTextures(THREE);
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x202634, roughness: 0.52, metalness: 0.44 }));
  const officeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xe6e0d6,
    map: sTex.glassTower,
    emissive: 0xffe4b4,
    emissiveMap: sTex.glassTowerEmissive,
    emissiveIntensity: 0.72,
    roughness: 0.36,
    metalness: 0.45,
  }));
  const ledMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hkTex.waiFungLedMap,
    emissive: 0xffffff,
    emissiveMap: hkTex.waiFungLedEmissive,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  }));

  // 18-story corner commercial tower (-14..+48)
  const tower = new THREE.Mesh(new THREE.BoxGeometry(22.0, 62.0, 24.0), officeMat);
  tower.position.set(1.0, 17.0, 0);
  g.add(tower);

  // Dark steel corner frame + Giant blazing L-shaped corner LED mega-screen facing BOTH approach (+Z) and road (-X)!
  const screenSide = new THREE.Mesh(new THREE.BoxGeometry(0.8, 17.5, 22.0), ledMat);
  screenSide.position.set(-10.3, 18.0, 0.5);
  const screenFront = new THREE.Mesh(new THREE.BoxGeometry(19.5, 17.5, 0.8), ledMat);
  screenFront.position.set(-0.2, 18.0, 12.3);
  const topCrown = new THREE.Mesh(new THREE.BoxGeometry(23.2, 2.2, 25.2), darkMat);
  topCrown.position.set(1.0, 48.5, 0);
  g.add(screenSide, screenFront, topCrown);

  // Blazing street-level Mong Kok retail fascia ("莎莎 Sasa · 周大福 · 惠豐商場") + golden glass ground arcade
  const retailTex = makeHkNeonSignTex(THREE, ['惠豐中心商場 · 彌敦道664號', '莎莎 Sasa · 周大福 · 豐澤'], '#b81028', '#ffe864', '#ffffff', '#ffdf64', 640, 176);
  const retailMat = new THREE.MeshBasicMaterial({ map: retailTex });
  const fasciaSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.6, 23.0), retailMat);
  fasciaSide.position.set(-10.4, 7.2, 0);
  const fasciaFront = new THREE.Mesh(new THREE.BoxGeometry(21.0, 3.6, 0.6), retailMat);
  fasciaFront.position.set(0.5, 7.2, 12.4);
  const shopBase = new THREE.Mesh(new THREE.BoxGeometry(22.6, 5.2, 24.6), markShared(new THREE.MeshBasicMaterial({ color: 0xffe49c })));
  shopBase.position.set(0.8, 2.6, 0);
  g.add(fasciaSide, fasciaFront, shopBase);

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff6e38, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(-8.0, 18.0, 10.0);
    glow.scale.set(34, 24, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 3C. HSBC Mong Kok Building (滙豐銀行旺角總行 · 673 Nathan Rd — Crisp White-and-Glass Tower + Iconic Red Hexagon Crown).
 */
export function createHkHsbcMongKok(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const whiteCladMat = markShared(new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.40, metalness: 0.25 }));
  const towerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xeef4fc,
    map: hkTex.hkHighRiseMap,
    emissive: 0xd8ecff,
    emissiveMap: hkTex.hkHighRiseEmissive,
    emissiveIntensity: 0.72,
    roughness: 0.34,
    metalness: 0.42,
  }));
  const redBandMat = markShared(new THREE.MeshBasicMaterial({ color: 0xdb0011 }));
  const glassHallMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfff6dc }));

  // Grand double-height HSBC Banking Hall Podium (-14..+12)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(24.0, 26.0, 32.0), whiteCladMat);
  podium.position.set(0, -1.0, 0);
  const hallGlow = new THREE.Mesh(new THREE.BoxGeometry(24.5, 6.8, 32.5), glassHallMat);
  hallGlow.position.set(0, 3.4, 0);
  const redTrim = new THREE.Mesh(new THREE.BoxGeometry(24.8, 1.1, 32.6), redBandMat);
  redTrim.position.set(0, 12.2, 0);
  g.add(podium, hallGlow, redTrim);

  // Crisp modern HSBC Mong Kok white-ribbed tower rising above (+12..+62)
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(19.0, 52.0, 24.0), towerMat);
  shaft.position.set(-1.5, 37.0, 0);
  const roofBox = new THREE.Mesh(new THREE.BoxGeometry(20.0, 4.5, 25.0), whiteCladMat);
  roofBox.position.set(-1.5, 64.5, 0);
  g.add(shaft, roofBox);

  // Iconic Illuminated Red-and-White Hexagonal HSBC 滙豐銀行 Signs (podium + rooftop crown, BOTH +X roadside & +Z approach!)
  const hsbcMat = new THREE.MeshBasicMaterial({ map: hkTex.hsbcSignTex });
  const podSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.2, 18.0), hsbcMat);
  podSide.position.set(12.3, 10.0, 0);
  const podFront = new THREE.Mesh(new THREE.BoxGeometry(17.0, 4.2, 0.6), hsbcMat);
  podFront.position.set(1.0, 10.0, 16.3);
  const crownSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.4, 21.0), hsbcMat);
  crownSide.position.set(8.6, 61.0, 0);
  const crownFront = new THREE.Mesh(new THREE.BoxGeometry(18.5, 5.4, 0.6), hsbcMat);
  crownFront.position.set(-1.5, 61.0, 12.6);
  g.add(podSide, podFront, crownSide, crownFront);

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xff2838, transparent: true, opacity: 0.44,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(6.0, 61.0, 10.0);
    glow.scale.set(34, 18, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 3D. Sino Centre (信和中心 · 旺角彌敦道582號 — Iconic Hong Kong Anime/Manga/Retro-Gaming Pop-Culture Arcade Tower).
 */
export function createHkSinoCentre(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const sTex = getShibuyaVisualTextures(THREE);
  const bronzeMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4c4036, roughness: 0.44, metalness: 0.56 }));
  const darkGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x2a364c,
    map: sTex.glassTower,
    emissive: 0xffcf78,
    emissiveMap: sTex.glassTowerEmissive,
    emissiveIntensity: 0.85,
    roughness: 0.24,
    metalness: 0.68,
  }));
  const goldLedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe44a }));
  const redLedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xe61c28 }));

  // Busy 4-story Sino Centre retail arcade podium (-14..+14)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(22.0, 28.0, 28.0), bronzeMat);
  podium.position.set(0, 0, 0);
  const arcadeGlow = new THREE.Mesh(new THREE.BoxGeometry(22.6, 6.2, 28.5), markShared(new THREE.MeshBasicMaterial({ color: 0xffebb0 })));
  arcadeGlow.position.set(0, 3.1, 0);
  g.add(podium, arcadeGlow);

  // Iconic protruding red-and-gold entrance canopy + blazing "信和中心 SINO CENTRE" marquee facing +X (road) & +Z (approach)!
  const sinoMat = new THREE.MeshBasicMaterial({ map: hkTex.sinoSignTex });
  const canopySide = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 22.0), [
    sinoMat, sinoMat, redLedMat, redLedMat, sinoMat, sinoMat,
  ]);
  canopySide.position.set(12.2, 8.6, 0);
  const canopyFront = new THREE.Mesh(new THREE.BoxGeometry(19.0, 4.4, 0.7), sinoMat);
  canopyFront.position.set(1.5, 11.2, 14.3);
  g.add(canopySide, canopyFront);

  // Pop-culture / anime / gaming neon upper fascia banner
  const popTex = makeHkNeonSignTex(THREE, ['動漫精品 · 電玩遊戲 · 黑膠唱片', 'ANIME · GAMES · VINYL · MANGA'], '#12183a', '#48f2ff', '#ffe95c', '#ff64d8', 640, 160);
  const popMat = new THREE.MeshBasicMaterial({ map: popTex });
  const popSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 22.0), popMat);
  popSide.position.set(11.3, 13.4, 0);
  g.add(popSide);

  // Chamfered bronze-and-dark-glass Sino Centre commercial tower (+14..+54) with glowing gold/red trim
  const tower = new THREE.Mesh(new THREE.BoxGeometry(18.0, 44.0, 22.0), darkGlassMat);
  tower.position.set(-1.0, 34.0, 0);
  const crownGold = new THREE.Mesh(new THREE.BoxGeometry(18.8, 1.4, 22.8), goldLedMat);
  crownGold.position.set(-1.0, 56.2, 0);
  const crownSign = new THREE.Mesh(new THREE.BoxGeometry(17.0, 4.6, 0.7), sinoMat);
  crownSign.position.set(-1.0, 50.0, 11.4);
  g.add(tower, crownGold, crownSign);

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffc838, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(10.0, 10.0, 8.0);
    glow.scale.set(32, 18, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 4. Tsim Sha Tsui Clock Tower (尖沙咀鐘樓 — Iconic 44m Red-Brick & White Granite Edwardian Landmark).
 */
export function createTstClockTower(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const redBrickMat = markShared(new THREE.MeshStandardMaterial({ color: 0xa83b2c, roughness: 0.78 }));
  const graniteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xeae2d2, roughness: 0.56 }));
  const domeCopperMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c7c72, metalness: 0.45, roughness: 0.42 }));
  const warmGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfff0c4 }));

  // Granite waterfront pedestal (-14..+6)
  const base = new THREE.Mesh(new THREE.BoxGeometry(10.8, 20.0, 10.8), graniteMat);
  base.position.set(0, -4.0, 0);
  g.add(base);

  // Iconic red-brick square shaft (+6..+32) with crisp white granite corner pilasters & cornices
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(8.2, 26.0, 8.2), redBrickMat);
  shaft.position.set(0, 19.0, 0);
  g.add(shaft);
  for (const cx of [-4.05, 4.05]) {
    for (const cz of [-4.05, 4.05]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.85, 26.4, 0.85), graniteMat);
      pil.position.set(cx, 19.0, cz);
      g.add(pil);
    }
  }
  for (const cy of [6.4, 21.5, 32.0]) {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.1, 9.6), graniteMat);
    cornice.position.set(0, cy, 0);
    g.add(cornice);
  }

  // 4 Illuminated Round White Clock Faces (north, south, east, west at y = 27.2!)
  const faceMat = new THREE.MeshBasicMaterial({ map: hkTex.clockFace });
  const faceGeo = new THREE.CircleGeometry(2.35, 20);
  const dirs = [
    [0, 27.2, 4.18, 0],
    [0, 27.2, -4.18, Math.PI],
    [4.18, 27.2, 0, Math.PI / 2],
    [-4.18, 27.2, 0, -Math.PI / 2],
  ];
  for (const [fx, fy, fz, ry] of dirs) {
    const cf = new THREE.Mesh(faceGeo, faceMat);
    cf.position.set(fx, fy, fz);
    cf.rotation.y = ry;
    g.add(cf);
  }

  // Upper white-columned octagonal belfry + red-brick cupola + 7m lightning spire (+32..+49)
  const belfry = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 6.4, 8), graniteMat);
  belfry.position.set(0, 35.4, 0);
  const belfryCore = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5.2, 8), warmGlowMat);
  belfryCore.position.set(0, 35.4, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.5, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), domeCopperMat);
  dome.position.set(0, 38.6, 0);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 7.5, 6), graniteMat);
  spire.position.set(0, 45.2, 0);
  g.add(belfry, belfryCore, dome, spire);

  if (textures?.glow) {
    const spot = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffd282, transparent: true, opacity: 0.52,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    spot.position.set(0, 28.0, 0);
    spot.scale.set(22, 22, 1);
    g.add(spot);
  }
  return g;
}

/**
 * 5. The Peninsula Hong Kong (半島酒店 — Grand Edwardian Cream-Stone Neoclassical Facade & Hotel Tower).
 */
export function createHkPeninsulaHotel(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.58 }));
  const penFacadeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hkTex.peninsulaMap,
    emissive: 0xffe4b2,
    emissiveMap: hkTex.peninsulaEmissive,
    emissiveIntensity: 0.85,
    roughness: 0.50,
    metalness: 0.08,
  }));
  const penTowerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xf4eee2,
    map: hkTex.hkHighRiseMap,
    emissive: 0xffe2a8,
    emissiveMap: hkTex.hkHighRiseEmissive,
    emissiveIntensity: 0.62,
    roughness: 0.42,
    metalness: 0.25,
  }));
  const greenAwningMat = markShared(new THREE.MeshStandardMaterial({ color: 0x13422d, roughness: 0.46, metalness: 0.15 }));
  const goldTrimMat = markShared(new THREE.MeshBasicMaterial({ color: 0xf5d47a }));

  // Classic U-shaped 7-story neoclassical heritage wing (-14..+24) with Edwardian arched stone facade
  const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(20.0, 38.0, 44.0), penFacadeMat);
  mainBlock.position.set(0, 5.0, 0);
  g.add(mainBlock);

  // Protruding classical wings + sculpted stone cornices + signature Peninsula green porte-cochère facing road (+X)
  for (const wz of [-16.5, 16.5]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.5, 36.0, 11.5), penFacadeMat);
    wing.position.set(11.6, 4.0, wz);
    const wingCap = new THREE.Mesh(new THREE.BoxGeometry(10.4, 1.4, 12.4), stoneMat);
    wingCap.position.set(11.6, 22.6, wz);
    g.add(wing, wingCap);
  }
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(22.2, 2.0, 46.2), stoneMat);
  cornice.position.set(0, 24.6, 0);
  const goldRoofLine = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.45, 46.4), goldTrimMat);
  goldRoofLine.position.set(0, 25.8, 0);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.4, 17.5), greenAwningMat);
  awning.position.set(12.6, 4.8, 0);
  const fountain = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.9, 16), stoneMat);
  fountain.position.set(14.5, 0.45, 0);
  g.add(cornice, goldRoofLine, awning, fountain);

  // Modern 30-story Peninsula Extension Tower rising majestically behind the heritage wing
  const extTower = new THREE.Mesh(new THREE.BoxGeometry(17.0, 78.0, 24.0), penTowerMat);
  extTower.position.set(-12.5, 25.0, 0);
  const towerCrown = new THREE.Mesh(new THREE.BoxGeometry(18.0, 2.0, 25.0), stoneMat);
  towerCrown.position.set(-12.5, 64.5, 0);
  g.add(extTower, towerCrown);

  // Signature Peninsula emerald-and-gold signage visible BOTH roadside (+X) and head-on (+Z approach)
  const signTex = makeHkNeonSignTex(THREE, ['THE PENINSULA', '香港半島酒店'], '#123826', '#f5d27a', '#fff8e2', null, 512, 144);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signSide = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 15.0), signMat);
  signSide.position.set(16.0, 8.0, 0);
  const signFront = new THREE.Mesh(new THREE.BoxGeometry(11.4, 3.0, 0.5), signMat);
  signFront.position.set(11.6, 12.0, 22.5);
  g.add(signSide, signFront);

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffd27e, transparent: true, opacity: 0.48,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(12.0, 14.0, 6.0);
    glow.scale.set(34, 20, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 6. Hong Kong Cultural Centre & Space Museum Geodesic Dome (香港文化中心 + 太空館蛋形穹頂).
 */
export function createHkCulturalCentreAndSpaceMuseum(THREE, textures) {
  const g = new THREE.Group();
  const pinkTileMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd8b2a2, roughness: 0.64 }));
  const creamDomeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xf4f0e8, emissive: 0xffe4b8, emissiveIntensity: 0.24, roughness: 0.44, flatShading: true,
  }));
  const plinthMat = markShared(new THREE.MeshStandardMaterial({ color: 0x626a78, roughness: 0.8 }));

  // Harbourfront granite podium (-14..+1)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(28.0, 15.0, 62.0), plinthMat);
  podium.position.set(0, -6.5, 0);
  g.add(podium);

  // Iconic Hong Kong Cultural Centre sweeping concave-sloped triangular roof prism!
  const ccShape = new THREE.Shape();
  ccShape.moveTo(-12.0, 0);
  ccShape.lineTo(12.0, 0);
  ccShape.lineTo(12.0, 6.5);
  ccShape.quadraticCurveTo(2.0, 9.5, -10.0, 22.0);
  ccShape.lineTo(-12.0, 22.0);
  ccShape.closePath();
  const ccGeo = new THREE.ExtrudeGeometry(ccShape, { depth: 34.0, bevelEnabled: false });
  ccGeo.translate(0, 0, -17.0);
  const ccMesh = new THREE.Mesh(ccGeo, pinkTileMat);
  ccMesh.position.set(0, 1.0, -10.0);
  g.add(ccMesh);

  // Iconic Hong Kong Space Museum White Geodesic Egg/Half-Sphere Dome!
  const spaceBase = new THREE.Mesh(new THREE.BoxGeometry(20.0, 6.0, 20.0), pinkTileMat);
  spaceBase.position.set(0, 4.0, 19.0);
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(10.4, 2), creamDomeMat);
  dome.scale.set(1.0, 0.78, 1.05);
  dome.position.set(0, 8.2, 19.0);
  g.add(spaceBase, dome);

  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xffe2b2, transparent: true, opacity: 0.40,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(0, 12.0, 19.0);
    glow.scale.set(30, 20, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 7. Panoramic Victoria Harbour Hong Kong Island Skyline (Bank of China X-Truss, Two IFC, Central Plaza, HKCEC).
 * High-resolution procedural glazed curtain-wall towers placed cleanly across Victoria Harbour water.
 */
let _vicHarbourTexCache = null;
function getVictoriaHarbourTextures(THREE) {
  if (_vicHarbourTexCache) return _vicHarbourTexCache;
  const makeCurtainTex = (baseHex, mullionHex, paneDark, paneLitA, paneLitB, cols, rows, refugeEvery = 10) => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);
    const cw = 256 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const isRefuge = refugeEvery > 0 && (r % refugeEvery === refugeEvery - 1);
      if (isRefuge) {
        ctx.fillStyle = 'rgba(12, 20, 32, 0.72)';
        ctx.fillRect(0, y, 256, rh);
        ctx.fillStyle = mullionHex;
        ctx.fillRect(0, y, 256, 2);
        continue;
      }
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const hash = ((c * 37 + r * 73 + cols * 19) % 23);
        ctx.fillStyle = hash < 5 ? paneLitA : (hash < 8 ? paneLitB : paneDark);
        ctx.fillRect(x + 2, y + 2, Math.max(2, cw - 4), Math.max(2, rh - 5));
      }
      // Floor slab spandrel band
      ctx.fillStyle = mullionHex;
      ctx.fillRect(0, y + rh - 3, 256, 3);
    }
    // Vertical aluminum mullions
    ctx.fillStyle = mullionHex;
    for (let c = 0; c <= cols; c++) {
      ctx.fillRect(c * cw - 1, 0, 2, 512);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };

  _vicHarbourTexCache = {
    ifcSilver: makeCurtainTex('#63819e', '#b9cce0', '#405f7d', '#dcecff', '#fff1cf', 8, 28, 9),
    bocGlass: makeCurtainTex('#223850', '#7e9cb8', '#1a2d44', '#b4d8f2', '#ffecc4', 8, 28, 12),
    champagne: makeCurtainTex('#8a8272', '#c8beaa', '#5c5850', '#fff0ce', '#dce8f2', 8, 26, 10),
    navyOffice: makeCurtainTex('#2a3b52', '#6f859e', '#202e42', '#ffdca0', '#bcdbf5', 8, 24, 11),
  };
  return _vicHarbourTexCache;
}

export function createVictoriaHarbourSkyline(THREE, textures) {
  const g = new THREE.Group();
  const vt = getVictoriaHarbourTextures(THREE);

  const ifcGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: vt.ifcSilver, emissive: 0x263c54, emissiveIntensity: 0.28, metalness: 0.42, roughness: 0.26,
  }));
  const bocGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: vt.bocGlass, emissive: 0x1b2f46, emissiveIntensity: 0.34, metalness: 0.52, roughness: 0.22,
  }));
  const champGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: vt.champagne, emissive: 0x3b3528, emissiveIntensity: 0.26, metalness: 0.36, roughness: 0.30,
  }));
  const officeGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: vt.navyOffice, emissive: 0x243448, emissiveIntensity: 0.30, metalness: 0.44, roughness: 0.28,
  }));
  const silverFrameMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd6e2ee, metalness: 0.55, roughness: 0.32 }));
  const warmCrownMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xe6d6ad, emissive: 0xc8aa68, emissiveIntensity: 0.45, metalness: 0.38, roughness: 0.34,
  }));
  const cecRoofMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.32, roughness: 0.38 }));
  const cecRibMat = markShared(new THREE.MeshStandardMaterial({ color: 0x7c8fa6, metalness: 0.45, roughness: 0.42 }));
  const beaconMat = markShared(new THREE.MeshBasicMaterial({ color: 0xeef8ff }));

  // A. Bank of China Tower (中銀大廈 — stepped glass prisms + refined silver steel diagonal cross-bracing + twin spires)
  const boc = new THREE.Group();
  boc.position.set(0, 0, -55);
  const bocSpecs = [
    [-7.2, -7.2, 134],
    [7.2, -7.2, 106],
    [-7.2, 7.2, 82],
    [7.2, 7.2, 56],
  ];
  for (const [bx, bz, bh] of bocSpecs) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(14.2, bh, 14.2), bocGlassMat);
    shaft.position.set(bx, bh * 0.5 - 6, bz);
    boc.add(shaft);
    // Crisp architectural sloped prism roof cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(14.5, 1.4, 14.5), silverFrameMat);
    cap.position.set(bx, bh - 5.5, bz);
    boc.add(cap);
  }
  // Refined metallic diagonal steel X-bracing framing the glass facade (slim structural lines, not chunky blocks)
  for (let lv = 0; lv < 4; lv++) {
    const y = 16 + lv * 24;
    const hBand = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 28.8), silverFrameMat);
    hBand.position.set(-14.45, y - 12, 0);
    boc.add(hBand);
    for (const ang of [0.76, -0.76]) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.55, 27.5, 0.72), silverFrameMat);
      diag.position.set(-14.45, y, 0);
      diag.rotation.x = ang;
      boc.add(diag);
    }
  }
  // Slender twin rooftop antennae
  for (const sz of [-5.2, 5.2]) {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 30.0, 6), silverFrameMat);
    spire.position.set(-7.2, 143, sz);
    boc.add(spire);
  }
  g.add(boc);

  // B. Two IFC (國際金融中心二期 — tapered silver-blue curtain-wall tower with vertical fins & sculpted open crown)
  const ifc = new THREE.Group();
  ifc.position.set(8, 0, 55);
  const ifcBase = new THREE.Mesh(new THREE.BoxGeometry(25.0, 124.0, 25.0), ifcGlassMat);
  ifcBase.position.set(0, 56.0, 0);
  const ifcMid = new THREE.Mesh(new THREE.BoxGeometry(22.2, 28.0, 22.2), ifcGlassMat);
  ifcMid.position.set(0, 132.0, 0);
  const ifcUpper = new THREE.Mesh(new THREE.BoxGeometry(19.2, 14.0, 19.2), ifcGlassMat);
  ifcUpper.position.set(0, 153.0, 0);
  ifc.add(ifcBase, ifcMid, ifcUpper);
  for (const rz of [-9.5, -3.5, 3.5, 9.5]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, 152.0, 0.75), silverFrameMat);
    rib.position.set(-12.6, 70.0, rz);
    ifc.add(rib);
  }
  // Signature scalloped open crown fins around Two IFC summit
  for (const [cx, cz] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5], [0, -8.5], [0, 8.5], [-8.5, 0], [8.5, 0]]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 11.5, 1.3), silverFrameMat);
    fin.position.set(cx, 165.0, cz);
    ifc.add(fin);
  }
  g.add(ifc);

  // C. Central Plaza (中環廣場 — champagne-gold chamfered hexagonal/triangular curtain-wall tower + tiered lantern crown)
  const cp = new THREE.Group();
  cp.position.set(16, 0, -135);
  const cpLower = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 14.4, 114.0, 6), champGlassMat);
  cpLower.position.set(0, 51.0, 0);
  const cpSetback = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 12.6, 22.0, 6), champGlassMat);
  cpSetback.position.set(0, 119.0, 0);
  // Tiered architectural illuminated crown (champagne metallic + subtle glass, replacing cartoon yellow cone)
  const cpLantern1 = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 10.8, 10.0, 6), warmCrownMat);
  cpLantern1.position.set(0, 135.0, 0);
  const cpLantern2 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 8.2, 11.0, 6), warmCrownMat);
  cpLantern2.position.set(0, 145.5, 0);
  const cpCap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 9.0, 6), silverFrameMat);
  cpCap.position.set(0, 155.5, 0);
  const cpSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 24.0, 6), beaconMat);
  cpSpire.position.set(0, 171.0, 0);
  cp.add(cpLower, cpSetback, cpLantern1, cpLantern2, cpCap, cpSpire);
  g.add(cp);

  // D. HKCEC (香港會議展覽中心 — glazed waterfront atrium + sculpted gull-wing roof shells)
  const hkcec = new THREE.Group();
  hkcec.position.set(-22, 0, -120);
  const cecBase = new THREE.Mesh(new THREE.BoxGeometry(28.0, 18.0, 58.0), ifcGlassMat);
  cecBase.position.set(0, 5.0, 0);
  const cecPodium = new THREE.Mesh(new THREE.BoxGeometry(31.0, 3.2, 62.0), cecRibMat);
  cecPodium.position.set(0, -3.5, 0);
  hkcec.add(cecBase, cecPodium);
  for (let w = 0; w < 3; w++) {
    const wing = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 15.5, 16.5, 14, 1, false, 0, Math.PI), cecRoofMat);
    wing.rotation.z = Math.PI / 2;
    wing.scale.set(1.0, 1.0, 0.52);
    wing.position.set(0, 14.5 + w * 2.0, -17 + w * 17);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(31.2, 1.0, 1.2), cecRibMat);
    rib.position.set(0, 14.5 + w * 2.0, -17 + w * 17);
    hkcec.add(wing, rib);
  }
  g.add(hkcec);

  // E. West Kowloon M+ Museum Giant LED Monolith (photo-1! Glowing crisp "M+" skyline display across Victoria Harbour)
  const mPlusTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 192;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#0c1424';
    cx.fillRect(0, 0, 256, 192);
    // Subtle dark horizontal LED louver grid lines
    cx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < 192; y += 8) cx.fillRect(0, y, 256, 2);
    cx.fillStyle = '#eef8ff';
    cx.font = '900 108px "Barlow Semi Condensed", "Arial Black", sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('M+', 128, 102);
    const t = markShared(new THREE.CanvasTexture(cv));
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mPlusMat = markShared(new THREE.MeshStandardMaterial({
    map: mPlusTex, color: 0xffffff, emissive: 0xdcf4ff, emissiveMap: mPlusTex, emissiveIntensity: 1.65, roughness: 0.25, metalness: 0.4,
  }));
  const mPlusDark = markShared(new THREE.MeshStandardMaterial({ color: 0x101828, roughness: 0.42, metalness: 0.45 }));
  const mPlusGrp = new THREE.Group();
  mPlusGrp.position.set(-14, 0, 18);
  const mPlusPodium = new THREE.Mesh(new THREE.BoxGeometry(20.0, 18.0, 62.0), mPlusDark);
  mPlusPodium.position.set(0, 3.0, 0);
  const mPlusTower = new THREE.Mesh(new THREE.BoxGeometry(11.0, 56.0, 44.0), mPlusDark);
  mPlusTower.position.set(2.0, 36.0, 0);
  const mPlusFaceL = new THREE.Mesh(new THREE.PlaneGeometry(42.0, 46.0), mPlusMat);
  mPlusFaceL.rotation.y = -Math.PI / 2;
  mPlusFaceL.position.set(-3.65, 38.0, 0);
  const mPlusFaceR = new THREE.Mesh(new THREE.PlaneGeometry(42.0, 46.0), mPlusMat);
  mPlusFaceR.rotation.y = Math.PI / 2;
  mPlusFaceR.position.set(7.65, 38.0, 0);
  mPlusGrp.add(mPlusPodium, mPlusTower, mPlusFaceL, mPlusFaceR);
  g.add(mPlusGrp);

  // F. Flanking textured Victoria Harbour skyscrapers with stepped setbacks & rooftop mechanical crowns
  const fillerSpecs = [
    [18, 86, -182, officeGlassMat, 16, 16],
    [22, 98, -94, ifcGlassMat, 18, 16],
    [14, 108, -10, champGlassMat, 17, 17],
    [18, 92, 18, officeGlassMat, 16, 18],
    [20, 104, 108, ifcGlassMat, 18, 16],
    [24, 82, 152, officeGlassMat, 16, 16],
  ];
  for (const [fx, fh, fz, mat, fw, fd] of fillerSpecs) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), mat);
    b.position.set(fx, fh * 0.5 - 6, fz);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.72, 6.5, fd * 0.72), silverFrameMat);
    crown.position.set(fx, fh - 2.8, fz);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.5, 1.3, fd + 0.5), silverFrameMat);
    roofTrim.position.set(fx, fh - 6.0, fz);
    g.add(b, crown, roofTrim);
  }

  void textures;
  return g;
}

/**
 * 8. Hong Kong Coliseum (紅磡體育館 — Iconic Giant Inverted Pyramid Indoor Arena at Hung Hom!).
 */
export function createHkColiseum(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xbeb5aa, roughness: 0.68 }));
  const arenaMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hkTex.coliseumMap,
    emissive: 0xffffff,
    emissiveMap: hkTex.coliseumEmissive,
    emissiveIntensity: 0.78,
    roughness: 0.52,
    metalness: 0.14,
  }));
  const glassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x1e3454, emissive: 0x2a6a9c, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.72,
  }));
  const accentLed = markShared(new THREE.MeshBasicMaterial({ color: 0x4ef0ff }));
  const roofLed = markShared(new THREE.MeshBasicMaterial({ color: 0xff6ad8 }));

  // Elevated concourse plinth (-14..+4)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(44.0, 18.0, 44.0), concMat);
  plinth.position.set(0, -5.0, 0);
  g.add(plinth);

  // Iconic Inverted Pyramid Arena Shell (ribbed concrete cladding flaring wide to massive flat square roof!)
  const invPyr = new THREE.Mesh(new THREE.CylinderGeometry(28.0, 14.5, 22.0, 4), arenaMat);
  invPyr.rotation.y = Math.PI / 4;
  invPyr.position.set(0, 15.0, 0);
  g.add(invPyr);

  // Recessed glass arena concourse band & glowing Symphony-of-Lights perimeter strips
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(22.5, 4.8, 22.5), glassMat);
  glassBand.position.set(0, 6.2, 0);
  const roofRim = new THREE.Mesh(new THREE.BoxGeometry(40.2, 1.4, 40.2), accentLed);
  roofRim.position.set(0, 26.2, 0);
  const midRim = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.9, 31.2), roofLed);
  midRim.position.set(0, 16.5, 0);
  g.add(glassBand, roofRim, midRim);

  // Bold illuminated Coliseum signage facing BOTH the road (+X) and approaching traffic (+Z)!
  const signTex = makeHkNeonSignTex(THREE, ['HONG KONG COLISEUM', '紅磡香港體育館'], '#181028', '#ff6ad8', '#ffffff', '#4ef0ff', 512, 160);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.4, 18.0), signMat);
  signSide.position.set(17.8, 19.6, 0);
  const signFront = new THREE.Mesh(new THREE.BoxGeometry(19.0, 4.6, 0.6), signMat);
  signFront.position.set(0, 21.0, 18.6);
  g.add(signSide, signFront);

  if (textures?.glow) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0x58e2ff, transparent: true, opacity: 0.48,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.position.set(0, 26.0, 4.0);
    halo.scale.set(48, 24, 1);
    g.add(halo);
  }
  return g;
}

/**
 * 9. Hung Hom Cross-Harbour Tunnel Toll Plaza, Footbridge, Bus Interchange & Admin Building (photo-4).
 */
export function createChtTollPlaza(THREE, textures, spanWidth = 30) {
  const g = new THREE.Group();
  const halfW = spanWidth * 0.5;
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xcfd4dc, roughness: 0.62 }));
  const tealBridgeMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b8698, roughness: 0.48, metalness: 0.16 }));
  const canopyMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe2e7ee, roughness: 0.42, metalness: 0.24 }));
  const yellowBoothMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6b41e, roughness: 0.44, metalness: 0.18 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x525d6c, metalness: 0.62, roughness: 0.38 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.72 }));
  const glassMat = markShared(new THREE.MeshStandardMaterial({ color: 0x26384c, emissive: 0x1c2c3c, roughness: 0.22, metalness: 0.55 }));

  // 1. Wide Hung Hom Pedestrian Footbridge / Overpass spanning the entire toll plaza (photo-4!)
  const bridgeW = spanWidth + 34.0;
  for (const sx of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.0, 22.0, 4.4), concMat);
    pier.position.set(sx * (halfW + 1.2), -1.0, 0);
    g.add(pier);
    const outerPier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 22.0, 3.8), concMat);
    outerPier.position.set(sx * (halfW + 15.5), -1.0, 0);
    g.add(outerPier);
  }
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 1.35, 6.4), concMat);
  bridgeDeck.position.set(0, 8.2, 0);
  const tealFascia = new THREE.Mesh(new THREE.BoxGeometry(bridgeW + 0.4, 1.25, 6.7), tealBridgeMat);
  tealFascia.position.set(0, 9.45, 0);
  const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(bridgeW + 0.8, 0.42, 7.2), canopyMat);
  bridgeRoof.position.set(0, 11.4, 0);
  g.add(bridgeDeck, tealFascia, bridgeRoof);

  // Lower toll canopy tucked directly under the footbridge (photo-4!)
  const tollCanopy = new THREE.Mesh(new THREE.BoxGeometry(bridgeW - 4.0, 0.75, 4.8), canopyMat);
  tollCanopy.position.set(0, 5.9, 1.4);
  g.add(tollCanopy);

  // Iconic Yellow AUTOTOL / HKeToll & Green HK Island Overhead Signs mounted along the footbridge
  const signTex = makeHkHighwaySignTex(THREE, '紅磡海底隧道 (C)', 'CROSS-HARBOUR TUNNEL · HONG KONG ISLAND', '1', true, 'AUTOTOL / HKeToll 易通行');
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(18.0, 4.0, 0.36), [
    darkMat, darkMat, darkMat, darkMat, signMat, signMat,
  ]);
  signBoard.position.set(0, 13.6, 3.4);
  g.add(signBoard);

  const autoTex = makeHkNeonSignTex(THREE, ['AUTOTOL', '易通行'], '#f5c418', '#141820', '#141820', null, 256, 112);
  const autoMat = new THREE.MeshBasicMaterial({ map: autoTex });
  for (const ax of [-10.5, 10.5]) {
    const ab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.45, 0.32), [
      darkMat, darkMat, darkMat, darkMat, autoMat, autoMat,
    ]);
    ab.position.set(ax, 7.2, 3.85);
    g.add(ab);
  }

  // Glowing green lane arrows (↓) above all 4 drivable lanes
  const arrowTex = makeHkNeonSignTex(THREE, ['↓'], '#081a10', '#26ff82', '#26ff82', null, 128, 128);
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex });
  for (const lx of [-6.4, -2.15, 2.15, 6.4]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 0.32), [
      darkMat, darkMat, darkMat, darkMat, arrowMat, arrowMat,
    ]);
    box.position.set(lx, 6.2, 3.9);
    g.add(box);
  }

  // 2. Iconic Yellow-and-Grey Hung Hom Toll Booth Kiosks flanking the outer plaza shoulders (strictly clear of drivable road!)
  for (const bx of [-16.6, -21.2, -25.8, 16.6, 21.2, 25.8]) {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 8.8), concMat);
    island.position.set(bx, 0.28, 1.4);
    const booth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.1, 3.4), yellowBoothMat);
    booth.position.set(bx, 2.05, 1.4);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.15, 2.4), glassMat);
    win.position.set(bx, 2.55, 1.4);
    g.add(island, booth, win);
  }

  // 3. Hung Hom Cross-Harbour Tunnel Bus Interchange (紅隧轉車站) White Curved Canopy + Red KMB Bus on left (photo-4!)
  const busShelterRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 36.0), canopyMat);
  busShelterRoof.position.set(-22.5, 4.4, 24.0);
  g.add(busShelterRoof);
  for (const bz of [10, 20, 30, 38]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.4, 0.32), steelMat);
    post.position.set(-24.8, 2.2, bz);
    g.add(post);
  }
  // Parked Red KMB Double-Decker Bus at the Hung Hom Bus Interchange (photo-4!)
  const kmbRedMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc81d25, roughness: 0.36, metalness: 0.22 }));
  const busBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.1, 11.4), kmbRedMat);
  busBody.position.set(-18.2, 2.25, 22.0);
  const busWin1 = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.95, 10.6), glassMat);
  busWin1.position.set(-18.2, 3.35, 22.0);
  const busWin2 = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.85, 10.2), glassMat);
  busWin2.position.set(-18.2, 1.85, 22.0);
  g.add(busBody, busWin1, busWin2);

  // 4. CHT Administration Building (white horizontal-striped block + giant blue billboard on left behind footbridge, photo-4!)
  const adminBody = new THREE.Mesh(new THREE.BoxGeometry(16.0, 22.0, 28.0), canopyMat);
  adminBody.position.set(-34.0, 10.0, -18.0);
  g.add(adminBody);
  for (let fy = 4.5; fy <= 17.5; fy += 3.2) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(16.3, 1.25, 28.3), glassMat);
    band.position.set(-34.0, fy, -18.0);
    g.add(band);
  }
  const blueAdTex = makeHkNeonSignTex(THREE, ['HONG KONG', 'CROSS-HARBOUR', 'TUNNEL PLAZA'], '#1452b8', '#78c8ff', '#ffffff', null, 384, 512);
  const blueAdMat = new THREE.MeshBasicMaterial({ map: blueAdTex });
  const adminAd = new THREE.Mesh(new THREE.BoxGeometry(10.5, 13.5, 0.45), [
    darkMat, darkMat, darkMat, darkMat, blueAdMat, blueAdMat,
  ]);
  adminAd.position.set(-31.0, 14.5, -3.7);
  g.add(adminAd);

  void textures;
  return g;
}

/**
 * 9B. Iconic Hung Hom Cross-Harbour Tunnel Portal (HK_Cross_Harbour_Tunnel.jpg):
 * Cream concrete "CROSS-HARBOUR TUNNEL" lintel beam, POAD pier badges, sloped sun-louvre canopy
 * with twin diagonal white LED strips, hanging green/red lane signals, giant flanking billboards,
 * sloped concrete retaining walls, left elevated flyover, and right Hung Hom office tower!
 */
export function createHkChtPortal(THREE, textures, type = 'entrance', spanWidth = 30) {
  const g = new THREE.Group();
  const halfW = spanWidth * 0.5;
  const creamConcMat = markShared(new THREE.MeshStandardMaterial({ color: 0xddd2bc, roughness: 0.72, metalness: 0.05 }));
  const lightWallMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc9bfa8, roughness: 0.78 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1c212a, roughness: 0.72 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x48515e, metalness: 0.55, roughness: 0.44 }));
  const ledWhiteMat = markShared(new THREE.MeshBasicMaterial({ color: 0xf6fbff }));
  const warmGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));

  // 1. Iconic Cream Concrete Portal Beam with Classic Serif "CROSS-HARBOUR TUNNEL" Lettering!
  const beamCv = document.createElement('canvas');
  beamCv.width = 1024; beamCv.height = 160;
  const bc = beamCv.getContext('2d');
  bc.fillStyle = '#ddd2bc';
  bc.fillRect(0, 0, 1024, 160);
  // Subtle concrete panel joints
  bc.fillStyle = 'rgba(80,72,58,0.14)';
  bc.fillRect(0, 0, 1024, 8);
  bc.fillRect(0, 152, 1024, 8);
  bc.fillStyle = '#1d2428';
  bc.textAlign = 'center';
  bc.textBaseline = 'middle';
  bc.font = '700 66px Georgia, "Times New Roman", serif';
  bc.fillText('CROSS-HARBOUR TUNNEL', 512, 84, 940);
  const beamTex = new THREE.CanvasTexture(beamCv);
  if (THREE.SRGBColorSpace) beamTex.colorSpace = THREE.SRGBColorSpace;
  beamTex.needsUpdate = true;
  markShared(beamTex);

  const beamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: beamTex,
    emissive: 0x4a4438,
    emissiveMap: beamTex,
    emissiveIntensity: 0.45,
    roughness: 0.68,
  });

  // Top lintel beam (y = 10.6 .. 13.8)
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 5.6, 3.2, 2.8), [
    creamConcMat, creamConcMat, creamConcMat, creamConcMat, beamMat, beamMat,
  ]);
  lintel.position.set(0, 12.2, 0);
  g.add(lintel);

  // Monumental flanking cream concrete piers (-12 .. +14.8) with iconic green "POAD" corner badges!
  const poadTex = makeHkNeonSignTex(THREE, ['POAD'], '#e6e8e2', '#1a8a48', '#147a3e', null, 192, 96);
  const poadMat = new THREE.MeshBasicMaterial({ map: poadTex });
  for (const sx of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.0, 26.8, 3.4), creamConcMat);
    pier.position.set(sx * (halfW + 1.8), 1.4, 0);
    g.add(pier);

    // Tall tapered cream wing wall descending from portal back into the tunnel bore (z = 0..-22)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 22.5, 22.0), lightWallMat);
    wing.position.set(sx * (halfW + 0.5), 0.2, -11.0);
    g.add(wing);

    // Green POAD badge on front of each pier
    const poad = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.25), [
      darkMat, darkMat, darkMat, darkMat, poadMat, poadMat,
    ]);
    poad.position.set(sx * (halfW + 1.8), 6.2, 1.82);
    g.add(poad);
  }

  // 2. Sloped/Curved Sun-Louvre Canopy descending behind the portal beam (z = -2..-20, y = 11.4..9.3)
  const louvreCount = 5;
  for (let i = 0; i < louvreCount; i++) {
    const t = i / (louvreCount - 1);
    const lz = -2.8 - t * 16.8;
    const ly = 11.2 - t * 2.0;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 0.8, 0.65, 1.1), creamConcMat);
    bar.position.set(0, ly, lz);
    g.add(bar);
  }
  // Twin iconic diagonal sloped concrete ribs with bright glowing WHITE LED strips underneath (HK_Cross_Harbour_Tunnel.jpg!)
  for (const rx of [-5.2, 5.2]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 19.5), creamConcMat);
    rib.rotation.x = 0.11;
    rib.position.set(rx, 10.2, -11.0);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 19.0), ledWhiteMat);
    led.rotation.x = 0.11;
    led.position.set(rx, 9.78, -11.0);
    g.add(rib, led);
  }

  // 3. Hanging Black Lane-Control Gantry Boxes (Green ↓ & Red × signals under the sun-louvre!)
  const greenArrowTex = makeHkNeonSignTex(THREE, ['↓'], '#0c1610', '#26ff82', '#26ff82', null, 128, 128);
  const greenArrowMat = new THREE.MeshBasicMaterial({ map: greenArrowTex });
  const redXTex = makeHkNeonSignTex(THREE, ['✕'], '#1a0a0c', '#ff3b3b', '#ff3b3b', null, 128, 128);
  const redXMat = new THREE.MeshBasicMaterial({ map: redXTex });
  const laneSignals = [
    { x: -6.4, mat: greenArrowMat },
    { x: -2.15, mat: greenArrowMat },
    { x: 2.15, mat: greenArrowMat },
    { x: 6.4, mat: redXMat },
  ];
  for (const sig of laneSignals) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.75, 0.42), [
      darkMat, darkMat, darkMat, darkMat, sig.mat, sig.mat,
    ]);
    box.position.set(sig.x, 7.6, -4.5);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 0.16), steelMat);
    strut.position.set(sig.x, 9.4, -4.5);
    g.add(box, strut);
  }

  // Warm golden-amber sodium tunnel mouth glow (signature look of CHT entrance!)
  const mouthGlow = new THREE.Mesh(new THREE.PlaneGeometry(spanWidth - 2.0, 9.2), warmGlowMat);
  mouthGlow.position.set(0, 4.6, -16.0);
  g.add(mouthGlow);

  // 4. Hung Hom Approach Details (only on 'entrance' side — HK_Cross_Harbour_Tunnel.jpg!)
  if (type === 'entrance') {
    // Sloped white/cream concrete retaining walls flanking the tunnel approach (z = +2..+38)
    for (const sx of [-1, 1]) {
      const retWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 36.0), lightWallMat);
      retWall.position.set(sx * (halfW + 3.4), 2.2, 20.0);
      const slopeCap = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 36.4), creamConcMat);
      slopeCap.rotation.z = sx * -0.26;
      slopeCap.position.set(sx * (halfW + 3.4), 5.0, 20.0);
      g.add(retWall, slopeCap);
    }

    // Left Giant Illuminated Approach Billboard (cinematic action movie / HK billboard perched on left slope!)
    const leftAdCv = document.createElement('canvas');
    leftAdCv.width = 512; leftAdCv.height = 256;
    const lc = leftAdCv.getContext('2d');
    const lg = lc.createLinearGradient(0, 0, 512, 256);
    lg.addColorStop(0, '#0c1824');
    lg.addColorStop(0.45, '#1e3a4c');
    lg.addColorStop(1, '#d88c28');
    lc.fillStyle = lg;
    lc.fillRect(0, 0, 512, 256);
    lc.fillStyle = 'rgba(255,235,175,0.22)';
    lc.fillRect(24, 24, 170, 208);
    lc.fillStyle = '#fff3c4';
    lc.font = '900 78px "Noto Sans HK", "PingFang HK", sans-serif';
    lc.textAlign = 'center';
    lc.textBaseline = 'middle';
    lc.fillText('導火綫', 340, 108);
    lc.fillStyle = '#ffd24c';
    lc.font = '700 28px sans-serif';
    lc.fillText('FLASH POINT · 今夏獻映', 340, 178);
    const leftAdTex = new THREE.CanvasTexture(leftAdCv);
    if (THREE.SRGBColorSpace) leftAdTex.colorSpace = THREE.SRGBColorSpace;
    leftAdTex.needsUpdate = true;
    markShared(leftAdTex);
    const leftAdMat = new THREE.MeshBasicMaterial({ map: leftAdTex });
    const leftBoard = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.6, 17.0), [
      leftAdMat, leftAdMat, darkMat, darkMat, darkMat, darkMat,
    ]);
    leftBoard.rotation.y = 0.24;
    leftBoard.position.set(-(halfW + 4.4), 9.4, 15.0);
    g.add(leftBoard);

    // Right Wide Luxury Dark-Gold Retaining Wall Billboard (HK_Cross_Harbour_Tunnel.jpg right wall!)
    const rightAdTex = makeHkNeonSignTex(THREE, ['PALMIERO · JEWELLERY DESIGN', 'HONG KONG · MASTERPIECE'], '#1b1712', '#c8a862', '#f4e4b8', null, 512, 160);
    const rightAdMat = new THREE.MeshBasicMaterial({ map: rightAdTex });
    const rightBoard = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 22.0), [
      rightAdMat, rightAdMat, darkMat, darkMat, darkMat, darkMat,
    ]);
    rightBoard.position.set(halfW + 0.1, 2.4, 19.0);
    g.add(rightBoard);

    // Iconic Red "慢駛! SLOW!" approach warning sign on right shoulder
    const slowTex = makeHkNeonSignTex(THREE, ['慢駛!', 'SLOW!'], '#c81c24', '#ffffff', '#ffffff', null, 192, 192);
    const slowMat = new THREE.MeshBasicMaterial({ map: slowTex });
    const slowSign = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 0.2), [
      darkMat, darkMat, darkMat, darkMat, slowMat, slowMat,
    ]);
    slowSign.position.set(halfW - 1.2, 2.2, 26.0);
    g.add(slowSign);

    // Left-side Elevated Concrete Flyover Ramp behind the left billboard (HK_Cross_Harbour_Tunnel.jpg!)
    const flyDeck = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.6, 48.0), lightWallMat);
    flyDeck.position.set(-(halfW + 18.0), 9.6, 14.0);
    const flyPier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 18.0, 3.6), lightWallMat);
    flyPier.position.set(-(halfW + 18.0), 0.6, 14.0);
    g.add(flyDeck, flyPier);

    // Right-side Hong Kong Polytechnic University (PolyU) Brown-Brick Campus Wing right beside the Tunnel Entry!
    const polyuBrickMat = markShared(new THREE.MeshStandardMaterial({ color: 0x96513c, emissive: 0x26100a, roughness: 0.72 }));
    const polyuDarkBrickMat = markShared(new THREE.MeshStandardMaterial({ color: 0x763e2d, emissive: 0x1a0b06, roughness: 0.78 }));
    const bandGlassMat = markShared(new THREE.MeshStandardMaterial({ color: 0x243240, emissive: 0x2a2418, roughness: 0.25, metalness: 0.45 }));
    const foliageMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2c5c34, roughness: 0.82 }));
    const rWing = new THREE.Mesh(new THREE.BoxGeometry(24.0, 34.0, 32.0), polyuBrickMat);
    rWing.position.set(halfW + 20.0, 15.0, -2.0);
    g.add(rWing);
    for (let ty = 6.5; ty <= 28.5; ty += 4.2) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(24.4, 1.45, 32.4), bandGlassMat);
      strip.position.set(halfW + 20.0, ty, -2.0);
      g.add(strip);
    }
    // Signature cylindrical brown-brick PolyU stairwell core on the corner + lush campus trees along the wall
    const stairCore = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 36.0, 14), polyuDarkBrickMat);
    stairCore.position.set(halfW + 9.5, 16.0, 11.5);
    g.add(stairCore);
    for (const tz of [4, 14, 24]) {
      const tree = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), foliageMat);
      tree.position.set(halfW + 7.2, 5.2, tz);
      g.add(tree);
    }
  } else {
    // Exit portal faces the exiting player (+Z points back into tunnel, so rotate 180 deg)
    g.rotation.y = Math.PI;
  }

  void textures;
  return g;
}

/**
 * 9C. The Hong Kong Polytechnic University (香港理工大學 PolyU — photo-1.jpg):
 * Iconic red-brown brick campus blocks (Li Chi Woo & Chan Tai Ho Buildings) on the right side
 * of the Hung Hom Cross-Harbour Tunnel Toll Plaza, with cylindrical brick cores, horizontal ribbon
 * windows, teal upper glass band, green rooftop garden, flagpoles, covered walkway & backdrop towers!
 */
export function createHkPolyUBuilding(THREE, textures) {
  const g = new THREE.Group();
  // Procedural red-brown PolyU brick facade texture
  const brickCv = document.createElement('canvas');
  brickCv.width = 256; brickCv.height = 256;
  const bc = brickCv.getContext('2d');
  bc.fillStyle = '#9a543e';
  bc.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    bc.fillStyle = y % 16 === 0 ? 'rgba(65,28,18,0.22)' : 'rgba(195,120,90,0.12)';
    bc.fillRect(0, y, 256, 2);
    for (let x = (y % 16 === 0 ? 0 : 12); x < 256; x += 24) {
      bc.fillStyle = 'rgba(52,22,14,0.18)';
      bc.fillRect(x, y, 2, 8);
    }
  }
  const brickTex = new THREE.CanvasTexture(brickCv);
  brickTex.wrapS = THREE.RepeatWrapping;
  brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.repeat.set(4, 3);
  if (THREE.SRGBColorSpace) brickTex.colorSpace = THREE.SRGBColorSpace;
  brickTex.needsUpdate = true;
  markShared(brickTex);

  const brickMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brickTex,
    emissive: 0x2c140c,
    emissiveIntensity: 0.65,
    roughness: 0.74,
  }));
  const darkBrickMat = markShared(new THREE.MeshStandardMaterial({ color: 0x7a3e2c, emissive: 0x1d0b06, roughness: 0.78 }));
  const ribbonWinMat = markShared(new THREE.MeshStandardMaterial({ color: 0x222c38, emissive: 0x5c4a2e, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.45 }));
  const tealGlassMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1c5c64, emissive: 0x0c343a, roughness: 0.22, metalness: 0.62 }));
  const greenRoofMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.85 }));
  const treeMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2a5c32, roughness: 0.84 }));
  const walkwayMat = markShared(new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.50 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.7 }));

  // 1. Main Red-Brown Brick Block (李志雄樓 Li Chi Woo Building — wide horizontal brown brick block)
  const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(28.0, 26.0, 42.0), brickMat);
  mainBlock.position.set(8.0, 12.0, -8.0);
  g.add(mainBlock);
  for (let wy = 5.5; wy <= 21.5; wy += 3.8) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(28.5, 1.35, 42.4), ribbonWinMat);
    band.position.set(8.0, wy, -8.0);
    g.add(band);
  }
  // Cylindrical brown-brick corner stairwell towers (iconic PolyU silhouette!)
  for (const cz of [-28.0, 12.0]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 28.5, 16), darkBrickMat);
    cyl.position.set(-4.5, 13.2, cz);
    g.add(cyl);
  }
  // Crisp gold parapet sign: "香港理工大學 PolyU · 李志雄樓"
  const polyuSignTex = makeHkNeonSignTex(THREE, ['香港理工大學 PolyU', '李志雄樓 · 陳大河樓'], '#7a3c2a', '#e8c488', '#fff2d2', null, 512, 128);
  const polyuSignMat = new THREE.MeshBasicMaterial({ map: polyuSignTex });
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 18.0), [
    polyuSignMat, polyuSignMat, darkMat, darkMat, darkMat, darkMat,
  ]);
  signMesh.position.set(-6.2, 22.8, -8.0);
  g.add(signMesh);

  // 2. Front Angled Brown-Brick Wing (陳大河樓 Chan Tai Ho Building) with teal glass crown & green rooftop garden!
  const frontWing = new THREE.Mesh(new THREE.BoxGeometry(24.0, 22.0, 34.0), brickMat);
  frontWing.position.set(6.0, 10.0, 30.0);
  const tealCrown = new THREE.Mesh(new THREE.BoxGeometry(24.6, 3.4, 34.6), tealGlassMat);
  tealCrown.position.set(6.0, 19.6, 30.0);
  const roofGarden = new THREE.Mesh(new THREE.BoxGeometry(21.0, 0.5, 31.0), greenRoofMat);
  roofGarden.position.set(6.0, 21.4, 30.0);
  g.add(frontWing, tealCrown, roofGarden);

  // 3. Tall Curved Blue-Green Glass Tower rising behind PolyU (exact match to photo-1.jpg!)
  const greenTower = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.5, 58.0, 16), tealGlassMat);
  greenTower.position.set(24.0, 28.0, -34.0);
  g.add(greenTower);

  // 4. White Covered Hung Hom Bus-Stop Walkway & Lush Green Campus Trees along road edge
  const walkwayRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 76.0), walkwayMat);
  walkwayRoof.position.set(-10.5, 4.2, 10.0);
  g.add(walkwayRoof);
  for (let tz = -26; tz <= 44; tz += 10) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(3.4 + (Math.abs(tz) % 3) * 0.4, 8, 6), treeMat);
    bush.position.set(-6.5, 4.6, tz);
    g.add(bush);
  }
  void textures;
  return g;
}

/**
 * 9D. Hong Kong Island Cross-Harbour Tunnel Exit Interchange -> Causeway Bay
 * (Ref: 紅隧出口上大坑 / 告士打道 / 堅拿道天橋 / 維園道):
 * Famous 3-way overhead green HK expressway split gantry, sweeping concrete Canal Rd / Victoria Park Rd
 * overhead flyover on chunky T-piers, and Gloucester Rd / Causeway Bay waterfront landmark towers!
 */
export function createHkChtExitInterchange(THREE, textures, spanWidth = 32) {
  const g = new THREE.Group();
  const halfW = spanWidth * 0.5;
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc5ccd6, roughness: 0.68 }));
  const darkConcMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4a525e, roughness: 0.76 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c6674, metalness: 0.60, roughness: 0.38 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x181e28, roughness: 0.72 }));
  const glassTowerMat = markShared(new THREE.MeshStandardMaterial({ color: 0x263c54, emissive: 0x1a2c44, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.55 }));

  // 1. Famous Multi-Lane HK Island Exit Split Gantry (z = +16m, right as you climb out of the tunnel!)
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 20.0, 1.4), steelMat);
    leg.position.set(sx * (halfW + 0.6), 0, 16.0);
    g.add(leg);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 2.4, 1.35, 1.2), steelMat);
  truss.position.set(0, 9.6, 16.0);
  g.add(truss);

  // Three side-by-side directional signboards (the famous CHT exit split to Causeway Bay / Aberdeen / Central!)
  const leftSignTex = makeHkHighwaySignTex(THREE, '↖ 銅鑼灣 · 大坑 · 北角', 'CAUSEWAY BAY · TAI HANG · NORTH POINT', '4', true);
  const midSignTex = makeHkHighwaySignTex(THREE, '↑ 灣仔 · 香港仔', 'WAN CHAI · ABERDEEN TUNNEL', '1', true);
  const rightSignTex = makeHkHighwaySignTex(THREE, '↗ 中環 · 告士打道', 'CENTRAL · GLOUCESTER RD', '4', false);
  const boards = [
    { x: -10.2, w: 10.2, tex: leftSignTex },
    { x: 0.2, w: 9.2, tex: midSignTex },
    { x: 10.4, w: 9.6, tex: rightSignTex },
  ];
  for (const b of boards) {
    const mat = new THREE.MeshBasicMaterial({ map: b.tex });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3.6, 0.34), [
      darkMat, darkMat, darkMat, darkMat, mat, mat,
    ]);
    mesh.position.set(b.x, 10.4, 16.75);
    g.add(mesh);
  }

  // 2. Iconic Sweeping Concrete Overhead Flyover (堅拿道天橋 / 維園道天橋 Canal Road / Victoria Park Rd Flyover!)
  // Crosses diagonally ABOVE the exit road at z = -18m, y = 8.4m on chunky HK concrete T-piers
  const flyGroup = new THREE.Group();
  flyGroup.position.set(0, 0, -18.0);
  flyGroup.rotation.y = 0.26;
  const flyDeck = new THREE.Mesh(new THREE.BoxGeometry(92.0, 1.85, 11.5), concMat);
  flyDeck.position.set(0, 8.8, 0);
  const flyWallF = new THREE.Mesh(new THREE.BoxGeometry(92.0, 1.35, 0.55), concMat);
  flyWallF.position.set(0, 10.3, 5.5);
  const flyWallB = new THREE.Mesh(new THREE.BoxGeometry(92.0, 1.35, 0.55), concMat);
  flyWallB.position.set(0, 10.3, -5.5);
  const flyUnderside = new THREE.Mesh(new THREE.BoxGeometry(92.0, 0.4, 9.6), darkConcMat);
  flyUnderside.position.set(0, 7.8, 0);
  flyGroup.add(flyDeck, flyWallF, flyWallB, flyUnderside);
  for (const px of [-24.0, 24.0, -42.0, 42.0]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(2.8, 22.0, 3.4), concMat);
    col.position.set(px, -2.4, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 8.5), concMat);
    cap.position.set(px, 7.4, 0);
    flyGroup.add(col, cap);
  }
  // Green Causeway Bay directional sign mounted on the flyover face
  const flySignTex = makeHkHighwaySignTex(THREE, '銅鑼灣 · 維園道 · 告士打道', 'CAUSEWAY BAY · VICTORIA PARK RD', '4', true);
  const flySignMat = new THREE.MeshBasicMaterial({ map: flySignTex });
  const flySign = new THREE.Mesh(new THREE.BoxGeometry(15.0, 2.8, 0.35), [
    darkMat, darkMat, darkMat, darkMat, flySignMat, flySignMat,
  ]);
  flySign.position.set(0, 9.6, 5.95);
  flyGroup.add(flySign);
  g.add(flyGroup);

  // 3. Gloucester Road / Causeway Bay Harbourfront Landmark Towers & Rooftop Neon (World Trade Centre / Sino Plaza!)
  const wtcTower = new THREE.Mesh(new THREE.BoxGeometry(24.0, 62.0, 26.0), glassTowerMat);
  wtcTower.position.set(-(halfW + 24.0), 29.0, -14.0);
  const panasonicTex = makeHkNeonSignTex(THREE, ['Panasonic', '信和廣場 SINO PLAZA'], '#0c2454', '#58c4ff', '#ffffff', null, 512, 160);
  const panasonicMat = new THREE.MeshBasicMaterial({ map: panasonicTex });
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(22.0, 5.6, 0.6), [
    darkMat, darkMat, darkMat, darkMat, panasonicMat, panasonicMat,
  ]);
  roofSign.position.set(-(halfW + 24.0), 62.8, -1.0);
  g.add(wtcTower, roofSign);

  // Right-side Elizabeth House / Gloucester Road Commercial Tower & Concrete Sound Barrier
  const elizTower = new THREE.Mesh(new THREE.BoxGeometry(22.0, 54.0, 28.0), glassTowerMat);
  elizTower.position.set(halfW + 24.0, 25.0, -6.0);
  const cwbBannerTex = makeHkNeonSignTex(THREE, ['世貿中心 WTC · 銅鑼灣', 'GLOUCESTER ROAD'], '#8a1024', '#ffd84d', '#ffffff', null, 512, 144);
  const cwbBannerMat = new THREE.MeshBasicMaterial({ map: cwbBannerTex });
  const elizSign = new THREE.Mesh(new THREE.BoxGeometry(20.0, 4.6, 0.6), [
    darkMat, darkMat, darkMat, darkMat, cwbBannerMat, cwbBannerMat,
  ]);
  elizSign.position.set(halfW + 24.0, 54.4, 8.2);
  g.add(elizTower, elizSign);

  void textures;
  return g;
}

/**
 * 10. Cross-Harbour Tunnel Cross-Passage Emergency Doors, Wall Green Arrows & Ceiling Jet Fans (photo-5).
 */
export function createChtExitBay(THREE) {
  const g = new THREE.Group();
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1d232d, metalness: 0.62, roughness: 0.44 }));
  const doorMat = markShared(new THREE.MeshStandardMaterial({ color: 0x625a52, roughness: 0.68, metalness: 0.25 }));
  const greenArrowTex = makeHkNeonSignTex(THREE, ['↑'], '#0a1c14', '#2dff9a', '#2dff9a', null, 128, 192);
  const greenArrowMat = new THREE.MeshBasicMaterial({ map: greenArrowTex });

  // Twin ceiling jet ventilation fans tucked cleanly below the flat dark ceiling (y = 8.4)
  for (const fx of [-4.4, 4.4]) {
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.0, 10), darkMat);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(fx, 8.35, 0);
    g.add(fan);
  }

  // Recessed steel cross-passage doors + bracket-mounted glowing GREEN arrow signals on BOTH curved cream walls (photo-5!)
  for (const side of [-1, 1]) {
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.30, 3.2, 2.2), darkMat);
    doorFrame.rotation.z = side * 0.10;
    doorFrame.position.set(side * 13.52, 2.45, 0);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.9, 1.85), doorMat);
    doorLeaf.rotation.z = side * 0.10;
    doorLeaf.position.set(side * 13.48, 2.45, 0);
    g.add(doorFrame, doorLeaf);

    // Wall-mounted black signal housing with bright green arrow facing oncoming traffic (+Z)
    const sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.36), [
      darkMat, darkMat, darkMat, darkMat, greenArrowMat, greenArrowMat,
    ]);
    sigBox.position.set(side * 12.65, 4.15, 4.6);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.16), darkMat);
    arm.position.set(side * 13.15, 4.15, 4.6);
    g.add(sigBox, arm);
  }
  return g;
}

/**
 * 11. SOGO Causeway Bay (崇光百貨 — photo-1, photo-2, photo-5):
 * Crisp WHITE diamond-patterned department store on the LEFT side of Hennessy Road,
 * royal blue SOGO corner lettering + hourglass emblem, overhanging white corner canopy,
 * giant black-framed LED mega-screen, and adjacent golden-bronze Island Beverley (金百利) tower!
 */
export function createSogoCausewayBay(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);

  // Procedural crisp white geometric diamond/chevron embossed SOGO cladding (photo-1!)
  const tileCv = document.createElement('canvas');
  tileCv.width = 256; tileCv.height = 256;
  const tc = tileCv.getContext('2d');
  tc.fillStyle = '#eff2f6';
  tc.fillRect(0, 0, 256, 256);
  tc.strokeStyle = 'rgba(155,165,180,0.42)';
  tc.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      tc.beginPath();
      tc.moveTo(x + 16, y); tc.lineTo(x + 32, y + 16);
      tc.lineTo(x + 16, y + 32); tc.lineTo(x, y + 16);
      tc.closePath();
      tc.stroke();
    }
  }
  const whiteTileTex = new THREE.CanvasTexture(tileCv);
  whiteTileTex.wrapS = THREE.RepeatWrapping;
  whiteTileTex.wrapT = THREE.RepeatWrapping;
  whiteTileTex.repeat.set(3, 5);
  if (THREE.SRGBColorSpace) whiteTileTex.colorSpace = THREE.SRGBColorSpace;
  whiteTileTex.needsUpdate = true;
  markShared(whiteTileTex);

  const whiteWallMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: whiteTileTex,
    emissive: 0x424854,
    emissiveIntensity: 0.72,
    roughness: 0.38,
    metalness: 0.08,
  }));
  const crispWhiteMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xf4f6f9,
    emissive: 0x3c424c,
    emissiveIntensity: 0.65,
    roughness: 0.34,
  }));
  const darkFrameMat = markShared(new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.55 }));
  const ledMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hkTex.sogoLedMap,
    emissive: 0xffffff,
    emissiveMap: hkTex.sogoLedEmissive,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  }));
  const warmShopMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe8b4 }));

  // 1. Main Crisp WHITE SOGO Building Body (-14..+40, mounted on LEFT side so +X faces Hennessy Road!)
  const body = new THREE.Mesh(new THREE.BoxGeometry(24.0, 54.0, 32.0), whiteWallMat);
  body.position.set(0, 13.0, 0);
  g.add(body);

  // Giant Sleek Black-Framed SOGO LED Mega-Screen on the road-facing (+X) Hennessy Road facade
  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 17.5, 22.8), darkFrameMat);
  screenFrame.position.set(12.2, 19.5, -2.2);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.45, 16.4, 21.6), ledMat);
  screen.position.set(12.55, 19.5, -2.2);
  g.add(screenFrame, screen);

  // Iconic White Corner Podium & Overhanging White Awning with ROYAL BLUE "SOGO" Logo (photo-1 & photo-2!)
  const sogoLogoCv = document.createElement('canvas');
  sogoLogoCv.width = 512; sogoLogoCv.height = 256;
  const sc = sogoLogoCv.getContext('2d');
  sc.fillStyle = '#f2f4f8';
  sc.fillRect(0, 0, 512, 256);
  // Blue circle-hourglass SOGO emblem
  sc.fillStyle = '#0056a8';
  sc.beginPath();
  sc.arc(104, 128, 52, 0, Math.PI * 2);
  sc.fill();
  sc.fillStyle = '#f2f4f8';
  sc.beginPath();
  sc.moveTo(74, 96); sc.lineTo(134, 96); sc.lineTo(104, 128); sc.closePath(); sc.fill();
  sc.beginPath();
  sc.moveTo(74, 160); sc.lineTo(134, 160); sc.lineTo(104, 128); sc.closePath(); sc.fill();
  // Royal Blue "SOGO" lettering
  sc.fillStyle = '#0056a8';
  sc.font = '900 104px "Trebuchet MS", Arial, sans-serif';
  sc.textAlign = 'left';
  sc.textBaseline = 'middle';
  sc.fillText('SOGO', 178, 132);
  const sogoLogoTex = new THREE.CanvasTexture(sogoLogoCv);
  if (THREE.SRGBColorSpace) sogoLogoTex.colorSpace = THREE.SRGBColorSpace;
  sogoLogoTex.needsUpdate = true;
  markShared(sogoLogoTex);
  const sogoLogoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sogoLogoTex,
    emissive: 0xffffff,
    emissiveMap: sogoLogoTex,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });

  // White corner fascia block facing both oncoming traffic (+Z) and Hennessy Road (+X)
  const cornerFascia = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.8, 11.5), [
    sogoLogoMat, crispWhiteMat, crispWhiteMat, crispWhiteMat, sogoLogoMat, crispWhiteMat,
  ]);
  cornerFascia.position.set(8.2, 10.6, 11.8);
  const whiteAwning = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.4, 13.2), crispWhiteMat);
  whiteAwning.position.set(8.6, 7.1, 12.2);
  const groundGlass = new THREE.Mesh(new THREE.BoxGeometry(24.4, 6.4, 31.0), warmShopMat);
  groundGlass.position.set(0.2, 3.2, 0.4);
  g.add(cornerFascia, whiteAwning, groundGlass);

  // 2. Adjacent Golden-Bronze Mirror Glass Tower (East Point Centre / Island Beverley 金百利 — photo-2 & photo-5!)
  const goldGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xc29848,
    emissive: 0x3b2a10,
    emissiveIntensity: 0.65,
    roughness: 0.22,
    metalness: 0.72,
  }));
  const goldTower = new THREE.Mesh(new THREE.BoxGeometry(22.0, 58.0, 22.0), goldGlassMat);
  goldTower.position.set(1.0, 27.0, -28.0);
  const ibTex = makeHkNeonSignTex(THREE, ['LEISURE DINING', 'iB · 金百利 ISLAND BEVERLEY'], '#1e1c68', '#7aa4ff', '#ffffff', null, 384, 256);
  const ibMat = new THREE.MeshBasicMaterial({ map: ibTex });
  const ibSign = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.5, 11.0), [
    ibMat, ibMat, darkFrameMat, darkFrameMat, darkFrameMat, darkFrameMat,
  ]);
  ibSign.position.set(12.3, 14.5, -24.0);
  g.add(goldTower, ibSign);

  void textures;
  return g;
}

/**
 * 11B. Hysan Place Causeway Bay (希慎廣場 — photo-4):
 * Iconic diagonal charcoal-louvered podium with crisp white "Hysan PLACE" + pink/yellow origami logo,
 * cantilevered glowing lime-yellow "KITCHEN eleven" & blue-white "eslite 誠品" glass sky-boxes,
 * and tall horizontal-louvered silver-white tower soaring over Hennessy Road!
 */
export function createHkHysanPlace(THREE, textures) {
  const g = new THREE.Group();
  const louverMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262b34, emissive: 0x10141c, roughness: 0.52, metalness: 0.45 }));
  const silverTowerMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd0d8e2, emissive: 0x2a323e, roughness: 0.34, metalness: 0.35 }));
  const warmGlassMat = markShared(new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xffd278, emissiveIntensity: 0.85, roughness: 0.20 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.72 }));

  // 1. Tall Sleek Horizontal-Louvered Silver-White Upper Tower (-14..+66)
  const tower = new THREE.Mesh(new THREE.BoxGeometry(24.0, 80.0, 30.0), silverTowerMat);
  tower.position.set(3.0, 26.0, 0);
  g.add(tower);
  for (let ly = 26; ly <= 64; ly += 2.6) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(24.6, 0.55, 30.6), louverMat);
    fin.position.set(3.0, ly, 0);
    g.add(fin);
  }

  // 2. Signature Diagonal Charcoal-Louvered Podium with "Hysan PLACE" + Pink/Yellow Origami Arrow Logo (photo-4!)
  const hysanCv = document.createElement('canvas');
  hysanCv.width = 512; hysanCv.height = 320;
  const hc = hysanCv.getContext('2d');
  hc.fillStyle = '#252a32';
  hc.fillRect(0, 0, 512, 320);
  // Fine horizontal architectural louvers
  hc.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < 320; y += 6) hc.fillRect(0, y, 512, 2);
  // Pink & yellow origami arrow logo
  hc.fillStyle = '#f2d024';
  hc.beginPath(); hc.moveTo(224, 62); hc.lineTo(276, 62); hc.lineTo(286, 108); hc.lineTo(254, 82); hc.closePath(); hc.fill();
  hc.fillStyle = '#e86ab0';
  hc.beginPath(); hc.moveTo(212, 78); hc.lineTo(258, 78); hc.lineTo(268, 124); hc.lineTo(240, 96); hc.closePath(); hc.fill();
  // Crisp white "Hysan PLACE" lettering
  hc.fillStyle = '#ffffff';
  hc.textAlign = 'center';
  hc.textBaseline = 'middle';
  hc.font = '700 84px Georgia, serif';
  hc.fillText('Hysan', 256, 182);
  hc.font = '600 44px "Trebuchet MS", sans-serif';
  hc.fillText('PLACE', 284, 244);
  const hysanTex = new THREE.CanvasTexture(hysanCv);
  if (THREE.SRGBColorSpace) hysanTex.colorSpace = THREE.SRGBColorSpace;
  hysanTex.needsUpdate = true;
  markShared(hysanTex);
  const hysanSignMat = new THREE.MeshBasicMaterial({ map: hysanTex });

  // Road-facing (-X) & oncoming (+Z) podium block
  const podium = new THREE.Mesh(new THREE.BoxGeometry(26.0, 14.0, 32.0), [
    louverMat, hysanSignMat, louverMat, louverMat, hysanSignMat, louverMat,
  ]);
  podium.position.set(0.5, 7.0, 0);
  g.add(podium);

  // 3. Cantilevered Glowing Glass Sky-Boxes (photo-4: "KITCHEN eleven" lime-yellow cube + "eslite 誠品" blue-white bay + golden atrium!)
  const kitchenTex = makeHkNeonSignTex(THREE, ['KITCHEN eleven', 'Food Court'], '#c8d624', '#222810', '#182008', null, 384, 192);
  const kitchenMat = new THREE.MeshBasicMaterial({ map: kitchenTex });
  const kitchenBox = new THREE.Mesh(new THREE.BoxGeometry(10.5, 6.2, 12.0), [
    kitchenMat, kitchenMat, darkMat, darkMat, kitchenMat, kitchenMat,
  ]);
  kitchenBox.position.set(-8.5, 17.5, 9.5);
  g.add(kitchenBox);

  const esliteTex = makeHkNeonSignTex(THREE, ['eslite 誠品書店', '8/F - 10/F'], '#1d324c', '#88c4ff', '#ffffff', null, 384, 144);
  const esliteMat = new THREE.MeshBasicMaterial({ map: esliteTex });
  const esliteBox = new THREE.Mesh(new THREE.BoxGeometry(9.0, 5.4, 16.0), [
    esliteMat, esliteMat, darkMat, darkMat, esliteMat, esliteMat,
  ]);
  esliteBox.position.set(-7.5, 25.0, -6.5);
  g.add(esliteBox);

  const atriumBox = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 22.0), warmGlassMat);
  atriumBox.position.set(-7.8, 17.2, -7.5);
  g.add(atriumBox);

  void textures;
  return g;
}

/**
 * 12. Yee Wo Street Circular Pedestrian Footbridge (銅鑼灣怡和街圓形天橋 — photo-3, photo-7, photo-8):
 * Solid 360° salmon-pink extruded circular walkway & canopy roof, continuous ring of 24 cream-white
 * scalloped parabolic arches, dark forest-green railings, warm recessed ceiling downlights, chunky
 * cream support columns, and wrap-around pink staircases with circular porthole windows!
 */
export function createYeeWoCircularBridge(THREE, textures) {
  const g = new THREE.Group();
  const pinkConcMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6a8ae, emissive: 0x381e22, emissiveIntensity: 0.48, roughness: 0.60 }));
  const archCreamMat = markShared(new THREE.MeshStandardMaterial({ color: 0xeee6d8, emissive: 0x383228, emissiveIntensity: 0.45, roughness: 0.54 }));
  const roofUnderMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd6d0c8, roughness: 0.62 }));
  const greenRailMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1e4d3a, metalness: 0.45, roughness: 0.48 }));
  const warmLightMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe8aa }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.72 }));

  const ringR = 20.8;
  const halfDeckW = 2.4;
  const deckY = 7.4;
  const roofY = deckY + 4.1;

  // Helper: solid extruded 360° circular ring (guaranteed solid from ALL angles — zero backface culling holes!)
  const makeRingGeo = (outerR, innerR, height, segs = 40) => {
    const outer = new THREE.Shape();
    outer.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    outer.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(outer, { depth: height, bevelEnabled: false, curveSegments: segs });
    geo.rotateX(-Math.PI / 2); // extrude upward along +Y
    return geo;
  };

  // 1. Solid 360° Salmon-Pink Concrete Walkway Deck Ring (y = 7.4..8.65)
  const deckMesh = new THREE.Mesh(makeRingGeo(ringR + halfDeckW, ringR - halfDeckW, 1.25, 44), pinkConcMat);
  deckMesh.position.y = deckY;
  g.add(deckMesh);

  // 2. Solid 360° Overhanging Circular Roof Ring (y = 11.5..12.25) with salmon-pink rim fascia
  const roofMesh = new THREE.Mesh(makeRingGeo(ringR + halfDeckW + 0.35, ringR - halfDeckW - 0.35, 0.75, 44), pinkConcMat);
  roofMesh.position.y = roofY;
  g.add(roofMesh);

  // 3. Signature Ring of 24 Scalloped Cream-White Parabolic Arches (photo-3, photo-7, photo-8!)
  const archCount = 24;
  const archParts = [];
  const lightParts = [];
  for (let i = 0; i < archCount; i++) {
    const a0 = (i / archCount) * Math.PI * 2;
    const aMid = ((i + 0.5) / archCount) * Math.PI * 2;
    const a1 = ((i + 1) / archCount) * Math.PI * 2;
    for (const r of [ringR - halfDeckW + 0.32, ringR + halfDeckW - 0.32]) {
      const p0x = Math.cos(a0) * r, p0z = Math.sin(a0) * r;
      const pmx = Math.cos(aMid) * r, pmz = Math.sin(aMid) * r;
      const p1x = Math.cos(a1) * r, p1z = Math.sin(a1) * r;
      // Left leg of parabolic arch (deck -> crown)
      const dxL = pmx - p0x, dzL = pmz - p0z, dy = 2.85;
      const lenL = Math.hypot(dxL, dy, dzL);
      const legL = new THREE.BoxGeometry(0.42, lenL, 0.42);
      const mL = new THREE.Matrix4().lookAt(
        new THREE.Vector3(p0x, deckY + 1.15, p0z),
        new THREE.Vector3(pmx, deckY + 1.15 + dy, pmz),
        new THREE.Vector3(0, 1, 0),
      );
      // Orient box Y axis along arch leg
      const qL = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(dxL, dy, dzL).normalize(),
      );
      legL.applyQuaternion(qL);
      legL.translate((p0x + pmx) * 0.5, deckY + 1.15 + dy * 0.5, (p0z + pmz) * 0.5);
      archParts.push(legL);

      // Right leg of parabolic arch (crown -> deck)
      const dxR = p1x - pmx, dzR = p1z - pmz;
      const lenR = Math.hypot(dxR, -dy, dzR);
      const legR = new THREE.BoxGeometry(0.42, lenR, 0.42);
      const qR = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(dxR, -dy, dzR).normalize(),
      );
      legR.applyQuaternion(qR);
      legR.translate((pmx + p1x) * 0.5, deckY + 1.15 + dy * 0.5, (pmz + p1z) * 0.5);
      archParts.push(legR);
      void mL;
    }
    // Warm recessed circular ceiling downlight disc on the underside of the roof ring (photo-7!)
    const lx = Math.cos(aMid) * ringR;
    const lz = Math.sin(aMid) * ringR;
    const disc = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10);
    disc.translate(lx, roofY - 0.05, lz);
    lightParts.push(disc);
  }
  const archGeo = mergeGeometries(THREE, archParts);
  archParts.forEach((p) => p.dispose());
  const lightGeo = mergeGeometries(THREE, lightParts);
  lightParts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(archGeo, archCreamMat), new THREE.Mesh(lightGeo, warmLightMat));

  // 4. Dark Forest-Green Metal Pedestrian Railings around both inner and outer rims (photo-7!)
  for (const r of [ringR - halfDeckW + 0.15, ringR + halfDeckW - 0.15]) {
    for (const ry of [deckY + 1.75, deckY + 2.25]) {
      const rail = new THREE.TorusGeometry(r, 0.08, 6, 44);
      rail.rotateX(Math.PI / 2);
      const railMesh = new THREE.Mesh(rail, greenRailMat);
      railMesh.position.y = ry;
      g.add(railMesh);
    }
  }

  // 5. Chunky Cream-White Cylindrical Concrete Columns + Wrap-Around Pink Concrete Staircases with Portholes (strictly clear of roadway |x| >= 16.5!)
  for (const sx of [-1, 1]) {
    for (const sz of [-10.5, 10.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.92, 18.0, 12), archCreamMat);
      col.position.set(sx * 18.6, deckY - 8.6, sz);
      g.add(col);
    }
    // Iconic wrap-around pink concrete landing & staircase tower with circular porthole windows on each sidewalk (photo-7 & photo-8!)
    const stairCore = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12.2, 5.4), archCreamMat);
    stairCore.position.set(sx * (ringR + 3.8), 5.6, 0);
    const stairMidLand = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.85, 7.6), pinkConcMat);
    stairMidLand.position.set(sx * (ringR + 3.8), deckY * 0.52, 0);
    const stairRoof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.72, 8.0), pinkConcMat);
    stairRoof.position.set(sx * (ringR + 3.8), roofY, 0);
    g.add(stairCore, stairMidLand, stairRoof);
    // Circular porthole cutouts on the stair core
    for (const py of [3.2, 6.2]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.8, 12), darkMat);
      port.rotation.z = Math.PI / 2;
      port.position.set(sx * (ringR + 3.8), py, 1.4);
      g.add(port);
    }
  }

  void roofUnderMat;
  void textures;
  return g;
}

/**
 * 13. Hong Kong Tramways "Ding Ding" Double-Decker Vintage Tram (香港電車 — 叮叮).
 */
export function createHkDingDingTram(THREE, textures, bodyHex = 0x0d5236, tramNum = '120') {
  const g = new THREE.Group();
  const hexCss = `#${bodyHex.toString(16).padStart(6, '0')}`;
  // Procedural heritage Hong Kong Tramways double-deck side canvas (wooden-framed warm lit windows + gold "香港電車" banner, photo-1..9!)
  const sideTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const cx = cv.getContext('2d');
    cx.fillStyle = hexCss;
    cx.fillRect(0, 0, 512, 256);
    // Gold pinstripe trims
    cx.fillStyle = '#e6c268';
    cx.fillRect(0, 118, 512, 5);
    cx.fillRect(0, 154, 512, 5);
    cx.fillRect(0, 232, 512, 4);
    // Upper & lower multi-pane wooden-framed illuminated windows
    for (const wy of [22, 164]) {
      for (let i = 0; i < 8; i++) {
        const wx = 18 + i * 60;
        cx.fillStyle = '#4a321e';
        cx.fillRect(wx - 2, wy - 2, 52, 66);
        const wg = cx.createLinearGradient(0, wy, 0, wy + 62);
        wg.addColorStop(0, '#ffe8b0');
        wg.addColorStop(0.55, '#d6a45e');
        wg.addColorStop(1, '#584028');
        cx.fillStyle = wg;
        cx.fillRect(wx, wy, 48, 62);
        // Subtle window mullion
        cx.fillStyle = '#3a2614';
        cx.fillRect(wx + 23, wy, 2, 62);
      }
    }
    // Iconic bilingual waist banner ("香港電車  HONG KONG TRAMWAYS")
    cx.fillStyle = '#f2e8cf';
    cx.font = '900 20px "PingFang TC", "Microsoft JhengHei", sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('香港電車  HONG KONG TRAMWAYS', 256, 138);
    const t = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const roofTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#ece6d8';
    cx.fillRect(0, 0, 128, 256);
    cx.fillStyle = '#181c22';
    cx.font = '900 44px "Barlow Semi Condensed", sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(String(tramNum), 64, 34);
    cx.fillText(String(tramNum), 64, 222);
    // Longitudinal wooden roof slats
    cx.fillStyle = 'rgba(0,0,0,0.14)';
    for (let x = 22; x < 108; x += 14) cx.fillRect(x, 62, 4, 132);
    const t = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex, color: 0xffffff, emissive: 0xffd284, emissiveMap: sideTex, emissiveIntensity: 0.42, roughness: 0.36, metalness: 0.24,
  });
  const bodyMat = markShared(new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.34, metalness: 0.24 }));
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.56 });
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.72, metalness: 0.35 }));
  const headMat = markShared(new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 2.2 }));
  const tailMat = markShared(new THREE.MeshStandardMaterial({ color: 0xff2420, emissive: 0xff1814, emissiveIntensity: 2.2 }));

  // Slender tall classic HK double-decker tram shell (2.12w x 4.45h x 9.6l)
  const hullMats = [sideMat, sideMat, roofMat, darkMat, bodyMat, bodyMat];
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.12, 3.82, 9.6), hullMats);
  hull.position.set(0, 2.38, 0);
  hull.castShadow = true;
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.20, 9.35), roofMat);
  roofCap.position.set(0, 4.38, 0);
  const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 6.2), darkMat);
  bogie.position.set(0, 0.32, 0);
  g.add(hull, roofCap, bogie);

  // Glowing front & rear destination boards ("堅尼地城 KENNEDY TOWN" / "銅鑼灣 CAUSEWAY BAY") + upper cabin windows
  const destLabel = tramNum === '88' ? '堅尼地城' : '石塘咀 · 銅鑼灣';
  const destTex = makeHkNeonSignTex(THREE, [destLabel], '#0f241c', '#ffe478', '#ffe478', null, 256, 84);
  const destMat = new THREE.MeshStandardMaterial({ map: destTex, color: 0xffffff, emissive: 0xffe278, emissiveMap: destTex, emissiveIntensity: 1.45 });
  const endWinMat = markShared(new THREE.MeshStandardMaterial({ color: 0x382a1c, emissive: 0xffd284, emissiveIntensity: 0.72, roughness: 0.22 }));
  for (const sz of [-1, 1]) {
    const dest = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.50, 0.12), destMat);
    dest.position.set(0, 2.28, sz * 4.82);
    const upWin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.96, 0.10), endWinMat);
    upWin.position.set(0, 3.48, sz * 4.81);
    const loWin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.78, 0.10), endWinMat);
    loWin.position.set(0, 1.48, sz * 4.81);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), sz > 0 ? headMat : tailMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 0.92, sz * 4.84);
    g.add(dest, upWin, loWin, head);
    for (const sx of [-0.72, 0.72]) {
      const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.12, 8), tailMat);
      tl.rotation.x = Math.PI / 2;
      tl.position.set(sx, 0.78, sz * 4.84);
      g.add(tl);
    }
  }
  // Authentic steel diamond bow-collector pantograph on tram roof!
  const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 1.15), darkMat);
  pantoBase.position.set(0, 4.54, 0);
  const pantoArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6), darkMat);
  pantoArm1.rotation.x = 0.55;
  pantoArm1.position.set(0, 5.02, -0.25);
  const pantoArm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6), darkMat);
  pantoArm2.rotation.x = -0.55;
  pantoArm2.position.set(0, 5.02, 0.25);
  const pantoBow = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.16), darkMat);
  pantoBow.position.set(0, 5.56, 0);
  g.add(pantoBase, pantoArm1, pantoArm2, pantoBow);
  void textures;
  return g;
}

/**
 * 13b. Hong Kong Festive Overhead Street Fairy-Light Garland with Glowing Stars & Pink Bauhinia Flower Neon (photo-1/5/6/7/9!).
 */
export function createHkFestiveGarland(THREE, textures, spanWidth = 30) {
  const g = new THREE.Group();
  const half = spanWidth * 0.5;
  const cableMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.75 }));
  const bulbMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffebb8, emissive: 0xffc858, emissiveIntensity: 2.35, roughness: 0.2,
  }));
  const starMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff0d4, emissiveIntensity: 2.65, roughness: 0.15,
  }));
  const bauhiniaMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xff7eb6, emissive: 0xff3b96, emissiveIntensity: 2.55, roughness: 0.18,
  }));

  // Side support masts safely outside roadway curbs
  for (const sx of [-1, 1]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 10.6, 8), cableMat);
    mast.position.set(sx * (half + 0.6), 5.3, 0);
    g.add(mast);
  }

  // Sweeping catenary wire + 19 warm golden fairy-light bulbs (merged for 1 draw call!)
  const wireParts = [];
  const bulbParts = [];
  const segs = 18;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = -half + t0 * spanWidth;
    const x1 = -half + t1 * spanWidth;
    const y0 = 9.4 - Math.sin(t0 * Math.PI) * 1.15;
    const y1 = 9.4 - Math.sin(t1 * Math.PI) * 1.15;
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    const w = new THREE.BoxGeometry(segLen, 0.06, 0.06);
    w.rotateZ(Math.atan2(y1 - y0, x1 - x0));
    w.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
    wireParts.push(w);

    const bx = (x0 + x1) * 0.5;
    const by = (y0 + y1) * 0.5 - 0.18;
    const b = new THREE.SphereGeometry(0.16, 6, 5);
    b.translate(bx, by, 0);
    bulbParts.push(b);
  }
  const wireGeo = mergeGeometries(THREE, wireParts);
  const bulbGeo = mergeGeometries(THREE, bulbParts);
  wireParts.forEach((p) => p.dispose());
  bulbParts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(wireGeo, cableMat), new THREE.Mesh(bulbGeo, bulbMat));

  // Glowing 4-point white star lanterns flanking the carriageway (photo-6 & photo-9!)
  const starParts = [];
  for (const sx of [-half * 0.52, half * 0.52]) {
    const t = (sx + half) / spanWidth;
    const sy = 9.4 - Math.sin(t * Math.PI) * 1.15 - 0.58;
    const vArm = new THREE.BoxGeometry(0.16, 1.35, 0.14); vArm.translate(sx, sy, 0); starParts.push(vArm);
    const hArm = new THREE.BoxGeometry(1.35, 0.16, 0.14); hArm.translate(sx, sy, 0); starParts.push(hArm);
    const core = new THREE.OctahedronGeometry(0.32, 0); core.translate(sx, sy, 0); starParts.push(core);
  }
  const starGeo = mergeGeometries(THREE, starParts);
  starParts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(starGeo, starMat));

  // Center glowing pink 5-petal Hong Kong Bauhinia (洋紫荊) neon emblem! (photo-1/7/9!)
  const petalParts = [];
  const cy = 9.4 - 1.15 - 0.65;
  for (let p = 0; p < 5; p++) {
    const ang = (p / 5) * Math.PI * 2;
    const ring = new THREE.TorusGeometry(0.34, 0.065, 6, 12);
    ring.translate(Math.cos(ang) * 0.36, cy + Math.sin(ang) * 0.36, 0);
    petalParts.push(ring);
  }
  const bauhiniaGeo = mergeGeometries(THREE, petalParts);
  petalParts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(bauhiniaGeo, bauhiniaMat));

  void textures;
  return g;
}

/**
 * 13c. Hong Kong Classic Green-Roof Covered Pedestrian Footbridge (Canal Road West / Wan Chai style, photo-2!).
 */
export function createHkGreenFootbridge(THREE, textures, spanWidth = 30) {
  const g = new THREE.Group();
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xded9ce, roughness: 0.66 }));
  const greenMat = markShared(new THREE.MeshStandardMaterial({ color: 0x155644, roughness: 0.44, metalness: 0.42 }));
  const warmMat = markShared(new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd87a, emissiveIntensity: 1.95 }));
  const half = spanWidth * 0.5;
  const deckY = 6.95;

  // Main concrete box girder deck spanning the avenue
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 4.0, 0.95, 3.8), concMat);
  deck.position.set(0, deckY, 0);
  // Dark-green steel covered roof canopy + trim fascia
  const roof = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 4.4, 0.42, 4.4), greenMat);
  roof.position.set(0, deckY + 3.45, 0);
  g.add(deck, roof);

  // Dark-green vertical steel side railings & roof posts (merged!)
  const railParts = [];
  for (const sz of [-1.82, 1.82]) {
    const topR = new THREE.BoxGeometry(spanWidth + 3.6, 0.14, 0.12); topR.translate(0, deckY + 1.55, sz); railParts.push(topR);
    const midR = new THREE.BoxGeometry(spanWidth + 3.6, 0.10, 0.10); midR.translate(0, deckY + 0.98, sz); railParts.push(midR);
    for (let x = -half - 1.2; x <= half + 1.21; x += 2.6) {
      const col = new THREE.BoxGeometry(0.14, 2.95, 0.14);
      col.translate(x, deckY + 1.92, sz);
      railParts.push(col);
    }
  }
  const railGeo = mergeGeometries(THREE, railParts);
  railParts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(railGeo, greenMat));

  // Warm recessed ceiling light strip glowing inside the covered bridge & underside
  const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 2.0, 0.14, 0.55), warmMat);
  lightStrip.position.set(0, deckY + 3.16, 0);
  g.add(lightStrip);

  // Twin concrete support piers safely outside the roadway curbs
  for (const sx of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, deckY + 1.2, 2.8), concMat);
    pier.position.set(sx * (half + 1.6), deckY * 0.5 - 0.5, 0);
    g.add(pier);
  }
  void textures;
  return g;
}

/**
 * 14. Quarry Bay "Monster Building" (怪獸大廈 / 海山樓 Yick Cheong Building — U-Shaped Pastel Courtyard Megablock).
 */
export function createQuarryBayMonsterBuilding(THREE, textures) {
  const g = new THREE.Group();
  const hkTex = getHongKongVisualTextures(THREE);
  const wallMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hkTex.monsterMap,
    emissive: 0xffe4b8,
    emissiveMap: hkTex.monsterEmissive,
    emissiveIntensity: 0.85,
    roughness: 0.72,
  }));
  const podiumMat = markShared(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.8 }));

  // U-shaped ultra-dense 18-story residential courtyard facing the highway (-X)!
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.0, 58.0, 54.0), wallMat);
  backWall.position.set(12.0, 15.0, 0);
  const wingN = new THREE.Mesh(new THREE.BoxGeometry(22.0, 56.0, 12.0), wallMat);
  wingN.position.set(0, 14.0, -21.0);
  const wingS = new THREE.Mesh(new THREE.BoxGeometry(22.0, 56.0, 12.0), wallMat);
  wingS.position.set(0, 14.0, 21.0);
  const base = new THREE.Mesh(new THREE.BoxGeometry(26.0, 16.0, 56.0), podiumMat);
  base.position.set(2.0, -6.0, 0);
  g.add(backWall, wingN, wingS, base);
  void textures;
  return g;
}

/**
 * 15. One Island East (港島東中心 — Taikoo Place's Iconic 70-Story Silver-Blue Glass Tower with Staggered Vertical Fins).
 */
export function createOneIslandEast(THREE, textures) {
  const g = new THREE.Group();
  const sTex = getShibuyaVisualTextures(THREE);
  const glassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xc2dfff,
    map: sTex.glassTower,
    emissive: 0xaad6ff,
    emissiveMap: sTex.glassTowerEmissive,
    emissiveIntensity: 0.92,
    roughness: 0.16,
    metalness: 0.80,
  }));
  const finMat = markShared(new THREE.MeshStandardMaterial({ color: 0xdfe8f2, metalness: 0.72, roughness: 0.28 }));
  const crownLed = markShared(new THREE.MeshBasicMaterial({ color: 0xd8f4ff }));

  // Soaring 70-story sleek tapered glass shaft (-14..+112)
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(24.0, 126.0, 24.0), glassMat);
  shaft.position.set(0, 49.0, 0);
  g.add(shaft);

  // Signature staggered vertical architectural fins along the facade
  for (const fz of [-9.0, -3.0, 3.0, 9.0]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 118.0, 0.7), finMat);
    fin.position.set(-12.3, 52.0, fz);
    g.add(fin);
  }
  // Illuminated architectural crown rim + top beacons
  const crown = new THREE.Mesh(new THREE.BoxGeometry(24.6, 2.8, 24.6), crownLed);
  crown.position.set(0, 112.5, 0);
  g.add(crown);
  if (textures?.glow) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: textures.glow, color: 0xbce6ff, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.position.set(0, 114.0, 0);
    glow.scale.set(36, 18, 1);
    g.add(glow);
  }
  return g;
}

/**
 * 16. Cityplaza (太古城中心) Architectural Glass Atrium Mall & Quarry Bay Fireboat Alexander Grantham Monument (葛量洪號).
 */
export function createCityplazaMall(THREE, textures) {
  const g = new THREE.Group();

  // Procedural glazed mall facade texture (limestone piers + warm lit retail window bands)
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#dfe4ec';
  ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y = 18 + row * 60;
    const isGround = row >= 6;
    for (let col = 0; col < 10; col++) {
      const x = 10 + col * 50;
      const lit = ((col * 17 + row * 31) % 7) < 5;
      ctx.fillStyle = isGround ? '#fff1cb' : (lit ? '#8fb8dc' : '#3d5874');
      ctx.fillRect(x, y, 42, isGround ? 44 : 36);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, 12, isGround ? 44 : 36);
    }
    // Horizontal anodized aluminum spandrel band
    ctx.fillStyle = '#9aa6b5';
    ctx.fillRect(0, y - 6, 512, 4);
  }
  const facadeTex = new THREE.CanvasTexture(cv);
  facadeTex.wrapS = THREE.RepeatWrapping;
  facadeTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) facadeTex.colorSpace = THREE.SRGBColorSpace;
  facadeTex.needsUpdate = true;
  markShared(facadeTex);

  const facadeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: facadeTex, emissive: 0x3b4858, emissiveIntensity: 0.24, roughness: 0.36, metalness: 0.22,
  }));
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd0d6e0, roughness: 0.56, metalness: 0.08 }));
  const darkMullionMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2d3846, roughness: 0.44, metalness: 0.48 }));
  const glassAtriumMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xfff2cc, emissive: 0xffd07a, emissiveIntensity: 0.55, roughness: 0.18, metalness: 0.32,
  }));
  const redMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc91e28, emissive: 0x6e0a10, emissiveIntensity: 0.38, roughness: 0.38 }));

  // Stepped retail podium (-14..+24) with architectural cornice & vertical stone fins
  const main = new THREE.Mesh(new THREE.BoxGeometry(26.0, 38.0, 48.0), facadeMat);
  main.position.set(0, 5.0, 0);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(27.2, 6.0, 49.4), stoneMat);
  plinth.position.set(0, -11.0, 0);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(27.4, 1.4, 49.6), stoneMat);
  cornice.position.set(0, 24.4, 0);
  const redRibbon = new THREE.Mesh(new THREE.BoxGeometry(26.8, 1.4, 48.8), redMat);
  redRibbon.position.set(0, 23.0, 0);
  g.add(main, plinth, cornice, redRibbon);

  // Vertical architectural fins along highway-facing side (-X) & approaching end (+Z)
  for (let fz = -20; fz <= 20; fz += 8) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 36.0, 0.8), stoneMat);
    fin.position.set(-13.2, 5.5, fz);
    g.add(fin);
  }
  for (let fx = -10; fx <= 10; fx += 6.5) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 36.0, 0.9), stoneMat);
    fin.position.set(fx, 5.5, 24.2);
    g.add(fin);
  }

  // Curved glowing glass atrium cylinder with dark steel structural rings
  const atrium = new THREE.Mesh(new THREE.CylinderGeometry(11.0, 11.0, 22.0, 16, 1, false, 0, Math.PI), glassAtriumMat);
  atrium.rotation.y = -Math.PI / 2;
  atrium.position.set(-12.2, 11.5, 0);
  g.add(atrium);
  for (const ry of [4, 9.5, 15, 20.5]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(11.35, 11.35, 0.55, 16, 1, true, 0, Math.PI), darkMullionMat);
    ring.rotation.y = -Math.PI / 2;
    ring.position.set(-12.2, ry, 0);
    g.add(ring);
  }

  // Ground-floor illuminated canopy along approaching & highway facades
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(30.0, 0.7, 51.0), darkMullionMat);
  canopy.position.set(0, -1.5, 0);
  g.add(canopy);

  // Iconic "Cityplaza 太古城中心" illuminated rooftop & facade billboard
  const signTex = makeHkNeonSignTex(THREE, ['Cityplaza · LIVE HAPPY', '太古城中心'], '#c81822', '#ffffff', '#ffffff', '#ffe47a', 640, 224);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.2, 22.0), signMat);
  sign.position.set(-13.4, 27.6, 0);
  const endSign = new THREE.Mesh(new THREE.BoxGeometry(16.0, 4.8, 0.8), signMat);
  endSign.position.set(-2.0, 27.0, 24.4);
  g.add(sign, endSign);
  void textures;
  return g;
}

export function createFireboatGrantham(THREE) {
  const g = new THREE.Group();
  const redHull = markShared(new THREE.MeshStandardMaterial({ color: 0xb81e22, roughness: 0.44, metalness: 0.18 }));
  const darkHull = markShared(new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.58, metalness: 0.28 }));
  const whiteDeck = markShared(new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.42, metalness: 0.08 }));
  const brassMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd9a83c, metalness: 0.74, roughness: 0.28 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x627080, metalness: 0.58, roughness: 0.36 }));
  const winGlow = markShared(new THREE.MeshBasicMaterial({ color: 0xffe49c }));
  const rubRail = markShared(new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.82 }));
  const lifeboatOrange = markShared(new THREE.MeshStandardMaterial({ color: 0xe6681c, roughness: 0.45 }));

  // Quarry Bay Park stone display plinth under the ship (-1.5..+0.4)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.9, 32.0), markShared(new THREE.MeshStandardMaterial({ color: 0x8a909a, roughness: 0.82 })));
  plinth.position.set(0, -0.55, -1.0);
  g.add(plinth);

  // Two-tone Fireboat Alexander Grantham hull (black waterline + crimson upper hull + white sheer stripe!)
  const keel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 24.4), darkHull);
  keel.position.set(0, 0.9, 0);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 24.8), redHull);
  hull.position.set(0, 2.55, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.45, 0.32, 25.0), whiteDeck);
  stripe.position.set(0, 3.45, 0);
  const fender = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.22, 24.2), rubRail);
  fender.position.set(0, 2.0, 0);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(4.1, 7.0, 4), redHull);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(0.88, 1.0, 0.68);
  bow.position.set(0, 2.45, -15.4);
  const bowDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 5.2), whiteDeck);
  bowDeck.position.set(0, 3.72, -12.6);
  g.add(keel, hull, stripe, fender, bow, bowDeck);

  // Hull portholes along both flanks
  for (let pz = -8.5; pz <= 9.5; pz += 3.6) {
    for (const sx of [-1, 1]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 8), winGlow);
      port.rotation.z = Math.PI / 2;
      port.position.set(sx * 3.62, 2.65, pz);
      g.add(port);
    }
  }

  // Multi-deck white superstructure + forward wheelhouse + wraparound bridge windows
  const deckHouse = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.8, 13.5), whiteDeck);
  deckHouse.position.set(0, 5.05, 0.5);
  const wheelHouse = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 6.2), whiteDeck);
  wheelHouse.position.set(0, 7.4, -2.6);
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.95, 5.4), winGlow);
  winBand.position.set(0, 7.7, -2.75);
  const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.72, 10.6), winGlow);
  lowerWin.position.set(0, 5.25, 0.5);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 6.6), darkHull);
  visor.position.set(0, 8.55, -2.6);
  g.add(deckHouse, wheelHouse, winBand, lowerWin, visor);

  // Iconic crimson-and-black funnel stack + tripod radar mast + brass fire water cannons (monitors)
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.12, 4.4, 12), redHull);
  funnel.rotation.x = 0.08;
  funnel.position.set(0, 8.4, 3.2);
  const funnelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.90, 0.75, 12), darkHull);
  funnelCap.rotation.x = 0.08;
  funnelCap.position.set(0, 10.55, 3.38);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.22, 6.2, 6), whiteDeck);
  mast.position.set(0, 11.4, -1.2);
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.16), steelMat);
  crossArm.position.set(0, 13.0, -1.2);
  g.add(funnel, funnelCap, mast, crossArm);

  // Twin brass water monitor cannons on deck & wheelhouse roof
  for (const [mx, my, mz] of [[0, 9.2, -4.6], [-2.1, 4.3, -10.8], [2.1, 4.3, -10.8]]) {
    const mon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.35, 8), brassMat);
    mon.position.set(mx, my, mz);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.0, 6), brassMat);
    nozzle.rotation.x = -Math.PI * 0.35;
    nozzle.position.set(mx, my + 0.65, mz - 0.35);
    g.add(mon, nozzle);
  }

  // Side orange rescue lifeboats
  for (const sx of [-1, 1]) {
    const boat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 3.6), lifeboatOrange);
    boat.position.set(sx * 3.15, 6.45, 2.8);
    g.add(boat);
  }
  return g;
}

/**
 * Wangan Midnight Hero Landmark A: Heiwajima / Shutoko Express Toll Plaza & Overpass (Screenshot 2):
 * Dark navy toll canopy with glowing purple ETC & green ↓ lane boxes, outer booth kiosks,
 * white concrete pedestrian footbridge right behind, and green Japanese expressway overhead signs!
 */
export function createWanganTollPlaza(THREE, textures, spanWidth = 28) {
  const g = new THREE.Group();
  const halfW = spanWidth * 0.5;
  const navyCanopyMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1d2c3d, roughness: 0.44, metalness: 0.35 }));
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.68 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c6674, metalness: 0.55, roughness: 0.42 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x181f28, roughness: 0.72 }));

  // 1. Dark Navy Shutoko Toll Canopy strictly clear of all 4 lanes (|x| = halfW + 1.2)
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 18.0, 2.2), steelMat);
    col.position.set(sx * (halfW + 1.2), -1.0, 0);
    g.add(col);
    // Flanking toll booth kiosks on outer shoulders (clear of driving lanes)
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 3.8), navyCanopyMat);
    kiosk.position.set(sx * (halfW + 3.2), 1.6, 0);
    g.add(kiosk);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 8.5, 1.35, 5.2), navyCanopyMat);
  canopy.position.set(0, 7.6, 0);
  const trimBand = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 8.8, 0.28, 5.4), concMat);
  trimBand.position.set(0, 8.35, 0);
  g.add(canopy, trimBand);

  // Glowing purple "ETC" & green "↓" lane indicator boxes above the lanes (Screenshot 2!)
  const etcTex = makeHkNeonSignTex(THREE, ['ETC', '専用'], '#3b1e86', '#b88cff', '#ffffff', null, 256, 128);
  const etcMat = new THREE.MeshBasicMaterial({ map: etcTex });
  const arrowTex = makeHkNeonSignTex(THREE, ['↓'], '#0c2416', '#32ff8a', '#32ff8a', null, 128, 128);
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex });
  for (const lx of [-6.4, -2.15, 2.15, 6.4]) {
    const etcBox = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 0.3), [
      darkMat, darkMat, darkMat, darkMat, etcMat, etcMat,
    ]);
    etcBox.position.set(lx, 8.95, 2.68);
    const arrBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.28), [
      darkMat, darkMat, darkMat, darkMat, arrowMat, arrowMat,
    ]);
    arrBox.position.set(lx, 6.65, 2.68);
    g.add(etcBox, arrBox);
  }

  // 2. Iconic White Concrete Pedestrian Overpass spanning right behind the toll canopy (z = -24m, Screenshot 2!)
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 28.0, 1.45, 4.2), concMat);
  bridgeDeck.position.set(0, 8.2, -24.0);
  const bridgeRailF = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 28.0, 1.1, 0.28), steelMat);
  bridgeRailF.position.set(0, 9.45, -22.0);
  g.add(bridgeDeck, bridgeRailF);
  for (const sx of [-1, 1]) {
    const bPier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 22.0, 2.8), concMat);
    bPier.position.set(sx * (halfW + 3.2), -2.2, -24.0);
    g.add(bPier);
  }

  // 3. Classic Green Japanese Overhead Expressway Signs ("本線 1 THRU TRAFFIC" + "平和島 EXIT 106") ahead of plaza (z = +18m)
  const mainSignTex = makeHkHighwaySignTex(THREE, '本線 · 羽田 · 銀座', 'THRU TRAFFIC · HANEDA · GINZA', '1', true);
  const exitSignTex = makeHkHighwaySignTex(THREE, '↖ 平和島 出口', 'HEIWAJIMA EXIT 106', '106', true);
  const mainSignMat = new THREE.MeshBasicMaterial({ map: mainSignTex });
  const exitSignMat = new THREE.MeshBasicMaterial({ map: exitSignTex });
  for (const sx of [-1, 1]) {
    const gLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 18.0, 1.1), concMat);
    gLeg.position.set(sx * (halfW + 1.0), 0, 18.0);
    g.add(gLeg);
  }
  const gBeam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 2.6, 0.95, 0.95), concMat);
  gBeam.position.set(0, 9.4, 18.0);
  const mainBoard = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.0, 0.34), [
    darkMat, darkMat, darkMat, darkMat, mainSignMat, mainSignMat,
  ]);
  mainBoard.position.set(4.5, 10.2, 18.6);
  const exitBoard = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.0, 0.34), [
    darkMat, darkMat, darkMat, darkMat, exitSignMat, exitSignMat,
  ]);
  exitBoard.position.set(-7.6, 10.2, 18.6);
  g.add(gBeam, mainBoard, exitBoard);

  void textures;
  return g;
}

/**
 * Wangan Midnight Hero Landmark B: Iconic Shutoko Teal-Steel Overhead Expressway Flyover (Screenshot 5):
 * Muted blue-green painted steel I-beam viaduct girder with crisp white concrete parapet deck crossing
 * diagonally over the expressway on chunky concrete T-piers, lined with tall highway light masts!
 */
export function createWanganTealFlyover(THREE, textures, angle = 0.28) {
  const g = new THREE.Group();
  const tealSteelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x5c969c, roughness: 0.50, metalness: 0.38 }));
  const whiteParapetMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.66 }));
  const pierConcMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.78 }));
  const poleMat = markShared(new THREE.MeshStandardMaterial({ color: 0x707a86, metalness: 0.55, roughness: 0.40 }));

  const fly = new THREE.Group();
  fly.rotation.y = angle;

  // Main teal painted steel box girder spanning wide across the expressway (clearance y = 8.4m)
  const girder = new THREE.Mesh(new THREE.BoxGeometry(108.0, 2.2, 12.2), tealSteelMat);
  girder.position.set(0, 9.5, 0);
  // Crisp white concrete parapet walls & overhanging lip on top of the teal girder (exact match to Screenshot 5!)
  const deckLip = new THREE.Mesh(new THREE.BoxGeometry(108.4, 0.45, 13.4), whiteParapetMat);
  deckLip.position.set(0, 10.8, 0);
  const wallF = new THREE.Mesh(new THREE.BoxGeometry(108.4, 1.55, 0.65), whiteParapetMat);
  wallF.position.set(0, 11.75, 6.2);
  const wallB = new THREE.Mesh(new THREE.BoxGeometry(108.4, 1.55, 0.65), whiteParapetMat);
  wallB.position.set(0, 11.75, -6.2);
  fly.add(girder, deckLip, wallF, wallB);

  // Chunky concrete T-piers strictly outside the roadway (|x| >= 22m)
  for (const px of [-46, -24, 24, 46]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(3.2, 22.0, 3.8), pierConcMat);
    col.position.set(px, -2.5, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.0, 9.6), pierConcMat);
    cap.position.set(px, 7.6, 0);
    fly.add(col, cap);
  }
  // Upper-deck highway light poles crowning the flyover
  for (let lx = -40; lx <= 40; lx += 16) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.8, 6), poleMat);
    pole.position.set(lx, 15.8, 6.1);
    fly.add(pole);
  }

  g.add(fly);
  void textures;
  return g;
}

/**
 * Wangan Midnight Hero Landmark C: Iconic Cylindrical "namco" Corner Tower (Screenshot 6):
 * Wide dark-slate cylindrical corner office tower with horizontal window bands, bright crisp
 * white-and-red "namco" illuminated podium signage, and classic Tokyo bayside silhouette!
 */
export function createWanganNamcoTower(THREE, textures) {
  const g = new THREE.Group();
  const slateMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.56, metalness: 0.28 }));
  const lightBandMat = markShared(new THREE.MeshStandardMaterial({ color: 0x828c98, roughness: 0.48, metalness: 0.22 }));
  const winMat = markShared(new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.24, metalness: 0.55 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.72 }));

  // Monumental cylindrical corner tower (-14..+48)
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 16.5, 62.0, 20), slateMat);
  cyl.position.set(0, 17.0, 0);
  g.add(cyl);
  // Signature crisp horizontal architectural window & concrete spandrel bands (Screenshot 6!)
  for (let ty = 14.0; ty <= 42.0; ty += 4.2) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(16.85, 16.85, 1.65, 20), winMat);
    ring.position.set(0, ty, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(16.7, 16.7, 0.55, 20), lightBandMat);
    band.position.set(0, ty + 1.2, 0);
    g.add(ring, band);
  }
  // Stepped cylindrical rooftop crown
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 16.4, 4.5, 20), lightBandMat);
  crown.position.set(0, 49.5, 0);
  g.add(crown);

  // Crisp glowing white podium fascia with bold red "namco" lettering facing approaching racers!
  const namcoCv = document.createElement('canvas');
  namcoCv.width = 512; namcoCv.height = 192;
  const nc = namcoCv.getContext('2d');
  nc.fillStyle = '#f8fafc';
  nc.fillRect(0, 0, 512, 192);
  nc.fillStyle = '#e5222a';
  nc.font = '900 108px "Trebuchet MS", Arial, sans-serif';
  nc.textAlign = 'center';
  nc.textBaseline = 'middle';
  nc.fillText('namco', 256, 98);
  const namcoTex = new THREE.CanvasTexture(namcoCv);
  if (THREE.SRGBColorSpace) namcoTex.colorSpace = THREE.SRGBColorSpace;
  namcoTex.needsUpdate = true;
  markShared(namcoTex);
  const namcoMat = new THREE.MeshBasicMaterial({ map: namcoTex });

  // Wrap-around glowing white podium + bold red namco signboard on road-facing side
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(17.1, 17.1, 11.0, 20), markShared(new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.42 })));
  podium.position.set(0, 5.5, 0);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(16.5, 5.8, 1.2), [
    darkMat, darkMat, darkMat, darkMat, namcoMat, namcoMat,
  ]);
  sign.position.set(0, 12.2, 16.4);
  g.add(podium, sign);

  void textures;
  return g;
}

// ==================== HONG KONG WEST / LANTAU EXPRESS LANDMARKS ====================
function makeHkBannerCanvasTex(THREE, titleZh, titleEn, bgHex = '#0c5c36', fgHex = '#f8fafc', accentHex = '#f6c445', w = 1024, h = 192) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fgHex;
  if (titleZh && titleEn) {
    ctx.font = '800 58px "Noto Sans TC", "PingFang HK", "Microsoft JhengHei", sans-serif';
    ctx.fillText(titleZh, w / 2, h * 0.38, w - 48);
    ctx.font = '700 36px "Barlow Semi Condensed", Arial, sans-serif';
    ctx.fillStyle = accentHex;
    ctx.fillText(titleEn, w / 2, h * 0.74, w - 48);
  } else {
    ctx.font = '800 54px "Barlow Semi Condensed", Arial, sans-serif';
    ctx.fillText(titleEn || titleZh, w / 2, h * 0.52, w - 48);
  }
  const tex = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  markShared(tex);
  return tex;
}

/**
 * 1. Hong Kong International Airport (Chek Lap Kok) — Norman Foster Terminal 1
 *    (6 silver metallic barrel-vault roof bays with Y-truss ribs over glazed curtain-wall hall + departures canopy),
 *    87m cylindrical white/silver ATC Control Tower positioned cleanly for approaching highway view,
 *    and 2 detailed widebody jetliners! Built facing +X (length along Z) for yawAdd = 0 on left side of road.
 */
export function createHkAirportTerminal(THREE, textures) {
  const g = new THREE.Group();
  const silverRoofMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd0d8e2, metalness: 0.64, roughness: 0.26 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x596878, metalness: 0.62, roughness: 0.34 }));
  const whiteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xedf2f7, roughness: 0.36, metalness: 0.14 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1b2534, roughness: 0.46 }));
  const beaconMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff3b2f }));

  // Procedural glazed airport curtain-wall mullion texture (no flat pastel box!)
  const gCv = document.createElement('canvas');
  gCv.width = 512; gCv.height = 256;
  const gc = gCv.getContext('2d');
  const grad = gc.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#5a94c8');
  grad.addColorStop(0.55, '#86bce4');
  grad.addColorStop(0.62, '#d8d4c8');
  grad.addColorStop(1, '#ffe4a8');
  gc.fillStyle = grad;
  gc.fillRect(0, 0, 512, 256);
  // Crisp structural glass mullions & departure hall interior ceiling grids
  gc.fillStyle = 'rgba(28,44,64,0.68)';
  for (let x = 0; x < 512; x += 32) gc.fillRect(x, 0, 3, 256);
  for (let y = 0; y < 256; y += 42) gc.fillRect(0, y, 512, 3);
  gc.fillStyle = 'rgba(255,244,210,0.42)';
  for (let x = 8; x < 512; x += 64) gc.fillRect(x, 166, 46, 54);
  const curtainTex = new THREE.CanvasTexture(gCv);
  curtainTex.wrapS = THREE.RepeatWrapping;
  curtainTex.wrapT = THREE.ClampToEdgeWrapping;
  curtainTex.repeat.set(4, 1);
  if (THREE.SRGBColorSpace) curtainTex.colorSpace = THREE.SRGBColorSpace;
  curtainTex.needsUpdate = true;
  markShared(curtainTex);

  const glassWallMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: curtainTex,
    emissive: 0x3b6f9c,
    emissiveIntensity: 0.36,
    metalness: 0.42,
    roughness: 0.18,
  }));
  const glassCabMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x8ad0ff, emissive: 0x3888cc, emissiveIntensity: 0.62, metalness: 0.55, roughness: 0.12,
  }));

  // Clean apron slab strictly confined to the left airport reclamation (x = -44..+14, never reaching the highway!)
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(58, 1.4, 146),
    markShared(new THREE.MeshStandardMaterial({ color: 0x525a66, roughness: 0.88 }))
  );
  apron.position.set(-15, 0.0, 0);
  g.add(apron);

  // Terminal 1 glazed departures hall facing the highway (+X)
  const hall = new THREE.Mesh(new THREE.BoxGeometry(26, 15.5, 118), glassWallMat);
  hall.position.set(-6, 8.2, 0);
  g.add(hall);

  // Concrete departures viaduct fascia & lower dark arrival bays along +X face
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 119), whiteMat);
  fascia.position.set(7.6, 7.6, 0);
  g.add(fascia);

  // 6 signature Norman Foster silver metallic barrel-vault roof bays with exposed truss arches!
  for (let i = 0; i < 6; i++) {
    const bz = -47.5 + i * 19.0;
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 36, 14, 1, false, 0, Math.PI), silverRoofMat);
    vault.rotation.z = Math.PI * 0.5;
    vault.rotation.y = Math.PI * 0.5;
    vault.scale.set(1.0, 0.48, 1.0);
    vault.position.set(-5, 16.0, bz);
    g.add(vault);
    // Steel skylight valley gutter rib + exterior structural columns
    const rib = new THREE.Mesh(new THREE.BoxGeometry(37.5, 0.72, 1.1), steelMat);
    rib.position.set(-5, 15.8, bz + 9.5);
    g.add(rib);
    for (const cx of [-18, 9.6]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 15.6, 6), whiteMat);
      col.position.set(cx, 7.8, bz);
      g.add(col);
    }
  }

  // Cantilevered departures drop-off canopy facing highway (+X) + crisp airport signage
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.78, 96), silverRoofMat);
  canopy.position.set(10.8, 9.6, 0);
  g.add(canopy);
  const signTex = makeHkBannerCanvasTex(THREE, '香港國際機場 · 一號客運大樓', "HONG KONG INT'L AIRPORT · TERMINAL 1", '#0e3564', '#f8fafc', '#5ce1ff', 1024, 160);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.8, 34), [
    signMat, signMat, darkMat, darkMat, darkMat, darkMat,
  ]);
  signBoard.position.set(14.8, 11.8, 0);
  g.add(signBoard);

  // Iconic 87m-scale HKIA ATC Control Tower positioned at the south-east corner so approaching drivers see it towering!
  const twrX = -8;
  const twrZ = 48;
  const twrBase = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.6, 10, 12), whiteMat);
  twrBase.position.set(twrX, 5, twrZ);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 56, 14), whiteMat);
  stalk.position.set(twrX, 34, twrZ);
  // Signature vertical dark-glass elevator spine on ATC stalk
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.6, 52, 7.4), darkMat);
  spine.position.set(twrX, 34, twrZ);
  const flare = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 3.8, 8.8, 14), silverRoofMat);
  flare.position.set(twrX, 64.5, twrZ);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 7.4, 5.6, 14), darkMat);
  cab.position.set(twrX, 71.0, twrZ);
  const cabGlow = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 7.8, 2.8, 14), glassCabMat);
  cabGlow.position.set(twrX, 71.2, twrZ);
  const roofCap = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 9.2, 2.6, 14), silverRoofMat);
  roofCap.position.set(twrX, 74.8, twrZ);
  const radar = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), whiteMat);
  radar.position.set(twrX, 78.2, twrZ);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 11, 6), steelMat);
  mast.position.set(twrX, 84.5, twrZ);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 5), beaconMat);
  beacon.position.set(twrX, 90.4, twrZ);
  g.add(twrBase, stalk, spine, flare, cab, cabGlow, roofCap, radar, mast, beacon);

  // 2 detailed widebody jetliners parked at Terminal 1 airbridges (Cathay Pacific teal & HK Airlines crimson tails!)
  for (const [px, pz, tailCol] of [[-32, 16, 0x0b6b61], [-32, -28, 0xc81e24]]) {
    const jet = new THREE.Group();
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.65, 24, 10), whiteMat);
    fus.rotation.x = Math.PI * 0.5;
    fus.position.set(0, 3.2, 0);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.72, 10, 8), whiteMat);
    nose.position.set(0, 3.2, -12);
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 1.4), darkMat);
    cockpit.position.set(0, 3.85, -11.8);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(23, 0.36, 4.0), silverRoofMat);
    wing.position.set(0, 2.8, -0.8);
    for (const ex of [-5.2, 5.2]) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 3.0, 8), steelMat);
      eng.rotation.x = Math.PI * 0.5;
      eng.position.set(ex, 2.1, -2.4);
      jet.add(eng);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 5.8, 4.4), markShared(new THREE.MeshStandardMaterial({ color: tailCol, roughness: 0.34 })));
    tail.position.set(0, 5.8, 10.0);
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.28, 2.2), silverRoofMat);
    hTail.position.set(0, 3.6, 10.6);
    jet.add(fus, nose, cockpit, wing, tail, hTail);
    jet.position.set(px, 0.7, pz);
    jet.rotation.y = Math.PI * 0.44;
    g.add(jet);
  }
  void textures;
  return g;
}

/**
 * 2. Ngong Ping 360 Cable Car — engineered steel lattice pylons climbing the Lantau hillside (+X),
 *    cross-arms properly perpendicular (along Z) with sheave wheel banks at z = ±4.6,
 *    taut catenary steel cables passing directly over the sheaves, and 6 clamped Crystal/Standard gondolas!
 */
export function createNgongPing360(THREE, textures) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc2cdd8, metalness: 0.60, roughness: 0.34 }));
  const darkSteelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x323e4c, metalness: 0.56, roughness: 0.44 }));
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.78 }));
  const glassMat = markShared(new THREE.MeshStandardMaterial({ color: 0x8edaff, emissive: 0x266da8, emissiveIntensity: 0.42, roughness: 0.12, metalness: 0.35 }));
  const gondolaCols = [0xdc2626, 0x1680c8, 0xf4f7fa, 0xf2a81e, 0x1c9a68, 0xb82458];

  // Engineered steel lattice pylon climbing +X, with cross-arm & pulley sheave banks aligned along Z (z = ±4.6)!
  const buildPylon = (x, baseY, h) => {
    const p = new THREE.Group();
    // Deep concrete pier footing extending -18m into the green hillside so nothing ever floats!
    const foot = new THREE.Mesh(new THREE.BoxGeometry(4.4, 20.0, 6.2), concMat);
    foot.position.set(0, -9.0, 0);
    p.add(foot);
    // 4-leg tapered steel lattice A-frame tower
    for (const lx of [-1.25, 1.25]) {
      for (const lz of [-1.6, 1.6]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, h, 6), steelMat);
        leg.position.set(lx * 0.8, h * 0.5, lz * 0.78);
        leg.rotation.z = lx > 0 ? 0.045 : -0.045;
        leg.rotation.x = lz > 0 ? -0.055 : 0.055;
        p.add(leg);
      }
    }
    // Horizontal & diagonal lattice bracing rings
    for (const frac of [0.25, 0.52, 0.78, 0.94]) {
      const y = h * frac;
      const wZ = 3.2 - frac * 1.1;
      const wX = 2.4 - frac * 0.6;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(wX, 0.32, wZ), steelMat);
      b1.position.set(0, y, 0);
      p.add(b1);
    }
    // Top cross-arm beam running PERPENDICULAR to the cable span (along Z, width 11.4m!)
    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 11.4), steelMat);
    crossArm.position.set(0, h, 0);
    p.add(crossArm);
    // Maintenance catwalk + dual multi-wheel sheave banks positioned EXACTLY at z = ±4.6!
    for (const sz of [-4.6, 4.6]) {
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.9, 0.72), darkSteelMat);
      saddle.position.set(0, h + 0.55, sz);
      p.add(saddle);
      // 4 visible grooved pulley wheels along X supporting the haulage cable
      for (const wx of [-1.65, -0.55, 0.55, 1.65]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 10), steelMat);
        wheel.rotation.x = Math.PI * 0.5;
        wheel.position.set(wx, h + 0.85, sz);
        p.add(wheel);
      }
    }
    p.position.set(x, baseY, 0);
    return p;
  };

  // Lower Tung Chung Angle Station + 3 ascending hillside pylons (following +X hillside slope cleanly)
  const station = new THREE.Group();
  const stBase = new THREE.Mesh(new THREE.BoxGeometry(14, 20, 14), concMat);
  stBase.position.set(-22, -6, 0);
  const stHall = new THREE.Mesh(new THREE.BoxGeometry(13.2, 6.2, 13.6), glassMat);
  stHall.position.set(-22, 7.0, 0);
  const stRoof = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.2, 15.8), steelMat);
  stRoof.position.set(-22, 10.6, 0);
  station.add(stBase, stHall, stRoof);
  g.add(station);

  const pylonSpecs = [
    { x: -12, baseY: -1.0, h: 16.0 }, // sheave top y = 16.0
    { x: 18, baseY: 8.5, h: 21.0 },   // sheave top y = 30.5
    { x: 52, baseY: 18.5, h: 26.0 },  // sheave top y = 45.5
  ];
  for (const ps of pylonSpecs) {
    g.add(buildPylon(ps.x, ps.baseY, ps.h));
  }

  // Cable anchor points sitting EXACTLY atop each pylon's sheave wheel groove (y = baseY + h + 1.05, z = ±4.6)
  const spanPts = [
    new THREE.Vector3(-22, 9.8, 0),
    ...pylonSpecs.map((ps) => new THREE.Vector3(ps.x, ps.baseY + ps.h + 1.05, 0)),
  ];

  // Helper returning exact point on catenary-sagged cable span so every gondola grip sits dead-on the cable!
  const sampleCable = (spanIdx, t, cz) => {
    const a = spanPts[spanIdx];
    const b = spanPts[spanIdx + 1];
    const p = a.clone().lerp(b, t);
    const sag = Math.min(2.2, a.distanceTo(b) * 0.048) * 4 * t * (1 - t);
    p.y -= sag;
    p.z = cz;
    return p;
  };

  // Dual continuous steel haulage + track cables (TubeGeometry over catenary curves, z = ±4.6)
  for (const cz of [-4.6, 4.6]) {
    for (let s = 0; s < spanPts.length - 1; s++) {
      const cPts = [];
      for (let k = 0; k <= 10; k++) {
        cPts.push(sampleCable(s, k / 10, cz));
      }
      const curve = new THREE.CatmullRomCurve3(cPts);
      const cableGeo = new THREE.TubeGeometry(curve, 16, 0.13, 5, false);
      g.add(new THREE.Mesh(cableGeo, darkSteelMat));
    }
  }

  // 6 detailed Ngong Ping 360 gondolas clamped directly onto the catenary cables!
  const cabinStops = [
    { s: 0, t: 0.52, z: -4.6, col: 0 },
    { s: 1, t: 0.28, z: -4.6, col: 1 },
    { s: 1, t: 0.72, z: 4.6, col: 2 },
    { s: 2, t: 0.24, z: -4.6, col: 3 },
    { s: 2, t: 0.56, z: 4.6, col: 4 },
    { s: 2, t: 0.84, z: -4.6, col: 5 },
  ];
  for (const cs of cabinStops) {
    const pos = sampleCable(cs.s, cs.t, cs.z);
    const cab = new THREE.Group();
    // Top cable carriage grip roller clamped directly around the cable (y = 0)
    const grip = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 0.46), darkSteelMat);
    // Curved steel hanger arm
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 2.35, 6), steelMat);
    arm.position.y = -1.2;
    // Cabin roof pod + body + wrap-around panoramic windows + bottom frame
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 2.0), darkSteelMat);
    cap.position.y = -2.35;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 2.45, 2.35),
      markShared(new THREE.MeshStandardMaterial({ color: gondolaCols[cs.col], roughness: 0.26, metalness: 0.24 }))
    );
    body.position.y = -3.55;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.15, 2.46), glassMat);
    win.position.y = -3.25;
    cab.add(grip, arm, cap, body, win);
    cab.position.copy(pos);
    g.add(cab);
  }

  // Solid architectural granite-clad Ngong Ping 360 landmark monument embedded cleanly into the slope (zero floating box!)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12.0, 12.6), concMat);
  plinth.position.set(-14, -1.5, 0);
  const npTex = makeHkBannerCanvasTex(THREE, '昂坪 360 纜車', 'NGONG PING 360 CABLE CAR', '#103b6e', '#ffffff', '#ffd454', 768, 192);
  const npMat = new THREE.MeshBasicMaterial({ map: npTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.8, 12.2), [npMat, npMat, darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat]);
  sign.position.set(-14, 5.6, 0);
  g.add(plinth, sign);

  void textures;
  return g;
}

/**
 * 3. Po Lin Monastery (寶蓮禪寺) — grounded hillside stone terrace (-26m retaining foundation!),
 *    vermilion ceremonial Pailou archway with bilingual plaque, and ornate Grand Hall with upturned golden roofs!
 *    Built facing -X (toward highway on right side).
 */
export function createPoLinMonastery(THREE, textures) {
  const g = new THREE.Group();
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd6d0c4, roughness: 0.82 }));
  const retainMat = markShared(new THREE.MeshStandardMaterial({ color: 0x7d7a72, roughness: 0.90 }));
  const marbleMat = markShared(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.46 }));
  const redMat = markShared(new THREE.MeshStandardMaterial({ color: 0xa4201e, roughness: 0.46 }));
  const goldRoofMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xe8ac24, metalness: 0.36, roughness: 0.26, emissive: 0x422800, emissiveIntensity: 0.34,
  }));
  const darkWoodMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72 }));
  const lanternMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffd268 }));
  const foliageMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2d6432, roughness: 0.86 }));

  // Deep hillside stone retaining wall foundation (-26m down into the Lantau slope so it NEVER floats!)
  const retainingWall = new THREE.Mesh(new THREE.BoxGeometry(44, 28.0, 58), retainMat);
  retainingWall.position.set(8, -11.2, 0);
  g.add(retainingWall);
  // Crisp white granite courtyard slab & carved balustrade on top
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(45, 2.2, 59), stoneMat);
  terrace.position.set(8, 3.6, 0);
  g.add(terrace);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 57), marbleMat);
  rail.position.set(-13.8, 5.4, 0);
  g.add(rail);
  for (let rz = -26; rz <= 26; rz += 6.5) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), marbleMat);
    post.position.set(-13.8, 5.8, rz);
    g.add(post);
  }

  // Ceremonial 3-bay Vermilion & Gold Pailou Archway with bilingual "寶蓮禪寺" plaque facing road (-X)
  for (const pz of [-9.5, -3.5, 3.5, 9.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 13.0, 8), redMat);
    col.position.set(-11.5, 11.2, pz);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.6), marbleMat);
    plinth.position.set(-11.5, 5.4, pz);
    g.add(col, plinth);
  }
  const pBeam = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 21.5), redMat);
  pBeam.position.set(-11.5, 16.0, 0);
  const pRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 24.5), goldRoofMat);
  pRoof.position.set(-11.5, 17.6, 0);
  const pMidRoof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 12.2), goldRoofMat);
  pMidRoof.position.set(-11.5, 19.6, 0);
  const plTex = makeHkBannerCanvasTex(THREE, '寶蓮禪寺', 'PO LIN MONASTERY', '#781414', '#ffe07a', '#ffffff', 512, 144);
  const plMat = new THREE.MeshBasicMaterial({ map: plTex });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.3, 7.6), [plMat, plMat, redMat, redMat, redMat, redMat]);
  plaque.position.set(-12.4, 15.8, 0);
  g.add(pBeam, pRoof, pMidRoof, plaque);

  // Bronze courtyard incense cauldron (香爐)
  const urn = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.3, 2.6, 10), markShared(new THREE.MeshStandardMaterial({ color: 0x5c4b2e, metalness: 0.65, roughness: 0.35 })));
  urn.position.set(-5.8, 6.0, 0);
  g.add(urn);

  // Ornate Grand Hall of Ten Thousand Buddhas (double-tier upturned golden glazed hip roofs!)
  const hallPlinth = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 38), marbleMat);
  hallPlinth.position.set(10, 5.6, 0);
  const hallBase = new THREE.Mesh(new THREE.BoxGeometry(24, 10.8, 34), redMat);
  hallBase.position.set(10, 12.0, 0);
  g.add(hallPlinth, hallBase);
  // Front lattice doors & colonnade facing -X
  for (const pz of [-13.2, -8.0, -2.8, 2.8, 8.0, 13.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 10.8, 8), redMat);
    col.position.set(-2.6, 12.0, pz);
    g.add(col);
  }
  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.6, 12.0), markShared(new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xc47a18, emissiveIntensity: 0.65, roughness: 0.35 })));
  doorGlow.position.set(-2.15, 9.6, 0);
  g.add(doorGlow);

  // Sweeping double-tier golden imperial roofs with prominent corner upturned eaves
  const lowerEave = new THREE.Mesh(new THREE.BoxGeometry(30.5, 1.1, 41.5), goldRoofMat);
  lowerEave.position.set(10, 17.5, 0);
  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(25.5, 5.8, 4), goldRoofMat);
  lowerRoof.rotation.y = Math.PI * 0.25;
  lowerRoof.scale.set(0.86, 1.0, 1.32);
  lowerRoof.position.set(10, 20.6, 0);
  const upperHall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.4, 23), redMat);
  upperHall.position.set(10, 24.0, 0);
  const upperEave = new THREE.Mesh(new THREE.BoxGeometry(22.5, 1.0, 31.0), goldRoofMat);
  upperEave.position.set(10, 27.2, 0);
  const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(19.0, 6.8, 4), goldRoofMat);
  upperRoof.rotation.y = Math.PI * 0.25;
  upperRoof.scale.set(0.84, 1.0, 1.26);
  upperRoof.position.set(10, 30.8, 0);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 17.2), goldRoofMat);
  ridge.position.set(10, 34.4, 0);
  g.add(lowerEave, lowerRoof, upperHall, upperEave, upperRoof, ridge);

  // Warm courtyard lanterns & flanking cypress trees
  for (const lz of [-18, -11, 11, 18]) {
    if (Math.abs(lz) < 15) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 4.4, 6), darkWoodMat);
      post.position.set(-7.2, 6.8, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), lanternMat);
      bulb.position.set(-7.2, 9.2, lz);
      g.add(post, bulb);
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.0, 6), darkWoodMat);
      trunk.position.set(-6.0, 7.0, lz);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(3.4, 9.5, 7), foliageMat);
      crown.position.set(-6.0, 13.0, lz);
      g.add(trunk, crown);
    }
  }

  void textures;
  return g;
}

/**
 * 4. Tian Tan Buddha (天壇大佛) — monumental 34m-scale sculpted weathered-patina bronze seated Shakyamuni Buddha
 *    with recognizable serene face, hair curls & ushnisha, Abhaya Mudra raised right palm, draped kasaya robes,
 *    36-petal lotus throne, 3-tier octagonal Altar of Heaven with Offering Devas, and 268-step ceremonial staircase!
 *    Built facing -X (toward the highway on the right side).
 */
export function createTianTanBuddha(THREE, textures) {
  const g = new THREE.Group();
  // Weathered Lantau bronze patina (bright enough to show sculpted folds & facial features cleanly against the sky!)
  const bronzeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x4b6359, metalness: 0.62, roughness: 0.36, emissive: 0x1c2b24, emissiveIntensity: 0.32,
  }));
  const faceBronzeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x5c7266, metalness: 0.56, roughness: 0.34, emissive: 0x26362c, emissiveIntensity: 0.36,
  }));
  const darkHairMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x293530, metalness: 0.58, roughness: 0.46,
  }));
  const warmBronzeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x7b6a48, metalness: 0.66, roughness: 0.32, emissive: 0x2c2210, emissiveIntensity: 0.25,
  }));
  const goldAccentMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xdca840, metalness: 0.72, roughness: 0.26, emissive: 0x4a3208, emissiveIntensity: 0.35,
  }));
  const graniteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.78 }));
  const railMat = markShared(new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.54 }));
  const hillMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b6e3a, roughness: 0.92 }));

  // Deep green Mount Muk Yue peak plinth embedded -28m into the mountain slope
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(28, 58, 36, 14), hillMat);
  hill.position.set(0, -8.5, 0);
  g.add(hill);

  // Sweeping 268-step white granite ceremonial staircase descending toward the highway (-X)
  const stairLen = 46;
  const stair = new THREE.Mesh(new THREE.BoxGeometry(stairLen, 3.0, 9.2), graniteMat);
  stair.rotation.z = 0.42;
  stair.position.set(-30, 0.8, 0);
  g.add(stair);
  // Visible stair step ridges & white marble balustrades
  for (const sz of [-4.7, 4.7]) {
    const stairRail = new THREE.Mesh(new THREE.BoxGeometry(stairLen, 1.5, 0.6), railMat);
    stairRail.rotation.z = 0.42;
    stairRail.position.set(-30, 2.5, sz);
    g.add(stairRail);
  }
  // Mid-stair ceremonial granite landing
  const landing = new THREE.Mesh(new THREE.BoxGeometry(8.0, 4.5, 11.0), graniteMat);
  landing.position.set(-29, 0.6, 0);
  g.add(landing);

  // 3-tier octagonal Altar of Heaven (天壇) terrace with carved balustrades
  for (let tier = 0; tier < 3; tier++) {
    const r = 22.0 - tier * 3.8;
    const h = 3.4;
    const oct = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.9, h, 8), graniteMat);
    oct.position.set(0, 10.6 + tier * 3.2, 0);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.18, r + 0.18, 1.0, 8, 1, true), railMat);
    rim.position.set(0, 12.5 + tier * 3.2, 0);
    g.add(oct, rim);
  }
  // 6 bronze Offering Devas (六天母獻供) arranged gracefully around the front of the middle terrace!
  for (const ang of [-1.25, -0.78, -0.32, 0.32, 0.78, 1.25]) {
    const r = 16.5;
    const dx = -Math.cos(ang) * r;
    const dz = Math.sin(ang) * r;
    const deva = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 3.6, 7), warmBronzeMat);
    deva.position.set(dx, 17.2, dz);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.52, 7, 6), warmBronzeMat);
    dHead.position.set(dx, 19.3, dz);
    g.add(deva, dHead);
  }

  // Sculpted circular 3-tier bronze Lotus Throne (蓮花寶座) with upturned & downturned petals
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 11.2, 4.8, 16), warmBronzeMat);
  pedBase.position.set(0, 21.0, 0);
  const lotusCup = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 8.6, 4.4, 16), bronzeMat);
  lotusCup.position.set(0, 25.0, 0);
  g.add(pedBase, lotusCup);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const upPetal = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.8, 4), warmBronzeMat);
    upPetal.rotation.z = Math.cos(a) * 0.42;
    upPetal.rotation.x = Math.sin(a) * 0.42;
    upPetal.position.set(Math.sin(a) * 10.2, 25.4, Math.cos(a) * 10.2);
    const dnPetal = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 4), bronzeMat);
    dnPetal.rotation.z = Math.PI - Math.cos(a) * 0.48;
    dnPetal.rotation.x = -Math.sin(a) * 0.48;
    dnPetal.position.set(Math.sin(a) * 10.5, 22.8, Math.cos(a) * 10.5);
    g.add(upPetal, dnPetal);
  }

  // Monumental seated Shakyamuni Buddha facing squarely toward -X (road / approaching player)!
  const buddha = new THREE.Group();

  // 1. Broad crossed lotus-pose legs (wide horizontal triangular base — iconic Buddha silhouette!)
  const legCore = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 11.8, 5.6, 16), bronzeMat);
  legCore.scale.set(0.76, 1.0, 1.24);
  legCore.position.set(0.4, 29.5, 0);
  buddha.add(legCore);
  for (const kz of [-9.4, 9.4]) {
    const knee = new THREE.Mesh(new THREE.SphereGeometry(4.4, 12, 10), bronzeMat);
    knee.scale.set(1.15, 0.72, 1.05);
    knee.position.set(-2.2, 29.2, kz);
    buddha.add(knee);
  }
  // Draped front robe apron cascading smoothly over crossed ankles
  const robeFold = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 14.5), faceBronzeMat);
  robeFold.rotation.z = 0.24;
  robeFold.position.set(-5.8, 28.8, 0);
  buddha.add(robeFold);

  // 2. Sculpted seated torso, broad shoulders & diagonal kasaya monastic sash
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 7.4, 7.2, 14), bronzeMat);
  waist.scale.set(0.76, 1.0, 1.18);
  waist.position.set(0.6, 35.4, 0);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5.8, 7.6, 14), faceBronzeMat);
  chest.scale.set(0.76, 1.0, 1.24);
  chest.position.set(0.3, 41.8, 0);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.95, 8, 16), bronzeMat);
  sash.rotation.y = Math.PI * 0.5;
  sash.rotation.x = 0.62;
  sash.scale.set(1.12, 1.0, 0.78);
  sash.position.set(-0.2, 41.0, 0.6);
  // Subtle golden chest emblem (卍) facing -X
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.7, 1.7), goldAccentMat);
  emblem.rotation.x = Math.PI * 0.25;
  emblem.position.set(-4.85, 42.4, 0);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(7.2, 14, 10), bronzeMat);
  shoulders.scale.set(0.66, 0.54, 1.38);
  shoulders.position.set(0.4, 45.2, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.0, 3.2, 12), faceBronzeMat);
  neck.position.set(0.1, 48.2, 0);
  buddha.add(waist, chest, sash, emblem, shoulders, neck);

  // 3. Detailed serene Buddha head facing -X (brow, eyes, nose, gentle smile, long earlobes, hair curls & ushnisha!)
  const head = new THREE.Mesh(new THREE.SphereGeometry(4.3, 14, 12), faceBronzeMat);
  head.scale.set(0.95, 1.12, 0.96);
  head.position.set(-0.2, 52.6, 0);
  // Textured snail-shell hair cap + iconic ushnisha crown mound
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(4.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), darkHairMat);
  hairCap.scale.set(0.96, 1.08, 0.98);
  hairCap.position.set(0.25, 53.0, 0);
  const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(2.05, 12, 8), darkHairMat);
  ushnisha.scale.set(1.0, 0.85, 1.0);
  ushnisha.position.set(0.1, 57.6, 0);
  // Facial features clearly facing -X (toward highway & approaching player!)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 6), faceBronzeMat);
  nose.rotation.z = Math.PI * 0.45;
  nose.position.set(-4.3, 52.4, 0);
  const urna = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), goldAccentMat);
  urna.position.set(-4.15, 53.65, 0);
  for (const ez of [-1.45, 1.45]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.24, 1.55), darkHairMat);
    brow.position.set(-4.05, 53.6, ez);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.25), darkHairMat);
    eye.position.set(-4.12, 52.95, ez);
    buddha.add(brow, eye);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.28, 1.5), bronzeMat);
  mouth.position.set(-4.12, 51.05, 0);
  // Long pendulous traditional Buddha earlobes (耳垂) on ±Z sides
  for (const ez of [-4.25, 4.25]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.8, 8), faceBronzeMat);
    ear.position.set(-0.2, 51.6, ez);
    buddha.add(ear);
  }
  // Warm golden back-glow halo behind head
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(6.8, 0.30, 8, 24),
    markShared(new THREE.MeshBasicMaterial({ color: 0xffd67a, transparent: true, opacity: 0.55 }))
  );
  halo.rotation.y = Math.PI * 0.5;
  halo.position.set(3.2, 53.0, 0);
  buddha.add(head, hairCap, ushnisha, nose, urna, mouth, halo);

  // 4. Right Arm raised in iconic Abhaya Mudra (open blessing palm facing -X!)
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 7.6, 10), bronzeMat);
  rUpper.rotation.x = 0.24;
  rUpper.rotation.z = -0.25;
  rUpper.position.set(-0.8, 41.4, -8.8);
  const rForearm = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.60, 6.2, 10), faceBronzeMat);
  rForearm.rotation.z = 0.42;
  rForearm.position.set(-4.0, 41.8, -8.4);
  const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.6, 2.6), faceBronzeMat);
  rPalm.position.set(-5.8, 44.6, -7.8);
  const rThumb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.72), faceBronzeMat);
  rThumb.rotation.x = 0.55;
  rThumb.position.set(-5.8, 43.8, -6.2);
  buddha.add(rUpper, rForearm, rPalm, rThumb);

  // 5. Left Arm resting gracefully on left knee in Varada Mudra (open palm facing up)
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 8.8, 10), bronzeMat);
  lUpper.rotation.x = -0.18;
  lUpper.rotation.z = 0.22;
  lUpper.position.set(-0.6, 40.2, 8.8);
  const lForearm = new THREE.Mesh(new THREE.CylinderGeometry(1.30, 1.55, 6.8, 10), faceBronzeMat);
  lForearm.rotation.z = 1.15;
  lForearm.position.set(-3.4, 34.4, 8.6);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 2.2), faceBronzeMat);
  lHand.position.set(-6.4, 33.2, 8.0);
  buddha.add(lUpper, lForearm, lHand);

  g.add(buddha);
  void textures;
  return g;
}

/**
 * 5. Tsing Ma Bridge Twin H-Frame Portal Tower (206m-scale light concrete-grey pylon straddling highway)
 */
export function createTsingMaTower(THREE, textures) {
  const g = new THREE.Group();
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc8cfd6, roughness: 0.62, metalness: 0.14 }));
  const saddleMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4b5662, metalness: 0.62, roughness: 0.36 }));
  const beaconMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
  const floodMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfff0c8 }));

  // Towering twin concrete legs straddling the double-deck bridge (x = ±16.5, rising to y = 112, plunging down to -42)
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(5.6, 154, 7.4), concMat);
    leg.position.set(sx * 16.5, 35, 0);
    g.add(leg);
    // Top steel cable saddle housing
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.8, 9.6), saddleMat);
    saddle.position.set(sx * 16.5, 113.5, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 6), beaconMat);
    beacon.position.set(sx * 16.5, 116.8, 0);
    g.add(saddle, beacon);
    // Concrete caisson marine pier cap at waterline below road deck
    const foot = new THREE.Mesh(new THREE.BoxGeometry(9.6, 16, 14.5), concMat);
    foot.position.set(sx * 16.5, -34, 0);
    g.add(foot);
  }
  // 4 signature recessed horizontal portal cross-beams bracing the Tsing Ma tower
  for (const by of [24, 54, 82, 108]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(30.0, 5.2, 5.4), concMat);
    beam.position.set(0, by, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.35, 0.35), floodMat);
    lamp.position.set(0, by - 2.65, 2.8);
    g.add(beam, lamp);
  }
  void textures;
  return g;
}

/**
 * 6. Modern Hong Kong Concrete Tunnel Portal (Cheung Tsing Tunnel West & East portals)
 */
export function createHkModernPortal(THREE, textures, titleZh, titleEn, routeNum = '3', spanWidth = 30) {
  const g = new THREE.Group();
  const halfW = spanWidth * 0.5;
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc8ced6, roughness: 0.72 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.74 }));
  const ledWhite = markShared(new THREE.MeshBasicMaterial({ color: 0xf4faff }));
  const greenSig = markShared(new THREE.MeshBasicMaterial({ color: 0x22e068 }));

  const signTex = makeHkBannerCanvasTex(THREE, titleZh, `${titleEn}  ·  ROUTE ${routeNum}`, '#0a6c3a', '#f8fafc', '#fde047', 1024, 160);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 7.0, 3.8, 3.2), [
    concMat, concMat, concMat, concMat, signMat, signMat,
  ]);
  lintel.position.set(0, 11.4, 0);
  g.add(lintel);

  for (const sx of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 24.0, 3.8), concMat);
    pier.position.set(sx * (halfW + 2.0), 1.0, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 18.0, 18.0), concMat);
    wing.position.set(sx * (halfW + 1.2), -1.0, -9.0);
    g.add(pier, wing);
  }
  // Louvred sun-baffle ribs & overhead green lane-arrow matrices
  for (let i = 0; i < 4; i++) {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.2, 0.7, 1.0), concMat);
    baffle.position.set(0, 10.6 - i * 0.45, -3.5 - i * 3.8);
    g.add(baffle);
  }
  for (const lx of [-6.4, -2.15, 2.15, 6.4]) {
    const sigBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.45), darkMat);
    sigBox.position.set(lx, 9.0, 1.75);
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), greenSig);
    arrow.position.set(lx, 9.0, 2.0);
    g.add(sigBox, arrow);
  }
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(spanWidth - 2.0, 0.25, 0.3), ledWhite);
  topLed.position.set(0, 9.65, 1.65);
  g.add(topLed);

  void textures;
  return g;
}

/**
 * 7. Stonecutters Bridge (昂船洲大橋) — iconic distant single-pylon twin-deck cable-stayed bridge!
 */
export function createStonecuttersBridge(THREE, textures) {
  const g = new THREE.Group();
  const concMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd4dbe2, roughness: 0.56 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6edf4, metalness: 0.65, roughness: 0.24 }));
  const cableMat = markShared(new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.78 }));
  const tipGlow = markShared(new THREE.MeshBasicMaterial({ color: 0xffd278 }));

  // Slender 298m-scale tapered cylindrical concrete + stainless-steel upper pylon
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 92, 12), concMat);
  lower.position.set(0, 46, 0);
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 3.2, 42, 12), steelMat);
  upper.position.set(0, 113, 0);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.0, 8, 10), tipGlow);
  cap.position.set(0, 138, 0);
  g.add(lower, upper, cap);

  // Twin parallel elevated bridge decks sweeping lengthwise along Z
  for (const dx of [-6.5, 6.5]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.2, 240), concMat);
    deck.position.set(dx, 26, 0);
    g.add(deck);
    // Sweeping fan of white stay cables anchored to the upper stainless tower
    for (let k = 1; k <= 7; k++) {
      const zOff = k * 14.5;
      const topY = 92 + k * 4.5;
      for (const sz of [-1, 1]) {
        const a = new THREE.Vector3(0, topY, 0);
        const b = new THREE.Vector3(dx, 26.8, sz * zOff);
        const mid = a.clone().lerp(b, 0.5);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, a.distanceTo(b), 4), cableMat);
        cable.position.copy(mid);
        cable.lookAt(b);
        cable.rotateX(Math.PI * 0.5);
        g.add(cable);
      }
    }
  }
  void textures;
  return g;
}

/**
 * 8. Kwai Chung Container Terminal Yard — multi-tier colorful 40ft container stacks & tall port floodlight masts
 */
export function createContainerYardCluster(THREE, textures, seed = 0) {
  const g = new THREE.Group();
  const palette = [0x1c5ea8, 0xb82424, 0x1c7e4c, 0xdedede, 0xd86c1e, 0x243b5e];
  const mats = palette.map((c) => markShared(new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.22 })));
  const poleMat = markShared(new THREE.MeshStandardMaterial({ color: 0x707b88, metalness: 0.55, roughness: 0.44 }));
  const lampMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const idx = (row * 5 + col + seed * 3) % 100;
      const tiers = 2 + (idx % 3);
      for (let t = 0; t < tiers; t++) {
        const m = mats[(idx + t * 2) % mats.length];
        const box = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.6, 2.6), m);
        box.position.set(row * 14.5, 1.3 + t * 2.65, -26 + col * 12.5);
        box.rotation.y = Math.PI * 0.5;
        g.add(box);
      }
    }
  }
  // Tall lattice port floodlight towers casting crisp harbour glow
  for (const lz of [-22, 22]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 28, 6), poleMat);
    mast.position.set(-4, 14, lz);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.8, 5.4), lampMat);
    bar.position.set(-4, 28, lz);
    g.add(mast, bar);
  }
  void textures;
  return g;
}

/**
 * 9. International Commerce Centre (ICC / 環球貿易廣場) & West Kowloon Union Square (The Cullinan + Elements Podium)
 */
export function createHkIccTower(THREE, textures) {
  const g = new THREE.Group();

  // Authentic ICC horizontal silver-aluminum louvered silvery-blue curtain wall texture (photo-4.png!)
  const makeIccLouverTex = () => {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 512;
    const c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#7292b4');
    gr.addColorStop(0.45, '#547394');
    gr.addColorStop(1, '#3a5470');
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 512);
    // Dense horizontal silver louver fins wrapping every floor (signature ICC horizontal sheen!)
    for (let y = 0; y < 512; y += 8) {
      c.fillStyle = y % 64 === 0 ? '#243447' : 'rgba(218,232,246,0.52)';
      c.fillRect(0, y, 256, y % 64 === 0 ? 5 : 2);
      if (y % 64 !== 0) {
        for (let x = 8; x < 256; x += 24) {
          if (((x * 37 + y * 91) % 100) < 28) {
            c.fillStyle = 'rgba(210,236,255,0.42)';
            c.fillRect(x, y + 2, 16, 4);
          }
        }
      }
    }
    // Subtle dark vertical corner reveal lines
    c.fillStyle = 'rgba(20,34,52,0.55)';
    c.fillRect(0, 0, 10, 512);
    c.fillRect(246, 0, 10, 512);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };

  const makeTowerTex = (baseTop, baseBot, winLit, mullions) => {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 512;
    const c = cv.getContext('2d');
    const gr = c.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, baseTop);
    gr.addColorStop(1, baseBot);
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 512);
    for (let y = 8; y < 512; y += 14) {
      for (let x = 6; x < 256; x += 16) {
        if (((x * 73 + y * 137) % 100) < 40) {
          c.fillStyle = winLit;
          c.fillRect(x, y, 10, 8);
        }
      }
      c.fillStyle = mullions;
      c.fillRect(0, y - 2, 256, 2);
    }
    c.fillStyle = mullions;
    for (let x = 0; x < 256; x += 16) c.fillRect(x, 0, 2, 512);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };

  const iccTex = makeIccLouverTex();
  const adjTex = makeTowerTex('#5d748c', '#3c5064', 'rgba(218,236,252,0.52)', 'rgba(22,34,48,0.52)');
  const iccGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: iccTex, emissive: 0x263f5c, emissiveIntensity: 0.34, metalness: 0.62, roughness: 0.18,
  }));
  const darkGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x203244, emissive: 0x102030, emissiveIntensity: 0.25, metalness: 0.72, roughness: 0.14,
  }));
  const silverMat = markShared(new THREE.MeshStandardMaterial({ color: 0xcbd5e0, metalness: 0.56, roughness: 0.26 }));
  const podiumMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc8cdd4, roughness: 0.48, metalness: 0.18 }));
  const adjMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: adjTex, emissive: 0x223040, emissiveIntensity: 0.28, metalness: 0.50, roughness: 0.24,
  }));

  // 1. Wide ELEMENTS Mall / Kowloon Station Multi-Tier Glazed Podium + Highway-Side Bus Canopy (photo-4.png!)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(44, 18, 128), adjMat);
  podium.position.set(-8, 9, 0);
  const podiumFascia = new THREE.Mesh(new THREE.BoxGeometry(45.2, 2.2, 129.2), silverMat);
  podiumFascia.position.set(-8, 18.2, 0);
  // Sweeping elevated driveway/bus-interchange canopy shelf right beside the left WHC approach edge
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(10, 1.3, 124), silverMat);
  canopy.position.set(17.5, 7.0, 0);
  g.add(podium, podiumFascia, canopy);

  // Crisp emerald-green "ICC" + "ELEMENTS" fascia signage facing approaching WHC drivers (+Z & +X, photo-4.png!)
  const iccBadgeTex = makeHkBannerCanvasTex(THREE, 'ICC  環球貿易廣場', 'ELEMENTS · WEST KOWLOON', '#162836', '#46e896', '#dce8f4', 1024, 160);
  const iccBadgeMat = new THREE.MeshBasicMaterial({ map: iccBadgeTex });
  const sideBadge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.4, 28.0), [iccBadgeMat, iccBadgeMat, silverMat, silverMat, silverMat, silverMat]);
  sideBadge.position.set(14.8, 21.4, 4);
  const frontBadge = new THREE.Mesh(new THREE.BoxGeometry(24.0, 4.2, 0.8), [silverMat, silverMat, silverMat, silverMat, iccBadgeMat, iccBadgeMat]);
  frontBadge.position.set(2.0, 21.4, 64.4);
  g.add(sideBadge, frontBadge);

  // 2. Monumental 118-Storey Tapering ICC Supertall Shaft (188m tall — unmistakable Hong Kong tallest tower!)
  //    Stepped subtle taper from 28.5m base -> 26.5m mid -> 24.5m crown with notched vertical corner reveals!
  const lowerShaft = new THREE.Mesh(new THREE.BoxGeometry(28.5, 62, 28.5), iccGlassMat);
  lowerShaft.position.set(-2, 48, 0);
  const midShaft = new THREE.Mesh(new THREE.BoxGeometry(26.5, 68, 26.5), iccGlassMat);
  midShaft.position.set(-2, 112, 0);
  const upperShaft = new THREE.Mesh(new THREE.BoxGeometry(24.5, 58, 24.5), iccGlassMat);
  upperShaft.position.set(-2, 174, 0);
  g.add(lowerShaft, midShaft, upperShaft);

  // Signature ICC notched dark-glass vertical corner reveals & stepped architectural crown (photo-4.png!)
  for (const [cx, cz] of [[-13.4, -13.4], [13.4, -13.4], [-13.4, 13.4], [13.4, 13.4]]) {
    const cornerSlot = new THREE.Mesh(new THREE.BoxGeometry(2.2, 184, 2.2), darkGlassMat);
    cornerSlot.position.set(-2 + cx * 0.96, 110, cz * 0.96);
    g.add(cornerSlot);
  }
  // Stepped silver parapet crown
  const crownParapet = new THREE.Mesh(new THREE.BoxGeometry(25.2, 4.8, 25.2), silverMat);
  crownParapet.position.set(-2, 204.5, 0);
  const crownNotch = new THREE.Mesh(new THREE.BoxGeometry(19.5, 6.2, 19.5), darkGlassMat);
  crownNotch.position.set(-2, 206.5, 0);
  g.add(crownParapet, crownNotch);

  // 3. Signature ICC Flared "Dragon-Tail" Base Skirt — widest at the bottom podium, tapering cleanly INTO the shaft (photo-4.png!)
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const flare = new THREE.Mesh(new THREE.BoxGeometry(3.2, 34, 9.5), iccGlassMat);
    flare.position.set(-2 + sx * 14.8, 30, sz * 11.2);
    flare.rotation.z = sx * -0.15;
    flare.rotation.x = sz * 0.12;
    const flareRim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 34.5, 1.1), silverMat);
    flareRim.position.set(-2 + sx * 16.0, 30, sz * 14.0);
    flareRim.rotation.z = sx * -0.15;
    flareRim.rotation.x = sz * 0.12;
    g.add(flare, flareRim);
  }

  // 4. Flanking W Hong Kong / Elements Square Glass Buildings right alongside ICC (photo-4.png!)
  const wTower = new THREE.Mesh(new THREE.BoxGeometry(24, 96, 26), adjMat);
  wTower.position.set(-6, 62, 46);
  const wCap = new THREE.Mesh(new THREE.BoxGeometry(24.8, 2.4, 26.8), silverMat);
  wCap.position.set(-6, 111, 46);
  // Slanted-roof mid-rise Elements pavilion just south of ICC toward WHC portal (visible right behind ICC in photo-4.png!)
  const southBlock = new THREE.Mesh(new THREE.BoxGeometry(20, 46, 22), adjMat);
  southBlock.position.set(-6, 38, -42);
  const southFin = new THREE.Mesh(new THREE.BoxGeometry(18, 8, 20), silverMat);
  southFin.position.set(-6, 63, -42);
  southFin.rotation.x = 0.22;
  g.add(wTower, wCap, southBlock, southFin);

  void textures;
  return g;
}

/**
 * 10. Western Harbour Crossing Toll Plaza (West Kowloon) — wide blue/silver cantilevered canopy,
 *     pedestrian footbridge, toll islands & lozenge-shaped 2-story Administration Building!
 */
export function createWhcTollPlaza(THREE, textures, spanWidth = 32) {
  const g = new THREE.Group();
  const silverMat = markShared(new THREE.MeshStandardMaterial({ color: 0xcad2dc, metalness: 0.48, roughness: 0.34 }));
  const whcBlueMat = markShared(new THREE.MeshStandardMaterial({ color: 0x0f5696, roughness: 0.42, metalness: 0.25 }));
  const adminMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.46 }));
  const glassMat = markShared(new THREE.MeshStandardMaterial({ color: 0x7cd0ff, emissive: 0x226ca6, emissiveIntensity: 0.42, roughness: 0.16 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1c232e, roughness: 0.72 }));

  const signTex = makeHkBannerCanvasTex(THREE, '西區海底隧道 · 易通行', 'WESTERN HARBOUR CROSSING · HKeToll', '#0f5696', '#ffffff', '#6ee7ff', 1024, 160);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 14, 2.2, 11.5), [
    whcBlueMat, whcBlueMat, silverMat, darkMat, signMat, signMat,
  ]);
  roof.position.set(0, 8.8, 0);
  g.add(roof);

  // Toll lane booth islands
  for (const bx of [-13.5, -4.5, 4.5, 13.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.8, 1.4), silverMat);
    col.position.set(bx, 4.4, 0);
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 9.5), markShared(new THREE.MeshStandardMaterial({ color: 0xd8a828, roughness: 0.65 })));
    island.position.set(bx, 0.45, 0);
    g.add(col, island);
  }
  // Overhead pedestrian footbridge spanning behind the canopy
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 18, 2.0, 2.8), silverMat);
  bridge.position.set(0, 10.6, -16);
  g.add(bridge);

  // Signature 2-story lozenge-shaped Administration Building on right/east side
  const admin = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 8.4, 12), adminMat);
  admin.scale.set(1.0, 1.0, 2.4);
  admin.position.set(spanWidth * 0.5 + 14, 4.2, -10);
  const adminWin = new THREE.Mesh(new THREE.CylinderGeometry(7.35, 7.35, 2.8, 12), glassMat);
  adminWin.scale.set(1.0, 1.0, 2.4);
  adminWin.position.set(spanWidth * 0.5 + 14, 6.2, -10);
  g.add(admin, adminWin);

  void textures;
  return g;
}

/**
 * 11. Western Harbour Crossing Portal + signature 38m-diameter circular concrete Ventilation Building!
 */
export function createWhcPortal(THREE, textures, sideLabel = 'WEST KOWLOON', spanWidth = 30) {
  const g = createHkModernPortal(THREE, textures, '西區海底隧道', `WESTERN HARBOUR CROSSING · ${sideLabel}`, '3', spanWidth);
  // Monumental 38m-diameter circular concrete ventilation shaft landmark beside each WHC portal
  const ventMat = markShared(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.72, metalness: 0.08 }));
  const louverMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2c3642, roughness: 0.62 }));
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 26.0, 16), ventMat);
  vent.position.set(sideLabel === 'WEST KOWLOON' ? 28 : -28, 13.0, -4);
  const louver = new THREE.Mesh(new THREE.CylinderGeometry(11.75, 11.75, 5.2, 16), louverMat);
  louver.position.set(vent.position.x, 20.5, -4);
  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 11.5, 2.0, 16), markShared(new THREE.MeshStandardMaterial({ color: 0x0f5696, roughness: 0.45 })));
  capRing.position.set(vent.position.x, 26.5, -4);
  g.add(vent, louver, capRing);
  return g;
}

/**
 * 12. Shun Tak Centre (信德中心) — twin 38-story crimson-red & glazed-grid waterfront towers,
 *     lit Macau Ferry Terminal podium, circular rooftop helipad ('H') & moored red TurboJET hydrofoil!
 */
export function createShunTakCentre(THREE, textures) {
  const g = new THREE.Group();
  const redBandMat = markShared(new THREE.MeshStandardMaterial({ color: 0xaa2020, roughness: 0.44, metalness: 0.16 }));
  const whiteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.54 }));
  const padMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2f3742, roughness: 0.85 }));
  const heliYellow = markShared(new THREE.MeshBasicMaterial({ color: 0xffd23f }));

  // Detailed window grid canvas texture for Shun Tak towers & podium shopping arcade
  const stCv = document.createElement('canvas');
  stCv.width = 256; stCv.height = 512;
  const sc = stCv.getContext('2d');
  sc.fillStyle = '#364d68';
  sc.fillRect(0, 0, 256, 512);
  for (let y = 6; y < 512; y += 16) {
    for (let x = 6; x < 256; x += 20) {
      const lit = ((x * 31 + y * 97) % 10) < 5;
      sc.fillStyle = lit ? 'rgba(255,232,175,0.72)' : 'rgba(120,168,210,0.45)';
      sc.fillRect(x, y, 14, 10);
    }
    sc.fillStyle = '#d8d4cc';
    sc.fillRect(0, y - 3, 256, 3);
  }
  const stTex = new THREE.CanvasTexture(stCv);
  stTex.wrapS = THREE.RepeatWrapping;
  stTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) stTex.colorSpace = THREE.SRGBColorSpace;
  stTex.needsUpdate = true;
  markShared(stTex);
  const glassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: stTex, emissive: 0x2e445e, emissiveIntensity: 0.48, metalness: 0.45, roughness: 0.22,
  }));
  const arcadeGlow = markShared(new THREE.MeshStandardMaterial({
    color: 0xffe6a8, emissive: 0xd9a048, emissiveIntensity: 0.55, roughness: 0.24,
  }));

  // Wide 4-story Macau Ferry Terminal podium with illuminated wraparound shopping arcade windows
  const podium = new THREE.Mesh(new THREE.BoxGeometry(28, 12.5, 68), whiteMat);
  podium.position.set(0, 6.2, 0);
  g.add(podium);
  const podWin = new THREE.Mesh(new THREE.BoxGeometry(28.4, 3.8, 62), arcadeGlow);
  podWin.position.set(0, 4.2, 0);
  const podEndWin = new THREE.Mesh(new THREE.BoxGeometry(23.5, 3.8, 68.4), arcadeGlow);
  podEndWin.position.set(0, 4.2, 0);
  const podUpperWin = new THREE.Mesh(new THREE.BoxGeometry(28.3, 2.8, 68.3), glassMat);
  podUpperWin.position.set(0, 8.6, 0);
  const podBand = new THREE.Mesh(new THREE.BoxGeometry(28.6, 1.4, 68.6), redBandMat);
  podBand.position.set(0, 12.2, 0);
  g.add(podWin, podEndWin, podUpperWin, podBand);

  const podSignTex = makeHkBannerCanvasTex(THREE, '信德中心 · 港澳碼頭', 'SHUN TAK CENTRE · MACAU FERRY', '#8a1a1a', '#ffffff', '#ffd454', 1024, 160);
  const podSignMat = new THREE.MeshBasicMaterial({ map: podSignTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.8, 30), [podSignMat, podSignMat, redBandMat, redBandMat, redBandMat, redBandMat]);
  sign.position.set(14.5, 9.8, 0);
  g.add(sign);

  // Twin iconic 38-story crimson-red & glazed-grid banded towers!
  for (const tz of [-19, 19]) {
    const core = new THREE.Mesh(new THREE.BoxGeometry(16, 74, 20), glassMat);
    core.position.set(2, 49, tz);
    g.add(core);
    for (const fy of [22, 34, 46, 58, 70, 82]) {
      const redBand = new THREE.Mesh(new THREE.BoxGeometry(16.6, 3.2, 20.6), redBandMat);
      redBand.position.set(2, fy, tz);
      g.add(redBand);
    }
    const crown = new THREE.Mesh(new THREE.BoxGeometry(16.8, 3.6, 20.8), redBandMat);
    crown.position.set(2, 86, tz);
    g.add(crown);
  }

  // Signature circular Macau Ferry Terminal rooftop Helipad on harbour side (-X)
  const heliDeck = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 1.0, 16), padMat);
  heliDeck.position.set(-14, 12.8, 0);
  const hRing = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.35, 6, 20), heliYellow);
  hRing.rotation.x = Math.PI * 0.5;
  hRing.position.set(-14, 13.4, 0);
  g.add(heliDeck, hRing);

  // Red-and-white TurboJET hydrofoil ferry moored alongside harbour pier
  const ferry = new THREE.Group();
  const fHull = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.6, 22), redBandMat);
  const fDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 17), whiteMat);
  fDeck.position.y = 2.0;
  ferry.add(fHull, fDeck);
  ferry.position.set(-28, 0.4, -12);
  g.add(ferry);

  void textures;
  return g;
}

/**
 * 13. Western Market (西港城) — 1906 Edwardian red-brick & white granite heritage building
 *     with white corner quoins, arched colonnade windows, corner turret cupolas & pitched slate roof!
 */
export function createWesternMarket(THREE, textures) {
  const g = new THREE.Group();
  const brickMat = markShared(new THREE.MeshStandardMaterial({ color: 0x9c3228, roughness: 0.78 }));
  const graniteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.62 }));
  const roofMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b4d4a, roughness: 0.58 }));
  const winGlow = markShared(new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffb84d, emissiveIntensity: 0.72, roughness: 0.25 }));
  const darkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.7 }));

  // Granite podium & red-brick Edwardian main hall
  const base = new THREE.Mesh(new THREE.BoxGeometry(20, 2.6, 36), graniteMat);
  base.position.set(0, 1.3, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(19.2, 13.5, 35), brickMat);
  body.position.set(0, 9.2, 0);
  g.add(base, body);

  // Horizontal white granite Edwardian band courses
  for (const by of [6.4, 11.4, 16.0]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(19.9, 0.85, 35.8), graniteMat);
    band.position.set(0, by, 0);
    g.add(band);
  }
  // Glowing arched colonnade window bays along road-facing facade (-X)
  for (const wz of [-12, -6, 0, 6, 12]) {
    const archLow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 2.8), winGlow);
    archLow.position.set(-9.65, 4.4, wz);
    const archHi = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.8, 2.6), winGlow);
    archHi.position.set(-9.65, 13.2, wz);
    g.add(archLow, archHi);
  }
  // Corner Edwardian turret towers with white granite quoins & dark slate cupolas
  for (const [cx, cz] of [[-9.6, -17.5], [9.6, -17.5], [-9.6, 17.5], [9.6, 17.5]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(3.8, 19.5, 3.8), brickMat);
    t.position.set(cx, 9.8, cz);
    const q = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 4.2), graniteMat);
    q.position.set(cx, 16.6, cz);
    const cupola = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.2, 4), roofMat);
    cupola.rotation.y = Math.PI * 0.25;
    cupola.position.set(cx, 22.0, cz);
    g.add(t, q, cupola);
  }
  // Pitched slate roof + bilingual heritage badge
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 13.2, 34, 4), roofMat);
  roof.rotation.x = Math.PI * 0.5;
  roof.rotation.z = Math.PI * 0.25;
  roof.scale.set(1.0, 1.0, 0.52);
  roof.position.set(0, 19.2, 0);
  g.add(roof);

  const wmTex = makeHkBannerCanvasTex(THREE, '西港城', 'WESTERN MARKET · 1906', '#721f18', '#f8fafc', '#f6c445', 512, 144);
  const wmMat = new THREE.MeshBasicMaterial({ map: wmTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 11.5), [wmMat, wmMat, darkMat, darkMat, darkMat, darkMat]);
  sign.position.set(-9.9, 9.0, 0);
  g.add(sign);

  void textures;
  return g;
}

/**
 * 14. Blake Garden (卜公花園) — historic Sheung Wan terraced park with rough granite stone retaining walls,
 *     mature stone-wall banyan trees (石牆樹), granite stairs & red-brick/emerald-roof pavilion!
 */
export function createBlakeGarden(THREE, textures) {
  const g = new THREE.Group();
  const stoneWallMat = markShared(new THREE.MeshStandardMaterial({ color: 0x6f6e68, roughness: 0.90 }));
  const turfMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.88 }));
  const barkMat = markShared(new THREE.MeshStandardMaterial({ color: 0x4f3e2e, roughness: 0.92 }));
  const canopyMat = markShared(new THREE.MeshStandardMaterial({ color: 0x2f6b32, roughness: 0.84 }));
  const pavilionRed = markShared(new THREE.MeshStandardMaterial({ color: 0x9c2c24, roughness: 0.55 }));
  const emeraldRoof = markShared(new THREE.MeshStandardMaterial({ color: 0x1c6a52, roughness: 0.42 }));
  const lampMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));

  // Lower & upper terraced granite retaining walls rising above road
  const wall1 = new THREE.Mesh(new THREE.BoxGeometry(24, 5.2, 46), stoneWallMat);
  wall1.position.set(8, 2.6, 0);
  const turf1 = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.5, 45.2), turfMat);
  turf1.position.set(8, 5.4, 0);
  const wall2 = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 38), stoneWallMat);
  wall2.position.set(14, 7.6, 0);
  g.add(wall1, turf1, wall2);

  // Iconic stone-wall banyan trees (石牆樹) with cascading aerial roots & wide lush green crowns
  for (const bz of [-16, -6, 6, 16]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 7.5, 7), barkMat);
    trunk.position.set(-1.5, 6.2, bz);
    const root1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.85), barkMat);
    root1.position.set(-3.9, 2.6, bz - 0.8);
    const root2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.65), barkMat);
    root2.position.set(-3.9, 2.6, bz + 1.0);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(5.6, 9, 7), canopyMat);
    crown.scale.set(1.05, 0.62, 1.15);
    crown.position.set(-2.0, 10.6, bz);
    g.add(trunk, root1, root2, crown);
  }

  // Heritage red-brick / emerald-roof park pavilion & warm park lamps
  const pavCol = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.8, 10.5), pavilionRed);
  pavCol.position.set(6.5, 8.2, 0);
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.8, 4), emeraldRoof);
  pavRoof.rotation.y = Math.PI * 0.25;
  pavRoof.scale.set(0.85, 1.0, 1.25);
  pavRoof.position.set(6.5, 12.2, 0);
  g.add(pavCol, pavRoof);
  for (const lz of [-11, 11]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 5), lampMat);
    bulb.position.set(-3.2, 7.2, lz);
    g.add(bulb);
  }

  const bgTex = makeHkBannerCanvasTex(THREE, '卜公花園', 'BLAKE GARDEN', '#1c543a', '#f8fafc', '#ffe082', 512, 144);
  const bgMat = new THREE.MeshBasicMaterial({ map: bgTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.4, 9.6), [bgMat, bgMat, stoneWallMat, stoneWallMat, stoneWallMat, stoneWallMat]);
  sign.position.set(-4.3, 4.2, 0);
  g.add(sign);

  void textures;
  return g;
}

/**
 * 15. Central–Wan Chai Bypass Tunnel Portal:
 *     - 'entrance' (Central / Rumsey St): sleek white architectural concrete + sun-louvre canopy + Two IFC spire silhouette
 *     - 'exit' (North Point): iconic stepped wavy green-planted "Urban Floating Oasis" acoustic semi-enclosure!
 */
export function createCwbTunnelPortal(THREE, textures, type = 'entrance', spanWidth = 30) {
  const g = createHkModernPortal(
    THREE,
    textures,
    type === 'entrance' ? '中環 · 灣仔繞道隧道' : '北角 · 東區走廊出口',
    type === 'entrance' ? 'CENTRAL-WAN CHAI BYPASS' : 'NORTH POINT · ISLAND EAST',
    '4',
    spanWidth
  );
  if (type === 'entrance') {
    // Sleek Two IFC-inspired silver glass spire rising behind Central portal!
    const ifcGlass = markShared(new THREE.MeshStandardMaterial({
      color: 0x9ed2f2, emissive: 0x265e88, emissiveIntensity: 0.45, metalness: 0.72, roughness: 0.16,
    }));
    const ifc = new THREE.Mesh(new THREE.BoxGeometry(16, 118, 16), ifcGlass);
    ifc.position.set(-34, 59, -12);
    const finCrown = new THREE.Mesh(new THREE.BoxGeometry(17.5, 9, 17.5), markShared(new THREE.MeshBasicMaterial({ color: 0xfff8e2 })));
    finCrown.position.set(-34, 116, -12);
    g.add(ifc, finCrown);
  } else {
    // Iconic stepped wavy green-planted "Urban Floating Oasis" acoustic roof over North Point portal!
    const oasisGreen = markShared(new THREE.MeshStandardMaterial({ color: 0x2e7d3c, roughness: 0.85 }));
    const oasisDeck = markShared(new THREE.MeshStandardMaterial({ color: 0xe6edf0, roughness: 0.52 }));
    const waveCols = [0x3b8f42, 0x2e7a3a, 0x52a648];
    for (let i = 0; i < 4; i++) {
      const z = -2 - i * 8.5;
      const y = 13.8 + Math.sin(i * 0.9) * 1.1;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 10, 1.4, 8.2), oasisDeck);
      deck.position.set(0, y, z);
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 8.5, 1.6, 6.8), i % 2 === 0 ? oasisGreen : markShared(new THREE.MeshStandardMaterial({ color: waveCols[i % waveCols.length], roughness: 0.86 })));
      hedge.position.set(0, y + 1.4, z);
      g.add(deck, hedge);
    }
  }
  return g;
}

/**
 * 16B. Nam Cheong / Cheung Sha Wan Bowstring-Arch Pedestrian Walking Bridge (photo-5.png!).
 * Iconic twin silver-steel bowstring arches spanning West Kowloon Highway BEFORE V Walk,
 * with vertical steel suspension rods, glazed walkway deck, and flanking white/mint-green HK housing estates!
 */
export function createNamCheongArchFootbridge(THREE, textures) {
  const g = new THREE.Group();
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0xcbd3dc, metalness: 0.56, roughness: 0.30 }));
  const darkSteelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x525d6a, metalness: 0.48, roughness: 0.44 }));
  const glassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xa6cde0, emissive: 0x2e4e62, emissiveIntensity: 0.25, roughness: 0.20, metalness: 0.42,
  }));
  const concreteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.65 }));

  const spanX = 48.0;
  const deckY = 10.6;
  const archRise = 6.6;

  // 1. Horizontal pedestrian walkway bridge deck + glazed enclosure & subtle roof canopy (ZERO lane clipping!)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.95, 4.4), steelMat);
  deck.position.set(0, deckY, 0);
  const railGlass = new THREE.Mesh(new THREE.BoxGeometry(spanX - 2, 1.85, 4.0), glassMat);
  railGlass.position.set(0, deckY + 1.35, 0);
  const topCanopy = new THREE.Mesh(new THREE.BoxGeometry(spanX - 1, 0.42, 4.5), steelMat);
  topCanopy.position.set(0, deckY + 2.45, 0);
  g.add(deck, railGlass, topCanopy);

  // 2. Iconic Twin Sweeping Silver-Steel Bowstring Arches (front +Z and rear -Z) + Vertical Hangers & Cross-Braces (photo-5.png!)
  for (const az of [-2.25, 2.25]) {
    const archPts = [];
    for (let i = 0; i <= 16; i++) {
      const u = (i / 16) * 2 - 1; // -1..+1
      const x = u * (spanX * 0.5);
      const y = deckY + 0.3 + archRise * (1 - u * u);
      archPts.push(new THREE.Vector3(x, y, az));
    }
    const archCurve = new THREE.CatmullRomCurve3(archPts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.34, 8, false), steelMat));

    // Secondary lower chord ring just below main bowstring arch for authentic lattice arch profile
    const subPts = archPts.map((p) => new THREE.Vector3(p.x, p.y - 0.72, p.z));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(subPts), 24, 0.16, 6, false), darkSteelMat));

    // Crisp vertical steel suspension hanger rods linking the arch down to the walkway deck
    for (let x = -18; x <= 18; x += 3.6) {
      const u = x / (spanX * 0.5);
      const topY = deckY + 0.3 + archRise * (1 - u * u);
      const hLen = Math.max(0.6, topY - deckY);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, hLen, 6), darkSteelMat);
      rod.position.set(x, deckY + hLen * 0.5, az);
      g.add(rod);
    }
  }

  // Overhead tubular cross-bracing struts tying the twin bowstring arches together across the crown
  for (const bx of [-12, -6, 0, 6, 12]) {
    const u = bx / (spanX * 0.5);
    const by = deckY + 0.3 + archRise * (1 - u * u);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.6, 6), steelMat);
    strut.rotation.x = Math.PI * 0.5;
    strut.position.set(bx, by, 0);
    g.add(strut);
  }

  // 3. Support piers & sloped approach ramps strictly outside highway shoulders (|x| = 22.5m)
  for (const sx of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 26.0, 4.6), concreteMat);
    pier.position.set(sx * 22.5, -2.0, 0);
    // Sloped outer pedestrian ramp wing leading toward the flanking housing estates
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.1, 3.8), steelMat);
    ramp.position.set(sx * 31.0, deckY - 1.6, 0);
    ramp.rotation.z = sx * -0.18;
    g.add(pier, ramp);
  }

  // 4. Flanking Iconic White-and-Mint-Green HK Public Housing Towers (Hoi Lai / Hoi Tat Estate style from photo-5.png!)
  const estCv = document.createElement('canvas');
  estCv.width = 256; estCv.height = 512;
  const ec = estCv.getContext('2d');
  ec.fillStyle = '#e8edf0';
  ec.fillRect(0, 0, 256, 512);
  // Signature vertical mint-teal HK estate accent stripes on white facade (photo-5.png!)
  ec.fillStyle = '#4f9c88';
  ec.fillRect(16, 0, 26, 512);
  ec.fillRect(214, 0, 26, 512);
  for (let r = 0; r < 30; r++) {
    const y = r * (512 / 30);
    for (let c = 0; c < 6; c++) {
      ec.fillStyle = ((c * 19 + r * 41) % 9) < 3 ? '#fff0c8' : '#3a4a58';
      ec.fillRect(48 + c * 27, y + 3, 19, 9);
    }
  }
  const estTex = new THREE.CanvasTexture(estCv);
  estTex.wrapS = THREE.RepeatWrapping;
  estTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) estTex.colorSpace = THREE.SRGBColorSpace;
  estTex.needsUpdate = true;
  markShared(estTex);

  const estMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: estTex, emissive: 0x263238, emissiveIntensity: 0.22, roughness: 0.48,
  }));
  const mintCapMat = markShared(new THREE.MeshStandardMaterial({ color: 0x458e7c, roughness: 0.55 }));

  for (const [ex, ez, eh] of [[-52, 16, 74], [-58, -18, 70], [52, 18, 72], [58, -16, 68]]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(20, eh, 18), estMat);
    tower.position.set(ex, eh * 0.5 - 12, ez);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(20.6, 2.2, 18.6), mintCapMat);
    cap.position.set(ex, eh - 11.2, ez);
    g.add(tower, cap);
  }

  void textures;
  return g;
}

/**
 * 17. V Walk & Cullinan West (南昌 · V Walk 匯璽 — RIGHT side of Route 3 West Kowloon Hwy, photo-2.png!).
 * Faithful to photo-2.png:
 * - Warm bronze-taupe horizontally ribbed lower podium right beside the highway + ground tunnel portal & blue plaque
 * - Crisp pale silver-white upper mall facade featuring the iconic soft rose-coral "V Walk" & "Cullinan West" logo
 * - 5 soaring cool silver-grey & slate-blue glass Cullinan West residential towers with crisp vertical fins!
 */
export function createVWalkCullinanWest(THREE, textures) {
  const g = new THREE.Group();

  // Authentic cool silver-grey & slate-blue glass Cullinan West residential tower facade (photo-2.png!)
  const cwCv = document.createElement('canvas');
  cwCv.width = 256; cwCv.height = 512;
  const cc = cwCv.getContext('2d');
  cc.fillStyle = '#536272';
  cc.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 30; r++) {
    const y = r * (512 / 30);
    if (r === 14 || r === 28) {
      cc.fillStyle = '#2b343e';
      cc.fillRect(0, y, 256, 16);
      cc.fillStyle = '#cdd5de';
      cc.fillRect(0, y, 256, 3);
      continue;
    }
    for (let c = 0; c < 8; c++) {
      const lit = ((c * 29 + r * 67) % 13) < 4;
      cc.fillStyle = lit ? '#fff0d0' : '#6c849c';
      cc.fillRect(c * 32 + 4, y + 3, 24, 10);
    }
    // Crisp cool silver-white balcony slab band
    cc.fillStyle = '#cfd6de';
    cc.fillRect(0, y + 13, 256, 4);
  }
  // Signature crisp vertical silver architectural fins running up Cullinan West towers (photo-2.png!)
  cc.fillStyle = '#dfe5ec';
  for (const fx of [0, 62, 126, 190, 250]) {
    cc.fillRect(fx, 0, 6, 512);
  }
  const cwTex = new THREE.CanvasTexture(cwCv);
  cwTex.wrapS = THREE.RepeatWrapping;
  cwTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) cwTex.colorSpace = THREE.SRGBColorSpace;
  cwTex.needsUpdate = true;
  markShared(cwTex);

  // Warm champagne-taupe horizontally ribbed lower podium wall texture (photo-2.png!)
  const taupeCv = document.createElement('canvas');
  taupeCv.width = 256; taupeCv.height = 256;
  const tc = taupeCv.getContext('2d');
  tc.fillStyle = '#7e7162';
  tc.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    tc.fillStyle = 'rgba(42,36,28,0.28)';
    tc.fillRect(0, y, 256, 3);
    tc.fillStyle = 'rgba(220,210,195,0.16)';
    tc.fillRect(0, y + 3, 256, 2);
  }
  const taupeTex = new THREE.CanvasTexture(taupeCv);
  taupeTex.wrapS = THREE.RepeatWrapping;
  taupeTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) taupeTex.colorSpace = THREE.SRGBColorSpace;
  taupeTex.needsUpdate = true;
  markShared(taupeTex);

  // Authentic photo-2.png V Walk pale silver-white upper facade + soft rose-coral "V Walk" / "Cullinan West" logo!
  const makeVWalkLogoTex = () => {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 384;
    const c = cv.getContext('2d');
    // Pale silver-white architectural stone/cladding panels
    c.fillStyle = '#dce0e6';
    c.fillRect(0, 0, 1024, 384);
    c.strokeStyle = 'rgba(90,100,115,0.18)';
    c.lineWidth = 3;
    for (let x = 0; x <= 1024; x += 128) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 384); c.stroke();
    }
    for (let y = 0; y <= 384; y += 96) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke();
    }
    // Subtle dark architectural frame trim
    c.strokeStyle = '#9aa3ae';
    c.lineWidth = 10;
    c.strokeRect(5, 5, 1014, 374);
    // Cursive grey-silver "Cullinan West" above V Walk (exact photo-2.png detail!)
    c.fillStyle = '#6e7680';
    c.font = 'italic 700 48px Georgia, serif';
    c.textAlign = 'left';
    c.fillText('Cullinan West · 匯璽', 96, 108);
    // Iconic big soft rose-coral "V Walk" architectural letters (photo-2.png!)
    c.fillStyle = '#d46b7a';
    c.font = '800 184px "Barlow Semi Condensed", "Segoe UI", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('V Walk', 512, 248);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };

  const taupeMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: taupeTex, roughness: 0.56, metalness: 0.16,
  }));
  const upperWhiteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.42, metalness: 0.18 }));
  const silverTrimMat = markShared(new THREE.MeshStandardMaterial({ color: 0xcad2dc, roughness: 0.38, metalness: 0.32 }));
  const towerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: cwTex, emissive: 0x263442, emissiveIntensity: 0.28, roughness: 0.28, metalness: 0.38,
  }));
  const darkRecessMat = markShared(new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.78 }));
  const bluePlaqueMat = markShared(new THREE.MeshBasicMaterial({ color: 0x1d68c4 }));
  const gardenMat = markShared(new THREE.MeshStandardMaterial({ color: 0x3b6e42, roughness: 0.85 }));
  const vLogoTex = makeVWalkLogoTex();
  const vLogoMat = new THREE.MeshBasicMaterial({ map: vLogoTex });

  // 1. Warm Bronze-Taupe Ribbed Lower Podium Base (-14..+13m) facing LEFT (-X) toward Route 3 highway!
  const lowerPodium = new THREE.Mesh(new THREE.BoxGeometry(34, 27, 126), taupeMat);
  lowerPodium.position.set(0, -0.5, 0);
  // Subtle highway-side underpass/access portal recess & blue signage strip at podium base (photo-2.png!)
  const portalRecess = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.2, 22.0), darkRecessMat);
  portalRecess.position.set(-16.8, 3.2, 14);
  const bluePlaque = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 12.0), bluePlaqueMat);
  bluePlaque.position.set(-16.9, 8.6, 14);
  g.add(lowerPodium, portalRecess, bluePlaque);

  // 2. Crisp Pale Silver-White Upper Mall Wall (+13..+26m) with authentic Rose-Coral "V Walk" Logo on highway (-X) & approach (+Z) faces!
  const upperPodium = new THREE.Mesh(new THREE.BoxGeometry(32.5, 13.0, 122), upperWhiteMat);
  upperPodium.position.set(0.6, 19.5, 0);
  const roofLedge = new THREE.Mesh(new THREE.BoxGeometry(34.5, 1.3, 124.5), silverTrimMat);
  roofLedge.position.set(0.2, 26.4, 0);
  const skyGarden = new THREE.Mesh(new THREE.BoxGeometry(30.0, 0.8, 118.0), gardenMat);
  skyGarden.position.set(0.5, 27.2, 0);
  g.add(upperPodium, roofLedge, skyGarden);

  // Iconic "V Walk / Cullinan West" pale-white architectural billboard panels (highway -X face + approaching +Z face!)
  const sideLogo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 11.4, 34.0), [vLogoMat, vLogoMat, silverTrimMat, silverTrimMat, silverTrimMat, silverTrimMat]);
  sideLogo.position.set(-16.0, 19.8, 10);
  const approachLogo = new THREE.Mesh(new THREE.BoxGeometry(28.0, 11.4, 0.9), [silverTrimMat, silverTrimMat, silverTrimMat, silverTrimMat, vLogoMat, vLogoMat]);
  approachLogo.position.set(-2.0, 19.8, 61.4);
  g.add(sideLogo, approachLogo);

  // 3. Five Soaring Cool Silver-Grey & Slate-Blue Cullinan West (匯璽) Skyscrapers rising behind/above V Walk (photo-2.png!)
  const towerSpecs = [
    [ 2, -44, 16, 18, 72],
    [-1, -22, 16, 17, 84],
    [ 2,   0, 17, 18, 92],
    [-1,  22, 16, 17, 82],
    [ 2,  44, 16, 18, 74],
  ];
  for (const [tx, tz, tw, td, th] of towerSpecs) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerMat);
    shaft.position.set(tx, 26.8 + th * 0.5, tz);
    const crownFrame = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.9, 3.8, td + 0.9), silverTrimMat);
    crownFrame.position.set(tx, 26.8 + th + 1.9, tz);
    g.add(shaft, crownFrame);
  }

  void textures;
  return g;
}

/**
 * 18. Olympian City (奧海城 — LEFT side of Route 3, photo-3.png!) + Bank of China Centre (中銀中心)
 *     + Iconic Single-Pylon Cable-Stayed Pedestrian Footbridge spanning Route 3!
 * Faithful to photo-3.png:
 * - LEFT side (-46): Olympian City pale stone & aqua-blue glass mall podium with deep cobalt-blue vertical bay columns
 *   and crimson-red "Olympian City 奧海城" fascia signage
 * - Rising behind Olympian City on LEFT: unmistakable cylindrical silver-white Bank of China Centre (中銀中心) tower!
 * - OVERHEAD: Iconic white single-pylon cable-stayed pedestrian footbridge with tall RIGHT-side mast & diagonal stay cables!
 */
export function createOlympianCity(THREE, textures) {
  const g = new THREE.Group();

  // Authentic photo-3.png Olympian City mall facade (light stone fascia + pale aqua glass + cobalt-blue vertical bay columns!)
  const mallCv = document.createElement('canvas');
  mallCv.width = 512; mallCv.height = 256;
  const mc = mallCv.getContext('2d');
  mc.fillStyle = '#c9ced4';
  mc.fillRect(0, 0, 512, 256);
  // Wide pale aqua-blue reflective glass curtain wall bays
  for (let row = 0; row < 2; row++) {
    const y = 34 + row * 102;
    mc.fillStyle = '#7ba8bc';
    mc.fillRect(0, y, 512, 74);
    for (let x = 0; x < 512; x += 32) {
      mc.fillStyle = 'rgba(225,244,252,0.28)';
      mc.fillRect(x + 4, y, 10, 74);
      mc.fillStyle = '#3c5668';
      mc.fillRect(x, y, 3, 74);
    }
    mc.fillStyle = '#d4d8de';
    mc.fillRect(0, y - 20, 512, 20);
  }
  // Signature deep cobalt-blue structural vertical window bay column (photo-3.png!)
  mc.fillStyle = '#29487a';
  mc.fillRect(204, 0, 72, 256);
  for (let y = 12; y < 256; y += 28) {
    mc.fillStyle = '#6c92c4';
    mc.fillRect(212, y, 56, 18);
  }
  const mallTex = new THREE.CanvasTexture(mallCv);
  mallTex.wrapS = THREE.RepeatWrapping;
  mallTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) mallTex.colorSpace = THREE.SRGBColorSpace;
  mallTex.needsUpdate = true;
  markShared(mallTex);

  // Cylindrical white-silver Bank of China Centre (中銀中心) curved horizontal louver band texture (photo-3.png!)
  const bocCv = document.createElement('canvas');
  bocCv.width = 512; bocCv.height = 512;
  const bc = bocCv.getContext('2d');
  bc.fillStyle = '#dfe4ea';
  bc.fillRect(0, 0, 512, 512);
  for (let y = 26; y < 512; y += 18) {
    bc.fillStyle = '#6e8498';
    bc.fillRect(0, y, 512, 9);
    bc.fillStyle = 'rgba(230,244,255,0.35)';
    for (let x = 0; x < 512; x += 32) bc.fillRect(x + 4, y, 14, 9);
  }
  // Iconic red "中銀中心" crown band at top of cylindrical tower (photo-3.png!)
  bc.fillStyle = '#eef1f5';
  bc.fillRect(0, 0, 512, 34);
  bc.fillStyle = '#b81d24';
  bc.font = '800 24px "Noto Sans TC", "PingFang HK", sans-serif';
  bc.textAlign = 'center';
  bc.textBaseline = 'middle';
  bc.fillText('中 銀 中 心', 128, 17);
  bc.fillText('中 銀 中 心', 384, 17);
  const bocTex = new THREE.CanvasTexture(bocCv);
  bocTex.wrapS = THREE.RepeatWrapping;
  bocTex.wrapT = THREE.ClampToEdgeWrapping;
  if (THREE.SRGBColorSpace) bocTex.colorSpace = THREE.SRGBColorSpace;
  bocTex.needsUpdate = true;
  markShared(bocTex);

  // Flanking Park Avenue / Olympian City residential tower texture
  const ocCv = document.createElement('canvas');
  ocCv.width = 256; ocCv.height = 512;
  const oc = ocCv.getContext('2d');
  oc.fillStyle = '#d8d2c8';
  oc.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 26; r++) {
    const y = r * (512 / 26);
    for (let c = 0; c < 8; c++) {
      const lit = ((c * 31 + r * 59) % 10) < 4;
      oc.fillStyle = lit ? '#ffebbc' : '#4a6e82';
      oc.fillRect(c * 32 + 4, y + 3, 24, 12);
    }
    oc.fillStyle = '#c4b8a4';
    oc.fillRect(0, y + 16, 256, 3);
  }
  const ocTex = new THREE.CanvasTexture(ocCv);
  ocTex.wrapS = THREE.RepeatWrapping;
  ocTex.wrapT = THREE.RepeatWrapping;
  if (THREE.SRGBColorSpace) ocTex.colorSpace = THREE.SRGBColorSpace;
  ocTex.needsUpdate = true;
  markShared(ocTex);

  // Authentic photo-3.png crimson-red & charcoal "Olympian City 奧海城" fascia signage on light stone!
  const makeOcSignTex = () => {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 176;
    const c = cv.getContext('2d');
    c.fillStyle = '#d4d9df';
    c.fillRect(0, 0, 1024, 176);
    c.fillStyle = '#29487a';
    c.fillRect(0, 0, 1024, 12);
    c.fillRect(0, 164, 1024, 12);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = '#24303e';
    c.font = '800 72px "Barlow Semi Condensed", "Segoe UI", sans-serif';
    c.fillText('Olympian City', 330, 92);
    c.fillStyle = '#c41c24';
    c.font = '900 84px "Noto Sans TC", "PingFang HK", sans-serif';
    c.fillText('奧海城', 760, 92);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return markShared(tex);
  };

  const mallMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: mallTex, emissive: 0x303842, emissiveIntensity: 0.24, roughness: 0.34, metalness: 0.22,
  }));
  const bocMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: bocTex, emissive: 0x303c48, emissiveIntensity: 0.24, roughness: 0.28, metalness: 0.34,
  }));
  const towerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: ocTex, emissive: 0x302e28, emissiveIntensity: 0.28, roughness: 0.34, metalness: 0.22,
  }));
  const stoneMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd4d9df, roughness: 0.48, metalness: 0.14 }));
  const cobaltMat = markShared(new THREE.MeshStandardMaterial({ color: 0x26487a, roughness: 0.38, metalness: 0.32 }));
  const pylonWhiteMat = markShared(new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.42, metalness: 0.18 }));
  const cableMat = markShared(new THREE.MeshStandardMaterial({ color: 0x454e58, metalness: 0.65, roughness: 0.32 }));
  const bridgeGlassMat = markShared(new THREE.MeshStandardMaterial({
    color: 0x86bad4, emissive: 0x2e5870, emissiveIntensity: 0.32, roughness: 0.20, metalness: 0.44,
  }));
  const ocSignMat = new THREE.MeshBasicMaterial({ map: makeOcSignTex() });

  // --- 1. LEFT SIDE (x = -46): Olympian City Mall Podium + Cobalt-Blue Vertical Bays + "Olympian City 奧海城" (photo-3.png!) ---
  const leftX = -46;
  const ocPodium = new THREE.Mesh(new THREE.BoxGeometry(34, 34, 118), mallMat);
  ocPodium.position.set(leftX, 3.0, 0);
  const ocRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(35.4, 1.8, 119.6), stoneMat);
  ocRoofTrim.position.set(leftX, 20.6, 0);
  g.add(ocPodium, ocRoofTrim);

  // Signature projecting deep cobalt-blue vertical glazed bay pilasters along highway face (+X, photo-3.png!)
  for (const bz of [-34, 0, 34]) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(2.4, 32, 8.2), cobaltMat);
    bay.position.set(leftX + 17.2, 3.2, bz);
    g.add(bay);
  }

  // Crisp "Olympian City 奧海城" fascia signage on highway face (+X) and approaching face (+Z)
  const sideSign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 36.0), [ocSignMat, ocSignMat, stoneMat, stoneMat, stoneMat, stoneMat]);
  sideSign.position.set(leftX + 17.8, 17.5, -14);
  const approachSign = new THREE.Mesh(new THREE.BoxGeometry(28.0, 5.2, 0.9), [stoneMat, stoneMat, stoneMat, stoneMat, ocSignMat, ocSignMat]);
  approachSign.position.set(leftX + 2.0, 17.8, 59.4);
  g.add(sideSign, approachSign);

  // --- 2. Unmistakable Cylindrical Silver-White Bank of China Centre (中銀中心) rising right behind Olympian City (photo-3.png!) ---
  const bocTower = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.6, 86, 20), bocMat);
  bocTower.position.set(leftX - 8, 62, -26);
  const bocCrown = new THREE.Mesh(new THREE.CylinderGeometry(12.4, 12.4, 2.2, 20), stoneMat);
  bocCrown.position.set(leftX - 8, 106, -26);
  g.add(bocTower, bocCrown);

  // Flanking Park Avenue / Olympian City residential towers behind left podium
  for (const [tz, th] of [[18, 72], [44, 66]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(17, th, 17), towerMat);
    t.position.set(leftX - 10, 21 + th * 0.5, tz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(17.8, 2.8, 17.8), stoneMat);
    cap.position.set(leftX - 10, 21 + th + 1.4, tz);
    g.add(t, cap);
  }

  // --- 3. ICONIC SINGLE-PYLON CABLE-STAYED PEDESTRIAN SKYBRIDGE across Route 3 (photo-3.png!) ---
  //    Enclosed silver-white & blue-panelled glazed footbridge deck (y = 11.2m) connecting into Olympian City on LEFT,
  //    suspended by diagonal steel stay cables from a towering white pylon mast on the RIGHT shoulder (x = +22.0m)!
  const brDeck = new THREE.Mesh(new THREE.BoxGeometry(58.0, 1.35, 5.0), pylonWhiteMat);
  brDeck.position.set(-4.0, 11.2, 12);
  const brGlass = new THREE.Mesh(new THREE.BoxGeometry(56.0, 2.3, 4.5), bridgeGlassMat);
  brGlass.position.set(-4.0, 12.9, 12);
  const brRoof = new THREE.Mesh(new THREE.BoxGeometry(58.0, 0.72, 5.3), pylonWhiteMat);
  brRoof.position.set(-4.0, 14.3, 12);
  g.add(brDeck, brGlass, brRoof);

  // Signature pale-blue vertical deck fascia ribs along the footbridge (exact photo-3.png detail!)
  for (let rx = -24; rx <= 20; rx += 6.2) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 5.45), cobaltMat);
    rib.position.set(rx, 12.75, 12);
    g.add(rib);
  }

  // Tall Concrete/White Cable-Stayed Pylon Mast on the RIGHT side (x = +22.0m, zero lane clipping!)
  const rightBasePier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 24.0, 5.6), stoneMat);
  rightBasePier.position.set(22.0, -1.0, 12);
  const rightPylonMast = new THREE.Mesh(new THREE.BoxGeometry(2.1, 36.0, 2.6), pylonWhiteMat);
  rightPylonMast.position.set(22.4, 28.5, 12);
  rightPylonMast.rotation.z = -0.05;
  const leftSupportPier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 24.0, 4.8), stoneMat);
  leftSupportPier.position.set(-22.5, -1.0, 12);
  g.add(rightBasePier, rightPylonMast, leftSupportPier);

  // Diagonal Steel Stay Cables fanning cleanly from top of right pylon mast across Route 3 to bridge deck (photo-3.png!)
  for (const cz of [9.7, 14.3]) {
    const cablePairs = [
      [[22.6, 43.5, cz], [-16.0, 14.1, cz]],
      [[22.6, 41.2, cz], [-9.5,  14.1, cz]],
      [[22.6, 38.8, cz], [-3.0,  14.1, cz]],
      [[22.5, 36.4, cz], [ 3.5,  14.1, cz]],
      [[22.4, 34.0, cz], [ 10.0, 14.1, cz]],
    ];
    for (const [p0, p1] of cablePairs) {
      const v0 = new THREE.Vector3(...p0);
      const v1 = new THREE.Vector3(...p1);
      const dir = new THREE.Vector3().subVectors(v1, v0);
      const len = dir.length();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 6), cableMat);
      rod.position.copy(v0).add(v1).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      g.add(rod);
    }
  }

  void textures;
  return g;
}

/**
 * 19. Hong Kong Tunnel Interior Visual Enhancer (Overhead VMS + 4-Lane Green ↓ Signals,
 *     Glowing Emerald Emergency Exit Alcove, Crimson Fire/SOS Bay & Architectural Accent Lighting Arch!).
 *     Placed periodically inside Cheung Tsing Tunnel, Western Harbour Crossing & Central–Wan Chai Bypass!
 */
export function createHkTunnelFeature(THREE, textures, spec = {}) {
  const {
    zh = '西區海底隧道',
    en = 'WESTERN HARBOUR CROSSING · 80',
    accentHex = 0x22d3ee,
    bgHex = '#0a2a1e',
    textHex = '#5aff9e',
    hasArch = false,
    crownY = 8.9,
  } = spec;

  const g = new THREE.Group();
  const darkHousing = markShared(new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.55, metalness: 0.45 }));
  const steelMat = markShared(new THREE.MeshStandardMaterial({ color: 0x627080, roughness: 0.42, metalness: 0.58 }));
  const greenExitMat = markShared(new THREE.MeshBasicMaterial({ color: 0x22f07a }));
  const fireRedMat = markShared(new THREE.MeshStandardMaterial({ color: 0xd92424, emissive: 0x5c0a0a, emissiveIntensity: 0.45, roughness: 0.38 }));
  const sosAmberMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff9f1c }));
  const accentLedMat = new THREE.MeshBasicMaterial({ color: accentHex });

  // 1. Overhead Illuminated VMS / Directional Highway Sign mounted flush below ceiling (y = 6.9..8.4m, 100% clear!)
  const vmsTex = makeHkBannerCanvasTex(THREE, zh, en, bgHex, textHex, '#ffd65a', 1024, 176);
  const vmsMat = new THREE.MeshBasicMaterial({ map: vmsTex });
  const vmsBox = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.55, 0.34), [
    darkHousing, darkHousing, darkHousing, darkHousing, vmsMat, vmsMat,
  ]);
  vmsBox.position.set(0, crownY - 1.45, 0);
  const mountBar = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.22, 0.28), steelMat);
  mountBar.position.set(0, crownY - 0.52, 0);
  g.add(vmsBox, mountBar);

  // 4 Overhead Glowing Green ↓ Lane-Control Signal Boxes across all 4 lanes
  const arrowTex = makeHkNeonSignTex(THREE, ['↓'], '#071c12', '#2aff88', '#2aff88', null, 128, 128);
  const arrowMat = new THREE.MeshBasicMaterial({ map: arrowTex });
  for (const lx of [-7.8, -2.6, 2.6, 7.8]) {
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.26), [
      darkHousing, darkHousing, darkHousing, darkHousing, arrowMat, arrowMat,
    ]);
    sig.position.set(lx, crownY - 2.62, 0.05);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.9, 0.10), steelMat);
    strut.position.set(lx, crownY - 2.0, 0.05);
    g.add(sig, strut);
  }

  // 2. Left Wall: Glowing Emerald Emergency Cross-Passage Exit Door Alcove ("EXIT 緊急出口")
  const exitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 2.6), greenExitMat);
  exitFrame.position.set(-13.72, 2.6, 0);
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.85, 1.85), darkHousing);
  exitDoor.position.set(-13.68, 2.35, 0);
  const exitSignTex = makeHkNeonSignTex(THREE, ['EXIT', '緊急出口'], '#0b5c2e', '#ffffff', '#6bffaa', null, 256, 128);
  const exitSignMat = new THREE.MeshBasicMaterial({ map: exitSignTex });
  const exitBanner = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 2.1), [
    exitSignMat, exitSignMat, darkHousing, darkHousing, darkHousing, darkHousing,
  ]);
  exitBanner.position.set(-13.55, 4.75, 0);
  g.add(exitFrame, exitDoor, exitBanner);

  // 3. Right Wall: Crimson Fire-Hydrant Cabinet + Glowing Orange SOS Emergency Phone Alcove
  const fireCab = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.6, 2.1), fireRedMat);
  fireCab.position.set(13.70, 2.25, 0);
  const sosLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 1.6), sosAmberMat);
  sosLight.position.set(13.66, 4.15, 0);
  const sosSignTex = makeHkNeonSignTex(THREE, ['SOS', '緊急電話'], '#8c2208', '#ffffff', '#ffd452', null, 256, 128);
  const sosSignMat = new THREE.MeshBasicMaterial({ map: sosSignTex });
  const sosBanner = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 2.0), [
    sosSignMat, sosSignMat, darkHousing, darkHousing, darkHousing, darkHousing,
  ]);
  sosBanner.position.set(13.55, 5.05, 0);
  g.add(fireCab, sosLight, sosBanner);

  // 4. Dual Suspended Overhead Tunnel Ventilation Jet Fans (classic HK highway tunnel ceiling detail!)
  for (const fx of [-5.8, 5.8]) {
    const fanBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.2, 10), steelMat);
    fanBody.rotation.x = Math.PI * 0.5;
    fanBody.position.set(fx, crownY - 1.15, 11.5);
    const fanRim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.24, 10), darkHousing);
    fanRim.rotation.x = Math.PI * 0.5;
    fanRim.position.set(fx, crownY - 1.15, 13.05);
    const fanStrut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.35), darkHousing);
    fanStrut.position.set(fx, crownY - 0.42, 11.5);
    g.add(fanBody, fanRim, fanStrut);
  }

  // 5. Optional Dramatic Illuminated Architectural Portal Rib Arch (breaks tunnel monotony in Bypass & WHC!)
  if (hasArch) {
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, crownY - 0.8, 0.65), accentLedMat);
      col.position.set(sx * 13.58, (crownY + 0.8) * 0.5, 4.5);
      g.add(col);
    }
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.36, 0.65), accentLedMat);
    topArch.position.set(0, crownY - 0.18, 4.5);
    g.add(topArch);
  }

  void textures;
  return g;
}

// Keep legacy standalone exports safe in case anything imports them
export function createPalmTree(THREE, neon = false, heightScale = 1) {
  const tpl = getBiomePropTemplates(THREE, { glow: null, canyonRock: null, canyonRockRoughness: null, canyonRockBump: null });
  const grp = buildInstancedPropLayers(THREE, neon ? tpl.neonPalm : tpl.palm, [{ x: 0, y: 0, z: 0, sx: heightScale, sy: heightScale, sz: heightScale }]);
  return grp;
}
export function createPineTree(THREE, scale = 1) {
  const tpl = getBiomePropTemplates(THREE, { glow: null, canyonRock: null, canyonRockRoughness: null, canyonRockBump: null });
  return buildInstancedPropLayers(THREE, tpl.pine, [{ x: 0, y: 0, z: 0, sx: scale, sy: scale, sz: scale }]);
}
export function createCactus(THREE, scale = 1) {
  const tpl = getBiomePropTemplates(THREE, { glow: null, canyonRock: null, canyonRockRoughness: null, canyonRockBump: null });
  return buildInstancedPropLayers(THREE, tpl.cactus, [{ x: 0, y: 0, z: 0, sx: scale, sy: scale, sz: scale }]);
}
export function createMesaRock(THREE, scale = 1, colorHex = 0xb85e3c) {
  const tpl = getBiomePropTemplates(THREE, { glow: null, canyonRock: null, canyonRockRoughness: null, canyonRockBump: null });
  return buildInstancedPropLayers(THREE, tpl.alpineRock, [{ x: 0, y: 0, z: 0, sx: scale, sy: scale, sz: scale, color: colorHex }]);
}
export function createBeachUmbrella(THREE, colorHex = 0xf24b4b) {
  const tpl = getBiomePropTemplates(THREE, { glow: null, canyonRock: null, canyonRockRoughness: null, canyonRockBump: null });
  return buildInstancedPropLayers(THREE, tpl.umbrella, [{ x: 0, y: 0, z: 0, rz: 0.14, color: colorHex }]);
}
export function createSailboat(THREE) {
  const tpl = getBiomePropTemplates(THREE, { glow: null, canyonRock: null, canyonRockRoughness: null, canyonRockBump: null });
  return buildInstancedPropLayers(THREE, tpl.sailboat, [{ x: 0, y: 0, z: 0 }]);
}
export function createStreetLamp(THREE, textures, side = -1) {
  const tpl = getBiomePropTemplates(THREE, textures);
  return buildInstancedPropLayers(THREE, side < 0 ? tpl.streetLampLeftLit : tpl.streetLampRightLit, [{ x: 0, y: 0, z: 0 }]);
}
