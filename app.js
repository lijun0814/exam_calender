(function () {
  "use strict";

  const STORAGE_KEY = "exam_calendar_planner_v1";
  const UI_STORAGE_KEY = "exam_calendar_ui_v1";
  const STOPWATCH_STORAGE_KEY = "exam_calendar_stopwatch_v1";
  const DEVICE_ID_KEY = "exam_calendar_device_id_v1";
  const CLOUD_PUSH_DEBOUNCE_MS = 500;

  const PASTEL_COLORS = [
    { hex: "#F6C8C7", name: "로즈" },
    { hex: "#FAD7B8", name: "피치" },
    { hex: "#F7E5A3", name: "버터" },
    { hex: "#CBE7C7", name: "세이지" },
    { hex: "#BCE3DA", name: "민트" },
    { hex: "#C3DDF9", name: "스카이" },
    { hex: "#CED5FA", name: "페리윙클" },
    { hex: "#DFCCF5", name: "라벤더" },
    { hex: "#F5CBE2", name: "블러썸" },
    { hex: "#D9DCE3", name: "실버" }
  ];

  const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

  // =========================================================================
  // Date Utilities (Local timezone safe, never UTC shift)
  // =========================================================================
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(key, delta) {
    const dt = parseDateKey(key);
    dt.setDate(dt.getDate() + delta);
    return toDateKey(dt);
  }

  function diffDays(fromKey, toKey) {
    const a = parseDateKey(fromKey);
    const b = parseDateKey(toKey);
    return Math.round((b - a) / 86400000);
  }

  function formatDisplayDate(key) {
    const dt = parseDateKey(key);
    return `${dt.getMonth() + 1}월 ${dt.getDate()}일 (${WEEKDAY_KO[dt.getDay()]})`;
  }

  function formatShortDate(key) {
    if (!key) return "";
    const dt = parseDateKey(key);
    return `${dt.getMonth() + 1}/${dt.getDate()}(${WEEKDAY_KO[dt.getDay()]})`;
  }

  function formatDotDate(key) {
    if (!key) return "";
    return key.replace(/-/g, ".");
  }

  function formatMinutes(totalMinutes) {
    const mins = Math.max(0, Math.floor(Number(totalMinutes) || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  }

  function formatMobileMinutes(totalMinutes) {
    const mins = Math.max(0, Math.floor(Number(totalMinutes) || 0));
    if (mins <= 0) return "";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h${String(m).padStart(2, "0")}`;
  }

  function getStudyHeatLevel(minutes) {
    if (!minutes || minutes <= 0) return 0;
    if (minutes < 120) return 1;
    if (minutes < 240) return 2;
    if (minutes < 360) return 3;
    return 4;
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // =========================================================================
  // Seed Data & State Persistence
  // =========================================================================
  function createDefaultState() {
    const today = new Date();
    const todayKey = toDateKey(today);
    const examStart = addDays(todayKey, 8);
    const examEnd = addDays(todayKey, 11);

    const subKor = uid("sub");
    const subMath = uid("sub");
    const subEng = uid("sub");
    const subSci = uid("sub");

    const examId = uid("exam");

    return {
      version: 1,
      activeExamId: examId,
      exams: [
        {
          id: examId,
          name: "2학기 기말고사 대비",
          startDate: examStart,
          endDate: examEnd,
          subjects: [
            {
              id: subKor,
              name: "국어",
              color: "#F6C8C7",
              examDate: examStart,
              scopes: [
                { id: uid("scp"), title: "교과서 3단원 문학 정리", done: true },
                { id: uid("scp"), title: "학교 학습지 1~4장 복습", done: false },
                { id: uid("scp"), title: "기출 문제집 오답 정리", done: false }
              ]
            },
            {
              id: subMath,
              name: "수학",
              color: "#C3DDF9",
              examDate: addDays(examStart, 1),
              scopes: [
                { id: uid("scp"), title: "개념원리 중단원 연습문제", done: true },
                { id: uid("scp"), title: "학교 프린트 고난도 15문항", done: false },
                { id: uid("scp"), title: "서술형 대비 2회독", done: false }
              ]
            },
            {
              id: subEng,
              name: "영어",
              color: "#CBE7C7",
              examDate: addDays(examStart, 2),
              scopes: [
                { id: uid("scp"), title: "본문 5~6과 빈칸 암기", done: true },
                { id: uid("scp"), title: "모의고사 변형 20지문 해석", done: false }
              ]
            },
            {
              id: subSci,
              name: "통합과학",
              color: "#DFCCF5",
              examDate: examEnd,
              scopes: [
                { id: uid("scp"), title: "생명·지구파트 개념노트", done: false },
                { id: uid("scp"), title: "완자 핵심 문제 풀기", done: false }
              ]
            }
          ],
          days: {
            [addDays(todayKey, -2)]: {
              studyMinutes: 210,
              memo: "수학 공식 유도 과정까지 다시 확인함.",
              todos: [
                { id: uid("td"), subjectId: subMath, title: "개념원리 중단원 연습문제", done: true },
                { id: uid("td"), subjectId: subKor, title: "교과서 3단원 문학 정리", done: true }
              ]
            },
            [addDays(todayKey, -1)]: {
              studyMinutes: 285,
              memo: "영어 본문 구문 분석이 생각보다 오래 걸렸다.",
              todos: [
                { id: uid("td"), subjectId: subEng, title: "본문 5~6과 빈칸 암기", done: true },
                { id: uid("td"), subjectId: subSci, title: "생명파트 개념노트 1회독", done: true }
              ]
            },
            [todayKey]: {
              studyMinutes: 150,
              memo: "오답노트 위주로 빠르게 회독하기!",
              todos: [
                { id: uid("td"), subjectId: subKor, title: "학교 학습지 1~4장 복습", done: false },
                { id: uid("td"), subjectId: subMath, title: "학교 프린트 고난도 15문항", done: true },
                { id: uid("td"), subjectId: subEng, title: "모의고사 변형 20지문 해석", done: false }
              ]
            },
            [addDays(todayKey, 1)]: {
              studyMinutes: 0,
              memo: "",
              todos: [
                { id: uid("td"), subjectId: subSci, title: "완자 핵심 문제 풀기", done: false }
              ]
            }
          }
        }
      ]
    };
  }

  function normalizeState(raw) {
    if (!raw || !Array.isArray(raw.exams) || raw.exams.length === 0) {
      return null;
    }
    const exams = raw.exams
      .filter((ex) => ex && typeof ex.name === "string")
      .map((ex) => ({
        id: ex.id || uid("exam"),
        name: ex.name.trim() || "이름 없는 시험",
        startDate: /^\d{4}-\d{2}-\d{2}$/.test(ex.startDate) ? ex.startDate : toDateKey(new Date()),
        endDate: /^\d{4}-\d{2}-\d{2}$/.test(ex.endDate) ? ex.endDate : toDateKey(new Date()),
        subjects: Array.isArray(ex.subjects)
          ? ex.subjects.map((s) => ({
              id: s.id || uid("sub"),
              name: String(s.name || "과목").trim(),
              color: s.color || PASTEL_COLORS[0].hex,
              examDate: /^\d{4}-\d{2}-\d{2}$/.test(s.examDate || "") ? s.examDate : "",
              scopes: Array.isArray(s.scopes)
                ? s.scopes.map((sc) => ({
                    id: sc.id || uid("scp"),
                    title: String(sc.title || "").trim(),
                    done: Boolean(sc.done)
                  })).filter((sc) => sc.title.length > 0)
                : []
            }))
          : [],
        days: ex.days && typeof ex.days === "object" ? normalizeDays(ex.days) : {}
      }));

    if (exams.length === 0) return null;

    const activeExamId = exams.some((e) => e.id === raw.activeExamId)
      ? raw.activeExamId
      : exams[0].id;

    return {
      version: 1,
      activeExamId,
      exams
    };
  }

  function normalizeDays(daysObj) {
    const clean = {};
    for (const [k, v] of Object.entries(daysObj)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== "object") continue;
      const entry = {
        studyMinutes: Math.max(0, Math.min(1440, Math.floor(Number(v.studyMinutes) || 0))),
        memo: typeof v.memo === "string" ? v.memo : "",
        todos: Array.isArray(v.todos)
          ? v.todos
              .filter((t) => t && typeof t.title === "string" && t.title.trim())
              .map((t) => ({
                id: t.id || uid("td"),
                subjectId: t.subjectId || "",
                title: t.title.trim(),
                done: Boolean(t.done)
              }))
          : []
      };
      if (v.subjectMinutes && typeof v.subjectMinutes === "object") {
        const cleanSubjectMinutes = {};
        for (const [subKey, mins] of Object.entries(v.subjectMinutes)) {
          const m = Math.max(0, Math.min(1440, Math.floor(Number(mins) || 0)));
          if (m > 0) cleanSubjectMinutes[subKey] = m;
        }
        if (Object.keys(cleanSubjectMinutes).length > 0) {
          entry.subjectMinutes = cleanSubjectMinutes;
        }
      }
      clean[k] = entry;
    }
    return clean;
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const normalized = normalizeState(parsed);
        if (normalized) return normalized;
      }
    } catch (_) {
      // Fallback to default state if storage is malformed
    }
    const seed = createDefaultState();
    saveState(seed, { skipCloud: true });
    return seed;
  }

  function saveState(nextState = state, options = {}) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_) {
      showToast("브라우저 저장 공간에 저장하지 못했습니다.");
    }
    if (!options.skipCloud) {
      scheduleCloudPush();
    }
  }

  // =========================================================================
  // App State & Helpers
  // =========================================================================
  let state = loadState();
  const todayKey = toDateKey(new Date());
  let selectedDateKey = todayKey;
  let calendarYear = new Date().getFullYear();
  let calendarMonth = new Date().getMonth(); // 0-indexed
  let editingTodoId = null;
  let selectedSwatchHex = PASTEL_COLORS[0].hex;
  const uiPrefs = loadUiPrefs();
  let leftPanelHidden = Boolean(uiPrefs.leftPanelHidden);
  let currentTheme = uiPrefs.theme === "dark" ? "dark" : "light";
  const expandedSubjectIds = new Set();
  let selectedTodoSubjectId = null;

  // =========================================================================
  // Cloud Sync & Auth State (Supabase)
  // =========================================================================
  const deviceId = getOrCreateDeviceId();
  let supabaseClient = null;
  let isCloudConfigured = false;
  let currentUser = null;
  let syncStatus = "local";
  let lastCloudUpdatedAt = null;
  let pushDebounceTimer = null;
  let hasPendingCloudPush = false;
  let realtimeChannel = null;
  let isSyncInFlight = false;

  function getOrCreateDeviceId() {
    try {
      const existing = localStorage.getItem(DEVICE_ID_KEY);
      if (existing) return existing;
      const created = (window.crypto && typeof window.crypto.randomUUID === "function")
        ? `dev_${window.crypto.randomUUID()}`
        : uid("dev");
      localStorage.setItem(DEVICE_ID_KEY, created);
      return created;
    } catch (_) {
      return uid("dev");
    }
  }

  function isNewerTimestamp(candidateIso, currentIso) {
    if (!candidateIso) return false;
    const candidateMs = new Date(candidateIso).getTime();
    if (!Number.isFinite(candidateMs)) return false;
    if (!currentIso) return true;
    const currentMs = new Date(currentIso).getTime();
    if (!Number.isFinite(currentMs)) return true;
    return candidateMs > currentMs;
  }

  function setSyncStatus(nextStatus) {
    syncStatus = nextStatus;
    const badge = document.getElementById("syncStatusBadge");
    const accountStatus = document.getElementById("authAccountSyncStatus");
    const map = {
      local: { label: "로컬 모드", cls: "is-local" },
      synced: { label: "동기화됨", cls: "is-synced" },
      saving: { label: "저장 중...", cls: "is-saving" },
      offline: { label: "오프라인", cls: "is-offline" },
      error: { label: "동기화 오류", cls: "is-error" }
    };
    const info = map[nextStatus] || map.local;
    if (badge) {
      badge.className = `sync-badge ${info.cls}`;
      badge.textContent = info.label;
    }
    if (accountStatus) {
      accountStatus.textContent = info.label;
    }
  }

  function updateAuthButtonUI() {
    const btn = document.getElementById("authActionBtn");
    if (!btn) return;
    if (currentUser && currentUser.email) {
      const shortName = currentUser.email.split("@")[0] || "계정";
      btn.textContent = shortName.length > 12 ? `${shortName.slice(0, 11)}…` : shortName;
      btn.title = `로그인됨: ${currentUser.email} (클릭하여 계정/로그아웃)`;
      btn.classList.add("is-logged-in");
    } else {
      btn.textContent = "로그인";
      btn.title = "이메일/비밀번호로 로그인하여 기기 간 동기화";
      btn.classList.remove("is-logged-in");
    }
  }

  function initSupabaseClient() {
    const cfg = window.EXAM_CALENDAR_CONFIG || {};
    const url = typeof cfg.SUPABASE_URL === "string" ? cfg.SUPABASE_URL.trim() : "";
    const anonKey = typeof cfg.SUPABASE_ANON_KEY === "string" ? cfg.SUPABASE_ANON_KEY.trim() : "";

    if (!url || !anonKey) {
      isCloudConfigured = false;
      supabaseClient = null;
      setSyncStatus("local");
      updateAuthButtonUI();
      return;
    }

    isCloudConfigured = true;

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      supabaseClient = null;
      setSyncStatus(navigator.onLine ? "error" : "offline");
      updateAuthButtonUI();
      return;
    }

    try {
      supabaseClient = window.supabase.createClient(url, anonKey);
    } catch (_) {
      supabaseClient = null;
      setSyncStatus("error");
      updateAuthButtonUI();
      return;
    }

    if (!navigator.onLine) {
      setSyncStatus("offline");
    }
  }

  function scheduleCloudPush() {
    if (!isCloudConfigured || !supabaseClient || !currentUser) return;

    hasPendingCloudPush = true;
    if (pushDebounceTimer) {
      clearTimeout(pushDebounceTimer);
      pushDebounceTimer = null;
    }

    if (!navigator.onLine) {
      setSyncStatus("offline");
      return;
    }

    setSyncStatus("saving");
    pushDebounceTimer = setTimeout(() => {
      pushDebounceTimer = null;
      pushToCloudNow();
    }, CLOUD_PUSH_DEBOUNCE_MS);
  }

  async function pushToCloudNow() {
    if (!isCloudConfigured || !supabaseClient || !currentUser) return false;
    if (!navigator.onLine) {
      hasPendingCloudPush = true;
      setSyncStatus("offline");
      return false;
    }

    setSyncStatus("saving");
    const nowIso = new Date().toISOString();

    try {
      const { error } = await supabaseClient
        .from("planner_states")
        .upsert(
          {
            user_id: currentUser.id,
            data: state,
            updated_at: nowIso,
            updated_by: deviceId
          },
          { onConflict: "user_id" }
        );

      if (error) {
        hasPendingCloudPush = true;
        setSyncStatus("error");
        return false;
      }

      lastCloudUpdatedAt = nowIso;
      hasPendingCloudPush = false;
      setSyncStatus("synced");
      return true;
    } catch (_) {
      hasPendingCloudPush = true;
      setSyncStatus(navigator.onLine ? "error" : "offline");
      return false;
    }
  }

  async function pullFromCloud(options = {}) {
    const { allowUploadPrompt = false, forceApply = false } = options;
    if (!isCloudConfigured || !supabaseClient || !currentUser) return;
    if (!navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    if (isSyncInFlight) return;
    isSyncInFlight = true;

    try {
      const { data: row, error } = await supabaseClient
        .from("planner_states")
        .select("data, updated_at, updated_by")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (error) {
        setSyncStatus("error");
        return;
      }

      if (row && row.data) {
        const shouldApply =
          forceApply ||
          !lastCloudUpdatedAt ||
          isNewerTimestamp(row.updated_at, lastCloudUpdatedAt);

        if (shouldApply) {
          const normalized = normalizeState(row.data);
          if (normalized) {
            state = normalized;
            saveState(state, { skipCloud: true });
            lastCloudUpdatedAt = row.updated_at;
            hasPendingCloudPush = false;
            editingTodoId = null;
            renderAll();
            setSyncStatus("synced");
            if (!forceApply) {
              showToast("클라우드의 최신 일정을 반영했습니다.");
            }
            return;
          }
        }

        // If local edits happened while offline and server isn't newer, flush them now
        if (hasPendingCloudPush) {
          await pushToCloudNow();
        } else {
          setSyncStatus("synced");
        }
        return;
      }

      // Server row does not exist yet
      if (allowUploadPrompt && localStorage.getItem(STORAGE_KEY)) {
        setSyncStatus("synced");
        openModal("uploadConfirmBackdrop");
      } else if (hasPendingCloudPush) {
        await pushToCloudNow();
      } else {
        setSyncStatus("synced");
      }
    } catch (_) {
      setSyncStatus(navigator.onLine ? "error" : "offline");
    } finally {
      isSyncInFlight = false;
    }
  }

  function handleRealtimePayload(payload) {
    if (!payload || !payload.new) return;
    const row = payload.new;
    if (!row.data) return;
    if (row.updated_by === deviceId) return;
    if (!isNewerTimestamp(row.updated_at, lastCloudUpdatedAt)) return;

    const normalized = normalizeState(row.data);
    if (!normalized) return;

    state = normalized;
    saveState(state, { skipCloud: true });
    lastCloudUpdatedAt = row.updated_at;
    hasPendingCloudPush = false;
    editingTodoId = null;
    renderAll();
    setSyncStatus("synced");
    showToast("다른 기기의 변경사항이 동기화되었습니다.");
  }

  function subscribeRealtime(userId) {
    unsubscribeRealtime();
    if (!supabaseClient || !userId) return;

    realtimeChannel = supabaseClient
      .channel(`planner_states_${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "planner_states",
          filter: `user_id=eq.${userId}`
        },
        handleRealtimePayload
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR") {
          setSyncStatus(navigator.onLine ? "error" : "offline");
        }
      });
  }

  function unsubscribeRealtime() {
    if (supabaseClient && realtimeChannel) {
      try {
        supabaseClient.removeChannel(realtimeChannel);
      } catch (_) {
        // Ignore cleanup errors
      }
    }
    realtimeChannel = null;
  }

  function translateAuthError(error) {
    const raw = (error && error.message ? String(error.message) : "").toLowerCase();
    if (raw.includes("invalid login credentials")) {
      return "이메일 또는 비밀번호가 올바르지 않습니다.";
    }
    if (raw.includes("email not confirmed")) {
      return "이메일 인증이 완료되지 않았습니다. 받은 편지함의 인증 링크를 확인해 주세요.";
    }
    if (raw.includes("user already registered") || raw.includes("already been registered")) {
      return "이미 가입된 이메일입니다. 로그인 탭에서 로그인해 주세요.";
    }
    if (raw.includes("password") && raw.includes("at least")) {
      return "비밀번호는 6자 이상 입력해야 합니다.";
    }
    if (raw.includes("unable to validate email") || raw.includes("invalid format")) {
      return "올바른 이메일 주소 형식이 아닙니다.";
    }
    if (raw.includes("rate limit") || raw.includes("too many requests")) {
      return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    }
    if (raw.includes("failed to fetch") || raw.includes("network")) {
      return "네트워크 연결 상태를 확인한 뒤 다시 시도해 주세요.";
    }
    return error && error.message ? `오류: ${error.message}` : "인증 처리 중 오류가 발생했습니다.";
  }

  function setAuthMessage(text, isInfo = false) {
    const box = document.getElementById("authMessageBox");
    if (!box) return;
    if (!text) {
      box.hidden = true;
      box.textContent = "";
      box.classList.remove("is-info");
      return;
    }
    box.hidden = false;
    box.textContent = text;
    box.classList.toggle("is-info", Boolean(isInfo));
  }

  function setAuthMode(mode) {
    const isSignup = mode === "signup";
    document.getElementById("authModeInput").value = isSignup ? "signup" : "login";
    document.getElementById("authTabLogin").classList.toggle("is-active", !isSignup);
    document.getElementById("authTabSignup").classList.toggle("is-active", isSignup);
    document.getElementById("authTabLogin").setAttribute("aria-selected", String(!isSignup));
    document.getElementById("authTabSignup").setAttribute("aria-selected", String(isSignup));
    document.getElementById("authSubmitBtn").textContent = isSignup ? "회원가입" : "로그인";
    document.getElementById("authSignupHint").hidden = !isSignup;
    document.getElementById("authPasswordInput").autocomplete = isSignup ? "new-password" : "current-password";
    setAuthMessage("");
  }

  function openAuthModal() {
    const configNotice = document.getElementById("authConfigNotice");
    const formSection = document.getElementById("authFormSection");
    const accountSection = document.getElementById("authAccountSection");
    const modalTitle = document.getElementById("authModalTitle");

    setAuthMessage("");

    if (!isCloudConfigured) {
      modalTitle.textContent = "클라우드 동기화 설정";
      configNotice.hidden = false;
      formSection.hidden = true;
      accountSection.hidden = true;
    } else if (currentUser) {
      modalTitle.textContent = "내 계정 & 동기화";
      configNotice.hidden = true;
      formSection.hidden = true;
      accountSection.hidden = false;
      document.getElementById("authAccountEmail").textContent = currentUser.email || "-";
      setSyncStatus(syncStatus);
    } else {
      modalTitle.textContent = "로그인 / 회원가입";
      configNotice.hidden = true;
      formSection.hidden = false;
      accountSection.hidden = true;
      setAuthMode(document.getElementById("authModeInput").value || "login");
    }

    openModal("authModalBackdrop");
    if (isCloudConfigured && !currentUser) {
      document.getElementById("authEmailInput").focus();
    }
  }

  async function handleSignedInSession(session, options = {}) {
    const nextUser = session && session.user ? session.user : null;
    const userChanged = Boolean(nextUser && (!currentUser || currentUser.id !== nextUser.id));
    currentUser = nextUser;
    updateAuthButtonUI();

    if (!currentUser) {
      unsubscribeRealtime();
      lastCloudUpdatedAt = null;
      hasPendingCloudPush = false;
      if (pushDebounceTimer) {
        clearTimeout(pushDebounceTimer);
        pushDebounceTimer = null;
      }
      setSyncStatus(isCloudConfigured && !navigator.onLine ? "offline" : "local");
      return;
    }

    subscribeRealtime(currentUser.id);

    if (userChanged || options.forcePull) {
      await pullFromCloud({
        allowUploadPrompt: Boolean(options.allowUploadPrompt),
        forceApply: true
      });
    }
  }

  async function bootCloudSync() {
    initSupabaseClient();
    if (!isCloudConfigured || !supabaseClient) return;

    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) {
        setSyncStatus(navigator.onLine ? "error" : "offline");
      } else if (data && data.session) {
        await handleSignedInSession(data.session, {
          forcePull: true,
          allowUploadPrompt: true
        });
      } else {
        setSyncStatus(navigator.onLine ? "local" : "offline");
      }

      supabaseClient.auth.onAuthStateChange(async (event, session) => {
        if (event === "SIGNED_IN") {
          const nextId = session && session.user ? session.user.id : null;
          const isNewLogin = Boolean(nextId && (!currentUser || currentUser.id !== nextId));
          if (isNewLogin) {
            await handleSignedInSession(session, {
              forcePull: true,
              allowUploadPrompt: true
            });
          }
        } else if (event === "SIGNED_OUT") {
          await handleSignedInSession(null);
        } else if (event === "TOKEN_REFRESHED" && session) {
          currentUser = session.user;
          updateAuthButtonUI();
        }
      });
    } catch (_) {
      setSyncStatus(navigator.onLine ? "error" : "offline");
    }
  }

  function loadUiPrefs() {
    try {
      const raw = localStorage.getItem(UI_STORAGE_KEY);
      if (!raw) return { leftPanelHidden: false, theme: "light" };
      const parsed = JSON.parse(raw);
      return {
        leftPanelHidden: Boolean(parsed && parsed.leftPanelHidden),
        theme: parsed && parsed.theme === "dark" ? "dark" : "light"
      };
    } catch (_) {
      return { leftPanelHidden: false, theme: "light" };
    }
  }

  function saveUiPrefs(patch) {
    try {
      const next = {
        ...loadUiPrefs(),
        ...patch
      };
      localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Ignore UI storage write failure
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }

    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.textContent = isDark ? "☀️" : "🌙";
      btn.setAttribute("aria-label", isDark ? "라이트 모드로 전환" : "다크 모드로 전환");
      btn.title = isDark ? "라이트 모드로 전환" : "다크 모드로 전환";
      btn.setAttribute("aria-pressed", String(isDark));
    }
  }

  function toggleTheme() {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    saveUiPrefs({ theme: currentTheme });
    applyTheme(currentTheme);
  }

  function applyLeftPanelVisibility() {
    const shell = document.getElementById("dashboardShell");
    const panel = document.getElementById("leftSubjectsPanel");
    const toggleBtn = document.getElementById("toggleLeftPanelBtn");
    const toggleLabel = document.getElementById("toggleLeftPanelLabel");
    if (!shell || !panel || !toggleBtn || !toggleLabel) return;

    panel.hidden = leftPanelHidden;
    shell.classList.toggle("is-left-hidden", leftPanelHidden);
    toggleBtn.setAttribute("aria-expanded", String(!leftPanelHidden));
    toggleBtn.classList.toggle("is-collapsed", leftPanelHidden);
    toggleLabel.textContent = leftPanelHidden ? "과목·범위 보기" : "과목 숨기기";
  }

  function setLeftPanelHidden(hidden) {
    leftPanelHidden = Boolean(hidden);
    saveUiPrefs({ leftPanelHidden });
    applyLeftPanelVisibility();
  }

  function getActiveExam() {
    return state.exams.find((e) => e.id === state.activeExamId) || state.exams[0];
  }

  function getDayRecord(exam, dateKey) {
    if (!exam.days[dateKey]) {
      exam.days[dateKey] = { studyMinutes: 0, memo: "", todos: [] };
    }
    return exam.days[dateKey];
  }

  function peekDayRecord(exam, dateKey) {
    return exam.days[dateKey] || { studyMinutes: 0, memo: "", todos: [] };
  }

  function getSubjectById(exam, subjectId) {
    return exam.subjects.find((s) => s.id === subjectId) || null;
  }

  function showToast(message) {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = "toast-pill";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2400);
  }

  // =========================================================================
  // Render All Regions
  // =========================================================================
  function renderAll() {
    renderHeader();
    renderSubjects();
    renderCalendar();
    renderDayPanel();
    renderStopwatchControls();
  }

  // -------------------------------------------------------------------------
  // 1. Header & Summary
  // -------------------------------------------------------------------------
  function renderHeader() {
    const exam = getActiveExam();

    // Exam Switcher select
    const examSelect = document.getElementById("examSelect");
    examSelect.innerHTML = "";
    state.exams.forEach((ex) => {
      const opt = document.createElement("option");
      opt.value = ex.id;
      opt.textContent = ex.name;
      if (ex.id === exam.id) opt.selected = true;
      examSelect.appendChild(opt);
    });

    // Title, Period, D-Day
    document.getElementById("examTitleDisplay").textContent = exam.name;
    document.getElementById("examPeriodText").textContent = `${formatDotDate(exam.startDate)} ~ ${formatDotDate(exam.endDate)}`;

    const dDiff = diffDays(todayKey, exam.startDate);
    const dEndDiff = diffDays(todayKey, exam.endDate);
    const dBadge = document.getElementById("examDDayBadge");
    dBadge.classList.remove("is-past");
    if (dDiff > 0) {
      dBadge.textContent = `D-${dDiff}`;
    } else if (dDiff <= 0 && dEndDiff >= 0) {
      dBadge.textContent = "시험 기간";
    } else {
      dBadge.textContent = `D+${Math.abs(dEndDiff)}`;
      dBadge.classList.add("is-past");
    }

    // Weekly Total Study Time (Sun ~ Sat week containing today)
    const todayDt = parseDateKey(todayKey);
    const weekStartKey = addDays(todayKey, -todayDt.getDay());
    let weeklyMinutes = 0;
    for (let i = 0; i < 7; i++) {
      const rec = peekDayRecord(exam, addDays(weekStartKey, i));
      weeklyMinutes += rec.studyMinutes || 0;
    }
    document.getElementById("weeklyStudyTotal").textContent = formatMinutes(weeklyMinutes);

    // Today's Todo Progress
    const todayRec = peekDayRecord(exam, todayKey);
    const todayDone = todayRec.todos.filter((t) => t.done).length;
    document.getElementById("todayTodoProgress").textContent = `${todayDone} / ${todayRec.todos.length}`;

    // Overall Scope Completion %
    let totalScopes = 0;
    let doneScopes = 0;
    exam.subjects.forEach((sub) => {
      totalScopes += sub.scopes.length;
      doneScopes += sub.scopes.filter((sc) => sc.done).length;
    });
    const pct = totalScopes === 0 ? 0 : Math.round((doneScopes / totalScopes) * 100);
    document.getElementById("overallScopePercent").textContent = `${pct}%`;
    document.getElementById("overallScopeBar").style.width = `${pct}%`;
  }

  // -------------------------------------------------------------------------
  // 2. Left Panel: Subjects & Syllabus Checklist
  // -------------------------------------------------------------------------
  function renderSubjects() {
    const exam = getActiveExam();
    const container = document.getElementById("subjectListContainer");
    container.innerHTML = "";

    if (exam.subjects.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state-box";
      empty.textContent = "등록된 과목이 없습니다. 상단 '+ 과목' 버튼으로 추가해 주세요.";
      container.appendChild(empty);
      return;
    }

    const targetIsToday = selectedDateKey === todayKey;
    const addBtnLabel = targetIsToday
      ? "+ 오늘 투두"
      : `+ ${parseDateKey(selectedDateKey).getMonth() + 1}/${parseDateKey(selectedDateKey).getDate()} 투두`;

    const sortedSubjects = [...exam.subjects].sort((a, b) => {
      if (a.examDate && b.examDate) {
        if (a.examDate !== b.examDate) return a.examDate.localeCompare(b.examDate);
        return 0;
      }
      if (a.examDate && !b.examDate) return -1;
      if (!a.examDate && b.examDate) return 1;
      return 0;
    });

    sortedSubjects.forEach((sub) => {
      const isExpanded = expandedSubjectIds.has(sub.id);
      const total = sub.scopes.length;
      const done = sub.scopes.filter((s) => s.done).length;
      const pct = total === 0 ? 0 : Math.round((done / total) * 100);

      const card = document.createElement("article");
      card.className = `subject-card${isExpanded ? " is-expanded" : ""}`;

      // Accordion Header: [dot] name · examDate(D-N) · pct% + edit + chevron
      const top = document.createElement("div");
      top.className = "subject-card-top";
      top.setAttribute("role", "button");
      top.setAttribute("tabindex", "0");
      top.setAttribute("aria-expanded", String(isExpanded));

      const toggleSubjectExpand = () => {
        if (expandedSubjectIds.has(sub.id)) {
          expandedSubjectIds.delete(sub.id);
        } else {
          expandedSubjectIds.add(sub.id);
        }
        renderSubjects();
      };

      top.addEventListener("click", toggleSubjectExpand);
      top.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleSubjectExpand();
        }
      });

      const identity = document.createElement("div");
      identity.className = "subject-identity";

      const dot = document.createElement("span");
      dot.className = "subject-color-dot";
      dot.style.backgroundColor = sub.color;
      identity.appendChild(dot);

      const nameEl = document.createElement("span");
      nameEl.className = "subject-name";
      nameEl.textContent = sub.name;
      identity.appendChild(nameEl);

      if (sub.examDate) {
        const subDt = parseDateKey(sub.examDate);
        const dDiffSub = diffDays(todayKey, sub.examDate);
        const dLabel = dDiffSub > 0 ? `D-${dDiffSub}` : dDiffSub === 0 ? "D-Day" : `D+${Math.abs(dDiffSub)}`;
        const dateTag = document.createElement("span");
        dateTag.className = "subject-exam-tag";
        dateTag.textContent = `${subDt.getMonth() + 1}/${subDt.getDate()}·${dLabel}`;
        dateTag.title = `시험일: ${sub.examDate} (${formatShortDate(sub.examDate)})`;
        identity.appendChild(dateTag);
      }

      const summaryPct = document.createElement("span");
      summaryPct.className = "subject-summary-pct";
      summaryPct.textContent = `${pct}%`;

      const actions = document.createElement("div");
      actions.className = "subject-actions";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "mini-icon-btn";
      editBtn.textContent = "수정";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openSubjectModal(sub.id);
      });

      const chevron = document.createElement("span");
      chevron.className = "subject-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.textContent = "▸";

      actions.appendChild(summaryPct);
      actions.appendChild(editBtn);
      actions.appendChild(chevron);

      top.appendChild(identity);
      top.appendChild(actions);
      card.appendChild(top);

      // Collapsible Body: progress bar + scope checklist + quick add form
      const bodyWrap = document.createElement("div");
      bodyWrap.className = "subject-card-body";
      bodyWrap.hidden = !isExpanded;

      const progRow = document.createElement("div");
      progRow.className = "subject-progress-row";
      const track = document.createElement("div");
      track.className = "subject-progress-track";
      const fill = document.createElement("div");
      fill.className = "subject-progress-fill";
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      const pctEl = document.createElement("span");
      pctEl.className = "subject-progress-pct";
      pctEl.textContent = `${pct}%`;
      progRow.appendChild(track);
      progRow.appendChild(pctEl);
      bodyWrap.appendChild(progRow);

      // Scope checklist
      const ul = document.createElement("ul");
      ul.className = "scope-list";

      sub.scopes.forEach((sc) => {
        const li = document.createElement("li");
        li.className = `scope-item${sc.done ? " is-done" : ""}`;

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "scope-checkbox";
        cb.checked = sc.done;
        cb.setAttribute("aria-label", `${sub.name} 범위 ${sc.title} 완료`);
        cb.addEventListener("change", () => {
          sc.done = cb.checked;
          saveState();
          renderHeader();
          renderSubjects();
        });

        const titleSpan = document.createElement("span");
        titleSpan.className = "scope-title";
        titleSpan.textContent = sc.title;

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "scope-to-todo-btn";
        copyBtn.textContent = addBtnLabel;
        copyBtn.title = `${formatDisplayDate(selectedDateKey)} 투두에 추가`;
        copyBtn.addEventListener("click", () => {
          const dayRec = getDayRecord(exam, selectedDateKey);
          dayRec.todos.push({
            id: uid("td"),
            subjectId: sub.id,
            title: sc.title,
            done: false
          });
          saveState();
          renderHeader();
          renderCalendar();
          renderDayPanel();
          showToast(`'${sc.title}' → ${formatShortDate(selectedDateKey)} 투두에 추가됨`);
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "scope-delete-btn";
        delBtn.textContent = "×";
        delBtn.title = "범위 항목 삭제";
        delBtn.setAttribute("aria-label", "범위 항목 삭제");
        delBtn.addEventListener("click", () => {
          sub.scopes = sub.scopes.filter((item) => item.id !== sc.id);
          saveState();
          renderHeader();
          renderSubjects();
        });

        li.appendChild(cb);
        li.appendChild(titleSpan);
        li.appendChild(copyBtn);
        li.appendChild(delBtn);
        ul.appendChild(li);
      });

      bodyWrap.appendChild(ul);

      // Quick scope add form
      const form = document.createElement("form");
      form.className = "scope-add-form";
      const input = document.createElement("input");
      input.type = "text";
      input.className = "scope-add-input";
      input.placeholder = "시험범위 추가 (예: 교과서 3단원)";
      input.maxLength = 80;
      const btn = document.createElement("button");
      btn.type = "submit";
      btn.className = "scope-add-btn";
      btn.textContent = "추가";

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        expandedSubjectIds.add(sub.id);
        sub.scopes.push({ id: uid("scp"), title: text, done: false });
        saveState();
        renderHeader();
        renderSubjects();
      });

      form.appendChild(input);
      form.appendChild(btn);
      bodyWrap.appendChild(form);
      card.appendChild(bodyWrap);

      container.appendChild(card);
    });
  }

  // -------------------------------------------------------------------------
  // 3. Center Main: Monthly Calendar
  // -------------------------------------------------------------------------
  function renderCalendar() {
    const exam = getActiveExam();
    document.getElementById("calendarMonthLabel").textContent = `${calendarYear}년 ${calendarMonth + 1}월`;

    const grid = document.getElementById("calendarGrid");
    grid.innerHTML = "";

    const firstOfMonth = new Date(calendarYear, calendarMonth, 1);
    const startOffset = firstOfMonth.getDay(); // 0=Sun
    const gridStart = new Date(calendarYear, calendarMonth, 1 - startOffset);

    const lastOfMonth = new Date(calendarYear, calendarMonth + 1, 0);
    const totalDaysNeeded = startOffset + lastOfMonth.getDate();
    const cellCount = totalDaysNeeded > 35 ? 42 : 35;

    // Map exam subjects by examDate
    const examSubjectsByDate = {};
    exam.subjects.forEach((sub) => {
      if (sub.examDate) {
        if (!examSubjectsByDate[sub.examDate]) examSubjectsByDate[sub.examDate] = [];
        examSubjectsByDate[sub.examDate].push(sub);
      }
    });

    for (let i = 0; i < cellCount; i++) {
      const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const key = toDateKey(dt);
      const isCurrentMonth = dt.getMonth() === calendarMonth;
      const isToday = key === todayKey;
      const isSelected = key === selectedDateKey;
      const isExamPeriod = key >= exam.startDate && key <= exam.endDate;

      const dayRec = peekDayRecord(exam, key);
      const heatLevel = getStudyHeatLevel(dayRec.studyMinutes);
      const allTodosDone = dayRec.todos.length > 0 && dayRec.todos.every((t) => t.done);

      const cell = document.createElement("div");
      cell.className = `cal-cell level-${heatLevel}`;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("tabindex", "0");
      cell.setAttribute("aria-label", `${formatDisplayDate(key)}, 공부 ${formatMinutes(dayRec.studyMinutes)}, 할 일 ${dayRec.todos.length}개`);
      if (!isCurrentMonth) cell.classList.add("is-outside");
      if (isToday) cell.classList.add("is-today");
      if (isSelected) cell.classList.add("is-selected");
      if (isExamPeriod) cell.classList.add("is-exam-period");
      if (allTodosDone) cell.classList.add("is-all-done-day");

      cell.addEventListener("click", () => selectDate(key, false));
      cell.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectDate(key, false);
        }
      });

      // Top row: day number + done badge (left) + study time button / mobile exam badge (right)
      const topRow = document.createElement("div");
      topRow.className = "cal-cell-top";

      const dayLeft = document.createElement("div");
      dayLeft.className = "cal-day-left";

      const dayNum = document.createElement("span");
      dayNum.className = "cal-day-num";
      dayNum.textContent = String(dt.getDate());
      dayLeft.appendChild(dayNum);

      if (allTodosDone) {
        const doneBadge = document.createElement("span");
        doneBadge.className = "cal-done-badge";
        doneBadge.textContent = "✓";
        doneBadge.title = "할 일 모두 완료";
        dayLeft.appendChild(doneBadge);
      }

      const timeBtn = document.createElement("button");
      timeBtn.type = "button";
      timeBtn.className = `cal-study-time-btn${dayRec.studyMinutes > 0 ? "" : " is-empty"}`;
      timeBtn.textContent = dayRec.studyMinutes > 0 ? `⏱ ${formatMinutes(dayRec.studyMinutes)}` : "+ 시간";
      timeBtn.title = "클릭하여 공부시간 입력";
      timeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectDate(key, true);
      });

      const examSubs = examSubjectsByDate[key] || [];

      topRow.appendChild(dayLeft);
      topRow.appendChild(timeBtn);
      if (examSubs.length > 0) {
        const mobileExamTag = document.createElement("span");
        mobileExamTag.className = "cal-mobile-exam-tag";
        mobileExamTag.style.backgroundColor = examSubs[0].color;
        const firstChar = examSubs[0].name.slice(0, 1);
        mobileExamTag.textContent = examSubs.length > 1 ? `${firstChar}+` : firstChar;
        mobileExamTag.title = examSubs.map((s) => `${s.name} 시험일`).join(", ");
        topRow.appendChild(mobileExamTag);
      }
      cell.appendChild(topRow);

      // Exam badge row (full cell width so subject name is never squished)
      if (examSubs.length > 0) {
        const examRow = document.createElement("div");
        examRow.className = "cal-exam-row";
        examSubs.forEach((sub) => {
          const badge = document.createElement("span");
          badge.className = "cal-exam-badge";
          badge.style.backgroundColor = sub.color;
          badge.textContent = `📝 ${sub.name}`;
          badge.title = `${sub.name} 시험일`;
          examRow.appendChild(badge);
        });
        cell.appendChild(examRow);
      }

      // Todo body (up to 3 visible items, or 2 when exam badge row is shown, + "+N개 더")
      const todoListEl = document.createElement("div");
      todoListEl.className = "cal-todo-list";

      const MAX_VISIBLE = examSubs.length > 0 ? 2 : 3;
      const visibleTodos = dayRec.todos.slice(0, MAX_VISIBLE);

      visibleTodos.forEach((td) => {
        const sub = getSubjectById(exam, td.subjectId);
        const item = document.createElement("div");
        item.className = `cal-todo-item${td.done ? " is-done" : ""}`;

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "cal-todo-checkbox";
        cb.checked = td.done;
        cb.setAttribute("aria-label", `${td.title} 완료`);
        cb.addEventListener("click", (e) => e.stopPropagation());
        cb.addEventListener("change", () => {
          const rec = getDayRecord(exam, key);
          const target = rec.todos.find((x) => x.id === td.id);
          if (target) {
            target.done = cb.checked;
            saveState();
            renderHeader();
            renderCalendar();
            if (selectedDateKey === key) renderDayPanel();
          }
        });

        const dot = document.createElement("span");
        dot.className = "cal-todo-dot";
        dot.style.backgroundColor = sub ? sub.color : "#d2d2d7";

        const txt = document.createElement("span");
        txt.className = "cal-todo-text";
        txt.textContent = td.title;

        item.appendChild(cb);
        item.appendChild(dot);
        item.appendChild(txt);
        todoListEl.appendChild(item);
      });

      if (dayRec.todos.length > MAX_VISIBLE) {
        const more = document.createElement("div");
        more.className = "cal-todo-more";
        more.textContent = `+${dayRec.todos.length - MAX_VISIBLE}개 더`;
        todoListEl.appendChild(more);
      }

      cell.appendChild(todoListEl);

      // Mobile-only compact summary (study time + subject color dots + done/total)
      const mobileSummary = document.createElement("div");
      mobileSummary.className = "cal-mobile-summary";

      const mobileTimeText = formatMobileMinutes(dayRec.studyMinutes);
      if (mobileTimeText) {
        const mobileTimeEl = document.createElement("span");
        mobileTimeEl.className = "cal-mobile-time";
        mobileTimeEl.textContent = mobileTimeText;
        mobileSummary.appendChild(mobileTimeEl);
      }

      if (dayRec.todos.length > 0) {
        const mobileTodosRow = document.createElement("div");
        mobileTodosRow.className = "cal-mobile-todos";

        const dotsWrap = document.createElement("span");
        dotsWrap.className = "cal-mobile-dots";
        dayRec.todos.slice(0, 4).forEach((td) => {
          const sub = getSubjectById(exam, td.subjectId);
          const dot = document.createElement("span");
          dot.className = "cal-mobile-dot";
          dot.style.backgroundColor = sub ? sub.color : "#d2d2d7";
          dotsWrap.appendChild(dot);
        });

        const doneTodos = dayRec.todos.filter((t) => t.done).length;
        const countEl = document.createElement("span");
        countEl.className = `cal-mobile-count${doneTodos === dayRec.todos.length ? " is-all-done" : ""}`;
        countEl.textContent = `${doneTodos}/${dayRec.todos.length}`;

        mobileTodosRow.appendChild(dotsWrap);
        mobileTodosRow.appendChild(countEl);
        mobileSummary.appendChild(mobileTodosRow);
      }

      cell.appendChild(mobileSummary);
      grid.appendChild(cell);
    }
  }

  function selectDate(dateKey, focusStudyTime) {
    selectedDateKey = dateKey;
    editingTodoId = null;

    const dt = parseDateKey(dateKey);
    if (dt.getFullYear() !== calendarYear || dt.getMonth() !== calendarMonth) {
      calendarYear = dt.getFullYear();
      calendarMonth = dt.getMonth();
    }

    renderSubjects(); // updates "+ 오늘 투두" vs "+ M/D 투두" button text
    renderCalendar();
    renderDayPanel();

    if (focusStudyTime) {
      const hoursInput = document.getElementById("studyHoursInput");
      hoursInput.focus();
      hoursInput.select();
    }
  }

  // -------------------------------------------------------------------------
  // 4. Right Panel: Selected Day Detail Planner
  // -------------------------------------------------------------------------
  function renderDayPanel() {
    const exam = getActiveExam();
    const dayRec = peekDayRecord(exam, selectedDateKey);
    const isToday = selectedDateKey === todayKey;

    document.getElementById("selectedDateHeading").textContent = formatDisplayDate(selectedDateKey);
    document.getElementById("selectedTodayPill").hidden = !isToday;
    document.getElementById("jumpTodayFromPanelBtn").hidden = isToday;
    document.getElementById("studyTimeBoxLabel").textContent = isToday
      ? "오늘 총 공부시간"
      : `${parseDateKey(selectedDateKey).getMonth() + 1}/${parseDateKey(selectedDateKey).getDate()} 총 공부시간`;

    // Exam subject badges on this date
    const badgesWrap = document.getElementById("selectedDateExamBadges");
    badgesWrap.innerHTML = "";
    exam.subjects
      .filter((s) => s.examDate === selectedDateKey)
      .forEach((s) => {
        const chip = document.createElement("span");
        chip.className = "day-exam-chip";
        chip.style.backgroundColor = s.color;
        chip.textContent = `📝 ${s.name} 시험일`;
        badgesWrap.appendChild(chip);
      });

    // Study time inputs
    const totalMins = dayRec.studyMinutes || 0;
    const hInput = document.getElementById("studyHoursInput");
    const mInput = document.getElementById("studyMinutesInput");
    hInput.value = totalMins > 0 ? String(Math.floor(totalMins / 60)) : "";
    mInput.value = totalMins > 0 ? String(totalMins % 60) : "";

    // Per-subject study breakdown (when stopwatch recordings exist)
    const breakdownEl = document.getElementById("subjectStudyBreakdown");
    if (breakdownEl) {
      breakdownEl.innerHTML = "";
      const subMap = dayRec.subjectMinutes && typeof dayRec.subjectMinutes === "object"
        ? dayRec.subjectMinutes
        : null;
      const entries = subMap ? Object.entries(subMap).filter(([, m]) => m > 0) : [];
      if (entries.length > 0) {
        breakdownEl.hidden = false;
        entries.forEach(([subKey, mins]) => {
          const sub = subKey === "__general__" ? null : getSubjectById(exam, subKey);
          const chip = document.createElement("span");
          chip.className = "subject-study-chip";
          const dot = document.createElement("span");
          dot.className = "cal-todo-dot";
          dot.style.backgroundColor = sub ? sub.color : "#d2d2d7";
          const txt = document.createElement("span");
          txt.textContent = `${sub ? sub.name : "일반"} ${formatMinutes(mins)}`;
          chip.appendChild(dot);
          chip.appendChild(txt);
          breakdownEl.appendChild(chip);
        });
      } else {
        breakdownEl.hidden = true;
      }
    }

    // Subject chips for new todo (preserve previous selection)
    const chipsWrap = document.getElementById("todoSubjectChips");
    if (
      selectedTodoSubjectId === null ||
      (selectedTodoSubjectId !== "" && !exam.subjects.some((s) => s.id === selectedTodoSubjectId))
    ) {
      selectedTodoSubjectId = exam.subjects.length > 0 ? exam.subjects[0].id : "";
    }

    if (chipsWrap) {
      chipsWrap.innerHTML = "";
      const chipOptions = [
        ...exam.subjects.map((s) => ({ id: s.id, name: s.name, color: s.color })),
        { id: "", name: "일반 / 기타", color: "#d2d2d7" }
      ];

      chipOptions.forEach((opt) => {
        const isSel = selectedTodoSubjectId === opt.id;
        const chipBtn = document.createElement("button");
        chipBtn.type = "button";
        chipBtn.className = `subject-chip-btn${isSel ? " is-selected" : ""}`;
        chipBtn.setAttribute("role", "radio");
        chipBtn.setAttribute("aria-checked", String(isSel));

        const dot = document.createElement("span");
        dot.className = "cal-todo-dot";
        dot.style.backgroundColor = opt.color;

        const label = document.createElement("span");
        label.textContent = opt.name;

        chipBtn.appendChild(dot);
        chipBtn.appendChild(label);
        chipBtn.addEventListener("click", () => {
          selectedTodoSubjectId = opt.id;
          chipsWrap.querySelectorAll(".subject-chip-btn").forEach((el, idx) => {
            const active = chipOptions[idx] && chipOptions[idx].id === opt.id;
            el.classList.toggle("is-selected", active);
            el.setAttribute("aria-checked", String(active));
          });
        });
        chipsWrap.appendChild(chipBtn);
      });
    }

    // Todo list (incomplete first, completed below)
    const doneCount = dayRec.todos.filter((t) => t.done).length;
    document.getElementById("selectedDayTodoCount").textContent = `${doneCount} / ${dayRec.todos.length} 완료`;

    const listEl = document.getElementById("dayTodoList");
    listEl.innerHTML = "";

    if (dayRec.todos.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state-box";
      empty.textContent = "등록된 할 일이 없습니다. 위에서 추가하거나 왼쪽 시험범위를 복사해 보세요.";
      listEl.appendChild(empty);
    } else {
      const sortedTodos = [...dayRec.todos].sort((a, b) => Number(a.done) - Number(b.done));
      sortedTodos.forEach((td) => {
        const sub = getSubjectById(exam, td.subjectId);
        const card = document.createElement("div");
        card.className = `day-todo-card${td.done ? " is-done" : ""}`;

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "todo-checkbox";
        cb.checked = td.done;
        cb.setAttribute("aria-label", `${td.title} 완료`);
        cb.addEventListener("change", () => {
          const rec = getDayRecord(exam, selectedDateKey);
          const target = rec.todos.find((x) => x.id === td.id);
          if (target) {
            target.done = cb.checked;
            saveState();
            renderHeader();
            renderCalendar();
            renderDayPanel();
          }
        });

        const body = document.createElement("div");
        body.className = "day-todo-body";

        const meta = document.createElement("div");
        meta.className = "day-todo-meta";
        const pill = document.createElement("span");
        pill.className = "day-todo-subject-pill";
        const dot = document.createElement("span");
        dot.className = "cal-todo-dot";
        dot.style.backgroundColor = sub ? sub.color : "#d2d2d7";
        const sName = document.createElement("span");
        sName.textContent = sub ? sub.name : "일반";
        pill.appendChild(dot);
        pill.appendChild(sName);
        meta.appendChild(pill);
        body.appendChild(meta);

        if (editingTodoId === td.id) {
          const editInput = document.createElement("input");
          editInput.type = "text";
          editInput.className = "day-todo-edit-input";
          editInput.value = td.title;
          editInput.maxLength = 100;

          const commitEdit = () => {
            const nextTitle = editInput.value.trim();
            if (nextTitle) {
              const rec = getDayRecord(exam, selectedDateKey);
              const target = rec.todos.find((x) => x.id === td.id);
              if (target) target.title = nextTitle;
              saveState();
            }
            editingTodoId = null;
            renderCalendar();
            renderDayPanel();
          };

          editInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitEdit();
            } else if (e.key === "Escape") {
              editingTodoId = null;
              renderDayPanel();
            }
          });
          editInput.addEventListener("blur", commitEdit);

          body.appendChild(editInput);
          setTimeout(() => editInput.focus(), 0);
        } else {
          const txt = document.createElement("div");
          txt.className = "day-todo-text";
          txt.textContent = td.title;
          body.appendChild(txt);
        }

        const actions = document.createElement("div");
        actions.className = "day-todo-actions";

        // Postpone to tomorrow button ONLY for incomplete todos
        if (!td.done) {
          const postponeBtn = document.createElement("button");
          postponeBtn.type = "button";
          postponeBtn.className = "todo-action-pill is-postpone";
          postponeBtn.textContent = "내일로 미루기";
          postponeBtn.title = "미완료 할 일을 다음 날로 이동";
          postponeBtn.addEventListener("click", () => postponeTodo(td.id));
          actions.appendChild(postponeBtn);
        }

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "todo-action-pill";
        editBtn.textContent = "수정";
        editBtn.addEventListener("click", () => {
          editingTodoId = td.id;
          renderDayPanel();
        });
        actions.appendChild(editBtn);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "todo-action-pill";
        delBtn.textContent = "삭제";
        delBtn.addEventListener("click", () => {
          const rec = getDayRecord(exam, selectedDateKey);
          rec.todos = rec.todos.filter((x) => x.id !== td.id);
          saveState();
          renderHeader();
          renderCalendar();
          renderDayPanel();
        });
        actions.appendChild(delBtn);

        body.appendChild(actions);
        card.appendChild(cb);
        card.appendChild(body);
        listEl.appendChild(card);
      });
    }

    // Memo
    document.getElementById("dayMemoInput").value = dayRec.memo || "";
    document.getElementById("memoSavedHint").textContent = dayRec.memo ? "저장됨" : "";
  }

  function postponeTodo(todoId) {
    const exam = getActiveExam();
    const curRec = getDayRecord(exam, selectedDateKey);
    const idx = curRec.todos.findIndex((t) => t.id === todoId);
    if (idx === -1) return;

    const [todo] = curRec.todos.splice(idx, 1);
    const nextDateKey = addDays(selectedDateKey, 1);
    const nextRec = getDayRecord(exam, nextDateKey);
    nextRec.todos.push(todo);

    saveState();
    renderHeader();
    renderCalendar();
    renderDayPanel();
    showToast(`'${todo.title}' → ${formatShortDate(nextDateKey)}로 이동했습니다.`);
  }

  // =========================================================================
  // Modals: Exam Set & Subject
  // =========================================================================
  function openModal(id) {
    document.getElementById(id).hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  function openExamModal(mode) {
    const exam = getActiveExam();
    document.getElementById("examModalMode").value = mode;
    const titleEl = document.getElementById("examModalTitle");
    const nameInput = document.getElementById("examNameInput");
    const startInput = document.getElementById("examStartInput");
    const endInput = document.getElementById("examEndInput");
    const delBtn = document.getElementById("deleteExamBtn");

    if (mode === "create") {
      titleEl.textContent = "새 시험 세트 추가";
      nameInput.value = "";
      startInput.value = addDays(todayKey, 14);
      endInput.value = addDays(todayKey, 17);
      delBtn.hidden = true;
    } else {
      titleEl.textContent = "시험 정보 수정";
      nameInput.value = exam.name;
      startInput.value = exam.startDate;
      endInput.value = exam.endDate;
      delBtn.hidden = state.exams.length <= 1;
    }

    openModal("examModalBackdrop");
    nameInput.focus();
  }

  function openSubjectModal(subjectId) {
    const exam = getActiveExam();
    const isEdit = Boolean(subjectId);
    const sub = isEdit ? getSubjectById(exam, subjectId) : null;

    document.getElementById("subjectModalTitle").textContent = isEdit ? "과목 수정" : "과목 추가";
    document.getElementById("subjectEditId").value = sub ? sub.id : "";
    document.getElementById("subjectNameInput").value = sub ? sub.name : "";
    document.getElementById("subjectExamDateInput").value = sub ? sub.examDate || "" : exam.startDate;
    document.getElementById("deleteSubjectModalBtn").hidden = !isEdit;

    selectedSwatchHex = sub ? sub.color : PASTEL_COLORS[exam.subjects.length % PASTEL_COLORS.length].hex;
    renderColorSwatches();

    openModal("subjectModalBackdrop");
    document.getElementById("subjectNameInput").focus();
  }

  function renderColorSwatches() {
    const grid = document.getElementById("subjectColorSwatches");
    grid.innerHTML = "";
    PASTEL_COLORS.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `swatch-btn${c.hex === selectedSwatchHex ? " is-selected" : ""}`;
      btn.style.backgroundColor = c.hex;
      btn.title = c.name;
      btn.setAttribute("aria-label", `${c.name} 색상`);
      btn.addEventListener("click", () => {
        selectedSwatchHex = c.hex;
        renderColorSwatches();
      });
      grid.appendChild(btn);
    });
  }

  // =========================================================================
  // JSON Export / Import
  // =========================================================================
  function exportBackupJson() {
    const payload = JSON.stringify(state, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `exam-calendar-backup-${todayKey}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("JSON 백업 파일을 다운로드했습니다.");
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const normalized = normalizeState(parsed);
        if (!normalized) {
          showToast("올바른 캘린더 백업 JSON 형식이 아닙니다.");
          return;
        }
        state = normalized;
        saveState();
        renderAll();
        showToast("JSON 데이터를 성공적으로 복원했습니다.");
      } catch (_) {
        showToast("JSON 파일을 읽는 중 오류가 발생했습니다.");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  // =========================================================================
  // Event Wiring
  // =========================================================================
  function bindEvents() {
    // Exam Switcher & Buttons
    document.getElementById("examSelect").addEventListener("change", (e) => {
      state.activeExamId = e.target.value;
      editingTodoId = null;
      saveState();
      renderAll();
    });

    document.getElementById("addExamBtn").addEventListener("click", () => openExamModal("create"));
    document.getElementById("editExamBtn").addEventListener("click", () => openExamModal("edit"));
    document.getElementById("examPeriodTrigger").addEventListener("click", () => openExamModal("edit"));

    // Exam Modal Form
    document.getElementById("examModalForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const mode = document.getElementById("examModalMode").value;
      const name = document.getElementById("examNameInput").value.trim();
      const startDate = document.getElementById("examStartInput").value;
      const endDate = document.getElementById("examEndInput").value;
      if (!name || !startDate || !endDate) return;

      const fixedEnd = endDate < startDate ? startDate : endDate;

      if (mode === "create") {
        const newId = uid("exam");
        state.exams.push({
          id: newId,
          name,
          startDate,
          endDate: fixedEnd,
          subjects: [],
          days: {}
        });
        state.activeExamId = newId;
        showToast("새 시험 세트를 추가했습니다.");
      } else {
        const exam = getActiveExam();
        exam.name = name;
        exam.startDate = startDate;
        exam.endDate = fixedEnd;
        showToast("시험 정보를 수정했습니다.");
      }

      saveState();
      closeModal("examModalBackdrop");
      renderAll();
    });

    document.getElementById("deleteExamBtn").addEventListener("click", () => {
      if (state.exams.length <= 1) return;
      const active = getActiveExam();
      state.exams = state.exams.filter((e) => e.id !== active.id);
      state.activeExamId = state.exams[0].id;
      saveState();
      closeModal("examModalBackdrop");
      renderAll();
      showToast("시험 세트를 삭제했습니다.");
    });

    // Subject Modal
    document.getElementById("openAddSubjectBtn").addEventListener("click", () => openSubjectModal(null));

    document.getElementById("subjectModalForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const exam = getActiveExam();
      const editId = document.getElementById("subjectEditId").value;
      const name = document.getElementById("subjectNameInput").value.trim();
      const examDate = document.getElementById("subjectExamDateInput").value;
      if (!name) return;

      if (editId) {
        const sub = getSubjectById(exam, editId);
        if (sub) {
          sub.name = name;
          sub.color = selectedSwatchHex;
          sub.examDate = examDate;
          expandedSubjectIds.add(sub.id);
        }
        showToast("과목 정보를 수정했습니다.");
      } else {
        const newSubId = uid("sub");
        exam.subjects.push({
          id: newSubId,
          name,
          color: selectedSwatchHex,
          examDate,
          scopes: []
        });
        expandedSubjectIds.add(newSubId);
        showToast(`'${name}' 과목을 추가했습니다.`);
      }

      saveState();
      closeModal("subjectModalBackdrop");
      renderAll();
    });

    document.getElementById("deleteSubjectModalBtn").addEventListener("click", () => {
      const exam = getActiveExam();
      const editId = document.getElementById("subjectEditId").value;
      if (!editId) return;
      exam.subjects = exam.subjects.filter((s) => s.id !== editId);
      // Clear subject reference on existing todos rather than losing todos
      Object.values(exam.days).forEach((day) => {
        day.todos.forEach((td) => {
          if (td.subjectId === editId) td.subjectId = "";
        });
      });
      saveState();
      closeModal("subjectModalBackdrop");
      renderAll();
      showToast("과목을 삭제했습니다.");
    });

    // Modal close handlers
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    // Calendar Navigation
    document.getElementById("prevMonthBtn").addEventListener("click", () => {
      calendarMonth -= 1;
      if (calendarMonth < 0) {
        calendarMonth = 11;
        calendarYear -= 1;
      }
      renderCalendar();
    });

    document.getElementById("nextMonthBtn").addEventListener("click", () => {
      calendarMonth += 1;
      if (calendarMonth > 11) {
        calendarMonth = 0;
        calendarYear += 1;
      }
      renderCalendar();
    });

    document.getElementById("todayBtn").addEventListener("click", () => selectDate(todayKey, false));
    document.getElementById("jumpTodayFromPanelBtn").addEventListener("click", () => selectDate(todayKey, false));

    // Study Time Direct Inputs (Total Daily Study Time only)
    function syncStudyTimeFromInputs() {
      const exam = getActiveExam();
      const rec = getDayRecord(exam, selectedDateKey);
      const hRaw = Number(document.getElementById("studyHoursInput").value);
      const mRaw = Number(document.getElementById("studyMinutesInput").value);

      const h = Number.isFinite(hRaw) ? Math.max(0, Math.min(24, Math.floor(hRaw))) : 0;
      const m = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, Math.floor(mRaw))) : 0;
      rec.studyMinutes = Math.min(1440, h * 60 + m);

      saveState();
      renderHeader();
      renderCalendar();
      document.getElementById("studyTimeSavedHint").textContent = `저장됨 (${formatMinutes(rec.studyMinutes)})`;
    }

    document.getElementById("studyHoursInput").addEventListener("input", syncStudyTimeFromInputs);
    document.getElementById("studyMinutesInput").addEventListener("input", syncStudyTimeFromInputs);

    document.getElementById("clearStudyTimeBtn").addEventListener("click", () => {
      const exam = getActiveExam();
      const rec = getDayRecord(exam, selectedDateKey);
      rec.studyMinutes = 0;
      delete rec.subjectMinutes;
      document.getElementById("studyHoursInput").value = "";
      document.getElementById("studyMinutesInput").value = "";
      saveState();
      renderHeader();
      renderCalendar();
      renderDayPanel();
      document.getElementById("studyTimeSavedHint").textContent = "초기화됨";
    });

    // Quick Study Time Buttons (+30m, +1h, +2h)
    document.querySelectorAll(".study-quick-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const addMins = Number(btn.dataset.addMinutes) || 0;
        const exam = getActiveExam();
        const rec = getDayRecord(exam, selectedDateKey);
        rec.studyMinutes = Math.min(1440, (rec.studyMinutes || 0) + addMins);
        saveState();
        renderHeader();
        renderCalendar();
        renderDayPanel();
        document.getElementById("studyTimeSavedHint").textContent = `저장됨 (${formatMinutes(rec.studyMinutes)})`;
      });
    });

    // Add Todo Form
    document.getElementById("addTodoForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("todoTitleInput");
      const title = input.value.trim();
      if (!title) return;

      const exam = getActiveExam();
      const rec = getDayRecord(exam, selectedDateKey);
      const subjectId = selectedTodoSubjectId !== null
        ? selectedTodoSubjectId
        : (exam.subjects.length > 0 ? exam.subjects[0].id : "");

      rec.todos.push({
        id: uid("td"),
        subjectId,
        title,
        done: false
      });

      input.value = "";
      saveState();
      renderHeader();
      renderCalendar();
      renderDayPanel();
    });

    // Daily One-line Memo
    document.getElementById("dayMemoInput").addEventListener("input", (e) => {
      const exam = getActiveExam();
      const rec = getDayRecord(exam, selectedDateKey);
      rec.memo = e.target.value;
      saveState();
      document.getElementById("memoSavedHint").textContent = "저장됨";
    });

    // Left Panel Collapse / Expand Toggle
    document.getElementById("toggleLeftPanelBtn").addEventListener("click", () => {
      setLeftPanelHidden(!leftPanelHidden);
    });
    document.getElementById("hideLeftPanelBtn").addEventListener("click", () => {
      setLeftPanelHidden(true);
    });

    // Manage Dropdown Menu
    const manageMenuBtn = document.getElementById("manageMenuBtn");
    const manageMenuDropdown = document.getElementById("manageMenuDropdown");

    function setManageMenuOpen(open) {
      if (!manageMenuBtn || !manageMenuDropdown) return;
      manageMenuDropdown.hidden = !open;
      manageMenuBtn.setAttribute("aria-expanded", String(open));
    }

    if (manageMenuBtn && manageMenuDropdown) {
      manageMenuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        setManageMenuOpen(manageMenuDropdown.hidden);
      });

      manageMenuDropdown.querySelectorAll(".manage-menu-item").forEach((item) => {
        item.addEventListener("click", () => setManageMenuOpen(false));
      });

      document.addEventListener("click", (e) => {
        if (!manageMenuDropdown.hidden && !e.target.closest(".manage-dropdown-wrap")) {
          setManageMenuOpen(false);
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !manageMenuDropdown.hidden) {
          setManageMenuOpen(false);
        }
      });
    }

    // JSON Backup & Restore
    document.getElementById("exportJsonBtn").addEventListener("click", exportBackupJson);
    document.getElementById("importJsonBtn").addEventListener("click", () => {
      document.getElementById("importFileInput").click();
    });
    document.getElementById("importFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      handleImportFile(file);
      e.target.value = "";
    });

    // Auth Modal & Sync Events
    document.getElementById("authActionBtn").addEventListener("click", openAuthModal);
    document.getElementById("authTabLogin").addEventListener("click", () => setAuthMode("login"));
    document.getElementById("authTabSignup").addEventListener("click", () => setAuthMode("signup"));

    document.getElementById("authModalForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isCloudConfigured || !supabaseClient) return;

      const mode = document.getElementById("authModeInput").value;
      const email = document.getElementById("authEmailInput").value.trim();
      const password = document.getElementById("authPasswordInput").value;
      const submitBtn = document.getElementById("authSubmitBtn");

      if (!email || !password) return;
      if (password.length < 6) {
        setAuthMessage("비밀번호는 6자 이상 입력해 주세요.");
        return;
      }

      submitBtn.disabled = true;
      setAuthMessage("");

      try {
        if (mode === "signup") {
          const { data, error } = await supabaseClient.auth.signUp({ email, password });
          if (error) {
            setAuthMessage(translateAuthError(error));
            return;
          }
          if (data && data.session) {
            closeModal("authModalBackdrop");
            document.getElementById("authPasswordInput").value = "";
            showToast("회원가입 및 로그인되었습니다.");
          } else {
            setAuthMode("login");
            setAuthMessage(
              "가입 신청이 완료되었습니다. 인증 메일이 발송된 경우 메일 확인 후 로그인해 주세요.",
              true
            );
          }
        } else {
          const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
          if (error) {
            setAuthMessage(translateAuthError(error));
            return;
          }
          closeModal("authModalBackdrop");
          document.getElementById("authPasswordInput").value = "";
          showToast("로그인되었습니다.");
        }
      } catch (err) {
        setAuthMessage(translateAuthError(err));
      } finally {
        submitBtn.disabled = false;
      }
    });

    document.getElementById("logoutBtn").addEventListener("click", async () => {
      if (!supabaseClient) return;
      try {
        await supabaseClient.auth.signOut();
      } catch (_) {
        await handleSignedInSession(null);
      }
      closeModal("authModalBackdrop");
      showToast("로그아웃되었습니다. 로컬 모드로 계속 사용합니다.");
    });

    document.getElementById("manualPullBtn").addEventListener("click", async () => {
      await pullFromCloud({ allowUploadPrompt: false, forceApply: true });
      showToast("클라우드 상태를 확인했습니다.");
    });

    // First-login existing local data upload confirmation
    document.getElementById("uploadConfirmBtn").addEventListener("click", async () => {
      closeModal("uploadConfirmBackdrop");
      const ok = await pushToCloudNow();
      if (ok) {
        showToast("기존 일정을 클라우드에 업로드했습니다.");
      }
    });

    document.getElementById("uploadSkipBtn").addEventListener("click", () => {
      closeModal("uploadConfirmBackdrop");
      hasPendingCloudPush = false;
      setSyncStatus("synced");
    });

    document.getElementById("uploadConfirmCloseBtn").addEventListener("click", () => {
      closeModal("uploadConfirmBackdrop");
      hasPendingCloudPush = false;
      setSyncStatus("synced");
    });

    // Tab focus & network recovery sync
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && isCloudConfigured && currentUser && navigator.onLine) {
        pullFromCloud({ allowUploadPrompt: false, forceApply: false });
      }
    });

    window.addEventListener("online", () => {
      if (!isCloudConfigured) return;
      if (currentUser) {
        pullFromCloud({ allowUploadPrompt: false, forceApply: false });
      } else {
        setSyncStatus("local");
      }
    });

    window.addEventListener("offline", () => {
      if (isCloudConfigured && currentUser) {
        setSyncStatus("offline");
      }
    });

    // Mobile-only View Switcher Tabs
    function setMobileTab(tab) {
      const isSubjects = tab === "subjects";
      const shell = document.getElementById("dashboardShell");
      const calBtn = document.getElementById("mobileTabCalendarBtn");
      const subBtn = document.getElementById("mobileTabSubjectsBtn");
      if (shell) shell.classList.toggle("is-mobile-subjects", isSubjects);
      if (calBtn) {
        calBtn.classList.toggle("is-active", !isSubjects);
        calBtn.setAttribute("aria-pressed", String(!isSubjects));
      }
      if (subBtn) {
        subBtn.classList.toggle("is-active", isSubjects);
        subBtn.setAttribute("aria-pressed", String(isSubjects));
      }
    }

    document.getElementById("mobileTabCalendarBtn").addEventListener("click", () => setMobileTab("calendar"));
    document.getElementById("mobileTabSubjectsBtn").addEventListener("click", () => setMobileTab("subjects"));

    // Theme Toggle
    const themeToggleBtn = document.getElementById("themeToggleBtn");
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener("click", toggleTheme);
    }

    // Stopwatch Events
    bindStopwatchEvents();
  }

  // =========================================================================
  // 5. Study Stopwatch Module (Timestamp-based, persisted in localStorage)
  // =========================================================================
  let stopwatchState = loadStopwatchState();
  let stopwatchTickerId = null;

  function loadStopwatchState() {
    const fallback = {
      isRunning: false,
      startTimestamp: null,
      accumulatedMs: 0,
      selectedSubjectId: null,
      collapsed: false
    };
    try {
      const raw = localStorage.getItem(STOPWATCH_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fallback;
      return {
        isRunning: Boolean(parsed.isRunning) && Number.isFinite(Number(parsed.startTimestamp)),
        startTimestamp: Number.isFinite(Number(parsed.startTimestamp)) ? Number(parsed.startTimestamp) : null,
        accumulatedMs: Math.max(0, Number(parsed.accumulatedMs) || 0),
        selectedSubjectId: typeof parsed.selectedSubjectId === "string" ? parsed.selectedSubjectId : null,
        collapsed: Boolean(parsed.collapsed)
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveStopwatchState() {
    try {
      localStorage.setItem(STOPWATCH_STORAGE_KEY, JSON.stringify(stopwatchState));
    } catch (_) {
      // Ignore storage write errors
    }
  }

  function getStopwatchElapsedMs() {
    const base = Math.max(0, Number(stopwatchState.accumulatedMs) || 0);
    if (stopwatchState.isRunning && stopwatchState.startTimestamp) {
      return base + Math.max(0, Date.now() - stopwatchState.startTimestamp);
    }
    return base;
  }

  function formatStopwatchMs(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function renderStopwatchDisplay() {
    const formatted = formatStopwatchMs(getStopwatchElapsedMs());
    const mainEl = document.getElementById("stopwatchDisplay");
    const miniEl = document.getElementById("stopwatchMiniDisplay");
    if (mainEl) mainEl.textContent = formatted;
    if (miniEl) {
      miniEl.textContent = formatted;
      miniEl.hidden = !stopwatchState.collapsed;
    }
  }

  function renderStopwatchControls() {
    const box = document.getElementById("stopwatchBox");
    const body = document.getElementById("stopwatchBody");
    const collapseBtn = document.getElementById("stopwatchCollapseBtn");
    const toggleBtn = document.getElementById("stopwatchToggleBtn");
    const subjectSelect = document.getElementById("stopwatchSubjectSelect");
    const exam = getActiveExam();

    if (box) box.classList.toggle("is-running", stopwatchState.isRunning);
    if (body) body.hidden = stopwatchState.collapsed;
    if (collapseBtn) {
      collapseBtn.textContent = stopwatchState.collapsed ? "펼치기" : "접기";
      collapseBtn.setAttribute("aria-expanded", String(!stopwatchState.collapsed));
    }

    if (toggleBtn) {
      if (stopwatchState.isRunning) {
        toggleBtn.textContent = "일시정지";
        toggleBtn.classList.add("is-pause");
      } else {
        toggleBtn.textContent = stopwatchState.accumulatedMs > 0 ? "재개" : "시작";
        toggleBtn.classList.remove("is-pause");
      }
    }

    if (subjectSelect) {
      if (
        stopwatchState.selectedSubjectId === null ||
        (stopwatchState.selectedSubjectId !== "" &&
          !exam.subjects.some((s) => s.id === stopwatchState.selectedSubjectId))
      ) {
        stopwatchState.selectedSubjectId = exam.subjects.length > 0 ? exam.subjects[0].id : "";
      }

      subjectSelect.innerHTML = "";
      exam.subjects.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        subjectSelect.appendChild(opt);
      });
      const generalOpt = document.createElement("option");
      generalOpt.value = "";
      generalOpt.textContent = "일반 / 기타";
      subjectSelect.appendChild(generalOpt);
      subjectSelect.value = stopwatchState.selectedSubjectId;
    }

    renderStopwatchDisplay();
  }

  function startStopwatchTicker() {
    stopStopwatchTicker();
    stopwatchTickerId = setInterval(renderStopwatchDisplay, 250);
  }

  function stopStopwatchTicker() {
    if (stopwatchTickerId !== null) {
      clearInterval(stopwatchTickerId);
      stopwatchTickerId = null;
    }
  }

  function toggleStopwatch() {
    if (stopwatchState.isRunning) {
      stopwatchState.accumulatedMs = getStopwatchElapsedMs();
      stopwatchState.isRunning = false;
      stopwatchState.startTimestamp = null;
      stopStopwatchTicker();
    } else {
      stopwatchState.isRunning = true;
      stopwatchState.startTimestamp = Date.now();
      startStopwatchTicker();
    }
    saveStopwatchState();
    renderStopwatchControls();
  }

  function resetStopwatch() {
    stopwatchState.isRunning = false;
    stopwatchState.startTimestamp = null;
    stopwatchState.accumulatedMs = 0;
    stopStopwatchTicker();
    saveStopwatchState();
    renderStopwatchControls();
  }

  function saveStopwatchRecord() {
    const elapsedMs = getStopwatchElapsedMs();
    if (elapsedMs < 1000) {
      showToast("측정된 공부시간이 없습니다.");
      return;
    }

    const addedMinutes = Math.max(1, Math.round(elapsedMs / 60000));
    const exam = getActiveExam();
    const rec = getDayRecord(exam, selectedDateKey);

    rec.studyMinutes = Math.min(1440, (rec.studyMinutes || 0) + addedMinutes);

    const subId = stopwatchState.selectedSubjectId || "";
    const subKey = subId || "__general__";
    if (!rec.subjectMinutes || typeof rec.subjectMinutes !== "object") {
      rec.subjectMinutes = {};
    }
    rec.subjectMinutes[subKey] = Math.min(1440, (rec.subjectMinutes[subKey] || 0) + addedMinutes);

    const sub = subId ? getSubjectById(exam, subId) : null;
    const subLabel = sub ? sub.name : "일반";

    saveState();
    resetStopwatch();
    renderAll();
    document.getElementById("studyTimeSavedHint").textContent = `저장됨 (${formatMinutes(rec.studyMinutes)})`;
    showToast(`'${subLabel}' ${addedMinutes}분이 ${formatShortDate(selectedDateKey)} 공부시간에 기록되었습니다.`);
  }

  function bindStopwatchEvents() {
    const toggleBtn = document.getElementById("stopwatchToggleBtn");
    const resetBtn = document.getElementById("stopwatchResetBtn");
    const saveBtn = document.getElementById("stopwatchSaveBtn");
    const collapseBtn = document.getElementById("stopwatchCollapseBtn");
    const subjectSelect = document.getElementById("stopwatchSubjectSelect");

    if (toggleBtn) toggleBtn.addEventListener("click", toggleStopwatch);
    if (resetBtn) resetBtn.addEventListener("click", resetStopwatch);
    if (saveBtn) saveBtn.addEventListener("click", saveStopwatchRecord);

    if (collapseBtn) {
      collapseBtn.addEventListener("click", () => {
        stopwatchState.collapsed = !stopwatchState.collapsed;
        saveStopwatchState();
        renderStopwatchControls();
      });
    }

    if (subjectSelect) {
      subjectSelect.addEventListener("change", (e) => {
        stopwatchState.selectedSubjectId = e.target.value;
        saveStopwatchState();
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && stopwatchState.isRunning) {
        renderStopwatchDisplay();
      }
    });
  }

  function initStopwatch() {
    renderStopwatchControls();
    if (stopwatchState.isRunning) {
      startStopwatchTicker();
    }
  }

  function registerServiceWorker() {
    if (
      ("serviceWorker" in navigator) &&
      (window.location.protocol === "http:" || window.location.protocol === "https:")
    ) {
      navigator.serviceWorker.register("./sw.js?v=20270103").catch(() => {});
    }
  }

  // Boot
  applyTheme(currentTheme);
  bindEvents();
  applyLeftPanelVisibility();
  renderAll();
  initStopwatch();
  bootCloudSync();
  registerServiceWorker();
})();
