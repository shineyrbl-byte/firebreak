// For items not in the knowledge base: a few observable tell-tales → explainable battery verdict.
import type { Chem, Risk, Route } from './kb.ts';

export interface Answers {
  charges?: boolean;     // has a USB / charging port, or sits on a charging dock
  wireless?: boolean;    // Bluetooth / Wi-Fi / remote-controlled, and has no mains cable
  lights?: boolean;      // lights up, glows, flashes
  sound?: boolean;       // plays sound or music, talks, beeps
  moves?: boolean;       // vibrates, spins, moves
  mainsOnly?: boolean;   // only works when plugged into the wall
}
export interface Guess { likelihood: number; chem: Chem | 'coin-or-aa'; risk: Risk; route: Route; reasons: string[] }

export function guess(a: Answers): Guess {
  const reasons: string[] = [];
  if (a.charges) {
    reasons.push('It charges, so it stores energy in a rechargeable battery: almost always lithium-ion.');
    return { likelihood: 0.97, chem: 'li-ion', risk: 3, route: 'weee', reasons };
  }
  if (a.wireless && !a.mainsOnly) {
    reasons.push('It works without a cable, so something inside powers it.');
    reasons.push('Wireless gadgets without a visible battery door are usually rechargeable lithium.');
    return { likelihood: 0.9, chem: 'li-ion', risk: 3, route: 'weee', reasons };
  }
  const signs = [a.lights && 'lights up', a.sound && 'makes sound', a.moves && 'moves or vibrates'].filter(Boolean) as string[];
  if (signs.length && !a.mainsOnly) {
    const list = signs.length > 1 ? `${signs.slice(0, -1).join(', ')} and ${signs.at(-1)}` : signs[0];
    reasons.push(`It ${list} without being plugged in, so it needs a battery.`);
    reasons.push('With no charging port, it is likely a coin cell (flat items, cards, candles) or AA/AAA cells (toys, remotes).');
    return { likelihood: 0.9, chem: 'coin-or-aa', risk: 2, route: 'weee', reasons };
  }
  if (a.mainsOnly) {
    reasons.push('It only works plugged in, so there is probably no battery.');
    reasons.push('Still an electrical item: recycle it, don\'t bin it.');
    return { likelihood: 0.08, chem: 'none', risk: 0, route: 'weee', reasons };
  }
  reasons.push('No tell-tale signs of power. Probably no battery, but look for a battery door or a charging port.');
  return { likelihood: 0.15, chem: 'none', risk: 0, route: 'weee', reasons };
}
