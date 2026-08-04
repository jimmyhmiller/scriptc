// Logical assignment on writable scalar and union locals. The right side is
// lazy and the assigned value is the deciding operand, exactly as in Node.

let calls = 0;
function rhs(value: string): string {
  calls++;
  return value;
}

let a = "";
a ||= rhs("fallback");
console.log(a, calls);
a ||= rhs("unused");
console.log(a, calls);

let b = "keep";
b &&= rhs("changed");
console.log(b, calls);
b = "";
b &&= rhs("unused");
console.log(JSON.stringify(b), calls);

let maybe: string | undefined = undefined;
maybe ||= rhs("present");
console.log(maybe, calls);
maybe &&= rhs("again");
console.log(maybe, calls);

// The guard admits f64, bool, jsval and dyn targets too — none of which the
// fixture exercised. The number edges are the interesting ones: -0 and NaN
// are falsy, so ||= must write and &&= must not.
let n = 0;
n ||= 5;
console.log("n", n);
let negZero = -0;
negZero ||= 7;
console.log("negZero", negZero);
let nan = NaN;
nan ||= 9;
console.log("nan", nan);
let nonZero = 3;
nonZero &&= 4;
console.log("nonZero", nonZero);
let zero = 0;
zero &&= 11;
console.log("zero", zero);

let flag = false;
flag ||= true;
console.log("flag", flag);
let onFlag = true;
onFlag &&= false;
console.log("onFlag", onFlag);

// A dyn target (JSON-typed) goes through the checked-dynamic truthiness.
const parsedDyn: unknown = JSON.parse("0");
let dynSlot: unknown = parsedDyn;
dynSlot ||= "fallback";
console.log("dyn", dynSlot);
