// Object.hasOwn over index-signature records uses own-property semantics for
// computed keys, including keys whose values are falsy.

const counts: Record<string, number> = { zero: 0, one: 1 };
for (const key of ["zero", "one", "missing"]) {
  console.log(key, Object.hasOwn(counts, key));
}

const flags: { [key: string]: boolean } = { off: false };
console.log(Object.hasOwn(flags, "off"), Object.hasOwn(flags, "toString"));

const first: Record<string, number> = { x: 1 };
const second: Record<string, number> = {};
let current = first;
function mutatingKey(): string {
  current = second;
  return "x";
}
console.log("receiver-snapshot", Object.hasOwn(current, mutatingKey()));

let currentKey = "x";
function mutatingReceiver(): Record<string, number> {
  currentKey = "missing";
  return first;
}
console.log("receiver-first", Object.hasOwn(mutatingReceiver(), currentKey));

// In a LOOP CONDITION: the lowering must not stash operands in hidden
// locals whose release is registered on the enclosing scope — that would
// leak one record and one string per iteration (the RC-audit lane fails).
const queue: Record<string, number> = { a: 1, b: 2, c: 3 };
const drainOrder = ["a", "b", "c", "gone"];
let at = 0;
while (Object.hasOwn(queue, drainOrder[at]!)) {
  at++;
}
console.log("loop", at);

// The `in` direction (key-then-record) keeps its own order.
let inAt = 0;
while (drainOrder[inAt]! in queue) {
  inAt++;
}
console.log("in-loop", inAt);
