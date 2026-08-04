import { table } from "./b.ts";

// NOT a hoisted function declaration — a const holding an arrow. Its
// binding is in TDZ during the cycle's init window, so the top-level read
// in b.ts must still be refused. This is the boundary of the
// hoisted-function admission: the shape LOOKS the same at the use site.
export const visit = (value: string): string => `visited:${value}`;

export function run(kind: string): string {
  return table[kind](kind);
}
