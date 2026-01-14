const params = new URLSearchParams(location.search);
const token = params.get('token');
const form = document.getElementById('resetForm');
const msg = document.getElementById('msg');

if (!token) {
  msg.textContent = 'Link không hợp lệ';
}

form.addEventListener('submit', async e => {
  e.preventDefault();

  const pw = document.getElementById('newPassword').value;
  const cpw = document.getElementById('confirmPassword').value;

  if (pw.length < 6) {
    msg.textContent = 'Mật khẩu tối thiểu 6 ký tự';
    return;
  }
  if (pw !== cpw) {
    msg.textContent = 'Mật khẩu không khớp';
    return;
  }

  const res = await fetch('/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password: pw })
  });

  const data = await res.json();

  if (!res.ok) {
    msg.textContent = data.message || 'Lỗi';
    return;
  }

  msg.textContent = 'Đổi mật khẩu thành công. Đang chuyển hướng...';
  setTimeout(() => location.href = '/', 1500);
});
