// lexer.js - step 1: cuts the text of a program into words, numbers and signs (tokens).
// kaži "Zdravo" + ime   becomes   [word kaži] [text Zdravo] [sign +] [word ime]

// Every mistake in a program becomes a KaziError with the number of the line and a friendly message.
class KaziError extends Error {
  constructor(line, message, hint = "") {
    super(message);
    this.line = line;
    this.hint = hint;
  }
}

const CYRILLIC = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj",
  м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s",
};
const ACCENTS = { š: "s", đ: "dj", č: "c", ć: "c", ž: "z" };

// The language does not care how you type: kaži, kazi, KAŽI and кажи are the same word.
function plain(word) {
  return [...word.toLowerCase()].map((letter) => CYRILLIC[letter] ?? ACCENTS[letter] ?? letter).join("");
}

const SIGNS = ["==", "!=", "<=", ">=", "+", "-", "*", "/", "%", "(", ")", "[", "]", ",", "=", "<", ">"];
const isLetter = (c) => /[\p{L}_]/u.test(c);
const isDigit = (c) => c >= "0" && c <= "9";

function tokenize(source) {
  const tokens = [];
  let i = 0, line = 1;
  const add = (type, value, shown = value) => tokens.push({ type, value, shown, line });

  while (i < source.length) {
    const c = source[i];
    if (c === "\n") {
      add("end of line", "\n");
      line++;
      i++;
    } else if (/\s/.test(c)) {
      i++;
    } else if (c === "#") {                                    // a comment goes to the end of the line
      while (i < source.length && source[i] !== "\n") i++;
    } else if (isDigit(c)) {
      let start = i;
      while (i < source.length && (isDigit(source[i]) || (source[i] === "." && isDigit(source[i + 1] ?? "")))) i++;
      const number = Number(source.slice(start, i));
      if (Number.isNaN(number)) throw new KaziError(line, `„${source.slice(start, i)}“ nije ispravan broj.`);
      add("number", number, source.slice(start, i));
    } else if (isLetter(c)) {
      let start = i;
      while (i < source.length && (isLetter(source[i]) || isDigit(source[i]))) i++;
      const word = source.slice(start, i);
      add("word", plain(word), word);
    } else if ('"„“”'.includes(c)) {
      let end = i + 1;
      while (end < source.length && !'"“”'.includes(source[end]) && source[end] !== "\n") end++;
      if (end >= source.length || source[end] === "\n") {
        throw new KaziError(line, "Tekst nije zatvoren.", "Dodaj navodnik \" na kraj teksta.");
      }
      add("text", source.slice(i + 1, end));
      i = end + 1;
    } else {
      const sign = SIGNS.find((s) => source.startsWith(s, i));
      if (!sign) throw new KaziError(line, `Ne razumem znak „${c}“.`);
      add("sign", sign);
      i += sign.length;
    }
  }
  add("end of line", "\n");
  add("end", "");
  return tokens;
}

if (typeof module !== "undefined") module.exports = { KaziError, plain, tokenize };
