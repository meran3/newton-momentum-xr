// تجربة الممر: المتزلج والساحب والميزان النابضي والكرة ولوحة القياس وعربة الأدوات وأدوات مشهد الأخطاء.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { FONT, makeLabel, wrapLines } from './textPanel.js';
import { loadStudents, makeHelmet, makePad, makeSkate, SKATE_H, Girl } from './people.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const fmt = (n, d = 1) => Number(n).toFixed(d);

// ---------- منحنى الحركة: يمر بأزمنة العلامات تماماً (هرميت رتيب) ----------
export function motionFromMarks(marks) {
  // marks: {5: t5, 10: t10, 15: t15} => x(t) يمر بـ (0,0) و(t,m) بسرعة ابتدائية صفر
  const P = [[0, 0], ...Object.entries(marks).map(([m, t]) => [Number(t), Number(m)])].sort((a, b) => a[0] - b[0]);
  const n = P.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  const m = [0];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2] + (d[n - 2] - (d[n - 3] ?? 0)) * 0.5); // السرعة عند 15 م تزداد كما في التسارع الثابت
  const T = P[n - 1][0];
  const x = (t) => {
    if (t <= 0) return 0;
    if (t >= T) return P[n - 1][1];
    let i = 0;
    while (t > P[i + 1][0]) i++;
    const h = P[i + 1][0] - P[i][0];
    const s = (t - P[i][0]) / h;
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
    return h00 * P[i][1] + h10 * h * m[i] + h01 * P[i + 1][1] + h11 * h * m[i + 1];
  };
  return { x, T, vEnd: m[n - 1] };
}

// ---------- سهم قوة ----------
function makeArrow(color, len = 0.6) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: false, transparent: true });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len - 0.12, 12), mat);
  shaft.rotation.z = -Math.PI / 2;
  shaft.position.x = (len - 0.12) / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 16), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = len - 0.06;
  g.add(shaft, head);
  g.traverse((o) => (o.renderOrder = 9));
  return g; // يشير نحو +x؛ يُدار بـ rotation.y
}

