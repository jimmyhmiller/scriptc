// noUncheckedIndexedAccess types a string element as string | undefined.
// In contexts that normalize absence to "", numeric property access must not
// inherit charAt's fractional/NaN truncation.

const s = "ab";
for (const i of [0, 1, 1.5, -1, NaN, Infinity, -Infinity]) {
  console.log(String(i), s[i] === "b", JSON.stringify(s[i] ?? ""));
}

// -0 is the property "0" in JS, NOT an out-of-range index: `"ab"[-0]` is
// "a". The finite/trunc guard has to let it through rather than treating
// the sign as negative.
const negZero = -0;
console.log("negzero", s[negZero] === "a", JSON.stringify(s[negZero] ?? ""));

// Non-ASCII receivers: the read is by UTF-16 unit, so a multi-byte
// character occupies one index and the byte length is irrelevant.
const multi = "héllo";
for (const i of [0, 1, 4, 5, 0.5] as number[]) {
  console.log("multi", String(i), JSON.stringify(multi[i] ?? ""));
}

// Astral receivers are deliberately NOT exercised here: reading either
// half of a surrogate pair hits the runtime's documented divergence (each
// half comes back U+FFFD where Node yields the lone surrogate), which
// charAt already has. A differential fixture cannot pin that — the two
// lanes disagree by design — so it stays out rather than sitting here
// asserting the wrong thing.
