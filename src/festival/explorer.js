// Public artwork, animation timelines and paper physics from the supplied Festival Explorer.
import shell from './shell.html?raw'
import { homeSections, prepareHomeReload } from './homeNavigation.js'
import './theme.css'
import './connected.css'
import './phone.css'
import './titleMotion.css'
import './gatewayCountdown.css'
import { mountGatewayCountdown } from './gatewayCountdown.js'
import { dayWindow } from '@/lib/scheduleEngine'
import './gallery.css'
import { folderIllustrations } from './folderArt.js'
import { galleryGroups, galleryGroupById, galleryComingSoon, isFinaleFolder, groupForAlbum, albumById, albumName } from '@/lib/galleryFolders'
import { watchFinaleRelease } from '@/lib/galleryRelease'
import { mountGalleryPhotos } from './gallery'
import { attachDock, attachSearchDock, createPhoneBook, phone as phoneMode } from './phone.js'
import { initialFestival, loadFestival, escapeText, candidateDetails } from './data'
import { mountBook } from './book'
import { chestNumber } from './scores'
import { mountPage } from './pages'
import { isHomePageEnabled } from '@/utils/hostGuard'

prepareHomeReload(window)
document.body.className = ''
// Keep the supplied PNG as a fallback if a display copy cannot be decoded.
document.getElementById('root').addEventListener('error',event=>{
 const img=event.target
 if(img instanceof HTMLImageElement && img.getAttribute('src')?.startsWith('/festival/assets/') && img.src.endsWith('.webp')){
   img.src=img.src.replace(/\.webp$/,'.png')
 }
},true)
document.getElementById('root').innerHTML = shell
const setGatewayCountdown = mountGatewayCountdown(document.querySelector('.gatewayRadio'))
let cdic = initialFestival
let loading = null
function refreshFestival(){
 if(loading) return loading
 loading=loadFestival().then(next=>{
   if(!next && cdic.status==='ready')return
   cdic = next || {...cdic, status:'offline'}
   gateways=cdic.gateways
   publicSchools=schools()
   updateHome()
   observeHome()
   schedule()
   if(cleanupPage?.refresh) cleanupPage.refresh(cdic)
   else if(!$('#portalPage').hidden && !dialog.open && !['contact','gallery','about','faq','rules'].includes(previousPage)){
     const focus=document.activeElement, y=scrollY
     const search=focus?.type==='search'?focus:null
     routePage()
     if(search){
       const nextField=$('#portalPage input[type=search]')
       if(nextField){nextField.value=search.value;nextField.dispatchEvent(new Event('input',{bubbles:true}));nextField.focus({preventScroll:true})}
     }
     window.scrollTo(0,y)
   }
 }).catch(error=>{console.warn('Festival data unavailable',error);if(cdic.status==='loading')cdic={...cdic,status:'offline'}})
 .finally(()=>{loading=null})
 return loading
}
let gateways = cdic.gateways
const schools = () => gateways.flatMap((g,index) => g.colleges.map((c,position) => ({...c,index,position})))
let publicSchools = schools()
const collegePath = c => '#colleges/'+encodeURIComponent(c.id)
const gatewayDate=g=>new Date(g.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const ord=['1st','2nd','3rd'];
const dialog=$('dialog'), view=$('#view');
// Suspend decorative motion outside the viewport, including the footer skyline.
const motionObserver=new IntersectionObserver(entries=>{
 for(const entry of entries)entry.target.classList.toggle('outOfView',!entry.isIntersecting)
},{rootMargin:'130px'})
all('.world,.storyArt,.route,.podium,.skyline,.strip').forEach(el=>motionObserver.observe(el))
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let paused=reducedMotion.matches;
// Each item uses art coordinates within a 400 × 340 frame. Each object uses a separate transparent image.
function layer(name,x,y,w,style='',angle=0){
 const file='/festival/assets/'+name+'.webp';
 return `<img class="piece ${style}" decoding="async" src="${file}" alt="" style="left:${x/4}%;top:${y/3.4}%;width:${w/4}%;--lean:${angle}deg">`;
}
function palm(x,y,s=1){
 return layer('palm-trunk',x-9*s,y-3*s,32*s,'trunk')+layer('palm-crown',x-78*s,y-68*s,156*s,'crown');
}
function phone(){
 return '<div class="device">'+layer('phone',0,0,400,'phone')+'<div class="screen"><img src="/festival/assets/phone-feed.webp" alt=""><img src="/festival/assets/phone-feed.webp" alt=""></div>'+layer('pause',112,111,192,'pauseIcon')+'</div>';
}
function mast(i){
 const tower=layer(gateways[i].img,125,18,150,'steel')+layer('dish',211,86,54,'aerial')+layer('dish',143,126,42,'aerial flip')+
  layer('beacon-waves',156,1,88,'signal')+'<span class="wavefront"></span><span class="relay"></span>'+'<i class="beacon"></i>';
 const land='<svg class="inkline" viewBox="0 0 400 340" fill="none"><path d="M15 311H385M65 318H173M255 318H340M108 325H147" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" pathLength="1"/></svg>';
 let art;
 if(i===0){
  art=palm(89,134,1.12)+layer('leaf-cluster',260,215,132,'leaves flip')+
   layer('flowering-branch',319,202,71,'sprig')+tower+
   layer('fountain-pen',276,79,49,'pen',24)+
   layer('books',26,205,137,'pile')+
   layer('open-book',107,199,237,'openbook')+
   layer('book-page',128.4,200,99.5,'paper')+
   layer('infinity',203,169,69,'infinite')+layer('hibiscus',318,272,40,'bloom');
 }else if(i===1){
  art=layer('sun',78,104,102,'sol')+
   palm(304,135,1.05)+palm(354,204,.63)+
   layer('leaf-cluster',9,219,119,'leaves')+tower+
   layer('pennant',91,122,74,'flag')+
   layer('campus',61,111,277,'campus')+layer('first-generation',163,164,73,'badge')+
   layer('flowering-branch',28,202,76,'sprig mirror')+
   layer('leaf-cluster',270,231,114,'leaves flip')+
   layer('lotus',49,246,63,'bud')+
   layer('hibiscus',287,269,40,'bloom');
 }else{
  art=palm(318,135,1.07)+layer('leaf-cluster',24,217,123,'leaves')+
   layer('flowering-branch',30,192,68,'sprig')+tower+
   phone()+layer('books',144,238,96,'pile')+layer('trophy',254,209,120,'award')+
   layer('microphone',70,107,117,'mic',-11)+
   layer('leaf-cluster',294,253,85,'leaves flip')+
   layer('hibiscus',290,267,44,'bloom')+
   '<svg class="voice" viewBox="0 0 400 340" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M52 163L29 156M53 177L23 179M59 192L40 203"/></svg>';
 }
 return `<div class="mast art-${i}" aria-hidden="true">${art}${land}</div>`;
}
// Gate artwork is static. Live updates must not restart the tower animations.
$('.gateways').innerHTML=gateways.map((g,i)=>`<button class="gate" aria-haspopup="dialog" data-gate="${i}" style="--accent:${g.accent};--i:${i}">${mast(i)}<div class="tag">${g.name}${icon('arrow')}</div></button>`).join('');
$('.origins').innerHTML=gateways.map((g,i)=>`
 <button class="origin" data-gate="${i}" aria-haspopup="dialog" style="--i:${i}">
  <span class="postcard">${mast(i)}</span>
  <b>${g.name}</b><small>${gatewayDate(g)}</small>
  <span class="rank">${ord.map(r=>'<i>'+r+'</i>').join('')}</span>
 </button>`).join('');
function programIcon(p,fallback){
 // The same event can appear at different positions in the preview and full guide.
 return /\b(?:vaank|adhan|azaan|azan)\b/i.test(p.title)?'program-adhan':fallback
}
function updateHome(){
const athinhal = gateways[1]
setGatewayCountdown(athinhal.date, dayWindow(cdic.settings, athinhal.gateway).start)
all('.gateways .gate').forEach((button,i)=>{
 const g=gateways[i]
 button.setAttribute('aria-label',g.name+' gateway, explore '+g.colleges.length+' colleges')
})
all('.origins .origin small').forEach((label,i)=>{label.textContent=gatewayDate(gateways[i])})
$('.events').innerHTML=cdic.programs.slice(0,4).map((p,i)=>
 '<details><summary><span>'+p.code+'<small>'+p.duration+'</small></span><img loading="lazy" src="/festival/assets/'+
 programIcon(p,['microphone','books','open-book','radio'][i])+'.webp" alt=""><b>'+p.title+'</b></summary><p>'+
 (p.rules[0]||'')+'<br>'+p.age+' · '+p.participationType+'</p></details>').join('');
$('.programs .lead').textContent = [...new Set(cdic.programs.map(p=>p.age))].map(age=>
 cdic.programs.filter(p=>p.age===age).length+' '+age.charAt(0).toUpperCase()+age.slice(1)).join(' · ')
$('.programs [data-programs]').firstChild.textContent='Explore all '+cdic.programs.length+' programs '
$('.directoryLink').firstChild.textContent='Browse all '+publicSchools.length+' colleges '
}
updateHome()
$('.strip div').textContent='Thanafus 7.0　 ✦　 UNLIMITED DATA　 ✦　 1G SUPPORT　 ✦　 CDIC 2026–27　 ✦　 '.repeat(6);
$('.stars').innerHTML=Array.from({length:48},(_,i)=>'<span style="left:'+((i*37)%98+1)+'%;top:'+((i*53)%94+3)+'%;animation-delay:-'+(i*.16)+'s">'+(i%5===0?'<img alt="" src="/festival/assets/sparkle.webp">':'')+'</span>').join('');
const storyArt=$('.storyArt');
const chapters=all('.chapters article');
const leaves=layer('leaf-cluster',16,235,120,'leaves')+layer('flowering-branch',297,191,100,'sprig');
const themeGraphics=[
 '<svg class="paths" viewBox="0 0 400 340"><path pathLength="1" d="M200 270Q198 119 83 128M200 260Q125 183 200 105M200 272Q209 132 317 127"/></svg>'+
 layer('science',26,75,103,'orbit')+layer('world',146,11,108,'globe')+
 layer('fountain-pen',285,33,38,'pen',24)+layer('infinity',145,148,110,'infinite')+
 layer('open-book',52,195,300,'openbook')+layer('book-page',79,197,125,'paper'),
 leaves+layer('books',66,236,108,'pile')+layer('manuscript',80,69,247,'scrollbook',-8)+
 layer('first-generation',136,93,110,'badge')+layer('verify',207,143,174,'lens'),
 phone()+leaves+layer('fountain-pen',142,80,44,'pen',18)+layer('books',50,220,132,'pile')+layer('trophy',202,165,175,'award')
];
storyArt.innerHTML=themeGraphics.map((v,i)=>'<div class="themeArt scene'+i+'">'+v+'</div>').join('');
const scenes=all('.themeArt');
let active=-1;
function chapterUpdate(){
 const target=innerHeight*(innerWidth<730?.68:.52);
 let selected=0;
 chapters.forEach((el,i)=>{if(el.getBoundingClientRect().top<target)selected=i});
 if(active!==selected){
  active=selected;scenes.forEach((el,i)=>el.classList.toggle('on',i===active));
  chapters.forEach((el,i)=>el.classList.toggle('on',i===active));
 }
}
const nav=$('#links');
document.addEventListener('click',e=>{
 if(e.target.closest('[data-finalists]'))gotoAnchor('#results')
 const link=e.target.closest('[data-colleges]');
 if(link)location.hash=link.dataset.colleges==='all'?'teams':'teams/'+link.dataset.colleges;
 if(e.target.closest('[data-programs]'))showPrograms();
 if(e.target.closest('[data-hub]'))showHub();
 const btn=e.target.closest('[data-gate]');
 if(btn)showGateway(+btn.dataset.gate);
});
$('.close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{if(!dialog.open){view.replaceChildren()}};
function showPage(html){
 view.innerHTML=html;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;$('.close').focus({preventScroll:true});
}
// Center trunk for the 2-column layout, shared horizontal lines for wider rows.
function drawWires(){
 const svg=$('.wires'); if(!svg||!dialog.open)return;
 const nodes=all('.panelCell'), map=$('.branchMap'), tower=$('.branchMap .mast');
 const w=map.clientWidth,h=map.clientHeight,sx=w/2,sy=tower.offsetTop+tower.offsetHeight-2;
 const mobile=matchMedia('(max-width:870px)').matches;
 if(!nodes.length){svg.replaceChildren();return}
 const mid=nodes[0].offsetTop-17;
 svg.setAttribute('viewBox','0 0 '+w+' '+h);
 svg.innerHTML=nodes.map((btn,i)=>{
  const x=btn.offsetLeft+btn.offsetWidth/2,y=btn.offsetTop+btn.offsetHeight/2;
  let p=mobile?'M'+sx+' '+sy+'V'+y+'H'+x:'M'+sx+' '+sy+'V'+mid+'H'+x+'V'+y;
  if(!mobile&&i>=5){
   const near=nodes[i%5<2?2:3].offsetLeft-9;
   p='M'+sx+' '+sy+'V'+mid+'H'+near+'V'+(btn.offsetTop-14)+'H'+x+'V'+y;
  }
  return '<path style="--i:'+i+'" pathLength="1" d="'+p+'"/>';
 }).join('');
 const active=nodes.findIndex(n=>n.getAttribute('aria-pressed')==='true');
 if(active>-1)markWire(active);
}
function markWire(i){
 const wires=all('.wires path');
 wires.forEach(p=>p.classList.remove('chosen'));
 const selected=wires.find(p=>+p.style.getPropertyValue('--i')===i);
 selected.classList.add('chosen');$('.wires').append(selected);
}
function showGateway(i){
 const g=gateways[i];
 showPage(`<div class="kicker">GATEWAY 0${i+1} / 03</div>
 <div class="panelTop"><button class="prev box" aria-label="Previous gateway">${icon('arrow')}</button><h2 id="panelTitle">${g.name}</h2><button class="next box" aria-label="Next gateway">${icon('arrow')}</button></div>
 <div class="gateMeta">${gatewayDate(g)}　·　${g.colleges.length} colleges</div>
 <div class="branchMap"><svg class="wires" aria-hidden="true"></svg>${mast(i)}
 <div class="network">${g.colleges.map((n,j)=>`<button class="panelCell" aria-pressed="false" style="--i:${j}"><img alt="" src="/festival/assets/college.webp"><span>${n.shortName}</span></button>`).join('')}</div></div>
 <div class="readout" role="status">Select a college to see its name, town and team code.</div>
 <div class="branchLinks"><a class="box action" href="#teams/${i}">All teams ${icon('arrow')}</a>
 <a class="box action yellow" href="#scoreboard/${i}">Scoreboard ${icon('arrow')}</a></div>
`);
 $('.prev').onclick=()=>showGateway((i+2)%3);
 $('.next').onclick=()=>showGateway((i+1)%3);
 all('.panelCell').forEach((btn,j)=>btn.onclick=()=>{
  all('.panelCell').forEach(b=>b.setAttribute('aria-pressed',b===btn));
  markWire(j);
  const c=g.colleges[j];
  const profile=document.createElement('a');
  profile.href=collegePath(c);
  profile.innerHTML='View profile '+icon('arrow');
  $('.readout').replaceChildren(c.name+' · '+c.town+' · '+c.code,profile);
  $('.readout').scrollIntoView({block:'nearest',behavior:paused?'instant':'smooth'});
 });
 drawWires();document.fonts.ready.then(drawWires);
}
// Parallax, scroll-synced paths and one-shot arrivals
const sky=$('.world'),route=$('.chart'),tracks=$('.tracks'),progress=$('#progress');
const lit=all('.tracks path').map(p=>{const el=p.cloneNode();el.setAttribute('class','lit');el.setAttribute('pathLength','1');tracks.append(el);return el});
lit.forEach(el=>{
 const pulse=el.cloneNode();
 pulse.setAttribute('class','pulseLine');
 tracks.append(pulse);
});
const clamp=v=>Math.max(0,Math.min(1,v));
const sitebar=$('#sitebar');
let waiting=false;
function layout(){
 waiting=false;
 // Read geometry before changing the header and parallax styles.
 const home=!$('#homePage').hidden;
 const H=innerHeight,Y=scrollY,amount=paused?0:Math.min(Y,H);
 const t=home?tracks.getBoundingClientRect():null;
 const height=home?Math.max(1,document.documentElement.scrollHeight-H):1;
 if(home)chapterUpdate();
 const fraction=clamp(Y/150);
 const shrink=paused?0:fraction*fraction*(3-2*fraction);
 sitebar.style.setProperty('--shrink',shrink.toFixed(4));
 sitebar.classList.toggle('pinned',scrollY>1);
 if(!t){progress.style.width='0';return}
 const q=paused?1:clamp((H*.83-t.top)/Math.max(1,t.height));
 progress.style.width=100*Y/height+'%';
 sky.style.setProperty('--dusk',clamp(amount/H*1.4));
 sky.style.setProperty('--far',amount*.28+'px');
 sky.style.setProperty('--mid',amount*.11+'px');
 sky.style.setProperty('--near',amount*.08+'px');
 sky.style.setProperty('--titleShift',amount*.11+'px');
 sky.style.setProperty('--titleFade',1-clamp(amount/(H*.5)));
 sky.style.setProperty('--breeze',amount*.28+'px');
 sky.style.setProperty('--turn',amount*.06+'deg');
 route.style.setProperty('--dash',1-q);route.style.setProperty('--cupScale',.78+.22*q);
 route.style.setProperty('--pathGlow',q===1&&!paused?1:0);
}
function schedule(){if(!waiting){waiting=true;requestAnimationFrame(layout)}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',()=>{schedule();drawWires()});
sky.onpointermove=e=>{if(!paused&&e.pointerType==='mouse')sky.style.setProperty('--mx',(e.clientX/innerWidth-.5)*-20+'px')};
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(e.isIntersecting){e.target.classList.add('reveal');observer.unobserve(e.target)}
}),{threshold:.08});
function observeHome(){
all('.zone h2,.events details,.posters div,.podium,.aboutcopy,.origin').forEach(el=>{
 el.style.setProperty('--delay',Array.from(el.parentNode.children).indexOf(el)*.07+'s');observer.observe(el)
});
}
observeHome()
function syncMotion(){
 paused=reducedMotion.matches;
 document.body.classList.toggle('paused',paused);
 sky.style.setProperty('--mx','0px');
 layout();
}
reducedMotion.addEventListener('change',syncMotion);
syncMotion();

