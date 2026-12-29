// Gera o SQL do login de demonstração (dados 100% fictícios) para o banco de HOMOLOGAÇÃO.
// Uso: node scripts/demo/gerar-demo.mjs <senha>  → escreve o SQL na pasta temporária.
// Rodar só no banco de HOMOLOGAÇÃO: npx supabase db query --remote=vrphyuecrarshififyfl --yes -f <arquivo>
// A senha fica em .env.demo.local (fora do GitHub).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

const SENHA = process.argv[2];
if (!SENHA || SENHA.length < 16) throw new Error("uso: <senha com 16+ caracteres>");
const EMAIL = "demonstracao@sobravida.com.br";
const U = randomUUID();

// Gerador pseudoaleatório fixo, para o resultado ser sempre o mesmo.
let semente = 20261201;
const rnd = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648);
const varia = (base, pct) => Math.round(base * (1 + (rnd() * 2 - 1) * pct) * 100) / 100;
const q = (s) => (s === null || s === undefined ? "null" : `'${String(s).replace(/'/g, "''")}'`);
const dt = (a, m, d) => {
  const ult = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${a}-${String(m).padStart(2, "0")}-${String(Math.min(d, ult)).padStart(2, "0")}`;
};
const menos = (iso, dias) => new Date(Date.parse(iso) - dias * 86400000).toISOString().slice(0, 10);
const mais = (iso, dias) => new Date(Date.parse(iso) + dias * 86400000).toISOString().slice(0, 10);

const HOJE = "2026-12-01";
const L = [];
// pago: true = pago no vencimento; string = pago nessa data; false = em aberto
function lanc(o) {
  const venc = o.venc;
  const pago = o.pago ?? (venc < HOJE ? true : false);
  L.push({
    tipo: o.tipo, venc, dl: o.dl ?? menos(venc, 3), dp: pago === true ? venc : pago || null, valor: o.valor,
    juros: o.juros ?? 0, multa: o.multa ?? 0, grupo: o.grupo ?? null, cat: o.cat ?? null, conta: o.conta ?? "Conta corrente",
    destino: o.destino ?? null, pessoa: o.pessoa ?? null, forma: o.forma ?? null, centro: o.centro ?? null, obs: o.obs ?? null,
    pn: o.pn ?? null, pt: o.pt ?? null, gp: o.gp ?? null,
  });
}
const desp = (o) => lanc({ tipo: "despesa", ...o });
const rec = (o) => lanc({ tipo: "receita", ...o });

const CLIENTES = ["Clínica Bem Estar", "Studio Movimento", "Centro Esportivo Ondas"];
for (let m = 1; m <= 12; m++) {
  // Receitas
  rec({ venc: dt(2026, m, 5), valor: varia(7600, 0.12), grupo: "Trabalho", cat: "Honorários e serviços", pessoa: CLIENTES[0], forma: "Transferência bancária", centro: "Profissional", obs: "Atendimentos do mês anterior" });
  rec({ venc: dt(2026, m, 10), valor: varia(4300, 0.2), grupo: "Trabalho", cat: "Honorários e serviços", pessoa: CLIENTES[1], forma: "Pix", centro: "Profissional" });
  if (m % 2 === 0 || m === 11) rec({ venc: dt(2026, m, 18), valor: varia(2100, 0.25), grupo: "Trabalho", cat: "Honorários e serviços", pessoa: CLIENTES[2], forma: "Pix", centro: "Profissional" });
  rec({ venc: dt(2026, m, 22), valor: varia(2500, 0.35), grupo: "Trabalho", cat: "Honorários e serviços", forma: "Pix", centro: "Profissional", obs: "Atendimentos particulares" });
  if (m < 12) rec({ venc: dt(2026, m, 28), valor: varia(310, 0.1), grupo: "Rendimentos", cat: "Rendimentos de aplicações", conta: "Investimentos", forma: "Transferência bancária", centro: "Pessoal" });

  // Moradia
  desp({ venc: dt(2026, m, 5), valor: 2800, grupo: "Moradia", cat: "Aluguel ou financiamento", pessoa: "Imobiliária Lar Feliz", forma: "Boleto", centro: "Pessoal" });
  const condo = { venc: dt(2026, m, 10), valor: 650, grupo: "Moradia", cat: "Condomínio", forma: "Boleto", centro: "Pessoal" };
  if (m === 3) Object.assign(condo, { pago: "2026-03-17", juros: 6.5, multa: 13 });
  desp(condo);
  const luz = { venc: dt(2026, m, 20), valor: varia(285, 0.18), grupo: "Moradia", cat: "Energia", forma: "Boleto", centro: "Pessoal" };
  if (m === 7) Object.assign(luz, { pago: "2026-07-27", juros: 2.1, multa: 5.6 });
  if (m === 11) luz.pago = false; // em atraso
  desp(luz);
  desp({ venc: dt(2026, m, 15), valor: varia(92, 0.15), grupo: "Moradia", cat: "Água", forma: "Boleto", centro: "Pessoal" });
  desp({ venc: dt(2026, m, 12), valor: 149.9, grupo: "Moradia", cat: "Internet e telefone", forma: "Cartão de crédito", centro: "Pessoal" });

  // Alimentação e transporte
  for (const d of [6, 16, 26]) desp({ venc: dt(2026, m, d), valor: varia(470, 0.25), grupo: "Alimentação", cat: "Supermercado", forma: "Cartão de débito", centro: "Pessoal" });
  desp({ venc: dt(2026, m, 14), valor: varia(520, 0.4), grupo: "Alimentação", cat: "Restaurantes e delivery", forma: "Cartão de crédito", centro: "Pessoal" });
  desp({ venc: dt(2026, m, 9), valor: varia(430, 0.2), grupo: "Transporte", cat: "Combustível", forma: "Cartão de crédito", centro: "Pessoal" });

  // Saúde, educação, família
  desp({ venc: dt(2026, m, 8), valor: 890, grupo: "Saúde", cat: "Plano de saúde", forma: "Boleto", centro: "Pessoal" });
  if (m !== 1 && m !== 7) desp({ venc: dt(2026, m, 10), valor: 1150, grupo: "Educação", cat: "Escola e cursos", pessoa: "Escola Pequeno Saber", forma: "Boleto", centro: "Pessoal" });
  if (m % 3 === 0) desp({ venc: dt(2026, m, 21), valor: varia(180, 0.3), grupo: "Família", cat: "Animais de estimação", forma: "Pix", centro: "Pessoal" });

  // Trabalho e impostos
  desp({ venc: dt(2026, m, 5), valor: 1500, grupo: "Trabalho", cat: "Aluguel de sala", pessoa: "Centro Comercial Aurora", forma: "Boleto", centro: "Profissional" });
  desp({ venc: dt(2026, m, 3), valor: 119, grupo: "Trabalho", cat: "Softwares e assinaturas", forma: "Cartão de crédito", centro: "Profissional" });
  desp({ venc: dt(2026, m, 15), valor: 350, grupo: "Trabalho", cat: "Contabilidade", pessoa: "Contabilidade Exata", forma: "Pix", centro: "Profissional" });
  const carne = { venc: dt(2026, m, 30), valor: varia(1250, 0.15), grupo: "Impostos e taxas", cat: "Imposto de renda e carnê-leão", forma: "Boleto", centro: "Profissional" };
  if (m === 5) Object.assign(carne, { pago: "2026-06-08", juros: 18.4, multa: 24.0 });
  desp(carne);
  desp({ venc: dt(2026, m, 28), valor: 29.9, grupo: "Despesas financeiras", cat: "Tarifas bancárias", forma: "Transferência bancária", centro: "Pessoal" });

  // Lazer
  desp({ venc: dt(2026, m, 19), valor: varia(380, 0.5), grupo: "Pessoal e lazer", cat: "Lazer e viagens", forma: "Cartão de crédito", centro: "Pessoal" });
  desp({ venc: dt(2026, m, 4), valor: 55.9, grupo: "Pessoal e lazer", cat: "Assinaturas pessoais", forma: "Cartão de crédito", centro: "Pessoal" });

  // Guardar dinheiro: transferência para os investimentos
  if (m < 12) lanc({ tipo: "transferencia", venc: dt(2026, m, 25), valor: 1000, conta: "Conta corrente", destino: "Investimentos", obs: "Reserva do mês" });
}
// Despesas do ano
desp({ venc: "2026-01-20", valor: 2650, grupo: "Pessoal e lazer", cat: "Lazer e viagens", forma: "Cartão de crédito", centro: "Pessoal", obs: "Férias de janeiro" });
desp({ venc: "2026-03-31", valor: 690, grupo: "Trabalho", cat: "Anuidade do conselho de classe", forma: "Boleto", centro: "Profissional" });
{
  const gp = randomUUID();
  for (let i = 1; i <= 3; i++) desp({ venc: dt(2026, i, 25), valor: 612.4, grupo: "Impostos e taxas", cat: "IPVA", forma: "Boleto", centro: "Pessoal", pn: i, pt: 3, gp });
}
{
  const gp = randomUUID();
  for (let i = 1; i <= 10; i++) desp({ venc: dt(2026, i + 1, 15), valor: 186.5, grupo: "Impostos e taxas", cat: "IPTU", forma: "Boleto", centro: "Pessoal", pn: i, pt: 10, gp });
}
{
  const gp = randomUUID();
  for (let i = 1; i <= 10; i++) {
    const m = 8 + i - 1;
    desp({ venc: dt(2026 + Math.floor((m - 1) / 12), ((m - 1) % 12) + 1, 12), dl: "2026-08-02", valor: 489, grupo: "Trabalho", cat: "Material de escritório", forma: "Cartão de crédito", centro: "Profissional", obs: "Notebook novo", pn: i, pt: 10, gp });
  }
}
rec({ venc: "2026-12-20", valor: 2400, grupo: "Trabalho", cat: "Honorários e serviços", pessoa: CLIENTES[0], forma: "Transferência bancária", centro: "Profissional", obs: "Pacote de fim de ano" });

const CONTAS = [
  { nome: "Conta corrente", tipo: "banco", saldo: 6800, inst: "Banco Horizonte" },
  { nome: "Poupança", tipo: "banco", saldo: 9500, inst: "Banco Horizonte" },
  { nome: "Investimentos", tipo: "corretora", saldo: 32000, inst: "Corretora Aurora" },
  { nome: "Carteira", tipo: "carteira", saldo: 250, inst: null },
];
const PESSOAS = [
  ...CLIENTES.map((n) => [n, "cliente"]),
  ["Imobiliária Lar Feliz", "fornecedor"], ["Escola Pequeno Saber", "fornecedor"],
  ["Centro Comercial Aurora", "fornecedor"], ["Contabilidade Exata", "fornecedor"],
];

// Conferência do saldo da conta corrente ao fim de novembro (para não ficar negativo).
let cc = CONTAS[0].saldo;
for (const l of L) if (l.dp && l.dp <= "2026-11-30") {
  const ef = l.valor + l.juros + l.multa;
  if (l.tipo === "receita" && l.conta === "Conta corrente") cc += ef;
  if (l.tipo === "despesa" && l.conta === "Conta corrente") cc -= ef;
  if (l.tipo === "transferencia" && l.conta === "Conta corrente") cc -= ef;
}
const cnt = (t) => L.filter((l) => l.tipo === t).length;
const soma = (t) => Math.round(L.filter((l) => l.tipo === t).reduce((s, l) => s + Math.round(l.valor * 100), 0)) / 100;

const sql = `-- Login de demonstração do Sobra Vida (HOMOLOGAÇÃO). Dados 100% fictícios.
do $$
declare u uuid := '${U}'; n int; s numeric;
begin
  if current_database() is null then raise exception 'sem banco'; end if;
  if exists (select 1 from auth.users where email = '${EMAIL}') then raise exception 'O login de demonstração já existe.'; end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', '${EMAIL}',
    extensions.crypt(${q(SENHA)}, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"nome":"Maria Ribeiro"}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), u, u::text, json_build_object('sub', u::text, 'email', '${EMAIL}', 'email_verified', true)::jsonb,
    'email', now(), now(), now());

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u::text, true);
  execute 'set local role authenticated';

  insert into public.contas_financeiras (nome, tipo, saldo_inicial, data_saldo_inicial, instituicao) values
