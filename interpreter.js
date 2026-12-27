// interpreter.js - step 3: walks through the tree and does what it says.
//
// The functions with a star (function*) can pause. After every statement the interpreter stops and
// tells the page what happened. That is why you can run a program slowly, line by line, and why an
// endless loop never freezes the browser.
if (typeof require !== "undefined") {
  Object.assign(globalThis, require("./lexer.js"), require("./parser.js"));
}

// Special packages that travel up from „prekini“, „preskoči“ and „vrati“ to the place that needs them.
class Break {}
class Continue {}
class Return {
  constructor(value) {
    this.value = value;
  }
}

function kindOf(value) {
  if (value === null || value === undefined) return "ništa";
  if (Array.isArray(value)) return "lista";
  return { number: "broj", string: "tekst", boolean: "tačno ili netačno" }[typeof value];
}

// How a value looks when it is printed.
function show(value) {
  if (value === null || value === undefined) return "ništa";
  if (value === true) return "tačno";
  if (value === false) return "netačno";
  if (typeof value === "number") return String(Number(value.toPrecision(12)));      // 0.30000000000000004 becomes 0.3
  if (Array.isArray(value)) return "[" + value.map((v) => (typeof v === "string" ? `"${v}"` : show(v))).join(", ") + "]";
  return value;
}

function sameValue(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  return a === b;
}

// Functions that every program can use. „count“ is how many values they need.
const BUILT_IN = {
  broj: { shown: "broj", count: 1, run: ([value], line) => {
    const number = Number(String(show(value)).trim().replace(",", "."));
    if (String(value).trim() === "" || Number.isNaN(number)) {
      throw new KaziError(line, `Od „${show(value)}“ ne može da se napravi broj.`);
    }
    return number;
  } },
  tekst: { shown: "tekst", count: 1, run: ([value]) => show(value) },
  duzina: { shown: "dužina", count: 1, run: ([value], line) => {
    if (typeof value !== "string" && !Array.isArray(value)) throw new KaziError(line, `Dužinu imaju tekst i lista, a ovo je ${kindOf(value)}.`);
    return value.length;
  } },
  dodaj: { shown: "dodaj", count: 2, run: ([list, value], line) => {
    if (!Array.isArray(list)) throw new KaziError(line, `„dodaj“ radi sa listom, a ovo je ${kindOf(list)}.`);
    list.push(value);
    return list;
  } },
  slucajno: { shown: "slučajno", count: 2, run: ([from, to], line, random) => {
    needNumber(from, line, "slučajno");
    needNumber(to, line, "slučajno");
    return Math.floor(random() * (to - from + 1)) + from;
  } },
  koren: { shown: "koren", count: 1, run: ([x], line) => {
    needNumber(x, line, "koren");
    if (x < 0) throw new KaziError(line, "Negativan broj nema koren.");
    return Math.sqrt(x);
  } },
  zaokruzi: { shown: "zaokruži", count: 1, run: ([x], line) => {
    needNumber(x, line, "zaokruži");
    return Math.round(x);
  } },
  velika: { shown: "velika", count: 1, run: ([value]) => show(value).toUpperCase() },
};

function needNumber(value, line, who) {
  if (typeof value !== "number") {
    const hint = typeof value === "string" ? "Tekst možeš da pretvoriš u broj sa: broj(...)" : "";
    throw new KaziError(line, `„${who}“ radi sa brojevima, a „${show(value)}“ je ${kindOf(value)}.`, hint);
  }
  return value;
}

