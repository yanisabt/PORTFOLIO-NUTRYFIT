'use strict';

const data = JSON.parse(document.getElementById('video-data').textContent);
const dialog = document.getElementById('video-lightbox');
const modalVideo = document.getElementById('lightbox-player');
const inlineVideos = Array.from(document.querySelectorAll('.film-player video'));
const allVideos = [...inlineVideos, modalVideo];
const universeDialog = document.getElementById('universe-dialog');
const previousFilm = document.getElementById('film-previous');
const nextFilm = document.getElementById('film-next');
const filmPosition = document.getElementById('film-position');
const mediaUrl = path => window.portfolioAssetUrl ? window.portfolioAssetUrl(path) : path;
let playlist = [];
let currentFilm = '';
let lastTrigger;
let indexTrigger;
let restoreIndexFocus = true;

const syncScrollLock = () => document.body.classList.toggle('modal-open', dialog.open || universeDialog.open);
const pauseAll = () => allVideos.forEach(video => video.pause());
const scrollBehavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

for (const video of allVideos) {
  video.addEventListener('play', () => {
    for (const other of allVideos) if (other !== video && !other.paused) other.pause();
  });
}
for (const video of inlineVideos) {
  const play = video.parentElement.querySelector('[data-play]');
  video.controls = false;
  play.hidden = false;
  play.addEventListener('click', async () => {
    video.controls = true;
    play.hidden = true;
    const offlinePath = video.dataset.offlineSrc;
    if (offlinePath && !video.dataset.offlineReady) {
      video.src = mediaUrl(offlinePath);
      video.dataset.offlineReady = 'true';
    }
    try { await video.play(); } catch { video.focus(); }
  });
  video.addEventListener('play', () => { video.controls = true; play.hidden = true; });
  video.addEventListener('ended', () => { video.controls = false; play.hidden = false; });
  video.addEventListener('error', () => { video.controls = true; play.hidden = true; });
}

function showFilm(id) {
  const item = data[id];
  if (!item) return;
  currentFilm = id;
  pauseAll();
  document.getElementById('lightbox-brand').textContent = item.brand;
  document.getElementById('lightbox-title').textContent = item.title;
  document.getElementById('lightbox-direct').href = mediaUrl(item.src);
  modalVideo.poster = item.poster;
  modalVideo.src = mediaUrl(item.src);
  const position = playlist.indexOf(id);
  filmPosition.textContent = `${String(position + 1).padStart(2, '0')} / ${String(playlist.length).padStart(2, '0')}`;
  previousFilm.disabled = position <= 0;
  nextFilm.disabled = position >= playlist.length - 1;
  if (!dialog.open) dialog.showModal();
  syncScrollLock();
  modalVideo.play().catch(() => {});
}

function moveFilm(offset) {
  const next = playlist[playlist.indexOf(currentFilm) + offset];
  if (next) showFilm(next);
}
previousFilm.addEventListener('click', () => moveFilm(-1));
nextFilm.addEventListener('click', () => moveFilm(1));
dialog.addEventListener('keydown', event => {
  if (event.target === modalVideo) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    moveFilm(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

for (const trigger of document.querySelectorAll('[data-open]')) {
  trigger.addEventListener('click', (event) => {
    const item = data[trigger.dataset.open];
    if (!item || typeof dialog.showModal !== 'function') {
      if (trigger.tagName === 'BUTTON' && item) window.location.href = mediaUrl(item.src);
      return;
    }
    event.preventDefault();
    lastTrigger = trigger;
    const category = trigger.closest('[data-category]') || document.querySelector(`[data-category] [data-open="${trigger.dataset.open}"]`)?.closest('[data-category]');
    playlist = category ? [...category.querySelectorAll('[data-open]')].map(link => link.dataset.open) : [trigger.dataset.open];
    showFilm(trigger.dataset.open);
  });
}
dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  modalVideo.pause();
  modalVideo.removeAttribute('src');
  modalVideo.load();
  syncScrollLock();
  lastTrigger?.focus({ preventScroll: true });
});

const filters = Array.from(document.querySelectorAll('[data-filter]'));
const categories = Array.from(document.querySelectorAll('[data-category]'));
const categoryList = document.querySelector('.category-list');
const choices = new Set(['all', ...categories.map(section => section.dataset.category)]);

function selectUniverse(choice, { scroll = true, updateUrl = true } = {}) {
  if (!choices.has(choice)) return;
  if (universeDialog.open) {
    restoreIndexFocus = false;
    universeDialog.close();
    syncScrollLock();
  }
  for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.filter === choice));
  for (const section of categories) {
    section.hidden = choice !== 'all' && section.dataset.category !== choice;
    if (section.hidden) for (const video of section.querySelectorAll('video')) video.pause();
  }
  categoryList.classList.toggle('is-filtered', choice !== 'all');
  document.querySelector('.selected-work').hidden = choice !== 'all';
  const target = choice === 'all' ? document.getElementById('selection') : categories.find(section => !section.hidden);
  const heading = target.querySelector('h2, h3');
  document.querySelector('.filter-status').textContent = choice === 'all'
    ? `Les ${Object.keys(data).length} vidéos sont affichées.`
    : heading.textContent + ' : ' + target.querySelectorAll('video').length + ' vidéos.';
  if (updateUrl) {
    try { history.replaceState(null, '', choice === 'all' ? '#portfolio' : '#' + choice); }
    catch { /* Local file navigation still works when a browser restricts history. */ }
  }
  if (scroll) requestAnimationFrame(() => {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
  });
  scheduleProgress();
}

for (const filter of filters) filter.addEventListener('click', () => selectUniverse(filter.dataset.filter));

for (const trigger of document.querySelectorAll('[data-explore]')) {
  trigger.addEventListener('click', event => {
    if (typeof universeDialog.showModal !== 'function') return;
    event.preventDefault();
    indexTrigger = trigger;
    restoreIndexFocus = true;
    pauseAll();
    universeDialog.showModal();
    universeDialog.scrollTop = 0;
    syncScrollLock();
  });
}
universeDialog.querySelector('.universe-close').addEventListener('click', () => universeDialog.close());
universeDialog.addEventListener('click', event => {
  const rect = universeDialog.getBoundingClientRect();
  if (event.target === universeDialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) universeDialog.close();
});
universeDialog.addEventListener('close', () => {
  syncScrollLock();
  if (restoreIndexFocus) indexTrigger?.focus({ preventScroll: true });
});
for (const link of document.querySelectorAll('[data-index-jump]')) {
  link.addEventListener('click', () => {
    restoreIndexFocus = false;
    universeDialog.close();
    syncScrollLock();
    const target = document.querySelector(link.getAttribute('href'));
    const heading = target?.querySelector('h2');
    if (heading) requestAnimationFrame(() => { heading.tabIndex = -1; heading.focus({ preventScroll: true }); });
  });
}

const progress = document.querySelector('.reading-progress span');
let progressFrame = 0;
function scheduleProgress() {
  if (progressFrame) return;
  progressFrame = requestAnimationFrame(() => {
    const distance = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0})`;
    progressFrame = 0;
  });
}
addEventListener('scroll', scheduleProgress, { passive: true });
addEventListener('resize', scheduleProgress);
document.querySelector('.more-photos').addEventListener('toggle', scheduleProgress);
function selectFromHash() {
  const category = location.hash.slice(1);
  if (choices.has(category)) selectUniverse(category, { scroll: false, updateUrl: false });
  else if (category === 'portfolio') selectUniverse('all', { scroll: false, updateUrl: false });
}
addEventListener('hashchange', selectFromHash);
selectFromHash();
scheduleProgress();
