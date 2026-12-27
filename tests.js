// tests.js - checks the language. Run it with:  node tests.js
const { run } = require("./interpreter.js");

// Runs a program and returns everything it printed, drew, or the message of its mistake.
function result(source, answers = []) {
  const out = [];
  try {
    const program = run(source, { random: () => 0.5 });
    let step = program.next();
    while (!step.done) {
      const { type } = step.value;
      if (type === "say") out.push(step.value.text);
      if (type === "draw") out.push([step.value.name, ...step.value.values].join(" "));
      step = program.next(type === "ask" ? answers.shift() : undefined);
    }
  } catch (error) {
    if (!("hint" in error)) throw error;
    out.push(`red ${error.line}: ${error.message}${error.hint ? " " + error.hint : ""}`);
  }
  return out.join(" | ");
}

const TESTS = [
  // Printing and numbers
  ['kaži "Zdravo"', "Zdravo"],
  ["kaži 2 + 3 * 4", "14"],
  ["kaži (2 + 3) * 4", "20"],
  ["kaži 0.1 + 0.2", "0.3"],
  ["kaži -3 + 5", "2"],
  ["kaži 10 - 3 - 2", "5"],
  ["kaži 17 % 5", "2"],
  ["kaži -1 % 5", "4"],
  ['kaži "Imam " + 20 + " godina"', "Imam 20 godina"],
  ["kaži 5 # ovo je komentar", "5"],

  // Three ways to write the same thing
  ['KAZI "a"', "a"],
  ['кажи "а"', "а"],
  ["neka broj = 4\nкажи број", "4"],
  ["neka šifra = 7\nkaži sifra", "7"],

  // Variables
  ["neka a = 1\na = a + 1\nkaži a", "2"],
  ['neka ime = pitaj("Ime?")\nkaži "Zdravo " + ime', "Zdravo Ana", ["Ana"]],
  ['neka g = broj(pitaj("?"))\nkaži g + 1', "3.5", ["2,5"]],

  // Conditions
  ["ako 3 > 2\n kaži 1\ninače\n kaži 2\nkraj", "1"],
  ["neka x = 2\nako x = 1\n kaži 1\ninače ako x je 2\n kaži 2\ninače\n kaži 3\nkraj", "2"],
  ["ako tačno i nije netačno\n kaži 1\nkraj", "1"],
  ["ako 1 > 2 ili 2 > 1\n kaži 1\nkraj", "1"],
  ['neka ime = "Ana"\nako ime nije "Eva"\n kaži 1\nkraj', "1"],
  ['kaži "auto" < "brod"', "tačno"],

  // Loops
  ["ponovi 3 puta\n kaži 1\nkraj", "1 | 1 | 1"],
  ["za b od 1 do 3\n kaži b\nkraj", "1 | 2 | 3"],
  ["za b od 3 do 1\n kaži b\nkraj", "3 | 2 | 1"],
  ["za b od 0 do 1 korak 0.5\n kaži b\nkraj", "0 | 0.5 | 1"],
  ["neka x = 3\ndok x > 0\n kaži x\n x = x - 1\nkraj", "3 | 2 | 1"],
  ["za b od 1 do 9\n ako b > 2\n  prekini\n kraj\n kaži b\nkraj", "1 | 2"],
  ["za b od 1 do 3\n ako b = 2\n  preskoči\n kraj\n kaži b\nkraj", "1 | 3"],
  ['za svako ime iz ["Ana", "Eva"]\n kaži ime\nkraj', "Ana | Eva"],

  // Lists
  ["neka l = [5, 6, 7]\nkaži l[1]\nkaži dužina(l)", "5 | 3"],
  ["neka l = [1]\ndodaj(l, 2)\nl[1] = 9\nkaži l", "[9, 2]"],
  ["kaži [1, 2] + [3]", "[1, 2, 3]"],
  ['kaži "Kaži"[1]', "K"],

  // Functions
  ["funkcija duplo(x)\n vrati x * 2\nkraj\nkaži duplo(4)", "8"],
  ["kaži f(5)\nfunkcija f(n)\n ako n < 2\n  vrati 1\n kraj\n vrati n * f(n - 1)\nkraj", "120"],
  ["neka x = 1\nfunkcija f()\n neka x = 5\nkraj\nf()\nkaži x", "1"],
  ["neka x = 1\nfunkcija f()\n x = 5\nkraj\nf()\nkaži x", "5"],
  ["funkcija f()\n za b od 1 do 9\n  ako b = 3\n   vrati b\n  kraj\n kraj\nkraj\nkaži f()", "3"],
  ["kaži slučajno(1, 10)\nkaži koren(81)\nkaži zaokruži(2.6)", "6 | 9 | 3"],

  // Drawing
  ['boja "crvena"\nnapred 50\ndesno 90\nidi 1, 2\npodigni', "boja crvena | napred 50 | desno 90 | idi 1 2 | podigni"],

  // Mistakes: the message must name the right line and help
  ['kaži "a"\nkazii "b"', "red 2: Ne razumem naredbu „kazii“. Možda je trebalo „kaži“?"],
  ["neka zbir = 1\nkaži zbirr", "red 2: Ne znam šta je „zbirr“. Možda je trebalo „zbir“?"],
  ["x = 5", "red 1: Promenljiva „x“ još ne postoji. Napravi je sa: neka x = ..."],
  ["neka i = 5", "red 1: Reč „i“ je zauzeta, ne može da bude ime. Reč „i“ znači „i jedno i drugo“. Probaj ime „broj“."],
  ["ako 1 > 0\nkaži 1", "red 1: Blok „ako“ iz reda 1 nije zatvoren. Dodaj „kraj“ na mestu gde se završava."],
  ["kaži 1\nkraj", "red 2: Ovaj „kraj“ je višak, nema šta da zatvori."],
  ['kaži "a', "red 1: Tekst nije zatvoren. Dodaj navodnik \" na kraj teksta."],
  ["kaži 1 / 0", "red 1: Deljenje nulom nije moguće."],
  ["kaži (1 + 2", "red 1: Zagrada nije zatvorena."],
  ['kaži "3" * 2', "red 1: „*“ radi sa brojevima, a „3“ je tekst. Tekst možeš da pretvoriš u broj sa: broj(...)"],
  ["neka l = [1, 2]\nkaži l[3]", "red 2: Ne postoji element sa rednim brojem 3. Redni brojevi idu od 1 do 2."],
  ["ako 5\nkaži 1\nkraj", "red 1: Uslov mora da bude tačan ili netačan, a „5“ je broj. Na primer: ako broj > 5"],
  ["funkcija f()\n f()\nkraj\nf()", "red 2: Funkcija „f“ poziva samu sebe previše puta. Proveri da li ima uslov kad treba da stane."],
  ["ponovi 4\nkaži 1\nkraj", "red 1: Posle broja treba reč „puta“, na primer: ponovi 4 puta"],
  ["napred", "red 1: Naredba „napred“ traži jednu vrednost."],
  ["kaži duzin([1])", "red 1: Ne postoji funkcija „duzin“. Možda je trebalo „dužina“?"],
  ["vrati 5", "red 1: „vrati“ može da stoji samo u funkciji."],
  ["kaži 5 $ 3", "red 1: Ne razumem znak „$“."],
];

let passed = 0;
for (const [source, expected, answers] of TESTS) {
  const got = result(source, answers ? [...answers] : []);
  if (got === expected) passed++;
  else console.log(`NOT CORRECT:\n${source}\n  expected: ${expected}\n  got:      ${got}\n`);
}
console.log(`${passed} of ${TESTS.length} tests passed.`);
process.exitCode = passed === TESTS.length ? 0 : 1;
