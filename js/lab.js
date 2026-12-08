import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config.js';
import { ScreenText, makeLabel } from './textPanel.js';
import { buildEnvironment } from './environment.js';
import { loadLabModels, AmadGuide } from './amadAssets.js';
import { solveArm } from './people.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

// المواضع داخل المختبر: المتعلم عند طاولة الجزيرة ينظر نحو السبورة (−z)، والمعلم بجانب السبورة يساراً
// في الفراغ بين باب المختبر الأمامي وخزائن الجدار، حيث يمكنه أن يضع يده على الحائط (اللقطة 1-1).
export const LAYOUT = {
  tableTop: 0.9,
  screen: new THREE.Vector3(0, 2.05, -4.367),
  teacher: new THREE.Vector3(-2.68, 0, -3.88),
  wallPush: new THREE.Vector3(-2.52, 1.42, -4.385), // موضع كف المعلم على الحائط
  eye: new THREE.Vector3(0.05, 1.6, -0.15),
};

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#c62828';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2 === 0) x.fillRect(i * 16 + 4, j * 16 + 4, 8, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** شخصية مؤقتة لمعلم العلوم (CHR-011): ثوب أبيض وشماغ وعقال. تُستبدل تلقائياً بـ assets/teacher.glb */
function buildTeacher() {
  const g = new THREE.Group();
  const thobe = std(0xf7f7f2, { roughness: 0.9 });
  const skin = std(0xc89a74);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 1.38, 24), thobe);
  body.position.y = 0.69;
  g.add(body);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), thobe);
  shoulders.scale.set(1.15, 0.45, 0.75);
  shoulders.position.y = 1.36;
  g.add(shoulders);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.52, 4, 10), thobe);
    arm.position.set(sx * 0.22, 1.08, 0.02);
    arm.rotation.z = sx * 0.08;
    g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), skin);
    hand.position.set(sx * 0.24, 0.78, 0.03);
    g.add(hand);
  }
  const head = new THREE.Group();
  head.position.y = 1.56;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 18), skin);
  face.scale.set(0.92, 1.1, 1);
  head.add(face);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2.4), std(0x2b2016));
  beard.position.set(0, -0.02, 0.035);
  head.add(beard);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), std(0x1a1a1a));
    eye.position.set(sx * 0.035, 0.025, 0.095);
    head.add(eye);
  }
  const shemaghMat = new THREE.MeshStandardMaterial({ map: checkerTexture(), roughness: 0.9, side: THREE.DoubleSide });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.122, 24, 14, 0, Math.PI * 2, 0, Math.PI / 1.9), shemaghMat);
  cap.position.y = 0.012;
  head.add(cap);
  const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.2, 0.3, 24, 1, true, Math.PI * 0.62, Math.PI * 1.76), shemaghMat);
  drape.position.y = -0.13;
  head.add(drape);
  for (const y of [0.075, 0.095]) {
    const egal = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.011, 8, 28), std(0x111111));
    egal.rotation.x = Math.PI / 2;
    egal.position.y = y;
    head.add(egal);
  }
  g.add(head);
  g.userData.head = head;
  const tag = makeLabel('معلم العلوم', { size: 0.07 });
  tag.position.y = 1.9;
  g.add(tag);
  return g;
}

