export type CotacaoErrorCode =
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "base_inexistente"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes"
  | "entrada_invalida";

export class CotacaoError extends Error {
  constructor(public readonly code: CotacaoErrorCode, message: string) {
    super(message);
    this.name = "CotacaoError";
  }
}

export const isCotacaoError = (e: unknown): e is CotacaoError => e instanceof CotacaoError;
