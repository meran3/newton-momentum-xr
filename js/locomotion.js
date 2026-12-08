// الحركة والالتفات كإنسان (انظري CLAUDE.md):
// - المتصفح: التفات من نقطة ثابتة بالسحب، ونقاط وقوف بارتفاع العين، وانتقال بإيقاع المشي مع صوت خطوات خفيف.
// - النظارة: محطات قليلة بالتلاشي، بدون أي حركة مستمرة للكاميرا.
import * as THREE from 'three';

export const EYE_HEIGHT = 1.6;

/** نقاط الوقوف: الموضع على الأرض، والنقطة التي ينظر إليها الواقف */
export const STANDS = {
  // عند باب المختبر الأمامي قبل البدء
  // لوحة كل محطة قريبة من الواقف فيها (panel: الموضع، والنص يواجه العين)
  entry: { pos: new THREE.Vector3(0.25, 0, 1.55), look: new THREE.Vector3(0.1, 1.45, -2.5), panel: new THREE.Vector3(0.38, 1.45, 0.85) },
  // أمام طاولة الجزيرة: السبورة والمعلم أمامك، واللوحة يمينك
  bench: { pos: new THREE.Vector3(0.05, 0, -0.15), panel: new THREE.Vector3(0.5, 1.44, -0.92), look: new THREE.Vector3(-0.35, 1.62, -3.2) },
  // ممر التزلج: خلف خط البداية، تنظر شرقاً على طول المسار؛ عربة الأدوات يسارك ولوحة القياس أمامك يميناً
  lane: { pos: new THREE.Vector3(-1.5, 0, 6.5), panel: new THREE.Vector3(-0.72, 1.42, 6.95), look: new THREE.Vector3(8, 1.0, 6.0) },
};

/** طرق المشي بين المحطات (نقاط عبور)، والعكس يُحسب تلقائياً */
const ROUTES = {
  'entry>bench': [],
  'bench>lane': [new THREE.Vector3(2.2, 0, 2.7), new THREE.Vector3(2.2, 0, 4.5), new THREE.Vector3(0.6, 0, 6.95)],
  'entry>lane': [new THREE.Vector3(2.2, 0, 2.7), new THREE.Vector3(2.2, 0, 4.5), new THREE.Vector3(0.6, 0, 6.95)],
};
function route(a, b) {
  if (ROUTES[a + '>' + b]) return ROUTES[a + '>' + b];
  if (ROUTES[b + '>' + a]) return [...ROUTES[b + '>' + a]].reverse();
  return [];
}

const WALK_SPEED = 1.2; // م/ث
const STEP_LENGTH = 0.7; // م
const MAX_PITCH = THREE.MathUtils.degToRad(60);

function yawPitchTo(from, to) {
  const d = new THREE.Vector3().subVectors(to, from);
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** صوت خطوة خفيف مولّد بالكود (ضجيج قصير بمرشح منخفض) */
class Footsteps {
  constructor() {
    this.ctx = null;
  }
  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    this.buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    return this.ctx;
  }
  step(side) {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = this.buf;
    src.playbackRate.value = 0.85 + Math.random() * 0.15;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520 + Math.random() * 120;
    const gain = ctx.createGain();
    gain.gain.value = 0.09;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(lp).connect(gain);
    if (pan) {
      pan.pan.value = side * 0.15;
      gain.connect(pan).connect(ctx.destination);
    } else gain.connect(ctx.destination);
    src.start();
  }
}

export class Locomotion {
  constructor(renderer, camera, scene) {
    this.renderer = renderer;
    this.camera = camera;
    this.rig = new THREE.Group();
    this.rig.add(camera);
    scene.add(this.rig);
    this.enabled = true; // يعطَّل أثناء سحب النموذج (يستعمله Input)
    this.yaw = 0;
    this.pitch = 0;
    this.walk = null;
    this.station = null;
    this.steps = new Footsteps();
    this.bob = 0;
    this.buildFade();
    this.setupLook();
    renderer.xr.addEventListener('sessionstart', () => this.onSessionStart());
    renderer.xr.addEventListener('sessionend', () => this.applyDesktopPose());
  }

