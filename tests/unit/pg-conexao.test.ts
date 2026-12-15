import { describe, it, expect } from "vitest";
import { prepararConexao } from "@/infrastructure/sql/pg-client";

describe("prepararConexao (SSL)", () => {
  it("localhost e 127.0.0.1 não usam SSL", () => {
    expect(prepararConexao("postgresql://u:p@localhost:5432/db").ssl).toBe(false);
    expect(prepararConexao("postgresql://u:p@127.0.0.1:5432/db").ssl).toBe(false);
  });
  it("a palavra localhost na SENHA ou no caminho não desliga o SSL", () => {
    expect(prepararConexao("postgresql://postgres:localhost@db.xxx.supabase.co:5432/postgres").ssl).toBeTruthy();
    expect(prepararConexao("postgresql://u:p@db.xxx.supabase.co/localhost").ssl).toBeTruthy();
  });
  it("host remoto usa SSL", () => {
    expect(prepararConexao("postgresql://u:p@aws-0.pooler.supabase.com:6543/postgres").ssl).toBeTruthy();
  });
  it("sslmode da URL é removido para não sobrescrever a configuração", () => {
    const { connectionString } = prepararConexao("postgresql://u:p@db.xxx.supabase.co:5432/postgres?sslmode=require&application_name=app");
    expect(connectionString).not.toContain("sslmode");
    expect(connectionString).toContain("application_name=app");
  });
});
