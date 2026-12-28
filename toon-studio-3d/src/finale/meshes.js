// src/finale/meshes.js — geometri primitif (box, plane, cylinder, sphere) untuk dunia 3D "JAMU LEVEL 5"
function pack(pos, norm, uv, idx) {
  const v = new Float32Array(pos.length * 8);
  for (let i = 0; i < pos.length / 3; i++) {
    v.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], norm[i * 3], norm[i * 3 + 1], norm[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 8);
  }
  return { vertices: v, indices: new Uint16Array(idx) };
}

function boxData() {
  const P = [], N = [], U = [], I = [];
  const faces = [
    { n: [0, 0, 1], v: [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]] },
    { n: [0, 0, -1], v: [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]] },
    { n: [1, 0, 0], v: [[.5, -.5, .5], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5]] },
    { n: [-1, 0, 0], v: [[-.5, -.5, -.5], [-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5]] },
    { n: [0, 1, 0], v: [[-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5], [-.5, .5, -.5]] },
    { n: [0, -1, 0], v: [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5], [-.5, -.5, .5]] },
  ];
  const uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    f.v.forEach((p, i) => { P.push(...p); N.push(...f.n); U.push(...uvs[i]); });
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return pack(P, N, U, I);
}

function planeData() {
  return pack([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 1, 1, 1, 0, 0, 0], [0, 1, 2, 0, 2, 3]);
}

function cylinderData(seg = 28) {
  const P = [], N = [], U = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    P.push(c * .5, -.5, s * .5, c * .5, .5, s * .5); N.push(c, 0, s, c, 0, s); U.push(i / seg, 1, i / seg, 0);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  // caps
  for (const y of [-.5, .5]) {
    const base = P.length / 3, ny = y > 0 ? 1 : -1;
    P.push(0, y, 0); N.push(0, ny, 0); U.push(.5, .5);
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; P.push(Math.cos(a) * .5, y, Math.sin(a) * .5); N.push(0, ny, 0); U.push(Math.cos(a) * .5 + .5, Math.sin(a) * .5 + .5); }
    for (let i = 0; i < seg; i++) I.push(base, base + 1 + i, base + 2 + i);
  }
  return pack(P, N, U, I);
}

function sphereData(lat = 18, lon = 28) {
  const P = [], N = [], U = [], I = [];
  for (let y = 0; y <= lat; y++) {
    const v = y / lat, phi = v * Math.PI, sy = Math.cos(phi), r = Math.sin(phi);
    for (let x = 0; x <= lon; x++) {
      const u = x / lon, a = u * Math.PI * 2, nx = Math.cos(a) * r, nz = Math.sin(a) * r;
      P.push(nx * .5, sy * .5, nz * .5); N.push(nx, sy, nz); U.push(u, 1 - v);
    }
  }
  for (let y = 0; y < lat; y++) for (let x = 0; x < lon; x++) {
    const a = y * (lon + 1) + x, b = a + lon + 1;
    I.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return pack(P, N, U, I);
}

export function createMeshes(gl) {
  const defs = { box: boxData(), plane: planeData(), cyl: cylinderData(), sphere: sphereData() };
  const out = {};
  for (const [name, d] of Object.entries(defs)) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    out[name] = { vao, count: d.indices.length };
  }
  return out;
}
