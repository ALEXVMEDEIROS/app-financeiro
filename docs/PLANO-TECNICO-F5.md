# Plano técnico da F5: Pronto para o beta

Sobra Vida · escrito em 30/11/2026 · fontes: documento de produto, notas da fase (F5 e Decisões) e o que as fases F1 a F4 deixaram pronto.

## Objetivo e critério de pronto

A F5 prepara o Sobra Vida para receber pessoas de fora. Até aqui o app tem um dono só, que conhece cada tela. No beta, 10 a 20 testadores vão chegar sem ninguém para explicar.

**Pronto quando:** 10 a 20 testadores conseguem se cadastrar sozinhos, entender o primeiro passo e trazer os próprios dados. Também precisam estar no ar os termos de uso, a política de privacidade, a exportação dos dados e a exclusão da conta.

Estimativa do plano de execução: 25 horas, prevista de 19/04 a 23/05/2027. O marco é o **beta gratuito em 24/05/2027**. Pode começar já, porque a F4 terminou em 30/11/2026.

## Ponto de partida

- **Já pronto:** cadastro, confirmação de e-mail, login e recuperação de senha; lançamentos, contas, pessoas, plano de contas, painel e relatórios; proteção por usuário em todas as tabelas; cópia do banco (`npm run copia-banco`).
- **Falta para o beta:**
  - a página inicial ainda é a de diagnóstico ("banco conectado");
  - não há boas-vindas;
  - os e-mails são os padrões do Supabase, em inglês, enviados pelo servidor dele (limite de poucos e-mails por hora);
  - não há termos, exportação nem exclusão de conta;
  - toda mudança vai direto para o site em que já estão os dados reais do dono.

## Ordem das entregas

A **homologação vem primeiro**. Desde a F4 o site tem dados reais, e o resto da F5 mexe em login, e-mails e exclusão de conta. Tudo isso deve ser testado num ambiente separado antes de chegar ao site oficial.

| Bloco | Entrega | Por quê nessa ordem |
| --- | --- | --- |
| 1. Homologação | Segundo projeto no Supabase (gratuito) e site de teste na Vercel, ligado a um ramo `homologacao` do GitHub; endereço `homologacao.sobravida.com.br` | Testar as mudanças seguintes sem risco para os dados reais |
| 2. E-mails próprios | Envio pelo domínio (`nao-responda@sobravida.com.br`) por um serviço de e-mail; modelos em português (confirmação, recuperação de senha, troca de e-mail) | O Supabase só deixa editar os modelos com envio próprio, e o envio padrão tem limite baixo para o beta |
| 3. Página de apresentação | `sobravida.com.br` passa a explicar o app (o que faz, para quem, telas, "beta gratuito", botão Criar conta); o diagnóstico sai da página inicial | É a porta de entrada dos testadores |
| 4. Boas-vindas | Na primeira entrada: 3 passos guiados (criar a primeira conta com o saldo, conhecer o plano de contas, fazer o primeiro lançamento) e um painel vazio que diz o que fazer | Quem chega sozinho precisa saber o primeiro passo |
| 5. Importação por CSV | Tela "Importar lançamentos" com modelo para baixar, prévia com erros linha a linha, gravação em lote e "desfazer importação"; "Exportar CSV" no Resultado do ano. O desenho está no `PLANO-TECNICO-F4.md` | Os testadores vão querer trazer as planilhas deles |
| 6. Login com Google | Botão "Entrar com Google" no cadastro e no login | Menos atrito no cadastro |
| 7. Seus dados (LGPD) | "Exportar meus dados" (todas as tabelas num arquivo) e "Excluir minha conta" (confirmação digitando o e-mail, oferecendo antes a exportação) | Direitos do titular na LGPD, antes de receber dados de terceiros |
| 8. Termos e privacidade | Páginas `/termos` e `/privacidade`; aceite no cadastro, com data guardada | Exigência para abrir a outras pessoas |
| 9. Revisão de segurança | Alertas do Supabase, proteção por usuário revista com 2 logins, cabeçalhos de segurança, limite de tentativas no login, dependências, chaves fora do código | Antes de entrarem dados de terceiros |
| 10. Ensaio do beta | 1 ou 2 testadores próximos fazem o caminho sozinhos (cadastro → boas-vindas → importação), em homologação e depois no site | Confirma o critério de pronto antes do convite geral |

