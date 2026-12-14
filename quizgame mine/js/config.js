const PARTY = {
  name: "May Alam Ka Ba?\nBaka May Pera Ka Na!",
  subtitle: "Your random knowledge might finally pay off!",
  rules: [
    { title: "I. Game Overview", text: "A general knowledge game inspired by “Are You Smarter Than a Grade 6 Student?” Participants compete in head-to-head matches with increasing difficulty. Their cash pot doubles as they advance, and the final winner may take home ₱16,000 or risk half of it for a chance to win the ₱25,000 Grand Jackpot." },
    { title: "II. Player Selection | Wheel of Names", text: "1. Enter all 32 participants’ names into the Wheel of Names." },
    { title: "II. Player Selection | Wheel of Names", text: "2. Spin the wheel twice to randomly select two opponents. Remove each selected name from the wheel for the remainder of that round." },
    { title: "II. Player Selection | Wheel of Names", text: "3. Only winners advance and are entered into the wheel for the next round. Repeat until the two finalists remain." },
    { title: "III. Buzzer and Answering Mechanics", text: "1. Both players must stand in their designated positions facing the game master. Before every question, keep hands at their sides: “Kamay sa Baba.”" },
    { title: "III. Buzzer and Answering Mechanics", text: "2. Listen to the entire question. Players may press the buzzer only after the game master gives the “GO” signal." },
    { title: "III. Buzzer and Answering Mechanics", text: "3. The first player to press the buzzer, as recognized by the game master, has five (5) seconds to answer. The first answer is final." },
    { title: "III. Buzzer and Answering Mechanics", text: "4. A correct answer wins the match. If the answer is incorrect or the time expires, the opponent has five (5) seconds to steal." },
    { title: "III. Buzzer and Answering Mechanics", text: "5. If both players fail to answer correctly, a replacement question will be given." },
    { title: "III. Buzzer and Answering Mechanics", text: "6. An early buzzer press forfeits the first answering opportunity to the opponent. If simultaneous presses cannot be resolved, a replacement question will be given." },
    { title: "IV. General Rules", text: "No coaching, audience assistance, mobile phones or other personal electronic devices during a match. Only the recognized player may answer. The game master’s decision is final." }
  ],
  players: Array.from({ length: 30 }, (_, i) => `Player ${i + 1}`),
  questions: Array.from({ length: 30 }, (_, i) => ({
    question: `[Question ${i + 1} goes here]`,
    choices: ["[Choice A]", "[Choice B]", "[Choice C]", "[Choice D]"],
    answer: 0
  }))
};

// The admin panel and game share this browser's same-origin setup.
try {
  const adminSetup = JSON.parse(localStorage.getItem("may-alam-ka-ba-game-v2") || "null");
  if (adminSetup) {
    const configuredNames = ["A", "B"].flatMap(group =>
      Array.isArray(adminSetup.names?.[group]) ? adminSetup.names[group].map(name => String(name).trim()).filter(Boolean) : []
    );
    if (configuredNames.length >= 2) PARTY.players = configuredNames.slice(0, Number(adminSetup.playerCount) || configuredNames.length);

    const adminQuestions = [1, 2, 3, 4, 5].flatMap(stage =>
      (Array.isArray(adminSetup.questions?.[stage]) ? adminSetup.questions[stage] : [])
        .filter(item => item && String(item.text || "").trim())
        .map(item => ({
          question: String(item.text).trim(),
          answer: String(item.answer || "").trim(),
          category: String(item.category || "Unassigned").trim() || "Unassigned",
          stage,
          isAdminQuestion: true
        }))
    );
    if (adminQuestions.length) PARTY.questions = adminQuestions;
  }
} catch (error) {
  console.warn("Unable to load the admin game setup.", error);
}
