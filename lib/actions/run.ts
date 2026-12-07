import type { ActionResult } from "./result";

const OVERLOAD_PATTERN =
  /max client|too many clients|remaining connection slots|connection_closed|connect_timeout|statement timeout|econnreset|etimedout/i;

function isNextControlFlow(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

/**
 * Erros lançados de propósito com `new Error("mensagem")` vão pra tela como estão.
 * Qualquer outra coisa (Postgres, rede, bug) vira uma mensagem genérica com um
 * código que também aparece no log da Vercel.
 */
export function actionErrorMessage(error: unknown, action: string): string {
  const isPlainError =
    error instanceof Error &&
    error.constructor === Error &&
    !("code" in error) &&
    error.message.trim().length > 0;
  if (isPlainError) return error.message;

  const ref = Math.random().toString(36).slice(2, 8).toUpperCase();
  console.error(`[action:${action}] ref=${ref}`, error);

  const raw = error instanceof Error ? `${error.message} ${String((error as { code?: unknown }).code ?? "")}` : "";
  if (OVERLOAD_PATTERN.test(raw)) {
    return `O banco tá sobrecarregado agora. Espera uns segundos e tenta de novo. (código ${ref})`;
  }
  return `Deu ruim no servidor. Tenta de novo; se continuar, manda o código ${ref} pro admin.`;
}

export async function runAction<T>(
  action: string,
  fn: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (isNextControlFlow(error)) throw error;
    return { ok: false, error: actionErrorMessage(error, action) };
  }
}
