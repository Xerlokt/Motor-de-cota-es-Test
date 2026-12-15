/** Operações de administração do login (Supabase Auth). Exige chave secreta, só no servidor. */
export interface AuthAdmin {
  criarUsuario(dados: { email: string; senha: string }): Promise<{ id: string }>;
  removerUsuario(id: string): Promise<void>;
}
