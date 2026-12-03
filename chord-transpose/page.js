(() => {
  'use strict';
  const page=document.getElementById('chordTranspose');
  const H=window.HetianChordLibrary, T=window.HaitangTranspose, C=window.HaitangCapo, player=window.HaitangCapoPlayer;
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const options=(entries,chosen)=>entries.map(([value,label])=>`<option value="${escape(value)}" ${value===chosen?'selected':''}>${escape(label)}</option>`).join('');
  const keys=['C','C♯','D♭','D','D♯','E♭','E','F','F♯','G♭','G','G♯','A♭','A','A♯','B♭','B'];
  const defaultConfig={source:'D A Bm G',format:'auto',from:'D',to:'B',mode:'major',style:'key',skill:'beginner',reduce:'0',student:false,manual:null,plan:''};
  const codes={format:['auto','absolute','numeric'],mode:['major','minor'],style:['key','sharp','flat'],skill:['beginner','standard','advanced'],reduce:['0','1','2']};
  const linkData=new URLSearchParams(location.hash.slice(1)).get('chords');
  function importConfig() {
    try {
      const incoming=JSON.parse(linkData);
      if (!incoming || typeof incoming.source!=='string' || incoming.source.length>12000) return {...defaultConfig};
      const config={...defaultConfig,source:incoming.source,student:incoming.student===true,
        manual:Number.isInteger(incoming.manual)&&Math.abs(incoming.manual)<=11?incoming.manual:null,
        plan:typeof incoming.plan==='string'?incoming.plan.slice(0,8):''};
      for(const [field,list] of Object.entries({...codes,from:keys,to:keys})) if (list.includes(incoming[field])) config[field]=incoming[field];
      return config;
    } catch (_) { return {...defaultConfig}; }
  }
  const config=importConfig();
  let result,selected=0,showHigh=false,screenshot=false,selectedDetail=0;
  const get=id=>page.querySelector(`[data-ct="${id}"]`);
  const button=(name,label,value='')=>`<button type="button" data-ct-action="${name}" data-value="${escape(value)}">${escape(label)}</button>`;
  const selector=(key,label,items)=>`<label>${label}<select name="${key}">${options(items,config[key])}</select></label>`;
  const readonlyChart=(title,chart)=>`<article class="ct-report"><h3>${title}</h3><pre>${escape(T.exportText(chart))}</pre></article>`;
  page.innerHTML=`<main class="ct-shell"><header class="ct-title"><button class="outline" data-page="menu" type="button">← 工具箱</button>
    <h2>和弦转换 <small>Chord Transposition</small></h2>
    <label class="ct-check"><input type="checkbox" data-ct="student" ${config.student?'checked':''}> 学生模式</label></header>
    <div class="ct-layout"><form class="ct-input" data-ct="form">
      <label>原曲和弦谱<textarea name="source" rows="7" maxlength="12000" spellcheck="false">${escape(config.source)}</textarea></label>
      <p class="ct-note">可直接输入 Am Bm E7、AM BM E7 或 1564。M7 表示大七。歌词行内用 [D] 标记和弦。</p>
      <div class="ct-fields">
        ${selector('format','输入格式',[['auto','自动／带歌词'],['absolute','和弦名'],['numeric','功能谱']])}
        ${selector('from','原曲调性',keys.map(key=>[key,key]))}${selector('to','目标调性',keys.map(key=>[key,key]))}
        ${selector('mode','调式',[['major','大调'],['minor','小调']])}
        ${selector('style','音名拼写',[['key','按调性拼写'],['sharp','优先升号'],['flat','优先降号']])}
        ${selector('skill','推荐模式',[['beginner','初学者'],['standard','标准弹唱'],['advanced','进阶伴奏']])}
        <label>手动半音数<input data-ct="semitones" type="number" min="-11" max="11"></label>
        <label class="ct-check"><input type="checkbox" data-ct="reduce" ${config.reduce!=='0'?'checked':''}> 简化和弦</label>
        <div data-ct="reduce-choice" ${config.reduce==='0'?'hidden':''}>${selector('reduce','简化程度',[['1','优先保留七和弦'],['2','尽可能简化为三和弦']])}</div>
      </div><p class="ct-note" data-ct="reduce-note" hidden>简化可能改变和声色彩。保留挂留、变化属和弦、减和弦、转位及非主调属和弦。</p>
      <button class="primary" type="submit">转换和弦</button>
      <p role="status" data-ct="error"></p>
    </form><section class="ct-results" data-ct="results" aria-label="转换结果"></section></div>
    <dialog data-ct="dialog" class="ct-dialog"></dialog></main>`;

  const planID=plan=>plan.key.name+':'+plan.capo;
  function compute() {
    player.stop();
    const from=H.readRoot(config.from), to=H.readRoot(config.to);
    const delta=config.manual!==null && T.mod(config.manual)===T.mod(to.pc-from.pc) ? config.manual:T.shift(from,to);
    get('semitones').value=delta;
    const reduce=get('reduce').checked;
    config.reduce=reduce?get('form').elements.reduce.value:'0';
    get('reduce-choice').hidden=!reduce;
    get('reduce-note').hidden=!reduce;
    try {
      const {chart,chords,format}=T.parseInput(config.source,from,config.mode,config.format);
      config.format=format;
      get('form').elements.format.value=format;
      const harmonic=chords.map(chord=>T.transpose(chord,from,to,config.mode));
      const actual=config.style==='key'?harmonic:chords.map(chord=>T.transpose(chord,from,to,config.mode,config.style));
      const arranged=reduce?actual.map(chord=>T.simplify(chord,+config.reduce,to,config.mode)):actual;
      const plans=C.recommend(arranged,to,config.mode,config.skill);
      result={from,to,chart,chords,actual,arranged,plans,delta,
        functions:T.segments(chart,harmonic.map(chord=>T.numeral(chord,to,config.mode)))};
      selected=plans.findIndex(plan=>planID(plan)===config.plan);
      if (selected<0) selected=plans.findIndex(plan=>plan.capo<=5);
      if (plans[selected].capo>5) showHigh=true;
      get('error').textContent='';
    } catch(error) {
      result=null;
      get('error').textContent=error.message;
    }
    render();
  }

  function planLabel(plan) {
    return `${plan.label} · ${plan.capo?plan.capo+' 品':'不夹'}`;
  }
  function chartWithButtons(chart) {
    return chart.map(line=>line.map(part=>typeof part==='object'?
      button('detail',T.name(part.chord),part.index):escape(part)).join('')).join('\n');
  }
  function render() {
    page.classList.toggle('ct-student',config.student);
    page.classList.toggle('ct-picture',screenshot);
    if (!result) {
      get('results').innerHTML='<p>输入和弦谱后点「转换和弦」。</p>';
      return;
    }
    const {from,to,chart,actual,arranged,plans,functions}=result;
    const plan=plans[selected];
    const mode=config.mode==='major'?'大调':'小调';
    const {delta}=result;
    const scoreChart=T.segments(chart,plan.fingering.map((chord,index)=>({chord,index})));
    get('results').innerHTML=`<article class="ct-score">
      <header><h3>演奏和弦谱</h3><p><b>实际演唱 ${to.name}${mode}</b> · ${plan.capo?`变调夹 ${plan.capo} 品`:'不夹变调夹'}</p></header>
      <pre aria-label="可点击的演奏和弦谱">${chartWithButtons(scoreChart)}</pre>
    </article>
    ${screenshot?button('screenshot','退出截图模式'):''}
    <div class="ct-analysis">
      <article class="ct-report"><h3>演奏方案</h3><p>${from.name}${mode} → ${to.name}${mode} · ${delta>0?'升高 '+delta:delta<0?'降低 '+-delta:'原调 · 0'} 半音</p>
      <div class="ct-plans">${plans.map((item,i)=>item.capo<=5||showHigh?`<button type="button" aria-pressed="${selected===i}" data-ct-action="plan" data-value="${i}">
        <b>${escape(planLabel(item))}</b><small>${i===plans.findIndex(p=>p.capo<=5)?'推荐 · ':''}大横按 ${item.large} · 小横按 ${item.small} · 开放 ${item.open}/${actual.length}${item.missing?' · 无指型 '+item.missing:''}</small></button>`:'').join('')}</div>
        ${button('high',showHigh?'收起高品位':'展开 6 品及以上')}
        <p class="ct-note">按整首歌的横按、开放弦、伸展、换把、转位、可用指型及夹位评分。</p>
      </article>
      ${readonlyChart('原曲和弦谱',config.source.split('\n').map(line=>[line]))}
      ${readonlyChart('实际移调和弦谱',T.segments(chart,actual.map(T.name)))}
      ${readonlyChart('功能谱',functions)}
      ${config.reduce!=='0'?readonlyChart('简化后的实际和弦谱',T.segments(chart,arranged.map(T.name))):''}
      <article class="ct-report"><h3>吉他试听</h3><div class="ct-fields">
        <label>音型<select data-ct="attack">${options([['together','同时发声'],['strum','普通扫弦'],['slow','慢速扫弦'],['arpeggio','分解和弦']],playSettings.attack)}</select></label>
        <label>BPM<input type="number" data-ct="bpm" min="35" max="240" value="${playSettings.bpm}"></label>
        <label class="ct-check"><input type="checkbox" data-ct="loop" ${playSettings.loop?'checked':''}> 循环</label>
        ${button('play','试听进行')}${button('stop','停止')}</div><p data-ct="status" role="status"></p></article>
      <div class="ct-actions">${button('copy','复制实际谱','actual')}${button('copy','复制指法谱','shape')}${button('copy','复制功能谱','function')}
        ${button('txt','导出 TXT')}${button('screenshot','手机截图视图')}${button('print','打印')}${button('share','复制分享链接')}</div>
        <p role="status" data-ct="share-status"></p>
    </div>`;
  }
  const playSettings={attack:'strum',bpm:90,loop:false};
  function details(index) {
    selectedDetail=index;
    const plan=result.plans[selected], shape=plan.shapes[index], chord=plan.fingering[index];
    const actual=result.arranged[index], rendering=window.HetianChordDiagram;
    get('dialog').innerHTML=`<header><h3>${escape(T.name(actual))} · ${escape(T.name(chord))} 指型</h3>${button('close','关闭')}</header>
      <p>${plan.capo?`夹 ${plan.capo} 品 · 图中 0 表示将变调夹视作弦枕`:'无需变调夹'}</p>
      ${shape?`<div class="ct-diagram cl-panel">${rendering(shape,'finger',true)}</div>
      <p>${shape.barres.length?shape.barres.map(b=>`${b.to-b.from>=3?'大':'小'}横按 · 相对 ${b.fret} 品`).join('、'):'无横按'}</p>
      <ul>${C.sounding(shape,plan.capo).map((n,i)=>{
        const original=shape.notes[i];
        const note=H.spell(actual.root,original.interval);
        const written=H.readRoot(note);
        const natural=[0,2,4,5,7,9,11]['CDEFGAB'.indexOf(written.letter)];
        const octave=(n.midi-natural-written.offset)/12-1;
        return `<li>${n.string} 弦：${n.interval==='1'?'根音 · ':''}相对 ${original.fret} 品 / 实际 ${n.fret} 品 · ${escape(note)}${octave}</li>`;
      }).join('')}</ul>${button('single','试听此和弦')}<p data-ct="detail-status" role="status"></p>`:'<p>此方案暂无经过验证的可用指法。</p>'}`;
    if (!get('dialog').open) get('dialog').showModal();
  }
  function output(kind) {
    const {chart,actual,plans,functions}=result;
    if (kind==='function') return T.exportText(functions);
    return T.exportText(T.segments(chart,(kind==='shape'?plans[selected].fingering:actual).map(T.name)));
  }
  function playback(index) {
    const plan=result.plans[selected];
    const shapes=index===undefined?plan.shapes:[plan.shapes[index]];
    player.start(shapes.map(shape=>C.sounding(shape,plan.capo)),{...playSettings,once:index!==undefined,
      loop:index===undefined&&playSettings.loop,
      status:message=>{const target=get(index===undefined?'status':'detail-status');if(target)target.textContent=message;},
      highlight:index===undefined?i=>page.querySelectorAll('[data-ct-action=detail]').forEach((hit,n)=>hit.classList.toggle('ct-current',i===n)):null});
  }
  function shareURL() {
    const href=new URL(location.href);
    href.pathname='/chord-transposition';
    href.search='';
    href.hash=new URLSearchParams({chords:JSON.stringify({...config,plan:planID(result.plans[selected])})});
    return href.href;
  }
  async function copy(text) {
    const status=get('share-status');
    try { await navigator.clipboard.writeText(text); status.textContent='已复制。'; }
    catch (_) {
      status.textContent='当前浏览器无法自动复制，请手动复制下方内容。';
      const field=document.createElement('textarea');
      field.readOnly=true;
      field.value=text;
      status.after(field);
      field.select();
    }
  }
  get('form').addEventListener('submit',event=>{
    event.preventDefault();
    for (const key of ['source','format','from','to','mode','style','skill']) config[key]=event.currentTarget.elements[key].value;
    compute();
  });
  page.addEventListener('change',event=>{
    const field=event.target;
    if (field===get('student')) {config.student=field.checked;render();}
    else if (field===get('semitones')) {
      const from=get('form').elements.from.value;
      const half=Math.max(-11,Math.min(11,Math.round(Number(field.value)||0)));
      const style=get('form').elements.style.value;
      config.manual=half;
      get('form').elements.to.value=T.pitch(from,half,style==='key'&&/[♯]/.test(from)?'sharp':style).name;
      get('form').requestSubmit();
    } else if (field.closest('form')&&field.name!=='source') {
      if (['from','to'].includes(field.name)) config.manual=null;
      if (['from','to','skill'].includes(field.name)) config.plan='';
      get('form').requestSubmit();
    }
    else if (field===get('reduce')) get('form').requestSubmit();
    else if (field.dataset.ct==='attack') playSettings.attack=field.value;
    else if (field.dataset.ct==='bpm') playSettings.bpm=Math.max(35,Math.min(240,Number(field.value)||90));
    else if (field.dataset.ct==='loop') playSettings.loop=field.checked;
  });
  page.addEventListener('click',event=>{
    const control=event.target.closest('[data-ct-action]');
    if (!control || !result) return;
    const {ctAction:action,value}=control.dataset;
    if (action==='detail') return details(Number(value));
    if (action==='close') {player.stop();return get('dialog').close();}
    if (action==='single') return playback(selectedDetail);
    if (action==='play') return playback();
    if (action==='stop') {player.stop();get('status').textContent='已停止。';return;}
    if (action==='plan') {player.stop();selected=Number(value);config.plan=planID(result.plans[selected]);return render();}
    if (action==='high') {showHigh=!showHigh;return render();}
    if (action==='screenshot') {screenshot=!screenshot;return render();}
    if (action==='print') return window.print();
    if (action==='copy') return copy(output(value));
    if (action==='share') return copy(shareURL());
    if (action==='txt') {
      const url=URL.createObjectURL(new Blob([`演唱调性 ${result.to.name} · ${planLabel(result.plans[selected])}\n\n${output('shape')}\n\n实际和弦\n${output('actual')}\n\n功能谱\n${output('function')}`],{type:'text/plain;charset=utf-8'}));
      const link=Object.assign(document.createElement('a'),{href:url,download:'海棠和弦转换.txt'});
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
  });
  get('dialog').addEventListener('close',()=>player.stop());
  compute();
})();
