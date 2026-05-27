// ==========================================
// 1. ตั้งค่าการเชื่อมต่อระบบ
// ==========================================
// TODO: นำ URL และ Key จาก Supabase > Project Settings > API มาใส่ที่นี่
const SUPABASE_URL = 'https://aysaivtpjdigqirbwesv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF5c2FpdnRwamRpZ3FpcmJ3ZXN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3Nzg2NzMsImV4cCI6MjA5NTM1NDY3M30.wcOYWbd8u4a_fx25DMD_3Q7HCxpc2sG4kmZlZaDqMqc';
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ฟังก์ชันสำหรับส่งแจ้งเตือนแบบปลอดภัยผ่าน Vercel Serverless Function
async function sendTelegramNotification(messageText) {
  try {
    // สั่งยิงมาที่ /api/send-telegram (ระบบ Vercel จะรู้ทันทีว่าต้องไปรันไฟล์ในโฟลเดอร์ api)
    const response = await fetch('/api/send-telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: messageText })
    });

    const result = await response.json();
    return result; // จะได้ { success: true } กลับมา
  } catch (error) {
    console.error('เกิดข้อผิดพลาดในการส่ง Telegram:', error);
    return { success: false, message: error.message };
  }
}

// ตัวแปร Global
let currentUser = null;
let charts = {};
const monthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

let adminCurrentSheet = 'users';
let adminHeaders = [];
let adminDataRows = [];

// ==========================================
// 2. ฟังก์ชัน UI และ Helper (เหมือนเดิม)
// ==========================================
function initMonthInputs(containerId, prefix) {
  const container = document.getElementById(containerId);
  if(!container) return;
  container.innerHTML = '';
  monthsShort.forEach((m, i) => {
    container.innerHTML += `<div><span class="block text-[10px] text-center text-slate-400 mb-1 font-bold">${m}</span><input type="number" name="m${i+1}" placeholder="0" class="w-full p-2 border rounded-lg text-center dark:bg-slate-800 text-sm focus:ring-2 focus:ring-primary-500 outline-none"></div>`;
  });
}

document.addEventListener('DOMContentLoaded', () => {
    initMonthInputs('supply-month-inputs', 's');
    initMonthInputs('demand-month-inputs', 'd');
    loadDashboardData();
});

function showLoader() { document.getElementById('loader').classList.remove('hidden'); }
function hideLoader() { document.getElementById('loader').classList.add('hidden'); }
function toggleSidebar() { document.getElementById('sidebar').classList.toggle('-translate-x-full'); }
function showLoginModal() { document.getElementById('login-modal').classList.remove('hidden'); }
function closeLoginModal() { document.getElementById('login-modal').classList.add('hidden'); }
function toggleDarkMode() { document.documentElement.classList.toggle('dark'); setTimeout(loadDashboardData, 100); }

function navigate(id) {
  document.querySelectorAll('.page-view').forEach(p => p.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
  document.querySelectorAll('.nav-link').forEach(l => {
    l.classList.remove('bg-primary-50', 'text-primary-600');
    if(l.id === 'nav-'+id) l.classList.add('bg-primary-50', 'text-primary-600');
  });
  if(window.innerWidth < 768) document.getElementById('sidebar').classList.add('-translate-x-full');
  if(id === 'dashboard') loadDashboardData();
  if(id === 'adminPanel') loadAdminTableData();
}

function calculateYield() {
  const inRai = Number(document.getElementById('inSeasonRai').value) || 0;
  const inNgan = Number(document.getElementById('inSeasonNgan').value) || 0;
  const offRai = Number(document.getElementById('offSeasonRai').value) || 0;
  const offNgan = Number(document.getElementById('offSeasonNgan').value) || 0;
  const total = ((inRai + (inNgan / 4)) * 1000) + ((offRai + (offNgan / 4)) * 1350);
  document.getElementById('calculatedYield').value = total;
  document.getElementById('calculatedYieldDisplay').innerText = Math.round(total).toLocaleString();
}

// ==========================================
// 3. ฟังก์ชันระบบ Auth (Supabase Database)
// ==========================================
async function handleLogin(e) {
  e.preventDefault();
  showLoader();
  const u = document.getElementById('login-username').value;
  const p = document.getElementById('login-password').value;
  
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('username', u)
    .eq('password', p)
    .single();

  hideLoader();
  
  if (data) {
    currentUser = data;
    closeLoginModal();
    document.getElementById('btn-show-login').classList.add('hidden');
    document.getElementById('user-display').classList.remove('hidden');
    document.getElementById('user-info').innerText = `${data.name} (${data.role})`;
    
    if(document.getElementById('f-name')) document.getElementById('f-name').value = data.name;
    if(document.getElementById('d-name')) document.getElementById('d-name').value = data.name;
    if(document.getElementById('p-name')) document.getElementById('p-name').value = data.name;
    if(document.getElementById('ann-author')) document.getElementById('ann-author').value = data.name;

    document.querySelectorAll('.auth-menu').forEach(el => el.classList.add('hidden'));
    const role = data.role.toLowerCase();
    if (role === 'admin') {
      document.querySelectorAll('.auth-menu').forEach(el => el.classList.remove('hidden'));
    } else {
      document.querySelectorAll(`.role-${role}`).forEach(el => el.classList.remove('hidden'));
    }
    Swal.fire({ title: 'ยินดีต้อนรับ', text: "เข้าสู่ระบบสำเร็จ", icon: 'success', timer: 1500, showConfirmButton: false });
    navigate('dashboard');
  } else {
    Swal.fire('ผิดพลาด', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'error');
  }
}

function logout() {
  currentUser = null;
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('btn-show-login').classList.remove('hidden');
  document.getElementById('user-display').classList.add('hidden');
  document.querySelectorAll('.auth-menu').forEach(el => el.classList.add('hidden'));
  Swal.fire({ icon: 'info', title: 'ออกจากระบบเรียบร้อย', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
  navigate('dashboard');
}

// ==========================================
// 4. บันทึกข้อมูลและแจ้งเตือน (CRUD & API)
// ==========================================
async function sendTelegramMessage(text) {
  if (!TELEGRAM_BOT_TOKEN || TELEGRAM_BOT_TOKEN === "xxxxxx") return;
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: text })
    });
  } catch (e) { console.error("Telegram Error", e); }
}

