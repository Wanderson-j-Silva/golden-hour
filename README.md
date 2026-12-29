# Golden Hour

Finanças pessoais em estilo de jogo, para qualquer rotina. Irmão do [Afterglow](https://wanderson-j-silva.github.io/afterglow/).

- Anote gastos em dois toques (Pix, débito, dinheiro ou cartão, com parcelas)
- Orçamento por ciclo do cartão, com quanto resta por dia
- Projeção do saldo dia a dia, dia mais apertado e aviso da reserva
- Dívidas (parceladas ou a combinar) e metas
- XP, níveis, sequência e missões semanais
- Monte a base pela fatura: envie o PDF, CSV ou OFX do cartão e ele lança as parcelas que faltam, sugere o orçamento e mostra o gasto anual
- Extrato com busca, filtros, comparação com o ciclo passado e exportação em CSV
- Categoria preenchida pela descrição, repetir lançamento e desfazer
- Vencimentos na agenda do celular (.ics) e botão para ocultar os valores
- Texto pronto para levar os lançamentos a uma planilha

Funciona offline e pode ser instalado no celular (Compartilhar → Adicionar à Tela de Início). Os dados ficam no aparelho; use Você → Backup para levar a outro.

## Testes

As contas (saldo, faturas, ciclos, projeção, backup) têm testes que rodam sem instalar nada, com Node 20 ou mais novo:

```
node --test tests/*.test.js
```

Ao publicar uma versão, aumente o número do cache em `sw.js`.

Leitura de PDF com [pdf.js](https://github.com/mozilla/pdf.js) (Apache 2.0), na pasta `lib/`.

Organiza o seu dinheiro; não é consultoria financeira.
