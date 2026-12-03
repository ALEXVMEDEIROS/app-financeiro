import Link from "next/link";
import { lerTextoLegal } from "@/lib/texto-legal";
import { TERMOS_VERSAO, TERMOS_VIGENCIA } from "@/lib/termos";
import { Marca } from "@/components/marca";

/** Página pública com um texto legal (Termos de uso ou Política de privacidade). */
export function PaginaLegal({ titulo, texto }: { titulo: string; texto: string }) {
  const blocos = lerTextoLegal(texto);
  return (
    <main className="flex-1 px-4 py-10">
      <article className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-pretty">
        <Link href="/" className="font-display text-lg font-extrabold tracking-tight">
          <Marca />
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">{titulo}</h1>
        <p className="text-sm text-muted">
          Versão {TERMOS_VERSAO} · vigente a partir de {TERMOS_VIGENCIA ?? "[data da publicação]"}
        </p>
        {blocos.map((b, i) => {
          switch (b.tipo) {
            case "titulo":
              return (
                <h2 key={i} className="mt-4 font-display text-xl font-extrabold tracking-tight">
                  {b.texto}
                </h2>
              );
            case "paragrafo":
              return <p key={i}>{b.texto}</p>;
            case "lista": {
              const Tag = b.numerada ? "ol" : "ul";
              return (
                <Tag key={i} className={`flex flex-col gap-2 pl-6 ${b.numerada ? "list-decimal" : "list-disc"}`}>
                  {b.itens.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </Tag>
              );
            }
            case "tabela":
              return (
                <div key={i} className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                    <thead className="bg-surface">
                      <tr>
                        {b.cabecalho.map((c, j) => (
                          <th key={j} scope="col" className="border-b border-line px-3 py-2 font-semibold">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {b.linhas.map((linha, j) => (
                        <tr key={j} className="align-top">
                          {linha.map((c, k) => (
                            <td key={k} className="border-t border-line px-3 py-2">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
          }
        })}
        <nav className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-sm">
          <Link href="/termos" className="font-semibold text-accent underline-offset-4 hover:underline">
            Termos de uso
          </Link>
          <Link href="/privacidade" className="font-semibold text-accent underline-offset-4 hover:underline">
            Política de privacidade
          </Link>
          <Link href="/" className="font-semibold text-accent underline-offset-4 hover:underline">
            Início
          </Link>
        </nav>
      </article>
    </main>
  );
}
