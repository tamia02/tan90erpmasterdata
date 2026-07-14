(function () {
  const roleNames = {
    super_admin: 'Super Admin',
    master_data_manager: 'Master Data Manager',
    plant_user: 'Plant User',
    auditor: 'Auditor'
  };
  function login(role) {
    localStorage.setItem('tan90_session', JSON.stringify({
      role,
      name: roleNames[role] || role,
      email: document.querySelector('input[type="email"]')?.value || '',
      loginAt: new Date().toISOString()
    }));
    window.location.href = 'index.html#/dashboard';
  }
  document.querySelectorAll('[data-demo-login]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      login(form.dataset.demoLogin);
    });
  });
  document.querySelectorAll('[data-quick-login]').forEach(button => {
    button.addEventListener('click', () => login(button.dataset.quickLogin));
  });
})();