// ---------- لوحة القياس (ساعة الإيقاف وجدول الأزمنة) ----------
class DataBoard {
  constructor(w = 1.3, h = 0.82, px = 1300) {
    this.W = px;
    this.H = Math.round((px * h) / w);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.state = { mode: 'times', t: 0, running: false, force: null, rows: { light: {}, heavy: {} }, active: null };
    this.draw();
  }
  set(patch) {
    Object.assign(this.state, patch);
    this.draw();
  }
  draw() {
    const g = this.ctx, s = this.state;
    // الرسم مكتوب بمقاس 1300×820 ويُكبَّر إلى دقة اللوحة
    const k = this.W / 1300;
    g.setTransform(k, 0, 0, k, 0, 0);
    const W = 1300, H = this.H / k;
    g.fillStyle = '#0E1C2E';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#5fb3ff';
    g.lineWidth = 8;
    g.strokeRect(4, 4, W - 8, H - 8);
    g.direction = 'rtl';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    if (s.mode === 'momentum') return this.drawMomentum();
    g.fillStyle = '#9fb6cf';
    g.font = `700 46px ${FONT}`;
    g.fillText('لوحة القياس', W / 2, 52);
    // ساعة الإيقاف وقراءة الميزان
    g.fillStyle = '#132a45';
    g.fillRect(40, 92, W / 2 - 60, 160);
    g.fillRect(W / 2 + 20, 92, W / 2 - 60, 160);
    g.fillStyle = '#9fb6cf';
    g.font = `600 34px ${FONT}`;
    g.fillText('ساعة الإيقاف', W * 0.75, 122);
    g.fillText('قراءة الميزان النابضي', W * 0.25, 122);
    g.fillStyle = s.running ? '#ffd479' : '#ffffff';
    g.font = `700 84px ${FONT}`;
    g.direction = 'ltr';
    g.fillText(fmt(s.t, 1) + ' s', W * 0.75, 198);
    g.direction = 'rtl';
    g.fillStyle = '#ffffff';
    g.fillText(s.force == null ? '—' : `${s.force} نيوتن`, W * 0.25, 198);
    // جدول الأزمنة
    const top = 290, rowH = 82, cx = [W * 0.83, W * 0.5, W * 0.18];
    g.fillStyle = '#1f3a5c';
    g.fillRect(40, top, W - 80, rowH);
    g.fillStyle = '#ffd479';
    g.font = `700 38px ${FONT}`;
    g.fillText('العلامة', cx[0], top + rowH / 2);
    g.fillText('زمن المتزلج الأول (ث)', cx[1], top + rowH / 2);
    g.fillText('زمن المتزلج الأثقل (ث)', cx[2], top + rowH / 2);
    [5, 10, 15].forEach((m, i) => {
      const y = top + rowH * (i + 1);
      g.fillStyle = i % 2 ? '#14263d' : '#10203a';
      g.fillRect(40, y, W - 80, rowH);
      g.fillStyle = '#ffffff';
      g.font = `700 42px ${FONT}`;
      g.fillText(m + ' م', cx[0], y + rowH / 2);
      for (const [k, x] of [['light', cx[1]], ['heavy', cx[2]]]) {
        const v = s.rows[k][m];
        g.fillStyle = v == null ? '#5a6b80' : s.active === k ? '#ffd479' : '#ffffff';
        g.fillText(v == null ? '—' : fmt(v, 1), x, y + rowH / 2);
      }
    });
    this.tex.needsUpdate = true;
  }
  drawMomentum() {
    const g = this.ctx, W = 1300, s = this.state;
    g.fillStyle = '#9fb6cf';
    g.font = `700 46px ${FONT}`;
    g.fillText('حساب الزخم  ·  الزخم = الكتلة × السرعة', W / 2, 56);
    const B = CONFIG.CATCH;
    const lines = [
      ['قبل الالتقاط', '#ffd479'],
      [`الكرة: ${B.ballMass} كجم × ${B.ballSpeed} م/ث شرقاً = ${B.ballMass * B.ballSpeed} كجم.م/ث`, '#ffffff'],
      [`المتزلج: ${B.skaterMass} كجم × 0 = 0`, '#ffffff'],
      ['بعد الالتقاط', '#ffd479'],
      [`(${B.skaterMass} + ${B.ballMass}) كجم × ع = ${B.skaterMass + B.ballMass} × ع`, '#ffffff'],
      [s.solved ? `ع = ${B.ballMass * B.ballSpeed} ÷ ${B.skaterMass + B.ballMass} = ${fmt((B.ballMass * B.ballSpeed) / (B.skaterMass + B.ballMass), 1)} م/ث شرقاً` : 'ع = ؟', s.solved ? '#3ddc84' : '#ffffff'],
    ];
    let y = 128;
    for (const [t, c] of lines) {
      g.fillStyle = c;
      g.font = `${c === '#ffd479' ? 700 : 600} ${c === '#ffd479' ? 42 : 50}px ${FONT}`;
      g.textAlign = 'right';
      for (const l of wrapLines(g, t, W - 140)) {
        g.fillText(l, W - 70, y);
        y += 66;
      }
      y += c === '#ffd479' ? 0 : 6;
    }
    g.textAlign = 'center';
    this.tex.needsUpdate = true;
  }
}

// ---------- الأدوات ----------
function makeSpringScale() {
  const g = new THREE.Group(); // المحور على +x
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 16), std(0xf2b705, { roughness: 0.4 }));
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const scaleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.03), std(0xffffff, { roughness: 0.5 }));
  scaleStrip.position.y = 0.02;
  g.add(scaleStrip);
  for (let i = 0; i < 9; i++) {
    const tk = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.013, 0.016), std(0x222222));
    tk.position.set(-0.09 + i * 0.0225, 0.021, 0);
    g.add(tk);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8), std(0xc5cbd2, { metalness: 0.8, roughness: 0.3 }));
  rod.rotation.z = Math.PI / 2;
  rod.position.x = -0.18;
  g.add(rod);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 20, Math.PI * 1.4), rod.material);
  hook.position.x = -0.255;
  g.add(hook);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 24), rod.material);
  ring.position.x = 0.155;
  g.add(ring);
  return g;
}