async function handleFormSubmit(e, func) {
  e.preventDefault();
  const form = e.target;
  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());

  showLoader();

  try {
    let resultError = null;

    if(func === 'saveSupply') {
      let limit = Number(data.calculatedYield) || 0;
      let sum = 0; for(let i=1; i<=12; i++) sum += Number(data['m'+i]) || 0;
      if(sum > limit + 1) {
        hideLoader();
        return Swal.fire('บันทึกไม่สำเร็จ!', `ผลรวมผลผลิตรายเดือนเกินกว่าโควตา`, 'error');
      }
      
      const { error } = await supabase.from('supply').insert([{
        farmer_name: data.farmerName, is_gap: document.getElementById('isGAP').checked ? 'มี GAP' : 'ไม่มี',
        district: data.district, lat: data.lat, lng: data.lng,
        in_season_rai: data.inSeasonRai||0, in_season_ngan: data.inSeasonNgan||0,
        off_season_rai: data.offSeasonRai||0, off_season_ngan: data.offSeasonNgan||0,
        calculated_yield: data.calculatedYield, stimulant_date_in: data.stimulantDateIn||'-', stimulant_date_off: data.stimulantDateOff||'-',
        sale_type: data.saleType, m1: data.m1||0, m2: data.m2||0, m3: data.m3||0, m4: data.m4||0, m5: data.m5||0, m6: data.m6||0,
        m7: data.m7||0, m8: data.m8||0, m9: data.m9||0, m10: data.m10||0, m11: data.m11||0, m12: data.m12||0
      }]);
      resultError = error;
    } 
    else if(func === 'saveDemand') {
      const { error } = await supabase.from('demand').insert([{
        buyer_name: data.buyerName, sale_type: data.saleType, district: data.district, lat: data.lat, lng: data.lng,
        m1: data.m1||0, m2: data.m2||0, m3: data.m3||0, m4: data.m4||0, m5: data.m5||0, m6: data.m6||0,
        m7: data.m7||0, m8: data.m8||0, m9: data.m9||0, m10: data.m10||0, m11: data.m11||0, m12: data.m12||0
      }]);
      resultError = error;
    }
    else if(func === 'savePrice') {
      const { error } = await supabase.from('prices').insert([{
        buy_date: data.buyDate, buyer_name: data.buyerName, sale_type: data.saleType,
        price_aa_a: data.priceAA_A||null, price_aa: data.priceAA||null, price_a: data.priceA||null, price_b: data.priceB||null, price_c: data.priceC||null
      }]);
      resultError = error;

      if(!error) {
        const msg = `📢 **อัปเดตราคาลำไยประจำวัน: ${data.buyDate}**\n\n🏭 ล้ง: ${data.buyerName}\n📦 รูปแบบ: ${data.saleType}\n` +
          (data.priceAA_A ? `✨ เกรด AA+A: ${data.priceAA_A} บ./กก.\n` : '') +
          (data.priceAA ? `🥇 เกรด AA: ${data.priceAA} บ./กก.\n` : '') +
          (data.priceA ? `🥈 เกรด A: ${data.priceA} บ./กก.\n` : '') +
          (data.priceB ? `🥉 เกรด B: ${data.priceB} บ./กก.\n` : '') +
          (data.priceC ? `เกรด C: ${data.priceC} บ./กก.\n` : '');
        sendTelegramMessage(msg);
      }
    }
    else if(func === 'saveAnnouncement') {
      const { error } = await supabase.from('announcements').insert([{
        category: data.category, message: data.message, author: data.author
      }]);
      resultError = error;

      if(!error) {
        const msg = `📢 **ประกาศสถานการณ์: ${data.category}**\n\n${data.message}\n\n👤 โดย: ${data.author}`;
        sendTelegramMessage(msg);
        loadDashboardData();
      }
    }

    hideLoader();
    if(resultError) throw resultError;

    Swal.fire('สำเร็จ', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
    form.reset();
    if(func === 'saveSupply') calculateYield();

  } catch(error) {
    hideLoader();
    Swal.fire('ล้มเหลว', error.message || error.toString(), 'error');
  }
}

