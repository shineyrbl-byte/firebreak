// Verdict + preparation steps, generated from the item's fields by explicit rules (each step says why).
import type { Item } from './kb.ts';
import { CHEM_LABEL } from './kb.ts';

export interface Step { text: string; why: string }
export interface Verdict { level: 'danger' | 'caution' | 'low' | 'none'; headline: string; detail: string }

export function verdict(it: Item): Verdict {
  const sometimes = it.likelihood < 0.5;
  if (it.route === 'hazardous') return { level: 'danger', headline: 'Damaged lithium battery: treat as hazardous', detail: 'A swollen, hot or punctured lithium battery can ignite without warning.' };
  if (it.chem === 'none') return { level: 'none', headline: sometimes ? 'Usually no battery, but check' : 'No battery', detail: 'Still an electrical item: recycle it rather than binning it.' };
  const where = it.hidden ? 'Hidden ' : '';
  const head = `${sometimes ? 'May contain' : where ? 'Hidden' : 'Contains'} ${it.chem === 'li-ion' ? 'lithium-ion battery' : CHEM_LABEL[it.chem].toLowerCase()}`;
  if (it.risk === 3) return { level: 'danger', headline: `${head}: never bin it`, detail: 'If crushed in a bin lorry or at a recycling plant, it can short-circuit and catch fire.' };
  if (it.risk === 2) return { level: 'caution', headline: `${head}: keep it out of the bin`, detail: 'Lithium cells can short and overheat when crushed or when their terminals touch metal.' };
  return { level: 'low', headline: `${head}: recycle the battery separately`, detail: 'Low fire risk, but batteries and electricals are recyclable and do not belong in general waste.' };
}

export function prepSteps(it: Item): Step[] {
  const s: Step[] = [];
  if (it.route === 'hazardous') {
    s.push({ text: 'Stop using and stop charging it.', why: 'Heat and charging can trigger thermal runaway in a damaged cell.' });
    s.push({ text: 'Move it outside onto a non-flammable surface, or bury it in a tub of sand or cat litter.', why: 'If it does ignite, nothing nearby catches fire.' });
    s.push({ text: 'Call your local recycling centre or council before taking it in.', why: 'Damaged lithium batteries need special packaging for transport.' });
    return s;
  }
  if (it.risk >= 2) s.push({ text: 'Do not put it in the household bin or the recycling bin.', why: 'Compaction in bin lorries crushes cells; that is how most waste-truck battery fires start.' });
  if (it.hidden && !it.removable && it.chem !== 'none') s.push({ text: 'Don\'t try to dig the battery out. Take the whole item.', why: 'Prying out a sealed lithium cell can puncture it. Recyclers remove it safely.' });
  if (it.removable && it.chem !== 'none' && it.route !== 'large-li') s.push({ text: 'Take the battery out if it comes out easily, and recycle it at a battery point.', why: 'Batteries and electronics are processed in different streams.' });
  if (['li-ion', 'li-metal'].includes(it.chem) && (it.removable || it.category === 'loose batteries') || it.id === 'loose-9v') s.push({ text: 'Tape over the terminals (or bag each battery separately).', why: 'Touching terminals or metal can short a cell and start a fire in the collection box.' });
  if (it.chem === 'li-metal' || it.id === 'coin-cell') s.push({ text: 'Keep coin cells away from children: tape both sides.', why: 'A swallowed coin cell can cause serious internal burns within two hours.' });
  if (['phone', 'laptop', 'tablet', 'camera', 'smartwatch'].includes(it.id)) s.push({ text: 'Back up and factory-reset it first.', why: 'Your data leaves with the device.' });
  if (it.route === 'large-li') s.push({ text: 'Take it to a recycling centre or the shop that sold it; never kerbside.', why: 'Packs this size store hundreds of Wh: enough to burn out a bin lorry.' });
  if (it.route === 'vape') s.push({ text: 'Return it to any shop that sells vapes, or a battery / electricals point.', why: 'In many places (e.g. the UK) vape retailers must take them back for free.' });
  if (it.route === 'weee') s.push({ text: 'Drop it at a small-electricals collection point.', why: 'Electricals are recycled for metals, and their batteries removed safely.' });
  if (it.route === 'battery') s.push({ text: 'Drop it in a battery collection box (most supermarkets have one).', why: 'Collected batteries are sorted by chemistry and recycled.' });
  return s;
}