function makeStopwatch() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 28), std(0x1f2937, { roughness: 0.4 }));
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.036, 28), new THREE.MeshBasicMaterial({ color: 0xcfe8d0 }));
  face.position.z = 0.011;
  g.add(face);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 10), std(0xc62828));
  btn.position.y = 0.055;
  g.add(btn);
  return g;
}

function makeTapeRoll() {
  const g = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.018, 12, 28), std(0x2b6cb0, { roughness: 0.5 }));
  roll.rotation.x = Math.PI / 2;
  roll.scale.z = 1.4;
  g.add(roll);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 20, 1, true), std(0xc9a27a, { side: THREE.DoubleSide }));
  g.add(core);
  g.position.y = 0.024;
  return g;
}

function makeMeterStick() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#E9C46A';
  x.fillRect(0, 0, 1024, 32);
  x.fillStyle = '#222';
  for (let i = 0; i <= 100; i++) x.fillRect(i * 10.24, 0, i % 10 ? 1.5 : 3, i % 10 ? 10 : 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.008, 0.03), [std(0xe9c46a), std(0xe9c46a), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), std(0xe9c46a), std(0xe9c46a), std(0xe9c46a)]);
  m.position.y = 0.004;
  return m;
}

function makeBag(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.42), std(color, { roughness: 0.85 }));
  body.position.y = 0.06;
  g.add(body);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.18), std(new THREE.Color(color).multiplyScalar(0.75).getHex(), { roughness: 0.85 }));
  pocket.position.set(0, 0.13, 0.08);
  g.add(pocket);
  for (const x of [-0.08, 0.08]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), std(0x1f2937));
    strap.rotation.x = -Math.PI / 2;
    strap.position.set(x, 0.12, -0.08);
    g.add(strap);
  }
  return g;
}

function makeBall(r) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#B23A2E';
  x.fillRect(0, 0, 256, 128);
  x.strokeStyle = '#1f2937';
  x.lineWidth = 8;
  for (const yy of [42, 86]) {
    x.beginPath();
    x.moveTo(0, yy);
    x.lineTo(256, yy);
    x.stroke();
  }
  x.beginPath();
  x.moveTo(128, 0);
  x.lineTo(128, 128);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }));
}

/** عربة الأدوات: كل أداة مجموعة قابلة للنقر باسمها */
function makeCart(env) {
  const g = new THREE.Group();
  const top = 0.82;
  const frame = env.M.frame;
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.5), std(0x46515a, { roughness: 0.5 }));
  shelf.position.y = top;
  g.add(shelf);
  const low = shelf.clone();
  low.position.y = 0.22;
  g.add(low);
  for (const [x, z] of [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, top - 0.06, 8), frame);
    leg.position.set(x, top / 2 + 0.03, z);
    g.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), std(0x222222));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.03, z);
    g.add(wheel);
  }
  const tools = {};
  const put = (key, obj, x, z, ry = 0, y = top + 0.015) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = ry;
    holder.add(obj);
    // صندوق نقر غير مرئي يسهّل الإشارة بالشعاع
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()).addScalar(0.04);
    const c = box.getCenter(new THREE.Vector3());
    const hit = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(c);
    holder.add(hit);
    g.add(holder);
    tools[key] = holder;
  };
  const safety = new THREE.Group();
  const h = makeHelmet(0.12);
  h.position.set(0, 0.0, 0);
  safety.add(h);
  for (const [x, z, pad] of [[0.16, 0.05, makePad(0.1, 0.042)], [0.16, -0.07, makePad(0.1, 0.042)], [-0.15, 0.06, makePad(0.12, 0.05)], [-0.15, -0.08, makePad(0.12, 0.05)]]) {
    pad.rotation.z = Math.PI / 2;
    pad.position.set(x, 0.045, z);
    safety.add(pad);
  }
  put('safety', safety, 0.2, 0.04, 0.3);
  const sc = makeSpringScale();
  sc.position.y = 0.025;
  put('scale', sc, -0.18, -0.16, 0.2);
  const sw = makeStopwatch();
  sw.rotation.x = -Math.PI / 2;
  sw.position.y = 0.012;
  put('watch', sw, 0.36, -0.17);
  const skates = new THREE.Group();
  const s1 = makeSkate();
  const s2 = makeSkate();
  s1.position.x = -0.06;
  s2.position.x = 0.06;
  skates.add(s1, s2);
  put('skates', skates, -0.3, 0.1, 0.1);
  put('tape', makeTapeRoll(), 0.05, -0.17);
  put('stick', makeMeterStick(), 0, 0.2, 0, 0.215); // العصا المترية على الرف السفلي لطولها
  return { group: g, tools };
}

