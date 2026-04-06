
const API = 'http://localhost:8080/api';

// ── STATE ────────────────────────────────────────────────────
let foodLog = JSON.parse(localStorage.getItem('nutriscan_log') || '[]');
let uploadedFile = null;
let selectedFood = null;
let serverOnline = false;

// ── INIT ─────────────────────────────────────────────────────
window.onload = () => {
  checkServer();
  renderLog();
  setInterval(checkServer, 15000);
};

// ── SERVER CHECK ─────────────────────────────────────────────
async function checkServer() {
  try {
    const r = await fetch(`${API}/health`, { signal: AbortSignal.timeout(3000) });
    serverOnline = r.ok;
  } catch { serverOnline = false; }
  const dot  = document.getElementById('statusDot');
  const text = document.getElementById('statusText');
  dot.className  = 'status-dot' + (serverOnline ? '' : ' offline');
  text.textContent = serverOnline ? 'Server online' : 'Offline mode';
}

// ── TABS ─────────────────────────────────────────────────────
function switchTab(t) {
  document.querySelectorAll('.tab').forEach((b, i) =>
    b.classList.toggle('active', ['search','scan'][i] === t));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.getElementById('panel-' + t).classList.add('active');
}

// ── SEARCH ───────────────────────────────────────────────────
function onSearchInput(v) {
  document.getElementById('clearBtn').style.display = v ? 'block' : 'none';
  if (v.length < 2) { hideSuggestions(); return; }
  if (serverOnline) fetchSuggestions(v); else localSuggest(v);
}

async function fetchSuggestions(q) {
  try {
    const r = await fetch(`${API}/food/search?q=${encodeURIComponent(q)}&limit=6`);
    const data = await r.json();
    showSuggestions(data);
  } catch { localSuggest(q); }
}

function localSuggest(q) {
  const results = LOCAL_DB.filter(f =>
    f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 6);
  showSuggestions(results);
}

function showSuggestions(items) {
  const el = document.getElementById('suggestions');
  if (!items.length) { hideSuggestions(); return; }
  el.innerHTML = items.map(f => `
    <div class="suggestion-item" onclick="selectSuggestion(${JSON.stringify(f).replace(/"/g,'&quot;')})">
      <div>
        <div class="suggestion-name">${f.name}</div>
        <div class="suggestion-cat">${f.category || ''} · per ${f.servingSize || '100g'}</div>
      </div>
      <div class="suggestion-cal">${f.calories} kcal</div>
    </div>`).join('');
  el.style.display = 'block';
  document.getElementById('emptyState').style.display = 'none';
}

function hideSuggestions() {
  document.getElementById('suggestions').style.display = 'none';
}

async function doSearch() {
  const q = document.getElementById('searchInput').value.trim();
  if (!q) return;
  hideSuggestions();
  let food = null;
  if (serverOnline) {
    try {
      const r = await fetch(`${API}/food/search?q=${encodeURIComponent(q)}&limit=1`);
      const data = await r.json();
      if (data.length) food = data[0];
    } catch {}
  }
  if (!food) food = LOCAL_DB.find(f => f.name.toLowerCase().includes(q.toLowerCase()));
  if (food) showFoodResult(food, 'searchResult');
  else {
    document.getElementById('searchResult').innerHTML =
      `<div class="empty-state"><div class="empty-icon">🤷</div><div class="empty-text">No results for "${q}". Try another name.</div></div>`;
    document.getElementById('emptyState').style.display = 'none';
  }
}

function selectSuggestion(f) {
  document.getElementById('searchInput').value = f.name;
  hideSuggestions();
  showFoodResult(f, 'searchResult');
}

function clearSearch() {
  document.getElementById('searchInput').value = '';
  document.getElementById('clearBtn').style.display = 'none';
  document.getElementById('suggestions').style.display = 'none';
  document.getElementById('searchResult').innerHTML = '';
  document.getElementById('emptyState').style.display = 'block';
  selectedFood = null;
}

