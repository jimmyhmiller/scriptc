// Intersecting a UNION distributes over its arms: `Shape & { kind: "circle" |
// "square" }` is `({circle} & F) | ({square} & F) | ({label} & F)`, and that
// last one is UNINHABITED — its `kind` is `"label" & ("circle" | "square")`.
// tsc leaves the dead part in the union as an INTERSECTION (the Never flag is
// NOT set) that exposes no properties and prints as "never". No value can
// carry it, so it must contribute no arm; before the fix the mapper tried to
// map it, got nothing back, and refused the whole union with "its arm 'never'
// does not compile" — a two-arm union that compiles perfectly well.
//
// `Extract<Shape, F>` does NOT reproduce this: the conditional's false branch
// is a bare `never` that tsc absorbs out of the result, so only the matching
// arms ever reach the mapper. The intersection has to be written directly (or
// distributed by hand, as `IntersectEach` does below) to keep the dead parts.

type Shape =
  | { kind: "circle"; r: number }
  | { kind: "square"; side: number }
  | { kind: "label"; text: string };

type Round = Shape & { kind: "circle" | "square" };

function area(s: Round): number {
  switch (s.kind) {
    case "circle":
      return Math.round(3.14159 * s.r * s.r);
    case "square":
      return s.side * s.side;
  }
}

console.log(area({ kind: "circle", r: 2 }), area({ kind: "square", side: 3 }));

// The tag witness: a phantom third arm would shift the tag of every arm
// declared after it, so the discriminant read and the narrowing test would
// disagree with the value that was actually stored.
const round: Round[] = [
  { kind: "circle", r: 1 },
  { kind: "square", side: 4 },
  { kind: "circle", r: 5 },
];
console.log(round.map((s) => s.kind).join(","));
console.log(round.map((s) => (s.kind === "circle" ? "c" : "s")).join(","));
console.log(round.map(area).join(","));

// The same distribution spelled as a hand-written distributive conditional —
// `T & U` per arm, with the non-matching arms reduced to the same uninhabited
// intersections rather than to an absorbed `never`.
type IntersectEach<T, U> = T extends unknown ? T & U : never;
type Sized = IntersectEach<Shape, { kind: "square" | "label" }>;

function describe(s: Sized): string {
  return s.kind === "square" ? `square:${s.side}` : `label:${s.text}`;
}

console.log(describe({ kind: "square", side: 6 }), describe({ kind: "label", text: "hi" }));

// Only ONE arm survives the filter, so the union collapses to that record
// instead of staying a one-armed union — the skip has to run before the
// arm count is consulted, or the two dead parts keep it "three-armed".
type OnlyLabel = Shape & { kind: "label" };
const only: OnlyLabel = { kind: "label", text: "solo" };
console.log(only.kind, only.text, only.text.length);
