// Nested Map/Set VALUES: a map/set value is an ordinary refcounted pointer
// in the ref slot (vAdapters answers scr_map_retain_v/release_v for both),
// and traceAdapterC's map rule already recurses into the value type — so a
// nested container that can cycle allocates with the collector header and
// its trace visits the inner container's live values. Reading one back
// produces `Map<K, V> | undefined`, which is why the union arm rule had to
// admit map/set beside UNIT siblings (the promise deal).

// Build, read back through the undefined-armed result, and mutate through
// the nested layer.
const groups = new Map<string, Map<string, number>>();
for (const k of ["a", "b"]) {
  const inner = new Map<string, number>();
  for (let i = 0; i < 3; i++) inner.set(`${k}${i}`, i);
  groups.set(k, inner);
}
let total = 0;
for (const [k, m] of groups) {
  for (const [ik, v] of m) total += v + k.length + ik.length;
}
console.log("total", total, "outer", groups.size);

const a = groups.get("a");
if (a !== undefined) {
  a.set("a9", 9);
  a.delete("a0");
}
const a2 = groups.get("a");
console.log("a size", a2?.size, a2 === undefined ? "" : [...a2.keys()].join(","));
console.log("missing", groups.get("zz") === undefined);

// Set values, including mutation through the read-back handle.
const tags = new Map<string, Set<number>>();
tags.set("evens", new Set([2, 4, 6]));
const ev = tags.get("evens");
ev?.add(8);
const ev2 = tags.get("evens");
console.log("set", ev2?.size, ev2 === undefined ? "" : [...ev2].join("/"));
console.log("has", ev2?.has(4), ev2?.has(5));

// A CYCLE through map values: x -> y -> x. Both maps are cycle-capable, so
// they carry the collector header; the trace must walk value maps to find
// the edge back.
type Rec = Map<string, Rec | null>;
const x: Rec = new Map();
const y: Rec = new Map();
x.set("y", y);
y.set("x", x);
console.log("cycle", x.size, y.size, x.get("y")?.size);

// Replacing a nested value must release the old inner map exactly once.
const slot = new Map<string, Map<string, number>>();
slot.set("k", new Map([["old", 1]]));
slot.set("k", new Map([["new", 2]]));
const kept = slot.get("k");
console.log("replaced", kept?.size, kept?.get("new"), kept?.get("old") === undefined);

// A generator YIELDING a container: Map and Set must behave alike. Both
// combine with the return channel into a `container | undefined` value
// union, which is legal exactly because the sibling is a unit arm.
function* mapGen(): Generator<Map<string, number>, void, unknown> {
  const m = new Map<string, number>();
  m.set("a", 1);
  yield m;
}
function* setGen(): Generator<Set<string>, void, unknown> {
  yield new Set<string>(["x"]);
}
for (const m of mapGen()) console.log("gen map", m.get("a"));
for (const s of setGen()) console.log("gen set", s.has("x"));