const siteLink=(title,path)=>`<a href="#${path}">${title}</a>`;
function showHub(){
 const sections=[['gateways','Gateways','tower-azhiyur'],['theme','Theme','open-book'],['route','Finale','trophy'],['programs','Programs','microphone']];
 festivalMenu.setAttribute('aria-expanded','true');
 showPage(`<div class="festivalHub"><h2 id="panelTitle">Festival desk</h2>
 <div class="hubSections">${sections.map(([hash,label,image],i)=>
  `<a href="#${hash}" style="--i:${i}"${(location.hash||'#gateways')==='#'+hash?' aria-current="location"':''}>${portalImage(image)}<span>${label}${inkDash}</span></a>`
 ).join('')}</div>
 <div class="services">
 <div><h3>Explore</h3><a href="#teams">Teams</a><button data-programs>All ${cdic.programs.length} programs</button>
 ${siteLink('Schedule','schedule')}<a href="#kiosk">Kiosk</a><a href="#gallery">Gallery</a><a href="#downloads">Downloads</a>${siteLink('Updates','updates')}</div>
 <div><h3>Follow</h3><a href="#candidate">Candidate</a><a href="#scoreboard">Scoreboard</a><a href="#results">Results</a>${siteLink('Charts','leaderboard/charts')}${siteLink('Analytics','leaderboard/analytics')}${siteLink('Live events','live')}${siteLink('TV display','tv')}</div>
 <div><h3>Festival</h3><a href="#about">About</a>${siteLink('Rules','rules')}${siteLink('FAQ','faq')}${siteLink('Committee','committee')}<a href="#contact">Contact</a><a href="#login">Portal login</a><a href="#forgot-password">Login help</a></div>
 </div><a class="hubSearch" href="#directory">${portalIcon('search',18)} Search the festival</a></div>`);
}
// Artwork follows the CDIC program number, independent of filters or list order.
const programArt=[
 'open-book','books','manuscript','program-adhan','program-song','microphone','radio',
 'microphone','open-book','program-art','fountain-pen','open-book','books','manuscript',
 'program-adhan','program-song','microphone','radio','microphone','verify','fountain-pen',
 'program-song','microphone','program-duff','program-quiz','open-book','books','fountain-pen'
];
function programTicket(p){
 const art=programIcon(p,programArt[p.num-1]||'open-book');
 const title=p.title.replace(/ \((Junior|Senior|General)\)$/,'').replace('(Junior · 1st Year)','(1st Year)');
 const stage=p.stageType==='stage'?'Stage':'Off-stage';
 const members=p.minMembers===p.maxMembers?p.minMembers:p.minMembers+'–'+p.maxMembers;
 const format=p.participationType==='individual'?'Individual':'Group · '+members+' participants';
 const max=p.criteria.reduce((sum,c)=>sum+c.maxScore,0);
 const clock='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 5v5l3 2"/></svg>';
 return `<details class="ticket">
  <summary>
   <span class="ticketStub">${portalImage(art,'print-'+art)}</span>
   <span class="ticketLabel"><small>${p.code} <i></i> ${p.age}</small><b>${title}</b></span>
   <span class="ticketMeta"><span class="ticketStage">${stage}</span><span class="ticketTime">${clock}${p.duration}</span></span>
   <span class="ticketToggle" aria-hidden="true"></span>
  </summary>
  <div class="ticketBody">
   <div><h3>Rules</h3><strong>${format}</strong><ul>${p.rules.map(r=>'<li>'+r+'</li>').join('')}</ul></div>
   <div><h3>Judging criteria <small>${max} marks</small></h3>
    ${p.criteria.map((a,i)=>`<div class="criterion"><span>${a.name}</span><b>${a.maxScore}</b><div><i style="width:${a.maxScore/max*100}%;--order:${i}"></i></div></div>`).join('')}
   </div>
  </div>
 </details>`;
}
function showPrograms(){
 const total=cdic.programs.length;
 showPage(`<div class="programGuide">
  <div class="guideBanner">
   <div class="guideEdition">Thanafus 7.0 <i></i> Program guide</div>
   <h2 id="panelTitle">All ${total} programs</h2>
   <div class="guideScene" aria-hidden="true">
    ${portalImage('sun','guideSun')+portalImage('cloud','guideCloud')+portalImage('leaf-cluster','guideLeaves')+portalImage('fountain-pen','guidePen')+portalImage('books','guideBooks')+portalImage('microphone','guideMic')+portalImage('sparkle','guideSpark')+portalImage('sparkle','guideStar')}
   </div>
  </div>
  <div class="guideTools">
   <div class="filters" role="group" aria-label="Age group">${['All','Junior','Senior','General'].map(a=>`<button class="age" aria-pressed="${a==='All'}">${a}</button>`).join('')}</div>
   <div class="find"><label>${portalIcon('search',18)}<input id="query" placeholder="Name or code" aria-label="Search programs" type="search"></label>
   <select aria-label="Stage"><option value="">All stages</option><option value="stage">Stage</option><option value="off_stage">Off-stage</option></select></div>
  </div>
  <div class="guideStatus"><div class="count" aria-live="polite"></div><a href="#updates">Festival updates ${portalIcon('arrow',16)}</a></div>
  <div class="records catalogue" role="region" aria-label="Program list" tabindex="0"></div>
 </div>`);
 const list=$('.programGuide .catalogue'),query=$('#query'),stage=$('.programGuide select');
 const ages=all('.programGuide .age');
 // Animate tickets once, as they first reach the visible part of the list.
 const reveal=!paused&&'IntersectionObserver' in window?new IntersectionObserver(entries=>{
  let order=0;
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue;
   target.style.setProperty('--delay',Math.min(order++,6)*46+'ms');
   target.classList.add('arrived');
   reveal.unobserve(target);
  }
 },{root:list}):null;
 if(reveal)dialog.addEventListener('close',()=>reveal.disconnect(),{once:true});
 function filter(){
  const age=ages.find(b=>b.getAttribute('aria-pressed')==='true').textContent.toLowerCase();
  const q=query.value.toLowerCase().trim();
  const items=cdic.programs.filter(p=>(age==='all'||p.age===age)&&(!stage.value||stage.value===p.stageType)&&(p.code+' '+p.title).toLowerCase().includes(q));
  $('.programGuide .count').textContent=items.length+' of '+total+' programs';
  reveal?.disconnect();
  list.innerHTML=items.map(programTicket).join('')||`<div class="guideEmpty">${portalImage('verify')}<strong>No matching programs</strong><button>Clear filters</button></div>`;
  list.scrollTop=0;
  if(reveal)list.querySelectorAll('details').forEach(ticket=>reveal.observe(ticket));
  if(!items.length)list.querySelector('button').onclick=()=>{
   stage.value=query.value='';ages[0].click();query.focus();
  };
 }
 ages.forEach(btn=>btn.onclick=()=>{ages.forEach(b=>b.setAttribute('aria-pressed',b===btn));filter()});
 query.oninput=stage.onchange=filter;
 list.addEventListener('toggle',async e=>{
  const item=e.target;
  if(!item.open)return;
  // Let the sheet unfold before measuring the scroll range of the last ticket.
  if(!paused&&item.getAnimations){
   const sheet=item.querySelector('.ticketBody');
   await Promise.allSettled(sheet.getAnimations().map(a=>a.finished));
  }
  if(!item.open||!item.isConnected)return;
  const bounds=list.getBoundingClientRect(),ticket=item.getBoundingClientRect();
  if(ticket.top<bounds.top||ticket.bottom>bounds.bottom){
   list.scrollBy({top:ticket.top-bounds.top-6,behavior:paused?'instant':'smooth'});
  }
 },true);
 filter();
}

