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
    metalness: 0.32,
    roughness: 0.05,
    transparent: true,
    opacity: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.85,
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

  // 1. Wide, low-slung Pininfarina wedge lower body profile
  // Shape coords: (X -> rotated to -Z forward), (Y -> up)
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-2.04, 0.20);  // rear diffuser base
  wedgeShape.lineTo(-2.10, 0.72);  // vertical rear fascia lip (bevel outer wall ends at z=2.155)
  wedgeShape.lineTo(-2.00, 0.84);  // rear deck trailing edge
  wedgeShape.lineTo(-0.56, 0.86);  // rear deck shoulder
  wedgeShape.lineTo(-0.20, 0.84);  // beltline cabin flank
  wedgeShape.lineTo(0.86, 0.76);   // base of A-pillar
  wedgeShape.lineTo(1.78, 0.52);   // sweeping low wedge hood
  wedgeShape.lineTo(2.22, 0.31);   // ultra-low F40 nose cone
  wedgeShape.lineTo(2.14, 0.18);   // front splitter chin
  wedgeShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.055,
    bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -0.89);
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.rotateY(Math.PI); // Now nose (+2.22) sits at -Z forward, rear (-2.20) at +Z toward chase cam!
  const mainBody = new THREE.Mesh(bodyGeo, paintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // Continuous black horizontal F40 beltline groove wrapping sides & front nose
  for (const side of [-1, 1]) {
    const sideBelt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 4.30), beltlineMat);
    sideBelt.position.set(side * 0.995, 0.50, -0.02);
    bodyGroup.add(sideBelt);

    // Side skirt rocker panel
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 2.02), blackTrimMat);
    skirt.position.set(side * 0.95, 0.22, 0.0);
    bodyGroup.add(skirt);

    // Wide sculpted rear haunches (signature F40 track width flush to transom!)
    const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 1.98), paintMat);
    rearFender.position.set(side * 0.87, 0.58, 1.18);
    rearFender.castShadow = true;
    bodyGroup.add(rearFender);

    // Slight upper rear fender flare rounding into wing uprights
    const haunchLip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 1.88), paintMat);
    haunchLip.position.set(side * 0.86, 0.83, 1.15);
    bodyGroup.add(haunchLip);

    // Front fender flare arch
    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.31, 1.38), paintMat);
    frontFender.position.set(side * 0.85, 0.49, -1.25);
    frontFender.castShadow = true;
    bodyGroup.add(frontFender);

    // Recessed dual side NACA ducts (lower door cooling duct + upper rear haunch intercooler scoop)
    const lowerDuct = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.68), blackTrimMat);
    lowerDuct.position.set(side * 1.01, 0.38, 0.18);
    bodyGroup.add(lowerDuct);

    const upperNaca = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.58), blackTrimMat);
    upperNaca.position.set(side * 1.02, 0.66, 0.48);
    upperNaca.rotation.x = 0.08;
    bodyGroup.add(upperNaca);

    // Sculpted body-colored aero lip framing upper NACA scoop
    const nacaLip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.54), paintMat);
    nacaLip.position.set(side * 1.055, 0.74, 0.48);
    bodyGroup.add(nacaLip);

    // Low aerodynamic Pininfarina side wing mirrors mounted near A-pillar
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.038, 0.06), paintMat);
    stalk.position.set(side * 0.94, 0.86, -0.52);
    bodyGroup.add(stalk);
    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.09, 0.13), paintMat);
    mirrorHousing.position.set(side * 1.06, 0.89, -0.50);
    bodyGroup.add(mirrorHousing);
  }

  // Front black beltline wrap, splitter, radiator intake, Ferrari badge, pop-up headlight seams & hood NACA ducts
  const frontBelt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.045, 0.06), beltlineMat);
  frontBelt.position.set(0, 0.38, -2.23);
  bodyGroup.add(frontBelt);

  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.05, 0.24), blackTrimMat);
  frontSplitter.position.set(0, 0.19, -2.14);
  bodyGroup.add(frontSplitter);

  const fGrille = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 0.08), rearMeshMat);
  fGrille.position.set(0, 0.27, -2.23);
  bodyGroup.add(fGrille);

  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.10, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xfad23c, metalness: 0.78, roughness: 0.18 })
  );
  badge.position.set(0, 0.44, -2.12);
  badge.rotation.x = -0.25;
  bodyGroup.add(badge);

  for (const hx of [-0.62, 0.62]) {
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
      new THREE.BoxGeometry(0.30, 0.085, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 1.25 })
    );
    fogLamp.position.set(hx, 0.37, -2.20);
    bodyGroup.add(fogLamp);

    // Twin recessed hood NACA ducts
    const hoodDuct = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.32), blackTrimMat);
    hoodDuct.position.set(hx * 0.58, 0.65, -1.26);
    hoodDuct.rotation.x = 0.22;
    bodyGroup.add(hoodDuct);
  }

  // 2. Coupe Cabin Roof, Tinted Windows & Interior Seats
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.90), paintMat);
  roof.position.set(0, 1.13, 0.06);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Dark cabin tub + twin red F40 bucket seats visible through tinted windows
  const cabinTub = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.26, 1.10), blackTrimMat);
  cabinTub.position.set(0, 0.72, 0.02);
  bodyGroup.add(cabinTub);
  const f40SeatMat = new THREE.MeshStandardMaterial({ color: 0xb81820, roughness: 0.72 });
  for (const sx of [-0.34, 0.34]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.16), f40SeatMat);
    seat.position.set(sx, 0.90, 0.26);
    seat.rotation.x = -0.18;
    bodyGroup.add(seat);
  }

  // Tinted raked front windshield (positive rotation.x rakes smoothly backward from hood cowl to roof edge)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.58, 0.028), glassMat);
  windshield.position.set(0, 0.955, -0.625);
  windshield.rotation.x = 0.93;
  bodyGroup.add(windshield);

  // Matte-black windshield cowl & roof-header rubber seals for flush glazing seams
  const cowlSeal = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.036, 0.055), blackTrimMat);
  cowlSeal.position.set(0, 0.78, -0.855);
  bodyGroup.add(cowlSeal);
  const headerSeal = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.032, 0.055), blackTrimMat);
  headerSeal.position.set(0, 1.12, -0.39);
  bodyGroup.add(headerSeal);

  const upAxis = new THREE.Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    // Symmetric A-pillar aligned directly from cowl (side*0.72, 0.78, -0.86) to roof corner (side*0.68, 1.13, -0.39)
    const pBase = new THREE.Vector3(side * 0.715, 0.78, -0.86);
    const pTop = new THREE.Vector3(side * 0.675, 1.13, -0.39);
    const pDir = new THREE.Vector3().subVectors(pTop, pBase);
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.056, pDir.length() + 0.02, 0.056), paintMat);
    aPillar.position.copy(pBase).add(pTop).multiplyScalar(0.5);
    aPillar.quaternion.setFromUnitVectors(upAxis, pDir.normalize());
    bodyGroup.add(aPillar);

    // Recessed smoked side coupe glass + black frame/B-pillar trim + classic F40 horizontal divider
    const sGlass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.31, 0.88), glassMat);
    sGlass.position.set(side * 0.705, 0.965, 0.03);
    sGlass.rotation.z = side * 0.16;
    bodyGroup.add(sGlass);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.31, 0.065), blackTrimMat);
    bPillar.position.set(side * 0.71, 0.965, 0.455);
    bPillar.rotation.z = side * 0.16;
    bodyGroup.add(bPillar);

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.90), blackTrimMat);
    topFrame.position.set(side * 0.68, 1.11, 0.03);
    bodyGroup.add(topFrame);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.86), blackTrimMat);
    bar.position.set(side * 0.715, 0.915, 0.03);
    bodyGroup.add(bar);

    // Rear fastback flying-buttress C-pillar sweeping down into engine deck
    const buttressShape = new THREE.Shape();
    buttressShape.moveTo(0, 0.26);
    buttressShape.lineTo(1.52, 0.0);
    buttressShape.lineTo(1.52, 0.06);
    buttressShape.lineTo(0.08, 0.32);
    buttressShape.closePath();
    const bGeo = new THREE.ExtrudeGeometry(buttressShape, { depth: 0.14, bevelEnabled: false });
    bGeo.rotateY(-Math.PI / 2);
    const buttress = new THREE.Mesh(bGeo, paintMat);
    buttress.position.set(side * 0.71 + 0.07, 0.83, 0.48);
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

    // Quad circular taillight glow & additive brakeLightFlares
    const glowInt = braking ? 3.8 : boosting ? 2.4 : 1.35;
    brakeLightMat.emissiveIntensity = glowInt;
    const hOpacity = braking ? 0.94 : boosting ? 0.68 : 0.36;
    const hScale = braking ? 0.88 : boosting ? 0.64 : 0.44;
    for (const flare of brakeLightFlares) {
      flare.material.opacity = hOpacity;
      flare.scale.set(hScale, hScale, 1);
    }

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

    // Subtle damage pulse without breaking gloss Rosso Corsa clearcoat
    if (damageFlash > 0.02) {
      paintMat.emissive.setHex(0xff5233);
      paintMat.emissiveIntensity = damageFlash * 0.85;
    } else {
      paintMat.emissive.setHex(0x1c0100);
      paintMat.emissiveIntensity = 0.14;
    }
  };

  // 6. Zero-Shadow Additive Headlight Cones & Forward Asphalt Light-Pool Planes (Midnight C1 / Tunnel / Port)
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
  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.glow,
    color: 0xffe9b8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lensFlareMat = new THREE.SpriteMaterial({
    map: textures.glow,
    color: 0xfff6dc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coneGeo = new THREE.ConeGeometry(1.75, 18.0, 12, 1, true);
  coneGeo.rotateX(Math.PI / 2); // apex at origin, opens toward -Z? Wait: +Y apex -> rotateX(+PI/2) puts apex at +Z, base at -Z!
  coneGeo.translate(0, 0, -9.0);
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(coneGeo, beamConeMat);
    beam.position.set(side * 0.64, 0.44, -2.20);
    beam.rotation.x = -0.045;
    beam.rotation.y = side * -0.025;
    headlightGroup.add(beam);

    const flare = new THREE.Sprite(lensFlareMat);
    flare.position.set(side * 0.64, 0.44, -2.26);
    flare.scale.set(0.95, 0.65, 1);
    headlightGroup.add(flare);
  }
  const poolGeo = new THREE.PlaneGeometry(7.2, 24.0);
  poolGeo.rotateX(-Math.PI / 2);
  const asphaltPool = new THREE.Mesh(poolGeo, poolMat);
  asphaltPool.position.set(0, 0.045, -13.2);
  headlightGroup.add(asphaltPool);
  headlightGroup.visible = false;
  bodyGroup.add(headlightGroup);

  let _headlightIntensity = 0;
  const setHeadlightsIntensity = (amount = 0) => {
    const v = Math.max(0, Math.min(1, Number(amount) || 0));
    _headlightIntensity = v;
    headlightGroup.visible = v > 0.01;
    beamConeMat.opacity = v * 0.14;
    poolMat.opacity = v * 0.34;
    lensFlareMat.opacity = v * 0.85;
  };

  return {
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
    rearLeftContact,
    rearRightContact,
    diffuserEdge,
    exhaustLeft,
    exhaustCenter,
    exhaustRight,
    headlightGroup,
    setHeadlightsIntensity,
    getHeadlightsIntensity: () => _headlightIntensity,
    update,
  };
}

