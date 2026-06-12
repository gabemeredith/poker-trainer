/**
 * The 13×13 preflop hand grid — poker's universal range chart.
 *
 * Rows and columns both run A→2. The diagonal is the pocket pairs; cells above
 * it are suited hands (AKs, AQs…) and cells below it are offsuit (AKo, AQo…),
 * which is the layout every solver and training site uses. Given a set of
 * canonical hand codes (see notation.ts) we paint the in-range cells so a player
 * can *see* a range instead of reading a token list.
 */

import pc from "picocolors";

import type { Rank } from "../cards/card.js";

/** Ranks high → low, indexing both axes of the grid. */
const GRID_RANKS: Rank[] = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

const RANK_CH: Record<Rank, string> = {
  2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9",
  10: "T", 11: "J", 12: "Q", 13: "K", 14: "A",
};

/** Total two-card combos in a full deck: 13·6 pairs + 78·4 suited + 78·12 offsuit. */
export const TOTAL_COMBOS = 1326;

/** Combos represented by one grid code: pairs 6, suited 4, offsuit 12. */
export function comboWeight(code: string): number {
  if (code.length === 2) return 6; // pair
  return code.endsWith("s") ? 4 : 12;
}

/** Canonical grid code at row i, col j (both 0..12, high→low). */
export function gridCode(i: number, j: number): string {
  const r = GRID_RANKS[i]!;
  const c = GRID_RANKS[j]!;
  if (i === j) return `${RANK_CH[r]}${RANK_CH[r]}`;
  const hi = RANK_CH[Math.max(r, c) as Rank];
  const lo = RANK_CH[Math.min(r, c) as Rank];
  return j > i ? `${hi}${lo}s` : `${hi}${lo}o`;
}

/** Fraction (0..1) of all 1326 combos a range covers. */
export function rangePercent(inRange: ReadonlySet<string>): number {
  let combos = 0;
  for (const code of inRange) combos += comboWeight(code);
  return combos / TOTAL_COMBOS;
}

export interface GridOptions {
  /** Heading printed above the grid. */
  title?: string;
  /** A single hand code to mark distinctly (e.g. the hero's hand). */
  highlight?: string;
}

/**
 * Render the grid as a colored multi-line string. In-range cells are bold green,
 * out-of-range dim, and any `highlight` cell is inverted yellow. Each cell is the
 * hand's code (e.g. "AKs"), padded to a fixed width so the grid stays square.
 */
export function renderRangeGrid(inRange: ReadonlySet<string>, opts: GridOptions = {}): string {
  const lines: string[] = [];
  if (opts.title) lines.push(pc.bold(opts.title));

  for (let i = 0; i < GRID_RANKS.length; i++) {
    const cells: string[] = [];
    for (let j = 0; j < GRID_RANKS.length; j++) {
      const code = gridCode(i, j);
      const cell = code.padEnd(3, " ");
      if (opts.highlight && opts.highlight === code) {
        cells.push(pc.bgYellow(pc.black(cell)));
      } else if (inRange.has(code)) {
        cells.push(pc.green(pc.bold(cell)));
      } else {
        cells.push(pc.dim(cell));
      }
    }
    lines.push(cells.join(" "));
  }

  const pctText = `${Math.round(rangePercent(inRange) * 100)}% of hands`;
  lines.push(pc.dim(`${"─".repeat(20)}  ${pctText}`));
  return lines.join("\n");
}
