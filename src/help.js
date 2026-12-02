// ---------- Help tab: every how-to answer in one place ----------
const FAQ = [
  { group: 'Learning algorithms', items: [
    { id: 'diagrams', q: 'How do I read the case diagrams?', a: `
      <p>Each diagram is the top of the cube, drawn at the angle you start the algorithm from. The thin strips around the edge are the side stickers you see from the front, right, back and left.</p>
      <ul><li><b>PLL:</b> arrows show where pieces travel. The Front, Right, Back and Left readouts under each card say what to look for on that side: headlights, a 2-bar, a full bar or opposite colours.</li>
      <li><b>OLL:</b> yellow is yellow, grey is any other colour. Cases are grouped by the yellow shape on top.</li>
      <li><b>Colourblind mode</b> puts a letter on every coloured sticker: G green, O orange, R red, B blue, W white. Yellow is left blank.</li></ul>` },
    { id: 'order', q: 'What order should I learn the cases in?', a: `
      <p><b>PLL first.</b> You already know the 2-look set (marked 2-look). Full PLL is 21 algorithms, every solve uses one, and it removes a whole look. Start with Jb, T and Ja, then the A perms, and leave the G perms for last.</p>
      <p><b>Then OLL.</b> Start with the T, P, C, W and Square groups, which use short, easy triggers. Then Fish, Lightning, Awkward and Knight move. Leave the L, Line and Dot cases for last; your 2-look OLL covers them until then.</p>` },
    { id: 'twolook', q: 'What does the 2-look filter show?', a: `
      <p><b>PLL:</b> the 7 cases of 2-look PLL: Aa, T and Y for the corners, then H, Ua, Ub and Z for the edges.</p>
      <p><b>OLL:</b> step 1 is orienting the edges (line, L shape or dot), with the corners drawn blank because they can be anything. Step 2 is the 7 Cross cases, which orient the corners. You can practise the edge cases on the smart cube too; they count as done once the yellow cross is complete.</p>` },
    { id: 'progress', q: 'How do I track which cases I know?', a: `
      <p>Tap the New / Learning / Learned tag on a case to change it. The filters at the top of each list use it, and so does "Not learned yet" in the trainers. Practising a case on the smart cube moves it from New to Learning automatically.</p>` },
    { id: 'algs', q: 'How do I choose my algorithm for a case?', a: `
      <p>Tap a case's name or diagram to open its page. Most cases list two to five algorithms from SpeedCubeDB, each checked to solve that case. Tap <b>Use this one</b> and it becomes the algorithm shown on the case card.</p>
      <p>Each algorithm shows how many times you've used it, with your best and average time. Those come from practising on the case page and from your timed solves.</p>
      <p>If you solve a case with an algorithm that isn't listed, the case page offers to add it as an option.</p>` },
    { id: 'f2l', q: 'How do the F2L cases work?', a: `
      <p>The F2L tab lists the 41 standard cases for the front-right slot: the cross and three pairs are solved, and the last corner and edge are in the top layer or in the slot. Cases are grouped by where those two pieces are, and numbered as on SpeedCubeDB.</p>
      <p>In each diagram, the two coloured pieces in the top layer or slot are the pair you're solving. Grey is the rest of the top layer. Some cases have fingertrick notes, and the Fingertricks guide at the bottom covers grips, moves and lookahead drills.</p>
      <p>When your smart cube has the cross and three pairs solved, the F2L tab names the last pair's case at any angle. Timed solves name the case of every pair. "Advanced pair" means a piece was stuck in another slot.</p>` },
    { id: 'trainer', q: 'How does the Trainer tab work?', a: `
      <ul><li><b>PLL 2-side:</b> shows a random PLL at a random angle, with only two sides visible, like in a real solve. Pick which case it is.</li>
      <li><b>OLL cards:</b> flashcards at a random angle. Name the case in your head, then reveal and mark whether you got it.</li></ul>
      <p>"Not learned yet" limits either mode to cases you haven't marked Learned.</p>` },
  ] },
  { group: 'Smart cube', items: [
    { id: 'connect', q: 'Which cubes and browsers work?', a: `
      <p>The MoYu WeiLong AI, the XMD Tornado V4 AI and the GAN i4. Other GAN smart cubes (GAN12 ui, i Carry, i3 and similar) should work too but haven't been tested. GAN cubes need their address the first time on a phone: you'll find it in GAN's Cube Station app or acubemy. Use Chrome or Edge on Windows, Mac or Android. On iPhone or iPad, use the free Bluefy browser app.</p>
      <p>Bluetooth doesn't work inside Claude's preview of this app. Open your hosted copy (the one on Netlify) to connect.</p>
      <p>To connect, turn a face to wake the cube, tap <b>Connect</b> at the top right of any page, and pick it from the list. Once connected, that button shows your cube and battery; tap it for Mark as solved, Reset view, turn animation and Disconnect. If the app asks for the cube's address, you can find it in csTimer's Bluetooth log or in the WCU or QiYi app.</p>` },
    { id: 'phone', q: 'Does it work on my phone?', a: `
      <p>Yes. On a phone the tabs move to a bar at the bottom of the screen, and the Timer puts your result first after a solve. The tab bar hides while you solve, so you can't tap it by accident.</p>
      <ul><li><b>Android:</b> use Chrome. <b>iPhone or iPad:</b> Safari and Chrome can't use Bluetooth, so use the free Bluefy browser app.</li>
      <li>While your cube is connected, the screen stays awake so it doesn't dim mid-solve. You can turn this off in the settings menu (top right), under Screen.</li>
      <li>Your cube's saved address shows when you tap the cube button at the top. <b>Change</b> forgets it, so you can enter a new one next time you connect.</li>
      <li>On Android you can install it as an app; see "How do I install Cubest?".</li></ul>` },
    { id: 'install', q: 'How do I install Cubest?', a: `
      <p>Open your Netlify address in <b>Chrome</b> (Android, Windows or Mac) or <b>Edge</b>, then tap the settings button (top right) and <b>Install Cubest</b>. If you don't see it, use the browser's own menu: <b>Install app</b> or <b>Add to Home screen</b>. Cubest then opens in its own window with its icon, works offline for learning and timing, and keeps all your solves.</p>
      <ul><li><b>iPhone and iPad:</b> apps added to the home screen run on Safari's engine, which has no Bluetooth, so the cube wouldn't connect. Keep using Cubest in the Bluefy browser instead (you can bookmark it there).</li>
      <li>When you upload a new version to Netlify, the installed app picks it up the next time you open it while online.</li>
      <li>The AI coach needs the internet; everything else works offline.</li></ul>` },
    { id: 'tracking', q: 'What if the app loses track of my cube?', a: `
      <p>Bluetooth messages sometimes arrive late or get lost, especially on phones. The app checks itself against the cube's own state: the Tornado V4 sends it with every turn, and the WeiLong is asked for it whenever the cube is still. If they disagree, the app quietly corrects itself, and this still works after <b>Mark as solved</b>. The Smart cube tab shows how many times this has happened.</p>
      <p>If it's still wrong, solve the cube and tap <b>Mark as solved</b> (or turn the yellow face four times, D4). Keeping the app open and on screen while you solve also helps, since phones slow down Bluetooth for background tabs.</p>` },
    { id: 'sync', q: 'What is the "Sync your cube" window?', a: `
      <p>Each time you connect, the app shows the state your cube reports, from the front and the back. Hold the cube with white on top and green facing you and check it matches.</p>
      <ul><li><b>That's correct</b> (or U4) keeps the cube's state. This also sets the starting angle of the 3D view.</li>
      <li><b>Mark as solved</b> (or D4): solve your real cube first, then use this when the picture doesn't match.</li></ul>` },
    { id: 'gestures', q: 'What do U4 and D4 do?', a: `
      <p>Four turns of the same face, in the same direction, within 2 seconds. With white on top: <b>U4</b> is the white face, <b>D4</b> is the yellow face.</p>
      <table class="faq-table"><thead><tr><th>Where</th><th>D4</th><th>U4</th></tr></thead><tbody>
      <tr><td>Sync window</td><td>Mark as solved</td><td>That's correct</td></tr>
      <tr><td>Anywhere else</td><td>Mark as solved</td><td>Reset the 3D view</td></tr>
      <tr><td>Start of a timed attempt</td><td>Cancel it and mark solved</td><td>Cancel it, back to inspection</td></tr>
      <tr><td>Middle of a solve</td><td>Ignored</td><td>Ignored</td></tr></tbody></table>
      <p>While you're setting up or doing a practice case, D4 is ignored, because a setup ending in U2 followed by a U2 adjustment would trigger it by accident. Use the <b>Mark as solved</b> button there instead.</p>
      <p>The <b>Mark as solved</b> button does the same as D4. Use either whenever the app's picture stops matching your cube.</p>` },
    { id: 'view', q: 'How does the 3D view work?', a: `
      <p>Both cubes have a gyroscope, so the 3D cube turns as you turn the real one. It runs about 60 milliseconds behind your cube, which makes the motion smooth.</p>
      <p>If the picture is off, hold white on top and green facing you, then tap <b>Reset view</b> or do U4.</p>
      <p><b>Turn animation</b> (on the Smart cube tab): Smooth plays each turn in about 90 milliseconds, Fast in about 60, and Off snaps straight to the new state. When you turn quickly the animation speeds up, and it skips ahead if it falls more than a few turns behind, so the picture never lags your cube for long. Timing and detection always use your real turns, not the animation.</p>` },
    { id: 'detect', q: 'How does the app name the case on my cube?', a: `
      <p>The cube reports its exact state. As soon as your first two layers are solved, the app works out the OLL or PLL case, at any angle and with any colour on top. On the OLL and PLL tabs, the matching card lights up and scrolls into view.</p>` },
    { id: 'casepage', q: 'How do I practise a case on the smart cube?', a: `
      <ol><li>Open the case's page from the F2L, OLL or PLL list.</li>
      <li>Start from solved. Hold <b>yellow on top and green facing you</b>, then do the setup moves. Each move lights up as you do it. If you go off track, do the boxed moves to get back.</li>
      <li>When it says "Go!", do any algorithm. The timer starts on your first turn, and turning the top layer before you start doesn't count.</li>
      <li>While you turn, your algorithm lights up move by move. If you start a different listed option, or hold the cube at another angle, it switches to follow that one. A wrong turn shows a boxed move to undo it, named the way you're holding the cube at that point. Take as long as you need; pausing doesn't end the attempt. <b>Start over</b> resets it, and turning back to the starting case restarts it too.</li>
      <li>The page shows your time, which listed algorithm you used and, with a gyro cube, how many times you rotated the cube. If that's more than the algorithm needs, it says so. Each option also shows how many rotations it has.</li></ol>
      <p>For F2L, setups only need the first two layers solved, so you can keep going without solving the top layer between attempts.</p>` },
    { id: 'practice', q: 'How does random practice work?', a: `
      <p>On the Smart cube tab, <b>Start practice</b> gives you a setup for a random case, then times your algorithm on the real cube. You can hold any colour on top for these setups, because the app only checks the result.</p>
      <p>"Hide case name until done" keeps the name hidden so you also practise recognition. Your slowest cases are listed so you know what to drill.</p>` },
  ] },
  { group: 'Timer', items: [
    { id: 'timer', q: 'How does a timed solve work?', a: `
      <ol><li><b>Scramble.</b> Hold white on top and green facing you, the official way to apply a scramble. Each move lights up as you do it. If you turn the wrong face, the fix appears in a dashed box.</li>
      <li><b>Inspection.</b> A 15-second countdown starts when the scramble is done, with warnings at 8 and 12 seconds. Starting after 15 seconds adds +2, and after 17 is a DNF. You can switch inspection off.</li>
      <li><b>Solve.</b> The timer starts on your first turn and stops when the cube is solved. Your result shows straight away with a stage bar and an Analysis button, and stays until you start the next scramble.</li></ol>
      <p><b>Without a smart cube:</b> the timer works by hand. Scramble your cube from the scramble shown, then hold <b>Space</b> (or touch and hold the time on a phone) until the time turns <b>blue</b>, and let go to start. With inspection on, the first tap starts the 15 seconds, then hold and let go to start the solve. Press any key or tap anywhere to stop. Manual solves count in your session stats and averages, but have no step breakdown, since the app can't see your turns.</p>
      <p><b>Abort:</b> during inspection or a solve, tap anywhere (or press Esc) and an <b>Abort</b> button appears under the time. Aborting throws the attempt away without saving it, and a new scramble appears once the cube is solved again.</p>
      <p>Use +2, DNF and Delete under the time to correct a result.</p>` },
    { id: 'splits', q: 'What do the splits and stats mean?', a: `
      <ul><li><b>Cross, F2L, OLL, PLL:</b> time, turns and turns per second for each stage. Your cross colour is detected automatically.</li>
      <li><b>F2L pairs:</b> the time for each pair.</li>
      <li><b>Longest F2L pause:</b> your biggest stop during F2L, and how many stops went over 0.6 seconds. These pauses are where lookahead shows.</li>
      <li><b>2-look tag:</b> you did that step in two algorithms.</li>
      <li><b>Session:</b> best, ao5, ao12 and mean, plus stage averages over your last 12 solves.</li></ul>` },
    { id: 'sessions', q: 'How do sessions work?', a: `
      <p>Each session keeps its own solves and stats, so you can separate, say, warm-up from practice or one cube from another. Use the session box in the sidebar (or "Solves" at the top on a phone) to switch, start a <b>New</b> session, <b>Rename</b> it or <b>Delete</b> it. Delete and Clear session both ask you to tap twice.</p>
      <p>Solves you timed before sessions existed are in "Default session". Delete is inside <b>Rename</b>.</p>
      <p><b>Export and backup</b> (settings menu, top right, under Sessions):</p>
      <ul><li><b>Export this session (CSV)</b>: a spreadsheet of every solve with time, penalty, date, scramble, stage times, cases, turns, TPS and rotations. Opens in Excel or Google Sheets.</li>
      <li><b>Export this session (Cubest file)</b> or <b>Back up all sessions</b>: a full copy, including the turn-by-turn data the Analysis uses.</li>
      <li><b>Import a Cubest file</b> brings a backup back, for example on another device or a new web address. It adds new sessions and any solves you don't already have, so importing the same file twice won't double anything.</li></ul>
      <p>Your solves only live in this browser, so a backup now and then is a good idea.</p>` },
    { id: 'aicoach', q: 'How does the AI coach work?', a: `
      <p>At the bottom of a solve's Analysis, <b>Generate AI analysis</b> sends that solve's breakdown (steps, times, turns, cases, rotations and your recent stage averages) to an AI, which replies with a verdict, where you lost the most time, what happened and what to practise next. The result is saved with the solve.</p>
      <ul><li><b>In the Claude version of this app</b>, Claude works with no setup.</li>
      <li><b>On your own copy (e.g. Netlify)</b>, open <b>AI settings</b>, pick Claude or Gemini and paste your API key (from console.anthropic.com or aistudio.google.com). The key stays in this browser and is sent only to that provider. You can change the model name there too.</li>
      <li><b>Automatic:</b> tick <b>AI analysis after each solve</b> on the Timer (or in AI settings) and a short verdict, the biggest time loss and one thing to practise appear on the result screen a few seconds after each solve. <b>Full analysis</b> opens the rest. This sends one request per solve.</li>
      <li><b>No key?</b> <b>Copy for AI chat</b> copies the same data and instructions, so you can paste them into Claude or Gemini yourself.</li></ul>
      <p><b>Analyse session</b> (under the session name) does the same for the whole session: stage averages with recognition and execution, then an AI look at your bottlenecks, slowest cases and what to practise first. It uses up to your last 50 solves.</p>
      <p>AI can get things wrong, so check its points against the reconstruction.</p>` },
    { id: 'guide', q: 'What does the Guide do?', a: `
      <p>Tick <b>Guide: show the best next moves</b> on the Timer (smart cube needed). After you scramble, a panel under the time shows the best way on from where your cube is, and follows your turns:</p>
      <ul><li><b>Cross:</b> the shortest white cross, usually 5 to 8 moves. Hold white on the bottom and green in front.</li>
      <li><b>F2L:</b> the pair that's quickest to solve next and its moves, plus how many moves the other pairs would take. It sticks to R, U and L turns where that costs at most a couple of extra moves, and only uses B when nothing else is close.</li>
      <li><b>OLL and PLL:</b> the case and your chosen algorithm, with the top-layer turn to do first. Set <b>Last layer</b> to <b>2-look</b> to do each in two steps: OLL as edges (dot, line, L) then corners, and PLL as corners (T perm for headlights, Y perm otherwise) then edges (Ua, Ub, H, Z). It uses the algorithms you picked on those case pages.</li></ul>
      <p>Moves you've done grey out. If you go a different way, it works out a new plan from wherever the cube is. For each pair it picks how to hold the cube, the way solvers rotate to bring a pair to the front: when that's easier it shows a rotation first (<b>y</b>, <b>y'</b> or <b>y2</b>), then names the moves from your new angle, and keeps track of how you're holding it. With a gyro cube it reads how you're actually holding the cube (the same as the 3D view), so the move names always match your angle: rotations are suggestions, and if you solve a pair from where you are, the names are still right. If the 3D cube doesn't match how you hold it, tap <b>Reset view</b> while holding white on top and green in front. Guided solves are saved with a <b>G</b> tag and don't count as PBs; for clean averages, practise them in their own session.</p>` },
    { id: 'rotations', q: 'How are cube rotations counted?', a: `
      <p>The gyro in your smart cube tracks how you hold it. A rotation counts when the cube settles into a new position (turned 90° or 180°) for about a fifth of a second. Wrist tilts, regrips and the wobble from turning don't count.</p>
      <ul><li><b>y</b> is turning the cube about the vertical axis (your cross on the bottom); <b>x/z</b> is tipping it forwards or sideways.</li>
      <li>You'll see the count on the result screen, per stage in the stage bar and the Analysis, and your F2L average in the sidebar.</li>
      <li>Each rotation usually costs 0.2–0.4 s and breaks your look-ahead. Most rotations in F2L are y's to bring a pair to the front-right; solving pairs in the back and left slots cuts them down. Fast solvers often do F2L with 0–2.</li>
      <li>Some OLL and PLL algorithms rotate on purpose (an x in a few OLLs, the E perm), so a rotation there isn't always a mistake.</li>
      <li>Only solves timed with a gyro cube connected have rotations, and the count can occasionally be off by one if the gyro drifts.</li></ul>` },
    { id: 'analysis', q: 'How do I analyse a solve?', a: `
      <p>Tap <b>Analyse solve</b> on the last solve, or tap any time in your history.</p>
      <ul><li><b>Timeline:</b> each step split into recognition (the pause before you start it) and execution.</li>
      <li><b>Reconstruction:</b> your turns for each step, written with your cross colour on the bottom. Cube rotations aren't written into the turns, so a back-slot pair may appear as B or L turns, but each step is tagged with the rotations you made in it.</li>
      <li><b>Step table:</b> recognition, execution, step time, running total, turns and TPS for each step. OLL and PLL also show which algorithm you used.</li></ul>
      <p>Solves timed before the analysis feature was added only have the summary.</p>` },
  ] },
  { group: 'Your data', items: [
    { id: 'data', q: 'Where are my times and settings saved?', a: `
      <p>In this browser on this device only. That covers solves, case progress, chosen algorithms, the theme and colourblind settings. Nothing is uploaded. Clearing your browser's site data removes them, and another device or browser starts fresh.</p>` },
    { id: 'credits', q: 'Credits', a: `
      <ul><li>Smart cube protocols follow <a href="https://github.com/cs0x7f/cstimer" target="_blank" rel="noopener">csTimer</a> (GPL-3.0).</li>
      <li>Gyro decoding follows <a href="https://github.com/poliva/smartcube-web-bluetooth" target="_blank" rel="noopener">smartcube-web-bluetooth</a> (MIT).</li>
      <li>Scrambles use <a href="https://github.com/cs0x7f/min2phase.js" target="_blank" rel="noopener">min2phase.js</a> (GPL-3.0 / MIT).</li>
      <li>Algorithm options are from SpeedCubeDB via <a href="https://github.com/moishy-r/moishy-cubing" target="_blank" rel="noopener">@moishy/algsets</a> (MIT), each checked in the app's cube simulator.</li>
      <li>Encryption uses <a href="https://github.com/ricmoo/aes-js" target="_blank" rel="noopener">aes-js</a> (MIT).</li></ul>` },
  ] },
];
let FAQ_OPEN = null;
function renderHelp() {
  return `<section class="intro"><div><h1>Help</h1><p>How everything in Cubest works.</p></div></section>
    <div class="faq-search"><label for="faq-q" class="sr">Search help</label><input id="faq-q" type="search" placeholder="Search help, e.g. inspection, D4, sync" autocomplete="off"></div>
    <p class="hint" id="faq-none" hidden>No answers match. Try a shorter word.</p>
    ${FAQ.map(g => `<section class="faq-group" data-group><h2 class="gh">${esc(g.group)}</h2>
      ${g.items.map(it => `<details class="faq" id="faq-${it.id}" data-faq-id="${it.id}"><summary>${esc(it.q)}</summary><div class="faq-a">${it.a}</div></details>`).join('')}</section>`).join('')}`;
}
views.help = renderHelp;
function openFaq(id) {
  const d = document.getElementById('faq-' + id); if (!d) return;
  d.open = true;
  d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
// "How it works" links: <a class="helplink" href="#help" data-faq="…">
document.addEventListener('click', e => { const a = e.target.closest('[data-faq]'); if (!a) return; FAQ_OPEN = a.dataset.faq; try { if (SV != null) closeSolve(); } catch (err) {} try { if (CM) closeCase(); } catch (err) {} if (location.hash === '#help') { e.preventDefault(); const id = FAQ_OPEN; FAQ_OPEN = null; openFaq(id); } });
const _route2 = route; route = function () { _route2(); if ($('#main').dataset.v === 'help' && FAQ_OPEN) { const id = FAQ_OPEN; FAQ_OPEN = null; setTimeout(() => openFaq(id), 30); } };
document.addEventListener('input', e => {
  if (e.target.id !== 'faq-q') return;
  const q = e.target.value.trim().toLowerCase(); let any = false;
  document.querySelectorAll('.faq').forEach(d => { const hit = !q || d.textContent.toLowerCase().includes(q); d.hidden = !hit; if (q && hit) d.open = true; any = any || hit; });
  document.querySelectorAll('[data-group]').forEach(g => { g.hidden = ![...g.querySelectorAll('.faq')].some(d => !d.hidden); });
  document.getElementById('faq-none').hidden = any;
});
function helpLink(id, label) { return `<a class="helplink" href="#help" data-faq="${id}">${label || 'How it works'}</a>`; }
if (location.hash === '#help') route();
