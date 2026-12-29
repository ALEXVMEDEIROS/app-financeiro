import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Marca } from "@/components/marca";
import { CONTATO, linkEmail } from "@/lib/contato";

// Descrição do Google e da prévia do link (WhatsApp etc.): até ~155 caracteres para não ser cortada.
const DESCRICAO =
  "Finanças pessoais para liberais e autônomos: quanto sobrou no mês, o que vence, patrimônio e o que é seu e o que é da sua empresa. Gratuito no beta.";

export const metadata: Metadata = {
  title: "Sobra Vida · Finanças em ordem. Sobra mais vida.",
  description: DESCRICAO,
  alternates: { canonical: "/" },
  // O openGraph da página substitui o do layout inteiro, por isso repete imagem, idioma e nome.
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Sobra Vida",
    title: "Sobra Vida · Finanças em ordem. Sobra mais vida.",
    description: DESCRICAO,
    url: "/",
    images: [{ url: "/previa.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Sobra Vida: finanças em ordem, sobra mais vida" }],
  },
};

// Imagens das telas: tiradas do login de demonstração da homologação, com dados
// 100% fictícios (nunca do login real). Arquivos em public/telas/.
const TELAS = [
  {
    src: "/telas/lancamentos-celular.png", largura: 780, altura: 1688, celular: true,
    titulo: "Lançamentos do mês", texto: "O que está em aberto, o que atrasou e o resultado do mês, no celular.",
  },
  {
    src: "/telas/resultado-computador.png", largura: 1920, altura: 1200, celular: false,
    titulo: "Resultado do ano", texto: "Receitas e despesas por grupo, mês a mês. Toque numa linha para abrir as categorias.",
  },
  {
    src: "/telas/fluxo-computador.png", largura: 1920, altura: 1200, celular: false,
    titulo: "Fluxo de caixa", texto: "O saldo dia a dia, com o que já aconteceu e o que está previsto.",
  },
  {
    src: "/telas/metas-limites-celular.png", largura: 780, altura: 1688, celular: true,
    titulo: "Metas e limites no painel", texto: "Quanto falta para cada meta e quanto de cada limite já foi usado no mês.",
  },
  {
    src: "/telas/limites-computador.png", largura: 1920, altura: 1200, celular: false,
    titulo: "Limites de gastos", texto: "Laranja a partir de 80% do limite, vermelho quando passa. Em reais ou em % do que você recebe.",
  },
  {
    src: "/telas/contas-computador.png", largura: 1920, altura: 1200, celular: false,
    titulo: "Contas e metas", texto: "Cada conta com o saldo de hoje e a sua meta. A conta da empresa aparece separada, fora do seu saldo.",
  },
];

// Página de apresentação (pública): é a porta de entrada de quem ainda não tem conta.
// Quem já está logado e clica em "Entrar" é levado para dentro do app pelo proxy.

const botaoBase =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const botaoPrimario = `${botaoBase} bg-accent text-bg hover:opacity-90`;
const botaoSecundario = `${botaoBase} border border-line bg-surface text-fg hover:border-muted`;

const PARA_QUEM = [
  {
    titulo: "Profissionais liberais e autônomos",
    texto: "Médicos, advogados, dentistas, consultores, representantes: quem recebe por serviço e não tem salário fixo.",
  },
  {
    titulo: "Quem tem renda que varia",
    texto: "Mês bom, mês fraco. O Sobra Vida mostra o que já entrou, o que ainda vai entrar e o que vai vencer.",
  },
  {
    titulo: "Quem já cansou da planilha",
    texto: "Os mesmos números de uma boa planilha, sem fórmula quebrada e no celular, na hora de pagar a conta.",
  },
];

