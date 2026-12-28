const tabs = document.querySelectorAll('.tab');
const emailGroup = document.getElementById('emailGroup');
const idGroup = document.getElementById('idGroup');
const form = document.getElementById('loginForm');
const loginBtn = document.getElementById('loginBtn');

const emailInput = document.getElementById('email');
const idInput = document.getElementById('userId');
const passwordInput = document.getElementById('password');

const emailError = document.getElementById('emailError');
const idError = document.getElementById('idError');
const passwordError = document.getElementById('passwordError');

let currentRole = 'customer';

// Tab switching
tabs.forEach(function(tab) {
  tab.addEventListener('click', function() {
    
    tabs.forEach(function(t) {
      t.classList.remove('active');
    });
    
    tab.classList.add('active');
    
    currentRole = tab.dataset.role;
    
    if (currentRole === 'customer') {
      emailGroup.classList.remove('hidden');
      idGroup.classList.add('hidden');
    } else {
      emailGroup.classList.add('hidden');
      idGroup.classList.remove('hidden');
    }

    // clear old errors when switching tabs
    emailError.textContent = '';
    idError.textContent = '';
    passwordError.textContent = '';
  });
});

// Form validation on submit
form.addEventListener('submit', function(e) {
  e.preventDefault();

  let isValid = true;

  emailError.textContent = '';
  idError.textContent = '';
  passwordError.textContent = '';

  if (currentRole === 'customer') {
    const emailValue = emailInput.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (emailValue === '') {
      emailError.textContent = 'Email is required';
      isValid = false;
    } else if (!emailPattern.test(emailValue)) {
      emailError.textContent = 'Enter a valid email';
      isValid = false;
    }
  } else {
    const idValue = idInput.value.trim();
    if (idValue === '') {
      idError.textContent = 'ID is required';
      isValid = false;
    }
  }

  const passwordValue = passwordInput.value;
  if (passwordValue === '') {
    passwordError.textContent = 'Password is required';
    isValid = false;
  } else if (passwordValue.length < 6) {
    passwordError.textContent = 'Password must be at least 6 characters';
    isValid = false;
  }

  if (isValid) {
    loginBtn.textContent = 'Logging in...';
    loginBtn.disabled = true;

    // Who is logging in: email for customers, ID for drivers and admins.
    const loginId = currentRole === 'customer' ? emailInput.value.trim() : idInput.value.trim();

    // Dummy session (no backend yet). driver.js reads 'lmd_session' to know which driver is signed in.
    try {
      localStorage.setItem('lmd_session', JSON.stringify({ role: currentRole, id: loginId }));
    } catch (err) {}

    // Where each role lands after login. File names must match exactly.
    const pages = {
      customer: 'customer.html',
      driver: 'driver.html',
      admin: 'admin.html'
    };

    fetch('/api/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ role: currentRole, id: loginId, password: passwordValue })
})
  .then(function (res) { return res.json(); })
  .then(function (data) {
    if (data.success) {
      window.location.href = pages[currentRole];
    } else {
      localStorage.removeItem('lmd_session');
      passwordError.textContent = 'Wrong ID or password';
      loginBtn.textContent = 'Login';
      loginBtn.disabled = false;
    }
  });
  }
});