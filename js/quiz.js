let revealed = false;
let shownQuestion = null;

function renderQuiz() {
  const index = (state.question || 0) % PARTY.questions.length;
  const item = PARTY.questions[index];
  const duel = state.match.length === 2;

  if (index !== shownQuestion) {
    shownQuestion = index;
    revealed = false;
  }

  $("quizTitle").textContent = item.isAdminQuestion
    ? `${item.category} · ${({ 1: "Easy 01", 2: "Easy 02", 3: "Medium 03", 4: "Medium 04", 5: "Hard 05" })[item.stage] || "Question"}`
    : `Question ${index + 1}`;
  $("question").textContent = item.question;
  if (item.isAdminQuestion) {
    const answer = document.createElement("div");
    answer.className = "correct";
    answer.textContent = item.answer ? `Answer: ${item.answer}` : "No correct answer provided.";
    $("choices").replaceChildren(...(revealed ? [answer] : []));
    $("choices").hidden = !revealed;
  } else {
    $("choices").hidden = false;
    $("choices").replaceChildren(...item.choices.map((choice, i) => {
    const option = document.createElement("div");
    option.textContent = `${"ABCD"[i]}. ${choice}`;
    option.classList.toggle("correct", revealed && i === item.answer);
    return option;
    }));
  }

  $("quizVersus").hidden = !duel;
  $("quizHint").textContent = duel ? "Click the name of the winner." : "Spin the wheel to choose two players.";
  [0, 1].forEach(i => $(`quizFighter${i}`).textContent = state.match[i] || "?");
  $("reveal").textContent = revealed ? "Hide Answer" : "Show Answer";
}

function openQuiz() {
  document.getElementById("modal").classList.remove("open");
  document.getElementById("quizModal").classList.add("open");
  renderQuiz();
}

function closeQuiz() {
  document.getElementById("quizModal").classList.remove("open");
}

document.getElementById("openQuiz").addEventListener("click", openQuiz);
document.getElementById("closeQuiz").addEventListener("click", closeQuiz);

document.getElementById("reveal").addEventListener("click", () => {
  revealed = !revealed;
  renderQuiz();
});

document.getElementById("nextQuestion").addEventListener("click", () => {
  state.question = (state.question || 0) + 1;
  update();
});

[0, 1].forEach(i => {
  document.getElementById(`quizFighter${i}`).addEventListener("click", () => {
    pickWinner(i);
    closeQuiz();
    document.getElementById("modal").classList.add("open");
  });
});
