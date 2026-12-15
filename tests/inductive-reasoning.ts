import assert from 'node:assert/strict';
import { generateReasoning } from '../src/features/game-arena/games/InductiveReasoning/generator';
import { DIFFICULTIES } from '../src/features/game-arena/types';

function matches(rule: string, g: number[]) {
  const signature = g.map((x) => g.indexOf(x)).join('');
  if (rule.startsWith('The left')) return [0, 3, 6].every((i) => g[i] === g[i + 2]);
  if (rule.startsWith('The top')) return g.slice(0, 3).join() === g.slice(6).join();
  if (rule.startsWith('Rotating')) return g.every((v, i) => g[8 - i] === v);
  if (rule.startsWith('The two diagonals'))
    return g[0] === g[8] && g[2] === g[6] && new Set([g[1], g[3], g[5], g[7]]).size === 4;
  if (rule.startsWith('Every row')) return ['012120201', '012201120'].includes(signature);
  if (rule.startsWith('Each row is'))
    return signature === (rule.includes('left') ? '012120201' : '012201120');
  if (rule.startsWith('Three matching')) return ['011101110', '002020200'].includes(signature);
  return ['000000000', '000040000', '000333666', '012012012', '010111010', '010101010'].some(
    (s, i) =>
      rule.startsWith(['All', 'Only', 'Each row repeats', 'Each column', 'The same', 'Two shapes'][i]) &&
      signature === s,
  );
}
for (const d of DIFFICULTIES) {
  for (let i = 0; i < 1000; i++) {
    const q = generateReasoning(d, String(i));
    const { examples, choices, rule } = q.metadata;
    assert.equal(new Set([...examples, ...choices].map((g) => g.join())).size, 6);
    assert(
      examples.every((g) => matches(rule, g)),
      rule,
    );
    const valid = choices.flatMap((g, j) => (matches(rule, g) ? ['ABCD'[j]] : []));
    assert.equal(valid.length, 2, rule);
    assert.equal(valid.join('|'), q.correctAnswer);
  }
}

// A retry should test the same concept with a fresh arrangement.
for (const difficulty of DIFFICULTIES) {
  for (let i = 0; i < 100; i++) {
    const original = generateReasoning(difficulty, String(i));
    const retry = generateReasoning(difficulty, 'retry-' + i, original.metadata.rule);
    assert.equal(retry.metadata.rule, original.metadata.rule);
    assert.notDeepEqual(retry.metadata, original.metadata);
    assert.notEqual(retry.id, original.id);
  }
}
