// Generate in the solver's view (cross down), then relabel physical moves
// for the chosen bottom colour. No live cube, Guide or timer state is changed.
const CrossDrill = (() => {
  function rawMoves(frame, moves) {
    const physical = {};
    for (const [face, position] of Object.entries(frame.map)) physical[position] = face;
    return moves.replace(/[URFDLB]/g, face => physical[face]);
  }

  async function create(depth, bottom = 'U', plus = false) {
    if (!Number.isInteger(depth) || depth < 1 || depth > 8) throw new RangeError('Choose a cross length from 1 to 8.');
    const frame = solverFrame(bottom);
    if (!frame) throw new RangeError('Choose a cross colour.');
    for (let attempt = 0; attempt < 12; attempt++) {
      // First randomise all the other pieces. Solve just the cross, then put
      // those four edges at a sampled distance from home. A full-cube scramble
      // for the resulting position avoids giving away the inverted answer.
      const f = min2phase.randomCube();
      const { restore, moves } = await Guide.sampleCross(f, depth);
      const after = Cube.apply(Detect.fromFacelets(f), restore.join(' '));
      if (moves.length !== depth || !Analyze.crossDone(after) || (plus && Analyze.slotsDone(after))) continue;
      const solution = moves.join(' ');
      const start = Cube.apply(Cube.clone(after), Cube.invert(solution));
      const setup = Cube.invert(min2phase.solve(Detect.toFacelets(start)).trim());
      if ((' ' + setup).endsWith(' ' + Cube.invert(solution))) continue;
      if (Detect.toFacelets(Cube.apply(Cube.solved(), setup)) !== Detect.toFacelets(start)) continue;
      let follow = '';
      if (plus) {
        // The live planner expects the hardware frame, z2 from our view.
        const pair = await Guide.plan(Cube.apply(Cube.clone(after), 'z2'));
        if (pair.stage !== 'f2l' || !pair.moves.length) continue;
        follow = pair.moves.join(' ');
        const end = Cube.apply(Cube.clone(after), follow);
        if (!Analyze.crossDone(end) || !Analyze.slotsDone(end)) continue;
      }
      const target = Cube.apply(Cube.solved(), rawMoves(frame, setup));
      return { setup, solution, follow, target, frame, bottom, depth, plus };
    }
    throw new Error('Could not prepare this cross. Try another scramble.');
  }

  // Judge the resulting position, so alternative solutions work too.
  function check(drill, text) {
    const input = typeof text === 'string' ? text.trim().replace(/[’′]/g, "'") : '';
    const tokens = input.split(/\s+/);
    if (!tokens.every(m => /^[URFDLB]['2]?$/.test(m))) {
      return { valid: false, solved: false, turns: 0, state: null,
        message: "Enter face turns separated by spaces, such as R U2 F'." };
    }
    const turns = tokens.length;
    const state = Cube.apply(Cube.clone(drill.target), rawMoves(drill.frame, tokens.join(' ')));
    const view = Cube.apply(Cube.clone(state), drill.frame.r);
    const cross = Analyze.crossDone(view), solved = cross && (!drill.plus || Analyze.slotsDone(view) > 0);
    let message;
    if (!cross) message = 'The cross is incomplete. Match all four edges to their side centres.';
    else if (!solved) message = 'Cross solved. Insert one pair to finish.';
    else if (drill.plus) message = 'Cross and first pair solved.';
    else if (turns === drill.depth) message = 'Cross solved in the fewest possible turns.';
    else message = 'Cross solved. You used ' + (turns - drill.depth) + ' extra ' + (turns - drill.depth === 1 ? 'turn.' : 'turns.');
    return { valid: true, solved, turns, state, message };
  }
  return { create, check };
})();
