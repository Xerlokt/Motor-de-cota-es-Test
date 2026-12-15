export type Papel = "admin" | "vendedor";

/** Quem está agindo: vem do login (Supabase Auth) mais o perfil guardado no banco. */
export interface Ator {
  id: string;
  nome: string;
  papel: Papel;
  ativo: boolean;
}
