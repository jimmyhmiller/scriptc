// noUncheckedIndexedAccess types a string element as string | undefined.
// In contexts that normalize absence to "", numeric property access must not
// inherit charAt's fractional/NaN truncation.

const s = "ab";
for (const i of [0, 1, 1.5, -1, NaN, Infinity]) {
  console.log(String(i), s[i] === "b", JSON.stringify(s[i] ?? ""));
}