const festivalPages={
 schedule:'Festival schedule',updates:'Festival updates',live:'Live events',tv:'TV display',
 rules:'Rules & eligibility',faq:'Frequently asked questions',committee:'Festival committees'
};
const festivalRules={
 eligibility:'Students can enter through a CDIC-affiliated institution that has paid at least 80% of its CDSF working fund contribution.',
 ages:'Junior participants must be born on or after 1 January 2015. Senior participants must be born between 1 January 2012 and 31 December 2014, inclusive. Bring your birth certificate or Aadhaar for age verification.',
 limits:'You can enter up to four individual and three group events. For Hifz, each college may submit one entry per event.',
 finale:'The first, second and third place winners in each program at each of the three gateways qualify for the Grand Finale at Nandi.',
 judging:'Judges see the code letter and the number of participants. Names, college details and logos stay hidden during scoring.',
 points:'First, second and third places earn 5, 3 and 1 points in individual events or 10, 5 and 3 points in group events. An A grade (80% or above) earns 5 points, B (65–79%) earns 3 and C (50–64%) earns 1.',
 appeals:'Submit a written appeal within 30 minutes of the result announcement. The fee is INR 500 and is refundable if the appeal is upheld.',
 time:'Each 10 seconds beyond the time limit costs one mark. The program directory lists the time allowed for each event.'
};
function renderFestivalPage(root,page,index){
 const link=(to,label)=>`<a class="cta" href="#${to}">${label} ${portalIcon('arrow',16)}</a>`;
 const browse=`<button class="cta primary" data-programs>All ${cdic.programs.length} programs ${portalIcon('arrow',16)}</button>`;
 const display=(art,description,content,actions='')=>{
  root.innerHTML=`<div class="pagewrap infoPage info-${page}">
   ${portalHeading('Thanafus 7.0 · 2026–27',festivalPages[page],description,art)}
   ${content}${actions?`<div class="infoActions">${actions}</div>`:''}</div>`;
 };
 if(page==='rules'||page==='faq'){
  const faq=page==='faq';
  const labels=faq?[
   ['Who can take part?','eligibility'],['Which age group should I choose?','ages'],['How many events can I enter?','limits'],
   ['How does anonymous judging work?','judging'],['Who advances to the finale?','finale'],['How are points awarded?','points'],
   ['What happens if I run over time?','time'],['How do I appeal a result?','appeals'],
   ['Where do I find my registered programs?','candidate']
  ]:[
   ['Eligibility','eligibility'],['Age groups and proof of age','ages'],['Entry limits','limits'],['Pre-finales and qualification','finale'],
   ['Anonymous judging','judging'],['Grades and points','points'],['Time penalties','time'],['Appeals','appeals']
  ];
  display(faq?'open-book':'manuscript',faq?'Search the festival guide or choose a question below.':'Browse festival rules and check the program guide for individual event requirements.',
   `<div class="infoQuestions">
    <label>${portalIcon('search',20)}<input type="search" aria-label="Search ${faq?'questions':'rules'}" placeholder="Search ${faq?'questions':'rules'}…"></label>
    ${labels.map(([title,key],i)=>`<details ${!faq&&i===0?'open':''}><summary>${title}${icon('plus')}</summary>
     <p>${festivalRules[key]||'Look up your chest number or scan the QR code on your pass in the <a href="#candidate">candidate portal</a>.'}</p></details>`).join('')}
    <p class="infoEmpty" role="status" hidden>No matches. Try “age”, “points” or “appeal”.</p></div>`,
   browse+link(faq?'rules':'faq',faq?'Rules & eligibility':'FAQ')+link('contact','Contact CDIC'));
  const search=root.querySelector('input'),items=[...root.querySelectorAll('details')];
  search.oninput=()=>{
   const term=search.value.toLowerCase().trim();
   items.forEach(item=>{item.hidden=!item.textContent.toLowerCase().includes(term)});
   root.querySelector('.infoEmpty').hidden=items.some(item=>!item.hidden);
  };
  return;
 }

 return mountPage(root,page,index,cdic,portalHeading)
}
// The footer uses the same cutouts as the daytime scene.
function setupFooter(){
 const footer=$('#footer'), scene=$('.skyline'), canvas=$('#signals'), ctx=canvas.getContext('2d');
 $('.night-stars').innerHTML=Array.from({length:65},(_,i)=>
  `<i style="left:${(i*37.7+1)%99}%;top:${(i*i*3.6+i*7.33+5)%83}%;animation-delay:-${i*.216}s"></i>`).join('');
 $('.village').innerHTML=palm(71,174,1.1)+palm(300,216,.75)+layer('campus',56,142,273,'campus')+
  layer('leaf-cluster',-2,227,144,'leaves')+layer('flowering-branch',322,215,83,'sprig')+layer('leaf-cluster',252,252,132,'leaves flip');
 $('.transmitter').innerHTML=palm(331,162,1.18)+layer('tower-athinhal',125,35,150,'steel')+
  layer('dish',211,104,54,'aerial')+layer('dish',143,142,42,'aerial flip')+
  layer('beacon-waves',156,18,88,'signal')+'<i class="beacon"></i><i class="wavefront"></i>'+
  layer('leaf-cluster',56,247,136,'leaves')+layer('leaf-cluster',147,279,99,'leaves')+layer('flowering-branch',216,217,98,'sprig')+
  layer('leaf-cluster',242,233,169,'leaves flip')+layer('hibiscus',241,277,55,'bloom');

 const beacon=$('.transmitter .beacon'), wave=$('.transmitter .wavefront');
 let drops=[],frame=0,last=0,xPrev=0,yPrev=0,w=0,h=0,skyH=0,resetId,burstId;
 function resize(){
  const ratio=Math.min(devicePixelRatio||1,2);
  w=footer.clientWidth;h=footer.clientHeight;skyH=scene.clientHeight;
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);drops=[];
 }
 new ResizeObserver(resize).observe(footer);resize();
 function stop(){
  clearTimeout(resetId);
  footer.classList.remove('transmitting');
  footer.style.setProperty('--dx','0px');footer.style.setProperty('--dy','0px');
 }
 function paint(now){
  frame=0;ctx.clearRect(0,0,w,h);
  if(paused||document.hidden){drops=[];return}
  drops=drops.filter(d=>now<d.start+d.life);
  for(const d of drops){
   const t=Math.max(0,(now-d.start)/d.life);
   const fade=(1-t)**1.4;
   if(d.kind==='signal'){
    const p=1-(1-t)**2;
    const arc=Math.min(85,w*.1,Math.min(d.y,d.ty)*.85);
    const x=d.x+(d.tx-d.x)*p, y=d.y+(d.ty-d.y)*p-Math.sin(Math.PI*p)*arc;
    ctx.fillStyle='#F5A21F';ctx.globalAlpha=1;
    ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#FFFFFF';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(x,y);
    for(let j=1;j<=12;j++){
     const a=Math.max(0,p-j*.013);
     ctx.lineTo(d.x+(d.tx-d.x)*a,d.y+(d.ty-d.y)*a-Math.sin(Math.PI*a)*arc);
    }
    ctx.stroke();
   }else if(d.kind==='ring'){
    ctx.globalAlpha=fade;ctx.strokeStyle=d.color;ctx.lineWidth=1.7;
    ctx.beginPath();ctx.arc(d.x,d.y,3+d.radius*t,0,Math.PI*2);ctx.stroke();
   }else{
    const x=d.x+d.vx*t,y=d.y+d.vy*t+18*t*t,r=d.radius*fade;
    ctx.globalAlpha=fade;ctx.fillStyle=d.color;ctx.beginPath();
    ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.quadraticCurveTo(x,y,x,y+r);
    ctx.quadraticCurveTo(x,y,x-r,y);ctx.quadraticCurveTo(x,y,x,y-r);ctx.fill();
   }
  }
  ctx.globalAlpha=1;
  if(drops.length)frame=requestAnimationFrame(paint);
 }
 const palette=['#F5A21F','#FFFFFF','#389AC4','#EF4E26'];
 function add(d){
  drops.push(d);if(drops.length>110)drops.shift();
  if(!frame)frame=requestAnimationFrame(paint);
 }
 function point(e){
  const box=footer.getBoundingClientRect();
  return [e.clientX-box.left,e.clientY-box.top];
 }
 function follow(e){
  if(paused||!e.isPrimary)return;
  const [x,y]=point(e),time=performance.now();
  const dx=x-xPrev,dy=y-yPrev;
  const inSky=y<=skyH;
  if(inSky){
   footer.classList.add('transmitting');
   if(Math.abs(dx)>2)footer.style.setProperty('--dir',dx<0?-1:1);
   const flightY=y<skyH*.34?y+34:y-35;
   footer.style.setProperty('--flyx',Math.max(34,Math.min(w-34,x))+'px');
   footer.style.setProperty('--flyy',Math.min(skyH-18,flightY)+'px');
  }else footer.classList.remove('transmitting');
  footer.style.setProperty('--dx',(x/w-.5)*24+'px');
  footer.style.setProperty('--dy',(y/h-.5)*16+'px');
  if(Math.hypot(dx,dy)>2){
   add({kind:'star',x,y,start:time,life:650,radius:Math.random()*5+4,vx:Math.random()*20-10,vy:Math.random()*20-18,color:palette[Math.floor(Math.random()*4)]});
   xPrev=x;yPrev=y;
  }
  if(time-last>135){
   add({kind:'ring',x,y,start:time,life:750,radius:inSky?42:20,color:'#389AC4'});last=time;
  }
  clearTimeout(resetId);
  if(e.pointerType==='touch')resetId=setTimeout(stop,1400);
 }
 footer.addEventListener('pointermove',follow,{passive:true});
 footer.addEventListener('pointerdown',follow,{passive:true});
 footer.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')stop()});
 footer.addEventListener('pointercancel',stop);
 scene.addEventListener('click',e=>{
  if(paused)return;
  const [x,y]=e.detail?point(e):[w/2,skyH*.63];
  const b=beacon.getBoundingClientRect(),f=footer.getBoundingClientRect();
  const tx=b.left-f.left+b.width/2,ty=b.top-f.top+b.height/2;
  const now=performance.now();
  add({kind:'signal',x,y,tx,ty,start:now,life:660});
  for(let i=0;i<3;i++)add({kind:'ring',x,y,start:now,life:860,radius:65+i*34,color:palette[i]});
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8,dist=36+Math.random()*74;
   add({kind:'star',x,y,start:now,life:1100,vx:dist*Math.cos(angle),vy:dist*Math.sin(angle),radius:6+Math.random()*7,color:palette[i%4]});
  }
  clearTimeout(burstId);scene.classList.remove('burst');
  void wave.offsetWidth;scene.classList.add('burst');
  burstId=setTimeout(()=>scene.classList.remove('burst'),1770);
 });
 reducedMotion.addEventListener('change',()=>{if(paused){stop();drops=[];scene.classList.remove('burst');ctx.clearRect(0,0,w,h)}});
}
setupFooter();

// The cover rotates about its spine. Paper is projected from curved strips,
// each with a different depth and a front and back illustration.
function makeCandidateBook(root, onClose) {
 const q=s=>root.querySelector(s);
 const book=q('.folio'), cover=q('.binding'), card=q('.chestCard'), ribbon=q('.bookmark');
 const turn=q('.turningPaper'),ctx=turn.getContext('2d'),left=q('.folioLeft');
 const coverTitle=q('.frontTitle'),close=q('.foldBook');
 const mobile=matchMedia('(max-width:820px)');
 const flip=createPhoneBook(book,()=>moving);
 function resize(){
  if(moving)settle();
  flip.sync(open);
  q('.chestForm input').placeholder=mobile.matches&&!phoneMode.matches?'Chest no.':'Chest number';
 }
 let open=false, moving=false, ticket=0, start=null, images=[], finished=null;
 const plates=[['Azhiyur','books'],['Athinhal','campus'],['Alakkode','microphone'],['Nandi','trophy']];
 // Decode the hidden page illustrations while the visitor sees the cover.
 const stamps=Array.from(book.querySelectorAll('.folioStamps img'));
 const paperCache=new Map();
 for(const img of stamps)img.decode().catch(()=>{});
 function artSheet(heading,picture,index){
  const key=picture+index;
  if(paperCache.has(key))return paperCache.get(key);
  const paper=document.createElement('canvas'),c=paper.getContext('2d');
  paper.width=440;paper.height=580;
  c.fillStyle=['#fff8da','#fffaee','#fff0cd','#fffbea'][index%4];
  c.fillRect(0,0,440,580);
  c.strokeStyle='#947954';c.lineWidth=1.8;
  c.strokeRect(21,18,398,544);
  c.strokeStyle='#b78d4a';c.strokeRect(26,23,388,534);
  c.textAlign='center';c.fillStyle='#231F20';c.font='900 14px Nunito, sans-serif';
  c.fillText('Thanafus 7.0   /   2026–27',220,70);
  c.font='48px "Yatra One", serif';c.fillText(heading,220,157);
  c.font='900 17px Nunito, sans-serif';c.fillText('·   '+String(index+1).padStart(2,'0')+'   ·',220,530);
  const img=stamps.find(el=>el.dataset.art===picture);
  function stamp(){
   if(!img?.naturalWidth)return;
   const s=Math.min(254/img.naturalWidth,223/img.naturalHeight);
   const w=img.naturalWidth*s,h=img.naturalHeight*s;
   c.drawImage(img,220-w/2,305-h/2,w,h);
   paperCache.set(key,paper);
  }
  if(img?.complete)stamp();
  else img?.addEventListener('load',stamp,{once:true});
  for(let i=0;i<3;i++){c.fillStyle='#cdb381';c.fillRect(90+i*13,447+i*14,260-26*i,1.8)}
  return paper;
 }
 function sizePaper(){
  const w=book.offsetWidth,h=book.offsetHeight,d=Math.min(mobile.matches?1.25:1.5,devicePixelRatio||1);
  turn.width=Math.round(2.4*w*d);turn.height=Math.round(1.56*h*d);
  ctx.setTransform(d,0,0,d,turn.width/2,turn.height/2);
  return [w,h];
 }
 function leaf(p,index,w,h){
  // Project points along the bent sheet through a perspective camera above the book.
  const rad=Math.PI*p, curve=.51*Math.sin(rad),N=p<=0?1:Math.min(64,Math.ceil(w/6));
  const prev=images[index],back=images[(index+1)%images.length];
  let x=0,z=0,u=0,y=h*.492;
  for(let k=0;k<N;k++){
   const angle=rad+curve*(1-(2*k+1)/N);
   x+=w*.986*Math.cos(angle)/N;z+=w*.986*Math.sin(angle)/N;
   const scale=1/(1-z/(w*3.8)),v=x*scale,half=h*.492*scale;
   const a=Math.min(u,v),width=Math.abs(v-u)+1,b=Math.max(half,y);
   const front=v>=u, tex=front?prev:back;
   const sx=tex.width*(front?k:N-k-1)/N;
   ctx.drawImage(tex,sx,0,tex.width/N,tex.height,a,-b,width,2*b);
   if(p>0){
    const darkness=Math.sin(rad)*(.04+.22*(1-Math.abs(Math.cos(angle)))+.09*k/N);
    ctx.fillStyle='rgba(81,51,30,'+darkness+')';ctx.fillRect(a,-b,width,2*b);
   }
   u=v;y=half;
  }
  ctx.fillStyle='#604226';ctx.fillRect(u,-y,1.1,2*y);
 }
 function render(time,opening,dims,count){
  const [w,h]=dims;
  ctx.clearRect(-w*1.3,-h*.8,w*2.6,h*1.6);
  const seconds=opening?time:time+.44;
  if(opening){
   const progress=clamp((seconds-.06)/.77);
   const v=progress*progress*(3-2*progress);
   book.style.setProperty('--opening',v);
   cover.style.setProperty('--hinge',(-179.95*v)+'deg');
   left.style.visibility=v>=.99?'visible':'hidden';
   cover.style.zIndex=v<.5?'7':'2';
   cover.style.visibility=v===1?'hidden':'visible';
   cover.style.setProperty('--dim',.24*Math.sin(v*Math.PI));
  }
  const leaves=[];
  for(let i=0;i<count;i++){
   const p=clamp((seconds-.44-i*(opening?.20:.15))/(opening?.82:.66));
   if(p===1)continue;
   const a=(1-Math.cos(p*Math.PI))*.5;
   leaves.push({a,i});
   if(p===0)break;
  }
  leaves.sort((a,b)=>Math.sin(a.a*Math.PI)-Math.sin(b.a*Math.PI));
  for(const {a,i} of leaves)leaf(a,i,w,h);
 }
 function settle(){
  cancelAnimationFrame(ticket);
  moving=false;
  book.classList.toggle('unbound',open);
  book.classList.remove('turning');
  book.style.setProperty('--opening',open?'1':'0');
  cover.style.setProperty('--hinge',open?'-179.95deg':'0deg');
  cover.style.visibility=open?'hidden':'visible';
  cover.style.zIndex=open?'2':'7';
  left.style.visibility=open?'visible':'hidden';
  turn.hidden=true;
  images=[];turn.width=turn.height=1;
  card.inert=!open;left.inert=!open;cover.inert=open;ribbon.inert=false;
  ribbon.setAttribute('aria-expanded',String(open));
  ribbon.setAttribute('aria-label',open?'Close candidate book':'Pull the ribbon to open the candidate book');
  close.hidden=!open;
  flip.sync(open);
  const done=finished;finished=null;
  if(done)done();
 }
 function play(direction,done,gate=0){
  if(moving)settle();
  const opening=direction!=='next',reverse=direction==='close';
  if(opening)open=!reverse;
  // A tall score card can leave the shorter cover above the viewport.
  if(scrollY>0 && (opening || phoneMode.matches))window.scrollTo({top:0,behavior:reverse||paused?'instant':'smooth'});
  moving=true;finished=done;
  if(paused){settle();return}
  book.classList.add('turning');
  close.hidden=true;card.inert=true;left.inert=true;cover.inert=true;ribbon.inert=true;
  if(phoneMode.matches){flip.play(direction,settle);return}
  turn.hidden=false;
  const dims=sizePaper(),count=opening?4:3;
  const duration=opening?1.89:.98;
  const order=opening?plates:[plates[gate],plates[(gate+1)%3],plates[3]];
  images=order.map(([label,img],i)=>artSheet(label,img,i));
  const paint=t=>render(reverse?duration-t:t,opening,dims,count);
  paint(0);
  let first;
  function tick(now){
   first??=now;
   if(paused||now-first>=duration*1000){settle();return}
   paint((now-first)/1000);
   ticket=requestAnimationFrame(tick);
  }
  ticket=requestAnimationFrame(tick);
 }
 function focusTitle(){
  flip.focus();
  const rect=book.getBoundingClientRect();
  // Scrolling up expands the sticky header, so leave room for its full height.
  const bar=phoneMode.matches?parseFloat(getComputedStyle(sitebar).getPropertyValue('--bar'))||sitebar.offsetHeight:sitebar.offsetHeight;
  if(rect.top<bar+12||rect.top>innerHeight*.5)window.scrollBy({top:rect.top-bar-12,behavior:paused?'instant':'smooth'});
 }
 function openBook(){
  if(moving||open)return;
  play('open',focusTitle);
 }
 function closeBook(){
  if(moving||!open)return;
  const deferClear=phoneMode.matches;
  if(!deferClear)onClose();
  play('close',()=>{
   if(deferClear){onClose();flip.sync(false)}
   coverTitle.focus({preventScroll:true})
  });
 }
 function toggle(){if(open)closeBook();else openBook()}
 cover.onclick=openBook;
 close.onclick=closeBook;
 ribbon.onclick=e=>{if(e.detail===0)toggle()};
 ribbon.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||moving)return;
  ribbon.setPointerCapture(e.pointerId);start=e.clientY;
  book.classList.add('pulling');
 };
 ribbon.onpointermove=e=>{
  if(start===null||!e.isPrimary)return;
  const last=Math.max(0,Math.min(e.clientY-start,68));
  ribbon.style.setProperty('--pull',last+'px');
  book.style.setProperty('--tip',Math.min(last/16,4)+'deg');
 };
 function release(){
  start=null;book.classList.remove('pulling');ribbon.style.setProperty('--pull','0px');book.style.setProperty('--tip','0deg');
 }
 ribbon.onpointerup=e=>{
  if(start===null||!e.isPrimary)return;
  const moved=e.clientY-start;
  release();if(moved>-9)toggle();
 };
 ribbon.onpointercancel=release;
 ribbon.onlostpointercapture=release;
 function key(e){
  if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  if(moving){settle();return}
  if(open&&q('.chestReader').hidden)closeBook();
 }
 resize();
 mobile.addEventListener('change',resize);
 phoneMode.addEventListener('change',resize);
 document.addEventListener('keydown',key);
 settle();
 return {
  open:openBook,
  reveal(gate=0){
   // A direct candidate link may resolve while the cover is still opening.
   if(moving && open)return
   if(open)play('next',focusTitle,gate);else openBook()
  },
  destroy(){flip.cancel();phoneMode.removeEventListener('change',resize);cancelAnimationFrame(ticket);document.removeEventListener('keydown',key);mobile.removeEventListener('change',resize);paperCache.clear();images=[]}
 };
}

