(()=>{'use strict';const C=window.LGCore,APP=document.currentScript.dataset.app,NAME=document.currentScript.dataset.name;let auth=null,profile=null,records=[],pending=[],busy=false;let bindingShown=null,restoringShown=false,restoring=false;const key='lifeos-grade-student-v1';const prefix='lifeos-grade-outbox-b1-v1:';
function sameOwner(p=profile){try{return !!p&&p.uid===auth?.uid&&p.uid===storedIdentity()?.uid}catch{return false}}
function owned(x,p=profile){return sameOwner(p)&&x?.data?.uid===p.uid&&x.data.studentKey===p.studentKey&&x.data.codeHash===p.codeHash&&x.data.appId===APP&&x.data.attemptKey===x.id}
function outKey(x){return prefix+encodeURIComponent(x.data.uid)+':'+encodeURIComponent(x.id)}
function restorePending(){if(!sameOwner())return;const k=prefix+encodeURIComponent(profile.uid)+':';const rows=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(k))continue;try{const x=JSON.parse(localStorage.getItem(key));if(owned(x)&&outKey(x)===key)rows.push(x)}catch{}}pending=rows}
function confirmed(r,x){return r?.id===x.id&&['uid','studentKey','codeHash','appId','unit','correct','total','points','maxPoints','selfAssessed','attemptKey'].every(k=>r[k]===x.data[k])}
window.addEventListener('online',()=>{if(profile)void flush();else void load()});
window.addEventListener('pageshow',()=>{if(profile)void flush()});
async function token(){if(!auth)auth=JSON.parse(localStorage.getItem(key)||'null');if(!auth)throw Error('請先輸入老師發的專屬驗證碼');if(auth.expires<Date.now()+60000){const r=await fetch('https://securetoken.googleapis.com/v1/token?key='+C.APIKEY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:auth.refreshToken})});const d=await r.json();if(!r.ok)throw Error('身分連線失效，請重新開啟或聯絡老師');auth.idToken=d.id_token;auth.refreshToken=d.refresh_token;auth.expires=Date.now()+Number(d.expires_in)*1000;localStorage.setItem(key,JSON.stringify(auth))}return auth.idToken}

let restoreState='checking',restoreFlight=null,lastAuto=0;
function storedIdentity(){
 const raw=localStorage.getItem(key);
 if(raw==null)return null;
 const parsed=JSON.parse(raw);
 if(!parsed?.uid||!parsed?.idToken)throw Error('手機上的綁定資料目前無法讀取');
 return parsed;
}
const guide='先回原裝置、原瀏覽器補傳，勿清除資料。換機請老師核身並重發一次性新碼，舊碼停用。iPhone 用 Safari、Android 用 Chrome 一般分頁，避免 LINE 內開或無痕。';
function checkStorage(){
 try{const k=key+'-check-'+Math.random();localStorage.setItem(k,'1');if(localStorage.getItem(k)!=='1')throw Error();localStorage.removeItem(k)}
 catch{throw Error('storage')}
}
function statusForIdentity(){
 if(profile)return '身分已確認｜只累計成功送出的測驗';
 if(restoring)return '正在確認原本綁定，不用輸入新碼。';
 if(restoreState==='retry')return '原綁定還在，這次未能完成雲端確認。按「重試原綁定」，不要重綁。';
 if(restoreState==='blocked')return '無法讀取本機身分，請確認網站儲存權限。'+guide+'';
 if(restoreState==='review')return '授權未通過，可能已重發新碼。請先重試，仍失敗請老師核對。'+guide+'';
 return '這個瀏覽器未找到綁定。換回原本的入口，或首次使用時再輸入老師發的碼。';
}
function load(){
 if(restoreFlight)return restoreFlight;
 restoreFlight=(async()=>{
  let stage='storage';
  try{
   const cached=storedIdentity();
   if(!auth&&cached)auth=cached;
   if(!auth){profile=null;records=[];restoreState='missing';return false;}
   restoreState='retry';restoring=true;render();
   stage='network';const t=await token();
   stage='profile';const next=C.unpack(await C.request(C.DB+'/englishGradeProfiles/'+auth.uid,t));
   if(!next?.studentKey||next.uid!==auth.uid){restoreState='review';return false;}
   stage='history';const rows=await C.query('englishGradeAttempts',t,C.equal('studentKey',next.studentKey));
   profile=next;records=rows;restoreState='verified';return true;
  }catch(e){
   restoreState=stage==='profile'&&e?.status===404?'missing':stage==='storage'?'blocked':([401,403,404].includes(e?.status)?'review':'retry');
   return false;
  }finally{
   if(restoreState!=='verified'){profile=null;records=[];}
   restoring=false;render();if(profile)void flush();
  }
 })().finally(()=>{restoreFlight=null;});
 return restoreFlight;
}
function retryOnReturn(){
 if(!profile&&!restoring&&(restoreState==='retry'||restoreState==='review')&&Date.now()-lastAuto>3000){lastAuto=Date.now();void load();}
}

