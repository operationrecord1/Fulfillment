(function(){
'use strict'
const listingIcons = {
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  revisions: '<path d="M3 11a9 9 0 1 1 2.5 7.2M3 5.5V11h5.5M12 7v5l3 1.8"/>',
  finder: '<circle cx="10.5" cy="10.5" r="6.9"/><path d="m16 16 5 5"/>',
  hold: '<path d="M12 2 4 5v6c0 5.1 3.7 8.8 8 11 4.3-2.2 8-5.9 8-11V5zM12 7v5m0 3h.01"/>',
  sync: '<path d="M4 10a8 8 0 0 1 14-3l2 3M20 5v5h-5M20 14a8 8 0 0 1-14 3l-2-3M4 19v-5h5"/>'
}
const menuIcons = {
  add: '<path d="M5 12h14M12 5v14"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  active: '<path d="M2.5 5.4 4.3 7.2 7.2 3.9 M10.5 5.6H21 M2.5 12l1.8 1.8 2.9-3.3 M10.5 12.2H21 M2.5 18.6l1.8 1.8 2.9-3.3 M10.5 18.8H21"/>',
  drafts: '<path d="M19 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4 M8 7.5h6 M8 11.5h3.5 M12.9 21l.7-3.6 6.1-6.1a1.4 1.4 0 0 1 2 0l.3.3a1.4 1.4 0 0 1 0 2l-6.1 6.1Z M18.5 12.5l2.3 2.3"/>',
  performance: '<path d="M3 3.5v15A2 2 0 0 0 5 20.5h16 M7 14l4.6-5 3.6 2.8 5.8-7 M16.5 4.8H21v4.6"/>',
  revisions: '<path d="M3 4.5V10h5.5 M3.4 9.6A9.1 9.1 0 1 1 4.2 17 M12 7.2v5l3.5 2.2"/>',
  single: '<path d="M11 2.6a2 2 0 0 1 2 0l7 4a2 2 0 0 1 1 1.7v7.5a2 2 0 0 1-1 1.7l-7 4a2 2 0 0 1-2 0l-7-4a2 2 0 0 1-1-1.7V8.3a2 2 0 0 1 1-1.7Z M3.4 7.2l8.6 4.9 8.6-4.9 M12 12.1v9.5 M7.5 4.6l9 5.1v3.2"/>',
  multiple: '<path d="M3.1 7.1 12 2.5l8.9 4.6a.7.7 0 0 1 0 1.2L12 13 3.1 8.3a.7.7 0 0 1 0-1.2Z M2.8 12.1 12 17l9.2-4.9 M2.8 16.4 12 21.3l9.2-4.9"/>',
  untracked: '<path d="M12 6.5l2.3-2.3a4.1 4.1 0 0 1 5.8 5.8l-2.4 2.4 M12 17.5l-2.3 2.3a4.1 4.1 0 0 1-5.8-5.8l2.4-2.4 M3.8 4.1l3 3 M8.8 2.3v2.2 M2 9h2.3 M20.2 19.9l-3-3 M15.2 21.7v-2.2 M22 15h-2.3"/>',
  finder: '<path d="M18.8 10.7a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z M16.5 16.4l4.8 4.8 M10.8 7.1q.45 3.2 3.6 3.6-3.15.45-3.6 3.6-.45-3.15-3.6-3.6 3.15-.4 3.6-3.6Z"/>'
}
function listingIcon(name, size = 16, stroke = 1.7, icons = listingIcons) {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+stroke+'" aria-hidden="true" focusable="false">'+icons[name]+'</svg>'
}
const menuIcon = (name,size,stroke)=>listingIcon(name,size,stroke,menuIcons)

const listingPages = [
  ['active', 'Active Listings', '#workspace/listings'],
  ['drafts', 'Drafts', '#workspace/listings/drafts'],
  ['performance', 'Performance', '#workspace/listings/performance'],
  ['revisions', 'Scheduled Revisions', '#workspace/listings/revisions']
]
const listingActions = [
  ['single','Single Product', '#workspace/listings/create'],
  ['multiple','Multiple Products', '#workspace/listings/multiple'],
  ['untracked','Untracked Products', '#workspace/listings/untracked'],
  ['finder','Product Finder', '#workspace/research']
]
const listingGroups = [
  ['all','All Products'],
  ['in','In Stock'],
  ['out','Out of Stock'],
  ['hold','On Hold']
]
const listingCount = n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString('en-US'):'—'
function listingMenu(page='active') {
  const current=key=>key===page?' aria-current="page"':''
  return `<nav class="listing-subnav sf-listing-nav" aria-label="Listing pages">
    <div class="sf-listing-sections">
      ${listingPages.map(([key,name,href])=>`<a href="${href}" data-ls-page="${key}" aria-label="${name}"${current(key)}>${menuIcon(key,19,1.85)}<span>${name}</span></a>`).join('')}
    </div>
    <div class="sf-listing-create">
      <button type="button" class="sf-create-trigger" aria-expanded="false" aria-haspopup="menu" aria-controls="sf-create-choices">${menuIcon('add',18,2)}<span>Create Listing</span>${menuIcon('down',16,2)}</button>
      <div role="menu" aria-orientation="vertical" aria-label="Create Listing" id="sf-create-choices" hidden>
        ${listingActions.map(([key,name,href])=>`<a role="menuitem" href="${href}" data-ls-action="${key}" tabindex="-1"${current(key)}>${menuIcon(key,21,1.6)}<span>${name}</span>${key==='finder'?'<small>Research</small>':''}</a>`).join('')}
      </div>
    </div>
  </nav>`
}
function listingFilters(counts={},group='all') {
  return `<div class="sf-stock-filters" role="group" aria-label="Listing availability">
    ${listingGroups.map(([k,name])=>{
      const value=listingCount(counts[k])
      const tip=k==='hold'?'Listings currently on hold for an eBay policy violation':name
      return `<button type="button" data-ls-stock="${k}" title="${tip}" aria-label="${name}, ${value==='—'?'count not verified':value}" aria-pressed="${group===k}">${k==='hold'?listingIcon('hold',15):''}<span>${name}</span><strong>${value}</strong></button>`
    }).join('')}
  </div>`
}
function wireListingMenu(nav) {
  const create=nav.querySelector('.sf-listing-create')
  const toggle=create.querySelector('.sf-create-trigger')
  const popup=create.querySelector('[role=menu]')
  const items=[...popup.querySelectorAll('[role=menuitem]')]
  const owner=nav.ownerDocument
  const show=(index=0)=>{
    if(!popup.hidden)return
    popup.hidden=false
    toggle.setAttribute('aria-expanded','true')
    popup.classList.toggle('sf-above',popup.getBoundingClientRect().bottom>owner.documentElement.clientHeight-8&&toggle.getBoundingClientRect().top>popup.offsetHeight+12)
    owner.addEventListener('pointerdown',outside,true)
    owner.addEventListener('focusin',outside,true)
    items.at(index)?.focus({preventScroll:true})
  }
  const hide=(restore=false)=>{
    owner.removeEventListener('pointerdown',outside,true)
    owner.removeEventListener('focusin',outside,true)
    popup.hidden=true
    popup.classList.remove('sf-above')
    toggle.setAttribute('aria-expanded','false')
    if(restore&&toggle.isConnected)toggle.focus({preventScroll:true})
  }
  const outside=event=>{if(!create.contains(event.target))hide()}
  const keys=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(popup.hidden){
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault()
        show(e.key==='ArrowUp'?-1:0)
      }
      return
    }
    const i=items.indexOf(owner.activeElement)
    switch(e.key){
      case 'Escape': e.preventDefault();e.stopPropagation();hide(true);return
      case 'Tab': hide(true);return
      case 'ArrowDown': case 'ArrowUp': case 'Home': case 'End':{
        e.preventDefault()
        items[e.key==='End'?items.length-1:e.key==='Home'?0:(i+(e.key==='ArrowUp'?-1:1)+items.length)%items.length].focus()
        return
      }
      case ' ': if(i>=0){e.preventDefault();items[i].click()}return
      default: {
        if(e.key.length!==1)return
        const match=items.find(item=>item.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase()))
        if(match){e.preventDefault();match.focus()}
      }
    }
  }
  const action=()=>popup.hidden?show():hide(true)
  const choose=e=>{if(e.target.closest('[role=menuitem]'))hide(true)}
  toggle.addEventListener('click',action)
  create.addEventListener('keydown',keys)
  popup.addEventListener('click',choose)
  return function dispose(){
    hide()
    toggle.removeEventListener('click',action)
    create.removeEventListener('keydown',keys)
    popup.removeEventListener('click',choose)
  }
}


