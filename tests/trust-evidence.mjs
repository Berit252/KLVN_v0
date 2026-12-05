import {createGame,applyAction,endTurn} from '../dist/engine.js';
import fs from 'node:fs';import crypto from 'node:crypto';
const runs=[];
for(const policy of ['baseline','low-compute','replace','clean','high-compute']){
 const s=createGame(), rows=[];
 for(let i=0;i<240&&!s.gameOver;i++){
 const actions=[];const act=(type,z,opts={})=>{const r=applyAction(s,type,z,opts);if(r.ok)actions.push({type,z,opts});return r.ok;};
 if(policy==='low-compute'||policy==='high-compute')for(let z=0;z<10;z++)while(s.ap>=15&&act('compute',z,{steps:policy==='low-compute'?-1:1})){}
 if(policy==='replace')for(let k=0;k<2;k++)act('replace',(i*2+k)%10,{material:'ceramic'});
 if(policy==='clean')for(let k=0;k<4;k++)act('clean',(i*4+k)%10);
 const r=endTurn(s,{random:()=>.5});rows.push({turn:r.turn,actions,trust:r.trust,changes:r.trustChanges,metrics:r.metrics});
 }
 runs.push({policy,rows,defeated:s.defeated});
}
const hashes=Object.fromEntries(['engine','ecology','fish','materials','equipment','sectors'].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync('dist/'+f+'.js')).digest('hex')]));
fs.writeFileSync('tests/trust-evidence.json',JSON.stringify({date:'2026-12-05',random:0.5,hashes,runs},null,2));
console.log(runs.map(r=>({policy:r.policy,turns:r.rows.length,last:r.rows.at(-1).trust,defeated:r.defeated})));
