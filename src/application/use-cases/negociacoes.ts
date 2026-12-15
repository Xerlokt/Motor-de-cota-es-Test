import type { Ator } from "@/domain/acesso";
import { podeMover, validarNovaNegociacao, type Etapa, type Negociacao, type NovaNegociacao } from "@/domain/negociacao";
import { AcessoNegadoError, ConfigInvalidaError } from "../errors";
import { exigirLogin, podeVer } from "../acesso";
import type { Clock } from "../ports/clock";
import type { NegociacaoRepository } from "../ports/negociacao-repository";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invalido = (campo: string, mensagem: string) => new ConfigInvalidaError([{ campo, mensagem }]);

export class Negociacoes {
  constructor(private readonly repo: NegociacaoRepository, private readonly clock: Clock) {}

  async criar(ator: Ator | null, entrada: NovaNegociacao): Promise<Negociacao> {
    const quem = exigirLogin(ator);
    const problemas = validarNovaNegociacao(entrada);
    if (problemas.length) throw new ConfigInvalidaError(problemas);
    const { cliente, veiculo } = entrada;
    return this.repo.criar({
      vendedor_id: quem.id, vendedor_nome: quem.nome, criada_em: this.clock.agora().toISOString(),
      cliente: {
        nome: cliente.nome.trim(), celular: cliente.celular.replace(/\D/g, ""),
        ...(cliente.email?.trim() ? { email: cliente.email.trim() } : {}),
      },
      veiculo: {
        ...(veiculo.placa ? { placa: veiculo.placa.toUpperCase() } : {}), tipo: veiculo.tipo, marca: veiculo.marca.trim(),
        modelo: veiculo.modelo.trim(), ano_modelo: veiculo.ano_modelo, valor_fipe_centavos: veiculo.valor_fipe_centavos, uf: veiculo.uf.toUpperCase(),
      },
    });
  }

  async listar(ator: Ator | null): Promise<Negociacao[]> {
    const quem = exigirLogin(ator);
    return this.repo.listar(quem.papel === "admin" ? {} : { vendedor_id: quem.id });
  }

  async obter(ator: Ator | null, id: string): Promise<Negociacao> {
    const quem = exigirLogin(ator);
    const n = UUID.test(id) ? await this.repo.buscar(id) : null; // id que não é uuid é "não encontrada"; falha do banco sobe
    if (!n) throw invalido("negociacao", "Negociação não encontrada");
    if (!podeVer(quem, n)) throw new AcessoNegadoError("Essa negociação é de outro vendedor");
    return n;
  }

  async mover(ator: Ator | null, id: string, etapa: Etapa, motivo?: string): Promise<Negociacao> {
    const atual = await this.obter(ator, id);
    const regra = podeMover(atual.etapa, etapa);
    if (!regra.ok) throw invalido("etapa", regra.mensagem);
    const texto = motivo?.trim().slice(0, 300);
    const movida = await this.repo.mover(id, etapa, this.clock.agora().toISOString(), texto || undefined);
    if (!movida) throw invalido("negociacao", "Negociação não encontrada");
    return movida;
  }
}
