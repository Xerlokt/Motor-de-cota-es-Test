import { describe, it, expect } from "vitest";
import { ETAPAS, podeMover, validarNovaNegociacao, type NovaNegociacao } from "@/domain/negociacao";
import { hojeEmSaoPaulo } from "@/domain/data";

const valida: NovaNegociacao = {
  cliente: { nome: "Maria Souza", celular: "11999990000", email: "maria@x.com" },
  veiculo: { placa: "ABC1D23", tipo: "carro", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, uf: "SP" },
};
const campos = (n: unknown) => validarNovaNegociacao(n as NovaNegociacao).map((p) => p.campo);

describe("validarNovaNegociacao", () => {
  it("aceita dados completos e mínimos (sem e-mail e sem placa)", () => {
    expect(validarNovaNegociacao(valida)).toEqual([]);
    const minima = structuredClone(valida) as NovaNegociacao;
    delete minima.cliente.email; delete minima.veiculo.placa;
    expect(validarNovaNegociacao(minima)).toEqual([]);
  });
  it("cliente: nome, celular com DDD, e-mail", () => {
    const v = (c: object) => campos({ ...valida, cliente: { ...valida.cliente, ...c } });
    expect(v({ nome: " " })).toContain("cliente.nome");
    expect(v({ celular: "123" })).toContain("cliente.celular");
    expect(v({ celular: "119999900001234" })).toContain("cliente.celular");
    expect(v({ email: "sem-arroba" })).toContain("cliente.email");
    expect(v({ nome: "a".repeat(201) })).toContain("cliente.nome");
  });
  it("veículo: placa antiga e Mercosul; tipo; ano; FIPE inteira positiva; UF", () => {
    const v = (o: object) => campos({ ...valida, veiculo: { ...valida.veiculo, ...o } });
    expect(v({ placa: "ABC1234" })).toEqual([]);
    expect(v({ placa: "AB12" })).toContain("veiculo.placa");
    expect(v({ tipo: "barco" })).toContain("veiculo.tipo");
    expect(v({ marca: "" })).toContain("veiculo.marca");
    expect(v({ modelo: "" })).toContain("veiculo.modelo");
    expect(v({ ano_modelo: 1800 })).toContain("veiculo.ano_modelo");
    expect(v({ ano_modelo: 2018.5 })).toContain("veiculo.ano_modelo");
    expect(v({ valor_fipe_centavos: 0 })).toContain("veiculo.valor_fipe_centavos");
    expect(v({ valor_fipe_centavos: 10.5 })).toContain("veiculo.valor_fipe_centavos");
    expect(v({ uf: "" })).toContain("veiculo.uf");
    expect(v({ uf: "XX" })).toContain("veiculo.uf");
  });
  it("lixo não derruba: nunca lança", () => {
    for (const lixo of [null, undefined, 1, "x", [], {}, { cliente: null, veiculo: null }]) {
      expect(() => validarNovaNegociacao(lixo as never)).not.toThrow();
      expect(validarNovaNegociacao(lixo as never).length).toBeGreaterThan(0);
    }
  });
  it("caractere nulo é recusado (o banco recusaria)", () => {
    expect(campos({ ...valida, cliente: { ...valida.cliente, nome: "Ana\u0000" } })).toContain("cliente.nome");
  });
});

describe("etapas do funil", () => {
  it("são as 5 do playbook, na ordem", () => {
    expect(ETAPAS.map((e) => e.id)).toEqual(["novo_lead", "cotacao", "em_negociacao", "venda", "perdida"]);
  });
  it("pode mover para qualquer etapa diferente da atual; perdida pede motivo", () => {
    expect(podeMover("novo_lead", "cotacao")).toEqual({ ok: true });
    expect(podeMover("venda", "em_negociacao")).toEqual({ ok: true });
    expect(podeMover("cotacao", "cotacao")).toMatchObject({ ok: false });
    expect(podeMover("cotacao", "inexistente" as never)).toMatchObject({ ok: false });
    expect(podeMover("cotacao", "perdida")).toEqual({ ok: true });
  });
});

describe("hojeEmSaoPaulo", () => {
  it("usa o dia de São Paulo, não o de UTC", () => {
    expect(hojeEmSaoPaulo(new Date("2026-12-15T01:30:00Z"))).toBe("2026-12-14");
    expect(hojeEmSaoPaulo(new Date("2026-12-15T03:00:00Z"))).toBe("2026-12-15");
  });
});
