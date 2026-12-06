import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hojeEmSaoPaulo } from "@/lib/datas";
import { ipDoPedido } from "@/lib/limite";
import { COOKIE_ACESSO, ipValido, marcaDeAcesso } from "@/lib/registro-acesso";
import { destinoDoBloqueio } from "@/lib/bloqueio";
import { TERMOS_VERSAO } from "@/lib/termos";
import type { Database } from "./tipos";

// Páginas abertas a quem não está logado. TODO o resto exige login: uma página
// nova nasce protegida, mesmo que ninguém se lembre de incluí-la aqui.
// (A checagem no layout da área logada não basta: páginas sem dados podem ser
// entregues antes dela rodar.)
const ROTAS_PUBLICAS = [
  "/", "/cadastrar", "/entrar", "/termos", "/privacidade", "/recuperar-senha", "/auth", "/diagnostico", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest",
];

function exigeLogin(caminho: string) {
  return !ROTAS_PUBLICAS.some((p) =>
    p === "/" ? caminho === "/" : caminho === p || caminho.startsWith(`${p}/`),
  );
}

// Roda a cada acesso (via src/proxy.ts): renova a sessão de login quando ela
// está para expirar e protege a área logada.
export async function atualizarSessao(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Respostas que gravam cookies de sessão não podem ficar em cache.
          Object.entries(headers ?? {}).forEach(([nome, valor]) =>
            response.headers.set(nome, valor),
          );
        },
      },
    },
  );

  // Importante: nada entre createServerClient e getClaims. getClaims valida o
  // token de verdade (não confia só no cookie) e renova a sessão se preciso.
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims?.sub);

  // Marco Civil, art. 15: data, hora e IP de uso, uma vez por conta, IP e dia.
  // Falha aqui nunca impede o acesso (só fica no log e tenta de novo no próximo pedido).
  if (logado) {
    const ip = ipDoPedido(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
    if (ipValido(ip)) {
      const marca = marcaDeAcesso(hojeEmSaoPaulo(), data!.claims.sub as string, ip);
      if (request.cookies.get(COOKIE_ACESSO)?.value !== marca) {
        const { error } = await supabase.rpc("registrar_acesso", { p_ip: ip });
        if (error) console.error("registrar_acesso", error.code, error.message);
        else {
          response.cookies.set(COOKIE_ACESSO, marca, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24,
          });
        }
      }
    }
  }

  // Quem já está logado não precisa ver as telas de entrar e de cadastro.
  const caminhoAtual = request.nextUrl.pathname;
  if (logado && (caminhoAtual === "/entrar" || caminhoAtual === "/cadastrar")) {
    const proxima = request.nextUrl.searchParams.get("proxima");
    const destino = request.nextUrl.clone();
    destino.pathname =
      proxima && proxima.startsWith("/") && !proxima.startsWith("//") && !proxima.startsWith("/\\")
        ? proxima
        : "/painel";
    destino.search = "";
    const redirecionamento = NextResponse.redirect(destino);
    response.cookies.getAll().forEach((c) => redirecionamento.cookies.set(c));
    return redirecionamento;
  }

  if (!logado && exigeLogin(request.nextUrl.pathname)) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/entrar";
    destino.search = "";
    destino.searchParams.set("proxima", request.nextUrl.pathname + request.nextUrl.search);
    const redirecionamento = NextResponse.redirect(destino);
    // Leva junto qualquer cookie que a renovação tenha gravado.
    response.cookies.getAll().forEach((c) => redirecionamento.cookies.set(c));
    return redirecionamento;
  }

  // Conta em exclusão e aceite dos termos: decidido aqui, antes de a página
  // começar (o layout também confere, mas roda junto com a página).
  // Só para GET/HEAD: as ações (POST) vão para o endereço da tela aberta, que
  // pode ser /painel mostrando a tela de exclusão (depois do login); recusar
  // ali quebrava o "Cancelar exclusão". As ações conferem no servidor.
  if (logado && exigeLogin(caminhoAtual) && (request.method === "GET" || request.method === "HEAD")) {
    const { data: perfil, error } = await supabase
      .from("perfis")
      .select("exclusao_pedida_em, termos_versao")
      .eq("id", data!.claims.sub as string)
      .maybeSingle();
    if (error) console.error("bloqueio: perfil", error.code, error.message);
    const destinoBloqueio = destinoDoBloqueio(caminhoAtual, request.nextUrl.search, perfil, TERMOS_VERSAO);
    if (destinoBloqueio) {
      const redirecionamento = NextResponse.redirect(new URL(destinoBloqueio, request.url));
      response.cookies.getAll().forEach((c) => redirecionamento.cookies.set(c));
      return redirecionamento;
    }
  }

  return response;
}
