/**
 * Unit checks for the Python tokenizer.
 * Run with: npx tsx src/lib/pythonTokens.test.ts  (or via node --experimental-strip-types)
 */

import { tokenizeLine } from "./pythonTokens.ts";

function render(line: string): string {
  return tokenizeLine(line)
    .map((t) => `${t.type}:${t.value}`)
    .join("|");
}

const cases: Array<[string, string]> = [
  ["x = 1", "identifier:x|whitespace: |operator:=|whitespace: |number:1"],
  [
    "def binary_search(arr: list[int], target: int) -> int:",
    "keyword:def|whitespace: |identifier:binary_search|punctuation:(|identifier:arr|punctuation::|whitespace: |builtin:list|punctuation:[|builtin:int|punctuation:],|whitespace: |identifier:target|punctuation::|whitespace: |builtin:int|punctuation:)|whitespace: |operator:->|whitespace: |builtin:int|punctuation::",
  ],
  ['s = "hello"', "identifier:s|whitespace: |operator:=|whitespace: |string:\"hello\""],
  ["# a comment", "comment:# a comment"],
  ["return None", "keyword:return|whitespace: |keyword:None"],
  [
    "if x > 5:",
    "keyword:if|whitespace: |identifier:x|whitespace: |operator:>|whitespace: |number:5|punctuation::",
  ],
  [
    'print("hi")',
    "builtin:print|punctuation:(|string:\"hi\"|punctuation:)",
  ],
  ["@dataclass", "decorator:@dataclass"],
  [
    'doc = """triple"""',
    "identifier:doc|whitespace: |operator:=|whitespace: |string:\"\"\"triple\"\"\"",
  ],
  ["x = 0xFF", "identifier:x|whitespace: |operator:=|whitespace: |number:0xFF"],
  ["x = 1.5e3", "identifier:x|whitespace: |operator:=|whitespace: |number:1.5e3"],
  ["arr[0]", "identifier:arr|punctuation:[|number:0|punctuation:]"],
  ["", ""],
];

let failures = 0;
for (const [input, expected] of cases) {
  const actual = render(input);
  if (actual !== expected) {
    failures += 1;
    console.error(`FAIL  ${JSON.stringify(input)}`);
    console.error(`  expected: ${expected}`);
    console.error(`  actual:   ${actual}`);
  }
}

// The concatenation of all token values must always reproduce the source line.
const samples = [
  "def f(x: int) -> int:",
  '    """Docstring."""',
  "    return x * 2  # doubled",
  "    s = 'it\\'s'",
  "    a = [1, 2, 3]",
];
for (const sample of samples) {
  const joined = tokenizeLine(sample)
    .map((t) => t.value)
    .join("");
  if (joined !== sample) {
    failures += 1;
    console.error(`FAIL round-trip for ${JSON.stringify(sample)} -> ${JSON.stringify(joined)}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} tokenizer check(s) failed`);
  process.exit(1);
}
console.log(`All ${cases.length + samples.length} tokenizer checks passed`);
