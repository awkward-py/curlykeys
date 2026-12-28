import assert from 'node:assert/strict';
import { test } from 'node:test';
import { questions } from '../src/js/maths.js';

const LEVELS = ['easy', 'medium', 'hard'];

for (const [id, create] of Object.entries(questions)) {
  test(`${id}: answers can be typed on the number pad`, () => {
    for (let i = 0; i < 900; i++) {
      const { question, answer, working } = create(LEVELS[i % 3]);
      assert.match(String(answer), /^\d+$/, question);
      assert.ok(question && working);
    }
  });
}

test('questions written as code give the stated answer', () => {
  for (const id of ['powers', 'modulo', 'bitwise']) {
    for (let i = 0; i < 200; i++) {
      const { question, answer } = questions[id](LEVELS[i % 3]);
      const [left, operator, right] = question.split(' ');
      const [a, b] = [Number(left), Number(right)];
      const expected = { '**': a ** b, '%': a % b, '&': a & b, '|': a | b, '^': a ^ b }[operator];
      assert.equal(answer, expected, question);
    }
  }
});

test('binary and hex convert back to the same number', () => {
  for (let i = 0; i < 200; i++) {
    const hex = questions.hex(LEVELS[i % 3]);
    assert.equal(hex.answer, Number(hex.question.split(' ')[0]));
    const binary = questions.binary(LEVELS[i % 3]);
    const [value] = binary.question.split(' ');
    const expected = value.startsWith('0b') ? Number(value) : Number(value).toString(2);
    assert.equal(binary.answer, expected);
  }
});
