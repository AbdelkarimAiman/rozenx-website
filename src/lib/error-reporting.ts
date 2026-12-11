export function reportRuntimeError(error: unknown, context: Record<string, unknown> = {}) {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error("[rozenx:runtime-error]", err.message, context);
}
