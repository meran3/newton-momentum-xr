const handler = {
  get(t, p) { if (p in t) return t[p]; if (p === 'then') return undefined; if (p === Symbol.toPrimitive) return () => 0; t[p] = U(); return t[p]; },
  apply() { return U(); }, construct() { return U(); },
};
function U() { return new Proxy(function () {}, handler); }
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
}
export class Vector2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } }
export const MathUtils = { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) };
export const AdditiveBlending = U(), Box3 = U(), BoxGeometry = U(), BufferAttribute = U(), BufferGeometry = U(), CanvasTexture = U(), CapsuleGeometry = U(), CatmullRomCurve3 = U(), Clock = U(), Color = U(), ConeGeometry = U(), CircleGeometry = U(), Quaternion = U(), Object3D = U(), AnimationMixer = U(), CylinderGeometry = U(), DirectionalLight = U(), ExtrudeGeometry = U(), Group = U(), HemisphereLight = U(), LatheGeometry = U(), Line = U(), LineBasicMaterial = U(), Matrix4 = U(), Mesh = U(), MeshBasicMaterial = U(), MeshStandardMaterial = U(), NeutralToneMapping = U(), PMREMGenerator = U(), PerspectiveCamera = U(), Plane = U(), PlaneGeometry = U(), Points = U(), PointsMaterial = U(), Raycaster = U(), Scene = U(), ShaderMaterial = U(), Shape = U(), SphereGeometry = U(), Sprite = U(), SpriteMaterial = U(), TorusGeometry = U(), TorusKnotGeometry = U(), TubeGeometry = U(), WebGLRenderer = U();
export const SRGBColorSpace = 'srgb', DoubleSide = 2, RepeatWrapping = 1000;
