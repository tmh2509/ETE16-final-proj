// FILE: public/api.js
// Nhỏ, dùng để gọi fetch mặc định kèm credentials.
window.apiFetch = async function(url, opts = {}) {
  opts = opts || {};
  opts.credentials = opts.credentials || 'same-origin';
  opts.headers = opts.headers || {};
  return fetch(url, opts);
};

function logout() {
  fetch('/logout', { method: 'POST' })
    .then(() => window.location.href = '/')
    .catch(err => console.error(err));
}

async function loadUserInfo() {
  const res = await fetch('/api/current-user');
  const user = await res.json();

  document.getElementById("userName").textContent = user.name;

  if (user.role === "admin") {
    const roleBadge = document.getElementById("userRole");
    roleBadge.style.display = "inline-block";
    roleBadge.textContent = "ADMIN";
  } else {
    const roleBadge = document.getElementById("userRole");
    roleBadge.style.display = "inline-block";
    roleBadge.style.background = "#888";
    roleBadge.textContent = "MEMBER";
  }
}

loadUserInfo();

