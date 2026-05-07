const members = [
  { id: "artur", name: "Артур", role: "Родитель", color: "#3f8f7b", score: 128, badges: 4 },
  { id: "maria", name: "Мария", role: "Партнер", color: "#d95f73", score: 116, badges: 3 },
  { id: "sonya", name: "Соня", role: "Ребенок", color: "#7f67c7", score: 74, badges: 6 },
  { id: "family", name: "Общее", role: "Для всех", color: "#5f7fa8", score: 52, badges: 2 },
];

const areas = [
  { id: "personal", name: "Личное", color: "#7fd1b9", x: 27, y: 31, links: ["habits", "health"] },
  { id: "home", name: "Дом", color: "#ffb066", x: 58, y: 31, links: ["shopping", "family"] },
  { id: "family", name: "Семья", color: "#ff8a7a", x: 77, y: 55, links: ["home", "health"] },
  { id: "health", name: "Здоровье", color: "#68b86b", x: 34, y: 66, links: ["habits", "family"] },
  { id: "habits", name: "Привычки", color: "#9b7de3", x: 63, y: 72, links: ["health", "personal"] },
  { id: "shopping", name: "Покупки", color: "#f7c65a", x: 18, y: 76, links: ["home"] },
];

let tasks = [
  { id: 1, text: "Купить продукты на ужин", owner: "family", area: "shopping", priority: 2, private: false, done: false },
  { id: 2, text: "Оплатить интернет", owner: "artur", area: "home", priority: 1, private: false, done: false },
  { id: 3, text: "Записать Соню к врачу", owner: "maria", area: "health", priority: 3, private: false, done: false, reminder: "today" },
  { id: 4, text: "Разобрать личные заметки", owner: "artur", area: "personal", priority: 1, private: true, done: false },
  { id: 5, text: "Семейная прогулка вечером", owner: "family", area: "family", priority: 1, private: false, done: false },
  { id: 6, text: "10 минут зарядки", owner: "sonya", area: "habits", priority: 2, private: false, done: false, reminder: "today" },
  { id: 7, text: "Проверить домашнее задание", owner: "maria", area: "family", priority: 2, private: false, done: true },
];

let habits = [
  { id: "water", name: "Вода", person: "Артур", streak: 5, healthy: true },
  { id: "walk", name: "Прогулка", person: "Семья", streak: 3, healthy: true },
  { id: "sugar", name: "Без сладкого вечером", person: "Мария", streak: 2, healthy: true },
];

const initialTasks = structuredClone(tasks);
const initialMembers = structuredClone(members);
const initialHabits = structuredClone(habits);

let selectedArea = "home";
let selectedOwner = "all";
let viewMode = "map";
let recognition;

const ownerSelect = document.querySelector("#taskOwner");
const areaSelect = document.querySelector("#taskArea");
const prioritySelect = document.querySelector("#taskPriority");
const reminderSelect = document.querySelector("#taskReminder");
const privateInput = document.querySelector("#taskPrivate");
const taskText = document.querySelector("#taskText");
const taskForm = document.querySelector("#taskForm");

const reminderLabels = {
  none: "Без напоминания",
  today: "Сегодня",
  tomorrow: "Завтра",
  weekend: "На выходных",
};

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem("familyOrbitState"));
    if (!saved) return;
    tasks = saved.tasks ?? initialTasks;
    habits = saved.habits ?? initialHabits;
    selectedArea = saved.selectedArea ?? selectedArea;
    selectedOwner = saved.selectedOwner ?? selectedOwner;
    viewMode = saved.viewMode ?? viewMode;
    saved.members?.forEach((savedMember) => {
      const member = members.find((item) => item.id === savedMember.id);
      if (member) {
        member.score = savedMember.score;
        member.badges = savedMember.badges;
      }
    });
  } catch {
    tasks = structuredClone(initialTasks);
    habits = structuredClone(initialHabits);
    initialMembers.forEach((initialMember) => {
      const member = members.find((item) => item.id === initialMember.id);
      if (member) Object.assign(member, initialMember);
    });
  }
}

function saveState() {
  localStorage.setItem(
    "familyOrbitState",
    JSON.stringify({
      tasks,
      habits,
      members,
      selectedArea,
      selectedOwner,
      viewMode,
    }),
  );
}

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 1800);
}

function getMemberName(memberId) {
  return members.find((member) => member.id === memberId)?.name ?? "Без исполнителя";
}

