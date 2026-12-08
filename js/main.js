import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { CONFIG } from './config.js';
import { Panel, FONT, ScreenText } from './textPanel.js';
import { Lab } from './lab.js';
import { LaneRig } from './lane.js';
import { Input, panelHandler } from './input.js';
import { createScorer } from './scoring.js';
import { Flow } from './flow.js';
import { Locomotion, STANDS } from './locomotion.js';

const status = document.getElementById('status');
const setStatus = (t) => status && (status.textContent = t);

async function loadFonts() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load(`400 32px ${FONT}`), document.fonts.load(`700 32px ${FONT}`)]),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch {}
}

async function main() {
  setStatus('جارٍ التحميل…');
  const [pkg] = await Promise.all([fetch('data/experience.json').then((r) => r.json()), loadFonts()]);
  const title = CONFIG.TITLE || pkg.project.title;
  document.title = title + ' · مختبر العلوم الغامر';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  document.getElementById('app').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(window.innerWidth < window.innerHeight ? 78 : 60, window.innerWidth / window.innerHeight, 0.02, 60);
  // حركة كإنسان: التفات من نقطة ثابتة ونقاط وقوف بارتفاع العين (انظري CLAUDE.md)
  const loco = new Locomotion(renderer, camera, scene);

  const lab = new Lab(scene, renderer);
  const lane = new LaneRig(scene, lab.env);

  // بطاقة رسم صغيرة في الممر (سؤال البداية: يد تدفع الحائط وسهمان)
  const figure = new ScreenText(0.95, 0.46, 1024, 'board');
  const eye = STANDS.lane.pos.clone().setY(1.6);
  figure.mesh.position.set(eye.x + 1.35, 1.98, eye.z - 0.05);
  figure.mesh.lookAt(eye);
  figure.mesh.visible = false;
  scene.add(figure.mesh);

  const panel = new Panel({ width: 0.66, height: 0.78, px: 1400 });
  scene.add(panel.mesh);
  loco.attachPanel(panel.mesh);
  loco.place('entry');

  const input = new Input(renderer, camera, scene, loco);
  const pHandler = panelHandler(panel);
  input.setHandlers([pHandler]);

  const scorer = createScorer(pkg.scoring, { baselineCriticalCounts: CONFIG.BASELINE_CRITICAL_COUNTS });
  const flow = new Flow({ pkg, scorer, panel, lab, lane, figure, input, panelHandler: pHandler, loco });

  document.body.appendChild(VRButton.createButton(renderer));
  setStatus('');

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = window.innerWidth < window.innerHeight ? 78 : 60;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  const eyePos = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05) * (CONFIG.DEBUG ? window.__speed || 1 : 1);
    (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera).getWorldPosition(eyePos);
    lab.update(dt, eyePos);
    lane.update(dt);
    input.update();
    loco.update(dt);
    renderer.render(scene, camera);
  });

  if (CONFIG.DEBUG) Object.assign(window, { THREE, scene, camera, renderer, lab, lane, flow, scorer, panel, input, loco });
  const startScene = Number(new URLSearchParams(location.search).get('scene')) || 1;
  flow.run(startScene).catch((e) => {
    console.error(e);
    setStatus('خطأ: ' + e.message);
  });
}

main().catch((e) => {
  console.error(e);
  setStatus('تعذر التشغيل: ' + e.message);
});
