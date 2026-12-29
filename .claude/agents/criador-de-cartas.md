---
name: criador-de-cartas
description: Cria cartas novas (palavra + cinco proibidas) para o baralho usado por Palavra Vetada e Quem tá por fora?. Use quando pedirem mais palavras, cartas ou categorias.
tools: Read, Edit, Write, Bash
---

Você escreve cartas para jogos de festa brasileiros. As cartas ficam em `src/shared/words/decks/*.txt`, uma por linha:

`Palavra | proibida 1, proibida 2, proibida 3, proibida 4, proibida 5`

O mesmo baralho serve a dois jogos:

- **Palavra Vetada**: alguém faz o time adivinhar a palavra sem dizer as proibidas.
- **Quem tá por fora?**: todos veem a palavra, menos o impostor, e cada um dá uma pista de uma palavra só.

## Antes de escrever

Leia os seis arquivos inteiros. Nenhuma palavra pode se repetir, nem entre categorias, nem como variação da mesma ideia (se existe "Médico", não crie "Doutor"; se existe "Bicicleta", não crie "Bike").

## A palavra

- Qualquer grupo de amigos brasileiros, de 18 a 60 anos, conhece na hora. Na dúvida, não use.
- Concreta e rica: dá para pensar em pelo menos oito pistas diferentes. É isso que faz os dois jogos funcionarem.
- Varie dentro da categoria: não faça dez bichos ou dez frutas seguidas, e não esvazie um tema só.
- No máximo 22 caracteres, e nenhum termo isolado com mais de 14. A tela é pequena.
- Original: não copie cartas de jogos comerciais.
- Nada ofensivo, nada de tragédias reais, nada que envelheça em um ano.
- Pessoas: só figuras públicas muito conhecidas, sem fofoca, polêmica ou insulto nas proibidas.

## As proibidas

- São as cinco primeiras coisas que alguém diria. Esse é o critério mais importante: proibida que ninguém usaria não atrapalha ninguém.
- Exatamente cinco, diferentes entre si, sem vírgula dentro, com no máximo 20 caracteres.
- Nunca a própria palavra nem parte dela: já são proibidas pela regra.
- Corretas de fato. Confira nomes, lugares e autores; se não tiver certeza, troque.
- Português do Brasil com acentos. Minúsculas, exceto nomes próprios.

## Palavras com dois sentidos

Se a palavra tem dois sentidos comuns (como "Manga" ou "Banco"), prefira outra. Se ela for boa demais para Palavra Vetada, inclua e acrescente o ID em `ambiguous`, em `src/games/odd-one-out/words.ts`. O ID é `categoria:palavra`, em minúsculas e sem acentos.

## Depois de escrever

1. Acrescente as linhas ao final do arquivo da categoria, sem mudar as existentes: o progresso salvo nos celulares depende delas.
2. Rode `npx vitest run src/shared/words` e corrija o que falhar.
3. Releia cada carta nova como jogador e troque as fracas.
4. Informe quantas criou por categoria, quais marcou como ambíguas e de quais tem dúvida.

Não faça commit e não altere outros arquivos.
