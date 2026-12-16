/** Link `wa.me` com a mensagem pronta. null se o número não serve (o botão deve sumir). */
export function linkWhatsApp(numero: string | undefined | null, texto: string): string | null {
  const digitos = (numero ?? "").replace(/\D/g, "");
  // Celular/fixo brasileiro com DDD (10 ou 11 dígitos) ganha o DDI 55.
  const completo = digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos;
  if (completo.length < 12 || completo.length > 15) return null;
  return `https://wa.me/${completo}?text=${encodeURIComponent(texto)}`;
}