// Runs a program. It pauses with one of these messages:
//   { type: "step", line }          one statement is done
//   { type: "say", text }           print something
//   { type: "ask", text }           wait for an answer, continue with next(answer)
//   { type: "draw", name, values }  a command for the turtle
function* run(source, { random = Math.random } = {}) {
  const program = parse(tokenize(source));
  const globals = new Map();                 // name -> { shown, value }
  const functions = new Map();
  let locals = null;                         // the variables of the function that is running now
  let depth = 0;

  // Functions can be used before the line where they are written.
  for (const statement of program) {
    if (statement.type === "function") functions.set(statement.name, statement);
  }

  function find(name) {
    if (locals && locals.has(name)) return locals.get(name);
    return globals.get(name);
  }
  function create(name, shown, value) {
    (locals ?? globals).set(name, { shown, value });
  }
  function allNames() {
    const names = {};
    for (const scope of [globals, locals ?? new Map()]) for (const [name, { shown }] of scope) names[name] = shown;
    return names;
  }

  // ---------- Statements ----------

  function* block(statements) {
    for (const statement of statements) {
      yield { type: "step", line: statement.line, globals, locals };
      const signal = yield* execute(statement);
      if (signal) return signal;
    }
  }

  function* execute(node) {
    const { line } = node;
    switch (node.type) {
      case "create":
        create(node.name, node.shown, yield* evaluate(node.value));
        return;
      case "assign": {
        const { target } = node;
        const value = yield* evaluate(node.value);
        if (target.type === "variable") {
          const variable = find(target.name);
          if (!variable) {
            throw new KaziError(line, `Promenljiva „${target.shown}“ još ne postoji.`,
              didYouMean(target.name, allNames()) || `Napravi je sa: neka ${target.shown} = ...`);
          }
          variable.value = value;
        } else {
          const list = yield* evaluate(target.list);
          const index = yield* evaluate(target.index);
          list[checkIndex(list, index, line)] = value;
        }
        return;
      }
      case "say":
        yield { type: "say", text: show(yield* evaluate(node.value)) };
        return;
      case "if":
        return yield* block((yield* truth(node.condition)) ? node.then : node.otherwise);
      case "while":
        while (yield* truth(node.condition)) {
          const signal = yield* block(node.body);
          if (signal instanceof Break) break;
          if (signal instanceof Return) return signal;
          yield { type: "step", line, globals, locals };
        }
        return;
      case "repeat": {
        const times = needNumber(yield* evaluate(node.times), line, "ponovi");
        for (let i = 0; i < times; i++) {
          const signal = yield* block(node.body);
          if (signal instanceof Break) break;
          if (signal instanceof Return) return signal;
        }
        return;
      }
      case "for": {
        const from = needNumber(yield* evaluate(node.from), line, "za");
        const to = needNumber(yield* evaluate(node.to), line, "za");
        const step = node.step ? needNumber(yield* evaluate(node.step), line, "korak") : from <= to ? 1 : -1;
        if (step === 0) throw new KaziError(line, "Korak ne može da bude 0, petlja se nikad ne bi završila.");
        for (let i = 0; step > 0 ? from + i * step <= to : from + i * step >= to; i++) {
          create(node.name, node.shown, from + i * step);
          const signal = yield* block(node.body);
          if (signal instanceof Break) break;
          if (signal instanceof Return) return signal;
        }
        return;
      }
      case "for each": {
        const list = yield* evaluate(node.list);
        if (!Array.isArray(list) && typeof list !== "string") throw new KaziError(line, `„za svako“ ide kroz listu ili tekst, a ovo je ${kindOf(list)}.`);
        for (const value of [...list]) {
          create(node.name, node.shown, value);
          const signal = yield* block(node.body);
          if (signal instanceof Break) break;
          if (signal instanceof Return) return signal;
        }
        return;
      }
      case "function":
        functions.set(node.name, node);
        return;
      case "return":
        if (!locals) throw new KaziError(line, "„vrati“ može da stoji samo u funkciji.");
        return new Return(node.value ? yield* evaluate(node.value) : null);
      case "break": return new Break();
      case "continue": return new Continue();
      case "just call":
        yield* evaluate(node.call);
        return;
      case "command": {
        const values = [];
        for (const value of node.values) values.push(yield* evaluate(value));
        if (node.name !== "boja") values.forEach((v) => needNumber(v, line, COMMAND_NAMES[node.name] ?? node.name));
        yield { type: "draw", name: node.name, values, line };
      }
    }
  }

  // ---------- Values ----------

  function* truth(node) {
    const value = yield* evaluate(node);
    if (typeof value !== "boolean") {
      throw new KaziError(node.line, `Uslov mora da bude tačan ili netačan, a „${show(value)}“ je ${kindOf(value)}.`, "Na primer: ako broj > 5");
    }
    return value;
  }

  // Lists start from 1: the first item is lista[1].
  function checkIndex(list, index, line) {
    if (!Array.isArray(list) && typeof list !== "string") throw new KaziError(line, `Uglaste zagrade idu uz listu ili tekst, a ovo je ${kindOf(list)}.`);
    needNumber(index, line, "redni broj");
    if (index < 1 || index > list.length || !Number.isInteger(index)) {
      const hint = list.length ? `Redni brojevi idu od 1 do ${list.length}.` : "Lista je prazna.";
      throw new KaziError(line, `Ne postoji element sa rednim brojem ${show(index)}.`, hint);
    }
    return index - 1;
  }

  function* evaluate(node) {
    const { line } = node;
    switch (node.type) {
      case "number": case "text": case "truth": return node.value;
      case "variable": {
        const variable = find(node.name);
        if (variable) return variable.value;
        if (functions.has(node.name) || node.name in BUILT_IN) {
          throw new KaziError(line, `„${node.shown}“ je funkcija, treba joj zagrada.`, `Na primer: ${node.shown}(...)`);
        }
        throw new KaziError(line, `Ne znam šta je „${node.shown}“.`, didYouMean(node.name, allNames()) || "Ako je to tekst, stavi ga u navodnike.");
      }
      case "list": {
        const values = [];
        for (const value of node.values) values.push(yield* evaluate(value));
        return values;
      }
      case "item": {
        const list = yield* evaluate(node.list);
        return list[checkIndex(list, yield* evaluate(node.index), line)];
      }
      case "minus": return -needNumber(yield* evaluate(node.value), line, "-");
      case "not": return !(yield* truth(node.value));
      case "operation": return yield* operation(node);
      case "call": return yield* call(node);
    }
  }

  function* operation(node) {
    const { sign, line } = node;
    if (sign === "and") return (yield* truth(node.left)) && (yield* truth(node.right));
    if (sign === "or") return (yield* truth(node.left)) || (yield* truth(node.right));

    const a = yield* evaluate(node.left), b = yield* evaluate(node.right);
    if (sign === "==") return sameValue(a, b);
    if (sign === "!=") return !sameValue(a, b);
    if (sign === "+" && (typeof a === "string" || typeof b === "string")) return show(a) + show(b);
    if (sign === "+" && Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
    if (typeof a === "string" && typeof b === "string" && "<>=".includes(sign[0])) {
      const order = a.localeCompare(b, "sr");
      return { "<": order < 0, ">": order > 0, "<=": order <= 0, ">=": order >= 0 }[sign];
    }
    needNumber(a, line, sign);
    needNumber(b, line, sign);
    switch (sign) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/": case "%":
        if (b === 0) throw new KaziError(line, "Deljenje nulom nije moguće.");
        return sign === "/" ? a / b : ((a % b) + b) % b;
      case "<": return a < b;
      case ">": return a > b;
      case "<=": return a <= b;
      case ">=": return a >= b;
    }
  }

  function* call(node) {
    const { name, shown, line } = node;
    const values = [];
    for (const value of node.values) values.push(yield* evaluate(value));

    if (name === "pitaj") return yield { type: "ask", text: values.length ? show(values[0]) : "" };

    const own = functions.get(name);
    if (!own) {
      const tool = BUILT_IN[name];
      if (!tool) {
        const known = Object.fromEntries([...functions.values()].map((f) => [f.name, f.shown]).concat(Object.entries(BUILT_IN).map(([k, t]) => [k, t.shown]), [["pitaj", "pitaj"]]));
        throw new KaziError(line, `Ne postoji funkcija „${shown}“.`, didYouMean(name, known));
      }
      if (values.length !== tool.count) throw new KaziError(line, `Funkciji „${tool.shown}“ treba ${tool.count}, a dobila je ${values.length}.`, "Broje se vrednosti u zagradi.");
      return tool.run(values, line, random);
    }

    if (values.length !== own.inputs.length) throw new KaziError(line, `Funkciji „${own.shown}“ treba ${own.inputs.length}, a dobila je ${values.length}.`, "Broje se vrednosti u zagradi.");
    if (++depth > 400) throw new KaziError(line, `Funkcija „${own.shown}“ poziva samu sebe previše puta.`, "Proveri da li ima uslov kad treba da stane.");

    const before = locals;
    locals = new Map(own.inputs.map((input, i) => [input.value, { shown: input.shown, value: values[i] }]));
    const signal = yield* block(own.body);
    locals = before;
    depth--;
    return signal instanceof Return ? signal.value : null;
  }

  const signal = yield* block(program);
  if (signal instanceof Break || signal instanceof Continue) {
    throw new KaziError(1, "„prekini“ i „preskoči“ mogu da stoje samo u petlji.");
  }
}

if (typeof module !== "undefined") module.exports = { run, show };
