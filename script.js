const cells = Array.from(document.querySelectorAll(".cell"));
const statusText = document.getElementById("status");
const restartBtn = document.getElementById("restartBtn");
const resetBtn = document.getElementById("resetBtn");
const playersModeBtn = document.getElementById("playersMode");
const aiModeBtn = document.getElementById("aiMode");
const difficultyButtons = Array.from(document.querySelectorAll("[data-difficulty]"));
const difficultyGroup = document.getElementById("difficultyGroup");
const themeBtn = document.getElementById("themeBtn");
const themeIcon = document.getElementById("themeIcon");
const winLine = document.getElementById("winLine");
const xScore = document.getElementById("xScore");
const oScore = document.getElementById("oScore");
const drawScore = document.getElementById("drawScore");
const oScoreLabel = document.getElementById("oScoreLabel");

const HUMAN = "X";
const AI = "O";

const winPatterns = [
  { combo: [0, 1, 2], x: "50%", y: "16.6%", rotate: "0deg", width: "86%" },
  { combo: [3, 4, 5], x: "50%", y: "50%", rotate: "0deg", width: "86%" },
  { combo: [6, 7, 8], x: "50%", y: "83.4%", rotate: "0deg", width: "86%" },
  { combo: [0, 3, 6], x: "16.6%", y: "50%", rotate: "90deg", width: "86%" },
  { combo: [1, 4, 7], x: "50%", y: "50%", rotate: "90deg", width: "86%" },
  { combo: [2, 5, 8], x: "83.4%", y: "50%", rotate: "90deg", width: "86%" },
  { combo: [0, 4, 8], x: "50%", y: "50%", rotate: "45deg", width: "118%" },
  { combo: [2, 4, 6], x: "50%", y: "50%", rotate: "-45deg", width: "118%" }
];

let board = Array(9).fill("");
let currentPlayer = HUMAN;
let gameActive = true;
let gameMode = "players";
let aiDifficulty = "easy";
let scores = { X: 0, O: 0, draws: 0 };
let moveLocked = false;

function playTone(type) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;

  if (!AudioContext) {
    return;
  }

  const audio = new AudioContext();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const tones = {
    move: [520, 0.05],
    win: [740, 0.16],
    draw: [260, 0.13],
    reset: [180, 0.08]
  };
  const [frequency, duration] = tones[type] || tones.move;

  oscillator.frequency.value = frequency;
  oscillator.type = type === "win" ? "triangle" : "sine";
  gain.gain.setValueAtTime(0.001, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration + 0.02);
}

function updateStatus(message) {
  if (message) {
    statusText.textContent = message;
    return;
  }

  if (gameMode === "ai" && currentPlayer === AI) {
    statusText.textContent = "AI is thinking...";
  } else {
    statusText.textContent = `Player ${currentPlayer}'s turn`;
  }
}

function renderBoard() {
  cells.forEach((cell, index) => {
    const mark = board[index];
    cell.textContent = mark;
    cell.disabled = !gameActive || Boolean(mark) || moveLocked;
    cell.classList.toggle("x", mark === "X");
    cell.classList.toggle("o", mark === "O");
  });
}

function renderScores() {
  xScore.textContent = scores.X;
  oScore.textContent = scores.O;
  drawScore.textContent = scores.draws;
  oScoreLabel.textContent = gameMode === "ai" ? "AI" : "Player O";
}

function setMode(mode) {
  gameMode = mode;
  playersModeBtn.classList.toggle("active", mode === "players");
  aiModeBtn.classList.toggle("active", mode === "ai");
  difficultyGroup.classList.toggle("dimmed", mode !== "ai");
  restartGame();
  renderScores();
}

function setDifficulty(difficulty) {
  aiDifficulty = difficulty;
  difficultyButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.difficulty === difficulty);
  });
  restartGame();
}

function handleCellClick(event) {
  const index = Number(event.currentTarget.dataset.index);

  if (!gameActive || moveLocked || board[index]) {
    return;
  }

  if (gameMode === "ai" && currentPlayer === AI) {
    return;
  }

  makeMove(index, currentPlayer);

  if (gameActive && gameMode === "ai" && currentPlayer === AI) {
    queueAiMove();
  }
}

function makeMove(index, player) {
  board[index] = player;
  playTone("move");
  renderBoard();

  const winner = getWinner(board);

  if (winner) {
    finishGame(winner.player, winner.pattern);
    return;
  }

  if (isDraw(board)) {
    finishGame("draw");
    return;
  }

  currentPlayer = currentPlayer === "X" ? "O" : "X";
  updateStatus();
  renderBoard();
}

function queueAiMove() {
  moveLocked = true;
  updateStatus();
  renderBoard();

  setTimeout(() => {
    const move = chooseAiMove();

    moveLocked = false;

    if (move !== undefined) {
      makeMove(move, AI);
    }
  }, 420);
}

