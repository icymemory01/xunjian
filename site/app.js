/* =========================================================
   寻建 · 可交互演示站
   服务模式：数据通过 /api 同步到 Node + SQLite。
   离线模式：直接打开文件时回退到浏览器 localStorage。
   ========================================================= */

(function () {
  'use strict';

  var X = window.XUNJIAN;
  var CATALOG = X.catalog;
  var CITIES = X.cities;
  var PROVINCES = X.provinces;
  var STAGES = X.stages;
  var RISK_LEVELS = X.riskLevels;
  var LISTING_TYPES = X.listingTypes;
  var QUALITY_GRADES = X.qualityGrades;
  var URGENT_REASONS = X.urgentReasons || [];
  var SEED = X.seed;

  var STORAGE_KEY = 'xunjian_site_v2';
  var LOCAL_AUTH_KEY = 'xunjian_auth_v2';
  var LOCAL_OTP_TTL_MS = 5 * 60 * 1000;
  var LOCAL_OTP_COOLDOWN_MS = 60 * 1000;
  var JISHOU_ORIGIN = 'https://xunjian-jishou.wwyl-room.cn';
  var VIEWS = ['home', 'projects', 'project', 'match', 'supply', 'credit', 'publish', 'auth', 'account', 'enterprise', 'workbench'];

  var store = null;
  var state = null;
  var currentSearchTab = '项目';
  var toastTimer = null;
  var searchTimer = null;
  var supplySearchTimer = null;
  var creditSearchTimer = null;
  var modalLastFocus = null;
  var publishFormReady = false;

  var storageMode = 'local';
  var stateVersion = 0;
  var aiConfig = { mode: 'rules', model: null, reason: '离线模式' };
  var syncInFlight = false;
  var syncQueued = false;
  var syncErrorNotified = false;
  var workbenchFormReady = false;
  var authSession = null;
  var authFormReady = false;
  var enterpriseOverview = null;
  var enterpriseOverviewLoading = false;
  var accountOverview = null;
  var accountOverviewLoading = false;
  var adminEnterprises = null;
  var adminAccounts = null;
  var adminDashboard = null;
  var adminDashboardLoading = false;
  var smsModalTarget = null;
  var smsModalPlan = null;
  var smsModalDispatch = null;
  var aiChatMessages = [];
  var aiChatBusy = false;
  var aiAssistantReady = false;
  var heroCarouselIndex = 0;
  var heroCarouselTimer = null;
  var heroCarouselLastWheel = 0;
  var heroCarouselReady = false;
  var heroCarouselAuthState = null;

  var PLACEHOLDERS = {
    '项目': '输入项目、地区或关键词，例如：杭州 产业园',
    '材料': '输入材料品类或规格，例如：HRB400 螺纹钢',
    '供应商': '输入供应商名称、所在地或主营品类'
  };

  /* ---------------------------------------------------------
     Utilities
     --------------------------------------------------------- */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function e(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function clone(data) {
    return JSON.parse(JSON.stringify(data));
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function round(value, places) {
    var factor = Math.pow(10, places || 0);
    return Math.round(Number(value) * factor) / factor;
  }

  function fmtQty(value) {
    return Number(value || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }

  function fmtMoney(value) {
    var num = Number(value || 0);
    return (num < 0 ? '-¥' : '¥') + Math.abs(num).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }

  function fmtBudget(wan) {
    return '¥' + fmtQty(wan) + '万';
  }

  function fmtDate(value) {
    if (!value) return '—';
    var match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return match[1] + '.' + match[2] + '.' + match[3];
    var date = new Date(value);
    if (isNaN(date.getTime())) return String(value);
    return date.getFullYear() + '.' + pad2(date.getMonth() + 1) + '.' + pad2(date.getDate());
  }

  function fmtDateTime(value) {
    if (!value) return '—';
    var date = new Date(value);
    if (isNaN(date.getTime())) return fmtDate(value);
    return date.getFullYear() + '.' + pad2(date.getMonth() + 1) + '.' + pad2(date.getDate()) + ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes());
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function addDaysISO(iso, days) {
    var parts = String(iso).split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fmtFileSize(bytes) {
    var n = Number(bytes || 0);
    if (!n) return '';
    if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return n + ' B';
  }

  function uniqueId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function duplicateText(value) {
    return String(value == null ? '' : value).trim().replace(/\s+/g, '').toLowerCase();
  }

  function tokens(query) {
    return String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  }

  function matchesTokens(query, haystack) {
    var list = tokens(query);
    if (!list.length) return true;
    var text = String(haystack || '').toLowerCase();
    return list.every(function (token) { return text.indexOf(token) > -1; });
  }

  function provinceOfCity(city) {
    return CITIES[city] ? CITIES[city].province : '';
  }

  /* ---------------------------------------------------------
     Store
     --------------------------------------------------------- */
  function normalizeStore(data) {
    var next = clone(data);
    next.schemaVersion = SEED.schemaVersion;
    next.projects = Array.isArray(next.projects) ? next.projects : [];
    next.suppliers = Array.isArray(next.suppliers) ? next.suppliers : [];
    next.companies = Array.isArray(next.companies) ? next.companies : [];
    next.blacklist = Array.isArray(next.blacklist) ? next.blacklist : [];
    next.deals = Array.isArray(next.deals) ? next.deals : [];
    next.creditSubmissions = Array.isArray(next.creditSubmissions) ? next.creditSubmissions : [];
    next.quotes = Array.isArray(next.quotes) ? next.quotes : [];
    return next;
  }

  function loadStore() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === SEED.schemaVersion) {
          return normalizeStore(parsed);
        }
      }
    } catch (error) {
      /* Fall through to seed data. */
    }
    return normalizeStore(SEED);
  }

  function saveStore() {
    if (!isAuthenticated()) {
      showToast('请先登录企业、个人或管理员账号，再继续操作。');
      return;
    }
    if (storageMode === 'api') {
      queueServerSync();
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
      showToast('浏览器本地存储不可用，本次修改可能无法保存。');
    }
  }

  function queueServerSync() {
    if (syncInFlight) {
      syncQueued = true;
      return;
    }
    syncInFlight = true;
    var payload = JSON.stringify({ version: stateVersion, state: store });
    fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: payload
    }).then(async function (response) {
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) {
        var failure = new Error(data.error || ('HTTP ' + response.status));
        failure.status = response.status;
        throw failure;
      }
      return data;
    }).then(function (data) {
      if (data && Number.isFinite(Number(data.version))) stateVersion = Number(data.version);
      syncErrorNotified = false;
    }).catch(function (error) {
      if (error && (error.status === 400 || error.status === 401 || error.status === 403 || error.status === 409)) {
        showToast(error.message || '当前账号无权执行此操作。');
        return;
      }
      if (!syncErrorNotified) {
        syncErrorNotified = true;
        showToast('服务端同步失败，本次修改可能未保存，请检查 Node 服务是否运行。');
      }
    }).then(function () {
      syncInFlight = false;
      if (syncQueued) {
        syncQueued = false;
        queueServerSync();
      }
    });
  }

  function applyStorageModeUi() {
    var footerText = $('#footerStorageText');
    var modePill = $('#saveModePill');
    if (footerText) footerText.textContent = storageMode === 'api' ? '数据保存在服务端 SQLite' : '数据保存在本机浏览器';
    if (modePill) modePill.textContent = storageMode === 'api' ? '服务端保存' : '本机保存';
  }

  function applyAiModeUi() {
    var pill = $('#aiExtractPill');
    var note = $('#aiExtractNote');
    if (pill) pill.textContent = aiConfig.mode === 'llm' ? 'AI 已接入' : (storageMode === 'api' ? '规则兜底' : '演示规则');
    if (note) {
      if (aiConfig.mode === 'llm') {
        note.textContent = '当前由服务端大模型解析项目与材料字段；调用失败时会自动回退到本地规则。';
      } else if (storageMode === 'api') {
        note.textContent = '当前未配置真实大模型接口，使用本地规则解析；在服务端配置 .env 后可自动启用 AI。';
      } else {
        note.textContent = '当前为离线模式，使用本地规则解析；通过 Node 服务打开后可接入真实大模型。';
      }
    }
    var assistantStatus = $('#aiPanelStatus');
    if (assistantStatus) {
      if (aiConfig.mode === 'llm') {
        assistantStatus.textContent = 'DeepSeek 已接入' + (aiConfig.model ? ' · ' + aiConfig.model : '');
      } else if (storageMode === 'api') {
        assistantStatus.textContent = 'AI 尚未配置 · 等待 DeepSeek API Key';
      } else {
        assistantStatus.textContent = '离线模式 · AI 助手暂不可用';
      }
    }
  }

  /* ---------------------------------------------------------
     Auth
     --------------------------------------------------------- */
  function isAdmin() {
    return !!(authSession && authSession.user && authSession.user.isAdmin);
  }

  function isSuperAdmin() {
    return !!(authSession && authSession.user && authSession.user.isSuperAdmin);
  }

  function isEnterprise() {
    return !!(authSession && authSession.role === 'enterprise' && authSession.user);
  }

  function isEnterpriseActive() {
    return !!(isEnterprise() && authSession.user.workspaceId);
  }

  function isEnterprisePrimary() {
    return !!(isEnterprise() && authSession.user.enterpriseRole === 'primary');
  }

  function isIndividual() {
    return !!(authSession && authSession.role === 'individual' && authSession.user);
  }

  function isAuthenticated() {
    return isAdmin() || isEnterprise() || isIndividual();
  }

  function currentOwnerId() {
    if (isEnterpriseActive()) return authSession.user.workspaceId;
    if (authSession && authSession.user) return authSession.user.id;
    if (isAdmin()) return 'admin';
    return '';
  }

  function currentActor() {
    if (!authSession || !authSession.user) return null;
    return authSession.user;
  }

  function actorStamp() {
    var actor = currentActor();
    return {
      createdBy: actor ? actor.id : '',
      createdByName: actor ? (actor.name || actor.contact || actor.companyName || '') : ''
    };
  }

  function roleChipMarkup() {
    if (isAdmin()) {
      var adminUser = authSession && authSession.user;
      var adminName = adminUser ? (adminUser.name || adminUser.contact || '平台管理员') : (isSuperAdmin() ? '总管理' : '管理员');
      var adminLabel = isSuperAdmin() ? '总管理' : '平台管理员';
      var adminNav = adminUser ? 'account' : 'workbench';
      return '<button class="account-chip account-chip-stacked is-admin" type="button" data-nav="' + adminNav + '" title="' + adminLabel + '">' +
        '<svg class="icon"><use href="#i-shield-check"></use></svg><span class="account-chip-text"><strong>' +
        e(adminName) + '</strong><small>' + adminLabel + '</small></span></button>';
    }
    if (isEnterprise()) {
      var userName = authSession.user.name || authSession.user.contact || '企业负责人';
      var companyName = authSession.user.companyName || '';
      var pendingLabel = authSession.user.workspaceId ? '' : ' · 待审核';
      return '<button class="account-chip account-chip-stacked" type="button" data-nav="enterprise" title="' +
        e(companyName) + '"><svg class="icon"><use href="#i-building"></use></svg><span class="account-chip-text"><strong>' +
        e(userName) + '</strong><small>' + e(companyName + pendingLabel) + '</small></span></button>';
    }
    if (isIndividual()) {
      var individualName = authSession.user.name || authSession.user.contact || authSession.user.companyName || '个人';
      return '<button class="account-chip account-chip-stacked" type="button" data-nav="account" title="个人中心：' + e(individualName) +
        '"><svg class="icon"><use href="#i-users"></use></svg><span class="account-chip-text"><strong>' +
        e(individualName) + '</strong><small>个人账号</small></span></button>';
    }
    return '';
  }

  function renderHeaderAccount() {
    var header = $('#headerAccount');
    if (header) {
      if (!isAuthenticated()) {
        header.innerHTML = '<button class="btn btn-outline btn-sm" type="button" data-action="open-auth">登录 / 注册</button>';
      } else {
        header.innerHTML = roleChipMarkup() + '<button class="text-link account-logout" type="button" data-action="logout">退出</button>';
      }
    }
    var mobile = $('#mobileAccount');
    if (mobile) {
      if (!isAuthenticated()) {
        mobile.innerHTML = '<button class="btn btn-outline btn-sm mobile-auth-btn" type="button" data-action="open-auth">登录 / 注册</button>';
      } else {
        mobile.innerHTML = '<div class="mobile-account-row"><span class="mobile-account-label">当前账号</span>' + roleChipMarkup() + '</div><button class="btn btn-outline btn-sm mobile-logout" type="button" data-action="logout">退出登录</button>';
      }
    }
  }

  function normalizeAuthPayload(auth) {
    if (!auth || !auth.role) return null;
    if ((auth.role === 'enterprise' || auth.role === 'individual') && auth.user) {
      return { role: auth.role, user: auth.user };
    }
    return null;
  }

  function applyAuthUi() {
    document.body.setAttribute('data-auth-role', isAdmin() ? 'admin' : isIndividual() ? 'individual' : isEnterprise() ? 'enterprise' : 'guest');
    $all('[data-admin-only]').forEach(function (el) {
      el.hidden = !isAdmin();
    });
    $all('[data-superadmin-only]').forEach(function (el) {
      el.hidden = !isSuperAdmin();
    });
    $all('[data-enterprise-only]').forEach(function (el) {
      el.hidden = !isEnterprise();
    });
    $all('[data-auth-only]').forEach(function (el) {
      el.hidden = !isAuthenticated();
    });
    $all('[data-user-only]').forEach(function (el) {
      el.hidden = !(authSession && authSession.user);
    });
    renderHeaderAccount();
    if (state && state.view === 'auth') renderAuth();
  }

  async function reloadBootstrapData() {
    if (storageMode !== 'api') {
      authSession = restoreLocalAuth();
      applyAuthUi();
      return;
    }
    var response = await fetch('/api/bootstrap', { cache: 'no-store' });
    var data = {};
    try { data = await response.json(); } catch (error) { /* ignore */ }
    if (!response.ok) throw new Error(data.error || '加载站点数据失败');
    store = normalizeStore(data.state);
    stateVersion = Number(data.version) || 0;
    aiConfig = data.ai || { mode: 'rules', model: null, reason: '未配置 AI 接口' };
    authSession = normalizeAuthPayload(data.auth);
    applyAuthUi();
  }

  function openAuth() {
    state.authType = 'enterprise';
    state.authTab = 'password';
    state.authNotice = '';
    state.authDemoCode = null;
    state.authNext = null;
    go('auth');
  }

  async function openJishou() {
    if (!authSession || !authSession.user) {
      window.location.href = JISHOU_ORIGIN + '/';
      return;
    }
    if (storageMode !== 'api') {
      showToast('离线模式无法同步登录，将直接打开急售区。');
      window.location.href = JISHOU_ORIGIN + '/';
      return;
    }
    try {
      var data = await authPost('/api/auth/sso-jishou', {});
      if (!data || !data.url) throw new Error('急售区登录联动失败');
      window.location.href = data.url;
    } catch (error) {
      showToast(error.message || '打开急售区失败，请稍后重试。');
    }
  }

  function requireSessionForAction(nextView) {
    if (isAuthenticated()) return true;
    state.authType = 'enterprise';
    state.authTab = 'password';
    state.authNotice = '请先登录或注册账号，再继续操作。';
    state.authDemoCode = null;
    state.authNext = nextView || (state.view === 'auth' ? 'home' : state.view);
    go('auth');
    return false;
  }

  function requireEnterpriseForAction(nextView) {
    if (isEnterpriseActive()) return true;
    if (!isAuthenticated()) {
      state.authType = 'enterprise';
      state.authTab = 'password';
      state.authNotice = '供应商入驻与锁定供货仅对企业账号开放，请使用企业账号登录或注册。';
      state.authDemoCode = null;
      state.authNext = nextView || (state.view === 'auth' ? 'home' : state.view);
      go('auth');
      return false;
    }
    if (isEnterprise() && !isEnterpriseActive()) {
      showToast('企业尚未通过平台审核或负责人尚未获批，企业功能暂不可用。');
      go('enterprise');
      return false;
    }
    showToast('当前为个人账号，仅可发布项目和提交信用线索；供应商入驻与锁定供货请使用企业账号。');
    return false;
  }

  function readLocalAuthStore() {
    try {
      var raw = window.localStorage.getItem(LOCAL_AUTH_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            users: Array.isArray(parsed.users) ? parsed.users : [],
            codes: Array.isArray(parsed.codes) ? parsed.codes : [],
            session: parsed.session && typeof parsed.session === 'object' ? parsed.session : null
          };
        }
      }
    } catch (error) {
      /* Fall through to empty local auth store. */
    }
    return { users: [], codes: [], session: null };
  }

  function writeLocalAuthStore(data) {
    try {
      window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      showToast('本地存储不可用，账号信息可能无法保存。');
      return false;
    }
  }

  function publicLocalUser(user) {
    var isEnterprise = (user.role || 'enterprise') === 'enterprise';
    var workspaceId = isEnterprise ? (user.workspaceId || user.enterpriseId || null) : user.id;
    return {
      id: user.id,
      role: user.role || 'enterprise',
      name: user.name || user.contact || user.companyName,
      companyName: user.companyName || '',
      city: user.city,
      contact: user.contact,
      account: user.account,
      phone: user.phone || '',
      email: user.email || '',
      enterpriseId: user.enterpriseId || null,
      enterpriseRole: user.enterpriseRole || (isEnterprise ? 'primary' : null),
      membershipStatus: user.membershipStatus || 'active',
      workspaceId: workspaceId,
      enterprise: user.enterprise || null,
      createdAt: user.createdAt
    };
  }

  function restoreLocalAuth() {
    var data = readLocalAuthStore();
    if (!data.session) return null;
    if (data.session.role === 'enterprise' || data.session.role === 'individual') {
      var user = data.users.find(function (item) { return item.id === data.session.userId; });
      if (user) return { role: user.role || data.session.role, user: publicLocalUser(user) };
    }
    return null;
  }

  function normalizeLocalIdentifier(value) {
    var raw = String(value == null ? '' : value).trim();
    if (!raw) return { ok: false, message: '请输入邮箱或手机号' };
    if (raw.indexOf('@') > -1) {
      var identifier = raw.toLowerCase();
      if (identifier.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
        return { ok: false, message: '请输入有效的邮箱地址' };
      }
      return { ok: true, identifier: identifier, channel: 'email' };
    }
    var phone = raw.replace(/[\s\-()]/g, '');
    if (phone.indexOf('+86') === 0) phone = phone.slice(3);
    else if (phone.indexOf('0086') === 0) phone = phone.slice(4);
    else if (phone.indexOf('86') === 0 && phone.length === 13) phone = phone.slice(2);
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      return { ok: false, message: '请输入有效的邮箱或 11 位手机号' };
    }
    return { ok: true, identifier: phone, channel: 'phone' };
  }

  function maskLocalPhone(phone) {
    var value = String(phone || '');
    return /^1[3-9]\d{9}$/.test(value) ? value.slice(0, 3) + '****' + value.slice(-4) : value;
  }

  function localFindUserByIdentifier(data, identifier, role) {
    var parsed = normalizeLocalIdentifier(identifier);
    if (!parsed.ok) return null;
    return data.users.find(function (user) {
      if ((user.role || 'enterprise') !== role) return false;
      if (parsed.channel === 'email') return String(user.email || '').toLowerCase() === parsed.identifier;
      return String(user.phone || '') === parsed.identifier;
    }) || null;
  }

  function localFindAnyUserByIdentifier(data, identifier) {
    var parsed = normalizeLocalIdentifier(identifier);
    if (!parsed.ok) return null;
    return data.users.find(function (user) {
      if (parsed.channel === 'email') return String(user.email || '').toLowerCase() === parsed.identifier;
      return String(user.phone || '') === parsed.identifier;
    }) || null;
  }

  function passwordValidationMessage(password) {
    var value = String(password || '');
    if (value.length < 8 || value.length > 64) return '密码需为 8-64 个字符';
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return '密码需同时包含字母和数字';
    return '';
  }

  function validateEnterpriseRegistrationPayload(payload) {
    var companyName = String(payload.companyName || '').trim();
    var creditCode = String(payload.creditCode || '').trim().toUpperCase();
    var name = String(payload.name || '').trim();
    var city = String(payload.city || '').trim();
    var phone = normalizeLocalIdentifier(payload.phone);
    var email = normalizeLocalIdentifier(payload.email);
    if (companyName.length < 2 || companyName.length > 80) return '企业名称需为 2-80 个字符';
    if (!/^[0-9A-Z]{18}$/.test(creditCode)) return '统一社会信用代码需为 18 位字母或数字';
    if (name.length < 1 || name.length > 40) return '请填写负责人姓名（1-40 个字符）';
    if (!CITIES[city]) return '请选择有效的所在城市';
    if (!phone.ok || phone.channel !== 'phone') return '请输入有效的 11 位手机号';
    if (!email.ok || email.channel !== 'email') return '请输入有效的邮箱地址';
    if (!/^\d{6}$/.test(String(payload.code || '').trim())) return '请输入 6 位验证码';
    var passwordValidation = passwordValidationMessage(payload.password);
    if (passwordValidation) return passwordValidation;
    return '';
  }

  function validateIndividualRegistrationPayload(payload) {
    var name = String(payload.name || '').trim();
    var city = String(payload.city || '').trim();
    var phone = normalizeLocalIdentifier(payload.phone);
    var email = normalizeLocalIdentifier(payload.email);
    if (name.length < 2 || name.length > 40) return '姓名需为 2-40 个字符';
    if (!CITIES[city]) return '请选择有效的所在城市';
    if (!phone.ok || phone.channel !== 'phone') return '请输入有效的 11 位手机号';
    if (!email.ok || email.channel !== 'email') return '请输入有效的邮箱地址';
    if (!/^\d{6}$/.test(String(payload.code || '').trim())) return '请输入 6 位验证码';
    var passwordValidation = passwordValidationMessage(payload.password);
    if (passwordValidation) return passwordValidation;
    return '';
  }

  function localSixDigitCode() {
    if (window.crypto && window.crypto.getRandomValues) {
      var values = new Uint32Array(1);
      window.crypto.getRandomValues(values);
      return String(values[0] % 1000000).padStart(6, '0');
    }
    return String(Math.floor(Math.random() * 1000000)).padStart(6, '0');
  }

  async function localPasswordHash(password) {
    var value = String(password || '');
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        var bytes = new TextEncoder().encode(value);
        var digest = await window.crypto.subtle.digest('SHA-256', bytes);
        return 'sha256$' + Array.from(new Uint8Array(digest)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      } catch (error) {
        /* Fall back to a non-cryptographic offline demo marker below. */
      }
    }
    return 'plain:' + value;
  }

  async function localPasswordMatches(password, stored) {
    var expected = String(stored || '');
    if (expected.indexOf('sha256$') === 0) {
      var actual = await localPasswordHash(password);
      return actual === expected;
    }
    if (expected.indexOf('plain:') === 0) return expected.slice(6) === String(password);
    return expected === String(password);
  }

  function pruneLocalCodes(data) {
    var now = Date.now();
    data.codes = (data.codes || []).filter(function (record) {
      return record && Number(record.expiresAt) > now;
    });
  }

  function localCodeRecord(data, target, accountType, purpose) {
    return data.codes.find(function (record) {
      return record && record.target === target && record.accountType === accountType && record.purpose === purpose;
    }) || null;
  }

  function consumeLocalCode(data, target, accountType, purpose, code) {
    pruneLocalCodes(data);
    var record = localCodeRecord(data, target, accountType, purpose);
    if (!record) throw new Error('请先获取验证码');
    if (Number(record.expiresAt) <= Date.now()) {
      data.codes = data.codes.filter(function (item) { return item !== record; });
      writeLocalAuthStore(data);
      throw new Error('验证码已过期，请重新获取');
    }
    if (Number(record.attempts) >= 5) throw new Error('验证码错误次数过多，请重新获取');
    if (String(record.code) !== String(code)) {
      record.attempts = Number(record.attempts || 0) + 1;
      writeLocalAuthStore(data);
      throw new Error('验证码不正确');
    }
    data.codes = data.codes.filter(function (item) { return item !== record; });
  }

  function localRequestCode(payload) {
    var accountType = payload.accountType === 'individual' ? 'individual' : 'enterprise';
    var purpose = payload.purpose === 'register' ? 'register' : payload.purpose === 'reset' ? 'reset' : 'login';
    var parsed = normalizeLocalIdentifier(payload.identifier);
    if (!parsed.ok) throw new Error(parsed.message);
    var data = readLocalAuthStore();
    pruneLocalCodes(data);
    var targetPhone = '';

    if (purpose === 'register') {
      if (parsed.channel !== 'phone') throw new Error('注册验证码只发送到手机号，请填写 11 位手机号');
      if (localFindUserByIdentifier(data, parsed.identifier, accountType)) throw new Error('该手机号已注册，请直接登录');
      var emailValue = String(payload.email || '').trim();
      if (emailValue) {
        var emailParsed = normalizeLocalIdentifier(emailValue);
        if (!emailParsed.ok || emailParsed.channel !== 'email') throw new Error('请输入有效的邮箱地址');
        if (localFindAnyUserByIdentifier(data, emailParsed.identifier)) throw new Error('该邮箱已注册，请更换邮箱或直接登录');
      }
      targetPhone = parsed.identifier;
    } else if (purpose === 'login') {
      if (parsed.channel !== 'phone') throw new Error('短信验证码登录只支持手机号');
      if (!localFindUserByIdentifier(data, parsed.identifier, accountType)) throw new Error('该手机号尚未注册，请先注册账号');
      targetPhone = parsed.identifier;
    } else {
      var user = localFindUserByIdentifier(data, parsed.identifier, accountType);
      if (!user) throw new Error('该手机号/邮箱尚未注册，请检查账号类型');
      if (!user.phone) throw new Error('该账号未绑定手机号，无法重置密码');
      targetPhone = user.phone;
    }

    var now = Date.now();
    var previous = localCodeRecord(data, targetPhone, accountType, purpose);
    if (previous && now - Number(previous.createdAt) < LOCAL_OTP_COOLDOWN_MS) {
      var wait = Math.ceil((LOCAL_OTP_COOLDOWN_MS - (now - Number(previous.createdAt))) / 1000);
      throw new Error('验证码已发送，请 ' + Math.max(1, wait) + ' 秒后再试');
    }
    var code = localSixDigitCode();
    data.codes = data.codes.filter(function (record) {
      return record && !(record.target === targetPhone && record.accountType === accountType && record.purpose === purpose);
    });
    data.codes.push({
      target: targetPhone,
      channel: 'phone',
      accountType: accountType,
      purpose: purpose,
      code: code,
      expiresAt: now + LOCAL_OTP_TTL_MS,
      attempts: 0,
      createdAt: now
    });
    writeLocalAuthStore(data);
    return {
      ok: true,
      target: purpose === 'reset' ? maskLocalPhone(targetPhone) : targetPhone,
      maskedTarget: maskLocalPhone(targetPhone),
      channel: 'phone',
      expiresIn: Math.round(LOCAL_OTP_TTL_MS / 1000),
      cooldown: Math.round(LOCAL_OTP_COOLDOWN_MS / 1000),
      demoCode: code
    };
  }

  async function localRegister(payload) {
    var validation = validateEnterpriseRegistrationPayload(payload);
    if (validation) throw new Error(validation);
    var phone = normalizeLocalIdentifier(payload.phone);
    var email = normalizeLocalIdentifier(payload.email);
    var creditCode = String(payload.creditCode || '').trim().toUpperCase();
    var companyName = String(payload.companyName || '').trim();
    var name = String(payload.name || '').trim();
    var data = readLocalAuthStore();
    pruneLocalCodes(data);
    if (localFindAnyUserByIdentifier(data, phone.identifier)) throw new Error('该手机号已注册，请直接登录');
    if (localFindAnyUserByIdentifier(data, email.identifier)) throw new Error('该邮箱已注册，请更换邮箱或直接登录');
    consumeLocalCode(data, phone.identifier, 'enterprise', 'register', String(payload.code || '').trim());
    var existingEnterpriseUser = data.users.find(function (user) {
      return (user.role || 'enterprise') === 'enterprise' && user.creditCode === creditCode;
    });
    var enterpriseId;
    var enterpriseRole;
    var enterprise;
    if (existingEnterpriseUser) {
      if (String(existingEnterpriseUser.companyName || '').trim() !== companyName) {
        throw new Error('企业名称与统一社会信用代码不匹配，请核对后重试');
      }
      enterpriseId = existingEnterpriseUser.enterpriseId;
      enterpriseRole = 'member';
      enterprise = existingEnterpriseUser.enterprise;
    } else {
      enterpriseId = 'ent-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      enterpriseRole = 'primary';
      enterprise = {
        id: enterpriseId,
        name: companyName,
        creditCode: creditCode,
        city: String(payload.city).trim(),
        status: 'active',
        creditGrade: null,
        creditScore: null,
        reviewNote: '离线演示：未调用外部企业核验接口'
      };
    }
    var user = {
      id: 'usr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      role: 'enterprise',
      name: name,
      companyName: companyName,
      creditCode: creditCode,
      city: String(payload.city).trim(),
      contact: name,
      phone: phone.identifier,
      email: email.identifier,
      account: phone.identifier,
      passwordHash: await localPasswordHash(payload.password),
      enterpriseId: enterpriseId,
      enterpriseRole: enterpriseRole,
      membershipStatus: 'active',
      workspaceId: enterpriseId,
      enterprise: enterprise,
      createdAt: new Date().toISOString()
    };
    data.users.push(user);
    data.session = { role: 'enterprise', userId: user.id };
    writeLocalAuthStore(data);
    return { role: 'enterprise', user: publicLocalUser(user) };
  }

  async function localRegisterIndividual(payload) {
    var validation = validateIndividualRegistrationPayload(payload);
    if (validation) throw new Error(validation);
    var phone = normalizeLocalIdentifier(payload.phone);
    var email = normalizeLocalIdentifier(payload.email);
    var data = readLocalAuthStore();
    pruneLocalCodes(data);
    if (localFindAnyUserByIdentifier(data, phone.identifier)) throw new Error('该手机号已注册，请直接登录');
    if (localFindAnyUserByIdentifier(data, email.identifier)) throw new Error('该邮箱已注册，请更换邮箱或直接登录');
    consumeLocalCode(data, phone.identifier, 'individual', 'register', String(payload.code || '').trim());
    var user = {
      id: 'usr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      role: 'individual',
      name: String(payload.name).trim(),
      companyName: String(payload.name).trim(),
      city: String(payload.city).trim(),
      contact: String(payload.name).trim(),
      phone: phone.identifier,
      email: email.identifier,
      account: phone.identifier,
      passwordHash: await localPasswordHash(payload.password),
      enterpriseId: null,
      enterpriseRole: null,
      membershipStatus: 'active',
      workspaceId: null,
      enterprise: null,
      createdAt: new Date().toISOString()
    };
    data.users.push(user);
    data.session = { role: 'individual', userId: user.id };
    writeLocalAuthStore(data);
    return { role: 'individual', user: publicLocalUser(user) };
  }

  function localLogin(payload) {
    var accountType = payload.accountType === 'individual' ? 'individual' : 'enterprise';
    var parsed = normalizeLocalIdentifier(payload.identifier);
    if (!parsed.ok) throw new Error(parsed.message);
    if (parsed.channel !== 'phone') throw new Error('短信验证码登录只支持手机号');
    var code = String(payload.code || '').trim();
    if (!/^\d{6}$/.test(code)) throw new Error('请输入 6 位验证码');
    var data = readLocalAuthStore();
    pruneLocalCodes(data);
    var user = localFindUserByIdentifier(data, parsed.identifier, accountType);
    if (!user) throw new Error('账号不存在或验证码不正确');
    consumeLocalCode(data, parsed.identifier, accountType, 'login', code);
    data.session = { role: accountType, userId: user.id };
    writeLocalAuthStore(data);
    return { role: accountType, user: publicLocalUser(user) };
  }

  async function localLoginPassword(payload) {
    var accountType = payload.accountType === 'individual' ? 'individual' : 'enterprise';
    var parsed = normalizeLocalIdentifier(payload.identifier);
    if (!parsed.ok) throw new Error(parsed.message);
    if (!payload.password) throw new Error('请输入密码');
    var data = readLocalAuthStore();
    var user = localFindUserByIdentifier(data, parsed.identifier, accountType);
    if (!user || !(await localPasswordMatches(payload.password, user.passwordHash))) {
      throw new Error('账号或密码不正确');
    }
    data.session = { role: accountType, userId: user.id };
    writeLocalAuthStore(data);
    return { role: accountType, user: publicLocalUser(user) };
  }

  async function localResetPassword(payload) {
    var accountType = payload.accountType === 'individual' ? 'individual' : 'enterprise';
    var data = readLocalAuthStore();
    pruneLocalCodes(data);
    var user = localFindUserByIdentifier(data, payload.identifier, accountType);
    if (!user) throw new Error('该手机号/邮箱尚未注册，请检查账号类型');
    if (!user.phone) throw new Error('该账号未绑定手机号，无法重置密码');
    var validation = passwordValidationMessage(payload.password);
    if (validation) throw new Error(validation);
    consumeLocalCode(data, user.phone, accountType, 'reset', String(payload.code || '').trim());
    user.passwordHash = await localPasswordHash(payload.password);
    writeLocalAuthStore(data);
    return { ok: true };
  }

  function localLogout() {
    var data = readLocalAuthStore();
    data.session = null;
    writeLocalAuthStore(data);
  }

  async function authPost(path, payload) {
    var response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    var data = {};
    try {
      data = await response.json();
    } catch (error) {
      /* Keep a generic error below. */
    }
    if (!response.ok) throw new Error(data.error || '请求失败，请稍后重试');
    return data;
  }

  async function authGet(path) {
    var response = await fetch(path, { cache: 'no-store' });
    var data = {};
    try {
      data = await response.json();
    } catch (error) {
      /* Keep a generic error below. */
    }
    if (!response.ok) throw new Error(data.error || '请求失败，请稍后重试');
    return data;
  }

  async function requestVerificationCode(payload) {
    if (storageMode === 'api') {
      return authPost('/api/auth/request-code', payload);
    }
    return localRequestCode(payload);
  }

  async function registerEnterprise(payload) {
    if (storageMode === 'api') {
      var data = await authPost('/api/auth/register', payload);
      return data.auth;
    }
    return localRegister(payload);
  }

  async function registerIndividual(payload) {
    if (storageMode === 'api') {
      var data = await authPost('/api/auth/register-individual', payload);
      return data.auth;
    }
    return localRegisterIndividual(payload);
  }

  async function loginEnterprisePassword(payload) {
    var requestPayload = Object.assign({}, payload, { accountType: 'enterprise' });
    if (storageMode === 'api') {
      var data = await authPost('/api/auth/login-password', requestPayload);
      return data.auth;
    }
    return localLoginPassword(requestPayload);
  }

  async function loginIndividualPassword(payload) {
    var requestPayload = Object.assign({}, payload, { accountType: 'individual' });
    if (storageMode === 'api') {
      var data = await authPost('/api/auth/login-password', requestPayload);
      return data.auth;
    }
    return localLoginPassword(requestPayload);
  }

  async function loginEnterprise(payload) {
    var requestPayload = Object.assign({}, payload, { accountType: 'enterprise' });
    if (storageMode === 'api') {
      var data = await authPost('/api/auth/login', requestPayload);
      return data.auth;
    }
    return localLogin(requestPayload);
  }

  async function loginIndividual(payload) {
    var requestPayload = Object.assign({}, payload, { accountType: 'individual' });
    if (storageMode === 'api') {
      var data = await authPost('/api/auth/login', requestPayload);
      return data.auth;
    }
    return localLogin(requestPayload);
  }

  async function resetPassword(payload) {
    if (storageMode === 'api') {
      return authPost('/api/auth/password/reset', payload);
    }
    return localResetPassword(payload);
  }

  async function logout() {
    if (storageMode === 'api') {
      try {
        await authPost('/api/auth/logout', {});
      } catch (error) {
        showToast(error.message || '退出登录失败，请稍后重试。');
        return;
      }
      try {
        await reloadBootstrapData();
      } catch (error) {
        authSession = null;
        store = normalizeStore(SEED);
        applyAuthUi();
      }
    } else {
      localLogout();
      authSession = null;
      applyAuthUi();
    }
    enterpriseOverview = null;
    accountOverview = null;
    adminEnterprises = null;
    adminAccounts = null;
    aiChatMessages = [];
    aiChatBusy = false;
    closeAiAssistant();
    state.authNext = null;
    state.authDemoCode = null;
    applyAuthUi();
    showToast('已退出登录。');
    go('home');
  }

  function showAuthMessage(message, tone) {
    var box = $('#authMessage');
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = '';
      box.className = 'auth-message';
      return;
    }
    box.textContent = message;
    box.className = 'auth-message' + (tone ? ' ' + tone : '');
    box.hidden = false;
  }

  function renderAuth() {
    if (state.authType !== 'individual') state.authType = 'enterprise';
    if (['password', 'code', 'register', 'reset'].indexOf(state.authTab) === -1) state.authTab = 'password';
    var individual = state.authType === 'individual';
    var tab = state.authTab;
    var reset = tab === 'reset';

    var enterprisePanel = $('#authEnterprisePanel');
    if (enterprisePanel) enterprisePanel.hidden = individual || reset;
    var individualPanel = $('#authIndividualPanel');
    if (individualPanel) individualPanel.hidden = !individual || reset;
    var resetPanel = $('#authResetPanel');
    if (resetPanel) resetPanel.hidden = !reset;

    $all('[data-auth-kind]').forEach(function (button) {
      var active = button.getAttribute('data-auth-kind') === state.authType;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });

    var enterpriseForms = {
      password: $('#authLoginForm'),
      code: $('#authCodeLoginForm'),
      register: $('#authRegisterForm')
    };
    var individualForms = {
      password: $('#authIndividualLoginForm'),
      code: $('#authIndividualCodeLoginForm'),
      register: $('#authIndividualRegisterForm')
    };
    Object.keys(enterpriseForms).forEach(function (key) {
      if (enterpriseForms[key]) enterpriseForms[key].hidden = individual || reset || tab !== key;
    });
    Object.keys(individualForms).forEach(function (key) {
      if (individualForms[key]) individualForms[key].hidden = !individual || reset || tab !== key;
    });

    $all('[data-auth-tab]').forEach(function (button) {
      var active = button.getAttribute('data-auth-tab') === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });

    var demoBox = $('#authDemoCode');
    if (demoBox) {
      if (state.authDemoCode && state.authDemoCode.code) {
        demoBox.hidden = false;
        demoBox.innerHTML = '<strong>演示验证码：' + e(state.authDemoCode.code) + '</strong>' +
          '<span>' + e(state.authDemoCode.target || '') + ' · 有效期 5 分钟 · 正式短信发送后不再显示</span>';
      } else {
        demoBox.hidden = true;
        demoBox.innerHTML = '';
      }
    }

    var kicker = $('#authKicker');
    var title = $('#authTitle');
    var subtitle = $('#authSubtitle');
    var resetHint = $('#authResetHint');
    if (kicker) kicker.textContent = reset ? 'RESET PASSWORD' : (individual ? 'PERSONAL LOGIN' : 'ENTERPRISE LOGIN');
    if (reset) {
      if (title) title.textContent = (individual ? '个人' : '企业') + '密码重置';
      if (subtitle) subtitle.textContent = '输入邮箱或手机号，验证码发送到账号绑定的手机号；重置后回到登录。';
      if (resetHint) resetHint.textContent = '验证码只发送到该账号绑定的手机号，不发送邮件；验证码 5 分钟内有效。';
    } else if (individual && tab === 'register') {
      if (title) title.textContent = '注册个人';
      if (subtitle) subtitle.textContent = '验证手机号并设置密码，同时登记邮箱作为登录账号。';
    } else if (individual && tab === 'code') {
      if (title) title.textContent = '个人短信登录';
      if (subtitle) subtitle.textContent = '使用注册手机号接收验证码登录个人账号。';
    } else if (individual) {
      if (title) title.textContent = '个人密码登录';
      if (subtitle) subtitle.textContent = '使用邮箱或手机号加密码登录；也可以切换手机验证码登录。';
    } else if (tab === 'register') {
      if (title) title.textContent = '注册企业';
      if (subtitle) subtitle.textContent = '填写企业、第一负责人、手机号、邮箱和密码；手机号验证后提交。';
    } else if (tab === 'code') {
      if (title) title.textContent = '企业短信登录';
      if (subtitle) subtitle.textContent = '使用注册手机号接收验证码登录企业账号。';
    } else {
      if (title) title.textContent = '企业密码登录';
      if (subtitle) subtitle.textContent = '使用邮箱或手机号加密码登录企业账号；也可以切换手机验证码登录。';
    }

    if (reset) {
      $all('[data-auth-tab]').forEach(function (button) { button.classList.remove('is-active'); });
    }
    if (state.authNotice) showAuthMessage(state.authNotice, 'is-info');
    else showAuthMessage('', '');
  }

  function initAuthForm() {
    if (authFormReady) return;
    var cityOptions = '<option value="">请选择所在城市</option>' + Object.keys(CITIES).map(function (city) {
      return '<option value="' + e(city) + '">' + e(CITIES[city].province) + ' · ' + e(city) + '</option>';
    }).join('');
    ['#authRegisterCity', '#authIndividualRegisterCity'].forEach(function (selector) {
      var citySelect = $(selector);
      if (citySelect) citySelect.innerHTML = cityOptions;
    });

    $all('[data-auth-kind]').forEach(function (button) {
      button.addEventListener('click', function () {
        state.authType = button.getAttribute('data-auth-kind') === 'individual' ? 'individual' : 'enterprise';
        state.authTab = state.authTab === 'reset' ? 'reset' : 'password';
        state.authNotice = '';
        state.authDemoCode = null;
        renderAuth();
      });
    });

    $all('[data-auth-tab]').forEach(function (button) {
      button.addEventListener('click', function () {
        state.authTab = button.getAttribute('data-auth-tab') || 'password';
        state.authNotice = '';
        state.authDemoCode = null;
        renderAuth();
      });
    });

    $all('[data-auth-action="forgot"]').forEach(function (button) {
      button.addEventListener('click', function () {
        state.authTab = 'reset';
        state.authNotice = '';
        state.authDemoCode = null;
        renderAuth();
      });
    });
    var backToLogin = $('[data-auth-action="back-to-login"]');
    if (backToLogin) {
      backToLogin.addEventListener('click', function () {
        state.authTab = 'password';
        state.authNotice = '';
        state.authDemoCode = null;
        renderAuth();
      });
    }

    var card = $('.auth-card');
    if (card) {
      card.addEventListener('input', function () {
        if (state.authNotice) state.authNotice = '';
        showAuthMessage('', '');
      });
    }

    var codeButtonConfigs = [
      { button: '#authCodeLoginSendCode', target: '#authCodeLoginPhone', code: '#authCodeLoginCode', accountType: 'enterprise', purpose: 'login', tab: 'code' },
      { button: '#authRegisterSendCode', target: '#authRegisterPhone', code: '#authRegisterCode', email: '#authRegisterEmail', accountType: 'enterprise', purpose: 'register', tab: 'register' },
      { button: '#authIndividualSendCode', target: '#authIndividualCodePhone', code: '#authIndividualCode', accountType: 'individual', purpose: 'login', tab: 'code' },
      { button: '#authIndividualRegisterSendCode', target: '#authIndividualRegisterPhone', code: '#authIndividualRegisterCode', email: '#authIndividualRegisterEmail', accountType: 'individual', purpose: 'register', tab: 'register' },
      { button: '#authResetSendCode', target: '#authResetIdentifier', code: '#authResetCode', accountType: 'state', purpose: 'reset', tab: 'reset' }
    ];
    codeButtonConfigs.forEach(function (config) {
      var button = $(config.button);
      if (button) button.addEventListener('click', function () { requestCodeForForm(config, button); });
    });

    var bindings = [
      ['#authLoginForm', 'submit', onAuthLoginSubmit],
      ['#authCodeLoginForm', 'submit', onAuthCodeLoginSubmit],
      ['#authRegisterForm', 'submit', onAuthRegisterSubmit],
      ['#authIndividualLoginForm', 'submit', onAuthIndividualLoginSubmit],
      ['#authIndividualCodeLoginForm', 'submit', onAuthIndividualCodeLoginSubmit],
      ['#authIndividualRegisterForm', 'submit', onAuthIndividualRegisterSubmit],
      ['#authResetForm', 'submit', onAuthResetSubmit]
    ];
    bindings.forEach(function (binding) {
      var form = $(binding[0]);
      if (form) form.addEventListener(binding[1], binding[2]);
    });
    authFormReady = true;
  }

  function beginOtpCooldown(button, seconds) {
    if (!button) return;
    if (button._otpCooldownTimer) window.clearInterval(button._otpCooldownTimer);
    var remaining = Math.max(1, Math.ceil(Number(seconds) || 60));
    button.dataset.sending = '';
    button.dataset.cooldown = '1';
    button.disabled = true;
    button.textContent = '重新获取 ' + remaining + 's';
    button._otpCooldownTimer = window.setInterval(function () {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(button._otpCooldownTimer);
        button._otpCooldownTimer = null;
        button.disabled = false;
        button.dataset.cooldown = '';
        button.textContent = '获取验证码';
        return;
      }
      button.textContent = '重新获取 ' + remaining + 's';
    }, 1000);
  }

  function isCodeRequestContextActive(config) {
    if (config.accountType !== 'state' && state.authType !== config.accountType) return false;
    return state.authTab === config.tab;
  }

  async function requestCodeForForm(config, button) {
    if (!button || button.dataset.sending === '1' || button.dataset.cooldown === '1') return;
    var targetInput = $(config.target);
    var codeInput = $(config.code);
    var identifier = targetInput ? targetInput.value.trim() : '';
    var parsed = normalizeLocalIdentifier(identifier);
    var accountType = config.accountType === 'state' ? state.authType : config.accountType;
    if (!parsed.ok) {
      showAuthMessage(parsed.message, 'is-error');
      if (targetInput) targetInput.focus();
      return;
    }
    if (config.purpose !== 'reset' && parsed.channel !== 'phone') {
      showAuthMessage('验证码只发送到手机号，请填写 11 位手机号。', 'is-error');
      if (targetInput) targetInput.focus();
      return;
    }

    state.authDemoCode = null;
    state.authNotice = '';
    button.dataset.sending = '1';
    button.disabled = true;
    button.textContent = '发送中...';
    renderAuth();

    try {
      var payload = {
        identifier: identifier,
        accountType: accountType,
        purpose: config.purpose
      };
      if (config.email) {
        var emailInput = $(config.email);
        payload.email = emailInput ? emailInput.value.trim() : '';
      }
      var result = await requestVerificationCode(payload);
      beginOtpCooldown(button, result && result.cooldown ? result.cooldown : 60);
      if (!isCodeRequestContextActive(config)) return;
      if (result && result.demoCode) {
        state.authDemoCode = {
          code: result.demoCode,
          target: result.target || '',
          channel: result.channel,
          purpose: config.purpose
        };
        state.authNotice = '';
      } else {
        state.authDemoCode = null;
        state.authNotice = '验证码已发送到手机，请查收短信。';
      }
      renderAuth();
      if (codeInput) codeInput.focus();
    } catch (error) {
      button.disabled = false;
      button.dataset.sending = '';
      button.textContent = '获取验证码';
      if (isCodeRequestContextActive(config)) {
        state.authDemoCode = null;
        showAuthMessage(error.message || '验证码发送失败，请稍后重试。', 'is-error');
      }
    }
  }

  function setAuthBusy(form, busy) {
    if (!form) return;
    $all('button[type="submit"]', form).forEach(function (button) {
      button.disabled = busy;
    });
  }

  async function finishAccountAuth(auth, message) {
    var reloadFailed = false;
    if (storageMode === 'api') {
      try {
        await reloadBootstrapData();
      } catch (error) {
        reloadFailed = true;
        authSession = auth;
        store = normalizeStore(SEED);
        applyAuthUi();
      }
    } else {
      authSession = auth;
      applyAuthUi();
    }
    state.authNotice = '';
    state.authDemoCode = null;
    var current = authSession || auth;
    var pendingEnterprise = current && current.role === 'enterprise' && current.user && !current.user.workspaceId;
    var requestedNext = state.authNext;
    var next = requestedNext || 'home';
    state.authNext = null;
    if (pendingEnterprise) next = 'enterprise';
    if (next === 'auth') next = 'home';
    if (next === 'workbench' && !isAdmin()) next = 'home';
    if (!requestedNext && current && current.user && current.user.isAdmin) next = 'workbench';
    if (requestedNext === 'auth' || requestedNext === 'workbench') next = current && current.user && current.user.isAdmin ? 'workbench' : 'home';
    closeMobileNav();
    if (reloadFailed) showToast('已登录，但站点数据加载失败，请刷新页面。');
    else showToast(message || ('已登录：' + (current.user.name || current.user.companyName)));
    go(next);
  }

  async function finishEnterpriseAuth(auth, message) {
    await finishAccountAuth(auth, message);
  }

  async function finishIndividualAuth(auth, message) {
    await finishAccountAuth(auth, message);
  }

  async function onAuthLoginSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      var auth = await loginEnterprisePassword({
        identifier: $('#authLoginIdentifier').value.trim(),
        password: $('#authLoginPassword').value
      });
      form.reset();
      await finishEnterpriseAuth(auth);
    } catch (error) {
      showAuthMessage(error.message || '登录失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  async function onAuthCodeLoginSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      var auth = await loginEnterprise({
        identifier: $('#authCodeLoginPhone').value.trim(),
        code: $('#authCodeLoginCode').value.trim()
      });
      form.reset();
      await finishEnterpriseAuth(auth);
    } catch (error) {
      showAuthMessage(error.message || '登录失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  async function onAuthIndividualLoginSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      var auth = await loginIndividualPassword({
        identifier: $('#authIndividualIdentifier').value.trim(),
        password: $('#authIndividualPassword').value
      });
      form.reset();
      await finishIndividualAuth(auth);
    } catch (error) {
      showAuthMessage(error.message || '登录失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  async function onAuthIndividualCodeLoginSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      var auth = await loginIndividual({
        identifier: $('#authIndividualCodePhone').value.trim(),
        code: $('#authIndividualCode').value.trim()
      });
      form.reset();
      await finishIndividualAuth(auth);
    } catch (error) {
      showAuthMessage(error.message || '登录失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  async function onAuthRegisterSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var payload = {
      companyName: $('#authRegisterCompany').value.trim(),
      creditCode: $('#authRegisterCreditCode').value.trim().toUpperCase(),
      name: $('#authRegisterName').value.trim(),
      city: $('#authRegisterCity').value,
      phone: $('#authRegisterPhone').value.trim(),
      email: $('#authRegisterEmail').value.trim(),
      code: $('#authRegisterCode').value.trim(),
      password: $('#authRegisterPassword').value
    };
    var validation = validateEnterpriseRegistrationPayload(payload);
    if (validation) { showAuthMessage(validation, 'is-error'); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      var auth = await registerEnterprise(payload);
      form.reset();
      await finishEnterpriseAuth(auth, '企业注册成功，已自动登录：' + auth.user.companyName);
    } catch (error) {
      showAuthMessage(error.message || '注册失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  async function onAuthIndividualRegisterSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var payload = {
      name: $('#authIndividualRegisterName').value.trim(),
      city: $('#authIndividualRegisterCity').value,
      phone: $('#authIndividualRegisterPhone').value.trim(),
      email: $('#authIndividualRegisterEmail').value.trim(),
      code: $('#authIndividualRegisterCode').value.trim(),
      password: $('#authIndividualRegisterPassword').value,
      applyAdmin: !!($('#authIndividualApplyAdmin') && $('#authIndividualApplyAdmin').checked)
    };
    var validation = validateIndividualRegistrationPayload(payload);
    if (validation) { showAuthMessage(validation, 'is-error'); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      var auth = await registerIndividual(payload);
      form.reset();
      var registrationsMessage = '个人账号注册成功，已自动登录：' + auth.user.name;
      if (auth.user && auth.user.isSuperAdmin) registrationsMessage = '平台总管理个人账号注册成功，已自动登录。';
      else if (auth.user && auth.user.adminRequestStatus === 'pending') registrationsMessage = '个人账号注册成功；平台管理员申请已提交，等待总管理审批。';
      await finishIndividualAuth(auth, registrationsMessage);
    } catch (error) {
      showAuthMessage(error.message || '注册失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  async function onAuthResetSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    var password = $('#authResetPassword').value;
    var passwordError = passwordValidationMessage(password);
    if (passwordError) { showAuthMessage(passwordError, 'is-error'); return; }
    showAuthMessage('', '');
    setAuthBusy(form, true);
    try {
      await resetPassword({
        identifier: $('#authResetIdentifier').value.trim(),
        accountType: state.authType,
        code: $('#authResetCode').value.trim(),
        password: password
      });
      form.reset();
      state.authTab = 'password';
      state.authNotice = '密码已重置，请使用新密码登录。';
      state.authDemoCode = null;
      renderAuth();
      showToast('密码已重置，请使用新密码登录。');
    } catch (error) {
      showAuthMessage(error.message || '密码重置失败，请稍后重试。', 'is-error');
    } finally {
      setAuthBusy(form, false);
    }
  }

  function createInitialState() {
    return {
      view: 'home',
      selectedProjectId: null,
      selectedCompanyId: null,
      projectFilters: freshProjectFilters(),
      supplyFilters: freshSupplyFilters(),
      creditSearch: '',
      creditVisibleCount: 12,
      chamberFilter: 'all',
      match: { projectId: null, materialId: null },
      authType: 'enterprise',
        authTab: 'password',
      authNotice: '',
      authDemoCode: null,
      authNext: null
    };
  }

  function freshProjectFilters(overrides) {
    var base = {
      provinces: [],
      materials: [],
      stages: [],
      risks: [],
      status: 'all',
      search: '',
      sort: 'latest'
    };
    if (overrides) {
      Object.keys(overrides).forEach(function (key) { base[key] = overrides[key]; });
    }
    return base;
  }

  function freshSupplyFilters(overrides) {
    var base = {
      categories: [],
      provinces: [],
      types: [],
      qualities: [],
      search: '',
      sort: 'newest'
    };
    if (overrides) {
      Object.keys(overrides).forEach(function (key) { base[key] = overrides[key]; });
    }
    return base;
  }

  /* ---------------------------------------------------------
     Domain helpers
     --------------------------------------------------------- */
  function findProject(id) {
    return store.projects.find(function (p) { return p.id === id; }) || null;
  }

  function findSupplier(id) {
    return store.suppliers.find(function (s) { return s.id === id; }) || null;
  }

  function findCompany(id) {
    return store.companies.find(function (c) { return c.id === id; }) || null;
  }

  function normalizedSpec(value) {
    return String(value == null ? '' : value).trim().toLowerCase();
  }

  function projectRisk(project) {
    var risk = project && project.riskLevel;
    return RISK_LEVELS && RISK_LEVELS[risk] ? risk : 'medium';
  }

  function projectRiskLabel(project) {
    var risk = projectRisk(project);
    return RISK_LEVELS && RISK_LEVELS[risk] ? RISK_LEVELS[risk].label : '一般房建 / 市政工程';
  }

  function projectRiskTag(project) {
    var risk = projectRisk(project);
    var info = RISK_LEVELS && RISK_LEVELS[risk];
    return '<span class="tag risk-tag risk-' + e(risk) + '">' + e(info ? info.short : risk) + '</span>';
  }

  function projectProcurementType(project) {
    return project && project.procurementType === 'urgent' ? 'urgent' : 'normal';
  }

  function projectProcurementLabel(project) {
    return projectProcurementType(project) === 'urgent' ? '急售采购单' : '普通采购单';
  }

  function projectProcurementTag(project) {
    var urgent = projectProcurementType(project) === 'urgent';
    return '<span class="tag ' + (urgent ? 'urgent-tag' : 'soft') + '">' + e(projectProcurementLabel(project)) + '</span>';
  }

  function offerSpec(offer) {
    return String((offer && offer.spec) || (offer && offer.category) || '').trim();
  }

  function offerQualityGrade(offer) {
    var grade = offer && offer.qualityGrade;
    return QUALITY_GRADES && QUALITY_GRADES[grade] ? grade : 'B';
  }

  function offerQualityInfo(offer) {
    var grade = offerQualityGrade(offer);
    return QUALITY_GRADES && QUALITY_GRADES[grade] ? QUALITY_GRADES[grade] : { label: grade, score: 82, hint: '' };
  }

  function offerListingType(offer) {
    return offer && offer.listingType === 'urgent' ? 'urgent' : 'normal';
  }

  function offerListingInfo(offer) {
    var type = offerListingType(offer);
    return LISTING_TYPES && LISTING_TYPES[type] ? LISTING_TYPES[type] : { label: type === 'urgent' ? '急售 / 急出' : '常规供货', hint: '' };
  }

  function offerReviewStatus(supplier, offer) {
    if (offer && ['pending', 'approved', 'rejected'].indexOf(offer.reviewStatus) > -1) return offer.reviewStatus;
    return supplier && supplier.verified ? 'approved' : 'pending';
  }

  function offerImages(offer) {
    return offer && Array.isArray(offer.images) ? offer.images.filter(Boolean) : [];
  }

  function offerImageUrl(image) {
    if (!image) return '';
    if (isHttpUrl(image.url)) return image.url;
    if (image.url) return safeFileUrl(image.url);
    return '';
  }

  function getApprovedListings() {
    var listings = [];
    store.suppliers.forEach(function (supplier) {
      if (!supplier || supplier.verified !== true) return;
      (supplier.offers || []).forEach(function (offer) {
        if (!offer || offerReviewStatus(supplier, offer) !== 'approved') return;
        listings.push({ supplier: supplier, offer: offer });
      });
    });
    return listings;
  }

  function getPendingListings() {
    var listings = [];
    store.suppliers.forEach(function (supplier) {
      if (!supplier || supplier.verified !== true) return;
      (supplier.offers || []).forEach(function (offer) {
        if (offer && offerReviewStatus(supplier, offer) === 'pending') listings.push({ supplier: supplier, offer: offer });
      });
    });
    return listings;
  }

  function medianCase(values) {
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    if (!sorted.length) return null;
    var middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : round((sorted[middle - 1] + sorted[middle]) / 2, 2);
  }

  function listingPriceReference(offer) {
    if (!offer) return null;
    var listings = getApprovedListings();
    var candidates = listings.filter(function (item) {
      return item.offer && item.offer.id !== offer.id &&
        item.offer.category === offer.category &&
        offerListingType(item.offer) !== 'urgent';
    });
    var exact = candidates.filter(function (item) {
      return normalizedSpec(offerSpec(item.offer)) === normalizedSpec(offerSpec(offer));
    });
    if (exact.length >= 3) candidates = exact;
    var prices = candidates.map(function (item) { return Number(item.offer.price); }).filter(function (value) {
      return Number.isFinite(value) && value > 0;
    });
    if (prices.length < 3) return null;
    return { median: medianCase(prices), count: prices.length };
  }

  function listingPriceAnomaly(offer) {
    var reference = listingPriceReference(offer);
    var source = 'market';
    if (!reference || !reference.median) {
      var cost = Number(offer.cost);
      if (!Number.isFinite(cost) || cost <= 0) return null;
      reference = { median: cost, count: 0 };
      source = 'cost';
    }
    var price = Number(offer.price);
    var label = source === 'cost' ? '' : '同品类参考中位价';
    var urgent = offerListingType(offer) === 'urgent';
    if (urgent) {
      if (price < reference.median * (source === 'cost' ? 0.55 : 0.7)) {
        return {
          level: 'urgent-low',
          source: source,
          reference: reference.median,
          referenceLabel: label,
          message: source === 'cost' ? '急售价明显偏低，按急售标签展示，由人工复核' : '急售价低于同品类参考中位价，按急售标签展示，由人工复核'
        };
      }
      return null;
    }
    if (price < reference.median * (source === 'cost' ? 0.55 : 0.6)) {
      return {
        level: 'low',
        source: source,
        reference: reference.median,
        referenceLabel: label,
        message: source === 'cost' ? '报价明显低于常规区间，需核实是否为急售或质量差异' : '报价明显低于同品类参考中位价，需核实是否为急售或质量差异'
      };
    }
    if (source === 'market' && price > reference.median * 1.6) {
      return { level: 'high', source: source, reference: reference.median, referenceLabel: label, message: '报价明显高于同品类参考中位价，建议核对规格与交期' };
    }
    return null;
  }

  function offerAllowedForProject(project, offer) {
    var risk = projectRisk(project);
    var channel = projectProcurementType(project);
    if (channel === 'urgent') {
      return risk !== 'high' && offerListingType(offer) === 'urgent';
    }
    if (offerListingType(offer) === 'urgent') return false;
    if (risk === 'high') return offerQualityGrade(offer) !== 'C';
    return true;
  }

  function bestOfferForMaterial(supplier, material, project) {
    if (!supplier || supplier.verified !== true || !material) return null;
    var offers = (supplier.offers || []).filter(function (offer) {
      return offer && offerReviewStatus(supplier, offer) === 'approved' &&
        offer.category === material.category &&
        offerAllowedForProject(project, offer);
    });
    if (!offers.length) return null;
    offers.sort(function (a, b) {
      var specA = normalizedSpec(offerSpec(a)) === normalizedSpec(material.spec || material.category) ? 0 : 1;
      var specB = normalizedSpec(offerSpec(b)) === normalizedSpec(material.spec || material.category) ? 0 : 1;
      if (specA !== specB) return specA - specB;
      var quality = offerQualityInfo(b).score - offerQualityInfo(a).score;
      if (quality !== 0) return quality;
      if (offerListingType(a) !== offerListingType(b)) {
        if (projectProcurementType(project) === 'urgent') return offerListingType(a) === 'urgent' ? -1 : 1;
        return offerListingType(a) === 'normal' ? -1 : 1;
      }
      return Number(a.price) - Number(b.price);
    });
    return offers[0];
  }

  function materialRemaining(material) {
    return Math.max(0, round((Number(material.quantity) || 0) - (Number(material.locked) || 0), 3));
  }

  function materialProgress(material) {
    var quantity = Number(material.quantity) || 0;
    if (quantity <= 0) return 0;
    return clamp(Math.round(((Number(material.locked) || 0) / quantity) * 100), 0, 100);
  }

  function isProjectCompleted(project) {
    return project.materials.length > 0 && project.materials.every(function (m) { return materialRemaining(m) <= 0; });
  }

  function projectRemainingCount(project) {
    return project.materials.filter(function (m) { return materialRemaining(m) > 0; }).length;
  }

  function projectStatus(project) {
    if (!project.verified) return 'pending';
    if (isProjectCompleted(project)) return 'completed';
    return 'active';
  }

  function getVerifiedProjects() {
    return store.projects.filter(function (p) { return p.verified; });
  }

  function getMatchableProjects() {
    return getVerifiedProjects().filter(function (p) { return !isProjectCompleted(p); });
  }

  function chamberCounts(company) {
    var records = company && Array.isArray(company.chamberRecords) ? company.chamberRecords : [];
    return {
      honors: records.filter(function (r) { return r.type === 'honor'; }).length,
      warnings: records.filter(function (r) { return r.type === 'warning'; }).length,
      total: records.length
    };
  }

  function totalChamberRecords() {
    return store.companies.reduce(function (sum, c) {
      return sum + (Array.isArray(c.chamberRecords) ? c.chamberRecords.length : 0);
    }, 0);
  }

  function sortedRecords(company) {
    if (!company || !Array.isArray(company.chamberRecords)) return [];
    return company.chamberRecords.slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date));
    });
  }

  function creditGrade(score) {
    if (score >= 90) return 'A+ 级 · 优秀';
    if (score >= 85) return 'A 级 · 稳健';
    if (score >= 75) return 'B 级 · 良好';
    if (score >= 65) return 'C 级 · 关注';
    return 'D 级 · 高风险';
  }

  function statusClass(status) {
    if (status === '有效' || status === '已公示') return 'green';
    if (status === '已整改' || status === '已通报') return 'amber';
    if (status === '永久清退' || status === '清退中' || status === '失效' || status === '已过期') return 'red';
    return 'blue';
  }

  function recordTypeLabel(type) {
    return type === 'warning' ? '商会通报' : '商会荣誉';
  }

  function recordIcon(type) {
    return type === 'warning' ? 'i-alert' : 'i-award';
  }

  function isHttpUrl(value) {
    return /^https?:\/\//i.test(String(value || '').trim());
  }

  function safeFileUrl(value) {
    var text = String(value || '').trim();
    if (/^https?:\/\//i.test(text)) return text;
    if (/^\/uploads\/[A-Za-z0-9._-]+$/.test(text)) return text;
    return '';
  }

  function getVerifiedCompanies() {
    return store.companies.filter(function (c) { return c.verified !== false; });
  }

  function getFilteredCompanies() {
    var query = state.creditSearch;
    var verified = getVerifiedCompanies();
    if (!query) return verified;
    return verified.filter(function (c) {
      var haystack = [c.name, c.short, c.city, c.province, c.type, c.creditNo, c.address, c.district]
        .concat(c.certificates || [])
        .join(' ');
      return matchesTokens(query, haystack);
    });
  }

  /* ---------------------------------------------------------
     Distance and matching
     --------------------------------------------------------- */
  function haversine(lng1, lat1, lng2, lat2) {
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function roadDistance(cityA, cityB) {
    if (cityA && cityB && cityA === cityB) return 32;
    var a = CITIES[cityA];
    var b = CITIES[cityB];
    if (!a || !b) return 280;
    return Math.max(32, Math.round(haversine(a.coords[0], a.coords[1], b.coords[0], b.coords[1]) * 1.22));
  }

  function getMatches(project, material) {
    var remaining = materialRemaining(material);
    if (remaining <= 0) return [];
    var catalog = CATALOG[material.category] || { unit: material.unit || '', freightRate: 0.3 };
    var rows = [];

    store.suppliers.forEach(function (supplier) {
      if (supplier.verified !== true) return;
      var offer = bestOfferForMaterial(supplier, material, project);
      if (!offer) return;

      var distance = roadDistance(project.city, supplier.city);
      var freight = round((catalog.freightRate || 0) * distance, 2);
      var delivered = round(Number(offer.price) + freight, 2);
      var capacity = Number(offer.capacity) || 0;
      var coverage = remaining > 0 ? Math.min(capacity, remaining) / remaining : 0;
      var oversizeRatio = remaining > 0 ? capacity / remaining : 0;
      var oversizePenalty = Math.max(0, Math.min(20, (oversizeRatio - 2) * 8));
      var scaleScore = clamp(coverage * 100 - oversizePenalty, 0, 100);
      var distanceScore = clamp(100 * Math.exp(-distance / 300), 20, 100);
      var qualificationScore = clamp((supplier.verified ? 85 : 55) + Math.min(15, (supplier.qualifications || []).length * 5), 0, 100);
      var qualityScore = offerQualityInfo(offer).score;
      var cost = Number(offer.cost) || 0;

      rows.push({
        supplier: supplier,
        offer: offer,
        quality: offerQualityInfo(offer),
        qualityGrade: offerQualityGrade(offer),
        listingType: offerListingType(offer),
        capacity: capacity,
        distance: distance,
        freight: freight,
        delivered: delivered,
        scaleScore: scaleScore,
        distanceScore: distanceScore,
        qualificationScore: qualificationScore,
        qualityScore: qualityScore,
        priceScore: 0,
        score: 0,
        profit: cost > 0 ? round(offer.price - cost, 2) : 0,
        margin: cost > 0 && offer.price > 0 ? round(((offer.price - cost) / offer.price) * 100, 1) : 0,
        reasons: []
      });
    });

    if (!rows.length) return [];

    var target = Number(material.targetPrice) > 0 ? Number(material.targetPrice) : null;
    var benchmark = target || Math.min.apply(null, rows.map(function (row) { return row.delivered; }));

    rows.forEach(function (row) {
      var over = benchmark > 0 ? Math.max(0, (row.delivered - benchmark) / benchmark) : 0;
      row.priceScore = clamp(100 - over * 250, 0, 100);
      row.score = Math.round(
        row.scaleScore * 0.25 +
        row.distanceScore * 0.15 +
        row.priceScore * 0.25 +
        row.qualityScore * 0.15 +
        row.qualificationScore * 0.20
      );
      row.reasons = [];
      if (row.scaleScore >= 85) row.reasons.push('规模适配');
      if (row.distance <= 80) row.reasons.push('就近供应');
      if (row.priceScore >= 90) row.reasons.push('报价有竞争力');
      if (row.qualityScore >= 95) row.reasons.push('质量优质');
      else if (row.qualityScore >= 80) row.reasons.push('质量合格');
      if (row.qualificationScore >= 95) row.reasons.push('资质齐全');
      if (row.offer.leadDays <= 3) row.reasons.push('交期短');
      if (!row.reasons.length) row.reasons.push('条件满足');
    });

    rows.sort(function (a, b) {
      return b.score - a.score || a.delivered - b.delivered || a.distance - b.distance;
    });

    return rows;
  }

  function topMatchForProject(project) {
    if (!project) return null;
    var materials = project.materials.filter(function (m) { return materialRemaining(m) > 0; });
    for (var i = 0; i < materials.length; i += 1) {
      var matches = getMatches(project, materials[i]);
      if (matches.length) {
        return { material: materials[i], match: matches[0], matches: matches };
      }
    }
    return null;
  }

  function normalizeMatchSelection() {
    var eligible = getMatchableProjects();
    if (!eligible.length) {
      state.match.projectId = null;
      state.match.materialId = null;
      return;
    }

    var project = eligible.find(function (p) { return p.id === state.match.projectId; });
    if (!project) project = eligible[0];
    var remaining = project.materials.filter(function (m) { return materialRemaining(m) > 0; });
    var material = remaining.find(function (m) { return m.id === state.match.materialId; });
    if (!material) material = remaining[0];

    state.match.projectId = project.id;
    state.match.materialId = material ? material.id : null;
  }

  /* ---------------------------------------------------------
     URL and navigation
     --------------------------------------------------------- */
  function updateUrl() {
    try {
      var params = new URLSearchParams();
      if (state.view !== 'home') params.set('view', state.view);
      if (state.view === 'project' && state.selectedProjectId) params.set('id', state.selectedProjectId);
      if (state.view === 'credit' && state.selectedCompanyId) params.set('credit', state.selectedCompanyId);
      if (state.view === 'match') {
        if (state.match.projectId) params.set('matchProject', state.match.projectId);
        if (state.match.materialId) params.set('matchMaterial', state.match.materialId);
      }
      var query = params.toString();
      var url = window.location.pathname + (query ? '?' + query : '') + window.location.hash;
      window.history.replaceState(null, '', url);
    } catch (error) {
      /* file:// or restricted environments may ignore history updates. */
    }
  }

  function closeMobileNav() {
    var nav = $('#siteNav');
    var toggle = $('#menuToggle');
    if (nav) nav.classList.remove('is-open');
    if (toggle) {
      toggle.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  function updateNav() {
    var active = state.view;
    if (active === 'project') active = 'projects';
    $all('.nav-link').forEach(function (button) {
      var target = button.getAttribute('data-nav');
      button.classList.toggle('is-active', target === active);
    });
  }

  function renderCurrentView() {
    if (isEnterprise() && !isEnterpriseActive() && state.view !== 'auth' && state.view !== 'enterprise') {
      state.view = 'enterprise';
    }
    if (!isEnterprise() && state.view === 'enterprise') {
      state.view = isAdmin() ? 'workbench' : 'home';
    }
    if (!isAuthenticated() && ['projects', 'project', 'match', 'supply', 'credit', 'account'].indexOf(state.view) > -1) {
      state.authNext = state.view;
      state.view = 'auth';
      state.authType = 'enterprise';
      state.authTab = 'password';
      state.authNotice = '请先登录后查看具体项目、货源、供应商与信用数据。';
    } else if (state.view === 'workbench' && !isAdmin()) {
      state.authNext = 'workbench';
      state.view = 'auth';
      state.authType = 'individual';
      state.authTab = 'password';
      state.authNotice = '工作台只对平台管理员开放，请使用已通过总管理审批的个人账号登录。';
    } else if (state.view === 'publish' && !isAuthenticated()) {
      state.view = 'auth';
      state.authType = 'enterprise';
      state.authTab = 'password';
      state.authNotice = '请先登录后发布项目需求；个人账号也可以发布，供应商入驻和锁定供货请使用企业账号。';
      state.authNext = 'publish';
    }

    $all('.view').forEach(function (view) {
      var show = view.getAttribute('data-view') === state.view;
      view.hidden = !show;
      view.classList.toggle('is-active', show);
    });

    updateNav();
    if (aiAssistantReady) renderAiSuggestions();

    switch (state.view) {
      case 'home':
        renderHome();
        break;
      case 'projects':
        renderProjects();
        break;
      case 'project':
        renderProjectDetail();
        break;
      case 'match':
        renderMatch();
        break;
      case 'supply':
        renderSupply();
        break;
      case 'credit':
        renderCredit();
        break;
      case 'publish':
        renderPublish();
        break;
      case 'auth':
        renderAuth();
        break;
      case 'account':
        renderAccount();
        break;
      case 'enterprise':
        renderEnterprise();
        break;
      case 'workbench':
        renderWorkbench();
        break;
      default:
        break;
    }

    updateUrl();
  }

  function go(view, options) {
    options = options || {};
    if (VIEWS.indexOf(view) === -1) view = 'home';

    if (view === 'projects' && options.search !== undefined) {
      state.projectFilters = freshProjectFilters({ search: options.search });
    }
    if (view === 'project') {
      state.selectedProjectId = options.projectId || state.selectedProjectId;
      var selectedProject = findProject(state.selectedProjectId);
      if (!selectedProject || !selectedProject.verified) {
        showToast('没有找到这个项目，已回到项目大厅。');
        view = 'projects';
      }
    }
    if (view === 'match') {
      if (options.projectId) state.match.projectId = options.projectId;
      if (options.materialId) state.match.materialId = options.materialId;
      normalizeMatchSelection();
    }
    if (view === 'credit') {
      state.creditVisibleCount = 12;
      if (options.companyId) {
        state.selectedCompanyId = options.companyId;
        state.creditSearch = '';
        state.chamberFilter = 'all';
      }
      if (options.search !== undefined) state.creditSearch = options.search;
      if (options.selectFirst) {
        state.selectedCompanyId = null;
        state.chamberFilter = 'all';
      }
    }
    if (view === 'publish' && options.reset) {
      resetPublishForm();
    }
    if (view === 'enterprise') enterpriseOverview = null;
    if (view === 'account') accountOverview = null;

    state.view = view;
    closeMobileNav();
    closeModal(false);
    renderCurrentView();

    if (options.scrollTo) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      window.setTimeout(function () { scrollToSection(options.scrollTo); }, 30);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function enterpriseStatusMeta(status) {
    var map = {
      active: ['已通过', 'success'],
      pending_review: ['待平台审核', 'pending'],
      pending_rating: ['待评级', 'pending'],
      rejected: ['审核未通过', 'danger']
    };
    var item = map[status] || [status || '未知', 'pending'];
    return { label: item[0], tone: item[1] };
  }

  function enterpriseDataCounts(enterpriseId) {
    return {
      projects: store.projects.filter(function (p) { return p && p.ownerId === enterpriseId; }).length,
      suppliers: store.suppliers.filter(function (s) { return s && s.ownerId === enterpriseId; }).length,
      offers: store.suppliers.filter(function (s) { return s && s.ownerId === enterpriseId; })
        .reduce(function (sum, s) { return sum + ((s.offers || []).length); }, 0),
      quotes: store.quotes.filter(function (q) { return q && q.ownerId === enterpriseId; }).length,
      deals: store.deals.filter(function (d) { return d && d.ownerId === enterpriseId; }).length,
      credit: store.creditSubmissions.filter(function (s) { return s && s.ownerId === enterpriseId; }).length
    };
  }

  function localEnterpriseOverview() {
    if (!authSession || authSession.role !== 'enterprise' || !authSession.user) return null;
    var data = readLocalAuthStore();
    var me = authSession.user;
    var members = (data.users || []).filter(function (user) {
      return (user.role || 'enterprise') === 'enterprise' && user.enterpriseId === me.enterpriseId;
    }).map(function (user) {
      return {
        id: user.id,
        name: user.name || user.contact || '',
        email: user.email || '',
        phone: user.phone || '',
        enterpriseRole: user.enterpriseRole || 'member',
        membershipStatus: user.membershipStatus || 'active',
        createdAt: user.createdAt
      };
    });
    var primary = members.find(function (member) { return member.enterpriseRole === 'primary'; }) || null;
    return {
      ok: true,
      enterprise: me.enterprise || {
        id: me.enterpriseId,
        name: me.companyName,
        creditCode: '',
        city: me.city,
        status: 'active',
        creditGrade: null,
        creditScore: null
      },
      me: {
        id: me.id, name: me.name, email: me.email, phone: me.phone,
        enterpriseRole: me.enterpriseRole, membershipStatus: me.membershipStatus, createdAt: me.createdAt
      },
      primary: primary,
      members: members,
      pendingCount: members.filter(function (m) { return m.membershipStatus === 'pending'; }).length
    };
  }

  async function refreshAuthSession() {
    if (storageMode === 'api') {
      await reloadBootstrapData();
    } else {
      authSession = restoreLocalAuth();
      applyAuthUi();
    }
  }

  async function loadEnterpriseOverview(force) {
    if (enterpriseOverviewLoading) return;
    enterpriseOverviewLoading = true;
    try {
      if (storageMode === 'api') {
        var response = await fetch('/api/enterprise/overview', { cache: 'no-store' });
        var data = {};
        try { data = await response.json(); } catch (error) { /* ignore */ }
        if (!response.ok) throw new Error(data.error || '加载企业信息失败');
        enterpriseOverview = data;
      } else {
        enterpriseOverview = localEnterpriseOverview();
      }
    } catch (error) {
      enterpriseOverview = { error: error.message || '加载企业信息失败' };
    } finally {
      enterpriseOverviewLoading = false;
    }
    if (state.view === 'enterprise') {
      renderEnterpriseContent();
      renderEnterpriseHeadChips();
    }
  }

  function renderEnterpriseHeadChips() {
    var chips = $('#enterpriseHeadChips');
    if (!chips || !authSession || !authSession.user) return;
    var enterprise = enterpriseOverview && enterpriseOverview.enterprise ? enterpriseOverview.enterprise : authSession.user.enterprise;
    var status = enterprise ? enterpriseStatusMeta(enterprise.status) : { label: '待确认', tone: 'pending' };
    if (authSession.user.membershipStatus === 'pending') status = { label: '待负责人审核', tone: 'pending' };
    if (authSession.user.membershipStatus === 'rejected') status = { label: '加入未通过', tone: 'danger' };
    chips.innerHTML = '<span><b>' + e(authSession.user.name || '负责人') + '</b> ' + e(authSession.user.companyName || '企业') + '</span>' +
      '<span class="enterprise-chip-' + status.tone + '">' + e(status.label) + '</span>' +
      '<em>企业工作区</em>';
  }

  function renderEnterprise() {
    var box = $('#enterpriseContent');
    if (!box) return;
    if (!isEnterprise()) {
      box.innerHTML = '';
      return;
    }
    renderEnterpriseHeadChips();
    if (!enterpriseOverview) {
      box.innerHTML = '<div class="enterprise-loading"><span></span><p>正在加载企业信息…</p></div>';
      loadEnterpriseOverview(true);
      return;
    }
    renderEnterpriseContent();
  }

  function enterpriseMemberCard(member, canReview) {
    var role = member.enterpriseRole === 'primary' ? '第一负责人' : '负责人';
    var status = member.membershipStatus === 'pending' ? '待审核' : member.membershipStatus === 'rejected' ? '未通过' : '已加入';
    var statusTone = member.membershipStatus === 'pending' ? 'pending' : member.membershipStatus === 'rejected' ? 'danger' : 'success';
    var actions = '';
    if (canReview && member.membershipStatus === 'pending') {
      actions = '<div class="enterprise-member-actions">' +
        '<button class="btn btn-primary btn-sm" type="button" data-action="enterprise-member-approve" data-user-id="' + e(member.id) + '">同意加入</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-action="enterprise-member-reject" data-user-id="' + e(member.id) + '">驳回</button>' +
        '</div>';
    }
    return '<article class="enterprise-member-card">' +
      '<div class="enterprise-member-avatar">' + e((member.name || '负').slice(0, 1)) + '</div>' +
      '<div class="enterprise-member-main">' +
      '<div class="enterprise-member-title"><strong>' + e(member.name || '未命名负责人') + '</strong>' +
      '<span class="status-chip ' + statusTone + '">' + e(status) + '</span>' +
      '<span class="tag soft">' + e(role) + '</span></div>' +
      '<p>' + e(member.phone || '') + (member.email ? ' · ' + e(member.email) : '') + '</p>' +
      '</div>' + actions + '</article>';
  }

  function enterpriseRequestCard(request, currentUserId) {
    var user = request.user || {};
    var label = request.kind === 'join' ? '申请加入' : '申请退出';
    var canAct = request.kind === 'join' || request.userId !== currentUserId;
    var actions = canAct
      ? '<div class="enterprise-member-actions">' +
        '<button class="btn btn-primary btn-sm" type="button" data-action="enterprise-request-approve" data-request-id="' + e(request.id) + '">' + (request.kind === 'join' ? '同意加入' : '同意退出') + '</button>' +
        '<button class="btn btn-outline btn-sm" type="button" data-action="enterprise-request-reject" data-request-id="' + e(request.id) + '">驳回</button>' +
        '</div>'
      : '<div class="enterprise-member-actions"><span class="status-chip pending">等待其他负责人审批</span></div>';
    return '<article class="enterprise-member-card">' +
      '<div class="enterprise-member-avatar">' + e((user.name || '负').slice(0, 1)) + '</div>' +
      '<div class="enterprise-member-main">' +
      '<div class="enterprise-member-title"><strong>' + e(user.name || '未命名负责人') + '</strong>' +
      '<span class="status-chip pending">' + e(label) + '</span></div>' +
      '<p>' + e(user.phone || '') + (user.email ? ' · ' + e(user.email) : '') + '</p>' +
      '</div>' + actions + '</article>';
  }

  function enterpriseInvitationCard(invite) {
    var user = invite.user || {};
    return '<article class="enterprise-member-card">' +
      '<div class="enterprise-member-avatar">' + e((user.name || '邀').slice(0, 1)) + '</div>' +
      '<div class="enterprise-member-main">' +
      '<div class="enterprise-member-title"><strong>' + e(user.name || '受邀个人') + '</strong>' +
      '<span class="status-chip pending">等待对方确认</span></div>' +
      '<p>' + e(user.phone || '') + (user.email ? ' · ' + e(user.email) : '') + ' · 邀请人 ' + e(invite.requestedByName || '企业负责人') + '</p>' +
      '</div></article>';
  }

  function renderEnterpriseContent() {
    var box = $('#enterpriseContent');
    if (!box) return;
    if (!enterpriseOverview) return;
    if (enterpriseOverview.error) {
      box.innerHTML = '<section class="enterprise-card"><h2>企业信息加载失败</h2><p>' +
        e(enterpriseOverview.error) + '</p><button class="btn btn-outline btn-sm" type="button" data-action="enterprise-refresh">重新加载</button></section>';
      return;
    }
    var enterprise = enterpriseOverview.enterprise || {};
    var me = enterpriseOverview.me || {};
    var members = Array.isArray(enterpriseOverview.members) ? enterpriseOverview.members : [];
    var primary = enterpriseOverview.primary || null;
    var statusMeta = enterpriseStatusMeta(enterprise.status);
    var membership = me.membershipStatus || 'active';
    var active = enterprise.status === 'active' && membership === 'active';
    var isPrimary = me.enterpriseRole === 'primary' || (authSession && authSession.user && authSession.user.enterpriseRole === 'primary');
    var counts = enterpriseDataCounts(enterprise.id || (authSession && authSession.user ? authSession.user.enterpriseId : ''));
    var html = '';

    html += '<section class="enterprise-identity-card">' +
      '<div class="enterprise-avatar">' + e((me.name || '负').slice(0, 1)) + '</div>' +
      '<div class="enterprise-identity-copy">' +
      '<span class="mini-kicker">' + (isPrimary ? 'PRIMARY LEADER' : 'ENTERPRISE LEADER') + '</span>' +
      '<h2>' + e(me.name || '负责人') + '</h2>' +
      '<p>' + e(enterprise.name || '') + '</p>' +
      '</div>' +
      '<div class="enterprise-tags">' +
      '<span class="status-chip ' + statusMeta.tone + '">' + e(statusMeta.label) + '</span>' +
      '<span class="tag soft">' + (isPrimary ? '第一负责人' : '负责人') + '</span>' +
      (membership === 'pending' ? '<span class="status-chip pending">待企业负责人审核</span>' : '') +
      (membership === 'rejected' ? '<span class="status-chip danger">加入未通过</span>' : '') +
      (enterprise.creditGrade ? '<span class="tag gold">信用等级 ' + e(enterprise.creditGrade) + '</span>' : '') +
      '</div></section>';

    if (!active) {
      var title = '企业功能暂未开放';
      var explanation = '企业功能在审核通过前保持关闭。';
      if (enterprise.status === 'pending_review') {
        title = '企业待平台审核';
        explanation = '企业名称与统一社会信用代码正在等待平台管理员核验。核验通过后，企业功能才会开放。';
      } else if (enterprise.status === 'pending_rating') {
        title = '企业待评级';
        explanation = '平台正在核对企业信用信息，评级完成并通过前，企业功能暂不开放。';
      } else if (enterprise.status === 'rejected') {
        title = '企业审核未通过';
        explanation = enterprise.reviewNote || '平台未通过该企业审核，企业功能保持关闭。';
      }
      if (enterprise.status === 'active' && membership === 'pending') {
        title = '等待企业负责人审核';
        explanation = '你的加入申请已提交，请等待企业负责人' + (primary && primary.name ? '（' + primary.name + '）' : '') + '或其他负责人同意；通过后即可进入同一企业后台。';
      } else if (membership === 'rejected') {
        title = '加入申请未通过';
        explanation = '企业负责人未同意你的加入申请，企业功能暂不开放。';
      }
      html += '<section class="enterprise-card enterprise-pending-card">' +
        '<span class="status-chip ' + statusMeta.tone + '">' + e(statusMeta.label) + '</span>' +
        '<h2>' + e(title) + '</h2><p>' + e(explanation) + '</p>' +
        '<div class="enterprise-card-actions"><button class="btn btn-primary btn-sm" type="button" data-action="enterprise-refresh">刷新状态</button>' +
        (isPrimary && enterprise.status !== 'active' ? '<button class="btn btn-outline btn-sm" type="button" data-action="enterprise-cancel-registration">取消企业注册</button>' : '') + '</div>' +
        '</section>';
      if (!isPrimary || enterprise.status !== 'active') {
        // Pending leaders can still see the company identity above, but no enterprise data.
        box.innerHTML = html;
        return;
      }
    }

    html += '<section class="enterprise-summary-grid">' +
      '<div class="enterprise-summary-card"><span>统一社会信用代码</span><strong>' + e(enterprise.creditCode || '—') + '</strong></div>' +
      '<div class="enterprise-summary-card"><span>所在城市</span><strong>' + e(enterprise.city || '—') + '</strong></div>' +
      '<div class="enterprise-summary-card"><span>企业状态</span><strong>' + e(statusMeta.label) + '</strong></div>' +
      '<div class="enterprise-summary-card"><span>信用等级 / 评分</span><strong>' + e(enterprise.creditGrade || '待评级') + (enterprise.creditScore == null ? '' : ' · ' + e(enterprise.creditScore)) + '</strong></div>' +
      '</section>';

    html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">SHARED DATA</span><h2>企业共享数据</h2><p>所有负责人共同查看和管理；每条记录保留创建人。</p></div></div>' +
      '<div class="enterprise-metric-row">' +
      '<span><b>' + counts.projects + '</b> 项目</span>' +
      '<span><b>' + counts.suppliers + '</b> 供应商</span>' +
      '<span><b>' + counts.offers + '</b> 货源</span>' +
      '<span><b>' + counts.quotes + '</b> 报价</span>' +
      '<span><b>' + counts.deals + '</b> 锁定</span>' +
      '<span><b>' + counts.credit + '</b> 信用线索</span>' +
      '</div></section>';

    if (active) {
      var activeMembers = members.filter(function (m) { return m.membershipStatus === 'active'; });
      var pendingMembers = members.filter(function (m) { return m.membershipStatus === 'pending'; });
      var joinRequests = Array.isArray(enterpriseOverview.joinRequests) ? enterpriseOverview.joinRequests : [];
      var exitRequests = Array.isArray(enterpriseOverview.exitRequests) ? enterpriseOverview.exitRequests : [];
      var invitations = Array.isArray(enterpriseOverview.invitations) ? enterpriseOverview.invitations : [];
      var reviewCount = pendingMembers.length + joinRequests.length + exitRequests.length;

      html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">JOIN REQUESTS</span><h2>待审批加入与退出</h2><p>所有企业负责人都可以审批；同意加入后，对方成为企业负责人并共享企业数据；同意退出后，对方恢复为个人用户。</p></div><span class="status-chip ' + (reviewCount ? 'pending' : 'success') + '">' + reviewCount + ' 待审批</span></div>';
      if (pendingMembers.length) html += pendingMembers.map(function (member) { return enterpriseMemberCard(member, true); }).join('');
      if (joinRequests.length) html += joinRequests.map(function (request) { return enterpriseRequestCard(request, me.id); }).join('');
      if (exitRequests.length) html += exitRequests.map(function (request) { return enterpriseRequestCard(request, me.id); }).join('');
      if (!reviewCount) html += '<p class="enterprise-empty">暂无待审批的加入或退出申请。</p>';
      html += '</section>';

      if (invitations.length) {
        html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">INVITATIONS</span><h2>已发出的个人邀请</h2><p>对方确认后才会成为企业负责人；对方需要先退出当前企业才能接受新邀请。</p></div><span class="status-chip pending">' + invitations.length + ' 待确认</span></div>';
        html += invitations.map(function (invite) { return enterpriseInvitationCard(invite); }).join('');
        html += '</section>';
      }

      html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">INVITE</span><h2>邀请个人加入企业</h2><p>输入对方的注册手机号或邮箱。对方同意后成为企业负责人；管理员账号不能加入企业。</p></div></div>' +
        '<form class="enterprise-invite-form" id="enterpriseInviteForm" novalidate>' +
        '<label class="form-field"><span>个人手机号 / 邮箱 <em>*</em></span><input id="enterpriseInviteIdentifier" type="text" required placeholder="输入对方的注册手机号或邮箱"></label>' +
        '<button class="btn btn-primary btn-sm" type="submit">发送邀请</button>' +
        '</form></section>';

      if (isPrimary) {
        var transferTargets = activeMembers.filter(function (member) { return member.id !== me.id; });
        html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">OWNER</span><h2>转交第一负责人</h2><p>第一负责人如需退出企业，必须先在这里把第一负责人转交给另一位已生效的负责人。</p></div></div>';
        if (transferTargets.length) {
          html += '<form class="enterprise-invite-form" id="enterpriseTransferForm" novalidate>' +
            '<label class="form-field"><span>新第一负责人 <em>*</em></span><select id="enterpriseTransferUser" required>' +
            transferTargets.map(function (member) { return '<option value="' + e(member.id) + '">' + e(member.name || '未命名负责人') + (member.phone ? ' · ' + e(member.phone) : '') + '</option>'; }).join('') +
            '</select></label><button class="btn btn-outline btn-sm" type="submit">转交第一负责人</button></form>';
        } else {
          html += '<p class="enterprise-empty">暂无其他已生效的负责人可转交；先邀请并让其他负责人通过审批后，再转交第一负责人。</p>';
        }
        html += '</section>';
      }

      html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">TEAM</span><h2>' + (isPrimary ? '企业负责人' : '已加入负责人') + '</h2><p>同一企业、同一后台、同一份项目与货源数据。</p></div><span class="tag soft">' + activeMembers.length + ' 位负责人</span></div>';
      html += activeMembers.length ? activeMembers.map(function (member) { return enterpriseMemberCard(member, false); }).join('') :
        '<p class="enterprise-empty">暂无其他负责人。</p>';
      html += '</section>';
      html += '<div class="enterprise-refresh-row"><button class="btn btn-outline btn-sm" type="button" data-action="enterprise-refresh">刷新企业状态</button>' +
        '<span>企业数据在项目大厅、货源大厅、报价和锁定记录中同步共享。</span></div>';
    } else {
      html += '<div class="enterprise-refresh-row"><button class="btn btn-outline btn-sm" type="button" data-action="enterprise-refresh">刷新状态</button>' +
        '<span>审核通过后，企业功能会立即开放。</span></div>';
    }
    box.innerHTML = html;
  }

  async function enterpriseCancelRegistration() {
    if (storageMode !== 'api') { showToast('离线演示不支持取消企业注册。'); return; }
    if (!window.confirm('确定取消当前企业注册吗？取消后企业状态会变为审核未通过，你将恢复为个人用户。')) return;
    try {
      await authPost('/api/account/enterprise/cancel', {});
      await reloadBootstrapData();
      enterpriseOverview = null;
      accountOverview = null;
      showToast('已取消企业注册，你已恢复为个人用户。');
      go('account');
    } catch (error) {
      showToast(error.message || '取消企业注册失败。');
    }
  }

  async function enterpriseRefreshAction() {
    try {
      await refreshAuthSession();
      enterpriseOverview = null;
      await loadEnterpriseOverview(true);
      if (state.view === 'enterprise') renderEnterpriseContent();
      renderEnterpriseHeadChips();
      if (isEnterpriseActive()) showToast('企业功能已开放。');
      else showToast('状态尚未变化，请稍后再试。');
    } catch (error) {
      showToast(error.message || '刷新状态失败。');
    }
  }

  async function enterpriseMemberAction(userId, action) {
    if (storageMode === 'local') {
      showToast('离线演示不模拟负责人审批。');
      return;
    }
    try {
      var response = await fetch('/api/enterprise/members/' + encodeURIComponent(userId) + '/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || '审核失败');
      enterpriseOverview = null;
      await loadEnterpriseOverview(true);
      showToast(action === 'approve' ? '已同意加入企业后台。' : '已驳回加入申请。');
    } catch (error) {
      showToast(error.message || '审核失败。');
    }
  }

  async function enterpriseRequestAction(requestId, action) {
    if (storageMode !== 'api') { showToast('离线演示不模拟企业加入 / 退出审批。'); return; }
    try {
      await authPost('/api/enterprise/requests/' + encodeURIComponent(requestId) + '/' + action, {});
      enterpriseOverview = null;
      await loadEnterpriseOverview(true);
      showToast(action === 'approve' ? '审批已通过。' : '申请已驳回。');
    } catch (error) {
      showToast(error.message || '审批失败。');
    }
  }

  async function enterpriseInviteAction(form) {
    if (storageMode !== 'api') { showToast('离线演示不模拟企业邀请。'); return; }
    var input = $('#enterpriseInviteIdentifier');
    var identifier = input ? input.value.trim() : '';
    if (!identifier) { showToast('请输入对方的注册手机号或邮箱。'); return; }
    var button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      await authPost('/api/enterprise/invitations', { identifier: identifier });
      if (input) input.value = '';
      enterpriseOverview = null;
      await loadEnterpriseOverview(true);
      showToast('邀请已发送，等待对方确认。');
    } catch (error) {
      showToast(error.message || '发送邀请失败。');
    } finally {
      if (button && document.body.contains(button)) button.disabled = false;
    }
  }

  async function enterpriseTransferAction(form) {
    if (storageMode !== 'api') { showToast('离线演示不模拟第一负责人转交。'); return; }
    var select = $('#enterpriseTransferUser');
    var userId = select ? select.value : '';
    if (!userId) { showToast('请选择新的第一负责人。'); return; }
    if (!window.confirm('确定把第一负责人转交给该负责人吗？转交后你将成为普通企业负责人，之后才能申请退出企业。')) return;
    try {
      await authPost('/api/enterprise/transfer-primary', { userId: userId });
      await reloadBootstrapData();
      enterpriseOverview = null;
      await loadEnterpriseOverview(true);
      showToast('第一负责人已转交。');
    } catch (error) {
      showToast(error.message || '转交第一负责人失败。');
    }
  }

  function localAccountOverview() {
    if (!authSession || !authSession.user) return null;
    var user = authSession.user;
    return {
      ok: true,
      local: true,
      user: user,
      admin: {
        isAdmin: !!user.isAdmin,
        isSuperAdmin: !!user.isSuperAdmin,
        requestStatus: user.adminRequestStatus || '',
        requestedAt: null,
        reviewedAt: null
      },
      pendingJoinRequests: [],
      invitations: [],
      exitRequest: null
    };
  }

  async function loadAccountOverview(force) {
    if (accountOverviewLoading) return;
    if (accountOverview && !force) { renderAccountContent(); return; }
    accountOverviewLoading = true;
    try {
      if (storageMode === 'api') {
        var response = await fetch('/api/account/overview', { cache: 'no-store' });
        var data = {};
        try { data = await response.json(); } catch (error) { /* ignore */ }
        if (!response.ok) throw new Error(data.error || '加载个人中心失败');
        accountOverview = data;
      } else {
        accountOverview = localAccountOverview();
      }
    } catch (error) {
      accountOverview = { error: error.message || '加载个人中心失败' };
    } finally {
      accountOverviewLoading = false;
    }
    if (state.view === 'account') renderAccountContent();
  }

  function renderAccount() {
    var box = $('#accountContent');
    if (!box) return;
    if (!authSession || !authSession.user) {
      box.innerHTML = '<section class="enterprise-card"><h2>需要个人账号登录</h2><p>请用个人或企业账号登录后进入个人中心；平台管理员使用已审批的个人账号登录。</p><div class="enterprise-card-actions"><button class="btn btn-primary btn-sm" type="button" data-nav="auth">去登录</button></div></section>';
      return;
    }
    if (!accountOverview) {
      box.innerHTML = '<div class="enterprise-loading"><span></span><p>正在加载个人中心…</p></div>';
      loadAccountOverview(true);
      return;
    }
    renderAccountContent();
  }

  function renderAccountContent() {
    var box = $('#accountContent');
    if (!box || !accountOverview) return;
    if (accountOverview.error) {
      box.innerHTML = '<section class="enterprise-card"><h2>个人中心加载失败</h2><p>' + e(accountOverview.error) + '</p><button class="btn btn-outline btn-sm" type="button" data-action="account-refresh">重新加载</button></section>';
      return;
    }
    var user = accountOverview.user || {};
    var admin = accountOverview.admin || {};
    var isAdminAccount = !!admin.isAdmin;
    var isSuper = !!admin.isSuperAdmin;
    var isEnterpriseAccount = user.role === 'enterprise';
    var enterprise = user.enterprise || null;
    var roleLabel = isSuper ? '平台总管理' : isAdminAccount ? '平台管理员' : isEnterpriseAccount ? '企业负责人' : '个人用户';
    var html = '';
    html += '<section class="enterprise-identity-card account-identity-card">' +
      '<div class="enterprise-avatar">' + e((user.name || '我').slice(0, 1)) + '</div>' +
      '<div class="enterprise-identity-copy"><span class="mini-kicker">ACCOUNT IDENTITY</span><h2>' + e(user.name || '我的账号') + '</h2><p>' + e(user.phone || '') + (user.email ? ' · ' + e(user.email) : '') + '</p></div>' +
      '<div class="enterprise-tags">' +
      '<span class="tag soft">' + e(roleLabel) + '</span>' +
      (enterprise ? '<span class="tag gold">' + e(enterprise.name || '') + '</span>' : '') +
      (admin.requestStatus === 'pending' ? '<span class="status-chip pending">管理员申请审核中</span>' : '') +
      (admin.requestStatus === 'rejected' ? '<span class="status-chip danger">管理员申请未通过</span>' : '') +
      '</div></section>';

    html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">PLATFORM ROLE</span><h2>平台权限</h2><p>平台管理员保留个人账号的全部功能，但不能加入企业；总管理可以审批管理员申请并撤销管理员。</p></div>' +
      (isAdminAccount ? '<span class="tag gold">' + e(isSuper ? '总管理' : '管理员') + '</span>' : '') + '</div>';
    if (isSuper) {
      html += '<p class="enterprise-empty">当前账号是平台总管理，可在工作台审批管理员申请、撤销管理员，并处理企业、项目、供应商、货源和信用审核。</p><div class="enterprise-card-actions"><button class="btn btn-primary btn-sm" type="button" data-nav="workbench">进入工作台</button></div>';
    } else if (isAdminAccount) {
      html += '<p class="enterprise-empty">当前账号是平台管理员，拥有管理员页面；同时保留发布个人项目和提交信用线索等个人功能。</p><div class="enterprise-card-actions"><button class="btn btn-primary btn-sm" type="button" data-nav="workbench">进入工作台</button></div>';
    } else if (admin.requestStatus === 'pending') {
      html += '<p class="enterprise-empty">你的平台管理员申请已经提交，正在等待平台总管理审批。审核通过后，用当前手机号或邮箱登录即可进入管理员页面；审核期间不能加入企业。</p>';
    } else if (user.role === 'individual') {
      var applyNote = admin.requestStatus === 'rejected'
        ? '你的平台管理员申请未通过，可以重新申请；提交后等待平台总管理审核。'
        : admin.requestStatus === 'revoked'
          ? '你的管理员权限已被撤销，可以重新申请；提交后等待平台总管理审核。'
          : '当前没有平台管理员身份。勾选下方复选框并提交，由平台总管理审核。';
      html += '<p class="enterprise-empty">' + e(applyNote) + '</p>' +
        '<form class="account-admin-apply-form" id="accountAdminApplyForm" novalidate>' +
        '<label class="auth-admin-toggle"><input type="checkbox" id="accountAdminApplyCheck">' +
        '<span><strong>申请平台管理员</strong><small>我会提交给平台总管理审核；审批通过后，使用当前手机号或邮箱登录即可进入管理员页面。管理员保留个人功能，但不能加入企业。</small></span></label>' +
        '<button class="btn btn-primary btn-sm" type="submit">提交管理员申请</button>' +
        '</form>';
    } else {
      html += '<p class="enterprise-empty">企业负责人不能申请平台管理员；如希望申请管理员，请先在个人中心退出企业，恢复个人身份后再提交申请。</p>';
    }
    html += '</section>';

    if (isAdminAccount) {
      html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">ENTERPRISE</span><h2>企业身份</h2><p>管理员账号属于平台公司，只保留个人身份，不能加入或创建企业。</p></div></div><p class="enterprise-empty">如果以后需要加入企业，必须先由总管理撤销管理员权限，再以个人身份申请加入。</p></section>';
      box.innerHTML = html;
      return;
    }

    if (isEnterpriseAccount) {
      html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">ENTERPRISE</span><h2>企业身份</h2><p>你现在是企业负责人。退出企业需要其他企业负责人审批。</p></div><span class="status-chip ' + e(enterpriseStatusMeta(enterprise && enterprise.status).tone) + '">' + e(enterpriseStatusMeta(enterprise && enterprise.status).label) + '</span></div>';
      html += '<div class="enterprise-summary-grid account-summary-grid">' +
        '<div class="enterprise-summary-card"><span>企业名称</span><strong>' + e(enterprise ? enterprise.name : '—') + '</strong></div>' +
        '<div class="enterprise-summary-card"><span>统一社会信用代码</span><strong>' + e(enterprise ? enterprise.creditCode : '—') + '</strong></div>' +
        '<div class="enterprise-summary-card"><span>你的身份</span><strong>' + e((user.enterpriseRole === 'primary') ? '第一负责人' : '企业负责人') + '</strong></div>' +
        '<div class="enterprise-summary-card"><span>成员状态</span><strong>' + e(user.membershipStatus === 'active' ? '已生效' : user.membershipStatus === 'pending' ? '待审核' : user.membershipStatus || '—') + '</strong></div>' +
        '</div>';
      html += '<div class="enterprise-card-actions"><button class="btn btn-primary btn-sm" type="button" data-nav="enterprise">进入企业后台</button></div>';
      if (user.enterpriseRole === 'primary') {
        html += '<p class="enterprise-empty">第一负责人如需退出企业，必须先在企业后台把“第一负责人”转交给另一位已生效的负责人；转交后再申请退出。</p>';
      } else if (accountOverview.exitRequest) {
        html += '<div class="account-request-row"><div><strong>退出企业申请待审批</strong><small>其他企业负责人同意后，你会自动变回个人用户。</small></div><button class="btn btn-outline btn-sm" type="button" data-action="account-request-cancel" data-request-id="' + e(accountOverview.exitRequest.id) + '">取消申请</button></div>';
      } else {
        html += '<div class="account-request-row"><div><strong>申请退出企业</strong><small>提交后需其他企业负责人同意；通过后你将成为普通个人用户。</small></div><button class="btn btn-outline btn-sm" type="button" data-action="account-enterprise-exit">申请退出企业</button></div>';
      }
      html += '</section>';
    } else {
      html += '<section class="enterprise-card"><div class="enterprise-card-head"><div><span class="mini-kicker">ENTERPRISE</span><h2>企业身份</h2><p>个人用户可以通过创建新企业或申请加入已有企业，成为企业负责人。必须先退出当前企业，才能申请另一家企业。</p></div></div>';
      if (admin.requestStatus === 'pending') {
        html += '<p class="enterprise-empty">平台管理员申请审核中。审核完成前暂不能加入或创建企业；如果申请被驳回，可以继续申请加入企业。</p></section>';
      } else {
        if (Array.isArray(accountOverview.pendingJoinRequests) && accountOverview.pendingJoinRequests.length) {
          html += '<div class="account-subsection"><h3>已提交的加入申请</h3>' + accountOverview.pendingJoinRequests.map(function (request) {
            return '<div class="account-request-row"><div><strong>' + e(request.enterpriseName || '企业') + '</strong><small>等待企业负责人审批</small></div><button class="btn btn-outline btn-sm" type="button" data-action="account-request-cancel" data-request-id="' + e(request.id) + '">取消申请</button></div>';
          }).join('') + '</div>';
        }
        if (Array.isArray(accountOverview.invitations) && accountOverview.invitations.length) {
          html += '<div class="account-subsection"><h3>企业邀请</h3>' + accountOverview.invitations.map(function (invite) {
            return '<div class="account-request-row"><div><strong>' + e(invite.enterpriseName || '企业') + '</strong><small>邀请人：' + e(invite.requestedByName || '企业负责人') + ' · 接受后成为该企业负责人</small></div><div class="account-request-actions"><button class="btn btn-primary btn-sm" type="button" data-action="account-invitation-accept" data-request-id="' + e(invite.id) + '">接受</button><button class="btn btn-outline btn-sm" type="button" data-action="account-invitation-reject" data-request-id="' + e(invite.id) + '">拒绝</button></div></div>';
          }).join('') + '</div>';
        }
        html += '<div class="account-enterprise-forms">' +
          '<form class="account-form-card" id="accountCreateEnterpriseForm" novalidate><h3>创建企业</h3><p>注册一个新的企业并成为第一负责人；企业需要平台审核后才能使用企业功能。</p>' +
          '<label class="form-field"><span>企业名称 <em>*</em></span><input id="accountCreateCompany" type="text" required placeholder="请输入企业全称"></label>' +
          '<label class="form-field"><span>统一社会信用代码 <em>*</em></span><input id="accountCreateCreditCode" type="text" required maxlength="18" autocapitalize="characters" placeholder="18 位统一社会信用代码"></label>' +
          '<label class="form-field"><span>所在城市 <em>*</em></span><select id="accountCreateCity" required>' + Object.keys(CITIES).map(function (city) { return '<option value="' + e(city) + '">' + e(CITIES[city].province) + ' · ' + e(city) + '</option>'; }).join('') + '</select></label>' +
          '<button class="btn btn-primary btn-sm" type="submit">创建企业</button></form>' +
          '<form class="account-form-card" id="accountJoinEnterpriseForm" novalidate><h3>申请加入企业</h3><p>填写已有企业的名称和统一社会信用代码；提交后由该企业的负责人审批。</p>' +
          '<label class="form-field"><span>企业名称 <em>*</em></span><input id="accountJoinCompany" type="text" required placeholder="请输入企业全称"></label>' +
          '<label class="form-field"><span>统一社会信用代码 <em>*</em></span><input id="accountJoinCreditCode" type="text" required maxlength="18" autocapitalize="characters" placeholder="18 位统一社会信用代码"></label>' +
          '<button class="btn btn-primary btn-sm" type="submit">提交加入申请</button></form>' +
          '</div>';
        html += '</section>';
      }
    }
    box.innerHTML = html;
  }

  async function accountAdminApply() {
    if (storageMode !== 'api') { showToast('离线模式不支持申请平台管理员。'); return; }
    var checkbox = $('#accountAdminApplyCheck');
    if (!checkbox || !checkbox.checked) {
      showToast('请先勾选“申请平台管理员”。');
      return;
    }
    try {
      await authPost('/api/account/admin-apply', {});
      accountOverview = null;
      await loadAccountOverview(true);
      showToast('管理员申请已提交，等待平台总管理审批。');
    } catch (error) {
      showToast(error.message || '提交管理员申请失败。');
    }
  }

  async function accountEnterpriseCreate(form) {
    if (storageMode !== 'api') { showToast('离线模式不支持创建企业，请使用服务模式。'); return; }
    var payload = {
      companyName: ($('#accountCreateCompany') || {}).value ? $('#accountCreateCompany').value.trim() : '',
      creditCode: ($('#accountCreateCreditCode') || {}).value ? $('#accountCreateCreditCode').value.trim().toUpperCase() : '',
      city: $('#accountCreateCity') ? $('#accountCreateCity').value : ''
    };
    var button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      await authPost('/api/account/enterprise/create', payload);
      await reloadBootstrapData();
      accountOverview = null;
      enterpriseOverview = null;
      await loadAccountOverview(true);
      showToast('企业已创建，你已成为第一负责人；请等待平台审核。');
      go('enterprise');
    } catch (error) {
      showToast(error.message || '创建企业失败。');
    } finally {
      if (button && document.body.contains(button)) button.disabled = false;
    }
  }

  async function accountEnterpriseJoin(form) {
    if (storageMode !== 'api') { showToast('离线模式不支持申请加入企业。'); return; }
    var payload = {
      companyName: ($('#accountJoinCompany') || {}).value ? $('#accountJoinCompany').value.trim() : '',
      creditCode: ($('#accountJoinCreditCode') || {}).value ? $('#accountJoinCreditCode').value.trim().toUpperCase() : ''
    };
    var button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    try {
      await authPost('/api/account/enterprise/join', payload);
      accountOverview = null;
      await loadAccountOverview(true);
      showToast('加入申请已提交，请等待企业负责人审批。');
    } catch (error) {
      showToast(error.message || '提交加入申请失败。');
    } finally {
      if (button && document.body.contains(button)) button.disabled = false;
    }
  }

  async function accountEnterpriseExit() {
    if (storageMode !== 'api') { showToast('离线模式不支持申请退出企业。'); return; }
    if (!window.confirm('确定要申请退出当前企业吗？需要其他企业负责人同意。')) return;
    try {
      await authPost('/api/account/enterprise/exit', {});
      accountOverview = null;
      await loadAccountOverview(true);
      showToast('退出申请已提交，请等待其他企业负责人审批。');
    } catch (error) {
      showToast(error.message || '提交退出申请失败。');
    }
  }

  async function accountRequestCancel(requestId) {
    if (storageMode !== 'api') { showToast('离线模式不支持取消申请。'); return; }
    try {
      await authPost('/api/account/enterprise/requests/' + encodeURIComponent(requestId) + '/cancel', {});
      accountOverview = null;
      await loadAccountOverview(true);
      showToast('申请已取消。');
    } catch (error) {
      showToast(error.message || '取消申请失败。');
    }
  }

  async function accountInvitationAction(requestId, action) {
    if (storageMode !== 'api') { showToast('离线模式不支持处理企业邀请。'); return; }
    try {
      await authPost('/api/account/enterprise/invitations/' + encodeURIComponent(requestId) + '/' + action, {});
      await reloadBootstrapData();
      accountOverview = null;
      enterpriseOverview = null;
      await loadAccountOverview(true);
      showToast(action === 'accept' ? '已接受企业邀请，你现在是企业负责人。' : '已拒绝企业邀请。');
      if (action === 'accept' && isEnterpriseActive()) go('enterprise');
    } catch (error) {
      showToast(error.message || '处理企业邀请失败。');
    }
  }

  function scrollToSection(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var header = $('.site-header');
    var headerHeight = header ? header.getBoundingClientRect().height : 76;
    var y = target.getBoundingClientRect().top + window.scrollY - headerHeight - 18;
    window.scrollTo({ top: Math.max(y, 0), behavior: 'smooth' });
  }

  /* ---------------------------------------------------------
     Toast and modal
     --------------------------------------------------------- */
  function showToast(message) {
    var toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3200);
  }

  function openModal(html) {
    var root = $('#modalRoot');
    var content = $('#modalContent');
    if (!root || !content) return;
    modalLastFocus = document.activeElement;
    content.innerHTML = html;
    root.hidden = false;
    document.body.classList.add('modal-open');
    var focusable = content.querySelector('input, select, textarea, button');
    if (focusable) focusable.focus({ preventScroll: true });
  }

  function closeModal(restoreFocus) {
    var root = $('#modalRoot');
    var content = $('#modalContent');
    if (!root || root.hidden) return;
    root.hidden = true;
    if (content) content.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (restoreFocus !== false && modalLastFocus && typeof modalLastFocus.focus === 'function') {
      modalLastFocus.focus({ preventScroll: true });
    }
    modalLastFocus = null;
  }

  function modalActions(cancelLabel, confirmLabel, confirmId, confirmType) {
    return '<div class="modal-actions">' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="close-modal">' + e(cancelLabel || '取消') + '</button>' +
      '<button class="btn btn-primary btn-sm" type="' + e(confirmType || 'button') + '" id="' + e(confirmId || 'modalConfirmBtn') + '">' + e(confirmLabel || '确认') + '</button>' +
      '</div>';
  }

  /* ---------------------------------------------------------
     Home
     --------------------------------------------------------- */
  function renderHome() {
    var verified = getVerifiedProjects();
    var authed = isAuthenticated();
    if (heroCarouselAuthState !== authed) {
      heroCarouselAuthState = authed;
      heroCarouselIndex = 0;
    }

    $('#homeStats').innerHTML =
      '<span class="demo-stamp">平台当前数据</span>' +
      '<div class="stat-item"><strong>' + verified.length + '<small>个</small></strong><span>已核验项目</span></div>' +
      '<div class="stat-item"><strong>' + getVerifiedCompanies().length + '<small>份</small></strong><span>企业信用档案</span></div>' +
      '<div class="stat-item"><strong>' + totalChamberRecords() + '<small>条</small></strong><span>商会公示记录</span></div>' +
      '<div class="stat-item"><strong>¥0</strong><span>平台经手交易资金</span></div>';

    if (!authed) {
      $('#heroSlideProject').innerHTML = heroSlideLockedHtml('project');
      $('#heroSlideSupplier').innerHTML = heroSlideLockedHtml('supplier');
      $('#heroSlideMaterial').innerHTML = heroSlideLockedHtml('material');
      updateHeroCarousel();
      var projectCountCopy = verified.length
        ? '当前共有 ' + verified.length + ' 个已核验项目。'
        : '当前还没有已核验项目，发布并完成人工核验后会显示在这里。';
      var companyCountCopy = getVerifiedCompanies().length
        ? '当前共有 ' + getVerifiedCompanies().length + ' 家已核验企业。'
        : '当前还没有企业信用档案，供应商入驻并通过人工核验后会显示在这里。';
      $('#homeShowcase').innerHTML =
        '<button class="home-lock span-all" type="button" data-action="open-auth">' +
        '<span class="home-lock-icon"><svg class="icon"><use href="#i-lock"></use></svg></span>' +
        '<span class="home-lock-copy"><strong>项目详情仅登录可见</strong><span>登录后可查看已核验项目的名称、地区、预算、材料缺口与标书信息。' + projectCountCopy + '</span></span>' +
        '<span class="home-lock-cta">登录查看 <svg class="icon"><use href="#i-arrow"></use></svg></span>' +
        '</button>';
      $('#homeMiniProjects').innerHTML = '';
      $('#homeCreditPaper').innerHTML =
        '<button class="home-lock" type="button" data-action="open-auth">' +
        '<span class="home-lock-icon"><svg class="icon"><use href="#i-lock"></use></svg></span>' +
        '<span class="home-lock-copy"><strong>企业信用档案仅登录可见</strong><span>企业名称、信用分、商会荣誉与违规通报仅对登录用户开放。' + companyCountCopy + '</span></span>' +
        '<span class="home-lock-cta">登录查看 <svg class="icon"><use href="#i-arrow"></use></svg></span>' +
        '</button>';
      return;
    }

    var featured = verified.find(function (p) { return p.hot && !isProjectCompleted(p); }) ||
      verified.find(function (p) { return !isProjectCompleted(p); }) ||
      verified[0] || null;
    var featuredMaterial = featured
      ? ((featured.materials || []).find(function (m) { return materialRemaining(m) > 0; }) || (featured.materials || [])[0] || null)
      : null;
    var featuredMatches = featured && featuredMaterial ? getMatches(featured, featuredMaterial) : [];
    var featuredMatch = featuredMatches[0] || null;
    var featuredListing = pickFeaturedListing();
    var featuredSupplier = (featuredListing && featuredListing.supplier) ||
      (featuredMatch && featuredMatch.supplier) ||
      pickFeaturedSupplier();

    $('#heroSlideProject').innerHTML = heroProjectSlideHtml(featured);
    $('#heroSlideSupplier').innerHTML = heroSupplierSlideHtml(featuredSupplier);
    $('#heroSlideMaterial').innerHTML = heroMaterialSlideHtml(featuredListing);
    updateHeroCarousel();

    if (!featured) {
      $('#homeShowcase').innerHTML = '';
      $('#homeMiniProjects').innerHTML = '';
      renderHomeCreditPaper();
      return;
    }

    $('#homeShowcase').innerHTML = homeShowcaseHtml(featured, featuredMaterial, featuredMatch);
    $('#homeMiniProjects').innerHTML = homeMiniProjectsHtml(featured);
    renderHomeCreditPaper();
  }

  function heroSlideMeta(type) {
    var map = {
      project: {
        label: '火热项目',
        icon: 'i-trend',
        number: '01',
        lockCopy: '项目名称、预算、材料缺口和标书信息仅对登录用户开放。',
        emptyTitle: '暂无火热项目',
        emptyCopy: '发布项目并完成人工核验后，会在这里精选展示。',
        emptyAction: '发布项目需求',
        emptyNav: 'publish'
      },
      supplier: {
        label: '精选供应商',
        icon: 'i-building',
        number: '02',
        lockCopy: '供应商名称、主营材料、质量等级和信用档案仅对登录用户开放。',
        emptyTitle: '暂无精选供应商',
        emptyCopy: '供应商入驻并通过人工核验后，会在这里精选展示。',
        emptyAction: '查看货源大厅',
        emptyNav: 'supply'
      },
      material: {
        label: '热卖建材',
        icon: 'i-cube',
        number: '03',
        lockCopy: '材料规格、报价、可供数量和货源证据仅对登录用户开放。',
        emptyTitle: '暂无热卖建材',
        emptyCopy: '货源挂单通过人工核验后，会在这里精选展示。',
        emptyAction: '查看货源大厅',
        emptyNav: 'supply'
      }
    };
    return map[type] || map.project;
  }

  function heroSlideHeadHtml(type) {
    var meta = heroSlideMeta(type);
    return '<div class="hero-slide-head">' +
      '<span class="hero-slide-kicker"><svg class="icon"><use href="#' + meta.icon + '"></use></svg>' + meta.label + '</span>' +
      '<span class="hero-slide-number">' + meta.number + '</span>' +
      '</div>';
  }

  function heroSlideLockedHtml(type) {
    var meta = heroSlideMeta(type);
    return heroSlideHeadHtml(type) +
      '<div class="hero-slide-locked">' +
      '<span class="hero-slide-lock-icon"><svg class="icon"><use href="#i-lock"></use></svg></span>' +
      '<strong>登录后查看' + meta.label + '</strong>' +
      '<p>' + meta.lockCopy + '</p>' +
      '<button class="btn btn-accent btn-sm" type="button" data-action="open-auth">登录查看 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>';
  }

  function heroSlideEmptyHtml(type) {
    var meta = heroSlideMeta(type);
    return heroSlideHeadHtml(type) +
      '<div class="hero-slide-empty">' +
      '<span class="hero-slide-lock-icon"><svg class="icon"><use href="#' + meta.icon + '"></use></svg></span>' +
      '<strong>' + meta.emptyTitle + '</strong>' +
      '<p>' + meta.emptyCopy + '</p>' +
      '<button class="btn btn-outline btn-sm" type="button" data-nav="' + meta.emptyNav + '">' + meta.emptyAction + '</button>' +
      '</div>';
  }

  function pickFeaturedListing() {
    var listings = getApprovedListings();
    if (!listings.length) return null;
    return listings.slice().sort(function (a, b) {
      var aQuality = offerQualityInfo(a.offer).score;
      var bQuality = offerQualityInfo(b.offer).score;
      if (aQuality !== bQuality) return bQuality - aQuality;
      var aCapacity = Number(a.offer.capacity) || 0;
      var bCapacity = Number(b.offer.capacity) || 0;
      if (aCapacity !== bCapacity) return bCapacity - aCapacity;
      return String(b.offer.updatedAt || b.offer.createdAt || '').localeCompare(String(a.offer.updatedAt || a.offer.createdAt || ''));
    })[0];
  }

  function pickFeaturedSupplier() {
    return store.suppliers.find(function (supplier) { return supplier && supplier.verified === true; }) || null;
  }

  function heroProjectSlideHtml(project) {
    if (!project) return heroSlideEmptyHtml('project');
    var risk = projectRisk(project);
    var riskShort = RISK_LEVELS && RISK_LEVELS[risk] ? RISK_LEVELS[risk].short : '';
    var materialNames = (project.materials || []).slice(0, 3).map(function (material) {
      return material && material.category;
    }).filter(Boolean);
    return heroSlideHeadHtml('project') +
      '<div class="hero-slide-title">' + e(project.name) + '</div>' +
      '<div class="hero-slide-meta">' +
      '<span><svg class="icon"><use href="#i-pin"></use></svg>' + e(project.city || '') + '</span>' +
      '<span><svg class="icon"><use href="#i-layers"></use></svg>' + e(project.stage || '') + '</span>' +
      '</div>' +
      '<div class="hero-slide-tags">' +
      '<span>预算 ' + fmtBudget(project.budgetWan) + '</span>' +
      (riskShort ? '<span>' + e(riskShort) + '</span>' : '') +
      '<span>' + projectRemainingCount(project) + ' 项待匹配</span>' +
      '</div>' +
      '<p class="hero-slide-copy">' + (materialNames.length ? '需求材料：' + e(materialNames.join(' · ')) : '项目已通过人工核验，材料清单待补充。') + '</p>' +
      '<div class="hero-slide-foot">' +
      '<span>已人工核验</span>' +
      '<button class="link-like" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看项目 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>';
  }

  function heroSupplierSlideHtml(supplier) {
    if (!supplier) return heroSlideEmptyHtml('supplier');
    var listings = getApprovedListings().filter(function (item) {
      return item.supplier && item.supplier.id === supplier.id;
    });
    var company = findCompany(supplier.companyId);
    var topListing = listings.slice().sort(function (a, b) {
      return offerQualityInfo(b.offer).score - offerQualityInfo(a.offer).score;
    })[0] || null;
    var categories = [];
    listings.forEach(function (item) {
      var category = item.offer && item.offer.category;
      if (category && categories.indexOf(category) === -1) categories.push(category);
    });
    var tags = [];
    if (topListing) tags.push('质量 ' + offerQualityGrade(topListing.offer) + ' · ' + offerQualityInfo(topListing.offer).label);
    if (company && company.creditScore != null) tags.push('信用分 ' + company.creditScore);
    tags.push(listings.length ? listings.length + ' 个上线货源' : '已核验供应商');
    return heroSlideHeadHtml('supplier') +
      '<div class="hero-slide-title">' + e(supplier.name) + '</div>' +
      '<div class="hero-slide-meta">' +
      '<span><svg class="icon"><use href="#i-pin"></use></svg>' + e(supplier.city || '') + '</span>' +
      '<span><svg class="icon"><use href="#i-shield-check"></use></svg>平台已核验</span>' +
      '</div>' +
      '<div class="hero-slide-tags">' + tags.map(function (tag) { return '<span>' + e(tag) + '</span>'; }).join('') + '</div>' +
      '<p class="hero-slide-copy">' + (categories.length ? '主营 ' + e(categories.slice(0, 3).join(' · ')) + '，可直接进入货源大厅查看。' : '已通过平台人工核验，当前暂无已上线货源。') + '</p>' +
      '<div class="hero-slide-foot">' +
      '<span>供应商档案</span>' +
      (company
        ? '<button class="link-like" type="button" data-action="open-company" data-company-id="' + e(company.id) + '">查看企业档案 <svg class="icon"><use href="#i-arrow"></use></svg></button>'
        : '<button class="link-like" type="button" data-nav="supply">逛货源大厅 <svg class="icon"><use href="#i-arrow"></use></svg></button>') +
      '</div>';
  }

  function heroMaterialSlideHtml(item) {
    if (!item) return heroSlideEmptyHtml('material');
    var supplier = item.supplier;
    var offer = item.offer;
    var unit = CATALOG[offer.category] ? CATALOG[offer.category].unit : '';
    var urgent = offerListingType(offer) === 'urgent';
    var quality = offerQualityInfo(offer);
    return heroSlideHeadHtml('material') +
      '<div class="hero-slide-title">' + e(offer.category) + (offerSpec(offer) ? '<small>' + e(offerSpec(offer)) + '</small>' : '') + '</div>' +
      '<div class="hero-slide-meta">' +
      '<span><svg class="icon"><use href="#i-building"></use></svg>' + e(supplier.name) + '</span>' +
      '<span><svg class="icon"><use href="#i-pin"></use></svg>' + e(supplier.city || '') + '</span>' +
      '</div>' +
      '<div class="hero-slide-tags">' +
      '<span class="' + (urgent ? 'is-accent' : '') + '">' + e(offerListingInfo(offer).label) + '</span>' +
      '<span>质量 ' + e(offerQualityGrade(offer)) + ' · ' + e(quality.label) + '</span>' +
      '<span>可供 ' + fmtQty(offer.capacity) + ' ' + e(unit) + ' / 月</span>' +
      '</div>' +
      '<p class="hero-slide-copy">交期 ' + e(offer.leadDays || '—') + ' 天' + (offer.note ? ' · ' + e(offer.note) : '') + '</p>' +
      '<div class="hero-slide-foot">' +
      '<span class="hero-slide-price">' + fmtMoney(offer.price) + '<small>/' + e(unit) + '</small></span>' +
      '<button class="link-like" type="button" data-nav="supply">查看货源 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>';
  }

  function heroProjectCardHtml(project) {
    var materials = project.materials.slice(0, 3);
    return '<div class="hero-card-head">' +
      '<div class="card-label"><span class="pulse-dot"></span>项目需求 · 已核验</div>' +
      projectRiskTag(project) +
      '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>已人工核验</span>' +
      '</div>' +
      '<h3>' + e(project.name) + '</h3>' +
      '<div class="card-meta">' +
      '<span><svg class="icon"><use href="#i-pin"></use></svg>' + e(project.province) + ' ' + e(project.city) + '</span>' +
      '<span>' + e(project.stage) + '</span>' +
      '<span>预算 ' + fmtBudget(project.budgetWan) + '</span>' +
      '</div>' +
      '<div class="card-divider"></div>' +
      materials.map(materialRowHtml).join('') +
      '<div class="hero-card-foot">' +
      '<span>' + projectRemainingCount(project) + ' 项材料待匹配</span>' +
      '<button class="link-like" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看完整清单 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>';
  }

  function heroMatchFloatHtml(project, material, match) {
    if (!match) {
      return '<div class="float-head"><span class="spark-badge"><svg class="icon"><use href="#i-sparkles"></use></svg></span><span>寻建智配</span><strong class="match-score">—</strong></div>' +
        '<div class="float-supplier"><span class="supplier-avatar">寻</span><div><strong>等待供应商报价</strong><small>' + e(material ? material.category : '材料需求') + '</small></div></div>' +
        '<div class="float-reasons"><span>暂无匹配</span></div>';
    }
    var supplier = match.supplier;
    return '<div class="float-head"><span class="spark-badge"><svg class="icon"><use href="#i-sparkles"></use></svg></span><span>寻建智配</span><strong class="match-score">' + match.score + '%</strong></div>' +
      '<div class="float-supplier"><span class="supplier-avatar">' + e(supplier.short) + '</span><div><strong>' + e(supplier.name) + '</strong><small>' + e(supplier.city) + ' · ' + e(match.offer.note) + '</small></div></div>' +
      '<div class="float-reasons">' + match.reasons.slice(0, 3).map(function (reason) { return '<span>' + e(reason) + '</span>'; }).join('') + '</div>';
  }

  function heroChamberFloatHtml(company) {
    if (!company) {
      return '<span class="float-icon"><svg class="icon"><use href="#i-award"></use></svg></span><div><small>商会信用 · 已归档</small><strong>属地商会公开信息</strong><span>荣誉评比 · 违规通报 · 平台归档</span></div>';
    }
    var honor = sortedRecords(company).find(function (r) { return r.type === 'honor'; });
    if (!honor) {
      return '<span class="float-icon"><svg class="icon"><use href="#i-award"></use></svg></span><div><small>商会信用 · 已归档</small><strong>属地商会公开信息</strong><span>荣誉评比 · 违规通报 · 平台归档</span></div>';
    }
    var shortTitle = honor.title
      .replace(/^获评/, '')
      .replace(/^入选/, '')
      .replace(/（示例）$/, '');
    return '<span class="float-icon"><svg class="icon"><use href="#i-award"></use></svg></span>' +
      '<div><small>商会信用 · 已归档</small><strong>' + e(shortTitle) + '</strong><span>' + e(honor.source) + ' · 平台归档</span></div>';
  }

  function materialRowHtml(material) {
    var pct = materialProgress(material);
    var remaining = materialRemaining(material);
    return '<div class="material-row">' +
      '<div class="material-top"><span>' + e(material.category) + ' <small>' + e(material.spec) + '</small></span><strong>' + pct + '%</strong></div>' +
      '<div class="progress"><span style="--value:' + pct + '%;width:' + pct + '%"></span></div>' +
      '<div class="material-bottom"><span>已锁定 ' + fmtQty(material.locked) + ' ' + e(material.unit) + '</span><span>' + (remaining > 0 ? '还差 ' + fmtQty(remaining) + ' ' + e(material.unit) : '已匹配完成') + '</span></div>' +
      '</div>';
  }

  function materialTileHtml(material) {
    var pct = materialProgress(material);
    var remaining = materialRemaining(material);
    return '<div class="material-tile">' +
      '<div class="tile-top"><span>' + e(material.category) + '</span><strong>' + pct + '%</strong></div>' +
      '<div class="tile-sub">' + e(material.spec) + ' · ' + fmtQty(material.quantity) + ' ' + e(material.unit) + '</div>' +
      '<div class="progress"><span style="--value:' + pct + '%;width:' + pct + '%"></span></div>' +
      '<div class="tile-foot"><span>已锁定 ' + fmtQty(material.locked) + ' ' + e(material.unit) + '</span><span>' + (remaining > 0 ? '还差 ' + fmtQty(remaining) + ' ' + e(material.unit) : '已完成') + '</span></div>' +
      '</div>';
  }

  function homeShowcaseHtml(project, material, match) {
    var feature = '<article class="project-feature">' +
      '<div class="project-feature-head">' +
      '<div>' +
      '<div class="tag-row">' +
      (project.hot ? '<span class="tag hot">本周重点</span>' : '') +
      '<span class="tag">' + e(project.stage) + '</span>' +
      '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>标书已核验</span>' +
      (project.demo ? '<span class="status-chip neutral">演示项目</span>' : '') +
      '</div>' +
      '<h3>' + e(project.name) + '</h3>' +
      '<div class="project-meta"><span><svg class="icon"><use href="#i-pin"></use></svg>' + e(project.province) + ' ' + e(project.city) + ' · ' + e(project.district) + '</span><span><svg class="icon"><use href="#i-clock"></use></svg>发布于 ' + fmtDate(project.publishedAt) + '</span></div>' +
      '</div>' +
      '<div class="project-budget"><small>项目预算</small><strong>' + fmtBudget(project.budgetWan).replace('万', '') + '<small>万</small></strong></div>' +
      '</div>' +
      '<div class="material-list">' + project.materials.slice(0, 3).map(materialTileHtml).join('') + '</div>' +
      '<div class="project-feature-foot">' +
      '<div class="foot-note"><svg class="icon"><use href="#i-layers"></use></svg>' + (project.materials.length - Math.min(3, project.materials.length) > 0 ? '另有 ' + (project.materials.length - 3) + ' 项材料 · 剩余 ' : '剩余 ') + projectRemainingCount(project) + ' 项材料待匹配</div>' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看完整需求 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>' +
      '</article>';

    return feature + matchPanelHtml(project, material, match);
  }

  function matchPanelHtml(project, material, match) {
    if (!material) {
      return '<aside class="match-panel"><div class="panel-head"><div><div class="panel-label"><span class="ai-orb"><svg class="icon"><use href="#i-sparkles"></use></svg></span>寻建智配</div><div class="panel-sub">项目已完成全部材料匹配</div></div></div><div class="panel-note"><svg class="icon"><use href="#i-info"></use></svg><span>平台只负责算分、排序、展示；匹配分仅作参考，最终由企业自主判断。</span></div></aside>';
    }
    if (!match) {
      return '<aside class="match-panel"><div class="panel-head"><div><div class="panel-label"><span class="ai-orb"><svg class="icon"><use href="#i-sparkles"></use></svg></span>寻建智配</div><div class="panel-sub">' + e(material.category) + ' · 暂无可用报价</div></div></div><div class="panel-note"><svg class="icon"><use href="#i-info"></use></svg><span>平台只负责算分、排序、展示；匹配分仅作参考，最终由企业自主判断。</span></div></aside>';
    }

    var supplier = match.supplier;
    return '<aside class="match-panel">' +
      '<div class="panel-head">' +
      '<div><div class="panel-label"><span class="ai-orb"><svg class="icon"><use href="#i-sparkles"></use></svg></span>寻建智配</div><div class="panel-sub">供需规模 × 运距 × 报价 × 质量 × 资质</div></div>' +
      '<div class="score-ring" style="--score:' + match.score + '"><div><strong>' + match.score + '</strong><span>匹配度</span></div></div>' +
      '</div>' +
      '<div class="supplier-card"><div class="supplier-logo">' + e(supplier.short) + '</div><div><strong>' + e(supplier.name) + '</strong><small>' + e(supplier.city) + ' · ' + e(match.offer.note) + '</small></div></div>' +
      '<div class="match-metrics">' +
      metricBarHtml('规模适配', match.scaleScore) +
      metricBarHtml('就近供应', match.distanceScore) +
      metricBarHtml('报价竞争力', match.priceScore) +
      metricBarHtml('质量等级', match.qualityScore) +
      metricBarHtml('资质达标', match.qualificationScore) +
      '</div>' +
      '<div class="reason-list">' + match.reasons.slice(0, 3).map(function (reason) { return '<span>' + e(reason) + '</span>'; }).join('') + '</div>' +
      '<div class="panel-note"><svg class="icon"><use href="#i-info"></use></svg><span>平台只负责算分、排序、展示；匹配分仅作参考，最终由企业自主判断。</span></div>' +
      '</aside>';
  }

  function metricBarHtml(label, value) {
    var pct = clamp(Math.round(value), 0, 100);
    return '<div class="match-metric"><span>' + e(label) + '</span><div class="bar"><i style="--value:' + pct + '%;width:' + pct + '%"></i></div><strong>' + pct + '</strong></div>';
  }

  function homeMiniProjectsHtml(featured) {
    var projects = getVerifiedProjects().filter(function (p) { return p.id !== featured.id; }).sort(function (a, b) {
      return String(b.publishedAt).localeCompare(String(a.publishedAt));
    }).slice(0, 3);

    return projects.map(function (project) {
      var material = project.materials.find(function (m) { return materialRemaining(m) > 0; }) || project.materials[0];
      if (!material) return '';
      var pct = materialProgress(material);
      var remaining = materialRemaining(material);
      return '<article class="mini-project">' +
        '<div class="tag-row"><span class="tag">' + e(project.stage) + '</span><span class="status-chip success">已核验</span></div>' +
        '<h4>' + e(project.name) + '</h4>' +
        '<div class="project-meta"><span><svg class="icon"><use href="#i-pin"></use></svg>' + e(project.city) + ' · ' + e(project.district) + '</span><span>预算 ' + fmtBudget(project.budgetWan) + '</span></div>' +
        '<div class="mini-material">' +
        '<div class="material-top"><span>' + e(material.category) + '</span><strong>' + pct + '%</strong></div>' +
        '<div class="progress"><span style="--value:' + pct + '%;width:' + pct + '%"></span></div>' +
        '<div class="material-bottom"><span>' + fmtQty(material.quantity) + ' ' + e(material.unit) + '</span><span>' + (remaining > 0 ? '还差 ' + fmtQty(remaining) + ' ' + e(material.unit) : '已完成') + '</span></div>' +
        '</div>' +
        '<div class="mini-foot"><span>' + projectRemainingCount(project) + ' 项材料待匹配</span><button class="text-link" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看需求 <svg class="icon"><use href="#i-arrow"></use></svg></button></div>' +
        '</article>';
    }).join('');
  }

  function renderHomeCreditPaper() {
    var company = findCompany('zhuheng') || store.companies[0] || null;
    if (!company) {
      $('#homeCreditPaper').innerHTML = '<div class="empty-state"><h3>暂无企业信用档案</h3></div>';
      return;
    }
    var records = sortedRecords(company).slice(0, 3);
    var chips = ['执照核验', '资质核验', (company.chamberRecords || []).length ? '商会信用已归档' : '暂无商会记录'];
    $('#homeCreditPaper').innerHTML = '<div class="credit-paper">' +
      '<div class="paper-top"><span>企业信用档案</span><span class="demo-pill">平台记录</span></div>' +
      '<div class="paper-company">' +
      '<span class="paper-avatar">' + e(company.short) + '</span>' +
      '<div><strong>' + e(company.name) + '</strong><small>' + e(company.city) + ' · ' + e(company.type) + ' · 已核验企业</small></div>' +
      '<div class="paper-score"><strong>' + company.creditScore + '</strong><span>A 级</span></div>' +
      '</div>' +
      '<div class="paper-chips">' + chips.map(function (chip) { return '<span><svg class="icon"><use href="#i-check"></use></svg>' + e(chip) + '</span>'; }).join('') + '</div>' +
      '<div class="paper-records">' +
      (records.length ? records.map(function (record, index) {
        var kind = record.type === 'warning' ? 'negative' : 'positive';
        var icon = record.type === 'warning' ? 'i-alert' : (index === 0 ? 'i-award' : 'i-bank');
        return '<div class="paper-record ' + kind + '">' +
          '<span class="record-icon"><svg class="icon"><use href="#' + icon + '"></use></svg></span>' +
          '<div class="record-body"><small>' + e(recordTypeLabel(record.type)) + ' · ' + fmtDate(record.date) + '</small><strong>' + e(record.title) + '</strong><span>' + e(record.source) + (record.validUntil ? ' · 公示期至 ' + fmtDate(record.validUntil) : '') + '</span></div>' +
          '<span class="record-status ' + statusClass(record.status) + '">' + e(record.status) + '</span>' +
          '</div>';
      }).join('') : '<p class="side-note">该企业暂无商会公开记录。</p>') +
      '</div>' +
      '<div class="paper-foot"><svg class="icon"><use href="#i-link"></use></svg><span>每条记录保留来源与更新时间；信用信息不是交易担保。</span></div>' +
      '</div>';
  }

  /* ---------------------------------------------------------
     Project hall
     --------------------------------------------------------- */
  function renderProjects() {
    var verified = getVerifiedProjects();
    var activeCount = verified.filter(function (p) { return projectStatus(p) === 'active'; }).length;
    var completedCount = verified.filter(function (p) { return projectStatus(p) === 'completed'; }).length;

    $('#projectHeadChips').innerHTML =
      '<span><b>' + verified.length + '</b> 已核验项目</span>' +
      '<span><b>' + activeCount + '</b> 匹配中</span>' +
      '<span><b>' + completedCount + '</b> 已完成</span>' +
      '<em>平台数据</em>';

    renderProjectFilters();
    var search = $('#projectSearch');
    if (search) search.value = state.projectFilters.search;
    var sort = $('#projectSort');
    if (sort) sort.value = state.projectFilters.sort;
    renderProjectList();
  }

  function optionChipHtml(group, value, checked, label) {
    return '<label class="option-chip"><input type="checkbox" data-filter-group="' + e(group) + '" value="' + e(value) + '"' + (checked ? ' checked' : '') + '><span>' + e(label || value) + '</span></label>';
  }

  function renderProjectFilters() {
    $('#provinceFilters').innerHTML = PROVINCES.map(function (province) {
      return optionChipHtml('province', province, state.projectFilters.provinces.indexOf(province) > -1);
    }).join('');

    $('#materialFilters').innerHTML = Object.keys(CATALOG).map(function (category) {
      return optionChipHtml('material', category, state.projectFilters.materials.indexOf(category) > -1);
    }).join('');

    $('#stageFilters').innerHTML = STAGES.map(function (stage) {
      return optionChipHtml('stage', stage, state.projectFilters.stages.indexOf(stage) > -1);
    }).join('');

    var riskBox = $('#riskFilters');
    if (riskBox) {
      riskBox.innerHTML = Object.keys(RISK_LEVELS).map(function (level) {
        return optionChipHtml('risk', level, state.projectFilters.risks.indexOf(level) > -1, RISK_LEVELS[level].short);
      }).join('');
    }
  }

  function renderProjectList() {
    var list = getFilteredProjects();
    var listEl = $('#projectList');
    if (!listEl) return;

    $all('#projectStatusTabs [data-project-status]').forEach(function (tab) {
      tab.classList.toggle('is-active', tab.getAttribute('data-project-status') === state.projectFilters.status);
    });

    var countEl = $('#projectCount');
    if (countEl) countEl.textContent = '共 ' + list.length + ' 个核验项目';

    var sortEl = $('#projectSort');
    if (sortEl) sortEl.value = state.projectFilters.sort;

    if (!list.length) {
      var totalVerified = getVerifiedProjects().length;
      listEl.innerHTML = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-search"></use></svg></span>' +
        '<h3>' + (totalVerified ? '没有找到符合条件的项目' : '暂无已核验项目') + '</h3>' +
        '<p>' + (totalVerified ? '可以换个关键词，或者清空地区、材料与阶段筛选再试一次。' : '发布项目并通过人工核验后，项目会显示在这里。') + '</p>' +
        (totalVerified
          ? '<button class="btn btn-outline btn-sm" type="button" data-action="reset-project-filters">清空筛选</button>'
          : '<button class="btn btn-primary btn-sm" type="button" data-nav="publish">发布项目需求</button>') +
        '</div>';
      $('#projectListEnd').textContent = '';
      return;
    }

    listEl.innerHTML = list.map(projectCardHtml).join('');
    $('#projectListEnd').textContent = '已展示全部 ' + list.length + ' 个符合条件的项目 · ' + (storageMode === 'api' ? '当前数据保存在服务端 SQLite' : '当前数据保存在本机浏览器');
  }

  function getFilteredProjects() {
    var filters = state.projectFilters;
    var list = getVerifiedProjects().filter(function (project) {
      if (filters.provinces.length && filters.provinces.indexOf(project.province) === -1) return false;
      if (filters.materials.length) {
        var hasMaterial = project.materials.some(function (m) { return filters.materials.indexOf(m.category) > -1; });
        if (!hasMaterial) return false;
      }
      if (filters.stages.length && filters.stages.indexOf(project.stage) === -1) return false;
      if (filters.risks && filters.risks.length && filters.risks.indexOf(projectRisk(project)) === -1) return false;
      if (filters.status !== 'all' && projectStatus(project) !== filters.status) return false;
      if (filters.search) {
        var haystack = [
          project.name, project.city, project.district, project.province, project.stage,
          project.ownerName, project.description, (project.tags || []).join(' '),
          project.materials.map(function (m) { return m.category + ' ' + m.spec; }).join(' ')
        ].join(' ');
        if (!matchesTokens(filters.search, haystack)) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      if (filters.sort === 'deadline') return String(a.deadline).localeCompare(String(b.deadline));
      if (filters.sort === 'budget') return Number(b.budgetWan) - Number(a.budgetWan);
      return String(b.publishedAt).localeCompare(String(a.publishedAt));
    });
    return list;
  }

  function resetProjectFilters() {
    state.projectFilters = freshProjectFilters();
    var search = $('#projectSearch');
    if (search) search.value = '';
    renderProjects();
  }

  function projectCardHtml(project) {
    var remaining = projectRemainingCount(project);
    var status = projectStatus(project);
    var materials = project.materials.slice(0, 3);
    var extraMaterials = project.materials.length - materials.length;
    var tags = (project.tags || []).slice(0, 2);
    return '<article class="project-card' + (project.hot ? ' is-hot' : '') + '">' +
      '<div class="project-card-head">' +
      '<div class="project-title-group">' +
      '<span class="project-icon">' + e(project.city.slice(0, 1)) + '</span>' +
      '<div>' +
      '<div class="tag-row">' +
      (project.hot ? '<span class="tag hot">本周重点</span>' : '') +
      '<span class="tag">' + e(project.stage) + '</span>' +
      projectRiskTag(project) +
      projectProcurementTag(project) +
      '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>标书已核验</span>' +
      (status === 'completed' ? '<span class="status-chip success">已匹配完成</span>' : '') +
      (project.demo ? '<span class="status-chip neutral">演示项目</span>' : '') +
      '</div>' +
      '<h3>' + e(project.name) + '</h3>' +
      '</div>' +
      '</div>' +
      '<div class="project-budget"><small>项目预算</small><strong>' + fmtBudget(project.budgetWan).replace('万', '') + '<small>万</small></strong></div>' +
      '</div>' +
      '<div class="project-meta-row">' +
      '<span><svg class="icon"><use href="#i-pin"></use></svg>' + e(project.province) + e(project.city) + (project.district ? ' · ' + e(project.district) : '') + '</span>' +
      '<span><svg class="icon"><use href="#i-cube"></use></svg>' + project.materials.length + ' 项材料需求</span>' +
      '<span><svg class="icon"><use href="#i-clock"></use></svg>发布于 ' + fmtDate(project.publishedAt) + '</span>' +
      '<span><svg class="icon"><use href="#i-file-check"></use></svg>截止 ' + fmtDate(project.deadline) + '</span>' +
      (project.createdByName ? '<span><svg class="icon"><use href="#i-users"></use></svg>创建人 ' + e(project.createdByName) + '</span>' : '') +
      (project.demo ? '<span class="project-meta-note">示例项目 · 数据仅作界面演示</span>' : '') +
      '</div>' +
      '<div class="material-list">' + materials.map(materialTileHtml).join('') + '</div>' +
      '<div class="project-card-foot">' +
      '<div class="tag-row">' +
      tags.map(function (tag) { return '<span class="tag soft">' + e(tag) + '</span>'; }).join('') +
      (remaining > 0 ? '<span class="tag soft">剩余 ' + remaining + ' 项待匹配</span>' : '<span class="tag soft">全部匹配完成</span>') +
      (extraMaterials > 0 ? '<span class="tag soft">另有 ' + extraMaterials + ' 项材料</span>' : '') +
      '</div>' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看需求 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>' +
      '</article>';
  }

  /* ---------------------------------------------------------
     Project detail
     --------------------------------------------------------- */
  function renderProjectDetail() {
    var project = findProject(state.selectedProjectId);
    if (!project || !project.verified) {
      $('#projectDetailView').innerHTML = '<section class="page-head"><div class="container"><div class="breadcrumb"><button type="button" data-nav="home">首页</button><svg class="icon"><use href="#i-chevron-down"></use></svg><span>项目</span></div><div class="page-head-row"><div><h1>项目不存在或尚未上线</h1><p>该项目可能未完成人工核验，或者已被移除。</p></div><div class="page-head-side"><button class="btn btn-primary btn-lg" type="button" data-nav="projects">返回项目大厅</button></div></div></div></section>';
      return;
    }

    var remaining = projectRemainingCount(project);
    var status = projectStatus(project);
    var materials = project.materials;
    var deals = store.deals.filter(function (deal) { return deal.projectId === project.id; }).slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    var bids = project.bidFiles || [];
    var bidHtml = bids.length ? bids.map(function (file) {
      var link = safeFileUrl(file.url);
      return '<div class="detail-fact"><small>核验文件</small><strong><svg class="icon"><use href="#i-file-check"></use></svg>' + e(file.name) + (file.size ? ' · ' + fmtFileSize(file.size) : '') + (link ? ' <a href="' + e(link) + '" target="_blank" rel="noopener noreferrer">查看文件</a>' : '') + '</strong></div>';
    }).join('') : '';

    var tags = (project.tags || []).map(function (tag) { return '<span class="tag soft">' + e(tag) + '</span>'; }).join('');
    var statusTag = status === 'completed' ? '<span class="status-chip success">已匹配完成</span>' : '<span class="status-chip neutral">匹配中</span>';

    $('#projectDetailView').innerHTML =
      '<section class="page-head project-detail-head">' +
      '<div class="container">' +
      '<div class="breadcrumb"><button type="button" data-nav="home">首页</button><svg class="icon"><use href="#i-chevron-down"></use></svg><button type="button" data-nav="projects">项目大厅</button><svg class="icon"><use href="#i-chevron-down"></use></svg><span>' + e(project.name) + '</span></div>' +
      '<div class="page-head-row">' +
      '<div>' +
      '<div class="tag-row">' +
      (project.hot ? '<span class="tag hot">本周重点</span>' : '') +
      '<span class="tag">' + e(project.stage) + '</span>' +
      projectRiskTag(project) +
      projectProcurementTag(project) +
      '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>标书已核验</span>' +
      statusTag +
      (project.demo ? '<span class="status-chip neutral">演示项目</span>' : '') +
      '</div>' +
      '<h1>' + e(project.name) + '</h1>' +
      '<p>' + e(project.description || '项目方暂未填写简介。') + '</p>' +
      '</div>' +
      '<div class="page-head-side">' +
      '<div class="head-chips"><span><b>' + materials.length + '</b> 项材料</span><span><b>' + remaining + '</b> 项待匹配</span><span><b>' + fmtBudget(project.budgetWan) + '</b> 预算</span></div>' +
      '<button class="btn btn-outline btn-lg" type="button" data-nav="projects">返回项目大厅</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</section>' +
      '<div class="container project-detail-layout">' +
      '<div class="detail-main">' +
      '<section class="detail-card">' +
      '<div class="detail-card-head"><div><h2>材料需求与缺口</h2><p>每条材料独立匹配、独立锁定；进度会随着平台操作实时更新。</p></div>' + statusTag + '</div>' +
      '<div class="material-detail-list">' +
      materials.map(projectMaterialDetailHtml.bind(null, project)).join('') +
      '</div>' +
      '</section>' +
      '<section class="detail-card">' +
      '<div class="detail-card-head"><div><h2>项目与核验信息</h2><p>项目真实性凭证与基础信息集中展示。</p></div></div>' +
      '<div class="detail-meta-grid">' +
      '<div class="detail-fact"><small>发布方</small><strong><svg class="icon"><use href="#i-building"></use></svg>' + e(project.ownerName) + '</strong></div>' +
      '<div class="detail-fact"><small>项目地区</small><strong><svg class="icon"><use href="#i-pin"></use></svg>' + e(project.province) + ' · ' + e(project.city) + (project.district ? ' · ' + e(project.district) : '') + '</strong></div>' +
      '<div class="detail-fact"><small>项目阶段</small><strong>' + e(project.stage) + '</strong></div>' +
      '<div class="detail-fact"><small>工程风险等级</small><strong>' + e(RISK_LEVELS[projectRisk(project)] ? RISK_LEVELS[projectRisk(project)].label : '一般房建 / 市政工程') + '</strong></div>' +
      '<div class="detail-fact"><small>采购通道</small><strong>' + e(projectProcurementLabel(project)) + '</strong></div>' +
      '<div class="detail-fact"><small>项目预算</small><strong>' + fmtBudget(project.budgetWan) + '</strong></div>' +
      '<div class="detail-fact"><small>报价截止日期</small><strong><svg class="icon"><use href="#i-clock"></use></svg>' + fmtDate(project.deadline) + '</strong></div>' +
      '<div class="detail-fact"><small>上线时间</small><strong><svg class="icon"><use href="#i-check-circle"></use></svg>' + fmtDate(project.verifiedAt) + '</strong></div>' +
      bidHtml +
      '</div>' +
      (tags ? '<div class="tag-row" style="margin-top:16px">' + tags + '</div>' : '') +
      '</section>' +
      '</div>' +
      '<aside class="detail-side">' +
      '<section class="side-card">' +
      '<span class="mini-kicker">项目状态</span>' +
      '<h3>' + (status === 'completed' ? '全部材料已找到对接方' : '还有 ' + remaining + ' 项材料等待匹配') + '</h3>' +
      '<ul class="detail-summary-list">' +
      '<li><span>匹配状态</span><strong>' + (status === 'completed' ? '已完成匹配' : '匹配中') + '</strong></li>' +
      '<li><span>剩余缺口</span><strong>' + remaining + ' 项材料</strong></li>' +
      '<li><span>报价截止</span><strong>' + fmtDate(project.deadline) + '</strong></li>' +
      '<li><span>发布方</span><strong>' + e(project.ownerName) + '</strong></li>' +
      '</ul>' +
      (remaining > 0 ? '<button class="btn btn-primary btn-sm" type="button" data-action="match-project" data-project-id="' + e(project.id) + '">开始智能匹配 <svg class="icon"><use href="#i-arrow"></use></svg></button>' : '') +
      (projectProcurementType(project) === 'urgent' ? '<button class="btn btn-outline btn-sm" type="button" data-action="open-jishou">去急售区看货源</button>' : '') +
      '</section>' +
      '<section class="side-card">' +
      '<span class="mini-kicker">对接记录</span>' +
      '<h3>已锁定的供货意向</h3>' +
      (deals.length ? '<div class="deal-list">' + deals.slice(0, 6).map(function (deal) { return dealItemHtml(deal); }).join('') + '</div>' : '<p class="side-note">暂无对接记录。点击材料上的“智能匹配供应商”，选择供应商并锁定供货后，记录会出现在这里。</p>') +
      '</section>' +
      projectQuotesHtml(project) +
      '<section class="side-card">' +
      '<span class="mini-kicker">平台边界</span>' +
      '<h3>只做撮合，不碰交易资金</h3>' +
      '<p class="side-note">平台不设支付担保、不做资金池、不介入履约。交易与履约由双方线下自主完成。</p>' +
      '<button class="btn btn-outline btn-sm" type="button" data-nav="credit">查看信用中心 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</section>' +
      '</aside>' +
      '</div>';
  }

  function projectMaterialDetailHtml(project, material) {
    var remaining = materialRemaining(material);
    var pct = materialProgress(material);
    var target = Number(material.targetPrice) > 0 ? fmtMoney(material.targetPrice) + '/' + e(material.unit) : '未设置';
    var canQuote = isEnterpriseActive() && authSession && authSession.user && project.ownerId !== currentOwnerId();
    var ownQuote = canQuote ? findOwnQuote(project.id, material.id) : null;
    var canNotifySms = storageMode === 'api' && authSession && authSession.user &&
      (isAdmin() || project.ownerId === currentOwnerId());
    var actionHtml = remaining > 0
      ? '<button class="btn btn-primary btn-sm" type="button" data-action="match-material" data-project-id="' + e(project.id) + '" data-material-id="' + e(material.id) + '">智能匹配供应商 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
        (canQuote ? '<button class="btn btn-outline btn-sm" type="button" data-action="open-quote" data-project-id="' + e(project.id) + '" data-material-id="' + e(material.id) + '">' + (ownQuote ? '更新报价' : '提交报价') + '</button>' : '') +
        (canNotifySms ? '<button class="btn btn-outline btn-sm" type="button" data-action="open-sms-notify" data-project-id="' + e(project.id) + '" data-material-id="' + e(material.id) + '">短信通知供应商</button>' : '')
      : '<span class="status-chip success">已匹配完成</span>';
    return '<article class="material-detail">' +
      '<div class="material-detail-head">' +
      '<div class="material-detail-title">' +
      '<h3>' + e(material.category) + (material.spec ? ' <small>' + e(material.spec) + '</small>' : '') + '</h3>' +
      '</div>' +
      '<div class="material-detail-actions">' + actionHtml + '</div>' +
      '</div>' +
      '<div class="material-detail-metrics">' +
      '<span>需求 <strong>' + fmtQty(material.quantity) + ' ' + e(material.unit) + '</strong></span>' +
      '<span>已锁定 <strong>' + fmtQty(material.locked) + ' ' + e(material.unit) + '</strong></span>' +
      '<span>还差 <strong>' + fmtQty(remaining) + ' ' + e(material.unit) + '</strong></span>' +
      '<span>目标单价 <strong>' + target + '</strong></span>' +
      '</div>' +
      '<div class="progress"><span style="--value:' + pct + '%;width:' + pct + '%"></span></div>' +
      '<div class="material-detail-foot"><span>完成度 ' + pct + '% · ' + (remaining > 0 ? '等待供应商对接' : '该材料已满足需求') + '</span><span>' + (remaining > 0 ? '还差 ' + fmtQty(remaining) + ' ' + e(material.unit) : '已匹配完成') + '</span></div>' +
      '</article>';
  }

  function smsModeText(mode) {
    if (mode === 'demo') return '当前为演示模式：只生成短信内容、记录轮次，不会真实发送。';
    if (mode === 'aliyun') return '当前使用阿里云短信通道；请确认通知模板已审核通过。';
    if (mode === 'webhook') return '当前使用 Webhook 短信通道。';
    return '';
  }

  function smsStatusLabel(status) {
    if (status === 'sent') return '已发送';
    if (status === 'failed') return '发送失败';
    if (status === 'responded') return '已响应';
    if (status === 'planned') return '待发送';
    if (status === 'active') return '进行中';
    if (status === 'stopped') return '已停止';
    if (status === 'exhausted') return '已发完';
    return status || '处理中';
  }

  function smsStatusClass(status) {
    if (status === 'sent' || status === 'responded' || status === 'active') return 'success';
    if (status === 'failed') return 'danger';
    return 'neutral';
  }

  function smsPreferenceLabel(preference) {
    return preference === 'nearest' ? '就近优先' : '一家解决优先';
  }

  function smsRecipientRowHtml(item, dispatchMode) {
    var status = dispatchMode ? (item.status || 'planned') : 'planned';
    var unit = smsModalTarget && smsModalTarget.unit ? smsModalTarget.unit : '';
    return '<div class="sms-recipient-row">' +
      '<div class="sms-recipient-main">' +
      '<strong>' + e(item.supplierName) + '</strong>' +
      '<small>' + e(item.spec || '') + ' · 可供 ' + fmtQty(item.capacity) + ' ' + e(unit) + ' · ' + fmtQty(item.distance, 0) + ' km</small>' +
      '</div>' +
      '<div class="sms-recipient-meta">' +
      '<span class="tag ' + (item.fullCapable ? 'urgent-tag' : 'soft') + '">' + (item.fullCapable ? '可一次性供齐' : '需组合供货') + '</span>' +
      '<span class="small muted">' + e(item.maskedPhone || '') + '</span>' +
      (dispatchMode ? '<span class="status-chip ' + smsStatusClass(status) + '">' + e(smsStatusLabel(status)) + '</span>' : '') +
      '</div>' +
      '</div>';
  }

  function smsPlanHtml(plan) {
    if (!plan || !plan.rounds || !plan.rounds.length) return '<div class="wb-empty-line">暂无可发送的供应商。</div>';
    return '<div class="sms-plan-head"><div><strong>发送计划</strong><span>共 ' + plan.totalRounds + ' 轮 · 每轮最多 5 家 · ' + e(smsPreferenceLabel(plan.preference)) + '</span></div></div>' +
      plan.rounds.map(function (round) {
        return '<div class="sms-round-card">' +
          '<div class="sms-round-head"><span>第 ' + round.roundNumber + ' 轮</span><strong>' + e(round.label) + '</strong></div>' +
          round.recipients.map(function (item) { return smsRecipientRowHtml(item, false); }).join('') +
          '</div>';
      }).join('');
  }

  function smsDispatchHtml(dispatch) {
    if (!dispatch) return '<div class="wb-empty-line">还没有发送记录。先生成计划并发送第一轮。</div>';
    var active = dispatch.status === 'active';
    var canNext = active && dispatch.currentRound < dispatch.totalRounds;
    var statusText = smsStatusLabel(dispatch.status);
    var nextText = dispatch.nextRoundAt ? '预计下一轮：' + fmtDateTime(new Date(dispatch.nextRoundAt).toISOString()) : '不会自动发送下一轮';
    var roundsHtml = (dispatch.rounds || []).map(function (round) {
      var sent = (round.recipients || []).some(function (item) { return item.status === 'sent' || item.status === 'responded'; });
      var responded = (round.recipients || []).some(function (item) { return item.status === 'responded'; });
      return '<div class="sms-round-card">' +
        '<div class="sms-round-head"><span>第 ' + round.roundNumber + ' 轮</span><strong>' + e(round.label) + '</strong>' +
        '<span class="status-chip ' + (responded ? 'success' : (sent ? 'success' : 'neutral')) + '">' + (responded ? '已响应' : (sent ? '已发送' : '待发送')) + '</span></div>' +
        (round.recipients || []).map(function (item) { return smsRecipientRowHtml(item, true); }).join('') +
        '</div>';
    }).join('');
    return '<div class="sms-dispatch-card">' +
      '<div class="sms-dispatch-head"><div><strong>发送进度</strong><span>' + e(smsPreferenceLabel(dispatch.preference)) + ' · ' + e(dispatch.currentRound) + ' / ' + e(dispatch.totalRounds) + ' 轮</span></div><span class="status-chip ' + smsStatusClass(dispatch.status) + '">' + e(statusText) + '</span></div>' +
      (active ? '<p class="form-note"><svg class="icon"><use href="#i-info"></use></svg>' + e(nextText) + '</p>' : '') +
      roundsHtml +
      '<div class="sms-dispatch-actions">' +
      (canNext ? '<button class="btn btn-primary btn-sm" type="button" id="smsNextRoundBtn">立即发送下一轮</button>' : '') +
      (active ? '<button class="btn btn-outline btn-sm" type="button" id="smsStopBtn">停止通知</button>' : '') +
      '</div>' +
      '</div>';
  }

  function renderSmsModal() {
    var select = $('#smsPreference');
    if (!select) return;
    var mode = (smsModalPlan && smsModalPlan.smsMode) || (smsModalDispatch && smsModalDispatch.smsMode) || 'demo';
    var note = $('#smsModeNote');
    if (note) note.textContent = smsModeText(mode);
    var planBox = $('#smsPlanBox');
    if (planBox) planBox.innerHTML = smsPlanHtml(smsModalPlan);
    var dispatchBox = $('#smsDispatchBox');
    if (dispatchBox) dispatchBox.innerHTML = smsDispatchHtml(smsModalDispatch);
    var sendBtn = $('#smsSendRoundBtn');
    var active = smsModalDispatch && smsModalDispatch.status === 'active';
    if (sendBtn) {
      sendBtn.disabled = Boolean(active);
      sendBtn.textContent = active ? '已有进行中通知' : '发送第一轮';
    }
    if (smsModalDispatch) {
      select.value = smsModalDispatch.preference;
      select.disabled = Boolean(active);
    } else {
      select.disabled = false;
    }
    var nextBtn = $('#smsNextRoundBtn');
    if (nextBtn) nextBtn.addEventListener('click', sendSmsNextRound);
    var stopBtn = $('#smsStopBtn');
    if (stopBtn) stopBtn.addEventListener('click', stopSmsDispatch);
  }

  async function refreshSmsPlan() {
    if (!smsModalTarget) return;
    var select = $('#smsPreference');
    if (!select) return;
    try {
      var plan = await authGet('/api/projects/' + encodeURIComponent(smsModalTarget.projectId) + '/materials/' + encodeURIComponent(smsModalTarget.materialId) + '/sms-plan?preference=' + encodeURIComponent(select.value));
      smsModalPlan = plan;
      renderSmsModal();
    } catch (error) {
      showToast(error.message || '加载短信发送计划失败。');
    }
  }

  async function loadSmsModalData() {
    if (!smsModalTarget) return;
    var select = $('#smsPreference');
    if (!select) return;
    try {
      var dispatchData = await authGet('/api/projects/' + encodeURIComponent(smsModalTarget.projectId) + '/materials/' + encodeURIComponent(smsModalTarget.materialId) + '/sms-dispatch');
      smsModalDispatch = dispatchData.dispatch || null;
      var preference = smsModalDispatch ? smsModalDispatch.preference : select.value;
      select.value = preference;
      var plan = await authGet('/api/projects/' + encodeURIComponent(smsModalTarget.projectId) + '/materials/' + encodeURIComponent(smsModalTarget.materialId) + '/sms-plan?preference=' + encodeURIComponent(preference));
      smsModalPlan = plan;
      renderSmsModal();
    } catch (error) {
      showToast(error.message || '加载短信通知失败。');
    }
  }

  async function sendSmsFirstRound() {
    if (!smsModalTarget) return;
    var button = $('#smsSendRoundBtn');
    if (button) { button.disabled = true; button.textContent = '发送中…'; }
    try {
      var data = await authPost('/api/projects/' + encodeURIComponent(smsModalTarget.projectId) + '/materials/' + encodeURIComponent(smsModalTarget.materialId) + '/sms-notify', { preference: $('#smsPreference').value });
      smsModalDispatch = data.dispatch;
      await loadSmsModalData();
      showToast(data.sms && data.sms.mode === 'demo' ? '已创建第一轮短信通知（演示模式，仅生成内容，不真实发送）。' : '第一轮短信通知已发送。');
    } catch (error) {
      showToast(error.message || '发送短信通知失败。');
      await loadSmsModalData();
    } finally {
      if (button && document.body.contains(button)) { button.disabled = false; }
    }
  }

  async function sendSmsNextRound() {
    if (!smsModalDispatch) return;
    var button = $('#smsNextRoundBtn');
    if (button) { button.disabled = true; button.textContent = '发送中…'; }
    try {
      var data = await authPost('/api/sms-dispatches/' + encodeURIComponent(smsModalDispatch.id) + '/next', {});
      smsModalDispatch = data.dispatch;
      await loadSmsModalData();
      showToast('已发送下一轮短信通知。');
    } catch (error) {
      showToast(error.message || '发送下一轮失败。');
      await loadSmsModalData();
    } finally {
      if (button && document.body.contains(button)) { button.disabled = false; }
    }
  }

  async function stopSmsDispatch() {
    if (!smsModalDispatch) return;
    var button = $('#smsStopBtn');
    if (button) { button.disabled = true; button.textContent = '停止中…'; }
    try {
      var data = await authPost('/api/sms-dispatches/' + encodeURIComponent(smsModalDispatch.id) + '/stop', {});
      smsModalDispatch = data.dispatch;
      await loadSmsModalData();
      showToast('短信通知已停止。');
    } catch (error) {
      showToast(error.message || '停止短信通知失败。');
      await loadSmsModalData();
    } finally {
      if (button && document.body.contains(button)) { button.disabled = false; }
    }
  }

  function openSmsNotifyModal(projectId, materialId) {
    if (storageMode !== 'api') { showToast('短信通知只能在服务端模式使用。'); return; }
    var project = findProject(projectId);
    var material = project ? (project.materials || []).find(function (item) { return item.id === materialId; }) : null;
    if (!project || !material) { showToast('项目或材料不存在。'); return; }
    smsModalTarget = { projectId: projectId, materialId: materialId, unit: material.unit || '' };
    smsModalPlan = null;
    smsModalDispatch = null;
    var saved = 'complete';
    try { saved = window.localStorage.getItem('xunjian_sms_preference') || 'complete'; } catch (error) { /* ignore */ }
    if (saved !== 'nearest') saved = 'complete';
    openModal(
      '<div class="modal-head"><span class="mini-kicker">SUPPLIER SMS</span><h2 id="modalTitle">短信通知供应商</h2>' +
      '<p>按供应能力或距离分轮通知匹配供应商。每轮最多 5 家；默认 5 分钟无响应后自动进入下一轮。</p></div>' +
      '<div class="sms-modal">' +
      '<div class="sms-summary-card"><strong>' + e(project.name) + '</strong><span>' + e(material.category) + (material.spec ? ' · ' + e(material.spec) : '') + ' · 还缺 ' + fmtQty(materialRemaining(material)) + ' ' + e(material.unit || '') + '</span></div>' +
      '<label class="form-field"><span>通知偏好</span><select id="smsPreference">' +
      '<option value="complete">一家解决优先（先找可一次性供齐的 5 家，两轮后回退就近 5 家）</option>' +
      '<option value="nearest">就近优先（由近到远，每轮 5 家）</option>' +
      '</select></label>' +
      '<p class="form-note" id="smsModeNote"></p>' +
      '<div id="smsDispatchBox"></div>' +
      '<div id="smsPlanBox"></div>' +
      '<div class="modal-actions">' +
      '<button class="btn btn-outline" type="button" data-action="close-modal">关闭</button>' +
      '<button class="btn btn-outline" type="button" id="smsRefreshBtn">刷新进度</button>' +
      '<button class="btn btn-primary" type="button" id="smsSendRoundBtn" disabled>正在加载…</button>' +
      '</div>' +
      '</div>'
    );
    var select = $('#smsPreference');
    if (select) {
      select.value = saved;
      select.addEventListener('change', function () {
        try { window.localStorage.setItem('xunjian_sms_preference', select.value); } catch (error) { /* ignore */ }
        refreshSmsPlan();
      });
    }
    var refresh = $('#smsRefreshBtn');
    if (refresh) refresh.addEventListener('click', loadSmsModalData);
    var send = $('#smsSendRoundBtn');
    if (send) send.addEventListener('click', sendSmsFirstRound);
    loadSmsModalData();
  }

  function dealItemHtml(deal) {
    var supplier = findSupplier(deal.supplierId);
    var material = null;
    var project = findProject(deal.projectId);
    if (project) material = project.materials.find(function (m) { return m.id === deal.materialId; });
    return '<div class="deal-item"><div><strong>' + e(supplier ? supplier.name : '供应商') + ' · ' + e(material ? material.category : '材料') + '</strong><small>' + fmtQty(deal.quantity) + ' ' + e(material ? material.unit : '') + ' · ' + fmtMoney(deal.unitPrice) + '/' + e(material ? material.unit : '') + ' · ' + fmtDateTime(deal.createdAt) + '</small></div><span>已锁定</span></div>';
  }

  /* ---------------------------------------------------------
     Supply hall
     --------------------------------------------------------- */
  function supplyChipHtml(group, value, checked, label) {
    return '<label class="option-chip"><input type="checkbox" data-supply-filter-group="' + e(group) + '" value="' + e(value) + '"' + (checked ? ' checked' : '') + '><span>' + e(label || value) + '</span></label>';
  }

  function renderSupplyFilters() {
    var filters = state.supplyFilters;
    $('#supplyCategoryFilters').innerHTML = Object.keys(CATALOG).map(function (category) {
      return supplyChipHtml('category', category, filters.categories.indexOf(category) > -1);
    }).join('');
    $('#supplyProvinceFilters').innerHTML = PROVINCES.map(function (province) {
      return supplyChipHtml('province', province, filters.provinces.indexOf(province) > -1);
    }).join('');
    $('#supplyTypeFilters').innerHTML = Object.keys(LISTING_TYPES).map(function (type) {
      return supplyChipHtml('type', type, filters.types.indexOf(type) > -1, LISTING_TYPES[type].label);
    }).join('');
    $('#supplyQualityFilters').innerHTML = Object.keys(QUALITY_GRADES).map(function (grade) {
      return supplyChipHtml('quality', grade, filters.qualities.indexOf(grade) > -1, grade + ' · ' + QUALITY_GRADES[grade].label);
    }).join('');
  }

  function renderSupply() {
    var listings = getApprovedListings();
    var urgentCount = listings.filter(function (item) { return offerListingType(item.offer) === 'urgent'; }).length;
    var supplierMap = {};
    listings.forEach(function (item) { if (item.supplier && item.supplier.id) supplierMap[item.supplier.id] = true; });
    $('#supplyHeadChips').innerHTML =
      '<span><b>' + listings.length + '</b> 条已核验货源</span>' +
      '<span><b>' + urgentCount + '</b> 条急售</span>' +
      '<span><b>' + Object.keys(supplierMap).length + '</b> 家供应商</span>' +
      '<em>平台核验</em>';
    var publishBtn = $('#supplyPublishBtn');
    if (publishBtn) publishBtn.hidden = !isEnterprise();
    renderSupplyFilters();
    var search = $('#supplySearch');
    if (search) search.value = state.supplyFilters.search;
    var sort = $('#supplySort');
    if (sort) sort.value = state.supplyFilters.sort;
    renderSupplyList();
    renderMyListings();
  }

  function getFilteredSupplyListings() {
    var filters = state.supplyFilters;
    var list = getApprovedListings().filter(function (item) {
      var offer = item.offer;
      var supplier = item.supplier;
      if (filters.categories.length && filters.categories.indexOf(offer.category) === -1) return false;
      if (filters.provinces.length && filters.provinces.indexOf(provinceOfCity(supplier.city)) === -1) return false;
      if (filters.types.length && filters.types.indexOf(offerListingType(offer)) === -1) return false;
      if (filters.qualities.length && filters.qualities.indexOf(offerQualityGrade(offer)) === -1) return false;
      if (filters.search) {
        var haystack = [
          supplier.name, supplier.short, supplier.city, offer.category, offerSpec(offer),
          offer.note, offer.urgentReason, offer.batchNo, offer.warehouse, offer.usageNote,
          offer.testReport, offerListingInfo(offer).label, offerQualityInfo(offer).label
        ].join(' ');
        if (!matchesTokens(filters.search, haystack)) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      if (filters.sort === 'price-low') return Number(a.offer.price) - Number(b.offer.price);
      if (filters.sort === 'price-high') return Number(b.offer.price) - Number(a.offer.price);
      return String(b.offer.updatedAt || b.offer.createdAt || '').localeCompare(String(a.offer.updatedAt || a.offer.createdAt || ''));
    });
    return list;
  }

  function renderSupplyList() {
    var list = getFilteredSupplyListings();
    var total = getApprovedListings().length;
    var listEl = $('#supplyList');
    if (!listEl) return;
    $('#supplyCount').textContent = '共 ' + list.length + ' 条货源';
    if (!list.length) {
      listEl.innerHTML = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-cube"></use></svg></span>' +
        '<h3>' + (total ? '没有找到符合条件的货源' : '暂无已核验货源') + '</h3>' +
        '<p>' + (total ? '可以换个关键词，或者清空材料、地区、货源类型与质量等级筛选。' : '供应商完成入驻并提交货源挂单、通过人工核验后，才会出现在货源大厅。') + '</p>' +
        (total
          ? '<button class="btn btn-outline btn-sm" type="button" data-action="reset-supply-filters">清空筛选</button>'
          : (isEnterprise() ? '<button class="btn btn-primary btn-sm" type="button" data-action="open-listing-modal"><svg class="icon"><use href="#i-plus"></use></svg>发布第一条货源</button>' : '')) +
        '</div>';
      $('#supplyListEnd').textContent = '';
      return;
    }
    listEl.innerHTML = list.map(supplyCardHtml).join('');
    $('#supplyListEnd').textContent = '已展示全部 ' + list.length + ' 条符合条件的货源 · ' + (storageMode === 'api' ? '当前数据保存在服务端 SQLite' : '当前数据保存在本机浏览器');
  }

  function supplyCardHtml(item) {
    var supplier = item.supplier;
    var offer = item.offer;
    var company = findCompany(supplier.companyId);
    var urgent = offerListingType(offer) === 'urgent';
    var quality = offerQualityInfo(offer);
    var anomaly = listingPriceAnomaly(offer);
    var image = offerImages(offer)[0];
    var imageUrl = offerImageUrl(image);
    var evidence = [];
    if (offer.batchNo) evidence.push(['批次号', offer.batchNo]);
    if (offer.warehouse) evidence.push(['存放仓库', offer.warehouse]);
    if (offer.urgentReason) evidence.push(['急售原因', offer.urgentReason]);
    if (offer.productionDate) evidence.push(['生产日期', fmtDate(offer.productionDate)]);
    if (offer.usageNote) evidence.push(['适用说明 / 限制', offer.usageNote]);
    if (offer.testReport) evidence.push(['质量证明', offer.testReport]);
    var imageHtml = imageUrl
      ? '<a class="supply-thumb" href="' + e(imageUrl) + '" target="_blank" rel="noopener noreferrer"><img src="' + e(imageUrl) + '" alt="' + e(offer.category + ' 实物图片') + '"></a>'
      : '<span class="supply-thumb is-empty">' + e(supplier.short || '货') + '</span>';

    return '<article class="supply-card' + (urgent ? ' is-urgent' : '') + '">' +
      '<div class="supply-card-main">' +
      imageHtml +
      '<div class="supply-card-body">' +
      '<div class="tag-row">' +
      '<span class="tag ' + (urgent ? 'urgent-tag' : 'soft') + '">' + e(offerListingInfo(offer).label) + '</span>' +
      '<span class="tag quality-tag quality-' + e(offerQualityGrade(offer)) + '">质量 ' + e(offerQualityGrade(offer)) + ' · ' + e(quality.label) + '</span>' +
      '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>已核验</span>' +
      (anomaly ? '<span class="status-chip pending">' + (anomaly.level === 'urgent-low' ? '急售低价' : '价格待复核') + '</span>' : '') +
      '</div>' +
      '<div class="supply-title">' +
      '<h3>' + e(offer.category) + (offerSpec(offer) ? ' <small>' + e(offerSpec(offer)) + '</small>' : '') + '</h3>' +
      '<div class="supply-price">' + fmtMoney(offer.price) + '<small>/' + e(CATALOG[offer.category] ? CATALOG[offer.category].unit : '') + '</small></div>' +
      '</div>' +
      '<div class="project-meta-row">' +
      '<span><svg class="icon"><use href="#i-building"></use></svg>' + e(supplier.name) + ' · ' + e(supplier.city) + (supplier.district ? ' · ' + e(supplier.district) : '') + '</span>' +
      (supplier.serviceAreas && supplier.serviceAreas.length ? '<span><svg class="icon"><use href="#i-pin"></use></svg>可服务 ' + e(supplier.serviceAreas.slice(0, 3).join(' / ')) + '</span>' : '') +
      '<span><svg class="icon"><use href="#i-layers"></use></svg>可供 ' + fmtQty(offer.capacity) + ' ' + e(CATALOG[offer.category] ? CATALOG[offer.category].unit : '') + ' / 月</span>' +
      '<span><svg class="icon"><use href="#i-clock"></use></svg>交期 ' + e(offer.leadDays) + ' 天</span>' +
      (company ? '<span><svg class="icon"><use href="#i-shield-check"></use></svg>信用分 ' + company.creditScore + '</span>' : '') +
      (offer.createdByName ? '<span><svg class="icon"><use href="#i-users"></use></svg>发布人 ' + e(offer.createdByName) + '</span>' : '') +
      '</div>' +
      (offer.note ? '<p class="supply-note">' + e(offer.note) + '</p>' : '') +
      '</div>' +
      '</div>' +
      (evidence.length ? '<div class="supply-evidence">' + evidence.map(function (row) {
        return '<div><small>' + e(row[0]) + '</small><strong>' + e(row[1]) + '</strong></div>';
      }).join('') + '</div>' : '') +
      (anomaly ? '<div class="supply-alert"><svg class="icon"><use href="#i-alert"></use></svg><span>' + e(anomaly.message) + (anomaly.source === 'market' ? '（' + e(anomaly.referenceLabel || '参考价') + ' ' + fmtMoney(anomaly.reference) + '）' : '') + '</span></div>' : '') +
      '<div class="supply-card-foot">' +
      '<span class="side-note">平台只提供信息展示；质量、交期与交易由买卖双方线下确认。</span>' +
      (company ? '<button class="text-link" type="button" data-action="open-company" data-company-id="' + e(company.id) + '">查看信用档案 <svg class="icon"><use href="#i-arrow-up-right"></use></svg></button>' : '') +
      '</div>' +
      '</article>';
  }

  function myListingCardHtml(supplier, offer) {
    var review = offerReviewStatus(supplier, offer);
    var reviewLabel = review === 'approved' ? '已上线' : review === 'rejected' ? '已驳回' : '待人工核验';
    var reviewClass = review === 'approved' ? 'success' : review === 'rejected' ? 'danger' : 'pending';
    var unit = CATALOG[offer.category] ? CATALOG[offer.category].unit : '';
    return '<article class="pending-card supply-owner-card">' +
      '<div>' +
      '<div class="tag-row">' +
      '<span class="status-chip ' + reviewClass + '">' + e(reviewLabel) + '</span>' +
      '<span class="tag ' + (offerListingType(offer) === 'urgent' ? 'urgent-tag' : 'soft') + '">' + e(offerListingInfo(offer).label) + '</span>' +
      '<span class="tag quality-tag quality-' + e(offerQualityGrade(offer)) + '">质量 ' + e(offerQualityGrade(offer)) + ' · ' + e(offerQualityInfo(offer).label) + '</span>' +
      '</div>' +
      '<h3>' + e(offer.category) + ' <small>' + e(offerSpec(offer)) + '</small></h3>' +
      '<div class="project-meta">' +
      '<span>' + e(supplier.name) + '</span>' +
      '<span>报价 ' + fmtMoney(offer.price) + '/' + e(unit) + '</span>' +
      '<span>可供 ' + fmtQty(offer.capacity) + ' ' + e(unit) + ' / 月</span>' +
      '<span>交期 ' + e(offer.leadDays) + ' 天</span>' +
      (offer.updatedAt ? '<span>更新 ' + fmtDateTime(offer.updatedAt) + '</span>' : '') +
      '</div>' +
      (review === 'rejected' && offer.reviewNote ? '<div class="wb-item-desc">平台说明：' + e(offer.reviewNote) + '</div>' : '') +
      '</div>' +
      '<div class="pending-actions">' +
      (supplier.verified
        ? '<button class="btn btn-outline btn-sm" type="button" data-action="edit-listing" data-supplier-id="' + e(supplier.id) + '" data-offer-id="' + e(offer.id || '') + '">编辑并重提</button>' +
          '<button class="text-link" type="button" data-action="delete-listing" data-supplier-id="' + e(supplier.id) + '" data-offer-id="' + e(offer.id || '') + '">删除</button>'
        : '<span class="side-note">供应商通过核验后可编辑</span>') +
      '</div>' +
      '</article>';
  }

  function renderMyListings() {
    var section = $('#myListingsSection');
    if (!section) return;
    if (!isEnterprise()) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    var suppliers = store.suppliers.filter(function (supplier) { return supplier.ownerId === currentOwnerId(); });
    var cards = [];
    var verifiedCount = 0;
    suppliers.forEach(function (supplier) {
      if (supplier.verified) verifiedCount += 1;
      (supplier.offers || []).forEach(function (offer) {
        if (offer) cards.push(myListingCardHtml(supplier, offer));
      });
    });
    var box = $('#myListings');
    if (!suppliers.length) {
      box.innerHTML = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-building"></use></svg></span>' +
        '<h3>还没有供应商记录</h3>' +
        '<p>先提交供应商入驻，通过人工核验后再发布货源挂单。</p>' +
        '<button class="btn btn-primary btn-sm" type="button" data-action="open-supplier-modal"><svg class="icon"><use href="#i-plus"></use></svg>去供应商入驻</button>' +
        '</div>';
      return;
    }
    if (!verifiedCount) {
      box.innerHTML = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-clock"></use></svg></span>' +
        '<h3>供应商入驻正在等待核验</h3>' +
        '<p>通过人工核验后才能维护货源挂单。</p>' +
        '</div>';
      return;
    }
    box.innerHTML = cards.length ? cards.join('') : '<p class="wb-empty-line">还没有货源挂单。点击“新增货源”，填写材料、规格、价格与实物图片。</p>';
  }

  function openListingModal(supplierId, offerId) {
    if (!requireEnterpriseForAction(state.view === 'auth' ? 'home' : state.view)) return;
    var suppliers = store.suppliers.filter(function (supplier) {
      return supplier.ownerId === currentOwnerId() && supplier.verified === true;
    });
    if (!suppliers.length) {
      showToast('请先完成供应商入驻并通过人工核验，再发布货源。');
      return;
    }
    var supplier = null;
    var offer = null;
    if (offerId) {
      suppliers.some(function (item) {
        var found = (item.offers || []).find(function (candidate) { return candidate && candidate.id === offerId; });
        if (found) {
          supplier = item;
          offer = found;
          return true;
        }
        return false;
      });
    }
    if (!supplier && supplierId) supplier = suppliers.find(function (item) { return item.id === supplierId; }) || null;
    if (!supplier) supplier = suppliers[0];
    if (!offer && offerId) {
      showToast('没有找到这条货源，可能已经被删除。');
      return;
    }

    var supplierOptions = suppliers.map(function (item) {
      return '<option value="' + e(item.id) + '"' + (supplier && item.id === supplier.id ? ' selected' : '') + '>' + e(item.name) + ' · ' + e(item.city) + '</option>';
    }).join('');
    var categoryOptions = Object.keys(CATALOG).map(function (category) {
      var selected = offer
        ? offer.category === category
        : (supplier && supplier.offers && supplier.offers[0] && supplier.offers[0].category === category);
      return '<option value="' + e(category) + '"' + (selected ? ' selected' : '') + '>' + e(category) + '</option>';
    }).join('');
    var urgentReasonOptions = URGENT_REASONS.map(function (reason) {
      return '<option value="' + e(reason) + '"' + (offer && offer.urgentReason === reason ? ' selected' : '') + '>' + e(reason) + '</option>';
    }).join('');
    var existingImages = offer ? offerImages(offer) : [];
    var existingImage = existingImages[0];
    var existingImageUrl = offerImageUrl(existingImage);
    var existingImageLink = existingImageUrl
      ? '当前图片：<a href="' + e(existingImageUrl) + '" target="_blank" rel="noopener noreferrer">查看</a>。'
      : (existingImage ? '当前图片已保存（离线模式不显示缩略图）。' : '');
    var type = offer ? offerListingType(offer) : 'normal';
    var quality = offer ? offerQualityGrade(offer) : 'B';
    var initialCategory = offer ? offer.category : (supplier && supplier.offers && supplier.offers[0] && supplier.offers[0].category ? supplier.offers[0].category : Object.keys(CATALOG)[0]);
    var initialUnit = unitOfCategory(initialCategory);

    openModal(
      '<div class="modal-head"><span class="mini-kicker">SUPPLY LISTING</span><h2 id="modalTitle">' + (offer ? '编辑货源挂单' : '发布货源挂单') + '</h2>' +
      '<p>只填写可核实的供货信息。新增或修改后需要平台人工核验；同一供应商、同一材料品类和规格只保留一个有效挂单。</p></div>' +
      '<form id="listingForm" novalidate>' +
      '<div class="form-grid">' +
      '<label class="form-field span-2"><span>供应商主体 <em>*</em></span><select id="listingSupplier" required' + (offer ? ' disabled' : '') + '>' + supplierOptions + '</select>' + (offer ? '<small class="helper-text">编辑货源时不能更换供应商主体；如需更换请删除后重新发布。</small>' : '') + '</label>' +
      '<label class="form-field"><span>材料品类 <em>*</em></span><select id="listingCategory" required>' + categoryOptions + '</select></label>' +
      '<label class="form-field"><span>规格型号 <em>*</em></span><input id="listingSpec" type="text" required placeholder="例如：HRB400E 20mm" value="' + e(offer ? offerSpec(offer) : '') + '"></label>' +
      '<label class="form-field"><span>可供数量 / 月 <em>*</em></span><div class="input-with-unit"><input id="listingCapacity" type="number" min="0.01" step="0.01" required value="' + e(offer ? offer.capacity : '') + '"><b id="listingUnit">' + e(initialUnit) + '</b></div></label>' +
      '<label class="form-field"><span>报价（元 / 单位）<em>*</em></span><input id="listingPrice" type="number" min="0.01" step="0.01" required value="' + e(offer ? offer.price : '') + '"></label>' +
      '<label class="form-field"><span>成本价（可选，内部参考）</span><input id="listingCost" type="number" min="0" step="0.01" value="' + e(offer && offer.cost ? offer.cost : '') + '"></label>' +
      '<label class="form-field"><span>预计交期（天）<em>*</em></span><input id="listingDays" type="number" min="0" step="1" required value="' + e(offer ? offer.leadDays : '') + '"></label>' +
      '<label class="form-field"><span>货源类型 <em>*</em></span><select id="listingType" required><option value="normal"' + (type === 'normal' ? ' selected' : '') + '>常规供货</option><option value="urgent"' + (type === 'urgent' ? ' selected' : '') + '>急售 / 急出</option></select></label>' +
      '<label class="form-field"><span>质量等级 <em>*</em></span><select id="listingQuality" required>' + Object.keys(QUALITY_GRADES).map(function (grade) {
        return '<option value="' + e(grade) + '"' + (quality === grade ? ' selected' : '') + '>' + e(grade + ' · ' + QUALITY_GRADES[grade].label) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="form-field span-2"><span>备注</span><input id="listingNote" type="text" placeholder="例如：可分批供货 / 含运输 / 可定尺加工" value="' + e(offer ? offer.note : '') + '"></label>' +
      '<div class="ai-inline-polish span-2"><button class="btn btn-outline btn-sm" type="button" data-action="ai-polish-listing"><svg class="icon"><use href="#i-sparkles"></use></svg>AI 润色描述</button><small>只优化表达，不改变事实；不会自动保存或提交。</small></div>' +
      '</div>' +
      '<div id="listingUrgentFields" class="form-grid urgent-fields"' + (type === 'urgent' ? '' : ' hidden') + '>' +
      '<label class="form-field"><span>急售原因 <em>*</em></span><select id="listingUrgentReason">' + urgentReasonOptions + '</select></label>' +
      '<label class="form-field"><span>批次号 <em>*</em></span><input id="listingBatch" type="text" placeholder="例如：B202612-08" value="' + e(offer ? offer.batchNo : '') + '"></label>' +
      '<label class="form-field"><span>存放仓库 <em>*</em></span><input id="listingWarehouse" type="text" placeholder="例如：杭州临平仓" value="' + e(offer ? offer.warehouse : '') + '"></label>' +
      '<label class="form-field"><span>生产日期（可选）</span><input id="listingProductionDate" type="date" value="' + e(offer ? offer.productionDate : '') + '"></label>' +
      '<label class="form-field span-2"><span>适用说明 / 使用限制 <em>*</em></span><input id="listingUsageNote" type="text" placeholder="例如：仅建议用于非结构部位；使用前需检测确认" value="' + e(offer ? offer.usageNote : '') + '"></label>' +
      '</div>' +
      '<div class="form-grid">' +
      '<label class="form-field span-2"><span>质量证明 / 检测报告说明（可选）</span><input id="listingReport" type="text" placeholder="例如：已上传 JS 检测报告，编号 JS-2026-08" value="' + e(offer ? offer.testReport : '') + '"></label>' +
      '<label class="form-field span-2"><span>实物图片 <em>' + (existingImage ? '可保留' : '*') + '</em></span><input id="listingImage" type="file" accept=".jpg,.jpeg,.png"' + (existingImage ? '' : ' required') + '><small class="helper-text">用于图文一致性核对，仅支持 JPG / JPEG / PNG，单个不超过 10MB。' + existingImageLink + '</small></label>' +
      '</div>' +
      '<div class="modal-note"><svg class="icon"><use href="#i-info"></use></svg><span>在同一供应商、同一材料品类和规格下，只保留一个有效挂单；编辑后需要重新核验。急售必须填写原因、批次、仓库、使用限制并上传实物图片。</span></div>' +
      modalActions('取消', offer ? '保存并重新核验' : '提交人工核验', 'listingSubmitBtn', 'submit') +
      '</form>'
    );

    var form = $('#listingForm');
    var typeSelect = $('#listingType');
    var categorySelect = $('#listingCategory');
    var urgentBox = $('#listingUrgentFields');
    var imageInput = $('#listingImage');
    function syncListingForm() {
      if (typeSelect && urgentBox) urgentBox.hidden = typeSelect.value !== 'urgent';
      if (categorySelect) {
        var unitEl = $('#listingUnit');
        if (unitEl) unitEl.textContent = unitOfCategory(categorySelect.value);
      }
    }
    if (typeSelect) typeSelect.addEventListener('change', syncListingForm);
    if (categorySelect) categorySelect.addEventListener('change', syncListingForm);
    if (imageInput) {
      imageInput.addEventListener('change', function () {
        var file = imageInput.files && imageInput.files[0];
        if (file) {
          var helper = imageInput.parentNode ? imageInput.parentNode.querySelector('.helper-text') : null;
          if (helper) helper.textContent = '已选择：' + file.name + (file.size ? ' · ' + fmtFileSize(file.size) : '') + '。提交后随货源挂单进入核验。';
        }
      });
    }
    syncListingForm();

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (form.dataset.submitting === '1') return;
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      var selectedSupplier = findSupplier($('#listingSupplier').value);
      if (!selectedSupplier || selectedSupplier.ownerId !== currentOwnerId() || !selectedSupplier.verified) {
        showToast('只能使用本企业已核验的供应商发布货源。');
        return;
      }
      var category = categorySelect.value;
      var spec = $('#listingSpec').value.trim();
      var capacity = Number($('#listingCapacity').value);
      var price = Number($('#listingPrice').value);
      var costValue = $('#listingCost').value.trim();
      var cost = costValue === '' ? 0 : Number(costValue);
      var days = Number($('#listingDays').value);
      var listingType = typeSelect.value === 'urgent' ? 'urgent' : 'normal';
      var qualityGrade = $('#listingQuality').value;
      var urgentReason = $('#listingUrgentReason').value;
      var batchNo = $('#listingBatch').value.trim();
      var warehouse = $('#listingWarehouse').value.trim();
      var productionDate = $('#listingProductionDate').value;
      var usageNote = $('#listingUsageNote').value.trim();
      var testReport = $('#listingReport').value.trim();
      var note = $('#listingNote').value.trim();

      if (!category || !CATALOG[category]) { showToast('请选择有效的材料品类。'); return; }
      if (!spec) { showToast('请填写规格型号。'); return; }
      if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(price) || price <= 0) {
        showToast('请填写有效的可供数量与报价。');
        return;
      }
      if (!Number.isFinite(days) || days < 0) { showToast('请填写有效的预计交期。'); return; }
      if (!Number.isFinite(cost) || cost < 0) { showToast('成本价必须大于或等于 0。'); return; }
      if (!QUALITY_GRADES[qualityGrade]) { showToast('请选择有效的质量等级。'); return; }
      if (listingType === 'urgent') {
        if (!urgentReason) { showToast('请选择急售原因。'); return; }
        if (!batchNo) { showToast('请填写急售批次号。'); return; }
        if (!warehouse) { showToast('请填写急售货物存放仓库。'); return; }
        if (!usageNote) { showToast('请填写急售货物的适用说明或使用限制。'); return; }
      }

      var duplicate = (selectedSupplier.offers || []).some(function (item) {
        if (!item) return false;
        if (offer && offer.id && item.id === offer.id) return false;
        if (offerReviewStatus(selectedSupplier, item) === 'rejected') return false;
        return item.category === category && normalizedSpec(offerSpec(item)) === normalizedSpec(spec);
      });
      if (duplicate) {
        showToast('该供应商已有相同材料品类和规格的有效挂单，请编辑原挂单，不要重复发布。');
        return;
      }

      var imageFile = imageInput && imageInput.files ? imageInput.files[0] : null;
      if (imageFile) {
        var imageError = validateImageFile(imageFile);
        if (imageError) { showToast(imageError); return; }
      } else if (!existingImage) {
        showToast('请上传一张实物图片。');
        return;
      }

      var submitButton = form.querySelector('button[type="submit"]');
      form.dataset.submitting = '1';
      if (submitButton) submitButton.disabled = true;
      var nextImages = existingImages.slice();
      try {
        if (imageFile) nextImages = [await persistUploadFile(imageFile)];
      } catch (error) {
        form.dataset.submitting = '';
        if (submitButton) submitButton.disabled = false;
        showToast('图片上传失败：' + (error && error.message ? error.message : '请稍后重试。'));
        return;
      }
      if (submitButton) submitButton.disabled = false;

      var now = new Date().toISOString();
      var nextOffer = {
        id: offer && offer.id ? offer.id : uniqueId('offer'),
        category: category,
        spec: spec,
        listingType: listingType,
        qualityGrade: qualityGrade,
        cost: round(cost, 2),
        price: round(price, 2),
        capacity: round(capacity, 3),
        leadDays: Math.round(days),
        note: note || ('月供 ' + fmtQty(capacity) + ' ' + unitOfCategory(category)),
        images: nextImages,
        batchNo: listingType === 'urgent' ? batchNo : (batchNo || ''),
        warehouse: listingType === 'urgent' ? warehouse : (warehouse || ''),
        urgentReason: listingType === 'urgent' ? urgentReason : '',
        productionDate: productionDate || '',
        usageNote: listingType === 'urgent' ? usageNote : '',
        testReport: testReport,
        createdBy: offer && offer.createdBy ? offer.createdBy : actorStamp().createdBy,
        createdByName: offer && offer.createdByName ? offer.createdByName : actorStamp().createdByName,
        reviewStatus: 'pending',
        reviewNote: '',
        reviewedAt: null,
        source: offer && offer.source ? offer.source : 'listing',
        createdAt: offer && offer.createdAt ? offer.createdAt : now,
        updatedAt: now
      };

      if (offer) {
        var index = (selectedSupplier.offers || []).findIndex(function (item) { return item && item.id === offer.id; });
        if (index < 0) {
          selectedSupplier.offers = selectedSupplier.offers || [];
          selectedSupplier.offers.push(nextOffer);
        } else {
          selectedSupplier.offers[index] = nextOffer;
        }
      } else {
        selectedSupplier.offers = selectedSupplier.offers || [];
        selectedSupplier.offers.push(nextOffer);
      }

      saveStore();
      form.dataset.submitting = '';
      closeModal();
      renderCurrentView();
      showToast(offer ? '货源已保存并重新提交人工核验。' : '货源已提交人工核验，通过后会出现在货源大厅。');
    });
  }

  function unitOfCategory(category) {
    return CATALOG[category] ? CATALOG[category].unit : '';
  }

  function deleteListing(supplierId, offerId) {
    if (!isEnterprise()) {
      showToast('仅企业账号可以删除自己的货源。');
      return;
    }
    var supplier = findSupplier(supplierId);
    if (!supplier || supplier.ownerId !== currentOwnerId()) {
      showToast('只能删除本企业的货源挂单。');
      return;
    }
    if (supplier.verified !== true) {
      showToast('供应商通过核验后才能维护货源挂单。');
      return;
    }
    var offer = (supplier.offers || []).find(function (item) { return item && item.id === offerId; });
    if (!offer) return;
    openConfirm(
      '删除货源挂单',
      '将移除“' + offer.category + ' · ' + offerSpec(offer) + '”的货源记录。删除后不会出现在货源大厅或智能匹配中。',
      '确认删除',
      function () {
        supplier.offers = (supplier.offers || []).filter(function (item) { return !item || item.id !== offerId; });
        store.quotes = store.quotes.filter(function (quote) {
          return !(quote && quote.supplierId === supplier.id && quote.offerId === offerId);
        });
        saveStore();
        renderCurrentView();
        showToast('货源挂单已删除。');
      }
    );
  }

  function resetSupplyFilters() {
    state.supplyFilters = freshSupplyFilters();
    var search = $('#supplySearch');
    if (search) search.value = '';
    renderSupply();
  }

  /* ---------------------------------------------------------
     Quotes (supplier -> project)
     --------------------------------------------------------- */
  function ownVerifiedSuppliers() {
    if (!isEnterprise() || !authSession || !authSession.user) return [];
    return store.suppliers.filter(function (supplier) {
      return supplier.ownerId === currentOwnerId() && supplier.verified === true;
    });
  }

  function quoteSourceForProject(project, material) {
    var best = null;
    ownVerifiedSuppliers().forEach(function (supplier) {
      var offer = bestOfferForMaterial(supplier, material, project);
      if (!offer) return;
      if (!best) {
        best = { supplier: supplier, offer: offer };
        return;
      }
      var quality = offerQualityInfo(offer).score - offerQualityInfo(best.offer).score;
      if (quality > 0 || (quality === 0 && Number(offer.price) < Number(best.offer.price))) {
        best = { supplier: supplier, offer: offer };
      }
    });
    return best;
  }

  function findOwnQuote(projectId, materialId) {
    if (!authSession || !authSession.user) return null;
    return store.quotes.find(function (quote) {
      return quote && quote.ownerId === currentOwnerId() &&
        quote.projectId === projectId && quote.materialId === materialId;
    }) || null;
  }

  function projectQuotesHtml(project) {
    if (!project) return '';
    var canSee = isAdmin() || (authSession && authSession.user && project.ownerId === currentOwnerId());
    if (!canSee) return '';
    var quotes = store.quotes.filter(function (quote) { return quote && quote.projectId === project.id; }).slice().sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
    var body = quotes.length ? quotes.slice(0, 8).map(function (quote) {
      var supplier = findSupplier(quote.supplierId);
      var company = supplier ? findCompany(supplier.companyId) : null;
      var material = project.materials.find(function (item) { return item.id === quote.materialId; });
      var urgent = quote.listingType === 'urgent';
      return '<div class="quote-item">' +
        '<div>' +
        '<strong>' + e(supplier ? supplier.name : '供应商') + ' · ' + e(quote.category || (material ? material.category : '材料')) + '</strong>' +
        '<small>' + e(quote.unit ? fmtMoney(quote.price) + '/' + quote.unit : fmtMoney(quote.price)) + ' · ' + fmtQty(quote.quantity) + ' ' + e(quote.unit || '') + ' · 交期 ' + e(quote.leadDays) + ' 天 · ' + fmtDateTime(quote.updatedAt || quote.createdAt) + '</small>' +
        '<div class="tag-row">' +
        (urgent ? '<span class="tag urgent-tag">急售</span>' : '') +
        (quote.qualityGrade ? '<span class="tag quality-tag quality-' + e(quote.qualityGrade) + '">质量 ' + e(quote.qualityGrade) + '</span>' : '') +
        (quote.createdByName ? '<span class="tag soft">创建人：' + e(quote.createdByName) + '</span>' : '') +
        (company ? '<button class="text-link" type="button" data-action="open-company" data-company-id="' + e(company.id) + '">查看信用档案</button>' : '') +
        '</div>' +
        (quote.note ? '<p class="quote-note">' + e(quote.note) + '</p>' : '') +
        '</div>' +
        '</div>';
    }).join('') : '<p class="side-note">暂无供应商报价。供应商登录后可进入项目详情提交报价。</p>';
    return '<section class="side-card">' +
      '<span class="mini-kicker">SUPPLIER QUOTES</span>' +
      '<h3>收到的报价 <small>' + quotes.length + '</small></h3>' +
      '<div class="quote-list">' + body + '</div>' +
      '<p class="side-note">报价仅作为信息参考；质量、交期与交易由双方线下确认，平台不碰资金。</p>' +
      '</section>';
  }

  function openQuoteModal(projectId, materialId) {
    if (!requireEnterpriseForAction(state.view === 'auth' ? 'home' : state.view)) return;
    var project = findProject(projectId);
    var material = project && project.materials.find(function (item) { return item.id === materialId; });
    if (!project || project.verified !== true || !material) {
      showToast('只能对已核验上线项目的材料提交报价。');
      return;
    }
    if (project.ownerId === currentOwnerId()) {
      showToast('不能对自己的项目提交供应商报价。');
      return;
    }
    var remaining = materialRemaining(material);
    if (remaining <= 0) {
      showToast('这项材料已经匹配完成，无需再报价。');
      return;
    }
    var source = quoteSourceForProject(project, material);
    if (!source) {
      showToast('需要先有本企业已核验供应商、通过人工核验且符合项目风险等级的货源，才能提交报价。');
      return;
    }
    var offer = source.offer;
    var supplier = source.supplier;
    var existing = findOwnQuote(project.id, material.id);
    var maxQuantity = Math.min(remaining, Number(offer.capacity) || remaining);
    var unit = CATALOG[offer.category] ? CATALOG[offer.category].unit : '';

    openModal(
      '<div class="modal-head"><span class="mini-kicker">SUPPLIER QUOTE</span><h2 id="modalTitle">' + (existing ? '更新报价' : '提交报价') + '</h2>' +
      '<p>以本企业已核验的供应商向项目方报价。平台只展示信息和报价，不介入付款与履约。</p></div>' +
      '<div class="offer-summary">' +
      '<div><small>项目</small><strong>' + e(project.name) + '</strong></div>' +
      '<div><small>材料</small><strong>' + e(material.category) + ' · ' + e(offerSpec(offer)) + '</strong></div>' +
      '<div><small>供应商</small><strong>' + e(supplier.name) + '</strong></div>' +
      '<div><small>项目风险</small><strong>' + e(projectRiskLabel(project)) + '</strong></div>' +
      '</div>' +
      '<div class="tag-row" style="margin-bottom:14px">' +
      '<span class="tag ' + (offerListingType(offer) === 'urgent' ? 'urgent-tag' : 'soft') + '">' + e(offerListingInfo(offer).label) + '</span>' +
      '<span class="tag quality-tag quality-' + e(offerQualityGrade(offer)) + '">质量 ' + e(offerQualityGrade(offer)) + ' · ' + e(offerQualityInfo(offer).label) + '</span>' +
      (offer.urgentReason ? '<span class="tag soft">急售原因：' + e(offer.urgentReason) + '</span>' : '') +
      '</div>' +
      '<form id="quoteForm" novalidate>' +
      '<div class="form-grid">' +
      '<label class="form-field"><span>报价数量 <em>*</em></span><input id="quoteQuantity" type="number" min="0.01" max="' + maxQuantity + '" step="0.01" required value="' + e(existing ? existing.quantity : maxQuantity) + '"><small class="helper-text">项目还差 ' + fmtQty(remaining) + ' ' + e(unit) + '，货源月供 ' + fmtQty(offer.capacity) + ' ' + e(unit) + '</small></label>' +
      '<label class="form-field"><span>报价单价（元 / ' + e(unit) + '）<em>*</em></span><input id="quotePrice" type="number" min="0.01" step="0.01" required value="' + e(existing ? existing.price : offer.price) + '"></label>' +
      '<label class="form-field"><span>预计交期（天）<em>*</em></span><input id="quoteDays" type="number" min="0" step="1" required value="' + e(existing ? existing.leadDays : offer.leadDays) + '"></label>' +
      '<label class="form-field"><span>备注</span><input id="quoteNote" type="text" placeholder="可选，例如分批交货、含运费" value="' + e(existing ? existing.note : '') + '"></label>' +
      '</div>' +
      '<div class="modal-note"><svg class="icon"><use href="#i-info"></use></svg><span>报价提交后会出现在项目方的“收到的报价”中；平台不设支付担保，质量、交期与交易由双方线下确认。</span></div>' +
      modalActions('取消', existing ? '更新报价' : '提交报价', 'quoteSubmitBtn', 'submit') +
      '</form>'
    );

    var form = $('#quoteForm');
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      var quantity = Number($('#quoteQuantity').value);
      var price = Number($('#quotePrice').value);
      var days = Number($('#quoteDays').value);
      if (!Number.isFinite(quantity) || quantity <= 0) { showToast('请输入大于 0 的报价数量。'); return; }
      if (quantity > remaining + 0.0001) { showToast('报价数量不能超过项目当前还差数量。'); return; }
      if (!Number.isFinite(price) || price <= 0) { showToast('请输入有效的报价单价。'); return; }
      if (!Number.isFinite(days) || days < 0) { showToast('请输入有效的预计交期。'); return; }
      var now = new Date().toISOString();
      var nextQuote = {
        id: existing && existing.id ? existing.id : uniqueId('quote'),
        projectId: project.id,
        materialId: material.id,
        supplierId: supplier.id,
        offerId: offer.id,
        ownerId: currentOwnerId(),
        createdBy: existing && existing.createdBy ? existing.createdBy : actorStamp().createdBy,
        createdByName: existing && existing.createdByName ? existing.createdByName : actorStamp().createdByName,
        category: offer.category,
        spec: offerSpec(offer),
        unit: unit,
        listingType: offerListingType(offer),
        qualityGrade: offerQualityGrade(offer),
        price: round(price, 2),
        quantity: round(quantity, 3),
        leadDays: Math.round(days),
        note: $('#quoteNote').value.trim(),
        status: '已报价',
        createdAt: existing && existing.createdAt ? existing.createdAt : now,
        updatedAt: now
      };
      if (existing) {
        var index = store.quotes.findIndex(function (quote) { return quote && quote.id === existing.id; });
        if (index >= 0) store.quotes[index] = nextQuote;
        else store.quotes.push(nextQuote);
      } else {
        store.quotes.push(nextQuote);
      }
      saveStore();
      closeModal();
      renderCurrentView();
      showToast(existing ? '报价已更新。' : '报价已提交，项目方可在项目详情中查看。');
    });
  }

  /* ---------------------------------------------------------
     Smart match
     --------------------------------------------------------- */
  function matchChannelNoticeHtml(project) {
    if (projectProcurementType(project) === 'urgent') {
      return '<p class="form-note risk-note low"><svg class="icon"><use href="#i-alert"></use></svg>当前为急售采购单：只匹配已核验的急售货源，不匹配普通新货；急售原因、锈蚀与质保情况请自行现场核验。</p>';
    }
    return '<p class="form-note"><svg class="icon"><use href="#i-info"></use></svg>当前为普通采购单：只匹配常规货源，急售 / 次品 / 尾货不会进入本单匹配结果。</p>';
  }

  function matchRiskNoticeHtml(project) {
    var risk = projectRisk(project);
    if (risk === 'high') {
      return '<p class="form-note risk-note high"><svg class="icon"><use href="#i-shield-check"></use></svg>当前项目为高安全等级，已自动屏蔽急售与经济型货源，只展示高品质常规供货。</p>';
    }
    if (risk === 'low') {
      return '<p class="form-note risk-note low"><svg class="icon"><use href="#i-info"></use></svg>当前项目为自建 / 小型工程，可查看急售与经济型货源，请自行核验质量。</p>';
    }
    return '<p class="form-note risk-note medium"><svg class="icon"><use href="#i-info"></use></svg>当前项目为常规质量要求；急售货源会标记原因与质量等级。</p>';
  }

  function renderMatch() {
    normalizeMatchSelection();
    var eligible = getMatchableProjects();
    var project = eligible.find(function (p) { return p.id === state.match.projectId; }) || null;
    var material = project ? project.materials.find(function (m) { return m.id === state.match.materialId; }) || null : null;

    $('#matchHeadChips').innerHTML = '<span><b>5</b> 个评分维度</span><span><b>25%</b> 报价权重</span><span><b>0</b> 交易资金</span><em>规则评分</em>';

    if (!project || !material) {
      $('#matchControls').innerHTML = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-target"></use></svg></span>' +
        '<h3>暂时没有可匹配的材料缺口</h3>' +
        '<p>所有已上线项目的材料需求都已完成，或者还没有项目通过核验。你可以发布一个新项目，等待人工核验后再来匹配。</p>' +
        '<button class="btn btn-primary btn-sm" type="button" data-nav="publish">发布项目需求</button>' +
        '</div>';
      $('#matchResults').innerHTML = '';
      $('#matchSide').innerHTML = matchRulesHtml();
      return;
    }

    var matches = getMatches(project, material);
    $('#matchControls').innerHTML = matchControlsHtml(project, material);
    $('#matchResults').innerHTML = matchResultsHtml(project, material, matches);
    $('#matchSide').innerHTML = matchRulesHtml() + matchContextHtml(project, material, matches);
  }

  function matchControlsHtml(project, material) {
    var eligible = getMatchableProjects();
    var remainingMaterials = project.materials.filter(function (m) { return materialRemaining(m) > 0; });
    var materialOptions = remainingMaterials.map(function (m) {
      return '<option value="' + e(m.id) + '"' + (m.id === material.id ? ' selected' : '') + '>' + e(m.category) + (m.spec ? ' · ' + e(m.spec) : '') + '（还差 ' + fmtQty(materialRemaining(m)) + ' ' + e(m.unit) + '）</option>';
    }).join('');
    var projectOptions = eligible.map(function (p) {
      return '<option value="' + e(p.id) + '"' + (p.id === project.id ? ' selected' : '') + '>' + e(projectProcurementLabel(p)) + ' · ' + e(p.name) + ' · ' + e(p.city) + '</option>';
    }).join('');

    return '<section class="match-controls-card">' +
      '<h2>选择项目与材料</h2>' +
      '<div class="match-control-row">' +
      '<label class="form-field"><span>项目</span><select id="matchProjectSelect" required>' + projectOptions + '</select></label>' +
      '<label class="form-field"><span>材料需求</span><select id="matchMaterialSelect" required>' + materialOptions + '</select></label>' +
      '</div>' +
      '<div class="match-control-summary">' +
      '<span>当前缺口 <strong>' + fmtQty(materialRemaining(material)) + ' ' + e(material.unit) + '</strong></span>' +
      '<span>目标单价 <strong>' + (Number(material.targetPrice) > 0 ? fmtMoney(material.targetPrice) + '/' + e(material.unit) : '未设置') + '</strong></span>' +
      '<span>报价截止 <strong>' + fmtDate(project.deadline) + '</strong></span>' +
      '<span>剩余材料 <strong>' + projectRemainingCount(project) + ' 项</strong></span>' +
      '<span>工程风险 <strong>' + e(RISK_LEVELS[projectRisk(project)] ? RISK_LEVELS[projectRisk(project)].label : '一般房建 / 市政工程') + '</strong></span>' +
      '<span>采购通道 <strong>' + e(projectProcurementLabel(project)) + '</strong></span>' +
      '</div>' +
      matchChannelNoticeHtml(project) +
      matchRiskNoticeHtml(project) +
      '<p class="form-note"><svg class="icon"><use href="#i-info"></use></svg>切换项目或材料后，结果会自动重新计算。</p>' +
      '</section>';
  }

  function renderMatchLegend() {
    return '';
  }

  function matchResultsHtml(project, material, matches) {
    var remaining = materialRemaining(material);
    var header = '<div class="match-results-head">' +
      '<div><h2>' + e(material.category) + ' · 供应商匹配</h2><p>为「' + e(project.name) + '」的 ' + e(material.category) + ' 缺口 ' + fmtQty(remaining) + ' ' + e(material.unit) + ' 排序，共找到 ' + matches.length + ' 家可供供应商。</p></div>' +
      projectProcurementTag(project) +
      '<span class="status-chip neutral">' + matches.length + ' 家可选</span>' +
      '</div>';

    if (!matches.length) {
      var urgentChannel = projectProcurementType(project) === 'urgent';
      return header + '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-truck"></use></svg></span>' +
        '<h3>' + (urgentChannel ? '急售区暂无可供这款材料的已核验货源' : '暂未找到能供这款材料的常规供应商') + '</h3>' +
        '<p>' + (urgentChannel ? '可以到急售区查看其他在售货源，或通知卖家发布该品类急售信息。' : '可以换一种材料；如果这是新品类，后续版本会开放供应商入驻来补充供给。') + '</p>' +
        '<button class="btn btn-outline btn-sm" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">返回项目详情</button>' +
        (urgentChannel ? ' <button class="btn btn-outline btn-sm" type="button" data-action="open-jishou">打开急售区</button>' : '') +
        '</div>';
    }

    return header + matches.map(function (match, index) {
      return supplierResultHtml(project, material, match, index);
    }).join('');
  }

  function supplierResultHtml(project, material, match, index) {
    var supplier = match.supplier;
    var company = findCompany(supplier.companyId);
    var warnings = company ? chamberCounts(company).warnings : 0;
    var creditLink = company ? '<button class="text-link" type="button" data-action="open-company" data-company-id="' + e(company.id) + '">查看信用档案 <svg class="icon"><use href="#i-arrow-up-right"></use></svg></button>' : '';
    var creditText = company ? '信用分 ' + company.creditScore : '暂无信用档案';
    var canSeeMargin = isAdmin() || (isEnterpriseActive() && authSession && authSession.user && supplier.ownerId === currentOwnerId());
    var anomaly = listingPriceAnomaly(match.offer);
    var urgent = match.listingType === 'urgent';
    var qualityLabel = match.quality && match.quality.label ? match.quality.label : '合格';
    return '<article class="supplier-result' + (index === 0 ? ' is-best' : '') + '">' +
      '<div class="supplier-result-head">' +
      '<div class="supplier-result-identity">' +
      '<span class="supplier-logo">' + e(supplier.short) + '</span>' +
      '<div>' +
      '<div class="tag-row">' +
      (index === 0 ? '<span class="tag hot">优先推荐</span>' : '') +
      '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>资质已核验</span>' +
      (urgent ? '<span class="tag urgent-tag">急售</span>' : '') +
      '<span class="tag quality-tag quality-' + e(match.qualityGrade) + '">质量 ' + e(match.qualityGrade) + ' · ' + e(qualityLabel) + '</span>' +
      (anomaly && anomaly.level !== 'urgent-low' ? '<span class="status-chip pending">价格待复核</span>' : '') +
      (warnings > 0 ? '<span class="status-chip pending">' + warnings + ' 条商会通报</span>' : '') +
      '</div>' +
      '<h3>' + e(supplier.name) + '</h3>' +
      '<div class="result-meta">' +
      '<span><svg class="icon"><use href="#i-pin"></use></svg>' + e(supplier.city) + '</span>' +
      '<span>' + creditText + '</span>' +
      creditLink +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="result-score"><div class="score-ring light" style="--score:' + match.score + '"><div><strong>' + match.score + '</strong><span>匹配度</span></div></div></div>' +
      '</div>' +
      '<div class="supplier-result-body">' +
      '<div class="breakdown-grid">' +
      metricCellHtml('规模适配', match.scaleScore) +
      metricCellHtml('就近供应', match.distanceScore) +
      metricCellHtml('报价竞争力', match.priceScore) +
      metricCellHtml('质量等级', match.qualityScore) +
      metricCellHtml('资质达标', match.qualificationScore) +
      '</div>' +
      '<div class="result-facts">' +
      '<div class="fact"><small>可供数量 / 月</small><strong>' + fmtQty(match.capacity) + ' ' + e(material.unit) + '</strong></div>' +
      '<div class="fact"><small>预计交期</small><strong>' + e(match.offer.leadDays) + ' 天</strong></div>' +
      '<div class="fact"><small>运距与运费估算</small><strong>' + match.distance + ' km · ' + fmtMoney(match.freight) + '/' + e(material.unit) + '</strong></div>' +
      '<div class="fact"><small>供应商报价</small><strong>' + fmtMoney(match.offer.price) + '/' + e(material.unit) + '</strong></div>' +
      '<div class="fact"><small>到厂参考价</small><strong>' + fmtMoney(match.delivered) + '/' + e(material.unit) + '</strong></div>' +
      (urgent ? '<div class="fact"><small>急售说明</small><strong>' + e(match.offer.urgentReason || '未填写') + (match.offer.batchNo ? ' · 批次 ' + e(match.offer.batchNo) : '') + '</strong></div>' : '') +
      (canSeeMargin && Number(match.offer.cost) > 0 ? '<div class="fact"><small>预估单件毛利</small><strong>' + fmtMoney(match.profit) + '/' + e(material.unit) + ' · ' + match.margin + '%</strong></div>' : '') +
      '</div>' +
      '</div>' +
      '<div class="result-footer">' +
      '<div class="result-reasons">' + match.reasons.map(function (reason) { return '<span>' + e(reason) + '</span>'; }).join('') + '</div>' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="open-offer" data-enterprise-only data-project-id="' + e(project.id) + '" data-material-id="' + e(material.id) + '" data-supplier-id="' + e(supplier.id) + '" data-offer-id="' + e(match.offer.id || '') + '">锁定供货 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</div>' +
      '</article>';
  }

  function metricCellHtml(label, value) {
    var pct = clamp(Math.round(value), 0, 100);
    return '<div class="metric"><div class="metric-top"><span>' + e(label) + '</span><strong>' + pct + '</strong></div><div class="progress"><span style="--value:' + pct + '%;width:' + pct + '%"></span></div></div>';
  }

  function matchRulesHtml() {
    return '<section class="side-card">' +
      '<span class="mini-kicker">评分规则</span>' +
      '<h3>先算合不合适，再展示排序。</h3>' +
      '<ul class="rule-list">' +
      '<li><span>供应规模适配</span><strong>25%</strong></li>' +
      '<li><span>地区运距估算</span><strong>15%</strong></li>' +
      '<li><span>报价竞争力</span><strong>25%</strong></li>' +
      '<li><span>质量等级</span><strong>15%</strong></li>' +
      '<li><span>资质达标程度</span><strong>20%</strong></li>' +
      '</ul>' +
      '<p class="side-note">评分由本地规则计算，只用于排序展示；最终是否合作，由项目方与供应商自主判断。</p>' +
      '</section>';
  }

  function matchContextHtml(project, material, matches) {
    return '<section class="side-card">' +
      '<span class="mini-kicker">当前匹配</span>' +
      '<h3>' + e(material.category) + ' · ' + fmtQty(materialRemaining(material)) + ' ' + e(material.unit) + '</h3>' +
      '<div class="match-context">' +
      '<div class="match-context-row">目标项目<strong>' + e(project.name) + '</strong></div>' +
      '<div class="match-context-row">报价截止<strong>' + fmtDate(project.deadline) + '</strong></div>' +
      '<div class="match-context-row">候选供应商<strong>' + matches.length + ' 家</strong></div>' +
      '</div>' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看项目详情 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</section>';
  }

  /* ---------------------------------------------------------
     Credit center
     --------------------------------------------------------- */
  function ensureSelectedCompany() {
    var list = getFilteredCompanies();
    var verifiedCompanies = getVerifiedCompanies();
    var changed = false;
    if (!verifiedCompanies.length) {
      state.selectedCompanyId = null;
      return false;
    }
    if (!state.selectedCompanyId || !findCompany(state.selectedCompanyId)) {
      state.selectedCompanyId = list[0] ? list[0].id : verifiedCompanies[0].id;
      changed = true;
    } else if (list.length && !list.some(function (c) { return c.id === state.selectedCompanyId; })) {
      state.selectedCompanyId = list[0].id;
      changed = true;
    }
    if (changed) state.chamberFilter = 'all';
    return changed;
  }

  function renderCredit() {
    ensureSelectedCompany();
    var search = $('#creditSearch');
    if (search) search.value = state.creditSearch || '';
    renderCreditDirectory();
    var company = findCompany(state.selectedCompanyId);
    if (company) renderCreditMain(company);
    else renderCreditEmpty();
    renderCreditSide(company);
    renderBlacklist();
  }

  function renderCreditEmpty() {
    var profile = $('#credit-profile');
    if (profile) {
      profile.innerHTML = '<section class="company-card"><div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-building"></use></svg></span>' +
        '<h3>暂无企业信用档案</h3>' +
        '<p>供应商入驻并通过人工核验后，对应企业档案会出现在这里。</p>' +
        '</div></section>';
    }
    var chamber = $('#chamber-credit');
    if (chamber) {
      chamber.innerHTML = '<section class="chamber-card"><div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-bank"></use></svg></span>' +
        '<h3>暂无商会信用记录</h3>' +
        '<p>管理员归档属地商会公开信息后，记录会显示在这里。</p>' +
        '</div></section>';
    }
    var report = $('#report-flow');
    if (report) {
      report.innerHTML = '<section class="report-card"><div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-flag"></use></svg></span>' +
        '<h3>暂无可举报企业</h3>' +
        '<p>企业信用档案建立后，可以在这里提交举报或更新线索。</p>' +
        '</div></section>';
    }
  }

  function renderCreditDirectory() {
    var list = getFilteredCompanies();
    var visible = Math.min(list.length, Math.max(12, Number(state.creditVisibleCount) || 12));
    var shown = list.slice(0, visible);
    var count = $('#creditCompanyCount');
    if (count) {
      var countText = state.creditSearch
        ? '找到 ' + list.length + ' 家匹配企业'
        : '共 ' + getVerifiedCompanies().length + ' 家已核验企业 · 点击卡片切换档案';
      if (list.length > shown.length) countText += ' · 已显示 ' + shown.length + ' 家';
      count.textContent = countText;
    }
    var grid = $('#creditCompanyGrid');
    var more = $('#creditDirectoryMore');
    if (!grid) return;

    if (!list.length) {
      var hasCompanies = getVerifiedCompanies().length > 0;
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-search"></use></svg></span>' +
        '<h3>' + (hasCompanies ? '没有找到匹配企业' : '暂无企业信用档案') + '</h3>' +
        '<p>' + (hasCompanies ? '可以尝试输入企业名称、城市或企业类型。' : '供应商入驻并通过人工核验后，企业信用档案会显示在这里。') + '</p>' +
        (hasCompanies ? '<button class="btn btn-outline btn-sm" type="button" data-action="clear-credit-search">清空搜索</button>' : '') +
        '</div>';
      if (more) more.innerHTML = '';
      return;
    }

    grid.innerHTML = shown.map(function (company) {
      var counts = chamberCounts(company);
      var tags = '<span>已核验</span>';
      if (counts.honors > 0) tags += '<span>荣誉 ' + counts.honors + '</span>';
      if (counts.warnings > 0) tags += '<span>通报 ' + counts.warnings + '</span>';
      if (!counts.total) tags += '<span>暂无商会记录</span>';
      return '<button class="directory-card' + (company.id === state.selectedCompanyId ? ' is-active' : '') + '" type="button" data-action="select-company" data-company-id="' + e(company.id) + '">' +
        '<div class="directory-card-top">' +
        '<span class="directory-avatar">' + e(company.short) + '</span>' +
        '<div><strong>' + e(company.name) + '</strong><small>' + e(company.city) + ' · ' + e(company.type) + '</small></div>' +
        '<span class="directory-score">' + company.creditScore + '<small>信用分</small></span>' +
        '</div>' +
        '<div class="directory-tags">' + tags + '</div>' +
        '</button>';
    }).join('');

    if (more) {
      if (shown.length < list.length) {
        more.innerHTML = '<button class="btn btn-outline btn-sm" type="button" data-action="load-more-companies">显示更多企业（还有 ' + (list.length - shown.length) + ' 家）</button>';
      } else if (list.length > 12) {
        more.innerHTML = '<span class="mini-kicker">已显示全部 ' + list.length + ' 家匹配企业</span>';
      } else {
        more.innerHTML = '';
      }
    }
  }

  function renderCreditMain(company) {
    $('#credit-profile').innerHTML = creditProfileHtml(company);
    renderCreditChamber(company);
    renderCreditReport(company);
  }

  function creditProfileHtml(company) {
    var counts = chamberCounts(company);
    var badges = (company.certificates || []).slice(0, 3).map(function (cert) {
      return '<span class="status-chip success"><svg class="icon"><use href="#i-check"></use></svg>' + e(cert) + '</span>';
    }).join('');
    if (counts.total) {
      badges += '<span class="status-chip neutral"><svg class="icon"><use href="#i-award"></use></svg>商会信用已归档</span>';
    } else {
      badges += '<span class="status-chip neutral">暂无商会公开记录</span>';
    }
    var supplier = store.suppliers.find(function (item) { return item && item.companyId === company.id; });
    if (supplier) {
      var approvedOfferCount = (supplier.offers || []).filter(function (offer) {
        return offer && offerReviewStatus(supplier, offer) === 'approved';
      }).length;
      badges += '<span class="status-chip neutral"><svg class="icon"><use href="#i-check"></use></svg>平台已核验货源 ' + approvedOfferCount + ' 条</span>';
    }

    var metrics = [
      ['资质合规', company.metrics.qualification],
      ['履约记录', company.metrics.performance],
      ['商会评价', company.metrics.chamber],
      ['档案完整度', company.metrics.completeness]
    ].map(function (item) {
      return '<div class="metric"><div class="metric-top"><span>' + item[0] + '</span><strong>' + item[1] + '</strong></div><div class="progress"><span style="--value:' + item[1] + '%;width:' + item[1] + '%"></span></div></div>';
    }).join('');

    return '<section class="company-card">' +
      '<div class="company-top">' +
      '<div class="company-identity">' +
      '<span class="company-avatar">' + e(company.short) + '</span>' +
      '<div>' +
      '<div class="company-name-row"><h2>' + e(company.name) + '</h2><span class="demo-pill">已核验企业</span></div>' +
      '<p class="company-meta"><svg class="icon"><use href="#i-pin"></use></svg>' + e(company.province) + ' ' + e(company.city) + ' · ' + e(company.type) + ' · 入驻 ' + e(company.joinedAt) + '</p>' +
      ((company.address || company.licenseNo) ? '<p class="company-meta"><svg class="icon"><use href="#i-building"></use></svg>' + e(company.address || '经营地址未填写') + (company.district ? ' · ' + e(company.district) : '') + (company.licenseNo ? ' · 执照 ' + e(company.licenseNo) : '') + '</p>' : '') +
      '<div class="badge-row">' + badges + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="credit-score">' +
      '<div class="ring" style="--score:' + company.creditScore + '"><div><strong>' + company.creditScore + '</strong><span>信用分</span></div></div>' +
      '<span class="grade">' + e(creditGrade(company.creditScore)) + '</span>' +
      '</div>' +
      '</div>' +
      '<div class="company-metrics">' + metrics + '</div>' +
      '<div class="company-note"><svg class="icon"><use href="#i-info"></use></svg><span>档案编号 ' + e(company.creditNo) + ' · 信用分仅反映平台已核验的信息完整度与公开记录，不构成交易担保。信息以平台核验结果与公开记录为准。</span></div>' +
      '</section>';
  }

  function renderCreditChamber(company) {
    var records = sortedRecords(company);
    var counts = chamberCounts(company);
    var activeFilter = state.chamberFilter;
    var honorRecords = records.filter(function (r) { return r.type === 'honor'; });
    var warningRecords = records.filter(function (r) { return r.type === 'warning'; });
    var filterButtons = [
      ['all', '全部'],
      ['honor', '荣誉评比'],
      ['warning', '违规通报']
    ].map(function (item) {
      return '<button class="chamber-filter-btn' + (activeFilter === item[0] ? ' is-active' : '') + '" type="button" data-action="filter-chamber" data-filter="' + item[0] + '">' + item[1] + '</button>';
    }).join('');

    var content = '';
    if (!records.length) {
      content = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-bank"></use></svg></span>' +
        '<h3>该企业暂无商会公开记录</h3>' +
        '<p>没有查到属地商会公开的荣誉评比或违规通报。未查到不等于没有记录，正式版会持续接入更多公开来源。</p>' +
        '</div>';
    } else {
      var showHonor = activeFilter === 'all' || activeFilter === 'honor';
      var showWarning = activeFilter === 'all' || activeFilter === 'warning';
      var columns = '';
      if (showHonor) columns += recordColumnHtml('honor', '获评与表彰', honorRecords, company);
      if (showWarning) columns += recordColumnHtml('warning', '违规与通报', warningRecords, company);
      content = '<div class="chamber-columns' + (showHonor && showWarning ? '' : ' single') + '">' + columns + '</div>';
    }

    $('#chamber-credit').innerHTML = '<section class="chamber-card">' +
      '<div class="chamber-head">' +
      '<div><span class="mini-kicker">商会信用</span><h3>荣誉与违规通报</h3><p>只归集商会、协会、监管部门等公开渠道的信息，保留来源、发布日期与公示期。</p></div>' +
      '<div class="chamber-filter" role="group" aria-label="筛选记录类型">' + filterButtons + '</div>' +
      '</div>' +
      content +
      '<div class="chamber-foot"><svg class="icon"><use href="#i-info"></use></svg><span>记录保留原始公告链接与更新时间，不提供付费删除或修改公开记录。当前共有 ' + counts.total + ' 条记录。</span></div>' +
      '</section>';
  }

  function recordColumnHtml(type, label, records, company) {
    var items = records.length ? records.map(function (record) {
      var statusCls = statusClass(record.status);
      return '<article class="record-item ' + type + '">' +
        '<span class="record-icon"><svg class="icon"><use href="#' + recordIcon(type) + '"></use></svg></span>' +
        '<div class="record-body">' +
        '<small>' + e(recordTypeLabel(type)) + ' · ' + fmtDate(record.date) + '</small>' +
        '<strong>' + e(record.title) + '</strong>' +
        '<span class="record-source">来源：' + e(record.source) + (record.validUntil ? ' · 公示期至 ' + fmtDate(record.validUntil) : '') + '</span>' +
        '<div class="record-tags"><span class="record-status ' + statusCls + '">' + e(record.status) + '</span>' +
        '<button class="record-link" type="button" data-action="open-record" data-company-id="' + e(company.id) + '" data-record-id="' + e(record.id) + '"><svg class="icon"><use href="#i-link"></use></svg>来源可追溯</button></div>' +
        '</div>' +
        '</article>';
    }).join('') : '<p class="record-empty">暂无' + (type === 'honor' ? '荣誉评比' : '违规通报') + '记录。</p>';

    return '<div class="record-column" data-column="' + type + '">' +
      '<h4>' + label + ' <span>' + records.length + '</span></h4>' +
      '<div class="record-list">' + items + '</div>' +
      '</div>';
  }

  function renderCreditReport(company) {
    var visibleSubmissions = isAdmin()
      ? store.creditSubmissions
      : ((isEnterprise() || isIndividual()) ? store.creditSubmissions.filter(function (s) { return s.ownerId === currentOwnerId(); }) : []);
    var pending = visibleSubmissions.filter(function (s) { return s.status === '待核验'; }).length;
    var submissions = visibleSubmissions.slice().sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    }).slice(0, 4);

    var submissionHtml = submissions.length ? '<div class="deal-list">' + submissions.map(function (submission) {
      var target = findCompany(submission.companyId);
      var kindLabel = submission.kind === 'update' ? '信息更新' : '举报线索';
      return '<div class="deal-item"><div><strong>' + e(target ? target.name : '未知企业') + '</strong><small>' + e(kindLabel) + ' · ' + e(submission.type) + ' · ' + fmtDateTime(submission.createdAt) + '</small></div><span>' + e(submission.status) + '</span></div>';
    }).join('') + '</div>' : '<p class="side-note">还没有提交过线索或更新申请。</p>';

    $('#report-flow').innerHTML = '<section class="report-card">' +
      '<div class="report-head">' +
      '<div><span class="mini-kicker">举报与核验</span><h3>举报 — 核验 — 公示</h3><p>登录企业账号后可以提交违规线索，平台人工核验属实后按规则公示并处理。</p></div>' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="open-report" data-company-id="' + e(company.id) + '"><svg class="icon"><use href="#i-flag"></use></svg>发起举报</button>' +
      '</div>' +
      '<div class="report-steps">' +
      '<div class="report-step"><span>01</span><strong>提交线索</strong><p>填写对方企业、问题类型与证据材料。</p></div>' +
      '<div class="report-step"><span>02</span><strong>人工核验</strong><p>平台核对证据、通知当事方限期说明。</p></div>' +
      '<div class="report-step"><span>03</span><strong>结果公示</strong><p>属实的按规则公示；严重违规列入黑名单。</p></div>' +
      '</div>' +
      '<div class="report-submissions"><span class="mini-kicker">我的提交</span><h4>' + (pending ? pending + ' 条线索待人工核验' : '暂无待核验线索') + '</h4>' + submissionHtml + '</div>' +
      '</section>';
  }

  function renderCreditSide(company) {
    var warnings = company ? sortedRecords(company).filter(function (r) { return r.type === 'warning'; }) : [];
    var aiHtml = '';
    if (!company) {
      aiHtml = '<div class="risk-item ok"><svg class="icon"><use href="#i-check-circle"></use></svg><span>暂无企业信用数据。</span></div>';
    } else {
      if (warnings.length) {
        aiHtml += '<div class="risk-item warning"><svg class="icon"><use href="#i-alert"></use></svg><span>发现 ' + warnings.length + ' 条商会通报记录，最新状态为「' + e(warnings[0].status) + '」。建议合作前进一步核验原始公告。</span></div>';
      } else {
        aiHtml += '<div class="risk-item ok"><svg class="icon"><use href="#i-check-circle"></use></svg><span>未发现商会公开违规记录。</span></div>';
      }
      if (company.verified) {
        aiHtml += '<div class="risk-item ok"><svg class="icon"><use href="#i-check-circle"></use></svg><span>营业执照、资质材料已人工核验。</span></div>';
      }
    }

    $('#creditSide').innerHTML =
      '<section class="side-card">' +
      '<span class="mini-kicker">档案来源</span>' +
      '<h3>信用信息从哪里来</h3>' +
      '<ul class="source-list">' +
      '<li><span><svg class="icon"><use href="#i-bank"></use></svg></span><div><strong>属地商会公开信息</strong><small>荣誉评比、违规通报、公示期</small></div></li>' +
      '<li><span><svg class="icon"><use href="#i-file-check"></use></svg></span><div><strong>平台人工核验</strong><small>营业执照、资质证书、历史履约</small></div></li>' +
      '<li><span><svg class="icon"><use href="#i-users"></use></svg></span><div><strong>企业自主申报</strong><small>补充材料，经核验后入库</small></div></li>' +
      '<li><span><svg class="icon"><use href="#i-flag"></use></svg></span><div><strong>用户举报核验</strong><small>证据核验后按规则公示</small></div></li>' +
      '</ul>' +
      '</section>' +
      '<section class="side-card ai-side">' +
      '<div class="side-head"><span class="ai-side-icon"><svg class="icon"><use href="#i-sparkles"></use></svg></span><strong>AI 风险初筛</strong><span class="demo-pill">辅助</span></div>' +
      aiHtml +
      '<p class="side-note">AI 只做线索提示，最终以人工核验与原始公示为准。</p>' +
      '</section>' +
      '<section class="side-card cta-side">' +
      '<span class="mini-kicker">档案更新</span>' +
      '<h3>企业可以申请补充或更正信息</h3>' +
      '<p>提交新的资质、荣誉或更正材料，平台核验后更新信用档案。</p>' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="open-credit-update" data-company-id="' + e(company ? company.id : '') + '">申请更新 <svg class="icon"><use href="#i-arrow"></use></svg></button>' +
      '</section>';
  }

  function renderBlacklist() {
    var rows = store.blacklist.map(function (item) {
      return '<tr><td><strong>' + e(item.companyName) + '</strong><span>' + e(item.province) + ' · ' + e(item.city) + '</span></td><td>' + e(item.type) + '</td><td>' + e(item.basis) + '</td><td>' + fmtDate(item.publishedAt) + '</td><td><span class="record-status ' + statusClass(item.status) + '">' + e(item.status) + '</span></td></tr>';
    }).join('');

    $('#blacklist').innerHTML = '<section class="blacklist-card">' +
      '<div class="blacklist-head">' +
      '<div><span class="mini-kicker">BLACKLIST</span><h3>黑名单公示</h3><p>举报核验属实且达到处理标准的，列入黑名单并向全平台公示。</p></div>' +
      '<span class="status-chip danger"><svg class="icon"><use href="#i-alert"></use></svg>平台公示</span>' +
      '</div>' +
      '<div class="table-wrap"><table><thead><tr><th>企业</th><th>违规类型</th><th>核验依据</th><th>公示时间</th><th>状态</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5">暂无公示记录。</td></tr>') +
      '</tbody></table></div>' +
      '<div class="blacklist-foot"><svg class="icon"><use href="#i-info"></use></svg><span>黑名单信息仅用于风险提示，不构成法律结论。</span></div>' +
      '</section>';
  }

  /* ---------------------------------------------------------
     Workbench and supplier onboarding
     --------------------------------------------------------- */
  function adminEnterpriseCard(item) {
    var meta = enterpriseStatusMeta(item.status);
    var primary = item.primary || {};
    return '<article class="pending-card enterprise-review-card">' +
      '<div>' +
      '<div class="tag-row"><span class="status-chip ' + meta.tone + '">' + e(meta.label) + '</span>' +
      '<span class="tag soft">' + e(item.creditCode || '') + '</span></div>' +
      '<h3>' + e(item.name || '未命名企业') + '</h3>' +
      '<div class="project-meta"><span>第一负责人：' + e(primary.name || '—') + '</span>' +
      (primary.phone ? '<span>' + e(primary.phone) + '</span>' : '') +
      (primary.email ? '<span>' + e(primary.email) + '</span>' : '') +
      '<span>' + e(item.city || '') + '</span></div>' +
      '<div class="wb-item-tags"><span class="tag soft">统一社会信用代码 ' + e(item.creditCode || '') + '</span>' +
      '<span class="tag soft">信用等级：' + e(item.creditGrade || '待评级') + '</span>' +
      (item.creditScore == null ? '' : '<span class="tag soft">信用分：' + e(item.creditScore) + '</span>') +
      '</div>' +
      (item.reviewNote ? '<p class="enterprise-review-note">' + e(item.reviewNote) + '</p>' : '') +
      '</div>' +
      '<div class="pending-actions">' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="admin-enterprise-approve" data-enterprise-id="' + e(item.id) + '"><svg class="icon"><use href="#i-check"></use></svg>审核通过</button>' +
      '<button class="text-link" type="button" data-action="admin-enterprise-reject" data-enterprise-id="' + e(item.id) + '">驳回</button>' +
      '</div>' +
      '</article>';
  }

  function renderAdminEnterprises() {
    var box = $('#wbPendingEnterprises');
    if (!box) return;
    if (!adminEnterprises) {
      box.innerHTML = '<p class="wb-empty-line">正在加载企业审核队列…</p>';
      return;
    }
    var pending = adminEnterprises.filter(function (item) {
      return item.status === 'pending_review' || item.status === 'pending_rating';
    });
    var count = $('#wbEnterpriseChipCount');
    if (count) count.textContent = String(pending.length);
    box.innerHTML = pending.length ? pending.map(adminEnterpriseCard).join('') :
      '<p class="wb-empty-line">暂无待审核企业。新注册企业会先进入这里，核验通过后再开放企业功能。</p>';
  }

  async function loadAdminEnterprises(force) {
    if (!isAdmin()) return;
    if (storageMode === 'local') {
      adminEnterprises = [];
      renderAdminEnterprises();
      return;
    }
    if (adminEnterprises && !force) {
      renderAdminEnterprises();
      return;
    }
    var box = $('#wbPendingEnterprises');
    if (box) box.innerHTML = '<p class="wb-empty-line">正在加载企业审核队列…</p>';
    try {
      var response = await fetch('/api/admin/enterprises', { cache: 'no-store' });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || '加载企业审核队列失败');
      adminEnterprises = Array.isArray(data.enterprises) ? data.enterprises : [];
      if (state.view === 'workbench') renderAdminEnterprises();
    } catch (error) {
      adminEnterprises = [];
      if (box) box.innerHTML = '<p class="wb-empty-line">' + e(error.message || '加载企业审核队列失败') + '</p>';
    }
  }

  function openAdminEnterpriseModal(enterpriseId) {
    var item = (adminEnterprises || []).find(function (enterprise) { return enterprise.id === enterpriseId; });
    if (!item) { showToast('没有找到该企业。'); return; }
    openModal(
      '<div class="modal-head"><span class="mini-kicker">ENTERPRISE REVIEW</span>' +
      '<h2>审核企业</h2><p>企业名称与统一社会信用代码由企业创建人提交；审核通过后，企业功能才会开放。</p></div>' +
      '<form id="adminEnterpriseReviewForm" novalidate>' +
      '<div class="enterprise-review-summary"><strong>' + e(item.name || '') + '</strong><span>' + e(item.creditCode || '') + '</span>' +
      (item.primary ? '<small>第一负责人：' + e(item.primary.name || '') + (item.primary.phone ? ' · ' + e(item.primary.phone) : '') + '</small>' : '') +
      '</div>' +
      '<div class="form-grid">' +
      '<label class="form-field"><span>信用等级</span><select id="wbEnterpriseGrade"><option value="">暂不设置</option>' +
      ['A', 'B', 'C'].map(function (grade) { return '<option value="' + grade + '"' + (item.creditGrade === grade ? ' selected' : '') + '>' + grade + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="form-field"><span>信用评分</span><input id="wbEnterpriseScore" type="number" min="0" max="100" step="1" value="' + e(item.creditScore == null ? '' : item.creditScore) + '" placeholder="0-100"></label>' +
      '<label class="form-field span-2"><span>审核备注</span><textarea id="wbEnterpriseNote" rows="3" placeholder="例如：核验通过；或填写驳回原因">' + e(item.reviewNote || '') + '</textarea></label>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn btn-outline btn-sm" type="button" data-action="close-modal">取消</button>' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="admin-enterprise-reject" data-enterprise-id="' + e(item.id) + '">驳回</button>' +
      '<button class="btn btn-primary btn-sm" type="submit"><svg class="icon"><use href="#i-check"></use></svg>通过并激活</button></div>' +
      '</form>'
    );
    var form = $('#adminEnterpriseReviewForm');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        approveAdminEnterprise(item.id);
      });
    }
  }

  async function approveAdminEnterprise(enterpriseId) {
    try {
      var grade = $('#wbEnterpriseGrade') ? $('#wbEnterpriseGrade').value : '';
      var scoreValue = $('#wbEnterpriseScore') ? $('#wbEnterpriseScore').value.trim() : '';
      var note = $('#wbEnterpriseNote') ? $('#wbEnterpriseNote').value.trim() : '';
      var payload = { creditGrade: grade, reviewNote: note };
      if (scoreValue !== '') payload.creditScore = Number(scoreValue);
      var response = await fetch('/api/admin/enterprises/' + encodeURIComponent(enterpriseId) + '/approve', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || '审核失败');
      closeModal();
      adminEnterprises = null;
      await loadAdminEnterprises(true);
      showToast('企业审核通过，企业功能已开放。');
    } catch (error) {
      showToast(error.message || '审核失败。');
    }
  }

  async function rejectAdminEnterprise(enterpriseId) {
    try {
      var note = $('#wbEnterpriseNote') ? $('#wbEnterpriseNote').value.trim() : '';
      if (!note) note = '平台审核未通过';
      if (!$('#wbEnterpriseNote') && !window.confirm('确定驳回该企业吗？驳回后企业功能保持关闭。')) return;
      var response = await fetch('/api/admin/enterprises/' + encodeURIComponent(enterpriseId) + '/reject', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewNote: note })
      });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || '驳回失败');
      closeModal();
      adminEnterprises = null;
      await loadAdminEnterprises(true);
      showToast('企业已驳回，企业功能保持关闭。');
    } catch (error) {
      showToast(error.message || '驳回失败。');
    }
  }

  function adminApplicationCard(account) {
    return '<article class="pending-card"><div>' +
      '<div class="tag-row"><span class="status-chip pending">待审批管理员申请</span><span class="tag soft">' + e(account.city || '') + '</span></div>' +
      '<h3>' + e(account.name || '未命名用户') + '</h3>' +
      '<div class="project-meta"><span>' + e(account.phone || '') + '</span><span>' + e(account.email || '') + '</span><span>注册于 ' + e(fmtDateTime(account.createdAt)) + '</span></div>' +
      '</div><div class="pending-actions">' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="admin-application-approve" data-user-id="' + e(account.id) + '"><svg class="icon"><use href="#i-check"></use></svg>通过申请</button>' +
      '<button class="btn btn-outline btn-sm" type="button" data-action="admin-application-reject" data-user-id="' + e(account.id) + '">驳回</button>' +
      '</div></article>';
  }

  function adminAccountCard(account) {
    var badge = account.isSuperAdmin ? '总管理' : '管理员';
    var actions = account.isSuperAdmin
      ? '<span class="tag gold">总管理不可撤销</span>'
      : '<button class="btn btn-outline btn-sm" type="button" data-action="admin-revoke" data-user-id="' + e(account.id) + '">撤销管理员</button>';
    return '<article class="pending-card"><div>' +
      '<div class="tag-row"><span class="status-chip success">' + e(badge) + '</span></div>' +
      '<h3>' + e(account.name || '未命名用户') + '</h3>' +
      '<div class="project-meta"><span>' + e(account.phone || '') + '</span><span>' + e(account.email || '') + '</span></div>' +
      '</div><div class="pending-actions">' + actions + '</div></article>';
  }

  function renderAdminAccounts() {
    if (!isSuperAdmin()) return;
    var pendingBox = $('#wbAdminApplications');
    var adminBox = $('#wbAdminAccounts');
    if (!pendingBox || !adminBox) return;
    if (!adminAccounts) {
      pendingBox.innerHTML = '<p class="wb-empty-line">正在加载管理员申请…</p>';
      adminBox.innerHTML = '';
      return;
    }
    var pending = Array.isArray(adminAccounts.pending) ? adminAccounts.pending : [];
    var admins = Array.isArray(adminAccounts.admins) ? adminAccounts.admins : [];
    pendingBox.innerHTML = '<div class="wb-subsection-title">待审批申请（' + pending.length + '）</div>' +
      (pending.length ? pending.map(adminApplicationCard).join('') : '<p class="wb-empty-line">暂无待审批的管理员申请。</p>');
    adminBox.innerHTML = '<div class="wb-subsection-title">现有管理员（' + admins.length + '）</div>' +
      (admins.length ? admins.map(adminAccountCard).join('') : '<p class="wb-empty-line">暂无管理员账号。</p>');
  }

  async function loadAdminAccounts(force) {
    if (!isSuperAdmin()) return;
    if (storageMode !== 'api') {
      adminAccounts = { pending: [], admins: [] };
      renderAdminAccounts();
      return;
    }
    if (adminAccounts && !force) { renderAdminAccounts(); return; }
    try {
      var response = await fetch('/api/admin/admins', { cache: 'no-store' });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || '加载管理员账号失败');
      adminAccounts = { pending: data.pending || [], admins: data.admins || [] };
    } catch (error) {
      adminAccounts = { pending: [], admins: [], error: error.message || '加载管理员账号失败' };
    }
    if (state.view === 'workbench') renderAdminAccounts();
  }

  async function adminApplicationAction(userId, action) {
    if (storageMode !== 'api') { showToast('离线模式不支持管理员申请审批。'); return; }
    try {
      await authPost('/api/admin/admin-applications/' + encodeURIComponent(userId) + '/' + action, {});
      adminAccounts = null;
      await loadAdminAccounts(true);
      showToast(action === 'approve' ? '管理员申请已通过。' : '管理员申请已驳回。');
    } catch (error) {
      showToast(error.message || '审批管理员申请失败。');
    }
  }

  async function adminRevokeAction(userId) {
    if (storageMode !== 'api') { showToast('离线模式不支持撤销管理员。'); return; }
    if (!window.confirm('确定撤销该账号的管理员权限吗？撤销后它仍然是个人账号，但不能再进入管理员页面。')) return;
    try {
      await authPost('/api/admin/admins/' + encodeURIComponent(userId) + '/revoke', {});
      adminAccounts = null;
      await loadAdminAccounts(true);
      showToast('管理员权限已撤销，该账号现在恢复为个人用户。');
    } catch (error) {
      showToast(error.message || '撤销管理员失败。');
    }
  }

  function dashboardMetricHtml(label, value, hint) {
    return '<div class="dashboard-metric"><span>' + e(label) + '</span><strong>' + e(value) + '</strong>' + (hint ? '<small>' + e(hint) + '</small>' : '') + '</div>';
  }

  function dashboardBarsHtml(title, rows) {
    var max = rows && rows.length ? Math.max.apply(null, rows.map(function (row) { return Number(row.count) || 0; })) : 0;
    return '<div class="dashboard-panel"><h3>' + e(title) + '</h3>' +
      (rows && rows.length ? rows.map(function (row) {
        var pct = max > 0 ? Math.max(4, Math.round(((Number(row.count) || 0) / max) * 100)) : 0;
        return '<div class="dashboard-bar-row"><span>' + e(row.name) + '</span><div class="dashboard-bar"><i style="width:' + pct + '%"></i></div><b>' + e(row.count) + '</b></div>';
      }).join('') : '<p class="wb-empty-line">暂无数据。</p>') +
      '</div>';
  }

  function paintAdminDashboard() {
    var box = $('#wbDashboard');
    if (!box) return;
    if (storageMode !== 'api') {
      box.innerHTML = '<div class="wb-empty-line">运营数据看板需要服务端数据库；当前为离线本机模式，仅展示本地演练数据。</div>';
      return;
    }
    if (!adminDashboard) {
      box.innerHTML = '<div class="wb-empty-line">正在加载运营数据…</div>';
      return;
    }
    var data = adminDashboard;
    var urgent = data.urgent || {};
    box.innerHTML =
      '<div class="dashboard-metrics">' +
      dashboardMetricHtml('已核验项目', data.projects ? data.projects.verified : 0, '待核验 ' + (data.projects ? data.projects.pending : 0)) +
      dashboardMetricHtml('商家资料完整', data.suppliers ? data.suppliers.profileComplete : 0, '已核验供应商 ' + (data.suppliers ? data.suppliers.verified : 0)) +
      dashboardMetricHtml('普通 / 急售采购单', (data.projects ? data.projects.normalDemand : 0) + ' / ' + (data.projects ? data.projects.urgentDemand : 0), '按采购通道分流') +
      dashboardMetricHtml('急售在售货源', urgent.active || 0, '急售卖家 ' + (urgent.sellers || 0) + ' 家') +
      dashboardMetricHtml('急售咨询 / 意向', (urgent.inquiries || 0) + ' / ' + (urgent.intents || 0), '已回复 ' + (urgent.replied || 0) + ' 条') +
      dashboardMetricHtml('联系卖家次数', urgent.contacts || 0, '主站项目 / 锁定 ' + (data.projects ? data.projects.total : 0) + ' / ' + (data.deals || 0)) +
      dashboardMetricHtml('同城可匹配需求', data.sameCityDemand || 0, '按城市与品类匹配') +
      dashboardMetricHtml('平台经手交易资金', '¥0', '只做撮合，不碰资金') +
      '</div>' +
      '<div class="dashboard-panels">' +
      dashboardBarsHtml('城市分布', data.cities || []) +
      dashboardBarsHtml('品类分布', data.categories || []) +
      '</div>' +
      '<p class="dashboard-note">数据来源：主站 projects / suppliers / quotes / deals 与急售区 jsq_listings / jsq_inquiries / jsq_contact_events；生成时间 ' + e(fmtDateTime(data.generatedAt)) + '。</p>';
  }

  async function loadAdminDashboard() {
    if (storageMode !== 'api' || adminDashboardLoading) return;
    adminDashboardLoading = true;
    try {
      var response = await fetch('/api/admin/dashboard', { cache: 'no-store' });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || '运营数据加载失败');
      adminDashboard = data;
      paintAdminDashboard();
    } catch (error) {
      var box = $('#wbDashboard');
      if (box) box.innerHTML = '<div class="wb-empty-line">运营数据加载失败：' + e(error.message || '请稍后重试。') + '</div>';
    } finally {
      adminDashboardLoading = false;
    }
  }

  function renderWorkbench() {
    paintAdminDashboard();
    loadAdminDashboard();
    var pendingProjects = store.projects.filter(function (p) { return !p.verified; }).sort(function (a, b) {
      return String(b.createdAt || b.publishedAt).localeCompare(String(a.createdAt || a.publishedAt));
    });
    var pendingSuppliers = store.suppliers.filter(function (s) { return s.verified === false; });
    var pendingOffers = getPendingListings().sort(function (a, b) {
      return String(b.offer.updatedAt || b.offer.createdAt || '').localeCompare(String(a.offer.updatedAt || a.offer.createdAt || ''));
    });
    var pendingCredit = store.creditSubmissions.filter(function (s) { return s.status === '待核验'; }).sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });

    var chips = $('#workbenchChips');
    if (chips) {
      chips.innerHTML = '<span><b>' + pendingProjects.length + '</b> 待核验项目</span>' +
        '<span><b>' + pendingSuppliers.length + '</b> 待核验供应商</span>' +
        '<span><b>' + pendingOffers.length + '</b> 待核验货源</span>' +
        '<span><b>' + pendingCredit.length + '</b> 待核验线索</span>' +
        '<span><b id="wbEnterpriseChipCount">-</b> 待审核企业</span>' +
        '<em>平台工作台</em>';
    }

    var projectBox = $('#wbPendingProjects');
    if (projectBox) {
      projectBox.innerHTML = pendingProjects.length ? pendingProjects.map(workbenchProjectCard).join('') :
        '<p class="wb-empty-line">暂无待核验项目。在“发布需求”提交项目后，会出现在这里等待人工核验。</p>';
    }

    var supplierBox = $('#wbPendingSuppliers');
    if (supplierBox) {
      supplierBox.innerHTML = pendingSuppliers.length ? pendingSuppliers.map(workbenchSupplierCard).join('') :
        '<p class="wb-empty-line">暂无待核验供应商。供应商可通过“供应商入驻”提交供给能力。</p>';
    }

    var offerBox = $('#wbPendingOffers');
    if (offerBox) {
      offerBox.innerHTML = pendingOffers.length ? pendingOffers.map(workbenchOfferCard).join('') :
        '<p class="wb-empty-line">暂无待核验货源。企业新增或修改货源挂单后，会出现在这里等待人工核验。</p>';
    }

    var creditBox = $('#wbPendingCredit');
    if (creditBox) {
      creditBox.innerHTML = pendingCredit.length ? pendingCredit.map(workbenchCreditCard).join('') :
        '<p class="wb-empty-line">暂无待核验的举报或更新线索。</p>';
    }

    populateWorkbenchCompanyOptions();
    renderWorkbenchSide();
    renderRecentChamberImports();
    renderAdminEnterprises();
    loadAdminEnterprises(false);
    renderAdminAccounts();
    loadAdminAccounts(true);
  }

  function workbenchProjectCard(project) {
    var bid = project.bidFiles && project.bidFiles[0];
    var bidUrl = bid ? safeFileUrl(bid.url) : '';
    var bidLink = bidUrl
      ? '<a href="' + e(bidUrl) + '" target="_blank" rel="noopener noreferrer">查看标书</a>'
      : '';
    return '<article class="pending-card">' +
      '<div>' +
      '<div class="tag-row"><span class="status-chip pending">待人工核验</span><span class="tag soft">' + e(project.stage) + '</span><span class="tag soft">' + e(project.city) + '</span></div>' +
      '<h3>' + e(project.name) + '</h3>' +
      '<div class="project-meta"><span>' + e(project.ownerName) + '</span><span>' + project.materials.length + ' 项材料</span><span>预算 ' + fmtBudget(project.budgetWan) + '</span><span>' + fmtDateTime(project.createdAt || project.publishedAt) + '</span></div>' +
      '<div class="wb-item-tags">' + (bid ? '<span class="tag soft">' + e(bid.name) + '</span>' : '') + bidLink + '</div>' +
      '</div>' +
      '<div class="pending-actions">' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="verify-project" data-project-id="' + e(project.id) + '"><svg class="icon"><use href="#i-check"></use></svg>通过核验</button>' +
      '<button class="text-link" type="button" data-action="delete-submission" data-project-id="' + e(project.id) + '">驳回并移除</button>' +
      '</div>' +
      '</article>';
  }

  function workbenchSupplierCard(supplier) {
    var company = findCompany(supplier.companyId);
    var offer = supplier.offers && supplier.offers[0];
    var unit = offer && CATALOG[offer.category] ? CATALOG[offer.category].unit : '';
    var quals = (supplier.qualifications || []).map(function (q) { return '<span class="tag soft">' + e(q) + '</span>'; }).join('');
    return '<article class="pending-card">' +
      '<div>' +
      '<div class="tag-row"><span class="status-chip pending">待人工核验</span><span class="tag soft">' + e(supplier.city) + '</span>' + (offer ? '<span class="tag">' + e(offer.category) + '</span>' : '') + '</div>' +
      '<h3>' + e(supplier.name) + '</h3>' +
      '<div class="project-meta">' +
      (offer ? '<span>月供 ' + fmtQty(offer.capacity) + ' ' + e(unit) + '</span><span>报价 ' + fmtMoney(offer.price) + '/' + e(unit) + '</span><span>成本 ' + fmtMoney(offer.cost) + '/' + e(unit) + '</span><span>交期 ' + e(offer.leadDays) + ' 天</span>' : '') +
      (company ? '<span>信用档案待启用</span>' : '') +
      '</div>' +
      '<div class="supplier-detail-line">' +
      '<span>经营地址：' + e(supplier.address || '未填写') + (supplier.district ? ' · ' + e(supplier.district) : '') + '</span>' +
      '<span>营业执照号：' + e(supplier.licenseNo || '未填写') + '</span>' +
      '<span>可服务区域：' + e((supplier.serviceAreas || []).join('、') || '未填写') + '</span>' +
      '</div>' +
      '<div class="wb-item-tags">' + quals + '</div>' +
      '</div>' +
      '<div class="pending-actions">' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="verify-supplier" data-supplier-id="' + e(supplier.id) + '"><svg class="icon"><use href="#i-check"></use></svg>通过核验</button>' +
      '<button class="text-link" type="button" data-action="reject-supplier" data-supplier-id="' + e(supplier.id) + '">驳回并移除</button>' +
      '</div>' +
      '</article>';
  }

  function workbenchOfferCard(item) {
    var supplier = item.supplier;
    var offer = item.offer;
    var unit = CATALOG[offer.category] ? CATALOG[offer.category].unit : '';
    var urgent = offerListingType(offer) === 'urgent';
    var quality = offerQualityInfo(offer);
    var anomaly = listingPriceAnomaly(offer);
    var image = offerImages(offer)[0];
    var imageUrl = offerImageUrl(image);
    return '<article class="pending-card offer-review-card">' +
      '<div>' +
      '<div class="tag-row">' +
      '<span class="status-chip pending">待人工核验</span>' +
      '<span class="tag ' + (urgent ? 'urgent-tag' : 'soft') + '">' + e(offerListingInfo(offer).label) + '</span>' +
      '<span class="tag quality-tag quality-' + e(offerQualityGrade(offer)) + '">质量 ' + e(offerQualityGrade(offer)) + ' · ' + e(quality.label) + '</span>' +
      (anomaly ? '<span class="status-chip pending">' + (anomaly.level === 'urgent-low' ? '急售低价' : '价格待复核') + '</span>' : '') +
      '</div>' +
      '<h3>' + e(supplier.name) + ' · ' + e(offer.category) + ' <small>' + e(offerSpec(offer)) + '</small></h3>' +
      '<div class="project-meta">' +
      '<span>' + e(supplier.city) + '</span>' +
      '<span>报价 ' + fmtMoney(offer.price) + '/' + e(unit) + '</span>' +
      '<span>成本 ' + fmtMoney(offer.cost || 0) + '/' + e(unit) + '</span>' +
      '<span>可供 ' + fmtQty(offer.capacity) + ' ' + e(unit) + ' / 月</span>' +
      '<span>交期 ' + e(offer.leadDays) + ' 天</span>' +
      (offer.updatedAt ? '<span>更新 ' + fmtDateTime(offer.updatedAt) + '</span>' : '') +
      '</div>' +
      (imageUrl ? '<div class="wb-item-tags"><a href="' + e(imageUrl) + '" target="_blank" rel="noopener noreferrer">查看实物图片</a></div>' : '') +
      (offer.note ? '<div class="wb-item-desc">' + e(offer.note) + '</div>' : '') +
      (urgent ? '<div class="wb-item-desc">急售原因：' + e(offer.urgentReason || '未填写') + ' · 批次：' + e(offer.batchNo || '未填写') + ' · 仓库：' + e(offer.warehouse || '未填写') + '</div>' : '') +
      (offer.usageNote ? '<div class="wb-item-evidence">使用限制：' + e(offer.usageNote) + '</div>' : '') +
      (offer.testReport ? '<div class="wb-item-evidence">质量证明：' + e(offer.testReport) + '</div>' : '') +
      (anomaly ? '<div class="wb-item-evidence">价格提示：' + e(anomaly.message) + (anomaly.source === 'market' ? '（' + e(anomaly.referenceLabel || '参考价') + ' ' + fmtMoney(anomaly.reference) + '）' : '') + '</div>' : '') +
      '</div>' +
      '<div class="pending-actions">' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="approve-offer" data-supplier-id="' + e(supplier.id) + '" data-offer-id="' + e(offer.id || '') + '"><svg class="icon"><use href="#i-check"></use></svg>通过核验</button>' +
      '<button class="text-link" type="button" data-action="reject-offer" data-supplier-id="' + e(supplier.id) + '" data-offer-id="' + e(offer.id || '') + '">驳回</button>' +
      '</div>' +
      '</article>';
  }

  function workbenchCreditCard(submission) {
    var target = findCompany(submission.companyId);
    var kindLabel = submission.kind === 'update' ? '信息更新' : '举报线索';
    return '<article class="pending-card">' +
      '<div>' +
      '<div class="tag-row"><span class="status-chip pending">待核验</span><span class="tag">' + e(kindLabel) + '</span><span class="tag soft">' + e(submission.type) + '</span></div>' +
      '<h3>' + e(target ? target.name : '未知企业') + '</h3>' +
      '<div class="project-meta"><span>' + fmtDateTime(submission.createdAt) + '</span><span>' + (submission.contact ? '联系人：' + e(submission.contact) : '未填写联系人') + '</span></div>' +
      '<div class="wb-item-desc">' + e(submission.description || '未填写情况说明。') + '</div>' +
      (submission.evidence ? '<div class="wb-item-evidence">证据 / 来源说明：' + e(submission.evidence) + '</div>' : '') +
      '</div>' +
      '<div class="pending-actions">' +
      '<button class="btn btn-primary btn-sm" type="button" data-action="verify-credit-submission" data-submission-id="' + e(submission.id) + '"><svg class="icon"><use href="#i-check"></use></svg>核验通过</button>' +
      '<button class="text-link" type="button" data-action="reject-credit-submission" data-submission-id="' + e(submission.id) + '">驳回</button>' +
      '</div>' +
      '</article>';
  }

  function populateWorkbenchCompanyOptions() {
    var select = $('#wbSourceCompany');
    if (!select) return;
    var companies = getVerifiedCompanies();
    var current = select.value;
    select.innerHTML = companies.length ? companies.map(function (c) {
      return '<option value="' + e(c.id) + '">' + e(c.name) + ' · ' + e(c.city) + '</option>';
    }).join('') : '<option value="">暂无已核验企业</option>';
    var valid = companies.some(function (c) { return c.id === current; });
    if (valid) select.value = current;
    else if (findCompany('zhuheng') && getVerifiedCompanies().some(function (c) { return c.id === 'zhuheng'; })) select.value = 'zhuheng';
    else if (companies.length) select.value = companies[0].id;
  }

  function renderWorkbenchSide() {
    var aiBox = $('#wbAiCard');
    if (aiBox) {
      var aiMode = aiConfig.mode === 'llm';
      aiBox.innerHTML = '<span class="mini-kicker">AI 状态</span><h3>标书解析能力</h3>' +
        '<div class="wb-status-list">' +
        '<div class="wb-status-row"><svg class="icon"><use href="#' + (aiMode ? 'i-sparkles' : 'i-info') + '"></use></svg><div><strong>' + (aiMode ? '真实大模型已接入' : '当前使用本地规则兜底') + '</strong>' + (aiMode ? '模型：' + e(aiConfig.model || '已配置') : '未配置 XUNJIAN_AI_API_KEY，可继续使用规则解析。') + '</div></div>' +
        '<div class="wb-status-row"><svg class="icon"><use href="#i-lock"></use></svg><div><strong>服务端配置</strong>在 <span class="wb-env-code">server/.env</span> 配置 <span class="wb-env-code">XUNJIAN_AI_API_KEY</span>、<span class="wb-env-code">XUNJIAN_AI_BASE_URL</span> 与 <span class="wb-env-code">XUNJIAN_AI_MODEL</span> 后重启服务。</div></div>' +
        '</div>';
    }

    var modeBox = $('#wbModeCard');
    if (modeBox) {
      var isApi = storageMode === 'api';
      modeBox.innerHTML = '<span class="mini-kicker">运行模式</span><h3>' + (isApi ? 'Node 服务 + SQLite' : '离线浏览器模式') + '</h3>' +
        '<div class="wb-status-list">' +
        '<div class="wb-status-row"><svg class="icon"><use href="#' + (isApi ? 'i-check-circle' : 'i-info') + '"></use></svg><div><strong>' + (isApi ? '数据与标书已接入服务端' : '数据保存在 localStorage') + '</strong>' + (isApi ? '项目、供应商、货源挂单、报价、信用档案与线索通过 /api 同步到服务端数据库。' : '直接打开 HTML 文件时自动使用本机模式；启动 Node 服务后可使用 SQLite、文件上传与原文抓取。') + '</div></div>' +
        '<div class="wb-status-row"><svg class="icon"><use href="#i-link"></use></svg><div><strong>' + (isApi ? '原文抓取可用' : '原文抓取需服务模式') + '</strong>' + (isApi ? '在工作台粘贴公告链接即可解析标题与日期。' : '在项目目录运行 <span class="wb-env-code">node server/server.js</span>，再打开 <span class="wb-env-code">http://127.0.0.1:8787/</span>。') + '</div></div>' +
        '</div>';
    }
  }

  function renderRecentChamberImports() {
    var imports = [];
    getVerifiedCompanies().forEach(function (company) {
      (company.chamberRecords || []).forEach(function (record) {
        if (record.sourceUrl || record.importedAt) {
          imports.push({ company: company, record: record });
        }
      });
    });
    imports.sort(function (a, b) {
      return String(b.record.importedAt || b.record.date).localeCompare(String(a.record.importedAt || a.record.date));
    });

    var box = $('#wbRecentChamber');
    if (!box) return;
    if (!imports.length) {
      box.innerHTML = '<p class="wb-empty-line">还没有导入带原文链接的商会公告。可在右侧“商会公告导入”粘贴公告链接并归档。</p>';
      return;
    }
    box.innerHTML = '<div class="wb-recent-list">' + imports.slice(0, 6).map(function (item) {
      var record = item.record;
      var link = isHttpUrl(record.sourceUrl)
        ? '<a href="' + e(record.sourceUrl) + '" target="_blank" rel="noopener noreferrer">打开原文</a>'
        : '<span class="side-note">无原文链接</span>';
      return '<div class="wb-recent-item"><div><strong>' + e(record.title) + '</strong><small>' + e(item.company.name) + ' · ' + e(recordTypeLabel(record.type)) + ' · 归档 ' + fmtDateTime(record.importedAt || record.date) + '</small></div>' + link + '</div>';
    }).join('') + '</div>';
  }

  function initWorkbenchForm() {
    if (workbenchFormReady) return;
    var fetchButton = $('#wbFetchSource');
    if (fetchButton) fetchButton.addEventListener('click', fetchChamberSourcePreview);
    var form = $('#chamberImportForm');
    if (form) form.addEventListener('submit', saveImportedChamberRecord);
    workbenchFormReady = true;
  }

  function setSourceStatus(message, tone) {
    var status = $('#wbFetchStatus');
    if (!status) return;
    status.textContent = message;
    status.className = 'source-fetch-status' + (tone ? ' ' + tone : '');
  }

  async function fetchChamberSourcePreview() {
    var input = $('#wbSourceUrl');
    var rawUrl = input ? input.value.trim() : '';
    if (!rawUrl) {
      showToast('请先粘贴商会 / 协会公告原文链接。');
      input.focus();
      return;
    }
    if (!isHttpUrl(rawUrl)) {
      showToast('请输入以 http:// 或 https:// 开头的公告链接。');
      return;
    }
    if (storageMode !== 'api') {
      showToast('原文抓取需要通过 Node 服务模式打开站点。');
      setSourceStatus('离线模式无法抓取外部网页。可启动 Node 服务后使用原文解析，或手动填写字段。', 'is-error');
      return;
    }

    $('#wbSourceFinalUrl').value = '';
    var button = $('#wbFetchSource');
    var originalHtml = button ? button.innerHTML : '';
    if (button) {
      button.disabled = true;
      button.textContent = '解析中…';
    }
    setSourceStatus('正在请求公告原文页面，请稍候…', '');

    try {
      var response = await fetch('/api/chamber/fetch-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: rawUrl })
      });
      var data = await response.json();
      if (!response.ok) throw new Error(data && data.error ? data.error : '原文解析失败');

      $('#wbSourceTitle').value = data.title || '';
      $('#wbSourceDate').value = data.date || '';
      $('#wbSourcePublisher').value = data.publisher || '';
      $('#wbSourceSummary').value = data.excerpt || '';
      $('#wbSourceFinalUrl').value = data.finalUrl || rawUrl;
      $('#wbSourceUrl').value = data.finalUrl || rawUrl;

      var dateHint = data.date ? '' : '；未识别到发布日期，请手动补充';
      var bodyOk = Boolean(data.excerpt && data.excerpt.length >= 80);
      if (bodyOk) {
        setSourceStatus('已解析：' + (data.title || '未命名公告') + dateHint + '。请人工核对标题、日期与正文后保存。', 'is-ok');
      } else {
        setSourceStatus('已解析标题，但页面正文可能是动态加载的，未提取到足够正文。请手动粘贴摘要后再保存。' + (data.date ? '' : ' 同时请补充发布日期。'), 'is-warn');
      }
      showToast(bodyOk ? '原文解析完成，请人工核对后归档。' : '已解析标题，正文需手动补充后再归档。');
    } catch (error) {
      setSourceStatus((error && error.message ? error.message : '原文解析失败') + '。可以手动填写下方字段。', 'is-error');
      showToast('原文解析失败，可以手动填写字段。');
    } finally {
      if (button) {
        button.disabled = false;
        button.innerHTML = originalHtml;
      }
    }
  }

  function saveImportedChamberRecord(event) {
    event.preventDefault();
    var title = $('#wbSourceTitle').value.trim();
    var date = $('#wbSourceDate').value;
    var source = $('#wbSourcePublisher').value.trim();
    var companyId = $('#wbSourceCompany').value;
    var type = $('#wbSourceType').value === 'warning' ? 'warning' : 'honor';
    var status = $('#wbSourceStatus').value || (type === 'warning' ? '已通报' : '已公示');
    var validUntil = $('#wbSourceValidUntil').value || '';
    var summary = $('#wbSourceSummary').value.trim();
    var rawUrl = $('#wbSourceUrl').value.trim();
    var sourceUrl = $('#wbSourceFinalUrl').value.trim() || rawUrl;
    var company = findCompany(companyId);

    if (!title) { showToast('请填写公告标题。'); return; }
    if (!date) { showToast('请填写发布日期。'); return; }
    if (!source) { showToast('请填写公告来源，例如“属地商会官网”。'); return; }
    if (!company || company.verified === false) { showToast('请选择一个已核验企业。'); return; }
    if (sourceUrl && !isHttpUrl(sourceUrl)) { showToast('原文链接必须以 http:// 或 https:// 开头。'); return; }

    var record = {
      id: uniqueId('rec'),
      type: type,
      date: date,
      title: title,
      source: source,
      sourceUrl: sourceUrl,
      validUntil: validUntil,
      status: status,
      summary: summary,
      importedAt: new Date().toISOString(),
      importedBy: '运营工作台（演示）'
    };
    if (!Array.isArray(company.chamberRecords)) company.chamberRecords = [];
    company.chamberRecords.push(record);
    saveStore();

    ['#wbSourceUrl', '#wbSourceTitle', '#wbSourceDate', '#wbSourcePublisher', '#wbSourceSummary', '#wbSourceValidUntil', '#wbSourceFinalUrl'].forEach(function (selector) {
      var field = $(selector);
      if (field) field.value = '';
    });
    setSourceStatus('已保存为档案记录。原公告链接与人工核对信息已归档。', 'is-ok');
    renderCurrentView();
    showToast('商会公告已归档并进入信用档案。');
  }

  function openSupplierModal() {
    if (!requireEnterpriseForAction(state.view === 'auth' ? 'home' : state.view)) return;
    var cityOptions = Object.keys(CITIES).map(function (city) {
      return '<option value="' + e(city) + '">' + e(CITIES[city].province) + ' · ' + e(city) + '</option>';
    }).join('');
    var categoryOptions = Object.keys(CATALOG).map(function (category) {
      return '<option value="' + e(category) + '">' + e(category) + '</option>';
    }).join('');
    var authUser = authSession && authSession.user ? authSession.user : null;
    var enterprise = authUser && authUser.enterprise ? authUser.enterprise : null;
    var defaultLicenseNo = enterprise && enterprise.creditCode ? enterprise.creditCode : '';
    var defaultServiceArea = authUser && authUser.city ? authUser.city : '';

    openModal(
      '<div class="modal-head"><span class="mini-kicker">SUPPLIER ONBOARDING</span><h2 id="modalTitle">供应商入驻</h2>' +
      '<p>提交企业供给能力，平台人工核验通过后，进入智能匹配库与信用档案。平台只做信息撮合，不碰交易资金。</p></div>' +
      '<form id="supplierForm" novalidate>' +
      '<div class="form-grid">' +
      '<label class="form-field span-2"><span>企业名称 <em>*</em></span><input id="supplierName" type="text" required placeholder="请输入企业全称"></label>' +
      '<label class="form-field span-2"><span>经营地址 <em>*</em></span><input id="supplierAddress" type="text" required maxlength="120" placeholder="例如：杭州市临平区崇贤街道钢材市场 3 号库"></label>' +
      '<label class="form-field"><span>所在城市 <em>*</em></span><select id="supplierCity" required>' + cityOptions + '</select></label>' +
      '<label class="form-field"><span>所在区县</span><input id="supplierDistrict" type="text" maxlength="30" placeholder="例如：临平"></label>' +
      '<label class="form-field"><span>营业执照号 / 统一社会信用代码 <em>*</em></span><input id="supplierLicenseNo" type="text" required maxlength="30" placeholder="18 位统一社会信用代码" value="' + e(defaultLicenseNo) + '"></label>' +
      '<label class="form-field"><span>可服务区域 <em>*</em></span><input id="supplierServiceAreas" type="text" required placeholder="例如：杭州、嘉兴、湖州（用逗号分隔）" value="' + e(defaultServiceArea) + '"></label>' +
      '<label class="form-field"><span>主营材料 <em>*</em></span><select id="supplierCategory" required>' + categoryOptions + '</select></label>' +
      '<label class="form-field"><span>规格型号 <em>*</em></span><input id="supplierSpec" type="text" required placeholder="例如：HRB400E 20mm"></label>' +
      '<label class="form-field"><span>可供数量 / 月 <em>*</em></span><div class="input-with-unit"><input id="supplierCapacity" type="number" min="0.01" step="0.01" required placeholder="0"><b id="supplierUnit">' + e(CATALOG[Object.keys(CATALOG)[0]].unit) + '</b></div></label>' +
      '<label class="form-field"><span>预计交期（天）<em>*</em></span><input id="supplierDays" type="number" min="0" step="1" required placeholder="例如：5"></label>' +
      '<label class="form-field"><span>成本价（元 / 单位）<em>*</em></span><input id="supplierCost" type="number" min="0.01" step="0.01" required placeholder="例如：3520"></label>' +
      '<label class="form-field"><span>报价（元 / 单位）<em>*</em></span><input id="supplierPrice" type="number" min="0.01" step="0.01" required placeholder="例如：3780"></label>' +
      '<label class="form-field span-2"><span>资质说明</span><input id="supplierQualifications" type="text" placeholder="例如：营业执照、ISO 9001、建材备案证明（用逗号分隔）" value="营业执照"></label>' +
      '<label class="form-field span-2"><span>主营材料 / 仓库实拍 <em>*</em></span><input id="supplierImage" type="file" accept=".jpg,.jpeg,.png" required><small class="helper-text">用于图文一致性核对，仅支持 JPG / JPEG / PNG，单个不超过 10MB。</small></label>' +
      '<label class="form-field span-2"><span>供给备注</span><input id="supplierNote" type="text" placeholder="可选，例如：可分批供货 / 含运输 / 可定尺加工"></label>' +
      '</div>' +
      '<div class="modal-note"><svg class="icon"><use href="#i-info"></use></svg><span>提交后状态为“待核验”。通过核验前，企业不会出现在智能匹配结果与公开信用档案中；货源挂单也需人工核验后才会进入货源大厅。</span></div>' +
      modalActions('取消', '提交供应商入驻', 'supplierSubmitBtn', 'submit') +
      '</form>'
    );

    var form = $('#supplierForm');
    var categorySelect = $('#supplierCategory');
    categorySelect.addEventListener('change', function () {
      $('#supplierUnit').textContent = CATALOG[categorySelect.value] ? CATALOG[categorySelect.value].unit : '';
    });

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (form.dataset.submitting === '1') return;
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var name = $('#supplierName').value.trim();
      var address = $('#supplierAddress').value.trim();
      var city = $('#supplierCity').value;
      var district = $('#supplierDistrict').value.trim();
      var licenseNo = $('#supplierLicenseNo').value.trim().toUpperCase();
      var serviceAreas = $('#supplierServiceAreas').value.split(/[,，、\n]/).map(function (item) { return item.trim(); }).filter(Boolean);
      var category = categorySelect.value;
      var spec = $('#supplierSpec').value.trim();
      var capacity = Number($('#supplierCapacity').value);
      var days = Number($('#supplierDays').value);
      var cost = Number($('#supplierCost').value);
      var price = Number($('#supplierPrice').value);
      var unit = CATALOG[category] ? CATALOG[category].unit : '';
      var imageInput = $('#supplierImage');
      var imageFile = imageInput && imageInput.files ? imageInput.files[0] : null;
      var imageError = validateImageFile(imageFile);

      if (!name || !city || !category || !spec) { showToast('请完整填写企业、城市、主营材料与规格型号。'); return; }
      if (address.length < 5 || address.length > 120) { showToast('请填写有效的经营地址（5-120 个字符）。'); return; }
      if (!/^[0-9A-Z]{8,30}$/.test(licenseNo)) { showToast('请填写有效的营业执照号 / 统一社会信用代码。'); return; }
      if (!serviceAreas.length) { showToast('请至少填写一个可服务区域。'); return; }
      if (serviceAreas.length > 12) { showToast('可服务区域最多填写 12 个。'); return; }
      if (store.suppliers.some(function (s) { return s.name === name; })) {
        showToast('该企业已经提交过供应商入驻，请勿重复提交。');
        return;
      }
      if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(cost) || cost <= 0 || !Number.isFinite(price) || price <= 0) {
        showToast('请填写有效的供应数量、成本价与报价。');
        return;
      }
      if (!Number.isFinite(days) || days < 0) {
        showToast('请填写有效的预计交期。');
        return;
      }
      if (imageError) { showToast(imageError); return; }

      var submitButton = form.querySelector('button[type="submit"]');
      form.dataset.submitting = '1';
      if (submitButton) submitButton.disabled = true;
      var image;
      try {
        image = await persistUploadFile(imageFile);
      } catch (error) {
        form.dataset.submitting = '';
        if (submitButton) submitButton.disabled = false;
        showToast('图片上传失败：' + (error && error.message ? error.message : '请稍后重试。'));
        return;
      }
      if (submitButton) submitButton.disabled = false;
      var qualifications = $('#supplierQualifications').value.trim();
      var quals = qualifications
        ? qualifications.split(/[,，、\n]/).map(function (item) { return item.trim(); }).filter(Boolean)
        : ['营业执照'];
      var id = uniqueId('sup');
      var creditNumber = 'XJ-CR-' + new Date().getFullYear() + '-' + String(store.companies.length + 1).padStart(3, '0');
      var supplier = {
        id: id,
        companyId: id,
        name: name,
        short: name.slice(0, 1),
        city: city,
        district: district,
        address: address,
        licenseNo: licenseNo,
        serviceAreas: serviceAreas,
        verified: false,
        createdByUser: true,
        ownerId: currentOwnerId(),
        createdBy: actorStamp().createdBy,
        createdByName: actorStamp().createdByName,
        createdAt: new Date().toISOString(),
        qualifications: quals,
        offers: [{
          id: uniqueId('offer'),
          category: category,
          spec: spec,
          listingType: 'normal',
          qualityGrade: 'B',
          cost: round(cost, 2),
          price: round(price, 2),
          capacity: round(capacity, 3),
          leadDays: Math.round(days),
          note: $('#supplierNote').value.trim() || ('月供 ' + fmtQty(capacity) + ' ' + unit),
          images: [image],
          createdBy: actorStamp().createdBy,
          createdByName: actorStamp().createdByName,
          reviewStatus: 'pending',
          source: 'onboarding',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }]
      };
      var company = {
        id: id,
        name: name,
        short: name.slice(0, 1),
        type: '建材供应商',
        city: city,
        district: district,
        address: address,
        licenseNo: licenseNo,
        serviceAreas: serviceAreas,
        province: provinceOfCity(city),
        verified: false,
        ownerId: currentOwnerId(),
        createdBy: actorStamp().createdBy,
        createdByName: actorStamp().createdByName,
        creditScore: 70,
        creditNo: creditNumber,
        joinedAt: todayISO().slice(0, 7),
        certificates: quals,
        metrics: { qualification: 60, performance: 60, chamber: 60, completeness: 75 },
        chamberRecords: []
      };

      store.suppliers.push(supplier);
      store.companies.push(company);
      saveStore();
      form.dataset.submitting = '';
      closeModal();
      renderCurrentView();
      showToast('供应商入驻申请已提交，可在“工作台”查看核验进度。');
    });
  }

  function verifySupplier(supplierId) {
    var supplier = findSupplier(supplierId);
    if (!supplier) return;
    supplier.verified = true;
    (supplier.offers || []).forEach(function (offer) {
      if (!offer) return;
      offer.reviewStatus = 'approved';
      offer.reviewedAt = new Date().toISOString();
    });
    var company = findCompany(supplier.companyId);
    if (company) {
      company.verified = true;
      company.creditScore = 80;
      company.metrics = { qualification: 86, performance: 72, chamber: 70, completeness: 82 };
      var certs = (supplier.qualifications || []).filter(function (q) { return q && q.indexOf('待核验') === -1; });
      company.certificates = certs.length ? certs : ['营业执照'];
      if (supplier.district) company.district = supplier.district;
      if (supplier.address) company.address = supplier.address;
      if (supplier.licenseNo) company.licenseNo = supplier.licenseNo;
      if (supplier.serviceAreas) company.serviceAreas = supplier.serviceAreas;
    }
    saveStore();
    normalizeMatchSelection();
    renderCurrentView();
    showToast('供应商核验通过，已进入智能匹配库与信用中心。');
  }

  function rejectSupplier(supplierId) {
    var supplier = findSupplier(supplierId);
    if (!supplier) return;
    openConfirm(
      '驳回供应商入驻',
      '将移除“' + supplier.name + '”的入驻申请。该操作只在当前平台数据中生效。',
      '确认驳回',
      function () {
        store.suppliers = store.suppliers.filter(function (s) { return s.id !== supplierId; });
        store.companies = store.companies.filter(function (c) { return c.id !== supplier.companyId; });
        store.deals = store.deals.filter(function (d) { return d.supplierId !== supplierId; });
        store.quotes = store.quotes.filter(function (quote) { return quote && quote.supplierId !== supplierId; });
        saveStore();
        normalizeMatchSelection();
        renderCurrentView();
        showToast('供应商入驻申请已驳回移除。');
      }
    );
  }

  function findOffer(supplier, offerId) {
    if (!supplier || !Array.isArray(supplier.offers)) return null;
    return supplier.offers.find(function (item) { return item && String(item.id) === String(offerId || ''); }) || null;
  }

  function approveOffer(supplierId, offerId) {
    if (!isAdmin()) return;
    var supplier = findSupplier(supplierId);
    var offer = findOffer(supplier, offerId);
    if (!offer) return;
    offer.reviewStatus = 'approved';
    offer.reviewNote = '';
    offer.reviewedAt = new Date().toISOString();
    offer.updatedAt = new Date().toISOString();
    saveStore();
    renderCurrentView();
    showToast('货源核验通过，已进入货源大厅与智能匹配。');
  }

  function rejectOffer(supplierId, offerId) {
    if (!isAdmin()) return;
    var supplier = findSupplier(supplierId);
    var offer = findOffer(supplier, offerId);
    if (!offer) return;
    openConfirm(
      '驳回货源挂单',
      '将把“' + offer.category + ' · ' + offerSpec(offer) + '”标记为驳回。供应商可修改后重新提交。',
      '确认驳回',
      function () {
        offer.reviewStatus = 'rejected';
        offer.reviewNote = '平台人工核验未通过，请核对实物图片、规格型号、价格或急售质量证据后重新提交。';
        offer.reviewedAt = new Date().toISOString();
        offer.updatedAt = new Date().toISOString();
        saveStore();
        renderCurrentView();
        showToast('货源挂单已驳回，供应商可修改后重新提交。');
      }
    );
  }

  function verifyCreditSubmission(submissionId) {
    var submission = store.creditSubmissions.find(function (item) { return item.id === submissionId; });
    if (!submission) return;
    submission.status = '已核验';
    submission.verifiedAt = new Date().toISOString();
    saveStore();
    renderCurrentView();
    showToast('线索已标记为已核验。');
  }

  function rejectCreditSubmission(submissionId) {
    var submission = store.creditSubmissions.find(function (item) { return item.id === submissionId; });
    if (!submission) return;
    submission.status = '已驳回';
    submission.verifiedAt = new Date().toISOString();
    saveStore();
    renderCurrentView();
    showToast('线索已驳回。');
  }

  /* ---------------------------------------------------------
     Publish
     --------------------------------------------------------- */
  function initPublishForm() {
    if (publishFormReady) return;

    var citySelect = $('#publishCity');
    var stageSelect = $('#publishStage');
    if (citySelect) {
      citySelect.innerHTML = '<option value="">请选择城市</option>' + Object.keys(CITIES).map(function (city) {
        return '<option value="' + e(city) + '">' + e(CITIES[city].province) + ' · ' + e(city) + '</option>';
      }).join('');
    }
    if (stageSelect) {
      stageSelect.innerHTML = '<option value="">请选择阶段</option>' + STAGES.map(function (stage) {
        return '<option value="' + e(stage) + '">' + e(stage) + '</option>';
      }).join('');
    }

    var deadline = $('#publishDeadline');
    if (deadline) {
      deadline.value = addDaysISO(todayISO(), 30);
      deadline.min = todayISO();
    }
    var riskSelect = $('#publishRisk');
    if (riskSelect) {
      riskSelect.addEventListener('change', function () {
        var channel = $('#publishProcurementType');
        if (riskSelect.value === 'high' && channel && channel.value === 'urgent') {
          channel.value = 'normal';
          showToast('高安全项目不能选择急售采购通道，已切换为普通采购。');
        }
      });
    }

    document.getElementById('publishForm').addEventListener('submit', onPublishSubmit);

    var addButton = $('#addMaterialBtn');
    if (addButton) {
      addButton.addEventListener('click', function () {
        var rows = $all('#materialRows .material-form-row');
        if (rows.length >= 8) {
          showToast('一次最多填写 8 项材料需求。');
          return;
        }
        addMaterialRow();
      });
    }

    var fileInput = $('#publishBidFile');
    if (fileInput) {
      fileInput.addEventListener('change', updatePublishFileLabel);
    }

    if (!$('#materialRows').children.length) addMaterialRow();
    publishFormReady = true;
  }

  function categoryOptionsHtml(selected) {
    return '<option value="">请选择材料</option>' + Object.keys(CATALOG).map(function (category) {
      return '<option value="' + e(category) + '"' + (selected === category ? ' selected' : '') + '>' + e(category) + '</option>';
    }).join('');
  }

  function addMaterialRow(data) {
    data = data || {};
    var rowsEl = $('#materialRows');
    if (!rowsEl) return;
    var row = document.createElement('div');
    row.className = 'material-form-row';
    row.innerHTML =
      '<label class="form-field"><span>材料品类</span><select class="material-category" required>' + categoryOptionsHtml(data.category || '') + '</select></label>' +
      '<label class="form-field"><span>规格型号</span><input class="material-spec" type="text" placeholder="例如：HRB400" value="' + e(data.spec || '') + '"></label>' +
      '<label class="form-field"><span>数量</span><div class="input-with-unit"><input class="material-quantity" type="number" min="0.01" step="0.01" required placeholder="0" value="' + e(data.quantity || '') + '"><b class="material-unit">' + e(data.unit || '') + '</b></div></label>' +
      '<label class="form-field"><span>目标单价（可选）</span><input class="material-target" type="number" min="0" step="0.01" placeholder="元 / 单位" value="' + e(data.targetPrice || '') + '"></label>' +
      '<button class="icon-btn remove-material-row" type="button" data-action="remove-material-row" aria-label="移除这项材料"><svg class="icon"><use href="#i-trash"></use></svg></button>';
    rowsEl.appendChild(row);
  }

  function updateMaterialUnit(row) {
    var select = row.querySelector('.material-category');
    var category = select ? select.value : '';
    var unitEl = row.querySelector('.material-unit');
    if (unitEl) unitEl.textContent = category && CATALOG[category] ? CATALOG[category].unit : '';
  }

  function updatePublishFileLabel() {
    var fileInput = $('#publishBidFile');
    var label = $('#publishFileLabel');
    if (!fileInput || !label) return;
    var file = fileInput.files && fileInput.files[0];
    if (file) {
      label.textContent = file.name + (file.size ? ' · ' + fmtFileSize(file.size) : '');
    } else {
      label.textContent = '点击选择文件';
    }
  }

  function resetPublishForm() {
    var form = $('#publishForm');
    if (!form) return;
    form.reset();
    var citySelect = $('#publishCity');
    var stageSelect = $('#publishStage');
    var riskSelect = $('#publishRisk');
    var procurementSelect = $('#publishProcurementType');
    if (citySelect) citySelect.value = '';
    if (stageSelect) stageSelect.value = '';
    if (riskSelect) riskSelect.value = 'medium';
    if (procurementSelect) procurementSelect.value = 'normal';
    var deadline = $('#publishDeadline');
    if (deadline) deadline.value = addDaysISO(todayISO(), 30);
    var rows = $('#materialRows');
    if (rows) rows.innerHTML = '';
    addMaterialRow();
    updatePublishFileLabel();
  }

  function validateBidFile(file) {
    if (!file) return '请上传招标 / 竞标文件作为真实性凭证。';
    var ext = String(file.name || '').toLowerCase().match(/\.[^.]+$/);
    var allowed = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'];
    if (!ext || allowed.indexOf(ext[0]) === -1) return '仅支持 PDF、DOC、DOCX、JPG、JPEG、PNG 文件。';
    if (file.size > 10 * 1024 * 1024) return '文件不能超过 10MB。';
    return '';
  }

  function validateImageFile(file) {
    if (!file) return '请上传实物图片。';
    var ext = String(file.name || '').toLowerCase().match(/\.[^.]+$/);
    var allowed = ['.jpg', '.jpeg', '.png'];
    if (!ext || allowed.indexOf(ext[0]) === -1) return '货源图片仅支持 JPG、JPEG、PNG 格式。';
    if (file.size > 10 * 1024 * 1024) return '图片不能超过 10MB。';
    return '';
  }

  async function persistUploadFile(file) {
    var base = { name: file.name, size: file.size, type: file.type || '' };
    if (storageMode !== 'api') return base;
    var response = await fetch('/api/uploads?name=' + encodeURIComponent(file.name), {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    });
    if (!response.ok) {
      var detail = '文件上传失败';
      try {
        var errorData = await response.json();
        if (errorData && errorData.error) detail = errorData.error;
      } catch (error) { /* ignore */ }
      throw new Error(detail);
    }
    var stored = await response.json();
    base.storedName = stored.storedName;
    base.url = stored.url;
    return base;
  }

  async function persistBidFile(file) {
    var base = await persistUploadFile(file);
    base.verified = false;
    return base;
  }

  async function onPublishSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    if (form.dataset.submitting === '1') return;

    if (!form.checkValidity()) {
      form.reportValidity();
      showToast('请先完整填写必填项，并上传招标 / 竞标文件。');
      return;
    }

    var rows = $all('#materialRows .material-form-row');
    var materials = [];
    var invalidMaterial = false;

    rows.forEach(function (row) {
      var category = row.querySelector('.material-category').value;
      var spec = row.querySelector('.material-spec').value.trim();
      var quantity = Number(row.querySelector('.material-quantity').value);
      var targetValue = row.querySelector('.material-target').value;
      var targetPrice = targetValue === '' ? null : Number(targetValue);

      if (!category || !Number.isFinite(quantity) || quantity <= 0) {
        invalidMaterial = true;
        return;
      }
      var catalog = CATALOG[category] || { unit: '' };
      materials.push({
        category: category,
        spec: spec || category,
        quantity: round(quantity, 3),
        unit: catalog.unit || '',
        locked: 0,
        targetPrice: targetPrice !== null && Number.isFinite(targetPrice) && targetPrice > 0 ? round(targetPrice, 2) : null
      });
    });

    if (invalidMaterial || !materials.length) {
      showToast('请检查材料需求：至少填写一项材料，并填好品类与数量。');
      return;
    }

    var city = $('#publishCity').value;
    var projectName = $('#publishName').value.trim();
    var duplicateProject = store.projects.some(function (project) {
      return project && project.ownerId === currentOwnerId() &&
        duplicateText(project.name) === duplicateText(projectName) &&
        duplicateText(project.city) === duplicateText(city);
    });
    if (duplicateProject) {
      showToast('当前账号已经发布过同名同城市的项目，请勿重复发布。');
      return;
    }
    var deadline = $('#publishDeadline').value;
    var riskInput = $('#publishRisk');
    var riskLevel = riskInput ? riskInput.value : 'medium';
    if (!RISK_LEVELS[riskLevel]) riskLevel = 'medium';
    var procurementInput = $('#publishProcurementType');
    var procurementType = procurementInput && procurementInput.value === 'urgent' ? 'urgent' : 'normal';
    if (procurementType === 'urgent' && riskLevel === 'high') {
      showToast('高安全项目不能选择急售采购通道，请改为普通采购。');
      return;
    }
    if (deadline < todayISO()) {
      showToast('报价截止日期不能早于今天。');
      return;
    }

    var fileInput = $('#publishBidFile');
    var file = fileInput.files && fileInput.files[0];
    var fileError = validateBidFile(file);
    if (fileError) {
      showToast(fileError);
      return;
    }

    var submitButton = form.querySelector('button[type="submit"]');
    form.dataset.submitting = '1';
    if (submitButton) submitButton.disabled = true;

    try {
      // 服务模式下先上传标书内容，再写入项目数据。
      var bidFile = await persistBidFile(file);
      var projectId = uniqueId('proj');
      var project = {
        id: projectId,
        name: $('#publishName').value.trim(),
        city: city,
        province: provinceOfCity(city),
        district: $('#publishDistrict').value.trim(),
        stage: $('#publishStage').value,
        riskLevel: riskLevel,
        procurementType: procurementType,
        budgetWan: Number($('#publishBudget').value),
        ownerName: $('#publishOwner').value.trim(),
        description: $('#publishDescription').value.trim(),
        deadline: deadline,
        publishedAt: todayISO(),
        createdAt: new Date().toISOString(),
        verifiedAt: null,
        verified: false,
        hot: false,
        demo: false,
        createdByUser: true,
        ownerId: currentOwnerId(),
        createdBy: actorStamp().createdBy,
        createdByName: actorStamp().createdByName,
        tags: [],
        bidFiles: [bidFile],
        materials: materials.map(function (m, index) {
          m.id = 'mat-' + projectId + '-' + (index + 1);
          return m;
        })
      };

      store.projects.push(project);
      saveStore();
      resetPublishForm();
      renderPublish();
      showToast('项目已提交人工核验，核验通过后会出现在项目大厅。');
      window.setTimeout(function () {
        var section = $('.my-submissions');
        if (section) {
          var header = $('.site-header');
          var y = section.getBoundingClientRect().top + window.scrollY - (header ? header.getBoundingClientRect().height : 76) - 18;
          window.scrollTo({ top: Math.max(y, 0), behavior: 'smooth' });
        }
      }, 50);
    } catch (error) {
      showToast('标书上传失败：' + (error && error.message ? error.message : '请稍后重试。'));
    } finally {
      form.dataset.submitting = '';
      if (submitButton) submitButton.disabled = false;
    }
  }

  function renderPublish() {
    var list = store.projects.filter(function (p) {
      if (!p.createdByUser) return false;
      if (isAdmin()) return true;
      return (isEnterprise() || isIndividual()) && p.ownerId === currentOwnerId();
    }).sort(function (a, b) {
      return String(b.createdAt || b.publishedAt).localeCompare(String(a.createdAt || a.publishedAt));
    });

    var container = $('#mySubmissions');
    if (!container) return;

    if (!list.length) {
      container.innerHTML = '<div class="empty-state">' +
        '<span class="empty-icon"><svg class="icon"><use href="#i-file-check"></use></svg></span>' +
        '<h3>还没有提交记录</h3>' +
        '<p>填写上方表单并上传标书，提交后可以在这里体验人工核验与上线流程。</p>' +
        '</div>';
      return;
    }

    container.innerHTML = list.map(function (project) {
      var pending = !project.verified;
      return '<article class="pending-card">' +
        '<div>' +
        '<div class="tag-row">' +
        (pending ? '<span class="status-chip pending">待人工核验</span>' : '<span class="status-chip success"><svg class="icon"><use href="#i-shield-check"></use></svg>已核验上线</span>') +
        '<span class="tag soft">' + e(project.stage) + '</span>' +
        projectRiskTag(project) +
        '</div>' +
        '<h3>' + e(project.name) + '</h3>' +
        '<div class="project-meta"><span>' + e(project.province) + ' ' + e(project.city) + '</span><span>' + project.materials.length + ' 项材料</span><span>预算 ' + fmtBudget(project.budgetWan) + '</span><span>提交 ' + fmtDateTime(project.createdAt || project.publishedAt) + '</span></div>' +
        '</div>' +
        '<div class="pending-actions">' +
        (pending
          ? (isAdmin()
            ? '<button class="btn btn-primary btn-sm" type="button" data-action="verify-project" data-project-id="' + e(project.id) + '"><svg class="icon"><use href="#i-check"></use></svg>核验通过</button>'
            : '<span class="side-note">等待平台人工核验</span>')
          : '<button class="btn btn-outline btn-sm" type="button" data-action="open-project" data-project-id="' + e(project.id) + '">查看项目 <svg class="icon"><use href="#i-arrow"></use></svg></button>') +
        (project.verified && !isAdmin() ? '' : '<button class="text-link" type="button" data-action="delete-submission" data-project-id="' + e(project.id) + '">移除</button>') +
        '</div>' +
        '</article>';
    }).join('');
  }

  function verifyProject(projectId) {
    var project = findProject(projectId);
    if (!project) return;
    project.verified = true;
    project.verifiedAt = todayISO();
    if (project.bidFiles && project.bidFiles[0]) project.bidFiles[0].verified = true;
    saveStore();
    normalizeMatchSelection();
    renderCurrentView();
    showToast('核验通过，项目已上线项目大厅。');
  }

  function deleteSubmission(projectId) {
    var project = findProject(projectId);
    if (!project || !project.createdByUser) return;
    if (!isAdmin() && !((isEnterprise() || isIndividual()) && project.ownerId === currentOwnerId() && project.verified === false)) {
      showToast('账号只能移除自己提交的待核验项目。');
      return;
    }
    var scope = storageMode === 'api' ? '该操作会从服务端数据中移除。' : '该操作只在当前浏览器生效。';
    openConfirm(
      '移除提交记录',
      '将移除“' + project.name + '”及其材料需求。如果它已上线，也会从项目大厅中消失。' + scope,
      '确认移除',
      function () {
        store.projects = store.projects.filter(function (p) { return p.id !== projectId; });
        store.deals = store.deals.filter(function (d) { return d.projectId !== projectId; });
        store.quotes = store.quotes.filter(function (quote) { return quote && quote.projectId !== projectId; });
        if (state.selectedProjectId === projectId) {
          state.selectedProjectId = null;
          if (state.view === 'project') state.view = 'projects';
        }
        saveStore();
        normalizeMatchSelection();
        renderCurrentView();
        showToast('提交记录已移除。');
      }
    );
  }

  /* ---------------------------------------------------------
     Bid helper parser (demo rules, not a real LLM)
     --------------------------------------------------------- */
  function parseBidText(text) {
    var normalized = String(text || '').replace(/\r/g, '').trim();
    var result = {
      name: '',
      city: '',
      district: '',
      stage: '',
      budgetWan: null,
      materials: []
    };
    if (!normalized) return result;

    var nameMatch = normalized.match(/(?:项目名称|项目名|工程名称)[：:]\s*([^\n]+)/);
    if (nameMatch) result.name = nameMatch[1].trim();
    else {
      var firstLine = normalized.split('\n')[0].trim();
      if (firstLine.length <= 60 && !/预算|材料|项目地点|项目地点/.test(firstLine)) result.name = firstLine;
    }

    var city = Object.keys(CITIES).find(function (key) { return normalized.indexOf(key) > -1; });
    if (city) {
      result.city = city;
      var districts = (CITIES[city].districts || []).find(function (district) { return normalized.indexOf(district) > -1; });
      if (districts) result.district = districts;
    }

    var stage = STAGES.find(function (item) { return normalized.indexOf(item) > -1; });
    if (stage) result.stage = stage;

    var budgetMatch = normalized.match(/(?:预算|总投资|投资额)[^\d]{0,8}([\d,]+(?:\.\d+)?)\s*万/);
    if (budgetMatch) result.budgetWan = Number(budgetMatch[1].replace(/,/g, ''));

    var hits = [];
    Object.keys(CATALOG).forEach(function (category) {
      (CATALOG[category].keywords || []).forEach(function (keyword) {
        var index = normalized.indexOf(keyword);
        if (index > -1) hits.push({ category: category, keyword: keyword, index: index, length: keyword.length });
      });
    });
    hits.sort(function (a, b) { return b.length - a.length; });
    var chosenHits = [];
    hits.forEach(function (hit) {
      var overlaps = chosenHits.some(function (existing) {
        return hit.index < existing.index + existing.length && hit.index + hit.length > existing.index;
      });
      if (!overlaps) chosenHits.push(hit);
    });

    var seenCategories = {};
    chosenHits.sort(function (a, b) { return a.index - b.index; });
    chosenHits.forEach(function (hit) {
      if (seenCategories[hit.category]) return;
      var windowText = normalized.slice(hit.index, hit.index + 100);
      var qtyMatch = windowText.match(/(\d+(?:\.\d+)?)\s*(吨|t|m³|m3|立方米|平方米|㎡|平米|套|米|件|方)/i);
      if (!qtyMatch) return;
      var qty = Number(qtyMatch[1]);
      if (!Number.isFinite(qty) || qty <= 0) return;
      seenCategories[hit.category] = true;
      result.materials.push({
        category: hit.category,
        spec: extractSpec(hit.category, windowText),
        quantity: qty,
        unit: CATALOG[hit.category].unit,
        targetPrice: null
      });
    });

    return result;
  }

  function extractSpec(category, windowText) {
    var patterns = {
      '螺纹钢': /HRB\d{3}E?/i,
      '热轧钢筋': /HRB\d{3}E?/i,
      '商品混凝土': /C\d{2,3}/i,
      '高强螺栓': /M\d+/i,
      '彩涂卷': /\d+(?:\.\d+)?\s*mm/i,
      '防水卷材': /\d+(?:\.\d+)?\s*mm/i,
      '断桥铝门窗': /\d+\s*系列/i,
      '盘扣式脚手架': /(承插型|盘扣式)/i,
      '水泥': /P\.?O\s*42\.5/i
    };
    var pattern = patterns[category];
    if (!pattern) return '';
    var match = windowText.match(pattern);
    return match ? match[0] : '';
  }

  function fillBidExample() {
    var editor = $('#bidText');
    if (!editor) return;
    editor.value = '项目名称：杭州临平智能装备产业园三期\n项目地点：浙江杭州临平\n项目阶段：主体施工\n预算：3600万元\n材料需求：螺纹钢 HRB400 8000吨，商品混凝土 C35 50000m³，盘扣式脚手架 900吨。';
    editor.focus();
    showToast('已填入示例文本，可点击“识别并填入”。');
  }

  function applyParsedBid(result, mode, fallbackReason) {
    var materialCount = result && Array.isArray(result.materials) ? result.materials.length : 0;
    var fieldCount = 0;
    if (!result) {
      showToast('没有识别到可填入的字段。可以点击“填入示例”查看文本格式。');
      return;
    }

    if (result.name) { $('#publishName').value = result.name; fieldCount += 1; }
    if (result.city) { $('#publishCity').value = result.city; fieldCount += 1; }
    if (result.district) { $('#publishDistrict').value = result.district; fieldCount += 1; }
    if (result.stage) { $('#publishStage').value = result.stage; fieldCount += 1; }
    if (result.budgetWan) { $('#publishBudget').value = result.budgetWan; fieldCount += 1; }

    if (materialCount) {
      $('#materialRows').innerHTML = '';
      result.materials.forEach(function (material) {
        var unit = material.unit || (CATALOG[material.category] ? CATALOG[material.category].unit : '');
        addMaterialRow({ category: material.category, spec: material.spec, quantity: material.quantity, unit: unit });
      });
    }

    if (!fieldCount && !materialCount) {
      showToast('没有识别到可填入的字段。可以点击“填入示例”查看文本格式。');
      return;
    }
    var suffix = mode === 'llm' ? '服务端 AI 解析' : '本地规则解析';
    if (mode !== 'llm' && fallbackReason) suffix += '，' + fallbackReason;
    showToast('已识别并填入 ' + fieldCount + ' 个字段、' + materialCount + ' 项材料（' + suffix + '）。');
  }

  async function parseBidToForm() {
    var editor = $('#bidText');
    if (!editor) return;
    var text = editor.value.trim();
    if (!text) {
      showToast('请先粘贴招标 / 竞标文本，或点击“填入示例”。');
      return;
    }

    var button = $('#parseBidBtn');
    var originalHtml = button ? button.innerHTML : '';
    if (button) {
      button.disabled = true;
      button.textContent = '识别中…';
    }

    try {
      var result = null;
      var mode = 'rules';
      var reason = '';

      if (storageMode === 'api' && aiConfig.mode === 'llm') {
        try {
          var response = await fetch('/api/ai/parse-bid', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: text })
          });
          var data = await response.json();
          if (response.ok && data.mode === 'llm' && data.result) {
            result = data.result;
            mode = 'llm';
          } else {
            result = parseBidText(text);
            mode = 'rules';
            reason = (data && (data.reason || data.error)) || 'AI 未返回结果';
          }
        } catch (error) {
          result = parseBidText(text);
          reason = 'AI 调用失败';
        }
      } else {
        result = parseBidText(text);
      }

      applyParsedBid(result, mode, reason);
    } finally {
      if (button) {
        button.disabled = false;
        button.innerHTML = originalHtml;
      }
    }
  }

  /* ---------------------------------------------------------
     Modals
     --------------------------------------------------------- */
  function openOfferModal(projectId, materialId, supplierId, offerId) {
    if (!requireEnterpriseForAction(state.view === 'auth' ? 'home' : state.view)) return;
    var project = findProject(projectId);
    var supplier = findSupplier(supplierId);
    if (!project || !supplier) return;
    var material = project.materials.find(function (m) { return m.id === materialId; });
    if (!material) return;
    var offer = offerId
      ? (supplier.offers || []).find(function (o) { return o && o.id === offerId; })
      : bestOfferForMaterial(supplier, material, project);
    if (!offer || offerReviewStatus(supplier, offer) !== 'approved') {
      showToast('该供应商当前没有已核验的这款材料报价。');
      return;
    }
    if (!offerAllowedForProject(project, offer)) {
      showToast('该货源不符合当前项目的风险等级要求。');
      return;
    }
    var remaining = materialRemaining(material);
    if (remaining <= 0) {
      showToast('这项材料已经匹配完成。');
      return;
    }
    var maxQuantity = Math.min(remaining, offer.capacity);

    openModal(
      '<div class="modal-head"><span class="mini-kicker">SUPPLY LOCK</span><h2 id="modalTitle">锁定供货</h2>' +
      '<p>锁定后，项目该材料的进度会立即更新。这里只记录供货意向，不涉及付款、担保或交易。</p></div>' +
      '<div class="offer-summary">' +
      '<div><small>项目</small><strong>' + e(project.name) + '</strong></div>' +
      '<div><small>材料</small><strong>' + e(material.category) + ' · ' + e(material.spec) + '</strong></div>' +
      '<div><small>供应商</small><strong>' + e(supplier.name) + '</strong></div>' +
      '<div><small>当前还差</small><strong>' + fmtQty(remaining) + ' ' + e(material.unit) + '</strong></div>' +
      '</div>' +
      '<div class="tag-row" style="margin-bottom:14px">' +
      '<span class="tag ' + (offerListingType(offer) === 'urgent' ? 'urgent-tag' : 'soft') + '">' + e(offerListingInfo(offer).label) + '</span>' +
      '<span class="tag quality-tag quality-' + e(offerQualityGrade(offer)) + '">质量 ' + e(offerQualityGrade(offer)) + ' · ' + e(offerQualityInfo(offer).label) + '</span>' +
      (offer.urgentReason ? '<span class="tag soft">急售原因：' + e(offer.urgentReason) + '</span>' : '') +
      '</div>' +
      '<form id="offerForm" novalidate>' +
      '<div class="form-grid">' +
      '<label class="form-field"><span>供货数量 <em>*</em></span><input id="offerQuantity" type="number" min="0.01" max="' + maxQuantity + '" step="0.01" value="' + maxQuantity + '" required><small class="helper-text">可供 ' + fmtQty(offer.capacity) + ' ' + e(material.unit) + ' / 月，本次最多可锁定 ' + fmtQty(maxQuantity) + ' ' + e(material.unit) + '</small></label>' +
      '<label class="form-field"><span>供货单价（元 / ' + e(material.unit) + '）<em>*</em></span><input id="offerPrice" type="number" min="0.01" step="0.01" value="' + offer.price + '" required></label>' +
      '<label class="form-field"><span>预计交期（天）<em>*</em></span><input id="offerDays" type="number" min="0" step="1" value="' + offer.leadDays + '" required></label>' +
      '<label class="form-field"><span>备注</span><input id="offerNote" type="text" placeholder="可选，例如分批进场安排"></label>' +
      '</div>' +
      '<div class="modal-note"><svg class="icon"><use href="#i-info"></use></svg><span>演示版只更新平台演示进度。平台不设支付担保、不做资金池、不介入履约。</span></div>' +
      modalActions('取消', '确认锁定供货', 'offerConfirmBtn', 'submit') +
      '</form>'
    );

    var form = $('#offerForm');
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      var quantity = Number($('#offerQuantity').value);
      var price = Number($('#offerPrice').value);
      var days = Number($('#offerDays').value);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        showToast('请输入大于 0 的供货数量。');
        return;
      }
      if (quantity > maxQuantity + 0.0001) {
        showToast('供货数量不能超过当前还差数量与供应商月供能力。');
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        showToast('请输入有效的供货单价。');
        return;
      }
      if (!Number.isFinite(days) || days < 0) {
        showToast('请输入有效的预计交期。');
        return;
      }

      quantity = round(quantity, 3);
      material.locked = round(Math.min(material.quantity, material.locked + quantity), 3);
      store.deals.push({
        id: uniqueId('deal'),
        projectId: project.id,
        materialId: material.id,
        supplierId: supplier.id,
        quantity: quantity,
        unitPrice: round(price, 2),
        deliveryDays: Math.round(days),
        note: $('#offerNote').value.trim(),
        status: '已锁定',
        ownerId: currentOwnerId(),
        createdBy: actorStamp().createdBy,
        createdByName: actorStamp().createdByName,
        createdAt: new Date().toISOString()
      });
      saveStore();
      closeModal();
      normalizeMatchSelection();
      renderCurrentView();
      showToast('已锁定 ' + fmtQty(quantity) + ' ' + material.unit + '，项目进度已更新。');
    });
  }

  function openCreditModal(mode, companyId) {
    if (!requireSessionForAction(state.view === 'auth' ? 'home' : state.view)) return;
    if (!store.companies.length) {
      showToast('暂无可操作的企业信用档案。');
      return;
    }
    var isUpdate = mode === 'update';
    var types = isUpdate
      ? ['资质更新', '荣誉补充', '信息更正', '其他']
      : ['提供虚假资质', '供货违约', '拖欠款项', '质量问题', '其他'];
    var selected = companyId || state.selectedCompanyId || (store.companies[0] && store.companies[0].id) || '';
    var companyOptions = store.companies.map(function (c) {
      return '<option value="' + e(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + e(c.name) + ' · ' + e(c.city) + '</option>';
    }).join('');
    var typeOptions = types.map(function (type, index) { return '<option value="' + e(type) + '"' + (index === 0 ? ' selected' : '') + '>' + e(type) + '</option>'; }).join('');

    openModal(
      '<div class="modal-head"><span class="mini-kicker">' + (isUpdate ? 'CREDIT UPDATE' : 'REPORT') + '</span>' +
      '<h2 id="modalTitle">' + (isUpdate ? '申请更新信用档案' : '发起举报') + '</h2>' +
      '<p>' + (isUpdate ? '提交新的资质、荣誉或信息更正材料，平台人工核验后更新。' : '提交违规线索，平台人工核验属实后按规则公示与处理。') + '</p></div>' +
      '<form id="creditSubmitForm" novalidate>' +
      '<div class="form-grid">' +
      '<label class="form-field span-2"><span>' + (isUpdate ? '需要更新的企业' : '被举报企业') + ' <em>*</em></span><select id="creditSubmitCompany" required>' + companyOptions + '</select></label>' +
      '<label class="form-field span-2"><span>' + (isUpdate ? '更新类型' : '问题类型') + ' <em>*</em></span><select id="creditSubmitType" required>' + typeOptions + '</select></label>' +
      '<label class="form-field span-2"><span>情况说明 <em>*</em></span><textarea id="creditSubmitDescription" rows="4" required placeholder="' + (isUpdate ? '请说明需要补充、更新或更正的内容。' : '请描述事件经过、时间与涉及的材料 / 金额。') + '"></textarea></label>' +
      '<label class="form-field span-2"><span>证据或来源说明</span><input id="creditSubmitEvidence" type="text" placeholder="公告链接、材料名称或可核验说明（演示版不保存文件）"></label>' +
      '<label class="form-field"><span>联系人（可选）</span><input id="creditSubmitContact" type="text" placeholder="姓名"></label>' +
      '<label class="form-field"><span>手机号（可选）</span><input id="creditSubmitPhone" type="tel" placeholder="用于平台核验联系"></label>' +
      '</div>' +
      '<div class="modal-note"><svg class="icon"><use href="#i-info"></use></svg><span>' + (isUpdate ? '更新申请提交后状态为“待核验”。演示版不会自动修改信用档案。' : '举报线索提交后状态为“待核验”。演示版不会自动将企业列入黑名单。') + '</span></div>' +
      modalActions('取消', isUpdate ? '提交更新申请' : '提交线索', 'creditSubmitConfirmBtn', 'submit') +
      '</form>'
    );

    var form = $('#creditSubmitForm');
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      var companyIdValue = $('#creditSubmitCompany').value;
      var target = findCompany(companyIdValue);
      if (!target) {
        showToast('请选择企业。');
        return;
      }
      var submissionKind = isUpdate ? 'update' : 'report';
      var submissionType = $('#creditSubmitType').value;
      var description = $('#creditSubmitDescription').value.trim();
      var duplicateSubmission = store.creditSubmissions.some(function (item) {
        return item && item.status !== '已驳回' &&
          item.ownerId === currentOwnerId() &&
          item.kind === submissionKind &&
          item.companyId === companyIdValue &&
          item.type === submissionType &&
          duplicateText(item.description) === duplicateText(description);
      });
      if (duplicateSubmission) {
        showToast('当前账号已经提交过相同的信用线索，请勿重复提交。');
        return;
      }
      store.creditSubmissions.push({
        id: uniqueId('submission'),
        kind: submissionKind,
        companyId: companyIdValue,
        type: submissionType,
        description: description,
        evidence: $('#creditSubmitEvidence').value.trim(),
        contact: $('#creditSubmitContact').value.trim(),
        phone: $('#creditSubmitPhone').value.trim(),
        status: '待核验',
        ownerId: currentOwnerId(),
        createdBy: actorStamp().createdBy,
        createdByName: actorStamp().createdByName,
        createdAt: new Date().toISOString()
      });
      saveStore();
      closeModal();
      if (state.view === 'credit') renderCredit();
      else renderCurrentView();
      showToast(isUpdate ? '更新申请已提交，等待平台人工核验。' : '举报线索已提交，等待平台人工核验。');
    });
  }

  function openRecordModal(companyId, recordId) {
    var company = findCompany(companyId);
    if (!company) return;
    var record = (company.chamberRecords || []).find(function (r) { return r.id === recordId; });
    if (!record) return;
    var originalUrl = isHttpUrl(record.sourceUrl) ? record.sourceUrl : '';
    var intro = originalUrl
      ? company.name + ' 的商会公开记录。该记录已关联原始公告链接，请以发布机构原文为准。'
      : company.name + ' 的商会公开记录。当前为平台归档记录，正式归档时会补充原始公告链接与更新时间。';
    openModal(
      '<div class="modal-head"><span class="mini-kicker">' + e(recordTypeLabel(record.type)) + ' · 公开信息</span><h2 id="modalTitle">' + e(record.title) + '</h2>' +
      '<p>' + e(intro) + '</p></div>' +
      '<div class="offer-summary">' +
      '<div><small>发布来源</small><strong>' + e(record.source) + '</strong></div>' +
      '<div><small>发布日期</small><strong>' + fmtDate(record.date) + '</strong></div>' +
      '<div><small>公示期 / 有效期</small><strong>' + (record.validUntil ? fmtDate(record.validUntil) : '—') + '</strong></div>' +
      '<div><small>当前状态</small><strong>' + e(record.status) + '</strong></div>' +
      '</div>' +
      '<p class="confirm-copy">' + e(record.summary || '暂无补充说明。') + '</p>' +
      (originalUrl
        ? '<div class="record-source-link"><a class="btn btn-outline btn-sm" href="' + e(originalUrl) + '" target="_blank" rel="noopener noreferrer"><svg class="icon"><use href="#i-link"></use></svg>打开原始公告</a><span class="side-note">原文链接由公开页面解析后人工核对</span></div>'
        : '') +
      '<div class="modal-note"><svg class="icon"><use href="#i-info"></use></svg><span>平台只归档公开信息与人工核验结果，不收费删除或修改记录；原始公告以发布机构为准。</span></div>' +
      '<div class="modal-actions"><button class="btn btn-primary btn-sm" type="button" data-action="close-modal">知道了</button></div>'
    );
  }

  function openConfirm(title, description, confirmLabel, onConfirm) {
    openModal(
      '<div class="modal-head"><span class="mini-kicker">CONFIRM</span><h2 id="modalTitle">' + e(title) + '</h2></div>' +
      '<p class="confirm-copy">' + e(description) + '</p>' +
      '<div class="modal-actions"><button class="btn btn-outline btn-sm" type="button" data-action="close-modal">取消</button>' +
      '<button class="btn btn-primary btn-sm" type="button" id="confirmModalBtn">' + e(confirmLabel) + '</button></div>'
    );
    var button = $('#confirmModalBtn');
    if (button) {
      button.addEventListener('click', function () {
        closeModal(false);
        if (typeof onConfirm === 'function') onConfirm();
      });
    }
  }

  /* ---------------------------------------------------------
     Actions
     --------------------------------------------------------- */
  function openProject(projectId) {
    go('project', { projectId: projectId });
  }

  function openMatch(projectId, materialId) {
    go('match', { projectId: projectId, materialId: materialId });
  }

  function selectCompany(companyId) {
    if (!findCompany(companyId)) return;
    state.selectedCompanyId = companyId;
    state.chamberFilter = 'all';
    renderCredit();
    updateUrl();
    window.setTimeout(function () { scrollToSection('credit-profile'); }, 20);
  }

  function resetDemo() {
    store = normalizeStore(SEED);
    saveStore();
    state.projectFilters = freshProjectFilters();
    state.supplyFilters = freshSupplyFilters();
    state.creditSearch = '';
    state.creditVisibleCount = 12;
    state.chamberFilter = 'all';
    state.selectedCompanyId = findCompany('zhuheng') ? 'zhuheng' : (store.companies[0] ? store.companies[0].id : null);
    state.match = { projectId: null, materialId: null };
    if (state.view === 'project' && !findProject(state.selectedProjectId)) {
      state.selectedProjectId = null;
      state.view = 'projects';
    }
    normalizeMatchSelection();
    renderCurrentView();
    showToast('业务数据已清空。');
  }

  function handleAction(action, button) {
    switch (action) {
      case 'open-project':
        openProject(button.getAttribute('data-project-id'));
        break;
      case 'match-material':
        openMatch(button.getAttribute('data-project-id'), button.getAttribute('data-material-id'));
        break;
      case 'match-project': {
        var project = findProject(button.getAttribute('data-project-id'));
        var material = project ? project.materials.find(function (m) { return materialRemaining(m) > 0; }) : null;
        if (project && material) openMatch(project.id, material.id);
        break;
      }
      case 'open-offer':
        openOfferModal(button.getAttribute('data-project-id'), button.getAttribute('data-material-id'), button.getAttribute('data-supplier-id'), button.getAttribute('data-offer-id'));
        break;
      case 'open-quote':
        openQuoteModal(button.getAttribute('data-project-id'), button.getAttribute('data-material-id'));
        break;
      case 'open-company':
        go('credit', { companyId: button.getAttribute('data-company-id'), scrollTo: 'credit-profile' });
        break;
      case 'select-company':
        selectCompany(button.getAttribute('data-company-id'));
        break;
      case 'filter-chamber': {
        state.chamberFilter = button.getAttribute('data-filter') || 'all';
        var company = findCompany(state.selectedCompanyId);
        if (company) renderCreditChamber(company);
        break;
      }
      case 'open-report':
        openCreditModal('report', button.getAttribute('data-company-id'));
        break;
      case 'open-credit-update':
        openCreditModal('update', button.getAttribute('data-company-id'));
        break;
      case 'open-record':
        openRecordModal(button.getAttribute('data-company-id'), button.getAttribute('data-record-id'));
        break;
      case 'open-auth':
        openAuth();
        break;
      case 'open-jishou':
        openJishou();
        break;
      case 'open-sms-notify':
        openSmsNotifyModal(button.getAttribute('data-project-id'), button.getAttribute('data-material-id'));
        break;
      case 'logout':
        logout();
        break;
      case 'enterprise-refresh':
        enterpriseRefreshAction();
        break;
      case 'enterprise-cancel-registration':
        enterpriseCancelRegistration();
        break;
      case 'enterprise-member-approve':
        enterpriseMemberAction(button.getAttribute('data-user-id') || '', 'approve');
        break;
      case 'enterprise-member-reject':
        enterpriseMemberAction(button.getAttribute('data-user-id') || '', 'reject');
        break;
      case 'enterprise-request-approve':
        enterpriseRequestAction(button.getAttribute('data-request-id') || '', 'approve');
        break;
      case 'enterprise-request-reject':
        enterpriseRequestAction(button.getAttribute('data-request-id') || '', 'reject');
        break;
      case 'account-refresh':
        accountOverview = null;
        loadAccountOverview(true);
        break;
      case 'account-enterprise-exit':
        accountEnterpriseExit();
        break;
      case 'account-request-cancel':
        accountRequestCancel(button.getAttribute('data-request-id') || '');
        break;
      case 'account-invitation-accept':
        accountInvitationAction(button.getAttribute('data-request-id') || '', 'accept');
        break;
      case 'account-invitation-reject':
        accountInvitationAction(button.getAttribute('data-request-id') || '', 'reject');
        break;
      case 'admin-enterprise-approve':
        openAdminEnterpriseModal(button.getAttribute('data-enterprise-id') || '');
        break;
      case 'admin-enterprise-reject':
        rejectAdminEnterprise(button.getAttribute('data-enterprise-id') || '');
        break;
      case 'admin-application-approve':
        adminApplicationAction(button.getAttribute('data-user-id') || '', 'approve');
        break;
      case 'admin-application-reject':
        adminApplicationAction(button.getAttribute('data-user-id') || '', 'reject');
        break;
      case 'admin-revoke':
        adminRevokeAction(button.getAttribute('data-user-id') || '');
        break;
      case 'open-supplier-modal':
        openSupplierModal();
        break;
      case 'open-listing-modal':
        openListingModal(button.getAttribute('data-supplier-id') || '', button.getAttribute('data-offer-id') || '');
        break;
      case 'edit-listing':
        openListingModal(button.getAttribute('data-supplier-id') || '', button.getAttribute('data-offer-id') || '');
        break;
      case 'ai-polish-listing':
        polishListingWithAi(button);
        break;
      case 'delete-listing':
        deleteListing(button.getAttribute('data-supplier-id') || '', button.getAttribute('data-offer-id') || '');
        break;
      case 'approve-offer':
        approveOffer(button.getAttribute('data-supplier-id') || '', button.getAttribute('data-offer-id') || '');
        break;
      case 'reject-offer':
        rejectOffer(button.getAttribute('data-supplier-id') || '', button.getAttribute('data-offer-id') || '');
        break;
      case 'reset-supply-filters':
        resetSupplyFilters();
        break;
      case 'toggle-supply-filters': {
        var supplyPanel = $('#supplyFilterPanel');
        if (!supplyPanel) break;
        var supplyExpanded = supplyPanel.classList.toggle('is-expanded');
        button.setAttribute('aria-expanded', supplyExpanded ? 'true' : 'false');
        var supplyToggleLabel = button.querySelector('span');
        if (supplyToggleLabel) supplyToggleLabel.textContent = supplyExpanded ? '收起筛选' : '展开筛选';
        break;
      }
      case 'verify-supplier':
        verifySupplier(button.getAttribute('data-supplier-id'));
        break;
      case 'reject-supplier':
        rejectSupplier(button.getAttribute('data-supplier-id'));
        break;
      case 'verify-credit-submission':
        verifyCreditSubmission(button.getAttribute('data-submission-id'));
        break;
      case 'reject-credit-submission':
        rejectCreditSubmission(button.getAttribute('data-submission-id'));
        break;
      case 'reset-project-filters':
        resetProjectFilters();
        break;
      case 'toggle-project-filters': {
        var filterPanel = $('#projectFilterPanel');
        if (!filterPanel) break;
        var filterExpanded = filterPanel.classList.toggle('is-expanded');
        button.setAttribute('aria-expanded', filterExpanded ? 'true' : 'false');
        var filterToggleLabel = button.querySelector('span');
        if (filterToggleLabel) filterToggleLabel.textContent = filterExpanded ? '收起筛选' : '展开筛选';
        break;
      }
      case 'clear-credit-search': {
        state.creditSearch = '';
        state.creditVisibleCount = 12;
        var search = $('#creditSearch');
        if (search) search.value = '';
        renderCredit();
        updateUrl();
        break;
      }
      case 'load-more-companies':
        state.creditVisibleCount = (Number(state.creditVisibleCount) || 12) + 12;
        renderCreditDirectory();
        break;
      case 'verify-project':
        verifyProject(button.getAttribute('data-project-id'));
        break;
      case 'delete-submission':
        deleteSubmission(button.getAttribute('data-project-id'));
        break;
      case 'reset-demo': {
        if (!isAdmin()) {
          showToast('仅管理员可以清空业务数据。');
          break;
        }
        var scope = storageMode === 'api'
          ? '会清除服务端数据库中的项目、供应商、货源挂单、企业信用、报价、锁定供货、商会公告归档与举报 / 更新等业务数据；账号不会被删除。'
          : '会清除当前浏览器中的项目、供应商、货源挂单、企业信用、报价、锁定供货、举报 / 更新申请等业务数据；账号不会被删除。';
        openConfirm('清空业务数据', scope + '确定继续吗？', '确认清空', resetDemo);
        break;
      }
      case 'fill-bid-example':
        fillBidExample();
        break;
      case 'parse-bid':
        parseBidToForm();
        break;
      case 'remove-material-row': {
        var rows = $all('#materialRows .material-form-row');
        if (rows.length <= 1) {
          showToast('至少保留一项材料需求。');
          break;
        }
        var row = button.closest('.material-form-row');
        if (row) row.remove();
        break;
      }
      case 'close-modal':
        closeModal();
        break;
      default:
        break;
    }
  }

  /* ---------------------------------------------------------
     Events
     --------------------------------------------------------- */
  function bindEvents() {
    document.addEventListener('click', function (event) {
      var modalRoot = event.target.closest('#modalRoot');
      if (modalRoot && event.target === modalRoot) {
        closeModal();
        return;
      }

      var menuToggle = event.target.closest('#menuToggle');
      if (menuToggle) {
        var nav = $('#siteNav');
        var isOpen = nav.classList.toggle('is-open');
        menuToggle.classList.toggle('is-open', isOpen);
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        return;
      }

      var actionButton = event.target.closest('[data-action]');
      if (actionButton) {
        event.preventDefault();
        handleAction(actionButton.getAttribute('data-action'), actionButton);
        return;
      }

      var statusTab = event.target.closest('[data-project-status]');
      if (statusTab) {
        event.preventDefault();
        state.projectFilters.status = statusTab.getAttribute('data-project-status') || 'all';
        renderProjectList();
        return;
      }

      var scrollButton = event.target.closest('[data-scroll]');
      if (scrollButton) {
        event.preventDefault();
        $all('.credit-tab').forEach(function (tab) { tab.classList.toggle('is-active', tab === scrollButton); });
        closeMobileNav();
        scrollToSection(scrollButton.getAttribute('data-scroll'));
        return;
      }

      var navButton = event.target.closest('[data-nav]');
      if (navButton) {
        event.preventDefault();
        go(navButton.getAttribute('data-nav'));
        return;
      }

      if (!event.target.closest('#siteNav') && !event.target.closest('#menuToggle')) {
        closeMobileNav();
      }
    });

    document.addEventListener('change', function (event) {
      var target = event.target;

      if (target.closest('#supplyFilterPanel')) {
        var supplyCheckbox = target.closest('input[type="checkbox"]');
        if (!supplyCheckbox) return;
        var supplyGroup = supplyCheckbox.getAttribute('data-supply-filter-group');
        var supplyKey = supplyGroup === 'category' ? 'categories' : supplyGroup === 'province' ? 'provinces' : supplyGroup === 'type' ? 'types' : 'qualities';
        var supplyValue = supplyCheckbox.value;
        var supplyList = state.supplyFilters[supplyKey];
        if (supplyCheckbox.checked) {
          if (supplyList.indexOf(supplyValue) === -1) supplyList.push(supplyValue);
        } else {
          state.supplyFilters[supplyKey] = supplyList.filter(function (item) { return item !== supplyValue; });
        }
        renderSupplyList();
        return;
      }

      if (target.closest('#projectFilterPanel')) {
        var checkbox = target.closest('input[type="checkbox"]');
        if (!checkbox) return;
        var group = checkbox.getAttribute('data-filter-group');
        var key = group === 'province' ? 'provinces' : group === 'material' ? 'materials' : group === 'risk' ? 'risks' : 'stages';
        var value = checkbox.value;
        var list = state.projectFilters[key];
        if (checkbox.checked) {
          if (list.indexOf(value) === -1) list.push(value);
        } else {
          state.projectFilters[key] = list.filter(function (item) { return item !== value; });
        }
        renderProjectList();
        return;
      }

      if (target.id === 'projectSort') {
        state.projectFilters.sort = target.value;
        renderProjectList();
        return;
      }

      if (target.id === 'supplySort') {
        state.supplyFilters.sort = target.value;
        renderSupplyList();
        return;
      }

      if (target.id === 'matchProjectSelect') {
        state.match.projectId = target.value;
        state.match.materialId = null;
        normalizeMatchSelection();
        renderCurrentView();
        return;
      }

      if (target.id === 'matchMaterialSelect') {
        state.match.materialId = target.value;
        renderCurrentView();
        return;
      }

      if (target.id === 'publishBidFile') {
        updatePublishFileLabel();
        return;
      }

      if (target.classList.contains('material-category')) {
        var row = target.closest('.material-form-row');
        if (row) updateMaterialUnit(row);
        return;
      }
    });

    document.addEventListener('input', function (event) {
      var target = event.target;
      if (target.id === 'projectSearch') {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(function () {
          state.projectFilters.search = target.value.trim();
          renderProjectList();
        }, 160);
        return;
      }
      if (target.id === 'supplySearch') {
        window.clearTimeout(supplySearchTimer);
        supplySearchTimer = window.setTimeout(function () {
          state.supplyFilters.search = target.value.trim();
          renderSupplyList();
        }, 160);
        return;
      }
      if (target.id === 'creditSearch') {
        window.clearTimeout(creditSearchTimer);
        creditSearchTimer = window.setTimeout(function () {
          state.creditSearch = target.value.trim();
          state.creditVisibleCount = 12;
          var changed = ensureSelectedCompany();
          renderCreditDirectory();
          if (changed) {
            var company = findCompany(state.selectedCompanyId);
            if (company) {
              renderCreditMain(company);
              renderCreditSide(company);
            }
          }
          updateUrl();
        }, 160);
        return;
      }

      if (target.id === 'wbSourceUrl') {
        var finalUrl = $('#wbSourceFinalUrl');
        if (finalUrl) finalUrl.value = '';
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeModal();
        closeMobileNav();
      }
    });

    document.addEventListener('submit', function (event) {
      if (event.target.id === 'searchForm') {
        event.preventDefault();
        onHomeSearch();
      } else if (event.target.id === 'accountAdminApplyForm') {
        event.preventDefault();
        accountAdminApply();
      } else if (event.target.id === 'accountCreateEnterpriseForm') {
        event.preventDefault();
        accountEnterpriseCreate(event.target);
      } else if (event.target.id === 'accountJoinEnterpriseForm') {
        event.preventDefault();
        accountEnterpriseJoin(event.target);
      } else if (event.target.id === 'enterpriseInviteForm') {
        event.preventDefault();
        enterpriseInviteAction(event.target);
      } else if (event.target.id === 'enterpriseTransferForm') {
        event.preventDefault();
        enterpriseTransferAction(event.target);
      }
    });
  }

  function initHomeSearch() {
    var input = $('#searchInput');
    var form = $('#searchForm');
    if (!form || !input) return;

    $all('[data-search-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        currentSearchTab = tab.getAttribute('data-search-tab') || '项目';
        $all('[data-search-tab]').forEach(function (item) {
          item.classList.toggle('is-active', item === tab);
        });
        input.placeholder = PLACEHOLDERS[currentSearchTab] || PLACEHOLDERS['项目'];
      });
    });

    $all('[data-hot]').forEach(function (button) {
      button.addEventListener('click', function () {
        input.value = button.getAttribute('data-hot') || '';
        input.focus();
      });
    });
  }

  function onHomeSearch() {
    var input = $('#searchInput');
    if (!input) return;
    var query = input.value.trim();
    if (!query) {
      showToast('请先输入想找的项目、材料或供应商。');
      return;
    }

    if (currentSearchTab === '供应商') {
      state.creditSearch = query;
      state.selectedCompanyId = null;
      state.chamberFilter = 'all';
      go('credit', { search: query, selectFirst: true });
      if (state.view === 'credit') showToast('已按“' + query + '”筛选企业信用档案。');
      return;
    }

    if (currentSearchTab === '材料') {
      state.supplyFilters = freshSupplyFilters({ search: query });
      go('supply');
      if (state.view === 'supply') showToast('已按“' + query + '”筛选货源大厅。');
      return;
    }

    state.projectFilters = freshProjectFilters({ search: query });
    go('projects');
    if (state.view === 'projects') showToast('已按“' + query + '”筛选项目需求。');
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */
  function readInitialState() {
    var params = new URLSearchParams(window.location.search);
    var view = params.get('view');
    if (VIEWS.indexOf(view) === -1) view = 'home';

    state.view = view;

    if (view === 'project') {
      state.selectedProjectId = params.get('id');
      if (!findProject(state.selectedProjectId) || !findProject(state.selectedProjectId).verified) {
        state.view = 'projects';
        state.selectedProjectId = null;
      }
    }

    if (view === 'credit') {
      state.selectedCompanyId = params.get('credit');
      if (state.selectedCompanyId && !findCompany(state.selectedCompanyId)) state.selectedCompanyId = null;
    }

    if (view === 'match') {
      state.match.projectId = params.get('matchProject');
      state.match.materialId = params.get('matchMaterial');
      normalizeMatchSelection();
    }
  }

  function aiGreeting() {
    return '你好，我是寻建小寻，寻建平台的 AI 助手。可以问我平台怎么注册、怎么发布项目、怎么找供应商、信用分怎么看，也可以让我解释当前页面或帮你检查审核要点。';
  }

  function aiQuickPrompts() {
    if (state.view === 'project' && state.selectedProjectId) {
      return ['解释这个项目的材料清单', '风险等级和匹配逻辑怎么看', '这个项目找供应商要注意什么'];
    }
    if (state.view === 'supply') {
      return ['货源描述怎么写更清楚？', '质量等级和急售标识怎么看？', '我的货源怎么更容易被匹配？'];
    }
    if (state.view === 'credit') {
      return ['信用分怎么看？', '商会荣誉和违规记录怎么看？', '举报和更新线索有什么区别？'];
    }
    if (state.view === 'workbench' && isAdmin()) {
      return ['帮我梳理当前待审核队列', '项目核验重点是什么？', '企业审核要注意什么？'];
    }
    if (state.view === 'enterprise') {
      return ['企业负责人怎么审批新成员？', '企业审核状态有哪些？', '企业负责人共享哪些数据？'];
    }
    return ['平台怎么注册？', '怎么发布项目？', '怎么找供应商？', '信用分怎么看？'];
  }

  function renderAiSuggestions() {
    var box = $('#aiSuggestions');
    if (!box) return;
    box.innerHTML = '<span class="ai-suggestion-label">可以这样问</span>' +
      aiQuickPrompts().map(function (prompt) {
        return '<button class="ai-suggestion" type="button" data-ai-prompt="' + e(prompt) + '">' + e(prompt) + '</button>';
      }).join('');
  }

  function renderAiChat() {
    var box = $('#aiMessages');
    if (!box) return;
    var html = aiChatMessages.map(function (message) {
      var role = message.role === 'user' ? 'user' : message.role === 'error' ? 'error' : 'assistant';
      return '<div class="ai-message ai-message-' + role + '">' + e(message.content) + '</div>';
    }).join('');
    if (aiChatBusy) html += '<div class="ai-message ai-message-assistant is-typing">正在思考…</div>';
    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;
    var sendButton = $('#aiChatSend');
    if (sendButton) sendButton.disabled = aiChatBusy;
  }

  function openAiAssistant() {
    var panel = $('#aiAssistantPanel');
    var ball = $('#aiAssistantBall');
    if (!panel) return;
    panel.hidden = false;
    if (ball) ball.setAttribute('aria-expanded', 'true');
    renderAiSuggestions();
    if (!aiChatMessages.length) aiChatMessages.push({ role: 'assistant', content: aiGreeting() });
    renderAiChat();
    var input = $('#aiChatInput');
    if (input) window.setTimeout(function () { input.focus(); }, 30);
  }

  function closeAiAssistant() {
    var panel = $('#aiAssistantPanel');
    var ball = $('#aiAssistantBall');
    if (panel) panel.hidden = true;
    if (ball) ball.setAttribute('aria-expanded', 'false');
  }

  function toggleAiAssistant() {
    var panel = $('#aiAssistantPanel');
    if (panel && !panel.hidden) closeAiAssistant();
    else openAiAssistant();
  }

  function aiProjectContext(project) {
    return {
      name: project.name,
      city: project.city,
      district: project.district || '',
      stage: project.stage,
      riskLevel: project.riskLevel || 'medium',
      riskLabel: projectRiskLabel(project),
      procurementType: projectProcurementType(project),
      procurementLabel: projectProcurementLabel(project),
      budgetWan: project.budgetWan,
      status: projectStatus(project),
      deadline: project.deadline || '',
      remainingMaterials: projectRemainingCount(project),
      materials: (project.materials || []).slice(0, 12).map(function (material) {
        return {
          category: material.category,
          spec: material.spec || '',
          quantity: material.quantity,
          unit: material.unit || '',
          remaining: materialRemaining(material)
        };
      })
    };
  }

  function aiAdminQueueContext() {
    var pendingProjects = store.projects.filter(function (project) { return project.verified !== true; });
    var pendingSuppliers = store.suppliers.filter(function (supplier) { return supplier.verified === false; });
    var pendingOffers = getPendingListings();
    var pendingCredit = store.creditSubmissions.filter(function (submission) { return submission.status === '待核验'; });
    return {
      counts: {
        projects: pendingProjects.length,
        suppliers: pendingSuppliers.length,
        offers: pendingOffers.length,
        credit: pendingCredit.length
      },
      projects: pendingProjects.slice(0, 6).map(function (project) {
        return { name: project.name, city: project.city, stage: project.stage, riskLevel: project.riskLevel || 'medium', budgetWan: project.budgetWan, materials: (project.materials || []).length, ownerName: project.ownerName || '' };
      }),
      suppliers: pendingSuppliers.slice(0, 6).map(function (supplier) {
        return { name: supplier.name, city: supplier.city, verified: false, offers: (supplier.offers || []).length };
      }),
      offers: pendingOffers.slice(0, 6).map(function (item) {
        return { supplier: item.supplier.name, category: item.offer.category, spec: item.offer.spec || '', listingType: offerListingType(item.offer), qualityGrade: offerQualityGrade(item.offer), capacity: item.offer.capacity, price: item.offer.price };
      }),
      credit: pendingCredit.slice(0, 6).map(function (submission) {
        return { companyId: submission.companyId, kind: submission.kind, type: submission.type, description: submission.description || '' };
      })
    };
  }

  function collectAiPageContext() {
    if (!isAuthenticated()) return null;
    var context = { view: state.view, role: isAdmin() ? 'admin' : (isEnterprise() ? 'enterprise' : 'individual') };
    if (state.view === 'project' && state.selectedProjectId) {
      var project = findProject(state.selectedProjectId);
      if (project) context.project = aiProjectContext(project);
    }
    if (state.view === 'workbench' && isAdmin()) {
      context.adminQueue = aiAdminQueueContext();
    }
    if (state.view === 'supply' && isEnterpriseActive()) {
      context.ownListings = store.suppliers.filter(function (supplier) {
        return supplier && supplier.ownerId === currentOwnerId();
      }).reduce(function (list, supplier) {
        (supplier.offers || []).forEach(function (offer) {
          if (list.length < 8) list.push({
            supplier: supplier.name,
            category: offer.category,
            spec: offer.spec || '',
            listingType: offerListingType(offer),
            qualityGrade: offerQualityGrade(offer),
            reviewStatus: offerReviewStatus(supplier, offer),
            note: offer.note || ''
          });
        });
        return list;
      }, []);
    }
    if (state.view === 'enterprise' && enterpriseOverview && enterpriseOverview.enterprise) {
      context.enterprise = {
        name: enterpriseOverview.enterprise.name,
        creditCode: enterpriseOverview.enterprise.creditCode,
        status: enterpriseOverview.enterprise.status,
        creditGrade: enterpriseOverview.enterprise.creditGrade || null,
        creditScore: enterpriseOverview.enterprise.creditScore == null ? null : enterpriseOverview.enterprise.creditScore,
        membershipStatus: enterpriseOverview.me ? enterpriseOverview.me.membershipStatus : null,
        memberCount: (enterpriseOverview.members || []).length,
        pendingCount: enterpriseOverview.pendingCount || 0
      };
    }
    return context;
  }

  async function sendAiChatMessage(value) {
    var message = String(value || '').trim();
    if (!message || aiChatBusy) return;
    if (storageMode !== 'api') {
      aiChatMessages.push({ role: 'error', content: '离线单文件暂不支持 AI 助手；请通过服务模式访问网站。' });
      renderAiChat();
      return;
    }
    if (aiConfig.mode !== 'llm') {
      aiChatMessages.push({ role: 'error', content: 'AI 助手尚未配置。请管理员在服务端 .env 中配置 DeepSeek API Key 后刷新页面。' });
      renderAiChat();
      return;
    }
    var history = aiChatMessages.filter(function (item) {
      return item.role === 'user' || item.role === 'assistant';
    }).slice(-8).map(function (item) {
      return { role: item.role, content: item.content };
    });
    aiChatMessages.push({ role: 'user', content: message });
    aiChatBusy = true;
    var input = $('#aiChatInput');
    if (input) input.value = '';
    renderAiChat();
    try {
      var response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: message,
          history: history,
          context: collectAiPageContext()
        })
      });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || 'AI 服务暂时不可用');
      if (!data.reply) throw new Error('AI 服务未返回内容');
      aiChatMessages.push({ role: 'assistant', content: data.reply });
    } catch (error) {
      aiChatMessages.push({ role: 'error', content: '抱歉，AI 助手暂时不可用：' + (error.message || '请稍后重试') });
    } finally {
      aiChatBusy = false;
      renderAiChat();
      if (input) input.focus();
    }
  }

  async function polishListingWithAi(button) {
    if (!isEnterpriseActive()) {
      showToast('只有已激活的企业工作区可以使用 AI 润色货源描述。');
      return;
    }
    if (storageMode !== 'api') {
      showToast('离线单文件暂不支持 AI 润色。');
      return;
    }
    if (aiConfig.mode !== 'llm') {
      showToast('AI 助手尚未配置，请管理员在服务端配置 DeepSeek API Key。');
      return;
    }
    var read = function (selector) {
      var el = $(selector);
      return el ? String(el.value || '').trim() : '';
    };
    var supplierSelect = $('#listingSupplier');
    var listing = {
      supplierName: supplierSelect && supplierSelect.selectedOptions && supplierSelect.selectedOptions[0] ? supplierSelect.selectedOptions[0].textContent : '',
      category: read('#listingCategory'),
      spec: read('#listingSpec'),
      listingType: read('#listingType'),
      qualityGrade: read('#listingQuality'),
      capacity: read('#listingCapacity'),
      price: read('#listingPrice'),
      leadDays: read('#listingDays'),
      note: read('#listingNote'),
      urgentReason: read('#listingUrgentReason'),
      batchNo: read('#listingBatch'),
      warehouse: read('#listingWarehouse'),
      usageNote: read('#listingUsageNote'),
      testReport: read('#listingReport')
    };
    if (!Object.keys(listing).some(function (key) { return key !== 'supplierName' && key !== 'note' && listing[key]; })) {
      showToast('请先填写材料品类、规格、报价等货源信息。');
      return;
    }
    var originalHtml = button.innerHTML;
    button.disabled = true;
    button.textContent = '润色中…';
    try {
      var response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'polish', context: { listing: listing } })
      });
      var data = {};
      try { data = await response.json(); } catch (error) { /* ignore */ }
      if (!response.ok) throw new Error(data.error || 'AI 润色失败');
      var reply = String(data.reply || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (!reply) throw new Error('AI 没有返回内容');
      var noteInput = $('#listingNote');
      if (noteInput) noteInput.value = reply;
      showToast('已生成润色描述，可继续修改后再提交。');
    } catch (error) {
      showToast(error.message || 'AI 润色失败，请稍后重试。');
    } finally {
      if (document.body.contains(button)) {
        button.disabled = false;
        button.innerHTML = originalHtml;
      }
    }
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function updateHeroCarousel() {
    var slides = $all('[data-hero-slide]');
    if (!slides.length) return;
    var count = slides.length;
    heroCarouselIndex = ((heroCarouselIndex % count) + count) % count;
    slides.forEach(function (slide, index) {
      var active = index === heroCarouselIndex;
      var next = index === (heroCarouselIndex + 1) % count;
      var prev = index === (heroCarouselIndex + count - 1) % count;
      slide.classList.toggle('is-active', active);
      slide.classList.toggle('is-prev', prev);
      slide.classList.toggle('is-next', next);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      if (active) slide.removeAttribute('inert');
      else slide.setAttribute('inert', '');
    });
    $all('[data-hero-dot]').forEach(function (dot, index) {
      var active = index === heroCarouselIndex;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function startHeroCarousel() {
    window.clearInterval(heroCarouselTimer);
    heroCarouselTimer = null;
    if (prefersReducedMotion()) return;
    heroCarouselTimer = window.setInterval(function () {
      if (state.view !== 'home') return;
      setHeroSlide(heroCarouselIndex + 1, true);
    }, 3000);
  }

  function setHeroSlide(index, fromAuto) {
    var slides = $all('[data-hero-slide]');
    if (!slides.length) return;
    heroCarouselIndex = ((index % slides.length) + slides.length) % slides.length;
    updateHeroCarousel();
    if (!fromAuto) startHeroCarousel();
  }

  function initHeroCarousel() {
    if (heroCarouselReady) return;
    var root = $('#heroCarousel');
    if (!root) return;
    heroCarouselReady = true;
    root.addEventListener('wheel', function (event) {
      if (state.view !== 'home' || event.ctrlKey || event.metaKey) return;
      var delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (!delta) return;
      event.preventDefault();
      var now = Date.now();
      if (now - heroCarouselLastWheel < 320) return;
      heroCarouselLastWheel = now;
      setHeroSlide(heroCarouselIndex + (delta > 0 ? 1 : -1));
    }, { passive: false });
    root.addEventListener('click', function (event) {
      var dot = event.target.closest('[data-hero-dot]');
      if (dot) setHeroSlide(Number(dot.getAttribute('data-hero-dot')));
    });
    root.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      setHeroSlide(heroCarouselIndex + (event.key === 'ArrowRight' ? 1 : -1));
    });
    startHeroCarousel();
  }

  function initAiAssistant() {
    if (aiAssistantReady) return;
    var ball = $('#aiAssistantBall');
    var close = $('#aiPanelClose');
    var form = $('#aiChatForm');
    var input = $('#aiChatInput');
    var suggestions = $('#aiSuggestions');
    if (ball) ball.addEventListener('click', toggleAiAssistant);
    if (close) close.addEventListener('click', closeAiAssistant);
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        sendAiChatMessage(input ? input.value : '');
      });
    }
    if (input) {
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          sendAiChatMessage(input.value);
        }
      });
    }
    if (suggestions) {
      suggestions.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-ai-prompt]') : null;
        if (button) sendAiChatMessage(button.getAttribute('data-ai-prompt') || '');
      });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeAiAssistant();
    });
    aiAssistantReady = true;
  }

  async function init() {
    var bootstrapError = '';

    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      try {
        var response = await fetch('/api/bootstrap', { cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var data = await response.json();
        store = normalizeStore(data.state);
        stateVersion = Number(data.version) || 0;
        aiConfig = data.ai || { mode: 'rules', model: null, reason: '未配置 AI 接口' };
        authSession = normalizeAuthPayload(data.auth);
        storageMode = 'api';
      } catch (error) {
        bootstrapError = error && error.message ? error.message : '连接失败';
        storageMode = 'local';
        store = loadStore();
        aiConfig = { mode: 'rules', model: null, reason: '离线模式' };
        authSession = restoreLocalAuth();
      }
    } else {
      storageMode = 'local';
      store = loadStore();
      aiConfig = { mode: 'rules', model: null, reason: '离线模式' };
      authSession = restoreLocalAuth();
    }

    state = createInitialState();
    state.selectedCompanyId = findCompany('zhuheng') ? 'zhuheng' : (getVerifiedCompanies()[0] ? getVerifiedCompanies()[0].id : null);

    readInitialState();
    ensureSelectedCompany();
    normalizeMatchSelection();
    initPublishForm();
    initWorkbenchForm();
    initAuthForm();
    initHeroCarousel();
    initAiAssistant();
    bindEvents();
    initHomeSearch();
    applyStorageModeUi();
    applyAiModeUi();
    applyAuthUi();
    renderCurrentView();

    window.__XUNJIAN_SITE__ = {
      get store() { return store; },
      get state() { return state; },
      get storageMode() { return storageMode; },
      get aiConfig() { return aiConfig; },
      get auth() { return authSession; },
      render: renderCurrentView
    };

    if (bootstrapError) {
      showToast('未能连接服务端，已切换为离线本机模式。');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
