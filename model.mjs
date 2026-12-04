const HOUR=3600000;
const DAY=24*HOUR;
const TOLERANCE=HOUR/4;
export function analyze(rows){
  const valid=new Map();
  for (const point of rows){
    if(!Array.isArray(point)) continue;
    const [t,value]=point;
    if(Number.isSafeInteger(t)&&t>=0&&Number.isFinite(value)&&value>0)valid.set(t,value);
  }
  const points=[...valid].sort((a,b)=>a[0]-b[0]);
  const windows=[];
  let base=0, peak=0, worst=null, drawdown=null;
  for(let i=0;i<points.length;i++){
    const [to,end]=points[i];
    const target=to-DAY;
    const distance=j=>Math.abs(points[j][0]-target);
    while(base+1<i&&distance(base+1)<distance(base))base++;
    if(base<i&&distance(base)<=TOLERANCE){
      const [from,start]=points[base];
      const window={from,to,change:end/start-1};
      windows.push(window);
      if(!worst||window.change<worst.change)worst=window;
    }
    if(end>points[peak][1])peak=i;
    const change=end/points[peak][1]-1;
    if(!drawdown||change<drawdown.change)drawdown={from:points[peak][0],to,change};
  }
  return {points,windows,worst,drawdown};
}
export function stress({units,price,change,cash,burn}){
  if(![units,price,change,cash,burn].every(Number.isFinite)||units<0||price<=0||change< -1||change>0||cash<0||burn<0)throw new RangeError('Enter non-negative amounts and a downside scenario.');
  const today=units*price+cash;
  const after=units*(price*(1+change))+cash;
  const loss=units*price*(-change);
  const runway=burn===0?null:after/burn;
  if(![today,after,loss,runway??0].every(Number.isFinite))throw new RangeError('Amounts exceed the supported range.');
  return {today,after,loss,runway};
}
const B58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function isAddress(address){
  if(typeof address!=='string'||address.length<32||address.length>44) return false;
  let number=0n;
  for(const ch of address){
    const i=B58.indexOf(ch);
    if(i<0)return false;
    number=58n*number+BigInt(i);
  }
  let bytes=(address.match(/^1*/)?.[0]??'').length;
  while(number){bytes++;number>>=8n;}
  return bytes===32;
}
export function lamports(n){
  if(!Number.isSafeInteger(n)||n<0)throw new RangeError('RPC balance exceeds exact JSON precision. Use manual SOL instead.');
  return n/1e9;
}