function renderCandidate(root,initialChest='') {
 const still=(name,css)=>portalImage(name,css);
 const landmark=cdic.gateways.map((g,i)=>`<span class="folioSlot" data-station="${i}">${g.name}</span>`).join('');
 root.innerHTML = `
  <section class="chestView" aria-label="Candidate book">
   <div class="folioSky" aria-hidden="true">
    ${still('cloud','fc1')+still('cloud','fc2')+still('cloud','fc3')+still('flying-bird-gold','fb1')+still('flying-bird-coral','fb2')}
   </div>
   <div class="folio">
    <div class="folioStamps" hidden>${['books','campus','microphone','trophy'].map(n=>'<img alt="" data-art="'+n+'" src="'+portalAsset(n+'.webp')+'">').join('')}</div>
    <div class="folioBits" aria-hidden="true">${still('fountain-pen','folioPen')+still('sparkle','sparkleA')+still('sparkle','sparkleB')+still('sparkle','sparkleC')+still('lotus','folioFlower')}</div>
    <div class="binderLoops" aria-hidden="true">${'<i></i>'.repeat(8)}</div>
    <div class="bookTabs" role="group" aria-label="Candidate pages">
     <button type="button"><span>01</span> Profile</button><button type="button"><span>02</span> Results</button>
    </div>
    <div class="mobileLeaf" aria-hidden="true" hidden>${still('open-book','pageIllustration')}<b>Thanafus 7.0</b></div>
    <div class="folioLeft leafBase">
     <div class="folioBrand">Thanafus 7.0</div>
     <div class="folioIntro">Candidate Portal</div>
    <div class="chestArt" aria-hidden="true">
      ${portalImage('sun','chestSun') + portalImage('cloud','chestCloud') + portalImage('cloud','chestWisp')}
      ${portalImage('tower-azhiyur','chestTower') + portalImage('dish','chestDish') + portalImage('beacon-waves','chestWaves')}
      ${portalImage('palm-trunk','chestTrunk') + portalImage('palm-crown','chestPalm')}
      ${portalImage('flowering-branch','chestFlower') + portalImage('leaf-cluster','chestLeaves')}
      <span>${portalImage('phone','chestPhone')}${portalImage('nav-candidate','phoneIdentity')}<b>ID</b></span>
      <div class="folioPass" hidden>${still('nav-candidate','passImage')}<b></b></div>
      ${portalImage('books','chestBooks') + portalImage('verify','chestLens')}
      ${portalImage('lotus','chestLotus') + portalImage('flying-bird-gold','chestBird')}
      <svg class="chestInk" viewBox="0 0 500 400" fill="none"><path d="M18 365H481M48 374H178M329 375H439M293 381H390" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>
    </div>
      <div class="folioGates">${landmark}</div>
      <div class="pageEnd">Unlimited Data · 1G Support</div>
      <button type="button" class="mobileResults">View results <span aria-hidden="true">↑</span></button>
    </div>
    <div class="leafBase folioRight">
     <div class="chestCard" inert>
      <div class="chestBadge">Candidate portal</div>
      <h2 id="chestTitle" tabindex="-1">Chest number</h2>
      <div class="chestStart">
        <p>Find your registered programs and results.</p>
        <form class="chestForm">
          <label>${portalIcon('search')}<input aria-label="Chest number" type="text" enterkeyhint="search" placeholder="Chest number" required maxlength="38" spellcheck="false" autocapitalize="characters" autocomplete="off"></label>
          <p class="chestError" role="status" hidden></p>
          <button class="chestPrimary" type="submit">Search ${portalIcon('arrow')}</button>
        </form>
        <div class="chestDivider">OR</div>
        <button type="button" class="chestScan">${portalIcon('camera')} Scan QR code</button>
      </div>
      <div class="chestReader" hidden>
        <p>Point your camera at the QR code on your pass.</p>
        <div class="chestFinder" hidden><video autoplay playsinline muted></video></div>
        <p class="chestMessage" role="status"></p>
        <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
        <button type="button" class="chestPrimary chestUpload">Choose QR image</button>
        <button type="button" class="chestReturn">${portalIcon('close')} Back to search</button>
      </div>
      <div class="chestResult" hidden></div>
     </div>
     <span class="pageEnd folioNum">02</span>
    </div>
    <canvas class="turningPaper" aria-hidden="true" hidden></canvas>
    <div class="binding">
     <div class="coverBack"></div>
     <div class="coverFace">
      <span class="bookSpine" aria-hidden="true"></span>
      <div class="coverInset">
       <div class="coverBrand">Thanafus 7.0</div>
       <h2 class="frontTitle" tabindex="-1">Candidate<br>Book</h2>
       <div class="coverArt" aria-hidden="true">
        ${still('sun','bookSun')+still('cloud','bookCloud')+still('flying-bird-coral','bookBird')}
        <span class="bookAntenna">${still('tower-athinhal','bookMast')+still('beacon-waves','bookAir')}</span>
        ${still('dish','bookDish')}
        ${still('palm-trunk','bookTrunk')+still('palm-crown','bookPalm')+still('campus','bookCampus')+still('first-generation','bookBadge')}
        ${still('flowering-branch','bookBranch')+still('leaf-cluster','bookLeaves')+still('books','bookPile')+still('open-book','bookOpen')}
       </div>
       <div class="edition">CDIC　◆　2026–27</div>
      </div>
     </div>
    </div>
    <button class="bookmark" type="button" aria-controls="chestTitle" title="Pull or tap the ribbon">
     <svg class="ribbonArt" viewBox="0 0 54 105" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 0H52V102L27 85 2 102Z" fill="#EF4E26" stroke="#231F20" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M7 0V92L27 79 47 92V0" fill="none" stroke="#ffe29d" stroke-width="1.6" stroke-dasharray="4 3"/>
      <path d="M2 0H52V24L2 34Z" fill="#741739" opacity=".37"/>
      <path class="ribbonTip" d="M27 43V67M17 57L27 67 37 57" fill="none" stroke="white" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
     </svg>
    </button>
    <button type="button" class="pullNote">Pull the ribbon to open <svg viewBox="0 0 64 33" aria-hidden="true"><path d="M2 26Q44 36 56 5M43 11L57 4 60 19" stroke="currentColor" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button type="button" class="foldBook" hidden>${portalIcon('close',16)} Close book</button>
   </div>
  </section>`;
 const card = root.querySelector('.chestCard');
 const el = selector => card.querySelector(selector);
 const title=el('#chestTitle'), form=el('.chestForm'), field=el('.chestForm input'), error=el('.chestError');
 const detachSearchDock=attachSearchDock(field,$('.quickNav'))
 const reader=el('.chestReader'), result=el('.chestResult'), video=el('video'), message=el('.chestMessage'), file=el('[type=file]');
 const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
 let stream, timer, epoch=0, record, request=0, activeId=''
 const folio=root.querySelector('.folio')
 const identity=document.createElement('div')
 identity.className='identitySheet'
 root.querySelector('.mobileResults').before(identity)
 function clearProfile(){
   request++
   activeId=''
   record?.destroy()
   record=null
   folio.classList.remove('hasRecord')
 }
 const book=makeCandidateBook(root,()=>{
  stop();field.value='';error.hidden=true;
  if(location.hash!=='#candidate')history.replaceState(null,'','#candidate');
  panel(el('.chestStart'),'Chest number');
 });
 root.querySelector('.pullNote').onclick=book.open;
 function station(i){
  const phone=root.querySelector('.chestArt>span'),pass=root.querySelector('.folioPass');
  phone.hidden=i>=0;pass.hidden=i<0;
  root.querySelector('.chestTower').src=portalAsset(gateways[Math.max(i,0)].img+'.webp');
  root.querySelectorAll('.folioSlot').forEach((tag,n)=>tag.classList.toggle('stampOn',n===i));
  pass.querySelector('b').textContent=i<0?'':field.value;
  root.querySelector('.folioNum').textContent=i>=0?'0'+(4+i*2):'02';
 }
 function stop(){
   epoch++;
   clearTimeout(timer);
   stream?.getTracks().forEach(track=>track.stop());
   stream=null;
   video.srcObject=null;
   el('.chestFinder').hidden=true;
 }
 function panel(node,heading){
   stop();reader.querySelector('.chestScan')?.remove();
   for (const part of [el('.chestStart'),reader,result]) part.hidden=part!==node;
   title.textContent=heading;
   if(node!==result){clearProfile();station(-1)}
 }
 function reset(text=''){
   panel(el('.chestStart'),'Chest number');
   error.hidden=!text;
   error.textContent=text;
   if(!text){
     field.value=''
     history.replaceState(null,'','#candidate')
     book.reveal()
   }
   else{field.focus({preventScroll:true});field.select()}
 }
 async function lookup(raw,update=false){
   const id=chestNumber(raw)
   if(!id){reset('Please enter a valid chest number.');return}
   stop()
   const version=++request
   field.value=id
   if(!update){error.textContent='Looking up your chest number…';error.hidden=false}
   if(cdic.status!=='ready')await refreshFestival()
   if(version!==request)return
   if(cdic.status!=='ready'){reset('Could not reach the festival service. Please try again.');return}
   // The ID card prints two numbers: the chest number and the student's own code (HFZ113).
   const matches=cdic.participants.filter(p=>p.chestNumber?.trim().toUpperCase()===id||p.codeLetter?.trim().toUpperCase()===id)
   if(matches.length!==1){
     reset(matches.length?'This number is shared. Please contact the festival desk.':'No candidate found for this chest number.')
     return
   }
   const person=matches[0]
   // Start the animation, photo, QR and score request together.
   const details=candidateDetails(person).catch(()=>null)
   if(update && record){record.show(cdic,person,details);return}
   const gateway=Math.max(0,gateways.findIndex(g=>g.colleges.some(c=>c.id===person.collegeId)))
   activeId=id
   panel(result,'Score card')
   station(gateway)
   folio.classList.add('hasRecord')
   history.replaceState(null,'','#candidate/'+encodeURIComponent(person.chestNumber))
   record??=mountBook(identity,result,()=>reset())
   record.show(cdic,person,details)
   book.reveal(gateway)
 }
 form.onsubmit=e=>{e.preventDefault(); void lookup(field.value)};
 field.oninput=()=>{request++;error.hidden=true};
 el('.chestReturn').onclick=()=>reset();
 let jsQR
 async function loadScanner(){
   jsQR??=(await import('jsqr')).default
 }
 function readFrame(source, width, height, limit){
   const ratio=Math.min(1,limit/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*ratio));
   canvas.height=Math.max(1,Math.round(height*ratio));
   ctx.drawImage(source,0,0,canvas.width,canvas.height);
   const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
   return jsQR(frame.data,frame.width,frame.height)?.data?.trim();
 }
 function accept(text){
   const number=chestNumber(text)
   if(number){void lookup(number);return true}
   message.textContent='This code does not contain a chest number. Try a festival pass.';
   return false;
 }
 function scanFrame(token){
   if(epoch!==token) return;
   if(video.readyState>=2){
     try{
       const code=readFrame(video,video.videoWidth,video.videoHeight,720);
       if(code&&accept(code))return;
     }catch{
       stop(); message.textContent='Unable to read the camera. Choose a QR image or use your chest number.'; return;
     }
   }
   timer=setTimeout(()=>scanFrame(token),230);
 }
 el('.chestScan').onclick=async()=>{
   panel(reader,'Scan QR code');title.focus({preventScroll:true});
   message.textContent='Waiting for camera access…';
   const token=epoch;
   try{
     await loadScanner();
     if(token!==epoch)return;
     const feed=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
     if(token!==epoch){feed.getTracks().forEach(t=>t.stop());return}
     stream=feed;
     video.srcObject=stream;
     await video.play();
     if(token!==epoch)return;
     el('.chestFinder').hidden=false;
     message.textContent='Your camera feed stays on this device.';
     scanFrame(token);
   }catch{
     if(token!==epoch)return;
     stop(); message.textContent='Camera unavailable. Choose a QR image or enter your chest number.';
   }
 };
 el('.chestUpload').onclick=()=>file.click();
 file.onchange=async()=>{
   const imageFile=file.files?.[0]; file.value='';
   if(!imageFile)return;
   stop();
   const token=epoch;
   if(imageFile.size>12*1024*1024){message.textContent='Choose an image smaller than 12 MB.'; return}
   message.textContent='Reading QR image…';
   let image;
   try{
     await loadScanner();
     if(token!==epoch)return;
     image=await createImageBitmap(imageFile);
     if(token!==epoch)return;
     const text=readFrame(image,image.width,image.height,1280);
     if(text)accept(text);
     else message.textContent='No QR code found. Choose a clearer image.';
   }catch{
     if(token===epoch) message.textContent='Try a PNG or JPEG image of your pass.';
   }finally{image?.close()}
 };
 function onHide(){
   if(!document.hidden || reader.hidden)return;
   stop();
   message.textContent='Scan paused. Return to search to restart the camera.';
 }
 function onKey(e){if(e.key==='Escape'&&!reader.hidden)reset()}
 document.addEventListener('visibilitychange',onHide);
 document.addEventListener('keydown',onKey);
 window.addEventListener('pagehide',stop);
 if(initialChest==='scan'){
  panel(reader,'Scan QR code');
  const begin=document.createElement('button');begin.className='chestScan';begin.textContent='Start camera';
  begin.onclick=()=>{begin.remove();el('.chestScan').click()};
  reader.insertBefore(begin,el('.chestUpload'));
  book.open();
 }else if(initialChest){book.open();void lookup(String(initialChest))}
 return Object.assign(()=>{
   detachSearchDock()
   clearProfile()
   stop();
   book.destroy();
   document.removeEventListener('visibilitychange',onHide);
   document.removeEventListener('keydown',onKey);
   window.removeEventListener('pagehide',stop);
 },{refresh(){if(activeId)void lookup(activeId,true)}})
}
function renderStandings(root, page, gatewayIndex = -1, initialMode = 'table') {
  const score = page === 'scoreboard', teams = page === 'teams';
  const {gateways: groups, programs} = cdic;
  const colleges = groups.flatMap((g, index) => g.colleges.map(c => ({
    ...c, index
  })));
  const analytics = score && initialMode === 'analytics';
  let selected = groups[gatewayIndex] ? +gatewayIndex : score && !analytics ? 0 : -1;
  let mode = score && ['analytics','charts'].includes(initialMode) ? initialMode : 'table', term = '', sortKey = '', direction = 1;
  const title = teams
    ? [colleges.length + ' AFFILIATED INSTITUTIONS', 'Participating Colleges', 'Find your college by name, town or team code.', 'college']
    : analytics
    ? ['ANALYTICS  /  2026–27', 'Leaderboard Analytics', 'Compare points earned with the net score after penalties. Rankings stay within each gateway.', 'nav-scoreboard']
    : score
    ? ['STANDINGS  /  2026–27', 'Championship Leaderboard', 'Gateway standings include published points and deductions.', 'trophy']
    : ['COMPETITIONS  /  2026–27', 'Festival Results', 'Browse published results from the three pre-finale gateways.', 'radio'];

  const gatewayName = i => i < 0 ? 'All gateways' : 'Gateway ' + (i+1) + ' · ' + groups[i].name;
  const date = i => new Date(groups[i].date+'T12:00:00').toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric'});
  const gatewayButtons = (score && !analytics ? [0,1,2] : [-1,0,1,2]).map(i =>
    '<button data-st-gw="'+i+'" aria-pressed="'+(i===selected)+'">'+
    (i<0?'All gateways':'<span>Gateway '+(i+1)+' · </span>'+groups[i].name)+
    (teams||score?' <b>'+(i<0?colleges.length:groups[i].colleges.length)+'</b>':'')+'</button>').join('');
  const controls = [['table','Table','table'],['charts','Charts','chart']].map(([key,label,icon]) =>
    '<button data-st-mode="'+key+'" aria-pressed="'+(key===mode)+'">'+portalIcon(icon,16)+label+'</button>').join('');
  const links = analytics
    ? '<a class="st-link st-back" href="#scoreboard">'+portalIcon('arrow',17)+'Back to standings</a>'
    : '<div class="st-switch st-modes" role="group" aria-label="Leaderboard view">'+controls+
      '<a class="st-link" data-st-mode="analytics" href="#scoreboard/analytics">'+portalIcon('trophy',16)+'Deep analytics</a></div>';
  const search = '<label class="st-search">'+portalIcon('search',18)+'<input type="search" aria-label="Search colleges by name, town or code" placeholder="Search college, town or code…" autocomplete="off"></label>';
  root.innerHTML = '<div class="pagewrap">'+portalHeading(...title)+
    '<div class="st-board st-'+page+'"><div class="st-controls"><div class="st-switch st-groups" role="group" aria-label="Filter by gateway">'+gatewayButtons+'</div>'+
    (teams?search:score?links:'')+
    '</div><div class="st-body"></div></div></div>';

  const board = root.querySelector('.st-board');
  if (analytics) board.classList.add('st-analytics');
  const find = sel => board.querySelector(sel);
  const content = find('.st-body');
  const teamIcon = c => {
    const chip = ['#FFE1D6','#C9CDE2','#B9DCED','#F5A21F'][Math.abs(Number(c.code.slice(-3))||1)%4];
    return '<span class="st-team-icon" aria-hidden="true" style="--chip:'+chip+'"><span>'+c.name.slice(0,2).toUpperCase()+'</span>'+
      (teams ? portalImage('college','st-school') : '')+'</span>';
  };
  const toSearch = value => value.toLowerCase().replace(/[^a-z0-9]/g,'');
  const current = () => colleges.filter(c => selected < 0 || c.index === selected);
  function matching() {
    const q = toSearch(term);
    const filtered = current().filter(c => !term.trim() || (q && toSearch([c.name,c.town,c.code,c.gateway,c.shortName].join(' ')).includes(q)));
    if (sortKey) filtered.sort((a,b) => {
      if(sortKey==='name')return direction*a.name.localeCompare(b.name);
      if(sortKey==='medals')return direction*(a.medals[0]-b.medals[0] || a.medals[1]-b.medals[1] || a.medals[2]-b.medals[2]);
      return direction*(a[sortKey]-b[sortKey]);
    });
    return filtered;
  }
  const profile = collegePath;
  function renderCards(rows) {
    return '<div class="st-cards">'+rows.map((c,i) =>
      '<a class="st-card" data-st-college="'+c.code+'" href="'+profile(c)+'" data-region="'+c.index+'" style="--n:'+Math.min(i,8)+'">'+
      '<span class="st-card-top">'+teamIcon(c)+'<span><b>'+c.code+'</b><small>'+c.town+'</small></span>'+
      '<span class="st-tag" title="'+gatewayName(c.index)+'"><span>G'+(c.index+1)+'</span> '+groups[c.index].name+'</span></span>'+
      '<strong>'+c.name+'</strong><span class="st-card-foot"><span>'+c.artists+' artists · '+c.total+' pts</span><span>View team '+portalIcon('arrow',16)+'</span></span></a>').join('')+'</div>';
  }
  // Keep the podium independent of table filters.
  function podium() {
    const labels = current().filter(c=>c.earned>0).slice(0,3);
    if (!labels.length) return '<p class="st-note">Podium positions will appear when points are awarded.</p>'
    return '<div class="st-podium" aria-label="Leading colleges in this gateway">'+labels.map((n,i)=>
      '<a class="st-place" href="'+profile(n)+'" style="--n:'+i+'"><div class="st-medal" aria-hidden="true"><svg viewBox="0 0 70 84">'+
      '<path fill="#ff5e59" stroke="#231F20" stroke-width="1.9" stroke-linejoin="round" d="M17 44 8 81l15-8 8 10 7-38ZM52 44l10 37-15-8-8 10-7-38Z"/>'+
      '<circle cx="35" cy="32" r="30" fill="currentColor" stroke="#231F20" stroke-width="2"/><circle cx="35" cy="32" r="25" fill="none" stroke="#231F20" stroke-width="1.5"/>'+
      '<path stroke="#fff" opacity=".64" d="M10 29A25 25 0 0 1 32 7" fill="none" stroke-width="3"/>'+
      '<text x="35" y="44" text-anchor="middle" fill="#231F20">'+(i+1)+'</text></svg>'+portalImage('sparkle','st-medal-glint')+'</div>'+
      '<div><strong>'+n.shortName+'</strong><small>#'+n.rank+' · '+n.total+' pts</small></div></a>').join('')+'</div>';
  }
  function heading(key,label,klass='') {
    const active = sortKey===key;
    return '<th scope="col" class="'+klass+'" aria-sort="'+(active?(direction===1?'ascending':'descending'):'none')+'"><button data-st-sort="'+key+'">'+label+
      '<svg viewBox="0 0 12 14" aria-hidden="true" fill="currentColor"><path d="M1 6L6 1 11 6Z" opacity="'+(active&&direction<0?.2:1)+'"/><path d="M1 8L6 13 11 8Z" opacity="'+(active&&direction>0?.2:1)+'"/></svg></button></th>';
  }
  function renderTable(rows) {
    return '<div class="st-table"><table aria-label="'+gatewayName(selected)+' standings"><thead><tr>'+
      heading('rank','Rank')+'<th class="st-move" scope="col">Move</th>'+heading('name','College')+
      heading('medals','Medals','st-awards')+heading('seniorPoints','Senior','st-senior')+heading('juniorPoints','Junior','st-junior')+
      heading('generalPoints','General','st-general')+heading('earned','Earned','st-earned')+heading('penalty','Penalty','st-penalty')+heading('total','Total')+
      '</tr></thead><tbody>'+rows.map(c=>
      '<tr><td><span aria-label="Rank '+c.rank+'">#'+c.rank+'</span></td><td class="st-move">'+(c.previous&&c.previous!==c.rank?(c.previous>c.rank?'↑ ':'↓ ')+Math.abs(c.previous-c.rank):'—')+'</td>'+
      '<td><a data-st-college="'+c.code+'" href="'+profile(c)+'">'+teamIcon(c)+'<span>'+c.name+'<small>'+c.code+'</small></span></a></td>'+
      '<td class="st-awards"><div>'+c.medals.map((m,i)=>'<span aria-label="'+m+' '+['gold','silver','bronze'][i]+'">'+m+'</span>').join('')+'</div></td>'+
      '<td class="st-senior">'+c.seniorPoints+'</td><td class="st-junior">'+c.juniorPoints+'</td><td class="st-general">'+c.generalPoints+'</td>'+
      '<td class="st-earned">'+c.earned+'</td><td class="st-penalty">'+c.penalty+'</td><td>'+c.total+'</td></tr>').join('')+'</tbody></table></div>';
  }
  function updateList() {
    const rows = matching();
    find('.st-count').textContent = rows.length+' of '+current().length+' colleges';
    const download = find('[data-st-save]');
    if (download) download.disabled = !rows.length;
    find('.st-list').innerHTML = !rows.length
      ? '<div class="st-empty"><strong>No matching colleges</strong><button class="st-link" data-st-clear>Clear search '+portalIcon('close',16)+'</button></div>'
      : teams ? renderCards(rows) : renderTable(rows);
  }
  function exportTable() {
    const strip = str => '"'+String(str??'').replaceAll('"','""')+'"';
    const csv = [['Code','College','Town','Rank','Gold','Silver','Bronze','Senior','Junior','General','Earned','Penalty','Total'], ...matching().map(c =>
      [c.code,c.name,c.town,c.rank,...c.medals,c.seniorPoints,c.juniorPoints,c.generalPoints,c.earned,c.penalty,c.total])].map(row => row.map(strip).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    link.download = 'thanafus-'+groups[selected].name.toLowerCase()+'-standings.csv';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),2000);
  }
  function renderList() {
    content.innerHTML = (score?podium():'')+
      '<div class="st-list-bar">'+(score?search:'')+'<span class="st-count" role="status"></span>'+
      (score?'<button class="st-link" data-st-save>'+portalIcon('download',17)+' Export CSV</button>':'')+
      '</div><div class="st-list"></div>';
    find('input').value=term;
    updateList();
  }
  function bars(values, total) {
    return values.map(([label,n],i)=>'<div class="st-bar" style="--n:'+i+'"><span>'+label+'</span><b>'+n+'</b><div><i style="width:'+(100*n/total)+'%"></i></div></div>').join('');
  }
  function comparison() {
    // Cycle through gateways for the all-gateway preview. No score ranks exist yet.
    const rows = current();
    if (selected < 0) {
      const order = new Map(groups.flatMap(g=>g.colleges.map((c,i)=>[c.code,i])));
      rows.sort((a,b)=>order.get(a.code)-order.get(b.code));
    }
    const sample = rows.slice(0,10);
    const metrics = analytics ? [['earned','Earned'],['total','Net']] : [['total','Net']];
    const max = Math.max(1, ...rows.map(c=>Math.max(c.total,c.earned)));
    const label = analytics ? 'Earned vs net points' : 'Live points comparison';
    const band = (c,[key,name]) => `
      <span class="st-track st-${key}" aria-label="${name} points ${c[key]}">
        <span class="st-scale" aria-hidden="true"><i style="width:${100*c[key]/max}%"></i></span>
        <b>${c[key]}</b>
      </span>`;
    const link = selected < 0 ? '#teams' : '#teams/'+selected;
    return `<section class="st-compare" aria-labelledby="st-heading">
      <div class="st-topline">
        <div>
          <div class="p-eyebrow">Top 10 colleges · ${selected<0?'All gateways':groups[selected].name}</div>
          <h2 id="st-heading">${label}</h2>
        </div>
        <div class="st-legend">${metrics.map(([key,name])=>'<span class="st-'+key+'">'+name+' points</span>').join('')}</div>
      </div>
      <p class="st-note">Rankings are calculated separately for each gateway.</p>
      <div class="st-tracks">
        ${sample.map((c,i)=>`<a data-st-college="${c.code}" href="${profile(c)}" aria-label="${c.name}, ${gatewayName(c.index)}, ${metrics.map(([key,name])=>name+' points '+c[key]).join(', ')}" style="--n:${i}">
          <span class="st-route-badge" data-region="${c.index}">G${c.index+1}</span>
          <span class="st-name">${c.shortName}</span>
          <span>${metrics.map(key=>band(c,key)).join('')}</span>
          ${portalIcon('arrow',16)}
        </a>`).join('')}
      </div>
      <div class="st-bottomline"><a href="${link}">View all ${rows.length} colleges ${portalIcon('arrow',16)}</a>
      <a href="#rules">Scoring rules ${portalIcon('about',16)}</a></div>
    </section>`;
  }
  function renderCharts() {
    const count=current().length;
    const suffix=selected<0?'':'/'+selected;
    if (analytics) find('.st-back').href='#scoreboard'+suffix;
    const byAge = ['Junior','Senior','General'].map(a=>[a,programs.filter(p=>p.age===a.toLowerCase()).length]);
    const stage = programs.filter(p=>p.stageType==='stage').length;
    content.innerHTML=(analytics?'':podium())+comparison()+
      '<div class="st-data"><div class="st-summary"><span>'+gatewayName(selected)+(selected<0?'':' · '+date(selected))+'</span>'+
      '<strong>'+count+' colleges</strong><span>'+programs.filter(p=>p.published).length+' of '+programs.length+' results published</span>'+
      '<a href="#results'+suffix+'" class="st-link">View results '+portalIcon('arrow',16)+'</a></div>'+
      (mode==='charts'?
      '<div><h3>Colleges by gateway</h3>'+bars(groups.map(g=>[g.name,g.colleges.length]),colleges.length)+'<p>Share of all '+colleges.length+' participating colleges.</p></div>'+
      '<div><h3>Programs by category</h3>'+bars(byAge,programs.length)+'<button class="st-link" data-programs>Explore programs '+portalIcon('arrow',16)+'</button></div>':
      '<div><h3>Program breakdown</h3>'+bars([['Stage',stage],['Off-stage',programs.length-stage]],programs.length)+
      '<button class="st-link" data-programs>Explore programs '+portalIcon('arrow',16)+'</button></div>'+
      '<div><h3>Gateway participation</h3><dl>'+[['Share of colleges',+(count*100/colleges.length).toFixed(1)+'%'],['Colleges with points',current().filter(c=>c.total>0).length+' / '+count],['Medals awarded',current().reduce((sum,c)=>sum+c.medals.reduce((a,b)=>a+b,0),0)],['Points leader',selected<0?'By gateway':current().find(c=>c.total>0)?.shortName||'Pending'],['Finalists per program',selected<0?groups.length*3:3]].map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+n+'</dd></div>').join('')+'</dl></div>')+
      '</div>';
  }
  function populate() {
    if (mode==='table') renderList();
    else renderCharts();
  }
  board.addEventListener('input', e => {
    if(e.target.matches('.st-search input')){term=e.target.value;updateList();}
  });
  board.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-st-gw') || b.hasAttribute('data-st-mode')) {
      b.parentElement.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',btn===b));
      if (b.hasAttribute('data-st-gw')) {
        selected = +b.dataset.stGw;
      } else mode=b.dataset.stMode;
      const view = score && mode!=='table' ? '/'+mode : '';
      try { history.replaceState(history.state,'','#'+page+view+(selected<0?'':'/'+selected)); } catch {}
      populate();
    } else if (b.hasAttribute('data-st-clear')) {
      term = find('input').value = ''; updateList();find('input').focus();
    } else if (b.hasAttribute('data-st-save')) exportTable();
    else if (b.hasAttribute('data-st-sort')) {
      const key = b.dataset.stSort;
      direction=key===sortKey?-direction:['name','rank'].includes(key)?1:-1;
      sortKey=key;
      updateList();
      find('[data-st-sort="'+key+'"]').focus({preventScroll:true});
    }
  });
  populate();
}
function campusScene(index) {
 const place = (name,x,y,width,anim='') =>
  '<span class="cs-layer" style="left:'+x/4.2+'%;top:'+y/2.8+'%;width:'+width/4.2+'%">'+portalImage(name,anim)+'</span>';
 const tower = gateways[index] || gateways[0];
 return '<div class="campusScene" aria-hidden="true">'+
  place('sun',92,29,107,'cs-rise')+
  place('cloud',15,24,75,'cs-drift')+
  place('cloud',246,49,72,'cs-drift cs-far')+
  place('flying-bird-coral',212,16,59,'cs-bird')+
  place('campus-hills',0,0,420)+
  place('palm-trunk',64,94,32)+place('palm-crown',4,37,132,'cs-fronds')+
  place(tower.img,288,31,102,'cs-tower')+
  place('dish',347,77,36)+place('dish',302,104,29,'cs-flip')+
  place('beacon-waves',309,19,61,'cs-signal')+
  place('palm-trunk',366,139,21,'cs-flip')+place('palm-crown',328,100,91,'cs-fronds cs-far')+
  place('campus-garden',0,0,420)+
  place('campus',89,63,232,'cs-building')+
  place('pennant',82,160,46,'cs-flag')+
  place('leaf-cluster',6,175,85,'cs-leaves')+
  place('flowering-branch',27,171,47,'cs-leaves')+
  place('leaf-cluster',72,199,47,'cs-flip')+
  place('leaf-cluster',298,183,82,'cs-flip')+
  place('leaf-cluster',350,188,61,'cs-leaves')+
  place('hibiscus',67,209,33,'cs-fronds')+
  place('hibiscus',340,208,34,'cs-fronds cs-far')+
  place('sparkle',242,87,13,'cs-star')+
  place('sparkle',193,45,10,'cs-star cs-far')+
 '</div>';
}

