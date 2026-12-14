// Sixteen-player elimination tournament with multi-question match series.
(() => {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) window.location.reload();
  });
  const ADMIN_STORAGE_KEY = 'may-alam-ka-ba-game-v2';
  window.addEventListener('storage', (event) => {
    if (event.key === ADMIN_STORAGE_KEY) window.location.reload();
  });
  const DEFAULT_PLAYER_NAMES = [
    'Jocelyn', 'Andrea', 'Roselyn', 'Jerson', 'Aris', 'Leo Jay', 'Rainier', 'Enzo',
    'Renzo', 'Christian', 'Patrick', 'Renan', 'Kenny', 'James', 'Edgie', 'Jan'
  ];
  const DEFAULT_QUESTIONS = window.CHRISTMAS_QUESTIONS;
  const CATEGORY_ICON_PATHS = {
    math: '<path d="M5 7h14M7 4l-2 6m14 4H5m12-3 2 6M8 13l-2 6m10-6-4 6"/>',
    science: '<path d="M9 3h6m-5 0v6l-5.5 9.2A1.2 1.2 0 0 0 5.5 20h13a1.2 1.2 0 0 0 1-1.8L14 9V3M7 16h10"/><circle cx="10" cy="13" r=".7"/><circle cx="14" cy="17" r=".7"/>',
    geography: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    history: '<path d="M6 4h12v16l-6-3-6 3zM9 8h6m-6 4h6"/>',
    music: '<path d="M9 18V5l12-2v13M9 8l12-2"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    general: '<path d="m12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>'
  };
  function categoryIcon(theme) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CATEGORY_ICON_PATHS[theme] || CATEGORY_ICON_PATHS.general}</svg>`;
  }
  const CATEGORY_PRESENTATIONS = [
    { theme: 'math', icon: '➗', matches: ['math', 'arithmetic', 'algebra', 'geometry'] },
    { theme: 'science', icon: '🔬', matches: ['science', 'biology', 'chemistry', 'physics'] },
    { theme: 'geography', icon: '🌍', matches: ['geography', 'world', 'countries', 'places'] },
    { theme: 'history', icon: '📜', matches: ['history', 'historical'] },
    { theme: 'music', icon: '🎵', matches: ['music', 'song', 'pop culture'] }
  ];
  function categoryPresentation(category) {
    const normalized = String(category || '').toLowerCase();
    return CATEGORY_PRESENTATIONS.find(({ matches }) =>
      matches.some((match) => normalized.includes(match))
    ) || { theme: 'general', icon: '✨' };
  }
  function setCategoryLabel(element, category, uppercase = false) {
    const presentation = categoryPresentation(category);
    element.dataset.categoryTheme = presentation.theme;
    const label = uppercase ? String(category).toUpperCase() : String(category);
    element.innerHTML = `<span class="category-icon">${categoryIcon(presentation.theme)}</span><span>${escapeHtml(label)}</span>`;
  }
  function readAdminSetup() {
    try { return JSON.parse(localStorage.getItem(ADMIN_STORAGE_KEY) || 'null') || {}; }
    catch { return {}; }
  }
  const adminSetup = readAdminSetup();
  const savedPlayerNames = ['A', 'B'].flatMap((group) =>
    Array.isArray(adminSetup.names?.[group]) ? adminSetup.names[group].map((name) => String(name).trim()).filter(Boolean) : []
  );
  const playerCount = DEFAULT_PLAYER_NAMES.length;
  const configuredPlayerNames = Number(adminSetup.playerCount) === playerCount && savedPlayerNames.length === playerCount
    ? savedPlayerNames
    : DEFAULT_PLAYER_NAMES;
  const playerNameSet = new Set();
  const DEFAULT_LOT = Array.from({ length: playerCount }, (_, index) => {
    let name = configuredPlayerNames[index] || `Player ${index + 1}`;
    if (playerNameSet.has(name.toLocaleLowerCase())) name = `Player ${index + 1}`;
    let suffix = 2;
    while (playerNameSet.has(name.toLocaleLowerCase())) name = `Player ${index + 1} (${suffix++})`;
    playerNameSet.add(name.toLocaleLowerCase());
    return name;
  });
  const configuredQuestionBanks = Object.fromEntries([1, 2, 3, 4, 5].map((stage) => [
    stage,
    Array.isArray(adminSetup.questions?.[stage])
      ? adminSetup.questions[stage]
        .filter((question) => question && String(question.text || '').trim())
        .filter((question) => stage > 3 || String(question.answer || '').trim())
        .map((question, index) => ({
        id: String(question.id || `admin-${stage}-${index}`),
        category: String(question.category || 'General'),
        question: String(question.text).trim(),
        answer: String(question.answer || '').trim(),
        acceptedAnswers: Array.isArray(question.acceptedAnswers) ? question.acceptedAnswers.map(String) : [],
        stage
        }))
      : []
  ]));
  const defaultQuestionBanks = Object.fromEntries([1, 2, 3, 4, 5].map((stage) => [
    stage,
    DEFAULT_QUESTIONS
      .filter((question) => Number(question.stage) === stage)
      .map((question, index) => ({ ...question, id: question.id || `default-${stage}-${index}`, stage }))
  ]));
  const questionBanks = Object.fromEntries([1, 2, 3, 4, 5].map((stage) => [
    stage,
    configuredQuestionBanks[stage].length
      ? configuredQuestionBanks[stage]
      : defaultQuestionBanks[stage]
  ]));
  const usedQuestionIds = new Map([1, 2, 3, 4, 5].map((stage) => [stage, new Set()]));
  const STARTING_PLAYER_PRIZE = 1000;
  const ROUND_ONE_WIN_PRIZE = 1000;
  const CHAMPION_BASE_PRIZE = 16000;
  const CHAMPION_RISK_BONUS = 9000;
  const CHAMPION_RISK_PROMPTS = [
    { id: 'risk-ph-islands', category: 'Philippine Geography', question: 'How many islands does the Philippines officially have: 7,107 or 7,641?', answer: '7,641' },
    { id: 'risk-ph-highest-mountain', category: 'Philippine Geography', question: 'What is the highest mountain in the Philippines: Mount Pulag or Mount Apo?', answer: 'Mount Apo' },
    { id: 'risk-ph-longest-river', category: 'Philippine Geography', question: 'What is the longest river in the Philippines: Cagayan River or Agusan River?', answer: 'Cagayan River' },
    { id: 'risk-ph-largest-lake', category: 'Philippine Geography', question: 'What is the largest lake in the Philippines: Lake Lanao or Laguna de Bay?', answer: 'Laguna de Bay' },
    { id: 'risk-abakada-letters', category: 'Philippine History', question: 'How many letters did the original Abakada alphabet have: 20 or 28?', answer: '20' },
    { id: 'risk-noli-year', category: 'Philippine History', question: 'In what year was Noli Me Tangere first published: 1891 or 1887?', answer: '1887' },
    { id: 'risk-independence-year', category: 'Philippine History', question: 'In what year did the United States officially recognize Philippine independence: 1946 or 1945?', answer: '1946' },
    { id: 'risk-largest-desert', category: 'Geography', question: 'What is the largest desert in the world: the Sahara or Antarctica?', answer: 'Antarctica' },
    { id: 'risk-smallest-african-country', category: 'Geography', question: 'What is the smallest country in Africa by land area: Seychelles or The Gambia?', answer: 'Seychelles' },
    { id: 'risk-myanmar-capital', category: 'Geography', question: 'What is the capital city of Myanmar: Yangon or Naypyidaw?', answer: 'Naypyidaw' },
    { id: 'risk-hottest-planet', category: 'Science', question: 'Which planet has the hottest surface: Mercury or Venus?', answer: 'Venus' },
    { id: 'risk-tallest-mountain-base-peak', category: 'Geography', question: 'Which mountain is the tallest from base to peak: Mount Everest or Mauna Kea?', answer: 'Mauna Kea' },
    { id: 'risk-octopus-hearts', category: 'Science', question: 'How many hearts does an octopus have: 2 or 3?', answer: '3' },
    { id: 'risk-nearest-star', category: 'Astronomy', question: 'Which star is the closest to Earth after the Sun: Alpha Centauri A or Proxima Centauri?', answer: 'Proxima Centauri' }
  ];
  const usedChampionRiskPromptIds = new Set();

  const state = {
    allPlayers: [...DEFAULT_LOT],
    roundPlayers: [...DEFAULT_LOT],
    advancingPlayers: [],
    eliminatedPlayers: [],
    playerPrizes: new Map(DEFAULT_LOT.map((name) => [name, STARTING_PLAYER_PRIZE])),
    champion: null,
    championPrizeDecision: null,
    round: 1,
    isFinalRound: false,
    pickA: null,
    pickB: null,
    phase: 'ready',
    drawnCategory: null,
    activeQuestion: null,
    seriesScoreA: 0,
    seriesScoreB: 0,
    buzzedPlayer: null,
    duelLocked: false,
    timerStarted: false,
    timerId: null,
    timeLeft: 5,
    failedPlayers: new Set(),
    championRiskTimerId: null,
    championRiskTimeLeft: 5,
    championRiskQuestion: null
  };
  let activeDefeatRow = null;
  let activeDefeatName = null;
  let defeatAnimationTimeout = null;
  const coinTransferTimeouts = new Set();
  let defeatAnimationFrame = null;
  let defeatAnimations = [];
  let pendingCoinFlights = 0;
  let coinTransferGraceUntil = 0;
  let isTransitioning = false;
  let introSequence = null;
  let finalWheelBreakState = null;
  let activePickAnimation = null;
  const introAnimations = new Set();
  const introTimers = new Set();
  const vsTimers = new Set();
  let vsCanAdvance = false;
  let activeTickRow = null;
  const lotRowsByName = new Map();
  let lastRenderedPrizeBalances = new Map(DEFAULT_LOT.map((name) => [name, STARTING_PLAYER_PRIZE]));

  const els = {
    fairyLights: document.getElementById('fairyLights'),
    btnManageLot: document.getElementById('btnManageLot'),
    btnSoundToggle: document.getElementById('btnSoundToggle'),
    soundIcon: document.getElementById('soundIcon'),
    soundLabel: document.getElementById('soundLabel'),
    roundTitle: document.getElementById('roundTitle'),
    roundNumber: document.getElementById('roundNumber'),
    tournamentStatus: document.getElementById('tournamentStatus'),
    tournamentCount: document.getElementById('tournamentCount'),
    sharedLotList: document.getElementById('sharedLotList'),
    sharedLotCount: document.getElementById('sharedLotCount'),
    sharedLotPanel: document.getElementById('sharedLotPanel'),
    btnToggleRoster: document.getElementById('btnToggleRoster'),
    rosterToggleLabel: document.getElementById('rosterToggleLabel'),
    rosterToggleCount: document.getElementById('rosterToggleCount'),
    keyboardHint: document.getElementById('keyboardHint'),
    btnEditLotInline: document.getElementById('btnEditLotInline'),
    clashOverlay: document.getElementById('clashOverlay'),
    clashSpacePrompt: document.getElementById('clashSpacePrompt'),
    clashNameA: document.getElementById('clashNameA'),
    clashNameB: document.getElementById('clashNameB'),
    clashPrizeA: document.getElementById('clashPrizeA'),
    clashPrizeB: document.getElementById('clashPrizeB'),
    wheelPod: document.getElementById('wheelPod'),
    wheelStatusLabel: document.getElementById('wheelStatusLabel'),
    selectedBannerA: document.getElementById('selectedBannerA'),
    selectedBannerB: document.getElementById('selectedBannerB'),
    winnerNameA: document.getElementById('winnerNameA'),
    winnerNameB: document.getElementById('winnerNameB'),
    btnSpinMatchup: document.getElementById('btnSpinMatchup'),
    btnShufflePlayers: document.getElementById('btnShufflePlayers'),
    categoryDrawOverlay: document.getElementById('categoryDrawOverlay'),
    categoryMatchA: document.getElementById('categoryMatchA'),
    categoryMatchB: document.getElementById('categoryMatchB'),
    followUpSlate: document.getElementById('followUpSlate'),
    followUpTitle: document.getElementById('followUpTitle'),
    followUpScore: document.getElementById('followUpScore'),
    categoryStamp: document.getElementById('categoryStamp'),
    categoryStampIcon: document.getElementById('categoryStampIcon'),
    categoryStampName: document.getElementById('categoryStampName'),
    screenWipe: document.getElementById('screenWipe'),
    categoryDrawTitle: document.getElementById('categoryDrawTitle'),
    categoryDrawKicker: document.querySelector('.category-draw-kicker'),
    categoryDrawInstructions: document.querySelector('.category-draw-instructions'),
    categoryCardDeck: document.getElementById('categoryCardDeck'),
    questionDeckStage: document.getElementById('questionDeckStage'),
    questionDeckCategory: document.getElementById('questionDeckCategory'),
    questionCardDeck: document.getElementById('questionCardDeck'),
    categoryDrawStatus: document.getElementById('categoryDrawStatus'),
    duelOverlay: document.getElementById('duelOverlay'),
    duelModal: document.querySelector('.duel-modal'),
    duelFighterA: document.getElementById('duelFighterA'),
    duelFighterB: document.getElementById('duelFighterB'),
    duelNameA: document.getElementById('duelNameA'),
    duelNameB: document.getElementById('duelNameB'),
    duelPrizeA: document.getElementById('duelPrizeA'),
    duelPrizeB: document.getElementById('duelPrizeB'),
    duelPrizeLine: document.getElementById('duelPrizeLine'),
    answerChoices: document.getElementById('answerChoices'),
    defeatFx: document.getElementById('defeatFx'),
    timerCircle: document.getElementById('timerCircle'),
    timerSeconds: document.getElementById('timerSeconds'),
    btnBuzzA: document.getElementById('btnBuzzA'),
    btnBuzzB: document.getElementById('btnBuzzB'),
    buzzLabelA: document.getElementById('buzzLabelA'),
    buzzLabelB: document.getElementById('buzzLabelB'),
    questionCategory: document.getElementById('questionCategory'),
    questionRound: document.getElementById('questionRound'),
    questionText: document.getElementById('questionText'),
    verbalAnswerNote: document.getElementById('verbalAnswerNote'),
    answerJudge: document.getElementById('answerJudge'),
    expectedAnswer: document.getElementById('expectedAnswer'),
    btnJudgeCorrect: document.getElementById('btnJudgeCorrect'),
    btnJudgeIncorrect: document.getElementById('btnJudgeIncorrect'),
    duelFeedback: document.getElementById('duelFeedback'),
    feedbackMsg: document.getElementById('feedbackMsg'),
    btnCloseDuel: document.getElementById('btnCloseDuel'),
    championChoiceOverlay: document.getElementById('championChoiceOverlay'),
    championChoiceName: document.getElementById('championChoiceName'),
    championChoiceBalance: document.getElementById('championChoiceBalance'),
    championChoiceStack: document.getElementById('championChoiceStack'),
    championCrowning: document.getElementById('championCrowning'),
    championCrowningName: document.getElementById('championCrowningName'),
    championCrowningParticles: document.getElementById('championCrowningParticles'),
    championSuspense: document.getElementById('championSuspense'),
    btnKeepPrize: document.getElementById('btnKeepPrize'),
    btnRiskPrize: document.getElementById('btnRiskPrize'),
    championRiskOverlay: document.getElementById('championRiskOverlay'),
    championRiskBalance: document.getElementById('championRiskBalance'),
    championRiskStack: document.getElementById('championRiskStack'),
    championRiskCategory: document.getElementById('championRiskCategory'),
    championRiskQuestionText: document.getElementById('championRiskQuestionText'),
    championRiskExpectedAnswer: document.getElementById('championRiskExpectedAnswer'),
    championRiskExpectedAnswerText: document.getElementById('championRiskExpectedAnswerText'),
    championRiskTimerCircle: document.getElementById('championRiskTimerCircle'),
    championRiskTimerSeconds: document.getElementById('championRiskTimerSeconds'),
    championRiskTimerBox: document.querySelector('.champion-risk-timer-box'),
    championRiskCard: document.querySelector('.champion-risk-card'),
    btnStartChampionRiskTimer: document.getElementById('btnStartChampionRiskTimer'),
    championRiskNote: document.getElementById('championRiskNote'),
    championRiskJudgement: document.getElementById('championRiskJudgement'),
    btnChampionRiskCorrect: document.getElementById('btnChampionRiskCorrect'),
    btnChampionRiskIncorrect: document.getElementById('btnChampionRiskIncorrect'),
    championRiskFeedback: document.getElementById('championRiskFeedback'),
    championRiskFeedbackText: document.getElementById('championRiskFeedbackText'),
    btnFinishChampionRisk: document.getElementById('btnFinishChampionRisk'),
    championResultParticles: document.getElementById('championResultParticles'),
    championFinale: document.getElementById('championFinale'),
    championFinaleTitle: document.getElementById('championFinaleTitle'),
    championFinaleResult: document.getElementById('championFinaleResult'),
    championFinalePrize: document.getElementById('championFinalePrize'),
    championFinaleConfetti: document.getElementById('championFinaleConfetti'),
    btnFinishChampionFinale: document.getElementById('btnFinishChampionFinale'),
    lotModal: document.getElementById('lotModal'),
    btnCloseLotModal: document.getElementById('btnCloseLotModal'),
    lotTextarea: document.getElementById('lotTextarea'),
    btnResetDemoLot: document.getElementById('btnResetDemoLot'),
    btnApplyLot: document.getElementById('btnApplyLot'),
    floatingPopups: document.getElementById('floatingPopups')
  };

  function renderFairyLights() {
    const colors = ['#f5dfab', '#e4b85c', '#e03c55', '#fff4d6', '#22b570'];
    const count = Math.max(16, Math.floor(window.innerWidth / 64));
    els.fairyLights.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement('span');
      bulb.className = 'light-bulb';
      bulb.style.setProperty('--bulb-color', colors[i % colors.length]);
      bulb.style.setProperty('--twinkle-dur', `${2.2 + (i % 4) * 0.55}s`);
      bulb.style.setProperty('--twinkle-delay', `${(i % 5) * 0.35}s`);
      els.fairyLights.appendChild(bulb);
    }
  }

  function shuffleArray(items) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function getRemainingQuestions(stage) {
    const used = usedQuestionIds.get(stage);
    return (questionBanks[stage] || []).filter((question) => !used.has(question.id));
  }

  function finalQuestionStage() {
    return questionBanks[5].some((question) => String(question.answer || '').trim()) ? 5 : 4;
  }

  function questionStagesForRound(round) {
    const finalStage = finalQuestionStage();
    return ({ 1: [1, 2], 2: [3], 3: [4], 4: [finalStage] })[round] || [finalStage];
  }

  function findNextQuestionStage() {
    const stages = questionStagesForRound(state.round);
    let questions = stages.flatMap((stage) => getRemainingQuestions(stage));
    if (!questions.length) {
      stages.forEach((stage) => usedQuestionIds.get(stage).clear());
      questions = stages.flatMap((stage) => getRemainingQuestions(stage));
    }
    return questions.length ? { questions } : null;
  }

  function roundDifficultyName(round = state.round) {
    return ({ 1: 'EASY', 2: 'MEDIUM', 3: 'HARD', 4: 'FINAL' })[round] || 'FINAL';
  }

  function seriesWinTarget(round = state.round) {
    return ({ 1: 2, 2: 2, 3: 3, 4: 5 })[round] || 5;
  }

  function isMultipleChoiceRound() {
    return state.round <= 2;
  }

  function normalizeAnswer(answer) {
    return String(answer || '').trim().toLocaleLowerCase();
  }

  function buildAnswerChoices(question) {
    const correctAnswer = String(question.answer || '').trim();
    const category = normalizeAnswer(question.category);
    const stages = question.stage <= 2 ? [1, 2] : [question.stage];
    const levelPool = stages.flatMap((stage) => questionBanks[stage] || []);
    const answerValues = (pool) => [...new Map(pool
      .filter((candidate) => normalizeAnswer(candidate.answer) !== normalizeAnswer(correctAnswer))
      .map((candidate) => [normalizeAnswer(candidate.answer), String(candidate.answer || '').trim()])
      .filter(([key, answer]) => key && answer)
    ).values()];
    const sameCategory = answerValues(levelPool.filter((candidate) => normalizeAnswer(candidate.category) === category));
    const allAnswers = answerValues(levelPool);
    const numberParts = (value) => {
      const match = String(value).replace(/,/g, '').trim().match(/^(-?(?:\d+(?:\.\d*)?|\.\d+))\s*(.*)$/);
      return match ? { value: Number(match[1]), unit: normalizeAnswer(match[2]), precision: (match[1].split('.')[1] || '').length } : null;
    };
    const correctNumber = numberParts(correctAnswer);
    let distractors = [];

    if (correctNumber) {
      const step = correctNumber.precision ? 10 ** -correctNumber.precision : 1;
      const offsets = correctNumber.precision ? [1, 2, 3, 5, 10] : [1, 2, 3, 5, 10, Math.max(2, Math.round(Math.abs(correctNumber.value) * 0.1))];
      const nearbyNumbers = offsets.flatMap((offset) => [
        correctNumber.value - offset * step,
        correctNumber.value + offset * step
      ]).filter((value) => value >= 0 && value !== correctNumber.value &&
        (correctNumber.value === 0 || value > 0));
      const generated = nearbyNumbers.map((value) => {
        const formatted = correctNumber.precision ? Number(value.toFixed(correctNumber.precision)).toString() : String(Math.round(value));
        return correctNumber.unit ? `${formatted} ${correctNumber.unit}` : formatted;
      });
      const sameFormat = [...sameCategory, ...allAnswers].filter((answer) => {
        const parts = numberParts(answer);
        return parts && parts.unit === correctNumber.unit && parts.value !== correctNumber.value;
      });
      const scored = [...new Set([...generated, ...sameFormat])].map((answer) => ({
        answer,
        distance: Math.abs(numberParts(answer).value - correctNumber.value)
      })).sort((a, b) => a.distance - b.distance);
      const closest = scored.slice(0, Math.max(3, Math.min(8, scored.length)));
      distractors = shuffleArray(closest.map(({ answer }) => answer)).slice(0, 3);
    } else {
      const monthDate = correctAnswer.match(/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})$/i);
      if (monthDate) {
        const [, month, dayText] = monthDate;
        const day = Number(dayText);
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const monthIndex = monthNames.findIndex((name) => normalizeAnswer(name) === normalizeAnswer(month));
        const alternatives = [
          `${monthNames[monthIndex]} ${Math.max(1, day - 1)}`,
          `${monthNames[monthIndex]} ${Math.min(31, day + 1)}`,
          `${monthNames[(monthIndex + 1) % 12]} ${day}`,
          `${monthNames[(monthIndex + 11) % 12]} ${day}`
        ];
        distractors = shuffleArray(alternatives.filter((answer) => normalizeAnswer(answer) !== normalizeAnswer(correctAnswer))).slice(0, 3);
      } else if (/^[ivxlcdm]+$/i.test(correctAnswer)) {
        const romanOptions = {
          I: ['II', 'III', 'IV', 'V'],
          V: ['IV', 'VI', 'IX', 'X'],
          X: ['IX', 'XI', 'V', 'L'],
          L: ['XL', 'LX', 'X', 'C'],
          C: ['XC', 'CI', 'L', 'D']
        }[correctAnswer.toUpperCase()] || ['V', 'X', 'L', 'C'];
        distractors = shuffleArray(romanOptions).slice(0, 3);
      } else {
        const wordShape = (value) => {
          const words = String(value).match(/[\p{L}\p{N}]+/gu) || [];
          return { count: words.length, length: String(value).replace(/\s+/g, '').length, hasDigits: /\d/.test(value) };
        };
        const correctShape = wordShape(correctAnswer);
      // Prefer answers drawn from questions about the same subject. Broad
      // categories such as "Music and Pop Culture" otherwise mix unrelated
      // answers (for example, a Disney character with a biology term).
      const stopWords = new Set('what which who whom whose where when why how is are was were do does did the a an of in on at to for from with and or called known name'.split(' '));
      const terms = (value) => new Set((String(value).toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
        .filter((term) => term.length > 2 && !stopWords.has(term)));
      const questionTerms = terms(`${question.question} ${correctAnswer}`);
        const candidates = [...new Set([...sameCategory, ...allAnswers])]
          .filter((answer) => normalizeAnswer(answer) !== normalizeAnswer(correctAnswer))
        .map((answer) => {
          const source = levelPool.find((candidate) => normalizeAnswer(candidate.answer) === normalizeAnswer(answer));
          const overlap = [...terms(`${source?.question || ''} ${answer}`)].filter((term) => questionTerms.has(term)).length;
          const categoryMatch = sameCategory.some((item) => normalizeAnswer(item) === normalizeAnswer(answer));
          return { answer, shape: wordShape(answer), overlap, categoryMatch };
        })
          .filter(({ shape }) => shape.hasDigits === correctShape.hasDigits)
          .sort((a, b) => {
            const score = ({ shape }) => Math.abs(shape.count - correctShape.count) * 8 + Math.abs(shape.length - correctShape.length);
          return Number(b.categoryMatch) - Number(a.categoryMatch) || b.overlap - a.overlap || score(a) - score(b);
          });
        const closest = candidates.slice(0, Math.max(3, Math.min(10, candidates.length)));
        distractors = shuffleArray(closest.map(({ answer }) => answer)).slice(0, 3);
      }
    }

    if (distractors.length < 3) {
      const fallback = shuffleArray(allAnswers.filter((answer) =>
        normalizeAnswer(answer) !== normalizeAnswer(correctAnswer) &&
        !distractors.some((existing) => normalizeAnswer(existing) === normalizeAnswer(answer))
      ));
      distractors.push(...fallback.slice(0, 3 - distractors.length));
    }

    // Some broad categories have too few useful same-topic answers in the
    // bank. Use close alternatives for these well-known fact patterns instead
    // of filling the remaining slots with answers from unrelated questions.
    const targetedDistractors = [
      { pattern: /first president of the united states/i, answer: 'George Washington', choices: ['John Adams', 'Thomas Jefferson', 'James Madison'] },
      { pattern: /disney princess.*glass slipper|glass slipper.*disney princess/i, answer: 'Cinderella', choices: ['Snow White', 'Aurora', 'Belle'] }
    ].find((entry) => entry.pattern.test(question.question) && normalizeAnswer(entry.answer) === normalizeAnswer(correctAnswer));
    if (targetedDistractors) distractors = targetedDistractors.choices;

    return shuffleArray([correctAnswer, ...distractors.slice(0, 3)]);
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function prefersReducedChampionMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animateChampionCounter(element, from, to, duration = 1000) {
    if (prefersReducedChampionMotion() || from === to) {
      element.textContent = formatPrize(to);
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const startedAt = performance.now();
      const draw = (now) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - (1 - progress) ** 3;
        element.textContent = formatPrize(from + (to - from) * eased);
        if (progress < 1) window.requestAnimationFrame(draw);
        else resolve();
      };
      window.requestAnimationFrame(draw);
    });
  }

  function createChampionBurst(container, count = 28, duration = 1900) {
    if (prefersReducedChampionMotion()) return;
    const palette = ['#fff0a8', '#ffd24f', '#f4a62d', '#fff9df', '#e84e4e'];
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < count; index += 1) {
      const particle = document.createElement('span');
      const angle = Math.random() * Math.PI * 2;
      const distance = 90 + Math.random() * Math.min(window.innerWidth, window.innerHeight) * 0.48;
      particle.className = 'champion-burst-particle';
      particle.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
      particle.style.setProperty('--particle-size', `${3 + Math.random() * 7}px`);
      particle.style.setProperty('--particle-duration', `${duration / 1000}s`);
      particle.style.setProperty('--particle-delay', `${Math.random() * 0.24}s`);
      particle.style.setProperty('--particle-color', palette[index % palette.length]);
      if (index % 4 === 0) particle.style.setProperty('--particle-radius', '1px');
      fragment.appendChild(particle);
    }
    container.replaceChildren(fragment);
    window.setTimeout(() => container.replaceChildren(), duration + 900);
  }

  function createFinaleConfetti() {
    const colors = ['#ffd24f', '#fff0a8', '#e84e4e', '#f4a62d', '#fff9df'];
    const fragment = document.createDocumentFragment();
    const count = prefersReducedChampionMotion() ? 0 : 20;
    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement('span');
      piece.className = 'finale-confetti-piece';
      piece.style.setProperty('--left', `${Math.random() * 100}%`);
      piece.style.setProperty('--width', `${4 + Math.random() * 7}px`);
      piece.style.setProperty('--color', colors[index % colors.length]);
      piece.style.setProperty('--rotate', `${Math.random() * 180}deg`);
      piece.style.setProperty('--duration', `${6 + Math.random() * 6}s`);
      piece.style.setProperty('--delay', `${-Math.random() * 12}s`);
      fragment.appendChild(piece);
    }
    els.championFinaleConfetti.replaceChildren(fragment);
  }

  function createChampionCoinRain(container) {
    if (prefersReducedChampionMotion()) return;
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < 14; index += 1) {
      const coin = document.createElement('span');
      coin.className = 'champion-rain-coin';
      coin.textContent = '₱';
      coin.style.setProperty('--left', `${Math.random() * 100}%`);
      coin.style.setProperty('--drift', `${(Math.random() - 0.5) * 90}px`);
      coin.style.setProperty('--delay', `${Math.random() * 0.5}s`);
      fragment.appendChild(coin);
    }
    container.appendChild(fragment);
    window.setTimeout(() => container.querySelectorAll('.champion-rain-coin').forEach((coin) => coin.remove()), 3000);
  }

  async function showChampionCrowning() {
    els.championCrowningName.textContent = state.champion;
    els.championCrowning.hidden = false;
    els.championCrowning.classList.remove('is-revealing');
    void els.championCrowning.offsetWidth;
    els.championCrowning.classList.add('is-revealing');
    createChampionBurst(els.championCrowningParticles, 34, 2600);
    window.ChristmasSFX.playFanfare();
    await wait(prefersReducedChampionMotion() ? 100 : 2800);
    els.championCrowning.hidden = true;
    els.championCrowning.classList.remove('is-revealing');
  }

  async function revealChampionQuestion(question) {
    const heading = els.championRiskQuestionText;
    if (prefersReducedChampionMotion()) {
      heading.textContent = question;
      return;
    }
    heading.textContent = '';
    const words = question.split(/\s+/);
    for (const [index, word] of words.entries()) {
      const span = document.createElement('span');
      span.className = 'question-word';
      span.textContent = word;
      span.style.animationDelay = `${Math.min(index * 24, 240)}ms`;
      heading.appendChild(span);
      heading.appendChild(document.createTextNode(' '));
      await wait(34);
    }
  }

  async function showChampionFinale(result) {
    const prize = state.playerPrizes.get(state.champion) || 0;
    els.championFinaleTitle.textContent = state.champion;
    els.championFinaleResult.textContent = result;
    els.championFinale.hidden = false;
    createFinaleConfetti();
    window.ChristmasSFX.playFanfare();
    await animateChampionCounter(els.championFinalePrize, 0, prize, prefersReducedChampionMotion() ? 0 : 1300);
    els.btnFinishChampionFinale.focus();
  }

  function waitIntro(ms) {
    const sequence = introSequence;
    return new Promise((resolve) => {
      let done = false;
      let timerId;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(timerId);
        introTimers.delete(timerId);
        if (sequence?.currentWait === finish) sequence.currentWait = null;
        resolve();
      };
      timerId = window.setTimeout(finish, ms);
      introTimers.add(timerId);
      if (sequence) sequence.currentWait = finish;
    });
  }

  function trackIntroAnimation(element, keyframes, options = {}) {
    const animation = element.animate(keyframes, options);
    introAnimations.add(animation);
    const forget = () => introAnimations.delete(animation);
    animation.addEventListener('finish', forget, { once: true });
    animation.addEventListener('cancel', forget, { once: true });
    return animation;
  }

  function finishIntroAnimations() {
    [...introAnimations].forEach((animation) => {
      if (animation.playState === 'running' || animation.playState === 'pending') {
        try { animation.finish(); } catch (_) { animation.cancel(); }
      }
    });
  }

  function fastForwardIntroStep() {
    const sequence = introSequence;
    const running = [...introAnimations].some((animation) =>
      animation.playState === 'running' || animation.playState === 'pending'
    );
    if (isTransitioning || running) {
      sequence?.fastForward?.();
      finishIntroAnimations();
      sequence?.currentWait?.();
      return true;
    }
    if (sequence?.currentWait) {
      sequence.currentWait();
      return true;
    }
    if (sequence?.fastForward) {
      sequence.fastForward();
      return true;
    }
    return false;
  }

  function finishIntroSequence() {
    if (introSequence?.currentWait) introSequence.currentWait();
    introTimers.forEach((timer) => window.clearTimeout(timer));
    introTimers.clear();
    introSequence = null;
    isTransitioning = false;
    els.screenWipe.hidden = true;
    els.categoryStamp.hidden = true;
    els.followUpSlate.hidden = true;
    els.categoryCardDeck.style.opacity = '';
    els.questionDeckStage.style.opacity = '';
    els.screenWipe.style.clipPath = '';
  }

  function cancelIntroSequence() {
    const sequence = introSequence;
    if (sequence) {
      sequence.cancelled = true;
      sequence.stopShuffle?.();
      sequence.currentWait?.();
    }
    introTimers.forEach((timer) => window.clearTimeout(timer));
    introTimers.clear();
    [...introAnimations].forEach((animation) => animation.cancel());
    introAnimations.clear();
    introSequence = null;
    isTransitioning = false;
    els.screenWipe.hidden = true;
    els.categoryStamp.hidden = true;
    els.followUpSlate.hidden = true;
    els.categoryDrawOverlay.style.opacity = '';
    els.categoryCardDeck.style.opacity = '';
    els.questionDeckStage.style.opacity = '';
    els.duelOverlay.style.opacity = '';
    els.duelOverlay.style.zIndex = '';
    els.screenWipe.style.clipPath = '';
    cleanupFinalWheelBreak(true);
  }

  function flipMatchNames(pairs, duration, reducedMotion) {
    if (reducedMotion) return [];
    return pairs.flatMap(({ from, to }) => {
      if (!from || !to) return [];
      const source = from.getBoundingClientRect();
      const target = to.getBoundingClientRect();
      if (!source.width || !source.height || !target.width || !target.height) return [];
      const dx = source.left - target.left;
      const dy = source.top - target.top;
      const scaleX = source.width / target.width;
      const scaleY = source.height / target.height;
      to.style.transformOrigin = 'center center';
      const animation = trackIntroAnimation(to, [
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})` },
        { transform: 'translate3d(0, 0, 0) scale(1, 1)' }
      ], { duration, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)', fill: 'both' });
      animation.onfinish = () => { to.style.transform = ''; to.style.transformOrigin = ''; };
      return [animation];
    });
  }

  async function transitionScreens(fromEl, toEl, options = {}) {
    if (isTransitioning) {
      fastForwardIntroStep();
      return false;
    }
    const sequence = introSequence;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 150 : (options.duration ?? 500);
    const mode = reducedMotion ? 'crossfade' : (options.mode || 'wipe');
    const flipPairs = options.flipPairs || [];
    isTransitioning = true;
    if (options.sound !== false) {
      window.ChristmasSFX.playTransitionRiser?.();
      window.ChristmasSFX.playWhoosh();
    }

    try {
      if (mode === 'crossfade') {
        fromEl.hidden = false;
        toEl.hidden = false;
        if (options.toAbove) toEl.style.zIndex = '56';
        fromEl.style.opacity = '1';
        toEl.style.opacity = '0';
        void toEl.offsetWidth;
        options.onSwap?.();
        const flips = flipMatchNames(flipPairs, duration, reducedMotion);
        const fadeOut = trackIntroAnimation(fromEl, [{ opacity: 1 }, { opacity: 0 }], {
          duration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards'
        });
        const fadeIn = trackIntroAnimation(toEl, [{ opacity: 0 }, { opacity: 1 }], {
          duration, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards'
        });
        const fastForward = () => [...flips, fadeOut, fadeIn].forEach((animation) => {
          try { animation.finish(); } catch (_) {}
        });
        if (sequence) sequence.fastForward = fastForward;
        await Promise.all([...flips, fadeOut, fadeIn].map((animation) => animation.finished.catch(() => {})));
        if (sequence?.cancelled) return false;
        fromEl.hidden = true;
        fromEl.style.opacity = '';
        toEl.style.opacity = '';
        if (options.toAbove) toEl.style.zIndex = '';
        [...flips, fadeOut, fadeIn].forEach((animation) => animation.cancel());
        return true;
      }

      const wipe = els.screenWipe;
      wipe.hidden = false;
      wipe.style.clipPath = '';
      const cover = trackIntroAnimation(wipe, [
        { clipPath: 'polygon(-115% 0, -95% 0, -105% 100%, -125% 100%)' },
        { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)' }
      ], { duration: duration / 2, easing: 'cubic-bezier(0.65, 0, 0.84, 0.35)', fill: 'forwards' });
      let reveal = null;
      let flips = [];
      let fastForwardRequested = false;
      const fastForward = () => {
        fastForwardRequested = true;
        try { cover.finish(); } catch (_) {}
        try { reveal?.finish(); } catch (_) {}
        flips.forEach((animation) => { try { animation.finish(); } catch (_) {} });
      };
      if (sequence) sequence.fastForward = fastForward;
      await cover.finished.catch(() => {});
      if (sequence?.cancelled) return false;
      options.onSwap?.();
      fromEl.hidden = true;
      toEl.hidden = false;
      flips = flipMatchNames(flipPairs, duration, reducedMotion);
      reveal = trackIntroAnimation(wipe, [
        { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)' },
        { clipPath: 'polygon(105% 0, 125% 0, 115% 100%, 95% 100%)' }
      ], { duration: duration / 2, easing: 'cubic-bezier(0.16, 0.7, 0.25, 1)', fill: 'forwards' });
      if (fastForwardRequested) {
        try { reveal.finish(); } catch (_) {}
        flips.forEach((animation) => { try { animation.finish(); } catch (_) {} });
      }
      await Promise.all([reveal.finished.catch(() => {}), ...flips.map((animation) => animation.finished.catch(() => {}))]);
      if (sequence?.cancelled) return false;
      wipe.hidden = true;
      wipe.style.clipPath = '';
      return true;
    } finally {
      if (sequence && sequence.fastForward) sequence.fastForward = null;
      isTransitioning = false;
      // A cancelled sequence must never leave the transition curtain covering the game.
      if (sequence?.cancelled) {
        els.screenWipe.hidden = true;
        els.screenWipe.style.clipPath = '';
      }
    }
  }

  function escapeHtml(text) {
    const element = document.createElement('div');
    element.textContent = text;
    return element.innerHTML;
  }

  function formatPrize(amount) {
    return `₱${Math.round(amount).toLocaleString('en-PH')}`;
  }

  function formatCoinAmount(amount) {
    const rounded = Math.max(0, Math.round(Number(amount) || 0));
    if (rounded < 1000) return formatPrize(rounded);
    const thousands = rounded / 1000;
    const compact = Number.isInteger(thousands) ? String(thousands) : thousands.toFixed(1).replace(/\.0$/, '');
    return `₱${compact}k`;
  }

  function createCoinPurse(player, amount, options = {}) {
    const safeAmount = Math.max(0, Math.floor(Number(amount) || 0));
    const coinCount = Math.min(22, Math.floor(safeAmount / 500));
    const purse = document.createElement('span');
    purse.className = `coin-purse${options.className ? ` ${options.className}` : ''}`;
    purse.setAttribute('aria-label', `${player}, ${safeAmount.toLocaleString('en-PH')} pesos`);
    purse.dataset.playerName = player;
    purse.dataset.amount = String(safeAmount);

    const stack = document.createElement('span');
    stack.className = 'coin-stack-visual';
    stack.setAttribute('aria-hidden', 'true');
    stack.style.height = `${coinCount ? 10 + (coinCount - 1) * 2 : 10}px`;
    for (let index = 0; index < coinCount; index++) {
      const coin = document.createElement('span');
      coin.className = `coin-disc${index >= coinCount - (options.newCoins || 0) ? ' is-new-coin' : ''}`;
      coin.style.bottom = `${index * 2}px`;
      if (coin.classList.contains('is-new-coin')) coin.style.setProperty('--coin-pop-delay', `${(index - (coinCount - (options.newCoins || 0))) * 42}ms`);
      stack.appendChild(coin);
    }
    const label = document.createElement('span');
    label.className = 'coin-amount';
    label.textContent = options.fullAmount ? formatPrize(safeAmount) : formatCoinAmount(safeAmount);
    purse.append(stack, label);
    return purse;
  }

  function renderCoinPurse(host, player, amount, options = {}) {
    host.replaceChildren(createCoinPurse(player, amount, options));
    return host.firstElementChild;
  }

  const rosterNameMeasureContext = document.createElement('canvas').getContext('2d');

  function fitRosterPlayerNames() {
    window.requestAnimationFrame(() => {
      els.sharedLotList.querySelectorAll('.roster-player-name').forEach((nameElement) => {
        const availableWidth = nameElement.clientWidth;
        if (!availableWidth || !rosterNameMeasureContext) return;
        const textElement = nameElement.querySelector('.roster-player-name-text');
        if (!textElement) return;
        const font = getComputedStyle(nameElement).fontFamily;
        const maxSize = 26;
        rosterNameMeasureContext.font = `800 ${maxSize}px ${font}`;
        const textWidth = rosterNameMeasureContext.measureText(nameElement.textContent).width;
        const fittedSize = Math.min(maxSize, Math.max(18, maxSize * availableWidth / Math.max(1, textWidth)));
        nameElement.style.fontSize = `${fittedSize}px`;
        rosterNameMeasureContext.font = `800 ${fittedSize}px ${font}`;
        const fittedTextWidth = rosterNameMeasureContext.measureText(nameElement.textContent).width;
        const gentleStretch = Math.min(1.12, availableWidth / Math.max(1, fittedTextWidth));
        textElement.style.transform = `scaleX(${gentleStretch})`;
      });
    });
  }

  function syncArenaRosterVisibility() {
    const wideArena = window.matchMedia('(min-width: 1101px)').matches;
    const expanded = els.btnToggleRoster.getAttribute('aria-expanded') === 'true';
    els.btnToggleRoster.hidden = wideArena;
    els.sharedLotPanel.hidden = !wideArena && !expanded;
    fitRosterPlayerNames();
  }

  function updateDuelPrizeDisplays({ winner = null, addedCoins = 0, balanceOverrides = null, potOverride = null } = {}) {
    const prizeA = balanceOverrides?.has(state.pickA) ? balanceOverrides.get(state.pickA) : (state.playerPrizes.get(state.pickA) || 0);
    const prizeB = balanceOverrides?.has(state.pickB) ? balanceOverrides.get(state.pickB) : (state.playerPrizes.get(state.pickB) || 0);
    const purseA = renderCoinPurse(els.duelPrizeA, state.pickA || 'Contender 1', prizeA, {
      fullAmount: true,
      newCoins: winner === state.pickA ? addedCoins : 0,
      className: winner === state.pickA ? 'is-coin-landing' : ''
    });
    const purseB = renderCoinPurse(els.duelPrizeB, state.pickB || 'Contender 2', prizeB, {
      fullAmount: true,
      newCoins: winner === state.pickB ? addedCoins : 0,
      className: winner === state.pickB ? 'is-coin-landing' : ''
    });
    [purseA, purseB].forEach((purse) => purse.addEventListener('animationend', () => {
      purse.classList.remove('is-coin-landing');
    }, { once: true }));
    const pot = potOverride ?? (state.round === 1 ? ROUND_ONE_WIN_PRIZE : prizeA + prizeB);
    els.duelPrizeLine.innerHTML = `WINNER TAKES <strong>${formatPrize(pot)}</strong>`;
  }

  function updateClashPrizeDisplays() {
    renderCoinPurse(els.clashPrizeA, state.pickA || 'Contender 1', state.playerPrizes.get(state.pickA) || 0, { fullAmount: true });
    renderCoinPurse(els.clashPrizeB, state.pickB || 'Contender 2', state.playerPrizes.get(state.pickB) || 0, { fullAmount: true });
  }

  function updateTournamentSummary() {
    updateRoundTheme();
    els.roundTitle.textContent = state.isFinalRound ? 'FINAL' : 'ROUND';
    els.roundNumber.hidden = state.isFinalRound;
    els.roundNumber.textContent = String(state.round);
    const remaining = state.allPlayers.length - state.eliminatedPlayers.length;
    els.tournamentCount.textContent = `${remaining} player${remaining === 1 ? '' : 's'} remaining`;
    els.rosterToggleCount.textContent = `${remaining} remaining`;

    if (state.champion) {
      const prize = state.playerPrizes.get(state.champion) || 0;
      els.tournamentStatus.textContent = `${state.champion} wins with ${formatPrize(prize)}!`;
    } else if (state.phase === 'spinning-first') {
      els.tournamentStatus.textContent = 'Spinning for the first player...';
    } else if (state.phase === 'opponent-pause') {
      els.tournamentStatus.textContent = `${state.pickA} picked — opponent spin in 2 seconds`;
    } else if (state.phase === 'spinning-second') {
      els.tournamentStatus.textContent = `${state.pickA} picked — spinning for opponent...`;
    } else if (state.phase === 'matchup') {
      els.tournamentStatus.textContent = 'Matchup locked — draw a category';
    } else if (state.phase === 'category' || state.phase === 'quiz') {
      els.tournamentStatus.textContent = `${state.pickA} vs ${state.pickB}`;
    } else if (state.phase === 'no-answer') {
      els.tournamentStatus.textContent = 'No answer — spin for another matchup';
    } else if (state.phase === 'round-complete') {
      els.tournamentStatus.textContent =
        `Round ${state.round} complete — ${state.advancingPlayers.length} advance`;
    } else if (state.advancingPlayers.length) {
      els.tournamentStatus.textContent =
        `${state.advancingPlayers.length} advancing · ${state.roundPlayers.length} still in this round`;
    } else {
      els.tournamentStatus.textContent = 'Spin to select two players';
    }
    els.sharedLotCount.textContent = `${remaining} remaining · ${state.eliminatedPlayers.length} eliminated`;
  }

  function updateRoundTheme() {
    const theme = state.isFinalRound || state.round >= 4
      ? 'final'
      : ({ 1: 'easy', 2: 'medium', 3: 'hard' })[state.round] || 'hard';
    document.body.dataset.roundTheme = theme;
  }

  function renderSharedLot(animate = false) {
    const currentMatch = [state.pickA, state.pickB];
    activeTickRow = null;
    lotRowsByName.clear();
    els.sharedLotList.innerHTML = '';
    state.allPlayers.forEach((name, idx) => {
      const item = document.createElement('li');
      item.className = 'roster-item';
      if (animate) {
        item.classList.add('is-shuffling');
        item.style.animationDelay = `${idx * 28}ms`;
      }

      let badge = 'IN ROUND';
      if (state.champion === name) {
        item.classList.add('is-champion');
        badge = 'CHAMPION';
      } else if (state.eliminatedPlayers.includes(name)) {
        item.classList.add('is-eliminated');
        badge = 'ELIMINATED';
      } else if (state.advancingPlayers.includes(name)) {
        item.classList.add('is-advancing');
        badge = 'ADVANCES';
      } else if (currentMatch.includes(name) && state.phase !== 'resolved') {
        item.classList.add(name === state.pickA ? 'is-selected-a' : 'is-selected-b');
        badge = 'IN MATCH';
      } else if (!state.roundPlayers.includes(name)) {
        badge = 'WAITING';
      }

      item.dataset.index = String(idx);
      item.dataset.playerName = name;
      const prizeAmount = state.playerPrizes.get(name) || 0;
      item.dataset.prizeBeforeRender = String(lastRenderedPrizeBalances.get(name) ?? prizeAmount);
      item.innerHTML =
        `<span class="roster-player-details"><span class="roster-player-name"><span class="roster-player-name-text">${escapeHtml(name)}</span></span></span>` +
        `<span class="roster-badge">${badge}</span>`;
      item.appendChild(createCoinPurse(name, prizeAmount, {
        className: state.eliminatedPlayers.includes(name) ? 'is-no-coins' : ''
      }));
      els.sharedLotList.appendChild(item);
      lotRowsByName.set(name, item);
      lastRenderedPrizeBalances.set(name, prizeAmount);
    });
    syncArenaRosterVisibility();
    updateTournamentSummary();
  }

  function highlightTick(activeIndex) {
    const activeName = state.roundPlayers[activeIndex];
    const nextRow = lotRowsByName.get(activeName);
    if (activeTickRow === nextRow) return;
    activeTickRow?.classList.remove('is-ticked-a');
    activeTickRow = nextRow || null;
    activeTickRow?.classList.add('is-ticked-a');
  }

  function clearTicks() {
    activeTickRow?.classList.remove('is-ticked-a', 'is-ticked-b');
    activeTickRow = null;
  }

  function showWheel() {
    const wheelCanvas = document.getElementById('wheelCanvas');
    els.wheelPod.hidden = false;
    els.wheelPod.style.display = 'flex';
    wheelCanvas.hidden = false;
    wheelCanvas.style.display = 'block';
  }

  function resetSelectionBanners() {
    clearVsTimers();
    cancelPickAnimationForReset();
    els.winnerNameA.textContent = '—';
    els.winnerNameB.textContent = '—';
    els.winnerNameA.style.fontSize = '';
    els.winnerNameB.style.fontSize = '';
    showWheel();
    wheel.setWinnerHighlight(null);
    els.selectedBannerA.querySelector('.banner-status').textContent = 'FIRST PICK';
    els.selectedBannerB.querySelector('.banner-status').textContent = 'OPPONENT';
    els.selectedBannerA.classList.remove('is-locked');
    els.selectedBannerB.classList.remove('is-locked');
    els.wheelPod.classList.remove('is-winner');
    els.wheelStatusLabel.textContent = 'PLAYER ROULETTE';
    els.clashOverlay.hidden = true;
    els.clashOverlay.classList.remove('is-clashing');
    els.clashOverlay.classList.remove('is-vs-idle');
    els.clashSpacePrompt.hidden = true;
    vsCanAdvance = false;
  }

  function updateSpinControls() {
    const canSpin = state.phase === 'ready' && state.roundPlayers.length >= 2 &&
      !wheel.isSpinning;
    wheel.setIdleSpin(canSpin);
    if (canSpin) window.ChristmasSFX.playWheelMusic();
    const selectionInProgress = state.phase === 'spinning-first' ||
      state.phase === 'opponent-pause' || state.phase === 'spinning-second';
    if (els.btnSpinMatchup) els.btnSpinMatchup.disabled = !canSpin;
    if (els.btnShufflePlayers) els.btnShufflePlayers.disabled = !canSpin;
    els.btnManageLot.disabled = selectionInProgress;
    els.btnEditLotInline.disabled = selectionInProgress;
    els.keyboardHint.textContent = activePickAnimation
      ? 'Press SPACE to finish the name reveal'
      : state.phase === 'matchup'
      ? (vsCanAdvance ? 'Press SPACE to draw the category' : 'Versus intro playing…')
      : state.phase === 'ready'
        ? 'Click the wheel or press SPACE to spin'
        : state.phase.startsWith('spinning-')
          ? 'Wheel spinning…'
          : 'Tournament in progress';
  }

  const wheel = new window.ChristmasRoulette({
    canvas: document.getElementById('wheelCanvas'),
    flapperEl: document.getElementById('flapper'),
    bulbsContainer: document.getElementById('bulbs'),
    podEl: els.wheelPod,
    direction: 1,
    palette: ['#a6192e', '#17633f', '#c78b2a', '#f3eee1', '#b51f36', '#155638'],
    onTick: highlightTick,
  });

  document.getElementById('wheelCanvas').addEventListener('click', spinMatchup);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finishActivePickAnimation({ land: true, effects: false });
  });

  function syncWheel() {
    const activeItems = state.roundPlayers.length
      ? state.roundPlayers
      : state.advancingPlayers.length
        ? state.advancingPlayers
        : state.champion
          ? [state.champion]
          : state.allPlayers;
    wheel.setItems(activeItems);
    updateSpinControls();
  }

  function fitSingleLineName(element) {
    element.style.fontSize = '';
    const nametag = element.closest('.clash-nametag');
    const banner = element.closest('.selected-banner');
    const explicitFitWidth = Number(element.dataset.fitWidth) || 0;
    const availableWidth = nametag
      ? nametag.getBoundingClientRect().width
      : banner
        ? banner.clientWidth - 32
        : explicitFitWidth || window.innerWidth * 0.4;
    const clashWidthRatio = window.matchMedia('(max-width: 720px)').matches ? 0.76 : 0.42;
    const maxWidth = nametag
      ? Math.max(120, Math.min(window.innerWidth * clashWidthRatio, availableWidth - 32))
      : Math.max(110, availableWidth);
    const actualWidth = element.scrollWidth;
    if (actualWidth > maxWidth) {
      const currentPx = parseFloat(getComputedStyle(element).fontSize) || 64;
      const minFontSize = banner || element.classList.contains('pick-name-fly-label') ? 12 : 20;
      element.style.fontSize = `${Math.max(minFontSize, Math.floor(currentPx * (maxWidth / actualWidth)))}px`;
    }
  }

  function waitPickAnimation(run, duration) {
    return new Promise((resolve) => {
      let timer;
      const finish = () => {
        window.clearTimeout(timer);
        run.timers.delete(timer);
        if (run.currentWait === finish) run.currentWait = null;
        resolve();
      };
      timer = window.setTimeout(finish, duration);
      run.timers.add(timer);
      run.currentWait = finish;
    });
  }

  function trackPickAnimation(run, element, keyframes, options = {}) {
    const animation = element.animate(keyframes, options);
    run.animations.add(animation);
    const forget = () => run.animations.delete(animation);
    animation.addEventListener('finish', forget, { once: true });
    animation.addEventListener('cancel', forget, { once: true });
    return animation;
  }

  function stopPickTrail(run) {
    if (run.rafId !== null) {
      window.cancelAnimationFrame(run.rafId);
      run.rafId = null;
    }
  }

  function spawnPickTrailDot(run, x, y) {
    if (run.particles.size >= 60) {
      const oldest = run.particles.values().next().value;
      oldest?.remove();
      run.particles.delete(oldest);
    }
    const dot = document.createElement('i');
    dot.className = 'pick-name-trail-dot';
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    run.fx.appendChild(dot);
    run.particles.add(dot);
    const driftX = (Math.random() - 0.5) * 34;
    const driftY = 18 + Math.random() * 30;
    const animation = trackPickAnimation(run, dot, [
      { opacity: 0.9, transform: 'translate(-50%,-50%) scale(1)' },
      { opacity: 0, transform: `translate(calc(-50% + ${driftX}px),calc(-50% + ${driftY}px)) scale(.08)` }
    ], { duration: 260 + Math.random() * 120, easing: 'ease-out', fill: 'forwards' });
    animation.addEventListener('finish', () => {
      dot.remove();
      run.particles.delete(dot);
    }, { once: true });
  }

  function startPickTrail(run) {
    let lastSpawn = 0;
    const draw = (now) => {
      if (run.done || !run.clone) return;
      if (now - lastSpawn >= 24) {
        const rect = run.clone.getBoundingClientRect();
        spawnPickTrailDot(run, rect.left + rect.width / 2, rect.top + rect.height / 2);
        lastSpawn = now;
      }
      run.rafId = window.requestAnimationFrame(draw);
    };
    run.rafId = window.requestAnimationFrame(draw);
  }

  function measurePickBanner(target, name) {
    const previousText = target.textContent;
    const previousFontSize = target.style.fontSize;
    const previousVisibility = target.style.visibility;
    target.style.visibility = 'hidden';
    target.textContent = name;
    fitSingleLineName(target);
    const rect = target.getBoundingClientRect();
    const fontSize = target.style.fontSize;
    const fitWidth = target.parentElement.clientWidth - 32;
    target.textContent = previousText;
    target.style.fontSize = previousFontSize;
    target.style.visibility = previousVisibility;
    return { rect, fontSize, fitWidth };
  }

  function createPickLandSparks(run, rect) {
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    for (let index = 0; index < 8; index += 1) {
      const spark = document.createElement('i');
      spark.className = 'pick-name-land-spark';
      spark.style.left = `${centerX}px`;
      spark.style.top = `${centerY}px`;
      run.fx.appendChild(spark);
      run.nodes.add(spark);
      const angle = (Math.PI * 2 * index / 8) + (Math.random() - 0.5) * 0.22;
      const distance = 18 + Math.random() * 24;
      const animation = trackPickAnimation(run, spark, [
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
        { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px),calc(-50% + ${Math.sin(angle) * distance}px)) scale(.1)` }
      ], { duration: 200 + Math.random() * 50, easing: 'ease-out', fill: 'forwards' });
      animation.addEventListener('finish', () => {
        spark.remove();
        run.nodes.delete(spark);
      }, { once: true });
    }
  }

  function landPickedName(run, { effects = true } = {}) {
    if (run.landed) return;
    run.landed = true;
    run.target.textContent = run.name;
    run.target.style.fontSize = run.targetFontSize;
    fitSingleLineName(run.target);
    run.banner.querySelector('.banner-status').textContent = run.status;
    run.banner.classList.add('is-locked');
    announcePickedName(run.name);
    if (effects) {
      run.banner.classList.add('is-pick-landing');
      const row = lotRowsByName.get(run.name);
      if (row) {
        row.classList.add('is-pick-landing');
        run.rosterRow = row;
      }
      const rect = run.target.getBoundingClientRect();
      createPickLandSparks(run, rect);
      window.ChristmasSFX.playNameLand?.();
      const pop = trackPickAnimation(run, run.target, [
        { transform: 'scale(.88)' },
        { transform: 'scale(1.12)', offset: 0.58 },
        { transform: 'scale(1)' }
      ], { duration: 250, easing: 'cubic-bezier(.2,.75,.25,1)' });
      pop.addEventListener('finish', () => run.banner.classList.remove('is-pick-landing'), { once: true });
      if (row) {
        const rowPulse = trackPickAnimation(run, row, [
          { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' },
          { transform: 'translateY(-3px) scale(1.035)', filter: 'brightness(1.35)' },
          { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' }
        ], { duration: 250, easing: 'cubic-bezier(.2,.75,.25,1)' });
        rowPulse.addEventListener('finish', () => row.classList.remove('is-pick-landing'), { once: true });
      }
    }
    wheel.setWinnerHighlight(run.index, 'taken');
    run.currentWait?.();
  }

  function announcePickedName(name) {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    // The prerecorded rules narration cannot contain names supplied at runtime.
    // Use the browser's English voice to announce each name as it lands.
    try {
      window.speechSynthesis.cancel();
      const announcement = new SpeechSynthesisUtterance(name);
      announcement.lang = 'en-US';
      announcement.rate = 0.98;
      announcement.pitch = 1.08;
      announcement.volume = 1;
      const voices = window.speechSynthesis.getVoices();
      announcement.voice = voices.find(voice => /^en-US/i.test(voice.lang) && /male|guy|david|mark/i.test(voice.name))
        || voices.find(voice => /^en-US/i.test(voice.lang))
        || null;
      window.speechSynthesis.speak(announcement);
    } catch (error) {
      console.warn('Could not announce picked player:', error);
    }
  }

  function endPickAnimation(run) {
    if (run.done) return;
    run.done = true;
    stopPickTrail(run);
    run.timers.forEach((timer) => window.clearTimeout(timer));
    run.timers.clear();
    run.currentWait?.();
    run.animations.forEach((animation) => animation.cancel());
    run.animations.clear();
    run.nodes.forEach((node) => node.remove());
    run.nodes.clear();
    run.particles.forEach((node) => node.remove());
    run.particles.clear();
    run.clone?.remove();
    run.fx?.remove();
    run.banner.classList.remove('is-pick-landing');
    run.rosterRow?.classList.remove('is-pick-landing');
    run.bulbs?.classList.remove('is-pick-landing');
    if (activePickAnimation === run) activePickAnimation = null;
    run.resolve?.();
  }

  function finishActivePickAnimation({ land = true, effects = true } = {}) {
    const run = activePickAnimation;
    if (!run) return;
    if (land) landPickedName(run, { effects });
    endPickAnimation(run);
  }

  function animatePickedName(pick, target, banner, status) {
    finishActivePickAnimation({ land: false });
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fit = measurePickBanner(target, pick.name);
    const run = {
      name: pick.name, index: pick.index, target, banner, status,
      targetRect: fit.rect, targetFontSize: fit.fontSize,
      timers: new Set(), animations: new Set(), nodes: new Set(), particles: new Set(),
      fx: document.createElement('div'), clone: null, rafId: null,
      currentWait: null, done: false, landed: false, resolve: null
    };
    run.fx.className = 'pick-name-fx';
    run.fx.setAttribute('aria-hidden', 'true');
    document.body.appendChild(run.fx);
    activePickAnimation = run;
    return new Promise((resolve) => {
      run.resolve = resolve;
      const sequence = async () => {
        if (document.hidden) {
          landPickedName(run, { effects: false });
          endPickAnimation(run);
          return;
        }
        wheel.setWinnerHighlight(run.index, 'winner');
        document.getElementById('bulbs').classList.add('is-pick-landing');
        run.bulbs = document.getElementById('bulbs');
        run.pointer = document.getElementById('flapper');
        trackPickAnimation(run, run.pointer, [
          { transform: 'translateX(-50%) rotate(0deg)' },
          { transform: 'translateX(-50%) rotate(-16deg)', offset: 0.38 },
          { transform: 'translateX(-50%) rotate(7deg)', offset: 0.72 },
          { transform: 'translateX(-50%) rotate(0deg)' }
        ], { duration: reducedMotion ? 120 : 250, easing: 'cubic-bezier(.2,.75,.25,1)' });

        if (reducedMotion) {
          await waitPickAnimation(run, 140);
          if (run.done) return;
          landPickedName(run, { effects: false });
          endPickAnimation(run);
          return;
        }

        await waitPickAnimation(run, 250);
        if (run.done) return;
        run.bulbs.classList.remove('is-pick-landing');

        const label = wheel.getLabelPosition(run.index);
        const clone = document.createElement('span');
        clone.className = 'pick-name-fly-label';
        clone.textContent = run.name;
        clone.style.fontSize = `${label.fontSize}px`;
        clone.dataset.fitWidth = String(fit.fitWidth);
        run.fx.appendChild(clone);
        run.clone = clone;
        fitSingleLineName(clone);
        const cloneRect = clone.getBoundingClientRect();
        const radialX = Math.cos(label.angle);
        const radialY = Math.sin(label.angle);
        const centerX = label.x - radialX * (cloneRect.width - label.labelWidth) / 2;
        const centerY = label.y - radialY * (cloneRect.width - label.labelWidth) / 2;
        clone.style.left = `${centerX - cloneRect.width / 2}px`;
        clone.style.top = `${centerY - cloneRect.height / 2}px`;
        clone.style.transform = `rotate(${label.angle}rad) scale(.76)`;
        const lift = trackPickAnimation(run, clone, [
          { transform: `rotate(${label.angle}rad) scale(.76)` },
          { transform: 'rotate(0deg) scale(1.1)' }
        ], { duration: 200, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' });
        window.ChristmasSFX.playWhoosh();
        await waitPickAnimation(run, 200);
        if (run.done) return;
        try { lift.finish(); } catch (_) {}

        const startRect = clone.getBoundingClientRect();
        const fromX = startRect.left + startRect.width / 2;
        const fromY = startRect.top + startRect.height / 2;
        const toX = run.targetRect.left + run.targetRect.width / 2;
        const toY = run.targetRect.top + run.targetRect.height / 2;
        const controlX = (fromX + toX) / 2;
        const controlY = Math.min(fromY, toY) - Math.max(60, Math.hypot(toX - fromX, toY - fromY) * 0.18);
        const targetFontPixels = parseFloat(run.targetFontSize) || parseFloat(getComputedStyle(run.target).fontSize) || label.fontSize;
        const cloneFontPixels = parseFloat(getComputedStyle(clone).fontSize) || label.fontSize;
        const targetScale = Math.max(0.62, Math.min(1.1, targetFontPixels / Math.max(1, cloneFontPixels)));
        const keyframes = Array.from({ length: 19 }, (_, frame) => {
          const t = frame / 18;
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const inverse = 1 - eased;
          const x = inverse * inverse * fromX + 2 * inverse * eased * controlX + eased * eased * toX;
          const y = inverse * inverse * fromY + 2 * inverse * eased * controlY + eased * eased * toY;
          const scale = 1.1 + (targetScale - 1.1) * eased;
          return {
            offset: t,
            transform: `translate3d(${x - fromX}px,${y - fromY}px,0) rotate(0deg) scale(${scale})`
          };
        });
        const flight = trackPickAnimation(run, clone, keyframes, { duration: 550, easing: 'linear', fill: 'forwards' });
        startPickTrail(run);
        await waitPickAnimation(run, 550);
        if (run.done) return;
        stopPickTrail(run);
        try { flight.finish(); } catch (_) {}
        landPickedName(run);
        await waitPickAnimation(run, 250);
        if (!run.done) endPickAnimation(run);
      };
      sequence().catch((error) => {
        console.error('Player pick animation failed:', error);
        landPickedName(run, { effects: false });
        endPickAnimation(run);
      });
    });
  }

  function cancelPickAnimationForReset() {
    finishActivePickAnimation({ land: false });
  }

  function clearVsTimers() {
    vsTimers.forEach((timer) => window.clearTimeout(timer));
    vsTimers.clear();
  }

  function scheduleVsTimer(callback, delay) {
    const timer = window.setTimeout(() => {
      vsTimers.delete(timer);
      callback();
    }, delay);
    vsTimers.add(timer);
    return timer;
  }

  function scheduleVsCrackle() {
    scheduleVsTimer(() => {
      if (els.clashOverlay.hidden || introSequence) return;
      window.ChristmasSFX.playVsCrackle?.();
      scheduleVsCrackle();
    }, 1900 + Math.random() * 1700);
  }

  function cleanupFinalWheelBreak(restoreWheel = true) {
    const active = finalWheelBreakState;
    if (!active) return;
    active.fx?.remove();
    active.clones?.forEach((clone) => clone.remove());
    active.wheelPod?.classList.remove('is-final-wheel-trembling');
    active.bulbs?.classList.remove('is-final-wheel-flashing');
    active.bannerA?.classList.remove('is-launching-final-name');
    active.bannerB?.classList.remove('is-launching-final-name');
    active.wheelFadeAnimation?.cancel();
    if (restoreWheel && active.wheelPod) {
      active.wheelPod.hidden = false;
      active.wheelPod.style.visibility = '';
      active.wheelPod.style.opacity = '';
    }
    finalWheelBreakState = null;
  }

  function createWheelCrackPaths(svg, cx, cy) {
    const count = 8;
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index / count) + (Math.random() - 0.5) * 0.35;
      const maxLength = Math.max(window.innerWidth, window.innerHeight) * (0.4 + Math.random() * 0.18);
      const steps = 5 + Math.floor(Math.random() * 3);
      const points = [`M ${cx.toFixed(1)} ${cy.toFixed(1)}`];
      for (let step = 1; step <= steps; step += 1) {
        const distance = maxLength * step / steps;
        const side = step === steps ? 0 : (Math.random() - 0.5) * 40;
        const x = cx + Math.cos(angle) * distance + Math.cos(angle + Math.PI / 2) * side;
        const y = cy + Math.sin(angle) * distance + Math.sin(angle + Math.PI / 2) * side;
        points.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', points.join(' '));
      path.setAttribute('class', 'final-wheel-crack');
      const length = maxLength * 1.18;
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = `${length}`;
      svg.appendChild(path);
      trackIntroAnimation(path, [
        { strokeDashoffset: length },
        { strokeDashoffset: 0 }
      ], { duration: 390, delay: index * 14, easing: 'ease-out', fill: 'forwards' });
    }
  }

  function createWheelRingArcs(svg, cx, cy, radius) {
    const count = 5;
    for (let index = 0; index < count; index += 1) {
      const start = (-Math.PI / 2) + index * Math.PI * 2 / count + 0.08;
      const end = (-Math.PI / 2) + (index + 1) * Math.PI * 2 / count - 0.08;
      const x1 = cx + Math.cos(start) * radius;
      const y1 = cy + Math.sin(start) * radius;
      const x2 = cx + Math.cos(end) * radius;
      const y2 = cy + Math.sin(end) * radius;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`);
      path.setAttribute('class', 'final-wheel-ring-shard');
      path.style.transformOrigin = `${cx}px ${cy}px`;
      svg.appendChild(path);
      const spin = index % 2 ? 1 : -1;
      trackIntroAnimation(path, [
        { opacity: 1, transform: 'rotate(0deg) scale(1)' },
        { opacity: 0, transform: `translate(${spin * (75 + index * 8)}px, ${110 + index * 12}px) rotate(${spin * (48 + index * 7)}deg) scale(1.18)` }
      ], { duration: 880, delay: 480 + index * 20, easing: 'cubic-bezier(.2,.65,.2,1)', fill: 'forwards' });
    }
  }

  function createWheelShards(fx, canvas, wheelRect, rotationDegrees) {
    let snapshot = '';
    try { snapshot = canvas.toDataURL('image/png'); } catch (_) {}
    if (!snapshot) return;
    const count = 18;
    const edgeJitter = Array.from({ length: count }, () => 0.91 + Math.random() * 0.13);
    for (let index = 0; index < count; index += 1) {
      const start = -Math.PI / 2 + index * Math.PI * 2 / count;
      const end = -Math.PI / 2 + (index + 1) * Math.PI * 2 / count;
      const middle = (start + end) / 2 + (Math.random() - 0.5) * 0.09;
      const point = (angle, radius) => {
        const x = 50 + Math.cos(angle) * radius * 50;
        const y = 50 + Math.sin(angle) * radius * 50;
        return `${x.toFixed(1)}% ${y.toFixed(1)}%`;
      };
      const polygon = `polygon(50% 50%, ${point(start, edgeJitter[index])}, ${point(middle, 1.02)}, ${point(end, edgeJitter[(index + 1) % count])})`;
      const shard = document.createElement('div');
      shard.className = 'final-wheel-shard';
      Object.assign(shard.style, {
        left: `${wheelRect.left}px`, top: `${wheelRect.top}px`,
        width: `${wheelRect.width}px`, height: `${wheelRect.height}px`,
        backgroundImage: `url("${snapshot}")`, backgroundSize: `${wheelRect.width}px ${wheelRect.height}px`,
        clipPath: polygon
      });
      fx.appendChild(shard);
      const angle = middle;
      const distance = Math.max(wheelRect.width, wheelRect.height) * (0.38 + Math.random() * 0.2);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance + 150 + Math.random() * 90;
      const spin = (Math.random() - 0.5) * 190;
      const scale = 1.2 + Math.random() * 0.42;
      trackIntroAnimation(shard, [
        { opacity: 1, transform: `translate3d(0,0,0) rotate(${rotationDegrees}deg) scale(1)` },
        { opacity: 0.9, offset: 0.28, transform: `translate3d(${dx * 0.3}px,${dy * 0.18}px,0) rotate(${rotationDegrees + spin * 0.3}deg) scale(1.08)` },
        { opacity: 0, transform: `translate3d(${dx}px,${dy}px,0) rotate(${rotationDegrees + spin}deg) scale(${scale})` }
      ], { duration: 880 + Math.random() * 140, delay: 400 + Math.random() * 36, easing: 'cubic-bezier(.2,.65,.2,1)', fill: 'forwards' });
    }
  }

  function createWheelBreakFX() {
    const fx = document.createElement('div');
    fx.className = 'final-wheel-fx';
    fx.setAttribute('aria-hidden', 'true');
    const vignette = document.createElement('div');
    vignette.className = 'final-wheel-vignette';
    fx.appendChild(vignette);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
    svg.setAttribute('width', window.innerWidth);
    svg.setAttribute('height', window.innerHeight);
    svg.classList.add('final-wheel-svg');
    fx.appendChild(svg);
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const goldGradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    goldGradient.id = 'finalWheelGoldGradient';
    goldGradient.setAttribute('x1', '0%');
    goldGradient.setAttribute('y1', '0%');
    goldGradient.setAttribute('x2', '100%');
    goldGradient.setAttribute('y2', '100%');
    [['0%', '#fff3bd'], ['28%', '#b87920'], ['52%', '#fff0a2'], ['78%', '#d69831'], ['100%', '#fff1b0']].forEach(([offset, color]) => {
      const stop = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      goldGradient.appendChild(stop);
    });
    defs.appendChild(goldGradient);
    svg.appendChild(defs);

    const wheelPod = els.wheelPod;
    const wheelCanvas = document.getElementById('wheelCanvas');
    const bezel = wheelCanvas.closest('.wheel-bezel');
    const canvasBounds = wheelCanvas.getBoundingClientRect();
    const wheelRect = {
      width: wheelCanvas.offsetWidth,
      height: wheelCanvas.offsetHeight,
      left: canvasBounds.left + canvasBounds.width / 2 - wheelCanvas.offsetWidth / 2,
      top: canvasBounds.top + canvasBounds.height / 2 - wheelCanvas.offsetHeight / 2
    };
    let wheelRotation = 0;
    try {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(wheelCanvas).transform);
      wheelRotation = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
    } catch (_) {
      const rotation = wheelCanvas.style.transform.match(/rotate\((-?[\d.]+)deg\)/);
      if (rotation) wheelRotation = Number(rotation[1]);
    }
    const bezelRect = bezel.getBoundingClientRect();
    const hub = bezel.querySelector('.wheel-hub');
    const hubRect = hub.getBoundingClientRect();
    const center = { x: hubRect.left + hubRect.width / 2, y: hubRect.top + hubRect.height / 2 };
    document.body.appendChild(fx);
    if (finalWheelBreakState) finalWheelBreakState.fx = fx;

    createWheelCrackPaths(svg, center.x, center.y);
    createWheelRingArcs(svg, bezelRect.left + bezelRect.width / 2, bezelRect.top + bezelRect.height / 2, bezelRect.width * 0.48);
    createWheelShards(fx, wheelCanvas, wheelRect, wheelRotation);

    const detachable = [hub, document.getElementById('flapper'), bezel.querySelector('.wheel-holiday-crown'), bezel.querySelector('.wheel-side-star')];
    detachable.forEach((piece, index) => {
      if (!piece) return;
      const rect = piece.getBoundingClientRect();
      const clone = piece.cloneNode(true);
      clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
      clone.classList.add('final-wheel-detached-piece');
      Object.assign(clone.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
      fx.appendChild(clone);
      const sign = index % 2 ? 1 : -1;
      trackIntroAnimation(clone, [
        { opacity: 1, transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
        { opacity: 0, transform: `translate3d(${sign * (100 + index * 24)}px,${-110 + index * 58}px,0) rotate(${sign * 150}deg) scale(1.6)` }
      ], { duration: 780, delay: 400 + index * 18, easing: 'cubic-bezier(.2,.65,.2,1)', fill: 'forwards' });
    });

    const bulbs = [...document.querySelectorAll('#bulbs .rim-bulb')];
    bulbs.filter((_, index) => index % Math.max(1, Math.floor(bulbs.length / 12)) === 0).slice(0, 12).forEach((bulb, index) => {
      const rect = bulb.getBoundingClientRect();
      const spark = document.createElement('i');
      spark.className = 'final-wheel-spark';
      Object.assign(spark.style, { left: `${rect.left + rect.width / 2}px`, top: `${rect.top + rect.height / 2}px` });
      fx.appendChild(spark);
      const angle = Math.atan2(rect.top + rect.height / 2 - center.y, rect.left + rect.width / 2 - center.x);
      const distance = 70 + Math.random() * 110;
      trackIntroAnimation(spark, [
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
        { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px),calc(-50% + ${Math.sin(angle) * distance}px)) scale(.1)` }
      ], { duration: 580 + index * 12, delay: 430 + index * 9, easing: 'ease-out', fill: 'forwards' });
    });

    const flash = document.createElement('div');
    flash.className = 'final-wheel-white-flash';
    fx.appendChild(flash);
    trackIntroAnimation(flash, [
      { opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }
    ], { duration: 720, delay: 400, easing: 'ease-out', fill: 'forwards' });
    trackIntroAnimation(fx, [
      { transform: 'translate3d(0,0,0)' },
      { transform: 'translate3d(5px,-2px,0)', offset: 0.05 },
      { transform: 'translate3d(-5px,2px,0)', offset: 0.1 },
      { transform: 'translate3d(3px,1px,0)', offset: 0.16 },
      { transform: 'translate3d(0,0,0)' }
    ], { duration: 420, delay: 420, easing: 'linear' });
    trackIntroAnimation(document.getElementById('app'), [
      { transform: 'translate3d(0,0,0)' },
      { transform: 'translate3d(4px,-2px,0)', offset: 0.2 },
      { transform: 'translate3d(-4px,2px,0)', offset: 0.42 },
      { transform: 'translate3d(2px,1px,0)', offset: 0.64 },
      { transform: 'translate3d(0,0,0)' }
    ], { duration: 320, delay: 430, easing: 'linear' });
    return { fx, svg, wheelPod, wheelCanvas, wheelRect, bezelRect, center, bulbs: document.getElementById('bulbs') };
  }

  async function transitionWheelToFinalClash() {
    if (introSequence || isTransitioning || !(state.round === 4 && state.isFinalRound)) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sequence = {
      kind: 'final-wheel-break', cancelled: false, currentWait: null,
      fastForward: null, clones: [], handedOff: false
    };
    introSequence = sequence;
    isTransitioning = true;
    const wheelPod = els.wheelPod;
    const bulbs = document.getElementById('bulbs');
    const fxState = { wheelPod, bulbs, bannerA: els.selectedBannerA, bannerB: els.selectedBannerB, clones: sequence.clones, fx: null };
    finalWheelBreakState = fxState;
    const handoff = () => {
      if (sequence.handedOff || sequence.cancelled) return;
      sequence.handedOff = true;
      cleanupFinalWheelBreak(true);
      finishIntroSequence();
      triggerNametagClash({ fromWheel: true });
    };
    sequence.fastForward = handoff;

    if (reducedMotion) {
      window.ChristmasSFX.playFinalWindup();
      const flash = document.createElement('div');
      flash.className = 'final-wheel-fx final-wheel-reduced-flash';
      document.body.appendChild(flash);
      fxState.fx = flash;
      fxState.wheelFadeAnimation = trackIntroAnimation(wheelPod, [
        { opacity: 1 }, { opacity: 0 }
      ], { duration: 150, easing: 'ease-out', fill: 'forwards' });
      try {
        await waitIntro(150);
      } finally {
        if (!sequence.handedOff && !sequence.cancelled) handoff();
      }
      return;
    }

    try {
      const fxStateFromDOM = createWheelBreakFX();
      Object.assign(fxState, fxStateFromDOM);
      wheelPod.classList.add('is-final-wheel-trembling');
      bulbs.classList.add('is-final-wheel-flashing');
      els.selectedBannerA.classList.add('is-launching-final-name');
      els.selectedBannerB.classList.add('is-launching-final-name');
      window.ChristmasSFX.playTransitionRiser?.();
      window.ChristmasSFX.playWheelCrack?.();
      trackIntroAnimation(wheelPod, [
        { transform: 'rotate(0deg) scale(1)' },
        { transform: 'rotate(-1deg) scale(1.012)', offset: 0.18 },
        { transform: 'rotate(1deg) scale(1.008)', offset: 0.42 },
        { transform: 'rotate(-0.7deg) scale(1.012)', offset: 0.68 },
        { transform: 'rotate(0deg) scale(1)' }
      ], { duration: 400, easing: 'ease-in-out' });
      await waitIntro(400);
      if (sequence.cancelled || sequence.handedOff) return;

      window.ChristmasSFX.playWheelShatter?.();
      window.ChristmasSFX.playFinalWindup();
      wheelPod.style.visibility = 'hidden';
      await waitIntro(1600);
      if (sequence.cancelled || sequence.handedOff) return;
      handoff();
    } catch (error) {
      cleanupFinalWheelBreak(true);
      if (introSequence === sequence) finishIntroSequence();
      throw error;
    }
  }

  function triggerNametagClash({ fromWheel = false } = {}) {
    clearVsTimers();
    vsCanAdvance = false;
    els.clashSpacePrompt.hidden = true;
    els.clashOverlay.classList.remove('is-vs-idle');
    const finalClash = state.round === 4 && state.isFinalRound;
    const tagA = els.clashNameA.closest('.clash-nametag');
    const tagB = els.clashNameB.closest('.clash-nametag');
    els.clashNameA.textContent = state.pickA;
    els.clashNameB.textContent = state.pickB;
    updateClashPrizeDisplays();
    els.clashOverlay.hidden = false;
    els.clashOverlay.classList.toggle('is-final-clash', finalClash);
    els.clashOverlay.classList.toggle('is-from-wheel', finalClash && fromWheel);
    fitSingleLineName(els.clashNameA);
    fitSingleLineName(els.clashNameB);
    els.clashOverlay.classList.add('is-clashing');
    window.ChristmasSFX.playWhoosh();

    scheduleVsTimer(() => {
      if (els.clashOverlay.hidden) return;
      window.ChristmasSFX.playClashImpact();
      if (finalClash) {
        const rectA = tagA.getBoundingClientRect();
        const rectB = tagB.getBoundingClientRect();
        const clashY = (rectA.top + rectA.bottom + rectB.top + rectB.bottom) / 4;
        const clashX = window.innerWidth / 2;
        window.ChristmasParticles.burstClashSparks(clashX, clashY, 72);
      } else {
        window.ChristmasParticles.burstLightning(window.innerWidth / 2, window.innerHeight / 2, 5);
      }
    }, finalClash ? 864 : 260);
    scheduleVsTimer(() => {
      if (els.clashOverlay.hidden) return;
      els.clashOverlay.classList.add('is-vs-idle');
      vsCanAdvance = true;
      els.clashSpacePrompt.hidden = false;
      updateSpinControls();
      scheduleVsCrackle();
    }, finalClash ? 6500 : 3600);
    if (finalClash) {
      scheduleVsTimer(() => {
        if (!els.clashOverlay.hidden) window.ChristmasSFX.playFinalAnnouncer();
      }, 6500);
    }
  }

  async function spinMatchup() {
    if (state.phase !== 'ready' || state.roundPlayers.length < 2 || wheel.isSpinning) return;
    window.ChristmasSFX.unlockPlayback();
    state.pickA = null;
    state.pickB = null;
    state.seriesScoreA = 0;
    state.seriesScoreB = 0;
    resetSelectionBanners();
    state.phase = 'spinning-first';
    els.wheelStatusLabel.textContent = 'SPINNING FOR FIRST PLAYER';
    renderSharedLot(false);
    updateSpinControls();

    const firstPick = await wheel.spin(4400);
    if (!firstPick?.name) {
      state.phase = 'ready';
      renderSharedLot(false);
      updateSpinControls();
      throw new Error('The first roulette spin did not select a player.');
    }
    state.pickA = firstPick.name;
    els.selectedBannerA.querySelector('.banner-status').textContent = 'FIRST PICK';
    els.wheelStatusLabel.textContent = 'FIRST PICK SECURED';
    state.phase = 'spinning-second';
    renderSharedLot(false);
    const firstNameLanding = animatePickedName(firstPick, els.winnerNameA, els.selectedBannerA, 'FIRST PICK');
    updateSpinControls();
    await firstNameLanding;

    els.wheelStatusLabel.textContent = 'SPINNING FOR OPPONENT';
    els.selectedBannerB.querySelector('.banner-status').textContent = 'SPINNING...';
    updateSpinControls();
    const secondPick = await wheel.spin(4400, state.pickA);
    if (!secondPick?.name || secondPick.name === state.pickA) {
      state.phase = 'ready';
      state.pickA = null;
      state.pickB = null;
      resetSelectionBanners();
      renderSharedLot(false);
      updateSpinControls();
      throw new Error('The opponent roulette spin did not select a distinct player.');
    }
    state.pickB = secondPick.name;
    els.selectedBannerB.querySelector('.banner-status').textContent = 'OPPONENT PICK';
    els.wheelStatusLabel.textContent = 'MATCHUP SELECTED';
    clearTicks();
    state.phase = 'matchup';
    renderSharedLot(false);
    const secondNameLanding = animatePickedName(secondPick, els.winnerNameB, els.selectedBannerB, 'OPPONENT PICK');
    updateSpinControls();
    await secondNameLanding;
    if (state.round === 4 && state.isFinalRound) {
      updateSpinControls();
      await transitionWheelToFinalClash();
    } else {
      triggerNametagClash();
    }
    updateSpinControls();
  }

  function renderCategoryCards(categories) {
    const deck = shuffleArray(categories);
    els.categoryCardDeck.innerHTML = '';
    const columnCount = Math.min(Math.max(categories.length, 1), 5);
    els.categoryCardDeck.style.setProperty('--category-card-count', columnCount);
    els.categoryCardDeck.style.setProperty('--category-deck-max-width', `${Math.min(1500, columnCount * 260 + (columnCount - 1) * 40)}px`);
    deck.forEach((category, index) => {
      const card = document.createElement('div');
      card.className = 'category-card';
      card.dataset.category = category;
      card.dataset.categoryTheme = categoryPresentation(category).theme;
      card.setAttribute('aria-label', `${category} subject card`);
      card.style.setProperty('--deal-delay', `${index * 55}ms`);
      const presentation = categoryPresentation(category);
      card.innerHTML = `<div class="category-card-inner"><span class="category-card-front${category.length <= 16 ? ' is-single-line' : ''}"><span class="category-card-icon" aria-hidden="true">${categoryIcon(presentation.theme)}</span><span class="category-card-label">${escapeHtml(category)}</span></span></div>`;
      els.categoryCardDeck.appendChild(card);
    });
  }

  async function shuffleCategoryDeck(durationMs) {
    const deck = els.categoryCardDeck;
    const deadline = performance.now() + durationMs;
    const sequence = introSequence;
    let stopped = false;
    let shufflePass = 0;
    if (sequence) {
      sequence.stopShuffle = () => {
        stopped = true;
        deck.getAnimations().forEach((animation) => {
          try { animation.finish(); } catch (_) { animation.cancel(); }
        });
        sequence.currentWait?.();
      };
    }
    while (!stopped && performance.now() < deadline) {
      const cards = [...deck.children];
      const initialPositions = new Map(cards.map((card) => [card, card.getBoundingClientRect()]));
      shuffleArray(cards).forEach((card) => deck.appendChild(card));
      if (shufflePass++ % 2 === 0) window.ChristmasSFX.playWhoosh?.(0.1);
      const shuffledPositions = new Map(cards.map((card) => [card, card.getBoundingClientRect()]));

      cards.forEach((card) => {
        const initial = initialPositions.get(card);
        const shuffled = shuffledPositions.get(card);
        const rotation = (Math.random() - 0.5) * 16;
        trackIntroAnimation(card, [
          { transform: `translate3d(${initial.left - shuffled.left}px, ${initial.top - shuffled.top}px, 0) rotate(${rotation}deg) scale(1.04)` },
          { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)' }
        ], { duration: 260, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' });
      });

      await waitIntro(Math.max(0, Math.min(290, deadline - performance.now())));
    }

    deck.getAnimations().forEach((animation) => {
      if (animation.playState !== 'finished') {
        try { animation.finish(); } catch (_) { animation.cancel(); }
      }
    });
    if (sequence?.stopShuffle) sequence.stopShuffle = null;
  }

  function renderQuestionCards(questions, selectedQuestion) {
    const shuffledQuestions = shuffleArray(questions);
    const deck = selectedQuestion
      ? [selectedQuestion, ...shuffledQuestions.filter((question) => question !== selectedQuestion)].slice(0, 6)
      : shuffledQuestions.slice(0, 6);
    els.questionCardDeck.innerHTML = '';
    let selectedCard;
    deck.forEach((question, index) => {
      const card = document.createElement('div');
      card.className = 'question-card';
      card.style.setProperty('--deal-delay', `${index * 70}ms`);
      card.innerHTML =
        `<div class="question-card-inner"><span class="question-card-back">?</span>` +
        `<span class="question-card-front">${escapeHtml(question.question)}</span></div>`;
      if (question === selectedQuestion) selectedCard = card;
      els.questionCardDeck.appendChild(card);
    });
    return selectedCard;
  }

  async function openCategoryReveal({ followUp = false } = {}) {
    if (state.phase !== 'matchup' || !state.pickA || !state.pickB || introSequence || isTransitioning) return;
    if (!followUp && !els.clashOverlay.hidden && !vsCanAdvance) return;
    // Remove any fill styles left by a prior interrupted or fast-forwarded screen fade.
    els.categoryDrawOverlay.style.opacity = '';
    els.categoryCardDeck.style.opacity = '';
    els.questionDeckStage.style.opacity = '';
    els.duelOverlay.style.opacity = '';
    els.duelOverlay.style.zIndex = '';
    els.screenWipe.hidden = true;
    els.screenWipe.style.clipPath = '';
    window.ChristmasSFX.unlockPlayback();
    const questionStage = findNextQuestionStage();
    if (!questionStage) {
      const answerHint = state.round <= 2
        ? ' Round 1 and 2 multiple-choice questions need correct answers.'
        : '';
      alert(`No usable questions are available for Round ${state.round}.${answerHint} Add questions in Manage to continue.`);
      return;
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sequence = { followUp, cancelled: false, currentWait: null, fastForward: null, stopShuffle: null };
    introSequence = sequence;
    clearVsTimers();
    vsCanAdvance = false;
    els.clashSpacePrompt.hidden = true;
    const stageCategories = [...new Set(questionStage.questions.map((question) => question.category))];
    state.phase = 'category';
    updateSpinControls();
    state.drawnCategory = null;
    state.activeQuestion = null;
    els.categoryMatchA.textContent = state.pickA;
    els.categoryMatchB.textContent = state.pickB;
    els.categoryDrawTitle.textContent = 'CATEGORY';
    els.categoryDrawKicker.textContent = followUp ? 'NEXT QUESTION' : 'THE NEXT MATCH';
    els.categoryDrawInstructions.textContent = `${roundDifficultyName()} questions are ready. A category card will be drawn.`;
    els.categoryStamp.hidden = true;
    els.followUpSlate.hidden = !followUp;
    els.categoryCardDeck.hidden = false;
    els.categoryCardDeck.classList.remove('is-dealing', 'is-shuffling', 'is-picked');
    els.questionCardDeck.classList.remove('is-dealing', 'is-flipping', 'is-question-locked');
    els.questionDeckStage.hidden = true;
    renderCategoryCards(stageCategories);
    els.categoryDrawStatus.textContent = `Dealing ${stageCategories.length} ${roundDifficultyName()} categories...`;

    const sourceEl = followUp ? els.duelOverlay : els.clashOverlay;
    const flipPairs = followUp
      ? [{ from: els.duelNameA, to: els.categoryMatchA }, { from: els.duelNameB, to: els.categoryMatchB }]
      : [{ from: els.clashNameA, to: els.categoryMatchA }, { from: els.clashNameB, to: els.categoryMatchB }];
    let screenShown;
    try {
      screenShown = await transitionScreens(sourceEl, els.categoryDrawOverlay, {
        mode: 'crossfade',
        duration: followUp ? 320 : 560,
        toAbove: true,
        flipPairs,
        onSwap: () => {
          els.categoryDrawTitle.classList.remove('is-category-title-drop');
          void els.categoryDrawTitle.offsetWidth;
          els.categoryDrawTitle.classList.add('is-category-title-drop');
        }
      });
    } catch (error) {
      cancelIntroSequence();
      throw error;
    }
    if (!screenShown || sequence.cancelled) {
      if (!sequence.cancelled) cancelIntroSequence();
      return;
    }

    try {
      if (followUp) {
        const questionNumber = state.seriesScoreA + state.seriesScoreB + 1;
        const target = seriesWinTarget();
        const dots = (score) => Array.from({ length: target }, (_, index) => index < score ? '●' : '○').join(' ');
        els.followUpTitle.textContent = `QUESTION ${questionNumber}`;
        els.followUpScore.textContent = `${state.pickA}  ${dots(state.seriesScoreA)}     ${state.pickB}  ${dots(state.seriesScoreB)}`;
        els.followUpSlate.hidden = false;
        await waitIntro(reducedMotion ? 150 : 1000);
        if (sequence.cancelled) return;
        els.followUpSlate.hidden = true;
      }

      els.categoryCardDeck.classList.add('is-dealing');
      await waitIntro(reducedMotion ? 150 : 700);
      if (sequence.cancelled) return;
      els.categoryCardDeck.classList.remove('is-dealing');

      els.categoryCardDeck.classList.add('is-shuffling');
      els.categoryDrawStatus.textContent = `Choosing a ${roundDifficultyName()} category automatically...`;
      await shuffleCategoryDeck(reducedMotion ? 700 : 4200);
      if (sequence.cancelled) return;

      // Keep the existing random category and question selection rules unchanged.
      state.drawnCategory = randomItem(stageCategories);
      const categoryQuestions = questionStage.questions.filter((question) => question.category === state.drawnCategory);
      if (categoryQuestions.length === 0) {
        throw new Error(`No questions found for category "${state.drawnCategory}".`);
      }
      state.activeQuestion = randomItem(categoryQuestions);
      usedQuestionIds.get(state.activeQuestion.stage).add(state.activeQuestion.id);
      const categoryCard = [...els.categoryCardDeck.children]
        .find((card) => card.dataset.category === state.drawnCategory);
      if (!categoryCard) throw new Error(`Could not find a card for category "${state.drawnCategory}".`);

      els.categoryCardDeck.classList.remove('is-shuffling');
      els.categoryCardDeck.classList.add('is-picked');
      categoryCard.classList.add('is-selected');
      [...els.categoryCardDeck.children]
        .filter((card) => card !== categoryCard)
        .forEach((card, index) => {
          card.classList.add('is-dimmed');
          trackIntroAnimation(card, [
            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
            { opacity: 0, transform: `translate3d(0, ${80 + index * 8}px, 0) rotateX(24deg) scale(.78)` }
          ], { duration: reducedMotion ? 150 : 440, delay: reducedMotion ? 0 : index * 42, easing: 'cubic-bezier(0.65, 0, 0.84, 0.35)', fill: 'forwards' });
        });

      const presentation = categoryPresentation(state.drawnCategory);
      els.categoryStampIcon.innerHTML = categoryIcon(presentation.theme);
      els.categoryStampName.textContent = state.drawnCategory;
      els.categoryStamp.hidden = false;
      els.categoryDrawStatus.textContent = `${state.drawnCategory} selected — dealing its questions`;
      window.ChristmasSFX.playCategoryStamp?.();
      const cardRect = categoryCard.getBoundingClientRect();
      const dx = window.innerWidth / 2 - (cardRect.left + cardRect.width / 2);
      const dy = window.innerHeight / 2 - (cardRect.top + cardRect.height / 2);
      const selectedLanding = trackIntroAnimation(categoryCard, [
        { transform: 'translate3d(0, 0, 0) scale(1)', filter: 'brightness(1)' },
        { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.35)`, filter: 'brightness(1.35)' }
      ], { duration: reducedMotion ? 150 : 430, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
      await selectedLanding.finished.catch(() => {});
      if (sequence.cancelled) return;
      await waitIntro(reducedMotion ? 150 : 1400);
      if (sequence.cancelled) return;
      els.categoryStamp.hidden = true;

      els.categoryDrawTitle.textContent = followUp ? `QUESTION ${state.seriesScoreA + state.seriesScoreB + 1}` : 'QUESTION';
      els.categoryDrawKicker.textContent = 'CATEGORY LOCKED';
      els.categoryDrawInstructions.textContent = `A question from ${roundDifficultyName()} will be dealt.`;
      setCategoryLabel(els.questionDeckCategory, state.drawnCategory);
      const questionCard = renderQuestionCards(categoryQuestions, state.activeQuestion);
      els.categoryCardDeck.classList.remove('is-picked');
      els.questionCardDeck.classList.remove('is-dealing', 'is-flipping', 'is-question-locked');
      const deckCrossfade = await transitionScreens(els.categoryCardDeck, els.questionDeckStage, {
        mode: 'crossfade', duration: 250, sound: false
      });
      if (!deckCrossfade || sequence.cancelled) return;

      els.questionCardDeck.classList.add('is-dealing');
      els.categoryDrawStatus.textContent = 'Diving into the question deck...';
      window.ChristmasSFX.playWhoosh?.(0.12);
      await waitIntro(reducedMotion ? 150 : 400);
      if (sequence.cancelled) return;
      els.questionCardDeck.classList.add('is-flipping');
      await waitIntro(reducedMotion ? 150 : 450);
      if (sequence.cancelled) return;
      questionCard.classList.add('is-flipped');
      window.ChristmasSFX.playQuestionZoom?.();
      await waitIntro(reducedMotion ? 150 : 1300);
      if (sequence.cancelled) return;

      els.questionCardDeck.classList.add('is-question-locked');
      els.categoryDrawStatus.textContent = 'Question locked — opening the match';
      questionCard.style.transformOrigin = 'center center';
      const zoom = trackIntroAnimation(questionCard, [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 1, offset: 0.3, transform: 'scale(1.08)' },
        { opacity: 0.12, transform: 'scale(3.5)' }
      ], { duration: reducedMotion ? 150 : 450, easing: 'cubic-bezier(0.2, 0.7, 0.25, 1)', fill: 'forwards' });

      els.duelNameA.textContent = state.pickA;
      els.duelNameB.textContent = state.pickB;
      els.buzzLabelA.textContent = state.pickA;
      els.buzzLabelB.textContent = state.pickB;
      const duelCrossfade = transitionScreens(els.categoryDrawOverlay, els.duelOverlay, {
        mode: 'crossfade', duration: 450, toAbove: true, sound: false,
        flipPairs: [{ from: els.categoryMatchA, to: els.duelNameA }, { from: els.categoryMatchB, to: els.duelNameB }]
      });
      const duelShown = await duelCrossfade;
      await zoom.finished.catch(() => {});
      if (!duelShown || sequence.cancelled) return;
      finishIntroSequence();
      openDuelModal();
    } catch (error) {
      cancelIntroSequence();
      throw error;
    }
  }

  function openDuelModal() {
    if (state.phase !== 'category' || !state.activeQuestion) return;
    state.phase = 'quiz';
    els.categoryDrawOverlay.hidden = true;
    els.duelNameA.textContent = state.pickA;
    els.duelNameB.textContent = state.pickB;
    els.buzzLabelA.textContent = state.pickA;
    els.buzzLabelB.textContent = state.pickB;
    updateDuelPrizeDisplays();
    els.duelOverlay.hidden = false;
    els.duelModal.scrollTop = 0;
    updateSeriesScore();
    loadQuestion();
    animateDuelEntrance();
    window.ChristmasSFX.playDuelMusic();
    renderSharedLot(false);
  }

  function animateDuelEntrance() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 150 : 480;
    trackIntroAnimation(els.duelFighterA, [
      { opacity: 0, transform: 'translate3d(-42px, 0, 0)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' }
    ], { duration, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    trackIntroAnimation(els.duelFighterB, [
      { opacity: 0, transform: 'translate3d(42px, 0, 0)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' }
    ], { duration, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    const timerBox = els.timerCircle.closest('.duel-timer-box');
    if (timerBox) trackIntroAnimation(timerBox, [
      { opacity: 0, transform: 'scale(.6)' },
      { opacity: 1, transform: 'scale(1)' }
    ], { duration: reducedMotion ? 150 : 360, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    trackIntroAnimation(els.questionCategory, [
      { opacity: 0, transform: 'translateY(-9px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: reducedMotion ? 150 : 340, easing: 'ease-out' });
    [...els.answerChoices.querySelectorAll('button')].forEach((choice, index) => {
      trackIntroAnimation(choice, [
        { opacity: 0, transform: 'translateY(18px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: reducedMotion ? 150 : 330, delay: reducedMotion ? 0 : index * 80, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    });
  }

  function updateSeriesScore() {
    const target = seriesWinTarget();
    const renderScore = (label, score) => {
      const dots = Array.from({ length: target }, (_, index) =>
        `<span class="score-dot${index < score ? ' is-scored' : ''}" aria-hidden="true">${index < score ? '●' : '○'}</span>`
      ).join('');
      return `${label} · <span class="score-dots" role="img" aria-label="${score} of ${target} points">${dots}</span>`;
    };
    els.duelFighterA.querySelector('.fighter-team').innerHTML = renderScore('CONTENDER 1', state.seriesScoreA);
    els.duelFighterB.querySelector('.fighter-team').innerHTML = renderScore('CONTENDER 2', state.seriesScoreB);
  }

  function renderAnswerChoices(question) {
    els.answerChoices.innerHTML = '';
    if (!isMultipleChoiceRound() || !question.answer.trim()) {
      els.answerChoices.hidden = true;
      return;
    }

    buildAnswerChoices(question).forEach((answer, index) => {
      const option = document.createElement('button');
      option.className = 'answer-choice';
      option.type = 'button';
      option.disabled = true;
      option.textContent = `${String.fromCharCode(65 + index)}. ${answer}`;
      option.addEventListener('click', () => {
        judgeAnswer(normalizeAnswer(answer) === normalizeAnswer(question.answer));
      });
      els.answerChoices.appendChild(option);
    });
    els.answerChoices.hidden = false;
  }

  function setDuelContinueVisible(visible) {
    els.btnCloseDuel.hidden = !visible;
    els.btnCloseDuel.closest('.duel-footer').hidden = !visible;
  }

  function loadQuestion() {
    clearDefeatAnimation();
    const question = state.activeQuestion;
    clearInterval(state.timerId);
    state.timerId = null;
    state.buzzedPlayer = null;
    state.failedPlayers = new Set();
    state.duelLocked = false;
    state.timerStarted = false;
    els.duelFighterA.classList.remove('is-buzzed');
    els.duelFighterB.classList.remove('is-buzzed');
    els.btnBuzzA.classList.remove('is-active');
    els.btnBuzzB.classList.remove('is-active');
    els.answerJudge.hidden = true;
    els.expectedAnswer.textContent = '';
    setDuelContinueVisible(false);
    els.btnBuzzA.disabled = false;
    els.btnBuzzB.disabled = false;
    els.timerSeconds.textContent = '5';
    els.answerChoices.hidden = true;
    renderAnswerChoices(question);
    els.timerCircle.style.strokeDashoffset = '0';
    els.timerCircle.classList.remove('is-warning', 'is-urgent');
    els.timerCircle.closest('.duel-timer-box').classList.remove('is-heartbeat');
    els.verbalAnswerNote.textContent = 'Click a player to start their 5-second answer turn.';
    els.duelFeedback.hidden = true;
    setCategoryLabel(els.questionCategory, question.category, true);
    els.questionRound.textContent =
      `ROUND ${state.round} · ${roundDifficultyName()} · FIRST TO ${seriesWinTarget()}`;
    els.questionText.textContent = question.question;
    els.questionText.classList.remove('is-revealing');
    void els.questionText.offsetWidth;
    els.questionText.classList.add('is-revealing');
    els.duelModal.classList.remove('is-timer-warning', 'is-timer-urgent');
    els.duelOverlay.classList.remove('is-timer-urgent');
  }

  function selectBuzzer(player) {
    if (state.duelLocked || state.phase !== 'quiz' ||
      state.buzzedPlayer || state.failedPlayers.has(player)) return;
    const timerAlreadyRunning = state.timerStarted;
    state.buzzedPlayer = player;
    const isPlayerA = player === state.pickA;
    els.duelFighterA.classList.toggle('is-buzzed', isPlayerA);
    els.duelFighterB.classList.toggle('is-buzzed', !isPlayerA);
    els.btnBuzzA.classList.toggle('is-active', isPlayerA);
    els.btnBuzzB.classList.toggle('is-active', !isPlayerA);
    if (isMultipleChoiceRound() && state.activeQuestion.answer.trim()) {
      els.answerChoices.hidden = false;
      els.answerChoices.querySelectorAll('button').forEach((option) => { option.disabled = false; });
      els.answerJudge.hidden = true;
      els.verbalAnswerNote.textContent = `${player} has 5 seconds to choose an answer.`;
    } else {
      els.verbalAnswerNote.textContent = `${player} is answering aloud. Host, confirm the response below.`;
      els.expectedAnswer.textContent = state.activeQuestion.answer;
      els.answerJudge.hidden = false;
      els.btnJudgeCorrect.textContent = `Correct — score for ${player}`;
      els.btnJudgeIncorrect.textContent = `Incorrect — offer steal`;
    }
    if (!timerAlreadyRunning) {
      state.timerStarted = true;
      startDuelTimer(5);
    }
    window.ChristmasSFX.playBuzz(isPlayerA ? 'A' : 'B');
  }

  function handOffAfterFailure(failedPlayer, timedOut = false) {
    state.failedPlayers.add(failedPlayer);
    state.buzzedPlayer = null;
    state.duelLocked = false;
    state.timerStarted = false;
    els.answerJudge.hidden = true;
    els.answerChoices.querySelectorAll('button').forEach((option) => { option.disabled = true; });
    els.duelFighterA.classList.remove('is-buzzed');
    els.duelFighterB.classList.remove('is-buzzed');
    els.btnBuzzA.classList.remove('is-active');
    els.btnBuzzB.classList.remove('is-active');

    const stealPlayer = failedPlayer === state.pickA ? state.pickB : state.pickA;
    if (state.failedPlayers.has(stealPlayer)) {
      rerollAfterBothFailed();
      return false;
    }

    els.duelFeedback.hidden = false;
    els.feedbackMsg.textContent = timedOut
      ? `Time is up for ${failedPlayer}. ${stealPlayer} may take the steal turn.`
      : `${failedPlayer} answered incorrectly. ${stealPlayer} may take the steal turn.`;
    els.verbalAnswerNote.textContent = `Operator: click ${stealPlayer} to start their 5-second steal turn.`;
    els.btnBuzzA.disabled = failedPlayer === state.pickA;
    els.btnBuzzB.disabled = failedPlayer === state.pickB;
    state.timerStarted = false;
    return true;
  }

  async function pauseThenHandOffAfterFailure(failedPlayer, timedOut = false) {
    state.duelLocked = true;
    state.timerStarted = false;
    els.answerJudge.hidden = true;
    els.answerChoices.hidden = true;
    els.btnBuzzA.disabled = true;
    els.btnBuzzB.disabled = true;
    window.ChristmasSFX[timedOut ? 'playTimeout' : 'playWrong']();
    await wait(2000);
    if (els.duelOverlay.hidden) return;
    handOffAfterFailure(failedPlayer, timedOut);
  }

  function clearDefeatAnimation() {
    cancelIntroSequence();
    clearVsTimers();
    if (defeatAnimationTimeout !== null) {
      clearTimeout(defeatAnimationTimeout);
      defeatAnimationTimeout = null;
    }
    if (defeatAnimationFrame !== null) {
      window.cancelAnimationFrame(defeatAnimationFrame);
      defeatAnimationFrame = null;
    }
    coinTransferTimeouts.forEach((timeout) => clearTimeout(timeout));
    coinTransferTimeouts.clear();
    defeatAnimations.forEach((animation) => animation.cancel());
    defeatAnimations = [];
    pendingCoinFlights = 0;
    coinTransferGraceUntil = 0;
    if (activeDefeatRow) {
      activeDefeatRow.classList.remove('is-defeat-pending', 'is-defeat-shattering', 'is-defeat-fading');
      activeDefeatRow.classList.add('is-defeat-struck');
      activeDefeatRow = null;
    }
    if (activeDefeatName) {
      activeDefeatName.classList.remove('is-defeat-shattering', 'is-defeat-fading');
      activeDefeatName = null;
    }
    els.sharedLotList.querySelectorAll('.is-prize-receiving, .is-prize-emptying, .is-coin-landing')
      .forEach((element) => element.classList.remove('is-prize-receiving', 'is-prize-emptying', 'is-coin-landing'));
    [els.duelNameA, els.duelNameB].forEach((element) => element.classList.remove('is-prize-winner-flash'));
    els.duelPrizeLine.classList.remove('is-prize-pulse');
    [els.duelPrizeA, els.duelPrizeB].forEach((host) => host.querySelector('.coin-purse')?.classList.remove('is-prize-emptying', 'is-coin-landing'));
    els.duelModal.classList.remove('is-defeat-shaking');
    els.defeatFx.replaceChildren();
  }

  function animateLoserDefeat(winner, loser) {
    clearDefeatAnimation();
    const winnerName = winner === state.pickA ? els.duelNameA : els.duelNameB;
    const loserName = loser === state.pickA ? els.duelNameA : els.duelNameB;
    const loserRow = [...els.sharedLotList.children]
      .find((item) => item.dataset.playerName === loser);
    if (!loserRow) throw new Error(`Could not find ${loser} in the shared player lot.`);
    const winnerRow = [...els.sharedLotList.children]
      .find((item) => item.dataset.playerName === winner);
    const winnerBefore = Number(winnerRow?.dataset.prizeBeforeRender || 0);
    const loserBefore = Number(loserRow.dataset.prizeBeforeRender || 0);
    const coinsTransferred = Math.floor((state.round === 1
      ? Math.max(0, (state.playerPrizes.get(winner) || 0) - winnerBefore)
      : loserBefore) / 500);

    activeDefeatRow = loserRow;
    loserRow.classList.add('is-defeat-pending');
    setDuelContinueVisible(false);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    loserRow.scrollIntoView({ behavior: 'auto', block: 'center' });

    const fxBounds = els.defeatFx.getBoundingClientRect();
    const winnerBounds = winnerName.getBoundingClientRect();
    const targetBounds = loserName.getBoundingClientRect();
    const start = {
      x: winnerBounds.left + winnerBounds.width / 2 - fxBounds.left,
      y: winnerBounds.top + winnerBounds.height / 2 - fxBounds.top
    };
    const target = {
      x: targetBounds.left + targetBounds.width / 2 - fxBounds.left,
      y: targetBounds.top + targetBounds.height / 2 - fxBounds.top
    };

    const finish = () => {
      if (pendingCoinFlights > 0 || performance.now() < coinTransferGraceUntil) {
        defeatAnimationTimeout = window.setTimeout(finish, 60);
        return;
      }
      loserRow.classList.remove('is-defeat-pending', 'is-defeat-shattering', 'is-defeat-fading');
      loserRow.classList.add('is-defeat-struck');
      loserName.classList.remove('is-defeat-shattering', 'is-defeat-fading');
      els.duelModal.classList.remove('is-defeat-shaking');
      els.defeatFx.replaceChildren();
      defeatAnimations.forEach((animation) => animation.cancel());
      defeatAnimations = [];
      coinTransferTimeouts.forEach((timeout) => clearTimeout(timeout));
      coinTransferTimeouts.clear();
      activeDefeatRow = null;
      activeDefeatName = null;
      defeatAnimationTimeout = null;
      defeatAnimationFrame = null;
      coinTransferGraceUntil = 0;
      setDuelContinueVisible(true);
    };

    const animatePrizeTransfer = () => {
      const winnerHost = winner === state.pickA ? els.duelPrizeA : els.duelPrizeB;
      const loserHost = loser === state.pickA ? els.duelPrizeA : els.duelPrizeB;
      const winnerPurse = winnerHost.querySelector('.coin-purse');
      const loserPurse = loserHost.querySelector('.coin-purse');
      const targetStack = winnerPurse?.querySelector('.coin-stack-visual');
      if (!winnerRow || !targetStack || coinsTransferred <= 0) {
        updateDuelPrizeDisplays();
        return;
      }
      const isRoundOne = state.round === 1;
      const transferDelay = 590;
      const targetRect = targetStack.getBoundingClientRect();
      const targetPoint = {
        x: targetRect.left + targetRect.width / 2 - fxBounds.left,
        y: targetRect.top + Math.min(8, targetRect.height / 2) - fxBounds.top
      };
      const sourceCoins = [...(loserPurse?.querySelectorAll('.coin-disc') || [])].slice(0, coinsTransferred);
      const sourceStack = loserPurse?.querySelector('.coin-stack-visual');
      const sourceRect = sourceStack?.getBoundingClientRect();
      const winnerFinal = state.playerPrizes.get(winner) || 0;
      const loserFinal = state.playerPrizes.get(loser) || 0;
      const rowPurse = (row) => row?.querySelector('.coin-purse');
      const replaceRowPurse = (row, amount, options = {}) => {
        const current = rowPurse(row);
        if (!current) return null;
        const next = createCoinPurse(row.dataset.playerName, amount, options);
        current.replaceWith(next);
        return next;
      };

      // Rewind only the display to the pre-match balances; prize state was already settled.
      renderCoinPurse(winnerHost, winner, winnerBefore);
      renderCoinPurse(loserHost, loser, loserBefore);
      replaceRowPurse(winnerRow, winnerBefore);
      replaceRowPurse(loserRow, loserBefore);
      const stagedBalance = (landed) => Math.min(winnerFinal, winnerBefore + landed * 500);

      const playLanding = (landed) => {
        const amount = landed === coinsTransferred ? winnerFinal : stagedBalance(landed);
        const overrides = new Map([[winner, amount], [loser, 0]]);
        updateDuelPrizeDisplays({
          winner,
          addedCoins: 1,
          balanceOverrides: overrides,
          potOverride: isRoundOne ? ROUND_ONE_WIN_PRIZE : winnerBefore + loserBefore
        });
        const purse = winnerHost.querySelector('.coin-purse');
        if (purse) purse.classList.add('is-coin-landing');
        const rowNext = replaceRowPurse(winnerRow, amount, { newCoins: 1, className: 'is-coin-landing' });
        winnerRow.classList.remove('is-prize-receiving');
        void winnerRow.offsetWidth;
        winnerRow.classList.add('is-prize-receiving');
        if (rowNext) rowNext.addEventListener('animationend', () => rowNext.classList.remove('is-coin-landing'), { once: true });
        window.ChristmasSFX.playCoinClink(landed - 1, coinsTransferred);
        if (landed === coinsTransferred) {
          window.ChristmasSFX.playCoinBank?.();
          els.duelPrizeLine.classList.remove('is-prize-pulse');
          void els.duelPrizeLine.offsetWidth;
          els.duelPrizeLine.classList.add('is-prize-pulse');
          els.duelPrizeLine.addEventListener('animationend', () => els.duelPrizeLine.classList.remove('is-prize-pulse'), { once: true });
          const winnerNameEl = winner === state.pickA ? els.duelNameA : els.duelNameB;
          winnerNameEl.classList.remove('is-prize-winner-flash');
          void winnerNameEl.offsetWidth;
          winnerNameEl.classList.add('is-prize-winner-flash');
          winnerNameEl.addEventListener('animationend', () => winnerNameEl.classList.remove('is-prize-winner-flash'), { once: true });
        }
      };

      const spawnSparkle = (x, y, size = 5) => {
        const sparkle = document.createElement('i');
        sparkle.className = 'coin-transfer-sparkle';
        sparkle.style.left = `${x}px`;
        sparkle.style.top = `${y}px`;
        sparkle.style.setProperty('--sparkle-size', `${size}px`);
        els.defeatFx.appendChild(sparkle);
        const animation = sparkle.animate([
          { opacity: 0, transform: 'translate(-50%, -50%) scale(.3)' },
          { opacity: 1, offset: 0.25, transform: 'translate(-50%, -50%) scale(1)' },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(.15)' }
        ], { duration: 280, easing: 'ease-out', fill: 'forwards' });
        defeatAnimations.push(animation);
        animation.onfinish = () => sparkle.remove();
      };

      pendingCoinFlights = coinsTransferred;
      let landedCoins = 0;
      let staggerTotal = 0;
      const staggerDelays = Array.from({ length: coinsTransferred }, (_, index) => {
        if (index === 0) return 0;
        staggerTotal += 30 + Math.random() * 4;
        return staggerTotal;
      });
      const maxStagger = Math.min(720, staggerTotal);
      const staggerScale = staggerTotal > maxStagger && staggerTotal > 0 ? maxStagger / staggerTotal : 1;
      const launchTransfer = () => {
        coinTransferTimeouts.clear();
        if (!isRoundOne) {
          const purse = loserHost.querySelector('.coin-purse');
          purse?.classList.add('is-prize-emptying');
          const rosterPurse = rowPurse(loserRow);
          rosterPurse?.classList.add('is-prize-emptying');
          const resetId = window.setTimeout(() => {
            coinTransferTimeouts.delete(resetId);
            updateDuelPrizeDisplays({
              balanceOverrides: new Map([[winner, winnerBefore], [loser, 0]]),
              potOverride: isRoundOne ? ROUND_ONE_WIN_PRIZE : winnerBefore + loserBefore
            });
            replaceRowPurse(loserRow, 0, { className: 'is-no-coins' });
          }, 210);
          coinTransferTimeouts.add(resetId);
        }

        for (let index = 0; index < coinsTransferred; index++) {
          const token = document.createElement('span');
          token.className = `coin-flight-token${isRoundOne ? ' is-shower-coin' : ''}`;
          const sourceCoin = sourceCoins[index];
          const coinRect = sourceCoin?.getBoundingClientRect();
          const fallbackRect = sourceRect || targetRect;
          const startX = isRoundOne
            ? targetPoint.x + (Math.random() - 0.5) * 118
            : ((coinRect?.left ?? fallbackRect.left) - fxBounds.left) + ((coinRect?.width ?? fallbackRect.width) / 2);
          const startY = isRoundOne
            ? targetPoint.y - 118 - Math.random() * 74 - index * 3
            : ((coinRect?.top ?? fallbackRect.top) - fxBounds.top) + ((coinRect?.height ?? fallbackRect.height) / 2);
          const scatterAngle = Math.atan2(startY - target.y, startX - target.x) + (Math.random() - 0.5) * 1.2;
          const scatterDistance = isRoundOne ? 0 : 20 + Math.random() * 30;
          const scatterX = startX + Math.cos(scatterAngle) * scatterDistance;
          const scatterY = startY + Math.sin(scatterAngle) * scatterDistance - 4 - Math.random() * 8;
          const distance = Math.hypot(targetPoint.x - scatterX, targetPoint.y - scatterY);
          const arcHeight = Math.min(170, Math.max(36, distance * (0.17 + Math.random() * 0.17)));
          const controlX = (scatterX + targetPoint.x) / 2 + (Math.random() - 0.5) * Math.min(90, distance * 0.12);
          const controlY = (scatterY + targetPoint.y) / 2 - arcHeight;
          const duration = Math.min(455, 390 + Math.random() * 55 + Math.min(20, distance * 0.012));
          const delay = staggerDelays[index] * staggerScale;
          const faceSpin = 540 + Math.random() * 540;
          const scale = 0.88 + Math.random() * 0.24;
          token.style.left = `${startX}px`;
          token.style.top = `${startY}px`;
          token.style.setProperty('--coin-flight-scale', String(scale));
          els.defeatFx.appendChild(token);
          const keyframes = [
            { opacity: 0, transform: `translate(-50%, -50%) scale(${scale * 0.7}) rotateY(0deg) rotate(0deg)`, offset: 0 },
            { opacity: 1, transform: `translate(-50%, -50%) translate3d(${scatterX - startX}px, ${scatterY - startY}px, 0) scale(${scale}) rotateY(210deg) rotate(150deg)`, offset: 0.16 },
            { opacity: 1, transform: `translate(-50%, -50%) translate3d(${scatterX - startX}px, ${scatterY - startY}px, 0) scale(${scale}) rotateY(290deg) rotate(230deg)`, offset: 0.27, easing: 'cubic-bezier(0.45, 0, 0.8, 0.35)' },
            { opacity: 1, transform: `translate(-50%, -50%) translate3d(${controlX - startX}px, ${controlY - startY}px, 0) scale(${scale}) rotateY(${faceSpin * 0.7}deg) rotate(${faceSpin * 0.55}deg)`, offset: 0.67, easing: 'cubic-bezier(0.68, 0, 0.92, 0.55)' },
            { opacity: 1, transform: `translate(-50%, -50%) translate3d(${targetPoint.x - startX}px, ${targetPoint.y - startY}px, 0) scale(${scale * 0.74}) rotateY(${faceSpin}deg) rotate(${faceSpin}deg)` }
          ];
          const animation = token.animate(keyframes, {
            duration,
            delay,
            easing: 'cubic-bezier(0.2, 0.35, 0.25, 1)',
            fill: 'forwards'
          });
          defeatAnimations.push(animation);
          animation.onfinish = () => {
            token.remove();
            landedCoins += 1;
            pendingCoinFlights = Math.max(0, pendingCoinFlights - 1);
            playLanding(landedCoins);
            if (pendingCoinFlights === 0) coinTransferGraceUntil = performance.now() + 280;
            if (pendingCoinFlights > 0 && index % 2 === 0) {
              const sparkX = startX + (targetPoint.x - startX) * 0.56 + (Math.random() - 0.5) * 12;
              const sparkY = startY + (targetPoint.y - startY) * 0.56 - 16 - Math.random() * 20;
              spawnSparkle(sparkX, sparkY, 4 + Math.random() * 4);
            }
          };
          [0.36, 0.68].forEach((progress, sparkleIndex) => {
            const inverse = 1 - progress;
            const sparkleX = inverse * inverse * scatterX + 2 * inverse * progress * controlX + progress * progress * targetPoint.x;
            const sparkleY = inverse * inverse * scatterY + 2 * inverse * progress * controlY + progress * progress * targetPoint.y;
            const sparkleTimer = window.setTimeout(() => {
              coinTransferTimeouts.delete(sparkleTimer);
              spawnSparkle(sparkleX + (Math.random() - 0.5) * 10, sparkleY + (Math.random() - 0.5) * 10, 4 + Math.random() * 3 + sparkleIndex);
            }, delay + Math.round(duration * progress));
            coinTransferTimeouts.add(sparkleTimer);
          });
        }
      };

      if (reducedMotion) {
        pendingCoinFlights = 0;
        updateDuelPrizeDisplays();
        replaceRowPurse(winnerRow, winnerFinal, { newCoins: coinsTransferred });
        replaceRowPurse(loserRow, loserFinal, { className: 'is-no-coins' });
        window.ChristmasSFX.playCoinBank?.();
        return;
      }
      const launchId = window.setTimeout(() => {
        coinTransferTimeouts.delete(launchId);
        launchTransfer();
      }, transferDelay);
      coinTransferTimeouts.add(launchId);
    };

    if (reducedMotion) {
      loserName.classList.add('is-defeat-fading');
      loserRow.classList.add('is-defeat-fading');
      activeDefeatName = loserName;
      updateDuelPrizeDisplays();
      if (coinsTransferred > 0) window.ChristmasSFX.playCoinBank?.();
      defeatAnimationTimeout = window.setTimeout(finish, 240);
      return;
    }

    const winnerPop = document.createElement('span');
    winnerPop.className = 'defeat-winner-pop';
    winnerPop.textContent = `${winner} WINS!`;
    winnerPop.style.left = `${start.x}px`;
    winnerPop.style.top = `${Math.max(12, start.y - 58)}px`;
    els.defeatFx.appendChild(winnerPop);

    const reticle = document.createElement('span');
    reticle.className = 'defeat-reticle';
    reticle.style.left = `${target.x}px`;
    reticle.style.top = `${target.y}px`;
    els.defeatFx.appendChild(reticle);

    const createPuff = (x, y, livePuffs) => {
      if (livePuffs.size >= 120) return;
      const puff = document.createElement('span');
      const size = 14 + Math.random() * 13;
      puff.className = 'defeat-smoke-puff';
      puff.style.left = `${x}px`;
      puff.style.top = `${y}px`;
      puff.style.width = `${size}px`;
      puff.style.height = `${size}px`;
      puff.style.setProperty('--puff-drift-x', `${(Math.random() - 0.5) * 32}px`);
      puff.style.setProperty('--puff-drift-y', `${-26 - Math.random() * 42}px`);
      puff.addEventListener('animationend', () => {
        livePuffs.delete(puff);
        puff.remove();
      }, { once: true });
      livePuffs.add(puff);
      els.defeatFx.appendChild(puff);
    };

    const launchMissile = () => {
      reticle.remove();
      const missile = document.createElement('span');
      missile.className = 'defeat-missile';
      missile.style.left = `${start.x - 50}px`;
      missile.style.top = `${start.y - 20}px`;
      ['trail', 'flame', 'fin-top', 'fin-bottom', 'body', 'band', 'window', 'nose'].forEach((part) => {
        const element = document.createElement('span');
        element.className = `defeat-missile-${part}`;
        missile.appendChild(element);
      });
      els.defeatFx.appendChild(missile);

      const distanceX = target.x - start.x;
      const distanceY = target.y - start.y;
      const distance = Math.hypot(distanceX, distanceY) || 1;
      let normalX = -distanceY / distance;
      let normalY = distanceX / distance;
      if (normalY > 0) {
        normalX *= -1;
        normalY *= -1;
      }
      const arcHeight = Math.min(190, Math.max(42, distance * 0.27));
      const control = {
        x: (start.x + target.x) / 2 + normalX * arcHeight,
        y: (start.y + target.y) / 2 + normalY * arcHeight
      };
      const livePuffs = new Set();
      let flightStart = null;
      let lastPuffAt = 0;
      const flightDuration = 1080;
      const missileWidth = 100;
      const missileHeight = 40;

      const impact = () => {
        missile.remove();
        activeDefeatName = loserName;
        loserName.classList.add('is-defeat-shattering');
        loserRow.classList.add('is-defeat-shattering');

        const rowBounds = loserRow.getBoundingClientRect();
        const nameBounds = loserName.getBoundingClientRect();
        const rowShatter = document.createElement('div');
        rowShatter.className = 'defeat-shatter';
        rowShatter.style.left = `${rowBounds.left - fxBounds.left}px`;
        rowShatter.style.top = `${rowBounds.top - fxBounds.top}px`;
        rowShatter.style.width = `${rowBounds.width}px`;
        rowShatter.style.height = `${rowBounds.height}px`;
        const nameShatter = document.createElement('div');
        nameShatter.className = 'defeat-name-shatter';
        nameShatter.style.left = `${nameBounds.left - fxBounds.left}px`;
        nameShatter.style.top = `${nameBounds.top - fxBounds.top}px`;
        nameShatter.style.width = `${nameBounds.width}px`;
        nameShatter.style.height = `${nameBounds.height}px`;

        const gridPoints = (columns, rows) => Array.from({ length: rows + 1 }, (_, row) =>
          Array.from({ length: columns + 1 }, (_, column) => ({
            x: Math.max(0, Math.min(100, column / columns * 100 + (column === 0 || column === columns ? 0 : (Math.random() - 0.5) * 9))),
            y: Math.max(0, Math.min(100, row / rows * 100 + (row === 0 || row === rows ? 0 : (Math.random() - 0.5) * 9)))
          }))
        );
        const cellPolygon = (points, column, row) => {
          const vertices = [points[row][column], points[row][column + 1], points[row + 1][column + 1], points[row + 1][column]];
          return `polygon(${vertices.map(({ x, y }) => `${x}% ${y}%`).join(', ')})`;
        };
        const animateShard = (element, originX, originY, width, height, duration = 1320) => {
          const dx = originX - target.x;
          const dy = originY - target.y;
          const length = Math.hypot(dx, dy) || 1;
          const speed = 70 + Math.random() * 150;
          const vx = dx / length * speed + (Math.random() - 0.5) * 70;
          const vy = dy / length * speed - 55 - Math.random() * 85;
          const gravity = 90 + Math.random() * 150;
          const spin = (Math.random() - 0.5) * 560;
          const animation = element.animate([
            { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg)', filter: 'brightness(2) sepia(.7) saturate(2.2)' },
            { opacity: 1, offset: 0.24, transform: `translate3d(${vx * 0.3}px, ${vy * 0.3}px, 0) rotate(${spin * 0.3}deg)`, filter: 'brightness(1.65) sepia(.6) saturate(1.8)' },
            { opacity: 0.82, offset: 0.66, transform: `translate3d(${vx * 0.72}px, ${vy * 0.72 + gravity * 0.24}px, 0) rotate(${spin * 0.72}deg)`, filter: 'brightness(1.1) sepia(.25) saturate(1.2)' },
            { opacity: 0, transform: `translate3d(${vx}px, ${vy + gravity}px, 0) rotate(${spin}deg)`, filter: 'brightness(.68) sepia(.08) saturate(.7)' }
          ], { duration, easing: 'linear', fill: 'forwards' });
          defeatAnimations.push(animation);
          animation.onfinish = () => element.remove();
        };

        const rowGrid = gridPoints(5, 4);
        const nameGrid = gridPoints(5, 4);
        for (let row = 0; row < 4; row++) {
          for (let column = 0; column < 5; column++) {
            const cell = rowGrid[row][column];
            const cellNext = rowGrid[row + 1][column + 1];
            const shard = loserRow.cloneNode(true);
            shard.classList.remove('is-eliminated', 'is-defeat-pending', 'is-defeat-shattering', 'is-defeat-struck', 'is-defeat-fading');
            shard.classList.add('defeat-row-shard');
            shard.removeAttribute('data-player-name');
            shard.removeAttribute('data-index');
            shard.setAttribute('aria-hidden', 'true');
            shard.style.clipPath = cellPolygon(rowGrid, column, row);
            rowShatter.appendChild(shard);
            const originX = rowBounds.left - fxBounds.left + (cell.x + cellNext.x) / 2 / 100 * rowBounds.width;
            const originY = rowBounds.top - fxBounds.top + (cell.y + cellNext.y) / 2 / 100 * rowBounds.height;
            animateShard(shard, originX, originY, rowBounds.width, rowBounds.height);

            const nameCell = nameGrid[row][column];
            const nameCellNext = nameGrid[row + 1][column + 1];
            const nameShard = document.createElement('span');
            nameShard.className = 'defeat-name-shard';
            nameShard.textContent = loser;
            nameShard.setAttribute('aria-hidden', 'true');
            nameShard.style.clipPath = cellPolygon(nameGrid, column, row);
            nameShard.style.font = window.getComputedStyle(loserName).font;
            nameShard.style.color = window.getComputedStyle(loserName).color;
            nameShatter.appendChild(nameShard);
            const nameOriginX = nameBounds.left - fxBounds.left + (nameCell.x + nameCellNext.x) / 2 / 100 * nameBounds.width;
            const nameOriginY = nameBounds.top - fxBounds.top + (nameCell.y + nameCellNext.y) / 2 / 100 * nameBounds.height;
            animateShard(nameShard, nameOriginX, nameOriginY, nameBounds.width, nameBounds.height, 1250);
          }
        }

        const flash = document.createElement('span');
        flash.className = 'defeat-flash';
        const fireball = document.createElement('span');
        fireball.className = 'defeat-impact';
        fireball.style.left = `${target.x}px`;
        fireball.style.top = `${target.y}px`;
        const shockwave = document.createElement('span');
        shockwave.className = 'defeat-shockwave';
        shockwave.style.left = `${target.x}px`;
        shockwave.style.top = `${target.y}px`;
        const impactSmoke = document.createElement('span');
        impactSmoke.className = 'defeat-impact-smoke';
        impactSmoke.style.left = `${target.x}px`;
        impactSmoke.style.top = `${target.y}px`;
        els.defeatFx.append(rowShatter, nameShatter, flash, fireball, shockwave, impactSmoke);
        els.duelModal.classList.add('is-defeat-shaking');
        animatePrizeTransfer();

        const launchDebris = (count, className) => {
          for (let index = 0; index < count; index++) {
            const particle = document.createElement('i');
            particle.className = `defeat-particle ${className}`;
            particle.style.left = `${target.x}px`;
            particle.style.top = `${target.y}px`;
            const angle = Math.random() * Math.PI * 2;
            const speed = (className === 'is-spark' ? 110 : 65) + Math.random() * (className === 'is-spark' ? 250 : 170);
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed - 55;
            const gravity = 150 + Math.random() * 220;
            const spin = (Math.random() - 0.5) * 900;
            const duration = 520 + Math.random() * 480;
            const particleAnimation = particle.animate([
              { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg)' },
              { opacity: 0.92, offset: 0.3, transform: `translate3d(${vx * 0.3}px, ${vy * 0.3}px, 0) rotate(${spin * 0.3}deg)` },
              { opacity: 0.55, offset: 0.66, transform: `translate3d(${vx * 0.66}px, ${vy * 0.66 + gravity * 0.22}px, 0) rotate(${spin * 0.66}deg)` },
              { opacity: 0, transform: `translate3d(${vx}px, ${vy + gravity}px, 0) rotate(${spin}deg)` }
            ], { duration, easing: 'linear', fill: 'forwards' });
            particleAnimation.onfinish = () => particle.remove();
            defeatAnimations.push(particleAnimation);
            els.defeatFx.appendChild(particle);
          }
        };
        launchDebris(28, 'is-spark');
        launchDebris(14, 'is-debris');
        window.ChristmasSFX.playClashImpact();
        window.ChristmasSFX.playDefeatBoom?.();

        defeatAnimationTimeout = window.setTimeout(finish, 1500);
      };

      const drawFlight = (now) => {
        if (flightStart === null) flightStart = now;
        const linearProgress = Math.min(1, (now - flightStart) / flightDuration);
        const t = linearProgress * linearProgress;
        const inverse = 1 - t;
        const x = inverse * inverse * start.x + 2 * inverse * t * control.x + t * t * target.x;
        const y = inverse * inverse * start.y + 2 * inverse * t * control.y + t * t * target.y;
        const tangentX = 2 * inverse * (control.x - start.x) + 2 * t * (target.x - control.x);
        const tangentY = 2 * inverse * (control.y - start.y) + 2 * t * (target.y - control.y);
        const angle = Math.atan2(tangentY, tangentX);
        missile.style.left = `${x - missileWidth / 2}px`;
        missile.style.top = `${y - missileHeight / 2}px`;
        missile.style.transform = `rotate(${angle}rad)`;
        if (now - lastPuffAt > 18 && linearProgress < 1) {
          const tailX = x - Math.cos(angle) * 42;
          const tailY = y - Math.sin(angle) * 42;
          createPuff(tailX, tailY, livePuffs);
          lastPuffAt = now;
        }
        if (linearProgress < 1) {
          defeatAnimationFrame = window.requestAnimationFrame(drawFlight);
        } else {
          defeatAnimationFrame = null;
          impact();
        }
      };

      defeatAnimationFrame = window.requestAnimationFrame(drawFlight);
    };

    defeatAnimationTimeout = window.setTimeout(launchMissile, 1550);
  }

  function recordMatch(winner, loser) {
    window.ChristmasSFX.stopDuelMusic();
    const winnerPrize = state.playerPrizes.get(winner) || 0;
    const loserPrize = state.playerPrizes.get(loser) || 0;
    state.playerPrizes.set(
      winner,
      state.round === 1 ? winnerPrize + ROUND_ONE_WIN_PRIZE : winnerPrize + loserPrize
    );
    state.playerPrizes.set(loser, 0);
    state.eliminatedPlayers.push(loser);
    state.advancingPlayers.push(winner);
    state.roundPlayers = state.roundPlayers.filter((player) => player !== winner && player !== loser);
    setDuelContinueVisible(false);

    if (state.roundPlayers.length === 1) {
      state.advancingPlayers.push(state.roundPlayers[0]);
      state.roundPlayers = [];
    }

    if (state.roundPlayers.length === 0) {
      if (state.advancingPlayers.length === 1) {
        [state.champion] = state.advancingPlayers;
        state.playerPrizes.set(state.champion, CHAMPION_BASE_PRIZE);
        state.phase = 'champion';
        els.btnCloseDuel.querySelector('.btn-label').textContent = 'Choose Prize →';
      } else {
        state.phase = 'round-complete';
        els.btnCloseDuel.querySelector('.btn-label').textContent =
          `Continue to Round ${state.round + 1} →`;
      }
    } else {
      state.phase = 'resolved';
      els.btnCloseDuel.querySelector('.btn-label').textContent = 'Continue Tournament →';
    }
    syncWheel();
    renderSharedLot(false);
    animateLoserDefeat(winner, loser);
  }

  function judgeAnswer(correct) {
    if (state.duelLocked || !state.buzzedPlayer) return;
    clearInterval(state.timerId);
    state.timerId = null;
    state.timerStarted = false;
    els.answerJudge.hidden = true;
    els.answerChoices.hidden = true;
    els.timerCircle.classList.remove('is-warning', 'is-urgent');
    els.timerCircle.closest('.duel-timer-box').classList.remove('is-heartbeat');
    els.duelModal.classList.remove('is-timer-warning', 'is-timer-urgent');
    els.duelOverlay.classList.remove('is-timer-urgent');
    if (correct) {
      const scorer = state.buzzedPlayer;
      if (scorer === state.pickA) state.seriesScoreA += 1;
      else state.seriesScoreB += 1;
      updateSeriesScore();
      window.ChristmasSFX.playCorrect();
      if (state.seriesScoreA >= seriesWinTarget() || state.seriesScoreB >= seriesWinTarget()) {
        state.duelLocked = true;
        const winner = state.seriesScoreA > state.seriesScoreB ? state.pickA : state.pickB;
        const loser = winner === state.pickA ? state.pickB : state.pickA;
        els.duelFeedback.hidden = false;
        els.feedbackMsg.textContent =
          `${winner} wins the series ${state.seriesScoreA}–${state.seriesScoreB}.`;
        recordMatch(winner, loser);
      } else {
        state.phase = 'series-question-complete';
        els.duelFeedback.hidden = false;
        els.feedbackMsg.textContent =
          `${scorer} scores. Series score: ${state.seriesScoreA}–${state.seriesScoreB}.`;
        els.btnCloseDuel.querySelector('.btn-label').textContent = 'Next Question →';
        setDuelContinueVisible(true);
      }
      return;
    }

    const failedPlayer = state.buzzedPlayer;
    pauseThenHandOffAfterFailure(failedPlayer);
  }

  async function rerollAfterBothFailed() {
    clearInterval(state.timerId);
    state.timerId = null;
    window.ChristmasSFX.stopDuelMusic();
    state.phase = 'matchup';
    state.activeQuestion = null;
    state.failedPlayers = new Set();
    state.buzzedPlayer = null;
    state.timerStarted = false;
    els.duelFeedback.hidden = false;
    els.feedbackMsg.textContent = 'Both players failed. Drawing a new question.';
    els.verbalAnswerNote.textContent = 'Both players failed. Shuffling to a new question.';
    await wait(300);
    openCategoryReveal({ followUp: true });
  }

  function startDuelTimer(seconds) {
    clearInterval(state.timerId);
    state.timeLeft = seconds;
    const circumference = 213.63;
    const timerBox = els.timerCircle.closest('.duel-timer-box');
    const updateVisual = () => {
      els.timerSeconds.textContent = state.timeLeft;
      const offset = circumference * (1 - state.timeLeft / seconds);
      els.timerCircle.style.strokeDashoffset = String(offset);
      els.timerCircle.classList.toggle('is-warning', state.timeLeft <= 3 && state.timeLeft > 2);
      els.timerCircle.classList.toggle('is-urgent', state.timeLeft <= 2);
      timerBox.classList.toggle('is-heartbeat', state.timeLeft <= 3 && state.timeLeft > 0);
      els.duelModal.classList.toggle('is-timer-warning', state.timeLeft <= 3 && state.timeLeft > 2);
      els.duelModal.classList.toggle('is-timer-urgent', state.timeLeft <= 2);
      els.duelOverlay.classList.toggle('is-timer-urgent', state.timeLeft <= 2);
    };
    updateVisual();
    window.ChristmasSFX.playTimerBeep(seconds);
    state.timerId = setInterval(() => {
      state.timeLeft -= 1;
      updateVisual();
      if (state.timeLeft > 0 && state.timeLeft <= 5) window.ChristmasSFX.playTimerBeep(state.timeLeft);
      if (state.timeLeft <= 0) {
        clearInterval(state.timerId);
        timerBox.classList.remove('is-heartbeat');
        const failedPlayer = state.buzzedPlayer ||
          [state.pickA, state.pickB].find((player) => !state.failedPlayers.has(player));
        if (failedPlayer) pauseThenHandOffAfterFailure(failedPlayer, true);
        else rerollAfterBothFailed();
      }
    }, 1000);
  }

  function closeDuelModal() {
    clearInterval(state.timerId);
    clearDefeatAnimation();
    window.ChristmasSFX.stopDuelMusic();
    state.timerStarted = false;
    setDuelContinueVisible(false);
    const completedPhase = state.phase;
    if (completedPhase === 'series-question-complete') {
      state.phase = 'matchup';
      state.activeQuestion = null;
      state.buzzedPlayer = null;
      els.btnCloseDuel.querySelector('.btn-label').textContent = 'Continue Tournament →';
      openCategoryReveal({ followUp: true });
      return;
    }

    els.duelOverlay.hidden = true;
    state.pickA = null;
    state.pickB = null;
    state.activeQuestion = null;
    state.drawnCategory = null;
    els.btnCloseDuel.querySelector('.btn-label').textContent = 'Continue Tournament →';

    if (completedPhase === 'round-complete') {
      state.roundPlayers = shuffleArray(state.advancingPlayers);
      state.advancingPlayers = [];
      state.round += 1;
      state.isFinalRound = state.roundPlayers.length === 2;
      state.phase = 'ready';
    } else if (completedPhase === 'champion') {
      state.roundPlayers = [];
      state.advancingPlayers = [];
      state.phase = 'champion';
    } else {
      state.phase = 'ready';
    }

    resetSelectionBanners();
    syncWheel();
    renderSharedLot(false);
    if (completedPhase === 'champion') openChampionChoice();
  }

  function openChampionChoice() {
    if (!state.champion || state.championPrizeDecision) return;
    const prizeAmount = state.playerPrizes.get(state.champion) || 0;
    const prize = formatPrize(prizeAmount);
    els.championChoiceName.textContent = state.champion;
    els.championChoiceBalance.textContent = formatPrize(0);
    renderCoinPurse(els.championChoiceStack, state.champion, state.playerPrizes.get(state.champion) || 0);
    els.btnKeepPrize.textContent = `KEEP ${prize}`;
    els.btnRiskPrize.querySelector('.btn-label').textContent = 'RISK IT +₱9,000';
    els.btnKeepPrize.disabled = false;
    els.btnRiskPrize.disabled = false;
    void showChampionCrowning().then(() => {
      if (state.phase !== 'champion' || state.championPrizeDecision) return;
      els.championChoiceOverlay.hidden = false;
      void animateChampionCounter(els.championChoiceBalance, 0, prizeAmount, 1300);
      els.btnKeepPrize.focus();
    });
  }

  async function keepChampionPrize() {
    if (!state.champion || state.phase !== 'champion') return;
    state.championPrizeDecision = 'kept';
    els.btnKeepPrize.disabled = true;
    els.btnRiskPrize.disabled = true;
    els.championChoiceStack.querySelector('.coin-purse')?.classList.add('is-prize-kept');
    renderSharedLot(false);
    lotRowsByName.get(state.champion)?.querySelector('.coin-purse')?.classList.add('is-prize-kept');
    const card = els.championChoiceOverlay.querySelector('.champion-prize-card');
    const reducedMotion = prefersReducedChampionMotion();
    const prize = state.playerPrizes.get(state.champion) || 0;
    els.championChoiceBalance.textContent = formatPrize(0);
    await animateChampionCounter(els.championChoiceBalance, 0, prize, 900);
    window.ChristmasSFX.playChampionKeep();
    const keepGlow = card.animate([
      { boxShadow: '0 34px 96px rgba(0, 0, 0, 0.82), 0 0 10px rgba(228, 184, 92, 0.18)' },
      { boxShadow: '0 34px 96px rgba(0, 0, 0, 0.82), 0 0 42px rgba(255, 220, 126, 0.62)' },
      { boxShadow: '0 34px 96px rgba(0, 0, 0, 0.82), 0 0 18px rgba(228, 184, 92, 0.3)' }
    ], { duration: reducedMotion ? 90 : 620, easing: 'ease-in-out' });
    keepGlow.onfinish = () => {
      els.championChoiceOverlay.hidden = true;
      void showChampionFinale('SMART MOVE!');
    };
  }

  async function startChampionRisk() {
    if (!state.champion || state.phase !== 'champion') return;
    const challengeStage = finalQuestionStage();
    let availablePrompts = CHAMPION_RISK_PROMPTS.filter((prompt) => !usedChampionRiskPromptIds.has(prompt.id));
    if (!availablePrompts.length) {
      usedChampionRiskPromptIds.clear();
      availablePrompts = CHAMPION_RISK_PROMPTS;
    }
    state.championRiskQuestion = randomItem(availablePrompts);
    usedChampionRiskPromptIds.add(state.championRiskQuestion.id);
    state.phase = 'champion-risk';
    state.championRiskTimeLeft = 5;
    els.btnKeepPrize.disabled = true;
    els.btnRiskPrize.disabled = true;
    els.championSuspense.hidden = false;
    window.ChristmasSFX.playChampionSuspense();
    await wait(prefersReducedChampionMotion() ? 80 : 850);
    els.championSuspense.hidden = true;
    els.championChoiceOverlay.hidden = true;
    els.championRiskBalance.textContent = formatPrize(state.playerPrizes.get(state.champion) || 0);
    renderCoinPurse(els.championRiskStack, state.champion, state.playerPrizes.get(state.champion) || 0);
    const riskCategory = state.championRiskQuestion.category;
    const riskPresentation = categoryPresentation(riskCategory);
    els.championRiskCategory.dataset.categoryTheme = riskPresentation.theme;
    const challengeLabel = challengeStage === 5 ? 'IMPOSSIBLE CHALLENGE' : 'FINAL CHALLENGE';
    els.championRiskCategory.innerHTML = `${challengeLabel} · <span class="category-icon" aria-hidden="true">${riskPresentation.icon}</span> ${escapeHtml(riskCategory.toUpperCase())}`;
    els.championRiskQuestionText.textContent = '';
    els.championRiskExpectedAnswerText.textContent = state.championRiskQuestion.answer;
    els.championRiskExpectedAnswer.hidden = true;
    els.championRiskTimerSeconds.textContent = '5';
    els.championRiskTimerCircle.style.strokeDashoffset = '0';
    els.championRiskTimerCircle.classList.remove('is-warning', 'is-urgent');
    els.championRiskTimerBox.classList.remove('is-heartbeat');
    els.championRiskCard.classList.remove('is-timer-warning', 'is-timer-urgent');
    els.championRiskCard.classList.remove('is-result-win', 'is-result-loss');
    els.championRiskOverlay.classList.remove('is-timer-urgent', 'is-result-win', 'is-result-loss');
    els.championRiskNote.textContent = 'Answer aloud. The host will judge your answer.';
    els.btnStartChampionRiskTimer.hidden = false;
    els.championRiskJudgement.hidden = true;
    els.championRiskFeedback.hidden = true;
    els.championRiskOverlay.hidden = false;
    els.championRiskCard.classList.add('is-risk-reveal');
    window.setTimeout(() => els.championRiskCard.classList.remove('is-risk-reveal'), 700);
    await revealChampionQuestion(state.championRiskQuestion.question);
    els.btnStartChampionRiskTimer.focus();
  }

  async function animateChampionPrizeResult(previousAmount, updatedAmount, correct) {
    const player = state.champion;
    const reducedMotion = prefersReducedChampionMotion();
    els.championChoiceBalance.textContent = formatPrize(previousAmount);
    els.championRiskBalance.textContent = formatPrize(previousAmount);
    renderCoinPurse(els.championChoiceStack, player, updatedAmount);
    const currentPurse = els.championRiskStack.querySelector('.coin-purse');

    if (correct) {
      const purse = renderCoinPurse(els.championRiskStack, player, updatedAmount, {
        newCoins: Math.floor(CHAMPION_RISK_BONUS / 500),
        className: 'is-prize-win'
      });
      const newCoins = [...purse.querySelectorAll('.coin-disc.is-new-coin')];
      if (!reducedMotion && newCoins.length) {
        await Promise.all(newCoins.map((coin) => new Promise((resolve) => {
          coin.addEventListener('animationend', resolve, { once: true });
        })));
      }
    } else {
      const coins = [...(currentPurse?.querySelectorAll('.coin-disc') || [])];
      const remainingCount = Math.floor(updatedAmount / 500);
      const previousCount = Math.floor(previousAmount / 500);
      const lossCount = Math.max(0, previousCount - remainingCount);
      const lostCoins = lossCount ? coins.slice(-lossCount) : [];
      if (!reducedMotion && lostCoins.length) {
        await Promise.all(lostCoins.map((coin, index) => {
          const animation = coin.animate([
            { opacity: 1, transform: 'translate3d(0, 0, 0) rotate(0deg)' },
            { opacity: 0.9, offset: 0.25, transform: `translate3d(${8 + index * 2}px, -12px, 0) rotate(18deg)` },
            { opacity: 0, transform: `translate3d(${40 + index * 3}px, 46px, 0) rotate(72deg)` }
          ], { duration: 520, delay: index * 18, easing: 'ease-in', fill: 'forwards' });
          return animation.finished.catch(() => {});
        }));
      }
      renderCoinPurse(els.championRiskStack, player, updatedAmount, { className: 'is-prize-loss-glow' });
    }

    await Promise.all([
      animateChampionCounter(els.championRiskBalance, previousAmount, updatedAmount, 1100),
      animateChampionCounter(els.championChoiceBalance, previousAmount, updatedAmount, 1100)
    ]);
    els.btnFinishChampionRisk.hidden = false;
  }

  async function resolveChampionRisk(correct, timedOut = false) {
    if (state.phase !== 'champion-risk' || !state.champion) return;
    clearInterval(state.championRiskTimerId);
    state.championRiskTimerId = null;
    state.phase = 'champion-risk-resolving';
    if (correct) window.ChristmasSFX.playChampionWin();
    else {
      window.ChristmasSFX.playChampionLose();
      await wait(2000);
    }
    if (state.phase !== 'champion-risk-resolving') return;
    state.phase = 'champion';

    const currentPrize = state.playerPrizes.get(state.champion) || 0;
    const updatedPrize = correct
      ? currentPrize + CHAMPION_RISK_BONUS
      : Math.floor(currentPrize / 2);
    state.playerPrizes.set(state.champion, updatedPrize);
    state.championPrizeDecision = correct ? 'risk-won' : 'risk-lost';
    els.championRiskTimerBox.classList.remove('is-heartbeat');
    els.championRiskCard.classList.remove('is-timer-warning', 'is-timer-urgent');
    els.championRiskTimerSeconds.textContent = correct ? '✓' : timedOut ? '0' : '×';
    els.championRiskTimerCircle.style.strokeDashoffset = '213.63';
    els.championRiskExpectedAnswer.hidden = true;
    els.championRiskNote.textContent = correct
      ? 'The host marked the answer correct.'
      : timedOut
        ? 'Time expired. The host can claim the result.'
        : 'The host marked the answer incorrect.';
    els.championRiskJudgement.hidden = true;
    els.championRiskFeedback.hidden = false;
    els.championRiskFeedbackText.textContent = correct
      ? `LEGENDARY! Correct — you win ₱9,000 more. Your prize is now ${formatPrize(updatedPrize)}.`
      : `Oof! ${timedOut ? 'Time is up' : 'Incorrect'} — your prize is now half: ${formatPrize(updatedPrize)}.`;
    els.btnFinishChampionRisk.querySelector('.btn-label').textContent =
      `Claim ${formatPrize(updatedPrize)}`;
    els.btnFinishChampionRisk.hidden = true;
    els.championRiskOverlay.classList.remove('is-timer-urgent');
    els.championRiskOverlay.classList.toggle('is-result-win', correct);
    els.championRiskOverlay.classList.toggle('is-result-loss', !correct);
    els.championRiskCard.classList.toggle('is-result-win', correct);
    els.championRiskCard.classList.toggle('is-result-loss', !correct);
    createChampionBurst(els.championResultParticles, correct ? 34 : 12, 2100);
    if (correct) createChampionCoinRain(els.championResultParticles);
    renderSharedLot(false);
    await animateChampionPrizeResult(currentPrize, updatedPrize, correct);
    els.btnFinishChampionRisk.focus();
  }

  function startChampionRiskTimer() {
    if (state.phase !== 'champion-risk' || state.championRiskTimerId !== null) return;
    window.ChristmasSFX.unlockPlayback();
    els.btnStartChampionRiskTimer.hidden = true;
    els.championRiskJudgement.hidden = false;
    els.championRiskExpectedAnswer.hidden = false;
    els.championRiskNote.textContent = 'Time is running. The champion is answering aloud.';
    window.ChristmasSFX.playTimerBeep(state.championRiskTimeLeft);
    state.championRiskTimerId = window.setInterval(() => {
      state.championRiskTimeLeft -= 1;
      const timeLeft = state.championRiskTimeLeft;
      els.championRiskTimerSeconds.textContent = String(timeLeft);
      els.championRiskTimerCircle.style.strokeDashoffset =
        String(213.63 * (1 - timeLeft / 5));
      els.championRiskTimerCircle.classList.toggle('is-warning', timeLeft <= 3 && timeLeft > 2);
      els.championRiskTimerCircle.classList.toggle('is-urgent', timeLeft <= 2);
      els.championRiskTimerBox.classList.toggle('is-heartbeat', timeLeft <= 3 && timeLeft > 0);
      els.championRiskCard.classList.toggle('is-timer-warning', timeLeft <= 3 && timeLeft > 2);
      els.championRiskCard.classList.toggle('is-timer-urgent', timeLeft <= 2);
      els.championRiskOverlay.classList.toggle('is-timer-urgent', timeLeft <= 2);
      if (timeLeft > 0) window.ChristmasSFX.playTimerBeep(timeLeft);
      if (timeLeft <= 0) resolveChampionRisk(false, true);
    }, 1000);
  }

  function finishChampionRisk() {
    if (state.phase !== 'champion') return;
    els.championRiskOverlay.hidden = true;
    void showChampionFinale(state.championPrizeDecision === 'risk-won' ? 'LEGENDARY!' : 'BRAVE GAMBLE');
  }

  function finishChampionFinale() {
    els.championFinale.hidden = true;
  }

  function openLotModal() {
    els.lotTextarea.value = state.allPlayers.join('\n');
    els.lotModal.hidden = false;
  }

  function applyLotChanges() {
    const raw = els.lotTextarea.value
      .split(/[\n,]+/)
      .map((name) => name.trim())
      .filter(Boolean);
    const uniqueNames = [...new Map(raw.map((name) => [name.toLocaleLowerCase(), name])).values()];
    if (uniqueNames.length !== playerCount) {
      alert(`Please enter exactly ${playerCount} different players to start the tournament.`);
      return;
    }

    state.allPlayers = uniqueNames;
    state.roundPlayers = [...uniqueNames];
    state.advancingPlayers = [];
    state.eliminatedPlayers = [];
    state.playerPrizes = new Map(uniqueNames.map((name) => [name, STARTING_PLAYER_PRIZE]));
    lastRenderedPrizeBalances = new Map(uniqueNames.map((name) => [name, STARTING_PLAYER_PRIZE]));
    state.champion = null;
    state.championPrizeDecision = null;
    state.round = 1;
    state.isFinalRound = uniqueNames.length === 2;
    state.seriesScoreA = 0;
    state.seriesScoreB = 0;
    state.pickA = null;
    state.pickB = null;
    state.phase = 'ready';
    resetSelectionBanners();
    syncWheel();
    renderSharedLot(true);
    els.lotModal.hidden = true;
    window.ChristmasSFX.playChime();
  }

  function shuffleCurrentRound() {
    if (state.phase !== 'ready') return;
    state.roundPlayers = shuffleArray(state.roundPlayers);
    state.allPlayers = shuffleArray(state.allPlayers);
    syncWheel();
    renderSharedLot(true);
    window.ChristmasSFX.playChime();
  }

  const openAdminSettings = () => { window.location.href = '../admin/index.html'; };
  els.btnManageLot.addEventListener('click', openAdminSettings);
  els.btnEditLotInline.addEventListener('click', openAdminSettings);
  els.btnCloseLotModal.addEventListener('click', () => { els.lotModal.hidden = true; });
  els.btnResetDemoLot.addEventListener('click', () => {
    els.lotTextarea.value = DEFAULT_LOT.join('\n');
  });
  els.btnApplyLot.addEventListener('click', applyLotChanges);

  els.btnSoundToggle.addEventListener('click', () => {
    const enabled = !window.ChristmasSFX.isEnabled();
    window.ChristmasSFX.setEnabled(enabled);
    els.btnSoundToggle.setAttribute('aria-pressed', String(enabled));
    els.soundIcon.innerHTML = enabled
      ? '<svg class="hud-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 5L6 9H3v6h3l5 4V5z" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke-linecap="round"/></svg>'
      : '<svg class="hud-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 5L6 9H3v6h3l5 4V5z" stroke-linejoin="round"/><path d="M22 9l-6 6M16 9l6 6" stroke-linecap="round"/></svg>';
    els.soundLabel.textContent = enabled ? 'Audio On' : 'Muted';
  });

  if (els.btnSpinMatchup) els.btnSpinMatchup.addEventListener('click', spinMatchup);
  if (els.btnShufflePlayers) els.btnShufflePlayers.addEventListener('click', shuffleCurrentRound);
  els.btnToggleRoster.addEventListener('click', () => {
    const isExpanded = els.btnToggleRoster.getAttribute('aria-expanded') === 'true';
    els.btnToggleRoster.setAttribute('aria-expanded', String(!isExpanded));
    els.rosterToggleLabel.textContent = isExpanded ? 'Show player lot' : 'Hide player lot';
    syncArenaRosterVisibility();
  });
  window.addEventListener('resize', syncArenaRosterVisibility);
  els.btnBuzzA.addEventListener('click', () => selectBuzzer(state.pickA));
  els.btnBuzzB.addEventListener('click', () => selectBuzzer(state.pickB));
  els.btnJudgeCorrect.addEventListener('click', () => judgeAnswer(true));
  els.btnJudgeIncorrect.addEventListener('click', () => judgeAnswer(false));
  els.btnCloseDuel.addEventListener('click', closeDuelModal);
  els.btnKeepPrize.addEventListener('click', keepChampionPrize);
  els.btnRiskPrize.addEventListener('click', startChampionRisk);
  els.btnStartChampionRiskTimer.addEventListener('click', startChampionRiskTimer);
  els.btnChampionRiskCorrect.addEventListener('click', () => resolveChampionRisk(true));
  els.btnChampionRiskIncorrect.addEventListener('click', () => resolveChampionRisk(false));
  els.btnFinishChampionRisk.addEventListener('click', finishChampionRisk);
  els.btnFinishChampionFinale.addEventListener('click', finishChampionFinale);

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      openAdminSettings();
      return;
    }
    if (event.key === 'F11') {
      return;
    }
    if (event.key === 'Escape' && document.fullscreenElement) {
      event.preventDefault();
      document.exitFullscreen();
      return;
    }
    if (event.code === 'Space' && !event.repeat && activePickAnimation) {
      event.preventDefault();
      finishActivePickAnimation({ land: true });
      return;
    }
    if (event.code === 'Space' && !event.repeat && introSequence?.kind === 'final-wheel-break') {
      event.preventDefault();
      fastForwardIntroStep();
      return;
    }
    if (event.code === 'Space' && !event.repeat && !els.categoryDrawOverlay.hidden && introSequence) {
      event.preventDefault();
      return;
    }
    if (!els.clashOverlay.hidden) {
      if (event.key === 'ArrowLeft' || event.key === 'Escape') {
        event.preventDefault();
        clearVsTimers();
        els.clashOverlay.hidden = true;
        els.clashOverlay.classList.remove('is-clashing');
        els.clashOverlay.classList.remove('is-vs-idle');
        els.clashSpacePrompt.hidden = true;
        vsCanAdvance = true;
        updateSpinControls();
        if (els.clashOverlay.classList.contains('is-from-wheel')) {
          cleanupFinalWheelBreak(true);
          els.clashOverlay.classList.remove('is-from-wheel');
        }
      } else if (event.code === 'Space' && !event.repeat) {
        event.preventDefault();
        if (vsCanAdvance) openCategoryReveal();
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault();
        if (vsCanAdvance) openCategoryReveal();
      }
      return;
    }
    if (event.code === 'Space' && !event.repeat && els.duelOverlay.hidden &&
      els.categoryDrawOverlay.hidden && els.championChoiceOverlay.hidden &&
      els.championRiskOverlay.hidden && els.lotModal.hidden) {
      const target = event.target;
      const isTyping = target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName));
      if (!isTyping && state.phase === 'ready') {
        event.preventDefault();
        spinMatchup();
      } else if (!isTyping && state.phase === 'matchup') {
        event.preventDefault();
        openCategoryReveal();
      }
      return;
    }
    if (!els.duelOverlay.hidden) {
      if (/^[1-4]$/.test(event.key) && !event.repeat && !els.answerChoices.hidden && state.buzzedPlayer && !state.duelLocked) {
        const target = event.target;
        const isEditable = target instanceof HTMLElement &&
          (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
        const option = els.answerChoices.querySelectorAll('button')[Number(event.key) - 1];
        if (!isEditable && option && !option.disabled) {
          event.preventDefault();
          option.click();
        }
      }
      if (event.code === 'Space' && !event.repeat && !els.btnCloseDuel.hidden) {
        const target = event.target;
        const isEditable = target instanceof HTMLElement &&
          (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
        const isVisibleButton = target instanceof HTMLButtonElement && !target.disabled &&
          !target.closest('[hidden]') && target.getClientRects().length > 0;
        if (!isEditable && !isVisibleButton) {
          event.preventDefault();
          closeDuelModal();
        }
        return;
      }
      if (event.key === 'q' || event.key === 'Q') selectBuzzer(state.pickA);
      if (event.key === 'w' || event.key === 'W') selectBuzzer(state.pickB);
      if (event.key === 'Escape') closeDuelModal();
    }
  });

  window.addEventListener('resize', renderFairyLights);
  window.addEventListener('resize', () => {
    if (!els.clashOverlay.hidden) {
      fitSingleLineName(els.clashNameA);
      fitSingleLineName(els.clashNameB);
    }
  });

  document.querySelectorAll('.glass-reactive').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });

  renderFairyLights();
  renderSharedLot(true);
  syncWheel();

  const previewParams = new URLSearchParams(window.location.search);
  if (previewParams.get('previewChampionRisk') === '1') {
    state.champion = 'CHAMPION';
    state.phase = 'champion';
    state.playerPrizes.set(state.champion, CHAMPION_BASE_PRIZE);
    void startChampionRisk();
  } else if (previewParams.get('previewChampion') === '1') {
    state.champion = 'CHAMPION';
    state.phase = 'champion';
    state.playerPrizes.set(state.champion, CHAMPION_BASE_PRIZE);
    openChampionChoice();
  } else if (previewParams.get('previewFinalBreak') === '1') {
    state.round = 4;
    state.isFinalRound = true;
    state.pickA = 'FINALIST ONE';
    state.pickB = 'FINALIST TWO';
    els.winnerNameA.textContent = state.pickA;
    els.winnerNameB.textContent = state.pickB;
    els.selectedBannerA.classList.add('is-locked');
    els.selectedBannerB.classList.add('is-locked');
    updateRoundTheme();
    const previewDelay = Math.min(5000, Math.max(0, Number(previewParams.get('previewDelay')) || 0));
    if (previewDelay) {
      window.setTimeout(() => transitionWheelToFinalClash(), previewDelay);
    } else {
      transitionWheelToFinalClash();
    }
  } else if (previewParams.get('previewFinalClash') === '1') {
    state.round = 4;
    state.isFinalRound = true;
    updateRoundTheme();
    state.pickA = 'FINALIST ONE';
    state.pickB = 'FINALIST TWO';
    triggerNametagClash();
  }
})();
