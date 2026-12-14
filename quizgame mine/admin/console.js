(() => {
  const API_URL = '../api/admin-api.php';
  const LOCAL_SETTINGS_KEY = 'may-alam-ka-ba-game-v2';
  const DEFAULT_PLAYER_COUNT = 12;
  const MIN_PLAYER_COUNT = 2;
  const MAX_PLAYER_COUNT = 32;
  const stageNames = { 1: 'Easy Level 1', 2: 'Easy Level 2', 3: 'Medium', 4: 'Hard', 5: 'Insane' };
  const questionBank = Array.isArray(window.CHRISTMAS_QUESTIONS) ? window.CHRISTMAS_QUESTIONS : [];
  const categoriesByStage = Object.fromEntries([1, 2, 3, 4, 5].map(stage => [
    String(stage), [...new Set(questionBank
      .filter(question => Number(question.stage) === stage)
      .map(question => String(question.category || '').trim())
      .filter(Boolean))]
  ]));
  const $ = selector => document.querySelector(selector);
  const authScreen = $('#adminAuthScreen');
  const gameScreen = $('#gameScreen');
  const authStatus = $('#authStatus');
  const previewMode = new URLSearchParams(location.search).get('preview') === '1';
  let activeStage = '1';
  let settings = { playerCount: DEFAULT_PLAYER_COUNT, playerNames: [], categories: {}, customQuestions: [] };
  let editingQuestionCategory = '';

  async function api(action, payload) {
    const options = { credentials: 'same-origin', headers: { Accept: 'application/json' } };
    let url = `${API_URL}?action=${encodeURIComponent(action)}`;
    if (payload) {
      options.method = 'POST';
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify({ action, ...payload });
    }
    const response = await fetch(url, options);
    let result;
    try { result = await response.json(); }
    catch {
      const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
      throw new Error(isLocal
        ? 'Hindi tumatakbo ang PHP API. I-start ang Apache sa XAMPP at buksan ang app sa localhost.'
        : 'Hindi makakuha ng JSON response mula sa /api/admin-api.php. Sa Vercel, tingnan ang Function Logs at siguraduhing may TIDB_HOST, TIDB_PORT, TIDB_DATABASE, TIDB_USERNAME, TIDB_PASSWORD, at TIDB_SSL_CA sa Production; saka mag-redeploy.');
    }
    if (!response.ok || !result.ok) throw new Error(result.message || 'Hindi naisagawa ang request.');
    return result;
  }

  function serverHelp(error) {
    if (location.port === '5500' || location.port === '5501') {
      return `${error.message} I-start ang Apache at MySQL sa XAMPP, tapos buksan ang http://localhost/quizgame/admin/index.html.`;
    }
    return error.message;
  }

  function setLoggedIn(username) {
    authScreen.classList.add('is-hidden');
    gameScreen.classList.remove('is-hidden');
    if (username) $('#authUsername').value = username;
  }

  function defaultPlayerNames(count) {
    return Array.from({ length: count }, (_, index) => `Player ${index + 1}`);
  }

  function updatePlayerCountLabel() {
    const count = Number($('#playerCountInput').value);
    $('#playerNameCount').textContent = `${count || 0} player${count === 1 ? '' : 's'}`;
  }

  function resizeNames() {
    const count = Number($('#playerCountInput').value);
    updatePlayerCountLabel();
    if (!Number.isInteger(count) || count < MIN_PLAYER_COUNT || count > MAX_PLAYER_COUNT) return;
    const names = $('#adminParticipantNames').value.split(/\r?\n/).map(name => name.trim()).filter(Boolean).slice(0, count);
    while (names.length < count) names.push(`Player ${names.length + 1}`);
    $('#adminParticipantNames').value = names.join('\n');
  }

  function stageQuestions(stage) {
    return questionBank.filter(question => Number(question.stage) === Number(stage));
  }

  function renderCategorySettings() {
    const list = $('#categorySettingsList');
    const categories = categoriesByStage[activeStage] || [];
    const savedCategories = settings.categories?.[activeStage];
    const selected = Array.isArray(savedCategories) && savedCategories.length
      ? new Set(savedCategories)
      : new Set(categories);
    list.replaceChildren();
    categories.forEach(category => {
      const row = document.createElement('div');
      row.className = 'category-setting-row';
      const checkboxLabel = document.createElement('label');
      checkboxLabel.style.display = 'contents';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = category;
      checkbox.checked = selected.has(category);
      checkbox.addEventListener('change', updateActiveCategoryCount);
      const copy = document.createElement('span');
      copy.className = 'category-setting-copy';
      const name = document.createElement('strong');
      name.textContent = category;
      const count = document.createElement('small');
      const questionCount = stageQuestions(activeStage).filter(question => question.category === category).length;
      const customCount = settings.customQuestions.filter(question =>
        Number(question.stage) === Number(activeStage) && question.category === category).length;
      count.textContent = `${questionCount} existing${customCount ? ` · ${customCount} custom` : ''} question${questionCount === 1 && !customCount ? '' : 's'}`;
      copy.append(name, count);
      checkboxLabel.append(checkbox, copy);
      const addButton = document.createElement('button');
      addButton.type = 'button';
      addButton.className = 'category-add-question';
      addButton.textContent = 'Add question';
      addButton.addEventListener('click', () => openQuestionEditor(category));
      row.append(checkboxLabel, addButton);
      list.append(row);
    });
    if (!categories.length) {
      const empty = document.createElement('p');
      empty.className = 'category-empty';
      empty.textContent = 'Walang existing questions para sa level na ito.';
      list.append(empty);
    }
    updateActiveCategoryCount();
    $('#categorySetupStatus').textContent = `${stageNames[activeStage]} · ${categories.length} categories in the existing question bank.`;
  }

  function updateActiveCategoryCount() {
    const checked = $('#categorySettingsList').querySelectorAll('input[type="checkbox"]:checked').length;
    $('#activeCategoryCount').textContent = `${checked} selected`;
  }

  function currentCategorySettings() {
    const categories = { ...settings.categories };
    categories[activeStage] = [...$('#categorySettingsList').querySelectorAll('input[type="checkbox"]:checked')]
      .map(input => input.value);
    return categories;
  }

  function renderStage(stage) {
    if ($('#categorySettingsList').childElementCount) {
      settings.categories = currentCategorySettings();
    }
    activeStage = String(stage);
    document.querySelectorAll('.stage-tab').forEach(button => {
      button.classList.toggle('is-active', button.dataset.stage === activeStage);
    });
    renderCategorySettings();
  }

  function applySettings(result) {
    const categories = result.categories && typeof result.categories === 'object' ? { ...result.categories } : {};
    const customQuestions = Array.isArray(categories.customQuestions)
      ? categories.customQuestions
      : (Array.isArray(result.customQuestions) ? result.customQuestions : []);
    delete categories.customQuestions;
    for (const stage of ['1', '2', '3', '4', '5']) {
      if (!Array.isArray(categories[stage]) || categories[stage].length === 0) {
        categories[stage] = [...(categoriesByStage[stage] || [])];
      }
    }
    settings = {
      playerCount: Number(result.playerCount) || DEFAULT_PLAYER_COUNT,
      playerNames: Array.isArray(result.playerNames) ? result.playerNames : [],
      categories,
      customQuestions: customQuestions.map((question, index) => ({
        id: String(question.id || `custom-${index}-${Date.now()}`),
        stage: Number(question.stage),
        category: String(question.category || '').trim(),
        text: String(question.text || '').trim(),
        answer: String(question.answer || '').trim(),
        answerType: question.answerType === 'multiple-choice' ? 'multiple-choice' : 'verbal',
        choices: Array.isArray(question.choices) ? question.choices.map(choice => String(choice).trim()).filter(Boolean) : []
      })).filter(question => question.stage >= 1 && question.stage <= 5 && question.text)
    };
    $('#playerCountInput').value = settings.playerCount;
    $('#adminParticipantNames').value = (settings.playerNames.length === settings.playerCount
      ? settings.playerNames
      : defaultPlayerNames(settings.playerCount)).join('\n');
    updatePlayerCountLabel();
    renderCategorySettings();
    if (!previewMode) {
      try { localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(toLocalSetup(settings))); }
      catch (error) { console.warn('Unable to cache the game setup in this browser.', error); }
    }
  }

  function toLocalSetup(value) {
    const count = Number(value.playerCount);
    const names = value.playerNames;
    const firstGroupSize = Math.ceil(count / 2);
    let existingQuestions = {};
    try {
      existingQuestions = JSON.parse(localStorage.getItem(LOCAL_SETTINGS_KEY) || 'null')?.questions || {};
    } catch (error) {
      console.warn('Unable to preserve existing local game questions.', error);
    }
    return {
      playerCount: count,
      names: { A: names.slice(0, firstGroupSize), B: names.slice(firstGroupSize) },
      categories: value.categories,
      customQuestions: value.customQuestions,
      questions: Object.fromEntries([1, 2, 3, 4, 5].map(stage => {
        const existing = Array.isArray(existingQuestions[stage]) ? existingQuestions[stage] : [];
        const base = existing.length ? existing : questionBank
          .filter(question => Number(question.stage) === stage)
          .map(question => ({
            id: question.id,
            category: question.category,
            text: question.question,
            answer: question.answer,
            stage
          }));
        const ids = new Set(base.map(question => String(question.id || '')));
        const custom = value.customQuestions
          .filter(question => Number(question.stage) === stage && !ids.has(String(question.id)))
          .map(question => ({ ...question }));
        return [String(stage), [...base, ...custom]];
      }))
    };
  }

  async function loadSettings() {
    applySettings(await api('settings'));
  }

  $('#adminAuthForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('#authSubmitButton');
    button.disabled = true;
    authStatus.textContent = '';
    try {
      const result = await api('login', {
        username: $('#authUsername').value.trim(),
        password: $('#authPassword').value
      });
      await loadSettings();
      setLoggedIn(result.username);
    } catch (error) {
      authStatus.textContent = serverHelp(error);
      $('#authPassword').select();
    } finally {
      button.disabled = false;
    }
  });

  $('#playerCountInput').addEventListener('input', resizeNames);
  $('#adminParticipantNames').addEventListener('input', updatePlayerCountLabel);

  document.querySelectorAll('.stage-tab').forEach(button => {
    button.addEventListener('click', () => renderStage(button.dataset.stage));
  });

  function openQuestionEditor(category) {
    editingQuestionCategory = category;
    $('#questionEditorText').value = '';
    $('#questionEditorType').value = 'multiple-choice';
    $('#questionEditorChoices').value = '';
    $('#questionEditorAnswer').value = '';
    $('#questionEditorStatus').textContent = '';
    $('#questionEditorCategory').textContent = `${stageNames[activeStage]} · ${category}`;
    $('#questionEditorChoicesWrap').hidden = false;
    $('#questionEditor').showModal();
    $('#questionEditorText').focus();
  }

  $('#questionEditorType').addEventListener('change', event => {
    $('#questionEditorChoicesWrap').hidden = event.target.value === 'verbal';
  });

  $('#cancelQuestionEditorButton').addEventListener('click', () => $('#questionEditor').close());

  $('#questionEditorForm').addEventListener('submit', event => {
    event.preventDefault();
    const text = $('#questionEditorText').value.trim();
    const answerType = $('#questionEditorType').value;
    const answer = $('#questionEditorAnswer').value.trim();
    const choices = $('#questionEditorChoices').value.split(/\r?\n/).map(choice => choice.trim()).filter(Boolean);
    const status = $('#questionEditorStatus');
    status.textContent = '';
    if (!text || !answer) {
      status.textContent = 'Enter both the question and the correct answer.';
      return;
    }
    if (answerType === 'multiple-choice' &&
      (choices.length !== 4 || new Set(choices.map(choice => choice.toLocaleLowerCase())).size !== 4 ||
        !choices.some(choice => choice.toLocaleLowerCase() === answer.toLocaleLowerCase()))) {
      status.textContent = 'Enter four different choices and include the correct answer.';
      return;
    }
    settings.customQuestions.push({
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      stage: Number(activeStage),
      category: editingQuestionCategory,
      text,
      answer,
      answerType,
      choices: answerType === 'multiple-choice' ? choices : []
    });
    $('#questionEditor').close();
    renderCategorySettings();
    $('#categorySetupStatus').textContent = `Added a ${answerType === 'multiple-choice' ? 'multiple-choice' : 'verbal'} question to ${editingQuestionCategory}. Save settings to keep it.`;
  });

  $('#saveSettingsButton').addEventListener('click', async () => {
    if (previewMode) {
      $('#settingsSaveStatus').textContent = 'Preview only — changes are not saved.';
      return;
    }
    const count = Number($('#playerCountInput').value);
    const playerNames = $('#adminParticipantNames').value.split(/\r?\n/).map(name => name.trim()).filter(Boolean);
    const normalized = playerNames.map(name => name.toLocaleLowerCase());
    const status = $('#settingsSaveStatus');
    status.textContent = '';
    if (!Number.isInteger(count) || count < MIN_PLAYER_COUNT || count > MAX_PLAYER_COUNT) {
      status.textContent = 'Pumili ng player count mula 2 hanggang 32.';
      return;
    }
    if (playerNames.length !== count || new Set(normalized).size !== count) {
      status.textContent = `Ilagay ang eksaktong ${count} magkakaibang pangalan.`;
      return;
    }
    const categories = currentCategorySettings();
    categories.customQuestions = settings.customQuestions;
    for (const stage of ['1', '2', '3', '4', '5']) {
      if (!Array.isArray(categories[stage]) || categories[stage].length === 0) {
        renderStage(stage);
        status.textContent = `Pumili ng kahit isang category para sa ${stageNames[stage]}.`;
        return;
      }
    }
    const button = $('#saveSettingsButton');
    button.disabled = true;
    try {
      const saved = await api('save-settings', { playerCount: count, playerNames, categories });
      applySettings(saved);
      status.textContent = 'Na-save ang player at category settings. I-restart ang game para gamitin ang bagong setup.';
    } catch (error) {
      status.textContent = serverHelp(error);
    } finally {
      button.disabled = false;
    }
  });

  $('#adminLogoutButton').addEventListener('click', async () => {
    if (previewMode) {
      location.href = location.pathname;
      return;
    }
    try { await api('logout', {}); }
    catch (error) { console.warn('Admin logout request failed.', error); }
    gameScreen.classList.add('is-hidden');
    authScreen.classList.remove('is-hidden');
    $('#adminAuthForm').reset();
    $('#authUsername').value = 'admin';
    authStatus.textContent = '';
  });

  $('#changePasswordForm').addEventListener('submit', async event => {
    event.preventDefault();
    const currentPassword = $('#currentAdminPassword').value;
    const newPassword = $('#newAdminPassword').value;
    const confirmPassword = $('#confirmNewAdminPassword').value;
    const status = $('#passwordSettingsStatus');
    status.textContent = '';
    if (newPassword.length < 8) {
      status.textContent = 'Gumamit ng hindi bababa sa 8 characters na password.';
      return;
    }
    if (newPassword !== confirmPassword) {
      status.textContent = 'Hindi magkapareho ang bagong password at confirmation.';
      return;
    }
    try {
      const result = await api('change-password', { currentPassword, newPassword });
      event.currentTarget.reset();
      status.textContent = result.message;
    } catch (error) {
      status.textContent = serverHelp(error);
    }
  });

  renderStage(activeStage);
  if (previewMode) {
    authScreen.classList.add('is-hidden');
    gameScreen.classList.remove('is-hidden');
    $('#adminLogoutButton').textContent = 'Exit preview';
    $('.password-settings').classList.add('is-hidden');
    $('#previewNotice').hidden = false;
    $('.game-footer').textContent = 'PREVIEW ONLY · CHANGES ARE NOT SAVED';
    applySettings({ playerCount: 16, playerNames: defaultPlayerNames(16), categories: {} });
  } else {
    api('session').then(async session => {
      if (!session.authenticated) return;
      await loadSettings();
      setLoggedIn(session.username);
    }).catch(error => {
      authStatus.textContent = serverHelp(error);
    });
  }
})();
