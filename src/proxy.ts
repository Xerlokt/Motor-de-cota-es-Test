import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { decidirAcesso } from "@/application/politica-de-rotas";

/**
 * Primeira barreira: sem sessão não passa de /login nem da proposta pública.
 * O papel (admin/vendedor) e o perfil ativo são conferidos nos layouts e nas ações, perto dos dados.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) return new NextResponse("Servidor sem configuração de login.", { status: 500 });

  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims(); // confere a assinatura do token e renova a sessão se preciso
  const decisao = decidirAcesso(request.nextUrl.pathname, { sessao: !!data?.claims, perfilVerificado: false });

  if (decisao.tipo === "permitir") return resposta;

  const final = decisao.tipo === "redirecionar"
    ? NextResponse.redirect(new URL(decisao.para, request.url))
    : NextResponse.json({ erro: decisao.status === 401 ? "Faça login" : "Sem permissão" }, { status: decisao.status });
  resposta.cookies.getAll().forEach((c) => final.cookies.set(c)); // preserva cookies renovados
  return final;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
