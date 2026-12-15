"use client";

/** Botão de excluir com confirmação. A exclusão em si é uma Server Action recebida por `action`. */
export function BotaoExcluir({ action, id, rotulo = "Excluir", confirmacao }: {
  action: (formData: FormData) => void | Promise<void>; id: string; rotulo?: string; confirmacao: string;
}) {
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm(confirmacao)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="botao perigo mini">{rotulo}</button>
    </form>
  );
}
