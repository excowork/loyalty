// Excowork Loyalty - backend. PIN tim disimpan di Script Properties: STAFF_PIN
const MAX = 5;

function doPost(e) {
  const lock = LockService.getScriptLock();
  let out;
  try {
    const d = JSON.parse(e.postData.contents);
    lock.waitLock(10000);
    out = handle(d);
    out.success = true;
  } catch (err) {
    out = { success: false, message: err.message };
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet(name) {
  const s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!s) throw new Error('Sheet tidak ditemukan: ' + name);
  return s;
}

function normalize(phone) {
  let n = String(phone || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  if (!/^62\d{8,13}$/.test(n)) throw new Error('Nomor HP tidak valid.');
  return n;
}

function find(phone) {
  const rows = sheet('Customers').getDataRange().getDisplayValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][2] && rows[i][2].replace(/\D/g, '') === phone) {
      return { row: i + 1, id: rows[i][0], name: rows[i][1], stamps: Number(rows[i][4]) || 0 };
    }
  }
  return null;
}

function checkPin(pin) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('fails')) || 0;
  if (fails >= 5) throw new Error('Terlalu banyak PIN salah. Coba lagi 15 menit.');
  const real = PropertiesService.getScriptProperties().getProperty('STAFF_PIN');
  if (!real || pin !== real) {
    cache.put('fails', String(fails + 1), 900);
    throw new Error('PIN salah.');
  }
}

function handle(d) {
  const phone = normalize(d.phone);
  let c = find(phone);
  const isStaff = ['lookup', 'stamp', 'redeem'].indexOf(d.action) > -1;
  if (isStaff) checkPin(d.pin);

  if (d.action === 'register') {
    if (c) throw new Error('Nomor ini sudah terdaftar. Buka tab "Cek kartu".');
    const name = String(d.name || '').trim();
    if (name.length < 2 || name.length > 60) throw new Error('Nama harus 2-60 karakter.');
    const s = sheet('Customers');
    const max = s.getDataRange().getDisplayValues().reduce((m, r) => {
      const x = r[0].match(/^EXC-(\d+)$/);
      return x ? Math.max(m, Number(x[1])) : m;
    }, 0);
    const id = 'EXC-' + String(max + 1).padStart(4, '0');
    s.appendRow([id, "'" + name, "'+" + phone, 'ACTIVE', 0, new Date()]);
    return { id: id, name: name.split(' ')[0], stamps: 0 };
  }

  if (!c) throw new Error('Nomor ini belum terdaftar.');

  if (d.action === 'stamp' || d.action === 'redeem') {
    const staff = String(d.staff || '').trim();
    if (!staff) throw new Error('Isi nama petugas.');
    const redeem = d.action === 'redeem';
    if (redeem && c.stamps < MAX) throw new Error('Stamp belum cukup.');
    c.stamps = redeem ? c.stamps - MAX : c.stamps + 1;
    sheet('Customers').getRange(c.row, 5).setValue(c.stamps);
    const id = Utilities.getUuid().slice(0, 8);
    sheet('Transaction').appendRow([id, c.id, redeem ? 'REDEEM' : 'STAMP', redeem ? -MAX : 1, "'" + staff, new Date()]);
    if (redeem) sheet('Reward').appendRow([id, c.id, 'CLAIMED', new Date(), "'" + staff]);
  } else if (d.action !== 'check' && d.action !== 'lookup') {
    throw new Error('Permintaan tidak dikenali.');
  }

  return { id: c.id, name: isStaff ? c.name : c.name.split(' ')[0], stamps: c.stamps };
}
