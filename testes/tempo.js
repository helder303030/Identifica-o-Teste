const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 5'], serviceWorkers:'block', geolocation: { latitude: 38.7369, longitude: -9.1427 }, permissions: ['geolocation'] }); const p = await ctx.newPage();
 await p.clock.setFixedTime(new Date('2026-12-07T22:30:00'));
 const erros=[]; p.on('pageerror', e => erros.push(e.message)); await require('./sessao.js')(p);
 const pedidos = [];
 await p.route('https://api.open-meteo.com/**', r => { pedidos.push(r.request().url()); const u = new URL(r.request().url()); const chuva = u.searchParams.get('latitude') === '38.76';
   const H = { time: [], temperature_2m: [], weather_code: [], precipitation_probability: [], is_day: [] }; for (let i = 0; i < 48; i++) { const d = new Date(2026, 11, 7, i); H.time.push(`2026-12-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:00`); H.temperature_2m.push(10 + (i % 8)); H.weather_code.push(chuva ? [61, 63, 3, 2][i % 4] : [0, 1, 2][i % 3]); H.precipitation_probability.push(chuva ? 70 : 5); H.is_day.push(d.getHours() >= 8 && d.getHours() < 18 ? 1 : 0); }
   r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current: { time: '2026-12-07T22:30', temperature_2m: chuva ? 12.4 : 15.1, weather_code: chuva ? 63 : 0, is_day: 0, wind_speed_10m: 18, precipitation: 1 }, hourly: H,
     daily: { time: ['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'], weather_code: [63, 3, 0, 80, 95], temperature_2m_max: [15,16,17,14,13], temperature_2m_min: [8,9,10,7,6], precipitation_probability_max: [80, 20, 0, 60, 90] } }) }); });
 await p.route('https://geocoding-api.open-meteo.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ results: [{ name: 'Amadora', latitude: 38.7538, longitude: -9.2308, admin1: 'Lisboa', country: 'Portugal', country_code: 'PT' }] }) }));
 await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok','1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); localStorage.removeItem('sip_aspeto_regra');
   localStorage.setItem('sip_escala_v1', JSON.stringify({ tipo: '8h', nomes: 'letras', ref: '2026-12-07', meu: 1, grupos: [{pos:1},{pos:5},{pos:7},{pos:9},{pos:3}], trocas: {} })); });
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1000);
 const o = await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m=>m.classList.remove('open')); fecharAvisoCentral();
   const dorme = ms => new Promise(r => setTimeout(r, ms)); const o = {};
   o.regra = aspetoRegra(); o.novo = document.documentElement.classList.contains('aspeto-novo'); o.selAspetoDisabled = document.getElementById('selAspeto').disabled;
   abrirAba('inicio'); await renderizarInicio(); await dorme(200); o.semTempo = document.querySelector('.h-ceu').innerText.replace(/\s+/g,' ');
   abrirTempo(); await dorme(100); tempoMudarTrab(); document.getElementById('tempoPesq').value = 'amadora'; await tempoProcurar(); o.res = document.getElementById('tempoRes').innerText.replace(/\s+/g,' '); tempoEscolherTrab(0); await dorme(600);
   o.modal = document.getElementById('tempoCorpo').innerText.replace(/\s+/g,' ').slice(0, 260);
   return o; });
 console.log(o); await p.waitForTimeout(300); await p.screenshot({ path: require('path').join(__dirname, 'saida', '' + 'v271_tempo.png') });
 await p.evaluate(async () => { tempoAba = 'aqui'; await renderTempo(); }); await p.waitForTimeout(500); console.log('aqui:', await p.evaluate(() => document.getElementById('tempoCorpo').innerText.replace(/\s+/g,' ').slice(0, 120)));
 await p.evaluate(async () => { escFechar('modalTempo'); await renderizarInicio(); window.scrollTo(0,0); }); await p.waitForTimeout(400); console.log('hero:', await p.evaluate(() => document.querySelector('.h-ceu').innerText.replace(/\s+/g,' ')));
 await p.screenshot({ path: require('path').join(__dirname, 'saida', '' + 'v271_inicio.png') }); console.log(pedidos.map(u => u.split('?')[1].slice(0, 40)), erros); await b.close(); })();
