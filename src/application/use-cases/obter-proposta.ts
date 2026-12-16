import type { ResultadoGravavel, VeiculoCotado } from "@/domain/cotacao-retrato";
import { hojeEmSaoPaulo } from "@/domain/data";
import type { Clock } from "../ports/clock";
import type { CotacaoRepository } from "../ports/cotacao-repository";
import type { NegociacaoRepository } from "../ports/negociacao-repository";
import type { PerfilRepository } from "../ports/perfil-repository";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O que o cliente pode ver pelo link público. Nada de contato do cliente, placa, e-mail ou ids internos. */
export interface Proposta {
  numero: number;
  criada_em: string;
  cliente_nome?: string;
  vendedor: { nome: string; whatsapp?: string };
  veiculo: Omit<VeiculoCotado, "placa">;
  resultado: ResultadoGravavel;
  /** R25: passou do último dia de validade (dia de São Paulo). */
  vencida: boolean;
}

export class ObterProposta {
  constructor(
    private readonly cotacoes: CotacaoRepository,
    private readonly negociacoes: NegociacaoRepository,
    private readonly perfis: PerfilRepository,
    private readonly clock: Clock,
  ) {}

  /** null = não existe (o token é a única chave; qualquer lixo vira "não encontrada"). */
  async execute(token: string): Promise<Proposta | null> {
    if (typeof token !== "string" || !UUID.test(token)) return null;
    const c = await this.cotacoes.buscarPorToken(token);
    if (!c) return null;

    const [negociacao, perfil] = await Promise.all([
      c.negociacao_id ? this.negociacoes.buscar(c.negociacao_id) : null,
      this.perfis.buscar(c.usuario_id),
    ]);
    const { placa: _placa, ...veiculo } = c.veiculo;
    const primeiroNome = negociacao?.cliente.nome.trim().split(/\s+/)[0];
    return {
      numero: c.numero,
      criada_em: c.criada_em,
      ...(primeiroNome ? { cliente_nome: primeiroNome } : {}),
      // O nome do retrato é o de quando a cotação foi feita; o WhatsApp vem do perfil de hoje.
      vendedor: { nome: c.usuario_nome, ...(perfil?.whatsapp ? { whatsapp: perfil.whatsapp } : {}) },
      veiculo,
      resultado: c.resultado,
      vencida: hojeEmSaoPaulo(this.clock.agora()) > c.resultado.valida_ate,
    };
  }
}
