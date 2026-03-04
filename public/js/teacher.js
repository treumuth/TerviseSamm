const user = JSON.parse(sessionStorage.getItem('user') || '{}');
if (user.role !== 'TEACHER' && user.role !== 'ADMIN_TEACHER') {
  window.location.href = user.role === 'STUDENT' ? 'student.html' : 'login.html';
}

document.addEventListener('DOMContentLoaded', async () => {
  if (user.role === 'ADMIN_TEACHER') {
    const adminLink = document.getElementById('adminLink');
    if (adminLink) adminLink.style.display = '';
  }
  const groupSelect = document.getElementById('groupSelect');
  const kpiParticipation = document.getElementById('kpiParticipation');
  const kpiAvgLast = document.getElementById('kpiAvgLast');
  const kpiDelta = document.getElementById('kpiDelta');
  const studentsTable = document.getElementById('studentsTable');

  const groupsData = await apiFetch('/api/teacher/groups');
  groupSelect.innerHTML = '<option value="">-- Vali rühm --</option>';
  for (const g of groupsData.groups) {
    const opt = document.createElement('option');
    opt.value = g.code;
    opt.textContent = g.name || g.code;
    groupSelect.appendChild(opt);
  }

  async function loadSummary(code) {
    if (!code) {
      kpiParticipation.textContent = '–';
      kpiAvgLast.textContent = '–';
      kpiDelta.textContent = '–';
      return;
    }
    const data = await apiFetch(`/api/teacher/groups/${code}/summary?days=14`);
    kpiParticipation.textContent = `${data.participation_count} / ${data.student_count}`;
    kpiAvgLast.textContent = data.avg_pushups_last?.toFixed(1) ?? '–';
    kpiDelta.textContent = data.avg_delta_pushups != null ? (data.avg_delta_pushups >= 0 ? '+' : '') + data.avg_delta_pushups.toFixed(1) : '–';
  }

  async function loadStudents(code) {
    const tbody = studentsTable.querySelector('tbody');
    tbody.innerHTML = '';
    if (!code) return;
    const data = await apiFetch(`/api/teacher/groups/${code}/students`);
    for (const s of data.students) {
      const tr = document.createElement('tr');
      const statusClass = s.trend_status || 'yellow';
      tr.innerHTML = `
        <td>${escapeHtml(s.name)}</td>
        <td>${s.last_entry_date ? formatDate(s.last_entry_date) : '–'}</td>
        <td>${s.last_pushups != null ? s.last_pushups : '–'}</td>
        <td><span class="badge ${statusClass}">${statusLabel(s.trend_status)}</span></td>
      `;
      tbody.appendChild(tr);
    }
  }

  function statusLabel(status) {
    const labels = { green: 'Paraneb', yellow: 'Stabiilne', red: 'Langeb', missing: 'Puudub' };
    return labels[status] || status;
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

  groupSelect.addEventListener('change', async () => {
    const code = groupSelect.value;
    await loadSummary(code);
    await loadStudents(code);
  });
});
