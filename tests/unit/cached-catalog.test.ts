import { describe, it, expect } from "vitest";
import { CachedCatalogRepository } from "@/infrastructure/cache/cached-catalog-repository";
import type { CatalogRepository } from "@/application/ports/catalog-repository";
import type { Catalogo } from "@/domain/types";

const fake = () => {
  let chamadas = 0;
  const inner: CatalogRepository = { carregar: async () => { chamadas++; return { id: chamadas } as unknown as Catalogo; } };
  return { inner, chamadas: () => chamadas };
};

describe("CachedCatalogRepository", () => {
  it("dentro do TTL não volta ao banco", async () => {
    const f = fake(); let t = 0;
    const repo = new CachedCatalogRepository(f.inner, 60_000, () => t);
    const a = await repo.carregar(); t = 59_999; const b = await repo.carregar();
    expect(f.chamadas()).toBe(1); expect(b).toBe(a);
  });
  it("passado o TTL recarrega", async () => {
    const f = fake(); let t = 0;
    const repo = new CachedCatalogRepository(f.inner, 60_000, () => t);
    await repo.carregar(); t = 60_000; await repo.carregar();
    expect(f.chamadas()).toBe(2);
  });
  it("invalidar() força recarga (usado ao salvar a Configuração)", async () => {
    const f = fake();
    const repo = new CachedCatalogRepository(f.inner, 60_000, () => 0);
    await repo.carregar(); repo.invalidar(); await repo.carregar();
    expect(f.chamadas()).toBe(2);
  });
  it("chamadas simultâneas compartilham uma só carga", async () => {
    const f = fake();
    const repo = new CachedCatalogRepository(f.inner, 60_000, () => 0);
    await Promise.all([repo.carregar(), repo.carregar(), repo.carregar()]);
    expect(f.chamadas()).toBe(1);
  });
  it("erro na carga não fica guardado no cache", async () => {
    let falhar = true;
    const inner: CatalogRepository = { carregar: async () => { if (falhar) throw new Error("banco fora"); return {} as Catalogo; } };
    const repo = new CachedCatalogRepository(inner, 60_000, () => 0);
    await expect(repo.carregar()).rejects.toThrow("banco fora");
    falhar = false;
    await expect(repo.carregar()).resolves.toBeDefined();
  });
});
