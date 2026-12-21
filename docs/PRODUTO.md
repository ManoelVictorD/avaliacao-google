# Produto: AvaliaBem: avaliação pós-serviço (feliz → Google, insatisfeito → privado)

Feliz vai para o Google, insatisfeito vai para o privado: reputação de negócio local

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## Produto, persona e métricas (ESP-01)

Jobs-to-be-done (JTBD): quando termino um atendimento, quero convidar o cliente a avaliar de um jeito que o feliz ajude minha reputação no Google e o insatisfeito chegue primeiro para mim, para eu resolver antes que vire avaliação pública.

Métrica North Star: avaliações respondidas com roteamento concluído, feliz direcionado ao Google e insatisfeito registrado no canal privado com alerta. Definição registrada neste documento; nenhum valor é afirmado sem a contagem do painel do próprio negócio.

Métrica de guarda: nenhuma crítica é escondida ou apagada do registro privado, nenhum envio automático usa API não oficial de WhatsApp e nenhuma avaliação é publicada no Google pelo produto.

## Árvore de oportunidade e solução (ESP-01, baseline A131)

Método de Teresa Torres (Product Talk): resultado mensurável no topo, oportunidades do cliente no meio, soluções comparadas embaixo e teste de suposição antes de construir a próxima evolução.

Resultado: aumentar as avaliações respondidas com roteamento concluído, que é a North Star acima, sem esconder crítica nem arriscar o número do negócio.

Oportunidades derivadas da dor documentada no README:

- O negócio implora por avaliação e, sem filtro, a ruim vai direto para o público, sem chance de recuperar o cliente.
- O dono só descobre a insatisfação quando ela já virou avaliação pública afastando cliente novo.
- Pedir avaliação no boca a boca ou no WhatsApp manual não registra quem respondeu, nem alerta quem precisa de resposta.
- Quem atende no balcão precisa de convite simples, link ou QR, sem cadastro para o cliente.

Soluções comparadas:

| Solução | Como ataca a oportunidade | Custo e risco | Decisão |
|---|---|---|---|
| Página pública de 1 a 5 estrelas com roteamento feliz para o Google e insatisfeito para canal privado com alerta | Filtra pelo sentimento declarado, registra a crítica e dá chance de resolver antes do público | Disparo do convite continua manual na v1, limite declarado | Adotada: resolve a dor sem integrar API do Google nem enviar mensagem automática arriscada |
| Pedir avaliação direto no perfil do Google, sem página própria | Mais avaliação pública com zero ferramenta | A ruim também vai direto, que é exatamente a dor; sem alerta nem registro privado | Descartada: é o estado atual sem filtro |
| Envio automático do convite por API não oficial de WhatsApp | Convite sai sozinho depois do atendimento | Risco de banimento do número do negócio, registrado no README | Descartada: o ganho de automação não paga o risco de perder o canal principal do negócio |
| Pesquisa de satisfação longa por formulário completo | Detalhe rico sobre cada atendimento | Cliente não responde formulário longo no balcão; taxa de resposta desaba | Descartada: troca a resposta rápida de estrelas por detalhe que ninguém entrega |

Teste de suposição da próxima evolução (envio automático do convite pela API oficial do WhatsApp, hoje no roadmap): hipótese declarada de que o disparo manual é o gargalo que deixa atendimento sem convite. Método barato antes de construir: durante duas semanas, contar atendimentos, convites enviados à mão e respostas recebidas no painel. Limiar declarado antes, como hipótese e não como fato: só construir o envio oficial, com número dedicado e opt-in, se menos da metade dos atendimentos receber convite manual no mesmo dia. Acima disso, o gargalo é outro e multiusuário com papéis vem primeiro.

## Classificação de Kano das funcionalidades (ESP-01, baseline A158)

Método de Kano e outros (1984): cada funcionalidade é classificada pelo efeito assimétrico de presença e ausência sobre a satisfação. Origem desta classificação: hipótese registrada com evidência do uso documentado no README, sem amostra de lojistas; por isso nenhum coeficiente de satisfação ou de insatisfação é afirmado. Quando houver amostra, aplica-se o par de perguntas funcional e disfuncional e registram-se os coeficientes.

| Funcionalidade | Situação | Classe | Justificativa |
|---|---|---|---|
| Roteamento por nota, feliz para o Google e insatisfeito para o privado | Existente | Obrigatória | É a promessa inteira do produto; sem roteamento, volta a ser pedido de avaliação comum |
| Crítica privada registrada com alerta e confirmação de atendimento | Existente | Obrigatória | Filtrar sem registrar nem alertar seria esconder crítica, o que a guarda proíbe |
| Página pública sem conta, com desafio anti-spam e honeypot | Existente | Obrigatória | Cadastro para avaliar mata a resposta, e spam aberto mata a confiança no número |
| Painel com média, distribuição, evolução e filtro por destino | Existente | Desempenho | Quanto mais claro o retrato, melhor a decisão do dono sobre onde melhorar |
| Link de convite e QR para balcão, cardápio e comanda | Existente | Desempenho | Cada ponto de convite a mais aumenta resposta sem custo novo |
| Login com senha forte, segundo fator e bloqueio progressivo | Existente | Obrigatória | Painel com crítica de cliente e dado pessoal sem proteção forte é inaceitável |
| Exportação e exclusão de avaliação pelo painel, nos direitos da LGPD | Existente | Obrigatória | Direito do titular não é enfeite; ausência reprova o uso com cliente real |
| Job diário de alertas de crítica privada pendente | Existente | Atrativa | O dono espera ver no painel; ser lembrado todo dia do que falta responder surpreende e evita esquecimento |
| Envio automático pela API oficial do WhatsApp | Candidata | Desempenho | Vale na proporção dos convites que hoje não saem; entra se o teste de suposição acima passar do limiar |
| Multiusuário por empresa com papéis de dono e atendente | Candidata | Desempenho | Destrava equipe sem compartilhar senha; valor cresce com o tamanho do negócio |
| Resposta ao cliente insatisfeito pelo próprio painel | Candidata | Atrativa | Fecha o ciclo de recuperação no mesmo lugar do alerta, sem ser esperado na v1 |
| Classificação automática do motivo da crítica | Candidata | Atrativa | Agrupa atraso, atendimento e preço sem leitura manual; encanta, mas o alerta já resolve o urgente |
| Apagar crítica privada depois de resolvida, sem registro | Candidata | Reversa | Apagar o registro fere a guarda e a trilha; resolvida se marca atendida, não some; fora sem justificativa registrada |
| Tema visual da página pública por empresa além da identidade básica | Candidata | Indiferente | Não muda resposta, roteamento nem recuperação; fora do plano sem justificativa registrada |

Regra de decisão: funcionalidade obrigatória incompleta reprova o lançamento, mesmo com atrativas prontas. Indiferente e reversa não entram sem justificativa registrada neste documento.
