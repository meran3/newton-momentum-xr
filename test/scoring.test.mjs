import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createScorer, findErrorsFraction, attemptFactor } from '../js/scoring.js';

const pkg = JSON.parse(readFileSync(new URL('../data/experience.json', import.meta.url)));
const rules = pkg.scoring;

// مجموع max لكل مشهد يطابق مجموع بنوده غير recorded_only
for (const s of rules.scenes) {
  const sum = s.items.filter((i) => !i.recorded_only).reduce((a, i) => a + i.max, 0);
  assert.equal(sum, s.max, 'max mismatch in ' + s.title);
}

const all = rules.scenes.flatMap((s) => s.items);

// طالب مثالي
{
  const sc = createScorer(rules);
  for (const i of all) sc.record(i.id, { fraction: 1, correct: true });
  const s = sc.summary();
  assert.equal(s.performance.ratio, 1);
  assert.equal(s.quiz.ratio, 1);
  assert.equal(s.passed, true);
  assert.equal(s.scoreMax, 30 + 80 + 50 + 110);
}

// بند حرج صفر => رسوب وسقف 0.5
{
  const sc = createScorer(rules);
  for (const i of all) sc.record(i.id, { fraction: 1, correct: true });
  const crit = all.find((i) => i.critical && i.method === 'AM-01');
  sc.record(crit.id, { fraction: 0, correct: false });
  const s = sc.summary();
  assert.equal(s.criticalOpen, true);
  assert.equal(s.passed, false);
  assert.ok(s.composite <= 0.5);
}

// بند المشهد الأول الحرج لا يُسقط الطالب افتراضياً، ويُسقطه عند التفعيل
{
  const base = rules.scenes[0].items.find((i) => i.critical);
  for (const flag of [false, true]) {
    const sc = createScorer(rules, { baselineCriticalCounts: flag });
    for (const i of all) sc.record(i.id, { fraction: 1, correct: true });
    sc.record(base.id, { fraction: 0, correct: false });
    assert.equal(sc.summary().passed, !flag);
  }
}

// معاملات المحاولة وخصم التلميح
{
  const scene = rules.scenes[2];
  assert.equal(attemptFactor(scene, 1), 1);
  assert.equal(attemptFactor(scene, 2), 0.5);
  assert.equal(attemptFactor(scene, 5), 0);
  const sc = createScorer(rules);
  const item = scene.items[0]; // max 20
  assert.equal(sc.record(item.id, { fraction: 1, attempt: 2, hintsUsed: 1 }).score, 9); // 20*.5*.9
  assert.equal(sc.record(item.id, { fraction: 1, attempt: 1, hintsUsed: 2 }).score, 15);
  // المشهد الختامي لا يسمح بالتلميح => لا خصم
  const q = rules.scenes[4].items[0];
  assert.equal(sc.record(q.id, { fraction: 1, hintsUsed: 3 }).score, 20);
}

// اكتشاف الأخطاء
{
  const c = rules.config;
  assert.equal(findErrorsFraction(c, { found: 2, targets: 2, falseAlarms: 1, shown: 4 }), 1);
  assert.equal(findErrorsFraction(c, { found: 2, targets: 2, falseAlarms: 2, shown: 4 }), 0.75);
  assert.equal(findErrorsFraction(c, { found: 1, targets: 2, falseAlarms: 0, shown: 4 }), 0.5);
}

// حد النجاح: أداء 100% واختبار 40% => رسوب (min_quiz 0.5)
{
  const sc = createScorer(rules);
  for (const i of all) sc.record(i.id, { fraction: 1, correct: true });
  const quizItems = rules.scenes[4].items.filter((i) => !i.recorded_only && !i.critical);
  // 110 الكلي، نصفر 4 أسئلة غير حرجة (80) => 30/110
  for (const i of quizItems.slice(0, 4)) sc.record(i.id, { fraction: 0 });
  const s = sc.summary();
  assert.ok(s.quiz.ratio < 0.5);
  assert.equal(s.passed, false);
}

const st = createScorer(rules);
for (const i of all) st.record(i.id, { fraction: 1, correct: true });
assert.equal(st.finalStatements().at(-1).verb, 'passed');
console.log('scoring tests passed');
