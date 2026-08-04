// String.prototype.replace / replaceAll with STRING patterns (the regex-pattern
// forms already lowered). replace rewrites the FIRST occurrence, replaceAll
// every one, and the replacement honors the spec's GetSubstitution escapes:
// $$ is a literal $, $& the match, $` the prefix, $' the suffix. A string
// pattern captures nothing, so $1..$99 stay literal — Node's own answers.

const s = "the quick brown fox jumps over the lazy dog";

console.log(s.replace("the", "THE"));
console.log(s.replaceAll("the", "THE"));
console.log(s.replace("o", "0"), s.replaceAll("o", "0"));

// No match returns the receiver unchanged.
console.log(s.replace("zebra", "X") === s, s.replaceAll("zebra", "X") === s);

// Adjacent and overlapping-looking occurrences, left to right, non-overlapping.
console.log("aaaa".replace("aa", "-"), "aaaa".replaceAll("aa", "-"));
console.log("ababab".replaceAll("ab", "X"), "aaa".replaceAll("a", "aa"));

// Matches at the very start and very end.
console.log("abc".replace("a", "["), "abc".replace("c", "]"));
console.log("abcabc".replaceAll("abc", "<>"));

// The $ escapes.
console.log("hello world".replace("world", "[$&]"));
console.log("hello world".replace("world", "$`"));
console.log("hello world".replace("o w", "$'"));
console.log("price".replace("price", "$$5"));
console.log("abc".replace("b", "$1$2$99"));
console.log("abc".replaceAll("b", "<$&>"));
console.log("xyx".replaceAll("x", "[$`|$']"));
// A trailing lone $ is literal, and $ before an unknown escape stays literal.
console.log("abc".replace("b", "end$"), "abc".replace("b", "$z"));

// Empty receiver, empty replacement.
console.log(JSON.stringify("".replace("a", "b")), JSON.stringify("abc".replace("b", "")));
console.log(JSON.stringify("abc".replaceAll("b", "")));

// The EMPTY pattern matches at position 0 (replace) and between every unit
// plus both ends (replaceAll).
console.log(JSON.stringify("abc".replace("", "-")));
console.log(JSON.stringify("abc".replaceAll("", "-")));
console.log(JSON.stringify("ab".replaceAll("", "[$`|$']")));
console.log(JSON.stringify("".replace("", "-")), JSON.stringify("".replaceAll("", "-")));
console.log(JSON.stringify("a".replaceAll("", "")));

// Multi-byte (BMP) text: byte matches are code-point matches on well-formed
// UTF-8, so accented and CJK patterns behave exactly like ASCII ones.
console.log("café au café".replace("café", "tea"));
console.log("café au café".replaceAll("café", "tea"));
console.log("日本語テキスト".replaceAll("テ", "T"));
console.log(JSON.stringify("añb".replaceAll("", ".")));

// An empty pattern that inserts NOTHING separates nothing: the boundary inside
// an astral pair leaves the two halves adjacent, so the code point survives
// whole (a boundary that DOES insert splits it into lone surrogates — the
// documented U+FFFD divergence, which this corpus stays away from).
console.log(JSON.stringify("a\u{1F600}b".replaceAll("", "")));
console.log(JSON.stringify("\u{1F600}".replaceAll("", "$&")), JSON.stringify("\u{1F600}".replace("", "")));

// Computed (non-literal) patterns and replacements flow through the same call.
function pat(i: number): string {
  return i === 0 ? "quick" : "lazy";
}
for (let i = 0; i < 2; i++) console.log(s.replace(pat(i), pat(i).toUpperCase()));

// Chained, and used as an argument.
console.log("a-b-c".replaceAll("-", "+").replace("+", "*"));
console.log(["x.y", "p.q"].map((v) => v.replace(".", "/")).join(" "));
