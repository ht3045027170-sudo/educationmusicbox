const assert=require('node:assert/strict');
const fs=require('node:fs');
const H=require('../chord-library/harmony');
const T=require('../chord-transpose/theory');
const C=require('../chord-transpose/shapes');

function convert(source,from,to,mode='major') {
  from=H.readRoot(from);
  to=H.readRoot(to);
  const {chart,chords}=T.parseChart(source,from,mode);
  return {to,chart,chords:chords.map(chord=>T.transpose(chord,from,to,mode))};
}
const names=chords=>chords.map(T.name).join(' ');
for (const [source,from,to,expected,key,fret,fingering] of [
  ['D A Bm G','D','B','B F♯ G♯m E','G',4,'G D Em C'],
  ['4536251','E♭','E♭','A♭ B♭ Gm Cm Fm B♭ E♭','C',3,'F G Em Am Dm G C'],
  ['1645','B♭','B♭','B♭ Gm E♭ F','G',3,'G Em C D'],
]) {
  const data=convert(source,from,to);
  assert.equal(names(data.chords),expected);
  const plan=C.recommend(data.chords,data.to,'major','beginner')[0];
  assert.deepEqual([plan.key.name,plan.capo,names(plan.fingering)],[key,fret,fingering]);
  plan.shapes.forEach((shape,i)=>{
    assert.ok(shape);
    const res=C.sounding(shape,plan.capo);
    assert.equal(T.mod(res[0].midi),data.chords[i].root.pc);
    assert.ok(res.every(note=>note.midi===H.tuning[6-note.string]+note.fret));
  });
}
const slash=convert('D/F# A7(b9) D6/9 D6/9/F# DmMaj7 F#m7b5 Dmaj9(#11)','D','B');
assert.equal(names(slash.chords),'B/D♯ F♯7(b9) B6/9 B6/9/D♯ BmMaj7 D♯m7b5 Bmaj9(#11)');
assert.equal(T.numeral(slash.chords[0],slash.to,'major'),'1/3');
const inversion=C.findShapes(slash.chords[0]);
assert.ok(inversion.length);
assert.ok(inversion.every(shape=>T.mod(shape.notes[0].midi)===H.readRoot('D♯').pc));
const pedal=convert('D/E','D','D').chords[0];
const pedalShapes=C.findShapes(pedal);
assert.ok(pedalShapes.length);
assert.ok(pedalShapes.every(shape=>T.mod(shape.notes[0].midi)===4));
assert.equal(names(convert('1564','A','D','minor').chords),'Dm Am B♭ Gm');
const lyrics=convert('主歌：\n| D | A | Bm | G |\nD is a letter.\n[D]歌词和 A 是文字\n副歌：\n\n| G |','D','B');
assert.equal(T.exportText(T.segments(lyrics.chart,lyrics.chords.map(T.name))),
  '主歌：\n| B | F♯ | G♯m | E |\nD is a letter.\n[B]歌词和 A 是文字\n副歌：\n\n| E |');
const key=H.readRoot('C');
const shorthand=T.parseInput('AM，BM E7｜CM7',key,'major','numeric');
assert.equal(shorthand.format,'absolute');
assert.equal(names(shorthand.chords),'Am Bm E7 CM7');
assert.deepEqual(shorthand.chords.map(chord=>chord.id),['m','m','7','maj7']);
assert.deepEqual(H.parse('AM BM CM7',key).map(item=>item.id),['m','m','maj7']);
for (const source of ['ambm','AmBm','AMBM']) {
  assert.equal(names(T.parseInput(source,key,'major','numeric').chords),'Am Bm');
  assert.equal(H.parse(source,key).map(item=>H.resolve(item,key,'major').name).join(' '),'Am Bm');
}
assert.equal(H.splitCompactMinor('album'),null);
assert.equal(names(T.parseInput('am bm',key,'major','auto').chords),'Am Bm');
assert.equal(names(T.parseInput('am bm',key,'major','numeric').chords),'Am Bm');
assert.equal(names(T.parseInput('am bm e7 d/f#',key,'major','absolute').chords),'Am Bm E7 D/F♯');
assert.equal(names(T.parseInput('cM7 cm7',key,'major','auto').chords),'CM7 Cm7');
const lowercaseLyrics=T.parseInput('am bm\nI am here [am] waiting',key,'major','auto');
assert.equal(T.exportText(T.segments(lowercaseLyrics.chart,lowercaseLyrics.chords.map(T.name))),
  'Am Bm\nI am here [Am] waiting');
assert.equal(T.parseInput('1564',key,'major','numeric').format,'numeric');
assert.equal(T.parseInput('和我一起 [AM] 唱',key,'major','auto').chords[0].id,'m');
assert.equal(T.simplify(T.absolute('Cmaj9'),1,key,'major').id,'maj7');
assert.equal(T.simplify(T.absolute('Cmaj9'),2,key,'major').id,'');
for(const symbol of ['D9','Cm9/E♭','Bdim7','Dm7♭5','G7(#9)','Gsus4']) {
  const chord=T.absolute(symbol);
  assert.equal(T.simplify(chord,2,key,'major'),chord);
}
for(const from of H.keys) for(const to of H.keys) for(const mode of ['major','minor']) {
  const result=convert('C6/9/G Fm9 A7(b9) Bdim7',from,to,mode);
  assert.deepEqual(result.chords.map(chord=>chord.id),['6/9','m9','7b9','dim7']);
  const delta=H.readRoot(to).pc-H.readRoot(from).pc;
  assert.equal(result.chords[0].root.pc,T.mod(delta));
  assert.equal(result.chords[0].bass.pc,T.mod(7+delta));
}
const read=file=>fs.readFileSync(file,'utf8');
assert.match(read('index.html'),/<section id="menu" class="page center">/);
assert.match(read('_redirects'),/^\/chord-transposition \/ 200$/m);
assert.doesNotMatch(read('index.html'),/<script src="(?:auth|offline-first)\.js/);
assert.doesNotMatch(read('product-entry.js'),/HetianAuth|openLogin|whenReady/);
const advanced=read('chord-library/page.js');
assert.match(advanced,/await Promise\.all\(\[resume,window\.HetianGuitar\.prepareSamples/);
assert.doesNotMatch(advanced,/\bvoice\(note\.midi/);
console.log('Chord transposition: 3 capo recommendations, slash and pedal bass, advanced suffixes across 288 key/mode combinations, lyrics, simplification and public routes.');