// "No dia a dia": os cartões em 3 grupos (Quanto sobra, O que vence, Metas e limites).
const O_QUE_FAZ = [
  {
    id: "sobra",
    titulo: "Quanto sobra",
    subtitulo: "Para onde o dinheiro foi e como o mês vai fechar.",
    itens: [
      { titulo: "Quanto sobrou no mês", texto: "O painel mostra o que entrou, o que saiu e quanto sobrou, com os últimos seis meses lado a lado." },
      { titulo: "O resultado do ano", texto: "Receitas e despesas por categoria, mês a mês, como o resultado de uma empresa. Um toque leva até o lançamento." },
      { titulo: "Fluxo de caixa", texto: "Dia a dia, quanto entrou e saiu e como o saldo ficou. Ajuda a ver o aperto antes de ele chegar." },
      { titulo: "O saldo de cada conta", texto: "Banco, poupança, investimentos e dinheiro na carteira, cada um com seu saldo e seu extrato, mês a mês." },
    ],
  },
  {
    id: "vence",
    titulo: "O que vence",
    subtitulo: "O que pagar, o que receber e quanto o atraso custou.",
    itens: [
      { titulo: "O que vence e o que vai entrar", texto: "Contas a pagar e a receber do mês, e um aviso para o que venceu e ainda não foi pago." },
      { titulo: "Contas fixas", texto: "Aluguel, escola, academia: cadastre uma vez, com valor e dia de vencimento, e elas aparecem todo mês para pagar." },
      { titulo: "Juros e multas por atraso", texto: "Quanto você pagou a mais por atrasar contas no ano, e quais atrasos custaram mais." },
    ],
  },
  {
    id: "planos",
    titulo: "Metas e limites",
    subtitulo: "Guardar para o que importa e gastar dentro do combinado.",
    itens: [
      { titulo: "Metas para cada conta", texto: "Dê um propósito à conta, como uma viagem ou a reserva de emergência, e uma meta em reais. Você vê quanto já juntou e quanto falta." },
      { titulo: "Limites de gastos", texto: "Quanto quer gastar por mês em cada categoria, em reais ou em % do que você recebe. Ao lançar a despesa, você vê quanto do limite já usou, com aviso aos 80%." },
    ],
  },
];

// Minhas empresas (R24): o destaque para quem tem CNPJ.
const EMPRESAS = [
  {
    titulo: "Cada empresa no seu lugar",
    texto: "Cadastre suas empresas (MEI, Simples Nacional e outros regimes) e as contas de cada uma. No painel, nos lançamentos e nos relatórios, escolha ver só você, só a empresa ou tudo junto.",
  },
  {
    titulo: "Pró-labore e lucros",
    texto: "O dinheiro que passa da empresa para você entra como retirada: pró-labore ou distribuição de lucros. Fica claro quanto a empresa rendeu e quanto você levou.",
  },
  {
    titulo: "Aviso de mistura",
    texto: "Pagou uma conta pessoal com o dinheiro da empresa, ou o contrário? O Sobra Vida avisa e ajuda a acertar: como pró-labore, lucros, empréstimo ou aporte.",
  },
];

// Funções que vão além do mês (F6).
const ALEM_DO_MES = [
  {
    id: "credito",
    titulo: "Dívidas e juros",
    chamada: "Seus juros estão justos?",
    itens: [
      "Compara a taxa do seu empréstimo ou financiamento com a média do mercado, do Banco Central.",
      "Registra a dívida em prestações: cada parcela aparece nos lançamentos, no mês certo.",
      "\"Cabe no meu bolso?\": antes de comprar parcelado, veja quanto a prestação pesa na sua renda.",
    ],
  },
  {
    id: "patrimonio",
    titulo: "Patrimônio e investimentos",
    chamada: "Quanto você tem de verdade.",
    itens: [
      "Contas, bens materiais, sua parte nas empresas, investimentos e dívidas num número só, com gráfico mês a mês e quantos por cento cada parte representa.",
      "Ações, fundos imobiliários, ETF, BDR, criptomoedas, renda fixa (CDB, LCI, LCA, Tesouro), fundos de investimento, previdência (PGBL e VGBL), investimentos em dólar e imóveis que você compra ou constrói, para vender ou para ficar.",
      "Importa os proventos da planilha da B3. O Sobra Vida só organiza: não indica investimento.",
    ],
  },
  {
    id: "futuro",
    titulo: "Pensando no futuro",
    chamada: "Dá para viver de renda?",
    itens: [
      "Quanto você precisa juntar para manter a renda que quer, com três cenários de rendimento.",
      "Quanto guardar por mês para chegar lá, e com que idade você chega no ritmo de hoje.",
      "Salve o seu plano e acompanhe no painel se está à frente ou atrás dele.",
    ],
  },
];

