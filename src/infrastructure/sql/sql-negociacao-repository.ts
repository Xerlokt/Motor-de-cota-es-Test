import type { NegociacaoRepository, NovaNegociacaoGravavel } from "@/application/ports/negociacao-repository";
import type { Etapa, Negociacao } from "@/domain/negociacao";
import type { TipoVeiculo } from "@/domain/types";
import type { SqlClient } from "./sql-client";

type Linha = {
  id: string; numero: string | number; criada_em: Date | string; atualizada_em: Date | string; vendedor_id: string; vendedor_nome: string;
  etapa: string; motivo_perda: string | null; cliente_nome: string; cliente_celular: string; cliente_email: string | null;
  placa: string | null; tipo: string; marca: string; modelo: string; ano_modelo: number; valor_fipe_centavos: string | number; uf: string;
};
const COLUNAS = `id, numero, criada_em, atualizada_em, vendedor_id, vendedor_nome, etapa, motivo_perda, cliente_nome, cliente_celular,
  cliente_email, placa, tipo, marca, modelo, ano_modelo, valor_fipe_centavos, uf`;
const iso = (d: Date | string) => (d instanceof Date ? d : new Date(d)).toISOString();

const paraNegociacao = (l: Linha): Negociacao => ({
  id: l.id, numero: Number(l.numero), criada_em: iso(l.criada_em), atualizada_em: iso(l.atualizada_em),
  vendedor_id: l.vendedor_id, vendedor_nome: l.vendedor_nome, etapa: l.etapa as Etapa,
  ...(l.motivo_perda ? { motivo_perda: l.motivo_perda } : {}),
  cliente: { nome: l.cliente_nome, celular: l.cliente_celular, ...(l.cliente_email ? { email: l.cliente_email } : {}) },
  veiculo: {
    ...(l.placa ? { placa: l.placa } : {}), tipo: l.tipo as TipoVeiculo, marca: l.marca, modelo: l.modelo,
    ano_modelo: l.ano_modelo, valor_fipe_centavos: Number(l.valor_fipe_centavos), uf: l.uf,
  },
});

export class SqlNegociacaoRepository implements NegociacaoRepository {
  constructor(private readonly sql: SqlClient) {}

  async criar(n: NovaNegociacaoGravavel) {
    const [l] = await this.sql.query<Linha>(
      `insert into negociacoes (criada_em, atualizada_em, vendedor_id, vendedor_nome, cliente_nome, cliente_celular, cliente_email,
         placa, tipo, marca, modelo, ano_modelo, valor_fipe_centavos, uf)
       values ($1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning ${COLUNAS}`,
      [n.criada_em, n.vendedor_id, n.vendedor_nome, n.cliente.nome, n.cliente.celular, n.cliente.email ?? null,
        n.veiculo.placa ?? null, n.veiculo.tipo, n.veiculo.marca, n.veiculo.modelo, n.veiculo.ano_modelo, n.veiculo.valor_fipe_centavos, n.veiculo.uf],
    );
    return paraNegociacao(l!);
  }
  async buscar(id: string) {
    const [l] = await this.sql.query<Linha>(`select ${COLUNAS} from negociacoes where id = $1`, [id]);
    return l ? paraNegociacao(l) : null;
  }
  async listar(filtro: { vendedor_id?: string } = {}) {
    const linhas = filtro.vendedor_id
      ? await this.sql.query<Linha>(`select ${COLUNAS} from negociacoes where vendedor_id = $1 order by atualizada_em desc, numero desc`, [filtro.vendedor_id])
      : await this.sql.query<Linha>(`select ${COLUNAS} from negociacoes order by atualizada_em desc, numero desc`);
    return linhas.map(paraNegociacao);
  }
  async moverSe(id: string, de: Etapa, para: Etapa, em: string) {
    const l = await this.sql.query(`update negociacoes set etapa = $3, atualizada_em = $4, motivo_perda = null where id = $1 and etapa = $2 returning id`, [id, de, para, em]);
    return l.length > 0;
  }
  async mover(id: string, etapa: Etapa, em: string, motivo?: string) {
    const [l] = await this.sql.query<Linha>(
      `update negociacoes set etapa = $2, atualizada_em = $3, motivo_perda = $4 where id = $1 returning ${COLUNAS}`,
      [id, etapa, em, etapa === "perdida" ? (motivo ?? null) : null],
    );
    return l ? paraNegociacao(l) : null;
  }
}
