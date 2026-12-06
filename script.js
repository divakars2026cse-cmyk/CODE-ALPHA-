import { firebaseConfig } from './firebase-config.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const ld=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=s=>isFinite(s)&&s>=0?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
const LRC=`[00:00.00]♪ Intro ♪
[00:08.00]Press play and let the music start
[00:16.00]Every beat is a brand new page
[00:24.00]Close your eyes and feel the sound
[00:32.00]Let the rhythm set the stage
[00:40.00]Hands up high, we're moving now
[00:48.00]Nothing in the world can slow us down
[00:56.00]♪ Instrumental ♪`;
const U='https://www.soundhelix.com/examples/mp3/SoundHelix-Song-';
let songs=[
 {id:1,t:'Midnight Telemetry',a:'T. Schürger',m:'focus',h:265,l:LRC,src:U+'1.mp3'},
 {id:2,t:'Velocity Pulse',a:'T. Schürger',m:'workout',h:18,l:LRC,src:U+'2.mp3'},
 {id:3,t:'Indigo Drift',a:'T. Schürger',m:'chill',h:200,l:'',src:U+'3.mp3'},
 {id:4,t:'Deep Work Horizon',a:'T. Schürger',m:'focus',h:320,l:'',src:U+'4.mp3'},
 {id:5,t:'Cadence Runner',a:'T. Schürger',m:'workout',h:40,l:'',src:U+'5.mp3'}];
const MOODS=['all','focus','workout','chill'],SPEEDS=[.75,1,1.25,1.5],SLEEPS=[0,15,30,60];
const A=new Audio();
let user=ld('wv-user',null),liked=ld('wv-liked',[1]),cur=songs[0],mood='all',query='',shuf=false,loop='off',si=1,sli=0,lines=[],act=-1,stimer=null;
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.i);toast.i=setTimeout(()=>t.classList.remove('show'),2200)};
const fill=i=>i.style.setProperty('--f',(i.value-i.min)/(i.max-i.min)*100+'%');

/* ---------- auth (demo: stored on this device only) ---------- */
const G='https://www.gstatic.com/firebasejs/10.12.2/';let fb=null;
if(firebaseConfig.apiKey!=='YOUR_API_KEY'){try{const[a,au,fs]=await Promise.all([import(G+'firebase-app.js'),import(G+'firebase-auth.js'),import(G+'firebase-firestore.js')]);const app=a.initializeApp(firebaseConfig);fb={au,fs,auth:au.getAuth(app),db:fs.getFirestore(app)}}catch{}}
const EM={'auth/email-already-in-use':'That email already has an account. Sign in instead.','auth/invalid-credential':'Email or password is incorrect.','auth/wrong-password':'Email or password is incorrect.','auth/user-not-found':'No account found for that email.','auth/weak-password':'Password must be at least 6 characters.','auth/network-request-failed':'No connection. Check your internet and try again.','auth/too-many-requests':'Too many attempts. Wait a minute and try again.'};
let signup=false;
const hash=async s=>{try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch{return btoa(s)}};
function authMode(on){signup=on;$('#nameWrap').hidden=!on;$('#authTitle').textContent=on?'Create your account':'Welcome back';
 $('#authSub').textContent=on?'Save your likes and profile on this device.':'Sign in to pick up where you left off.';
 $('#authBtn').textContent=on?'Create account':'Sign in';$('#authSwitchText').textContent=on?'Already have an account?':'New to Wavely?';
 $('#authSwitch').textContent=on?'Sign in':'Create an account';$('#authErr').textContent=''}
