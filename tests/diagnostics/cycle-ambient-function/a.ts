import { table } from "./b.ts";

// A `declare function` IS a FunctionDeclaration node, but a BODYLESS,
// AMBIENT one: it creates no runtime binding, so nothing is hoisted and
// nothing is exported (Node refuses to instantiate b.ts at all — "does
// not provide an export named 'visit'"). The hoisted-function admission
// therefore requires at least one declaration with a BODY, and the
// top-level read in b.ts stays refused. Overload signatures are bodyless
// too, but they come alongside an implementation that has a body.
export declare function visit(value: string): string;

export function run(kind: string): string {
  return table[kind](kind);
}
