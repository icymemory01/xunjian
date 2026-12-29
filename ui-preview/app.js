(function () {
  'use strict';

  var THEMES = ['ocean', 'evergreen', 'terracotta'];
  var VIEWS = ['home', 'projects', 'credit'];
  var THEME_NAMES = { ocean: 'A · 苍穹蓝', evergreen: 'B · 青岩绿', terracotta: 'C · 赤陶暖' };

  var params = new URLSearchParams(window.location.search);
  var state = {
    theme: THEMES.indexOf(params.get('theme')) > -1 ? params.get('theme') : 'ocean',
    view: VIEWS.indexOf(params.get('view')) > -1 ? params.get('view') : 'home',
    capture: params.get('capture') === '1'
  };

  var toastTimer = null;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function updateUrl() {
    var next = new URLSearchParams(window.location.search);
    next.set('theme', state.theme);
    next.set('view', state.view);
    if (state.capture) next.set('capture', '1');
    try {
      window.history.replaceState(null, '', window.location.pathname + '?' + next.toString());
    } catch (error) {
      /* file:// previews can ignore history updates; the UI state still works. */
    }
  }

  function applyTheme(theme) {
    if (THEMES.indexOf(theme) === -1) theme = 'ocean';
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    $all('[data-theme-option]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-theme-option') === theme));
    });
    updateUrl();
  }

  function applyView(view) {
    if (VIEWS.indexOf(view) === -1) view = 'home';
    state.view = view;
    $all('[data-view]').forEach(function (panel) {
      var active = panel.getAttribute('data-view') === view;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    $all('[data-nav]').forEach(function (button) {
      var target = button.getAttribute('data-nav');
      if (target === 'home' || target === 'projects' || target === 'credit') {
        button.classList.toggle('is-active', target === view);
      }
    });
    var nav = $('#siteNav');
    if (nav) nav.classList.remove('is-open');
    var toggle = $('#menuToggle');
    if (toggle) {
      toggle.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
    updateUrl();
  }

  function showToast(message) {
    var toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3000);
  }

  function headerOffset() {
    var preview = $('.preview-bar');
    var header = $('.site-header');
    var previewHeight = state.capture || !preview ? 0 : preview.getBoundingClientRect().height;
    var headerHeight = header ? header.getBoundingClientRect().height : 76;
    return previewHeight + headerHeight + 18;
  }

  function scrollToSection(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var y = target.getBoundingClientRect().top + window.scrollY - headerOffset();
    window.scrollTo({ top: Math.max(y, 0), behavior: 'smooth' });
  }

  function handleNav(view) {
    applyView(view);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function initNavigation() {
    $all('[data-nav]').forEach(function (button) {
      button.addEventListener('click', function () {
        handleNav(button.getAttribute('data-nav'));
      });
    });

    $all('[data-scroll]').forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-scroll');
        $all('.credit-tab').forEach(function (tab) {
          tab.classList.toggle('is-active', tab === button);
        });
        scrollToSection(id);
      });
    });
  }

  function initTheme() {
    $all('[data-theme-option]').forEach(function (button) {
      button.addEventListener('click', function () {
        applyTheme(button.getAttribute('data-theme-option'));
        showToast('已切换到 ' + THEME_NAMES[button.getAttribute('data-theme-option')] + ' 配色');
      });
    });

    document.addEventListener('keydown', function (event) {
      var target = event.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.key === '1') applyTheme('ocean');
      if (event.key === '2') applyTheme('evergreen');
      if (event.key === '3') applyTheme('terracotta');
      if (event.key === 'Escape') {
        var nav = $('#siteNav');
        if (nav) nav.classList.remove('is-open');
        var toggle = $('#menuToggle');
        if (toggle) {
          toggle.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
        }
      }
    });
  }

  function initDemoActions() {
    $all('[data-demo]').forEach(function (button) {
      button.addEventListener('click', function () {
        showToast(button.getAttribute('data-demo') || '这是界面预览，功能将在确认设计后接入');
      });
    });
  }

  function initSearch() {
    var form = $('#searchForm');
    var input = $('#searchInput');
    var tabs = $all('[data-search-tab]');
    var placeholders = {
      '项目': '输入项目、地区或关键词，例如：杭州 产业园',
      '材料': '输入材料品类或规格，例如：HRB400 螺纹钢',
      '供应商': '输入供应商名称、所在地或主营品类'
    };
    var currentTab = '项目';

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        currentTab = tab.getAttribute('data-search-tab');
        tabs.forEach(function (item) {
          item.classList.toggle('is-active', item === tab);
        });
        if (input) input.placeholder = placeholders[currentTab] || placeholders['项目'];
      });
    });

    $all('[data-hot]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (!input) return;
        input.value = button.getAttribute('data-hot');
        input.focus();
      });
    });

    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var keyword = input ? input.value.trim() : '';
        showToast(keyword ? '原型演示：已记录「' + keyword + '」的' + currentTab + '搜索需求' : '原型演示：请先输入想找的内容');
      });
    }
  }

  function initMenu() {
    var toggle = $('#menuToggle');
    var nav = $('#siteNav');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', function (event) {
      event.stopPropagation();
      var isOpen = nav.classList.toggle('is-open');
      toggle.classList.toggle('is-open', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', function (event) {
      if (!nav.classList.contains('is-open')) return;
      if (nav.contains(event.target) || toggle.contains(event.target)) return;
      nav.classList.remove('is-open');
      toggle.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  }

  function initChamberFilter() {
    var filterButtons = $all('[data-record-filter]');
    var columns = $all('[data-column]');
    if (!filterButtons.length) return;

    filterButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var filter = button.getAttribute('data-record-filter');
        filterButtons.forEach(function (item) {
          item.classList.toggle('is-active', item === button);
        });

        columns.forEach(function (column) {
          var records = $all('[data-record-type]', column);
          var visibleCount = 0;
          records.forEach(function (record) {
            var show = filter === 'all' || record.getAttribute('data-record-type') === filter;
            record.hidden = !show;
            if (show) visibleCount += 1;
          });
          column.hidden = visibleCount === 0;
        });
      });
    });
  }

  function initTabsVisual() {
    $all('.list-tab').forEach(function (tab) {
      if (tab.hasAttribute('data-demo')) return;
      tab.addEventListener('click', function () {
        $all('.list-tab').forEach(function (item) {
          item.classList.toggle('is-active', item === tab);
        });
      });
    });
  }

  function init() {
    if (state.capture) document.body.classList.add('capture');

    applyTheme(state.theme);
    applyView(state.view);
    initNavigation();
    initTheme();
    initDemoActions();
    initSearch();
    initMenu();
    initChamberFilter();
    initTabsVisual();

    // Make the initial state accessible to screenshot and QA tooling.
    window.__XUNJIAN_PREVIEW__ = state;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
