import {
  findNodeWithPath,
  isExponentIntExpr,
  type Factor,
  type Guard,
  type IntExpr,
  type PowNode,
  type SpnfNode,
  type SpnfRoot,
} from '@/lib/nt/spnf/ast';
import { KatexInline } from './MathText';

export interface AstBreadcrumbProps {
  root: SpnfRoot;
  selectedId: string | null;
  secondaryId?: string | null;
  onSelect: (nodeId: string) => void;
  onHover?: (nodeId: string | null) => void;
}

const PRIM_LATEX: Record<string, string> = {
  mu: '\\mu',
  mu2: '\\mu^2',
  phi: '\\varphi',
  id: '\\mathrm{id}',
  id2: '\\mathrm{id}_2',
  eps: '\\varepsilon',
  one: '\\mathbf{1}',
  d: 'd',
  sigma: '\\sigma_1',
  gcd: '\\gcd',
  lcm: '\\mathrm{lcm}',
  fib: '\\mathrm{Fib}',
  pow2: '2',
};

function intExprToLatex(expr: IntExpr): string {
  switch (expr.kind) {
    case 'const':
      return `${expr.value}`;
    case 'var':
    case 'param':
      return expr.name;
    case 'add':
      return `${intExprToLatex(expr.left)}+${intExprToLatex(expr.right)}`;
    case 'sub':
      return `${intExprToLatex(expr.left)}-${intExprToLatex(expr.right)}`;
    case 'mul':
      return `${intExprToLatex(expr.left)}\\cdot ${intExprToLatex(expr.right)}`;
    case 'div':
      return `${intExprToLatex(expr.num)}/${intExprToLatex(expr.den)}`;
    case 'floorDiv':
      return `\\lfloor ${intExprToLatex(expr.num)}/${intExprToLatex(expr.den)} \\rfloor`;
    case 'mod':
      return `${intExprToLatex(expr.num)}\\bmod ${intExprToLatex(expr.den)}`;
    case 'min':
      return `\\min(${expr.args.map(intExprToLatex).join(',')})`;
    case 'gcd':
      return `\\gcd(${intExprToLatex(expr.a)},${intExprToLatex(expr.b)})`;
    case 'lcm':
      return `\\mathrm{lcm}(${intExprToLatex(expr.a)},${intExprToLatex(expr.b)})`;
    case 'sqrt_floor':
      return `\\lfloor \\sqrt{${intExprToLatex(expr.arg)}} \\rfloor`;
    case 'sum_pair_pow':
      return `(${intExprToLatex(expr.a)}+${intExprToLatex(expr.b)})^{${expr.exp}}`;
  }
}

function guardToLatex(g: Guard): string {
  switch (g.kind) {
    case 'gcd_eq':
      return `\\gcd(${intExprToLatex(g.a)},${intExprToLatex(g.b)})=${intExprToLatex(g.value)}`;
    case 'gcd_neq':
      return `\\gcd(${intExprToLatex(g.a)},${intExprToLatex(g.b)})\\neq ${intExprToLatex(g.value)}`;
    case 'gcd_prime':
      return `\\gcd(${intExprToLatex(g.a)},${intExprToLatex(g.b)}) \\in \\mathbb{P}`;
    case 'divides':
      return `${intExprToLatex(g.divisor)} \\mid ${intExprToLatex(g.dividend)}`;
    case 'square_divides':
      return `${intExprToLatex(g.divisor)}^2 \\mid ${intExprToLatex(g.dividend)}`;
    case 'is_prime':
      return `${intExprToLatex(g.value)} \\in \\mathbb{P}`;
  }
}

function formatCompactFactor(node: Factor): string {
  switch (node.kind) {
    case 'sum':
      return `\\sum_{${node.variable}}`;
    case 'big_prod':
      return `\\prod_{${node.variable}}`;
    case 'prim':
      return `${PRIM_LATEX[node.fn] ?? node.fn}(${node.args.map(intExprToLatex).join(',')})`;
    case 'folded_conv':
    case 'folded_prod_conv':
      return node.latex;
    case 'closed_sum':
      if (node.fn === 'D') return `D(${intExprToLatex(node.upper)})`;
      if (node.fn === 'Factorial') return `(${intExprToLatex(node.upper)})!`;
      if (node.fn === 'PhiPrefixSym') return `2S_{\\varphi}(${intExprToLatex(node.upper)})-1`;
      if (node.fn === 'SumPairPowClosed')
        return `G_{${node.power ?? 2}}(${intExprToLatex(node.upper)})`;
      return `${node.fn[0]}_${node.fn[1]}(${intExprToLatex(node.upper)})`;
    case 'int_atom':
      return intExprToLatex(node.expr);
    case 'guard_indicator':
      return `[${guardToLatex(node.guard)}]`;
    case 'pow':
      return formatPowLatex(node);
  }
}

function formatPowLatex(node: PowNode): string {
  const baseTex = formatCompactFactor(node.base);
  const wrap =
    node.base.kind === 'big_prod' ||
    node.base.kind === 'sum' ||
    node.base.kind === 'pow' ||
    (node.base.kind === 'closed_sum' &&
      (node.base.fn === 'Factorial' || node.base.fn === 'PhiPrefixSym'));
  const expTex = isExponentIntExpr(node.exponent)
    ? intExprToLatex(node.exponent)
    : node.exponent.kind === 'sum'
      ? '\\sum'
      : node.exponent.factors.length <= 2
        ? node.exponent.factors.map(formatCompactFactor).join('\\cdot ')
        : '\\cdots';
  return `${wrap ? `(${baseTex})` : baseTex}^{${expTex}}`;
}