function renderSchool(root,page,id){
 const c=publicSchools.find(row=>row.id===id);
 if(!c){
  root.innerHTML='<div class="pagewrap">'+portalHeading('COLLEGE DIRECTORY','College not found','Check the college code or choose a college from the directory.','college')+'<a href="#teams" class="cta primary">Browse colleges</a></div>';
  return;
 }
 const g=gateways[c.index],count=g.colleges.length;
 const adjacent=step=>collegePath(g.colleges[(c.position+count+step)%count]);
 const arrow=portalIcon('arrow',17);
 const medal=(color,n,label)=>`<div class="medalTotal"><span style="--metal:${color}" aria-hidden="true">${n}</span>${label}</div>`;
 document.title=c.name+' · Thanafus 7.0';
 root.innerHTML=`<div class="pagewrap cp">
  <div class="cp-nav">
   <a href="#teams">${arrow} All ${publicSchools.length} colleges</a>
   <div><a href="${adjacent(-1)}" aria-label="Previous college in ${g.name}">${arrow}</a>
    <span>${c.position+1} / ${count} · ${g.name}</span>
    <a href="${adjacent(1)}" aria-label="Next college in ${g.name}">${arrow}</a>
   </div>
  </div>
  <div class="cp-pass" data-region="${c.index}">
   <div class="cp-top">
    <div class="cp-title">
     <div class="cp-meta"><span>${c.code}</span><span>${portalIcon('shield',17)} Approved</span></div>
     <h1>${c.name}</h1>
     <p>${portalIcon('map',19)} ${c.town} <i></i> ${c.gateway}</p>
     <div class="cp-links"><a class="cta primary" href="#scoreboard/${c.index}">Scoreboard ${portalIcon('scoreboard',16)}</a>
     <button type="button" class="cta cp-copy">${portalIcon('share',17)} ${location.protocol==='file:'?'Copy code':'Copy link'}</button></div>
     <div class="cp-copied" role="status"></div>
    </div>
    <div class="cp-art">${campusScene(c.index)}</div>
   </div>
   <div class="cp-summary">
    <div><span>Gateway rank</span><strong>#${c.rank} <small>of ${count}</small></strong></div>
    <div><span>Net points</span><strong>${c.total} <small>pts</small></strong></div>
    <div><span>Contingent</span><strong>${c.artists} <small>artists</small></strong></div>
    <div><span>Medals</span><div class="cp-medals">
     ${medal('#ffcc2e',c.medals[0],'Gold')+medal('#e2e4ef',c.medals[1],'Silver')+medal('#ef9862',c.medals[2],'Bronze')}
    </div></div>
   </div>
  </div>
  <div class="cp-note">Ranks are calculated within each gateway. Earned ${c.earned} points · Penalty ${c.penalty} points.</div>
  <div class="cp-bottom">
   <button data-gate="${c.index}">${portalImage(g.img)}<span><small>${gatewayDate(g)} · Pre-finale</small>Explore ${g.name} tower</span>${arrow}</button>
   <a href="#teams/${c.index}">${portalImage('college')}<span><small>Gateway ${c.index+1} · ${count} colleges</small>Meet the other teams</span>${arrow}</a>
   <a href="#results/${c.index}">${portalImage('trophy')}<span><small>Results · ${g.name}</small>Festival results</span>${arrow}</a>
  </div>
 </div>`;
 const feedback=root.querySelector('.cp-copied');
 root.querySelector('.cp-copy').onclick=async()=>{
  const url=new URL(location.href);url.search='';url.hash=collegePath(c);
  const value=url.protocol==='file:'?c.code:url.href;
  try{
   await navigator.clipboard.writeText(value);
   feedback.textContent=url.protocol==='file:'?'College code copied.':'College link copied.';
  }catch{
   const box=document.createElement('input');box.readOnly=true;box.value=value;
   box.setAttribute('aria-label','Select and copy college link');
   feedback.replaceChildren(box);box.select();
  }
 };
}

