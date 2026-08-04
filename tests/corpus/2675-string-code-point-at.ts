// String.prototype.codePointAt: the code point whose first UTF-16 unit sits at
// the index, or undefined past the end — the undefined arm is why this cannot
// ride charCodeAt's NaN. An astral pair read at its HIGH half answers the whole
// code point and at its LOW half the lone low surrogate, exactly charCodeAt's
// view of the same string.

const s = "abc";
console.log(s.codePointAt(0), s.codePointAt(1), s.codePointAt(2));

// Past the end, and negative indices, are undefined.
console.log(s.codePointAt(3), s.codePointAt(99), s.codePointAt(-1));
console.log("".codePointAt(0));
console.log(s.codePointAt(3) === undefined, s.codePointAt(0) === 97);

// The `!`-asserted form the mangler uses. (Interpolated in DECIMAL: the
// radix form of Number.prototype.toString is a separate feature, and a
// fixture for this one must compile without it.)
const coded: string[] = [];
for (const ch of ["a", "Z", ".", "-", "0"]) coded.push(`_x${ch.codePointAt(0)!}_`);
console.log(coded.join(""));

// Non-ASCII BMP: two- and three-byte UTF-8 still answer UTF-16 indices.
const bmp = "aé日z";
console.log(bmp.codePointAt(0), bmp.codePointAt(1), bmp.codePointAt(2), bmp.codePointAt(3));
console.log(bmp.codePointAt(4));

// Astral: the pair occupies two UTF-16 units.
const astral = "a😀b";
console.log(astral.length);
console.log(astral.codePointAt(0), astral.codePointAt(1), astral.codePointAt(2), astral.codePointAt(3));
console.log(astral.codePointAt(4));

// charCodeAt agrees on every position except the astral HIGH half, where
// codePointAt combines the pair and charCodeAt reports the high surrogate.
for (let i = 0; i < astral.length; i++) {
  console.log(i, astral.charCodeAt(i), astral.codePointAt(i));
}

// Fractional and non-integer indices go through ToIntegerOrInfinity.
console.log(s.codePointAt(1.9), s.codePointAt(0.5), s.codePointAt(-0));

// A computed receiver and a computed index flow through the same call.
function pick(i: number): string {
  return ["one", "two", "three"][i]!;
}
for (let i = 0; i < 3; i++) console.log(pick(i).codePointAt(i));

// The undefined arm composes with ?? and with narrowing.
const maybe: number | undefined = s.codePointAt(10);
console.log(maybe ?? -1);
if (maybe === undefined) console.log("absent narrowed");
console.log((s.codePointAt(0) ?? 0) + 1);

// NaN / ±Infinity / -0 / fractional indices go through ToIntegerOrInfinity,
// exactly like charCodeAt's — the one normalization left unexercised.
// (-1 stands in for undefined: JSON.stringify of a bare `number | undefined`
// is a different feature's fence.)
console.log("norm NaN", "ab".codePointAt(NaN) ?? -1);
console.log("norm +Inf", "ab".codePointAt(Infinity) ?? -1);
console.log("norm -Inf", "ab".codePointAt(-Infinity) ?? -1);
console.log("norm -0", "ab".codePointAt(-0) ?? -1);
console.log("norm 0.9", "ab".codePointAt(0.9) ?? -1);

// A dyn (JSON-typed) receiver reaches the same static lowering through the
// checked string conversion, like every other string-only method — it is
// not left behind on the island path.
const parsed: unknown = JSON.parse('"hey"');
if (typeof parsed === "string") {
  console.log("dyn", parsed.codePointAt(0) ?? -1, parsed.codePointAt(99) ?? -1);
}
