import type { PerfilPatch, PerfilRepository, ResultadoAlteracao } from "@/application/ports/perfil-repository";
import type { Perfil } from "@/domain/perfil";

export class InMemoryPerfilRepository implements PerfilRepository {
  falharAoCriar = false;
  private itens: Perfil[];
  constructor(iniciais: Perfil[] = []) { this.itens = structuredClone(iniciais); }

  async buscar(id: string) { const p = this.itens.find((x) => x.id === id); return p ? structuredClone(p) : null; }
  async listar() { return structuredClone(this.itens); }
  async criar(p: Perfil) {
    if (this.falharAoCriar) throw new Error("falha ao gravar perfil");
    this.itens.push(structuredClone(p));
  }
  /** Sem `await` entre conferir e gravar, então é atômico como a versão SQL (que usa lock). */
  async alterar(id: string, patch: PerfilPatch): Promise<ResultadoAlteracao> {
    const p = this.itens.find((x) => x.id === id);
    if (!p) return "nao_encontrado";
    const deixa = p.papel === "admin" && p.ativo && (patch.papel === "vendedor" || patch.ativo === false);
    if (deixa && this.itens.filter((x) => x.papel === "admin" && x.ativo).length <= 1) return "ultimo_admin";
    if (patch.nome !== undefined) p.nome = patch.nome;
    if (patch.papel !== undefined) p.papel = patch.papel;
    if (patch.ativo !== undefined) p.ativo = patch.ativo;
    if (patch.whatsapp === null) delete p.whatsapp; else if (patch.whatsapp !== undefined) p.whatsapp = patch.whatsapp;
    return "ok";
  }
}
