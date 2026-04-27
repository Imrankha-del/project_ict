// ============================================================
//  DeadlineIQ — Assignment Deadline Tracker
//  Vanilla JavaScript | No frameworks | localStorage
// ============================================================

// ── STATE ────────────────────────────────────────────────────
let assignments = [];           // master array
let activeFilter = 'all';       // current filter
let activeSort   = 'deadline';  // current sort
let searchQuery  = '';          // search text
let deleteTargetId = null;      // id of item pending deletion
let countdownInterval = null;   // interval reference

// ── DOM REFERENCES ───────────────────────────────────────────
const list          = document.getElementById('assignments-list');
const emptyState    = document.getElementById('empty-state');
const totalCount    = document.getElementById('total-count');
const urgentCount   = document.getElementById('urgent-count');
const doneCount     = document.getElementById('done-count');
const formError     = document.getElementById('form-error');
const searchInput   = document.getElementById('search-input');
const sortSelect    = document.getElementById('sort-select');

// Add form
const inpTitle    = document.getElementById('inp-title');
const inpSubject  = document.getElementById('inp-subject');
const inpDate     = document.getElementById('inp-date');
const inpTime     = document.getElementById('inp-time');
const inpPriority = document.getElementById('inp-priority');
const inpType     = document.getElementById('inp-type');
const inpNotes    = document.getElementById('inp-notes');
const btnAdd      = document.getElementById('btn-add');

// Edit modal
const modalOverlay  = document.getElementById('modal-overlay');
const modalClose    = document.getElementById('modal-close');
const editId        = document.getElementById('edit-id');
const editTitle     = document.getElementById('edit-title');
const editSubject   = document.getElementById('edit-subject');
const editDate      = document.getElementById('edit-date');
const editTime      = document.getElementById('edit-time');
const editPriority  = document.getElementById('edit-priority');
const editType      = document.getElementById('edit-type');
const editNotes     = document.getElementById('edit-notes');
const editCancel    = document.getElementById('edit-cancel');
const editSave      = document.getElementById('edit-save');

// Delete modal
const deleteOverlay    = document.getElementById('delete-overlay');
const deleteCancel     = document.getElementById('delete-cancel');
const deleteConfirm    = document.getElementById('delete-confirm');
const deleteTitleLabel = document.getElementById('delete-title-label');

// ── STORAGE ──────────────────────────────────────────────────
function loadFromStorage() {
  try {
    const stored = localStorage.getItem('deadlineiq_assignments');
    assignments = stored ? JSON.parse(stored) : [];
  } catch (e) {
    assignments = [];
  }
}

function saveToStorage() {
  localStorage.setItem('deadlineiq_assignments', JSON.stringify(assignments));
}

// ── UTILITIES ────────────────────────────────────────────────
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getDeadlineMs(assignment) {
  // Returns timestamp (ms) of the deadline
  return new Date(assignment.date + 'T' + assignment.time).getTime();
}

function getStatus(assignment) {
  if (assignment.done) return 'done';
  const now = Date.now();
  const dl  = getDeadlineMs(assignment);
  if (dl < now) return 'overdue';
  return 'pending';
}

function getCountdownText(assignment) {
  if (assignment.done) return { text: 'Completed', cls: 'done-tag' };

  const now   = Date.now();
  const dl    = getDeadlineMs(assignment);
  const diff  = dl - now;

  if (diff < 0) {
    const ago = Math.abs(diff);
    return { text: 'Overdue by ' + formatDuration(ago), cls: 'overdue' };
  }

  const text = 'Due in ' + formatDuration(diff);
  let cls = 'fine';
  if (diff < 3600000)        cls = 'urgent';   // < 1 hour
  else if (diff < 86400000)  cls = 'soon';     // < 1 day
  else if (diff < 259200000) cls = 'soon';     // < 3 days

  return { text, cls };
}

function formatDuration(ms) {
  const totalSec = Math.floor(ms / 1000);
  const days  = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins  = Math.floor((totalSec % 3600) / 60);
  const secs  = totalSec % 60;

  if (days > 0)  return days + 'd ' + hours + 'h';
  if (hours > 0) return hours + 'h ' + mins + 'm';
  if (mins > 0)  return mins + 'm ' + secs + 's';
  return secs + 's';
}

function formatDate(dateStr, timeStr) {
  const dt = new Date(dateStr + 'T' + timeStr);
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  }) + ' · ' + dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function priorityOrder(p) {
  return p === 'high' ? 0 : p === 'medium' ? 1 : 2;
}

