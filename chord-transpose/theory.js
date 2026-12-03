((factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../chord-library/harmony.js'));
  else window.HaitangTranspose = factory(window.HetianChordLibrary);
})(H => {
  'use strict';
  const mod = n => (n % 12 + 12) % 12;
  const pitch = (name, delta, style = 'key') => {
    const source = H.readRoot(name);
    if (!source) return null;
    const sharp = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
    const flat = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
    return H.readRoot((style === 'sharp' ? sharp : flat)[mod(source.pc+delta)]);
  };
  function absolute(token) {
    const match = /^([A-G][b#♭♯]{0,2})([^\s]*?)(?:\/([A-G][b#♭♯]{0,2}))?$/.exec(token);
    if (!match) return null;
    const [,base,suffix,bass] = match;
    const root = H.readRoot(base);
    try {
      const items = H.parse(base+suffix,root,'major','absolute');
      if (items.length!==1) return null;
      return {root,id:items[0].id,suffix:suffix==='M'?'m':suffix,bass:bass?H.readRoot(bass):null};
    } catch (_) { return null; }
  }
  function functional(token, key, mode) {
    if (!/^[b#♭♯]{0,2}[1-7]/.test(token)) return null;
    const [symbol,bass] = token.split(/\/(?=[b#♭♯]{0,2}[1-7]$)/);
    try {
      const items = H.parse(symbol,key,mode,'numeric');
      if (items.length!==1) return null;
      const chord = H.resolve(items[0],key,mode);
      const low = bass ? H.resolve(H.parse(bass,key,mode,'numeric')[0],key,mode).root : null;
      return {root:chord.root,id:chord.id,suffix:H.suffixLabel(chord.id),bass:low};
    } catch (_) { return null; }
  }
  const delimiters = /([\s|｜—–→-]+|[,，、]+(?![^()]*\)))/;
  function parseChart(source, key, mode, format = 'auto') {
    const parse = token => (format!=='numeric'&&absolute(token)) || (format!=='absolute'&&functional(token,key,mode));
    const lines = source.split('\n');
    const chart = lines.map((line, row) => {
      const parts = line.split(delimiters);
      const parsePart = part => {
        const exact = parse(part);
        if (exact) return [exact];
        const compact = format!=='numeric' && H.splitCompactMinor(part);
        if (compact) return compact.map(chord=>absolute(chord[0].toUpperCase()+chord.slice(1)));
        if (format!=='absolute' && /^[1-7]{2,}$/.test(part)) return [...part].map(parse);
        return [];
      };
      const plain = parts.some((part,i)=>i%2===0&&part) && parts.every((part,i)=>i%2||!part||parsePart(part).length);
      // Keep prose untouched. Inline chord notation is explicitly bracketed.
      if (!plain && format==='auto') {
        return line.split(/(\[[^\]\n]+\])/).filter(Boolean).map(part=>{
          const chord = /^\[.*\]$/.test(part) && parse(part.slice(1,-1));
          return chord ? ['[',chord,']'] : [part];
        }).flat();
      }
      return parts.flatMap((part,i) => {
        if (i%2 || !part) return [part];
        const chords = parsePart(part);
        if (!chords.length) throw Error(`第 ${row+1} 行无法识别「${part}」。有歌词时请选自动识别，并把行内和弦写成 [D]。`);
        return chords.flatMap((chord,i)=>i?[' ',chord]:[chord]);
      });
    });
    const chords = chart.flat().filter(part=>typeof part==='object');
    if (!chords.length) throw Error('没有识别到和弦。请输入和弦行、数字级数，或用 [D] 标记歌词中的和弦。');
    if (chords.length>300) throw Error('每次最多转换 300 个和弦。');
    return {chart,chords};
  }
  function parseInput(source, key, mode, format) {
    try { return {...parseChart(source,key,mode,format),format}; }
    catch (error) {
      if (format === 'numeric') {
        try { return {...parseChart(source,key,mode,'absolute'),format:'absolute'}; }
        catch (_) {}
      }
      throw error;
    }
  }
  const spelling = (root, from, to, mode, style) => {
    const item = H.parse(root.name,from,mode,'absolute')[0];
    const written = H.resolve(item,to,mode).root;
    return style==='key' ? written : pitch(written.name,0,style);
  };
  function transpose(chord, from, to, mode, style = 'key') {
    return {...chord,root:spelling(chord.root,from,to,mode,style),
      bass:chord.bass && spelling(chord.bass,from,to,mode,style)};
  }
  const name = chord => chord.root.name+chord.suffix+(chord.bass?'/'+chord.bass.name:'');
  function numeral(chord,key,mode) {
    const degree = root => H.parse(root.name,key,mode,'absolute')[0];
    const low = chord.bass && degree(chord.bass);
    const main = H.resolve({...degree(chord.root),id:chord.id},key,mode).numeric;
    return main + (low ? '/' + (low.shift<0?'♭'.repeat(-low.shift):'♯'.repeat(low.shift)) + (low.step+1) : '');
  }
  const reductions = new Map([['maj9',['maj7','']],['m9',['m7','m']],['13',['7']],['9',['7']],['add9',['']],['m11',['m7']]]);
  function simplify(chord, level, key, mode) {
    const changes = reductions.get(chord.id);
    if (!changes || chord.bass) return chord;
    // Protect secondary dominants as well as explicit alterations.
    if (['13','9'].includes(chord.id) && (H.parse(chord.root.name,key,mode,'absolute')[0].step!==4 ||
        mod(chord.root.pc-key.pc)!==7)) return chord;
    const id = changes[Math.min(level-1,changes.length-1)];
    return {...chord,id,suffix:H.suffixLabel(id)};
  }
  function segments(chart, replacements) {
    let i = 0;
    return chart.map(line=>line.map(part=>typeof part==='string'?part:replacements[i++]));
  }
  const exportText = chart => chart.map(line=>line.join('')).join('\n');
  const shift = (a,b) => mod(b.pc-a.pc+6)-6;
  return {mod,pitch,absolute,parseChart,parseInput,transpose,name,numeral,simplify,segments,exportText,shift};
});