// ============================================================================
// DIVERSIFIED 1980s TRAFFIC VEHICLES (SHARED GEOMETRIES & MATERIALS)
// ============================================================================
const TRAFFIC_PLATES = ['PCH 84', 'LAX 92', 'SUN 86', 'C2C 06', 'BAY 88'];

function getTrafficAssets(THREE, textures) {
  const cache = getCache(THREE);
  if (cache.traffic) return cache.traffic;

  const box = (w, h, d) => markShared(new THREE.BoxGeometry(w, h, d));
  const tireGeo = (r, w) => {
    const g = new THREE.CylinderGeometry(r, r, w, 14);
    g.rotateZ(Math.PI / 2);
    return markShared(g);
  };
  const rimGeo = (r, w) => {
    const g = new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 12);
    g.rotateZ(Math.PI / 2);
    return markShared(g);
  };

  // Sculpted 1980s wedge coupe side profile
  const coupeShape = new THREE.Shape();
  coupeShape.moveTo(-2.12, 0.24);
  coupeShape.lineTo(-2.16, 0.72);
  coupeShape.lineTo(-1.32, 0.84);
  coupeShape.lineTo(-0.48, 1.16);
  coupeShape.lineTo(0.46, 1.16);
  coupeShape.lineTo(0.96, 0.78);
  coupeShape.lineTo(2.14, 0.56);
  coupeShape.lineTo(2.12, 0.24);
  coupeShape.closePath();
  const coupeBodyGeo = new THREE.ExtrudeGeometry(coupeShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  coupeBodyGeo.translate(0, 0, -0.89);
  coupeBodyGeo.rotateY(-Math.PI / 2);
  coupeBodyGeo.rotateY(Math.PI);
  markShared(coupeBodyGeo);

  const plates = TRAFFIC_PLATES.map((txt) =>
    markShared(new THREE.MeshBasicMaterial({ map: markShared(textures.makePlateTexture(txt)) }))
  );

  const shadowMat = markShared(new THREE.MeshBasicMaterial({
    color: 0x050810,
    map: textures.glow,
    transparent: true,
    opacity: 0.60,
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

  const assets = {
    bodyMats: new Map(),
    getBodyMat(hex) {
      let m = this.bodyMats.get(hex);
      if (!m) {
        m = markShared(new THREE.MeshPhysicalMaterial({
          color: hex,
          metalness: 0.30,
          roughness: 0.24,
          clearcoat: 0.78,
          clearcoatRoughness: 0.12,
        }));
        this.bodyMats.set(hex, m);
      }
      return m;
    },
    glassMat: markShared(new THREE.MeshStandardMaterial({ color: 0x1a2838, roughness: 0.12, metalness: 0.68 })),
    chromeMat: markShared(new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.88, roughness: 0.2 })),
    trimMat: markShared(new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.78, metalness: 0.16 })),
    creamMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.50 })),
    tanMat: markShared(new THREE.MeshStandardMaterial({ color: 0x9c6230, roughness: 0.74 })),
    tailMat: markShared(new THREE.MeshStandardMaterial({ color: 0xff2626, emissive: 0xff1818, emissiveIntensity: 1.55 })),
    headMat: markShared(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 1.40 })),
    tireMat: markShared(new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.88 })),
    rimMat: markShared(new THREE.MeshStandardMaterial({ color: 0xcbd4e0, metalness: 0.86, roughness: 0.22 })),
    shadowMat,
    tailFlareMat,
    plates,
    geos: {
      coupeBody: coupeBodyGeo,
      coupeGlass: box(1.56, 0.30, 1.38),
      coupeSpoiler: box(1.78, 0.05, 0.22),
      sedanLower: box(1.88, 0.56, 4.42),
      sedanCab: box(1.66, 0.52, 2.18),
      sedanGlass: box(1.70, 0.36, 1.98),
      sedanRub: box(1.92, 0.06, 4.30),
      convBase: box(1.92, 0.56, 4.28),
      convWs: box(1.66, 0.38, 0.08),
      convSeat: box(0.42, 0.36, 0.16),
      convTonneau: box(1.68, 0.12, 0.62),
      vanBody: box(2.02, 1.48, 4.82),
      vanRoof: box(1.94, 0.26, 4.66),
      vanStripe: box(2.05, 0.14, 4.84),
      vanWinRear: box(1.66, 0.48, 0.08),
      vanWinFront: box(1.78, 0.50, 0.08),
      vanSideWin: box(2.05, 0.44, 1.72),
      pickupBed: box(1.96, 0.64, 4.74),
      pickupCab: box(1.82, 0.68, 1.92),
      pickupLiner: box(1.70, 0.12, 1.88),
      pickupWin: box(1.62, 0.42, 0.08),
      pickupRoll: box(1.62, 0.46, 0.10),
      bumper: box(1.96, 0.12, 0.16),
      bumperWide: box(2.08, 0.13, 0.16),
      tail: box(0.32, 0.13, 0.06),
      head: box(0.28, 0.13, 0.06),
      plate: markShared(new THREE.PlaneGeometry(0.46, 0.18)),
      shadow: (() => {
        const sg = new THREE.PlaneGeometry(1, 1);
        sg.rotateX(-Math.PI / 2);
        return markShared(sg);
      })(),
      tire31: tireGeo(0.31, 0.24),
      rim31: rimGeo(0.31, 0.24),
      tire34: tireGeo(0.34, 0.26),
      rim34: rimGeo(0.34, 0.26),
    },
  };
  cache.traffic = assets;
  return assets;
}

