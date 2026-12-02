/* El Rayo — Motor PBR WebGL2 Automotriz Multi-Pieza (Clearcoat, Color-Flop, Sparkle & Split Wipe) */

const VERTEX_SHADER_SRC = `#version 300 es
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;

void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 outColor;

uniform sampler2D u_image;
uniform sampler2D u_mask;
uniform sampler2D u_tintMap;
uniform sampler2D u_finishMap;
uniform sampler2D u_aiImage;
uniform float u_usePartMaps;
uniform float u_useAiRender;

uniform vec3 u_color;
uniform float u_contrast;
uniform float u_metallic;
uniform float u_specular;
uniform float u_opacity;
uniform float u_finish; // 0=gloss, 1=metallic, 2=pearl, 3=matte, 4=candy
uniform float u_meanLum;
uniform float u_p15Lum;
uniform float u_p85Lum;
uniform vec2 u_resolution;

uniform float u_splitEnabled;
uniform float u_splitPos;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 sampleLumaGrad(vec2 uv) {
  vec2 texel = 1.5 / max(u_resolution, vec2(1.0));
  float lR = dot(texture(u_image, uv + vec2(texel.x, 0.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
  float lL = dot(texture(u_image, uv - vec2(texel.x, 0.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
  float lD = dot(texture(u_image, uv + vec2(0.0, texel.y)).rgb, vec3(0.2126, 0.7152, 0.0722));
  float lU = dot(texture(u_image, uv - vec2(0.0, texel.y)).rgb, vec3(0.2126, 0.7152, 0.0722));
  return vec2(lR - lL, lD - lU);
}

// Promedio local de luminancia para extraer reflejos de carrocería y líneas de carácter
float sampleLocalAvgLum(vec2 uv) {
  vec2 t = 7.0 / max(u_resolution, vec2(1.0));
  float s = dot(texture(u_image, uv).rgb, vec3(0.2126, 0.7152, 0.0722));
  s += dot(texture(u_image, uv + vec2(t.x, 0.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
  s += dot(texture(u_image, uv - vec2(t.x, 0.0)).rgb, vec3(0.2126, 0.7152, 0.0722));
  s += dot(texture(u_image, uv + vec2(0.0, t.y)).rgb, vec3(0.2126, 0.7152, 0.0722));
  s += dot(texture(u_image, uv - vec2(0.0, t.y)).rgb, vec3(0.2126, 0.7152, 0.0722));
  return s * 0.2;
}

// Conversión RGB <-> HSL en GLSL para reemplazo cromático real (sin efecto multiplicador)
vec3 rgb2hsl(vec3 c) {
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float l = 0.5 * (maxC + minC);
  float d = maxC - minC;
  if (d < 1e-4) return vec3(0.0, 0.0, l);
  float s = l > 0.5 ? d / max(1e-4, 2.0 - maxC - minC) : d / max(1e-4, maxC + minC);
  float h = 0.0;
  if (maxC == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
  else if (maxC == c.g) h = (c.b - c.r) / d + 2.0;
  else h = (c.r - c.g) / d + 4.0;
  return vec3(h / 6.0, clamp(s, 0.0, 1.0), clamp(l, 0.0, 1.0));
}

float hue2rgb(float p, float q, float t) {
  if (t < 0.0) t += 1.0;
  if (t > 1.0) t -= 1.0;
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}

vec3 hsl2rgb(vec3 hsl) {
  float h = hsl.x, s = hsl.y, l = hsl.z;
  if (s < 1e-4) return vec3(l);
  float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float p = 2.0 * l - q;
  return vec3(
    hue2rgb(p, q, h + 1.0 / 3.0),
    hue2rgb(p, q, h),
    hue2rgb(p, q, h - 1.0 / 3.0)
  );
}

// Curva de sombreado perceptual centrada en la luminancia real del vehículo
float surfaceShadeFactor(float lum, float p15, float p85, float contrast) {
  float span = max(0.20, p85 - p15);
  float rel = (lum - u_meanLum) / (span * 0.85);
  return clamp(rel * (0.72 + contrast * 0.28), -1.0, 1.0);
}

void main() {
  vec4 origSample = texture(u_image, v_uv);

  // Comparador en tiempo real Antes / Después (Antes a la izquierda de u_splitPos)
  if (u_splitEnabled > 0.5 && v_uv.x < u_splitPos) {
    outColor = origSample;
    return;
  }

  // Modo Render Fotorealista Nano Banana IA (preserva comparador Antes / Después y exportación PDF)
  if (u_useAiRender > 0.5) {
    outColor = texture(u_aiImage, v_uv);
    return;
  }

  vec3 orig = origSample.rgb;
  vec3 targetColor = u_color;
  float finishVal = u_finish;
  float metallicVal = u_metallic;
  float specularVal = u_specular;
  float contrastVal = u_contrast;
  float opacityVal = u_opacity;
  float mask = clamp(max(texture(u_mask, v_uv).r, texture(u_mask, v_uv).a), 0.0, 1.0);

  if (u_usePartMaps > 0.5) {
    vec4 tintSample = texture(u_tintMap, v_uv);
    vec4 finSample = texture(u_finishMap, v_uv);
    mask = clamp(tintSample.a, 0.0, 1.0);
    if (mask > 0.002) {
      // UNPACK_PREMULTIPLY_ALPHA_WEBGL=false entrega canales RGB ya des-premultiplicados
      targetColor = clamp(tintSample.rgb, 0.0, 1.0);
      finishVal = floor(clamp(finSample.r, 0.0, 1.0) * 4.0 + 0.5);
      metallicVal = clamp(finSample.g, 0.0, 1.0);
      specularVal = clamp(finSample.b, 0.0, 1.0);
      contrastVal = clamp((finSample.a / max(mask, 0.01)) * 2.5, 0.6, 2.2);
      opacityVal = 1.0;
    }
  }

  if (mask <= 0.002) {
    outColor = origSample;
    return;
  }

  float lum = dot(orig, vec3(0.2126, 0.7152, 0.0722));
  float maxC = max(orig.r, max(orig.g, orig.b));
  float minC = min(orig.r, min(orig.g, orig.b));
  float origChroma = maxC - minC;

  // Gradiente superficial y detalle local de reflejos reales (evita aspecto plástico plano)
  vec2 grad = sampleLumaGrad(v_uv);
  float edgeEnergy = clamp(length(grad) * 6.0, 0.0, 1.0);
  float localDetail = lum - sampleLocalAvgLum(v_uv);

  // Sombreado superficial relativo (-1 sombras profundas .. 0 tono medio .. +1 cara iluminada)
  float shade = surfaceShadeFactor(lum, u_p15Lum, u_p85Lum, contrastVal);
  // Oclusión de uniones normalizada al tono base del auto (no oscurece puertas de autos negros/azules)
  float panelCreaseAO = smoothstep(0.005, max(0.055, u_p15Lum * 0.45), lum);

  // Reemplazo cromático real en espacio HSL con protección acromática para Blanco Perla y Negro Jet
  vec3 targetHsl = rgb2hsl(clamp(targetColor, 0.0, 1.0));
  float targetChroma = max(targetColor.r, max(targetColor.g, targetColor.b)) - min(targetColor.r, min(targetColor.g, targetColor.b));
  float tH = targetHsl.x;
  float tS = targetHsl.y * smoothstep(0.018, 0.12, targetChroma);
  float tL = targetHsl.z;

  // Curva tonal automotriz equilibrada para negros profundos, blancos con volumen 3D y colores vivos
  float effTL = tL > 0.88 ? mix(0.86, 0.90, (tL - 0.88) / 0.12) : tL;
  float shadowL = effTL < 0.20
    ? (effTL * 0.26)
    : mix(effTL * 0.28, min(0.52, effTL * 0.56), smoothstep(0.20, 0.90, effTL));
  float highL = effTL < 0.18
    ? min(0.36, effTL + 0.18)
    : mix(effTL, min(0.98, max(effTL + 0.16, effTL * 1.24)), 0.78);
  float outL = shade < 0.0
    ? mix(effTL, shadowL, clamp(pow(-shade, 0.92) * 0.94, 0.0, 1.0))
    : mix(effTL, highL, clamp(shade * 0.85, 0.0, 1.0));

  float detailGain = abs(finishVal - 3.0) < 0.25 ? 0.14 : 0.36;
  outL = clamp(outL + localDetail * detailGain * contrastVal, 0.015, 0.97);
  outL *= mix(0.62, 1.0, panelCreaseAO);

  // Flop de saturación automotriz: rica en zonas medias/sombra, ligeramente suave en luces altas
  float specRoll = smoothstep(0.45, 0.98, shade);
  float outS = clamp(tS * mix(1.06, 0.80, specRoll), 0.0, 1.0);

  // Acabado Candy Profundo (u_finish == 4): mayor saturación y profundidad líquida
  if (abs(finishVal - 4.0) < 0.25) {
    outS = clamp(tS * 1.18, 0.0, 1.0);
    outL = clamp(outL * mix(0.80, 1.12, smoothstep(-0.35, 0.78, shade)), 0.02, 0.88);
  }

  // Acabado Perlado Tricapa (u_finish == 2): desplazamiento cromático iridiscente solo si tiene croma
  if (abs(finishVal - 2.0) < 0.25) {
    float slopeFactor = clamp(grad.x * 4.0 - grad.y * 3.5 + (v_uv.x - 0.5) * 0.6, -1.0, 1.0);
    if (targetChroma > 0.04) {
      tH = fract(tH + slopeFactor * 0.032);
    }
    outL = clamp(outL + 0.035 * smoothstep(0.10, 0.90, shade), 0.03, 0.97);
  }

  vec3 basePaint = hsl2rgb(vec3(tH, outS, clamp(outL, 0.015, 0.97)));
  vec3 facingHighlight = hsl2rgb(vec3(tH, clamp(outS * 0.55, 0.0, 1.0), min(0.97, max(tL + 0.22, 0.65))));

  // Barniz especular relativo a la luminancia real del auto (evita lavado blanco en autos claros/grises)
  float neutMask = 1.0 - smoothstep(0.12, 0.48, origChroma);
  float glareLo = max(0.76, u_p85Lum + 0.06);
  float glareHi = min(0.995, glareLo + 0.18);
  float realWorldGlare = smoothstep(glareLo, glareHi, lum) * mix(0.32, 1.0, neutMask);
  float detailGlint = clamp(localDetail * 1.15, 0.0, 0.34) * smoothstep(max(0.45, u_meanLum + 0.05), 0.94, lum);
  float curveSpecular = smoothstep(0.62, 0.99, shade) * (0.28 + 0.72 * edgeEnergy);
  float combinedSpec = clamp(max(realWorldGlare, max(curveSpecular * 0.42, detailGlint)), 0.0, 1.0);

  // Micro-partículas metálicas finas bicapa (suaves y atenuadas en reflejos directos de cielo)
  if (abs(finishVal - 1.0) < 0.25 || abs(finishVal - 2.0) < 0.25 || abs(finishVal - 4.0) < 0.25) {
    vec2 p1 = gl_FragCoord.xy * 1.15;
    vec2 p2 = mat2(0.8, -0.6, 0.6, 0.8) * (gl_FragCoord.xy * 2.05);
    float f1 = hash12(floor(p1)) - 0.5;
    float f2 = hash12(floor(p2)) - 0.5;
    float glint = smoothstep(0.30, 0.49, abs(f1)) * sign(f1) * 0.50 + f2 * 0.25;
    float lightGate = smoothstep(-0.20, 0.75, shade) * (1.0 - edgeEnergy * 0.55) * (1.0 - realWorldGlare * 0.80);
    float metWeight = abs(finishVal - 1.0) < 0.25 ? 0.08 : 0.055;
    basePaint += mix(vec3(1.0), targetColor, 0.28) * glint * metWeight * metallicVal * lightGate;
  }

  float finishSpecScale = 0.72;
  float maxSpecCap = 0.46;
  if (abs(finishVal - 3.0) < 0.25) {
    finishSpecScale = 0.10;
    maxSpecCap = 0.08;
    float grayBase = dot(basePaint, vec3(0.299, 0.587, 0.114));
    basePaint = mix(basePaint, vec3(grayBase), 0.06) + vec3(edgeEnergy * 0.03 * max(0.0, shade + 0.4));
  } else if (abs(finishVal - 0.0) < 0.25 || abs(finishVal - 4.0) < 0.25) {
    finishSpecScale = 0.88;
    maxSpecCap = 0.52;
  }
  if (tL < 0.20) maxSpecCap = min(maxSpecCap, 0.36);

  float specMix = clamp(combinedSpec * specularVal * finishSpecScale, 0.0, maxSpecCap);
  vec3 clearcoatColor = mix(vec3(0.96, 0.98, 1.0), facingHighlight, 0.22);
  vec3 painted = mix(clamp(basePaint, 0.0, 1.0), clearcoatColor, specMix);

  // Cobertura total en tonos blancos/claros para que el color original oscuro no trasluzca
  float effOpacity = mix(opacityVal, 1.0, smoothstep(0.60, 0.92, tL));
  float blendAlpha = clamp(mask * effOpacity, 0.0, 1.0);
  outColor = vec4(mix(orig, painted, blendAlpha), origSample.a);
}
`;