$('#authSwitch').onclick=()=>authMode(!signup);
$('#authForm').onsubmit=async e=>{e.preventDefault();
 const f=$('#authForm'),email=$('#aEmail').value.trim().toLowerCase(),pass=$('#aPass').value,name=$('#aName').value.trim();
 const err=m=>{$('#authErr').textContent=m;sfx('err');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake')};
 if(!/^\S+@\S+\.\S+$/.test(email))return err('Enter a valid email address.');
 if(pass.length<6)return err('Password must be at least 6 characters.');
 $('#authBtn').disabled=true;
 try{
  if(fb){
   if(signup){const c=await fb.au.createUserWithEmailAndPassword(fb.auth,email,pass);
    await fb.au.updateProfile(c.user,{displayName:name||email.split('@')[0]});fb.au.sendEmailVerification(c.user).catch(()=>{});toast('Check your email to verify your account')}
   else await fb.au.signInWithEmailAndPassword(fb.auth,email,pass)}
  else{const users=ld('wv-users',{}),h=await hash(pass);
   if(signup){if(users[email])throw{code:'auth/email-already-in-use'};users[email]={name:name||email.split('@')[0],h};sv('wv-users',users)}
   else if(!users[email]||users[email].h!==h)throw{code:'auth/invalid-credential'};
   user={name:users[email].name,email};sv('wv-user',user);enter()}
 }catch(x){err(EM[x.code]||'Something went wrong. Try again.')}
 $('#authBtn').disabled=false};
$('#guestBtn').onclick=()=>{user={name:'Guest',email:''};sv('wv-user',user);enter()};
$('#forgot').onclick=async()=>{const email=$('#aEmail').value.trim();
 if(!email)return $('#authErr').textContent='Enter your email above, then tap Forgot password.';
 if(!fb)return toast('Password reset needs Firebase. See BUILD_APK.md');
 try{await fb.au.sendPasswordResetEmail(fb.auth,email)}catch{}toast('If that email has an account, a reset link is on its way')};
$('#googleBtn').onclick=async()=>{if(!fb)return toast('Add your Firebase config to turn this on');
 try{await fb.au.signInWithPopup(fb.auth,new fb.au.GoogleAuthProvider())}catch{toast('Google sign-in was cancelled')}};
if(window.Capacitor)$('#googleBtn').hidden=true;
function leave(){A.pause();user=null;localStorage.removeItem('wv-user');$('#app').hidden=true;$('#auth').hidden=false;$('#aPass').value='';closeNp()}
$('#signOut').onclick=()=>{if(fb&&fb.auth.currentUser)fb.au.signOut(fb.auth);leave()};
function enter(){$('#auth').hidden=true;$('#app').hidden=false;const h=new Date().getHours();
 $('#greet').textContent=(h<12?'Good morning':h<18?'Good afternoon':'Good evening')+', '+user.name.split(' ')[0];
 $('#avatar').textContent=user.name.split(' ').map(p=>p[0]).join('').slice(0,2).toUpperCase();
 $('#pName').textContent=user.name;$('#pEmail').textContent=user.email||'Guest session';
 sfx('ok');toast('Signed in as '+user.name);xpUi();render()}
async function cloudSave(){if(!fb||!user?.uid)return;try{await fb.fs.setDoc(fb.fs.doc(fb.db,'users',user.uid),{liked,xp},{merge:true})}catch{}}
async function cloudLoad(){if(!fb||!user?.uid)return;try{const d=await fb.fs.getDoc(fb.fs.doc(fb.db,'users',user.uid));
 if(d.exists()){liked=d.data().liked??liked;xp=Math.max(xp,d.data().xp??0)}}catch{}}

/* ---------- navigation ---------- */
function page(p){$$('.pg').forEach(n=>n.hidden=n.id!=='pg-'+p);$$('[data-page]').forEach(b=>b.classList.toggle('on',b.dataset.page===p));$('main').scrollTo({top:0})}
$$('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));
const openNp=()=>$('#np').classList.add('open'),closeNp=()=>$('#np').classList.remove('open');
$('#mini').onclick=e=>{if(e.target.closest('#miniPlay'))toggle();else openNp()};
$('#npClose').onclick=closeNp;
addEventListener('popstate',closeNp);

/* ---------- library ---------- */
const row=s=>`<li class="row${s.id===cur.id?' on':''}" data-id="${s.id}"><i class="dot" style="--h:${s.h}"></i><div><b>${esc(s.t)}</b><span>${esc(s.a)} · ${s.m}</span></div><button class="lk${liked.includes(s.id)?' y':''}" data-lk="${s.id}" aria-label="Like ${esc(s.t)}"><span class="material-symbols-outlined">favorite</span></button></li>`;
function render(){
 $('#chips').innerHTML=MOODS.map(m=>`<button class="chip${m===mood?' on':''}" data-m="${m}">${m[0].toUpperCase()+m.slice(1)}</button>`).join('');
 const q=query.toLowerCase(),f=songs.filter(s=>(mood==='all'||s.m===mood)&&(!q||(s.t+s.a).toLowerCase().includes(q)));
 $('#homeList').innerHTML=f.map(row).join('')||'<li class="empty">No tracks match. Try a different search or mood.</li>';
 const l=songs.filter(s=>liked.includes(s.id));
 $('#likedList').innerHTML=l.map(row).join('')||'<li class="empty">Nothing liked yet. Tap the heart on any track to save it here.</li>';
 $('#sLiked').textContent=l.length;$('#sTracks').textContent=songs.length;
 const y=liked.includes(cur.id);$('#like').classList.toggle('y',y)}
$('#chips').onclick=e=>{const b=e.target.closest('[data-m]');if(b){mood=b.dataset.m;render()}};
$('#q').oninput=e=>{query=e.target.value;render()};
function listClick(e){const k=e.target.closest('[data-lk]');if(k){toggleLike(+k.dataset.lk);return}
 const r=e.target.closest('.row');if(r){const s=songs.find(x=>x.id==r.dataset.id);cur.id===s.id&&!A.paused?openNp():(load(s),A.play().catch(()=>{}),matchMedia('(max-width:900px)').matches&&openNp())}}
$('#homeList').onclick=$('#likedList').onclick=listClick;
function toggleLike(id){liked=liked.includes(id)?liked.filter(x=>x!==id):[...liked,id];sv('wv-liked',liked);cloudSave();if(liked.includes(id)){sfx('like');addXp(5)}toast(liked.includes(id)?'Saved to Liked':'Removed from Liked');render()}
$('#like').onclick=()=>toggleLike(cur.id);

/* ---------- playback ---------- */
function load(s){cur=s;A.src=s.src;A.playbackRate=SPEEDS[si];
 $('#title').textContent=$('#miniT').textContent=s.t;$('#artist').textContent=$('#miniA').textContent=s.a;
 document.querySelectorAll('.vinyl,#miniDot').forEach(n=>n.style.setProperty('--h',s.h));
 $('#seek').value=0;fill($('#seek'));$('#cur').textContent='0:00';$('#dur').textContent='0:00';
 lines=parse(s.l);act=-1;$('#lyrics').innerHTML=lines.length?lines.map(l=>`<p>${esc(l.x)}</p>`).join(''):'<p>No lyrics for this track yet.</p>';
 if('mediaSession'in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:s.t,artist:s.a});render()}
function parse(t){return t.split('\n').map(l=>l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/)).filter(Boolean).map(m=>({t:+m[1]*60+parseFloat(m[2]),x:m[3]}))}
const toggle=()=>A.paused?A.play().catch(()=>toast('Could not play. Check your connection.')):A.pause();
function step(d){sfx('next');const i=songs.indexOf(cur);let n;
 if(shuf&&songs.length>1){do{n=songs[Math.random()*songs.length|0]}while(n===cur)}else n=songs[(i+d+songs.length)%songs.length];
 load(n);A.play().catch(()=>{})}
