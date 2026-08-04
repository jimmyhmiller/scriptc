/* The --npm-static opt-in: compile a named npm package's shipped JS
 * STATICALLY, as ordinary program modules, instead of island-running it
 * under --dynamic.
 *
 * The doctrine (slice 2 of the npm story): a package that ships readable,
 * unminified JS alongside its .d.ts can compile through the same
 * JS/CommonJS frontend the program's own JS files use — inference (JSDoc
 * included) types the bodies, and every statement the lowering cannot
 * honor becomes the standard JS runtime fence (the trap throws AT the
 * statement if the program ever drives it — trust-but-verify, never
 * silent trust). The .d.ts is deliberately DROPPED from the opted-in
 * package's resolution: a declaration is a CLAIM about the body, and the
 * compiled artifact must be built from what the body provably is, not
 * from what the declaration says it should be. Program-side use sites
 * therefore typecheck against the INFERRED export surface; where the
 * package's own JSDoc (usually written against that same .d.ts) types a
 * boundary, the declared types flow in through inference and the runtime
 * fences guard the sites the checker could not prove.
 *
 * MECHANISM. Resolution is the single lever:
 *   - tsgo's server-side resolution reads package.json and probes sibling
 *     .d.ts files through the host's virtual-FS hooks, so an opted-in
 *     package's package.json is SHADOWED (its "types"/"typings" fields and
 *     every "types" condition inside "exports" removed), its shipped
 *     declaration files are HIDDEN (fileExists answers false), and its
 *     @types twin is hidden whole — the bundler resolution then lands on
 *     the shipped JS, which allowJs + maxNodeModuleJsDepth admit into the
 *     program as checkable source.
 *   - scriptc's own resolver (resolve.ts) mirrors the same answer: for an
 *     opted-in package the types pass is skipped, the "types" export
 *     condition is dropped, and the @types mangling never runs.
 * Both worlds agreeing, the package's entry (and its internal relative
 * graph) joins userFiles/moduleOrder exactly like program JS, and the
 * whole existing CJS/ESM module machinery — require discipline, the CJS
 * lexer link check, export-identity analysis, %init ordering — applies
 * unchanged.
 *
 * FAILURE MODE: all-or-nothing per package, island fallback. A preflight
 * diagnostic anchored in an opted-in package's files (an unsupported
 * require form, an unshimmed builtin, a resolution miss) marks the
 * package as an OFFENDER; the frontend rebuilds without it and the
 * import takes today's island path (--dynamic) or the requires-dynamic
 * diagnostic (static builds). The fallback is reported in the coverage
 * report, never as a build failure. Checker errors inside opted-in
 * package files do NOT fail preflight and do NOT trigger fallback: the
 * package's author checked it under a different tsconfig, the program's
 * author cannot fix it, and the JS design already says where inference
 * gaps land — the per-statement runtime fences.
 *
 * STATE. One compile at a time: the active set is module state, written
 * by loadProgram (empty when the flag is off) and read by resolve.ts,
 * program.ts, and the lowering. The CLI and the test harness both drive
 * whole compiles sequentially per process, and every loadProgram resets
 * the state, so a flagless compile after a flagged one sees a clean
 * slate. */

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import { rewriteBundlerCjsExports } from "./npm-static-rewrite.js";
import { npmPackageNameOf, npmPackageVersionedNameOf, registerWorkspacePackage, workspacePackageOfPath } from "./shared.js";

let activePackages: ReadonlySet<string> = new Set();
let qualifiedActive = false;
const seenPackages = new Set<string>();

/** Offender records of the CURRENT load attempt: packages whose static
 * compilation the preflight had to refuse, with the first reason. The
 * frontend's fallback loop consumes these and rebuilds without them. */
const offenders = new Map<string, string>();

/** Per-load cache of the bundler-CJS export rewrite (npm-static-rewrite.ts):
 * the host probes the same file many times, and the rewrite parses. */
