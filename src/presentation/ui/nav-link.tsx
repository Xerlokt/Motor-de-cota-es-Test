"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Link de navegação que marca a página atual (aria-current) para o CSS destacar. */
export function NavLink({ href, children, exato = false }: { href: string; children: React.ReactNode; exato?: boolean }) {
  const caminho = usePathname();
  const ativo = exato ? caminho === href : caminho === href || caminho.startsWith(href + "/");
  return <Link href={href} aria-current={ativo ? "page" : undefined}>{children}</Link>;
}