// Dúvidas frequentes: respostas conferidas com o app e com os termos de uso.
const DUVIDAS = [
  {
    pergunta: "O Sobra Vida pede a senha do meu banco?",
    resposta: "Não. O Sobra Vida não se conecta ao seu banco e nunca pede senha bancária. Você lança o que pagou e recebeu, ou importa de uma planilha.",
  },
  {
    pergunta: "Quanto custa?",
    resposta: "Durante o beta, é gratuito, com todas as funções. Se um dia passar a ser pago, você será avisado com pelo menos 30 dias de antecedência, e nada é cobrado sem que você contrate.",
  },
  {
    pergunta: "Funciona no celular?",
    resposta: "Sim. Funciona no navegador do celular e do computador, com os mesmos dados nos dois. No celular, dá para adicionar o Sobra Vida à tela inicial, como um aplicativo.",
  },
  {
    pergunta: "Posso trazer a minha planilha?",
    resposta: "Sim. Salve a planilha em CSV e importe os lançamentos. O app mostra uma prévia para você conferir antes de gravar.",
  },
  {
    pergunta: "Não tenho empresa. Serve para mim?",
    resposta: "Serve. Minhas empresas é opcional: sem empresa cadastrada, o Sobra Vida cuida só das suas finanças pessoais.",
  },
  {
    pergunta: "Posso levar meus dados ou apagar minha conta?",
    resposta: "Sim, quando quiser. Em Meus dados, você baixa tudo o que lançou e pode pedir a exclusão da conta. Ela é apagada de vez 30 dias depois do pedido, e até lá dá para desistir.",
  },
  {
    pergunta: "Como falo com vocês?",
    resposta: `Escreva para ${CONTATO}. Dentro do app, o caminho é o menu, em Ajuda e contato.`,
  },
];

