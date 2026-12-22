// What a frame of the hall costs, on the machine's own GPU: node tools/shot.mjs <out> x='view=hd&mode=candles&n=12' --eval @tools/gpu_frame.js
// (median GPU ms by the driver's timer, median JavaScript ms, triangles and draw calls a frame). Close other 3D programs first.
(async () => {
  const c = [...document.querySelectorAll('#scenehd, #scene3d')].find(e => !e.hidden), gl = c.getContext('webgl2'), x = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!x) return 'no GPU timer';
  let calls = 0, tris = 0; const G = [], J = [], T = [], C = [], rest = ms => new Promise(ok => __real(ok, ms));
  for (const [f, i, m] of [['drawElements', 1, 0], ['drawArrays', 2, 0], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3]]) { const was = gl[f].bind(gl); gl[f] = (...a) => { calls++; if (a[0] === gl.TRIANGLES) tris += a[i] / 3 * (m ? a[m] : 1); return was(...a); }; }
  const end = __now() + 14000;
  while (G.length < 60 && __now() < end) {
    calls = tris = 0; const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); const a = __now(); await __play(16); const js = __now() - a; gl.endQuery(x.TIME_ELAPSED_EXT); gl.flush();
    if (!calls) continue; // no frame of the hall fell in these 16 ms
    while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await rest(1);
    if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { G.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); J.push(js); T.push(tris); C.push(calls); }
  }
  const m = a => (a.sort((p, q) => p - q), a[a.length >> 1]), d = gl.getExtension('WEBGL_debug_renderer_info');
  return `gpu ${m(G).toFixed(2)} ms, js ${m(J).toFixed(2)} ms, ${Math.round(m(T) / 1000)}k triangles, ${m(C)} calls, ${G.length} frames, ${c.width}x${c.height}, ${c.id}, ${gl.getParameter(d.UNMASKED_RENDERER_WEBGL).slice(0, 60)}`;
})()
