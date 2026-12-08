// أصول منقولة من تجربة «تفاعلات الإحلال المزدوج»:
// - مجسمات المختبر GLB (التراخيص في assets/lab/models/LICENSES.md)
// - كرة الأمد المرشدة ELM-0531
// - يدا تحكم Quest 3 من مكتبة الأمد ELM-0532 / ELM-0533
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const canLoad = () => location.protocol !== 'file:';

function glbPrep(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!m) return;
    if (m.transmission > 0) {
      m.transmission = 0;
      m.transparent = true;
      m.opacity = Math.min(m.opacity, 0.28);
      m.depthWrite = false;
      m.roughness = Math.min(m.roughness, 0.08);
      o.renderOrder = 3;
    } else if (m.transparent) {
      m.depthWrite = false;
      o.renderOrder = 3;
    }
    if ('envMapIntensity' in m) m.envMapIntensity = 1.2;
  });
  return root;
}

/** تحجيم النموذج إلى بُعد حقيقي وإعادة أصله إلى منتصف القاعدة */
function fitModel(root, axis, meters) {
  const sz = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.scale.multiplyScalar(meters / sz[axis]);
  const b2 = new THREE.Box3().setFromObject(root);
  const c = b2.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= b2.min.y;
  const g = new THREE.Group();
  g.add(root);
  return g;
}

export async function loadLabModels(scene, env) {
  if (!canLoad()) return;
  const dir = 'assets/lab/models/';
  const jobs = {
    fume_hood: (root) => {
      const g = new THREE.Group();
      g.position.set(env.HOOD_POS.x, 0, env.HOOD_POS.z);
      g.rotation.y = -Math.PI / 2;
      g.add(root);
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, env.ROOM.h - 2.6, 24), env.M.metal);
      duct.position.set(0, 2.6 + (env.ROOM.h - 2.6) / 2, -0.08);
      g.add(duct);
      scene.add(g);
      if (env.HOOD_STATIC) env.HOOD_STATIC.visible = false;
    },
    gas_cylinder: (root) => {
      const g = fitModel(root, 'y', 1.22);
      g.position.set(env.GAS_PROC.at[0], 0.04, env.GAS_PROC.at[1]);
      scene.add(g);
      env.GAS_PROC.list.forEach((m) => (m.visible = false));
    },
    waste_bins: (root) => {
      const g = fitModel(root, 'x', 1.0);
      g.position.set(2.85, 0, env.ROOM.z0 + 0.27);
      scene.add(g);
    },
    microscope: (root) => {
      const g = fitModel(root, 'y', 0.3);
      g.position.set(env.ROOM.x1 - 0.34, 0.9, 2.2);
      g.rotation.y = -Math.PI / 2;
      scene.add(g);
    },
  };
  for (const [k, fn] of Object.entries(jobs)) {
    try {
      const gltf = await loader.loadAsync(dir + k + '.glb');
      fn(glbPrep(gltf.scene));
    } catch (e) {
      console.warn('[GLB]', k, e);
    }
  }
}

