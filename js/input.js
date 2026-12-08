import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { attachAmadController, animateController } from './amadAssets.js';

/**
 * تفاعل موحد: الفأرة/اللمس في المتصفح وأذرع التحكم في النظارة.
 * كل معالج: { objects, click(hit), hover(hit|null), dragStart(hit) => (deltaWorld) => void, dragEnd() }
 */
export class Input {
  constructor(renderer, camera, scene, controls) {
    this.renderer = renderer;
    this.camera = camera;
    this.scene = scene;
    this.controls = controls;
    this.handlers = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.sources = new Map(); // id -> state
    this.setupMouse();
    this.setupXR();
  }

  setHandlers(list) {
    for (const s of this.sources.values()) {
      if (s.hoverHandler?.hover) s.hoverHandler.hover(null);
      s.hoverHandler = null;
      if (s.drag) s.drag.handler.dragEnd?.();
      s.drag = null;
      s.pressed = null;
    }
    this.handlers = list.filter(Boolean);
  }

  addHandler(h) {
    this.handlers.push(h);
  }

  removeHandler(h) {
    this.handlers = this.handlers.filter((x) => x !== h);
    for (const s of this.sources.values()) {
      if (s.hoverHandler === h) {
        h.hover?.(null);
        s.hoverHandler = null;
      }
    }
  }

  pick(raycaster) {
    const objs = [];
    const owner = new Map();
    for (const h of this.handlers) {
      for (const o of h.objects) {
        if (!o) continue;
        o.traverse((c) => {
          if (c.isMesh) {
            objs.push(c);
            owner.set(c, h);
          }
        });
      }
    }
    const hits = raycaster.intersectObjects(objs, false).filter((h) => isVisible(h.object));
    // الأجسام الشفافة الكبيرة (القارورة، الهواء) لها أولوية أقل حتى لا تحجب ما بداخلها
    const hit = hits.find((h) => !h.object.userData.lowPriority) || hits[0];
    return hit ? { hit, handler: owner.get(hit.object) } : null;
  }

