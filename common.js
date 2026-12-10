const firebaseConfig = { apiKey: "AIzaSyD6wNaWWjHJqfMSkGj01iN3_jC6SeVIj4c", authDomain: "project-x-game-b8c43.firebaseapp.com", databaseURL: "https://project-x-game-b8c43-default-rtdb.firebaseio.com", projectId: "project-x-game-b8c43", storageBucket: "project-x-game-b8c43.firebasestorage.app", messagingSenderId: "96076447047", appId: "1:96076447047:web:b2a77f3a687a3119e52062" };
const storage = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} } };

const SETTINGS_KEY = 'pxSettings_v3'; const QUALITY_PRESETS = { low: { particles: 20, glow: false, blood: false, shake: false }, medium: { particles: 45, glow: true, blood: true, shake: false }, high: { particles: 70, glow: true, blood: true, shake: true } }; const DEFAULT_SETTINGS = { quality: 'high', particles: 70, glow: true, anim: true, blood: true, shake: true, touch: 'auto', joySize: 120, joyOpacity: 70, joySide: 'left', snakeInput: 'swipe' };
let settings = { ...DEFAULT_SETTINGS }; try { const raw = storage.get(SETTINGS_KEY); if (raw) settings = { ...settings, ...JSON.parse(raw) }; } catch(e){}

function saveSettings(){ storage.set(SETTINGS_KEY, JSON.stringify(settings)); }
function isTouchDevice(){ return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0); }
function shouldShowTouch(){ if (settings.touch === 'always') return true; if (settings.touch === 'off') return false; return isTouchDevice(); }
function applySettings(){ document.body.classList.toggle('no-glow', !settings.glow); document.body.classList.toggle('no-anim', !settings.anim); resetParticles(); if(typeof updateTouchUI === 'function') updateTouchUI(); }

if(document.getElementById('settings-open')){
  document.getElementById('settings-open').onclick = () => { document.getElementById('settings-overlay').classList.add('active'); syncSettingsUI(); };
  document.getElementById('settings-close').onclick = () => document.getElementById('settings-overlay').classList.remove('active');
  document.getElementById('settings-overlay').onclick = (e) => { if (e.target.id === 'settings-overlay') document.getElementById('settings-overlay').classList.remove('active'); };
  document.querySelectorAll('[data-stab]').forEach(tab => { tab.onclick = () => { document.querySelectorAll('[data-stab]').forEach(t => t.classList.toggle('active', t === tab)); document.querySelectorAll('.settings-pane').forEach(p => p.classList.remove('active')); document.getElementById('pane-' + tab.dataset.stab).classList.add('active'); }; });
}

function syncSettingsUI(){
  if(!document.getElementById('pane-graphics')) return;
  document.querySelectorAll('[data-q]').forEach(b => {
    b.classList.toggle('active', b.dataset.q === settings.quality);
    b.onclick = () => { settings.quality = b.dataset.q; const preset = QUALITY_PRESETS[settings.quality]; settings.particles = preset.particles; settings.glow = preset.glow; settings.blood = preset.blood; settings.shake = preset.shake; saveSettings(); applySettings(); syncSettingsUI(); };
  });
  bindToggle('set-glow', 'glow'); bindToggle('set-anim', 'anim'); bindToggle('set-blood', 'blood'); bindToggle('set-shake', 'shake');
  bindRange('set-particles', 'particles', 'set-particles-val'); bindRange('set-joysize', 'joySize', 'set-joysize-val'); bindRange('set-joyopacity', 'joyOpacity', 'set-joyopacity-val');
  bindSelect('set-touch', 'touch'); bindSelect('set-joyside', 'joySide'); bindSelect('set-snakeinput', 'snakeInput');
}
function bindToggle(id, key){ const el = document.getElementById(id); if (!el) return; el.classList.toggle('on', !!settings[key]); el.onclick = () => { settings[key] = !settings[key]; el.classList.toggle('on', settings[key]); saveSettings(); applySettings(); }; }
function bindRange(id, key, valId){ const el = document.getElementById(id); const val = document.getElementById(valId); if (!el || !val) return; el.value = settings[key]; val.textContent = settings[key]; el.oninput = () => { settings[key] = parseInt(el.value, 10); val.textContent = settings[key]; saveSettings(); if (key === 'particles') resetParticles(); }; }
function bindSelect(id, key){ const el = document.getElementById(id); if (!el) return; el.value = settings[key]; el.onchange = () => { settings[key] = el.value; saveSettings(); applySettings(); }; }

