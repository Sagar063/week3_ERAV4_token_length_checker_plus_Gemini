
// === Gemini Addons (v3-stable) ===
// This file never touches your existing handlers. It just observes the JSON box.

(function(){
  function $(sel){ return document.querySelector(sel); }
  function escapeHtml(s){ return String(s).replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

  // Pretty render
  function renderGemini(data){
    const box = $("#gemini-sections"); if(!box) return;
    const chips=(arr)=>`<div class="chips">${(arr||[]).map(x=>`<span class="chip">${escapeHtml(x)}</span>`).join(" ")}</div>`;
    const parts=[];
    if(data.summary)     parts.push(`<div class="card slim"><h4>Summary</h4><pre>${escapeHtml(data.summary)}</pre></div>`);
    if(data.simplified)  parts.push(`<div class="card slim"><h4>Simplified</h4><p>${escapeHtml(data.simplified)}</p></div>`);
    if(Array.isArray(data.keywords)&&data.keywords.length) parts.push(`<div class="card slim"><h4>Keywords</h4>${chips(data.keywords)}</div>`);
    const hashtags=(Array.isArray(data.hashtags)?data.hashtags:[]).map(h=>h.startsWith('#')?h:('#'+String(h).replace(/^#+/,'')));
    if(hashtags.length) parts.push(`<div class="card slim"><h4>Hashtags</h4>${chips(hashtags)}</div>`);
    if(data.retokenized) parts.push(`<div class="card slim"><h4>≤Tokens rewrite</h4><p>${escapeHtml(data.retokenized)}</p></div>`);
    if(data.quiz)        parts.push(`<div class="card slim"><h4>Quiz (text)</h4><pre>${escapeHtml(data.quiz)}</pre></div>`);
    box.innerHTML = parts.join("\n");
  }

  // Quiz parser
  function parseQuizText(quizText){
    if(!quizText || typeof quizText!=="string") return {questions:[],answers:{}};
    const parts = quizText.split(/Answer\s*Key\s*:?/i);
    const body  = parts[0]||"";
    const key   = parts[1]||"";
    const answers = {};
    key.split(/\r?\n/).forEach(line=>{
      const m=line.match(/^\s*(\d+)[\.\)]\s*([A-D])\b/i);
      if(m) answers[m[1]] = m[2].toUpperCase();
    });
    const lines = body.split(/\r?\n/);
    const questions=[]; let cur=null;
    const qStart=/^\s*(\d+)[\.\)]\s*(.+)/; const opt=/^\s*([A-D])[\.\)]\s*(.+)\s*$/i;
    for(const line of lines){
      const qm=line.match(qStart);
      if(qm){ if(cur) questions.push(cur); cur={number:qm[1],text:qm[2].trim(),options:{}}; continue; }
      const om=line.match(opt);
      if(om&&cur){ const L=om[1].toUpperCase(); cur.options[L]=om[2].trim(); }
    }
    if(cur) questions.push(cur);
    questions.forEach(q=>q.optionOrder=["A","B","C","D"].filter(k=>q.options[k]));
    return {questions,answers};
  }

  function renderQuizUI(quizText){
    const {questions,answers}=parseQuizText(quizText);
    const root=$("#quiz-ui"); const actions=$("#quiz-actions");
    if(!root||!actions) return;
    if(!questions.length){ actions.style.display="none"; root.innerHTML="<div class='muted'>No quiz found in the response.</div>"; return; }
    actions.style.display="flex";
    const html = questions.map((q,idx)=>{
      const opts=q.optionOrder.map(L=>{
        const id=`q${idx}_${L}`;
        return `<label class="quiz-opt" for="${id}"><input type="radio" name="q${idx}" id="${id}" value="${L}"><span><strong>${L}.</strong> ${escapeHtml(q.options[L])}</span></label>`;
      }).join("");
      return `<div class="card slim quiz-q" data-qidx="${idx}" data-qnum="${q.number}">
        <div class="qtext"><strong>Q${q.number}.</strong> ${escapeHtml(q.text)}</div>
        <div class="qopts">${opts}</div>
        <div class="qfeedback muted"></div>
      </div>`;
    }).join("");

    root.innerHTML = `<div class="card"><h3>Quiz</h3>${html}
      <div class="row" style="gap:.5rem;margin-top:.5rem">
        <button id="btnSubmitQuiz" class="primary">Submit Quiz</button>
        <div id="quizScore" class="muted"></div>
      </div></div>`;

    const submit = $("#btnSubmitQuiz");
    const reset  = $("#btnResetQuiz");
    const score  = $("#quizScore");

    submit.onclick = () => {
      let correct=0;
      questions.forEach((q,idx)=>{
        const sel = document.querySelector(`input[name="q${idx}"]:checked`);
        const chosen = sel ? sel.value : null;
        const right = (answers[q.number]||"").toUpperCase();
        const card = root.querySelector(`.quiz-q[data-qidx="${idx}"]`);
        const fb = card.querySelector(".qfeedback");
        card.classList.remove("ok","bad");
        if(!chosen){ fb.textContent = `Select an option. Correct: ${right||"?"}`; card.classList.add("bad"); return; }
        if(chosen===right){ correct++; fb.textContent="✅ Correct"; card.classList.add("ok"); }
        else { fb.textContent=`❌ Incorrect. Correct: ${right}`; card.classList.add("bad"); }
      });
      score.textContent = `Score: ${correct} / ${questions.length}`;
    };

    if(reset) reset.onclick = () => {
      root.querySelectorAll('input[type="radio"]').forEach(i=>i.checked=false);
      root.querySelectorAll('.qfeedback').forEach(el=>el.textContent="");
      root.querySelectorAll('.quiz-q').forEach(el=>el.classList.remove('ok','bad'));
      score.textContent="";
    };
  }

  // Copy/Download buttons
  (function setupCopyDownload(){
    const out=$("#gemini-output");
    const btnCopy=$("#btnGeminiCopy");
    const btnDl=$("#btnGeminiDownload");
    if(btnCopy) btnCopy.onclick=()=>navigator.clipboard.writeText(out?.textContent||"");
    if(btnDl) btnDl.onclick=()=>{
      const blob=new Blob([out?.textContent||"{}"],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const a=Object.assign(document.createElement("a"),{href:url,download:"gemini.json"});
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    };
  })();

  // Observe the JSON box for changes (so we don't hook any existing handlers)
  const out = document.getElementById("gemini-output");
  if(out){
    let lastText = out.textContent || "";
    const obs = new MutationObserver(()=>{
      const txt = out.textContent || "";
      if(txt===lastText) return;
      lastText = txt;
      try{
        const data = JSON.parse(txt);
        renderGemini(data);
        const actions = document.getElementById("quiz-actions");
        const btnStart = document.getElementById("btnStartQuiz");
        const btnReset = document.getElementById("btnResetQuiz");
        if(btnStart && data.quiz){
          actions.style.display="flex";
          btnStart.onclick = ()=>renderQuizUI(data.quiz);
          if(btnReset) btnReset.onclick = ()=>{ const q=document.getElementById("quiz-ui"); if(q) q.innerHTML=""; };
        } else if(actions){ actions.style.display="none"; }
      }catch(e){ /* ignore if not JSON */ }
    });
    obs.observe(out, {subtree:true, childList:true, characterData:true});
  }
})();
// === End Gemini Addons ===
