// The `never`-typed exhaustiveness guard lowers to a slot holding a
// synthesized zero: reaching the arm means an uncovered tag arrived, and the
// binding cannot represent it. So a read that could OBSERVE the value —
// String(x), returning it, capturing it in a closure that reports it — is
// fenced rather than silently answering 0 where Node answers the real value.
// `void x`, the unused-binding silencer, keeps working (corpus
// 2677-exhaustive-never.ts).

type Suit = "clubs" | "hearts";

// Observed through String() inside the guard's own throw.
function describe(s: Suit): string {
  switch (s) {
    case "clubs":
      return "black";
    case "hearts":
      return "red";
    default: {
      const unreachable: never = s;
      throw new Error(`unreachable ${String(unreachable)}`);
    }
  }
}

// Observed by RETURNING the binding (never is assignable to the return type,
// so tsc admits it — the value would come back as 0).
function rank(s: Suit): number {
  if (s === "clubs") return 1;
  if (s === "hearts") return 2;
  const _exhaustive: never = s;
  return _exhaustive;
}

// Observed from a nested function that captured the binding.
function peeked(s: Suit): string {
  const peek = (): string => `saw ${String(guard)}`;
  if (s === "clubs") return "black";
  if (s === "hearts") return "red";
  const guard: never = s;
  return peek();
}

console.log(describe("clubs"), rank("hearts"), peeked("clubs"));
