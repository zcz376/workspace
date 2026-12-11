(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});
  const U = WB.utils;
  const routes = ['/home', '/plan', '/media', '/dev', '/fitness', '/diet', '/fun'];
  let current = '/home';

  function parseHash() {
    const hash = global.location ? global.location.hash : '';
    const path = hash.replace(/^#/, '') || '/home';
    return routes.indexOf(path) >= 0 ? path : '/home';
  }

  function highlight() {
    U.qsa('#nav a').forEach(function (a) {
      if (a.getAttribute('data-route') === current) a.classList.add('active');
      else a.classList.remove('active');
    });
  }

  function render() {
    const view = U.byId('view');
    if (!view) return;
    const page = (WB.pages && WB.pages[current.replace('/', '')]) || WB.pages.home;
    view.innerHTML = '';
    if (page && typeof page.render === 'function') page.render(view);
    highlight();
  }

  function navigate(path) {
    if (routes.indexOf(path) < 0) path = '/home';
    current = path;
    render();
    if (global.location && global.location.hash !== '#' + path) global.location.hash = '#' + path;
  }

  function init() {
    current = parseHash();
    U.qsa('#nav a').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        navigate(a.getAttribute('data-route'));
      });
    });
    global.addEventListener('hashchange', function () {
      const next = parseHash();
      if (next !== current) { current = next; render(); }
    });
    render();
  }

  WB.router = { routes, navigate, render, init, getCurrent: function () { return current; }, parseHash };
})(typeof window !== 'undefined' ? window : globalThis);