function getAreaName(areaId) {
  return areas.find((area) => area.id === areaId)?.name ?? "Сфера";
}

function nextMemberId(currentId) {
  const index = members.findIndex((member) => member.id === currentId);
  return members[(index + 1) % members.length].id;
}

function nextReminder(currentReminder = "none") {
  const order = ["none", "today", "tomorrow", "weekend"];
  const index = order.indexOf(currentReminder);
  return order[(index + 1) % order.length];
}

function inferTaskFromSpeech(text) {
  const lower = text.toLowerCase();
  if (lower.includes("сегодня") || lower.includes("вечером")) reminderSelect.value = "today";
  if (lower.includes("завтра")) reminderSelect.value = "tomorrow";
  if (lower.includes("выходн")) reminderSelect.value = "weekend";
  if (lower.includes("здоров") || lower.includes("врач") || lower.includes("лекар")) areaSelect.value = "health";
  if (lower.includes("куп") || lower.includes("магазин") || lower.includes("продукт")) areaSelect.value = "shopping";
  if (lower.includes("убор") || lower.includes("мусор") || lower.includes("дом")) areaSelect.value = "home";
  if (lower.includes("срочно") || lower.includes("важно")) prioritySelect.value = "3";
  taskText.value = text.replace(/\s*(сегодня|завтра|вечером|на выходных)\s*/gi, " ").trim();
}

function initSelects() {
  ownerSelect.innerHTML = members
    .map((member) => `<option value="${member.id}">${member.name}</option>`)
    .join("");
  areaSelect.innerHTML = areas
    .map((area) => `<option value="${area.id}">${area.name}</option>`)
    .join("");
}

function getVisibleTasks() {
  return tasks.filter((task) => {
    const ownerMatch = selectedOwner === "all" || task.owner === selectedOwner || task.owner === "family";
    const areaMatch = selectedArea === "all" || task.area === selectedArea;
    return ownerMatch && areaMatch;
  });
}

function getAreaLoad(areaId) {
  return tasks
    .filter((task) => {
      const ownerMatch = selectedOwner === "all" || task.owner === selectedOwner || task.owner === "family";
      return task.area === areaId && ownerMatch && !task.done;
    })
    .reduce((sum, task) => sum + task.priority, 0);
}

function renderFilters() {
  const filterItems = [{ id: "all", name: "Все", color: "#172026" }, ...members];
  document.querySelector("#memberFilters").innerHTML = filterItems
    .map(
      (item) => `
        <button class="filter-chip ${selectedOwner === item.id ? "active" : ""}" data-owner-filter="${item.id}" type="button">
          <i style="--chip:${item.color}"></i>
          ${item.name}
        </button>
      `,
    )
    .join("");

  document.querySelectorAll(".mode-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === viewMode);
  });
}

function renderBubbles() {
  const bubbleMap = document.querySelector("#bubbleMap");
  const totalLoad = getVisibleTasks()
    .filter((task) => !task.done)
    .reduce((sum, task) => sum + task.priority, 0);
  document.querySelector("#familyPulse").textContent = `${totalLoad} общей нагрузки`;
  bubbleMap.innerHTML = areas
    .map((area) => {
      const openTasks = tasks.filter((task) => {
        const ownerMatch = selectedOwner === "all" || task.owner === selectedOwner || task.owner === "family";
        return task.area === area.id && ownerMatch && !task.done;
      });
      const load = getAreaLoad(area.id);
      const size = Math.min(220, 104 + load * 19);
      const urgent = openTasks.filter((task) => task.priority === 3).length;
      const isActive = selectedArea === area.id;
      const isDimmed = selectedArea !== "all" && selectedArea !== area.id && viewMode === "focus";
      return `
        <button class="bubble ${isActive ? "active" : ""} ${isDimmed ? "dimmed" : ""}" style="--size:${size}px; left:${area.x}%; top:${area.y}%; background:${area.color};" data-area="${area.id}" type="button">
          <span>
            <strong>${area.name}</strong>
            <span>${openTasks.length} задач</span>
            <small>${urgent ? `${urgent} срочно` : "ровный ритм"}</small>
          </span>
        </button>
      `;
    })
    .join("");
}

