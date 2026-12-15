import type { CotacaoRepository } from "@/application/ports/cotacao-repository";
import type { CotacaoRetrato, NovaCotacao } from "@/domain/cotacao-retrato";
import type { SqlClient } from "./sql-client";

type Linha = { id: string; numero: string | number; token: string; retrato: Omit<CotacaoRetrato, "id" | "numero" | "token"> };

const SELECT = "select id, numero, token, retrato from cotacoes";

function paraRetrato(l: Linha): CotacaoRetrato {
  return { ...l.retrato, id: l.id, numero: Number(l.numero), token: l.token };
}

/** Só insere e lê. O banco recusa UPDATE/DELETE por trigger (R26). */
export class SqlCotacaoRepository implements CotacaoRepository {
  constructor(private readonly sql: SqlClient) {}

  async salvar(nova: NovaCotacao): Promise<CotacaoRetrato> {
    const r = nova.resultado;
    const [linha] = await this.sql.query<Linha>(
      `insert into cotacoes (criada_em, usuario_id, usuario_nome, negociacao_id, data_cotacao, status, motivo,
         regional_id, tabela_id, categoria_id, placa, marca, modelo, ano_modelo, uf, valor_fipe_centavos, valida_ate, retrato)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       returning id, numero, token, retrato`,
      [
        nova.criada_em, nova.usuario_id, nova.usuario_nome, nova.negociacao_id, nova.entrada.data, r.status,
        r.status === "fora_da_tabela" ? r.motivo : null, r.regional, r.tabela, r.categoria,
        nova.veiculo.placa ?? null, nova.veiculo.marca, nova.veiculo.modelo, nova.veiculo.ano_modelo ?? null,
        nova.veiculo.uf ?? null, nova.veiculo.valor_fipe_centavos, r.valida_ate, JSON.stringify(nova),
      ],
    );
    return paraRetrato(linha!);
  }

  async buscarPorToken(token: string) {
    const [l] = await this.sql.query<Linha>(`${SELECT} where token = $1`, [token]);
    return l ? paraRetrato(l) : null;
  }
  async buscarPorNumero(numero: number) {
    const [l] = await this.sql.query<Linha>(`${SELECT} where numero = $1`, [numero]);
    return l ? paraRetrato(l) : null;
  }
  async listar() {
    return (await this.sql.query<Linha>(`${SELECT} order by numero`)).map(paraRetrato);
  }
  async listarPorNegociacao(id: string) {
    return (await this.sql.query<Linha>(`${SELECT} where negociacao_id = $1 order by numero desc`, [id])).map(paraRetrato);
  }
}