// ── FILTER + SORT + SEARCH ───────────────────────────────────
function getFiltered() {
  let result = [...assignments];

  // Search
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    result = result.filter(a =>
      a.title.toLowerCase().includes(q) ||
      a.subject.toLowerCase().includes(q)
    );
  }

  // Filter
  if (activeFilter === 'pending') {
    result = result.filter(a => getStatus(a) === 'pending');
  } else if (activeFilter === 'overdue') {
    result = result.filter(a => getStatus(a) === 'overdue');
  } else if (activeFilter === 'done') {
    result = result.filter(a => getStatus(a) === 'done');
  }

  // Sort
  result.sort((a, b) => {
    if (activeSort === 'deadline') {
      return getDeadlineMs(a) - getDeadlineMs(b);
    } else if (activeSort === 'priority') {
      return priorityOrder(a.priority) - priorityOrder(b.priority);
    } else if (activeSort === 'subject') {
      return a.subject.localeCompare(b.subject);
    } else if (activeSort === 'added') {
      return b.createdAt - a.createdAt;
    }
    return 0;
  });

  return result;
}

// ── RENDER ───────────────────────────────────────────────────
function render() {
  const filtered = getFiltered();

  // Stats (always from full list)
  const total   = assignments.length;
  const done    = assignments.filter(a => a.done).length;
  const urgent  = assignments.filter(a => {
    if (a.done) return false;
    const diff = getDeadlineMs(a) - Date.now();
    return diff >= 0 && diff < 86400000; // due within 24h
  }).length;

  totalCount.textContent  = total;
  doneCount.textContent   = done;
  urgentCount.textContent = urgent;

  // Empty state
  if (filtered.length === 0) {
    list.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  // Build cards
  list.innerHTML = filtered.map(a => buildCard(a)).join('');

  // Attach card button events
  list.querySelectorAll('.done-btn').forEach(btn => {
    btn.addEventListener('click', () => toggleDone(btn.dataset.id));
  });
  list.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.id));
  });
  list.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => openDeleteModal(btn.dataset.id));
  });
}