export function createTrafficCar(THREE, textures, variant = 'sedan', paintHex = 0x2a88d8, idx = 0) {
  const a = getTrafficAssets(THREE, textures);
  const g = new THREE.Group();
  const bodyMat = a.getBodyMat(paintHex);

  let len = 4.42;
  let wid = 1.88;
  let wheelBaseHalf = 1.32;
  let wheelR = 0.31;

  if (variant === 'van') {
    len = 4.82;
    wid = 2.02;
    wheelBaseHalf = 1.50;
    wheelR = 0.34;
    const body = new THREE.Mesh(a.geos.vanBody, bodyMat);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    g.add(body);
    const roof = new THREE.Mesh(a.geos.vanRoof, a.creamMat);
    roof.position.set(0, 1.78, 0.04);
    g.add(roof);
    const stripe = new THREE.Mesh(a.geos.vanStripe, a.creamMat);
    stripe.position.set(0, 0.86, 0);
    g.add(stripe);
    const rWin = new THREE.Mesh(a.geos.vanWinRear, a.glassMat);
    rWin.position.set(0, 1.32, len / 2 + 0.02);
    g.add(rWin);
    const fWin = new THREE.Mesh(a.geos.vanWinFront, a.glassMat);
    fWin.position.set(0, 1.30, -len / 2 - 0.01);
    g.add(fWin);
    const sWin = new THREE.Mesh(a.geos.vanSideWin, a.glassMat);
    sWin.position.set(0, 1.32, -0.55);
    g.add(sWin);
  } else if (variant === 'pickup') {
    len = 4.74;
    wid = 1.96;
    wheelBaseHalf = 1.52;
    wheelR = 0.34;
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
    const base = new THREE.Mesh(a.geos.convBase, bodyMat);
    base.position.set(0, 0.58, 0);
    base.castShadow = true;
    g.add(base);
    const ws = new THREE.Mesh(a.geos.convWs, a.glassMat);
    ws.position.set(0, 0.99, -0.56);
    ws.rotation.x = -0.62;
    g.add(ws);
    for (const sx of [-0.42, 0.42]) {
      const seat = new THREE.Mesh(a.geos.convSeat, a.tanMat);
      seat.position.set(sx, 0.94, 0.28);
      g.add(seat);
    }
    const tonneau = new THREE.Mesh(a.geos.convTonneau, a.tanMat);
    tonneau.position.set(0, 0.89, 0.92);
    g.add(tonneau);
  } else if (variant === 'coupe') {
    len = 4.30;
    wid = 1.90;
    const body = new THREE.Mesh(a.geos.coupeBody, bodyMat);
    body.castShadow = true;
    g.add(body);
    const glass = new THREE.Mesh(a.geos.coupeGlass, a.glassMat);
    glass.position.set(0, 1.00, 0.04);
    g.add(glass);
    const spoiler = new THREE.Mesh(a.geos.coupeSpoiler, a.trimMat);
    spoiler.position.set(0, 0.84, 2.02);
    g.add(spoiler);
  } else {
    // Classic boxy 3-box 1980s sedan
    len = 4.42;
    wid = 1.88;
    const base = new THREE.Mesh(a.geos.sedanLower, bodyMat);
    base.position.set(0, 0.58, 0);
    base.castShadow = true;
    g.add(base);
    const rub = new THREE.Mesh(a.geos.sedanRub, a.trimMat);
    rub.position.set(0, 0.54, 0);
    g.add(rub);
    const cab = new THREE.Mesh(a.geos.sedanCab, bodyMat);
    cab.position.set(0, 1.12, 0.05);
    cab.castShadow = true;
    g.add(cab);
    const glass = new THREE.Mesh(a.geos.sedanGlass, a.glassMat);
    glass.position.set(0, 1.12, 0.05);
    g.add(glass);
  }

  // Grounded contact shadow plane
  const shadow = new THREE.Mesh(a.geos.shadow, a.shadowMat);
  shadow.scale.set(wid + 0.55, 1, len + 0.65);
  shadow.position.y = 0.026;
  g.add(shadow);

  // Chrome bumpers
  const bumpGeo = wid > 1.95 ? a.geos.bumperWide : a.geos.bumper;
  const rBump = new THREE.Mesh(bumpGeo, a.chromeMat);
  rBump.position.set(0, 0.36, len / 2 + 0.03);
  g.add(rBump);
  const fBump = new THREE.Mesh(bumpGeo, a.chromeMat);
  fBump.position.set(0, 0.36, -len / 2 - 0.03);
  g.add(fBump);

  // Active emissive taillights + subtle additive rear flare sprites + emissive headlights
  for (const tx of [-wid * 0.36, wid * 0.36]) {
    const tl = new THREE.Mesh(a.geos.tail, a.tailMat);
    tl.position.set(tx, 0.62, len / 2 + 0.025);
    g.add(tl);

    const fl = new THREE.Sprite(a.tailFlareMat);
    fl.position.set(tx, 0.62, len / 2 + 0.14);
    fl.scale.set(0.46, 0.34, 1);
    g.add(fl);

    const hl = new THREE.Mesh(a.geos.head, a.headMat);
    hl.position.set(tx, 0.56, -len / 2 - 0.025);
    g.add(hl);
  }

  const plate = new THREE.Mesh(a.geos.plate, a.plates[idx % a.plates.length]);
  plate.position.set(0, 0.56, len / 2 + 0.045);
  g.add(plate);

  // 4 Spinning shared-geometry wheels
  const tGeo = wheelR > 0.32 ? a.geos.tire34 : a.geos.tire31;
  const rGeo = wheelR > 0.32 ? a.geos.rim34 : a.geos.rim31;
  const wheels = [];
  for (const wx of [-wid * 0.48, wid * 0.48]) {
    for (const wz of [-wheelBaseHalf, wheelBaseHalf]) {
      const wg = new THREE.Group();
      wg.position.set(wx, wheelR, wz);
      wg.add(new THREE.Mesh(tGeo, a.tireMat));
      wg.add(new THREE.Mesh(rGeo, a.rimMat));
      g.add(wg);
      wheels.push(wg);
    }
  }

  return { group: g, wheels, wheelR };
}

