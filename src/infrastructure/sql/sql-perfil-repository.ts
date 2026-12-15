import type { PerfilPatch, PerfilRepository, ResultadoAlteracao } from "@/application/ports/perfil-repository";
import type { Papel } from "@/domain/acesso";
import type { Perfil } from "@/domain/perfil";
import type { SqlClient } from "./sql-client";

type Linha = { id: string; nome: string; email: string; papel: string; ativo: boolean; whatsapp: string | null };
const COLUNAS = "id, nome, email, papel, ativo, whatsapp";
const paraPerfil = (l: Linha): Perfil => ({
  id: l.id, nome: l.nome, email: l.email, papel: l.papel as Papel, ativo: l.ativo, ...(l.whatsapp ? { whatsapp: l.whatsapp } : {}),
});

export class SqlPerfilRepository implements PerfilRepository {
  constructor(private readonly sql: SqlClient) {}

  async buscar(id: string) {
    const [l] = await this.sql.query<Linha>(`select ${COLUNAS} from perfis where id = $1`, [id]);
    return l ? paraPerfil(l) : null;
  }
  async listar() {
    return (await this.sql.query<Linha>(`select ${COLUNAS} from perfis order by nome, id`)).map(paraPerfil);
  }
  async criar(p: Perfil) {
    await this.sql.query(
      "insert into perfis (id, nome, email, papel, ativo, whatsapp) values ($1,$2,$3,$4,$5,$6)",
      [p.id, p.nome, p.email, p.papel, p.ativo, p.whatsapp ?? null],
    );
  }

  /** O lock serializa quem mexe em administradores: a contagem e a gravação não se atropelam. */
  async alterar(id: string, patch: PerfilPatch): Promise<ResultadoAlteracao> {
    return this.sql.transaction(async (tx) => {
      await tx.query("select pg_advisory_xact_lock(hashtext('perfis_admins'))");
      const [alvo] = await tx.query<{ papel: string; ativo: boolean }>("select papel, ativo from perfis where id = $1", [id]);
      if (!alvo) return "nao_encontrado";
      const deixa = alvo.papel === "admin" && alvo.ativo && (patch.papel === "vendedor" || patch.ativo === false);
      if (deixa) {
        const [{ n }] = await tx.query<{ n: string }>("select count(*) as n from perfis where papel = 'admin' and ativo") as [{ n: string }];
        if (Number(n) <= 1) return "ultimo_admin";
      }
      await tx.query(
        `update perfis set nome = coalesce($2, nome), papel = coalesce($3, papel), ativo = coalesce($4, ativo),
           whatsapp = case when $5::boolean then $6 else whatsapp end where id = $1`,
        [id, patch.nome ?? null, patch.papel ?? null, patch.ativo ?? null, patch.whatsapp !== undefined, patch.whatsapp ?? null],
      );
      return "ok";
    });
  }
}