// ---------- كرة الأمد المرشدة (ELM-0531) ----------
const guideBodyMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uP: { value: 0 } },
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float uT; uniform float uP; varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
    void main(){ vec3 n=normalize(vP); float g=.5+.5*n.y; vec3 c=mix(vec3(.04,.05,.16),vec3(.20,.09,.38),g);
      c+=vec3(.05,.12,.30)*smoothstep(.2,1.,sin(n.x*3.+uT*.3)*sin(n.z*2.5-uT*.2));
      vec3 q=floor(n*38.); float s=step(.985,h(q)); c+=s*vec3(1.,.92,.7)*(.55+.45*sin(uT*3.+h(q+1.)*30.));
      float f=pow(1.-max(dot(vN,vV),0.),2.5); c+=f*vec3(.85,.66,.25)*(.2+.3*uP); gl_FragColor=vec4(c,1.); }`,
});

function haloTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,214,120,.28)');
  gr.addColorStop(0.45, 'rgba(201,162,39,.09)');
  gr.addColorStop(1, 'rgba(124,58,237,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** المرشد الطائر: يتبع target بنعومة، ويواجه المتعلم، وينبض حين يتكلم الراوي */
export class AmadGuide {
  constructor(scene) {
    this.size = 0.11;
    this.g = new THREE.Group();
    this.target = new THREE.Vector3(0, 1.4, -0.8);
    this.pos = this.target.clone();
    this.pulse = 0;
    this.talking = false;
    // بديل مؤقت حتى يُحمَّل النموذج
    this.fallback = new THREE.Mesh(
      new THREE.SphereGeometry(this.size / 2, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x3b1a80, emissiveIntensity: 1.2 })
    );
    this.g.add(this.fallback);
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haloTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45 })
    );
    this.halo.scale.setScalar(this.size * 1.8);
    this.halo.renderOrder = 3;
    this.g.add(this.halo);
    const N = 36;
    this.seed = [];
    for (let i = 0; i < N; i++) this.seed.push([Math.random() * Math.PI * 2, (Math.random() - 0.5) * 1.4, 0.62 + Math.random() * 0.35, 0.4 + Math.random() * 0.9]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.sparks = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xffd27a, size: 0.0038, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.g.add(this.sparks);
    scene.add(this.g);
    this.load();
  }

  async load() {
    if (!canLoad()) return;
    try {
      const gl = await loader.loadAsync('assets/amad/ELM-0531_amad_sphere.glb');
      const root = gl.scene;
      const sz = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
      root.scale.setScalar(this.size / Math.max(sz.x, sz.y, sz.z));
      root.position.sub(new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3()));
      root.traverse((o) => {
        if (!o.isMesh) return;
        if (o.material?.name === 'body') o.material = guideBodyMat;
        else if (o.material) o.material.envMapIntensity = 1.3;
        o.renderOrder = 4;
      });
      this.g.remove(this.fallback);
      this.g.add(root);
    } catch (e) {
      console.warn('[guide]', e);
    }
  }

  update(dt, t, eye) {
    this.pos.lerp(this.target, 1 - Math.exp(-dt * 2.4));
    this.pulse += ((this.talking ? 1 : 0) - this.pulse) * Math.min(1, dt * 6);
    this.g.position.copy(this.pos);
    this.g.position.y += 0.012 * Math.sin(t * 1.7);
    this.g.lookAt(eye);
    this.g.rotateZ(0.12 * Math.sin(t * 0.8));
    this.g.scale.setScalar(1 + 0.05 * this.pulse * (0.5 + 0.5 * Math.sin(t * 9)));
    guideBodyMat.uniforms.uT.value = t;
    guideBodyMat.uniforms.uP.value = this.pulse;
    this.halo.material.opacity = 0.3 + 0.18 * this.pulse + 0.04 * Math.sin(t * 2.2);
    const a = this.sparks.geometry.attributes.position;
    const R = this.size;
    for (let i = 0; i < this.seed.length; i++) {
      const [ph, y, r, sp] = this.seed[i];
      const ang = ph + t * sp;
      a.setXYZ(i, Math.cos(ang) * r * R, y * R * 0.5 + 0.01 * Math.sin(t * 2 + ph), Math.sin(ang) * r * R);
    }
    a.needsUpdate = true;
  }
}

// ---------- يدا تحكم Quest 3 (ELM-0532 يسار، ELM-0533 يمين) ----------
const CTRL_GLB = {
  left: 'assets/xr-controllers/ELM-0532_meta_quest_touch_plus_left.glb',
  right: 'assets/xr-controllers/ELM-0533_meta_quest_touch_plus_right.glb',
};
const ctrlCache = {};
const CTRL_SRC = (k) =>
  /trigger/.test(k) ? ['b', 0] : /squeeze/.test(k) ? ['b', 1] : /thumbstick_xaxis/.test(k) ? ['a', 2] : /thumbstick_yaxis/.test(k) ? ['a', 3]
    : /thumbstick/.test(k) ? ['b', 3] : /^[ax]_button/.test(k) ? ['b', 4] : /^[by]_button/.test(k) ? ['b', 5] : /^thumbrest/.test(k) ? ['b', 6] : null;

function ctrlParts(root) {
  const out = [];
  root.traverse((o) => {
    const m = o.name.match(/^(.*)_value$/);
    if (!m) return;
    const mn = root.getObjectByName(m[1] + '_min');
    const mx = root.getObjectByName(m[1] + '_max');
    const src = CTRL_SRC(m[1]);
    if (mn && mx && src) out.push({ v: o, mn, mx, src });
  });
  return out;
}

/** يركّب نموذج الأمد على فضاء القبضة؛ fallback نموذج three الافتراضي إن تعذر التحميل */
export function attachAmadController(grip, fallback) {
  grip.add(fallback);
  grip.addEventListener('connected', (e) => {
    const d = e.data;
    grip.userData.gp = d.gamepad;
    const hand = d.handedness;
    if (d.hand || !CTRL_GLB[hand] || !canLoad()) return;
    if (grip.userData.amad) {
      grip.userData.amad.visible = true;
      return;
    }
    (ctrlCache[hand] ||= loader.loadAsync(CTRL_GLB[hand]).then((g) => g.scene))
      .then((s) => {
        const m = s.clone(true);
        grip.add(m);
        grip.userData.amad = m;
        grip.userData.parts = ctrlParts(m);
        grip.remove(fallback);
      })
      .catch((err) => console.warn('[ctrl]', err));
  });
  grip.addEventListener('disconnected', () => {
    grip.userData.gp = null;
    if (grip.userData.amad) grip.userData.amad.visible = false;
  });
}

/** تحريك الأزرار والزناد والعصا في النموذج حسب الضغط */
export function animateController(grip) {
  const gp = grip.userData.gp;
  if (!gp || !grip.userData.parts) return;
  for (const p of grip.userData.parts) {
    const [k, i] = p.src;
    let v = 0;
    if (k === 'b') {
      const b = gp.buttons[i];
      v = b ? b.value || (b.pressed ? 1 : 0) : 0;
    } else v = ((gp.axes[i] ?? 0) + 1) / 2;
    p.v.position.lerpVectors(p.mn.position, p.mx.position, v);
    p.v.quaternion.slerpQuaternions(p.mn.quaternion, p.mx.quaternion, v);
  }
}
