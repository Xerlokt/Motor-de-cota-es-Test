# Manual: como cotar no RotaSegura

Este manual mostra, passo a passo, como o vendedor vai do cliente até a proposta enviada. Leva cerca de dois minutos por cotação.

## 1. Entrar

Abra o endereço do sistema e entre com seu e-mail e senha. Quem não tem login não vê nada além das propostas que recebeu por link.

![Tela de login](manual/01-login.png)

Depois do login você cai no **Início**, com o resumo do dia: negociações em aberto, cotações geradas hoje, vendas do dia e do mês, e quantas negociações há em cada etapa do funil.

![Início](manual/02-inicio.png)

## 2. Criar a negociação

Em **Negociações**, clique em **Nova negociação** e preencha:

- **Cliente:** nome e celular (com DDD). O e-mail é opcional.
- **Veículo:** tipo, estado onde circula, marca, modelo, ano e valor FIPE. A placa é opcional.

Marca, modelo e ano podem ser buscados na tabela FIPE: escolha a marca e o modelo e o valor vem sozinho. Se a consulta não responder, digite marca, modelo e o valor FIPE à mão.

![Nova negociação](manual/03-nova-negociacao.png)

Clique em **Criar negociação e cotar**.

## 3. Ver os planos

O cotador mostra os planos lado a lado, com mensalidade, adesão, adicionais e os serviços incluídos. Acima deles aparecem a **participação** (valor que o cliente paga num sinistro) e a data até a qual os preços valem (**7 dias** a partir de hoje).

Escolha a **base de quem está cotando**: ela define qual tabela de preço vale.

![Cotador](manual/04-cotador.png)

Se o veículo não está na tabela (marca não coberta, ano antigo, valor acima do teto), o sistema mostra o motivo em vez dos planos. Dá para gerar a cotação mesmo assim: ela fica registrada com o motivo.

## 4. Ajustar

Tudo o que você muda recalcula os valores na hora:

- **Plano:** marque o plano que o cliente quer. Ele fica destacado na proposta.
- **Cupom:** 5%, 10% ou 15%. O desconto vale só para a mensalidade, não para a adesão.
- **Adicionais:** marque os que o cliente pediu. Alguns não podem ser combinados; o sistema avisa.
- **Adesão combinada:** digite o valor acertado com o cliente (por exemplo `200,00`). O valor da tabela continua visível como referência.

![Ajustes](manual/05-ajustes.png)

## 5. Gerar a cotação

Clique em **Gerar cotação**. Ela ganha um número e vira um **retrato que não muda mais**: se a tabela de preços mudar depois, a cotação antiga continua igual. A negociação passa sozinha de "Novo lead" para "Cotação".

Na lista de cotações da negociação aparecem três botões:

- **Abrir proposta:** abre a página que o cliente vai ver.
- **Copiar link:** copia o endereço da proposta.
- **Enviar por WhatsApp:** abre o WhatsApp com a mensagem e o link já escritos para o cliente.

![Cotação gerada](manual/06-cotacao-gerada.png)

## 6. A proposta do cliente

O cliente abre o link sem precisar de login. A proposta mostra os planos com o escolhido em destaque, adesão, mensalidade, o que está incluído, a participação, até quando os valores valem e um botão para **falar com o vendedor no WhatsApp**. Ela serve no computador e no celular. Depois da data de validade, a proposta avisa que está vencida.

O cliente vê só o primeiro nome, o veículo e os valores. Celular, e-mail e placa não aparecem.

![Proposta](manual/07-proposta.png)
![Proposta no celular](manual/08-proposta-celular.png)

## 7. Acompanhar no funil

Em **Negociações**, cada negócio aparece numa coluna: **Novo lead → Cotação → Em negociação → Venda** (ou **Perdida**). Clique em **Mover** no cartão para mudar de etapa. Ao marcar como Perdida, você pode escrever o motivo. O botão **Lista** mostra as mesmas negociações em tabela.

![Funil](manual/09-funil.png)

Em **Cotações** fica o histórico de tudo o que você gerou, com o plano escolhido, a validade e os botões da proposta. Cada vendedor vê só as suas; o administrador vê todas.

![Cotações](manual/10-cotacoes.png)

## Dúvidas frequentes

- **"Fora da tabela":** o veículo não tem preço nas tabelas (veja o motivo na tela). Gere a cotação para deixar registrado e fale com o cliente.
- **Adicionais que não combinam:** o sistema recusa a combinação e diz quais são. Desmarque um deles.
- **Cupom inválido:** só existem 5%, 10% e 15%.
- **Proposta vencida:** gere uma nova cotação; a antiga continua guardada.
- **Configuração** (tabelas, planos, regionais, usuários): só o administrador acessa.
