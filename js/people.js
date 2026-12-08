// الطلاب في ممر التزلج: المجسم CHR-0124 «طالب سعودي بثوب» من مكتبة أصول الأمد.
// المجسم بلا مقاطع حركة، فالذراعان تُحرَّكان بمعكوس حركي لذراعين (two-bone IK)، والساقان بتأرجح مولَّد بالكود عند المشي والجري.
// معدات السلامة (خوذة وواقيات الذراع والساق) والزلاجتان مبنية بالكود وتتبع عظام المجسم كل إطار.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const FILE = 'assets/characters/CHR-0124_saudi_boy_thobe.glb';
const RIG = {
  right: ['upperarm_r', 'lowerarm_r', 'hand_r'],
  left: ['upperarm_l', 'lowerarm_l', 'hand_l'],
  legR: ['thigh_r', 'calf_r', 'foot_r'],
  legL: ['thigh_l', 'calf_l', 'foot_l'],
  head: 'head',
  pelvis: 'pelvis',
};
export const STUDENT_HEIGHT = 1.55; // طالب في الصف الثالث المتوسط
export const SKATE_H = 0.085; // ارتفاع الزلاجة: يرتفع المتزلج بمقدارها

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _u = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qw = new THREE.Quaternion();
const _qp = new THREE.Quaternion();

function aimBone(bone, from, to) {
  const pivot = bone.getWorldPosition(_p);
  _q.setFromUnitVectors(_u.subVectors(from, pivot).normalize(), _d.subVectors(to, pivot).normalize());
  bone.getWorldQuaternion(_qw).premultiply(_q);
  bone.parent.getWorldQuaternion(_qp).invert();
  bone.quaternion.copy(_qp.multiply(_qw));
  bone.updateMatrixWorld(true);
}

/** معكوس حركي لذراع من عظمتين: تصل اليد إلى target، والمرفق يميل نحو pole */
export function solveArm(upper, lower, hand, target, pole) {
  upper.getWorldPosition(_a);
  lower.getWorldPosition(_b);
  hand.getWorldPosition(_c);
  const l1 = _a.distanceTo(_b);
  const l2 = _b.distanceTo(_c);
  const dir = new THREE.Vector3().subVectors(target, _a);
  const dist = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  dir.normalize();
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(l1 * l1 - along * along, 0));
  const elbow = _a.clone().addScaledVector(dir, along).addScaledVector(bend, h);
  const goal = _a.clone().addScaledVector(dir, dist);
  aimBone(upper, _b.clone(), elbow);
  hand.getWorldPosition(_c);
  aimBone(lower, _c.clone(), goal);
}

/** يدير عظمة حول محور في فضاء العالم (يصلح لأي هيكل مهما كانت محاوره المحلية) */
export function turnBone(bone, axisWorld, angle) {
  _q.setFromAxisAngle(axisWorld, angle);
  bone.getWorldQuaternion(_qw).premultiply(_q);
  bone.parent.getWorldQuaternion(_qp).invert();
  bone.quaternion.copy(_qp.multiply(_qw));
  bone.updateMatrixWorld(true);
}

// ---------- معدات السلامة والزلاجة ----------
const gearMat = {
  helmet: new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.35, metalness: 0.1 }),
  vent: new THREE.MeshStandardMaterial({ color: 0x14213a, roughness: 0.6 }),
  pad: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.55 }),
  padCap: new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.4 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.5 }),
  frame: new THREE.MeshStandardMaterial({ color: 0xc5cbd2, metalness: 0.8, roughness: 0.3 }),
  wheel: new THREE.MeshStandardMaterial({ color: 0x8ac926, roughness: 0.45 }),
};

export function makeHelmet(r = 0.125) {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2.05), gearMat.helmet);
  shell.scale.set(0.92, 0.9, 1.08);
  g.add(shell);
  for (const x of [-0.04, 0, 0.04]) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.01, r * 1.3), gearMat.vent);
    v.position.set(x, r * 0.83, -0.01);
    g.add(v);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.97, 0.008, 6, 40), gearMat.vent);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.92, 1.08, 1);
  g.add(rim);
  return g;
}

