import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { fontes, TAMANHO } from "../brand";
import type { ArteConteudo } from "../types";
import { Arte } from "./templates";

const assets = join(process.cwd(), "assets");
const fonte = (arquivo: string) => readFile(join(assets, "fonts", arquivo));

// Lido uma vez por instância do servidor.
const [titulo700, titulo600, texto500, texto700, mono500, logo] = await Promise.all([
  fonte("BricolageGrotesque-Bold.ttf"),
  fonte("BricolageGrotesque-SemiBold.ttf"),
  fonte("PlusJakartaSans-Medium.ttf"),
  fonte("PlusJakartaSans-Bold.ttf"),
  fonte("IBMPlexMono-Medium.ttf"),
  readFile(join(assets, "logo-duoaxel.svg")),
]);

const logoSrc = `data:image/svg+xml;base64,${logo.toString("base64")}`;

const fonts = [
  { name: fontes.titulo, data: titulo700, weight: 700 as const, style: "normal" as const },
  { name: fontes.titulo, data: titulo600, weight: 600 as const, style: "normal" as const },
  { name: fontes.texto, data: texto500, weight: 500 as const, style: "normal" as const },
  { name: fontes.texto, data: texto700, weight: 700 as const, style: "normal" as const },
  { name: fontes.mono, data: mono500, weight: 500 as const, style: "normal" as const },
];

/** Renderiza a arte em PNG (bytes). */
export async function renderPng(c: ArteConteudo): Promise<Buffer> {
  const img = new ImageResponse(<Arte c={c} logoSrc={logoSrc} />, { ...TAMANHO, fonts });
  return Buffer.from(await img.arrayBuffer());
}

/** Renderiza a arte em JPEG, o formato que a API do Instagram aceita. */
export async function renderJpeg(c: ArteConteudo): Promise<Buffer> {
  return sharp(await renderPng(c)).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
