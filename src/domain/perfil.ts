import type { Papel } from "./acesso";

/** Dados do usuário que o sistema guarda (o login em si fica no Supabase Auth). */
export interface Perfil {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  ativo: boolean;
  /** Só dígitos com DDI/DDD (ex.: 5511999990000). Aparece na proposta. */
  whatsapp?: string;
}