export function makePad(len = 0.11, r = 0.05) {
  const g = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, len, 16, 1, true), gearMat.pad);
  sleeve.material.side = THREE.DoubleSide;
  g.add(sleeve);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), gearMat.padCap);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = r * 0.55;
  cap.scale.set(1, 1, 0.55);
  g.add(cap);
  return g;
}

export function makeSkate() {
  const g = new THREE.Group();
  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.26), gearMat.boot);
  boot.position.y = 0.06;
  g.add(boot);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.24), gearMat.frame);
  fr.position.y = 0.025;
  g.add(fr);
  for (const z of [-0.09, -0.03, 0.03, 0.09]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.022, 16), gearMat.wheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.026, z);
    g.add(w);
  }
  return g;
}

// ---------- الطالب ----------
export class Person {
  constructor(scene, src, { name = '', width = 1, height = 1 } = {}) {
    this.name = name;
    this.root = cloneSkinned(src);
    this.root.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false;
    });
    this.body = new THREE.Group();
    this.body.scale.set(width, height, width);
    this.body.add(this.root);
    this.wrap = new THREE.Group();
    this.wrap.add(this.body);
    this.wrap.userData.person = this;
    scene.add(this.wrap);
    const bone = (n) => this.root.getObjectByName(n);
    this.right = RIG.right.map(bone);
    this.left = RIG.left.map(bone);
    this.legR = RIG.legR.map(bone);
    this.legL = RIG.legL.map(bone);
    this.head = bone(RIG.head);
    this.bones = [...this.right, ...this.left, ...this.legR, ...this.legL].filter(Boolean);
    this.bind = this.bones.map((b) => b.quaternion.clone());
    this.targets = { right: null, left: null }; // دوال تعيد موضع اليد المطلوب في العالم، أو null للراحة
    this.gait = 0; // 0 وقوف، 1 مشي، 2 جري
    this.phase = 0;
    this.speed = 0;
    // معدات السلامة والزلاجة: في المشهد مباشرة وتتبع العظام
    this.gear = new THREE.Group();
    this.helmet = makeHelmet();
    this.pads = [makePad(0.1, 0.042), makePad(0.1, 0.042), makePad(0.12, 0.055), makePad(0.12, 0.055)];
    this.skates = [makeSkate(), makeSkate()];
    this.gear.add(this.helmet, ...this.pads, ...this.skates);
    scene.add(this.gear);
    this.setGear({ helmet: false, pads: false, skates: false });
    this.wrap.updateMatrixWorld(true);
    // قياس الرأس لتركيب الخوذة
    const box = new THREE.Box3().setFromObject(this.root);
    this.top = box.max.y / this.body.scale.y; // دون تحجيم الجسم (يُضرب فيه عند الاستعمال)
    this.visible = true;
  }

  setVisible(on) {
    this.visible = on;
    this.wrap.visible = on;
    this.gear.visible = on;
  }

  setGear({ helmet, pads, skates }) {
    if (helmet !== undefined) this.helmet.visible = helmet;
    if (pads !== undefined) this.pads.forEach((p) => (p.visible = pads));
    if (skates !== undefined) {
      this.skates.forEach((s) => (s.visible = skates));
      this.onSkates = skates;
    }
  }

  /** الموضع على الأرض واتجاه الوجه (dx,dz) */
  place(x, z, dx = 1, dz = 0, y = 0) {
    this.base = new THREE.Vector3(x, y, z);
    this.wrap.position.set(x, y + (this.onSkates ? SKATE_H : 0), z);
    this.face(dx, dz);
  }

  face(dx, dz) {
    this.wrap.rotation.set(0, Math.atan2(dx, dz), 0);
  }

  setX(x) {
    this.wrap.position.x = x;
  }

  forward(v = new THREE.Vector3()) {
    return v.set(0, 0, 1).applyQuaternion(this.wrap.quaternion);
  }

  lateral(v = new THREE.Vector3()) {
    return v.set(1, 0, 0).applyQuaternion(this.wrap.quaternion);
  }

  /** نقطة أمام الصدر بإحداثيات الطالب المحلية (يمين، ارتفاع، أمام) */
  local(x, y, z, v = new THREE.Vector3()) {
    const h = STUDENT_HEIGHT * this.body.scale.y;
    return v.set(x, y * h, z).applyQuaternion(this.wrap.quaternion).add(this.wrap.position);
  }

  update(dt) {
    if (!this.visible) return;
    this.bones.forEach((b, i) => b.quaternion.copy(this.bind[i]));
    this.wrap.updateMatrixWorld(true);
    const lat = this.lateral(new THREE.Vector3());
    const fwd = this.forward(new THREE.Vector3());
    const q = this.wrap.quaternion;
    // الساقان: تأرجح الفخذ وانثناء الركبة حسب الطور
    let swing = 0;
    if (this.gait > 0) {
      const stride = this.gait === 2 ? 1.7 : 1.15;
      this.phase += (Math.max(this.speed, 0.6) / stride) * Math.PI * 2 * dt;
      const A = this.gait === 2 ? 0.62 : 0.38;
      const K = this.gait === 2 ? 1.1 : 0.55;
      swing = Math.sin(this.phase);
      for (const [leg, s] of [[this.legR, 1], [this.legL, -1]]) {
        if (!leg.every(Boolean)) continue;
        const ph = this.phase + (s < 0 ? Math.PI : 0);
        turnBone(leg[0], lat, -A * Math.sin(ph));
        turnBone(leg[1], lat, K * Math.max(0, Math.sin(ph + 1.2)) + 0.08);
      }
      // ميلان الجسم للأمام أثناء الجري
      this.body.rotation.x = this.gait === 2 ? 0.12 : 0.03;
      this.body.position.y = 0.02 * Math.abs(Math.sin(this.phase));
    } else {
      this.body.rotation.x = 0;
      this.body.position.y = 0;
    }
    // الذراعان
    const rest = (side) => {
      const s = side === 'right' ? -1 : 1;
      const sw = this.gait > 0 ? (side === 'right' ? -swing : swing) * (this.gait === 2 ? 0.22 : 0.12) : 0;
      return this.local(s * 0.2, 0.47, 0.03 + sw, new THREE.Vector3());
    };
    for (const side of ['right', 'left']) {
      const arm = this[side];
      if (!arm.every(Boolean)) continue;
      const t = this.targets[side]?.() || rest(side);
      const s = side === 'right' ? -1 : 1;
      const pole = new THREE.Vector3(s * 0.7, -0.6, -0.4).applyQuaternion(q);
      solveArm(...arm, t, pole);
    }
    this.updateGear(fwd);
  }

  updateGear(fwd) {
    const yaw = this.wrap.rotation.y;
    if (this.helmet.visible && this.head) {
      const hp = this.head.getWorldPosition(new THREE.Vector3());
      const top = this.wrap.position.y + this.top * this.body.scale.y + this.body.position.y;
      const r = Math.max(0.12, (top - hp.y) * 0.85);
      const w = Math.sqrt(this.body.scale.x);
      this.helmet.scale.set((r / 0.125) * w, r / 0.125, (r / 0.125) * w);
      this.helmet.position.set(hp.x, top - r * 0.5, hp.z).addScaledVector(fwd, -0.015);
      this.helmet.rotation.set(0, yaw, 0);
    }
    const joint = (bone, v) => bone.getWorldPosition(v);
    if (this.pads[0].visible) {
      const pts = [this.right[1], this.left[1], this.legR[1], this.legL[1]];
      pts.forEach((b, i) => {
        if (!b) return;
        const p = this.pads[i];
        joint(b, p.position);
        const child = [this.right[2], this.left[2], this.legR[2], this.legL[2]][i];
        const c = child.getWorldPosition(new THREE.Vector3());
        const dir = c.sub(p.position).normalize();
        p.position.addScaledVector(dir, i < 2 ? 0.02 : 0.03);
        p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        // الغطاء الصلب للأمام (الركبة) أو للخلف (المرفق)
        p.rotateY(Math.atan2(fwd.x, fwd.z) - yaw + (i < 2 ? Math.PI : 0));
      });
    }
    if (this.skates[0].visible) {
      [this.legR[2], this.legL[2]].forEach((f, i) => {
        if (!f) return;
        const p = f.getWorldPosition(new THREE.Vector3());
        const s = this.skates[i];
        s.position.set(p.x, this.wrap.position.y - SKATE_H, p.z).addScaledVector(fwd, 0.04);
        s.rotation.set(0, yaw, 0);
      });
    }
  }
}

