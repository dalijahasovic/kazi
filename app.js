// app.js - the page: editor, buttons, turtle, variables and the tree.
const $ = (id) => document.getElementById(id);
const source = $("source");
const LINE = 26, PADDING = 12;                          // the same numbers as in style.css
const STEPS_PER_SECOND = [2, 8, 40, 300, 3000, Infinity];

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- The editor ----------

const CONTEXT_WORDS = ["puta", "od", "do", "korak", "svako", "svaki", "svaku", "iz", "u", "je"];

function colorize(text) {
  return text.replace(/(#.*)|(["„“”][^"“”\n]*["“”]?)|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\d_]*)|([&<>])/gu, (all, comment, string, number, word) => {
    if (comment) return `<span class="c">${escapeHtml(all)}</span>`;
    if (string) return `<span class="t">${escapeHtml(all)}</span>`;
    if (number) return `<span class="n">${all}</span>`;
    if (!word) return escapeHtml(all);
    const simple = plain(word);
    if (simple in RESERVED || CONTEXT_WORDS.includes(simple)) return `<span class="k">${all}</span>`;
    return simple in COMMANDS || simple in BUILT_IN || simple === "pitaj" ? `<span class="d">${all}</span>` : all;
  });
}

function refresh() {
  const lines = source.value.split("\n").length;
  $("numbers").textContent = Array.from({ length: lines }, (_, i) => i + 1).join("\n") + "\n\n";
  $("colors").innerHTML = colorize(source.value) + "\n\n";
  scroll();
  explain();
}

let marked = 0;

function mark(line, wrong = false) {
  marked = line;
  $("mark").hidden = !line;
  $("mark").className = wrong ? "wrong" : "";
  scroll();
}

function scroll() {
  $("colors").scrollTop = $("numbers").scrollTop = source.scrollTop;
  $("colors").scrollLeft = source.scrollLeft;
  $("mark").style.transform = `translateY(${PADDING + (marked - 1) * LINE - source.scrollTop}px)`;
}

function showLine(line) {
  const y = PADDING + (line - 1) * LINE;
  if (y < source.scrollTop || y > source.scrollTop + source.clientHeight - 2 * LINE) source.scrollTop = y - source.clientHeight / 2;
}

source.addEventListener("scroll", scroll);
source.addEventListener("input", () => {
  stop();
  mark(0);
  refresh();
  try {
    localStorage.setItem("kazi-program", source.value);
  } catch {
    // The browser does not allow saving. Everything else still works.
  }
});

// Enter keeps the indentation and adds two spaces after a line that opens a block.
source.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  const before = source.value.slice(0, source.selectionStart).split("\n").pop();
  const first = plain(before.trim().split(/[\s(]/)[0]);
  const deeper = ["ako", "inace", "dok", "za", "ponovi", "funkcija"].includes(first) ? "  " : "";
  document.execCommand("insertText", false, "\n" + before.match(/^\s*/)[0] + deeper);
});

// ---------- The turtle ----------

const HUES = {
  crvena: "#d92525", plava: "#1f5fd0", zelena: "#23873f", zuta: "#f0b400", narandzasta: "#ef7a1a", ljubicasta: "#7a3cc2",
  roze: "#ee6fa6", crna: "#1a1a1a", bela: "#ffffff", siva: "#8a8a8a", braon: "#7a4a24", tirkizna: "#12a3a3", zlatna: "#c99a1a",
};
const paper = $("paper").getContext("2d");
const drawing = document.createElement("canvas");       // the finished lines, without the turtle
drawing.width = drawing.height = 1200;
const ink = drawing.getContext("2d");
ink.setTransform(2, 0, 0, -2, 600, 600);                // the middle is 0, 0 and up is plus
ink.lineCap = ink.lineJoin = "round";
let turtle;

function resetTurtle() {
  turtle = { x: 0, y: 0, angle: 0, down: true, visible: true };
  ink.clearRect(-300, -300, 600, 600);
  ink.strokeStyle = HUES.crna;
  ink.lineWidth = 2;
}

