import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Catalogo } from "@/domain/types";

const arquivo = fileURLToPath(new URL("../../dados.json", import.meta.url));
export const dados = JSON.parse(readFileSync(arquivo, "utf-8")) as Catalogo & {
  casos_de_conferencia: { casos: Array<{ id: string; titulo: string; entrada: Record<string, unknown>; esperado: Record<string, any> }> };
};
export const catalogo: Catalogo = dados;
