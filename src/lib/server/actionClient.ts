export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export async function unwrapAction<T>(
  promise: Promise<ActionResult<T>>,
): Promise<T> {
  const result = await promise
  if (!result.ok) {
    throw new Error(result.error || 'Action failed.')
  }
  return result.data
}
