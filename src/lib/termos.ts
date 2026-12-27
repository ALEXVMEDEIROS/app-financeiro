// Termos de uso e Política de privacidade do Sobra Vida.
//
// Versão 2: texto revisado pela IA jurídica do usuário (03/12/2026), conferido
// com o que o app faz de fato. Versão 3 (04/12/2026): registros de acesso guardados
// por 6 meses (Marco Civil, art. 15), inclusive depois da exclusão da conta. Versão 4 (07/12/2026): canal de
// atendimento e de privacidade passa a ser contato@sobravida.com.br. Versão 5 (preparada em 27/12/2026, aguarda
// revisão jurídica): novidades e ofertas por e-mail, só com autorização opcional. Ao mudar o texto de um jeito que afete direitos,
// suba TERMOS_VERSAO: quem aceitou a versão anterior verá o pedido de aceite de
// novo no próximo acesso (ver o layout da área logada).

import { CONTATO } from "./contato";

export const TERMOS_VERSAO = "5";

/** Data em que esta versão passa a valer (dd/mm/aaaa); preenchida na publicação oficial. */
export const TERMOS_VIGENCIA: string | null = null;

export const CONTATO_PRIVACIDADE = CONTATO;

const EMPRESA = "AD VITAM CONTABILIDADE E SERVIÇOS DE ESCRITÓRIOS COMPARTILHADOS LTDA";
const CNPJ = "39.557.326/0001-50";
const ENDERECO = "Rua José Martiniano de Alencar, 134, Cambeba, Fortaleza/CE, CEP 60.822-225";

