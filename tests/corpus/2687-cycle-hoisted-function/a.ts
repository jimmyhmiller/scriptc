import { dispatch } from "./b.ts";

export function visit(value: string): string {
  return `visited:${value}`;
}

export function run(kind: string): string {
  return dispatch[kind]?.(kind) ?? "missing";
}
