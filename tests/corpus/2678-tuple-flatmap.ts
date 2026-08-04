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

// A mixed-position tuple: the element type is the positions' interned union.
const MIXED = ["a", "b"] as const;
console.log(MIXED.flatMap((s) => [s.toUpperCase(), s]).join(","));

// slice and map still work on the same receivers (no regression).
console.log(MODULES.slice(1, 3).join(","), MODULES.map((m) => m.length).join(","));
