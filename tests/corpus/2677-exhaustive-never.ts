// The EXHAUSTIVENESS GUARD — `const _exhaustive: never = t` in a switch's
// default arm (or after an if/else chain), the standard way to make tsc prove
// a discriminated union was covered. The binding's DECLARED type is `never`,
// whose slot is f64, so coercing the narrowed value into it used to ask a
// union to become a number. Reaching the statement means an uncovered tag
// arrived, so the binding can hold nothing meaningful — the initializer still
// evaluates, the slot takes the cheap zero, and the guard's own throw/return
// is what actually runs. Reads that could OBSERVE the zero are fenced
// (tests/diagnostics/exhaustive-never-read.ts); `void x` is not a read that
// can, so it stays the way to silence the unused-binding lint.

type Node =
  | { kind: "num"; value: number }
  | { kind: "str"; text: string }
  | { kind: "pair"; left: Node; right: Node };

// switch/default spelling
function render(n: Node): string {
  switch (n.kind) {
    case "num":
      return `#${n.value}`;
    case "str":
      return `"${n.text}"`;
    case "pair":
      return `(${render(n.left)} ${render(n.right)})`;
    default: {
      const _exhaustive: never = n;
      void _exhaustive;
      throw new Error("unreachable");
    }
  }
}

// if/else spelling, with the guard as the function's LAST statement (never is
// assignable to the declared return type, so tsc admits the fallthrough)
function depth(n: Node): number {
  if (n.kind === "num") return 1;
  else if (n.kind === "str") return 1;
  else if (n.kind === "pair") return 1 + Math.max(depth(n.left), depth(n.right));
  const _exhaustive: never = n;
  void _exhaustive;
  throw new Error("unreachable");
}

const tree: Node = {
  kind: "pair",
  left: { kind: "num", value: 42 },
  right: { kind: "pair", left: { kind: "str", text: "hi" }, right: { kind: "num", value: 7 } },
};

console.log(render(tree));
console.log(depth(tree), depth({ kind: "num", value: 1 }));

// A two-arm union guarded the same way, inside a loop so the guard's arm is
// visited many times without ever executing.
type Flag = { kind: "on" } | { kind: "off" };
function label(f: Flag): string {
  switch (f.kind) {
    case "on":
      return "1";
    case "off":
      return "0";
    default: {
      const bad: never = f;
      void bad;
      return "?";
    }
  }
}
const flags: Flag[] = [{ kind: "on" }, { kind: "off" }, { kind: "on" }];
console.log(flags.map(label).join(""));

// The guard in a STRING-returning function: the binding's slot is f64, so
// a non-numeric context is the case that would expose a bad coercion.
type Suit = "clubs" | "hearts";
function describe(s: Suit): string {
  switch (s) {
    case "clubs":
      return "black";
    case "hearts":
      return "red";
    default: {
      const unreachable: never = s;
      void unreachable;
      throw new Error("unreachable suit");
    }
  }
}
console.log(describe("clubs"), describe("hearts"));

// The idiom spelled through an ALIAS: `Exhausted` resolves to never, so the
// declared type is matched through the checker rather than the keyword.
type Exhausted = never;
function width(s: Suit): number {
  switch (s) {
    case "clubs":
      return 5;
    case "hearts":
      return 6;
    default: {
      const _e: Exhausted = s;
      void _e;
      throw new Error("unreachable");
    }
  }
}
console.log(width("clubs") + width("hearts"));

// An EARLIER nested function capturing the guard binding: the capture
// predeclares a scope-entry TDZ box, and the guard's lowering must fill THAT
// box rather than shadow it with a second slot (the closure would otherwise
// read an empty box and throw a TDZ ReferenceError the guard never has).
function classify(f: Flag): string {
  const peek = (): string => {
    void guard;
    return "peeked";
  };
  if (f.kind === "on") return "on";
  if (f.kind === "off") return "off";
  const guard: never = f;
  return peek();
}
console.log(classify({ kind: "on" }), classify({ kind: "off" }));
