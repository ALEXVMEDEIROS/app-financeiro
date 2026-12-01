import { headers } from "next/headers";
import { ENDERECO_DO_SITE } from "./site";

/**
 * Endereço do site de onde veio o pedido (https://sobravida.com.br, a
 * homologação ou localhost), para montar links de volta. Sem cabeçalhos,
 * usa o endereço oficial.
 */
export async function origemDoPedido(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return ENDERECO_DO_SITE;
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}
