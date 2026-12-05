// Show a loading state while the server fetches the weather
const form = document.getElementById('weatherForm');
if (form) {
  form.addEventListener('submit', () => {
    const btn = document.getElementById('submitBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Fetching weather...';
  });
}
