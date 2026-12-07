export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Desembrulha o retorno de uma server action no cliente: devolve `data` ou lança
 * um Error com a mensagem pronta pra mostrar.
 */
export async function unwrapAction<T>(result: Promise<ActionResult<T>>): Promise<T> {
  const r = await result;
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
