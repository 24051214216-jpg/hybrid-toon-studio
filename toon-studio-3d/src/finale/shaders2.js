// src/finale/shaders2.js — aktor billboard (rig 2D di dunia 3D), partikel, SSAO, bloom, komposit ACES.

// ============================== ACTOR BILLBOARD ==============================
export const ACTOR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner; // 0..1 (x kiri→kanan, y bawah→atas)
uniform mat4 uViewProj;
uniform vec3 uPos, uRight, uUp;
uniform float uScale;
out vec2 vUv;
void main(){
  float lx = (aCorner.x - 0.5) * uScale;
  float ly = (aCorner.y - 0.0820) * uScale;
  vec3 wp = uPos + uRight * lx + uUp * ly;
  vUv = vec2(aCorner.x, 1.0 - aCorner.y);
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const ACTOR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uTex;
uniform vec3 uCamPos;
uniform vec3 uPos;
uniform vec3 uTint;       // pewarnaan linear (mis. merah untuk refleksi raksasa)
uniform vec3 uRimColor;
uniform vec2 uRimVec;     // arah cahaya di layar (x kanan, y atas)
uniform float uRimStrength;
uniform vec3 uSSSColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uLightMul;
uniform float uOpacity;
uniform float uFlash;
uniform float uTime;
uniform vec3 uEmberColor;  // opsional: tambahan glow hangat di tepi bawah
void main(){
  vec4 t = texture(uTex, vUv);
  float a = t.a;
  if (a < 0.012) discard;
  // alpha gradient → estimasi siluet untuk Fresnel rim & SSS tepi (billboard 2D di dunia 3D)
  vec2 tx = vec2(1.0 / 1024.0);
  float aL = texture(uTex, vUv - vec2(tx.x, 0.0)).a, aR = texture(uTex, vUv + vec2(tx.x, 0.0)).a;
  float aD = texture(uTex, vUv - vec2(0.0, tx.y)).a, aU = texture(uTex, vUv + vec2(0.0, tx.y)).a;
  float aDL = texture(uTex, vUv + vec2(-tx.x, -tx.y)).a, aUR = texture(uTex, vUv + vec2(tx.x, tx.y)).a;
  float aDR = texture(uTex, vUv + vec2(tx.x, -tx.y)).a, aUL = texture(uTex, vUv + vec2(-tx.x, tx.y)).a;
  vec2 g = vec2((aR + aUR + aDR) - (aL + aUL + aDL), (aU + aUR + aUL) - (aD + aDR + aDL)) / 3.0; // menunjuk ke dalam siluet
  float gl = length(g);
  vec2 gn = g / max(gl, 1e-4);
  vec2 L2 = normalize(uRimVec + vec2(1e-4));
  float edge = smoothstep(0.08, 0.55, gl);
  float rim = edge * pow(max(dot(gn, -L2), 0.0), 0.85);           // Fresnel-style rim dari arah cahaya
  float back = edge * max(dot(gn, L2), 0.0);                      // sisi belakang → cahaya menembus (SSS)
  float rimAll = edge * 0.22;                                     // rim tipis seluruh siluet

  // warna kanvas di-upload premultiplied → decode linear
  vec3 rgb = pow(t.rgb / max(a, 1e-3), vec3(2.2));
  vec3 col = rgb * uTint * uLightMul; // premultiplied linear
  col += uRimColor * (rim * uRimStrength + rimAll * uRimStrength) * a;
  col += uSSSColor * back * 0.48 * uRimStrength * a;
  // kilau hangat dari bawah (pantulan genangan / lampu)
  col += uEmberColor * edge * smoothstep(0.45, 1.0, 1.0 - vUv.y) * 0.55 * a;
  col += rgb * uTint * uFlash * 0.10 * a;

  // distance fog
  float dist = length(uCamPos - uPos);
  float fog = 1.0 - exp(-uFogDensity * dist * 0.85);
  col = mix(col, uFogColor * a, clamp(fog, 0.0, 0.8));
  oColor = vec4(max(col, 0.0) * uOpacity, a * uOpacity);
}`;

// ============================== PARTICLE (steam / embers / fire / contact shadow) ==============================
export const PART_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec3 aPos;
layout(location=2) in vec2 aSize;
layout(location=3) in vec4 aParam;
layout(location=4) in vec4 aColor;
layout(location=5) in float aKind;
uniform mat4 uViewProj; uniform vec3 uRight, uUp;
out vec2 vC; out vec4 vParam; out vec4 vColor; out float vKind; out vec3 vWorld;
void main(){
  vec3 wp;
  if (aKind > 2.5) wp = aPos + vec3(aCorner.x * aSize.x, 0.0, aCorner.y * aSize.y);
  else wp = aPos + uRight * aCorner.x * aSize.x + uUp * aCorner.y * aSize.y;
  vC = aCorner; vParam = aParam; vColor = aColor; vKind = aKind; vWorld = wp;
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

export const PART_FS = `#version 300 es
precision highp float;
in vec2 vC; in vec4 vParam; in vec4 vColor; in float vKind; in vec3 vWorld;
out vec4 oColor;
uniform vec3 uCamPos; uniform float uTime; uniform vec3 uFogColor; uniform float uFogDensity;
#define PI 3.14159265359
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = rot2(0.6) * p * 2.04 + vec2(11.3, 5.7); a *= 0.5; } return s; }
void main(){
  float dist = length(uCamPos - vWorld);
  float fog = clamp(1.0 - exp(-uFogDensity * dist * 0.9), 0.0, 0.9);
  float r = length(vC);
  if (r > 1.05) discard;

  if (vKind < 0.5) {
    // uap / asap: noise prosedural lembut
    vec2 q = vC * 1.25 + vec2(vParam.x * 13.7, vParam.x * 5.1 - uTime * 0.16);
    float n1 = fbm(q * 1.8);
    float n2 = fbm(q * 3.6 + vec2(3.1, -uTime * 0.11));
    float a = (1.0 - smoothstep(0.12, 1.02, r + (n1 - 0.5) * 0.85)) * (0.30 + 0.70 * n2) * vColor.a;
    a *= 1.0 - fog;
    vec3 col = vColor.rgb * (0.52 + 0.72 * n1);
    oColor = vec4(col * a, a);
  } else if (vKind < 1.5) {
    // bara / percikan (additive)
    float core = pow(max(0.0, 1.0 - r), 3.5);
    float halo = 1.0 - smoothstep(0.0, 1.0, r);
    vec3 col = vColor.rgb * (core * 2.3 + halo * 0.16) * vColor.a * (1.0 - fog);
    oColor = vec4(col, 0.0);
  } else if (vKind < 2.5) {
    // bola api (additive, noise bergerak)
    vec2 q = vC + vec2(vParam.x * 4.3, vParam.x * 2.7);
    float n = fbm(q * 2.4 + vec2(vParam.x * 9.0, -uTime * 2.6));
    float n2 = fbm(q * 5.0 + vec2(-uTime * 1.7, vParam.x * 4.0));
    float shape = (1.0 - smoothstep(0.26, 1.02, r + (n - 0.5) * 0.95 + (n2 - 0.5) * 0.35));
    float core = (1.0 - smoothstep(0.0, 0.66, r + (n2 - 0.5) * 0.28));
    vec3 hot = mix(vec3(2.7, 0.42, 0.05), vec3(5.2, 2.9, 0.75), core);
    vec3 col = mix(vColor.rgb, hot, 0.62) * shape * (0.35 + 0.95 * n) * vColor.a * 2.0 * (1.0 - fog);
    oColor = vec4(col, 0.0);
  } else {
    // bayangan kontak lembut (premultiplied black)
    float r2 = length(vC * vec2(1.0, 1.15));
    float a = (1.0 - smoothstep(0.2, 1.0, r2)) * vColor.a * (1.0 - fog * 0.5);
    oColor = vec4(0.0, 0.0, 0.0, a);
  }
}`;

// ============================== SSAO ==============================
export const SSAO_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 oColor;
uniform sampler2D uG;
uniform mat4 uProj;
uniform float uTanHalf, uAspect, uRadius, uBias, uPower;
uniform vec3 uKernel[16];
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec4 g = texture(uG, vUv);
  float depth = g.a;
  if (depth <= 0.0001) { oColor = vec4(1.0); return; }
  vec3 N = normalize(g.xyz);
  vec3 P = vec3((vUv.x * 2.0 - 1.0) * uTanHalf * uAspect * depth, (vUv.y * 2.0 - 1.0) * uTanHalf * depth, -depth);
  float ang = hash21(gl_FragCoord.xy) * 6.2831853;
  vec3 rv = vec3(cos(ang), sin(ang), 0.0);
  vec3 T = normalize(rv - N * dot(rv, N));
  vec3 B = cross(N, T);
  mat3 TBN = mat3(T, B, N);
  float occ = 0.0;
  for (int i = 0; i < 16; i++) {
    vec3 sp = P + TBN * uKernel[i] * uRadius;
    vec4 off = uProj * vec4(sp, 1.0);
    vec2 suv = off.xy / off.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float sd = texture(uG, suv).a;
    float spDepth = -sp.z;
    float diff = depth - sd; // > 0 berarti sampel lebih jauh dari kamera daripada geometri di piksel itu
    float range = smoothstep(0.0, 1.0, uRadius / max(abs(diff), 0.0001));
    occ += (sd > 0.0001 && sd < spDepth - uBias) ? range : 0.0;
  }
  float ao = 1.0 - (occ / 16.0) * uPower;
  // kurangi occlusion berlebihan di kejauhan
  ao = mix(1.0, ao, (1.0 - smoothstep(4.0, 18.0, depth)));
  oColor = vec4(clamp(ao, 0.0, 1.0));
}`;

