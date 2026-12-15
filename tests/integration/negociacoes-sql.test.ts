import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { bancoDeTeste } from "../helpers/db";
import { SqlNegociacaoRepository } from "@/infrastructure/sql/sql-negociacao-repository";
import { InMemoryNegociacaoRepository } from "@/infrastructure/memory/in-memory-negociacao-repository";
import type { NegociacaoRepository, NovaNegociacaoGravavel } from "@/application/ports/negociacao-repository";

const V1 = "11111111-1111-4111-8111-111111111111";
const V2 = "22222222-2222-4222-8222-222222222222";
const nova = (v = V1, nome = "Maria"): NovaNegociacaoGravavel => ({
  vendedor_id: v, vendedor_nome: v === V1 ? "Vera" : "Caio", criada_em: "2026-12-14T12:00:00.000Z",
  cliente: { nome, celular: "11999990000", email: "m@x.com" },
  veiculo: { placa: "ABC1D23", tipo: "carro", marca: "Hyundai", modelo: "Creta", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "SP" },
});

let db: PGlite;
let sqlRepo: NegociacaoRepository;
beforeAll(async () => {
  const b = await bancoDeTeste(); db = b.db; sqlRepo = new SqlNegociacaoRepository(b.sql);
  for (const [id, nome] of [[V1, "Vera"], [V2, "Caio"]]) {
    await db.exec(`insert into auth.users (id, email) values ('${id}', '${nome}@x.com'); insert into perfis (id, nome, email, papel) values ('${id}', '${nome}', '${nome}@x.com', 'vendedor');`);
  }
});
afterAll(async () => { await db.close(); });

// O mesmo contrato vale para a versão em memória (usada nos testes de casos de uso) e para a SQL.
for (const [nome, fabrica] of [["memória", () => new InMemoryNegociacaoRepository() as NegociacaoRepository], ["SQL", () => sqlRepo]] as const) {
  describe(`NegociacaoRepository (${nome})`, () => {
    it("cria no funil em 'novo_lead' com número, e devolve igual ao que buscar", async () => {
      const repo = fabrica();
      const n = await repo.criar(nova());
      expect(n.etapa).toBe("novo_lead");
      expect(n.numero).toBeGreaterThan(0);
      expect(n.cliente).toEqual({ nome: "Maria", celular: "11999990000", email: "m@x.com" });
      expect(n.veiculo.valor_fipe_centavos).toBe(7_782_900);
      expect(await repo.buscar(n.id)).toEqual(n);
      expect(await repo.buscar("00000000-0000-4000-8000-000000000000")).toBeNull();
    });
    it("lista tudo ou só as de um vendedor, mexidas por último primeiro", async () => {
      const repo = fabrica();
      const a = await repo.criar(nova(V1, "A")); const b = await repo.criar(nova(V2, "B"));
      await repo.mover(a.id, "cotacao", "2026-12-15T10:00:00.000Z");
      const ids = (await repo.listar()).map((n) => n.id);
      expect(ids.indexOf(a.id)).toBeLessThan(ids.indexOf(b.id));
      expect((await repo.listar({ vendedor_id: V2 })).every((n) => n.vendedor_id === V2)).toBe(true);
    });
    it("move de etapa; perdida guarda o motivo, e sair de perdida o apaga", async () => {
      const repo = fabrica();
      const n = await repo.criar(nova());
      const p = await repo.mover(n.id, "perdida", "2026-12-15T10:00:00.000Z", "Achou mais barato");
      expect(p).toMatchObject({ etapa: "perdida", motivo_perda: "Achou mais barato", atualizada_em: "2026-12-15T10:00:00.000Z" });
      const v = await repo.mover(n.id, "em_negociacao", "2026-12-15T11:00:00.000Z");
      expect(v!.etapa).toBe("em_negociacao");
      expect(v).not.toHaveProperty("motivo_perda");
      expect(await repo.mover("00000000-0000-4000-8000-000000000000", "venda", "2026-12-15T11:00:00.000Z")).toBeNull();
    });
  });
}

describe("regras do banco", () => {
  it("recusa dado inválido mesmo que a aplicação falhe (celular, UF, etapa)", async () => {
    await expect(sqlRepo.criar({ ...nova(), cliente: { nome: "X", celular: "12" } })).rejects.toThrow();
    await expect(sqlRepo.criar({ ...nova(), veiculo: { ...nova().veiculo, uf: "sp" } })).rejects.toThrow();
    await expect(db.exec("update negociacoes set etapa = 'inventada'")).rejects.toThrow();
  });
  it("cotação nova só aponta para negociação que existe", async () => {
    await expect(db.query("insert into cotacoes (criada_em, usuario_id, usuario_nome, negociacao_id, data_cotacao, status, regional_id, tabela_id, marca, modelo, valor_fipe_centavos, valida_ate, retrato) values (now(), $1, 'x', $2, '2026-12-14', 'ok', 'r', 't', 'm', 'm', 1, '2026-12-21', '{}')",
      [V1, "00000000-0000-4000-8000-000000000000"])).rejects.toThrow(/foreign key|violates/i);
  });
  it("sem privilégio para anon e authenticated", async () => {
    const r = await db.query<{ n: string }>("select count(*)::text as n from information_schema.role_table_grants where table_name = 'negociacoes' and grantee in ('anon','authenticated')");
    expect(r.rows[0]!.n).toBe("0");
  });
});
