// String.prototype.split with the spec's optional limit (22.1.3.23 step 6):
// the limit is ToUint32, so it truncates the piece list — 0 yields [], and an
// omitted limit is unbounded. The pieces themselves are the no-limit split's.

const s = "a,b,c,d,e";
console.log(JSON.stringify(s.split(",")));
for (const n of [0, 1, 2, 4, 5, 6, 99]) console.log(n, JSON.stringify(s.split(",", n)));

// Separators that produce empty pieces keep them, then truncate.
console.log(JSON.stringify(",a,,b,".split(",")));
console.log(JSON.stringify(",a,,b,".split(",", 3)));

// A separator that never matches is one piece.
console.log(JSON.stringify(s.split(";", 3)), JSON.stringify(s.split(";", 0)));

// Empty subject.
console.log(JSON.stringify("".split(",")), JSON.stringify("".split(",", 1)), JSON.stringify("".split(",", 0)));

// Empty separator splits per UTF-16 unit, then truncates.
console.log(JSON.stringify("abcdef".split("")));
console.log(JSON.stringify("abcdef".split("", 3)), JSON.stringify("abcdef".split("", 0)));

// Multi-character separators.
console.log(JSON.stringify("a::b::c".split("::", 2)));

// Non-integer and negative limits go through ToUint32 (22.1.3.23 step 4
// applies it directly — there is no ToIntegerOrInfinity in this path).
console.log(JSON.stringify(s.split(",", 2.9)));
console.log(JSON.stringify(s.split(",", -0)));
console.log(JSON.stringify(s.split(",", -1)));
console.log(JSON.stringify(s.split(",", -4294967295)));
console.log(JSON.stringify(s.split(",", Infinity)));
console.log(JSON.stringify(s.split(",", -Infinity)));
console.log(JSON.stringify(s.split(",", NaN)));
console.log(JSON.stringify(s.split(",", undefined)));
let limitEffects = 0;
function undefinedLimit(): undefined {
  limitEffects++;
  return undefined;
}
console.log(JSON.stringify(s.split(",", undefinedLimit())), limitEffects);
function maybeLimit(useLimit: boolean): number | undefined {
  return useLimit ? 2 : undefined;
}
console.log(JSON.stringify(s.split(",", maybeLimit(true))));
console.log(JSON.stringify(s.split(",", maybeLimit(false))));

// Multi-byte text.
console.log(JSON.stringify("日,本,語".split(",", 2)));

// Computed separator and limit.
function lim(i: number): number {
  return i + 1;
}
for (let i = 0; i < 3; i++) console.log(i, JSON.stringify(s.split(",", lim(i))));

// The first line of a message — the idiom the compiler itself uses.
const msg = "first line\nsecond line\nthird";
console.log(JSON.stringify(msg.split("\n", 1)[0]));

// Limits at and above 2^32 exercise the POSITIVE wrap of the modulo (the
// negative side is covered by -4294967295 above): 2^32 wraps to 0, and
// 2^32+2 wraps to 2.
console.log(JSON.stringify(s.split(",", 4294967296)));
console.log(JSON.stringify(s.split(",", 4294967298)));
console.log(JSON.stringify(s.split(",", 4294967295)));
