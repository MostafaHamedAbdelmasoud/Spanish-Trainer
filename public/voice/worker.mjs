/* Speaks Spanish inside the page. Voice: Piper es_ES "sharvard" (Sharvard corpus, University of Edinburgh, CC BY 3.0). Nothing is sent anywhere. */
import * as ort from './ort.mjs';
const MAP={"_": [0], "^": [1], "$": [2], " ": [3], "!": [4], "'": [5], "(": [6], ")": [7], ",": [8], "-": [9], ".": [10], ":": [11], ";": [12], "?": [13], "a": [14], "b": [15], "c": [16], "d": [17], "e": [18], "f": [19], "h": [20], "i": [21], "j": [22], "k": [23], "l": [24], "m": [25], "n": [26], "o": [27], "p": [28], "q": [29], "r": [30], "s": [31], "t": [32], "u": [33], "v": [34], "w": [35], "x": [36], "y": [37], "z": [38], "æ": [39], "ç": [40], "ð": [41], "ø": [42], "ħ": [43], "ŋ": [44], "œ": [45], "ǀ": [46], "ǁ": [47], "ǂ": [48], "ǃ": [49], "ɐ": [50], "ɑ": [51], "ɒ": [52], "ɓ": [53], "ɔ": [54], "ɕ": [55], "ɖ": [56], "ɗ": [57], "ɘ": [58], "ə": [59], "ɚ": [60], "ɛ": [61], "ɜ": [62], "ɞ": [63], "ɟ": [64], "ɠ": [65], "ɡ": [66], "ɢ": [67], "ɣ": [68], "ɤ": [69], "ɥ": [70], "ɦ": [71], "ɧ": [72], "ɨ": [73], "ɪ": [74], "ɫ": [75], "ɬ": [76], "ɭ": [77], "ɮ": [78], "ɯ": [79], "ɰ": [80], "ɱ": [81], "ɲ": [82], "ɳ": [83], "ɴ": [84], "ɵ": [85], "ɶ": [86], "ɸ": [87], "ɹ": [88], "ɺ": [89], "ɻ": [90], "ɽ": [91], "ɾ": [92], "ʀ": [93], "ʁ": [94], "ʂ": [95], "ʃ": [96], "ʄ": [97], "ʈ": [98], "ʉ": [99], "ʊ": [100], "ʋ": [101], "ʌ": [102], "ʍ": [103], "ʎ": [104], "ʏ": [105], "ʐ": [106], "ʑ": [107], "ʒ": [108], "ʔ": [109], "ʕ": [110], "ʘ": [111], "ʙ": [112], "ʛ": [113], "ʜ": [114], "ʝ": [115], "ʟ": [116], "ʡ": [117], "ʢ": [118], "ʲ": [119], "ˈ": [120], "ˌ": [121], "ː": [122], "ˑ": [123], "˞": [124], "β": [125], "θ": [126], "χ": [127], "ᵻ": [128], "ⱱ": [129], "0": [130], "1": [131], "2": [132], "3": [133], "4": [134], "5": [135], "6": [136], "7": [137], "8": [138], "9": [139], "̧": [140], "̃": [141], "̪": [142], "̯": [143], "̩": [144], "ʰ": [145], "ˤ": [146], "ε": [147], "↓": [148], "#": [149], "\"": [150], "↑": [151], "̺": [152], "̻": [153]};
/* Spanish spelling to sounds (Spain), in the symbols the voice model was trained on */
const NUM=['cero','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce'];
const WEAK=new Set('el la los las un una de del a al en y e o u que se me te le lo les nos os mi tu su mis tus sus con por sin para es si'.split(' '));
function wordIPA(w,weak){
  let s=w.normalize('NFC').toLowerCase().replace(/[^a-záéíóúüñç]/g,'');if(!s)return'';
  if(s==='y')return'i';
  const V='aeiouáéíóúü',strong=c=>'aeoáéóíú'.includes(c),isV=c=>c&&V.includes(c);
  const o=[];// {p, v:nucleus?, acc}
  for(let i=0;i<s.length;i++){const c=s[i],n=s[i+1]||'',nn=s[i+2]||'',pr=s[i-1]||'',fr='eiéí'.includes(n)&&n;let p='';
    const soft=isV(pr)||(pr&&'rlsz'.includes(pr)); // b, d, g weaken between vowels
    switch(c){
      case'b':case'v':p=isV(pr)||'rlszd'.includes(pr)&&pr?'β':'b';break;
      case'c':if(n==='h'){p='tʃ';i++}else p=fr?'θ':'k';break;
      case'ç':p='s';break;case'd':p=isV(pr)||'rszb'.includes(pr)&&pr?'ð':'d';break;
      case'g':if(fr)p='x';else{const g=isV(pr)||'rlszdb'.includes(pr)&&pr?'ɣ':'ɡ';if(n==='u'&&'eiéí'.includes(nn)&&nn){p=g;i++}else p=g}break;
      case'h':continue;case'j':p='x';break;
      case'l':if(n==='l'){p='ʎ';i++}else p='l';break;
      case'n':p='gckqj'.includes(n)&&n&&!(n==='c'&&'eiéíh'.includes(nn))?'ŋ':'vbpm'.includes(n)&&n&&n!=='m'?'m':'n';break;
      case'ñ':p='ɲ';break;case'q':p='k';if(n==='u')i++;break;
      case'r':if(n==='r'){p='r';i++}else p=!pr||'nls'.includes(pr)?'r':'ɾ';break;
      case's':if(n==='h'){p='ʃ';i++}else p='s';break;
      case'w':p='w';break;case'x':p=i?'ks':'s';break;
      case'y':p=isV(n)?'ʝ':'i';if(!isV(n)){o.push({p:isV(pr)?'j':'i',v:!isV(pr)});continue}break;case'z':p='θ';break;
      case't':case'f':case'k':case'm':case'p':p=c;break;
      default:{ // vowels
        const b='aeiouu'['áéíóúü'.indexOf(c)]||c,acc='áéíóú'.includes(c);
        if('iuü'.includes(c)){
          if(isV(n)&&!(n===c)&&!(('iuü'.includes(n))&&!strong(n)&&c===n)){o.push({p:b==='i'?'j':'w'});continue}
          if(o.length&&o[o.length-1].v&&isV(pr)&&'aeoáéó'.includes(pr)){o.push({p:b==='i'?'ɪ':'ʊ',off:1});continue}
        }
        o.push({p:b,v:1,acc});continue}
    }
    o.push({p});
  }
  const nu=o.map((x,i)=>x.v?i:-1).filter(i=>i>=0);
  if(nu.length&&!weak){let t=nu.find(i=>o[i].acc);const mente=s.endsWith('mente')&&nu.length>3;
    if(mente&&t==null){t=/[^aeiouns]mente$/.test(s)?nu[nu.length-3]:nu[nu.length-(nu.length>4||/[aeiou]mente$/.test(s)&&nu.length>3?4:3)];}
    if(t==null)t=nu.length===1?nu[0]:/([aeiouü]|[aeiou]?[ns])$/.test(s)&&!/[^aeiouáéíóúns][ns]$/.test(s)&&!/y$/.test(s)?nu[nu.length-2]:nu[nu.length-1];
    o[t].p='ˈ'+o[t].p;if(mente){const m=nu[nu.length-2];if(m!==t)o[m].p='ˈ'+o[m].p;}
  }
  return o.map(x=>x.p).join('').replace(/e(?=n[tdθs]|ŋ)/g,(m,i,a)=>/ˈ$/.test(a.slice(0,i))&&/^en[td]|^eŋ/.test(a.slice(i))?'ɛ':m);
}
function ipa(t){
  return t.replace(/\([^)]*\)/g,' ').replace(/\/.*$/,'').replace(/\.{2,}|…/g,' ').replace(/\d+/g,n=>NUM[n]||n.split('').map(d=>NUM[d]).join(' ')).trim()
    .split(/(\s+|[?!.,;:])/).filter(x=>x&&x.trim()).reduce((a,x)=>/^[?!.,;:]$/.test(x)?a+x:(a?a+' ':'')+wordIPA(x,/\s/.test(t.trim())&&WEAK.has(x.toLowerCase().replace(/[^a-záéíóúñ]/g,''))),'').replace(/\s+/g,' ').trim()
    .replace(/([aeiouɪʊ]) ([bdɡ])/g,(m,v,c)=>v+' '+{b:'β',d:'ð','ɡ':'ɣ'}[c]);
}

