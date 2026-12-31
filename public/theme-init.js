(function () {
  try {
    var raw = window.localStorage.getItem('condos-prefs-v1');
    if (raw) {
      var prefs = JSON.parse(raw);
      if (prefs && prefs.theme === 'light') document.documentElement.classList.add('light');
      if (prefs && prefs.reduceMotion === true) {
        document.documentElement.dataset.reduceMotion = 'true';
      }
    }
  } catch (error) {
  }

  try {
    var origin = window.location.origin;
    if (origin && origin !== 'null') {
      var self = document.currentScript || document.querySelector('script[src*="theme-init.js"]');
      var base = '';
      if (self && typeof self.src === 'string') {
        base = self.src.replace(/theme-init\.js(?:[?#].*)?$/, '').replace(/\/+$/, '');
      }
      var sameOrigin = base === origin || base.indexOf(origin + '/') === 0;
      var resolved = sameOrigin ? base : origin;

      var nodes = document.querySelectorAll(
        'meta[content*="__SITE_URL__"], link[href*="__SITE_URL__"]'
      );
      for (var i = 0; i < nodes.length; i += 1) {
        var node = nodes[i];
        var content = node.getAttribute('content');
        if (content) {
          node.setAttribute('content', content.split('__SITE_URL__').join(resolved));
        }
        var href = node.getAttribute('href');
        if (href) {
          node.setAttribute('href', href.split('__SITE_URL__').join(resolved));
        }
      }
    }
  } catch (error) {
  }
})();
