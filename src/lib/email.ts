// Envio de e-mails do app (fora dos e-mails de login, que o Supabase manda).
// Usa a API do Resend, o mesmo serviço e o mesmo remetente dos e-mails do
// Supabase. A chave fica na variável de ambiente RESEND_API_KEY da Vercel
// (colada lá pelo dono; nunca no código nem no chat).
// Se a chave não existir ou o envio falhar, só registra no log: o e-mail é um
// aviso, e a ação da pessoa (pedir ou cancelar a exclusão) já foi feita.

const REMETENTE = "Sobra Vida <nao-responda@sobravida.com.br>";

export async function enviarEmail(m: { para: string; assunto: string; html: string; texto: string }): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY;
  if (!chave) {
    console.error("enviarEmail: RESEND_API_KEY não configurada; e-mail não enviado:", m.assunto);
    return false;
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: REMETENTE, to: [m.para], subject: m.assunto, html: m.html, text: m.texto }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) {
      console.error("enviarEmail: Resend respondeu", r.status, (await r.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (e) {
    console.error("enviarEmail: falha ao enviar", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Corpo HTML no mesmo visual dos e-mails de login (docs/emails/). Os textos são do app, não da pessoa. */
export function htmlSimples(titulo: string, paragrafos: string[], botao?: { texto: string; url: string }): string {
  const p = paragrafos
    .map((t) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${t}</p>`)
    .join("");
  const b = botao
    ? `<p style="margin:0 0 20px"><a href="${botao.url}" style="display:inline-block;padding:12px 22px;background:#0f6b5c;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:16px">${botao.texto}</a></p>`
    : "";
  return `<div style="margin:0;padding:24px 12px;background:#f1f4f3;font-family:Arial,Helvetica,sans-serif;color:#1c2b27">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dfe5e3;border-radius:12px">
    <tr><td style="padding:28px 28px 8px"><p style="margin:0;font-size:18px;font-weight:bold">Sobra Vida</p></td></tr>
    <tr><td style="padding:8px 28px"><h1 style="margin:0 0 12px;font-size:22px">${titulo}</h1>${p}${b}</td></tr>
    <tr><td style="padding:16px 28px 24px;border-top:1px solid #dfe5e3;font-size:12px;color:#55635f">Sobra Vida · Finanças em ordem. Sobra mais vida.<br>Este e-mail foi enviado automaticamente; não é preciso responder.</td></tr>
  </table>
</div>`;
}