function totals(){let a=officialScores();return{points:a.reduce((n,x)=>n+x.points,0),max:a.reduce((n,x)=>n+x.maxPoints,0),count:a.length}}
function identity(){return profile?[profile.className,profile.seat+'號',profile.studentName].join(' · '):(restoring?'確認原本綁定中':restoreState==='missing'?'此瀏覽器尚未綁定':'原綁定待確認')}
function status(s){const e=document.querySelector('#lg-status');if(e)e.textContent=s}
function render(){if(bindingShown!==profile||restoringShown!==restoring){bindingShown=profile;restoringShown=restoring;window.dispatchEvent(new Event('lifeos-quiz-identity'));}const bar=document.getElementById('lg-bar');if(!bar)return;const t=totals();bar.querySelector('#lg-person').textContent=identity();bar.querySelector('#lg-total').textContent='雲端累積測驗 '+t.points+' / '+t.max+' 分 · '+t.count+' 次';const btn=bar.querySelector('#lg-identify');btn.textContent=profile?'查看本機綁定':(restoreState==='missing'?'首次綁定／新碼復原':'重試原綁定');status(statusForIdentity());stamp()}
function stamp(){document.querySelectorAll('[data-lg-score]').forEach(el=>{let badge=el.querySelector(':scope > .lg-stamp');if(!badge){badge=document.createElement('div');badge.className='lg-stamp';el.append(badge)}const t=totals(),text=identity()+'｜雲端累積 '+t.points+' 分';if(badge.textContent!==text)badge.textContent=text})}
function dialog(){let d=document.getElementById('lg-dialog');if(!d){d=document.createElement('dialog');d.id='lg-dialog';document.body.append(d)}return d}
function bindForm(){if(profile||restoring||restoreState!=='missing')return;const d=dialog();d.innerHTML='<h2>綁定學生身分</h2><p>請使用老師發給本人的專屬驗證碼。姓名、班級與座號須和老師名單完全相同，含前導零。</p><p>'+guide+'</p><form id="lg-bind"><label>姓名<input name="studentName" required maxlength="40" autocomplete="name"></label><label>班級<input name="className" required maxlength="30"></label><label>座號<input name="seat" required maxlength="6"></label><label>首次碼或老師重發的新碼<input autocapitalize="characters" spellcheck="false" name="code" required autocomplete="off"></label><button>確認綁定</button><button type="button" id="lg-cancel">先閱讀教材</button><p id="lg-bind-error" role="alert"></p></form>';d.querySelector('#lg-cancel').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),data=Object.fromEntries([...f].map(([k,v])=>[k,String(v).trim()]));const btn=e.target.querySelector('button');btn.disabled=true;let phase='storage';const warn=d.querySelector('#lg-bind-error');warn.textContent='';
 try{checkStorage();if(storedIdentity()?.uid!==auth?.uid){await load();throw Error('changed')}
 phase='signup';if(!auth){let a=await C.request('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+C.APIKEY,null,{returnSecureToken:true});auth={uid:a.localId,idToken:a.idToken,refreshToken:a.refreshToken,expires:Date.now()+Number(a.expiresIn)*1000};phase='storage';if(storedIdentity()){auth=null;await load();throw Error('changed')}try{localStorage.setItem(key,JSON.stringify(auth))}catch(e){auth=null;throw e}}
 phase='token';const t=await token(),hash=await C.digest(data.code.replace(/[-\s]/g,'').toUpperCase());const p={uid:auth.uid,studentName:data.studentName,className:data.className,seat:data.seat,studentKey:await C.digest(data.className+'\0'+data.seat+'\0'+data.studentName),codeHash:hash};phase='storage';if(storedIdentity()?.uid!==p.uid)throw Error('changed');phase='commit';await C.request(C.DB+':commit',t,{writes:[C.write('englishGradeProfiles/'+auth.uid,p,'boundAt',false),{update:{name:C.ROOT+'/englishGradeCodes/'+hash,fields:C.fields({ownerUid:auth.uid})},updateMask:{fieldPaths:['ownerUid']},updateTransforms:[{fieldPath:'boundAt',setToServerValue:'REQUEST_TIME'}],currentDocument:{exists:true}}]});phase='receipt';await load();if(!profile||profile.uid!==p.uid)throw Error('receipt');d.close()}catch(err){if(phase==='commit'&&(!err.status||err.status===409||err.status===403)){
 await load();if(profile){d.close();return}
 }
 const msg=err.message==='changed'?'其他分頁的身分已變動，請重新整理。':phase==='storage'?'無法儲存身分，請允許網站儲存空間後再試。':phase==='receipt'?'已送出綁定，請關閉視窗並重試原綁定，勿重發。':err.status===429?'嘗試次數過多，請稍後再試。':phase==='commit'&&[400,403,404,409].includes(err.status)?'雲端未核准。請核對完整驗證碼、姓名、班級和座號。已使用或停用的碼無法換機。':err.status===401||err.status===403?'登入授權未通過，請聯絡老師。':'連線中斷或伺服器未回應，請恢復網路後重新整理確認。';
 warn.textContent=msg;if(restoreState!=='missing')warn.textContent+=' 請關閉視窗重試原綁定。'}finally{btn.disabled=false}};d.showModal()}