// ============================== BLUR / BLOOM ==============================
export const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 oColor;
uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += (texture(uTex, vUv + uDir * 1.384615).rgb + texture(uTex, vUv - uDir * 1.384615).rgb) * 0.316216;
  c += (texture(uTex, vUv + uDir * 3.230769).rgb + texture(uTex, vUv - uDir * 3.230769).rgb) * 0.070270;
  oColor = vec4(c, 1.0);
}`;

export const BLOOM_EXTRACT_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 oColor;
uniform sampler2D uScene; uniform vec2 uTexel; uniform float uThreshold, uKnee;
void main(){
  vec3 c = texture(uScene, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(uScene, vUv + uTexel * vec2(0.5, -0.5)).rgb
         + texture(uScene, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(uScene, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  c *= 0.25;
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float w = max(soft, br - uThreshold) / max(br, 1e-4);
  oColor = vec4(c * w, 1.0);
}`;

export const COPY_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 oColor;
uniform sampler2D uTex;
void main(){ oColor = vec4(texture(uTex, vUv).rgb, 1.0); }`;

// ============================== FINAL COMPOSITE: SSAO + BLOOM + ACES ==============================
export const FINAL_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 oColor;
uniform sampler2D uScene, uBloomA, uBloomB, uSSAO, uG, uAux, uRefl;
uniform float uExposure, uBloomStrength, uAOStrength, uTime;
uniform int uDebug;
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 heat(float x){ x = clamp(x, 0.0, 1.0); return clamp(vec3(1.75 * x - 0.35, sin(x * 6.2831) * 0.55 + 0.35, 1.15 - 1.9 * x), 0.0, 1.0); }
void main(){
  vec3 hdr = texture(uScene, vUv).rgb;
  vec3 blA = texture(uBloomA, vUv).rgb;
  vec3 blB = texture(uBloomB, vUv).rgb;
  float ao = texture(uSSAO, vUv).r;
  vec4 gb = texture(uG, vUv);
  vec4 aux = texture(uAux, vUv);
  vec3 bloom = blA * 0.60 + blB * 0.95;

  if (uDebug == 1) { vec3 n = normalize(gb.xyz + vec3(0.0, 0.0, 1e-4)); oColor = vec4(pow(n * 0.5 + 0.5, vec3(1.0 / 2.2)), 1.0); return; }
  if (uDebug == 2) { oColor = vec4(heat(1.0 - ao), 1.0); return; }
  if (uDebug == 3) { oColor = vec4(heat(aux.r), 1.0); return; }
  if (uDebug == 4) { oColor = vec4(heat(aux.g), 1.0); return; }
  if (uDebug == 5) { oColor = vec4(pow(vec3(clamp(aux.b, 0.0, 1.0)), vec3(1.0 / 2.2)), 1.0); return; }
  if (uDebug == 6) { oColor = vec4(pow(clamp(bloom * 1.25, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); return; }
  if (uDebug == 7) { float d = gb.a; oColor = vec4(vec3(1.0 - smoothstep(1.0, 26.0, d)) * vec3(0.55, 0.78, 1.0), 1.0); return; }
  if (uDebug == 8) { vec3 c = hdr * uExposure; oColor = vec4(pow(aces(c), vec3(1.0 / 2.2)), 1.0); return; }
  if (uDebug == 10) { vec3 r = texture(uRefl, vUv).rgb; oColor = vec4(pow(clamp(r * 0.85, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); return; }
  if (uDebug == 9) { vec3 c = hdr * uExposure; vec3 lin = c / (1.0 + c); oColor = vec4(pow(lin, vec3(1.0 / 2.2)), 1.0); return; }

  hdr *= mix(1.0, ao, uAOStrength);
  vec3 c = (hdr + bloom * uBloomStrength) * uExposure;
  c = aces(c);
  c = pow(c, vec3(1.0 / 2.2));
  // color grade ringan: saturasi + kontras + shadow teal
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.10);
  c = clamp((c - 0.5) * 1.045 + 0.5, 0.0, 1.0);
  c += vec3(-0.012, 0.0, 0.018) * (1.0 - smoothstep(0.0, 0.55, l));
  // vignette sinematik
  vec2 q = vUv - 0.5; float vig = 1.0 - smoothstep(0.22, 0.86, length(q * vec2(1.12, 0.86)));
  c *= mix(0.66, 1.0, vig);
  // grain halus
  c += (hash21(gl_FragCoord.xy + fract(uTime * 0.73) * 173.0) - 0.5) * 0.026;
  oColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
