/**
 * Base-62 encoder/decoder
 *
 * Character set: 0-9 (10) + a-z (26) + A-Z (26) = 62 chars
 * A 7-character Base-62 string covers 62^7 ≈ 3.5 trillion unique values,
 * enough for ~100 M new URLs/day for ~95 years without collision.
 *
 * Collision-free by design: each encoding maps a globally unique numeric ID
 * (from MongoDB's auto-incrementing counter or a ticket server) to a string.
 */

const CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BASE = BigInt(CHARS.length); // 62n

/**
 * Encode a non-negative integer (number or BigInt) to a Base-62 string.
 * @param {number|BigInt} num
 * @returns {string}
 */
function encode(num) {
  let n = BigInt(num);
  if (n === 0n) return CHARS[0];

  let result = "";
  while (n > 0n) {
    result = CHARS[Number(n % BASE)] + result;
    n = n / BASE;
  }
  return result;
}

/**
 * Decode a Base-62 string back to a BigInt.
 * @param {string} str
 * @returns {BigInt}
 */
function decode(str) {
  let result = 0n;
  for (const ch of str) {
    const idx = CHARS.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid Base-62 character: ${ch}`);
    result = result * BASE + BigInt(idx);
  }
  return result;
}

module.exports = { encode, decode };