export class Lab {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.talking = false;
    this.t = 0;
    this.build();
  }

  build() {
    const r = this.root;
    this.env = buildEnvironment(this.scene, this.renderer);
    const B = this.env.BOARD;

    // السبورة تعرض محتوى اللقطة (شاشة العرض ELM-006 عبر جهاز العرض في السقف)
    this.screen = new ScreenText(B.w, B.h, 1536, 'board');
    this.screen.mesh.position.set(B.x, B.y, B.z);
    r.add(this.screen.mesh);

    // المعلم
    this.teacher = buildTeacher();
    this.teacher.position.copy(LAYOUT.teacher);
    this.teacher.lookAt(LAYOUT.eye.x, 0, LAYOUT.eye.z);
    r.add(this.teacher);

    // كرة الأمد المرشدة (ELM-0531)
    this.guide = new AmadGuide(this.scene);
    this.orbTarget = this.guide.target;

    this.buildPushArrows();
    this.tryLoadModels();
    loadLabModels(this.scene, this.env);
  }

  /** سهما الفعل ورد الفعل عند كف المعلم على الحائط (اللقطة 1-1) */
  buildPushArrows() {
    const g = new THREE.Group();
    const mk = (color, dir, text, dy) => {
      const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: false, transparent: true });
      const a = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 10), mat);
      shaft.position.y = 0.15;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 14), mat);
      head.position.y = 0.35;
      a.add(shaft, head);
      a.traverse((o) => (o.renderOrder = 9));
      a.rotation.x = dir * Math.PI / 2; // +1 نحو +z (من الحائط إلى اليد)، −1 نحو −z (من اليد إلى الحائط)
      a.position.y = dy;
      const l = makeLabel(text, { size: 0.08, border: '#' + color.toString(16).padStart(6, '0') });
      l.position.set(0.05, dy + (dy > 0 ? 0.11 : -0.11), 0.2);
      g.add(a, l);
    };
    mk(0x7c3aed, -1, 'يدي تدفع الحائط', 0.12);
    mk(0xf59e0b, +1, 'الحائط يدفع يدي', -0.12);
    g.position.copy(LAYOUT.wallPush);
    g.children.filter((c) => !c.isSprite).forEach((c) => (c.position.z += c.rotation.x < 0 ? 0.36 : 0.0));
    g.visible = false;
    this.pushArrows = g;
    this.root.add(g);
  }

  /** المعلم CHR-0116 بحركتي الوقوف والكلام؛ يبقى المعلم المؤقت فقط إن تعذر تحميل الملف */
  tryLoadModels() {
    new GLTFLoader().load(
      CONFIG.TEACHER_GLB,
      (gltf) => {
        const m = gltf.scene;
        m.position.copy(this.teacher.position);
        m.quaternion.copy(this.teacher.quaternion);
        m.traverse((o) => {
          if (o.isSkinnedMesh) o.frustumCulled = false; // حدود الشخصية المتحركة لا تُحسب مع العظام فتختفي أحياناً عند الحواف
        });
        const tag = this.teacher.children.find((c) => c.isSprite);
        this.root.remove(this.teacher);
        this.teacher = m;
        if (tag) m.add(tag);
        this.root.add(m);
        this.arm = ['Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand'].map((n) => m.getObjectByName(n) || m.getObjectByName(n.replace(/_/g, ' ')));
        if (!this.arm.every(Boolean)) this.arm = null;
        this.mixer = new THREE.AnimationMixer(m);
        this.clips = gltf.animations;
        this.playClip(CONFIG.TEACHER_IDLE);
      },
      undefined,
      (e) => console.warn('[teacher]', e)
    );
  }

  playClip(name) {
    const clip = this.clips?.find((c) => c.name === name);
    if (!clip || this.currentClip === name) return;
    const action = this.mixer.clipAction(clip);
    action.reset().fadeIn(0.3).play();
    this.currentAction?.fadeOut(0.3);
    this.currentAction = action;
    this.currentClip = name;
  }

  /** المعلم يضع كفه على الحائط ويدفعه (on) أو يعود فيواجه المتعلم */
  setPush(on) {
    this.push = on;
    this.pushArrows.visible = on;
  }

  update(dt, eye) {
    this.t += dt;
    const head = this.teacher.userData.head;
    if (head) head.rotation.x = this.talking ? Math.sin(this.t * 9) * 0.04 : 0;
    // الالتفات: نحو الحائط أثناء الدفع، ونحو المتعلم في غير ذلك
    const tgt = this.push ? Math.atan2(-0.75, -0.66) : Math.atan2(LAYOUT.eye.x - LAYOUT.teacher.x, LAYOUT.eye.z - LAYOUT.teacher.z);
    this.teacherYaw ??= tgt;
    let d = tgt - this.teacherYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.teacherYaw += d * Math.min(1, dt * 4);
    this.teacher.rotation.set(0, this.teacherYaw, 0);
    if (this.mixer) {
      this.playClip(this.talking && !this.push ? CONFIG.TEACHER_TALK : CONFIG.TEACHER_IDLE);
      this.mixer.update(dt);
    }
    // معكوس حركي لذراع المعلم اليمنى نحو الحائط
    this.pushBlend = THREE.MathUtils.clamp((this.pushBlend || 0) + (this.push ? dt : -dt) * 2.5, 0, 1);
    if (this.pushBlend > 0.01 && this.arm) {
      this.teacher.updateMatrixWorld(true);
      const shoulder = this.arm[0].getWorldPosition(new THREE.Vector3());
      const rest = this.arm[2].getWorldPosition(new THREE.Vector3());
      const goal = rest.lerp(LAYOUT.wallPush.clone().add(new THREE.Vector3(0, 0, 0.03)), this.pushBlend);
      void shoulder;
      solveArm(...this.arm, goal, new THREE.Vector3(0.7, -0.7, 0.3));
    }
    this.screen.update(dt);
    this.guide.talking = this.narrating;
    this.guide.update(dt, this.t, eye);
  }
}
