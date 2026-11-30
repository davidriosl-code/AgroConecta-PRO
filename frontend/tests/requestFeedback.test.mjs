import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beginRequest,endRequest,getSnapshot,dismissFeedback,subscribe} from '../src/services/requestFeedback.js';
test('parallel loads, mutation success, failure, silent polling, cancellation',()=>{
 let changes=0;const unsub=subscribe(()=>changes++);
 const a={method:'get'},b={method:'post'};
 beginRequest(a);beginRequest(b);assert.equal(getSnapshot().pending,2);
 endRequest(a);assert.equal(getSnapshot().pending,1);assert.equal(getSnapshot().messages.length,0);
 endRequest(b);assert.equal(getSnapshot().pending,0);assert.equal(getSnapshot().messages[0].kind,'success');
 const c={method:'get'};beginRequest(c);endRequest(c,'Error de prueba');assert.equal(getSnapshot().pending,0);assert.equal(getSnapshot().messages.at(-1).kind,'error');
 const d={method:'get',feedbackSilent:true};beginRequest(d);endRequest(d,'Silencioso');assert.equal(getSnapshot().pending,0);assert.equal(getSnapshot().messages.length,2);
 const e={method:'post'};beginRequest(e);endRequest(e,undefined,true);assert.equal(getSnapshot().messages.length,2);assert.equal(getSnapshot().pending,0);
 endRequest(e);assert.equal(getSnapshot().pending,0);assert.equal(getSnapshot().messages.length,2);
 for(const m of getSnapshot().messages)dismissFeedback(m.id);assert.equal(getSnapshot().messages.length,0);assert.ok(changes>0);unsub();
});
