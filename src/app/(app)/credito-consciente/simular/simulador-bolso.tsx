"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CampoValor } from "@/components/ui/campos";
import { anualDeMensal, formatarTaxa, formatarVezes, lerTaxa, LIMITE_ALERTA, mensalDeAnual, TIPOS_CREDITO, tipoCredito } from "@/lib/credito";
import { formatarData, nomeDoMes, somarMeses } from "@/lib/datas";
import { formatarMoeda } from "@/lib/dinheiro";
import { avaliarBolso, LIMITE_RENDA, simular, type Orcamento, type Sistema } from "@/lib/simulador";
import { Radio } from "@/components/ui/radio";

// "Cabe no meu bolso?" (R15): tudo é calculado no navegador, a cada mudança.
// A renda e a sobra médias e as taxas do Banco Central vêm prontas do servidor.

export type MediasPorTipo = Record<string, { taxaAa: number; mes: string }>;

const campo = "min-h-11 rounded-lg border border-line bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent";
const pct = (f: number) => `${(f * 100).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 1 })}%`;

export function SimuladorBolso({ hoje, orcamento, medias }: { hoje: string; orcamento: Orcamento; medias: MediasPorTipo }) {
  const [tipo, setTipo] = useState("veiculos");
  const [valorBem, setValorBem] = useState<number | null>(null);
  const [entrada, setEntrada] = useState<number | null>(null);
  const [prazo, setPrazo] = useState("");
  const [taxa, setTaxa] = useState("");
  const [periodo, setPeriodo] = useState<"mes" | "ano">("mes");
  const [sistema, setSistema] = useState<Sistema>("price");
  const [vencimento, setVencimento] = useState(somarMeses(hoje, 1));
  const [tarifas, setTarifas] = useState<number | null>(null);
  const [seguro, setSeguro] = useState<number | null>(null);
  const [custosFinanciados, setCustosFinanciados] = useState(true);
  const [iofManual, setIofManual] = useState<boolean | null>(null);

  // Financiamento habitacional não tem IOF; nos outros, calcula (o usuário pode desligar).
  const comIof = iofManual ?? tipo !== "imobiliario";
  const taxaLida = lerTaxa(taxa);
  const taxaMes = taxaLida == null ? null : periodo === "ano" ? mensalDeAnual(taxaLida / 100) : taxaLida / 100;
  const n = /^\d+$/.test(prazo.trim()) ? Number(prazo) : null;

  const r = useMemo(() => {
    if (valorBem == null || taxaMes == null || n == null || n < 1 || n > 600 || !vencimento || vencimento <= hoje) return null;
    return simular({
      valorBem,
      entrada: entrada ?? 0,
      prazo: n,
      taxaMes,
      sistema,
      hoje,
      primeiroVencimento: vencimento,
      tarifas: tarifas ?? 0,
      seguro: seguro ?? 0,
      custosFinanciados,
      comIof,
    });
  }, [valorBem, entrada, n, taxaMes, sistema, hoje, vencimento, tarifas, seguro, custosFinanciados, comIof]);

  const infoTipo = tipoCredito(tipo);
  const media = medias[tipo];
  const vezes = taxaMes != null && media ? anualDeMensal(taxaMes) / (media.taxaAa / 100) : null;
  const bolso = r ? avaliarBolso(Math.max(r.primeiraParcela, r.ultimaParcela), orcamento) : null;

  const linkDivida = r && sistema === "price" && taxaLida != null
    ? `/patrimonio/dividas/novo?${new URLSearchParams({
        de: "simulador",
        nome: `${infoTipo?.rotulo ?? "Financiamento"} (simulado)`,
        tipo: tipo === "pessoal" || tipo.startsWith("consignado") || tipo === "outro" || tipo === "cartao_parcelado" ? "emprestimo" : "financiamento",
        valor_divida: r.valorFinanciado.toFixed(2).replace(".", ","),
        prestacoes_total: String(n),
        valor_prestacao: r.primeiraParcela.toFixed(2).replace(".", ","),
        primeiro_vencimento: vencimento,
        tipo_credito: tipo,
        data_contrato: hoje,
        taxa_contrato: taxa.trim(),
        taxa_contrato_periodo: periodo,
      })}`
    : null;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5" aria-label="Dados da simulação">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tipo_credito" className="text-sm font-semibold">Tipo de crédito</label>
          <select id="tipo_credito" value={tipo} onChange={(e) => setTipo(e.target.value)} className={campo}>
            {TIPOS_CREDITO.map((t) => (
              <option key={t.valor} value={t.valor}>{t.rotulo}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoValor id="valor_bem" rotulo="Valor do bem ou do empréstimo" aoMudar={setValorBem} />
          <CampoValor id="entrada" rotulo="Entrada (se houver)" aoMudar={setEntrada} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prazo" className="text-sm font-semibold">Número de parcelas</label>
            <input id="prazo" inputMode="numeric" autoComplete="off" placeholder="Ex.: 48" value={prazo} onChange={(e) => setPrazo(e.target.value)} className={campo} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="taxa" className="text-sm font-semibold">Taxa de juros oferecida</label>
            <div className="flex gap-2">
              <input id="taxa" inputMode="decimal" autoComplete="off" placeholder="Ex.: 1,49" value={taxa} onChange={(e) => setTaxa(e.target.value)} className={`${campo} w-28`} />
              <select aria-label="Período da taxa" value={periodo} onChange={(e) => setPeriodo(e.target.value === "ano" ? "ano" : "mes")} className={campo}>
                <option value="mes">% ao mês</option>
                <option value="ano">% ao ano</option>
              </select>
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="vencimento" className="text-sm font-semibold">Vencimento da 1ª parcela</label>
            <input id="vencimento" type="date" min={somarMeses(hoje, 0)} max="2100-12-31" value={vencimento} onChange={(e) => setVencimento(e.target.value)} className={campo} />
            {vencimento && vencimento <= hoje && <p className="text-sm text-neg">A 1ª parcela precisa vencer depois de hoje.</p>}
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">Sistema</legend>
            <div className="flex gap-2">
              {(
                [
                  ["price", "Price (parcela fixa)"],
                  ["sac", "SAC (parcela diminui)"],
                ] as const
              ).map(([v, rotulo]) => (
                <label key={v} className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${sistema === v ? "border-accent bg-accent/5" : "border-line"}`}>
                  <Radio name="sistema" value={v} checked={sistema === v} onChange={() => setSistema(v)} />
                  {rotulo}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <details className="rounded-lg border border-line p-3" open={tarifas != null || seguro != null}>
          <summary className="cursor-pointer text-sm font-semibold">Tarifas, seguro e IOF</summary>
          <div className="mt-3 flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoValor id="tarifas" rotulo="Tarifas (cadastro, registro, avaliação)" aoMudar={setTarifas} />
              <CampoValor id="seguro" rotulo="Seguro (prestamista e outros)" aoMudar={setSeguro} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={custosFinanciados} onChange={(e) => setCustosFinanciados(e.target.checked)} className="mt-1" />
              <span>Tarifas e seguro entram no financiamento <span className="text-muted">(desmarque se forem pagos à vista)</span></span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={comIof} onChange={(e) => setIofManual(e.target.checked)} className="mt-1" />
              <span>
                Calcular o IOF e incluir no financiamento{" "}
                <span className="text-muted">
                  (pessoa física: 0,0082% ao dia até 365 dias + 0,38%{tipo === "imobiliario" ? "; financiamento habitacional não tem IOF" : ""})
                </span>
              </span>
            </label>
          </div>
        </details>
      </section>

      {!r ? (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          Preencha o valor, o número de parcelas, a taxa e o vencimento da 1ª parcela para ver o resultado.
        </p>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Quanto custa">
            <h2 className="font-display text-lg font-bold">Quanto custa</h2>
            <p className="text-2xl font-extrabold tabular-nums">
              {sistema === "price" ? (
                <>{n} × {formatarMoeda(r.primeiraParcela)}</>
              ) : (
                <>{formatarMoeda(r.primeiraParcela)} <span className="text-base font-semibold text-muted">caindo até</span> {formatarMoeda(r.ultimaParcela)}</>
              )}
            </p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-bg px-3 py-2 text-sm">
              <dt>Valor financiado{r.iof > 0 || (custosFinanciados && (tarifas ?? 0) + (seguro ?? 0) > 0) ? " (com os custos incluídos)" : ""}</dt>
              <dd className="text-right tabular-nums">{formatarMoeda(r.valorFinanciado)}</dd>
              <dt>Soma das parcelas</dt>
              <dd className="text-right tabular-nums">{formatarMoeda(r.totalParcelas)}</dd>
              <dt>Juros</dt>
              <dd className="text-right tabular-nums text-neg">{formatarMoeda(r.totalJuros)}</dd>
              <dt>Tarifas, seguro e IOF{r.iof > 0 ? ` (IOF ${formatarMoeda(r.iof)})` : ""}</dt>
              <dd className="text-right tabular-nums text-neg">{formatarMoeda(r.totalCustos)}</dd>
              <dt className="font-semibold">Total que sai do bolso (com a entrada)</dt>
              <dd className="text-right font-semibold tabular-nums">{formatarMoeda(r.totalPago)}</dd>
              {r.cet && (
                <>
                  <dt className="font-semibold">Custo Efetivo Total (CET)</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {formatarTaxa(r.cet.mes)} ao mês
                    <span className="block text-xs font-normal text-muted">{formatarTaxa(r.cet.ano, 1)} ao ano</span>
                  </dd>
                </>
              )}
            </dl>
            <p className="text-xs text-muted">
              O CET junta juros, tarifas, seguro e IOF numa taxa só: é o número para comparar propostas de bancos diferentes.
              Peça o CET na proposta; o daqui é uma aproximação.
            </p>
            {vezes != null && media && (
              <p className={`rounded-lg px-3 py-2 text-sm ${vezes > LIMITE_ALERTA ? "border border-warn/50 bg-warn/10" : "bg-bg"}`}>
                A taxa oferecida ({formatarTaxa(anualDeMensal(taxaMes!), 1)} ao ano){" "}
                {vezes < 0.95 ? "está abaixo da" : vezes <= 1.05 ? "está próxima da" : `está ${formatarVezes(vezes)} vezes a`} média do mercado para{" "}
                {infoTipo?.media} ({formatarTaxa(media.taxaAa / 100, 1)} ao ano em {nomeDoMes(media.mes)}, Banco Central).
                {vezes > LIMITE_ALERTA && " Está acima do usual para este tipo de crédito: vale pedir propostas a outros bancos e comparar o CET."}
              </p>
            )}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Cabe no meu bolso?">
            <h2 className="font-display text-lg font-bold">Cabe no meu bolso?</h2>
            {bolso!.semDados ? (
              <p className="text-sm text-muted">
                Ainda não há meses completos com receitas lançadas no app para comparar. Com alguns meses de lançamentos, o app
                mostra quanto a parcela pesa na sua renda e no que sobra.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-1 text-sm">
                  <p className="font-semibold">Na renda</p>
                  <p>
                    {orcamento.prestacoesAtuais > 0 ? (
                      <>Prestações que você já paga ({formatarMoeda(orcamento.prestacoesAtuais)}) + a nova</>
                    ) : (
                      <>A nova parcela</>
                    )}
                    {sistema === "sac" ? " (a 1ª, a maior)" : ""} ={" "}
                    <strong className={bolso!.acimaDoLimite ? "text-neg" : ""}>{pct(bolso!.comprometimento!)}</strong> da sua receita média (
                    {formatarMoeda(orcamento.receitaMedia)} por mês).
                  </p>
                  <p className={bolso!.acimaDoLimite ? "text-neg" : "text-muted"}>
                    {bolso!.acimaDoLimite
                      ? `Passa de ${pct(LIMITE_RENDA)}, a referência que bancos costumam usar para o total de prestações.`
                      : `Dentro da referência de até ${pct(LIMITE_RENDA)} da renda que bancos costumam usar.`}
                  </p>
                </div>
                <div className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
                  <p className="font-semibold">No que sobra</p>
                  {bolso!.usoDaSobra != null ? (
                    <p>
                      Em média sobram {formatarMoeda(orcamento.sobraMedia)} por mês. A parcela usaria{" "}
                      <strong className={bolso!.usoDaSobra > 1 ? "text-neg" : ""}>{pct(bolso!.usoDaSobra)}</strong> disso
                      {bolso!.sobraDepois >= 0 ? (
                        <> e ainda sobrariam {formatarMoeda(bolso!.sobraDepois)}.</>
                      ) : (
                        <>: faltariam {formatarMoeda(-bolso!.sobraDepois)} por mês.</>
                      )}
                    </p>
                  ) : (
                    <p className="text-neg">
                      Em média, hoje não sobra dinheiro no mês ({formatarMoeda(orcamento.sobraMedia)}). A parcela aumentaria a
                      diferença para {formatarMoeda(bolso!.sobraDepois)} por mês.
                    </p>
                  )}
                </div>
                <p className="text-xs text-muted">
                  Médias dos últimos {orcamento.meses} {orcamento.meses === 1 ? "mês completo" : "meses completos"} com lançamentos
                  (pelo que entrou e saiu das contas). A sobra já desconta as prestações que você paga hoje.
                </p>
              </>
            )}
          </section>

          <details className="rounded-xl border border-line bg-surface p-5">
            <summary className="cursor-pointer font-display text-lg font-bold">Parcelas mês a mês</summary>
            <div className="mt-3 max-h-96 overflow-auto">
              <table className="w-full text-sm tabular-nums">
                <thead className="sticky top-0 bg-surface text-xs text-muted">
                  <tr>
                    <th className="py-1 text-left font-semibold">Nº</th>
                    <th className="py-1 text-left font-semibold">Vencimento</th>
                    <th className="py-1 text-right font-semibold">Parcela</th>
                    <th className="py-1 text-right font-semibold">Juros</th>
                    <th className="py-1 text-right font-semibold">Amortização</th>
                    <th className="py-1 text-right font-semibold">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {r.tabela.map((l) => (
                    <tr key={l.numero} className="border-t border-line">
                      <td className="py-1">{l.numero}</td>
                      <td className="py-1">{formatarData(l.vencimento)}</td>
                      <td className="py-1 text-right">{formatarMoeda(l.parcela)}</td>
                      <td className="py-1 text-right">{formatarMoeda(l.juros)}</td>
                      <td className="py-1 text-right">{formatarMoeda(l.amortizacao)}</td>
                      <td className="py-1 text-right">{formatarMoeda(l.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-5" aria-label="Fechei o negócio">
            <h2 className="font-display text-lg font-bold">Fechou o negócio?</h2>
            {linkDivida ? (
              <>
                <p className="text-sm text-muted">
                  Cadastre a dívida em prestações já com estes números: o app cria as parcelas em Lançamentos e separa os juros de
                  cada uma. Confira os valores pelo contrato antes de salvar.
                </p>
                <Link href={linkDivida} className="inline-flex min-h-11 items-center self-start rounded-lg bg-accent px-4 font-semibold text-bg">
                  Transformar em dívida
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted">
                No SAC as parcelas mudam todo mês; a dívida em prestações do app usa parcelas iguais. Cadastre pelo Patrimônio com
                o valor da parcela do contrato e corrija o saldo devedor quando quiser.
              </p>
            )}
          </section>
        </>
      )}

      <p className="text-xs text-muted">
        Simulação, não é oferta de crédito: os valores reais dependem da análise do banco. O app mostra os números; a decisão é sua.
        IOF pelas alíquotas de pessoa física conferidas em 08/12/2026.
      </p>
    </div>
  );
}
