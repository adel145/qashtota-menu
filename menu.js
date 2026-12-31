'use strict'
const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const html = document.documentElement
const strings = {
  ar: {
    title:'منيو قشطوطة | حلويات ومشروبات', desc:'منيو قشطوطة لكل الفروع. تصفّح الحلويات والمشروبات والأسعار.',
    sections:'كل الأقسام', search:'بحث في المنيو', hint:'ابحث عن صنف أو نكهة', close:'إغلاق', next:'الصنف التالي', prev:'الصنف السابق',
    none:'ما لقينا نتائج. جرّب اسم صنف أو نكهة ثانية.', matches:'نتائج البحث', language:'עברית'
  },
  he: {
    title:'תפריט קשטוטה | קינוחים ומשקאות', desc:'התפריט של כל סניפי קשטוטה עם קינוחים, משקאות ומחירים.',
    sections:'כל הקטגוריות', search:'חיפוש בתפריט', hint:'חיפוש לפי שם או טעם', close:'סגירה', next:'המוצר הבא', prev:'המוצר הקודם',
    none:'לא נמצאו תוצאות. כדאי לנסות שם או טעם אחר.', matches:'תוצאות חיפוש', language:'العربية'
  }
}
const stage = $('.stage'), focusArea = $('.focus'), menu = $('#menu'), rail = $('#rail')
const cards = all('.product'), sections = all('.group'), links = all('#rail a')
const dialog = $('dialog'), sheet = $('#sheet'), query = $('#query')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current = 0, previousFocus, active, selected, savedY, t
const templates = [focusArea, ...all('.art template')].map(el=>el.innerHTML)
function localize() {
  t = strings[html.lang]
  document.title = t.title
  $('meta[name=description]').content = t.desc
  for (const b of all('.language span')) b.textContent = t.language
  for (const b of all('[data-label]')) b.setAttribute('aria-label',t[b.dataset.label])
  query.placeholder=t.hint
  for (const img of all('img[data-he]')) {
    img.dataset.ar ??= img.alt
    img.alt=img.dataset[html.lang]
  }
  resultMessage()
}
function toggleLanguage() {
  const boundary = $('.dock').offsetHeight
  const reference = cards.find(c=>!c.hidden && c.getBoundingClientRect().bottom>boundary)
  const lock = window.scrollY >= menu.offsetTop-1 && reference
  const top = lock && reference.getBoundingClientRect().top
  const height = dialog.scrollTop
  html.lang = html.lang==='ar'?'he':'ar'
  try {localStorage.setItem('qashtota-language',html.lang)} catch {}
  localize()
  if (lock) {
    const delta = reference.getBoundingClientRect().top-top
    window.scrollBy(0,delta)
    if(dialog.open) savedY += delta
  }
  dialog.scrollTop=height
  updateRail(true)
}
all('.language').forEach(btn=>btn.onclick=toggleLanguage)
function changeSlide(step) {
  current = (current+step+templates.length)%templates.length
  const held = document.activeElement
  const restore = focusArea.contains(held) && held.className
  stage.dataset.slide = current
  focusArea.innerHTML=templates[current]
  localize()
  if (restore) $('.'+restore).focus({preventScroll:true})
}
all('[data-step]').forEach(btn=>btn.onclick=()=>changeSlide(Number(btn.dataset.step)))
stage.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
    e.preventDefault()
    changeSlide(e.key==='ArrowLeft'?1:-1)
  }
}
let gesture
stage.addEventListener('touchstart',e=>{gesture=e.touches.length===1?e.touches[0]:null},{passive:true})
stage.addEventListener('touchend',e=>{
  if (!gesture) return
  const dx=e.changedTouches[0].clientX-gesture.clientX, dy=e.changedTouches[0].clientY-gesture.clientY
  if (Math.abs(dx)>48 && Math.abs(dx)>1.6*Math.abs(dy)) changeSlide(dx<0?1:-1)
  gesture=null
},{passive:true})

