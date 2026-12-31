'use strict'
const $ = id => document.getElementById(id)
const ui = JSON.parse($('labels').textContent)
const rows = JSON.parse($('data').textContent)
const cards = new Map(Object.entries(JSON.parse($('project-data').textContent)))
const form = $('filters')
const rec = {install:ui.install, conditional:ui.conditional, insufficient_evidence:ui.defer, avoid:ui.avoid}
const risk = {low:ui.low, medium:ui.medium, high:ui.high, unknown:ui.unknown}
const provenance = {verified:ui.verified, mismatch:ui.mismatch, unverified:ui.unverified, na:ui.na}
const area = {repository:ui.repository, source:ui.source, dependencies:ui.dependencies, pipeline:ui.pipeline, artifact:ui.file}
const statusLabel = {pass:ui.pass, concern:ui.concern, unknown:ui.missing, na:ui.na}
const date = r => r.reviewed_at.slice(0,10).split('-').reverse().join('.')
const platform = t => t.channel === 'repository' ? ui.fromRepo : t.channel === 'source' ? ui.codeOnly : [t.os,t.arch].filter(Boolean).join(' · ') || t.channel || '—'
const version = t => t.version || t.commit?.slice(0,8) || '—'
function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (cls) node.className = cls
  return node
}
const badge = r => el('span', rec[r.recommendation], 'badge '+r.recommendation)
const fields = [
  ['category',ui.category,r=>r.project.category],
  ['recommendation',ui.recommendation,r=>r.recommendation,rec],
  ['risk',ui.risk,r=>r.risk,risk],
  ['provenance',ui.provenance,r=>r.target.provenance,provenance],
  ['os',ui.os,r=>r.target.os],
  ['arch',ui.arch,r=>r.target.arch],
  ['channel',ui.channel,r=>r.target.channel],
  ['model',ui.model,r=>r.model]
]
for (const [key,label,get,choices] of [...fields,['state',ui.reviewState,()=>null,{unreviewed:ui.unreviewed,reviewed:ui.hasReviews}],['from',ui.fromDate],['to',ui.toDate]]) {
  const wrap = el('label',label)
  const field = el(get ? 'select' : 'input')
  field.name = key
  if (get) {
    field.add(new Option(ui.all,''))
    const values = new Set(rows.map(get).filter(Boolean))
    if (key==='os') for (const card of cards.values()) {
      for (const os of card.platforms || []) values.add(os)
    }
    const options = choices || Object.fromEntries([...values].sort().map(v=>[v,v]))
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
const versionKey = r => r.target.version || r.target.commit || ui.noVersion
const projects = group(rows,repoKey)
for (const [key,card] of cards) {
  if (!projects.has(key)) projects.set(key,[])
  card.name ||= projects.get(key).length ? projectName(projects.get(key)[0]) : card.repository.split('/')[1]
}
const viewer = $('viewer')
$('close-preview').onclick = () => viewer.close()
viewer.onclick = e => { if (e.target===viewer) viewer.close() }
viewer.onclose = () => $('full-preview').removeAttribute('src')
function preview(card) {
  const button = el('button',null,'preview')
  button.type = 'button'
  button.setAttribute('aria-label',ui.preview+' · '+card.name)
  const image = el('img')
  image.alt = card.name
  image.loading = 'lazy'
  image.src = card.image
  button.append(image)
  button.onclick = () => {
    $('viewer-name').textContent = card.name
    $('original').href = card.source
    $('full-preview').alt = card.name
    $('full-preview').src = card.image
    viewer.showModal()
  }
  return button
}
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
$('total').textContent = ui.projectCount+projects.size+ui.reviewCount+rows.length
$('toggle').onclick = () => {
  $('extra').hidden = !$('extra').hidden
  $('toggle').setAttribute('aria-expanded',String(!$('extra').hidden))
}
function projectRow([key,items]) {
  const card = cards.get(key)
  const a = el('div',null,'row result')
  const title = el('div',null,'identity')
  const text = el('div')
  const link = el('a',card.name,'project-link')
  link.href = '#project/'+key
  if (card.image) title.append(preview(card))
  text.append(link,el('small',card.repository),el('p',card.description,'overview'))
  title.append(text)
  const targets = items.length ? [...new Set(items.map(r=>platform(r.target)))].sort() : card.platforms || []
  const versions = group(items,versionKey).size
  const versionCount = el('span',versions,'versions')
  const reviewCount = el('span',items.length,'reviews')
  versionCount.dataset.prefix = ui.versionPrefix
  reviewCount.dataset.prefix = ui.reviewPrefix
  a.append(title,versionCount,reviewCount,
    el('span',targets.join(', ') || '—'),items.length ? el('time',date(items[0])) : el('span',ui.unreviewed,'badge insufficient_evidence'))
  return a
}
function projectPage(key) {
  const page = $('project')
  const back = el('a',ui.backCatalog)
  back.href = '#catalog'
  page.replaceChildren(back)
  const items = projects.get(key.toLowerCase())
  if (!items) return page.append(el('h1',ui.missingProject))
  const card = cards.get(key.toLowerCase())
  const repo = card.repository
  const link = el('a',repo+' ↗')
  link.href = 'https://github.com/'+repo
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  page.append(el('h1',card.name),link,el('p',card.description))
  if (card.image) page.append(preview(card))
  if (!items.length) page.append(el('p',ui.noReports,'panel prose'))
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
    if (f.state==='unreviewed') return false
    const p = r.project
    const text = [cards.get(repoKey(r)).name,p.name,p.repository,p.overview,p.description,p.category,...p.tags,r.target.scope,r.target.artifact,platform(r.target),version(r.target)].join(' ').toLowerCase()
    const day = r.reviewed_at.slice(0,10)
    return terms.every(t=>text.includes(t)) && (!f.from || day>=f.from) && (!f.to || day<=f.to)
      && fields.every(([key,,get])=> !f[key] || f[key]===get(r))
  })
  const groups = [...group(matches,repoKey)]
  if (f.state!=='reviewed' && !f.from && !f.to && !fields.some(([key])=>key!=='os' && f[key])) {
    for (const [key,items] of projects) {
      if (items.length) continue
      const card = cards.get(key)
      const platforms = card.platforms || []
      const text = [card.name,card.repository,card.description,...platforms].join(' ').toLowerCase()
      if ((!f.os || platforms.includes(f.os)) && terms.every(t=>text.includes(t))) groups.push([key,items])
    }
  }
  const timestamp = ([key,items]) => items[0]?.reviewed_at || cards.get(key).added || ''
  groups.sort((a,b)=>f.sort==='name'
    ? cards.get(a[0]).name.localeCompare(cards.get(b[0]).name,'en')
    : timestamp(b).localeCompare(timestamp(a)) * (f.sort==='old' ? -1 : 1))
  for (const b of $('stats').children) b.setAttribute('aria-pressed',String(f.recommendation===b.dataset.key))
  const n = Object.keys(f).filter(k=>k!=='q' && k!=='sort' && f[k]).length
  $('count').textContent = n ? '· '+n : ''
  $('active').hidden = !(n || f.q || f.sort)
  $('found').textContent = ui.projectCount+groups.length+ui.of+projects.size+ui.matchCount+matches.length
  $('results').replaceChildren(...groups.map(projectRow))
  $('empty').hidden = !!groups.length
  if (projects.size) {
    $('emptyTitle').textContent = ui.noMatches
    $('hint').textContent = ui.resetHint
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
  const back = el('a',ui.backCatalog)
  back.href = '#catalog'
  const d = $('detail')
  d.replaceChildren(back)
  if (!r) return d.append(el('h1',ui.missingReview))
  back.href = '#project/'+repoKey(r)
  back.textContent = ui.backReviews+projectName(r)
  const t = r.target, p = r.project
  d.append(el('h1',p.name+' · '+version(t)),el('p',p.description),el('h2',ui.conclusion),el('p',r.summary),el('span',ui.usage),badge(r))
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
  const info = block(ui.reviewData)
  const dl = el('dl')
  for (const [label,value] of Object.entries({
    [ui.reviewed]:date(r)+' · '+r.reviewed_at.slice(11,19)+' UTC',[ui.model]:r.model,
    [ui.risk]:risk[r.risk],[ui.check]:r.coverage==='complete'?ui.complete:ui.partial,
    [ui.repository]:p.repository,[ui.category]:[p.category,...p.tags].join(' · '),
    [ui.commit]:t.commit,[ui.platform]:platform(t),[ui.channel]:t.channel,...(t.channel==='repository' ? {[ui.scope]:t.scope} :
      {[ui.file]:t.artifact,'SHA-256':t.sha256,[ui.provenance]:provenance[t.provenance]})
  })) dl.append(el('dt',label),el('dd',value || '—'))
  info.append(dl)
  if (r.binaries?.length) {
    const box = block(ui.binaries)
    for (const file of r.binaries) {
      box.append(el('h3',file.path),el('small','SHA-256 · '+file.sha256),el('p',file.result))
      references(box,file.refs)
    }
  }
  for (const [title,items] of [[ui.conditions,r.conditions],[ui.gaps,r.gaps],[ui.changes,r.changes?[r.changes]:[]]]) {
    if (items.length) block(title).append(...items.map(s=>el('p',s)))
  }
  if (r.findings.length) {
    const issues = block(ui.findings)
    for (const f of r.findings) {
      issues.append(el('h3',area[f.area]+' · '+risk[f.severity]),el('p',f.observation),el('p',ui.impact+f.impact),el('p',ui.mitigation+f.mitigation))
      references(issues,f.refs)
    }
  }
  const checks = block(ui.checks)
  for (const c of r.checks) {
    checks.append(el('h3',(c.area==='artifact'?ui.artifact:area[c.area])+' · '+statusLabel[c.status]),el('p',c.result))
    references(checks,c.refs)
  }
  references(block(ui.sources),Object.keys(r.links))
  const history = block(ui.history)
  for (const item of projects.get(repoKey(r))) {
    const a = el('a',[date(item),item.project.name,version(item.target),platform(item.target),item.target.artifact,rec[item.recommendation]].filter(Boolean).join(' · '))
    a.href = '#review/'+item.id
    if (item.id===r.id) a.setAttribute('aria-current','page')
    history.append(a,el('br'))
  }
}
const solutions = JSON.parse($('solution-data').textContent)
const query = $('solution-query')
const tag = $('solution-tag')
for (const t of [...new Set(solutions.flatMap(s=>s.tags))].sort((a,b)=>a.localeCompare(b,'en'))) {
  tag.add(new Option(t,t))
}
function showSolutions() {
  const single = location.hash.startsWith('#solution/')
  const terms = query.value.trim().toLowerCase().split(/\s+/)
  const items = solutions.filter(s=>{
    if (single) return s.id === location.hash.slice(10)
    const text = [s.name,s.type,s.summary,s.idea,...s.tags,...s.use_cases].join(' ').toLowerCase()
    return (!tag.value || s.tags.includes(tag.value)) && terms.every(t=>text.includes(t))
  })
  const list = $('solution-list')
  list.replaceChildren()
  $('solution-count').textContent = items.length ? ui.solutionCount+items.length : ui.noMatches
  if (single) {
    const back = el('a',ui.allSolutions)
    back.href = '#solutions'
    list.append(back)
  }
  for (const s of items) {
    const card = el('article',null,'panel prose')
    const title = el('h2')
    const link = el('a',s.name)
    link.href = '#solution/'+s.id
    title.append(link)
    card.append(title,el('small',s.updated_at+' · '+s.tags.join(' · ')),el('p',s.summary))
    const uses = el('ul')
    for (const use of s.use_cases) uses.append(el('li',use))
    card.append(el('h3',ui.useCases),uses,el('h3',ui.idea),el('p',s.idea),el('p',s.limitations))
    for (const [label,url] of Object.entries(s.links)) {
      const a = el('a',label)
      a.href = url
      card.append(a)
    }
    list.append(card)
  }
}
query.oninput = tag.onchange = () => {
  if (location.hash !== '#solutions') location.hash = '#solutions'
  else showSolutions()
}
function route() {
  if (viewer.open) viewer.close()
  const hash = location.hash
  const page = hash==='#solutions' || hash.startsWith('#solution/') ? 'solutions'
    : hash==='#guide'?'guide':hash.startsWith('#review/')?'detail':hash.startsWith('#project/')?'project':'catalog'
  for (const id of ['catalog','guide','detail','project','solutions']) $(id).hidden = page!==id
  const active = page==='solutions'?'library':page==='guide'?'help':'home'
  for (const id of ['help','home','library']) $(id).classList.toggle('selected',id===active)
  if (page==='solutions') showSolutions()
  if (page==='project') projectPage(hash.slice(9))
  if (page==='detail') detail(rows.find(r=>r.id===hash.slice(8)))
  document.title = $(page).querySelector('h1').textContent+' · OziTrust'
  window.scrollTo(0,0)
}
window.onhashchange = route
filter()
route()
