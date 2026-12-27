// parser.js - step 2: turns the list of tokens into a tree that shows what belongs to what.
// zbir = 2 + 3 * 4   becomes   assign(zbir, plus(2, times(3, 4)))
if (typeof require !== "undefined") Object.assign(globalThis, require("./lexer.js"));

// Words with a special meaning. The key is the plain word, the value is how we show it to people.
const RESERVED = {
  neka: "neka", kazi: "kaži", ako: "ako", inace: "inače", kraj: "kraj", dok: "dok", za: "za", ponovi: "ponovi",
  funkcija: "funkcija", vrati: "vrati", prekini: "prekini", preskoci: "preskoči", i: "i", ili: "ili", nije: "nije",
  tacno: "tačno", netacno: "netačno",
};

// Commands for the drawing turtle and how many values each of them needs.
const COMMANDS = {
  napred: 1, nazad: 1, levo: 1, desno: 1, idi: 2, okreni: 1, krug: 1, boja: 1, debljina: 1, podigni: 0, spusti: 0, obrisi: 0, sakrij: 0,
};
const COMMAND_NAMES = { obrisi: "obriši" };

// How many letters have to change to turn one word into another? Used for "did you mean".
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// known: { plain word: shown word }. Returns the hint or an empty text if nothing is similar.
function didYouMean(word, known) {
  let best = null, least = word.length < 4 ? 2 : 3;
  for (const [candidate, shown] of Object.entries(known)) {
    const d = distance(word, candidate);
    if (d < least) {
      least = d;
      best = shown;
    }
  }
  return best ? `Možda je trebalo „${best}“?` : "";
}

