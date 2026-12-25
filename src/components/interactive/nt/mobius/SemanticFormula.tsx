import katex from 'katex';
import { memo, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import {
  isExponentIntExpr,
  type BigProdNode,
  type ClosedSumFactor,
  type ClosedSumFn,
  type Factor,
  type FoldedConvFactor,
  type FoldedProdConvFactor,
  type Guard,
  type IntExpr,
  type LinearNode,
  type PowNode,
  type PrimCallFactor,
  type PrimFnName,
  type ProdNode,
  type SpnfRoot,
  type SumNode,
} from '@/lib/nt/spnf/ast';

export interface SemanticFormulaProps {
  root: SpnfRoot;
  selectedId: string | null;
  secondaryId?: string | null;
  hintedId?: string | null;
  hoveredId: string | null;
  onSelect: (nodeId: string, opts: { shiftKey: boolean }) => void;
  onHover: (nodeId: string | null) => void;
  onClearSelection?: () => void;
  compact?: boolean;
}

const KatexAtom = memo(function KatexAtom({
  tex,
  className = '',
}: {
  tex: string;
  className?: string;
}) {
  const html = katex
    .renderToString(tex, {
      throwOnError: false,
      displayMode: false,
      strict: 'ignore',
    })
    .replace(
      '<span class="katex-mathml">',
      '<span class="katex-mathml" data-pagefind-ignore="all">'
    );
  return (
    <span
      className={`inline-flex items-center leading-none select-none ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

const PRIM_TEX: Record<PrimFnName, string> = {
  mu: '\\mu',
  mu2: '\\mu^2',
  phi: '\\varphi',
  id: '\\mathrm{id}',
  id2: '\\mathrm{id}_2',
  eps: '\\varepsilon',
  one: '\\mathbf{1}',
  d: 'd',
  sigma: '\\sigma',
  gcd: '\\gcd',
  lcm: '\\mathrm{lcm}',
  fib: '\\mathrm{Fib}',
  pow2: '2',
};

const CLOSED_SUM_META: Record<ClosedSumFn, { tex: string; title: string }> = {
  S0: { tex: 'S_0', title: 'S0(U) = U（常数项闭式求和）' },
  S1: { tex: 'S_1', title: 'S1(U) = U(U+1)/2（一次项闭式求和）' },
  S2: { tex: 'S_2', title: 'S2(U) = U(U+1)(2U+1)/6（平方项闭式求和）' },
  D: { tex: 'D', title: 'D(U) = ∑_{x=1}^U ⌊U/x⌋（除数和前缀）' },
  Factorial: { tex: '!', title: 'U!（阶乘）' },
  PhiPrefixSym: { tex: '2S_\\varphi-1', title: '2S_φ(U) - 1（方阵互质对称前缀）' },
  SumPairPowClosed: { tex: 'G_k', title: 'G_k(U) = ∑_{i,j=1}^U (i+j)^k（方阵齐次闭式）' },
};

function intExprToTex(expr: IntExpr, parentPrec = 0): string {
  switch (expr.kind) {
    case 'const':
      return `${expr.value}`;
    case 'var':
    case 'param':
      return expr.name;
    case 'add': {
      const s = `${intExprToTex(expr.left, 1)} + ${intExprToTex(expr.right, 1)}`;
      return parentPrec > 1 ? `(${s})` : s;
    }
    case 'sub': {
      const s = `${intExprToTex(expr.left, 1)} - ${intExprToTex(expr.right, 2)}`;
      return parentPrec > 1 ? `(${s})` : s;
    }
    case 'mul': {
      const s = `${intExprToTex(expr.left, 2)} \\cdot ${intExprToTex(expr.right, 2)}`;
      return parentPrec > 2 ? `(${s})` : s;
    }
    case 'div':
      return `\\frac{${intExprToTex(expr.num, 0)}}{${intExprToTex(expr.den, 0)}}`;
    case 'floorDiv':
      return `\\lfloor ${intExprToTex(expr.num, 2)} / ${intExprToTex(expr.den, 2)} \\rfloor`;
    case 'mod': {
      const s = `${intExprToTex(expr.num, 2)} \\bmod ${intExprToTex(expr.den, 2)}`;
      return parentPrec > 2 ? `(${s})` : s;
    }
    case 'sqrt_floor':
      return `\\lfloor \\sqrt{${intExprToTex(expr.arg, 0)}} \\rfloor`;
    case 'sum_pair_pow':
      return `(${intExprToTex(expr.a, 0)} + ${intExprToTex(expr.b, 0)})^{${expr.exp}}`;
    case 'min':
      return `\\min(${expr.args.map((a) => intExprToTex(a, 0)).join(', ')})`;
    case 'gcd':
      return `\\gcd(${intExprToTex(expr.a, 0)}, ${intExprToTex(expr.b, 0)})`;
    case 'lcm':
      return `\\mathrm{lcm}(${intExprToTex(expr.a, 0)}, ${intExprToTex(expr.b, 0)})`;
  }
}

function renderIntExpr(expr: IntExpr, parentPrec = 0): ReactNode {
  switch (expr.kind) {
    case 'const':
      return <KatexAtom tex={`${expr.value}`} />;
    case 'var':
      return <KatexAtom tex={expr.name} />;
    case 'param':
      return <KatexAtom tex={expr.name} />;
    case 'add': {
      const inner = (
        <span className="inline-flex items-center gap-0.5">
          {renderIntExpr(expr.left, 1)}
          <KatexAtom tex="+" />
          {renderIntExpr(expr.right, 1)}
        </span>
      );
      return parentPrec > 1 ? (
        <span className="inline-flex items-center">
          <KatexAtom tex="(" />
          {inner}
          <KatexAtom tex=")" />
        </span>
      ) : (
        inner
      );
    }
    case 'sub': {
      const inner = (
        <span className="inline-flex items-center gap-0.5">
          {renderIntExpr(expr.left, 1)}
          <KatexAtom tex="-" />
          {renderIntExpr(expr.right, 2)}
        </span>
      );
      return parentPrec > 1 ? (
        <span className="inline-flex items-center">
          <KatexAtom tex="(" />
          {inner}
          <KatexAtom tex=")" />
        </span>
      ) : (
        inner
      );
    }
    case 'mul': {
      const inner = (
        <span className="inline-flex items-center gap-0.5">
          {renderIntExpr(expr.left, 2)}
          <KatexAtom tex={'\\cdot'} />
          {renderIntExpr(expr.right, 2)}
        </span>
      );
      return parentPrec > 2 ? (
        <span className="inline-flex items-center">
          <KatexAtom tex="(" />
          {inner}
          <KatexAtom tex=")" />
        </span>
      ) : (
        inner
      );
    }
    case 'div':
      return (
        <span className="inline-flex flex-col items-center justify-center align-middle leading-none mx-0.5">
          <span className="px-1 pb-0.5 text-[0.82em] border-b border-current">
            {renderIntExpr(expr.num, 0)}
          </span>
          <span className="px-1 pt-0.5 text-[0.82em]">
            {renderIntExpr(expr.den, 0)}
          </span>
        </span>
      );
    case 'floorDiv':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\lfloor'} className="text-[1.08em]" />
          <span className="inline-flex items-center">
            {renderIntExpr(expr.num, 2)}
            <KatexAtom tex="/" className="mx-0.5 text-[0.9em]" />
            {renderIntExpr(expr.den, 2)}
          </span>
          <KatexAtom tex={'\\rfloor'} className="text-[1.08em]" />
        </span>
      );
    case 'mod': {
      const inner = (
        <span className="inline-flex items-center gap-1">
          {renderIntExpr(expr.num, 2)}
          <KatexAtom tex={'\\bmod'} className="text-[0.92em]" />
          {renderIntExpr(expr.den, 2)}
        </span>
      );
      return parentPrec > 2 ? (
        <span className="inline-flex items-center">
          <KatexAtom tex="(" />
          {inner}
          <KatexAtom tex=")" />
        </span>
      ) : (
        inner
      );
    }
    case 'min':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\min'} />
          <KatexAtom tex="(" />
          {expr.args.map((arg, idx) => (
            <span key={idx} className="inline-flex items-center">
              {idx > 0 && <KatexAtom tex="," className="mr-0.5" />}
              {renderIntExpr(arg, 0)}
            </span>
          ))}
          <KatexAtom tex=")" />
        </span>
      );
    case 'gcd':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\gcd'} />
          <KatexAtom tex="(" />
          {renderIntExpr(expr.a, 0)}
          <KatexAtom tex="," className="mr-0.5" />
          {renderIntExpr(expr.b, 0)}
          <KatexAtom tex=")" />
        </span>
      );
    case 'lcm':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\mathrm{lcm}'} />
          <KatexAtom tex="(" />
          {renderIntExpr(expr.a, 0)}
          <KatexAtom tex="," className="mr-0.5" />
          {renderIntExpr(expr.b, 0)}
          <KatexAtom tex=")" />
        </span>
      );
    case 'sqrt_floor':
      return <KatexAtom tex={`\\lfloor\\sqrt{${intExprToTex(expr.arg, 0)}}\\rfloor`} />;
    case 'sum_pair_pow':
      return (
        <KatexAtom
          tex={`(${intExprToTex(expr.a, 0)} + ${intExprToTex(expr.b, 0)})^{${expr.exp}}`}
        />
      );
  }
}

function renderGuardContent(guard: Guard): ReactNode {
  switch (guard.kind) {
    case 'gcd_eq':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\gcd'} />
          <KatexAtom tex="(" />
          {renderIntExpr(guard.a, 0)}
          <KatexAtom tex="," className="mr-0.5" />
          {renderIntExpr(guard.b, 0)}
          <KatexAtom tex=")" />
          <KatexAtom tex="=" className="mx-0.5" />
          {renderIntExpr(guard.value, 0)}
        </span>
      );
    case 'gcd_neq':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\gcd'} />
          <KatexAtom tex="(" />
          {renderIntExpr(guard.a, 0)}
          <KatexAtom tex="," className="mr-0.5" />
          {renderIntExpr(guard.b, 0)}
          <KatexAtom tex=")" />
          <KatexAtom tex={'\\neq'} className="mx-0.5" />
          {renderIntExpr(guard.value, 0)}
        </span>
      );
    case 'gcd_prime':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={'\\gcd'} />
          <KatexAtom tex="(" />
          {renderIntExpr(guard.a, 0)}
          <KatexAtom tex="," className="mr-0.5" />
          {renderIntExpr(guard.b, 0)}
          <KatexAtom tex=")" />
          <KatexAtom tex={'\\in'} className="mx-0.5" />
          <KatexAtom tex={'\\mathbb{P}'} />
        </span>
      );
    case 'divides':
      return (
        <span className="inline-flex items-center gap-0.5">
          {renderIntExpr(guard.divisor, 0)}
          <KatexAtom tex={'\\mid'} className="mx-0.5" />
          {renderIntExpr(guard.dividend, 0)}
        </span>
      );
    case 'is_prime':
      return (
        <span className="inline-flex items-center gap-0.5">
          {renderIntExpr(guard.value, 0)}
          <KatexAtom tex={'\\in'} className="mx-0.5" />
          <KatexAtom tex={'\\mathbb{P}'} />
        </span>
      );
    case 'square_divides':
      return (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={`${intExprToTex(guard.divisor, 2)}^{2}`} />
          <KatexAtom tex={'\\mid'} className="mx-0.5" />
          {renderIntExpr(guard.dividend, 0)}
        </span>
      );
  }
}

function getInteractiveBoxClass(opts: {
  selected: boolean;
  secondary: boolean;
  hinted?: boolean;
  hovered: boolean;
  isSum?: boolean;
  isBigProd?: boolean;
  align?: 'center' | 'start' | 'end';
}): string {
  const alignClass =
    opts.align === 'end'
      ? 'items-end'
      : opts.align === 'start'
        ? 'items-start'
        : 'items-center';
  const base =
    `group/node relative inline-flex cursor-pointer ${alignClass} rounded-lg border transition-all duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`;
  const pad = opts.isBigProd
    ? 'px-2.5 py-2 gap-2'
    : opts.isSum
      ? 'px-2 py-1.5 gap-1.5'
      : 'px-1.5 py-0.5';

  if (opts.selected) {
    return `${base} ${pad} border-[var(--accent)] bg-[var(--accent-soft)] shadow-[0_0_0_1px_var(--accent)]`;
  }
  if (opts.secondary) {
    return `${base} ${pad} border-dashed border-[var(--accent-secondary)] bg-[var(--accent-secondary-soft)]`;
  }
  if (opts.hinted) {
    return `${base} ${pad} border-dashed border-[var(--warning)] bg-[var(--warning)]/12 shadow-[0_0_0_2px_color-mix(in_srgb,var(--warning)_28%,transparent)]`;
  }
  if (opts.hovered) {
    return `${base} ${pad} border-[var(--border-hover)] bg-[var(--bg-surface-hover)]`;
  }
  if (opts.isBigProd) {
    return `${base} ${pad} border-[var(--accent-secondary)]/20 bg-[var(--accent-secondary-soft)]/15 hover:border-[var(--border-hover)]/70`;
  }
  return `${base} ${pad} border-transparent hover:border-[var(--border-hover)]/60`;
}

interface NodeInteractionProps {
  selectedId: string | null;
  secondaryId?: string | null;
  hintedId?: string | null;
  hoveredId: string | null;
  onSelect: (nodeId: string, opts: { shiftKey: boolean }) => void;
  onHover: (nodeId: string | null) => void;
  compact: boolean;
}

function useNodeHandlers(id: string, ctx: NodeInteractionProps) {
  return {
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      ctx.onSelect(id, { shiftKey: e.shiftKey });
    },
    onMouseEnter: (e: MouseEvent) => {
      e.stopPropagation();
      ctx.onHover(id);
    },
    onMouseLeave: (e: MouseEvent) => {
      e.stopPropagation();
      if (ctx.hoveredId === id) {
        ctx.onHover(null);
      }
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        ctx.onSelect(id, { shiftKey: e.shiftKey });
      }
    },
  };
}

function PrimCallView({ node, ctx }: { node: PrimCallFactor; ctx: NodeInteractionProps }) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);

  if (node.fn === 'pow2' && node.args.length === 1) {
    return (
      <span
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        data-node-id={node.id}
        className={getInteractiveBoxClass({ selected, secondary, hinted, hovered })}
        title="指数函数因子 2^(...)"
        {...handlers}
      >
        <KatexAtom tex={`2^{${intExprToTex(node.args[0], 0)}}`} />
      </span>
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={getInteractiveBoxClass({ selected, secondary, hinted, hovered })}
      title={`函数因子 ${node.fn}(...)`}
      {...handlers}
    >
      <KatexAtom tex={PRIM_TEX[node.fn]} />
      <KatexAtom tex="(" />
      {node.args.map((arg, idx) => (
        <span key={idx} className="inline-flex items-center">
          {idx > 0 && <KatexAtom tex="," className="mr-0.5" />}
          {renderIntExpr(arg, 0)}
        </span>
      ))}
      <KatexAtom tex=")" />
    </span>
  );
}

function FoldedConvView({ node, ctx }: { node: FoldedConvFactor; ctx: NodeInteractionProps }) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={`${getInteractiveBoxClass({ selected, secondary, hinted, hovered })} gap-1 border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary-soft)]/50`}
      title={`已折叠卷积 ${node.label} · 预处理复杂度 ${node.precompCost}`}
      {...handlers}
    >
      <KatexAtom tex={node.latex} />
      {!ctx.compact && (
        <span className="rounded bg-[var(--bg-canvas)]/80 px-1 py-0.5 font-mono text-[9px] font-medium text-[var(--accent-secondary)] tabular-nums">
          {node.precompCost}
        </span>
      )}
    </span>
  );
}

function FoldedProdConvView({
  node,
  ctx,
}: {
  node: FoldedProdConvFactor;
  ctx: NodeInteractionProps;
}) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={`${getInteractiveBoxClass({ selected, secondary, hinted, hovered })} gap-1 border-[var(--accent-secondary)]/40 bg-[var(--accent-secondary-soft)]/55`}
      title={`已折叠连乘卷积 ${node.label} · 预处理复杂度 ${node.precompCost}`}
      {...handlers}
    >
      <KatexAtom tex={node.latex} />
      {!ctx.compact && (
        <span className="rounded bg-[var(--bg-canvas)]/80 px-1 py-0.5 font-mono text-[9px] font-medium text-[var(--accent-secondary)] tabular-nums">
          {node.precompCost}
        </span>
      )}
    </span>
  );
}

function ClosedSumView({ node, ctx }: { node: ClosedSumFactor; ctx: NodeInteractionProps }) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);
  const meta = CLOSED_SUM_META[node.fn];

  let content: ReactNode;
  if (node.fn === 'Factorial') {
    const isAtom =
      node.upper.kind === 'const' || node.upper.kind === 'var' || node.upper.kind === 'param';
    content = isAtom ? (
      <>
        {renderIntExpr(node.upper, 0)}
        <KatexAtom tex="!" />
      </>
    ) : (
      <>
        <KatexAtom tex="(" />
        {renderIntExpr(node.upper, 0)}
        <KatexAtom tex=")!" />
      </>
    );
  } else if (node.fn === 'PhiPrefixSym') {
    content = (
      <>
        <KatexAtom tex={'2S_{\\varphi}('} />
        {renderIntExpr(node.upper, 0)}
        <KatexAtom tex={')-1'} />
      </>
    );
  } else if (node.fn === 'SumPairPowClosed') {
    content = (
      <>
        <KatexAtom tex={`G_{${node.power ?? 2}}`} />
        <KatexAtom tex="(" />
        {renderIntExpr(node.upper, 0)}
        <KatexAtom tex=")" />
      </>
    );
  } else {
    content = (
      <>
        <KatexAtom tex={meta.tex} />
        <KatexAtom tex="(" />
        {renderIntExpr(node.upper, 0)}
        <KatexAtom tex=")" />
      </>
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={`${getInteractiveBoxClass({ selected, secondary, hinted, hovered })} border-[var(--success)]/30 bg-[var(--success-soft)]/50`}
      title={meta.title}
      {...handlers}
    >
      {content}
    </span>
  );
}

function IntAtomView({
  node,
  ctx,
}: {
  node: Extract<Factor, { kind: 'int_atom' }>;
  ctx: NodeInteractionProps;
}) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={getInteractiveBoxClass({ selected, secondary, hinted, hovered })}
      title="整数表达式因子"
      {...handlers}
    >
      {renderIntExpr(node.expr, 2)}
    </span>
  );
}

function GuardIndicatorView({
  node,
  ctx,
}: {
  node: Extract<Factor, { kind: 'guard_indicator' }>;
  ctx: NodeInteractionProps;
}) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={`${getInteractiveBoxClass({ selected, secondary, hinted, hovered })} text-[var(--text-primary)]`}
      title="艾弗森指示括号"
      {...handlers}
    >
      <KatexAtom tex="[" className="mr-0.5 text-[1.06em]" />
      {renderGuardContent(node.guard)}
      <KatexAtom tex="]" className="ml-0.5 text-[1.06em]" />
    </span>
  );
}

function PowView({ node, ctx }: { node: PowNode; ctx: NodeInteractionProps }) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);

  const isLargeBase = node.base.kind === 'big_prod' || node.base.kind === 'sum';
  const needsParens =
    isLargeBase ||
    node.base.kind === 'pow' ||
    (node.base.kind === 'closed_sum' &&
      (node.base.fn === 'Factorial' || node.base.fn === 'PhiPrefixSym')) ||
    (node.base.kind === 'int_atom' &&
      (node.base.expr.kind === 'add' ||
        node.base.expr.kind === 'sub' ||
        node.base.expr.kind === 'mul' ||
        node.base.expr.kind === 'div'));

  const isSimpleExp = isExponentIntExpr(node.exponent);
  const baseOffsetClass = isLargeBase
    ? isSimpleExp
      ? 'mt-[0.55em]'
      : 'mt-[1.45em]'
    : isSimpleExp
      ? 'pb-0.5'
      : 'pb-0.5 text-[1.08em]';

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={`${getInteractiveBoxClass({
        selected,
        secondary,
        hinted,
        hovered,
        align: isLargeBase ? 'start' : 'end',
      })} px-2 py-1.5`}
      title="幂次节点（点击选中底数、右上角指数或外层整棵幂次）"
      {...handlers}
    >
      <span className={`inline-flex items-center ${baseOffsetClass}`}>
        {needsParens && (
          <span
            className={
              isLargeBase
                ? 'self-stretch flex items-center pr-0.5 text-[1.55em] font-light leading-none text-[var(--text-secondary)] select-none'
                : 'pr-0.5 text-[1.05em] text-[var(--text-secondary)] select-none'
            }
            aria-hidden="true"
          >
            (
          </span>
        )}
        <FactorView factor={node.base} ctx={ctx} />
        {needsParens && (
          <span
            className={
              isLargeBase
                ? 'self-stretch flex items-center pl-0.5 text-[1.55em] font-light leading-none text-[var(--text-secondary)] select-none'
                : 'pl-0.5 text-[1.05em] text-[var(--text-secondary)] select-none'
            }
            aria-hidden="true"
          >
            )
          </span>
        )}
      </span>

      {isExponentIntExpr(node.exponent) ? (
        <span
          className={`ml-0.5 inline-flex items-center leading-none text-[var(--text-primary)] ${
            isLargeBase ? 'mt-0.5 text-[0.78em]' : 'mb-[0.85em] text-[0.74em]'
          }`}
        >
          {renderIntExpr(node.exponent, 0)}
        </span>
      ) : (
        <span
          className={`ml-1.5 inline-flex flex-col items-start gap-0.5 ${
            isLargeBase ? 'self-start' : 'mb-[1.35em]'
          }`}
          title="指数子公式（点击内部 ∑ 或因子即可执行莫反战术）"
        >
          <span
            className="inline-flex items-center gap-1 pl-1 font-mono text-[9px] leading-none tracking-wider text-[var(--accent)]/85 select-none"
            aria-hidden="true"
          >
            <span>^ 幂次</span>
          </span>
          <span
            className={`inline-flex items-center rounded-lg border border-[var(--accent)]/35 bg-[var(--bg-surface-elevated)]/75 px-1.5 py-1 shadow-xs ${
              isLargeBase ? 'text-[0.74em]' : 'text-[0.72em]'
            }`}
          >
            {node.exponent.kind === 'sum' ? (
              <SumView node={node.exponent} ctx={ctx} />
            ) : (
              <ProdView node={node.exponent} ctx={ctx} />
            )}
          </span>
        </span>
      )}
    </span>
  );
}

function FactorView({ factor, ctx }: { factor: Factor; ctx: NodeInteractionProps }) {
  switch (factor.kind) {
    case 'sum':
      return <SumView node={factor} ctx={ctx} />;
    case 'big_prod':
      return <BigProdView node={factor} ctx={ctx} />;
    case 'pow':
      return <PowView node={factor} ctx={ctx} />;
    case 'prim':
      return <PrimCallView node={factor} ctx={ctx} />;
    case 'folded_conv':
      return <FoldedConvView node={factor} ctx={ctx} />;
    case 'folded_prod_conv':
      return <FoldedProdConvView node={factor} ctx={ctx} />;
    case 'closed_sum':
      return <ClosedSumView node={factor} ctx={ctx} />;
    case 'int_atom':
      return <IntAtomView node={factor} ctx={ctx} />;
    case 'guard_indicator':
      return <GuardIndicatorView node={factor} ctx={ctx} />;
  }
}

function ProdView({ node, ctx }: { node: ProdNode; ctx: NodeInteractionProps }) {
  if (node.factors.length === 0) {
    return (
      <span className="inline-flex items-center px-1 text-[var(--text-muted)]">
        <KatexAtom tex="1" />
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 gap-y-1">
      {node.factors.map((f, idx) => (
        <span key={f.id} className="inline-flex items-center gap-x-1">
          {idx > 0 && f.kind !== 'sum' && node.factors[idx - 1].kind !== 'sum' && (
            <KatexAtom tex={'\\cdot'} className="text-[var(--text-muted)]" />
          )}
          <FactorView factor={f} ctx={ctx} />
        </span>
      ))}
    </span>
  );
}

function renderDomainBounds(variable: string, domain: SumNode['domain'] | BigProdNode['domain']): {
  upperNode: ReactNode;
  lowerNode: ReactNode;
} {
  if (domain.kind === 'range') {
    return {
      upperNode: renderIntExpr(domain.to, 0),
      lowerNode: (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={variable} />
          <KatexAtom tex="=" />
          {renderIntExpr(domain.from, 0)}
        </span>
      ),
    };
  }
  if (domain.kind === 'divisors') {
    return {
      upperNode: null,
      lowerNode: (
        <span className="inline-flex items-center gap-0.5">
          <KatexAtom tex={variable} />
          <KatexAtom tex={'\\mid'} />
          {renderIntExpr(domain.of, 0)}
        </span>
      ),
    };
  }
  return {
    upperNode: renderIntExpr(domain.to, 0),
    lowerNode: (
      <span className="inline-flex items-center gap-0.5">
        <KatexAtom tex={variable} />
        <KatexAtom tex={'\\in'} />
        <KatexAtom tex={'\\mathbb{P}'} />
      </span>
    ),
  };
}

function BigProdView({ node, ctx }: { node: BigProdNode; ctx: NodeInteractionProps }) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);
  const { upperNode, lowerNode } = renderDomainBounds(node.variable, node.domain);

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={getInteractiveBoxClass({ selected, secondary, hinted, hovered, isBigProd: true })}
      title={`连乘节点 ∏_${node.variable}（点击查看连乘拆分/转幂/换元战术）`}
      {...handlers}
    >
      {/* Classic stacked Pi glyph */}
      <span className="inline-flex shrink-0 flex-col items-center justify-center leading-none pr-0.5">
        <span className="text-[0.62em] text-[var(--text-secondary)] min-h-[0.9em] flex items-end pb-0.5">
          {upperNode}
        </span>
        <KatexAtom
          tex={'\\prod'}
          className={[
            ctx.compact ? 'text-[1.15em]' : 'text-[1.35em]',
            selected ? 'text-[var(--accent)]' : 'text-[var(--accent-secondary)]',
          ].join(' ')}
        />
        <span className="text-[0.62em] text-[var(--text-secondary)] pt-0.5 whitespace-nowrap">
          {lowerNode}
        </span>
      </span>

      {/* Optional inline guards */}
      {node.guards.length > 0 && (
        <span className="inline-flex flex-wrap items-center gap-1">
          {node.guards.map((g, idx) => (
            <span
              key={idx}
              className="inline-flex items-center rounded-md border border-[var(--warning)]/35 bg-[var(--bg-canvas)]/60 px-1 py-0.5 text-[0.82em] text-[var(--text-primary)]"
            >
              <KatexAtom tex="[" className="mr-0.5" />
              {renderGuardContent(g)}
              <KatexAtom tex="]" className="ml-0.5" />
            </span>
          ))}
        </span>
      )}

      <ProdView node={node.body} ctx={ctx} />
    </span>
  );
}

function SumView({ node, ctx }: { node: SumNode; ctx: NodeInteractionProps }) {
  const selected = ctx.selectedId === node.id;
  const secondary = ctx.secondaryId === node.id;
  const hinted = ctx.hintedId === node.id;
  const hovered = ctx.hoveredId === node.id;
  const handlers = useNodeHandlers(node.id, ctx);
  const { upperNode, lowerNode } = renderDomainBounds(node.variable, node.domain);

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-node-id={node.id}
      className={getInteractiveBoxClass({ selected, secondary, hinted, hovered, isSum: true })}
      title={`求和节点 ∑_${node.variable}（Shift+点击可与相邻求和双选）`}
      {...handlers}
    >
      {/* Classic stacked Sigma glyph */}
      <span className="inline-flex shrink-0 flex-col items-center justify-center leading-none pr-0.5">
        <span className="text-[0.62em] text-[var(--text-secondary)] min-h-[0.9em] flex items-end pb-0.5">
          {upperNode}
        </span>
        <KatexAtom
          tex={'\\sum'}
          className={ctx.compact ? 'text-[1.15em]' : 'text-[1.35em]'}
        />
        <span className="text-[0.62em] text-[var(--text-secondary)] pt-0.5 whitespace-nowrap">
          {lowerNode}
        </span>
      </span>

      {/* Optional inline sum guards */}
      {node.guards.length > 0 && (
        <span className="inline-flex flex-wrap items-center gap-1">
          {node.guards.map((g, idx) => (
            <span
              key={idx}
              className="inline-flex items-center rounded-md border border-[var(--warning)]/35 bg-[var(--bg-canvas)]/60 px-1 py-0.5 text-[0.82em] text-[var(--text-primary)]"
            >
              <KatexAtom tex="[" className="mr-0.5" />
              {renderGuardContent(g)}
              <KatexAtom tex="]" className="ml-0.5" />
            </span>
          ))}
        </span>
      )}

      <ProdView node={node.body} ctx={ctx} />
    </span>
  );
}

function LinearView({ node, ctx }: { node: LinearNode; ctx: NodeInteractionProps }) {
  if (node.terms.length === 0) {
    return <KatexAtom tex="0" />;
  }

  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2.5">
      {node.terms.map((term, idx) => (
        <span key={`${term.expr.id}-${idx}`} className="inline-flex items-center gap-x-2">
          {(idx > 0 || term.sign === -1) && (
            <span
              className="px-0.5 font-mono text-[1.1em] font-semibold text-[var(--accent)] select-none"
              aria-hidden="true"
            >
              <KatexAtom tex={term.sign === 1 ? '+' : '-'} />
            </span>
          )}
          {term.expr.kind === 'sum' ? (
            <SumView node={term.expr} ctx={ctx} />
          ) : term.expr.kind === 'big_prod' ? (
            <BigProdView node={term.expr} ctx={ctx} />
          ) : (
            <ProdView node={term.expr} ctx={ctx} />
          )}
        </span>
      ))}
    </span>
  );
}

export default function SemanticFormula({
  root,
  selectedId,
  secondaryId = null,
  hintedId = null,
  hoveredId,
  onSelect,
  onHover,
  onClearSelection,
  compact = false,
}: SemanticFormulaProps) {
  const ctx: NodeInteractionProps = {
    selectedId,
    secondaryId,
    hintedId,
    hoveredId,
    onSelect,
    onHover,
    compact,
  };

  return (
    <div
      className={[
        'w-full overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90',
        compact ? 'px-3 py-3 text-base sm:text-lg' : 'px-4 py-5 sm:px-6 sm:py-7 text-lg sm:text-xl',
      ].join(' ')}
      onClick={() => onClearSelection?.()}
      onMouseLeave={() => onHover(null)}
    >
      <div className="inline-flex min-w-full items-center justify-center py-1 text-[var(--text-primary)]">
        {root.kind === 'linear' ? (
          <LinearView node={root} ctx={ctx} />
        ) : root.kind === 'sum' ? (
          <SumView node={root} ctx={ctx} />
        ) : root.kind === 'big_prod' ? (
          <BigProdView node={root} ctx={ctx} />
        ) : (
          <ProdView node={root} ctx={ctx} />
        )}
      </div>
    </div>
  );
}
