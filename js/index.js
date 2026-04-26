(function () {
  const W = 800, H = 500;
  const PADDLE_H = 10;
  const BALL_R = 8;
  const COLS = 10, ROWS = 6;
  const BW = 73, BH = 22, BPAD = 4;

  const LEVEL_LIVES = [0, 3, 2, 1];
  const LEVEL_SPEEDS = [0, 3.0, 4.4, 6.0];
  const TOUGH_COUNT = [0, 0, 20, 40];

  const LEADERBOARD_KEY = "gameOfBricksLeaderboardV2";
  const PLAYER_KEY = "gameOfBricksPlayerName";

  let canvas, ctx, overlay, info, menuBox;
  let selectedLevel = 1;
  let level = 1;
  let lives = 3;
  let score = 0;
  let combo = 0;
  let started = false;
  let paused = false;

  let paddleX = 0;
  let paddleW = 120;
  const paddleBase = 120;

  let ballMoving = false;
  let ball;
  let bricks = [];
  let particles = [];

  let right = false;
  let left = false;

  let timerTick = 0;
  let timerRunning = false;
  let timerInt = null;
  let animId = null;

  let powerupActive = false;
  let powerupX = 0;
  let powerupY = 0;
  let powerupBoostUntil = 0;

  let audioCtx = null;

  const ROW_COLOURS = [
    "#38bdf8",
    "#22d3ee",
    "#2dd4bf",
    "#60a5fa",
    "#818cf8",
    "#a78bfa"
  ];

  window.addEventListener("DOMContentLoaded", boot);

  function boot() {
    canvas = document.getElementById("canvas");
    ctx = canvas.getContext("2d");

    overlay = document.getElementById("overlay");
    info = document.getElementById("info");
    menuBox = document.getElementById("menuBox");

    canvas.width = W;
    canvas.height = H;

    attachKeys();
    attachPointerControls();
    selectLevel(1);
    //drawIdleScreen();
    updateInfo();
  }
  function clearCanvasOnly() {
	  ctx.fillStyle = "#0b1020";
	  ctx.fillRect(0, 0, W, H);
	}

  function attachKeys() {
    document.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") right = true;
      if (e.key === "ArrowLeft") left = true;

      if (e.code === "Space") {
        e.preventDefault();
        if (started && !paused) launchBall();
      }

      if ((e.key === "p" || e.key === "P") && started) {
        togglePause();
      }
    });

    document.addEventListener("keyup", function (e) {
      if (e.key === "ArrowRight") right = false;
      if (e.key === "ArrowLeft") left = false;
    });
  }

  function attachPointerControls() {
    function moveFromEvent(e) {
      if (!started || paused) return;

      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const x = ((clientX - rect.left) / rect.width) * W;

      paddleX = clamp(x - paddleW / 2, 0, W - paddleW);
    }

    canvas.addEventListener("mousemove", moveFromEvent);

    canvas.addEventListener("touchmove", function (e) {
      e.preventDefault();
      moveFromEvent(e);
    }, { passive: false });

    canvas.addEventListener("click", function () {
      if (started && !paused) launchBall();
    });
  }

  function beep(freq, duration, type, volume) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = type || "square";
      osc.frequency.value = freq;
      gain.gain.value = volume || 0.04;

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    } catch (err) {}
  }

  function initBricks() {
    bricks = [];

    const positions = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        positions.push([r, c]);
      }
    }

    shuffle(positions);

    const tough = {};
    for (let i = 0; i < TOUGH_COUNT[level]; i++) {
      tough[positions[i][0] + "," + positions[i][1]] = true;
    }

    const totalWidth = COLS * BW + (COLS + 1) * BPAD;
    const offsetX = (W - totalWidth) / 2;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const isTough = !!tough[r + "," + c];

        let hp = 1;
        if (isTough && level === 2) hp = 2;
        if (isTough && level === 3) hp = 3;

        bricks.push({
          r: r,
          c: c,
          hp: hp,
          maxHp: hp,
          x: offsetX + BPAD + c * (BW + BPAD),
          y: 45 + BPAD + r * (BH + BPAD)
        });
      }
    }
  }

  function resetBall() {
    paddleW = paddleBase;
    paddleX = W / 2 - paddleW / 2;

    const sp = LEVEL_SPEEDS[level];

    ball = {
      x: W / 2,
      y: H - PADDLE_H - BALL_R - 2,
      dx: sp * (Math.random() < 0.5 ? 1 : -1) * 0.65,
      dy: -sp
    };

    ballMoving = false;
    timerRunning = false;
    powerupActive = false;
    powerupBoostUntil = 0;
    combo = 0;
  }

  function initLevel() {
    lives = LEVEL_LIVES[level];
    score = 0;
    timerTick = 0;
    particles = [];
    timerRunning = false;
    powerupActive = false;
    powerupBoostUntil = 0;

    initBricks();
    resetBall();
    updateInfo();
  }

  window.selectLevel = function (l) {
    selectedLevel = l;

    for (let i = 1; i <= 3; i++) {
      const btn = document.getElementById("lb" + i);
      if (btn) btn.classList.toggle("active", i === l);
    }

    if (!started) {
      level = selectedLevel;
      lives = LEVEL_LIVES[level];
      updateInfo();
      //drawIdleScreen();
	  clearCanvasOnly();
    }
  };

  window.startGame = function () {
    const currentName = getPlayerName();
    const name = currentName || prompt("Vpiši ime igralca:", "Player") || "Player";
    setPlayerName(name);

    level = selectedLevel;
    started = true;
    paused = false;

    if (overlay) overlay.style.display = "none";

    initLevel();

    if (timerInt) clearInterval(timerInt);
    timerInt = setInterval(function () {
      if (!paused && ballMoving && timerRunning) {
        timerTick++;
        updateInfo();
      }
    }, 1000);

    if (animId) cancelAnimationFrame(animId);
    animId = requestAnimationFrame(loop);
  };

  function launchBall() {
    if (!ballMoving) {
      ballMoving = true;
      timerRunning = true;
      beep(520, 0.05, "square", 0.03);
    }
  }

  function togglePause() {
    if (!started) return;

    paused = !paused;

    if (paused) {
      drawPauseOverlay();
    } else {
      animId = requestAnimationFrame(loop);
    }
  }

  window.openNavodila = function () {
    const modal = document.getElementById("navodilaModal");
    if (modal) modal.classList.add("open");
  };

  window.closeNavodila = function () {
    const modal = document.getElementById("navodilaModal");
    if (modal) modal.classList.remove("open");
  };

  window.restartGame = function () {
    if (overlay) overlay.style.display = "none";
    started = true;
    paused = false;
    initLevel();

    if (timerInt) clearInterval(timerInt);
    timerInt = setInterval(function () {
      if (!paused && ballMoving && timerRunning) {
        timerTick++;
        updateInfo();
      }
    }, 1000);

    if (animId) cancelAnimationFrame(animId);
    animId = requestAnimationFrame(loop);
  };

  window.backToMenu = function () {
    started = false;
    paused = false;
    ballMoving = false;

    if (animId) cancelAnimationFrame(animId);
    if (timerInt) clearInterval(timerInt);

    restoreMenu();
    if (overlay) overlay.style.display = "flex";

    level = selectedLevel;
    lives = LEVEL_LIVES[level];
    updateInfo();
    drawIdleScreen();
  };

  function loop() {
    if (paused) return;

    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0, 0, W, H);
    drawGrid();

    if (right) paddleX = Math.min(W - paddleW, paddleX + 7);
    if (left) paddleX = Math.max(0, paddleX - 7);

    if (!ballMoving) {
      ball.x = paddleX + paddleW / 2;
      ball.y = H - PADDLE_H - BALL_R - 2;
    } else {
      ball.x += ball.dx;
      ball.y += ball.dy;

      if (ball.x <= BALL_R) {
        ball.x = BALL_R;
        ball.dx = Math.abs(ball.dx);
      }

      if (ball.x >= W - BALL_R) {
        ball.x = W - BALL_R;
        ball.dx = -Math.abs(ball.dx);
      }

      if (ball.y <= BALL_R) {
        ball.y = BALL_R;
        ball.dy = Math.abs(ball.dy);
      }

      if (ball.y + BALL_R >= H - PADDLE_H && ball.y < H && ball.dy > 0) {
        if (ball.x >= paddleX && ball.x <= paddleX + paddleW) {
          const rel = (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2);
          const sp = LEVEL_SPEEDS[level];
          const angle = rel * (Math.PI / 3);

          ball.dx = Math.sin(angle) * sp;
          ball.dy = -Math.cos(angle) * sp;
          combo = 0;

          beep(460, 0.035, "square", 0.025);
        }
      }

      if (ball.y > H + 20) {
        lives--;
        combo = 0;
        updateInfo();

        if (lives <= 0) {
          endGame(false);
          return;
        }

        beep(160, 0.2, "sawtooth", 0.04);
        resetBall();
      }
    }

    if (!powerupActive && ballMoving && Math.random() < 0.0009) {
      powerupActive = true;
      powerupX = Math.random() * (W - 24);
      powerupY = -16;
    }

    if (powerupActive) {
      powerupY += 2.6;

      if (
        powerupY + 16 >= H - PADDLE_H &&
        powerupX + 24 >= paddleX &&
        powerupX <= paddleX + paddleW
      ) {
        powerupActive = false;
        paddleW = paddleBase + 60;
        paddleX = clamp(paddleX, 0, W - paddleW);

        const extra = powerupBoostUntil > Date.now() ? powerupBoostUntil - Date.now() : 0;
        powerupBoostUntil = Date.now() + 7000 + extra;

        beep(920, 0.08, "triangle", 0.05);
      }

      if (powerupY > H) powerupActive = false;
    }

    if (paddleW > paddleBase && Date.now() >= powerupBoostUntil) {
      paddleW = paddleBase;
      paddleX = clamp(paddleX, 0, W - paddleW);
    }

    particles = particles.filter(function (p) {
      p.x += p.dx;
      p.y += p.dy;
      p.life -= 0.055;
      return p.life > 0;
    });

    checkBrickCollision();

    bricks.forEach(function (b) {
      if (b.hp > 0) drawBrick(b);
    });

    drawParticles();
    drawPowerup();
    drawPaddle();
    drawBall();
    drawHUD();

    if (allClear()) {
      endGame(true);
      return;
    }

    animId = requestAnimationFrame(loop);
  }

  function checkBrickCollision() {
	  for (let k = 0; k < bricks.length; k++) {
		const b = bricks[k];
		if (b.hp <= 0) continue;

		const nearX = Math.max(b.x, Math.min(ball.x, b.x + BW));
		const nearY = Math.max(b.y, Math.min(ball.y, b.y + BH));
		const dx = ball.x - nearX;
		const dy = ball.y - nearY;

		if (dx * dx + dy * dy <= BALL_R * BALL_R) {
		  const col = getBrickColour(b);

		  b.hp--;
		  spawnParticles(nearX, nearY, col);

		  if (Math.abs(dx) > Math.abs(dy)) {
			ball.dx = -ball.dx;
		  } else {
			ball.dy = -ball.dy;
		  }

		  // 1 brick = 1 point
		  if (b.hp <= 0) {
			score += 1;
			beep(780, 0.04, "square", 0.035);
		  } else {
			beep(300, 0.05, "sawtooth", 0.035);
		  }

		  updateInfo();
		  return;
		}
	  }
	}

  function endGame(won) {
    if (animId) cancelAnimationFrame(animId);
    if (timerInt) clearInterval(timerInt);

    started = false;
    timerRunning = false;

    if (won) saveLeaderboard(level, getPlayerName(), timerTick);

    const title = won
      ? level < 3
        ? "Nivo " + level + " končan!"
        : "Zmagal si!"
      : "Konec igre";

    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = won ? "#22c55e" : "#ef4444";
    ctx.font = "bold 42px Arial";
    ctx.textAlign = "center";
    ctx.fillText(title, W / 2, H / 2 - 20);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "16px Arial";
    ctx.fillText("Rezultat: " + score + " | Čas: " + formatTime(timerTick), W / 2, H / 2 + 18);

    showEndOverlay(title, won);
  }

  function showEndOverlay(title, won) {
    if (!overlay || !menuBox) return;

    const nextButton = won && level < 3
      ? '<button class="btn" onclick="nextLevel()">Naslednji nivo</button>'
      : "";

    menuBox.innerHTML = `
      <h2>${title}</h2>
      <p>Rezultat: ${score}<br>Čas: ${formatTime(timerTick)}</p>
      <div class="btn-row">
        ${nextButton}
        <button class="btn" onclick="restartGame()">Igraj znova</button>
        <button class="btn" onclick="backToMenu()">Meni</button>
      </div>
      <p>${leaderboardHtml(level)}</p>
    `;

    overlay.style.display = "flex";
  }

  window.nextLevel = function () {
    if (level < 3) {
      selectedLevel = level + 1;
      level = selectedLevel;
      selectLevel(selectedLevel);
      startGame();
    }
  };

  function restoreMenu() {
    if (!menuBox) return;

    menuBox.innerHTML = `
      <h2>🧱 Game of Bricks</h2>

      <div class="btn-row">
        <button class="btn" onclick="startGame()">Start</button>
        <button class="btn" onclick="openNavodila()">Navodila</button>
      </div>

      <div class="level-label">Izberi nivo</div>
      <div class="level-group">
        <button class="level-btn" id="lb1" onclick="selectLevel(1)">Nivo 1</button>
        <button class="level-btn" id="lb2" onclick="selectLevel(2)">Nivo 2</button>
        <button class="level-btn" id="lb3" onclick="selectLevel(3)">Nivo 3</button>
      </div>
    `;

    selectLevel(selectedLevel);
  }

  function allClear() {
    return bricks.every(function (b) {
      return b.hp <= 0;
    });
  }

  function updateInfo() {
    if (!info) return;
    info.textContent =
      "Rezultat: " + score +
      " | ♥ " + lives +
      " | Nivo: " + level +
      " | Čas: " + formatTime(timerTick);
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 0.5;

    for (let x = 0; x < W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  function drawHUD() {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, W, 34);

    ctx.font = "13px Arial";
    ctx.fillStyle = "#e2e8f0";
    ctx.textAlign = "left";
    ctx.fillText("Rezultat: " + score, 12, 22);

    ctx.textAlign = "center";
    ctx.fillText("Nivo " + level + " | " + formatTime(timerTick), W / 2, 22);

    ctx.textAlign = "right";
    ctx.fillStyle = "#fb7185";
    ctx.fillText("♥ ".repeat(lives).trim(), W - 12, 22);

    if (!ballMoving && started) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Pritisni PRESLEDEK ali klikni za začetek", W / 2, H - 40);
    }

    if (paddleW > paddleBase) {
      const rem = Math.max(0, (powerupBoostUntil - Date.now()) / 1000);

      ctx.fillStyle = "#22c55e";
      ctx.textAlign = "left";
      ctx.fillText("BOOST " + Math.ceil(rem) + "s", 12, H - 10);

      ctx.fillStyle = "rgba(34,197,94,0.25)";
      ctx.fillRect(0, H - 4, W, 4);

      ctx.fillStyle = "#22c55e";
      ctx.fillRect(0, H - 4, W * Math.min(1, rem / 7), 4);
    }
  }

  function drawBrick(brick) {
    const col = getBrickColour(brick);

    ctx.save();

    if (brick.maxHp > 1) {
      ctx.shadowColor = "rgba(0,229,255,0.45)";
      ctx.shadowBlur = 8;
    }

    ctx.fillStyle = col;
    roundRect(brick.x, brick.y, BW, BH, 4);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(brick.x + 0.5, brick.y + 0.5, BW - 1, BH - 1);

    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(brick.x + 3, brick.y + 3, BW - 6, 3);

    

    ctx.restore();
  }

  function drawPaddle() {
    const boosted = paddleW > paddleBase;

    ctx.save();

    if (boosted) {
      const pulse = (Math.sin(Date.now() / 140) + 1) / 2;
      ctx.shadowColor = "rgba(34,197,94," + (0.45 + pulse * 0.35) + ")";
      ctx.shadowBlur = 8 + pulse * 14;
    }

    ctx.fillStyle = boosted ? "#22c55e" : "#00e5ff";
    roundRect(paddleX, H - PADDLE_H, paddleW, PADDLE_H, 5);
    ctx.fill();

    ctx.restore();
  }

  function drawBall() {
    ctx.save();

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 14;

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPowerup() {
    if (!powerupActive) return;

    ctx.save();

    ctx.shadowColor = "#22c55e";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#22c55e";
    roundRect(powerupX, powerupY, 24, 16, 4);
    ctx.fill();

    ctx.fillStyle = "#052e16";
    ctx.font = "bold 10px Arial";
    ctx.textAlign = "center";
    ctx.fillText("+W", powerupX + 12, powerupY + 11);

    ctx.restore();
  }

  function drawParticles() {
    particles.forEach(function (p) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.col;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    });

    ctx.globalAlpha = 1;
  }

  function drawIdleScreen() {
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0, 0, W, H);
    drawGrid();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 42px Arial";
    ctx.textAlign = "center";
    ctx.fillText("GAME OF BRICKS", W / 2, H / 2 - 45);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px Arial";
    ctx.fillText("Izberi nivo in pritisni Start", W / 2, H / 2 - 8);
    ctx.fillText("← → / miška / touch za premikanje", W / 2, H / 2 + 18);

    drawLeaderboardPanel();
  }

  function drawLeaderboardPanel() {
    const entries = getLeaderboard(selectedLevel);
    const x = W / 2 - 165;
    const y = H / 2 + 55;

    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(x, y, 330, 105, 10);
    ctx.fill();

    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Najboljši časi — Nivo " + selectedLevel, W / 2, y + 24);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px Arial";

    if (!entries.length) {
      ctx.fillText("Ni rekordov", W / 2, y + 58);
      return;
    }

    entries.forEach(function (e, i) {
      ctx.fillText(
        "#" + (i + 1) + "  " + e.name + "  " + formatTime(e.seconds),
        W / 2,
        y + 48 + i * 14
      );
    });
  }

  function drawPauseOverlay() {
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 42px Arial";
    ctx.textAlign = "center";
    ctx.fillText("PAVZA", W / 2, H / 2);

    ctx.font = "16px Arial";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Pritisni P za nadaljevanje", W / 2, H / 2 + 34);
  }

  function spawnParticles(x, y, col) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3;

      particles.push({
        x: x,
        y: y,
        dx: Math.cos(a) * sp,
        dy: Math.sin(a) * sp,
        life: 1,
        col: col
      });
    }
  }

  function getBrickColour(brick) {
    if (brick.maxHp === 3) {
      if (brick.hp === 3) return "#ef4444";
      if (brick.hp === 2) return "#f97316";
      return "#facc15";
    }

    if (brick.maxHp === 2) {
      return brick.hp === 2 ? "#f43f5e" : "#fb7185";
    }

    return ROW_COLOURS[brick.r % ROW_COLOURS.length];
  }

  function getPlayerName() {
    try {
      return localStorage.getItem(PLAYER_KEY) || "";
    } catch (err) {
      return "";
    }
  }

  function setPlayerName(name) {
    try {
      localStorage.setItem(PLAYER_KEY, String(name || "Player").trim() || "Player");
    } catch (err) {}
  }

  function getAllLeaderboards() {
    try {
      const raw = localStorage.getItem(LEADERBOARD_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function getLeaderboard(lvl) {
    const all = getAllLeaderboards();
    const list = Array.isArray(all["level" + lvl]) ? all["level" + lvl] : [];

    return list
      .filter(function (e) {
        return e && e.name && Number.isFinite(e.seconds);
      })
      .sort(function (a, b) {
        return a.seconds - b.seconds || b.score - a.score;
      })
      .slice(0, 5);
  }

  function saveLeaderboard(lvl, name, seconds) {
    const all = getAllLeaderboards();
    const key = "level" + lvl;
    const list = Array.isArray(all[key]) ? all[key] : [];

    list.push({
      name: String(name || "Player").slice(0, 16),
      seconds: Math.max(0, Math.floor(seconds)),
      score: score,
      date: new Date().toISOString()
    });

    list.sort(function (a, b) {
      return a.seconds - b.seconds || b.score - a.score;
    });

    all[key] = list.slice(0, 5);

    try {
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(all));
    } catch (err) {}
  }

  function leaderboardHtml(lvl) {
    const entries = getLeaderboard(lvl);

    if (!entries.length) return "Ni rekordov za ta nivo.";

    return entries
      .map(function (e, i) {
        return "#" + (i + 1) + " " + escapeHtml(e.name) + " — " + formatTime(e.seconds);
      })
      .join("<br>");
  }

  function formatTime(total) {
    const m = Math.floor(total / 60);
    const s = total % 60;

    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);

    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
})();
