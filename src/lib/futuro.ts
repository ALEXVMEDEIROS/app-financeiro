// "Pensando no futuro" (R18): quanto preciso juntar para viver de renda.
// Tudo em valores de hoje: a taxa é o rendimento REAL (acima da inflação), escolhido
// pela pessoa. É projeção educativa; o app não recomenda produto nem investimento.

export type Premissas = {
  idadeAtual: number;
  /** Idade em que quer parar de trabalhar (passar a viver da renda). */
  idadeParar: number;
  /** Renda mensal desejada, em valores de hoje. */
  rendaDesejada: number;
  /** Outra renda na época (INSS, aluguel…), que desconta da desejada. */
  outraRenda: number;
  /** null = para sempre (viver só dos rendimentos, sem gastar o capital). */
  idadeFim: number | null;
  /** Quanto já tem guardado para isso. */
  jaTem: number;
  /** Quanto guarda por mês daqui até parar. */
  aporteMensal: number;
  /** Rendimento real ao ano, em % (ex.: 4 para 4% ao ano acima da inflação). */
  taxaRealAa: number;
};

export type PontoFuturo = { idade: number; valor: number };

export type ResultadoFuturo = {
  /** Renda que precisa sair do patrimônio: desejada − outra renda. */
  rendaDoPatrimonio: number;
  /** Capital necessário na idade de parar; null quando é impossível (para sempre com taxa 0). */
  capitalNecessario: number | null;
  /** Quanto terá na idade de parar, guardando o aporte informado. */
  teraAoParar: number;
  /** Quanto precisaria guardar por mês para chegar lá (0 se já chega). */
  aporteNecessario: number | null;
  /** Idade (com fração) em que o patrimônio alcança o capital necessário com o aporte informado; null se não chega em 100 anos. */
  idadeQueChega: number | null;
  /** Com o que terá, até que idade a renda dura (null = para sempre). Só quando não chega à meta e não é "para sempre" sem renda. */
  rendaDuraAte: number | null;
  /** Evolução ano a ano (aniversários), para o gráfico. */
  serie: PontoFuturo[];
};

const centavos = (v: number) => Math.round(v * 100) / 100;

/** Taxa mensal equivalente à anual (composta). */
export function taxaMensal(taxaAa: number): number {
  return Math.pow(1 + taxaAa / 100, 1 / 12) - 1;
}

/** Valor que paga `renda` por `n` meses a juros `i` ao mês (n = null: para sempre). */
export function capitalParaRenda(renda: number, i: number, n: number | null): number | null {
  if (renda <= 0) return 0;
  if (n === null) return i > 0 ? renda / i : null;
  if (n <= 0) return 0;
  return i > 0 ? (renda * (1 - Math.pow(1 + i, -n))) / i : renda * n;
}

/** Quanto `inicial` vira em `m` meses com `aporte` no fim de cada mês. */
export function valorFuturo(inicial: number, aporte: number, i: number, m: number): number {
  if (m <= 0) return inicial;
  const f = Math.pow(1 + i, m);
  return inicial * f + (i > 0 ? (aporte * (f - 1)) / i : aporte * m);
}

/** Aporte mensal para `inicial` chegar a `alvo` em `m` meses. */
export function aporteParaChegar(alvo: number, inicial: number, i: number, m: number): number | null {
  if (m <= 0) return inicial >= alvo ? 0 : null;
  const f = Math.pow(1 + i, m);
  const falta = alvo - inicial * f;
  if (falta <= 0) return 0;
  return i > 0 ? (falta * i) / (f - 1) : falta / m;
}

export function validarPremissas(p: Premissas): string | null {
  const inteiro = (v: number) => Number.isFinite(v) && Math.floor(v) === v;
  if (!inteiro(p.idadeAtual) || p.idadeAtual < 14 || p.idadeAtual > 100) return "Informe a sua idade (entre 14 e 100 anos).";
  if (!inteiro(p.idadeParar) || p.idadeParar <= p.idadeAtual || p.idadeParar > 100)
    return "A idade para parar precisa ser maior que a sua idade de hoje (até 100 anos).";
  if (p.idadeFim !== null && (!inteiro(p.idadeFim) || p.idadeFim <= p.idadeParar || p.idadeFim > 120))
    return "A idade até quando a renda deve durar precisa ser maior que a idade para parar (até 120 anos).";
  if (!(p.rendaDesejada > 0)) return "Informe a renda mensal que você deseja.";
  if (p.outraRenda < 0 || p.jaTem < 0 || p.aporteMensal < 0) return "Os valores não podem ser negativos.";
  if (!Number.isFinite(p.taxaRealAa) || p.taxaRealAa < 0 || p.taxaRealAa > 20) return "Use um rendimento real entre 0% e 20% ao ano.";
  return null;
}

