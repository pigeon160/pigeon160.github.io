import { describe, expect, it } from 'vitest';
import { estimateComplexity, meetsTargetComplexity } from './complexity';
import { computeNextStepHint } from './hint';
import { MOBIUS_LEVELS } from './levels';
import { applyTacticVerified } from './tactics';

describe('SPNF real-time hint solver', () => {
  it('returns null when a level is already solved', () => {
    const lv = MOBIUS_LEVELS[0];
    let ast = lv.buildInitialAst();
    for (let i = 0; i < 32; i++) {
      if (meetsTargetComplexity(estimateComplexity(ast), lv.targetComplexity)) break;
      const hint = computeNextStepHint(ast, lv.targetComplexity);
      expect(hint).not.toBeNull();
      ast = applyTacticVerified(ast, hint!.tacticId, { nodeId: hint!.nodeId }, lv.extraParams).ast;
    }
    expect(meetsTargetComplexity(estimateComplexity(ast), lv.targetComplexity)).toBe(true);
    expect(computeNextStepHint(ast, lv.targetComplexity)).toBeNull();
  });

  it('gives valid hints from mid-derivation states', () => {
    const lv = MOBIUS_LEVELS.find((l) => l.id === 'coprime-pairs')!;
    const init = lv.buildInitialAst();
    const h1 = computeNextStepHint(init, lv.targetComplexity);
    expect(h1).not.toBeNull();
    const mid = applyTacticVerified(init, h1!.tacticId, { nodeId: h1!.nodeId }, lv.extraParams).ast;
    const h2 = computeNextStepHint(mid, lv.targetComplexity);
    expect(h2).not.toBeNull();
    expect(h2!.nodeId.length).toBeGreaterThan(0);
    expect(h2!.targetLabel.length).toBeGreaterThan(0);
    expect(h2!.reason.length).toBeGreaterThan(0);
  });

  describe('auto-solves all 28 levels strictly via computeNextStepHint + Oracle verification', () => {
    for (const level of MOBIUS_LEVELS) {
      it(`L${level.index} (${level.id}) solves within 32 steps`, () => {
        let ast = level.buildInitialAst();
        let steps = 0;
        const maxSteps = 32;

        while (
          !meetsTargetComplexity(estimateComplexity(ast), level.targetComplexity) &&
          steps < maxSteps
        ) {
          const hint = computeNextStepHint(ast, level.targetComplexity);
          expect(hint, `Expected hint at step ${steps} for ${level.id}`).not.toBeNull();
          const res = applyTacticVerified(
            ast,
            hint!.tacticId,
            { nodeId: hint!.nodeId },
            level.extraParams
          );
          ast = res.ast;
          steps++;
        }

        const finalEst = estimateComplexity(ast);
        expect(
          meetsTargetComplexity(finalEst, level.targetComplexity),
          `L${level.index} (${level.id}) ended at (${finalEst.precomp}, ${finalEst.query}) after ${steps} steps, target (${level.targetComplexity.precomp}, ${level.targetComplexity.query})`
        ).toBe(true);
      });
    }
  });
});