$('#play').onclick=toggle;$('#next').onclick=()=>step(1);
$('#prev').onclick=()=>A.currentTime>3?A.currentTime=0:step(-1);
$('#shuf').onclick=e=>{shuf=!shuf;e.currentTarget.setAttribute('aria-pressed',shuf);toast(shuf?'Shuffle on':'Shuffle off')};
$('#loop').onclick=e=>{loop={off:'one',one:'all',all:'off'}[loop];A.loop=loop==='one';
 $('#loopIc').textContent=loop==='one'?'repeat_one':'repeat';e.currentTarget.setAttribute('aria-pressed',loop!=='off');toast({off:'Loop off',one:'Repeating this track',all:'Repeating all tracks'}[loop])};
$('#speed').onclick=e=>{si=(si+1)%SPEEDS.length;A.playbackRate=SPEEDS[si];e.currentTarget.textContent=SPEEDS[si]+'x'};
$('#vol').oninput=e=>{A.volume=e.target.value;fill(e.target)};
$('#seek').oninput=e=>{if(A.duration)A.currentTime=e.target.value/100*A.duration;fill(e.target)};
$('#sleep').onclick=()=>{clearInterval(stimer);sli=(sli+1)%SLEEPS.length;const m=SLEEPS[sli];
 if(!m){$('#sleepTx').textContent='Off';return toast('Sleep timer off')}
 let left=m*60;$('#sleepTx').textContent=fmt(left);toast(`Pausing in ${m} min`);
 stimer=setInterval(()=>{left--;$('#sleepTx').textContent=fmt(left);if(left<=0){clearInterval(stimer);A.pause();sli=0;$('#sleepTx').textContent='Off';toast('Sleep timer finished')}},1000)};
