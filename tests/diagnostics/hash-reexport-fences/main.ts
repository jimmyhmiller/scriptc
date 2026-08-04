// A "#" re-export is a PROJECT module edge only when the imports field
// maps it to one of the program's OWN sources (tests/corpus/2688-hash-reexport
// pins that one). The aliases here do not, and every one of them is still
// a specifier Node resolves happily — so each keeps exactly the story its
// TARGET's own spelling has, never a synthesized startup crash:
//   #pkg   names an INSTALLED package, so it meets the package fence, the
//          same one the direct "mathkit" star re-export below meets;
//   #types names a declaration-only file — nothing to run there either.
// Only a specifier the imports field NEVER maps is Node's own refusal
// (ERR_PACKAGE_IMPORT_NOT_DEFINED), and the bare "#" is not a valid
// specifier name at all — those two, and only those two, are the crash.
export * from "#pkg";
export * from "mathkit";
export { origin } from "#pkg";
export { t } from "#types";
export { missing } from "#gone";
export { alsoMissing } from "#";