function go(x, y) {
  if (turtle.down) {
    ink.beginPath();
    ink.moveTo(turtle.x, turtle.y);
    ink.lineTo(x, y);
    ink.stroke();
  }
  turtle.x = x;
  turtle.y = y;
}

function draw({ name, values: [a, b], line }) {
  const rad = turtle.angle * Math.PI / 180;
  switch (name) {
    case "napred": go(turtle.x + a * Math.sin(rad), turtle.y + a * Math.cos(rad)); break;
    case "nazad": go(turtle.x - a * Math.sin(rad), turtle.y - a * Math.cos(rad)); break;
    case "desno": turtle.angle += a; break;
    case "levo": turtle.angle -= a; break;
    case "okreni": turtle.angle = a; break;
    case "idi": go(a, b); break;
    case "krug":
      ink.beginPath();
      ink.arc(turtle.x, turtle.y, Math.abs(a), 0, 7);
      ink.stroke();
      break;
    case "debljina": ink.lineWidth = Math.max(0.2, a); break;
    case "podigni": turtle.down = false; break;
    case "spusti": turtle.down = true; break;
    case "obrisi": ink.clearRect(-300, -300, 600, 600); break;
    case "sakrij": turtle.visible = false; break;
    case "boja": {
      const known = typeof a === "number" ? `hsl(${a} 85% 48%)` : HUES[plain(String(a))];
      if (!known) {
        const names = Object.fromEntries(Object.keys(HUES).map((h) => [h, h]));
        throw new KaziError(line, `Ne znam boju „${a}“.`, didYouMean(plain(String(a)), names) || "Probaj: crvena, plava, zelena, žuta ili broj od 0 do 360.");
      }
      ink.strokeStyle = known;
    }
  }
}

function drawPaper() {
  paper.clearRect(0, 0, 1200, 1200);
  paper.drawImage(drawing, 0, 0);
  if (!turtle.visible) return;
  paper.save();
  paper.translate(600 + turtle.x * 2, 600 - turtle.y * 2);
  paper.rotate(turtle.angle * Math.PI / 180);
  paper.fillStyle = "#a8123e";
  paper.beginPath();
  paper.moveTo(0, -22);
  paper.lineTo(14, 14);
  paper.lineTo(0, 6);
  paper.lineTo(-14, 14);
  paper.fill();
  paper.restore();
}

// ---------- Running ----------

let program = null;          // the program that is running or paused
let waiting = false;         // is it waiting for an answer?
let playing = false;         // does it run by itself, or step by step?
let last = 0, owed = 0;
let state = null;            // the last message with variables

function start() {
  resetTurtle();
  $("output").innerHTML = "";
  $("question").hidden = true;
  $("note").textContent = "";
  waiting = false;
  state = null;
  program = run(source.value);
}

function stop() {
  program = null;
  playing = waiting = false;
  $("question").hidden = true;
  $("run").textContent = "Pokreni";
}

function print(text, isError = false, hint = "") {
  const row = document.createElement("div");
  if (isError) {
    row.className = "error";
    const title = document.createElement("b");
    title.textContent = text;
    row.append(title, hint);
  } else {
    row.textContent = text || "\u00a0";
  }
  $("output").append(row);
  while ($("output").children.length > 500) $("output").firstChild.remove();
  $("output").scrollTop = $("output").scrollHeight;
}

// Does one step. Returns false when the program is finished or has to wait.
function advance(answer) {
  try {
    const { value, done } = program.next(answer);
    if (done) {
      stop();
      mark(0);
      $("note").textContent = "Program je završen.";
      return false;
    }
    if (value.type === "step") state = value;
    if (value.type === "say") print(value.text);
    if (value.type === "draw") draw(value);
    if (value.type === "ask") {
      waiting = true;
      $("asked").textContent = value.text || "Odgovor:";
      $("question").hidden = false;
      $("answer").value = "";
      $("answer").focus();
      return false;
    }
    return true;
  } catch (error) {
    if (!(error instanceof KaziError)) throw error;
    print(`Red ${error.line}: ${error.message}`, true, error.hint);
    stop();
    mark(error.line, true);
    showLine(error.line);
    return false;
  }
}

