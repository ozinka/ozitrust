'use strict'
const $ = id => document.getElementById(id)
const rows = JSON.parse($('data').textContent)
const form = $('filters')
const rec = {install:'Можна використовувати', conditional:'З обмеженнями', insufficient_evidence:'Відкласти рішення', avoid:'Уникати'}
const risk = {low:'Низький', medium:'Середній', high:'Високий', unknown:'Невідомий'}
const provenance = {verified:'Підтверджено', mismatch:'Невідповідність', unverified:'Не підтверджено', na:'Не застосовується'}
const area = {repository:'Репозиторій', source:'Вихідний код', dependencies:'Залежності', pipeline:'Процес випуску', artifact:'Файл'}
const statusLabel = {pass:'Без зауважень', concern:'Є зауваження', unknown:'Бракує даних', na:'Не застосовується'}
const date = r => r.reviewed_at.slice(0,10).split('-').reverse().join('.')
const platform = t => t.channel === 'repository' ? 'З репозиторію' : t.channel === 'source' ? 'Лише код' : [t.os,t.arch].filter(Boolean).join(' · ') || t.channel || '—'
const version = t => t.version || t.commit?.slice(0,8) || '—'
function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (cls) node.className = cls
  return node
}
const badge = r => el('span', rec[r.recommendation], 'badge '+r.recommendation)
const fields = [
  ['category','Категорія',r=>r.project.category],
  ['recommendation','Рекомендація',r=>r.recommendation,rec],
  ['risk','Ризик',r=>r.risk,risk],
  ['provenance','Походження',r=>r.target.provenance,provenance],
  ['os','ОС',r=>r.target.os],
  ['arch','Архітектура',r=>r.target.arch],
  ['channel','Канал',r=>r.target.channel],
  ['model','Модель',r=>r.model]
]
for (const [key,label,get,choices] of [...fields,['from','Від дати'],['to','До дати']]) {
  const wrap = el('label',label)
  const field = el(get ? 'select' : 'input')
  field.name = key
  if (get) {
    field.add(new Option('Усі',''))
    const options = choices || Object.fromEntries([...new Set(rows.map(get).filter(Boolean))].sort().map(v=>[v,v]))
    for (const [value,name] of Object.entries(options)) field.add(new Option(name,value))
  } else field.type = 'date'
  wrap.append(field)
  $('extra').append(wrap)
}
function group(items, key) {
  const groups = new Map()
  for (const item of items) {
    const id = key(item)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(item)
  }
  return groups
}
const repoKey = r => r.project.repository.toLowerCase()
const versionKey = r => r.target.version || r.target.commit || 'Без версії'
const projects = group(rows,repoKey)
function projectName(r) {
  const slug = r.project.repository.split('/')[1]
  const prefix = r.project.name.slice(0,slug.length)
  return prefix.toLowerCase()===slug.toLowerCase() ? prefix : slug
}
const selectRec = form.elements.recommendation
for (const [i,key] of Object.keys(rec).entries()) {
  const b = el('button',null,key)
  b.dataset.key = key
  b.append(el('span',['✓','!','?','×'][i],'icon'),el('span',rec[key]),el('strong',rows.filter(r=>r.recommendation===key).length))
  b.onclick = () => {
    selectRec.value = selectRec.value === key ? '' : key
    filter()
  }
  $('stats').append(b)
}
$('total').textContent = 'Проєктів — '+projects.size+' · Перевірок — '+rows.length
$('toggle').onclick = () => {
  $('extra').hidden = !$('extra').hidden
  $('toggle').setAttribute('aria-expanded',String(!$('extra').hidden))
}
function projectRow([key,items]) {
  const a = el('a',null,'row result')
  a.href = '#project/'+key
  const latest = items[0]
  const title = el('div')
  title.append(el('b',projectName(latest)),el('small',latest.project.repository),
    el('p',latest.project.overview,'overview'))
  const targets = [...new Set(items.map(r=>platform(r.target)))].sort()
  const versions = group(items,versionKey).size
  a.append(title,el('span',versions,'versions'),el('span',items.length,'reviews'),
    el('span',targets.join(', ')),el('time',date(latest)))
  return a
}
function projectPage(key) {
  const page = $('project')
  const back = el('a','← До каталогу')
  back.href = '#catalog'
  page.replaceChildren(back)
  const items = projects.get(key.toLowerCase())
  if (!items) return page.append(el('h1','Проєкт не знайдено'))
  const repo = items[0].project.repository
  const link = el('a',repo+' ↗')
  link.href = 'https://github.com/'+repo
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  page.append(el('h1',projectName(items[0])),link)
  for (const [label,reviews] of group(items,versionKey)) {
    const section = el('section',null,'panel release')
    section.append(el('h2',reviews[0].target.version || (reviews[0].target.commit ? label.slice(0,12) : label)))
    for (const [target,list] of group(reviews,r=>platform(r.target))) {
      section.append(el('h3',target))
      for (const r of list) {
        const a = el('a',null,'result review')
        a.href = '#review/'+r.id
        const title = el('div')
        title.append(el('b',r.project.name),el('small',r.target.artifact || r.project.description),el('p',r.summary,'overview'))
        const when = el('time',date(r))
        when.append(el('small',r.reviewed_at.slice(11,19)+' UTC'))
        a.append(title,badge(r),when)
        section.append(a)
      }
    }
    page.append(section)
  }
}
function filter() {
  const f = Object.fromEntries(new FormData(form))
  const terms = f.q.toLowerCase().trim().split(/\s+/)
  const matches = rows.filter(r=>{
    const p = r.project
    const text = [p.name,p.repository,p.overview,p.description,p.category,...p.tags,r.target.scope,r.target.artifact,platform(r.target),version(r.target)].join(' ').toLowerCase()
    const day = r.reviewed_at.slice(0,10)
    return terms.every(t=>text.includes(t)) && (!f.from || day>=f.from) && (!f.to || day<=f.to)
      && fields.every(([key,,get])=> !f[key] || f[key]===get(r))
  })
  const groups = [...group(matches,repoKey)]
  if (f.sort==='old') groups.reverse()
  if (f.sort==='name') groups.sort(([,a],[,b])=>projectName(a[0]).localeCompare(projectName(b[0]),'uk'))
  for (const b of $('stats').children) b.setAttribute('aria-pressed',String(f.recommendation===b.dataset.key))
  const n = Object.keys(f).filter(k=>k!=='q' && k!=='sort' && f[k]).length
  $('count').textContent = n ? '· '+n : ''
  $('active').hidden = !(n || f.q || f.sort)
  $('found').textContent = 'Проєктів — '+groups.length+' з '+projects.size+' · Збігів у звітах — '+matches.length
  $('results').replaceChildren(...groups.map(projectRow))
  $('empty').hidden = !!matches.length
  if (rows.length) {
    $('emptyTitle').textContent = 'Збігів немає'
    $('hint').textContent = 'Змініть запит або скиньте фільтри.'
  }
}
form.oninput = filter
form.onreset = event => {
  event.preventDefault()
  for (const field of form.querySelectorAll("input,select")) field.value = ""
  filter()
}
form.onsubmit = e => e.preventDefault()

