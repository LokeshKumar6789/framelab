import { analyze } from './solver.ts';
import type { Model, Analysis } from './types.ts';

const training = {
  summary: 'overview summary results explain numbers analysis highlights help understand output',
  moment: 'moment moments bending bmd hogging sagging flexure',
  shear: 'shear sfd shearing transverse',
  axial: 'axial tension compression normal force',
  movement: 'displacement deflection sway movement moves deformation sag deflect drift',
  supports: 'supports support pin roller fixed restraints boundary',
  reactions: 'reactions reaction rx ry rm equilibrium balance',
  load: 'loads loading load udl gravity distributed q direction',
  compare: 'compare baseline changed difference before after comparison',
  ideas:
    'suggest suggestions suggestion explore try experiment improve reduce stiffness inertia stiffer rigid next ideas',
  verify:
    'verification validation accuracy assumptions limitations benchmarks method solver validate',
  export: 'export save csv download import json',
  issue: 'error unstable instability mechanism failing failed fix warning warnings problem solve',
  unknown: '',
};
export type Topic = keyof typeof training;
const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
const topics = Object.keys(training) as Topic[];
// Cosine nearest-centroid retrieval over character trigrams tolerates small spelling errors.
function vector(s: string) {
  const out = new Map<string, number>();
  for (const w of words(s)) {
    const padded = '^' + w + '$';
    for (let i = 0; i < w.length; i++) {
      const k = padded.slice(i, i + 3);
      out.set(k, (out.get(k) ?? 0) + 1);
    }
  }
  const norm = Math.hypot(...out.values()) || 1;
  return new Map([...out].map(([k, v]) => [k, v / norm]));
}
const centers = topics.map((topic) => ({ topic, v: vector(training[topic]) }));
const designRequest =
  /\b(safe|unsafe|safely|safety|withstand|permissible|failure|fail|certify|capacity|compliant|compliance|approval|approve|size|sizing|collapse|allowable|adequate|design)\b/i;
export function classify(s: string): Topic {
  if (designRequest.test(s)) return 'unknown';
  if (/\b(reduce|improve|suggest|experiment|double)\b/i.test(s)) return 'ideas';
  let best: Topic = 'unknown',
    score = 0.13;
  const query = vector(s.slice(0, 300));
  for (const { topic, v } of centers) {
    const similarity = [...query].reduce((a, [k, x]) => a + x * (v.get(k) ?? 0), 0);
    const exact = words(s).some((w) => training[topic].split(' ').includes(w));
    const rank = similarity + (exact ? 1 : 0);
    if (rank > score) {
      score = rank;
      best = topic;
    }
  }
  return best;
}
export type Context = {
  model: Model;
  result: Analysis | null;
  error: string;
  baseline?: Analysis;
  selected?: string;
};
const fmt = (x: number) => (x !== 0 && Math.abs(x) < 0.005 ? x.toExponential(2) : x.toFixed(2));
const mm = (a: Analysis) => fmt(a.maxDisplacement * 1000) + ' mm';
const peaks = (a: Analysis) =>
  mm(a) +
  ' displacement · ' +
  fmt(a.maxMoment) +
  ' kN·m bending · ' +
  fmt(a.maxShear) +
  ' kN shear';