// ── SHOW FOOD RESULT ─────────────────────────────────────────
function showFoodResult(f, targetId) {
  selectedFood = f;
  document.getElementById('emptyState').style.display = 'none';
  const maxCal=900, maxPro=50, maxFat=100, maxEng=3800;
  const pct = (v, m) => Math.min(100, (v/m)*100).toFixed(1);

  document.getElementById(targetId).innerHTML = `
    <div class="result-card">
      <div class="result-header">
        <div class="result-name">${f.name}</div>
        <div class="result-meta">${f.category || 'Food'} &middot; Per ${f.servingSize || '100g'}</div>
      </div>
      <div class="result-body">
        <div class="macros-grid">
          <div class="macro-box cal">
            <div class="macro-val">${f.calories}</div>
            <div class="macro-unit">kcal</div>
            <div class="macro-label">Calories</div>
          </div>
          <div class="macro-box pro">
            <div class="macro-val">${f.protein}g</div>
            <div class="macro-unit">g</div>
            <div class="macro-label">Protein</div>
          </div>
          <div class="macro-box fat">
            <div class="macro-val">${f.fat}g</div>
            <div class="macro-unit">g</div>
            <div class="macro-label">Fat</div>
          </div>
          <div class="macro-box energy">
            <div class="macro-val">${f.energyKj}</div>
            <div class="macro-unit">kJ</div>
            <div class="macro-label">Energy</div>
          </div>
        </div>
        <div class="bars">
          <div class="bar-row">
            <div class="bar-label-text" style="color:var(--cal)">Calories</div>
            <div class="bar-track"><div class="bar-fill cal" id="bCal" style="width:0%"></div></div>
            <div class="bar-val">${f.calories} kcal</div>
          </div>
          <div class="bar-row">
            <div class="bar-label-text" style="color:var(--pro)">Protein</div>
            <div class="bar-track"><div class="bar-fill pro" id="bPro" style="width:0%"></div></div>
            <div class="bar-val">${f.protein}g</div>
          </div>
          <div class="bar-row">
            <div class="bar-label-text" style="color:var(--fat)">Fat</div>
            <div class="bar-track"><div class="bar-fill fat" id="bFat" style="width:0%"></div></div>
            <div class="bar-val">${f.fat}g</div>
          </div>
          <div class="bar-row">
            <div class="bar-label-text" style="color:var(--energy)">Energy</div>
            <div class="bar-track"><div class="bar-fill energy" id="bEng" style="width:0%"></div></div>
            <div class="bar-val">${f.energyKj} kJ</div>
          </div>
        </div>
        <div class="result-actions">
          <button class="btn-add" id="addBtn" onclick="addToLog()">+ Add to Log</button>
          <button class="btn-clear" onclick="clearSearch()">Clear</button>
        </div>
      </div>
    </div>`;

  // Animate bars after render
  setTimeout(() => {
    document.getElementById('bCal').style.width = pct(f.calories, maxCal) + '%';
    document.getElementById('bPro').style.width = pct(f.protein, maxPro) + '%';
    document.getElementById('bFat').style.width = pct(f.fat, maxFat) + '%';
    document.getElementById('bEng').style.width = pct(f.energyKj, maxEng) + '%';
  }, 50);
}

// ── SCAN ─────────────────────────────────────────────────────
function onFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  loadPreview(file);
}

function handleDrop(e) {
  e.preventDefault();
  document.getElementById('uploadZone').classList.remove('drag');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) loadPreview(file);
}

function loadPreview(file) {
  uploadedFile = file;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = document.getElementById('previewImg');
    img.src = ev.target.result;
    img.style.display = 'block';
    document.getElementById('uploadZone').style.display = 'none';
  };
  reader.readAsDataURL(file);
  document.getElementById('scanBtn').style.display = 'block';
  document.getElementById('scanResult').innerHTML = '';
}

