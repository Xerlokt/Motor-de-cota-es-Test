import type { Ator } from "@/domain/acesso";
import { AGREGADOS, existe, removerEntidade, salvarEntidade, type Agregado, type EntidadesDoCatalogo } from "@/domain/config/catalogo-ops";
import { validarCatalogo } from "@/domain/config/validar-catalogo";
import type { Catalogo } from "@/domain/types";
import { exigirAdmin } from "../acesso";
import { ConfigInvalidaError } from "../errors";
import type { CatalogRepository } from "../ports/catalog-repository";
import type { CatalogWriter } from "../ports/catalog-writer";

const invalido = (campo: string, mensagem: string) => new ConfigInvalidaError([{ campo, mensagem }]);

/** Edição do catálogo (Configuração): só administrador; valida o catálogo resultante antes de gravar. */
export class ConfigurarCatalogo {
  constructor(
    private readonly leitura: CatalogRepository,
    private readonly escrita: CatalogWriter,
    private readonly aoMudar: () => void = () => {},
  ) {}

  async listar(ator: Ator | null): Promise<Catalogo> {
    exigirAdmin(ator);
    return this.leitura.carregar();
  }

  async salvar<A extends Agregado>(ator: Ator | null, agregado: A, entidade: EntidadesDoCatalogo[A], opcoes: { criar?: boolean } = {}): Promise<void> {
    exigirAdmin(ator);
    this.conferirAgregado(agregado);
    await this.escrita.editar((atual) => {
      const id = (entidade as { id?: unknown }).id;
      if (opcoes.criar && typeof id === "string" && existe(atual, agregado, id)) {
        throw invalido(`${agregado}.${id}`, "Já existe um item com esse nome. Use outro nome ou edite o existente.");
      }
      let proximo: Catalogo;
      try {
        proximo = salvarEntidade(atual, agregado, entidade);
      } catch {
        throw invalido(`${agregado}`, "Dados inválidos: estrutura incompleta ou fora do formato");
      }
      try {
        this.conferir(proximo);
      } catch (e) {
        if (e instanceof ConfigInvalidaError) throw e;
        throw invalido(`${agregado}`, "Dados inválidos: estrutura incompleta ou fora do formato");
      }
      return { tipo: "salvar", agregado, entidade };
    });
    this.aoMudar();
  }

  async remover(ator: Ator | null, agregado: Agregado, id: string): Promise<void> {
    exigirAdmin(ator);
    this.conferirAgregado(agregado);
    await this.escrita.editar((atual) => {
      if (!existe(atual, agregado, id)) throw invalido(`${agregado}.${id}`, "Item não encontrado");
      this.conferir(removerEntidade(atual, agregado, id), `Não dá para remover "${id}": está em uso`);
      return { tipo: "remover", agregado, id };
    });
    this.aoMudar();
  }

  private conferirAgregado(agregado: string): void {
    if (!AGREGADOS.includes(agregado as Agregado)) throw invalido("agregado", "Tipo de cadastro desconhecido");
  }

  private conferir(catalogo: Catalogo, prefixo?: string): void {
    const problemas = validarCatalogo(catalogo);
    if (problemas.length === 0) return;
    throw new ConfigInvalidaError(prefixo ? [{ campo: "remocao", mensagem: prefixo }, ...problemas] : problemas);
  }
}
