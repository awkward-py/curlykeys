import { pick, plural, randomInt } from './util.js';

const between = (low, high) => low + randomInt(high - low + 1);
const bits = (number) => number.toString(2).padStart(4, '0');
const byLevel = (level, easy, medium, hard) => ({ easy, hard })[level] ?? medium;

/**
 * One function per maths topic. It gets the level: easy, medium or hard. The key is the topic id in content/topics.
 * Each returns a question, its answer and the working shown after a mistake.
 * Answers must be whole numbers that are zero or more, so the number pad can type them.
 */
export const questions = {
  binary(level) {
    const number = between(...byLevel(level, [2, 15], [5, 31], [32, 127]));
    const binary = number.toString(2);
    const sum = [64, 32, 16, 8, 4, 2, 1].filter((place) => number & place).join(' + ');
    return pick([
      { question: `${number} in binary`, answer: binary, working: `${number} = ${sum}` },
      { question: `0b${binary} in decimal`, answer: number, working: `${sum} = ${number}` },
    ]);
  },

  hex(level) {
    const number = between(...byLevel(level, [10, 47], [16, 255], [256, 1023]));
    const digits = number.toString(16).toUpperCase();
    const parts = [...digits].map((digit, index) => {
      const place = 16 ** (digits.length - 1 - index);
      return place === 1 ? parseInt(digit, 16) : `${parseInt(digit, 16)} × ${place}`;
    });
    return {
      question: `0x${digits} in decimal`,
      answer: number,
      working: `${parts.join(' + ')} = ${number}`,
    };
  },

  powers(level) {
    const exponent = between(...byLevel(level, [1, 6], [3, 12], [8, 16]));
    const [anchor, value] = exponent >= 10 ? ['2¹⁰', 1024] : ['2¹', 2];
    const steps = exponent - (exponent >= 10 ? 10 : 1);
    return {
      question: `2 ** ${exponent}`,
      answer: 2 ** exponent,
      working: steps
        ? `Start at ${anchor} = ${value} and double ${steps} ${plural(steps, 'time')}`
        : `${anchor} is ${value}`,
    };
  },

  modulo(level) {
    const divisor = between(...byLevel(level, [2, 5], [3, 9], [7, 16]));
    const number = divisor + between(...byLevel(level, [1, 20], [5, 44], [40, 150]));
    const times = Math.floor(number / divisor);
    return {
      question: `${number} % ${divisor}`,
      answer: number % divisor,
      working: `${divisor} × ${times} = ${divisor * times}, remainder ${number % divisor}`,
    };
  },

  bitwise(level) {
    const highest = byLevel(level, 3, 7, 15);
    const a = between(1, highest);
    const b = between(1, highest);
    const [operator, result] = pick([
      ['&', a & b],
      ['|', a | b],
      ['^', a ^ b],
    ]);
    return {
      question: `${a} ${operator} ${b}`,
      answer: result,
      working: `${bits(a)} ${operator} ${bits(b)} = ${bits(result)}`,
    };
  },

  index(level) {
    const length = between(...byLevel(level, [3, 10], [5, 24], [50, 500]));
    const items = byLevel(level, 6, 10, 40);
    const start = between(0, Math.floor(items / 3));
    const end = start + between(1, Math.floor(items / 2));
    return pick([
      {
        question: `Last index when length is ${length}`,
        answer: length - 1,
        working: 'Counting starts at 0, so it is length − 1',
      },
      {
        question: `Items in arr.slice(${start}, ${end}), arr has ${items}`,
        answer: end - start,
        working: `The end is not included: ${end} − ${start}`,
      },
    ]);
  },

  'css-units'(level) {
    const rem = byLevel(level, between(1, 6) / 2, between(2, 16) / 4, between(3, 40) / 8);
    return {
      question: `${rem}rem in px (root 16px)`,
      answer: rem * 16,
      working: `${rem} × 16 = ${rem * 16}`,
    };
  },

  output(level) {
    const number = between(...byLevel(level, [4, 15], [5, 34], [30, 120]));
    const divisor = between(...byLevel(level, [2, 3], [2, 5], [4, 9]));
    const quotient = (number / divisor).toFixed(2);
    const small = between(1, 9);
    const shift = between(...byLevel(level, [1, 2], [1, 4], [3, 6]));
    return pick([
      {
        question: `Math.floor(${number} / ${divisor})`,
        answer: Math.floor(number / divisor),
        working: `${number} / ${divisor} is ${quotient}, round down`,
      },
      {
        question: `Math.ceil(${number} / ${divisor})`,
        answer: Math.ceil(number / divisor),
        working: `${number} / ${divisor} is ${quotient}, round up`,
      },
      {
        question: `${small} << ${shift}`,
        answer: small << shift,
        working: `Each shift doubles: ${small} × ${2 ** shift}`,
      },
    ]);
  },
};
