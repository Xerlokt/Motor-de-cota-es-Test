import type { CatalogWriter, Mudanca } from "@/application/ports/catalog-writer";
import { ConfigInvalidaError } from "@/application/errors";
import type { Agregado, EntidadesDoCatalogo } from "@/domain/config/catalogo-ops";
import type { Catalogo } from "@/domain/types";
import { gravarAdicional, gravarBase, gravarPlano, gravarRegional, gravarServico, gravarTabela } from "./catalogo-escrita";
import { SqlCatalogRepository } from "./sql-catalog-repository";
import type { SqlClient } from "./sql-client";

const TABELA: Record<Agregado, string> = {
  regionais: "regionais", bases: "bases", servicos: "servicos", adicionais: "adicionais", planos: "planos", tabelas: "tabelas",
};
const VIOLACAO_DE_FK = "23503";

export class SqlCatalogWriter implements CatalogWriter {
  constructor(private readonly sql: SqlClient) {}

  async editar(decidir: (atual: Catalogo) => Mudanca): Promise<void> {
    try {
      await this.sql.transaction(async (tx) => {
        await tx.query("select pg_advisory_xact_lock(hashtext('catalogo'))"); // uma edição por vez
        const m = decidir(await new SqlCatalogRepository(tx).carregar());
        if (m.tipo === "remover") {
          await tx.query(`delete from ${TABELA[m.agregado]} where id = $1`, [m.id]); // nome vem de um mapa fixo
          return;
        }
        await this.gravar(tx, m.agregado, m.entidade);
      });
    } catch (e) {
      if ((e as { code?: string }).code === VIOLACAO_DE_FK) {
        throw new ConfigInvalidaError([{ campo: "catalogo", mensagem: "Há itens que dependem deste registro; remova ou ajuste-os antes" }]);
      }
      throw e;
    }
  }

  private async gravar(tx: SqlClient, agregado: Agregado, entidade: EntidadesDoCatalogo[Agregado]) {
    switch (agregado) {
      case "regionais": return gravarRegional(tx, entidade as EntidadesDoCatalogo["regionais"]);
      case "bases": return gravarBase(tx, entidade as EntidadesDoCatalogo["bases"]);
      case "servicos": return gravarServico(tx, entidade as EntidadesDoCatalogo["servicos"]);
      case "adicionais": return gravarAdicional(tx, entidade as EntidadesDoCatalogo["adicionais"]);
      case "planos": return gravarPlano(tx, entidade as EntidadesDoCatalogo["planos"]);
      case "tabelas": return gravarTabela(tx, entidade as EntidadesDoCatalogo["tabelas"]);
    }
  }
}
