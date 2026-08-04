import { dispatch } from "./b.ts";

export function visit(value: string): string {
  return `visited:${value}`;
}

// An ALIASED re-export of a hoisted function: the admission follows the
// alias to the same declaration, so this crosses the cycle too.
export { visit as visitAlias };

// A default-exported function declaration is hoisted the same way.
export default function visitDefault(value: string): string {
  return `default:${value}`;
}

// An OVERLOADED function: the symbol carries two BODYLESS signature
// declarations plus the one implementation that has a body. The
// admission requires a body on at least one declaration (an ambient
// `declare function` has none and is refused), so this proves the
// bodyless signatures alone do not disqualify a real hoisted function.
export function visitOverloaded(value: string): string;
export function visitOverloaded(value: number): string;
export function visitOverloaded(value: string | number): string {
  return `overloaded:${typeof value === "string" ? value : String(value)}`;
}

// A direct call: without noUncheckedIndexedAccess the checker types this
// read non-nullable, and a record read of an absent key TRAPS (no
// undefined is representable in the value type), so a miss is not part of
// what this fixture pins — the cycle-crossing binding is.
export function run(kind: string): string {
  return dispatch[kind](kind);
}
