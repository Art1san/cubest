// ---------- Help tab: every how-to answer in one place ----------
const FAQ = [
  { group: 'Library', icon: 'library', items: [
    { id: 'findcase', q: 'How do I find a case quickly?', a: `
      <p>Open <a href="#pll">Library</a> and choose PLL, OLL or F2L. Type in Search cases, or press <kbd>/</kbd> to jump to it. Try <b>T perm</b>, <b>Sune</b>, <b>23</b> or a sequence such as <code>${moveText("R U R'")}</code>. All listed algorithms are included. Use <code>${moveText('R')}</code> for a right turn and <code>${moveText('r')}</code> or <code>${moveText('Rw')}</code> for a wide turn.</p>
      <p>Press Enter to open a single match. Escape clears your search. If something is missing, check your group and status filters.</p>` },
    { id: 'colours', q: 'What do the move colours mean?', a: `
      <p>Each letter names the face to turn. Its colour follows the centre on that face before the move. The colours change with your grip, including after rotations, wide turns and slices. Rotations and slices use neutral text.</p>
      <p>For a Timer scramble, hold white up and green in front. In the Library, start with yellow up and green in front. For example, a right turn looks like <code>${moveText('R', frameColours())}</code> in a scramble and <code>${moveText('R')}</code> in a Library algorithm. In both grips, R means right.</p>
      <p>The active move has an underline and a solid box. A dashed box shows a correction. For the labels and dots on the cube itself, see <a href="#help" data-faq="diagrams">How do I read the case diagrams?</a></p>` },
    { id: 'watch', q: 'Can I watch an algorithm without a smart cube?', a: `
      <p>Open a case and select <b>View moves</b> for an algorithm. Start with yellow up and green facing you. The highlighted move is next. Press Play, step through the moves, or select a move to jump to its starting position. You can also drag the cube or use the arrow keys.</p>
      <p><b>Compare</b> shows face turns, rotations and recorded times for the options. The mean covers up to five recent times. Viewing moves never changes your records.</p>` },
    { id: 'fingertricks', q: 'How do I practise finger tricks with the 3D hands?', a: `
      <p>In a case, choose <b>View moves</b> and turn <b>Hands</b> on. The white gloves show one right-handed way to do the moves. Rest your thumbs low on the front and wrap your fingers around the back. A white ring follows the active fingertip. It turns dashed when the tip is hidden.</p>
      <p>Use the percentage above the cube to adjust <b>hand opacity</b>. Start at <b>35%</b> to see the stickers through the fingers. Lower it for a clearer cube, or raise it to study a grip. Cubest remembers your choice.</p>
      <p><b>Solver</b> keeps a steady angle. <b>Contact</b> shows the turn up close, sometimes from behind or underneath. An arrow traces the flick. The camera angle does not change which hand to use.</p>
      <p>Choose a move, drag the slider to study its grip or select <b>Repeat this move</b> ${uiIcon('loop')} to practise at 0.25×. Turn repeat off to continue through the algorithm. Unsupported custom moves play in the cube-only viewer.</p>
      <div class="walk-examples">
        <button data-trick="F2L 4">${uiIcon('play')} R U R' pinch</button>
        <button data-trick="OLL 27">${uiIcon('play')} Sune double flick</button>
        <button data-trick="H">${uiIcon('play')} H perm slices</button>
      </div>` },
    { id: 'diagrams', q: 'How do I read the case diagrams?', a: `
      <p>Each diagram is the top of the cube, drawn at the angle you start the algorithm from. The thin strips around the edge are the side stickers you see from the front, right, back and left.</p>
      <ul><li>In PLL diagrams, arrows show where pieces travel. Open a case to see the recognition cues for the front, right, back and left sides.</li>
      <li><b>OLL:</b> yellow is yellow, grey is any other colour. Cases are grouped by the yellow shape on top.</li>
      <li><b>Sticker letters</b> in Settings mark green with G, orange with O, red with R, blue with B and white with W. Yellow stays blank. With letters off, green stickers carry a dot so you can tell them apart from red and orange.</li></ul>` },
    { id: 'order', q: 'What order should I learn the cases in?', a: `
      <p><b>PLL first.</b> You already know the 2-look set (marked 2-look). Full PLL is 21 algorithms, every solve uses one, and it removes a whole look. Start with Jb, T and Ja, then the A perms, and leave the G perms for last.</p>
      <p><b>Then OLL.</b> Start with the T, P, C, W and Square groups, which use short, easy triggers. Then Fish, Lightning, Awkward and Knight move. Leave the L, Line and Dot cases for last; your 2-look OLL covers them until then.</p>` },
    { id: 'twolook', q: 'What does the 2-look filter show?', a: `
      <p><b>PLL:</b> the 7 cases of 2-look PLL: Aa, T and Y for the corners, then H, Ua, Ub and Z for the edges.</p>
      <p><b>OLL:</b> step 1 is orienting the edges (line, L shape or dot), with the corners drawn blank because they can be anything. Step 2 is the 7 Cross cases, which orient the corners. You can practise the edge cases on the smart cube too; they count as done once the yellow cross is complete.</p>` },
    { id: 'progress', q: 'How do I track which cases I know?', a: `
      <p>Tap the New / Learning / Learned tag on a case to change it. The filters at the top of each list use it, and so does "Not learned yet" in the trainers. Practising a case on the smart cube moves it from New to Learning automatically.</p>` },
    { id: 'algs', q: 'How do I choose my algorithm for a case?', a: `
      <p>Switch between the grid and list using the icons beside the status filter. Cubest remembers the layout. Tap a case to open its recognition tips and algorithms. Use the copy icon beside a sequence to copy the moves.</p>
      <p>Tap <b>Use this one</b> to display that algorithm in the library. Most cases have two to five options from SpeedCubeDB.</p>
      <p>Each algorithm shows how many times you've used it, with your best and average time. Those come from practising on the case page and from your timed solves.</p>
      <p>If you solve a case with an algorithm that isn't listed, the case page offers to add it as an option.</p>` },
    { id: 'f2l', q: 'How do the F2L cases work?', a: `
      <p><a href="#f2l">Library → F2L</a> lists the 41 standard cases for the front-right slot: the cross and three pairs are solved, and the last corner and edge are in the top layer or in the slot. Cases are grouped by where those two pieces are, and numbered as on SpeedCubeDB.</p>
      <p>In each diagram, the two coloured pieces in the top layer or slot are the pair you're solving. Grey is the rest of the top layer. Some cases have fingertrick notes, and the Fingertricks and lookahead guide at the bottom covers grips, moves and lookahead drills.</p>
      <p>When your smart cube has the cross and three pairs solved, the F2L tab names the last pair's case at any angle. Timed solves name the case of every pair. "Advanced pair" means a piece was stuck in another slot.</p>` },
  ] },
  { group: 'Trainer', icon: 'train', items: [
    { id: 'trainer', q: 'How do I practise recognition?', a: `
      <p>In <b>PLL</b>, identify a case from two sides. In <b>OLL</b>, name the case, reveal the answer and mark it yourself. Both vary the viewing angle. A tick and a cross mark right and wrong answers.</p>
      <p><b>Adaptive</b> prioritises recent mistakes, difficult cases in your Solo solves and due reviews. Choose <b>All cases</b> for random practice or <b>Unlearned</b> to focus on cases you have left to learn.</p>` },
    { id: 'schedule', q: 'How does Daily practice work?', a: `
      <p>Start a ten-drill plan in <b>Trainer → Daily</b>. It uses up to 100 recent Solo solves in your current session and your practice history. With no solves yet, you get a starter mix of recognition, timed cases and cross practice.</p>
      <p>Each graded drill saves your place for today in this session. Misses can return later in the plan. Correct study days extend review intervals to 1, 3, 7, 14 and 30 days. Recognition and execution are tracked separately across sessions.</p>
      <p>Drills stay out of Timer results and personal bests. A full backup includes drill history and today's plans.</p>` },
    { id: 'pairs', q: 'How do I practise F2L?', a: `
      <p>Choose a slot, a group or any of the 41 cases. In <b>Recognise</b>, plan your insertion and reveal a solution without rotations. Drag the cube or use the arrow keys to look behind it.</p>
      <p>For a timed drill, hold white down and green in front. Follow the setup from solved, or connect a smart cube and follow the moves from its current position. Timing starts on the next turn after setup and stops when the required pairs and cross are solved. Pause after a mistake to see a recovery hint when available.</p>
      <p><b>Fixed grip</b> checks whole-cube rotations with a live gyro. Otherwise, mark it yourself. <b>Lookahead</b> gives you two pairs. Track the second while inserting the first. Smart timing shows the gap to your next turn. With manual timing, tap <b>Pair 1 done</b> to split the time.</p>` },
    { id: 'crossdrill', q: 'How do I practise the cross?', a: `
      <p>Hold the selected cross colour down with the named front face towards you. Choose 1–8 moves for the shortest possible cross or use <b>Auto</b> to adapt to recent results. A half turn counts as one move.</p>
      <p><b>Inspection</b> lets you enter a plan with space-separated face turns such as R U2 F′. Try the 15-second countdown to hide the cube before entering your moves. Any solution that aligns the four edges with their centres works.</p>
      <p><b>Timed</b> compares your smart-cube turns with an optimal cross. <b>Cross + 1</b> adds any first pair. You can also time and grade yourself with a regular cube.</p>` },
  ] },
  { group: 'Smart cube', icon: 'smart', items: [
    { id: 'connect', q: 'Which cubes and browsers work?', a: `
      <p>The MoYu WeiLong AI, the XMD Tornado V4 AI and the GAN i4. Other GAN smart cubes (GAN12 ui, i Carry, i3 and similar) should work too but haven't been tested. GAN cubes need their address the first time on a phone: you'll find it in GAN's Cube Station app or acubemy. Use Chrome or Edge on Windows, Mac or Android. On iPhone or iPad, use the free Bluefy browser app.</p>
      <p>If the device picker does not appear in an embedded preview, open Cubest in a separate browser tab.</p>
      <p>To connect, turn a face to wake the cube, tap <b>Connect</b> at the top right of any page, and pick it from the list. Once connected, that button shows your cube and battery; tap it for Mark as solved, Reset view, turn animation and Disconnect. If the app asks for the cube's address, you can find it in csTimer's Bluetooth log or in the WCU or QiYi app.</p>` },
    { id: 'phone', q: 'Does it work on my phone?', a: `
      <p>Yes. On a phone the tabs move to a bar at the bottom of the screen, and the Timer puts your result first after a solve. The tab bar hides while you solve, so you can't tap it by accident.</p>
      <ul><li><b>Android:</b> use Chrome. <b>iPhone or iPad:</b> Safari and Chrome can't use Bluetooth, so use the free Bluefy browser app.</li>
      <li>While connected, Cubest can keep your screen awake. Use <b>Settings → Keep screen awake</b> to change this.</li>
      <li>Your cube's saved address shows when you tap the cube button at the top. <b>Change</b> forgets it, so you can enter a new one next time you connect.</li>
      <li>On Android you can install it as an app; see "How do I install Cubest?".</li></ul>` },
    { id: 'install', q: 'How do I install Cubest?', a: `
      <p>Open Cubest in <b>Chrome</b> (Android, Windows or Mac) or <b>Edge</b>, then tap the settings button (top right) and <b>Install Cubest</b>. If you don't see it, look in your browser menu for <b>Install app</b> or <b>Add to Home screen</b>. Cubest then opens in its own window with its icon, works offline for learning and timing, and keeps all your solves.</p>
      <ul><li><b>iPhone and iPad:</b> apps added to the home screen run on Safari's engine, which has no Bluetooth, so the cube wouldn't connect. Keep using Cubest in the Bluefy browser instead (you can bookmark it there).</li>
      <li>Open Cubest while online to check for updates.</li>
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
      <li>Start from solved. Hold <b>yellow on top and green facing you</b>, then do the setup moves. Each move lights up as you do it. If you go off track, follow the moves in dashed boxes to get back.</li>
      <li>When it says "Go!", do any algorithm. The timer starts on your first turn, and turning the top layer before you start doesn't count.</li>
      <li>While you turn, your algorithm lights up move by move. If you start a different listed option, or hold the cube at another angle, it switches to follow that one. A dashed box shows how to undo a wrong turn with your current grip. You can pause as long as you need. <b>Start over</b> resets it, and turning back to the starting case restarts it too.</li>
      <li>The page shows your time, which listed algorithm you used and, with a gyro cube, how many times you rotated the cube. If that's more than the algorithm needs, it says so. Each option also shows how many rotations it has.</li></ol>
      <p>For F2L, setups only need the first two layers solved, so you can keep going without solving the top layer between attempts.</p>` },
    { id: 'practice', q: 'How does random practice work?', a: `
      <p>On the Smart cube tab, <b>Start practice</b> gives you a setup for a random case, then times your algorithm on the real cube. You can hold any colour on top for these setups, because the app only checks the result.</p>
      <p>"Hide case name until done" keeps the name hidden so you also practise recognition. Your slowest cases are listed so you know what to drill.</p>` },
  ] },
  { group: 'Timer', icon: 'timer', items: [
    { id: 'timer', q: 'How does a timed solve work?', a: `
      <ol><li><b>Scramble.</b> Hold white on top and green facing you, the official way to apply a scramble. With a regular cube, tap a move to mark your place and tap it again to clear the mark. With a smart cube, the next move is underlined automatically. If you turn the wrong face, the fix appears in a dashed box.</li>
      <li><b>Inspection.</b> A 15-second countdown starts when the scramble is done, with warnings at 8 and 12 seconds. Starting after 15 seconds adds +2, and after 17 is a DNF. You can switch inspection off.</li>
      <li><b>Solve.</b> The timer starts on your first turn and stops when the cube is solved. Your result shows straight away with a stage bar and an Analysis button, and stays until you start the next scramble.</li></ol>
      <p>For manual timing, scramble the cube. If inspection is on, tap the time or press <b>Space</b> to start the 15 seconds. Hold the time or <b>Space</b> until you see <b>Let go to start</b>, then release. Tap or press a key to stop. Manual times count towards Solo statistics. Step breakdowns need a smart cube.</p>
      <p><b>Abort:</b> during inspection or a solve, tap anywhere (or press Esc) and an <b>Abort</b> button appears under the time. Aborting throws the attempt away without saving it, and a new scramble appears once the cube is solved again.</p>
      <p>Use +2, DNF and Delete under the time to correct a result.</p>` },
    { id: 'splits', q: 'What do the splits and stats mean?', a: `
      <ul><li><b>Cross, F2L, OLL, PLL:</b> time, turns and turns per second for each stage. Your cross colour is detected automatically.</li>
      <li><b>F2L pairs:</b> the time for each pair.</li>
      <li><b>Longest F2L pause:</b> your biggest stop during F2L, and how many stops went over 0.6 seconds. These pauses are where lookahead shows.</li>
      <li><b>2-look tag:</b> you did that step in two algorithms.</li>
      <li>Session stats show your best time, ao5, ao12, mean and recent stage averages. <b>Solo</b> includes manual and unassisted smart cube solves. If you use the Guide at any point in a solve, it counts towards <b>Guided</b>. Switch between these groups to see their separate records, solve lists and session analysis. Only Solo solves can earn a PB.</li></ul>` },
    { id: 'sessions', q: 'How do sessions work?', a: `
      <p>Each session keeps its own solves and stats, so you can separate, say, warm-up from practice or one cube from another. Use the session box in the sidebar (or "Solves" at the top on a phone) to switch, start a <b>New</b> session, <b>Rename</b> it or <b>Delete</b> it. Delete and Clear session both ask you to tap twice.</p>
      <p>Solves you timed before sessions existed are in "Default session". Delete is inside <b>Rename</b>.</p>
      <p>Use <b>Older</b> and <b>Newer</b> to browse long histories. Clearing the session removes both Solo and Guided solves.</p>
      <p>Find <b>Sessions and backups</b> in Settings.</p>
      <ul><li><b>Export CSV</b> creates a spreadsheet of both groups, including penalties, scrambles, splits and a Mode column.</li>
      <li><b>Export session</b> saves one session with its recordings and analysis.</li>
      <li><b>Back up all data</b> saves every session, case progress, your chosen and custom algorithms, practice times and preferences. AI settings, API keys and Bluetooth addresses stay on this device.</li>
      <li><b>Import a Cubest file</b> merges sessions and fills in missing preferences. Cubest keeps your local algorithm choices and the higher learning status for each case. Each practice history holds up to 50 times, with local times taking priority. You can import the same file again without duplicating results.</li></ul>
      <p>Your solves only live in this browser, so a backup now and then is a good idea.</p>` },
    { id: 'aicoach', q: 'How does the AI coach work?', a: `
      <p>At the bottom of a solve's Analysis, <b>Generate AI analysis</b> sends that solve's breakdown (steps, times, turns, cases, rotations and your recent stage averages) to an AI, which replies with a verdict, where you lost the most time, what happened and what to practise next. The result is saved with the solve.</p>
      <ul><li>If an AI provider is available through your host, it appears in AI settings.</li>
      <li>To use your own provider, open <b>AI settings</b>, pick Claude or Gemini and paste your API key (from console.anthropic.com or aistudio.google.com). The key stays in this browser and is sent only to that provider. You can change the model name there too.</li>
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
  ] },
  { group: 'Insights and replay', icon: 'insights', items: [
    { id: 'insights', q: 'How do I read Insights and choose what to practise?', a: `
      <p><a href="#insights">Insights</a> uses your current Timer session and works offline. Guided and Solo results stay separate. Only Solo results set personal bests.</p>
      <p>Tap or drag across the chart to review a solve, or move between solves with the arrow buttons. A cross at the bottom marks a DNF. The solid line shows your selected metric. A dashed line with square markers shows a comparison when one is available.</p>
      <p>Choose the last 25, 100 or 250 solves or the whole session. Drag across the chart or use the arrow keys to select a solve. The solid line shows your selected metric. The dashed line shows ao12 alongside solve time or execution alongside recognition. Gaps mean no usable value. The range limits the chart and stage and case comparisons. Session averages and record history use the whole session.</p>
      <p>ao5 through ao100 drop the fastest and slowest 5% of times, rounding the number to drop up on each side. A +2 counts towards your result. A DNF is ranked last and makes the average a DNF if it survives the trim. The mean leaves out DNFs.</p>
      <p>Stage and case comparisons use completed smart-cube solves without time penalties added. Recognition estimates the pause before the first turn of each pair and last-layer step. Execution covers the remaining time, including the cross. Turns use the stored half-turn count. TPS divides that by raw solve time. Rotations require gyro data.</p>
      <p>With five timed attempts, a stage’s potential saving is the gap from your median to your 25th percentile. Skips are left out. These gaps describe your own variability and may overlap.</p>
      <p>Cases to review compares the median of at least three attempts with at least three attempts at other cases in the same stage. A case must be at least 0.25 seconds and 10% slower. When available, the larger gap in starting pauses or execution suggests what to work on. Select a case to practise or the time gap to review a typical solve. Most improved compares equal early and recent halves with at least three attempts each and a gain of at least 0.10 seconds.</p>` },
    { id: 'analysis', q: 'How do I analyse a solve?', a: `
      <p>Tap <b>Analysis</b> on your last solve or select a time in your history or Insights.</p>
      <p>For a complete smart-cube recording, play the 3D replay at 0.25× to 2×, drag the cube to change your view, or jump to a stage. The slider counts individual recorded moves. The reconstruction combines consecutive turns. The view keeps the cross on the bottom. Rotation markers show gyro events, including possible regrips when two rotations on the same axis occur without a face turn between them. A pause is a gap of at least 0.60 seconds.</p>
      <p><b>Compare with Guide</b> shows a suggested next step from that position. <b>Retry stage</b> gives the exact setup from solved. With a connected smart cube the retry starts on your first turn and stops at the stage goal. You can also start and stop it manually. Retries do not affect your session.</p>
      <ul><li><b>Timeline:</b> each step split into recognition (the pause before you start it) and execution.</li>
      <li><b>Reconstruction:</b> your turns for each step, written with your cross colour on the bottom. Cube rotations aren't written into the turns, so a back-slot pair may appear as B or L turns, but each step is tagged with the rotations you made in it.</li>
      <li><b>Step table:</b> recognition, execution, step time, running total, turns and TPS for each step. OLL and PLL also show which algorithm you used.</li></ul>
      <p>Solves timed before the analysis feature was added only have the summary.</p>` },
  ] },
  { group: 'Your data', icon: 'backup', items: [
    { id: 'data', q: 'Where are my times and settings saved?', a: `
      <p>Cubest saves solves in this browser on this device, with no fixed limit on session length. Available space depends on your browser. If saving fails, use <b>Back up now</b> before closing the tab. Free up space and choose <b>Retry save</b> when available. Clearing site data removes your history, progress and settings. Keep a backup before changing browsers or devices.</p>` },
    { id: 'credits', q: 'Credits', a: `
      <ul><li>Smart cube protocols follow <a href="https://github.com/cs0x7f/cstimer" target="_blank" rel="noopener">csTimer</a> (GPL-3.0).</li>
      <li>The glove geometry and joint weights are adapted from Miodrag Sejic’s <a href="https://github.com/GodotVR/godot-xr-tools/tree/6fc5361db295c12b5e51ee5b9fee09751a4458e7/addons/godot-xr-tools/hands" target="_blank" rel="noopener">Godot XR Tools hands</a> (CC0 1.0).</li>
      <li>Gyro decoding follows <a href="https://github.com/poliva/smartcube-web-bluetooth" target="_blank" rel="noopener">smartcube-web-bluetooth</a> (MIT).</li>
      <li>Scrambles use <a href="https://github.com/cs0x7f/min2phase.js" target="_blank" rel="noopener">min2phase.js</a> (GPL-3.0 / MIT).</li>
      <li>Algorithm options are from SpeedCubeDB via <a href="https://github.com/moishy-r/moishy-cubing" target="_blank" rel="noopener">@moishy/algsets</a> (MIT), each checked in the app's cube simulator.</li>
      <li>Encryption uses <a href="https://github.com/ricmoo/aes-js" target="_blank" rel="noopener">aes-js</a> (MIT).</li></ul>` },
  ] },
];
let FAQ_OPEN = null;
function renderHelp() {
  const categories = [{group:'All topics', icon:'book'}, ...FAQ];
  return `<section class="intro help-head"><h1>Help</h1>
    <div class="search-field help-search">${uiIcon('search')}
      <input id="faq-q" aria-label="Search help" type="search" placeholder="Search help" autocomplete="off">
      <button data-help-clear aria-label="Clear help search">${uiIcon('x')}</button>
    </div></section>
    <div class="help-columns"><div class="help-index">
      <div role="group" aria-label="Help topics">${categories.map(({group,icon}, i) =>
        `<button data-help-group="${i}" aria-pressed="${!i}">${uiIcon(icon)}${esc(group)}</button>`).join('')}</div>
      <select aria-label="Help topic">${categories.map(({group}, i) => `<option value="${i}">${esc(group)}</option>`).join('')}</select>
    </div>
    <div class="help-topics">
      <p class="sr" role="status" id="faq-count"></p>
      <div class="empty" id="faq-none" hidden><p>No matching topics.</p><button class="ghost" data-help-clear>Clear search</button></div>
      ${FAQ.map((g,i) => `<section class="faq-group" data-group="${i+1}"><h2 class="gh">${esc(g.group)}</h2>
        <div>${g.items.map(it => `<details class="faq" id="faq-${it.id}" data-faq-id="${it.id}"><summary>${esc(it.q)}</summary><div class="faq-a">${it.a}</div></details>`).join('')}</div></section>`).join('')}
    </div></div>`;
}
views.help = renderHelp;
function filterHelp(category) {
  const q = $('#faq-q').value.trim().toLowerCase(), words = q.split(/\s+/);
  let n = 0, single = null;
  $('.help-index select').value = category;
  document.querySelectorAll('[data-help-group]').forEach(b => b.setAttribute('aria-pressed', b.dataset.helpGroup === String(category)));
  document.querySelectorAll('.faq-group').forEach(group => {
    const key = $('h2', group).textContent.toLowerCase();
    const enabled = !Number(category) || group.dataset.group === String(category);
    let any = false;
    group.querySelectorAll('.faq').forEach(d => {
      const source = key + ' ' + d.textContent.toLowerCase();
      d.hidden = !enabled || !words.every(word => source.includes(word));
      d.open = false;
      if (!d.hidden) { any = true; n++; single = d; }
    });
    group.hidden = !any;
  });
  if (q && n === 1) single.open = true;
  $('#faq-none').hidden = n > 0;
  $('#faq-count').textContent = n + (n === 1 ? ' topic' : ' topics');
}
function chooseHelpTopic(i) {
  $('#faq-q').value = '';
  filterHelp(i);
  window.scrollTo(0,0);
}
function openFaq(id) {
  const d = document.getElementById('faq-' + id); if (!d) return;
  chooseHelpTopic(d.closest('.faq-group').dataset.group);
  d.open = true;
  $('summary',d).focus({preventScroll:true});
  d.scrollIntoView({block:'start'});
}
// Open related answers from every page.
document.addEventListener('click', e => { const a = e.target.closest('[data-faq]'); if (!a) return; FAQ_OPEN = a.dataset.faq; try { if (SV != null) closeSolve(); } catch (err) {} try { if (CM) closeCase(); } catch (err) {} if (location.hash === '#help') { e.preventDefault(); const id = FAQ_OPEN; FAQ_OPEN = null; openFaq(id); } });
const _route2 = route; route = function () { _route2(); if ($('#main').dataset.v === 'help' && FAQ_OPEN) { const id = FAQ_OPEN; FAQ_OPEN = null; setTimeout(() => openFaq(id), 30); } };
document.addEventListener('input', e => {
  if (e.target.id === 'faq-q') filterHelp(0);
});
document.addEventListener('change', e => {
  if (e.target.matches('.help-index select')) chooseHelpTopic(e.target.value);
});
document.addEventListener('click', e => {
  const topic = e.target.closest('[data-help-group]');
  if (topic) chooseHelpTopic(topic.dataset.helpGroup);
  if (e.target.closest('[data-help-clear]')) { chooseHelpTopic(0); $('#faq-q').focus(); }
});
document.addEventListener('click', e => {
  const example=e.target.closest('[data-trick]');
  if (!example) return;
  openCase(example.dataset.trick);
  Walkthrough.open(0,true);
});
function helpLink(id, label) { return `<a class="helplink" href="#help" data-faq="${id}">${label || 'How it works'}</a>`; }