A.addEventListener('play',()=>{sfx('play');$('#playIc').textContent=$('#miniIc').textContent='pause';$('#vinyl').classList.add('on');$('#mini').classList.add('playing')});
A.addEventListener('pause',()=>{$('#playIc').textContent=$('#miniIc').textContent='play_arrow';$('#vinyl').classList.remove('on');$('#mini').classList.remove('playing')});
A.addEventListener('loadedmetadata',()=>$('#dur').textContent=fmt(A.duration));
A.addEventListener('ended',()=>{addXp(20);if(loop==='all'||shuf||songs.indexOf(cur)<songs.length-1)step(1)});
A.addEventListener('error',()=>toast('This track failed to load.'));
A.addEventListener('timeupdate',()=>{if(!A.duration)return;const p=A.currentTime/A.duration*100;
 $('#seek').value=p;fill($('#seek'));$('#cur').textContent=fmt(A.currentTime);$('#miniBar').parentElement.style.setProperty('--p',p+'%');
 let i=-1;lines.forEach((l,k)=>{if(A.currentTime>=l.t)i=k});
 if(i!==act){act=i;const ps=$$('#lyrics p');ps.forEach((n,k)=>n.classList.toggle('on',k===i));
  if(ps[i])$('#lyrics').scrollTop=ps[i].offsetTop-$('#lyrics').clientHeight/2+ps[i].clientHeight/2}});
if('mediaSession'in navigator){const ms=navigator.mediaSession;ms.setActionHandler('play',toggle);ms.setActionHandler('pause',toggle);ms.setActionHandler('nexttrack',()=>step(1));ms.setActionHandler('previoustrack',()=>step(-1))}

/* ---------- local files ---------- */
$('#addLocal').onclick=()=>$('#file').click();
$('#file').onchange=e=>{const fs=[...e.target.files];if(!fs.length)return;
 fs.forEach(f=>songs.unshift({id:Date.now()+Math.random(),t:f.name.replace(/\.[^.]+$/,''),a:'Local file',m:'focus',h:Math.random()*360|0,l:'',src:URL.createObjectURL(f)}));
 load(songs[0]);A.play().catch(()=>{});toast(`Added ${fs.length} track${fs.length>1?'s':''}`)};

/* ---------- keyboard (desktop) ---------- */
addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.closest('button'))return;
 if(e.code==='Space'){e.preventDefault();toggle()}
 else if(e.code==='ArrowRight')A.currentTime+=5;else if(e.code==='ArrowLeft')A.currentTime-=5;
 else if(e.key==='n')step(1);else if(e.key==='p')step(-1)});

/* ---------- sound effects (synthesized, no files) ---------- */
let ac,mute=ld('wv-mute',false);
const TONES={tap:[[660,.04]],like:[[880,.07],[1320,.12]],ok:[[523,.08],[784,.08],[1046,.16]],err:[[180,.2]],level:[[523,.1],[659,.1],[784,.1],[1046,.35]],play:[[440,.05],[660,.09]],next:[[760,.05],[560,.07]]};
function sfx(k){if(mute)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();let t=ac.currentTime;
 for(const[f,d]of TONES[k]){const o=ac.createOscillator(),g=ac.createGain();o.type=k==='err'?'sawtooth':'triangle';o.frequency.value=f;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.12,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02);t+=d*.9}}catch{}}