const stockKeys = {all:'STOCK_ALL',in:'IN_STOCK',out:'OUT_OF_STOCK',hold:'ON_HOLD'}
const holdUrl = 'https://www.ebay.com/sh/lst/active?status=LISTINGS_ON_HOLD&source=filterbar&action=search'
const escapeHtml = value => String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
function attach(parent,page,before=null) {
  const template=parent.ownerDocument.createElement('template')
  template.innerHTML=listingMenu(page)
  const nav=template.content.firstElementChild
  parent.insertBefore(nav,before)
  const dispose=wireListingMenu(nav)
  return {nav,dispose}
}
function heldLabel(hold) {
  return [hold?.disposition,hold?.reason||'Policy Violation'].filter(Boolean).join(' · ')
}
function holdBadge(row) {
  if(!row.policy_hold)return ''
  const label=heldLabel(row.policy_hold)
  return `<button type="button" class="sf-policy-flag" data-policy-item="${escapeHtml(row.id)}" aria-label="On Hold. ${escapeHtml(label)}. View listing ${escapeHtml(row.id)}" title="${escapeHtml(label)}">${listingIcon('hold',14)}<span>${escapeHtml(label)}</span></button>`
}
function policyDetails(hold) {
  if(!hold)return ''
  const time=Date.parse(hold.confirmed_at)
  const last=Number.isFinite(time)?new Date(time).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):''
  const source=hold.source==='seller_hub'?'eBay Seller Hub':'eBay'
  return `<section class="sf-policy-detail"><strong>${listingIcon('hold',17)} On Hold</strong>
    <p>${escapeHtml(heldLabel(hold))}</p>
    <small>${source}${last?' · '+escapeHtml(last):''}</small>
    <a href="${holdUrl}" target="_blank" rel="noopener noreferrer">View Listings on eBay ${listingIcon('external',14)}</a></section>`
}
function setAvailability(group,selected,counts) {
  for(const button of group.querySelectorAll('[data-ls-stock]')){
    const key=button.dataset.lsStock
    button.setAttribute('aria-pressed',String(selected===stockKeys[key]))
    if(!counts)continue
    const value=listingCount(counts[key==='all'?'ACTIVE':stockKeys[key]])
    const count=button.querySelector('strong')
    if(count.textContent!==value)count.textContent=value
    button.setAttribute('aria-label',button.querySelector('span').textContent+', '+(value==='—'?'count not verified':value))
    if(key==='all')button.title=counts.UNKNOWN?listingCount(counts.UNKNOWN)+' products have unreported stock':'All Products'
  }
}
const stockRoutes={'in-stock':'IN_STOCK','out-of-stock':'OUT_OF_STOCK','on-hold':'ON_HOLD'}
function initialStock(route){
  return route==='untracked'?'UNTRACKED':stockRoutes[route]||'STOCK_ALL'
}
function saveStockRoute(current){
  if(!location.hash.startsWith('#workspace/listings'))return
  const suffix=Object.keys(stockRoutes).find(slug=>stockRoutes[slug]===current)
  history.replaceState(history.state,'','#workspace/listings'+(suffix?'/'+suffix:''))
}
function mountCatalog(root,page,changeStock) {
  if(stockRoutes[page])page='active'
  const panel=root.querySelector('.ebay-data-panel')
  const {nav,dispose}=attach(root,page==='untracked'?'active':page,panel)
  const toolbar=panel.querySelector('.ebay-toolbar')
  const search=toolbar.querySelector('.ebay-filters')
  search.insertAdjacentHTML('afterbegin',listingIcon('finder',17))
  search.querySelector('input').placeholder='Search Title, Item ID, SKU or ASIN'
  search.querySelector('input').setAttribute('aria-label','Search listings by title, item ID, SKU or ASIN')
  const heading=toolbar.firstElementChild
  heading.className='sf-listing-title'
  const sync=heading.querySelector('.ebay-sync-time')
  const tools=document.createElement('div')
  tools.className='sf-listing-tools'
  tools.innerHTML=`<a class="sf-open-holds" href="${holdUrl}" target="_blank" rel="noopener noreferrer" hidden>View Listings on eBay ${listingIcon('external',14)}</a>`
  tools.append(sync)
  const changes=document.createElement('details')
  changes.className='listing-change-log'
  changes.hidden=true
  tools.append(changes)
  toolbar.after(tools)
  const caption=document.createElement('span')
  caption.className='sf-listing-subtitle'
  if(page==='active'){
    heading.querySelector('h2').classList.add('sf-sr-only')
    heading.insertAdjacentHTML('beforeend',listingFilters())
  }else{
    heading.querySelector('h2').firstChild.nodeValue=page==='performance'?'Performance ':'Untracked Products '
    heading.append(caption)
    if(page==='untracked'){
      caption.textContent='Active listings without a linked supplier ASIN'
      nav.querySelector('[data-ls-action="untracked"]').setAttribute('aria-current','page')
    }else{
      root.classList.add('sf-performance')
    }
  }
  const stock=heading.querySelector('.sf-stock-filters')
  function choose(e) {
    const b=e.target.closest('[data-ls-stock]')
    if(!b||b.getAttribute('aria-pressed')==='true')return
    changeStock(stockKeys[b.dataset.lsStock])
  }
  stock?.addEventListener('click',choose)
  const scope=filter=>{
    if(stock)setAvailability(stock,filter)
    tools.querySelector('.sf-open-holds').hidden=filter!=='ON_HOLD'
  }
  const paint=(data,filter)=>{
    const counts=data.counts||{}
    if(stock)setAvailability(stock,filter,counts)
    scope(filter)
    if(page==='performance'){
      const periods=[...new Set((data.rows||[]).filter(r=>r.traffic).map(r=>window.EbayTraffic.period(r.traffic)))]
      caption.textContent=periods.length===1?periods[0]:(periods.length?'See report dates on each metric':'No traffic report for these results')
      if(data.analytics_sync?.error)caption.textContent+=' · Traffic update delayed'
    }
    if(data.sync?.error){
      sync.textContent='Sync Delayed · Saved Catalog'
      sync.title=String(data.sync.error)
    }else{
      if(data.sync?.last_success&&!data.sync?.running)sync.textContent=sync.textContent.replace('Last synced','Last Synced')
      sync.title=data.sync?.last_success?new Date(data.sync.last_success).toLocaleString():''
    }
  }
  return {paint,scope,tools,changes,dispose(){stock?.removeEventListener('click',choose);dispose()}}
}


