(() => {
  'use strict';

  const app = window.HetianApp;
  const routes = {
    '':'menu', toolbox:'menu', 'chord-transposition':'chordTranspose', chords:'chordFinder',
    'guitar-scales':'scaleStudio', 'toolbox/tuner':'guitar', 'erhu-tuner':'erhu', metronome:'metro',
    piano:'simPiano', 'ear-training':'ear', 'music-theory':'theoryAcademy', 'sight-singing':'sightSinging',
    'vocal-pitch':'vocalPitch', 'guitar-theory':'guitarAcademy', settings:'eduSettings',
  };
  const paths = Object.fromEntries(Object.entries(routes).map(([path,page])=>[page,'/'+path]));
  paths.menu='/';
  window.HetianSettings?.setMode?.('hobby');
  document.title='海棠音乐教育 · 音乐工具箱';

  let restoring=false;
  function restore() {
    restoring=true;
    const path=location.pathname.replace(/^\/|\/$/g,'');
    app.showPage(Object.hasOwn(routes,path)?routes[path]:'menu');
    restoring=false;
  }
  window.addEventListener('musictoolbox:pagechange',event=>{
    const path=paths[event.detail?.id];
    if (!path || restoring || path===location.pathname || location.protocol==='file:') return;
    history.pushState(null,'',path+location.search+(path==='/chord-transposition'?location.hash:''));
  });
  window.addEventListener('popstate',restore);
  restore();
})();
