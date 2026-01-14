async function loadUserInfo() {
  const nameEl = document.getElementById('userName');
  const roleEl = document.getElementById('userRole');
  const avatarEl = document.getElementById('userAvatar');

  try {
    const res = await fetch('/api/current-user', { cache: 'no-store' });

    if (res.status === 401) {
      // chưa đăng nhập -> về trang login
      window.location.href = '/';
      return;
    }
    if (!res.ok) throw new Error('Fetch user failed');

    const user = await res.json();

    if (nameEl) nameEl.textContent = user.name || 'Không rõ';
    if (avatarEl && user.avatar) avatarEl.src = user.avatar;

    if (roleEl) {
      roleEl.style.display = 'inline-block';
      // reset class then add correct variant
      roleEl.className = 'user-role-badge';
      if (user.role === 'admin') {
        roleEl.classList.add('admin');
        roleEl.textContent = 'ADMIN';
      } else {
        roleEl.classList.add('member');
        roleEl.textContent = 'MEMBER';
      }
    }
  } catch (err) {
    console.error('loadUserInfo error', err);
    if (nameEl) nameEl.textContent = 'Khách';
    if (roleEl) {
      roleEl.style.display = 'inline-block';
      roleEl.className = 'user-role-badge member';
      roleEl.textContent = 'GUEST';
    }
  }
}

async function logout() {
  try {
    await fetch('/logout', { method: 'POST' });
  } catch (e) { /* ignore */ }
  window.location.href = '/';
}

// gọi khi DOM sẵn sàng
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', loadUserInfo);
} else {
  loadUserInfo();
}
