// The island-backed ambient surface (Math beyond the static members,
// number methods, the replacer-overload replace, .at, the Number statics, ...)
// typechecks against real static types but executes in the embedded
// engine: in a static build every use site is its own SC2012 naming the
// flag — never an ICE, never a link error. (Math.floor/abs/round and the
// ask-4 wholeness-discharge pair Math.trunc/ceil, .split(string) including
// its limit, the trim/pad variants, parseInt, isNaN, codePointAt,
// toString(radix), the STRING-pattern replace/replaceAll, and the global
// parseFloat/isFinite over exactly-typed arguments compile statically now
// and no longer appear here. replace keeps its REPLACER overload — a
// function second argument — in the engine, which is the form used below.)
const up = Math.sqrt(2);
const tau = Math.PI * 2;
const price = (19.99).toPrecision(4);
const swapped = "banana".replace("an", (m: string) => m.toUpperCase());
const ch = "hello".at(0);
const n = Number.parseFloat("3.14");
