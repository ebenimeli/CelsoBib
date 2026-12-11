    'use strict';

    // All game data lives in a single state object. Point coordinates are
    // relative to the safe area inside the canvas, so resizing preserves the game.
    const $ = id => document.getElementById(id);
    const dom = {
      board: $('board'), canvas: $('canvas'), pointCount: $('pointCount'),
      timerEnabled: $('timerEnabled'), timerMinutes: $('timerMinutes'),
      blueScore: $('blueScore'), redScore: $('redScore'),
      blueClock: $('blueClock'), redClock: $('redClock'),
      blueClockWrap: $('blueClockWrap'), redClockWrap: $('redClockWrap'),
      bluePanel: $('bluePanel'), redPanel: $('redPanel'),
      turnIndicator: $('turnIndicator'), turnEyebrow: $('turnEyebrow'),
      turnName: $('turnName'), edgeCount: $('edgeCount'), edgeMax: $('edgeMax'),
      hintText: $('hintText'), toast: $('toast'), overlay: $('overlay'),
      resultTitle: $('resultTitle'), resultSubtitle: $('resultSubtitle'),
      finalBlue: $('finalBlue'), finalRed: $('finalRed'),
      restartButton: $('restartButton'), newGameButton: $('newGameButton'),
      playAgainButton: $('playAgainButton')
    };
    const ctx = dom.canvas.getContext('2d');
    const COLORS = ['#2865e9', '#e14c61'];
    const NAMES = ['Blue', 'Red'];
    const R = TriangleRules;
    const playerName = player => state.mode === 'computer' ? (player === 0 ? 'You' : 'Computer') : NAMES[player];
    const machineTurn = () => !state.finished && state.mode === 'computer' && state.currentPlayer === 1;
    const inputBlocked = () => !state.started || state.finished || machineTurn() || $('setupDialog').open;
    const DOT_RADIUS = 6.8;
    const HIT_RADIUS = 22;
    const MIN_POINTS = 3;
    const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

    const state = {
      started: false,
      mode: 'human',
      moves: new Map(),
      aiTimeout: null,
      generation: 0,
      points: [],                 // {id,u,v} with coordinates in [0, 1]
      edges: new Map(),           // canonical 'a:b' -> {a,b,owner}
      triangles: new Map(),       // canonical 'a:b:c' -> {ids,owner,createdAt}
      adjacency: [],             // Set of neighbors for each vertex
      scores: [0, 0],
      currentPlayer: 0,
      selected: null,
      hovered: null,
      pointer: null,
      pointerDown: null,
      finished: false,
      timed: false,
      durationSeconds: 0,
      remainingMs: [0, 0], // Independent remaining time for blue and red.
      activeSince: 0,       // Monotonic timestamp of the last clock update.
      clockStarted: false,  // Only start when the first point is selected.
      bonusTurn: false,     // Capturing a triangle grants an extra turn.
      width: 0,
      height: 0,
      dpr: 1,
      rendering: false,
      toastTimeout: null
    };

    function positiveInt(value, min, fallback) {
      const num = Number(value);
      // A board needs at least three vertices to form a triangle. There is no
      // imposed upper limit, although very large boards may be visually dense.
      return Number.isSafeInteger(num) ? Math.max(min, num) : fallback;
    }

    function canvasMargin() {
      return Math.max(20, Math.min(45, state.width * .075, state.height * .075));
    }

    function innerHeight() {
      // Keep the footer outside the playable area, including on narrow screens.
      const bottom = Math.max(canvasMargin(), Math.min(state.height * .38, state.width <= 670 ? 82 : 70));
      return Math.max(1, state.height - canvasMargin() - bottom);
    }

    function pointPixel(idOrPoint) {
      const p = typeof idOrPoint === 'number' ? state.points[idOrPoint] : idOrPoint;
      const m = canvasMargin();
      return {x: m + p.u * Math.max(1, state.width - m * 2),
              y: m + p.v * innerHeight()};
    }

    // Generate points with minimum spacing and reject near-collinear triples.
    // Relax the spacing gradually if the screen is unusually small or dense.
    function generatePoints(count) {
      if (count > 16) {
        // A jittered, randomly shuffled grid generates large boards in O(n),
        // keeping points separated even when users request hundreds of them.
        // Small random offsets avoid regular alignments, but the available
        // visual space necessarily limits how far apart many points can be.
        const areaW = Math.max(1, state.width - 2 * canvasMargin());
        const areaH = innerHeight();
        const cols = Math.max(1, Math.ceil(Math.sqrt(count * areaW / areaH)));
        const rows = Math.ceil(count / cols);
        const slots = Array.from({length: cols * rows}, (_, i) => i);
        // Shuffle the cells, then fill just the requested number of points.
        for (let i = slots.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [slots[i], slots[j]] = [slots[j], slots[i]];
        }
        return Array.from({length: count}, (_, id) => {
          const slot = slots[id];
          const col = slot % cols;
          const row = Math.floor(slot / cols);
          const u = (col + .5 + (Math.random() - .5) * .4) / cols;
          const v = (row + .5 + (Math.random() - .5) * .4) / rows;
          return {id, u: .018 + .964 * u, v: .018 + .964 * v};
        });
      }
      const points = [];
      const m = canvasMargin();
      const innerW = Math.max(1, state.width - 2 * m);
      const innerH = innerHeight();
      const densitySpacing = Math.sqrt(innerW * innerH / count) * .42;
      const spacing = Math.max(24, Math.min(110, densitySpacing));
      for (let i = 0; i < count; i++) {
        let accepted = null;
        for (let trial = 0; trial < 4000; trial++) {
          const candidate = {id: i, u: .018 + Math.random() * .964, v: .018 + Math.random() * .964};
          const x = candidate.u * innerW;
          const y = candidate.v * innerH;
          const allowedSpacing = spacing * Math.max(.32, 1 - trial / 3000);
          if (points.some(p => Math.hypot(x - p.u * innerW, y - p.v * innerH) < allowedSpacing)) continue;
          // Reject configurations where any third point is too close to the
          // infinite line through two existing points.
          let nearlyCollinear = false;
          for (let a = 0; a < points.length && !nearlyCollinear; a++) {
            for (let b = a + 1; b < points.length; b++) {
              const ax = points[a].u * innerW, ay = points[a].v * innerH;
              const bx = points[b].u * innerW, by = points[b].v * innerH;
              const altitude = Math.abs((bx-ax)*(y-ay) - (by-ay)*(x-ax)) / Math.hypot(bx-ax, by-ay);
              if (altitude < Math.max(3, Math.min(9, Math.min(innerW,innerH) * .018))) {
                nearlyCollinear = true;
                break;
              }
            }
          }
          if (nearlyCollinear && trial < 3700) continue;
          accepted = candidate;
          break;
        }
        // Fallback ensures the requested number is always produced.
        points.push(accepted || {id: i, u: .018 + Math.random() * .964, v: .018 + Math.random() * .964});
      }
      return points;
    }

    function resizeCanvas() {
      const rect = dom.board.getBoundingClientRect();
      state.width = Math.max(1, rect.width);
      state.height = Math.max(1, rect.height);
      state.dpr = Math.min(window.devicePixelRatio || 1, 3);
      dom.canvas.width = Math.round(state.width * state.dpr);
      dom.canvas.height = Math.round(state.height * state.dpr);
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      requestDraw();
    }

    function requestDraw() {
      if (state.rendering) return;
      state.rendering = true;
      requestAnimationFrame(draw);
    }

    function rgba(hex, alpha) {
      const v = parseInt(hex.substring(1), 16);
      return `rgba(${v>>16},${(v>>8)&255},${v&255},${alpha})`;
    }

    function drawGrid() {
      const gap = 38;
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#f0f3f9';
      ctx.beginPath();
      for (let x = gap/2; x < state.width; x += gap) {
        ctx.moveTo(Math.round(x)+.5, 0);
        ctx.lineTo(Math.round(x)+.5, state.height);
      }
      for (let y = gap/2; y < state.height; y += gap) {
        ctx.moveTo(0, Math.round(y)+.5);
        ctx.lineTo(state.width, Math.round(y)+.5);
      }
      ctx.stroke();
    }

    function draw() {
      state.rendering = false;
      const {width: w, height: h} = state;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fbfcff';
      ctx.fillRect(0, 0, w, h);
      drawGrid();

      // Draw colored, translucent claimed areas behind every line and dot.
      const now = performance.now();
      const count = state.triangles.size;
      // Adapt transparency for dense games so the canvas stays legible.
      const baseAlpha = count > 100 ? .032 : count > 40 ? .065 : count > 18 ? .11 : .20;
      let stillAnimating = false;
      for (const t of state.triangles.values()) {
        const age = now - t.createdAt;
        const fade = REDUCED_MOTION.matches ? 1 : Math.min(1, Math.max(0, age / 340));
        if (fade < 1) stillAnimating = true;
        const [a,b,c] = t.ids.map(pointPixel);
        ctx.beginPath();
        ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y);
        ctx.closePath();
        ctx.fillStyle = rgba(COLORS[t.owner], baseAlpha * fade);
        ctx.fill();
      }

      // Preserve the color of whoever placed each individual line.
      for (const e of state.edges.values()) {
        const a = pointPixel(e.a), b = pointPixel(e.b);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineWidth = 6.5; ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.stroke();
        ctx.lineWidth = 3.2; ctx.strokeStyle = rgba(COLORS[e.owner], .88); ctx.stroke();
      }

      if (!state.finished && state.selected !== null && state.pointer) {
        const a = pointPixel(state.selected);
        const hoveredPoint = state.hovered !== null ? pointPixel(state.hovered) : null;
        const b = hoveredPoint || state.pointer;
        if (state.hovered !== state.selected) {
          const invalid = state.hovered !== null && R.validate(state, state.selected, state.hovered) !== null;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.lineWidth = 2.6;
          ctx.setLineDash([7, 6]);
          ctx.strokeStyle = invalid ? '#a1aab8' : rgba(COLORS[state.currentPlayer], .62);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Nodes always render last, remaining visible on top of all overlaps.
      for (const p of state.points) {
        const {x,y} = pointPixel(p);
        const selected = state.selected === p.id && !state.finished;
        const hovered = state.hovered === p.id && !state.finished;
        if (hovered || selected) {
          ctx.beginPath(); ctx.arc(x,y, hovered ? 20 : 17,0,Math.PI*2);
          ctx.fillStyle = rgba(COLORS[state.currentPlayer], hovered ? .13 : .10);
          ctx.fill();
          ctx.beginPath(); ctx.arc(x,y,hovered ? 12 : 10.5,0,Math.PI*2);
          ctx.strokeStyle = rgba(COLORS[state.currentPlayer], .42);
          ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(x,y, hovered ? 8.5 : DOT_RADIUS, 0, Math.PI*2);
        ctx.fillStyle = selected || hovered ? COLORS[state.currentPlayer] : '#283852';
        ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      if (stillAnimating) requestDraw();
    }

    function showToast(message) {
      dom.toast.textContent = message;
      dom.toast.classList.add('is-visible');
      clearTimeout(state.toastTimeout);
      state.toastTimeout = setTimeout(() => dom.toast.classList.remove('is-visible'), 1500);
    }

    function soloTurn() {
      return state.timed && state.remainingMs[1-state.currentPlayer] <= 0;
    }

    function updateUI() {
      dom.blueScore.textContent = state.scores[0];
      dom.redScore.textContent = state.scores[1];
      $('blueLabel').textContent = playerName(0);
      $('redLabel').textContent = playerName(1);
      dom.edgeCount.textContent = state.edges.size;
      dom.edgeMax.textContent = state.moves.size;
      dom.turnIndicator.dataset.player = state.finished ? 'finished' : state.currentPlayer === 0 ? 'blue' : 'red';
      dom.turnEyebrow.textContent = state.finished ? 'Game over' : soloTurn() ? 'Solo play' : state.bonusTurn ? 'Extra turn' : 'Current turn';
      dom.turnName.textContent = state.finished ? 'Finished' : machineTurn() ? 'Thinking…' : state.mode === 'computer' ? 'Your turn' : `${playerName(state.currentPlayer)}'s turn`;
      dom.canvas.style.cursor = inputBlocked() ? 'default' : 'crosshair';
      dom.canvas.setAttribute('aria-disabled', String(inputBlocked()));
      if (!state.finished) {
        dom.hintText.textContent = soloTurn()
          ? `${playerName(1-state.currentPlayer)}: time expired. ${machineTurn() ? 'Computer continues alone…' : 'Continue playing until time or moves run out.'}`
          : machineTurn() ? 'The computer is thinking…'
          : state.selected !== null ? 'Choose another point or drag to connect.'
          : state.timed && !state.clockStarted ? 'Select your first point to start the countdown.'
          : 'Connect two points without crossing lines. Close a triangle to keep your turn.';
      }
    }

    function clearSelection() {
      state.selected = state.hovered = state.pointer = state.pointerDown = null;
    }

    function cancelMachine() {
      clearTimeout(state.aiTimeout);
      state.aiTimeout = null;
      state.generation++;
    }

    // Only the active clock runs. On expiration, switch to the other player
    // instead of awarding a victory. Never apply a stale move across a switch.
    function settleActiveClock(now = performance.now()) {
      if (!state.timed || !state.clockStarted || state.finished) return false;
      const player = state.currentPlayer;
      state.remainingMs[player] = Math.max(0, state.remainingMs[player] - Math.max(0, now - state.activeSince));
      state.activeSince = now;
      if (state.remainingMs[player] > 0) return false;
      cancelMachine();
      clearSelection();
      state.bonusTurn = false;
      if (state.remainingMs[1-player] <= 0) {
        endGame('timeout');
      } else {
        state.currentPlayer = 1-player;
        showToast(`${playerName(player)}: time expired.`);
        updateUI(); requestDraw(); scheduleMachine();
      }
      return true;
    }

    function clockText(milliseconds) {
      // Ceil ensures a fresh three-minute clock shows 03:00, not 02:59.
      const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
      return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    }

    function updateClock() {
      const switched = !state.finished && settleActiveClock();
      const clocks = [dom.blueClock, dom.redClock];
      const wrappers = [dom.blueClockWrap, dom.redClockWrap];
      const panels = [dom.bluePanel, dom.redPanel];
      for (let player = 0; player < 2; player++) {
        wrappers[player].hidden = !state.timed;
        clocks[player].textContent = clockText(state.remainingMs[player]);
        const active = state.timed && state.clockStarted && !state.finished && state.currentPlayer === player;
        panels[player].classList.toggle('is-clock-active', active);
        panels[player].classList.toggle('is-clock-urgent', active && state.remainingMs[player] <= 15000);
        panels[player].classList.toggle('is-clock-ready', state.timed && !state.clockStarted);
        const expired = state.timed && state.remainingMs[player] <= 0;
        panels[player].classList.toggle('is-clock-expired', expired);
        wrappers[player].querySelector('.player-clock__caption').textContent = expired ? 'Time expired' : 'Time left';
        clocks[player].setAttribute('aria-label', `${playerName(player)} time remaining`);
        clocks[player].title = expired ? 'Time expired' : !state.clockStarted
          ? 'Starts when the first point is selected'
          : active ? 'Counting down' : 'Clock paused';
      }
      return switched;
    }

    function startClockOnce() {
      if (!state.timed || state.clockStarted || state.finished) return;
      state.clockStarted = true;
      state.activeSince = performance.now();
      updateClock();
    }

    function resetGame(generateNewPoints, keepConfiguration = false) {
      cancelMachine();
      clearTimeout(state.toastTimeout);
      const count = generateNewPoints && !keepConfiguration
        ? positiveInt(dom.pointCount.value, MIN_POINTS, 8)
        : state.points.length || 8;
      if (generateNewPoints && !keepConfiguration) {
        state.mode = $('gameMode').value;
        state.timed = dom.timerEnabled.checked;
        state.durationSeconds = positiveInt(dom.timerMinutes.value, 1, 3) * 60;
      }
      if (generateNewPoints) state.points = generatePoints(count);
      dom.pointCount.value = count;
      $('gameMode').value = state.mode;
      dom.timerEnabled.checked = state.timed;
      dom.timerMinutes.value = state.durationSeconds / 60;
      dom.timerMinutes.disabled = !state.timed;
      state.edges.clear();
      state.triangles.clear();
      state.adjacency = Array.from({length: count}, () => new Set());
      state.moves = R.initialMoves(state.points);
      state.scores = [0, 0];
      state.currentPlayer = 0;
      clearSelection();
      state.started = true;
      state.finished = false;
      state.clockStarted = false;
      state.activeSince = 0;
      state.remainingMs = [state.durationSeconds * 1000, state.durationSeconds * 1000];
      state.bonusTurn = false;
      dom.overlay.hidden = true;
      dom.toast.classList.remove('is-visible');
      updateUI(); updateClock(); requestDraw();
      if (!state.moves.size) endGame('complete');
    }

    function addEdge(a, b, expectedPlayer = state.currentPlayer) {
      if (!state.started || state.finished || updateClock() || state.currentPlayer !== expectedPlayer) return false;
      const error = R.validate(state,a,b);
      if (error) { showToast(error); requestDraw(); return false; }
      const owner = state.currentPlayer;
      const captured = R.place(state,a,b,owner,performance.now());
      clearSelection();
      if (captured > 0) showToast(`+${captured} ${captured === 1 ? 'triangle' : 'triangles'} · ${playerName(owner)}`);
      state.bonusTurn = captured > 0;
      // A capture retains the original extra-turn rule. An expired opponent
      // is skipped even when no triangle has been captured.
      if (!state.bonusTurn && !soloTurn()) {
        state.currentPlayer = 1-owner;
        // Do not debit the next player for committing the preceding move.
        if (state.timed && state.clockStarted) state.activeSince = performance.now();
      }
      if (!state.moves.size) { endGame('complete'); return true; }
      updateUI(); updateClock(); requestDraw(); scheduleMachine();
      return true;
    }

    function scheduleMachine() {
      if (!machineTurn() || state.aiTimeout !== null) return;
      const generation = state.generation;
      state.aiTimeout = setTimeout(() => {
        state.aiTimeout = null;
        if (generation !== state.generation || !machineTurn() || updateClock()) return;
        if (!state.moves.size) { endGame('complete'); return; }
        const {eligible,score} = R.strategy(state, soloTurn());
        let i=0, best=null, bestValue=[-Infinity,-Infinity], ties=0;
        function evaluateBatch() {
          state.aiTimeout = null;
          if (generation !== state.generation || !machineTurn() || updateClock()) return;
          const until=performance.now()+8;
          do {
            const move=eligible[i++], value=score(move);
            if (value[0]>bestValue[0] || (value[0]===bestValue[0] && value[1]>bestValue[1])) {
              best=move;bestValue=value;ties=1;
            } else if (value[0]===bestValue[0] && value[1]===bestValue[1] && Math.random()<1/++ties) best=move;
          } while(i<eligible.length && performance.now()<until);
          if(i<eligible.length) state.aiTimeout=setTimeout(evaluateBatch,0);
          else if(best) addEdge(best.a,best.b,1);
        }
        evaluateBatch();
      }, 420);
    }

    function endGame(reason) {
      if (state.finished) return;
      state.finished = true;
      cancelMachine(); clearSelection();
      const [blue, red] = state.scores;
      const winner = blue === red ? null : blue > red ? 0 : 1;
      dom.resultTitle.textContent = winner === null ? "It's a draw!" : state.mode === 'computer' && winner===0 ? 'You win!' : `${playerName(winner)} wins!`;
      dom.resultTitle.style.color = winner === null ? '#1b2942' : COLORS[winner];
      dom.resultSubtitle.textContent = (reason === 'timeout' ? 'Both players ran out of time.' : 'No valid lines remain.') + ' The triangle score decides the result.';
      dom.finalBlue.textContent = blue;
      dom.finalRed.textContent = red;
      for (let i=0;i<2;i++) {
        const prefix=i===0?'finalBlue':'finalRed';
        $(prefix+'Label').textContent=playerName(i);
        $(prefix+'Time').hidden=!state.timed;
        $(prefix+'Time').textContent=clockText(state.remainingMs[i])+' left';
      }
      dom.hintText.textContent = 'Game finished. Start a new game or restart this board.';
      dom.overlay.hidden = false;
      updateUI(); updateClock(); requestDraw();
      dom.playAgainButton.focus({preventScroll: true});
    }

    function getPosition(event) {
      const rect = dom.canvas.getBoundingClientRect();
      return {x: event.clientX - rect.left, y: event.clientY - rect.top};
    }

    function hitTest(position) {
      let best = null, distance = HIT_RADIUS;
      for (const p of state.points) {
        const pos = pointPixel(p);
        const d = Math.hypot(position.x - pos.x, position.y - pos.y);
        if (d <= distance) { best = p.id; distance = d; }
      }
      return best;
    }

    function onPointerDown(event) {
      if (inputBlocked() || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      if (updateClock() || inputBlocked()) return;
      event.preventDefault();
      const pos = getPosition(event);
      state.pointer = pos;
      state.hovered = hitTest(pos);
      const id = state.hovered;
      if (id === null) {
        state.selected = null;
        state.pointerDown = null;
        updateUI(); requestDraw();
        return;
      }
      dom.canvas.setPointerCapture(event.pointerId);
      startClockOnce();
      // With one endpoint already selected, a click on the second draws at once.
      if (state.selected !== null && state.selected !== id) {
        addEdge(state.selected, id);
        return;
      }
      const wasSelected = state.selected === id;
      if (state.selected === null) state.selected = id;
      state.pointerDown = {id, start: pos, moved: false, wasSelected};
      updateUI();
      requestDraw();
    }

    function onPointerMove(event) {
      if (inputBlocked()) return;
      // Ignore unrelated pointers in a multitouch gesture.
      if (state.pointerDown && dom.canvas.hasPointerCapture && !dom.canvas.hasPointerCapture(event.pointerId)) return;
      const pos = getPosition(event);
      state.pointer = pos;
      state.hovered = hitTest(pos);
      dom.canvas.style.cursor = state.hovered !== null ? 'pointer' : 'crosshair';
      if (state.pointerDown && Math.hypot(pos.x - state.pointerDown.start.x, pos.y - state.pointerDown.start.y) > 6) {
        state.pointerDown.moved = true;
      }
      requestDraw();
    }

    function onPointerUp(event) {
      if (inputBlocked() || !state.pointerDown || updateClock() || inputBlocked()) return;
      const down = state.pointerDown;
      state.pointerDown = null;
      const pos = getPosition(event);
      const hit = hitTest(pos);
      if (down.moved && hit !== null && hit !== down.id) {
        addEdge(down.id, hit);
      } else if (!down.moved && hit === down.id && down.wasSelected) {
        // Clicking the already selected point cancels its selection.
        state.selected = null;
        state.pointer = null;
        updateUI();
      }
      if (event.pointerType !== 'mouse') {
        state.hovered = null;
        state.pointer = null;
      }
      requestDraw();
    }

    function onPointerLeave(event) {
      if (event.pointerType !== 'mouse' || state.pointerDown) return;
      state.hovered = null;
      state.pointer = null;
      requestDraw();
    }

    dom.canvas.addEventListener('pointerdown', onPointerDown);
    dom.canvas.addEventListener('pointermove', onPointerMove);
    dom.canvas.addEventListener('pointerup', onPointerUp);
    dom.canvas.addEventListener('pointerleave', onPointerLeave);
    dom.canvas.addEventListener('pointercancel', () => {
      state.pointerDown = null;
      state.hovered = null;
      state.pointer = null;
      requestDraw();
    });
    dom.canvas.addEventListener('contextmenu', event => event.preventDefault());
    dom.timerEnabled.addEventListener('change', () => {
      dom.timerMinutes.disabled = !dom.timerEnabled.checked;
    });
    dom.newGameButton.addEventListener('click', () => resetGame(true));
    dom.restartButton.addEventListener('click', () => resetGame(false));
    dom.playAgainButton.addEventListener('click', () => resetGame(true, true));
    const setup = $('setupDialog');
    function openSetup() {
      $('setupPoints').value = dom.pointCount.value;
      $('setupTimed').checked = dom.timerEnabled.checked;
      $('setupMinutes').value = dom.timerMinutes.value;
      $('setupMinutes').disabled = !$('setupTimed').checked;
      setup.querySelector(`input[name=setupMode][value=${$('gameMode').value}]`).checked = true;
      $('cancelSetup').hidden = !state.started;
      setup.showModal();
    }
    $('setupTimed').addEventListener('change', () => $('setupMinutes').disabled = !$('setupTimed').checked);
    $('setupForm').addEventListener('submit', event => {
      event.preventDefault();
      $('gameMode').value = setup.querySelector('input[name=setupMode]:checked').value;
      dom.pointCount.value = $('setupPoints').value;
      dom.timerEnabled.checked = $('setupTimed').checked;
      dom.timerMinutes.value = $('setupMinutes').value;
      setup.close(); resetGame(true);
    });
    $('resultSettingsButton').addEventListener('click', openSetup);
    $('cancelSetup').addEventListener('click', () => setup.close());
    setup.addEventListener('cancel', event => { if (!state.started) event.preventDefault(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !inputBlocked() && state.selected !== null) {
        state.selected = null;
        state.pointerDown = null;
        state.pointer = null;
        updateUI(); requestDraw();
      }
    });
    const observer = new ResizeObserver(resizeCanvas);
    observer.observe(dom.board);
    resizeCanvas();
    openSetup();
    setInterval(updateClock, 150);