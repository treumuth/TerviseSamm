const user = JSON.parse(sessionStorage.getItem('user') || '{}');
if (user.role !== 'ADMIN_TEACHER') {
  window.location.href = user.role === 'STUDENT' ? 'student.html' : user.role === 'TEACHER' ? 'teacher.html' : 'login.html';
}

let teachers = [];
let groups = [];

document.addEventListener('DOMContentLoaded', async () => {
  await loadTeachers();
  await loadGroups();

  document.getElementById('createTeacherBtn').addEventListener('click', () => {
    document.getElementById('teacherModal').hidden = false;
  });

  document.getElementById('createGroupBtn').addEventListener('click', () => {
    document.getElementById('groupModal').hidden = false;
  });

  document.getElementById('teacherForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      await apiFetch('/api/admin/teachers', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.value.trim(),
          username: form.username.value.trim(),
          temp_password: form.temp_password.value,
        }),
      });
      document.getElementById('teacherModal').hidden = true;
      form.reset();
      await loadTeachers();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('groupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    try {
      await apiFetch('/api/admin/groups', {
        method: 'POST',
        body: JSON.stringify({
          code: form.code.value.trim().toUpperCase(),
          name: form.name.value.trim() || undefined,
        }),
      });
      document.getElementById('groupModal').hidden = true;
      form.reset();
      await loadGroups();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('accessModalClose').addEventListener('click', () => {
    document.getElementById('accessModal').hidden = true;
  });

  document.getElementById('teacherModal').addEventListener('click', (e) => {
    if (e.target.id === 'teacherModal') e.target.hidden = true;
  });
  document.getElementById('groupModal').addEventListener('click', (e) => {
    if (e.target.id === 'groupModal') e.target.hidden = true;
  });
  document.getElementById('accessModal').addEventListener('click', (e) => {
    if (e.target.id === 'accessModal') e.target.hidden = true;
  });
});

async function loadTeachers() {
  const data = await apiFetch('/api/admin/teachers');
  teachers = data.teachers;
  const tbody = document.querySelector('#teachersTable tbody');
  tbody.innerHTML = '';
  for (const t of teachers) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(t.name)}</td>
      <td>${escapeHtml(t.username)}</td>
      <td>${t.is_active ? 'Jah' : 'Ei'}</td>
      <td><button class="btn-access" data-id="${t.id}" data-name="${escapeHtml(t.name)}">Ligipääsud</button></td>
    `;
    tbody.appendChild(tr);
  }
  tbody.querySelectorAll('.btn-access').forEach(btn => {
    btn.addEventListener('click', () => openAccessModal(parseInt(btn.dataset.id), btn.dataset.name));
  });
}

async function loadGroups() {
  const data = await apiFetch('/api/admin/groups');
  groups = data.groups;
  const tbody = document.querySelector('#groupsTable tbody');
  tbody.innerHTML = '';
  for (const g of groups) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(g.code)}</td>
      <td>${escapeHtml(g.name || g.code)}</td>
      <td>${g.is_active ? 'Jah' : 'Ei'}</td>
      <td>–</td>
    `;
    tbody.appendChild(tr);
  }
}

async function openAccessModal(teacherId, teacherName) {
  document.getElementById('accessTeacherName').textContent = teacherName;
  const accessData = await apiFetch(`/api/admin/access?teacher_id=${teacherId}`);
  const currentIds = new Set(accessData.access.map(a => a.id));

  const container = document.getElementById('accessCheckboxes');
  container.innerHTML = '';
  for (const g of groups) {
    const label = document.createElement('label');
    label.style.display = 'block';
    label.style.marginBottom = '8px';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.groupId = g.id;
    cb.dataset.teacherId = teacherId;
    cb.checked = currentIds.has(g.id);
    cb.addEventListener('change', async () => {
      try {
        if (cb.checked) {
          await apiFetch('/api/admin/access/grant', {
            method: 'POST',
            body: JSON.stringify({ teacher_id: teacherId, group_id: g.id }),
          });
        } else {
          await apiFetch('/api/admin/access/revoke', {
            method: 'POST',
            body: JSON.stringify({ teacher_id: teacherId, group_id: g.id }),
          });
        }
      } catch (err) {
        cb.checked = !cb.checked;
        alert(err.message);
      }
    });
    label.appendChild(cb);
    label.appendChild(document.createTextNode(' ' + (g.name || g.code)));
    container.appendChild(label);
  }
  document.getElementById('accessModal').hidden = false;
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}
