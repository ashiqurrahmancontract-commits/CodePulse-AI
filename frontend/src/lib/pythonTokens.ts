/**
 * Minimal Python tokenizer used to render code line-by-line.
 *
 * Rendering each line as its own DOM row (instead of one blob of highlighted
 * markup) guarantees the clickable gutter and the code text share the exact
 * same geometry, so line highlights always line up.
 */

export type TokenType =
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "builtin"
  | "decorator"
  | "operator"
  | "punctuation"
  | "identifier"
  | "whitespace"
  | "text";

export interface Token {
  type: TokenType;
  value: string;
}

const KEYWORDS = new Set([
  "and", "as", "assert", "async", "await", "break", "class", "continue", "def",
  "del", "elif", "else", "except", "False", "finally", "for", "from", "global",
  "if", "import", "in", "is", "lambda", "None", "nonlocal", "not", "or", "pass",
  "raise", "return", "True", "try", "while", "with", "yield", "match", "case",
]);

/** Constants that Python spells in Title case — styled as keywords, not names. */
const CONSTANTS = new Set(["True", "False", "None"]);

const BUILTINS = new Set([
  "abs", "all", "any", "bool", "dict", "enumerate", "filter", "float", "frozenset",
  "int", "isinstance", "len", "list", "map", "max", "min", "next", "object",
  "open", "print", "range", "reversed", "round", "set", "sorted", "str", "sum",
  "super", "tuple", "type", "zip", "self", "cls",
]);

/** Tokenize a single line of Python source. */
export function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const push = (type: TokenType, value: string) => {
    if (!value) return;
    const last = tokens[tokens.length - 1];
    if (last && last.type === type) last.value += value;
    else tokens.push({ type, value });
  };

  while (i < line.length) {
    const char = line[i];

    // Whitespace.
    if (char === " " || char === "\t") {
      const match = line.slice(i).match(/^[ \t]+/);
      const value = match ? match[0] : char;
      push("whitespace", value);
      i += value.length;
      continue;
    }

    // Comment — runs to end of line.
    if (char === "#") {
      push("comment", line.slice(i));
      break;
    }

    // Triple-quoted string.
    if (line.startsWith('"""', i) || line.startsWith("'''", i)) {
      const quote = line.slice(i, i + 3);
      const end = line.indexOf(quote, i + 3);
      if (end === -1) {
        push("string", line.slice(i));
        i = line.length;
      } else {
        push("string", line.slice(i, end + 3));
        i = end + 3;
      }
      continue;
    }

    // Single-quoted string.
    if (char === '"' || char === "'") {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === char) {
          j += 1;
          break;
        }
        j += 1;
      }
      push("string", line.slice(i, Math.min(j, line.length)));
      i = j;
      continue;
    }

    // Decorator.
    if (char === "@" && /^[A-Za-z_]/.test(line[i + 1] ?? "")) {
      const match = line.slice(i).match(/^@[\w.]+/);
      if (match) {
        push("decorator", match[0]);
        i += match[0].length;
        continue;
      }
    }

    // Number.
    if (/[0-9]/.test(char) || (char === "." && /[0-9]/.test(line[i + 1] ?? ""))) {
      const match = line.slice(i).match(/^(0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(\.[0-9_]*)?([eE][+-]?[0-9_]+)?)/);
      if (match) {
        push("number", match[0]);
        i += match[0].length;
        continue;
      }
    }

    // Identifier / keyword.
    if (/[A-Za-z_]/.test(char)) {
      const match = line.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      const value = match ? match[0] : char;
      if (KEYWORDS.has(value)) push("keyword", value);
      else if (CONSTANTS.has(value)) push("keyword", value);
      else if (BUILTINS.has(value)) push("builtin", value);
      else push("identifier", value);
      i += value.length;
      continue;
    }

    // Operator vs punctuation.
    if (/[+\-*/%=<>!&|^~@]/.test(char)) {
      const match = line.slice(i).match(/^(->|==|!=|<=|>=|\*\*|\/\/|:=|\+=|-=|\*=|\/=|\|\||&&|<<|>>|[+\-*/%=<>!&|^~])/);
      const value = match ? match[0] : char;
      push("operator", value);
      i += value.length;
      continue;
    }

    // Brackets and grouping punctuation.
    if ("()[]{}".includes(char)) {
      push("punctuation", char);
      i += 1;
      continue;
    }

    push("punctuation", char);
    i += 1;
  }

  return tokens;
}

/** Tailwind class for each token type. */
export const TOKEN_CLASS: Record<TokenType, string> = {
  keyword: "text-[#7aa2f7]",
  string: "text-[#5cc9a7]",
  number: "text-[#e0913f]",
  comment: "text-[#55555f] italic",
  builtin: "text-[#c792ea]",
  decorator: "text-[#c792ea]",
  operator: "text-[#8ab4f8]",
  punctuation: "text-[#6d6d78]",
  identifier: "text-[#d6d6dd]",
  whitespace: "text-transparent",
  text: "text-[#d6d6dd]",
};