const rewriteCache = new Map<string, string | null>();

export function setNpmStaticPackages(packages: Iterable<string>): void {
  activePackages = new Set(packages);
  qualifiedActive = false;
  for (const selector of activePackages) {
    if (npmStaticPackageName(selector) !== selector) qualifiedActive = true;
  }
  seenPackages.clear();
  offenders.clear();
  rewriteCache.clear();
  untypedPkgCache.clear();
  realpathProbed.clear();
  installedIdCache.clear();
  nearestCopyCache.clear();
}

export function npmStaticActive(): boolean {
  return activePackages.size > 0;
}

export function npmStaticPackages(): ReadonlySet<string> {
  return activePackages;
}

export function isNpmStaticPackage(name: string | null): boolean {
  return name !== null && activePackages.has(name);
}

/** Plain package name named by an npm-static selector. */
export function npmStaticPackageName(selector: string): string {
  if (selector.startsWith("@")) {
    const slash = selector.indexOf("/");
    const at = selector.lastIndexOf("@");
    return slash >= 0 && at > slash ? selector.slice(0, at) : selector;
  }
  const at = selector.lastIndexOf("@");
  return at > 0 ? selector.slice(0, at) : selector;
}

/** Whether the active set holds any VERSION-QUALIFIED selector. Qualified
 * matching costs an extra runtime-JS resolution probe per bare specifier
 * (resolve.ts), so the plain-only sets pay nothing. */
export function npmStaticHasQualifiedSelector(): boolean {
  return qualifiedActive;
}

/** THE IDENTITY OF A COPY. A version-qualified selector names one installed
 * copy by its package.json `name` and `version` — never by the directory it
 * was installed into. The two differ whenever an `npm:pkg@ver` alias is in
 * play (`"typescript5": "npm:typescript@5.9.3"` installs the package under
 * the importer's nickname), and the directory name is exactly the identity
 * path attribution CANNOT recover: a resolved file lives at the copy's
 * realpath, which spells the package's real name. Keying both resolution
 * and attribution off package.json is what makes the two agree, so an
 * aliased copy is selected as `typescript@5.9.3` — the nickname spelling
 * `typescript5@5.9.3` names no installed package and is refused (see
 * npmStaticOffenders) rather than half-activating.
 *
 * Plain selectors are untouched by this: they keep naming the node_modules
 * DIRECTORY, every version of it. */
export function npmStaticQualifiedSelectorFor(installedId: string): string | null {
  if (!activePackages.has(installedId)) return null;
  seenPackages.add(installedId);
  return installedId;
}

/** Per-load cache of installedIdOf: the shadow probes many files per copy. */
const installedIdCache = new Map<string, string | null>();

/** The installed copy's `name@version`, read from the package directory's
 * own package.json — null when that document is missing, unreadable, or
 * declares no name/version. */
function installedIdOf(pkgDir: string): string | null {
  const hit = installedIdCache.get(pkgDir);
  if (hit !== undefined) return hit;
  let id: string | null = null;
  try {
    const pkg = JSON.parse(readFileSync(`${pkgDir}/package.json`, "utf8")) as {
      name?: unknown;
      version?: unknown;
    };
    if (typeof pkg.name === "string" && pkg.name !== "" && typeof pkg.version === "string") {
      id = `${pkg.name}@${pkg.version}`;
    }
  } catch {
    id = null;
  }
  installedIdCache.set(pkgDir, id);
  return id;
}

/** The QUALIFIED selector claiming the copy a node_modules path belongs to,
 * or null. Plain selectors are decided by the caller against the directory
 * name; this answers only the version-qualified spelling. */
