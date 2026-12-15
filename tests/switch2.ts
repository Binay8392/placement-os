import assert from 'node:assert/strict';
import { generateSwitch2, reorder } from '../src/features/game-arena/games/Switch2/generator';
import { DIFFICULTIES } from '../src/features/game-arena/types';
import { validateAnswer } from '../src/features/game-arena/scoring';

assert.equal(reorder([...'O+TS'], '3412').join(''), 'TSO+');
assert.equal(reorder(reorder([...'OS%+XT'], '426315'), '563142').join(''), 'OXT+%S');
for (const difficulty of DIFFICULTIES) {
  for (let i = 0; i < 200; i++) {
    const q = generateSwitch2(difficulty, String(i));
    const { source, first, target } = q.metadata;
    const middle = first ? reorder(source, first) : source;
    const choices = q.options!.map((o) => o.value);
    assert.equal(new Set(choices).size, 4);
    assert.notDeepEqual(source, target);
    for (const choice of choices) {
      assert.equal([...choice].sort().join(''), '123456'.slice(0, source.length));
      assert.equal(validateAnswer(q, choice), reorder(middle, choice).join() === target.join());
    }
    assert.equal(choices.filter((c) => validateAnswer(q, c)).length, 1);
  }
}
console.log('Switch 2 reference puzzles and 1000 generated rounds passed');