let FB = null;
async function initFB() {
  if (FB) return FB;
  const [appMod, dbMod, authMod] = await Promise.all([import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"), import("https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js"), import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js")]);
  const app = appMod.initializeApp(firebaseConfig); const db = dbMod.getDatabase(app); const auth = authMod.getAuth(app);
  if (!auth.currentUser) { await new Promise((res, rej) => { const unsub = authMod.onAuthStateChanged(auth, u => { if (u) { unsub(); res(); } }); authMod.signInAnonymously(auth).catch(rej); }); }
  FB = { db, uid: auth.currentUser.uid, ref: (p) => dbMod.ref(db, p), set: dbMod.set, get: dbMod.get, push: dbMod.push, onValue: dbMod.onValue, runTransaction: dbMod.runTransaction };
  return FB;
}
function genCode() { const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)]; return s; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function setupChat(prefix, roomCode, name){
  const messagesEl = document.getElementById(prefix + '-chat-messages'); if (!messagesEl) return;
  const key = '_' + prefix + 'Online'; const state = window[key]; if (!state) return;
  state.chatUnsub = FB.onValue(FB.ref('rooms/' + roomCode + '/chat'), (snap) => {
    const msgs = snap.val() || {}; messagesEl.innerHTML = '';
    Object.entries(msgs).sort((a,b) => a[1].ts - b[1].ts).forEach(([id, m]) => { const d = document.createElement('div'); d.className = 'chat-msg'; d.innerHTML = '<b>' + escapeHtml(m.name) + '</b>' + escapeHtml(m.text); messagesEl.appendChild(d); });
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}
async function sendChatTo(prefix){
  const key = '_' + prefix + 'Online'; const state = window[key]; if (!state || !FB) return;
  const inputEl = document.getElementById(prefix + '-chat-input'); const text = (inputEl.value || '').trim(); if (!text) return; inputEl.value = '';
  await FB.push(FB.ref('rooms/' + state.code + '/chat'), { name: state.name || 'Игрок', text: text.substring(0, 200), ts: Date.now() });
}

const canvas = document.getElementById('bg'); const ctx = canvas.getContext('2d'); let W, H, particles = [];
function resizeBg(){ W = canvas.width = innerWidth; H = canvas.height = innerHeight; } resizeBg(); addEventListener('resize', resizeBg);
function resetParticles(){ particles = []; for (let i = 0; i < settings.particles; i++) particles.push({ x: Math.random()*W, y: Math.random()*H, vx: (Math.random()-.5)*.45, vy: (Math.random()-.5)*.45, r: Math.random()*1.8+.8, hue: Math.random() < .5 ? 0 : 15 + Math.random()*10 }); } resetParticles();
(function bgLoop(){ if(!ctx) return; ctx.clearRect(0,0,W,H); for (const p of particles){ p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fillStyle = `hsla(${p.hue},90%,65%,.85)`; ctx.fill(); } if (settings.glow){ for (let i = 0; i < particles.length; i++) for (let j = i+1; j < particles.length; j++){ const a = particles[i], b = particles[j]; const dx = a.x-b.x, dy = a.y-b.y, d2 = dx*dx+dy*dy; if (d2 < 16900){ ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.strokeStyle = `rgba(220,60,60,${(1-Math.sqrt(d2)/130)*.25})`; ctx.lineWidth = 1; ctx.stroke(); } } } requestAnimationFrame(bgLoop); })();

window.addEventListener('load', () => { setTimeout(() => { const splash = document.getElementById('splash'); if(splash) { splash.classList.add('hidden'); setTimeout(() => splash.remove(), 800); } }, 2000); });
applySettings();