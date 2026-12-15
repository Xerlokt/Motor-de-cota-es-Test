import type { Ator, Papel } from "@/domain/acesso";
import type { Perfil } from "@/domain/perfil";
import { exigirAdmin } from "../acesso";
import { ConfigInvalidaError } from "../errors";
import type { AuthAdmin } from "../ports/auth-admin";
import type { PerfilPatch, PerfilRepository } from "../ports/perfil-repository";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WHATSAPP = /^\d{10,15}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAPEIS: Papel[] = ["admin", "vendedor"];

type Problema = { campo: string; mensagem: string };
const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max && !v.includes("\u0000");
const nomeValido = (v: unknown): v is string => texto(v, 200) && v.trim().length > 0;

export interface NovoUsuario { nome: string; email: string; senha: string; papel: Papel; whatsapp?: string }

export class GerenciarUsuarios {
  constructor(private readonly perfis: PerfilRepository, private readonly auth: AuthAdmin) {}

  async listar(ator: Ator | null): Promise<Perfil[]> {
    exigirAdmin(ator);
    return this.perfis.listar();
  }

  async criar(ator: Ator | null, dados: NovoUsuario): Promise<Perfil> {
    exigirAdmin(ator);
    const problemas: Problema[] = [];
    if (!nomeValido(dados?.nome)) problemas.push({ campo: "nome", mensagem: "Informe o nome (até 200 caracteres)" });
    if (!texto(dados?.email, 254) || !EMAIL.test(dados.email)) problemas.push({ campo: "email", mensagem: "E-mail inválido" });
    if (!texto(dados?.senha, 200) || dados.senha.length < 8) problemas.push({ campo: "senha", mensagem: "A senha precisa ter ao menos 8 caracteres" });
    if (!PAPEIS.includes(dados?.papel)) problemas.push({ campo: "papel", mensagem: "Papel inválido" });
    if (dados?.whatsapp !== undefined && dados.whatsapp !== "" && !(typeof dados.whatsapp === "string" && WHATSAPP.test(dados.whatsapp))) {
      problemas.push({ campo: "whatsapp", mensagem: "WhatsApp: só números, com DDD (10 a 15 dígitos)" });
    }
    if (problemas.length) throw new ConfigInvalidaError(problemas);

    const email = dados.email.trim();
    const { id } = await this.auth.criarUsuario({ email, senha: dados.senha });
    const perfil: Perfil = {
      id, nome: dados.nome.trim(), email, papel: dados.papel, ativo: true,
      ...(dados.whatsapp ? { whatsapp: dados.whatsapp } : {}),
    };
    try {
      await this.perfis.criar(perfil);
    } catch (e) {
      await this.auth.removerUsuario(id).catch(() => { /* o erro que importa é o da gravação do perfil */ });
      throw e;
    }
    return perfil;
  }

  /** Só nome, papel, ativo e WhatsApp mudam; qualquer outro campo recebido é ignorado. */
  async alterar(ator: Ator | null, id: string, entrada: PerfilPatch): Promise<void> {
    exigirAdmin(ator);
    const problemas: Problema[] = [];
    if (typeof id !== "string" || !UUID.test(id)) problemas.push({ campo: "id", mensagem: "Usuário inválido" });

    const patch: PerfilPatch = {};
    const e = (entrada ?? {}) as Record<string, unknown>;
    if (e.nome !== undefined) { if (nomeValido(e.nome)) patch.nome = e.nome.trim(); else problemas.push({ campo: "nome", mensagem: "Informe o nome (até 200 caracteres)" }); }
    if (e.papel !== undefined) { if (PAPEIS.includes(e.papel as Papel)) patch.papel = e.papel as Papel; else problemas.push({ campo: "papel", mensagem: "Papel inválido" }); }
    if (e.ativo !== undefined) { if (typeof e.ativo === "boolean") patch.ativo = e.ativo; else problemas.push({ campo: "ativo", mensagem: "Valor inválido para ativo" }); }
    if (e.whatsapp !== undefined && e.whatsapp !== null) {
      if (e.whatsapp === "") patch.whatsapp = null;
      else if (typeof e.whatsapp === "string" && WHATSAPP.test(e.whatsapp)) patch.whatsapp = e.whatsapp;
      else problemas.push({ campo: "whatsapp", mensagem: "WhatsApp: só números, com DDD" });
    } else if (e.whatsapp === null) patch.whatsapp = null;
    if (problemas.length) throw new ConfigInvalidaError(problemas);

    const r = await this.perfis.alterar(id, patch);
    if (r === "nao_encontrado") throw new ConfigInvalidaError([{ campo: "id", mensagem: "Usuário não encontrado" }]);
    if (r === "ultimo_admin") throw new ConfigInvalidaError([{ campo: "papel", mensagem: "Precisa existir ao menos um administrador ativo" }]);
  }
}