/** Calcula um cenário. Supõe premissas válidas (validarPremissas). */
export function calcularFuturo(p: Premissas): ResultadoFuturo {
  const i = taxaMensal(p.taxaRealAa);
  const ate = (p.idadeParar - p.idadeAtual) * 12;
  const mesesDeRenda = p.idadeFim === null ? null : (p.idadeFim - p.idadeParar) * 12;
  const renda = Math.max(0, p.rendaDesejada - p.outraRenda);
  const capital = capitalParaRenda(renda, i, mesesDeRenda);
  const tera = valorFuturo(p.jaTem, p.aporteMensal, i, ate);
  const aporte = capital === null ? null : aporteParaChegar(capital, p.jaTem, i, ate);

  // Idade em que chega à meta, mês a mês (até 100 anos à frente).
  let idadeQueChega: number | null = null;
  if (capital !== null) {
    let v = p.jaTem;
    for (let m = 0; m <= 1200; m++) {
      if (v >= capital) {
        idadeQueChega = Math.round((p.idadeAtual + m / 12) * 10) / 10;
        break;
      }
      v = v * (1 + i) + p.aporteMensal;
    }
  }

  // Série ano a ano: junta até parar e, depois, saca a renda todo mês.
  const fimGrafico = p.idadeFim ?? Math.min(p.idadeParar + 30, 110);
  const serie: PontoFuturo[] = [{ idade: p.idadeAtual, valor: centavos(p.jaTem) }];
  let v = p.jaTem;
  let rendaDuraAte: number | null = null;
  for (let m = 1; m <= (fimGrafico - p.idadeAtual) * 12; m++) {
    const juntando = m <= ate;
    v = v * (1 + i) + (juntando ? p.aporteMensal : -renda);
    if (v < 0) {
      if (rendaDuraAte === null) rendaDuraAte = Math.round((p.idadeAtual + m / 12) * 10) / 10;
      v = 0;
    }
    if (m % 12 === 0) serie.push({ idade: p.idadeAtual + m / 12, valor: centavos(v) });
  }
  // "Para sempre": se o capital acaba depois do gráfico, calcula até onde dura (até 120 anos).
  if (rendaDuraAte === null && p.idadeFim === null && renda > 0 && capital !== null && tera < capital) {
    let w = v;
    for (let m = 1; m <= (120 - fimGrafico) * 12; m++) {
      w = w * (1 + i) - renda;
      if (w < 0) {
        rendaDuraAte = Math.round((fimGrafico + m / 12) * 10) / 10;
        break;
      }
    }
  }

  return {
    rendaDoPatrimonio: centavos(renda),
    capitalNecessario: capital === null ? null : centavos(capital),
    teraAoParar: centavos(tera),
    aporteNecessario: aporte === null ? null : centavos(aporte),
    idadeQueChega,
    rendaDuraAte,
    serie,
  };
}

/** "65 anos" ou "65 anos e 6 meses". */
export function descreverIdade(idade: number): string {
  const anos = Math.floor(idade + 1e-9);
  const meses = Math.round((idade - anos) * 12);
  if (meses === 0 || meses === 12) return `${meses === 12 ? anos + 1 : anos} anos`;
  return `${anos} anos e ${meses} ${meses === 1 ? "mês" : "meses"}`;
}

// ---------------------------------------------------------------- etapa 2: o plano salvo

/** Plano salvo (um por pessoa): as premissas do cenário escolhido, com a data e o "já tem" do app no dia. */
export type PlanoSalvo = Premissas & { cenario: string; salvoEm: string; jaTemApp: number };

/** Meses completos de `de` até `ate` (datas aaaa-mm-dd); 0 se `ate` for antes. */
export function mesesCompletos(de: string, ate: string): number {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  return Math.max(0, (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

export type ProgressoDoPlano = {
  /** Idade de hoje, contada a partir da idade informada no dia do plano. */
  idadeHoje: number;
  /** Quanto precisa ter na idade de parar (null: impossível com taxa 0 "para sempre"). */
  capitalNecessario: number | null;
  /** O "já tem" de hoje (o do app hoje + o ajuste feito à mão no dia do plano). */
  temHoje: number;
  /** Quanto o plano previa ter hoje, guardando o combinado desde o dia em que foi salvo. */
  esperadoHoje: number;
  /** temHoje − esperadoHoje (positivo: à frente do plano). */
  diferenca: number;
  /** Quanto guardar por mês, daqui em diante, para chegar à meta na idade de parar. */
  aporteNecessarioHoje: number | null;
  mesesDecorridos: number;
  /** Já passou da idade de parar. */
  passouDaIdade: boolean;
};

/** Progresso do plano salvo, com o que a pessoa tem hoje (temApp = o "já tem" do app hoje). */
export function progressoDoPlano(plano: PlanoSalvo, temApp: number, hoje: string): ProgressoDoPlano {
  const i = taxaMensal(plano.taxaRealAa);
  const decorridos = mesesCompletos(plano.salvoEm, hoje);
  const ate = (plano.idadeParar - plano.idadeAtual) * 12;
  const r = calcularFuturo(plano);
  const temHoje = centavos(Math.max(0, temApp + (plano.jaTem - plano.jaTemApp)));
  const esperado = centavos(valorFuturo(plano.jaTem, plano.aporteMensal, i, Math.min(decorridos, ate)));
  const restantes = ate - decorridos;
  const aporte = r.capitalNecessario === null ? null : aporteParaChegar(r.capitalNecessario, temHoje, i, restantes);
  return {
    idadeHoje: plano.idadeAtual + Math.floor(decorridos / 12),
    capitalNecessario: r.capitalNecessario,
    temHoje,
    esperadoHoje: esperado,
    diferenca: centavos(temHoje - esperado),
    aporteNecessarioHoje: aporte === null ? null : centavos(aporte),
    mesesDecorridos: decorridos,
    passouDaIdade: restantes <= 0,
  };
}
