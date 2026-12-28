import { pick, randomInt } from './util.js';

const between = (low, high) => low + randomInt(high - low + 1);
const bits = (number) => number.toString(2).padStart(3, '0');

/**
 * One function per maths topic. The key is the topic id in content/topics.
 * Each returns a question, its answer and the working shown after a mistake.
 * Answers must be whole numbers that are zero or more, so the number pad can type them.
 */
export const questions = {
  binary() {
    const number = between(5, 31);
    const binary = number.toString(2);
    const sum = [16, 8, 4, 2, 1].filter((place) => number & place).join(' + ');
    return pick([
      { question: `${number} in binary`, answer: binary, working: `${number} = ${sum}` },
      { question: `0b${binary} in decimal`, answer: number, working: `${sum} = ${number}` },
    ]);
  },

  hex() {
    const number = between(16, 255);
    const high = number >> 4;
    const low = number & 15;
    return {
      question: `0x${number.toString(16).toUpperCase()} in decimal`,
      answer: number,
      working: `${high} × 16 + ${low} = ${number}`,
    };
  },

  powers() {
    const exponent = between(3, 12);
    const steps = exponent - 3;
    return {
      question: `2 ** ${exponent}`,
      answer: 2 ** exponent,
      working: steps ? `Start at 2³ = 8 and double ${steps} times` : '2 × 2 × 2 = 8',
    };
  },

  modulo() {
    const divisor = between(3, 9);
    const number = divisor + between(5, 44);
    const times = Math.floor(number / divisor);
    return {
      question: `${number} % ${divisor}`,
      answer: number % divisor,
      working: `${divisor} × ${times} = ${divisor * times}, remainder ${number % divisor}`,
    };
  },

  bitwise() {
    const a = between(1, 7);
    const b = between(1, 7);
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

  index() {
    const length = between(5, 24);
    const start = between(0, 3);
    const end = start + between(1, 5);
    return pick([
      {
        question: `Last index when length is ${length}`,
        answer: length - 1,
        working: 'Counting starts at 0, so it is length − 1',
      },
      {
        question: `Items in arr.slice(${start}, ${end}), arr has 10`,
        answer: end - start,
        working: `The end is not included: ${end} − ${start}`,
      },
    ]);
  },

  'css-units'() {
    const rem = between(2, 16) / 4;
    return {
      question: `${rem}rem in px (root 16px)`,
      answer: rem * 16,
      working: `${rem} × 16 = ${rem * 16}`,
    };
  },

  output() {
    const number = between(5, 34);
    const divisor = between(2, 5);
    const quotient = (number / divisor).toFixed(2);
    const small = between(1, 9);
    const shift = between(1, 4);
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