export class LaneRig {
  constructor(scene, env) {
    this.scene = scene;
    this.env = env;
    this.root = new THREE.Group();
    scene.add(this.root);
    const L = env.LANE;
    this.L = L;
    this.x = env.markX;
    this.t = 0;
    this.flags = {};
    this.listeners = [];

    // لوحة القياس معلقة من السقف فوق المسار، تواجه المتعلم عند خط البداية
    const p = CONFIG.DATA_BOARD;
    this.data = new DataBoard(p.w, p.h, 1600);
    const stand = new THREE.Group();
    stand.position.set(p.x, p.y, p.z);
    const back = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.08, p.h + 0.08, 0.05), env.M.dark);
    back.position.z = -0.03;
    stand.add(back, this.data.mesh);
    for (const sx of [-0.7, 0.7]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, env.CORR.h - p.y - p.h / 2, 6), env.M.steel);
      cable.position.set(sx, (env.CORR.h - p.y + p.h / 2) / 2, -0.03);
      stand.add(cable);
    }
    stand.lookAt(CONFIG.LANE_EYE.x, p.y, CONFIG.LANE_EYE.z);
    this.root.add(stand);
    this.dataStand = stand;

    // عربة الأدوات
    const cart = makeCart(env);
    cart.group.position.set(CONFIG.CART.x, 0, CONFIG.CART.z);
    cart.group.rotation.y = CONFIG.CART.ry;
    this.root.add(cart.group);
    this.cart = cart.group;
    this.tools = cart.tools;
    env.contact(0.95, 0.5, CONFIG.CART.x, CONFIG.CART.z, -CONFIG.CART.ry, 0.25);

    // لافتات العلامات على أعمدة بجانب المسار، تواجه المتعلم عند خط البداية
    for (const m of [0, 5, 10, 15]) {
      const s = new THREE.Group();
      s.position.set(this.x(m), 0, L.z - L.half - 0.45);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 20), std(0xf28c28, { roughness: 0.5 }));
      cone.position.y = 0.18;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.06, 20), std(0xffffff));
      band.position.y = 0.2;
      const pole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 8), env.M.frame);
      pole2.position.y = 0.95;
      const lab = makeLabel(m === 0 ? 'البداية 0 م' : m + ' م', { size: m === 0 ? 0.22 : 0.3 + m * 0.012, border: m === 15 ? '#d64545' : m === 0 ? '#2e9e5b' : '#f2b705' });
      lab.position.y = 1.72;
      lab.material.depthTest = true;
      s.add(cone, band, pole2, lab);
      this.root.add(s);
    }
    // اتجاه الشرق على الأرض
    const east = makeLabel('شرق ←', { size: 0.12, border: '#9fb6cf' });
    east.position.set(this.x(2.5), 0.25, L.z + L.half + 0.35);
    east.material.depthTest = true;
    this.root.add(east);

    // الميزان النابضي بين الساحب والمتزلج، وأسهم القوى
    this.scale = makeSpringScale();
    this.root.add(this.scale);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), std(0xf5f0e1));
    this.root.add(this.rope);
    this.arrowOnSkater = makeArrow(0x3ddc84, 0.7);
    this.arrowOnPuller = makeArrow(0xff8a3d, 0.7);
    const l1 = makeLabel('قوة الساحب على المتزلج', { size: 0.1, border: '#3ddc84' });
    l1.position.set(0.35, 0.16, 0);
    this.arrowOnSkater.add(l1);
    const l2 = makeLabel('قوة المتزلج على الساحب', { size: 0.1, border: '#ff8a3d' });
    l2.position.set(0.35, -0.16, 0);
    this.arrowOnPuller.add(l2);
    this.root.add(this.arrowOnSkater, this.arrowOnPuller);
    this.forceLabel = makeLabel(`${CONFIG.FORCE_N} نيوتن`, { size: 0.12, border: '#f2b705' });
    this.root.add(this.forceLabel);
    this.showArrows(false);

    // الكرة (2 كجم)
    this.ball = makeBall(0.11);
    this.ball.visible = false;
    this.root.add(this.ball);
    this.massLabels = [];

    // أدوات مشهد الأخطاء: حقيبتان على الجزء المائل، وشريط وعصا على الأرض
    const R = env.RAMP;
    const rampY = (x) => THREE.MathUtils.clamp((x - R.x0) / (R.x1 - R.x0), 0, 1) * R.h;
    this.rampY = rampY;
    const slope = Math.atan2(R.h, R.x1 - R.x0);
    this.bags = [makeBag(0x2f6db5), makeBag(0x7a4fb8)];
    [[R.x0 + 1.0, R.z0 + 0.5, 0.5], [R.x0 + 2.0, R.z0 + 0.9, -0.3]].forEach(([x, z, r], i) => {
      const b = this.bags[i];
      b.position.set(x, rampY(x) + 0.02, z);
      b.rotation.set(0, r, 0);
      b.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), slope);
      this.root.add(b);
    });
    // صندوق نقر للجزء المائل
    const rampHit = new THREE.Mesh(new THREE.BoxGeometry(R.x1 - R.x0 + 1.6, 0.5, R.z1 - R.z0), new THREE.MeshBasicMaterial({ visible: false }));
    rampHit.position.set((R.x0 + R.x1 + 1.6) / 2, 0.25, (R.z0 + R.z1) / 2);
    this.root.add(rampHit);
    this.rampHit = rampHit;
    this.floorTape = makeTapeRoll();
    this.floorTape.position.set(this.x(0) - 0.9, 0.024, L.z + L.half + 0.7);
    this.floorStick = makeMeterStick();
    this.floorStick.position.set(this.x(0) + 0.6, 0.004, L.z + L.half + 0.55);
    this.floorStick.rotation.y = 0.35;
    const mkHit = (obj, sx, sy, sz) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ visible: false }));
      obj.add(h);
      return h;
    };
    mkHit(this.floorTape, 0.2, 0.12, 0.2);
    mkHit(this.floorStick, 1.05, 0.1, 0.12);
    this.root.add(this.floorTape, this.floorStick);
    this.setErrorProps(false);

    // الطالبة في مشهد الأخطاء: تجهز السحب على الجزء المائل
    this.girl = new Girl(scene);
    this.people = null;
    this.ready = loadStudents(scene, {
      skater: { name: 'المتزلج' },
      heavy: { name: 'المتزلج الأثقل', width: 1.22, height: 1.04 },
      puller: { name: 'الساحب' },
      helper: { name: 'الزميل' },
    })
      .then((p) => {
        this.people = p;
        this.setup('idle');
      })
      .catch((e) => console.warn('[students]', e));
    this.setup('idle');
  }

  setErrorProps(on) {
    for (const b of this.bags) b.visible = on;
    this.floorTape.visible = on;
    this.floorStick.visible = on;
    this.rampHit.visible = on;
  }

  showArrows(on) {
    this.arrowOnSkater.visible = on;
    this.arrowOnPuller.visible = on;
  }

  clearMassLabels() {
    for (const l of this.massLabels) this.root.remove(l);
    this.massLabels = [];
  }

  addMassLabel(text, follow, dy = 0.35, border = '#ffd479', size = 0.11) {
    const l = makeLabel(text, { size, border });
    l.userData.follow = follow;
    l.userData.dy = dy;
    this.root.add(l);
    this.massLabels.push(l);
    return l;
  }

  /** ترتيب المشهد: idle | errors | ready | heavyReady | catch | none */
  setup(mode) {
    this.mode = mode;
    this.run = null;
    this.catchAnim = null;
    this.scale.visible = false;
    this.rope.visible = false;
    this.forceLabel.visible = false;
    this.ball.visible = false;
    this.showArrows(false);
    this.clearMassLabels();
    this.setErrorProps(mode === 'errors');
    const P = this.people;
    if (!P) return;
    const L = this.L, X = this.x;
    for (const p of Object.values(P)) {
      p.setVisible(false);
      p.gait = 0;
      p.speed = 0;
      p.targets = { right: null, left: null };
      p.setGear({ helmet: false, pads: false, skates: false });
    }
    this.girl.setVisible(false);
    this.girl.target = null;
    if (mode === 'errors') {
      // متزلج على الزلاجة بلا خوذة ولا واقيات
      P.skater.setVisible(true);
      P.skater.setGear({ skates: true });
      P.skater.place(X(0) + 0.3, L.z, -1, 0.6);
      // طالبة تجهز السحب على الجزء المائل وفي يدها الميزان
      const R = this.env.RAMP;
      const gx = R.x0 + 1.5;
      const G = this.girl;
      G.setVisible(true);
      G.place(gx, (R.z0 + R.z1) / 2 - 0.1, -1, -0.3, this.rampY(gx));
      this.scale.visible = true;
      const hand = () => G.local(-0.14, 0.95, 0.3);
      G.target = hand;
      this.attachScaleTo = () => {
        this.scale.position.copy(hand()).add(new THREE.Vector3(0, -0.14, 0));
        this.scale.rotation.set(0, 0, Math.PI / 2);
      };
      return;
    }
    this.attachScaleTo = null;
    if (mode === 'ready' || mode === 'idle' || mode === 'heavyReady') {
      const sk = mode === 'heavyReady' ? P.heavy : P.skater;
      sk.setVisible(true);
      sk.setGear({ helmet: true, pads: true, skates: true });
      sk.place(X(0), L.z, 1, 0);
      P.helper.setVisible(true);
      P.helper.place(X(0) - 0.55, L.z, 1, 0);
      P.helper.targets.right = () => sk.local(-0.14, 0.7, -0.1);
      P.helper.targets.left = () => sk.local(0.14, 0.7, -0.1);
      P.puller.setVisible(true);
      P.puller.place(X(0) + 1.15, L.z, 1, 0);
      this.rigScale(sk);
      if (mode !== 'idle') {
        this.forceLabel.visible = true;
        this.data.set({ mode: 'times', t: 0, running: false, force: null, active: mode === 'heavyReady' ? 'heavy' : 'light' });
      }
      return;
    }
    if (mode === 'compare') {
      // متزلجان أحدهما أثقل، وميزان بالقراءة نفسها لكل منهما (اللقطة 2-3)
      P.skater.setVisible(true);
      P.heavy.setVisible(true);
      for (const [p, dz, t] of [[P.skater, -0.45, 'أخف'], [P.heavy, 0.45, 'أثقل']]) {
        p.setGear({ helmet: true, pads: true, skates: true });
        p.place(X(0) + 0.6, L.z + dz, -1, 0.25);
        this.addMassLabel(t, p, 0.28);
      }
      this.addMassLabel(`القوة نفسها: ${CONFIG.FORCE_N} نيوتن`, { wrap: true, local: () => new THREE.Vector3(X(0) + 0.6, 1.95, L.z) }, 0, '#f2b705');
      return;
    }
    if (mode === 'catch') {
      const C = CONFIG.CATCH;
      const sk = P.skater;
      sk.setVisible(true);
      sk.setGear({ helmet: true, pads: true, skates: true });
      sk.place(X(C.skaterAt), L.z, -1, 0); // يواجه القاذف (غرباً)
      sk.targets.right = () => sk.local(-0.12, 0.72, 0.3);
      sk.targets.left = () => sk.local(0.12, 0.72, 0.3);
      P.helper.setVisible(true);
      P.helper.place(X(C.throwerAt), L.z, 1, 0);
      this.ball.visible = true;
      this.ballHome = () => P.helper.local(0, 0.68, 0.32);
      this.ball.position.copy(this.ballHome());
      P.helper.targets.right = () => this.ball.position.clone().add(P.helper.lateral().multiplyScalar(-0.1));
      P.helper.targets.left = () => this.ball.position.clone().add(P.helper.lateral().multiplyScalar(0.1));
      this.addMassLabel(`المتزلج ${C.skaterMass} كجم`, sk, 0.34, '#ffd479', 0.15);
      this.addMassLabel(`الكرة ${C.ballMass} كجم`, this.ball, 0.3, '#ff8a3d', 0.13);
      this.data.set({ mode: 'momentum', solved: false });
      this.catchState = { phase: 'ready' };
    }
  }

  /** الميزان بين يد الساحب ويدي المتزلج */
  rigScale(sk) {
    const P = this.people;
    this.scale.visible = true;
    this.rope.visible = true;
    sk.targets.right = () => this.hookPoint(sk, -0.05);
    sk.targets.left = () => this.hookPoint(sk, 0.05);
    P.puller.targets.right = () => P.puller.local(-0.16, 0.6, -0.28);
    this.scaleOwner = sk;
  }

  hookPoint(sk, side) {
    return sk.local(side, 0.66, 0.34);
  }

  updateScale() {
    const P = this.people;
    if (!P) return;
    if (this.attachScaleTo) return this.attachScaleTo();
    if (!this.rope.visible || !this.scaleOwner) return;
    const sk = this.scaleOwner;
    const a = this.hookPoint(sk, 0); // يدا المتزلج
    const b = P.puller.local(-0.16, 0.6, -0.28); // يد الساحب
    const hookEnd = a.clone().add(new THREE.Vector3(0.05, 0, 0));
    this.scale.position.copy(hookEnd).add(new THREE.Vector3(0.255, 0, 0));
    this.scale.rotation.set(0, 0, 0);
    const ringEnd = this.scale.position.clone().add(new THREE.Vector3(0.155, 0, 0));
    const mid = ringEnd.clone().add(b).multiplyScalar(0.5);
    const len = ringEnd.distanceTo(b);
    this.rope.position.copy(mid);
    this.rope.scale.set(1, Math.max(0.01, len), 1);
    this.rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(ringEnd).normalize());
    this.forceLabel.position.copy(this.scale.position).add(new THREE.Vector3(0, 0.22, 0));
    // سهما الفعل ورد الفعل عند طرفي الميزان
    this.arrowOnSkater.position.copy(hookEnd).add(new THREE.Vector3(0, 0.12, 0));
    this.arrowOnSkater.rotation.set(0, 0, 0);
    this.arrowOnPuller.position.copy(b).add(new THREE.Vector3(0, -0.12, 0));
    this.arrowOnPuller.rotation.set(0, Math.PI, 0);
  }

  /** سحب بقوة ثابتة: 'light' أو 'heavy'. يعيد وعداً ينتهي حين يتوقف المتزلج */
  pull(kind) {
    const P = this.people;
    this.setup(kind === 'heavy' ? 'heavyReady' : 'ready');
    if (!P) return Promise.resolve();
    const marks = kind === 'heavy' ? CONFIG.HEAVY_TIMES : CONFIG.LIGHT_TIMES;
    const motion = motionFromMarks(marks);
    const sk = kind === 'heavy' ? P.heavy : P.skater;
    this.data.state.rows[kind] = {};
    this.data.set({ mode: 'times', t: 0, running: true, force: CONFIG.FORCE_N, active: kind });
    this.forceLabel.visible = true;
    if (kind === 'heavy') this.showArrows(true);
    return new Promise((resolve) => {
      this.run = { kind, sk, motion, t: 0, coast: null, recorded: new Set(), resolve, releaseHelper: 0 };
    });
  }

  updateRun(dt) {
    const r = this.run;
    if (!r) return;
    const P = this.people;
    const X = this.x;
    r.t += dt;
    let x, v;
    if (r.t <= r.motion.T) {
      x = r.motion.x(r.t);
      v = (r.motion.x(r.t + 0.01) - x) / 0.01;
      this.data.state.t = r.t;
      for (const m of [5, 10, 15]) {
        const tm = (r.kind === 'heavy' ? CONFIG.HEAVY_TIMES : CONFIG.LIGHT_TIMES)[m];
        if (!r.recorded.has(m) && r.t >= tm) {
          r.recorded.add(m);
          this.data.state.rows[r.kind][m] = tm;
          this.ping?.();
        }
      }
      this.data.state.t = r.t;
      this.data.draw();
    } else {
      // بعد علامة 15 م: يتوقف الساحب عن الشد ويتباطأ المتزلج حتى يقف
      if (!r.coast) {
        r.coast = { x0: 15, v0: r.motion.vEnd, t0: r.t };
        this.data.set({ running: false, t: r.motion.T, force: 0 });
        this.forceLabel.visible = false;
        this.rope.visible = false;
        this.showArrows(false);
        this.scaleOwner = null;
        r.sk.targets.right = r.sk.targets.left = null;
        P.puller.targets.right = null;
      }
      const tc = r.t - r.coast.t0;
      const dec = CONFIG.COAST_DECEL;
      const tStop = r.coast.v0 / dec;
      const tt = Math.min(tc, tStop);
      x = r.coast.x0 + r.coast.v0 * tt - 0.5 * dec * tt * tt;
      v = Math.max(0, r.coast.v0 - dec * tt);
      if (tc >= tStop + 0.8) {
        const done = r.resolve;
        this.run = null;
        P.puller.gait = 0;
        done();
      }
    }
    r.sk.setX(X(x));
    // الزميل يمسك المتزلج من الخلف ثم يتركه
    if (r.t > 0.15) {
      P.helper.targets.right = P.helper.targets.left = null;
    }
    // الساحب يجري أمام المتزلج بالسرعة نفسها
    P.puller.setX(X(x) + 1.15);
    P.puller.speed = v;
    P.puller.gait = v > 2.2 ? 2 : v > 0.15 ? 1 : 0;
  }

  /** قذف الكرة والتقاطها */
  throwBall() {
    const P = this.people;
    if (!P) return Promise.resolve();
    this.setup('catch');
    const C = CONFIG.CATCH;
    const sk = P.skater;
    const from = this.ballHome();
    const to = sk.local(0, 0.72, 0.32);
    const dist = Math.abs(to.x - from.x);
    const tf = dist / C.ballSpeed;
    return new Promise((resolve) => {
      this.catchAnim = { t: -0.5, tf, from, to, resolve, x0: sk.wrap.position.x };
    });
  }

  updateCatch(dt) {
    const c = this.catchAnim;
    if (!c) return;
    const P = this.people;
    const C = CONFIG.CATCH;
    const sk = P.skater;
    c.t += dt;
    if (c.t < 0) return; // تهيؤ القاذف
    if (c.t <= c.tf) {
      const k = c.t / c.tf;
      this.ball.position.lerpVectors(c.from, c.to, k);
      this.ball.position.y += Math.sin(k * Math.PI) * 0.12;
      this.ball.rotation.z -= dt * 20;
      if (c.t > 0.05) P.helper.targets.right = P.helper.targets.left = null;
      return;
    }
    // بعد الالتقاط: يتحركان معاً شرقاً بسرعة ثابتة صغيرة (يُهمل الاحتكاك)
    if (!c.caught) {
      c.caught = true;
      this.ping?.();
    }
    const v = (C.ballMass * C.ballSpeed) / (C.ballMass + C.skaterMass);
    const tc = c.t - c.tf;
    sk.setX(c.x0 + v * tc);
    this.ball.position.copy(sk.local(0, 0.72, 0.3));
    if (tc > C.glideSeconds && !c.done) {
      c.done = true;
      c.resolve();
    }
    if (tc > C.glideSeconds + 6) this.catchAnim = null;
  }

  update(dt) {
    this.t += dt;
    this.updateRun(dt);
    this.updateCatch(dt);
    if (this.people) for (const p of Object.values(this.people)) p.update(dt);
    this.girl.update(dt);
    this.updateScale();
    for (const l of this.massLabels) {
      const f = l.userData.follow;
      const p = f.wrap ? f.local(0, 1, 0) : f.getWorldPosition(new THREE.Vector3());
      l.position.copy(p).add(new THREE.Vector3(0, l.userData.dy, 0));
    }
  }

  /** كائنات النقر لمشهد الأخطاء */
  errorTargets() {
    const P = this.people;
    return {
      gear: P ? [P.skater.wrap, ...P.skater.skates] : [],
      slope: [this.rampHit, ...this.bags, this.girl.wrap, this.scale],
      tape: [this.floorTape],
      stick: [this.floorStick],
    };
  }
}
