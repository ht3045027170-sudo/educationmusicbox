(() => {
  'use strict';
  const app = window.HetianApp;
  const sampler = window.HetianGuitar;
  const modes = {together:0,strum:.023,slow:.085,arpeggio:.17};
  let generation=0, timer;
  function stop() {
    generation++;
    clearTimeout(timer);
    sampler?.stopAll();
  }
  async function start(groups,{attack,bpm,loop,once,status,highlight}) {
    stop();
    const active=generation;
    try {
      const context=app.getAudio();
      const resume=context.state==='running'?Promise.resolve():context.resume();
      status('正在载入吉他采样…');
      await Promise.all([resume,sampler.prepareSamples(context)]);
      if (active!==generation) return;
      const duration=once?1.4:120/bpm;
      let index=0, time=context.currentTime+.05;
      function next() {
        if (active!==generation) return;
        if (index===groups.length) {
          if (!loop) {
            status('试听完成');
            highlight?.(-1);
            return;
          }
          index=0;
        }
        const notes=groups[index];
        const gap=Math.min(modes[attack] ?? 0,duration*.65/Math.max(1,notes.length-1));
        time=Math.max(time,context.currentTime+.018);
        highlight?.(index);
        status(notes.length?`吉他采样 · 第 ${index+1}/${groups.length} 个和弦`:'此处没有验证指法，保留拍点');
        for (const [i,note] of notes.entries()) sampler.playSample(context,note.midi,time+i*gap,
          Math.max(.13,duration*.9-i*gap),notes.length===1?.58:.32,note.stringMidi);
        index++;
        time+=duration;
        timer=setTimeout(next,Math.max(0,(time-context.currentTime-.025)*1000));
      }
      next();
    } catch (_) {
      if (active===generation) status('吉他采样加载失败，点播放可重试。');
    }
  }
  window.addEventListener('musictoolbox:stopaudio',stop);
  window.HaitangCapoPlayer={start,stop};
})();
