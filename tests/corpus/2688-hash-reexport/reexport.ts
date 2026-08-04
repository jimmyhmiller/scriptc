// A re-export through a "#" imports-field specifier. It resolves to the
// program's own sources through package.json, not the filesystem, so it
// needs the PROJECT resolver — the relative-only one answers null and the
// edge disappears.
export { shout, value } from "#lib";