  // ---------- الالتفات بالسحب (المتصفح) ----------
  setupLook() {
    const el = this.renderer.domElement;
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (this.renderer.xr.isPresenting || !this.enabled) return;
      drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch };
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || !this.enabled) return;
      const k = (this.camera.fov * Math.PI) / 180 / el.clientHeight; // درجة دوران تناسب حركة اليد على الشاشة
      this.yaw = drag.yaw + (e.clientX - drag.x) * k;
      this.pitch = THREE.MathUtils.clamp(drag.pitch + (e.clientY - drag.y) * k, -MAX_PITCH, MAX_PITCH);
    });
    const end = () => (drag = null);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', end);
    // الأسهم في لوحة المفاتيح تلتفت أيضاً
    window.addEventListener('keydown', (e) => {
      const s = THREE.MathUtils.degToRad(5);
      if (e.key === 'ArrowLeft') this.yaw += s;
      else if (e.key === 'ArrowRight') this.yaw -= s;
      else if (e.key === 'ArrowUp') this.pitch = Math.min(MAX_PITCH, this.pitch + s);
      else if (e.key === 'ArrowDown') this.pitch = Math.max(-MAX_PITCH, this.pitch - s);
    });
  }

  // ---------- التلاشي (النظارة) ----------
  buildFade() {
    this.fade = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false })
    );
    this.fade.renderOrder = 999;
    this.fade.visible = false;
    this.camera.add(this.fade);
  }

  fadeTo(target, ms = 280) {
    const m = this.fade.material;
    const from = m.opacity;
    this.fade.visible = true;
    return new Promise((resolve) => {
      const t0 = performance.now();
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        m.opacity = from + (target - from) * k;
        if (k < 1) requestAnimationFrame(tick);
        else {
          if (target === 0) this.fade.visible = false;
          resolve();
        }
      };
      tick();
    });
  }

  // ---------- المحطات ----------
  /** اللوحة تنتقل مع المتعلم إلى محطته وتواجه عينه */
  attachPanel(mesh) {
    this.panelMesh = mesh;
  }

  movePanel(name) {
    const s = STANDS[name];
    if (!this.panelMesh || !s.panel) return;
    this.panelMesh.position.copy(s.panel);
    this.panelMesh.lookAt(s.pos.x, EYE_HEIGHT, s.pos.z);
    this.panelMesh.visible = true;
  }

  /** وضع فوري بدون مشي (بداية التجربة) */
  place(name) {
    const s = STANDS[name];
    this.station = name;
    this.movePanel(name);
    this.rig.position.copy(s.pos);
    const eye = s.pos.clone().setY(EYE_HEIGHT);
    const { yaw, pitch } = yawPitchTo(eye, s.look);
    this.yaw = yaw;
    this.pitch = pitch;
    this.applyDesktopPose();
  }

  /** الانتقال إلى محطة: مشي في المتصفح، تلاشٍ في النظارة */
  async goTo(name) {
    if (name === this.station) return;
    const s = STANDS[name];
    if (this.renderer.xr.isPresenting) {
      await this.fadeTo(1);
      this.station = name;
      this.placeXR();
      this.movePanel(name);
      await this.fadeTo(0);
      return;
    }
    if (this.panelMesh) this.panelMesh.visible = false; // لا لوحة معلقة في الطريق أثناء المشي
    const pts = [this.rig.position.clone(), ...route(this.station, name), s.pos.clone()];
    const lens = [];
    let dist = 0;
    for (let i = 1; i < pts.length; i++) {
      lens.push(pts[i - 1].distanceTo(pts[i]));
      dist += lens[i - 1];
    }
    const eyeTo = s.pos.clone().setY(EYE_HEIGHT);
    const look = yawPitchTo(eyeTo, s.look);
    this.station = name;
    await new Promise((resolve) => {
      this.walk = {
        pts, lens, dist, t: 0, dur: Math.max(0.6, dist / WALK_SPEED + 0.6),
        yaw0: this.yaw, pitch0: this.pitch, yaw1: look.yaw, pitch1: look.pitch,
        nextStep: 0, side: 1, resolve,
      };
    });
  }

  /** موضع على الطريق بعد مسافة d، واتجاه المشي عنده */
  along(w, d) {
    let i = 0;
    while (i < w.lens.length - 1 && d > w.lens[i]) d -= w.lens[i++];
    const k = w.lens[i] ? Math.min(1, d / w.lens[i]) : 1;
    const p = new THREE.Vector3().lerpVectors(w.pts[i], w.pts[i + 1], k);
    const dir = new THREE.Vector3().subVectors(w.pts[i + 1], w.pts[i]);
    return { p, yaw: Math.atan2(-dir.x, -dir.z) };
  }

  onSessionStart() {
    // في النظارة: الرأس الحقيقي يتحكم بالنظر، والمحطة تحدد موضع الوقوف واتجاهه فقط
    this.camera.position.set(0, 0, 0);
    this.camera.rotation.set(0, 0, 0);
    this.placeXR();
  }

  placeXR() {
    const s = STANDS[this.station || 'bench'];
    this.rig.position.copy(s.pos);
    this.rig.rotation.set(0, yawPitchTo(s.pos.clone().setY(EYE_HEIGHT), s.look).yaw, 0);
  }

  applyDesktopPose() {
    if (this.renderer.xr.isPresenting) return;
    this.rig.rotation.set(0, 0, 0);
    this.camera.position.set(0, EYE_HEIGHT + this.bob, 0);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(dt) {
    if (this.renderer.xr.isPresenting) return;
    const w = this.walk;
    if (w) {
      w.t += dt;
      const k = Math.min(1, w.t / w.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // تسارع وتباطؤ ناعمان
      const travelled = w.dist * e;
      const here = this.along(w, travelled);
      this.rig.position.copy(here.p);
      // اهتزاز رأس خفيف جداً مع كل خطوة
      this.bob = 0.012 * Math.abs(Math.sin((travelled / STEP_LENGTH) * Math.PI)) * Math.sin(k * Math.PI);
      if (travelled >= w.nextStep && k < 0.97) {
        this.steps.step(w.side);
        w.side *= -1;
        w.nextStep += STEP_LENGTH;
      }
      // اتجاه النظر: نحو الطريق أثناء المشي، ثم نحو مكان العمل عند الوصول
      w.walkYaw = w.walkYaw === undefined ? here.yaw : lerpAngle(w.walkYaw, here.yaw, Math.min(1, dt * 4));
      const turn = THREE.MathUtils.smoothstep(k, 0.7, 1);
      const midYaw = lerpAngle(w.yaw0, w.walkYaw, Math.min(1, k * 4));
      this.yaw = lerpAngle(midYaw, w.yaw1, turn);
      this.pitch = THREE.MathUtils.lerp(THREE.MathUtils.lerp(w.pitch0, -0.05, Math.min(1, k * 4)), w.pitch1, turn);
      if (k >= 1) {
        this.walk = null;
        this.bob = 0;
        this.movePanel(this.station);
        w.resolve();
      }
    }
    this.applyDesktopPose();
  }
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