// The phone dock already links to the main festival pages.
function renderFinder(root){
 const pages=[
  ['Gateway towers','gateways','tower-azhiyur','Home · Select a gateway'],
  ['Participating colleges','teams','college',publicSchools.length+' college profiles'],
  ['Program guide','programs/all','program-song',cdic.programs.length+' events · Rules and marks'],
  ['Candidate book','candidate','open-book','Chest number or QR code'],
  ['Scoreboard','scoreboard','nav-scoreboard','Standings by gateway'],
  ['Charts','scoreboard/charts','trophy','Top 10 points comparison'],
  ['Leaderboard analytics','leaderboard/analytics','nav-results','Earned and net points'],
  ['Results','results','nav-results','Published outcomes'],
  ['Schedule','schedule','pennant','Dates and pre-finales'],
  ['Live events','live','microphone','Stage announcements'],
  ['TV display','tv','radio','Standings and stage calls'],
  ['Kiosk','kiosk','verify','Find candidates, events and colleges'],
  ['Updates','updates','dish','Festival notices'],
  ['Downloads','downloads','books','Program guide and CSV templates'],
  ['Gallery','gallery','nav-gallery','Festival photos and artwork'],
  ['Competition rules','rules','manuscript','Eligibility, points and appeals'],
  ['Road to the finale','route','trophy','How to qualify'],
  ['Festival theme','theme','infinity','Unlimited Data · 1G Support'],
  ['About CDIC','about','campus','Thanafus 7.0'],
  ['Committees','committee','nav-teams','Gateway panels'],
  ['FAQ','faq','program-quiz','Frequently asked questions'],
  ['Contact','contact','nav-contact','Festival helpdesk'],
  ['Sign in','login','verify','Login help for five roles'],
  ['Forgot password','forgot-password','nav-candidate','Find your college code'],
 ];
 const colleges=publicSchools.map(c=>[c.name,collegePath(c).slice(1),'college',c.code+' · '+c.gateway,c.town+' '+c.shortName]);
 const events=cdic.programs.map(p=>[p.title,'programs/'+encodeURIComponent(p.code),programIcon(p,programArt[p.num-1]||'books'),p.code+' · '+(p.stageType==='stage'?'Stage':'Off-stage')+' · '+p.duration,p.age]);
 const sections=[['Pages',pages],['Colleges',colleges],['Programs',events]];
 const shortcuts=pages.filter(([,path])=>path==='programs/all'||path==='schedule');
 root.innerHTML=`<div class="pagewrap finder">
  ${portalHeading('Thanafus 7.0 · CDIC','Festival directory','Find a page, a college or an event by name or code.','verify')}
  <div class="finderTools"><label>${portalIcon('search',20)}<input type="search" placeholder="Search the festival" aria-label="Search the festival"></label>
   <div role="group" aria-label="Search in">${['All',...sections.map(([name])=>name)].map((name,i)=>`<button aria-pressed="${i===0}">${name}</button>`).join('')}</div>
  </div>
  <p class="findStatus" role="status"></p>
  <div class="findRows"></div>
 </div>`;
 const input=root.querySelector('.finderTools input'),buttons=[...root.querySelectorAll('.finderTools button')],rows=root.querySelector('.findRows');
 const description=root.querySelector('.pageHeading p'),desktopDescription=description.textContent;
 const detachSearchDock=attachSearchDock(input,$('.quickNav'));
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 let filter=0;
 function refresh(){
  const term=normalize(input.value),searching=!!input.value.trim();
  const compact=phoneMode.matches&&!filter&&!searching;
  let total=0;
  rows.innerHTML=sections.map(([name,entries],i)=>{
   if(filter&&filter!==i+1)return '';
   if(phoneMode.matches&&entries===pages){
    entries=shortcuts;
    if(!searching)return `<nav class="finderShortcuts" aria-label="Festival links">
     ${shortcuts.map(([title,path,img])=>`<a href="#${path}">${portalImage(img)}${title}</a>`).join('')}
    </nav>`;
   }
   const items=entries.filter(([title,,,meta,extra])=>!searching||term&&normalize([title,meta,extra].join(' ')).includes(term));
   total+=items.length;
   const shown=compact?items.slice(0,3):items;
   const more=shown.length<items.length?`<button data-filter="${i+1}" aria-label="View all ${items.length} ${name.toLowerCase()}">View all ${portalIcon('arrow',16)}</button>`:'';
   return items.length?`<section><h2>${name} <small>${items.length}</small>${more}</h2><div>
    ${shown.map(([title,path,img,meta],j)=>`<a href="#${path}" style="--step:${Math.min(6,j)}"><span>${portalImage(img)}</span><div><small>${meta}</small>${title}</div>${portalIcon('arrow')}</a>`).join('')}
   </div></section>`:'';
  }).join('');
  const status=root.querySelector('.findStatus');
  status.textContent=!total&&!compact?'No matches. Try a different name or code.':searching?total+(total===1?' match':' matches'):'';
  if(!total&&!compact){
   const clear=document.createElement('button');clear.textContent='Clear search';
   clear.onclick=()=>{input.value='';buttons[0].click();input.focus()};
   status.append(clear);
  }
 }
 function select(i){
  filter=i;
  buttons.forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
  refresh();
 }
 buttons.forEach((b,i)=>b.onclick=()=>select(i));
 rows.onclick=e=>{
  const more=e.target.closest('button[data-filter]');
  if(!more)return;
  const i=Number(more.dataset.filter);
  select(i);
  buttons[i].focus({preventScroll:true});
  input.scrollIntoView({block:'start',behavior:'instant'});
 };
 input.oninput=refresh;
 input.onkeydown=e=>{if(e.key==='Enter'&&rows.querySelectorAll('a').length===1)rows.querySelector('a').click()};
 function syncLayout(){
  buttons[1].hidden=phoneMode.matches;
  description.textContent=phoneMode.matches?'Find a college or program by name or code.':desktopDescription;
  select(phoneMode.matches&&filter===1?0:filter);
 }
 syncLayout();
 phoneMode.addEventListener('change',syncLayout);
 return ()=>{
  detachSearchDock();
  phoneMode.removeEventListener('change',syncLayout);
 };
}

