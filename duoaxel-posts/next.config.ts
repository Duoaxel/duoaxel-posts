import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // As fontes e a logo são lidas do disco na renderização das artes:
  // garante que vão junto com a função no deploy.
  outputFileTracingIncludes: {
    "/api/**": ["./assets/**/*"],
    "/": ["./assets/**/*"], // as Server Actions do painel também renderizam
  },
};

export default nextConfig;
