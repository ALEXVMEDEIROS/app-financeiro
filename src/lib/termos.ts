// Termos de uso e Política de privacidade do Sobra Vida.
//
// Texto vindo do rascunho revisado (documento "Sobra Vida · Termos de uso e
// Política de privacidade"). Ao mudar o texto de um jeito que afete direitos,
// suba TERMOS_VERSAO: quem aceitou a versão anterior verá o pedido de aceite de
// novo no próximo acesso (ver o layout da área logada).

export const TERMOS_VERSAO = "1";

/** Data em que esta versão passa a valer (dd/mm/aaaa); preenchida na publicação oficial. */
export const TERMOS_VIGENCIA: string | null = "02/12/2026";

export const CONTATO_PRIVACIDADE = "contato@mevconsultores.com.br";

const CONTROLADOR =
  "AD VITAM CONTABILIDADE E SERVIÇOS DE ESCRITÓRIOS COMPARTILHADOS LTDA, CNPJ 39.557.326/0001-50";
const ENDERECO = "Rua José Martiniano de Alencar, 134, Cambeba, Fortaleza/CE, CEP 60.822-225";

export const TERMOS_DE_USO = `
### 1. Quem somos e o que é o Sobra Vida

O Sobra Vida (sobravida.com.br) é um aplicativo de gestão financeira pessoal, oferecido por ${CONTROLADOR}, com endereço na ${ENDERECO} ("nós"). Ele serve para registrar receitas, despesas e transferências, organizar contas e categorias, e ver relatórios como o resultado do mês e o fluxo de caixa.

Ao criar uma conta, você declara que leu e aceita estes Termos e a Política de privacidade. Se não concordar, não use o Sobra Vida.

### 2. Quem pode usar

1. Pessoas com 18 anos ou mais, capazes de assumir as obrigações destes Termos.
2. Cada conta é pessoal: um login por pessoa, com e-mail e senha ou com uma conta Google.
3. Você é responsável por manter sua senha em segredo e pelo que for feito com o seu login. Se perceber uso indevido, troque a senha e nos avise em ${CONTATO_PRIVACIDADE}.

### 3. O que o Sobra Vida faz e o que não faz

1. O Sobra Vida organiza as informações que você mesmo digita ou importa. Os números e relatórios dependem desses dados: confira os lançamentos.
2. O Sobra Vida não se conecta a bancos, não movimenta dinheiro, não faz pagamentos e não tem acesso às suas contas bancárias.
3. O Sobra Vida não é consultoria financeira, contábil, tributária ou de investimentos. Nada no app é recomendação de compra ou venda de ativos. Decisões financeiras e obrigações fiscais continuam sendo suas; para elas, procure um profissional habilitado.

### 4. Seus dados e o seu conteúdo

1. Os dados que você registra são seus. Você pode baixar uma cópia completa a qualquer momento, em Configurações › Meus dados, e pedir a exclusão da conta (cláusula 8).
2. Você nos autoriza a guardar e processar esses dados só para prestar o serviço, como descrito na Política de privacidade.
3. Se você cadastrar dados de outras pessoas (por exemplo, nome, CPF/CNPJ e endereço de clientes e fornecedores), você é responsável por ter uma base legal para isso e por informar essas pessoas quando a lei exigir. Nesses casos, tratamos esses dados apenas conforme as suas instruções, para que você use o app.

### 5. Uso permitido

Você se compromete a não:

- usar o Sobra Vida para atividades ilegais, inclusive para ocultar a origem de recursos;
- tentar acessar dados de outros usuários, burlar a segurança ou sobrecarregar o serviço;
- copiar, revender ou explorar comercialmente o app, seu código, sua marca ou seu conteúdo sem autorização.

Podemos suspender ou encerrar contas que descumpram estes Termos, avisando por e-mail sempre que possível.

### 6. Preço

1. Durante o período de testes (beta), o Sobra Vida é gratuito.
2. Se passarmos a cobrar, avisaremos por e-mail e no app com pelo menos 30 dias de antecedência, com os preços e as condições. Ninguém será cobrado sem aceitar o plano pago. Quem não quiser continuar poderá baixar os dados e excluir a conta.

### 7. Disponibilidade e mudanças no serviço

1. Fazemos o possível para manter o Sobra Vida no ar e seus dados seguros, mas o serviço pode ficar fora do ar para manutenção ou por falhas de fornecedores. Durante o beta, funções podem mudar, ser corrigidas ou deixar de existir.
2. Recomendamos baixar uma cópia dos seus dados de tempos em tempos.

### 8. Exclusão da conta

1. Você pode pedir a exclusão a qualquer momento, em Configurações › Meus dados › Excluir minha conta.
2. A conta fica bloqueada na hora e é apagada de vez 30 dias depois do pedido, com todos os dados. Até lá, você pode entrar e cancelar a exclusão. Enviamos um e-mail confirmando o pedido.
3. Depois da exclusão definitiva, os dados não podem ser recuperados. Cópias de segurança são apagadas no prazo da Política de privacidade.

### 9. Responsabilidade

1. O Sobra Vida é oferecido como está. Não respondemos por decisões tomadas com base nos relatórios, nem por erros em dados digitados ou importados por você.
2. Respondemos pelos danos que causarmos diretamente, nos limites da lei. Nada nestes Termos afasta os direitos do consumidor previstos no Código de Defesa do Consumidor.

### 10. Mudanças nestes Termos

Quando mudarmos estes Termos, avisaremos por e-mail e no app antes de a nova versão valer. Mudanças que afetem seus direitos pedirão um novo aceite. A versão e a data ficam no topo deste texto.

### 11. Lei e foro

Estes Termos seguem a lei brasileira. Fica eleito o foro do domicílio do usuário consumidor; nos demais casos, o foro de Fortaleza/CE.

### 12. Contato

Dúvidas sobre estes Termos: ${CONTATO_PRIVACIDADE}.
`;

