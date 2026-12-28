// Procedural HD PBR & Signage Canvas Texture Library for Sunset Drive '86 (3D WebGL)
// Zero external image dependencies — crisp mipmapped, anisotropic PBR CanvasTextures.
// Color/emissive maps use SRGBColorSpace; roughness/bump data maps use NoColorSpace (linear).

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function finalizeTexture(
  THREE,
  canvas,
  { repeat = false, rx = 1, ry = 1, anisotropy = 8, srgb = true, shared = false } = {}
) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  } else if (!srgb && THREE.NoColorSpace !== undefined) {
    tex.colorSpace = THREE.NoColorSpace;
  }
  tex.generateMipmaps = true;
  if (THREE.LinearMipmapLinearFilter) {
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  if (THREE.LinearFilter) {
    tex.magFilter = THREE.LinearFilter;
  }
  tex.anisotropy = Math.min(16, Math.max(1, anisotropy));
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.userData = { shared };
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for consistent grain & matching PBR map alignment
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ==================== 1. ROAD ASPHALT PBR SET ====================
// Generates aligned albedo, roughness (glossy tire-wear tracks catch sunset glare!), and bump canvases.
function buildAsphaltSet() {
  const W = 512;
  const H = 512;
  const albedo = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const rng = makeRng(1986);

  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;

  // Deep charcoal wet/damp highway asphalt (albedo), rich specular sheen (roughness ~0.60), crisp grain (bump)
  a.fillStyle = '#2d323c';
  a.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(154,154,154)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, W, H);

  // Subtle highway crown shading & damp shoulder specular falloff across width
  const sheen = a.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.28)');
  sheen.addColorStop(0.10, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(0.5, 'rgba(235,244,255,0.065)');
  sheen.addColorStop(0.90, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  a.fillStyle = sheen;
  a.fillRect(0, 0, W, H);

  // Glossy damp tire-wear tracks & subtle moisture streaks in all 4 lanes -> drop roughness to ~0.20 for Wangan specular streetlamp/headlight reflections!
  const laneCenters = [0.125, 0.375, 0.625, 0.875];
  for (const lc of laneCenters) {
    for (const offset of [-0.042, 0.042]) {
      const x = (lc + offset) * W;
      const ag = a.createLinearGradient(x - 20, 0, x + 20, 0);
      ag.addColorStop(0, 'rgba(10,12,18,0)');
      ag.addColorStop(0.5, 'rgba(10,12,18,0.40)');
      ag.addColorStop(1, 'rgba(10,12,18,0)');
      a.fillStyle = ag;
      a.fillRect(x - 20, 0, 40, H);

      const rg = r.createLinearGradient(x - 24, 0, x + 24, 0);
      rg.addColorStop(0, 'rgba(46,46,46,0)');
      rg.addColorStop(0.5, 'rgba(46,46,46,0.92)'); // glossy damp wheel track catches overhead lights & headlights!
      rg.addColorStop(1, 'rgba(46,46,46,0)');
      r.fillStyle = rg;
      r.fillRect(x - 24, 0, 48, H);

      const bg = b.createLinearGradient(x - 16, 0, x + 16, 0);
      bg.addColorStop(0, 'rgba(108,108,108,0)');
      bg.addColorStop(0.5, 'rgba(108,108,108,0.42)');
      bg.addColorStop(1, 'rgba(108,108,108,0)');
      b.fillStyle = bg;
      b.fillRect(x - 16, 0, 32, H);
    }
  }

  // Organic damp specular reflection patches across the highway surface (photo-1.jpg wet sheen variation!)
  for (let p = 0; p < 18; p++) {
    const px = rng() * W;
    const py = rng() * H;
    const prx = 26 + rng() * 54;
    const pry = 52 + rng() * 110;
    const pg = r.createRadialGradient(px, py, 2, px, py, prx);
    pg.addColorStop(0, 'rgba(42,42,42,0.58)');
    pg.addColorStop(0.6, 'rgba(72,72,72,0.28)');
    pg.addColorStop(1, 'rgba(154,154,154,0)');
    r.save();
    r.translate(px, py);
    r.scale(1, pry / prx);
    r.translate(-px, -py);
    r.fillStyle = pg;
    r.beginPath();
    r.arc(px, py, prx, 0, Math.PI * 2);
    r.fill();
    r.restore();
  }

  // High-contrast granular mineral aggregate speckle synchronized across albedo, roughness & bump (pops sharply under headlights!)
  for (let i = 0; i < 24000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const bright = rng() > 0.45;
    const sz = rng() > 0.80 ? 2.2 : 1.25;
    const v = bright ? 108 + Math.floor(rng() * 76) : 18 + Math.floor(rng() * 26);
    const alpha = 0.11 + rng() * 0.19;
    a.fillStyle = `rgba(${v},${v + 3},${v + 8},${alpha})`;
    a.fillRect(x, y, sz, sz);

    const bv = bright ? 168 + Math.floor(rng() * 76) : 54 + Math.floor(rng() * 44);
    b.fillStyle = `rgba(${bv},${bv},${bv},0.58)`;
    b.fillRect(x, y, sz, sz);

    if (i % 2 === 0) {
      const rv = bright ? 112 + Math.floor(rng() * 52) : 184 + Math.floor(rng() * 44);
      r.fillStyle = `rgba(${rv},${rv},${rv},0.32)`;
      r.fillRect(x, y, sz, sz);
    }
  }

  // Longitudinal tar seam lines (recessed in bump, glossy tar in roughness)
  a.strokeStyle = 'rgba(16,18,24,0.30)';
  a.lineWidth = 2.0;
  r.strokeStyle = 'rgb(76,76,76)';
  r.lineWidth = 2.5;
  b.strokeStyle = 'rgb(72,72,72)';
  b.lineWidth = 2.2;
  for (const fx of [0.25, 0.5, 0.75]) {
    for (const c of [a, r, b]) {
      c.beginPath();
      c.moveTo(fx * W, 0);
      c.lineTo(fx * W, H);
      c.stroke();
    }
  }

  // Crisp solid outer shoulder edge lines (slightly smoother reflective highway paint)
  a.fillStyle = 'rgba(252,250,242,0.95)';
  a.fillRect(W * 0.03 - 4.5, 0, 9, H);
  a.fillRect(W * 0.97 - 4.5, 0, 9, H);
  r.fillStyle = 'rgb(138,138,138)';
  r.fillRect(W * 0.03 - 4.5, 0, 9, H);
  r.fillRect(W * 0.97 - 4.5, 0, 9, H);
  b.fillStyle = 'rgb(154,154,154)';
  b.fillRect(W * 0.03 - 4.5, 0, 9, H);
  b.fillRect(W * 0.97 - 4.5, 0, 9, H);

  // Crisp dashed inner lane markings (white outer lane dividers + warm golden center dashes)
  const drawDashedLine = (u, color, w, dashFrac) => {
    const x = W * u - w / 2;
    const segs = 2;
    const step = H / segs;
    const dashH = step * dashFrac;
    for (let i = 0; i < segs; i++) {
      const y = i * step + step * 0.15;
      a.fillStyle = color;
      a.fillRect(x, y, w, dashH);
      r.fillStyle = 'rgb(132,132,132)';
      r.fillRect(x, y, w, dashH);
      b.fillStyle = 'rgb(160,160,160)';
      b.fillRect(x, y, w, dashH);
    }
  };
  drawDashedLine(0.25, 'rgba(250,249,242,0.92)', 7.0, 0.44);
  drawDashedLine(0.50, 'rgba(255,212,88,0.94)', 8.0, 0.48);
  drawDashedLine(0.75, 'rgba(250,249,242,0.92)', 7.0, 0.44);

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

// ==================== 2. WEATHERED RUMBLE CURB PBR SET ====================
function buildCurbSet() {
  const W = 128;
  const H = 256;
  const albedo = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const rng = makeRng(42);
  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;

  // Alternating classic 1986 OutRun red & warm cream rumble blocks
  a.fillStyle = '#e53027';
  a.fillRect(0, 0, W, H / 2);
  a.fillStyle = '#f8f3e8';
  a.fillRect(0, H / 2, W, H / 2);

  // Painted concrete roughness (painted surface ~0.64, chipped concrete ~0.92)
  r.fillStyle = 'rgb(164,164,164)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(142,142,142)';
  b.fillRect(0, 0, W, H);

  // Raised chamfer bevel left-to-right
  const bevel = a.createLinearGradient(0, 0, W, 0);
  bevel.addColorStop(0, 'rgba(255,255,255,0.30)');
  bevel.addColorStop(0.22, 'rgba(255,255,255,0.0)');
  bevel.addColorStop(0.80, 'rgba(0,0,0,0.0)');
  bevel.addColorStop(1, 'rgba(0,0,0,0.32)');
  a.fillStyle = bevel;
  a.fillRect(0, 0, W, H);

  const bBevel = b.createLinearGradient(0, 0, W, 0);
  bBevel.addColorStop(0, 'rgb(92,92,92)');
  bBevel.addColorStop(0.18, 'rgb(176,176,176)');
  bBevel.addColorStop(0.82, 'rgb(176,176,176)');
  bBevel.addColorStop(1, 'rgb(88,88,88)');
  b.fillStyle = bBevel;
  b.fillRect(0, 0, W, H);

  // Concrete expansion joint grooves between alternating blocks
  for (const jy of [0, H / 2]) {
    a.fillStyle = 'rgba(22,20,18,0.42)';
    a.fillRect(0, jy, W, 4);
    b.fillStyle = 'rgb(42,42,42)';
    b.fillRect(0, jy, W, 5);
    r.fillStyle = 'rgb(240,240,240)';
    r.fillRect(0, jy, W, 5);
  }

  // Subtle tire rubber scuffs & weathered concrete aggregate
  for (let i = 0; i < 1800; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const isScuff = rng() < 0.14;
    a.fillStyle = isScuff
      ? 'rgba(32,30,30,0.16)'
      : rng() > 0.5
        ? 'rgba(255,255,255,0.08)'
        : 'rgba(65,60,55,0.09)';
    a.fillRect(x, y, isScuff ? 6 : 2, 2);

    const bv = rng() > 0.5 ? 190 : 95;
    b.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    b.fillRect(x, y, 2, 2);

    if (isScuff) {
      r.fillStyle = 'rgba(224,224,224,0.45)';
      r.fillRect(x, y, 5, 2);
    }
  }

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

function buildGoreCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = '#f6f2e9';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e83229';
  const stripe = 32;
  for (let y = -H; y < H * 2; y += stripe * 2) {
    ctx.beginPath();
    ctx.moveTo(0, y + 60);
    ctx.lineTo(W / 2, y);
    ctx.lineTo(W, y + 60);
    ctx.lineTo(W, y + 60 + stripe);
    ctx.lineTo(W / 2, y + stripe);
    ctx.lineTo(0, y + 60 + stripe);
    ctx.closePath();
    ctx.fill();
  }
  return canvas;
}

// ==================== 3. RIPPLED BEACH SAND PBR SET ====================
function buildSandSet() {
  const W = 256;
  const H = 256;
  const albedo = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const rng = makeRng(777);
  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;

  a.fillStyle = '#f2cf84';
  a.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(224,224,224)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(124,124,124)';
  b.fillRect(0, 0, W, H);

  // Wind-blown coastal sand ripples synchronized across albedo, bump & roughness
  const rippleCount = 26;
  for (let i = 0; i < rippleCount; i++) {
    const y = (i / rippleCount) * H;
    const traceWave = (ctx, yOff, thickness) => {
      ctx.beginPath();
      ctx.moveTo(0, y + yOff);
      for (let x = 0; x <= W; x += 16) {
        const wave = Math.sin((x / W) * Math.PI * 2 + i * 0.55) * 3.5;
        ctx.lineTo(x, y + yOff + wave);
      }
      ctx.lineTo(W, y + yOff + thickness);
      ctx.lineTo(0, y + yOff + thickness);
      ctx.closePath();
      ctx.fill();
    };
    a.fillStyle = i % 2 === 0 ? 'rgba(255,246,208,0.34)' : 'rgba(202,158,84,0.26)';
    traceWave(a, 0, 7);

    b.fillStyle = i % 2 === 0 ? 'rgba(204,204,204,0.48)' : 'rgba(72,72,72,0.44)';
    traceWave(b, 0, 6);

    r.fillStyle = i % 2 === 0 ? 'rgba(196,196,196,0.35)' : 'rgba(238,238,238,0.35)';
    traceWave(r, 0, 7);
  }

  // Fine quartz sparkle grains
  for (let i = 0; i < 4800; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const glint = rng() > 0.88;
    a.fillStyle = glint
      ? 'rgba(255,252,232,0.42)'
      : rng() > 0.5
        ? 'rgba(255,244,214,0.22)'
        : 'rgba(176,132,64,0.20)';
    a.fillRect(x, y, 1.5, 1.5);
    if (glint) {
      r.fillStyle = 'rgb(112,112,112)';
      r.fillRect(x, y, 1.5, 1.5);
    }
    const bv = rng() > 0.5 ? 168 : 92;
    b.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
    b.fillRect(x, y, 1.5, 1.5);
  }

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

// ==================== 4. STRATIFIED TERRACOTTA CANYON ROCK PBR SET ====================
// Neutral-warm luminance modulation so vertex-color biome transitions stay smooth while strata read crisply!
function buildCanyonRockSet() {
  const W = 256;
  const H = 256;
  const albedo = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const rng = makeRng(198602);
  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;

  a.fillStyle = '#e4d8ce';
  a.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(236,236,236)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, W, H);

  // Horizontal stratified sandstone/terracotta bands with natural wave undulation
  const bands = 18;
  for (let i = 0; i < bands; i++) {
    const y0 = (i / bands) * H;
    const bandH = H / bands;
    const tone = i % 3 === 0 ? 'rgba(255,235,214,0.28)' : i % 3 === 1 ? 'rgba(132,78,54,0.26)' : 'rgba(186,126,92,0.20)';
    a.fillStyle = tone;
    a.beginPath();
    a.moveTo(0, y0);
    for (let x = 0; x <= W; x += 16) {
      a.lineTo(x, y0 + Math.sin((x / W) * Math.PI * 2 + i * 1.1) * 3.5);
    }
    a.lineTo(W, y0 + bandH);
    a.lineTo(0, y0 + bandH);
    a.closePath();
    a.fill();

    // Crisp recessed strata ledge line
    a.strokeStyle = 'rgba(72,42,28,0.28)';
    a.lineWidth = 1.6;
    b.strokeStyle = 'rgb(52,52,52)';
    b.lineWidth = 2.4;
    for (const c of [a, b]) {
      c.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const yy = y0 + Math.sin((x / W) * Math.PI * 2 + i * 1.1) * 3.5;
        if (x === 0) c.moveTo(x, yy);
        else c.lineTo(x, yy);
      }
      c.stroke();
    }

    const bv = i % 2 === 0 ? 172 : 104;
    b.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
    b.fillRect(0, y0 + 2, W, bandH - 3);
  }

  // Coarse sandstone grit
  for (let i = 0; i < 6000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const bright = rng() > 0.48;
    a.fillStyle = bright ? 'rgba(255,244,230,0.12)' : 'rgba(72,46,34,0.14)';
    a.fillRect(x, y, 2, 2);
    const bv = bright ? 196 : 64;
    b.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
    b.fillRect(x, y, 2, 2);
    const rv = bright ? 218 : 246;
    r.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    r.fillRect(x, y, 2, 2);
  }

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

function buildGrassCanvas() {
  const W = 256;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const rng = makeRng(909);

  // Neutral bright base so biome vertex/material color tints cleanly
  ctx.fillStyle = '#e8ece6';
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, W, 64);
  }

  for (let i = 0; i < 5500; i++) {
    const shade = rng() > 0.45 ? 255 : 140;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${0.06 + rng() * 0.1})`;
    ctx.fillRect(rng() * W, rng() * H, 2, 3);
  }
  return canvas;
}

// ==================== 5. ORGANIC HILL TERRAIN PBR SET ====================
function buildHillSet() {
  const W = 256;
  const H = 256;
  const albedo = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const rng = makeRng(2026);
  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;

  a.fillStyle = '#dde3dc';
  a.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(234,234,234)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, W, H);

  // Organic dappled soil/foliage patches — zero horizontal corduroy stripes!
  for (let i = 0; i < 64; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const rad = 14 + rng() * 34;
    const bright = rng() > 0.5;
    const g = a.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.16)' : 'rgba(56,60,68,0.14)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    a.fillStyle = g;
    a.beginPath();
    a.arc(x, y, rad, 0, Math.PI * 2);
    a.fill();

    const bg = b.createRadialGradient(x, y, 2, x, y, rad);
    bg.addColorStop(0, bright ? 'rgba(182,182,182,0.35)' : 'rgba(80,80,80,0.35)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    b.fillStyle = bg;
    b.beginPath();
    b.arc(x, y, rad, 0, Math.PI * 2);
    b.fill();
  }

  for (let i = 0; i < 5500; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const bright = rng() > 0.5;
    const v = bright ? 255 : 70;
    a.fillStyle = `rgba(${v},${v},${v},${0.06 + rng() * 0.08})`;
    a.fillRect(x, y, 2, 2);
    const bv = bright ? 168 : 92;
    b.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
    b.fillRect(x, y, 2, 2);
    const rv = bright ? 222 : 246;
    r.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    r.fillRect(x, y, 2, 2);
  }

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

// ==================== 6. SUNLIT OCEAN WATER PBR SET ====================
function buildWaterSet() {
  const W = 256;
  const H = 256;
  const albedo = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const rng = makeRng(2006);
  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;

  const g = a.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0eaad8');
  g.addColorStop(0.5, '#098cb8');
  g.addColorStop(1, '#0eaad8');
  a.fillStyle = g;
  a.fillRect(0, 0, W, H);

  // Glossy specular ocean surface (~0.18 roughness, lower on wave troughs)
  r.fillStyle = 'rgb(48,48,48)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, W, H);

  // Seamless wrapping stylized wave crests & turquoise caustics
  for (let i = 0; i < 64; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const w = 22 + rng() * 48;
    const h = 3.0 + rng() * 4.5;
    const isCrest = rng() > 0.38;
    // Draw wrapped across edges so tiling is 100% seamless
    for (const ox of [-W, 0, W]) {
      a.fillStyle = isCrest ? 'rgba(186,250,255,0.34)' : 'rgba(4,82,118,0.28)';
      a.beginPath();
      a.ellipse(x + ox, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      a.fill();

      b.fillStyle = isCrest ? 'rgba(218,218,218,0.44)' : 'rgba(54,54,54,0.42)';
      b.beginPath();
      b.ellipse(x + ox, y, w * 0.52, h * 0.55, 0, 0, Math.PI * 2);
      b.fill();

      r.fillStyle = isCrest ? 'rgba(28,28,28,0.5)' : 'rgba(72,72,72,0.4)';
      r.beginPath();
      r.ellipse(x + ox, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      r.fill();
    }
  }

  // Crisp sunlit water sparkles
  for (let i = 0; i < 110; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const sw = 2 + rng() * 5;
    a.fillStyle = 'rgba(255,252,235,0.52)';
    a.fillRect(x, y, sw, 1.5);
    r.fillStyle = 'rgb(14,14,14)';
    r.fillRect(x, y, sw, 1.5);
  }

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

function buildGlowCanvas() {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return canvas;
}

function buildSmokeCanvas() {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  const lobes = [
    [64, 64, 42, 0.72],
    [46, 56, 28, 0.48],
    [82, 58, 28, 0.46],
    [54, 78, 26, 0.4],
    [76, 76, 25, 0.42],
  ];
  for (const [x, y, r, a] of lobes) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.6, `rgba(240,242,248,${a * 0.45})`);
    g.addColorStop(1, 'rgba(240,242,248,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function buildCliffRockSet() {
  const S = 512;
  const albedo = makeCanvas(S, S);
  const rough = makeCanvas(S, S);
  const bump = makeCanvas(S, S);
  const a = albedo.ctx;
  const r = rough.ctx;
  const b = bump.ctx;
  const rng = makeRng(4419);

  a.fillStyle = '#8b4e3c';
  a.fillRect(0, 0, S, S);
  r.fillStyle = 'rgb(232,232,232)';
  r.fillRect(0, 0, S, S);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, S, S);

  // Craggy weathered basalt & sunset-lit sandstone ledges
  const strata = ['#6c392d', '#9b5a42', '#7a4434', '#b86c48', '#562d26', '#8d4d3a'];
  let y = 0;
  while (y < S) {
    const h = 14 + Math.floor(rng() * 34);
    a.fillStyle = strata[Math.floor(rng() * strata.length)];
    a.fillRect(0, y, S, h);
    const rv = 216 + Math.floor(rng() * 30);
    r.fillStyle = `rgb(${rv},${rv},${rv})`;
    r.fillRect(0, y, S, h);
    const bv = 90 + Math.floor(rng() * 80);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, S, h);

    // Sharp coastal ledge crevice shadow
    a.fillStyle = 'rgba(28,12,10,0.34)';
    a.fillRect(0, y + h - 3, S, 3);
    b.fillStyle = 'rgb(42,42,42)';
    b.fillRect(0, y + h - 3, S, 3);
    y += h;
  }

  // Vertical coastal erosion fissures & mineral speckles
  for (let i = 0; i < 420; i++) {
    const x = rng() * S;
    const py = rng() * S;
    const w = 2 + rng() * 6;
    const h = 10 + rng() * 34;
    const dark = rng() > 0.4;
    a.fillStyle = dark ? 'rgba(28,14,14,0.22)' : 'rgba(224,152,106,0.16)';
    a.fillRect(x, py, w, h);
    b.fillStyle = dark ? 'rgba(48,48,48,0.45)' : 'rgba(210,210,210,0.35)';
    b.fillRect(x, py, w, h);
  }

  return { albedo: albedo.canvas, roughness: rough.canvas, bump: bump.canvas };
}

export function createTextureLibrary(THREE, maxAnisotropy = 8) {
  const aniso = Math.min(16, Math.max(1, maxAnisotropy || 4));

  const asphaltSet = buildAsphaltSet();
  const curbSet = buildCurbSet();
  const sandSet = buildSandSet();
  const canyonSet = buildCanyonRockSet();
  const cliffSet = buildCliffRockSet();
  const hillSet = buildHillSet();
  const waterSet = buildWaterSet();

  const asphalt = finalizeTexture(THREE, asphaltSet.albedo, { repeat: true, anisotropy: aniso, srgb: true, shared: true });
  const asphaltRoughness = finalizeTexture(THREE, asphaltSet.roughness, { repeat: true, anisotropy: aniso, srgb: false, shared: true });
  const asphaltBump = finalizeTexture(THREE, asphaltSet.bump, { repeat: true, anisotropy: aniso, srgb: false, shared: true });

  const curb = finalizeTexture(THREE, curbSet.albedo, { repeat: true, anisotropy: aniso, srgb: true, shared: true });
  const curbRoughness = finalizeTexture(THREE, curbSet.roughness, { repeat: true, anisotropy: aniso, srgb: false, shared: true });
  const curbBump = finalizeTexture(THREE, curbSet.bump, { repeat: true, anisotropy: aniso, srgb: false, shared: true });

  const gore = finalizeTexture(THREE, buildGoreCanvas(), { repeat: true, anisotropy: aniso, srgb: true, shared: true });

  const sand = finalizeTexture(THREE, sandSet.albedo, { repeat: true, anisotropy: aniso, srgb: true, shared: true });
  const sandRoughness = finalizeTexture(THREE, sandSet.roughness, { repeat: true, anisotropy: aniso, srgb: false, shared: true });
  const sandBump = finalizeTexture(THREE, sandSet.bump, { repeat: true, anisotropy: aniso, srgb: false, shared: true });

  const canyonRock = finalizeTexture(THREE, canyonSet.albedo, { repeat: true, anisotropy: aniso, srgb: true, shared: true });
  const canyonRockRoughness = finalizeTexture(THREE, canyonSet.roughness, { repeat: true, anisotropy: aniso, srgb: false, shared: true });
  const canyonRockBump = finalizeTexture(THREE, canyonSet.bump, { repeat: true, anisotropy: aniso, srgb: false, shared: true });

  const cliffRock = finalizeTexture(THREE, cliffSet.albedo, { repeat: true, anisotropy: aniso, srgb: true, shared: true });
  const cliffRockRoughness = finalizeTexture(THREE, cliffSet.roughness, { repeat: true, anisotropy: aniso, srgb: false, shared: true });
  const cliffRockBump = finalizeTexture(THREE, cliffSet.bump, { repeat: true, anisotropy: aniso, srgb: false, shared: true });

  const grass = finalizeTexture(THREE, buildGrassCanvas(), { repeat: true, anisotropy: aniso, srgb: true, shared: true });

  const hill = finalizeTexture(THREE, hillSet.albedo, { repeat: true, anisotropy: aniso, srgb: true, shared: true });
  const hillRoughness = finalizeTexture(THREE, hillSet.roughness, { repeat: true, anisotropy: aniso, srgb: false, shared: true });
  const hillBump = finalizeTexture(THREE, hillSet.bump, { repeat: true, anisotropy: aniso, srgb: false, shared: true });

  const water = finalizeTexture(THREE, waterSet.albedo, { repeat: true, rx: 18, ry: 18, anisotropy: aniso, srgb: true, shared: true });
  const waterRoughness = finalizeTexture(THREE, waterSet.roughness, { repeat: true, rx: 18, ry: 18, anisotropy: aniso, srgb: false, shared: true });
  const waterBump = finalizeTexture(THREE, waterSet.bump, { repeat: true, rx: 18, ry: 18, anisotropy: aniso, srgb: false, shared: true });

  const buildTireTrackCanvas = () => {
    const W = 128;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);
    // Feathered rubber contact patch across central 76% width with 4 crisp longitudinal tread channels
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0.0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.11, 'rgba(255,255,255,0.28)');
    grad.addColorStop(0.16, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.88)');
    grad.addColorStop(0.32, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.36, 'rgba(255,255,255,0.94)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.94)');
    grad.addColorStop(0.49, 'rgba(255,255,255,0.14)');
    grad.addColorStop(0.53, 'rgba(255,255,255,0.94)');
    grad.addColorStop(0.64, 'rgba(255,255,255,0.94)');
    grad.addColorStop(0.68, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.72, 'rgba(255,255,255,0.88)');
    grad.addColorStop(0.84, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.89, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Subtle sipes / vulcanized rubber grain along Y so skids feel tactile rather than flat quads
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    for (let y = 0; y < H; y += 16) {
      ctx.fillRect(14, y, 22, 3);
      ctx.fillRect(W - 36, y + 6, 22, 3);
    }
    return canvas;
  };

  const buildSlipStreakCanvas = () => {
    const W = 128;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);
    // Sharp aerodynamic filament core with feathered cyan-white wake aura + tapered head/tail fade
    const xGrad = ctx.createLinearGradient(0, 0, W, 0);
    xGrad.addColorStop(0.0, 'rgba(130,228,255,0)');
    xGrad.addColorStop(0.32, 'rgba(155,235,255,0.24)');
    xGrad.addColorStop(0.46, 'rgba(230,250,255,0.88)');
    xGrad.addColorStop(0.50, 'rgba(255,255,255,1.0)');
    xGrad.addColorStop(0.54, 'rgba(230,250,255,0.88)');
    xGrad.addColorStop(0.68, 'rgba(155,235,255,0.24)');
    xGrad.addColorStop(1.0, 'rgba(130,228,255,0)');
    ctx.fillStyle = xGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'destination-in';
    const yGrad = ctx.createLinearGradient(0, 0, 0, H);
    yGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    yGrad.addColorStop(0.18, 'rgba(255,255,255,0.92)');
    yGrad.addColorStop(0.72, 'rgba(255,255,255,0.75)');
    yGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = yGrad;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    return canvas;
  };

  const glow = finalizeTexture(THREE, buildGlowCanvas(), { repeat: false, anisotropy: 1, srgb: true, shared: true });
  const smoke = finalizeTexture(THREE, buildSmokeCanvas(), { repeat: false, anisotropy: 1, srgb: true, shared: true });
  const tireTrack = finalizeTexture(THREE, buildTireTrackCanvas(), { repeat: false, anisotropy: aniso, srgb: true, shared: true });
  const slipStreak = finalizeTexture(THREE, buildSlipStreakCanvas(), { repeat: false, anisotropy: 1, srgb: true, shared: true });

  const sharedTextures = [
    asphalt, asphaltRoughness, asphaltBump,
    curb, curbRoughness, curbBump,
    gore,
    sand, sandRoughness, sandBump,
    canyonRock, canyonRockRoughness, canyonRockBump,
    cliffRock, cliffRockRoughness, cliffRockBump,
    grass,
    hill, hillRoughness, hillBump,
    water, waterRoughness, waterBump,
    glow, smoke, tireTrack, slipStreak,
  ];

  const signTexCache = new Map();
  const cachedSign = (key, buildFn) => {
    let hit = signTexCache.get(key);
    if (hit) return hit;
    hit = buildFn();
    hit.userData = { ...(hit.userData || {}), shared: true };
    if (!sharedTextures.includes(hit)) sharedTextures.push(hit);
    if (hit.userData.emissiveMap) {
      hit.userData.emissiveMap.userData = { ...(hit.userData.emissiveMap.userData || {}), shared: true };
      if (!sharedTextures.includes(hit.userData.emissiveMap)) sharedTextures.push(hit.userData.emissiveMap);
    }
    signTexCache.set(key, hit);
    return hit;
  };

  const makePlateTexture = (text) => {
    const W = 256;
    const H = 96;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#fbf7ec';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    // Retro sunset stripe along top
    ctx.fillStyle = '#e83d32';
    ctx.fillRect(10, 10, W - 20, 14);
    ctx.fillStyle = '#1a3560';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CALIFORNIA · 1986', W / 2, 22);
    ctx.fillStyle = '#15243b';
    ctx.font = '900 46px ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, 58);
    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  const makeGantryBanner = (type, title, subtitle) => cachedSign(`gantry|${type}|${title}|${subtitle || ''}`, () => {
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);

    const bg =
      type === 'finish'
        ? '#141c28'
        : type === 'checkpoint'
        ? '#cf2f25'
        : '#0c5fbd';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle vertical gradient gloss
    const gloss = ctx.createLinearGradient(0, 0, 0, H);
    gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
    gloss.addColorStop(0.5, 'rgba(255,255,255,0)');
    gloss.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, W, H);

    // Checkered borders on start/finish
    if (type === 'start' || type === 'finish') {
      const sz = 28;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const white = (row + col) % 2 === 0;
          ctx.fillStyle = white ? '#faf6ec' : '#11161e';
          ctx.fillRect(16 + col * sz, 20 + row * sz + 70, sz, sz);
          ctx.fillRect(W - 16 - (3 - col) * sz, 20 + row * sz + 70, sz, sz);
        }
      }
    }

    // Gold trim bars
    ctx.fillStyle = '#ffd454';
    ctx.fillRect(0, 0, W, 14);
    ctx.fillRect(0, H - 18, W, 18);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 108px "Arial Black", Impact, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillText(title, W / 2 + 5, 108 + 6);
    ctx.fillStyle = '#fffaf0';
    ctx.fillText(title, W / 2, 108);

    if (subtitle) {
      ctx.font = '800 42px system-ui, sans-serif';
      ctx.fillStyle = '#ffd454';
      ctx.fillText(subtitle, W / 2, 194);
    }

    return finalizeTexture(THREE, canvas, { anisotropy: aniso, shared: true });
  });

  const makeForkSignTexture = (leftLabel, rightLabel) => cachedSign(`fork|${leftLabel}|${rightLabel}`, () => {
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);

    // Left vivid highway green panel
    ctx.fillStyle = '#0e7c42';
    ctx.fillRect(0, 0, W / 2 - 6, H);
    // Right vivid sunset coral panel
    ctx.fillStyle = '#d93829';
    ctx.fillRect(W / 2 + 6, 0, W / 2 - 6, H);
    // Center divider steel bar
    ctx.fillStyle = '#18222e';
    ctx.fillRect(W / 2 - 6, 0, 12, H);

    // Crisp outer reflective white border
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, W / 2 - 24, H - 20);
    ctx.strokeRect(W / 2 + 14, 10, W / 2 - 24, H - 20);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Left route arrow + text
    ctx.fillStyle = '#ffd454';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('←', 88, H / 2 - 2);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('LEFT ROUTE', 300, 74);
    ctx.font = '900 58px "Arial Black", system-ui, sans-serif';
    ctx.fillText(leftLabel.toUpperCase(), 300, 152);

    // Right route arrow + text
    ctx.fillStyle = '#ffd454';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('→', W - 88, H / 2 - 2);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('RIGHT ROUTE', W - 300, 74);
    ctx.font = '900 58px "Arial Black", system-ui, sans-serif';
    ctx.fillText(rightLabel.toUpperCase(), W - 300, 152);

    return finalizeTexture(THREE, canvas, { anisotropy: aniso, shared: true });
  });

  // Sharp 1986 Sega OutRun retro neon billboard + matching emissive glow mask!
  const makeBillboardTexture = (title, sub, accentHex = '#ff5b3e') => cachedSign(`bb|${title}|${sub}|${accentHex}`, () => {
    const W = 512;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const emissive = makeCanvas(W, H);
    const ectx = emissive.ctx;

    // Deep synthwave indigo-navy backing
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0c2f6e');
    g.addColorStop(0.55, '#131d42');
    g.addColorStop(1, '#1a1030');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Subtle 1986 horizontal perspective scanlines on billboard background
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 16; y < H - 24; y += 8) {
      ctx.fillRect(10, y, W - 20, 2);
    }

    // Black base on emissive mask (only glowing neon elements light up!)
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Retro segmented 1986 sunset sun disc positioned cleanly on the far right (zero text overlap!)
    const sunCx = 428;
    const sunCy = 116;
    const sunR = 58;
    const drawSegmentedSun = (targetCtx) => {
      const sg = targetCtx.createLinearGradient(sunCx, sunCy - sunR, sunCx, sunCy + sunR);
      sg.addColorStop(0, '#fff7be');
      sg.addColorStop(0.52, '#ffd454');
      sg.addColorStop(1, accentHex);
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.arc(sunCx, sunCy, sunR, 0, Math.PI * 2);
      targetCtx.clip();
      targetCtx.fillStyle = sg;
      targetCtx.fillRect(sunCx - sunR, sunCy - sunR, sunR * 2, sunR * 2);
      // Iconic horizontal sunset stripes slicing lower half
      targetCtx.fillStyle = targetCtx === ectx ? '#000000' : '#14193a';
      for (const [sy, sh] of [[12, 5], [24, 6], [36, 7], [48, 8]]) {
        targetCtx.fillRect(sunCx - sunR, sunCy + sy, sunR * 2, sh);
      }
      targetCtx.restore();
    };
    drawSegmentedSun(ctx);
    drawSegmentedSun(ectx);

    // Glowing neon accent footer strip & outer neon tube border
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, H - 22, W, 22);
    ectx.fillStyle = accentHex;
    ectx.fillRect(0, H - 22, W, 22);

    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ectx.strokeStyle = accentHex;
    ectx.lineWidth = 7;
    ectx.strokeRect(5, 5, W - 10, H - 10);

    // Crisp retro title & subtitle (auto-fit width < 332px so it NEVER collides with the sun emblem!)
    ctx.textAlign = 'left';
    ectx.textAlign = 'left';
    ctx.font = '900 44px "Arial Black", Impact, system-ui, sans-serif';
    ectx.font = '900 44px "Arial Black", Impact, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillText(title, 30, 108, 326);
    ctx.fillStyle = '#fffaf0';
    ctx.fillText(title, 26, 104, 326);
    ectx.fillStyle = '#fff3d6';
    ectx.fillText(title, 26, 104, 326);

    ctx.font = '800 28px system-ui, sans-serif';
    ectx.font = '800 28px system-ui, sans-serif';
    ctx.fillStyle = '#ffd454';
    ctx.fillText(sub, 28, 156, 324);
    ectx.fillStyle = '#ffd454';
    ectx.fillText(sub, 28, 156, 324);

    // Small 1986 badge pill
    ctx.fillStyle = accentHex;
    ctx.fillRect(28, 178, 96, 26);
    ctx.fillStyle = '#fffaf0';
    ctx.font = '900 16px ui-monospace, monospace';
    ctx.fillText('SEGA · 86', 35, 196);
    ectx.fillStyle = accentHex;
    ectx.fillRect(28, 178, 96, 26);

    const tex = finalizeTexture(THREE, canvas, { anisotropy: aniso, srgb: true, shared: true });
    const emTex = finalizeTexture(THREE, emissive.canvas, { anisotropy: aniso, srgb: true, shared: true });
    tex.userData.isBillboard = true;
    tex.userData.emissiveMap = emTex;
    return tex;
  });

  // --- Tokyo / Undersea Tunnel / Port Procedural Textures ---
  const buildTunnelTileTextures = () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Upper soot-streaked dark concrete vault (top 48%)
    const vaultGrad = ctx.createLinearGradient(0, 0, 0, H * 0.48);
    vaultGrad.addColorStop(0, '#20242c');
    vaultGrad.addColorStop(0.65, '#333944');
    vaultGrad.addColorStop(1, '#474f5c');
    ctx.fillStyle = vaultGrad;
    ctx.fillRect(0, 0, W, H * 0.48);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(12,14,18,0.18)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect((i * 47) % W, (i * 19) % Math.floor(H * 0.45), 14 + (i % 28), 32 + (i % 40));
    }

    // Yellow-black chevron hazard stripe band
    const bandY = Math.floor(H * 0.48);
    const bandH = 26;
    ctx.fillStyle = '#e8b624';
    ctx.fillRect(0, bandY, W, bandH);
    ctx.fillStyle = '#181b20';
    for (let x = -bandH; x < W + bandH; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, bandY);
      ctx.lineTo(x + 18, bandY);
      ctx.lineTo(x + 6, bandY + bandH);
      ctx.lineTo(x - 12, bandY + bandH);
      ctx.closePath();
      ctx.fill();
    }

    // Off-white lower ceramic wall tiles (bottom 47%)
    const tileY = bandY + bandH;
    ctx.fillStyle = '#d6d9d2';
    ctx.fillRect(0, tileY, W, H - tileY);
    const tileW = 32;
    const tileH = 20;
    ctx.strokeStyle = 'rgba(72,78,86,0.34)';
    ctx.lineWidth = 1.5;
    for (let y = tileY; y < H; y += tileH) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      const rowOff = ((y - tileY) / tileH) % 2 === 0 ? 0 : tileW / 2;
      for (let x = rowOff; x < W; x += tileW) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + tileH); ctx.stroke();
      }
    }
    // Lower road-spray grime gradient
    const grime = ctx.createLinearGradient(0, H - 72, 0, H);
    grime.addColorStop(0, 'rgba(30,32,36,0)');
    grime.addColorStop(1, 'rgba(24,26,30,0.48)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, H - 72, W, 72);

    // Glowing green EXIT / 非常口 wall panel
    const exX = 186;
    const exY = tileY + 46;
    const exW = 140;
    const exH = 56;
    ctx.fillStyle = '#0c9e4f';
    ctx.fillRect(exX, exY, exW, exH);
    ctx.strokeStyle = '#e8fff2';
    ctx.lineWidth = 3;
    ctx.strokeRect(exX + 3, exY + 3, exW - 6, exH - 6);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillText('非常口', exX + exW / 2, exY + 20);
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('EXIT', exX + exW / 2, exY + 41);

    ectx.fillStyle = '#18e076';
    ectx.fillRect(exX, exY, exW, exH);
    ectx.fillStyle = '#ffffff';
    ectx.textAlign = 'center';
    ectx.textBaseline = 'middle';
    ectx.font = '900 20px system-ui, sans-serif';
    ectx.fillText('非常口', exX + exW / 2, exY + 20);
    ectx.font = '800 15px system-ui, sans-serif';
    ectx.fillText('EXIT', exX + exW / 2, exY + 41);

    return {
      map: finalizeTexture(THREE, canvas, { repeatX: 2, repeatY: 1, anisotropy: aniso }),
      emissiveMap: finalizeTexture(THREE, em.canvas, { repeatX: 2, repeatY: 1, anisotropy: aniso }),
    };
  };

  const buildTokyoSkyscraperTextures = () => {
    const W = 256;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    ctx.fillStyle = '#0e1628';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Subtle vertical curtain-wall mullions
    ctx.fillStyle = '#18243d';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 2, H);

    const cols = 14;
    const rows = 36;
    const cw = W / cols;
    const rh = H / rows;
    const litPalette = ['#ffe4a0', '#ffd078', '#8cf4ff', '#e8f6ff', '#ffb86c'];
    let seed = 198601;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    for (let r = 1; r < rows - 1; r++) {
      // Cluster lit floors naturally like midnight Tokyo office towers
      const floorLitProb = (r % 5 === 0) ? 0.08 : (rnd() < 0.35 ? 0.65 : 0.24);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 3;
        const y = r * rh + 3;
        const ww = cw - 6;
        const wh = rh - 5;
        if (rnd() < floorLitProb) {
          const col = litPalette[Math.floor(rnd() * litPalette.length)];
          ctx.fillStyle = col;
          ctx.fillRect(x, y, ww, wh);
          ectx.fillStyle = col;
          ectx.fillRect(x, y, ww, wh);
        } else {
          ctx.fillStyle = '#16233b';
          ctx.fillRect(x, y, ww, wh);
        }
      }
    }

    return {
      map: finalizeTexture(THREE, canvas, { repeatX: 1, repeatY: 1, anisotropy: aniso }),
      emissiveMap: finalizeTexture(THREE, em.canvas, { repeatX: 1, repeatY: 1, anisotropy: aniso }),
    };
  };

  const buildShippingContainerTexture = () => {
    const W = 256;
    const H = 128;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#d8dce2';
    ctx.fillRect(0, 0, W, H);
    // Vertical corrugated steel ribs
    for (let x = 8; x < W - 8; x += 10) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, 8, 4, H - 16);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 4, 8, 3, H - 16);
    }
    // Top & bottom steel rails + corner castings
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, W, 9);
    ctx.fillRect(0, H - 9, W, 9);
    ctx.fillRect(0, 0, 10, H);
    ctx.fillRect(W - 10, 0, 10, H);
    // Stencil cargo code markings
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '800 18px ui-monospace, monospace';
    ctx.fillText('TYO-86', 24, 34);
    ctx.fillRect(W - 64, 22, 40, 10);
    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  const tunnelTilePair = buildTunnelTileTextures();
  const tokyoSkyscraperPair = buildTokyoSkyscraperTextures();
  const shippingContainer = buildShippingContainerTexture();

  const makeJapaneseSignTexture = (routeCode = 'C1', jpText = '銀座  霞が関  芝浦', enText = 'GINZA · SHIBAURA') =>
    cachedSign(`jp|${routeCode}|${jpText}|${enText}`, () => {
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    // Classic Japanese Metropolitan Expressway green panel
    ctx.fillStyle = '#006e3a';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#002c18';
    ectx.fillRect(0, 0, W, H);

    const drawBorder = (c, col) => {
      c.strokeStyle = col;
      c.lineWidth = 10;
      c.strokeRect(14, 14, W - 28, H - 28);
    };
    drawBorder(ctx, '#f6fff8');
    drawBorder(ectx, '#d6ffe6');

    // Route shield badge on left (e.g., C1 / B)
    const drawShield = (c, bg, fg) => {
      c.fillStyle = bg;
      c.beginPath();
      c.roundRect(42, 54, 148, 148, 22);
      c.fill();
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 76px "Arial Black", system-ui, sans-serif';
      c.fillText(routeCode, 116, 132);
    };
    drawShield(ctx, '#ffffff', '#006e3a');
    drawShield(ectx, '#d8ffe8', '#00381e');

    // Japanese primary destination lettering + crisp English subtitle (clamped inside border)
    const maxTextW = W - 226 - 50; // 748px safe inside right green border
    const drawText = (c, jpCol, enCol) => {
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = jpCol;
      c.font = '900 64px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
      c.fillText(jpText, 226, 102, maxTextW);
      c.fillStyle = enCol;
      c.font = '800 38px system-ui, sans-serif';
      c.fillText(enText, 228, 184, maxTextW);
    };
    drawText(ctx, '#ffffff', '#e2ffe8');
    drawText(ectx, '#ffffff', '#c4ffda');

    const tex = finalizeTexture(THREE, canvas, { anisotropy: aniso, shared: true });
    const emTex = finalizeTexture(THREE, em.canvas, { anisotropy: aniso, shared: true });
    tex.userData.emissiveMap = emTex;
    return tex;
  });

  // --- Daikoku PA Procedural Textures ---
  const buildDaikokuApronTexture = () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);

    // Weathered dark-gray parking-lot asphalt base
    ctx.fillStyle = '#232830';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) {
      const gx = (i * 73) % W;
      const gy = (i * 137) % H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(gx, gy, 3 + (i % 6), 3 + (i % 6));
    }

    // Center driving aisle rubber tracks
    ctx.fillStyle = 'rgba(10, 12, 16, 0.34)';
    ctx.fillRect(W * 0.43, 0, 18, H);
    ctx.fillRect(W * 0.54, 0, 18, H);
    ctx.fillStyle = 'rgba(12, 14, 18, 0.18)';
    ctx.fillRect(W * 0.39, 0, 112, H);

    // Pedestrian crosswalk aisle stripes at top of tile
    ctx.fillStyle = 'rgba(242, 246, 250, 0.78)';
    for (let cx = W * 0.38; cx < W * 0.62; cx += 24) {
      ctx.fillRect(cx, 16, 12, 42);
    }

    // Crisp painted white parking stall bay lines along both sides of the aisle
    ctx.fillStyle = 'rgba(244, 248, 252, 0.92)';
    // Outer & inner stall boundary lines
    ctx.fillRect(14, 0, 6, H);
    ctx.fillRect(W * 0.35, 0, 7, H);
    ctx.fillRect(W * 0.64, 0, 7, H);
    ctx.fillRect(W - 20, 0, 6, H);

    // Perpendicular parking stall dividers (every 64px) + yellow curb wheel-stop bumpers
    for (let y = 0; y < H; y += 64) {
      ctx.fillStyle = 'rgba(244, 248, 252, 0.92)';
      ctx.fillRect(14, y, W * 0.35 - 14, 6);
      ctx.fillRect(W * 0.64, y, W - W * 0.64 - 14, 6);

      // Bold yellow curb bumpers inside each stall
      ctx.fillStyle = '#f2b824';
      ctx.fillRect(30, y + 18, 12, 32);
      ctx.fillRect(W - 42, y + 18, 12, 32);
    }

    return finalizeTexture(THREE, canvas, { repeat: true, rx: 1, ry: 2, anisotropy: aniso, srgb: true, shared: true });
  };

  const buildSteelTrussTexture = () => {
    const W = 256;
    const H = 128;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);

    // Top & bottom dark-metallic steel chords
    ctx.fillStyle = '#3c4552';
    ctx.fillRect(0, 0, W, 14);
    ctx.fillRect(0, H - 14, W, 14);
    ctx.fillStyle = '#626f82';
    ctx.fillRect(0, 2, W, 3);
    ctx.fillRect(0, H - 12, W, 3);

    // Diagonal X-bracing & vertical struts
    ctx.strokeStyle = '#475262';
    ctx.lineWidth = 9;
    const bay = 64;
    for (let x = 0; x < W; x += bay) {
      ctx.beginPath();
      ctx.moveTo(x + 4, 10);
      ctx.lineTo(x + 4, H - 10);
      ctx.moveTo(x + 4, 12);
      ctx.lineTo(x + bay - 4, H - 12);
      ctx.moveTo(x + bay - 4, 12);
      ctx.lineTo(x + 4, H - 12);
      ctx.stroke();
    }

    return finalizeTexture(THREE, canvas, { repeatX: 6, repeatY: 1, anisotropy: aniso });
  };

  let daikokuSignTex = null;
  const makeDaikokuSignTexture = () => {
    if (daikokuSignTex) return daikokuSignTex;
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    // Classic green Japanese Expressway sign panel
    ctx.fillStyle = '#006e3a';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#002c18';
    ectx.fillRect(0, 0, W, H);

    const drawBorder = (c, col) => {
      c.strokeStyle = col;
      c.lineWidth = 10;
      c.strokeRect(14, 14, W - 28, H - 28);
    };
    drawBorder(ctx, '#f6fff8');
    drawBorder(ectx, '#d6ffe6');

    // Classic blue 'P' Parking Area badge icon on left
    const drawParkingBadge = (c, bg, ring, fg) => {
      c.fillStyle = bg;
      c.beginPath();
      c.roundRect(42, 52, 152, 152, 22);
      c.fill();
      c.strokeStyle = ring;
      c.lineWidth = 7;
      c.stroke();
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 108px "Arial Black", system-ui, sans-serif';
      c.fillText('P', 118, 132);
    };
    drawParkingBadge(ctx, '#0d62c9', '#ffffff', '#ffffff');
    drawParkingBadge(ectx, '#1478ee', '#d8f0ff', '#ffffff');

    // Cleanly padded Japanese + English lettering with maxWidth guard
    const maxTextW = W - 230 - 52; // 742px safe inside right green border
    const drawText = (c, jpCol, enCol) => {
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = jpCol;
      c.font = '900 72px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
      c.fillText('大黒PA', 230, 100, maxTextW);
      c.fillStyle = enCol;
      c.font = '800 42px system-ui, sans-serif';
      c.fillText('DAIKOKU PARKING AREA', 232, 182, maxTextW);
    };
    drawText(ctx, '#ffffff', '#e4ffea');
    drawText(ectx, '#ffffff', '#c8ffdc');

    const tex = finalizeTexture(THREE, canvas, { anisotropy: aniso });
    const emTex = finalizeTexture(THREE, em.canvas, { anisotropy: aniso });
    tex.userData.emissiveMap = emTex;
    daikokuSignTex = tex;
    return tex;
  };

  const daikokuApron = buildDaikokuApronTexture();
  const steelTruss = buildSteelTrussTexture();

  // --- Tokyo Tower (Shiba Park) & Shibuya Crossing Procedural Textures ---
  const registerShared = (tex) => {
    sharedTextures.push(tex);
    return tex;
  };

  const makeExpresswaySign = (cache, key, badgeText, badgeBg, badgeFg, jpText, enText, badgeRadius = 22) => {
    if (cache.has(key)) return cache.get(key);
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    ctx.fillStyle = '#006e3a';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#002e1a';
    ectx.fillRect(0, 0, W, H);

    const drawBorder = (c, col) => {
      c.strokeStyle = col;
      c.lineWidth = 10;
      c.strokeRect(14, 14, W - 28, H - 28);
    };
    drawBorder(ctx, '#f6fff8');
    drawBorder(ectx, '#d6ffe6');

    const drawBadge = (c, bg, fg) => {
      c.fillStyle = bg;
      c.beginPath();
      c.roundRect(42, 54, 152, 148, badgeRadius);
      c.fill();
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `900 ${badgeText.length > 2 ? 58 : 74}px "Arial Black", system-ui, sans-serif`;
      c.fillText(badgeText, 118, 130, 134);
    };
    drawBadge(ctx, badgeBg, badgeFg);
    drawBadge(ectx, '#d8ffe8', '#00381e');

    // Generous right padding + maxWidth clamp so trailing glyphs never clip
    const textX = 226;
    const maxTextW = W - textX - 54;
    const drawText = (c, jpCol, enCol) => {
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = jpCol;
      c.font = '900 58px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
      c.fillText(jpText, textX, 102, maxTextW);
      c.fillStyle = enCol;
      c.font = '800 38px system-ui, sans-serif';
      c.fillText(enText, textX + 2, 182, maxTextW);
    };
    drawText(ctx, '#ffffff', '#e4ffea');
    drawText(ectx, '#ffffff', '#c8ffdc');

    const tex = registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
    const emTex = registerShared(finalizeTexture(THREE, em.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
    tex.userData.emissiveMap = emTex;
    cache.set(key, tex);
    return tex;
  };

  const tokyoSpecialSignCache = new Map();
  const makeTokyoTowerSignTexture = () => makeExpresswaySign(
    tokyoSpecialSignCache,
    'tokyo_tower',
    'C1',
    '#ffffff',
    '#006e3a',
    '芝公園・東京タワー',
    'TOKYO TOWER'
  );
  const makeShibuyaSignTexture = () => makeExpresswaySign(
    tokyoSpecialSignCache,
    'shibuya',
    '3号',
    '#ffffff',
    '#006e3a',
    '渋谷・スクランブル',
    'SHIBUYA CROSSING'
  );

  const buildChevronBarrierTexture = (dir = -1) => {
    const W = 512;
    const H = 128;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    // Deep crimson background with bold alternating reflective white arrows (<<< or >>>)
    const drawChevrons = (c, bg, fg, rim) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      c.fillStyle = rim;
      c.fillRect(0, 0, W, 10);
      c.fillRect(0, H - 10, W, 10);

      const step = 128;
      const arrowW = 62;
      const tipShift = dir < 0 ? -36 : 36;
      c.fillStyle = fg;
      for (let x = -step; x < W + step; x += step) {
        c.beginPath();
        c.moveTo(x, 12);
        c.lineTo(x + arrowW, 12);
        c.lineTo(x + arrowW + tipShift, H * 0.5);
        c.lineTo(x + arrowW, H - 12);
        c.lineTo(x, H - 12);
        c.lineTo(x + tipShift, H * 0.5);
        c.closePath();
        c.fill();
      }
    };

    drawChevrons(ctx, '#c91b22', '#f7f9fc', '#8c1016');
    drawChevrons(ectx, '#4f090c', '#eef6ff', '#2a0406');

    const map = registerShared(finalizeTexture(THREE, canvas, { repeat: true, rx: 2, ry: 1, anisotropy: aniso, srgb: true, shared: true }));
    const emMap = registerShared(finalizeTexture(THREE, em.canvas, { repeat: true, rx: 2, ry: 1, anisotropy: aniso, srgb: true, shared: true }));
    map.userData.emissiveMap = emMap;
    return map;
  };

  const buildTokyoTowerLatticeTextures = () => {
    const W = 256;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;
    ctx.clearRect(0, 0, W, H);
    ectx.clearRect(0, 0, W, H);

    // Alternating international orange-amber & golden-white illuminated lattice bays
    const bays = 8;
    const bayH = H / bays;
    for (let i = 0; i < bays; i++) {
      const y0 = i * bayH;
      const y1 = y0 + bayH;
      const isWhiteBand = i % 2 === 1;
      const strokeMain = isWhiteBand ? '#fff0d4' : '#ff551e';
      const strokeEm = isWhiteBand ? '#ffd996' : '#ff7b24';
      const strokeCross = isWhiteBand ? '#ffd28e' : '#ff8c33';

      // Outer structural horizontal chords
      ctx.fillStyle = strokeMain;
      ctx.fillRect(0, y0, W, 10);
      ctx.fillRect(0, y1 - 8, W, 8);
      ectx.fillStyle = strokeEm;
      ectx.fillRect(0, y0, W, 10);
      ectx.fillRect(0, y1 - 8, W, 8);

      // Dense crisscross steel X-bracing (2 columns across each face)
      const cols = 2;
      const colW = W / cols;
      for (let col = 0; col < cols; col++) {
        const x0 = col * colW;
        const x1 = x0 + colW;
        for (const [c, colHex, lw] of [[ctx, strokeCross, 11], [ectx, strokeEm, 9]]) {
          c.strokeStyle = colHex;
          c.lineWidth = lw;
          c.beginPath();
          c.moveTo(x0, y0 + 2);
          c.lineTo(x1, y1 - 2);
          c.moveTo(x1, y0 + 2);
          c.lineTo(x0, y1 - 2);
          // Secondary mid-strut
          c.moveTo(x0, (y0 + y1) * 0.5);
          c.lineTo(x1, (y0 + y1) * 0.5);
          c.stroke();
        }
      }

      // Vertical edge girders
      for (const vx of [0, W * 0.5 - 5, W - 10]) {
        ctx.fillStyle = strokeMain;
        ctx.fillRect(vx, y0, 10, bayH);
        ectx.fillStyle = strokeEm;
        ectx.fillRect(vx, y0, 10, bayH);
      }

      // Warm golden-amber uplight nodes at chord joints
      for (const nx of [8, W * 0.5, W - 8]) {
        const g = ectx.createRadialGradient(nx, y0 + 5, 1, nx, y0 + 5, 22);
        g.addColorStop(0, '#fff7dc');
        g.addColorStop(0.5, 'rgba(255, 165, 62, 0.72)');
        g.addColorStop(1, 'rgba(255, 120, 20, 0)');
        ectx.fillStyle = g;
        ectx.fillRect(nx - 22, y0 - 17, 44, 44);
      }
    }

    return {
      map: registerShared(finalizeTexture(THREE, canvas, { repeat: true, rx: 1, ry: 2, anisotropy: aniso, srgb: true, shared: true })),
      emissiveMap: registerShared(finalizeTexture(THREE, em.canvas, { repeat: true, rx: 1, ry: 2, anisotropy: aniso, srgb: true, shared: true })),
    };
  };

  const shibuyaBillboardCache = new Map();
  const makeShibuyaBillboardTexture = (variant = 0) => {
    const idx = ((variant % 4) + 4) % 4;
    if (shibuyaBillboardCache.has(idx)) return shibuyaBillboardCache.get(idx);

    const W = 512;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    const themes = [
      { bg1: '#0a1438', bg2: '#2d0b4e', a1: '#00f0ff', a2: '#ff32b8', jp: 'サイバー音 86', en: 'NEON PULSE FM' },
      { bg1: '#2a0924', bg2: '#ff512f', a1: '#ffe14d', a2: '#ff3f7f', jp: 'ドライヴ・ポップ', en: 'SUNSET SODA!' },
      { bg1: '#140c36', bg2: '#421678', a1: '#c66bff', a2: '#55f5ff', jp: '東京モード', en: 'STYLE SHIBUYA' },
      { bg1: '#061f29', bg2: '#0f4d4f', a1: '#7dff4c', a2: '#00e1ff', jp: '高速渋谷', en: 'TURBO ARCADE' },
    ];
    const t = themes[idx];

    for (const [c, isEm] of [[ctx, false], [ectx, true]]) {
      const grad = c.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, t.bg1);
      grad.addColorStop(1, t.bg2);
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Stylized geometric video-screen artwork per variant
      c.save();
      if (idx === 0) {
        // Equalizer bars & glowing horizon rings
        for (let b = 0; b < 16; b++) {
          const bh = 38 + Math.abs(Math.sin(b * 0.72 + 0.5)) * 135;
          c.fillStyle = b % 2 === 0 ? t.a1 : t.a2;
          c.globalAlpha = isEm ? 0.85 : 0.72;
          c.fillRect(24 + b * 29, H - 18 - bh, 18, bh);
        }
        c.globalAlpha = 0.45;
        c.strokeStyle = '#ffffff';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(W * 0.82, H * 0.34, 48, 0, Math.PI * 2);
        c.stroke();
      } else if (idx === 1) {
        // Retro segmented sun disc & fizzy bubbles
        c.fillStyle = t.a1;
        c.globalAlpha = 0.9;
        c.beginPath();
        c.arc(W * 0.78, H * 0.48, 74, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = t.bg2;
        for (let s = 0; s < 5; s++) c.fillRect(W * 0.62, H * 0.44 + s * 16, 170, 5 + s);
        c.fillStyle = '#ffffff';
        c.globalAlpha = 0.55;
        for (const [bx, by, br] of [[68, 52, 16], [108, 198, 22], [320, 44, 12], [290, 210, 18]]) {
          c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill();
        }
      } else if (idx === 2) {
        // Diagonal fashion ribbon blocks & circular badge
        c.fillStyle = t.a1;
        c.globalAlpha = 0.62;
        c.beginPath();
        c.moveTo(0, 180); c.lineTo(W, 44); c.lineTo(W, 126); c.lineTo(0, 256);
        c.closePath();
        c.fill();
        c.strokeStyle = t.a2;
        c.lineWidth = 8;
        c.globalAlpha = 0.9;
        c.beginPath();
        c.arc(W * 0.8, H * 0.5, 62, 0, Math.PI * 2);
        c.stroke();
      } else {
        // Retro arcade perspective grid & speed chevrons
        c.strokeStyle = t.a1;
        c.lineWidth = 3;
        c.globalAlpha = 0.55;
        for (let gx = 0; gx <= W; gx += 48) {
          c.beginPath(); c.moveTo(gx, H); c.lineTo(W * 0.5 + (gx - W * 0.5) * 0.4, 118); c.stroke();
        }
        for (let gy = 128; gy < H; gy += 28) {
          c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
        }
        c.fillStyle = t.a2;
        c.globalAlpha = 0.85;
        c.beginPath();
        c.moveTo(390, 44); c.lineTo(440, 44); c.lineTo(476, 102); c.lineTo(440, 160); c.lineTo(390, 160); c.lineTo(426, 102);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Side vertical katakana signage strip
      c.fillStyle = t.a1;
      c.fillRect(10, 12, 16, H - 24);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 7;
      c.strokeRect(4, 4, W - 8, H - 8);

      // Headline text with safe maxWidth
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = '#090b16';
      c.globalAlpha = 0.45;
      c.fillRect(36, 48, 344, 148);
      c.globalAlpha = 1;

      c.fillStyle = '#ffffff';
      c.font = '900 54px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
      c.fillText(t.jp, 48, 98, 322);
      c.fillStyle = t.a1;
      c.font = '900 34px "Arial Black", system-ui, sans-serif';
      c.fillText(t.en, 48, 158, 322);

      // Bottom broadcast LED ticker bar
      c.fillStyle = t.a2;
      c.fillRect(36, 206, W - 72, 24);
      c.fillStyle = '#ffffff';
      c.font = '800 16px system-ui, sans-serif';
      c.fillText('SHIBUYA LIVE  ///  NOW ON AIR  ///  24H', 48, 219, W - 96);
    }

    const tex = registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
    const emTex = registerShared(finalizeTexture(THREE, em.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
    tex.userData.emissiveMap = emTex;
    shibuyaBillboardCache.set(idx, tex);
    return tex;
  };

  const buildShibuyaStorefrontTextures = () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;
    const rng = makeRng(8609);

    ctx.fillStyle = '#181c2b';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#03050a';
    ectx.fillRect(0, 0, W, H);

    // Upper commercial stories (y = 0..370): lit office/retail windows + stacked neon signs
    for (let row = 0; row < 6; row++) {
      const y = 14 + row * 58;
      for (let col = 0; col < 6; col++) {
        const x = 14 + col * 82;
        const lit = rng() > 0.25;
        const palette = ['#ffe4a8', '#8cecff', '#ff92d8', '#ffffff', '#ffd06b'];
        const colHex = palette[Math.floor(rng() * palette.length)];
        ctx.fillStyle = lit ? colHex : '#202638';
        ctx.fillRect(x, y, 66, 38);
        if (lit) {
          ectx.fillStyle = colHex;
          ectx.globalAlpha = 0.65 + rng() * 0.3;
          ectx.fillRect(x, y, 66, 38);
          ectx.globalAlpha = 1;
        }
      }
      // Horizontal glowing facade signage strip between floors
      if (row === 2 || row === 4) {
        const bandCol = row === 2 ? '#ff2eb0' : '#00e6ff';
        ctx.fillStyle = bandCol;
        ctx.fillRect(0, y + 44, W, 11);
        ectx.fillStyle = bandCol;
        ectx.fillRect(0, y + 44, W, 11);
      }
    }

    // Warm golden ground-floor storefront / arcade glazing (y = 376..504)
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(0, 368, W, 144);
    for (let s = 0; s < 4; s++) {
      const sx = 12 + s * 126;
      const g1 = ctx.createLinearGradient(sx, 388, sx, 496);
      g1.addColorStop(0, '#fff2c2');
      g1.addColorStop(1, '#ff9d3b');
      ctx.fillStyle = g1;
      ctx.fillRect(sx, 388, 106, 108);
      ectx.fillStyle = g1;
      ectx.fillRect(sx, 388, 106, 108);

      // Mullion crossbars
      ctx.fillStyle = '#1b1d28';
      ctx.fillRect(sx + 50, 388, 6, 108);
      ctx.fillRect(sx, 438, 106, 6);
      ectx.fillStyle = '#08090e';
      ectx.fillRect(sx + 50, 388, 6, 108);
      ectx.fillRect(sx, 438, 106, 6);
    }

    return {
      map: registerShared(finalizeTexture(THREE, canvas, { repeat: true, rx: 1, ry: 1, anisotropy: aniso, srgb: true, shared: true })),
      emissiveMap: registerShared(finalizeTexture(THREE, em.canvas, { repeat: true, rx: 1, ry: 1, anisotropy: aniso, srgb: true, shared: true })),
    };
  };

  const buildShibuya109CrownTextures = () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    // Sleek silver-gray vertical cylindrical facade
    const bodyGrad = ctx.createLinearGradient(0, 0, W, 0);
    bodyGrad.addColorStop(0, '#6a7284');
    bodyGrad.addColorStop(0.5, '#adb6c8');
    bodyGrad.addColorStop(1, '#6a7284');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#090b16';
    ectx.fillRect(0, 0, W, H);

    // Fine vertical metallic ribs & slim lit slot windows
    for (let x = 0; x < W; x += 24) {
      ctx.fillStyle = 'rgba(20, 26, 40, 0.35)';
      ctx.fillRect(x, 128, 4, H - 128);
      if ((x / 24) % 3 === 1) {
        ctx.fillStyle = '#c8f2ff';
        ctx.fillRect(x + 8, 152, 8, 286);
        ectx.fillStyle = '#6fe5ff';
        ectx.globalAlpha = 0.55;
        ectx.fillRect(x + 8, 152, 8, 286);
        ectx.globalAlpha = 1;
      }
    }

    // Glowing magenta / purple landmark crown band at top
    const drawCrown = (c) => {
      const cGrad = c.createLinearGradient(0, 0, 0, 126);
      cGrad.addColorStop(0, '#4e1278');
      cGrad.addColorStop(0.5, '#cf20b8');
      cGrad.addColorStop(1, '#6e1699');
      c.fillStyle = cGrad;
      c.fillRect(0, 0, W, 126);
      c.fillStyle = '#ff9ef0';
      c.fillRect(0, 8, W, 7);
      c.fillRect(0, 114, W, 7);

      // Bold stylized geometric "109" inspired emblem repeated smoothly around cylinder
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 72px "Arial Black", system-ui, sans-serif';
      c.fillText('109', W * 0.25, 66);
      c.fillText('109', W * 0.75, 66);
    };
    drawCrown(ctx);
    drawCrown(ectx);

    return {
      map: registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true })),
      emissiveMap: registerShared(finalizeTexture(THREE, em.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true })),
    };
  };

  const buildShibuyaCrosswalkTexture = () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.clearRect(0, 0, W, H);

    const rng = makeRng(4410);
    const weatheredFill = (x, y, w, h, alpha = 0.88) => {
      ctx.fillStyle = `rgba(242, 246, 250, ${alpha})`;
      ctx.fillRect(x, y, w, h);
      // Subtle tire wear scuff cutouts
      ctx.clearRect(x + w * 0.15, y + h * rng() * 0.7, w * 0.14, 3);
      ctx.clearRect(x + w * 0.65, y + h * rng() * 0.7, w * 0.12, 2);
    };

    // Stop bars at top and bottom of intersection
    weatheredFill(12, 18, W - 24, 14, 0.86);
    weatheredFill(12, H - 32, W - 24, 14, 0.86);

    // Parallel north/south zebra crossings near both ends
    for (let x = 28; x < W - 28; x += 40) {
      weatheredFill(x, 42, 22, 92, 0.88);
      weatheredFill(x, H - 134, 22, 92, 0.88);
    }

    // Iconic diagonal scramble zebra crossings forming an X across the center
    const drawDiagonalSet = (angle) => {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(angle);
      for (let y = -180; y <= 180; y += 36) {
        if (Math.abs(y) > 48 && Math.abs(y) < 160) continue; // keep sleek crisp X stripes
        ctx.fillStyle = 'rgba(242, 246, 250, 0.84)';
        ctx.fillRect(-190, y - 10, 380, 18);
      }
      ctx.restore();
    };
    drawDiagonalSet(Math.PI * 0.25);
    drawDiagonalSet(-Math.PI * 0.25);

    // Faint tire wear scuffs across diagonals
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.12 + rng() * 0.24})`;
      ctx.fillRect(rng() * W, rng() * H, 4 + rng() * 14, 10 + rng() * 28);
    }
    ctx.globalCompositeOperation = 'source-over';

    return registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
  };

  const chevronBarrierLeft = buildChevronBarrierTexture(-1);
  const chevronBarrierRight = buildChevronBarrierTexture(1);
  const tokyoTowerLatticePair = buildTokyoTowerLatticeTextures();
  const shibuyaStorefrontPair = buildShibuyaStorefrontTextures();
  const shibuya109CrownPair = buildShibuya109CrownTextures();
  const shibuyaCrosswalk = buildShibuyaCrosswalkTexture();

  // --- C1 Airport Route & Yokohama Factory (Night) Procedural Textures ---
  const airportFactorySignCache = new Map();
  const makeAirportSignTexture = () => {
    if (airportFactorySignCache.has('airport')) return airportFactorySignCache.get('airport');
    const W = 1024;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    ctx.fillStyle = '#006e3a';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#002e1a';
    ectx.fillRect(0, 0, W, H);

    const drawBorder = (c, col) => {
      c.strokeStyle = col;
      c.lineWidth = 10;
      c.strokeRect(14, 14, W - 28, H - 28);
    };
    drawBorder(ctx, '#f6fff8');
    drawBorder(ectx, '#d6ffe6');

    // Left C1 badge with tiny white airplane icon tucked cleanly in upper corner
    const drawBadge = (c, bg, fg, planeCol) => {
      c.fillStyle = bg;
      c.beginPath();
      c.roundRect(42, 54, 152, 148, 22);
      c.fill();
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 72px "Arial Black", system-ui, sans-serif';
      c.fillText('C1', 118, 134, 134);

      // Tiny crisp airplane silhouette icon next to text
      c.save();
      c.translate(W - 112, 128);
      c.rotate(-0.35);
      c.fillStyle = planeCol;
      c.beginPath();
      c.moveTo(46, 0);
      c.lineTo(10, -8);
      c.lineTo(-10, -44);
      c.lineTo(-22, -44);
      c.lineTo(-10, -8);
      c.lineTo(-36, -6);
      c.lineTo(-46, -20);
      c.lineTo(-54, -20);
      c.lineTo(-46, 0);
      c.lineTo(-54, 20);
      c.lineTo(-46, 20);
      c.lineTo(-36, 6);
      c.lineTo(-10, 8);
      c.lineTo(-22, 44);
      c.lineTo(-10, 44);
      c.lineTo(10, 8);
      c.closePath();
      c.fill();
      c.restore();
    };
    drawBadge(ctx, '#ffffff', '#006e3a', '#ffffff');
    drawBadge(ectx, '#d8ffe8', '#00381e', '#eafff2');

    // Clamped generously to avoid touching right airplane icon or border
    const maxTextW = W - 226 - 196;
    const drawText = (c, jpCol, enCol) => {
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = jpCol;
      c.font = '900 62px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
      c.fillText('羽田空港', 228, 100, maxTextW);
      c.fillStyle = enCol;
      c.font = '800 38px system-ui, sans-serif';
      c.fillText('HANEDA AIRPORT', 230, 182, maxTextW);
    };
    drawText(ctx, '#ffffff', '#e4ffea');
    drawText(ectx, '#ffffff', '#c8ffdc');

    const tex = registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
    const emTex = registerShared(finalizeTexture(THREE, em.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
    tex.userData.emissiveMap = emTex;
    airportFactorySignCache.set('airport', tex);
    return tex;
  };

  const makeFactorySignTexture = () => makeExpresswaySign(
    airportFactorySignCache,
    'factory',
    'K',
    '#ffffff',
    '#006e3a',
    '横浜工場地帯',
    'YOKOHAMA FACTORY'
  );

  const buildRefineryLatticeTextures = () => {
    const W = 512;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;
    const rng = makeRng(9124);

    // Dark weathered industrial steel shell
    ctx.fillStyle = '#1b222c';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#030508';
    ectx.fillRect(0, 0, W, H);

    // Vertical piping runs & structural scaffolding grid
    for (let x = 0; x < W; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? '#2f3a4a' : '#242d3a';
      ctx.fillRect(x, 0, x % 64 === 0 ? 7 : 4, H);
    }
    for (let y = 0; y < H; y += 64) {
      ctx.fillStyle = '#384456';
      ctx.fillRect(0, y, W, 8);
      ctx.strokeStyle = '#2c3645';
      ctx.lineWidth = 3;
      for (let x = 0; x < W; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x + 64, y + 64);
        ctx.moveTo(x + 64, y + 8);
        ctx.lineTo(x, y + 64);
        ctx.stroke();
      }
    }

    // Tiered lighting: cool-white/ice-blue LED work lights (upper), emerald strips (mid), amber sodium (lower)
    for (let tier = 0; tier < 8; tier++) {
      const y = tier * 64 + 14;
      const isLower = tier >= 6;
      const isEmerald = tier === 4;
      for (let x = 18; x < W; x += 64) {
        if (rng() < 0.22) continue;
        const col = isLower ? '#ffb347' : isEmerald ? '#26f09c' : (rng() > 0.35 ? '#dff6ff' : '#8fd8ff');
        const lw = isEmerald ? 42 : 12;
        const lh = isEmerald ? 8 : 10;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, lw, lh);
        ectx.fillStyle = col;
        ectx.fillRect(x, y, lw, lh);

        // Soft bloom dot on emissive map
        const g = ectx.createRadialGradient(x + lw * 0.5, y + lh * 0.5, 1, x + lw * 0.5, y + lh * 0.5, isLower ? 26 : 18);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ectx.fillStyle = g;
        ectx.fillRect(x - 16, y - 16, lw + 32, lh + 32);
      }
    }

    return {
      map: registerShared(finalizeTexture(THREE, canvas, { repeat: true, rx: 1, ry: 2, anisotropy: aniso, srgb: true, shared: true })),
      emissiveMap: registerShared(finalizeTexture(THREE, em.canvas, { repeat: true, rx: 1, ry: 2, anisotropy: aniso, srgb: true, shared: true })),
    };
  };

  const buildSmokestackStripeTexture = () => {
    const W = 256;
    const H = 512;
    const { canvas, ctx } = makeCanvas(W, H);
    const rng = makeRng(7031);

    const bands = 8;
    const bh = H / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c92228' : '#eaeff4';
      ctx.fillRect(0, i * bh, W, bh);
      // Slight soot darkening near seams
      ctx.fillStyle = 'rgba(20, 22, 26, 0.14)';
      ctx.fillRect(0, i * bh, W, 6);
    }
    // Weathered vertical streaks
    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = `rgba(18, 20, 24, ${0.06 + rng() * 0.12})`;
      ctx.fillRect(rng() * W, rng() * H, 2 + rng() * 6, 18 + rng() * 75);
    }
    return registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true }));
  };

  const buildAirportTerminalTextures = () => {
    const W = 512;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    ctx.fillStyle = '#202a38';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#04070d';
    ectx.fillRect(0, 0, W, H);

    // Sleek horizontal midnight concourse glass bands (cool cyan-white interior glow)
    const bands = [
      { y: 36, h: 68, a: 0.78 },
      { y: 128, h: 92, a: 0.92 },
    ];
    for (const b of bands) {
      const grad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      grad.addColorStop(0, '#c8f5ff');
      grad.addColorStop(0.55, '#6cd4f5');
      grad.addColorStop(1, '#2f7da3');
      ctx.fillStyle = grad;
      ctx.fillRect(0, b.y, W, b.h);

      ectx.save();
      ectx.globalAlpha = b.a;
      ectx.fillStyle = grad;
      ectx.fillRect(0, b.y, W, b.h);
      ectx.restore();

      // Dark architectural vertical steel mullions
      for (let x = 0; x < W; x += 32) {
        ctx.fillStyle = '#141c28';
        ctx.fillRect(x, b.y, 5, b.h);
        ectx.fillStyle = '#05080d';
        ectx.fillRect(x, b.y, 5, b.h);
      }
    }

    // Sleek roof fascia strip
    ctx.fillStyle = '#3b4859';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = '#9fe9ff';
    ctx.fillRect(0, 22, W, 4);
    ectx.fillStyle = '#7de2ff';
    ectx.fillRect(0, 22, W, 4);

    return {
      map: registerShared(finalizeTexture(THREE, canvas, { repeat: true, rx: 2, ry: 1, anisotropy: aniso, srgb: true, shared: true })),
      emissiveMap: registerShared(finalizeTexture(THREE, em.canvas, { repeat: true, rx: 2, ry: 1, anisotropy: aniso, srgb: true, shared: true })),
    };
  };

  const refineryLatticePair = buildRefineryLatticeTextures();
  const smokestackStripe = buildSmokestackStripeTexture();
  const airportTerminalPair = buildAirportTerminalTextures();

  // --- Daikoku PA Rest-Area Storefront & Roof Sign ---
  const buildDaikokuRestTextures = () => {
    const W = 512;
    const H = 256;
    const { canvas, ctx } = makeCanvas(W, H);
    const em = makeCanvas(W, H);
    const ectx = em.ctx;

    ctx.fillStyle = '#2c3442';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#04060a';
    ectx.fillRect(0, 0, W, H);

    // Warm convenience-store glass facade on left 60%
    const g1 = ctx.createLinearGradient(0, 62, 0, 232);
    g1.addColorStop(0, '#fff5d1');
    g1.addColorStop(1, '#ffb357');
    ctx.fillStyle = g1;
    ctx.fillRect(16, 62, 290, 170);
    ectx.fillStyle = g1;
    ectx.fillRect(16, 62, 290, 170);

    // Classic Japanese konbini tricolor awning stripe (green / white / orange)
    for (const c of [ctx, ectx]) {
      c.fillStyle = '#00a859'; c.fillRect(16, 36, 290, 10);
      c.fillStyle = '#ffffff'; c.fillRect(16, 46, 290, 8);
      c.fillStyle = '#ff6f1e'; c.fillRect(16, 54, 290, 8);
      // Mullion dividers
      c.fillStyle = '#202632';
      for (let x = 74; x < 300; x += 58) c.fillRect(x, 62, 5, 170);
    }

    // Glowing row of Japanese vending machines on right 35%
    const vmColors = ['#e83838', '#2288ee', '#ffffff', '#22b86a'];
    for (let v = 0; v < 4; v++) {
      const vx = 324 + v * 44;
      ctx.fillStyle = vmColors[v];
      ctx.fillRect(vx, 92, 36, 140);
      ctx.fillStyle = '#fff5dc';
      ctx.fillRect(vx + 4, 104, 28, 72);
      ectx.fillStyle = '#ffe9b8';
      ectx.fillRect(vx + 4, 104, 28, 72);
    }

    // Roof sign panel (大黒PA / DAIKOKU)
    const sW = 512;
    const sH = 128;
    const sc = makeCanvas(sW, sH);
    const sem = makeCanvas(sW, sH);
    for (const [c, bg, fg] of [[sc.ctx, '#006e3a', '#ffffff'], [sem.ctx, '#004224', '#e8fff0']]) {
      c.fillStyle = bg;
      c.fillRect(0, 0, sW, sH);
      c.strokeStyle = fg;
      c.lineWidth = 6;
      c.strokeRect(8, 8, sW - 16, sH - 16);
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 62px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", system-ui, sans-serif';
      c.fillText('大黒PA', sW * 0.5, 64, sW - 48);
    }

    return {
      facade: registerShared(finalizeTexture(THREE, canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true })),
      facadeEm: registerShared(finalizeTexture(THREE, em.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true })),
      sign: registerShared(finalizeTexture(THREE, sc.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true })),
      signEm: registerShared(finalizeTexture(THREE, sem.canvas, { repeat: false, anisotropy: aniso, srgb: true, shared: true })),
    };
  };

  const daikokuRestSet = buildDaikokuRestTextures();

  return {
    asphalt,
    asphaltRoughness,
    asphaltBump,
    curb,
    curbRoughness,
    curbBump,
    gore,
    sand,
    sandRoughness,
    sandBump,
    canyonRock,
    canyonRockRoughness,
    canyonRockBump,
    cliffRock,
    cliffRockRoughness,
    cliffRockBump,
    grass,
    hill,
    hillRoughness,
    hillBump,
    water,
    waterRoughness,
    waterBump,
    glow,
    smoke,
    tireTrack,
    slipStreak,
    tunnelTile: tunnelTilePair.map,
    tunnelTileEmissive: tunnelTilePair.emissiveMap,
    tokyoSkyscraper: tokyoSkyscraperPair.map,
    tokyoSkyscraperEmissive: tokyoSkyscraperPair.emissiveMap,
    shippingContainer,
    daikokuApron,
    steelTruss,
    chevronBarrierLeft,
    chevronBarrierRight,
    tokyoTowerLattice: tokyoTowerLatticePair.map,
    tokyoTowerLatticeEmissive: tokyoTowerLatticePair.emissiveMap,
    shibuyaStorefront: shibuyaStorefrontPair.map,
    shibuyaStorefrontEmissive: shibuyaStorefrontPair.emissiveMap,
    shibuya109Crown: shibuya109CrownPair.map,
    shibuya109CrownEmissive: shibuya109CrownPair.emissiveMap,
    shibuyaCrosswalk,
    refineryLattice: refineryLatticePair.map,
    refineryLatticeEmissive: refineryLatticePair.emissiveMap,
    smokestackStripe,
    airportTerminal: airportTerminalPair.map,
    airportTerminalEmissive: airportTerminalPair.emissiveMap,
    daikokuRestFacade: daikokuRestSet.facade,
    daikokuRestFacadeEmissive: daikokuRestSet.facadeEm,
    daikokuRestSign: daikokuRestSet.sign,
    daikokuRestSignEmissive: daikokuRestSet.signEm,
    makePlateTexture,
    makeGantryBanner,
    makeForkSignTexture,
    makeBillboardTexture,
    makeJapaneseSignTexture,
    makeDaikokuSignTexture,
    makeTokyoTowerSignTexture,
    makeShibuyaSignTexture,
    makeShibuyaBillboardTexture,
    makeAirportSignTexture,
    makeFactorySignTexture,
    dispose() {
      sharedTextures.forEach((t) => t.dispose());
    },
  };
}