function requireIdentity(){if(profile)return true;if(restoring||restoreFlight)return false;if(restoreState!=='missing'){void load();return false;}if(!dialog().open)bindForm();return false}
function receipt(r){const t=totals();return '<div class="lg-receipt"><h3>測驗提交紀錄</h3><b>'+C.escape(identity())+'</b><p>'+C.escape(r.appName)+'｜'+C.escape(r.unit)+'</p><p class="lg-large">本次 '+r.points+' / '+r.maxPoints+' 分</p><p>本 APP 雲端累積：'+t.points+' / '+t.max+' 分（'+t.count+' 次）</p><p>雲端日期：'+C.date(r.submittedAt)+'</p><p>查核碼：<code>'+C.escape(r.id)+'</code></p><p>'+ (r.selfAssessed?'自評紀錄，不計入客觀測驗累積。':'本次計分由原APP產生；此憑證證明提交身分與時間，不代表監考認證。')+'</p><p>老師以成績台核對，截圖本身不是唯一依據。</p></div>'}
async function record(x){if(!profile){status('未綁定身分：本次不列入雲端正式紀錄');return}if(!Number.isInteger(x.correct)||!Number.isInteger(x.total)||x.total<1||x.correct<0||x.correct>x.total)return;const id=x.id||C.uuid();if(!sameOwner())throw Error('學生身分已變更');restorePending();const points=x.points??x.correct,maxPoints=x.maxPoints??x.total;const r={uid:auth.uid,studentName:profile.studentName,className:profile.className,seat:profile.seat,studentKey:profile.studentKey,codeHash:profile.codeHash,appId:APP,appName:NAME,unit:String(x.unit||'測驗').slice(0,150),correct:x.correct,total:x.total,points,maxPoints,selfAssessed:!!x.selfAssessed,sourceVersion:'2026-12-10',attemptKey:id};const entry={id,data:r};const old=pending.find(p=>p.id===id);if(old&&!confirmed({id,...old.data},entry))throw Error('同一回合的分數不同');if(!old){localStorage.setItem(outKey(entry),JSON.stringify(entry));pending.push(entry)}await flush()}
async function flush(){if(busy||!sameOwner())return;busy=true;try{restorePending();while(pending.length){const x=pending[0],owner=profile;if(!owned(x,owner))throw Error('學生身分已變更');const t=await token();if(!owned(x,owner)||owner!==profile)throw Error('學生身分已變更');status('正在提交雲端，請勿關閉頁面…');const path=C.DB+'/englishGradeAttempts/'+x.id;let r,commitError;
try{await C.request(C.DB+':commit',t,{writes:[C.write('englishGradeAttempts/'+x.id,x.data,'submittedAt',false)]})}catch(e){commitError=e}
try{r=C.unpack(await C.request(path,t))}catch(e){throw commitError||e}
if(!owned(x,owner)||owner!==profile||!confirmed(r,x))throw Error('收據無法確認');localStorage.removeItem(outKey(x));pending.shift();if(!records.some(a=>a.id===r.id))records.push(r);render();const d=dialog();if(d.open)d.close();d.innerHTML=receipt(r)+'<button id="lg-close">完成</button>';d.querySelector('#lg-close').onclick=()=>d.close();d.showModal();status('已封存雲端紀錄，學生端不能修改或刪除')}}catch(e){status('尚未成功提交，不能當成雲端成績。請連網後按「重試提交」。')}finally{busy=false}}
function history(){const d=dialog(),a=records.filter(x=>x.appId===APP).sort((x,y)=>y.submittedAt.localeCompare(x.submittedAt));d.innerHTML='<h2>'+C.escape(identity())+'｜測驗紀錄</h2><p>日期為雲端提交時間。自評不納入客觀測驗累積；未提交成功的分數不列入。</p>'+a.map(r=>'<details><summary>'+C.date(r.submittedAt)+'｜'+C.escape(r.unit)+'｜'+r.points+'/'+r.maxPoints+'</summary>'+receipt(r)+'</details>').join('')+'<button id="lg-close">關閉</button>';d.querySelector('#lg-close').onclick=()=>d.close();d.showModal()}
function boot(){const style=document.createElement('style');style.textContent='#lg-bar{background:#fff!important;color:#173c53!important;border:2px solid #31617a;border-radius:12px;padding:12px;margin:14px;font:16px/1.6 system-ui;position:relative;z-index:100}#lg-bar button,#lg-dialog button{padding:9px 13px;margin:4px;border:1px solid #376782;border-radius:8px;background:#fff;color:#173c53;cursor:pointer}#lg-person,#lg-total{display:inline-block;margin-right:18px;font-weight:700}#lg-status{font-size:13px}#lg-dialog{max-width:680px;width:calc(100% - 48px);max-height:85vh;overflow:auto;border:2px solid #31617a;border-radius:12px;padding:22px;background:#fff;color:#172f40;font:17px/1.7 system-ui}#lg-dialog::backdrop{background:#0008}#lg-dialog label{display:block}#lg-dialog input{display:block;width:95%;padding:8px;border:1px solid #aaa;font:inherit}.lg-stamp{font:700 15px/1.6 system-ui!important;color:#173c53!important;background:white!important;border:1px solid #aac1cf;padding:6px;margin-top:8px}.lg-large{font-size:28px;font-weight:bold}.lg-receipt code{overflow-wrap:anywhere}';document.head.append(style);const bar=document.createElement('aside');bar.id='lg-bar';bar.innerHTML='<span id="lg-person"></span><span id="lg-total"></span><div><button id="lg-identify">學生驗證碼綁定</button><button id="lg-history">有日期的累積成績</button><button id="lg-rebind">老師重發碼後重新綁定</button><button id="lg-retry">重試提交</button><a href="https://membership-app-e2147.web.app/english-grades/" target="_blank" rel="noopener">老師成績台</a></div><div id="lg-status" role="status"></div>';(APP==='core'?document.querySelector('main.main')||document.body:document.body).prepend(bar);let queued=false;new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;stamp()})}}).observe(document.body,{childList:true,subtree:true});bar.querySelector('#lg-identify').onclick=()=>profile?history():requireIdentity();bar.querySelector('#lg-history').onclick=history;bar.querySelector('#lg-retry').onclick=()=>profile?flush():load();window.addEventListener('online',retryOnReturn);window.addEventListener('pageshow',retryOnReturn);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')retryOnReturn()});bar.querySelector('#lg-rebind').onclick=()=>{restorePending();if(pending.length)return status('請先完成待提交紀錄');if(confirm('已有老師重發的新驗證碼嗎？舊紀錄仍保留，請重新綁定。')){auth=null;profile=null;records=[];localStorage.removeItem(key);restoreState='missing';render();bindForm()}};render();load();window.addEventListener('beforeunload',e=>{if(pending.length){e.preventDefault();e.returnValue=''}})}
async function recordVerified(x){
 if(!profile||!x.id||!Number.isInteger(x.correct)||!Number.isInteger(x.total)||x.total<1||x.correct<0||x.correct>x.total)throw Error('invalid');
 const owner=profile;
 const existing=()=>records.find(r=>r.id===x.id&&r.studentKey===owner.studentKey&&r.appId===APP&&r.unit===x.unit);
 if(existing()){const r=existing();if(r.correct!==x.correct||r.total!==x.total||r.selfAssessed!==!!x.selfAssessed)throw Error('正式收據與本次答案不符');return r;}
 await record(x);
 if(profile!==owner||!sameOwner(owner))throw Error('identity changed');
 const r=existing();if(!r)throw Error('not confirmed');return r;
 }
 function officialScores(){
 const first=new Map();for(const r of records.filter(r=>profile&&r.studentKey===profile.studentKey&&r.appId===APP&&!r.selfAssessed).sort((a,b)=>String(a.submittedAt).localeCompare(String(b.submittedAt))))if(!first.has(r.unit))first.set(r.unit,r);
 return [...first.values()].map(({unit,points,maxPoints})=>({unit,points,maxPoints}));
 }
 window.LifeOSGrades={require:requireIdentity,record,recordVerified,officialScores,newId:C.uuid,identity,stamp,getProfile:()=>profile,hasIdentity:()=>!!profile,isRestoringIdentity:()=>restoring};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',boot):boot();})();
