import { Geometry, Mesh, Program, Renderer } from 'ogl';
import { gsap } from 'gsap';

// Thread rings around a trefoil. The local frame follows the knot's tangent.
function threadPoints() {
  const points: number[] = [];
  const point = (t: number, v: number) => {
    const c = Math.cos,
      s = Math.sin;
    const r = 0.49 + 0.22 * c(3 * t);
    const dx = -0.66 * s(3 * t) * c(2 * t) - 2 * r * s(2 * t);
    const dy = -0.66 * s(3 * t) * s(2 * t) + 2 * r * c(2 * t);
    const dz = 0.78 * c(3 * t);
    const h = Math.hypot(dx, dy),
      length = Math.hypot(h, dz);
    const u = 0.095 * c(v),
      w = 0.095 * s(v);
    return [
      r * c(2 * t) - (u * dy) / h - (w * dz * dx) / (length * h),
      r * s(2 * t) + (u * dx) / h - (w * dz * dy) / (length * h),
      0.26 * s(3 * t) + (w * h) / length,
    ];
  };
  for (let i = 0; i < 212; i++) {
    for (let j = 0; j < 28; j++) {
      points.push(
        ...point((i * Math.PI) / 106, (j * Math.PI) / 14),
        ...point((i * Math.PI) / 106, ((j + 1) * Math.PI) / 14),
      );
    }
  }
  return new Float32Array(points);
}

export function mountOrbit(canvas: HTMLCanvasElement, initialPause: boolean) {
  const renderer = new Renderer({
    canvas,
    alpha: true,
    antialias: true,
    dpr: Math.min(devicePixelRatio, 1.75),
  });
  const gl = renderer.gl;
  const geometry = new Geometry(gl, {
    position: { size: 3, data: threadPoints() },
  });
  const angle = { value: 0 };
  const program = new Program(gl, {
    vertex: `attribute vec3 position; uniform float turn; varying float depth;
      void main(){
        float a=0.48+turn; float b=0.48;
        vec3 p=position;
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        p.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.yz;
        depth=p.z; gl_Position=vec4(p.xy*1.14/(1.0-.19*p.z),-p.z,1.);
      }`,
    fragment: `precision mediump float; varying float depth;
      void main(){float k=smoothstep(-.50,.62,depth);
      gl_FragColor=vec4(mix(vec3(.05,.27,.29),vec3(.70,1.,.79),k),1.);}`,
    uniforms: { turn: angle },
  });
  const mesh = new Mesh(gl, { geometry, program, mode: gl.LINES });
  const draw = () => renderer.render({ scene: mesh });
  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    draw();
  };
  let paused = initialPause,
    visible = false;
  const spin = gsap.to(angle, {
    value: 2 * Math.PI,
    duration: 42,
    repeat: -1,
    ease: 'none',
    paused: true,
    onUpdate: draw,
  });
  const sync = () => spin.paused(paused || !visible || document.hidden);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  new ResizeObserver(resize).observe(canvas.parentElement!);
  document.addEventListener('visibilitychange', sync);
  resize();
  canvas.parentElement!.classList.add('rendered');
  canvas.addEventListener('webglcontextlost', () => {
    spin.kill();
    canvas.parentElement!.classList.remove('rendered');
  });
  return (value: boolean) => {
    paused = value;
    sync();
  };
}