function renderAreaCard() {
  const area = areas.find((item) => item.id === selectedArea) ?? areas[0];
  const areaTasks = tasks.filter((task) => {
    const ownerMatch = selectedOwner === "all" || task.owner === selectedOwner || task.owner === "family";
    return task.area === area.id && ownerMatch;
  });
  const open = areaTasks.filter((task) => !task.done);
  const urgent = open.filter((task) => task.priority === 3);
  const done = areaTasks.filter((task) => task.done);
  const linkedAreas = area.links
    .map((linkId) => areas.find((item) => item.id === linkId))
    .filter(Boolean)
    .map((linkedArea) => `<button class="link-chip" data-area="${linkedArea.id}" type="button" style="--link:${linkedArea.color}">${linkedArea.name}</button>`)
    .join("");
  const detailTasks = open
    .slice(0, 5)
    .map((task) => {
      const priority = ["Обычная", "Важная", "Срочная"][task.priority - 1];
      return `
        <div class="area-mini-task">
          <div>
            ${task.text}
            <span>${getMemberName(task.owner)} · ${priority}${task.reminder && task.reminder !== "none" ? ` · ${reminderLabels[task.reminder]}` : ""}</span>
          </div>
          <div class="mini-actions">
            <button data-task="${task.id}" type="button" title="Закрыть задачу">✓</button>
            <button data-remind-task="${task.id}" type="button" title="Переключить напоминание">⏰</button>
            <button data-reassign-task="${task.id}" type="button" title="Передать следующему">↦</button>
          </div>
        </div>
      `;
    })
    .join("");

  document.querySelector("#areaCard").innerHTML = `
    <header>
      <div>
        <p class="eyebrow">Выбранный пузырь</p>
        <h2>${area.name}</h2>
      </div>
      <span class="tag" style="background:${area.color}">${getAreaLoad(area.id)} нагрузки</span>
    </header>
    <p>${open.length ? "Здесь собраны ближайшие дела сферы. Закрытие задач сразу уменьшает пузырь." : "Сфера спокойная: открытых задач по текущему фильтру нет."}</p>
    <div class="area-stats">
      <div class="area-stat"><strong>${open.length}</strong><span>открыто</span></div>
      <div class="area-stat"><strong>${urgent.length}</strong><span>срочно</span></div>
      <div class="area-stat"><strong>${done.length}</strong><span>готово</span></div>
    </div>
    <div class="area-links">
      <span>Связи</span>
      <div>${linkedAreas}</div>
    </div>
    <div class="area-mini-list">
      ${detailTasks || `<div class="empty-state">Можно добавить новую задачу прямо в эту сферу.</div>`}
    </div>
    <div class="area-actions">
      <button data-area-plan="${area.id}" type="button">Фокус дня</button>
      <button data-telegram-digest="${area.id}" type="button">Сводка в Telegram</button>
    </div>
  `;
}

function renderTasks() {
  const taskList = document.querySelector("#taskList");
  const visibleTasks = getVisibleTasks();
  const sorted = [...visibleTasks].sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority);
  document.querySelector("#openCount").textContent = `${visibleTasks.filter((task) => !task.done).length} открыто`;
  taskList.innerHTML = sorted.length
    ? sorted
    .map((task) => {
      const owner = members.find((member) => member.id === task.owner);
      const area = areas.find((item) => item.id === task.area);
      const priority = ["Обычная", "Важная", "Срочная"][task.priority - 1];
      return `
        <article class="task ${task.done ? "done" : ""}">
          <div>
            <h3>${task.text}</h3>
            <div class="meta">
              <span class="tag">${owner.name}</span>
              <span class="tag">${area.name}</span>
              <span class="tag">${priority}</span>
              ${task.reminder && task.reminder !== "none" ? `<span class="tag reminder">${reminderLabels[task.reminder]}</span>` : ""}
              ${task.private ? `<span class="tag private">Приватная</span>` : ""}
            </div>
          </div>
          <div class="task-actions">
            <button class="task-action" data-task="${task.id}" type="button" title="Выполнить">${task.done ? "✓" : "+"}</button>
            <button class="task-action secondary" data-remind-task="${task.id}" type="button" title="Напоминание">⏰</button>
            <button class="task-action secondary" data-reassign-task="${task.id}" type="button" title="Передать">↦</button>
          </div>
        </article>
      `;
    })
    .join("")
    : `<div class="empty-state">По текущему фильтру задач нет. Можно добавить новую задачу или переключить члена семьи.</div>`;
}

