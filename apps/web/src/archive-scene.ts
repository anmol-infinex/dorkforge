import { Box, Camera, Mesh, Program, Renderer, Transform } from 'ogl';

const vertex = `
attribute vec3 position, normal;
uniform mat4 modelViewMatrix, projectionMatrix;
varying vec3 objectPoint, surface;
void main(){
  objectPoint=position; surface=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const fragment = `
precision highp float;
varying vec3 objectPoint,surface;
uniform vec3 tint;
uniform float layer,clock,brightness;
float line(float x,float width){return 1.-smoothstep(width,width+.013,abs(x));}
void main(){
  vec2 p=objectPoint.xz;
  float edge=max(abs(p.x),abs(p.y));
  float rim=line(edge-.485,.003);
  vec3 base=mix(vec3(.035,.045,.105),tint*.23,.7);
  if(surface.y>.9){
    vec2 cell=abs(fract((p+.5)*16.)-.5);
    float grid=1.-smoothstep(.003,.041,min(cell.x,cell.y));
    float wave=length((p-vec2(.09,-.07))*vec2(1.,1.2))+.036*sin(p.x*17.+layer)+.034*cos(p.y*20.);
    float contour=line(fract(wave*12.)-.5,.025)*(1.-smoothstep(.26,.51,wave));
    float inner=line(edge-.448,.002);
    float sweep=exp(-70.*abs(p.x-.34*sin(clock*.6+layer)));
    vec3 color=base+tint*(.14*grid+.75*rim+.45*inner+.87*contour+.21*sweep);
    gl_FragColor=vec4(color*brightness,1.);
  } else {
    float stripe=line(objectPoint.y-.18,.056);
    float contacts=step(.48,fract((p.x+p.y)*24.))*step(abs(objectPoint.y),.23);
    gl_FragColor=vec4((base*.55+tint*(.63*stripe+.24*contacts+.14*surface.z))*brightness,1.);
  }
}`;

export function mountArchive(viewport: HTMLElement) {
  const canvas = viewport.querySelector('canvas')!;
  const renderer = new Renderer({
    canvas,
    alpha: true,
    antialias: true,
    dpr: Math.min(devicePixelRatio, 1.6),
  });
  const gl = renderer.gl;
  const camera = new Camera(gl, { fov: 33 });
  const scene = new Transform(),
    stack = new Transform();
  stack.setParent(scene);
  const geometry = new Box(gl);
  const hues = [
    [0.07, 0.34, 1],
    [0.05, 0.65, 1],
    [0.04, 0.9, 0.57],
    [0.24, 1, 0.42],
  ];
  const plates = hues.map((tint, index) => {
    const program = new Program(gl, {
      vertex,
      fragment,
      uniforms: {
        tint: { value: tint },
        layer: { value: index },
        brightness: { value: 1 },
        clock: { value: 0 },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });
    mesh.setParent(stack);
    mesh.scale.set(2.65, 0.12, 2.65);
    return mesh;
  });
  let visible = false,
    frame = 0,
    previous = 0,
    time = 0,
    lost = false;
  const paused = () => document.documentElement.dataset.motion === 'paused';
  function draw() {
    const { top, height } = viewport.getBoundingClientRect();
    const progress = paused()
      ? 0.45
      : Math.max(0, Math.min(1, (innerHeight - top) / (innerHeight + height)));
    stack.rotation.y = 0.35 + progress * 0.9 + 0.06 * Math.sin(time * 0.25);
    plates.forEach((plate, i) => {
      plate.position.y = (i - 1.5) * (0.24 + progress * 0.32);
      plate.rotation.y = (i - 1.5) * (0.035 + progress * 0.085);
      plate.program.uniforms.clock.value = time;
    });
    camera.position.set(2.7, 3.4, 5.3);
    camera.lookAt([0, 0, 0]);
    renderer.render({ scene, camera });
  }
  function tick(now: number) {
    frame = 0;
    if (!visible || document.hidden || lost) return;
    if (now - previous >= 32) {
      time += Math.min((now - previous) / 1000, 0.05);
      previous = now;
      draw();
    }
    if (!paused()) frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (lost || !visible || document.hidden) return;
    previous = performance.now();
    draw();
    if (!paused()) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(() => {
    if (lost) return;
    const { width, height } = viewport.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.perspective({ aspect: width / height });
    draw();
    viewport.classList.add('has-scene');
  }).observe(viewport);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(viewport);
  const riskControls = document.getElementById('risk')!;
  const risks = ['low', 'medium', 'high', 'critical'];
  function highlightRisk() {
    const selected = riskControls.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    )?.dataset.risk;
    plates.forEach((plate, index) => {
      plate.program.uniforms.tint.value =
        selected === 'critical' && risks[index] === selected
          ? [1, 0.18, 0.24]
          : hues[index];
      plate.program.uniforms.brightness.value = selected
        ? selected === risks[index]
          ? 1.7
          : 0.37
        : 1;
    });
    sync();
  }
  new MutationObserver(highlightRisk).observe(riskControls, {
    attributes: true,
    subtree: true,
    attributeFilter: ['aria-pressed'],
  });
  highlightRisk();
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion'],
  });
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    cancelAnimationFrame(frame);
    viewport.classList.remove('has-scene');
  });
}