function installedQualifiedName(norm: string, packageName: string): string | null {
  if (!qualifiedActive) return null;
  const fromStore = npmPackageVersionedNameOf(norm);
  if (fromStore !== null && activePackages.has(fromStore)) {
    seenPackages.add(fromStore);
    return fromStore;
  }
  // A store name that is NOT selected still leaves the package.json read
  // below as a live route (a nested install inside another package's store
  // dir carries its own version, and an alias directory's store name is the
  // package's REAL name), so fall through rather than declining — declining
  // here synthesizes a false "no installed copy" offender.
  const marker = `/node_modules/${packageName}`;
  const idx = norm.lastIndexOf(marker);
  if (idx < 0) return null;
  const id = installedIdOf(`${norm.slice(0, idx)}${marker}`);
  return id === null ? null : npmStaticQualifiedSelectorFor(id);
}

/** Cache for nearestQualifiedCopy: the @types twin of one package is probed
 * once per candidate extension per resolution step. */
const nearestCopyCache = new Map<string, string | null>();

/** The qualified selector claiming the copy of `plain` that a resolution
 * starting at `startDir` would find — the NEAREST ancestor directory with a
 * `node_modules/<plain>` entry. Null when no copy is installed along that
 * walk, or when the nearest one is not the selected copy. */
function nearestQualifiedCopy(startDir: string, plain: string): string | null {
  const key = `${startDir}\u0000${plain}`;
  const hit = nearestCopyCache.get(key);
  if (hit !== undefined) return hit;
  let answer: string | null = null;
  for (let dir = startDir; ; ) {
    const pkgDir = `${dir}/node_modules/${plain}`;
    if (existsSync(`${pkgDir}/package.json`)) {
      answer = installedQualifiedName(`${pkgDir}/package.json`, plain);
      break;
    }
    const parent = dirname(dir).split("\\").join("/");
    if (parent === dir) break;
    dir = parent;
  }
  nearestCopyCache.set(key, answer);
  return answer;
}

/** The opted-in package a path belongs to, or null. Attribution uses the
 * INNERMOST node_modules segment (a nested install is its own package);
 * paths with NO node_modules segment consult the workspace registry — an
 * opted-in WORKSPACE package's files live at realpaths outside every
 * node_modules (the symlinked-install shape), and they are that package's
 * files for every consumer of this answer: the fallback loop's offender
 * attribution, the checker-error suppression, and the program-source
 * classification (islandJsFile/userFiles) all agree the opt-in claims
 * them. */
export function npmStaticPackageOfPath(path: string): string | null {
  const pkg = npmPackageNameOf(path);
  if (pkg !== null) {
    // The version-qualified spelling wins when the opt-in used it: two
    // copies of one name (an `npm:pkg@ver` alias, or two dependents pinning
    // different versions) are different packages, and only one is opted in.
    const selected = installedQualifiedName(path.split("\\").join("/"), pkg);
    return selected ?? (activePackages.has(pkg) ? pkg : null);
  }
  const ws = workspacePackageOfPath(path.split("\\").join("/"));
  if (ws !== null && activePackages.has(ws)) {
    seenPackages.add(ws);
    return ws;
  }
  return null;
}

/** Records why a package cannot compile statically this attempt (first
 * reason wins — one line per package in the coverage note). */
export function reportNpmStaticOffender(pkg: string, reason: string): void {
  if (activePackages.has(pkg) && !offenders.has(pkg)) offenders.set(pkg, reason);
}

export function npmStaticOffenders(): ReadonlyMap<string, string> {
  const result = new Map(offenders);
  for (const selector of activePackages) {
    if (npmStaticPackageName(selector) !== selector && !seenPackages.has(selector)) {
      result.set(selector, `no installed copy matching '${selector}' joined the type-checked program`);
    }
  }
  return result;
}

/** The DefinitelyTyped name mangling ("@scope/pkg" → "scope__pkg") — the
 * @types twin that must hide alongside the package's own declarations. */
function mangledTypesName(name: string): string {
  return name.startsWith("@") ? name.slice(1).replace("/", "__") : name;
}

/** See shadowTargetOf: realpaths an opted-in package's node_modules dir
 * once per load and registers workspace-symlinked installs. */