async function doScan() {
  if (!uploadedFile) return;
  const btn = document.getElementById('scanBtn');
  btn.disabled = true;
  btn.textContent = 'Analysing...';

  const prog = document.getElementById('scanProgress');
  prog.style.display = 'block';

  const steps = [
    { dot:'step1', bar:'pbar1', text:'Reading image pixels...' },
    { dot:'step2', bar:'pbar2', text:'Identifying food item...' },
    { dot:'step3', bar:'pbar3', text:'Extracting nutrition values...' },
    { dot:'step4', bar:null,   text:'Finalising result...' },
  ];

  async function animStep(i) {
    const s = steps[i];
    document.getElementById(s.dot).className = 'step-dot active';
    document.getElementById('step' + (i+1) + 'text').textContent = s.text;
    if (s.bar) { await delay(200); document.getElementById(s.bar).style.width = '100%'; }
    await delay(600);
    document.getElementById(s.dot).className = 'step-dot done';
    document.getElementById(s.dot).textContent = '✓';
  }

  try {
    // Try Java backend first; fallback to Claude API directly
    let food = null;

    if (serverOnline) {
      const fd = new FormData();
      fd.append('image', uploadedFile);
      animStep(0);
      const r = await fetch(`${API}/food/scan`, { method:'POST', body: fd });
      await animStep(1);
      await animStep(2);
      await animStep(3);
      food = await r.json();
    } else {
      // Direct Claude API fallback
      await animStep(0);
      const b64 = await fileToBase64(uploadedFile);
      await animStep(1);
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 800,
          messages: [{
            role: 'user',
            content: [
              { type:'image', source:{ type:'base64', media_type: uploadedFile.type, data: b64 } },
              { type:'text', text: 'Analyse this food image or nutrition label. Return ONLY a JSON object, no markdown:\n{"name":"food name","calories":number,"protein":number,"fat":number,"energyKj":number,"servingSize":"100g or serving","category":"Fruit/Snack/etc","confidence":"high/medium/low"}\nIf it is a nutrition label, read the exact values. If it is a food photo, estimate per 100g.' }
            ]
          }]
        })
      });
      await animStep(2);
      const data = await resp.json();
      const raw  = data.content.map(c => c.text||'').join('').replace(/```json|```/g,'').trim();
      food = JSON.parse(raw);
      await animStep(3);
    }

    prog.style.display = 'none';
    showFoodResult(food, 'scanResult');
    showToast('Nutrition data extracted!', 'success');

    // Save scan to backend log
    if (serverOnline) {
      fetch(`${API}/food/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(food)
      }).catch(() => {});
    }

  } catch (err) {
    prog.style.display = 'none';
    document.getElementById('scanResult').innerHTML =
      `<div class="empty-state"><div class="empty-icon">❌</div><div class="empty-text">Could not read nutrition info.<br>Try a clearer photo of the label.</div></div>`;
    showToast('Scan failed — try a clearer photo', 'error');
    console.error(err);
  }

  btn.disabled = false;
  btn.textContent = '🔬 Analyse Again';
}

// ── LOG ──────────────────────────────────────────────────────
function addToLog() {
  if (!selectedFood) return;
  const item = {
    ...selectedFood,
    time: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}),
    id: Date.now()
  };
  foodLog.push(item);
  saveLog();
  renderLog();

  const btn = document.getElementById('addBtn');
  if (btn) { btn.textContent = '✓ Added!'; btn.disabled = true;
    setTimeout(() => { btn.textContent = '+ Add to Log'; btn.disabled = false; }, 1500); }

  showToast(`${item.name} added to log`, 'success');

  // Persist to backend
  if (serverOnline) {
    fetch(`${API}/log/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item)
    }).catch(() => {});
  }
}

function removeFromLog(id) {
  foodLog = foodLog.filter(f => f.id !== id);
  saveLog();
  renderLog();
}

function clearLog() {
  if (!foodLog.length) return;
  foodLog = [];
  saveLog();
  renderLog();
  showToast('Log cleared', 'info');
}

function saveLog() {
  localStorage.setItem('nutriscan_log', JSON.stringify(foodLog));
}

function renderLog() {
  const list = document.getElementById('logList');
  document.getElementById('logCount').textContent = foodLog.length;

  if (!foodLog.length) {
    list.innerHTML = '<div class="log-empty">No food logged yet. Search and add food above.</div>';
    updateTotals(0,0,0,0);
    return;
  }

  list.innerHTML = foodLog.map(f => `
    <div class="log-item">
      <div>
        <div class="log-item-name">${f.name}</div>
        <div class="log-item-meta">P: ${f.protein}g · F: ${f.fat}g · ${f.energyKj}kJ</div>
      </div>
      <div style="text-align:right">
        <div class="log-item-cal">${f.calories} kcal</div>
        <div class="log-item-time">${f.time}</div>
        <button class="log-item-del" onclick="removeFromLog(${f.id})">✕</button>
      </div>
    </div>`).join('');

  const totCal = foodLog.reduce((s,f) => s+f.calories, 0);
  const totPro = foodLog.reduce((s,f) => s+f.protein, 0);
  const totFat = foodLog.reduce((s,f) => s+f.fat, 0);
  const totEng = foodLog.reduce((s,f) => s+f.energyKj, 0);
  updateTotals(totCal, totPro, totFat, totEng);
}

