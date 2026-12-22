(function(){
"use strict";
function esc(s){return String(s||"").replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
/* シミュ結果の画像共有 */
try{
  var shareBtn=document.getElementById("sim-share");
  if(false&&shareBtn){
    var btn=document.createElement("button");btn.type="button";btn.id="sim-share-image";
    btn.className=shareBtn.className;btn.textContent="結果を画像で共有";
    shareBtn.parentNode.insertBefore(btn,shareBtn.nextSibling);
    btn.addEventListener("click",function(){
      var names=[];
      document.querySelectorAll("#sim-grid select").forEach(function(s){
        var t=s.options[s.selectedIndex]?s.options[s.selectedIndex].textContent.trim():"";
        t=t.replace(/（評価.*$/,"").trim();if(t&&t!=="0"&&names.indexOf(t)<0)names.push(t);
      });
      var result=(document.getElementById("sim-result")||{}).textContent||"";
      var nums=result.match(/(総合評価[0-9.]+\/10\.00|火力[^。]{0,30}|回復[^。]{0,30}|制御[^。]{0,30}|防御[^。]{0,30}|対メタ[0-9.]+|合計COST[0-9]+)/g)||[];
      result=(nums.join("　")+"　"+result.replace(/\s+/g," ").trim()).slice(0,260);
      var cv=document.createElement("canvas");cv.width=1200;cv.height=630;
      var x=cv.getContext("2d");
      x.fillStyle="#071426";x.fillRect(0,0,1200,630);
      x.strokeStyle="#e8c584";x.lineWidth=6;x.strokeRect(24,24,1152,582);
      x.fillStyle="#e8c584";x.font="bold 44px sans-serif";
      x.fillText("凸るなら 散るまで回そう 真戦ガチャ",60,100);
      x.fillStyle="#ffffff";x.font="bold 46px sans-serif";
      x.fillText(names.slice(0,3).join(" ／ ")||"戦闘シミュレーター",60,210);
      x.fillStyle="#cbd5e1";x.font="34px sans-serif";
      var lines=[];for(var i=0;i<result.length;i+=30)lines.push(result.slice(i,i+30));
      lines.slice(0,5).forEach(function(l,i){x.fillText(l,60,290+i*44)});
      x.fillStyle="#e8c584";x.font="30px sans-serif";
      x.fillText("編成を数値で比べる戦闘シミュレーター",60,570);
      cv.toBlob(function(blob){
        var file=new File([blob],"shinsen-sim.png",{type:"image/png"});
        if(navigator.canShare&&navigator.canShare({files:[file]})){
          navigator.share({files:[file],title:"真戦 編成シミュ",text:"編成を数値で比べました #信長の野望真戦 "+location.href});
        }else{
          var a=document.createElement("a");a.href=URL.createObjectURL(blob);
          a.download="shinsen-sim.png";a.click();
        }
      },"image/png");
    });
  }
}catch(e){}
})();
/* 保存編成一覧 */
try{
  var sb=document.getElementById("sim-share");
  if(sb&&!document.getElementById("sim-saved-list")){
    /* 一覧は折りたたみ表示。保存ボタンは上部の「保存」に一本化（重複ボタン廃止） */
    var wrap=document.createElement("details");wrap.id="sim-saved-list";wrap.className="sim-saved-card";
    wrap.innerHTML='<summary class="sim-saved-title" style="cursor:pointer">保存した編成（<span id="sim-saved-count">0</span>件）</summary><ul id="sim-saved-items"></ul>';
    (document.querySelector('.sim-saves-details')||sb.parentNode.parentNode).appendChild(wrap);
    var KEY="shinsen-saved-formations";
    function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){return[]}}
    function render(){
      var items=load(),ul=document.getElementById("sim-saved-items");ul.innerHTML="";
      var cnt=document.getElementById("sim-saved-count");if(cnt)cnt.textContent=items.length;
      items.forEach(function(it,i){
        var li=document.createElement("li");
        li.innerHTML='<a href="'+it.url.replace(/"/g,"")+'">'+it.name.replace(/</g,"&lt;")+'</a> <button type="button" data-del="'+i+'">削除</button>';
        ul.appendChild(li);
      });
      ul.querySelectorAll("[data-del]").forEach(function(b){b.addEventListener("click",function(){
        var items=load();items.splice(+b.dataset.del,1);localStorage.setItem(KEY,JSON.stringify(items));render();
      })});
    }
    /* 「保存」押下で一覧にも記録する（core側ハンドラが先に共有URLへ書き換えた後のURLを保存） */
    var saveBtn=document.getElementById("sim-save");
    if(saveBtn)saveBtn.addEventListener("click",function(){
      var names=[];document.querySelectorAll("#sim-grid select").forEach(function(s){
        var t=s.options[s.selectedIndex]?s.options[s.selectedIndex].textContent.trim():"";
        t=t.replace(/（評価.*$/,"").trim();if(t&&t!=="0"&&names.indexOf(t)<0)names.push(t);});
      var items=load();items.unshift({name:names.slice(0,3).join("／")||"編成",url:location.href});
      localStorage.setItem(KEY,JSON.stringify(items.slice(0,20)));render();
    });
    render();
  }
}catch(e){}
