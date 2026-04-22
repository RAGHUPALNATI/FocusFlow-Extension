const STORAGE_KEY = "tasks";
const THEME_KEY = "uiTheme";
let uiTickIntervalId = null;
let completionToastTimeoutId = null;
let currentTasks = [];

const elements = {
  taskInput: document.getElementById("taskInput"),
  addTaskBtn: document.getElementById("addTaskBtn"),
  tasksContainer: document.getElementById("tasksContainer"),
  totalCount: document.getElementById("totalCount"),
  completedCount: document.getElementById("completedCount"),
  clearCompletedBtn: document.getElementById("clearCompletedBtn"),
  colorModeSelect: document.getElementById("colorModeSelect"),
};

function normalizeColorMode(mode) {
  return ["red", "blue", "green"].includes(mode) ? mode : "blue";
}

function applyTheme(mode) {
  const nextMode = normalizeColorMode(mode);
  document.documentElement.setAttribute("data-theme", nextMode);
  if (elements.colorModeSelect) {
    elements.colorModeSelect.value = nextMode;
  }
}

async function initTheme() {
  const result = await chrome.storage.local.get(THEME_KEY);
  applyTheme(result[THEME_KEY] || "blue");
}

async function setTheme(mode) {
  const next = normalizeColorMode(mode);
  applyTheme(next);
  await chrome.storage.local.set({ [THEME_KEY]: next });
}

function createTask(text) {
  return {
    id: crypto.randomUUID(),
    text,
    completed: false,
    focusTime: 0,
    distractions: 0,
    isRunning: false,
    startTime: null,
  };
}

function normalizeTask(task) {
  return {
    id: String(task.id),
    text: String(task.text || ""),
    completed: Boolean(task.completed),
    focusTime: Number.isFinite(task.focusTime) ? Math.max(0, Math.floor(task.focusTime)) : 0,
    distractions: Number.isFinite(task.distractions) ? Math.max(0, Math.floor(task.distractions)) : 0,
    isRunning: Boolean(task.isRunning),
    startTime: Number.isFinite(task.startTime) ? Number(task.startTime) : null,
  };
}

async function getTasks() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const tasks = Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : [];
  return tasks.map(normalizeTask);
}

async function saveTasks(tasks) {
  await chrome.storage.local.set({ [STORAGE_KEY]: tasks });
}

