// Ciphraix Global Security — shared behaviour across all pages

document.addEventListener('DOMContentLoaded', function () {

  // Mobile nav toggle
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      links.classList.toggle('open');
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { links.classList.remove('open'); });
    });
  }

  // Mark current page in nav
  var here = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(function (a) {
    var href = a.getAttribute('href');
    if (href === here || (here === '' && href === 'index.html')) a.classList.add('active');
  });

  // ---- Chatbot widget shell ----
  // This is a front-end shell only. It is NOT connected to a real AI backend.
  // To make it live, you'd wire the send button to an API endpoint (e.g. a small
  // server that calls the Claude API) and stream the reply into .chat-panel-body.
  var launcher = document.querySelector('.chat-launcher');
  var panel = document.querySelector('.chat-panel');
  var form = document.querySelector('.chat-panel-foot');
  var body = document.querySelector('.chat-panel-body');

  if (launcher && panel) {
    launcher.addEventListener('click', function () {
      panel.classList.toggle('open');
    });
  }
  if (form && body) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = form.querySelector('input');
      if (!input.value.trim()) return;
      var q = document.createElement('p');
      q.innerHTML = '<b style="color:var(--gold)">You:</b> ' + input.value;
      body.appendChild(q);
      var a = document.createElement('p');
      a.innerHTML = '<b style="color:var(--gold)">Ciphraix:</b> Thanks for reaching out — this demo box isn\'t connected to a live assistant yet. Email ciphraix@gmail.com and we\'ll get back to you directly.';
      body.appendChild(a);
      body.scrollTop = body.scrollHeight;
      input.value = '';
    });
  }
});
