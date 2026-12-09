// Webhook bot Telegram untuk Dompetku. Env: TELEGRAM_BOT_TOKEN, TG_WEBHOOK_SECRET, SUPABASE_URL, SUPABASE_SERVICE_KEY
const E=process.env;
const db=(p,o={})=>fetch(E.SUPABASE_URL+'/rest/v1/'+p,{...o,headers:{apikey:E.SUPABASE_SERVICE_KEY,...(E.SUPABASE_SERVICE_KEY.startsWith('sb_')?{}:{Authorization:'Bearer '+E.SUPABASE_SERVICE_KEY}),'Content-Type':'application/json',...o.headers}}).then(r=>r.text()).then(t=>{try{return JSON.parse(t)}catch(e){return null}});
const send=(chat_id,text)=>fetch(`https://api.telegram.org/bot${E.TELEGRAM_BOT_TOKEN}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id,text})});
const fmt=n=>(n<0?'-':'')+'Rp'+Math.abs(Math.round(n)).toLocaleString('id-ID');
const today=()=>new Date(Date.now()+7*36e5).toISOString().slice(0,10);
const CAT=[['Makanan','makan minum kopi cilok bakso nasi sate jajan snack warung resto mie ayam roti es teh bubur seblak gorengan sarapan'],['Transportasi','bensin ojek grab gojek parkir tol bus krl kereta angkot taksi'],['Belanja','belanja baju sepatu tokopedia shopee indomaret alfamart supermarket'],['Tagihan','listrik pulsa internet wifi pln pdam cicilan kos sewa token'],['Hiburan','nonton bioskop game netflix spotify karaoke'],['Kesehatan','obat dokter apotek vitamin klinik'],['Pendidikan','buku kursus sekolah spp kuliah']];
const catOf=w=>{for(const[c,k]of CAT)if(k.split(' ').some(x=>w.includes(x)))return c;return'Lainnya'};
const NUM=/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(k|rb|ribu|jt|juta)?(?![a-z0-9])/i;
function parseAmt(t){const m=t.match(NUM);if(!m)return null;let n=/^\d{1,3}(\.\d{3})+$/.test(m[1])?+m[1].replace(/\./g,''):+m[1].replace(',','.');const u=(m[2]||'').toLowerCase();if(['k','rb','ribu'].includes(u))n*=1e3;else if(['jt','juta'].includes(u))n*=1e6;return{a:Math.round(n),raw:m[0]}}
const words=t=>t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const fw=(t,ws)=>{t=t.toLowerCase();const W=words(t);return ws.filter(w=>t.includes(w.n.toLowerCase())).sort((a,b)=>b.n.length-a.n.length)[0]||ws.find(w=>words(w.n).some(p=>p.length>2&&W.includes(p)))};
const bal=(S,id)=>{let b=S.w.find(x=>x.id===id).b||0;S.t.forEach(t=>{if(t.w===id)b+=t.ty==='in'?t.a:-(t.a+(t.f||0));if(t.ty==='tf'&&t.to===id)b+=t.a});return b};
const HELP=`Contoh pesan:\n• 30k beli cilok pakai gopay\n• 25rb bensin (dompet pertama dipakai bila tidak disebut)\n• gaji 8jt ke bca\n• transfer 500rb dari bca ke gopay admin 2500\n\nPerintah: saldo, laporan, undo (batalkan catatan terakhir dari bot), /link KODE`;
async function handle(chat,text){const say=t=>send(chat,t);const miss=['SUPABASE_URL','SUPABASE_SERVICE_KEY'].filter(k=>!E[k]);if(miss.length)return say('Variabel belum diisi di hosting: '+miss.join(', ')+'. Isi lalu Redeploy.');let m=text.match(/^\/link\s+(\w+)/i);
 if(m){const code=m[1].toUpperCase(),r=await db(`tg_codes?code=eq.${code}&select=user_id,created_at`),c=Array.isArray(r)&&r[0];if(!Array.isArray(r))return say('Gagal membaca database: '+((r&&(r.message||r.hint||r.code))||'tidak ada respons')+'\nPeriksa SUPABASE_URL dan SUPABASE_SERVICE_KEY di pengaturan hosting.');
  if(!c||Date.now()-new Date(c.created_at)>6e5)return say('Kode salah atau kedaluwarsa. Buat kode baru di website (tab Akun → Hubungkan Telegram).');
  await db('tg_links?on_conflict=chat_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({chat_id:chat,user_id:c.user_id})});
  await db(`tg_codes?code=eq.${code}`,{method:'DELETE'});return say('✅ Terhubung! Coba kirim: 30k beli cilok pakai gopay\n\n'+HELP)}
 if(/^\/(start|help|bantuan)/i.test(text))return say('Halo! Saya bot Dompetku.\n\n'+HELP);
 const l=await db(`tg_links?chat_id=eq.${chat}&select=user_id`),uid=l&&l[0]&&l[0].user_id;
 if(!uid)return say('Chat ini belum terhubung. Buka website → tab Akun → Hubungkan Telegram, lalu kirim /link KODE ke sini.');
 const row=await db(`finance_data?user_id=eq.${uid}&select=data`),S=(row&&row[0]&&row[0].data)||{w:[],t:[],bud:{}};
 if(!S.w.length)return say('Belum ada dompet. Buka website, buat dompet, lalu sinkron.');
 const save=async()=>{S.ts=Date.now();const r=await db('finance_data?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({user_id:uid,data:S,updated_at:new Date().toISOString()})});return r&&r.code?say('Gagal menyimpan: '+(r.message||r.code)):0};
 const low=text.toLowerCase().trim();
 if(/^saldo/.test(low))return say(S.w.map(w=>`${w.i||''} ${w.n}: ${fmt(bal(S,w.id))}`).join('\n')+`\n\nTotal: ${fmt(S.w.reduce((s,w)=>s+bal(S,w.id),0))}`);
 if(/^(laporan|ringkasan|bulan ini)/.test(low)){const ym=today().slice(0,7);let i=0,o=0;const c={};S.t.forEach(t=>{if(!t.d.startsWith(ym))return;if(t.ty==='in')i+=t.a;else{const x=t.ty==='out'?t.a:(t.f||0);o+=x;if(x){const k=t.ty==='out'?t.c:'Biaya Admin';c[k]=(c[k]||0)+x}}});
  return say(`📊 ${ym}\nMasuk: ${fmt(i)}\nKeluar: ${fmt(o)}\nSelisih: ${fmt(i-o)}\n\n`+(Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>`${k}: ${fmt(v)}`).join('\n')||'Belum ada pengeluaran'))}
 if(/^(undo|batal)/.test(low)){const last=[...S.t].filter(t=>String(t.id).startsWith('tg')).sort((a,b)=>b.u-a.u)[0];if(!last)return say('Tidak ada catatan dari bot untuk dibatalkan.');
  S.t=S.t.filter(t=>t!==last);(S.del=S.del||{})[last.id]=Date.now();await save();return say(`↩️ Dibatalkan: ${last.n||last.c} ${fmt(last.a)}`)}
 const am=parseAmt(text);if(!am||!am.a)return say('Saya tidak menemukan jumlah uang.\n\n'+HELP);
 const rest=text.replace(am.raw,' '),N=Date.now(),base={id:'tg'+N,a:am.a,d:today(),u:N};let r;
 if(/^(tf|transfer|pindah)/.test(low)){const t=rest.match(/dari\s+(.+?)\s+ke\s+(.+?)(?:\s+admin.*)?$/i),src=t&&fw(t[1],S.w),dst=t&&fw(t[2],S.w);
  if(!src||!dst||src===dst)return say('Format: transfer 500rb dari bca ke gopay admin 2500\nDompet: '+S.w.map(w=>w.n).join(', '));
  const f=(rest.match(/admin\s*(\S+)/i)&&parseAmt(rest.match(/admin\s*(\S+)/i)[1])||{a:0}).a;
  r={...base,ty:'tf',w:src.id,to:dst.id,f,c:'Transfer',n:'Transfer'};S.t.push(r);await save();
  return say(`🔁 ${fmt(r.a)}${f?` (admin ${fmt(f)})`:''}\n${src.n} → ${dst.n}\nSaldo ${src.n}: ${fmt(bal(S,src.id))}\nSaldo ${dst.n}: ${fmt(bal(S,dst.id))}`)}
 const inc=/^(gaji|masuk|terima|dapat|bonus|pemasukan|income|\+)/.test(low),wl=fw(rest,S.w),def=!wl,w=wl||S.w[0],W=words(rest);
 const skip=new Set(['pakai','pake','dari','ke','dompet','via','dengan','di','untuk',...words(w.n)]);
 const desc=rest.trim().split(/\s+/).filter(x=>!skip.has(x.toLowerCase())&&x!=='+').join(' ');
 const c=inc?(W.includes('gaji')?'Gaji':W.includes('bonus')?'Bonus':W.some(x=>['usaha','jual','omzet'].includes(x))?'Usaha':W.some(x=>['hadiah','kado'].includes(x))?'Hadiah':'Lainnya'):catOf(W);
 r={...base,ty:inc?'in':'out',w:w.id,c,n:desc.charAt(0).toUpperCase()+desc.slice(1)};S.t.push(r);await save();
 return say(`✅ ${c} ${inc?'+':'−'}${fmt(r.a)}\n${r.n?r.n+' · ':''}${w.n}\nSaldo ${w.n}: ${fmt(bal(S,w.id))}${def?`\n(Dompet tidak disebut, memakai "${w.n}")`:''}`)}
module.exports=async(req,res)=>{if(req.method!=='POST')return res.status(200).send('ok');
 if(req.headers['x-telegram-bot-api-secret-token']!==E.TG_WEBHOOK_SECRET)return res.status(401).send('unauthorized');
 try{const b=typeof req.body==='string'?JSON.parse(req.body):req.body,m=b&&b.message;if(m&&m.text)await handle(m.chat.id,m.text.trim())}catch(e){console.error(e)}
 res.status(200).send('ok')};