function formatNodeLatex(node: SpnfNode): string {
  switch (node.kind) {
    case 'sum': {
      if (node.domain.kind === 'range') {
        return `\\sum_{${node.variable}=${intExprToLatex(node.domain.from)}}^{${intExprToLatex(node.domain.to)}}`;
      }
      if (node.domain.kind === 'divisors') {
        return `\\sum_{${node.variable} \\mid ${intExprToLatex(node.domain.of)}}`;
      }
      return `\\sum_{${node.variable} \\in \\mathbb{P}}^{${intExprToLatex(node.domain.to)}}`;
    }
    case 'big_prod': {
      if (node.domain.kind === 'range') {
        return `\\prod_{${node.variable}=${intExprToLatex(node.domain.from)}}^{${intExprToLatex(node.domain.to)}}`;
      }
      if (node.domain.kind === 'divisors') {
        return `\\prod_{${node.variable} \\mid ${intExprToLatex(node.domain.of)}}`;
      }
      return `\\prod_{${node.variable} \\in \\mathbb{P}}^{${intExprToLatex(node.domain.to)}}`;
    }
    case 'prim':
      if (node.fn === 'pow2' && node.args.length === 1) {
        return `2^{${intExprToLatex(node.args[0])}}`;
      }
      return `${PRIM_LATEX[node.fn] ?? node.fn}(${node.args.map(intExprToLatex).join(',')})`;
    case 'folded_conv':
    case 'folded_prod_conv':
      return node.latex;
    case 'closed_sum':
      if (node.fn === 'D') return `D(${intExprToLatex(node.upper)})`;
      if (node.fn === 'Factorial') return `(${intExprToLatex(node.upper)})!`;
      if (node.fn === 'PhiPrefixSym') return `2S_{\\varphi}(${intExprToLatex(node.upper)})-1`;
      if (node.fn === 'SumPairPowClosed') return `G_{${node.power ?? 2}}(${intExprToLatex(node.upper)})`;
      return `${node.fn[0]}_${node.fn[1]}(${intExprToLatex(node.upper)})`;
    case 'int_atom':
      return intExprToLatex(node.expr);
    case 'guard_indicator':
      return `[${guardToLatex(node.guard)}]`;
    case 'pow':
      return formatPowLatex(node);
    case 'prod':
      return '\\prod';
    case 'linear':
      return '\\pm\\text{线性组合}';
  }
}

export default function AstBreadcrumb({
  root,
  selectedId,
  secondaryId = null,
  onSelect,
  onHover,
}: AstBreadcrumbProps) {
  const path = selectedId ? findNodeWithPath(root, selectedId) : null;
  const visible = path ? path.filter((entry) => entry.node.kind !== 'prod') : [];
  const selectedNode = path && path.length > 0 ? path[path.length - 1].node : null;
  const selectedPow: PowNode | null = selectedNode?.kind === 'pow' ? selectedNode : null;
  const powExpTargetId =
    selectedPow && !isExponentIntExpr(selectedPow.exponent)
      ? selectedPow.exponent.kind === 'sum'
        ? selectedPow.exponent.id
        : selectedPow.exponent.factors[0]?.id ?? null
      : null;

  return (
    <nav
      aria-label="AST 父链选择器"
      className="flex min-h-[2.5rem] flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 px-3 py-1.5 text-xs"
    >
      <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
        AST
      </span>

      {visible.length === 0 ? (
        <span className="text-[var(--text-muted)]">
          点击公式中的任意符号、<KatexInline tex={'\\sum'} /> 或 <KatexInline tex={'\\prod'} /> 节点以选中并查看可用战术
        </span>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <ol className="flex flex-wrap items-center gap-1">
            {visible.map((entry, idx) => {
              const isActive = entry.id === selectedId;
              const isSecondary = entry.id === secondaryId;
              return (
                <li key={entry.id} className="inline-flex items-center gap-1">
                  {idx > 0 && (
                    <span className="text-[var(--text-muted)]" aria-hidden="true">
                      ›
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelect(entry.id)}
                    onMouseEnter={() => onHover?.(entry.id)}
                    onMouseLeave={() => onHover?.(null)}
                    className={[
                      'cursor-pointer rounded-md border px-2 py-1 text-[11px] transition-colors motion-reduce:transition-none',
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                        : isSecondary
                          ? 'border-dashed border-[var(--accent-secondary)] bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)]'
                          : 'border-transparent bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]',
                    ].join(' ')}
                  >
                    <KatexInline tex={formatNodeLatex(entry.node)} />
                  </button>
                </li>
              );
            })}
          </ol>

          {root.kind === 'linear' && root.terms.length > 1 && (
            <div className="inline-flex flex-wrap items-center gap-1 border-l border-[var(--border-subtle)] pl-2">
              {root.terms.map((t, idx) => (
                <button
                  key={`${t.expr.id}-jump-${idx}`}
                  type="button"
                  onClick={() => onSelect(t.expr.id)}
                  onMouseEnter={() => onHover?.(t.expr.id)}
                  onMouseLeave={() => onHover?.(null)}
                  className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                >
                  ↳ 第 {idx + 1} 项
                </button>
              ))}
            </div>
          )}

          {selectedPow && (
            <div className="inline-flex flex-wrap items-center gap-1 border-l border-[var(--border-subtle)] pl-2">
              <button
                type="button"
                onClick={() => onSelect(selectedPow.base.id)}
                onMouseEnter={() => onHover?.(selectedPow.base.id)}
                onMouseLeave={() => onHover?.(null)}
                className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                ↳ 选底数
              </button>
              {powExpTargetId && (
                <button
                  type="button"
                  onClick={() => onSelect(powExpTargetId)}
                  onMouseEnter={() => onHover?.(powExpTargetId)}
                  onMouseLeave={() => onHover?.(null)}
                  className="cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                >
                  ↳ 选指数
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
