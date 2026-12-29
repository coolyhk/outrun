import * as THREE from 'three';

// Shared fullscreen-triangle vertex shader (3 vertices, zero diagonal overdraw)
const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Pass 1: Jimenez 13-tap downsample with Karis Average + soft-knee HDR bloom prefilter
// Suppresses distant skyscraper window & neon-sign firefly shimmer cleanly at 300+ km/h.
const PREFILTER_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tInput;
  uniform vec2 uTexelSize;
  uniform float uThreshold;
  uniform float uKnee;
  uniform float uMaxLuma;
  varying vec2 vUv;

  float luma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  vec3 prefilter(vec3 c) {
    c = min(max(c, vec3(0.0)), vec3(uMaxLuma));
    float br = max(c.r, max(c.g, c.b));
    float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    rq = (rq * rq) / max(4.0 * uKnee, 0.0001);
    float w = max(rq, br - uThreshold) / max(br, 0.0001);
    return c * w;
  }

  vec3 karisBox(vec3 a, vec3 b, vec3 c, vec3 d) {
    float wa = 1.0 / (1.0 + luma(a));
    float wb = 1.0 / (1.0 + luma(b));
    float wc = 1.0 / (1.0 + luma(c));
    float wd = 1.0 / (1.0 + luma(d));
    return (a * wa + b * wb + c * wc + d * wd) / max(wa + wb + wc + wd, 0.0001);
  }

  void main() {
    vec2 t = uTexelSize;
    vec3 a = prefilter(texture2D(tInput, vUv + t * vec2(-2.0,  2.0)).rgb);
    vec3 b = prefilter(texture2D(tInput, vUv + t * vec2( 0.0,  2.0)).rgb);
    vec3 c = prefilter(texture2D(tInput, vUv + t * vec2( 2.0,  2.0)).rgb);
    vec3 d = prefilter(texture2D(tInput, vUv + t * vec2(-2.0,  0.0)).rgb);
    vec3 e = prefilter(texture2D(tInput, vUv).rgb);
    vec3 f = prefilter(texture2D(tInput, vUv + t * vec2( 2.0,  0.0)).rgb);
    vec3 g = prefilter(texture2D(tInput, vUv + t * vec2(-2.0, -2.0)).rgb);
    vec3 h = prefilter(texture2D(tInput, vUv + t * vec2( 0.0, -2.0)).rgb);
    vec3 i = prefilter(texture2D(tInput, vUv + t * vec2( 2.0, -2.0)).rgb);

    vec3 j = prefilter(texture2D(tInput, vUv + t * vec2(-1.0,  1.0)).rgb);
    vec3 k = prefilter(texture2D(tInput, vUv + t * vec2( 1.0,  1.0)).rgb);
    vec3 l = prefilter(texture2D(tInput, vUv + t * vec2(-1.0, -1.0)).rgb);
    vec3 m = prefilter(texture2D(tInput, vUv + t * vec2( 1.0, -1.0)).rgb);

    // 5 Karis-weighted 2x2 groups (Jimenez 2014) -> rock-solid temporal stability
    vec3 g0 = karisBox(j, k, l, m) * 0.5;
    vec3 g1 = karisBox(a, b, d, e) * 0.125;
    vec3 g2 = karisBox(b, c, e, f) * 0.125;
    vec3 g3 = karisBox(d, e, g, h) * 0.125;
    vec3 g4 = karisBox(e, f, h, i) * 0.125;
    gl_FragColor = vec4(g0 + g1 + g2 + g3 + g4, 1.0);
  }
