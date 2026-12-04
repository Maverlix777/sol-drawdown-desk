import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, stress, lamports, isAddress } from './model.mjs';
const H=3600000;
const at=(...values)=>values.map((v,i)=>[i*H,v]);
test('exact 24h returns and worst decline retain dates',()=>{
  const s=analyze(at(100,...Array(23).fill(100),70,80));
  assert.equal(s.windows.length,2);
  assert.ok(Math.abs(s.worst.change+.3)<1e-10);
  assert.equal(s.worst.to,24*H);
  assert.equal(s.windows[1].from,H);
});
test('gaps outside 15m tolerance do not count as 24h observations',()=>{
  assert.equal(analyze([[0,100],[24.5*H,80]]).windows.length,0);
  assert.equal(analyze([[0,100],[24.25*H,80]]).windows.length,1);
});
test('discard invalid observations and resolve duplicate times',()=>{
  const s=analyze([[24*H,75],[0,110],[0,100],[H,0],[H,NaN]]);
  assert.deepEqual(s.points,[[0,100],[24*H,75]]);
  assert.equal(s.worst.change,-.25);
});
test('peak-to-trough uses chronologically preceding peaks',()=>{
  const s=analyze(at(100,150,90,140,180,125));
  assert.equal(s.drawdown.from,H);
  assert.equal(s.drawdown.to,2*H);
  assert.equal(s.drawdown.change,-.4);
});
test('monotonic series reports zero drawdown',()=>{
  const s=analyze(at(1,2,3)); assert.equal(s.drawdown.change,0);
});
test('stress: preserves units and cash, reports coverage',()=>{
  const s=stress({units:100, price:150, change:-.25, cash:2000, burn:5000});
  assert.deepEqual(s,{today:17000, after:13250, loss:3750, runway:2.65});
});
test('missing burn and invalid inputs are not silently zeroed',()=>{
  assert.equal(stress({units:100,price:50,change:0,cash:0,burn:0}).runway,null);
  for(const invalid of [{units:-1},{cash:NaN},{price:0},{change:-1.1},{burn:Infinity}]){
    assert.throws(()=>stress({units:100,price:50,change:0,cash:0,burn:0,...invalid}),RangeError);
  }
});
test('read-only balance fields reject unsafe JSON precision',()=>{
  assert.equal(lamports(2000000001),2.000000001);
  for(const n of [-1,Number.MAX_SAFE_INTEGER+1,'100',NaN]) assert.throws(()=>lamports(n),RangeError);
});
test('address is fully decoded to 32 bytes, not merely a regex match',()=>{
  assert.equal(isAddress('11111111111111111111111111111111'),true);
  assert.equal(isAddress('So11111111111111111111111111111111111111112'),true);
  for(const value of ['0'.repeat(32),'1'.repeat(33),'2'.repeat(32),'https://example.com']) assert.equal(isAddress(value),false);
});