function showState() {
  drawPaper();
  if (program && state) {
    mark(state.line);
    if (STEPS_PER_SECOND[$("speed").value] < 100 || !playing) showLine(state.line);
  }
  const rows = [];
  for (const scope of state ? [state.locals, state.globals] : []) {
    for (const { shown, value } of scope ? scope.values() : []) {
      const text = show(value);
      rows.push(`<span>${escapeHtml(shown)} = ${escapeHtml(text.length > 60 ? text.slice(0, 60) + "…" : text)}</span>`);
    }
  }
  $("variables").innerHTML = rows.slice(0, 40).join("");
}

function tick(time) {
  if (program && playing && !waiting) {
    const speed = STEPS_PER_SECOND[$("speed").value];
    owed = speed === Infinity ? 20000 : Math.min(owed + speed * Math.min(time - last, 100) / 1000, 5000);
    const deadline = performance.now() + 12;             // never hold the page longer than 12 ms
    let moved = false;
    while (owed >= 1 && performance.now() < deadline) {
      owed--;
      moved = true;
      if (!advance()) break;
    }
    if (moved) showState();
  }
  last = time;
  requestAnimationFrame(tick);
}

$("run").addEventListener("click", () => {
  if (playing) {
    stop();
    mark(0);
    $("note").textContent = "Zaustavljeno.";
    return;
  }
  if (!program) start();
  playing = true;
  owed = 1;
  $("run").textContent = "Stani";
});

$("step").addEventListener("click", () => {
  if (!program) start();
  playing = false;
  $("run").textContent = "Pokreni";
  if (waiting) return;
  // One press goes to the next statement, so printing and drawing do not need extra presses.
  while (program && advance()) if (state && state !== step.shown) break;
  step.shown = state;
  showState();
});
const step = { shown: null };

$("question").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!waiting) return;
  const answer = $("answer").value;
  waiting = false;
  $("question").hidden = true;
  print(`${$("asked").textContent} ${answer}`);
  advance(answer);
  showState();
});

// ---------- Examples and links ----------

$("examples").innerHTML = Object.keys(EXAMPLES).map((name) => `<button type="button">${name}</button>`).join("");

function open(text) {
  stop();
  mark(0);
  source.value = text;
  source.scrollTop = 0;
  refresh();
}

$("examples").addEventListener("click", (event) => {
  const text = EXAMPLES[event.target.textContent];
  if (!text) return;
  open(text);
  $("run").click();
});

// The whole program is written in the link, so no server is needed.
$("share").addEventListener("click", async () => {
  const bytes = new TextEncoder().encode(source.value);
  const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const link = location.href.split("#")[0] + "#" + code;
  try {
    await navigator.clipboard.writeText(link);
    $("note").textContent = "Link je kopiran. Ko ga otvori, videće tvoj program.";
  } catch {
    location.hash = code;
    $("note").textContent = "Link je sada u adresi na vrhu, kopiraj ga odatle.";
  }
});