export function hexToRgbNorm(hex) {
  const clean = (hex || "#dc2626").replace("#", "").trim();
  const full = clean.length === 3
    ? clean.split("").map(c => c + c).join("")
    : clean.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [0.86, 0.15, 0.15];
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255
  ];
}

export function finishToIndex(finish) {
  switch (finish) {
    case "gloss": return 0;
    case "metallic": return 1;
    case "pearl": return 2;
    case "matte": return 3;
    case "candy": return 4;
    default: return 1;
  }
}

export class PaintEngine {
  constructor(canvas, width = 1280, height = 720) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;

    this.stageCanvas = document.createElement("canvas");
    this.stageCanvas.width = width;
    this.stageCanvas.height = height;
    this.stageCtx = this.stageCanvas.getContext("2d", { willReadFrequently: true });

    this.tintCanvas = document.createElement("canvas");
    this.tintCanvas.width = width;
    this.tintCanvas.height = height;
    this.tintCtx = this.tintCanvas.getContext("2d", { willReadFrequently: true });

    this.finishCanvas = document.createElement("canvas");
    this.finishCanvas.width = width;
    this.finishCanvas.height = height;
    this.finishCtx = this.finishCanvas.getContext("2d", { willReadFrequently: true });

    this.partScratchCanvas = document.createElement("canvas");
    this.partScratchCanvas.width = width;
    this.partScratchCanvas.height = height;
    this.partScratchCtx = this.partScratchCanvas.getContext("2d", { willReadFrequently: true });