// Keep the active link visible without moving the page in RTL.
function revealLink(a) {
  const box=rail.getBoundingClientRect(), link=a.getBoundingClientRect()
  if(link.left<box.left+26||link.right>box.right-12)
    rail.scrollBy({left:link.left+link.width/2-box.left-box.width/2,behavior:'instant'})
}
rail.onscroll=()=>{
  rail.classList.toggle('end',rail.scrollWidth-rail.clientWidth+rail.scrollLeft<3)
  rail.classList.toggle('start',rail.scrollLeft>-3)
}
function updateRail(force=false) {
  $('header').classList.toggle('pinned',scrollY>35)
  $('.toolbar').classList.toggle('stuck',menu.getBoundingClientRect().top<80)
  rail.onscroll()
  const limit = $('.dock').offsetHeight+38
  let index=sections.findLastIndex(s=>!s.hidden && s.getBoundingClientRect().top<=limit)
  if (scrollY+innerHeight>=html.scrollHeight-2) index=sections.findLastIndex(s=>!s.hidden)
  index=Math.max(0,index)
  if(index===active && !force) return
  active=index
  links.forEach((a,n)=>n===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
  revealLink(links[index])
}
let frame
addEventListener('scroll',()=>{
  if(!frame) frame=requestAnimationFrame(()=>{frame=0;updateRail()})
},{passive:true})
addEventListener('resize',()=>updateRail(true))
function jumpToMenu() {
  window.scrollTo({top:menu.offsetTop,behavior:'instant'})
}
$('.cta').onclick=e=>{
  e.preventDefault()
  if (!$('#searchbar').hidden) setSearch(false)
  jumpToMenu()
  $('#jump').focus({preventScroll:true})
}
function normalize(str) {
  return str.toLowerCase().normalize('NFD').replace(/[\p{M}ـ'’״׳"]/gu,'')
    .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim()
}
const index = cards.map(c=>{
  const names = [...c.querySelectorAll('[lang], bdi')].map(node=>node.textContent)
  return normalize([...names,c.dataset.alias,c.dataset.id,c.closest('section').querySelector('h2').textContent].join(' '))
})
function resultMessage() {
  const count=cards.filter(c=>!c.hidden).length
  $('#result').textContent=normalize(query.value)?(count?t.matches+' ('+count+')':t.none):''
}
function filter() {
  const words=normalize(query.value).split(' ')
  cards.forEach((c,i)=>c.hidden=!words.every(w=>index[i].includes(w)))
  sections.forEach(s=>s.hidden=!s.querySelector('.product:not([hidden])'))
  $('#clear').hidden=!query.value
  resultMessage()
  jumpToMenu()
}
function setSearch(open) {
  $('.toolbar').classList.toggle('searching',open)
  $('#searchbar').hidden=!open
  if(!open){
    query.value=''
    filter()
    $('.toolbar .find').focus({preventScroll:true})
    updateRail(true)
  } else {
    jumpToMenu()
    query.focus({preventScroll:true})
  }
}
all('.find').forEach(b=>b.onclick=()=>setSearch(true))
$('#clear').onclick=()=>{query.value='';filter();query.focus({preventScroll:true})}
$('#cancel').onclick=()=>setSearch(false)
query.oninput=filter
query.onkeydown=e=>{if(e.key==='Enter')query.blur()}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open&&!$('#searchbar').hidden) setSearch(false)
})
function openSheet(item, source, push=true) {
  previousFocus=source
  savedY=scrollY
  selected=item?.dataset.id || 'sections'
  if(item){
    const key=item.dataset.id
    const feature=templates.find(v=>v.includes('data-key="'+key+'"'))
    const path=feature?item.dataset.image.replace('.webp','-large.webp'):item.dataset.image
    const name=item.querySelector('strong').innerHTML
    const price=item.querySelector('summary>.prices,summary>.variants')
    const variant=price.matches('.variants')
    sheet.innerHTML='<div class="'+(key==='far-farah'?'zoom':'')+'"><img width="500" height="360" alt=""></div>'+
      '<h2 id="dialogTitle"><span>'+name+'</span>'+(variant?'':price.outerHTML)+'</h2>'+
      (variant?price.outerHTML:'')+item.querySelector('.information').outerHTML
    const image=sheet.querySelector('img')
    image.src=path
    image.dataset.ar=item.querySelector('img').dataset.ar
    image.dataset.he=item.querySelector('img').dataset.he
  } else {
    sheet.innerHTML='<h2 id="dialogTitle"><span lang="ar">كل الأقسام</span><span lang="he">כל הקטגוריות</span></h2><nav>'+rail.innerHTML+'</nav>'
    sheet.querySelectorAll('a').forEach(link=>{
      link.innerHTML+='<svg aria-hidden="true"><use href="#chevron"/></svg>'
      link.onclick=e=>{e.preventDefault();dismiss(link.hash)}
    })
  }
  localize()
  if(push) history.pushState({sheet:selected},'')
  dialog.showModal()
  dialog.scrollTop=0
}
let destination
function dismiss(hash='') {
  destination=hash
  if(history.state?.sheet)history.back()
  else closeSheet()
}
function closeSheet() {
  dialog.close()
  previousFocus?.focus({preventScroll:true})
  window.scrollTo(0,savedY)
  if(destination){
    const hash=destination
    destination=''
    requestAnimationFrame(()=>{
      history.pushState(null,'',hash)
      $(hash).scrollIntoView()
      links.find(a=>a.hash===hash).focus({preventScroll:true})
      updateRail(true)
    })
  }
}
window.addEventListener('popstate',e=>{
  if(dialog.open) closeSheet()
  else if(e.state?.sheet) openSheet(cards.find(c=>c.dataset.id===e.state.sheet),previousFocus,false)
})
$('#dismiss').onclick=()=>dismiss()
dialog.oncancel=e=>{e.preventDefault();dismiss()}
dialog.onclick=e=>{
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()
  }
}
dialog.onkeydown=e=>{
  if(e.key!=='Tab')return
  const controls=all('dialog button,dialog a')
  if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1).focus()}
  else if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0].focus()}
}
$('#jump').onclick=e=>openSheet(null,e.currentTarget)
focusArea.onclick=e=>{
  const btn=e.target.closest('button')
  if(btn)openSheet(cards.find(c=>c.dataset.id===btn.dataset.key),btn)
}
cards.forEach(card=>{
  // The visible name already describes the adjacent photo to screen readers.
  card.querySelector('img').setAttribute('aria-hidden','true')
  const summary=card.querySelector('summary')
  summary.setAttribute('aria-haspopup','dialog')
  summary.onclick=e=>{e.preventDefault();openSheet(card,e.currentTarget)}
})
localize()
html.classList.add('ready')
updateRail(true)
if(history.state?.sheet) history.replaceState(null,'')
if(!reduced.matches && 'IntersectionObserver' in window){
  const start=new IntersectionObserver(entries=>{
    if(!entries[0].isIntersecting)return
    const y=cards[0].offsetTop
    cards.filter(c=>c.offsetTop===y&&!c.hidden).forEach((card,n)=>{
      card.style.setProperty('--delay',n*70+'ms')
      card.classList.add('reveal')
    })
    start.disconnect()
  })
  start.observe(cards[0])
}