function fromLink() {
  try {
    const code = location.hash.slice(1).replace(/-/g, "+").replace(/_/g, "/");
    if (!code) return null;
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

function saved() {
  try {
    return localStorage.getItem("kazi-program");
  } catch {
    return null;
  }
}

// ---------- Dictionary ----------

const WORDS = [
  ["neka broj = 5", "napravi promenljivu"], ['kaži "Zdravo"', "ispiši (print)"], ['pitaj("Ime?")', "pitaj korisnika (input)"],
  ["ako ... inače ... kraj", "uslov (if, else)"], ["ponovi 4 puta", "ponovi blok"], ["za broj od 1 do 10", "petlja (for)"],
  ["za svako ime iz lista", "prođi kroz listu"], ["dok broj > 0", "petlja (while)"], ["prekini, preskoči", "break, continue"],
  ["funkcija duplo(x)", "napravi funkciju (def)"], ["vrati x * 2", "rezultat funkcije (return)"], ["i, ili, nije", "and, or, not"],
  ["tačno, netačno", "true, false"], ["[1, 2, 3]", "lista, prvi element je lista[1]"], ["dodaj(lista, 4)", "dodaj na kraj liste"],
  ["dužina(lista)", "koliko ima elemenata"], ["slučajno(1, 6)", "slučajan broj"], ["broj(tekst)", "pretvori tekst u broj"],
  ["napred 100, nazad 50", "pomeri olovku"], ["levo 90, desno 90", "okreni se"], ['boja "plava"', "ime boje ili broj od 0 do 360"],
  ["debljina 3, krug 40", "debljina linije, krug"], ["podigni, spusti", "podigni ili spusti olovku"], ["idi 0, 100", "idi na mesto (x, y)"],
];
$("words").innerHTML = WORDS.map(([code, text]) => `<div><code>${escapeHtml(code)}</code><span>${text}</span></div>`).join("");

// ---------- Tokens and the tree ----------

const NAMES = {
  create: "napravi", assign: "promeni", say: "kaži", if: "ako", while: "dok", repeat: "ponovi", for: "za", "for each": "za svako",
  function: "funkcija", return: "vrati", break: "prekini", continue: "preskoči", call: "pozovi", command: "naredba",
  number: "broj", text: "tekst", truth: "istina", variable: "promenljiva", list: "lista", item: "element", minus: "minus", not: "nije", operation: "",
};
const PARTS = { condition: "uslov", then: "onda", otherwise: "inače", body: "blok", times: "koliko puta", from: "od", to: "do", step: "korak" };
const SHOWN_SIGNS = { and: "i", or: "ili" };

function branch(node) {
  if (node.type === "just call") return branch(node.call);
  const kids = [];
  for (const [key, value] of Object.entries(node)) {
    if (Array.isArray(value) && key !== "inputs") {
      if (!value.length) continue;
      const inside = value.map(branch).join("");
      kids.push(PARTS[key] ? `<li class="quiet">${PARTS[key]}<ul>${inside}</ul></li>` : inside);
    } else if (value && typeof value === "object" && value.type) {
      kids.push(PARTS[key] ? `<li class="quiet">${PARTS[key]}<ul>${branch(value)}</ul></li>` : branch(value));
    }
  }
  const detail = node.type === "operation" ? SHOWN_SIGNS[node.sign] ?? node.sign
    : ["number", "text", "truth"].includes(node.type) ? show(node.value)
    : node.shown ?? (node.type === "command" ? node.name : "");
  return `<li>${NAMES[node.type]} <b>${escapeHtml(String(detail))}</b>${kids.length ? `<ul>${kids.join("")}</ul>` : ""}</li>`;
}

function explain() {
  try {
    const tokens = tokenize(source.value);
    const classes = { number: "n", text: "t" };
    $("tokens").innerHTML = tokens.filter((t) => !t.type.startsWith("end")).slice(0, 300).map((t) =>
      `<span class="${classes[t.type] ?? (t.value in RESERVED ? "k" : "")}">${escapeHtml(String(t.shown))}</span>`).join("");
    $("tree").innerHTML = `<ul>${parse(tokens).map(branch).join("")}</ul>`;
  } catch (error) {
    if (!(error instanceof KaziError)) throw error;
    $("tree").textContent = `Stablo se pravi kad program bude ispravan. Red ${error.line}: ${error.message}`;
  }
}

// ---------- Start ----------

const shared = fromLink();
open(shared ?? saved() ?? EXAMPLES["Pahulja"]);
resetTurtle();
drawPaper();
requestAnimationFrame(tick);
if (shared === null) $("run").click();                    // a program from a link waits for you to press „Pokreni“
window.addEventListener("hashchange", () => {
  const text = fromLink();
  if (text !== null && text !== source.value) open(text);
});
