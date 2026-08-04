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
