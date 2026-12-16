const KEY = Symbol.for('hookwise.content')

type Runtime = { readonly id?: string }
type Scope = { [KEY]?: () => boolean }

/** True while this script's extension context is valid; false once the extension was reloaded. */
export function isAlive(runtime: Runtime | undefined): boolean {
  try {
    return Boolean(runtime?.id)
  } catch {
    return false // "Extension context invalidated"
  }
}

/**
 * Decides whether this content script instance should run.
 *
 * The script can be injected twice into a page (manifest + injection into open tabs). After an
 * extension reload, Chrome runs the new script in the same isolated world as the old, orphaned
 * one, so a plain "already loaded" flag would stop the new instance and leave the page with no
 * live script. The flag therefore holds a liveness check bound to the old instance's runtime.
 * The flag lives in the isolated world: page scripts cannot read or set it.
 */
export function claimPage(scope: object, runtime: Runtime): boolean {
  const s = scope as Scope
  if (s[KEY]?.()) return false
  s[KEY] = () => isAlive(runtime)
  return true
}
