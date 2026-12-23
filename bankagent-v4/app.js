/* GO/7 Bank v4 — client app (vanilla JS, no build step)
 * Security notes:
 *  - every dynamic value goes through html`` which HTML-escapes it
 *  - no inline scripts / handlers (CSP script-src 'self'); events are delegated
 *  - the server re-checks every permission; hiding a button here is only UX
 */
(function () {
'use strict';

// v4.22: never run inside a page of another site (a hidden frame could make people tap buttons they do not see)
if (window.top !== window.self) {
  document.body.textContent = 'GO/7 Bank cannot run inside another page. Please open it directly.';
  return;
}

const APP_VERSION = '4.22.1';
const MIN_SERVER = '4.2.0';   // oldest Apps Script version this client fully supports
function verLt(a, b) { const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; }
const LS = {
  get(k, d) { try { const v = localStorage.getItem('go7v4.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('go7v4.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('go7v4.' + k); } catch (e) {} }
};

// ---------------------------------------------------------------------------
// Safe templating
// ---------------------------------------------------------------------------
const RAW = '__raw__';
function esc(v) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function raw(s) { return { [RAW]: true, s: String(s) }; }
function rv(v) {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(rv).join('');
  if (typeof v === 'object' && v[RAW]) return v.s;
  return esc(v);
}
function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += rv(vals[i]); });
  return raw(out);
}
function mount(el, tpl) { if (typeof el === 'string') el = document.querySelector(el); if (el) el.innerHTML = rv(tpl); return el; }
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

// ---------------------------------------------------------------------------
// Text (v4.5: the app is English only; the Khmer strings stay in the table but are no longer shown)
// ---------------------------------------------------------------------------
const LANG = 'en';
LS.del('lang');
const T = {
  appName: ['GO/7 Bank', 'GO/7 Bank'],
  dashboard: ['ផ្ទាំងសង្ខេប', 'Dashboard'], banks: ['ធនាគារ', 'Banks'], approvals: ['សំណើ Approve', 'Approvals'],
  counter: ['Counter', 'Counter'], stock: ['ស្តុកទូរស័ព្ទ', 'Phone stock'], roster: ['Roster ប្រចាំខែ', 'Monthly roster'],
  reports: ['របាយការណ៍', 'Reports'], notifications: ['ការជូនដំណឹង', 'Notifications'], settings: ['ការកំណត់', 'Settings'],
  logs: ['Audit Logs', 'Audit Logs'], myLogs: ['My Logs', 'My Logs'], charts: ['ក្រាប & ស្ថិតិ', 'Charts'], more: ['ផ្សេងៗ', 'More'], home: ['ដើម', 'Home'],
  login: ['ចូលប្រព័ន្ធ', 'Log in'], logout: ['ចាកចេញ', 'Log out'], username: ['ឈ្មោះគណនី', 'Account'], password: ['ពាក្យសម្ងាត់', 'Password'],
  loginHint: ['ប្រើគណនីដដែលនឹងប្រព័ន្ធចាស់', 'Use the same account as the old system'],
  search: ['ស្វែងរក ធនាគារ ឈ្មោះ លេខ IMEI…', 'Search bank, name, number, IMEI…'],
  all: ['ទាំងអស់', 'All'], save: ['រក្សាទុក', 'Save'], cancel: ['បោះបង់', 'Cancel'], close: ['បិទ', 'Close'], next: ['បន្ទាប់', 'Next'], back: ['ថយក្រោយ', 'Back'],
  confirm: ['បញ្ជាក់', 'Confirm'], refresh: ['ផ្ទុកឡើងវិញ', 'Refresh'], export: ['ទាញយក Excel', 'Export Excel'], loading: ['កំពុងផ្ទុក…', 'Loading…'],
  updating: ['កំពុងធ្វើបច្ចុប្បន្នភាព…', 'Updating…'], pushTitle: ['ការជូនដំណឹង Push', 'Push notifications'],
  actionPwd: ['Password បញ្ជាក់សកម្មភាព', 'Confirm with your password'], actionPwdHint: ['វាយ Password គណនីរបស់អ្នក ដើម្បីបញ្ជាក់', 'Type your account password to confirm'],
  addBank: ['បញ្ចូលធនាគារថ្មី', 'Add new bank'], startUse: ['Start Use', 'Start Use'], stopUse: ['Stop Use', 'Stop Use'], reuse: ['Reuse', 'Reuse'],
  payback: ['Agent Payback', 'Agent Payback'], counterRec: ['Counter ទទួល', 'Counter receive'], counterRet: ['ប្រគល់ឱ្យ Agent', 'Return to Agent'],
  editStart: ['កែ Start Date', 'Edit start date'], editStop: ['កែ Stop Date', 'Edit stop date'], editStaffBill: ['កែ Staff & Bill', 'Edit staff & bill'],
  approve: ['Approve', 'Approve'], reject: ['Reject', 'Reject'], pending: ['រង់ចាំ', 'Pending'], history: ['ប្រវត្តិ', 'History'],
  bankType: ['ប្រភេទធនាគារ', 'Bank type'], bankName: ['ឈ្មោះគណនី', 'Account name'], bankNumber: ['លេខគណនី', 'Account number'],
  agent: ['Agent', 'Agent'], prevAgent: ['Agent មុន', 'Previous agent'], phone: ['ទូរស័ព្ទ', 'Phone'], imei: ['IMEI', 'IMEI'], status: ['ស្ថានភាព', 'Status'],
  startDate: ['Start Date', 'Start date'], stopDate: ['Stop Date', 'Stop date'], count1M: ['ថ្ងៃប្រើខែនេះ', 'Days this month'], totalUse: ['ថ្ងៃប្រើសរុប', 'Total days'],
  shortFloat: ['Short Float (បំណុល)', 'Short float (debt)'], amtPay: ['Agent បានសង', 'Agent paid'], payCount: ['ចំនួនដងសង', 'Paybacks'], firstPay: ['ថ្ងៃសងដំបូង', 'First payback'],
  remark: ['កំណត់ចំណាំ', 'Remark'], dateReturn: ['ថ្ងៃ Staff ប្រគល់', 'Date returned by staff'], counterStatus: ['ស្ថានភាព Counter', 'Counter status'],
  staffInUse: ['Staff កំពុងប្រើ', 'Staff in use'], billType: ['ប្រភេទ Bill', 'Bill type'], model: ['ម៉ូដែល', 'Model'], color: ['ពណ៌', 'Color'],
  condition: ['ស្ថានភាពទូរស័ព្ទ', 'Phone condition'], good: ['ល្អ', 'Good'], damaged: ['ខូច', 'Damaged'], damageDetail: ['ខូចត្រង់ណា', 'What is damaged'],
  note: ['កំណត់ចំណាំ', 'Note'], amount: ['ចំនួនទឹកប្រាក់ (VND)', 'Amount (VND)'], hiddenCol: ['🔒 លាក់', '🔒 Hidden'],
  photoPhone: ['រូបទូរស័ព្ទ', 'Phone photo'], photoImei: ['រូប IMEI', 'IMEI photo'], photoReceiver: ['រូបអ្នកទទួល', 'Receiver photo'], photoSign: ['ក្រដាសហត្ថលេខា', 'Signed paper'],
  photoCounterPhone: ['រូបទូរស័ព្ទ (Counter)', 'Phone (counter)'], photoCounterImei: ['រូប IMEI (Counter)', 'IMEI (counter)'],
  tapToShoot: ['ចុចដើម្បីថត / ជ្រើសរូប', 'Tap to take / choose'], takePhoto: ['ថតរូប', 'Camera'], fromGallery: ['Gallery', 'Gallery'], retake: ['ប្តូររូប', 'Change'],
  noData: ['មិនទាន់មានទិន្នន័យ', 'Nothing here yet'], offline: ['គ្មានអ៊ីនធឺណិត — កំពុងរង់ចាំភ្ជាប់ឡើងវិញ', 'Offline — waiting for connection'],
  synced: ['បានធ្វើបច្ចុប្បន្នភាព', 'Synced'], theme: ['ពន្លឺ / ងងឹត', 'Light / dark'],
  enableNotif: ['បើកការជូនដំណឹងលើឧបករណ៍', 'Enable device notifications'], markAllRead: ['សម្គាល់ថាបានអានទាំងអស់', 'Mark all as read'],
  installApp: ['ដំឡើងជា App', 'Install app'], changePwd: ['ប្តូរ Password', 'Change password'], oldPwd: ['Password បច្ចុប្បន្ន', 'Current password'],
  newPwd: ['Password ថ្មី', 'New password'], confirmPwd: ['វាយ Password ថ្មីម្តងទៀត', 'Repeat new password'], pwdRule: ['យ៉ាងហោច 8 តួ មានទាំងអក្សរ និងលេខ ហើយមិនដាក់ឈ្មោះគណនី', 'At least 8 characters, letters and numbers, not your account name'],
  mustChange: ['សូមកំណត់ Password ផ្ទាល់ខ្លួន មុនចូលប្រើ', 'Please set your own password before continuing'],
  telegram: ['Telegram', 'Telegram'], link: ['ភ្ជាប់', 'Link'], unlink: ['ផ្តាច់', 'Unlink'], users: ['គណនីអ្នកប្រើ', 'User accounts'], rolePerms: ['សិទ្ធិតាម Role', 'Role permissions'],
  agents: ['ប្រភេទ Agent', 'Agent types'], rate: ['អត្រាប្តូរប្រាក់', 'Exchange rate'], profile: ['គណនីរបស់ខ្ញុំ', 'My account'],
  bigBill: ['💎 Big Bill', '💎 Big Bill'], smallBill: ['🪙 Small Bill', '🪙 Small Bill'],
  legacy: ['ពីប្រព័ន្ធចាស់', 'From old system'], requestedBy: ['ស្នើដោយ', 'Requested by'], decidedBy: ['សម្រេចដោយ', 'Decided by'],
  chooseAgent: ['ជ្រើស Agent ដើម្បី Approve', 'Choose an agent to approve'], waitingCounter: ['រង់ចាំមក Counter', 'Waiting at counter'],
  holding: ['Counter កំពុងរក្សា', 'Held at counter'], returnedLog: ['ប្រវត្តិ Counter', 'Counter history'],
  newPhone: ['ទូរស័ព្ទថ្មី', 'New phone'], sparePhone: ['ទូរស័ព្ទពីស្តុក', 'Phone from stock'], samePhone: ['ទូរស័ព្ទដដែល', 'Same phone'],
  offset: ['កាត់កងស្តុកចាស់ (Offset)', 'Offset old stock'], none: ['គ្មាន', 'None'], autoOffset: ['ស្វ័យប្រវត្តិពេល Approve', 'Automatically on approval'],
  addPhone: ['បញ្ចូលទូរស័ព្ទក្នុងស្តុក', 'Add phone to stock'], owner: ['ម្ចាស់ស្តុក', 'Stock owner'], stockStatus: ['ស្ថានភាពស្តុក', 'Stock status'],
  markDamaged: ['កំណត់ថាខូច', 'Mark damaged'], restore: ['ស្តារ / Available', 'Restore / Available'], toStaff: ['ទៅស្តុកដៃ Staff', 'Move to staff stock'],
  returnAgent: ['ប្រគល់ឱ្យ Agent', 'Return to agent'], offsetPhone: ['Offset', 'Offset'],
  month: ['ខែ', 'Month'], today: ['ថ្ងៃនេះ', 'Today'],
  photos: ['រូបថត', 'Photos'], timeline: ['ដំណើរការ', 'Timeline'], details: ['ព័ត៌មានលម្អិត', 'Details'], paybacks: ['ប្រវត្តិការសង', 'Payback history'],
  cycles: ['ជុំប្រើប្រាស់ (Reuse)', 'Usage cycles (reuse)'],
  apiSetup: ['ការកំណត់ការតភ្ជាប់', 'Connection setup'], apiUrl: ['Link Web App (…/exec)', 'Web app link (…/exec)'],
  apiHint: ['ចម្លងពី Apps Script → Deploy → Web app URL', 'Copy it from Apps Script → Deploy → Web app URL'],
  sessionExpired: ['Session ផុតកំណត់ សូម Login ម្តងទៀត', 'Session expired, please log in again']
};
function t(k) { const v = T[k]; return v ? (LANG === 'en' ? v[1] : v[0]) : k; }
function msg(m) { if (!m) return ''; if (typeof m === 'string') return m; return LANG === 'en' ? (m.en || m.km) : (m.km || m.en); }
function L(km, en) { return LANG === 'en' ? en : km; }

const STATUS_KM = {
  'Pending': ['រង់ចាំ Approve', 'Pending approval'], 'Approved': ['បាន Approve', 'Approved'], 'Pending Start': ['រង់ចាំ Start', 'Pending start'],
  'In Use': ['កំពុងប្រើ', 'In use'], 'Stopped': ['បានឈប់', 'Stopped'], 'Rejected': ['បានបដិសេធ', 'Rejected'],
  'Available': ['នៅដៃ Staff', 'At staff'], 'Returned to Agent': ['ប្រគល់ Agent', 'Returned to agent'], 'Damaged': ['ខូច', 'Damaged'], 'Offset': ['Offset', 'Offset'],
  'Pending Counter': ['រង់ចាំ Counter', 'Pending counter'], 'Counter Received': ['Counter បានទទួល', 'Counter received'], 'Phone Reused': ['ទូរស័ព្ទ Reuse', 'Phone reused'], 'Phone Shared': ['ទូរស័ព្ទរួម (នៅប្រើ)', 'Phone shared (still in use)'], '-': ['-', '-']
};
function stLabel(s) { const v = STATUS_KM[s]; return v ? (LANG === 'en' ? v[1] : v[0]) : s; }
function stBadge(s) { if (s === null || s === undefined) return html`<span class="lock">${t('hiddenCol')}</span>`; return html`<span class="badge st-${String(s).replace(/\s+/g, '')}">${stLabel(s)}</span>`; }
function billBadge(b) { if (b === null) return html`<span class="lock">${t('hiddenCol')}</span>`; return b === 'Small Bill' ? html`<span class="badge bill-small">🪙 Small</span>` : html`<span class="badge bill-big">💎 Big</span>`; }
function hv(v, fmt) { if (v === null || v === undefined) return html`<span class="lock">${t('hiddenCol')}</span>`; return fmt ? fmt(v) : (v === '' ? '-' : v); }
// v4.11: VND amounts for everyone (Admin sets it in Settings → Banks & rate) — 'full' (1,500,000 ₫)
// or 'k' = cut the last 000 (1,500K ₫). Only how amounts are shown and typed changes: the app always
// sends full VND, so the sheet, Excel and Telegram keep full numbers. An older server has no choice → Full.
function vndMode() { const m = S.data && S.data.settings && S.data.settings.vndMode; return m === 'k' ? 'k' : 'full'; }
function vndFull(n) { return Math.round(Number(n || 0)).toLocaleString('en-US') + ' ₫'; }
function vndKNum(n) { return (Number(n || 0) / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 }); }
function vnd(n) { const v = Number(n || 0); return vndMode() === 'k' && v ? vndKNum(v) + 'K ₫' : vndFull(v); }
// a money box: the typed text in its unit → full VND ('k': 1,500 = 1,500,000 • 1.5 = 1,500)
function moneyParse(s, u) {
  s = String(s === null || s === undefined ? '' : s);
  if (u === 'k') { const n = parseFloat(s.replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? Math.round(n * 1000) : 0; }
  return Number(s.replace(/[^0-9]/g, '')) || 0;
}
// full VND → the text for a money box in its unit
function moneyTxt(v, u) { const n = Math.round(Number(v || 0)); return u === 'k' ? vndKNum(n) : n.toLocaleString('en-US'); }
// keep what is being typed tidy: commas for thousands; 'k' also allows up to 3 decimals
function moneyTidy(s, u) {
  s = String(s || '');
  if (u === 'k') {
    const t = s.replace(/[^0-9.]/g, ''), i = t.indexOf('.');
    let a = (i < 0 ? t : t.slice(0, i)).replace(/^0+(?=\d)/, '');
    const b = i < 0 ? null : t.slice(i + 1).replace(/\./g, '').slice(0, 3);
    if (b !== null && !a) a = '0';
    return (a ? Number(a).toLocaleString('en-US') : '') + (b !== null ? '.' + b : '');
  }
  const d = s.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  return d ? Number(d).toLocaleString('en-US') : '';
}
// v4.11: the rate may be typed in thousands — 25 / 25.4 = 25,000 / 25,400; "25.400" (dots as thousands) = 25,400
function rateNorm(v) {
  let s = String(v === null || v === undefined ? '' : v).replace(/[\s,]/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  let n = parseFloat(s);
  if (!isFinite(n) || n <= 0) return 0;
  if (n < 1000) n = n * 1000;
  return Math.round(n);
}
function rateOf() { return rateNorm(S.data && S.data.settings && S.data.settings.exchangeRate) || 25400; }
function usd(n) { const r = rateOf(); return '$' + (Number(n || 0) / r).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function initials(s) { return String(s || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?'; }
const BANK_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#dc2626', '#4f46e5', '#0d9488', '#ca8a04'];
function bankColor(type) { let h = 0; String(type || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return BANK_COLORS[h % BANK_COLORS.length]; }

// ---- v4.9: bank icons — each bank type shows its Vietnamese bank (brand color + logo) ----
// k = VietQR code (logo: cdn.vietqr.io/img/<k>.png), n = name, c = brand color, a = other names people type
const VN_BANKS = [
  ['VCB', 'Vietcombank', '#0b7a3e', 'VIETCOMBANK VCBANK'], ['ICB', 'VietinBank', '#0e4b8f', 'VTB CTG VIETINBANK VIETIN'],
  ['BIDV', 'BIDV', '#006b68', ''], ['VBA', 'Agribank', '#a6192e', 'AGRIBANK AGR AGB'],
  ['MB', 'MB Bank', '#1c3f94', 'MBB MBBANK MILITARYBANK'], ['TCB', 'Techcombank', '#e2231a', 'TECHCOMBANK TECHCOM'],
  ['ACB', 'ACB', '#1e4b9b', 'ASIACOMMERCIALBANK'], ['VPB', 'VPBank', '#00994f', 'VPBANK'],
  ['TPB', 'TPBank', '#5d2a8e', 'TPBANK TIENPHONG'], ['STB', 'Sacombank', '#0d6ab3', 'SACOMBANK SACOM'],
  ['HDB', 'HDBank', '#e4251b', 'HDBANK'], ['VIB', 'VIB', '#f58220', ''],
  ['SHB', 'SHB', '#f37021', 'SAIGONHANOIBANK'], ['EIB', 'Eximbank', '#0050a5', 'EXIMBANK EXIM'],
  ['MSB', 'MSB', '#e8442e', 'MARITIMEBANK MARITIME'], ['SEAB', 'SeABank', '#d71920', 'SEABANK'],
  ['OCB', 'OCB', '#00a651', 'ORIENTBANK'], ['LPB', 'LPBank', '#f47920', 'LPBANK LIENVIET LIENVIETPOSTBANK LVB LVPB'],
  ['NAB', 'Nam A Bank', '#0072bc', 'NAMABANK NAMA'], ['BAB', 'Bac A Bank', '#cc1f2f', 'BACABANK BACA'],
  ['ABB', 'ABBANK', '#00a0e3', 'ABBANK ANBINH'], ['VCCB', 'BVBank (Ban Viet)', '#e1251b', 'BVBANK BANVIET VIETCAPITAL'],
  ['SCB', 'SCB', '#1d3f8f', 'SAIGONCOMMERCIALBANK'], ['NCB', 'NCB', '#1f3c88', 'QUOCDAN'],
  ['PGB', 'PGBank', '#0a4ea2', 'PGBANK'], ['KLB', 'KienlongBank', '#0b5aa6', 'KIENLONG KIENLONGBANK'],
  ['BVB', 'BaoViet Bank', '#005aab', 'BAOVIET BAOVIETBANK'], ['VIETBANK', 'Vietbank', '#1b3f94', 'VBB'],
  ['SGICB', 'Saigonbank', '#0054a6', 'SAIGONBANK SGB'], ['PVCB', 'PVcomBank', '#e30613', 'PVCOMBANK PVCOM'],
  ['Oceanbank', 'OceanBank', '#0072bc', 'OCEANBANK OJB'], ['GPB', 'GPBank', '#f39200', 'GPBANK'],
  ['VAB', 'VietABank', '#0d4c92', 'VIETABANK VIETA'], ['COOPBANK', 'Co-opBank', '#00843d', 'COOP'],
  ['CAKE', 'Cake by VPBank', '#ff4b7d', ''], ['Ubank', 'Ubank by VPBank', '#1a1a5e', 'UBANK'],
  ['TIMO', 'Timo', '#6b3fa0', ''], ['VTLMONEY', 'Viettel Money', '#ee0033', 'VIETTELMONEY VIETTEL'],
  ['KBank', 'KBank', '#138f2d', 'KBANK KASIKORN'], ['SHBVN', 'Shinhan Bank', '#0046ff', 'SHINHAN'],
  ['WVN', 'Woori Bank', '#0067ac', 'WOORI'], ['HSBC', 'HSBC', '#db0011', ''],
  ['SCVN', 'Standard Chartered', '#0473ea', 'STANDARDCHARTERED'], ['UOB', 'UOB', '#005eb8', ''],
  ['PBVN', 'Public Bank', '#e4002b', 'PUBLICBANK'], ['CIMB', 'CIMB', '#ec1c24', ''],
  ['IVB', 'Indovina Bank', '#e30613', 'INDOVINA'], ['HLBVN', 'Hong Leong Bank', '#003a70', 'HONGLEONG'],
  ['VRB', 'VRB', '#0060a9', ''], ['MOMO', 'MoMo', '#a50064', 'MOMOWALLET', false], ['ZALOPAY', 'ZaloPay', '#0068ff', 'ZALO', false]
].map(x => ({ k: x[0], n: x[1], c: x[2], a: (x[0].toUpperCase() + ' ' + x[3]).split(' ').filter(Boolean), logo: x[4] !== false }));
const VN_BANK_BY_KEY = {}; VN_BANKS.forEach(b => { VN_BANK_BY_KEY[b.k.toUpperCase()] = b; });
const BANK_LOGO = { ok: {}, bad: {} };   // per session: which logo files loaded / failed
function bankNorm(type) { return String(type || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function autoBank(type) { const n = bankNorm(type); return n ? VN_BANKS.find(b => b.a.indexOf(n) >= 0) || null : null; }
// pick: '' = automatic, 'NONE' = color only, or a VN_BANKS key (Settings → Bank icons)
function bankIconInfo(type, pick) {
  const T = String(type || '').trim().toUpperCase();
  const map = (S.data && S.data.settings && S.data.settings.bankIcons) || {};
  const p = pick === undefined ? (map[T] || '') : pick;
  if (p === 'NONE') return null;
  return (p && VN_BANK_BY_KEY[String(p).toUpperCase()]) || autoBank(T);
}
function bankLogoUrl(b) { return b && b.logo ? 'https://cdn.vietqr.io/img/' + b.k + '.png' : ''; }
function bankIcon(type, cls, style, pick) {
  const b = bankIconInfo(type, pick), url = bankLogoUrl(b);
  const useImg = url && !BANK_LOGO.bad[url];
  // v4.14: a bank with a logo gets a wider tile (bank logos are wide) so the logo is big and clear
  return html`<span class="bk-ic ${cls || ''} ${useImg ? 'has-lg' : ''} ${useImg && BANK_LOGO.ok[url] ? 'lg-ok' : ''}" style="background:${b ? b.c : bankColor(type)};${style || ''}" title="${b ? b.n : String(type || '')}">${String(type || '?').slice(0, 4)}${useImg ? html`<img class="bk-logo" src="${url}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable="false">` : ''}</span>`;
}
document.addEventListener('load', (e) => { const el = e.target; if (el && el.classList && el.classList.contains('bk-logo')) { BANK_LOGO.ok[el.getAttribute('src')] = 1; if (el.parentNode) el.parentNode.classList.add('lg-ok'); } }, true);
document.addEventListener('error', (e) => { const el = e.target; if (el && el.classList && el.classList.contains('bk-logo')) { BANK_LOGO.bad[el.getAttribute('src')] = 1; if (el.parentNode) el.parentNode.classList.add('lg-bad'); } }, true);
// Phnom Penh date/hour (device clock corrected by the server time when it is off)
let PNH_FMT = null;
function pnhNow() {
  const ms = typeof nowMs === 'function' ? nowMs() : Date.now();
  try {
    if (!PNH_FMT) PNH_FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false });
    const p = {}; PNH_FMT.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    return { y: +p.year, m: +p.month, d: +p.day, h: (+p.hour) % 24 };
  } catch (e) { const d = new Date(ms); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours() }; }
}
function todayYmd() { const n = pnhNow(); return n.y + '-' + String(n.m).padStart(2, '0') + '-' + String(n.d).padStart(2, '0'); }
// ---- periods (History: Today by default, then Yesterday / This month / All) — always Phnom Penh days ----
const PERIODS = [['today', ['ថ្ងៃនេះ', 'Today']], ['yesterday', ['ម្សិលមិញ', 'Yesterday']], ['month', ['ខែនេះ', 'This month']], ['all', ['ទាំងអស់', 'All']], ['custom', ['📅 ជ្រើសថ្ងៃ', '📅 From–To']]];
let PNH_YMD = null;
function pnhYmd(ms) {
  try {
    if (!PNH_YMD) PNH_YMD = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' });
    const p = {}; PNH_YMD.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day;
  } catch (e) { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
}
function periodRange(p) {
  const now = typeof nowMs === 'function' ? nowMs() : Date.now(), today = pnhYmd(now);
  if (p === 'today') return { from: today, to: today };
  if (p === 'yesterday') { const y = pnhYmd(now - 86400000); return { from: y, to: y }; }
  if (p === 'month') return { from: today.slice(0, 8) + '01', to: today };
  if (p === 'custom') { const c = customRange(); return { from: c.from, to: c.to }; }
  return { from: '', to: '' };
}
// v4.12: one From – To range shared by every page (Reports, Charts, Counter, Approvals, Logs); default = this month
const isYmdStr = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
function customRange() {
  const today = pnhYmd(typeof nowMs === 'function' ? nowMs() : Date.now());
  let c = S.ui.custom;
  if (!c || !isYmdStr(c.from) || !isYmdStr(c.to)) c = S.ui.custom = { from: today.slice(0, 8) + '01', to: today };
  return c;
}
function setCustomRange(from, to) {
  const today = todayYmd();
  let f = isYmdStr(from) ? from : customRange().from, t = isYmdStr(to) ? to : customRange().to;
  if (t > today) t = today;
  if (f > today) f = today;
  if (f > t) { const x = f; f = t; t = x; }   // typed the wrong way round → swap
  S.ui.custom = { from: f, to: t };
  return S.ui.custom;
}
function ymdShift(ymd, days) { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000) + 1; }
// quick picks under the two date boxes
const RNG_QUICK = [['7d', ['7 ថ្ងៃចុងក្រោយ', 'Last 7 days']], ['30d', ['30 ថ្ងៃចុងក្រោយ', 'Last 30 days']], ['lastMonth', ['ខែមុន', 'Last month']], ['year', ['ឆ្នាំនេះ', 'This year']]];
function quickRange(k) {
  const today = todayYmd();
  if (k === '7d') return [ymdShift(today, -6), today];
  if (k === '30d') return [ymdShift(today, -29), today];
  if (k === 'lastMonth') { const first = today.slice(0, 8) + '01', end = ymdShift(first, -1); return [end.slice(0, 8) + '01', end]; }
  if (k === 'year') return [today.slice(0, 4) + '-01-01', today];
  return [customRange().from, customRange().to];
}
function rangeLabel() { const c = customRange(); return c.from === c.to ? c.from : c.from + ' → ' + c.to; }
// the two date boxes (shown when "From–To" is chosen). act = the page's period action, extra = its other data-* attributes
function rangePick(act, extra) {
  const c = customRange(), today = todayYmd(), n = daysBetween(c.from, c.to);
  const qk = RNG_QUICK.find(([k]) => { const q = quickRange(k); return q[0] === c.from && q[1] === c.to; });
  return html`<div class="rng" data-rng-act="${act}" ${raw(extra || '')}>
    <div class="rng-row"><label class="rng-f"><span>${L('ពី', 'From')}</span><input type="date" class="input rng-in" data-rng="from" value="${c.from}" max="${today}" aria-label="${L('ពីថ្ងៃ', 'From date')}"></label>
      <span class="rng-ar" aria-hidden="true">→</span>
      <label class="rng-f"><span>${L('ដល់', 'To')}</span><input type="date" class="input rng-in" data-rng="to" value="${c.to}" max="${today}" aria-label="${L('ដល់ថ្ងៃ', 'To date')}"></label>
      <span class="rng-n">${n} ${n === 1 ? L('ថ្ងៃ', 'day') : L('ថ្ងៃ', 'days')}</span></div>
    <div class="rng-quick">${RNG_QUICK.map(([k, lb]) => html`<button type="button" class="chip ${qk && qk[0] === k ? 'on' : ''}" data-act="rngQuick" data-k="${k}">${L(lb[0], lb[1])}</button>`)}</div></div>`;
}
// a new range: redraw the page through its own period action (same as tapping "From–To" again)
function rangeApply(box) {
  const act = box.getAttribute('data-rng-act'), fn = ACTIONS[act]; if (!fn) return;
  const el = { dataset: Object.assign({}, box.dataset, { p: 'custom', r: 'custom', m: 'custom' }), classList: { contains: () => false } };
  try { const r = fn(el); if (r && r.catch) r.catch(err => toast(err.message, 'bad')); } catch (err) { console.error(err); }
}
document.addEventListener('change', (e) => {
  const i = e.target; if (!i || !i.classList || !i.classList.contains('rng-in')) return;
  const box = i.closest('.rng'); if (!box) return;
  const c = customRange();
  if (!isYmdStr(i.value)) { i.value = i.dataset.rng === 'from' ? c.from : c.to; return; }
  setCustomRange(i.dataset.rng === 'from' ? i.value : c.from, i.dataset.rng === 'to' ? i.value : c.to);
  rangeApply(box);
});
// "2026-11-29 14:03:00" / "2026-11-29" / "29/11/2026 14:03" -> "2026-11-29"
function ymdOfStamp(s) {
  const v = String(s || '').trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return '';
}
function inPeriod(stamp, p) { if (!p || p === 'all') return true; const d = ymdOfStamp(stamp); if (!d) return false; const r = periodRange(p); return d >= r.from && d <= r.to; }
function inRange(stamp, r) { if (!r) return true; const d = ymdOfStamp(stamp); return !!d && d >= r.from && d <= r.to; }
function periodLabel(p) { if (p === 'custom') return rangeLabel(); const x = PERIODS.find(q => q[0] === p) || PERIODS[0]; return L(x[1][0], x[1][1]); }
// segmented Today | Yesterday | This month | All | From–To, with counts when given; From–To shows its two date boxes
function periodSeg(act, cur, counts, extra, noPick) {
  return html`<div class="seg period-seg" role="tablist" aria-label="${L('រយៈពេល', 'Period')}">${PERIODS.map(([id, lb]) => html`<button type="button" role="tab" aria-selected="${cur === id ? 'true' : 'false'}" class="${cur === id ? 'on' : ''} ${id === 'custom' ? 'p-custom' : ''}" data-act="${act}" data-p="${id}" ${raw(extra || '')}>${L(lb[0], lb[1])}${counts && counts[id] !== undefined ? html` <span class="n">${counts[id]}</span>` : ''}</button>`)}</div>${cur === 'custom' && !noPick ? rangePick(act, extra) : ''}`;
}
function periodCounts(list, stampOf) {
  const c = { today: 0, yesterday: 0, month: 0, all: list.length, custom: 0 };
  const r = { today: periodRange('today'), yesterday: periodRange('yesterday'), month: periodRange('month'), custom: periodRange('custom') };
  list.forEach(x => { const d = ymdOfStamp(stampOf(x)); if (!d) return; ['today', 'yesterday', 'month', 'custom'].forEach(k => { if (d >= r[k].from && d <= r[k].to) c[k]++; }); });
  return c;
}
function timeAgo(ms) {
  if (!ms) return '';
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return L('ទើបតែ', 'just now');
  const m = Math.round(s / 60); if (m < 60) return L(m + ' នាទីមុន', m + ' min ago');
  const h = Math.round(m / 60); if (h < 24) return L(h + ' ម៉ោងមុន', h + ' h ago');
  const d = Math.round(h / 24); return L(d + ' ថ្ងៃមុន', d + ' d ago');
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
const S = {
  api: (window.GO7_V4_API || LS.get('api', '') || '').trim(),
  token: LS.get('token', ''),
  profile: LS.get('profile', null),
  data: null,
  loading: false,
  lastSync: 0,
  online: navigator.onLine,
  notif: { items: [], unread: 0, lastMs: LS.get('ntLast', 0), pendingApprovals: 0, seen: {}, readIds: {} },
  ui: { bankFilter: 'all', bankQuery: '', bankType: '', bankAgent: '', bankDraft: null, bankPg: 1, stockFilter: 'all', stockQuery: '', apScope: 'pending', counterTab: 'pending', rosterMonth: '', rosterCache: {}, logCache: {}, apHist: null, cnPeriod: 'today', apPeriod: 'today' },
  clockOff: 0, lastPoll: 0,
  mine: []   // my own recent writes: their notifications are not toasted back to me
};
function can(btn) {
  const b = S.data && S.data.perms && S.data.perms.btns;
  if (!b) return false;
  if (btn === 'tgApprove' && !('tgApprove' in b)) return !!b.inAppTgApprove; // server not updated yet (v4.0)
  return !!b[btn];
}
function canAny(list) { return list.some(can); }
// v4.12: a switch the server may not know yet (older server) counts as ON, so nothing disappears before the paste
function canOpt(btn) { const b = S.data && S.data.perms && S.data.perms.btns; if (!b) return false; return btn in b ? !!b[btn] : true; }
// drop cached pages of the previous session (another person may sign in next)
function resetUiCaches() {
  Object.assign(S.ui, { trash: null, ntShow: 0, ntFilter: 'all', rosterCache: {}, logCache: {}, apHist: null, usersHtml: '', users: null, my: null, aud: null, apPick: {}, permDirty: false, permDraft: null, permOrig: null, permRole: '', rosterData: null, rosterQ: '', rosterAgent: '', rosterDraft: null, biDraft: null, olHtml: '', olCount: null, olList: null, ntFresh: null, cnPeriod: 'today', apPeriod: 'today', custom: null, repPer: 'all', apHistKey: '', cycOpen: {} });
  S.mine = [];
}
function canCol(col) { return !!(S.data && S.data.perms && S.data.perms.cols[col]); }

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
class ApiError extends Error { constructor(res) { super(msg(res.message) || res.code || 'Error'); this.code = res.code; this.res = res; } }
// v4.15: every request gives up after 90 s (it never hangs for ever). A save gets one id per
// tap ("_rid"): when the connection drops, the app asks once more with the same id and the
// server answers "already saved" instead of saving twice. "_flush": the server answers first
// and the app sends the Telegram / push part right after (runJobs) — "Saved ✓" comes sooner.
const API_TIMEOUT_MS = 90000;
// v4.18: Google now and then drops a request without running it (Apps Script: "Failed, 0 s"), and
// the app then waited the full 90 s. A save with no answer after WRITE_STALL_MS (+1 s per 200 KB
// sent, for photos on a slow line) is sent once more with the same tap id: the server replays the
// first answer, waits for a first try that is still running, or saves it now — never twice.
const WRITE_STALL_MS = 20000;
let CUR_WORK = null;   // the "Working on it…" panel on screen (gets a short note on a retry)
const waitMs = ms => new Promise(r => setTimeout(r, ms));
function newRid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
async function apiFetch(body, o) {
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = ctl ? setTimeout(() => ctl.abort(), o.timeout || API_TIMEOUT_MS) : 0;
  try {
    const init = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', credentials: 'omit', cache: 'no-store' };
    if (ctl) init.signal = ctl.signal;
    if (o.keepalive && body.length < 60000) init.keepalive = true;
    const r = await fetch(S.api, init);
    const txt = await r.text();
    try { return JSON.parse(txt); } catch (e) { throw new ApiError({ code: 'BAD_RESPONSE', message: { km: 'ប្រព័ន្ធមិនឆ្លើយតបត្រឹមត្រូវ សូមព្យាយាមម្តងទៀតបន្តិចទៀត', en: 'The system did not answer correctly, please try again shortly' } }); }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    const late = !!(e && e.name === 'AbortError');
    throw new ApiError({ code: 'NETWORK', late: late, message: late ? { km: 'ប្រព័ន្ធឆ្លើយតបយឺតពេក សូមព្យាយាមម្តងទៀត', en: 'The system took too long to answer, please try again' } : { km: 'មិនអាចភ្ជាប់ប្រព័ន្ធបាន សូមពិនិត្យអ៊ីនធឺណិត', en: 'Cannot connect, please check your internet' } });
  } finally { if (tm) clearTimeout(tm); }
}
async function api(action, data, opts) {
  const o = opts || {};
  if (!S.api) throw new ApiError({ code: 'NO_API', message: { km: 'មិនទាន់កំណត់ការតភ្ជាប់', en: 'Connection is not set up' } });
  const d = data || {};
  const write = d.actionPassword !== undefined;
  const sendData = write ? Object.assign({}, d, { _rid: newRid(), _flush: 1 }) : d;
  const body = JSON.stringify({ action, token: S.token, data: sendData, meta: { ua: navigator.userAgent.slice(0, 160), v: APP_VERSION } });
  // (only with a v4.15+ server: an older one does not know the tap id and could save twice)
  const again = write && !!(S.data && S.data.features && S.data.features.jobs);
  const stall = again ? Math.min(60000, WRITE_STALL_MS + Math.round(body.length / 200)) : 0;
  let res;
  if (!o.bg) netBusy(1);
  try {
    try { res = await apiFetch(body, stall ? Object.assign({}, o, { timeout: stall }) : o); }
    catch (e) {
      if (!again || (e.code !== 'NETWORK' && e.code !== 'BAD_RESPONSE')) throw e;
      // one more try with the same tap id: if the first one got through, the server only says so
      // (a second try with no answer either: the form checks the list, so it never waits for ever)
      const late = !!(e.res && e.res.late);
      if (CUR_WORK && CUR_WORK.note) CUR_WORK.note(late
        ? L('⏳ Google មិនទាន់ឆ្លើយ — កំពុងផ្ញើម្តងទៀត (មិនរក្សាទុកស្ទួនទេ)…', '⏳ Google has not answered — sending it again (it is never saved twice)…')
        : L('📶 ការតភ្ជាប់ដាច់ — កំពុងព្យាយាមម្តងទៀត (មិនរក្សាទុកស្ទួនទេ)…', '📶 The connection dropped — trying again (it is never saved twice)…'));
      if (!late) await waitMs(1500);
      res = await apiFetch(body, Object.assign({}, o, { timeout: stall + 25000 }));
    }
  } finally { if (!o.bg) netBusy(-1); }
  if (res.ok && write) noteMine(d, res);
  if (res.ok && res.jobs) runJobsSoon();
  if (!res.ok) {
    if ((res.code === 'AUTH') && !o.silentAuth) { onSessionLost(msg(res.message)); }
    if (res.code === 'MUST_CHANGE_PASSWORD') { S.profile = Object.assign({}, S.profile, { mustChange: true }); render(); }
    throw new ApiError(res);
  }
  return res;
}
// v4.15: the Telegram card / push of a save go out right after its answer (in the background)
const RJ = { busy: false, again: false };
function runJobsSoon() {
  if (RJ.busy) { RJ.again = true; return; }
  RJ.busy = true;
  api('runJobs', {}, { bg: true, keepalive: true, silentAuth: true }).catch(() => {}).then(() => {
    RJ.busy = false;
    if (RJ.again) { RJ.again = false; runJobsSoon(); }
  });
}
// remember my own writes for 2 minutes (records / phones they touched)
function noteMine(d, r) {
  const now = typeof nowMs === 'function' ? nowMs() : Date.now();
  S.mine = (S.mine || []).filter(x => now - x.at < 120000);
  S.mine.push({ at: now, recs: [d.recordId, r.recordId, d.phoneId, r.phoneId].filter(Boolean).map(String) });
}
function isMine(n) {
  const me = String((S.profile || {}).username || '');
  const txt = String(n.title || '') + ' ' + String(n.body || '');
  return (S.mine || []).some(a => Math.abs((n.ms || 0) - a.at) < 90000 && (n.rec ? a.recs.indexOf(String(n.rec)) >= 0 : (me.length >= 3 && txt.indexOf(me) >= 0)));
}
// Thin progress bar at the top while a request is running
let NET_N = 0;
function netBusy(d) {
  NET_N = Math.max(0, NET_N + d);
  document.documentElement.classList.toggle('net-busy', NET_N > 0);
}
function onSessionLost(text) {
  S.token = ''; LS.del('token'); S.data = null; idbDel('auth');
  if (keepFiles()) phMemClear(); else { clearSnap(); phClear(); }
  resetUiCaches();
  stopPolling();
  closeAllModals();
  render();
  toast(text || t('sessionExpired'), 'warn');
}

// ---------------------------------------------------------------------------
// Toasts & modals
// ---------------------------------------------------------------------------
// short-lived, tap ✕ / tap / swipe to dismiss; success toasts go away quickly
const TOAST_MS = { ok: 2200, '': 3500, info: 3500, warn: 4500, bad: 6000 };
function toast(text, kind, title, onClick) {
  const root = $('#toast-root');
  if (!root) return { close() {} };
  const k = kind || '';
  const el = document.createElement('div');
  el.className = 'toast ' + k;
  el.setAttribute('role', k === 'bad' ? 'alert' : 'status');
  el.innerHTML = rv(html`<div class="t-ic">${k === 'ok' ? '✅' : k === 'bad' ? '⛔' : k === 'warn' ? '⚠️' : '🔔'}</div><div class="grow">${title ? html`<div class="ti">${title}</div>` : ''}<div>${text}</div></div><button type="button" class="t-x" aria-label="${t('close')}">✕</button>`);
  let timer = 0, gone = false, pid = null, sx = 0, sy = 0, dx = 0, dy = 0, drag = false, moved = false;
  const close = (dir) => {
    if (gone) return; gone = true; clearTimeout(timer);
    el.style.transition = 'transform .18s ease, opacity .18s ease';
    el.style.transform = dir === 'r' ? 'translateX(110%)' : dir === 'l' ? 'translateX(-110%)' : dir === 'd' ? 'translateY(120%)' : 'scale(.96)';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 190);
  };
  const arm = () => { clearTimeout(timer); if (!gone) timer = setTimeout(() => close(), TOAST_MS[k] || 3500); };
  el.addEventListener('pointerdown', (e) => { pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0; drag = false; moved = false; clearTimeout(timer); el.style.transition = 'none'; });
  el.addEventListener('pointermove', (e) => {
    if (pid !== e.pointerId) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!drag && (Math.abs(mx) > 8 || my > 8)) { drag = true; moved = true; try { el.setPointerCapture(pid); } catch (er) {} }
    if (!drag) return;
    if (Math.abs(mx) >= my) { dx = mx; dy = 0; el.style.transform = `translateX(${dx}px)`; el.style.opacity = String(Math.max(0.15, 1 - Math.abs(dx) / 240)); }
    else { dy = Math.max(0, my); dx = 0; el.style.transform = `translateY(${dy}px)`; el.style.opacity = String(Math.max(0.15, 1 - dy / 140)); }
  });
  const up = (e) => {
    if (pid !== e.pointerId) return;
    pid = null;
    if (drag) {
      drag = false;
      if (Math.abs(dx) > 64) return close(dx > 0 ? 'r' : 'l');
      if (dy > 36) return close('d');
      el.style.transition = 'transform .18s ease, opacity .18s ease'; el.style.transform = ''; el.style.opacity = '';
    }
    arm();
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  // pause only while a real mouse is moved over it (a cursor that just sits where the toast appears does not keep it forever)
  el.addEventListener('mousemove', () => { if (pid === null) clearTimeout(timer); }); el.addEventListener('mouseleave', () => { if (pid === null) arm(); });
  el.addEventListener('click', (e) => {
    if (moved) { moved = false; return; }   // that was a swipe, not a tap
    close();
    if (!e.target.closest('.t-x') && onClick) onClick();
  });
  root.appendChild(el);
  // keep the screen readable: at most 3 toasts at once (oldest go first)
  while (root.children.length > 3) root.firstElementChild.remove();
  arm();
  return { close };
}
let modalStack = [];
function openModal(opts) {
  const root = $('#modal-root');
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = rv(html`<div class="modal ${opts.size || ''}" role="dialog" aria-modal="true">
    <div class="modal-h"><h3>${opts.title}</h3><button class="icon-btn" data-close aria-label="${t('close')}">✕</button></div>
    <div class="modal-b"></div>
    <div class="modal-f"></div></div>`);
  root.appendChild(ov);
  const m = { el: ov, body: $('.modal-b', ov), foot: $('.modal-f', ov), close: () => closeModal(m), opts: opts };
  ov.addEventListener('click', (e) => {
    if (m.busy) return;   // a save is running: keep the window open
    if (e.target === ov && !opts.sticky) m.close();
    if (e.target.closest('[data-close]')) m.close();
  });
  modalStack.push(m);
  // lock the page behind (on <html>: locking <body> would make the sticky top bar / menu jump away)
  document.documentElement.classList.add('modal-open');
  if (opts.render) opts.render(m);
  return m;
}
function closeModal(m) {
  if (!m || !m.el.parentNode) return;
  m.el.remove();
  modalStack = modalStack.filter(x => x !== m);
  if (!modalStack.length) document.documentElement.classList.remove('modal-open');
  if (m.opts.onClose) m.opts.onClose();
}
function closeAllModals() { modalStack.slice().forEach(closeModal); }
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; const top = modalStack[modalStack.length - 1]; if (top) { if (!top.busy) closeModal(top); } else if (typeof closeMore === 'function') closeMore(); });

function busy(btn, on) {
  if (!btn) return;
  if (on) { $$('.rip-wrap', btn).forEach(x => x.remove()); btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:2px"></span>'; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}

// Password field markup
function pwdField(id, label, opts) {
  const o = opts || {};
  return html`<div class="field"><label for="${id}" class="${o.req === false ? '' : 'req'}">${label}</label>
    <div class="pwd-wrap"><input class="input" type="password" id="${id}" autocomplete="${o.ac || 'current-password'}" ${o.autofocus ? raw('autofocus') : ''} ${o.meter ? raw(`data-meter="1" data-user="${esc(o.user || '')}"`) : ''} />
    <button type="button" class="eye" data-act="togglePwd" data-for="${id}" aria-label="show">👁️</button></div>
    ${o.gen ? html`<div class="row wrap" style="gap:6px;margin-top:6px"><button type="button" class="chip" data-act="genPwd" data-for="${id}">🎲 ${L('បង្កើត Password ខ្លាំង', 'Generate a strong password')}</button><button type="button" class="chip" data-act="copyPwd" data-for="${id}">📋 ${L('ចម្លង', 'Copy')}</button></div>` : ''}
    ${o.meter ? html`<div class="pw-meter" data-meter-bar="${id}" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="xs pw-msg" data-meter-msg="${id}" aria-live="polite">${t('pwdRule')}</div>` : (o.hint ? html`<div class="hint">${o.hint}</div>` : '')}
    ${o.caps ? html`<div class="xs pw-caps hidden" data-caps="${id}">⇪ ${L('Caps Lock កំពុងបើក', 'Caps Lock is on')}</div>` : ''}</div>`;
}
// ---- password policy (same rules as the server; the server always re-checks) ----
const COMMON_PWDS = ['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '11223344', 'password', 'password1', 'password123', 'passw0rd', 'qwerty123', 'qwertyui', 'asdf1234', 'abcd1234', 'abc12345', 'a1234567', '1234abcd', '1q2w3e4r', 'iloveyou', 'admin123', 'admin1234', 'welcome1', 'go7bank1', 'go7bank123', 'bank1234', 'test1234', 'temp1234', 'aa123456'];
function pwdProblem(pwd, user) {
  const s = String(pwd || '').trim(), low = s.toLowerCase(), u = String(user || '').trim().toLowerCase();
  if (s.length < 8) return L('ត្រូវមានយ៉ាងហោច 8 តួ', 'At least 8 characters');
  if (s.length > 64) return L('វែងពេក (អតិបរមា 64 តួ)', 'Too long (max 64)');
  if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) return L('ត្រូវមានទាំងអក្សរ និងលេខ', 'Use both letters and numbers');
  if (u.length >= 3 && low.indexOf(u) >= 0) return L('មិនត្រូវមានឈ្មោះគណនី', 'Must not contain the account name');
  if (/^(.)\1+$/.test(s.replace(/[0-9]/g, '')) && /^(.)\1+$/.test(s.replace(/[^0-9]/g, ''))) return L('ងាយទាយពេក (តួដដែលៗ)', 'Too easy to guess');
  if (COMMON_PWDS.indexOf(low) >= 0) return L('Password នេះគេប្រើញឹកញាប់ពេក', 'This password is too common');
  return '';
}
function pwdScore(pwd, user) {
  const s = String(pwd || '');
  if (!s) return 0;
  if (pwdProblem(s, user)) return 1;
  let n = 2;
  if (/[a-z]/.test(s) && /[A-Z]/.test(s) || /[^A-Za-z0-9]/.test(s)) n++;
  if (s.length >= 12) n++;
  return Math.min(4, n);
}
function updateMeter(inp) {
  const id = inp.id, s = inp.value, user = inp.dataset.user || '';
  const sc = pwdScore(s, user), bar = document.querySelector(`[data-meter-bar="${id}"]`), m = document.querySelector(`[data-meter-msg="${id}"]`);
  if (bar) { bar.dataset.score = sc; }
  if (m) {
    const p = s ? pwdProblem(s, user) : '';
    m.className = 'xs pw-msg ' + (!s ? '' : p ? 'bad' : 'ok');
    m.textContent = !s ? t('pwdRule') : p ? '✕ ' + p : (sc >= 4 ? L('✓ Password ខ្លាំងណាស់', '✓ Very strong password') : sc === 3 ? L('✓ Password ខ្លាំង', '✓ Strong password') : L('✓ ប្រើបាន — បន្ថែមអក្សរធំ ឬសញ្ញា ឱ្យខ្លាំងជាងនេះ', '✓ OK — add a capital or a symbol to make it stronger'));
  }
}
document.addEventListener('input', (e) => { const i = e.target; if (i && i.dataset && i.dataset.meter) updateMeter(i); });
document.addEventListener('keyup', (e) => {
  const i = e.target; if (!i || i.type === undefined || !e.getModifierState) return;
  const w = document.querySelector(`[data-caps="${i.id}"]`); if (w) w.classList.toggle('hidden', !e.getModifierState('CapsLock'));
});
// random temporary password, e.g. "Kp7m-Q2xz" (never stored by the app)
function genPassword(user) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = 'abcdefghijkmnpqrstuvwxyz', D = '23456789';
  const rnd = n => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; };
  const pick = set => set.charAt(rnd(set.length));
  for (let k = 0; k < 20; k++) {
    const p = pick(A) + pick(a) + pick(D) + pick(a) + '-' + pick(A) + pick(D) + pick(a) + pick(a) + pick(D);
    if (!pwdProblem(p, user)) return p;
  }
  return 'Go7-' + Date.now().toString(36).slice(-4) + '-x9K';
}
function actionPwdField() { return pwdField('f_actionPwd', '🔐 ' + t('actionPwd'), { hint: t('actionPwdHint') }); }
function val(id, root) { const el = (root || document).querySelector('#' + id); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; }

// ---------------------------------------------------------------------------
// "Please wait" panel shown over a form while it is being saved, then a big ✓
// with the result. Steps follow the real order of the work on the server.
// ---------------------------------------------------------------------------
function photoCount(m) { const st = m && m.photoStore; return st ? Object.keys(st).filter(k => st[k]).length : 0; }
function workOverlay(m, o) {
  const host = m && m.el ? $('.modal', m.el) : null;
  const opt = o || {};
  const nPh = opt.photos || 0;
  const steps = [['🔐', L('ផ្ទៀងផ្ទាត់ Password', 'Checking your password')]];
  if (nPh) steps.push(['📷', L('បញ្ជូនរូបថត ' + nPh + ' សន្លឹក', 'Uploading ' + nPh + ' photo' + (nPh > 1 ? 's' : ''))]);
  steps.push(['💾', L('រក្សាទុកក្នុងប្រព័ន្ធ', 'Saving to the system')], ['🔔', L('ជូនដំណឹង & Telegram', 'Notifying & Telegram')]);
  const at = [0, 650]; if (nPh) at.push(650 + nPh * 1100); at.push(at[at.length - 1] + 1400);
  let el = null, shown = false, done = false, t0 = Date.now(), tick = 0, lastCur = -1, sp = null, noteText = '';
  const build = () => {
    if (el) return el;
    el = document.createElement('div');
    el.className = 'work-ov' + (host ? '' : ' full');
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = rv(html`<div class="wo-card"><div class="wo-ring">${ringSvg('wo-arc', 40)}<span class="wo-spin" aria-hidden="true"></span><span class="wo-ic">${steps[0][0]}</span></div>
      <div class="wo-pct" aria-hidden="true"><b>0</b>%</div>
      <div class="wo-t">${L('កំពុងដំណើរការ…', 'Working on it…')}</div>${opt.title ? html`<div class="wo-s">${opt.title}</div>` : ''}
      <ol class="wo-steps">${steps.map((x, i) => html`<li class="${i === 0 ? 'on' : ''}"><span class="wo-st"></span><span class="wo-si">${x[0]}</span><span class="wo-l">${x[1]}</span></li>`)}</ol>
      <div class="wo-hint">${L('សូមកុំបិទ App — ជាធម្មតា 2–6 វិនាទី', 'Please keep the app open — usually 2–6 seconds')}</div></div>`);
    (host || document.body).appendChild(el);
    // v4.11: a short window (e.g. the password box) grows so the panel is never cut off
    if (host) { const need = el.firstElementChild.offsetHeight + 48; if (host.offsetHeight < need) { host.dataset.mh = host.style.minHeight || ''; host.style.minHeight = Math.min(need, window.innerHeight - 24) + 'px'; } }
    return el;
  };
  const unGrow = () => { if (host && host.dataset.mh !== undefined) { host.style.minHeight = host.dataset.mh; delete host.dataset.mh; } };
  const paint = () => {
    if (!el || done) return;
    const ms = Date.now() - t0;
    let cur = 0; at.forEach((v, i) => { if (ms >= v) cur = i; });
    if (cur !== lastCur) {
      lastCur = cur;
      $$('.wo-steps li', el).forEach((li, i) => { li.classList.toggle('done', i < cur); li.classList.toggle('on', i === cur); });
      const ic = $('.wo-ic', el); if (ic) { ic.textContent = steps[cur][0]; ic.classList.remove('pop'); void ic.offsetWidth; ic.classList.add('pop'); }
    }
    // ring: each step fills its share; inside the last step it keeps creeping (never 100% before the answer)
    const span = cur < at.length - 1 ? at[cur + 1] - at[cur] : 4000;
    const part = Math.min(0.9, (ms - at[cur]) / span);
    // v4.14: the ring and the % number count up smoothly (frame by frame) toward this point
    if (!sp) { const arc = $('.wo-arc', el), num = $('.wo-pct b', el); sp = smoothPct(v => { if (!arc || !arc.isConnected) return sp.stop(); setRing(arc, v); if (num) num.textContent = String(Math.floor(v)); }); }
    sp.to(Math.min(96, (cur + part) / steps.length * 100));
    // (v4.18: the user prefers the % — it stays; a save with no answer is sent again by itself after ~20 s)
    if (ms > 9000) { const h = $('.wo-hint', el); if (h && !h.dataset.slow) { h.dataset.slow = '1'; h.classList.add('slow'); h.textContent = noteText || L('⏳ ចំណាយពេលយូរជាងធម្មតា — កុំចុចម្តងទៀត ប្រព័ន្ធនឹងព្យាយាមម្តងទៀតដោយខ្លួនឯង', '⏳ Taking longer than usual — no need to press again, it retries by itself'); } }
  };
  const show = () => { if (shown || done) return; shown = true; build(); paint(); tick = setInterval(paint, 120); };
  const later = setTimeout(show, 160);   // quick checks that fail at once never flash the panel
  const stop = () => { clearTimeout(later); clearInterval(tick); if (sp) sp.stop(); };
  return {
    ok(text, sub) {
      stop(); done = true; build();
      el.classList.add('ok');
      mount(el, html`<div class="wo-card"><div class="wo-ring ok"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"></circle><path d="M15 27l7 7 15-16"></path></svg></div>
        <div class="wo-t">${text}</div><div class="wo-s">${sub || ('🕒 ' + clockParts(nowMs()).hm + ' • ' + L('បានរក្សាទុក', 'Saved'))}</div>
        <div class="wo-close" aria-hidden="true"><i></i></div></div>`);
    },
    fail() { stop(); done = true; if (el) el.remove(); unGrow(); },
    finish() { if (!done) { stop(); done = true; if (el) el.remove(); unGrow(); } },
    // v4.15: a short line for the person (e.g. "the connection dropped — trying again")
    note(text) { if (done) return; noteText = text; show(); const h = el && $('.wo-hint', el); if (h) { h.dataset.slow = '1'; h.classList.add('slow'); h.textContent = text; } }
  };
}
// success: ✓ panel for a moment, then the form (and its parents) close by themselves
function doneMsg(m, r) {
  const text = msg(r && r.message) || L('រួចរាល់ ✓', 'Done ✓');
  if (!m || !m.el || !m.el.isConnected) { toast(text, 'ok'); return; }
  const w = m.work || (m.work = workOverlay(m, {}));
  w.ok(text);
  m.busy = true; m.doneLock = true;
  let closed = false;
  const close = () => {
    if (closed) return; closed = true; m.busy = false; closeModal(m); (m.opts.closeAlso || []).forEach(closeModal);
    if (typeof m.after === 'function') { const f = m.after; m.after = null; setTimeout(f, 80); }
  };
  setTimeout(close, 1300);
  setTimeout(() => m.el.addEventListener('click', close, { once: true }), 250);   // tap = close sooner
}
function showFormErr(m, text) {
  if (!m || !m.body) return toast(text, 'bad');
  let box = $('.form-err', m.body);
  if (!box) { box = document.createElement('div'); box.className = 'banner bad form-err'; box.setAttribute('role', 'alert'); m.body.insertBefore(box, m.body.firstChild); }
  box.textContent = '⛔ ' + text;
  box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
  try { m.body.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { m.body.scrollTop = 0; }
}
function clearFormErr(m) { const b = m && m.body && $('.form-err', m.body); if (b) b.remove(); }
// Generic "submit with password" footer (Enter in the password field submits)
function submitFoot(m, label, kind, onSubmit, opts) {
  mount(m.foot, html`<button class="btn ghost" data-close>${t('cancel')}</button><button class="btn ${kind || ''}" data-submit>${label}</button>`);
  const btn = $('[data-submit]', m.foot);
  const run = async () => {
    if (btn.disabled || m.busy) return;
    clearFormErr(m);
    busy(btn, true); m.busy = true;
    const w = m.work = workOverlay(m, { title: (opts && opts.title) || label, photos: photoCount(m) });
    CUR_WORK = w;
    try { await onSubmit(btn); w.finish(); }
    catch (e) { w.fail(); m.work = null; if (m.el.isConnected) showFormErr(m, e.message); else toast(e.message, 'bad'); }
    finally { if (CUR_WORK === w) CUR_WORK = null; if (!m.doneLock) m.busy = false; if (btn.isConnected) busy(btn, false); }
  };
  btn.addEventListener('click', run);
  const pwd = $('#f_actionPwd', m.body);
  if (pwd) pwd.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
}

// Bank summary pill used inside modals
function bankPill(b) {
  return html`<div class="bank-pill">${bankIcon(b.bankType, 'logo')}
    <div class="grow"><div class="b">${b.bankName}</div><div class="small muted mono">${b.bankNumber} • ${b.recordId}</div></div>${stBadge(b.status)}</div>`;
}

// ---------------------------------------------------------------------------
// Skeletons (loading placeholders that look like the real content)
// ---------------------------------------------------------------------------
function skelLines(n) { return Array.from({ length: n }, (_, i) => html`<span class="sk-line" style="width:${[72, 46, 58, 34][i % 4]}%"></span>`); }
function skelList(n) {
  return html`<div class="sk-wrap" aria-busy="true" aria-label="${t('loading')}">${Array.from({ length: n || 4 }, () => html`<div class="sk-card"><span class="sk-av"></span><div class="sk-body">${skelLines(3)}</div><span class="sk-pill"></span></div>`)}</div>`;
}
function skelTable(rows) {
  return html`<div class="sk-wrap sk-table" aria-busy="true" aria-label="${t('loading')}"><div class="sk-row head">${Array.from({ length: 6 }, () => html`<span class="sk-line"></span>`)}</div>${Array.from({ length: rows || 8 }, () => html`<div class="sk-row">${Array.from({ length: 6 }, (_, i) => html`<span class="sk-line" style="width:${[80, 60, 70, 50, 65, 40][i]}%"></span>`)}</div>`)}</div>`;
}
function updatingTag() { return html`<span class="updating"><span class="dot"></span>${t('updating')}</span>`; }

// ---------------------------------------------------------------------------
// Local snapshot (instant start) — cleared on logout / session loss
// ---------------------------------------------------------------------------
function saveSnap() {
  if (!S.data || !S.profile) return;
  try { localStorage.setItem('go7v4.snap', JSON.stringify({ u: S.profile.username, v: APP_VERSION, at: Date.now(), d: S.data })); } catch (e) { clearSnap(); }
}
function loadSnap() {
  try {
    const o = JSON.parse(localStorage.getItem('go7v4.snap') || 'null');
    if (!o || o.v !== APP_VERSION || !S.profile || o.u !== S.profile.username) return null;
    if (Date.now() - o.at > 7 * 86400000) return null;
    return o;
  } catch (e) { return null; }
}
function clearSnap() { try { localStorage.removeItem('go7v4.snap'); } catch (e) {} }
function snapInfo() { try { const s = localStorage.getItem('go7v4.snap'); if (!s) return null; const o = JSON.parse(s); return { bytes: s.length * 2, at: o.at || 0, u: o.u || '' }; } catch (e) { return null; } }
// v4.5: photos + the data copy stay on this phone after Log out (Settings → Files on this phone)
function keepFiles() { return LS.get('keepFiles', true) !== false; }
// a request with a given session (used after Log out, when S.token is already empty)
function apiWith(token, action, data) {
  if (!S.api || !token) return Promise.resolve(null);
  const body = JSON.stringify({ action, token, data: data || {}, meta: { ua: navigator.userAgent.slice(0, 160), v: APP_VERSION } });
  const go = (keep) => fetch(S.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', credentials: 'omit', cache: 'no-store', keepalive: keep });
  let p;
  try { p = go(body.length < 60000); } catch (e) { p = go(false); }
  return p.then(r => r.json()).catch(() => null);
}

// ---------------------------------------------------------------------------
// Tiny IndexedDB key/value (shared with the service worker for Web Push)
// ---------------------------------------------------------------------------
function idbOpen() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('no idb'));
    const rq = indexedDB.open('go7v4', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}
function idbDo(mode, fn) {
  return idbOpen().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('kv', mode); const st = tx.objectStore('kv');
    const rq = fn(st);
    tx.oncomplete = () => { db.close(); resolve(rq && rq.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  })).catch(() => null);
}
function idbGet(k) { return idbDo('readonly', st => st.get(k)); }
function idbSet(k, v) { return idbDo('readwrite', st => st.put(v, k)); }
function idbDel(k) { return idbDo('readwrite', st => st.delete(k)); }

// ---------------------------------------------------------------------------
// Photos: compress before upload, lazy-load private Drive photos through API
// ---------------------------------------------------------------------------
function compressImage(file, maxSide, quality) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error(L('សូមជ្រើសរូបភាព', 'Please choose an image')));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = maxSide || 1600;
      let w = img.naturalWidth, h = img.naturalHeight;
      if (Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality || 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(L('មិនអាចអានរូបបាន', 'Cannot read this image'))); };
    img.src = url;
  });
}
const PHOTO_LABEL = { addPhone: 'photoPhone', addImei: 'photoImei', counterPhone: 'photoCounterPhone', counterImei: 'photoCounterImei', receiver: 'photoReceiver', signature: 'photoSign' };

// ---------------------------------------------------------------------------
// Photo cache (v4.4) — smooth scrolling and fewer slow photo requests
//   • lists show a small thumbnail (≈360 px); the full photo is used only in the viewer
//   • photos load when they come near the screen (not all at once)
//   • kept in memory as blob: URLs (no huge data: strings in the page) and on this
//     device in IndexedDB "go7v4ph" (this user only; wiped at logout / session end)
// ---------------------------------------------------------------------------
const PH_MEM = new Map();      // url -> { thumb, full } (object URLs)
const PH_WAIT = new Map();     // url -> Promise
const PH_FULL_KEEP = 24;       // full-size photos kept in memory
let phFullOrder = [];
function phOwner() { return String((S.profile || {}).username || ''); }
function phDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('no idb'));
    const rq = indexedDB.open('go7v4ph', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('p');
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}
function phTx(mode, fn) {
  return phDb().then(db => new Promise((resolve) => {
    let out;
    try {
      const tx = db.transaction('p', mode); const rq = fn(tx.objectStore('p'));
      tx.oncomplete = () => { db.close(); resolve(out !== undefined ? out : rq && rq.result); };
      tx.onerror = tx.onabort = () => { db.close(); resolve(null); };
      if (rq && mode === 'readonly') rq.onsuccess = () => { out = rq.result; };
    } catch (e) { db.close(); resolve(null); }
  })).catch(() => null);
}
let phPuts = 0;
function phIdbPut(url, rec) {
  phTx('readwrite', st => st.put(rec, url)).then(() => { if (++phPuts % 25 === 0) phTrim(); });
}
// keep at most ~600 photos on the device (oldest first out)
function phTrim() {
  phTx('readwrite', st => {
    const all = [];
    const cur = st.openCursor();
    cur.onsuccess = () => {
      const c = cur.result;
      if (c) { all.push([c.key, (c.value && c.value.at) || 0, c.value && c.value.u]); c.continue(); return; }
      const me = phOwner();
      all.filter(x => x[2] !== me).forEach(x => st.delete(x[0]));
      const mine = all.filter(x => x[2] === me).sort((a, b) => a[1] - b[1]);
      mine.slice(0, Math.max(0, mine.length - 600)).forEach(x => st.delete(x[0]));
    };
    return null;
  });
}
// memory only (the copies on the phone stay)
function phMemClear() {
  PH_MEM.forEach(v => { try { URL.revokeObjectURL(v.thumb); if (v.full && v.full !== v.thumb) URL.revokeObjectURL(v.full); } catch (e) {} });
  PH_MEM.clear(); PH_WAIT.clear(); phFullOrder = [];
}
function phClear() {
  phMemClear();
  return phTx('readwrite', st => st.clear());
}
// how many photos of this person are saved on the phone, and their size
function phStats() {
  return new Promise((resolve) => {
    let n = 0, bytes = 0, other = 0;
    phTx('readonly', st => {
      const me = phOwner();
      const cur = st.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        const v = c.value || {};
        if (v.u === me) { n++; bytes += ((v.thumb && v.thumb.size) || 0) + ((v.full && v.full !== v.thumb && v.full.size) || 0); } else other++;
        c.continue();
      };
      return null;
    }).then(() => resolve({ n, bytes, other }), () => resolve({ n, bytes, other }));
  });
}
function b64ToBlob(dataUri) {
  const m = String(dataUri || '').match(/^data:([^;,]+)?(;base64)?,(.*)$/);
  if (!m) throw new Error('bad photo');
  const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: m[1] || 'image/jpeg' });
}
function loadImg(src) {
  return new Promise((resolve, reject) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => resolve(im); im.onerror = () => reject(new Error(L('មិនអាចអានរូបបាន', 'Cannot read this image')));
    im.src = src;
  });
}
// one thumbnail at a time: keeps the main thread free while the user scrolls
let thumbChain = Promise.resolve();
function makeThumb(blob) {
  const job = thumbChain.then(async () => {
    const u = URL.createObjectURL(blob);
    try {
      const im = await loadImg(u);
      if (im.decode) { try { await im.decode(); } catch (e) {} }
      const max = 360, w0 = im.naturalWidth, h0 = im.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
      if (k >= 1 && blob.size < 60000) return blob;
      const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
      return await new Promise(res => c.toBlob(b => res(b || blob), 'image/jpeg', 0.74));
    } finally { URL.revokeObjectURL(u); }
  });
  thumbChain = job.catch(() => {});
  return job;
}
function phRemember(url, thumbBlob, fullBlob) {
  const old = PH_MEM.get(url);
  const rec = old || { thumb: URL.createObjectURL(thumbBlob), full: '' };
  if (fullBlob && !rec.full) {
    rec.full = thumbBlob === fullBlob ? rec.thumb : URL.createObjectURL(fullBlob);
    phFullOrder = phFullOrder.filter(x => x !== url); phFullOrder.push(url);
    while (phFullOrder.length > PH_FULL_KEEP) {
      const drop = PH_MEM.get(phFullOrder.shift());
      if (drop && drop.full && drop.full !== drop.thumb) { try { URL.revokeObjectURL(drop.full); } catch (e) {} drop.full = ''; }
    }
  }
  PH_MEM.set(url, rec);
  return rec;
}
// full = true: the viewer needs the big photo too
let phApiActive = 0; const phApiQueue = [];
function phApi(url) {
  return new Promise((resolve, reject) => {
    phApiQueue.push({ url, resolve, reject });
    const pump = () => {
      while (phApiActive < 3 && phApiQueue.length) {
        const j = phApiQueue.shift(); phApiActive++;
        api('photo', { url: j.url }, { silentAuth: true, bg: true }).then(r => j.resolve(r.dataUri), j.reject).finally(() => { phApiActive--; pump(); });
      }
    };
    pump();
  });
}
function loadPhoto(url, full) {
  const have = PH_MEM.get(url);
  if (have && (!full || have.full)) return Promise.resolve(have);
  const key = url + (full ? '#f' : '');
  if (PH_WAIT.has(key)) return PH_WAIT.get(key);
  const p = (async () => {
    const me = phOwner();
    const rec = await phTx('readonly', st => st.get(url));
    if (rec && rec.u === me && rec.thumb) {
      phIdbPut(url, Object.assign({}, rec, { at: Date.now() }));
      return phRemember(url, rec.thumb, full ? rec.full : null);
    }
    const blob = b64ToBlob(await phApi(url));
    const th = await makeThumb(blob);
    phIdbPut(url, { u: me, at: Date.now(), thumb: th, full: blob });
    return phRemember(url, th, blob);
  })();
  PH_WAIT.set(key, p);
  p.then(() => PH_WAIT.delete(key), () => PH_WAIT.delete(key));
  return p;
}
function phImg(src) { return `<img alt="" decoding="async" draggable="false" src="${esc(src)}">`; }
// wait = true (v4.13.1): the tiles do not download anything until photoWake() is called on them
function photoGrid(list, wait) {
  if (!list || !list.length) return html`<div class="muted small">${L('គ្មានរូប ឬគ្មានសិទ្ធិមើល', 'No photos, or no permission to view')}</div>`;
  return html`<div class="photos">${list.map(p => { const c = PH_MEM.get(p.url); const cap = t(PHOTO_LABEL[p.k] || 'photos');
    const ph = c ? raw(phImg(c.thumb)) : wait ? html`<div class="ph-load" data-photo-wait="${p.url}"><span class="ph-sk"></span></div>` : html`<div class="ph-load" data-photo="${p.url}"><span class="ph-sk"></span></div>`;
    return html`<button type="button" class="ph" data-act="viewPhoto" data-url="${p.url}" data-cap="${cap}">${ph}<div class="cap">${cap}</div></button>`; })}</div>`;
}
function photoWake(root) {
  $$('[data-photo-wait]', root).forEach(e => { e.setAttribute('data-photo', e.getAttribute('data-photo-wait')); e.removeAttribute('data-photo-wait'); });
  hydratePhotos(root);
}
let phIO = null;
function phShow(el, rec) {
  if (!el.isConnected) return;
  const tmp = document.createElement('div'); tmp.innerHTML = phImg(rec.thumb);
  const img = tmp.firstChild; img.className = 'ph-in';
  el.replaceWith(img);
}
function phFetch(el) {
  const url = el.getAttribute('data-photo');
  loadPhoto(url, false).then(rec => phShow(el, rec)).catch(e => { if (el.isConnected) { el.classList.add('err'); el.textContent = '⚠️ ' + e.message; } });
}
function hydratePhotos(root) {
  const els = $$('[data-photo]', root);
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach(phFetch); return; }
  if (!phIO) phIO = new IntersectionObserver((ents) => ents.forEach(en => { if (en.isIntersecting) { phIO.unobserve(en.target); phFetch(en.target); } }), { rootMargin: '500px 0px' });
  els.forEach(el => { const c = PH_MEM.get(el.getAttribute('data-photo')); if (c) phShow(el, c); else phIO.observe(el); });
}
function viewPhoto(url, cap, btn) {
  const box = btn && btn.closest('.photos');
  const items = box ? $$('[data-act="viewPhoto"]', box).map(b => ({ url: b.dataset.url, cap: b.dataset.cap })) : [{ url, cap }];
  const i = Math.max(0, items.findIndex(x => x.url === url));
  openGallery(items, i);
}

// ---------------------------------------------------------------------------
// Photo viewer: swipe ← → for the next photo, swipe ↓ / ↑ to close,
// double-tap (or double-click / wheel / pinch) to zoom, drag to move when zoomed
// ---------------------------------------------------------------------------
function openGallery(items, start) {
  if (!items.length) return;
  const g = document.createElement('div');
  g.className = 'gal'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.tabIndex = -1;
  const many = items.length > 1;
  g.innerHTML = rv(html`<div class="gal-bg"></div>
    <div class="gal-track">${items.map((x, i) => html`<div class="gal-sl" data-i="${i}"><div class="gal-z"><div class="spinner"></div></div></div>`)}</div>
    <div class="gal-top"><span class="gal-n">${many ? html`<b>1</b> / ${items.length}` : ''}</span><span class="gal-cap grow ellipsis"></span>
      <button type="button" class="gal-b gal-zoom" aria-label="zoom">🔍</button><button type="button" class="gal-b gal-x" aria-label="${t('close')}">✕</button></div>
    ${many ? html`<button type="button" class="gal-nav prev" aria-label="previous">‹</button><button type="button" class="gal-nav next" aria-label="next">›</button>
      <div class="gal-dots">${items.map((x, i) => html`<i data-i="${i}"></i>`)}</div>` : ''}
    <div class="gal-hint">${many ? L('⇆ អូសមើលរូបបន្ទាប់ • ', '⇆ swipe for next • ') : ''}${L('⇅ អូសឡើង/ចុះ ដើម្បីបិទ • ចុចពីរដង = Zoom', '⇅ swipe up/down to close • double-tap = zoom')}</div>`);
  document.body.appendChild(g);
  document.body.classList.add('gal-open'); document.documentElement.classList.add('gal-lock');
  const track = $('.gal-track', g), bg = $('.gal-bg', g), slides = $$('.gal-sl', g);
  let idx = Math.min(Math.max(0, start || 0), items.length - 1);
  let W = window.innerWidth, H = window.innerHeight;
  let z = { s: 1, x: 0, y: 0 };                         // zoom of the current photo
  const ptr = new Map();
  let gs = null;                                        // gesture state
  let lastTap = null, tapTimer = 0;
  const zEl = () => $('.gal-z', slides[idx]);
  const imgOf = () => $('img', slides[idx]);
  const setTrack = (dx, anim) => { track.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1)' : 'none'; track.style.transform = `translate3d(${-idx * W + (dx || 0)}px,0,0)`; };
  const applyZ = (anim) => { const e = zEl(); if (!e) return; e.style.transition = anim ? 'transform .22s ease' : 'none'; e.style.transform = `translate3d(${z.x}px,${z.y}px,0) scale(${z.s})`; g.dataset.zoom = z.s > 1.01 ? String(Math.round(z.s * 10) / 10) : ''; };
  const fit = () => { const im = imgOf(); if (!im || !im.naturalWidth) return { w: W, h: H }; const k = Math.min(W / im.naturalWidth, H / im.naturalHeight, 1e9); return { w: im.naturalWidth * k, h: im.naturalHeight * k }; };
  const clampZ = () => { const f = fit(); const mx = Math.max(0, (f.w * z.s - W) / 2), my = Math.max(0, (f.h * z.s - H) / 2); z.x = Math.min(mx, Math.max(-mx, z.x)); z.y = Math.min(my, Math.max(-my, z.y)); };
  const zoomAt = (s1, qx, qy, anim) => {   // keep the point under the finger still
    s1 = Math.min(4, Math.max(1, s1));
    const cx = W / 2, cy = H / 2;
    z.x = (qx - cx) - s1 * (qx - cx - z.x) / z.s; z.y = (qy - cy) - s1 * (qy - cy - z.y) / z.s; z.s = s1;
    if (s1 <= 1.001) { z = { s: 1, x: 0, y: 0 }; } else clampZ();
    applyZ(anim);
  };
  const resetZ = (anim) => { z = { s: 1, x: 0, y: 0 }; applyZ(anim); };
  const fill = (i) => {
    if (i < 0 || i >= items.length) return;
    const sl = slides[i]; if (sl.dataset.ok === 'full') return;
    const box = $('.gal-z', sl);
    const put = (src, kind) => { if (sl.dataset.ok === 'full') return; box.innerHTML = phImg(src); sl.dataset.ok = kind; };
    const mem = PH_MEM.get(items[i].url);
    if (mem && !sl.dataset.ok) put(mem.full || mem.thumb, mem.full ? 'full' : 'thumb');
    loadPhoto(items[i].url, true).then(rec => put(rec.full || rec.thumb, 'full'))
      .catch(e => { if (!sl.dataset.ok) box.innerHTML = rv(html`<div class="gal-err">⚠️ ${e.message}</div>`); });
  };
  const show = (i, anim) => {
    if (i !== idx) resetZ(false);
    idx = Math.min(Math.max(0, i), items.length - 1);
    setTrack(0, anim);
    const n = $('.gal-n b', g); if (n) n.textContent = idx + 1;
    $('.gal-cap', g).textContent = items[idx].cap || '';
    $$('.gal-dots i', g).forEach((d, k) => d.classList.toggle('on', k === idx));
    const pv = $('.gal-nav.prev', g), nx = $('.gal-nav.next', g);
    if (pv) pv.disabled = idx === 0; if (nx) nx.disabled = idx === items.length - 1;
    fill(idx); fill(idx + 1); fill(idx - 1);
  };
  const close = (dir) => {
    if (!g.isConnected) return;
    document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onResize);
    g.classList.add('closing');
    if (dir) { const sl = slides[idx]; sl.style.transition = 'transform .2s ease, opacity .2s ease'; sl.style.transform = `translate3d(0,${dir * H}px,0)`; }
    bg.style.transition = 'opacity .2s ease'; bg.style.opacity = '0';
    setTimeout(() => { g.remove(); if (!$('.gal')) { document.body.classList.remove('gal-open'); document.documentElement.classList.remove('gal-lock'); } }, 200);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); show(idx + 1, true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); show(idx - 1, true); }
  };
  const onResize = () => { W = window.innerWidth; H = window.innerHeight; resetZ(false); setTrack(0, false); };
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  g.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.gal-top button, .gal-nav')) return;
    try { g.setPointerCapture(e.pointerId); } catch (er) {}
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(ptr.values());
    if (pts.length === 2) { gs = { mode: 'pinch', d0: dist(pts[0], pts[1]) || 1, m0: mid(pts[0], pts[1]), z0: Object.assign({}, z) }; return; }
    if (pts.length === 1) gs = { mode: '', x0: e.clientX, y0: e.clientY, t0: Date.now(), z0: Object.assign({}, z), dx: 0, dy: 0, lx: e.clientX, ly: e.clientY, lt: Date.now(), vx: 0, vy: 0, target: e.target };
  });
  g.addEventListener('pointermove', (e) => {
    if (!ptr.has(e.pointerId) || !gs) return;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(ptr.values());
    if (gs.mode === 'pinch' && pts.length >= 2) {
      const d = dist(pts[0], pts[1]), mm = mid(pts[0], pts[1]);
      const s1 = Math.min(4.5, Math.max(0.85, gs.z0.s * d / gs.d0));
      const cx = W / 2, cy = H / 2;
      z.s = s1; z.x = (mm.x - cx) - s1 * (gs.m0.x - cx - gs.z0.x) / gs.z0.s; z.y = (mm.y - cy) - s1 * (gs.m0.y - cy - gs.z0.y) / gs.z0.s;
      applyZ(false); return;
    }
    const now = Date.now(), dt = Math.max(1, now - gs.lt);
    gs.vx = (e.clientX - gs.lx) / dt; gs.vy = (e.clientY - gs.ly) / dt; gs.lx = e.clientX; gs.ly = e.clientY; gs.lt = now;
    gs.dx = e.clientX - gs.x0; gs.dy = e.clientY - gs.y0;
    if (!gs.mode) {
      if (Math.abs(gs.dx) < 8 && Math.abs(gs.dy) < 8) return;
      gs.mode = z.s > 1.01 ? 'pan' : (Math.abs(gs.dx) > Math.abs(gs.dy) ? 'swipe' : 'drop');
    }
    if (gs.mode === 'pan') { z.x = gs.z0.x + gs.dx; z.y = gs.z0.y + gs.dy; applyZ(false); }
    else if (gs.mode === 'swipe') { const edge = (idx === 0 && gs.dx > 0) || (idx === items.length - 1 && gs.dx < 0); setTrack(edge ? gs.dx / 3 : gs.dx, false); }
    else if (gs.mode === 'drop') { const sl = slides[idx]; sl.style.transition = 'none'; sl.style.transform = `translate3d(0,${gs.dy}px,0) scale(${1 - Math.min(0.15, Math.abs(gs.dy) / 2000)})`; bg.style.opacity = String(Math.max(0.15, 1 - Math.abs(gs.dy) / (H * 0.6))); }
  });
  const end = (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.delete(e.pointerId);
    if (!gs) return;
    if (gs.mode === 'pinch') {
      if (ptr.size) { const p = Array.from(ptr.values())[0]; gs = { mode: 'pan', x0: p.x, y0: p.y, z0: Object.assign({}, z), dx: 0, dy: 0, lx: p.x, ly: p.y, lt: Date.now() }; return; }
      if (z.s < 1.05) resetZ(true); else { clampZ(); applyZ(true); }
      gs = null; return;
    }
    if (ptr.size) return;
    const st = gs; gs = null;
    if (st.mode === 'pan') { clampZ(); applyZ(true); return; }
    if (st.mode === 'swipe') {
      let to = idx;
      if ((st.dx < -W * 0.18 || st.vx < -0.45) && idx < items.length - 1) to = idx + 1;
      else if ((st.dx > W * 0.18 || st.vx > 0.45) && idx > 0) to = idx - 1;
      show(to, true); return;
    }
    if (st.mode === 'drop') {
      if (Math.abs(st.dy) > Math.min(140, H * 0.18) || Math.abs(st.vy) > 0.6) return close(st.dy > 0 ? 1 : -1);
      const sl = slides[idx]; sl.style.transition = 'transform .2s ease'; sl.style.transform = ''; bg.style.transition = 'opacity .2s ease'; bg.style.opacity = '';
      return;
    }
    // a tap: two quick taps = zoom in / out at that point; one tap on the dark area = close
    if (e.type === 'pointercancel') return;
    const now = Date.now();
    if (lastTap && now - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      clearTimeout(tapTimer); lastTap = null;
      if (z.s > 1.01) resetZ(true); else zoomAt(2.5, e.clientX, e.clientY, true);
      return;
    }
    lastTap = { t: now, x: e.clientX, y: e.clientY };
    // was the tap on the picture itself (not on the dark bars around it)?
    const onPhoto = (() => { if (!imgOf()) return false; const f = fit(); return Math.abs(e.clientX - (W / 2 + z.x)) <= f.w * z.s / 2 && Math.abs(e.clientY - (H / 2 + z.y)) <= f.h * z.s / 2; })();
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => { lastTap = null; if (!onPhoto && z.s <= 1.01) close(0); else g.classList.toggle('chrome-off'); }, 300);
  };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(z.s * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY, false); }, { passive: false });
  g.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (b.classList.contains('gal-x')) close(0);
    else if (b.classList.contains('prev')) show(idx - 1, true);
    else if (b.classList.contains('next')) show(idx + 1, true);
    else if (b.classList.contains('gal-zoom')) { if (z.s > 1.01) resetZ(true); else zoomAt(2.5, W / 2, H / 2, true); }
  });
  show(idx, false);
  try { g.focus({ preventScroll: true }); } catch (e) {}
  return { close, show: (i) => show(i, true) };
}

// Photo input: two buttons — 📷 camera, or 🖼️ choose from Gallery / Photos library
function photoSlot(key, labelKey, required) {
  return html`<div class="pslot" data-slot="${key}" data-label="${t(labelKey)}">
    <div class="ps-prev"><span class="ic">📷</span><span class="lab">${t(labelKey)}${required ? ' *' : ''}</span></div>
    <div class="ps-btns"><label class="ps-b cam"><input type="file" accept="image/*" capture="environment" data-photo-cam="${key}" /><span>📷 ${t('takePhoto')}</span></label>
      <label class="ps-b gal-b2"><input type="file" accept="image/*" data-photo-in="${key}" /><span>🖼️ ${t('fromGallery')}</span></label></div></div>`;
}
function bindPhotoSlots(root, store, onChange) {
  const modal = modalStack.find(x => x.body === root || x.el.contains(root));
  if (modal) modal.photoStore = store;
  $$('[data-photo-in], [data-photo-cam]', root).forEach(inp => {
    inp.addEventListener('change', async () => {
      const key = inp.getAttribute('data-photo-in') || inp.getAttribute('data-photo-cam');
      const slot = inp.closest('.pslot');
      const f = inp.files && inp.files[0];
      if (!f) return;
      const prev = $('.ps-prev', slot);
      slot.classList.remove('done'); slot.classList.add('busy');
      try {
        const data = await compressImage(f, 1600, 0.8);
        store[key] = data;
        slot.classList.add('done');
        mount(prev, html`<img alt="" decoding="async" src="${data}"><span class="lab">✓ ${slot.dataset.label || ''}</span><button type="button" class="ps-x" aria-label="${L('ដករូបចេញ', 'Remove photo')}">✕</button>`);
        $('.ps-x', prev).addEventListener('click', (e) => { e.preventDefault(); delete store[key]; slot.classList.remove('done'); mount(prev, html`<span class="ic">📷</span><span class="lab">${slot.dataset.label || ''}</span>`); if (onChange) onChange(); });
        $$('.ps-b span', slot).forEach((sp, i) => { sp.textContent = (i === 0 ? '📷 ' : '🖼️ ') + (i === 0 ? t('takePhoto') : t('retake')); });
        if (onChange) onChange();
      } catch (e) { toast(e.message, 'bad'); }
      finally { slot.classList.remove('busy'); inp.value = ''; }
    });
  });
}

// ---------------------------------------------------------------------------
// Data loading & polling
//   • bootstrap is re-rendered only when the data really changed (no flicker)
//   • poll every 10 s while visible (60 s in background), plus right after
//     your own actions, when the app comes back to the foreground, and when a
//     Web Push arrives
// ---------------------------------------------------------------------------
function dataSig(r) { const c = Object.assign({}, r); delete c.serverMs; delete c.ms; delete c.cached; delete c.dataVer; return JSON.stringify(c); }
let loadPromise = null, loadAgain = false;
function loadData(quiet) {
  if (!S.token) return Promise.resolve();
  if (loadPromise) { loadAgain = true; return loadPromise; }
  loadPromise = (async () => {
    try {
      const r = await api('bootstrap', {}, { bg: !!(quiet && S.data) });
      const sig = dataSig(r);
      const changed = sig !== S.dataSig;
      S.data = r; S.dataSig = sig; S.dataVer = r.dataVer;
      S.profile = Object.assign({}, S.profile, r.profile); LS.set('profile', S.profile);
      S.lastSync = Date.now(); setClockOffset(r.serverMs);
      S.notif.pendingApprovals = r.pendingApprovals || 0;
      if (changed || S.fromSnap) { S.fromSnap = false; saveSnap(); render({ soft: true }); }
      else { updateBadges(); setSyncState(); }
      ensurePush(false);
    } catch (e) {
      if (!S.data && e.code !== 'AUTH') bootError(e.message);
      else if (!quiet && e.code !== 'AUTH') toast(e.message, 'bad');
    } finally {
      loadPromise = null;
      if (loadAgain) { loadAgain = false; setTimeout(() => loadData(true), 50); }
    }
  })();
  return loadPromise;
}
let pollTimer = null, pollBusy = false, pollQueued = false;
// v4.13: 15 → 10 s. v4.19: 9–11 s at random, so the open devices do not all ask the server at the same second
function pollDelay() { return document.visibilityState === 'visible' ? 9000 + Math.floor(Math.random() * 2000) : 60000; }
function schedulePoll(ms) { clearTimeout(pollTimer); if (S.token) pollTimer = setTimeout(pollTick, ms === undefined ? pollDelay() : ms); }
function pollNow() { if (pollBusy) { pollQueued = true; return; } schedulePoll(0); }
async function pollTick() {
  if (!S.token) return;
  pollBusy = true;
  try {
    // first poll since the app opened: fetch the whole recent list (the page was empty after a reload before)
    const boot = !S.notif.loaded;
    // v4.21: only the latest 30 (and every unread one) on the first load; older ones come when asked for ("Show older")
    const r = await api('notifications', boot ? { sinceMs: 0, limit: 30 } : { sinceMs: S.notif.lastMs || 0 }, { bg: true });
    // daily summary: v4.12 server filters it by the role switch; an older server → Admin & Manager only
    const ftr = (S.data && S.data.features) || {};
    if (Array.isArray(r.items) && !('dailySummary' in ftr ? ftr.dailySummary : isAdminMgr())) r.items = r.items.filter(n => n.type !== 'DIGEST');
    const first = !S.notif.lastMs;   // never polled on this device: nothing to announce
    const fresh = (r.items || []).filter(n => n.ms > (S.notif.lastMs || 0) && !S.notif.seen[n.id]);
    if (boot) { S.notif.items = r.items || []; S.notif.loaded = true; S.notif.more = !!r.more; }
    else if (fresh.length) {
      const all = fresh.concat(S.notif.items), cap = Math.max(120, (S.ui.ntShow || 0) + NT_STEP);
      S.notif.items = all.slice(0, cap);
      if (all.length > cap && ftr.notifPages) S.notif.more = true;   // the ones dropped here can be fetched again
    }
    (r.items || []).forEach(n => { S.notif.seen[n.id] = true; });
    const maxMs = (r.items || []).reduce((m, n) => Math.max(m, n.ms), S.notif.lastMs || 0);
    const prevMs = S.notif.lastMs;
    S.notif.lastMs = maxMs || r.serverMs; LS.set('ntLast', S.notif.lastMs);
    if (S.notif.lastMs !== prevMs && LS.get('pushOn', false)) idbSet('pushLastMs', S.notif.lastMs); // push won't repeat what was already shown here
    S.notif.unread = r.unread; S.notif.lastReadMs = r.lastReadMs;
    S.notif.readIds = {}; (r.readIds || []).forEach(id => { S.notif.readIds[id] = true; });
    S.notif.pendingApprovals = r.pendingApprovals;
    S.lastPoll = Date.now(); setClockOffset(r.serverMs);
    let needLoad = !!(r.dataVer && S.dataVer && r.dataVer !== S.dataVer);
    // approvals decided elsewhere (Telegram / another admin) disappear at once
    if (S.data && Array.isArray(S.data.approvals) && Array.isArray(r.apIds)) {
      const live = {}; r.apIds.forEach(id => { live[id] = true; });
      const gone = S.data.approvals.filter(a => !live[a.id]);
      if (gone.length) { S.data.approvals = S.data.approvals.filter(a => live[a.id]); removeApCards(gone.map(a => a.id)); needLoad = true; }
      if (r.apIds.some(id => !S.data.approvals.some(a => a.id === id))) needLoad = true;
    }
    if (!first && fresh.length) {
      // what I just did myself is not announced back to me (it is marked read at once)
      const mine = fresh.filter(isMine), others = fresh.filter(n => !isMine(n));
      if (mine.length) markMineRead(mine);
      others.slice(0, 3).forEach(n => {
        toast(n.body, n.level === 'danger' ? 'bad' : n.level === 'warning' ? 'warn' : n.level === 'success' ? 'ok' : '', n.title, () => { markOneRead(n.id); go(n.link || '#/notifications'); });
        deviceNotify(n);
      });
      if (others.length) ringBell();
      needLoad = true;
    }
    if (document.visibilityState === 'visible' && Date.now() - S.lastSync > 120000) needLoad = true;
    updateBadges();
    if ((boot || fresh.length) && !modalStack.length && ['dashboard', 'notifications'].indexOf(route().name) >= 0 && S.data) render({ soft: true });
    if (needLoad) loadData(true);
    S.online = true; setSyncState();
  } catch (e) { if (e.code === 'NETWORK') { S.online = false; setSyncState(); } }
  finally {
    pollBusy = false;
    if (pollQueued) { pollQueued = false; schedulePoll(300); } else schedulePoll();
  }
}
function startPolling() { syncPushAuth(); schedulePoll(0); }
function stopPolling() { clearTimeout(pollTimer); pollTimer = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.token) pollNow();
});
window.addEventListener('online', () => { S.online = true; setSyncState(); if (S.token) { pollNow(); loadData(true); } });
window.addEventListener('offline', () => { S.online = false; setSyncState(); });
function ringBell() {
  $$('[data-bell]').forEach(b => { b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); });
}
function markMineRead(list) {
  const ids = [];
  list.forEach(n => { if (!S.notif.readIds[n.id] && n.ms > (S.notif.lastReadMs || 0)) { S.notif.readIds[n.id] = true; S.notif.unread = Math.max(0, S.notif.unread - 1); ids.push(n.id); } });
  if (!ids.length) return;
  updateBadges();
  api('markNotificationsRead', { ids }, { bg: true }).catch(() => {});
}
function markOneRead(id) {
  if (!id || S.notif.readIds[id]) return;
  const n = (S.notif.items || []).find(x => x.id === id);
  if (n && n.ms > (S.notif.lastReadMs || 0)) { S.notif.readIds[id] = true; S.notif.unread = Math.max(0, S.notif.unread - 1); updateBadges(); }
  api('markNotificationsRead', { ids: [id] }, { bg: true }).catch(() => {});
}
function removeApCards(ids) {
  ids.forEach(id => {
    const card = document.querySelector('.ap[data-ap="' + CSS.escape(id) + '"]');
    if (!card) return;
    card.style.height = card.offsetHeight + 'px';
    card.classList.add('leaving');
    setTimeout(() => {
      card.remove();
      const list = $('#apList .list');
      if (list && !list.children.length) mount($('#apList'), emptyBox('🎉', L('គ្មានសំណើរង់ចាំ', 'No pending requests')));
    }, 420);
  });
}

// ---------------------------------------------------------------------------
// Web Push (works when the app is closed). v4.13: the message comes inside the
// push, encrypted for this device, so the phone shows it at once. With an older
// server the push is an empty wake-up and the service worker fetches the text.
// ---------------------------------------------------------------------------
function b64uToBytes(s) { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
function isIosBrowser() { return /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)); }
function pushState() {
  if (isIosBrowser() && !('PushManager' in window)) return 'ios-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!S.data || !S.data.pushKey) return 'nokey';
  if (Notification.permission === 'denied') return 'denied';
  return LS.get('pushOn', false) && Notification.permission === 'granted' ? 'on' : 'off';
}
function syncPushAuth() {
  if (S.token && S.api) return idbSet('auth', { api: S.api, token: S.token, user: (S.profile || {}).username || '', lang: LANG });
  return idbDel('auth');
}
async function pushSubscription(create) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const key = S.data.pushKey;
  if (sub && LS.get('pushKey', '') && LS.get('pushKey', '') !== key) { try { await sub.unsubscribe(); } catch (e) {} sub = null; }
  if (!sub && create) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(key) });
  return sub;
}
// v4.13: the device's push keys → the server can put the message itself in the push (encrypted for this device)
// once a day, and again after each login (v4.13: a kick-out removes the device on the server)
function pushRegTag(sub) { return sub.endpoint + '|' + todayYmd() + '|' + (S.profile || {}).username + '|k' + String(S.token || '').slice(-6); }
function pushSubData(sub) { let k = {}; try { k = (sub.toJSON && sub.toJSON().keys) || {}; } catch (e) {} return { endpoint: sub.endpoint, p256dh: k.p256dh || '', auth: k.auth || '' }; }
async function enablePush() {
  const st = pushState();
  if (st === 'ios-install') return toast(L('នៅលើ iPhone: ចុច Share → Add to Home Screen រួចបើក App ពី Home Screen ដើម្បីបើក Push', 'On iPhone: tap Share → Add to Home Screen, then open the app from the Home Screen to enable push'), 'warn');
  if (st === 'unsupported' || st === 'nokey') return toast(L('ឧបករណ៍ ឬ Server នេះមិនទាន់គាំទ្រ Push', 'Push is not available on this device or server yet'), 'warn');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { render({ soft: true }); return toast(L('ការជូនដំណឹងត្រូវបានបិទក្នុង Browser', 'Notifications are blocked in the browser settings'), 'warn'); }
  try {
    const sub = await pushSubscription(true);
    await syncPushAuth();
    await idbSet('pushLastMs', Date.now());
    await api('pushSubscribe', pushSubData(sub));
    LS.set('pushOn', true); LS.set('pushKey', S.data.pushKey); LS.set('pushReg', pushRegTag(sub));
    toast(L('បានបើក Push ✅ ការជូនដំណឹងនឹងមកដល់ ទោះបិទ App ក៏ដោយ', 'Push enabled ✅ you will be notified even when the app is closed'), 'ok');
  } catch (e) { toast(L('បើក Push មិនបាន: ', 'Could not enable push: ') + e.message, 'bad'); }
  render({ soft: true });
}
async function disablePush() {
  try {
    const sub = 'serviceWorker' in navigator ? await pushSubscription(false) : null;
    if (sub) { await api('pushUnsubscribe', { endpoint: sub.endpoint }, { bg: true }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  } catch (e) {}
  LS.set('pushOn', false); LS.del('pushReg');
  render({ soft: true });
}
// keep the subscription registered (new token after login, rotated key, once a day)
async function ensurePush() {
  try {
    if (pushState() !== 'on') return;
    await syncPushAuth();
    const sub = await pushSubscription(true);
    const tag = pushRegTag(sub);
    if (LS.get('pushReg', '') === tag) return;
    await api('pushSubscribe', pushSubData(sub), { bg: true });
    LS.set('pushReg', tag); LS.set('pushKey', S.data.pushKey);
  } catch (e) {}
}

function deviceNotify(n) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible' || LS.get('pushOn', false)) return;
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'notify', title: n.title, body: n.body, tag: n.id, link: n.link });
    } else { new Notification(n.title, { body: n.body, icon: 'icons/icon-192.png', tag: n.id }); }
  } catch (e) {}
}
async function enableDeviceNotifications() {
  if (pushState() !== 'unsupported' && pushState() !== 'nokey') return enablePush();
  if (!('Notification' in window)) { toast(L('ឧបករណ៍នេះមិនគាំទ្រការជូនដំណឹង', 'This device does not support notifications'), 'warn'); return; }
  const p = await Notification.requestPermission();
  toast(p === 'granted' ? L('បានបើកការជូនដំណឹង ✅', 'Notifications enabled ✅') : L('ការជូនដំណឹងត្រូវបានបិទក្នុង Browser', 'Notifications are blocked in the browser settings'), p === 'granted' ? 'ok' : 'warn');
  render({ soft: true });
}
// ---------------------------------------------------------------------------
// Live clock (Phnom Penh time, corrected if the device clock is wrong) — the
// old topbar showed the *last sync* time, which looked like a slow clock
// ---------------------------------------------------------------------------
function setClockOffset(serverMs) {
  if (!serverMs) return;
  const off = serverMs - Date.now();
  S.clockOff = Math.abs(off) > 30000 ? off : 0;   // ignore network delay; fix only a wrong device clock
}
function nowMs() { return Date.now() + (S.clockOff || 0); }
let CLK_FMT = null;
function clockParts(ms) {
  try {
    if (!CLK_FMT) CLK_FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    const p = {}; CLK_FMT.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    return { hm: (p.hour === '24' ? '00' : p.hour) + ':' + p.minute, s: p.second };
  } catch (e) { const d = new Date(ms); return { hm: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), s: String(d.getSeconds()).padStart(2, '0') }; }
}
function syncTitle() {
  const last = Math.max(S.lastSync || 0, S.lastPoll || 0);
  if (!S.online) return t('offline');
  if (!last) return t('loading');
  const c = clockParts(last + (S.clockOff || 0));
  return L('ធ្វើបច្ចុប្បន្នភាពចុងក្រោយ ', 'Last updated ') + c.hm + ':' + c.s + ' (' + timeAgo(last) + ')';
}
function setSyncState() {
  const el = $('#syncState');
  if (el) {
    const c = clockParts(nowMs());
    mount(el, html`<span class="dotlive ${S.online ? '' : 'off'}"></span><span class="clk" id="clock"><b class="clk-hm">${c.hm}</b><span class="clk-s">:${c.s}</span></span>`);
    el.title = syncTitle();
  }
  const ob = $('#offlineBar'); if (ob) ob.classList.toggle('hidden', S.online);
}
let clockTick = 0;
function tickClock() {
  if (document.visibilityState === 'hidden') return;
  const box = document.getElementById('clock');
  if (box) {
    const c = clockParts(nowMs());
    const hm = box.firstChild, s = box.lastChild;
    if (hm && hm.textContent !== c.hm) hm.textContent = c.hm;
    if (s) s.textContent = ':' + c.s;
  }
  if (++clockTick % 20 === 0) {
    const st = $('#syncState'); if (st) st.title = syncTitle();
    $$('[data-ago]').forEach(x => { const v = timeAgo(Number(x.dataset.ago)); if (x.textContent !== v) x.textContent = v; });
  }
}
setInterval(tickClock, 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { clockTick = 19; tickClock(); } });
function updateBadges() {
  $$('[data-badge="notif"]').forEach(el => { el.textContent = S.notif.unread > 99 ? '99+' : S.notif.unread; el.classList.toggle('hidden', !S.notif.unread); });
  $$('[data-badge="ap"]').forEach(el => { el.textContent = S.notif.pendingApprovals; el.classList.toggle('hidden', !S.notif.pendingApprovals); });
  document.title = (S.notif.pendingApprovals && can('inAppTgApprove') ? `(${S.notif.pendingApprovals}) ` : '') + 'GO/7 Bank v4';
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, arg] = h.split('/');
  return { name: name || 'dashboard', arg: arg ? decodeURIComponent(arg) : '' };
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
window.addEventListener('hashchange', () => { closeAllModals(); render(); window.scrollTo(0, 0); });
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'navigate' && d.link) go(d.link);
  if (d.type === 'poll') pollNow();
});

function navItems() {
  const d = S.data;
  if (!d) return [];
  const items = [];
  items.push({ id: 'dashboard', ic: '🏠', label: t('dashboard') });
  if (canAny(['bankProcessing', 'viewBanksReport', 'viewOperating']) || d.banks.length) items.push({ id: 'banks', ic: '🏦', label: t('banks') });
  if (can('inAppTgApprove')) items.push({ id: 'approvals', ic: '✅', label: t('approvals'), badge: 'ap' });
  if (canAny(['counterRec', 'counterRet', 'viewCounterHistory'])) items.push({ id: 'counter', ic: '🏢', label: t('counter') });
  if (canAny(['phoneInv', 'phoneInvAdd', 'phoneInvManage', 'invReturnAgent', 'invToStaff', 'invOffset', 'invDamaged'])) items.push({ id: 'stock', ic: '📱', label: t('stock') });
  if (can('viewRoster')) items.push({ id: 'roster', ic: '📅', label: t('roster') });
  if (canAny(['viewDetailReport', 'exportBank', 'exportPhone', 'exportRoster', 'viewBanksReport'])) items.push({ id: 'reports', ic: '📊', label: t('reports') });
  if (canAny(['viewBanksReport', 'viewDetailReport']) && canOpt('viewCharts')) items.push({ id: 'charts', ic: '📈', label: t('charts') });
  items.push({ id: 'notifications', ic: '🔔', label: t('notifications'), badge: 'notif' });
  if (can('myLogs')) items.push({ id: 'mylogs', ic: '📜', label: t('myLogs') });
  if (can('auditLogs')) items.push({ id: 'logs', ic: '🛡️', label: t('logs') });
  items.push({ id: 'settings', ic: '⚙️', label: t('settings') });
  return items;
}

// ---------------------------------------------------------------------------
// Render root
// ---------------------------------------------------------------------------
let viewEnterTimer = 0;
let lastRouteKey = '';
function render(opts) {
  const o = opts || {};
  const app = $('#app');
  if (!S.api) return renderApiSetup(app);
  if (!S.token) return renderLogin(app);
  if (S.profile && S.profile.mustChange) return renderMustChange(app);
  if (!S.data) {
    const snap = loadSnap();
    if (snap) { S.data = snap.d; S.dataVer = snap.d.dataVer; S.fromSnap = true; renderShell(app, o); loadData(true); return; }
    renderBoot(app);
    loadData(); return;
  }
  if (!o.soft) { closeMore(); resetZoom(); }
  // keep scroll position, focused field and caret on background refreshes
  const ae = document.activeElement;
  const keep = o.soft && ae && ae.id && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd, v: ae.value } : null;
  const y = window.scrollY;
  renderShell(app, o);
  if (o.soft) {
    window.scrollTo(0, y);
    if (keep) { const n = document.getElementById(keep.id); if (n) { if (n.value !== keep.v && 'value' in n) n.value = keep.v; n.focus(); try { n.setSelectionRange(keep.s, keep.e); } catch (e) {} } }
  }
}

// ---------------------------------------------------------------------------
// Boot / waiting screen (first load of a session — later loads are instant)
// ---------------------------------------------------------------------------
const BOOT_STEPS = [['🔐', 'ផ្ទៀងផ្ទាត់គណនី', 'Checking your account'], ['🏦', 'ផ្ទុកទិន្នន័យធនាគារ និងទូរស័ព្ទ', 'Loading banks and phones'], ['🔔', 'ពិនិត្យសំណើ និងការជូនដំណឹង', 'Checking requests and alerts'], ['✨', 'រៀបចំផ្ទាំងសង្ខេប', 'Preparing your dashboard']];
const BOOT_TIPS = [
  ['ចុច 🔔 ដើម្បីមើលការជូនដំណឹងទាំងអស់', 'Tap 🔔 to see all notifications'],
  ['បើក Push ក្នុង ⚙️ ការកំណត់ ដើម្បីទទួលដំណឹង ទោះបិទ App', 'Turn on push in ⚙️ Settings to get alerts even when the app is closed'],
  ['📜 My Logs បង្ហាញអ្វីដែលអ្នកបានធ្វើ — មានតែអ្នកទេដែលឃើញ', '📜 My Logs shows what you did — only you can see it'],
  ['📅 Roster: ចុចលើធនាគារ ដើម្បីមើលព័ត៌មានភ្លាមៗ', '📅 Roster: tap a bank to see its details at once'],
  ['📈 ក្រាប & ស្ថិតិ បង្ហាញនិន្នាការ Start / Stop និងបំណុល', '📈 Charts show start/stop trends and debt'],
  ['🔑 ប្រើ Password យ៉ាងហោច 8 តួ មានអក្សរ និងលេខ', '🔑 Use a password of 8+ characters with letters and numbers']
];
let bootTimer = null;
// v4.11: glass card, progress ring around the logo, steps joined by a line
const BOOT_PCT = [14, 42, 68, 88];
function ringSvg(cls, r) {
  const c = (2 * Math.PI * r).toFixed(1);
  return html`<svg class="${cls}" viewBox="0 0 ${2 * r + 12} ${2 * r + 12}" aria-hidden="true" style="--c:${c}"><circle class="rg-t" cx="${r + 6}" cy="${r + 6}" r="${r}"></circle><circle class="rg-f" cx="${r + 6}" cy="${r + 6}" r="${r}"></circle></svg>`;
}
function setRing(el, pct) { const f = el && el.querySelector('.rg-f'); if (!f) return; const c = parseFloat(el.style.getPropertyValue('--c')) || 0; f.style.strokeDashoffset = String(c * (1 - pct / 100)); }
// v4.14: the % counts up smoothly, one by one, on every screen frame, toward where the work is now
// (never jumps 14 → 42 → 68, never goes back). paint(v) draws the number and the ring.
function smoothPct(paint) {
  let shown = 0, target = 0, raf = 0, last = 0, off = false;
  const frame = (ts) => {
    raf = 0; if (off) return;
    const dt = last ? Math.min(64, ts - last) : 16; last = ts;
    const gap = target - shown;
    if (gap > 0.01) { shown = Math.min(target, shown + Math.min(dt / 16, Math.max(dt * 0.004, gap * dt / 300))); paint(shown); }
    if (target - shown > 0.01) raf = requestAnimationFrame(frame); else last = 0;
  };
  return {
    to(v) { if (off) return; target = Math.max(target, Math.min(100, v)); if (!raf && target - shown > 0.01) raf = requestAnimationFrame(frame); },
    now() { return shown; },
    stop() { off = true; if (raf) cancelAnimationFrame(raf); raf = 0; }
  };
}
// boot: fast at first, then slower; never 100% before the data is here
function bootTarget(sec) { return Math.min(97, 92 * (1 - Math.exp(-sec / 2.2)) + Math.min(5, sec * 0.25)); }
let bootSp = null;
function renderBoot(app) {
  const p = S.profile || {};
  mount(app, html`<div class="boot" role="status" aria-live="polite"><div class="boot-bg" aria-hidden="true"><i></i><i></i><i></i></div><div class="boot-card">
    <div class="boot-logo">${ringSvg('boot-arc', 58)}<span class="boot-halo"></span><img src="icons/logo.svg" alt="" width="64" height="64"></div>
    <div class="boot-title">GO/7 Bank <span class="boot-ver">v${APP_VERSION}</span></div>
    <div class="boot-sub">${p.username ? L('សួស្តី ', 'Hello ') + (p.staffName || p.username) + ' 👋' : L('សូមរង់ចាំបន្តិច…', 'One moment…')}</div>
    <div class="boot-now"><b id="bootPct">0%</b><span id="bootNow">${L('ជំហាន 1 / ' + BOOT_STEPS.length, 'Step 1 of ' + BOOT_STEPS.length)}</span></div>
    <ol class="boot-steps">${BOOT_STEPS.map((s, i) => html`<li data-step="${i}" class="${i === 0 ? 'on' : ''}"><span class="bs-st"></span><span class="bs-ic">${s[0]}</span><span class="bs-l">${L(s[1], s[2])}</span></li>`)}</ol>
    <div class="boot-tip" id="bootTip"><span class="bt-ic">💡</span><span id="bootTipT">${L(BOOT_TIPS[0][0], BOOT_TIPS[0][1])}</span></div>
    <div class="boot-err hidden" id="bootErr"></div></div></div>`);
  const t0 = Date.now();
  let tip = 0, last = -1;
  const arc = $('.boot-arc', app), pc = $('#bootPct', app);
  if (bootSp) bootSp.stop();
  // v4.14: number + ring move together, frame by frame; the steps follow the number
  const sp = bootSp = smoothPct((v) => {
    if (!arc.isConnected) { sp.stop(); return; }
    setRing(arc, v);
    pc.textContent = Math.floor(v) + '%';
    const step = v < BOOT_PCT[1] - 22 ? 0 : v < BOOT_PCT[2] - 20 ? 1 : v < BOOT_PCT[3] - 14 ? 2 : 3;
    if (step !== last) {
      last = step;
      $$('.boot-steps li', app).forEach((li, i) => { li.classList.toggle('done', i < step); li.classList.toggle('on', i === step); });
      const now = $('#bootNow', app); if (now) now.textContent = L('ជំហាន ' + (step + 1) + ' / ' + BOOT_STEPS.length, 'Step ' + (step + 1) + ' of ' + BOOT_STEPS.length);
    }
  });
  clearInterval(bootTimer);
  bootTimer = setInterval(() => {
    const root = $('.boot');
    if (!root) { clearInterval(bootTimer); sp.stop(); return; }
    if (root.classList.contains('failed')) return;
    const sec = (Date.now() - t0) / 1000;
    sp.to(bootTarget(sec));
    if (Math.floor(sec / 3.5) !== tip) {
      tip = Math.floor(sec / 3.5);
      const tp = $('#bootTip'), tt = $('#bootTipT'); const x = BOOT_TIPS[tip % BOOT_TIPS.length];
      if (tp && tt) { tp.classList.remove('swap'); void tp.offsetWidth; tp.classList.add('swap'); tt.textContent = L(x[0], x[1]); }
    }
    if (sec > 14) { const sub = $('.boot-sub', root); if (sub && !sub.dataset.slow) { sub.dataset.slow = '1'; sub.textContent = L('⏳ ចំណាយពេលយូរជាងធម្មតាបន្តិច… សូមរង់ចាំ', '⏳ Taking a little longer than usual… please wait'); } }
  }, 120);
  sp.to(bootTarget(0.25));
}
function bootError(text) {
  const root = $('.boot'); if (!root) return toast(text, 'bad');
  root.classList.add('failed');
  const box = $('#bootErr');
  mount(box, html`<div class="b">⚠️ ${text}</div><div class="row wrap" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn" data-act="bootRetry">🔄 ${L('ព្យាយាមម្តងទៀត', 'Try again')}</button><button class="btn ghost" data-act="logout">⎋ ${t('logout')}</button></div>`);
  box.classList.remove('hidden');
}

function langThemeTools() {
  // type="button": inside the login form, Enter must submit the form, not switch the theme
  return html`<button type="button" class="chip" data-act="toggleTheme" aria-label="${t('theme')}">${document.documentElement.dataset.theme === 'dark' ? '☀️ Light' : '🌙 Dark'}</button>`;
}

function renderApiSetup(app) {
  mount(app, html`<div class="auth"><div class="auth-hero">${heroBlock()}</div><div class="auth-main"><div class="auth-card">
    <div class="auth-tools">${langThemeTools()}</div>
    <div class="auth-logo"><img src="icons/logo.svg" alt=""><div><div class="t">${t('apiSetup')}</div><div class="small muted">v${APP_VERSION}</div></div></div>
    <div class="field"><label class="req" for="apiUrl">${t('apiUrl')}</label><input class="input mono" id="apiUrl" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url" autocomplete="off"><div class="hint">${t('apiHint')}</div></div>
    <button class="btn block lg" data-act="saveApi">${t('save')}</button></div></div></div>`);
}
function heroBlock() {
  return html`<div class="row"><img src="icons/logo.svg" alt="" width="44" height="44"><b style="font-size:18px">GO/7 Bank</b><span class="badge" style="background:rgba(255,255,255,.12);color:#fde68a">v4</span></div>
    <div style="position:relative;z-index:1"><h1>${L('គ្រប់គ្រងធនាគារ ទូរស័ព្ទ និង Counter ក្នុងកន្លែងតែមួយ', 'Banks, phones and counter in one place')}</h1>
    <p>${L('ដំណើរការដូចប្រព័ន្ធចាស់ ១០០% ប៉ុន្តែលឿនជាង មានសុវត្ថិភាពជាង និងមានការជូនដំណឹងភ្លាមៗ', 'The same flow as before — faster, safer, with instant notifications')}</p>
    <div class="auth-feats">
      <div class="auth-feat"><div>🔐</div><div><b>${L('សុវត្ថិភាពខ្ពស់', 'Secure by design')}</b><span>${L('Password ត្រូវបាន hash, session ១ ឧបករណ៍, រូបថតឯកជន', 'Hashed passwords, one device per session, private photos')}</span></div></div>
      <div class="auth-feat"><div>⚡</div><div><b>${L('Approve ពី App ឬ Telegram', 'Approve in the app or Telegram')}</b><span>${L('តែអ្នកមានសិទ្ធិប៉ុណ្ណោះដែលចុចបាន', 'Only authorised people can decide')}</span></div></div>
      <div class="auth-feat"><div>🔔</div><div><b>${L('ការជូនដំណឹងថ្មី', 'New notifications')}</b><span>${L('សំណើថ្មី រំលឹក និងសង្ខេបប្រចាំថ្ងៃ', 'New requests, reminders and a daily summary')}</span></div></div>
    </div></div><div class="small" style="color:#94a3b8;position:relative;z-index:1">© GO/7 • v${APP_VERSION}</div>`;
}
// v4.22: the random key this device got at its first sign-in ("known device"). It is not a password: it only tells the
// server that this account signed in here before. It stays after Log out.
function devKeyOf(user) { return (LS.get('dev', {}) || {})[String(user || '').trim().toUpperCase()] || ''; }
function devKeySave(user, key) {
  if (!user || !/^[a-f0-9]{64}$/.test(String(key || ''))) return;
  const all = LS.get('dev', {}) || {}; all[String(user).toUpperCase()] = key; LS.set('dev', all);
}
function renderLogin(app) {
  mount(app, html`<div class="auth"><div class="auth-hero">${heroBlock()}</div><div class="auth-main"><form class="auth-card" id="loginForm" autocomplete="on">
    <div class="auth-tools">${langThemeTools()}</div>
    <div class="auth-logo"><img src="icons/logo.svg" alt=""><div><div class="t">${t('login')}</div><div class="small muted">${t('loginHint')}</div></div></div>
    <div class="field"><label class="req" for="lgUser">${t('username')}</label><input class="input upper" id="lgUser" autocomplete="username" autocapitalize="characters" value="${(S.profile && S.profile.username) || ''}"></div>
    ${pwdField('lgPass', t('password'), { caps: true })}
    <div id="lgErr" class="err" role="alert"></div>
    <button class="btn block lg" type="submit" id="lgBtn">${t('login')} →</button>
    <div class="row between" style="margin-top:16px"><span class="xs muted mono">v${APP_VERSION}</span>${window.GO7_V4_API ? html`<span class="xs muted">🔒 ${L('ការតភ្ជាប់មានសុវត្ថិភាព', 'Secure connection')}</span>` : html`<button type="button" class="chip" data-act="resetApi">⚙️ ${L('ការតភ្ជាប់', 'Connection')}</button>`}</div>
  </form></div></div>`);
  const f = $('#loginForm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#lgBtn'); busy(btn, true); $('#lgErr').textContent = '';
    try {
      const r = await api('login', { username: val('lgUser'), password: $('#lgPass').value, device: devKeyOf(val('lgUser')) });
      devKeySave((r.profile || {}).username, r.deviceKey);
      S.token = r.token; LS.set('token', r.token);
      S.profile = Object.assign({}, r.profile, { mustChange: !!r.mustChangePassword, mustChangeReason: r.mustChangeReason || '' }); LS.set('profile', S.profile);
      S.notif.lastMs = 0; S.notif.loaded = false; S.notif.more = false; S.notif.items = []; S.notif.seen = {}; S.notif.readIds = {}; S.data = null; S.dataSig = ''; LS.del('pushReg');
      resetUiCaches();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // closes the phone keyboard
      resetZoom();
      render();
      if (!r.mustChangePassword) startPolling();
      if (r.passwordWeak && !r.mustChangePassword) setTimeout(() => toast(L('Password របស់អ្នកខ្សោយ — សូមប្តូរក្នុង ⚙️ ការកំណត់', 'Your password is weak — please change it in ⚙️ Settings'), 'warn'), 1200);
    } catch (err) { $('#lgErr').textContent = err.message; } finally { busy(btn, false); }
  });
  setTimeout(() => { const u = $('#lgUser'); (u && u.value ? $('#lgPass') : u).focus(); }, 50);
}
function renderMustChange(app) {
  mount(app, html`<div class="auth"><div class="auth-hero">${heroBlock()}</div><div class="auth-main"><form class="auth-card" id="mcForm">
    <div class="auth-tools">${langThemeTools()}</div>
    <div class="auth-logo"><img src="icons/logo.svg" alt=""><div><div class="t">${t('changePwd')}</div><div class="small muted">${S.profile.username}</div></div></div>
    <div class="banner warn">${S.profile.mustChangeReason === 'WEAK' ? html`🔐 <b>${L('ដើម្បីសុវត្ថិភាព', 'For your security')}</b> — ${L('Password បច្ចុប្បន្នរបស់អ្នកខ្សោយពេក (ងាយទាយ)។ សូមកំណត់ Password ថ្មីដែលខ្លាំង មុនបន្តប្រើ។ Password ថ្មីនេះប្រើបានទាំងប្រព័ន្ធចាស់ផងដែរ។', 'Your current password is too weak (easy to guess). Please set a strong new one to continue. The new password also works in the old system.')}` : t('mustChange')}</div>
    ${pwdField('mcOld', t('oldPwd'))}${pwdField('mcNew', t('newPwd'), { ac: 'new-password', meter: true, user: S.profile.username })}${pwdField('mcNew2', t('confirmPwd'), { ac: 'new-password' })}
    <div id="mcErr" class="err"></div>
    <button class="btn block lg" type="submit" id="mcBtn">${t('save')}</button>
    <button class="btn block ghost" type="button" data-act="logout" style="margin-top:10px">${t('logout')}</button></form></div></div>`);
  $('#mcForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#mcBtn'); busy(btn, true);
    try {
      const p = pwdProblem($('#mcNew').value, S.profile.username);
      if (p) throw new Error(p);
      if ($('#mcNew').value !== $('#mcNew2').value) throw new Error(L('Password ថ្មី និងការបញ្ជាក់ មិនដូចគ្នា', 'The new passwords do not match'));
      const r = await api('changePassword', { oldPassword: $('#mcOld').value, newPassword: $('#mcNew').value, confirmPassword: $('#mcNew2').value });
      if (r.token) { S.token = r.token; LS.set('token', r.token); }
      devKeySave(S.profile.username, r.deviceKey);
      S.profile.mustChange = false; S.profile.mustChangeReason = ''; LS.set('profile', S.profile);
      toast(msg(r.message), 'ok');
      render(); startPolling();
    } catch (err) { $('#mcErr').textContent = err.message; } finally { busy(btn, false); }
  });
}

function renderShell(app, opts) {
  const r = route();
  const items = navItems();
  const allowed = items.map(i => i.id).concat(['bank']);
  const name = allowed.indexOf(r.name) >= 0 ? r.name : 'dashboard';
  const cur = items.find(i => i.id === name) || { label: name === 'bank' ? t('banks') : t(name) };
  const mobileMain = mobileMainItems(items);
  const mIdx = mobileMain.findIndex(i => i.id === name || (name === 'bank' && i.id === 'banks'));
  const bnIdx = mIdx >= 0 ? mIdx : mobileMain.length;   // a page from "More" lights up More
  const p = S.profile || {};
  mount(app, html`<div class="shell">
    <aside class="sidebar">
      <div class="sb-brand"><img src="icons/logo.svg" alt=""><div><div class="t">GO/7 Bank</div><div class="v">v${APP_VERSION}</div></div></div>
      ${items.map(i => html`<button class="nav-a ${name === i.id || (name === 'bank' && i.id === 'banks') ? 'on' : ''}" data-go="#/${i.id}"><span class="ic">${i.ic}</span>${i.label}${i.badge ? html`<span class="badge n hidden" data-badge="${i.badge}"></span>` : ''}</button>`)}
      <div class="sb-foot"><div class="sb-user"><div class="avatar">${initials(p.username)}</div><div class="grow"><div class="b ellipsis" style="color:#fff">${p.username}</div><div class="xs" style="color:#94a3b8">${p.role}${p.staffName ? ' • ' + p.staffName : ''}</div></div>
      <button class="icon-btn" style="background:transparent;border-color:rgba(255,255,255,.15);color:#cbd5e1" data-act="logout" title="${t('logout')}">⎋</button></div></div>
    </aside>
    <div class="main">
      <div id="offlineBar" class="offline-bar ${S.online ? 'hidden' : ''}">${t('offline')}</div>
      <header class="topbar">
        <img class="hide-d" src="icons/logo.svg" alt="" width="30" height="30">
        <h2 class="grow ellipsis">${cur.label}</h2>
        <span class="sync" id="syncState"></span>
        <button type="button" class="upd-pill ${UPD.v ? '' : 'hidden'}" data-act="doUpdate" title="${L('មាន Version ថ្មី', 'New version ready')}"><span class="up-dot" aria-hidden="true"></span>⬆️<span class="up-t"> Update</span></button>
        <button class="icon-btn" data-act="refresh" title="${t('refresh')}">⟳</button>
        <button class="icon-btn" data-bell data-go="#/notifications" title="${t('notifications')}">🔔<span class="badge n hidden" data-badge="notif"></span></button>
        <button class="icon-btn hide-m" data-act="toggleTheme" title="${t('theme')}">${document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙'}</button>
      </header>
      <main class="content" id="view"></main>
    </div>
    <nav class="bottomnav" style="--n:${mobileMain.length + 1};--i:${bnIdx}" aria-label="${L('ម៉ឺនុយ', 'Menu')}">
      <span class="bn-ind" aria-hidden="true"><i></i></span>
      ${mobileMain.map(i => html`<button class="bn ${name === i.id || (name === 'bank' && i.id === 'banks') ? 'on' : ''} ${NAV_POP === '#/' + i.id ? 'pop' : ''}" data-go="#/${i.id}" ${name === i.id || (name === 'bank' && i.id === 'banks') ? raw('aria-current="page"') : ''}><span class="ic">${i.ic}</span><span class="bn-l">${bnLabel(i)}</span>${i.badge ? html`<span class="badge n hidden" data-badge="${i.badge}"></span>` : ''}</button>`)}
      <button class="bn ${bnIdx === mobileMain.length ? 'on' : ''} ${$('#moreSheet') ? 'open' : ''}" data-act="moreMenu" aria-expanded="${$('#moreSheet') ? 'true' : 'false'}"><span class="ic">${$('#moreSheet') ? '✕' : '☰'}</span><span class="bn-l">${t('more')}</span><span class="badge n hidden" data-badge="notif"></span></button>
    </nav>
  </div>`);
  NAV_POP = '';
  bnSlide(bnIdx);
  const view = $('#view');
  const routeKey = name + '/' + (r.arg || '');
  if (routeKey !== lastRouteKey && !(opts && opts.soft)) {
    // v4.12: on phones / tablets the new page slides in from the side it comes from (menu order), else it rises in
    const dir = window.innerWidth > 960 ? 0 : NAV_DIR !== null ? NAV_DIR : navDir(lastRouteKey, routeKey);
    view.classList.add(dir > 0 ? 'view-in-r' : dir < 0 ? 'view-in-l' : 'view-enter');
    // drop the entry animation once it has played, so filter/tab redraws inside the page do not flash
    clearTimeout(viewEnterTimer); viewEnterTimer = setTimeout(() => view.classList.remove('view-enter', 'view-in-r', 'view-in-l'), 700);
  }
  NAV_DIR = null;
  if (lastRouteKey.split('/')[0] === 'notifications' && name !== 'notifications') ntLeave();
  lastRouteKey = routeKey;
  const views = { dashboard: viewDashboard, banks: viewBanks, bank: viewBank, approvals: viewApprovals, counter: viewCounter, stock: viewStock, roster: viewRoster, reports: viewReports, charts: viewCharts, notifications: viewNotifications, settings: viewSettings, logs: viewLogs, mylogs: viewLogs };
  try { (views[name] || viewDashboard)(view, r.arg); } catch (e) { console.error(e); mount(view, html`<div class="banner bad">${e.message}</div>`); }
  hydratePhotos(view);
  updateBadges();
  setSyncState();
}

let NAV_POP = '';
let NAV_DIR = null;   // v4.12: set by a swipe (1 = next page, -1 = previous) so the new page slides in from that side
// ---- v4.12: bottom bar — short labels, and the pill behind the icon slides from the old tab to the new one ----
const BN_SHORT = { dashboard: ['ដើម', 'Home'], stock: ['ស្តុក', 'Stock'] };
function bnLabel(i) { const s = BN_SHORT[i.id]; return s ? L(s[0], s[1]) : i.label; }
let BN_LAST = -1;
function bnSlide(idx) {
  const ind = $('.bn-ind');
  if (ind && BN_LAST >= 0 && BN_LAST !== idx && ind.animate && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    try { ind.animate([{ transform: `translateX(${(BN_LAST - idx) * 100}%)` }, { transform: 'translateX(0)' }], { duration: 340, easing: 'cubic-bezier(.3, 1.25, .45, 1)' }); } catch (e) {}
  }
  BN_LAST = idx;
}
// ---- v4.12: page order (the menu order) → which side a page comes from, and where a swipe goes ----
function routePos(key) {
  const parts = String(key || '').split('/'), name = parts[0], arg = parts[1] || '';
  const order = navItems().map(i => i.id);
  if (name === 'bank') return { i: order.indexOf('banks'), sub: 1 };
  if (name === 'settings') { const tabs = settingsTabs().map(x => x.id); return { i: order.indexOf('settings'), sub: Math.max(0, tabs.indexOf(arg)) }; }
  return { i: order.indexOf(name), sub: 0 };
}
function navDir(fromKey, toKey) {
  if (!fromKey || fromKey === toKey) return 0;
  const a = routePos(fromKey), b = routePos(toKey);
  if (a.i < 0 || b.i < 0) return 0;
  if (a.i !== b.i) return b.i > a.i ? 1 : -1;
  return b.sub === a.sub ? 0 : (b.sub > a.sub ? 1 : -1);
}
// the page before / after this one: { hash, ic, label } or { back: true } on a bank page
function swipeTargets() {
  const r = route(), items = navItems(), order = items.map(i => i.id);
  const name = r.name === 'bank' || order.indexOf(r.name) >= 0 ? r.name : 'dashboard';
  const item = id => { const it = items.find(x => x.id === id); return it ? { hash: '#/' + id, ic: it.ic, label: it.id === 'dashboard' ? t('dashboard') : it.label } : null; };
  if (name === 'bank') return { prev: { back: true, ic: '↩️', label: L('ត្រឡប់ក្រោយ', 'Back') }, next: null };
  const i = order.indexOf(name);
  if (name === 'settings') {
    const tabs = settingsTabs(), j = Math.max(0, tabs.findIndex(x => x.id === r.arg));
    const tab = x => ({ hash: '#/settings/' + x.id, ic: x.ic, label: x.label });
    return { prev: j > 0 ? tab(tabs[j - 1]) : (i > 0 ? item(order[i - 1]) : null), next: j < tabs.length - 1 ? tab(tabs[j + 1]) : null };
  }
  return { prev: i > 0 ? item(order[i - 1]) : null, next: i < order.length - 1 ? item(order[i + 1]) : null };
}
function mobileMainItems(items) { return items.filter(i => ['dashboard', 'banks', 'approvals', 'counter', 'stock'].indexOf(i.id) >= 0).slice(0, 4); }
// "More" on phones: a sheet that sits ABOVE the bottom bar (the bar stays visible);
// tapping More again, the dark area, ✕, Esc or any page closes it.
function moreMenu() {
  if ($('#moreSheet')) return closeMore();
  const items = navItems();
  const main = mobileMainItems(items).map(i => i.id);
  const rest = items.filter(i => main.indexOf(i.id) < 0);
  const cur = route().name;
  const p = S.profile || {};
  const wrap = document.createElement('div');
  wrap.id = 'moreSheet';
  wrap.innerHTML = rv(html`<div class="ms-back" data-act="closeMore"></div>
    <div class="ms-panel" role="dialog" aria-modal="false" aria-label="${t('more')}">
      <div class="ms-head"><div class="avatar">${initials(p.username)}</div><div class="grow"><div class="b ellipsis">${p.staffName || p.username}</div><div class="xs muted">${p.username} • ${p.role} • v${APP_VERSION}</div></div>
        <button type="button" class="icon-btn" data-act="closeMore" aria-label="${t('close')}">✕</button></div>
      <div class="ms-grid">${rest.map(i => html`<button type="button" class="ms-it ${cur === i.id ? 'on' : ''}" data-go="#/${i.id}"><span class="ic">${i.ic}</span><span class="lb">${i.label}</span>${i.badge ? html`<span class="badge n hidden" data-badge="${i.badge}"></span>` : ''}</button>`)}</div>
      <div class="ms-foot">${(() => { const dk = document.documentElement.dataset.theme === 'dark'; return html`<button type="button" class="ms-btn" data-act="toggleTheme" aria-label="${t('theme')}"><span class="ic">${dk ? '☀️' : '🌙'}</span><span>${dk ? 'Light' : 'Dark'}</span></button>`; })()}<button type="button" class="ms-btn out" data-act="logout"><span class="ic">⎋</span><span>${t('logout')}</span></button></div>
    </div>`);
  document.body.appendChild(wrap);
  const bn = $('.bottomnav [data-act="moreMenu"]');
  if (bn) { bn.classList.add('open'); bn.setAttribute('aria-expanded', 'true'); const ic = $('.ic', bn); if (ic) ic.textContent = '✕'; }
  updateBadges();
}
function closeMore() {
  const sh = $('#moreSheet'); if (!sh) return;
  sh.remove();
  const bn = $('.bottomnav [data-act="moreMenu"]');
  if (bn) { bn.classList.remove('open'); bn.setAttribute('aria-expanded', 'false'); const ic = $('.ic', bn); if (ic) ic.textContent = '☰'; }
}
// iPhone keeps a zoom that a text field caused; snap back to 100% when the page changes
function resetZoom() {
  const vv = window.visualViewport;
  if (!vv || vv.scale <= 1.01) return;
  const m = document.querySelector('meta[name="viewport"]'); if (!m) return;
  const c = m.getAttribute('content');
  m.setAttribute('content', c + ', user-scalable=no');
  setTimeout(() => m.setAttribute('content', c), 250);
}

// ---------------------------------------------------------------------------
// Shared view helpers
// ---------------------------------------------------------------------------
const ACTIONS = {}; // data-act handlers: ACTIONS[name](el, event)
function isAdminMgr() { const r = String((S.profile || {}).role || '').toLowerCase(); return r === 'admin' || r === 'manager'; }
function isCounterRole() { return /counter/i.test((S.profile || {}).role || ''); }
function bankLogo(b) { return bankIcon(b.bankType, 'logo'); }
function emptyBox(ic, text) { return html`<div class="empty"><div class="ic">${ic}</div><div>${text || t('noData')}</div></div>`; }
function daysNum(b) { return b.totalDaysNum ? b.totalDaysNum + L(' ថ្ងៃ', ' d') : ''; }
function fmtDate(s) { return !s || s === '-' ? '-' : s; }
function bankByRec(rec) { return (S.data.banks || []).find(b => b.recordId === rec); }
function phoneById(id) { return (S.data.phones || []).find(p => p.phoneId === id); }
function agentVisible() { return canCol('agent'); }
function matchQ(q, parts) { if (!q) return true; const s = parts.join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).every(w => s.indexOf(w) >= 0); }

// Operating cards — same 7 rules as v3.6.91 (doesRowMatchOpCard)
const OP_DEFS = [
  { key: 'START_USE', perm: 'opCardStartUse', ic: '▶️', tone: 'tone-ok', km: 'រង់ចាំ Start Use', en: 'Ready to start' },
  { key: 'STOP_USE', perm: 'opCardStopUse', ic: '🛑', tone: 'tone-bad', km: 'កំពុងប្រើ (Stop បាន)', en: 'In use (can stop)' },
  { key: 'REUSE', perm: 'opCardReuse', ic: '🔄', tone: 'tone-violet', km: 'អាច Reuse', en: 'Can reuse' },
  { key: 'PAYBACK', perm: 'opCardPayback', ic: '💰', tone: 'tone-warn', km: 'មានបំណុល (Payback)', en: 'Has debt (payback)' },
  { key: 'WAITING_APPROVAL', perm: 'opCardWaiting', ic: '⏳', tone: 'tone-warn', km: 'រង់ចាំ Approve', en: 'Waiting approval' },
  { key: 'PENDING_COUNTER_REC', perm: 'opCardPendingCounter', ic: '📥', tone: 'tone-info', km: 'រង់ចាំ Counter ទទួល', en: 'Pending counter receive' },
  { key: 'RETURNED_TO_AGENT', perm: 'opCardReturnedAgent', ic: '📤', tone: 'tone-violet', km: 'ប្រគល់ឱ្យ Agent', en: 'Return to agent' }
];
function opVisible(key) { const d = OP_DEFS.find(x => x.key === key); return !!d && can('viewOperating') && can(d.perm); }
function waitingAllowed(b) {
  const add = can('addBank'), st = can('startUse'), re = can('reuse'), pb = can('payback');
  const any = add || st || re || pb;
  if (b.status === 'Pending') return add || !any;
  if (b.status === 'Pending Start') { const isReuse = b.prevAgent && b.prevAgent !== '-'; return isReuse ? (re || st || !any) : (st || add || !any); }
  if (b.pendingPaybackCount > 0) return pb || !any;
  return false;
}
function bankMatchesOp(b, key) {
  if (b.isRejected) return false;
  const notReusedStopped = b.status === 'Stopped' && !b.hasBeenReused && !b.isPhoneReused && b.counterStatus !== 'Phone Reused';
  switch (key) {
    case 'START_USE': return b.status === 'Approved' && b.can.startUse && can('startUse');
    case 'STOP_USE': return b.status === 'In Use' && b.can.stopUse && can('stopUse');
    case 'REUSE': return b.status === 'Stopped' && b.can.reuse && can('reuse');
    case 'PAYBACK': return b.can.payback && can('payback') && !b.pendingPaybackCount;
    case 'WAITING_APPROVAL': return (b.status === 'Pending' || b.status === 'Pending Start' || b.pendingPaybackCount > 0) && waitingAllowed(b);
    case 'PENDING_COUNTER_REC':
      if (isCounterRole() || opVisible('RETURNED_TO_AGENT')) return notReusedStopped && b.can.counterReceive && can('counterRec');
      return notReusedStopped && b.counterStatus !== 'Returned to Agent';
    case 'RETURNED_TO_AGENT':
      if (isCounterRole() && opVisible('PENDING_COUNTER_REC')) return notReusedStopped && b.counterStatus === 'Counter Received' && b.can.counterReturn && can('counterRet');
      return notReusedStopped && b.counterStatus !== 'Returned to Agent' && b.can.counterReturn && can('counterRet');
  }
  return false;
}

// ---------------------------------------------------------------------------
// Excel export (.xlsx) — every text cell is stored as text, so bank numbers
// and IMEIs keep their leading zeros and never turn into 1.88E+12.
// Small self-contained writer (stored ZIP + SpreadsheetML), no library.
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zipStore(files) {
  const enc = new TextEncoder(); const parts = []; const central = []; let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  files.forEach(f => {
    const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  });
  const cdSize = central.reduce((n, a) => n + a.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
  return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xmlEsc(v) { return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
// --- styled workbook (one or more sheets) ----------------------------------
// sheet spec: { name, title, sub, pre: [[label, value, 'vnd'?] | {sec}], header, rows, total, freezeCols, tab }
const XS = { head: 1, num: 2, title: 3, sub: 4, txt: 5, txtZ: 6, numZ: 7, vnd: 8, vndZ: 9, totL: 10, totN: 11, totV: 12,
  ok: 13, bad: 14, warn: 15, info: 16, kpiL: 17, kpiN: 18, kpiV: 19, sec: 20, dB: 21, dS: 22, dX: 23 };
const XL_STYLES = (() => {
  const font = (o) => `<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}<sz val="${o.sz || 11}"/><color rgb="FF${o.c || '0F172A'}"/><name val="Calibri"/><family val="2"/></font>`;
  const fonts = [font({}), font({ b: 1, c: 'FFFFFF' }), font({ b: 1, sz: 16, c: '1E3A8A' }), font({ i: 1, sz: 10, c: '64748B' }), font({ b: 1 }),
    font({ b: 1, c: '065F46' }), font({ b: 1, c: '991B1B' }), font({ b: 1, c: '92400E' }), font({ b: 1, c: '075985' }), font({ b: 1, sz: 14 }), font({ b: 1, sz: 12, c: '1E293B' })];
  const fill = (c) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>',
    fill('1E293B'), fill('F1F5F9'), fill('DBEAFE'), fill('D1FAE5'), fill('FEE2E2'), fill('FEF3C7'), fill('E0F2FE'), fill('F8FAFC'), fill('E2E8F0'), fill('86EFAC'), fill('FDE047'), fill('FCA5A5')];
  const side = (n, st, c) => `<${n} style="${st}"><color rgb="FF${c}"/></${n}>`;
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>',
    `<border>${side('left', 'thin', 'CBD5E1')}${side('right', 'thin', 'CBD5E1')}${side('top', 'thin', 'CBD5E1')}${side('bottom', 'thin', 'CBD5E1')}<diagonal/></border>`,
    `<border>${side('left', 'thin', 'CBD5E1')}${side('right', 'thin', 'CBD5E1')}${side('top', 'medium', '1E293B')}${side('bottom', 'thin', 'CBD5E1')}<diagonal/></border>`];
  const xf = (o) => `<xf numFmtId="${o.n || 0}" fontId="${o.f || 0}" fillId="${o.fl || 0}" borderId="${o.bd || 0}" xfId="0"${o.n ? ' applyNumberFormat="1"' : ''}${o.f ? ' applyFont="1"' : ''}${o.fl ? ' applyFill="1"' : ''}${o.bd ? ' applyBorder="1"' : ''}${o.al ? ' applyAlignment="1"><alignment ' + o.al + '/></xf>' : '/>'}`;
  const V = 'vertical="center"', C = 'horizontal="center" vertical="center"';
  const xfs = [xf({}), xf({ f: 1, fl: 2, bd: 1, al: C + ' wrapText="1"' }), xf({ n: 3, bd: 1, al: V }), xf({ f: 2, al: V }), xf({ f: 3, al: V }),
    xf({ bd: 1, al: V }), xf({ fl: 3, bd: 1, al: V }), xf({ n: 3, fl: 3, bd: 1, al: V }), xf({ n: 164, bd: 1, al: V }), xf({ n: 164, fl: 3, bd: 1, al: V }),
    xf({ f: 4, fl: 4, bd: 2, al: V }), xf({ n: 3, f: 4, fl: 4, bd: 2, al: V }), xf({ n: 164, f: 4, fl: 4, bd: 2, al: V }),
    xf({ f: 5, fl: 5, bd: 1, al: C }), xf({ f: 6, fl: 6, bd: 1, al: C }), xf({ f: 7, fl: 7, bd: 1, al: C }), xf({ f: 8, fl: 8, bd: 1, al: C }),
    xf({ f: 4, fl: 9, bd: 1, al: V }), xf({ n: 3, f: 9, bd: 1, al: 'horizontal="left" vertical="center"' }), xf({ n: 164, f: 9, bd: 1, al: 'horizontal="left" vertical="center"' }), xf({ f: 10, fl: 10, al: V }),
    xf({ f: 5, fl: 11, bd: 1, al: C }), xf({ f: 7, fl: 12, bd: 1, al: C }), xf({ f: 6, fl: 13, bd: 1, al: C })];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0&quot; ₫&quot;"/></numFmts>` +
    `<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
})();
const XL_OK = /^(In Use|Approved|Counter Received|Returned to Agent|Good|Active|Phone Reused)$/i;
const XL_BAD = /^(Stopped|Damaged|Rejected|Lost|Broken|Locked|Inactive)$/i;
const XL_WARN = /^(Pending|Pending Start|Pending Counter|Waiting|Not Yet Received)$/i;
function xlColTypes(header, rows) {
  return header.map((h, c) => {
    const vals = rows.map(r => r[c]).filter(v => v !== '' && v !== null && v !== undefined && v !== '-');
    const hs = String(h);
    if (/^\d{1,2}$/.test(hs) && vals.every(v => /^(B|S|X|XS)$/.test(String(v)))) return 'day';
    if (vals.length && vals.every(v => typeof v === 'number')) {
      return /float|amount|amt|pay(?!back count)|debt|remain|paid|vnd|₫|money|ប្រាក់|បំណុល/i.test(hs) && !/count|first|date|\bid\b/i.test(hs) ? 'vnd' : 'num';
    }
    if (/status|condition|bill type|ស្ថានភាព/i.test(hs)) return 'status';
    return 'text';
  });
}
function xlStyle(type, v, z) {
  if (type === 'num') return z ? XS.numZ : XS.num;
  if (type === 'vnd') return typeof v === 'number' ? (z ? XS.vndZ : XS.vnd) : (z ? XS.txtZ : XS.txt);
  if (type === 'day') return v === 'B' ? XS.dB : v === 'S' ? XS.dS : (v === 'X' || v === 'XS') ? XS.dX : (z ? XS.txtZ : XS.txt);
  if (type === 'status' && v && v !== '-') { const s = String(v); return XL_OK.test(s) ? XS.ok : XL_BAD.test(s) ? XS.bad : XL_WARN.test(s) ? XS.warn : XS.info; }
  return z ? XS.txtZ : XS.txt;
}
function xlCell(ref, v, s) {
  if (v === null || v === undefined || v === '') return `<c r="${ref}" s="${s}"/>`;
  if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
  return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(String(v).slice(0, 32000))}</t></is></c>`;
}
function xlLen(v, type) {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return Number(v).toLocaleString('en-US').length + (type === 'vnd' ? 3 : 1);
  return String(v).split('\n').reduce((m, l) => Math.max(m, l.length), 0);
}
function xlSheetXml(sp) {
  const cols = Math.max(1, sp.header.length);
  const types = xlColTypes(sp.header, sp.rows);
  const widths = sp.header.map((h, c) => types[c] === 'day' ? 4.5 : Math.max(7, Math.min(46, xlLen(h) + 3)));
  const out = []; let r = 0;
  const lastCol = colName(Math.max(cols, 6) - 1);
  const row = (n, cells, attr) => `<row r="${n}"${attr ? ' ' + attr : ''}>${cells.join('')}</row>`;
  out.push(row(++r, [xlCell('A' + r, sp.title || sp.name, XS.title)], 'ht="28" customHeight="1"'));
  out.push(row(++r, [xlCell('A' + r, sp.sub || '', XS.sub)]));
  r++;
  const pre = sp.pre || [];
  pre.forEach(p => {
    r++;
    if (!Array.isArray(p)) { out.push(row(r, [xlCell('A' + r, p.sec, XS.sec), xlCell('B' + r, '', XS.sec)], 'ht="22" customHeight="1"')); return; }
    const vs = typeof p[1] === 'number' ? (p[2] === 'vnd' ? XS.kpiV : XS.kpiN) : XS.kpiL;
    out.push(row(r, [xlCell('A' + r, p[0], XS.kpiL), xlCell('B' + r, p[1], vs)], 'ht="22" customHeight="1"'));
    widths[0] = Math.max(widths[0] || 7, Math.min(46, xlLen(p[0]) + 3));
    if (cols > 1) widths[1] = Math.max(widths[1] || 7, Math.min(30, xlLen(p[1], p[2]) + 6));
  });
  if (pre.length) r++;
  const headR = ++r;
  out.push(row(headR, sp.header.map((h, c) => xlCell(colName(c) + headR, h, XS.head)), 'ht="32" customHeight="1"'));
  sp.rows.forEach((rw, i) => {
    r++; const z = i % 2 === 1;
    out.push(row(r, sp.header.map((_, c) => { const v = rw[c]; if (types[c] !== 'day') widths[c] = Math.max(widths[c], Math.min(46, xlLen(v, types[c]) + 2)); return xlCell(colName(c) + r, v, xlStyle(types[c], v, z)); })));
  });
  const lastDataR = r;
  if (sp.total && sp.rows.length) {
    r++;
    out.push(row(r, sp.header.map((_, c) => {
      if (c === 0) return xlCell('A' + r, L('សរុប', 'Total') + ` (${sp.rows.length})`, XS.totL);
      if (types[c] === 'num' || types[c] === 'vnd') { const sum = sp.rows.reduce((a, rw) => a + (typeof rw[c] === 'number' ? rw[c] : 0), 0); widths[c] = Math.max(widths[c], xlLen(sum, types[c]) + 2); return xlCell(colName(c) + r, sum, types[c] === 'vnd' ? XS.totV : XS.totN); }
      return xlCell(colName(c) + r, '', XS.totL);
    }), 'ht="22" customHeight="1"'));
  }
  const fc = sp.freezeCols || 0;
  const pane = sp.rows.length && !pre.length ? (fc ? `<pane xSplit="${fc}" ySplit="${headR}" topLeftCell="${colName(fc)}${headR + 1}" activePane="bottomRight" state="frozen"/>` : `<pane ySplit="${headR}" topLeftCell="A${headR + 1}" activePane="bottomLeft" state="frozen"/>`) : '';
  const NS = 'http://schemas.openxmlformats.org';
  const fit = widths.reduce((a, w) => a + w, 0) <= 200;   // narrow sheets print on one page width
  const filter = sp.rows.length && sp.filter !== false ? `<autoFilter ref="A${headR}:${colName(cols - 1)}${lastDataR}"/>` : '';
  return {
    filterRef: filter ? `$A$${headR}:$${colName(cols - 1)}$${lastDataR}` : '',
    xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships">` +
      `<sheetPr><tabColor rgb="FF${sp.tab || '2563EB'}"/>${fit ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr>` +
      `<sheetViews><sheetView workbookViewId="0" zoomScale="110" zoomScaleNormal="110">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/>` +
      `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.round(w * 10) / 10}" customWidth="1"/>`).join('')}</cols>` +
      `<sheetData>${out.join('')}</sheetData>${filter}<mergeCells count="2"><mergeCell ref="A1:${lastCol}1"/><mergeCell ref="A2:${lastCol}2"/></mergeCells>` +
      `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"${fit ? ' fitToWidth="1" fitToHeight="0"' : ''}/></worksheet>`
  };
}
function xlSheetName(n, used) {
  let s = String(n || 'Sheet').replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Sheet';
  let k = s, i = 2; while (used[k.toLowerCase()]) { const suf = ' ' + i++; k = s.slice(0, 31 - suf.length) + suf; }
  used[k.toLowerCase()] = 1; return k;
}
function buildWorkbook(sheets) {
  const NS = 'http://schemas.openxmlformats.org';
  const used = {};
  const built = sheets.map((sp, i) => Object.assign({ n: xlSheetName(sp.name, used), i }, xlSheetXml(sp)));
  const q = (n) => "'" + n.replace(/'/g, "''") + "'";
  const defs = built.filter(b => b.filterRef).map(b => `<definedName name="_xlnm._FilterDatabase" localSheetId="${b.i}" hidden="1">${xmlEsc(q(b.n) + '!' + b.filterRef)}</definedName>`).join('');
  return zipStore([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${built.map(b => `<Override PartName="/xl/worksheets/sheet${b.i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${built.map(b => `<sheet name="${xmlEsc(b.n)}" sheetId="${b.i + 1}" r:id="rId${b.i + 1}"/>`).join('')}</sheets>${defs ? '<definedNames>' + defs + '</definedNames>' : ''}</workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${NS}/package/2006/relationships">${built.map(b => `<Relationship Id="rId${b.i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${b.i + 1}.xml"/>`).join('')}<Relationship Id="rId${built.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: XL_STYLES }
  ].concat(built.map(b => ({ name: `xl/worksheets/sheet${b.i + 1}.xml`, data: b.xml }))));
}
function xlSub(extra) {
  const p = S.profile || {};
  const c = clockParts(nowMs());
  return `GO/7 Bank • ${todayYmd()} ${c.hm} • ${L('ទាញយកដោយ', 'by')} ${p.username || '-'}${extra ? ' • ' + extra : ''}`;
}
function saveBlob(blob, file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
// name: "GO7_Banks_2026-11-29" (no extension); sheets: array of sheet specs
function downloadBook(name, sheets, logType, detail) {
  const file = name + '.xlsx';
  saveBlob(buildWorkbook(sheets), file);
  if (logType) api('logAction', { type: logType, details: `${file} (${detail || sheets.map(s => s.name + ' ' + s.rows.length).join(', ')})` }, { bg: true }).catch(() => {});
  toast(L('បានទាញយក ', 'Downloaded ') + file, 'ok');
}
// single-sheet export (Banks page, stock, roster, logs …) — same styled layout
function downloadSheet(name, sheetName, header, rows, logType, opts) {
  const o = opts || {};
  downloadBook(name, [{ name: sheetName, title: o.title || 'GO/7 Bank — ' + sheetName, sub: xlSub(o.sub), header, rows, total: o.total, freezeCols: o.freezeCols, tab: o.tab }], logType, rows.length + ' rows');
}
function numOrBlank(v) { return v === null ? '🔒' : (v === '' || v === undefined ? '' : (typeof v === 'number' ? v : v)); }

// "41d (Big:40d | Small:1d)" -> big number + small breakdown (keeps the table narrow)
function useCell(v) {
  if (v === null || v === undefined || v === '' || v === '-') return hv(v);
  const m = String(v).match(/^(.*?)\s*\((.*)\)\s*$/);
  return m ? html`<div class="mono b nowrap">${m[1]}</div><div class="xs muted nowrap">${m[2].replace(/\s*\|\s*/g, ' • ')}</div>` : html`<span class="mono nowrap">${v}</span>`;
}
// v4.19: notes on a bank — they follow the bank (type + number) through Reuse
function notesOn() { return !!(S.data && S.data.features && S.data.features.bankNotes); }
function notesOf(b) { return notesOn() && b && b.nk ? ((S.data.bankNotes || {})[b.nk] || []) : []; }
function noteBadge(b) { const n = notesOf(b).length; return n ? html`<span class="badge bn-badge" title="${L('កំណត់ចំណាំ', 'Notes')}">📝 ${n}</span>` : ''; }
function notesCard(b) {
  if (!notesOn()) return '';
  const list = notesOf(b), canAdd = can('bankNotes') && !b.isRejected;
  if (!list.length && !canAdd) return '';
  const me = String((S.profile || {}).username || '').toUpperCase(), boss = isAdminMgr() && can('bankNotes');
  return html`<div class="card bn-card"><div class="card-h"><h3>📝 ${L('កំណត់ចំណាំ', 'Notes')}${list.length ? html` <span class="badge bn-n">${list.length}</span>` : ''}</h3>${canAdd ? html`<button type="button" class="btn sm" data-act="addBankNote" data-rec="${b.recordId}">➕ ${L('បន្ថែម Note', 'Add note')}</button>` : ''}</div>
    <div class="card-b">${list.length ? html`<div class="bn-list">${list.map(n => html`<div class="bn-item"><div class="bn-text">${n.text}</div>
      <div class="bn-meta"><span>🕒 ${n.at} • 👤 ${n.by}${n.rec && n.rec !== b.recordId ? html` • <span class="mono">${n.rec}</span>` : ''}</span>${(n.by === me && can('bankNotes')) || boss ? html`<button type="button" class="chip bn-del" data-act="delBankNote" data-id="${n.id}" aria-label="${L('លុប Note', 'Delete note')}">🗑️ ${L('លុប', 'Delete')}</button>` : ''}</div></div>`)}</div>`
      : html`<div class="muted small">${L('មិនទាន់មាន Note ទេ — សរសេរអ្វីដែលត្រូវតាមដាន', 'No notes yet — write down anything to follow up')}</div>`}</div></div>`;
}
function bankItem(b, quick, no) {
  const stripe = b.reuseColor ? html`<span class="stripe" style="background:${b.reuseColor}"></span>` : '';
  const pend = b.pending && b.pending.length ? html`<span class="badge st-Pending">⏳ ${b.pending.join(', ')}</span>` : '';
  return html`<button type="button" class="item" ${quick === true ? raw(`data-act="bankQuick" data-rec="${esc(b.recordId)}"`) : raw(`data-go="#/bank/${esc(encodeURIComponent(b.recordId))}"`)}>${stripe}${typeof no === 'number' && no > 0 ? html`<span class="bk-no" aria-label="Nº ${no}">${no}</span>` : ''}${bankLogo(b)}
    <div class="grow"><div class="t1 ellipsis">${b.bankName}</div>
    <div class="t2 ellipsis"><span class="mono">${b.bankNumber}</span> • ${b.bankType}${agentVisible() && b.agent ? ' • ' + b.agent : ''}${b.staffInUse && b.staffInUse !== '-' ? ' • 👤 ' + b.staffInUse : ''}</div></div>
    <div class="right">${b.statusVisible ? stBadge(b.status) : ''}${b.phoneShared > 1 ? html`<span class="badge sh-badge" title="${L('ទូរស័ព្ទរួម', 'Shared phone')} ${b.phoneId}">📱×${b.phoneShared}</span>` : ''}${pend}${missingBadge(b)}${noteBadge(b)}<span class="xs muted mono">${daysNum(b)}${b.counterStatus && b.counterStatus !== '-' && b.status === 'Stopped' ? ' • ' + stLabel(b.counterStatus) : ''}</span></div></button>`;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
function viewDashboard(el) {
  const d = S.data, banks = d.banks.filter(b => !b.isRejected);
  const p = S.profile || {};
  const inUse = banks.filter(b => b.status === 'In Use').length;
  const debt = canCol('shortFloat') ? banks.reduce((s, b) => s + (b.shortFloat || 0), 0) : null;
  const paid = canCol('amtPay') ? banks.reduce((s, b) => s + (b.amtPay || 0), 0) : null;
  const pendC = banks.filter(b => b.status === 'Stopped' && !b.hasBeenReused && !b.isPhoneReused && (b.counterStatus === 'Pending Counter' || b.counterStatus === '-')).length;
  const hour = pnhNow().h;
  const greet = hour < 12 ? L('អរុណសួស្តី', 'Good morning') : hour < 17 ? L('ទិវាសួស្តី', 'Good afternoon') : L('សាយណ្ហសួស្តី', 'Good evening');
  const ops = OP_DEFS.filter(o => opVisible(o.key)).map(o => Object.assign({}, o, { n: banks.filter(b => bankMatchesOp(b, o.key)).length }));
  const kpis = [];
  kpis.push(html`<button class="kpi hero" data-go="#/banks"><div class="k">🏦 ${L('ធនាគារកំពុងប្រើ', 'Banks in use')}</div><div class="v">${inUse}</div><div class="s">${L('សរុប', 'Total')} ${banks.length} • ${d.today}</div></button>`);
  if (can('inAppTgApprove')) kpis.push(html`<button class="kpi tone-warn" data-go="#/approvals"><div class="k"><span class="ic">✅</span>${t('approvals')}</div><div class="v">${S.notif.pendingApprovals || d.pendingApprovals || 0}</div><div class="s">${L('សំណើកំពុងរង់ចាំអ្នកសម្រេច', 'Requests waiting for a decision')}</div></button>`);
  if (canAny(['counterRec', 'counterRet', 'viewCounterHistory'])) kpis.push(html`<button class="kpi tone-info" data-go="#/counter"><div class="k"><span class="ic">📥</span>${t('waitingCounter')}</div><div class="v">${pendC}</div><div class="s">${L('ទូរស័ព្ទត្រូវយកមក Counter', 'Phones to bring to the counter')}</div></button>`);
  if (debt !== null) kpis.push(html`<button class="kpi tone-bad" data-act="opFilter" data-op="PAYBACK"><div class="k"><span class="ic">⚠️</span>${t('shortFloat')}</div><div class="v" style="font-size:22px">${vnd(debt)}</div><div class="s">${usd(debt)}${paid !== null ? ' • ' + L('បានសង ', 'paid ') + vnd(paid) : ''}</div></button>`);
  if (d.phones.length) kpis.push(html`<button class="kpi tone-ok" data-go="#/stock"><div class="k"><span class="ic">📱</span>${L('ទូរស័ព្ទនៅដៃ Staff', 'Phones at staff')}</div><div class="v">${d.stock.staff}</div><div class="s">${L('កំពុងប្រើ', 'In use')} ${d.stock.inUse} • ${L('ខូច', 'Damaged')} ${d.stock.damaged}</div></button>`);

  mount(el, html`<div class="page-head"><div><h1>${greet}, ${p.staffName || p.username} 👋</h1><p>${L('សង្ខេបការងារថ្ងៃនេះ', "Here's today's overview")} • ${p.role}</p></div>
    <div class="actions">${can('addBank') ? html`<button class="btn" data-act="addBank">➕ ${t('addBank')}</button>` : ''}${can('phoneInvAdd') ? html`<button class="btn ghost" data-act="addPhone">📱 ${t('addPhone')}</button>` : ''}${canOldBank() ? html`<button class="btn ghost" data-act="addOldBank">📜 Add old bank</button>` : ''}</div></div>
    ${missingStrip()}
    <div class="kpis">${kpis.slice(0, 4)}</div>
    ${ops.length ? html`<div class="section-title"><h3>⚡ ${L('ប្រតិបត្តិការ', 'Operating')}</h3><span class="xs muted">${L('ចុចដើម្បីមើលបញ្ជី', 'Tap to open the list')}</span></div>
      <div class="ops">${ops.map(o => html`<button class="op ${o.tone}" data-act="opFilter" data-op="${o.key}"><span class="ic">${o.ic}</span><div><div class="t">${L(o.km, o.en)}</div><div class="xs muted">${o.key.replace(/_/g, ' ')}</div></div><span class="c">${o.n}</span></button>`)}</div>` : ''}
    ${dashBottom()}`);
}
// v4.7: banks saved without the phone / IMEI photo (v4.8: or the IMEI number, v4.9: or the model / color)
function missingStrip() {
  const list = missingBanks();
  if (!list.some(b => b.can && b.can.addPhotos)) return '';   // only for people who can add the photos
  return html`<button type="button" class="miss-strip" data-act="showMissing"><span class="ic">⚠️</span><span class="grow"><b>${list.length} ${list.length > 1 ? L('ធនាគារ', 'banks') : L('ធនាគារ', 'bank')} ${L('ខ្វះព័ត៌មាន', 'with missing info')}</b>
    <span class="small">${L('មិនទាន់មានរូប ឬព័ត៌មានទូរស័ព្ទ — ចុចដើម្បីបំពេញ', 'Photos or phone details not added yet — tap to complete')}</span></span><span class="go">→</span></button>`;
}
ACTIONS.showMissing = () => { S.ui.bankFilter = 'missing'; S.ui.bankQuery = ''; S.ui.bankDraft = null; S.ui.bankPg = 1; go('#/banks'); };
function dashBottom() {
  const d = S.data, cards = [];
  const by = d.stock.byAgent || {};
  if (d.phones.length && Object.keys(by).length) cards.push(stockByAgentCard());
  const waiting = d.banks.filter(b => !b.isRejected && (b.status === 'Pending' || b.status === 'Pending Start'));
  if (waiting.length) cards.push(html`<div class="card"><div class="card-h"><h3>⏳ ${L('ធនាគាររង់ចាំ', 'Waiting banks')} <span class="xs muted">(${waiting.length})</span></h3>${waiting.length > 6 ? html`<button class="chip" data-act="opFilter" data-op="WAITING_APPROVAL">${t('all')} →</button>` : ''}</div><div class="card-b list">${waiting.slice(0, 6).map(bankItem)}</div></div>`);
  if (!cards.length) return '';
  return html`<div class="${cards.length > 1 ? 'two' : ''}" style="margin-top:22px">${cards}</div>`;
}
function stockByAgentCard() {
  const by = S.data.stock.byAgent || {};
  const keys = Object.keys(by).sort();
  return html`<div class="card"><div class="card-h"><h3>📱 ${L('ស្តុកតាម Agent', 'Stock by agent')}</h3><button class="chip" data-go="#/stock">${t('stock')} →</button></div><div class="card-b">
    <div class="stock-row xs muted b"><div>${t('agent')}</div><div class="n">${L('ដៃ Staff', 'Staff')}</div><div class="n">${L('ដៃ Agent', 'Agent')}</div><div class="n">${L('ប្រើ', 'In use')}</div><div class="n">${L('ខូច', 'Dmg')}</div></div>
    ${keys.map(k => html`<div class="stock-row"><div class="b ellipsis">${k}</div><div class="n" style="color:var(--info)">${by[k].staff}</div><div class="n" style="color:var(--violet)">${by[k].agent}</div><div class="n" style="color:var(--ok)">${by[k].inUse}</div><div class="n" style="color:var(--bad)">${by[k].damaged}</div></div>`)}
  </div></div>`;
}
ACTIONS.opFilter = (b) => { S.ui.bankFilter = 'op:' + b.dataset.op; S.ui.bankQuery = ''; S.ui.bankDraft = null; S.ui.bankPg = 1; go('#/banks'); };

// ---------------------------------------------------------------------------
// Banks list
// ---------------------------------------------------------------------------
// v4.11: fewer chips. Status chips first; then only the "to do" chips that have something in them and
// do not list the very same banks as a status chip (e.g. "In use (can stop)" = "In use").
// A chip opened from the dashboard always shows.
function sameIds(a, b) { if (a.length !== b.length) return false; const s = {}; a.forEach(x => { s[x.recordId] = 1; }); return b.every(x => s[x.recordId]); }
function bankFilters(all) {
  const list = all || (S.data && S.data.banks) || [], sel = S.ui.bankFilter;
  const st = [{ id: 'all', label: t('all') }, { id: 'active', label: L('កំពុងប្រើ', 'In use') }, { id: 'waiting', label: L('រង់ចាំ', 'Waiting') },
    { id: 'stopped', label: L('បានឈប់', 'Stopped') }, { id: 'rejected', label: L('បដិសេធ', 'Rejected') }].map(f => Object.assign(f, { n: filterBanks(list, f.id).length, grp: 'st' }));
  const out = st.filter(f => f.n || f.id === 'all' || f.id === sel || f.id === 'active' || f.id === 'waiting' || f.id === 'stopped');
  const todo = [];
  const miss = filterBanks(list, 'missing').length;
  if (miss || sel === 'missing') todo.push({ id: 'missing', label: '⚠️ ' + L('ខ្វះព័ត៌មាន', 'Missing info'), n: miss, grp: 'todo', tone: 'warn' });
  OP_DEFS.filter(o => opVisible(o.key)).forEach(o => {
    const id = 'op:' + o.key, rows = filterBanks(list, id);
    if (id !== sel) {
      if (!rows.length) return;
      if (st.some(f => f.id !== 'all' && f.n === rows.length && sameIds(rows, filterBanks(list, f.id)))) return;
    }
    todo.push({ id, label: o.ic + ' ' + L(o.km, o.en), n: rows.length, grp: 'todo', tone: o.tone });
  });
  return out.concat(todo);
}
function bankChips(filters) {
  const st = filters.filter(f => f.grp === 'st'), todo = filters.filter(f => f.grp === 'todo');
  const chip = f => html`<button class="chip ${S.ui.bankFilter === f.id ? 'on' : ''} ${f.grp === 'todo' ? 'chip-todo ' + (f.tone || '') : ''}" data-act="bankFilter" data-f="${f.id}">${f.label} <span class="n">${f.n}</span></button>`;
  return html`<div class="chips bank-chips" style="margin-bottom:12px">${st.map(chip)}${todo.length ? html`<span class="chips-sep" aria-hidden="true"></span><span class="chips-lb">⚡ ${L('ត្រូវធ្វើ', 'To do')}</span>${todo.map(chip)}` : ''}</div>`;
}
function filterBanks(list, f) {
  switch (f) {
    case 'all': return list.filter(b => !b.isRejected);
    case 'active': return list.filter(b => b.status === 'In Use');
    case 'waiting': return list.filter(b => ['Pending', 'Approved', 'Pending Start'].indexOf(b.status) >= 0);
    case 'stopped': return list.filter(b => b.status === 'Stopped');
    case 'rejected': return list.filter(b => b.isRejected);
    case 'missing': return list.filter(b => !b.isRejected && b.missing && b.missing.length);
  }
  if (f.indexOf('op:') === 0) return list.filter(b => bankMatchesOp(b, f.slice(3)));
  return list;
}
// v4.15: the bank types in use (ACB, MTB, VPB, SEABANK…) with how many banks each — for the Banks page picker
function bankTypeList(list) {
  const n = {};
  (list || []).filter(b => !b.isRejected).forEach(b => { const tp = String(b.bankType || '').trim().toUpperCase(); if (tp) n[tp] = (n[tp] || 0) + 1; });
  return Object.keys(n).sort((a, b) => a.localeCompare(b)).map(tp => ({ tp, n: n[tp] }));
}
function banksOfType(list, tp) { return tp ? list.filter(b => String(b.bankType || '').trim().toUpperCase() === tp) : list; }
// v4.19: the agents that have banks (for the Banks page picker) • a bank's agent as the picker sees it
function bankAgentOf(b) { const a = b.agent === null || b.agent === undefined ? '' : String(b.agent).trim(); return a && a !== '-' && a.toLowerCase() !== 'pending' && !/^🔒/.test(a) ? a : ''; }
function bankAgentList(list) {
  const seen = {};
  (list || []).filter(b => !b.isRejected).forEach(b => { const a = bankAgentOf(b); if (a) seen[a.toLowerCase()] = seen[a.toLowerCase()] || a; });
  return Object.keys(seen).map(k => seen[k]).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
function banksOfAgent(list, ag) { return ag ? list.filter(b => bankAgentOf(b).toLowerCase() === ag.toLowerCase()) : list; }
// v4.19: one page of the Banks list — 30 / 50 / 100 rows (remembered on this device)
const BANK_PAGE_SIZES = [30, 50, 100];
function bankPageSize() { const n = parseInt(LS.get('bankPage', 30), 10); return BANK_PAGE_SIZES.indexOf(n) >= 0 ? n : 30; }
function viewBanks(el) {
  const every = S.data.banks;
  const types = bankTypeList(every);
  if (S.ui.bankType && !types.some(x => x.tp === S.ui.bankType)) S.ui.bankType = '';
  // v4.19: an Agent picker (only for a role that may see the agent)
  const agents = agentVisible() ? bankAgentList(every) : [];
  if (S.ui.bankAgent && !agents.some(a => a.toLowerCase() === S.ui.bankAgent.toLowerCase())) S.ui.bankAgent = '';
  // v4.19.1: what is picked or typed but not searched yet stays after a background refresh
  const dr = S.ui.bankDraft || {};
  const dType = typeof dr.type === 'string' && (!dr.type || types.some(x => x.tp === dr.type)) ? dr.type : (S.ui.bankType || '');
  const dAgent = typeof dr.agent === 'string' && (!dr.agent || agents.some(a => a.toLowerCase() === dr.agent.toLowerCase())) ? dr.agent : (S.ui.bankAgent || '');
  const dQ = typeof dr.q === 'string' ? dr.q : (S.ui.bankQuery || '');
  const notYet = dType !== (S.ui.bankType || '') || dAgent.toLowerCase() !== String(S.ui.bankAgent || '').toLowerCase() || dQ.trim() !== (S.ui.bankQuery || '');
  const all = banksOfAgent(banksOfType(every, S.ui.bankType), S.ui.bankAgent);
  let filters = bankFilters(all);
  if (!filters.some(f => f.id === S.ui.bankFilter)) { S.ui.bankFilter = 'all'; filters = bankFilters(all); }
  const nAll = every.filter(b => !b.isRejected).length;
  mount(el, html`<div class="page-head"><div><h1>🏦 ${t('banks')}</h1><p>${nAll} ${L('ធនាគារ', 'banks')}</p></div>
    <div class="actions">${can('addBank') ? html`<button class="btn" data-act="addBank">➕ ${t('addBank')}</button>` : ''}${canOldBank() ? html`<button class="btn ghost" data-act="addOldBank">📜 Add old bank</button>` : ''}${can('exportBank') ? html`<button class="btn ghost" data-act="exportBanks">⬇️ ${t('export')}</button>` : ''}</div></div>
    <div class="toolbar bank-find ${agents.length ? 'with-ag' : ''}">
      <label class="bt-sel ${S.ui.bankType ? 'on' : ''}" for="bankTypeSel">${S.ui.bankType ? bankIcon(S.ui.bankType, 'bk-chip') : html`<span class="bt-sel-ic" aria-hidden="true">🏦</span>`}
        <select class="input" id="bankTypeSel" aria-label="${L('ប្រភេទធនាគារ', 'Bank type')}"><option value="">${L('ធនាគារទាំងអស់', 'All banks')}</option>${types.map(x => html`<option value="${x.tp}" ${x.tp === dType ? raw('selected') : ''}>${x.tp}</option>`)}</select><span class="bt-sel-car" aria-hidden="true">▾</span></label>
      ${agents.length ? html`<label class="bt-sel ag-sel ${S.ui.bankAgent ? 'on' : ''}" for="bankAgentSel"><span class="bt-sel-ic" aria-hidden="true">👥</span>
        <select class="input" id="bankAgentSel" aria-label="${t('agent')}"><option value="">${L('Agent ទាំងអស់', 'All agents')}</option>${agents.map(a => html`<option value="${a}" ${a.toLowerCase() === dAgent.toLowerCase() ? raw('selected') : ''}>${a}</option>`)}</select><span class="bt-sel-car" aria-hidden="true">▾</span></label>` : ''}
      <div class="search"><span class="ic">🔍</span><input class="input" id="bankQ" type="search" enterkeyhint="search" placeholder="${t('search')}" value="${dQ}"></div>
      <button class="btn bank-go ${notYet ? 'pulse' : ''}" id="bankGo" type="button">🔍 ${L('ស្វែងរក', 'Search')}</button>
    </div>
    <div id="bankFound" class="bank-found hidden" aria-live="polite"></div>
    ${bankChips(filters)}
    <div id="bankList"></div>`);
  const found = (n) => {
    const box = $('#bankFound', el);
    if (!box) return;
    if (!S.ui.bankType && !S.ui.bankAgent && !S.ui.bankQuery) { box.className = 'bank-found hidden'; return; }
    box.className = 'bank-found';
    mount(box, html`<span class="bf-t">🔎 <b>${n}</b> ${L('ធនាគារ', n === 1 ? 'bank' : 'banks')}${S.ui.bankType ? html` • <b>${S.ui.bankType}</b>` : ''}${S.ui.bankAgent ? html` • <b>${S.ui.bankAgent}</b>` : ''}${S.ui.bankQuery ? html` • “${S.ui.bankQuery}”` : ''}</span><button type="button" class="chip" id="bankClr">✕ ${L('សម្អាត', 'Clear')}</button>`);
    $('#bankClr', box).addEventListener('click', () => { S.ui.bankType = ''; S.ui.bankAgent = ''; S.ui.bankQuery = ''; S.ui.bankDraft = null; S.ui.bankPg = 1; render(); });
  };
  const draw = () => {
    const q = S.ui.bankQuery;
    const list = filterBanks(all, S.ui.bankFilter).filter(b => matchQ(q, [b.recordId, b.bankType, b.bankName, b.bankNumber, b.agent || '', b.imei || '', b.phoneId || '', b.staffInUse || '', b.phoneModel || '', notesOf(b).map(n => n.text).join(' ')])).slice().reverse();
    found(list.length);
    const box = $('#bankList', el);
    if (!list.length) return mount(box, emptyBox('🔍'));
    // v4.19: Nº + one page at a time (30 / 50 / 100); the numbers go on from page to page
    const size = bankPageSize(), pages = Math.max(1, Math.ceil(list.length / size));
    const pg = Math.min(Math.max(1, parseInt(S.ui.bankPg, 10) || 1), pages); S.ui.bankPg = pg;
    const from = (pg - 1) * size, shown = list.slice(from, from + size);
    const pager = () => html`<div class="bk-pager bottom" role="navigation" aria-label="${L('ទំព័រ', 'Pages')}">
      <label class="bp-size">${L('បង្ហាញ', 'Show')} <select class="input" data-bp="size" aria-label="${L('ជួរក្នុងមួយទំព័រ', 'Rows per page')}">${BANK_PAGE_SIZES.map(n => html`<option value="${n}" ${n === size ? raw('selected') : ''}>${n}</option>`)}</select></label>
      <span class="bp-info">${from + 1}–${from + shown.length} ${L('នៃ', 'of')} <b>${list.length}</b></span>
      ${pages > 1 ? html`<span class="bp-nav"><button type="button" class="btn ghost sm" data-bp="prev" ${pg <= 1 ? raw('disabled') : ''} aria-label="${L('ទំព័រមុន', 'Previous page')}">‹ ${L('មុន', 'Prev')}</button>
      <span class="bp-pg">${L('ទំព័រ', 'Page')} <b>${pg}</b> / ${pages}</span>
      <button type="button" class="btn ghost sm" data-bp="next" ${pg >= pages ? raw('disabled') : ''} aria-label="${L('ទំព័របន្ទាប់', 'Next page')}">${L('បន្ទាប់', 'Next')} ›</button></span>` : ''}</div>`;
    mount(box, html`<div class="hide-d list">${shown.map((b, i) => bankItem(b, false, from + i + 1))}</div>
      <div class="hide-m tbl-wrap"><table class="tbl tbl-banks"><thead><tr><th class="r bk-no-h">Nº</th><th>${L('ធនាគារ', 'Bank')}</th>${agentVisible() ? html`<th>${t('agent')}</th>` : ''}<th>${t('staffInUse')}</th><th>${t('status')}</th><th>${L('ថ្ងៃ Start / Stop', 'Start / Stop')}</th><th class="r">${t('totalUse')}</th>${canCol('shortFloat') ? html`<th class="r">${t('shortFloat')}</th>` : ''}</tr></thead>
      <tbody>${shown.map((b, i) => html`<tr data-go="#/bank/${encodeURIComponent(b.recordId)}" tabindex="0" style="${b.reuseColor ? 'box-shadow:inset 4px 0 0 ' + b.reuseColor : ''}">
        <td class="r mono muted bk-no-c">${from + i + 1}</td>
        <td><div class="cell-bank">${bankIcon(b.bankType, 'bk-mini')}<div class="cb-t"><div class="b ellipsis">${b.bankName}</div><div class="mono xs muted">${b.bankType} • ${b.bankNumber}</div>${noteBadge(b)}</div></div></td>
        ${agentVisible() ? html`<td class="nowrap">${hv(b.agent)}</td>` : ''}
        <td><div class="ellipsis" style="max-width:160px">${hv(b.staffInUse)}</div>${b.billType ? html`<div style="margin-top:3px">${billBadge(b.billType)}</div>` : ''}</td>
        <td><div class="cell-st">${b.statusVisible ? stBadge(b.status) : html`<span class="lock">${t('hiddenCol')}</span>`}${b.pending.length ? html`<span class="badge st-Pending">⏳ ${b.pending.join(', ')}</span>` : ''}${missingBadge(b)}</div>${b.counterStatus && b.counterStatus !== '-' ? html`<div class="xs muted nowrap" style="margin-top:4px">🏢 ${stLabel(b.counterStatus)}</div>` : ''}</td>
        <td class="mono xs nowrap"><div>▶ ${hv(b.startDate, fmtDate)}</div><div class="muted">■ ${hv(b.stopDate, fmtDate)}</div></td>
        <td class="r">${useCell(b.totalUse)}</td>
        ${canCol('shortFloat') ? html`<td class="r mono nowrap">${b.shortFloat ? vnd(b.shortFloat) : '-'}</td>` : ''}</tr>`)}</tbody></table></div>
      ${pager()}`);
    $$('[data-bp="size"]', box).forEach(sel => sel.addEventListener('change', (e) => { LS.set('bankPage', parseInt(e.target.value, 10) || 30); S.ui.bankPg = 1; draw(); }));
    const turn = (d) => { S.ui.bankPg = pg + d; draw(); const top = $('#bankList', el); if (top) { try { top.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} } };
    $$('[data-bp="prev"]', box).forEach(b => b.addEventListener('click', () => turn(-1)));
    $$('[data-bp="next"]', box).forEach(b => b.addEventListener('click', () => turn(1)));
  };
  // v4.19: nothing changes while picking or typing — 🔍 Search (or Enter) applies the bank type + agent + words together
  const go = () => {
    S.ui.bankType = $('#bankTypeSel', el).value; S.ui.bankQuery = $('#bankQ', el).value.trim();
    const ag = $('#bankAgentSel', el); S.ui.bankAgent = ag ? ag.value : '';
    S.ui.bankDraft = null; S.ui.bankPg = 1;
    try { $('#bankQ', el).blur(); } catch (e) {}
    render();
    setTimeout(() => { const f = $('#bankFound'); if (f) { f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop'); try { f.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} } }, 30);
  };
  $('#bankGo', el).addEventListener('click', go);
  $('#bankQ', el).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  // a picked value that is not searched yet is marked, so it is clear that Search still has to be pressed
  const dirty = () => {
    const ag = $('#bankAgentSel', el);
    const changed = $('#bankTypeSel', el).value !== (S.ui.bankType || '') || (ag && ag.value.toLowerCase() !== String(S.ui.bankAgent || '').toLowerCase()) || $('#bankQ', el).value.trim() !== (S.ui.bankQuery || '');
    S.ui.bankDraft = changed ? { type: $('#bankTypeSel', el).value, agent: ag ? ag.value : '', q: $('#bankQ', el).value } : null;
    $('#bankGo', el).classList.toggle('pulse', !!changed);
  };
  ['#bankTypeSel', '#bankAgentSel'].forEach(id => { const x = $(id, el); if (x) x.addEventListener('change', dirty); });
  $('#bankQ', el).addEventListener('input', dirty);
  draw();
}
ACTIONS.bankFilter = (b) => { S.ui.bankFilter = b.dataset.f; S.ui.bankPg = 1; render(); };
ACTIONS.exportBanksOnly = () => {
  const rows = filterBanks(banksOfAgent(banksOfType(S.data.banks, S.ui.bankType), S.ui.bankAgent), S.ui.bankFilter).map(b => [b.recordId, b.bankType, b.bankName, b.bankNumber, b.agent, b.prevAgent, b.staffInUse, b.billType, b.status,
    b.startDate, b.stopDate, b.count1M, b.totalUse, b.shortFloat, b.amtPay, b.payCount, b.firstPay, b.dateReturn, b.counterStatus, b.phoneId, b.phoneModel, b.phoneColor, b.imei, b.remark]
    .map(numOrBlank));
  downloadSheet(`GO7_Banks_${todayYmd()}`, 'Banks', ['Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Prev Agent', 'Staff In Use', 'Bill Type', 'Status', 'Start Date', 'Stop Date',
    '1 Month Use', 'Total Use', 'Short Float', 'Amt Agent Pay', 'Payback Count', 'First Payback', 'Date Return', 'Counter Status', 'Phone ID', 'Model', 'Color', 'IMEI', 'Remark'], rows, 'EXPORT_BANK_REPORT', { total: true });
};
// ⬇️ Report: ONE Excel file, one sheet per report (only what this role may export / see)
const BANK_HEAD = ['Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Prev Agent', 'Staff In Use', 'Bill Type', 'Status', 'Start Date', 'Stop Date',
  '1 Month Use', 'Total Use', 'Total Debt', 'Amt Agent Pay', 'Short Float (Still Owed)', 'Payback Count', 'First Payback', 'Date Return', 'Counter Status', 'Phone ID', 'Model', 'Color', 'IMEI', 'Remark', 'Missing Info'];
// Short Float = what the agent still owes NOW: an approved payback already lowers it (and raises Amt Agent Pay).
// v4.21: the paid part is no longer subtracted a second time. The whole debt = still owed + paid back.
function owedOf(b) { return Number(b.shortFloat) || 0; }
function debtOf(b) { return owedOf(b) + (Number(b.amtPay) || 0); }
function debtCell(b) { return typeof b.shortFloat === 'number' && typeof b.amtPay === 'number' ? debtOf(b) : (b.shortFloat === null || b.amtPay === null ? null : ''); }
function bankRow(b) {
  return [b.recordId, b.bankType, b.bankName, b.bankNumber, b.agent, b.prevAgent, b.staffInUse, b.billType, b.isRejected ? 'Rejected' : b.status,
    b.startDate, b.stopDate, b.count1M, b.totalUse, debtCell(b), b.amtPay, b.shortFloat, b.payCount, b.firstPay, b.dateReturn, b.counterStatus, b.phoneId, b.phoneModel, b.phoneColor, b.imei, b.remark,
    b.missing && b.missing.length ? 'No ' + missingNames(b.missing) : ''].map(numOrBlank);
}
function fullReportSheets(r) { return r ? fullReportSheetsPeriod(r) : fullReportSheetsNow(); }
function fullReportSheetsNow() {
  const d = S.data, all = d.banks, banks = all.filter(b => !b.isRejected);
  const showAg = agentVisible(), sheets = [];
  const money = canCol('shortFloat'), paidOk = canCol('amtPay');
  if (can('exportBank')) {
    const debt = money ? banks.reduce((a, b) => a + (b.shortFloat || 0), 0) : null;
    const paid = paidOk ? banks.reduce((a, b) => a + (b.amtPay || 0), 0) : null;
    const by = {};
    banks.forEach(b => {
      const k = showAg ? (b.agent || '-') : (b.bankType || '-');
      const o = by[k] = by[k] || { total: 0, inUse: 0, stopped: 0, waiting: 0, debt: 0, paid: 0 };
      o.total++; if (b.status === 'In Use') o.inUse++; else if (b.status === 'Stopped') o.stopped++; else o.waiting++;
      o.debt += b.shortFloat || 0; o.paid += b.amtPay || 0;
    });
    const pre = [{ sec: '📊 ' + L('តួលេខសំខាន់', 'Key numbers') },
      [L('ធនាគារសរុប', 'Total banks'), banks.length], [L('កំពុងប្រើ (In Use)', 'In use'), banks.filter(b => b.status === 'In Use').length],
      [L('រង់ចាំ', 'Waiting'), banks.filter(b => ['Pending', 'Approved', 'Pending Start'].indexOf(b.status) >= 0).length], [L('បានឈប់ (Stopped)', 'Stopped'), banks.filter(b => b.status === 'Stopped').length],
      [L('បានបដិសេធ', 'Rejected'), all.filter(b => b.isRejected).length]];
    if (missingBanks().length) pre.push([L('ខ្វះព័ត៌មាន (រូប / ទូរស័ព្ទ)', 'Missing info (photos / phone)'), missingBanks().length]);
    if (debt !== null && paid !== null) pre.push([L('បំណុលសរុប', 'Debt in total'), debt + paid, 'vnd']);
    if (paid !== null) pre.push([L('Agent បានសងសរុប', 'Paid by agents'), paid, 'vnd']);
    if (debt !== null) pre.push([L('នៅជំពាក់ (Short Float)', 'Still owed (Short Float)'), debt, 'vnd']);
    if (d.phones.length && can('exportPhone')) pre.push([L('ទូរស័ព្ទក្នុងស្តុក', 'Phones in stock'), d.phones.length]);
    pre.push({ sec: '🏦 ' + (showAg ? L('តាម Agent', 'By agent') : L('តាមប្រភេទធនាគារ', 'By bank type')) });
    const head = [showAg ? 'Agent' : 'Bank Type', 'Total', 'In Use', 'Stopped', 'Waiting'].concat(money && paidOk ? ['Total Debt'] : [], paidOk ? ['Paid'] : [], money ? ['Still Owed (Short Float)'] : []);
    const rows = Object.keys(by).sort().map(k => [k, by[k].total, by[k].inUse, by[k].stopped, by[k].waiting].concat(money && paidOk ? [by[k].debt + by[k].paid] : [], paidOk ? [by[k].paid] : [], money ? [by[k].debt] : []));
    sheets.push({ name: L('សង្ខេប', 'Summary'), title: 'GO/7 Bank — ' + L('របាយការណ៍ធនាគារ', 'Bank report'), sub: xlSub(), pre, header: head, rows, total: true, filter: false, tab: '1E3A8A' });
    const bs = (name, list, tab) => sheets.push({ name, title: 'GO/7 Bank — ' + name, sub: xlSub(list.length + ' ' + L('ធនាគារ', 'banks')), header: BANK_HEAD, rows: list.map(bankRow), total: true, freezeCols: 4, tab });
    bs(L('ធនាគារទាំងអស់', 'All banks'), banks, '2563EB');
    bs(L('កំពុងប្រើ', 'In use'), filterBanks(all, 'active'), '059669');
    bs(L('រង់ចាំ', 'Waiting'), filterBanks(all, 'waiting'), 'D97706');
    bs(L('បានឈប់', 'Stopped'), filterBanks(all, 'stopped'), 'DC2626');
    const rej = filterBanks(all, 'rejected'); if (rej.length) bs(L('បដិសេធ', 'Rejected'), rej, '64748B');
    if (money) {
      const dr = banks.filter(b => (b.shortFloat || 0) > 0 || (b.amtPay || 0) > 0).sort((a, b) => (b.shortFloat || 0) - (a.shortFloat || 0));
      sheets.push({ name: L('បំណុល & ការសង', 'Debt & payback'), title: 'GO/7 Bank — ' + L('បំណុល & ការសង', 'Debt & payback'), sub: xlSub(dr.length + ' ' + L('ធនាគារ', 'banks')),
        header: ['Record ID', 'Bank Type', 'Bank Name', 'Bank Number'].concat(showAg ? ['Agent'] : [], ['Stop Date', 'Total Debt', 'Amt Agent Pay', 'Short Float (Still Owed)', 'Payback Count', 'First Payback', 'Status']),
        rows: dr.map(b => [b.recordId, b.bankType, b.bankName, b.bankNumber].concat(showAg ? [b.agent] : [], [b.stopDate, debtCell(b), b.amtPay, b.shortFloat, b.payCount, b.firstPay, b.status]).map(numOrBlank)), total: true, freezeCols: 4, tab: 'F59E0B' });
    }
    if (d.payLogs.length) sheets.push({ name: 'Payback Log', title: 'GO/7 Bank — Payback Log', sub: xlSub(d.payLogs.length + ' ' + L('ដង', 'paybacks')), header: ['Log ID', 'Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Pay Amount', 'Remaining Debt', 'Pay Date', 'Remark', 'Approved By'],
      rows: d.payLogs.map(p => [p.logId, p.recordId, p.bankType, p.bankName, p.bankNumber, p.agent, p.payAmount, p.remainingDebt, p.payDate, p.payRemark, p.approvedBy].map(numOrBlank)), total: true, tab: '7C3AED' });
    if (d.counterLogs.length) sheets.push({ name: 'Counter Log', title: 'GO/7 Bank — Counter Log', sub: xlSub(d.counterLogs.length + ' ' + L('ដង', 'entries')), header: ['Time', 'Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Phone ID', 'Action', 'Model', 'Color', 'IMEI', 'Condition', 'Note', 'Handled By'],
      rows: d.counterLogs.map(c => [c.timestamp, c.recordId, c.bankType, c.bankName, c.bankNumber, c.agent, c.phoneId, c.action, c.model, c.color, c.imei, c.condition, c.note, c.handledBy].map(numOrBlank)), tab: '0891B2' });
  }
  if (can('exportPhone') && d.phones.length) sheets.push(phoneSheet());
  return sheets;
}
// v4.12: a report for From – To: one Excel file, only what happened in that range
const PAY_HEAD = ['Log ID', 'Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Pay Amount', 'Remaining Debt', 'Pay Date', 'Remark', 'Approved By'];
const CNT_HEAD = ['Time', 'Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Phone ID', 'Action', 'Model', 'Color', 'IMEI', 'Condition', 'Note', 'Handled By'];
function fullReportSheetsPeriod(r) {
  const d = S.data, banks = repBanks(), showAg = agentVisible(), sheets = [];
  const money = canCol('shortFloat'), paidOk = canCol('amtPay'), dateOk = canCol('startDate') && canCol('stopDate');
  const lab = r.from === r.to ? r.from : r.from + ' → ' + r.to;
  if (!can('exportBank')) return can('exportPhone') && d.phones.length ? [phoneSheet()] : [];
  const P = repPeriodData(r), s = P.sum;
  const pre = [{ sec: '📅 ' + L('រយៈពេល', 'Period') + ': ' + lab }];
  if (dateOk) pre.push([L('បានប្រើក្នុងរយៈពេល', 'Banks used in this period'), s.pUsed], [L('បាន Start', 'Started'), s.pStart], [L('បាន Stop', 'Stopped'), s.pStop]);
  if (dateOk && money && paidOk) pre.push([L('បំណុលសរុប (ធនាគារ Stop)', 'Debt in total (banks stopped in this period)'), s.debt, 'vnd']);
  if (paidOk) pre.push([L('បានសង', 'Paid back'), s.paid, 'vnd'], [L('ចំនួនដងសង', 'Payments'), s.nPaid]);
  if (dateOk && money) pre.push([L('នៅជំពាក់', 'Still owed (banks stopped in this period)'), s.owed, 'vnd']);
  pre.push({ sec: '🏦 ' + (showAg ? L('តាម Agent', 'By agent') : L('តាមប្រភេទធនាគារ', 'By bank type')) });
  const head = [showAg ? 'Agent' : 'Bank Type'].concat(dateOk ? ['Used', 'Started', 'Stopped'] : [], dateOk && money ? ['Short Float (Still Owed)'] : [], paidOk ? ['Paid Back'] : []);
  const rows = P.keys.map(k => { const o = P.by[k]; return [k].concat(dateOk ? [o.pUsed, o.pStart, o.pStop] : [], dateOk && money ? [o.owed] : [], paidOk ? [o.paid] : []); });
  sheets.push({ name: L('សង្ខេប', 'Summary'), title: 'GO/7 Bank — ' + L('របាយការណ៍ ', 'Report ') + lab, sub: xlSub(lab), pre, header: head, rows, total: true, filter: false, tab: '1E3A8A' });
  const bs = (name, list, tab) => sheets.push({ name, title: 'GO/7 Bank — ' + name + ' • ' + lab, sub: xlSub(list.length + ' ' + L('ធនាគារ', 'banks') + ' • ' + lab), header: BANK_HEAD, rows: list.map(bankRow), total: true, freezeCols: 4, tab });
  if (dateOk) {
    bs(L('បានប្រើ', 'Used in period'), banks.filter(b => REP_P.pUsed(b, r)), '2563EB');
    bs(L('បាន Start', 'Started'), banks.filter(b => REP_P.pStart(b, r)), '059669');
    bs(L('បាន Stop', 'Stopped'), banks.filter(b => REP_P.pStop(b, r)), 'DC2626');
  }
  if (money) {
    const dr = REP_ROWS_P(r);
    sheets.push({ name: L('បំណុល & ការសង', 'Debt & payback'), title: 'GO/7 Bank — ' + L('បំណុល & ការសង', 'Debt & payback') + ' • ' + lab, sub: xlSub(dr.length + ' ' + L('ធនាគារ', 'banks') + ' • ' + lab),
      header: ['Record ID', 'Bank Type', 'Bank Name', 'Bank Number'].concat(showAg ? ['Agent'] : [], ['Stop Date'], paidOk ? ['Total Debt', 'Paid In Period', 'Paid In Total'] : [], ['Short Float (Still Owed)', 'Payback Count', 'Status']),
      rows: dr.map(x => { const b = x.b; return [b.recordId, b.bankType, b.bankName, b.bankNumber].concat(showAg ? [b.agent] : [], [b.stopDate], paidOk ? [debtCell(b), x.paidIn, b.amtPay] : [], [b.shortFloat, b.payCount, b.status]).map(numOrBlank); }), total: true, freezeCols: 4, tab: 'F59E0B' });
  }
  if (P.pays.length) sheets.push({ name: 'Payback Log', title: 'GO/7 Bank — Payback Log • ' + lab, sub: xlSub(P.pays.length + ' ' + L('ដង', 'paybacks') + ' • ' + lab), header: PAY_HEAD,
    rows: P.pays.map(p => [p.logId, p.recordId, p.bankType, p.bankName, p.bankNumber, p.agent, p.payAmount, p.remainingDebt, p.payDate, p.payRemark, p.approvedBy].map(numOrBlank)), total: true, tab: '7C3AED' });
  const cl = (d.counterLogs || []).filter(c => inRange(c.date || c.timestamp, r));
  if (cl.length) sheets.push({ name: 'Counter Log', title: 'GO/7 Bank — Counter Log • ' + lab, sub: xlSub(cl.length + ' ' + L('ដង', 'entries') + ' • ' + lab), header: CNT_HEAD,
    rows: cl.map(c => [c.timestamp, c.recordId, c.bankType, c.bankName, c.bankNumber, c.agent, c.phoneId, c.action, c.model, c.color, c.imei, c.condition, c.note, c.handledBy].map(numOrBlank)), tab: '0891B2' });
  return sheets;
}
ACTIONS.exportBanks = ACTIONS.exportReport = () => {
  const r = route().name === 'reports' ? repRange() : null;
  const sheets = fullReportSheets(r);
  if (!sheets.length) return toast(L('គ្មានសិទ្ធិទាញយក', 'No permission to download'), 'warn');
  downloadBook(r ? `GO7_Report_${r.from}_to_${r.to}` : `GO7_Report_${todayYmd()}`, sheets, 'EXPORT_FULL_REPORT', r ? r.from + ' → ' + r.to + ': ' + sheets.map(x => x.name + ' ' + x.rows.length).join(', ') : '');
};

// ---------------------------------------------------------------------------
// Bank detail
// ---------------------------------------------------------------------------
function bankActions(b) {
  const c = b.can, a = [];
  if (c.startUse && can('startUse')) a.push(html`<button class="btn ok" data-act="startUse" data-rec="${b.recordId}">▶️ ${t('startUse')}</button>`);
  if (c.stopUse && can('stopUse')) a.push(html`<button class="btn bad" data-act="stopUse" data-rec="${b.recordId}">🛑 ${t('stopUse')}</button>`);
  if (c.reuse && can('reuse')) a.push(html`<button class="btn" style="background:var(--violet)" data-act="reuse" data-rec="${b.recordId}">🔄 ${t('reuse')}</button>`);
  if (c.payback && can('payback')) a.push(html`<button class="btn gold" data-act="payback" data-rec="${b.recordId}">💰 ${t('payback')}</button>`);
  if (c.counterReceive && can('counterRec')) a.push(html`<button class="btn soft" data-act="counterRec" data-rec="${b.recordId}">📥 ${t('counterRec')}</button>`);
  if (c.counterReturn && can('counterRet')) a.push(html`<button class="btn soft" data-act="counterRet" data-rec="${b.recordId}">📤 ${t('counterRet')}</button>`);
  if (c.editStart && can('editStartDate')) a.push(html`<button class="btn ghost sm" data-act="editStart" data-rec="${b.recordId}">✏️ ${t('editStart')}</button>`);
  if (c.editStop && can('editStopDate')) a.push(html`<button class="btn ghost sm" data-act="editStop" data-rec="${b.recordId}">✏️ ${t('editStop')}</button>`);
  if (c.editStaffBill && can('editStaffBill')) a.push(html`<button class="btn ghost sm" data-act="editStaffBill" data-rec="${b.recordId}">✏️ ${t('editStaffBill')}</button>`);
  if (canEditBank() && !b.isRejected) a.push(html`<button class="btn ghost sm edit-bank" data-act="editBank" data-rec="${b.recordId}">🛠️ ${L('កែទិន្នន័យ', 'Edit data')}</button>`);
  if (canDeleteBank()) a.push(html`<button class="btn bad-ghost sm del-bank" data-act="deleteBank" data-rec="${b.recordId}">🗑️ ${L('លុប', 'Delete')}</button>`);
  return a;
}
function kvBox(label, v, fmt, wide) {
  const empty = v === '' || v === '-' || v === undefined;
  return html`<div class="${empty ? 'empty' : ''} ${wide ? 'wide-m' : ''}"><div class="k">${label}</div><div class="v">${empty ? '—' : hv(v, fmt)}</div></div>`;
}
function daysFmt(v) { const p = splitDays(v); return html`${p.main}${p.sub ? html`<div class="xs muted" style="font-weight:500">${p.sub.replace(/\s*\|\s*/g, ' • ')}</div>` : ''}`; }
// The life of one bank as 5 steps: Add → Start → Stop → Counter → Agent / Reuse
function bankFlow(b) {
  if (!b) return '';
  const first = (v) => (v && v !== '-') ? String(v).split('|')[0].trim() : '';
  const reused = b.hasBeenReused || b.isPhoneReused || b.counterStatus === 'Phone Reused';
  const st = b.status, cs = b.counterStatus;
  const started = !!first(b.startDate) || st === 'In Use' || st === 'Stopped';
  const stopped = st === 'Stopped';
  const recv = reused || cs === 'Counter Received' || cs === 'Returned to Agent';
  const done = reused || cs === 'Returned to Agent';
  const steps = [
    { ic: '➕', t: L('បញ្ចូល & Approve', 'Added & approved'), d: '', s: b.isRejected ? 'bad' : (st === 'Pending' ? 'cur' : 'done') },
    { ic: '▶️', t: 'Start Use', d: first(b.startDate), s: b.isRejected ? 'todo' : (started ? 'done' : (st === 'Approved' || st === 'Pending Start') ? 'cur' : 'todo') },
    { ic: '🛑', t: 'Stop Use', d: first(b.stopDate), s: stopped ? 'done' : (st === 'In Use' ? 'cur' : 'todo') },
    { ic: '📥', t: L('Counter ទទួល', 'Counter got it'), d: first(b.counterReceivedInfo), s: recv ? 'done' : (stopped ? 'cur' : 'todo') },
    { ic: reused ? '🔄' : '📤', t: reused ? 'Reuse' : L('ប្រគល់ Agent', 'Back to agent'), d: reused ? '' : first(b.returnInfo), s: done ? 'done' : (recv ? 'cur' : 'todo') }
  ];
  const owe = owedOf(b), debt = debtOf(b);
  return html`<div class="flow" role="list" aria-label="${L('ដំណើរការ', 'Progress')}">${steps.map((x, i) => html`<div class="fs ${x.s}" role="listitem"><div class="fs-dot">${x.s === 'done' ? '✓' : x.s === 'bad' ? '✕' : i + 1}</div><div class="fs-t">${x.ic} ${x.t}</div><div class="fs-d">${x.s === 'bad' ? L('Reject', 'Rejected') : (x.d || (x.s === 'cur' ? (i === 0 ? L('រង់ចាំ Approve', 'awaiting approval') : L('ជំហានបន្ទាប់', 'next step')) : ''))}</div></div>`)}</div>
    ${canCol('shortFloat') && canCol('amtPay') && debt ? html`<div class="flow-money ${owe > 0 ? 'bad' : 'ok'}">💸 ${L('បំណុល', 'Debt')} ${vnd(debt)} • ${L('បានសង', 'paid')} ${vnd(b.amtPay || 0)} • ${owe > 0 ? html`<b>${L('នៅជំពាក់ ', 'still owes ')}${vnd(owe)}</b>` : html`<b>✓ ${L('សងគ្រប់', 'fully paid')}</b>`}</div>` : ''}`;
}
function bankTimeline(b) {
  const ev = [];
  ev.push({ when: b.recordId, t: L('ចុះឈ្មោះធនាគារ', 'Bank registered'), cls: '' });
  if (b.startDate && b.startDate !== '-') ev.push({ when: b.startDate, t: L('ចាប់ផ្តើមប្រើ (Start Use)', 'Start use'), cls: 'ok' });
  if (b.billLog && b.billLog !== '-') String(b.billLog).split(/\n|\s\|\|\s|(?=\[\d{4}-\d{2}-\d{2})/).map(s => s.trim()).filter(Boolean).forEach(s => {
    const m = s.match(/^\[([^\]]+)\]\s*(.*)$/); ev.push({ when: m ? m[1] : '', t: '💵 ' + (m ? m[2] : s), cls: 'warn' });
  });
  if (b.stopDate && b.stopDate !== '-') ev.push({ when: b.stopDate, t: L('បញ្ឈប់ (Stop Use)', 'Stopped') + (debtOf(b) ? ' • ' + L('បំណុល', 'debt') + ' ' + vnd(debtOf(b)) : ''), cls: 'bad' });
  if (b.dateReturn && b.dateReturn !== '-') ev.push({ when: b.dateReturn, t: L('Staff ប្រគល់ទូរស័ព្ទ', 'Staff returned the phone'), cls: '' });
  if (b.counterReceivedInfo && b.counterReceivedInfo !== '-') ev.push({ when: b.counterReceivedInfo.split('|')[0], t: '📥 ' + L('Counter បានទទួល', 'Counter received') + ' — ' + b.counterReceivedInfo.split('|').slice(1).join('|'), cls: 'ok' });
  if (b.returnInfo && b.returnInfo !== '-') ev.push({ when: b.returnInfo.split('|')[0], t: '📤 ' + L('ប្រគល់ឱ្យ Agent', 'Returned to agent') + ' — ' + b.returnInfo.split('|').slice(1).join('|'), cls: 'ok' });
  (b.payLogs || []).forEach(p => ev.push({ when: p.payDate, t: `💰 Payback ${vnd(p.payAmount)} • ${L('នៅសល់', 'remaining')} ${vnd(p.remainingDebt)} • ${p.approvedBy}`, cls: 'ok' }));
  return html`<div class="timeline">${ev.map(e => html`<div class="tl ${e.cls}"><div class="when">${e.when}</div><div>${e.t}</div></div>`)}</div>`;
}
// v4.13.1: each cycle's photos download only when tapped (a phone can have many cycles).
// v4.13.2: every cycle waits for the tap, the current one too (user's choice); a photo already
// downloaded for the Photos section above shows at once from this phone's memory
function cyclesBlock(list) {
  if (!list || !list.length) return '';
  const open = S.ui.cycOpen || {};
  const photos = c => {
    const ph = c.photos || [], key = c.recordId + '#' + c.n;
    if (!ph.length || open[key]) return photoGrid(ph);   // no photos (says so), or opened by a tap
    return html`<button type="button" class="btn sm ghost cyc-show" data-act="cycPhotos" data-k="${key}">📷 ${L('មើលរូប', 'Show photos')} (${ph.length})</button><div class="cyc-ph" hidden>${photoGrid(ph, true)}</div>`;
  };
  return html`<div class="section-title"><h3>🔁 ${t('cycles')}</h3></div><div class="list">${list.map(c => html`<div class="card"><div class="card-b">
    <div class="row between wrap"><div class="b">#${c.n} ${c.isReuse ? '🔄 Reuse' : L('ដំបូង', 'First')} • <span class="mono">${c.recordId}</span></div>${stBadge(c.status)}</div>
    <div class="small muted" style="margin:6px 0 10px">${c.bankType} • ${c.bankName} • <span class="mono">${c.bankNumber}</span>${c.agent ? ' • ' + c.agent : ''} • ${c.startDate} → ${c.stopDate}</div>${photos(c)}</div></div>`)}</div>`;
}
ACTIONS.cycPhotos = (b) => {
  S.ui.cycOpen = Object.assign({}, S.ui.cycOpen, { [b.dataset.k]: true });   // stays open when the page redraws
  const box = b.nextElementSibling;
  b.remove();
  if (box) { box.hidden = false; photoWake(box); }
};
function viewBank(el, rec) {
  const b = bankByRec(rec);
  if (!b) { mount(el, html`${emptyBox('🔍', L('រកមិនឃើញធនាគារនេះ ឬអ្នកគ្មានសិទ្ធិមើល', 'Bank not found, or you cannot view it'))}<div class="row" style="justify-content:center"><button class="btn ghost" data-go="#/banks">← ${t('banks')}</button></div>`); return; }
  const acts = bankActions(b);
  const pendTypes = { ADD: L('បញ្ចូលថ្មី', 'New bank'), START: 'Start Use', REUSE: 'Reuse', PAYBACK: 'Payback' };
  mount(el, html`<button class="chip" data-act="back" style="margin-bottom:12px">← ${t('back')}</button>
    <div class="detail-head"><div class="row between wrap"><div class="row">${bankLogo(b)}<div><div class="b" style="font-size:18px">${b.bankName}</div><div class="muted small">${b.bankType} • ${b.recordId}</div></div></div>
      <div class="row wrap">${b.statusVisible ? stBadge(b.status) : ''}${b.billType ? billBadge(b.billType) : ''}</div></div>
      <div class="num-big" style="margin-top:12px">${b.bankNumber}</div>
      <div class="muted small">${agentVisible() ? html`🕵️ ${b.agent}${b.prevAgent && b.prevAgent !== '-' ? ' • ⏪ ' + b.prevAgent : ''} • ` : ''}👤 ${hv(b.staffInUse)} • 📊 ${hv(b.totalUse)}</div></div>
    ${b.pending.length ? html`<div class="banner warn" style="margin-top:14px">⏳ ${L('កំពុងរង់ចាំ Approve៖ ', 'Waiting for approval: ')}${b.pending.map(x => pendTypes[x] || x).join(', ')}${b.pendingPayback ? ' • ' + vnd(b.pendingPayback) : ''}
      ${can('inAppTgApprove') ? html` <button class="chip" data-go="#/approvals" style="margin-left:6px">${t('approvals')} →</button>` : ''}</div>` : ''}
    ${b.isRejected ? html`<div class="banner bad" style="margin-top:14px">⛔ ${L('ធនាគារនេះត្រូវបាន Reject', 'This bank was rejected')}</div>` : ''}
    ${missingBanner(b)}
    ${bankShareBox(b)}
    <div class="card flow-card"><div class="card-b">${bankFlow(b)}</div></div>
    ${acts.length ? html`<div class="actions" style="margin:14px 0">${acts}</div>` : html`<div style="height:14px"></div>`}
    <div class="bd-grid"><div class="bd-main">
      <div class="card"><div class="card-h"><h3>📋 ${t('details')}</h3></div><div class="card-b">
        <div class="kv-sec"><div class="kv-t">📅 ${L('ការប្រើប្រាស់', 'Usage')}</div><div class="kv">
          ${kvBox(t('startDate'), b.startDate)}${kvBox(t('stopDate'), b.stopDate)}${kvBox(t('count1M'), b.count1M, daysFmt)}${kvBox(t('totalUse'), b.totalUse, daysFmt)}</div></div>
        <div class="kv-sec"><div class="kv-t">💸 ${L('ប្រាក់ & Payback', 'Money & payback')}</div><div class="kv">
          ${kvBox(t('shortFloat'), b.shortFloat, v => html`${vnd(v)}<div class="xs muted" style="font-weight:500">${usd(v)}</div>`)}${kvBox(t('amtPay'), b.amtPay, vnd)}${kvBox(t('payCount'), b.payCount)}${kvBox(t('firstPay'), b.firstPay)}</div></div>
        <div class="kv-sec"><div class="kv-t">📱 ${L('ទូរស័ព្ទ & Counter', 'Phone & counter')}</div><div class="kv">
          ${kvBox(t('phone'), b.phoneModel, v => `${v} (${b.phoneColor}) • ${b.phoneId}`, true)}${kvBox(t('imei'), b.imei, v => html`<span class="mono">${v}</span>`, true)}
          ${kvBox(t('condition'), b.phoneCondition)}${kvBox(t('dateReturn'), b.dateReturn)}${kvBox(t('counterStatus'), b.counterStatus, v => stBadge(v))}</div></div>
      ${can('viewBillPeriods') && b.billPeriodsText ? html`<div class="banner info" style="margin:12px 0 0">💵 ${b.billPeriodsText}${b.billDaysSummary ? html`<br><b>${b.billDaysSummary}</b>` : ''}</div>` : ''}
      ${b.remark !== null && b.remark && b.remark !== '-' ? html`<div style="margin-top:12px"><div class="lbl">🗒️ ${t('remark')}</div><div class="small" style="white-space:pre-wrap;margin-top:4px">${can('viewRemarkDetail') ? b.remark : String(b.remark).slice(0, 160) + (String(b.remark).length > 160 ? '…' : '')}</div></div>` : ''}
      </div></div>
      ${notesCard(b)}
    </div>
    <div class="bd-side"><div class="card"><div class="card-h"><h3>🕒 ${t('timeline')}</h3></div><div class="card-b">${bankTimeline(b)}</div></div></div>
    <div class="bd-more">
      ${(b.photos || []).length ? html`<div class="section-title"><h3>📷 ${t('photos')}</h3></div>${photoGrid(b.photos)}` : ''}
      ${cyclesBlock(b.cycles)}
    </div></div>`);
}
// v4.16: the other banks on the same phone (shared phone), each one tappable
function shareLinks(list) { return html`<div class="sh-list">${list.map(x => html`<button type="button" class="chip sh-chip" data-go="#/bank/${encodeURIComponent(x.recordId)}">${bankIcon(x.bankType, 'bk-chip')}<span><b>${x.bankType}</b> <span class="mono">${x.bankNumber}</span></span><span class="xs muted">${stLabel(x.status)}${x.billType ? ' • ' + String(x.billType).replace(/ Bill$/, '') : ''}</span></button>`)}</div>`; }
function shareMaxOf(p) { return (p && p.shareMax) || ((S.data.settings || {}).sharedPhone || {}).max || 10; }
function bankShareBox(b) {
  if (!b.phoneId || b.phoneId === '-') return '';
  const others = banksOnPhone(b.phoneId, b.recordId);
  if (!others.length) return '';
  const p = phoneById(b.phoneId), max = shareMaxOf(p);
  const active = !b.isRejected && ACTIVE_ST.indexOf(b.status) >= 0;
  const n = others.length + (active ? 1 : 0);
  return html`<div class="share-box sh-detail"><div class="sh-h"><span>📱 <b>${L('ទូរស័ព្ទរួម ', 'Shared phone ')}${b.phoneId}</b>${p && agentVisible() && p.owner ? ' • ' + p.owner : ''}</span><span class="badge sh-n">${n} / ${max} ${L('ធនាគារ', 'banks')}</span></div>
    ${shareMeter(n, max)}
    <div class="xs muted" style="margin:8px 0 4px">${active ? L('មាននៅលើទូរស័ព្ទនេះផងដែរ៖', 'Also on this phone:') : L('នៅលើទូរស័ព្ទនេះនៅឡើយ (ទូរស័ព្ទនៅ In Use)៖', 'Still on this phone (the phone stays In Use):')}</div>${shareLinks(others)}</div>`;
}
function missingBanner(b) {
  if (!b.missing || !b.missing.length) return '';
  return html`<div class="banner warn miss-banner" style="margin-top:14px"><div class="grow"><div class="b">⚠️ ${L('ព័ត៌មានធនាគារនេះមិនទាន់គ្រប់', 'This bank\'s info is not complete')}</div>
    <div class="small">${L('ខ្វះ៖ ', 'Missing: ')}${missingNames(b.missing)} • ${L('ធនាគារប្រើបានធម្មតា — សូមបំពេញឱ្យបានឆាប់', 'The bank works normally — please complete it soon')}</div></div>
    ${b.can && b.can.addPhotos ? html`<button class="btn sm warn" data-act="bankPhotos" data-rec="${b.recordId}">${infoBtn(b.missing)}</button>` : ''}</div>`;
}
ACTIONS.back = () => { if (history.length > 1) history.back(); else go('#/banks'); };

// ---------------------------------------------------------------------------
// Approvals inbox (in-app approve / reject — same rules as Telegram)
// ---------------------------------------------------------------------------
const AP_TYPE = { ADD: ['➕ បញ្ចូលធនាគារថ្មី', '➕ New bank'], START: ['▶️ Start Use', '▶️ Start use'], REUSE: ['🔄 Reuse', '🔄 Reuse'], PAYBACK: ['💰 Agent Payback', '💰 Agent payback'] };
const AP_COLOR = { ADD: 'var(--primary)', START: 'var(--ok)', REUSE: 'var(--violet)', PAYBACK: 'var(--gold)' };
let apSeq = 0;
function viewApprovals(el, arg) {
  const scope = S.ui.apScope;
  mount(el, html`<div class="page-head"><div><h1>✅ ${t('approvals')}</h1><p>${L('Approve ឬ Reject ពីទីនេះ ឬពី Telegram — លទ្ធផលដូចគ្នា', 'Approve or reject here or in Telegram — same result')}</p></div>
    <div class="seg"><button class="${scope === 'pending' ? 'on' : ''}" data-act="apScope" data-s="pending">${t('pending')}${S.notif.pendingApprovals ? html` <span class="n">${S.notif.pendingApprovals}</span>` : ''}</button><button class="${scope === 'history' ? 'on' : ''}" data-act="apScope" data-s="history">${t('history')}</button></div></div>
    <div id="apList"></div>`);
  const box = $('#apList', el);
  const draw = (list, updating) => {
    S.ui.apCache = list;
    let bar = '';
    if (scope === 'history') {
      const per = S.ui.apPeriod || 'today', stamp = a => a.decidedAt || a.requestedAt;
      const srv = apSrvRange(per);   // the list already holds only that range → count only it
      bar = html`<div class="per-bar">${periodSeg('apPeriod', per, srv ? { custom: list.filter(a => inPeriod(stamp(a), per)).length } : periodCounts(list, stamp))}<span class="xs muted">${periodNote(per)}</span></div>`;
      list = list.filter(a => inPeriod(stamp(a), per));
      if (!list.length) return mount(box, html`${updating ? html`<div class="upd-row">${updatingTag()}</div>` : ''}${bar}${emptyPeriod(per, '', 'apPeriod')}`);
    }
    if (!list.length) return mount(box, emptyBox(scope === 'pending' ? '🎉' : '🗂️', scope === 'pending' ? L('គ្មានសំណើរង់ចាំ', 'No pending requests') : t('noData')));
    mount(box, html`${updating ? html`<div class="upd-row">${updatingTag()}</div>` : ''}${bar}<div class="list stagger">${list.map(apCard)}</div>`);
    hydratePhotos(box);
    if (arg && !S.ui.apFocused) {
      S.ui.apFocused = arg;
      const c = box.querySelector('.ap[data-ap="' + CSS.escape(arg) + '"]');
      if (c) { c.classList.add('flash'); setTimeout(() => c.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); }
    }
  };
  if (arg !== S.ui.apFocused) S.ui.apFocused = '';
  if (scope === 'pending' && Array.isArray(S.data.approvals)) {
    // already in the bootstrap and kept fresh by polling → no extra request, no waiting
    S.notif.pendingApprovals = S.data.approvals.length;
    return draw(S.data.approvals, false);
  }
  const hKey = apHistKey();
  if (scope === 'history' && S.ui.apHist && S.ui.apHistKey === hKey) draw(S.ui.apHist, true);
  else mount(box, skelList(3));
  const my = ++apSeq;
  const q = { scope };
  if (scope === 'history') { const sr = apSrvRange(S.ui.apPeriod || 'today'); if (sr) { q.from = sr.from; q.to = sr.to; } }
  api('approvals', q, { bg: true }).then(r => {
    if (my !== apSeq || !box.isConnected) return;
    if (scope === 'pending') { S.notif.pendingApprovals = r.pendingCount; updateBadges(); } else { S.ui.apHist = r.approvals; S.ui.apHistKey = hKey; }
    draw(r.approvals, false);
  }).catch(e => { if (box.isConnected && !(S.ui.apCache && S.ui.apCache.length)) mount(box, html`<div class="banner bad">${e.message}</div>`); });
}
// v4.12: From–To history comes from the server for exactly that range (older servers: the last 300, filtered here)
function apSrvRange(per) { return per === 'custom' && S.data && S.data.features && S.data.features.apRange ? periodRange('custom') : null; }
function apHistKey() { const r = apSrvRange(S.ui.apPeriod || 'today'); return r ? r.from + '|' + r.to : 'last'; }
function apCard(a) {
  const bk = a.bank || {};
  const pend = a.status === 'Pending';
  const multi = (a.type === 'ADD' || a.type === 'REUSE') && a.choices.length > 1;
  const photos = (a.photoLinks || []).filter(u => u && u !== '-').map((u, i) => ({ k: i === 0 ? 'addPhone' : 'addImei', url: u }));
  const pick = multi && S.ui.apPick && S.ui.apPick[a.id] !== undefined ? S.ui.apPick[a.id] : -1;
  return html`<div class="ap" data-ap="${a.id}" ${pick >= 0 ? raw('data-pick="' + pick + '"') : ''} style="border-left:4px solid ${AP_COLOR[a.type] || 'var(--border)'}">
    <div class="row between wrap"><span class="typ" style="color:${AP_COLOR[a.type]}">${L((AP_TYPE[a.type] || [a.type])[0], (AP_TYPE[a.type] || [a.type, a.type])[1])}</span>
      <span class="row">${a.legacy ? html`<span class="badge st-Pending">${t('legacy')}</span>` : ''}${pend ? stBadge('Pending') : html`<span class="badge ${a.decision === 'Approved' ? 'st-InUse' : 'st-Stopped'}">${a.decision || a.status}</span>`}</span></div>
    <div class="row">${bk.type ? bankIcon(bk.type, 'logo') : ''}
      <div class="grow"><div class="b">${bk.name || a.recordId}</div><div class="small muted"><span class="mono">${bk.number || ''}</span> • ${bk.type || ''} • <a href="#/bank/${encodeURIComponent(a.recordId)}">${a.recordId}</a></div></div></div>
    <div class="small" style="display:grid;gap:3px">
      ${bk.phoneModel ? html`<div>📱 ${bk.phoneModel} (${bk.phoneColor}) • ${bk.phoneId} • <span class="mono">${bk.imei}</span></div>` : ''}
      ${bk.agent ? html`<div>🕵️ ${bk.agent}${bk.prevAgent && bk.prevAgent !== '-' ? ' • ⏪ ' + bk.prevAgent : ''}</div>` : ''}
      ${bk.staff ? html`<div>👤 ${bk.staff} • ${bk.bill === 'Small Bill' ? '🪙 Small Bill' : '💎 Big Bill'}</div>` : ''}
      ${a.type === 'PAYBACK' ? html`<div class="b" style="color:var(--gold)">💵 ${vnd(a.amount)} • ${L('បំណុលបច្ចុប្បន្ន', 'Current debt')} ${vnd(bk.shortFloat)}${a.remark ? ' • ' + a.remark : ''}</div>` : ''}
      <div class="muted">🙋 ${t('requestedBy')} ${a.requestedBy} • ${a.requestedAt}</div>
      ${!pend ? html`<div class="muted">⚖️ ${t('decidedBy')} ${a.decidedBy || '-'} • ${a.decidedAt || ''}${a.note ? ' • ' + a.note : ''}</div>` : ''}
    </div>
    ${a.group && a.group.length ? html`<div class="ap-grp"><div class="xs muted">🏦 ${L('ឈ្មោះដូចគ្នា ទូរស័ព្ទតែមួយ — ', 'Same name, one phone — ')}${a.group.length + 1} ${L('ធនាគារ', 'banks')}${pend ? L(' • សម្រេចតែម្តង', ' • one decision for all') : ''}</div>
      <div class="sh-list">${[{ recordId: a.recordId, type: bk.type, number: bk.number }].concat(a.group).map(g => html`<button type="button" class="chip sh-chip" data-go="#/bank/${encodeURIComponent(g.recordId)}">${bankIcon(g.type || '?', 'bk-chip')}<span><b>${g.type}</b> <span class="mono">${g.number}</span></span><span class="xs muted">${g.recordId}</span></button>`)}</div></div>` : ''}
    ${a.missingPhotos && a.missingPhotos.length ? html`<div class="miss-line">⚠️ ${L('ខ្វះព័ត៌មាន៖ ', 'Missing info: ')}${missingNames(a.missingPhotos)} — ${L('អាចបន្ថែមពេលក្រោយ', 'can be added later')}</div>` : ''}
    ${photos.length ? photoGrid(photos) : ''}
    ${pend ? html`${multi ? html`<div><div class="lbl" style="margin-bottom:6px">${t('chooseAgent')}</div><div class="agent-pick">${a.choices.map((c, i) => html`<button class="chip ${pick === i ? 'on' : ''}" data-act="apPick" data-ap="${a.id}" data-i="${i}">${c}</button>`)}</div></div>` : ''}
      <div class="actions"><button class="btn ok" data-act="apDecide" data-ap="${a.id}" data-ok="1" ${multi && pick < 0 ? raw('disabled') : ''}>✓ ${apOkWord(a)}${multi ? (pick >= 0 ? ' • ' + a.choices[pick] : '') : (a.choices[0] && a.type !== 'PAYBACK' ? ' • ' + a.choices[0] : '')}</button>
      <button class="btn bad-ghost" data-act="apDecide" data-ap="${a.id}" data-ok="0">✕ ${t('reject')}${a.group && a.group.length ? ' ' + L('ទាំងអស់', 'all') : ''}</button></div>` : ''}
  </div>`;
}
function apOkWord(a) { return a && a.group && a.group.length ? L(`Approve ${a.group.length + 1} ធនាគារ`, `Approve ${a.group.length + 1} banks`) : t('approve'); }   // v4.17
ACTIONS.apScope = (b) => { S.ui.apScope = b.dataset.s; render(); };
ACTIONS.apPeriod = (b) => { S.ui.apPeriod = b.dataset.p; render(); };
ACTIONS.apPick = (b) => {
  const card = b.closest('.ap');
  $$('[data-act="apPick"]', card).forEach(x => x.classList.toggle('on', x === b));
  card.dataset.pick = b.dataset.i;
  (S.ui.apPick = S.ui.apPick || {})[b.dataset.ap] = parseInt(b.dataset.i, 10);
  const ok = $('[data-act="apDecide"][data-ok="1"]', card); ok.disabled = false; ok.textContent = '✓ ' + apOkWord((S.ui.apCache || []).find(x => x.id === b.dataset.ap)) + ' • ' + b.textContent;
};
ACTIONS.apDecide = (b) => {
  const card = b.closest('.ap');
  const a = (S.ui.apCache || []).find(x => x.id === b.dataset.ap);
  if (!a) return;
  const approve = b.dataset.ok === '1';
  const idx = card.dataset.pick !== undefined ? parseInt(card.dataset.pick, 10) : 0;
  const bk = a.bank || {};
  openModal({ title: approve ? '✓ ' + t('approve') : '✕ ' + t('reject'), render(m) {
    mount(m.body, html`<div class="bank-pill"><div class="grow"><div class="b">${L((AP_TYPE[a.type] || [a.type])[0], (AP_TYPE[a.type] || [a.type, a.type])[1])}</div><div class="small muted">${bk.type || ''} • <span class="mono">${bk.number || ''}</span> • ${a.recordId}</div></div></div>
      ${approve && a.choices[idx] && a.type !== 'PAYBACK' ? html`<div class="banner info">🕵️ ${a.choices[idx]}</div>` : ''}
      ${a.group && a.group.length ? html`<div class="banner ${approve ? 'ok' : 'warn'}">🏦 ${approve ? L(`Approve ទាំង ${a.group.length + 1} ធនាគារ (ទូរស័ព្ទតែមួយ)៖ `, `All ${a.group.length + 1} banks are approved (one phone): `) : L(`Reject ទាំង ${a.group.length + 1} ធនាគារ៖ `, `All ${a.group.length + 1} banks are rejected: `)}<b>${[bk.type + ' ' + bk.number].concat(a.group.map(g => g.type + ' ' + g.number)).join(' • ')}</b></div>` : ''}
      ${approve && a.type === 'PAYBACK' ? html`<div class="banner info">💵 ${vnd(a.amount)}</div>` : ''}
      ${!approve ? html`<div class="banner warn">${a.type === 'REUSE' ? L('Reject Reuse នឹងត្រឡប់ទិន្នន័យទៅដូចមុន (rollback)', 'Rejecting a reuse rolls the data back') : L('សំណើនេះនឹងត្រូវបដិសេធ', 'This request will be rejected')}</div>` : ''}
      ${actionPwdField()}`);
    submitFoot(m, approve ? '✓ ' + t('approve') : '✕ ' + t('reject'), approve ? 'ok' : 'bad', async () => {
      const r = await api('decide', { approvalId: a.id, approve, choiceIndex: idx, actionPassword: $('#f_actionPwd', m.body).value });
      doneMsg(m, r);
      // remove at once (no waiting for the next refresh)
      if (Array.isArray(S.data.approvals)) S.data.approvals = S.data.approvals.filter(x => x.id !== a.id);
      if (S.ui.apPick) delete S.ui.apPick[a.id];
      S.notif.pendingApprovals = Math.max(0, (S.notif.pendingApprovals || 1) - 1); S.ui.apHist = null; updateBadges();
      removeApCards([a.id]);
      loadData(true); pollNow();
    });
    setTimeout(() => $('#f_actionPwd', m.body).focus(), 50);
  } });
};

// ---------------------------------------------------------------------------
// Counter
// ---------------------------------------------------------------------------
function viewCounter(el) {
  const d = S.data;
  const live = d.banks.filter(b => !b.isRejected && b.status === 'Stopped' && !b.hasBeenReused && !b.isPhoneReused);
  const pending = live.filter(b => b.can.counterReceive && b.counterStatus !== 'Counter Received');
  const holding = live.filter(b => b.counterStatus === 'Counter Received' && b.can.counterReturn);
  const stockRet = can('counterRet') ? d.phones.filter(p => p.can.returnToAgent && (p.stockStatus === 'Available' || p.stockStatus === 'Damaged')) : [];
  const tabs = [];
  if (can('counterRec') || can('counterRet')) tabs.push({ id: 'pending', label: '📥 ' + t('waitingCounter'), n: pending.length });
  if (can('counterRet')) tabs.push({ id: 'holding', label: '🏢 ' + t('holding'), n: holding.length });
  if (stockRet.length) tabs.push({ id: 'stock', label: '📱 ' + L('ពីស្តុក', 'From stock'), n: stockRet.length });
  const cnCounts = periodCounts(d.counterLogs, c => c.date || c.timestamp);
  if (can('viewCounterHistory')) tabs.push({ id: 'history', label: '🗂️ ' + t('returnedLog'), n: cnCounts[S.ui.cnPeriod || 'today'] });
  if (!tabs.length) return mount(el, emptyBox('🔒', L('គ្មានសិទ្ធិ', 'No permission')));
  if (!tabs.some(x => x.id === S.ui.counterTab)) S.ui.counterTab = tabs[0].id;
  const tab = S.ui.counterTab;
  let body;
  const q = S.ui.counterQuery || '';
  if (tab === 'pending' || tab === 'holding') {
    const list = (tab === 'pending' ? pending : holding).filter(b => matchQ(q, [b.recordId, b.bankNumber, b.bankName, b.bankType, b.imei || '', b.phoneId || '', b.agent || '']));
    body = list.length ? html`<div class="list">${list.map(b => html`<div class="item item-act" style="cursor:default">${bankLogo(b)}<div class="grow">
      <div class="t1 ellipsis">${b.bankName} • <span class="mono">${b.bankNumber}</span></div>
      <div class="t2">📱 ${hv(b.phoneModel)} (${b.phoneColor}) • ${b.phoneId} • <span class="mono">${hv(b.imei)}</span>${agentVisible() ? ' • ' + b.agent : ''}</div>
      <div class="t2">🛑 ${hv(b.stopDate)}${b.dateReturn && b.dateReturn !== '-' ? ' • 📆 ' + b.dateReturn : ''} • ${stBadge(b.counterStatus === '-' ? 'Pending Counter' : b.counterStatus)}</div></div>
      <div class="right">${tab === 'pending' && can('counterRec') && b.can.counterReceive ? html`<button class="btn sm" data-act="counterRec" data-rec="${b.recordId}">📥 ${t('counterRec')}</button>` : ''}
      ${can('counterRet') && b.can.counterReturn ? html`<button class="btn sm soft" data-act="counterRet" data-rec="${b.recordId}">📤 ${t('counterRet')}</button>` : ''}
      <button class="chip" data-go="#/bank/${encodeURIComponent(b.recordId)}">${t('details')}</button></div></div>`)}</div>` : emptyBox('✨', L('គ្មានទូរស័ព្ទរង់ចាំ', 'Nothing waiting'));
  } else if (tab === 'stock') {
    const list = stockRet.filter(p => matchQ(q, [p.phoneId, p.model, p.imei || '', p.owner || '']));
    body = html`<div class="banner info">${L('ប្រគល់ទូរស័ព្ទពីស្តុកដៃ Staff ទៅ Agent (ត្រូវការរូប 4)', 'Return a phone from staff stock to its agent (4 photos)')}</div>
      <div class="list">${list.map(p => html`<div class="item item-act" style="cursor:default"><div class="logo" style="background:var(--info)">📱</div><div class="grow"><div class="t1">${p.model} (${p.color}) • ${p.phoneId}</div><div class="t2"><span class="mono">${hv(p.imei)}</span>${p.owner ? ' • ' + p.owner : ''} • ${stBadge(p.stockStatus)}</div></div>
      <div class="right"><button class="btn sm soft" data-act="counterRetStock" data-ph="${p.phoneId}">📤 ${t('counterRet')}</button></div></div>`)}</div>`;
  } else {
    const per = S.ui.cnPeriod || 'today';
    const list = d.counterLogs.filter(c => inPeriod(c.date || c.timestamp, per) && matchQ(q, [c.recordId, c.bankNumber, c.bankName, c.imei || '', c.model, c.handledBy, c.agent || '']));
    const perBar = html`<div class="per-bar">${periodSeg('cnPeriod', per, cnCounts)}<span class="xs muted">${periodNote(per)}</span></div>`;
    body = list.length ? html`${perBar}<div class="list">${list.slice(0, 200).map(c => html`<div class="card"><div class="card-b">
      <div class="row between wrap"><div class="b">${c.action === 'Counter Received' ? '📥' : '📤'} ${stLabel(c.action)} • <span class="mono">${c.recordId}</span></div><span class="xs muted mono">${c.timestamp}</span></div>
      <div class="small muted" style="margin:4px 0 8px">${c.bankType} ${c.bankName} • <span class="mono">${c.bankNumber}</span>${c.agent ? ' • ' + c.agent : ''} • 📱 ${c.model} (${c.color}) • <span class="mono">${hv(c.imei)}</span> • ${c.condition} • ${L('ដោយ', 'by')} ${c.handledBy}</div>
      ${c.note && c.note !== '-' ? html`<div class="small" style="margin-bottom:8px">📝 ${c.note}</div>` : ''}${c.photos.length ? photoGrid(c.photos) : ''}</div></div>`)}</div>${list.length > 200 ? html`<div class="xs muted" style="text-align:center;margin-top:10px">${L('បង្ហាញ 200 ដំបូង — ប្រើការស្វែងរក', 'Showing the first 200 — use search')}</div>` : ''}`
      : html`${perBar}${emptyPeriod(per, q, 'cnPeriod')}`;
  }
  mount(el, html`<div class="page-head"><div><h1>🏢 ${t('counter')}</h1><p>${L('ទទួលទូរស័ព្ទពី Staff និងប្រគល់ឱ្យ Agent', 'Receive phones from staff and return them to agents')}</p></div></div>
    <div class="chips" style="margin-bottom:12px">${tabs.map(x => html`<button class="chip ${tab === x.id ? 'on' : ''}" data-act="counterTab" data-t="${x.id}">${x.label} <span class="n">${x.n}</span></button>`)}</div>
    <div class="toolbar"><div class="search"><span class="ic">🔍</span><input class="input" id="cnQ" type="search" placeholder="${t('search')}" value="${q}"></div></div>
    <div id="cnBody">${body}</div>`);
  const qi = $('#cnQ', el); let tmr;
  qi.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { S.ui.counterQuery = qi.value.trim(); render(); const n = $('#cnQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); });
}
ACTIONS.counterTab = (b) => { S.ui.counterTab = b.dataset.t; render(); };
ACTIONS.cnPeriod = (b) => { S.ui.cnPeriod = b.dataset.p; render(); };
function periodNote(p) { const r = periodRange(p); return p === 'all' ? L('គ្រប់ពេល', 'all time') : (r.from === r.to ? r.from : r.from + ' → ' + r.to); }
ACTIONS.rngQuick = (b) => { const q = quickRange(b.dataset.k); setCustomRange(q[0], q[1]); const box = b.closest('.rng'); if (box) rangeApply(box); };
// empty list for a period: offer the next wider one
function emptyPeriod(p, q, act) {
  const wider = { today: 'yesterday', yesterday: 'month', month: 'all', custom: 'all' }[p];
  return html`<div class="empty"><div class="ic">🗓️</div><div>${q ? L('រកមិនឃើញ', 'Nothing found') : L('គ្មានទិន្នន័យ ', 'Nothing for ') + periodLabel(p).toLowerCase()}</div>
    ${wider ? html`<button type="button" class="btn ghost sm" style="margin-top:10px" data-act="${act}" data-p="${wider}">${L('មើល ', 'Show ')}${periodLabel(wider)} →</button>` : ''}</div>`;
}

// ---------------------------------------------------------------------------
// Phone stock
// ---------------------------------------------------------------------------
const STOCK_FILTERS = [['all', 'all'], ['Available', 'Available'], ['Returned to Agent', 'Returned to Agent'], ['In Use', 'In Use'], ['Damaged', 'Damaged'], ['Offset', 'Offset'], ['Rejected', 'Rejected']];
function viewStock(el) {
  const d = S.data, ph = d.phones, st = d.stock;
  const f = S.ui.stockFilter;
  mount(el, html`<div class="page-head"><div><h1>📱 ${t('stock')}</h1><p>${ph.length} ${L('គ្រឿង', 'phones')}</p></div>
    <div class="actions">${can('phoneInvAdd') ? html`<button class="btn" data-act="addPhone">➕ ${t('addPhone')}</button>` : ''}${can('exportPhone') ? html`<button class="btn ghost" data-act="exportPhones">⬇️ ${t('export')}</button>` : ''}</div></div>
    <div class="kpis kpi-filter" style="margin-bottom:14px">
      ${[['Available', 'tone-info', '🔵', st.staff], ['Returned to Agent', 'tone-violet', '🟣', st.agent], ['In Use', 'tone-ok', '🟢', st.inUse], ['Damaged', 'tone-bad', '🔴', st.damaged]].map(([id, tone, ic, n]) => html`<button class="kpi ${tone} ${f === id ? 'on' : ''}" data-act="stockFilter" data-f="${f === id ? 'all' : id}" aria-pressed="${f === id ? 'true' : 'false'}"><div class="k"><span class="ic">${ic}</span>${stLabel(id)}</div><div class="v">${n}</div>${f === id ? html`<div class="s">✓ ${L('កំពុងបង្ហាញ • ចុចម្តងទៀតដើម្បីមើលទាំងអស់', 'Showing • tap again for all')}</div>` : id === 'Damaged' && (st.offset || st.rejected) ? html`<div class="s">Offset ${st.offset} • Rejected ${st.rejected}</div>` : ''}</button>`)}</div>
    <div class="toolbar"><div class="search"><span class="ic">🔍</span><input class="input" id="stQ" type="search" placeholder="${t('search')}" value="${S.ui.stockQuery}"></div></div>
    ${f === 'all' && !ph.some(p => p.stockStatus === 'Offset' || p.stockStatus === 'Rejected') ? '' : html`<div class="chips" style="margin-bottom:12px">${STOCK_FILTERS.filter(([id]) => id === 'all' || ((id === 'Offset' || id === 'Rejected') && (id === f || ph.some(p => p.stockStatus === id)))).map(([id]) => html`<button class="chip ${f === id ? 'on' : ''}" data-act="stockFilter" data-f="${id}">${id === 'all' ? t('all') : stLabel(id)} <span class="n">${id === 'all' ? ph.length : ph.filter(p => p.stockStatus === id).length}</span></button>`)}</div>`}
    <div id="stList"></div>`);
  const draw = () => {
    const list = ph.filter(p => f === 'all' || p.stockStatus === f).filter(p => matchQ(S.ui.stockQuery, [p.phoneId, p.model, p.color, p.imei || '', p.owner || '', p.bankNumber, p.bankName, p.recordId].concat((p.shareBanks || []).map(x => x.bankNumber + ' ' + x.bankType)))).slice().reverse();
    const box = $('#stList', el);
    if (!list.length) return mount(box, emptyBox('📭'));
    mount(box, html`<div class="list">${list.slice(0, 300).map(p => html`<button class="item" data-act="phoneDetail" data-ph="${p.phoneId}">
      <div class="logo" style="background:${p.stockStatus === 'Damaged' ? 'var(--bad)' : p.stockStatus === 'In Use' ? 'var(--ok)' : p.stockStatus === 'Returned to Agent' ? 'var(--violet)' : p.excluded ? 'var(--muted)' : 'var(--info)'}">📱</div>
      <div class="grow"><div class="t1 ellipsis">${p.model} <span class="muted">(${p.color})</span> • <span class="mono">${p.phoneId}</span></div>
      <div class="t2 ellipsis"><span class="mono">${hv(p.imei)}</span>${p.owner ? ' • ' + t('owner') + ': ' + p.owner : ''}${p.isCrossAgentUse ? ' • ⚠️ ' + p.usingAgent : ''}${(p.shareBanks || []).length > 1 ? ' • 🏦 ' + p.shareBanks.map(x => x.bankType).join(', ') : p.bankNumber && p.bankNumber !== '-' ? ' • 🏦 ' + p.bankNumber : ''}</div></div>
      <div class="right">${stBadge(p.stockStatus)}${(p.shareBanks || []).length > 1 ? html`<span class="badge sh-badge">🏦×${p.shareBanks.length}</span>` : ''}<span class="xs muted">${p.condition}</span></div></button>`)}</div>`);
  };
  let tmr;
  $('#stQ', el).addEventListener('input', (e) => { clearTimeout(tmr); tmr = setTimeout(() => { S.ui.stockQuery = e.target.value.trim(); draw(); }, 150); });
  draw();
}
ACTIONS.stockFilter = (b) => { S.ui.stockFilter = b.dataset.f; render(); };
function phoneSheet() {
  const rows = S.data.phones.map(p => [p.phoneId, p.owner, p.usingAgent, p.model, p.color, p.imei, p.condition, p.stockStatus, p.bankType, p.bankName, p.bankNumber, p.recordId, p.receivedDate, p.returnedDate, p.history, p.remark, p.details].map(numOrBlank));
  return { name: L('ស្តុកទូរស័ព្ទ', 'Phone stock'), title: 'GO/7 Bank — ' + L('ស្តុកទូរស័ព្ទ', 'Phone stock'), sub: xlSub(rows.length + ' ' + L('គ្រឿង', 'phones')), header: ['Phone ID', 'Owner', 'Using Agent', 'Model', 'Color', 'IMEI', 'Condition', 'Stock Status', 'Bank Type', 'Bank Name', 'Bank Number', 'Record ID', 'Received', 'Returned', 'History', 'Remark', 'Details'], rows, tab: '0EA5E9' };
}
ACTIONS.exportPhones = () => { const sp = phoneSheet(); downloadBook(`GO7_PhoneStock_${todayYmd()}`, [sp], 'EXPORT_PHONE_STOCK', sp.rows.length + ' rows'); };
function phoneActions(p) {
  const c = p.can, a = [];
  if (c.markDamaged && canAny(['invDamaged', 'phoneInvManage'])) a.push(html`<button class="btn bad sm" data-act="phoneStatus" data-ph="${p.phoneId}" data-mode="damaged">🔴 ${t('markDamaged')}</button>`);
  if (c.restore && canAny(['phoneInvManage', 'invToStaff'])) a.push(html`<button class="btn ok sm" data-act="phoneStatus" data-ph="${p.phoneId}" data-mode="restore">🛠️ ${t('restore')}</button>`);
  if (c.moveToAvailable && canAny(['invToStaff', 'phoneInvManage'])) a.push(html`<button class="btn soft sm" data-act="phoneStatus" data-ph="${p.phoneId}" data-mode="toStaff">🔵 ${t('toStaff')}</button>`);
  if (c.returnToAgent && canAny(['invReturnAgent', 'phoneInvManage'])) a.push(html`<button class="btn sm" style="background:var(--violet)" data-act="phoneStatus" data-ph="${p.phoneId}" data-mode="toAgent">📤 ${t('returnAgent')}</button>`);
  if (c.returnToAgent && can('counterRet') && (p.stockStatus === 'Available' || p.stockStatus === 'Damaged')) a.push(html`<button class="btn ghost sm" data-act="counterRetStock" data-ph="${p.phoneId}">📸 ${L('ប្រគល់ (Counter 4 រូប)', 'Return (counter, 4 photos)')}</button>`);
  if (c.offset && canAny(['invOffset', 'phoneInvManage'])) a.push(html`<button class="btn ghost sm" data-act="offsetPhone" data-ph="${p.phoneId}">🔄 ${t('offsetPhone')}</button>`);
  return a;
}
function phoneShareBox(p) {
  const list = p.shareBanks || [];
  if (p.stockStatus !== 'In Use' || (list.length < 2 && !p.shareable)) return '';
  const max = shareMaxOf(p), n = list.length;
  return html`<div class="share-box sh-detail" style="margin-bottom:14px"><div class="sh-h"><span>📱 <b>${L('ទូរស័ព្ទរួម', 'Shared phone')}</b>${p.owner ? ' • ' + p.owner : ''}</span><span class="badge sh-n">${n} / ${max} ${L('ធនាគារ', 'banks')}</span></div>
    ${shareMeter(n, max)}<div class="xs muted" style="margin:8px 0 4px">${p.shareable ? L('អាចដាក់បន្ថែម ', 'Can take ') + (max - n) + L(' ធនាគារទៀត (Add bank → 📱 Shared phone)', ' more (Add bank → 📱 Shared phone)') : L('ពេញហើយ', 'Full')}</div>${shareLinks(list)}</div>`;
}
ACTIONS.phoneDetail = (b) => {
  const p = phoneById(b.dataset.ph); if (!p) return;
  openModal({ title: '📱 ' + p.phoneId, size: 'wide', render(m) {
    const acts = phoneActions(p);
    mount(m.body, html`<div class="row between wrap" style="margin-bottom:12px"><div><div class="b" style="font-size:17px">${p.model} (${p.color})</div><div class="mono small muted">${hv(p.imei)}</div></div><div class="row">${stBadge(p.stockStatus)}<span class="badge st-${p.condition === 'Damaged' ? 'Damaged' : 'Available'}">${p.condition}</span></div></div>
      ${p.isCrossAgentUse ? html`<div class="banner warn">⚠️ ${L('ទូរស័ព្ទរបស់ ', 'Phone of ')}${p.owner}${L(' កំពុងប្រើដោយ ', ' is used by ')}${p.usingAgent}</div>` : ''}
      ${acts.length ? html`<div class="actions" style="margin-bottom:14px">${acts}</div>` : ''}
      ${phoneShareBox(p)}
      <div class="kv">${kvBox(t('owner'), p.owner)}${kvBox(L('Agent កំពុងប្រើ', 'Using agent'), p.usingAgent)}${kvBox(L('ធនាគារ', 'Bank'), `${p.bankType} ${p.bankName} (${p.bankNumber})`)}
        ${kvBox('Record', p.recordId)}${kvBox(L('ស្ថានភាពធនាគារ', 'Bank status'), p.linkedBankStatus)}${kvBox(L('ថ្ងៃទទួល', 'Received'), p.receivedDate)}${kvBox(L('ថ្ងៃប្រគល់', 'Returned'), p.returnedDate)}</div>
      <div style="margin-top:12px" class="small"><div class="lbl">🔗 ${t('history')}</div><div style="margin:4px 0 10px">${p.history}</div><div class="lbl">📝 ${t('remark')}</div><div style="white-space:pre-wrap;margin-top:4px">${p.details !== '-' ? p.details : p.remark}</div></div>
      ${p.photos.length ? html`<div class="section-title"><h3>📷 ${t('photos')}</h3></div>${photoGrid(p.photos)}` : ''}${cyclesBlock(p.cycles)}
      ${p.recordId && p.recordId !== '-' && bankByRec(p.recordId) ? html`<div style="margin-top:14px"><button class="btn ghost" data-go="#/bank/${encodeURIComponent(p.recordId)}">🏦 ${L('មើលធនាគារ', 'Open bank')} ${p.recordId}</button></div>` : ''}`);
    mount(m.foot, html`<button class="btn ghost" data-close>${t('close')}</button>`);
    hydratePhotos(m.body);
  } });
};

// ---------------------------------------------------------------------------
// Monthly roster
// ---------------------------------------------------------------------------
function monthOptions() {
  const set = {}; const now = new Date();
  for (let i = 0; i < 6; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); set[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')] = true; }
  (S.data.rosterMonths || []).forEach(n => { const m = n.match(/^Roster_(\d{4})_(\d{2})$/); if (m) set[m[1] + '-' + m[2]] = true; });
  return Object.keys(set).sort().reverse();
}
// v4.19.2: pick a year, then a month of that year ("12 · December")
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function rosterMonthLabel(ym) { const n = parseInt(String(ym).slice(5, 7), 10); return String(ym).slice(5, 7) + ' · ' + (MONTH_FULL[n - 1] || ''); }
let rosterSeq = 0;
function viewRoster(el) {
  const months = monthOptions();
  if (!S.ui.rosterMonth || months.indexOf(S.ui.rosterMonth) < 0) S.ui.rosterMonth = months[0];
  const years = months.map(m => m.slice(0, 4)).filter((y, i, a) => a.indexOf(y) === i);
  const year = S.ui.rosterMonth.slice(0, 4);
  const inYear = months.filter(m => m.slice(0, 4) === year);
  // v4.22.1: an Agent picker, like the Banks page (only for a role that may see the agent). Nothing changes until 🔍 Search
  const agents = agentVisible() ? bankAgentList(S.data.banks) : [];
  const known = a => agents.find(x => x.toLowerCase() === String(a || '').toLowerCase()) || '';
  S.ui.rosterAgent = known(S.ui.rosterAgent);
  const dr = S.ui.rosterDraft || {};   // picked or typed, not searched yet: stays after a background refresh
  const dAgent = typeof dr.agent === 'string' ? known(dr.agent) : S.ui.rosterAgent;
  const dQ = typeof dr.q === 'string' ? dr.q : (S.ui.rosterQ || '');
  const notYet = dAgent !== S.ui.rosterAgent || dQ.trim() !== (S.ui.rosterQ || '');
  mount(el, html`<div class="page-head"><div><h1>📅 ${t('roster')}</h1><p>${L('គណនាផ្ទាល់ពីទិន្នន័យ • ចុចលើធនាគារ ដើម្បីមើលព័ត៌មាន', 'Calculated live • tap a bank to see its details')}</p></div>
    <div class="actions rs-pick"><select class="input rs-year" id="rsYear" aria-label="${L('ឆ្នាំ', 'Year')}">${years.map(y => html`<option value="${y}" ${y === year ? raw('selected') : ''}>${y}</option>`)}</select>
    <select class="input rs-month" id="rsMonth" aria-label="${L('ខែ', 'Month')}">${inYear.map(m => html`<option value="${m}" ${m === S.ui.rosterMonth ? raw('selected') : ''}>${rosterMonthLabel(m)}</option>`)}</select>
    ${can('exportRoster') ? html`<button class="btn ghost" data-act="exportRoster">⬇️ ${t('export')}</button>` : ''}
    ${rosterRefreshOn() ? html`<button class="btn ghost" data-act="rosterRefresh" title="${L('សរសេរ tab Roster ទាំងអស់ក្នុង Sheet ឡើងវិញ', 'Write every Roster tab in the Sheet again')}">🔄 ${L('Update Roster sheet', 'Update Roster sheet')}</button>` : ''}</div></div>
    <div class="rs-tools ${agents.length ? 'with-ag' : ''}">
      ${agents.length ? html`<label class="bt-sel ag-sel ${S.ui.rosterAgent ? 'on' : ''}" for="rsAgent"><span class="bt-sel-ic" aria-hidden="true">👥</span>
        <select class="input" id="rsAgent" aria-label="${t('agent')}"><option value="">${L('Agent ទាំងអស់', 'All agents')}</option>${agents.map(a => html`<option value="${a}" ${a === dAgent ? raw('selected') : ''}>${a}</option>`)}</select><span class="bt-sel-car" aria-hidden="true">▾</span></label>` : ''}
      <div class="search grow"><span class="ic">🔍</span><input class="input" id="rsQ" type="search" enterkeyhint="search" placeholder="${L('ស្វែងរក ធនាគារ លេខ ឈ្មោះ Agent…', 'Search bank, number, name, agent…')}" value="${dQ}"></div>
      <button class="btn bank-go ${notYet ? 'pulse' : ''}" id="rsGo" type="button">🔍 ${L('ស្វែងរក', 'Search')}</button>
      <div class="seg"><button type="button" class="${rosterView() === 'cards' ? 'on' : ''}" data-act="rosterView" data-v="cards">🗂️ ${L('កាត', 'Cards')}</button><button type="button" class="${rosterView() === 'table' ? 'on' : ''}" data-act="rosterView" data-v="table">🗓️ ${L('តារាង', 'Table')}</button></div></div>
    <div class="legend" style="margin-bottom:10px"><span><i style="background:var(--roster-b)"></i>B = Big Bill</span><span><i style="background:var(--roster-s)"></i>S = Small Bill</span><span><i style="background:var(--roster-x)"></i>X / XS = ${L('ថ្ងៃ Stop', 'Stop day')}</span></div>
    <div id="rsFound" class="bank-found hidden" aria-live="polite"></div>
    <div id="rsBody"></div>`);
  const pickedAgent = () => { const x = $('#rsAgent', el); return x ? x.value : ''; };
  const search = () => {
    S.ui.rosterAgent = pickedAgent(); S.ui.rosterQ = $('#rsQ', el).value.trim(); S.ui.rosterDraft = null;
    try { $('#rsQ', el).blur(); } catch (e) {}
    render();
  };
  // a picked or typed value that is not searched yet is marked: Search still has to be pressed
  const dirty = () => {
    const changed = pickedAgent() !== S.ui.rosterAgent || $('#rsQ', el).value.trim() !== (S.ui.rosterQ || '');
    S.ui.rosterDraft = changed ? { agent: pickedAgent(), q: $('#rsQ', el).value } : null;
    $('#rsGo', el).classList.toggle('pulse', changed);
  };
  $('#rsGo', el).addEventListener('click', search);
  $('#rsQ', el).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
  $('#rsQ', el).addEventListener('input', dirty);
  if (agents.length) $('#rsAgent', el).addEventListener('change', dirty);
  $('#rsMonth', el).addEventListener('change', (e) => { S.ui.rosterMonth = e.target.value; S.ui.rosterScroll = undefined; render(); });
  // another year → the same month there if it is in the list, else that year's newest month
  $('#rsYear', el).addEventListener('change', (e) => {
    const y = e.target.value, list = months.filter(m => m.slice(0, 4) === y), same = y + S.ui.rosterMonth.slice(4);
    S.ui.rosterMonth = list.indexOf(same) >= 0 ? same : list[0]; S.ui.rosterScroll = undefined; render();
  });
  const box = $('#rsBody', el);
  const month = S.ui.rosterMonth;
  const cached = S.ui.rosterCache[month];
  if (cached) drawRoster(box, cached.r, true); else mount(box, skelTable(10));
  if (cached && cached.ver === S.dataVer && Date.now() - cached.at < 60000) { const u = $('.upd-row', box); if (u) u.remove(); return; }
  const my = ++rosterSeq;
  api('roster', { month }, { bg: !!cached }).then(r => {
    if (my !== rosterSeq || !box.isConnected) return;
    S.ui.rosterCache[month] = { r, at: Date.now(), ver: S.dataVer };
    drawRoster(box, r, false);
  }).catch(e => { if (box.isConnected && !cached) mount(box, html`<div class="banner bad">${e.message}</div>`); });
}
function rosterView() { return S.ui.rosterView || (window.innerWidth <= 960 ? 'cards' : 'table'); }
ACTIONS.rosterView = (b) => { S.ui.rosterView = b.dataset.v; S.ui.rosterScroll = undefined; render(); };
// v4.20: the server writes only the Roster tabs that changed; Admin / Manager can ask it to write every tab again
// (shown only when the server is v4.20+, which sends features.rosterRefresh)
function rosterRefreshOn() { return isAdminMgr() && !!(S.data && S.data.features && S.data.features.rosterRefresh); }
ACTIONS.rosterRefresh = async (b) => {
  busy(b, true);
  try { const r = await api('rosterRefresh', {}); toast(msg(r && r.message) || L('Roster sheet នឹងត្រូវបានសរសេរឡើងវិញក្នុង 5 នាទី', 'Roster sheet will be updated within 5 minutes'), 'ok'); }
  catch (e) { toast(e.message, 'bad'); }
  finally { busy(b, false); }
};
function rosterCount(days) { const c = { B: 0, S: 0, X: 0 }; days.forEach(v => { if (v === 'B') c.B++; else if (v === 'S') c.S++; else if (v === 'X' || v === 'XS') c.X++; }); return c; }
// v4.22.1: what the list shows now, with one tap to see everything again
function rosterFound(n) {
  const box = $('#rsFound'); if (!box) return;
  const ag = S.ui.rosterAgent, q = S.ui.rosterQ;
  box.className = 'bank-found' + (ag || q ? '' : ' hidden');
  if (!ag && !q) return;
  mount(box, html`<span class="bf-t">🔎 <b>${n}</b> ${L('ធនាគារ', n === 1 ? 'bank' : 'banks')}${ag ? html` • <b>${ag}</b>` : ''}${q ? html` • “${q}”` : ''}</span><button type="button" class="chip" id="rsClr">✕ ${L('សម្អាត', 'Clear')}</button>`);
  $('#rsClr', box).addEventListener('click', () => { S.ui.rosterAgent = ''; S.ui.rosterQ = ''; S.ui.rosterDraft = null; render(); });
}
function drawRoster(box, r, updating) {
    S.ui.rosterData = r;
    if (!r.rows.length) { rosterFound(0); return mount(box, emptyBox('📅')); }
    const q = S.ui.rosterQ || '';
    const rows = banksOfAgent(r.rows, S.ui.rosterAgent).filter(x => matchQ(q, [x.recordId, x.bankType, x.bankNumber, x.bankName, x.agent || '', x.staff || '']));
    const days = Array.from({ length: r.daysInMonth }, (_, i) => i + 1);
    const now = pnhNow(); const isCur = now.y === r.year && now.m === r.month;
    const tot = rosterCount([].concat.apply([], rows.map(x => x.days)));
    const sum = html`<div class="rs-sum"><span><b>${rows.length}</b> ${L('ធនាគារ', 'banks')}</span><span><i class="sw B"></i><b>${tot.B}</b> ${L('ថ្ងៃ Big', 'Big days')}</span><span><i class="sw S"></i><b>${tot.S}</b> ${L('ថ្ងៃ Small', 'Small days')}</span>${tot.X ? html`<span><i class="sw X"></i><b>${tot.X}</b> Stop</span>` : ''}</div>`;
    rosterFound(rows.length);
    if (!rows.length) { mount(box, html`${sum}${emptyBox('🔍', L('រកមិនឃើញ', 'No match'))}`); return; }
    if (rosterView() === 'cards') {
      // v4.20.1: Nº = position in the list shown (1, 2, 3 … after a search too)
      mount(box, html`${sum}<div class="rs-cards">${rows.map((x, i) => { const p = splitDays(x.monthDays); const c = rosterCount(x.days); return html`<button type="button" class="rs-card" data-act="rosterBank" data-rec="${x.recordId}" style="${x.color ? '--rc:' + x.color : ''}">
        <div class="rs-ch"><span class="bk-no" aria-label="Nº ${i + 1}">${i + 1}</span>${bankIcon(x.bankType, 'logo')}
          <div class="grow"><div class="b ellipsis">${x.bankType} • <span class="mono">${x.bankNumber}</span></div><div class="xs muted ellipsis">${x.bankName}${agentVisible() && x.agent ? ' • ' + x.agent : ''}${x.staff ? ' • 👤 ' + x.staff : ''}</div></div>
          <div class="rs-num"><b>${p.main}</b><span>${L('ខែនេះ', 'this month')}</span></div></div>
        <div class="rs-strip" style="grid-template-columns:repeat(${x.days.length},minmax(0,1fr))">${x.days.map((v, i) => html`<i class="${v || 'none'} ${isCur && i + 1 === now.d ? 'today' : ''}" title="${i + 1}${v ? ' • ' + v : ''}"></i>`)}</div>
        <div class="rs-cf"><span>▶️ ${hv(x.startDate)}${x.stopDate ? ' → 🛑 ' + x.stopDate : ''}</span><span class="mono">B ${c.B} • S ${c.S}${c.X ? ' • X ' + c.X : ''}</span><span class="rs-go">${L('មើល', 'View')} ›</span></div>
      </button>`; })}</div>`);
      if (updating) box.insertAdjacentHTML('afterbegin', rv(html`<div class="upd-row">${updatingTag()}</div>`));
      return;
    }
    const dow = d => ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(r.year, r.month - 1, d).getDay()];
    mount(box, html`${sum}<div class="roster-wrap"><table class="roster"><thead><tr><th class="sticky rs-no">Nº</th><th class="sticky rs-bk">${t('banks')} (${rows.length})</th>${days.map(d => html`<th class="${isCur && d === now.d ? 'today' : ''}">${d}<br><span class="xs">${dow(d)}</span></th>`)}<th>${t('count1M')}</th><th>${t('totalUse')}</th><th>${t('staffInUse')}</th>${agentVisible() ? html`<th>${t('agent')}</th>` : ''}</tr></thead>
      <tbody>${rows.map((x, i) => html`<tr class="rs-row" data-act="rosterBank" data-rec="${x.recordId}" title="${L('ចុចដើម្បីមើលព័ត៌មាន', 'Tap to see details')}"><td class="sticky rs-no">${i + 1}</td><td class="sticky rs-bk" style="${x.color ? 'box-shadow:inset 4px 0 0 ' + x.color : ''}"><span class="rs-bank b">${x.bankType} • ${x.bankNumber} <span class="rs-i">ⓘ</span></span><div class="xs muted ellipsis" style="max-width:200px">${x.bankName} • ${hv(x.startDate)}${x.stopDate ? ' → ' + x.stopDate : ''}</div></td>
        ${x.days.map(v => html`<td class="d ${v}">${v}</td>`)}<td class="sum">${useCell(x.monthDays)}</td><td class="sum">${useCell(x.totalDays)}</td><td class="sum">${hv(x.staff)}</td>${agentVisible() ? html`<td class="sum">${hv(x.agent)}</td>` : ''}</tr>`)}</tbody></table></div>`);
    if (updating) box.insertAdjacentHTML('afterbegin', rv(html`<div class="upd-row">${updatingTag()}</div>`));
    const w = $('.roster-wrap', box);
    if (S.ui.rosterScroll !== undefined) w.scrollLeft = S.ui.rosterScroll;
    else if (isCur) { const th = $('th.today', w); if (th) w.scrollLeft = Math.max(0, th.offsetLeft - w.clientWidth / 2); }
    w.addEventListener('scroll', () => { S.ui.rosterScroll = w.scrollLeft; }, { passive: true });
}
// Roster: tap a bank → a popup with its month at a glance (no page jump)
// "27d (Big:27d | Small:0d)" -> { main: '27d', sub: 'Big:27d | Small:0d' }
function splitDays(v) {
  const m = String(v == null ? '' : v).match(/^\s*([^()]*?)\s*\((.*)\)\s*$/);
  return m ? { main: m[1] || '0', sub: m[2] } : { main: hv(v), sub: '' };
}
ACTIONS.rosterBank = (el) => {
  const r = S.ui.rosterData; if (!r) return;
  const x = r.rows.find(y => y.recordId === el.dataset.rec); if (!x) return;
  const b = bankByRec(x.recordId);
  const cnt = { B: 0, S: 0, X: 0 };
  x.days.forEach(v => { if (v === 'B') cnt.B++; else if (v === 'S') cnt.S++; else if (v === 'X' || v === 'XS') cnt.X++; });
  const ym = r.year + '-' + String(r.month).padStart(2, '0');
  const lead = new Date(r.year, r.month - 1, 1).getDay();
  const now = pnhNow(); const isCur = now.y === r.year && now.m === r.month;
  const dows = LANG === 'en' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : ['អា', 'ច', 'អ', 'ពុ', 'ព្រ', 'សុ', 'ស'];
  const DL = { B: 'Big Bill', S: 'Small Bill', X: L('ថ្ងៃ Stop', 'Stop day'), XS: L('ថ្ងៃ Stop (Small)', 'Stop day (small)') };
  openModal({ title: '📅 ' + x.bankType + ' • ' + x.bankNumber, size: 'lg', render(m) {
    mount(m.body, html`<div class="rs-pop">
      <div class="bank-pill">${bankIcon(x.bankType, 'logo')}
        <div class="grow"><div class="b">${x.bankName}</div><div class="small muted mono">${x.bankNumber} • ${x.recordId}</div></div>${b && b.statusVisible ? stBadge(b.status) : ''}${b && b.billType ? billBadge(b.billType) : ''}</div>
      ${b ? html`<div class="flow-wrap">${bankFlow(b)}</div>` : ''}
      <div class="rs-stats">
        ${[[('📅 ' + L('ថ្ងៃប្រើ ខែ ', 'Days used in ') + monthLabel(ym)), x.monthDays], ['📊 ' + t('totalUse'), x.totalDays]].map(([k, v]) => { const p = splitDays(v); return html`<div class="rs-stat"><span class="k">${k}</span><b>${p.main}</b>${p.sub ? html`<span class="xs muted">${p.sub}</span>` : ''}</div>`; })}
      </div>
      <div class="rs-cal" role="grid" aria-label="${ym}">${dows.map(d => html`<div class="rs-dow">${d}</div>`)}${Array.from({ length: lead }, () => html`<div class="rs-d empty"></div>`)}
        ${x.days.map((v, i) => html`<div class="rs-d ${v || 'none'} ${isCur && i + 1 === now.d ? 'today' : ''}" title="${ym}-${String(i + 1).padStart(2, '0')}${v ? ' • ' + (DL[v] || v) : ''}"><span class="n">${i + 1}</span><span class="c">${v || ''}</span></div>`)}</div>
      <div class="legend" style="margin:10px 0 4px"><span><i style="background:var(--roster-b)"></i>B = Big Bill <b class="mono">(${cnt.B})</b></span><span><i style="background:var(--roster-s)"></i>S = Small Bill <b class="mono">(${cnt.S})</b></span><span><i style="background:var(--roster-x)"></i>X / XS = ${L('ថ្ងៃ Stop', 'Stop day')} <b class="mono">(${cnt.X})</b></span></div>
      <div class="kv" style="margin-top:12px">${kvBox(t('startDate'), x.startDate)}${kvBox(t('stopDate'), x.stopDate || '-')}${kvBox(t('staffInUse'), x.staff)}${agentVisible() ? kvBox(t('agent'), x.agent) : ''}
        ${b ? html`${kvBox(t('phone'), b.phoneModel, v => `${v} (${b.phoneColor})`)}${kvBox(t('counterStatus'), b.counterStatus, v => stBadge(v))}${canCol('shortFloat') && b.shortFloat ? kvBox(t('shortFloat'), b.shortFloat, vnd) : ''}` : ''}</div>
    </div>`);
    mount(m.foot, html`${b ? html`<button class="btn ghost" data-act="rosterOpenBank" data-rec="${x.recordId}">📄 ${L('ទំព័រធនាគារពេញ', 'Full bank page')}</button>` : ''}<button class="btn" data-close>✓ ${t('close')}</button>`);
  } });
};
ACTIONS.rosterOpenBank = (el) => { closeAllModals(); go('#/bank/' + encodeURIComponent(el.dataset.rec)); };
ACTIONS.exportRoster = () => {
  const r = S.ui.rosterData; if (!r) return;
  const days = Array.from({ length: r.daysInMonth }, (_, i) => String(i + 1));
  const ag = S.ui.rosterAgent;   // v4.22.1: with an agent searched, the file holds that agent only, and its name says so
  downloadSheet(`GO7_Roster_${r.year}_${String(r.month).padStart(2, '0')}${ag ? '_' + ag.replace(/[^\p{L}\p{N}]+/gu, '_') : ''}`, 'Roster ' + r.year + '-' + String(r.month).padStart(2, '0'), ['Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Prev Agent', 'Start Date', 'Stop Date'].concat(days, ['1 Month Use', 'Total Use', 'Staff In Use', 'Bill Type']),
    banksOfAgent(r.rows, ag).map(x => [x.recordId, x.bankType, x.bankName, x.bankNumber, x.agent, x.prevAgent, x.startDate, x.stopDate].concat(x.days, [x.monthDays, x.totalDays, x.staff, x.bill]).map(numOrBlank)), 'EXPORT_ROSTER', { freezeCols: 4, sub: ag || '' });
};

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
const REP_STATUS = { all: b => true, inUse: b => b.status === 'In Use', stopped: b => b.status === 'Stopped', waiting: b => b.status !== 'In Use' && b.status !== 'Stopped',
  debt: b => debtOf(b) > 0, owed: b => owedOf(b) > 0 };
const REP_LABEL = { all: ['ធនាគារទាំងអស់', 'All banks'], inUse: ['កំពុងប្រើ', 'In use'], stopped: ['បានឈប់', 'Stopped'], waiting: ['រង់ចាំ', 'Waiting'], debt: ['បំណុលសរុប', 'Debt in total'], owed: ['នៅជំពាក់', 'Still owed'] };
function repBanks() { return S.data.banks.filter(b => !b.isRejected); }
function repGroupKey(b) { return agentVisible() ? (b.agent || '-') : (b.bankType || '-'); }
// v4.12: Reports for a date range (From – To) — what happened between the two dates.
//   All = the numbers right now (as before). Any other period = banks used / started / stopped,
//   short float of the banks stopped, paybacks made, and what is still owed — in that range.
function repPer() { const p = S.ui.repPer || 'all'; return PERIODS.some(x => x[0] === p) ? p : 'all'; }
function repRange() { const p = repPer(); return p === 'all' ? null : periodRange(p); }
ACTIONS.repPeriod = (b) => { S.ui.repPer = b.dataset.p; render({ soft: true }); };
const REP_P = {
  pUsed: (b, r) => isYmdStr(b.startDate) && b.startDate <= r.to && (!isYmdStr(b.stopDate) || b.stopDate >= r.from),
  pStart: (b, r) => inRange(b.startDate, r),
  pStop: (b, r) => inRange(b.stopDate, r),
  pDebt: (b, r) => inRange(b.stopDate, r) && debtOf(b) > 0,
  pPaid: (b, r) => repPaidIn(b, r) > 0,
  pOwed: (b, r) => inRange(b.stopDate, r) && owedOf(b) > 0
};
Object.assign(REP_LABEL, { pUsed: ['បានប្រើក្នុងរយៈពេលនេះ', 'Used in this period'], pStart: ['បាន Start', 'Started'], pStop: ['បាន Stop', 'Stopped'],
  pDebt: ['បំណុលសរុប', 'Debt in total'], pPaid: ['បានសង', 'Paid back'], pOwed: ['នៅជំពាក់', 'Still owed'] });
function repPays(r) { return ((S.data && S.data.payLogs) || []).filter(p => inRange(p.payDate, r)); }
function repPaidIn(b, r) { return ((S.data && S.data.payLogs) || []).filter(p => p.recordId === b.recordId && inRange(p.payDate, r)).reduce((s, p) => s + (Number(p.payAmount) || 0), 0); }
function repPayKey(p) { return agentVisible() ? (p.agent || '-') : (p.bankType || '-'); }
// numbers for a range, by agent (or bank type) and in total
function repPeriodData(r) {
  const banks = repBanks(), pays = repPays(r);
  const by = {}, sum = { pUsed: 0, pStart: 0, pStop: 0, debt: 0, nDebt: 0, paid: 0, nPaid: pays.length, owed: 0, nOwed: 0 };
  const g = k => (by[k] = by[k] || { pUsed: 0, pStart: 0, pStop: 0, owed: 0, paid: 0 });
  banks.forEach(b => {
    const k = repGroupKey(b), stop = REP_P.pStop(b, r);
    if (REP_P.pUsed(b, r)) { g(k).pUsed++; sum.pUsed++; }
    if (REP_P.pStart(b, r)) { g(k).pStart++; sum.pStart++; }
    if (stop) { g(k).pStop++; sum.pStop++; }
    if (REP_P.pDebt(b, r)) { sum.debt += debtOf(b); sum.nDebt++; }
    if (REP_P.pOwed(b, r)) { g(k).owed += owedOf(b); sum.owed += owedOf(b); sum.nOwed++; }
  });
  pays.forEach(p => { const a = Number(p.payAmount) || 0; g(repPayKey(p)).paid += a; sum.paid += a; });
  return { by, sum, pays, keys: Object.keys(by).sort() };
}
function viewReports(el) {
  const d = S.data, per = repPer(), r = repRange();
  const canX = can('exportBank') || (can('exportPhone') && d.phones.length);
  const sheets = canX ? fullReportSheets(r) : [];
  mount(el, html`<div class="page-head"><div><h1>📊 ${t('reports')}</h1><p>${r ? html`📅 <b>${periodNote(per)}</b> • ` : html`${d.today} • `}${L('ចុចលើលេខណាមួយ ដើម្បីមើលធនាគារ និង Flow', 'Tap any number to see the banks and their flow')}</p></div>
    <div class="actions">${canX ? html`<button class="btn rep-dl" data-act="exportReport">📥 ${r ? html`${L('ទាញយក Report (Excel) ', 'Download report (Excel) ')}<span class="nowrap">${periodNote(per)}</span>` : L('ទាញយក Report ទាំងអស់ (Excel)', 'Download full report (Excel)')}</button>` : ''}</div></div>
    <div class="per-bar rep-per">${periodSeg('repPeriod', per, null)}<span class="xs muted">${r ? L('អ្វីដែលកើតឡើងក្នុងរយៈពេលនេះ', 'What happened in this period') : L('តួលេខឥឡូវនេះ', 'Numbers right now')}</span></div>
    ${canX && sheets.length ? html`<div class="banner info rep-note">📗 ${L('ឯកសារ Excel តែមួយ មាន Sheet ដាច់ៗ៖ ', 'One Excel file with separate sheets: ')}<b>${sheets.map(x => x.name).join(' • ')}</b></div>` : ''}
    ${r ? repPeriodBody(r) : repNowBody()}`);
}
function repNowBody() {
  const banks = repBanks();
  const showAg = agentVisible();
  const by = {};
  banks.forEach(b => {
    const k = repGroupKey(b);
    const o = by[k] = by[k] || { total: 0, inUse: 0, stopped: 0, waiting: 0, debt: 0, paid: 0 };
    o.total++; if (b.status === 'In Use') o.inUse++; else if (b.status === 'Stopped') o.stopped++; else o.waiting++;
    o.debt += b.shortFloat || 0; o.paid += b.amtPay || 0;
  });
  const keys = Object.keys(by).sort();
  const debtRows = banks.filter(b => (b.shortFloat || 0) > 0 || (b.amtPay || 0) > 0).sort((a, b) => (b.shortFloat || 0) - (a.shortFloat || 0));
  const money = canCol('shortFloat');
  const sumDebt = money ? banks.reduce((x, b) => x + (b.shortFloat || 0), 0) : 0;
  const sumPaid = money && canCol('amtPay') ? banks.reduce((x, b) => x + (b.amtPay || 0), 0) : null;
  const tile = (k, tone, ic, v, sub) => html`<button type="button" class="kpi tone-${tone}" data-act="repList" data-s="${k}" data-g=""><div class="k"><span class="ic">${ic}</span>${L(REP_LABEL[k][0], REP_LABEL[k][1])}</div><div class="v"${typeof v === 'string' ? raw(' style="font-size:20px"') : ''}>${v}</div><div class="s">${sub} <span class="rep-go">›</span></div></button>`;
  const cnt = (k, f, n) => n ? html`<button type="button" class="rep-n" data-act="repList" data-s="${f}" data-g="${k}">${n}</button>` : html`<span class="muted">0</span>`;
  return html`${can('viewBanksReport') ? html`<div class="kpis rep-kpis">
      ${tile('all', 'info', '🏦', banks.length, L('ចុចមើលបញ្ជី', 'tap to list'))}
      ${tile('inUse', 'ok', '▶️', banks.filter(REP_STATUS.inUse).length, L('ធនាគារកំពុងប្រើ', 'banks in use'))}
      ${tile('waiting', 'warn', '⏳', banks.filter(REP_STATUS.waiting).length, L('រង់ចាំ Approve / Start', 'awaiting approval / start'))}
      ${tile('stopped', 'violet', '🛑', banks.filter(REP_STATUS.stopped).length, L('បានឈប់', 'stopped'))}
      ${sumPaid !== null ? tile('debt', 'bad', '💸', vnd(sumDebt + sumPaid), L('បានសង ', 'paid ') + vnd(sumPaid)) : ''}
      ${money ? tile('owed', 'gold', '⚠️', vnd(sumDebt), banks.filter(REP_STATUS.owed).length + L(' ធនាគារនៅជំពាក់', ' banks still owe')) : ''}</div>
    <div class="card"><div class="card-h"><h3>🏦 ${showAg ? L('សង្ខេបតាម Agent', 'Summary by agent') : L('សង្ខេបតាមប្រភេទធនាគារ', 'Summary by bank type')}</h3><span class="xs muted">${L('ចុចលេខ = បញ្ជីធនាគារ', 'tap a number = list of banks')}</span></div>
      <div class="tbl-wrap" style="border:0;box-shadow:none"><table class="tbl rep-tbl"><thead><tr><th>${showAg ? t('agent') : t('bankType')}</th><th class="r">${t('all')}</th><th class="r">${stLabel('In Use')}</th><th class="r">${stLabel('Stopped')}</th><th class="r">${t('pending')}</th>${money ? html`<th class="r">${L('នៅជំពាក់ (Short Float)', 'Short float (still owed)')}</th>` : ''}${canCol('amtPay') ? html`<th class="r">${t('amtPay')}</th>` : ''}</tr></thead>
      <tbody>${keys.map(k => html`<tr class="rep-row" data-act="repList" data-s="all" data-g="${k}" tabindex="0"><td class="b">${k} <span class="rep-go">›</span></td><td class="r mono">${cnt(k, 'all', by[k].total)}</td><td class="r mono">${cnt(k, 'inUse', by[k].inUse)}</td><td class="r mono">${cnt(k, 'stopped', by[k].stopped)}</td><td class="r mono">${cnt(k, 'waiting', by[k].waiting)}</td>${money ? html`<td class="r mono">${by[k].debt ? html`<button type="button" class="rep-n" data-act="repList" data-s="owed" data-g="${k}">${vnd(by[k].debt)}</button>` : vnd(0)}</td>` : ''}${canCol('amtPay') ? html`<td class="r mono">${vnd(by[k].paid)}</td>` : ''}</tr>`)}</tbody></table></div></div>` : ''}
    ${can('viewDetailReport') && money ? html`<div class="section-title"><h3>💸 ${L('របាយការណ៍បំណុល / ការសង', 'Debt / payback report')}</h3><span class="small muted">${debtRows.length} • ${L('ចុចជួរ = Flow', 'tap a row = flow')}</span></div>
      ${debtRows.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Record</th><th>${t('bankType')}</th><th>${t('bankNumber')}</th>${showAg ? html`<th>${t('agent')}</th>` : ''}<th>${t('stopDate')}</th><th class="r">${L('នៅជំពាក់ (Short Float)', 'Short float (still owed)')}</th><th class="r">${t('amtPay')}</th><th class="r">${t('payCount')}</th><th>${t('firstPay')}</th></tr></thead>
      <tbody>${debtRows.map(b => html`<tr data-act="bankQuick" data-rec="${b.recordId}" tabindex="0"><td class="mono">${b.recordId}</td><td>${b.bankType}</td><td class="mono">${b.bankNumber}</td>${showAg ? html`<td>${b.agent}</td>` : ''}<td class="mono">${hv(b.stopDate)}</td><td class="r mono" style="color:var(--bad)">${vnd(b.shortFloat)}</td><td class="r mono" style="color:var(--ok)">${hv(b.amtPay, vnd)}</td><td class="r mono">${hv(b.payCount)}</td><td class="mono">${hv(b.firstPay)}</td></tr>`)}</tbody></table></div>` : emptyBox('✨')}` : ''}
    ${!can('viewBanksReport') && !can('viewDetailReport') ? emptyBox('📊', L('ប្រើប៊ូតុងខាងលើដើម្បីទាញយក', 'Use the buttons above to download')) : ''}`;
}
function repPeriodBody(r) {
  const showAg = agentVisible(), money = canCol('shortFloat'), paidOk = canCol('amtPay');
  const dateOk = canCol('startDate') && canCol('stopDate');
  const P = repPeriodData(r), s = P.sum;
  const tile = (k, tone, ic, v, sub) => html`<button type="button" class="kpi tone-${tone}" data-act="repList" data-s="${k}" data-g=""><div class="k"><span class="ic">${ic}</span>${L(REP_LABEL[k][0], REP_LABEL[k][1])}</div><div class="v"${typeof v === 'string' ? raw(' style="font-size:20px"') : ''}>${v}</div><div class="s">${sub} <span class="rep-go">›</span></div></button>`;
  const cnt = (k, f, n) => n ? html`<button type="button" class="rep-n" data-act="repList" data-s="${f}" data-g="${k}">${n}</button>` : html`<span class="muted">0</span>`;
  const rows = REP_ROWS_P(r);
  return html`${!dateOk ? html`<div class="banner warn">🔒 ${L('Role របស់អ្នកមើល Start / Stop Date មិនបាន', 'Your role cannot see start / stop dates, so only paybacks are counted for a period.')}</div>` : ''}
    ${can('viewBanksReport') ? html`<div class="kpis rep-kpis">
      ${dateOk ? html`${tile('pUsed', 'info', '🏦', s.pUsed, L('ធនាគារកំពុងប្រើនៅពេលណាមួយ', 'in use at some time in it'))}
      ${tile('pStart', 'ok', '▶️', s.pStart, L('Start Date ក្នុងរយៈពេល', 'start date in this period'))}
      ${tile('pStop', 'violet', '🛑', s.pStop, L('Stop Date ក្នុងរយៈពេល', 'stop date in this period'))}
      ${money && paidOk ? tile('pDebt', 'bad', '💸', vnd(s.debt), s.nDebt + L(' ធនាគារ Stop', s.nDebt === 1 ? ' stopped bank' : ' stopped banks')) : ''}` : ''}
      ${paidOk ? tile('pPaid', 'ok', '✅', vnd(s.paid), s.nPaid + L(' ដង', s.nPaid === 1 ? ' payment' : ' payments')) : ''}
      ${dateOk && money ? tile('pOwed', 'gold', '⚠️', vnd(s.owed), s.nOwed + L(' ធនាគារនៅជំពាក់', s.nOwed === 1 ? ' bank still owes' : ' banks still owe')) : ''}</div>
    <div class="card"><div class="card-h"><h3>🏦 ${showAg ? L('សង្ខេបតាម Agent', 'Summary by agent') : L('សង្ខេបតាមប្រភេទធនាគារ', 'Summary by bank type')}</h3><span class="xs muted">${periodNote(repPer())}</span></div>
      ${P.keys.length ? html`<div class="tbl-wrap" style="border:0;box-shadow:none"><table class="tbl rep-tbl"><thead><tr><th>${showAg ? t('agent') : t('bankType')}</th>${dateOk ? html`<th class="r">${L('បានប្រើ', 'Used')}</th><th class="r">Start</th><th class="r">Stop</th>${money ? html`<th class="r">${L('នៅជំពាក់ (Short Float)', 'Short float (still owed)')}</th>` : ''}` : ''}${paidOk ? html`<th class="r">${L('បានសង', 'Paid back')}</th>` : ''}</tr></thead>
      <tbody>${P.keys.map(k => { const o = P.by[k]; return html`<tr class="rep-row" data-act="repList" data-s="pUsed" data-g="${k}" tabindex="0"><td class="b">${k} <span class="rep-go">›</span></td>${dateOk ? html`<td class="r mono">${cnt(k, 'pUsed', o.pUsed)}</td><td class="r mono">${cnt(k, 'pStart', o.pStart)}</td><td class="r mono">${cnt(k, 'pStop', o.pStop)}</td>${money ? html`<td class="r mono">${o.owed ? html`<button type="button" class="rep-n" data-act="repList" data-s="pOwed" data-g="${k}">${vnd(o.owed)}</button>` : vnd(0)}</td>` : ''}` : ''}${paidOk ? html`<td class="r mono">${o.paid ? html`<button type="button" class="rep-n" data-act="repList" data-s="pPaid" data-g="${k}">${vnd(o.paid)}</button>` : vnd(0)}</td>` : ''}</tr>`; })}</tbody></table></div>` : html`<div class="card-b">${emptyBox('🗓️', L('គ្មានអ្វីក្នុងរយៈពេលនេះ', 'Nothing in this period'))}</div>`}</div>` : ''}
    ${can('viewDetailReport') && money ? html`<div class="section-title"><h3>💸 ${L('បំណុល / ការសង ក្នុងរយៈពេល', 'Debt / payback in this period')}</h3><span class="small muted">${rows.length} • ${L('ចុចជួរ = Flow', 'tap a row = flow')}</span></div>
      ${rows.length ? html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Record</th><th>${t('bankType')}</th><th>${t('bankNumber')}</th>${showAg ? html`<th>${t('agent')}</th>` : ''}<th>${t('stopDate')}</th>${paidOk ? html`<th class="r">${L('បំណុលសរុប', 'Debt in total')}</th><th class="r">${L('សងក្នុងរយៈពេល', 'Paid in period')}</th><th class="r">${L('សងសរុប', 'Paid in total')}</th>` : ''}<th class="r">${L('នៅជំពាក់', 'Still owed')}</th></tr></thead>
      <tbody>${rows.map(x => { const b = x.b; return html`<tr data-act="bankQuick" data-rec="${b.recordId}" tabindex="0"><td class="mono">${b.recordId}</td><td>${b.bankType}</td><td class="mono">${b.bankNumber}</td>${showAg ? html`<td>${b.agent}</td>` : ''}<td class="mono">${hv(b.stopDate)}</td>${paidOk ? html`<td class="r mono">${vnd(debtOf(b))}</td><td class="r mono" style="color:var(--ok)">${vnd(x.paidIn)}</td><td class="r mono">${hv(b.amtPay, vnd)}</td>` : ''}<td class="r mono" style="color:var(--bad)">${vnd(b.shortFloat)}</td></tr>`; })}</tbody></table></div>` : emptyBox('✨', L('គ្មានបំណុល ឬការសងក្នុងរយៈពេលនេះ', 'No debt or payback in this period'))}` : ''}
    ${paidOk && P.pays.length && (can('viewDetailReport') || can('viewBanksReport')) ? html`<div class="section-title"><h3>💰 ${L('ការសងក្នុងរយៈពេល', 'Paybacks in this period')}</h3><span class="small muted">${P.pays.length} • ${vnd(s.paid)}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('ថ្ងៃសង', 'Pay date')}</th><th>Record</th><th>${t('bankType')}</th><th>${t('bankNumber')}</th>${showAg ? html`<th>${t('agent')}</th>` : ''}<th class="r">${L('ទឹកប្រាក់', 'Amount')}</th><th class="r">${L('នៅសល់', 'Remaining')}</th><th>${L('Approve ដោយ', 'Approved by')}</th></tr></thead>
      <tbody>${P.pays.slice().sort((a, b) => String(b.payDate).localeCompare(String(a.payDate))).slice(0, 300).map(p => html`<tr data-act="bankQuick" data-rec="${p.recordId}" tabindex="0"><td class="mono">${p.payDate}</td><td class="mono">${p.recordId}</td><td>${p.bankType}</td><td class="mono">${p.bankNumber}</td>${showAg ? html`<td>${hv(p.agent)}</td>` : ''}<td class="r mono" style="color:var(--ok)">${vnd(p.payAmount)}</td><td class="r mono">${vnd(p.remainingDebt)}</td><td class="small">${p.approvedBy || '-'}</td></tr>`)}</tbody></table></div>
      ${P.pays.length > 300 ? html`<div class="xs muted" style="text-align:center;margin-top:8px">${L('បង្ហាញ 300 — ទាញយក Excel ដើម្បីមើលទាំងអស់', 'Showing 300 — download the Excel file for all')}</div>` : ''}` : ''}
    ${!can('viewBanksReport') && !can('viewDetailReport') ? emptyBox('📊', L('ប្រើប៊ូតុងខាងលើដើម្បីទាញយក', 'Use the buttons above to download')) : ''}`;
}
// debt / payback rows for a range: banks stopped in it with debt, or paid something in it
function REP_ROWS_P(r) {
  return repBanks().map(b => ({ b, paidIn: repPaidIn(b, r) })).filter(x => REP_P.pDebt(x.b, r) || x.paidIn > 0)
    .sort((a, b) => (b.b.shortFloat || 0) - (a.b.shortFloat || 0));
}
// a list of the banks behind a number (popup) — tap one to see its flow
ACTIONS.repList = (el, e) => {
  if (e && e.target.closest('.rep-n') && e.target.closest('.rep-n') !== el) return;
  const sk = el.dataset.s, rr = REP_P[sk] ? repRange() : null;
  if (REP_P[sk] && !rr) return;
  const f = rr ? (b => REP_P[sk](b, rr)) : (REP_STATUS[sk] || REP_STATUS.all), g = el.dataset.g || '';
  const list = repBanks().filter(b => f(b) && (!g || repGroupKey(b) === g));
  const title = (g ? g + ' • ' : '') + L(REP_LABEL[sk] ? REP_LABEL[sk][0] : '', REP_LABEL[sk] ? REP_LABEL[sk][1] : '') + (rr ? ' • ' + periodNote(repPer()) : '') + ' (' + list.length + ')';
  openModal({ title: '📊 ' + title, size: 'lg', render(m) {
    const draw = (q) => {
      const rows = list.filter(b => matchQ(q, [b.recordId, b.bankNumber, b.bankName, b.bankType, b.agent || '', b.staffInUse || '']));
      mount($('#rlBody', m.body), rows.length ? html`<div class="list">${rows.map(b => bankItem(b, true))}</div>` : emptyBox('🔍', L('រកមិនឃើញ', 'No match')));
    };
    mount(m.body, html`${list.length > 6 ? html`<div class="search" style="margin-bottom:10px"><span class="ic">🔍</span><input class="input" id="rlQ" type="search" placeholder="${t('search')}"></div>` : ''}<div id="rlBody"></div>`);
    draw('');
    const q = $('#rlQ', m.body); if (q) q.addEventListener('input', () => draw(q.value.trim()));
    mount(m.foot, html`<button class="btn" data-close>✓ ${t('close')}</button>`);
  } });
};
// one bank at a glance: flow + money + phone, without leaving the page
function bankQuick(rec) {
  const b = bankByRec(rec); if (!b) return toast(L('រកមិនឃើញធនាគារនេះ', 'Bank not found'), 'warn');
  openModal({ title: '🏦 ' + b.bankType + ' • ' + b.bankNumber, size: 'lg', render(m) {
    mount(m.body, html`${bankPill(b)}
      <div class="flow-wrap">${bankFlow(b)}</div>
      <div class="kv-sec"><div class="kv-t">📅 ${L('ការប្រើប្រាស់', 'Usage')}</div><div class="kv">${kvBox(t('startDate'), b.startDate)}${kvBox(t('stopDate'), b.stopDate)}${kvBox(t('count1M'), b.count1M, daysFmt)}${kvBox(t('totalUse'), b.totalUse, daysFmt)}${kvBox(t('staffInUse'), b.staffInUse)}${agentVisible() ? kvBox(t('agent'), b.agent) : ''}</div></div>
      ${canCol('shortFloat') ? html`<div class="kv-sec"><div class="kv-t">💸 ${L('ប្រាក់ & Payback', 'Money & payback')}</div><div class="kv">${kvBox(t('shortFloat'), b.shortFloat, vnd)}${kvBox(t('amtPay'), b.amtPay, vnd)}${kvBox(t('payCount'), b.payCount)}${kvBox(t('firstPay'), b.firstPay)}</div></div>` : ''}
      ${(b.payLogs || []).length ? html`<div class="kv-sec"><div class="kv-t">💰 ${t('paybacks')}</div><div class="timeline">${b.payLogs.map(p => html`<div class="tl ok"><div class="when">${p.payDate}</div><div>${vnd(p.payAmount)} • ${L('នៅសល់', 'remaining')} ${vnd(p.remainingDebt)}${p.approvedBy ? ' • ' + p.approvedBy : ''}</div></div>`)}</div></div>` : ''}
      <div class="kv-sec"><div class="kv-t">📱 ${L('ទូរស័ព្ទ & Counter', 'Phone & counter')}</div><div class="kv">${kvBox(t('phone'), b.phoneModel, v => `${v} (${b.phoneColor}) • ${b.phoneId}`, true)}${kvBox(t('counterStatus'), b.counterStatus, v => stBadge(v))}${kvBox(t('dateReturn'), b.dateReturn)}</div></div>`);
    mount(m.foot, html`<button class="btn ghost" data-act="rosterOpenBank" data-rec="${b.recordId}">📄 ${L('ទំព័រធនាគារពេញ', 'Full bank page')}</button><button class="btn" data-close>✓ ${t('close')}</button>`);
  } });
}
ACTIONS.bankQuick = (el) => bankQuick(el.dataset.rec);
ACTIONS.exportPaybacks = () => downloadSheet(`GO7_Paybacks_${todayYmd()}`, 'Paybacks', ['Log ID', 'Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Pay Amount', 'Remaining Debt', 'Pay Date', 'Remark', 'Approved By'],
  S.data.payLogs.map(p => [p.logId, p.recordId, p.bankType, p.bankName, p.bankNumber, p.agent === null ? '🔒' : p.agent, p.payAmount, p.remainingDebt, p.payDate, p.payRemark, p.approvedBy]), 'EXPORT_PAYBACK_LOG');
ACTIONS.exportCounter = () => downloadSheet(`GO7_Counter_${todayYmd()}`, 'Counter', ['Time', 'Record ID', 'Bank Type', 'Bank Name', 'Bank Number', 'Agent', 'Phone ID', 'Action', 'Model', 'Color', 'IMEI', 'Condition', 'Note', 'Handled By'],
  S.data.counterLogs.map(c => [c.timestamp, c.recordId, c.bankType, c.bankName, c.bankNumber, c.agent === null ? '🔒' : c.agent, c.phoneId, c.action, c.model, c.color, c.imei === null ? '🔒' : c.imei, c.condition, c.note, c.handledBy]), 'EXPORT_COUNTER_LOG');

// ---------------------------------------------------------------------------
// Charts (📈) — computed in the browser from the data this role may already see
//   palette: validated categorical slots 1-4 (light + dark), thin marks,
//   one tooltip layer, and a table view for every chart
// ---------------------------------------------------------------------------
const CH_MONTHS = [[3, ['3 ខែ', '3 months']], [6, ['6 ខែ', '6 months']], [12, ['12 ខែ', '12 months']], ['custom', ['📅 ជ្រើសថ្ងៃ', '📅 From–To']]];
function monthsBetween(a, b) { const out = []; let y = +a.slice(0, 4), m = +a.slice(5, 7); const ey = +b.slice(0, 4), em = +b.slice(5, 7); while ((y < ey || (y === ey && m <= em)) && out.length < 36) { out.push(y + '-' + String(m).padStart(2, '0')); m++; if (m > 12) { m = 1; y++; } } return out; }
function chartState() { if (!S.ui.ch) S.ui.ch = { months: 6, by: '', table: {} }; return S.ui.ch; }
const isYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
function ymdOf(ms) { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function lastMonths(n) {
  const out = [], d = new Date(nowMs());
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0')); }
  return out;
}
const MONTH_KM = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function monthLabel(ym) { const m = Number(ym.slice(5, 7)) - 1; return (LANG === 'en' ? MONTH_EN : MONTH_KM)[m] + (ym.slice(5, 7) === '01' ? ' ' + ym.slice(0, 4) : ''); }
function compact(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(0) + 'K';
  return Number(n).toLocaleString('en-US');
}
function niceMax(v, ticks) {
  if (v <= 0) return { max: ticks, step: 1 };
  const raw0 = v / ticks, p = Math.pow(10, Math.floor(Math.log10(raw0)));
  const step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw0) || 10 * p;
  const st = step < 1 ? 1 : step;
  return { max: Math.ceil(v / st) * st, step: st };
}

// ---- tooltip layer (values lead, labels follow; text via textContent) ----
let vizTip = null;
function tipShow(x, y, head, rows) {
  if (!vizTip) { vizTip = document.createElement('div'); vizTip.className = 'viz-tip'; vizTip.setAttribute('role', 'tooltip'); document.body.appendChild(vizTip); }
  vizTip.textContent = '';
  const h = document.createElement('div'); h.className = 'vt-h'; h.textContent = head; vizTip.appendChild(h);
  rows.forEach(r => {
    const row = document.createElement('div'); row.className = 'vt-r';
    const k = document.createElement('i'); k.style.background = r.c || 'var(--muted)'; row.appendChild(k);
    const v = document.createElement('b'); v.textContent = r.v; row.appendChild(v);
    const n = document.createElement('span'); n.textContent = r.n; row.appendChild(n);
    vizTip.appendChild(row);
  });
  vizTip.classList.add('on');
  const w = vizTip.offsetWidth, hh = vizTip.offsetHeight;
  let left = x + 14, top = y - hh - 12;
  if (left + w > window.innerWidth - 8) left = x - w - 14;
  if (top < 8) top = y + 16;
  vizTip.style.left = Math.max(8, left) + 'px'; vizTip.style.top = top + 'px';
}
function tipHide() { if (vizTip) vizTip.classList.remove('on'); }
function tipFrom(el, e) {
  const rows = String(el.dataset.tip || '').split(';;').filter(Boolean).map(s => { const p = s.split('|'); return { n: p[0], v: p[1], c: p[2] }; });
  const r = el.getBoundingClientRect();
  tipShow(e && e.clientX ? e.clientX : r.left + r.width / 2, e && e.clientY ? e.clientY : r.top, el.dataset.tipH || '', rows);
}
document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { el.classList.add('hot'); tipFrom(el, e); } });
document.addEventListener('pointermove', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && vizTip && vizTip.classList.contains('on')) tipFrom(el, e); });
document.addEventListener('pointerout', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { el.classList.remove('hot'); tipHide(); } });
document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) tipFrom(el); });
document.addEventListener('focusout', (e) => { if (e.target.closest && e.target.closest('[data-tip]')) tipHide(); });
window.addEventListener('scroll', tipHide, { passive: true });
const tipRows = rows => rows.map(r => [r.n, r.v, r.c].join('|')).join(';;');

// ---- marks ----
const SER = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
function legend(items, kind) { return html`<div class="viz-legend">${items.map((n, i) => html`<span><i class="${kind || 'rect'}" style="background:${SER[i]}"></i>${n}</span>`)}</div>`; }

// line + area wash, crosshair tooltip (single series)
function drawLine(box, pts, name, fmt) {
  const W = Math.max(280, box.clientWidth), H = 220, pl = 40, pr = 14, pt = 14, pb = 26;
  const n = pts.length, pw = W - pl - pr, ph = H - pt - pb;
  const mx = niceMax(Math.max(1, ...pts.map(p => p.v)), 4);
  const X = i => pl + (n <= 1 ? pw / 2 : i * pw / (n - 1)), Y = v => pt + ph - v / mx.max * ph;
  const line = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  const area = line + ` L${X(n - 1).toFixed(1)} ${pt + ph} L${X(0).toFixed(1)} ${pt + ph} Z`;
  const ticks = []; for (let v = 0; v <= mx.max + 1e-9; v += mx.step) ticks.push(v);
  const xl = []; const every = Math.max(1, Math.round(n / 6));
  pts.forEach((p, i) => { if (i % every === 0 || i === n - 1) xl.push(i); });
  if (xl.length > 1 && xl[xl.length - 1] - xl[xl.length - 2] < every * 0.6) xl.splice(xl.length - 2, 1);
  const last = pts[n - 1];
  box.innerHTML = rv(html`<svg class="viz-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}">
    ${ticks.map(v => html`<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"></line><text class="tick" x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${compact(v)}</text>`)}
    <line class="axis" x1="${pl}" x2="${W - pr}" y1="${pt + ph}" y2="${pt + ph}"></line>
    ${xl.map(i => html`<text class="tick" x="${X(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${pts[i].lab}</text>`)}
    <path class="area" d="${area}" style="fill:var(--s1)"></path><path class="line" d="${line}" style="stroke:var(--s1)"></path>
    <circle class="dot" cx="${X(n - 1)}" cy="${Y(last.v)}" r="4.5" style="fill:var(--s1)"></circle>
    <text class="vlab" x="${Math.min(X(n - 1), W - pr) - 8}" y="${Y(last.v) - 10}" text-anchor="end">${fmt(last.v)}</text>
    <line class="xhair hidden" x1="0" x2="0" y1="${pt}" y2="${pt + ph}"></line><circle class="xdot hidden" r="4.5" style="fill:var(--s1)"></circle>
    <rect class="hit" x="${pl}" y="${pt}" width="${pw}" height="${ph}" tabindex="0" aria-label="${name}"></rect></svg>`);
  const svg = $('svg', box), hit = $('.hit', svg), xh = $('.xhair', svg), xd = $('.xdot', svg);
  const at = (clientX, clientY) => {
    const r = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left) - pl) / pw * (n - 1))));
    xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); xd.setAttribute('cx', X(i)); xd.setAttribute('cy', Y(pts[i].v));
    xh.classList.remove('hidden'); xd.classList.remove('hidden');
    tipShow(r.left + X(i), clientY || r.top + Y(pts[i].v), pts[i].full || pts[i].lab, [{ n: name, v: fmt(pts[i].v), c: 'var(--s1)' }]);
  };
  hit.addEventListener('pointermove', (e) => at(e.clientX, e.clientY));
  hit.addEventListener('pointerleave', () => { xh.classList.add('hidden'); xd.classList.add('hidden'); tipHide(); });
  hit.addEventListener('focus', () => { const r = svg.getBoundingClientRect(); at(r.left + X(n - 1), r.top + Y(last.v)); });
  hit.addEventListener('blur', () => { xh.classList.add('hidden'); xd.classList.add('hidden'); tipHide(); });
}
// grouped columns (one or more series), per-bar tooltip
function drawColumns(box, cats, series, fmt) {
  const W = Math.max(280, box.clientWidth), H = 220, pl = 40, pr = 10, pt = 18, pb = 26;
  const pw = W - pl - pr, ph = H - pt - pb, n = cats.length, k = series.length;
  const mx = niceMax(Math.max(1, ...series.map(s => Math.max(...s.values))), 4);
  const band = pw / n, bw = Math.min(24, (band * 0.66 - (k - 1) * 2) / k), gw = bw * k + (k - 1) * 2;
  const Y = v => pt + ph - v / mx.max * ph;
  const ticks = []; for (let v = 0; v <= mx.max + 1e-9; v += mx.step) ticks.push(v);
  const bar = (x, v) => { const y = Y(v), h = pt + ph - y; if (h <= 0.5) return ''; const r = Math.min(4, h, bw / 2); return `M${x} ${pt + ph}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${pt + ph}Z`; };
  const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(pw / 54))));
  box.innerHTML = rv(html`<svg class="viz-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">
    ${ticks.map(v => html`<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"></line><text class="tick" x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${compact(v)}</text>`)}
    <line class="axis" x1="${pl}" x2="${W - pr}" y1="${pt + ph}" y2="${pt + ph}"></line>
    ${cats.map((c, i) => { const x0 = pl + i * band + (band - gw) / 2;
      return html`<g class="col" data-tip-h="${c.full || c.lab}" data-tip="${tipRows(series.map((s, j) => ({ n: s.name, v: fmt(s.values[i]), c: SER[j] })))}" tabindex="0">
        <rect class="hitc" x="${pl + i * band}" y="${pt}" width="${band}" height="${ph}"></rect>
        ${series.map((s, j) => html`<path d="${bar(x0 + j * (bw + 2), s.values[i])}" style="fill:${SER[j]}"></path>`)}
        ${i % every === 0 || i === n - 1 ? html`<text class="tick" x="${pl + i * band + band / 2}" y="${H - 8}" text-anchor="middle">${c.lab}</text>` : ''}</g>`; })}</svg>`);
}
// horizontal bars (stacked parts or grouped series); HTML so labels stay crisp
function hbars(rows, parts, fmt, opts) {
  const o = opts || {};
  const max = Math.max(1, ...rows.map(r => o.grouped ? Math.max(...r.v) : r.v.reduce((a, b) => a + b, 0)));
  return html`<div class="hb">${rows.map(r => {
    const tot = r.v.reduce((a, b) => a + b, 0);
    const tip = tipRows(parts.map((p, j) => ({ n: p, v: fmt(r.v[j]), c: SER[j] })).concat(o.grouped ? [] : [{ n: L('សរុប', 'Total'), v: fmt(tot), c: 'transparent' }]));
    if (o.grouped) return html`<div class="hb-row g" data-tip-h="${r.name}" data-tip="${tip}" tabindex="0"><div class="hb-n ellipsis" title="${r.name}">${r.name}</div><div class="hb-gs">${r.v.map((v, j) => html`<div class="hb-track"><span class="hb-seg end" style="width:${v / max * 100}%;background:${SER[j]}"></span><span class="hb-v">${fmt(v)}</span></div>`)}</div></div>`;
    const segs = r.v.map((v, j) => ({ v, j })).filter(x => x.v > 0);
    return html`<div class="hb-row" data-tip-h="${r.name}" data-tip="${tip}" tabindex="0"><div class="hb-n ellipsis" title="${r.name}">${r.name}</div><div class="hb-track"><span class="hb-stack" style="width:${tot / max * 100}%">${segs.map((x, i) => html`<span class="hb-seg ${i === segs.length - 1 ? 'end' : ''}" style="flex:${x.v} 1 0;background:${SER[x.j]}"></span>`)}</span><span class="hb-v">${fmt(tot)}</span></div></div>`;
  })}</div>`;
}
// tall segmented bar — one whole split into parts (share printed when it fits)
function segBar(parts, fmt) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1;
  const vis = parts.filter(p => p.v > 0);
  return html`<div class="sb" role="img" aria-label="${parts.map(p => p.n + ' ' + fmt(p.v)).join(', ')}">${vis.map(p => { const sh = p.v / tot * 100; const ink = p.ink || '#fff';
      return html`<span class="sb-seg" style="flex:${p.v} 1 0;background:${p.c}" data-tip-h="${p.n}" data-tip="${tipRows([{ n: L('ចំនួន', 'Count'), v: fmt(p.v), c: p.c }, { n: L('ភាគរយ', 'Share'), v: Math.round(sh) + '%', c: 'transparent' }])}" tabindex="0">${sh >= 9 ? html`<b style="color:${ink}">${Math.round(sh)}%</b>` : ''}</span>`; })}</div>
    <div class="viz-legend">${parts.map(p => html`<span><i class="rect" style="background:${p.c}"></i>${p.n} <b>${fmt(p.v)}</b></span>`)}</div>`;
}
function vizTable(head, rows) {
  return html`<div class="tbl-wrap viz-table"><table class="tbl"><thead><tr>${head.map((h, i) => html`<th class="${i ? 'r' : ''}">${h}</th>`)}</tr></thead><tbody>${rows.map(r => html`<tr style="cursor:default">${r.map((c, i) => html`<td class="${i ? 'r mono' : ''}">${c}</td>`)}</tr>`)}</tbody></table></div>`;
}

function viewCharts(el) {
  const d = S.data, st = chartState();
  const banks = d.banks.filter(b => !b.isRejected);
  const showAg = agentVisible();
  if (!st.by || (st.by === 'agent' && !showAg)) st.by = showAg ? 'agent' : 'type';
  const cr = st.months === 'custom' ? periodRange('custom') : null;   // v4.12: From–To
  const months = cr ? monthsBetween(cr.from, cr.to) : lastMonths(st.months);
  const usedIn = b => isYmd(b.startDate) && b.startDate <= cr.to && (!isYmd(b.stopDate) || b.stopDate >= cr.from);
  const dateOk = canCol('startDate') && canCol('stopDate');
  const debtOk = canCol('shortFloat'), paidOk = canCol('amtPay');
  const n = s => Number(s || 0);
  // KPI tiles
  const inUse = banks.filter(b => b.status === 'In Use').length;
  const waiting = banks.filter(b => ['Pending', 'Approved', 'Pending Start'].indexOf(b.status) >= 0).length;
  const curM = months[months.length - 1];
  const stopsNow = dateOk ? banks.filter(b => cr ? inRange(b.stopDate, cr) : String(b.stopDate).slice(0, 7) === curM).length : null;
  const debt = debtOk ? banks.reduce((s, b) => s + n(b.shortFloat), 0) : null;
  const paid = paidOk ? banks.reduce((s, b) => s + n(b.amtPay), 0) : null;
  const cards = [];
  // 1) banks in use per day
  let daily = null;
  if (dateOk) {
    const days = cr ? Math.min(366, daysBetween(cr.from, cr.to)) : Math.min(365, st.months * 30);
    const end = cr ? new Date(cr.to + 'T12:00:00') : new Date(nowMs()); end.setHours(12, 0, 0, 0);
    const first = new Date(end.getTime() - (days - 1) * 86400000), firstY = ymdOf(first.getTime());
    const diff = new Array(days + 1).fill(0);
    const idx = ymd => Math.round((new Date(ymd + 'T12:00:00').getTime() - first.getTime()) / 86400000);
    banks.forEach(b => {
      if (!isYmd(b.startDate)) return;
      const e = isYmd(b.stopDate) ? b.stopDate : (b.status === 'In Use' ? '9999-12-31' : '');
      if (!e || e < firstY) return;
      const a = Math.max(0, idx(b.startDate)), z = e === '9999-12-31' ? days - 1 : Math.min(days - 1, idx(e));
      if (a > days - 1 || z < a) return;
      diff[a]++; diff[z + 1]--;
    });
    let run = 0; daily = [];
    for (let i = 0; i < days; i++) { run += diff[i]; const ms = first.getTime() + i * 86400000; const y = ymdOf(ms); daily.push({ v: run, lab: y.slice(8, 10) + '/' + y.slice(5, 7), full: y }); }
    cards.push({ id: 'daily', wide: true, title: '📈 ' + L('ធនាគារកំពុងប្រើ ប្រចាំថ្ងៃ', 'Banks in use per day'), sub: cr ? firstY + ' → ' + ymdOf(end.getTime()) + ' • ' + days + L(' ថ្ងៃ', ' days') : L(days + ' ថ្ងៃចុងក្រោយ • គណនាពី Start / Stop Date', 'Last ' + days + ' days • from start / stop dates'),
      chart: box => drawLine(box, daily, L('កំពុងប្រើ', 'In use'), v => v + L(' ធនាគារ', ' banks')),
      table: () => vizTable([L('ថ្ងៃ', 'Day'), L('កំពុងប្រើ', 'In use')], daily.slice().reverse().map(p => [p.full, p.v])) });
  }
  // 2) start vs stop per month
  if (dateOk) {
    const sv = months.map(m => banks.filter(b => String(b.startDate).slice(0, 7) === m).length);
    const xv = months.map(m => banks.filter(b => String(b.stopDate).slice(0, 7) === m).length);
    const names = ['▶️ Start Use', '🛑 Stop Use'];
    cards.push({ id: 'startstop', title: '🔁 ' + L('Start / Stop ប្រចាំខែ', 'Start / stop per month'), legend: legend(names),
      chart: box => drawColumns(box, months.map(m => ({ lab: monthLabel(m), full: m })), [{ name: names[0], values: sv }, { name: names[1], values: xv }], v => String(v)),
      table: () => vizTable([t('month'), names[0], names[1]], months.map((m, i) => [m, sv[i], xv[i]])) });
  }
  // 3) banks by agent / bank type (stacked status)
  {
    const by = {};
    (cr && dateOk ? banks.filter(usedIn) : banks).forEach(b => { const k = (st.by === 'agent' ? b.agent : b.bankType) || '-'; const o = by[k] = by[k] || [0, 0, 0]; if (b.status === 'In Use') o[0]++; else if (b.status === 'Stopped') o[2]++; else o[1]++; });
    let rows = Object.keys(by).map(k => ({ name: k, v: by[k] })).sort((a, b) => (b.v[0] + b.v[1] + b.v[2]) - (a.v[0] + a.v[1] + a.v[2]));
    if (rows.length > 10) { const rest = rows.slice(9).reduce((o, r) => [o[0] + r.v[0], o[1] + r.v[1], o[2] + r.v[2]], [0, 0, 0]); rows = rows.slice(0, 9).concat([{ name: L('ផ្សេងៗ', 'Other'), v: rest }]); }
    const parts = [stLabel('In Use'), L('រង់ចាំ', 'Waiting'), stLabel('Stopped')];
    cards.push({ id: 'by', title: '🏦 ' + (st.by === 'agent' ? L('ធនាគារតាម Agent', 'Banks by agent') : L('ធនាគារតាមប្រភេទ', 'Banks by bank type')), legend: legend(parts), sub: cr && dateOk ? L('ធនាគារដែលបានប្រើ ', 'Banks used ') + rangeLabel() + L(' • ស្ថានភាពឥឡូវ', ' • status now') : '',
      chart: box => mount(box, rows.length ? hbars(rows, parts, v => String(v)) : emptyBox('📊')),
      table: () => vizTable([st.by === 'agent' ? t('agent') : t('bankType')].concat(parts, [L('សរុប', 'Total')]), rows.map(r => [r.name, r.v[0], r.v[1], r.v[2], r.v[0] + r.v[1] + r.v[2]])) });
  }
  // 4) debt remaining vs paid by agent / type
  if (debtOk) {
    const by = {};
    (cr && dateOk ? banks.filter(b => inRange(b.stopDate, cr)) : banks).forEach(b => { if (!n(b.shortFloat) && !n(b.amtPay)) return; const k = (st.by === 'agent' ? b.agent : b.bankType) || '-'; const o = by[k] = by[k] || [0, 0]; o[0] += n(b.shortFloat); o[1] += paidOk ? n(b.amtPay) : 0; });
    const rows = Object.keys(by).map(k => ({ name: k, v: paidOk ? by[k] : [by[k][0]] })).sort((a, b) => b.v[0] - a.v[0]).slice(0, 10);
    const parts = paidOk ? [L('បំណុលនៅសល់', 'Debt remaining'), L('បានសង', 'Paid')] : [L('បំណុលនៅសល់', 'Debt remaining')];
    cards.push({ id: 'debt', title: '💸 ' + L('បំណុល និងការសង', 'Debt and paybacks') + (st.by === 'agent' ? ' • Agent' : ''), legend: parts.length > 1 ? legend(parts) : '', sub: (cr && dateOk ? L('ធនាគារដែល Stop ', 'Banks stopped ') + rangeLabel() + ' • ' : '') + (parts.length > 1 ? '' : L('ទឹកប្រាក់ VND', 'Amounts in VND')),
      chart: box => mount(box, rows.length ? hbars(rows, parts, v => compact(v) + ' ₫', { grouped: true }) : emptyBox('✨', L('គ្មានបំណុល', 'No debt'))),
      table: () => vizTable([st.by === 'agent' ? t('agent') : t('bankType')].concat(parts), rows.map(r => [r.name].concat(r.v.map(v => vnd(v))))) });
  }
  // 5) paybacks per month (amount)
  if (paidOk && (d.payLogs || []).length) {
    const amt = months.map(m => d.payLogs.filter(p => String(p.payDate).slice(0, 7) === m).reduce((s, p) => s + n(p.payAmount), 0));
    const cnt = months.map(m => d.payLogs.filter(p => String(p.payDate).slice(0, 7) === m).length);
    cards.push({ id: 'pay', title: '💰 ' + L('ទឹកប្រាក់ Payback ប្រចាំខែ', 'Paybacks per month'), sub: L('ទឹកប្រាក់ VND ដែលបាន Approve', 'Approved amounts in VND'),
      chart: box => drawColumns(box, months.map(m => ({ lab: monthLabel(m), full: m })), [{ name: 'Payback', values: amt }], v => vnd(v)),
      table: () => vizTable([t('month'), L('ទឹកប្រាក់', 'Amount'), L('ចំនួនដង', 'Count')], months.map((m, i) => [m, vnd(amt[i]), cnt[i]])) });
  }
  // 6) big / small bill among banks in use
  if (canCol('billType')) {
    const use = banks.filter(b => b.status === 'In Use');
    const big = use.filter(b => b.billType !== 'Small Bill').length, small = use.length - big;
    if (use.length) cards.push({ id: 'bill', title: '💵 ' + L('Big / Small Bill (កំពុងប្រើ)', 'Big / small bill (in use)'),
      chart: box => mount(box, segBar([{ n: '💎 Big Bill', v: big, c: SER[0] }, { n: '🪙 Small Bill', v: small, c: SER[1] }], v => String(v))),
      table: () => vizTable([L('ប្រភេទ', 'Type'), L('ចំនួន', 'Count')], [['Big Bill', big], ['Small Bill', small]]) });
  }
  // 7) phone stock
  if ((d.phones || []).length) {
    const s = d.stock;
    const parts = [{ n: L('នៅដៃ Staff', 'At staff'), v: s.staff, c: SER[0] }, { n: L('កំពុងប្រើ', 'In use'), v: s.inUse, c: SER[1] }, { n: L('ដៃ Agent', 'At agent'), v: s.agent, c: SER[2] }, { n: L('ខូច', 'Damaged'), v: s.damaged, c: SER[3], ink: '#0b0b0b' }];
    cards.push({ id: 'stock', title: '📱 ' + L('ស្តុកទូរស័ព្ទ', 'Phone stock'),
      chart: box => mount(box, segBar(parts, v => String(v))),
      table: () => vizTable([t('stockStatus'), L('ចំនួន', 'Count')], parts.map(p => [p.n, p.v])) });
  }

  const tile = (tone, ic, k, v, s) => html`<div class="kpi tone-${tone}"><div class="k"><span class="ic">${ic}</span>${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  mount(el, html`<div class="page-head"><div><h1>📈 ${t('charts')}</h1><p>${L('ទិន្នន័យផ្ទាល់ តាមសិទ្ធិរបស់អ្នក', 'Live data, limited to what your role can see')} • ${d.today}</p></div>
    <div class="actions"><button class="btn ghost" data-go="#/reports">📊 ${t('reports')}</button></div></div>
    <div class="toolbar viz-filters"><div class="seg">${CH_MONTHS.map(([m, lb]) => html`<button class="${st.months === m ? 'on' : ''}" data-act="chMonths" data-m="${m}">${L(lb[0], lb[1])}</button>`)}</div>
      ${showAg ? html`<div class="seg">${[['agent', '🕵️ Agent'], ['type', '🏦 ' + L('ប្រភេទធនាគារ', 'Bank type')]].map(([v, lb]) => html`<button class="${st.by === v ? 'on' : ''}" data-act="chBy" data-v="${v}">${lb}</button>`)}</div>` : ''}</div>
    ${cr ? html`<div class="per-bar ch-rng">${rangePick('chMonths', '')}</div>` : ''}
    <div class="kpis kpis-sm">
      ${tile('info', '🏦', L('កំពុងប្រើ', 'In use'), inUse, L('សរុប ', 'of ') + banks.length)}
      ${tile('warn', '⏳', L('រង់ចាំ', 'Waiting'), waiting, L('Approve / Start', 'approval / start'))}
      ${stopsNow !== null ? tile('violet', '🛑', cr ? L('Stop ក្នុងរយៈពេល', 'Stopped in range') : L('Stop ខែនេះ', 'Stopped this month'), stopsNow, cr ? rangeLabel() : monthLabel(curM)) : ''}
      ${debt !== null ? tile('bad', '💸', L('បំណុលនៅសល់', 'Debt remaining'), compact(debt) + ' ₫', paid !== null ? L('បានសង ', 'Paid ') + compact(paid) + ' ₫' : usd(debt)) : ''}</div>
    <div class="viz-grid">${cards.map(c => html`<section class="card viz-card ${c.wide ? 'wide' : ''}" data-card="${c.id}"><div class="card-h"><div class="grow"><h3>${c.title}</h3>${c.sub ? html`<div class="xs muted">${c.sub}</div>` : ''}</div>
      <button class="chip" data-act="chTable" data-id="${c.id}" aria-pressed="${st.table[c.id] ? 'true' : 'false'}">${st.table[c.id] ? L('📈 ក្រាប', '📈 Chart') : L('📋 តារាង', '📋 Table')}</button></div>
      <div class="card-b">${c.legend && !st.table[c.id] ? c.legend : ''}<div class="viz-plot" data-plot="${c.id}"></div></div></section>`)}</div>
    ${!cards.length ? emptyBox('📈') : ''}`);
  S.ui.chCards = cards;
  cards.forEach(c => { const box = $(`[data-plot="${c.id}"]`, el); if (!box) return; if (st.table[c.id]) mount(box, c.table()); else c.chart(box); });
}
ACTIONS.chMonths = (b) => { chartState().months = b.dataset.m === 'custom' ? 'custom' : (Number(b.dataset.m) || 6); render({ soft: true }); };
ACTIONS.chBy = (b) => { chartState().by = b.dataset.v; render({ soft: true }); };
ACTIONS.chTable = (b) => { const st = chartState(); st.table[b.dataset.id] = !st.table[b.dataset.id]; render({ soft: true }); };
let chResize = null;
window.addEventListener('resize', () => { clearTimeout(chResize); chResize = setTimeout(() => { if (S.data && route().name === 'charts' && !modalStack.length) render({ soft: true }); }, 250); });

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
const LV_IC = { action: '⚡', success: '✅', danger: '🚨', warning: '⚠️', info: 'ℹ️' };
function isUnread(n) { return n.ms > (S.notif.lastReadMs || 0) && !(S.notif.readIds || {})[n.id]; }
function notifRow(n) {
  const fresh = isUnread(n) || !!(S.ui.ntFresh && S.ui.ntFresh[n.id]);
  return html`<div class="nt lv-${n.level || 'info'} ${fresh ? 'unread' : ''}" data-act="openNotif" data-id="${n.id}" data-link="${n.link || (n.rec ? '#/bank/' + n.rec : '')}" tabindex="0">
    <div class="ic">${LV_IC[n.level] || '🔔'}</div><div class="grow"><div class="t1 b small">${n.title}</div><div class="small muted">${n.body}</div><div class="xs muted mono" style="margin-top:2px"><span data-ago="${n.ms}">${timeAgo(n.ms)}</span> • ${n.time}</div></div></div>`;
}
// Web Push status + buttons (also used in Settings)
function pushCard(compact) {
  const st = pushState();
  if (st === 'nokey') return '';
  const box = (tone, ic, title, sub, btns) => html`<div class="push-card tone-${tone}${compact ? ' compact' : ''}"><div class="pc-ic">${ic}</div><div class="grow"><div class="b">${title}</div><div class="small muted">${sub}</div></div>${btns ? html`<div class="actions">${btns}</div>` : ''}</div>`;
  if (st === 'on') return box('ok', '🔔', L('Push Notification បានបើក', 'Push notifications are on'), L('ឧបករណ៍នេះនឹងទទួលដំណឹងភ្លាមៗ ទោះបិទ App ក៏ដោយ', 'This device gets alerts instantly, even when the app is closed'),
    html`<button class="btn sm ghost" data-act="testPush">🧪 ${L('សាកល្បង', 'Test')}</button><button class="btn sm bad-ghost" data-act="disablePush">${L('បិទ', 'Turn off')}</button>`);
  if (st === 'off') return box('info', '🔕', L('បើក Push Notification', 'Turn on push notifications'), L('ទទួលដំណឹង Approve, Stop, Payback ភ្លាមៗ ទោះមិនបានបើក App', 'Get approvals, stops and paybacks instantly, even when the app is closed'),
    html`<button class="btn sm" data-act="enablePush">🔔 ${L('បើក Push', 'Turn on')}</button>`);
  if (st === 'denied') return box('warn', '⛔', L('Push ត្រូវបានបិទក្នុង Browser', 'Push is blocked in this browser'), L('ចុចរូប 🔒 ក្បែរ Address bar → Notifications → Allow រួចចុច ⟳', 'Tap the 🔒 next to the address bar → Notifications → Allow, then refresh'));
  if (st === 'ios-install') return box('info', '📲', L('iPhone: ត្រូវដំឡើង App ជាមុន', 'iPhone: install the app first'), L('ចុច Share ⬆️ → Add to Home Screen → បើក App ពី Home Screen → បើក Push', 'Tap Share ⬆️ → Add to Home Screen → open it from the Home Screen → turn on push'));
  return box('muted', 'ℹ️', L('Browser នេះមិនគាំទ្រ Push', 'This browser does not support push'), L('App នៅតែបង្ហាញដំណឹង ពេលកំពុងបើក', 'The app still shows alerts while it is open'));
}
// New notifications stay highlighted while you look at them; "✓ Mark all as read" clears them
// at once, and leaving the page marks what you saw as read.
function viewNotifications(el) {
  const items = S.notif.items || [];
  if (!S.ui.ntFresh) { S.ui.ntFresh = {}; S.ui.ntOpenAt = Date.now(); }
  items.forEach(n => { if (isUnread(n)) S.ui.ntFresh[n.id] = true; });
  const nNew = items.filter(n => S.ui.ntFresh[n.id]).length;
  const any = nNew || S.notif.unread;
  mount(el, html`<div class="page-head"><div><h1>🔔 ${t('notifications')}</h1><p id="ntSub">${nNew ? html`<b class="nt-newc">${nNew}</b>${L(' ថ្មី / មិនទាន់អាន', ' new / unread')}` : L('បានអានទាំងអស់ ✓', 'All caught up ✓')}</p></div>
    <div class="actions"><button class="btn ${any ? '' : 'ghost'}" data-act="markAllRead" id="ntAllBtn" ${any ? '' : raw('disabled')}>✓ ${any ? t('markAllRead') : L('បានអានទាំងអស់', 'All read')}</button></div></div>
    ${pushCard(false)}
    <div class="seg nt-seg" role="group" aria-label="${L('ចម្រោះ', 'Filter')}"><button type="button" data-act="ntFilter" data-f="all">${t('all')}</button><button type="button" data-act="ntFilter" data-f="unread">${L('មិនទាន់អាន', 'Unread')}<span class="n hidden" id="ntUnN"></span></button></div>
    <div class="card nt-list" id="ntList"></div>`);
  ntDraw();
}
// v4.21: the page draws the latest 20, grouped by day; "Show older" adds 20 more (from this device first, then from the server)
const NT_STEP = 20;
const NT_DAYS = 90;   // the server keeps 90 days
function ntDraw() {
  const box = $('#ntList'); if (!box) return;
  const items = S.notif.items || [], only = S.ui.ntFilter === 'unread', fresh = S.ui.ntFresh || {};
  const list = only ? items.filter(n => fresh[n.id]) : items;
  const show = S.ui.ntShow || NT_STEP, part = list.slice(0, show);
  const more = list.length > show || (!!S.notif.more && !(only && !S.notif.unread));
  $$('.nt-seg button').forEach(b => { const on = b.dataset.f === (only ? 'unread' : 'all'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const nU = items.filter(n => fresh[n.id]).length, un = $('#ntUnN');
  if (un) { un.textContent = nU > 99 ? '99+' : nU; un.classList.toggle('hidden', !nU); }
  let day = '';
  const rows = part.map(n => {
    const d = pnhYmd(n.ms), head = d !== day ? html`<div class="nt-day">${dayTitle(d)}</div>` : '';
    day = d;
    return html`${head}${notifRow(n)}`;
  });
  const empty = !S.notif.loaded ? skelList(4) : only ? emptyBox('✅', L('អានអស់ហើយ', 'Nothing unread')) : emptyBox('🔕');
  mount(box, html`${part.length ? rows : empty}
    ${more ? html`<div class="nt-more"><button type="button" class="btn ghost" data-act="ntOlder" ${S.ui.ntBusy ? raw('disabled') : ''}>${S.ui.ntBusy ? L('កំពុងផ្ទុក…', 'Loading…') : html`⬇ ${L('បង្ហាញចាស់ៗបន្ថែម', 'Show older')}`}</button></div>`
      : part.length && S.data && S.data.features && S.data.features.notifPages && !only ? html`<div class="nt-end xs muted">${L('អស់ហើយ • រក្សាទុក ' + NT_DAYS + ' ថ្ងៃ', 'That is all • notifications are kept for ' + NT_DAYS + ' days')}</div>` : ''}`);
}
ACTIONS.ntFilter = (b) => { S.ui.ntFilter = b.dataset.f; S.ui.ntShow = NT_STEP; ntDraw(); };
ACTIONS.ntOlder = async () => {
  if (S.ui.ntBusy) return;
  const only = S.ui.ntFilter === 'unread';
  const count = () => (only ? S.notif.items.filter(n => (S.ui.ntFresh || {})[n.id]) : S.notif.items).length;
  const next = (S.ui.ntShow || NT_STEP) + NT_STEP;
  S.ui.ntShow = next;
  if (count() >= next || !S.notif.more) return ntDraw();
  S.ui.ntBusy = true; ntDraw();
  try {
    // one page is enough for "All"; for "Unread" go on (at most 4 pages) until something unread turns up
    for (let i = 0; i < (only ? 4 : 1) && S.notif.more && count() < next; i++) {
      const items = S.notif.items, last = items[items.length - 1];
      const r = await api('notifications', { beforeMs: last ? last.ms : nowMs(), limit: only ? 50 : 30 }, { bg: true });
      const have = {}; S.notif.items.forEach(n => { have[n.id] = true; });
      const add = (r.items || []).filter(n => !have[n.id]);
      add.forEach(n => { S.notif.seen[n.id] = true; if (S.ui.ntFresh && isUnread(n)) S.ui.ntFresh[n.id] = true; });
      S.notif.items = S.notif.items.concat(add);
      S.notif.more = !!r.more && add.length > 0;
    }
  } catch (e) { S.ui.ntShow = next - NT_STEP; if (e.code !== 'AUTH') toast(e.message, 'bad'); }
  finally { S.ui.ntBusy = false; ntDraw(); }
};
function ntLeave() {
  const fresh = S.ui.ntFresh, stayed = Date.now() - (S.ui.ntOpenAt || 0);
  S.ui.ntFresh = null; S.ui.ntShow = 0; S.ui.ntFilter = 'all';
  if (S.notif.items && S.notif.items.length > 120 && ((S.data || {}).features || {}).notifPages) { S.notif.items = S.notif.items.slice(0, 120); S.notif.more = true; }
  if (fresh && stayed > 1200 && S.notif.unread) markAllRead(true);
}
function markAllRead(quiet) {
  const maxMs = (S.notif.items || []).reduce((m, n) => Math.max(m, n.ms || 0), 0);
  S.notif.unread = 0; S.notif.lastReadMs = Math.max(nowMs(), maxMs); S.notif.readIds = {};
  updateBadges();
  if (route().name === 'notifications') {
    S.ui.ntFresh = {};
    ntDraw();
    const p = $('#ntSub'); if (p) p.textContent = L('បានអានទាំងអស់ ✓', 'All caught up ✓');
    const b = $('#ntAllBtn'); if (b) { b.disabled = true; b.classList.add('ghost'); b.textContent = '✓ ' + L('បានអានទាំងអស់', 'All read'); }
  }
  return api('markNotificationsRead', {}, { bg: true }).catch(e => { if (!quiet) toast(e.message, 'bad'); });
}
ACTIONS.openNotif = (b) => { markOneRead(b.dataset.id); if (S.ui.ntFresh) delete S.ui.ntFresh[b.dataset.id]; b.classList.remove('unread'); const l = b.dataset.link; if (l) go(l.charAt(0) === '#' ? l : '#/bank/' + l); };
ACTIONS.enableNotif = () => enableDeviceNotifications();
ACTIONS.markAllRead = () => markAllRead(false);

// ---------------------------------------------------------------------------
// Audit logs / my logs
// ---------------------------------------------------------------------------
// Categories and friendly names for audit types (My Logs)
const LOG_CATS = [
  { id: 'all', ic: '📜', km: 'ទាំងអស់', en: 'All' },
  { id: 'bank', ic: '🏦', km: 'ធនាគារ', en: 'Banks' },
  { id: 'approve', ic: '✅', km: 'Approve / Reject', en: 'Approve / Reject' },
  { id: 'phone', ic: '📱', km: 'ទូរស័ព្ទ / Counter', en: 'Phones / counter' },
  { id: 'export', ic: '⬇️', km: 'ទាញយក', en: 'Downloads' },
  { id: 'account', ic: '🔐', km: 'គណនី', en: 'Account' }
];
function logCat(type) {
  const ty = String(type || '');
  if (/^(APPROVE|REJECT)_/.test(ty)) return 'approve';
  if (/^EXPORT_/.test(ty)) return 'export';
  if (/LOGIN|LOGOUT|SIGNIN|ADMIN_UN|PASSWORD|TELEGRAM|^TG_|ACCOUNT|SETTINGS|AGENT_TYPE|SECURITY|SESSION|PUSH/.test(ty)) return 'account';
  if (/COUNTER|RETURN|PHONE|STOCK|OFFSET|DAMAGED/.test(ty)) return 'phone';
  if (/BANK|START|STOP|REUSE|PAYBACK|BILL|REMARK/.test(ty)) return 'bank';
  return 'other';
}
const LOG_LABEL = {
  LOGIN_SUCCESS: ['ចូលប្រព័ន្ធ', 'Signed in'], LOGOUT: ['ចេញពីប្រព័ន្ធ', 'Signed out'], LOGIN_FAILED: ['ចូលមិនបាន (Password ខុស)', 'Sign-in failed'],
  ADD_BANK: ['បញ្ចូលធនាគារថ្មី', 'Added a bank'], ADD_BANK_DUPLICATE: ['ព្យាយាមបញ្ចូលធនាគារស្ទួន', 'Tried to add a duplicate bank'],
  REQUEST_START_USE: ['ស្នើ Start Use', 'Requested start use'], STOP_USE: ['Stop Use', 'Stopped a bank'], REUSE_BANK: ['Reuse ធនាគារ', 'Reused a bank'],
  SUBMIT_PAYBACK: ['ស្នើ Agent Payback', 'Submitted a payback'], CHANGE_START_DATE: ['កែថ្ងៃ Start', 'Changed a start date'], CHANGE_STOP_DATE: ['កែថ្ងៃ Stop', 'Changed a stop date'],
  UPDATE_STAFF_BILL: ['កែ Staff / Bill', 'Changed staff / bill'],
  APPROVE_ADD: ['Approve ធនាគារថ្មី', 'Approved a new bank'], APPROVE_START: ['Approve Start Use', 'Approved start use'], APPROVE_REUSE: ['Approve Reuse', 'Approved a reuse'], APPROVE_PAYBACK: ['Approve Payback', 'Approved a payback'],
  REJECT_ADD_BANK: ['Reject ធនាគារថ្មី', 'Rejected a new bank'], REJECT_START: ['Reject Start Use', 'Rejected start use'], REJECT_REUSE: ['Reject Reuse', 'Rejected a reuse'], REJECT_PAYBACK: ['Reject Payback', 'Rejected a payback'],
  ADD_PHONE_STOCK: ['បញ្ចូលទូរស័ព្ទក្នុងស្តុក', 'Added a stock phone'], UPDATE_PHONE_STOCK: ['កែស្ថានភាពទូរស័ព្ទ', 'Updated a phone'], OFFSET_PHONE_STOCK: ['Offset ទូរស័ព្ទ', 'Offset a phone'],
  PHONE_MARKED_DAMAGED: ['កំណត់ទូរស័ព្ទខូច', 'Marked a phone damaged'], RETURN_TO_AGENT: ['ប្រគល់ទូរស័ព្ទឱ្យ Agent', 'Returned a phone to the agent'],
  SELF_CHANGE_PASSWORD: ['ប្តូរ Password', 'Changed own password'], TELEGRAM_LINK: ['ភ្ជាប់ Telegram', 'Linked Telegram'], TELEGRAM_UNLINK: ['ផ្តាច់ Telegram', 'Unlinked Telegram'],
  TG_UNAUTHORIZED: ['ចុច Approve ក្នុង Telegram ដោយគ្មានសិទ្ធិ', 'Telegram button without permission'], UPDATE_SETTINGS: ['កែការកំណត់', 'Changed settings'],
  CREATE_ACCOUNT: ['បង្កើតគណនី', 'Created an account'], UPDATE_ACCOUNT_ROLE: ['កែគណនី / Role', 'Updated an account'], RESET_PASSWORD_SUCCESS: ['Reset Password', 'Reset a password'],
  ACCOUNT_DEACTIVATED: ['បិទគណនី', 'Deactivated an account'], CREATE_AGENT_TYPE: ['បង្កើត Agent ថ្មី', 'Created an agent'], ACTION_PASSWORD_FAILED: ['Password បញ្ជាក់ខុស', 'Wrong confirm password'],
  EXPORT_FULL_REPORT: ['ទាញយក Report ទាំងអស់ (Excel)', 'Downloaded full report'], EXPORT_BANK_REPORT: ['ទាញយក Banks (Excel)', 'Downloaded banks'], EXPORT_PHONE_STOCK: ['ទាញយកស្តុកទូរស័ព្ទ', 'Downloaded phone stock'], EXPORT_ROSTER: ['ទាញយក Roster', 'Downloaded roster'],
  EXPORT_PAYBACK_LOG: ['ទាញយក Paybacks', 'Downloaded paybacks'], EXPORT_COUNTER_LOG: ['ទាញយក Counter', 'Downloaded counter log'], EXPORT_MY_LOGS: ['ទាញយក My Logs', 'Downloaded my logs'],
  EXPORT_AUDIT_LOGS: ['ទាញយក Audit Logs', 'Downloaded audit logs'], ACTION_PASSWORD_LOCKOUT: ['Logout ព្រោះវាយ Password ខុសច្រើនដង', 'Logged out after wrong passwords'], FORCE_CHANGE_PASSWORD_DONE: ['កំណត់ Password ថ្មី (តម្រូវ)', 'Set a new password (required)'],
  LOGIN_BLOCKED_INACTIVE: ['Login ពេលគណនីបិទ', 'Sign-in to an inactive account'], ACCOUNT_AUTO_INACTIVE: ['គណនីបិទស្វ័យប្រវត្តិ', 'Account locked automatically'], ACCOUNT_ACTIVATED: ['បើកគណនី', 'Activated an account'],
  FORCE_LOGOUT: ['Kick out គណនី', 'Kicked out a user'],
  LOGIN_NEW_DEVICE: ['Login ពីឧបករណ៍ថ្មី', 'Signed in from a new device'], LOGIN_FLOOD: ['Login ខុសច្រើនពេក', 'Too many wrong sign-ins'],
  LOGIN_BLOCKED_PAUSED: ['Login ពេល ADMIN ត្រូវផ្អាក', 'ADMIN sign-in while paused'], ADMIN_SIGNIN_PAUSED: ['ផ្អាក Login ADMIN', 'ADMIN sign-in paused'], ADMIN_UNLOCKED: ['បើក Login ADMIN វិញ', 'ADMIN sign-in unlocked'],
  FINALIZE_SECURITY: ['លុប Password ពី Sheet', 'Erased passwords from the Sheet'],
  BANK_DELETE: ['លុបធនាគារ', 'Deleted a bank'], BANK_RESTORE: ['Restore ធនាគារ', 'Restored a deleted bank'],
  BANK_PURGE: ['លុបធនាគារចេញទាំងស្រុង', 'Deleted a bank forever'], BANK_EDIT: ['កែទិន្នន័យធនាគារ', 'Corrected bank data']
};
function logLabel(type) { const l = LOG_LABEL[type]; return l ? L(l[0], l[1]) : String(type || '').replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase()); }
function logDevice(x) {
  const d = String(x.device || '');
  if (/telegram/i.test(d)) return '✈️ Telegram';
  if (/iPhone|iPad|Android|Mobile/i.test(d)) return '📱 ' + L('ទូរស័ព្ទ', 'Phone');
  if (/v3|Old|Legacy/i.test(d)) return '🗂️ ' + L('ប្រព័ន្ធចាស់', 'Old system');
  return '💻 ' + L('កុំព្យូទ័រ', 'Computer');
}
const LOG_TONE = { approve: 'ok', bank: 'primary', phone: 'info', export: 'violet', account: 'gold', other: 'muted' };
const LOG_IC = { approve: '✅', bank: '🏦', phone: '📱', export: '⬇️', account: '🔐', other: '•' };

// ---- Log explorer: "My Logs" (mine) and "Audit Logs" (all users) share one UI ----
//   KPIs • date range • search • category chips • day timeline or table • load older • Excel
const MY_RANGES = PERIODS;   // Today (default) • Yesterday • This month • All
const LOG_DANGER = /FAIL|LOCK|DENIED|SECURITY|INVALID|UNAUTHORIZED|BLOCKED/;
function ymdAgo(days) { return pnhYmd(nowMs() - days * 86400000); }
function logState(mode) {
  const k = mode === 'all' ? 'aud' : 'my';
  if (!S.ui[k]) S.ui[k] = { mode, range: 'today', q: '', cat: 'all', user: '', view: 'timeline', logs: null, next: 0, key: '', users: null };
  return S.ui[k];
}
function myLogState() { return logState('mine'); }
function viewLogs(el) {
  const mode = route().name === 'mylogs' || !can('auditLogs') ? 'mine' : 'all';
  if (mode === 'mine' && !can('myLogs')) return mount(el, emptyBox('🔒', L('Role របស់អ្នកមិនមានសិទ្ធិមើល Logs', 'Your role cannot view logs')));
  const st = logState(mode);
  const p = S.profile || {};
  const all = mode === 'all';
  mount(el, html`<div class="page-head"><div><h1>${all ? '🛡️' : '📜'} ${all ? t('logs') : t('myLogs')}</h1><p>${all ? L('សកម្មភាពរបស់អ្នកប្រើទាំងអស់ • ត្រងតាមអ្នកប្រើ ថ្ងៃ និងប្រភេទ', 'Actions of every user • filter by user, date and type') : html`🔒 ${L('មានតែអ្នកទេដែលឃើញបញ្ជីនេះ', 'Only you can see this list')} • ${p.username}`}</p></div>
    <div class="actions">${all && can('myLogs') ? html`<button class="btn ghost" data-go="#/mylogs">📜 ${t('myLogs')}</button>` : ''}${!all && can('auditLogs') ? html`<button class="btn ghost" data-go="#/logs">🛡️ ${t('logs')}</button>` : ''}<button class="btn ghost" data-act="exportLogs" data-mode="${mode}">⬇️ ${t('export')}</button></div></div>
    <div id="lgSum"></div>
    <div class="toolbar lg-tools"><div class="search"><span class="ic">🔍</span><input class="input" id="lgQ" type="search" placeholder="${all ? L('ស្វែងរក ឈ្មោះ លេខគណនី Record ឬព័ត៌មាន…', 'Search name, bank number, record or detail…') : L('ស្វែងរក លេខគណនី Record ឬព័ត៌មាន…', 'Search bank number, record or detail…')}" value="${st.q}"></div>
      ${all ? html`<select class="input lg-user" id="lgUser" aria-label="${L('អ្នកប្រើ', 'User')}"><option value="">👥 ${L('អ្នកប្រើទាំងអស់', 'All users')}</option>${(st.users || (st.user ? [{ username: st.user, role: '' }] : [])).map(u => html`<option value="${u.username}" ${u.username === st.user ? raw('selected') : ''}>${u.username}${u.role ? ' • ' + u.role : ''}</option>`)}</select>` : ''}
      ${periodSeg('logRange', st.range, null, `data-mode="${mode}"`, true)}
      ${all ? html`<div class="seg hide-m">${[['timeline', '🕒 Timeline'], ['table', L('📋 តារាង', '📋 Table')]].map(([v, lb]) => html`<button class="${st.view === v ? 'on' : ''}" data-act="logView" data-v="${v}">${lb}</button>`)}</div>` : ''}</div>
    ${st.range === 'custom' ? html`<div class="per-bar lg-rng">${rangePick('logRange', `data-mode="${mode}"`)}</div>` : ''}
    <div class="chips" id="lgCats" style="margin-bottom:12px"></div>
    <div id="lgBody"></div>`);
  const qi = $('#lgQ', el); let tmr;
  qi.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = qi.value.trim(); loadLogs(mode, false); }, 350); });
  const us = $('#lgUser', el);
  if (us) us.addEventListener('change', () => { st.user = us.value; loadLogs(mode, false); });
  loadLogs(mode, false, true);
}
function logKey(st) { return st.range + '|' + st.q + '|' + (st.user || '') + (st.range === 'custom' ? '|' + rangeLabel() : ''); }
let logSeq = 0;
function loadLogs(mode, more, fromView) {
  const st = logState(mode);
  const key = logKey(st);
  const body = $('#lgBody'); if (!body) return;
  if (!more) {
    if (st.key === key && st.logs) { drawLogs(mode, true); if (fromView && Date.now() - (st.at || 0) < 30000) { const u = $('.upd-row', body); if (u) u.remove(); return; } }
    else { st.logs = null; st.next = 0; mount(body, skelList(5)); mount($('#lgSum'), ''); mount($('#lgCats'), ''); }
  }
  const my = ++logSeq;
  const d = { scope: mode === 'all' ? 'all' : 'mine', q: st.q };
  if (mode === 'all') { if (st.user) d.user = st.user; if (!st.users) d.withUsers = true; }
  if (st.range !== 'all') { const pr = periodRange(st.range); d.from = pr.from; d.to = pr.to; }
  if (more && st.next) d.before = st.next;
  api('logs', d, { bg: !!(st.logs && st.logs.length) }).then(r => {
    if (my !== logSeq || logKey(st) !== key) return;
    st.key = key; st.at = Date.now();
    st.logs = more && st.logs ? st.logs.concat(r.logs) : r.logs;
    st.next = r.nextBefore || 0;
    // v4.12: a From–To range further back — the server looks through a few thousand rows per call, so keep going by itself
    if (!more) st.auto = 0;
    if (!st.logs.length && st.next && st.range === 'custom' && st.auto < 10) {
      st.auto++;
      const b = $('#lgBody'); if (b) mount(b, html`<div class="empty"><div class="ic">🔎</div><div>${L('កំពុងស្វែងរកក្នុង Logs ចាស់…', 'Looking through older logs…')}</div></div>`);
      return loadLogs(mode, true);
    }
    if (r.users && !st.users) {
      st.users = r.users;
      const us = $('#lgUser');
      if (us) mount(us, html`<option value="">👥 ${L('អ្នកប្រើទាំងអស់', 'All users')}</option>${r.users.map(u => html`<option value="${u.username}" ${u.username === st.user ? raw('selected') : ''}>${u.username}${u.role ? ' • ' + u.role : ''}</option>`)}`);
    }
    drawLogs(mode, false);
  }).catch(e => { const b = $('#lgBody'); if (b && !st.logs) mount(b, html`<div class="banner bad">${e.message}</div>`); });
}
function dayTitle(ymd) {
  if (ymd === ymdAgo(0)) return L('ថ្ងៃនេះ', 'Today');
  if (ymd === ymdAgo(1)) return L('ម្សិលមិញ', 'Yesterday');
  return ymd;
}
function logMatchesCat(x, cat) { return cat === 'all' || (cat === 'security' ? LOG_DANGER.test(String(x.type)) : logCat(x.type) === cat); }
function drawLogs(mode, updating) {
  const st = logState(mode);
  const body = $('#lgBody'); if (!body || !st.logs) return;
  const all = st.logs, isAll = mode === 'all';
  const counts = { all: all.length, security: 0 };
  all.forEach(x => { const c = logCat(x.type); counts[c] = (counts[c] || 0) + 1; if (LOG_DANGER.test(String(x.type))) counts.security++; });
  const today = ymdAgo(0);
  const nToday = all.filter(x => String(x.time).slice(0, 10) === today).length;
  const kpi = (tone, ic, k, v, s, cat) => html`<${raw(cat ? 'button' : 'div')} class="kpi tone-${tone}" ${cat ? raw(`data-act="logCat" data-mode="${mode}" data-c="${cat}"`) : ''}><div class="k"><span class="ic">${ic}</span>${k}</div><div class="v">${v}</div><div class="s">${s}</div></${raw(cat ? 'button' : 'div')}>`;
  if (isAll) {
    const people = {}; all.forEach(x => { if (x.username) people[x.username] = (people[x.username] || 0) + 1; });
    const top = Object.keys(people).sort((a, b) => people[b] - people[a])[0];
    mount($('#lgSum'), html`<div class="kpis kpis-sm">
      ${kpi('info', '📅', L('ថ្ងៃនេះ', 'Today'), nToday, L('សកម្មភាព', 'actions'))}
      ${kpi('ok', '✅', 'Approve / Reject', counts.approve || 0, periodLabel(st.range), 'approve')}
      ${kpi('violet', '👥', L('អ្នកប្រើសកម្ម', 'Active users'), Object.keys(people).length, top ? L('ច្រើនជាងគេ: ', 'Most: ') + top : '-')}
      ${kpi('bad', '🚨', L('សុវត្ថិភាព', 'Security'), counts.security, L('Login ខុស / គ្មានសិទ្ធិ', 'Failed sign-ins / denied'), 'security')}</div>`);
  } else {
    const lastLogin = all.find(x => x.type === 'LOGIN_SUCCESS');
    mount($('#lgSum'), html`<div class="kpis kpis-sm">
      ${kpi('info', '📅', L('ថ្ងៃនេះ', 'Today'), nToday, L('សកម្មភាព', 'actions'))}
      ${kpi('ok', '✅', 'Approve / Reject', counts.approve || 0, periodLabel(st.range), 'approve')}
      ${kpi('violet', '🏦', L('ការងារធនាគារ', 'Bank work'), (counts.bank || 0) + (counts.phone || 0), L('ធនាគារ + ទូរស័ព្ទ', 'banks + phones'), 'bank')}
      <div class="kpi tone-warn"><div class="k"><span class="ic">🔐</span>${L('Login ចុងក្រោយ', 'Last sign-in')}</div><div class="v" style="font-size:16px">${lastLogin ? String(lastLogin.time).slice(5, 16) : '-'}</div><div class="s">${lastLogin ? logDevice(lastLogin) : ''}</div></div></div>`);
  }
  const cats = LOG_CATS.concat([{ id: 'security', ic: '🚨', km: 'សុវត្ថិភាព', en: 'Security' }]);
  if (!cats.some(c => c.id === st.cat)) st.cat = 'all';
  mount($('#lgCats'), html`${cats.filter(c => c.id === 'all' || c.id === st.cat || counts[c.id]).map(c => html`<button class="chip ${st.cat === c.id ? 'on' : ''}" data-act="logCat" data-mode="${mode}" data-c="${c.id}">${c.ic} ${L(c.km, c.en)} <span class="n">${counts[c.id] || 0}</span></button>`)}`);
  const list = all.filter(x => logMatchesCat(x, st.cat));
  const moreBtn = st.next ? html`<div class="row" style="justify-content:center;margin-top:12px"><button class="btn ghost" data-act="logMore" data-mode="${mode}">⬇️ ${L('មើលចាស់ជាងនេះ', 'Load older')}</button></div>` : html`<div class="xs muted" style="text-align:center;margin-top:12px">${L('— ចប់ —', '— end —')}</div>`;
  if (!list.length) return mount(body, html`${emptyBox('📜', st.q || st.user ? L('រកមិនឃើញ', 'Nothing found') : L('មិនទាន់មានសកម្មភាពក្នុងរយៈពេលនេះ', 'No activity in this period'))}${st.next ? moreBtn : ''}`);
  const upd = updating ? html`<div class="upd-row">${updatingTag()}</div>` : '';
  if (isAll && st.view === 'table' && window.matchMedia('(min-width: 861px)').matches) {
    mount(body, html`${upd}<div class="tbl-wrap"><table class="tbl tbl-logs"><thead><tr><th>${L('ពេលវេលា', 'Time')}</th><th>${t('username')}</th><th>Role</th><th>${L('សកម្មភាព', 'Action')}</th><th>${t('details')}</th><th>${L('ឧបករណ៍', 'Device')}</th></tr></thead>
      <tbody>${list.map(x => html`<tr style="cursor:default"><td class="mono xs nowrap">${x.time}</td><td class="b"><button class="chip chip-user" data-act="logUser" data-u="${x.username}">${x.username}</button></td><td class="small nowrap">${x.role}</td>
      <td><span class="badge ${LOG_DANGER.test(x.type) ? 'st-Stopped' : 'st-Available'}" title="${x.type}">${LOG_IC[logCat(x.type)]} ${logLabel(x.type)}</span></td><td class="small wrap-cell">${x.details}</td><td class="xs muted nowrap" title="${x.device}">${logDevice(x)}</td></tr>`)}</tbody></table></div>${moreBtn}`);
    return;
  }
  const groups = [];
  list.forEach(x => { const day = String(x.time).slice(0, 10); let g = groups[groups.length - 1]; if (!g || g.day !== day) groups.push(g = { day, items: [] }); g.items.push(x); });
  mount(body, html`${upd}${groups.map(g => html`<div class="ml-day"><div class="ml-dh"><span>${dayTitle(g.day)}</span><span class="xs muted">${g.items.length}</span></div>
    <div class="card ml-list">${g.items.map(x => { const c = logCat(x.type); const bad = LOG_DANGER.test(String(x.type)); return html`<div class="ml-it tone-${bad ? 'bad' : LOG_TONE[c]}">
      <div class="ml-ic">${bad ? '🚨' : LOG_IC[c]}</div>
      <div class="grow"><div class="row between wrap" style="gap:6px"><div class="b small">${logLabel(x.type)}</div><div class="xs muted mono nowrap">${String(x.time).slice(11, 16)}</div></div>
      ${isAll ? html`<div class="ml-who"><button class="chip chip-user" data-act="logUser" data-u="${x.username}"><span class="av">${initials(x.username)}</span>${x.username}</button><span class="xs muted">${x.role}</span></div>` : ''}
      <div class="small muted ml-det">${x.details}</div><div class="xs muted" style="margin-top:3px">${logDevice(x)}</div></div></div>`; })}</div></div>`)}
    ${moreBtn}`);
}
ACTIONS.logRange = (b) => {
  const st = logState(b.dataset.mode), r = b.dataset.p || b.dataset.r, was = st.range;
  st.range = PERIODS.some(x => x[0] === r) ? r : 'today';
  if (st.range === 'custom' || was === 'custom') return render({ soft: true });   // show / hide the two date boxes
  $$('[data-act="logRange"]').forEach(x => x.classList.toggle('on', x === b)); loadLogs(st.mode, false);
};
ACTIONS.logCat = (b) => { const st = logState(b.dataset.mode); st.cat = st.cat === b.dataset.c && b.classList.contains('kpi') ? 'all' : b.dataset.c; drawLogs(st.mode, false); };
ACTIONS.logView = (b) => { const st = logState('all'); st.view = b.dataset.v; $$('[data-act="logView"]').forEach(x => x.classList.toggle('on', x === b)); drawLogs('all', false); };
ACTIONS.logUser = (b) => {
  if (route().name !== 'logs') return;
  const st = logState('all'); st.user = st.user === b.dataset.u ? '' : b.dataset.u;
  const us = $('#lgUser'); if (us) { if (st.user && !$$('option', us).some(o => o.value === st.user)) us.insertAdjacentHTML('beforeend', rv(html`<option value="${st.user}">${st.user}</option>`)); us.value = st.user; }
  loadLogs('all', false);
};
ACTIONS.logMore = (b) => { busy(b, true); loadLogs(b.dataset.mode, true); };
ACTIONS.exportLogs = (b) => {
  const mode = b.dataset.mode, st = logState(mode);
  const list = (st.logs || []).filter(x => logMatchesCat(x, st.cat));
  if (!list.length) return toast(L('គ្មានទិន្នន័យសម្រាប់ទាញយក', 'Nothing to download'), 'warn');
  const pr = st.range === 'custom' ? periodRange('custom') : null, tag = pr ? pr.from + '_to_' + pr.to : todayYmd();   // v4.12: the range in the file name
  if (mode === 'all') {
    downloadSheet(`GO7_AuditLogs_${st.user || 'ALL'}_${tag}`, 'Audit logs', ['Time', 'User', 'Role', 'Action', 'Type', 'Details', 'Device'],
      list.map(x => [x.time, x.username, x.role, logLabel(x.type), x.type, x.details, x.device]), 'EXPORT_AUDIT_LOGS');
  } else {
    downloadSheet(`GO7_MyLogs_${(S.profile || {}).username}_${tag}`, 'My logs', ['Time', 'Action', 'Type', 'Details', 'Device'],
      list.map(x => [x.time, logLabel(x.type), x.type, x.details, x.device]), 'EXPORT_MY_LOGS');
  }
};

// ---------------------------------------------------------------------------
// Settings: profile, password, Telegram, exchange rate, agents, users, roles
// ---------------------------------------------------------------------------
const ROLES_CFG = ['Manager', 'Executive', 'Senior Controller', 'Controller', 'Counter'];
const PERM_COL_LABELS = {
  agent: '🕵️ Agent F/M/SG', prevAgent: '⏪ Previous Agent (Reuse)', phone: '📱 Phone Model, Color & Photo', imei: '🔢 Phone IMEI & Document Photos',
  status: '📌 Status', startDate: '📅 Start Date', stopDate: '🛑 Stop Date', count1M: '🗓️ 1 Month Use', totalUse: '📊 Total Date Use',
  shortFloat: '⚠️ Short Float (Debt)', amtPay: '✅ Amt Agent Pay', payCount: '🔢 Payback Count', firstPay: '📆 First Payback Date', remark: '📝 Remark',
  dateReturn: '📥 Date Return from Staff', counterStatus: '🏢 Counter Status', staffInUse: '👤 Staff In Use', billType: '💵 Bill Type (Big / Small Bill & Days)'
};
const PERM_BTN_LABELS = {
  bankProcessing: '🔄 Open Bank Processing Page', addBank: '➕ Add Bank', refreshData: '🔄 Refresh Data', viewOperating: '⚡ Open Operating Page',
  opCardStartUse: '▶️ Operating: Start Use', opCardStopUse: '🛑 Operating: Stop Use', opCardReuse: '🔄 Operating: Reuse', opCardPayback: '💰 Operating: Payback',
  opCardWaiting: '⏳ Operating: Waiting Approval', opCardPendingCounter: '📥 Operating: Pending Counter Receive', opCardReturnedAgent: '📤 Operating: Return to Agent',
  startUse: '▶️ Start Use', stopUse: '🛑 Stop Use', reuse: '🔄 Reuse', payback: '💰 Agent Payback', editStartDate: '📅 Edit Start Date (✏️)', editStopDate: '🛑 Edit Stop Date (✏️)',
  editStaffBill: '👤 Edit Staff In Use & Big/Small Bill (✏️)', viewBillPeriods: '👁️ View Bill Usage Periods', viewRemarkDetail: '📝 View Full Remark',
  viewImeiPhotos: '🔢 View IMEI & 6 Staged Photos', resetBillHistory: '🔄 Reset Old Bill Switch History', inAppTgApprove: '⚡ In-App Approve & Reject (App)', tgApprove: '✈️ Telegram Group Approve & Reject (+ Link Telegram)',
  counterRec: '📥 Counter Received', counterRet: '📤 Return to Agent', viewCounterHistory: '🏢 Counter History', phoneInv: '📱 Open Phone Stock',
  phoneInvAdd: '➕ Add Phone to Stock', invReturnAgent: '📤 Return to Agent (Phone Stock)', invToStaff: '🔵 To Staff Stock', invOffset: '🔄 Offset Old Phone Stock',
  invDamaged: '🔴 Mark Phone Damaged', phoneInvManage: '🛠️ Available / Restore Phone', viewBanksReport: '🏦 Banks Data Explorer', viewDetailReport: '📊 Detailed Debt/Pay Report',
  viewRoster: '📅 Monthly Roster', exportBank: '📥 Export Bank Report', exportPhone: '📥 Export Phone Stock', exportRoster: '📥 Export Roster',
  myLogs: '📜 My Logs (own actions)', changeOwnPwd: '🔑 Change Own Password', roleSettings: '⚙️ Role & Account Settings', auditLogs: '🛡️ Audit Logs (all users)', saveExchangeRate: '💾 Save Exchange Rate',
  // v4.12: key features (used to be fixed to Admin & Manager)
  onlineKick: '🟢 Online now & Kick out (only roles below)', addOldBank: '🗂️ Add Old Bank (already in use)', skipBankPhotos: '📷 Add Bank without Photos / IMEI / Model (fill in later)',
  dailySummary: '📊 Daily Summary Notification', viewCharts: '📈 Charts & Statistics Page',
  bankNotes: '📝 Write Notes on a Bank (own notes can be deleted)'   // v4.19
};
const PERM_GROUPS = [
  { t: '⚡ 1. Operating', keys: ['viewOperating', 'opCardStartUse', 'opCardStopUse', 'opCardReuse', 'opCardPayback', 'opCardWaiting', 'opCardPendingCounter', 'opCardReturnedAgent'] },
  { t: '🏦 2. Bank operations', keys: ['bankProcessing', 'addBank', 'startUse', 'stopUse', 'reuse', 'payback', 'editStartDate', 'editStopDate', 'editStaffBill', 'bankNotes', 'viewBillPeriods', 'viewRemarkDetail', 'viewImeiPhotos', 'resetBillHistory', 'inAppTgApprove', 'tgApprove'] },
  { t: '🏢 3. Counter', keys: ['viewCounterHistory', 'counterRec', 'counterRet'] },
  { t: '📱 4. Phone stock', keys: ['phoneInv', 'phoneInvAdd', 'invReturnAgent', 'invToStaff', 'invOffset', 'invDamaged', 'phoneInvManage'] },
  { t: '📊 5. Reports & export', keys: ['viewBanksReport', 'viewDetailReport', 'viewCharts', 'viewRoster', 'exportBank', 'exportPhone', 'exportRoster'] },
  { t: '⚙️ 6. System', keys: ['refreshData', 'changeOwnPwd', 'myLogs', 'roleSettings', 'auditLogs', 'saveExchangeRate'] },
  { t: '⭐ 7. Key features', note: 'Default: Admin & Manager only. Turn one on for another role when you need it.', keys: ['onlineKick', 'addOldBank', 'skipBankPhotos', 'dailySummary'] }
];
const PERM_NEW = ['onlineKick', 'addOldBank', 'skipBankPhotos', 'dailySummary', 'viewCharts'];   // need server v4.12
const LINKED_PAIRS = {
  startUse: ['opCardStartUse'], opCardStartUse: ['startUse'], stopUse: ['opCardStopUse'], opCardStopUse: ['stopUse'],
  reuse: ['opCardReuse'], opCardReuse: ['reuse'], payback: ['opCardPayback'], opCardPayback: ['payback'],
  counterRec: ['opCardPendingCounter'], opCardPendingCounter: ['counterRec'], counterRet: ['opCardReturnedAgent', 'invReturnAgent'], opCardReturnedAgent: ['counterRet'],
  invReturnAgent: ['counterRet', 'phoneInvManage'], invToStaff: ['phoneInvManage'], invOffset: ['phoneInvManage'], invDamaged: ['phoneInvManage'],
  phoneInv: ['phoneInvAdd', 'phoneInvManage', 'invReturnAgent', 'invToStaff', 'invOffset', 'invDamaged']
};

// ---- v4.10: Settings sub-pages — #/settings/<tab>; each tab shows only to the roles that may use it ----
function rateLooksWrong() { const r = rateNorm(((S.data || {}).settings || {}).exchangeRate); return !(r >= 1000 && r <= 100000); }
function settingsTabs() {
  const p = S.profile || {}, d = S.data || {}, f = d.features || {}, st = d.settings || {};
  const tabs = [{ id: 'account', ic: '👤', label: L('គណនីខ្ញុំ', 'My account'), sub: L('Profile • Password • ដំណឹង', 'Profile • password • alerts') }];
  if (can('tgApprove') || p.telegramLinked || f.tgHealth) tabs.push({ id: 'telegram', ic: '✈️', label: 'Telegram', sub: f.tgHealth ? L('ភ្ជាប់ • ពិនិត្យ Bot', 'Link • bot check') : L('ភ្ជាប់ដើម្បី Approve', 'Link to approve in the group') });
  if (can('saveExchangeRate') || isAdminRole() || (st.agents && st.agents.length) || (f.bankIcons && can('roleSettings'))) tabs.push({ id: 'banks', ic: '🏦', label: L('ធនាគារ & អត្រា', 'Banks & rate'), sub: L('អត្រា • VND • Agent • Icon', 'Rate • VND • agents • icons'), warn: can('saveExchangeRate') && rateLooksWrong() });
  if (can('roleSettings')) tabs.push({ id: 'users', ic: '👥', label: L('អ្នកប្រើ', 'Users'), sub: L('គណនី • Password', 'Accounts • passwords'), n: S.ui.users ? S.ui.users.length : null });
  if (f.kickUser) tabs.push({ id: 'online', ic: '🟢', label: L('កំពុង Online', 'Online now'), sub: L('អ្នក Login • Kick out', 'Logged in • kick out'), n: S.ui.olCount });
  if (can('roleSettings') && st.rolePermissions) tabs.push({ id: 'roles', ic: '🛡️', label: L('សិទ្ធិ Role', 'Role permissions'), sub: L('Role នីមួយៗធ្វើអ្វីបាន', 'What each role can do'), warn: !!S.ui.permDirty });
  if (canDeleteBank()) tabs.push({ id: 'trash', ic: '🗑️', label: L('ធនាគារដែលបានលុប', 'Deleted banks'), sub: S.data && S.data.features && S.data.features.purgeTrash ? L('Restore • លុបទាំងស្រុង', 'Restore • empty') : L('មើល • Restore', 'See • restore'), n: S.ui.trash && S.ui.trash.deleted ? S.ui.trash.deleted : null });
  if (f.security) tabs.push({ id: 'security', ic: '🔐', label: L('ពិនិត្យសុវត្ថិភាព', 'Security check'), sub: L('Password • Sharing', 'Passwords • sharing'), warn: !!(S.ui.sec && S.ui.sec.items.some(x => !x.ok && x.id !== 'hash')) });
  tabs.push({ id: 'device', ic: '📱', label: L('ឧបករណ៍នេះ', 'This device'), sub: L('ឯកសារ • កំណែ App', 'Files • app version') });
  return tabs;
}
function setHead(ic, title, sub, actions) {
  return html`<div class="set-head"><span class="set-hic" aria-hidden="true">${ic}</span><div class="grow"><h2>${title}</h2><p>${sub}</p></div>${actions ? html`<div class="actions">${actions}</div>` : ''}</div>`;
}
function viewSettings(el, arg) {
  const tabs = settingsTabs();
  const cur = tabs.find(x => x.id === arg) || tabs[0];
  const f = (S.data && S.data.features) || {};
  const pages = { account: setAccount, telegram: setTelegram, banks: setBanks, users: setUsers, online: setOnline, roles: setRoles, trash: setTrash, security: setSecurity, device: setDevice };
  mount(el, html`<div class="page-head set-ph"><div><h1>⚙️ ${t('settings')}</h1><p>${L('កំណែ', 'Version')} ${APP_VERSION}${S.data && S.data.version && verLt(S.data.version, MIN_SERVER) ? html` <span class="badge st-Pending" title="${L('ផ្នែក Apps Script ជាកំណែ ', 'The Apps Script part is version ')}${S.data.version}">⚠️ ${S.data.version}</span>` : ''}</p></div></div>
    <div class="set-wrap">
      <nav class="set-nav" aria-label="${t('settings')}">${tabs.map(x => html`<button type="button" class="set-tab ${x.id === cur.id ? 'on' : ''}" data-go="#/settings/${x.id}" data-tab="${x.id}" ${x.id === cur.id ? raw('aria-current="page"') : ''}>
        <span class="st-ic" aria-hidden="true">${x.ic}</span><span class="st-tx"><span class="st-l">${x.label}</span><span class="st-s">${x.sub}</span></span>
        <span class="st-n ${x.n === null || x.n === undefined ? 'hidden' : ''}" data-set-n="${x.id}">${x.n === null || x.n === undefined ? '' : x.n}</span>${x.warn ? html`<span class="st-dot" title="${L('ត្រូវពិនិត្យ', 'Needs a look')}"></span>` : ''}</button>`)}</nav>
      <section class="set-body" id="setBody" data-tab="${cur.id}">${pages[cur.id]()}</section>
    </div>`);
  if (cur.id === 'users') loadUsers();
  if (cur.id === 'online') loadOnline();
  if (cur.id === 'trash') loadTrash();
  if (cur.id === 'security') loadSecurity();
  if (cur.id === 'device') fillStorage();
  if (cur.id === 'telegram') { if (f.tgHealth) fillTgHealth(false); if (TGL) tgTick(); }
  // phones: keep the open tab in view in the scrolling tab row
  const on = $('.set-tab.on', el), nav = $('.set-nav', el);
  if (on && nav && nav.scrollWidth > nav.clientWidth + 4) nav.scrollLeft = Math.max(0, on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2);
}

// 👤 My account
function setAccount() {
  const p = S.profile || {};
  const nm = p.staffName && p.staffName !== '-' ? p.staffName : p.username;
  return html`${setHead('👤', L('គណនីខ្ញុំ', 'My account'), L('Profile, Password, ពណ៌ App និងដំណឹងលើឧបករណ៍នេះ', 'Your profile, password, theme and alerts on this device'))}
    <div class="card set-profile"><div class="sp-top"><div class="avatar sp-av">${initials(p.username)}</div><div class="grow" style="min-width:0"><div class="sp-name ellipsis">${nm}</div>
      <div class="sp-meta"><span class="mono">${p.username}</span>${p.staffId && p.staffId !== '-' ? html` • ID <span class="mono">${p.staffId}</span>` : ''}</div></div><span class="badge sp-role">${p.role}</span></div>
      <div class="card-b"><div class="actions">${can('changeOwnPwd') ? html`<button class="btn ghost" data-act="changePwd">🔑 ${t('changePwd')}</button>` : ''}
        <button class="btn ghost" data-act="toggleTheme">🌓 ${t('theme')}</button>
        <button class="btn bad-ghost" data-act="logout">⎋ ${t('logout')}</button></div>
      ${securityBox()}</div></div>
    ${pushCard(false)}`;
}
// v4.11: VND amounts — Full or Cut 000, one choice for everyone, set by Admin (saved amounts are always full)
function isAdminRole() { return String((S.profile || {}).role || '').toLowerCase() === 'admin'; }
function vndCard() {
  const m = vndMode(), srv = S.data.settings.vndMode !== undefined;
  const opts = [
    { v: 'full', t: L('ពេញ', 'Full'), ex: '1,500,000 ₫', s: L('វាយ 1500000', 'Type 1500000') },
    { v: 'k', t: L('កាត់ 000', 'Cut 000'), ex: '1,500K ₫', s: L('វាយ 1500 = 1,500,000 ₫ • 1.5 = 1,500 ₫', 'Type 1500 = 1,500,000 ₫ • 1.5 = 1,500 ₫') }];
  return html`<div class="card" id="vndCard"><div class="card-h"><h3>💵 ${L('លុយដុង (VND)', 'VND amounts')}</h3><span class="badge mono">${vnd(1500000)}</span></div><div class="card-b">
    <p class="small muted" style="margin-top:0">${L('សម្រាប់អ្នកប្រើទាំងអស់: របៀបបង្ហាញ និងវាយលុយដុងក្នុង App។ App តែងរក្សាទុកលេខពេញ ដូច្នេះ Sheet, Excel និង Telegram មិនប្រែប្រួលទេ។ មានតែ Admin ទេដែលប្តូរបាន។', 'For everyone: how VND shows and how it is typed in the app. The app always saves the full number, so the sheet, Excel and Telegram do not change. Only Admin can change this.')}</p>
    ${srv ? '' : html`<div class="banner warn">⚠️ ${L('ត្រូវបិទភ្ជាប់ Server v4.11 សិន ទើបប្រើជម្រើសនេះបាន', 'Paste server v4.11 first to use this choice')}</div>`}
    <div class="choice-list vnd-modes">${opts.map(o => html`<button type="button" class="choice ${o.v === m ? 'on' : ''}" data-act="setVndMode" data-v="${o.v}" aria-pressed="${o.v === m ? 'true' : 'false'}" ${srv ? '' : raw('disabled')}><span class="dot"></span><div class="grow"><div class="b">${o.t} <span class="vm-ex mono">${o.ex}</span></div><div class="small muted">${o.s}</div></div></button>`)}</div></div></div>`;
}
ACTIONS.setVndMode = (el) => {
  if (!isAdminRole()) return toast(L('មានតែ Admin ទេដែលប្តូរបាន', 'Only Admin can change this'), 'warn');
  const v = el.dataset.v === 'k' ? 'k' : 'full'; if (v === vndMode()) return;
  confirmPwd('💵 ' + (v === 'k' ? L('លុយដុង: កាត់ 000 (1,500K ₫)', 'VND amounts: Cut 000 (1,500K ₫)') : L('លុយដុង: ពេញ (1,500,000 ₫)', 'VND amounts: Full (1,500,000 ₫)')),
    (pwd) => api('saveSettings', { vndMode: v, actionPassword: pwd }));
};

// ✈️ Telegram
function setTelegram() {
  const p = S.profile || {}, d = S.data;
  const tgOk = can('tgApprove');
  const tgRoles = (d.settings && d.settings.tgApproverRoles) || [];
  const link = (tgOk || p.telegramLinked) ? html`<div class="card"><div class="card-h"><h3>✈️ ${t('telegram')} • Approve ${L('ក្នុង Group', 'in group')}</h3>${p.telegramLinked ? html`<span class="badge st-InUse">✓ ${L('បានភ្ជាប់', 'Linked')}</span>` : html`<span class="badge st-Rejected">${L('មិនទាន់ភ្ជាប់', 'Not linked')}</span>`}</div><div class="card-b">
    ${tgOk ? html`<p class="small muted" style="margin-top:0">${L('ភ្ជាប់ Telegram របស់អ្នក ដើម្បីចុច Approve / Reject ក្នុង Group បាន។ អ្នកដែលមិនបានភ្ជាប់ ឬ Role មិនមានសិទ្ធិ នឹងមិនអាចចុចប៊ូតុងក្នុង Group បានទេ។', 'Link your Telegram to approve or reject in the group. People who are not linked, or whose role is not allowed, cannot use the group buttons.')}</p>`
      : html`<div class="banner warn" style="margin-top:0">${L('Role របស់អ្នក (' + p.role + ') មិនមានសិទ្ធិ Approve ក្នុង Telegram ទេ — ប៊ូតុងក្នុង Group នឹងមិនដំណើរការសម្រាប់អ្នកឡើយ។', 'Your role (' + p.role + ') cannot approve in Telegram — the group buttons will not work for you.')}</div>`}
    ${tgRoles.length ? html`<div class="small" style="margin-bottom:12px"><span class="muted">🔐 ${L('Role ដែល Approve ក្នុង Group បាន:', 'Roles that can approve in the group:')}</span> ${tgRoles.map(r => html`<span class="chip chip-static ${r === p.role ? 'on' : ''}">${r}</span> `)}</div>` : ''}
    ${p.telegramLinked && p.telegramName ? html`<div class="tg-who">✈️ <span class="muted">Linked to</span> <b>${p.telegramName}</b></div>` : ''}
    <div id="tgBox">${p.telegramLinked ? html`<div class="actions"><button class="btn bad-ghost" data-act="tgUnlink" data-u="">${t('unlink')}</button></div>` : TGL ? tgLinkBox() : html`<div class="actions"><button class="btn" data-act="tgLink">🔗 ${t('link')} Telegram</button></div>`}</div></div></div>` : '';
  const health = d.features && d.features.tgHealth ? tgHealthCard() : '';
  return html`${setHead('✈️', 'Telegram', L('ភ្ជាប់ Telegram ដើម្បី Approve ក្នុង Group', 'Link Telegram to approve in the group') + (health ? L(' • ពិនិត្យ Bot', ' • check the bot') : ''))}
    ${link && health ? html`<div class="set-grid"><div class="col">${link}</div><div class="col">${health}</div></div>` : html`${link}${health}`}`;
}

// 🏦 Banks & rate
function rateCard() {
  const d = S.data, rate = rateNorm(d.settings.exchangeRate), bad = rateLooksWrong();
  return html`<div class="card" id="rateCard"><div class="card-h"><h3>💱 ${t('rate')}</h3>${bad ? html`<span class="badge st-Rejected">⚠️ ${L('ត្រូវកែ', 'Needs fixing')}</span>` : html`<span class="badge st-InUse mono">1 USD = ${rate.toLocaleString('en-US')} ₫</span>`}</div><div class="card-b">
    ${bad ? html`<div class="banner warn" id="rateWarn" style="margin-top:0">⚠️ ${L('អត្រាដែលបានរក្សាទុកមិនត្រឹមត្រូវ។ សូមវាយអត្រាពិត (ឧ. 25.4 ឬ 25,400) ហើយ Save។', 'The saved rate is not valid. Type the real rate (e.g. 25.4 or 25,400) and save.')}</div>` : ''}
    <div class="field"><label for="setRate">1 USD = ? VND</label><div class="rate-in"><input class="input mono" id="setRate" type="text" inputmode="decimal" autocomplete="off" value="${rate ? rate.toLocaleString('en-US') : ''}" placeholder="25,400"><span class="ri-u">₫</span></div>
      <div class="hint">${L('វាយពេញ (25,400) ឬកាត់ 3 ខ្ទង់ (25.4 = 25,400 • 25 = 25,000)', 'Type it in full (25,400) or in thousands (25.4 = 25,400 • 25 = 25,000)')}</div></div>
    <div class="rate-prev ${bad ? 'bad-t' : ''}" id="ratePrev">${ratePrev(rate)}</div>
    <div class="actions" style="margin-top:12px"><button class="btn" data-act="saveRate">💾 ${t('save')}</button></div></div></div>`;
}
function rateOk(r) { return r >= 1000 && r <= 100000; }
function ratePrev(typed) {
  const r = rateNorm(typed);
  if (!String(typed === undefined || typed === null ? '' : typed).trim()) return L('វាយអត្រា ឧ. 25.4 ឬ 25,400', 'Type the rate, e.g. 25.4 or 25,400');
  if (!rateOk(r)) return L('អត្រាត្រូវនៅចន្លោះ 1,000 និង 100,000 (ឬ 1 – 100 បើកាត់ 3 ខ្ទង់)', 'The rate must be 1,000 – 100,000 (or 1 – 100 in thousands)');
  return '= ' + r.toLocaleString('en-US') + ' ₫ • 1,000,000 ₫ = $' + (1000000 / r).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' • $100 = ' + Math.round(100 * r).toLocaleString('en-US') + ' ₫';
}
document.addEventListener('input', (e) => {
  if (!e.target || e.target.id !== 'setRate') return;
  const p = $('#ratePrev'); if (p) { p.textContent = ratePrev(e.target.value); p.classList.toggle('bad-t', !rateOk(rateNorm(e.target.value))); }
});
// leaving the box shows the full number (25.4 → 25,400)
document.addEventListener('focusout', (e) => {
  if (!e.target || e.target.id !== 'setRate') return;
  const r = rateNorm(e.target.value); if (rateOk(r)) e.target.value = r.toLocaleString('en-US');
});
function agentsCard() {
  const p = S.profile || {}, d = S.data;
  return html`<div class="card"><div class="card-h"><h3>🕵️ ${t('agents')}</h3><span class="badge st-InUse">${d.settings.agents.length}</span></div><div class="card-b">
    <div class="row wrap" style="margin-bottom:12px">${d.settings.agents.map(a => html`<span class="chip" style="cursor:default">${a}</span>`)}</div>
    ${p.isPrimaryAdmin ? html`<div class="row"><input class="input" id="newAgent" placeholder="Agent A"><button class="btn" data-act="addAgent">➕</button></div>` : html`<div class="xs muted">${L('មានតែ ADMIN ទេដែលបង្កើត Agent ថ្មីបាន', 'Only ADMIN can create new agents')}</div>`}</div></div>`;
}
// v4.16: 📱 Shared phone — Admin picks which agents (or All agents) may put several banks on one phone
function shCur() { const c = (S.data.settings || {}).sharedPhone || {}; return { all: !!c.all, agents: (c.agents || []).slice(), max: c.max || 10 }; }
function shDraft() { return S.ui.shDraft || shCur(); }
function shWho(d) { return d.all ? L('Agent ទាំងអស់', 'All agents') : (d.agents.join(', ') || L('គ្មាន (បិទ)', 'Nobody (off)')); }
function shChanged() { const a = shDraft(), b = shCur(); return a.all !== b.all || a.max !== b.max || a.agents.map(x => x.toLowerCase()).sort().join() !== b.agents.map(x => x.toLowerCase()).sort().join(); }
function sharedPhoneCard() {
  const d = S.data, srv = !!(d.features && d.features.sharedPhone), adm = isAdminRole();
  const dr = shDraft(), ags = d.settings.agents || [], off = !srv || !adm, ch = shChanged();
  const isOn = a => dr.all || dr.agents.some(x => x.toLowerCase() === a.toLowerCase());
  const maxOpts = []; for (let i = 2; i <= 30; i++) maxOpts.push(i);
  return html`<div class="card" id="shCard"><div class="card-h"><h3>📱 ${L('ទូរស័ព្ទរួម (1 ទូរស័ព្ទ ច្រើនធនាគារ)', 'Shared phone (one phone, many banks)')}</h3><span class="badge ${dr.all || dr.agents.length ? 'st-InUse' : 'st-Rejected'}">${dr.all ? L('ទាំងអស់', 'All') : dr.agents.length} • ${dr.max}</span></div><div class="card-b">
    <p class="small muted" style="margin-top:0">${L('ជ្រើស Agent ដែលអាចដាក់ធនាគារច្រើនលើទូរស័ព្ទមួយ។ Add bank → Choose phone → 📱 Shared phone។ Stop ធនាគារមួយ ទូរស័ព្ទនៅប្រើ • ធនាគារចុងក្រោយ Stop ទើបទូរស័ព្ទទៅ Counter។', 'Choose the agents who may put several banks on one phone. Add bank → Choose phone → 📱 Shared phone. Stopping one bank keeps the phone in use; the last bank sends it to the counter.')}</p>
    ${srv ? '' : html`<div class="banner warn">⚠️ ${L('ត្រូវបិទភ្ជាប់ Server v4.16 សិន ទើបប្រើជម្រើសនេះបាន', 'Paste server v4.16 first to use this choice')}</div>`}
    <div class="choice-list sh-modes">
      <button type="button" class="choice ${dr.all ? 'on' : ''}" data-act="shMode" data-v="all" aria-pressed="${dr.all ? 'true' : 'false'}" ${off ? raw('disabled') : ''}><span class="dot"></span><div class="grow"><div class="b">👥 ${L('Agent ទាំងអស់', 'All agents')}</div><div class="small muted">${L('Agent គ្រប់គ្នា រួមទាំង Agent ថ្មីដែលបង្កើតពេលក្រោយ', 'Every agent, also agents added later')}</div></div></button>
      <button type="button" class="choice ${dr.all ? '' : 'on'}" data-act="shMode" data-v="pick" aria-pressed="${dr.all ? 'false' : 'true'}" ${off ? raw('disabled') : ''}><span class="dot"></span><div class="grow"><div class="b">☑️ ${L('តែ Agent ដែលខ្ញុំជ្រើស', 'Only the agents I pick')}</div><div class="small muted">${L('ចុចលើឈ្មោះ Agent ខាងក្រោម ដើម្បីបើក / បិទ', 'Tap an agent below to turn it on or off')}</div></div></button>
    </div>
    <div class="sh-agents ${dr.all ? 'dim' : ''}" role="group" aria-label="${L('Agent', 'Agents')}">${ags.map(a => html`<button type="button" class="chip ${isOn(a) ? 'on' : ''}" data-act="shAgent" data-a="${a}" aria-pressed="${isOn(a) ? 'true' : 'false'}" ${off || dr.all ? raw('disabled') : ''}>${isOn(a) ? '✓ ' : ''}${a}</button>`)}</div>
    <div class="field" style="margin-top:12px"><label for="shMax">🏦 ${L('ចំនួនធនាគារអតិបរមាក្នុងទូរស័ព្ទមួយ', 'Most banks on one phone')}</label><select class="input" id="shMax" ${off ? raw('disabled') : ''}>${maxOpts.map(i => html`<option value="${i}" ${i === dr.max ? raw('selected') : ''}>${i} ${L('ធនាគារ', 'banks')}</option>`)}</select></div>
    <div class="sh-sum ${ch ? 'ch' : ''}">📱 <b>${shWho(dr)}</b> • ${L('រហូតដល់ ', 'up to ')}<b>${dr.max}</b> ${L('ធនាគារក្នុងទូរស័ព្ទមួយ', 'banks on one phone')}${ch ? html` <span class="badge st-Pending">${L('មិនទាន់ Save', 'Not saved')}</span>` : ''}</div>
    ${adm ? html`<div class="actions" style="margin-top:12px"><button class="btn" data-act="shSave" ${!srv || !ch ? raw('disabled') : ''}>💾 ${t('save')}</button>${ch ? html`<button class="btn ghost" data-act="shUndo">↩️ ${L('មិនប្តូរ', 'Undo')}</button>` : ''}</div>` : html`<div class="xs muted" style="margin-top:10px">${L('មានតែ Admin ទេដែលប្តូរបាន', 'Only Admin can change this')}</div>`}
  </div></div>`;
}
function shRedraw() { const c = $('#shCard'); if (c) c.outerHTML = rv(sharedPhoneCard()); }
function shEdit(fn) { if (!isAdminRole()) return toast(L('មានតែ Admin ទេដែលប្តូរបាន', 'Only Admin can change this'), 'warn'); const d = shDraft(); S.ui.shDraft = { all: d.all, agents: d.agents.slice(), max: d.max }; fn(S.ui.shDraft); shRedraw(); }
ACTIONS.shMode = (el) => shEdit(d => { d.all = el.dataset.v === 'all'; if (d.all) d.agents = []; else if (!d.agents.length) d.agents = shCur().agents.length ? shCur().agents : ['Agent SG'].filter(a => (S.data.settings.agents || []).indexOf(a) >= 0); });
ACTIONS.shAgent = (el) => shEdit(d => { const a = el.dataset.a, i = d.agents.findIndex(x => x.toLowerCase() === a.toLowerCase()); if (i >= 0) d.agents.splice(i, 1); else d.agents.push(a); });
ACTIONS.shUndo = () => { S.ui.shDraft = null; shRedraw(); };
ACTIONS.shSave = () => {
  if (!isAdminRole() || !shChanged()) return;
  const d = shDraft();
  const note = d.all || d.agents.length ? '' : L('គ្មាន Agent → គ្មានទូរស័ព្ទណាអាចដាក់ធនាគារបន្ថែមបាន (ធនាគារដែលនៅលើទូរស័ព្ទរួមស្រាប់ មិនប្រែប្រួល)', 'Nobody → no phone can take more banks (banks already on a shared phone stay as they are)');
  confirmPwd('📱 ' + L('ទូរស័ព្ទរួម៖ ', 'Shared phone: ') + shWho(d) + ' • ' + d.max, async (pwd) => {
    const r = await api('saveSettings', { sharedPhone: { all: d.all, agents: d.all ? [] : d.agents, max: d.max }, actionPassword: pwd });
    if (r && r.ok) S.ui.shDraft = null;
    return r;
  }, note ? { note: note, tone: 'warn' } : undefined);
};
document.addEventListener('change', (e) => {
  if (!e.target || e.target.id !== 'shMax') return;
  const v = parseInt(e.target.value, 10); if (v >= 2 && v <= 30) shEdit(d => { d.max = v; });
});
function setBanks() {
  const d = S.data;
  const left = [], right = [];
  if (can('saveExchangeRate') || isAdminRole()) left.push(html`${can('saveExchangeRate') ? rateCard() : ''}${isAdminRole() ? vndCard() : ''}`);
  if (d.settings.agents && d.settings.agents.length) left.push(html`${agentsCard()}${isAdminRole() || (d.settings.sharedPhone && agentVisible()) ? sharedPhoneCard() : ''}`);
  if (d.features && d.features.bankIcons && can('roleSettings')) right.push(bankIconsCard());
  return html`${setHead('🏦', L('ធនាគារ & អត្រា', 'Banks & rate'), L('អត្រាប្តូរប្រាក់ Agent ទូរស័ព្ទរួម និង Icon ធនាគារ ដែលគ្រប់គ្នាឃើញ', 'Exchange rate, agents, shared phones and the bank icons everyone sees'))}
    ${left.length > 1 ? html`<div class="set-grid">${left.map(c => html`<div class="col">${c}</div>`)}</div>` : left}${right}`;
}

// 👥 Users
function setUsers() {
  return html`${setHead('👥', L('អ្នកប្រើ', 'Users'), L('បង្កើតគណនី កែ Role, Reset Password, បិទ / បើកគណនី', 'Create accounts, change roles, reset passwords, deactivate'), html`<button class="btn" data-act="userEdit" data-u="">➕ ${L('គណនីថ្មី', 'New account')}</button>`)}
    <div class="banner info">🔐 ${L('Password ត្រូវមានយ៉ាងហោច 8 តួ មានអក្សរ និងលេខ ហើយមិនដាក់ឈ្មោះគណនី។ គណនីដែលមានស្លាក ⚠️ មាន Password ខ្សោយ ហើយនឹងត្រូវប្តូរ Password ពេល Login លើកក្រោយ។', 'Passwords need 8+ characters with letters and numbers, without the account name. Accounts marked ⚠️ have a weak password and must change it at their next sign-in.')}</div>
    <div class="card"><div id="usersBox">${S.ui.usersHtml ? raw(S.ui.usersHtml) : skelTable(6)}</div></div>`;
}

// 🟢 Online now (v4.12: role switch "Online now & Kick out", default Admin & Manager)
function setOnline() {
  const me = S.profile || {};
  const adm = String(me.role || '').toLowerCase() === 'admin';
  return html`${setHead('🟢', L('កំពុង Online', 'Online now'), L('អ្នកដែលកំពុង Login ឥឡូវនេះ។ Kick out = Logout គណនីនោះភ្លាមៗ', 'Who is logged in right now. Kick out logs that account out at once'), html`<button class="btn ghost" data-act="olRefresh">⟳ ${L('ផ្ទុកថ្មី', 'Refresh')}</button>`)}
    <div class="card"><div class="card-h"><h3>👥 ${L('គណនីដែល Login', 'Logged-in accounts')}</h3><span class="xs muted" id="olSub"></span></div><div class="card-b"><div id="olBox">${S.ui.olHtml ? raw(S.ui.olHtml) : html`<div class="ol-list">${[1, 2, 3].map(() => html`<div class="ol-row sk"><div class="sk-av"></div><div class="grow">${skelLines(2)}</div></div>`)}</div>`}</div></div></div>
    <div class="card"><div class="card-b ol-rules">
      <div>⎋ <b>${L('Kick out', 'Kick out')}</b> — ${L('គណនីនោះនឹងត្រូវ Logout លើទូរស័ព្ទ ឬកុំព្យូទ័ររបស់គេ ក្នុងរយៈពេលប្រហែល 15 វិនាទី។ គេអាច Login ម្តងទៀតបាន។', 'the account is logged out on its phone or computer within about 15 seconds. They can log in again.')}</div>
      <div>⛔ ${L('ដើម្បីកុំឱ្យ Login ទៀត សូមប្រើ', 'To stop someone logging in again, use')} ${can('roleSettings') ? html`<a href="#/settings/users">${L('អ្នកប្រើ → បិទគណនី', 'Users → Deactivate')}</a>` : L('អ្នកប្រើ → បិទគណនី', 'Users → Deactivate')}.</div>
      <div>🔒 ${adm ? L('Admin អាច Kick out គ្រប់គណនី។ Role ផ្សេង Kick out បានតែ Role ទាបជាងខ្លួន។', 'The Admin can kick out any account. Every other role can kick out only roles below its own (Manager → Executive → Senior Controller → Controller → Counter).') : L('អ្នកអាច Kick out បានតែ Role ទាបជាង ' + me.role, 'You can kick out only roles below ' + me.role + ' (Manager → Executive → Senior Controller → Controller → Counter). Never the Admin.')}</div>
      ${adm && can('roleSettings') ? html`<div>🛡️ ${L('Role ណាឃើញទំព័រនេះ', 'Which roles see this page:')} <a href="#/settings/roles">${L('សិទ្ធិ Role → 7', 'Role permissions → 7. Key features')}</a></div>` : ''}
      <div>🔐 ${L('ត្រូវវាយ Password របស់អ្នកដើម្បីបញ្ជាក់ ហើយវាត្រូវកត់ក្នុង Audit Logs។', 'You confirm with your password, and it is written to the Audit Logs.')}</div></div></div>`;
}
let PNH_HM = null;
function pnhHm(ms) {
  try { if (!PNH_HM) PNH_HM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', hour: '2-digit', minute: '2-digit', hour12: false }); return PNH_HM.format(new Date(ms)); }
  catch (e) { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
}
function sinceText(ms) { if (!ms) return '-'; const d = pnhYmd(ms); return (d === todayYmd() ? '' : d.slice(8, 10) + '/' + d.slice(5, 7) + ' ') + pnhHm(ms); }
function agoShort(ms) { const m = Math.floor(Math.max(0, ms) / 60000); return m < 1 ? L('ទើបតែ', 'just now') : m < 60 ? L(m + ' នាទីមុន', m + ' min ago') : L(Math.floor(m / 60) + ' ម៉ោងមុន', Math.floor(m / 60) + ' h ago'); }
function devIc(dev) { return /iPhone|iPad|Android/i.test(dev || '') ? '📱' : '💻'; }
function olRow(s, now) {
  const idle = now - (s.seen || s.since || now), live = idle < 5 * 60000;
  return html`<div class="ol-row ${s.me ? 'me' : ''}" data-ol="${s.username}">
    <div class="ol-av"><div class="avatar">${initials(s.username)}</div><i class="ol-dot ${live ? 'live' : 'idle'}" title="${live ? L('សកម្ម', 'Active now') : L('ស្ងាត់', 'Idle')}"></i></div>
    <div class="grow ol-info"><div class="ol-name"><b class="ellipsis">${s.staffName || s.username}</b><span class="mono xs muted">${s.username}</span>${s.me ? html`<span class="badge st-InUse">${L('អ្នក', 'You')}</span>` : ''}</div>
      <div class="ol-meta"><span class="ol-role">${s.role || '-'}</span>${s.device ? html`<span>${devIc(s.device)} ${s.device}</span>` : ''}<span>🕘 ${L('Login ពី', 'In since')} ${sinceText(s.since)}</span><span class="${live ? 'ok-t' : ''}">${live ? '● ' + L('សកម្ម', 'Active now') : L('សកម្មចុងក្រោយ ', 'Last active ') + agoShort(idle)}</span></div></div>
    <div class="ol-act">${s.canKick ? html`<button type="button" class="btn sm bad-ghost" data-act="kickUser" data-u="${s.username}">⎋ Kick out</button>`
      : s.me ? html`<span class="xs muted">${L('ឧបករណ៍នេះ', 'This device')}</span>`
      : html`<span class="ol-lock" title="${L('អាច Kick out បានតែ Role ទាបជាងអ្នក', 'You can kick out only roles below yours')}">🔒 ${L('មិនអាច Kick', 'Cannot kick out')}</span>`}</div></div>`;
}
async function loadOnline(btn, quiet) {
  const box = $('#olBox'); if (!box) return;
  clearTimeout(S.ui.olT);
  if (btn) busy(btn, true);
  try {
    const r = await api('sessions', {}, quiet ? { bg: true } : null);
    S.ui.olList = r.sessions || [];
    S.ui.olCount = S.ui.olList.length;
    const now = r.now || Date.now();
    if (!$('#olBox')) return;
    const out = S.ui.olList.length ? html`<div class="ol-list">${S.ui.olList.map(s => olRow(s, now))}</div>` : emptyBox('🌙', L('គ្មាននរណា Login ទេ', 'Nobody is logged in'));
    S.ui.olHtml = rv(out);
    mount($('#olBox'), out);
    const n = $('[data-set-n="online"]'); if (n) { n.textContent = String(S.ui.olCount); n.classList.remove('hidden'); }
    const sub = $('#olSub'); if (sub) sub.textContent = L(S.ui.olCount + ' នាក់ • ', S.ui.olCount + ' online • ') + L('ផ្ទុក ', 'updated ') + pnhHm(Date.now());
  } catch (e) { if ($('#olBox') && !(e && e.code === 'AUTH')) mount($('#olBox'), html`<div class="banner bad">${e.message}</div>`); }
  finally {
    if (btn) busy(btn, false);
    // refresh by itself every 30 s while this page is open
    S.ui.olT = setTimeout(() => { if ($('#olBox') && document.visibilityState === 'visible') loadOnline(null, true); }, 30000);
  }
}
ACTIONS.olRefresh = (b) => loadOnline(b);
ACTIONS.kickUser = (b) => {
  const s = (S.ui.olList || []).find(x => x.username === b.dataset.u); if (!s) return;
  confirmPwd('⎋ Kick out • ' + s.username, async (pwd, m) => {
    const r = await api('kickUser', { username: s.username, actionPassword: pwd });
    doneMsg(m, r);
    loadOnline();
    return null;
  }, { label: '⎋ Kick out', kind: 'bad', tone: 'warn',
    summary: html`<div class="ol-row" style="margin-bottom:12px"><div class="ol-av"><div class="avatar">${initials(s.username)}</div></div><div class="grow ol-info"><div class="ol-name"><b>${s.staffName || s.username}</b><span class="mono xs muted">${s.username}</span></div><div class="ol-meta"><span class="ol-role">${s.role}</span>${s.device ? html`<span>${devIc(s.device)} ${s.device}</span>` : ''}</div></div></div>`,
    note: L(s.username + ' នឹងត្រូវ Logout ភ្លាមៗ ហើយអ្វីដែលគេកំពុងវាយនឹងបាត់។ គេអាច Login ម្តងទៀតបាន។', s.username + ' is logged out at once, and anything they were typing is lost. They can log in again.') });
};

// 🛡️ Role permissions
function setRoles() {
  const d = S.data;
  return html`${setHead('🛡️', L('សិទ្ធិ Role', 'Role permissions'), L('ជួរឈរ និងប៊ូតុងដែល Role នីមួយៗអាចប្រើ', 'The columns and buttons each role can use'), html`<button class="btn" data-act="saveRoles">💾 ${t('save')}</button>`)}
    <div class="banner info">👆 ${L('ជ្រើស Role ម្តងមួយ → បើក/បិទ សិទ្ធិនីមួយៗ → ចុច 💾 រក្សាទុក។ ការកែមិនទាន់រក្សាទុក មានសញ្ញា ● ហើយអាចចុច ↩️ មិនយក បាន។', 'Pick one role → switch each permission on/off → press 💾 Save. Unsaved changes are marked ● and can be undone with ↩️.')}
      <details class="perm-more"><summary>${L('ព័ត៌មានបន្ថែម', 'More info')}</summary>✈️ ${L('"Telegram Group Approve" = អ្នកណាអាចភ្ជាប់ Telegram ហើយចុច Approve/Reject ក្នុង Group។ "In-App Approve" = Approve ក្នុង App។', '"Telegram Group Approve" = who can link Telegram and press Approve/Reject in the group. "In-App Approve" = approve inside the app.')}<br>⚠️ ${L('កំឡុងពេលប្រើប្រព័ន្ធចាស់ និង v4 ស្របគ្នា សូមកែសិទ្ធិនៅកន្លែងតែមួយ (v4)។', 'While the old system and v4 run side by side, edit permissions in one place only (v4).')}</details></div>
    ${permSrvNew() ? html`<div class="banner ok perm-new">⭐ ${L('ចំណុចសំខាន់ៗ (Online now, Add old bank, …) នៅផ្នែក 7', 'Key features (Online now, Add old bank, add without photos, daily summary) are in section 7. Charts is in section 5.')}</div>`
      : html`<div class="banner warn perm-new">⭐ ${L('សូម Paste Server v4.12 សិន', 'Paste server v4.12 to set Online now, Add old bank, add without photos, daily summary and Charts per role. Until then they stay Admin & Manager only.')}</div>`}
    <div id="permBox">${permMatrix(d.settings.rolePermissions)}</div>`;
}

// 🗑️ v4.21: deleted banks (Admin only; the server checks it too). The row waits in the Bank_Trash tab until an
// Admin restores it, or deletes it forever (one line, or 🧹 Empty for the whole list)
function canPurge() { return isAdminRole() && !!(S.data && S.data.features && S.data.features.purgeTrash); }
function canEditBank() { return isAdminRole() && !!(S.data && S.data.features && S.data.features.editBank); }
function canDeleteBank() { return isAdminRole() && !!(S.data && S.data.features && S.data.features.deleteBank); }
function setTrash() {
  return html`${setHead('🗑️', L('ធនាគារដែលបានលុប', 'Deleted banks'), L('ធនាគារដែល Admin បានលុប — Restore ត្រឡប់មកវិញបាន', 'Banks an Admin deleted. Restore puts one back as it was'), html`${canPurge() ? html`<button class="btn bad-ghost ${S.ui.trash && (S.ui.trash.items || []).length ? '' : 'hidden'}" id="trEmpty" data-act="trashEmpty">🧹 ${L('លុបទាំងអស់ (Empty)', 'Empty')}</button>` : ''}<button class="btn ghost" data-act="trashRefresh">⟳ ${L('ផ្ទុកថ្មី', 'Refresh')}</button>`)}
    <div class="card"><div class="card-b"><div id="trBox">${S.ui.trash ? trashList(S.ui.trash) : skelList(3)}</div></div></div>
    <div class="card"><div class="card-b ol-rules">
      <div>🏦 ${L('លុបនៅទំព័រធនាគារ', 'To delete: open the bank → 🗑️ Delete.')}</div>
      <div>♻️ ${L('ទិន្នន័យទាំងមូលនៅក្នុង tab Bank_Trash', 'Deleted by mistake? Restore brings it back: the whole row waits in the "Bank_Trash" tab of the Google Sheet.')}</div>
      ${canPurge() ? html`<div>🧹 ${L('លុបចេញទាំងស្រុង៖ មិនអាច Restore វិញ', 'Delete forever / Empty: the bank, its payback, counter lines and notes are erased and cannot come back. The audit log keeps who deleted what. Photos stay in Google Drive.')}</div>` : ''}
      <div>🔒 ${L('មានតែ Admin', 'Only the Admin role sees this page and the Delete button.')}</div></div></div>`;
}
function trashList(d) {
  const items = d.items || [];
  if (!items.length) return emptyBox('🗑️', L('មិនទាន់មានធនាគារដែលបានលុប', 'No deleted banks'));
  return html`<div class="tr-list">${items.map(x => {
    const gone = x.status === 'Deleted';
    return html`<div class="tr-row ${gone ? '' : 'back'}" data-tr="${x.id}">${bankIcon(x.bankType, 'logo')}
      <div class="grow tr-info"><div class="tr-name"><b>${x.bankName || '-'}</b> ${gone ? '' : html`<span class="badge st-InUse">♻️ ${L('បាន Restore', 'Restored')}</span>`}</div>
        <div class="small muted">${x.bankType} • <span class="mono">${x.bankNumber || '-'}</span> • <span class="mono">${x.recordId}</span></div>
        <div class="tr-meta"><span>📌 ${stLabel(x.bankStatus)}</span>${x.agent && x.agent !== '-' ? html`<span>🕵️ ${x.agent}</span>` : ''}${x.phoneId && x.phoneId !== '-' ? html`<span>📱 ${x.phoneId}${x.phoneGone && gone ? L(' (លុបពីស្តុកដែរ)', ' (removed from stock too)') : ''}</span>` : ''}${x.shortFloat ? html`<span class="tr-debt">💸 ${vnd(x.shortFloat)}</span>` : ''}</div>
        <div class="tr-why">📝 ${x.reason}</div>
        <div class="xs muted">🗑️ ${x.by} • ${x.at}${gone ? '' : ` • ♻️ ${x.restoredBy} • ${x.restoredAt}`}</div></div>
      ${gone || canPurge() ? html`<div class="tr-btns">${gone ? html`<button type="button" class="btn sm" data-act="restoreBank" data-id="${x.id}">♻️ Restore</button>` : ''}
        ${canPurge() ? html`<button type="button" class="btn sm ${gone ? 'bad-ghost' : 'ghost'}" data-act="purgeBank" data-id="${x.id}">${gone ? html`🗑️ ${L('លុបចេញទាំងស្រុង', 'Delete forever')}` : html`✕ ${L('យកចេញពីបញ្ជី', 'Clear')}`}</button>` : ''}</div>` : ''}</div>`;
  })}</div>${d.total > items.length ? html`<div class="xs muted" style="text-align:center;margin-top:10px">${L('បង្ហាញ ' + items.length + ' ចុងក្រោយ ក្នុង ' + d.total, 'The latest ' + items.length + ' of ' + d.total + ' (all of them are in the Bank_Trash tab)')}</div>` : ''}`;
}
async function loadTrash(btn) {
  if (btn) busy(btn, true);
  try {
    const r = await api('bankTrash', {}, { bg: !btn });
    S.ui.trash = r;
    const box = $('#trBox'); if (box) mount(box, trashList(r));
    const em = $('#trEmpty'); if (em) em.classList.toggle('hidden', !(r.items || []).length);
    const n = $('[data-set-n="trash"]'); if (n) { n.textContent = r.deleted || ''; n.classList.toggle('hidden', !r.deleted); }
  } catch (e) {
    const box = $('#trBox');
    if (box && !S.ui.trash) mount(box, html`<div class="banner bad">${e.message}</div>`); else if (btn) toast(e.message, 'bad');
  } finally { if (btn) busy(btn, false); }
}
ACTIONS.trashRefresh = (b) => loadTrash(b);
ACTIONS.restoreBank = (el) => {
  const x = ((S.ui.trash || {}).items || []).find(i => i.id === el.dataset.id); if (!x) return;
  confirmPwd('♻️ ' + L('Restore ធនាគារ', 'Restore bank'), async (pwd) => {
    const r = await api('restoreBank', { trashId: x.id, actionPassword: pwd });
    loadTrash();
    return r;
  }, {
    label: '♻️ Restore', kind: 'ok',
    summary: html`<div class="bank-pill">${bankIcon(x.bankType, 'logo')}<div class="grow"><div class="b">${x.bankName}</div><div class="small muted mono">${x.bankNumber} • ${x.recordId}</div></div>${stBadge(x.bankStatus)}</div>`,
    note: L('ធនាគារត្រឡប់ទៅបញ្ជីវិញដូចមុន', 'The bank goes back to the list as it was') + (x.phoneId && x.phoneId !== '-' && ACTIVE_ST.indexOf(x.bankStatus) >= 0 ? L(' ហើយយកទូរស័ព្ទ ' + x.phoneId + ' វិញ', ', and takes phone ' + x.phoneId + ' again (if no other bank uses it now)') : '') + '.'
  });
};
// 🔐 Security check (v4.22, ADMIN account only)
function setSecurity() {
  return html`${setHead('🔐', L('ពិនិត្យសុវត្ថិភាព', 'Security check'), L('អ្វីដែលមានសុវត្ថិភាព និងអ្វីដែលត្រូវធ្វើ', 'What is safe and what needs work'), html`<button class="btn ghost sm" data-act="secRefresh">↻ ${t('refresh')}</button>`)}
    <div id="secBody">${S.ui.sec ? secBody(S.ui.sec) : html`<div class="card"><div class="card-b small muted"><span class="spin"></span> ${L('កំពុងពិនិត្យ…', 'Checking…')}</div></div>`}</div>`;
}
function secBody(r) {
  const later = r.items.filter(x => !x.ok && x.id === 'hash'), bad = r.items.filter(x => !x.ok && x.id !== 'hash');
  return html`<div class="card"><div class="card-h"><h3>🛡️ ${bad.length ? bad.length + (bad.length === 1 ? ' thing needs work' : ' things need work') : 'All good'}</h3></div><div class="card-b sec-list">
      ${r.items.map(x => html`<div class="sec-it ${x.ok ? 'ok' : later.indexOf(x) >= 0 ? 'later' : 'bad'}" data-sec="${x.id}"><span class="sec-m" aria-hidden="true">${x.ok ? '✅' : later.indexOf(x) >= 0 ? '⏳' : '⚠️'}</span><div class="grow"><div class="b">${x.title}</div><div class="small muted">${x.info}</div></div></div>`)}</div></div>
    ${r.plain ? html`<div class="card" id="secErase"><div class="card-h"><h3>🔑 Readable passwords in the Google Sheet</h3></div><div class="card-b">
      <p class="small" style="margin-top:0">The Users tab still shows the password of ${r.plain} account${r.plain === 1 ? '' : 's'}. The app does not need them: everyone keeps signing in with the same password after they are erased.</p>
      <div class="banner warn">This cannot be undone. After it, nobody can look up a password in the Sheet. Use Users → Reset password when someone forgets.</div>
      <div class="actions"><button class="btn bad" data-act="secErase">Erase the readable passwords</button></div></div></div>` : ''}
    <div class="card"><div class="card-h"><h3>📱 Devices ADMIN signed in on</h3><span class="badge">${r.devices.length}</span></div><div class="card-b">
      ${r.devices.length ? html`<div class="tgh-kv">${r.devices.map(d => html`<div class="k">${d.d}</div><div class="v">${agoText(d.at)}</div>`)}</div>` : html`<div class="small muted">None yet. A device is added at the next sign-in.</div>`}
      <div class="hint" style="margin-top:10px">These devices can sign in even while someone else is trying wrong passwords for ADMIN. Changing the ADMIN password removes all of them except the one you use.</div></div></div>`;
}
async function loadSecurity(btn) {
  if (btn) busy(btn, true);
  try {
    S.ui.sec = await api('securityStatus', {}, { bg: !btn });
    const box = $('#secBody'); if (box) mount(box, secBody(S.ui.sec));
  } catch (e) {
    const box = $('#secBody');
    if (box && !S.ui.sec) mount(box, html`<div class="banner bad">${e.message}</div>`); else if (btn) toast(e.message, 'bad');
  } finally { if (btn) busy(btn, false); }
}
ACTIONS.secRefresh = (b) => loadSecurity(b);
ACTIONS.secErase = () => {
  const r = S.ui.sec || {}; if (!r.plain) return;
  confirmPwd('🔑 Erase the readable passwords', async (pwd, m) => {
    const word = $('#seWord', m.body).value.trim().toUpperCase();
    if (word !== 'ERASE') throw new Error('Please type ERASE');
    const x = await api('erasePasswords', { confirm: word, actionPassword: pwd });
    loadSecurity();
    return x;
  }, { label: 'Erase', kind: 'bad',
    summary: html`<div class="banner warn">The readable password of ${r.plain} account${r.plain === 1 ? '' : 's'} is erased from the Users tab. This cannot be undone. Sign-in stays the same for everyone.</div>
      <div class="field"><label class="req" for="seWord">Type ERASE</label><input class="input mono upper" id="seWord" autocomplete="off" autocapitalize="characters"></div>` });
};

// Delete forever: one line, or everything in the list. It cannot be undone, so it says exactly what goes and wants a tick
function purgeNotes(list) {
  const gone = list.filter(x => x.status === 'Deleted'), back = list.length - gone.length, sum = k => gone.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  const n = (v, one, many) => v + ' ' + (v === 1 ? one : many), logs = [sum('pays') ? n(sum('pays'), 'payback line', 'payback lines') : '', sum('counters') ? n(sum('counters'), 'counter line', 'counter lines') : ''].filter(Boolean);
  const out = [];
  if (gone.length) out.push(['🗑️', L(`លុបចេញទាំងស្រុង ${gone.length} ធនាគារ`, n(gone.length, 'bank is', 'banks are') + ' erased' + (logs.length ? ', with ' + logs.join(' and ') : '') + '. This cannot be undone.'), 'w']);
  if (sum('shortFloat')) out.push(['💸', html`${L('បំណុលនៅសល់ ', 'Still owed on ' + (gone.length === 1 ? 'it' : 'them') + ': ')}<b>${vnd(sum('shortFloat'))}</b>`, 'w']);
  const ph = gone.filter(x => x.phoneGone).map(x => x.phoneId);
  if (ph.length) out.push(['📱', L('ទូរស័ព្ទដែលបានលុបពីស្តុក៖ ', 'Removed from stock with it, also for good: ') + ph.join(', '), '']);
  if (back) out.push(['♻️', L(`${back} ជួរ Restored ចេញពីបញ្ជី`, n(back, 'restored line leaves', 'restored lines leave') + ' this list. Those banks stay as they are.'), '']);
  out.push(['📜', L('Audit log នៅដដែល', 'The audit log keeps what was deleted, when and by whom.'), 'ok']);
  return html`<div class="del-notes">${out.map(x => html`<div class="${x[2]}"><span>${x[0]}</span><div>${x[1]}</div></div>`)}</div>`;
}
function purgeWindow(title, label, list, head, data) {
  const gone = list.some(x => x.status === 'Deleted');
  confirmPwd(title, async (pwd, m) => {
    if (gone && !$('#pgOk', m.body).checked) throw new Error(L('សូមធីកថាអ្នកយល់ព្រម', 'Please tick that you understand it cannot be undone'));
    const r = await api('purgeTrash', Object.assign({ actionPassword: pwd }, data));
    loadTrash();
    return r;
  }, { label, kind: gone ? 'bad' : '', summary: html`${head || ''}${purgeNotes(list)}${gone ? html`<label class="check" style="margin-bottom:14px"><input type="checkbox" id="pgOk"> ${L('ខ្ញុំយល់ថា មិនអាចយកមកវិញបានទេ', 'I understand it cannot be undone')}</label>` : ''}` });
}
ACTIONS.purgeBank = (el) => {
  const x = ((S.ui.trash || {}).items || []).find(i => i.id === el.dataset.id); if (!x || !canPurge()) return;
  const gone = x.status === 'Deleted', tt = gone ? '🗑️ ' + L('លុបចេញទាំងស្រុង', 'Delete forever') : '✕ ' + L('យកចេញពីបញ្ជី', 'Clear from the list');
  purgeWindow(tt, tt, [x], html`<div class="bank-pill">${bankIcon(x.bankType, 'logo')}<div class="grow"><div class="b">${x.bankName}</div><div class="small muted mono">${x.bankNumber} • ${x.recordId}</div></div>${stBadge(x.bankStatus)}</div>`, { trashId: x.id });
};
ACTIONS.trashEmpty = () => {
  const d = S.ui.trash || {}, items = d.items || []; if (!items.length || !canPurge()) return;
  const no = x => parseInt(String(x.id).split('-')[1], 10) || 0, top = items.reduce((a, x) => (no(x) > no(a) ? x : a), items[0]);
  const more = d.total > items.length ? html`<div class="banner warn">${L('', `The list shows ${items.length} of ${d.total}; all ${d.total} are erased.`)}</div>` : '';
  purgeWindow('🧹 ' + L('លុបទាំងអស់ (Empty)', 'Empty deleted banks'), '🧹 ' + L('លុបទាំងអស់', 'Empty'), items, more, { all: true, upTo: top.id });
};
// may the phone leave the stock together with the bank? '' = yes, otherwise why not
function phoneKeepWhy(b) {
  const list = (S.data.banks || []).filter(x => x.phoneId === b.phoneId && x.recordId !== b.recordId && !x.isRejected).map(x => x.recordId);
  return list.length ? list.join(', ') : '';
}
function delPhoneChoice(b) {
  const p = b.phoneId && b.phoneId !== '-' ? phoneById(b.phoneId) : null;
  return p && canPurge() && !phoneKeepWhy(b) ? p : null;
}
// what deleting this bank changes, shown before the password
function delNotes(b) {
  const out = [], owe = b.shortFloat || 0, active = !b.isRejected && ACTIVE_ST.indexOf(b.status) >= 0;
  if (b.status === 'In Use') out.push(['⚠️', L('ធនាគារនេះកំពុងប្រើ (In Use)', 'This bank is In Use now. If it was really used, Stop Use is the right button — not Delete.'), 'w']);
  if (owe > 0) out.push(['💸', html`${L('នៅជំពាក់ ', 'It still has a short float of ')}<b>${vnd(owe)}</b>${L(' — នឹងមិនរាប់ក្នុងរបាយការណ៍ទៀត', ' — it will no longer be counted in the reports.')}`, 'w']);
  const same = b.bankNumber ? (S.data.banks || []).filter(x => x.recordId !== b.recordId && !x.isRejected && x.bankType === b.bankType && x.bankNumber === b.bankNumber) : [];
  if (same.length) out.push(['🔁', L('លុបតែជុំនេះ', 'Only this cycle is deleted. ' + same.map(x => x.recordId).join(', ') + (same.length === 1 ? ' (same bank) stays.' : ' (same bank) stay.')), '']);
  if (b.phoneId && b.phoneId !== '-') {
    const others = banksOnPhone(b.phoneId, b.recordId);
    if (others.length) out.push(['📱', L('ទូរស័ព្ទនៅប្រើជាមួយធនាគារផ្សេង', `Phone ${b.phoneId} stays In Use with ${others.length} other bank${others.length === 1 ? '' : 's'}.`), '']);
    else if (delPhoneChoice(b)) { /* the Admin chooses below */ }
    else if (active) out.push(['📱', L('ទូរស័ព្ទត្រឡប់ទៅ Available', `Phone ${b.phoneId} goes back to Available (staff stock). The phone itself is not deleted.`), '']);
    else out.push(['📱', L('ទូរស័ព្ទមិនប្តូរ', `Phone ${b.phoneId} stays in stock as it is.`), '']);
  }
  out.push(['♻️', L('អាច Restore វិញ', 'You can bring it back: Settings → 🗑️ Deleted banks → Restore.'), 'ok']);
  return html`<div class="del-notes">${out.map(x => html`<div class="${x[2]}"><span>${x[0]}</span><div>${x[1]}</div></div>`)}</div>`;
}
function waitingWindow(b, title, text) {
  openModal({ title, render(m) {
    mount(m.body, html`${bankPill(b)}<div class="banner warn">⏳ ${text}</div>`);
    mount(m.foot, html`<button class="btn ghost" data-close>${t('close')}</button>${can('inAppTgApprove') ? html`<button class="btn" data-go="#/approvals">✅ ${t('approvals')} →</button>` : ''}`);
  } });
}
ACTIONS.deleteBank = (el) => {
  const b0 = bankByRec(el.dataset.rec); if (!b0 || !canDeleteBank()) return;
  const title = '🗑️ ' + L('លុបធនាគារ', 'Delete bank');
  if ((b0.pending || []).length) return waitingWindow(b0, title, L('ធនាគារនេះមានសំណើរង់ចាំ', 'This bank has a request waiting for approval. Approve or reject it first, then you can delete the bank.'));   // the server refuses it too
  const ph = delPhoneChoice(b0), act0 = !b0.isRejected && ACTIVE_ST.indexOf(b0.status) >= 0;
  let phPick = 'keep';
  bankModal(b0.recordId, title, (b) => html`${delNotes(b)}
    ${ph ? html`<div class="field"><label class="lbl">📱 ${L('ទូរស័ព្ទ', 'Its phone')} ${ph.phoneId} • ${ph.model} (${ph.color})</label>${choiceList('dbPhone', [
      { v: 'keep', t: '📦 ' + L('ទុកក្នុងស្តុក', 'Keep it in Phone stock'), s: act0 ? L('ត្រឡប់ទៅ Available', 'It goes back to Available (staff stock).') : L('នៅដដែល', 'It stays as it is: ' + stLabel(ph.stockStatus) + '.') },
      { v: 'remove', t: '🗑️ ' + L('លុបពីស្តុកជាមួយគ្នា', 'Delete it from Phone stock too'), s: L('សម្រាប់ទូរស័ព្ទដែលបញ្ចូលខុស', 'For a phone that was typed by mistake. Restore brings both back.') }], 'keep')}</div>` : ''}
    <div class="field"><label for="dbWhy" class="req">📝 ${L('មូលហេតុ', 'Reason')}</label><input class="input" id="dbWhy" maxlength="200" autocomplete="off" placeholder="${L('ឧ. បញ្ចូលខុសលេខ', 'e.g. wrong number, added twice')}"></div>`,
  title, 'bad', async (b, m) => {
    const why = val('dbWhy', m.body).trim();
    if (why.length < 3) throw new Error(L('សូមវាយមូលហេតុ', 'Please type why you delete this bank'));
    const r = await api('deleteBank', Object.assign({ recordId: b.recordId, reason: why, actionPassword: pwdOf(m) }, ph && phPick === 'remove' ? { removePhone: true } : {}));
    S.ui.trash = null;
    m.after = () => { if (route().name === 'bank') go('#/banks'); };   // its page is gone
    return r;
  });
  const m = modalStack[modalStack.length - 1];
  if (m && ph) bindChoices(m.body, 'dbPhone', v => { phPick = v; });
};

// 📱 This device
function devName() {
  const ua = navigator.userAgent || '';
  const os = /iPad/.test(ua) ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [os, br].filter(Boolean).join(' • ') || '-';
}
function setDevice() {
  const d = S.data || {};
  const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  return html`${setHead('📱', L('ឧបករណ៍នេះ', 'This device'), L('ឯកសារដែលរក្សាទុកលើឧបករណ៍នេះ និងកំណែ App', 'Files kept on this device and the app version'))}
    <div class="set-grid"><div class="col">${storageCard()}</div>
    <div class="col"><div class="card"><div class="card-h"><h3>ℹ️ ${L('អំពី App', 'About the app')}</h3>${d.version && verLt(d.version, MIN_SERVER) ? html`<span class="badge st-Pending">⚠️ Server ${d.version}</span>` : html`<span class="badge st-InUse">✓ ${L('ធម្មតា', 'Up to date')}</span>`}</div><div class="card-b">
      <dl class="about-list"><dt>App</dt><dd class="mono">v${APP_VERSION}</dd><dt>Server</dt><dd class="mono">${d.version ? 'v' + d.version : '-'}</dd>
        <dt>${L('ឧបករណ៍', 'Device')}</dt><dd>${devIc(devName())} ${devName()}</dd><dt>${L('ដំឡើង', 'Installed')}</dt><dd>${standalone ? '✓ ' + L('ពី Home Screen', 'Home Screen app') : L('ក្នុង Browser', 'In the browser')}</dd>
        <dt>${L('ពណ៌', 'Theme')}</dt><dd><button class="btn sm ghost" data-act="toggleTheme">🌓 ${t('theme')}</button></dd></dl>
      ${isIosDevice() && standalone ? iosTopBox() : ''}
      ${UPD.v ? html`<div class="banner info" style="margin:12px 0 0">✨ ${updText()}</div>` : ''}
      <div class="actions" style="margin-top:14px">${UPD.v ? html`<button class="btn" data-act="doUpdate">⬆️ Update</button>` : html`<button class="btn ghost" data-act="checkUpdate">🔄 ${L('ពិនិត្យ Version ថ្មី', 'Check for updates')}</button>`}<button class="btn bad-ghost" data-act="logout">⎋ ${t('logout')}</button></div></div></div></div></div>`;
}

// v4.11.1: iPhone Home Screen app — move the top bar if iOS leaves a gap or puts it under the clock
function iosTopBox() {
  const m = iosTopMode();
  const opts = [['auto', '✨ ' + L('ស្វ័យប្រវត្តិ', 'Auto')], ['up', '⬆️ ' + L('ឡើងលើ', 'Move up')], ['down', '⬇️ ' + L('ចុះក្រោម', 'Move down')]];
  return html`<div class="ios-top" id="iosTopBox"><div class="b">📐 ${L('ទីតាំង Top bar', 'Top bar position')}</div>
    <div class="seg ios-top-seg" role="group">${opts.map(([k, lb]) => html`<button type="button" class="${k === m ? 'on' : ''}" data-act="iosTop" data-m="${k}" aria-pressed="${k === m ? 'true' : 'false'}">${lb}</button>`)}</div>
    <div class="hint">${L('មានចន្លោះទំនេរធំនៅខាងលើ → Move up • Top bar នៅក្រោមម៉ោង → Move down', 'Big empty space above it → Move up • Top bar under the clock → Move down')}</div></div>`;
}

// ---- v4.9: Bank icons — which Vietnamese bank each bank type shows (v4.10: remove + unsaved marks) ----
const VN_BANKS_SORTED = VN_BANKS.slice().sort((a, b) => a.n.localeCompare(b.n));
function bankTypeCounts() { const n = {}; ((S.data && S.data.banks) || []).forEach(b => { const tp = String(b.bankType || '').trim().toUpperCase(); if (tp) n[tp] = (n[tp] || 0) + 1; }); return n; }
function biSaved() { return (S.data && S.data.settings && S.data.settings.bankIcons) || {}; }
function biChanges() {
  const draft = S.ui.biDraft || {}, before = biSaved();
  return Array.from(new Set(Object.keys(draft).concat(Object.keys(before)))).filter(k => (draft[k] || '') !== (before[k] || ''));
}
function bankIconsCard() {
  if (!S.ui.biDraft) S.ui.biDraft = Object.assign({}, biSaved());
  const cnt = bankTypeCounts();
  const types = Array.from(new Set(usedBankTypes().concat(Object.keys(S.ui.biDraft)))).sort();
  const ch = biChanges();
  return html`<div class="card" id="biCard"><div class="card-h"><h3>🏦 ${L('Icon ធនាគារ', 'Bank icons')}</h3><span class="badge st-InUse">${types.length}</span></div><div class="card-b">
    <p class="small muted" style="margin-top:0">${L('ប្រភេទធនាគារនីមួយៗបង្ហាញ Logo ធនាគារវៀតណាម។ ជ្រើសធនាគារត្រឹមត្រូវសម្រាប់ប្រភេទដែល App មិនស្គាល់ (ឧ. MTB)។ 🗑 ដក Icon = បង្ហាញតែពណ៌ និងអក្សរ។ គ្រប់គ្នាឃើញដូចគ្នា។', 'Each bank type shows the logo of its Vietnamese bank. Pick the right bank for a type the app does not know (e.g. MTB). 🗑 Remove icon = show only the color and the letters. Everyone sees the same icons.')}</p>
    ${types.length ? html`<div class="bi-list">${types.map(tp => biRow(tp, cnt[tp] || 0))}</div>` : html`<div class="small muted">${L('មិនទាន់មានធនាគារ', 'No banks yet')}</div>`}
    <div class="bi-add" style="margin-top:12px"><input class="input upper" id="biNew" placeholder="${L('ប្រភេទថ្មី ឧ. MTB', 'Another type, e.g. MTB')}" maxlength="20"><button class="btn ghost" data-act="biAdd">➕</button></div>
    <div class="bi-foot"><button class="btn ${ch.length ? '' : 'ghost'}" data-act="saveBankIcons">💾 ${t('save')}</button>${ch.length ? html`<span class="bi-dirty">● ${L(ch.length + ' ការកែមិនទាន់រក្សាទុក', ch.length + (ch.length === 1 ? ' change' : ' changes') + ' not saved')}</span><button type="button" class="btn sm ghost" data-act="biUndo">↩️ ${L('មិនយក', 'Undo')}</button>` : ''}</div></div></div>`;
}
function biRow(tp, n) {
  const cur = S.ui.biDraft[tp] || '', auto = autoBank(tp);
  const changed = cur !== (biSaved()[tp] || '');
  const rm = !n ? { ic: '🗑', label: L('លុបចេញ', 'Remove'), title: L('លុបប្រភេទនេះចេញពីបញ្ជី', 'Remove this type from the list'), cls: 'bad-ghost' }
    : cur !== 'NONE' ? { ic: '🗑', label: L('ដក Icon', 'Remove icon'), title: L('បង្ហាញតែពណ៌ និងអក្សរ (គ្មាន Logo)', 'Show only the color and letters (no logo)'), cls: 'bad-ghost' }
    : { ic: '↩️', label: L('បង្ហាញ Logo', 'Show logo'), title: L('ត្រឡប់ទៅស្វ័យប្រវត្តិ', 'Back to automatic'), cls: 'ghost' };
  return html`<div class="bi-row ${changed ? 'chg' : ''}" data-bi-row="${tp}"><span class="bi-ic" data-bi-ic="${tp}">${bankIcon(tp, 'logo', '', cur)}</span><div class="grow">
    <div class="bi-top"><b class="mono">${tp}</b><span class="xs muted">${n ? n + ' ' + (n === 1 ? 'bank' : 'banks') : L('មិនទាន់ប្រើ', 'not used yet')}</span>${changed ? html`<span class="bi-chg">● ${L('មិនទាន់រក្សាទុក', 'not saved')}</span>` : ''}</div>
    <select class="input bi-sel" data-bt="${tp}" aria-label="${tp}">
      <option value="" ${!cur ? raw('selected') : ''}>${L('ស្វ័យប្រវត្តិ', 'Auto')} — ${auto ? auto.n : L('មិនស្គាល់', 'not recognised')}</option>
      <option value="NONE" ${cur === 'NONE' ? raw('selected') : ''}>${L('គ្មាន Logo (ពណ៌ប៉ុណ្ណោះ)', 'No logo (color only)')}</option>
      ${VN_BANKS_SORTED.map(b => html`<option value="${b.k.toUpperCase()}" ${cur === b.k.toUpperCase() ? raw('selected') : ''}>${b.n} (${b.k.toUpperCase()})</option>`)}
    </select></div>
    <button type="button" class="btn sm ${rm.cls} bi-rm" data-act="biRemove" data-bt="${tp}" title="${rm.title}" aria-label="${rm.label} ${tp}">${rm.ic}<span class="bi-rm-l"> ${rm.label}</span></button></div>`;
}
function biRedraw(focusType) {
  const card = $('#biCard'); if (!card) return;
  card.outerHTML = rv(bankIconsCard());
  if (focusType) { const sel = $('.bi-sel[data-bt="' + focusType + '"]'); if (sel) { sel.scrollIntoView({ block: 'center' }); sel.focus(); } }
}
document.addEventListener('change', (e) => {
  const s = e.target; if (!s || !s.classList || !s.classList.contains('bi-sel') || !S.ui.biDraft) return;
  const tp = s.dataset.bt;
  if (s.value) S.ui.biDraft[tp] = s.value; else delete S.ui.biDraft[tp];
  biRedraw();
  const again = $('.bi-sel[data-bt="' + tp + '"]'); if (again) again.focus({ preventScroll: true });
});
ACTIONS.biAdd = () => {
  const tp = val('biNew').toUpperCase().replace(/[^A-Z0-9 _.-]/g, '').trim().slice(0, 20);
  if (!tp || !S.ui.biDraft) return;
  if (!(tp in S.ui.biDraft) && usedBankTypes().indexOf(tp) < 0) S.ui.biDraft[tp] = (autoBank(tp) && autoBank(tp).k.toUpperCase()) || 'NONE';
  biRedraw(tp);
};
ACTIONS.biRemove = (b) => {
  const tp = b.dataset.bt; if (!tp || !S.ui.biDraft) return;
  const used = (bankTypeCounts()[tp] || 0) > 0;
  if (!used) { delete S.ui.biDraft[tp]; toast(L(tp + ' ត្រូវបានដកចេញ — ចុច 💾 រក្សាទុក', tp + ' removed — press 💾 Save to keep it'), 'warn'); }
  else if (S.ui.biDraft[tp] === 'NONE') { delete S.ui.biDraft[tp]; toast(L(tp + ': បង្ហាញ Logo វិញ — ចុច 💾 រក្សាទុក', tp + ': logo back — press 💾 Save to keep it'), 'warn'); }
  else { S.ui.biDraft[tp] = 'NONE'; toast(L(tp + ': ដក Icon (ពណ៌ប៉ុណ្ណោះ) — ចុច 💾 រក្សាទុក', tp + ': icon removed (color only) — press 💾 Save to keep it'), 'warn'); }
  biRedraw();
};
ACTIONS.biUndo = () => { S.ui.biDraft = Object.assign({}, biSaved()); biRedraw(); toast(L('បានត្រឡប់ទៅដូចមុនវិញ', 'Changes undone'), 'ok'); };
ACTIONS.saveBankIcons = () => {
  const draft = Object.assign({}, S.ui.biDraft || {});
  const ch = biChanges();
  if (!ch.length) return toast(L('មិនមានការកែទេ', 'Nothing has changed'), 'warn');
  const cnt = bankTypeCounts();
  const to = (k) => draft[k] === 'NONE' ? '🗑 ' + L('គ្មាន Logo', 'No logo') : draft[k] ? (VN_BANK_BY_KEY[draft[k]] || { n: draft[k] }).n : !cnt[k] ? '🗑 ' + L('លុបចេញ', 'Removed') : L('ស្វ័យប្រវត្តិ', 'Auto');
  confirmPwd('🏦 ' + L('Icon ធនាគារ', 'Bank icons'), async (pwd) => {
    const r = await api('saveSettings', { bankIcons: draft, actionPassword: pwd });
    S.ui.biDraft = null;
    if (r && r.settings && r.settings.bankIcons) S.data.settings.bankIcons = r.settings.bankIcons;
    return r;
  }, { label: '💾 ' + t('save'), kind: 'ok', summary: html`<div class="cf-sum">${ch.map(k => html`<div class="row" style="gap:8px;margin:4px 0">${bankIcon(k, 'bk-mini', '', draft[k] || '')}<b class="mono">${k}</b> → ${to(k)}</div>`)}</div>` });
};

// ---- v4.5: Files on this phone (photos + a copy of the data) ----
function fmtBytes(b) { b = Number(b || 0); if (b < 1024) return b + ' B'; if (b < 1048576) return (b / 1024).toFixed(0) + ' KB'; if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB'; return (b / 1073741824).toFixed(2) + ' GB'; }
function storageCard() {
  const on = keepFiles();
  return html`<div class="card" id="stoCard"><div class="card-h"><h3>📦 ${L('ឯកសារលើទូរស័ព្ទនេះ', 'Files on this phone')}</h3><span class="badge st-InUse" id="stoBadge">${L('កំពុងគណនា…', 'Checking…')}</span></div><div class="card-b">
    <p class="small muted" style="margin-top:0">${L('រូបថត និងទិន្នន័យដែលបានបើកម្តង ត្រូវរក្សាទុកក្នុងទូរស័ព្ទ ដូច្នេះបើកលើកក្រោយលឿន មិនបាច់ទាញពី Server ម្តងទៀត។', 'Photos and data you have opened are kept on this phone, so they open instantly next time instead of downloading from the server again.')}</p>
    <div class="sto-grid" id="stoBox">
      <div class="sto-it"><span class="ic">🖼️</span><div><div class="b" id="stoPh">…</div><div class="xs muted">${L('រូបថត', 'Photos')}</div></div></div>
      <div class="sto-it"><span class="ic">🗂️</span><div><div class="b" id="stoData">…</div><div class="xs muted">${L('ទិន្នន័យ (Banks, Stock…)', 'Data copy (banks, stock…)')}</div></div></div>
      <div class="sto-it"><span class="ic">💾</span><div><div class="b" id="stoUse">…</div><div class="xs muted">${L('ប្រើសរុប', 'Total used by the app')}</div></div></div>
    </div>
    <label class="pr sto-keep ${on ? 'is-on' : ''}"><span class="pr-l">${L('រក្សាទុកពេល Log out', 'Keep files after Log out')}<span class="xs muted" style="display:block;font-weight:500">${L('បិទ = លុបចោលរាល់ពេល Log out (ទូរស័ព្ទប្រើរួមគ្នា)', 'Off = remove them at every Log out (shared phone)')}</span></span><span class="tsw"><input type="checkbox" id="stoKeep" ${on ? raw('checked') : ''} aria-label="${L('រក្សាទុកពេល Log out', 'Keep files after Log out')}"><i aria-hidden="true"></i></span></label>
    <div class="actions" style="margin-top:12px"><button class="btn bad-ghost" data-act="clearFiles">🧹 ${L('លុបឯកសារលើទូរស័ព្ទ', 'Clear files on this phone')}</button><button class="btn ghost" data-act="reloadApp">⟳ ${L('ផ្ទុក App ថ្មី', 'Reload the app')}</button></div>
    <div class="xs muted" style="margin-top:8px">${L('ការលុបនេះមិនប៉ះពាល់ទិន្នន័យលើ Server ទេ។', 'Clearing never touches anything on the server.')}</div></div></div>`;
}
async function fillStorage() {
  const box = $('#stoBox'); if (!box) return;
  const [ph, est] = await Promise.all([phStats(), (navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : Promise.resolve(null))]);
  let persisted = false;
  try { if (navigator.storage && navigator.storage.persisted) persisted = await navigator.storage.persisted(); } catch (e) {}
  const sn = snapInfo();
  const set = (id, v) => { const n = $('#' + id); if (n) n.textContent = v; };
  set('stoPh', ph.n + ' • ' + fmtBytes(ph.bytes));
  set('stoData', sn ? fmtBytes(sn.bytes) + ' • ' + timeAgo(sn.at) : L('គ្មាន', 'None'));
  set('stoUse', est && est.usage ? fmtBytes(est.usage) + (est.quota ? ' / ' + fmtBytes(est.quota) : '') : fmtBytes(ph.bytes + (sn ? sn.bytes : 0)));
  const b = $('#stoBadge'); if (b) { b.textContent = persisted ? '🔒 ' + L('រក្សាទុកជាប់', 'Kept') : '✓ ' + L('ដំណើរការ', 'On'); b.title = persisted ? L('ទូរស័ព្ទមិនលុបដោយខ្លួនឯង', 'The phone will not remove them by itself') : ''; }
}
document.addEventListener('change', (e) => {
  if (!e.target || e.target.id !== 'stoKeep') return;
  LS.set('keepFiles', !!e.target.checked);
  const row = e.target.closest('.sto-keep'); if (row) row.classList.toggle('is-on', !!e.target.checked);
  toast(e.target.checked ? L('ឯកសារនឹងនៅលើទូរស័ព្ទ ពេល Log out', 'Files will stay on this phone after Log out') : L('ឯកសារនឹងត្រូវលុប ពេល Log out', 'Files will be removed at Log out'), 'ok');
});
ACTIONS.clearFiles = () => {
  phStats().then(ph => {
    const sn = snapInfo();
    openModal({ title: '🧹 ' + L('លុបឯកសារលើទូរស័ព្ទ', 'Clear files on this phone'), size: 'sm', render(m) {
      mount(m.body, html`<p style="margin-top:0">${L('លុប', 'This removes')} <b>${ph.n} ${L('រូបថត', 'photos')}</b> (${fmtBytes(ph.bytes)})${sn ? html` ${L('និងទិន្នន័យ', 'and the data copy')} (${fmtBytes(sn.bytes)})` : ''} ${L('ចេញពីទូរស័ព្ទនេះ។', 'from this phone.')}</p>
        <div class="banner info">ℹ️ ${L('គ្មានអ្វីត្រូវបានលុបលើ Server ទេ។ រូបនឹងទាញម្តងទៀតពេលបើកមើល។', 'Nothing is deleted on the server. Photos download again when you open them.')}</div>`);
      mount(m.foot, html`<button class="btn ghost" data-close>${t('cancel')}</button><button class="btn bad" data-ok>🧹 ${L('លុប', 'Clear')}</button>`);
      $('[data-ok]', m.foot).addEventListener('click', async () => {
        await phClear();
        if (!S.data) clearSnap(); else saveSnap();   // signed in: start a fresh copy of the current data
        m.close();
        toast(L('បានលុបឯកសារលើទូរស័ព្ទ ✓', 'Files on this phone cleared ✓'), 'ok');
        render({ soft: true }); fillStorage();
      });
    } });
  });
};
ACTIONS.reloadApp = async (b) => {
  busy(b, true);
  try {
    if ('serviceWorker' in navigator) { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update().catch(() => {}); }
    if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter(k => k.indexOf('go7-v4-') === 0).map(k => caches.delete(k))); }
  } catch (e) {}
  location.reload();
};
// ask the phone not to clean our saved files by itself (no prompt on iPhone / Android)
function askPersist() { try { if (navigator.storage && navigator.storage.persist && keepFiles() && !/Firefox\//.test(navigator.userAgent)) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {}); } catch (e) {} }

// ---- Role permissions: one role at a time, grouped switches, sticky save bar ----
const PERM_SECTIONS = [{ t: '👁️ ' + 'Visible columns', km: '👁️ ជួរឈរដែលអាចមើល', kind: 'cols', keys: Object.keys(PERM_COL_LABELS) }]
  .concat(PERM_GROUPS.map(g => ({ t: g.t, km: g.t, kind: 'btns', keys: g.keys, note: g.note })));
// v4.12: the new switches show only when the server knows them (else saving would turn them off for Manager)
function permSrvNew() { const rp = S.data && S.data.settings && S.data.settings.rolePermissions; return !!(rp && rp.Manager && rp.Manager.btns && typeof rp.Manager.btns.onlineKick === 'boolean'); }
function permSecs() { const nw = permSrvNew(); return PERM_SECTIONS.map(g => nw ? g : Object.assign({}, g, { keys: g.keys.filter(k => PERM_NEW.indexOf(k) < 0) })).filter(g => g.keys.length); }
function permTotal() { return permSecs().reduce((n, g) => n + g.keys.length, 0); }
function permClone(o) { return JSON.parse(JSON.stringify(o || {})); }
function permVal(rp, role, kind, key) { return !!(((rp[role] || {})[kind] || {})[key]); }
function permLabel(kind, key) { return kind === 'cols' ? PERM_COL_LABELS[key] : (PERM_BTN_LABELS[key] || key); }
function permDiff(role) {   // [{kind,key,on}] changed but not saved
  const out = [], d = S.ui.permDraft || {}, o = S.ui.permOrig || {};
  permSecs().forEach(g => g.keys.forEach(k => { const a = permVal(d, role, g.kind, k); if (a !== permVal(o, role, g.kind, k)) out.push({ kind: g.kind, key: k, on: a }); }));
  return out;
}
function permOnCount(role) { const d = S.ui.permDraft || {}; let n = 0; permSecs().forEach(g => g.keys.forEach(k => { if (permVal(d, role, g.kind, k)) n++; })); return n; }
function permLocked(role) { return role === 'Manager' && !(S.profile || {}).isPrimaryAdmin; }
function permMatrix(rp) {
  // keep unsaved switches when the page refreshes in the background
  if (!S.ui.permDirty || !S.ui.permDraft) { S.ui.permDraft = permClone(rp); S.ui.permOrig = permClone(rp); }
  if (!S.ui.permOrig) S.ui.permOrig = permClone(rp);
  const draft = S.ui.permDraft;
  let role = S.ui.permRole;
  if (ROLES_CFG.indexOf(role) < 0) role = S.ui.permRole = (S.profile || {}).isPrimaryAdmin ? 'Manager' : 'Executive';
  const lock = permLocked(role);
  const q = String(S.ui.permQ || '').toLowerCase();
  return html`<div class="perm-ed" id="permEd">
    <div class="perm-roles" role="tablist" aria-label="Role">${ROLES_CFG.map(r => html`<button type="button" role="tab" aria-selected="${r === role ? 'true' : 'false'}" class="pr-tab ${r === role ? 'on' : ''} ${permDiff(r).length ? 'dirty' : ''}" data-act="permRole" data-r="${r}"><span class="pr-n">${r}</span><span class="pr-c" data-pc="${r}">${permOnCount(r)}/${permTotal()}</span></button>`)}</div>
    <div class="perm-tools"><div class="search grow"><span class="ic">🔍</span><input class="input" id="permQ" type="search" placeholder="${L('ស្វែងរកសិទ្ធិ… ឧ. Stop, Export, Telegram', 'Find a permission… e.g. Stop, Export, Telegram')}" value="${S.ui.permQ || ''}" autocomplete="off"></div>
      <div class="perm-who">${L('កំពុងកែ', 'Editing')} <b>${role}</b>${lock ? html` <span class="badge st-Pending">🔒 ${L('មើលតែប៉ុណ្ណោះ', 'view only')}</span>` : ''}</div></div>
    ${lock ? html`<div class="banner warn">🔒 ${L('មានតែ ADMIN ទេដែលកែសិទ្ធិ Manager បាន', 'Only ADMIN can change the Manager permissions')}</div>` : ''}
    <div class="perm-groups">${permSecs().map((g, gi) => {
      const keys = g.keys.filter(k => !q || permLabel(g.kind, k).toLowerCase().indexOf(q) >= 0 || k.toLowerCase().indexOf(q) >= 0);
      if (!keys.length) return '';
      const on = g.keys.filter(k => permVal(draft, role, g.kind, k)).length;
      return html`<section class="pg" data-g="${gi}"><div class="pg-h"><span class="pg-no">${gi + 1}</span><h4>${gi === 0 ? L(g.km, g.t) : g.t}</h4><span class="pg-c" data-gc="${gi}">${on}/${g.keys.length}</span><span class="pg-m" aria-hidden="true"><i data-gm="${gi}" style="width:${Math.round(on / g.keys.length * 100)}%"></i></span></div>${g.note ? html`<div class="pg-note">${g.note}</div>` : ''}<div class="pg-b">
        ${keys.map(k => { const v = permVal(draft, role, g.kind, k), chg = v !== permVal(S.ui.permOrig, role, g.kind, k);
          return html`<label class="pr ${chg ? 'chg' : ''} ${v ? 'is-on' : ''}" data-row="${g.kind}|${k}"><span class="pr-l">${permLabel(g.kind, k)}</span><span class="pr-st">${chg ? '●' : ''}</span><span class="tsw"><input type="checkbox" data-perm="${role}|${g.kind}|${k}" ${v ? raw('checked') : ''} ${lock ? raw('disabled') : ''} aria-label="${role}: ${permLabel(g.kind, k)}"><i aria-hidden="true"></i></span></label>`; })}</div></section>`;
    })}</div>
    ${q && !permSecs().some(g => g.keys.some(k => permLabel(g.kind, k).toLowerCase().indexOf(q) >= 0 || k.toLowerCase().indexOf(q) >= 0)) ? emptyBox('🔍', L('រកមិនឃើញសិទ្ធិនេះ', 'No permission matches')) : ''}
    <div class="perm-bar ${S.ui.permDirty ? '' : 'hidden'}" id="permBar"><span class="grow" id="permBarTxt">${permBarText()}</span><button type="button" class="btn ghost sm" data-act="permUndo">↩️ ${L('មិនយក', 'Undo')}</button><button type="button" class="btn sm" data-act="saveRoles">💾 ${t('save')}</button></div>
  </div>`;
}
function permBarText() {
  const parts = ROLES_CFG.map(r => [r, permDiff(r).length]).filter(x => x[1]);
  const n = parts.reduce((a, x) => a + x[1], 0);
  return n ? L('● មានការកែ ' + n + ' មិនទាន់រក្សាទុក — ', '● ' + n + ' unsaved change' + (n > 1 ? 's' : '') + ' — ') + parts.map(x => x[0] + ' (' + x[1] + ')').join(', ') : '';
}
function permRedraw(keepFocus) {
  const box = $('#permBox'); if (!box || !S.data) return;
  const y = window.scrollY;
  mount(box, permMatrix(S.data.settings.rolePermissions));
  window.scrollTo(0, y);
  if (keepFocus) { const q = $('#permQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
}
// update counts, ● marks and the save bar without redrawing (keeps the scroll and the finger in place)
function permMeta() {
  const role = S.ui.permRole, draft = S.ui.permDraft;
  ROLES_CFG.forEach(r => { const tab = document.querySelector(`.pr-tab[data-r="${r}"]`); if (tab) tab.classList.toggle('dirty', permDiff(r).length > 0); const c = document.querySelector(`[data-pc="${r}"]`); if (c) c.textContent = permOnCount(r) + '/' + permTotal(); });
  permSecs().forEach((g, gi) => { const on = g.keys.filter(k => permVal(draft, role, g.kind, k)).length; const c = document.querySelector(`[data-gc="${gi}"]`); if (c) c.textContent = on + '/' + g.keys.length; const m = document.querySelector(`[data-gm="${gi}"]`); if (m) m.style.width = Math.round(on / g.keys.length * 100) + '%'; });
  $$('.perm-ed .pr').forEach(row => {
    const [kind, key] = row.dataset.row.split('|');
    const v = permVal(draft, role, kind, key), chg = v !== permVal(S.ui.permOrig, role, kind, key);
    row.classList.toggle('chg', chg); row.classList.toggle('is-on', v); const st = $('.pr-st', row); if (st) st.textContent = chg ? '●' : '';
  });
  S.ui.permDirty = ROLES_CFG.some(r => permDiff(r).length > 0);
  const bar = $('#permBar'); if (bar) bar.classList.toggle('hidden', !S.ui.permDirty);
  const tx = $('#permBarTxt'); if (tx) tx.textContent = permBarText();
}
document.addEventListener('change', (e) => {
  const cb = e.target.closest && e.target.closest('[data-perm]');
  if (!cb || !S.ui.permDraft) return;
  const [role, kind, key] = cb.dataset.perm.split('|');
  const set = (k, v) => {
    const r = S.ui.permDraft[role] = S.ui.permDraft[role] || { cols: {}, btns: {} };
    (r[kind] = r[kind] || {})[k] = v;
    const box = document.querySelector(`[data-perm="${role}|${kind}|${k}"]`); if (box) box.checked = v;
  };
  set(key, cb.checked);
  S.ui.permDirty = true;
  if (kind === 'btns' && cb.checked && LINKED_PAIRS[key]) {
    const also = LINKED_PAIRS[key].filter(k => !permVal(S.ui.permDraft, role, 'btns', k));
    also.forEach(k => { set(k, true); const row = document.querySelector(`.pr[data-row="btns|${k}"]`); if (row) { row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); } });
    if (also.length) toast(also.map(k => PERM_BTN_LABELS[k] || k).join(', '), '', '🔗 ' + L('បើកជាមួយដែរ (ត្រូវការគ្នា)', 'Also switched on (needed together)'));
  }
  permMeta();
});
document.addEventListener('input', (e) => {
  if (!e.target || e.target.id !== 'permQ') return;
  clearTimeout(S.ui.permQT);
  S.ui.permQT = setTimeout(() => { S.ui.permQ = e.target.value.trim(); permRedraw(true); }, 180);
});
ACTIONS.permRole = (b) => { S.ui.permRole = b.dataset.r; permRedraw(false); };
ACTIONS.permUndo = () => { S.ui.permDraft = permClone(S.ui.permOrig); S.ui.permDirty = false; permRedraw(false); toast(L('បានត្រឡប់ទៅដូចមុនវិញ', 'Changes undone'), 'ok'); };
ACTIONS.saveRoles = () => {
  const ch = ROLES_CFG.map(r => [r, permDiff(r)]).filter(x => x[1].length);
  if (!ch.length) return toast(L('មិនមានការកែទេ', 'Nothing has changed'), 'warn');
  confirmPwd('🛡️ ' + t('rolePerms'), async (pwd) => {
    const r = await api('saveSettings', { rolePermissions: S.ui.permDraft, actionPassword: pwd });
    S.ui.permDirty = false; S.ui.permOrig = permClone(S.ui.permDraft);
    return r;
  }, { label: '💾 ' + t('save'), kind: 'ok', summary: html`<div class="cf-sum">${ch.map(([r, list]) => html`<div class="cf-role"><b>${r}</b> <span class="xs muted">(${list.length})</span>
      <ul>${list.slice(0, 12).map(x => html`<li class="${x.on ? 'on' : 'off'}">${x.on ? '✅' : '⛔'} ${permLabel(x.kind, x.key)}</li>`)}${list.length > 12 ? html`<li class="muted">… +${list.length - 12}</li>` : ''}</ul></div>`)}</div>` });
};
ACTIONS.saveRate = () => {
  const rate = rateNorm(val('setRate'));   // v4.11: 25.4 → 25,400 (sent in full)
  if (!rateOk(rate)) return toast(L('សូមវាយអត្រា ឧ. 25.4 ឬ 25,400', 'Type a rate such as 25.4 or 25,400'), 'bad');
  const inp = $('#setRate'); if (inp) inp.value = rate.toLocaleString('en-US');
  confirmPwd(t('rate') + ': ' + rate.toLocaleString('en-US'), (pwd) => api('saveSettings', { exchangeRate: rate, actionPassword: pwd }));
};
ACTIONS.addAgent = () => {
  const name = val('newAgent'); if (!name) return;
  confirmPwd(t('agents') + ': ' + name, (pwd) => api('addAgent', { agentName: name, actionPassword: pwd }));
};

// "Type your password to confirm" popup (optionally with a summary of what will be saved).
// fn(pwd) returns the API result → ✓ panel; opts.parent closes together on success.
function confirmPwd(title, fn, opts) {
  const o = opts || {};
  return openModal({ title: title, sticky: !!o.parent, closeAlso: o.parent ? [o.parent] : null, render(m) {
    if (o.photos) m.photoStore = o.photos;
    mount(m.body, html`${o.summary || ''}${o.note ? html`<div class="banner ${o.tone || 'info'}">${o.note}</div>` : ''}${actionPwdField()}`);
    submitFoot(m, o.label || t('confirm'), o.kind || '', async () => {
      const r = await fn($('#f_actionPwd', m.body).value, m);
      if (r && typeof r === 'object' && 'ok' in r) afterWrite(m, r); else if (!m.doneLock) m.close();
    }, { title: title });
    setTimeout(() => { const i = $('#f_actionPwd', m.body); if (i) i.focus(); }, 60);
  } });
}

ACTIONS.changePwd = () => openModal({ title: '🔑 ' + t('changePwd'), render(m) {
  mount(m.body, html`${pwdField('cpOld', t('oldPwd'))}${pwdField('cpNew', t('newPwd'), { ac: 'new-password', meter: true, user: (S.profile || {}).username })}${pwdField('cpNew2', t('confirmPwd'), { ac: 'new-password' })}`);
  submitFoot(m, t('save'), '', async () => {
    const pp = pwdProblem($('#cpNew', m.body).value, (S.profile || {}).username); if (pp) throw new Error(pp);
    if ($('#cpNew', m.body).value !== $('#cpNew2', m.body).value) throw new Error(L('Password ថ្មី និងការបញ្ជាក់ មិនដូចគ្នា', 'The new passwords do not match'));
    const r = await api('changePassword', { oldPassword: $('#cpOld', m.body).value, newPassword: $('#cpNew', m.body).value, confirmPassword: $('#cpNew2', m.body).value });
    if (r.token) { S.token = r.token; LS.set('token', r.token); syncPushAuth(); }
    devKeySave((S.profile || {}).username, r.deviceKey);
    doneMsg(m, r); loadData(true);
  });
} });
// "Account security" box on the profile card
function securityBox() {
  const sec = (S.data && S.data.security) || null;
  if (!sec) return '';
  const age = sec.pwdChangedMs ? Math.floor((Date.now() - sec.pwdChangedMs) / 86400000) : null;
  return html`<div class="sec-box ${sec.weakPwd ? 'weak' : 'ok'}"><div class="sec-ic">${sec.weakPwd ? '⚠️' : '🛡️'}</div><div class="grow">
    <div class="b">${sec.weakPwd ? L('Password របស់អ្នកខ្សោយ', 'Your password is weak') : L('គណនីមានសុវត្ថិភាព', 'Your account is secure')}</div>
    <div class="small muted">${sec.weakPwd ? L('សូមប្តូរ Password ថ្មីឱ្យខ្លាំង (8 តួ+ អក្សរ និងលេខ)', 'Please change to a strong password (8+ characters, letters and numbers)') : (age !== null ? L('ប្តូរ Password ចុងក្រោយ ', 'Password changed ') + (age === 0 ? L('ថ្ងៃនេះ', 'today') : L(age + ' ថ្ងៃមុន', age + ' days ago')) : L('Password ត្រឹមត្រូវតាមច្បាប់សុវត្ថិភាព', 'Password meets the security rules'))}
    • ${L('Session ១ ឧបករណ៍', 'One device per session')} • ${L('វាយ Password បញ្ជាក់ខុស ៥ ដង = Logout', '5 wrong confirm passwords = logged out')}</div></div>
    ${sec.weakPwd && can('changeOwnPwd') ? html`<button class="btn sm warn" data-act="changePwd">🔑 ${t('changePwd')}</button>` : can('myLogs') ? html`<button class="btn sm ghost" data-go="#/mylogs">📜 ${t('myLogs')}</button>` : ''}</div>`;
}

// ---- v4.6: link Telegram — tap Open Telegram, tap Start, come back: the app sees the link by itself ----
let TGL = null;   // { code, until, deepLink, bot, started, iv, poll, busy, helped }
ACTIONS.tgLink = async (b) => {
  busy(b, true);
  try {
    const r = await api('telegramLinkCode', {});
    stopTgWatch();
    TGL = { code: r.code, until: Date.now() + (r.expiresIn || 600) * 1000, deepLink: r.deepLink || '', bot: r.botUsername || '', started: Date.now() };
    const box = $('#tgBox');
    if (box) mount(box, tgLinkBox());
    TGL.iv = setInterval(tgTick, 1000);
    TGL.poll = setInterval(() => tgPollLink(false), 4000);
    tgTick();
  } catch (e) { toast(e.message, 'bad'); busy(b, false); }
};
function tgLinkBox() {
  if (!TGL) return '';
  const left = Math.max(0, Math.round((TGL.until - Date.now()) / 1000));
  if (!left) return html`<div class="tgl"><div class="banner warn">⌛ This code has expired.</div><div class="actions"><button class="btn" data-act="tgLink">🔗 Get a new code</button></div></div>`;
  return html`<div class="tgl">
    <ol class="tgl-steps"><li>Tap <b>Open Telegram</b>.</li><li>In Telegram tap <b>Start</b> — or send the code below to the bot.</li><li>Come back here. It links by itself.</li></ol>
    <div class="tgl-code"><div><div class="xs muted">Code • <span id="tglLeft">${fmtLeft(left)}</span></div><div class="mono tgl-num">${TGL.code}</div></div><button class="btn sm ghost" data-act="tgCopy">📋 Copy</button></div>
    <div class="actions">${TGL.deepLink ? html`<a class="btn" href="${TGL.deepLink}" target="_blank" rel="noopener noreferrer">✈️ Open Telegram${TGL.bot ? ' @' + TGL.bot : ''}</a>` : ''}<button class="btn ghost" data-act="tgCheck">↻ Check now</button></div>
    <div class="tgl-state small" id="tglState"><span class="spin"></span> Waiting for Telegram…</div>
    <div id="tglHelp">${TGL.helped ? tgLinkHelp() : ''}</div></div>`;
}
function fmtLeft(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' left'; }
function tgLinkHelp() {
  const admin = S.data && S.data.features && S.data.features.tgHealth;
  return html`<div class="banner warn">🤔 No answer from the bot yet? ${admin ? html`Look at <b>Telegram check</b> below and tap <b>Repair</b>, then send the code again.` : html`Ask an Admin to open <b>Settings → Telegram check → Repair</b>, then send the code again.`}</div>`;
}
function stopTgWatch() { if (TGL) { clearInterval(TGL.iv); clearInterval(TGL.poll); } }
function tgTick() {
  if (!TGL) return;
  if (!$('#tgBox')) { stopTgWatch(); TGL = null; return; }      // left the Settings page
  const left = Math.max(0, Math.round((TGL.until - Date.now()) / 1000));
  if (!left) { stopTgWatch(); const box = $('#tgBox'); mount(box, tgLinkBox()); TGL = null; return; }
  const el = $('#tglLeft'); if (el) el.textContent = fmtLeft(left);
  if (!TGL.helped && Date.now() - TGL.started > 75000) { TGL.helped = true; const h = $('#tglHelp'); if (h) mount(h, tgLinkHelp()); }
}
async function tgPollLink(manual) {
  if (!TGL || TGL.busy) return;
  if (!manual && document.visibilityState === 'hidden') return;
  TGL.busy = true;
  try {
    let linked = false, name = '';
    if (S.data && S.data.features && S.data.features.tgLinkStatus) {
      const r = await api('telegramLinkStatus', {}, { bg: !manual });
      linked = !!r.linked; name = r.name || '';
    } else {   // server older than v4.6
      await loadData(true); linked = !!(S.profile && S.profile.telegramLinked);
    }
    if (linked) { stopTgWatch(); TGL = null; toast('Telegram linked ✅' + (name ? ' • ' + name : ''), 'ok'); loadData(true); return; }
    if (manual) toast('Not linked yet. Tap Start in Telegram (or send the code), then come back.', 'warn');
  } catch (e) { if (manual) toast(e.message, 'bad'); }
  finally { if (TGL) TGL.busy = false; }
}
ACTIONS.tgCheck = () => tgPollLink(true);
ACTIONS.tgCopy = async () => {
  if (!TGL) return;
  try { await navigator.clipboard.writeText(TGL.code); toast('Code copied — paste it in the bot chat', 'ok'); }
  catch (e) { toast('Code: ' + TGL.code, 'info'); }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && TGL) tgPollLink(false); });

// ---- v4.6: Telegram check (Admin) — is the bot receiving messages? Repair if not ----
const TG_PROBLEMS = {
  NO_TOKEN: 'The bot token is missing (Script Property TELEGRAM_BOT_TOKEN).',
  API: 'Telegram did not answer the server.',
  NO_WEBHOOK: 'The bot is not connected to this server.',
  WRONG_KEY: 'The bot is not connected to this server (old key).',
  OLD_URL: 'The bot is connected to an old server address.',
  ERRORS: 'Telegram could not deliver messages to the server in the last hour.',
  BACKLOG: 'Messages are stuck and waiting.',
  WEBHOOK_STILL_SET: 'Reliable mode is not running (the old connection is still on).',
  NO_TRIGGER: 'Reliable mode is not running (no 1-minute check).',
  POLL_ERROR: 'Fetching messages from Telegram failed.',
  POLL_LATE: 'The 1-minute check has not run for over 5 minutes.'
};
function tgHealthCard() {
  return html`<div class="card" id="tgHealthCard"><div class="card-h"><h3>🩺 Telegram check</h3><span id="tghBadge">${S.ui.tgHealth ? tgHealthBadge(S.ui.tgHealth) : ''}</span></div><div class="card-b">
    <div id="tghBody">${S.ui.tgHealth ? tgHealthBody(S.ui.tgHealth) : html`<div class="small muted"><span class="spin"></span> Checking the bot…</div>`}</div>
    <div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="tgHealth">↻ Check again</button><button class="btn" data-act="tgRepair">🛠️ Repair</button></div></div></div>`;
}
function tgHealthBadge(h) { return h.ok ? html`<span class="badge st-InUse">✓ Working</span>` : html`<span class="badge st-Rejected">Needs repair</span>`; }
function agoText(ms) { if (!ms) return ''; const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
function tgHealthBody(h) {
  const rows = [
    ['Mode', h.mode === 'poll' ? '🛡️ Reliable — the server checks Telegram every minute' : '⚡ Instant — Telegram sends each message to the server'],
    ['Bot', h.bot ? '@' + h.bot : '-'],
    ['Waiting messages', String(h.pending || 0)],
    h.mode === 'poll' ? ['Last check', h.lastPollAt ? agoText(h.lastPollAt) : 'not yet'] : null,
    h.lastError ? ['Last error', h.lastError + (h.lastErrorAt ? ' • ' + agoText(h.lastErrorAt) : '')] : null,
    ['Groups set', String(h.groups || 0)],
    h.repairedAt ? ['Last repair', agoText(h.repairedAt)] : null
  ].filter(Boolean);
  const probs = (h.problems || []).map(p => (TG_PROBLEMS[p] || p) + (p === 'BACKLOG' ? ' (' + h.pending + ')' : p === 'POLL_ERROR' && h.pollError ? ' ' + h.pollError : ''));
  const failedAgain = h.mode === 'webhook' && h.repairedAt && (h.problems || []).indexOf('ERRORS') >= 0;
  return html`<div class="tgh-kv">${rows.map(r => html`<div class="k">${r[0]}</div><div class="v">${r[1]}</div>`)}</div>
    ${probs.length ? html`<div class="banner warn" style="margin-top:10px"><b>Problem:</b> ${probs.map((p, i) => html`${i ? html`<br>` : ''}• ${p}`)}<br>Tap <b>Repair</b>: it connects the bot to this server again and clears stuck messages (people may need to send the code or tap the button again).${failedAgain ? html`<br><b>Still failing after a repair?</b> Choose <b>Reliable</b> in Repair.` : ''}</div>` : html`<div class="small muted" style="margin-top:8px">✓ The bot receives messages. Checked ${agoText(h.checkedAt)}.</div>`}`;
}
async function fillTgHealth(force) {
  const h0 = S.ui.tgHealth;
  if (!force && h0 && Date.now() - h0.checkedAt < 60000) return;
  try {
    const r = await api('telegramHealth', {}, { bg: true });
    S.ui.tgHealth = r.health;
  } catch (e) {
    S.ui.tgHealth = { ok: false, problems: ['API'], lastError: e.message, checkedAt: Date.now(), mode: '', pending: 0 };
  }
  const b = $('#tghBody'), g = $('#tghBadge');
  if (b) mount(b, tgHealthBody(S.ui.tgHealth));
  if (g) mount(g, tgHealthBadge(S.ui.tgHealth));
}
ACTIONS.tgHealth = async (b) => { busy(b, true); try { await fillTgHealth(true); } finally { busy(b, false); } };
ACTIONS.tgRepair = () => {
  const h = S.ui.tgHealth || {};
  let mode = h.mode === 'poll' ? 'poll' : 'webhook';
  openModal({ title: '🛠️ Repair the Telegram bot', render(m) {
    mount(m.body, html`<p class="small muted" style="margin-top:0">This connects the bot to this server again and clears messages that are stuck. Nothing in the sheet changes.</p>
      ${choiceList('tgMode', [
        { v: 'webhook', t: '⚡ Instant (recommended)', s: 'Telegram sends each message straight to the server. Group buttons answer at once.' },
        { v: 'poll', t: '🛡️ Reliable', s: 'The server fetches new messages every minute. Use it if Instant keeps failing. Linking is still instant; group buttons can take up to 1 minute.' }
      ], mode)}${actionPwdField()}`);
    bindChoices(m.body, 'tgMode', v => { mode = v; });
    submitFoot(m, '🛠️ Repair', '', async () => {
      const r = await api('telegramRepair', { mode: mode, apiUrl: S.api, actionPassword: pwdOf(m) });
      S.ui.tgHealth = r.health;
      doneMsg(m, r);
      const b = $('#tghBody'), g = $('#tghBadge');
      if (b) mount(b, tgHealthBody(r.health));
      if (g) mount(g, tgHealthBadge(r.health));
    });
  } });
};
ACTIONS.tgUnlink = async (b) => {
  const u = b.dataset.u || '';
  try { const r = await api('telegramUnlink', { username: u }); toast(msg(r.message), 'ok'); if (u) loadUsers(); else await loadData(true); } catch (e) { toast(e.message, 'bad'); }
};

// ---- Users ----
async function loadUsers() {
  const box = $('#usersBox'); if (!box) return;
  try {
    const r = await api('users', {});
    S.ui.users = r.users;
    if (!$('#usersBox')) return;
    const tgRoles = (S.data.settings && S.data.settings.tgApproverRoles) || [];
    const out = html`<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${t('username')}</th><th>${L('ឈ្មោះ', 'Name')}</th><th>Staff ID</th><th>Role</th><th>${t('status')}</th><th>Telegram</th><th>${L('Login ចុងក្រោយ', 'Last login')}</th><th></th></tr></thead><tbody>
      ${r.users.map(u => html`<tr style="cursor:default"><td class="b mono">${u.username}${u.mustChange ? html` <span class="badge st-Pending" title="${L('ត្រូវប្តូរ Password ពេល Login', 'Must change password at sign-in')}">🔑</span>` : ''}${u.weakPwd && !u.mustChange ? html` <span class="badge st-Stopped" title="${L('Password ខ្សោយ — ត្រូវប្តូរពេល Login លើកក្រោយ', 'Weak password — must change at next sign-in')}">⚠️ ${L('ខ្សោយ', 'weak')}</span>` : ''}${u.hashed ? '' : html` <span class="badge st-Rejected" title="${L('មិនទាន់ hash (Login v4 ម្តងនឹង hash)', 'Not hashed yet (hashed at first v4 login)')}">#</span>`}</td>
        <td>${u.staffName}</td><td class="mono">${u.staffId}</td><td>${u.role}</td>
        <td>${u.status === 'Active' ? html`<span class="badge st-InUse">Active</span>` : html`<span class="badge st-Stopped">${u.status}</span>`}${u.failed ? html` <span class="xs muted">✕${u.failed}</span>` : ''}</td>
        <td class="nowrap">${u.telegramLinked ? html`<button class="chip" data-act="tgUnlink" data-u="${u.username}" title="${t('unlink')}">✓ ✕</button>` : '-'}${tgRoles.length && tgRoles.indexOf(u.role) < 0 ? html` <span class="xs muted" title="${L('Role នេះ Approve ក្នុង Group មិនបាន', 'This role cannot approve in the group')}">🚫</span>` : ''}</td><td class="xs mono">${u.lastLogin || '-'}</td>
        <td style="white-space:nowrap">${u.role !== 'Admin' ? html`<button class="chip" data-act="userEdit" data-u="${u.username}">✏️</button> <button class="chip" data-act="userReset" data-u="${u.username}">🔑</button> <button class="chip" data-act="userActive" data-u="${u.username}" data-on="${u.status === 'Active' ? '0' : '1'}">${u.status === 'Active' ? '⛔' : '✅'}</button>` : html`<button class="chip" data-act="userReset" data-u="${u.username}">🔑</button>`}</td></tr>`)}
    </tbody></table></div>`;
    S.ui.usersHtml = rv(out);
    mount($('#usersBox'), out);
    const n = $('[data-set-n="users"]'); if (n) { n.textContent = String(r.users.length); n.classList.remove('hidden'); }
  } catch (e) { mount(box, html`<div class="banner bad">${e.message}</div>`); }
}
// v4.14 (user's choice): a temporary password may be anything, even 1 character; at the first sign-in the
// owner must set a new one that follows the full rules (8+ characters, letters and numbers…)
function tempPwdHint(reset) {
  return html`ℹ️ ${L('អ្វីក៏បាន សូម្បីតែ 1 តួ', 'Anything, even 1 character')} • ${reset ? L('ពេល Login លើកក្រោយ', 'At the next sign-in') : L('ពេល Login លើកដំបូង', 'At the first sign-in')} ${L('អ្នកប្រើត្រូវដាក់ Password ថ្មីដែលខ្លាំងដោយខ្លួនឯង', 'they must set their own strong password')} (${t('pwdRule')})`;
}
ACTIONS.userEdit = (b) => {
  const u = (S.ui.users || []).find(x => x.username === b.dataset.u);
  const roles = ROLES_CFG.filter(r => r !== 'Manager' || (S.profile || {}).isPrimaryAdmin || (u && u.role === 'Manager'));
  openModal({ title: u ? '✏️ ' + u.username : '➕ ' + L('គណនីថ្មី', 'New account'), render(m) {
    mount(m.body, html`<div class="field"><label class="req" for="uName">${t('username')}</label><input class="input upper mono" id="uName" value="${u ? u.username : ''}" ${u ? raw('readonly') : ''} autocomplete="off"></div>
      <div class="grid2"><div class="field"><label class="req" for="uStaff">${L('ឈ្មោះពេញ', 'Full name')}</label><input class="input" id="uStaff" value="${u ? u.staffName : ''}"></div>
      <div class="field"><label class="req" for="uId">Staff ID</label><input class="input upper mono" id="uId" value="${u ? u.staffId : ''}"></div></div>
      <div class="field"><label class="req" for="uRole">Role</label><select class="input" id="uRole">${roles.map(r => html`<option ${u && u.role === r ? raw('selected') : ''}>${r}</option>`)}</select></div>
      ${u ? '' : pwdField('uPass', L('Password បណ្តោះអាសន្ន', 'Temporary password'), { ac: 'new-password', gen: true, hint: tempPwdHint(false) })}
      ${actionPwdField()}`);
    submitFoot(m, t('save'), '', async () => {
      if (!u) {
        const name = val('uName', m.body).toUpperCase();
        if (!/^[A-Z0-9_.-]{3,30}$/.test(name)) throw new Error(L('ឈ្មោះគណនីត្រូវមាន 3–30 តួ (A-Z, 0-9, _ . -)', 'Account login must be 3–30 characters (A-Z, 0-9, _ . -)'));
        if (!$('#uPass', m.body).value.trim()) throw new Error(L('សូមបញ្ចូល Password បណ្តោះអាសន្ន', 'Please enter a temporary password'));
      }
      const r = await api('saveUser', { username: val('uName', m.body), staffName: val('uStaff', m.body), staffId: val('uId', m.body), role: val('uRole', m.body), password: u ? '' : $('#uPass', m.body).value, actionPassword: $('#f_actionPwd', m.body).value });
      doneMsg(m, r); loadUsers();
    });
  } });
};
ACTIONS.userReset = (b) => openModal({ title: '🔑 Reset • ' + b.dataset.u, render(m) {
  mount(m.body, html`<div class="banner warn">${L('អ្នកប្រើនឹងត្រូវ Logout ហើយត្រូវប្តូរ Password ពេល Login', 'The user will be logged out and must change the password at login')}</div>
    ${pwdField('rsPass', L('Password បណ្តោះអាសន្ន', 'Temporary password'), { ac: 'new-password', gen: true, hint: tempPwdHint(true) })}${actionPwdField()}`);
  submitFoot(m, 'Reset', 'warn', async () => {
    if (!$('#rsPass', m.body).value.trim()) throw new Error(L('សូមបញ្ចូល Password បណ្តោះអាសន្ន', 'Please enter a temporary password'));
    const r = await api('resetPassword', { username: b.dataset.u, newPassword: $('#rsPass', m.body).value, actionPassword: $('#f_actionPwd', m.body).value });
    doneMsg(m, r); loadUsers();
  });
} });
ACTIONS.userActive = (b) => {
  const on = b.dataset.on === '1';
  openModal({ title: (on ? '✅ ' : '⛔ ') + b.dataset.u, render(m) {
    mount(m.body, html`<div class="field"><label for="uaRemark">${t('remark')}</label><input class="input" id="uaRemark" placeholder="${on ? 'Reactivated' : 'Deactivated'}"></div>${actionPwdField()}`);
    submitFoot(m, on ? L('បើកគណនី', 'Activate') : L('បិទគណនី', 'Deactivate'), on ? 'ok' : 'bad', async () => {
      const r = await api('setActive', { username: b.dataset.u, active: on, remark: val('uaRemark', m.body), actionPassword: $('#f_actionPwd', m.body).value });
      doneMsg(m, r); loadUsers();
    });
  } });
};

// ---------------------------------------------------------------------------
// Forms (every write asks for the action password; the server re-validates all)
// ---------------------------------------------------------------------------
function inp(id, label, o) {
  const x = o || {};
  return html`<div class="field"><label for="${id}" class="${x.req ? 'req' : ''}">${label}</label>
    <input class="input ${x.upper ? 'upper' : ''} ${x.mono ? 'mono' : ''}" id="${id}" type="${x.type || 'text'}" value="${x.value === undefined || x.value === null ? '' : x.value}"
      ${x.ph ? raw(`placeholder="${esc(x.ph)}"`) : ''} ${x.mode ? raw(`inputmode="${esc(x.mode)}"`) : ''} ${x.list ? raw(`list="${esc(x.list)}"`) : ''} ${x.max ? raw(`max="${esc(x.max)}"`) : ''} ${x.ro ? raw('readonly') : ''} autocomplete="off">
    ${x.hint ? html`<div class="hint">${x.hint}</div>` : ''}</div>`;
}
function sel(id, label, options, value, o) {
  const x = o || {};
  return html`<div class="field"><label for="${id}" class="${x.req ? 'req' : ''}">${label}</label><select class="input" id="${id}">
    ${options.map(op => { const v = Array.isArray(op) ? op[0] : op, l = Array.isArray(op) ? op[1] : op; return html`<option value="${v}" ${String(v) === String(value) ? raw('selected') : ''}>${l}</option>`; })}</select>${x.hint ? html`<div class="hint">${x.hint}</div>` : ''}</div>`;
}
function txt(id, label, value, o) { const x = o || {}; return html`<div class="field"><label for="${id}" class="${x.req ? 'req' : ''}">${label}</label><textarea class="input" id="${id}" ${x.ph ? raw(`placeholder="${esc(x.ph)}"`) : ''}>${value || ''}</textarea></div>`; }
function choiceList(name, opts, cur) {
  return html`<div class="choice-list">${opts.map(o => html`<button type="button" class="choice ${o.v === cur ? 'on' : ''}" data-choice="${name}" data-v="${o.v}"><span class="dot"></span><div><div class="b">${o.t}</div>${o.s ? html`<div class="small muted">${o.s}</div>` : ''}</div></button>`)}</div>`;
}
function bindChoices(root, name, onPick) {
  $$(`[data-choice="${name}"]`, root).forEach(b => b.addEventListener('click', () => {
    $$(`[data-choice="${name}"]`, root).forEach(x => x.classList.toggle('on', x === b)); onPick(b.dataset.v);
  }));
}
function upperOnInput(root) { $$('.input.upper', root).forEach(i => i.addEventListener('input', () => { const p = i.selectionStart; i.value = i.value.toUpperCase(); try { i.setSelectionRange(p, p); } catch (e) {} })); }
function digitsOnly(el) { if (el) el.addEventListener('input', () => { el.value = el.value.replace(/[^0-9]/g, ''); }); }
function pwdOf(m) { return $('#f_actionPwd', m.body).value; }
function staffDatalist() { return html`<datalist id="staffNamesDl">${(S.data.settings.staffNames || []).map(n => html`<option value="${String(n).toUpperCase()}"></option>`)}</datalist>`; }
function reusablePhones() { return S.data.phones.filter(p => !p.excluded && p.condition === 'Good' && (p.stockStatus === 'Available' || p.stockStatus === 'Returned to Agent')); }
// v4.16: phones In Use that can take one more bank (agents chosen by Admin — Settings → Banks & rate → Shared phone)
const ACTIVE_ST = ['Pending', 'Approved', 'Pending Start', 'In Use'];
function sharedPhones() { return (S.data.features && S.data.features.sharedPhone) ? (S.data.phones || []).filter(p => p.shareable) : []; }
function sharedOptLabel(p) { return `📱 Shared phone [${p.phoneId}] ${p.model} (${p.color})${p.owner ? ' • ' + p.owner : ''} • ${(p.shareBanks || []).length}/${p.shareMax} banks`; }
function banksOnPhone(phoneId, exceptRec) { return phoneId ? (S.data.banks || []).filter(x => x.phoneId === phoneId && x.recordId !== exceptRec && !x.isRejected && ACTIVE_ST.indexOf(x.status) >= 0) : []; }
function shareChips(list) { return html`<div class="sh-list">${list.map(b => html`<span class="chip chip-static sh-chip">${bankIcon(b.bankType, 'bk-chip')}<span><b>${b.bankType}</b> <span class="mono">${b.bankNumber}</span></span><span class="xs muted">${stLabel(b.status)}</span></span>`)}</div>`; }
// v4.17: Add bank — several banks of one name on one phone (allowed when some agent may share a phone)
function groupOn() { const sp = (S.data.settings || {}).sharedPhone || {}; return !!(S.data.features && S.data.features.groupAdd && sp.on); }
function groupMax() { return ((S.data.settings || {}).sharedPhone || {}).max || 10; }
function groupWho() {
  const sp = (S.data.settings || {}).sharedPhone || {};
  if (sp.all) return L('Agent ណាក៏បាន', 'any agent');
  return agentVisible() && (sp.agents || []).length ? sp.agents.join(', ') : L('Agent ដែលអាចមានទូរស័ព្ទរួម', 'an agent allowed to share a phone');
}
// active banks of this name on a phone that can take more banks → [{p, banks}]
function namePhones(name) {
  const nm = String(name || '').trim().toUpperCase();
  if (nm.length < 3) return [];
  const out = [];
  sharedPhones().forEach(p => {
    const hit = banksOnPhone(p.phoneId).filter(b => String(b.bankName || '').trim().toUpperCase() === nm);
    if (hit.length) out.push({ p: p, banks: hit });
  });
  return out.slice(0, 3);
}
function shareMeter(n, max) { const pct = Math.max(4, Math.min(100, Math.round(n / Math.max(1, max) * 100))); return html`<div class="sh-meter" role="img" aria-label="${n} of ${max}"><i style="width:${pct}%"></i></div>`; }
function phoneOptLabel(p) { return `📱 [${p.phoneId}] ${p.model} (${p.color}) | IMEI ${p.imei === null ? '🔒' : p.imei} | ${p.stockStatus === 'Returned to Agent' ? '📤 Agent' : '🔵 Staff'}${p.owner ? ' • ' + p.owner : ''}`; }
function offsetOptions() {
  const o = [['NONE', L('-- មិន Offset --', '-- No stock offset --')], ['AUTO_OFFSET', '🔄 ' + t('autoOffset')]];
  if (agentVisible()) (S.data.settings.agents || []).forEach(a => o.push(['AUTO_OFFSET|' + a, L('🔄 Auto កាត់កងស្តុកនៅ ' + a + ' ភ្លាមៗ (1 គ្រឿង)', '🔄 Auto offset 1 phone at ' + a)]));
  reusablePhones().forEach(p => o.push([p.phoneId, `🔄 Offset [${p.phoneId}] ${p.model} (${p.color}) ${p.stockStatus === 'Returned to Agent' ? '📤' : '🔵'}${p.owner ? ' ' + p.owner : ''}`]));
  return o;
}
function afterWrite(m, r) { doneMsg(m, r); loadData(true); pollNow(); }
// what is about to be saved, shown above the password (Add bank / Add phone)
function confirmSummary(rows, photos) {
  const ph = Object.keys(photos || {}).filter(k => photos[k]);
  return html`<div class="cf-sum">${rows.filter(r => r && r[1] !== '' && r[1] !== undefined && r[1] !== null).map(r => html`<div class="cf-r"><span class="k">${r[0]}</span><span class="v ${r[2] ? 'mono' : ''}">${r[1]}</span></div>`)}
    ${ph.length ? html`<div class="cf-ph">${ph.map(k => html`<img alt="" decoding="async" src="${photos[k]}">`)}</div>` : ''}</div>`;
}
function requireFields(root, list) {
  const miss = list.filter(x => !val(x[0], root));
  if (miss.length) { const f = $('#' + miss[0][0], root); if (f) f.focus(); throw new Error(L('សូមបំពេញ៖ ', 'Please fill in: ') + miss.map(x => x[1]).join(', ')); }
}
function needPhotos(store, keys) {
  const miss = keys.filter(k => !store[k]);
  if (miss.length) throw new Error(L('សូមថតរូបឱ្យគ្រប់ (' + miss.length + ' រូបនៅខ្វះ)', 'Please add all photos (' + miss.length + ' missing)'));
}
// Live IMEI check like the old onCheckTypedImei
function imeiWatch(root, imeiId, modelId, colorId, barId) {
  const i = $('#' + imeiId, root), bar = $('#' + barId, root);
  if (!i || !bar) return;
  i.addEventListener('input', () => {
    i.value = i.value.replace(/[^0-9A-Za-z]/g, '');
    const v = i.value;
    const hit = v.length >= 6 ? S.data.phones.find(p => p.imei && p.imei === v && !p.excluded) : null;
    if (!hit) { bar.className = 'hidden'; return; }
    if (hit.stockStatus === 'In Use') { bar.className = 'banner bad'; bar.textContent = L(`IMEI នេះកំពុងប្រើនៅ [${hit.phoneId}] ជាមួយ ${hit.bankNumber}`, `This IMEI is in use on [${hit.phoneId}] with ${hit.bankNumber}`); return; }
    bar.className = 'banner info';
    bar.textContent = L(`IMEI នេះមានក្នុងស្តុក [${hit.phoneId}] (${stLabel(hit.stockStatus)}) — Model/Color ត្រូវបានបំពេញ`, `This IMEI is in stock as [${hit.phoneId}] (${hit.stockStatus}) — model/color filled in`);
    const fill = (el, v) => {
      if (!el || knownInfo(el.value) || !knownInfo(v)) return;
      el.value = v; el.readOnly = false;
      const nb = $('[data-na="' + el.id + '"]', root); if (nb) nb.classList.remove('on');
    };
    fill($('#' + modelId, root), hit.model); fill($('#' + colorId, root), hit.color);
  });
}

// ---- v4.7: Admin & Manager may save a bank now and add the phone / IMEI photo later (v4.8: and the IMEI number) ----
const PHOTO_NAME = { phonePhoto: 'Phone photo', imeiPhoto: 'IMEI photo', imei: 'IMEI number', model: 'Phone model', color: 'Phone color' };
const INFO_ICON = { phonePhoto: '📷', imeiPhoto: '🖼️', imei: '🔢', model: '📱', color: '🎨' };
function knownImei(v) { const s = String(v == null ? '' : v).trim(); return s && s !== '-' ? s : ''; }
// v4.9: "N/A" model / color = not known yet
function isNa(v) { return /^(N\s*\/\s*A|NA|-|—)$/i.test(String(v == null ? '' : v).trim()); }
function knownInfo(v) { const s = String(v == null ? '' : v).trim(); return s && !isNa(s) ? s : ''; }
function photoKeys(keys) { return (keys || []).filter(k => k === 'phonePhoto' || k === 'imeiPhoto'); }
function textKeys(keys) { return (keys || []).filter(k => k === 'model' || k === 'color' || k === 'imei'); }
// what is missing, in words / on the button
function gapWords(keys) {
  const k = keys || [], parts = [];
  if (photoKeys(k).length) parts.push(L('រូប', 'the photos'));
  if (k.indexOf('imei') >= 0) parts.push(L('លេខ IMEI', 'the IMEI number'));
  if (k.indexOf('model') >= 0) parts.push(L('Model', 'the phone model'));
  if (k.indexOf('color') >= 0) parts.push(L('ពណ៌', 'the phone color'));
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + L(' និង ', ' and ') + parts[parts.length - 1] : parts.join('');
}
function infoBtn(keys) {
  const p = photoKeys(keys).length, tk = textKeys(keys);
  return !tk.length ? '📷 ' + L('បន្ថែមរូប', 'Add photos') : (!p && tk.join() === 'imei') ? '🔢 ' + L('បន្ថែម IMEI', 'Add IMEI') : '📝 ' + L('បំពេញព័ត៌មាន', 'Complete info');
}
function canSkipModel() { return !!(S.data && S.data.features && S.data.features.addBankNoModel); }   // v4.9 server
// model / color fields with an "N/A" button (Admin & Manager) + lists of the models / colors already used
function phoneDatalists() {
  const d = S.data || {}, all = (d.phones || []).map(p => [p.model, p.color]).concat((d.banks || []).map(b => [b.phoneModel, b.phoneColor]));
  const uniq = (i, extra) => Array.from(new Set(all.map(x => knownInfo(x[i]).toUpperCase()).filter(Boolean).concat(extra || []))).sort();
  return html`<datalist id="modelsDl">${uniq(0).map(x => html`<option value="${x}"></option>`)}</datalist><datalist id="colorsDl">${uniq(1, ['BLACK', 'WHITE', 'BLUE', 'GOLD', 'SILVER', 'GREEN', 'RED', 'PURPLE', 'GRAY', 'PINK']).map(x => html`<option value="${x}"></option>`)}</datalist>`;
}
function naInp(id, label, list) {
  if (!canSkipModel()) return inp(id, label, { req: true, upper: true, list });
  return html`<div class="field"><label for="${id}" class="req">${label}</label>
    <div class="na-row"><input class="input upper" id="${id}" type="text" value="" list="${list}" autocomplete="off"><button type="button" class="chip na-btn" data-na="${id}" title="${L('មិនទាន់ដឹង — បំពេញពេលក្រោយ', 'Not known yet — fill in later')}">N/A</button></div>
    <div class="hint">${L('មិនទាន់ដឹង? ចុច N/A ហើយបំពេញពេលក្រោយ', 'Not known yet? Tap N/A and fill it in later')}</div></div>`;
}
function bindNa(root, onChange) {
  $$('[data-na]', root).forEach(btn => btn.addEventListener('click', () => {
    const i = $('#' + btn.dataset.na, root); if (!i || btn.disabled) return;
    const on = !isNa(i.value);
    i.value = on ? 'N/A' : ''; i.readOnly = on; btn.classList.toggle('on', on);
    if (!on) i.focus();
    if (onChange) onChange();
  }));
}
// a stock phone brings its model / color (locked); one without them can be typed or set to N/A
function setNaField(root, id, value) {
  const i = $('#' + id, root), btn = $('[data-na="' + id + '"]', root); if (!i) return;
  i.value = value || ''; i.readOnly = !!value;
  if (btn) { btn.disabled = !!value; btn.classList.remove('on'); }
}
function needRealInfo(root, ids) {
  if (canSkipModel()) return;
  const bad = ids.filter(x => isNa(val(x[0], root)));
  if (bad.length) { const f = $('#' + bad[0][0], root); if (f) f.focus(); throw new Error(L('សូមបំពេញ៖ ', 'Please fill in: ') + bad.map(x => x[1]).join(', ')); }
}
function canSkipPhotos() { return !!(S.data && S.data.features && S.data.features.addBankNoPhoto); }
function canSkipImei() { return !!(S.data && S.data.features && S.data.features.addBankNoImei); }   // v4.8 server
function missingNames(keys) { return (keys || []).map(k => PHOTO_NAME[k] || k).join(' + '); }
function missingBanks() { return ((S.data && S.data.banks) || []).filter(b => !b.isRejected && b.missing && b.missing.length); }
function missingBadge(b) { return b && !b.isRejected && b.missing && b.missing.length ? html`<span class="badge miss" title="${L('ខ្វះ៖ ', 'Missing: ') + missingNames(b.missing)}">⚠️ ${L('ខ្វះព័ត៌មាន', 'Missing info')}</span>` : ''; }
function missingNote(keys) {
  return html`<b>⚠️ ${L('ព័ត៌មានមិនទាន់គ្រប់៖ ', 'Info not complete: ')}</b>${L('គ្មាន ', 'no ')}${missingNames(keys)}.<br>${L('ធនាគារនឹងត្រូវរក្សាទុក ហើយប្រើបានធម្មតា ប៉ុន្តែត្រូវបន្ថែម' + gapWords(keys) + 'ពេលក្រោយ (បើកធនាគារ → ' + infoBtn(keys) + ')', 'The bank is saved and works normally, but ' + gapWords(keys) + ' must be added later (open the bank → ' + infoBtn(keys) + ').')}`;
}
// shown once the bank is saved
function missingAlert(rec, keys) {
  const b = bankByRec(rec);
  const canAdd = !b || (b.can && b.can.addPhotos) || canSkipPhotos();
  openModal({ title: '⚠️ ' + L('ព័ត៌មានមិនទាន់គ្រប់', 'Info not complete'), render(m) {
    mount(m.body, html`<div class="miss-alert"><div class="ma-ic">⚠️</div>
      <div class="b" style="font-size:16px">${L('បានរក្សាទុកធនាគារ ', 'Bank ')}${rec}${L('', ' is saved')}</div>
      <div class="muted small">${L('ធនាគារប្រើបានធម្មតា (Approve, Start, Stop…) ប៉ុន្តែព័ត៌មានមិនទាន់គ្រប់', 'It can be used normally (approve, start, stop…), but its information is not complete.')}</div>
      <ul class="ma-list">${(keys || []).map(k => html`<li>${INFO_ICON[k] || '•'} ${PHOTO_NAME[k] || k} — <b>${L('នៅខ្វះ', 'missing')}</b></li>`)}</ul>
      <div class="small">${L('សូមបន្ថែមពេលក្រោយ៖ បើកធនាគារ → ' + infoBtn(keys) + '។ ធនាគារនឹងបង្ហាញ ⚠️ ខ្វះព័ត៌មាន រហូតដល់បំពេញរួច។', 'Please add them later: open the bank → ' + infoBtn(keys) + '. Until then the bank shows ⚠️ Missing info.')}</div></div>`);
    mount(m.foot, html`<button class="btn ghost" data-close>${L('យល់ព្រម — ពេលក្រោយ', 'OK, later')}</button>${canAdd ? html`<button class="btn warn" id="maNow">${infoBtn(keys)} ${L('ឥឡូវ', 'now')}</button>` : ''}`);
    const now = $('#maNow', m.foot);
    if (now) now.addEventListener('click', () => { m.close(); bankPhotosModal(rec, keys); });
  } });
}
// 📷 / 🔢 Complete the missing info (only the empty ones; a saved photo or IMEI is never replaced)
ACTIONS.bankPhotos = (el) => { const b = bankByRec(el.dataset.rec); bankPhotosModal(el.dataset.rec, (b && b.missing) || ['phonePhoto', 'imeiPhoto']); };
function bankPhotosModal(rec, keys) {
  const b = bankByRec(rec);
  const store = {};
  const ks = (keys && keys.length ? keys : ['phonePhoto', 'imeiPhoto']);
  const pk = photoKeys(ks), tk = textKeys(ks), wantImei = ks.indexOf('imei') >= 0, wantText = tk.length > 0;
  const imeiOnly = !pk.length && tk.join() === 'imei';
  const title = !wantText ? '📷 ' + L('បន្ថែមរូបដែលខ្វះ', 'Add the missing photos') : imeiOnly ? '🔢 ' + L('បន្ថែមលេខ IMEI', 'Add the IMEI number') : '📝 ' + L('បំពេញព័ត៌មានដែលខ្វះ', 'Complete the missing info');
  openModal({ title, sticky: true, render(m) {
    mount(m.body, html`${b ? bankPill(b) : html`<div class="mono b" style="margin-bottom:10px">${rec}</div>`}
      <div class="banner info">${wantText
        ? L('បំពេញអ្វីដែលអ្នកមាន (អាចម្តងមួយៗក៏បាន)។ ព័ត៌មានដែលមានរួចមិនត្រូវបានប្តូរទេ', 'Fill in what you have now (one at a time is fine). Info that is already saved is never replaced.')
        : L('ថតរូបដែលនៅខ្វះ (អាចថតម្តង ១ រូបក៏បាន)។ រូបដែលមានរួចមិនត្រូវបានប្តូរទេ', 'Take the missing photos (one at a time is fine). A photo that is already saved is never replaced.')}</div>
      ${b ? html`<div class="small muted" style="margin:-4px 0 12px">📱 ${b.phoneModel || '-'} (${b.phoneColor || '-'}) • ${b.phoneId || '-'} • IMEI <span class="mono">${b.imei === null ? '🔒' : (b.imei || '-')}</span></div>` : ''}
      ${ks.indexOf('model') >= 0 || ks.indexOf('color') >= 0 ? html`<div class="grid2">${ks.indexOf('model') >= 0 ? inp('bpModel', '📱 ' + t('model'), { upper: true, list: 'modelsDl', ph: L('ឧ. GALAXY A15', 'e.g. GALAXY A15') }) : ''}${ks.indexOf('color') >= 0 ? inp('bpColor', '🎨 ' + t('color'), { upper: true, list: 'colorsDl', ph: L('ឧ. BLACK', 'e.g. BLACK') }) : ''}</div>${phoneDatalists()}` : ''}
      ${wantImei ? html`${inp('bpImei', '🔢 ' + t('imei'), { mono: true, ph: L('វាយលេខ IMEI ពីទូរស័ព្ទ', 'Type the IMEI from the phone'), hint: L('ចុច *#06# លើទូរស័ព្ទដើម្បីមើល IMEI', 'Dial *#06# on the phone to see its IMEI') })}<div id="bpImeiBar" class="hidden"></div>` : ''}
      ${pk.length ? html`<div class="photo-in" style="margin-bottom:14px">${pk.map(k => photoSlot(k, k === 'phonePhoto' ? 'photoPhone' : 'photoImei', false))}</div>` : ''}${actionPwdField()}`);
    bindPhotoSlots(m.body, store); upperOnInput(m.body);
    const ii = $('#bpImei', m.body), bar = $('#bpImeiBar', m.body);
    if (ii) ii.addEventListener('input', () => {
      ii.value = ii.value.replace(/[^0-9A-Za-z]/g, '');
      const v = ii.value;
      const hit = v.length >= 4 ? (S.data.phones || []).find(p => p.imei && p.imei === v && !p.excluded && p.phoneId !== (b && b.phoneId)) : null;
      if (!hit) { bar.className = 'hidden'; return; }
      if (hit.stockStatus === 'In Use' || hit.stockStatus === 'Available') { bar.className = 'banner bad'; bar.textContent = L(`IMEI នេះមាននៅ [${hit.phoneId}] (${stLabel(hit.stockStatus)}) រួចហើយ`, `This IMEI is already ${hit.stockStatus} on [${hit.phoneId}]`) + (hit.bankNumber && hit.bankNumber !== '-' ? ' • ' + hit.bankNumber : ''); return; }
      bar.className = 'banner info'; bar.textContent = L(`IMEI នេះធ្លាប់ប្រើនៅ [${hit.phoneId}] — ប្រវត្តិនឹងត្រូវភ្ជាប់`, `This IMEI was used before on [${hit.phoneId}] — its history will be linked`);
    });
    submitFoot(m, wantText ? '💾 ' + L('រក្សាទុក', 'Save') : '📷 ' + L('រក្សាទុករូប', 'Save photos'), 'ok', async () => {
      const imei = ii ? ii.value.trim() : '';
      const model = knownInfo(val('bpModel', m.body)), color = knownInfo(val('bpColor', m.body));
      if (!pk.some(k => store[k]) && !imei && !model && !color) throw new Error(imeiOnly || (wantImei && tk.length === 1) ? L('សូមថតរូប ឬវាយលេខ IMEI យ៉ាងហោចណាស់ ១', 'Please add at least one photo or the IMEI number') : wantText ? L('សូមបំពេញយ៉ាងហោចណាស់ ១ ចំណុច', 'Please fill in at least one missing item') : L('សូមថតរូបយ៉ាងហោចណាស់ ១', 'Please add at least one photo'));
      if (imei && imei.length < 4) throw new Error(L('IMEI ខ្លីពេក', 'The IMEI is too short'));
      const r = await api('addBankPhotos', { recordId: rec, phonePhoto: store.phonePhoto || '', imeiPhoto: store.imeiPhoto || '', phoneImei: imei, phoneModel: model, phoneColor: color, actionPassword: pwdOf(m) });
      await afterWrite(m, r);
    });
  } });
}

// v4.9: bank types already used (most used first) + a live icon preview
function usedBankTypes() {
  const n = {}; ((S.data && S.data.banks) || []).forEach(b => { const tp = String(b.bankType || '').trim().toUpperCase(); if (tp) n[tp] = (n[tp] || 0) + 1; });
  return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b));
}
function bankTypePicks() {
  const used = usedBankTypes().slice(0, 10);
  return html`<div class="bt-pick-row"><span id="abTypePrev" class="bt-prev">${bankTypePrev('')}</span>
    ${used.length ? html`<div class="bt-picks">${used.map(tp => html`<button type="button" class="chip bt-pick" data-bt="${tp}">${bankIcon(tp, 'bk-chip')}<span>${tp}</span></button>`)}</div>` : ''}</div>`;
}
function bankTypePrev(tp) {
  if (!tp) return html`<span class="xs muted">${L('ជ្រើស ឬវាយប្រភេទធនាគារ', 'Pick or type the bank type')}</span>`;
  const b = bankIconInfo(tp);
  return html`${bankIcon(tp, 'bk-mini')}<span class="small"><b>${tp}</b> ${b ? html`• ${b.n}` : html`<span class="muted">• ${L('គ្មាន Logo (Settings → Bank icons)', 'no logo yet (Settings → Bank icons)')}</span>`}</span>`;
}
// v4.19: one bank = bank type + account number. Some banks register with the phone number, so the same
// number may belong to two bank types (MTB 0399… and VPB 0399…). Only with a v4.19 server (features.typeNum);
// an older server still refuses any repeated number, so the app keeps the old check then.
function bkTypeKey(tp) { return String(tp || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function typeNumOn() { return !!(S.data && S.data.features && S.data.features.typeNum); }
function sameBankKey(b, tp, num) { return String(b.bankNumber) === String(num) && (!typeNumOn() || bkTypeKey(b.bankType) === bkTypeKey(tp)); }
function bankByTypeNum(tp, num) { return ((S.data && S.data.banks) || []).find(b => !b.isRejected && sameBankKey(b, tp, num)) || null; }
function otherTypesWithNum(tp, num) { return typeNumOn() ? ((S.data && S.data.banks) || []).filter(b => !b.isRejected && String(b.bankNumber) === String(num) && bkTypeKey(b.bankType) !== bkTypeKey(tp)) : []; }
function bindTypePicks(root) {
  const i = $('#abType', root), prev = $('#abTypePrev', root); if (!i || !prev) return;
  const upd = () => { mount(prev, bankTypePrev(i.value.trim().toUpperCase())); $$('.bt-pick', root).forEach(c => c.classList.toggle('on', c.dataset.bt === i.value.trim().toUpperCase())); };
  i.addEventListener('input', upd);
  $$('.bt-pick', root).forEach(c => c.addEventListener('click', () => { i.value = c.dataset.bt; upd(); const nm = $('#abName', root); if (nm && !nm.value) nm.focus(); }));
  upd();
}

// ---- Add bank (2 steps) ----
ACTIONS.addBank = () => {
  const ph = {};
  const st = { step: 1 };
  openModal({ title: '➕ ' + t('addBank'), size: 'wide', sticky: true, render(m) {
    const spare = reusablePhones();
    const shared = sharedPhones();
    mount(m.body, html`<div class="steps"><span class="on"></span><span id="ab2"></span></div>
      <div id="abS1">${inp('abType', t('bankType'), { req: true, upper: true, ph: 'MTB, SEAB, VCB…', list: 'bankTypesDl' })}
        <datalist id="bankTypesDl">${usedBankTypes().map(x => html`<option value="${x}"></option>`)}${VN_BANKS.filter(b => usedBankTypes().indexOf(b.k.toUpperCase()) < 0).map(b => html`<option value="${b.k.toUpperCase()}">${b.n}</option>`)}</datalist>
        ${bankTypePicks()}
        <div class="grid2">${inp('abName', t('bankName'), { req: true, upper: true })}${inp('abNum', t('bankNumber'), { req: true, mono: true, mode: 'numeric', ph: '0-9' })}</div>
        <div id="abNameHint" class="hidden"></div>
        <div id="abDup" class="hidden"></div>
        ${groupOn() ? html`<div id="abMore" class="mb-box">
          <div class="mb-h"><span>➕ <b>${L('ធនាគារផ្សេងទៀតនៃឈ្មោះនេះ', 'More banks with this name')}</b> <span class="xs muted">${L('(ទូរស័ព្ទតែមួយ)', '(same phone)')}</span></span><span id="abMoreN" class="badge sh-n hidden"></span></div>
          <div class="xs muted mb-hint">${L('✓ ចុចប្រភេទ Bank ហើយវាយលេខគណនីនីមួយៗ — ទាំងអស់នៅលើទូរស័ព្ទតែមួយ Approve តែម្តង', 'Tick the bank types and type each account number — they all go on one phone, with one approval')}</div>
          <div class="mb-picks">${usedBankTypes().slice(0, 12).map(tp => html`<button type="button" class="chip mb-pick" data-mbt="${tp}" aria-pressed="false">${bankIcon(tp, 'bk-chip')}<span>${tp}</span></button>`)}<button type="button" class="chip mb-pick mb-other" data-mbt="">➕ ${L('ប្រភេទផ្សេង', 'Other type')}</button></div>
          <div id="abMoreRows" class="mb-rows"></div></div>` : ''}
        <div class="grid2">${inp('abStaff', '👤 ' + t('staffInUse'), { upper: true, list: 'staffNamesDl', ph: 'OP...' })}${sel('abBill', '💵 ' + t('billType'), [['Big Bill', '💎 Big Bill (Default)'], ['Small Bill', '🪙 Small Bill']], 'Big Bill')}</div>${staffDatalist()}</div>
      <div id="abS2" class="hidden">
        <div id="abGrp" class="hidden"></div>
        ${sel('abSpare', '📱 ' + L('ជ្រើសទូរស័ព្ទ', 'Choose phone'), [['NEW', '➕ ' + t('newPhone')]].concat(shared.map(p => [p.phoneId, sharedOptLabel(p)]), spare.map(p => [p.phoneId, phoneOptLabel(p)])), 'NEW', { hint: shared.length ? L('📱 ទូរស័ព្ទរួម = ដាក់ធនាគារនេះលើទូរស័ព្ទដែលកំពុងប្រើរួចហើយ', '📱 Shared phone = put this bank on a phone already in use (one phone, several banks)') : '' })}
        <div id="abShare" class="hidden"></div>
        <div id="abOffBox">${sel('abOffset', '🔄 ' + t('offset'), offsetOptions(), 'NONE')}</div>
        <div class="grid3">${naInp('abModel', t('model'), 'modelsDl')}${naInp('abColor', t('color'), 'colorsDl')}${inp('abImei', t('imei'), { req: !canSkipImei(), mono: true, hint: canSkipImei() ? L('ស្រេចចិត្ត — អាចបន្ថែមពេលក្រោយ', 'Optional — can be added later') : '' })}</div>
        <div id="abImeiBar" class="hidden"></div>${phoneDatalists()}
        <div class="lbl" style="margin-bottom:8px">📷 ${t('photos')} <span id="abPhNote" class="xs muted"></span></div>
        <div class="photo-in">${photoSlot('phonePhoto', 'photoPhone', !canSkipPhotos())}${photoSlot('imeiPhoto', 'photoImei', !canSkipPhotos())}</div>
        <div id="abPhWarn" class="hidden"></div>
        <div style="margin-top:14px">${txt('abRemark', '📝 ' + t('remark') + ' (' + L('ស្រេចចិត្ត', 'optional') + ')', '', { ph: L('ឧ. កំណត់ចំណាំសម្រាប់អ្នក Approve…', 'e.g. a note for the approver…') })}</div>
        <div class="hint" style="margin-top:12px">🔐 ${L('ចុច "បញ្ចូលធនាគារថ្មី" → ផ្ទាំងវាយ Password បញ្ជាក់នឹងលោតឡើង', 'Press "Add new bank" → a password box pops up to confirm')}</div></div>`);
    upperOnInput(m.body); digitsOnly($('#abNum', m.body));
    // what the bank would still miss (a stock phone brings its own photos / IMEI, if it has them)
    const photoGap = () => {
      const sp = phoneById(val('abSpare', m.body));
      return ['phonePhoto', 'imeiPhoto'].filter(k => !ph[k] && !(sp && (sp.missing || []).indexOf(k) < 0)).concat(val('abImei', m.body) || !canSkipImei() ? [] : ['imei'],
        canSkipModel() && isNa(val('abModel', m.body)) ? ['model'] : [], canSkipModel() && isNa(val('abColor', m.body)) ? ['color'] : []);
    };
    const updWarn = () => {
      const bar = $('#abPhWarn', m.body), gap = photoGap();
      if (!bar) return;
      if (!canSkipPhotos() || !gap.length) { bar.className = 'hidden'; return; }
      bar.className = 'banner warn'; bar.style.marginTop = '12px';
      mount(bar, missingNote(gap));
    };
    st.photoGap = photoGap;
    bindPhotoSlots(m.body, ph, updWarn); updWarn();
    imeiWatch(m.body, 'abImei', 'abModel', 'abColor', 'abImeiBar');
    $('#abImei', m.body).addEventListener('input', () => {
      const v = val('abImei', m.body), bar = $('#abImeiBar', m.body);
      const hit = v.length >= 6 && val('abSpare', m.body) === 'NEW' ? shared.find(p => p.imei === v) : null;
      if (!hit) return;
      bar.className = 'banner info';
      mount(bar, html`📱 ${L('IMEI នេះជារបស់ទូរស័ព្ទរួម ', 'This IMEI is the shared phone ')}<b>${hit.phoneId}</b> (${hv(hit.owner)} • ${(hit.shareBanks || []).length}/${hit.shareMax}) <button type="button" class="chip" id="abUseShared">${L('ដាក់ធនាគារនេះលើទូរស័ព្ទនេះ', 'Put this bank on it')}</button>`);
      $('#abUseShared', bar).addEventListener('click', () => { const s = $('#abSpare', m.body); s.value = hit.phoneId; s.dispatchEvent(new Event('change')); bar.className = 'hidden'; });
    });
    $('#abImei', m.body).addEventListener('input', updWarn);
    bindNa(m.body, updWarn); bindTypePicks(m.body);
    const numCheck = () => {
      const v = val('abNum', m.body), tp = val('abType', m.body).trim().toUpperCase(), bar = $('#abDup', m.body);
      const hit = v.length >= 4 && bankByTypeNum(tp, v);
      const other = !hit && v.length >= 4 && tp ? otherTypesWithNum(tp, v) : [];
      if (hit) { bar.className = 'banner warn'; mount(bar, html`⚠️ ${typeNumOn() ? html`<b>${hit.bankType} ${hit.bankNumber}</b> ${L('មានរួចហើយ', 'already exists')}` : L('លេខនេះមានរួចហើយ', 'This number already exists')} (${hit.recordId} • ${stLabel(hit.status)}) — ${L('សូមប្រើ 🔄 Reuse', 'use 🔄 Reuse')} <button class="chip" data-go="#/bank/${encodeURIComponent(hit.recordId)}">${t('details')}</button>`); }
      else if (other.length) { bar.className = 'banner info'; mount(bar, html`ℹ️ ${L('លេខនេះប្រើដោយ', 'This number is also used by')} ${other.slice(0, 3).map(b => b.bankType + ' (' + b.recordId + ')').join(', ')} — ${L('ប្រភេទធនាគារខុសគ្នា អាចបញ្ចូលបាន', 'a different bank type, so it can be added')}`); }
      else bar.className = 'hidden';
    };
    $('#abNum', m.body).addEventListener('input', numCheck);
    $('#abType', m.body).addEventListener('input', numCheck);
    m.body.querySelectorAll('.bt-pick').forEach(c => c.addEventListener('click', () => setTimeout(numCheck, 0)));
    // v4.16: a shared phone — who has it, the banks already on it, Small Bill by default
    const billSel = $('#abBill', m.body);
    billSel.addEventListener('change', () => { st.billTouched = true; });
    // v4.17: more banks with this name — one row each (type + account number)
    st.more = []; let mbSeq = 0;
    const mainNum = () => val('abNum', m.body), mainType = () => val('abType', m.body).trim().toUpperCase();
    const rowWarn = (x) => {
      if (!x.num) return '';
      const same = (ta, na, tb, nb) => na === nb && (!typeNumOn() || bkTypeKey(ta) === bkTypeKey(tb));   // v4.19: type + number
      if (same(x.type, x.num, mainType(), mainNum()) || st.more.some(y => y !== x && same(x.type, x.num, y.type, y.num))) return L('⚠️ លេខនេះវាយពីរដង', '⚠️ This number is typed twice');
      const hit = x.num.length >= 4 && bankByTypeNum(x.type, x.num);
      return hit ? L(`⚠️ មានរួចហើយ (${hit.recordId} • ${hit.status}) — ប្រើ 🔄 Reuse`, `⚠️ Already exists (${hit.recordId} • ${hit.status}) — use 🔄 Reuse`) : '';
    };
    const drawMoreN = () => {
      const nb = $('#abMoreN', m.body); if (!nb) return;
      const n = st.more.length;
      nb.className = n ? 'badge sh-n' : 'badge sh-n hidden';
      nb.textContent = `${1 + n} ${L('ធនាគារ', 'banks')} • 📱 1`;
      $$('.mb-pick[data-mbt]', m.body).forEach(c => {
        const tp = c.dataset.mbt; if (!tp) return;
        const on = st.more.some(x => x.type === tp);
        c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false');
        c.classList.toggle('hidden', tp === mainType() && !on);
      });
      $$('.mb-row', m.body).forEach(el => {
        const x = st.more.find(y => String(y.id) === el.dataset.row); if (!x) return;
        const w = $('.mb-warn', el), msg = rowWarn(x);
        w.textContent = msg; w.classList.toggle('hidden', !msg); el.classList.toggle('bad', !!msg);
      });
    };
    const drawMore = (focusId, what) => {
      const box = $('#abMoreRows', m.body); if (!box) return;
      mount(box, st.more.map((x, i) => html`<div class="mb-row" data-row="${x.id}">
        <span class="mb-no">${i + 2}</span><span class="mb-ic">${bankIcon(x.type || '?', 'bk-mini')}</span>
        <input class="input upper mb-type" value="${x.type}" placeholder="${L('ប្រភេទ', 'Type')}" list="bankTypesDl" autocomplete="off" aria-label="${t('bankType')} ${i + 2}">
        <input class="input mono mb-num" value="${x.num}" placeholder="${L('លេខគណនី 0-9', 'Account number 0-9')}" inputmode="numeric" autocomplete="off" aria-label="${t('bankNumber')} ${i + 2}">
        <button type="button" class="mb-x" aria-label="${L('ដកចេញ', 'Remove')}">✕</button>
        <div class="mb-warn xs hidden"></div></div>`));
      $$('.mb-row', box).forEach(el => {
        const x = st.more.find(y => String(y.id) === el.dataset.row);
        const ti = $('.mb-type', el), ni = $('.mb-num', el);
        ti.addEventListener('input', () => { const p = ti.selectionStart; ti.value = ti.value.toUpperCase(); try { ti.setSelectionRange(p, p); } catch (e) {} x.type = ti.value.trim(); mount($('.mb-ic', el), bankIcon(x.type || '?', 'bk-mini')); drawMoreN(); });
        ni.addEventListener('input', () => { ni.value = ni.value.replace(/[^0-9]/g, ''); x.num = ni.value; drawMoreN(); });
        $('.mb-x', el).addEventListener('click', () => { st.more = st.more.filter(y => y !== x); moreChanged(); drawMore(); });
      });
      drawMoreN();
      if (focusId) { const el = $(`.mb-row[data-row="${focusId}"] ${what === 'type' ? '.mb-type' : '.mb-num'}`, box); if (el) el.focus(); }
    };
    const moreChanged = () => {   // several banks on one phone → Small Bill by default (like a shared phone)
      if (st.more.length && !st.billTouched && billSel.value !== 'Small Bill') { billSel.value = 'Small Bill'; st.billAutoG = true; }
      else if (!st.more.length && st.billAutoG && !st.billTouched) { billSel.value = 'Big Bill'; st.billAutoG = false; }
    };
    $$('.mb-pick', m.body).forEach(c => c.addEventListener('click', () => {
      const tp = c.dataset.mbt;
      if (tp && st.more.some(x => x.type === tp)) { st.more = st.more.filter(x => x.type !== tp); moreChanged(); return drawMore(); }
      if (1 + st.more.length >= groupMax()) return toast(L(`ទូរស័ព្ទមួយដាក់បានតែ ${groupMax()} ធនាគារ`, `One phone holds at most ${groupMax()} banks`), 'warn');
      const x = { id: ++mbSeq, type: tp, num: '' };
      st.more.push(x); moreChanged(); drawMore(x.id, tp ? 'num' : 'type');
    }));
    $('#abNum', m.body).addEventListener('input', drawMoreN);
    $('#abType', m.body).addEventListener('input', drawMoreN);
    // v4.17: this name already has banks on a phone that can take more → offer it
    const drawNameHint = () => {
      const bar = $('#abNameHint', m.body); if (!bar) return;
      const hits = namePhones(val('abName', m.body));
      if (!hits.length) { bar.className = 'hidden'; mount(bar, ''); return; }
      const chosen = val('abSpare', m.body);
      bar.className = 'banner info nm-hint';
      mount(bar, html`${hits.map(h => {
        const room = (h.p.shareMax || 10) - (h.p.shareBanks || []).length;
        const on = chosen === h.p.phoneId;
        return html`<div class="nm-row"><div class="grow small">📱 <b>${h.p.phoneId}</b>${agentVisible() && h.p.owner ? ' • ' + h.p.owner : ''} ${L('មាន', 'has')} <b>${val('abName', m.body).trim().toUpperCase()}</b> (${h.banks.map(b => b.bankType).join(', ')}) — ${on ? L('✓ បានជ្រើសទូរស័ព្ទនេះ', '✓ this phone is chosen') : room > 0 ? L('ដាក់លើទូរស័ព្ទនេះ?', 'put it there?') : L('ពេញហើយ', 'it is full')}</div>
          ${on ? html`<button type="button" class="chip" data-nmph="NEW">${L('មិនយក', 'Undo')}</button>` : room > 0 ? html`<button type="button" class="chip on" data-nmph="${h.p.phoneId}">📱 ${L('ប្រើ ', 'Use ')}${h.p.phoneId}</button>` : ''}</div>`;
      })}`);
      $$('[data-nmph]', bar).forEach(b => b.addEventListener('click', () => {
        const s = $('#abSpare', m.body); s.value = b.dataset.nmph; s.dispatchEvent(new Event('change'));
        if (b.dataset.nmph !== 'NEW') toast(L(`📱 ${b.dataset.nmph} — នឹងប្រើនៅជំហានទី 2`, `📱 ${b.dataset.nmph} will be used (step 2)`), 'ok');
        drawNameHint();
      }));
    };
    let nmT = 0;
    $('#abName', m.body).addEventListener('input', () => { clearTimeout(nmT); nmT = setTimeout(drawNameHint, 250); });
    st.drawNameHint = drawNameHint;
    // step 2: what goes on the phone
    const drawGrp = () => {
      const box = $('#abGrp', m.body); if (!box) return;
      const n = st.more.length;
      if (!n) { box.className = 'hidden'; mount(box, ''); return; }
      const list = [{ type: mainType(), num: mainNum() }].concat(st.more);
      box.className = 'share-box mb-sum';
      mount(box, html`<div class="sh-h"><span>🏦 <b>${1 + n} ${L('ធនាគារ', 'banks')}</b> • ${val('abName', m.body).trim().toUpperCase()}</span><span class="badge sh-n">📱 ${L('ទូរស័ព្ទតែមួយ', 'one phone')}</span></div>
        <div class="sh-list" style="margin-top:8px">${list.map(x => html`<span class="chip chip-static sh-chip">${bankIcon(x.type, 'bk-chip')}<span><b>${x.type}</b> <span class="mono">${x.num}</span></span></span>`)}</div>
        <div class="xs muted" style="margin-top:8px">✅ ${L('Approve តែម្តងសម្រាប់ទាំងអស់', 'One approval for all of them')} • ${L('ទៅ ', 'to ')}${groupWho()} • 🛑 ${L('Stop ធនាគារមួយ ទូរស័ព្ទនៅប្រើ • ធនាគារចុងក្រោយ Stop ទើបទូរស័ព្ទទៅ Counter', 'Stopping one bank keeps the phone in use; the last one sends it to the counter')}</div>`);
    };
    // step 2: shared phones without room for all of them cannot be chosen
    const fitPhones = () => {
      const n = st.more.length, s = $('#abSpare', m.body);
      let dropped = '';
      $$('option', s).forEach(o => {
        const p = shared.find(x => x.phoneId === o.value); if (!p) return;
        const full = (p.shareBanks || []).length + 1 + n > (p.shareMax || 10);
        o.disabled = full;
        o.textContent = sharedOptLabel(p) + (full ? ' — ' + L('គ្មានកន្លែងគ្រប់', 'no room for ' + (1 + n)) : '');
        if (full && s.value === p.phoneId) dropped = p.phoneId;
      });
      if (dropped) { s.value = 'NEW'; s.dispatchEvent(new Event('change')); toast(L(`${dropped} គ្មានកន្លែងសម្រាប់ ${1 + n} ធនាគារ — សូមជ្រើសទូរស័ព្ទផ្សេង`, `${dropped} has no room for ${1 + n} banks — choose another phone`), 'warn'); }
    };
    const drawShare = (p) => {
      const box = $('#abShare', m.body);
      if (!p || p.stockStatus !== 'In Use') { box.className = 'hidden'; mount(box, ''); return; }
      const k = st.more ? st.more.length : 0, n = (p.shareBanks || []).length + 1 + k, bill = billSel.value;
      box.className = 'share-box';
      mount(box, html`<div class="sh-h"><span>📱 <b>${L('ទូរស័ព្ទរួម', 'Shared phone')} ${p.phoneId}</b> • ${hv(p.owner)}</span><span class="badge sh-n">${L('ធនាគារទី ', 'Bank ')}${k ? (n - k) + '–' : ''}${n} / ${p.shareMax}</span></div>
        ${shareMeter(n, p.shareMax)}
        <div class="xs muted" style="margin:8px 0 4px">${L('មាននៅលើទូរស័ព្ទនេះរួចហើយ៖', 'Already on this phone:')}</div>${shareChips(p.shareBanks || [])}
        <div class="sh-bill"><span class="small">💵 ${t('billType')}</span><button type="button" class="chip ${bill === 'Small Bill' ? 'on' : ''}" data-sbill="Small Bill">🪙 Small Bill</button><button type="button" class="chip ${bill !== 'Small Bill' ? 'on' : ''}" data-sbill="Big Bill">💎 Big Bill</button></div>
        <div class="xs muted">✅ ${L('Approve បានតែទៅ ', 'Approved only to ')}${hv(p.owner)} • 🛑 ${L('Stop ធនាគារមួយ ទូរស័ព្ទនៅប្រើជាមួយធនាគារផ្សេង • ធនាគារចុងក្រោយ Stop ទើបទូរស័ព្ទទៅ Counter', 'Stopping one bank keeps the phone in use; the last bank sends it to the counter')}</div>`);
      $$('[data-sbill]', box).forEach(c => c.addEventListener('click', () => { billSel.value = c.dataset.sbill; st.billTouched = true; drawShare(p); }));
    };
    $('#abSpare', m.body).addEventListener('change', (e) => {
      const p = phoneById(e.target.value);
      const shp = p && p.stockStatus === 'In Use' ? p : null;
      if (shp && !st.billTouched) { billSel.value = 'Small Bill'; st.billAuto = true; }
      else if (!shp && st.billAuto && !st.billTouched) { billSel.value = 'Big Bill'; st.billAuto = false; }
      drawShare(shp);
      $('#abOffBox', m.body).classList.toggle('hidden', !!p);
      setNaField(m.body, 'abModel', p ? knownInfo(p.model) : ''); setNaField(m.body, 'abColor', p ? knownInfo(p.color) : '');   // v4.9: unknown → type it or N/A
      $('#abImei', m.body).readOnly = !!(p && knownImei(p.imei));   // v4.8: a stock phone without an IMEI can get one here
      $('#abImei', m.body).value = p ? knownImei(p.imei) : '';
      const noPh = p ? photoKeys(p.missing) : [];
      if (st.drawNameHint) st.drawNameHint();
      $('#abPhNote', m.body).textContent = !p ? '' : noPh.length ? L('(ទូរស័ព្ទនេះគ្មាន ' + missingNames(noPh) + ' — សូមថត)', '(this phone has no ' + missingNames(noPh) + ' — please take it)') : shp ? L('(ស្រេចចិត្ត — ប្រើរូបរបស់ទូរស័ព្ទនេះ)', '(optional — this phone\'s photos are used)') : L('(ស្រេចចិត្ត — ប្រើរូបចាស់បើមិនថតថ្មី)', '(optional — the stock photos are reused)');
      updWarn();
    });
    const foot = () => mount(m.foot, st.step === 1
      ? html`<button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="abNext">${t('next')} →</button>`
      : html`<button class="btn ghost" id="abBack">← ${t('back')}</button><button class="btn" id="abGo">➕ ${t('addBank')}</button>`);
    const wire = () => {
      foot();
      const nx = $('#abNext', m.foot), bk = $('#abBack', m.foot), gb = $('#abGo', m.foot);
      if (nx) nx.addEventListener('click', () => {
        if (!val('abType', m.body) || !val('abName', m.body) || !val('abNum', m.body)) return toast(L('សូមបំពេញ Bank Type, Name និង Number', 'Please fill in bank type, name and number'), 'warn');
        if (!/^[0-9]+$/.test(val('abNum', m.body))) return toast(L('Bank Number ត្រូវតែជាលេខ', 'Bank number must be digits'), 'warn');
        if (st.more.length) {   // v4.17
          const bad = st.more.find(x => !x.type || !/^[0-9]+$/.test(x.num));
          if (bad) { drawMoreN(); const el = $(`.mb-row[data-row="${bad.id}"] ${bad.type ? '.mb-num' : '.mb-type'}`, m.body); if (el) el.focus(); return toast(L('សូមបំពេញប្រភេទ និងលេខគណនីរបស់ធនាគារនីមួយៗ (ឬចុច ✕)', 'Fill in the type and account number of each bank (or press ✕)'), 'warn'); }
          const w = st.more.find(x => rowWarn(x));
          if (w) { drawMoreN(); return toast(rowWarn(w).replace(/^⚠️ /, '') + ` (${w.type} ${w.num})`, 'warn'); }
          if (1 + st.more.length > groupMax()) return toast(L(`ទូរស័ព្ទមួយដាក់បានតែ ${groupMax()} ធនាគារ`, `One phone holds at most ${groupMax()} banks`), 'warn');
        }
        fitPhones(); drawGrp();
        { const s = $('#abSpare', m.body); const cur = phoneById(s.value); if (cur && cur.stockStatus === 'In Use') drawShare(cur); }
        st.step = 2; $('#abS1', m.body).classList.add('hidden'); $('#abS2', m.body).classList.remove('hidden'); $('#ab2', m.body).classList.add('on'); wire();
      });
      if (bk) bk.addEventListener('click', () => { st.step = 1; $('#abS2', m.body).classList.add('hidden'); $('#abS1', m.body).classList.remove('hidden'); $('#ab2', m.body).classList.remove('on'); wire(); });
      if (gb) gb.addEventListener('click', () => {
        clearFormErr(m);
        const spareId = val('abSpare', m.body);
        const gap = st.photoGap();
        try {
          requireFields(m.body, [['abModel', t('model')], ['abColor', t('color')]]);
          needRealInfo(m.body, [['abModel', t('model')], ['abColor', t('color')]]);
          if (!canSkipImei()) requireFields(m.body, [['abImei', t('imei')]]);
          const pg = photoKeys(gap);
          if (pg.length && !canSkipPhotos()) throw new Error(L('សូមថតរូបឱ្យគ្រប់ (' + pg.length + ' រូបនៅខ្វះ)', 'Please add all photos (' + pg.length + ' missing)'));
        } catch (e) { return showFormErr(m, e.message); }
        const data = {
          bankType: val('abType', m.body), bankName: val('abName', m.body), bankNumber: val('abNum', m.body), staffInUse: val('abStaff', m.body), billType: val('abBill', m.body),
          sparePhoneId: spareId, offsetPhoneId: spareId === 'NEW' ? val('abOffset', m.body) : 'NONE',
          phoneModel: val('abModel', m.body), phoneColor: val('abColor', m.body), phoneImei: val('abImei', m.body),
          phonePhoto: ph.phonePhoto || '', imeiPhoto: ph.imeiPhoto || '', remark: val('abRemark', m.body)   // v4.14: optional remark
        };
        const grp = st.more.map(x => ({ bankType: x.type.toUpperCase(), bankNumber: x.num }));   // v4.17
        if (grp.length) data.moreBanks = grp;
        const sp = phoneById(spareId);
        const nAll = 1 + grp.length;
        const bankRows = grp.length
          ? [[t('bankName'), data.bankName.toUpperCase()]].concat([{ bankType: data.bankType.toUpperCase(), bankNumber: data.bankNumber }].concat(grp).map((x, i) => ['🏦 ' + (i + 1) + '. ' + x.bankType, x.bankNumber, true]))
          : [['🏦 ' + t('bankType'), data.bankType.toUpperCase()], [t('bankName'), data.bankName.toUpperCase()], [t('bankNumber'), data.bankNumber, true]];
        confirmPwd('🔐 ' + (grp.length ? L(`បញ្ជាក់ការបញ្ចូល ${nAll} ធនាគារ`, `Confirm ${nAll} new banks`) : L('បញ្ជាក់ការបញ្ចូលធនាគារ', 'Confirm the new bank')), async (pwd, cm) => {
          let r;
          try { r = await api('addBank', Object.assign({}, data, { actionPassword: pwd })); }
          catch (e) {
            if (['NETWORK', 'BAD_RESPONSE', 'IN_PROGRESS'].indexOf(e.code) < 0) throw e;
            // v4.15: the connection dropped — look whether it got saved before saying anything
            if (cm.work && cm.work.note) cm.work.note(L('🔎 កំពុងពិនិត្យថាបានរក្សាទុកឬនៅ…', '🔎 Checking whether it was saved…'));
            const hit = await savedBankByNumber(data.bankNumber, data.bankType);
            if (!hit) throw new Error(L('មិនទាន់បានរក្សាទុកទេ (អ៊ីនធឺណិតដាច់)។ សូមចុច "➕ បញ្ចូលធនាគារថ្មី" ម្តងទៀត — ប្រព័ន្ធមិនបញ្ចូលស្ទួនទេ', 'Not saved yet (the connection dropped). Press "➕ Add new bank" again — it is never added twice'));
            r = { ok: true, recordId: hit.recordId, missing: hit.missing || [], message: { km: `បានរក្សាទុករួចហើយ ជា ${hit.recordId} ✓`, en: `Saved as ${hit.recordId} ✓` } };
          }
          if (r && r.missing && r.missing.length) cm.after = () => missingAlert(r.recordId, r.missing);
          return r;
        }, {
          parent: m, photos: ph, label: '➕ ' + (grp.length ? L(`បញ្ចូល ${nAll} ធនាគារ`, `Add ${nAll} banks`) : t('addBank')), kind: 'ok',
          note: gap.length ? missingNote(gap) : '', tone: 'warn',
          summary: confirmSummary(bankRows.concat([
            ['👤 ' + t('staffInUse'), data.staffInUse ? data.staffInUse.toUpperCase() : '—'], ['💵 ' + t('billType'), data.billType],
            ['📱 ' + t('phone'), (sp ? (sp.stockStatus === 'In Use' ? `📱 ${L('ទូរស័ព្ទរួម', 'Shared phone')} [${sp.phoneId}] ${sp.model} (${sp.color}) • ${L('ធនាគារទី ', 'bank ')}${(sp.shareBanks || []).length + 1}${grp.length ? '–' + ((sp.shareBanks || []).length + nAll) : ''}/${sp.shareMax}` : `[${sp.phoneId}] ${sp.model} (${sp.color})`) : `${data.phoneModel.toUpperCase()} (${data.phoneColor.toUpperCase()})`) + (grp.length && !(sp && sp.stockStatus === 'In Use') ? ` • ${nAll} ${L('ធនាគារ', 'banks')}` : '')], [t('imei'), data.phoneImei || '— ' + L('មិនទាន់មាន', 'not entered yet'), !!data.phoneImei],
            grp.length ? ['✅ ' + t('approve'), L(`តែម្តងសម្រាប់ ${nAll} ធនាគារ • ទៅ `, `once for all ${nAll} banks • to `) + (sp && sp.stockStatus === 'In Use' ? (agentVisible() ? sp.owner : '') : groupWho())] : null,
            ['📝 ' + t('remark'), data.remark]].filter(Boolean)), ph)
        });
      });
    };
    wire();
  } });
};

// v4.15: after a dropped connection — is this bank number in the list now (waiting for approval)?
async function savedBankByNumber(num, tp) {
  try { await loadData(true); } catch (e) {}
  return ((S.data && S.data.banks) || []).find(b => sameBankKey(b, tp, num) && !b.isRejected && b.status === 'Pending') || null;   // v4.19: + bank type
}
// v4.15: Start Use needs a staff name when none was typed at Add bank
function needStaff(b) {
  return !!(S.data && S.data.features && S.data.features.startStaff) && b.staffInUse !== null && b.staffInUse !== undefined && (b.staffInUse === '' || b.staffInUse === '-');
}

function bankModal(rec, title, body, label, kind, submit, size) {
  const b = bankByRec(rec); if (!b) return;
  const store = {};
  openModal({ title, size, sticky: true, render(m) {
    mount(m.body, html`${bankPill(b)}${body(b)}${actionPwdField()}`);
    upperOnInput(m.body); bindPhotoSlots(m.body, store);
    submitFoot(m, label, kind, async () => { const r = await submit(b, m, store); if (r) await afterWrite(m, r); });
    if (m.opts.afterRender) m.opts.afterRender(m);
  } });
}

ACTIONS.startUse = (el) => bankModal(el.dataset.rec, '▶️ ' + t('startUse'), (b) => html`<div class="banner info">${L('ស្នើ Start Use — ចាប់ផ្តើមរាប់ថ្ងៃ បន្ទាប់ពី Approve (ក្នុង App ឬ Telegram)', 'Request Start Use — days are counted once it is approved (app or Telegram)')}</div>
  <div class="kv" style="margin-bottom:14px">${kvBox(t('agent'), b.agent)}${needStaff(b) ? '' : kvBox(t('staffInUse'), b.staffInUse)}${kvBox(t('billType'), b.billType)}${kvBox(t('phone'), b.phoneModel, v => v + ' • ' + b.phoneId)}</div>
  ${needStaff(b) ? html`<div class="banner warn su-staff-note">👤 ${L('ធនាគារនេះមិនទាន់មានឈ្មោះបុគ្គលិកទេ — សូមបំពេញមុនស្នើ Start Use', 'This bank has no staff name yet — please fill it in to request Start Use')}</div>
    ${inp('suStaff', '👤 ' + t('staffInUse'), { req: true, upper: true, list: 'staffNamesDl', ph: 'OP...' })}${staffDatalist()}` : ''}`,
  '▶️ ' + L('ស្នើ Start Use', 'Request Start Use'), 'ok', (b, m) => {
    const d = { recordId: b.recordId, actionPassword: pwdOf(m) };
    if (needStaff(b)) { requireFields(m.body, [['suStaff', t('staffInUse')]]); d.staffInUse = val('suStaff', m.body); }
    return api('requestStart', d);
  });

// v4.16: the other banks still on this bank's phone / was it the last one of a shared phone
function stopShareNote(b) {
  const others = banksOnPhone(b.phoneId, b.recordId);
  if (others.length) return html`<div class="share-box sh-stop"><div class="sh-h"><span>📱 <b>${L('ទូរស័ព្ទរួម ', 'Shared phone ')}${b.phoneId}</b></span><span class="badge sh-n">${others.length} ${L('ធនាគារនៅប្រើ', others.length === 1 ? 'bank stays' : 'banks stay')}</span></div>
    <div class="small" style="margin:6px 0">${L('ទូរស័ព្ទនៅប្រើ (In Use) ជាមួយធនាគារខាងក្រោម — មិនទៅ Counter ទេ។ ធនាគារចុងក្រោយ Stop ទើបទូរស័ព្ទទៅ Counter។', 'The phone stays In Use with the banks below — it does not go to the counter. It goes to the counter when the last bank stops.')}</div>${shareChips(others)}</div>`;
  const wasShared = b.phoneId && (S.data.banks || []).some(x => x.phoneId === b.phoneId && x.recordId !== b.recordId && x.counterStatus === 'Phone Shared');
  return wasShared ? html`<div class="banner info">📱 ${L('ធនាគារចុងក្រោយលើទូរស័ព្ទរួម ', 'Last bank on the shared phone ')}${b.phoneId} → ${L('ទូរស័ព្ទទៅ Counter', 'the phone goes to the counter')}</div>` : '';
}
ACTIONS.stopUse = (el) => {
  const shareStay = banksOnPhone((bankByRec(el.dataset.rec) || {}).phoneId, el.dataset.rec).length > 0;
  bankModal(el.dataset.rec, '🛑 ' + t('stopUse'), (b) => html`${stopShareNote(b)}<div class="grid2">${moneyIn('suShort', '💸 ' + t('shortFloat'), { value: b.shortFloat || 0, hint: L('0 បើគ្មានបំណុល', '0 if there is no debt') })}${inp('suRet', '📆 ' + t('dateReturn'), { type: 'date', max: todayYmd() })}</div>
    ${shareStay ? '' : html`<div class="field"><label class="lbl">📱 ${t('condition')}</label>${choiceList('suCond', [{ v: 'Good', t: '✅ ' + t('good'), s: L('ទូរស័ព្ទចូលស្តុកដៃ Staff (Available)', 'Phone goes back to staff stock (Available)') }, { v: 'Damaged', t: '🔴 ' + t('damaged'), s: L('ទូរស័ព្ទចូលបញ្ជីខូច', 'Phone is marked damaged') }], 'Good')}</div>`}
    <div id="suDmgBox" class="hidden">${inp('suDmg', '⚠️ ' + t('damageDetail'), { req: true, ph: L('ឧ. អេក្រង់បែក', 'e.g. cracked screen') })}</div>
    ${txt('suRemark', '📝 ' + t('remark'), '')}`, '🛑 ' + t('stopUse'), 'bad', (b, m) => api('stopUse', {
    recordId: b.recordId, shortFloat: moneyVal('suShort', m.body), dateReturn: val('suRet', m.body), phoneCondition: m.body.dataset.cond || 'Good',
    damageDetail: val('suDmg', m.body), remark: val('suRemark', m.body), actionPassword: pwdOf(m)
  }));
  const m = modalStack[modalStack.length - 1]; if (!m) return;
  bindChoices(m.body, 'suCond', v => { m.body.dataset.cond = v; $('#suDmgBox', m.body).classList.toggle('hidden', v !== 'Damaged'); });
  bindMoney(m.body);
};

ACTIONS.payback = (el) => {
  const b0 = bankByRec(el.dataset.rec); if (!b0) return;
  const remain = Math.max(0, (b0.shortFloat || 0) - (b0.pendingPayback || 0));
  bankModal(el.dataset.rec, '💰 ' + t('payback'), (b) => html`<div class="kv" style="margin-bottom:14px">${kvBox(t('shortFloat'), b.shortFloat, vnd)}${kvBox(t('amtPay'), b.amtPay, vnd)}${kvBox(L('រង់ចាំ Approve', 'Pending'), b.pendingPayback ? vnd(b.pendingPayback) : '-')}${kvBox(L('អាចសងបាន', 'Can pay'), vnd(remain))}</div>
    ${moneyIn('pbAmt', '💵 ' + L('ចំនួនទឹកប្រាក់ដែល Agent សងពិតប្រាកដ (VND)', 'Amount the agent actually paid (VND)'), { req: true, own: true, hint: L('អាចសងខ្លះ ឬទាំងអស់ — មិនលើស ', 'Part or all of it — at most ') + vnd(remain) })}
    <div class="row wrap pb-quick" style="gap:6px;margin:-6px 0 10px">${[0.25, 0.5].map(k => Math.round(remain * k)).filter(v => v > 0).map(v => html`<button type="button" class="chip" data-pb="${v}">${vnd(v)}</button>`)}${remain ? html`<button type="button" class="chip" data-pb="${remain}">${L('សងទាំងអស់ ', 'Pay all ')}${vnd(remain)}</button>` : ''}</div>
    <div id="pbUsd" class="hint" style="margin:-4px 0 12px"></div>${inp('pbRemark', '📝 ' + t('remark'), {})}`,
  '💰 ' + L('ដាក់សំណើ Payback', 'Submit payback'), 'gold', (b, m) => {
    const amt = moneyVal('pbAmt', m.body);
    if (amt <= 0) throw new Error(L('សូមបញ្ចូលចំនួនទឹកប្រាក់', 'Please enter an amount'));
    if (amt > remain) throw new Error(L('លើសបំណុលនៅសល់ ', 'More than the remaining debt ') + vnd(remain));
    return api('payback', { recordId: b.recordId, amount: amt, remark: val('pbRemark', m.body), actionPassword: pwdOf(m) });
  });
  const m = modalStack[modalStack.length - 1]; if (!m) return;
  const a = $('#pbAmt', m.body), u = $('#pbUsd', m.body);
  const upd = () => { const v = moneyVal('pbAmt', m.body); u.className = 'hint' + (v > remain ? ' bad' : ''); u.textContent = a.value ? '= ' + vndFull(v) + ' ≈ ' + usd(v) + (v > remain ? ' — ' + L('លើសបំណុល!', 'more than the debt!') : remain - v > 0 ? ' • ' + L('នៅសល់ ', 'remaining ') + vnd(remain - v) : ' • ' + L('សងគ្រប់', 'fully paid')) : ''; };
  bindMoney(m.body, upd); upd();
  $$('[data-pb]', m.body).forEach(c => c.addEventListener('click', () => { a.value = moneyTxt(c.dataset.pb, moneyUnit(a)); upd(); a.focus(); }));
  setTimeout(() => a.focus(), 60);
};

ACTIONS.reuse = (el) => {
  const b0 = bankByRec(el.dataset.rec); if (!b0) return;
  const spare = reusablePhones().filter(p => p.phoneId !== b0.phoneId);
  const agents = S.data.settings.agents || [];
  // v4.16: phones that can take this bank (its own phone first, if it is still in use with other banks)
  const shr = sharedPhones().sort((a, b) => (a.phoneId === b0.phoneId ? -1 : 0) - (b.phoneId === b0.phoneId ? -1 : 0));
  const oldPh = phoneById(b0.phoneId);
  const oldInUse = !!(oldPh && oldPh.stockStatus === 'In Use');
  const mode0 = oldInUse && shr.length ? 'SHARED_PHONE' : 'SAME_PHONE';
  bankModal(el.dataset.rec, '🔄 ' + t('reuse'), (b) => html`<div class="banner info">${L('Reuse បង្កើតជួរ (Record) ថ្មីសម្រាប់ធនាគារនេះ ហើយរង់ចាំ Approve ជ្រើស Agent', 'Reuse creates a new record for this bank and waits for approval to pick the agent')}</div>
    <div class="field"><label class="lbl">📱 ${L('ទូរស័ព្ទសម្រាប់ជុំថ្មី', 'Phone for the new cycle')}</label>${choiceList('rsMode', (shr.length ? [{ v: 'SHARED_PHONE', t: '📱 ' + L('ទូរស័ព្ទរួម', 'Shared phone'), s: L('ដាក់លើទូរស័ព្ទដែលកំពុងប្រើ (', 'Put it on a phone in use (') + shr.length + L(' គ្រឿងអាចដាក់បាន)', ' can take more banks)') }] : []).concat(oldInUse ? [] : [
      { v: 'SAME_PHONE', t: '♻️ ' + t('samePhone'), s: `${b.phoneModel || ''} (${b.phoneColor || ''}) • ${b.phoneId || ''}` }], [
      { v: 'SPARE_FROM_AGENT', t: '📦 ' + t('sparePhone'), s: spare.length + L(' គ្រឿងអាចប្រើ', ' available') },
      { v: 'NEW_PURCHASE', t: '🛒 ' + L('ទិញទូរស័ព្ទថ្មី', 'New purchase'), s: canSkipModel() ? L('Model, Color, IMEI និងរូប អាចបំពេញពេលក្រោយ (N/A)', 'Model, color, IMEI and photos can be added later (N/A)') : canSkipImei() ? L('ត្រូវការ Model, Color (IMEI និងរូបអាចបន្ថែមពេលក្រោយ)', 'Needs model and color (IMEI and photos can be added later)') : canSkipPhotos() ? L('ត្រូវការ Model, Color, IMEI (រូបអាចបន្ថែមពេលក្រោយ)', 'Needs model, color, IMEI (photos can be added later)') : L('ត្រូវការ Model, Color, IMEI និងរូប 2', 'Needs model, color, IMEI and 2 photos') }]), mode0)}</div>
    <div id="rsShared" class="${mode0 === 'SHARED_PHONE' ? '' : 'hidden'}">${sel('rsSharedId', '📱 ' + L('ទូរស័ព្ទរួម', 'Shared phone'), shr.map(p => [p.phoneId, sharedOptLabel(p) + (p.phoneId === b0.phoneId ? ' • ' + L('ទូរស័ព្ទចាស់', 'its old phone') : '')]), shr.length ? shr[0].phoneId : '')}
      <div class="xs muted" style="margin:-6px 0 12px">${L('Model, IMEI និងរូប យកពីទូរស័ព្ទនេះ • Approve បានតែទៅ Agent ដែលកាន់ទូរស័ព្ទ', 'Model, IMEI and photos come from this phone • it can only be approved to the agent who has the phone')}</div></div>
    <div id="rsSpare" class="hidden">${sel('rsSpareId', '📦 ' + t('sparePhone'), [['', '--']].concat(spare.map(p => [p.phoneId, phoneOptLabel(p)])), '')}</div>
    <div id="rsNew" class="hidden">${phoneDatalists()}<div class="grid3">${naInp('rsModel', t('model'), 'modelsDl')}${naInp('rsColor', t('color'), 'colorsDl')}${inp('rsImei', t('imei'), { req: !canSkipImei(), mono: true, hint: canSkipImei() ? L('ស្រេចចិត្ត — អាចបន្ថែមពេលក្រោយ', 'Optional — can be added later') : '' })}</div>
      <div id="rsImeiBar" class="hidden"></div><div class="photo-in" style="margin-bottom:14px">${photoSlot('phonePhoto', 'photoPhone', !canSkipPhotos())}${photoSlot('imeiPhoto', 'photoImei', !canSkipPhotos())}</div></div>
    <div class="grid2 ${mode0 === 'SHARED_PHONE' ? 'hidden' : ''}" id="rsAgOff">${agentVisible() ? sel('rsAgent', '🕵️ ' + L('Agent ថ្មី (ស្នើ)', 'New agent (suggested)'), [['Pending (Reuse)', L('-- ជ្រើសពេល Approve --', '-- choose at approval --')]].concat(agents.map(a => [a, a])), 'Pending (Reuse)') : ''}
      ${sel('rsOffset', '🔄 ' + t('offset'), offsetOptions(), 'NONE')}</div>
    <div class="grid2">${inp('rsStaff', '👤 ' + t('staffInUse'), { upper: true, list: 'staffNamesDl', ph: 'OP...', value: b.staffInUse && b.staffInUse !== '-' ? b.staffInUse : '' })}${sel('rsBill', '💵 ' + t('billType'), [['Big Bill', '💎 Big Bill'], ['Small Bill', '🪙 Small Bill']], b.billType || 'Big Bill')}</div>${staffDatalist()}`,
  '🔄 ' + L('ស្នើ Reuse', 'Request reuse'), '', (b, m, store) => {
    const mode = m.body.dataset.mode || 'SAME_PHONE';
    if (mode === 'SHARED_PHONE' && !val('rsSharedId', m.body)) throw new Error(L('សូមជ្រើសទូរស័ព្ទរួម', 'Please choose the shared phone'));
    if (mode === 'SPARE_FROM_AGENT' && !val('rsSpareId', m.body)) throw new Error(L('សូមជ្រើសទូរស័ព្ទពីស្តុក', 'Please choose a stock phone'));
    if (mode === 'NEW_PURCHASE' && !canSkipPhotos()) needPhotos(store, ['phonePhoto', 'imeiPhoto']);
    if (mode === 'NEW_PURCHASE') requireFields(m.body, [['rsModel', t('model')], ['rsColor', t('color')]].concat(canSkipImei() ? [] : [['rsImei', t('imei')]]));
    if (mode === 'NEW_PURCHASE') needRealInfo(m.body, [['rsModel', t('model')], ['rsColor', t('color')]]);
    return api('reuse', {
      recordId: b.recordId, phoneSourceMode: mode, sparePhoneId: val('rsSpareId', m.body), sharedPhoneId: mode === 'SHARED_PHONE' ? val('rsSharedId', m.body) : '', phoneModel: val('rsModel', m.body), phoneColor: val('rsColor', m.body), phoneImei: val('rsImei', m.body),
      phonePhoto: store.phonePhoto || '', imeiPhoto: store.imeiPhoto || '', targetNewAgent: agentVisible() && mode !== 'SHARED_PHONE' ? val('rsAgent', m.body) : '', offsetPhoneId: mode === 'SHARED_PHONE' ? 'NONE' : val('rsOffset', m.body),
      staffInUse: val('rsStaff', m.body), billType: val('rsBill', m.body), actionPassword: pwdOf(m)
    }).then(r => { if (r && r.missing && r.missing.length) m.after = () => missingAlert(r.recordId, r.missing); return r; });
  }, 'wide');
  const m = modalStack[modalStack.length - 1]; if (!m) return;
  imeiWatch(m.body, 'rsImei', 'rsModel', 'rsColor', 'rsImeiBar');
  bindNa(m.body);
  m.body.dataset.mode = mode0;
  bindChoices(m.body, 'rsMode', v => { m.body.dataset.mode = v; $('#rsShared', m.body).classList.toggle('hidden', v !== 'SHARED_PHONE'); $('#rsAgOff', m.body).classList.toggle('hidden', v === 'SHARED_PHONE'); $('#rsSpare', m.body).classList.toggle('hidden', v !== 'SPARE_FROM_AGENT'); $('#rsNew', m.body).classList.toggle('hidden', v !== 'NEW_PURCHASE'); });
};

// ---- Counter receive / return (bank) and return from stock ----
function counterBody(mode, src) {
  const keys = mode === 'RETURN' ? [['phonePhoto', 'photoCounterPhone'], ['imeiPhoto', 'photoCounterImei'], ['receiverPhoto', 'photoReceiver'], ['signaturePhoto', 'photoSign']] : [['phonePhoto', 'photoCounterPhone'], ['imeiPhoto', 'photoCounterImei']];
  return html`<div class="banner ${mode === 'RETURN' ? 'warn' : 'info'}">${mode === 'RETURN' ? L('ប្រគល់ឱ្យ Agent — ត្រូវការរូប 4 (ទូរស័ព្ទ, IMEI, អ្នកទទួល, ក្រដាសហត្ថលេខា)', 'Return to agent — 4 photos needed (phone, IMEI, receiver, signed paper)') : L('Counter ទទួលពី Staff — ផ្ទៀងផ្ទាត់ទូរស័ព្ទ ហើយថតរូប 2', 'Counter receives from staff — verify the phone and take 2 photos')}</div>
    <div class="grid3">${inp('cnModel', t('model'), { req: true, upper: true, value: knownInfo(src.model) })}${inp('cnColor', t('color'), { req: true, upper: true, value: knownInfo(src.color) })}${inp('cnImei', t('imei'), { req: true, mono: true, value: knownImei(src.imei), hint: knownImei(src.imei) ? '' : L('វាយ IMEI ពីទូរស័ព្ទ', 'Type the IMEI from the phone') })}</div>
    <div class="field"><label class="lbl">📱 ${t('condition')}</label>${choiceList('cnCond', [{ v: 'Good', t: '✅ ' + t('good') }, { v: 'Damaged', t: '🔴 ' + t('damaged') }], src.condition === 'Damaged' ? 'Damaged' : 'Good')}</div>
    <div id="cnDmgBox" class="${src.condition === 'Damaged' ? '' : 'hidden'}">${inp('cnDmg', '⚠️ ' + t('damageDetail'), { req: true })}</div>
    ${inp('cnNote', '📝 ' + t('note'), {})}
    <div class="lbl" style="margin-bottom:8px">📷 ${t('photos')} (${keys.length})</div><div class="photo-in" style="margin-bottom:14px">${keys.map(k => photoSlot(k[0], k[1], true))}</div>`;
}
function counterSubmit(mode, ids, m, store) {
  requireFields(m.body, [['cnModel', t('model')], ['cnColor', t('color')], ['cnImei', t('imei')]]);
  const na = [['cnModel', t('model')], ['cnColor', t('color')], ['cnImei', t('imei')]].filter(x => isNa(val(x[0], m.body)));
  if (na.length) { const f = $('#' + na[0][0], m.body); if (f) f.focus(); throw new Error(L('សូមវាយពីទូរស័ព្ទពិត (មិនអាច N/A)៖ ', 'Please type it from the phone (N/A is not allowed here): ') + na.map(x => x[1]).join(', ')); }
  needPhotos(store, mode === 'RETURN' ? ['phonePhoto', 'imeiPhoto', 'receiverPhoto', 'signaturePhoto'] : ['phonePhoto', 'imeiPhoto']);
  return api('counter', Object.assign({
    actionMode: mode, phoneModel: val('cnModel', m.body), phoneColor: val('cnColor', m.body), phoneImei: val('cnImei', m.body), phoneCondition: m.body.dataset.cond || 'Good',
    damageDetail: val('cnDmg', m.body), note: val('cnNote', m.body), phonePhoto: store.phonePhoto, imeiPhoto: store.imeiPhoto,
    receiverPhoto: store.receiverPhoto || '', signaturePhoto: store.signaturePhoto || '', actionPassword: pwdOf(m)
  }, ids));
}
function counterBankAction(mode) {
  return (el) => {
    const b0 = bankByRec(el.dataset.rec); if (!b0) return;
    bankModal(el.dataset.rec, mode === 'RETURN' ? '📤 ' + t('counterRet') : '📥 ' + t('counterRec'), () => counterBody(mode, { model: b0.phoneModel, color: b0.phoneColor, imei: b0.imei, condition: b0.phoneCondition }),
      mode === 'RETURN' ? '📤 ' + t('counterRet') : '📥 ' + t('counterRec'), mode === 'RETURN' ? '' : 'ok', (b, m, store) => counterSubmit(mode, { recordId: b.recordId }, m, store), 'wide');
    const m = modalStack[modalStack.length - 1]; if (!m) return;
    m.body.dataset.cond = b0.phoneCondition === 'Damaged' ? 'Damaged' : 'Good';
    bindChoices(m.body, 'cnCond', v => { m.body.dataset.cond = v; $('#cnDmgBox', m.body).classList.toggle('hidden', v !== 'Damaged'); });
  };
}
ACTIONS.counterRec = counterBankAction('RECEIVED');
ACTIONS.counterRet = counterBankAction('RETURN');
ACTIONS.counterRetStock = (el) => {
  const p = phoneById(el.dataset.ph); if (!p) return;
  closeAllModals();
  const store = {};
  openModal({ title: '📤 ' + t('counterRet') + ' • ' + p.phoneId, size: 'wide', sticky: true, render(m) {
    mount(m.body, html`<div class="bank-pill"><div class="grow"><div class="b">${p.model} (${p.color}) • ${p.phoneId}</div><div class="small muted">${t('owner')}: ${hv(p.owner)} • ${stLabel(p.stockStatus)}</div></div></div>${counterBody('RETURN', p)}${actionPwdField()}`);
    m.body.dataset.cond = p.condition === 'Damaged' ? 'Damaged' : 'Good';
    upperOnInput(m.body); bindPhotoSlots(m.body, store);
    bindChoices(m.body, 'cnCond', v => { m.body.dataset.cond = v; $('#cnDmgBox', m.body).classList.toggle('hidden', v !== 'Damaged'); });
    submitFoot(m, '📤 ' + t('counterRet'), '', async () => afterWrite(m, await counterSubmit('RETURN', { phoneId: p.phoneId, recordId: '' }, m, store)));
  } });
};

// ---- Edits ----
ACTIONS.editStart = (el) => bankModal(el.dataset.rec, '✏️ ' + t('editStart'), (b) => html`<div class="banner warn">${L('ការកែ Start Date នឹងគណនាថ្ងៃប្រើ និង Roster ឡើងវិញ', 'Changing the start date recalculates usage days and the roster')}</div>
  ${inp('esDate', t('startDate'), { req: true, type: 'date', value: b.startDate && b.startDate !== '-' ? String(b.startDate).slice(0, 10) : '', max: todayYmd(), hint: L('បច្ចុប្បន្ន៖ ', 'Current: ') + (b.startDate || '-') })}`,
  t('save'), '', (b, m) => api('editStartDate', { recordId: b.recordId, newStartDate: val('esDate', m.body), actionPassword: pwdOf(m) }));
ACTIONS.editStop = (el) => bankModal(el.dataset.rec, '✏️ ' + t('editStop'), (b) => html`<div class="banner warn">${L('ការកែ Stop Date នឹងគណនាថ្ងៃប្រើ និង Roster ឡើងវិញ', 'Changing the stop date recalculates usage days and the roster')}</div>
  ${inp('etDate', t('stopDate'), { req: true, type: 'date', value: b.stopDate && b.stopDate !== '-' ? String(b.stopDate).slice(0, 10) : '', max: todayYmd(), hint: L('បច្ចុប្បន្ន៖ ', 'Current: ') + (b.stopDate || '-') })}`,
  t('save'), '', (b, m) => api('editStopDate', { recordId: b.recordId, newStopDate: val('etDate', m.body), actionPassword: pwdOf(m) }));
// v4.19: a note on a bank (kept with the bank type + number, so it is still there after Reuse)
const NOTE_MAX = 500;
ACTIONS.addBankNote = (el) => bankModal(el.dataset.rec, '📝 ' + L('បន្ថែម Note', 'Add note'), (b) => html`<div class="field"><label for="bnText" class="req">${L('Note', 'Note')}</label>
    <textarea class="input" id="bnText" rows="4" maxlength="${NOTE_MAX}" placeholder="${L('ឧ. ម្ចាស់នឹងយក SIM មកថ្ងៃសុក្រ', 'e.g. the owner will bring the SIM on Friday')}"></textarea>
    <div class="xs muted bn-left" id="bnLeft">0 / ${NOTE_MAX}</div></div>
    <div class="xs muted" style="margin:-4px 0 12px">🕒 ${L('កត់ឈ្មោះអ្នកសរសេរ និងម៉ោង • នៅជាប់នឹង', 'Saved with your name and the time • stays with')} <b>${b.bankType} ${b.bankNumber}</b> ${L('ទោះ Reuse ក៏ដោយ', 'even after Reuse')}</div>`,
  '💾 ' + L('រក្សាទុក Note', 'Save note'), 'ok', (b, m) => {
    const text = val('bnText', m.body).trim();
    if (!text) throw new Error(L('សូមវាយ Note', 'Please type the note'));
    return api('addBankNote', { recordId: b.recordId, text, actionPassword: pwdOf(m) });
  }, null);
document.addEventListener('input', (e) => { if (e.target && e.target.id === 'bnText') { const n = $('#bnLeft'); if (n) n.textContent = e.target.value.length + ' / ' + NOTE_MAX; } });
ACTIONS.delBankNote = (el) => {
  const id = el.dataset.id;
  let note = null;
  Object.keys((S.data && S.data.bankNotes) || {}).forEach(k => { (S.data.bankNotes[k] || []).forEach(n => { if (n.id === id) note = n; }); });
  if (!note) return;
  confirmPwd('🗑️ ' + L('លុប Note', 'Delete note'), (pwd) => api('deleteBankNote', { noteId: id, actionPassword: pwd }), {
    label: '🗑️ ' + L('លុប', 'Delete'), kind: 'bad',
    summary: confirmSummary([['📝 Note', note.text], ['👤 ' + L('អ្នកសរសេរ', 'Written by'), note.by + ' • ' + note.at]])
  });
};
ACTIONS.editStaffBill = (el) => {
  bankModal(el.dataset.rec, '✏️ ' + t('editStaffBill'), (b) => html`<div class="grid2">${inp('ebStaff', '👤 ' + t('staffInUse'), { upper: true, list: 'staffNamesDl', ph: 'OP...', value: b.staffInUse && b.staffInUse !== '-' ? b.staffInUse : '' })}
    ${sel('ebBill', '💵 ' + t('billType'), [['Big Bill', '💎 Big Bill'], ['Small Bill', '🪙 Small Bill']], b.billType || 'Big Bill')}</div>${staffDatalist()}
    ${inp('ebDate', '📅 ' + L('ថ្ងៃមានប្រសិទ្ធភាព (ប្តូរ Bill)', 'Effective date (bill switch)'), { type: 'date', value: todayYmd(), max: todayYmd(), hint: L('ទុកថ្ងៃនេះ បើប្តូរចាប់ពីថ្ងៃនេះ', 'Leave as today if the switch starts today') })}
    ${can('resetBillHistory') ? html`<label class="check" style="margin-bottom:14px"><input type="checkbox" id="ebReset"> 🔄 ${L('លុបប្រវត្តិប្តូរ Bill ចាស់ (Reset timeline)', 'Reset the old bill switch history')}</label>` : ''}
    ${inp('ebReason', '📝 ' + L('មូលហេតុ', 'Reason'), {})}
    ${b.billPeriodsText && can('viewBillPeriods') ? html`<div class="banner info">💵 ${b.billPeriodsText}</div>` : ''}`,
  t('save'), '', (b, m) => api('editStaffBill', { recordId: b.recordId, staffInUse: val('ebStaff', m.body), billType: val('ebBill', m.body), smallBillDate: val('ebDate', m.body),
    resetBillTimeline: !!($('#ebReset', m.body) && $('#ebReset', m.body).checked), reasonNote: val('ebReason', m.body), actionPassword: pwdOf(m) }));
};

// 🛠️ v4.21: correct any data of a bank (Admin only). Only what was changed is sent, with the value that was seen before.
const ED_LABEL = () => ({ bankType: '🏦 ' + t('bankType'), bankName: t('bankName'), bankNumber: t('bankNumber'), agent: '🕵️ ' + t('agent'), staffInUse: '👤 ' + t('staffInUse'), billType: '💵 ' + t('billType'),
  startDate: '📅 ' + t('startDate'), stopDate: '🛑 ' + t('stopDate'), dateReturn: '📆 ' + t('dateReturn'), shortFloat: '⚠️ ' + L('នៅជំពាក់ (Short Float)', 'Still owed (Short Float)'), amtPay: '✅ ' + L('បានសងសរុប', 'Paid back in total'),
  payCount: '🔢 ' + t('payCount'), firstPay: '📆 ' + t('firstPay'), phoneModel: '📱 ' + t('model'), phoneColor: t('color'), phoneImei: t('imei'), remark: '📝 ' + t('remark') });
function edPlain(v) { const s = String(v === null || v === undefined ? '' : v).trim(); return s === '-' ? '' : s; }
function edRemark(v) { return edPlain(String(v || '').replace(/\r\n/g, '\n').replace(/\s*\|\s*\[📌 Handover Status:[^\]]*\]/gi, '').replace(/\[📌 Handover Status:[^\]]*\]\s*\|?\s*/gi, '')); }
ACTIONS.editBank = (el) => {
  const b0 = bankByRec(el.dataset.rec); if (!b0 || !canEditBank()) return;
  const title = '🛠️ ' + L('កែទិន្នន័យធនាគារ', 'Edit bank data');
  if ((b0.pending || []).length || b0.status === 'Pending') return waitingWindow(b0, title, L('ធនាគារនេះមានសំណើរង់ចាំ', 'This bank has a request waiting for approval. Approve or reject it first, then you can change its data.'));
  const stopped = b0.status === 'Stopped', used = stopped || b0.status === 'In Use', money = stopped || b0.shortFloat > 0 || b0.amtPay > 0;
  const logs = (b0.payLogs || []).filter(x => x.logId && String(x.logId).indexOf('INIT-') !== 0).map(x => ({ id: x.logId, amount: Number(x.payAmount) || 0, date: edPlain(x.payDate), by: x.approvedBy, note: edPlain(x.payRemark) }));
  const logSum = logs.reduce((a, x) => a + x.amount, 0);
  const old = { bankType: edPlain(b0.bankType), bankName: edPlain(b0.bankName), bankNumber: edPlain(b0.bankNumber), agent: b0.agent || '', staffInUse: edPlain(b0.staffInUse), billType: b0.billType || 'Big Bill',
    startDate: edPlain(b0.startDate), stopDate: edPlain(b0.stopDate), dateReturn: edPlain(b0.dateReturn), shortFloat: Number(b0.shortFloat) || 0, amtPay: Number(b0.amtPay) || 0, payCount: Number(b0.payCount) || 0, firstPay: edPlain(b0.firstPay),
    phoneModel: edPlain(b0.phoneModel), phoneColor: edPlain(b0.phoneColor), phoneImei: edPlain(b0.imei), remark: edRemark(b0.remark) };
  const same = old.bankNumber ? (S.data.banks || []).filter(x => x.recordId !== b0.recordId && !x.isRejected && sameBankKey(x, old.bankType, old.bankNumber)).map(x => x.recordId) : [];
  const onPhone = b0.phoneId && b0.phoneId !== '-' ? (S.data.banks || []).filter(x => x.phoneId === b0.phoneId && x.recordId !== b0.recordId && !x.isRejected).map(x => x.recordId) : [];
  const agents = (S.data.settings.agents || []).slice(); if (old.agent && agents.indexOf(old.agent) < 0) agents.unshift(old.agent);
  const today = todayYmd(), LB = ED_LABEL(), id = k => 'ed_' + k;
  const f = (k, o) => inp(id(k), LB[k], Object.assign({ value: old[k] }, o || {}));
  bankModal(b0.recordId, title, () => html`<div class="xs muted" style="margin:-4px 0 12px">${L('កែតែអ្វីដែលខុស', 'Change only what is wrong. For the status, the counter and a phone swap use the normal buttons (Start, Stop, Counter, Reuse).')}</div>
    <div class="ob-sec"><div class="ob-h">🏦 ${L('ធនាគារ', 'Bank')}</div>
      <div class="grid3">${f('bankType', { req: true, upper: true, list: 'edTypesDl' })}${f('bankName', { req: true, upper: true })}${f('bankNumber', { req: true, mono: true, mode: 'numeric' })}</div>
      <datalist id="edTypesDl">${Array.from(new Set(S.data.banks.map(b => b.bankType))).sort().map(x => html`<option value="${x}"></option>`)}</datalist>
      ${same.length ? html`<div class="hint ed-same">🔁 ${L('ប្តូរលើ ' + same.join(', ') + ' ដែរ', 'The same bank is also ' + same.join(', ') + ': type, name and number change there too.')}</div>` : ''}</div>
    <div class="ob-sec"><div class="ob-h">🕵️ ${L('Agent, Staff និងថ្ងៃ', 'Agent, staff & dates')}</div>
      <div class="grid3">${sel(id('agent'), LB.agent, agents.map(a => [a, a]), old.agent)}${f('staffInUse', { upper: true, list: 'staffNamesDl', ph: 'OP...' })}${sel(id('billType'), LB.billType, [['Big Bill', '💎 Big Bill'], ['Small Bill', '🪙 Small Bill']], old.billType, { hint: L('សម្រាប់រយៈពេលទាំងមូល', 'For the whole time. For a switch on a certain day use “' + t('editStaffBill') + '”.') })}</div>${staffDatalist()}
      ${used ? html`<div class="grid3">${f('startDate', { type: 'date', max: today })}${stopped ? html`${f('stopDate', { type: 'date', max: today })}${f('dateReturn', { type: 'date', max: today })}` : ''}</div>` : ''}</div>
    ${money ? html`<div class="ob-sec"><div class="ob-h">💸 ${L('បំណុល និងការសង', 'Debt & payback')}</div>
      <div class="grid2">${moneyIn(id('shortFloat'), LB.shortFloat, { value: old.shortFloat || 0 })}${moneyIn(id('amtPay'), LB.amtPay, { value: old.amtPay || 0 })}</div>
      ${logs.length ? html`${logSum !== old.amtPay ? html`<div class="ed-warn small" style="margin-bottom:10px">⚠️ ${L('ផលបូកជួរ Payback ', 'The payback lines together are ')}${vndFull(logSum)}${L(' ខុសពីលេខខាងលើ', ', but “Paid back in total” says ')}${L('', vndFull(old.amtPay) + '. They should be the same.')}</div>` : ''}<div class="lbl" style="margin-bottom:6px">💵 ${L('ជួរ Payback', 'Payback lines')} (${logs.length})</div><div class="ed-lines">${logs.map((x, i) => html`<div class="ed-line" data-i="${i}">
          <input class="input" type="date" id="edLd${i}" value="${x.date}" max="${today}" aria-label="${L('ថ្ងៃសង', 'Pay date')}">
          <div class="money-in" data-unit="${vndMode()}"><input class="input mono" id="edLa${i}" type="text" inputmode="${vndMode() === 'k' ? 'decimal' : 'numeric'}" autocomplete="off" value="${moneyTxt(x.amount, vndMode())}" aria-label="${L('ទឹកប្រាក់', 'Amount')}"><span class="cur">${moneyCur(vndMode())}</span></div>
          <button type="button" class="btn sm bad-ghost" data-edrm="${i}">🗑️ <span>${L('ខុស លុបចេញ', 'Remove')}</span></button>
          <div class="xs muted ed-by">✍️ ${x.by || '-'}${x.note ? ' • ' + x.note : ''}</div></div>`)}</div>`
        : html`<div class="grid2">${f('payCount', { type: 'number', mode: 'numeric' })}${f('firstPay', { type: 'date', max: today })}</div>`}
      <div class="ed-back hidden" id="edBack"></div>
      <div class="ed-total" id="edTotal"></div></div>` : ''}
    <div class="ob-sec"><div class="ob-h">📱 ${L('ទូរស័ព្ទ', 'Phone')}${b0.phoneId && b0.phoneId !== '-' ? html` <span class="mono">${b0.phoneId}</span>` : ''}</div>
      <div class="grid3">${f('phoneModel', { upper: true })}${f('phoneColor', { upper: true })}${f('phoneImei', { mono: true })}</div>
      ${onPhone.length ? html`<div class="hint ed-same">📱 ${L('ទូរស័ព្ទតែមួយជាមួយ ' + onPhone.join(', '), 'The same phone is also on ' + onPhone.join(', ') + ': it is corrected there too.')}</div>` : ''}</div>
    <div class="ob-sec"><div class="ob-h">📝 ${t('remark')}</div><div class="field"><textarea class="input" id="${id('remark')}" rows="3" maxlength="4000" aria-label="${t('remark')}">${old.remark}</textarea></div></div>
    <div class="ed-diff" id="edDiff"></div>
    <div class="field"><label for="edWhy" class="req">❓ ${L('មូលហេតុ', 'Reason')}</label><input class="input" id="edWhy" maxlength="200" autocomplete="off" placeholder="${L('ឧ. បញ្ចូលខុសលេខ', 'e.g. typed the wrong number')}"></div>`,
  '💾 ' + L('រក្សាទុកការកែ', 'Save changes'), 'ok', (b, m) => {
    const c = read(m);
    if (!Object.keys(c.changes).length && !c.lines.length) throw new Error(L('មិនមានអ្វីប្តូរទេ', 'Nothing was changed'));
    ['bankType', 'bankName', 'bankNumber'].forEach(k => { if (k in c.changes && !c.changes[k]) throw new Error(L('សូមបំពេញ ', 'Please fill in ') + LB[k]); });
    if ('bankNumber' in c.changes && !/^[0-9]+$/.test(c.changes.bankNumber)) throw new Error(L('លេខធនាគារត្រូវតែជាលេខ', 'Bank number must be digits (0-9)'));
    const s1 = c.now.startDate, s2 = c.now.stopDate; if (s1 && s2 && s1 > s2) throw new Error(L('Start Date ត្រូវមុន Stop Date', 'Start date must be before the stop date'));
    const why = val('edWhy', m.body).trim(); if (why.length < 3) throw new Error(L('សូមវាយមូលហេតុ', 'Please type why you change this data'));
    const base = {}; Object.keys(c.changes).forEach(k => { base[k] = old[k]; });
    return api('editBank', { recordId: b.recordId, changes: c.changes, base, payLogs: c.lines, reason: why, actionPassword: pwdOf(m) });
  }, 'wide');
  // what is typed now, compared with what it was
  // (a box that nobody touched never counts as a change, also when the sheet has small letters or an odd date in it)
  const gone = {}, seen = {};
  const touched = i => !!i && i.value !== seen[i.id];
  function read(m) {
    const now = Object.assign({}, old), changes = {}, lines = [];
    Object.keys(old).forEach(k => {
      const e = $('#' + id(k), m.body); if (!touched(e)) return;
      let v = k === 'shortFloat' || k === 'amtPay' ? moneyVal(id(k), m.body) : k === 'payCount' ? Number(e.value || 0) : k === 'remark' ? edRemark(e.value) : edPlain(e.value);
      if (/^(bankType|bankName|staffInUse|phoneModel|phoneColor)$/.test(k)) v = v.toUpperCase();
      now[k] = v;
    });
    let sum = 0;
    logs.forEach((x, i) => {
      if (gone[i]) { lines.push({ id: x.id, remove: true, was: x.amount }); return; }
      const ea = $('#edLa' + i, m.body), ed = $('#edLd' + i, m.body);
      const a = touched(ea) ? moneyVal('edLa' + i, m.body) : x.amount, d = touched(ed) ? ed.value : x.date; sum += a;
      if (a !== x.amount || d !== x.date) lines.push({ id: x.id, amount: a, date: d, was: x.amount });
    });
    Object.keys(old).forEach(k => { if (now[k] !== old[k]) changes[k] = now[k]; });
    return { now, changes, lines, sum };
  }
  const m = modalStack[modalStack.length - 1]; if (!m) return;
  digitsOnly($('#' + id('bankNumber'), m.body));
  const paidBox = $('#' + id('amtPay'), m.body);
  if (paidBox && logs.length && logSum === old.amtPay) paidBox.readOnly = true;   // the lines decide
  bindMoney(m.body);
  $$('input, select, textarea', m.body).forEach(i => { if (i.id) seen[i.id] = i.value; });
  const upd = () => {
    if (paidBox && logs.length) {   // the total follows the lines; it is never changed by itself when the lines are as they were
      const c0 = read(m), v = c0.lines.length ? c0.sum : paidBox.readOnly ? old.amtPay : moneyVal(id('amtPay'), m.body);
      if (moneyVal(id('amtPay'), m.body) !== v) { paidBox.value = moneyTxt(v, moneyUnit(paidBox)); const h = $(`[data-money-of="${id('amtPay')}"]`, m.body); if (h) h.textContent = '= ' + vndFull(v) + ' • ' + usd(v); }
    }
    const c = read(m), show = (k, v) => (k === 'shortFloat' || k === 'amtPay' ? vndFull(v) : (v === '' || v === undefined ? '—' : String(v).length > 90 ? String(v).slice(0, 90) + '…' : v));
    const tot = $('#edTotal', m.body);
    const was = old.shortFloat + old.amtPay, is = c.now.shortFloat + c.now.amtPay;
    if (tot) mount(tot, html`${L('បំណុលសរុប', 'Debt in total')} ${was !== is ? html`<s class="muted">${vndFull(was)}</s> → ` : ''}<b>${vndFull(is)}</b> = ${L('នៅជំពាក់', 'still owed')} ${vndFull(c.now.shortFloat)} + ${L('បានសង', 'paid')} ${vndFull(c.now.amtPay)}`);
    // an approved payback had lowered "Still owed": when a line goes, say so and offer to put the money back
    const back = $('#edBack', m.body), less = old.amtPay - c.now.amtPay;
    if (back) {
      const ask = logs.length > 0 && c.lines.length > 0 && less > 0 && c.now.shortFloat === old.shortFloat;
      back.classList.toggle('hidden', !ask);
      if (ask && back.dataset.v !== String(less)) mount(back, html`<div>❓ ${L('ប្រាក់នេះធ្លាប់កាត់បំណុល', 'This payback had also lowered what is still owed. Was the money never paid?')} <span class="muted">${L('', 'If it was only counted twice, leave “Still owed” as it is.')}</span></div><button type="button" class="btn sm" id="edPutBack">＋ ${L('ដាក់ត្រឡប់', 'Put back')} ${vndFull(less)}</button>`);
      back.dataset.v = ask ? String(less) : '';
      const pb = $('#edPutBack', back);
      if (pb) pb.onclick = () => { const i = $('#' + id('shortFloat'), m.body); i.value = moneyTxt(old.shortFloat + less, moneyUnit(i)); i.dispatchEvent(new Event('input', { bubbles: true })); };
    }
    Object.keys(old).forEach(k => { const e = $('#' + id(k), m.body); if (e) e.classList.toggle('ed-chg', k in c.changes); });
    const rows = Object.keys(c.changes).map(k => [LB[k], show(k, old[k]), show(k, c.changes[k])]).concat(c.lines.map(l => { const x = logs.find(q => q.id === l.id); return ['💵 ' + L('ជួរ Payback', 'Payback line'), (x.date || '—') + ' • ' + vndFull(x.amount), l.remove ? L('លុបចេញ', 'removed') : (l.date || '—') + ' • ' + vndFull(l.amount)]; }));
    mount($('#edDiff', m.body), rows.length ? html`<div class="ob-h">🔎 ${L('អ្វីដែលប្តូរ', 'What changes')} <span class="badge">${rows.length}</span></div>${rows.map(x => html`<div class="ed-row"><span class="k">${x[0]}</span><span class="o">${x[1]}</span><span class="ar" aria-hidden="true">→</span><span class="n">${x[2]}</span></div>`)}` : html`<div class="muted small">${L('មិនទាន់មានអ្វីប្តូរ', 'Nothing changed yet')}</div>`);
  };
  $$('[data-edrm]', m.body).forEach(x => x.addEventListener('click', () => {
    const i = x.dataset.edrm, on = !gone[i]; gone[i] = on;
    const row = x.closest('.ed-line'); row.classList.toggle('gone', on); x.classList.toggle('bad-ghost', !on); x.classList.toggle('ghost', on);
    $$('input', row).forEach(q => { q.disabled = on; });
    mount(x, on ? html`↩️ <span>${L('យកមកវិញ', 'Undo')}</span>` : html`🗑️ <span>${L('ខុស លុបចេញ', 'Remove')}</span>`);
    upd();
  }));
  m.body.addEventListener('input', upd); m.body.addEventListener('change', upd);
  upd();
};

// ---- Phone stock ----
ACTIONS.addPhone = () => {
  const store = {};
  const agents = S.data.settings.agents || [];
  openModal({ title: '📱 ' + t('addPhone'), size: 'wide', sticky: true, render(m) {
    mount(m.body, html`<div class="grid2">${agents.length ? sel('apAgent', '🕵️ ' + t('owner'), agents.map(a => [a, a]), agents[0]) : ''}
      ${sel('apCond', '📍 ' + t('stockStatus'), [['Good', '🔵 ' + L('នៅដៃ Staff (Available)', 'At staff (Available)')], ['Returned to Agent', '📤 ' + L('ស្តុកនៅ Agent', 'Stock at agent')], ['Damaged', '🔴 ' + t('damaged')]], 'Good')}</div>
      <div class="grid3">${inp('apModel', t('model'), { req: true, upper: true })}${inp('apColor', t('color'), { req: true, upper: true })}${inp('apImei', t('imei'), { req: true, mono: true })}</div>
      <div id="apImeiBar" class="hidden"></div>
      <div id="apDmgBox" class="hidden">${inp('apDmg', '⚠️ ' + t('damageDetail'), { req: true })}</div>
      ${sel('apOffset', '🔄 ' + t('offset'), offsetOptions().filter(o => o[0].indexOf('AUTO_OFFSET|') !== 0), 'NONE')}
      ${inp('apRemark', '📝 ' + t('remark'), {})}
      <div class="photo-in" style="margin-bottom:6px">${photoSlot('phonePhoto', 'photoPhone', false)}${photoSlot('imeiPhoto', 'photoImei', false)}</div>`);
    upperOnInput(m.body); bindPhotoSlots(m.body, store); imeiWatch(m.body, 'apImei', 'apModel', 'apColor', 'apImeiBar');
    $('#apCond', m.body).addEventListener('change', (e) => $('#apDmgBox', m.body).classList.toggle('hidden', e.target.value !== 'Damaged'));
    mount(m.foot, html`<button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="apGo">➕ ${t('save')}</button>`);
    $('#apGo', m.foot).addEventListener('click', () => {
      clearFormErr(m);
      try {
        requireFields(m.body, [['apModel', t('model')], ['apColor', t('color')], ['apImei', t('imei')]].concat(val('apCond', m.body) === 'Damaged' ? [['apDmg', t('damageDetail')]] : []));
      } catch (e) { return showFormErr(m, e.message); }
      const data = {
        sourceAgent: agents.length ? val('apAgent', m.body) : '', condition: val('apCond', m.body), phoneModel: val('apModel', m.body), phoneColor: val('apColor', m.body), phoneImei: val('apImei', m.body),
        damageDetail: val('apDmg', m.body), offsetPhoneId: val('apOffset', m.body), remark: val('apRemark', m.body), phonePhoto: store.phonePhoto || '', imeiPhoto: store.imeiPhoto || ''
      };
      const condSel = $('#apCond', m.body);
      confirmPwd('🔐 ' + L('បញ្ជាក់ការបញ្ចូលទូរស័ព្ទ', 'Confirm the new phone'), (pwd) => api('addPhone', Object.assign({}, data, { actionPassword: pwd })), {
        parent: m, photos: store, label: '➕ ' + t('save'), kind: 'ok',
        summary: confirmSummary([['📱 ' + t('model'), data.phoneModel.toUpperCase() + ' (' + data.phoneColor.toUpperCase() + ')'], [t('imei'), data.phoneImei, true],
          ['🕵️ ' + t('owner'), data.sourceAgent], ['📍 ' + t('stockStatus'), condSel.options[condSel.selectedIndex].text], ['⚠️ ' + t('damageDetail'), data.condition === 'Damaged' ? data.damageDetail : ''], ['📝 ' + t('remark'), data.remark]], store)
      });
    });
  } });
};
const PHONE_MODES = {
  damaged: { title: () => '🔴 ' + t('markDamaged'), data: { condition: 'Damaged', stockStatus: 'Damaged' }, dmg: true, kind: 'bad' },
  restore: { title: () => '🛠️ ' + t('restore'), data: { condition: 'Good', stockStatus: 'Available' }, kind: 'ok' },
  toStaff: { title: () => '🔵 ' + t('toStaff'), data: { condition: 'Good', stockStatus: 'Available' }, kind: '' },
  toAgent: { title: () => '📤 ' + t('returnAgent'), data: { condition: 'Good', stockStatus: 'Returned to Agent' }, kind: '' }
};
ACTIONS.phoneStatus = (el) => {
  const p = phoneById(el.dataset.ph), md = PHONE_MODES[el.dataset.mode]; if (!p || !md) return;
  closeAllModals();
  openModal({ title: md.title() + ' • ' + p.phoneId, render(m) {
    mount(m.body, html`<div class="bank-pill"><div class="grow"><div class="b">${p.model} (${p.color}) • ${p.phoneId}</div><div class="small muted mono">${hv(p.imei)} • ${stLabel(p.stockStatus)}</div></div></div>
      ${md.dmg ? inp('psDmg', '⚠️ ' + t('damageDetail'), { req: true, ph: L('ឧ. អេក្រង់ ថ្ម…', 'e.g. screen, battery…') }) : inp('psNote', '📝 ' + t('remark'), {})}${actionPwdField()}`);
    submitFoot(m, md.title(), md.kind, async () => afterWrite(m, await api('updatePhone', Object.assign({ phoneId: p.phoneId, damageDetail: md.dmg ? val('psDmg', m.body) : '', remark: md.dmg ? '' : val('psNote', m.body), actionPassword: pwdOf(m) }, md.data))));
  } });
};
ACTIONS.offsetPhone = (el) => {
  const p = phoneById(el.dataset.ph); if (!p) return;
  closeAllModals();
  openModal({ title: '🔄 Offset • ' + p.phoneId, render(m) {
    mount(m.body, html`<div class="banner warn">${L('Offset = កាត់កងទូរស័ព្ទចាស់នេះចេញពីស្តុក (មិនរាប់ទៀត)', 'Offset removes this old phone from the stock count')}</div>
      <div class="bank-pill"><div class="grow"><div class="b">${p.model} (${p.color}) • ${p.phoneId}</div><div class="small muted">${hv(p.owner)} • ${stLabel(p.stockStatus)}</div></div></div>
      ${inp('ofNote', '📝 ' + t('note'), { ph: L('កាត់កងជាមួយទូរស័ព្ទថ្មី', 'Offset against a new phone') })}${actionPwdField()}`);
    submitFoot(m, '🔄 Offset', 'warn', async () => afterWrite(m, await api('offsetPhone', { phoneId: p.phoneId, note: val('ofNote', m.body), actionPassword: pwdOf(m) })));
  } });
};

// ---------------------------------------------------------------------------
// v4.5 — Add old bank: a bank used before the system, with the agent's debt.
// Admin & Manager only (the server checks the role again). Phone details are
// optional; usually the phone is already back with the agent.
// ---------------------------------------------------------------------------
function canOldBank() { return !!(S.data && S.data.features && S.data.features.addOldBank); }   // v4.12: role permission (server decides)
// v4.11: VND boxes follow the one choice Admin sets for everyone — Full (type 1,500,000) or
// Cut 000 (type 1,500 = 1,500,000, with a faded ",000 ₫" after it). The app always sends the full number.
function moneyCur(u) { return u === 'k' ? raw('<i>,000</i> ₫') : '₫'; }
function moneyIn(id, label, o) {
  const x = o || {}, u = vndMode();
  const v = x.value === undefined || x.value === null || x.value === '' ? '' : moneyTxt(x.value, u);
  return html`<div class="field mi-field"><label for="${id}" class="${x.req ? 'req' : ''}">${label}</label>
    <div class="money-in" data-unit="${u}"><input class="input mono" id="${id}" type="text" inputmode="${u === 'k' ? 'decimal' : 'numeric'}" autocomplete="off" placeholder="0" value="${v}"><span class="cur">${moneyCur(u)}</span></div>
    <div class="hint" data-money-of="${id}" ${x.own ? raw('data-own="1"') : ''}>${x.hint || ''}</div></div>`;
}
function moneyUnit(i) { const box = i && i.closest('.money-in'); return box && box.dataset.unit === 'k' ? 'k' : 'full'; }
function moneyVal(id, root) { const i = $('#' + id, root); return i ? moneyParse(i.value, moneyUnit(i)) : 0; }
function bindMoney(root, onChange) {
  $$('.money-in input', root).forEach(i => {
    if (i.dataset.mb) return; i.dataset.mb = '1';
    const box = i.closest('.money-in'), cur = $('.cur', box);
    const hint = $(`[data-money-of="${i.id}"]`, root), base = hint ? hint.textContent : '';
    const pad = () => { if (cur && cur.offsetWidth) i.style.paddingRight = (cur.offsetWidth + 13) + 'px'; };
    const show = () => {
      const u = moneyUnit(i), focused = document.activeElement === i;
      const pos = i.value.length - (i.selectionStart || 0);
      i.value = moneyTidy(i.value, u);
      if (focused) { try { const p = Math.max(0, i.value.length - pos); i.setSelectionRange(p, p); } catch (e) {} }
      const v = moneyParse(i.value, u);
      if (hint && !hint.dataset.own) hint.textContent = i.value ? '= ' + vndFull(v) + ' • ' + usd(v) : base;
      if (onChange) onChange(i, v);
    };
    i.addEventListener('input', show);
    pad(); if (i.value) show();
  });
}
ACTIONS.addOldBank = () => {
  if (!canOldBank()) return toast('Only Admin and Manager can add old banks', 'warn');
  const agents = (S.data.settings.agents || []);
  const today = todayYmd();
  const st = { phone: 'RETURNED' };
  openModal({ title: '📜 Add old bank', size: 'wide', sticky: true, render(m) {
    mount(m.body, html`<div class="banner info" style="margin-top:0">📜 For a bank that was used <b>before the system</b> and still has money owed by the agent. It is saved straight away as <b>Stopped</b> (no approval). Payback, Counter and Reuse work on it as usual. <span class="muted">Admin & Manager only.</span></div>
      <div class="ob-sec"><div class="ob-h">🏦 Bank</div>
        <div class="grid3">${inp('obType', t('bankType'), { req: true, upper: true, ph: 'MTB, SEAB, VCB…', list: 'obTypesDl' })}${inp('obName', t('bankName'), { req: true, upper: true })}${inp('obNum', t('bankNumber'), { req: true, mono: true, mode: 'numeric', ph: '0-9' })}</div>
        <datalist id="obTypesDl">${Array.from(new Set(S.data.banks.map(b => b.bankType))).sort().map(x => html`<option value="${x}"></option>`)}</datalist>
        <div id="obDup" class="hidden"></div></div>
      <div class="ob-sec"><div class="ob-h">🕵️ Agent & dates</div>
        <div class="grid3">${sel('obAgent', t('agent'), [['', '— Choose the agent —']].concat(agents.map(a => [a, a])), '', { req: true })}${inp('obStart', t('startDate'), { type: 'date', max: today, hint: 'Optional — leave blank if unknown' })}${inp('obStop', t('stopDate'), { type: 'date', max: today, value: today, req: true })}</div>
        <div id="obRoster" class="hint hidden"></div></div>
      <div class="ob-sec"><div class="ob-h">💸 Agent's debt</div>
        <div class="grid2">${moneyIn('obDebt', 'Debt still owed (Short Float)', { req: true, hint: 'What the agent still has to pay back' })}${moneyIn('obPaid', 'Already paid back (optional)', { hint: 'Money the agent paid before the system' })}</div>
        <div class="grid2">${inp('obPayCnt', 'Number of paybacks (optional)', { type: 'number', mode: 'numeric', ph: '0' })}${inp('obFirstPay', t('firstPay') + ' (optional)', { type: 'date', max: today })}</div>
        <div class="ed-total hidden" id="obTotal"></div></div>
      <div class="ob-sec"><div class="ob-h">📱 Phone</div>
        ${choiceList('obPhone', [{ v: 'RETURNED', t: '✅ Already returned to the agent', s: 'No counter step is needed' }, { v: 'COUNTER', t: '📥 Not back yet — still with staff', s: 'It will show in Counter → waiting, like a normal stopped bank' }], st.phone)}
        <div class="grid3" style="margin-top:10px">${inp('obModel', t('model'), { upper: true, ph: 'Optional' })}${inp('obColor', t('color'), { upper: true, ph: 'Optional' })}${inp('obImei', t('imei'), { mono: true, ph: 'Optional' })}</div>
        <div id="obImeiBar" class="hidden"></div>
        <div class="hint">Don't remember the phone? Leave these blank — they can stay unknown.</div></div>
      <div class="ob-sec"><div class="ob-h">📝 More (optional)</div>
        <div class="grid2">${inp('obStaff', '👤 ' + t('staffInUse'), { upper: true, list: 'staffNamesDl', ph: 'OP...' })}${sel('obBill', '💵 ' + t('billType'), [['Big Bill', '💎 Big Bill (Default)'], ['Small Bill', '🪙 Small Bill']], 'Big Bill')}</div>${staffDatalist()}
        ${txt('obNote', t('remark'), '', { ph: 'e.g. from the old notebook, page 12' })}</div>`);
    upperOnInput(m.body); digitsOnly($('#obNum', m.body)); digitsOnly($('#obPayCnt', m.body));
    // v4.21: an old bank was once typed with a payback in both boxes and then paid again → counted twice
    const obTotal = () => {
      const a = moneyVal('obDebt', m.body), p = moneyVal('obPaid', m.body), box = $('#obTotal', m.body);
      box.classList.toggle('hidden', !p);
      if (p) mount(box, html`The debt was <b>${vndFull(a + p)}</b> in total: ${vndFull(p)} is already paid, <b>${vndFull(a)}</b> is still owed.${a === p && a ? html`<div class="ed-warn">⚠️ Both boxes have the same amount. If the agent paid everything, put 0 in “Debt still owed”.</div>` : ''}`);
    };
    bindMoney(m.body, obTotal);
    bindChoices(m.body, 'obPhone', (v) => { st.phone = v; });
    imeiWatch(m.body, 'obImei', 'obModel', 'obColor', 'obImeiBar');
    const obCheck = () => {
      const v = val('obNum', m.body), bar = $('#obDup', m.body);
      const hit = v.length >= 4 && bankByTypeNum(val('obType', m.body), v);
      if (hit) { bar.className = 'banner warn'; mount(bar, html`⚠️ ${typeNumOn() ? html`<b>${hit.bankType} ${hit.bankNumber}</b> is already in the system` : 'This number is already in the system'} (${hit.recordId} • ${stLabel(hit.status)}) — open it instead <button type="button" class="chip" data-go="#/bank/${encodeURIComponent(hit.recordId)}">${t('details')}</button>`); }
      else bar.className = 'hidden';
    };
    $('#obNum', m.body).addEventListener('input', obCheck);
    $('#obType', m.body).addEventListener('input', obCheck);   // v4.19: the bank type counts too
    m.body.querySelectorAll('.bt-pick').forEach(c => c.addEventListener('click', () => setTimeout(obCheck, 0)));
    const rosterNote = () => {
      const a = val('obStart', m.body), b = val('obStop', m.body) || today, box = $('#obRoster', m.body);
      if (!a || a > b) { box.classList.add('hidden'); return; }
      const n = (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1;
      box.classList.remove('hidden');
      box.textContent = `📅 The roster will count this bank in ${n} month${n > 1 ? 's' : ''} (${MONTH_EN[Number(a.slice(5, 7)) - 1]} ${a.slice(0, 4)} → ${MONTH_EN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}).`;
    };
    $('#obStart', m.body).addEventListener('change', rosterNote); $('#obStop', m.body).addEventListener('change', rosterNote);
    mount(m.foot, html`<button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="obGo">📜 Save old bank</button>`);
    $('#obGo', m.foot).addEventListener('click', () => {
      clearFormErr(m);
      const data = {
        bankType: val('obType', m.body).toUpperCase(), bankName: val('obName', m.body).toUpperCase(), bankNumber: val('obNum', m.body), agent: val('obAgent', m.body),
        startDate: val('obStart', m.body), stopDate: val('obStop', m.body), shortFloat: moneyVal('obDebt', m.body), amtPaid: moneyVal('obPaid', m.body),
        payCount: Number(val('obPayCnt', m.body) || 0), firstPay: val('obFirstPay', m.body), phoneState: st.phone,
        phoneModel: val('obModel', m.body).toUpperCase(), phoneColor: val('obColor', m.body).toUpperCase(), phoneImei: val('obImei', m.body),
        staffInUse: val('obStaff', m.body), billType: val('obBill', m.body), remark: val('obNote', m.body)
      };
      try {
        requireFields(m.body, [['obType', t('bankType')], ['obName', t('bankName')], ['obNum', t('bankNumber')], ['obAgent', t('agent')], ['obStop', t('stopDate')], ['obDebt', 'Debt still owed']]);
        if (!/^[0-9]+$/.test(data.bankNumber)) throw new Error('Bank number must be digits (0-9)');
        if (data.stopDate > today || (data.startDate && data.startDate > today)) throw new Error('Dates cannot be in the future');
        if (data.startDate && data.startDate > data.stopDate) throw new Error('Start date must be before the stop date');
        const dup = bankByTypeNum(data.bankType, data.bankNumber);
        if (dup) throw new Error(`${typeNumOn() ? dup.bankType + ' ' + dup.bankNumber : 'This bank number'} is already in the system (${dup.recordId}) — open that bank instead`);
      } catch (e) { return showFormErr(m, e.message); }
      const cnt = data.amtPaid > 0 ? Math.max(1, data.payCount) : 0;
      confirmPwd('🔐 Confirm the old bank', (pwd) => api('addOldBank', Object.assign({}, data, { actionPassword: pwd })), {
        parent: m, label: '📜 Save old bank', kind: 'ok',
        summary: confirmSummary([['🏦 ' + t('bankType'), data.bankType], [t('bankName'), data.bankName], [t('bankNumber'), data.bankNumber, true], ['🕵️ ' + t('agent'), data.agent],
          ['📅 Start → Stop', (data.startDate || 'unknown') + ' → ' + data.stopDate], ['💸 Debt still owed', vndFull(data.shortFloat) + ' • ' + usd(data.shortFloat)],
          ['💵 Already paid', data.amtPaid ? vndFull(data.amtPaid) + ' (' + cnt + 'x)' : '—'], ['Σ Debt in total', data.amtPaid ? vndFull(data.shortFloat + data.amtPaid) : ''],
          ['📱 ' + t('phone'), (data.phoneModel || data.phoneImei) ? [data.phoneModel, data.phoneColor].filter(Boolean).join(' ') + (data.phoneImei ? ' • IMEI ' + data.phoneImei : '') : 'Details unknown'],
          ['📦 Phone status', data.phoneState === 'RETURNED' ? '✅ Already returned to the agent' : '📥 Waiting at the counter'],
          ['👤 ' + t('staffInUse'), data.staffInUse ? data.staffInUse.toUpperCase() : '—'], ['💵 ' + t('billType'), data.billType]]),
        note: 'Saved straight away as a Stopped bank (no approval step).'
      });
    });
    // first field gets the cursor — but never steal it if typing has already started in another box
    setTimeout(() => { const f = $('#obType', m.body); if (f && !m.body.contains(document.activeElement)) f.focus(); }, 60);
  } });
};

// ---------------------------------------------------------------------------
// Built-in actions, delegated events, theme / language, service worker, boot
// ---------------------------------------------------------------------------
const API_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
function applyTheme(th) {
  document.documentElement.dataset.theme = th;
  // the status bar / browser bar takes the page colour (v4.5: the status bar no longer covers the app)
  $$('meta[name="theme-color"]').forEach(m => m.setAttribute('content', th === 'dark' ? '#0a0f1c' : '#f3f5fa'));
}
ACTIONS.togglePwd = (b) => { const i = document.getElementById(b.dataset.for); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? '👁️' : '🙈'; } };
ACTIONS.toggleTheme = () => { const th = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; LS.set('theme', th); applyTheme(th); closeAllModals(); render(); };
ACTIONS.saveApi = () => {
  const v = val('apiUrl');
  if (!API_RE.test(v)) return toast(L('Link មិនត្រឹមត្រូវ — ត្រូវជា https://script.google.com/macros/s/…/exec', 'Invalid link — it must be https://script.google.com/macros/s/…/exec'), 'bad');
  S.api = v; LS.set('api', v); render();
};
ACTIONS.resetApi = () => {
  if (window.GO7_V4_API) return toast(L('Link Server ត្រូវបានកំណត់ក្នុង config.js', 'The server link is fixed in config.js'), 'warn');
  S.api = ''; LS.del('api'); render();
};
// v4.5: Log out is instant — the screen changes at once; the server and Push are told in the background
ACTIONS.logout = () => {
  const tok = S.token, pushOn = LS.get('pushOn', false);
  S.token = ''; LS.del('token'); S.data = null; S.dataSig = ''; S.notif = { items: [], unread: 0, lastMs: 0, pendingApprovals: 0, seen: {}, readIds: {} }; LS.del('ntLast');
  if (keepFiles()) phMemClear(); else { phClear(); clearSnap(); }
  resetUiCaches(); idbDel('auth');
  stopPolling(); closeAllModals(); closeMore();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  render();
  toast(L('បានចាកចេញ', 'Logged out'), 'ok');
  (async () => {
    if (pushOn) {
      try {
        const sub = 'serviceWorker' in navigator ? await pushSubscription(false) : null;
        if (sub) { await apiWith(tok, 'pushUnsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe().catch(() => {}); }
      } catch (e) {}
      LS.set('pushOn', false); LS.del('pushReg');
    }
    await apiWith(tok, 'logout', {});
  })();
};
ACTIONS.bootRetry = () => { const a = $('#app'); if (a) { renderBoot(a); loadData(); } };
ACTIONS.genPwd = (b) => {
  const i = document.getElementById(b.dataset.for); if (!i) return;
  const user = i.dataset.user || (document.getElementById('uName') || {}).value || '';
  i.value = genPassword(user); i.type = 'text';
  const eye = document.querySelector(`[data-act="togglePwd"][data-for="${b.dataset.for}"]`); if (eye) eye.textContent = '🙈';
  updateMeter(i); i.focus(); i.select();
};
ACTIONS.copyPwd = async (b) => {
  const i = document.getElementById(b.dataset.for); if (!i || !i.value) return toast(L('មិនទាន់មាន Password', 'No password yet'), 'warn');
  try { await navigator.clipboard.writeText(i.value); toast(L('បានចម្លង — សូមផ្ញើឱ្យម្ចាស់គណនីដោយផ្ទាល់', 'Copied — give it to the account owner privately'), 'ok'); }
  catch (e) { i.type = 'text'; i.select(); toast(L('សូមចម្លងដោយដៃ', 'Please copy it manually'), 'warn'); }
};
ACTIONS.refresh = async (b) => { if (b.classList.contains('spin')) return; b.classList.add('spin'); await Promise.all([loadData(false), pollTick()]); b.classList.remove('spin'); toast(t('synced'), 'ok'); };
ACTIONS.enablePush = () => enablePush();
ACTIONS.disablePush = () => disablePush();
ACTIONS.testPush = async (b) => { busy(b, true); try { const r = await api('pushTest', {}); toast(msg(r.message), 'ok'); } finally { busy(b, false); } };
ACTIONS.moreMenu = () => moreMenu();
ACTIONS.closeMore = () => closeMore();
ACTIONS.viewPhoto = (b) => viewPhoto(b.dataset.url, b.dataset.cap, b);

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act],[data-go]');
  if (!el || el.disabled) return;
  if (el.hasAttribute('data-act')) {
    const fn = ACTIONS[el.getAttribute('data-act')];
    if (!fn) return;
    e.preventDefault();
    try { const r = fn(el, e); if (r && r.catch) r.catch(err => toast(err.message, 'bad')); } catch (err) { console.error(err); toast(err.message, 'bad'); }
    return;
  }
  const to = el.getAttribute('data-go');
  if (to && to.charAt(0) === '#') { e.preventDefault(); closeAllModals(); closeMore(); go(to); }
});
// ---- lively presses (v4.5): a ripple from the finger; the spring itself is CSS ----
const RIPPLE_SEL = '.btn, .chip, .icon-btn, .op, .kpi, .item, .ms-it, .bn, .nav-a, .seg button, .pr-tab';
const REDUCE_MOTION = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
document.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || REDUCE_MOTION.matches) return;
  const el = e.target.closest && e.target.closest(RIPPLE_SEL);
  if (!el || el.disabled || el.classList.contains('chip-static') || el.closest('.gal, .toast')) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  let w = null;
  for (const c of el.children) if (c.classList.contains('rip-wrap')) { w = c; break; }
  if (!w) { w = document.createElement('span'); w.className = 'rip-wrap'; w.setAttribute('aria-hidden', 'true'); el.insertBefore(w, el.firstChild); }
  const d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement('span');
  s.className = 'rip';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  w.appendChild(s);
  setTimeout(() => { s.remove(); if (w.isConnected && !w.children.length) w.remove(); }, 620);
}, { passive: true });
document.addEventListener('touchstart', () => {}, { passive: true });   // lets iPhone show the pressed state

// ---------------------------------------------------------------------------
// v4.12: swipe ← → between pages on a phone. The page follows the finger, a label at
// the edge says where it goes, and the next page slides in from that side.
//   • order = the menu order (Home, Banks, Approvals, Counter, Stock, … Settings)
//   • Settings: moves between its sub-pages • a bank page: swipe → = back
//   • not on text boxes, rows / tables that scroll sideways, charts, dialogs, or when zoomed in
// ---------------------------------------------------------------------------
const SW = { on: false, lock: '' };
function swipeOk(e) {
  if (window.innerWidth > 960 || !e.touches || e.touches.length !== 1) return false;
  if (!S.data || !S.token || $('#moreSheet') || modalStack.length || $('.gal')) return false;
  const vv = window.visualViewport; if (vv && vv.scale > 1.02) return false;
  const tg = e.target;
  if (!tg || !tg.closest || !tg.closest('#view')) return false;
  if (tg.closest('input, textarea, select, [contenteditable="true"], .no-swipe, .viz-plot, .rng, .perm-bar')) return false;
  for (let n = tg; n && n.id !== 'view'; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) { const ox = getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'scroll') return false; }
  }
  // Safari tab (not the Home Screen app): the screen edges are Safari's own back / forward swipe
  const x = e.touches[0].clientX;
  if (!isStandalone() && (x < 24 || x > window.innerWidth - 24)) return false;
  return true;
}
function swHint() {
  let h = document.getElementById('swHint');
  if (!h) { h = document.createElement('div'); h.id = 'swHint'; h.setAttribute('aria-hidden', 'true'); document.body.appendChild(h); }
  return h;
}
function swDraw() {
  const v = SW.view; if (!v) return;
  const target = SW.dx < 0 ? SW.tg.next : SW.tg.prev;
  const x = target ? SW.dx : SW.dx / 4;   // nothing on that side → it resists
  v.style.transform = `translate3d(${Math.round(x)}px,0,0)`;
  v.style.opacity = String(1 - Math.min(0.3, Math.abs(x) / SW.w * 0.45));
  const h = swHint(), side = SW.dx < 0 ? 'r' : 'l', p = target ? Math.min(1, Math.abs(SW.dx) / (SW.w * 0.26)) : 0;
  if (target && h.dataset.k !== side + target.label) { h.dataset.k = side + target.label; h.innerHTML = rv(side === 'r' ? html`<span class="sh-l">${target.label}</span><span class="sh-ic">${target.ic}</span><span class="sh-ar">›</span>` : html`<span class="sh-ar">‹</span><span class="sh-ic">${target.ic}</span><span class="sh-l">${target.label}</span>`); }
  h.className = side + (p >= 1 ? ' ready' : '');
  h.style.opacity = String(p);
  h.style.transform = `translateY(-50%) translateX(${(side === 'r' ? 1 : -1) * (1 - p) * 36}px) scale(${0.9 + 0.1 * p})`;
}
function swEnd(cancel) {
  if (!SW.on) return;
  SW.on = false;
  if (SW.lock !== 'x') return;
  SW.lock = '';
  const v = SW.view, w = SW.w, dx = SW.dx, target = dx < 0 ? SW.tg.next : SW.tg.prev;
  const fast = Math.abs(dx) > 48 && Math.abs(dx) / Math.max(1, Date.now() - SW.t) > 0.45;
  const goNow = !cancel && target && (Math.abs(dx) > w * 0.26 || fast);
  const h = document.getElementById('swHint');
  if (h) { h.style.transition = 'opacity .22s, transform .22s'; h.style.opacity = '0'; setTimeout(() => { if (h.isConnected) { h.style.transition = ''; h.className = ''; } }, 240); }
  if (!v || !v.isConnected) return;
  if (!goNow) {   // spring back
    v.style.transition = 'transform .34s cubic-bezier(.2, .9, .3, 1.12), opacity .25s ease';
    v.style.transform = ''; v.style.opacity = '';
    setTimeout(() => { if (v.isConnected) { v.style.transition = ''; v.style.willChange = ''; } }, 380);
    return;
  }
  const dir = dx < 0 ? 1 : -1;
  v.style.transition = 'transform .16s cubic-bezier(.4, 0, 1, 1), opacity .16s ease';
  v.style.transform = `translate3d(${Math.round(-dir * w * 0.6)}px,0,0)`; v.style.opacity = '0';
  setTimeout(() => {
    NAV_DIR = dir;
    closeAllModals();
    if (target.back) ACTIONS.back(); else go(target.hash);
    // history.back() may not change the page (e.g. opened from a link) — never leave it hidden
    setTimeout(() => { NAV_DIR = null; if (v.isConnected) { v.style.transition = ''; v.style.transform = ''; v.style.opacity = ''; v.style.willChange = ''; } }, 400);
  }, 140);
}
document.addEventListener('touchstart', (e) => {
  SW.on = false; SW.lock = '';
  if (!swipeOk(e)) return;
  const p = e.touches[0];
  Object.assign(SW, { on: true, x: p.clientX, y: p.clientY, t: Date.now(), dx: 0, view: $('#view'), w: window.innerWidth });
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!SW.on) return;
  if (e.touches.length !== 1) { swEnd(true); return; }
  const p = e.touches[0], dx = p.clientX - SW.x, dy = p.clientY - SW.y;
  if (!SW.lock) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.4) {
      SW.lock = 'x'; SW.tg = swipeTargets(); SW.x = p.clientX - (dx > 0 ? 10 : -10); SW.t = Date.now();
      if (SW.view) { SW.view.style.transition = 'none'; SW.view.style.willChange = 'transform, opacity'; }
    } else { SW.on = false; return; }   // an up / down scroll: leave it alone
  }
  if (e.cancelable) e.preventDefault();
  SW.dx = p.clientX - SW.x;
  swDraw();
}, { passive: false });
document.addEventListener('touchend', () => swEnd(false), { passive: true });
document.addEventListener('touchcancel', () => swEnd(true), { passive: true });
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.bottomnav .bn[data-go]'); if (b) NAV_POP = b.getAttribute('data-go'); }, true);

// keyboard access for non-button rows (e.g. table rows)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const el = e.target.closest && e.target.closest('tr[data-go], tr[data-act], .nt[data-act]');
  if (!el || e.target.closest('input, button, select, textarea')) return;
  if (el.hasAttribute('data-act')) el.click(); else go(el.getAttribute('data-go'));
});

// ---------------------------------------------------------------------------
// iPhone Home Screen app (v4.5): newer iOS versions can draw the status bar (and its
// frosted blur) on top of the page while reporting a 0 safe-area, so the top bar is
// cut off and cannot be tapped. index.html now asks for a normal (non-overlapping)
// status bar; when iOS still lays the page under it (e.g. an icon added before
// v4.5), push the top of the app down ourselves.
// ---------------------------------------------------------------------------
function isIosDevice() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function isStandalone() { try { return navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } }
function safeTopEnv() {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
  document.body.appendChild(p);
  const v = parseFloat(getComputedStyle(p).paddingTop) || 0;
  p.remove();
  return v;
}
// v4.6: status bar height of each iPhone (portrait screen width x height in points → height).
// Used only when iOS lays the page under the status bar but reports 0 for the safe area.
const IOS_STATUS_BAR = {
  '320x568': 20, '375x667': 20, '414x736': 20,            // Home button iPhones (SE, 6–8, 8 Plus)
  '375x812': 50, '414x896': 48,                            // X / XS / 11 Pro / 12–13 mini • XR / 11 / XS Max / 11 Pro Max
  '390x844': 47, '428x926': 47,                            // 12–14, 16e • 12–13 Pro Max, 14 Plus
  '393x852': 59, '430x932': 59,                            // 14 Pro – 16 • 14 Pro Max – 16 Plus (Dynamic Island)
  '402x874': 62, '440x956': 62, '420x912': 68              // 16 Pro / 17 / 17 Pro • 16–17 Pro Max • Air
};
// v4.11.1: guessing "is the page under the status bar?" from the window size still left a big empty
// space above the top bar on an iPhone with Page Zoom (iOS already starts a Home Screen app below the
// status bar there). So by default the app follows iOS (safe area from CSS) and adds nothing itself.
// Settings → This device → "Top bar" can move it: 'up' = no space at all, 'down' = below the clock
// (for an old Home Screen icon where the top bar sits under the clock).
function iosTopMode() { const m = LS.get('iosTop', 'auto'); return m === 'up' || m === 'down' ? m : 'auto'; }
function fixIosTop() {
  const root = document.documentElement;
  const off = () => { root.classList.remove('ios-under'); root.style.removeProperty('--safe-t'); };
  if (!isIosDevice() || !isStandalone()) return off();
  const mode = iosTopMode();
  if (mode === 'auto') return off();                        // iOS decides (status bar style "default")
  const iw = window.innerWidth, ih = window.innerHeight;
  const sw = Math.min(screen.width, screen.height), sh = Math.max(screen.width, screen.height);
  if (!iw || !ih || !sw || ih < iw) return off();           // landscape: iPhone hides the status bar
  if (mode === 'up') { root.classList.remove('ios-under'); root.style.setProperty('--safe-t', '0px'); return; }
  const zoom = iw / sw;                                     // page pixels per screen point (Page Zoom 75 % → 1.33)
  const bar = IOS_STATUS_BAR[sw + 'x' + sh] || (sh >= 812 ? 59 : 20);
  root.classList.add('ios-under');
  root.style.setProperty('--safe-t', Math.round((bar + 4) * zoom) + 'px');   // just below the clock and battery
}
ACTIONS.iosTop = (el) => {
  const m = el.dataset.m === 'up' || el.dataset.m === 'down' ? el.dataset.m : 'auto';
  LS.set('iosTop', m); fixIosTop(); render({ soft: true });
  toast(m === 'up' ? L('Top bar ឡើងលើ', 'Top bar moved up') : m === 'down' ? L('Top bar ចុះក្រោមម៉ោង', 'Top bar moved below the clock') : L('Top bar: ស្វ័យប្រវត្តិ', 'Top bar: automatic'), 'ok');
};
window.addEventListener('resize', () => { clearTimeout(fixIosTop.t); fixIosTop.t = setTimeout(fixIosTop, 120); });
window.addEventListener('orientationchange', () => setTimeout(fixIosTop, 300));

// ---------------------------------------------------------------------------
// v4.11: "New version" pop-up with an ⟳ Update button.
// Looks at sw.js on the site (it carries the version) 8 s after opening, every 10 min
// while the app is open, and each time the app comes back to the screen.
// ---------------------------------------------------------------------------
const UPD = { v: '', last: 0, snooze: 0, busy: false, timer: null };
function verParts(v) { return String(v || '').split('.').map(x => parseInt(x, 10) || 0); }
async function checkUpdate(manual) {
  if (!manual && (Date.now() - UPD.last < 60000 || document.visibilityState !== 'visible')) return '';
  UPD.last = Date.now();
  let v = '';
  try {
    const r = await fetch('sw.js?check=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return 'error';
    const m = (await r.text()).match(/const V = '([\d.]+)'/);
    v = m ? m[1] : '';
  } catch (e) { return 'offline'; }
  if (!v) return 'error';
  if (v === APP_VERSION) { UPD.v = ''; showUpdate(); return 'same'; }
  UPD.v = v;
  showUpdate(manual);
  return 'new';
}
function updText() {
  const a = verParts(UPD.v), b = verParts(APP_VERSION);
  let newer = false; for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) { newer = a[i] > b[i]; break; } }
  return newer ? L('មាន Version ថ្មី v' + UPD.v, 'New version v' + UPD.v + ' is ready') : L('App បានប្តូរទៅ v' + UPD.v, 'The app changed to v' + UPD.v);
}
// the pop-up + a small ⟳ Update button in the top bar (stays after "Later")
function showUpdate(force) {
  $$('.upd-pill').forEach(x => x.classList.toggle('hidden', !UPD.v));
  const bar = $('#updBar');
  if (!UPD.v) { if (bar) bar.remove(); return; }
  if (!force && Date.now() < UPD.snooze) return;
  const el = bar || document.createElement('div');
  el.id = 'updBar'; el.className = 'upd-bar'; el.setAttribute('role', 'status');
  el.innerHTML = rv(html`<div class="ub-ic" aria-hidden="true">✨</div>
    <div class="ub-t"><b>${updText()}</b><span>${L('ចុច Update — ប្រហែល 3 វិនាទី • មិនចាំបាច់ Login ម្តងទៀត', 'Tap Update — about 3 seconds • you stay logged in')}</span></div>
    <div class="ub-a"><button type="button" class="btn sm ub-go" data-act="doUpdate">⬆️ Update</button><button type="button" class="btn sm ghost" data-act="updLater">${L('ពេលក្រោយ', 'Later')}</button></div>`);
  if (!bar) document.body.appendChild(el);
}
ACTIONS.updLater = () => { UPD.snooze = Date.now() + 30 * 60000; const b = $('#updBar'); if (b) { b.classList.add('out'); setTimeout(() => b.remove(), 250); } };
ACTIONS.doUpdate = async (b) => {
  if (UPD.busy) return;
  if (modalStack.length) return toast(L('សូមបញ្ចប់ ឬបិទទម្រង់ដែលកំពុងបើកសិន រួចចុច Update', 'Finish or close the open form first, then tap Update'), 'warn');
  UPD.busy = true;
  $$('[data-act="doUpdate"]').forEach(x => { x.disabled = true; x.textContent = '⏳ ' + L('កំពុង Update…', 'Updating…'); });
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await Promise.race([reg.update().catch(() => {}), new Promise(r => setTimeout(r, 6000))]);
        const w = reg.installing || reg.waiting;
        if (w) await new Promise(res => {
          const tm = setTimeout(res, 8000), done = () => { clearTimeout(tm); res(); };
          navigator.serviceWorker.addEventListener('controllerchange', done, { once: true });
          w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') done(); });
          try { w.postMessage({ type: 'skipWaiting' }); } catch (e) {}
        });
      }
    }
    // keep only the files of the new version, so the reload cannot show the old app again
    if (window.caches && UPD.v) {
      const keep = 'go7-v4-' + UPD.v, ks = await caches.keys();
      const hasNew = ks.indexOf(keep) >= 0;
      await Promise.all(ks.filter(k => k.indexOf('go7-v4-') === 0 && (!hasNew || k !== keep)).map(k => caches.delete(k)));
    }
  } catch (e) {}
  location.reload();
};
ACTIONS.checkUpdate = async (b) => {
  busy(b, true);
  let r = '';
  try { r = await checkUpdate(true); } finally { busy(b, false); }
  if (r === 'same') toast(L('អ្នកមាន Version ចុងក្រោយហើយ ✓ (v' + APP_VERSION + ')', 'You have the latest version ✓ (v' + APP_VERSION + ')'), 'ok');
  else if (r === 'offline' || r === 'error') toast(L('មិនអាចពិនិត្យបានទេ — សូមពិនិត្យអ៊ីនធឺណិត', 'Could not check — please check the internet'), 'bad');
};
function startUpdateChecks() {
  setTimeout(() => checkUpdate(false), 8000);
  clearInterval(UPD.timer); UPD.timer = setInterval(() => checkUpdate(false), 10 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(false); });
  // a new service worker took over (new files are ready): offer the reload at once
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !UPD.busy) { UPD.last = 0; checkUpdate(false); } });
  }
}

// ---- boot ----
(function boot() {
  fixIosTop();
  askPersist();
  let th = LS.get('theme', '');
  if (!th) th = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(th);
  document.documentElement.lang = LANG;
  if (S.api && !API_RE.test(S.api)) { S.api = ''; LS.del('api'); }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  render();
  if (S.token && !(S.profile && S.profile.mustChange)) startPolling();
  startUpdateChecks();
})();

})();
