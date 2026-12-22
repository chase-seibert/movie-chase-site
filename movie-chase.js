"use strict";

const movies = document.querySelector("#movies");
const cards = [...movies.querySelectorAll(".movie")];
const searchBar = document.querySelector("#movie-search");
const searchToggle = document.querySelector("#search-toggle");
const query = document.querySelector("#query");
const feedTitle = document.querySelector("#feed-title");
const browseHeading = feedTitle.textContent;
const detailDialog = document.querySelector("#movie-detail");
const detailActions = document.querySelector("#detail-quick-actions");
const calendarDialog = document.querySelector("#calendar-dialog");
const calendarOptions = [...calendarDialog.querySelectorAll("[data-method]")];
const calendarKey = "movie-chase.calendar";
const ratingPrefix = "movie-chase.rating.";
const storageFallback = new Map();
const notice = document.querySelector("#notice");
let detailCard;
let pendingCalendar;
let noticeTimer;

function readSetting(key) {
  if (storageFallback.has(key)) return storageFallback.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value);
    storageFallback.delete(key);
    return true;
  } catch {
    storageFallback.set(key, value);
    return false;
  }
}

function announce(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3200);
}

function setSearch(expanded) {
  searchBar.hidden = !expanded;
  searchToggle.setAttribute("aria-expanded", String(expanded));
  searchToggle.setAttribute("aria-label", expanded ? "Close search" : "Search movies");
  searchToggle.querySelector("svg").toggleAttribute("hidden", expanded);
  searchToggle.querySelector("span").hidden = !expanded;
  if (expanded) {
    query.focus();
  } else {
    query.value = "";
    filterTrailers();
    searchToggle.focus();
  }
}

function searchText(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function filterTrailers() {
  const term = searchText(query.value.trim());
  let count = 0;
  for (const card of cards) {
    card.hidden = !searchText(card.dataset.title).includes(term);
    if (!card.hidden) count += 1;
  }
  feedTitle.textContent = term ? "Search results" : browseHeading;
  document.querySelector("#feed-count").textContent = term ? `${count} of ${cards.length}` : "";
  document.querySelector("#empty").hidden = count > 0;
}

function ratingFor(card) {
  const score = Number(readSetting(ratingPrefix + card.id));
  return score === 1 || score === 2 ? score : 0;
}

function refreshRating(card) {
  const score = ratingFor(card);
  const buttons = [card.querySelector('[data-action="rate"]')];
  if (detailCard === card && detailDialog.open) {
    buttons.push(detailActions.querySelector('[data-action="rate"]'));
  }
  for (const button of buttons) {
    button.querySelector(".rating-count").textContent = score;
    button.classList.toggle("rated", score > 0);
    button.setAttribute("aria-label", `Thumbs up for ${card.dataset.title}, ${score} out of 2`);
  }
}

function cycleRating(card) {
  const next = (ratingFor(card) + 1) % 3;
  if (!writeSetting(ratingPrefix + card.id, String(next))) {
    announce("This browser can remember ratings for this visit.");
  }
  refreshRating(card);
}

function showMovie(card) {
  detailCard = card;
  document.querySelector("#movie-title").textContent = card.dataset.title;
  document.querySelector("#movie-date").textContent = card.dataset.date;
  document.querySelector("#movie-description").textContent = card.dataset.description;
  document.querySelector("#trailer-link").href = card.dataset.trailer;
  detailActions.replaceChildren(...card.querySelector(".movie-actions").cloneNode(true).children);
  detailDialog.showModal();
}

function calendarMethod() {
  return calendarOptions.find(option => option.dataset.method === readSetting(calendarKey));
}

function chooseCalendar(card) {
  pendingCalendar = card;
  document.querySelector("#calendar-title").textContent = card ? "Choose a calendar" : "Calendar settings";
  const selected = calendarMethod();
  for (const option of calendarOptions) {
    option.classList.toggle("rated", option === selected);
    option.setAttribute("aria-pressed", String(option === selected));
  }
  calendarDialog.showModal();
  (selected || calendarOptions[0]).focus();
}

function openCalendar(card, method) {
  const link = document.createElement("a");
  if (method === "google") {
    link.href = card.dataset.google;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  } else {
    link.href = card.dataset.ics;
    if (method === "ics") link.download = `${card.id}.ics`;
  }
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
}

function movieAction(event, card) {
  const button = event.target.closest("[data-action]");
  if (!button || !card || button.disabled) return;
  if (button.dataset.action === "detail") showMovie(card);
  if (button.dataset.action === "rate") cycleRating(card);
  if (button.dataset.action === "calendar" && card.dataset.ics) {
    const method = calendarMethod();
    if (method) {
      openCalendar(card, method.dataset.method);
    } else {
      chooseCalendar(card);
    }
  }
}

searchToggle.addEventListener("click", () => setSearch(searchBar.hidden));
query.addEventListener("input", filterTrailers);
query.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    event.preventDefault();
    setSearch(false);
  }
});
movies.addEventListener("click", event => movieAction(event, event.target.closest(".movie")));
movies.addEventListener("error", event => {
  if (event.target instanceof HTMLImageElement) event.target.hidden = true;
}, true);
detailActions.addEventListener("click", event => movieAction(event, detailCard));
document.querySelector("#calendar-settings").addEventListener("click", () => chooseCalendar(null));
document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
calendarDialog.addEventListener("click", event => {
  const method = event.target.closest("[data-method]");
  if (!method) return;
  const stored = writeSetting(calendarKey, method.dataset.method);
  const card = pendingCalendar;
  calendarDialog.close();
  if (!stored) announce("This browser can remember your calendar choice for this visit.");
  else if (!card) announce(`Calendar set to ${method.querySelector("strong").textContent}.`);
  if (card) openCalendar(card, method.dataset.method);
});
window.addEventListener("storage", event => {
  if (event.key === null || event.key.startsWith(ratingPrefix)) cards.forEach(refreshRating);
});
cards.forEach(card => {
  const image = card.querySelector("img");
  if (image?.complete && !image.naturalWidth) image.hidden = true;
  refreshRating(card);
});
