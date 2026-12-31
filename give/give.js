(()=>{
 const q=new URLSearchParams(location.search)
 const id=q.get('giveaway')
 const ref=document.referrer?new URL(document.referrer).hostname:''
 const key='sf.give.entry'
 let info
 try{info=JSON.parse(sessionStorage.getItem(key))}catch{}
 if(!info||!document.referrer||ref!==location.hostname||id||q.has('utm_source')||Date.now()>info.until){
   info={entry:location.pathname,ref:ref===location.hostname?'':ref,link:id||'',until:Date.now()+1800000}
   for(const k of ['source','medium','campaign','content','term'])info[k]=q.get('utm_'+k)||''
   try{sessionStorage.setItem(key,JSON.stringify(info))}catch{}
 }
 const endpoint='https://script.google.com/macros/s/AKfycbzPm1khB1ybXios_tYMtmvQ9epJfqqDsWD6lbCwbaXpnTUJ8yrJMy9w15ZoJswxxNOc/exec?giveaway=ep30'
 const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 async function post(body){
  const request=JSON.stringify(body)
  for(let attempt=0;attempt<3;attempt++){
   const abort=new AbortController()
   const timer=setTimeout(()=>abort.abort(),24000)
   try{
    const res=await fetch(endpoint,{method:'POST',body:request,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true,signal:abort.signal})
    if(res.ok){
     const result=await res.json()
     if(result.ok || ['expired','invalid','configuration'].includes(result.error))return result
    }
   }catch{}finally{clearTimeout(timer)}
   if(attempt<2)await wait(700*(attempt+1))
  }
  throw Error('No response from signup service')
 }
 async function media(data,hash,type){
  const bytes=Uint8Array.from(atob(data),s=>s.charCodeAt(0))
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  if(digest!==hash)throw Error('Incomplete resource')
  return new Blob([bytes],{type})
 }
 const template=document.querySelector('#gift-templates')
 if(!template)return
 for(const d of template.content.querySelectorAll('.give-dialog')){
  if(id!==d.dataset.id&&!document.querySelector('[data-gift]'))continue
  document.body.append(d)
  const offer=d.dataset.id,form=d.querySelector('form'),submit=form.querySelector('button[type=submit]'),error=d.querySelector('.give-error')
  const done=d.querySelector('.give-done'),heading=d.querySelector('h2')
  const pdf=done.querySelector('[download]'),lab=done.querySelector('[data-lab]')
  let until=0,via,requestId,previous,downloads=0,timeout,busy=false
  function reset(){
   clearTimeout(timeout)
   for(const link of [pdf,lab]){
    if(link.hasAttribute('href')) URL.revokeObjectURL(link.href)
    link.removeAttribute('href')
   }
   heading.textContent='Get the playbook';done.hidden=true;form.hidden=false;until=0;downloads=0
  }
  function open(source){
   if(!busy)via=source
   if(Date.now()>=until)reset()
   if(!d.open){d.showModal();d.scrollTop=0}
  }
  if(id===offer && !location.pathname.startsWith('/giveaway'))setTimeout(()=>open('popup'),3000)
  for(const btn of document.querySelectorAll('[data-gift="'+offer+'"]'))btn.onclick=()=>open('giveaway')
  d.querySelector('.give-close').onclick=()=>d.close()
  d.onclick=e=>{if(e.target===d)d.close()}
  for(const link of [pdf,lab]){
   link.onclick=e=>{
    if(Date.now()>=until){e.preventDefault();reset();return}
    const event={action:link===pdf?'pdf':'lab',offer,nonce:requestId}
    if(link===pdf)event.count=++downloads
    post(event).catch(()=>{})
   }
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   if(busy)return
   const f=form.elements
   if(!f.name.value.trim()){error.textContent='Enter your name.';f.name.focus();return}
   if(!window.crypto?.subtle){error.textContent='Open the secure site in a current browser.';return}
   busy=true;submit.disabled=true;submit.dataset.label=submit.textContent;submit.textContent='Saving…';error.textContent=''
   const payload={action:'signup',offer,via,info,name:f.name.value.trim(),email:f.email.value.trim(),jobs:f.jobs.checked,news:f.news.checked,website:f.website.value}
   const signature=JSON.stringify(payload)
   if(previous!==signature||!requestId)requestId=nonce()
   previous=signature
   try{
    const r=await post({...payload,nonce:requestId})
    if(!r.ok){
     if(r.error==='expired')requestId=null
     error.textContent=r.error==='invalid'?'Enter your name and a valid email address.':'Sign-up is temporarily unavailable. Try again shortly.'
     return
    }
    const [documentBlob,labBlob]=await Promise.all([
     media(r.media[0],'c1f2dba01b23a722c9af7b36ccceaf6669999e975d45576c5791fff18fcf2c2f','application/pdf'),
     media(r.media[1],'228255ec98798d0168ba5d74d3a48ca984d7e1db7f2a3d0628a7268fb6e7c245','text/html;charset=utf-8')
    ])
    pdf.href=URL.createObjectURL(documentBlob);lab.href=URL.createObjectURL(labBlob)
    previous=null;until=Date.now()+r.remaining
    form.hidden=true;done.hidden=false;heading.textContent='Your playbook is ready'
    form.reset();pdf.focus();d.scrollTop=0
    timeout=setTimeout(reset,r.remaining)
   }catch{error.textContent='Could not load your playbook. Check your connection and try again.'}
   finally{busy=false;submit.disabled=false;submit.textContent=submit.dataset.label}
  }
 }
})()