function buildCard(a) {
  const status   = getStatus(a);
  const cd       = getCountdownText(a);
  const dateText = formatDate(a.date, a.time);

  const statusBadge = status === 'overdue'
    ? '<span class="badge badge-overdue">Overdue</span>'
    : status === 'done'
      ? '<span class="badge badge-done">Done</span>'
      : (getDeadlineMs(a) - Date.now() < 86400000)
        ? '<span class="badge badge-soon">Due Soon</span>'
        : '';

  const notesHtml = a.notes
    ? `<div class="card-notes">${escapeHtml(a.notes)}</div>`
    : '';

  const doneActive = a.done ? 'active-done' : '';

  return `
    <div class="assign-card priority-${a.priority} status-${status}">
      <div class="card-left">
        <div class="card-top">
          <span class="card-title">${escapeHtml(a.title)}</span>
          <span class="badge badge-type">${escapeHtml(a.type)}</span>
          ${statusBadge}
        </div>
        <div class="card-meta">
          <span class="meta-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            ${escapeHtml(a.subject)}
          </span>
          <span class="meta-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2"/>
              <path d="M16 2v4M8 2v4M3 10h18"/>
            </svg>
            ${dateText}
          </span>
        </div>
        <span class="card-countdown ${cd.cls}">${cd.text}</span>
        ${notesHtml}
      </div>
      <div class="card-actions">
        <button class="icon-btn done-btn ${doneActive}" data-id="${a.id}" title="Mark as done">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M20 6L9 17l-5-5"/>
          </svg>
        </button>
        <button class="icon-btn edit-btn" data-id="${a.id}" title="Edit">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="icon-btn delete-btn" data-id="${a.id}" title="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── ADD ASSIGNMENT ────────────────────────────────────────────
function addAssignment() {
  const title    = inpTitle.value.trim();
  const subject  = inpSubject.value.trim();
  const date     = inpDate.value;
  const time     = inpTime.value;
  const priority = inpPriority.value;
  const type     = inpType.value;
  const notes    = inpNotes.value.trim();

  // Validation
  if (!title) {
    showError('Please enter an assignment title.');
    inpTitle.focus();
    return;
  }
  if (!subject) {
    showError('Please enter the subject.');
    inpSubject.focus();
    return;
  }
  if (!date) {
    showError('Please select a due date.');
    inpDate.focus();
    return;
  }
  if (!time) {
    showError('Please select a due time.');
    inpTime.focus();
    return;
  }

  const newAssignment = {
    id: generateId(),
    title,
    subject,
    date,
    time,
    priority,
    type,
    notes,
    done: false,
    createdAt: Date.now()
  };

  assignments.unshift(newAssignment);
  saveToStorage();
  render();
  clearAddForm();
  showError('');

  // Scroll to list
  list.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function clearAddForm() {
  inpTitle.value   = '';
  inpSubject.value = '';
  inpDate.value    = '';
  inpTime.value    = '23:59';
  inpPriority.value = 'medium';
  inpType.value    = 'Assignment';
  inpNotes.value   = '';
}

function showError(msg) {
  formError.textContent = msg;
}

// ── TOGGLE DONE ───────────────────────────────────────────────
function toggleDone(id) {
  const a = assignments.find(x => x.id === id);
  if (!a) return;
  a.done = !a.done;
  saveToStorage();
  render();
}

// ── EDIT MODAL ────────────────────────────────────────────────
function openEditModal(id) {
  const a = assignments.find(x => x.id === id);
  if (!a) return;

  editId.value          = a.id;
  editTitle.value       = a.title;
  editSubject.value     = a.subject;
  editDate.value        = a.date;
  editTime.value        = a.time;
  editPriority.value    = a.priority;
  editType.value        = a.type;
  editNotes.value       = a.notes || '';

  modalOverlay.classList.remove('hidden');
  editTitle.focus();
}

function closeEditModal() {
  modalOverlay.classList.add('hidden');
}

function saveEdit() {
  const id      = editId.value;
  const title   = editTitle.value.trim();
  const subject = editSubject.value.trim();
  const date    = editDate.value;
  const time    = editTime.value;

  if (!title || !subject || !date || !time) {
    alert('Please fill in all required fields.');
    return;
  }

  const a = assignments.find(x => x.id === id);
  if (!a) return;

  a.title    = title;
  a.subject  = subject;
  a.date     = date;
  a.time     = time;
  a.priority = editPriority.value;
  a.type     = editType.value;
  a.notes    = editNotes.value.trim();

  saveToStorage();
  render();
  closeEditModal();
}

// ── DELETE MODAL ─────────────────────────────────────────────
function openDeleteModal(id) {
  const a = assignments.find(x => x.id === id);
  if (!a) return;
  deleteTargetId = id;
  deleteTitleLabel.textContent = '"' + a.title + '"';
  deleteOverlay.classList.remove('hidden');
}

function closeDeleteModal() {
  deleteOverlay.classList.add('hidden');
  deleteTargetId = null;
}

function confirmDelete() {
  if (!deleteTargetId) return;
  assignments = assignments.filter(x => x.id !== deleteTargetId);
  saveToStorage();
  render();
  closeDeleteModal();
}

// ── LIVE COUNTDOWN REFRESH ────────────────────────────────────
function startCountdownRefresh() {
  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(() => {
    // Update only the countdown spans without full re-render
    const cards = list.querySelectorAll('.assign-card');
    cards.forEach(card => {
      const btn = card.querySelector('[data-id]');
      if (!btn) return;
      const id = btn.dataset.id;
      const a  = assignments.find(x => x.id === id);
      if (!a) return;
      const cdSpan = card.querySelector('.card-countdown');
      if (!cdSpan) return;
      const cd = getCountdownText(a);
      cdSpan.textContent = cd.text;
      cdSpan.className   = 'card-countdown ' + cd.cls;
    });
    // Also update header stats
    const urgent = assignments.filter(a => {
      if (a.done) return false;
      const diff = getDeadlineMs(a) - Date.now();
      return diff >= 0 && diff < 86400000;
    }).length;
    urgentCount.textContent = urgent;
  }, 1000);
}

// ── EVENT LISTENERS ───────────────────────────────────────────

// Add button
btnAdd.addEventListener('click', addAssignment);

// Enter key on inputs triggers add
[inpTitle, inpSubject, inpDate, inpTime].forEach(el => {
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter') addAssignment();
  });
});

// Filter buttons
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.filter;
    render();
  });
});

// Sort select
sortSelect.addEventListener('change', () => {
  activeSort = sortSelect.value;
  render();
});

// Search input
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  render();
});

// Edit modal
modalClose.addEventListener('click', closeEditModal);
editCancel.addEventListener('click', closeEditModal);
editSave.addEventListener('click', saveEdit);

// Close edit modal on overlay click
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) closeEditModal();
});

// Delete modal
deleteCancel.addEventListener('click', closeDeleteModal);
deleteConfirm.addEventListener('click', confirmDelete);

// Close delete modal on overlay click
deleteOverlay.addEventListener('click', e => {
  if (e.target === deleteOverlay) closeDeleteModal();
});

// Keyboard: Escape closes modals
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeEditModal();
    closeDeleteModal();
  }
});

// ── INIT ─────────────────────────────────────────────────────
loadFromStorage();
render();
startCountdownRefresh();
