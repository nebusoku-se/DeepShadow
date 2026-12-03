// Development-only URL switches for screenshots, testing and benchmarks.
// Loaded through a dynamic import guarded by import.meta.env.DEV, so none of
// this ships in the production build.
//
//   ?spawn=<id>        start immediately with that creature (fully surfaced) in view
//     &rare            force rare appearance patterns       &size=<m>  override its size
//     &notut           skip the first-run guide              &light=1   searchlight on
//     &move            hold the stick forward                &zoom=<z>  zoom level
//     &pos=<x>,<y>     boat position                         &storm     start a storm
//     &drift           flotsam next to the boat              &shot      take a photo
//     &bench           time 60 renders and show the result
//   ?intro[&ff=<s>]    play the opening scene (optionally fast-forward s seconds)
//   ?titlesp=<id>      title screen shows only this species  &titleskip=<s>
import type { Creature, SpeciesId } from './creatures';
import type { TitleScene } from './title';

export interface DevApi {
  species: SpeciesId[];
  creatures: Creature[];
  title: TitleScene;
  setIntroOff(): void;
  setDevRare(): void;
  skipTutorial(): void;
  startGame(): void;
  update(dt: number): void;
  render(): void;
  toast(msg: string, dur?: number): void;
  spawnAhead(id: SpeciesId): Creature;
  spawnDrift(): void;
  startStorm(): void;
  setBoat(x: number, y: number): void;
  setZoomNow(z: number): void;
  toggleLight(): void;
  holdStickForward(): void;
  takePhoto(): void;
  boat: { x: number; y: number; heading: number };
  subject(): Creature | null; // what a photo would record right now
  view(): { hw: number; hh: number }; // half the visible area, metres
}

export function installDevTools(api: DevApi) {
  // console / test-script access
  (window as unknown as { dev: DevApi }).dev = api;
  const q = new URLSearchParams(location.search);

  // ---- title screen
  if (q.get('titlesp')) api.title.force(q.get('titlesp') as SpeciesId);
  if (q.has('titleskip')) api.title.skip(Number(q.get('titleskip')) || 9);

  // ---- opening scene
  if (q.has('intro')) {
    api.skipTutorial();
    api.startGame();
    const ff = Number(q.get('ff') || 0);
    if (ff)
      window.setTimeout(() => {
        for (let k = 0; k < ff / 0.05; k++) api.update(0.05);
      }, 1500);
  }

  // ---- start with a creature in view
  const id = q.get('spawn') as SpeciesId | null;
  if (!id || !api.species.includes(id)) return;
  api.setIntroOff();
  if (q.has('rare')) api.setDevRare();
  if (q.has('bench'))
    window.setTimeout(() => {
      const t0 = performance.now();
      for (let k = 0; k < 60; k++) api.render();
      const ms = (performance.now() - t0) / 60;
      api.toast(`BENCH ${ms.toFixed(2)} ms/frame (${api.creatures.length} creatures)`, 30);
    }, 1200);
  if (q.has('drift')) api.spawnDrift();
  if (q.has('storm')) api.startStorm();
  if (q.get('pos')) {
    const [px, py] = q.get('pos')!.split(',').map(Number);
    api.setBoat(px, py);
  }
  if (q.has('notut')) api.skipTutorial();
  api.startGame();
  if (q.has('zoom')) api.setZoomNow(Number(q.get('zoom')));
  const c = api.spawnAhead(id);
  for (const k of api.creatures) {
    k.emerge = 1;
    k.phase = 'swim';
  }
  if (q.has('size')) {
    c.size = Number(q.get('size'));
    c.seg = (c.size * c.def.chain) / (c.def.segs - 1);
  }
  if (q.has('rare')) c.rare = true;
  if (q.has('light')) api.toggleLight();
  if (q.has('move')) api.holdStickForward();
  if (q.has('shot')) window.setTimeout(() => api.takePhoto(), 800);
}