function mountBuilder(page,mode,storeId,storeName) {
  page.classList.add('sf-listing-builder')
  const {nav,dispose}=attach(page,mode==='create'?'single':mode)
  const panel=document.createElement('section')
  panel.className='sf-listing-stage'
  page.append(panel)
  let frame,stopped=false,queue=[],index=0
  function launch(product){
    frame=document.createElement('iframe')
    frame.title=mode==='drafts'?'Listing Drafts':mode==='multiple'?'Review Product '+(index+1):'Create Listing'
    const query=new URLSearchParams({embedded:'1',store:storeId,v:'listing-shell-1'})
    if(mode==='drafts'){query.set('view','drafts');query.set('destination',storeName)}
    if(product){
      query.set('queue','1')
      const current=frame
      current.addEventListener('load',()=>{
        const field=current.contentDocument?.getElementById('amazon-import-url')
        if(!field||current!==frame||stopped||field.value)return
        field.value=product
        field.dispatchEvent(new Event('input',{bubbles:true}))
      },{once:true})
    }
    frame.src='create-listing.html?'+query
    panel.append(frame)
  }
  function showProduct(){
    panel.replaceChildren()
    const line=document.createElement('div')
    line.className='sf-queue-progress'
    panel.append(line)
    if(index===queue.length){
      line.innerHTML=`<strong>${listingCount(index)} ${index===1?'Draft':'Drafts'} Saved</strong><a href="#workspace/listings/drafts">Open Drafts ${listingIcon('external',15)}</a>`
      return
    }
    line.innerHTML=`<strong>Product ${listingCount(index+1)} of ${listingCount(queue.length)}</strong><span>Save each draft to continue</span><a href="#workspace/listings/drafts">Drafts</a>`
    launch(queue[index])
  }
  function saved(e){
    if(stopped||!frame||e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=='listing-queue-saved')return
    frame=null
    index++
    showProduct()
  }
  if(mode==='revisions'){
    panel.innerHTML=`<div class="sf-revisions"><div>${listingIcon('revisions',26)}</div><h2>Scheduled Revisions</h2>
      <p>Automatic revisions are not enabled. You can review past updates under Listing Sync Changes.</p>
      <a href="#workspace/listings">Active Listings ${listingIcon('external',15)}</a></div>`
  }else if(mode==='multiple'){
    panel.innerHTML=`<form class="sf-batch-start"><h2>Multiple Products</h2>
      <p>Paste one supplier link or Amazon ASIN per line. Review each product before saving it as a draft.</p>
      <label for="sf-links">Product Links or ASINs</label>
      <textarea id="sf-links" required spellcheck="false" rows="7" placeholder="https://www.amazon.com/dp/…"></textarea>
      <div><span role="status"></span><button type="submit">Review Products ${listingIcon('next',16)}</button></div>
    </form>`
    const form=panel.querySelector('form')
    form.onsubmit=async e=>{
      e.preventDefault()
      const status=form.querySelector('[role=status]')
      const input=form.querySelector('textarea')
      try{
        const {detectSupplier}=await import('./listing-source.mjs')
        if(stopped)return
        const links=new Set(),invalid=[]
        input.value.split(/\r?\n/).forEach((line,i)=>{
          let value=line.trim()
          if(!value)return
          if(/^[a-z0-9]{10}$/i.test(value))value='https://www.amazon.com/dp/'+value.toUpperCase()
          const src=detectSupplier(value)
          if(!src.url||/\s/.test(value)){invalid.push(i+1);return}
          links.add(src.url)
        })
        if(invalid.length||!links.size){
          status.textContent=invalid.length?'Check line '+invalid.join(', ')+'. Use HTTPS product links or 10-character ASINs.':'Enter a product link or ASIN.'
          input.focus()
          return
        }
        queue=[...links]
        window.addEventListener('message',saved)
        showProduct()
      }catch{status.textContent='Product links could not be checked. Try again.'}
    }
  }else launch()
  return ()=>{stopped=true;window.removeEventListener('message',saved);dispose()}
}

window.ListingNavigation=Object.freeze({mountBuilder,mountCatalog,holdBadge,policyDetails,initialStock,saveStockRoute})
})()
