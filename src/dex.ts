// Field guide (図鑑) rendering.
import { SPECIES, CROWN_LABEL, type Crown } from './creatures';
import { getSave, foundCount } from './store';
import { pad } from './util';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const CROWN_ORDER: Crown[] = ['maxGold', 'maxSilver', 'minGold', 'minSilver'];
/** tiny element helper (text is always set via textContent) */
function h(tag: string, cls = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function crownBadges(c?: Partial<Record<Crown, number>>): HTMLElement | null {
  const got = CROWN_ORDER.filter((k) => c?.[k]);
  if (!got.length) return null;
  const box = h('div', 'crowns');
  for (const k of got) {
    const n = c?.[k] ?? 0;
    box.append(h('span', `crown ${k.endsWith('Gold') ? 'gold' : 'silver'}`, CROWN_LABEL[k] + (n > 1 ? ` ×${n}` : '')));
  }
  return box;
}

export function renderDex() {
  const save = getSave();
  const list = $('dexList');
  list.replaceChildren();
  for (const sp of SPECIES) {
    const e = save.dex[sp.id];
    const el = h('div', 'dex-item' + (e ? ' found' : ''));
    const thumb = h('div', 'thumb');
    if (e) {
      if (e.shot && e.shot.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.src = e.shot;
        img.alt = '';
        thumb.append(img);
      }
      thumb.append(h('span', 'no', `No.${pad(sp.no, 2)}`));
      const size = h('div', 'meta', '最大 ');
      size.append(h('b', '', `${e.max.toFixed(1)}m`), ' ・ 最小 ', h('b', '', `${e.min.toFixed(1)}m`));
      el.append(thumb, h('div', 'name', sp.name), size, h('div', 'meta', `観測 ${e.count}回`));
      const crowns = crownBadges(e.crowns);
      if (crowns) el.append(crowns);
    } else {
      thumb.append(h('span', 'q', '？？？'), h('span', 'no', `No.${pad(sp.no, 2)}`));
      el.append(thumb, h('div', 'name', '？？？'), h('div', 'hint', sp.hint));
    }
    list.append(el);
  }
  $('dexRate').textContent = `${foundCount()}/${SPECIES.length}`;
}
