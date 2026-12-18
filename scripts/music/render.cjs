// Offline SoundFont rendering. Run once per track using Node.js 22+.
const fs = require('node:fs');
const fluid = require('js-synthesizer/libfluidsynth');
const { Synthesizer, waitForReady } = require('js-synthesizer');
Synthesizer.initializeWithFluidSynthModule(fluid);
const [bank, path] = process.argv.slice(2);
const song = JSON.parse(fs.readFileSync(path + '.json', 'utf8'));
const rate = 32000;
async function render() {
  await waitForReady();
  const synth = new Synthesizer();
  synth.init(rate, {initialGain: 0.5, reverbRoomSize: .54, reverbDamp: .6, reverbLevel: .5, chorusActive:false});
  const data = fs.readFileSync(bank);
  const sf = await synth.loadSFont(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
  song.voices.forEach(([program,vol,pan,rev],ch)=>{
    synth.midiProgramSelect(ch,sf,ch===9?128:0,program);
    for(const [cc,value] of [[7,vol],[10,pan],[91,rev]])synth.midiControl(ch,cc,value);
  });
  const n = Math.round(rate * song.duration);
  const samples = new Float32Array(n*2);
  let pos=0;
  function until(end){
    while(pos<end) {
      const count = Math.min(8192,end-pos);
      const a=new Float32Array(count),b=new Float32Array(count);
      synth.render([a,b]);
      for(let i=0;i<count;i++,pos++){
        // Fold note releases, ambience and cymbal tails into the next cycle.
        const j=pos%n*2;
        samples[j]+=a[i];samples[j+1]+=b[i];
      }
    }
  }
  for(const [time,ch,p,v] of song.events){
    until(Math.round(time * rate));
    if(v) synth.midiNoteOn(ch,p,v);
    else synth.midiNoteOff(ch,p);
  }
  until(n+rate*6);
  synth.close();
  fs.writeFileSync(path+'.f32',Buffer.from(samples.buffer));
}
render().catch(e=>{console.error(String(e).slice(0,260));process.exitCode=1});
