// A small, safe arithmetic evaluator for the chatbot's `calculate` tool.
// No eval / Function: the expression is tokenised and parsed by hand (recursive descent),
// so only numbers, + − × ÷, ^, %, parentheses and a few named functions can run.
//
// Grammar:  expr := term (('+'|'-') term)*
//           term := unary (('*'|'/') unary)*
//           unary := ('-'|'+') unary | power        (so -x^2 = -(x^2), as in maths)
//           power := postfix ('^' unary)?           (right-associative: 2^3^2 = 2^9)
//           postfix := primary '%'?            (50% = 0.5)
//           primary := number | '(' expr ')' | func '(' expr (',' expr)* ')'

const FUNCS: Record<string, (...a: number[]) => number> = {
  round: (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d,
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  abs: (x) => Math.abs(x),
  sqrt: (x) => Math.sqrt(x),
};

type Tok = { t: "num"; v: number } | { t: "op"; v: string } | { t: "id"; v: string };

function tokenize(src: string): Tok[] {
  // Drop ₹ and digit-grouping commas (2,74,000) but keep commas that separate function arguments.
  const s = src.replace(/₹/g, "").replace(/(\d),(?=\d{2,3}(?!\d))/g, "$1").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new Error(`Bad number at "${s.slice(i, i + 8)}"`);
      out.push({ t: "num", v: Number(m[0]) });
      i += m[0].length;
    } else if (/[a-z]/i.test(c)) {
      const m = /^[a-z]+/i.exec(s.slice(i))!;
      out.push({ t: "id", v: m[0].toLowerCase() });
      i += m[0].length;
    } else if ("+-*/^%(),".includes(c)) {
      out.push({ t: "op", v: c });
      i++;
    } else {
      throw new Error(`Unexpected character "${c}"`);
    }
  }
  return out;
}

export function calculate(expression: string): number {
  if (expression.length > 300) throw new Error("Expression too long");
  const toks = tokenize(expression);
  let p = 0;
  const peek = () => toks[p];
  const take = (v?: string) => {
    const t = toks[p];
    if (!t || (v !== undefined && t.v !== v)) throw new Error(`Expected "${v ?? "value"}"`);
    p++;
    return t;
  };

  function expr(): number {
    let v = term();
    while (peek()?.t === "op" && (peek().v === "+" || peek().v === "-")) {
      const op = take().v;
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    while (peek()?.t === "op" && (peek().v === "*" || peek().v === "/")) {
      const op = take().v;
      const r = unary();
      if (op === "/" && r === 0) throw new Error("Division by zero");
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function power(): number {
    const b = postfix();
    if (peek()?.t === "op" && peek().v === "^") {
      take();
      return b ** unary();
    }
    return b;
  }
  function unary(): number {
    if (peek()?.t === "op" && (peek().v === "-" || peek().v === "+")) {
      const op = take().v;
      const v = unary();
      return op === "-" ? -v : v;
    }
    return power();
  }
  function postfix(): number {
    let v = primary();
    if (peek()?.t === "op" && peek().v === "%") {
      take();
      v = v / 100;
    }
    return v;
  }
  function primary(): number {
    const t = peek();
    if (!t) throw new Error("Unexpected end of expression");
    if (t.t === "num") {
      p++;
      return t.v;
    }
    if (t.t === "op" && t.v === "(") {
      take("(");
      const v = expr();
      take(")");
      return v;
    }
    if (t.t === "id") {
      const f = FUNCS[t.v];
      if (!f) throw new Error(`Unknown function "${t.v}"`);
      p++;
      take("(");
      const args = [expr()];
      while (peek()?.v === ",") {
        take(",");
        args.push(expr());
      }
      take(")");
      return f(...args);
    }
    throw new Error(`Unexpected "${t.v}"`);
  }

  const v = expr();
  if (p !== toks.length) throw new Error(`Unexpected "${toks[p].v}"`);
  if (!Number.isFinite(v)) throw new Error("Result is not a finite number");
  return v;
}
