import { describe, it, expect } from "vitest";
import { ConfigurarCatalogo } from "@/application/use-cases/configurar-catalogo";
import { InMemoryCatalog } from "@/infrastructure/memory/in-memory-catalog";
import { validarCatalogo } from "@/domain/config/validar-catalogo";
import type { Ator } from "@/domain/acesso";
import type { Catalogo, Plano } from "@/domain/types";
import { catalogo } from "../helpers/dados";

const admin: Ator = { id: "a", nome: "Ana", papel: "admin", ativo: true };

describe("edições simultâneas não deixam o catálogo inconsistente", () => {
  it("um admin remove a regional enquanto outro salva um plano que a usa", async () => {
    const store = new InMemoryCatalog(structuredClone(catalogo) as Catalogo);
    const uc = new ConfigurarCatalogo(store, store);
    await uc.salvar(admin, "regionais", { id: "exterior", nome: "Exterior", ufs: [] });

    const plano = structuredClone((await uc.listar(admin)).planos[0]!) as Plano;
    plano.regionais.push("exterior");
    plano.composicao["exterior"] = { servicos: [], adicionais: [] };

    const resultados = await Promise.allSettled([uc.remover(admin, "regionais", "exterior"), uc.salvar(admin, "planos", plano)]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1); // um dos dois tem que ser recusado
    expect(validarCatalogo(store.snapshot())).toEqual([]);
  });
});