/** تحميل المجسم مرة واحدة وإنشاء عدة طلاب منه */
export async function loadStudents(scene, specs) {
  const gltf = await new GLTFLoader().loadAsync(FILE);
  const src = gltf.scene;
  const size = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3());
  src.scale.setScalar(STUDENT_HEIGHT / size.y);
  const out = {};
  for (const [key, opts] of Object.entries(specs)) out[key] = new Person(scene, src, opts);
  return out;
}

// ---------- الطالبة: CHR-0042 «طفلة 02» من مكتبة الأمد، بعباءة وطرحة سوداوين (الملف المعدَّل نفسه من تجربة تركيب الذرة) ----------
const GIRL_FILE = 'assets/characters/CHR-0042_Female_Child_02.glb';
const GIRL_SCALE = 1.08; // كما في تجربة تركيب الذرة

/** طالبة بمقطع الوقوف (idle) من الملف، وذراعها اليمنى بمعكوس حركي حين يُعطى لها هدف */
export class Girl {
  constructor(scene) {
    this.wrap = new THREE.Group();
    this.wrap.userData.person = this;
    this.wrap.visible = false;
    scene.add(this.wrap);
    this.target = null; // دالة تعيد موضع اليد اليمنى، أو null
    this.ready = new GLTFLoader()
      .loadAsync(GIRL_FILE)
      .then((gltf) => {
        const m = gltf.scene;
        m.scale.setScalar(GIRL_SCALE);
        m.traverse((o) => {
          if (o.isSkinnedMesh) o.frustumCulled = false;
        });
        this.wrap.add(m);
        this.model = m;
        this.arm = ['Bip02_R_UpperArm', 'Bip02_R_Forearm', 'Bip02_R_Hand'].map((n) => m.getObjectByName(n));
        if (!this.arm.every(Boolean)) this.arm = null;
        this.mixer = new THREE.AnimationMixer(m);
        const idle = gltf.animations.find((c) => c.name === 'idle');
        if (idle) this.mixer.clipAction(idle).play();
      })
      .catch((e) => console.warn('[girl]', e));
  }

  setVisible(on) {
    this.wrap.visible = on;
  }

  place(x, z, dx = 1, dz = 0, y = 0) {
    this.wrap.position.set(x, y, z);
    this.wrap.rotation.set(0, Math.atan2(dx, dz), 0);
  }

  /** نقطة بإحداثيات الطالبة المحلية (يمين، ارتفاع، أمام) */
  local(x, y, z, v = new THREE.Vector3()) {
    return v.set(x, y, z).applyQuaternion(this.wrap.quaternion).add(this.wrap.position);
  }

  update(dt) {
    if (!this.wrap.visible || !this.mixer) return;
    this.mixer.update(dt);
    if (this.target && this.arm) {
      this.wrap.updateMatrixWorld(true);
      const pole = new THREE.Vector3(-0.6, -0.7, -0.4).applyQuaternion(this.wrap.quaternion);
      solveArm(...this.arm, this.target(), pole);
    }
  }
}