const KEY='sharvard-1';
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('palabras-voice',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const kv=(db,mode,f)=>new Promise((ok,no)=>{const t=db.transaction('f',mode),r=f(t.objectStore('f'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const TOTAL=31208411;let got=0;
async function part(name,db){
  if(db)try{const b=await kv(db,'readonly',s=>s.get(KEY+name));if(b){got+=b.byteLength;return b}}catch{}
  const r=await fetch(new URL(name,import.meta.url));if(!r.ok)throw Error(name+' '+r.status);
  const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;got+=value.length;postMessage({progress:Math.min(1,got/TOTAL)})}
  const b=new Uint8Array(n);let o=0;for(const c of ch){b.set(c,o);o+=c.length}
  if(db)kv(db,'readwrite',s=>s.put(b.buffer,KEY+name)).catch(()=>{});return b.buffer;
}
const ready=(async()=>{const db=await idb().catch(()=>null),[m,w]=await Promise.all([part('es-voice.bin',db),part('ort.wasm',db)]);
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary=w;ort.env.wasm.wasmPaths={mjs:new URL('ort-loader.mjs',import.meta.url).href};ort.env.logLevel='error';
  const s=await ort.InferenceSession.create(new Uint8Array(m),{executionProviders:['wasm'],graphOptimizationLevel:'all'});postMessage({ready:1});return s})();
ready.catch(e=>postMessage({error:String(e&&e.message||e)}));
let q=Promise.resolve();
onmessage=({data:d})=>{q=q.then(async()=>{try{const s=await ready,p=ipa(d.text),ids=[1,0];if(!p)return postMessage({id:d.id,pcm:new Float32Array(0)});
  for(const c of p.replace(/[.;:]+$/,'')+(/[?!]$/.test(p)?'':'.'))if(MAP[c])ids.push(...MAP[c],0);ids.push(2);
  const T=(t,a,dm)=>new ort.Tensor(t,a,dm),r=await s.run({input:T('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:T('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:T('float32',Float32Array.of(.25,d.len,.25),[3]),sid:T('int64',BigInt64Array.of(BigInt(d.sid)),[1])});
  const a=Float32Array.from(Object.values(r)[0].data);let mx=1e-4;for(const v of a)if(Math.abs(v)>mx)mx=Math.abs(v);for(let i=0;i<a.length;i++)a[i]*=.85/mx;
  postMessage({id:d.id,pcm:a},[a.buffer])}catch(e){postMessage({id:d.id,error:String(e&&e.message||e)})}})};