export const TERMOS_DE_USO = `
### 1. Quem somos e o que é o Sobra Vida

O Sobra Vida (sobravida.com.br) é um aplicativo web de gestão financeira pessoal e profissional, desenvolvido e mantido por ${EMPRESA}, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${CNPJ}, com sede na ${ENDERECO}.

O aplicativo oferece ferramentas para você lançar receitas, despesas e transferências, categorizar transações, organizar contas e ver relatórios como o fluxo de caixa e o resultado do mês e do ano.

Ao criar uma conta ou usar o Sobra Vida, você concorda de forma livre e informada com estes Termos de uso e com a nossa Política de privacidade. Se você não concordar com alguma condição, não use a plataforma.

### 2. Condições de acesso e conta

1. Idade mínima: o Sobra Vida é destinado exclusivamente a pessoas com 18 anos ou mais e plenamente capazes segundo a lei civil brasileira.
2. Titularidade: cada conta é pessoal e intransferível. O acesso é feito com e-mail e senha cadastrados ou pela sua conta Google.
3. Segurança das credenciais: você é responsável por manter sua senha em sigilo e pelas atividades feitas na sua conta. Se suspeitar de acesso não autorizado, troque a senha imediatamente e avise pelo e-mail ${CONTATO_PRIVACIDADE}.

### 3. O que o Sobra Vida faz e o que não faz

1. Alimentação dos dados: o Sobra Vida organiza exclusivamente os dados que você digita ou importa por arquivos CSV. A exatidão dos relatórios depende diretamente das informações fornecidas por você.
2. Sem conexão bancária: o Sobra Vida não se conecta a instituições financeiras, não participa do Open Finance, não lê extratos por integração bancária e não faz movimentações, transferências, saques, pagamentos ou qualquer operação com dinheiro.
3. Sem consultoria ou recomendação: o Sobra Vida é um software de organização e controle. Ele não presta consultoria contábil, tributária, jurídica, financeira ou de investimentos, nem recomenda compra ou venda de ativos no mercado financeiro. Decisões patrimoniais e recolhimentos de tributos são de sua exclusiva responsabilidade.

### 4. Titularidade dos dados e conteúdo inserido

1. Seus dados pertencem a você: todas as informações financeiras que você registra continuam sendo suas.
2. Licença operacional: você nos autoriza apenas a armazenar, processar e exibir esses dados com a finalidade estrita de prestar o serviço.
3. Portabilidade e exportação: você pode baixar a qualquer momento uma cópia completa dos seus registros em formato aberto (arquivo .zip com planilhas CSV), em Configurações › Meus dados.
4. Dados de terceiros: ao cadastrar dados de clientes ou fornecedores (como nome, CPF ou CNPJ e contato), você atua como controlador desses dados para todos os efeitos da Lei Geral de Proteção de Dados (LGPD). Você declara ter base legal válida para tratar essas informações e responde perante os titulares e os órgãos competentes. Nesse caso, o Sobra Vida atua apenas como operador, tratando as informações conforme as suas instruções.

### 5. Regras de conduta e uso permitido

Ao usar o Sobra Vida, você se compromete a:

- não usar o aplicativo para práticas ilícitas, fraudulentas, de lavagem de dinheiro ou de ocultação de patrimônio;
- não tentar violar a segurança, acessar contas de outros usuários, explorar vulnerabilidades ou sobrecarregar a infraestrutura;
- não copiar, descompilar, fazer engenharia reversa, sublicenciar, comercializar ou explorar o código, a marca, o layout ou os elementos da plataforma sem nossa autorização prévia por escrito.

A violação destas regras pode levar à suspensão cautelar ou ao cancelamento da conta, com aviso prévio ao e-mail cadastrado, salvo em situações de urgência técnica, risco à segurança dos demais usuários ou ordem judicial.

### 6. Preço, fase de testes e contratações futuras

1. Fase beta: durante o período de testes (beta), o acesso ao Sobra Vida é gratuito para os usuários convidados.
2. Planos pagos futuros: a passagem para um modelo de assinatura paga será comunicada com pelo menos 30 dias de antecedência, por e-mail e no aplicativo, com valores, periodicidade e formas de pagamento.
3. Sem cobrança automática: nenhuma cobrança será feita sem o seu consentimento prévio e a contratação expressa. Se não quiser aderir a um plano pago, você poderá exportar seus dados e pedir a exclusão da conta sem nenhuma penalidade.
4. Direito de arrependimento: nas contratações de planos pagos feitas pela internet, você poderá desistir em até 7 dias da contratação ou do primeiro pagamento, com reembolso integral dos valores pagos, conforme o art. 49 do Código de Defesa do Consumidor.

### 7. Disponibilidade e atualizações da plataforma

1. Níveis de serviço: empregamos esforços técnicos razoáveis e boas práticas de segurança para manter a plataforma estável e acessível. Ainda assim, podem ocorrer interrupções temporárias para manutenção, atualizações ou por instabilidade em serviços essenciais de infraestrutura e telecomunicações.
2. Evolução contínua: por ser um produto em constante aprimoramento, funções podem ser ajustadas, corrigidas ou descontinuadas, sempre preservado o seu direito de exportar antes os dados armazenados.
3. Cópias suas: recomendamos que você exporte e guarde periodicamente uma cópia dos seus lançamentos.

### 8. Encerramento e exclusão da conta

1. Pedido do usuário: você pode pedir a exclusão definitiva da conta a qualquer momento, pelo aplicativo, em Configurações › Meus dados › Excluir minha conta.
2. Bloqueio imediato e prazo para desistir: ao confirmar o pedido, a conta e os acessos são bloqueados na hora. Durante 30 dias, você pode desistir e reativar a conta.
3. Exclusão definitiva: no 30º dia após o pedido, sem desistência, todos os seus dados pessoais, lançamentos e registros são apagados de forma permanente da base de dados, com a única exceção do item 4.
4. O que fica guardado depois da exclusão, só pelo tempo exigido: (a) um registro técnico com o código interno da conta e as datas do pedido e da exclusão, sem nome nem e-mail, para comprovar o atendimento do pedido; e (b) os registros de acesso ao aplicativo (código interno da conta, endereço IP, data e hora), que a lei obriga a guardar em sigilo por 6 meses (art. 15 do Marco Civil da Internet) e que são apagados automaticamente quando cada registro completa 6 meses.

### 9. Responsabilidade e garantias

1. Limites do serviço: o Sobra Vida não responde por perdas, lucros cessantes ou danos indiretos decorrentes de decisões gerenciais, fiscais ou financeiras tomadas com base nos relatórios, cuja exatidão depende dos dados inseridos por você.
2. Responsabilidade legal: respondemos por vícios e falhas na prestação do serviço nos termos do Código de Defesa do Consumidor (Lei nº 8.078/1990) e do Marco Civil da Internet (Lei nº 12.965/2014), sem renúncia ou exclusão de direitos assegurados por lei aos consumidores.

### 10. Alterações destes Termos

Estes Termos podem ser atualizados para refletir a evolução do aplicativo ou exigências legais. Quando houver alteração que modifique direitos ou obrigações, você será avisado por e-mail e no aplicativo antes de a nova versão valer, e pediremos o seu novo aceite. A versão e a data ficam no topo deste texto.

### 11. Lei aplicável e foro

Estes Termos seguem as leis da República Federativa do Brasil. Para resolver conflitos sobre o uso da plataforma, fica eleito o foro do domicílio do usuário consumidor. Se o usuário não for consumidor nos termos da lei, fica eleito o foro da Comarca de Fortaleza, Estado do Ceará.

### 12. Canal de atendimento

Para dúvidas, sugestões ou suporte sobre estes Termos de uso, escreva para ${CONTATO_PRIVACIDADE}.
`;

