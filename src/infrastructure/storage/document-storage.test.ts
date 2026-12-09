import { describe, expect, it } from "vitest";
import {
  isViewableFile,
  objectUrl,
} from "@/infrastructure/storage/document-storage";
import { env } from "@/infrastructure/configuration/env";

describe("isViewableFile", () => {
  it("visualiza imagen, PDF, texto, audio y video", () => {
    expect(isViewableFile("image/png", "recibo.png")).toBe(true);
    expect(isViewableFile("application/pdf", "recibo.pdf")).toBe(true);
    expect(isViewableFile("text/csv", "extracto.csv")).toBe(true);
    expect(isViewableFile("audio/mpeg", "nota.mp3")).toBe(true);
    expect(isViewableFile("video/mp4", "clip.mp4")).toBe(true);
  });

  it("descarga binarios que el navegador no sabe abrir", () => {
    expect(isViewableFile("application/zip", "respaldo.zip")).toBe(false);
    expect(
      isViewableFile(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "contrato.docx"
      )
    ).toBe(false);
    expect(isViewableFile("application/octet-stream", "instalador.exe")).toBe(
      false
    );
  });

  it("con MIME generico decide por la extension", () => {
    expect(isViewableFile("", "nota.txt")).toBe(true);
    expect(isViewableFile("application/octet-stream", "recibo.pdf")).toBe(true);
    expect(isViewableFile("application/octet-stream", "datos.bin")).toBe(false);
  });
});

describe("objectUrl", () => {
  it("apunta al objeto dentro del bucket", () => {
    expect(objectUrl("comunidades/1/recibo.pdf")).toBe(
      env.supabaseUrl +
        "/storage/v1/object/" +
        env.supabaseStorageBucket +
        "/comunidades/1/recibo.pdf"
    );
  });

  it("anade ?download para forzar la descarga", () => {
    expect(objectUrl("comunidades/1/respaldo.zip", true)).toBe(
      objectUrl("comunidades/1/respaldo.zip") + "?download"
    );
  });
});