function chooseAiMove() {
  const available = getAvailableMoves(board);

  if (aiDifficulty === "easy") {
    return randomMove(available);
  }

  if (aiDifficulty === "medium") {
    return findImmediateMove(AI) ?? findImmediateMove(HUMAN) ?? randomMove(available);
  }

  return getBestMoveWithMinimax();
}

function randomMove(moves) {
  return moves[Math.floor(Math.random() * moves.length)];
}

function findImmediateMove(player) {
  for (const pattern of winPatterns) {
    const values = pattern.combo.map((index) => board[index]);
    const playerCount = values.filter((value) => value === player).length;
    const emptyIndex = pattern.combo.find((index) => board[index] === "");

    if (playerCount === 2 && emptyIndex !== undefined) {
      return emptyIndex;
    }
  }

  return undefined;
}

function getBestMoveWithMinimax() {
  let bestScore = -Infinity;
  let bestMove;

  for (const move of getAvailableMoves(board)) {
    board[move] = AI;
    const score = minimax(board, 0, false, -Infinity, Infinity);
    board[move] = "";

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

function minimax(testBoard, depth, isMaximizing, alpha, beta) {
  const winner = getWinner(testBoard);

  if (winner?.player === AI) {
    return 10 - depth;
  }

  if (winner?.player === HUMAN) {
    return depth - 10;
  }

  if (isDraw(testBoard)) {
    return 0;
  }

  if (isMaximizing) {
    let bestScore = -Infinity;

    for (const move of getAvailableMoves(testBoard)) {
      testBoard[move] = AI;
      bestScore = Math.max(bestScore, minimax(testBoard, depth + 1, false, alpha, beta));
      testBoard[move] = "";
      alpha = Math.max(alpha, bestScore);

      if (beta <= alpha) {
        break;
      }
    }

    return bestScore;
  }

  let bestScore = Infinity;

  for (const move of getAvailableMoves(testBoard)) {
    testBoard[move] = HUMAN;
    bestScore = Math.min(bestScore, minimax(testBoard, depth + 1, true, alpha, beta));
    testBoard[move] = "";
    beta = Math.min(beta, bestScore);

    if (beta <= alpha) {
      break;
    }
  }

  return bestScore;
}

function getAvailableMoves(testBoard) {
  return testBoard
    .map((value, index) => (value === "" ? index : null))
    .filter((index) => index !== null);
}

function getWinner(testBoard) {
  for (const pattern of winPatterns) {
    const [a, b, c] = pattern.combo;

    if (testBoard[a] && testBoard[a] === testBoard[b] && testBoard[a] === testBoard[c]) {
      return { player: testBoard[a], pattern };
    }
  }

  return null;
}

function isDraw(testBoard) {
  return testBoard.every(Boolean) && !getWinner(testBoard);
}

function finishGame(result, pattern) {
  gameActive = false;
  moveLocked = false;

  if (result === "draw") {
    scores.draws += 1;
    updateStatus("It's a draw");
    playTone("draw");
  } else {
    scores[result] += 1;
    updateStatus(result === AI && gameMode === "ai" ? "AI wins" : `Player ${result} wins`);
    showWinningLine(pattern);
    pattern.combo.forEach((index) => cells[index].classList.add("win"));
    playTone("win");
  }

  renderScores();
  renderBoard();
}

function showWinningLine(pattern) {
  winLine.style.setProperty("--line-x", pattern.x);
  winLine.style.setProperty("--line-y", pattern.y);
  winLine.style.setProperty("--line-rotate", pattern.rotate);
  winLine.style.setProperty("--line-width", pattern.width);
  winLine.classList.remove("show");
  void winLine.offsetWidth;
  winLine.classList.add("show");
}

function restartGame() {
  board = Array(9).fill("");
  currentPlayer = HUMAN;
  gameActive = true;
  moveLocked = false;
  winLine.classList.remove("show");
  cells.forEach((cell) => cell.classList.remove("win"));
  renderBoard();
  updateStatus("Player X starts");
}

function resetScores() {
  scores = { X: 0, O: 0, draws: 0 };
  playTone("reset");
  renderScores();
  restartGame();
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark");
  themeIcon.textContent = isDark ? "Light" : "Dark";
  themeBtn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
}

cells.forEach((cell) => cell.addEventListener("click", handleCellClick));
restartBtn.addEventListener("click", restartGame);
resetBtn.addEventListener("click", resetScores);
playersModeBtn.addEventListener("click", () => setMode("players"));
aiModeBtn.addEventListener("click", () => setMode("ai"));
themeBtn.addEventListener("click", toggleTheme);
difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
});

renderBoard();
renderScores();
