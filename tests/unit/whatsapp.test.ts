import { describe, it, expect } from "vitest";
import { linkWhatsApp } from "@/presentation/whatsapp";

describe("linkWhatsApp", () => {
  it("monta wa.me com só dígitos e a mensagem codificada", () => {
    expect(linkWhatsApp("5511999990000", "Olá, tudo bem?")).toBe("https://wa.me/5511999990000?text=Ol%C3%A1%2C%20tudo%20bem%3F");
  });
  it("tira máscara; celular brasileiro sem DDI ganha 55", () => {
    expect(linkWhatsApp("(11) 99999-0000", "oi")).toBe("https://wa.me/5511999990000?text=oi");
    expect(linkWhatsApp("+55 11 99999-0000", "oi")).toBe("https://wa.me/5511999990000?text=oi");
  });
  it("número inválido ou vazio: sem link (o botão some)", () => {
    expect(linkWhatsApp(undefined, "oi")).toBeNull();
    expect(linkWhatsApp("", "oi")).toBeNull();
    expect(linkWhatsApp("123", "oi")).toBeNull();
    expect(linkWhatsApp("1".repeat(20), "oi")).toBeNull();
  });
  it("texto com & # ? não quebra a URL", () => {
    const u = linkWhatsApp("5511999990000", "a&b#c?d")!;
    expect(new URL(u).searchParams.get("text")).toBe("a&b#c?d");
  });
});