`;

// Pass 2: Jimenez 13-tap Kawase pyramid downsample (Mip i-1 -> Mip i)
const DOWNSAMPLE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tInput;
  uniform vec2 uTexelSize;
  varying vec2 vUv;

  void main() {
    vec2 t = uTexelSize;
    vec3 a = texture2D(tInput, vUv + t * vec2(-2.0,  2.0)).rgb;
    vec3 b = texture2D(tInput, vUv + t * vec2( 0.0,  2.0)).rgb;
    vec3 c = texture2D(tInput, vUv + t * vec2( 2.0,  2.0)).rgb;
    vec3 d = texture2D(tInput, vUv + t * vec2(-2.0,  0.0)).rgb;
    vec3 e = texture2D(tInput, vUv).rgb;
    vec3 f = texture2D(tInput, vUv + t * vec2( 2.0,  0.0)).rgb;
    vec3 g = texture2D(tInput, vUv + t * vec2(-2.0, -2.0)).rgb;
    vec3 h = texture2D(tInput, vUv + t * vec2( 0.0, -2.0)).rgb;
    vec3 i = texture2D(tInput, vUv + t * vec2( 2.0, -2.0)).rgb;

    vec3 j = texture2D(tInput, vUv + t * vec2(-1.0,  1.0)).rgb;
    vec3 k = texture2D(tInput, vUv + t * vec2( 1.0,  1.0)).rgb;
    vec3 l = texture2D(tInput, vUv + t * vec2(-1.0, -1.0)).rgb;
    vec3 m = texture2D(tInput, vUv + t * vec2( 1.0, -1.0)).rgb;

    vec3 col = e * 0.125;
    col += (a + c + g + i) * 0.03125;
    col += (b + d + f + h) * 0.0625;
    col += (j + k + l + m) * 0.125;
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Pass 3: 9-tap Tent Upsample with anisotropic radius (uRadius.x > uRadius.y on mid mip for WMMT horizontal anamorphic streaks!)
const UPSAMPLE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tLow;
  uniform sampler2D tHigh;
  uniform vec2 uRadius;
  uniform float uWeight;
  varying vec2 vUv;

  void main() {
    vec2 r = uRadius;
    vec3 s  = texture2D(tLow, vUv + vec2(-r.x,  r.y)).rgb * 1.0;
    s += texture2D(tLow, vUv + vec2( 0.0,  r.y)).rgb * 2.0;
    s += texture2D(tLow, vUv + vec2( r.x,  r.y)).rgb * 1.0;
    s += texture2D(tLow, vUv + vec2(-r.x,  0.0)).rgb * 2.0;
    s += texture2D(tLow, vUv).rgb * 4.0;
    s += texture2D(tLow, vUv + vec2( r.x,  0.0)).rgb * 2.0;
    s += texture2D(tLow, vUv + vec2(-r.x, -r.y)).rgb * 1.0;
    s += texture2D(tLow, vUv + vec2( 0.0, -r.y)).rgb * 2.0;
    s += texture2D(tLow, vUv + vec2( r.x, -r.y)).rgb * 1.0;
    s *= (1.0 / 16.0);

    vec3 base = texture2D(tHigh, vUv).rgb;
    gl_FragColor = vec4(base + s * uWeight, 1.0);
  }
`;

// Pass 4: Final Composite
// - Edge-only radial speed blur (center 42% stays 100% razor-sharp for traffic readability at 300+ km/h!)
// - Edge-only boost chromatic aberration
// - Additive HDR Kawase bloom + anamorphic streaks
// - Subtle filmic vignette (no sharpening -> zero dark-skyline ringing halos)
// - Native Three.js r170 ACES Filmic tone mapping + linear->sRGB output when rendering HDR
const COMPOSITE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uBloomStrength;
  uniform float uRadialBlur;
  uniform float uChroma;
  uniform float uVignette;
  uniform float uIsHDR;
  varying vec2 vUv;

  void main() {
    vec2 fromCenter = vUv - vec2(0.5, 0.48);
    float dist = length(fromCenter * vec2(1.18, 1.0));
    // Strictly mask radial blur & chromatic split to outer screen periphery!
    float edgeMask = smoothstep(0.42, 0.96, dist);

    vec3 sceneCol;
    float blurAmt = uRadialBlur * edgeMask;
    if (blurAmt > 0.0004) {
      vec2 stepDir = fromCenter * blurAmt;
      vec3 acc = texture2D(tScene, vUv).rgb * 0.36;
      acc += texture2D(tScene, vUv - stepDir * 0.35).rgb * 0.24;
      acc += texture2D(tScene, vUv - stepDir * 0.72).rgb * 0.18;
      acc += texture2D(tScene, vUv - stepDir * 1.12).rgb * 0.13;
      acc += texture2D(tScene, vUv - stepDir * 1.55).rgb * 0.09;
      sceneCol = acc;
    } else {
      sceneCol = texture2D(tScene, vUv).rgb;
    }

    float chromaAmt = uChroma * edgeMask;
    if (chromaAmt > 0.0002) {
      vec2 cOff = fromCenter * chromaAmt;
      sceneCol.r = texture2D(tScene, vUv + cOff).r;
      sceneCol.b = texture2D(tScene, vUv - cOff).b;
    }

    vec3 bloomCol = texture2D(tBloom, vUv).rgb;
    vec3 col = sceneCol + bloomCol * uBloomStrength;

    // Gentle optical corner framing (keeps daytime bright & night cinema-rich)
    col *= (1.0 - edgeMask * uVignette);

    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);

    // Apply Three.js r170 ACES Filmic + toneMappingExposure + linear->sRGB ONCE at final screen output
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createFullscreenTriangleGeometry() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  geo.setAttribute(
    'uv',
    new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2)
  );
  return geo;
}

