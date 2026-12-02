    (() => {
      const START_POSITION = 50;
      const MIN_POSITION = 7;
      const MAX_POSITION = 93;
      const MOVE_STEP = 3;
      const TRAIN_START = 125;
      const TRAIN_END = -190;
      const TRAIN_VARIANTS = [
        { width: 190, approachDuration: 3600 },
        { width: 220, approachDuration: 4200 },
        { width: 250, approachDuration: 4800 }
      ];
      const STOP_DWELL = 2000;
      const DEPART_DURATION = 2000;
      const hairColors = ["#c4c7c1", "#8a6250", "#d8b15c", "#b96e4d", "#55545d", "#eee1c5"];
      const clothingPalettes = [
        { coat: "#839783", coatShadow: "#617b6b", scarf: "#b94b42", skirt: "#7d8ca0", skirtShadow: "#65758c", bag: "#c99a58" },
        { coat: "#657da1", coatShadow: "#455d80", scarf: "#e5bd55", skirt: "#bd7869", skirtShadow: "#99584e", bag: "#98704a" },
        { coat: "#a86e78", coatShadow: "#824e59", scarf: "#7ba19a", skirt: "#766b91", skirtShadow: "#5c5275", bag: "#c38d54" },
        { coat: "#b27e4e", coatShadow: "#8d6038", scarf: "#547d82", skirt: "#708c72", skirtShadow: "#526d55", bag: "#a55f50" },
        { coat: "#777d91", coatShadow: "#595f73", scarf: "#cf7d5d", skirt: "#ba9d67", skirtShadow: "#967b4b", bag: "#557d78" },
        { coat: "#668a83", coatShadow: "#496c66", scarf: "#ba7899", skirt: "#667b9a", skirtShadow: "#4b5f7c", bag: "#c79354" }
      ];
      const scene = document.getElementById("scene");
      const train = document.querySelector(".train");
      const doorOpenings = Array.from(document.querySelectorAll(".train-door .door-opening"));
      const player = document.getElementById("player");
      const feedback = document.getElementById("feedback");
      const feedbackText = document.getElementById("feedback-text");
      const boardingCountdown = document.getElementById("boarding-countdown");
      const attemptCount = document.getElementById("attempt-count");
      const scoreCount = document.getElementById("score-count");
      const leftButton = document.getElementById("left-button");
      const rightButton = document.getElementById("right-button");
      const freezeButton = document.getElementById("freeze-button");
      const freezeButtonLabel = freezeButton.querySelector("span:last-child");
      const startButton = document.getElementById("start-button");
      const stopButton = document.getElementById("stop-button");
      const restartButton = document.getElementById("restart-button");
      const game = document.querySelector(".game");

      let position = START_POSITION;
      let attempts = 0;
      let score = 0;
      let busy = false;
      let moving = false;
      let gameStarted = false;
      let gamePaused = true;
      let pauseStartedAt;
      let busyBeforePause = true;
      let trainOffset = TRAIN_START;
      let trainStopOffset = 0;
      let approachDuration = TRAIN_VARIANTS[1].approachDuration;
      let lastTrainVariant;
      let trainPhase = "approach";
      let boardedThisTrain = false;
      let attemptCountedForTrain = false;
      let lastCountdown = 0;
      let phaseStartedAt;
      let animationFrame;
      let actionTimer;
      let resumeTimer;
      let feedbackTimer;
      let lastHairColor = hairColors[0];
      let lastClothingPalette = clothingPalettes[0];

      function chooseDifferent(options, previous) {
        const alternatives = options.filter((option) => option !== previous);
        return alternatives[Math.floor(Math.random() * alternatives.length)];
      }

      function dressNextPassenger() {
        lastHairColor = chooseDifferent(hairColors, lastHairColor);
        lastClothingPalette = chooseDifferent(clothingPalettes, lastClothingPalette);
        const personStyle = player.querySelector(".person").style;
        personStyle.setProperty("--hair-color", lastHairColor);
        personStyle.setProperty("--coat-color", lastClothingPalette.coat);
        personStyle.setProperty("--coat-shadow", lastClothingPalette.coatShadow);
        personStyle.setProperty("--scarf-color", lastClothingPalette.scarf);
        personStyle.setProperty("--skirt-color", lastClothingPalette.skirt);
        personStyle.setProperty("--skirt-shadow", lastClothingPalette.skirtShadow);
        personStyle.setProperty("--bag-color", lastClothingPalette.bag);
      }

      function resetPassengerAppearance() {
        const person = player.querySelector(".person");
        for (const variable of ["--hair-color", "--coat-color", "--coat-shadow", "--scarf-color", "--skirt-color", "--skirt-shadow", "--bag-color"]) {
          person.style.removeProperty(variable);
        }
        lastHairColor = hairColors[0];
        lastClothingPalette = clothingPalettes[0];
      }

      function showFeedback(message, kind = "") {
        if (feedbackText.textContent === message) {
          feedback.dataset.kind = kind;
          return;
        }
        window.clearTimeout(feedbackTimer);
        feedbackText.classList.add("is-changing");
        feedback.dataset.kind = kind;
        feedbackTimer = window.setTimeout(() => {
          feedbackText.textContent = message;
          window.requestAnimationFrame(() => feedbackText.classList.remove("is-changing"));
          feedbackTimer = undefined;
        }, 90);
      }

      function setBusy(value) {
        busy = value;
        leftButton.disabled = value;
        rightButton.disabled = value;
        freezeButton.disabled = value || trainPhase !== "stopped";
      }

      function updateSessionControls() {
        startButton.disabled = gameStarted && !gamePaused;
        stopButton.disabled = !gameStarted || gamePaused;
      }

      function move(direction) {
        if (busy) return;
        position = Math.max(MIN_POSITION, Math.min(MAX_POSITION, position + direction * MOVE_STEP));
        player.style.left = `${position}%`;
      }

      function updateTrainPosition() {
        train.style.setProperty("--train-offset", `${scene.clientWidth * trainOffset / 100}px`);
      }

      function chooseTrainVariant() {
        const variants = TRAIN_VARIANTS.filter((variant) => variant !== lastTrainVariant);
        lastTrainVariant = variants[Math.floor(Math.random() * variants.length)];
        approachDuration = lastTrainVariant.approachDuration;
        train.style.setProperty("--train-width", `${lastTrainVariant.width}%`);
        train.style.setProperty("--train-left", `${50 - lastTrainVariant.width * 0.525}%`);
      }

      function animateTrain(timestamp) {
        if (!moving) return;
        if (phaseStartedAt === undefined) phaseStartedAt = timestamp;
        const phaseElapsed = timestamp - phaseStartedAt;

        if (trainPhase === "approach") {
          const progress = Math.min(1, phaseElapsed / approachDuration);
          trainOffset = trainStopOffset + (TRAIN_START - trainStopOffset) * Math.pow(1 - progress, 3);
          if (progress === 1) {
            trainOffset = trainStopOffset;
            trainPhase = "stopped";
            phaseStartedAt = timestamp;
            boardedThisTrain = false;
            lastCountdown = STOP_DWELL / 1000;
            boardingCountdown.hidden = false;
            boardingCountdown.textContent = `${lastCountdown}s`;
            freezeButtonLabel.textContent = "Board now!";
            showFeedback("The S-Bahn has stopped! You have 2 seconds to board.");
            setBusy(false);
          }
        } else if (trainPhase === "stopped") {
          const secondsLeft = Math.ceil((STOP_DWELL - phaseElapsed) / 1000);
          if (secondsLeft !== lastCountdown && secondsLeft > 0) {
            lastCountdown = secondsLeft;
            boardingCountdown.textContent = `${secondsLeft}s`;
          }
          if (phaseElapsed >= STOP_DWELL) {
            trainPhase = "departing";
            phaseStartedAt = timestamp;
            freezeButtonLabel.textContent = "Train leaving";
            boardingCountdown.hidden = true;
            setBusy(true);
          }
        } else if (trainPhase === "departing") {
          const progress = Math.min(1, phaseElapsed / DEPART_DURATION);
          const easedProgress = progress * progress;
          trainOffset = trainStopOffset + (TRAIN_END - trainStopOffset) * easedProgress;
          if (progress === 1) {
            trainOffset = TRAIN_END;
            updateTrainPosition();
            if (boardedThisTrain) finishBoardedTrain();
            else missTrain();
            return;
          }
        }
        updateTrainPosition();
        animationFrame = window.requestAnimationFrame(animateTrain);
      }

      function startTrain() {
        if (moving) return;
        chooseTrainVariant();
        train.style.removeProperty("transition");
        moving = true;
        phaseStartedAt = undefined;
        trainPhase = "approach";
        boardedThisTrain = false;
        attemptCountedForTrain = false;
        boardingCountdown.hidden = true;
        freezeButtonLabel.textContent = "Train approaching";
        trainStopOffset = (Math.random() * 2 - 1) * 12;
        trainOffset = TRAIN_START;
        updateTrainPosition();
        setBusy(false);
        animationFrame = window.requestAnimationFrame(animateTrain);
      }

      function stopTrain() {
        moving = false;
        window.cancelAnimationFrame(animationFrame);
      }

      function resetPlayerMotion() {
        player.classList.remove("walking", "bump", "boarding", "fallen", "leaving");
        player.style.bottom = "";
        player.style.opacity = "";
      }

      function getTimer(kind) {
        return kind === "action" ? actionTimer : resumeTimer;
      }

      function setTimer(kind, timer) {
        if (kind === "action") actionTimer = timer;
        else resumeTimer = timer;
      }

      function armTimer(kind, timer) {
        timer.dueAt = performance.now() + timer.remaining;
        timer.id = window.setTimeout(() => {
          if (getTimer(kind) !== timer) return;
          setTimer(kind, undefined);
          timer.callback();
        }, timer.remaining);
      }

      function scheduleTimer(kind, callback, delay) {
        clearTimer(kind);
        const timer = { callback, remaining: delay, id: undefined, dueAt: undefined };
        setTimer(kind, timer);
        if (!gamePaused) armTimer(kind, timer);
      }

      function clearTimer(kind) {
        const timer = getTimer(kind);
        if (!timer) return;
        window.clearTimeout(timer.id);
        setTimer(kind, undefined);
      }

      function pauseTimers() {
        for (const kind of ["action", "resume"]) {
          const timer = getTimer(kind);
          if (!timer || timer.id === undefined) continue;
          window.clearTimeout(timer.id);
          timer.id = undefined;
          timer.remaining = Math.max(0, timer.dueAt - performance.now());
        }
      }

      function resumeTimers() {
        for (const kind of ["action", "resume"]) {
          const timer = getTimer(kind);
          if (timer && timer.id === undefined) armTimer(kind, timer);
        }
      }

      function clearTimers() {
        clearTimer("action");
        clearTimer("resume");
      }

      function startGame() {
        if (!gameStarted) {
          gameStarted = true;
          gamePaused = false;
          game.classList.remove("is-paused");
          updateSessionControls();
          showFeedback("Here comes the S-Bahn! Get ready to line up.");
          startTrain();
          return;
        }
        if (!gamePaused) return;
        const pauseDuration = performance.now() - pauseStartedAt;
        if (phaseStartedAt !== undefined) phaseStartedAt += pauseDuration;
        gamePaused = false;
        game.classList.remove("is-paused");
        setBusy(busyBeforePause);
        resumeTimers();
        if (moving) animationFrame = window.requestAnimationFrame(animateTrain);
        updateSessionControls();
        showFeedback("Game resumed. Find a door and board when the train stops.");
      }

      function stopGame() {
        if (!gameStarted || gamePaused) return;
        gamePaused = true;
        pauseStartedAt = performance.now();
        busyBeforePause = busy;
        window.cancelAnimationFrame(animationFrame);
        pauseTimers();
        setBusy(true);
        game.classList.add("is-paused");
        updateSessionControls();
        showFeedback("Game paused. Press Start to continue.");
      }

      function nextTrain(newPassenger = false) {
        trainOffset = TRAIN_START;
        updateTrainPosition();
        trainPhase = "approach";
        boardedThisTrain = false;
        boardingCountdown.hidden = true;
        freezeButtonLabel.textContent = "Train approaching";
        if (newPassenger) {
          dressNextPassenger();
          position = START_POSITION;
          player.style.left = `${position}%`;
        }
        resetPlayerMotion();
        if (newPassenger) showFeedback("A new passenger is waiting for the next S-Bahn. Get ready to line up!", "miss");
        scheduleTimer("resume", () => {
          startTrain();
        }, 700);
      }

      function missTrain() {
        stopTrain();
        if (!attemptCountedForTrain) {
          attempts += 1;
          attemptCount.textContent = String(attempts);
          attemptCountedForTrain = true;
        }
        setBusy(true);
        resetPlayerMotion();
        showFeedback("The train left without her. Grandma waits right here for the next one.", "miss");
        scheduleTimer("resume", () => {
          nextTrain();
        }, 700);
      }

      function departAfterBump() {
        trainPhase = "departing";
        phaseStartedAt = undefined;
        moving = true;
        freezeButtonLabel.textContent = "Train leaving";
        animationFrame = window.requestAnimationFrame(animateTrain);
      }

      function finishBoardedTrain() {
        stopTrain();
        nextTrain(true);
      }

      function boardTrain() {
        if (busy || trainPhase !== "stopped" || boardedThisTrain) return;
        attempts += 1;
        attemptCount.textContent = String(attempts);
        attemptCountedForTrain = true;
        setBusy(true);
        const sceneBounds = scene.getBoundingClientRect();
        const playerCenter = sceneBounds.left + sceneBounds.width * position / 100;
        const alignedDoor = doorOpenings.find((door) => {
          const bounds = door.getBoundingClientRect();
          return playerCenter >= bounds.left && playerCenter <= bounds.right;
        });
        const elapsedSeconds = Math.max(0, (performance.now() - phaseStartedAt) / 1000);

        resetPlayerMotion();
        player.classList.add("walking");
        player.style.bottom = "19%";
        showFeedback("The train is stopped. Our commuter is marching in!");
        scheduleTimer("action", () => {
          player.classList.remove("walking");
          if (alignedDoor && trainPhase === "stopped") {
            boardedThisTrain = true;
            const doorBounds = alignedDoor.getBoundingClientRect();
            const centerDifference = Math.abs(playerCenter - (doorBounds.left + doorBounds.width / 2));
            const doorCenter = doorBounds.left + doorBounds.width / 2;
            position = ((doorCenter - sceneBounds.left) / sceneBounds.width) * 100;
            player.style.left = `${position}%`;
            const accuracyBonus = Math.round(100 * (1 - Math.min(1, centerDifference / (doorBounds.width / 2))));
            const points = Math.max(100, 1000 - Math.round(elapsedSeconds * 120)) + accuracyBonus;
            score += points;
            scoreCount.textContent = String(score);
            player.classList.add("boarding");
            player.style.bottom = "34%";
            showFeedback(`All aboard! +${points} points.`, "success");
            return;
          }

          stopTrain();
          boardingCountdown.hidden = true;
          player.style.bottom = "";
          player.classList.add("bump");
          showFeedback("BONK! The train says nope. Our commuter says 😭", "miss");
          scheduleTimer("resume", () => {
            resetPlayerMotion();
            departAfterBump();
          }, 1550);
        }, 620);
      }

      leftButton.addEventListener("click", () => move(-1));
      rightButton.addEventListener("click", () => move(1));
      freezeButton.addEventListener("click", boardTrain);
      startButton.addEventListener("click", startGame);
      stopButton.addEventListener("click", stopGame);

      restartButton.addEventListener("click", () => {
        stopTrain();
        clearTimers();
        gameStarted = true;
        gamePaused = false;
        game.classList.remove("is-paused");
        attempts = 0;
        score = 0;
        attemptCount.textContent = "0";
        scoreCount.textContent = "0";
        attemptCountedForTrain = false;
        position = START_POSITION;
        player.style.left = `${position}%`;
        resetPlayerMotion();
        resetPassengerAppearance();
        trainOffset = TRAIN_START;
        updateTrainPosition();
        showFeedback("Find a door, then board during the 2-second stop.");
        updateSessionControls();
        startTrain();
      });

      window.addEventListener("resize", updateTrainPosition);
      player.style.left = `${position}%`;
      updateTrainPosition();
      setBusy(true);
      updateSessionControls();
    })();
