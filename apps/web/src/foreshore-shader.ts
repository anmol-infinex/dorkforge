const vertexSource = `
  attribute vec2 point;
  void main() { gl_Position = vec4(point, 0.0, 1.0); }
`;

const fragmentSource = `
  precision mediump float;
  uniform vec2 size;
  uniform float clock;
  float noise(vec2 point) {
    vec2 cell = floor(point);
    vec2 amount = smoothstep(0.0, 1.0, fract(point));
    vec4 corners = fract(sin(vec4(dot(cell, vec2(27.1, 71.9)), dot(cell + vec2(1., 0.), vec2(27.1, 71.9)),
                                  dot(cell + vec2(0., 1.), vec2(27.1, 71.9)), dot(cell + vec2(1.), vec2(27.1, 71.9)))) * 4375.3);
    return mix(mix(corners.x, corners.y, amount.x), mix(corners.z, corners.w, amount.x), amount.y);
  }
  void main() {
    vec2 screen = gl_FragCoord.xy / size;
    vec2 uv = screen - 0.5;
    uv.x *= size.x / size.y;
    float core = 0.0;
    float halo = 0.0;
    for (int i = 0; i < 3; i++) {
      float layer = float(i);
      float path = sin(uv.x * (2.7 + layer * .4) + clock * .25 + layer) * .19;
      path += (noise(vec2(uv.x * 7. + clock * .15, layer * 17.)) - .5) * .15;
      path += (noise(vec2(uv.x * 32. - clock * .1, layer + 12.)) - .5) * .025;
      float dist = abs(uv.y - path - (layer - 1.) * .16);
      core += exp(-dist * 380.) * (.5 + layer * .12);
      halo += exp(-dist * 21.) * .21;
    }
    float edge = smoothstep(0.0, .28, screen.y) * smoothstep(0.0, .34, 1. - screen.y);
    float side = .63 + .37 * abs(2. * screen.x - 1.);
    vec3 color = vec3(.12, .57, .8) * halo + vec3(.32, .76, .96) * core;
    gl_FragColor = vec4(color * edge * side, clamp((.54 * core + halo) * edge, 0., .8));
  }
`;

export function mountForeshoreShader(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: false,
  });
  if (!gl) return;
  const context = gl;
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  if (!vertex || !fragment || !program || !buffer) return;
  gl.shaderSource(vertex, vertexSource);
  gl.shaderSource(fragment, fragmentSource);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  if (
    !gl.getShaderParameter(vertex, gl.COMPILE_STATUS) ||
    !gl.getShaderParameter(fragment, gl.COMPILE_STATUS)
  )
    return;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const point = gl.getAttribLocation(program, 'point');
  const size = gl.getUniformLocation(program, 'size');
  const clock = gl.getUniformLocation(program, 'clock');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);

  let visible = false;
  let paused = true;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  function draw() {
    context.uniform2f(size, canvas.width, canvas.height);
    context.uniform1f(clock, elapsed);
    context.drawArrays(context.TRIANGLES, 0, 3);
  }
  function resize() {
    const scale = Math.min(
      1,
      960 / Math.max(canvas.clientWidth, canvas.clientHeight, 1),
    );
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    context.viewport(0, 0, canvas.width, canvas.height);
    draw();
  }
  function tick(now: number) {
    if (previous === 0 || now - previous >= 32) {
      if (previous) elapsed += Math.min(0.08, (now - previous) / 1000);
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (!paused && visible && !document.hidden && !context.isContextLost())
      frame = requestAnimationFrame(tick);
  }
  resize();
  canvas.dataset.shader = 'ready';
  canvas.addEventListener('webglcontextlost', () => {
    canvas.removeAttribute('data-shader');
    sync();
  });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  return (value: boolean) => {
    paused = value;
    sync();
  };
}
