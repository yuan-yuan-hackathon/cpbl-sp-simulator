importScripts('engine.js','trade-auto-engine.js');
let engine;
self.onmessage=({data:x})=>{try{if(x.type==='init'){engine=TradeAuto.create(LineupEngine,x.model,x.data,({calls})=>postMessage({type:'progress',calls}));postMessage({type:'ready'});}else if(x.type==='trade'){if(!engine)throw Error('引擎未載入');const t=performance.now(),result=engine.trade(x.a,x.b,x.send,x.receive);postMessage({type:'result',result,ms:performance.now()-t});}}catch(e){postMessage({type:'error',message:e.message});}};
