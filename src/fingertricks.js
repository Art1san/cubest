// A two-handed, right-dominant teaching grip. x points right, y up and z towards
// the solver. Each grip is the position of the left and right thumbs in quarter
// turns about x: -1 underneath, 0 in front, 1 on top. The move is never mirrored.
const FingerTricks = (() => {
  const names = ['thumb','index','middle','ring','little finger'];
  const hand = side => side > 0 ? 'Right' : 'Left';
  const slot = side => side > 0 ? 1 : 0;
  const thumb = g => ['bottom','front','top'][g+1];
  const grips = [-1,0,1].flatMap(l => [-1,0,1].map(r => [l,r]));
  const quarter = Math.PI / 2;
  // A stroke names the actual sticker under the pad at contact and the
  // outward normal. Both are rotated with the moving slab, in cube space.
  const pad = (digit, point, normal) => ({digit,point,normal});
  function action(move, before, previous, next) {
    const {face, n} = move, {axis, layers, angle} = Cube.turnGeometry(move);
    if (!n || !'RLrlxUuDdFfBMSy'.includes(face)) return null;
    const upper = face.toUpperCase(), wide = 'rludf'.includes(face);
    const twice = n === 2, sign = Math.sign(angle), after = before.slice();
    const base = {face, axis, layers, angle, before, after, wide, twice};
    const grip = side => before[slot(side)];
    const wrist = 'RLrlx'.includes(face);
    if (wrist) {
      const side = face === 'x' ? 0 : upper === 'R' ? 1 : -1;
      // A half turn is a single wrist roll across the full range, never two
      // identical quarter turns with a magical grip reset between them.
      const delta = twice ? -2 * grip(side || 1) : -sign;
      if (!delta) return null;
      for (const s of [-1,1]) {
        if (side && side !== s) continue;
        after[slot(s)] += delta;
        if (Math.abs(after[slot(s)]) > 1) return null;
      }
      const from = grip(side || 1), to = from + delta;
      const positions=after.map((g,k)=>`${hand(k ? 1 : -1).toLowerCase()} thumb to the ${thumb(g)}`);
      const title = side ? hand(side) + ' wrist' + (wide ? ' · wide turn' : twice ? ' · half turn' : '') : 'Both wrists · rotate';
      const tip = side
        ? `Roll the ${wide ? 'two layers' : side === 1 ? 'right face' : 'left face'} with your thumb moving from ${thumb(from)} to ${thumb(to)}.`
        : before[0]===before[1] ? `Roll the whole cube. Both thumbs move from ${thumb(from)} to ${thumb(to)}.`
        : `Roll the whole cube, ${positions.join(' and ')}.`;
      return {...base,kind:'roll',side,angle:-delta*quarter,delta,title,tip};
    }
    if (face === 'y') {
      if (twice || before.some(Boolean)) return null;
      return {...base,kind:'yaw',side:0,title:'Both hands · rotate',
        tip:`Turn the whole cube. Bring the ${sign < 0 ? 'right' : 'left'} face to the front.`};
    }
    // Wide horizontal and front flicks use two pads and a free supporting
    // layer. Reserve the opposite hand for that layer before the flick.
    if (wide && (twice || before.some(Boolean))) return null;
    const flick = (side, strokes, style, tip, cost = 0, dir = sign) => {
      const id = strokes.map(row => row.map(p => names[p.digit]).join(' + ')).join(' → ');
      return {...base,kind:'flick',side,strokes,style,angle:dir*Math.abs(angle),cost,
        title:hand(side) + ' ' + id,tip};
    };
    const back = (d,s,y) => pad(d,[s*1.04,y,-1.5],[0,0,-1]);
    const front = (d,s,y) => pad(d,[s*1.04,y,1.5],[0,0,1]);
    const top = (d,s,z) => pad(d,[s*1.04,1.5,z],[0,1,0]);
    const under = (d,s,z) => pad(d,[s*1.04,-1.5,z],[0,-1,0]);
    if (upper === 'U' || upper === 'D') {
      const up = upper === 'U', y = up ? 1 : -1;
      let side = -sign;
      if (twice) {
        // A turned wrist can't comfortably deliver an index-middle double.
        // For M sequences leave the right hand free for the next slice.
        side = up && previous?.face !== 'M' && next?.face !== 'M' ? 1 : -1;
        if (grip(side)) side *= -1;
        if (grip(side)) return null;
        const digits = up ? [1,2] : [4,3];
        return flick(side, digits.map(d => [back(d,side,y)]), 'double',
          up ? 'Pull twice from the back. Use your index first, then your middle finger.' :
            'Pull the lower back corner towards you. Follow your little finger with your ring finger.',0,-side);
      }
      if (wide) {
        return flick(side,[[back(up ? 1 : 3,side,y),back(2,side,0)]],'wide',
          `Pull both layers forward together. Hold the ${up ? 'bottom' : 'top'} layer still.`);
      }
      if (up && (grip(side) < 0 || (side === 1 && (previous?.face === 'M' || next?.face === 'M'))) && !grip(-side)) {
        return flick(-side,[[front(1,-side,1)]],'push',
          `Push the front-${side > 0 ? 'left' : 'right'} corner away with your index finger.`);
      }
      if (up && grip(side) === 1) {
        return flick(side,[[back(1,side,y)]],'pinch',
          `Keep your ${hand(side).toLowerCase()} thumb on top. Pinch the back corner forward with your index finger.`);
      }
      if (grip(side)) return null;
      // Start a single upper flick slightly inboard so the pad can curl
      // around the corner without lifting the knuckle above the top face.
      const contact=up ? pad(1,[side*.82,y,-1.5],[0,0,-1]) : back(3,side,y);
      return flick(side,[[contact]],'pull',
        `Pull the ${up ? 'upper' : 'lower'} back-${side > 0 ? 'right' : 'left'} corner towards you.`);
    }
    if (upper === 'F' || face === 'B' || face === 'S') {
      const z = face === 'B' ? -1 : face === 'S' ? 0 : 1;
      const side = -sign;
      if (twice) {
        if (before.some(Boolean) || z !== 1) return null;
        return flick(1,[[top(1,1,1)],[top(2,1,1)]],'double',
          'Flick down twice on the front-right corner, index first, then middle.',0,-1);
      }
      if (wide) return flick(side,[[top(1,side,1),top(2,side,0)]],'wide',
        'Flick the front and middle layers down together. Leave the back layer still.');
      if (z === 1 && sign > 0 && grip(1) <= 0) {
        return flick(1,[[under(0,1,1)]],'thumb','Place your right thumb under the front-right corner and push up.');
      }
      if (z === 1 && sign < 0 && grip(-1) === -1 && grip(1) === 1) {
        return flick(-1,[[under(0,-1,1)]],'thumb','Push the bottom-left corner up with your left thumb.');
      }
      if (grip(side) > 0 || (z !== 1 && grip(side))) return null;
      const what = z === 1 ? 'front corner' : z === -1 ? 'back corner' : 'middle slice';
      return flick(side,[[top(1,side,z)]],'down',
        `Hook the ${what} from above and flick down on the ${hand(side).toLowerCase()}.`);
    }
    if (face === 'M') {
      const side = grip(1) && !grip(-1) ? -1 : 1;
      if (grip(side)) return null;
      // The ring finger comes in diagonally. Land slightly past the centre
      // of the sticker so the side of its pad clears the fixed outer layer.
      const x=-side*.07;
      if (twice) return flick(side,[[back(3,x,-1)],[back(2,0,-1)]],'double',
        'Flick the bottom-back edge forward twice. Ring first, then middle. Hold both outer layers.',0,-1);
      return sign < 0
        ? flick(side,[[back(3,x,-1)]],'slice','Pull the bottom-back edge under the cube towards you.')
        : flick(side,[[under(3,x,1)]],'slice','Push the bottom-front edge underneath and away from you.');
    }
    return null;
  }

  function plan(moves) {
    if (!moves.length) return null;
    // Least-cost path through nine possible grips. Releasing either hand costs
    // much more than keeping a turned wrist through a trigger. Prefer a neutral
    // start/end and give the idle hand the job of stabilising the cube.
    let paths = [{after:[0,0],cost:0,prev:null}];
    for (let i=0;i<moves.length;i++) {
      const out = new Map();
      // For F (R U R' U') F' and its longer relatives, start with the
      // right thumb underneath. R then restores the home grip and the last
      // F' is a thumb push. F R' F' R deliberately uses the other setup.
      const frontTrigger = !i && moves[0].face==='F' && moves[0].n===1 &&
        moves[1]?.face==='R' && moves[1].n===1 && moves.slice(2,10).some(m=>m.face==='F' && m.n===3);
      for (const before of grips) {
        const step = action(moves[i],before,moves[i-1],moves[i+1]);
        if (!step) continue;
        for (const prev of paths) {
          const shifts = before.map((g,k)=>g-prev.after[k]);
          const changes = shifts.filter(Boolean).length;
          const amount = Math.abs(shifts[0])+Math.abs(shifts[1]);
          const idle = Math.abs(step.after[0])+Math.abs(step.after[1]);
          const cost = prev.cost + (frontTrigger && before[1]!==-1 ? 11 : 0) + (i ? changes*12 + 3*amount : 5*amount) +
            (i === moves.length-1 ? idle*2 : idle*.42) + (step.cost || 0);
          const k = step.after.join(',');
          if (!out.has(k) || out.get(k).cost > cost) out.set(k,{step,cost,after:step.after,prev});
        }
      }
      if (!out.size) return null;
      paths = [...out.values()];
    }
    const result = [];
    let path = paths.reduce((a,b) => a.cost <= b.cost ? a : b);
    while (path.step) {
      const step = path.step;
      step.regrip = [-1,1].filter(s=>path.prev.step && step.before[slot(s)] !== path.prev.after[slot(s)]);
      step.duration = step.kind === 'yaw' ? 1260 : step.twice ? 1240 :
        step.kind === 'roll' ? 880 : step.style === 'pinch' ? 750 : 805;
      result.unshift(step);
      path = path.prev;
    }
    for (let i=0;i<result.length;i++) {
      const step = result[i], next = result[i+1];
      // Keep the outer layer braced throughout M/U sequences, including
      // while the other hand executes a push or a double flick.
      if (step.face==='U' && !step.before.some(Boolean)) {
        const slice=[result[i-1],next].find(a=>a?.face==='M' && a.side!==step.side);
        if (slice) step.brace=slice.side;
      }
      // Transfer one hand at a time if both sets of supports have to move.
      const both = ['f','y','B'].includes(step.face) || ['f','y','B'].includes(next?.face)
        || (step.face==='F' && (next?.regrip.length || next?.face==='M'))
        || (step.style==='pinch' && next?.face==='F' && next.side!==step.side);
      const first = step.side || -(next?.side || 1);
      step.transfer = both ? [first,-first] : next?.regrip || [];
      // A quick flick leaves more of the beat to uncurl. A loaded wrist
      // stays in contact longer, especially across a half turn.
      step.stroke=step.kind!=='flick' || step.style==='pinch' ? .73 :
        step.twice ? .66 : step.face==='M' ? .61 : .585;
      step.transition = step.transfer.length * (both ? 350 : 420);
      step.duration += step.transition;
    }
    return result;
  }
  return {plan, hand, thumb, names};
})();
if (typeof module !== 'undefined') module.exports = FingerTricks;