function renderMembers() {
  const memberList = document.querySelector("#memberList");
  memberList.innerHTML = members
    .map((member) => {
      const load = tasks
        .filter((task) => task.owner === member.id && !task.done)
        .reduce((sum, task) => sum + task.priority, 0);
      const width = Math.min(100, 18 + load * 14);
      const bar = load > 6 ? "#ff8a7a" : load > 3 ? "#f7c65a" : "#68b86b";
      return `
        <article class="member">
          <div class="avatar" style="background:${member.color}">${member.name[0]}</div>
          <div>
            <strong>${member.name}</strong>
            <span>${member.role} · ${load} нагрузки · ${member.badges} наград</span>
            <div class="loadbar"><i style="--load:${width}%; --bar:${bar}"></i></div>
          </div>
          <div class="score">${member.score}</div>
        </article>
      `;
    })
    .join("");
}

function renderRewards() {
  const rewards = [
    { title: "Выбор семейного фильма", owner: "Соня", progress: 72 },
    { title: "Бонус к карманным", owner: "Соня", progress: 48 },
    { title: "Совместный завтрак", owner: "Семья", progress: 86 },
  ];

  document.querySelector("#rewardList").innerHTML = rewards
    .map(
      (reward) => `
        <article class="reward">
          <div>
            <strong>${reward.title}</strong>
            <span>${reward.owner} · прогресс <b>${reward.progress}%</b></span>
            <div class="loadbar"><i style="--load:${reward.progress}%; --bar:#9b7de3"></i></div>
          </div>
          <div class="score">★</div>
        </article>
      `,
    )
    .join("");
}

function renderReports() {
  const done = tasks.filter((task) => task.done).length;
  const open = tasks.filter((task) => !task.done).length;
  const habitStreak = habits.reduce((sum, habit) => sum + habit.streak, 0);
  const cards = [
    { title: "День", value: `${open} открыто`, note: "фокус и напоминания" },
    { title: "Неделя", value: `${done} закрыто`, note: "динамика и вклад" },
    { title: "Привычки", value: `${habitStreak} дней`, note: "общая серия" },
  ];

  document.querySelector("#reportGrid").innerHTML = cards
    .map(
      (card) => `
        <article class="report-card">
          <div>
            <strong>${card.title}</strong>
            <span>${card.note}</span>
          </div>
          <b>${card.value}</b>
        </article>
      `,
    )
    .join("");
}

function renderHabits() {
  const habitList = document.querySelector("#habitList");
  habitList.innerHTML = habits
    .map(
      (habit) => `
        <article class="habit">
          <div>
            <strong>${habit.name}</strong>
            <span>${habit.person} · серия ${habit.streak} дн.</span>
          </div>
          <button data-habit="${habit.id}" type="button" title="Отметить">+</button>
        </article>
      `,
    )
    .join("");
}

function renderLeaderboard() {
  const leaderboard = document.querySelector("#leaderboard");
  leaderboard.innerHTML = [...members]
    .sort((a, b) => b.score - a.score)
    .map((member) => `<li>${member.name}<span>${member.score} xp</span></li>`)
    .join("");
}

function renderInsights() {
  const open = getVisibleTasks().filter((task) => !task.done);
  const urgent = open.filter((task) => task.priority === 3);
  const heaviestArea = [...areas].sort((a, b) => getAreaLoad(b.id) - getAreaLoad(a.id))[0];
  const heaviestMember = [...members].sort((a, b) => {
    const loadA = open.filter((task) => task.owner === a.id).reduce((sum, task) => sum + task.priority, 0);
    const loadB = open.filter((task) => task.owner === b.id).reduce((sum, task) => sum + task.priority, 0);
    return loadB - loadA;
  })[0];

  const messages = [
    urgent.length
      ? `Есть ${urgent.length} срочная задача. Лучше вынести ее наверх дня и назначить напоминание.`
      : "Срочных задач нет, можно спокойно закрывать короткие дела пачкой.",
    `Самый крупный пузырь сейчас: ${heaviestArea.name}. Если закрыть 1-2 задачи, карта заметно разгрузится.`,
    `${heaviestMember.name} сейчас несет больше всего открытой нагрузки. Помощник предложил бы перераспределить часть бытовых дел.`,
    "Telegram-бот может принимать короткие задачи и отправлять вечернюю сводку каждому члену семьи.",
  ];

  document.querySelector("#insights").innerHTML = messages
    .map((message, index) => `<div class="insight"><span>Совет ${index + 1}</span><p>${message}</p></div>`)
    .join("");
}