// ============================================================================
// CACHED MERGED-LAYER BIOME PROP TEMPLATES FOR INSTANCED RENDERING
// ============================================================================
export function getBiomePropTemplates(THREE, textures) {
  const cache = getCache(THREE);
  if (cache.props) return cache.props;
  const ht = getHelperTextures(THREE);

  // --- 1. Curved Multi-Segment Palm Tree (normal + neon) ---
  const buildPalmGeoSet = () => {
    const trunkParts = [];
    const frondParts = [];
    const cocoParts = [];
    const segs = 8;
    const lean = 1.55;
    let py = 0;
    let px = 0;
    for (let i = 0; i < segs; i++) {
      const rBot = 0.34 - i * 0.026;
      const rTop = 0.30 - i * 0.026;
      const segH = 1.38;
      const cyl = new THREE.CylinderGeometry(rTop, rBot, segH, 7);
      const nx = Math.pow(i / segs, 1.55) * lean;
      cyl.rotateZ(-((nx - px) / segH) * 0.85);
      cyl.translate(nx, py + segH * 0.5, 0);
      trunkParts.push(cyl);
      py += segH * 0.93;
      px = nx;
    }

    // 10 arched double-tier layered palm fronds
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0);
    fShape.quadraticCurveTo(1.75, 0.78, 4.35, -0.92);
    fShape.quadraticCurveTo(2.05, 0.14, 0, -0.16);
    fShape.closePath();
    for (let f = 0; f < 10; f++) {
      const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.08, bevelEnabled: false });
      fGeo.scale(0.95, 0.95, 1.45);
      fGeo.rotateZ(f < 5 ? 0.18 : -0.14);
      fGeo.rotateX(f % 2 === 0 ? 0.12 : -0.10);
      fGeo.rotateY((f * Math.PI * 2) / 10 + (f >= 5 ? 0.31 : 0));
      fGeo.translate(px, py, 0);
      frondParts.push(fGeo);
    }

    for (let c = 0; c < 3; c++) {
      const a = (c * Math.PI * 2) / 3;
      const coco = new THREE.SphereGeometry(0.22, 6, 5);
      coco.translate(px + Math.cos(a) * 0.34, py - 0.18, Math.sin(a) * 0.34);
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

  // --- 5. Towering Ribbed Redwood Tree ---
  const rwTrunkParts = [
    (() => { const b = new THREE.CylinderGeometry(0.62, 0.98, 4.5, 9); b.translate(0, 2.25, 0); return b; })(),
    (() => { const u = new THREE.CylinderGeometry(0.32, 0.62, 11.5, 8); u.translate(0, 10.2, 0); return u; })(),
  ];
  const rwCanopyParts = [
    (() => { const c = new THREE.ConeGeometry(3.4, 4.8, 8); c.translate(0, 7.6, 0); return c; })(),
    (() => { const c = new THREE.ConeGeometry(2.9, 4.4, 8); c.translate(0, 10.2, 0); return c; })(),
    (() => { const c = new THREE.ConeGeometry(2.3, 4.0, 8); c.translate(0, 12.6, 0); return c; })(),
    (() => { const c = new THREE.ConeGeometry(1.6, 3.6, 7); c.translate(0, 14.9, 0); return c; })(),
    (() => { const c = new THREE.ConeGeometry(1.0, 2.8, 7); c.translate(0, 16.8, 0); return c; })(),
  ];
  const rwTrunkGeo = mergeGeometries(THREE, rwTrunkParts);
  const rwCanopyGeo = mergeGeometries(THREE, rwCanopyParts);
  [...rwTrunkParts, ...rwCanopyParts].forEach((g) => g.dispose());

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

  // --- 7. Evergreen Pine Tree ---
  const pineTrunkGeo = markShared(new THREE.CylinderGeometry(0.28, 0.38, 2.2, 7));
  pineTrunkGeo.translate(0, 1.1, 0);
  const pineLeafParts = [
    (() => { const c = new THREE.ConeGeometry(2.6, 3.6, 7); c.translate(0, 3.0, 0); return c; })(),
    (() => { const c = new THREE.ConeGeometry(2.1, 3.2, 7); c.translate(0, 5.2, 0); return c; })(),
    (() => { const c = new THREE.ConeGeometry(1.45, 2.9, 7); c.translate(0, 7.2, 0); return c; })(),
  ];
  const pineLeafGeo = mergeGeometries(THREE, pineLeafParts);
  pineLeafParts.forEach((g) => g.dispose());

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
      { geometry: rwCanopyGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1e5c38, roughness: 0.82 })), castShadow: true },
    ],
    canyonMesa: [
      { geometry: mesaGeo, material: canyonRockMat, castShadow: true, receiveShadow: true, useInstanceColor: true },
    ],
    alpineRock: [
      { geometry: mesaGeo, material: alpineRockMat, castShadow: true, receiveShadow: true, useInstanceColor: true },
    ],
    pine: [
      { geometry: pineTrunkGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x54341e, roughness: 0.90 })), castShadow: true },
      { geometry: pineLeafGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x1f6444, roughness: 0.80 })), castShadow: true },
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
        (() => { const t = new THREE.CylinderGeometry(0.24, 0.42, 4.8, 7); t.rotateZ(-0.18); t.translate(0.38, 2.4, 0); return t; })(),
        (() => { const b = new THREE.CylinderGeometry(0.14, 0.22, 2.8, 6); b.rotateZ(-0.62); b.translate(1.4, 4.2, 0); return b; })(),
      ];
      const fParts = [
        (() => { const c = new THREE.SphereGeometry(2.2, 7, 5); c.scale(1.35, 0.46, 0.95); c.translate(0.9, 5.2, 0); return c; })(),
        (() => { const c = new THREE.SphereGeometry(1.7, 7, 5); c.scale(1.3, 0.42, 0.9); c.translate(2.3, 4.9, 0.3); return c; })(),
        (() => { const c = new THREE.SphereGeometry(1.5, 6, 5); c.scale(1.2, 0.44, 0.9); c.translate(-0.4, 5.6, -0.3); return c; })(),
      ];
      const tGeo = mergeGeometries(THREE, tParts);
      const fGeo = mergeGeometries(THREE, fParts);
      [...tParts, ...fParts].forEach((g) => g.dispose());
      return [
        { geometry: tGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.92 })), castShadow: true },
        { geometry: fGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x264c38, roughness: 0.80 })), castShadow: true },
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
        (() => { const c = new THREE.BoxGeometry(2.6, 16.0, 2.2); c.translate(-8.0, -8.1, 0); return c; })(),
        (() => { const c = new THREE.BoxGeometry(2.6, 16.0, 2.2); c.translate(8.0, -8.1, 0); return c; })(),
        (() => { const cap = new THREE.BoxGeometry(24.0, 1.6, 2.8); cap.translate(0, -0.85, 0); return cap; })(),
      ];
      const geo = mergeGeometries(THREE, pParts);
      pParts.forEach((g) => g.dispose());
      return [{ geometry: geo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x4b5568, roughness: 0.85, metalness: 0.12 })) }];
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

    // --- 19. Tokyo C1 Loop (Midnight): Jersey Sound Wall, Curved Sodium Lamps & Midnight Skyscrapers ---
    tokyoJerseyWall: (() => {
      const wParts = [
        // Deep -14 buried viaduct concrete skirt
        (() => { const s = new THREE.BoxGeometry(1.4, 14.0, 10.4); s.translate(0, -7.0, 0); return s; })(),
        // Sloped concrete jersey barrier base
        (() => { const j = new THREE.BoxGeometry(0.95, 1.15, 10.4); j.translate(0, 0.58, 0); return j; })(),
        // Upper ribbed expressway acoustic sound wall
        (() => { const a = new THREE.BoxGeometry(0.32, 1.75, 10.4); a.translate(0, 2.02, 0); return a; })(),
        // Vertical steel H-posts every 5m
        (() => { const p1 = new THREE.BoxGeometry(0.46, 2.85, 0.28); p1.translate(0, 1.48, -2.6); return p1; })(),
        (() => { const p2 = new THREE.BoxGeometry(0.46, 2.85, 0.28); p2.translate(0, 1.48, 2.6); return p2; })(),
      ];
      const geo = mergeGeometries(THREE, wParts);
      wParts.forEach((g) => g.dispose());
      return [{ geometry: geo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x626b78, roughness: 0.86, metalness: 0.14 })), receiveShadow: true }];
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
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c6676, metalness: 0.65, roughness: 0.38 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffb347 })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff8c24,
            map: textures.glow,
            transparent: true,
            opacity: 0.62,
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
        { geometry: poleGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x5c6676, metalness: 0.65, roughness: 0.38 })) },
        { geometry: bulbGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffb347 })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff8c24,
            map: textures.glow,
            transparent: true,
            opacity: 0.62,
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
        emissiveIntensity: 1.35,
        roughness: 0.42,
        metalness: 0.35,
      }));
      return [
        { geometry: bGeo, material: towerMat, useInstanceColor: true },
        { geometry: roofGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x162034, roughness: 0.78, metalness: 0.25 })) },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2828 })) },
        {
          geometry: beaconHalo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff2424,
            map: textures.glow,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          })),
        },
      ];
    })(),

    // --- 20. Harbor Tunnel (Undersea): High-Clearance Arched Ring (28u inner width x 12.6u crown height x 10.8u depth) ---
    tunnelRing: (() => {
      const innerHalfW = 14.0;
      const outerHalfW = 16.4;
      const wallH = 6.2;
      const crownY = 12.6;
      const outerCrownY = 14.8;
      const depth = 10.8; // overlaps cleanly across 8m-10m spacing on tight curves (zero sky cracks!)

      // Arched shell cross-section extruded along Z
      const shape = new THREE.Shape();
      shape.moveTo(-outerHalfW, -12.0);
      shape.lineTo(-outerHalfW, wallH);
      shape.quadraticCurveTo(-outerHalfW, outerCrownY, 0, outerCrownY);
      shape.quadraticCurveTo(outerHalfW, outerCrownY, outerHalfW, wallH);
      shape.lineTo(outerHalfW, -12.0);
      shape.lineTo(innerHalfW, -12.0);
      shape.lineTo(innerHalfW, wallH);
      shape.quadraticCurveTo(innerHalfW, crownY, 0, crownY);
      shape.quadraticCurveTo(-innerHalfW, crownY, -innerHalfW, wallH);
      shape.lineTo(-innerHalfW, -12.0);
      shape.closePath();

      const shellGeo = markShared(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }));
      shellGeo.translate(0, 0, -depth / 2);

      // Tiled inner liner panels along left & right walls with ceramic tile + EXIT texture
      const lWall = new THREE.PlaneGeometry(depth, 6.2);
      lWall.rotateY(Math.PI / 2);
      lWall.translate(-innerHalfW + 0.08, 3.1, 0);
      const rWall = new THREE.PlaneGeometry(depth, 6.2);
      rWall.rotateY(-Math.PI / 2);
      rWall.translate(innerHalfW - 0.08, 3.1, 0);
      const tileWallGeo = mergeGeometries(THREE, [lWall, rWall]);
      lWall.dispose(); rWall.dispose();

      // Raised concrete emergency curb walkways along both sides
      const cL = new THREE.BoxGeometry(1.5, 0.68, depth);
      cL.translate(-innerHalfW + 0.78, 0.34, 0);
      const cR = new THREE.BoxGeometry(1.5, 0.68, depth);
      cR.translate(innerHalfW - 0.78, 0.34, 0);
      const curbGeo = mergeGeometries(THREE, [cL, cR]);
      cL.dispose(); cR.dispose();

      // Overhead twin amber-sodium + cool-white emissive ceiling light strips
      const stripL = new THREE.BoxGeometry(0.55, 0.18, depth * 0.76);
      stripL.translate(-4.6, crownY - 0.62, 0);
      const stripR = new THREE.BoxGeometry(0.55, 0.18, depth * 0.76);
      stripR.translate(4.6, crownY - 0.62, 0);
      const amberStripGeo = mergeGeometries(THREE, [stripL, stripR]);
      stripL.dispose(); stripR.dispose();

      const stripC = markShared(new THREE.BoxGeometry(0.45, 0.16, depth * 0.68));
      stripC.translate(0, crownY - 0.18, 0);

      return [
        { geometry: shellGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.92, metalness: 0.08 })) },
        {
          geometry: tileWallGeo,
          material: markShared(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: textures.tunnelTile || null,
            emissive: 0xffffff,
            emissiveMap: textures.tunnelTileEmissive || null,
            emissiveIntensity: 1.15,
            roughness: 0.48,
            metalness: 0.08,
          })),
        },
        { geometry: curbGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0x8e959e, roughness: 0.88 })) },
        { geometry: amberStripGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xffb84d })) },
        { geometry: stripC, material: markShared(new THREE.MeshBasicMaterial({ color: 0xdff6ff })) },
      ];
    })(),

    // --- 21. Tokyo Port (Night -> Dawn): Red/White Gantry Cranes, Shipping Container Stacks & Harbor Light Masts ---
    portGantryCrane: (() => {
      const redParts = [
        // Deep -16 buried dockside pier footings
        (() => { const f1 = new THREE.BoxGeometry(2.4, 16.0, 2.4); f1.translate(-6.5, -8.0, -5.5); return f1; })(),
        (() => { const f2 = new THREE.BoxGeometry(2.4, 16.0, 2.4); f2.translate(6.5, -8.0, -5.5); return f2; })(),
        (() => { const f3 = new THREE.BoxGeometry(2.4, 16.0, 2.4); f3.translate(-6.5, -8.0, 5.5); return f3; })(),
        (() => { const f4 = new THREE.BoxGeometry(2.4, 16.0, 2.4); f4.translate(6.5, -8.0, 5.5); return f4; })(),
        // Lower A-frame portal legs
        (() => { const l1 = new THREE.BoxGeometry(1.4, 15.0, 1.4); l1.translate(-6.5, 7.5, -5.5); return l1; })(),
        (() => { const l2 = new THREE.BoxGeometry(1.4, 15.0, 1.4); l2.translate(6.5, 7.5, -5.5); return l2; })(),
        (() => { const l3 = new THREE.BoxGeometry(1.4, 15.0, 1.4); l3.translate(-6.5, 7.5, 5.5); return l3; })(),
        (() => { const l4 = new THREE.BoxGeometry(1.4, 15.0, 1.4); l4.translate(6.5, 7.5, 5.5); return l4; })(),
        // Upper apex & horizontal boom girder
        (() => { const top = new THREE.BoxGeometry(15.0, 1.6, 12.6); top.translate(0, 24.5, 0); return top; })(),
        (() => { const boom = new THREE.BoxGeometry(44.0, 2.1, 3.2); boom.translate(8.0, 23.0, 0); return boom; })(),
        // Apex tower peak
        (() => { const peak = new THREE.BoxGeometry(2.0, 10.5, 11.5); peak.translate(0, 30.2, 0); return peak; })(),
      ];
      const whiteParts = [
        // White striped middle leg sections for iconic red-and-white Japanese dock cranes
        (() => { const w1 = new THREE.BoxGeometry(1.45, 9.5, 1.45); w1.translate(-6.5, 19.6, -5.5); return w1; })(),
        (() => { const w2 = new THREE.BoxGeometry(1.45, 9.5, 1.45); w2.translate(6.5, 19.6, -5.5); return w2; })(),
        (() => { const w3 = new THREE.BoxGeometry(1.45, 9.5, 1.45); w3.translate(-6.5, 19.6, 5.5); return w3; })(),
        (() => { const w4 = new THREE.BoxGeometry(1.45, 9.5, 1.45); w4.translate(6.5, 19.6, 5.5); return w4; })(),
        // Cross portal beam & operator trolley cab
        (() => { const cross = new THREE.BoxGeometry(14.6, 1.5, 1.5); cross.translate(0, 13.5, 0); return cross; })(),
        (() => { const cab = new THREE.BoxGeometry(4.2, 2.4, 2.8); cab.translate(14.0, 20.6, 0); return cab; })(),
      ];
      const redGeo = mergeGeometries(THREE, redParts);
      const whiteGeo = mergeGeometries(THREE, whiteParts);
      [...redParts, ...whiteParts].forEach((g) => g.dispose());
      const beaconGeo = markShared(new THREE.SphereGeometry(0.65, 8, 6));
      beaconGeo.translate(0, 36.2, 0);
      const bh1 = new THREE.PlaneGeometry(6.0, 6.0); bh1.translate(0, 36.2, 0);
      const bh2 = new THREE.PlaneGeometry(6.0, 6.0); bh2.rotateY(Math.PI / 2); bh2.translate(0, 36.2, 0);
      const haloGeo = mergeGeometries(THREE, [bh1, bh2]);
      bh1.dispose(); bh2.dispose();
      return [
        { geometry: redGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xd93426, roughness: 0.56, metalness: 0.32 })), castShadow: true },
        { geometry: whiteGeo, material: markShared(new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.52, metalness: 0.24 })), castShadow: true },
        { geometry: beaconGeo, material: markShared(new THREE.MeshBasicMaterial({ color: 0xff2222 })) },
        {
          geometry: haloGeo,
          material: markShared(new THREE.MeshBasicMaterial({
            color: 0xff2424,
            map: textures.glow,
            transparent: true,
            opacity: 0.78,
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
  const height = 9.4;

  for (const sx of [-spanWidth / 2, spanWidth / 2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, height, 0.85), steel);
    col.position.set(sx, height / 2, 0);
    col.castShadow = true;
    g.add(col);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.5), steel);
    foot.position.set(sx, 0.3, 0);
    g.add(foot);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 1.4, 0.62, 0.75), steel);
  beam.position.set(0, height - 0.3, 0);
  beam.castShadow = true;
  g.add(beam);

  const bannerTex = textures.makeGantryBanner(type, title, subtitle);
  const signW = Math.min(spanWidth - 1.2, 18.5);
  const signH = signW * 0.23;
  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.3, 0.35), steel);
  boardBack.position.set(0, height - signH * 0.35, 0.1);
  g.add(boardBack);
  const boardFront = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshBasicMaterial({ map: bannerTex }));
  boardFront.position.set(0, height - signH * 0.35, 0.30);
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