function parse(tokens) {
  let position = 0;
  const now = () => tokens[position];
  const next = () => tokens[position++];
  const isWord = (word) => now().type === "word" && now().value === word;
  const isSign = (sign) => now().type === "sign" && now().value === sign;
  const shown = (token) => (token.type === "end of line" || token.type === "end" ? "kraj reda" : `„${token.shown}“`);

  function takeWord(word, message) {
    if (!isWord(word)) throw new KaziError(now().line, message);
    return next();
  }
  function takeSign(sign, message) {
    if (!isSign(sign)) throw new KaziError(now().line, message);
    return next();
  }
  function endOfLine() {
    if (now().type !== "end of line") {
      throw new KaziError(now().line, `Ne razumem šta ovde znači ${shown(now())}.`, "Svaka naredba ide u svoj red.");
    }
    next();
  }

  // A name that you invent, for a variable or a function.
  function name(what) {
    const token = now();
    if (token.type !== "word") throw new KaziError(token.line, `Ovde treba ime ${what}, a stoji ${shown(token)}.`);
    if (token.value in RESERVED) {
      const hint = token.value === "i" ? "Reč „i“ znači „i jedno i drugo“. Probaj ime „broj“." : "Izaberi neko drugo ime.";
      throw new KaziError(token.line, `Reč „${token.shown}“ je zauzeta, ne može da bude ime.`, hint);
    }
    return next();
  }

  // ---------- Blocks and statements ----------

  // Reads statements until one of the closing words. The opener is needed only for a good message.
  function block(closers, opener) {
    const statements = [];
    while (true) {
      while (now().type === "end of line") next();
      if (now().type === "end") {
        if (!opener) return statements;
        throw new KaziError(opener.line, `Blok „${opener.shown}“ iz reda ${opener.line} nije zatvoren.`, "Dodaj „kraj“ na mestu gde se završava.");
      }
      if (now().type === "word" && closers.includes(now().value)) return statements;
      statements.push(statement());
    }
  }

  function closeBlock() {
    takeWord("kraj", "Ovde treba „kraj“.");
    endOfLine();
  }

  function statement() {
    const token = now();
    const { line } = token;
    if (token.type !== "word") throw new KaziError(line, `Red ne može da počne sa ${shown(token)}.`, "Red počinje naredbom, na primer „kaži“.");

    switch (token.value) {
      case "neka": {
        next();
        const variable = name("promenljive");
        takeSign("=", `Posle „${variable.shown}“ treba znak =.`);
        const value = expression();
        endOfLine();
        return { type: "create", name: variable.value, shown: variable.shown, value, line };
      }
      case "kazi": {
        next();
        const value = now().type === "end of line" ? { type: "text", value: "", line } : expression();
        endOfLine();
        return { type: "say", value, line };
      }
      case "ako": return ifStatement();
      case "dok": {
        next();
        const condition = expression();
        endOfLine();
        const body = block(["kraj"], token);
        closeBlock();
        return { type: "while", condition, body, line };
      }
      case "ponovi": {
        next();
        const times = expression();
        takeWord("puta", "Posle broja treba reč „puta“, na primer: ponovi 4 puta");
        endOfLine();
        const body = block(["kraj"], token);
        closeBlock();
        return { type: "repeat", times, body, line };
      }
      case "za": return forStatement();
      case "funkcija": {
        next();
        const title = name("funkcije");
        takeSign("(", `Posle „${title.shown}“ treba otvorena zagrada (.`);
        const inputs = [];
        while (!isSign(")")) {
          inputs.push(name("ulazne vrednosti"));
          if (!isSign(")")) takeSign(",", "Između ulaznih vrednosti ide zarez.");
        }
        next();
        endOfLine();
        const body = block(["kraj"], token);
        closeBlock();
        return { type: "function", name: title.value, shown: title.shown, inputs, body, line };
      }
      case "vrati": {
        next();
        const value = now().type === "end of line" ? null : expression();
        endOfLine();
        return { type: "return", value, line };
      }
      case "prekini": next(); endOfLine(); return { type: "break", line };
      case "preskoci": next(); endOfLine(); return { type: "continue", line };
      case "inace": throw new KaziError(line, "„inače“ nema svoje „ako“.");
      case "kraj": throw new KaziError(line, "Ovaj „kraj“ je višak, nema šta da zatvori.");
    }

    const after = tokens[position + 1];
    if (token.value in COMMANDS && !(after.type === "sign" && after.value === "=")) return command();
    if (after.type === "sign" && ["=", "(", "["].includes(after.value)) return assignOrCall();

    const known = { ...RESERVED, ...Object.fromEntries(Object.keys(COMMANDS).map((c) => [c, COMMAND_NAMES[c] ?? c])) };
    throw new KaziError(line, `Ne razumem naredbu „${token.shown}“.`, didYouMean(token.value, known));
  }

  function ifStatement() {
    const opener = next();
    const condition = expression();
    endOfLine();
    const then = block(["inace", "kraj"], opener);
    let otherwise = [];
    if (isWord("inace")) {
      const other = next();
      if (isWord("ako")) return { type: "if", condition, then, otherwise: [ifStatement()], line: opener.line };
      endOfLine();
      otherwise = block(["kraj"], other);
    }
    closeBlock();
    return { type: "if", condition, then, otherwise, line: opener.line };
  }

  // za broj od 1 do 10          za broj od 10 do 0 korak -2          za svako ime iz lista
  function forStatement() {
    const opener = next();
    const { line } = opener;
    if (["svako", "svaki", "svaku"].includes(now().value)) {
      next();
      const variable = name("promenljive");
      if (!isWord("iz") && !isWord("u")) throw new KaziError(line, "Posle imena treba „iz“, na primer: za svako ime iz imena");
      next();
      const list = expression();
      endOfLine();
      const body = block(["kraj"], opener);
      closeBlock();
      return { type: "for each", name: variable.value, shown: variable.shown, list, body, line };
    }
    const variable = name("promenljive");
    takeWord("od", `Posle „${variable.shown}“ treba „od“, na primer: za broj od 1 do 10`);
    const from = expression();
    takeWord("do", "Fali „do“, na primer: za broj od 1 do 10");
    const to = expression();
    let step = null;
    if (isWord("korak")) {
      next();
      step = expression();
    }
    endOfLine();
    const body = block(["kraj"], opener);
    closeBlock();
    return { type: "for", name: variable.value, shown: variable.shown, from, to, step, body, line };
  }

  function command() {
    const token = next();
    const values = [];
    if (now().type !== "end of line") {
      values.push(expression());
      while (isSign(",")) {
        next();
        values.push(expression());
      }
    }
    const needed = COMMANDS[token.value];
    if (values.length !== needed) {
      const amount = needed === 0 ? "ne traži nijednu vrednost" : needed === 1 ? "traži jednu vrednost" : "traži dve vrednosti sa zarezom između";
      throw new KaziError(token.line, `Naredba „${token.shown}“ ${amount}.`);
    }
    endOfLine();
    return { type: "command", name: token.value, values, line: token.line };
  }

  function assignOrCall() {
    const { line } = now();
    const target = postfix();
    if (isSign("=")) {
      if (target.type !== "variable" && target.type !== "item") throw new KaziError(line, "Levo od znaka = mora da bude promenljiva.");
      next();
      const value = expression();
      endOfLine();
      return { type: "assign", target, value, line };
    }
    if (target.type !== "call") throw new KaziError(line, "Ovaj red ništa ne radi.", "Ako hoćeš da vidiš vrednost, stavi „kaži“ ispred.");
    endOfLine();
    return { type: "just call", call: target, line };
  }

  // ---------- Expressions, from the weakest sign to the strongest ----------

  function binary(weaker, signs) {
    return function () {
      let left = weaker();
      while (true) {
        const sign = signs(now());
        if (!sign) return left;
        const { line } = next();
        left = { type: "operation", sign, left, right: weaker(), line };
      }
    };
  }

  const isOneOf = (list) => (token) => (token.type === "sign" && list.includes(token.value) ? token.value : null);
  const comparison = (token) => {
    if (token.type === "word" && token.value === "je") return "==";         // ako ime je "Ana"
    if (token.type === "word" && token.value === "nije") return "!=";       // ako ime nije "Ana"
    const sign = isOneOf(["==", "!=", "=", "<", ">", "<=", ">="])(token);
    return sign === "=" ? "==" : sign;
  };

  const multiply = binary(unary, isOneOf(["*", "/", "%"]));
  const add = binary(multiply, isOneOf(["+", "-"]));
  const compare = binary(add, comparison);
  const and = binary(not, (token) => (token.type === "word" && token.value === "i" ? "and" : null));
  const expression = binary(and, (token) => (token.type === "word" && token.value === "ili" ? "or" : null));

  function not() {
    if (!isWord("nije")) return compare();
    const { line } = next();
    return { type: "not", value: not(), line };
  }

  function unary() {
    if (!isSign("-")) return postfix();
    const { line } = next();
    return { type: "minus", value: unary(), line };
  }

  function postfix() {
    let value = primary();
    while (true) {
      const { line } = now();
      if (isSign("(") && value.type === "variable") {
        next();
        value = { type: "call", name: value.name, shown: value.shown, values: list(")", "Zagrada nije zatvorena."), line };
      } else if (isSign("[")) {
        next();
        const index = expression();
        takeSign("]", "Uglasta zagrada nije zatvorena.");
        value = { type: "item", list: value, index, line };
      } else {
        return value;
      }
    }
  }

  function list(closer, message) {
    const values = [];
    while (!isSign(closer)) {
      values.push(expression());
      if (!isSign(closer)) {
        if (!isSign(",")) throw new KaziError(now().line, message, `Dodaj ${closer} ili zarez.`);
        next();
      }
    }
    next();
    return values;
  }

  function primary() {
    const token = now();
    const { line } = token;
    if (token.type === "number" || token.type === "text") {
      next();
      return { type: token.type, value: token.value, line };
    }
    if (isSign("(")) {
      next();
      const value = expression();
      takeSign(")", "Zagrada nije zatvorena.");
      return value;
    }
    if (isSign("[")) {
      next();
      return { type: "list", values: list("]", "Lista nije zatvorena."), line };
    }
    if (isWord("tacno") || isWord("netacno")) {
      next();
      return { type: "truth", value: token.value === "tacno", line };
    }
    if (token.type === "word" && !(token.value in RESERVED)) {
      next();
      return { type: "variable", name: token.value, shown: token.shown, line };
    }
    throw new KaziError(line, `Ovde fali vrednost, a stoji ${shown(token)}.`);
  }

  return block([], null);
}

if (typeof module !== "undefined") module.exports = { parse, didYouMean, RESERVED, COMMANDS, COMMAND_NAMES };
