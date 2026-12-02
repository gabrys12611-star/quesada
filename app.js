import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js?v=2';
const $=id=>document.getElementById(id), msg=t=>$('message').textContent=t;
const money=n=>Number(n).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
let db,user,rows=[],view=new Date(); view.setDate(1);
const dateKey=(y,m,d)=>`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const today=()=>{let d=new Date();return dateKey(d.getFullYear(),d.getMonth(),d.getDate())};
function el(tag,text,cls){let n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function button(text,fn,cls){let b=el('button',text,cls);b.type='button';b.onclick=fn;return b}
async function load(){const {data,error}=await db.from('bookings').select('*').order('event_date');if(error){msg(error.message);return}rows=data;render()}
function render(){let y=view.getFullYear(),m=view.getMonth(),prefix=dateKey(y,m,1).slice(0,7),monthRows=rows.filter(r=>r.event_date.startsWith(prefix));$('month').textContent=view.toLocaleDateString('pl-PL',{month:'long',year:'numeric'});let cal=$('calendar');cal.replaceChildren();for(let d of ['Pn','Wt','Śr','Cz','Pt','So','Nd'])cal.append(el('span',d));for(let i=0;i<(view.getDay()+6)%7;i++)cal.append(el('span',''));for(let d=1;d<=new Date(y,m+1,0).getDate();d++){let key=dateKey(y,m,d),r=rows.find(x=>x.event_date===key);cal.append(button(d,()=>edit(r,key),(r?.status||'')+(key<today()?' past':'')))}let stats=$('stats');stats.replaceChildren();let total=monthRows.reduce((s,r)=>s+Number(r.price),0),dep=monthRows.reduce((s,r)=>s+Number(r.deposit),0);for(let [label,value] of [['Rezerwacje',monthRows.length],['Wynagrodzenie',money(total)],['Zaliczki',money(dep)],['Pozostało',money(total-dep)]]){let box=el('div','','metric');box.append(el('span',label),el('strong',value));stats.append(box)}renderList()}
function renderList(){let list=$('list'),q=$('search').value.toLowerCase();list.replaceChildren();let found=rows.filter(r=>[r.client,r.venue,r.event_date].join(' ').toLowerCase().includes(q));if(!found.length)list.append(el('p','Brak rezerwacji.'));for(let r of found){let box=el('article','','booking');box.append(el('strong',`${r.event_date} • ${r.client}`),el('p',`${r.status==='confirmed'?'Potwierdzona':'Wstępna'} | ${r.venue||'Brak miejsca'} | ${r.start_time||'—'} – ${r.end_time||'—'}`),el('p',[r.phone,r.email].filter(Boolean).join(' • ')),el('p',`Kwota: ${money(r.price)} | Zaliczka: ${money(r.deposit)} | Pozostało: ${money(r.price-r.deposit)}`),el('p',r.notes||''),button('Edytuj',()=>edit(r)),button('Usuń',async()=>{if(!confirm('Usunąć rezerwację?'))return;let {error}=await db.from('bookings').delete().eq('id',r.id);if(error)msg(error.message);else await load()}));list.append(box)}}
function edit(r,key=today()){let f=$('bookingForm');f.reset();f.elements.id.value='';f.elements.event_date.value=key;if(r)for(let k of Object.keys(r))if(f.elements.namedItem(k))f.elements.namedItem(k).value=r[k]??'';$('formMessage').textContent='';$('editor').showModal()}
$('bookingForm').onsubmit=async e=>{e.preventDefault();let f=e.currentTarget,b=f.querySelector('button[type=submit]')||f.querySelector('button:not([type])');b.disabled=true;try{let r=Object.fromEntries(new FormData(f)),id=r.id;delete r.id;r.price=Number(r.price);r.deposit=Number(r.deposit);if(r.deposit>r.price)throw Error('Zaliczka nie może przekraczać wynagrodzenia.');for(let k of ['start_time','end_time'])if(!r[k])r[k]=null;r.owner_id=user.id;let {error}=id?await db.from('bookings').update(r).eq('id',id):await db.from('bookings').insert(r);if(error)throw Error(error.code==='23505'?'Ten termin jest już zarezerwowany.':error.message);$('editor').close();await load()}catch(err){$('formMessage').textContent=err.message}finally{b.disabled=false}};
$('close').onclick=()=>$('editor').close();$('add').onclick=()=>edit();$('search').oninput=renderList;$('prev').onclick=()=>{view.setMonth(view.getMonth()-1);render()};$('next').onclick=()=>{view.setMonth(view.getMonth()+1);render()};
async function session(s){user=s?.user;$('login').hidden=!!user;$('app').hidden=!user;rows=[];if(user)await load();else{$('list').replaceChildren();$('calendar').replaceChildren();$('stats').replaceChildren();if($('editor').open)$('editor').close()}}
if (!SUPABASE_KEY.startsWith('sb_publishable_')) {
    msg('Nieprawidłowy klucz API w config.js.');
} else {
    db = createClient(SUPABASE_URL, SUPABASE_KEY);

    function showRecovery() {
        $('login').hidden = false;
        $('app').hidden = true;
        $('loginForm').hidden = true;

        if ($('recoveryForm')) return;

        const form = document.createElement('form');
        form.id = 'recoveryForm';

        const input = document.createElement('input');
        input.type = 'password';
        input.placeholder = 'Wpisz nowe hasło';
        input.autocomplete = 'new-password';
        input.minLength = 12;
        input.required = true;

        const save = document.createElement('button');
        save.type = 'submit';
        save.textContent = 'Zapisz nowe hasło';

        form.append(input, save);
        $('login').append(form);

        msg('Ustaw nowe hasło administratora.');

        form.onsubmit = async e => {
            e.preventDefault();
            save.disabled = true;

            try {
                const {error} = await db.auth.updateUser({
                    password: input.value
                });

                if (error) throw error;

                const result = await db.auth.signOut();
                if (result.error) throw result.error;

                form.remove();
                $('loginForm').hidden = false;
                await session(null);
                msg('Hasło zmienione. Zaloguj się ponownie.');
            } catch (error) {
                msg('Błąd: ' + error.message);
            } finally {
                save.disabled = false;
            }
        };
    }

    let recovering =
        new URLSearchParams(location.hash.slice(1))
            .get('type') === 'recovery';

    db.auth.onAuthStateChange((event, s) => {
        if (event === 'PASSWORD_RECOVERY') {
            recovering = true;
            setTimeout(showRecovery, 0);
        }

        if (event === 'SIGNED_OUT') {
            setTimeout(() => session(null), 0);
        }
    });

    $('loginForm').onsubmit = async e => {
        e.preventDefault();

        const {email, password} =
            Object.fromEntries(new FormData(e.currentTarget));

        msg('Trwa logowanie...');

        try {
            const {data, error} =
                await db.auth.signInWithPassword({
                    email: email.trim(),
                    password
                });

            if (error) throw error;

            msg('');
            e.target.reset();
            await session(data.session);

        } catch (error) {
            if (error.message === 'Invalid login credentials') {
                msg('Nieprawidłowy e-mail lub hasło.');
            } else if (error.message === 'Email not confirmed') {
                msg('Adres e-mail nie został potwierdzony.');
            } else {
                msg('Błąd logowania: ' + error.message);
            }
        }
    };

    $('logout').onclick = async () => {
        const {error} = await db.auth.signOut();

        if (error) {
            msg(error.message);
        } else {
            await session(null);
        }
    };

    const {data, error} = await db.auth.getSession();

    if (error) {
        msg('Błąd sesji: ' + error.message);
    } else if (recovering && data.session) {
        showRecovery();
    } else {
        await session(data.session);
    }
}
// PANEL ZAPYTAN KLIENTOW

const requestsSection = document.createElement('section');

requestsSection.innerHTML = `
<h2>Zapytania klientów
<span id="requestCount"></span></h2>
<button id="refreshRequests">Odśwież zapytania</button>
<div id="requestsList"></div>
`;

$('app').prepend(requestsSection);

async function loadRequests() {
    if (!user || !db) return;

    const list = $('requestsList');
    list.replaceChildren();

    const {data, error} = await db
        .from('booking_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', {ascending: false});

    if (error) {
        list.append(el('p', error.message));
        return;
    }

    $('requestCount').textContent =
        '(' + data.length + ')';

    if (!data.length) {
        list.append(el('p', 'Brak nowych zapytań.'));
        return;
    }

    for (const r of data) {
        const box = el('article', '', 'booking');

        box.append(
            el('strong', r.client),
            el('p', 'Termin: ' + r.event_date),
            el('p', 'Impreza: ' + (r.event_type || '—')),
            el('p', 'Miejsce: ' + (r.venue || '—')),
            el('p', 'Goście: ' + (r.guests || '—')),
            el('p', 'Telefon: ' + (r.phone || '—')),
            el('p', 'E-mail: ' + (r.email || '—')),
            el('p', r.notes || '')
        );

        const price = document.createElement('input');
        price.type = 'number';
        price.min = '0';
        price.step = '0.01';
        price.placeholder = 'Wynagrodzenie PLN';

        const deposit = document.createElement('input');
        deposit.type = 'number';
        deposit.min = '0';
        deposit.step = '0.01';
        deposit.value = '0';

        const accept = button('Akceptuj', async () => {
            if (
                !price.value ||
                !deposit.value ||
                !price.checkValidity() ||
                !deposit.checkValidity() ||
                Number(deposit.value) > Number(price.value)
            ) {
                alert('Sprawdź wynagrodzenie i zaliczkę.');
                return;
            }

            if (!confirm('Potwierdzić rezerwację?')) return;

            accept.disabled = true;
            reject.disabled = true;

            try {
                const {error} = await db.rpc(
                    'accept_booking_request',
                    {
                        p_request_id: r.id,
                        p_price: Number(price.value),
                        p_deposit: Number(deposit.value)
                    }
                );

                if (error) throw error;

                alert('Rezerwacja zaakceptowana!');
                await load();
            } catch (error) {
                alert(error.message);
            } finally {
                accept.disabled = false;
                reject.disabled = false;
            }
        });

        const reject = button('Odrzuć', async () => {
            if (!confirm('Odrzucić zapytanie?')) return;

            accept.disabled = true;
            reject.disabled = true;

            try {
                const {data, error} = await db
                    .from('booking_requests')
                    .update({status: 'rejected'})
                    .eq('id', r.id)
                    .eq('status', 'pending')
                    .select('id');

                if (error) throw error;
                if (!data.length) {
                    throw Error('Zapytanie nie jest już dostępne.');
                }

                await loadRequests();
            } catch (error) {
                alert(error.message);
            } finally {
                accept.disabled = false;
                reject.disabled = false;
            }
        });

        accept.style.background = '#286443';
        accept.style.color = 'white';
        reject.style.background = '#963838';
        reject.style.color = 'white';

        box.append(
            el('p', 'Wynagrodzenie (PLN)'),
            price,
            el('p', 'Zaliczka (PLN)'),
            deposit,
            accept,
            reject
        );

        list.append(box);
    }
}

$('refreshRequests').onclick = loadRequests;

const originalLoad = load;

load = async function () {
    await originalLoad();
    await loadRequests();
};

if (user) await loadRequests();
// QUESADA - Powiadomienia PUSH

const pushButton = document.createElement("button");
pushButton.textContent = "🔔 Włącz powiadomienia";
pushButton.type = "button";
pushButton.disabled = true;

document.querySelector("#app nav").append(pushButton);

window.OneSignalDeferred = window.OneSignalDeferred || [];

window.OneSignalDeferred.push(async function (OneSignal) {
    try {
        await OneSignal.init({
            appId: "86cfc8e0-a453-4c32-a2b8-675f9158c550",
            serviceWorkerPath: "/quesada/push/OneSignalSDKWorker.js",
            serviceWorkerParam: {
                scope: "/quesada/push/"
            },
            notifyButton: {
                enable: false
            },
            autoResubscribe: false
        });

        pushButton.disabled = false;

        pushButton.onclick = async function () {
            if (!user) return;

            try {
                await OneSignal.Notifications.requestPermission();

                if (OneSignal.Notifications.permission) {
                    await OneSignal.User.PushSubscription.optIn();
                    alert("Zgoda udzielona. Sprawdzimy rejestrację urządzenia.");
                } else {
                    alert("Brak zgody na powiadomienia.");
                }
            } catch (error) {
                alert(error.message);
            }
        };
    } catch (error) {
        console.error("OneSignal:", error);
        pushButton.textContent = "Powiadomienia niedostępne";
    }
});
// QUESADA - SYSTEM OPINII KLIENTOW

const reviewsSection = document.createElement('section');

reviewsSection.innerHTML = `
<h2>⭐ Opinie klientów</h2>

