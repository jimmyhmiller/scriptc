// push accepts ordinary and spread arguments in one call, preserving order
// and returning the final length.

const xs = [1];
const middle = [2, 3];
console.log(xs.push(0, ...middle, 4), xs.join(","));

const words = ["a"];
const more = ["c", "d"];
console.log(words.push("b", ...more, "e", ...["f"]), words.join(""));
