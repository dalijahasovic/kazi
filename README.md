# Kaži

Kaži ("say it") is a small programming language with Serbian words. It runs in the browser, explains mistakes in plain Serbian and shows how a program works line by line.

**Live demo:** https://dalijahasovic.github.io/kazi/

![A ten-line program and the colorful spiral it draws](screenshot.png)

```
funkcija duplo(x)
  vrati x * 2
kraj

za broj od 1 do 3
  kaži "Duplo od " + broj + " je " + duplo(broj)
kraj
```

## Why

Beginners have to learn two things at once: how a computer thinks and a set of English words. Kaži removes the second problem. When the ideas are clear, moving to Python or JavaScript is mostly a change of words, and the page has a small dictionary for that.

## What makes it different

- **Friendly mistakes.** `kazii "a"` answers: *Ne razumem naredbu „kazii“. Možda je trebalo „kaži“?*
- **Three ways to type.** `kaži`, `kazi` and `кажи` are the same word.
- **You can watch it work.** Run slowly or one step at a time and see the current line and all variables.
- **Drawing.** Commands such as `napred 100` and `desno 90` move a pen.
- **Sharing.** The whole program is stored in the link, so no server is needed.
- **It shows its own insides.** The page draws the tokens and the tree of your program while you type.

## How it works

1. `lexer.js` cuts the text into words, numbers and signs (**tokens**).
2. `parser.js` turns the tokens into a tree (**recursive descent**), so `2 + 3 * 4` is calculated in the right order.
3. `interpreter.js` walks through the tree and does what it says. It is written with **generators**, functions that can pause. That makes it possible to run step by step, and an endless loop does not freeze the page.
4. For a mistake such as `zbirr`, the program compares the word with all known words (**Levenshtein distance**) and suggests the closest one.

The language has variables, conditions, three kinds of loops, lists, functions with local variables and recursion.

## Tests

`node tests.js` runs 60 small programs and checks what they print. 18 of them contain mistakes on purpose and check that the message names the right line and helps.

## Run it

Open `index.html` in a browser. There is nothing to install.

## Files

| File | What it does |
| --- | --- |
| `lexer.js`, `parser.js`, `interpreter.js` | The language |
| `app.js` | Editor, drawing, step-by-step running |
| `examples.js` | Six ready programs |
| `tests.js` | The tests |

## Limits

- It is made for learning. There are no files, no modules and no objects.
- Lists start from 1, because it is easier for beginners. Most languages start from 0.
- It has not been tested with real students yet.

## Next steps

- Try it with ten beginners and fix what confuses them
- Turn a program into Python with one click

## About

This is a learning project, made with help from Claude, an AI assistant.
