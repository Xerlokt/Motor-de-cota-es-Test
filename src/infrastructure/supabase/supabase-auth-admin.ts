import type { AuthAdmin } from "@/application/ports/auth-admin";
import { ConfigInvalidaError } from "@/application/errors";

type ErroDoAuth = { message: string; code?: string; status?: number } | null;

/** O pedaço do cliente Supabase que usamos (facilita testar sem rede). */
export interface ClienteAdminDoAuth {
  auth: {
    admin: {
      createUser(a: { email: string; password: string; email_confirm: boolean }): Promise<{ data: { user: { id: string } | null }; error: ErroDoAuth }>;
      deleteUser(id: string): Promise<{ error: ErroDoAuth }>;
    };
  };
}

/** Administra os logins no Supabase Auth. Exige a chave secreta, por isso só roda no servidor. */
export class SupabaseAuthAdmin implements AuthAdmin {
  constructor(private readonly obterCliente: () => ClienteAdminDoAuth) {}

  async criarUsuario({ email, senha }: { email: string; senha: string }): Promise<{ id: string }> {
    const { data, error } = await this.obterCliente().auth.admin.createUser({ email, password: senha, email_confirm: true });
    if (error) {
      if (error.code === "email_exists" || /already (been )?registered/i.test(error.message)) {
        throw new ConfigInvalidaError([{ campo: "email", mensagem: "Já existe um usuário com esse e-mail" }]);
      }
      if (error.code === "weak_password") {
        throw new ConfigInvalidaError([{ campo: "senha", mensagem: "Senha fraca demais: use letras, números e mais caracteres" }]);
      }
      throw new Error("Não foi possível criar o login. Tente novamente."); // detalhe interno fica fora da tela
    }
    if (!data.user) throw new Error("Não foi possível criar o login. Tente novamente.");
    return { id: data.user.id };
  }

  async removerUsuario(id: string): Promise<void> {
    const { error } = await this.obterCliente().auth.admin.deleteUser(id);
    if (error) throw new Error("Não foi possível remover o login.");
  }
}
