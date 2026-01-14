// login.js — thay thế file cũ
(() => {
  const form = document.getElementById('login');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const togglePw = document.getElementById('togglePw');

  // an toàn: nếu phần tử không tồn tại thì không crash
  if (togglePw && passwordInput) {
    togglePw.addEventListener('click', () => {
      passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
      togglePw.setAttribute('aria-pressed', passwordInput.type === 'text');
      passwordInput.focus();
    });
  }

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = (usernameInput && usernameInput.value || '').trim();
    const password = (passwordInput && passwordInput.value || '').trim();

    if (!username || !password) {
      alert('Vui lòng nhập tên đăng nhập và mật khẩu.');
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const remember = document.getElementById('rememberMe')?.checked;

const res = await fetch('/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'same-origin',
  body: JSON.stringify({ username, password, remember })
});

      // cố gắng parse JSON, nếu không parse được thì dùng text
      let payload;
      try { payload = await res.json(); } catch (e) { payload = { message: await res.text() }; }

      if (res.ok) {
        if (payload.user) localStorage.setItem('currentUser', JSON.stringify(payload.user));
        // điều hướng sau login thành công
        document.body.style.transition = "opacity 0.5s ease"; // Chuyển đổi trong 0.5 giây
    document.body.style.opacity = "0"; // Mờ đi hoàn toàn

    // 3. Đợi 0.5s cho mờ xong rồi mới chuyển trang
    setTimeout(() => {
        window.location.href = "/home.html";
    }, 500);
        return;
      }

      // lỗi từ server
      alert(payload.message || 'Đăng nhập thất bại. Kiểm tra thông tin và thử lại.');
      console.warn('Login failed', res.status, payload);
    } catch (err) {
      console.error('Network/login error', err);
      alert('Không thể kết nối tới server. Kiểm tra server đang chạy và mạng.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
})();
