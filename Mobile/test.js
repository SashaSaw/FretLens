// Run with node Mobile/test.js. No model weights or personal recordings required.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const env={self:{},assert};
vm.runInNewContext(fs.readFileSync(__dirname+'/Web/worker.js','utf8')+`
const frames=600,n=new Float32Array(frames*88),o=new Float32Array(frames*88);
for(const [i,pitch] of openStrings.entries()){
 const start=5+80*i;
 o[start*88+pitch-21]=.82;
 for(let j=start;j<start+25;j++)n[j*88+pitch-21]=.9
}
const events=detectNotes(n,o,frames);
assert.equal(events.length,6);
const rows=solveTab(events);
assert.equal(rows.length,6);
rows.forEach((r,i)=>assert.equal(r.frets[i],0));
const chord=solveTab([40,47,52,55,59,64].map(p=>[1,p,.95,2]));
assert.equal(chord.length,1);
assert.deepEqual(chord[0].frets,[0,2,2,0,0,0]);
assert.deepEqual(solveTab([]),[]);
`,env);
console.log('Phone note detection, open strings, chord assignment and silence OK');
