import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MARCA } from "@/presentation/marca";

export const metadata: Metadata = {
  title: { default: `${MARCA.nome} · ${MARCA.assinatura}`, template: `%s · ${MARCA.nome}` },
  description: "Cotação e proposta de proteção veicular.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: MARCA.cor };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
