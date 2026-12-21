import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, answer } from '../src/engine/guide.ts';
import { examples } from '../src/engine/examples.ts';
import { analyze } from '../src/engine/solver.ts';
const model = examples[0].model;
const result = analyze(model);
const ctx = { model, result, error: '', selected: 'M2' };
test('guide routes natural questions', () => {
  for (const [q, topic] of Object.entries({
    'where is peak bending': 'moment',
    'what are the reactions': 'reactions',
    'how can I reduce deflection': 'ideas',
    'why is it unstable': 'issue',
    'is this safe under load': 'unknown',
    'weather today': 'unknown',
    'how much does it sway': 'movement',
  }))
    assert.equal(classify(q), topic, q);
});
test('trial uses the selected member without altering the live analysis', () => {
  const original = structuredClone(ctx);
  assert.match(answer('ideas', ctx), /6\.94 mm → 5\.32 mm/);
  assert.deepEqual(ctx, original);
  assert.match(answer('ideas', { ...ctx, selected: 'M1' }), /on M1/);
});
test('invalid models and zero baselines never show stale or infinite changes', () => {
  assert.equal(
    answer('ideas', { ...ctx, result: null, error: 'Disconnected' }).includes('Disconnected'),
    true,
  );
  assert.match(
    answer('compare', { ...ctx, baseline: { ...result, maxDisplacement: 0 } }),
    /was zero/,
  );
});
test('design questions cannot trigger a stiffness suggestion', () => {
  for (const q of [
    'can this safely withstand double load',
    'suggest a safe size',
    'approve the beam design',
  ])
    assert.equal(classify(q), 'unknown');
});