const portalPaths={
 share:'M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 11l8-5M8 13l8 5',
 teams:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m2 4a5 5 0 0 1 4 5v1',
 scoreboard:'M10 5h11M10 12h11M10 19h11M3 3h1v4M3 10h2v1l-2 3h2M3 17h2v4H3m0-2h2',
 results:'M4 20v-7m8 7V3m8 17V8',candidate:'M16.3 7.1a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 1 1 8.6 0M4.5 21v-1.7a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5V21',
 downloads:'M12 3v12m-5-5 5 5 5-5M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5',
 gallery:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M11 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 21l10-10 6 6',
 about:'M12 6Q9 3 2 4v15q7-1 10 2 3-3 10-2V4Q15 3 12 6v15',
 contact:'M3 21l4-4h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2Z',

 login:'M14 4h6v16h-6M3 12h12m-5-5 5 5-5 5',logout:'M10 4H4v16h6m-2-8h13m-5-5 5 5-5 5',
 close:'M5 5 19 19M19 5 5 19',
 search:'M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 arrow:'M4 12h16m-7-7 7 7-7 7',table:'M3 3h18v18H3zM3 9h18M9 9v12',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0V3m0 2H2q0 8 5 7m11-7h4q0 8-5 7m-5 3v6m-5 0h10',
 camera:'M3 6h4l2-3h6l2 3h4v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 shield:'M12 2Q8 5 3.5 5v7Q4 18 12 22q8-4 8.5-10V5Q16 5 12 2m-4 10 3 3 5-6',
 map:'M12 22C-8 2 32-6 12 22ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 mail:'M2 5h20v14H2ZM2 6l10 7 10-7',
 phone:'M4 3h4l2 6-3 2q2 4 6 6l2-3 6 2v4q0 2-4 2C10 21 3 14 2 7q0-4 2-4Z',
 home:'M2 10 12 2 22 10M4 9v12h6v-7h4v7h6V9'
};
function portalIcon(name,size=18){
 const d=portalPaths[{chart:'results',download:'downloads'}[name]||name]||portalPaths.arrow;
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:${size}px;height:${size}px"><path d="${d}"/></svg>`;
}
function portalAsset(file){
 return typeof inlinePictures==='undefined'?'/festival/assets/'+file:inlinePictures[file];
}
function portalImage(name,cssClass=''){
 const file=name+'.webp';
 return `<img class="${cssClass}" decoding="async" src="${portalAsset(file)}" alt="">`;
}
function portalHeading(kicker,title,description,artName){
 return `<div class="pageHeading"><div><div class="p-eyebrow">${kicker}</div><h1>${title}</h1>${description?'<p>'+description+'</p>':''}</div>
 ${artName?`<div aria-hidden="true" class="pageArt">${portalImage('cloud','wisp')+portalImage(artName,'pageSubject')+portalImage('sparkle','spark1')+portalImage('sparkle','spark2')+portalImage('flying-bird-gold','pageBird')}</div>`:''}</div>`;
}
let pendingChest='',cleanupPage=null;
const publicLinks=['Teams','Scoreboard','Results','Candidate','Downloads','Gallery','About','Contact'];
// A single tapered ink stroke.
const inkDash='<svg class="inkDash" aria-hidden="true" viewBox="0 0 100 12" preserveAspectRatio="none"><path d="M1 9 Q33 -1 94 4 Q99 4.7 99 7 Q54 3 5 11 Z" fill="currentColor"/></svg>';
const linkMarkup=(name,label)=>`<a href="#${name}"><span>${label}</span>${inkDash}</a>`;
// The desktop bar and the phone shortcuts share the same routes and active state.
const menuLink=label=>linkMarkup(label.toLowerCase(),label);
const navPage=links=>'<div class="navGroup">'+links.map(menuLink).join('')+'</div>';
nav.innerHTML='<div class="quickNav">'+linkMarkup('gateways','Home')+
 '<div class="navWindow">'+navPage(publicLinks.slice(0,4))+navPage(publicLinks.slice(4))+'</div>'+
 '<button type="button" class="navSwitch"><i></i><i></i></button></div>'+
 `<button id="festivalMenu" type="button" data-hub aria-haspopup="dialog" aria-controls="festivalDialog" aria-expanded="false">
  <span class="menuLabel">More</span><svg class="moreChevron" aria-hidden="true" viewBox="0 0 16 16"><path d="m3 6 5 5 5-5" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"/></svg>
  ${inkDash}</button>`;
