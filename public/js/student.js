const user = JSON.parse(sessionStorage.getItem('user') || '{}');
if (user.role !== 'STUDENT') {
  window.location.href = user.role === 'ADMIN_TEACHER' ? 'admin.html' : user.role === 'TEACHER' ? 'teacher.html' : 'login.html';
}

let pushupsChart = null;
let weightChart = null;

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('entryForm');
  const entriesTable = document.getElementById('entriesTable');
  const feedbackBox = document.getElementById('feedbackBox');
  const entryError = document.getElementById('entryError');

  form.querySelector('[name="entry_date"]').value = new Date().toISOString().slice(0, 10);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    entryError.hidden = true;
    const payload = {
      entry_date: form.entry_date.value,
      weight_kg: form.weight_kg.value ? parseFloat(form.weight_kg.value) : null,
      pushups: form.pushups.value ? parseInt(form.pushups.value, 10) : null,
      note: form.note.value.trim() || null,
    };
    if (!payload.weight_kg && !payload.pushups && !payload.note) {
      entryError.textContent = 'Vähemalt üks mõõdik peab olema täidetud';
      entryError.hidden = false;
      return;
    }
    try {
      const data = await apiFetch('/api/student/entries', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      feedbackBox.textContent = data.feedback?.text || 'Tagasiside puudub';
      feedbackBox.classList.remove('muted');
      loadEntries();
      initCharts();
      form.reset();
      form.querySelector('[name="entry_date"]').value = new Date().toISOString().slice(0, 10);
    } catch (err) {
      entryError.textContent = err.message || 'Viga';
      entryError.hidden = false;
    }
  });

  await loadEntries();
  initCharts();
});

async function loadEntries() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 90);
  const fromStr = from.toISOString().slice(0, 10);
  const toStr = to.toISOString().slice(0, 10);

  const data = await apiFetch(`/api/student/entries?from=${fromStr}&to=${toStr}`);
  const tbody = document.querySelector('#entriesTable tbody');
  tbody.innerHTML = '';

  for (const e of data.entries) {
    const tr = document.createElement('tr');
    const dateStr = e.entry_date ? formatDate(e.entry_date) : '–';
    const weightStr = e.weight_kg != null ? e.weight_kg : '–';
    const pushupsStr = e.pushups != null ? e.pushups : '–';
    const noteStr = (e.note || '').slice(0, 30) + (e.note && e.note.length > 30 ? '…' : '');

    tr.innerHTML = `
      <td>${escapeHtml(dateStr)}</td>
      <td>${escapeHtml(String(weightStr))}</td>
      <td>${escapeHtml(String(pushupsStr))}</td>
      <td>${escapeHtml(noteStr)}</td>
      <td>
        <button type="button" data-id="${e.id}" data-feedback="${escapeHtml((e.feedback?.text || '').slice(0, 100))}" class="btn-view-feedback">Tagasiside</button>
        <button type="button" data-id="${e.id}" class="btn-delete">Kustuta</button>
      </td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('.btn-view-feedback').forEach(btn => {
    btn.addEventListener('click', () => {
      const fb = btn.dataset.feedback || 'Tagasiside puudub';
      document.getElementById('feedbackBox').textContent = fb;
      document.getElementById('feedbackBox').classList.remove('muted');
    });
  });

  tbody.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Kustuta sissekanne?')) return;
      try {
        await apiFetch(`/api/student/entries/${btn.dataset.id}`, { method: 'DELETE' });
        loadEntries();
        initCharts();
      } catch (err) {
        alert(err.message);
      }
    });
  });
}

function formatDate(d) {
  if (!d) return '–';
  const [y, m, day] = d.split('-');
  return `${day}.${m}.${y}`;
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

async function initCharts() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 90);
  const data = await apiFetch(`/api/student/entries?from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`);

  const pushupsData = data.entries.filter(e => e.pushups != null).sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  const weightData = data.entries.filter(e => e.weight_kg != null).sort((a, b) => a.entry_date.localeCompare(b.entry_date));

  const pushupsCtx = document.getElementById('pushupsChart')?.getContext('2d');
  if (pushupsCtx) {
    if (pushupsChart) pushupsChart.destroy();
    pushupsChart = new Chart(pushupsCtx, {
      type: 'line',
      data: {
        labels: pushupsData.map(e => formatDate(e.entry_date)),
        datasets: [{ label: 'Kätekõverdused', data: pushupsData.map(e => e.pushups), borderColor: '#2563eb', fill: false }],
      },
      options: { responsive: true, maintainAspectRatio: false },
    });
  }

  const weightCtx = document.getElementById('weightChart')?.getContext('2d');
  if (weightCtx) {
    if (weightChart) weightChart.destroy();
    weightChart = new Chart(weightCtx, {
      type: 'line',
      data: {
        labels: weightData.map(e => formatDate(e.entry_date)),
        datasets: [{ label: 'Kaal (kg)', data: weightData.map(e => e.weight_kg), borderColor: '#059669', fill: false }],
      },
      options: { responsive: true, maintainAspectRatio: false },
    });
  }
}
