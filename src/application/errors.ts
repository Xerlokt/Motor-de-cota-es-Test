import type { ProblemaDeConfig } from "@/domain/config/validar-catalogo";

export class NaoAutenticadoError extends Error {
  constructor() { super("Faça login para continuar"); this.name = "NaoAutenticadoError"; }
}
export class AcessoNegadoError extends Error {
  constructor(message = "Você não tem permissão para isso") { super(message); this.name = "AcessoNegadoError"; }
}
export class ConfigInvalidaError extends Error {
  constructor(public readonly problemas: ProblemaDeConfig[]) {
    super(problemas.map((p) => p.mensagem).join("; "));
    this.name = "ConfigInvalidaError";
  }
}
