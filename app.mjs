import { analyze, stress, lamports, isAddress } from './model.mjs';
const $=id=>document.getElementById(id);
const text=(id,value)=>{$(id).textContent=value;};
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:9});
const percent=v=>new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(v);
const utc=t=>new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
const api='https://api.coingecko.com/api/v3';
const rpc='https://solana-rpc.publicnode.com';
let market=null;
let balanceSource='example';
let mode='manual';
async function read(url,options={}){
  const r=await fetch(url,{...options,signal:AbortSignal.timeout(8500),credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error(`HTTP ${r.status}`);
  return r.json();
}
function elem(svg,name,attrs,content){
 const node=document.createElementNS('http://www.w3.org/2000/svg',name);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 if(content!==undefined)node.textContent=content;
 svg.append(node);
}
function draw({points,worst}){
 const svg=$('plot');svg.replaceChildren();
 const W=640,H=240,L=53,R=13,T=13,B=28;
 const lo=Math.min(...points.map(([,v])=>v)),hi=Math.max(...points.map(([,v])=>v));
 const [first]=points[0], [last]=points.at(-1);
 const x=t=>L+((t-first)/(last-first||1))*(W-L-R);
 const y=v=>T+((hi-v)/(hi-lo||1))*(H-T-B);
 for(let i=0;i<=4;i++){
  const px=hi-(hi-lo)*i/4;
  const py=T+(H-T-B)*i/4;
  elem(svg,'line',{x1:L,x2:W-R,y1:py,y2:py,stroke:'#334551'});
  elem(svg,'text',{x:L-7,y:py+4,fill:'currentColor','font-size':13,'text-anchor':'end'},`$${px.toFixed(1)}`);
 }
 if(worst){
  const left=x(worst.from), right=x(worst.to);
  elem(svg,'rect',{x:left,y:T,width:right-left,height:H-T-B,fill:'#ff9f8a','fill-opacity':'.20'});
 }
 const coords=points.map(([t,v])=>`${x(t).toFixed(1)},${y(v).toFixed(1)}`);
 elem(svg,'polygon',{points:`${L},${H-B} ${coords.join(' ')} ${W-R},${H-B}`,fill:'#7ee9ba','fill-opacity':'.08'});
 elem(svg,'polyline',{points:coords.join(' '),fill:'none',stroke:'#7ee9ba','stroke-width':2.1,'stroke-linejoin':'round'});
 for(const [time,anchor] of [[first,'start'],[(first+last)/2,'middle'],[last,'end']]){
  elem(svg,'text',{x:x(time),y:H-7,fill:'currentColor','font-size':13,'text-anchor':anchor},new Date(time).toISOString().slice(5,10));
 }
}
function amount(id){const el=$(id);return el.value===''?NaN:el.valueAsNumber;}
function compute(){
 const input=Number($('shock').value);
 const change=mode==='history'&&market?.stats.worst?Math.min(0,market.stats.worst.change):-input/100;
 text('percent',percent(change));
 const clear=()=>{for(const id of ['today','after','loss','runway'])text(id,'—');};
 if(!market){clear();return;}
 try{
  const s=stress({units:amount('units'),cash:amount('cash'),burn:amount('burn'),price:market.price,change});
  for(const id of ['today','after','loss'])text(id,usd.format(s[id]));
  text('runway',s.runway===null?'n/a':`${s.runway.toFixed(2)} mo`);
  text('scenario-status',`${balanceSource==='rpc'?'SOL from a finalized public account.':balanceSource==='example'?'Example SOL balance, not a real treasury.':'Manually entered SOL balance.'} ${mode==='history'?'Exact historical return applied.':'Custom decline applied.'}`);
 }catch(error){clear();text('scenario-status',error.message);}
}
function applyMarket(history,quote,label){
 const stats=analyze(history.prices);
 if(stats.points.length<2||!Number.isFinite(quote.usd)||quote.usd<=0||!Number.isSafeInteger(quote.last_updated_at)||quote.last_updated_at<=0)throw Error('Incomplete market data');
 const quoted=quote.last_updated_at*1000;
 market={stats,price:quote.usd};
 text('feed',label);
 text('stamp',`Quote: ${utc(quoted)}`);
 text('quote',usd.format(quote.usd));
 text('worst',stats.worst?percent(stats.worst.change):'n/a');
 text('draw',percent(stats.drawdown.change));
 text('count',number.format(stats.windows.length));
 text('dates',stats.worst?`Highlighted: ${utc(stats.worst.from)} → ${utc(stats.worst.to)}`:'No price pairs at 24h ± 15 min.');
 $('replay').disabled=!stats.worst||stats.worst.change>=0;
 draw(stats);compute();
}
async function refresh(){
 $('refresh').disabled=true;
 if(!market)text('feed','Loading market data…');
 try{
  const [history,price]=await Promise.all([read(`${api}/coins/solana/market_chart?vs_currency=usd&days=30`),read(`${api}/simple/price?ids=solana&vs_currencies=usd&include_last_updated_at=true`)]);
  const label=Date.now()-price.solana.last_updated_at*1000>15*60*1000?'CoinGecko · delayed quote':'CoinGecko · fetched just now';
  applyMarket(history,price.solana,label);
 }catch(err){
  if(!market) {
   try{
    const data=await read('./market-snapshot.json');
    applyMarket(data.history,data.quote,'CoinGecko · saved snapshot');
   }catch {text('feed','Market unavailable · refresh to retry');}
  }else text('feed','Refresh failed · displaying last loaded data');
 }finally{$('refresh').disabled=false;}
}
$('refresh').addEventListener('click',refresh);
for(const id of ['units','cash','burn','shock'])$(id).addEventListener('input',()=>{if(id==='shock')mode='manual';if(id==='units')balanceSource='manual';compute();});
$('replay').addEventListener('click',()=>{if(!market?.stats.worst)return;mode='history';$('shock').value=String(-100*market.stats.worst.change);compute();});
$('reset').addEventListener('click',()=>{for(const [id,value] of [['units',450],['cash',7500],['burn',9000],['shock',25],['address','']])$(id).value=value;mode='manual';balanceSource='example';text('rpc','Read only · sends the entered address to a public RPC. No wallet connection.');compute();});
$('wallet').addEventListener('submit',async e=>{
 e.preventDefault();
 const address=$('address').value.trim();
 if(!isAddress(address)){text('rpc','Enter a valid 32-byte Solana address.');return;}
 $('lookup').disabled=true;$('reset').disabled=true;$('address').disabled=true;
 text('rpc','Reading finalized balance…');
 try{
  const data=await read(rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getBalance',params:[address,{commitment:'finalized'}]})});
  const slot=data.result?.context?.slot;
  if(!Number.isSafeInteger(slot)||data.error)throw Error('No valid RPC result');
  $('units').value=String(lamports(data.result.value));
  balanceSource='rpc';text('rpc',`Finalized RPC slot ${number.format(slot)} · account balance ${number.format(Number($('units').value))} SOL`);compute();
 }catch {text('rpc','Could not read an exact balance. Retry or enter SOL manually. Previous value kept.');}
 finally{$('lookup').disabled=false;$('reset').disabled=false;$('address').disabled=false;}
});
refresh();
