import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function chavesPublicas() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) throw new Error("NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY não configuradas");
  return { url, chave };
}

/** Cliente do Supabase para Server Components e Server Actions, com a sessão nos cookies. */
export async function supabaseDoServidor() {
  const { url, chave } = chavesPublicas();
  const armazem = await cookies();
  return createServerClient(url, chave, {
    cookies: {
      getAll: () => armazem.getAll(),
      setAll: (lista) => {
        try { lista.forEach(({ name, value, options }) => armazem.set(name, value, options)); }
        catch { /* em Server Component não dá para gravar cookie; o proxy renova a sessão */ }
      },
    },
  });
}