function detail(r) {
  const back = el('a','← До каталогу')
  back.href = '#catalog'
  const d = $('detail')
  d.replaceChildren(back)
  if (!r) return d.append(el('h1','Звіт не знайдено'))
  back.href = '#project/'+repoKey(r)
  back.textContent = '← Усі перевірки '+projectName(r)
  const t = r.target, p = r.project
  d.append(el('h1',p.name+' · '+version(t)),el('p',p.description),el('h2','Висновок'),el('p',r.summary),el('span','Рекомендація щодо використання — '),badge(r))
  function block(name) {
    const box = el('section',null,'panel prose')
    box.append(el('h2',name))
    d.append(box)
    return box
  }
  function references(box,keys) {
    for (const k of keys) {
      const a = el('a',k+' ↗')
      a.href = r.links[k]
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      box.append(a)
    }
  }
  const info = block('Дані перевірки')
  const dl = el('dl')
  for (const [label,value] of Object.entries({
    'Перевірено':date(r)+' · '+r.reviewed_at.slice(11,19)+' UTC','Модель':r.model,
    'Ризик':risk[r.risk],'Перевірка':r.coverage==='complete'?'Повна':'Часткова',
    'Репозиторій':p.repository,'Категорія':[p.category,...p.tags].join(' · '),
    'Коміт':t.commit,'Платформа':platform(t),'Канал':t.channel,...(t.channel==='repository' ? {'Вміст':t.scope} :
      {'Файл':t.artifact,'SHA-256':t.sha256,'Походження':provenance[t.provenance]})
  })) dl.append(el('dt',label),el('dd',value || '—'))
  info.append(dl)
  if (r.binaries?.length) {
    const box = block('Статичний аналіз бінарників')
    for (const file of r.binaries) {
      box.append(el('h3',file.path),el('small','SHA-256 · '+file.sha256),el('p',file.result))
      references(box,file.refs)
    }
  }
  for (const [title,items] of [['Умови встановлення',r.conditions],['Прогалини',r.gaps],['Зміни',r.changes?[r.changes]:[]]]) {
    if (items.length) block(title).append(...items.map(s=>el('p',s)))
  }
  if (r.findings.length) {
    const issues = block('Виявлені ризики')
    for (const f of r.findings) {
      issues.append(el('h3',area[f.area]+' · '+risk[f.severity]),el('p',f.observation),el('p','Вплив — '+f.impact),el('p','Як зменшити ризик — '+f.mitigation))
      references(issues,f.refs)
    }
  }
  const checks = block('Результати перевірок')
  for (const c of r.checks) {
    checks.append(el('h3',(c.area==='artifact'?'Окремий файл':area[c.area])+' · '+statusLabel[c.status]),el('p',c.result))
    references(checks,c.refs)
  }
  references(block('Джерела'),Object.keys(r.links))
  const history = block('Історія перевірок')
  for (const item of projects.get(repoKey(r))) {
    const a = el('a',[date(item),item.project.name,version(item.target),platform(item.target),item.target.artifact,rec[item.recommendation]].filter(Boolean).join(' · '))
    a.href = '#review/'+item.id
    if (item.id===r.id) a.setAttribute('aria-current','page')
    history.append(a,el('br'))
  }
}
function route() {
  const hash = location.hash
  const page = hash==='#guide'?'guide':hash.startsWith('#review/')?'detail':hash.startsWith('#project/')?'project':'catalog'
  for (const id of ['catalog','guide','detail','project']) $(id).hidden = page!==id
  for (const id of ['help','home']) $(id).classList.toggle('selected',(id==='help')===(page==='guide'))
  if (page==='project') projectPage(hash.slice(9))
  if (page==='detail') detail(rows.find(r=>r.id===hash.slice(8)))
  document.title = $(page).querySelector('h1').textContent+' · OziTrust'
  window.scrollTo(0,0)
}
window.onhashchange = route
filter()
route()
