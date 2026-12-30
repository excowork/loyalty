const API_URL = 'https://script.google.com/macros/s/AKfycbycg0n7ShmLy87o1mcRrrMJRq1nGv9FKTqXnVGAdSUgcbFlfmiqKXS_03hVoDFJXjhm8Q/exec';
const $ = id => document.getElementById(id);

async function api(data) {
  const res = await fetch(API_URL, { method: 'POST', body: JSON.stringify(data) });
  const out = await res.json();
  if (!out.success) throw new Error(out.message);
  return out;
}

function showCard(c) {
  $('card').hidden = false;
  $('who').textContent = c.name + ' (' + c.id + ')';
  $('stamps').replaceChildren(...[1, 2, 3, 4, 5].map(i => {
    const s = document.createElement('span');
    s.textContent = i <= c.stamps ? '✓' : i;
    if (i <= c.stamps) s.className = 'filled';
    return s;
  }));
    $('note').textContent = c.stamps >= 5
    ? 'Selamat, kamu dapat gratis Public Reguler 1x! Tunjukkan layar ini ke admin.'
    : (5 - c.stamps) + ' stamp lagi untuk gratis Public Reguler 1x.';
}

async function run(button, task) {
  $('msg').textContent = 'Memproses...';
  button.disabled = true;
  try { await task(); }
  catch (e) { $('msg').textContent = e instanceof TypeError ? 'Gagal terhubung. Coba lagi.' : e.message; }
  button.disabled = false;
}
