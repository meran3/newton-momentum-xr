// محاكاة طالب يمر على كل اللقطات بدون رسوميات.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Flow } from '../js/flow.js';
import { createScorer } from '../js/scoring.js';

const pkg = JSON.parse(readFileSync(new URL('../data/experience.json', import.meta.url)));
const correctOf = new Map(pkg.scenes.flatMap((s) => s.shots.flatMap((sh) => sh.options.map((o) => [o.id, o.value === 1]))));

function makeEnv() {
  const obj = (name) => ({ name, getWorldPosition: (v) => v.set(0, 1, 0), visible: true });
  const panel = { content: null, onButton: null, set(c) { this.content = c; }, update() {} };
  const people = Object.fromEntries(['skater', 'heavy', 'puller', 'helper'].map((k) => [k, { wrap: obj(k), skates: [], local: () => new Vector3() }]));
  const tools = Object.fromEntries(['safety', 'scale', 'watch', 'skates', 'tape', 'stick'].map((k) => [k, { traverse() {}, name: k }]));
  const lane = {
    ready: Promise.resolve(), people, tools, girl: { wrap: obj('girl'), local: () => new Vector3() }, root: { add() {}, remove() {} }, scale: obj('scale'), ball: obj('ball'),
    data: { state: { rows: { light: {}, heavy: {} } }, set(p) { Object.assign(this.state, p); } },
    setup(m) { this.mode = m; },
    pull: async () => {}, throwBall: async () => {},
    errorTargets() { return { gear: [people.skater.wrap], slope: [obj('ramp')], tape: [obj('tape')], stick: [obj('stick')] }; },
  };
  const lab = {
    screen: { set() {}, setDrawer() {} }, orbTarget: new Vector3(), setPush() {},
    env: { LANE: { z: 5.2 }, markX: (m) => m },
  };
  const figure = { mesh: { visible: false, position: new Vector3() }, setDrawer() {} };
  const input = { handlers: [], setHandlers(l) { this.handlers = l; }, renderer: { xr: { isPresenting: false } } };
  const loco = { station: 'entry', async goTo(s) { this.station = s; } };
  return { panel, lane, lab, figure, input, loco };
}

async function simulate({ wrongFirst, label }) {
  const env = makeEnv();
  const scorer = createScorer(pkg.scoring);
  const flow = new Flow({ pkg, scorer, ...env, panelHandler: { objects: [] } });
  let done = false;
  flow.run(1).then(() => (done = true));
  const tried = new Set();
  const stations = new Set();
  let steps = 0;
  while (!done && steps++ < 3000) {
    await new Promise((r) => setTimeout(r, 3));
    stations.add(env.loco.station);
    const c = env.panel.content;
    if (!c) continue;
    // اكتشف خطأين: معالجات النقر في الممر
    const hs = env.input.handlers;
    if (!env.panel.onButton && hs.length === 5 && hs[1].objects.includes(env.lane.people.skater.wrap)) {
      if (wrongFirst) hs[3].click({ object: hs[3].objects[0], point: new Vector3() });
      hs[1].click({ object: hs[1].objects[0], point: new Vector3() });
      hs[2].click({ object: hs[2].objects[0], point: new Vector3() });
      continue;
    }
    if (!env.panel.onButton) continue;
    const btns = c.buttons || [];
    const ids = btns.filter((b) => b.state !== 'disabled').map((b) => b.id);
    if (c.header === 'النتيجة') break;
    if (process.env.TRACE) console.log(steps, c.header, ids.join(',').slice(0, 120));
    const press = (id) => env.panel.onButton(id);
    const action = ['start', 'go', 'next', 'show'].find((a) => ids.includes(a));
    if (action) { press(action); await new Promise((r) => setTimeout(r, 2)); continue; }
    if (ids.includes('r1')) { press(wrongFirst ? 'r2' : 'r1'); continue; }
    const pBtn = btns.find((b) => b.id.startsWith('p:') && b.state !== 'correct')?.id;
    if (pBtn) { press(pBtn); continue; }
    const sBtns = ids.filter((i) => i.startsWith('s:'));
    if (sBtns.length) {
      const picked = btns.filter((b) => b.state === 'selected').length;
      if (wrongFirst && !tried.has('order')) { tried.add('order'); press('s:' + (picked + 1)); continue; }
      press('s:' + picked);
      continue;
    }
    const opts = ids.filter((i) => correctOf.has(i));
    if (opts.length) {
      const wrong = opts.find((i) => !correctOf.get(i) && !tried.has(i));
      if (wrongFirst && wrong && !tried.has('q:' + c.voice)) { tried.add(wrong); tried.add('q:' + c.voice); press(wrong); continue; }
      press(opts.find((i) => correctOf.get(i)) || opts[0]);
      continue;
    }
    if (ids.includes('hint')) { press('hint'); continue; }
    throw new Error('عالق في: ' + JSON.stringify(c).slice(0, 300));
  }
  const s = scorer.summary();
  console.log(label, {
    steps, perf: s.performance, quiz: s.quiz, composite: s.composite.toFixed(3), passed: s.passed,
    criticalOpen: s.openCritical, recorded: scorer.results.size, prePost: s.prePost.map((p) => p.correct), stations: [...stations],
  });
  return { s, scorer, stations };
}

const perfect = await simulate({ wrongFirst: false, label: 'طالب متقن' });
assert.equal(perfect.s.passed, true);
assert.equal(perfect.s.performance.ratio, 1);
assert.equal(perfect.s.quiz.ratio, 1);
assert.equal(perfect.scorer.results.size, 17); // كل بنود التقييم
assert.deepEqual([...perfect.stations].sort(), ['bench', 'entry', 'lane']);
const weak = await simulate({ wrongFirst: true, label: 'طالب يخطئ أولاً' });
assert.ok(weak.s.performance.ratio < 1);
console.log('flow simulation passed');
process.exit(0);
