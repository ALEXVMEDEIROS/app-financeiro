"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Botao } from "@/components/ui/botao";
import { Ajuda } from "@/components/ui/ajuda";
import { CampoValor } from "@/components/ui/campos";
import { Radio } from "@/components/ui/radio";
import { formatarMoeda } from "@/lib/dinheiro";
import { calcularFuturo, descreverIdade, validarPremissas, type PlanoSalvo, type Premissas, type ResultadoFuturo } from "@/lib/futuro";
import type { DadosDoApp } from "@/lib/futuro-servidor";
import { apagarPlano, salvarPlano } from "./acoes";
import { escalaComZero } from "@/lib/relatorios";

// "Pensando no futuro" (R18): tudo é calculado no navegador, a cada mudança.
// O que o app já sabe (investimentos, contas de investimento, sobra média) vem do servidor.


const campo =
  "min-h-11 w-full rounded-lg border border-line bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-accent";
const CENARIOS = ["Cauteloso", "Intermediário", "Otimista"];
const lerNumero = (t: string) => {
  const v = Number(t.trim().replace(/\./g, "").replace(",", "."));
  return t.trim() === "" || !Number.isFinite(v) ? NaN : v;
};
const lerInteiro = (t: string) => (/^\d{1,3}$/.test(t.trim()) ? Number(t.trim()) : NaN);
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