// ==========================================
// 5. โหลดข้อมูล Dashboard
// ==========================================
async function loadDashboardData() {
  showLoader();
  try {
    const [supReq, demReq, priReq, annReq] = await Promise.all([
      supabase.from('supply').select('*'),
      supabase.from('demand').select('*'),
      supabase.from('prices').select('*').order('buy_date', { ascending: true }),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(5)
    ]);

    const res = {
      totalSupply: Array(12).fill(0), totalDemand: Array(12).fill(0),
      supplySep: Array(12).fill(0), supplyBunch: Array(12).fill(0),
      demandSep: Array(12).fill(0), demandBunch: Array(12).fill(0),
      stimulantWeeks: {}, 
      priceTrends: { dates: [], sep: { aa_a: [], aa: [], a: [], b: [], c: [] }, bunch: { aa_a: [], aa: [], a: [], b: [], c: [] } },
      announcements: []
    };

    // Supply
    if(supReq.data) {
      supReq.data.forEach(item => {
        const type = item.sale_type;
        for(let m=1; m<=12; m++) {
          let val = Number(item['m'+m]) || 0;
          res.totalSupply[m-1] += val;
          if(type === 'รูดร่วง') res.supplySep[m-1] += val; else res.supplyBunch[m-1] += val;
        }
      });
    }

    // Demand
    if(demReq.data) {
      demReq.data.forEach(item => {
        const type = item.sale_type;
        for(let m=1; m<=12; m++) {
          let val = Number(item['m'+m]) || 0;
          res.totalDemand[m-1] += val;
          if(type === 'รูดร่วง') res.demandSep[m-1] += val; else res.demandBunch[m-1] += val;
        }
      });
    }

    // Prices
    if(priReq.data) {
      let tempPrice = {};
      priReq.data.forEach(item => {
        let pDateStr = item.buy_date;
        let type = item.sale_type;
        if(!tempPrice[pDateStr]) tempPrice[pDateStr] = { sep: { aa_a:[], aa:[], a:[], b:[], c:[] }, bunch: { aa_a:[], aa:[], a:[], b:[], c:[] } };
        let target = (type === 'รูดร่วง') ? tempPrice[pDateStr].sep : tempPrice[pDateStr].bunch;
        if(item.price_aa_a) target.aa_a.push(Number(item.price_aa_a));
        if(item.price_aa) target.aa.push(Number(item.price_aa));
        if(item.price_a) target.a.push(Number(item.price_a));
        if(item.price_b) target.b.push(Number(item.price_b));
        if(item.price_c) target.c.push(Number(item.price_c));
      });

      let sortedDates = Object.keys(tempPrice).sort();
      res.priceTrends.dates = sortedDates;
      sortedDates.forEach(d => {
        const avg = (arr) => arr.length ? (arr.reduce((a,b)=>a+b)/arr.length) : null;
        res.priceTrends.sep.aa_a.push(avg(tempPrice[d].sep.aa_a));
        res.priceTrends.sep.aa.push(avg(tempPrice[d].sep.aa));
        // ทำต่อให้ครบทุกเกรด...
        res.priceTrends.sep.a.push(avg(tempPrice[d].sep.a));
        res.priceTrends.sep.b.push(avg(tempPrice[d].sep.b));
        res.priceTrends.sep.c.push(avg(tempPrice[d].sep.c));
        res.priceTrends.bunch.aa_a.push(avg(tempPrice[d].bunch.aa_a));
        res.priceTrends.bunch.aa.push(avg(tempPrice[d].bunch.aa));
        res.priceTrends.bunch.a.push(avg(tempPrice[d].bunch.a));
        res.priceTrends.bunch.b.push(avg(tempPrice[d].bunch.b));
        res.priceTrends.bunch.c.push(avg(tempPrice[d].bunch.c));
      });
    }

    // Announcements
    if(annReq.data) {
      res.announcements = annReq.data.map(a => {
        let d = new Date(a.created_at);
        return { date: d.toLocaleDateString('th-TH') + ' ' + d.getHours() + ':' + (d.getMinutes()<10?'0':'')+d.getMinutes(), cat: a.category, msg: a.message };
      });
    }

    hideLoader();
    renderDashboard(res);

  } catch(e) {
    hideLoader();
    console.error("Dashboard Load Error:", e);
  }
}

