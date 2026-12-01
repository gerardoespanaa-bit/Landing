'use strict';
// Preferences remain local to this browser.
(()=>{
 if(window.LandingConsent)return;
 const storageKey='landing-privacy-consent-v3',legacyKey='landing-analytics-consent-v2',maxAge=180*86400000;
 const noticeVersion='privacy-2026-10-28-v3';
 function fresh(saved){const age=Date.now()-saved.updatedAt;return Number.isFinite(saved.updatedAt)&&age>=0&&age<maxAge;}
 function read(raw){
  try{const saved=JSON.parse(raw);if(saved.version!==3||saved.noticeVersion!==noticeVersion||typeof saved.analytics!=='boolean'||typeof saved.advertising!=='boolean'||!fresh(saved))return null;return Object.freeze({analytics:saved.analytics,advertising:saved.advertising});}catch{return null;}
 }
 function readLegacy(raw){
  try{const saved=JSON.parse(raw);if(!['granted','denied'].includes(saved.choice)||!fresh(saved))return null;return Object.freeze({analytics:saved.choice==='granted',advertising:false});}catch{return null;}
 }
 let preferences=null;
 try{const raw=localStorage.getItem(storageKey);preferences=raw===null?readLegacy(localStorage.getItem(legacyKey)):read(raw);}catch{}
 function clearCookies(pattern){
  const paths=new Set(['/']),segments=location.pathname.split('/').filter(Boolean);
  if(!location.pathname.endsWith('/'))segments.pop();
  let path='';for(const segment of segments){path+='/'+segment;paths.add(path);paths.add(path+'/');}
  const names=document.cookie.split(';').map(cookie=>cookie.trim().split('=')[0]).filter(name=>pattern.test(name));
  for(const name of names)for(const path of paths)for(const domain of ['',`; domain=${location.hostname}`,`; domain=.${location.hostname}`])document.cookie=`${name}=; Max-Age=0; path=${path}${domain}; SameSite=Lax`;
 }
 function removeOptionalStorage(){
  if(!preferences?.analytics)clearCookies(/^_ga(?:_|$)/);
  if(!preferences?.advertising){clearCookies(/^_(?:gcl|gac)_/);try{localStorage.removeItem('_gcl_ls');}catch{}}
 }
 removeOptionalStorage();
 function apply(next){preferences=next;removeOptionalStorage();window.dispatchEvent(new Event('landing:consent-change'));}
 window.LandingConsent=Object.freeze({
  getChoice:()=>preferences===null?null:preferences.analytics?'granted':'denied',
  getPreferences:()=>preferences,
  choose(next){
   // Compatibility calls retain their original analytics-only scope.
   if(next==='granted')next={analytics:true,advertising:false};
   else if(next==='denied')next={analytics:false,advertising:false};
   if(!next||typeof next!=='object'||Object.keys(next).sort().join(',')!=='advertising,analytics'||typeof next.analytics!=='boolean'||typeof next.advertising!=='boolean')return false;
   const selected=Object.freeze({analytics:next.analytics,advertising:next.advertising});
   try{localStorage.setItem(storageKey,JSON.stringify({version:3,noticeVersion,...selected,updatedAt:Date.now()}));localStorage.removeItem(legacyKey);}catch{}
   apply(selected);return true;
  }
 });
 window.addEventListener('storage',event=>{
  if(event.key===storageKey)apply(read(event.newValue));
  else if(event.key===null)apply(null);
  else if(event.key===legacyKey){try{if(localStorage.getItem(storageKey)===null)apply(readLegacy(event.newValue));}catch{apply(null);}}
 });
})();

(()=>{
 const consent=window.LandingConsent;
 const banner=document.getElementById('measurementConsent'),manage=document.getElementById('measurementPreferences');
 const preferences=document.getElementById('measurementDetails'),preferencesLink=document.getElementById('openMeasurementPreferences');
 const analytics=document.getElementById('consentAnalytics'),advertising=document.getElementById('consentAdvertising');
 let returnFocus=null;
 function syncConsentUI(){
  const saved=consent.getPreferences();
  banner.hidden=Boolean(preferences.open)||saved!==null;
  analytics.checked=saved?.analytics===true;advertising.checked=saved?.advertising===true;
 }
 if(consent&&typeof consent.getPreferences==='function'&&banner&&manage&&preferences&&preferencesLink&&analytics&&advertising){
  manage.hidden=false;syncConsentUI();
  function openPreferences(opener){
   returnFocus=opener;
   if(!preferences.open)preferences.showModal();
   syncConsentUI();preferences.querySelector('[data-close-measurement]').focus();
  }
  manage.addEventListener('click',()=>openPreferences(manage));
  preferencesLink.addEventListener('click',event=>{event.preventDefault();openPreferences(preferencesLink);});
  preferences.querySelector('[data-close-measurement]').addEventListener('click',()=>preferences.close());
  preferences.addEventListener('close',()=>{
   syncConsentUI();const target=returnFocus===preferencesLink&&banner.hidden?manage:returnFocus;
   if(target?.isConnected)target.focus({preventScroll:true});returnFocus=null;
  });
  for(const surface of [banner,preferences])surface.querySelectorAll('[data-consent-action]').forEach(button=>button.addEventListener('click',()=>{
   const action=button.dataset.consentAction;
   const selected=action==='accept-measurement'?{analytics:false,advertising:true}:action==='essential'?{analytics:false,advertising:false}:action==='save'?{analytics:analytics.checked,advertising:advertising.checked}:null;
   if(!selected||!consent.choose(selected))return;
   if(preferences.open)preferences.close();syncConsentUI();
  }));
  window.addEventListener('landing:consent-change',syncConsentUI);
 }
})();
