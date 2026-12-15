/** Mostra o aviso de sucesso ou de erro que a ação deixou na URL (?ok= / ?erro=). */
export function Aviso({ ok, erro }: { ok?: string | string[]; erro?: string | string[] }) {
  const o = Array.isArray(ok) ? ok[0] : ok;
  const e = Array.isArray(erro) ? erro[0] : erro;
  return (
    <>
      {e ? <div className="aviso erro" role="alert">{e.slice(0, 600)}</div> : null}
      {o ? <div className="aviso ok" role="status">{o.slice(0, 300)}</div> : null}
    </>
  );
}
