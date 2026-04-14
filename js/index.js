let canvas, ctx;
    const W = 800, H = 500;

    let paddleX, paddleW = 120, paddleH = 12;
    let ball;

    let right = false, left = false;
    let bricks = [];

    let level = 1;
    let lives = 3;
    let score = 0;

    let started = false;
    let ballMoving = false;
    let paused = false;
    let selectedLevel = 1;

    function init() {
      canvas = document.getElementById("canvas");
      ctx = canvas.getContext("2d");
      setLevel(1);
      setInterval(draw, 10);
    }

    function getBallSpeed() {
      return level === 1 ? 2.5 : level === 2 ? 4 : 6;
    }

    function resetBall() {
      paddleX = W / 2 - paddleW / 2;
      const speed = getBallSpeed();
      ball = {
        x: paddleX + paddleW / 2,
        y: H - paddleH - 10,
        dx: speed,
        dy: -speed
      };
      ballMoving = false;
    }

    function initBricks() {
      bricks = [];
      for (let i = 0; i < 6; i++) {
        bricks[i] = [];
        for (let j = 0; j < 10; j++) {
          if (level === 1) {
            bricks[i][j] = 1;
          } else if (level === 2) {
            bricks[i][j] = Math.random() < 0.6 ? 2 : 1;
          } else {
            const r = Math.random();
            bricks[i][j] = r < 0.33 ? 1 : r < 0.66 ? 2 : 3;
          }
        }
      }
    }

    function setLevel(l) {
      level = l;
      lives = l === 1 ? 3 : l === 2 ? 2 : 1;
      score = 0;
      paused = false;
      initBricks();
      resetBall();
      updateInfo();
    }

    function updateInfo() {
      document.getElementById("info").innerHTML =
        `Rezultat: ${score} | ♥ ${lives} | Nivo: ${level}`;
    }

    function renderMainMenu() {
      document.getElementById("menuBox").innerHTML = `
        <h2>🧱 Game of Bricks</h2>

        <div class="btn-row">
          <button class="btn" onclick="startGame()">Start</button>
          <button class="btn" onclick="openNavodila()">Navodila</button>
        </div>

        <div class="level-label">Izberi nivo</div>
        <div class="level-group">
          <button class="level-btn ${selectedLevel === 1 ? "active" : ""}" id="lb1" onclick="selectLevel(1)">Nivo 1</button>
          <button class="level-btn ${selectedLevel === 2 ? "active" : ""}" id="lb2" onclick="selectLevel(2)">Nivo 2</button>
          <button class="level-btn ${selectedLevel === 3 ? "active" : ""}" id="lb3" onclick="selectLevel(3)">Nivo 3</button>
        </div>
      `;
    }

    function selectLevel(l) {
      selectedLevel = l;
      setLevel(l);

      const b1 = document.getElementById("lb1");
      const b2 = document.getElementById("lb2");
      const b3 = document.getElementById("lb3");

      if (b1 && b2 && b3) {
        b1.classList.toggle("active", l === 1);
        b2.classList.toggle("active", l === 2);
        b3.classList.toggle("active", l === 3);
      }
    }

    function startGame() {
      setLevel(selectedLevel);
      started = true;
      document.getElementById("overlay").style.display = "none";
    }

    function restartLevel() {
      setLevel(level);
      started = true;
      document.getElementById("overlay").style.display = "none";
    }

    function backToMenu() {
      started = false;
      paused = false;
      setLevel(selectedLevel);
      renderMainMenu();
      document.getElementById("overlay").style.display = "flex";
    }

    function goNextLevel() {
      selectLevel(level + 1);
      started = true;
      document.getElementById("overlay").style.display = "none";
    }

    function openNavodila() {
      document.getElementById("navodilaModal").classList.add("open");
    }

    function closeNavodila() {
      document.getElementById("navodilaModal").classList.remove("open");
    }

    function gameOver() {
      started = false;
      document.getElementById("overlay").style.display = "flex";
      document.getElementById("menuBox").innerHTML = `
        <h2>💀 Konec igre</h2>
        <p>Rezultat: ${score}</p>
        <div class="btn-row" style="justify-content:center">
          <button class="btn" onclick="restartLevel()">Znova</button>
          <button class="btn" onclick="backToMenu()">Nazaj v meni</button>
        </div>
      `;
    }

    function gameWon() {
      started = false;
      document.getElementById("overlay").style.display = "flex";
      document.getElementById("menuBox").innerHTML = `
        <h2>🏆 Zmagal si!</h2>
        <p>Končni rezultat: ${score}</p>
        <div class="btn-row" style="justify-content:center">
          <button class="btn" onclick="restartLevel()">Igraj znova</button>
          <button class="btn" onclick="backToMenu()">Nazaj v meni</button>
        </div>
      `;
    }

    function levelWin() {
      if (level < 3) {
        started = false;
        document.getElementById("overlay").style.display = "flex";
        document.getElementById("menuBox").innerHTML = `
          <h2>🎉 Nivo ${level} končan!</h2>
          <p>Rezultat: ${score}</p>
          <div class="btn-row" style="justify-content:center">
            <button class="btn" onclick="goNextLevel()">Nivo ${level + 1} →</button>
            <button class="btn" onclick="restartLevel()">Znova</button>
            <button class="btn" onclick="backToMenu()">Nazaj v meni</button>
          </div>
        `;
      } else {
        gameWon();
      }
    }

    document.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") right = true;
      if (e.key === "ArrowLeft") left = true;
      if (e.code === "Space") {
        e.preventDefault();
        ballMoving = true;
      }
      if (e.key === "p" || e.key === "P") paused = !paused;
    });

    document.addEventListener("keyup", e => {
      if (e.key === "ArrowRight") right = false;
      if (e.key === "ArrowLeft") left = false;
    });

    function drawBricks() {
      let allClear = true;

      for (let i = 0; i < bricks.length; i++) {
        for (let j = 0; j < bricks[i].length; j++) {
          const hp = bricks[i][j];
          if (hp > 0) {
            allClear = false;

            const bx = j * 80;
            const by = i * 25 + 20;

            if (hp === 1) ctx.fillStyle = "#3399ff";
            else if (hp === 2) ctx.fillStyle = "#ff8844";
            else ctx.fillStyle = "#ff4444";

            ctx.fillRect(bx, by, 75, 20);

            if (
              ball.x > bx &&
              ball.x < bx + 75 &&
              ball.y > by &&
              ball.y < by + 20
            ) {
              ball.dy *= -1;
              bricks[i][j]--;
              if (bricks[i][j] === 0) score++;
            }
          }
        }
      }

      return allClear;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      if (!started) return;

      if (paused) {
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "white";
        ctx.font = "bold 32px Arial";
        ctx.textAlign = "center";
        ctx.fillText("PAVZA", W / 2, H / 2);
        ctx.font = "14px Arial";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText("pritisni P za nadaljevanje", W / 2, H / 2 + 32);
        return;
      }

      if (right && paddleX + paddleW < W) paddleX += 6;
      if (left && paddleX > 0) paddleX -= 6;

      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(paddleX, H - paddleH, paddleW, paddleH);

      if (!ballMoving) {
        ball.x = paddleX + paddleW / 2;
        ball.y = H - paddleH - 10;
      } else {
        ball.x += ball.dx;
        ball.y += ball.dy;
      }

      if (ball.x <= 8 || ball.x >= W - 8) ball.dx *= -1;
      if (ball.y <= 8) ball.dy *= -1;

      if (
        ball.y > H - paddleH - 8 &&
        ball.y < H &&
        ball.x > paddleX &&
        ball.x < paddleX + paddleW &&
        ball.dy > 0
      ) {
        ball.dy *= -1;
      }

      if (ball.y > H) {
        lives--;
        updateInfo();

        if (lives <= 0) {
          gameOver();
          return;
        }

        resetBall();
      }

      const allClear = drawBricks();
      if (allClear) {
        levelWin();
        return;
      }

      updateInfo();

      ctx.fillStyle = "#00e5ff";
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    init();