export function answer(topic: Topic, { model, result: r, error, baseline, selected }: Context) {
  if (topic === 'export')
    return 'Save the model as JSON to reopen it later. Export results CSV saves calculated values for a spreadsheet. Resolve any model errors before exporting results.';
  if (topic === 'verify')
    return 'Open Validation to check five analytical examples. Method shows the stiffness equations. The model assumes small movements and linear elastic behaviour. Passing benchmarks does not verify a particular structure.';
  if (!r)
    return (
      'Analysis paused. ' +
      error +
      ' Review connectivity, restraints and member properties before interpreting results.'
    );
  switch (topic) {
    case 'summary':
      return (
        'Current peaks across the model\n' +
        peaks(r) +
        '\nDisplacement is sampled along members. The three peaks may occur at different locations.'
      );
    case 'movement':
      return (
        'Peak sampled displacement is ' +
        mm(r) +
        '. This combines horizontal and vertical movement. Use Double inertia to test a stiffness change. The deflected shape is magnified for visibility. Compare the numerical values when changing stiffness.'
      );
    case 'moment':
    case 'shear':
    case 'axial': {
      const [key, unit, why] =
        topic === 'moment'
          ? ['maxMoment', 'kN·m', 'Bending moment describes the turning effect within a member.']
          : topic === 'shear'
            ? ['maxShear', 'kN', 'Shear acts across the member.']
            : ['maxAxial', 'kN', 'Axial force acts along the member.'];
      const field = key as 'maxMoment' | 'maxShear' | 'maxAxial';
      const peak = Math.max(...r.members.map((m) => m[field]));
      return (
        why +
        ' Peak magnitude is ' +
        fmt(peak) +
        ' ' +
        unit +
        (peak
          ? ' on ' +
            r.members
              .filter((m) => m[field] === peak)
              .map((m) => m.id)
              .join(', ')
          : '') +
        '. Open the corresponding diagram to see how it varies.'
      );
    }
    case 'reactions':
      return (
        'Support reactions balance applied loads. Positive forces point right and up. Positive moments act counterclockwise.\n' +
        r.nodes
          .filter((n) => model.nodes.some((m) => m.id === n.id && m.support !== 'free'))
          .map(
            (n) =>
              n.id +
              '   Rx ' +
              fmt(n.rx) +
              ' kN · Ry ' +
              fmt(n.ry) +
              ' kN · M ' +
              fmt(n.rm) +
              ' kN·m',
          )
          .join('\n')
      );
    case 'supports':
      return 'A pin restrains both translations and allows rotation. A fixed support also restrains rotation. Roller Y blocks vertical movement and Roller X blocks horizontal movement. Capture a baseline before changing a restraint.';
    case 'load':
      return 'Nodal forces use global X and Y. Distributed load q acts along the member’s local y axis in kN/m. For a horizontal member drawn left to right, negative q acts downward. Check the arrows after reversing endpoints.';
    case 'compare':
      return baseline
        ? 'Baseline → current\n' +
            peaks(baseline) +
            '\n' +
            peaks(r) +
            (baseline.maxDisplacement
              ? '\nPeak displacement change ' +
                fmt(100 * (r.maxDisplacement / baseline.maxDisplacement - 1)) +
                '%.'
              : '\nThe baseline displacement was zero.')
        : 'Click Capture baseline, change one input, then ask again. Try changing only a member’s inertia so you can isolate its effect.';
    case 'ideas': {
      const m =
        model.members.find((x) => x.id === selected) ??
        model.members.reduce((a, b) => (b.i < a.i ? b : a));
      try {
        const next = analyze({
          ...model,
          members: model.members.map((x) => (x === m ? { ...x, i: x.i * 2 } : x)),
        });
        return (
          'Experiment · double I on ' +
          m.id +
          ' only (' +
          fmt(m.i) +
          ' → ' +
          fmt(2 * m.i) +
          ' cm⁴). This doubles its bending stiffness EI.\nPeak displacement   ' +
          mm(r) +
          ' → ' +
          mm(next) +
          '\nPeak bending   ' +
          fmt(r.maxMoment) +
          ' → ' +
          fmt(next.maxMoment) +
          ' kN·m\nSolved on a copy. Select another member to try it there.' +
          next.warnings.map((w) => '\n' + w).join('')
        );
      } catch {
        return 'Doubling inertia exceeds the solver’s limits for this trial. Capture a baseline and try a smaller change.';
      }
    }
    case 'issue':
      return (
        r.warnings.join('\n') ||
        'The solver reports no warnings. If the shape looks unexpected, check load directions, restraint axes, units and which nodes share an endpoint.'
      );
    default:
      return 'Try asking “Where is peak bending?”, “What are the reactions?” or “What should I try next?” I can explain model results and experiments, but cannot check capacity or approve designs.';
  }
}
