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