function updateTotals(cal, pro, fat, eng) {
  document.getElementById('totCal').textContent = Math.round(cal);
  document.getElementById('totPro').textContent = pro.toFixed(1) + 'g';
  document.getElementById('totFat').textContent = fat.toFixed(1) + 'g';
  document.getElementById('totEnergy').textContent = Math.round(eng);

  const goal = 2000;
  const pct  = Math.min(100, Math.round((cal / goal) * 100));
  const circ = 264;
  document.getElementById('ringFill').style.strokeDashoffset = circ - (circ * pct / 100);
  document.getElementById('ringPct').textContent = pct + '%';
  document.getElementById('goalLabel').textContent = `${Math.round(cal)} / ${goal} kcal`;
}

// ── HELPERS ──────────────────────────────────────────────────
function scrollToLog() { document.getElementById('sidebarLog').scrollIntoView({ behavior:'smooth' }); }

function showToast(msg, type='info') {
  const t = document.getElementById('toast');
  t.textContent = '';
  t.className = `toast ${type}`;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = e => res(e.target.result.split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// ── LOCAL DATABASE (40+ foods) ────────────────────────────────
const LOCAL_DB = [
  {name:"Banana (medium)",category:"Fruit",calories:89,protein:1.1,fat:0.3,energyKj:372,servingSize:"100g"},
  {name:"Apple",category:"Fruit",calories:52,protein:0.3,fat:0.2,energyKj:218,servingSize:"100g"},
  {name:"Orange",category:"Fruit",calories:47,protein:0.9,fat:0.1,energyKj:197,servingSize:"100g"},
  {name:"Mango",category:"Fruit",calories:60,protein:0.8,fat:0.4,energyKj:251,servingSize:"100g"},
  {name:"Grapes",category:"Fruit",calories:69,protein:0.7,fat:0.2,energyKj:289,servingSize:"100g"},
  {name:"Watermelon",category:"Fruit",calories:30,protein:0.6,fat:0.2,energyKj:126,servingSize:"100g"},
  {name:"Chicken breast (cooked)",category:"Meat",calories:165,protein:31,fat:3.6,energyKj:690,servingSize:"100g"},
  {name:"Chicken curry",category:"Dish",calories:150,protein:12,fat:8,energyKj:628,servingSize:"100g"},
  {name:"Mutton curry",category:"Dish",calories:190,protein:15,fat:13,energyKj:795,servingSize:"100g"},
  {name:"Egg (boiled)",category:"Eggs",calories:78,protein:6.3,fat:5.3,energyKj:326,servingSize:"1 egg"},
  {name:"Egg omelette",category:"Eggs",calories:154,protein:11,fat:11,energyKj:644,servingSize:"2 eggs"},
  {name:"Whole milk",category:"Dairy",calories:61,protein:3.2,fat:3.3,energyKj:255,servingSize:"100ml"},
  {name:"Paneer",category:"Dairy",calories:265,protein:18,fat:20,energyKj:1109,servingSize:"100g"},
  {name:"Curd / Yoghurt",category:"Dairy",calories:98,protein:11,fat:4.5,energyKj:410,servingSize:"100g"},
  {name:"Butter",category:"Fat",calories:717,protein:0.9,fat:81,energyKj:3000,servingSize:"100g"},
  {name:"White rice (cooked)",category:"Grain",calories:130,protein:2.7,fat:0.3,energyKj:544,servingSize:"100g"},
  {name:"Brown rice (cooked)",category:"Grain",calories:123,protein:2.6,fat:0.9,energyKj:515,servingSize:"100g"},
  {name:"Roti / Chapati",category:"Grain",calories:104,protein:3.1,fat:2.5,energyKj:435,servingSize:"1 roti"},
  {name:"Paratha",category:"Grain",calories:260,protein:5,fat:12,energyKj:1088,servingSize:"1 paratha"},
  {name:"Poha",category:"Dish",calories:180,protein:4,fat:5,energyKj:753,servingSize:"1 bowl"},
  {name:"Upma",category:"Dish",calories:190,protein:5,fat:6,energyKj:795,servingSize:"1 bowl"},
  {name:"Dal (cooked)",category:"Legume",calories:116,protein:9,fat:0.4,energyKj:485,servingSize:"100g"},
  {name:"Rajma",category:"Legume",calories:127,protein:8.7,fat:0.5,energyKj:531,servingSize:"100g"},
  {name:"Chana / Chickpea",category:"Legume",calories:164,protein:8.9,fat:2.6,energyKj:686,servingSize:"100g"},
  {name:"Samosa",category:"Snack",calories:308,protein:5,fat:16,energyKj:1289,servingSize:"1 piece"},
  {name:"Idli",category:"Dish",calories:58,protein:2,fat:0.4,energyKj:243,servingSize:"1 idli"},
  {name:"Dosa",category:"Dish",calories:168,protein:3.4,fat:6,energyKj:703,servingSize:"1 dosa"},
  {name:"Vada Pav",category:"Snack",calories:290,protein:6,fat:12,energyKj:1214,servingSize:"1 piece"},
  {name:"Almonds",category:"Nuts",calories:579,protein:21,fat:50,energyKj:2423,servingSize:"100g"},
  {name:"Peanuts",category:"Nuts",calories:567,protein:26,fat:49,energyKj:2372,servingSize:"100g"},
  {name:"Oats",category:"Grain",calories:389,protein:17,fat:7,energyKj:1628,servingSize:"100g"},
  {name:"Bread (white slice)",category:"Grain",calories:79,protein:2.7,fat:1,energyKj:331,servingSize:"1 slice"},
  {name:"Pizza (cheese slice)",category:"Fast Food",calories:285,protein:12,fat:10,energyKj:1193,servingSize:"1 slice"},
  {name:"Burger (veg)",category:"Fast Food",calories:310,protein:9,fat:13,energyKj:1297,servingSize:"1 burger"},
  {name:"French fries",category:"Fast Food",calories:312,protein:3.4,fat:15,energyKj:1305,servingSize:"100g"},
  {name:"Coca-Cola (330ml)",category:"Drink",calories:139,protein:0,fat:0,energyKj:582,servingSize:"330ml"},
  {name:"Green tea",category:"Drink",calories:2,protein:0,fat:0,energyKj:8,servingSize:"240ml"},
  {name:"Coffee (black)",category:"Drink",calories:5,protein:0.3,fat:0,energyKj:21,servingSize:"240ml"},
  {name:"Salmon (cooked)",category:"Fish",calories:208,protein:20,fat:13,energyKj:871,servingSize:"100g"},
  {name:"Tuna (canned)",category:"Fish",calories:116,protein:26,fat:1,energyKj:485,servingSize:"100g"},
  {name:"Potato (boiled)",category:"Vegetable",calories:87,protein:1.9,fat:0.1,energyKj:364,servingSize:"100g"},
  {name:"Spinach",category:"Vegetable",calories:23,protein:2.9,fat:0.4,energyKj:96,servingSize:"100g"},
  {name:"Tomato",category:"Vegetable",calories:18,protein:0.9,fat:0.2,energyKj:75,servingSize:"100g"},
  {name:"Carrot",category:"Vegetable",calories:41,protein:0.9,fat:0.2,energyKj:172,servingSize:"100g"},
  {name:"Broccoli",category:"Vegetable",calories:55,protein:3.7,fat:0.6,energyKj:230,servingSize:"100g"},
  {name:"Olive oil",category:"Fat",calories:884,protein:0,fat:100,energyKj:3699,servingSize:"100g"},
  {name:"Masala doodh",category:"Drink",calories:140,protein:5,fat:5,energyKj:586,servingSize:"200ml"},
  {name:"Khichdi",category:"Dish",calories:160,protein:6,fat:4,energyKj:670,servingSize:"100g"},
];

