import { CotacaoError } from "../errors";
import type { Faixa, Plano, Servico, ServicoDoPlano } from "../types";

/** R12–R13: planos com mensalidade na faixa e que atendem a regional, na ordem de `ordem`. */
export function selectPlanos(planos: Plano[], faixa: Faixa, regionalId: string, escolhido?: string): Plano[] {
  const disponiveis = planos
    .filter((p) => typeof faixa.mensalidades[p.id] === "number" && p.regionais.includes(regionalId))
    .sort((a, b) => a.ordem - b.ordem);

  if (disponiveis.length === 0) {
    throw new CotacaoError("sem_plano_na_faixa", "Nenhum plano disponível para essa faixa de valor");
  }
  if (escolhido && !disponiveis.some((p) => p.id === escolhido)) {
    throw new CotacaoError("plano_indisponivel", "O plano escolhido não está disponível para esse veículo");
  }
  return disponiveis;
}

/** R18: serviços da composição na ordem da lista; "Nome — detalhe" quando há detalhe. */
export function servicosComoTexto(itens: ServicoDoPlano[], servicos: Servico[]): string[] {
  const porId = new Map(servicos.map((s) => [s.id, s.nome]));
  return itens.map((i) => {
    const nome = porId.get(i.servico) ?? i.servico;
    return i.detalhe ? `${nome} — ${i.detalhe}` : nome;
  });
}
