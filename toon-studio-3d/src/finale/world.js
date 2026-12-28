// src/finale/world.js — renderer WebGL2 "JAMU LEVEL 5":
// shadow map directional → planar reflection → main MRT (warna HDR + normal/depth) → SSAO → bloom → ACES.
import { m4, V, clamp, lerp, DEG } from './math.js';
import { makeProgram, makeFullscreenVAO, drawFullscreen, makeTexture, makeFBO } from './gl.js';
import { createMeshes } from './meshes.js';
import { buildScene, makeSignCanvas, MAT } from './scene.js';
import * as SH from './shaders.js';
import * as SH2 from './shaders2.js';

export const RW = 1080, RH = 1920;

export class WorldRenderer {
  constructor(canvas) {
    this.canvas = canvas; canvas.width = RW; canvas.height = RH;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 tidak tersedia');
    this.gl = gl;
    const exts = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear'];
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this._init();
  }

  _init() {
    const gl = this.gl;
    const WORLD_FS_REFL = SH.WORLD_FS
      .replace('layout(location=1) out vec4 oNormalDepth;', '')
      .replace('layout(location=2) out vec4 oAux; // r=roughness, g=sss, b=shadow, a=emissive (untuk inspeksi fitur)', '')
      .replace('oNormalDepth = vec4(vn, -vVP.z);', '')
      .replace('oAux = vec4(clamp(rough, 0.0, 1.0), clamp(sss, 0.0, 1.0), clamp(sh, 0.0, 1.0), clamp(dot(emissive, vec3(0.333)), 0.0, 8.0) / 8.0);', '');
    this.prog = {
      sky: makeProgram(gl, SH.FULL_VS, SH.SKY_FS, 'sky'),
      world: makeProgram(gl, SH.WORLD_VS, SH.WORLD_FS, 'world'),
      worldRefl: makeProgram(gl, SH.WORLD_VS, WORLD_FS_REFL, 'worldRefl'),
      depth: makeProgram(gl, SH.DEPTH_VS, SH.DEPTH_FS, 'depth'),
      actor: makeProgram(gl, SH2.ACTOR_VS, SH2.ACTOR_FS, 'actor'),
      part: makeProgram(gl, SH2.PART_VS, SH2.PART_FS, 'part'),
      ssao: makeProgram(gl, SH.FULL_VS, SH2.SSAO_FS, 'ssao'),
      blur: makeProgram(gl, SH.FULL_VS, SH2.BLUR_FS, 'blur'),
      extract: makeProgram(gl, SH.FULL_VS, SH2.BLOOM_EXTRACT_FS, 'extract'),
      copy: makeProgram(gl, SH.FULL_VS, SH2.COPY_FS, 'copy'),
      final: makeProgram(gl, SH.FULL_VS, SH2.FINAL_FS, 'final'),
    };
    this.fsVAO = makeFullscreenVAO(gl);
    this.meshes = createMeshes(gl);
    this.scene = buildScene();

    // ---------- tekstur papan nama ----------
    this.signTex = {};
    for (const kind of ['banner', 'arch', 'kopi', 'bakso', 'pasar', 'level']) {
      const cv = makeSignCanvas(kind);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.signTex[kind] = t;
    }
    this.whiteTex = makeTexture(gl, 1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    gl.bindTexture(gl.TEXTURE_2D, this.whiteTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    // ---------- quad aktor ----------
    this.actorVAO = gl.createVertexArray(); gl.bindVertexArray(this.actorVAO);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);
    // ---------- buffer partikel dinamis ----------
    this.maxParticles = 420;
    this.partData = new Float32Array(this.maxParticles * 6 * 16);
    this.partVAO = gl.createVertexArray(); gl.bindVertexArray(this.partVAO);
    this.partVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.partVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.partData.byteLength, gl.DYNAMIC_DRAW);
    const st = 64;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, st, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, st, 20);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, st, 28);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, st, 44);
    gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, st, 60);
    gl.bindVertexArray(null);

    // ---------- tekstur aktor ----------
    this.maxActors = 22;
    this.actorTex = []; this.actorCv = []; this.actorCtx = [];
    for (let i = 0; i < this.maxActors; i++) {
      this.actorTex.push(makeTexture(gl, 1024, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR));
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; this.actorCv.push(cv); this.actorCtx.push(cv.getContext('2d'));
    }

    // ---------- FBO ----------
    // shadow (depth-only)
    this.shadowSize = 1536;
    this.shadowFBO = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO);
    this.shadowDepth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowDepth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowDepth, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    const sst = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (sst !== gl.FRAMEBUFFER_COMPLETE) console.warn('shadow FBO', sst);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.refl = makeFBO(gl, 540, 960, { HDR: true, depthRB: true });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.refl.fbo); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.sceneFBO = makeFBO(gl, RW, RH, { HDR: true, MRT: true, depthRB: true });
    this.ssaoFBO = makeFBO(gl, 540, 960, { HDR: true });
    this.ssaoBlurFBO = makeFBO(gl, 540, 960, { HDR: true });
    this.qA = makeFBO(gl, 270, 480, { HDR: true }); this.qB = makeFBO(gl, 270, 480, { HDR: true });
    this.eA = makeFBO(gl, 135, 240, { HDR: true }); this.eB = makeFBO(gl, 135, 240, { HDR: true });

    // ---------- kernel SSAO ----------
    this.ssaoKernel = new Float32Array(16 * 3);
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 16; i++) {
      const u = (i + 0.5) / 16, r = Math.sqrt(u), a = i * ga;
      let x = Math.cos(a) * r, y = Math.sin(a) * r, z = Math.sqrt(Math.max(0, 1 - r * r * 0.85));
      const sc = lerp(0.12, 1.0, Math.pow((i + 1) / 16, 2));
      const l = Math.hypot(x, y, z) || 1; this.ssaoKernel.set([x / l * sc, y / l * sc, z / l * sc], i * 3);
    }
    this._matCache = new Map();
  }

  _model(o) {
    const key = o;
    if (this._matCache.has(key)) return this._matCache.get(key);
    const m = m4.chain(m4.trans(o.pos[0], o.pos[1], o.pos[2]), m4.rotY(o.rot[1] || 0), m4.rotX(o.rot[0] || 0), m4.rotZ(o.rot[2] || 0), m4.scale(o.size[0], o.size[1], o.size[2]));
    this._matCache.set(key, m); return m;
  }

  _env(state) {
    const realm = clamp(state.realm || 0), flash = state.flash || 0, t = state.t || 0;
    const sunDirV = V.norm(V.lerp([-0.45, 0.82, 0.34], [0.04, 0.24, -0.97], realm));
    const sunMul = state.sunMul ?? 1;
    const sunColor = V.mul(V.lerp([0.58, 0.84, 1.40], [1.30, 0.46, 0.18], realm), sunMul * (1 + 0.06 * flash));
    const ambSky = V.mul(V.lerp([0.090, 0.140, 0.265], [0.150, 0.047, 0.028], realm), (state.ambMul ?? 1) * (1 + 0.08 * flash));
    const ambGround = V.mul(V.lerp([0.032, 0.036, 0.052], [0.085, 0.024, 0.015], realm), (state.ambMul ?? 1) * (1 + 0.06 * flash));
    const fogColor = V.mul(V.lerp([0.027, 0.055, 0.108], [0.235, 0.062, 0.020], realm), state.fogColMul ?? 1);
    const fogDensity = lerp(0.048, 0.050, realm) * (state.fogMul ?? 1);
    const fl = (ph, amt = 0.12, sp = 7) => 1 + amt * Math.sin(t * sp + ph) * Math.sin(t * sp * 0.43 + ph * 2.3);
    const jam = state.jamuPower ?? 1, caul = (state.cauldronLight ?? 1) * (0.2 + 0.8 * jam);
    const P = [], Cc = [];
    const push = (p, c) => { P.push(p); Cc.push(c); };
    push([-1.56, 2.42, -0.08], V.mul([1.0, 0.50, 0.19], (5.4 + 1.4 * realm) * fl(0.3) * (1 + 0.4 * flash)));
    push([1.54, 2.42, -0.08], V.mul([1.0, 0.48, 0.18], (5.1 + 1.4 * realm) * fl(1.1) * (1 + 0.4 * flash)));
    push([-1.60, 2.25, -1.05], V.mul([1.0, 0.44, 0.16], (3.4 + 1.0 * realm) * fl(2.2) * (1 + 0.4 * flash)));
    const cc = V.lerp([1.0, 0.43, 0.13], [1.0, 0.26, 0.065], realm);
    push([0.68, 2.05, -0.82], V.mul(cc, (1.5 + 1.5 * realm + 1.8 * (state.heat || 0) + 3.2 * flash) * fl(0.7, 0.2, 11) * caul * (1 + 0.4 * flash)));
    push([-2.9, 3.6, -6.5], V.mul([0.20, 0.56, 1.0], 3.8 * (1 - 0.35 * realm) * fl(1.7, 0.06, 3)));
    push([2.9, 3.4, -7.2], V.mul([1.0, 0.22, 0.55], 3.0 * (1 - 0.35 * realm) * fl(2.9, 0.06, 4)));
    return { realm, flash, sunDirV, sunColor, ambSky, ambGround, fogColor, fogDensity, P, Cc, jamuPower: jam * (1 - 0.32 * realm), cauldronPower: state.cauldronLight ?? 1 };
  }

  _uploadActors(state) {
    const gl = this.gl, t = state.t || 0;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    state.actors.forEach((a, i) => {
      const idx = Math.min(i, this.maxActors - 1);
      const ctx = this.actorCtx[idx]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, 1024, 1024);
      state.drawActor(ctx, a, i, t);
      if (state.extraActor) state.extraActor(ctx, a, i, t);
      gl.activeTexture(gl.TEXTURE0 + 6); gl.bindTexture(gl.TEXTURE_2D, this.actorTex[idx]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.actorCv[idx]);
      a._ti = idx;
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
  }

  _drawSky(env, cam, state) {
    const gl = this.gl, p = this.prog.sky;
    env._camPos = cam.eye;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.useProgram(p.p);
    gl.uniform3fv(p.u.uCamRight, cam.right); gl.uniform3fv(p.u.uCamUp, cam.up); gl.uniform3fv(p.u.uCamFwd, cam.fwd);
    gl.uniform1f(p.u.uTanHalf, cam.tanHalf); gl.uniform1f(p.u.uAspect, RW / RH); gl.uniform1f(p.u.uTime, state.t || 0);
    gl.uniform1f(p.u.uRealm, env.realm); gl.uniform3fv(p.u.uFogColor, env.fogColor); gl.uniform1f(p.u.uFlash, env.flash);
    drawFullscreen(gl, this.fsVAO);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }

  _drawWorld(env, cam, state, pass) {
    const gl = this.gl, p = pass === 1 ? this.prog.worldRefl : this.prog.world;
    gl.useProgram(p.p);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.uniform3fv(p.u.uCamPos, cam.eye); gl.uniformMatrix4fv(p.u.uView, false, cam.view); gl.uniformMatrix4fv(p.u.uViewProj, false, cam.viewProj);
    gl.uniform1f(p.u.uTime, state.t || 0);
    gl.uniform3fv(p.u.uSunDirV, env.sunDirV); gl.uniform3fv(p.u.uSunColor, env.sunColor);
    gl.uniform3fv(p.u.uAmbSky, env.ambSky); gl.uniform3fv(p.u.uAmbGround, env.ambGround);
    gl.uniform3fv(p.u.uFogColor, env.fogColor); gl.uniform1f(p.u.uFogDensity, env.fogDensity);
    gl.uniform3fv(p.u.uPLPos, new Float32Array(env.P.flat())); gl.uniform3fv(p.u.uPLCol, new Float32Array(env.Cc.flat()));
    gl.uniform1f(p.u.uRealm, env.realm); gl.uniform1f(p.u.uJamuPower, env.jamuPower); gl.uniform1f(p.u.uFlash, env.flash); gl.uniform1f(p.u.uPuddle, state.puddleBoost ?? 0);
    gl.uniformMatrix4fv(p.u.uLightVP, false, this.lightVP);
    gl.uniform2f(p.u.uShadowTexel, 1 / this.shadowSize, 1 / this.shadowSize);
    gl.uniform2fv(p.u.uReflRes, [540, 960]); gl.uniform2fv(p.u.uSceneRes, [RW, RH]);
    gl.uniform1f(p.u.uReflStrength, state.reflStrength ?? 1.0);
    gl.uniform1i(p.u.uPass, pass);
    gl.uniform1i(p.u.uShadowMap, 1); gl.uniform1i(p.u.uReflTex, 2); gl.uniform1i(p.u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowDepth);
    // saat pass refleksi, jangan ikat refl.tex ke sampler (feedback loop dengan FBO refleksi)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pass === 1 ? this.whiteTex : this.refl.tex);
    gl.activeTexture(gl.TEXTURE0);
    const t = state.t || 0;
    for (const o of this.scene) {
      if (pass === 1 && (!o.reflect || o.mat === MAT.GROUND)) continue;
      if (pass === 0 && !o.main) continue;
      const model = this._model(o);
      // sway kecil untuk kain/lampion (angin dunia)
      gl.uniformMatrix4fv(p.u.uModel, false, model);
      gl.uniform1i(p.u.uMaterial, o.mat);
      gl.uniform3fv(p.u.uTint, o.color); gl.uniform3fv(p.u.uBase2, o.color2); gl.uniform4fv(p.u.uParams, o.params);
      let tex = this.whiteTex, hasTex = 0;
      if (o.sign && this.signTex[o.sign]) { tex = this.signTex[o.sign]; hasTex = 1; }
      gl.uniform1i(p.u.uHasTex, hasTex);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      const g = this.meshes[o.mesh];
      gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
  }

  _buildParticles(state) {
    const data = this.partData; let n = 0;
    const put = (kind, pos, sx, sy, sizeX, sizeY, param, color) => {
      const corners = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
      for (let k = 0; k < 6; k++) {
        const o = (n * 6 + k) * 16;
        data[o] = corners[k * 2]; data[o + 1] = corners[k * 2 + 1];
        data[o + 2] = pos[0]; data[o + 3] = pos[1]; data[o + 4] = pos[2];
        data[o + 5] = sizeX; data[o + 6] = sizeY;
        data[o + 7] = param[0]; data[o + 8] = param[1]; data[o + 9] = param[2]; data[o + 10] = param[3];
        data[o + 11] = color[0]; data[o + 12] = color[1]; data[o + 13] = color[2]; data[o + 14] = color[3];
        data[o + 15] = kind;
      }
      n++;
    };
    // urutan grup: 0 bayangan kontak (kind 3), 1 uap (kind 0), 2 aditif (kind 1/2)
    const groups = [[], [], []];
    for (const q of (state.particles || [])) {
      if (n >= this.maxParticles) break;
      if (q.kind === 3) groups[0].push(q); else if (q.kind === 0) groups[1].push(q); else groups[2].push(q);
    }
    const ranges = [];
    for (const g of groups) {
      const start = n * 6;
      for (const q of g) put(q.kind, q.pos, 0, 0, q.size[0], q.size[1], q.param || [0, 0, 0, 0], q.color);
      ranges.push([start, (n * 6) - start]);
    }
    this.partRanges = ranges; this.partCount = n;
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.partVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 6 * 16));
  }

  _drawParticles(env, cam, state, pass) {
    const gl = this.gl, p = this.prog.part, ranges = this.partRanges;
    if (!ranges || !this.partCount) return;
    gl.useProgram(p.p); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(p.u.uViewProj, false, cam.viewProj); gl.uniform3fv(p.u.uCamPos, cam.eye);
    gl.uniform3fv(p.u.uRight, cam.right); gl.uniform3fv(p.u.uUp, cam.up);
    gl.uniform1f(p.u.uTime, state.t || 0); gl.uniform3fv(p.u.uFogColor, env.fogColor); gl.uniform1f(p.u.uFogDensity, env.fogDensity);
    gl.bindVertexArray(this.partVAO);
    // A: bayangan kontak (hanya main pass)
    if (pass === 0 && ranges[0][1] > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, ranges[0][0], ranges[0][1]); }
    // B: uap (premultiplied)
    if (ranges[1][1] > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, ranges[1][0], ranges[1][1]); }
    // C: bara + api (additive)
    if (ranges[2][1] > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, ranges[2][0], ranges[2][1]); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
  }

  _drawActors(env, cam, state, pass) {
    const gl = this.gl, p = this.prog.actor;
    const list = state.actors.filter(a => pass === 0 ? (a.main !== false) : (a.reflect !== false));
    // urut belakang → depan berdasarkan jarak ke kamera
    list.sort((a, b) => {
      const da = Math.hypot(a.pos[0] - cam.eye[0], a.pos[1] - cam.eye[1], a.pos[2] - cam.eye[2]);
      const db = Math.hypot(b.pos[0] - cam.eye[0], b.pos[1] - cam.eye[1], b.pos[2] - cam.eye[2]);
      return db - da;
    });
    gl.useProgram(p.p); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(p.u.uViewProj, false, cam.viewProj);
    gl.uniform3fv(p.u.uRight, cam.right); gl.uniform3fv(p.u.uUp, cam.up); gl.uniform3fv(p.u.uCamPos, cam.eye);
    gl.uniform1f(p.u.uTime, state.t || 0); gl.uniform3fv(p.u.uFogColor, env.fogColor); gl.uniform1f(p.u.uFogDensity, env.fogDensity * 0.85);
    gl.uniform1f(p.u.uFlash, env.flash);
    gl.uniform1i(p.u.uTex, 0);
    gl.bindVertexArray(this.actorVAO);
    for (const a of list) {
      const rim = a.rim || {};
      gl.uniform3fv(p.u.uPos, a.pos); gl.uniform1f(p.u.uScale, a.scale || 2.1);
      gl.uniform3fv(p.u.uTint, a.tint || [1, 1, 1]);
      gl.uniform3fv(p.u.uRimColor, rim.color || V.lerp([1.0, 0.55, 0.26], [1.0, 0.30, 0.10], env.realm));
      gl.uniform2fv(p.u.uRimVec, rim.vec || [-0.65, 0.55]);
      gl.uniform1f(p.u.uRimStrength, rim.strength ?? 1.25);
      gl.uniform3fv(p.u.uSSSColor, rim.sss || V.lerp([1.0, 0.48, 0.22], [1.0, 0.28, 0.08], env.realm));
      gl.uniform3fv(p.u.uEmberColor, rim.ember || V.lerp([0.10, 0.16, 0.30], [0.55, 0.16, 0.05], env.realm));
      gl.uniform1f(p.u.uLightMul, a.lightMul ?? (state.actorLightMul ?? 1.12));
      gl.uniform1f(p.u.uOpacity, a.opacity ?? 1.0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.actorTex[Math.min(a._ti, this.maxActors - 1)]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
  }

  _drawShadow(env, state) {
    const gl = this.gl, p = this.prog.depth;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFBO); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.colorMask(false, false, false, false);
    gl.clearDepth(1.0); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uLightVP, false, this.lightVP);
    for (const o of this.scene) {
      if (!o.cast || o.mat === MAT.GROUND) continue;
      const g = this.meshes[o.mesh]; gl.uniformMatrix4fv(p.u.uModel, false, this._model(o));
      gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null); gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  render(state) {
    const gl = this.gl, W = RW, H = RH, t = state.t || 0;
    const env = this._env(state);
    // kamera
    const cam = state.camera;
    const view = m4.lookAt(cam.eye, cam.target, [0, 1, 0]);
    const proj = m4.persp((cam.fov || 45) * DEG, W / H, 0.08, 140);
    const viewProj = m4.mul(proj, view);
    const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]], fwd = [-view[2], -view[6], -view[10]];
    const tanHalf = Math.tan((cam.fov || 45) * DEG / 2);
    const camMain = { eye: cam.eye.slice(), view, viewProj, right, up, fwd, tanHalf };
    const reflM = m4.scale(1, -1, 1);
    const viewR = m4.mul(view, reflM), viewProjR = m4.mul(proj, viewR);
    const mir = v => [v[0], -v[1], v[2]];
    const camRefl = { eye: [cam.eye[0], -cam.eye[1], cam.eye[2]], view: viewR, viewProj: viewProjR, right: mir(right), up: mir(up), fwd: mir(fwd), tanHalf };
    // light VP untuk bayangan directional
    const lc = [0, 1.1, -1.2];
    const lp = [lc[0] + env.sunDirV[0] * 24, lc[1] + env.sunDirV[1] * 24, lc[2] + env.sunDirV[2] * 24];
    const lView = m4.lookAt(lp, lc, Math.abs(env.sunDirV[1]) > 0.95 ? [0, 0, -1] : [0, 1, 0]);
    this.lightVP = m4.mul(m4.ortho(-9.5, 9.5, -9.5, 9.5, 1, 55), lView);
    env._camPos = camMain.eye;

    // 0. rig → tekstur
    this._uploadActors(state);
    // 1. shadow map
    this._drawShadow(env, state);
    // 2. planar reflection (kamera dicerminkan terhadap y=0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.refl.fbo); gl.viewport(0, 0, 540, 960);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.clearColor(0, 0, 0, 1); gl.clearDepth(1.0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this._drawSky(env, camRefl, state);
    this._drawWorld(env, camRefl, state, 1);
    gl.enable(gl.DEPTH_TEST);
    this._drawActors(env, camRefl, state, 1);
    this._drawParticles(env, camRefl, state, 1);
    // 3. main pass MRT
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO.fbo); gl.viewport(0, 0, W, H);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]);
    gl.clearBufferfv(gl.DEPTH, 0, new Float32Array([1.0]));
    // sky hanya menulis color0
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
    this._drawSky(env, camMain, state);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    this._drawWorld(env, camMain, state, 0);
    gl.enable(gl.DEPTH_TEST);
    // partikel: bayangan kontak dulu, lalu aktor, lalu uap/api
    this._buildParticles(state);
    // gambar bayangan kontak saja (grup 0)
    if (this.partRanges[0][1] > 0) {
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
      const full = this.partRanges; this.partRanges = [full[0], [0, 0], [0, 0]]; this._drawParticles(env, camMain, state, 0); this.partRanges = full;
    }
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
    this._drawActors(env, camMain, state, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    // uap & aditif
    {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO.fbo); gl.viewport(0, 0, W, H);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
      const full = this.partRanges; this.partRanges = [[0, 0], full[1], full[2]]; this._drawParticles(env, camMain, state, 0); this.partRanges = full;
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    }

    // 4. SSAO (setengah resolusi) + blur
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoFBO.fbo); gl.viewport(0, 0, 540, 960); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    let p = this.prog.ssao; gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.tex1); gl.uniform1i(p.u.uG, 0);
    gl.uniformMatrix4fv(p.u.uProj, false, proj); gl.uniform1f(p.u.uTanHalf, tanHalf); gl.uniform1f(p.u.uAspect, W / H);
    gl.uniform1f(p.u.uRadius, 0.42); gl.uniform1f(p.u.uBias, 0.035); gl.uniform1f(p.u.uPower, 1.65);
    gl.uniform3fv(p.u.uKernel, this.ssaoKernel);
    drawFullscreen(gl, this.fsVAO);
    // blur SSAO
    p = this.prog.blur; gl.useProgram(p.p); gl.uniform1i(p.u.uTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoBlurFBO.fbo); gl.viewport(0, 0, 540, 960);
    gl.bindTexture(gl.TEXTURE_2D, this.ssaoFBO.tex); gl.uniform2f(p.u.uDir, 1.2 / 540, 0);
    drawFullscreen(gl, this.fsVAO);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ssaoFBO.fbo); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, this.ssaoBlurFBO.tex); gl.uniform2f(p.u.uDir, 0, 1.2 / 960);
    drawFullscreen(gl, this.fsVAO);

    // 5. BLOOM: ekstrak ambang HDR → blur 1/4 → downsample 1/8 → blur
    const sceneTex = this.sceneFBO.tex;
    let e = this.prog.extract; gl.useProgram(e.p); gl.uniform1i(e.u.uScene, 0); gl.uniform2f(e.u.uTexel, 1 / W, 1 / H);
    const bt = state.bloomThreshold ?? 1.05, bk = state.bloomKnee ?? 0.5, bs = state.bloomStrength ?? 0.68;
    gl.uniform1f(e.u.uThreshold, bt); gl.uniform1f(e.u.uKnee, bk);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.qA.fbo); gl.viewport(0, 0, 270, 480); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex); drawFullscreen(gl, this.fsVAO);
    const blurPass = (src, dst, w, h, dx, dy) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.viewport(0, 0, w, h);
      gl.useProgram(p.p); gl.uniform1i(p.u.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(p.u.uDir, dx / w, dy / h); drawFullscreen(gl, this.fsVAO);
    };
    for (let i = 0; i < 2; i++) { blurPass(this.qA, this.qB, 270, 480, 1.0, 0); blurPass(this.qB, this.qA, 270, 480, 0, 1.0); }
    // downsample ke 1/8
    gl.useProgram(this.prog.copy.p); gl.uniform1i(this.prog.copy.u.uTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.eA.fbo); gl.viewport(0, 0, 135, 240); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.qA.tex); drawFullscreen(gl, this.fsVAO);
    for (let i = 0; i < 2; i++) { blurPass(this.eA, this.eB, 135, 240, 1.0, 0); blurPass(this.eB, this.eA, 135, 240, 0, 1.0); }

    // 6. FINAL COMPOSITE → kanvas (ACES + sRGB + vignette + grain)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const f = this.prog.final; gl.useProgram(f.p);
    const binds = [[0, sceneTex], [1, this.qA.tex], [2, this.eA.tex], [3, this.ssaoFBO.tex], [4, this.sceneFBO.tex1], [5, this.sceneFBO.tex2], [6, this.refl.tex]];
    for (const [unit, tex] of binds) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
    gl.uniform1i(f.u.uScene, 0); gl.uniform1i(f.u.uBloomA, 1); gl.uniform1i(f.u.uBloomB, 2); gl.uniform1i(f.u.uSSAO, 3); gl.uniform1i(f.u.uG, 4); gl.uniform1i(f.u.uAux, 5); gl.uniform1i(f.u.uRefl, 6);
    gl.uniform1f(f.u.uExposure, state.exposure ?? 1.05); gl.uniform1f(f.u.uBloomStrength, bs); gl.uniform1f(f.u.uAOStrength, state.aoStrength ?? 0.85);
    gl.uniform1f(f.u.uTime, t); gl.uniform1i(f.u.uDebug, state.debug || 0);
    drawFullscreen(gl, this.fsVAO);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