  // ---------- الفأرة ----------
  setupMouse() {
    const el = this.renderer.domElement;
    const src = { id: 'mouse' };
    this.sources.set('mouse', src);
    const setRay = (e) => {
      const r = el.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      return this.raycaster;
    };
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (this.renderer.xr.isPresenting) return;
        const p = this.pick(setRay(e));
        if (!p) return;
        if (this.controls) this.controls.enabled = false;
        src.downAt = { x: e.clientX, y: e.clientY };
        this.press(src, p, this.raycaster.ray, this.camera.getWorldDirection(new THREE.Vector3()));
        el.setPointerCapture?.(e.pointerId);
      },
      { capture: true }
    );
    el.addEventListener('pointermove', (e) => {
      if (this.renderer.xr.isPresenting) return;
      const ray = setRay(e).ray;
      if (src.drag) this.dragMove(src, ray);
      else this.hover(src, this.pick(this.raycaster));
      el.style.cursor = src.hoverHandler ? 'pointer' : 'default';
    });
    el.addEventListener('pointerup', (e) => {
      if (this.renderer.xr.isPresenting) return;
      const moved = src.downAt ? Math.hypot(e.clientX - src.downAt.x, e.clientY - src.downAt.y) : 99;
      const p = this.pick(setRay(e));
      this.release(src, p, moved < 12);
      if (this.controls) this.controls.enabled = true;
    });
  }

  // ---------- أذرع النظارة ----------
  setupXR() {
    const factory = new XRControllerModelFactory();
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
    for (let i = 0; i < 2; i++) {
      const controller = this.renderer.xr.getController(i);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xc9a227 }));
      line.scale.z = 3;
      controller.add(line);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: 0xc9a227 }));
      dot.visible = false;
      this.scene.add(dot);
      this.scene.add(controller);
      const grip = this.renderer.xr.getControllerGrip(i);
      attachAmadController(grip, factory.createControllerModel(grip));
      this.scene.add(grip);
      (this.grips ||= []).push(grip);
      const src = { id: 'xr' + i, controller, line, dot, gamepad: null };
      this.sources.set(src.id, src);
      controller.addEventListener('connected', (e) => (src.gamepad = e.data?.gamepad || null));
      controller.addEventListener('selectstart', () => {
        const rc = this.xrRay(src);
        const p = this.pick(rc);
        if (p) {
          this.lastSrc = src;
          this.haptic('press', src);
          this.press(src, p, rc.ray, rc.ray.direction);
          if (src.drag) this.haptic('grab', src);
        }
      });
      controller.addEventListener('selectend', () => {
        const p = this.pick(this.xrRay(src));
        this.release(src, p, true);
      });
      controller.addEventListener('disconnected', () => {
        if (src.drag) src.drag.handler.dragEnd?.();
        src.drag = null;
      });
    }
  }

  /** اهتزاز يد التحكم: press | grab | ok | no */
  haptic(kind, src = this.lastSrc) {
    const act = src?.gamepad?.hapticActuators?.[0];
    if (!act?.pulse) return;
    const P = { press: [0.25, 25], grab: [0.45, 45], ok: [0.6, 90], no: [0.9, 60] }[kind];
    if (!P) return;
    try {
      act.pulse(P[0], P[1]);
      if (kind === 'no') setTimeout(() => act.pulse(P[0], P[1]), 140);
    } catch {}
  }

  xrRay(src) {
    const m = new THREE.Matrix4().extractRotation(src.controller.matrixWorld);
    this.raycaster.ray.origin.setFromMatrixPosition(src.controller.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(m);
    return this.raycaster;
  }

  update() {
    if (!this.renderer.xr.isPresenting) return;
    for (const g of this.grips || []) animateController(g);
    for (const src of this.sources.values()) {
      if (!src.controller) continue;
      const rc = this.xrRay(src);
      if (src.drag) {
        this.dragMove(src, rc.ray);
        continue;
      }
      const p = this.pick(rc);
      this.hover(src, p);
      if (p) {
        src.line.scale.z = p.hit.distance;
        src.dot.visible = true;
        src.dot.position.copy(p.hit.point);
      } else {
        src.line.scale.z = 3;
        src.dot.visible = false;
      }
    }
  }

  // ---------- منطق مشترك ----------
  hover(src, p) {
    const h = p?.handler || null;
    if (src.hoverHandler && src.hoverHandler !== h) src.hoverHandler.hover?.(null);
    src.hoverHandler = h;
    if (h) h.hover?.(p.hit);
  }

  press(src, p, ray, viewDir) {
    src.pressed = p;
    if (p.handler.dragStart) {
      const fn = p.handler.dragStart(p.hit);
      if (fn) {
        const normal = viewDir.clone().negate();
        normal.y = 0;
        if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
        normal.normalize();
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, p.hit.point);
        src.drag = { handler: p.handler, fn, plane, start: p.hit.point.clone() };
      }
    }
  }

  dragMove(src, ray) {
    const pt = new THREE.Vector3();
    if (ray.intersectPlane(src.drag.plane, pt)) src.drag.fn(pt.sub(src.drag.start));
  }

  release(src, p, isClick) {
    if (src.drag) {
      src.drag.handler.dragEnd?.();
      src.drag = null;
      src.pressed = null;
      return;
    }
    if (isClick && p && src.pressed && p.handler === src.pressed.handler) p.handler.click?.(p.hit);
    src.pressed = null;
  }
}

function isVisible(o) {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}

/** معالج للوحة نصوص */
export function panelHandler(panel) {
  return {
    objects: [panel.mesh],
    hover: (hit) => panel.setHover(hit ? panel.buttonAt(hit.uv) : null),
    click: (hit) => {
      const id = panel.buttonAt(hit.uv);
      if (id && panel.onButton) panel.onButton(id);
    },
  };
}