const realpathProbed = new Set<string>();

function registerWorkspaceRealpath(pkg: string, nmDir: string): void {
  if (realpathProbed.has(nmDir)) return;
  realpathProbed.add(nmDir);
  try {
    const real = realpathSync(nmDir).split("\\").join("/");
    if (real !== nmDir && !real.includes("/node_modules/")) registerWorkspacePackage(pkg, real);
  } catch {
    /* dangling symlink / missing dir — nothing to register */
  }
}

/** node_modules path classification for the fs shadow: which opted-in
 * package (if any) the path is inside, and whether it is inside that
 * package's @types twin instead. A path with no node_modules segment can
 * still be an opted-in WORKSPACE package's real home (the symlinked
 * install's realpath — loadProgram registers those before the host is
 * created, so probes along the package's internal relative edges hide the
 * declaration twins too). */
function shadowTargetOf(path: string): { pkg: string; viaTypes: boolean } | null {
  const norm = path.split("\\").join("/");
  const idx = norm.lastIndexOf("/node_modules/");
  if (idx === -1) {
    const ws = workspacePackageOfPath(norm);
    if (ws !== null && activePackages.has(ws)) {
      seenPackages.add(ws);
      return { pkg: ws, viaTypes: false };
    }
    return null;
  }
  const rest = norm.slice(idx + "/node_modules/".length);
  const parts = rest.split("/");
  const first = parts[0] ?? "";
  const dirName = first.startsWith("@") ? `${first}/${parts[1] ?? ""}` : first;
  const qualified = installedQualifiedName(norm, dirName);
  if (qualified !== null) {
    registerWorkspaceRealpath(qualified, `${norm.slice(0, idx)}/node_modules/${dirName}`);
    return { pkg: qualified, viaTypes: false };
  }
  if (activePackages.has(dirName)) {
    /* An opted-in package first seen through a node_modules path may be a
     * WORKSPACE SYMLINK whose realpath escapes node_modules — and the
     * host reads file CONTENT at realpaths, where nothing path-shaped
     * marks the package. The entry-anchored probe in loadProgram misses
     * nested realms (a monorepo driver outside every package realm), so
     * the shadow registers the realpath the moment resolution touches the
     * symlink — always before any content read along it. */
    registerWorkspaceRealpath(dirName, `${norm.slice(0, idx)}/node_modules/${dirName}`);
    return { pkg: dirName, viaTypes: false };
  }
  if (first === "@types") {
    const mangled = parts[1] ?? "";
    for (const selector of activePackages) {
      const plain = npmStaticPackageName(selector);
      if (mangledTypesName(plain) !== mangled) continue;
      // A PLAIN selector claims every copy of the name, so its @types twin
      // hides wherever it sits.
      if (plain === selector) return { pkg: selector, viaTypes: true };
      // A QUALIFIED selector claims ONE copy, and hiding the twin whole
      // would strip the declarations the OTHER copies resolve through —
      // those copies were never opted in, and the promise is that they keep
      // today's types-first behaviour exactly. Hide the twin only where
      // resolution would pair it with the selected copy: the nearest
      // `node_modules/<pkg>` reachable from this twin's own realm is the
      // one a lookup landing here would also find.
      if (nearestQualifiedCopy(norm.slice(0, idx), plain) === selector) {
        return { pkg: selector, viaTypes: true };
      }
    }
  }
  return null;
}

