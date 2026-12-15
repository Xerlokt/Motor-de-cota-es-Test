"use client";

/** Formulário GET: escolher base, cupom, plano ou adicional recalcula a prévia sozinho. Campos de texto (adesão) recalculam ao sair do campo ou no botão. */
export function FormularioDoCotador({ children }: { children: React.ReactNode }) {
  return (
    <form
      method="get"
      onChange={(e) => {
        const alvo = e.target as unknown as HTMLInputElement;
        if (alvo.tagName === "SELECT" || alvo.type === "radio" || alvo.type === "checkbox") e.currentTarget.requestSubmit();
      }}
      onBlur={(e) => {
        const alvo = e.target as unknown as HTMLInputElement;
        if (alvo.type === "text" && alvo.value !== alvo.defaultValue) e.currentTarget.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}
