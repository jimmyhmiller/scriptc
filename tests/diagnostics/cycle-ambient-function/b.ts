import { visit } from "./a.ts";

export const table: Record<string, (value: string) => string> = {
  x: visit,
};
