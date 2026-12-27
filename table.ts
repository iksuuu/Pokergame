import * as T from "three";
import type { Game } from "./types";

export const layouts: Record<number, number[][]> = {
  2: [
    [50, 87],
    [50, 10],
  ],
  3: [
    [50, 87],
    [22, 20],
    [78, 20],
  ],
  4: [
    [50, 87],
    [9, 49],
    [50, 10],
    [91, 49],
  ],
  5: [
    [50, 87],
    [8, 49],
    [32, 11],
    [68, 11],
    [92, 49],
  ],
  6: [
    [50, 87],
    [8, 49],
    [26, 13],
    [50, 9],
    [74, 13],
    [92, 49],
  ],
};
export const seats = (n: number, mobile: boolean) =>
  layouts[n].map(([x, y]) => [
    mobile ? 50 + (x - 50) * 0.84 : x,
    mobile && y === 49 ? 32 : y,
  ]);
const gold = 0xc79954;
function texture(
  w: number,
  h: number,
  paint: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const felt = texture(2048, 1024, (c) => {
  const gradient = c.createRadialGradient(1024, 432, 10, 1024, 512, 1100);
  gradient.addColorStop(0, "#197967");
  gradient.addColorStop(0.7, "#0b564d");
  gradient.addColorStop(1, "#063d36");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 2048, 1024);
  const pixels = c.getImageData(0, 0, 2048, 1024);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 23;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
});
function chipTexture(color: string) {
  return texture(128, 128, (c) => {
    c.translate(64, 64);
    c.fillStyle = color;
    c.fillRect(-64, -64, 128, 128);
    c.fillStyle = "#ffefd2";
    for (let i = 0; i < 8; i++) {
      c.fillRect(-9, 44, 18, 22);
      c.rotate(Math.PI / 4);
    }
    c.strokeStyle = "#ffedae";
    c.lineWidth = 3;
    for (const r of [36, 43]) {
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.stroke();
    }
    c.font = "bold 54px serif";
    c.textAlign = "center";
    c.fillText("♠", 0, 17);
  });
}
export function table(el: HTMLElement) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  el.prepend(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000);
  camera.position.z = 2000;
  const key = new T.DirectionalLight(0xfff3df, 2.3);
  key.position.set(-3, 6, 6);
  scene.add(key, new T.HemisphereLight(0xfffaff, 0x646885, 1.5));
  const desk = new T.Group(),
    chips = new T.Group();
  scene.add(desk, chips);
  const colors = ["#d04539", "#1561b9", "#eba52e", "#16212a"];
  const materials = colors.map((color) => {
    const side = new T.MeshStandardMaterial({ color }),
      top = new T.MeshBasicMaterial({ map: chipTexture(color) });
    return [side, top, top];
  });
  const coin = new T.CylinderGeometry(1, 1, 0.28, 32);
  const line = new T.CylinderGeometry(1.01, 1.01, 0.04, 32);
  const seam = new T.MeshBasicMaterial({ color: 0x160f12 });
  let w = 0,
    h = 0;
  function resize() {
    w = el.clientWidth;
    h = el.clientHeight;
    renderer.setSize(w, h);
    Object.assign(camera, {
      left: -w / 2,
      right: w / 2,
      top: h / 2,
      bottom: -h / 2,
    });
    camera.updateProjectionMatrix();
    for (const o of desk.children as T.Mesh[]) {
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    }
    desk.clear();
    const mobile = w < 680,
      tilt = mobile ? 0.34 : 0.63,
      cos = Math.cos(tilt);
    desk.rotation.x = -tilt;
    const rx = w * (mobile ? 0.467 : 0.449),
      ry = (h * (mobile ? 0.399 : 0.39)) / cos;
    const scale = Math.min(rx / 420, ry / 300, 1.25);
    function path(inset: number) {
      const shape = new T.Shape();
      const x = rx - inset * scale,
        y = ry - inset * scale;
      for (let i = 0; i < 200; i++) {
        const a = (i / 200) * Math.PI * 2,
          power = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.83);
        const u = x * power(Math.cos(a)),
          v = y * power(Math.sin(a));
        i ? shape.lineTo(u, v) : shape.moveTo(u, v);
      }
      return shape;
    }
    function layer(
      inset: number,
      z: number,
      depth: number,
      bevel: number,
      color: number,
      metalness = 0,
    ) {
      const outline = path(inset);
      const inside = path(42).getPoints().reverse();
      outline.holes.push(new T.Path(inside));
      const geo = new T.ExtrudeGeometry(outline, {
        depth: depth * scale,
        bevelThickness: bevel * scale,
        bevelSize: bevel * scale,
        bevelSegments: 8,
      });
      const mesh = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color, metalness, roughness: 0.48 }),
      );
      mesh.position.z = z * scale;
      desk.add(mesh);
    }
    layer(6, -41, 21, 5, 0x141519);
    layer(5, -25, 3, 3, gold, 0.52);
    layer(12, -17, 9, 12, 0x252229);
    layer(21, -10, 10, 5, gold, 0.45);
    layer(23, -8, 10, 4, 0x342c29);
    layer(29, -6, 8, 5, 0x171719);
    layer(33, -4, 10, 2, gold, 0.4);
    const geo = new T.ShapeGeometry(path(34)),
      pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++)
      geo.attributes.uv.setXY(
        i,
        pos.getX(i) / rx / 2 + 0.5,
        pos.getY(i) / ry / 2 + 0.5,
      );
    const surface = new T.Mesh(geo, new T.MeshBasicMaterial({ map: felt }));
    surface.position.z = 9 * scale;
    desk.add(surface);
    for (const inset of [36, 39, 69, 72]) {
      const points = path(inset)
        .getPoints()
        .map((p) => new T.Vector3(p.x, p.y, 9 * scale + 1));
      const ring = new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points, true),
          260,
          inset === 69 ? 0.8 : 0.45,
          5,
          true,
        ),
        new T.MeshBasicMaterial({
          color: 0xf5df9a,
          transparent: true,
          opacity: inset === 69 ? 0.48 : 0.23,
        }),
      );
      desk.add(ring);
    }
  }
  let frame = 0;
  return (g: Game, id: number, animate = true) => {
    if (el.clientWidth !== w || el.clientHeight !== h) resize();
    chips.clear();
    const mobile = w < 680,
      layout = seats(g.players.length, mobile);
    function stack(x: number, y: number, n: number, color: number, r: number) {
      const pile = new T.Group();
      pile.position.set(w * (x / 100 - 0.5), h * (0.5 - y / 100), 80);
      pile.rotation.x = 0.74;
      pile.scale.setScalar(r);
      chips.add(pile);
      for (let j = 0; j < n; j++) {
        const disk = new T.Mesh(coin, materials[color]),
          edge = new T.Mesh(line, seam);
        disk.position.y = j * 0.28;
        disk.rotation.y = j * 0.45;
        edge.position.y = j * 0.28 - 0.13;
        pile.add(disk, edge);
      }
    }
    const r = Math.min(w / 82, h / 48, 16) * (mobile ? 1.8 : 1);
    const y = mobile ? 42 : 34;
    if (g.pot && !g.done) {
      stack(50 - (r * 175) / w, y, 2, 1, r);
      stack(50, y, Math.min(8, 3 + Math.floor(g.pot / 100)), 0, r);
      stack(50 + (r * 160) / w, y + 0.6, 2, 2, r);
    }
    layout.forEach(([x, y], i) => {
      const p = g.players[(i + id) % layout.length];
      if (p.bet && !p.folded) {
        const [u, v] = betPosition(x, y, mobile);
        stack(
          u,
          v,
          Math.min(6, Math.ceil(p.bet / 10)),
          p.bet >= 50 ? 0 : 1,
          r * 0.82,
        );
      }
    });
    cancelAnimationFrame(frame);
    const start = performance.now();
    function draw() {
      const t =
        animate && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? Math.min(1, (performance.now() - start) / 270)
          : 1;
      chips.position.y = 18 * (1 - t) ** 3;
      renderer.render(scene, camera);
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    draw();
  };
}
export function betPosition(x: number, y: number, mobile: boolean) {
  if (x === 50 && y < 20) return [mobile ? 34 : 40, mobile ? 24 : 29];
  if (y > 80) return [mobile ? 18 : 35, 72];
  if (y === 49 || y === 32) return [x < 50 ? 21 : 79, mobile ? 39 : 51];
  return [50 + (x - 50) * 0.93, mobile ? 23 : 27];
}
