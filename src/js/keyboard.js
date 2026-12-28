// US QWERTY layout.
export const ROWS = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'];

const PLAIN = "`1234567890-=[]\\;',./";
const SHIFTED = '~!@#$%^&*()_+{}|:"<>?';

const FINGERS = {
  'Left little finger': '`1qaz',
  'Left ring finger': '2wsx',
  'Left middle finger': '3edc',
  'Left index finger': '45rtfgvb',
  'Right index finger': '67yuhjnm',
  'Right middle finger': '8ik,',
  'Right ring finger': '9ol.',
  'Right little finger': "0p;/-['=]\\",
};

/** The key that types this character, without Shift. */
export function baseKey(char) {
  const index = SHIFTED.indexOf(char);
  return index < 0 ? char.toLowerCase() : PLAIN[index];
}

/** Both characters on a key, such as "[{" or "aA". */
export function charsOnKey(key) {
  const index = PLAIN.indexOf(key);
  return key + (index < 0 ? key.toUpperCase() : SHIFTED[index]);
}

export function fingerFor(char) {
  const key = baseKey(char);
  const finger = Object.keys(FINGERS).find((name) => FINGERS[name].includes(key));
  if (!finger) return null;
  const shift = key === char ? null : `${finger.startsWith('Left') ? 'right' : 'left'} Shift`;
  return { key, finger, shift };
}

export const isSymbol = (char) => /[^\w\s]|_/.test(char);