<div class="stats">
  <div class="metric">
    <span>Średnia ocen</span>
    <strong id="reviewsAverage">—</strong>
  </div>

  <div class="metric">
    <span>Oczekujące</span>
    <strong id="reviewsPending">0</strong>
  </div>
</div>

<p>
  <a href="opinie.html" style="color:#d9b677">
    Zobacz publiczne opinie
  </a>
</p>

<select id="reviewsFilter">
  <option value="all">Wszystkie opinie</option>
  <option value="pending">Oczekujące</option>
  <option value="approved">Zatwierdzone</option>
  <option value="rejected">Odrzucone</option>
</select>

<button id="refreshReviews" type="button">
  Odśwież opinie
</button>

<p id="reviewsMessage" role="status"></p>

<div id="adminReviewsList"></div>
`;

$('app').append(reviewsSection);

async function loadAdminReviews() {

  if (!user || !db) return;

  const list = $('adminReviewsList');

  list.replaceChildren();

  $('reviewsMessage').textContent =
    'Wczytywanie opinii...';

  const {data, error} = await db
    .from('reviews')
    .select('*')
    .order('created_at', {ascending: false});

  if (error) {
    $('reviewsMessage').textContent = error.message;
    return;
  }

  $('reviewsMessage').textContent = '';

  const approved = data.filter(
    r => r.status === 'approved'
  );

  $('reviewsAverage').textContent =
    approved.length
    ? (approved.reduce(
        (sum, r) => sum + r.rating, 0
      ) / approved.length).toFixed(1) + '/5'
    : '—';

  $('reviewsPending').textContent =
    data.filter(r => r.status === 'pending').length;

  const filter = $('reviewsFilter').value;

  const visible = data.filter(
    r => filter === 'all' || r.status === filter
  );

  if (!visible.length) {
    list.append(el('p', 'Brak opinii.'));
    return;
  }

  for (const r of visible) {

    const card = el('article', '', 'request-card');

    const stars = el('p',
      '★'.repeat(r.rating) +
      '☆'.repeat(5-r.rating)
    );

    stars.style.color = '#d9b677';
    stars.style.fontSize = '25px';

    const statuses = {
      pending: 'Oczekująca',
      approved: 'Opublikowana',
      rejected: 'Odrzucona'
    };

    card.append(
      el('h3', r.name),
      stars,
      el('p', r.comment),
      el('p',
        new Date(r.created_at)
          .toLocaleString('pl-PL')),
      el('p', 'Status: ' + statuses[r.status])
    );

    const reply = document.createElement('textarea');

    reply.placeholder = 'Odpowiedź administratora...';
    reply.value = r.reply || '';
    reply.rows = 3;
    reply.maxLength = 2000;

    async function updateReview(values) {

      const {data, error} = await db
        .from('reviews')
        .update(values)
        .eq('id', r.id)
        .select('id');

      if (error || !data?.length) {
        alert(error?.message || 'Brak uprawnień.');
        return;
      }

      await loadAdminReviews();
    }

    const approve = button(
      '✓ Zatwierdź',
      async () => {
        await updateReview({status: 'approved'});
      },
      'accept-btn'
    );

    const reject = button(
      'Odrzuć',
      async () => {
        await updateReview({status: 'rejected'});
      },
      'reject-btn'
    );

    const saveReply = button(
      'Zapisz odpowiedź',
      async () => {
        await updateReview({
          reply: reply.value.trim() || null
        });
      }
    );

    const remove = button(
      'Usuń opinię',
      async () => {

        if (!confirm('Trwale usunąć opinię?')) return;

        const {data, error} = await db
          .from('reviews')
          .delete()
          .eq('id', r.id)
          .select('id');

        if (error || !data?.length) {
          alert(error?.message || 'Brak uprawnień.');
          return;
        }

        await loadAdminReviews();
      },
      'reject-btn'
    );

    card.append(
      reply,
      saveReply,
      approve,
      reject,
      remove
    );

    list.append(card);
  }
}

$('refreshReviews').onclick = loadAdminReviews;
$('reviewsFilter').onchange = loadAdminReviews;

const loadBeforeReviews = load;

load = async function () {
  await loadBeforeReviews();
  await loadAdminReviews();
};

db?.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') {
    $('adminReviewsList').replaceChildren();
    $('reviewsPending').textContent = '0';
    $('reviewsAverage').textContent = '—';
  }
});

if (user) await loadAdminReviews();
