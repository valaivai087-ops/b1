(() => {
  'use strict';
  // These controls only read visible text; they never inspect the answer bank,
  // draft input, hidden answer, or the authenticated grade records.
  const btnClass = 'b1-visible-english-audio';
  const style = document.createElement('style');
  style.textContent = '.b1-visible-english-audio{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;min-width:44px;min-height:44px;padding:4px 9px;margin:3px 5px;border:1px solid #45668e;border-radius:8px;background:#edf4ff;color:#17463b;font:inherit;font-size:.9em;cursor:pointer;white-space:normal}.b1-visible-english-audio:focus-visible{outline:3px solid #d48d29;outline-offset:2px}.b1-visible-english-audio[data-audio-error]{border-color:#a71919;color:#a71919}.b1-visible-english-audio[hidden]{display:none!important}@media print{.b1-visible-english-audio{display:none!important}}';
  document.head.append(style);
  function plain(text) {
    return String(text).normalize('NFKC').replace(/[_]{2,}/g,' blank ')
      .replace(/[\u3400-\u9fff\u3000-\u303f\uFF00-\uFFEF]+/g,' ')
      .replace(/\s+/g,' ').trim();
  }
  function isVisible(node) {
    if (!node.isConnected || node.closest('[hidden],[aria-hidden="true"]')) return false;
    if (document.body.classList.contains('b1-quiz-lock') && !node.closest('#b1-guard')) return false;
    for (let p = node; p; p=p.parentElement) {
      if (p.tagName === 'DETAILS' && !p.open && !p.querySelector(':scope > summary')?.contains(node)) return false;
      if (getComputedStyle(p).display === 'none' || getComputedStyle(p).visibility === 'hidden') return false;
    }
    return true;
  }
  function visibleText(node) {
    const walk = document.createTreeWalker(node,NodeFilter.SHOW_TEXT,{
      acceptNode(n){
        return n.parentElement?.closest('button, input, select, textarea, [hidden], [aria-hidden="true"], script, style, .b1-visible-english-audio') ||
          !isVisible(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    let parts = [], n; while(n=walk.nextNode()) parts.push(n.nodeValue);
    return parts.join(' ');
  }
  const known = new WeakMap();
  const candidates = [
    'main section .tree-text','main section [lang^="en"]',
    'main section .gf-formula','main section .gf-steps li','main section .gf-content > p',
    'main section .gf-glossary p','main section .mt-value','main section .mt-practice > p',
    'main section .mt-result > p','main section .mt-school p',
    'main section .sa-cloze-example','main section .sa-cloze-answer','main section .sa-cloze-reason',
    'main section h2',
    '#b1-guard .question-card > h3'
  ].join(',');
  function make(target,input){
    if(!isVisible(target)||target.closest('button,a,input,select,textarea,summary') || known.has(target)) return;
    if(target.closest('.sa-mask')) return;
    // Existing explicitly labelled TTS should stay the sole control.
    if(target.matches('.sentence-en,.example-en,.rel-en,td>b') ||
       target.nextElementSibling?.matches('button[data-say],button[data-gf-speak]')) return;
    if(target.querySelector('[lang^="en"]')) return;
    const raw = () => input ? visibleText(target).split(/\r?\n/)[0] : visibleText(target);
    const sample = raw();
    if(!/[A-Za-z]{2,}|\b[AI]\b/.test(sample)) return;
    const b = document.createElement('button');
    b.type='button'; b.className=btnClass;
    b.textContent='🔊 朗讀'; b.setAttribute('aria-label','朗讀英文');
    known.set(target,b);
    target.after(b);
    b.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();
      // A collapsed card or previous question is never read.
      if(!isVisible(target)||target.closest('.sa-mask')) return;
      const text=plain(raw());if(!/[A-Za-z]/.test(text)) return;
      const fail = () => {b.dataset.audioError='true';b.textContent='🔊 再試一次';b.setAttribute('aria-label','朗讀失敗，再試一次；若仍無聲，請用 Safari 或 Chrome 並確認裝置英文語音。');b.title='若仍無聲，請用 Safari 或 Chrome 並確認裝置英文語音。'};
      delete b.dataset.audioError;b.textContent='🔊 朗讀';b.title='';b.setAttribute('aria-label','朗讀英文');
      try {
        if(!window.speechSynthesis || !window.SpeechSynthesisUtterance || typeof window.b1Speak!=='function'){fail();return;}
        const u=window.b1Speak(text,b);
        if(!u){fail();return;}
        u.addEventListener('error',e=>{if(e.error!=='canceled'&&e.error!=='interrupted')fail();});
      } catch {fail();}
    });
  }
  let queued=false;
  function refresh(){
    queued=false;
    const lock=document.body.classList.contains('b1-quiz-lock');
    const roots=lock?[document.getElementById('b1-guard')]:[...document.querySelectorAll('main section:not([hidden])')];
    for(const root of roots){
      if(!root) continue;
      for(const node of root.querySelectorAll(candidates)) make(node,node.matches('#b1-guard .question-card > h3'));
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(refresh);}}
  new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.classList?.contains(btnClass))))schedule();})
    .observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','class']});
  document.addEventListener('toggle',schedule,true);
  schedule();
})();
