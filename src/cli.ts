#!/usr/bin/env node
/**
 * poker-trainer CLI entry point.
 *
 * This is a stub for the foundation PR. Drills, the adaptive coach, and the
 * terminal UI are wired in later. For now it confirms the toolchain works and
 * the card primitives load.
 */
import { makeDeck } from "./cards/card.js";

function main(): void {
  const deck = makeDeck();
  console.log("♠ poker-trainer ♥");
  console.log(`Deck ready: ${deck.length} cards. Drills coming soon.`);
}

main();
