import Link from "next/link";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { alterarUsuario, criarUsuario } from "./actions";

export const dynamic = "force-dynamic";

export default async function Usuarios({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const usuarios = await container().usuarios.listar(ator);
  const editando = typeof sp.editar === "string" ? usuarios.find((u) => u.id === sp.editar) : undefined;

  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <h2>Usuários</h2>
        <p className="suave">Administrador mexe na Configuração; vendedor cota. O WhatsApp do vendedor aparece na proposta. Nunca sobra o sistema sem um administrador ativo.</p>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>WhatsApp</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.nome}</strong>{u.id === ator.id ? <span className="etiqueta cinza"> você</span> : null}</td>
                  <td>{u.email}</td>
                  <td><span className={`etiqueta ${u.papel === "admin" ? "" : "verde"}`}>{u.papel === "admin" ? "Administrador" : "Vendedor"}</span></td>
                  <td>{u.whatsapp ?? "—"}</td>
                  <td>{u.ativo ? <span className="etiqueta verde">ativo</span> : <span className="etiqueta cinza">desativado</span>}</td>
                  <td className="acoes"><Link className="botao sec mini" href={`/configuracao/usuarios?editar=${u.id}`}>Editar</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editando ? (
        <div className="cartao">
          <h2>Editar {editando.nome}</h2>
          <form action={alterarUsuario} key={editando.id}>
            <input type="hidden" name="id" value={editando.id} />
            <div className="linha">
              <div className="campo"><label htmlFor="nome">Nome</label><input id="nome" name="nome" type="text" required maxLength={200} defaultValue={editando.nome} /></div>
              <div className="campo"><label>E-mail (do login)</label><input type="text" value={editando.email} disabled readOnly /></div>
              <div className="campo">
                <label htmlFor="papel">Papel</label>
                <select id="papel" name="papel" defaultValue={editando.papel}><option value="vendedor">Vendedor</option><option value="admin">Administrador</option></select>
              </div>
              <div className="campo"><label htmlFor="whatsapp">WhatsApp (só números, com DDD)</label><input id="whatsapp" name="whatsapp" type="text" inputMode="numeric" defaultValue={editando.whatsapp} placeholder="5511999990000" /></div>
            </div>
            <div className="campo"><label className="marcas"><span><input type="checkbox" name="ativo" defaultChecked={editando.ativo} /> Usuário ativo (desativado não consegue entrar)</span></label></div>
            <div className="acoes-linha">
              <button className="botao" type="submit">Salvar alterações</button>
              <Link className="botao sec" href="/configuracao/usuarios">Cancelar</Link>
            </div>
          </form>
        </div>
      ) : (
        <div className="cartao">
          <h2>Novo usuário</h2>
          <form action={criarUsuario}>
            <div className="linha">
              <div className="campo"><label htmlFor="n-nome">Nome</label><input id="n-nome" name="nome" type="text" required maxLength={200} /></div>
              <div className="campo"><label htmlFor="n-email">E-mail (será o login)</label><input id="n-email" name="email" type="email" required maxLength={254} autoComplete="off" /></div>
              <div className="campo"><label htmlFor="n-senha">Senha inicial (mín. 8 caracteres)</label><input id="n-senha" name="senha" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></div>
              <div className="campo">
                <label htmlFor="n-papel">Papel</label>
                <select id="n-papel" name="papel" defaultValue="vendedor"><option value="vendedor">Vendedor</option><option value="admin">Administrador</option></select>
              </div>
              <div className="campo"><label htmlFor="n-whatsapp">WhatsApp (só números, com DDD)</label><input id="n-whatsapp" name="whatsapp" type="text" inputMode="numeric" placeholder="5511999990000" /></div>
            </div>
            <button className="botao" type="submit">Criar usuário</button>
          </form>
        </div>
      )}
    </>
  );
}
