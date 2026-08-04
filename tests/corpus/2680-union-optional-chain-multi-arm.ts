// Optional chaining onto a DISCRIMINATED union receiver — the several-data-arm
// shape. 979 covers the single-data-arm receivers (string | undefined, a record,
// a class, a callback), where the guard extracts that one arm's payload. Here the
// guarded value keeps several data arms, so the chain binds the union BOX itself
// and the field read inside the body lowers to a tag switch (unionDisc) whose
// unit arm can never arrive past the guard.
//
// Both the shared-payload field (`loc`, one type across every arm) and the
// discriminant (`kind`) read this way, through indexed receivers and through a
// genuinely-optional function result.

type Node =
  | { kind: "num"; value: number; loc: number }
  | { kind: "str"; text: string; loc: number }
  | { kind: "bin"; op: string; loc: number };

const xs: Node[] = [
  { kind: "num", value: 42, loc: 1 },
  { kind: "str", text: "hi", loc: 2 },
  { kind: "bin", op: "+", loc: 3 },
];

// An indexed receiver: noUncheckedIndexedAccess types every read `Node |
// undefined`, so the union arrives with its unit arm still in the box. (Reads
// stay in bounds — an out-of-bounds index traps, the documented divergence.)
console.log(xs[0]?.kind, xs[1]?.kind, xs[2]?.kind);
console.log(xs[0]?.loc, xs[1]?.loc, xs[2]?.loc);
console.log(`indexed: k=${xs[1]?.kind} loc=${xs[1]?.loc}`);
console.log((xs[2]?.loc ?? 0) + 100);
if (xs[1]?.kind === "str") console.log("indexed discriminant narrowed");

// A genuinely-optional receiver: the nullish path is reachable, so the guard
// really short-circuits and every read answers undefined.
function pick(i: number): Node | undefined {
  return i >= 0 && i < xs.length ? xs[i] : undefined;
}

console.log(pick(0)?.kind, pick(1)?.kind, pick(2)?.kind, pick(9)?.kind);
console.log(pick(0)?.loc, pick(1)?.loc, pick(2)?.loc, pick(9)?.loc);
console.log(pick(9)?.loc === undefined, pick(0)?.loc === 1);
console.log((pick(2)?.loc ?? 0) + 100, (pick(9)?.loc ?? 0) + 100);
console.log(`optional: k=${pick(1)?.kind} miss=${pick(9)?.kind}`);

if (pick(1)?.kind === "str") console.log("present arm narrowed");
if (pick(9)?.kind === "str") console.log("UNREACHABLE");
else console.log("absent receiver took the else");

// The chained result bound to a const, then narrowed — the shape a validator
// walk uses (`const t = node.args[i]?.type; if (t?.kind === ...)`).
const present = pick(2)?.kind;
if (present === "bin") console.log("const-bound discriminant narrowed");
const missing = pick(9)?.kind;
console.log("const-bound miss:", missing);

// The unit arm never contributes a field read: a nullish receiver short-circuits
// before the tag switch, so the ?? fallback is what lands.
let seen = 0;
function counted(i: number): Node | undefined {
  seen = seen + 1;
  return pick(i);
}
console.log(counted(0)?.loc ?? -1, counted(9)?.loc ?? -1, "evals:", seen);