const syncDock=attachDock(nav.querySelector('.quickNav'));
const festivalMenu=$('#festivalMenu');
dialog.addEventListener('close',()=>{if(!dialog.open)festivalMenu.setAttribute('aria-expanded','false')});
$('.authLink').innerHTML='Login'+portalIcon('arrow',16);
nav.querySelectorAll('a,button').forEach((a,i)=>{
 a.style.setProperty('--i',i);
});
function repeatDash(el){
 if(!el||paused)return;
 el.getAnimations().forEach(a=>a.cancel());
 el.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],
  {duration:420,easing:'cubic-bezier(.45,0,.22,1)'});
}
function gotoAnchor(href){
 if(dialog.open)dialog.close();
 if(location.hash===href){routePage();repeatDash(nav.querySelector('[aria-current] .inkDash'))}
 else location.hash=href;
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');
 if(a&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&a.hash){
  e.preventDefault();gotoAnchor(a.hash);
 }
});
function renderAbout(root){
 root.innerHTML=`<div class="pagewrap aboutWrap">
 ${portalHeading('ABOUT Thanafus 7.0','Co-ordination of Darussalam Islamic Colleges (CDIC)','Jamia Darussalam Al Islamiyya, Nandi, hosts this biennial inter-collegiate fest for Hifz and Dawa institutions. The 2026–27 edition brings '+publicSchools.length+' colleges together across three pre-finale gateways.','campus')}
 <div class="aboutTopics">
 ${[
  ['tower-azhiyur','Three gateways','The first three places in each program at Azhiyur, Athinhal and Alakkode advance to the grand finale in Nandi.','<a href="#route">Road to the finale'],
  ['verify','Code-letter judging','Each entry uses an anonymous code. Judges assess performances without seeing the participant’s name or college.','<a href="#downloads">Read the guide'],
  ['microphone',cdic.programs.length+' programs','See the eligibility, time limits and judging criteria for each event.','<button data-programs>Browse programs']
 ].map(([img,title,copy,btn])=>`<article class="portalTile">${portalImage(img)}<h3>${title}</h3><p>${copy}</p>${btn} ${portalIcon('arrow',16)}${btn.startsWith('<a ')?'</a>':'</button>'}</article>`).join('')}
 </div>
 <a class="themeBanner" href="#theme">${portalImage('open-book')}<div><div class="p-eyebrow">Festival theme</div><h3>Unlimited Data · 1G Support</h3></div>${portalIcon('arrow',27)}</a></div>`;
}
function renderContact(root){
 root.innerHTML=`<div class="pagewrap">
 ${portalHeading('FESTIVAL SECRETARIAT','Contact &amp; Helpdesk','Reach CDIC by phone or email. Use the form to prepare an email to the festival secretariat.','radio')}
 <div class="helpGrid"><div class="addressList">
 ${[['map','Festival secretariat','Jamia Darussalam Al Islamiyya, Nandi, Calicut',''],['mail','Email','dsanandi@gmail.com','mailto:dsanandi@gmail.com'],['phone','Telephone','0496 2690391','tel:+914962690391']].map(([ic,l,t,url])=>`<div class="portalTile">${portalIcon(ic,25)}<div><small>${l}</small>${url?`<a href="${url}">${t}</a>`:t}</div></div>`).join('')}
 </div><form id="inquiry" class="portalTile"><h2>Contact the secretariat</h2>
 <label>Your name or college<input name="author" maxlength="100" required></label>
 <label>Your inquiry<textarea name="message" rows="4" maxlength="1200" required></textarea></label>
 <button class="cta primary">Open email app ${portalIcon('arrow')}</button></form></div></div>`
 const form=root.querySelector('form')
 form.onsubmit=e=>{
  e.preventDefault()
  location.href='mailto:dsanandi@gmail.com?subject=Thanafus%207.0&body='+encodeURIComponent(form.elements.message.value+'\n\n'+form.elements.author.value)
 }
}
function saveCSV(file,rows){
 const csv=rows.map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const u=URL.createObjectURL(new Blob(['\ufeff',csv,'\r\n'],{type:'text/csv;charset=utf-8;'}));
 const a=document.createElement('a');a.href=u;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
}
function renderDownloads(root){
 const files=[
 ['college','Pre-finale college list','CSV · '+publicSchools.length+' colleges','Codes, names, towns, gateways and dates.','Download CSV'],
 ['fountain-pen','Participant upload template','CSV · College leaders','A blank template for participant details.','Download CSV'],
 ['books','Program directory','CSV · '+cdic.programs.length+' programs','Program codes, age categories and durations.','Download CSV'],
 ['open-book','Festival rulebook & manual','Online','Search eligibility, entry limits, judging guidelines, points and appeals.','Read rulebook'],
 ];
 root.innerHTML=`<div class="pagewrap">
 ${portalHeading('RESOURCES &amp; TEMPLATES','Downloads Center','Files for the 2026–27 edition. Check final rules with CDIC before registering.','books')}
 <div class="downloadGrid">${files.map(([img,title,meta,desc,cta],i)=>`<article class="portalTile">${portalImage(img)}<div><small>${meta}</small><h3>${title}</h3><p>${desc}</p><button class="cta" data-file="${i}">${portalIcon(i===4||!i?'about':'downloads',17)}${cta}</button></div></article>`).join('')}</div>
 <section class="brandFiles" aria-label="Festival logos">
   <h2>Festival logos</h2>
   <div class="downloadGrid">${[['brand-wordmark','Thanafus 7.0 wordmark'],['brand-theme','Unlimited Data, 1G Support']].map(([file,title])=>
     `<a class="brandFile" download="${file}.png" href="${portalAsset(file+'.png')}"><span class="brandSource">${portalImage(file,file)}</span><span>${title}<b>PNG ${portalIcon('downloads',18)}</b></span></a>`
   ).join('')}</div>
 </section></div>`;
 const handlers=[
  ()=>saveCSV('thanafus-colleges.csv',[['Team code','College','Town','Gateway','Date'],...gateways.flatMap(g=>g.colleges.map(c=>[c.code,c.name,c.town,c.gateway,g.date]))]),
  ()=>saveCSV('thanafus-participant-template.csv',[['Full Name','Gender','DOB','Phone','Email','Course','Academic Year','Age Category']]),
  ()=>saveCSV('thanafus-programs.csv',[['Code','Program','Age category','Stage','Entry type','Duration'],...cdic.programs.map(p=>[p.code,p.title,p.age,p.stageType.replace('_',' '),p.participationType,p.duration])]),
  ()=>gotoAnchor('#rules'),
 ];
 root.querySelectorAll('[data-file]').forEach(b=>b.onclick=handlers[b.dataset.file]);
}
function renderGallery(root,page,id=''){
 if(page==='gallery')id=''
 if(id&&!isFinaleFolder(id))return galleryView(root,id,false)
 // Never mount a Finale album (or fetch its photos) before checking approval.
 let opened=false, view
 if(id)root.innerHTML='<div class="pagewrap galleryWrap" role="status">Checking gallery…</div>'
 else view=galleryView(root,id,false)
 const stop=watchFinaleRelease(approved=>{
   if(id&&approved!==true){
     history.replaceState(history.state,'','#gallery')
     routePage()
     return
   }
   if(opened===(approved===true))return
   opened=approved===true
   view?.()
   view=galleryView(root,id,opened)
 })
 return Object.assign(()=>{stop();view?.()},{refresh:()=>view?.refresh?.()})
}
function galleryView(root,id,approved){
 const album=albumById(id), group=galleryGroupById(id)
 if(id&&!group&&!album)return mountPage(root,'album',id,cdic,portalHeading)
 const back=(path,title)=>'<a class="albumBack" href="#gallery'+path+'">'+portalIcon('arrow',17)+title+'</a>'
 if(album){
   const parent=groupForAlbum(album.id)
   root.innerHTML='<div class="pagewrap galleryWrap">'+back('/'+parent.id,parent.name)+
     portalHeading(album.name===album.label?'FESTIVAL GALLERY':album.label,album.name,'','nav-gallery')+
     '<div id="folderPhotos"></div></div>'
   return mountGalleryPhotos(root.querySelector('#folderPhotos'),album.id,albumName(album))
 }
 const folders=group?group.albums:galleryGroups
 const tiles=folders.map(({id,name,label,albums},i)=>{
   const comingSoon=galleryComingSoon(id,approved)
   const art=group?.id==='pre-finale'?mast(i):folderIllustrations[id]()
   const caption=albums?albums.length+' folders':name===label?'Photo album':label
   const front=comingSoon
     ? `<span><strong>${name}</strong><span class="folderSoon">Coming soon</span></span>`
     : `<span><small>${caption}</small><strong>${name}</strong></span><span class="folderOpen">${portalIcon('arrow',23)}</span>`
   const card=`<div class="folderTab" aria-hidden="true"><span></span></div>
     <div class="folderBase"><div class="folderPrint posterArt" aria-hidden="true">
       <i class="folderStar"></i>${art}<i class="folderStar"></i></div>
       <div class="folderFront">${front}</div></div>`
   return comingSoon
     ? `<div class="photoFolder folderTone${i}">${card}</div>`
     : `<a href="#gallery/${id}" class="photoFolder folderTone${i}">${card}</a>`
 }).join('')
 root.innerHTML='<div class="pagewrap galleryWrap'+(folders.length===2?' galleryPair':'')+'">'+(group?back('','Gallery'):'')+
   portalHeading(group?'FESTIVAL GALLERY':'THANAFUS 7.0',group?group.name:'Festival Gallery',
    group?.id==='pre-finale'?'Choose a gateway to view its photos.':'Open a folder to view and download festival photos.','nav-gallery')+
   '<div class="folderShelf">'+tiles+'</div>'+
   (group?'':'<details class="originalArt"><summary>'+portalIcon('gallery',22)+'Festival artwork<span>+</span></summary><div id="albumList"></div><div class="artGrid"></div></details>')+'</div>'
 if(group)return Object.assign(()=>{}, {refresh:()=>{}})
 const shots=[
 ['Thanafus 7.0','Fest wordmark','brand-wordmark'],
 ['Unlimited Data','Theme artwork','open-book'],
 ['Azhiyur','Gateway 01','tower-azhiyur'],['Athinhal','Gateway 02','tower-athinhal'],['Alakkode','Gateway 03','tower-alakkode'],
 ['1G Support','Theme artwork','first-generation'],['Scroll Less, Score More','Theme artwork','trophy'],['Unlimited Data, 1G Support','Theme logo','brand-theme']
 ];
 function artwork(i){
  if(i===0||i===7)return portalImage(shots[i][2],'brandArt');
  if(i>=2&&i<=4)return mast(i-2);
  return `<div class="galleryArt themeArt on scene${i===1?0:i-4}">${themeGraphics[i===1?0:i-4]}</div>`;
 }
 function poster(i){
  const [name,cat]=shots[i];
  return `<div class="posterArt poster${i}" aria-hidden="true">${artwork(i)}</div><div class="posterCaption"><div><small>${cat}</small>${name}</div>${portalIcon('arrow',22)}</div>`;
 }
 const grid=root.querySelector('.originalArt .artGrid')
 root.querySelector('.originalArt').addEventListener('toggle',()=>{
   if(grid.childElementCount)return
   grid.innerHTML=shots.map((_,i)=>'<button type="button" aria-haspopup="dialog" class="posterTile" data-shot="'+i+'">'+poster(i)+'</button>').join('')
   grid.querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>open(+b.dataset.shot))
 })
 function refresh(){
   const visible=cdic.albums.filter(album=>!galleryComingSoon(album.id,approved))
   root.querySelector('#albumList').innerHTML=visible.length?'<div class="resultGrid">'+visible.map(album=>
     '<a class="portalTile" href="#gallery/'+encodeURIComponent(album.id)+'"><small>'+escapeText(album.date)+'</small><h3>'+escapeText(album.title)+' →</h3></a>').join('')+'</div>':''
 }
 refresh()
 let idx=0;
 function open(i){
  idx=(i+shots.length)%shots.length;
  const [name,cat,asset]=shots[idx], file=asset+'.png';
  showPage(`<div class="kicker">${cat} · ${idx+1} / ${shots.length}</div>
  <div class="panelTop galleryTop"><button class="prev box" aria-label="Previous artwork">${icon('arrow')}</button><h2 id="panelTitle">${name}</h2><button class="next box" aria-label="Next artwork">${icon('arrow')}</button></div>
  <div class="posterArt expandedArt poster${idx}">${artwork(idx)}</div>
  <a class="box action yellow" download="${file}" href="${portalAsset(file)}">${portalIcon('downloads')} ${idx===0?'Download wordmark':idx===7?'Download theme logo':'Download main PNG'}</a>`);
  $('.prev').onclick=()=>open(idx-1);$('.next').onclick=()=>open(idx+1);
 }
 const keys=e=>{
  if(!dialog.open||!$('.galleryTop'))return;
  if(e.key==='ArrowLeft')open(idx-1);
  if(e.key==='ArrowRight')open(idx+1);
 };
 document.addEventListener('keydown',keys);
 return Object.assign(()=>document.removeEventListener('keydown',keys),{refresh});
}
function renderLogin(root,page){
 let disposed=false, cleanup
 root.innerHTML='<div class="pageHeading" role="status">Loading login…</div>'
 import('@/pages/public/DemoLoginPage').then(({mountLogin})=>{
  if(!disposed)cleanup=mountLogin(root,page,()=>cdic)
 }).catch(()=>{
  if(!disposed)root.textContent='Login could not load. Please reload and try again.'
 })
 return Object.assign(()=>{disposed=true;cleanup?.()},{refresh:()=>cleanup?.refresh?.()})
}
const publicPages={
 ...Object.fromEntries(Object.keys(festivalPages).map(name=>[name,renderFestivalPage])),
 teams:renderStandings,scoreboard:renderStandings,
 results:(root,page,index)=>mountPage(root,page,index<0?'':String(index),cdic,portalHeading),
 eventResult:(root,page,id,gate)=>mountPage(root,page,id,cdic,portalHeading,gate),
 candidate:root=>{const id=pendingChest;pendingChest='';return renderCandidate(root,id)},
 downloads:renderDownloads,gallery:renderGallery,album:renderGallery,about:renderAbout,contact:renderContact,
 login:renderLogin,'forgot-password':renderLogin,
 school:renderSchool,directory:renderFinder,
 ...Object.fromEntries(['kiosk','member','article'].map(name=>[name,
   (root,page,id)=>mountPage(root,page,id,cdic,portalHeading)]))
}
const pageNames={...Object.fromEntries(publicLinks.map(n=>[n.toLowerCase(),n])),login:'Login',
 'forgot-password':'Forgot password',school:'College profile',directory:'Festival directory',
 kiosk:'Kiosk',eventResult:'Program result',member:'Committee member',article:'Update',album:'Gallery',...festivalPages}
const routeAliases={leaderboard:'scoreboard',colleges:'teams',events:'programs',news:'updates',committees:'committee',
 finale:'route',dashboard:'login',demo:'login'}
function readRoute(){
 let route=location.hash.slice(1);
 if(!route&&location.protocol!=='file:')route=location.pathname;
 let [page,extra,detail]=route.replace(/^\/+/, '').split('?')[0].split('/');
 try{extra=extra&&decodeURIComponent(extra)}catch{extra=''}
 if(extra){
   if(page==='colleges'||(page==='teams'&&!/^\d+$/.test(extra)))return {page:'school',index:extra}
   if(page==='results'&&(detail||!/^[012]$/.test(extra)))return {page:'eventResult',index:extra,mode:/^[012]$/.test(detail)?Number(detail):-1}
   if(page==='news')return {page:'article',index:extra}
   if(page==='committee')return {page:'member',index:extra}
   if(page==='gallery')return {page:'album',index:extra}
 }
 if(Object.hasOwn(routeAliases,page))page=routeAliases[page];
 if((!page || page==='gateways') && !isHomePageEnabled())page='login';
 if(page==='analytics'){detail=extra;extra='analytics';page='scoreboard'}
 const mode=page==='scoreboard'&&['charts','analytics'].includes(extra)?extra:'table';
 const gateway=mode==='table'?extra:detail;
 if(page==='candidate'){
  const query=new URLSearchParams(route.split('?')[1]||location.search);
  extra=extra||query.get('chest')||query.get('chestNo')||query.get('chestNumber')||query.get('id');
  pendingChest=extra||'';
 }
 return {page,mode,index:/^[0-2]$/.test(gateway)?Number(gateway):-1};
}
let previousPage='';
function routePage(){
 if(dialog.open)dialog.close();
 if(typeof cleanupPage==='function')cleanupPage();
 cleanupPage=null;
 const {page,index,mode}=readRoute();
 const sub=Object.hasOwn(publicPages,page),home=!sub
 const main=$('#homePage'),section=$('#portalPage')
 main.hidden=!home;section.hidden=!sub
 document.body.classList.toggle('hasPortal',sub)
 section.replaceChildren()
 const name=Object.hasOwn(pageNames,page)?pageNames[page]:'CDIC Inter-Collegiate Fest';
 document.title='Thanafus 7.0 · '+name;
 const inSection=Object.hasOwn(festivalPages,page)||['theme','route','programs','festival','directory'].includes(page);
 festivalMenu.classList.toggle('inSection',inSection);
 if(inSection)repeatDash(festivalMenu.querySelector('.inkDash'));
 all('#sitebar a').forEach(a=>{
  const tab=({school:'teams',eventResult:'results',album:'gallery','forgot-password':'login'})[page]||page;
  const selected=a.hash==='#'+tab||home&&!inSection&&a.hash==='#gateways';
  if(selected){a.setAttribute('aria-current','page');repeatDash(a.querySelector('.inkDash'))}
  else a.removeAttribute('aria-current');
 });
 syncDock();
 if(sub)cleanupPage=publicPages[page](section,page,index,mode);
 if(!home){
  window.scrollTo({top:0,behavior:'instant'});
  const title=section.querySelector(page==='candidate'?'.folio:not(.unbound) .frontTitle,.unbound #chestTitle':'h1,h2');
  if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
 }else{
  const id=homeSections.includes(page)?page:'gateways';
  const behavior=(paused||previousPage!=='home')?'instant':'smooth';
  if(id==='gateways')window.scrollTo({top:0,behavior});
  else document.getElementById(id).scrollIntoView({block:'start',behavior});
 }
 previousPage=home?'home':page;
 schedule();
 const routeHash=location.hash||'#'+location.pathname

 const target=routeHash.split('?')[0].match(/^#\/?(?:programs|events)\/([^/]+)$/i)
 if(target){
  let key
  try{key=decodeURIComponent(target[1])}catch{return}
  const code=cdic.programs.find(p=>p.id===key)?.code || key.toUpperCase()
  showPrograms();
  if(code!=='ALL'){
   const query=$('.programGuide #query');
   query.value=code;query.dispatchEvent(new Event('input'));
   const ticket=$('.programGuide .ticket');
   if(ticket)ticket.open=true;
  }
  dialog.addEventListener('close',()=>{
   if((location.hash||'#'+location.pathname)===routeHash&&!dialog.open)history.replaceState(null,'','#programs');
  },{once:true});
 }
}
addEventListener('hashchange',routePage)
routePage()
void refreshFestival()
setInterval(()=>{ if(!document.hidden) void refreshFestival() },20000)
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) void refreshFestival() })
