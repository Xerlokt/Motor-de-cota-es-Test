import "server-only";
import { headers } from "next/headers";
import { montarEndereco } from "../endereco";

/** Endereço do site: variável de ambiente se houver; senão, o que o navegador usou para chegar aqui. */
export async function enderecoDoSite(): Promise<string> {
  const h = await headers();
  return montarEndereco({
    fixo: process.env.NEXT_PUBLIC_APP_URL,
    host: h.get("x-forwarded-host") ?? h.get("host"),
    proto: h.get("x-forwarded-proto"),
  });
}

export const urlDaProposta = (endereco: string, token: string) => `${endereco}/p/${token}`;