function renderAll() {
  renderFilters();
  renderBubbles();
  renderAreaCard();
  renderTasks();
  renderMembers();
  renderHabits();
  renderRewards();
  renderLeaderboard();
  renderReports();
  renderInsights();
  saveState();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  tasks.unshift({
    id: Date.now(),
    text: taskText.value.trim(),
    owner: ownerSelect.value,
    area: areaSelect.value,
    priority: Number(prioritySelect.value),
    reminder: reminderSelect.value,
    private: privateInput.checked,
    done: false,
  });
  selectedArea = areaSelect.value;
  taskText.value = "";
  privateInput.checked = false;
  showToast("Задача добавлена");
  renderAll();
});

document.addEventListener("click", (event) => {
  const taskButton = event.target.closest("[data-task]");
  const remindButton = event.target.closest("[data-remind-task]");
  const reassignButton = event.target.closest("[data-reassign-task]");
  const habitButton = event.target.closest("[data-habit]");
  const areaButton = event.target.closest("[data-area]");
  const ownerFilter = event.target.closest("[data-owner-filter]");
  const viewButton = event.target.closest("[data-view]");
  const areaPlanButton = event.target.closest("[data-area-plan]");
  const telegramDigestButton = event.target.closest("[data-telegram-digest]");

  if (taskButton) {
    const id = Number(taskButton.dataset.task);
    const task = tasks.find((item) => item.id === id);
    const member = members.find((item) => item.id === task.owner);
    task.done = !task.done;
    if (task.done && member) {
      member.score += task.priority * 6;
      member.badges += member.role === "Ребенок" ? 1 : 0;
    }
    showToast(task.done ? "Задача закрыта, пузырь сдулся" : "Задача снова открыта");
    renderAll();
  }

  if (remindButton) {
    const id = Number(remindButton.dataset.remindTask);
    const task = tasks.find((item) => item.id === id);
    task.reminder = nextReminder(task.reminder);
    showToast(task.reminder === "none" ? "Напоминание снято" : `Напоминание: ${reminderLabels[task.reminder]}`);
    renderAll();
  }

  if (reassignButton) {
    const id = Number(reassignButton.dataset.reassignTask);
    const task = tasks.find((item) => item.id === id);
    task.owner = nextMemberId(task.owner);
    showToast(`Передано: ${getMemberName(task.owner)}`);
    renderAll();
  }

  if (habitButton) {
    const habit = habits.find((item) => item.id === habitButton.dataset.habit);
    habit.streak += 1;
    showToast("Привычка отмечена");
    renderAll();
  }

  if (areaButton) {
    selectedArea = areaButton.dataset.area;
    areaSelect.value = selectedArea;
    if (viewMode === "map") viewMode = "focus";
    renderAll();
  }

  if (ownerFilter) {
    selectedOwner = ownerFilter.dataset.ownerFilter;
    showToast(selectedOwner === "all" ? "Показана вся семья" : `Фокус: ${ownerFilter.textContent.trim()}`);
    renderAll();
  }

  if (viewButton) {
    viewMode = viewButton.dataset.view;
    if (viewMode === "map") selectedArea = "all";
    if (viewMode === "focus" && selectedArea === "all") selectedArea = areaSelect.value;
    renderAll();
  }

  if (areaPlanButton) {
    const areaName = getAreaName(areaPlanButton.dataset.areaPlan);
    showToast(`Помощник собрал фокус для сферы: ${areaName}`);
  }

  if (telegramDigestButton) {
    const areaName = getAreaName(telegramDigestButton.dataset.telegramDigest);
    showToast(`Черновик Telegram-сводки: ${areaName}`);
  }
});

document.querySelector("#refreshInsights").addEventListener("click", renderInsights);
document.querySelector(".voice-btn").addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    inferTaskFromSpeech("вынести мусор вечером");
    taskText.focus();
    showToast("Голосовой API недоступен, создан демо-черновик");
    return;
  }

  if (!recognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "ru-RU";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.addEventListener("result", (event) => {
      const transcript = event.results[0][0].transcript;
      inferTaskFromSpeech(transcript);
      showToast("Голос распознан как черновик задачи");
    });
    recognition.addEventListener("end", () => {
      document.querySelector(".voice-btn").classList.remove("listening");
    });
    recognition.addEventListener("error", () => {
      document.querySelector(".voice-btn").classList.remove("listening");
      showToast("Не удалось распознать голос");
    });
  }

  document.querySelector(".voice-btn").classList.add("listening");
  showToast("Слушаю задачу");
  recognition.start();
});

restoreState();
initSelects();
areaSelect.value = selectedArea === "all" ? "home" : selectedArea;
renderAll();
