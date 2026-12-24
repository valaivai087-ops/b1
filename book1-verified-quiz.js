(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const shuffle = a => {a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const lessons = [...document.querySelectorAll('main section')].map(section => {
   const sentences=[...section.querySelectorAll('.sentence-en')].map(el=>({en:el.textContent.trim(),zh:el.closest('tr')?.querySelector('.zh-line')?.textContent.trim()})).filter(x=>x.en&&x.zh);
   const words=[...section.querySelectorAll('tr')].flatMap(row=>{const cell=row.cells[0],b=cell?.querySelector(':scope > b');if(!b)return [];const clone=cell.cloneNode(true);clone.querySelectorAll('button,.tts-pack').forEach(x=>x.remove());const meaning=clone.innerHTML.split(/<br\s*\/?>/i).slice(1).join(' ');const temp=document.createElement('div');temp.innerHTML=meaning;const zh=temp.textContent.trim().split(/[A-Za-z]/)[0].trim();return zh?[{en:b.textContent.trim(),zh}]:[]});
   return {id:section.id,title:section.querySelector('h2').textContent.replace(' ? ',' · '),section,sentences,words};
 });
 lessons.forEach(l=>{l.section.querySelector('h2').textContent=l.title;const p=l.section.querySelector(':scope > p');if(p)p.textContent=`${l.sentences.length} 句課文 · ${l.words.length} 個單字`;});
 const rules=[
  [/\b(enjoy(?:ed|s)?)\s+(\w+ing)\b/i,2,['to use','use','used'],'enjoy 後接名詞或動名詞（V-ing），表示喜歡做某事。'],
  [/\b(could|can|must|should|would|will)\s+(take|ask|rest|swim|save|see|accomplish|help|detect|be|sense|use|recycle|spend|read)\b/i,2,[], '情態助動詞後接原形動詞。'],
  [/\b(such as)\b/i,1,['such that','as such','so as'],'such as 用來舉例，意為「例如」。'],
  [/\b(for the first time)\b/i,1,['at the first time','in first time','on the first time'],'for the first time 是「第一次」的固定搭配。'],
  [/\b(There)\s+(were|was|are|is)\b/,2,['be','been','being'],'There + be 表示存在；be 動詞依後面的名詞及時間變化。'],
  [/\b(because|although|unless|while|when|if)\b/i,1,['despite','during','because of'],'此處連接完整子句，需使用連接詞；despite、during、because of 後通常接名詞或動名詞。'],
  [/\b(has|have|had)\s+(been)\b/i,2,['be','being','is'],'完成式使用 have / has / had + 過去分詞；be 的過去分詞是 been。']
 ];
 function grammar(lesson){return lesson.sentences.flatMap(s=>{for(const [re,g,wrong,explain] of rules){const m=re.exec(s.en);if(!m)continue;const answer=m[g];if(re===rules[1][0] && !/^[a-z]+$/i.test(answer))continue;let options=wrong.length?wrong:[answer+'s',answer+'ing','to '+answer];options=options.filter(x=>x.toLowerCase()!==answer.toLowerCase());const start=m.index+m[0].lastIndexOf(answer);return [{id:lesson.id+'g'+s.en,kind:'grammar',prompt:s.en.slice(0,start)+' ____ '+s.en.slice(start+answer.length),answer,options:shuffle([answer,...options.slice(0,3)]),explain,context:s.en,zh:s.zh}]}return []})}
 const key='b1-practice-v1';let saved={history:[],wrong:{}};let storageOK=true;
 try{const v=JSON.parse(localStorage.getItem(key));if(v&&Array.isArray(v.history)&&v.wrong&&typeof v.wrong==='object')saved=v}catch{storageOK=false}
 function persist(){try{localStorage.setItem(key,JSON.stringify(saved))}catch{storageOK=false} }
 const labels={vocab:'單字：英翻中',reverse:'單字：中翻英',listen:'聽力辨字',grammar:'文法填空',meaning:'課文句意',translation:'中翻英選擇題',review:'錯題重練'};
 const titles={vocab:'看英文，選中文',reverse:'看中文，選英文',listen:'先聽發音，再選單字',grammar:'選出符合課文的答案',meaning:'選出最貼近英文的意思',translation:'看中文，選出意思相符的英文',review:'把錯過的題再練一次'};
 let mode='reading',kind='vocab',run=null;
 const LIMIT_MS=30*60*1000,TIMED_PREFIX='b1-mixed50-timed-v1:';
 let countdownInterval=null;
 const timedKey=owner=>TIMED_PREFIX+owner;
 const ownerNow=()=>window.LifeOSGrades?.getProfile()?.studentKey;
 function loadTimed(owner){if(!owner)return null;try{const x=JSON.parse(localStorage.getItem(timedKey(owner))||'null');return x&&x.owner===owner&&x.questions?.length===50&&Number.isFinite(x.deadline)&&typeof x.token==='string'&&['active','finished'].includes(x.state)&&Number.isInteger(x.index)&&x.index>=0&&x.index<50?x:null}catch{return null}}
 function writeTimed(x){try{x.rev=(x.rev||0)+1;localStorage.setItem(timedKey(x.owner),JSON.stringify(x));return true}catch{return false}}
 function clearTimed(x){try{const old=loadTimed(x.owner);if(old?.token===x.token)localStorage.removeItem(timedKey(x.owner))}catch{}}
 function stopCountdown(){if(countdownInterval!==null)clearInterval(countdownInterval);countdownInterval=null}
 function drawTimer(){const el=$('b1-exam-clock');if(!el||!run||run.state!=='active')return;const sec=Math.max(0,Math.ceil((run.deadline-Date.now())/1000));el.textContent='剩餘 '+String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')+'（限時 30 分鐘）';el.style.background=sec<=300?'#a71919':'#17463b'}
 function switchToTimed(x){if(!x)return;const id=x.unit.split(' · ')[0];if(lessons.some(l=>l.id===id))$('learn-lesson').value=id;history.replaceState(null,'','#'+id);mode='quiz';document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));lessons.forEach(l=>l.section.hidden=l!==lesson());run=x;if(x.state==='finished'){showResult(x);return}if(!guard.open)lockQuiz();renderQuestion();startCountdown()}
 // Consult stored state before all answer actions, so another tab cannot start a
 // fresh timer or overwrite a newer locked response for this same student.
 function synchronize(){if(!run)return false;const latest=loadTimed(run.owner);if(latest&&latest.token===run.token&&latest.rev>run.rev){switchToTimed(latest);return false}if(latest&&latest.token!==run.token){switchToTimed(latest);return false}if(!latest){stopCountdown();unlockQuiz();run=null;renderHome();return false}return run.state==='active'}
 function deadlineReached(){if(!run||run.state!=='active')return false;if(Date.now()<run.deadline)return false;expire();return true}
 function startCountdown(){stopCountdown();if(deadlineReached())return;drawTimer();countdownInterval=setInterval(()=>{if(!run||run.state!=='active'){stopCountdown();return}if(!synchronize())return;if(!deadlineReached())drawTimer()},250)}
 function resumeTimed(){const p=ownerNow();if(!p)return false;const x=loadTimed(p);if(!x)return false;if(run&&run.token===x.token&&run.rev===x.rev)return true;switchToTimed(x);return true}
 function checkOnReturn(){if(run?.state==='active'&&synchronize()){if(!deadlineReached())drawTimer()}else if(!run)resumeTimed()}
 window.addEventListener('pageshow',checkOnReturn);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkOnReturn()});
 window.addEventListener('storage',e=>{if(e.key&&e.key===timedKey(ownerNow())){if(run?.state==='active')synchronize();else if(!run)resumeTimed()}});
 const guard=document.createElement('dialog');
 guard.id='b1-guard';guard.setAttribute('aria-label','作答中的測驗');
 guard.style.cssText='box-sizing:border-box;position:fixed;inset:0;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;margin:0;padding:clamp(8px,3vw,24px);border:0;border-radius:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;background:#f5f1e8';
 const mask=document.createElement('style');mask.textContent='#b1-guard::backdrop{background:#152c27}#b1-guard>#learn-stage{max-width:48rem;margin:0 auto}#b1-guard .question-card{overflow-wrap:anywhere}#b1-guard .question-card form input{box-sizing:border-box;max-width:100%;font-size:max(16px,1em)}body.b1-quiz-lock > :not(#b1-guard):not(#lg-dialog){visibility:hidden!important}';
 document.head.append(mask);document.body.append(guard);
 guard.addEventListener('cancel',e=>e.preventDefault());
 function lockQuiz(){window.speechSynthesis?.cancel();guard.append($('learn-stage'));guard.showModal();document.body.classList.add('b1-quiz-lock')}
 function unlockQuiz(){if(guard.open)guard.close();const stage=$('learn-stage');if(stage&&stage.parentElement===guard)panel.append(stage);document.body.classList.remove('b1-quiz-lock')}
 window.addEventListener('beforeunload',e=>{if(guard.open){e.preventDefault();e.returnValue=''}});
 const panel=document.createElement('div');panel.id='learning';panel.innerHTML=`<div class="learn-intro"><span class="eyebrow">ENGLISH BOOK 1 / 練習室</span><h2>讀懂，再練會。</h2><p>從課文出發，練習單字、文法與翻譯。每天一小回合，累積你的進步。</p></div><div class="learn-controls"><label>選擇課程<select id="learn-lesson">${lessons.map(l=>`<option value="${l.id}">${esc(l.title)}</option>`).join('')}</select></label><span>全課混合卷固定 50 題｜限時 30 分鐘</span><a id="teacher-link" target="_blank" rel="noopener">本課教師講義 ↗</a></div><div class="learn-tabs" role="group" aria-label="學習模式">${[['reading','課文閱讀'],['quiz','本課測驗'],['history','學習紀錄']].map(([m,t])=>`<button data-mode="${m}" aria-pressed="${m==='reading'}">${t}</button>`).join('')}</div><div id="learn-stage"></div>`;
 document.querySelector('main').before(panel);
 function lesson(){return lessons.find(l=>l.id===$('learn-lesson').value)}
 function distinct(list,key){return [...new Map(list.map(x=>[x[key].trim().toLowerCase(),x])).values()]}
 function four(answer,others){const pool=[...new Set(others)].filter(x=>x.toLowerCase()!==answer.toLowerCase());return shuffle([answer,...shuffle(pool).slice(0,3)]);}
 const originalGrammar={"L1":[["Yesterday, our club ____ its first meeting.","held","holds","holding","hold","Yesterday 是過去時間；hold 的過去式是 held。"],["Liam enjoys ____ short videos for the class.","making","make","made","makes","enjoy 後描述活動，用 V-ing。"],["I know that the new students ____ nervous today.","are","is","be","am","that 子句的主詞 students 是複數，配 are。"],["The room looks ____ in the morning light.","bright","brightly","brightness","brighten","looks 在此指「看起來」；用形容詞描述房間。"]],"L2":[["It is helpful ____ a note before you leave.","to write","writing","wrote","writes","It is＋形容詞＋to V 表示做某事如何。"],["____ a diary helps me remember small things.","Keeping","Kept","Keeps","Keep to","動作放主詞位置時，可用動名詞 Keeping。"],["We ____ this routine for three weeks, and we still follow it.","have followed","has followed","are following since","will follow yesterday","過去開始且持續到現在，用 have＋過去分詞。"],["____ the directions carefully prevents mistakes.","Reading","Read to","Reads","Has read","Reading the directions 是整個句子的主詞。"]],"L3":[["Do you know where this bird ____ at night?","sleeps","does sleep it","does it sleep","sleeping","where 引導間接問句，後面先主詞再動詞。"],["This nest is ____ than the old one.","safer","safest","safely","safety","有 than 時用比較級；safe 的比較級是 safer。"],["The guide lowered her voice ____ the animals avoid waking up.","to help","helped","helps","had helped","to help 表示放低聲音的目的。"],["It is reported ____ the zoo will open at six tomorrow.","that","despite","during","by","It is reported that 後接報導內容的完整子句。"]],"L4":[["The volunteer ____ found the missing leash called us.","who","whose","where","when","空格後直接接動詞 found，需能代替人的關係代名詞 who。"],["My aunt, ____ lives in Tainan, takes care of three dogs.","who","that","where","which","逗號後的補充資訊指人用 who，不能用 that。"],["We stayed outside until the rescue team ____.","arrived","to arrive","arriving","arrival","until 後此處是完整子句，主詞 team 需配動詞。"],["That is the shelter ____ the puppies stayed last night.","where","who","which it","whose","where 表示「在那個地方」；其後已有完整主詞和動詞。"]],"L5":[["The sign asks visitors to let the gate ____ slowly.","close","to close","closing","closed","let＋受詞＋原形動詞。"],["The old bottles ____ into garden pots last year.","were made","made by","are making","had making","瓶子被做成花盆；last year 要搭配過去被動。"],["They called off the picnic because ____ was raining heavily.","it","of the rain","during the rain","despite the rain","because 後需完整子句；it was raining 才完整。"],["The new shade made the room much ____.","cooler","cooling it","coolness","cools","make＋受詞＋形容詞描述造成的狀態；cooler 與 much 搭配。"]],"L6":[["The path was ____ narrow that only one person could pass at a time.","so","such","enough","too","形容詞 narrow 前用 so，再接 that 說明結果。"],["It was ____ a steep hill that we had to stop twice.","such","so","as","very","such＋a＋形容詞＋單數名詞，後接 that。"],["It was in this room ____ the volunteers first met.","that","who","what","when did","It was＋強調部分＋that；這裡強調地點。"],["The door was so heavy ____ two people had to open it.","that","as if it","than","because of","so heavy that 表示重到需要兩人打開。"],["They were ____ useful plans that the whole team agreed to try them.","such","so","too","enough","such＋形容詞＋複數名詞，後接 that。"]],"L7":[["We still do not know ____ to begin without the missing instructions.","how","that","during","although","how to begin 表示「要怎麼開始」。"],["I had my bike ____ at the shop yesterday.","repaired","repair","repairing","to repair","have＋東西＋過去分詞；表示請人修腳踏車。"],["You can save money by ____ tools with your neighbors.","sharing","share","shared","shares","介系詞 by 後用動名詞，表示用什麼方法。"],["I saw Mina ____ the finish line from start to finish.","cross","to cross","crossed","crosses","see＋人＋原形動詞，可描述看到完整動作。"],["The students had the classroom windows ____ before the open house.","cleaned","clean","to clean","cleaning themselves","窗戶是被清潔；have＋東西＋過去分詞。"]],"L8":[["The more clearly you label the boxes, ____ it is to find things.","the easier","the easiest","more easily","an easier","the 比較級…，the 比較級…表示「越……越……」。"],["The cashier moved the sign so that customers ____ see it clearly.","could","despite","for","because of","so that 後接完整子句；could 表示能夠。"],["This coupon can ____ only once.","be used","use by","been used","be using","優惠券是被使用；can＋be＋過去分詞。"],["The longer we waited, ____ the line became.","the shorter","very short","the shortest than","shorter than","成對比較使用 the＋比較級。"]],"L9":[["I chose to sketch the wall rather than ____ it.","paint","painting on it","paints","painted","chose to sketch 和 rather than 後的 paint 並列。"],["____ down the street, Mia noticed a fresh mural.","Walking","Walks","Walked by","Will walk","同一主詞 Mia 一邊走一邊看見，用 -ing。"],["It is difficult ____ the message from a distance.","to read","reading","reads","readable","It is＋形容詞＋to V 說明做某事如何。"],["The class spent two hours ____ the project.","planning","plan","to plan it","planned","spend＋時間＋V-ing 表示花時間做某事。"],["He decided to remove the paper rather than ____ it on the wall.","leave","left","leaves","leaving there","rather than 前後並列動詞 remove 和 leave。"]]};
 function makeBank(l,type){
   const words=distinct(l.words,'en'), sentences=distinct(l.sentences,'en');
   const allWords=lessons.flatMap(x=>x.words), allSents=lessons.flatMap(x=>x.sentences);
   const options=(answer,local,global)=>four(answer,local.filter(x=>x.toLowerCase()!==answer.toLowerCase()).length>=3?local:global);
   if(type==='vocab')return words.map(w=>({id:l.id+'v'+w.en,kind:type,prompt:w.en,answer:w.zh,options:options(w.zh,words.map(x=>x.zh),allWords.map(x=>x.zh)),context:w.en})).filter(x=>x.options.length===4);
   if(type==='reverse')return distinct(words,'zh').map(w=>({id:l.id+'r'+w.en,kind:type,prompt:w.zh,answer:w.en,options:options(w.en,words.filter(x=>x.zh!==w.zh).map(x=>x.en),allWords.filter(x=>x.zh!==w.zh).map(x=>x.en)),context:w.en})).filter(x=>x.options.length===4);
   if(type==='listen')return words.map(w=>({id:l.id+'l'+w.en,kind:type,prompt:'按下播放，聽出是哪個英文單字。',answer:w.en,options:options(w.en,words.map(x=>x.en),allWords.map(x=>x.en)),context:w.en})).filter(x=>x.options.length===4);
   if(type==='meaning')return sentences.map(q=>({id:l.id+'m'+q.en,kind:type,prompt:q.en,answer:q.zh,options:options(q.zh,sentences.map(x=>x.zh),allSents.map(x=>x.zh)),context:q.en})).filter(x=>x.options.length===4);
   if(type==='grammar')return distinct([...grammar({...l,sentences}), ...(originalGrammar[l.id]||[]).map(([prompt,answer,b,c,d,explain],index)=>({id:l.id+'originalGrammar'+index,kind:'grammar',prompt,answer,options:shuffle([answer,b,c,d]),explain,context:prompt.replace('____',answer),zh:''}))],'prompt').filter(x=>new Set(x.options.map(option=>option.toLowerCase())).size===4);
   if(type==='translation')return distinct(sentences,'zh').map(s=>({id:l.id+'t'+s.en,kind:type,prompt:s.zh,answer:s.en,context:s.en,zh:s.zh,options:options(s.en,sentences.filter(x=>x.zh!==s.zh).map(x=>x.en),allSents.filter(x=>x.zh!==s.zh).map(x=>x.en))})).filter(x=>x.options.length===4);
   const byId=new Map(Object.keys(labels).filter(k=>k!=='review').flatMap(k=>makeBank(l,k)).map(q=>[q.id,q]));return Object.keys(saved.wrong).map(id=>byId.get(id)).filter(Boolean);
 }

 const mixedLabel='全課混合卷（50 題）';
 const canonTyped=s=>String(s).normalize('NFKC').toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[.!?。]+$/,'').replace(/\s+/g,' ');
 function fullWrittenBank(l){
  const terms=distinct(l.words,'en').filter(w=>/^[A-Za-z][A-Za-z'’-]*(?: [A-Za-z][A-Za-z'’-]*)*$/.test(w.en));
  const blocks=distinct(l.sentences,'en').flatMap((x,i)=>{
   const matches=[...x.en.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)].filter(m=>m.index>0&&m[0].length>=3);
   matches.sort((a,b)=>b[0].length-a[0].length);
   const m=matches.find(z=>!/^\s*Always\b/.test(z[0]));
   if(!m)return [];
   const answer=m[0], clue='（字首 '+answer[0].toLowerCase()+'，'+answer.length+' 個字元）';
   return [{id:l.id+'-mix50-context-'+i,kind:'written',prompt:x.en.slice(0,m.index)+'＿＿'+x.en.slice(m.index+answer.length)+'\n'+clue+'\n'+x.zh,answer,context:x.en,explain:'根據本課句子的中文和字首，填出課文原字。'}];
  });
  const wantTerms=Math.min(30,terms.length);
  const wanted=terms.slice(0,wantTerms).map((w,i)=>{
    const listening=i%3===0;
    const shape=w.en.split(' ').map(x=>x[0].toLowerCase()+'…（'+x.length+' 字元）').join(' ');
    return {id:l.id+'-mix50-word-'+i,kind:listening?'listen':'written',prompt:listening?'播放發音，打出你聽到的單字或片語。':w.zh+'｜依字首填本課英文：'+shape,answer:w.en,context:w.en,explain:listening?'對照正確拼法，注意字尾。':'依本課用字與拼法判分。'};
  });
  const mix=[];let i=0,j=0;
  while(mix.length<50&&(i<wanted.length||j<blocks.length)){if(i<wanted.length)mix.push(wanted[i++]);if(mix.length<50&&j<blocks.length&&j<50-wantTerms)mix.push(blocks[j++]);if(i===wanted.length&&j>=50-wantTerms)break;}
  return mix.length===50?mix:[];
 }

 function bank(){return fullWrittenBank(lesson())}
 function setMode(next){if(guard.open)return;if(run?.state==='finished'&&loadTimed(run.owner)){showResult(run);return}if(resumeTimed())return;mode=next;run=null;window.speechSynthesis?.cancel();document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));lessons.forEach(l=>l.section.hidden=l!==lesson());$('teacher-link').href='https://valaivai087-ops.github.io/lifeos-line-apps-20260817/four-in-one-teacher/#B1-L'+lesson().id.slice(1).padStart(2,'0');renderHome()}
 function renderHome(){if(mode==='reading'){$('learn-stage').innerHTML='<p class="learn-note">本課完整課文、句型圖解與單字都在下方，新增練習接在教材之後。寬表格可左右滑動。</p>';return}if(mode==='history'){$('learn-stage').innerHTML=`<h3>最近練習</h3><p>${storageOK?'紀錄儲存在此瀏覽器；換裝置不會同步。':'瀏覽器未允許儲存，紀錄暫存在本次頁面。'}</p>${saved.history.length?'<ul class="history-list">'+saved.history.slice().reverse().slice(0,30).map(h=>`<li>${esc(h.date)} · ${esc(h.lesson)} · ${esc(h.label)} <b>${h.score}/${h.total}</b></li>`).join('')+'</ul>':'<p>完成第一回合後，就能看到成績。</p>'}`;return}const grades=window.LifeOSGrades;const stage=$('learn-stage');
   if(!grades?.hasIdentity()){stage.innerHTML='<div class="start-card"><h3>本課測驗</h3><p role="status">'+(grades?.isRestoringIdentity?.()?'正在帶入已綁定身分，請稍等。':'先確認學生身分，才能開始作答。')+'</p>'+(!grades?.isRestoringIdentity?.()?'<button class="primary" id="b1-identify">確認學生身分</button>':'')+'</div>';const b=$('b1-identify');if(b)b.onclick=()=>grades?.require();return}
   const n=bank().length;stage.innerHTML='<div class="start-card"><h3>'+mixedLabel+'</h3><p>詞義、聽寫和課文語境填答。整卷無單選或自評。開始後倒數 30 分鐘；時間到自動交卷，未答題不計分，重整頁面不會重置時間。</p><button id="learn-start" class="primary">開始作答</button></div>';
   $('learn-start').disabled=n!==50;$('learn-start').onclick=()=>start(bank());}
 function start(questions){const grades=window.LifeOSGrades;if(questions.length!==50||!grades?.require())return;
 const owner=ownerNow();if(!owner)return;const existing=loadTimed(owner);if(existing){switchToTimed(existing);return}
 const attempt={token:grades.newId(),questions,index:0,score:0,checked:false,missed:[],owner,unit:lesson().id+' · '+mixedLabel,deadline:Date.now()+LIMIT_MS,state:'active',draft:'',rev:0};
 if(!writeTimed(attempt)){const root=$('learn-stage');const p=document.createElement('p');p.setAttribute('role','alert');p.textContent='瀏覽器無法保存計時紀錄，請改用允許本機儲存的瀏覽器後再測驗。';root.append(p);return}
 run=attempt;lockQuiz();renderQuestion();startCountdown();}
 window.addEventListener('lifeos-quiz-identity',()=>{const owner=ownerNow();if(run&&run.owner!==owner){stopCountdown();unlockQuiz();run=null}if(resumeTimed())return;if(mode==='quiz'&&!run)renderHome()});
 function renderQuestion(){
 window.speechSynthesis?.cancel();
 const q=run.questions[run.index];const root=$('learn-stage');
 root.replaceChildren();guard.scrollTop=0;const box=document.createElement('div');box.className='question-card';root.append(box);
 const put=(tag,msg)=>{const e=document.createElement(tag);if(msg)e.textContent=msg;box.append(e);return e};
 const clock=put('p','');clock.id='b1-exam-clock';clock.setAttribute('role','timer');clock.style.cssText='position:static;background:#17463b;color:white;padding:10px;border-radius:8px;text-align:center;font-weight:900;font-size:22px;margin:0 0 8px';drawTimer();
 const scoreLine=put('p','第 '+(run.index+1)+' / '+run.questions.length+' 題｜目前卷面得分 '+run.score+' / '+run.questions.length+' 分');scoreLine.id='b1-current-score';scoreLine.setAttribute('aria-live','polite');
 const prompt=put('h3',q.prompt);prompt.style.whiteSpace='pre-line';
 if(q.kind==='listen'){const b=put('button','播放發音');b.onclick=e=>window.b1Speak(q.context,e.currentTarget);}
 const form=put('form'), input=document.createElement('input'),send=document.createElement('button');
 input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','輸入英文答案');send.type='submit';send.textContent='送出並鎖定';form.append(input,send);
 const feedback=put('div');feedback.id='answer-feedback';feedback.setAttribute('role','status');
 const next=put('button','下一題');next.id='next-question';next.hidden=true;
 input.value=run.draft||'';
 input.oninput=()=>{if(!synchronize()||deadlineReached()||run.checked)return;run.draft=input.value;writeTimed(run)};
 form.onsubmit=e=>{e.preventDefault();if(!synchronize()||deadlineReached()||run.checked||!input.value.trim())return;run.draft=input.value;const ok=canonTyped(run.draft)===canonTyped(q.answer);input.readOnly=true;send.disabled=true;finishAnswer(q,ok);};
 next.onclick=()=>{if(!synchronize()||deadlineReached()||!run.checked)return;if(run.index===run.questions.length-1){complete(false);return}run.index++;run.checked=false;run.lastGood=false;run.draft='';writeTimed(run);renderQuestion()};
 if(run.checked){input.readOnly=true;send.disabled=true;showFeedback(q,run.lastGood,false)}
 }
 function finishAnswer(q,good){if(run.checked)return;run.checked=true;run.lastGood=good;if(good){window.B1Points?.quiz(run.token+':'+run.index,q.kind);run.score++;delete saved.wrong[q.id]}else{saved.wrong[q.id]=q;run.missed.push(q)}persist();writeTimed(run);showFeedback(q,good,true)}
 function showFeedback(q,good,play){const scoreLine=$('b1-current-score');if(scoreLine)scoreLine.textContent='第 '+(run.index+1)+' / '+run.questions.length+' 題｜目前卷面得分 '+run.score+' / '+run.questions.length+' 分';$('answer-feedback').innerHTML=`<p class="${good?'good':'bad'}"><b>${good?'✓ 答對了！':'✗ 答錯了！'}</b>｜本題得分：<b>${good?1:0} / 1 分</b></p><p>正確答案：${esc(q.answer)}</p><p>目前卷面得分：${run.score} / ${run.questions.length} 分；已答 ${run.index+1} 題；本題不能修改。</p><p>解析：</p>${q.explain?`<p>${esc(q.explain)}</p><p>${esc(q.context)}${q.zh?'<br>'+esc(q.zh):''}</p>`:`<p>${{vocab:'這是題目單字對應的中文意思。',reverse:'這個英文單字符合題目給的中文意思。',listen:'錄音念的是正確答案這個字。可再聽一次，對照發音與拼法。',meaning:'這個選項與題目的英文句意相符。',translation:'這個英文選項完整表達題目的中文意思。'}[q.kind]||''}</p>`}<button id="question-speak">🔊 聽英文</button>`;$('question-speak').onclick=e=>window.b1Speak(q.context,e.currentTarget);$('next-question').hidden=false;$('next-question').textContent=run.index===run.questions.length-1?'查看結果 →':'下一題 →';$('next-question').focus();if(play)window.B1Audio?.play(q.context,$('question-speak'),false)}
 function expire(){
 if(!run||run.state!=='active')return;
 // Preserve any answer typed before the deadline, then treat every remaining
 // unanswered question as incorrect. The grade token remains unchanged.
 const first=run.index;
 if(!run.checked&&run.draft.trim()){
 const q=run.questions[first],good=canonTyped(run.draft)===canonTyped(q.answer);
 if(good){window.B1Points?.quiz(run.token+':'+first,q.kind);run.score++;delete saved.wrong[q.id]}else{saved.wrong[q.id]=q;run.missed.push(q)}
 run.checked=true;run.lastGood=good;
 }
 for(let i=first+(run.checked?1:0);i<run.questions.length;i++){const q=run.questions[i];saved.wrong[q.id]=q;run.missed.push(q)}
 persist();complete(true);
 }
 function complete(timedOut){
 window.speechSynthesis?.cancel();
 if(!run||run.state!=='active')return;
 stopCountdown();run.state='finished';run.timedOut=!!timedOut;writeTimed(run);showResult(run);
 }
 function showResult(attempt){
 const total=attempt.questions.length;stopCountdown();unlockQuiz();
 const label=mixedLabel;
 try{const v=JSON.parse(localStorage.getItem(key)||'null');if(v&&Array.isArray(v.history))saved.history=v.history}catch{}
 if(!saved.history.some(h=>h.token===attempt.token)){saved.history.push({token:attempt.token,date:new Date().toLocaleString('zh-TW'),lesson:attempt.unit.split(' · ')[0],label,score:attempt.score,total});saved.history=saved.history.slice(-100);persist()}
 $('learn-stage').innerHTML=`<div class="start-card" data-lg-score><span class="eyebrow">${attempt.timedOut?'時間到，自動交卷':'回合完成'}</span><h3>${attempt.score} / ${total}</h3><p>本卷錯題：${attempt.missed.length} 題。</p><p id="b1-save-status" role="status"></p><button id="b1-retry-save" hidden>重試送出本回合</button> <button id="again" class="primary" disabled>再練一回合</button></div>`;
 const status=$('b1-save-status'),resend=$('b1-retry-save'),again=$('again');let sending=false;
 const send=async()=>{if(sending||run!==attempt)return;if(window.LifeOSGrades?.officialScores?.().some(r=>r.unit===attempt.unit)){status.textContent='已完成練習；首次正式成績不變。';clearTimed(attempt);again.disabled=false;return;}if(attempt.owner!==window.LifeOSGrades?.getProfile()?.studentKey||!attempt.owner){status.textContent='學生身分已變更，本回合不能送出。';return}
 sending=true;resend.hidden=true;status.textContent='正在送出成績…';
 try{await window.LifeOSGrades.recordVerified({id:attempt.token,unit:attempt.unit,correct:attempt.score,total,selfAssessed:false});status.textContent='雲端已確認收到本回合成績。';clearTimed(attempt);again.disabled=false}
 catch{status.textContent='雲端尚未確認收到。本回合可重試，不會重複計分。';resend.hidden=false}
 finally{sending=false}};
 resend.onclick=send;again.onclick=()=>{run=null;start(bank())};send();
 }
 panel.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));$('learn-lesson').onchange=()=>{history.replaceState(null,'','#'+lesson().id);setMode(mode)};
 document.querySelector('nav').addEventListener('click',e=>{const a=e.target.closest('a');if(guard.open){e.preventDefault();return}if(a){$('learn-lesson').value=a.hash.slice(1);setMode('reading')}});
 window.addEventListener('hashchange',()=>{if(guard.open)return;const id=location.hash.slice(1).replace(/^B1-L0?/,'L');if(lessons.some(l=>l.id===id)){$('learn-lesson').value=id;setMode('reading')}});
 const initial=location.hash.slice(1).replace(/^B1-L0?/,'L');if(lessons.some(l=>l.id===initial))$('learn-lesson').value=initial;
 setMode('reading');resumeTimed();window.B1Practice={lessons,grammar,bank,makeBank,showMode:setMode};
})();