export const POLITICA_DE_PRIVACIDADE = `
Esta política explica quais dados pessoais o Sobra Vida trata, para quê, com quem compartilha, por quanto tempo guarda e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).

### 1. Quem é o controlador

${CONTROLADOR}, ${ENDERECO}. Canal para assuntos de privacidade: ${CONTATO_PRIVACIDADE}.

### 2. Quais dados tratamos e por quê

| Dado | De onde vem | Para quê | Base legal (LGPD, art. 7º) |
| --- | --- | --- | --- |
| Nome e e-mail | Cadastro, ou sua conta Google | Criar e identificar sua conta, enviar e-mails de confirmação, troca de senha e avisos da conta | Execução de contrato (V) |
| Senha | Cadastro | Entrar no app. Guardada só em forma cifrada (hash): ninguém consegue lê-la | Execução de contrato (V) |
| Foto do perfil Google (endereço da imagem) | Login com Google | Recebida do Google; o app não a usa nem exibe | Execução de contrato (V) |
| Dados financeiros que você registra: lançamentos, valores, datas, contas, bancos, agência e número da conta (opcionais), categorias, observações | Você | Mostrar seus lançamentos, saldos e relatórios | Execução de contrato (V) |
| Dados de clientes e fornecedores que você cadastra: nome, CPF/CNPJ, contato e endereço (opcionais) | Você | Ligar lançamentos a quem pagou ou recebeu | Ver item 9 |
| Arquivos importados (CSV) | Você | Gravar os lançamentos do arquivo. Guardamos só o nome do arquivo, a quantidade de linhas e um código de verificação (SHA-256); o conteúdo do arquivo não é guardado | Execução de contrato (V) |
| Registros técnicos: endereço IP, navegador, data e hora de acesso | Seu navegador | Segurança, prevenção de fraude e cumprimento do Marco Civil da Internet | Obrigação legal (II) e legítimo interesse (IX) |
| Datas de aceite dos termos, de pedido de exclusão e de exclusão | O app | Comprovar o aceite e o atendimento dos seus pedidos | Obrigação legal (II) |

Não pedimos dados sensíveis (art. 5º, II). Não acessamos suas contas bancárias, não vendemos dados, não exibimos anúncios e não usamos seus dados para publicidade ou para criar perfis de consumo.

### 3. Com quem compartilhamos

Só com os fornecedores necessários para o app funcionar, que tratam os dados em nosso nome e seguindo nossas instruções:

| Fornecedor | O que faz | Dados que recebe | Onde |
| --- | --- | --- | --- |
| Supabase | Banco de dados e login | Todos os dados da conta | Servidores em São Paulo (Brasil) |
| Vercel | Hospedagem do site e do app | Os dados exibidos nas telas, ao passar pelo servidor, e registros técnicos de acesso | Funções do app em São Paulo (Brasil); empresa nos Estados Unidos, com rede mundial |
| Resend | Envio de e-mails | Seu e-mail e o texto da mensagem | Envio pela região de São Paulo; empresa nos Estados Unidos |
| Google | Login com Google, só se você escolher | O Google informa ao app seu nome, e-mail e foto; o app não envia seus dados financeiros ao Google | Estados Unidos e outros países |

Também podemos fornecer dados quando a lei ou uma ordem judicial exigir.

### 4. Transferência internacional

O banco de dados e as funções do app que leem e gravam nele ficam no Brasil (São Paulo). Alguns fornecedores (Vercel e Resend) são empresas estrangeiras e podem tratar parte dos dados fora do país, como os registros técnicos de acesso e o seu e-mail quando enviamos mensagens. Essa transferência é necessária para prestar o serviço que você pediu ao criar a conta e se apoia no art. 33, IX, combinado com o art. 7º, V, da LGPD (execução de contrato do qual você é parte). Escolhemos fornecedores que adotam medidas de segurança e confidencialidade, e enviamos a eles só o necessário. No login com Google, você fornece seus dados diretamente ao Google, que os trata conforme a política de privacidade dele.

### 5. Por quanto tempo guardamos

| Dado | Prazo |
| --- | --- |
| Dados da conta e dados financeiros | Enquanto a conta existir |
| Depois de um pedido de exclusão | A conta fica bloqueada por 30 dias, para você poder desistir, e então é apagada de vez com todos os dados |
| Cópias de segurança | Até [30] dias depois da exclusão, quando são substituídas por cópias novas |
| Registro da exclusão | Só um código interno da conta e as datas do pedido e da exclusão, sem nome nem e-mail, para comprovar o atendimento do pedido |
| Registros de acesso | [6 meses], conforme o art. 15 do Marco Civil da Internet |

### 6. Como protegemos

- Conexão sempre cifrada (HTTPS).
- Cada conta só acessa os próprios dados: a regra fica no banco de dados (proteção por usuário, ou row level security), não só nas telas.
- Senhas guardadas só em forma cifrada.
- O acesso administrativo ao banco é restrito à AD VITAM CONTABILIDADE E SERVIÇOS DE ESCRITÓRIOS COMPARTILHADOS LTDA e usado apenas para manutenção, suporte pedido por você e segurança.

Nenhum sistema é 100% seguro. Se houver um incidente de segurança que possa trazer risco ou dano relevante, avisaremos você e a ANPD, como manda a lei.

### 7. Seus direitos

Pela LGPD (art. 18), você pode, a qualquer momento:

| Direito | Como fazer |
| --- | --- |
| Confirmar que tratamos seus dados e acessá-los | Configurações › Meus dados › Baixar meus dados (arquivo .zip com planilhas de tudo) |
| Corrigir dados | Direto no app, ou pelo canal de contato |
| Portabilidade | O mesmo arquivo .zip, em formato aberto (CSV). Os lançamentos vêm no formato de importação e podem ser levados a outro serviço |
| Exclusão | Configurações › Meus dados › Excluir minha conta |
| Saber com quem compartilhamos | Item 3 desta política |
| Revogar o consentimento, quando ele for a base, e se opor a um tratamento | Pelo canal de contato |

Respondemos pelo canal de contato em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD, gov.br/anpd).

### 8. Cookies

O Sobra Vida usa só cookies essenciais, que mantêm você conectado depois de entrar. Não usamos cookies de publicidade nem de análise de navegação.

### 9. Dados de outras pessoas que você cadastra

Ao cadastrar clientes ou fornecedores, você decide quais dados registrar e para quê. Nesses casos, você é o controlador desses dados, e o Sobra Vida atua como operador: guarda e exibe as informações só para você usar o app. Cadastre apenas o necessário e atenda os pedidos dessas pessoas sobre os dados delas.

### 10. Menores de idade

O Sobra Vida não é destinado a menores de 18 anos e não coleta dados deles de propósito.

### 11. Mudanças nesta política

Quando esta política mudar, avisaremos por e-mail e no app antes de a nova versão valer. A versão e a data ficam no topo deste texto.

### 12. Contato

Assuntos de privacidade e pedidos sobre seus dados: ${CONTATO_PRIVACIDADE}.
`;