async function updateTaskById(taskId, updater) {
  const tasks = await getTasks();
  const index = tasks.findIndex((task) => task.id === taskId);
  if (index === -1) {
    return;
  }

  updater(tasks[index], tasks);
  await saveTasks(tasks);
  await loadAndRender();
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function elapsedSecondsSince(startTime, now) {
  if (!Number.isFinite(startTime)) {
    return 0;
  }
  const diff = Math.max(0, now - startTime);
  return Math.floor(diff / 1000);
}

function getDisplayFocusTime(task, now) {
  if (!task.isRunning || !Number.isFinite(task.startTime)) {
    return task.focusTime;
  }
  return task.focusTime + elapsedSecondsSince(task.startTime, now);
}

async function reconcileRunningTasks(tasks) {
  const now = Date.now();
  let changed = false;

  const reconciled = tasks.map((task) => {
    const next = { ...task };
    if (!next.isRunning) {
      return next;
    }

    const elapsed = elapsedSecondsSince(next.startTime, now);
    if (elapsed > 0) {
      next.focusTime += elapsed;
      next.startTime = now;
      changed = true;
      return next;
    }

    if (!Number.isFinite(next.startTime)) {
      next.startTime = now;
      changed = true;
    }
    return next;
  });

  if (changed) {
    await saveTasks(reconciled);
  }
  return reconciled;
}

function taskCardTemplate(task) {
  const checked = task.completed ? "checked" : "";
  const completeClass = task.completed ? "task-complete" : "";
  const runningClass = task.isRunning ? "task-running" : "";
  const now = Date.now();
  const displaySeconds = getDisplayFocusTime(task, now);

  return `
    <article class="task-card ${completeClass} ${runningClass}" data-task-id="${task.id}">
      <div class="task-top">
        <input type="checkbox" class="complete-checkbox" ${checked} aria-label="Mark task complete">
        <div class="task-text-wrap">
          <div class="task-title">${escapeHtml(task.text)}</div>
          <div class="task-stats">
            <span class="timer" data-role="timer">${formatTime(displaySeconds)}</span>
            <span class="distractions">Distractions: <strong>${task.distractions}</strong></span>
          </div>
        </div>
      </div>
      <div class="task-actions">
        <button type="button" class="start-btn" data-action="start">Start</button>
        <button type="button" class="pause-btn" data-action="pause">Pause</button>
        <button type="button" class="distraction-btn" data-action="distraction">+Distraction</button>
        <button type="button" class="delete-btn" data-action="delete">Delete</button>
      </div>
    </article>
  `;
}

function updateSummary(tasks) {
  const completed = tasks.filter((task) => task.completed).length;
  elements.totalCount.textContent = String(tasks.length);
  elements.completedCount.textContent = String(completed);
}

function updateLiveTimersInDom() {
  const now = Date.now();
  const cards = elements.tasksContainer.querySelectorAll(".task-card");
  cards.forEach((card) => {
    const taskId = card.getAttribute("data-task-id");
    const timerEl = card.querySelector('[data-role="timer"]');
    const task = currentTasks.find((item) => item.id === taskId);
    if (!task || !timerEl) {
      return;
    }
    timerEl.textContent = formatTime(getDisplayFocusTime(task, now));
  });
}

function showCompletionToast() {
  let toast = document.getElementById("completionToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "completionToast";
    toast.className = "completion-toast";
    toast.setAttribute("aria-live", "polite");
    toast.textContent = "😎 Task completed";
    document.body.appendChild(toast);
  }

  toast.classList.add("show");

  if (completionToastTimeoutId !== null) {
    clearTimeout(completionToastTimeoutId);
  }

  completionToastTimeoutId = setTimeout(() => {
    toast.classList.remove("show");
    completionToastTimeoutId = null;
  }, 2000);
}

function startUiTick() {
  if (uiTickIntervalId !== null) {
    return;
  }
  uiTickIntervalId = setInterval(() => {
    updateLiveTimersInDom();
  }, 1000);
}

function stopUiTick() {
  if (uiTickIntervalId === null) {
    return;
  }
  clearInterval(uiTickIntervalId);
  uiTickIntervalId = null;
}

async function startTask(taskId) {
  await updateTaskById(taskId, (task) => {
    if (task.isRunning) {
      return;
    }
    task.isRunning = true;
    task.startTime = Date.now();
  });
}

async function pauseTask(taskId) {
  await updateTaskById(taskId, (task) => {
    if (!task.isRunning) {
      return;
    }
    const now = Date.now();
    const elapsed = elapsedSecondsSince(task.startTime, now);
    task.focusTime += elapsed;
    task.isRunning = false;
    task.startTime = null;
  });
}

function bindTaskEvents(card, taskId) {
  const completeCheckbox = card.querySelector(".complete-checkbox");
  const startBtn = card.querySelector('[data-action="start"]');
  const pauseBtn = card.querySelector('[data-action="pause"]');
  const distractionBtn = card.querySelector('[data-action="distraction"]');
  const deleteBtn = card.querySelector('[data-action="delete"]');

  completeCheckbox.addEventListener("change", async (event) => {
    const checked = event.target.checked;
    let shouldCelebrate = false;
    await updateTaskById(taskId, (task) => {
      shouldCelebrate = !task.completed && checked;
      task.completed = checked;
    });
    if (shouldCelebrate) {
      showCompletionToast();
    }
  });

  startBtn.addEventListener("click", async () => {
    await startTask(taskId);
  });

  pauseBtn.addEventListener("click", async () => {
    await pauseTask(taskId);
  });

  distractionBtn.addEventListener("click", async () => {
    await updateTaskById(taskId, (task) => {
      task.distractions += 1;
    });
  });

  deleteBtn.addEventListener("click", async () => {
    const tasks = await getTasks();
    const nextTasks = tasks.filter((task) => task.id !== taskId);
    await saveTasks(nextTasks);
    await loadAndRender();
  });
}

function render(tasks) {
  currentTasks = tasks;
  updateSummary(tasks);

  if (!tasks.length) {
    elements.tasksContainer.innerHTML = '<div class="empty-state">No tasks yet. Add your first task.</div>';
    return;
  }

  elements.tasksContainer.innerHTML = tasks.map(taskCardTemplate).join("");

  const cards = elements.tasksContainer.querySelectorAll(".task-card");
  cards.forEach((card) => {
    const taskId = card.getAttribute("data-task-id");
    bindTaskEvents(card, taskId);
  });
}

async function loadAndRender() {
  const tasks = await getTasks();
  const reconciled = await reconcileRunningTasks(tasks);
  render(reconciled);
  updateLiveTimersInDom();
}

async function addTaskFromInput() {
  const text = elements.taskInput.value.trim();
  if (!text) {
    elements.taskInput.focus();
    return;
  }

  const tasks = await getTasks();
  tasks.unshift(createTask(text));
  await saveTasks(tasks);
  elements.taskInput.value = "";
  await loadAndRender();
}

async function clearCompletedTasks() {
  const tasks = await getTasks();
  const nextTasks = tasks.filter((task) => !task.completed);
  await saveTasks(nextTasks);
  await loadAndRender();
}

function wireGlobalEvents() {
  elements.addTaskBtn.addEventListener("click", addTaskFromInput);
  elements.taskInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      addTaskFromInput();
    }
  });
  elements.clearCompletedBtn.addEventListener("click", clearCompletedTasks);
  if (elements.colorModeSelect) {
    elements.colorModeSelect.addEventListener("change", async (event) => {
      await setTheme(event.target.value);
    });
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }
    if (changes[STORAGE_KEY]) {
      loadAndRender();
    }
    if (changes[THEME_KEY]) {
      applyTheme(changes[THEME_KEY].newValue || "blue");
    }
  });

  window.addEventListener("unload", () => {
    stopUiTick();
  });
}

async function init() {
  await initTheme();
  wireGlobalEvents();
  startUiTick();
  await loadAndRender();
}

init();
