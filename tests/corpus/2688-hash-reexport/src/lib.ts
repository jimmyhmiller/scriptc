// A TOP-LEVEL side effect: it prints only if the re-export below really
// recorded a module edge. A dropped edge leaves this module out of the
// init order entirely, and the program still runs — silently missing
// this line, which is exactly the divergence the fixture pins.
console.log("lib init");

export const value = 42;

export function shout(s: string): string {
  return s.toUpperCase();
}
