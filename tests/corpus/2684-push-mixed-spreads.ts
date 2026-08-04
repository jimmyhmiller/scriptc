// push accepts ordinary and spread arguments in one call, preserving order
// and returning the final length.

const xs = [1];
const middle = [2, 3];
console.log(xs.push(0, ...middle, 4), xs.join(","));

const words = ["a"];
const more = ["c", "d"];
console.log(words.push("b", ...more, "e", ...["f"]), words.join(""));

// SELF-SPREAD is the case the gather exists for: JS evaluates and iterates
// every argument BEFORE any append, so the spread sees the PRE-push array.
// An in-place append sequence would let the first append feed the spread.
const self = [1, 2];
console.log(self.push(0, ...self, 9), self.join(","));

// A self-spread as the SOLE argument takes the fast path instead.
const solo = [1, 2];
console.log(solo.push(...solo), solo.join(","));

// An EMPTY spread contributes nothing but must not disturb order.
const empty: number[] = [7];
console.log(empty.push(...[], 8, ...[]), empty.join(","));

// Several spreads in one call, interleaved with fixed arguments.
const many = ["a"];
const mid = ["c", "d"];
console.log(many.push("b", ...mid, "e", ...["f", "g"], "h"), many.join(""));

// A same-element Set drains in insertion order.
const fromSet = [0];
const set = new Set<number>([3, 1, 3, 2]);
console.log(fromSet.push(1, ...set, 4), fromSet.join(","));
