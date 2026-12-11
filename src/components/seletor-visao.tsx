import Link from "next/link";
import { enderecoNaVisao, type Visao } from "@/lib/visao";

/**
 * Escolha entre "Pessoal" e cada empresa (R24). Só aparece para quem cadastrou empresas.
 * São links: a escolha fica no endereço (?empresa=), e dá para voltar com o botão do navegador.
 */
export function SeletorVisao({
  visao,
  base,
  params = {},
  rotuloPessoal = "Pessoal",
}: {
  visao: Visao;
  base: string;
  params?: Record<string, string | undefined>;
  rotuloPessoal?: string;
}) {
  if (visao.empresas.length === 0) return null;
  const opcoes = [{ id: null as string | null, nome: rotuloPessoal }, ...visao.empresas];
  return (
    <nav aria-label="De quem são os números" className="flex flex-wrap gap-2">
      {opcoes.map((o) => {
        const atual = (visao.empresa?.id ?? null) === o.id;
        return (
          <Link
            key={o.id ?? "pessoal"}
            href={enderecoNaVisao(base, params, o.id)}
            aria-current={atual ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold ${
              atual ? "border-accent bg-accent text-bg" : "border-line bg-surface text-muted hover:text-fg"
            }`}
          >
            {o.nome}
          </Link>
        );
      })}
    </nav>
  );
}
