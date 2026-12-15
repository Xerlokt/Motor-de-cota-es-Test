import type { Perfil } from "@/domain/perfil";

export type PerfilPatch = Partial<Pick<Perfil, "nome" | "papel" | "ativo">> & { whatsapp?: string | null };
export type ResultadoAlteracao = "ok" | "nao_encontrado" | "ultimo_admin";

export interface PerfilRepository {
  buscar(id: string): Promise<Perfil | null>;
  listar(): Promise<Perfil[]>;
  criar(perfil: Perfil): Promise<void>;
  /** Atômico: recusa ("ultimo_admin") a mudança que deixaria o sistema sem administrador ativo. */
  alterar(id: string, patch: PerfilPatch): Promise<ResultadoAlteracao>;
}
