// 첫 방문(셰이더 저장 없음)의 컴파일 시간: 페이지에서 bench() 를 부른다
globalThis.bench = () => new Promise((ok) => {
  const gl = document.createElement('canvas').getContext('webgl2'); gl.getExtension('EXT_color_buffer_float');
  const ext = gl.getExtension('KHR_parallel_shader_compile'), nonce = Math.random().toString(36), t0 = performance.now(), out = [];
  const mk = (ty, s) => { const sh = gl.createShader(ty); gl.shaderSource(sh, s + '\n// ' + nonce); gl.compileShader(sh); return sh; };
  const ps = __src.map(([n, v, f]) => { const p = gl.createProgram(), fsh = mk(gl.FRAGMENT_SHADER, f); gl.attachShader(p, mk(gl.VERTEX_SHADER, v)); gl.attachShader(p, fsh); gl.linkProgram(p); return { n, p, fsh }; });
  const iv = setInterval(() => {
    for (const q of ps) if (!q.done && gl.getProgramParameter(q.p, ext.COMPLETION_STATUS_KHR)) { q.done = true; out.push([q.n, Math.round(performance.now() - t0), gl.getProgramParameter(q.p, gl.LINK_STATUS) ? 1 : gl.getShaderInfoLog(q.fsh)]); }
    if (ps.every((q) => q.done) || performance.now() - t0 > 24000) { clearInterval(iv); ok(JSON.stringify({ total: ps.length, done: out.length, last: out.slice(-9), left: ps.filter((q) => !q.done).map((q) => q.n) })); }
  }, 50);
});