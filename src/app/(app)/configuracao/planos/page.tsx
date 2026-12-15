import Link from "next/link";
import { container } from "@/infrastructure/container";
import { exigirAdminNaPagina } from "@/presentation/server/sessao";
import { Aviso } from "@/presentation/ui/aviso";
import { BotaoExcluir } from "@/presentation/ui/botao-excluir";
import { excluirPlano } from "./actions";

export const dynamic = "force-dynamic";

export default async function Planos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ator = await exigirAdminNaPagina();
  const sp = await searchParams;
  const { planos, regionais } = await container().configurar.listar(ator);
  const nomeDe = new Map(regionais.map((r) => [r.id, r.nome]));

  return (
    <>
      <Aviso erro={sp.erro} ok={sp.ok} />
      <div className="cartao">
        <div className="cabeca" style={{ marginBottom: ".5rem" }}>
          <div><h2>Planos</h2><p className="suave">O que cada plano inclui em cada regional e quais adicionais oferece.</p></div>
          <Link className="botao" href="/configuracao/planos/novo">Novo plano</Link>
        </div>
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Ordem</th><th>Plano</th><th>Tipo</th><th>Regionais</th><th>Serviços por regional</th><th /></tr></thead>
            <tbody>
              {[...planos].sort((a, b) => a.ordem - b.ordem).map((p) => (
                <tr key={p.id}>
                  <td>{p.ordem}</td>
                  <td><strong>{p.nome}</strong><div className="suave">{p.descricao}</div></td>
                  <td><span className="etiqueta cinza">{p.tipo_veiculo}</span></td>
                  <td>{p.regionais.map((r) => <span className="etiqueta" key={r}>{nomeDe.get(r) ?? r}</span>)}</td>
                  <td>{p.regionais.map((r) => <div key={r} className="suave">{nomeDe.get(r) ?? r}: {p.composicao[r]?.servicos.length ?? 0} serviços, {p.composicao[r]?.adicionais.length ?? 0} adicionais</div>)}</td>
                  <td className="acoes">
                    <div className="acoes-linha" style={{ justifyContent: "flex-end" }}>
                      <Link className="botao sec mini" href={`/configuracao/planos/${p.id}`}>Editar</Link>
                      <BotaoExcluir action={excluirPlano} id={p.id} confirmacao={`Excluir o plano ${p.nome}?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
