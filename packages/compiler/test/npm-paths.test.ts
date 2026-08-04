/* Package attribution for files inside a pnpm store, and the copy a
 * version-qualified --npm-static selector names.
 *
 * The store dir is NOT a package boundary: pnpm puts a package's own copy
 * AND its dependencies side by side under one
 * `.pnpm/<name>@<version>/node_modules/` directory. Attribution therefore
 * has to key off the innermost node_modules entry, not the store segment —
 * otherwise `--npm-static dependent@1.0.0` silently claims every dependency
 * that dependent pulled in, stripping their types and hiding their .d.ts.
 *
 * The selector suite below pins the OTHER half: a qualified selector names
 * an installed COPY, and the two worlds that must agree about which files
 * that copy owns — the resolver (resolve.ts) and the path-keyed attribution
 * plus fs shadow (npm-static.ts) — both read the copy's package.json, so
 * they answer one package.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import {
  npmStaticFsShadow,
  npmStaticOffenders,
  npmStaticPackageName,
  npmStaticPackageOfPath,
  setNpmStaticPackages,
} from "../src/frontend/npm-static.js";
import { clearResolveCaches, resolveBareModule } from "../src/frontend/resolve.js";
import { npmPackageNameOf, npmPackageVersionedNameOf } from "../src/frontend/shared.js";

const STORE = "/repo/node_modules/.pnpm";

test("a store path names the package whose own copy it is", () => {
  expect(npmPackageVersionedNameOf(`${STORE}/escape-string-regexp@5.0.0/node_modules/escape-string-regexp/index.js`))
    .toBe("escape-string-regexp@5.0.0");
});

test("a scoped store dir decodes the '+' separator back to '/'", () => {
  expect(npmPackageVersionedNameOf(`${STORE}/@eslint+config-array@0.21.2/node_modules/@eslint/config-array/index.js`))
    .toBe("@eslint/config-array@0.21.2");
});

test("a peer-suffixed store dir keeps only the package's own version", () => {
  expect(npmPackageVersionedNameOf(`${STORE}/react-dom@18.2.0_react@18.2.0/node_modules/react-dom/index.js`))
    .toBe("react-dom@18.2.0");
});

/* The regression: a DEPENDENCY nested in another package's store dir. */
test("a dependency inside another package's store dir is not attributed to it", () => {
  const dep = `${STORE}/@eslint+config-array@0.21.2/node_modules/debug/src/index.js`;
  expect(npmPackageNameOf(dep)).toBe("debug");
  expect(npmPackageVersionedNameOf(dep)).toBeNull();
});

test("a scoped dependency inside another package's store dir is not attributed to it", () => {
  expect(npmPackageVersionedNameOf(`${STORE}/rollup@4.9.0/node_modules/@rollup/plugin-node-resolve/dist/es/index.js`))
    .toBeNull();
});

test("paths outside a pnpm store have no version-qualified name", () => {
  expect(npmPackageVersionedNameOf("/repo/node_modules/lodash/index.js")).toBeNull();
  expect(npmPackageVersionedNameOf("/repo/src/main.ts")).toBeNull();
});

/* ---- selector parsing: where the version starts ---- */

test("a selector splits its version off at the right '@'", () => {
  expect(npmStaticPackageName("slash")).toBe("slash");
  expect(npmStaticPackageName("slash@5.1.0")).toBe("slash");
  expect(npmStaticPackageName("@scope/pkg")).toBe("@scope/pkg");
  expect(npmStaticPackageName("@scope/pkg@1.2.3")).toBe("@scope/pkg");
  // A prerelease tag carries its own '@'-free text; the LAST '@' still
  // opens the version.
  expect(npmStaticPackageName("pkg@1.0.0-beta.1")).toBe("pkg");
});

/* ---- the copy a qualified selector names ---- */

const written: string[] = [];

function write(path: string, text: string): string {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
}

/** An install tree exercising the three shapes a qualified selector has to
 * get right. Returns its root. */
