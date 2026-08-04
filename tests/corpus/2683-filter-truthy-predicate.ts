// Array.prototype.filter applies ToBoolean to predicate results; predicates
// need not return boolean.

const words = ["", "a", "bb", "ccc"];
console.log(words.filter((s) => s).join(","));
console.log(words.filter((s) => s.length).join(","));

const nums = [-2, -1, 0, 1, 2];
console.log(nums.filter((n) => n).join(","));
console.log(nums.filter((n) => (n === 0 ? "" : "yes")).join(","));

let unitCalls = 0;
console.log(nums.filter(() => {
  unitCalls++;
  return null;
}).length, unitCalls);
