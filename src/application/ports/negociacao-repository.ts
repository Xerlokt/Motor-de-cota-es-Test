import type { Etapa, Negociacao, NovaNegociacao } from "@/domain/negociacao";

export interface NovaNegociacaoGravavel extends NovaNegociacao {
  vendedor_id: string;
  vendedor_nome: string;
  criada_em: string;
}

export interface NegociacaoRepository {
  criar(nova: NovaNegociacaoGravavel): Promise<Negociacao>;
  buscar(id: string): Promise<Negociacao | null>;
  /** Sem filtro, todas; com `vendedor_id`, só as dele. Mais recentemente mexidas primeiro. */
  listar(filtro?: { vendedor_id?: string }): Promise<Negociacao[]>;
  /** Só move se a etapa atual ainda for `de` (evita desfazer o que outra ação acabou de fazer). */
  moverSe(id: string, de: Etapa, para: Etapa, em: string): Promise<boolean>;
  /** null se não existe. */
  mover(id: string, etapa: Etapa, em: string, motivo?: string): Promise<Negociacao | null>;
}
