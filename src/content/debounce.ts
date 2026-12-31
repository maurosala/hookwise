export interface Debounced {
  (): void
  cancel(): void
}

/**
 * Runs `task` once calls have stopped for `waitMs`, and at the latest `maxWaitMs` after the first
 * one: a page that never stops changing must not postpone it forever.
 */
export function debounce(task: () => void, waitMs: number, maxWaitMs: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | undefined
  let deadline: number | undefined

  function cancel(): void {
    clearTimeout(timer)
    deadline = undefined
  }

  function call(): void {
    const now = performance.now()
    deadline ??= now + maxWaitMs
    clearTimeout(timer)
    timer = setTimeout(() => {
      deadline = undefined
      task()
    }, Math.max(0, Math.min(waitMs, deadline - now)))
  }

  return Object.assign(call, { cancel })
}