${CONTAS.map((c) => `    (${q(c.nome)}, ${q(c.tipo)}, ${c.saldo}, '2026-01-01', ${q(c.inst)})`).join(",\n")};
  insert into public.pessoas (nome, tipo) values
${PESSOAS.map(([n, t]) => `    (${q(n)}, ${q(t)})`).join(",\n")};

  insert into public.lancamentos (tipo, data_lancamento, data_vencimento, data_pagamento, valor, juros, multa,
    categoria_id, conta_id, conta_destino_id, pessoa_id, forma_pagamento_id, centro_custo_id, observacao,
    parcela_num, parcela_total, grupo_parcelas_id)
  select v.tipo, least(v.dl::date, v.dv::date), v.dv::date, v.dp::date, v.valor, v.juros, v.multa,
    c.id, cf.id, cd.id, p.id, f.id, cc.id, v.obs, v.pn, v.pt, v.gp::uuid
  from (values
${L.map((l) => `    (${q(l.tipo)}, ${q(l.dl)}, ${q(l.venc)}, ${q(l.dp)}, ${l.valor}::numeric, ${l.juros}::numeric, ${l.multa}::numeric, ${q(l.grupo)}, ${q(l.cat)}, ${q(l.conta)}, ${q(l.destino)}, ${q(l.pessoa)}, ${q(l.forma)}, ${q(l.centro)}, ${q(l.obs)}, ${l.pn ?? "null"}::int, ${l.pt ?? "null"}::int, ${q(l.gp)})`).join(",\n")}
  ) v(tipo, dl, dv, dp, valor, juros, multa, grupo, cat, conta, destino, pessoa, forma, centro, obs, pn, pt, gp)
  left join (public.categorias c join public.grupos g on g.id = c.grupo_id)
    on g.nome = v.grupo and c.nome = v.cat and g.natureza = v.tipo
  left join public.contas_financeiras cf on cf.nome = v.conta
  left join public.contas_financeiras cd on cd.nome = v.destino
  left join public.pessoas p on p.nome = v.pessoa
  left join public.formas_pagamento f on f.nome = v.forma
  left join public.centros_custo cc on cc.nome = v.centro;

  select count(*) into n from public.lancamentos where tipo = 'receita'; if n <> ${cnt("receita")} then raise exception 'receitas: %', n; end if;
  select count(*) into n from public.lancamentos where tipo = 'despesa'; if n <> ${cnt("despesa")} then raise exception 'despesas: %', n; end if;
  select count(*) into n from public.lancamentos where tipo = 'transferencia'; if n <> ${cnt("transferencia")} then raise exception 'transferencias: %', n; end if;
  select sum(valor) into s from public.lancamentos where tipo = 'despesa'; if s <> ${soma("despesa")} then raise exception 'soma despesas: %', s; end if;
  select count(*) into n from public.lancamentos where tipo <> 'transferencia' and (categoria_id is null or forma_pagamento_id is null);
  if n > 0 then raise exception 'sem categoria ou forma: %', n; end if;
  raise notice 'Demonstração criada: %', u;
end $$;
`;
const arquivo = join(tmpdir(), "sobra-vida-demo.sql");
writeFileSync(arquivo, sql, "utf8");
console.log("SQL em", arquivo);
console.log({ usuario: U, receitas: cnt("receita"), despesas: cnt("despesa"), transf: cnt("transferencia"),
  somaRec: soma("receita"), somaDes: soma("despesa"), correnteFimNov: Math.round(cc * 100) / 100 });
