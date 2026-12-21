import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESSAO, sessaoValida } from "@/lib/sessao";

// Tudo exige login, menos a tela de login e os endpoints de cron
// (esses usam o CRON_SECRET, chamados pelo GitHub Actions).
export async function proxy(req: NextRequest) {
  if (await sessaoValida(req.cookies.get(COOKIE_SESSAO)?.value)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }
  const login = new URL("/login", req.url);
  const destino = req.nextUrl.pathname + req.nextUrl.search;
  if (destino !== "/") login.searchParams.set("de", destino);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|login|api/cron/).*)"],
};
