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

  // Base charcoal coastal asphalt (albedo), matte stone roughness (~0.88), neutral bump (128)
  a.fillStyle = '#383c46';
  a.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(228,228,228)';
  r.fillRect(0, 0, W, H);
  b.fillStyle = 'rgb(128,128,128)';
  b.fillRect(0, 0, W, H);

  // Subtle warm highway crown shading across width
  const sheen = a.createLinearGradient(0, 0, W, 0);
  sheen.addColorStop(0, 'rgba(0,0,0,0.22)');
  sheen.addColorStop(0.12, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(0.5, 'rgba(255,244,230,0.055)');
  sheen.addColorStop(0.88, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  a.fillStyle = sheen;
  a.fillRect(0, 0, W, H);

  // Darker, smoother polished tire-wear tracks in all 4 lanes -> drop roughness to ~0.34 for golden sunset glare!
  const laneCenters = [0.125, 0.375, 0.625, 0.875];
  for (const lc of laneCenters) {
    for (const offset of [-0.036, 0.036]) {
      const x = (lc + offset) * W;
      const ag = a.createLinearGradient(x - 16, 0, x + 16, 0);
      ag.addColorStop(0, 'rgba(14,16,22,0)');
      ag.addColorStop(0.5, 'rgba(14,16,22,0.34)');
      ag.addColorStop(1, 'rgba(14,16,22,0)');
      a.fillStyle = ag;
      a.fillRect(x - 16, 0, 32, H);

      const rg = r.createLinearGradient(x - 18, 0, x + 18, 0);
      rg.addColorStop(0, 'rgba(84,84,84,0)');
      rg.addColorStop(0.5, 'rgba(84,84,84,0.88)'); // polished rubber/oil track catches low-angle sun!
      rg.addColorStop(1, 'rgba(84,84,84,0)');
      r.fillStyle = rg;
      r.fillRect(x - 18, 0, 36, H);

      const bg = b.createLinearGradient(x - 14, 0, x + 14, 0);
      bg.addColorStop(0, 'rgba(110,110,110,0)');
      bg.addColorStop(0.5, 'rgba(110,110,110,0.35)');
      bg.addColorStop(1, 'rgba(110,110,110,0)');
      b.fillStyle = bg;
      b.fillRect(x - 14, 0, 28, H);
    }
  }

  // Micro-grain mineral aggregate speckle synchronized across albedo, roughness & bump!
  for (let i = 0; i < 20000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const bright = rng() > 0.44;
    const sz = rng() > 0.82 ? 2.1 : 1.25;
    const v = bright ? 98 + Math.floor(rng() * 62) : 24 + Math.floor(rng() * 30);
    const alpha = 0.09 + rng() * 0.16;
    a.fillStyle = `rgba(${v},${v + 2},${v + 7},${alpha})`;
    a.fillRect(x, y, sz, sz);

    const bv = bright ? 156 + Math.floor(rng() * 68) : 68 + Math.floor(rng() * 44);
    b.fillStyle = `rgba(${bv},${bv},${bv},0.48)`;
    b.fillRect(x, y, sz, sz);

    if (i % 2 === 0) {
      const rv = bright ? 176 + Math.floor(rng() * 42) : 230 + Math.floor(rng() * 24);
      r.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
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

  const glow = finalizeTexture(THREE, buildGlowCanvas(), { repeat: false, anisotropy: 1, srgb: true, shared: true });
  const smoke = finalizeTexture(THREE, buildSmokeCanvas(), { repeat: false, anisotropy: 1, srgb: true, shared: true });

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
    glow, smoke,
  ];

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

  const makeGantryBanner = (type, title, subtitle) => {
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

    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  const makeForkSignTexture = (leftLabel, rightLabel) => {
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

    return finalizeTexture(THREE, canvas, { anisotropy: aniso });
  };

  // Sharp 1986 Sega OutRun retro neon billboard + matching emissive glow mask!
  const makeBillboardTexture = (title, sub, accentHex = '#ff5b3e') => {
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

    const tex = finalizeTexture(THREE, canvas, { anisotropy: aniso, srgb: true, shared: false });
    const emTex = finalizeTexture(THREE, emissive.canvas, { anisotropy: aniso, srgb: true, shared: false });
    tex.userData.isBillboard = true;
    tex.userData.emissiveMap = emTex;
    return tex;
  };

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

  const jpSignCache = new Map();
  const makeJapaneseSignTexture = (routeCode = 'C1', jpText = '銀座  霞が関  芝浦', enText = 'GINZA · SHIBAURA') => {
    const cacheKey = `${routeCode}|${jpText}|${enText}`;
    if (jpSignCache.has(cacheKey)) return jpSignCache.get(cacheKey);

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

    const tex = finalizeTexture(THREE, canvas, { anisotropy: aniso });
    const emTex = finalizeTexture(THREE, em.canvas, { anisotropy: aniso });
    tex.userData.emissiveMap = emTex;
    jpSignCache.set(cacheKey, tex);
    return tex;
  };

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
    tunnelTile: tunnelTilePair.map,
    tunnelTileEmissive: tunnelTilePair.emissiveMap,
    tokyoSkyscraper: tokyoSkyscraperPair.map,
    tokyoSkyscraperEmissive: tokyoSkyscraperPair.emissiveMap,
    shippingContainer,
    makePlateTexture,
    makeGantryBanner,
    makeForkSignTexture,
    makeBillboardTexture,
    makeJapaneseSignTexture,
    dispose() {
      sharedTextures.forEach((t) => t.dispose());
    },
  };
}
