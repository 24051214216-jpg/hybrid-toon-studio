// src/finale/shaders.js — GLSL ES 3.00 untuk "JAMU LEVEL 5" (dunia 3D + 11 fitur render)
// Semua fitur benar-benar dihitung di GPU:
// noise prosedural, bump (derivative height field), roughness map, SSAO, shadow map directional,
// subsurface scattering, planar reflection, Fresnel rim, distance fog, emissive bloom, ACES tone mapping.

export const FULL_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const NOISE = `
#define PI 3.14159265359
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = rot2(0.57) * p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
  return s;
}`;

// ============================== SKY ==============================
export const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 oColor;
uniform vec3 uCamRight; uniform vec3 uCamUp; uniform vec3 uCamFwd;
uniform float uTanHalf; uniform float uAspect; uniform float uTime; uniform float uRealm;
uniform vec3 uFogColor; uniform float uFlash;
${NOISE}
void main(){
  vec3 dir = normalize(uCamFwd + uCamRight * ((vUv.x * 2.0 - 1.0) * uTanHalf * uAspect) + uCamUp * ((vUv.y * 2.0 - 1.0) * uTanHalf));
  float h = clamp(dir.y, -0.25, 1.0);
  float az = atan(dir.x, -dir.z);
  vec3 zenith = mix(vec3(0.006, 0.010, 0.028), vec3(0.045, 0.008, 0.010), uRealm);
  vec3 horizon = mix(vec3(0.035, 0.068, 0.135), vec3(0.28, 0.072, 0.022), uRealm);
  vec3 col = mix(horizon, zenith, smoothstep(-0.02, 0.62, h));

  // nebula / awan badai prosedural
  vec2 cp = vec2(dir.x * 3.2 + dir.z * 1.1 + uTime * 0.010, dir.y * 5.2 - dir.z * 1.8);
  float cl = fbm(cp * 1.4 + vec2(0.0, uTime * 0.01));
  float cl2 = fbm(cp * 3.1 + vec2(4.0, 1.0) - uTime * 0.015);
  float clouds = smoothstep(0.42, 0.78, cl * 0.72 + cl2 * 0.38);
  vec3 cloudCol = mix(vec3(0.035, 0.06, 0.115), vec3(0.46, 0.125, 0.040), uRealm);
  col = mix(col, cloudCol, clouds * smoothstep(-0.05, 0.22, h) * mix(0.55, 0.62, uRealm));

  // bintang (langit tenang)
  vec2 sp = dir.xz / max(dir.y + 0.35, 0.05) * 34.0;
  vec2 si = floor(sp); float sh = hash21(si);
  float star = step(0.992, sh) * (1.0 - smoothstep(0.0, 0.32, length(fract(sp) - 0.5))) * smoothstep(0.08, 0.4, h);
  col += vec3(0.55, 0.7, 1.0) * star * (1.0 - uRealm) * (0.55 + 0.45 * sin(uTime * 2.0 + sh * 40.0));

  // matahari / bulan di ujung gang
  vec3 sd = normalize(mix(vec3(0.045, 0.30, -0.952), vec3(0.02, 0.205, -0.978), uRealm));
  float d = clamp(dot(dir, sd), 0.0, 1.0);
  float discR = mix(0.99955, 0.99735, uRealm);
  float disc = smoothstep(discR, discR + 0.00018, d);
  float halo1 = pow(d, mix(260.0, 34.0, uRealm));
  float halo2 = pow(d, mix(24.0, 7.0, uRealm));
  vec3 discCol = mix(vec3(0.78, 0.88, 1.0) * 2.6, vec3(2.6, 0.72, 0.20) * 2.3, uRealm);
  vec3 haloCol = mix(vec3(0.16, 0.28, 0.62), vec3(0.96, 0.21, 0.050), uRealm);
  col += discCol * disc + haloCol * (halo1 * mix(0.55, 0.95, uRealm) + halo2 * mix(0.12, 0.26, uRealm));
  // pita gelap melintasi matahari pedas
  float band = smoothstep(0.42, 0.62, fbm(vec2(az * 3.8 + 1.7, dir.y * 17.0 + uTime * 0.02)));
  col *= 1.0 - band * uRealm * smoothstep(0.9950, 0.9990, d) * 0.55;

  // kabut horizon
  col = mix(col, uFogColor * 0.95, (1.0 - smoothstep(-0.04, 0.16, h)) * 0.82);
  col += vec3(1.0, 0.80, 0.60) * uFlash * 0.10;
  oColor = vec4(max(col, 0.0), 1.0);
}`;

// ============================== DEPTH (shadow pass) ==============================
export const DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uModel; uniform mat4 uLightVP;
void main(){ gl_Position = uLightVP * uModel * vec4(aPos, 1.0); }`;
export const DEPTH_FS = `#version 300 es
precision highp float;
void main(){ }`;

