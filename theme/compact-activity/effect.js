"use strict";

const FRAME = "[data-app-shell-sidebar-open]";
const HEADER = "header[data-app-shell-titlebar]";
const ACTIVE_PAGE = "[data-app-shell-active-page]";
const CHAT_ID = "data-above-composer-conversation-id";
const SIDE_CHAT_PREFIX = "sidechat:";
const RIGHT_PANE_TAB = '[data-app-shell-tab-controller="right"]';
const SIDE_CHAT_TAB = `${RIGHT_PANE_TAB}[data-tab-id^="${SIDE_CHAT_PREFIX}"]`;
const CARD_WIDTH = 270;
const MIN_CARD_WIDTH = 176;
const CARD_GAP = 8;
const ACTIVE_RECONCILE_DELAY = 30000;
const IDLE_RECONCILE_DELAY = 120000;
const WEAPON_UPDATE_GRACE = 90000;
const HOST = "local";
const NATIVE_CHAT_ROW = `[data-app-action-sidebar-thread-row][data-app-action-sidebar-thread-host-id="${HOST}"]`;
const NATIVE_PENDING_INPUT = `${NATIVE_CHAT_ROW}[data-sidebar-indicator="input"]`;
const STATUS_NOTICES = new Set([
  "thread/status/changed", "thread/started", "thread/name/updated", "thread/archived",
  "thread/read-state/changed", "turn/started", "turn/completed"
]);
const STATES = {
  approval: ["待审批", "warning"], input: ["待回复", "warning"], error: ["出错", "error"],
  unread: ["有更新", "ready"], ended: ["已结束", "ready"], working: ["进行中", "working"]
};
const PRIORITY = Object.keys(STATES);
const ACTIVE_STATES = new Set(["working", "input", "approval"]);
const INPUT_REQUESTS = new Set(["item/tool/requestUserInput", "item/tool/requestOptionPicker"]);

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function statusOf(thread, readState) {
  if (thread.status?.type === "active") {
    const flags = thread.status.activeFlags ?? [];
    if (flags.includes("waitingOnApproval")) return "approval";
    if (flags.includes("waitingOnUserInput")) return "input";
    return "working";
  }
  if (thread.status?.type === "systemError") return "error";
  return readState?.firstUnread != null ? "unread" : null;
}

function sideChatTabs() {
  const tabs = new Map();
  for (const controller of document.querySelectorAll(SIDE_CHAT_TAB)) {
    const id = controller.getAttribute("data-tab-id")?.slice(SIDE_CHAT_PREFIX.length);
    const button = controller.querySelector('[role="tab"]');
    if (id && button) tabs.set(id, button);
  }
  return tabs;
}