## Telas novas

| Endereço | Tela |
| --- | --- |
| `/` | Página de apresentação (pública) |
| `/boas-vindas` | Primeiros passos, mostrada na primeira entrada |
| `/configuracoes/importar` | Importar lançamentos (CSV) |
| `/configuracoes/meus-dados` | Exportar meus dados e excluir minha conta |
| `/termos` e `/privacidade` | Termos de uso e política de privacidade (públicas) |
| `/diagnostico` | O diagnóstico de conexão que hoje está na página inicial (só para o dono) |

## Decisões técnicas

| Tema | Decisão | Por quê |
| --- | --- | --- |
| Homologação | Projeto Supabase separado (o plano gratuito permite 2) e site de teste na Vercel pelo ramo `homologacao`; o ramo `main` continua publicando o site oficial | Banco e site separados: um erro no teste não toca os dados reais |
| Migrações | Toda mudança no banco vai primeiro para homologação (`db push` no projeto de teste) e só depois para o oficial | Mesmo caminho para o código e para o banco |
| E-mail | Resend (plano gratuito: 3.000 e-mails por mês e 100 por dia), com os registros de verificação no registro.br; o Supabase envia por ele (SMTP próprio) | Gratuito na escala do beta, entrega confiável com o domínio verificado |
| Boas-vindas | Guardar `boas_vindas_em` no perfil; o painel leva à tela de boas-vindas enquanto ela estiver vazia | Aparece só uma vez e pode ser refeita pelo menu |
| Excluir conta | Em dois tempos (decisão do dono). (1) O pedido grava `exclusao_pedida_em` no perfil; com essa data preenchida, o app mostra só a tela "Sua conta será excluída em X dias", com o botão "Cancelar exclusão", e envia um e-mail de aviso. (2) Uma tarefa diária no próprio banco (`pg_cron`, disponível no plano gratuito) apaga os usuários com pedido de mais de 30 dias, e o banco apaga em cascata todos os dados deles | Prazo para desistir; nenhum resto fica no banco depois; a exclusão não depende de chave secreta no site |
| Exportar dados | Um arquivo `.zip` com um CSV por tabela (contas, lançamentos, pessoas, plano de contas, bens) | Formato que abre no Excel; atende a portabilidade da LGPD |
| Termos | Texto-base escrito pelo Claude a partir do que o app faz de verdade (dados guardados, onde ficam, por quanto tempo), para o advogado revisar; versão e data do aceite guardadas no perfil | Advogado revisa em vez de começar do zero; o aceite fica comprovado |
| Login com Google | Provedor Google do Supabase; o dono cria o projeto e a credencial no Google Cloud (escopos só de nome e e-mail, sem revisão do Google) | Gratuito; os escopos básicos não exigem verificação |
| Limites | Limite de tentativas do Supabase no login e no cadastro; 5.000 linhas por importação | Evitar abuso no beta aberto |

## Mudanças no banco

- `perfis`: colunas `boas_vindas_em`, `termos_versao`, `termos_aceitos_em` e `exclusao_pedida_em`.
- Função de exclusão definitiva (só a tarefa diária pode executar) e agendamento diário no `pg_cron`.
- `lancamentos`: coluna `importacao_id` e tabela `importacoes` (como no plano da F4).
- Função de exportação dos dados do próprio usuário, com a proteção por usuário de sempre.
- Nada muda nas funções de relatório.

## Sessões da F5

