// As dicas aparecem uma vez, somem com o gesto e só voltam se o jogador travar.
import assert from 'node:assert/strict';
import { World } from '../src/world.js';
const idle = { x: 0, y: 0, jump: false, jumpP: false };
const run = (w, s, inp = idle) => { let seen = new Set(); for (let i = 0; i < s * 60; i++) { w.step(inp); if (w.tip) seen.add(w.tip.type); } return seen; };
let w = new World();
assert(run(w, 1).has('move'), 'primeira vez mostra andar');
run(w, 1.2, { ...idle, x: 1 }); assert(w.known.has('move'));
assert.equal(run(w, 5).size, 0, 'depois de andar, some');
const known = [...w.known, 'jump', 'hang', 'climb', 'spring', 'vault', 'sling', 'lever'];
w = new World(null, known); const r = w.L.ropes[0]; w.p.x = r.ax - 200; w.p.y = w.ground(w.p.x); run(w, 0.2);
assert.equal(run(w, 7).size, 0, 'sem dica para quem já sabe');
assert.deepEqual([...run(w, 4)], ['hang'], 'parado por muito tempo: dica do obstáculo à frente');
console.log('dicas ok');