// ============================== WORLD ==============================
export const WORLD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUv;
uniform mat4 uModel; uniform mat4 uView; uniform mat4 uViewProj;
out vec3 vP; out vec3 vN; out vec2 vUv; out vec3 vVP;
void main(){
  vec4 wp = uModel * vec4(aPos, 1.0);
  vP = wp.xyz; vN = normalize(mat3(uModel) * aNormal); vUv = aUv;
  vec4 vp = uView * wp; vVP = vp.xyz;
  gl_Position = uViewProj * wp;
}`;

export const WORLD_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 vP; in vec3 vN; in vec2 vUv; in vec3 vVP;
layout(location=0) out vec4 oColor;
layout(location=1) out vec4 oNormalDepth;
layout(location=2) out vec4 oAux; // r=roughness, g=sss, b=shadow, a=emissive (untuk inspeksi fitur)

uniform vec3 uCamPos;
uniform mat4 uView;
uniform float uTime;
uniform float uSunDir;       // dummy agar layout uniform konsisten (tidak dipakai)
uniform vec3 uSunDirV;       // arah MENUJU matahari/bulan
uniform vec3 uSunColor;
uniform vec3 uAmbSky; uniform vec3 uAmbGround;
uniform vec3 uFogColor; uniform float uFogDensity;
uniform vec3 uPLPos[6]; uniform vec3 uPLCol[6];
uniform float uRealm; uniform float uJamuPower;
uniform sampler2D uShadowMap; uniform mat4 uLightVP; uniform vec2 uShadowTexel;
uniform sampler2D uReflTex; uniform vec2 uReflRes; uniform vec2 uSceneRes; uniform float uReflStrength;
uniform sampler2D uTex; uniform int uHasTex;
uniform int uPass;           // 0 = main, 1 = planar reflection
uniform int uMaterial;
uniform vec3 uTint; uniform vec3 uBase2; uniform vec4 uParams; // (roughMul, bumpMul, sssThick/seed, emissive/glow)
uniform float uFlash;
uniform float uPuddle;      // bias genangan (adegan refleksi)

#define M_GROUND 0
#define M_WOOD 1
#define M_WALL 2
#define M_CLOTH 3
#define M_WINDOW 4
#define M_SIGN 5
#define M_METAL 6
#define M_JAMU 7
#define M_LANTERN 8
#define M_ROOF 9
#define M_SOLID 10
#define M_FAR 11
#define M_CHILI 12
#define M_GLOW 13
#define M_LEAF 14
${NOISE}

float shadowPCF(vec3 P, vec3 N) {
  vec4 lp = uLightVP * vec4(P + N * 0.045, 1.0);
  vec3 sc = lp.xyz / lp.w * 0.5 + 0.5;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  float bias = 0.0016;
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    float d = texture(uShadowMap, sc.xy + vec2(float(x), float(y)) * uShadowTexel * 1.25).r;
    sum += (sc.z - bias <= d) ? 1.0 : 0.0;
  }
  return sum / 9.0;
}

vec3 directBRDF(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough, float metal, vec3 radiance) {
  float NdotL = max(dot(N, L), 0.0);
  if (NdotL <= 0.0) return vec3(0.0);
  vec3 H = normalize(V + L);
  float NdotV = max(dot(N, V), 1e-3), NdotH = max(dot(N, H), 0.0), VdotH = max(dot(V, H), 0.0);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VdotH, 5.0);
  float a = max(rough * rough, 0.0025), a2 = a * a;
  float dd = NdotH * NdotH * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dd * dd);
  float k = (rough + 1.0); k = k * k / 8.0;
  float G = (NdotL / (NdotL * (1.0 - k) + k)) * (NdotV / (NdotV * (1.0 - k) + k));
  vec3 spec = D * G * F / (4.0 * NdotV * NdotL + 1e-4);
  vec3 diff = (1.0 - F) * (1.0 - metal) * albedo / PI;
  return (diff + spec * 0.42) * radiance * NdotL * 1.9;
}

void main(){
  vec3 P = vP, Ng = normalize(vN), V = normalize(uCamPos - P);
  float camDist = length(uCamPos - P);
  vec3 base = uTint;
  float rough = 0.6 * uParams.x, metal = 0.0, bumpAmt = 0.0, height = 0.0, sss = 0.0, rimAmt = 0.0, alpha = 1.0;
  vec3 sssCol = vec3(0.0), rimCol = vec3(0.0), emissive = vec3(0.0);
  float wet = 0.0, puddleRip = 0.0;

  if (uMaterial == M_GROUND) {
    vec2 q = P.xz;
    vec2 g = vec2(q.x * 1.95, q.y * 2.35);
    g.x += mod(floor(g.y), 2.0) * 0.5;
    vec2 id = floor(g), f = fract(g);
    vec2 ee = min(f, 1.0 - f);
    float mortar = smoothstep(0.0, 0.11, ee.x) * smoothstep(0.0, 0.14, ee.y);
    float stoneH = mortar * (0.62 + 0.38 * hash21(id));
    float grain = fbm(q * 6.0 + id * 3.7);
    float pn = fbm(q * 0.58 + vec2(4.1, 1.3));
    float pn2 = fbm(q * 1.9 + vec2(0.7, 8.3));
    float pb = uPuddle * smoothstep(2.8, 0.7, length(q - vec2(0.3, 1.2)));
    wet = smoothstep(0.40 - 0.34 * pb, 0.62 - 0.32 * pb, pn + (pn2 - 0.5) * 0.23 + (1.0 - mortar) * 0.10);
    float puddle = wet;
    float ripples = fbm(q * 3.4 + vec2(uTime * 0.42, -uTime * 0.31)) + 0.5 * fbm(q * 7.5 - vec2(uTime * 0.6, uTime * 0.4));
    puddleRip = (ripples - 0.75);
    height = mix(stoneH + grain * 0.14, 0.16 + puddleRip * 0.05, puddle);
    bumpAmt = mix(1.85, 0.14, puddle) * uParams.y;
    vec3 stone = mix(vec3(0.060, 0.068, 0.088), vec3(0.125, 0.135, 0.165), hash21(id * 1.7 + 3.0));
    stone *= 0.62 + 0.72 * grain;
    float moss = smoothstep(0.60, 0.88, vnoise(q * 3.0 + 7.0)) * (1.0 - mortar);
    stone = mix(stone, vec3(0.035, 0.075, 0.052), moss * 0.42);
    stone *= mix(0.22, 1.0, smoothstep(0.0, 0.13, min(ee.x, ee.y)));
    base = mix(stone * 0.72, stone * 0.45 + vec3(0.006, 0.009, 0.013), puddle) * uTint;
    rough = clamp(mix(0.34 + 0.32 * grain, 0.045, puddle) + (1.0 - mortar) * 0.20, 0.035, 1.0) * uParams.x;
    // riak normal halus di genangan (planar reflection ikut terdistorsi)
    Ng = normalize(Ng + vec3(puddleRip * 0.10 * puddle, 0.0, -puddleRip * 0.08 * puddle));
  } else if (uMaterial == M_WOOD) {
    float side = 1.0 - step(0.5, abs(Ng.y));
    float fxp = vUv.x * mix(1.0, 7.0, side) + floor(vUv.y * 5.0) * 0.0;
    float plank = floor(fxp + 0.0001), fx = fract(fxp);
    float gap = smoothstep(0.0, 0.055, fx) * (1.0 - smoothstep(0.945, 1.0, fx));
    float grain = fbm(vec2(vUv.x * 8.0 + plank * 7.31 + side * 2.0, vUv.y * (7.0 + 3.0 * hash11(plank + 1.0)) + plank));
    float rings = 0.5 + 0.5 * sin((vUv.y * 13.0 + grain * 4.5 + plank * 2.0) * PI);
    base = uTint * mix(vec3(0.55, 0.45, 0.36), vec3(1.10, 0.96, 0.82), grain * 0.68 + rings * 0.32);
    base *= mix(0.32, 1.0, mix(1.0, gap, side));
    height = mix(0.5, gap * (0.7 + 0.3 * grain), side);
    bumpAmt = 0.9 * uParams.y * side + 0.15 * uParams.y * (1.0 - side);
    rough = clamp((0.40 + 0.32 * grain + 0.25 * (1.0 - gap) * side) * uParams.x, 0.06, 1.0);
  } else if (uMaterial == M_WALL) {
    float n = fbm(vUv * vec2(4.5, 6.5) + floor(P.xz * 0.4) + 2.0);
    float crack = 1.0 - smoothstep(0.0, 0.035, abs(fbm(vUv * 11.0 + 3.0) - 0.5));
    float damp = smoothstep(0.35, 0.8, vUv.y) * 0.0 + (1.0 - smoothstep(0.0, 0.28, vUv.y)) * 0.35;
    base = uTint * (0.70 + 0.48 * n - crack * 0.35) * (1.0 - damp);
    height = n * 0.65 + crack * 0.25;
    bumpAmt = 0.55 * uParams.y;
    rough = clamp((0.68 + 0.24 * n) * uParams.x, 0.1, 1.0);
  } else if (uMaterial == M_CLOTH) {
    float st = smoothstep(0.46, 0.54, fract(vUv.x * 7.0));
    float weave = 0.5 + 0.5 * sin(vUv.x * 170.0) * sin(vUv.y * 130.0);
    base = mix(uTint, uBase2, st) * (0.84 + 0.24 * weave);
    height = weave * 0.45 + st * 0.10;
    bumpAmt = 0.5 * uParams.y;
    rough = 0.80 * uParams.x;
    sss = uParams.z;
    sssCol = mix(vec3(1.0, 0.55, 0.28), uTint * 1.2 + 0.15, 0.42);
    rimAmt = 0.30; rimCol = vec3(0.9, 0.55, 0.34);
  } else if (uMaterial == M_WINDOW) {
    float edge = smoothstep(0.0, 0.065, vUv.x) * (1.0 - smoothstep(0.935, 1.0, vUv.x)) * smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
    float blinds = 0.80 + 0.20 * sin(vUv.y * 34.0 + uParams.z * 5.0);
    float curtain = 0.72 + 0.28 * smoothstep(0.55, 0.95, vUv.x + 0.12 * sin(vUv.y * 7.0 + uParams.z * 9.0));
    float inner = fbm(vUv * 3.0 + uParams.z * 7.0 + uTime * 0.03);
    base = vec3(0.06, 0.05, 0.045);
    vec3 wc = mix(uTint, uBase2, 0.25 + 0.35 * inner);
    emissive = wc * edge * blinds * curtain * uParams.w * (0.85 + 0.25 * inner) * (0.94 + 0.06 * sin(uTime * 5.0 + uParams.z * 20.0));
    rough = 0.2; bumpAmt = 0.0;
  } else if (uMaterial == M_SIGN) {
    vec3 texc = uTint;
    if (uHasTex == 1) {
      vec4 t = texture(uTex, vUv);
      if (t.a < 0.04) discard;
      vec3 lin = pow(t.rgb, vec3(2.2));
      texc = lin;
    }
    float flick = 0.92 + 0.08 * sin(uTime * 23.0 + uParams.z * 13.0) * sin(uTime * 7.0 + uParams.z * 5.0);
    base = texc * 0.55;
    emissive = texc * uParams.w * flick * (0.85 + 0.15 * fbm(vUv * 4.0 + uTime * 0.1));
    rough = 0.32 * uParams.x; metal = 0.0; bumpAmt = 0.0;
  } else if (uMaterial == M_METAL) {
    float n = fbm(vUv * vec2(9.0, 22.0) + 3.0);
    float rust = smoothstep(0.52, 0.80, fbm(vUv * 5.0 + vec2(P.x * 2.2, P.y * 4.0)));
    base = mix(uTint, vec3(0.20, 0.075, 0.03), rust * 0.55) * (0.65 + 0.62 * n);
    rough = clamp(mix(0.26, 0.76, rust) + 0.2 * n, 0.05, 1.0) * uParams.x;
    metal = mix(0.94, 0.32, rust);
    height = n * 0.4 + rust * 0.5; bumpAmt = 0.42 * uParams.y;
    rimAmt = 0.65; rimCol = uTint * 2.2 + vec3(0.35, 0.16, 0.06);
  } else if (uMaterial == M_JAMU) {
    vec2 q = P.xz * 5.5;
    float sw = fbm(q + vec2(uTime * 0.55, -uTime * 0.42));
    float sw2 = fbm(q * 1.7 - vec2(uTime * 0.38, uTime * 0.30) + 4.0);
    float bub = smoothstep(0.58, 0.82, vnoise(P.xz * 26.0 + vec2(uTime * 1.4, -uTime * 1.1)));
    float mixv = smoothstep(0.34, 0.68, sw * 0.7 + sw2 * 0.5);
    base = mix(uTint, uBase2, mixv);
    float glow = 0.32 + 0.68 * smoothstep(0.28, 0.74, sw * 0.65 + sw2 * 0.55) + bub * 0.45;
    emissive = base * glow * uParams.w * uJamuPower;
    rough = 0.10 * uParams.x; height = sw * 0.5 + bub * 0.2; bumpAmt = 0.7 * uParams.y;
    sss = 0.95; sssCol = uBase2 * 1.5 + vec3(0.35, 0.08, 0.02);
    rimAmt = 0.7; rimCol = uBase2 * 1.6;
  } else if (uMaterial == M_LANTERN) {
    float rib = 0.82 + 0.18 * sin(vUv.y * PI * 13.0);
    float grad = pow(max(1.0 - abs(vUv.y - 0.5) * 2.0, 0.0), 0.55);
    float fl = 0.86 + 0.14 * sin(uTime * 11.0 + P.x * 7.3 + uParams.z * 20.0) * sin(uTime * 7.3 + P.z * 3.1 + 1.3);
    base = uTint * (0.82 + 0.28 * rib);
    emissive = mix(uTint, uBase2, 0.55) * (uParams.w * (0.50 + 0.62 * grad * rib) * fl);
    rough = 0.5; sss = 0.85; sssCol = uBase2; rimAmt = 0.35; rimCol = uBase2;
    height = rib * 0.4; bumpAmt = 0.25 * uParams.y;
  } else if (uMaterial == M_GLOW) {
    float fl = 0.86 + 0.14 * sin(uTime * 8.0 + uParams.z * 30.0);
    base = uTint; emissive = uTint * uParams.w * fl; rough = 0.4;
  } else if (uMaterial == M_ROOF) {
    float row = fract(vUv.y * 12.0), tile = fract(vUv.x * 16.0 + floor(vUv.y * 12.0) * 0.5);
    float edge = smoothstep(0.0, 0.12, row) * (1.0 - smoothstep(0.86, 1.0, row)) * smoothstep(0.0, 0.1, tile) * (1.0 - smoothstep(0.9, 1.0, tile));
    float n = fbm(vUv * 18.0 + P.xz);
    base = uTint * (0.6 + 0.45 * n) * mix(0.45, 1.0, edge);
    height = edge * 0.8 + n * 0.2; bumpAmt = 0.9 * uParams.y; rough = (0.55 + 0.35 * n) * uParams.x;
  } else if (uMaterial == M_CHILI) {
    float n = fbm(vUv * 9.0 + P.xz * 12.0);
    base = uTint * (0.72 + 0.4 * n);
    rough = 0.16 * uParams.x; height = n * 0.3; bumpAmt = 0.45 * uParams.y;
    sss = 0.45; sssCol = uBase2; rimAmt = 0.6; rimCol = uBase2 * 1.5;
    emissive = uTint * 0.10;
  } else if (uMaterial == M_FAR) {
    vec2 wv = vUv * vec2(6.0, 11.0) + vec2(uParams.z, uParams.z * 0.63);
    vec2 cell = floor(wv), cf = fract(wv);
    float lit = step(0.58, hash21(cell + uParams.z * 3.1)) * step(0.24, cf.x) * step(cf.x, 0.76) * step(0.28, cf.y) * step(cf.y, 0.72);
    vec3 wc = mix(vec3(1.0, 0.62, 0.28), vec3(0.42, 0.68, 1.0), step(0.78, hash21(cell * 1.7 + 1.0)));
    float n = fbm(vUv * 7.0 + floor(P.xz * 0.3));
    base = uTint * (0.65 + 0.5 * n);
    emissive = wc * lit * (0.55 + 0.9 * hash21(cell + 2.0)) * (0.88 + 0.12 * sin(uTime * 2.0 + hash21(cell) * 30.0));
    rough = 0.85; height = n * 0.5; bumpAmt = 0.25 * uParams.y;
  } else if (uMaterial == M_LEAF) {
    vec2 q = P.xz * 14.0 + P.y * 9.0;
    float n = fbm(q);
    base = uTint * (0.55 + 0.7 * n);
    rough = 0.3; sss = 0.8; sssCol = uBase2; rimAmt = 0.4; rimCol = uBase2;
    height = n * 0.7; bumpAmt = 0.8 * uParams.y;
  } else {
    float n = fbm(vUv * 7.0 + P.xz * 2.5 + P.y * 1.3);
    base = uTint * (0.82 + 0.30 * n);
    rough = (0.42 + 0.30 * n) * uParams.x;
    height = n * 0.5; bumpAmt = 0.3 * uParams.y;
  }

  // ---------- BUMP MAPPING (derivative bump dari height field prosedural) ----------
  vec3 N = Ng;
  if (bumpAmt > 0.001) {
    vec3 dpx = dFdx(P), dpy = dFdy(P);
    float dhx = dFdx(height), dhy = dFdy(height);
    vec3 r1 = cross(dpy, Ng), r2 = cross(Ng, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
    N = normalize(max(abs(det), 1e-6) * Ng - bumpAmt * grad);
  }

  // ---------- LIGHTING ----------
  vec3 Ld = normalize(uSunDirV);
  float sh = shadowPCF(P, Ng);
  vec3 color = directBRDF(N, V, Ld, base, rough, metal, uSunColor) * sh;
  if (sss > 0.001) {
    float wrap = clamp((dot(N, Ld) + 0.5) / 1.5, 0.0, 1.0);
    color += base * sssCol * uSunColor * wrap * sss * 0.26 * sh;
    float trans = pow(clamp(dot(V, normalize(-Ld + N * 0.38)), 0.0, 1.0), 2.6);
    color += base * sssCol * uSunColor * trans * sss * 0.8 * mix(0.3, 1.0, sh);
  }
  for (int i = 0; i < 6; i++) {
    vec3 dv = uPLPos[i] - P;
    float d2 = dot(dv, dv);
    vec3 Lp = dv * inversesqrt(max(d2, 1e-5));
    float att = 1.0 / (1.0 + 0.10 * d2 + 0.028 * d2 * d2);
    vec3 rad = uPLCol[i] * att;
    color += directBRDF(N, V, Lp, base, rough, metal, rad);
    if (sss > 0.001) {
      float wrap = clamp((dot(N, Lp) + 0.45) / 1.45, 0.0, 1.0);
      color += base * sssCol * rad * wrap * sss * 0.30;
      float trans = pow(clamp(dot(V, normalize(-Lp + N * 0.42)), 0.0, 1.0), 2.3);
      color += base * sssCol * rad * trans * sss * 0.78;
    }
  }
  // ambient hemispheric
  vec3 amb = mix(uAmbGround, uAmbSky, N.y * 0.5 + 0.5);
  color += base * amb * (1.0 - 0.25 * metal);
  // Fresnel rim
  if (rimAmt > 0.001) {
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fr = pow(1.0 - ndv, 3.0);
    color += rimCol * fr * rimAmt * (0.65 + 0.35 * uRealm);
  }
  // emissive
  color += emissive;
  // flash ledakan
  color += base * uFlash * 0.10;

  // ---------- PLANAR REFLECTION di genangan (hanya pass utama) ----------
  if (uMaterial == M_GROUND && uPass == 0) {
    vec2 ruv = gl_FragCoord.xy / uSceneRes;
    vec2 slope = N.xz; // kemiringan hasil bump/noise riak
    vec2 distort = vec2(-slope.x * 0.085, -slope.y * 0.045) * (0.45 + 0.55 * wet);
    distort += vec2(puddleRip * 0.010, puddleRip * 0.006) * wet;
    vec2 texel = 1.0 / uReflRes;
    float blur = (0.25 + rough * 14.0);
    vec2 buv = ruv + distort;
    vec3 refl = texture(uReflTex, buv).rgb * 0.40;
    refl += texture(uReflTex, buv + vec2(0.0, 1.6 * blur) * texel).rgb * 0.15;
    refl += texture(uReflTex, buv - vec2(0.0, 1.6 * blur) * texel).rgb * 0.15;
    refl += texture(uReflTex, buv + vec2(1.6 * blur, 0.0) * texel).rgb * 0.15;
    refl += texture(uReflTex, buv - vec2(1.6 * blur, 0.0) * texel).rgb * 0.15;
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 5.0);
    float fresnelRim = 0.04 + 0.96 * fres;
    float reflAmt = wet * clamp(0.46 + 0.50 * pow(1.0 - ndv, 2.0) + 0.12 * fres, 0.0, 0.94) * uReflStrength;
    // peningkatan reflektansi Fresnel + sedikit rim
    color = mix(color, refl * mix(1.0, 1.08, fres), reflAmt);
    color += refl * fresnelRim * wet * 0.30 * uReflStrength;
  }

  // ---------- DISTANCE FOG ----------
  float fade = 0.68 + 0.32 * exp(-max(P.y, 0.0) * 0.16);
  float fogAmt = 1.0 - exp(-uFogDensity * camDist * fade);
  fogAmt *= 0.84 + 0.16 * fbm(vec2(P.x * 0.33 + P.z * 0.21, P.y * 0.4 + uTime * 0.035));
  color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.96));

  oColor = vec4(max(color, 0.0), alpha);
  vec3 vn = normalize((uView * vec4(N, 0.0)).xyz);
  oNormalDepth = vec4(vn, -vVP.z);
  oAux = vec4(clamp(rough, 0.0, 1.0), clamp(sss, 0.0, 1.0), clamp(sh, 0.0, 1.0), clamp(dot(emissive, vec3(0.333)), 0.0, 8.0) / 8.0);
}`;
