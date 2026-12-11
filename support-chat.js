/*! HACKBORY support chat — cầu nối ntfy.sh
 *  Khách nhắn -> admin nhận qua app ntfy (topic AlexRyVipPro)
 *  Admin trả lời -> khách thấy ngay trong khung chat
 *    - rep thẳng trong app ntfy (topic AlexRyVipPro) -> web cũng hiện
 *    - hoặc rep trong admin.html (topic AlexRyVipPro_r_<mã>)
 *    - muốn chỉ 1 khách thấy: gõ "<mã>: nội dung" hoặc "<tên khách> nội dung"
 *      ví dụ khách tên Chory:  "Chory hello admin đây"  / gõ tắt "Cy hello admin đây"
 *      (gõ tắt = chữ đầu + chữ cuối của tên, hoặc vài chữ đầu: "Cho")
 *  Khách đóng khung chat -> admin nhận tin "CLOSE <mã>"
 *  Gắn vào web: <script src="support-chat.js"></script> ngay trước </body>
 */
(function () {
  'use strict';

  var CFG = {
    server: 'https://ntfy.sh',
    inbox: 'AlexRyVipPro',
    replyPrefix: 'AlexRyVipPro_r_',
    broadcast: 'AlexRyVipPro_bc',
    heading: 'HỖ TRỢ TRỰC TUYẾN',
    sub: 'Nhắn admin, trả lời ngay tại đây',
    waitNote: 'Admin sẽ trả lời ngay trong khung này. Đừng gửi mật khẩu / cookie.'
  };

  if (window.__bryChatLoaded) return;
  window.__bryChatLoaded = true;

  var LS = {
    get: function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  function makeCode() {
    var c = '', abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    for (var i = 0; i < 6; i++) c += abc.charAt(Math.floor(Math.random() * abc.length));
    return c;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function hhmm(ts) {
    var d = new Date((ts || Math.floor(Date.now() / 1000)) * 1000);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  var CODE = LS.get('brychat_code');
  if (!/^[a-z0-9]{6}$/.test(CODE)) { CODE = makeCode(); LS.set('brychat_code', CODE); }
  var REPLY_TOPIC = CFG.replyPrefix + CODE;
  var NAME = LS.get('brychat_name') || '';

  var ownIds = {};   // id các tin do chính khung này gửi -> không hiển thị lại

  function publish(topic, title, message, tags, priority) {
    var obj = { topic: topic, title: title, message: message, tags: tags || [] };
    if (priority) obj.priority = priority;
    return fetch(CFG.server + '/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(obj)
    }).then(function (r) {
      if (r.status === 429) throw new Error('Bạn gửi hơi nhanh, đợi vài giây rồi gửi lại nhé.');
      if (!r.ok) throw new Error('Không gửi được (' + r.status + '). Thử lại giúp mình.');
      return r.json();
    }).then(function (d) {
      if (d && d.id) ownIds[d.id] = 1;
      return d;
    });
  }

  var css = '' +
  '.brychat-fab{position:fixed;right:16px;bottom:18px;z-index:99997;width:58px;height:58px;border-radius:50%;border:1px solid #00ffcc55;' +
  'background:linear-gradient(145deg,#0b1220,#101a2b);color:#00ffcc;font-size:24px;cursor:pointer;display:flex;align-items:center;justify-content:center;' +
  'box-shadow:0 10px 30px #0008,0 0 18px #00ffcc33;transition:transform .18s,box-shadow .18s;-webkit-tap-highlight-color:transparent}' +
  '.brychat-fab:active{transform:scale(.94)}' +
  '.brychat-fab .brychat-badge{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#ff3b64;color:#fff;' +
  'font:600 12px/20px system-ui,sans-serif;text-align:center;padding:0 5px;display:none;box-shadow:0 0 12px #ff3b6499}' +
  '.brychat-fab .brychat-badge.on{display:block}' +
  '.brychat-panel{position:fixed;right:16px;bottom:88px;z-index:99998;width:min(360px,calc(100vw - 32px));height:min(520px,calc(100vh - 130px));' +
  'background:#0a0f18f2;backdrop-filter:blur(14px);border:1px solid #00ffcc33;border-radius:16px;display:none;flex-direction:column;overflow:hidden;' +
  'box-shadow:0 24px 60px #000a,0 0 24px #00ffcc22;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e8f4f2}' +
  '.brychat-panel.open{display:flex;animation:brychatIn .18s ease-out}' +
  '@keyframes brychatIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}' +
  '.brychat-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #ffffff12;background:#0d1626}' +
  '.brychat-head b{font-size:13px;letter-spacing:.6px;color:#00ffcc}' +
  '.brychat-head small{display:block;font-size:11px;color:#8fa6b2;font-weight:400;letter-spacing:0}' +
  '.brychat-dot{width:8px;height:8px;border-radius:50%;background:#00ffcc;box-shadow:0 0 10px #00ffcc;flex:0 0 auto}' +
  '.brychat-x{margin-left:auto;background:none;border:0;color:#8fa6b2;font-size:20px;cursor:pointer;line-height:1;padding:2px 4px}' +
  '.brychat-body{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;scrollbar-width:thin}' +
  '.brychat-msg{max-width:82%;padding:8px 11px;border-radius:12px;font-size:13.5px;line-height:1.45;word-break:break-word;white-space:pre-wrap}' +
  '.brychat-in{align-self:flex-start;background:#16202e;border:1px solid #ffffff10;border-bottom-left-radius:4px}' +
  '.brychat-out{align-self:flex-end;background:linear-gradient(135deg,#0f6b5c,#0a8f74);color:#eafffb;border-bottom-right-radius:4px}' +
  '.brychat-ts{display:block;font-size:10px;opacity:.55;margin-top:3px;text-align:right}' +
  '.brychat-note{font-size:11px;color:#7d93a0;text-align:center;line-height:1.4;padding:4px 8px}' +
  '.brychat-form{display:flex;gap:8px;padding:10px;border-top:1px solid #ffffff12;background:#0d1626}' +
  '.brychat-form input[type=text]{flex:1;min-width:0;background:#111c2b;border:1px solid #ffffff14;border-radius:10px;color:#e8f4f2;' +
  'padding:10px 12px;font-size:13.5px;outline:none}' +
  '.brychat-form input[type=text]:focus{border-color:#00ffcc66;box-shadow:0 0 0 2px #00ffcc1a}' +
  '.brychat-send{background:#00ffcc;border:0;color:#05221d;font-weight:700;border-radius:10px;padding:0 14px;cursor:pointer;font-size:13px}' +
  '.brychat-send:disabled{opacity:.5;cursor:default}' +
  '.brychat-intro{padding:6px 4px;display:flex;flex-direction:column;gap:9px}' +
  '.brychat-intro p{margin:0;font-size:13px;color:#a9bcc6;line-height:1.5}' +
  '.brychat-intro input{background:#111c2b;border:1px solid #ffffff14;border-radius:10px;color:#e8f4f2;padding:10px 12px;font-size:13.5px;outline:none}' +
  '.brychat-intro button{background:#00ffcc;border:0;color:#05221d;font-weight:700;border-radius:10px;padding:10px;cursor:pointer;font-size:13px}' +
  '.brychat-err{color:#ff8fa3;font-size:12px;text-align:center;padding:2px}' +
  '.brychat-banner{position:fixed;left:50%;transform:translateX(-50%);top:12px;z-index:99999;max-width:min(560px,calc(100vw - 24px));' +
  'background:#0d1626f2;border:1px solid #00ffcc55;border-radius:12px;padding:10px 34px 10px 14px;color:#dff8f3;font:13px/1.5 system-ui,sans-serif;' +
  'box-shadow:0 12px 34px #000a}' +
  '.brychat-banner b{color:#00ffcc;display:block;font-size:12px;letter-spacing:.6px;margin-bottom:2px}' +
  '.brychat-banner span.brychat-bx{position:absolute;right:8px;top:6px;cursor:pointer;color:#8fa6b2;font-size:17px;line-height:1}' +
  '@media(max-width:420px){.brychat-panel{right:8px;left:8px;width:auto;bottom:84px;height:min(74vh,540px)}.brychat-fab{right:12px;bottom:14px}}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var wrap = document.createElement('div');
  wrap.innerHTML =
    '<button class="brychat-fab" id="brychat-fab" aria-label="Hỗ trợ">💬<span class="brychat-badge" id="brychat-badge">0</span></button>' +
    '<section class="brychat-panel" id="brychat-panel">' +
      '<div class="brychat-head"><span class="brychat-dot"></span>' +
        '<div><b>' + CFG.heading + '</b><small>' + CFG.sub + '</small></div>' +
        '<button class="brychat-x" id="brychat-x" aria-label="Đóng">✕</button>' +
      '</div>' +
      '<div class="brychat-body" id="brychat-body"></div>' +
      '<form class="brychat-form" id="brychat-form">' +
        '<input type="text" id="brychat-text" maxlength="1500" autocomplete="off" placeholder="Nhập tin nhắn...">' +
        '<button class="brychat-send" id="brychat-send" type="submit">Gửi</button>' +
      '</form>' +
    '</section>';
  document.body.appendChild(wrap);

  var fab = document.getElementById('brychat-fab');
  var panel = document.getElementById('brychat-panel');
  var bodyEl = document.getElementById('brychat-body');
  var form = document.getElementById('brychat-form');
  var input = document.getElementById('brychat-text');
  var sendBtn = document.getElementById('brychat-send');
  var badge = document.getElementById('brychat-badge');

  var log = [];
  try { log = JSON.parse(LS.get('brychat_log_' + CODE) || '[]') || []; } catch (e) { log = []; }
  var unread = 0, sentCount = 0, closeNotified = false, lastSend = 0, seen = {};
  var es = null;

  function saveLog() {
    if (log.length > 80) log = log.slice(-80);
    LS.set('brychat_log_' + CODE, JSON.stringify(log));
  }

  function render(extra) {
    var html = '';
    if (!NAME) {
      html += '<div class="brychat-intro">' +
        '<p>Chào bạn 👋 Cho mình biết tên (hoặc biệt danh) để admin tiện trả lời:</p>' +
        '<input type="text" id="brychat-name" maxlength="24" placeholder="Tên của bạn">' +
        '<button type="button" id="brychat-start">Bắt đầu chat</button></div>';
    }
    for (var i = 0; i < log.length; i++) {
      var m = log[i];
      html += '<div class="brychat-msg ' + (m.dir === 'in' ? 'brychat-in' : 'brychat-out') + '">' +
        esc(m.text) + '<span class="brychat-ts">' + esc(m.time || '') + '</span></div>';
    }
    if (NAME && !log.length) html += '<div class="brychat-note">Gõ tin nhắn bên dưới, admin nhận được ngay trên điện thoại.</div>';
    if (NAME) html += '<div class="brychat-note">' + esc(CFG.waitNote) + '</div>';
    if (extra) html += '<div class="brychat-err">' + esc(extra) + '</div>';
    bodyEl.innerHTML = html;
    bodyEl.scrollTop = bodyEl.scrollHeight;

    var startBtn = document.getElementById('brychat-start');
    if (startBtn) {
      startBtn.onclick = function () {
        NAME = (document.getElementById('brychat-name').value || '').trim() || 'Khách';
        LS.set('brychat_name', NAME);
        render();
        try { input.focus(); } catch (e) {}
      };
    }
  }

  function addMsg(dir, text, time, id) {
    if (id) { if (seen[id]) return; seen[id] = 1; }
    log.push({ dir: dir, text: text, time: time || hhmm(), ts: Date.now() });
    saveLog();
    render();
    if (dir === 'in' && !panel.classList.contains('open')) {
      unread++;
      badge.textContent = unread > 9 ? '9+' : unread;
      badge.classList.add('on');
      beep();
    }
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  function notifyClose() {
    if (!sentCount || closeNotified) return;
    closeNotified = true;
    publish(CFG.inbox, 'CLOSE ' + CODE,
      'Khách đã ĐÓNG khung hỗ trợ.\nTên: ' + (NAME || 'Khách') + '\nSố tin đã gửi: ' + sentCount +
      '\nTrả lời: ' + REPLY_TOPIC, ['door']).catch(function () {});
  }

  fab.onclick = function () {
    var open = panel.classList.toggle('open');
    if (open) {
      unread = 0; badge.classList.remove('on');
      render();
      bodyEl.scrollTop = bodyEl.scrollHeight;
      if (NAME && window.innerWidth > 420) setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
    } else {
      notifyClose();
    }
  };
  document.getElementById('brychat-x').onclick = function () {
    panel.classList.remove('open');
    notifyClose();
  };
  window.addEventListener('pagehide', function () {
    if (panel.classList.contains('open')) notifyClose();
  });

  form.onsubmit = function (e) {
    e.preventDefault();
    if (!NAME) { render('Nhập tên trước đã nhé.'); return; }
    var text = (input.value || '').trim();
    if (!text) return;
    if (Date.now() - lastSend < 1500) { render('Gửi chậm chút thôi bạn ơi.'); return; }
    lastSend = Date.now();
    sendBtn.disabled = true;
    publish(CFG.inbox, 'CHAT ' + CODE + ' • ' + NAME, text, ['speech_balloon'], 3)
      .then(function () {
        closeNotified = false;
        sentCount++;
        input.value = '';
        addMsg('out', text);
      })
      .catch(function (err) { render(err.message || 'Lỗi gửi tin.'); })
      .then(function () { sendBtn.disabled = false; });
  };

  function listen() {
    try { es = new EventSource(CFG.server + '/' + REPLY_TOPIC + '/sse?since=12h'); } catch (e) { return; }
    es.addEventListener('message', function (ev) {
      var d;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (!d || d.event !== 'message' || !d.message) return;
      addMsg('in', d.message, hhmm(d.time), d.id);
    });
  }
  listen();

  /* --- Admin trả lời trực tiếp trong app ntfy (topic hộp thư chung) -> hiện luôn trong khung chat --- */
  var PAGE_TS = Math.floor(Date.now() / 1000);

  /* ---------- Nhận diện người nhận: theo MÃ hoặc theo TÊN ---------- */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/đ/g, 'd')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  var KNOWN = {};   // mã khách khác -> tên (lấy từ tiêu đề "CHAT <mã> • <tên>")

  function nameKeys(name) {
    var keys = {}, n = norm(name);
    var parts = String(name == null ? '' : name).trim().split(/\s+/).map(norm).filter(Boolean);
    if (!n) return keys;
    keys[n] = 1;                                                   // "chory"
    if (parts.length > 1) { keys[parts[0]] = 1; keys[parts[parts.length - 1]] = 1; }
    if (n.length >= 2) keys[n.charAt(0) + n.charAt(n.length - 1)] = 1;   // Chory -> "cy"
    return keys;
  }

  // token có phải là tên mình không (đủ tên / gõ tắt chữ đầu+cuối / gõ thiếu vài chữ đầu)
  function looksLikeMe(token, myName) {
    var t = norm(token), n = norm(myName);
    if (!t || !n) return false;
    if (nameKeys(myName)[t]) return true;
    if (t.length >= 2 && t.length < n.length && n.indexOf(t) === 0) return true;   // "Cho" -> chory
    return false;
  }

  function looksLikeOther(token) {
    for (var c in KNOWN) {
      if (!KNOWN.hasOwnProperty(c)) continue;
      if (c !== CODE && looksLikeMe(token, KNOWN[c])) return true;
    }
    return false;
  }

  // trả về {text: "nội dung"} nếu tin này dành cho mình, null nếu không
  function route(text) {
    var raw = String(text || '').trim();
    if (!raw) return null;

    // 1) dạng mã: "[abc123] nd" | "abc123: nd" | "abc123 - nd"
    var mc = raw.match(/^\s*(?:\[([A-Za-z0-9]{6})\]|([A-Za-z0-9]{6})\s*[:：\-])\s*([\s\S]+)$/);
    if (mc) {
      var target = String(mc[1] || mc[2] || '').toLowerCase();
      return target === CODE ? { text: mc[3].trim() } : null;
    }

    // 2) dạng tên: "Chory nd" | "Chory: nd" | "@Chory nd" | "Cy nd"
    var mn = raw.match(/^\s*@?([^\s:：,\-]+)\s*([:：,\-])?\s+([\s\S]*\S)\s*$/);
    if (mn) {
      var token = mn[1], sep = mn[2], rest = mn[3].trim();
      if (separatorIsBroadcast(token, sep)) return { text: rest };
      if (looksLikeMe(token, NAME)) return { text: rest };
      if (sep) return null;                 // "Tên: nd" -> rõ ràng gửi cho người khác
      if (looksLikeOther(token)) return null;
    }

    return { text: raw };                   // không ghi tên ai -> thông báo chung
  }

  function separatorIsBroadcast(token, sep) {
    if (!sep) return false;
    var t = norm(token);
    return t === 'all' || t === 'tatca' || t === 'moinguoi';
  }

  function rememberGuest(d) {
    var m = /^CHAT\s+([A-Za-z0-9]{6})\s*[•·]\s*([\s\S]+)$/.exec(String(d.title || '').trim());
    if (!m) return;
    var c = m[1].toLowerCase(), nm = m[2].trim();
    if (c !== CODE && nm) KNOWN[c] = nm;
  }

  function onInboxMessage(d) {
    if (!d || d.event !== 'message') return;
    var title = String(d.title || '');
    if (/^\s*(CHAT|CLOSE)\b/i.test(title)) return;   // tin của khách khác / báo đóng khung
    if (ownIds[d.id]) return;                         // chính khung này vừa gửi
    if ((d.time || 0) < PAGE_TS - 120) return;        // bỏ tin cũ trước khi mở trang
    var text = String(d.message || '').trim();
    if (!text) return;

    var t = title.trim().toLowerCase();
    if (/^[a-z0-9]{6}$/.test(t) && t !== CODE) return;   // tiêu đề là mã khách khác

    var r = route(text);
    if (!r) return;
    addMsg('in', r.text, hhmm(d.time), d.id);
  }

  (function listenInbox() {
    var ies;
    try { ies = new EventSource(CFG.server + '/' + CFG.inbox + '/sse?since=12h'); } catch (e) { return; }
    ies.addEventListener('message', function (ev) {
      var d;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      rememberGuest(d);
      onInboxMessage(d);
    });
  })();

  var actx = null;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.06;
      o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + 0.14);
    } catch (e) {}
  }

  (function broadcast() {
    var bcEs;
    try { bcEs = new EventSource(CFG.server + '/' + CFG.broadcast + '/sse'); } catch (e) { return; }
    bcEs.addEventListener('message', function (ev) {
      var d;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (!d || d.event !== 'message' || !d.message) return;
      var b = document.createElement('div');
      b.className = 'brychat-banner';
      b.innerHTML = '<b>' + esc(d.title || 'THÔNG BÁO') + '</b>' + esc(d.message) + '<span class="brychat-bx">✕</span>';
      b.querySelector('.brychat-bx').onclick = function () { b.remove(); };
      document.body.appendChild(b);
      setTimeout(function () { if (b.parentNode) b.remove(); }, 60000);
    });
  })();

  function boot() { render(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.BryChat = {
    code: CODE,
    name: NAME,
    topic: REPLY_TOPIC,
    open: function () { if (!panel.classList.contains('open')) fab.click(); },
    _route: route,
    _known: KNOWN,
    _remember: rememberGuest
  };
})();

/* ==================================================================
 * BRYCHAT PLUS — gói nâng cấp (không sửa phần lõi ở trên)
 *  - Trạng thái shop online/offline realtime
 *  - Thanh emoji nhanh
 *  - Menu: đổi tên, xoá hội thoại, tải lịch sử
 *  - Chống gửi trùng (spam tap)
 *  - Nhấp nháy tiêu đề + bíp khi có tin mới lúc khung đang đóng
 *  - Hiện "Admin đang gõ..." realtime
 * ================================================================== */
(function () {
  'use strict';
  if (window.__bryChatPlus) return;
  window.__bryChatPlus = true;

  var CFG = {
    server: 'https://ntfy.sh',
    status: 'AlexRyVipPro_status',
    typingPrefix: 'AlexRyVipPro_t_'
  };
  var LSG = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  var LSS = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  var CODE = LSG('brychat_code') || '';
  var fab = document.getElementById('brychat-fab');
  var panel = document.getElementById('brychat-panel');
  var body = document.getElementById('brychat-body');
  var form = document.getElementById('brychat-form');
  var input = document.getElementById('brychat-text');
  var badge = document.getElementById('brychat-badge');
  if (!fab || !panel || !form || !input) return;

  /* ---------- CSS bổ sung ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.brychat-menu{margin-left:6px;background:none;border:0;color:#8fa6b2;font-size:17px;cursor:pointer;line-height:1;padding:2px 4px}' +
    '.brychat-pop{position:absolute;right:10px;top:48px;z-index:5;background:#0d1626;border:1px solid #00ffcc44;border-radius:12px;' +
    'padding:6px;display:none;min-width:170px;box-shadow:0 14px 34px #000a}' +
    '.brychat-pop.open{display:block}' +
    '.brychat-pop button{display:block;width:100%;text-align:left;background:none;border:0;color:#d8ecf2;font:13px/1 system-ui,sans-serif;' +
    'padding:9px 10px;border-radius:8px;cursor:pointer}' +
    '.brychat-pop button:hover{background:#00ffcc14}' +
    '.brychat-emoji{display:flex;gap:4px;padding:6px 10px 0;flex-wrap:wrap}' +
    '.brychat-emoji button{background:#111c2b;border:1px solid #ffffff12;border-radius:8px;font-size:15px;line-height:1;' +
    'padding:4px 7px;cursor:pointer}' +
    '.brychat-emoji button:active{transform:scale(.92)}' +
    '.brychat-unread-note{font-size:11px;color:#00ffcc;text-align:center;padding:2px}' +
    '.brychat-typing{font-size:11px;color:#8fa6b2;padding:0 12px 6px;height:14px}' +
    '.brychat-panel{position:fixed}' +
    '.brychat-dot.off{background:#ff5c7a;box-shadow:0 0 10px #ff5c7a}';
  document.head.appendChild(css);

  /* ---------- trạng thái shop online/offline ---------- */
  var dot = panel.querySelector('.brychat-dot');
  var subEl = panel.querySelector('.brychat-head small');
  var online = true;
  function setStatus(isOn) {
    online = !!isOn;
    if (dot) dot.classList.toggle('off', !online);
    if (subEl) subEl.textContent = online ? 'Admin đang online · trả lời ngay tại đây' : 'Admin đang offline · để lại tin, sẽ trả lời sau';
  }
  try {
    var st = new EventSource(CFG.server + '/' + CFG.status + '/sse');
    st.addEventListener('message', function (ev) {
      var d = null;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (!d || d.event === 'open' || !d.message) return;
      var m = String(d.message).toLowerCase();
      setStatus(m.indexOf('offline') < 0);
    });
    st.onerror = function () { };
  } catch (e) {}
  try { setStatus(LSG('brychat_shop') !== 'off'); } catch (e) {}

  /* ---------- emoji nhanh ---------- */
  var emo = document.createElement('div');
  emo.className = 'brychat-emoji';
  ['😀', '👍', '🙏', '❤️', '🔥', '🎁', '💸', '✅'].forEach(function (e) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = e;
    b.onclick = function () {
      input.value += e;
      input.focus();
    };
    emo.appendChild(b);
  });
  form.parentNode.insertBefore(emo, form);

  /* ---------- menu ⋯ ---------- */
  var head = panel.querySelector('.brychat-head');
  var menuBtn = document.createElement('button');
  menuBtn.className = 'brychat-menu';
  menuBtn.setAttribute('aria-label', 'Tùy chọn');
  menuBtn.textContent = '⋯';
  head.appendChild(menuBtn);

  var pop = document.createElement('div');
  pop.className = 'brychat-pop';
  pop.innerHTML =
    '<button data-a="rename">✏️ Đổi tên hiển thị</button>' +
    '<button data-a="save">⬇️ Tải lịch sử chat</button>' +
    '<button data-a="clear">🗑️ Xoá hội thoại</button>';
  panel.appendChild(pop);
  panel.style.position = 'fixed';

  menuBtn.onclick = function (e) {
    e.stopPropagation();
    pop.classList.toggle('open');
  };
  document.addEventListener('click', function (e) {
    if (!pop.contains(e.target) && e.target !== menuBtn) pop.classList.remove('open');
  });

  pop.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    var act = btn.getAttribute('data-a');
    pop.classList.remove('open');

    if (act === 'rename') {
      var cur = LSG('brychat_name') || '';
      var n = prompt('Tên bạn muốn admin thấy:', cur);
      if (n == null) return;
      n = String(n).trim().slice(0, 24);
      if (!n) return;
      LSS('brychat_name', n);
      location.reload();
    }

    if (act === 'save') {
      var lines = [];
      var nodes = body ? body.querySelectorAll('.brychat-msg') : [];
      Array.prototype.forEach.call(nodes, function (n) {
        var out = n.classList.contains('brychat-out');
        var ts = n.querySelector('.brychat-ts');
        lines.push((out ? '[Bạn] ' : '[Admin] ') + n.textContent.replace(ts ? ts.textContent : '', '').trim() +
          (ts ? '  (' + ts.textContent.trim() + ')' : ''));
      });
      if (!lines.length) { alert('Chưa có tin nhắn nào.'); return; }
      var blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'chat-' + (CODE || 'khach') + '.txt';
      document.body.appendChild(a); a.click(); a.remove();
    }

    if (act === 'clear') {
      if (!confirm('Xoá toàn bộ hội thoại trên máy này? (Admin vẫn giữ bản của họ)')) return;
      try { localStorage.removeItem('brychat_log'); } catch (e) {}
      if (body) body.innerHTML = '';
      if (badge) { badge.textContent = '0'; badge.classList.remove('on'); }
    }
  });


  /* ---------- bíp + nhấp nháy tiêu đề khi có tin mới lúc khung đóng ---------- */
  var titleBase = document.title, flash = null, unread = 0;
  function stopFlash() {
    if (flash) { clearInterval(flash); flash = null; }
    document.title = titleBase;
  }
  function startFlash(n) {
    if (flash) return;
    var on = false;
    flash = setInterval(function () {
      document.title = on ? titleBase : '(' + n + ') Tin nhắn mới';
      on = !on;
    }, 900);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { stopFlash(); unread = 0; if (badge && !panel.classList.contains('open')) { badge.textContent = '0'; badge.classList.remove('on'); } }
  });

  function beepOnce() {
    try {
      var a = new (window.AudioContext || window.webkitAudioContext)();
      var o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.07;
      o.connect(g); g.connect(a.destination);
      o.start(); o.stop(a.currentTime + 0.16);
    } catch (e) {}
  }

  if (body && window.MutationObserver) {
    var lastCount = body.querySelectorAll('.brychat-in').length;
    var mo = new MutationObserver(function () {
      var n = body.querySelectorAll('.brychat-in').length;
      if (n > lastCount) {
        var fresh = n - lastCount;
        lastCount = n;
        if (!panel.classList.contains('open')) {
          unread += fresh;
          if (badge) { badge.textContent = unread > 9 ? '9+' : String(unread); badge.classList.add('on'); }
          beepOnce();
          if (document.hidden) startFlash(unread);
        }
      } else if (n < lastCount) {
        lastCount = n;
      }
    });
    mo.observe(body, { childList: true, subtree: true });
    fab.addEventListener('click', function () {
      unread = 0;
      stopFlash();
      if (badge) { badge.textContent = '0'; badge.classList.remove('on'); }
      lastCount = body.querySelectorAll('.brychat-in').length;
    });
  }

  /* ---------- "Admin đang gõ..." ---------- */
  var typingEl = document.createElement('div');
  typingEl.className = 'brychat-typing';
  body.parentNode.insertBefore(typingEl, body.nextSibling);
  var typingTimer = null;

  try {
    var ts = new EventSource(CFG.server + '/' + CFG.typingPrefix + CODE + '/sse');
    ts.addEventListener('message', function (ev) {
      var d = null;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (!d || !d.message) return;
      if (String(d.message).toUpperCase().indexOf('TYPING') !== 0) return;
      typingEl.textContent = 'Admin đang gõ…';
      clearTimeout(typingTimer);
      typingTimer = setTimeout(function () { typingEl.textContent = ''; }, 3500);
    });
    ts.onerror = function () {};
  } catch (e) {}
})();