/** The opted-in package.json transform, applied identically in BOTH
 * resolution worlds (the tsgo host's fs shadow and resolve.ts):
 *   1. every types claim goes — the top-level "types"/"typings" fields
 *      and every "types"/"typings" condition key inside "exports"
 *      (recursively; condition objects nest) — so resolution lands on
 *      runtime JS;
 *   2. CJS-first: a condition object carrying BOTH "import" and "require"
 *      has its "import" value REWRITTEN to the "require" target. The
 *      import-side of a wrapper-style dual (commander's esm.mjs) is pure
 *      name plumbing over the CJS implementation — `export const {…} =
 *      cjsDefault`, a re-export shape with no static lowering — while the
 *      CJS side engages the compiler's richest machinery (the CJS lexer
 *      link check, export-identity analysis, require discipline).
 *      Behavior is identical for wrapper duals (both sides evaluate the
 *      same CJS module); genuinely dual-BEHAVIOR packages are outside the
 *      pilot's supported surface — the differential contract gates every
 *      opted-in package. Import-only (pure ESM) packages are untouched
 *      and compile as native ES modules. */
export function npmStaticTransformPkgJson(pkg: Record<string, unknown>): void {
  delete pkg["types"];
  delete pkg["typings"];
  const transform = (v: unknown): void => {
    if (v === null || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const item of v) transform(item);
      return;
    }
    const obj = v as Record<string, unknown>;
    delete obj["types"];
    delete obj["typings"];
    // 0. The "node" condition HOISTS: Node's runtime resolution matches it
    //    (yaml's `{ types, node: "./dist/index.js", default: "./browser/
    //    index.js" }` runs the node dist; the browser dist is a DIFFERENT
    //    artifact), while the bundler condition set both resolution worlds
    //    use ({types, import, default}) would fall through to "default".
    //    The node target splices in AT ITS KEY POSITION — a string emits
    //    under import+require (either matcher finds it there), an object's
    //    entries splice inline — earlier real keys keep winning, exactly
    //    Node's first-match-in-key-order rule.
    if (obj["node"] !== undefined) {
      const entries = Object.entries(obj);
      for (const k of Object.keys(obj)) delete obj[k];
      for (const [k, val] of entries) {
        if (k !== "node") {
          if (!(k in obj)) obj[k] = val;
          continue;
        }
        const inner: Record<string, unknown> =
          typeof val === "string"
            ? { import: val, require: val }
            : val !== null && typeof val === "object" && !Array.isArray(val)
              ? (val as Record<string, unknown>)
              : {};
        for (const [ik, iv] of Object.entries(inner)) {
          if (!(ik in obj)) obj[ik] = iv;
        }
      }
    }
    if (obj["import"] !== undefined && obj["require"] !== undefined) {
      obj["import"] = obj["require"];
    }
    for (const value of Object.values(obj)) transform(value);
  };
  if (pkg["exports"] !== undefined) transform(pkg["exports"]);
}

/** npmStaticTransformPkgJson over a package.json TEXT (the fs shadow's
 * form). Malformed documents pass through untouched — resolution reports
 * them exactly as it always did. */
export function npmStaticTransformPkgJsonText(text: string): string {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return text;
  }
  if (doc === null || typeof doc !== "object" || Array.isArray(doc)) return text;
  npmStaticTransformPkgJson(doc as Record<string, unknown>);
  return JSON.stringify(doc);
}

/** True for declaration-file names (the claims the opted-in resolution
 * must not see). */
function isDeclarationFileName(path: string): boolean {
  return /\.d\.(ts|mts|cts)$/.test(path) || path.endsWith(".d.json.ts");
}

function isNodeModulesPathNorm(path: string): boolean {
  return path.split("\\").join("/").includes("/node_modules/");
}

/** Whether the package owning `path` is UNTYPED for the checker: no
 * "types"/"typings" claim, no root .d.ts entry, and no installed @types
 * twin along the walk-up — the packages whose flagless import surface is
 * `any` (see the any-surface stub in the fs shadow). Cached per package
 * directory for the load's lifetime. */
const untypedPkgCache = new Map<string, boolean>();

