import { NextResponse, type NextRequest } from "next/server";
import { destinoSeguro } from "@/components/campo";
import { destinoDoLink, tipoDoLink } from "@/lib/link-email";
import { createClient } from "@/lib/supabase/server";

// Recebe o clique no link do e-mail (confirmação de cadastro, recuperação de
// senha e troca de e-mail). Valida o link, cria a sessão de login e leva o
// usuário para dentro do app. Modelos dos e-mails em docs/emails/.
//
// Aceita os dois formatos do Supabase:
//   ?token_hash=...&type=email|recovery|email_change  (modelos do Sobra Vida;
//                                funcionam em qualquer navegador ou aparelho)
//   ?code=...                   (formato padrão; só funciona no mesmo navegador
//                                em que o pedido foi feito)

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const tipo = tipoDoLink(searchParams.get("type"));
  const codigo = searchParams.get("code");
  const proxima = destinoSeguro(searchParams.get("proxima"));

  const supabase = await createClient();
  let deuCerto = false;

  if (tokenHash && tipo) {
    const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
    deuCerto = !error;
  } else if (codigo) {
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    deuCerto = !error;
  }

  if (deuCerto) {
    return NextResponse.redirect(new URL(destinoDoLink(tipo, proxima), origin));
  }

  return NextResponse.redirect(new URL("/auth/erro", origin));
}