function pathKey(value) {
  return (typeof value === "string" ? value : "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

function projectResolver(bootstrap) {
  const state = Object.fromEntries((bootstrap?.globalStateEntries ?? []).map(({ key, value }) => [key, value]));
  const projects = new Map(Object.values(state["local-projects"] ?? {}).filter(Boolean).map(project => [project.id, project.name]));
  const labels = Object.entries(bootstrap?.workspaceRootOptions?.labels ?? {}).map(([path, label]) => [pathKey(path), label]);
  labels.sort((a, b) => b[0].length - a[0].length);
  const catalog = new Map((bootstrap?.catalogEntries ?? []).filter(entry => entry.hostId === HOST).map(entry => [entry.threadId, entry]));
  const projectless = new Set(state["projectless-thread-ids"] ?? []);
  return thread => {
    const assignment = state["thread-project-assignments"]?.[thread.id];
    const cwd = pathKey(state["thread-workspace-root-hints"]?.[thread.id] || thread.cwd || catalog.get(thread.id)?.cwd);
    const label = projects.get(assignment?.projectId || thread.projectId);
    return {
      name: thread.name?.trim() || catalog.get(thread.id)?.displayTitle?.trim() || "未命名对话",
      project: label || (projectless.has(thread.id) ? "无项目" : labels.find(([root]) => root && (cwd === root || cwd.startsWith(`${root}/`)))?.[1])
    };
  };
}

module.exports = function compactActivity(ctx) {
  const widget = make("div", "wf-compact-activity");
  widget.hidden = true;
  const summary = make("div", "wf-activity-summary");
  summary.setAttribute("role", "group");
  const previews = make("span", "wf-activity-previews");
  const disclosure = make("button", "wf-activity-disclosure");
  disclosure.type = "button";
  disclosure.title = "查看全部对话状态";
  disclosure.setAttribute("aria-label", disclosure.title);
  disclosure.setAttribute("aria-controls", "wf-activity-thread-list");
  disclosure.setAttribute("aria-expanded", "false");
  const counter = make("span", "wf-activity-count");
  const chevron = make("span", "wf-activity-chevron");
  chevron.setAttribute("aria-hidden", "true");
  const menu = make("ul", "wf-activity-menu");
  menu.id = "wf-activity-thread-list";
  menu.hidden = true;
  menu.setAttribute("aria-label", "对话状态");
  disclosure.append(counter, chevron);
  summary.append(previews, disclosure);
  widget.append(summary, menu);
  ctx.layer.append(widget);

  ctx.style(`
    .wf-compact-activity { position: absolute; transform: translate(-50%, -50%);
      color: var(--color-text-primary, #e8e8e8); font: 15px/1.4 var(--font-sans, system-ui); text-align: left; }
    .wf-compact-activity[hidden] { display: none; }
    .wf-compact-activity[data-empty] .wf-activity-disclosure { display: none; }
    .wf-activity-empty { justify-content: center; color: var(--color-text-secondary, #b3b3b8); }
    .wf-activity-summary { position: relative; }
    .wf-activity-previews { display: flex; gap: ${CARD_GAP}px; }
    .wf-activity-preview, .wf-activity-line { display: flex; align-items: center; justify-content: space-between; gap: 9px; min-width: 0; }
    .wf-compact-activity button { font: inherit; color: inherit; text-align: inherit; cursor: pointer;
      pointer-events: auto; -webkit-app-region: no-drag; }
    .wf-compact-activity button:focus-visible { outline: 2px solid var(--color-border-focus, #7caaff); outline-offset: 2px; }
    .wf-activity-preview { flex: 0 0 var(--wf-activity-card-width); box-sizing: border-box; height: 52px;
      padding: 5px 10px; border-radius: 8px; border: 1px solid var(--color-border, #414145);
      background: var(--color-background-primary, #19191b); }
    button.wf-activity-preview:hover, .wf-activity-line:hover { background: var(--color-background-elevated-secondary, #252527); }
    .wf-activity-labels { display: grid; flex: 1; min-width: 0; gap: 1px; }
    .wf-activity-name, .wf-activity-project { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .wf-activity-project { font-size: 12px; color: var(--color-text-secondary, #b3b3b8); }
    .wf-activity-badge { font-size: 13px; white-space: nowrap; flex: none; color: #7caaff; }
    .wf-activity-badge[data-tone="warning"] { color: #e9b45e; }
    .wf-activity-badge[data-tone="ready"] { color: #7dceab; }
    .wf-activity-badge[data-tone="error"] { color: #f48c8c; }
    :root[data-theme="light"] .wf-activity-badge { color: #2459a7; }
    :root[data-theme="light"] .wf-activity-badge[data-tone="warning"] { color: #8c5214; }
    :root[data-theme="light"] .wf-activity-badge[data-tone="ready"] { color: #247454; }
    :root[data-theme="light"] .wf-activity-badge[data-tone="error"] { color: #a33e46; }
    .wf-activity-disclosure { position: absolute; inset-inline-start: 50%; top: 100%; transform: translateX(-50%);
      height: 17px; min-width: 32px; padding: 0 6px; display: flex; gap: 5px; align-items: center;
      justify-content: center; border-radius: 4px; opacity: .75; }
    .wf-activity-disclosure:hover, .wf-activity-disclosure[aria-expanded="true"] { opacity: 1; }
    .wf-activity-count { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .wf-activity-count:empty { display: none; }
    .wf-activity-chevron { width: 6px; height: 6px; flex: none; border-right: 1px solid currentColor;
      border-bottom: 1px solid currentColor; transform: rotate(45deg) translateY(-2px); opacity: .7; }
    .wf-activity-disclosure[aria-expanded="true"] .wf-activity-chevron { transform: rotate(225deg); }
    .wf-activity-menu { position: absolute; inset-inline-start: 50%; transform: translateX(-50%);
      top: calc(100% + 17px); width: min(490px, 72vw);
      max-height: min(350px, 45vh); overflow: auto; list-style: none; margin: 0; padding: 7px;
      color: var(--color-text-primary, #e8e8e8); background: var(--color-background-elevated-primary, #222225);
      border: 1px solid var(--color-border, #414145); border-radius: 8px; box-shadow: 0 8px 24px #0005;
      pointer-events: auto; -webkit-app-region: no-drag; }
    .wf-activity-menu[hidden] { display: none; }
    .wf-activity-line { width: 100%; justify-content: space-between; gap: 14px; padding: 7px 8px; border-radius: 4px; }
    .wf-activity-menu > li + li { border-top: 1px solid var(--color-border, #414145); }
    .wf-compact-activity :is(.wf-activity-preview, .wf-activity-line)[data-attention] { position: relative; }
    .wf-compact-activity [data-attention] { --wf-activity-attention-color: #7dceab; }
    .wf-compact-activity [data-attention="warning"] { --wf-activity-attention-color: #e9b45e; }
    .wf-compact-activity [data-attention="error"] { --wf-activity-attention-color: #f48c8c; }
    :root[data-theme="light"] .wf-compact-activity [data-attention="ready"] { --wf-activity-attention-color: #247454; }
    :root[data-theme="light"] .wf-compact-activity [data-attention="warning"] { --wf-activity-attention-color: #8c5214; }
    :root[data-theme="light"] .wf-compact-activity [data-attention="error"] { --wf-activity-attention-color: #a33e46; }
    .wf-compact-activity [data-attention]::after { content: ""; position: absolute; inset: 0;
      border: 1px solid var(--wf-activity-attention-color); border-radius: inherit;
      pointer-events: none; opacity: .65; animation: wf-activity-attention 2.6s ease-in-out infinite; }
    @keyframes wf-activity-attention { 0%, 100% { opacity: .24; } 50% { opacity: .95; } }
    :root[data-woodfish-paused] .wf-compact-activity [data-attention]::after { animation: none; }
    @media (prefers-reduced-motion: reduce) {
      .wf-compact-activity [data-attention]::after { animation: none; }
    }
  `);

  const finished = new Map();
  const pendingWeaponFlash = new Map();
  const seenCompletedTurns = new Map();
  const observedStartedTurns = new Map();
  const pendingUserInput = new Map();

  function rememberUserInput(id, threadId, fromSnapshot = false) {
    if ((typeof id !== "string" && typeof id !== "number") || typeof threadId !== "string") return false;
    pendingUserInput.set(String(id), { threadId, fromSnapshot });
    return true;
  }

  function observeUserInput(data) {
    if (data.type === "mcp-request" && INPUT_REQUESTS.has(data.request?.method)) {
      return rememberUserInput(data.request.id, data.request.params?.threadId);
    }
    if (data.type === "request-user-input-auto-resolution-snapshot" && Array.isArray(data.pendingRequests)) {
      for (const [id, request] of pendingUserInput) {
        if (request.fromSnapshot) pendingUserInput.delete(id);
      }
      for (const request of data.pendingRequests) rememberUserInput(request.requestId, request.conversationId, true);
      return true;
    }
    if (data.type === "request-user-input-auto-resolution-changed") {
      const change = data.change;
      if (change?.kind === "updated") return rememberUserInput(change.requestId, change.conversationId, true);
      if (change?.kind === "removed" || change?.kind === "timed-out") {
        return pendingUserInput.delete(String(change.requestId));
      }
    }
    if (data.type === "mcp-notification" && data.method === "serverRequest/resolved") {
      return pendingUserInput.delete(String((data.params ?? data.message?.params)?.requestId));
    }
    return false;
  }

  function updateWeaponStatus(rows) {
    // Publish only aggregate activity. The artwork can run with the status widget hidden.
    const chats = [...rows.values()];
    widget.toggleAttribute("data-wf-activity-working", chats.some(row => row.working));
    widget.toggleAttribute("data-wf-activity-question", chats.some(row => row.waitingForInput));
  }

  function noteWeaponCompletions(rows) {
    const now = Date.now();
    for (const [key, deadline] of pendingWeaponFlash) {
      if (deadline < now) pendingWeaponFlash.delete(key);
    }

    let flashes = 0;
    for (const [key, row] of rows) {
      if (ACTIVE_STATES.has(row.state) || row.state === "error") {
        pendingWeaponFlash.delete(key);
        continue;
      }
      if (ACTIVE_STATES.has(previous.get(key)?.state) && !pendingWeaponFlash.has(key)) {
        pendingWeaponFlash.set(key, now + WEAPON_UPDATE_GRACE);
      }
      if (row.state === "unread" && pendingWeaponFlash.delete(key)) {
        const startedTurn = observedStartedTurns.get(key);
        if (startedTurn) {
          seenCompletedTurns.set(key, startedTurn);
          observedStartedTurns.delete(key);
        }
        flashes += 1;
      }
    }
    for (let i = 0; i < flashes; i += 1) window.dispatchEvent(new Event("woodfish-thread-updated"));
  }
  let previous = new Map();
  let syncState = "loading";
  let syncTimer = 0;
  let syncInFlight = false;
  let syncAgain = false;
  let syncAfterNotice = false;
  const pending = new Map();
  let disposed = false;
  let header;
  let titleRegion;
  let frame;
  let scheduled = 0;
  let rendered = "";
  const resize = new ResizeObserver(queue);

  function render(items, visibleCount) {
    const empty = syncState === "loading" ? "正在同步对话状态" : syncState === "unavailable" ? "对话状态暂不可用" : "暂无活动对话";
    const key = JSON.stringify([visibleCount, syncState, items.map(({ key, name, state, project }) => [key, name, state, project])]);
    if (key === rendered) return;
    rendered = key;
    widget.toggleAttribute("data-empty", !items.length);
    widget.dataset.syncState = syncState;
    const hiddenAttention = visibleCount > 0 && items.slice(visibleCount).find(item => item.state !== "working");
    if (hiddenAttention) disclosure.dataset.attention = STATES[hiddenAttention.state][1];
    else delete disclosure.dataset.attention;
    if (!items.length) {
      previews.replaceChildren(make("span", "wf-activity-preview wf-activity-empty", empty));
      menu.replaceChildren();
      setMenuOpen(false);
      summary.setAttribute("aria-label", empty);
      return;
    }
    previews.replaceChildren(...items.slice(0, visibleCount).map(item => entry(item, false)));
    menu.replaceChildren(...items.map(item => entry(item, true)));
    counter.textContent = items.length > visibleCount ? `+${items.length - visibleCount}` : "";
    summary.setAttribute("aria-label", `${items.length} 个对话，${items.map(({ name, state, project }) => [project, name, STATES[state][0]].filter(Boolean).join(" ")).join("，")}`);
  }

  function entry(item, inMenu) {
    const line = make("button", inMenu ? "wf-activity-line" : "wf-activity-preview");
    line.type = "button";
    line.dataset.wfActivityThread = item.key;
    const labels = make("span", "wf-activity-labels");
    const project = make("span", "wf-activity-project", item.project || "未显示项目");
    const name = make("span", "wf-activity-name", item.name);
    const [label, tone] = STATES[item.state];
    if (item.state !== "working") line.dataset.attention = tone;
    const badge = make("span", "wf-activity-badge", label);
    badge.dataset.tone = tone;
    line.title = [item.project, item.name, label].filter(Boolean).join(" · ");
    labels.append(project, name);
    line.append(labels, badge);
    if (!inMenu) return line;
    const listItem = make("li");
    listItem.append(line);
    return listItem;
  }

  function setMenuOpen(open) {
    menu.hidden = !open;
    disclosure.setAttribute("aria-expanded", String(open));
  }

  function position(count) {
    if (!header || !count) return 0;
    const bounds = header.getBoundingClientRect();
    const panelTab = header.querySelector(RIGHT_PANE_TAB);
    const mainHeader = panelTab && header.querySelector("[data-app-shell-main-titlebar]");
    const title = header.querySelector("[data-app-shell-titlebar-content]")?.getBoundingClientRect();
    const start = Math.max(bounds.left + 16, (title?.right ?? bounds.left) + 20);
    const controlBounds = (mainHeader || header).getBoundingClientRect();
    const controls = [...(mainHeader || header).querySelectorAll('button, [role="button"], [data-app-shell-header-slot="end"]')]
      .map(element => element.getBoundingClientRect())
      .filter(rect => rect.width > 0 && rect.left >= (mainHeader ? start : bounds.left + bounds.width * 0.57));
    const end = Math.min(controlBounds.right - 16, ...controls.map(rect => rect.left - 16));
    const center = mainHeader ? (start + end) / 2 : innerWidth / 2;
    const room = Math.floor(2 * Math.min(center - start, end - center));
    const visibleCount = Math.min(count, Math.floor((room + CARD_GAP) / (MIN_CARD_WIDTH + CARD_GAP)));
    if (visibleCount < 1) return 0;
    const gaps = (visibleCount - 1) * CARD_GAP;
    const cardWidth = Math.min(CARD_WIDTH, Math.floor((room - gaps) / visibleCount));
    widget.style.top = `${bounds.top + bounds.height / 2}px`;
    widget.style.left = `${center}px`;
    widget.style.width = `${visibleCount * cardWidth + gaps}px`;
    widget.style.setProperty("--wf-activity-card-width", `${cardWidth}px`);
    return visibleCount;
  }

  function refresh() {
    scheduled = 0;
    frame = [...document.querySelectorAll(FRAME)].find(element => element.getBoundingClientRect().width > 0);
    const nextHeader = [...(frame?.querySelectorAll(HEADER) ?? [])].find(element => element.getBoundingClientRect().width > 0);
    const nextTitleRegion = nextHeader?.querySelector("[data-app-shell-main-titlebar]");
    if (header !== nextHeader || titleRegion !== nextTitleRegion) {
      resize.disconnect();
      header = nextHeader;
      titleRegion = nextTitleRegion;
      if (header) resize.observe(header);
      if (titleRegion) resize.observe(titleRegion);
    }

    if (finished.size && document.hasFocus()) {
      for (const node of document.querySelectorAll(`${ACTIVE_PAGE} [${CHAT_ID}]`)) {
        if (node.parentElement.getBoundingClientRect().width > 0) finished.delete(node.getAttribute(CHAT_ID));
      }
    }
    const items = syncState === "ready" ? [...previous.values()].filter(row => row.state).concat([...finished.values()]) : [];
    items.sort((a, b) => PRIORITY.indexOf(a.state) - PRIORITY.indexOf(b.state));
    const visibleCount = frame?.getAttribute("data-app-shell-sidebar-open") === "false" ? position(Math.max(1, items.length)) : 0;
    widget.hidden = visibleCount === 0;
    if (widget.hidden) setMenuOpen(false);
    render(items, visibleCount);
  }

  function queue() {
    if (!scheduled) scheduled = requestAnimationFrame(refresh);
  }

  function settleRequest(id, error, result) {
    const request = pending.get(id);
    if (!request) return;
    const { timer, resolve, reject } = request;
    pending.delete(id);
    clearTimeout(timer);
    if (error) reject(error);
    else resolve(result);
  }

  function requestDesktop(method, params) {
    return new Promise((resolve, reject) => {
      const id = `woodfish-compact-activity-${crypto.randomUUID()}`;
      const timer = setTimeout(() => settleRequest(id, new Error(`${method} timed out`)), 5500);
      pending.set(id, { resolve, reject, timer });
      Promise.resolve().then(() => window.electronBridge.sendMessageFromView({
        type: "mcp-request", hostId: HOST, priority: "background", source: "thread_hydration",
        request: { id, method, params }
      })).catch(error => settleRequest(id, error));
    });
  }

  async function addLoadedThreads(rows, addThread, sideTabs) {
    // Open chats can be present in the backend without appearing in thread/list.
    const ids = new Set(sideTabs.keys());
    for (const request of pendingUserInput.values()) ids.add(request.threadId);
    for (const row of previous.values()) {
      if (ACTIVE_STATES.has(row.state) && (!row.sideChat || sideTabs.has(row.key))) ids.add(row.key);
    }
    let cursor;
    const seenCursors = new Set();
    do {
      const page = await requestDesktop("thread/loaded/list", { limit: 50, cursor }).catch(() => null);
      if (disposed) return;
      if (!Array.isArray(page?.data)) break;
      for (const id of page.data) if (typeof id === "string") ids.add(id);
      cursor = page.nextCursor;
      if (!cursor || seenCursors.has(cursor)) break;
      seenCursors.add(cursor);
    } while (true);
    const missing = [...ids].filter(id => !rows.has(id));
    const reads = await Promise.allSettled(missing.map(threadId =>
      requestDesktop("thread/read", { threadId, includeTurns: false })
    ));
    if (disposed) return;
    for (const read of reads) {
      if (read.status === "fulfilled") addThread(read.value?.thread, read.value?.readState);
    }
  }

  function scheduleSync(delay = 180, afterNotice = false) {
    if (disposed) return;
    if (afterNotice) syncAfterNotice = true;
    if (syncInFlight) { syncAgain = true; return; }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(sync, delay);
  }

  async function sync() {
    if (disposed) return;
    // On a hidden window, reconcile once at startup and on real status changes.
    // Periodic snapshots can wait until the window becomes visible again.
    if (document.hidden && syncState !== "loading" && !syncAfterNotice) return;
    syncAfterNotice = false;
    syncInFlight = true;
    syncAgain = false;
    try {
      if (!window.electronBridge?.sendMessageFromView) throw new Error("Codex desktop bridge unavailable");
      const resolve = projectResolver(window.electronBridge.getInitialSidebarBootstrap?.());
      const rows = new Map();
      const sideTabs = sideChatTabs();
      function addThread(thread, readState) {
        if (typeof thread?.id !== "string") return;
        const sideTab = sideTabs.get(thread.id);
        if (thread.ephemeral && !sideTab) return;
        const isSubagent = thread.threadSource === "subagent" || thread.source?.subAgent != null ||
          (thread.parentThreadId && thread.agentRole);
        if (isSubagent) return;
        const waitingForInput = thread.status?.type === "active" &&
          thread.status.activeFlags?.includes("waitingOnUserInput") === true;
        const state = statusOf(thread, readState);
        const labels = sideTab ? {
          name: sideTab.textContent?.trim() || thread.name?.trim() || "未命名侧聊",
          project: "侧边聊天",
        } : resolve(thread);
        rows.set(thread.id, { key: thread.id, ...labels, state, waitingForInput, working: state === "working", sideChat: !!sideTab });
      }
      let cursor;
      const seenCursors = new Set();
      for (let pages = 0; pages < 8 && rows.size < 200; pages += 1) {
        const page = await requestDesktop("thread/list", { archived: false, limit: 50, sortKey: "updated_at", cursor });
        if (disposed) return;
        if (!Array.isArray(page?.data)) throw new Error("Invalid conversation snapshot");
        for (const thread of page.data) addThread(thread, page.readStates?.[thread?.id]);
        if (!page.nextCursor || seenCursors.has(page.nextCursor)) break;
        cursor = page.nextCursor;
        seenCursors.add(cursor);
      }
      await addLoadedThreads(rows, addThread, sideTabs);
      if (disposed) return;
      for (const [key, row] of finished) {
        if (row.sideChat && !sideTabs.has(key)) finished.delete(key);
      }
      // A turn can keep working while a desktop question is still unanswered.
      const inputThreads = new Set([...pendingUserInput.values()].map(request => request.threadId));
      for (const node of document.querySelectorAll(NATIVE_PENDING_INPUT)) {
        const nativeId = node.getAttribute("data-app-action-sidebar-thread-id");
        if (nativeId?.startsWith(`${HOST}:`)) inputThreads.add(nativeId.slice(HOST.length + 1));
      }
      for (const key of inputThreads) {
        const row = rows.get(key);
        if (!row) continue;
        row.waitingForInput = true;
        if (row.state !== "approval") row.state = "input";
      }
      for (const [key, row] of rows) {
        if (row.state) finished.delete(key);
        else if (ACTIVE_STATES.has(previous.get(key)?.state)) {
          finished.set(key, { ...row, state: "ended" });
        }
      }
      noteWeaponCompletions(rows);
      updateWeaponStatus(rows);
      previous = rows;
      for (const turns of [seenCompletedTurns, observedStartedTurns]) {
        for (const key of turns.keys()) if (!rows.has(key)) turns.delete(key);
      }
      syncState = "ready";
    } catch {
      updateWeaponStatus(new Map());
      syncState = "unavailable";
    } finally {
      syncInFlight = false;
      if (!disposed) {
        queue();
        const active = [...previous.values()].some(row => ACTIVE_STATES.has(row.state));
        const delay = active || syncState !== "ready" ? ACTIVE_RECONCILE_DELAY : IDLE_RECONCILE_DELAY;
        scheduleSync(syncAgain ? 180 : delay);
      }
    }
  }

  ctx.on(window, "message", ({ data }) => {
    if (data?.hostId !== HOST) return;
    if (observeUserInput(data)) scheduleSync(0, true);
    if (data.type === "mcp-response" && data.message) {
      settleRequest(data.message.id, data.message.error, data.message.result);
    }
    if (data.type === "mcp-notification" && STATUS_NOTICES.has(data.method)) {
      const payload = data.params ?? data.message?.params;
      const key = payload?.threadId;
      const turn = payload?.turn;
      if (typeof turn?.id === "string" && (previous.has(key) || sideChatTabs().has(key))) {
        if (data.method === "turn/started") observedStartedTurns.set(key, turn.id);
        // Replayed completion notices should not replay an already visible unread update.
        if (data.method === "turn/completed" && turn.status === "completed" &&
            seenCompletedTurns.get(key) !== turn.id &&
            (previous.get(key)?.state !== "unread" || observedStartedTurns.get(key) === turn.id)) {
          seenCompletedTurns.set(key, turn.id);
          pendingWeaponFlash.set(key, Date.now() + WEAPON_UPDATE_GRACE);
        }
      }
      scheduleSync(180, true);
    }
  });

  const observer = new MutationObserver(records => {
    const relevant = `${HEADER}, ${FRAME}, ${ACTIVE_PAGE}, [${CHAT_ID}]`;
    const nativeActivity = `${NATIVE_PENDING_INPUT}, ${SIDE_CHAT_TAB}`;
    if (records.some(({ target, type, attributeName, oldValue, addedNodes, removedNodes }) => {
      if (type === "attributes") {
        if (attributeName === "data-tab-id" && target.matches(RIGHT_PANE_TAB)) {
          return oldValue?.startsWith(SIDE_CHAT_PREFIX) || target.matches(SIDE_CHAT_TAB);
        }
        return attributeName === "data-sidebar-indicator" && target.matches(NATIVE_CHAT_ROW) &&
          (oldValue === "input" || target.matches(NATIVE_PENDING_INPUT));
      }
      if (widget.contains(target)) return false;
      return [...addedNodes, ...removedNodes].some(node => node instanceof Element &&
        (node.matches(nativeActivity) || node.querySelector(nativeActivity)));
    })) scheduleSync(0, true);
    if (records.some(({ target, type, attributeName, addedNodes, removedNodes }) => {
      if (widget.contains(target)) return false;
      if (type === "attributes") return attributeName !== "data-sidebar-indicator";
      if (target instanceof Element && target.closest(HEADER)) return true;
      return [...addedNodes, ...removedNodes].some(node => node instanceof Element && (node.matches(relevant) || node.querySelector(relevant)));
    })) queue();
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: [
    "data-app-shell-sidebar-open", "data-app-shell-active-page", CHAT_ID, "data-sidebar-indicator", "data-tab-id"
  ] });
  ctx.on(document, "visibilitychange", () => { if (!document.hidden) scheduleSync(0); });
  ctx.on(window, "focus", queue);
  ctx.on(window, "resize", queue);
  ctx.on(disclosure, "click", () => setMenuOpen(menu.hidden));
  ctx.on(widget, "click", event => {
    const button = event.target.closest?.("button[data-wf-activity-thread]");
    const id = button?.dataset.wfActivityThread;
    const selected = previous.get(id) ?? finished.get(id);
    if (!selected) return;
    setMenuOpen(false);
    if (selected.sideChat) {
      sideChatTabs().get(id)?.click();
      return;
    }
    // The desktop router accepts messages sent by the current window.
    const origin = window.location.origin;
    window.postMessage({ type: "navigate-to-route", path: `/local/${encodeURIComponent(id)}` },
      origin === "null" ? "*" : origin);
  });
  ctx.on(document, "pointerdown", event => {
    if (!menu.hidden && !widget.contains(event.target)) setMenuOpen(false);
  });
  ctx.on(document, "keydown", event => {
    if (!menu.hidden && event.key === "Escape") {
      const focused = menu.contains(document.activeElement);
      setMenuOpen(false);
      if (focused) disclosure.focus();
    }
  });
  queue();
  scheduleSync(0);

  return { dispose() {
    disposed = true;
    clearTimeout(syncTimer);
    for (const id of pending.keys()) settleRequest(id, new Error("Effect disposed"));
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(scheduled);
    widget.remove();
  } };
};