const sndUi=()=>{$('#sndTx').textContent=mute?'Sound effects off':'Sound effects on';$('#sndBtn').querySelector('.material-symbols-outlined').textContent=mute?'volume_off':'volume_up'};
$('#sndBtn').onclick=()=>{mute=!mute;sv('wv-mute',mute);sndUi();sfx('tap')};sndUi();
document.addEventListener('click',e=>{if(e.target.closest('.chip,.tabbar button,.side nav button,.btn')){sfx('tap');navigator.vibrate?.(8)}},true);

/* ---------- XP and levels ---------- */
let xp=ld('wv-xp',0);const lv=()=>Math.floor(xp/100)+1;
function xpUi(){$('#lvl').textContent='Level '+lv();$('#xpBar').style.width=xp%100+'%';$('#xpTx').textContent=xp%100+' / 100 XP'}
function addXp(n){const b=lv();xp+=n;sv('wv-xp',xp);xpUi();cloudSave();if(lv()>b)levelUp()}
function levelUp(){sfx('level');burst(innerWidth/2,innerHeight/2);navigator.vibrate?.([40,40,80]);
 const d=document.createElement('div');d.className='lvlup';d.innerHTML=`<small>Level up</small><b>${lv()}</b>`;document.body.append(d);setTimeout(()=>d.remove(),2600)}

/* ---------- 3D tilt + particle background ---------- */
const tl=$('#tilt'),stage=$('#stage');
const tiltTo=(x,y)=>{tl.style.setProperty('--ry',x*24+'deg');tl.style.setProperty('--rx',-y*24+'deg')};
stage.addEventListener('pointermove',e=>{const r=stage.getBoundingClientRect();tiltTo((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)});
stage.addEventListener('pointerleave',()=>tiltTo(0,0));
addEventListener('deviceorientation',e=>{if(e.gamma==null)return;tiltTo(Math.max(-1,Math.min(1,e.gamma/40)),Math.max(-1,Math.min(1,(e.beta-45)/40)))});
const cv=$('#fx'),cx=cv.getContext('2d');let W,H,mx=0,my=0;const P=[],B=[];
const rs=()=>{W=cv.width=innerWidth;H=cv.height=innerHeight};rs();addEventListener('resize',rs);
for(let i=0;i<46;i++)P.push({x:Math.random()*innerWidth,y:Math.random()*innerHeight,z:Math.random()*.8+.2});
addEventListener('pointermove',e=>{mx=e.clientX/W-.5;my=e.clientY/H-.5});
function burst(x,y){for(let i=0;i<70;i++){const a=Math.random()*6.28,v=3+Math.random()*7;B.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,h:Math.random()*360,l:1})}}
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)(function loop(t){
 cx.clearRect(0,0,W,H);const on=!A.paused,beat=on?1+.5*Math.sin(t/230):1,h=cur.h;
 for(const p of P){p.y-=p.z*(on?.7:.2);if(p.y<-10){p.y=H+10;p.x=Math.random()*W}
  cx.fillStyle=`hsl(${h} 80% 70%/${.15+p.z*.3})`;cx.beginPath();cx.arc(p.x+mx*p.z*50,p.y+my*p.z*50,p.z*4*beat,0,6.3);cx.fill()}
 for(let i=B.length-1;i>=0;i--){const c=B[i];c.x+=c.vx;c.y+=c.vy;c.vy+=.25;c.l-=.012;if(c.l<=0){B.splice(i,1);continue}
  cx.fillStyle=`hsl(${c.h} 90% 60%/${c.l})`;cx.fillRect(c.x,c.y,7,7)}
 requestAnimationFrame(loop)})(0);

/* ---------- boot ---------- */
A.volume=.8;fill($('#vol'));load(songs[0]);
if(fb)fb.au.onAuthStateChanged(fb.auth,async u=>{if(u){user={name:u.displayName||u.email.split('@')[0],email:u.email,uid:u.uid};await cloudLoad();enter()}else if(!user)leave()});
else if(user)enter();
