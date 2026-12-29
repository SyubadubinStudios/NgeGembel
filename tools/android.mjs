import { readFileSync, writeFileSync } from "node:fs";

const markup = readFileSync("src/Game/Play.razor", "utf8")
  .split("<canvas")[1]
  .split("@code")[0];

writeFileSync(
  "src/Game/wwwroot/android.html",
  `<!doctype html><html lang="id">
<head><base href="file:///android_asset/wwwroot/"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="_content/Game/style.css">
<style>
#stats,#clock,#goal {margin-top:26px}
#fps {top:76px;right:6px;left:auto;bottom:auto;padding:4px 10px;opacity:.88}
#talk {top:114px;right:6px}
nav {bottom:34px}
#panel {max-height:85dvh}
@media (orientation:landscape) and (max-height:500px){
  #goal {top:8px;max-width:42vw}
  #action {bottom:19%}
}
</style></head>
<body><canvas${markup}
<script>
const _fetch=window.fetch.bind(window);
window.fetch=(input,init)=>{
  const raw=typeof input==="string"?input:input&&input.url?input.url:String(input);
  const href=new URL(raw,document.baseURI).href;
  if(!href.startsWith("file:"))return _fetch(input,init);
  return new Promise((resolve,reject)=>{
    const x=new XMLHttpRequest();
    x.open("GET",href,true);
    x.responseType="arraybuffer";
    x.onload=()=>{
      const buf=x.response;
      if(!buf||!buf.byteLength){reject(new TypeError("Empty local asset: "+href));return;}
      const mime=href.endsWith(".jpg")||href.endsWith(".jpeg")?"image/jpeg":href.endsWith(".png")?"image/png":href.endsWith(".glb")?"model/gltf-binary":"application/octet-stream";
      resolve(new Response(buf,{status:200,statusText:"OK",headers:{"Content-Type":mime,"Content-Length":String(buf.byteLength)}}));
    };
    x.onerror=()=>reject(new TypeError("Local asset load failed: "+href));
    x.send();
  });
};
</script>
<script src="_content/Game/game.js"></script>
<script>
const api={invokeMethodAsync:async(name,...args)=>JSON.parse(prompt(name,JSON.stringify(args)))}
startGame(api,...JSON.parse(prompt("data","[]")))
</script></body></html>`,
);