export const POLITICA_DE_PRIVACIDADE = `
### 1. Quem somos e como falar conosco

Esta Política de privacidade descreve como tratamos dados pessoais no Sobra Vida (sobravida.com.br), conforme a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018, LGPD), o Marco Civil da Internet (Lei nº 12.965/2014) e as normas relacionadas.

O controlador dos seus dados pessoais é ${EMPRESA}, inscrita no CNPJ sob o nº ${CNPJ}, com sede na ${ENDERECO}.

Para exercer seus direitos, tirar dúvidas sobre privacidade ou enviar pedidos, use o canal de atendimento à privacidade: ${CONTATO_PRIVACIDADE}.

A empresa se enquadra como agente de tratamento de pequeno porte, nos termos da Resolução CD/ANPD nº 2/2022, e mantém canal direto de atendimento aos titulares em vez de nomear formalmente um encarregado pelo tratamento de dados pessoais (DPO).

### 2. Dados pessoais tratados, finalidades e bases legais

Tratamos apenas os dados estritamente necessários para o cadastro, para as funções de gestão financeira e para a segurança da plataforma:

| Dado | Origem | Para quê | Base legal (LGPD) |
| --- | --- | --- | --- |
| Nome e e-mail | Cadastro do usuário ou conta Google | Criar a conta, autenticar o acesso, enviar avisos da conta, mensagens de suporte e notificações legais | Execução de contrato (art. 7º, V) |
| Nome e e-mail, só se você autorizar | Caixa opcional no cadastro, no aceite dos termos ou em Configurações › Novidades e ofertas | Enviar por e-mail novidades e ofertas do Sobra Vida | Consentimento (art. 7º, I) |
| Senha | Cadastro do usuário | Autenticação segura. A senha é guardada apenas como resumo criptográfico irreversível (hash) | Execução de contrato (art. 7º, V) |
| Endereço da imagem de perfil (Google) | Login com Google | Enviado pelo Google no login; o Sobra Vida não usa nem exibe a imagem | Execução de contrato (art. 7º, V) |
| Registros financeiros (lançamentos, valores, datas, contas, bancos, categorias e observações) | Informados pelo usuário | Organizar o histórico financeiro, calcular saldos e montar relatórios | Execução de contrato (art. 7º, V) |
| Dados de clientes e fornecedores do usuário (nome, CPF ou CNPJ e contato) | Informados pelo usuário, se quiser | Identificar quem pagou ou recebeu em cada lançamento do próprio usuário | Operador, conforme instruções do usuário (art. 39) |
| Dados de arquivos importados (CSV) | Arquivo enviado pelo usuário | Guardar o nome do arquivo, a quantidade de linhas e um código SHA-256 para controle da importação. O conteúdo do arquivo não é guardado | Execução de contrato (art. 7º, V) |
| Resumo criptográfico (SHA-256) do IP e do e-mail + IP | Tentativas de entrar, cadastrar e recuperar senha | Impedir ataques de força bruta e tentativas automatizadas, limitando o número de tentativas. O IP e o e-mail em si não são guardados; o resumo é apagado em 1 dia | Legítimo interesse e segurança (art. 7º, IX, e art. 6º, VII) |
| Registros de acesso ao aplicativo (código interno da conta, endereço IP, data e hora; no máximo um por dia e por endereço IP) | Servidor do aplicativo, quando você usa o Sobra Vida logado | Cumprir o art. 15 do Marco Civil da Internet, que obriga a guardar esses registros em sigilo por 6 meses, e atender ordens judiciais. Não registramos as páginas visitadas nem o que você faz no aplicativo, e ninguém consulta esses registros no dia a dia | Cumprimento de obrigação legal (art. 7º, II) |
| Registros técnicos de conexão dos fornecedores (endereço IP, data e hora) | Navegador do usuário | Segurança e identificação de falhas na infraestrutura | Legítimo interesse (art. 7º, IX) |
| Datas em que você autorizou e retirou a autorização para novidades e ofertas | O próprio aplicativo | Comprovar a sua escolha e respeitá-la | Obrigação legal e exercício regular de direitos (art. 7º, II e VI) |
| Versão e data do aceite dos termos; datas do pedido de exclusão e da exclusão | O próprio aplicativo | Comprovar o aceite dos termos e o atendimento dos pedidos de exclusão | Obrigação legal e exercício regular de direitos (art. 7º, II e VI) |

Não coletamos dados pessoais sensíveis (art. 5º, II, da LGPD). Não vendemos dados, não exibimos anúncios e não criamos perfis de comportamento para marketing.

Novidades e ofertas por e-mail são opcionais. Só enviamos se você autorizar, e a sua escolha não muda nada no uso do aplicativo. Não usamos os seus registros financeiros para escolher ofertas e não repassamos o seu e-mail para empresas fazerem publicidade. Você pode retirar a autorização a qualquer momento, em Configurações › Novidades e ofertas ou pelo link que acompanha cada mensagem desse tipo. Os avisos da conta continuam sendo enviados.

### 3. Compartilhamento com fornecedores de infraestrutura

Não comercializamos dados pessoais. O compartilhamento ocorre só com os fornecedores de tecnologia essenciais para o aplicativo funcionar com segurança, que atuam como operadores, seguindo nossas instruções e regras de confidencialidade:

| Fornecedor | Função | Dados acessados | Localização |
| --- | --- | --- | --- |
| Supabase | Banco de dados e login | Dados cadastrais e financeiros da conta | Servidores em São Paulo (Brasil) |
| Vercel | Hospedagem do aplicativo e funções de servidor | Dados das telas, ao passar pelo servidor, e registros técnicos de acesso | Funções em São Paulo (Brasil); empresa nos Estados Unidos |
| Resend | Envio de e-mails da conta (confirmação, troca de senha e avisos) e, se você autorizar, de novidades e ofertas | E-mail e conteúdo da mensagem | Envio pela região de São Paulo (Brasil); empresa nos Estados Unidos |
| Google | Login com Google, só se você escolher | Nome, e-mail, imagem de perfil e identificador da conta Google | Estados Unidos e outros países |

Os dados também podem ser compartilhados com autoridades públicas ou com o Poder Judiciário quando houver ordem judicial ou obrigação legal.

### 4. Transferência internacional de dados

O banco de dados e as funções que leem e gravam nele ficam no Brasil (São Paulo).

Alguns fornecedores (Vercel e Resend) têm sede nos Estados Unidos e podem tratar dados técnicos ou mensagens em suas redes fora do país. Essas transferências se limitam ao mínimo necessário para prestar o serviço que você contratou e se apoiam no art. 33, IX, da LGPD (transferência necessária para a execução de contrato do qual o titular é parte), com criptografia na transmissão e no armazenamento.

No login com Google, a autenticação acontece diretamente nos servidores do Google, conforme os termos de uso e a política de privacidade dele.

### 5. Por quanto tempo guardamos

| Dado | Prazo | Motivo |
| --- | --- | --- |
| Dados cadastrais e lançamentos financeiros | Enquanto a conta existir | Prestação do serviço |
| Conta com pedido de exclusão | 30 dias a contar do pedido, bloqueada | Permitir que você desista e reative a conta |
| Exclusão definitiva | No 30º dia após o pedido | Eliminação automática e irreversível da base de dados |
| Cópias de segurança | Até 30 dias após cada cópia ser feita | Recuperação em caso de falha; depois são apagadas |
| Resumos SHA-256 de segurança | 1 dia após a tentativa | Prevenção de ataques e limite de tentativas |
| Versão e data do aceite dos termos | Enquanto a conta existir | Comprovar o aceite |
| Datas da autorização para novidades e ofertas e da retirada | Enquanto a conta existir | Comprovar a sua escolha |
| Registro da exclusão (código interno da conta e datas do pedido e da exclusão, sem nome nem e-mail) | Guardado após a exclusão | Comprovar o atendimento do pedido |
| Registros de acesso ao aplicativo (código interno da conta, endereço IP, data e hora) | 6 meses a contar de cada acesso, inclusive depois da exclusão da conta; depois são apagados automaticamente | Obrigação legal (art. 15 do Marco Civil da Internet) |
| Registros técnicos de conexão dos fornecedores | Pelos prazos de operação dos fornecedores de infraestrutura | Segurança e estabilidade |

### 6. Como protegemos os dados

Adotamos medidas técnicas e administrativas para proteger os dados pessoais contra acesso não autorizado, perda ou alteração indevida:

- Criptografia na transmissão: toda comunicação entre o seu navegador e a plataforma usa conexão segura (HTTPS).
- Isolamento no banco de dados: regras de segurança por linha (row level security) no próprio banco garantem que cada usuário acesse só os próprios registros.
- Senhas protegidas: as senhas são guardadas apenas como resumo criptográfico com salt; ninguém consegue lê-las.
- Cópias de segurança cifradas: as cópias do banco de dados são guardadas cifradas (AES-256), protegidas por senha.
- Registros de acesso em sigilo: ficam numa área interna do banco de dados, fora do alcance do aplicativo, e só são consultados para atender ordem judicial.
- Acesso restrito: o acesso administrativo à infraestrutura é restrito aos responsáveis técnicos autorizados da empresa controladora e usado só para manutenção, suporte pedido por você e segurança.
- Aviso de incidentes: se ocorrer um incidente de segurança que possa trazer risco ou dano relevante, avisaremos os usuários afetados e a ANPD, conforme o art. 48 da LGPD e os prazos da regulamentação da ANPD.

### 7. Seus direitos

Pelo art. 18 da LGPD, você pode, a qualquer momento:

- Confirmação e acesso: confirmar que tratamos seus dados e acessá-los, baixando o arquivo .zip com planilhas CSV em Configurações › Meus dados.
- Correção: corrigir dados incompletos, inexatos ou desatualizados direto no aplicativo ou pelo canal de atendimento.
- Portabilidade: receber seus dados em formato estruturado e aberto (CSV), para levá-los a outro serviço.
- Eliminação: pedir a exclusão da conta e dos seus dados pessoais no aplicativo, em Configurações › Meus dados › Excluir minha conta. Ficam guardados só os registros que a lei obriga a manter, pelo prazo da seção 5 (art. 16, I, da LGPD).
- Informação sobre compartilhamento: saber quais fornecedores recebem dados pessoais, conforme o item 3 desta política.
- Oposição e revogação: opor-se a tratamentos baseados em legítimo interesse ou revogar consentimentos, por mensagem ao canal de atendimento. A autorização para novidades e ofertas também pode ser retirada na hora, em Configurações › Novidades e ofertas.

A confirmação e o acesso são imediatos, pelo próprio aplicativo. Pedidos de relatório completo ou manifestações formais são atendidos em até 15 dias a contar do pedido, pelo e-mail ${CONTATO_PRIVACIDADE}. Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD).

### 8. Cookies

O Sobra Vida usa apenas cookies estritamente necessários, que mantêm você conectado e a navegação segura. Não usamos cookies de publicidade, de rastreamento de terceiros ou de medição de audiência.

### 9. Dados de terceiros cadastrados pelo usuário

Quando você registra dados de clientes, fornecedores ou outras pessoas, você é o controlador desses dados pessoais: cabe a você ter base legal para o cadastro e responder aos pedidos dos titulares.

O Sobra Vida atua apenas como operador, guardando e tratando esses registros só para viabilizar as funções do aplicativo, conforme as suas instruções.

### 10. Menores de idade

O Sobra Vida é voltado exclusivamente a maiores de 18 anos. Não coletamos de propósito dados de crianças e adolescentes. Se identificarmos um cadastro feito por menor de idade, a conta e os dados serão excluídos.

### 11. Mudanças nesta política

Esta política pode ser revisada para manter a conformidade com a lei e refletir melhorias do aplicativo. Se houver mudança relevante na forma de tratar seus dados ou nos seus direitos, avisaremos com antecedência por e-mail e no aplicativo, antes de a mudança valer, e pediremos novo aceite quando a lei exigir. A versão e a data ficam no topo deste texto.

### 12. Canal de privacidade

Para qualquer assunto de privacidade e proteção de dados, ou para exercer seus direitos previstos na LGPD, escreva para ${CONTATO_PRIVACIDADE}.
`;