export class PostFxPipeline {
  constructor(renderer, opts = {}) {
    this.renderer = renderer;
    this.isWebGL2 = Boolean(renderer?.capabilities?.isWebGL2);
    const gl = renderer?.getContext?.();
    this.hasHalfFloat = this.isWebGL2 && Boolean(
      gl?.getExtension('EXT_color_buffer_half_float') || gl?.getExtension('EXT_color_buffer_float')
    );
    this.targetType = this.hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.maxSamples = this.isWebGL2 ? Math.min(2, renderer.capabilities.maxSamples || 2) : 0;

    this.quality = opts.quality || 'HIGH';
    this.mipCount = this.quality === 'HIGH' ? 5 : 3;
    this.samples = this.quality === 'HIGH' ? this.maxSamples : 0;
    this.width = 1;
    this.height = 1;

    this.sceneTarget = null;
    this.downMips = [];
    this.upMips = [];

    this._fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._fsGeo = createFullscreenTriangleGeometry();
    this._fsScene = new THREE.Scene();
    this._fsMesh = new THREE.Mesh(this._fsGeo, null);
    this._fsMesh.frustumCulled = false;
    this._fsScene.add(this._fsMesh);

    this._prefilterMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: PREFILTER_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tInput: { value: null },
        uTexelSize: { value: new THREE.Vector2(1, 1) },
        uThreshold: { value: 1.12 },
        uKnee: { value: 0.28 },
        uMaxLuma: { value: 12.0 },
      },
    });

    this._downsampleMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: DOWNSAMPLE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tInput: { value: null },
        uTexelSize: { value: new THREE.Vector2(1, 1) },
      },
    });

    this._upsampleMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: UPSAMPLE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        tLow: { value: null },
        tHigh: { value: null },
        uRadius: { value: new THREE.Vector2(0.002, 0.002) },
        uWeight: { value: 0.85 },
      },
    });

    this._compositeMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: true,
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        uBloomStrength: { value: 0.44 },
        uRadialBlur: { value: 0.0 },
        uChroma: { value: 0.0 },
        uVignette: { value: 0.12 },
        uIsHDR: { value: this.hasHalfFloat ? 1.0 : 0.0 },
      },
    });
  }

  _disposeTargets() {
    if (this.sceneTarget) {
      this.sceneTarget.dispose();
      this.sceneTarget = null;
    }
    for (const rt of this.downMips) rt.dispose();
    for (const rt of this.upMips) rt.dispose();
    this.downMips = [];
    this.upMips = [];
  }

  _makeRT(w, h, withDepth = false, samples = 0) {
    const rt = new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), {
      type: this.targetType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: withDepth,
      stencilBuffer: false,
      samples,
    });
    rt.texture.generateMipmaps = false;
    return rt;
  }

  configure(width, height, quality = this.quality) {
    const targetW = Math.max(2, Math.floor(width));
    const targetH = Math.max(2, Math.floor(height));
    const q = quality || 'HIGH';
    const nextMips = q === 'HIGH' ? 5 : 3;
    const nextSamples = q === 'HIGH' ? this.maxSamples : 0;

    if (
      this.sceneTarget &&
      this.width === targetW &&
      this.height === targetH &&
      this.mipCount === nextMips &&
      this.samples === nextSamples
    ) {
      return;
    }

    this._disposeTargets();
    this.width = targetW;
    this.height = targetH;
    this.quality = q;
    this.mipCount = nextMips;
    this.samples = nextSamples;

    this.sceneTarget = this._makeRT(targetW, targetH, true, nextSamples);

    let mw = Math.max(2, Math.floor(targetW / 2));
    let mh = Math.max(2, Math.floor(targetH / 2));
    for (let i = 0; i < nextMips; i++) {
      this.downMips.push(this._makeRT(mw, mh, false, 0));
      if (i < nextMips - 1) {
        this.upMips.push(this._makeRT(mw, mh, false, 0));
      }
      mw = Math.max(2, Math.floor(mw / 2));
      mh = Math.max(2, Math.floor(mh / 2));
    }
  }

  render(scene, camera, params = {}) {
    if (!this.sceneTarget || this.downMips.length === 0) {
      this.renderer.render(scene, camera);
      return;
    }

    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const prevAutoClear = r.autoClear;
    r.autoClear = true;

    // 1. Render 3D scene into linear HDR (or LDR fallback) MSAA target
    r.setRenderTarget(this.sceneTarget);
    r.render(scene, camera);

    // 2. Mip 0: Jimenez 13-tap Karis-averaged HDR threshold prefilter
    const nightMix = Math.max(0, Math.min(1, params.nightMix ?? 0.5));
    const threshold = this.hasHalfFloat
      ? (1.26 - nightMix * 0.14)   // 1.26 bright day (keeps white cars & clouds crisp) -> 1.12 night/tunnel!
      : (0.90 - nightMix * 0.14);  // LDR fallback threshold
    const bloomStrength = params.bloomStrength ?? (0.22 + nightMix * 0.24);

    this._prefilterMat.uniforms.tInput.value = this.sceneTarget.texture;
    this._prefilterMat.uniforms.uTexelSize.value.set(1 / this.width, 1 / this.height);
    this._prefilterMat.uniforms.uThreshold.value = threshold;
    this._prefilterMat.uniforms.uKnee.value = this.hasHalfFloat ? 0.26 : 0.14;
    this._fsMesh.material = this._prefilterMat;
    r.setRenderTarget(this.downMips[0]);
    r.render(this._fsScene, this._fsCam);

    // 3. Downsample Kawase pyramid (Mip 0 -> Mip N-1)
    this._fsMesh.material = this._downsampleMat;
    for (let i = 1; i < this.downMips.length; i++) {
      const src = this.downMips[i - 1];
      const dst = this.downMips[i];
      this._downsampleMat.uniforms.tInput.value = src.texture;
      this._downsampleMat.uniforms.uTexelSize.value.set(1 / src.width, 1 / src.height);
      r.setRenderTarget(dst);
      r.render(this._fsScene, this._fsCam);
    }

    // 4. Upsample Kawase pyramid (Mip N-1 -> Mip 0) with WMMT horizontal anamorphic bias on mid mip!
    this._fsMesh.material = this._upsampleMat;
    const anamorphicLevel = Math.min(2, this.downMips.length - 1);
    let lowTex = this.downMips[this.downMips.length - 1].texture;
    for (let i = this.downMips.length - 2; i >= 0; i--) {
      const highRT = this.downMips[i];
      const dstRT = this.upMips[i];
      const isAnamorphic = (i + 1) === anamorphicLevel;
      // Stretch horizontal tap radius ~2.3x on mid-res mip for authentic horizontal taillight/tunnel streaks!
      const radX = (isAnamorphic ? 2.35 : 1.15) / highRT.width;
      const radY = (isAnamorphic ? 0.72 : 1.15) / highRT.height;
      this._upsampleMat.uniforms.tLow.value = lowTex;
      this._upsampleMat.uniforms.tHigh.value = highRT.texture;
      this._upsampleMat.uniforms.uRadius.value.set(radX, radY);
      this._upsampleMat.uniforms.uWeight.value = isAnamorphic ? 0.96 : 0.84;
      r.setRenderTarget(dstRT);
      r.render(this._fsScene, this._fsCam);
      lowTex = dstRT.texture;
    }

    // 5. Final Screen Composite (Edge radial blur + boost chroma + bloom + single ACES Filmic + sRGB)
    this._compositeMat.uniforms.tScene.value = this.sceneTarget.texture;
    this._compositeMat.uniforms.tBloom.value = lowTex;
    this._compositeMat.uniforms.uBloomStrength.value = bloomStrength;
    this._compositeMat.uniforms.uRadialBlur.value = params.radialBlur ?? 0.0;
    this._compositeMat.uniforms.uChroma.value = params.chroma ?? 0.0;
    this._compositeMat.uniforms.uVignette.value = params.vignette ?? (0.07 + nightMix * 0.09);
    this._compositeMat.uniforms.uIsHDR.value = this.hasHalfFloat ? 1.0 : 0.0;
    this._fsMesh.material = this._compositeMat;
    r.setRenderTarget(prevTarget);
    r.render(this._fsScene, this._fsCam);

    r.autoClear = prevAutoClear;
  }

  getInfo() {
    return {
      isWebGL2: this.isWebGL2,
      hasHalfFloat: this.hasHalfFloat,
      mipCount: this.mipCount,
      samples: this.samples,
      width: this.width,
      height: this.height,
    };
  }

  dispose() {
    this._disposeTargets();
    this._fsGeo.dispose();
    this._prefilterMat.dispose();
    this._downsampleMat.dispose();
    this._upsampleMat.dispose();
    this._compositeMat.dispose();
  }
}