| # | Sessão | Entrega |
| --- | --- | --- |
| 1 | Plano técnico | Este documento |
| 2 | Homologação (1) | Projeto Supabase de teste com todas as migrações; ramo `homologacao` |
| 3 | Homologação (2) | Site de teste na Vercel e endereço `homologacao.sobravida.com.br`; login de teste lá |
| 4 | E-mail (1) | Conta no serviço de e-mail, domínio verificado no registro.br, SMTP no Supabase de teste |
| 5 | E-mail (2) | Modelos em português (confirmação, senha, troca de e-mail); depois no Supabase oficial |
| 6 | Apresentação (1) | Página inicial: o que é, para quem, principais telas, beta gratuito |
| 7 | Apresentação (2) | Imagens das telas com dados fictícios, celular, SEO básico; diagnóstico vai para `/diagnostico` |
| 8 | Boas-vindas (1) | Tela de primeiros passos e coluna no perfil |
| 9 | Boas-vindas (2) | Painel vazio que orienta, revisão dos textos de ajuda para quem chega sozinho |
| 10 | Importação (1) | `importacao.ts` com testes; modelo CSV para baixar |
| 11 | Importação (2) | Tela com envio e prévia, erros linha a linha |
| 12 | Importação (3) | Gravação em lote, histórico e desfazer (tabela `importacoes`) |
| 13 | Exportar CSV | Botão no Resultado do ano |
| 14 | Login com Google | Credencial no Google Cloud (dono) e botão no cadastro e no login |
| 15 | Meus dados (1) | Exportar meus dados (.zip com CSVs) |
| 16 | Meus dados (2) | Pedido de exclusão: conta bloqueada, tela "será excluída em X dias", cancelar exclusão, e-mail de aviso |
| 17 | Meus dados (3) | Exclusão definitiva depois de 30 dias (tarefa diária no banco), testada em homologação com um login descartável e a data adiantada |
| 18 | Termos (1) | Texto-base dos termos e da privacidade para o advogado |
| 19 | Termos (2) | Páginas, aceite no cadastro, versão guardada |
| 20 | Segurança (1) | Alertas do Supabase, proteção por usuário com 2 logins, chaves |
| 21 | Segurança (2) | Cabeçalhos, limites de tentativa, dependências |
| 22 | Ensaio do beta | 1 ou 2 testadores fazem o caminho sozinho; ajustes |
| 23 | Revisão da F5 | Conferir o critério de pronto e preparar o convite do beta |
| 24 | Folga | Ajustes do ensaio ou da revisão do advogado |

São 23 sessões e 1 de folga, dentro das 25 horas previstas (a exclusão com prazo de 30 dias usou uma das folgas).

## Decisões do usuário (30/11/2026)

1. **Serviço de e-mail:** Resend. A conta é criada pelo dono.
2. **Login com Google:** entra no beta. O dono cria a credencial no Google Cloud, com passo a passo.
3. **Termos e privacidade:** o Claude escreve o texto-base, e o advogado do dono revisa (nome e prazo a combinar).
4. **Excluir conta:** **com 30 dias para desistir.** No pedido, a conta fica bloqueada. Se a pessoa entrar de novo nesse prazo, vê "Sua conta será excluída em X dias" e pode cancelar; tudo volta como estava. Passados 30 dias, tudo é apagado de vez. A exportação dos dados é oferecida antes do pedido.
5. **Página de apresentação:** só "gratuito durante o beta", sem preço futuro.
6. **Nome em inglês:** fica para antes da F7, sem troca na F5.

## Pontos de atenção

- **Vercel Hobby:** o plano gratuito é para uso não comercial. Serve para o beta gratuito; na F7 (venda), passar para o plano pago.
- **Proteção contra senhas vazadas:** só no plano pago do Supabase, na F7. A cópia diária automática também é do plano pago; até lá, `npm run copia-banco` uma vez por semana.
- **Dados de terceiros:** a partir do beta o banco guarda dados de outras pessoas. Nada de dado real em conversas, notas ou GitHub. Os testes continuam com rollback e com a sua autorização a cada vez.
- **Dados de demonstração:** as imagens da página de apresentação usam o login de teste (dados fictícios), nunca o login real.
- **Homologação também tem dados fictícios:** o banco de teste nunca recebe cópia dos dados reais.
