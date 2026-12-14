/* Rules narrator: plays the pre-made MP3 files listed in narration-manifest.js.
   Generate them with tools/make_narration.py. No internet needed while playing. */
window.Narrator = (() => {
  const STORE_KEY = "may-alam-ka-ba-narration";
  let enabled = true;
  try { enabled = localStorage.getItem(STORE_KEY) !== "off"; } catch {}

  let token = 0;       // bumps on every stop/speak so stale callbacks are ignored
  let timer = null;
  let current = null;  // the <audio> element currently playing
  let button = null;

  const sections = () => (window.NARRATION && window.NARRATION.sections) || [];
  const supported = () => sections().length > 0;

  function stop() {
    token++;
    clearTimeout(timer);
    if (current) {
      current.onended = current.onerror = null;
      current.pause();
      current = null;
    }
  }

  // Plays section number `index` (0 = first), line by line, with pauses between.
  function speakSection(index) {
    stop();
    const lines = sections()[index];
    if (!enabled || !lines || !lines.length) return;
    const myToken = token;
    let i = 0;

    const next = () => {
      if (myToken !== token || i >= lines.length) return;
      const line = lines[i++];
      const audio = new Audio("../" + line.file);   // game pages live one folder deep
      current = audio;
      const advance = () => {
        if (myToken !== token) return;
        timer = setTimeout(next, line.pause || 0);
      };
      audio.onended = advance;
      audio.onerror = () => { console.warn("Narration file not found:", line.file); advance(); };
      audio.play().catch(err => { console.warn("Narration blocked or failed:", err); advance(); });
    };
    next();
  }

  function updateButton() {
    if (!button) return;
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "🔊 Voice On" : "🔇 Voice Off";
  }

  function setEnabled(value, replay) {
    enabled = Boolean(value);
    try { localStorage.setItem(STORE_KEY, enabled ? "on" : "off"); } catch {}
    updateButton();
    if (!enabled) stop();
    else if (typeof replay === "function") replay();
  }

  function attachButton(el, replay) {
    if (!el) return;
    button = el;
    if (!supported()) { el.hidden = true; return; }   // no audio generated yet
    updateButton();
    el.addEventListener("click", event => {
      event.stopPropagation(); // do not let the click advance the slide
      el.blur();               // so pressing Enter later advances the slide, not this button
      setEnabled(!enabled, replay);
    });
  }

  return { speakSection, stop, attachButton, setEnabled, isEnabled: () => enabled };
})();
