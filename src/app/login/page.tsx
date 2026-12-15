import type { Metadata } from "next";
import { MARCA } from "@/presentation/marca";
import { Aviso } from "@/presentation/ui/aviso";
import { entrar } from "./actions";

export const metadata: Metadata = { title: "Entrar" };

const MENSAGENS: Record<string, string> = {
  "sem-acesso": "Seu usuário não tem acesso ao sistema. Fale com o administrador.",
};

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const erro = typeof sp.erro === "string" ? (MENSAGENS[sp.erro] ?? sp.erro) : undefined;
  const proximo = typeof sp.next === "string" ? sp.next : "";
  return (
    <main className="login">
      <div className="cartao">
        <div className="marca"><i>R</i><span>{MARCA.nome}<small>{MARCA.assinatura}</small></span></div>
        <h1>Entrar</h1>
        <p className="suave">Acesso para a equipe comercial.</p>
        <Aviso erro={erro} />
        <form action={entrar}>
          <input type="hidden" name="next" value={proximo} />
          <div className="campo">
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
          </div>
          <div className="campo">
            <label htmlFor="senha">Senha</label>
            <input id="senha" name="senha" type="password" autoComplete="current-password" required maxLength={200} />
          </div>
          <button className="botao" style={{ width: "100%" }} type="submit">Entrar</button>
        </form>
      </div>
    </main>
  );
}
