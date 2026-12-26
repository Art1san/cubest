// All printed moves use a fixed white-down, green-front grip. Rotate the
// move names to the requested slot, never the physical smart-cube state.
const PairDrill = (() => {
  const slots = ['1,1', '-1,1', '-1,-1', '1,-1']; // same order as SLOT_NAMES
  const auf = ['', 'U', 'U2', "U'"];
  const pick = items => items[Math.floor(Math.random() * items.length)];
  const inSlot = (alg, slot) => alg.split(' ').map(m => yName(slot, m)).join(' ');
  const length = moves => moves.split(' ').length;
  function preferred(c) {
    try { return faceOnly(myAlg(c)); } catch { return ''; }
  }

  // The selected algorithm can have a different starting angle from the
  // setup. A user-entered algorithm is only offered if it actually works.
  function insertion(st, c, slot) {
    for (const turns of new Set([preferred(c), faceOnly(c.alg)])) {
      if (!turns) continue;
      for (const u of auf) {
        const solution = faceOnly(u + ' ' + inSlot(turns, slot));
        if (Cube.f2lSolved(Cube.apply(Cube.clone(st), solution))) return solution;
      }
    }
    throw new Error('No insertion for ' + c.id + ' in the ' + SLOT_NAMES[slot] + ' slot');
  }

  function create(c, slot, look = false) {
    const bottom = 'U', frame = solverFrame(bottom);
    const nextSlot = look ? (slot + 1 + Math.floor(Math.random() * 3)) % 4 : null;
    // Prefer a different short built-in trigger for setup so that undoing
    // the scramble is not always the algorithm the user wants to learn.
    const choices = ALG_OPTIONS[c.id].map(faceOnly).sort((a, b) => length(a) - length(b));
    const short = choices.filter(a => length(a) <= length(choices[0]) + 2);
    const mine = preferred(c);
    const alternatives = short.filter(a => a !== mine);
    const base = pick(alternatives.length ? alternatives : short);
    let setup = faceOnly(inSlot(Cube.invert(base), slot) + ' ' + pick(auf));
    const solution = insertion(Cube.apply(Cube.solved(), setup), c, slot);
    let nextCase = null, follow = '';
    if (look) {
      // Open another slot first. The first setup and solution preserve it,
      // but can change its top-layer pieces. Identify the actual next case
      // *after* the first insertion before computing its solution.
      const extra = inSlot(pick(["R U R'", "R U' R'", "F' U F", "F' U' F"]), nextSlot);
      setup = faceOnly(extra + ' ' + setup);
      const afterFirst = Cube.apply(Cube.solved(), setup + ' ' + solution);
      nextCase = F2L.detect(afterFirst, 'D').case;
      follow = insertion(afterFirst, nextCase, nextSlot);
    }
    const raw = {};
    for (const [face, pos] of Object.entries(frame.map)) raw[pos] = face;
    const target = Cube.apply(Cube.solved(), setup.split(' ').map(m => raw[m[0]] + m.slice(1)).join(' '));
    return { setup, solution, follow, target, frame, bottom, slot, nextSlot, c, nextCase };
  }

  // Neither cubie in this slot belongs to the last layer. An unsolved
  // slot like this can be an insertion error or an intentional setup.
  function occupied(view, slot) {
    const [x, z] = slots[slot].split(',').map(Number);
    const yellow = Cube.at(view, FACE_N.U, FACE_N.U).c;
    return !view.some(s => s.p[0] === x && s.p[2] === z && s.p[1] <= 0 && s.c === yellow);
  }

  // Test the resulting pieces instead of the move sequence. This accepts
  // alternate solutions, regrips and recovery after a mistaken insertion.
  function progress(drill, rawState) {
    const { frame, slot, nextSlot } = drill;
    const view = Cube.apply(Cube.clone(rawState), frame.r);
    if (!Analyze.crossDone(view)) return { first: false, done: false, hint: 'Restore the white cross and match the side centres.' };
    const filled = Analyze.solvedSlots(view);
    const missing = slots.findIndex((key, i) => i !== slot && i !== nextSlot && !filled.includes(key));
    if (missing >= 0) return { first: false, done: false, hint: 'Restore the ' + SLOT_NAMES[missing] + ' pair. Try undoing the last insertion.' };
    const first = filled.includes(slots[slot]), done = filled.length === 4;
    const current = first ? nextSlot : slot;
    let hint = '';
    if (!first && nextSlot != null && filled.includes(slots[nextSlot])) {
      hint = 'Second pair solved first. Finish the ' + SLOT_NAMES[slot] + ' pair.';
    } else if (!done && occupied(view, current) && !occupied(Cube.apply(Cube.clone(drill.target), frame.r), current)) {
      hint = 'Take the ' + SLOT_NAMES[current] + ' pair out. Match both side centres and keep white on the bottom.';
    }
    return { first, done, hint };
  }
  return { create, progress };
})();
