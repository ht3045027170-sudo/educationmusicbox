((factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../chord-library/harmony'),require('./theory'));
  else window.HaitangCapo = factory(window.HetianChordLibrary,window.HaitangTranspose);
})((H,T) => {
  'use strict';
  const openGrips = {
    C:[-1,3,2,0,1,0], G:[3,2,0,0,0,3], D:[-1,-1,0,2,3,2], A:[-1,0,2,2,2,0], E:[0,2,2,1,0,0],
    Am:[-1,0,2,2,1,0], Dm:[-1,-1,0,2,3,1], Em:[0,2,2,0,0,0],
    Cmaj7:[-1,3,2,0,0,0], Am7:[-1,0,2,0,1,0], Dm7:[-1,-1,0,2,1,1], Em7:[0,2,0,0,0,0],
    G7:[3,2,0,0,0,1], A7:[-1,0,2,0,2,0], D7:[-1,-1,0,2,1,2], E7:[0,2,0,1,0,0],
    F:[-1,-1,3,2,1,1], Fmaj7:[-1,-1,3,2,1,0],
  };
  const tun = H.tuning;
  const cache = new Map();
  function findShapes(chord) {
    const id = [chord.root.name,chord.id,chord.bass?.name].join(':');
    if (cache.has(id)) return cache.get(id);
    const base = H.types.get(chord.id);
    const difference = chord.bass && T.mod(chord.bass.pc - chord.root.pc);
    const tone = chord.bass && base.tones.find(note=>note.pitch===difference);
    const pedal = chord.bass && !tone;
    const intervals = ['1','b2','2','b3','3','4','b5','5','b6','6','b7','7'];
    const bassInterval = tone?.interval || (pedal ? intervals[difference] : '1');
    const type = pedal ? {...base,tones:[...base.tones,{interval:bassInterval,pitch:difference,optional:false}]} : base;
    const choices = new Map();
    function add(frets) {
      const bass = frets.findIndex(fret=>fret>=0);
      const shape = H.validate(chord.root,type,6-bass,frets,bassInterval);
      if (shape) choices.set(frets.join(','),shape);
    }
    const standard = openGrips[chord.root.name+chord.id];
    if (standard) add(standard);
    for (const string of [6,5,4]) {
      const inversion = tone ? base.tones.indexOf(tone) : 0;
      for (const shape of H.voicings(chord.root,base,string,'common',inversion).slice(0,14)) {
        if (!pedal) { add(shape.frets); continue; }
        const first = 6-shape.bassString;
        for (let index=0;index<first;index++) {
          const fret=T.mod(chord.bass.pc-tun[index]);
          for (const position of [fret,fret+12]) {
            const frets=shape.frets.slice();
            frets[index]=position;
            add(frets);
          }
        }
      }
    }
    // One upper-string-only triad is useful when a full barre is unnecessary.
    if (!chord.bass && ['','m'].includes(chord.id)) {
      for (let fret=0;fret<12;fret++) if (T.mod(tun[3]+fret)===chord.root.pc)
        add([-1,-1,-1,fret,fret+(chord.id==='m'?-1:0),fret-2]);
    }
    const shapes=[...choices.values()];
    cache.set(id,shapes);
    return shapes;
  }
  const position = shape => Math.min(...shape.frets.filter(fret=>fret>0),12);
  const profile = shape => {
    const large=shape.barres.filter(b=>b.to-b.from>=3).length;
    const small=shape.barres.length-large;
    return {large,small,open:shape.frets.includes(0),span:shape.span,fingers:Math.max(0,...shape.fingers),position:position(shape)};
  };
  function localScore(shape, chord, skill) {
    const p=profile(shape);
    const beginner=skill==='beginner', advanced=skill==='advanced';
    return p.large*(beginner?25:advanced?6:16)+p.small*(beginner?10:4)+p.span*(beginner?2.5:1.3)+
      p.fingers*.55+p.position*(advanced?.22:.75)-(p.open?(advanced?1:5):0) +
      (chord.bass?1.5:0)+(chord.id.length>2?1.2:0) + (shape.notes.length<4&&!advanced?3.5:0);
  }
  function transition(a,b,skill) {
    if (!a || !b) return 0;
    const moving = a.frets.reduce((sum,fret,i)=>sum+(fret>=0 && b.frets[i]>=0?Math.min(Math.abs(fret-b.frets[i]),5):1),0);
    return Math.abs(position(a)-position(b))*.75 + (skill==='advanced'?H.connection(a,b)*.12:moving*.2);
  }
  function plan(chords,skill,capo) {
    const rows=chords.map(chord=>{
      const available=findShapes(chord).filter(shape=>shape.frets.every(fret=>fret+capo<=24))
        .map(shape=>({shape,cost:localScore(shape,chord,skill)})).sort((a,b)=>a.cost-b.cost).slice(0,8);
      return available.length?available:[{shape:null,cost:65}];
    });
    rows.forEach((row,i)=>row.forEach(candidate=>{
      const options=rows[i-1] || [];
      for (const previous of options) {
        const cost=previous.total+transition(previous.shape,candidate.shape,skill);
        if (candidate.link===undefined || cost<candidate.total-candidate.cost) {
          candidate.total=candidate.cost+cost; candidate.link=previous;
        }
      }
      if (!options.length) candidate.total=candidate.cost;
    }));
    let node=rows.at(-1).reduce((best,next)=>best.total<=next.total?best:next);
    const score=node.total/chords.length;
    const shapes=[];
    while (node) { shapes.unshift(node.shape); node=node.link; }
    return {shapes,score,large:shapes.reduce((n,s)=>n+(s?profile(s).large:0),0),
      small:shapes.reduce((n,s)=>n+(s?profile(s).small:0),0),open:shapes.filter(s=>s?.frets.includes(0)).length,
      missing:shapes.filter(s=>!s).length};
  }
  function recommend(chords,key,mode,skill) {
    const candidates=[{key,capo:0,label:'不使用变调夹'}];
    for (const name of ['C','G','D','A','E']) {
      const base=H.readRoot(name);
      const capo=T.mod(key.pc-base.pc);
      if (capo) candidates.push({key:base,capo,label:name+(mode==='minor'?' 小调指法':' 调指法')});
    }
    return candidates.map(candidate=>{
      const fingering=chords.map(chord=>T.transpose(chord,key,candidate.key,mode));
      const result=plan(fingering,skill,candidate.capo);
      const preference=skill==='beginner'&&['C','G'].includes(candidate.key.name)?-3:0;
      const score=result.score+candidate.capo*(skill==='advanced'?.65:.95)+preference;
      return {...candidate,...result,fingering,score};
    }).sort((a,b)=>a.score-b.score);
  }
  function sounding(shape,capo) {
    return shape?.notes.map(note=>({...note,midi:note.midi+capo,fret:note.fret+capo})) || [];
  }
  return {findShapes,recommend,sounding,profile};
});
