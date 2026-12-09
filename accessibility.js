// === START OF accessibility.js ===
(function () {
  // Konfigurasi Akun Admin
  const ADMIN_CREDENTIALS = {
    username: 'admin',
    password: 'weloveosismpktarunabakti'
  };

  // Konfigurasi Cloud Storage (Firebase Realtime Database URL)
  // Contoh: 'https://namaproject-default-rtdb.asia-southeast1.firebasedatabase.app'
  // Bisa juga diatur langsung lewat tombol "Atur Cloud" di halaman logins.html
  const DEFAULT_CLOUD_URL = 'https://osismpk2627tb-526a8-default-rtdb.asia-southeast1.firebasedatabase.app/';

  const STORAGE_KEYS = {
    theme: 'smptb_theme',
    fontSize: 'smptb_font_size',
    lineMode: 'smptb_line_mode',
    reduceMotion: 'smptb_motion',
    underlineLinks: 'smptb_underline',
    wideSpacing: 'smptb_spacing',
    highContrast: 'smptb_contrast',
    bionicReading: 'smptb_bionic_reading',
    readingRuler: 'smptb_reading_ruler',
    adminSession: 'smptb_admin_session',
    authSessions: 'smptb_admin_auth_sessions',
    activityLogs: 'smptb_admin_activity_logs',
    notesData: 'smptb_admin_notes_data',
    clientIpCache: 'smptb_client_ip_cache',
    cloudUrl: 'smptb_cloud_db_url'
  };

  const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  // ================= CLOUD STORAGE ENGINE =================
  function getCloudBaseUrl() {
    const saved = (localStorage.getItem(STORAGE_KEYS.cloudUrl) || DEFAULT_CLOUD_URL || '').trim();
    return saved.replace(/\/+$/, '');
  }

  function setCloudBaseUrl(url) {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    if (clean) {
      localStorage.setItem(STORAGE_KEYS.cloudUrl, clean);
    } else {
      localStorage.removeItem(STORAGE_KEYS.cloudUrl);
    }
    return clean;
  }

  function isCloudConfigured() {
    const url = getCloudBaseUrl();
    return /^https?:\/\/.+/i.test(url);
  }

  async function cloudFetchNode(nodeName) {
    const base = getCloudBaseUrl();
    if (!base) return null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${base}/smptb_admin/${nodeName}.json`, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return null;
    }
  }

  async function cloudSaveNode(nodeName, arrayData) {
    const base = getCloudBaseUrl();
    if (!base) return false;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${base}/smptb_admin/${nodeName}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(arrayData),
        signal: controller.signal
      });
      clearTimeout(timer);
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function syncAllFromCloud() {
    if (!isCloudConfigured()) return false;
    const [remoteSessions, remoteLogs, remoteNotes] = await Promise.all([
      cloudFetchNode('auth_sessions'),
      cloudFetchNode('activity_logs'),
      cloudFetchNode('notes')
    ]);

    if (Array.isArray(remoteSessions)) {
      localStorage.setItem(STORAGE_KEYS.authSessions, JSON.stringify(remoteSessions));
    }
    if (Array.isArray(remoteLogs)) {
      localStorage.setItem(STORAGE_KEYS.activityLogs, JSON.stringify(remoteLogs));
    }
    if (Array.isArray(remoteNotes)) {
      localStorage.setItem(STORAGE_KEYS.notesData, JSON.stringify(remoteNotes));
    }
    return true;
  }

  // ================= GENERATOR & VALIDASI LOGIN TOKEN =================
  function generateLoginToken() {
    const randomPart = Array.from(crypto.getRandomValues(new Uint8Array(12)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    const timePart = Date.now().toString(36).toUpperCase();
    return `SMPTB-${timePart}-${randomPart}`;
  }

  function getAdminSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.adminSession);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.username || !parsed.token) return null;
      if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
        localStorage.removeItem(STORAGE_KEYS.adminSession);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function hasValidLoginToken() {
    const session = getAdminSession();
    return Boolean(
      session &&
      typeof session.token === 'string' &&
      session.token.startsWith('SMPTB-') &&
      session.token.length >= 24
    );
  }

  function isAdminLoggedIn() {
    return hasValidLoginToken();
  }

  // ================= IP ADDRESS & ALGORITMA ACTIVE / INACTIVE =================
  async function getClientIp() {
    const cached = sessionStorage.getItem(STORAGE_KEYS.clientIpCache);
    if (cached) return cached;

    const endpoints = [
      'https://api.ipify.org?format=json',
      'https://api64.ipify.org?format=json'
    ];

    for (const url of endpoints) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (data && data.ip) {
            sessionStorage.setItem(STORAGE_KEYS.clientIpCache, data.ip);
            return data.ip;
          }
        }
      } catch (_) {
        // lanjut ke fallback berikutnya
      }
    }

    const fallbackIp = '127.0.0.1 (Local)';
    sessionStorage.setItem(STORAGE_KEYS.clientIpCache, fallbackIp);
    return fallbackIp;
  }

  function getDeviceSummary() {
    const ua = navigator.userAgent || '';
    let browser = 'Browser';
    if (ua.includes('Edg/')) browser = 'Edge';
    else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
    else if (ua.includes('Firefox/')) browser = 'Firefox';
    else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

    let os = 'Desktop';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    return `${browser} • ${os}`;
  }

  function formatTimestamp(dateObj) {
    const d = dateObj || new Date();
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function getLocalAuthSessions() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.authSessions) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  // Algoritma Deduplikasi IP:
  // Jika IP yang sama masih berstatus ACTIVE, perbarui sesi yang ada (tidak menambah baris baru).
  // Baris baru hanya dibuat jika belum ada sesi ACTIVE untuk IP tersebut.
  async function upsertActiveAuthSession(username, token, ip) {
    if (isCloudConfigured()) {
      const remote = await cloudFetchNode('auth_sessions');
      if (Array.isArray(remote)) {
        localStorage.setItem(STORAGE_KEYS.authSessions, JSON.stringify(remote));
      }
    }

    const sessions = getLocalAuthSessions();
    const nowText = formatTimestamp(new Date());
    const device = getDeviceSummary();

    const activeIdx = sessions.findIndex(
      (item) =>
        item &&
        item.status === 'ACTIVE' &&
        item.ip === ip &&
        item.username === username
    );

    if (activeIdx !== -1) {
      const existing = sessions[activeIdx];
      existing.token = token;
      existing.lastActive = nowText;
      existing.device = device;
      existing.loginCount = (Number(existing.loginCount) || 1) + 1;
      // Pindahkan ke paling atas tanpa membuat duplikat
      sessions.splice(activeIdx, 1);
      sessions.unshift(existing);
    } else {
      sessions.unshift({
        id: `SES-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        status: 'ACTIVE',
        username,
        ip,
        token,
        loginTime: nowText,
        lastActive: nowText,
        logoutTime: '-',
        device,
        loginCount: 1
      });
    }

    if (sessions.length > 200) sessions.length = 200;
    localStorage.setItem(STORAGE_KEYS.authSessions, JSON.stringify(sessions));
    await cloudSaveNode('auth_sessions', sessions);
  }

  // Mengubah status sesi ACTIVE menjadi INACTIVE saat Logout
  async function markAuthSessionInactive(session, targetId) {
    if (isCloudConfigured()) {
      const remote = await cloudFetchNode('auth_sessions');
      if (Array.isArray(remote)) {
        localStorage.setItem(STORAGE_KEYS.authSessions, JSON.stringify(remote));
      }
    }

    const sessions = getLocalAuthSessions();
    const nowText = formatTimestamp(new Date());
    let updated = false;

    sessions.forEach((item) => {
      if (!item || item.status !== 'ACTIVE') return;
      const matchById = targetId && item.id === targetId;
      const matchBySession =
        !targetId &&
        session &&
        (item.token === session.token || (item.ip === session.ip && item.username === session.username));

      if (matchById || matchBySession) {
        item.status = 'INACTIVE';
        item.logoutTime = nowText;
        item.lastActive = nowText;
        updated = true;
      }
    });

    if (updated) {
      localStorage.setItem(STORAGE_KEYS.authSessions, JSON.stringify(sessions));
      await cloudSaveNode('auth_sessions', sessions);
    }
  }

  async function recordActivityLog(category, action, detail) {
    try {
      const ip = await getClientIp();
      const session = getAdminSession();
      const page = window.location.pathname.split('/').pop() || 'index.html';
      const logs = JSON.parse(localStorage.getItem(STORAGE_KEYS.activityLogs) || '[]');

      logs.unshift({
        id: Date.now() + Math.random().toString(36).slice(2, 6),
        timestamp: formatTimestamp(new Date()),
        isoTime: new Date().toISOString(),
        actor: session ? session.username : 'Pengunjung',
        ip,
        page,
        category: category || 'Umum',
        action: action || 'Aktivitas',
        detail: detail || '-'
      });

      if (logs.length > 300) logs.length = 300;
      localStorage.setItem(STORAGE_KEYS.activityLogs, JSON.stringify(logs));
      if (isCloudConfigured()) {
        cloudSaveNode('activity_logs', logs);
      }
    } catch (_) {
      // abaikan jika storage penuh
    }
  }

  async function loginAdmin(username, password) {
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '').trim();

    if (
      cleanUser === ADMIN_CREDENTIALS.username &&
      cleanPass === ADMIN_CREDENTIALS.password
    ) {
      const ip = await getClientIp();
      const token = generateLoginToken();
      const sessionData = {
        username: cleanUser,
        token,
        loginTime: formatTimestamp(new Date()),
        expiresAt: Date.now() + 12 * 60 * 60 * 1000,
        ip
      };
      localStorage.setItem(STORAGE_KEYS.adminSession, JSON.stringify(sessionData));
      await upsertActiveAuthSession(cleanUser, token, ip);
      await recordActivityLog('Auth', 'Admin Login (ACTIVE)', `Admin "${cleanUser}" aktif dari IP ${ip}`);
      updateDrawerActiveStates();
      return { ok: true, session: sessionData };
    }

    return { ok: false, message: 'Username atau password salah.' };
  }

  async function logoutAdmin() {
    const session = getAdminSession();
    const uname = session ? session.username : ADMIN_CREDENTIALS.username;

    await markAuthSessionInactive(session, null);
    await recordActivityLog('Auth', 'Admin Logout (INACTIVE)', `Admin "${uname}" logout & mengakhiri sesi`);

    localStorage.removeItem(STORAGE_KEYS.adminSession);
    window.location.reload();
  }

  function navigateToAdminPage(targetHref) {
    const session = getAdminSession();
    if (!hasValidLoginToken() || !session) {
      localStorage.removeItem(STORAGE_KEYS.adminSession);
      updateDrawerActiveStates();
      openAdminLoginModal();
      return;
    }
    const url = `${targetHref}?token=${encodeURIComponent(session.token)}`;
    window.location.href = url;
  }

  // ================= CUSTOM STYLES AKSESIBILITAS =================
  function injectCustomA11yStyles() {
    if (document.getElementById('smptb-a11y-styles')) return;
    const style = document.createElement('style');
    style.id = 'smptb-a11y-styles';
    style.textContent = `
      html.a11y-underline a { text-decoration: underline !important; text-underline-offset: 3px; }
      html.a11y-spacing body { letter-spacing: 0.035em !important; word-spacing: 0.12em !important; line-height: 1.75 !important; }
      html.a11y-contrast body { filter: contrast(1.18); }
      html.a11y-line-blue .dynamic-line-bg { animation: none !important; background-color: #2563eb !important; }
      html.a11y-line-blue .dynamic-line-border { animation: none !important; border-color: rgba(37, 99, 235, 0.55) !important; }
      html.a11y-line-red .dynamic-line-bg { animation: none !important; background-color: #dc2626 !important; }
      html.a11y-line-red .dynamic-line-border { animation: none !important; border-color: rgba(220, 38, 38, 0.55) !important; }
      .smptb-bionic-word { font-weight: 800; }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function unlockPageScroll() {
    document.documentElement.style.overflowY = '';
    if (document.body) {
      document.body.style.overflow = '';
      document.body.style.overflowY = '';
    }
  }

  // ================= FITUR AKSESIBILITAS UTAMA =================
  function applyTheme(theme, logChange) {
    const selected = theme || localStorage.getItem(STORAGE_KEYS.theme) || 'system';
    localStorage.setItem(STORAGE_KEYS.theme, selected);
    const isDark = selected === 'dark' || (selected === 'system' && systemDarkQuery.matches);
    document.documentElement.classList.toggle('dark', isDark);
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Ubah Tema', `Tema diubah ke "${selected}"`);
  }

  function applyFontSize(size, logChange) {
    const selected = size || localStorage.getItem(STORAGE_KEYS.fontSize) || 'normal';
    const sizeMap = { normal: '16px', large: '18px', xlarge: '20px' };
    document.documentElement.style.fontSize = sizeMap[selected] || '16px';
    localStorage.setItem(STORAGE_KEYS.fontSize, selected);
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Ubah Ukuran Teks', `Ukuran teks: "${selected}"`);
  }

  function applyLineMode(mode, logChange) {
    const selected = mode || localStorage.getItem(STORAGE_KEYS.lineMode) || 'dynamic';
    document.documentElement.classList.remove('a11y-line-blue', 'a11y-line-red');
    if (selected === 'blue') document.documentElement.classList.add('a11y-line-blue');
    if (selected === 'red') document.documentElement.classList.add('a11y-line-red');
    localStorage.setItem(STORAGE_KEYS.lineMode, selected);
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Ubah Warna Garis', `Warna garis: "${selected}"`);
  }

  function applyReduceMotion(reduce, logChange) {
    const isReduce = typeof reduce === 'boolean'
      ? reduce
      : localStorage.getItem(STORAGE_KEYS.reduceMotion) === 'true';
    document.documentElement.classList.toggle('reduce-motion', isReduce);
    localStorage.setItem(STORAGE_KEYS.reduceMotion, String(isReduce));
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Kurangi Animasi', isReduce ? 'Diaktifkan' : 'Dimatikan');
  }

  function applyUnderlineLinks(enable, logChange) {
    const isEnable = typeof enable === 'boolean'
      ? enable
      : localStorage.getItem(STORAGE_KEYS.underlineLinks) === 'true';
    document.documentElement.classList.toggle('a11y-underline', isEnable);
    localStorage.setItem(STORAGE_KEYS.underlineLinks, String(isEnable));
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Garis Bawah Tautan', isEnable ? 'Diaktifkan' : 'Dimatikan');
  }

  function applyWideSpacing(enable, logChange) {
    const isEnable = typeof enable === 'boolean'
      ? enable
      : localStorage.getItem(STORAGE_KEYS.wideSpacing) === 'true';
    document.documentElement.classList.toggle('a11y-spacing', isEnable);
    localStorage.setItem(STORAGE_KEYS.wideSpacing, String(isEnable));
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Spasi Teks Lega', isEnable ? 'Diaktifkan' : 'Dimatikan');
  }

  function applyHighContrast(enable, logChange) {
    const isEnable = typeof enable === 'boolean'
      ? enable
      : localStorage.getItem(STORAGE_KEYS.highContrast) === 'true';
    document.documentElement.classList.toggle('a11y-contrast', isEnable);
    localStorage.setItem(STORAGE_KEYS.highContrast, String(isEnable));
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Kontras Tinggi', isEnable ? 'Diaktifkan' : 'Dimatikan');
  }

  function rebuildBionicReading() {
    if (!document.body) return;
    const isBionic = localStorage.getItem(STORAGE_KEYS.bionicReading) === 'true';
    const targets = document.querySelectorAll('main p, article p, section p, main li');

    targets.forEach((el) => {
      if (el.closest('#smptbA11yDrawer') || el.closest('#smptbAdminLoginModal')) return;

      if (!isBionic) {
        if (el.dataset.origHtml) {
          el.innerHTML = el.dataset.origHtml;
          delete el.dataset.origHtml;
        }
        return;
      }

      if (!el.dataset.origHtml) {
        el.dataset.origHtml = el.innerHTML;
      } else {
        el.innerHTML = el.dataset.origHtml;
      }

      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
      const textNodes = [];
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue && n.nodeValue.trim().length > 0) textNodes.push(n);
      }

      textNodes.forEach((tNode) => {
        const frag = document.createDocumentFragment();
        const tokens = tNode.nodeValue.split(/(\s+)/);
        tokens.forEach((tok) => {
          if (/^\s+$/.test(tok) || tok.length < 2) {
            frag.appendChild(document.createTextNode(tok));
          } else {
            const splitIdx = Math.ceil(tok.length * 0.45);
            const b = document.createElement('b');
            b.className = 'smptb-bionic-word';
            b.textContent = tok.slice(0, splitIdx);
            frag.appendChild(b);
            frag.appendChild(document.createTextNode(tok.slice(splitIdx)));
          }
        });
        tNode.parentNode.replaceChild(frag, tNode);
      });
    });
  }

  function applyBionicReading(enable, logChange) {
    const isEnable = typeof enable === 'boolean'
      ? enable
      : localStorage.getItem(STORAGE_KEYS.bionicReading) === 'true';
    localStorage.setItem(STORAGE_KEYS.bionicReading, String(isEnable));
    rebuildBionicReading();
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Bionic Reading', isEnable ? 'Diaktifkan' : 'Dimatikan');
  }

  let rulerMoveHandler = null;
  function applyReadingRuler(enable, logChange) {
    const isEnable = typeof enable === 'boolean'
      ? enable
      : localStorage.getItem(STORAGE_KEYS.readingRuler) === 'true';
    localStorage.setItem(STORAGE_KEYS.readingRuler, String(isEnable));

    if (document.body) {
      let ruler = document.getElementById('smptbReadingRuler');
      if (isEnable) {
        if (!ruler) {
          ruler = document.createElement('div');
          ruler.id = 'smptbReadingRuler';
          ruler.style.cssText = 'position:fixed;left:0;right:0;top:50%;height:34px;transform:translateY(-50%);pointer-events:none;z-index:45;background:rgba(37,99,235,0.10);border-top:1.5px solid rgba(37,99,235,0.5);border-bottom:1.5px solid rgba(37,99,235,0.5);transition:top 0.04s linear;';
          document.body.appendChild(ruler);
        }
        if (!rulerMoveHandler) {
          rulerMoveHandler = (e) => {
            const el = document.getElementById('smptbReadingRuler');
            if (el) el.style.top = `${e.clientY}px`;
          };
          window.addEventListener('mousemove', rulerMoveHandler, { passive: true });
        }
      } else {
        if (ruler) ruler.remove();
        if (rulerMoveHandler) {
          window.removeEventListener('mousemove', rulerMoveHandler);
          rulerMoveHandler = null;
        }
      }
    }
    updateDrawerActiveStates();
    if (logChange) recordActivityLog('Aksesibilitas', 'Garis Panduan Baca', isEnable ? 'Diaktifkan' : 'Dimatikan');
  }

  function resetAccessibility() {
    applyTheme('system', false);
    applyFontSize('normal', false);
    applyLineMode('dynamic', false);
    applyReduceMotion(false, false);
    applyUnderlineLinks(false, false);
    applyWideSpacing(false, false);
    applyHighContrast(false, false);
    applyBionicReading(false, false);
    applyReadingRuler(false, false);
    recordActivityLog('Aksesibilitas', 'Reset Pengaturan', 'Pengaturan aksesibilitas dikembalikan ke default');
  }

  function goBackPage(fallbackUrl) {
    if (document.referrer && document.referrer.includes(window.location.host) && window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = fallbackUrl || 'index.html';
    }
  }

  injectCustomA11yStyles();
  unlockPageScroll();
  applyTheme();
  applyFontSize();
  applyLineMode();
  applyReduceMotion();
  applyUnderlineLinks();
  applyWideSpacing();
  applyHighContrast();

  systemDarkQuery.addEventListener('change', () => {
    if ((localStorage.getItem(STORAGE_KEYS.theme) || 'system') === 'system') {
      applyTheme('system', false);
    }
  });

  // ================= UPDATE TAMPILAN DRAWER =================
  function updateDrawerActiveStates() {
    const drawer = document.getElementById('smptbA11yDrawer');
    if (!drawer) return;

    const loggedIn = isAdminLoggedIn();
    const session = getAdminSession();
    const currentTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'system';
    const currentFont = localStorage.getItem(STORAGE_KEYS.fontSize) || 'normal';
    const currentLine = localStorage.getItem(STORAGE_KEYS.lineMode) || 'dynamic';

    const adminBadge = document.getElementById('a11yAdminStatusBadge');
    const adminGuestBox = document.getElementById('a11yAdminGuestBox');
    const adminMenuBox = document.getElementById('a11yAdminMenuBox');
    const adminInfoText = document.getElementById('a11yAdminInfoText');
    const adminTokenText = document.getElementById('a11yAdminTokenText');

    if (adminBadge) {
      if (loggedIn) {
        adminBadge.textContent = 'ACTIVE';
        adminBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800';
      } else {
        adminBadge.textContent = 'Terkunci';
        adminBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700';
      }
    }

    if (adminGuestBox) adminGuestBox.classList.toggle('hidden', loggedIn);
    if (adminMenuBox) adminMenuBox.classList.toggle('hidden', !loggedIn);
    if (adminInfoText && session) {
      adminInfoText.textContent = `${session.username} • IP: ${session.ip}`;
    }
    if (adminTokenText && session) {
      adminTokenText.textContent = `Token: ${session.token}`;
    }

    drawer.querySelectorAll('[data-theme-opt]').forEach((btn) => {
      const active = btn.getAttribute('data-theme-opt') === currentTheme;
      btn.className = active
        ? 'px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white border border-blue-600 shadow-sm cursor-pointer transition'
        : 'px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer transition';
    });

    drawer.querySelectorAll('[data-font-opt]').forEach((btn) => {
      const active = btn.getAttribute('data-font-opt') === currentFont;
      btn.className = active
        ? 'px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white border border-blue-600 shadow-sm cursor-pointer transition'
        : 'px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer transition';
    });

    drawer.querySelectorAll('[data-line-opt]').forEach((btn) => {
      const val = btn.getAttribute('data-line-opt');
      const active = val === currentLine;
      const activeColor = val === 'red' ? 'bg-red-600 border-red-600' : 'bg-blue-600 border-blue-600';
      btn.className = active
        ? `px-3 py-2 rounded-xl text-xs font-bold ${activeColor} text-white border shadow-sm cursor-pointer transition`
        : 'px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer transition';
    });

    function styleToggle(btnId, active) {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(active));
      btn.className = active
        ? 'w-11 h-6 rounded-full bg-blue-600 p-0.5 transition-colors cursor-pointer flex items-center justify-end shrink-0'
        : 'w-11 h-6 rounded-full bg-slate-300 dark:bg-slate-700 p-0.5 transition-colors cursor-pointer flex items-center justify-start shrink-0';
    }

    styleToggle('a11yMotionToggle', localStorage.getItem(STORAGE_KEYS.reduceMotion) === 'true');
    styleToggle('a11yUnderlineToggle', localStorage.getItem(STORAGE_KEYS.underlineLinks) === 'true');
    styleToggle('a11ySpacingToggle', localStorage.getItem(STORAGE_KEYS.wideSpacing) === 'true');
    styleToggle('a11yContrastToggle', localStorage.getItem(STORAGE_KEYS.highContrast) === 'true');
    styleToggle('a11yBionicToggle', localStorage.getItem(STORAGE_KEYS.bionicReading) === 'true');
    styleToggle('a11yRulerToggle', localStorage.getItem(STORAGE_KEYS.readingRuler) === 'true');
  }

  // ================= MODAL LOGIN ADMIN =================
  function openAdminLoginModal() {
    const modal = document.getElementById('smptbAdminLoginModal');
    const backdrop = document.getElementById('smptbAdminLoginBackdrop');
    const card = document.getElementById('smptbAdminLoginCard');
    const userInput = document.getElementById('adminUsernameInput');
    const passInput = document.getElementById('adminPasswordInput');
    const errorMsg = document.getElementById('adminLoginError');
    const visBtn = document.getElementById('toggleAdminPassVisBtn');
    const ipPreview = document.getElementById('adminModalIpPreview');

    if (!modal || !backdrop || !card || !userInput || !passInput) return;

    userInput.value = '';
    passInput.value = '';
    passInput.type = 'password';
    if (visBtn) visBtn.textContent = 'Lihat';
    if (errorMsg) errorMsg.classList.add('hidden');

    if (ipPreview) {
      ipPreview.textContent = 'Mendeteksi IP...';
      getClientIp().then((ip) => {
        ipPreview.textContent = ip;
      });
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    requestAnimationFrame(() => {
      backdrop.style.opacity = '1';
      card.style.opacity = '1';
      card.style.transform = 'scale(1)';
      userInput.focus();
    });
  }

  function closeAdminLoginModal() {
    const modal = document.getElementById('smptbAdminLoginModal');
    const backdrop = document.getElementById('smptbAdminLoginBackdrop');
    const card = document.getElementById('smptbAdminLoginCard');
    if (!modal || !backdrop || !card) return;

    backdrop.style.opacity = '0';
    card.style.opacity = '0';
    card.style.transform = 'scale(0.95)';

    setTimeout(() => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }, 220);
  }

function showLoginSuccessLoadingOverlay() {
    if (document.getElementById('smptbLoginLoadingOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'smptbLoginLoadingOverlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity 0.2s ease;';
    overlay.innerHTML = `
      <div style="background:#1e293b;border:1px solid #334155;color:#f8fafc;border-radius:20px;padding:24px 28px;max-width:300px;width:100%;text-align:center;box-shadow:0 20px 40px rgba(0,0,0,0.45);">
        <div style="width:40px;height:40px;margin:0 auto 14px;border:3.5px solid rgba(148,163,184,0.3);border-top-color:#3b82f6;border-radius:50%;animation:smptbSpin 0.75s linear infinite;"></div>
        <p style="font-size:14px;font-weight:800;margin:0 0 4px;">Login Berhasil</p>
        <p style="font-size:12px;color:#94a3b8;margin:0;">Menyiapkan sesi... &amp; memuat ulang...</p>
      </div>
      <style>@keyframes smptbSpin{to{transform:rotate(360deg);}}</style>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
    });
  }

  async function submitAdminLoginForm(e) {
    if (e) e.preventDefault();
    const userInput = document.getElementById('adminUsernameInput');
    const passInput = document.getElementById('adminPasswordInput');
    const errorMsg = document.getElementById('adminLoginError');
    const submitBtn = document.getElementById('adminLoginSubmitBtn');
    if (!userInput || !passInput) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Memverifikasi...';
    }

    const result = await loginAdmin(userInput.value, passInput.value);

    if (result.ok) {
      closeAdminLoginModal();
      showLoginSuccessLoadingOverlay();
      setTimeout(() => {
        window.location.reload();
      }, 900);
    } else {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Masuk Admin';
      }
      if (errorMsg) {
        errorMsg.textContent = result.message || 'Username atau password salah.';
        errorMsg.classList.remove('hidden');
      }
      passInput.focus();
      passInput.select();
    }
  }

  // ================= DRAWER AKSESIBILITAS =================
  function openAccessibilityDrawer() {
    const wrapper = document.getElementById('smptbA11yDrawer');
    const backdrop = document.getElementById('smptbA11yBackdrop');
    const panel = document.getElementById('smptbA11yPanel');
    const openBtn = document.getElementById('openMenuBtn');
    if (!wrapper || !backdrop || !panel) return;

    updateDrawerActiveStates();
    wrapper.classList.remove('hidden');
    document.documentElement.style.overflowY = 'hidden';
    if (openBtn) openBtn.setAttribute('aria-expanded', 'true');

    requestAnimationFrame(() => {
      backdrop.style.opacity = '1';
      panel.style.transform = 'translateX(0)';
    });
  }

  function closeAccessibilityDrawer() {
    const wrapper = document.getElementById('smptbA11yDrawer');
    const backdrop = document.getElementById('smptbA11yBackdrop');
    const panel = document.getElementById('smptbA11yPanel');
    const openBtn = document.getElementById('openMenuBtn');
    if (!wrapper || !backdrop || !panel) return;

    backdrop.style.opacity = '0';
    panel.style.transform = 'translateX(100%)';
    unlockPageScroll();
    if (openBtn) openBtn.setAttribute('aria-expanded', 'false');

    setTimeout(() => {
      wrapper.classList.add('hidden');
    }, 280);
  }

  function initDrawerUI() {
    if (document.getElementById('smptbA11yDrawer')) return;

    unlockPageScroll();
    window.addEventListener('pagehide', unlockPageScroll);

    if (localStorage.getItem(STORAGE_KEYS.readingRuler) === 'true') applyReadingRuler(true, false);
    if (localStorage.getItem(STORAGE_KEYS.bionicReading) === 'true') rebuildBionicReading();

    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    recordActivityLog('Navigasi', 'Buka Halaman', `Mengakses halaman ${currentPage}`);

    const navItems = [
      { label: 'Beranda', href: 'index.html', badge: '↗' },
      { label: 'Halaman OSIS', href: 'index-osis.html', badge: '↗' },
      { label: 'Halaman MPK', href: 'index-mpk.html', badge: '↗' },
    ];

    const navLinksHTML = navItems.map((item) => {
      const isCurrent = currentPage === item.href;
      const activeCls = isCurrent
        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 font-bold'
        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 font-semibold';
      return `<a href="${item.href}" class="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition ${activeCls}"><span>${item.label}</span><span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">${item.badge}</span></a>`;
    }).join('');

    const adminPages = [
      { label: 'NOTES', desc: 'Catatan & Memo Admin', href: 'notes.html', badge: 'Token' },
      { label: 'LOGS', desc: 'Riwayat Aktivitas & IP', href: 'logs.html', badge: 'Token' },
      { label: 'LOGINS', desc: 'Sesi ACTIVE / INACTIVE Cloud', href: 'logins.html', badge: 'Token' }
    ];

    const adminButtonsHTML = adminPages.map((item) => {
      const isCurrent = currentPage === item.href;
      const activeCls = isCurrent
        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300'
        : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-500';
      return `
        <button type="button" data-admin-target="${item.href}" class="w-full text-left flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${activeCls}">
          <div>
            <p class="text-xs font-extrabold tracking-wide">${item.label}</p>
            <p class="text-[10px] text-slate-500 dark:text-slate-400">${item.desc}</p>
          </div>
          <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">${item.badge} →</span>
        </button>
      `;
    }).join('');

    const drawerAndModalHTML = `
      <div id="smptbA11yDrawer" role="dialog" aria-modal="true" aria-label="Menu Navigasi dan Aksesibilitas" class="fixed inset-0 z-50 hidden">
        <div id="smptbA11yBackdrop" style="opacity: 0; transition: opacity 0.28s ease;" class="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"></div>
        <aside id="smptbA11yPanel" style="transform: translateX(100%); transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);" class="fixed top-0 right-0 bottom-0 h-dvh w-full max-w-sm bg-white dark:bg-slate-900 border-l-2 border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden z-10">
          <div class="h-1.5 w-full dynamic-line-bg shrink-0"></div>
          <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
            <div>
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">Navigasi &amp; Tampilan</span>
              <h2 class="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">Menu &amp; Aksesibilitas</h2>
            </div>
            <button id="closeA11yDrawerBtn" type="button" aria-label="Tutup Menu" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/60 text-slate-600 dark:text-slate-300 hover:text-red-600 flex items-center justify-center transition cursor-pointer">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>

          <div id="smptbA11yScrollBody" style="overflow-y: auto; -webkit-overflow-scrolling: touch;" class="flex-1 min-h-0 overscroll-contain p-5 space-y-6">
            <div class="space-y-2.5">
              <p class="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Navigasi Halaman</p>
              <div class="space-y-2">${navLinksHTML}</div>
            </div>

            <hr class="border-slate-200 dark:border-slate-800">

            <div class="space-y-2.5">
              <p class="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Tema Tampilan</p>
              <div class="grid grid-cols-3 gap-2">
                <button type="button" data-theme-opt="light">Terang</button>
                <button type="button" data-theme-opt="dark">Gelap</button>
                <button type="button" data-theme-opt="system">Sistem</button>
              </div>
            </div>

            <div class="space-y-2.5">
              <p class="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Ukuran Teks</p>
              <div class="grid grid-cols-3 gap-2">
                <button type="button" data-font-opt="normal">Normal</button>
                <button type="button" data-font-opt="large">Besar</button>
                <button type="button" data-font-opt="xlarge">Ekstra</button>
              </div>
            </div>

            <div class="space-y-2.5">
              <p class="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Warna Garis</p>
              <div class="grid grid-cols-3 gap-2">
                <button type="button" data-line-opt="dynamic">Dinamis</button>
                <button type="button" data-line-opt="blue">Biru</button>
                <button type="button" data-line-opt="red">Merah</button>
              </div>
            </div>

            <div class="space-y-2.5">
              <p class="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">Kenyamanan Baca</p>

              <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div>
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Kurangi Animasi</p>
                  <p class="text-[10px] text-slate-500 dark:text-slate-400">Matikan efek gerak &amp; transisi</p>
                </div>
                <button id="a11yMotionToggle" type="button" aria-pressed="false" aria-label="Kurangi Animasi"><span class="w-5 h-5 rounded-full bg-white shadow block"></span></button>
              </div>

              <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div>
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Garis Bawah Tautan</p>
                  <p class="text-[10px] text-slate-500 dark:text-slate-400">Perjelas semua link yang bisa diklik</p>
                </div>
                <button id="a11yUnderlineToggle" type="button" aria-pressed="false" aria-label="Garis Bawah Tautan"><span class="w-5 h-5 rounded-full bg-white shadow block"></span></button>
              </div>

              <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div>
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Spasi Teks Lega</p>
                  <p class="text-[10px] text-slate-500 dark:text-slate-400">Renggangkan jarak huruf &amp; baris</p>
                </div>
                <button id="a11ySpacingToggle" type="button" aria-pressed="false" aria-label="Spasi Teks Lega"><span class="w-5 h-5 rounded-full bg-white shadow block"></span></button>
              </div>

              <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div>
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Kontras Tinggi</p>
                  <p class="text-[10px] text-slate-500 dark:text-slate-400">Tajamkan warna teks &amp; elemen</p>
                </div>
                <button id="a11yContrastToggle" type="button" aria-pressed="false" aria-label="Kontras Tinggi"><span class="w-5 h-5 rounded-full bg-white shadow block"></span></button>
              </div>

              <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div>
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Bionic Reading</p>
                  <p class="text-[10px] text-slate-500 dark:text-slate-400">Tebalkan awal kata agar lebih fokus</p>
                </div>
                <button id="a11yBionicToggle" type="button" aria-pressed="false" aria-label="Bionic Reading"><span class="w-5 h-5 rounded-full bg-white shadow block"></span></button>
              </div>

              <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div>
                  <p class="text-xs font-bold text-slate-800 dark:text-slate-100">Garis Panduan Baca</p>
                  <p class="text-[10px] text-slate-500 dark:text-slate-400">Garis bantu baca mengikuti kursor</p>
                </div>
                <button id="a11yRulerToggle" type="button" aria-pressed="false" aria-label="Garis Panduan Baca"><span class="w-5 h-5 rounded-full bg-white shadow block"></span></button>
              </div>
            </div>

            <hr class="border-slate-200 dark:border-slate-800">

            <!-- PANEL ADMIN (LOGIN TOKEN + 3 TOMBOL ADMIN) -->
            <div class="rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 p-4 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5">
                  <span class="w-7 h-7 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"/></svg>
                  </span>
                  <span class="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">Panel Admin</span>
                </div>
                <span id="a11yAdminStatusBadge" class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700">Terkunci</span>
              </div>

              <div id="a11yAdminGuestBox" class="space-y-3">
                <p class="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Login Admin untuk mendapatkan <strong>Token Sesi</strong>.
                </p>
                <button id="openAdminLoginBtn" type="button" class="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition cursor-pointer">
                  Login Admin
                </button>
              </div>

              <div id="a11yAdminMenuBox" class="hidden space-y-3">
                <div class="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/70 space-y-0.5">
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Status Sesi: ACTIVE</p>
                  <p id="a11yAdminInfoText" class="text-[11px] font-mono text-slate-700 dark:text-slate-200">admin • IP: -</p>
                  <p id="a11yAdminTokenText" class="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 break-all">Token: -</p>
                </div>

                <div class="space-y-2">
                  ${adminButtonsHTML}
                </div>

                <button id="adminLogoutBtn" type="button" class="w-full py-2 px-3 rounded-xl text-xs font-extrabold bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-950 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/70 transition cursor-pointer">
                  Logout Admin (Refresh)
                </button>
              </div>
            </div>
          </div>

          <div class="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 shrink-0">
            <button id="a11yResetBtn" type="button" class="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-red-500 hover:text-red-600 transition cursor-pointer">Reset Pengaturan ke Default</button>
          </div>
        </aside>
      </div>

      <!-- POP-UP MODAL LOGIN ADMIN -->
      <div id="smptbAdminLoginModal" role="dialog" aria-modal="true" aria-labelledby="adminLoginModalTitle" class="fixed inset-0 z-[60] hidden items-center justify-center p-4 sm:p-6">
        <div id="smptbAdminLoginBackdrop" style="opacity: 0; transition: opacity 0.22s ease;" class="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"></div>
        <div id="smptbAdminLoginCard" style="opacity: 0; transform: scale(0.95); transition: opacity 0.22s ease, transform 0.22s ease;" class="relative z-10 w-full max-w-sm bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
          <div class="h-1.5 w-full dynamic-line-bg"></div>
          <form id="adminLoginForm" class="p-6 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-2xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 flex items-center justify-center shrink-0">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/></svg>
                </div>
                <div>
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">Otentikasi Token Admin</span>
                  <h3 id="adminLoginModalTitle" class="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">Login Admin</h3>
                </div>
              </div>
              <button id="closeAdminLoginBtn" type="button" aria-label="Tutup pop-up login" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 text-slate-500 hover:text-red-600 flex items-center justify-center transition cursor-pointer shrink-0">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>

            <div class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
              <span class="font-semibold text-slate-500 dark:text-slate-400">IP Tercatat:</span>
              <span id="adminModalIpPreview" class="font-mono font-bold text-slate-800 dark:text-slate-200">Mendeteksi...</span>
            </div>

            <div class="space-y-3">
              <div class="space-y-1">
                <label for="adminUsernameInput" class="block text-xs font-bold text-slate-700 dark:text-slate-300">Username</label>
                <input id="adminUsernameInput" type="text" autocomplete="username" required placeholder="Masukkan username admin..." class="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:outline-none text-sm text-slate-900 dark:text-white">
              </div>

              <div class="space-y-1">
                <label for="adminPasswordInput" class="block text-xs font-bold text-slate-700 dark:text-slate-300">Password</label>
                <div class="relative">
                  <input id="adminPasswordInput" type="password" autocomplete="current-password" required placeholder="Masukkan password admin..." class="w-full pl-3.5 pr-14 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 focus:border-blue-600 focus:outline-none text-sm text-slate-900 dark:text-white">
                  <button id="toggleAdminPassVisBtn" type="button" aria-label="Tampilkan atau sembunyikan password" class="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-1 text-[11px] font-bold text-slate-500 hover:text-blue-600 dark:text-slate-400 cursor-pointer">Lihat</button>
                </div>
              </div>

              <p id="adminLoginError" class="hidden text-xs font-bold text-red-600 dark:text-red-400">Username atau password salah.</p>
            </div>

            <div class="flex items-center justify-end gap-2.5 pt-1">
              <button id="cancelAdminLoginBtn" type="button" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer">Batal</button>
              <button id="adminLoginSubmitBtn" type="submit" class="px-5 py-2 rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition cursor-pointer">Masuk Admin</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', drawerAndModalHTML);

    const openBtn = document.getElementById('openMenuBtn');
    if (openBtn) {
      openBtn.setAttribute('aria-expanded', 'false');
      openBtn.setAttribute('aria-controls', 'smptbA11yDrawer');
      openBtn.addEventListener('click', openAccessibilityDrawer);
    }

    document.getElementById('closeA11yDrawerBtn')?.addEventListener('click', closeAccessibilityDrawer);
    document.getElementById('smptbA11yBackdrop')?.addEventListener('click', closeAccessibilityDrawer);

    document.getElementById('openAdminLoginBtn')?.addEventListener('click', openAdminLoginModal);
    document.getElementById('adminLogoutBtn')?.addEventListener('click', logoutAdmin);

    document.querySelectorAll('[data-admin-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-admin-target');
        if (target) navigateToAdminPage(target);
      });
    });

    document.getElementById('closeAdminLoginBtn')?.addEventListener('click', closeAdminLoginModal);
    document.getElementById('cancelAdminLoginBtn')?.addEventListener('click', closeAdminLoginModal);
    document.getElementById('smptbAdminLoginBackdrop')?.addEventListener('click', closeAdminLoginModal);
    document.getElementById('adminLoginForm')?.addEventListener('submit', submitAdminLoginForm);

    document.getElementById('toggleAdminPassVisBtn')?.addEventListener('click', (e) => {
      const input = document.getElementById('adminPasswordInput');
      if (!input) return;
      const isPass = input.type === 'password';
      input.type = isPass ? 'text' : 'password';
      e.currentTarget.textContent = isPass ? 'Sembunyi' : 'Lihat';
    });

    document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
      btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-theme-opt'), true));
    });

    document.querySelectorAll('[data-font-opt]').forEach((btn) => {
      btn.addEventListener('click', () => applyFontSize(btn.getAttribute('data-font-opt'), true));
    });

    document.querySelectorAll('[data-line-opt]').forEach((btn) => {
      btn.addEventListener('click', () => applyLineMode(btn.getAttribute('data-line-opt'), true));
    });

    document.getElementById('a11yMotionToggle')?.addEventListener('click', () => {
      applyReduceMotion(!(localStorage.getItem(STORAGE_KEYS.reduceMotion) === 'true'), true);
    });
    document.getElementById('a11yUnderlineToggle')?.addEventListener('click', () => {
      applyUnderlineLinks(!(localStorage.getItem(STORAGE_KEYS.underlineLinks) === 'true'), true);
    });
    document.getElementById('a11ySpacingToggle')?.addEventListener('click', () => {
      applyWideSpacing(!(localStorage.getItem(STORAGE_KEYS.wideSpacing) === 'true'), true);
    });
    document.getElementById('a11yContrastToggle')?.addEventListener('click', () => {
      applyHighContrast(!(localStorage.getItem(STORAGE_KEYS.highContrast) === 'true'), true);
    });
    document.getElementById('a11yBionicToggle')?.addEventListener('click', () => {
      applyBionicReading(!(localStorage.getItem(STORAGE_KEYS.bionicReading) === 'true'), true);
    });
    document.getElementById('a11yRulerToggle')?.addEventListener('click', () => {
      applyReadingRuler(!(localStorage.getItem(STORAGE_KEYS.readingRuler) === 'true'), true);
    });

    document.getElementById('a11yResetBtn')?.addEventListener('click', resetAccessibility);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const loginModal = document.getElementById('smptbAdminLoginModal');
        const drawer = document.getElementById('smptbA11yDrawer');
        if (loginModal && !loginModal.classList.contains('hidden')) closeAdminLoginModal();
        else if (drawer && !drawer.classList.contains('hidden')) closeAccessibilityDrawer();
      }
    });

    updateDrawerActiveStates();
  }

  function verifyAdminPageToken() {
    const session = getAdminSession();
    if (!hasValidLoginToken() || !session) return false;

    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    if (urlToken) {
      if (urlToken !== session.token) return false;
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    return true;
  }

  window.smptbAdmin = {
    isLoggedIn: isAdminLoggedIn,
    hasValidToken: hasValidLoginToken,
    verifyPageToken: verifyAdminPageToken,
    navigate: navigateToAdminPage,
    getSession: getAdminSession,
    getClientIp,
    recordActivityLog,
    logout: logoutAdmin,
    openLoginModal: openAdminLoginModal,
    markSessionInactive: markAuthSessionInactive,
    cloud: {
      getUrl: getCloudBaseUrl,
      setUrl: setCloudBaseUrl,
      isConfigured: isCloudConfigured,
      fetchNode: cloudFetchNode,
      saveNode: cloudSaveNode,
      syncAll: syncAllFromCloud
    },
    keys: STORAGE_KEYS
  };

  window.applyTheme = applyTheme;
  window.applyFontSize = applyFontSize;
  window.applyLineMode = applyLineMode;
  window.applyReduceMotion = applyReduceMotion;
  window.applyUnderlineLinks = applyUnderlineLinks;
  window.applyWideSpacing = applyWideSpacing;
  window.applyHighContrast = applyHighContrast;
  window.applyBionicReading = applyBionicReading;
  window.applyReadingRuler = applyReadingRuler;
  window.resetAccessibility = resetAccessibility;
  window.goBackPage = goBackPage;
  window.openAccessibilityDrawer = openAccessibilityDrawer;
  window.closeAccessibilityDrawer = closeAccessibilityDrawer;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDrawerUI);
  } else {
    initDrawerUI();
  }
})();
// === END OF accessibility.js ===