const PASSOS = [
  { titulo: "Crie sua conta", texto: "Só nome, e-mail e senha. Confirme o e-mail e pronto." },
  { titulo: "Cadastre suas contas", texto: "Banco, poupança, carteira: cada uma com o saldo de hoje." },
  { titulo: "Lance o dia a dia", texto: "Pagou ou recebeu? Registre em segundos, inclusive parcelado." },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <span className="font-display text-lg font-extrabold tracking-tight"><Marca /></span>
          <nav className="flex items-center gap-2" aria-label="Acesso">
            <Link href="/entrar" className={`${botaoBase} px-3 text-accent hover:underline underline-offset-4`}>
              Entrar
            </Link>
            <Link href="/cadastrar" className={`${botaoPrimario} px-4`}>
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-14 pt-12 sm:pt-20">
          <p className="w-fit rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">
            Gratuito durante o beta
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
            Finanças em ordem. Sobra mais vida.
          </h1>
          <p className="max-w-2xl text-lg text-muted text-pretty">
            A gestão financeira de uma empresa, aplicada à sua vida: quanto sobrou no mês, o que ainda vai entrar
            e sair, o saldo de cada conta e o resultado do ano. Simples de usar no celular, no dia em que você paga
            ou recebe.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/cadastrar" className={botaoPrimario}>
              Criar minha conta grátis
            </Link>
            <Link href="/entrar" className={botaoSecundario}>
              Já tenho conta
            </Link>
          </div>

          {/* Painel no computador com o celular à frente; no celular, só a imagem do celular. */}
          <div className="relative mt-6 sm:pb-10 sm:pr-16">
            <Image
              src="/telas/painel-computador.png"
              alt="Painel do Sobra Vida no computador: saldo de hoje, previsto para o fim do mês, patrimônio líquido e aviso de mistura com a empresa"
              width={1920}
              height={1200}
              priority
              sizes="(min-width: 1024px) 900px, 90vw"
              className="hidden rounded-xl border border-line shadow-lg sm:block"
            />
            <Image
              src="/telas/painel-celular.png"
              alt="Painel do Sobra Vida no celular"
              width={780}
              height={1688}
              priority
              sizes="(min-width: 640px) 220px, 70vw"
              className="mx-auto w-64 rounded-[1.75rem] border-4 border-fg/80 shadow-xl sm:absolute sm:bottom-0 sm:right-0 sm:mx-0 sm:w-52 lg:w-60"
            />
          </div>
        </section>

        {/* Vídeo de apresentação (vertical, com voz). preload="metadata" baixa só o começo;
            o vídeo inteiro só carrega quando a pessoa aperta o play. A capa é o quadro final
            do vídeo (o primeiro quadro é preto). */}
        <section className="border-t border-line bg-surface" aria-labelledby="video">
          <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-14 text-center">
            <div className="flex flex-col gap-2">
              <h2 id="video" className="font-display text-2xl font-extrabold tracking-tight">
                Conheça o Sobra Vida em menos de 2 minutos
              </h2>
              <p className="text-muted">Aperte o play. O vídeo tem som.</p>
            </div>
            <video
              src="/videos/apresentacao-sobra-vida.mp4"
              poster="/videos/apresentacao-capa.jpg"
              controls
              playsInline
              preload="metadata"
              width={1080}
              height={1920}
              className="aspect-[9/16] h-auto w-full max-w-xs rounded-2xl border border-line bg-fg/5 shadow-lg"
            >
              Seu navegador não mostra vídeos.{" "}
              <a href="/videos/apresentacao-sobra-vida.mp4" className="text-accent underline">
                Baixe o vídeo
              </a>
              .
            </video>
          </div>
        </section>

        <section className="border-t border-line" aria-labelledby="para-quem">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <h2 id="para-quem" className="font-display text-2xl font-extrabold tracking-tight">
              Para quem é
            </h2>
            <ul className="grid gap-4 sm:grid-cols-3">
              {PARA_QUEM.map((item) => (
                <li key={item.titulo} className="flex flex-col gap-2">
                  <h3 className="font-display text-lg font-bold">{item.titulo}</h3>
                  <p className="text-muted">{item.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="empresas">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <div className="flex flex-col gap-2">
              <p className="w-fit rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">
                Para quem tem CNPJ
              </p>
              <h2 id="empresas" className="font-display text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
                O que é seu e o que é da empresa, cada um no seu lugar.
              </h2>
              <p className="max-w-2xl text-muted text-pretty">
                Quem tem empresa sabe como é fácil misturar a conta pessoal com a da empresa. Em Minhas empresas, o
                Sobra Vida separa as duas e mostra o que passou de uma para a outra.
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-3">
              {EMPRESAS.map((item) => (
                <li key={item.titulo} className="flex flex-col gap-2 rounded-xl border border-line border-l-4 border-l-accent bg-bg p-5">
                  <h3 className="font-display text-lg font-bold">{item.titulo}</h3>
                  <p className="text-muted">{item.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line" aria-labelledby="o-que-faz">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <h2 id="o-que-faz" className="font-display text-2xl font-extrabold tracking-tight">
              No dia a dia, o Sobra Vida mostra
            </h2>
            <ul className="grid items-start gap-4 lg:grid-cols-3">
              {O_QUE_FAZ.map((grupo) => (
                <li key={grupo.id} className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
                  <div className="flex flex-col gap-1 border-b border-line pb-3">
                    <h3 className="font-display text-xl font-extrabold text-accent">{grupo.titulo}</h3>
                    <p className="text-sm text-muted">{grupo.subtitulo}</p>
                  </div>
                  <ul className="flex flex-col gap-4">
                    {grupo.itens.map((item) => (
                      <li key={item.titulo} className="flex flex-col gap-1">
                        <h4 className="font-display font-bold">{item.titulo}</h4>
                        <p className="text-muted">{item.texto}</p>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="alem-do-mes">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <div className="flex flex-col gap-2">
              <h2 id="alem-do-mes" className="font-display text-2xl font-extrabold tracking-tight">
                E para ir além do mês
              </h2>
              <p className="max-w-2xl text-muted text-pretty">
                Depois que o dia a dia está em ordem, o Sobra Vida ajuda nas decisões maiores.
              </p>
            </div>
            <ul className="grid gap-4 lg:grid-cols-3">
              {ALEM_DO_MES.map((bloco) => (
                <li key={bloco.id} className="flex flex-col gap-3 rounded-xl border border-line bg-bg p-5">
                  <div className="flex flex-col gap-1">
                    <h3 className="font-display text-lg font-bold">{bloco.titulo}</h3>
                    <p className="font-semibold text-accent">{bloco.chamada}</p>
                  </div>
                  <ul className="flex flex-col gap-2">
                    {bloco.itens.map((item) => (
                      <li key={item} className="flex gap-2 text-muted">
                        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line" aria-labelledby="telas">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <div className="flex flex-col gap-2">
              <h2 id="telas" className="font-display text-2xl font-extrabold tracking-tight">
                Veja as telas
              </h2>
              <p className="text-muted">Funciona no celular e no computador. Dados de exemplo, todos fictícios.</p>
            </div>
            <ul className="grid items-start gap-8 lg:grid-cols-[1fr_2fr]">
              {TELAS.map((tela) => (
                <li
                  key={tela.src}
                  className={`flex flex-col gap-3 ${tela.celular ? "lg:row-span-2" : ""}`}
                >
                  <Image
                    src={tela.src}
                    alt={`${tela.titulo} no Sobra Vida, com dados fictícios`}
                    width={tela.largura}
                    height={tela.altura}
                    sizes={tela.celular ? "(min-width: 1024px) 300px, 70vw" : "(min-width: 1024px) 620px, 92vw"}
                    className={
                      tela.celular
                        ? "mx-auto w-64 rounded-[1.75rem] border-4 border-fg/80 shadow-lg lg:w-full lg:max-w-72"
                        : "rounded-xl border border-line shadow-md"
                    }
                  />
                  <div className={tela.celular ? "text-center lg:text-left" : ""}>
                    <h3 className="font-display text-lg font-bold">{tela.titulo}</h3>
                    <p className="text-muted">{tela.texto}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="como-comeca">
          <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-14">
            <h2 id="como-comeca" className="font-display text-2xl font-extrabold tracking-tight">
              Como começar
            </h2>
            <ol className="grid gap-4 sm:grid-cols-3">
              {PASSOS.map((passo, i) => (
                <li key={passo.titulo} className="flex gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-bold text-bg"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-display text-lg font-bold">{passo.titulo}</h3>
                    <p className="text-muted">{passo.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Dúvidas com <details>: abre e fecha sem JavaScript e funciona com leitor de tela. */}
        <section className="border-t border-line" aria-labelledby="duvidas">
          <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-14">
            <h2 id="duvidas" className="font-display text-2xl font-extrabold tracking-tight">
              Dúvidas frequentes
            </h2>
            <div className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
              {DUVIDAS.map((d) => (
                <details key={d.pergunta} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {d.pergunta}
                    <span
                      className="shrink-0 text-xl leading-none text-accent transition-transform group-open:rotate-45"
                      aria-hidden="true"
                    >
                      +
                    </span>
                  </summary>
                  <p className="pt-3 text-muted text-pretty">{d.resposta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-surface" aria-labelledby="beta">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-14">
            <h2 id="beta" className="font-display text-2xl font-extrabold tracking-tight">
              Gratuito durante o beta
            </h2>
            <p className="max-w-2xl text-muted text-pretty">
              O Sobra Vida está em fase de testes. Durante o beta, todas as funções são gratuitas. Em troca, a sua
              opinião ajuda a decidir o que melhorar primeiro.
            </p>
            <p className="max-w-2xl text-muted text-pretty">
              Seus dados são só seus: cada pessoa vê apenas os próprios lançamentos, e o Sobra Vida não pede acesso
              ao seu banco nem às suas senhas bancárias.
            </p>
            <div className="pt-2">
              <Link href="/cadastrar" className={botaoPrimario}>
                Criar minha conta grátis
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>Sobra Vida · Finanças em ordem. Sobra mais vida.</span>
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/termos" className="underline-offset-4 hover:underline">Termos de uso</Link>
            <Link href="/privacidade" className="underline-offset-4 hover:underline">Privacidade</Link>
            <a href={linkEmail("Contato pelo site do Sobra Vida")} className="underline-offset-4 hover:underline">
              Fale conosco: {CONTATO}
            </a>
            <span>Imagens das telas com dados fictícios.</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
