import { baseKey, fingerFor, isSymbol } from '../src/js/keyboard.js';
import { escapeHtml } from '../src/js/util.js';

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const binary = (number, width = 1) => number.toString(2).padStart(width, '0');
const hex = (number) => number.toString(16).toUpperCase();
const capitalise = (text) => text[0].toUpperCase() + text.slice(1);

const heading = (text) => `<h2 class="minor">${text}</h2>`;

function table(columns, rows) {
  const head = columns.map((column) => `<th scope="col">${column}</th>`).join('');
  const body = rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('\n');
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

const snippetList = (lines) =>
  `<ul class="snippets">${lines.map((line) => `<li><pre>${escapeHtml(line)}</pre></li>`).join('')}</ul>`;

const shiftFor = (char) => capitalise(fingerFor(char).shift ?? 'none');

/** The ten symbols that come up most in these lines, with the finger for each. */
export function symbolTable(lines) {
  const counts = {};
  for (const char of lines.join('')) {
    if (isSymbol(char)) counts[char] = (counts[char] ?? 0) + 1;
  }
  const rows = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([char, count]) => [char, count, fingerFor(char).finger, shiftFor(char)]);
  return table(['Symbol', 'Times in these lines', 'Finger', 'Shift'], rows);
}

function code({ lines }) {
  return [
    heading('Symbols you will type most'),
    symbolTable(lines),
    heading('The lines in this practice'),
    snippetList(lines),
  ].join('\n');
}

const byTopic = {
  words: ({ lines }) => `${heading('Words in this practice')}<p>${lines.join(', ')}.</p>`,

  symbols() {
    const rows = [...'{}[]()<>=;:&|_-"\'/\\!?$#'].map((char) => [
      char,
      baseKey(char),
      fingerFor(char).finger,
      shiftFor(char),
    ]);
    return (
      heading('Which finger for each symbol') +
      table(['Symbol', 'Key it shares', 'Finger', 'Shift'], rows)
    );
  },

  numbers: ({ lines }) =>
    heading('Values used in this practice') +
    snippetList([lines.join('\n')]) +
    heading('Finger for each number') +
    table(
      ['Digit', 'Finger'],
      [...'1234567890'].map((digit) => [digit, fingerFor(digit).finger]),
    ),

  binary() {
    const rows = range(1, 31).map((number) => [
      binary(number),
      number,
      [16, 8, 4, 2, 1].filter((place) => number & place).join(' + '),
    ]);
    return heading('Reference table') + table(['Binary', 'Decimal', 'Sum'], rows);
  },

  hex() {
    const digits = range(0, 15).map((number) => [hex(number), number, binary(number, 4)]);
    const bytes = [16, 32, 64, 100, 127, 128, 192, 240, 255].map((number) => [
      `0x${hex(number)}`,
      number,
      binary(number, 8),
    ]);
    return heading('Reference table') + table(['Hex', 'Decimal', 'Binary'], [...digits, ...bytes]);
  },

  powers() {
    const uses = {
      0: 'One value',
      3: 'Bits in a byte',
      4: 'Values in one hex digit',
      7: 'ASCII characters',
      8: 'Values in a byte',
      10: 'Bytes in a KiB',
      12: 'A common memory page size',
      16: 'Values in 16 bits',
    };
    const rows = range(0, 16).map((n) => [`2^${n}`, 2 ** n, uses[n] ?? '']);
    return heading('Reference table') + table(['Power', 'Value', 'Where you meet it'], rows);
  },

  modulo() {
    const examples = [
      [10, 3],
      [17, 5],
      [20, 4],
      [23, 7],
      [29, 6],
      [35, 8],
      [41, 9],
      [47, 6],
      [50, 7],
      [64, 5],
    ];
    const rows = examples.map(([a, b]) => {
      const multiple = a - (a % b);
      return [
        `${a} % ${b}`,
        a % b,
        `${b} × ${multiple / b} = ${multiple}, and ${a} − ${multiple} = ${a % b}`,
      ];
    });
    return heading('Reference table') + table(['Expression', 'Result', 'Working'], rows);
  },

  bitwise() {
    const results = ([a, b]) => [a & b, a | b, a ^ b];
    const pairs = [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    const examples = [
      [6, 3],
      [5, 1],
      [7, 4],
      [5, 2],
      [3, 3],
    ];
    const label = (number) => `${number} (${binary(number, 3)})`;
    return [
      heading('Reference table'),
      table(
        ['Bits a, b', 'a & b', 'a | b', 'a ^ b'].map(escapeHtml),
        pairs.map((pair) => [pair.join(', '), ...results(pair)]),
      ),
      heading('Worked examples'),
      table(
        ['Numbers', 'AND', 'OR', 'XOR'],
        examples.map((pair) => [pair.map(label).join(', '), ...results(pair)]),
      ),
    ].join('\n');
  },

  'css-units'() {
    const sizes = [...range(1, 16).map((quarters) => quarters / 4), 5, 6];
    return (
      heading('Reference table') +
      table(
        ['rem', 'px'],
        sizes.map((rem) => [`${rem}rem`, rem * 16]),
      )
    );
  },
};

/** Extra tables and lists for a topic page. */
export function referenceFor(topic) {
  if (topic.section === 'code') return code(topic);
  return byTopic[topic.id]?.(topic) ?? '';
}
