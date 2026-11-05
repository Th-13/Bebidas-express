# Divergências registradas

Este arquivo registra conflitos entre o front atual e a especificação documental da Fase 1.

## 1) Nome comercial
- O protótipo usa `BEBIDA EXPRESS` / `Bebida Express`.
- A especificação exige `Bebidas Express` como nome comercial padronizado.

## 2) Gestão de sessão
- O código atual usa `localStorage` para guardar token.
- A especificação exige cookies `httpOnly` com proteção CSRF.

## 3) Perfis e ambientes
- O protótipo oferece apenas consumidor e lojista.
- A especificação exige também perfil ADMIN e ambientes separados por fluxo.

## 4) Pagamento
- Não há integração com gateway e não há checkout real com Pix ou cartão.
- A especificação exige pagamento online obrigatório, uso de gateway com checkout hospedado e sem dados de cartão no servidor.

## 5) Verificação e visibilidade das lojas
- O front atual não implementa aprovação de loja, região ativa nem onboarding de pagamento.
- A especificação exige que a loja só apareça se estiver verificada, ativa e em região ativa.

## 6) Estoque e pedido
- O estado do protótipo é simulado em memória.
- A especificação exige reserva/baixa atômica do estoque com movimentação registrada na mesma transação.

## 7) Persistência e dados sensíveis
- Não há banco nem regras de persistência real.
- A especificação exige persisting e validação adequada, além de não gravar `codigo_seguranca` e não persistir CPF em banco.

## 8) Maioridade alcoólica
- O protótipo apresenta apenas um aviso visual.
- A especificação exige validação real para vendas de bebida alcoólica somente para maiores de 18 anos.

A decisão adotada em caso de conflito real será sempre a opção mais segura e alinhada à especificação, com documentação explícita neste arquivo.
