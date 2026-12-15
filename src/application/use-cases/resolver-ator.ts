import type { Ator } from "@/domain/acesso";
import type { PerfilRepository } from "../ports/perfil-repository";

/** Transforma o id do login no ator que age (perfil + papel). Sem perfil = sem acesso. */
export class ResolverAtor {
  constructor(private readonly perfis: PerfilRepository) {}
  async execute(userId: string): Promise<Ator | null> {
    const p = await this.perfis.buscar(userId);
    return p ? { id: p.id, nome: p.nome, papel: p.papel, ativo: p.ativo } : null;
  }
}
