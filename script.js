/* Paws & Care keeps the whole household on this device, with no server account needed. */
(() => {
  "use strict";

  const STORAGE_KEY = "paws-and-care-data-v1";
  const CARE_STARTERS = [
    { id: "fresh-water", label: "Refresh water bowls", icon: "💧" },
    { id: "litter", label: "Scoop the litter box", icon: "🧹" },
    { id: "playtime", label: "Playtime & cuddles", icon: "🧶" },
    { id: "medication", label: "Daily medication", icon: "💊" }
  ];
  const byId = (id) => document.getElementById(id);
  const dialog = byId("appDialog");
  const dialogContent = byId("dialogContent");
  const today = localDateKey(new Date());
  let storageAvailable = true;
  let state = loadState();
  let activeView = "dashboard";
  let pendingPhoto = null;
  let photoPending = false;
  let photoRequest = 0;
  let feedingFilter = "all";
  let careFilter = "all";

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function uid(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function starterPets() {
    return [
      {
        id: "onyx", name: "Onyx", age: "3 years", birthday: "2023-04-12", breed: "Calico shorthair",
        gender: "Female", weight: 9.2, photo: "", emoji: "🐈",
        meals: [
          { id: "onyx-breakfast", name: "Breakfast", time: "08:00", food: "Wet food" },
          { id: "onyx-dinner", name: "Dinner", time: "18:00", food: "Wet food & kibble" }
        ],
        appointments: [],
        weights: [{ id: "onyx-weight-initial", date: today, value: 9.2 }],
        careTasks: CARE_STARTERS.map((task) => ({ ...task })),
        completed: {}
      },
      {
        id: "stormi", name: "Stormi", age: "2 years", birthday: "2024-08-03", breed: "Black domestic shorthair",
        gender: "Male", weight: 11.4, photo: "", emoji: "🐈‍⬛",
        meals: [
          { id: "stormi-breakfast", name: "Breakfast", time: "08:30", food: "Kibble" },
          { id: "stormi-dinner", name: "Dinner", time: "18:30", food: "Wet food & kibble" }
        ],
        appointments: [],
        weights: [{ id: "stormi-weight-initial", date: today, value: 11.4 }],
        careTasks: CARE_STARTERS.map((task) => ({ ...task })),
        completed: {}
      }
    ];
  }

  function defaultSettings() {
    return { parentName: "", theme: "light", reminderDays: 7 };
  }

  function normalizeSettings(settings) {
    const defaults = defaultSettings();
    return {
      parentName: typeof settings?.parentName === "string" ? settings.parentName : defaults.parentName,
      theme: settings?.theme === "dark" ? "dark" : "light",
      reminderDays: Number.isInteger(Number(settings?.reminderDays)) && Number(settings?.reminderDays) > 0
        ? Number(settings.reminderDays)
        : defaults.reminderDays
    };
  }

  function normalizePet(pet) {
    const starters = CARE_STARTERS.map((task) => ({ ...task }));
    return {
      ...pet,
      meals: Array.isArray(pet.meals) ? pet.meals : [],
      appointments: Array.isArray(pet.appointments) ? pet.appointments : [],
      weights: Array.isArray(pet.weights) ? pet.weights : [],
      careTasks: Array.isArray(pet.careTasks) ? pet.careTasks : starters,
      completed: pet.completed && typeof pet.completed === "object" ? pet.completed : {},
      emoji: pet.emoji || "🐾"
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { pets: starterPets(), settings: defaultSettings() };
      const parsed = JSON.parse(saved);
      if (!parsed || !Array.isArray(parsed.pets)) throw new Error("Saved pet-care data has an unexpected format.");
      return { pets: parsed.pets.map(normalizePet), settings: normalizeSettings(parsed.settings) };
    } catch (error) {
      storageAvailable = false;
      console.error("Could not load saved Paws & Care data:", error);
      window.setTimeout(() => showToast("Saved data could not be read. Changes will stay in memory until storage is available.", true), 0);
      return { pets: starterPets(), settings: defaultSettings() };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageAvailable = true;
      return true;
    } catch (error) {
      storageAvailable = false;
      console.error("Could not save Paws & Care data:", error);
      showToast("Could not save to this browser. Check available storage or browser privacy settings.", true);
      return false;
    }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function petById(id) {
    return state.pets.find((pet) => pet.id === id);
  }

  function formatDate(dateString, options = { month: "short", day: "numeric", year: "numeric" }) {
    if (!dateString) return "Not set";
    const date = new Date(`${dateString}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "Not set";
    return new Intl.DateTimeFormat("en", options).format(date);
  }

  function dateOffset(dateString) {
    const target = new Date(`${dateString}T00:00:00`);
    const base = new Date(`${today}T00:00:00`);
    return Math.round((target - base) / 86400000);
  }

  function dayLabel(offset) {
    if (offset === 0) return "Today";
    if (offset === 1) return "Tomorrow";
    return `In ${offset} days`;
  }

  function photoMarkup(pet, className = "pet-avatar") {
    if (pet.photo) return `<div class="${className}"><img src="${escapeHtml(pet.photo)}" alt="${escapeHtml(pet.name)}"></div>`;
    const style = pet.id === "onyx" ? "avatar-onyx" : pet.id === "stormi" ? "avatar-stormi" : "avatar-generic";
    const marking = style === "avatar-onyx"
      ? '<path class="illustration-mark" d="m8 16 11 8 10-9-1 13c-5 3-13 2-18-2Z"/><path class="illustration-mark-dark" d="m34 34 8-7 6 8c-4 3-9 4-14 3Z"/>'
      : "";
    return `<div class="${className} ${style}" aria-label="${escapeHtml(pet.name)} illustration">
      <svg viewBox="0 0 56 50" role="presentation"><path class="illustration-base" d="m5 43 3-27 12 9 8-11 8 11 12-9 3 27c-12 8-33 8-46 0Z"/>${marking}<path class="illustration-eye" d="M17 33h.5m21.5 0h.5"/><path class="illustration-nose" d="m26 37 2 2 2-2"/></svg>
    </div>`;
  }

  function emptyState(message, emoji = "🐾") {
    return `<div class="empty-state"><span class="empty-emoji" aria-hidden="true">${emoji}</span>${escapeHtml(message)}</div>`;
  }

  function getReminders() {
    return state.pets.flatMap((pet) => pet.appointments
      .filter((appointment) => {
        const offset = dateOffset(appointment.date);
        return offset >= 0 && offset <= state.settings.reminderDays;
      })
      .map((appointment) => ({ pet, appointment, offset: dateOffset(appointment.date) })))
      .sort((a, b) => a.offset - b.offset);
  }

  function render() {
    applyTheme();
    byId("todayLabel").textContent = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
    byId("feedingDateLabel").textContent = formatDate(today, { weekday: "long", month: "short", day: "numeric" });
    byId("welcomeName").textContent = state.settings.parentName.trim() || "pet parent";
    byId("settingName").value = state.settings.parentName;
    byId("settingTheme").value = state.settings.theme;
    byId("settingReminderDays").value = String(state.settings.reminderDays);
    byId("themeToggle").setAttribute("aria-label", state.settings.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    byId("themeToggle").title = state.settings.theme === "dark" ? "Switch to warm light theme" : "Switch to soft dark theme";
    document.querySelectorAll("[data-view-link]").forEach((button) => {
      if (button.classList.contains("nav-link")) button.classList.toggle("active", button.dataset.viewLink === activeView);
    });
    renderSummary();
    renderDashboardPets();
    renderTasks();
    renderReminders();
    renderPetCards("allPets");
    renderFilterOptions("feedingPetFilter", feedingFilter);
    renderFilterOptions("carePetFilter", careFilter);
    renderFeeding();
    renderHealth();
    renderCare();
    renderWeights();
    byId("reminderCount").textContent = String(getReminders().length);
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = state.settings.theme === "dark" ? "#171615" : "#faf7f2";
  }

  function renderSummary() {
    const pending = state.pets.reduce((count, pet) => count + pet.meals.filter((meal) => !pet.completed[`${today}:meal:${meal.id}`]).length
      + pet.careTasks.filter((task) => !pet.completed[`${today}:care:${task.id}`]).length, 0);
    const visits = getReminders().length;
    byId("summaryCards").innerHTML = `
      <article class="summary-card"><span class="summary-icon" aria-hidden="true">🐾</span><div><strong>${state.pets.length}</strong><p>Lovely pets</p></div></article>
      <article class="summary-card"><span class="summary-icon" aria-hidden="true">✓</span><div><strong>${pending}</strong><p>Care tasks today</p></div></article>
      <article class="summary-card"><span class="summary-icon" aria-hidden="true">◷</span><div><strong>${visits}</strong><p>Visits within ${state.settings.reminderDays} days</p></div></article>`;
  }

  function petCard(pet) {
    const weight = Number.isFinite(Number(pet.weight)) && Number(pet.weight) > 0 ? `${escapeHtml(pet.weight)} lb` : "Not set";
    const details = [
      ["Age", pet.age || "Not set"],
      ["Birthday", formatDate(pet.birthday, { month: "short", day: "numeric" })],
      ["Gender", pet.gender || "Not set"],
      ["Weight", weight]
    ];
    return `<article class="pet-card">
      <div class="pet-card-top">${photoMarkup(pet)}<div class="pet-heading"><h3>${escapeHtml(pet.name)} <span aria-hidden="true">${escapeHtml(pet.emoji)}</span></h3><p>${escapeHtml(pet.breed || "Breed not set")}</p></div></div>
      <div class="pet-details">${details.map(([label, value]) => `<div class="detail-item">${escapeHtml(label)}<strong>${escapeHtml(value)}</strong></div>`).join("")}</div>
      <div class="pet-actions">
        <button class="button button-soft button-small" type="button" data-action="edit-pet" data-pet-id="${escapeHtml(pet.id)}">Edit profile</button>
        <button class="button button-soft button-small" type="button" data-action="add-weight" data-pet-id="${escapeHtml(pet.id)}">＋ Weight</button>
        <button class="button button-danger button-small" type="button" data-action="delete-pet" data-pet-id="${escapeHtml(pet.id)}">Delete</button>
      </div>
    </article>`;
  }

  function renderPetCards(targetId) {
    const target = byId(targetId);
    if (!state.pets.length) {
      target.innerHTML = emptyState("Your pet family is ready to grow. Add your first pet to get started.", "🐶");
      return;
    }
    const pets = targetId === "dashboardPets" ? state.pets.slice(0, 4) : state.pets;
    target.innerHTML = pets.map(petCard).join("");
  }

  function renderDashboardPets() { renderPetCards("dashboardPets"); }

  function renderTasks() {
    const taskItems = state.pets.flatMap((pet) => [
      ...pet.meals.map((meal) => ({
        key: `${today}:meal:${meal.id}`, label: meal.name, pet,
        detail: `${meal.time} · Meal`, action: "toggle-meal", id: meal.id
      })),
      ...pet.careTasks.map((task) => ({
        key: `${today}:care:${task.id}`, label: task.label, pet,
        detail: task.icon || "✨", action: "toggle-care", id: task.id
      }))
    ]).slice(0, 8);
    byId("todayTasks").innerHTML = taskItems.length ? taskItems.map((item) => {
      const done = Boolean(item.pet.completed[item.key]);
      return `<label class="task-row ${done ? "done" : ""}"><input type="checkbox" data-action="${item.action}" data-pet-id="${escapeHtml(item.pet.id)}" data-item-id="${escapeHtml(item.id)}" ${done ? "checked" : ""}><span>${escapeHtml(item.label)}</span><span class="task-pet">${escapeHtml(item.pet.name)} · ${escapeHtml(item.detail)}</span></label>`;
    }).join("") : emptyState("Add a pet to start a happy daily routine.", "🌼");
  }

  function renderReminders() {
    const reminders = getReminders();
    byId("upcomingReminders").innerHTML = reminders.length ? reminders.slice(0, 4).map(({ pet, appointment, offset }) => `
      <div class="reminder-item"><span class="reminder-dot"></span><div><strong>${escapeHtml(appointment.title)} · ${escapeHtml(pet.name)}</strong><p>${dayLabel(offset)} · ${formatDate(appointment.date)}${appointment.time ? ` at ${escapeHtml(appointment.time)}` : ""}</p></div></div>
    `).join("") : emptyState(`Nothing coming up in the next ${state.settings.reminderDays} days. Enjoy the extra cuddle time!`, "🐾");
  }

  function renderFilterOptions(selectId, selected) {
    const select = byId(selectId);
    if (!select) return;
    select.innerHTML = `<option value="all">All pets</option>${state.pets.map((pet) => `<option value="${escapeHtml(pet.id)}">${escapeHtml(pet.name)}</option>`).join("")}`;
    select.value = petById(selected) ? selected : "all";
  }

  function filteredPets(filter) {
    return filter === "all" ? state.pets : state.pets.filter((pet) => pet.id === filter);
  }

  function renderFeeding() {
    const pets = filteredPets(feedingFilter);
    if (!pets.length) {
      byId("feedingContent").innerHTML = emptyState("Add a pet before creating a feeding schedule.", "🥣");
      return;
    }
    byId("feedingContent").innerHTML = `<div class="feeding-grid">${pets.map((pet) => {
      const meals = [...pet.meals].sort((a, b) => a.time.localeCompare(b.time));
      return `<section class="card meal-card">
        <div class="meal-card-header"><h3>${escapeHtml(pet.emoji)} ${escapeHtml(pet.name)}'s meals</h3><span>${meals.filter((meal) => pet.completed[`${today}:meal:${meal.id}`]).length}/${meals.length} done today</span></div>
        ${meals.length ? meals.map((meal) => {
          const done = Boolean(pet.completed[`${today}:meal:${meal.id}`]);
          return `<div class="meal-row ${done ? "complete" : ""}">
            <span class="meal-time">${escapeHtml(meal.time)}</span><span class="meal-name">${escapeHtml(meal.name)}${meal.food ? ` · ${escapeHtml(meal.food)}` : ""}</span>
            <label class="meal-check"><input type="checkbox" data-action="toggle-meal" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(meal.id)}" ${done ? "checked" : ""}><span>Done</span></label>
            <div class="meal-card-actions"><button class="icon-text-button" type="button" data-action="edit-meal" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(meal.id)}">Edit</button><button class="icon-text-button" type="button" data-action="delete-meal" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(meal.id)}">Remove</button></div>
          </div>`;
        }).join("") : emptyState("No meals scheduled yet. Add a meal to get started.", "🍽️")}
      </section>`;
    }).join("")}</div>`;
  }

  function renderHealth() {
    const appointments = state.pets.flatMap((pet) => pet.appointments.map((appointment) => ({ pet, appointment })))
      .sort((a, b) => a.appointment.date.localeCompare(b.appointment.date));
    byId("healthContent").innerHTML = appointments.length ? appointments.map(({ pet, appointment }) => {
      const date = new Date(`${appointment.date}T12:00:00`);
      return `<article class="card appointment-card">
        <div class="appointment-date"><b>${Number.isNaN(date.getTime()) ? "—" : date.getDate()}</b><span>${Number.isNaN(date.getTime()) ? "Date" : new Intl.DateTimeFormat("en", { month: "short" }).format(date)}</span></div>
        <div class="appointment-info"><h3>${escapeHtml(appointment.title)}</h3><p>${escapeHtml(pet.name)}${appointment.time ? ` · ${escapeHtml(appointment.time)}` : ""}${appointment.notes ? ` · ${escapeHtml(appointment.notes)}` : ""}</p></div>
        <span class="type-chip">${escapeHtml(appointment.type === "vaccine" ? "Vaccination" : "Vet visit")}</span>
        <div class="appointment-actions"><button class="icon-text-button" type="button" data-action="edit-appointment" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(appointment.id)}">Edit</button><button class="icon-text-button" type="button" data-action="delete-appointment" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(appointment.id)}">Remove</button></div>
      </article>`;
    }).join("") : emptyState("No visits on the calendar yet. Add an appointment or vaccine date to remember it.", "🩺");
  }

  function renderCare() {
    const pets = filteredPets(careFilter);
    byId("careContent").innerHTML = pets.length ? `<div class="care-grid">${pets.map((pet) => `
      <section class="card care-card"><div class="care-card-top">${photoMarkup(pet)}<div><h3>${escapeHtml(pet.name)}</h3><p>Today's little routines</p></div></div>
        <div class="care-check-list">${pet.careTasks.map((task) => {
          const done = Boolean(pet.completed[`${today}:care:${task.id}`]);
          return `<div class="care-check ${done ? "done" : ""}"><input id="care-${escapeHtml(pet.id)}-${escapeHtml(task.id)}" type="checkbox" data-action="toggle-care" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(task.id)}" ${done ? "checked" : ""}><label for="care-${escapeHtml(pet.id)}-${escapeHtml(task.id)}"><span aria-hidden="true">${escapeHtml(task.icon || "✨")}</span> ${escapeHtml(task.label)}</label>${task.custom ? `<button class="care-custom-remove" type="button" data-action="delete-care-task" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(task.id)}" aria-label="Remove ${escapeHtml(task.label)}">×</button>` : ""}</div>`;
        }).join("")}</div></section>
    `).join("")}</div>` : emptyState("Add a pet to build a loving daily checklist.", "✨");
  }

  function renderWeights() {
    const pets = filteredPets(careFilter);
    byId("weightContent").innerHTML = pets.length ? pets.map((pet) => {
      const entries = [...pet.weights].sort((a, b) => a.date.localeCompare(b.date));
      const max = Math.max(1, ...entries.map((entry) => Number(entry.value) || 0));
      const min = Math.min(0, ...entries.map((entry) => Number(entry.value) || 0));
      const range = Math.max(max - min, 1);
      const bars = entries.slice(-8).map((entry) => {
        const height = Math.max(10, Math.round(((Number(entry.value) - min) / range) * 100));
        return `<div class="weight-bar-wrap"><span class="weight-value">${escapeHtml(entry.value)} lb</span><div class="weight-bar" style="height:${height}px" title="${escapeHtml(entry.value)} lb"></div><time class="weight-date">${escapeHtml(formatDate(entry.date, { month: "short", day: "numeric" }))}</time></div>`;
      }).join("");
      return `<section class="card weight-panel" style="margin-bottom:13px"><div class="section-heading"><div><h3>${escapeHtml(pet.name)}'s weight</h3><p class="subheading">${entries.length ? `Latest: ${escapeHtml(entries[entries.length - 1].value)} lb` : "No weigh-ins recorded yet"}</p></div><button class="button button-soft button-small" type="button" data-action="add-weight" data-pet-id="${escapeHtml(pet.id)}">＋ Record</button></div>
        ${entries.length ? `<div class="weight-history" aria-label="Weight history bar chart">${bars}</div><div class="weight-entries">${entries.slice().reverse().slice(0, 5).map((entry) => `<div class="weight-entry"><span aria-hidden="true">⚖️</span><strong>${escapeHtml(entry.value)} lb</strong><time>${escapeHtml(formatDate(entry.date))}</time><button class="icon-text-button" type="button" data-action="delete-weight" data-pet-id="${escapeHtml(pet.id)}" data-item-id="${escapeHtml(entry.id)}">Remove</button></div>`).join("")}</div>` : emptyState("Add a weight to start tracking their progress.", "⚖️")}
      </section>`;
    }).join("") : emptyState("Add a pet to track their weight.", "⚖️");
  }

  function openDialog(title, subtitle, formMarkup = "") {
    dialogContent.innerHTML = `<form id="appForm" novalidate><div class="dialog-inner">
      <div class="dialog-heading"><div><h2 id="dialogTitle">${escapeHtml(title)}</h2><p>${escapeHtml(subtitle)}</p></div><button class="dialog-close" type="button" data-action="close-dialog" aria-label="Close dialog">×</button></div>
      ${formMarkup}<p class="form-error" id="formError" role="alert"></p>
      <div class="dialog-actions"><button class="button button-soft" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Save changes</button></div>
    </div></form>`;
    if (!dialog.open) dialog.showModal();
  }

  function field(label, name, value = "", type = "text", required = false, extra = "") {
    const requiredAttr = required ? "required" : "";
    const valueAttr = type === "file" ? "" : `value="${escapeHtml(value)}"`;
    return `<div class="form-field"><label for="field-${name}">${escapeHtml(label)}${required ? " *" : ""}</label><input id="field-${name}" name="${name}" type="${type}" ${valueAttr} ${requiredAttr} ${extra}></div>`;
  }

  function petOptions(selectedId) {
    return state.pets.map((pet) => `<option value="${escapeHtml(pet.id)}" ${pet.id === selectedId ? "selected" : ""}>${escapeHtml(pet.name)}</option>`).join("");
  }

  function showPetForm(pet) {
    pendingPhoto = null;
    photoPending = false;
    photoRequest += 1;
    const editing = Boolean(pet);
    openDialog(editing ? "Edit pet profile" : "Welcome a pet", editing ? "Keep their little details up to date." : "Let's add a new member to your family.");
    const form = byId("appForm");
    form.dataset.formType = "pet";
    form.dataset.petId = pet ? pet.id : "";
    form.innerHTML = `<div class="dialog-inner">
      <div class="dialog-heading"><div><h2 id="dialogTitle">${editing ? "Edit pet profile" : "Welcome a pet"}</h2><p>${editing ? "Keep their little details up to date." : "Let's add a new member to your family."}</p></div><button class="dialog-close" type="button" data-action="close-dialog" aria-label="Close dialog">×</button></div>
      <div class="form-grid">
        ${field("Pet's name", "name", pet?.name || "", "text", true, 'maxlength="50"')}
        ${field("Age", "age", pet?.age || "", "text", false, 'maxlength="40" placeholder="e.g. 3 years"')}
        ${field("Birthday", "birthday", pet?.birthday || "", "date")}
        ${field("Breed", "breed", pet?.breed || "", "text", false, 'maxlength="60"')}
        <div class="form-field"><label for="field-gender">Gender</label><select id="field-gender" name="gender"><option value="">Choose one</option><option ${pet?.gender === "Female" ? "selected" : ""}>Female</option><option ${pet?.gender === "Male" ? "selected" : ""}>Male</option><option ${pet?.gender === "Unknown" ? "selected" : ""}>Unknown</option></select></div>
        ${field("Current weight (lb)", "weight", pet?.weight || "", "number", false, 'min="0.1" max="500" step="0.1"')}
        ${field("Choose a photo from your computer", "photo", "", "file", false, 'accept="image/*"')}
        <div class="form-field"><label for="field-emoji">Profile icon</label><select id="field-emoji" name="emoji">${["🐈", "🐈‍⬛", "🐕", "🐇", "🐹", "🐦", "🐢", "🐾"].map((emoji) => `<option value="${emoji}" ${pet?.emoji === emoji ? "selected" : ""}>${emoji}</option>`).join("")}</select></div>
        <div class="form-field full photo-preview-row" id="selectedPhotoPreview" hidden><img id="selectedPhotoImage" alt=""><span class="form-help">New photo preview</span></div>
        ${pet?.photo ? `<div class="form-field full"><div class="photo-preview-row"><img src="${escapeHtml(pet.photo)}" alt="Current photo of ${escapeHtml(pet.name)}"><label class="photo-remove"><input type="checkbox" name="removePhoto"> Remove current photo</label></div></div>` : ""}
        <div class="form-field full"><span class="form-help">Photos stay on this device. Large images are gently resized in your browser before saving.</span></div>
      </div>
      <p class="form-error" id="formError" role="alert"></p><div class="dialog-actions"><button class="button button-soft" type="button" data-action="close-dialog">Cancel</button><button class="button button-primary" type="submit">Save pet</button></div>
    </div>`;
  }

  function showMealForm(pet, meal) {
    if (!state.pets.length) { showToast("Add a pet before creating a feeding schedule.", true); return; }
    const editing = Boolean(meal);
    const content = `<div class="form-grid">
      <div class="form-field"><label for="field-petId">Pet</label><select id="field-petId" name="petId">${petOptions(pet?.id)}</select></div>
      ${field("Meal name", "name", meal?.name || "", "text", true, 'maxlength="50" placeholder="Breakfast"')}
      ${field("Time", "time", meal?.time || "08:00", "time", true)}
      ${field("Food or notes", "food", meal?.food || "", "text", false, 'maxlength="100" placeholder="Wet food"')}
    </div>`;
    openDialog(editing ? "Edit mealtime" : "Add a mealtime", "Set a gentle reminder for their bowl.", content);
    byId("appForm").dataset.formType = "meal";
    byId("appForm").dataset.petId = editing ? pet.id : "";
    byId("appForm").dataset.sourcePetId = pet.id;
    byId("appForm").dataset.itemId = meal?.id || "";
  }

  function showAppointmentForm(pet, appointment) {
    if (!state.pets.length) { showToast("Add a pet before scheduling a visit.", true); return; }
    const editing = Boolean(appointment);
    const content = `<div class="form-grid">
      <div class="form-field"><label for="field-petId">Pet</label><select id="field-petId" name="petId">${petOptions(pet?.id)}</select></div>
      <div class="form-field"><label for="field-type">Visit type</label><select id="field-type" name="type"><option value="appointment" ${appointment?.type !== "vaccine" ? "selected" : ""}>Vet appointment</option><option value="vaccine" ${appointment?.type === "vaccine" ? "selected" : ""}>Vaccination</option></select></div>
      ${field("Title", "title", appointment?.title || "", "text", true, 'maxlength="80" placeholder="Annual check-up"')}
      ${field("Date", "date", appointment?.date || today, "date", true)}
      ${field("Time", "time", appointment?.time || "", "time")}
      <div class="form-field full"><label for="field-notes">Notes</label><textarea id="field-notes" name="notes" maxlength="240" placeholder="Anything to remember?">${escapeHtml(appointment?.notes || "")}</textarea></div>
    </div>`;
    openDialog(editing ? "Edit a visit" : "Add a visit", "Keep their health calendar close at paw.", content);
    byId("appForm").dataset.formType = "appointment";
    byId("appForm").dataset.petId = editing ? pet.id : "";
    byId("appForm").dataset.sourcePetId = pet.id;
    byId("appForm").dataset.itemId = appointment?.id || "";
  }

  function showWeightForm(pet) {
    if (!state.pets.length) { showToast("Add a pet before recording weight.", true); return; }
    const content = `<div class="form-grid"><div class="form-field"><label for="field-petId">Pet</label><select id="field-petId" name="petId">${petOptions(pet?.id)}</select></div>
      ${field("Weight (lb)", "value", pet?.weight || "", "number", true, 'min="0.1" max="500" step="0.1"')}
      ${field("Date", "date", today, "date", true)}</div>`;
    openDialog("Record a weight", "A tiny check-in can tell a lovely story over time.", content);
    byId("appForm").dataset.formType = "weight";
    byId("appForm").dataset.petId = pet.id;
  }

  function showCareTaskForm(pet) {
    if (!state.pets.length) { showToast("Add a pet before adding a care task.", true); return; }
    const content = `<div class="form-grid"><div class="form-field"><label for="field-petId">Pet</label><select id="field-petId" name="petId">${petOptions(pet?.id)}</select></div>
      ${field("Task", "label", "", "text", true, 'maxlength="70" placeholder="Brush their coat"')}</div>`;
    openDialog("Add a care task", "Make room for another little act of love.", content);
    byId("appForm").dataset.formType = "care-task";
    byId("appForm").dataset.petId = pet.id;
  }

  function formError(message) {
    const error = byId("formError");
    error.textContent = message;
    error.classList.add("visible");
  }

  function submitForm(form) {
    const data = new FormData(form);
    const type = form.dataset.formType;
    const petId = data.get("petId") || form.dataset.petId;
    const pet = petById(petId);
    const sourcePet = petById(form.dataset.sourcePetId || petId);
    const itemId = form.dataset.itemId;
    if (type !== "pet" && (!pet || !sourcePet)) { formError("Choose a pet to continue."); return; }

    if (type === "pet") {
      const name = String(data.get("name") || "").trim();
      const weightValue = String(data.get("weight") || "").trim();
      if (photoPending) { formError("Your photo is still being prepared. Please wait a moment, then save again."); return; }
      if (!name) { formError("Please enter a name for your pet."); return; }
      if (weightValue && (!Number.isFinite(Number(weightValue)) || Number(weightValue) <= 0)) { formError("Enter a weight greater than zero, or leave it blank."); return; }
      const current = petById(form.dataset.petId);
      const item = {
        id: current?.id || uid("pet"), name, age: String(data.get("age") || "").trim(),
        birthday: String(data.get("birthday") || ""), breed: String(data.get("breed") || "").trim(),
        gender: String(data.get("gender") || ""), weight: weightValue ? Number(weightValue) : "",
        photo: pendingPhoto !== null ? pendingPhoto : data.get("removePhoto") ? "" : current?.photo || "", emoji: String(data.get("emoji") || "🐾"),
        meals: current?.meals || [], appointments: current?.appointments || [],
        weights: current?.weights || [], careTasks: current?.careTasks || CARE_STARTERS.map((task) => ({ ...task })),
        completed: current?.completed || {}
      };
      if (current) {
        const previousWeight = Number(current.weight);
        Object.assign(current, item);
        if (weightValue && Number(weightValue) !== previousWeight) {
          current.weights.push({ id: uid("weight"), date: today, value: Number(weightValue) });
        }
      }
      else {
        state.pets.push(item);
        if (weightValue) item.weights.push({ id: uid("weight"), date: today, value: Number(weightValue) });
      }
      pendingPhoto = null;
    } else if (type === "meal") {
      const name = String(data.get("name") || "").trim();
      const time = String(data.get("time") || "");
      if (!name || !time) { formError("Add a meal name and time."); return; }
      const record = { id: itemId || uid("meal"), name, time, food: String(data.get("food") || "").trim() };
      if (itemId) {
        if (!sourcePet.meals.some((meal) => meal.id === itemId)) { formError("That meal no longer exists. Close this form and try again."); return; }
        sourcePet.meals = sourcePet.meals.filter((meal) => meal.id !== itemId);
        pet.meals.push(record);
      }
      else pet.meals.push(record);
    } else if (type === "appointment") {
      const title = String(data.get("title") || "").trim();
      const date = String(data.get("date") || "");
      if (!title || !date) { formError("Add a title and date for this visit."); return; }
      const record = { id: itemId || uid("visit"), title, date, time: String(data.get("time") || ""), type: String(data.get("type") || "appointment"), notes: String(data.get("notes") || "").trim() };
      if (itemId) {
        if (!sourcePet.appointments.some((appointment) => appointment.id === itemId)) { formError("That visit no longer exists. Close this form and try again."); return; }
        sourcePet.appointments = sourcePet.appointments.filter((appointment) => appointment.id !== itemId);
        pet.appointments.push(record);
      }
      else pet.appointments.push(record);
    } else if (type === "weight") {
      const value = Number(data.get("value"));
      const date = String(data.get("date") || "");
      if (!Number.isFinite(value) || value <= 0 || !date) { formError("Enter a valid weight and date."); return; }
      pet.weights.push({ id: uid("weight"), date, value });
      pet.weight = value;
    } else if (type === "care-task") {
      const label = String(data.get("label") || "").trim();
      if (!label) { formError("Give your care task a name."); return; }
      pet.careTasks.push({ id: uid("care"), label, icon: "💖", custom: true });
    }

    const saved = saveState();
    dialog.close();
    pendingPhoto = null;
    render();
    if (saved) showToast(type === "pet" ? "Pet profile saved with love." : "Your changes are saved.");
  }

  function showToast(message, isError = false) {
    const region = byId("toastRegion");
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " error" : ""}`;
    toast.textContent = message;
    region.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3500);
  }

  function preparePhoto(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("error", () => reject(new Error("That image could not be read. Try another file.")));
      reader.addEventListener("load", () => {
        const image = new Image();
        image.addEventListener("error", () => reject(new Error("That image could not be opened. Try another file.")));
        image.addEventListener("load", () => {
          try {
            const maxSide = 1400;
            const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Image editing is not available in this browser.");
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            let result = canvas.toDataURL("image/webp", 0.84);
            if (!result.startsWith("data:image/webp")) result = canvas.toDataURL("image/jpeg", 0.84);
            resolve(result);
          } catch (error) {
            reject(error);
          }
        });
        image.src = String(reader.result);
      });
      reader.readAsDataURL(file);
    });
  }

  function toggleCompletion(petId, itemId, kind, isChecked) {
    const pet = petById(petId);
    if (!pet) return;
    pet.completed[`${today}:${kind}:${itemId}`] = isChecked;
    saveState();
    render();
  }

  function confirmDelete(message) {
    return window.confirm(message);
  }

  function deletePet(pet) {
    if (!confirmDelete(`Delete ${pet.name} and all of their care records? This cannot be undone.`)) return;
    state.pets = state.pets.filter((item) => item.id !== pet.id);
    saveState();
    render();
    showToast(`${pet.name}'s profile was removed.`);
  }

  function handleAction(element) {
    const action = element.dataset.action;
    const pet = petById(element.dataset.petId);
    const itemId = element.dataset.itemId;
    if (action === "close-dialog") { dialog.close(); pendingPhoto = null; }
    if (action === "add-pet") showPetForm(null);
    if (action === "edit-pet" && pet) showPetForm(pet);
    if (action === "delete-pet" && pet) deletePet(pet);
    if (action === "add-meal") showMealForm(petById(feedingFilter) || state.pets[0], null);
    if (action === "edit-meal" && pet) showMealForm(pet, pet.meals.find((meal) => meal.id === itemId));
    if (action === "delete-meal" && pet && confirmDelete("Remove this meal from the schedule?")) {
      pet.meals = pet.meals.filter((meal) => meal.id !== itemId);
      saveState(); render(); showToast("Mealtime removed.");
    }
    if (action === "add-appointment") showAppointmentForm(petById(careFilter) || state.pets[0], null);
    if (action === "edit-appointment" && pet) showAppointmentForm(pet, pet.appointments.find((appointment) => appointment.id === itemId));
    if (action === "delete-appointment" && pet && confirmDelete("Remove this visit from the calendar?")) {
      pet.appointments = pet.appointments.filter((appointment) => appointment.id !== itemId);
      saveState(); render(); showToast("Visit removed from the calendar.");
    }
    if (action === "add-weight") showWeightForm(pet || petById(careFilter) || state.pets[0]);
    if (action === "delete-weight" && pet && confirmDelete("Remove this weight entry?")) {
      pet.weights = pet.weights.filter((entry) => entry.id !== itemId);
      saveState(); render(); showToast("Weight entry removed.");
    }
    if (action === "add-care-task") showCareTaskForm(petById(careFilter) || state.pets[0]);
    if (action === "delete-care-task" && pet && confirmDelete("Remove this task from the daily checklist?")) {
      pet.careTasks = pet.careTasks.filter((task) => task.id !== itemId);
      saveState(); render(); showToast("Care task removed.");
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const viewLink = target.closest("[data-view-link]");
    if (viewLink) {
      event.preventDefault();
      activeView = viewLink.dataset.viewLink;
      document.querySelectorAll(".view").forEach((view) => {
        const active = view.id === `view-${activeView}`;
        view.classList.toggle("active", active);
        view.hidden = !active;
      });
      document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.viewLink === activeView));
      closeSidebar();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    const actionElement = target.closest("[data-action]");
    if (actionElement && actionElement.tagName !== "INPUT") handleAction(actionElement);
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target.id === "feedingPetFilter") {
      feedingFilter = target.value; renderFeeding(); return;
    }
    if (target.id === "carePetFilter") {
      careFilter = target.value; renderCare(); renderWeights(); return;
    }
    if (target.type === "checkbox" && target.dataset.action === "toggle-meal") {
      toggleCompletion(target.dataset.petId, target.dataset.itemId, "meal", target.checked);
    }
    if (target.type === "checkbox" && target.dataset.action === "toggle-care") {
      toggleCompletion(target.dataset.petId, target.dataset.itemId, "care", target.checked);
    }
    if (target.name === "photo" && target.files && target.files[0]) {
      const file = target.files[0];
      if (!file.type.startsWith("image/")) {
        photoRequest += 1;
        photoPending = false;
        pendingPhoto = null;
        byId("selectedPhotoPreview").hidden = true;
        formError("Please choose an image file.");
        target.value = "";
        return;
      }
      const request = ++photoRequest;
      photoPending = true;
      pendingPhoto = null;
      preparePhoto(file).then((photo) => {
        if (request !== photoRequest) return;
        pendingPhoto = photo;
        photoPending = false;
        const preview = byId("selectedPhotoPreview");
        const previewImage = byId("selectedPhotoImage");
        previewImage.src = photo;
        previewImage.alt = `Selected photo for ${byId("field-name").value || "pet"}`;
        preview.hidden = false;
        showToast("Photo ready to save.");
      }).catch((error) => {
        if (request !== photoRequest) return;
        photoPending = false;
        console.error("Could not prepare the selected pet photo:", error);
        byId("selectedPhotoPreview").hidden = true;
        formError(error.message || "That photo could not be prepared. Try another image.");
      });
    }
  });

  document.addEventListener("submit", (event) => {
    if (event.target instanceof HTMLFormElement && event.target.id === "appForm") {
      event.preventDefault();
      submitForm(event.target);
    }
  });

  function closeSidebar() {
    byId("sidebar").classList.remove("open");
    byId("sidebarScrim").classList.remove("visible");
    byId("menuToggle").setAttribute("aria-expanded", "false");
  }

  byId("menuToggle").addEventListener("click", () => {
    const open = byId("sidebar").classList.toggle("open");
    byId("sidebarScrim").classList.toggle("visible", open);
    byId("menuToggle").setAttribute("aria-expanded", String(open));
    byId("menuToggle").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
  byId("sidebarScrim").addEventListener("click", closeSidebar);
  byId("themeToggle").addEventListener("click", () => {
    state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
    saveState();
    applyTheme();
    byId("settingTheme").value = state.settings.theme;
    byId("themeToggle").setAttribute("aria-label", state.settings.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    byId("themeToggle").title = state.settings.theme === "dark" ? "Switch to warm light theme" : "Switch to soft dark theme";
  });
  byId("settingsForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.settings = normalizeSettings({
      parentName: String(data.get("parentName") || "").trim(),
      theme: String(data.get("theme") || "light"),
      reminderDays: Number(data.get("reminderDays"))
    });
    const saved = saveState();
    render();
    byId("settingsSaved").textContent = saved ? "Preferences saved on this device." : "Could not save your preferences. Check your browser storage.";
    byId("settingsSaved").classList.toggle("saved", saved);
    if (saved) showToast("Your preferences are saved.");
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) { dialog.close(); pendingPhoto = null; }
  });
  dialog.addEventListener("close", () => { pendingPhoto = null; photoPending = false; photoRequest += 1; });
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue);
        if (Array.isArray(parsed.pets)) {
          state = { pets: parsed.pets.map(normalizePet), settings: normalizeSettings(parsed.settings) };
          render();
          showToast("Pet care updates from another tab are now shown.");
        }
      } catch (error) {
        console.error("Could not sync pet-care data from another tab:", error);
      }
    }
  });

  if (!storageAvailable) document.documentElement.dataset.storageWarning = "true";
  render();
})();
