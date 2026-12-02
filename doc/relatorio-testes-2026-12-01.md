# Relatório de testes do sistema clínico

**1º de dezembro de 2026.** Frontend na revisão base `1e37dc9`, incluindo as alterações locais presentes durante a avaliação. O confronto de contratos usou o código local de `projeto_integrador_backend`. A versão implantada pode diferir.

## Resultado da execução

| Verificação | Resultado |
|---|---|
| Compilação de produção com TypeScript e Vite | Concluída. O Vite alertou sobre o tamanho do bundle principal. |
| Suíte original do frontend, com `npm test` | 49 testes executados, 48 aprovados e uma falha no cenário de sessão ativa. |
| Cinco verificações adicionais nas funções financeiras | Aprovadas. Em uma conta de R$ 100,00 com uma parcela paga de R$ 33,33 e duas pendentes, o saldo ficou em R$ 66,67. Na data de vencimento da última parcela, o total vencido foi R$ 33,33. No dia seguinte, passou a R$ 66,67. A conta aguardando faturamento apresentou saldo integral. |
| Sessão com atividade a cada 50 segundos | Os quatro testes de sessão passaram na execução de controle, variando em memória somente os intervalos de atividade. |
| Navegação com persistência | Bloqueada. A conexão com a API em localhost:9090 falhou. O Docker recusou acesso ao engine. O navegador expirou ao abrir o login do preview. Uma tentativa de conexão local também retornou EACCES. |
| Integração Quarkus | Tentativa isolada com Gradle offline e perfil de teste H2, sem resultado de testes confirmado. |

## Falhas e divergências de regra

Os roteiros abaixo permitem confirmar o efeito em homologação. A evidência identifica o que foi observado nesta execução.

| Prioridade | Fluxo e roteiro | Resultado esperado | Evidência e impacto |
|---|---|---|---|
| Alta | Faturar uma conta, abrir a edição de pagamentos, redistribuir valores mantendo o saldo e salvar. | Os novos valores e vencimentos persistem após reabrir a conta. | Divergência de contrato confirmada no código. A tela chama `PATCH /account/{id}/payments`. O controlador local oferece a baixa de uma parcela e não declara a rota de edição. O status HTTP efetivo depende da implantação. |
| Alta | Em duas sessões, selecionar simultaneamente a mesma faixa livre e confirmar agendamentos sem profissional, inclusive via orçamento. | Apenas uma reserva ocupa o horário. | Risco de duplicidade identificado no servidor. O cliente verifica a agenda carregada. O servidor encerra a verificação imediatamente quando o profissional está ausente e, quando informado, verifica somente aquele profissional. O diálogo de agendamento do orçamento envia profissional nulo. Concorrência real pendente. |
| Média | Cancelar um agendamento, recarregar a Agenda e abrir o card de agendamentos no Prontuário do paciente. | O atendimento excluído deixa de aparecer nas duas consultas. | A Agenda filtra cancelados. O backend mantém a linha com status 2 e a consulta por paciente a inclui. O Prontuário converte a lista incluindo o status Cancelado. A aba de histórico clínico usa outra consulta, restrita aos realizados. |
| Média | Selecionar um paciente com uma resposta positiva na anamnese e aguardar o carregamento. | Pela orientação mais recente, o ícone indica o alerta e o clique abre os detalhes. | O carregamento define a visibilidade do diálogo como verdadeira quando há alertas. Um teste aprovado exige justamente a abertura automática, perpetuando a regra anterior. |
| Média | Alterar um atendimento pendente para realizado sem antes confirmá-lo. | Se a confirmação prévia é obrigatória, o servidor preserva o estado pendente. | Possível desvio de fluxo. O método de mudança de status aceita o destino sem validar o estado de origem. A sincronização financeira é chamada em seguida. É preciso confirmar a transição permitida em homologação e seu reflexo na conta. |
| Baixa | Executar o teste de renovação da sessão por atividade. | Atividade dentro do limite renova a inatividade até atingir a expiração absoluta. | Falha reproduzida no teste. O cenário configura 1 minuto de inatividade e espera 28 min 20 s até o primeiro evento. Com atividade a cada 50 segundos e o mesmo tempo total, o teste passa. A evidência aponta para a temporização do teste. |

### Referências para investigação

- Edição de parcelas — `BillingView.vue`, função `savePaymentPlan`; `AccountService.ts`, método `editPayments`; `AccountController.kt`.
- Conflitos e transições — `AppointmentRepository.kt`, métodos `checkConflict` e `status`; `QuotationScheduleDialog.vue`, criação das sessões.
- Cancelamento — `AppointmentRepository.kt`, métodos `softDelete` e `findAll`; `ScheduleView.vue`, filtro da listagem; `PatientRecordView.vue`, função `toAttendances`.
- Alertas — `PatientRecordView.vue`, finalização do carregamento da anamnese; `clinical-health-alerts.test.cjs`.
- Sessão — `tests/session.test.cjs`, cenário iniciado na linha 26.

## Cobertura por módulo

| Módulo | Exercitado | Verificação ainda pendente |
|---|---|---|
| Login, início e sessão | Estado local, marcador legado, logout, dados inválidos, limites de inatividade e duração absoluta | Login real, recuperação por e-mail, redefinição e reutilização de link, navegação e revogação da sessão no servidor |
| Cadastro de paciente e procedimentos | Seleção de pacientes, filtragem de inativos e uso de itens históricos versus catálogo nos fluxos de agenda e orçamento | Cadastros completos, validações de documento, responsável opcional, edição, inativação e reflexos nos registros anteriores |
| Orçamento | Criação avulsa, total manual, recálculo, aprovação, bloqueio de edição, vínculo de paciente, reabertura, resposta de conflito e clique duplo com serviço simulado | PDF impresso com logo, data, bordas e colunas solicitadas; reabertura com remoção dos agendamentos no banco e restrição após faturamento |
| Agenda | Criação, edição, arraste, redimensionamento, sobreposição, horários adjacentes, cancelamento, mudança de status, recorrência semanal e mensal e retomada após falha parcial | Concorrência entre usuários, calendário das 05h às 21h, responsividade, menus e visibilidade em dia, semana, mês e lista |
| Prontuário | Sete condições de alerta, respostas negativas, troca de paciente e descarte de resposta antiga | Salvar anamnese, exames e anexos, visualizar procedimentos realizados e datas, editar descrição clínica, reabrir e conferir persistência e conflito entre edições |
| Faturamento e Devedores | Cálculos locais de saldo e atraso; confronto entre serviços e controladores | Gerar uma só conta no primeiro atendimento do orçamento, verificar todos os procedimentos e o total negociado, pagar parcelas, conferir cores, vencimentos, reativação e exclusão |

**Critério para completar a homologação.** Em uma instância de teste acessível, cadastrar um paciente e dois procedimentos, aprovar um orçamento com total negociado e distribuir os itens em dois atendimentos. Realizar o primeiro, verificar histórico e conta, realizar o segundo e conferir a ausência de duplicação. Faturar em três parcelas, editar o plano, pagar uma parcela e conferir saldo e vencimentos após nova sessão. Repetir com orçamento avulso, reabertura e cancelamento. Executar os casos de concorrência em duas sessões e conferir os resultados após recarga.
