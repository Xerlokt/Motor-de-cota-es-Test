import { MARCA } from "@/presentation/marca";

export default function PropostaNaoEncontrada() {
  return (
    <main className="proposta">
      <section className="cartao">
        <h1>Proposta não encontrada</h1>
        <p>Confira se o link está completo ou peça um novo a quem enviou. — {MARCA.nome}</p>
      </section>
    </main>
  );
}
