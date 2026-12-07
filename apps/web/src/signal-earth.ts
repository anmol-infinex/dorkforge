// Land mask derived from the public-domain Natural Earth 1:110m land polygons.
export async function mountEarth(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const mask = new Image();
  mask.src = '/assets/land-mask.png';
  await mask.decode();
  const texture = document.createElement('canvas');
  texture.width = mask.width;
  texture.height = mask.height;
  const sampler = texture.getContext('2d')!;
  sampler.drawImage(mask, 0, 0);
  const pixels = sampler.getImageData(0, 0, mask.width, mask.height).data;
  let seed = 17;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const dots: {
    x: number;
    y: number;
    z: number;
    size: number;
    color: string;
    beacon: number;
  }[] = [];
  const colors = [
    '#e89eff',
    '#d16bff',
    '#796ee4',
    '#ffbafa',
    '#a8edff',
    '#ff70d5',
  ];
  for (let i = 0; i < 40000; i++) {
    const y = random() * 2 - 1,
      longitude = random() * Math.PI * 2 - Math.PI;
    const u = Math.floor((longitude / (2 * Math.PI) + 0.5) * mask.width);
    const v = Math.floor((0.5 - Math.asin(y) / Math.PI) * mask.height);
    if (pixels[(v * mask.width + u) * 4] < 128) continue;
    const r = Math.sqrt(1 - y * y);
    dots.push({
      x: r * Math.sin(longitude),
      y,
      z: r * Math.cos(longitude),
      size: 0.95 + random() ** 3 * 1.95,
      color: colors[Math.floor(random() * colors.length)],
      beacon: random() < 0.011 ? 0.025 + random() * 0.19 : 0,
    });
  }
  const stars = Array.from({ length: 280 }, () => ({
    x: random() * 820,
    y: random() * 820,
    r: 0.3 + random() ** 4 * 1.7,
    phase: random() * 6.28,
  }));
  let time = 0,
    last = 0,
    frame = 0,
    paused = true,
    visible = false;
  const draw = () => {
    ctx.setTransform(canvas.width / 820, 0, 0, canvas.height / 820, 0, 0);
    ctx.clearRect(0, 0, 820, 820);
    for (const star of stars) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time + star.phase);
      ctx.fillStyle = star.r > 1.4 ? '#dda5ff' : '#84bfff';
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }
    ctx.globalAlpha = 1;
    const cx = 410,
      cy = 410,
      radius = 302;
    const halo = ctx.createRadialGradient(cx, cy, 292, cx, cy, 348);
    halo.addColorStop(0, '#67dff777');
    halo.addColorStop(0.18, '#6ec7ff79');
    halo.addColorStop(0.47, '#6a5cfa29');
    halo.addColorStop(1, '#43207b00');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 820, 820);
    const sea = ctx.createRadialGradient(360, 463, 92, cx, cy, radius);
    sea.addColorStop(0, '#08091e');
    sea.addColorStop(0.72, '#11122f');
    sea.addColorStop(0.94, '#213557');
    sea.addColorStop(0.986, '#4c8caa');
    sea.addColorStop(1, '#a9fffe');
    ctx.fillStyle = sea;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.fill();
    const longitude = 1.05 + time * 0.066,
      c = Math.cos(longitude),
      s = Math.sin(longitude);
    for (const dot of dots) {
      const horizontal = dot.x * c + dot.z * s,
        forward = dot.z * c - dot.x * s;
      const y = 0.965 * dot.y - 0.262 * forward,
        z = 0.262 * dot.y + 0.965 * forward;
      if (z < 0) continue;
      const x = cx + horizontal * radius,
        py = cy - y * radius;
      ctx.globalAlpha = 0.66 + 0.34 * z;
      ctx.fillStyle = dot.color;
      ctx.fillRect(x, py, dot.size, dot.size);
      if (dot.beacon) {
        const bx = x + horizontal * radius * dot.beacon,
          by = py - y * radius * dot.beacon;
        ctx.strokeStyle = dot.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Illustrated source routes share the planet's projection and horizon.
    const routes = [
      [-74, 41, -1, 51],
      [-74, 41, -47, -24],
      [-47, -24, 3, 48],
    ];
    for (const [fromLon, fromLat, toLon, toLat] of routes) {
      const project = (lon: number, lat: number) => {
        const phi = (lat * Math.PI) / 180,
          theta = (lon * Math.PI) / 180 + longitude;
        const forward = Math.cos(phi) * Math.cos(theta);
        return [
          cx + radius * Math.cos(phi) * Math.sin(theta),
          cy - radius * (0.965 * Math.sin(phi) - 0.262 * forward),
          0.262 * Math.sin(phi) + 0.965 * forward,
        ];
      };
      const a = project(fromLon, fromLat),
        b = project(toLon, toLat);
      if (Math.min(a[2], b[2]) < 0.08) continue;
      const mx = (a[0] + b[0]) / 2,
        my = (a[1] + b[1]) / 2 - 48;
      ctx.globalAlpha = 0.56;
      ctx.strokeStyle = '#9fc6ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(mx, my, b[0], b[1]);
      ctx.stroke();
      const t = (time * 0.17 + fromLat / 90) % 1,
        u = 1 - t;
      const px = u * u * a[0] + 2 * u * t * mx + t * t * b[0],
        py = u * u * a[1] + 2 * u * t * my + t * t * b[1];
      ctx.fillStyle = '#b9ffff';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  const tick = (now: number) => {
    frame = 0;
    if (paused || !visible || document.hidden) return;
    if (now - last >= 40) {
      time += Math.min((now - last) / 1000, 0.08);
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (!paused && visible && !document.hidden)
      frame = requestAnimationFrame(tick);
  };
  new ResizeObserver(() => {
    const size = Math.max(
      1,
      Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 1.65)),
    );
    canvas.width = canvas.height = size;
    draw();
    canvas.parentElement!.classList.add('rendered');
  }).observe(canvas);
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
