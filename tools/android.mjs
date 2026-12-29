import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const markup = readFileSync("src/Game/Play.razor", "utf8")
  .split("<canvas")[1]
  .split("@code")[0];

const wwwroot = "src/Game/wwwroot";
const modelEntries = readdirSync(wwwroot)
  .filter((f) => f.endsWith(".glb"))
  .sort()
  .map((f) => {
    const key = basename(f, ".glb");
    const b64 = readFileSync(`${wwwroot}/${f}`).toString("base64");
    return `${JSON.stringify(key)}:"${b64}"`;
  })
  .join(",");

writeFileSync(
  "src/Game/wwwroot/android.html",
  `<!doctype html><html lang="id">
<head><base href="../../"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="_content/Game/style.css">
<style>
#stats,#clock,#talk,#goal {margin-top:26px}
#fps {bottom:29px;top:auto}
nav {bottom:34px}
#panel {max-height:85dvh}
@media (orientation:landscape) and (max-height:500px){
  #goal {top:8px;max-width:42vw}
  #action {bottom:19%}
}
</style></head>
<body><canvas${markup}
<script>
const localModels={${modelEntries}}
const originalFetch=window.fetch.bind(window)
window.fetch=(request,...args)=>{
 const name=(request.url||String(request)).split('/').pop().split('.')[0]
 return localModels[name]?originalFetch("data:model/gltf-binary;base64,"+localModels[name]):originalFetch(request,...args)
}
</script>
<script src="_content/Game/game.js"></script>
<script>
const api={invokeMethodAsync:async(name,...args)=>JSON.parse(prompt(name,JSON.stringify(args)))}
startGame(api,...JSON.parse(prompt("data","[]")))
</script></body></html>`,
);