    this.aiEditedCanvas = document.createElement("canvas");
    this.aiEditedCanvas.width = width;
    this.aiEditedCanvas.height = height;
    this.aiEditedCtx = this.aiEditedCanvas.getContext("2d", { willReadFrequently: true });

    this.options = {
      hex: "#DC2626",
      finish: "metallic",
      contrast: 1.25,
      metallic: 0.65,
      specular: 0.88,
      opacity: 0.94
    };

    this.hasImage = false;
    this.usePartMaps = false;
    this.hasAiEditedImage = false;
    this.meanLum = 0.48;
    this.p15Lum = 0.18;
    this.p85Lum = 0.78;
    this.splitEnabled = false;
    this.splitPos = 0.5;
    this.lastDrawRect = { x: 0, y: 0, w: width, h: height };
    this.isWebGL2 = false;
    this.gl = null;
    this.program = null;
    this.imageTex = null;
    this.maskTex = null;
    this.tintTex = null;
    this.finishTex = null;
    this.fallbackMaskCanvas = null;

    this._initGL();
  }

  _initGL() {
    const gl = this.canvas.getContext("webgl2", {
      preserveDrawingBuffer: true,
      premultipliedAlpha: false,
      alpha: true,
      antialias: true
    });

    if (!gl) {
      this.isWebGL2 = false;
      return;
    }

    const vs = this._compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) {
      this.isWebGL2 = false;
      return;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Error enlazando shader WebGL2:", gl.getProgramInfoLog(program));
      this.isWebGL2 = false;
      return;
    }

    this.gl = gl;
    this.program = program;
    this.isWebGL2 = true;

    const quadVerts = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0
    ]);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, "a_pos");
    const uvLoc = gl.getAttribLocation(program, "a_uv");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);
    this.vao = vao;

    this.imageTex = this._createTexture(gl);
    this.maskTex = this._createTexture(gl);
    this.tintTex = this._createTexture(gl);
    this.finishTex = this._createTexture(gl);
    this.aiTex = this._createTexture(gl);

    const blank = new Uint8Array(4);
    [this.imageTex, this.maskTex, this.tintTex, this.finishTex, this.aiTex].forEach(tex => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    });

    this.uniforms = {
      image: gl.getUniformLocation(program, "u_image"),
      mask: gl.getUniformLocation(program, "u_mask"),
      tintMap: gl.getUniformLocation(program, "u_tintMap"),
      finishMap: gl.getUniformLocation(program, "u_finishMap"),
      aiImage: gl.getUniformLocation(program, "u_aiImage"),
      usePartMaps: gl.getUniformLocation(program, "u_usePartMaps"),
      useAiRender: gl.getUniformLocation(program, "u_useAiRender"),
      color: gl.getUniformLocation(program, "u_color"),
      contrast: gl.getUniformLocation(program, "u_contrast"),
      metallic: gl.getUniformLocation(program, "u_metallic"),
      specular: gl.getUniformLocation(program, "u_specular"),
      opacity: gl.getUniformLocation(program, "u_opacity"),
      finish: gl.getUniformLocation(program, "u_finish"),
      meanLum: gl.getUniformLocation(program, "u_meanLum"),
      p15Lum: gl.getUniformLocation(program, "u_p15Lum"),
      p85Lum: gl.getUniformLocation(program, "u_p85Lum"),
      resolution: gl.getUniformLocation(program, "u_resolution"),
      splitEnabled: gl.getUniformLocation(program, "u_splitEnabled"),
      splitPos: gl.getUniformLocation(program, "u_splitPos")
    };
  }

  _compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("Error compilando shader WebGL2:", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  _createTexture(gl) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  setSplitCompare(enabled, posNorm = 0.5) {
    this.splitEnabled = Boolean(enabled);
    this.splitPos = Math.max(0.05, Math.min(0.95, Number(posNorm) || 0.5));
    this.render();
  }

  calibrateToneFromMask(maskCanvas) {
    if (!this.hasImage || !maskCanvas) return;
    const mctx = maskCanvas.getContext("2d", { willReadFrequently: true });
    if (!mctx) return;
    const imgData = this.stageCtx.getImageData(0, 0, this.width, this.height).data;
    const mData = mctx.getImageData(0, 0, this.width, this.height).data;
    const samples = [];
    for (let i = 0; i < imgData.length; i += 4 * 11) {
      if (mData[i + 3] > 128) {
        const l = (0.2126 * imgData[i] + 0.7152 * imgData[i + 1] + 0.0722 * imgData[i + 2]) / 255.0;
        samples.push(l);
      }
    }
    if (samples.length < 40) return;
    samples.sort((a, b) => a - b);
    const n = samples.length;
    this.p15Lum = samples[Math.floor(n * 0.15)];
    this.meanLum = samples[Math.floor(n * 0.50)];
    this.p85Lum = samples[Math.min(n - 1, Math.floor(n * 0.85))];
  }

  setImage(img) {
    const ctx = this.stageCtx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = "#0c0e12";
    ctx.fillRect(0, 0, this.width, this.height);

    const iw = img.naturalWidth || img.width || this.width;
    const ih = img.naturalHeight || img.height || this.height;
    const scale = Math.min(this.width / iw, this.height / ih);
    const dw = Math.round(iw * scale);
    const dh = Math.round(ih * scale);
    const dx = Math.round((this.width - dw) / 2);
    const dy = Math.round((this.height - dh) / 2);

    ctx.drawImage(img, dx, dy, dw, dh);
    this.lastDrawRect = { x: dx, y: dy, w: dw, h: dh };
    this.hasImage = true;
    this.hasAiEditedImage = false;

    const imgData = this.stageCtx.getImageData(0, 0, this.width, this.height);
    const px = imgData.data;
    const xStart = Math.round(dx + dw * 0.20);
    const xEnd = Math.round(dx + dw * 0.80);
    const yStart = Math.round(dy + dh * 0.25);
    const yEnd = Math.round(dy + dh * 0.80);
    const lums = [];
    for (let y = yStart; y < yEnd; y += 6) {
      for (let x = xStart; x < xEnd; x += 6) {
        const idx = (y * this.width + x) << 2;
        lums.push((0.2126 * px[idx] + 0.7152 * px[idx + 1] + 0.0722 * px[idx + 2]) / 255.0);
      }
    }
    if (lums.length) {
      lums.sort((a, b) => a - b);
      this.p15Lum = lums[Math.floor(lums.length * 0.15)];
      this.meanLum = lums[Math.floor(lums.length * 0.50)];
      this.p85Lum = lums[Math.floor(lums.length * 0.85)];
    }

    if (this.isWebGL2 && this.gl) {
      const gl = this.gl;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.stageCanvas);
    }

    this.render();
    return imgData;
  }

  updateMask(maskCanvas) {
    this.usePartMaps = false;
    this.fallbackMaskCanvas = maskCanvas;
    if (maskCanvas) this.calibrateToneFromMask(maskCanvas);
    if (this.isWebGL2 && this.gl && maskCanvas) {
      const gl = this.gl;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    }
    this.render();
  }

  composePartPaints({ fullMaskCanvas, fullPaint, partPaintsMap, detectedParts }) {
    const tctx = this.tintCtx;
    const fctx = this.finishCtx;
    const sctx = this.partScratchCtx;

    tctx.clearRect(0, 0, this.width, this.height);
    fctx.clearRect(0, 0, this.width, this.height);

    if (fullMaskCanvas) this.calibrateToneFromMask(fullMaskCanvas);

    const hasPartOverrides = partPaintsMap && partPaintsMap.size > 0;
    if (!hasPartOverrides) {
      this.usePartMaps = false;
      this.fallbackMaskCanvas = fullMaskCanvas;
      if (this.isWebGL2 && this.gl && fullMaskCanvas) {
        const gl = this.gl;
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fullMaskCanvas);
      }
      if (fullPaint) Object.assign(this.options, fullPaint);
      this.render();
      return;
    }

    const drawLayer = (maskC, paintSpec, replaceExisting = false) => {
      if (!maskC || !paintSpec) return;
      const alphaOp = Math.max(0, Math.min(1, paintSpec.opacity ?? 0.94));

      if (replaceExisting) {
        tctx.save();
        tctx.globalCompositeOperation = "destination-out";
        tctx.drawImage(maskC, 0, 0, this.width, this.height);
        tctx.restore();
      }

      sctx.clearRect(0, 0, this.width, this.height);
      sctx.globalCompositeOperation = "source-over";
      sctx.globalAlpha = 1;
      sctx.fillStyle = paintSpec.hex || "#DC2626";
      sctx.fillRect(0, 0, this.width, this.height);
      sctx.globalCompositeOperation = "destination-in";
      sctx.globalAlpha = alphaOp;
      sctx.drawImage(maskC, 0, 0, this.width, this.height);
      sctx.globalCompositeOperation = "source-over";
      sctx.globalAlpha = 1;
      tctx.drawImage(this.partScratchCanvas, 0, 0);

      const fR = Math.round((finishToIndex(paintSpec.finish) / 4) * 255);
      const fG = Math.round(Math.max(0, Math.min(1, paintSpec.metallic ?? 0.65)) * 255);
      const fB = Math.round(Math.max(0, Math.min(1, paintSpec.specular ?? 0.88)) * 255);
      const fA = Math.round(Math.max(0.2, Math.min(1, (paintSpec.contrast ?? 1.25) / 2.5)) * 255);

      if (replaceExisting) {
        fctx.save();
        fctx.globalCompositeOperation = "destination-out";
        fctx.drawImage(maskC, 0, 0, this.width, this.height);
        fctx.restore();
      }

      sctx.clearRect(0, 0, this.width, this.height);
      sctx.fillStyle = `rgba(${fR}, ${fG}, ${fB}, ${(fA / 255).toFixed(3)})`;
      sctx.fillRect(0, 0, this.width, this.height);
      sctx.globalCompositeOperation = "destination-in";
      sctx.drawImage(maskC, 0, 0, this.width, this.height);
      sctx.globalCompositeOperation = "source-over";
      fctx.drawImage(this.partScratchCanvas, 0, 0);
    };

    if (fullMaskCanvas && fullPaint) drawLayer(fullMaskCanvas, fullPaint, false);
    for (const part of detectedParts || []) {
      const customPaint = partPaintsMap.get(part.id);
      if (customPaint && part.maskCanvas) drawLayer(part.maskCanvas, customPaint, true);
    }

    this.usePartMaps = true;
    this.fallbackMaskCanvas = fullMaskCanvas;

    if (this.isWebGL2 && this.gl) {
      const gl = this.gl;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, this.tintTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.tintCanvas);
      gl.bindTexture(gl.TEXTURE_2D, this.finishTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.finishCanvas);
    }

    this.render();
  }

  setAiEditedImage(img) {
    if (!img) return;
    const ctx = this.aiEditedCtx;
    ctx.fillStyle = "#0c0e12";
    ctx.fillRect(0, 0, this.width, this.height);
    const { x, y, w, h } = this.lastDrawRect || { x: 0, y: 0, w: this.width, h: this.height };
    ctx.drawImage(img, x, y, w, h);
    this.hasAiEditedImage = true;

    if (this.isWebGL2 && this.gl && this.aiTex) {
      const gl = this.gl;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.bindTexture(gl.TEXTURE_2D, this.aiTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.aiEditedCanvas);
    }
    this.render();
  }

  clearAiEditedImage() {
    if (!this.hasAiEditedImage) return;
    this.hasAiEditedImage = false;
    this.render();
  }

  setOptions(partial) {
    Object.assign(this.options, partial);
    this.render();
  }

  render() {
    if (!this.hasImage) {
      if (this.isWebGL2 && this.gl) {
        const gl = this.gl;
        gl.viewport(0, 0, this.width, this.height);
        gl.clearColor(0.047, 0.055, 0.071, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      return;
    }

    if (!this.isWebGL2 || !this.gl) {
      const ctx = this.canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, this.width, this.height);
      ctx.drawImage(this.stageCanvas, 0, 0);
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTex);
    gl.uniform1i(this.uniforms.image, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.uniform1i(this.uniforms.mask, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.tintTex);
    gl.uniform1i(this.uniforms.tintMap, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.finishTex);
    gl.uniform1i(this.uniforms.finishMap, 3);

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.aiTex);
    gl.uniform1i(this.uniforms.aiImage, 4);

    const [r, g, b] = hexToRgbNorm(this.options.hex);
    gl.uniform1f(this.uniforms.usePartMaps, this.usePartMaps ? 1.0 : 0.0);
    gl.uniform1f(this.uniforms.useAiRender, this.hasAiEditedImage ? 1.0 : 0.0);
    gl.uniform3f(this.uniforms.color, r, g, b);
    gl.uniform1f(this.uniforms.contrast, this.options.contrast);
    gl.uniform1f(this.uniforms.metallic, this.options.metallic);
    gl.uniform1f(this.uniforms.specular, this.options.specular);
    gl.uniform1f(this.uniforms.opacity, this.options.opacity);
    gl.uniform1f(this.uniforms.finish, Number(finishToIndex(this.options.finish)));
    gl.uniform1f(this.uniforms.meanLum, this.meanLum);
    gl.uniform1f(this.uniforms.p15Lum, this.p15Lum);
    gl.uniform1f(this.uniforms.p85Lum, this.p85Lum);
    gl.uniform2f(this.uniforms.resolution, this.width, this.height);
    gl.uniform1f(this.uniforms.splitEnabled, this.splitEnabled ? 1.0 : 0.0);
    gl.uniform1f(this.uniforms.splitPos, this.splitPos);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