function installTree(): string {
  // realpath'd: resolution answers realpaths (macOS's /var → /private/var).
  const root = realpathSync(mkdtempSync(join(tmpdir(), "scriptc-npm-static-")));
  written.push(root);
  write(join(root, "app.ts"), "export {};\n");

  // 1. An `npm:real-pkg@1.0.0` ALIAS: the directory carries the importer's
  //    nickname, the package inside carries its own name.
  const alias = join(root, "node_modules/alias-dir");
  write(join(alias, "package.json"), JSON.stringify({ name: "real-pkg", version: "1.0.0", main: "index.js", types: "index.d.ts" }));
  write(join(alias, "index.js"), "module.exports.hi = () => 1;\n");
  write(join(alias, "index.d.ts"), "export declare function hi(): number;\n");

  // 2. TWO copies of one name in two realms, each typed by an @types twin.
  for (const [dir, version] of [[root, "1.0.0"], [join(root, "inner"), "2.0.0"]] as const) {
    write(join(dir, "node_modules/duo/package.json"), JSON.stringify({ name: "duo", version, main: "index.js" }));
    write(join(dir, "node_modules/duo/index.js"), "module.exports.hi = () => 1;\n");
    write(join(dir, "node_modules/@types/duo/package.json"), JSON.stringify({ name: "@types/duo", version, types: "index.d.ts" }));
    write(join(dir, "node_modules/@types/duo/index.d.ts"), "export declare function hi(): number;\n");
  }
  write(join(root, "inner/app.ts"), "export {};\n");

  // 3. A SUBPATH answered through a nested package.json — the shape whose
  //    packageId (5.9.3's rule) takes that document's usually-absent
  //    version, not the installed copy's.
  const sub = join(root, "node_modules/subby");
  write(join(sub, "package.json"), JSON.stringify({ name: "subby", version: "3.2.1", main: "dist/index.js", types: "types/index.d.ts" }));
  write(join(sub, "dist/index.js"), "module.exports.hi = () => 1;\n");
  write(join(sub, "dist/load.js"), "module.exports.load = () => 1;\n");
  write(join(sub, "types/index.d.ts"), "export declare function hi(): number;\n");
  write(join(sub, "types/load.d.ts"), "export declare function load(): number;\n");
  write(join(sub, "load/package.json"), JSON.stringify({ main: "../dist/load.js", types: "../types/load.d.ts" }));
  return root;
}

function select(packages: string[]): void {
  setNpmStaticPackages(packages);
  clearResolveCaches();
}

afterEach(() => {
  select([]);
  for (const root of written.splice(0)) rmSync(root, { recursive: true, force: true });
});

/* An alias install: the two resolver paths disagreed — matching used the
 * IMPORT SPELLING while attribution used the package's real name, so
 * neither spelling worked. Both key off package.json now. */
test("a qualified selector names an aliased copy by its real package.json name", () => {
  const root = installTree();
  const from = join(root, "app.ts");

  select(["real-pkg@1.0.0"]);
  const opted = resolveBareModule(from, "alias-dir");
  expect(opted?.typesFile.endsWith("index.js")).toBe(true);
  expect(opted?.packageName).toBe("real-pkg@1.0.0");
  // The half the resolver cannot see: the same copy's files, attributed by
  // path, answer the same selector.
  expect(npmStaticPackageOfPath(opted!.typesFile)).toBe("real-pkg@1.0.0");
});

test("the alias DIRECTORY spelling names no installed copy and is refused", () => {
  const root = installTree();
  const from = join(root, "app.ts");

  select(["alias-dir@1.0.0"]);
  const plain = resolveBareModule(from, "alias-dir");
  // Types-first, exactly as with no selector at all — no half-activation.
  expect(plain?.typesFile.endsWith("index.d.ts")).toBe(true);
  expect(npmStaticPackageOfPath(join(root, "node_modules/alias-dir/index.js"))).toBeNull();
  expect(npmStaticOffenders().get("alias-dir@1.0.0")).toContain("no installed copy matching");
});

/* Hiding the @types twin whole stripped the declarations the NON-selected
 * copies resolve through. The twin hides only in the realm whose copy the
 * selector actually named. */
test("a qualified selector hides the @types twin only for the copy it names", () => {
  const root = installTree();

  select(["duo@1.0.0"]);
  const shadow = npmStaticFsShadow()!;
  expect(shadow.hideFile(join(root, "node_modules/@types/duo/index.d.ts"))).toBe(true);
  expect(shadow.hideFile(join(root, "inner/node_modules/@types/duo/index.d.ts"))).toBe(false);
  // …and the unmatched copy keeps resolving types-first through it.
  expect(resolveBareModule(join(root, "inner/app.ts"), "duo")?.typesFile).toBe(
    join(root, "inner/node_modules/@types/duo/index.d.ts"),
  );
});

test("a PLAIN selector still claims every copy, so the twin hides whole", () => {
  const root = installTree();

  select(["duo"]);
  const shadow = npmStaticFsShadow()!;
  expect(shadow.hideFile(join(root, "node_modules/@types/duo/index.d.ts"))).toBe(true);
  expect(shadow.hideFile(join(root, "inner/node_modules/@types/duo/index.d.ts"))).toBe(true);
});

/* A nested package.json answers the subpath, and its document declares no
 * version — matching on it left the qualified selector inert while the
 * plain one opted in. */
test("a qualified selector reaches subpaths answered by a nested package.json", () => {
  const root = installTree();
  const from = join(root, "app.ts");

  select([]);
  expect(resolveBareModule(from, "subby/load")?.typesFile).toBe(join(root, "node_modules/subby/types/load.d.ts"));

  select(["subby"]);
  const viaPlain = resolveBareModule(from, "subby/load")!;
  select(["subby@3.2.1"]);
  const viaQualified = resolveBareModule(from, "subby/load")!;

  expect(viaPlain.typesFile).toBe(join(root, "node_modules/subby/dist/load.js"));
  expect(viaQualified.typesFile).toBe(viaPlain.typesFile);
  expect(viaQualified.packageName).toBe("subby@3.2.1");
  expect(npmStaticPackageOfPath(viaQualified.typesFile)).toBe("subby@3.2.1");
});
