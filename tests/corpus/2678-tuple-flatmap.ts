// flatMap on a READONLY TUPLE receiver (`as const` tables). A tuple is a
// fixed-shape record, but the read-only array methods never write, so the
// positions snapshot into a fresh array and the ordinary array machinery runs
// over it — slice and map already did this; flatMap joins them. An
// ARRAY-returning callback concatenates, anything else is exactly map's loop.

const MODULES = ["fs", "path", "os", "url"] as const;
const PREFIX_ONLY: ReadonlySet<string> = new Set(["test"]);

// The both-spellings table shape (scriptc's own SUPPORTED_NODE_MODULES).
const BOTH: readonly string[] = MODULES.flatMap((m) =>
  PREFIX_ONLY.has(m) ? [`node:${m}`] : [m, `node:${m}`],
);
console.log(BOTH.join(","), BOTH.length);

// Numeric tuple, array-returning callback.
const NUMS = [1, 2, 3] as const;
console.log(NUMS.flatMap((n) => [n, n * 10]).join("/"));

// Non-array callback: no flatten happens, so this is map.
console.log(NUMS.flatMap((n) => n + 1).join("/"));

// Empty results drop out entirely.
console.log(NUMS.flatMap((n) => (n === 2 ? [] : [n])).join("/"));

// The index parameter is available, like map's.
console.log(MODULES.flatMap((m, i) => [`${i}:${m}`]).join(" "));

// A same-type tuple: both positions widen to string, so there is one arm
// and no union is interned at all.
const SAME = ["a", "b"] as const;
console.log(SAME.flatMap((s) => [s.toUpperCase(), s]).join(","));

// A genuinely HETEROGENEOUS tuple: the element type is the positions'
// interned union. Both orderings are exercised because the arm list has to
// be canonicalized (typeKey-sorted) before interning — collected in
// position order, `[string, f64]` would mint a different union id than the
// checker's own `[f64, string]` and the callback parameter would stop
// matching. "string" sorts after "f64", so only the string-first spelling
// catches that.
const STR_FIRST = ["a", 1] as const;
const NUM_FIRST = [2, "b"] as const;
console.log(STR_FIRST.flatMap((v) => [typeof v, String(v)]).join(","));
console.log(NUM_FIRST.flatMap((v) => [typeof v, String(v)]).join(","));

// The same union element type flowing through an annotated binding: this
// is the comparison that fails outright on a non-canonical id.
const widened: (string | number)[] = STR_FIRST.flatMap((v) => [v]);
console.log(widened.length, widened.map((v) => typeof v).join(","));

// slice and map still work on the same receivers (no regression).
console.log(MODULES.slice(1, 3).join(","), MODULES.map((m) => m.length).join(","));