function packageIsUntyped(path: string): boolean {
  const norm = path.split("\\").join("/");
  const idx = norm.lastIndexOf("/node_modules/");
  if (idx === -1) return false;
  const rest = norm.slice(idx + "/node_modules/".length);
  const parts = rest.split("/");
  const first = parts[0] ?? "";
  if (first.startsWith("@types")) return false; // a twin IS the types
  const dirName = first.startsWith("@") ? `${first}/${parts[1] ?? ""}` : first;
  const pkgDir = `${norm.slice(0, idx)}/node_modules/${dirName}`;
  const hit = untypedPkgCache.get(pkgDir);
  if (hit !== undefined) return hit;
  let untyped = true;
  try {
    const pkg = JSON.parse(readFileSync(`${pkgDir}/package.json`, "utf8")) as Record<string, unknown>;
    if (pkg["types"] !== undefined || pkg["typings"] !== undefined) untyped = false;
    if (untyped && typeof pkg["exports"] === "object" && pkg["exports"] !== null) {
      // a "types" condition anywhere inside exports is a claim too
      untyped = !JSON.stringify(pkg["exports"]).includes('"types"');
    }
  } catch {
    /* no package.json — keep probing */
  }
  if (untyped && existsSync(`${pkgDir}/index.d.ts`)) untyped = false;
  if (untyped) {
    // the @types twin, hoisted anywhere up the realm chain
    const mangled = mangledTypesName(dirName);
    for (let dir = dirname(pkgDir); ; ) {
      const parent = dirname(dir);
      if (existsSync(`${dir}/node_modules/@types/${mangled}/package.json`) || existsSync(`${dir}/@types/${mangled}/package.json`)) {
        untyped = false;
        break;
      }
      if (parent === dir) break;
      dir = parent;
    }
  }
  untypedPkgCache.set(pkgDir, untyped);
  return untyped;
}

export interface NpmStaticFsShadow {
  /** Shadowed CONTENT for a real path (the types-stripped package.json),
   * or undefined (no shadow — fall through). */
  readFile: (path: string) => string | undefined;
  /** True when the path must not exist for the type-checker's resolution
   * (an opted-in package's shipped .d.ts, or its @types twin whole). */
  hideFile: (path: string) => boolean;
}

/** The virtual-FS shadow loadProgram hands the tsgo host — null when the
 * flag is off, so flagless compiles keep the exact host behavior. */
export function npmStaticFsShadow(): NpmStaticFsShadow | null {
  if (!npmStaticActive()) return null;
  return {
    readFile: (path) => {
      const target = shadowTargetOf(path);
      /* NON-OPTED node_modules JS: maxNodeModuleJsDepth (set only on
       * --npm-static loads) admits third-party JS the flagless build never
       * types, and an UNTYPED package's inferred surface would then
       * replace the `any` its imports contribute flagless — changing the
       * PROGRAM's own types under a flag that promised to touch only the
       * opted-in packages (the jaro-winkler shape: an @ts-ignore'd import
       * whose result feeds program arithmetic). Serve those files as the
       * any-surface stub instead: the import types exactly what the
       * flagless build typed. Typed packages (own .d.ts or an installed
       * @types twin) resolve types-first and never reach here. */
      if (!target) {
        if (
          (path.endsWith(".js") || path.endsWith(".cjs")) &&
          isNodeModulesPathNorm(path) &&
          !existsSync(path.replace(/\.(js|cjs)$/, ".d.ts")) && // a sibling .d.ts types this very file
          packageIsUntyped(path)
        ) {
          return "module.exports = (() => { let u; return u; })();\n";
        }
        return undefined;
      }
      if (target.viaTypes) return undefined;
      if (path.endsWith("/package.json") || path.endsWith("\\package.json")) {
        try {
          return npmStaticTransformPkgJsonText(readFileSync(path, "utf8"));
        } catch {
          return undefined;
        }
      }
      // Bundler-emitted CJS files get their export surface respelled in
      // the plain CJS both worlds model (npm-static-rewrite.ts) — the ONE
      // program serves checker and lowering, so the rewrite is the text
      // everywhere downstream (statement walks, the CJS lexer link check,
      // diagnostics rendering; original line offsets survive by
      // construction). A `degrade` answer (a __toESM interop construct the
      // recognizers cannot finish) marks the PACKAGE an offender with the
      // reason — the fallback loop islands it, never a failed build — and
      // the file serves untouched for the doomed load.
      if (path.endsWith(".js") || path.endsWith(".cjs")) {
        const hit = rewriteCache.get(path);
        if (hit !== undefined) return hit ?? undefined;
        let rewritten: string | null = null;
        try {
          const answer = rewriteBundlerCjsExports(readFileSync(path, "utf8"), path);
          if (answer !== null && typeof answer === "object") {
            reportNpmStaticOffender(target.pkg, answer.degrade);
          } else {
            rewritten = answer;
          }
        } catch {
          rewritten = null; // unreadable/unparseable: fall through untouched
        }
        rewriteCache.set(path, rewritten);
        return rewritten ?? undefined;
      }
      return undefined;
    },
    hideFile: (path) => {
      const target = shadowTargetOf(path);
      if (!target) return false;
      if (target.viaTypes) return true; // the @types twin hides whole
      return isDeclarationFileName(path);
    },
  };
}