// ฟังก์ชัน renderDashboard วางโค้ดเดิมของคุณต่อตรงนี้ได้เลย (เหมือนเดิม 100%)
function renderDashboard(data) {
    const isDark = document.documentElement.classList.contains('dark');
    const tColor = isDark ? '#cbd5e1' : '#475569';
    const gColor = isDark ? '#334155' : '#e2e8f0';

    const drawBar = (id, s, d) => {
      if(charts[id]) charts[id].destroy();
      charts[id] = new Chart(document.getElementById(id), {
        type: 'bar',
        data: { labels: monthsShort, datasets: [{ label: 'Supply (กก.)', data: s, backgroundColor: '#22c55e', borderRadius: 5 }, { label: 'Demand (กก.)', data: d, backgroundColor: '#3b82f6', borderRadius: 5 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false } }, scales: { y: { grid: { color: gColor }, ticks: { color: tColor } }, x: { grid: { display: false }, ticks: { color: tColor } } } }
      });
    };
    drawBar('chartSep', data.supplySep, data.demandSep);
    drawBar('chartBunch', data.supplyBunch, data.demandBunch);

    const drawPrice = (id, pData) => {
      if(charts[id]) charts[id].destroy();
      charts[id] = new Chart(document.getElementById(id), {
        type: 'line',
        data: {
          labels: data.priceTrends.dates.length ? data.priceTrends.dates : ['-'],
          datasets: [
            { label: 'AA+A', data: pData.aa_a, borderColor: '#ef4444', backgroundColor: '#ef4444', tension: 0.2, spanGaps: true },
            { label: 'AA', data: pData.aa, borderColor: '#f97316', backgroundColor: '#f97316', tension: 0.2, spanGaps: true },
            { label: 'A', data: pData.a, borderColor: '#eab308', backgroundColor: '#eab308', tension: 0.2, spanGaps: true },
            { label: 'B', data: pData.b, borderColor: '#22c55e', backgroundColor: '#22c55e', tension: 0.2, spanGaps: true },
            { label: 'C', data: pData.c, borderColor: '#64748b', backgroundColor: '#64748b', tension: 0.2, spanGaps: true }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { datalabels: { display: false }, legend: { position: 'bottom', labels: { boxWidth: 10, color: tColor } } }, scales: { y: { grid: { color: gColor }, ticks: { color: tColor } }, x: { ticks: { color: tColor } } } }
      });
    };
    drawPrice('chartPriceSep', data.priceTrends.sep);
    drawPrice('chartPriceBunch', data.priceTrends.bunch);
    
    // Render ประกาศสถานการณ์
    const annBox = document.getElementById('announcement-list');
    annBox.innerHTML = '';
    if (!data.announcements || data.announcements.length === 0) {
      annBox.innerHTML = '<p class="text-slate-500 italic">ไม่มีประกาศสถานการณ์ในขณะนี้</p>';
    } else {
      data.announcements.forEach(a => {
        annBox.innerHTML += `<div class="bg-white dark:bg-slate-800 p-3 rounded-xl border border-blue-100 dark:border-blue-900 shadow-sm flex gap-3 animate-fade-in"><div class="text-blue-500 mt-1"><i class="fas fa-info-circle"></i></div><div><p class="text-xs text-slate-400">${a.date} - <span class="font-bold text-blue-500">${a.cat}</span></p><p class="text-sm font-medium">${a.msg}</p></div></div>`;
      });
    }
}


// ==========================================
// 6. Admin Panel (ย้ายมาดึงข้อมูลจาก Supabase)
// ==========================================
function switchAdminTab(tabId) {
  document.querySelectorAll('.admin-tab-content').forEach(t => t.classList.add('hidden'));
  document.querySelectorAll('.admin-tab-btn').forEach(b => { b.classList.remove('bg-primary-100', 'text-primary-700', 'font-bold'); b.classList.add('hover:bg-slate-100', 'dark:hover:bg-slate-800'); });
  document.getElementById(tabId).classList.remove('hidden');
  const btn = document.getElementById('btn-' + tabId);
  btn.classList.add('bg-primary-100', 'text-primary-700', 'font-bold');
  btn.classList.remove('hover:bg-slate-100', 'dark:hover:bg-slate-800');
  
  if(tabId === 'tab-data') loadAdminTableData();
}

async function loadAdminTableData() {
  adminCurrentSheet = document.getElementById('adminSheetSelect').value.toLowerCase();
  const addBtn = document.getElementById('btn-admin-add');
  addBtn.classList.toggle('hidden', adminCurrentSheet !== 'users'); 

  showLoader();
  const { data, error } = await supabase.from(adminCurrentSheet).select('*').order('created_at', { ascending: false });
  hideLoader();

  if(error) return Swal.fire('Error', error.message, 'error');

  // จำลอง Header และ Data ให้เหมือนที่เคยมาจาก GAS
  if(data && data.length > 0) {
      adminHeaders = Object.keys(data[0]);
      adminDataRows = data.map(item => Object.values(item));
  } else {
      adminHeaders = ['id'];
      adminDataRows = [];
  }
  renderAdminTable();
}

function renderAdminTable() {
  const thead = document.getElementById('admin-table-head');
  const tbody = document.getElementById('admin-table-body');
  let headHTML = '<tr>';
  adminHeaders.forEach(h => headHTML += `<th scope="col">${h}</th>`);
  headHTML += '<th scope="col" class="text-center">จัดการ</th></tr>';
  thead.innerHTML = headHTML;
  let bodyHTML = '';
  
  if(adminDataRows.length === 0) {
    bodyHTML = `<tr><td colspan="${adminHeaders.length + 1}" class="p-4 text-center text-slate-500">ไม่มีข้อมูลในระบบ</td></tr>`;
  } else {
    adminDataRows.forEach((row, rIndex) => {
      bodyHTML += '<tr class="bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700">';
      row.forEach((cell, cIndex) => {
        let displayVal = cell && cell.toString().length > 30 ? cell.toString().substring(0, 30) + '...' : cell;
        bodyHTML += `<td>${displayVal}</td>`;
      });
      bodyHTML += `<td class="text-center">
        <button onclick="deleteAdminRecord('${row[0]}')" class="text-red-500 hover:text-red-700" title="ลบ"><i class="fas fa-trash-alt"></i></button>
      </td></tr>`;
    });
  }
  tbody.innerHTML = bodyHTML;
}

async function deleteAdminRecord(id) {
  Swal.fire({
    title: 'ยืนยันการลบ?',
    text: "ข้อมูลนี้จะถูกลบออกจากฐานข้อมูล ไม่สามารถกู้คืนได้!",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#ef4444',
    cancelButtonColor: '#94a3b8',
    confirmButtonText: 'ลบข้อมูล'
  }).then(async (result) => {
    if (result.isConfirmed) {
      showLoader();
      const { error } = await supabase.from(adminCurrentSheet).delete().eq('id', id);
      hideLoader();
      if(error) return Swal.fire('Error', error.message, 'error');
      
      Swal.fire({icon: 'success', title: 'ลบสำเร็จ', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500});
      loadAdminTableData();
    }
  });
}

// ฟังก์ชันดึง GPS (เดิม)
function getLocation(la, ln) {
  if(!navigator.geolocation) return Swal.fire('Error', 'เบราว์เซอร์ไม่รองรับ GPS', 'error');
  showLoader();
  navigator.geolocation.getCurrentPosition(
    p => { hideLoader(); document.getElementById(la).value = p.coords.latitude; document.getElementById(ln).value = p.coords.longitude; },
    e => { hideLoader(); Swal.fire('GPS Error', 'ไม่สามารถเข้าถึงตำแหน่งได้', 'error'); },
    { enableHighAccuracy: true }
  );
}

// ฟังก์ชัน Export ถูกปิดไว้ก่อน เพราะการส่งออก CSV บน Frontend จากข้อมูลหลักหมื่นแถวต้องใช้ไลบรารีเพิ่ม
function exportData(sheet) {
    Swal.fire('Info', 'ระบบ Export CSV ผ่าน Frontend กำลังปรับปรุง แนะนำให้ Export ผ่านเมนู Table Editor ใน Supabase แทนครับ', 'info');
}