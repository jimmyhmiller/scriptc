import visitDefault, { visitAlias, visit, visitOverloaded } from "./a.ts";

// All three cycle-crossing reads happen at TOP LEVEL, during the init
// window — legal only because each names a hoisted function declaration.
// PLAIN keys: a computed key would be non-inert for its own reason.
export const dispatch: Record<string, (value: string) => string> = {
  x: visit,
  aliased: visitAlias,
  fallback: visitDefault,
  overloaded: visitOverloaded,
};