/* ── auto-detection (--npm-static=auto) ─────────────────────────────────
 * The criteria the design doc names: the package ships its OWN .d.ts (a
 * declaration surface its author maintains against the JS — @types twins
 * are third-party claims and do not qualify), the runtime JS is readable
 * (unminified: real lines, ordinary line lengths), and the source shows
 * no build-transform markers (a bundled/transpiled dist is not the code
 * the author checked). Best-effort: a package that slips through and
 * fails preflight falls back to the island like any offender. */

/* Only a bundler RUNTIME disqualifies now: webpack's module registry has
 * no static story (the graph lives in numbered closures). The tsc/babel
 * __esModule stamp and esbuild's helper preambles used to disqualify too,
 * but the bundler-emitted CJS export rewrite (npm-static-rewrite.ts)
 * types the getter-table shapes and the offender attribution degrades a
 * package whose surface still breaks its consumers — so those bundles are
 * worth ATTEMPTING: eligible when the .d.ts and unminified criteria hold,
 * gracefully per-package-degraded when the attempt fails. */
const TRANSFORM_MARKERS = ["__webpack_require__"];

/** Unminified-JS heuristic over an entry source: at least two lines and
 * an average line length under 200 characters (minified dists are one
 * enormous line; readable code averages well under 100). */
export function looksUnminified(source: string): boolean {
  const lines = source.split("\n");
  if (lines.length < 2) return false;
  return source.length / lines.length <= 200;
}

export function hasTransformMarkers(source: string): boolean {
  return TRANSFORM_MARKERS.some((m) => source.includes(m));
}

/** Auto-mode eligibility for one candidate package: `typesFile` is what
 * the ordinary (types-first) resolution answered for the import,
 * `jsEntry` what the js-only resolution answers. Returns null when
 * eligible, else the human-readable reason it is not. */
export function npmStaticIneligibleReason(
  pkgName: string,
  typesFile: string,
  jsEntry: string | null,
): string | null {
  if (npmPackageNameOf(typesFile) !== pkgName) {
    return "its declared types come from a third-party @types package, not the package itself";
  }
  if (!/\.d\.(ts|mts|cts)$/.test(typesFile)) {
    return "it ships no own .d.ts declaration surface";
  }
  if (jsEntry === null) return "no runtime JS entry resolves";
  let source: string;
  try {
    source = readFileSync(jsEntry, "utf8");
  } catch {
    return `its runtime entry ${jsEntry} cannot be read`;
  }
  if (!looksUnminified(source)) return "its shipped JS looks minified";
  if (hasTransformMarkers(source)) {
    return "its shipped JS carries build-transform markers (bundled/transpiled dist)";
  }
  return null;
}