/** Com plano salvo, a calculadora abre com ele (a idade e o "já tem" já vêm atualizados para hoje). */
export function Calculadora({ dados, plano }: { dados: DadosDoApp; plano?: PlanoSalvo | null }) {
  const jaTemApp = Math.round((dados.investimentos + dados.contasInvestimento) * 100) / 100;
  const jaTemSugerido = plano ? plano.jaTem : jaTemApp;
  const sobraSugerida = plano ? plano.aporteMensal : Math.max(0, Math.round(dados.sobraMedia));
  const indicePlano = plano ? Math.max(0, CENARIOS.indexOf(plano.cenario)) : 1;
  const [idadeAtual, setIdadeAtual] = useState(plano ? String(plano.idadeAtual) : "");
  const [idadeParar, setIdadeParar] = useState(plano ? String(plano.idadeParar) : "65");
  const [renda, setRenda] = useState<number | null>(plano ? plano.rendaDesejada : null);
  const [outra, setOutra] = useState<number | null>(plano ? plano.outraRenda : null);
  const [paraSempre, setParaSempre] = useState(plano ? plano.idadeFim === null : true);
  const [idadeFim, setIdadeFim] = useState(plano?.idadeFim ? String(plano.idadeFim) : "90");
  const [jaTem, setJaTem] = useState<number | null>(jaTemSugerido);
  const [aporte, setAporte] = useState<number | null>(sobraSugerida || null);
  const [taxas, setTaxas] = useState(() => {
    const t = ["3", "4", "5"];
    if (plano) t[indicePlano] = String(plano.taxaRealAa).replace(".", ",");
    return t;
  });
  const [escolhido, setEscolhido] = useState(indicePlano);

  const base: Omit<Premissas, "taxaRealAa"> = {
    idadeAtual: lerInteiro(idadeAtual),
    idadeParar: lerInteiro(idadeParar),
    rendaDesejada: renda ?? 0,
    outraRenda: outra ?? 0,
    idadeFim: paraSempre ? null : lerInteiro(idadeFim),
    jaTem: jaTem ?? 0,
    aporteMensal: aporte ?? 0,
  };
  const preenchido = idadeAtual.trim() !== "" && renda != null;
  const cenarios = taxas.map((t) => ({ ...base, taxaRealAa: lerNumero(t) }));
  const erro = preenchido ? cenarios.map(validarPremissas).find(Boolean) ?? null : null;
  const chave = JSON.stringify(cenarios);
  const resultados = useMemo(
    () => (preenchido && !erro ? (JSON.parse(chave) as Premissas[]).map(calcularFuturo) : null),
    [chave, preenchido, erro],
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5" aria-label="Suas respostas">
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoInteiro id="idade_atual" rotulo="Sua idade hoje" valor={idadeAtual} mudar={setIdadeAtual} exemplo="Ex.: 45" />
          <CampoInteiro
            id="idade_parar"
            rotulo="Com quantos anos quer parar de trabalhar"
            valor={idadeParar}
            mudar={setIdadeParar}
            exemplo="Ex.: 65"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoValor
            id="renda"
            rotulo="Renda por mês que deseja"
            valorInicial={plano?.rendaDesejada}
            aoMudar={setRenda}
            dica="Em valores de hoje: quanto você quer gastar por mês."
          />
          <CampoValor
            id="outra_renda"
            rotulo="Outra renda na época (opcional)"
            valorInicial={plano?.outraRenda || undefined}
            aoMudar={setOutra}
            dica="INSS, previdência, aluguel. Desconta da renda desejada."
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            Por quanto tempo a renda deve durar
            <Ajuda titulo="Por quanto tempo">
              &ldquo;Para sempre&rdquo; é viver só dos rendimentos, sem gastar o dinheiro juntado: precisa de mais, mas
              ele não acaba. &ldquo;Até uma idade&rdquo; vai gastando o dinheiro aos poucos até essa idade.
            </Ajuda>
          </legend>
          <div className="flex flex-wrap items-center gap-2">
            <label className={opcao(paraSempre)}>
              <Radio name="duracao" value="sempre" checked={paraSempre} onChange={() => setParaSempre(true)} />
              Para sempre (só dos rendimentos)
            </label>
            <label className={opcao(!paraSempre)}>
              <Radio name="duracao" value="idade" checked={!paraSempre} onChange={() => setParaSempre(false)} />
              Até os
              <input
                aria-label="Idade até quando a renda deve durar"
                inputMode="numeric"
                value={idadeFim}
                onChange={(e) => {
                  setIdadeFim(e.target.value);
                  setParaSempre(false);
                }}
                className="min-h-9 w-14 rounded-md border border-line bg-surface px-2 text-center"
              />
              anos
            </label>
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoValor
            id="ja_tem"
            rotulo="Quanto já tem guardado para isso"
            valorInicial={jaTemSugerido || undefined}
            aoMudar={setJaTem}
            dica={
              plano
                ? `Do seu plano, atualizado para hoje (investimentos e contas de investimento: ${formatarMoeda(jaTemApp)}). Pode mudar.`
                : jaTemSugerido
                ? `Preenchido com os seus investimentos (${formatarMoeda(dados.investimentos)}) e o saldo das contas de investimento (${formatarMoeda(dados.contasInvestimento)}).${dados.reservas ? ` As reservas (${formatarMoeda(dados.reservas)}) ficaram de fora; some se forem para isso.` : ""} Pode mudar.`
                : "Investimentos e o que mais estiver guardado para esse fim."
            }
          />
          <CampoValor
            id="aporte"
            rotulo="Quanto guarda por mês"
            valorInicial={sobraSugerida || undefined}
            aoMudar={setAporte}
            dica={
              plano
                ? `O que está no seu plano.${dados.mesesDaSobra ? ` Sua sobra média nos últimos ${dados.mesesDaSobra} ${dados.mesesDaSobra === 1 ? "mês" : "meses"} foi ${formatarMoeda(dados.sobraMedia)}.` : ""} Pode mudar.`
                : dados.mesesDaSobra
                ? `Sua sobra média nos últimos ${dados.mesesDaSobra} ${dados.mesesDaSobra === 1 ? "mês" : "meses"} foi ${formatarMoeda(dados.sobraMedia)}. Pode mudar.`
                : "Quanto você consegue separar por mês até parar."
            }
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            Rendimento acima da inflação, ao ano
            <Ajuda titulo="Rendimento acima da inflação">
              É quanto o dinheiro rende além da inflação (o rendimento real). Assim, todos os valores ficam em dinheiro
              de hoje. São três hipóteses para comparar, não uma previsão nem uma indicação de investimento: mude à
              vontade. Rendimentos passados não garantem os futuros.
            </Ajuda>
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {taxas.map((t, n) => (
              <label key={n} className="flex flex-col gap-1 text-sm">
                <span className="text-muted">{CENARIOS[n]}</span>
                <span className="relative">
                  <input
                    inputMode="decimal"
                    value={t}
                    onChange={(e) => setTaxas(taxas.map((x, k) => (k === n ? e.target.value : x)))}
                    className={`${campo} pr-8 text-right tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">%</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {erro && (
        <p className="rounded-lg bg-neg/10 px-3 py-2 text-sm text-neg" role="alert">
          {erro}
        </p>
      )}
      {!preenchido && (
        <p className="rounded-lg bg-bg px-3 py-2 text-sm text-muted">
          Preencha a sua idade e a renda que deseja para ver a conta.
        </p>
      )}

      {resultados && (
        <>
          <section className="grid gap-3 sm:grid-cols-3" aria-label="Resultado por cenário">
            {resultados.map((r, n) => (
              <CartaoCenario
                key={n}
                nome={CENARIOS[n]}
                taxa={lerNumero(taxas[n])}
                r={r}
                p={cenarios[n]}
                escolhido={n === escolhido}
                escolher={() => setEscolhido(n)}
              />
            ))}
          </section>
          <Ponte r={resultados[escolhido]} p={cenarios[escolhido]} nome={CENARIOS[escolhido]} dados={dados} />
          <SalvarPlano premissas={cenarios[escolhido]} cenario={CENARIOS[escolhido]} temPlano={Boolean(plano)} />
          <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Evolução">
            <h2 className="font-display text-lg font-bold">
              Como o dinheiro evolui · {CENARIOS[escolhido].toLowerCase()} ({pct(lerNumero(taxas[escolhido]))} ao ano)
            </h2>
            <Grafico r={resultados[escolhido]} p={cenarios[escolhido]} />
            <p className="text-xs text-muted">
              Sobe enquanto você guarda; depois de parar, desce com a renda tirada todo mês (ou fica de pé, se for só dos
              rendimentos). A linha tracejada é quanto você precisa ter ao parar. Toque num cenário acima para ver outro.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

const opcao = (marcada: boolean) =>
  `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-semibold ${marcada ? "border-accent bg-accent/5" : "border-line"}`;

function CampoInteiro({
  id,
  rotulo,
  valor,
  mudar,
  exemplo,
}: {
  id: string;
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  exemplo: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      <input id={id} inputMode="numeric" autoComplete="off" placeholder={exemplo} value={valor} onChange={(e) => mudar(e.target.value)} className={campo} />
    </div>
  );
}

function CartaoCenario({
  nome,
  taxa,
  r,
  p,
  escolhido,
  escolher,
}: {
  nome: string;
  taxa: number;
  r: ResultadoFuturo;
  p: Premissas;
  escolhido: boolean;
  escolher: () => void;
}) {
  const chega = r.capitalNecessario !== null && r.teraAoParar >= r.capitalNecessario;
  return (
    <button
      type="button"
      onClick={escolher}
      aria-pressed={escolhido}
      className={`flex flex-col gap-2 rounded-xl border bg-surface p-4 text-left text-sm ${escolhido ? "border-accent ring-1 ring-accent" : "border-line hover:border-muted"}`}
    >
      <span className="text-xs font-semibold uppercase tracking-wider text-muted">
        {nome} · {pct(taxa)} ao ano
      </span>
      {r.capitalNecessario === null ? (
        <span>Sem rendimento, não dá para viver só dos rendimentos. Escolha &ldquo;até uma idade&rdquo; ou uma taxa maior.</span>
      ) : r.rendaDoPatrimonio === 0 ? (
        <span>A outra renda já cobre a renda desejada: não precisa juntar nada para isso.</span>
      ) : (
        <>
          <span>
            Precisa ter aos {p.idadeParar} anos
            <strong className="block font-display text-xl tabular-nums">{formatarMoeda(r.capitalNecessario)}</strong>
          </span>
          <span className="text-muted">
            Guardando {formatarMoeda(p.aporteMensal)} por mês, terá{" "}
            <strong className="text-fg tabular-nums">{formatarMoeda(r.teraAoParar)}</strong>
          </span>
          {chega ? (
            <span className="font-semibold text-pos">
              Chega lá{r.idadeQueChega !== null && r.idadeQueChega < p.idadeParar ? ` aos ${descreverIdade(r.idadeQueChega)}` : ""}.
            </span>
          ) : (
            <>
              <span className="font-semibold text-neg">
                Faltam {formatarMoeda(r.capitalNecessario - r.teraAoParar)}.
              </span>
              <span>
                Para chegar aos {p.idadeParar}, guarde{" "}
                <strong className="tabular-nums">{formatarMoeda(r.aporteNecessario ?? 0)}</strong> por mês
                {r.idadeQueChega !== null ? `; guardando o mesmo de hoje, chega aos ${descreverIdade(r.idadeQueChega)}` : ""}.
              </span>
              {r.rendaDuraAte !== null && (
                <span className="text-muted">Com o que terá, a renda dura até os {descreverIdade(r.rendaDuraAte)}.</span>
              )}
            </>
          )}
        </>
      )}
    </button>
  );
}

/** Frase-ponte com o app: a sobra de hoje e o que ela representa na meta. */
function Ponte({ r, p, nome, dados }: { r: ResultadoFuturo; p: Premissas; nome: string; dados: DadosDoApp }) {
  if (r.capitalNecessario === null || r.aporteNecessario === null || r.rendaDoPatrimonio === 0) return null;
  if (dados.mesesDaSobra === 0 || dados.sobraMedia <= 0) {
    return (
      <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm">
        No cenário {nome.toLowerCase()}, para viver de renda aos {p.idadeParar} anos você precisa guardar{" "}
        <strong>{formatarMoeda(r.aporteNecessario)}</strong> por mês. Lançando receitas e despesas, o app mostra quanto
        sobra no seu mês para comparar.
      </p>
    );
  }
  const parte = r.aporteNecessario / dados.sobraMedia;
  return (
    <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm">
      Hoje sobram em média <strong>{formatarMoeda(dados.sobraMedia)}</strong> por mês. No cenário {nome.toLowerCase()},
      para viver de renda aos {p.idadeParar} anos você precisa guardar <strong>{formatarMoeda(r.aporteNecessario)}</strong>{" "}
      por mês
      {r.aporteNecessario === 0
        ? ": você já chega lá com o que tem."
        : parte < 2
          ? `, ${Math.round(parte * 100)}% da sua sobra.`
          : `, ${parte.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vezes a sua sobra de hoje.`}
    </p>
  );
}

const ALTURA = 220;
const MARGEM = { topo: 12, direita: 12, base: 26, esquerda: 56 };
const curto = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`
    : v >= 10_000
      ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`
      : v.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

function Grafico({ r, p }: { r: ResultadoFuturo; p: Premissas }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(343);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setLargura(Math.max(280, Math.round(el.clientWidth)));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const pontos = r.serie;
  const escala = escalaComZero([...pontos.map((q) => q.valor), r.capitalNecessario ?? 0]);
  const areaW = largura - MARGEM.esquerda - MARGEM.direita;
  const areaH = ALTURA - MARGEM.topo - MARGEM.base;
  const ini = pontos[0].idade;
  const fim = pontos[pontos.length - 1].idade;
  const x = (idade: number) => MARGEM.esquerda + ((idade - ini) / Math.max(1, fim - ini)) * areaW;
  const y = (v: number) => MARGEM.topo + ((escala.max - v) / (escala.max - escala.min || 1)) * areaH;
  const passo = fim - ini > 40 ? 10 : 5;
  const marcasX: number[] = [];
  for (let a = Math.ceil(ini / passo) * passo; a <= fim; a += passo) marcasX.push(a);
  const linha = pontos.map((q, n) => `${n ? "L" : "M"}${x(q.idade).toFixed(1)},${y(q.valor).toFixed(1)}`).join(" ");

  return (
    <div ref={caixa} className="w-full">
      <svg
        width={largura}
        height={ALTURA}
        role="img"
        aria-label={`Patrimônio para o futuro, dos ${ini} aos ${fim} anos; aos ${p.idadeParar} anos, ${formatarMoeda(r.teraAoParar)}`}
      >
        {escala.marcas.map((v) => (
          <g key={v}>
            <line x1={MARGEM.esquerda} x2={largura - MARGEM.direita} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--muted)" : "var(--grafico-grade)"} strokeWidth={1} />
            <text x={MARGEM.esquerda - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-[var(--muted)] text-[12px] tabular-nums">
              {curto(v)}
            </text>
          </g>
        ))}
        {marcasX.map((a) => (
          <text key={a} x={x(a)} y={ALTURA - 8} textAnchor="middle" className="fill-[var(--muted)] text-[12px]">
            {a}
          </text>
        ))}
        <line x1={x(p.idadeParar)} x2={x(p.idadeParar)} y1={MARGEM.topo} y2={ALTURA - MARGEM.base} stroke="var(--muted)" strokeDasharray="2 4" />
        {r.capitalNecessario !== null && r.capitalNecessario > 0 && (
          <line
            x1={MARGEM.esquerda}
            x2={largura - MARGEM.direita}
            y1={y(r.capitalNecessario)}
            y2={y(r.capitalNecessario)}
            stroke="var(--dourado)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}
        <path d={linha} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" />
        <circle cx={x(p.idadeParar)} cy={y(r.teraAoParar)} r={4} fill="var(--accent)" />
      </svg>
    </div>
  );
}

/** Salva o cenário escolhido como o plano (um por pessoa) e, se houver, permite apagar. */
function SalvarPlano({ premissas, cenario, temPlano }: { premissas: Premissas; cenario: string; temPlano: boolean }) {
  const router = useRouter();
  // Sem transição: o botão volta logo; a página atualiza em seguida com o plano novo.
  const [pendente, setPendente] = useState(false);
  const iniciar = async (f: () => Promise<boolean>) => {
    setPendente(true);
    const ok = await f().catch(() => {
      setMensagem({ ok: false, texto: "Não foi possível falar com o servidor. Tente de novo." });
      return false;
    });
    setPendente(false);
    if (ok) router.refresh();
  };
  const [mensagem, setMensagem] = useState<{ ok: boolean; texto: string } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const salvar = () =>
    iniciar(async () => {
      const r = await salvarPlano(premissas, cenario);
      setMensagem(r.ok ? { ok: true, texto: "Plano salvo. O progresso aparece no Painel." } : { ok: false, texto: r.mensagem ?? "Não foi possível salvar." });
      return Boolean(r.ok);
    });
  const apagar = () =>
    iniciar(async () => {
      const r = await apagarPlano();
      setConfirmando(false);
      setMensagem(r.ok ? { ok: true, texto: "Plano apagado." } : { ok: false, texto: r.mensagem ?? "Não foi possível apagar." });
      return Boolean(r.ok);
    });
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5" aria-label="Salvar o plano">
      <p className="text-sm text-muted">
        Salve o cenário {cenario.toLowerCase()} como o seu plano: o Painel passa a mostrar quanto você já tem, quanto precisa ter e se está
        no caminho, atualizado com os seus investimentos.{temPlano ? " Salvar de novo substitui o plano atual." : ""}
      </p>
      <div className="flex flex-wrap gap-3">
        <Botao type="button" onClick={salvar} disabled={pendente}>
          {pendente ? "Salvando…" : temPlano ? `Atualizar meu plano (${cenario.toLowerCase()})` : `Salvar como meu plano (${cenario.toLowerCase()})`}
        </Botao>
        {temPlano && !confirmando && (
          <Botao type="button" variante="secundario" onClick={() => setConfirmando(true)} disabled={pendente}>
            Apagar meu plano
          </Botao>
        )}
      </div>
      {confirmando && (
        <div className="flex flex-col gap-3 rounded-lg border border-neg/40 bg-neg/5 p-4">
          <p className="text-sm font-semibold">Apagar o plano? O cartão sai do Painel. A calculadora continua aqui.</p>
          <div className="flex flex-wrap gap-3">
            <Botao type="button" variante="perigo" onClick={apagar} disabled={pendente}>
              Sim, apagar
            </Botao>
            <Botao type="button" variante="secundario" onClick={() => setConfirmando(false)}>
              Não apagar
            </Botao>
          </div>
        </div>
      )}
      {mensagem && (
        <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${mensagem.ok ? "bg-pos/10 text-pos" : "bg-neg/10 text-neg"}`} role={mensagem.ok ? "status" : "alert"}>
          {mensagem.texto}
        </p>
      )}
    </section>
  );
}
