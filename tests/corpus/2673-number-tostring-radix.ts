// Number.prototype.toString(radix): the explicit-radix form, which lowers to
// the runtime digit walk (radix 10, non-finite values and zero answer exactly
// what plain f64 formatting does). Integer parts, fractions, negatives, the
// binary/hex/base-36 spellings, and the optional-argument default all ride the
// same call. Node's own digits are the oracle.

const ints: number[] = [0, 1, 7, 8, 15, 16, 255, 256, 4095, 65535, 1e6, 123456789];
for (const r of [2, 8, 16, 36]) {
  const row: string[] = [];
  for (const n of ints) row.push(n.toString(r));
  console.log(`radix ${r}:`, row.join(" "));
}

// Negatives keep the sign in front of the digits.
console.log((-255).toString(16), (-1).toString(2), (-123456789).toString(36));

// Fractions: the delta-driven termination is what makes these exact.
const fracs: number[] = [0.5, 0.25, 0.1, 1.5, 3.75, 0.3333333333333333, 1 / 7, 1e-7];
for (const r of [2, 3, 16]) {
  const row: string[] = [];
  for (const n of fracs) row.push(n.toString(r));
  console.log(`frac radix ${r}:`, row.join(" "));
}

// Radix 10 and the no-argument form are the plain formatting.
console.log((255).toString(10), (255).toString(), (-0).toString(10), (0.1).toString(10));

// Non-finite and zero short-circuit ahead of the digit walk.
console.log(NaN.toString(16), Infinity.toString(2), (-Infinity).toString(36), (0).toString(2));

// Large magnitudes: past 2^53 the low digits are no longer representable, and
// the walk emits the zeros those positions must hold — exactly like Node.
console.log((2 ** 53).toString(2), (2 ** 53 + 2).toString(16), (1e21).toString(36));
console.log(Number.MAX_SAFE_INTEGER.toString(2), Number.MAX_SAFE_INTEGER.toString(36));

// The optional argument also admits undefined, which the spec defaults to 10.
const maybeRadix: number | undefined = ints.length > 100 ? 2 : undefined;
console.log((255).toString(maybeRadix));

// A computed radix flows through the same call.
function radixOf(i: number): number {
  return i % 2 === 0 ? 2 : 16;
}
for (let i = 0; i < 4; i++) console.log(i, (200 + i).toString(radixOf(i)));

// An out-of-range radix throws RangeError, catchable exactly like Node's.
for (const bad of [1, 37, 0]) {
  try {
    console.log("unreachable", (5).toString(bad));
  } catch (e) {
    console.log("threw:", e instanceof RangeError, (e as Error).message);
  }
}

// An OMITTED or explicitly-undefined radix is base 10 — the optional-argument
// default, which is a different lowering path from a passed value.
console.log((255).toString(), (255).toString(undefined), (255).toString(void 0));

// The argument keeps its effects even when it defaults away.
let radixEffects = 0;
function undefinedRadix(): undefined {
  radixEffects++;
  return undefined;
}
console.log((255).toString(undefinedRadix()), radixEffects);

// The radix goes through ToIntegerOrInfinity: a fractional radix truncates
// (16.9 -> 16), and NaN becomes 0, which is out of range and throws.
console.log((255).toString(16.9));
for (const bad of [NaN, Infinity, -Infinity, 0 / 0]) {
  try {
    console.log("unreachable", (5).toString(bad));
  } catch (e) {
    console.log("threw:", e instanceof RangeError, (e as Error).message);
  }
}
