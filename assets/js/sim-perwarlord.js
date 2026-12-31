
(function(){
 var res=document.getElementById('sim-result');if(!res)return;
 var panel=document.createElement('div');panel.id='sim-perwarlord';panel.style.display='none';
 res.parentNode.insertBefore(panel,res.nextSibling);
 var senpoMap=null,loading=null,pwImgMap=null;
 function pwImg(name){if(!pwImgMap){pwImgMap={};(window.__BUSHO_DATA||[]).forEach(function(b){if(b.name&&b.img)pwImgMap[b.name]=b.img;});}return pwImgMap[name]||'';}
 function esc(x){return String(x==null?'':x).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
 function fmt(n){return Math.round(n).toLocaleString('en-US');}
 /* 武将固有の役回り（固有戦法・大将技・実運用優先）。編成内シェアの機械判定より優先する。 */
 var INTRINSIC_ROLE={'足利義輝':['制御・兵刃','fire'],'黒田官兵衛':['計略','fire'],'武田信玄':['兵刃・計略','fire'],'伊達政宗':['兵刃・計略','fire'],'立花誾千代':['兵刃','fire'],'豊臣秀吉':['回復','heal'],'柿崎景家':['兵刃','fire'],'真田昌幸':['計略・制御','fire'],'北条氏康':['耐久・支援','def'],'馬場信春':['耐久','def'],'ねね':['計略','fire'],'立花道雪':['兵刃・制御','fire'],'三好実休':['回復','heal'],'北条綱成':['兵刃・制御','fire'],'島津義久':['回復','heal'],'上杉謙信':['兵刃','fire'],'山本勘助':['計略・制御','fire'],'山県昌景':['兵刃','fire'],'毛利元就':['計略・制御','fire'],'徳川家康':['耐久・支援','def'],'明智光秀':['計略','fire'],'長宗我部元親':['支援','aux'],'本多忠勝':['兵刃・耐久','fire'],'今川義元':['兵刃・計略','fire'],'柴田勝家':['兵刃','fire'],'織田信長':['支援・回復','aux'],'宇佐美定満':['支援','aux'],'帰蝶':['支援・制御','ctrl'],'まつ':['耐久・支援','def'],'本願寺顕如':['計略・回復','fire'],'柳生宗厳':['兵刃・支援','fire'],'榊原康政':['兵刃','fire'],'内藤昌豊':['耐久・回復','heal'],'本多正信':['支援・回復','aux'],'上泉信綱':['兵刃・支援','fire'],'長宗我部国親':['計略','fire'],'福島正則':['兵刃','fire'],'高橋紹運':['兵刃・耐久','fire'],'お初':['支援・回復','aux'],'松永久秀':['計略','fire'],'太田資正':['兵刃','fire'],'長野業正':['計略・支援','fire'],'佐竹義重':['兵刃・支援','fire'],'島津貴久':['計略','fire'],'竹中半兵衛':['計略・支援','fire'],'伊達晴宗':['兵刃','fire'],'酒井忠次':['兵刃','fire'],'前田慶次':['兵刃・制御','fire'],'安宅冬康':['回復','heal'],'龍造寺隆信':['兵刃・耐久','fire'],'妻木熙子':['回復','heal'],'飯富虎昌':['兵刃・制御','fire'],'お江':['支援','aux'],'前田利家':['兵刃','fire'],'石川数正':['制御・回復','ctrl'],'成田甲斐':['兵刃','fire'],'佐々成政':['兵刃','fire'],'真柄直隆':['兵刃','fire'],'鈴木佐大夫':['兵刃・制御','fire'],'土居清良':['計略・支援','fire'],'寿桂尼':['耐久・支援','def'],'加藤清正':['兵刃','fire'],'浅井長政':['兵刃・制御','fire'],'お市':['回復','heal'],'大祝鶴':['兵刃','fire'],'小早川秀包':['兵刃','fire'],'十河一存':['兵刃・制御','fire'],'堀直政':['回復','heal'],'仙桃院':['兵刃・支援','aux'],'大内義隆':['支援','aux'],'毛利隆元':['回復','heal'],'松平信康':['支援','aux'],'高力清長':['支援','aux'],'吉岡妙林':['支援・制御','ctrl'],'宮部継潤':['計略','fire'],'相良義陽':['計略・支援','fire'],'原虎胤':['支援','aux'],'大久保長安':['兵刃・支援','aux'],'里見義堯':['計略','fire'],'佐久間信盛':['制御・回復','ctrl'],'種子島時尭':['計略','fire'],'蜂須賀小六':['兵刃・計略','fire'],'尼子晴久':['計略・制御','fire'],'岡部元信':['計略','fire'],'藤林正保':['兵刃','fire'],'小島弥太郎':['兵刃','fire'],'相馬盛胤':['兵刃','fire'],'朝倉義景':['支援','aux'],'斎藤義龍':['兵刃・制御','fire'],'安東愛季':['耐久・制御','ctrl'],'板垣信方':['計略・支援','fire'],'森可成':['兵刃','fire'],'甘粕景持':['兵刃','fire'],'瑞渓院':['支援','aux'],'加藤嘉明':['兵刃・回復','fire'],'津田算長':['計略・制御','fire'],'伊達輝宗':['制御','ctrl'],'一条信龍':['兵刃・耐久','def'],'諏訪姫':['支援','aux'],'可児才蔵':['兵刃','fire'],'陶晴賢':['兵刃','fire'],'稲葉一鉄':['制御','ctrl'],'浦上宗景':['計略','fire'],'明智秀満':['計略・支援','aux'],'荒木村重':['計略','fire'],'河田長親':['計略・支援','fire'],'千坂景親':['兵刃・耐久','def'],'樋口兼豊':['支援・制御','ctrl'],'南部晴政':['兵刃・制御','fire'],'甘利虎泰':['兵刃・支援','fire']};

 /* 推奨ステ振り（総量50、2026-12-27 J指示）: サーバー側 api/_alloc.js が正本。
    ログ側の基礎値・速度順・対象選定も同じ振り込みステータスで計算する。
    従来は素ステータスのままだったため、武勇振り武将の通常・反撃表示が
    系統的に低く、統率振り相手への表示もずれていた。 */
 var ALLOC_TYPE={'知略':{'知略':50},'武勇':{'武勇':50},'統率':{'統率':50},
  '速度＋武':{'速度':25,'武勇':25},'速度＋知':{'速度':25,'知略':25},
  '武＋知':{'武勇':24,'知略':26},'統率＋魅力':{'統率':25,'魅力':25}};
 var ALLOC_RECOMMENDED={"黒田官兵衛": "知略", "武田信玄": "知略", "伊達政宗": "武＋知", "立花誾千代": "武勇", "豊臣秀吉": "知略", "柿崎景家": "速度＋武", "真田昌幸": "知略", "北条氏康": "統率", "馬場信春": "統率", "ねね": "統率＋魅力", "立花道雪": "武勇", "三好実休": "知略", "北条綱成": "速度＋武", "島津義久": "知略", "上杉謙信": "武勇", "山本勘助": "速度＋知", "山県昌景": "武勇", "毛利元就": "知略", "徳川家康": "統率", "明智光秀": "知略", "長宗我部元親": "統率", "本多忠勝": "武勇", "今川義元": "統率", "柴田勝家": "速度＋武", "織田信長": "統率", "宇佐美定満": "知略", "帰蝶": "知略", "まつ": "知略", "本願寺顕如": "知略", "柳生宗厳": "武勇", "榊原康政": "速度＋武", "内藤昌豊": "知略", "本多正信": "知略", "上泉信綱": "武勇", "長宗我部国親": "知略", "福島正則": "武勇", "足利義輝": "武勇", "高橋紹運": "統率", "お初": "知略", "松永久秀": "知略", "太田資正": "武勇", "長野業正": "統率", "佐竹義重": "武勇", "島津貴久": "知略", "竹中半兵衛": "知略", "伊達晴宗": "速度＋武", "酒井忠次": "統率", "前田慶次": "武勇", "安宅冬康": "知略", "龍造寺隆信": "統率", "妻木熙子": "知略", "飯富虎昌": "速度＋武", "お江": "知略", "前田利家": "武勇", "石川数正": "知略", "成田甲斐": "武勇", "佐々成政": "武勇", "真柄直隆": "武勇", "鈴木佐大夫": "統率", "土居清良": "知略", "寿桂尼": "知略", "加藤清正": "武勇", "浅井長政": "速度＋武", "お市": "知略", "大祝鶴": "武勇", "小早川秀包": "武勇", "十河一存": "速度＋武", "堀直政": "知略", "仙桃院": "統率", "大内義隆": "統率", "毛利隆元": "知略", "松平信康": "武勇", "高力清長": "統率", "吉岡妙林": "知略", "宮部継潤": "知略", "相良義陽": "武勇", "原虎胤": "武勇", "大久保長安": "知略", "里見義堯": "知略", "佐久間信盛": "統率", "種子島時尭": "知略", "蜂須賀小六": "知略", "尼子晴久": "統率", "岡部元信": "知略", "藤林正保": "武勇", "小島弥太郎": "武勇", "相馬盛胤": "武勇", "朝倉義景": "知略", "斎藤義龍": "統率", "安東愛季": "統率", "板垣信方": "知略", "森可成": "武勇", "甘粕景持": "武勇", "瑞渓院": "知略", "加藤嘉明": "知略", "津田算長": "武勇", "伊達輝宗": "統率", "一条信龍": "武勇", "諏訪姫": "知略", "可児才蔵": "武勇", "陶晴賢": "武勇", "稲葉一鉄": "統率", "浦上宗景": "知略", "明智秀満": "知略", "荒木村重": "知略", "河田長親": "知略", "千坂景親": "統率", "樋口兼豊": "知略", "南部晴政": "武勇", "甘利虎泰": "武勇"};
 function allocOfName(name){return ALLOC_TYPE[ALLOC_RECOMMENDED[name]]||{};}
 function statsWithAlloc(b){
  var a=allocOfName(b.name),out={};
  Object.keys(b.stats||{}).forEach(function(k){out[k]=(b.stats[k]||0)+(a[k]||0);});
  return out;
 }
 function load(){
  if(senpoMap)return Promise.resolve(senpoMap);
  if(loading)return loading;
  loading=(window.__shinsenSenpoData?window.__shinsenSenpoData():fetch('data/senpo.json').then(function(r){return r.json();})).then(function(d){
   senpoMap={};(d.senpo||d.items||[]).forEach(function(it){if(it&&it.name&&!senpoMap[it.name])senpoMap[it.name]=it;});
   return senpoMap;
  }).catch(function(){senpoMap={};return senpoMap;});
  return loading;
 }
 function targetsOf(text){
  if(/全体|全員|3名/.test(text))return 3;
  if(/2名|2体|複数/.test(text))return 2;
  return 1;
 }
 /* EFFECT_SPEC_START */
 /* 複合戦法2件の部品化（2026-12-23構造近似是正）。受動100%部品と
    能動部品を1つの発動率で扱うと、能動部品が常時発動扱い／受動部品が
    確率不発扱いになる。部品ごとに発動判定・寄与・付与行を分け、
    合計は全体期待値へ正規化されるためEV総量・分布は変えない。
    部品の効果文は複合戦法の公式文の該当部分そのまま。 */
 var COMPOSITE_TACTICS={
  '沈魚落雁・姻戚同盟':[
   {name:'沈魚落雁',cls:'受動｜制御（混乱・無策・疲弊）',
    effect:'受動・発動率100%。通常攻撃を受けた際36%で攻撃者に混乱・無策・疲弊のいずれかを1ターン付与。'},
   {name:'姻戚同盟',cls:'能動｜防御',
    effect:'事件・能動・発動率40%。2ターンの間、自身と異性の友軍単体の被ダメージ20%低下（知略依存）、自身がその友軍の被ダメージ20%を肩代わり。'}],
  '直諫敢行・以戦養戦':[
   {name:'直諫敢行',cls:'能動｜防御',
    effect:'事件・能動・発動率30%。自軍2名の被ダメージ26%低下（知略依存、2ターン、最大2重）。'},
   {name:'以戦養戦',cls:'受動｜離反・会心',
    effect:'受動・発動率100%。離反25%を獲得し5ターン目にさらに25%、兵力50%以下で会心25%追加。'}]
 };
 /* バフ・デバフの付与先と効果量を効果文から抽出する。戦闘ログで
    「誰に・何が・どれだけ発動したか」を明示するため、対象人数・選定条件・
    効果量（%・数値・回数・持続）を含むラベルを返す。
    回復量・ダメージ量そのものは損失／回復行に対象と量が出るため対象外。
    味方へのバフ／味方への弱体（代償）／敵へのデバフ・制御／自身強化を扱う。 */

 /* 累積型ステータス増減の判定ルール正本（2026-12-27）。
    主対象21件（戦法15+特性6）と境界・監査37件を globalRules.cumulativeStat
    へ一元化する。状態は「対象×発生源（軍・配置）」ごとの累積回数 n で、
    合計量=基礎量+1回量×n（減衰型は現在量）、上限到達後は新規付与なし。
    属性型は表示配分の平均保存ターン傾斜へ、料率型は与被ダメプールへ、
    発動率型は発動判定へ入れる。分布 calc v590 は変えない。
    持続・解除の記載がないものは未確定として trigger に条件だけを残し、
    推測で上限・持続を埋めない（max:null は上限記載なし）。 */
 var globalRules={cumulativeStat:{
  '三河魂':[{match:'全属性2.5%低下',per:2.5,unit:'%',max:8,attr:1,trigger:'友軍が通常攻撃を受けるたび攻撃者へ'}],
  '伊達の粋':[{match:'武勇・知略5%上昇',per:5,unit:'%',max:4,attr:1,trigger:'粋消費の兵刃・計略を各2回与えるごと'}],
  '同気連枝':[{match:'メイン属性5上昇',per:5,unit:'',max:5,attr:1,trigger:'友軍複数が通常攻撃した後'}],
  '堅忍不抜':[{match:'統率16%上昇',per:16,unit:'%',max:3,attr:1,turnList:[3,7],trigger:'通常攻撃を4回受けるごと'}],
  '文武両道':[{match:'武勇30上昇',per:30,unit:'',max:5,attr:1,trigger:'計略ダメージを与えるごと'},
              {match:'知略30上昇',per:30,unit:'',max:5,attr:1,trigger:'兵刃ダメージを与えるごと'}],
  '死中求活':[{match:'武勇5上昇',per:5,unit:'',max:10,attr:1,trigger:'兵刃ダメージを受けるごと'}],
  '海道一':[{match:'統率6%低下',per:6,unit:'%',max:8,attr:1,trigger:'射撃ごと'}],
  '耐苦鍛錬':[{match:'武勇・統率14上昇',per:14,unit:'',max:5,attr:1,trigger:'通常攻撃を受けるたび'}],
  '不屈の精神':[{match:'武勇36上昇',per:36,unit:'',max:null,attr:1,everyActivations:2,trigger:'反撃期間中に通常攻撃を2回受けるごと'}],
  '天下御免':[{match:'統率30吸収',per:30,unit:'',max:2,attr:1,selfLabel:'統率',trigger:'対象が副将時'},
              {match:'メイン属性30吸収',per:30,unit:'',max:null,attr:1,selfLabel:'メイン属性',trigger:'対象が混乱中時'}],
  '三階菅笠':[{match:'武勇8上昇',per:8,unit:'',max:2,attr:1,set:{chance:35},trigger:'大将時、発動に成功するたび'}],
  '風姿綽約':[{match:'武勇5.5%上昇',per:5.5,unit:'%',max:3,attr:1,trigger:'毎ターン重複'}],
  '捨て身の義':[{match:'統率40上昇',base:40,per:24,unit:'',max:null,attr:1,set:{turnList:[0,2,5]},trigger:'兵力が20%低下するたび元の60%で再発動'},
                {match:'武勇・知略20上昇',base:20,per:12,unit:'',max:null,attr:1,set:{turnList:[0,2,5]},trigger:'兵力が20%低下するたび元の60%で再発動'}],
  '天神山残照':[{match:'武勇・知略60上昇',base:60,per:0,unit:'',max:null,attr:1,decayPct:25,decayPctLeader:20,set:{maxTurn:3},maxTurnLeader:4,trigger:'毎ターン行動前・減衰'}],
  '雷神斬り':[{match:'溜め獲得',per:1,unit:'スタック',max:null,resetTurns:[0,2,4,6],note:'次ターンに2スタックで全消費',set:{turnList:[0,2,4,6],label:'溜め1スタック獲得'},trigger:'毎ターン溜め+1、2以上で全消費'}],
  '古今独歩':[{match:'離反4%',per:4,unit:'%',max:8,maxLeader:10,trigger:'通常攻撃を受け反撃した時'}],
  '母衣武者':[{match:'被ダメージ3%上昇',per:3,unit:'%',max:5,pool:1,set:{targetSide:'enemy',count:1,kind:'debuff'},trigger:'通常攻撃ごとに対象へ'}],
  '盤石耽々':[{match:'被ダメージ9%低下',base:9,per:4,unit:'%',max:null,pool:1,trigger:'毎ターン低下量+4%'}],
  '神妙剣':[{match:'計略被ダメージ24%低下',base:24,per:0,unit:'%',max:null,pool:1,decayPct:25,trigger:'毎ターン25%ずつ低下'},
            {add:1,spec:{label:'兵刃被ダメージ24%低下',kind:'buff',targetSide:'own',selfOnly:1},base:24,per:0,unit:'%',max:null,pool:1,decayPct:25,trigger:'毎ターン25%ずつ低下'}],
  '後方支援':[{match:'与ダメージ18%上昇',base:18,per:-0.8,unit:'%',max:null,pool:1,trigger:'毎ターン40%で2%減少（期待値-0.8%/ターン）'}],
  '威風凜々':[{match:'与ダメージ42%低下',per:42,unit:'%',max:4,pool:1,dur:2,trigger:'突撃発動時に対象ごと'}],
  '直諫敢行':[{match:'被ダメージ26%低下',per:26,unit:'%',max:2,pool:1,dur:2,trigger:'能動再発動'}],
  '松柏之操':[{match:'被ダメージ5%低下',per:5,unit:'%',max:2,pool:1,dur:2,set:{chance:65},trigger:'大将・友軍が戦技状態を得るたび65%'}],
  '風流武者':[{match:'計略与ダメージ30%上昇',per:30,unit:'%',max:2,pool:1,dur:2,resetParity:1,trigger:'能動/突撃2回目の発動時80%、奇数ターンに回数リセット'}],
  '奇策制勝':[{match:'心攻4%付与',per:4,unit:'%',max:4,trigger:'固有能動の発動成功時70%'}],
  '水の如し':[{match:'奇策5%付与',per:5,unit:'%',max:8,set:{chance:48},trigger:'行動前と初回の戦法回復時に48%'}],
  '湖水渡り':[{add:1,spec:{label:'奇策ダメージ率15%上昇',kind:'buff',targetSide:'own',selfOnly:1},per:15,unit:'%',max:4,trigger:'奇策ダメージを与えるごと'}],
  '破竹の勢い':[{add:1,spec:{label:'会心ダメージ率5%上昇',kind:'buff',targetSide:'own',selfOnly:1},per:5,unit:'%',max:10,maxLeader:15,trigger:'会心ダメージを与えるたび'}],
  '月華鶴影':[{add:1,spec:{label:'会心25%付与',kind:'buff',targetSide:'own',selfOnly:1},per:25,unit:'%',max:2,set:{turnList:[3,7]},trigger:'友軍が通常攻撃を4回受けるごと'}],
  '勇猛無比':[{match:'会心15%付与',per:15,unit:'%',max:2,trigger:'能動発動時65%で追加'}],
  '軍神':[{match:'溜め獲得',per:10,unit:'%',max:12,pool:1,poolStacks:3,resetTurns:[0,1,2,3,4,5,6,7],startN:2,note:'通常攻撃後にリセット',set:{label:'通常ダメージ10%上昇'},trigger:'友軍2名の攻撃・戦法発動時66%で溜め、通常攻撃後にリセット'},
          {match:'与ダメージ10%上昇',remove:1}],
  '公方之太刀':[{add:1,spec:{label:'通常攻撃ダメージ15%上昇',kind:'buff',targetSide:'own',selfOnly:1},per:15,unit:'%',max:null,pool:1,set:{turnList:[3,5,7]},trigger:'敵の剣圧がすべて消費されるたび'}],
  '冷徹無情':[{match:'能動戦法発動率10%上昇',per:10,unit:'%',max:2,rate:1,dur:2,trigger:'対象兵力75%以下（2回目以降50%以下）で能動発動時'}],
  '融通自在':[{match:'能動戦法発動率12%上昇',per:12,unit:'%',max:2,rate:1,dur:2,trigger:'能動再発動'}],
  '百術千慮':[{add:1,spec:{label:'回復確率5%上昇',kind:'buff',targetSide:'own',selfOnly:1},per:5,unit:'%',max:3,trigger:'発動成功ごと'}],
  '専横専断':[{match:'兵刃与ダメージ48%上昇',base:48,per:12,unit:'%',max:null,pool:1,trigger:'発動ごとに+12%'}],
  '鬼小島':[{match:'発動率5%低下',per:5,unit:'%',max:4,set:{targetSide:'own',selfOnly:1,count:0},trigger:'突撃発動するたび自身の発動率低下'}],
  '七本槍筆頭':[{add:1,spec:{label:'対象固定確率13%上昇',kind:'buff',targetSide:'own',selfOnly:1},per:13,unit:'%',max:3,maxLeader:5,set:{turnList:[2,5,7]},trigger:'兵刃5回ごと'},
                {match:'乱舞92%付与',setOnly:1,set:{chance:0}}],
  '槍の又左':[{match:'通常攻撃与ダメージ50%上昇',per:0,unit:'%',max:null,pool:1,set:{turnList:[1,3,5,7]},trigger:'判定2回ごとに次の通常攻撃+50%・全体化'}],
  '無刀取り':[{add:1,spec:{label:'無刀勢1スタック獲得',kind:'buff',targetSide:'own',selfOnly:1},per:1,unit:'スタック',max:2,trigger:'無刀勢スタック'}],
  '鬼義重':[{match:'統率65低下',setOnly:1,trigger:'同対象累計2回選択で威圧15%（大将技）'}],
  /* 特性（主対象6+境界4） */
  '方円の器':[{add:1,spec:{label:'知略5%上昇',kind:'buff',targetSide:'own',count:3},per:5,unit:'%',max:2,attr:1,set:{chance:50,minTurn:2},trigger:'3ターン目以降、毎ターン初の計略ダメージ時50%'}],
  '波風':[{add:1,spec:{label:'知略2吸収',kind:'debuff',targetSide:'enemy',count:1},per:2,unit:'',max:10,attr:1,selfLabel:'知略',set:{chance:80},trigger:'通常攻撃時80%'}],
  '土佐の礎':[{add:1,spec:{label:'知略10上昇（2ターン）',kind:'buff',targetSide:'own',selfOnly:1},per:10,unit:'',max:4,attr:1,dur:2,set:{chance:70},trigger:'通常攻撃後70%'}],
  '雄略絶倫':[{add:1,spec:{label:'メイン属性2吸収',kind:'debuff',targetSide:'enemy',count:1},per:2,unit:'',max:8,attr:1,selfLabel:'メイン属性',trigger:'通常攻撃を受けた際'}],
  '坂東太郎':[{add:1,spec:{label:'武勇8上昇（2ターン）',kind:'buff',targetSide:'own',selfOnly:1},per:8,unit:'',max:3,attr:1,dur:2,set:{chance:55},trigger:'統率低下中の敵へ兵刃ダメージ時55%'}],
  '腹心の知':[{add:1,spec:{label:'メイン属性6上昇',kind:'buff',targetSide:'own',count:2,excludeSelf:1},per:6,unit:'',max:2,attr:1,set:{turnList:[2,5]},trigger:'友軍が戦法ダメージを累計3回受けるごと'}],
  '独眼竜':[{add:1,spec:{label:'与ダメージ上昇（最大10%）',kind:'buff',targetSide:'own',selfOnly:1},per:0,unit:'%',max:null,pool:1,trigger:'毎ターン与ダメージ上昇（1回量は武勇・知略差依存で不明）'}],
  '猪武者':[{add:1,spec:{label:'会心1%・会心ダメージ1%上昇',kind:'buff',targetSide:'own',selfOnly:1},per:1,unit:'%',max:6,set:{chance:60},trigger:'兵刃ダメージ時60%'}],
  '姫武者':[{add:1,spec:{label:'会心2%付与',kind:'buff',targetSide:'own',selfOnly:1},per:2,unit:'%',max:8,trigger:'2回攻撃ごと'}],
  '紅炉点雪':[{add:1,spec:{label:'離反3%付与',kind:'buff',targetSide:'own',selfOnly:1},per:3,unit:'%',max:3,set:{turnList:[1,3,5]},trigger:'最大兵力10%分のダメージを受けるたび'}]
 }};
 if(typeof window!=='undefined')window.__shinsenGlobalRules=globalRules;
 function applyCumulativeSpecs(name,specs,isLeader){
  var entries=globalRules.cumulativeStat[name];
  if(!entries)return specs;
  entries.forEach(function(en){
   if(en.remove){
    specs=specs.filter(function(sp){return String(sp.label||'').indexOf(en.match)!==0;});
    return;
   }
   var sp=null;
   if(en.add){sp={};Object.keys(en.spec).forEach(function(k){sp[k]=en.spec[k];});specs.push(sp);}
   else sp=specs.filter(function(x){return String(x.label||'').indexOf(en.match)===0;})[0];
   if(!sp)return;
   if(en.set)Object.keys(en.set).forEach(function(k){
    if(k==='chance'&&!en.set[k])delete sp.chance;else sp[k]=en.set[k];});
   if(en.turnList)sp.turnList=en.turnList;
   if(isLeader&&en.maxTurnLeader!=null)sp.maxTurn=en.maxTurnLeader;
   if(name==='槍の又左'&&isLeader)sp.label='通常攻撃与ダメージ70%上昇';
   if(name==='独眼竜'&&isLeader)sp.label='与ダメージ上昇（最大15%）';
   if(name==='冷徹無情'&&isLeader)sp.label=sp.label.replace('（2ターン）','（4ターン）');
   if(en.setOnly)return;
   delete sp.staticSupport;
   sp.cum={per:en.per||0,base:en.base||0,unit:en.unit||'',
    max:(isLeader&&en.maxLeader!=null)?en.maxLeader:(en.max==null?null:en.max),
    attr:en.attr?1:0,pool:en.pool?1:0,rate:en.rate?1:0,dur:en.dur||0,
    decayPct:(isLeader&&en.decayPctLeader!=null)?en.decayPctLeader:(en.decayPct||0),
    everyActivations:en.everyActivations||0,resetParity:en.resetParity||0,
    poolStacks:en.poolStacks||0,selfLabel:en.selfLabel||'',trigger:en.trigger||'',resetTurns:en.resetTurns||null,startN:en.startN||0,note:en.note||''};
  });
  if(name==='軍神')specs.forEach(function(sp){
   if(sp.leaderOnly&&sp.label==='溜め獲得'){
    sp.label='溜め獲得（大将技・追加1回分）';sp.selfOnly=1;
    delete sp.count;delete sp.excludeSelf;delete sp.staticSupport;
   }});
  /* 大将技の条件文だけの行は累積行と重複するため落とす */
  if(['天神山残照','破竹の勢い','七本槍筆頭','冷徹無情','伊達の粋'].indexOf(name)>=0)
   specs=specs.filter(function(sp){return !/^大将技：/.test(sp.label||'');});
  return specs;
 }
 function effectClean(sent){
  return sent.replace(/発動(?:率|確率)\s*\d+(?:\.\d+)?%[。：:]/g,'')
   .replace(/（[^）]*依存[^）]*）/g,'').replace(/（知略依存。[^）]*）/g,'');
 }
 function effectChance(sent){
  /* 付与確率の抽出（2026-12-23フルスキャン是正）: 「50%の確率で」
     「さらに50%で」「毎ターン36%で」「36%（武勇依存）で」
     「受けた際36%で」「奇数ターンは40%で」等の内部確率を拾う。
     冒頭の発動率N%そのものは付与確率ではないため拾わない。 */
  var t=String(sent||'').replace(/発動(?:率|確率)\s*\d+(?:\.\d+)?%[。：:]/g,'');
  var m=t.match(/(\d+(?:\.\d+)?)%の確率で/)
   ||t.match(/(\d+(?:\.\d+)?)%（[^）]*依存）で/)
   ||t.match(/(?:^|、|さらに|毎ターン|行動前|行動時|際|時|後|場合、?|なければ|なら|以降は?|ターンは|ターン目以降は?|ごとに|前に|単体に|名に)\s*(\d+(?:\.\d+)?)%で/);
  return m?parseFloat(m[1]):0;
 }
 function effectDur(sent,sentence){
  /* 「1ターンに通常攻撃2回」は持続1ターンではなく毎ターンの回数。
     東国無双の麗を1ターン連撃と誤読していた（2026-12-22点検）。 */
  var clean=String(sent||'').replace(/1ターンに通常攻撃2回/g,'');
  var m=clean.match(/（(\d+)\s*ターン）/)||clean.match(/(\d+)\s*ターンの間/)
   ||clean.match(/(\d+)\s*ターン持続/)
   ||clean.match(/(\d+)\s*ターン(?![目])/)||clean.match(/(\d+)\s*T(?![目])/)
   ||(sentence||'').match(/（(\d+)\s*ターン）/)
   ||(sentence||'').match(/(\d+)\s*ターンの間/);
  if(m)return '（'+m[1]+'ターン）';
  if(/戦闘終了まで|戦闘中ずっと|戦闘中、|戦闘中は/.test(sent+' '+(sentence||'')))
   return '（戦闘中）';
  return '';
 }
 function effectLabelsOf(rawSent,sentence){
  var sent=effectClean(rawSent);
  var labels=[];
  var chance=effectChance(sent);
  /* 文頭確率（梟雄の計「55%で2ターンの間、中毒・火傷を付与」）は
     後続文節の付与確率として引き継ぐ */
  if(!chance&&sentence){var hm=String(sentence).match(/^(\d+(?:\.\d+)?)%で/);
   if(hm)chance=parseFloat(hm[1]);
   else chance=effectChance(sentence);}
  function add(label,kind){kind=kind||'buff';
   if(!labels.some(function(l){return l.label===label&&l.kind===kind;})){
    var o={label:label,kind:kind};
    if(chance&&chance<100)o.chance=chance;
    labels.push(o);}}
  var chanceTxt=chance?'（付与率'+chance+'%）':'';
  var m;
  /* --- 味方バフ（状態付与） --- */
  if(/奇策/.test(sent)&&(/獲得|付与/.test(sent)||/奇策\s*\d/.test(sent)||/\d+(?:\.\d+)?%の奇策/.test(sent))){
   m=sent.match(/奇策\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の奇策/);add('奇策'+(m?m[1]+'%':'')+'付与');}
  /* 代替効果（連撃または乱舞）は両方付与でなく1種抽選として表示する */
  var altRenRan=/連撃または乱舞/.test(sent);
  if(altRenRan){
   m=sent.match(/乱舞\s*(\d+(?:\.\d+)?)%/);
   add('連撃・乱舞のうち1種付与'+(m?'（乱舞'+m[1]+'%）':''));
  }
  /* 身命一擲「連撃は付与せず、状態の有無で分岐する」は付与ではない。
     状態参照文を連撃付与ラベル化すると存在しない付与行が出る。 */
  if(!altRenRan&&/連撃/.test(sent)&&!/連撃は付与せず|連撃状態/.test(sent)
   &&(/獲得|付与/.test(sent)||/連撃\s*\d/.test(sent)||/\d+(?:\.\d+)?%の連撃/.test(sent))){
   m=sent.match(/連撃\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の連撃/);
   add(/通常攻撃2回/.test(sent)?'連撃2回付与':'連撃'+(m?m[1]+'%':'')+'付与');}
  if(!altRenRan&&/乱舞/.test(sent)&&(/獲得|付与/.test(sent)||/乱舞\s*\d/.test(sent)||/\d+(?:\.\d+)?%の乱舞/.test(sent))){
   m=sent.match(/乱舞\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の乱舞/);add('乱舞'+(m?m[1]+'%':'')+'付与');}
  if(/会心/.test(sent)&&(/獲得|付与/.test(sent)||/会心\s*\d/.test(sent)||/\d+(?:\.\d+)?%の会心/.test(sent))){
   m=sent.match(/会心\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の会心/);add('会心'+(m?m[1]+'%':'')+'付与');}
  if(/洞察/.test(sent)&&(/獲得|付与|得て|得る/.test(sent)||/洞察[＋+]/.test(sent)))add('洞察付与');
  if(/鉄壁/.test(sent)&&(/付与|獲得|得て/.test(sent)||/鉄壁\d+回/.test(sent))){
   var tm=sent.match(/(\d+(?:\.\d+)?)%の鉄壁\s*(\d+)回分/)||sent.match(/鉄壁\s*(\d+)回分?/);
   add('鉄壁'+(tm&&tm[2]?tm[1]+'%・'+tm[2]+'回分':tm?tm[1]+'回分':'')+'付与'+chanceTxt);}
  if(/回避/.test(sent)&&(/獲得|付与/.test(sent)||/回避\s*\d/.test(sent)||/\d+(?:\.\d+)?%の回避/.test(sent))){
   m=sent.match(/回避\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の回避/);add('回避'+(m?m[1]+'%':'')+'付与');}
  if(/先攻/.test(sent)&&(/獲得|付与/.test(sent)||/先攻[＋+]|[＋+]先攻/.test(sent)))add('先攻付与');
  if(/必中/.test(sent)&&/獲得|付与|＋|\+/.test(sent))add('必中付与');
  if(/浄化/.test(sent)){
   m=sent.match(/弱体(?:化効果)?を?\s*(\d+)\s*(?:個|つ)/);
   add('弱体'+(m?m[1]+'個':'')+'浄化');}
  if(/耐性/.test(sent)&&/付与|獲得/.test(sent)){
   var states=['封撃','無策','威圧','疲弊','混乱','麻痺','牽制','挑発']
    .filter(function(s){return sent.indexOf(s)>=0;});
   add((states.length?states.join('・')+'への':'')+'耐性付与');}
  if(/肩代わり|肩代り/.test(sent)){
   m=sent.match(/被ダメージ\s*(\d+(?:\.\d+)?)%を?肩代/)||sent.match(/(\d+(?:\.\d+)?)%[^、]*肩代/);
   add('被ダメージ'+(m?m[1]+'%':'')+'肩代わり');}
  if(/援護/.test(sent)&&/させる|する|援護$|を援護/.test(sent))add('援護');
  if(/回生/.test(sent)&&/付与|獲得/.test(sent)){
   m=sent.match(/回生\s*(\d+)回/)||sent.match(/回復\s*(\d+(?:\.\d+)?)%/);
   add('回生'+(m?(m[0].indexOf('回生')===0?m[1]+'回':'回復'+m[1]+'%'):'')+'付与');}
  if(/休養/.test(sent)&&(/付与|獲得/.test(sent)||/(?:自軍|友軍)[^、]*休養/.test(sent))){
   m=sent.match(/休養\s*(\d+(?:\.\d+)?)%/)||sent.match(/回復(?:率)?\s*(\d+(?:\.\d+)?)%/)||(sentence||'').match(/回復(?:率)?\s*(\d+(?:\.\d+)?)%/);
   add('休養'+(m?'回復'+m[1]+'%':'')+'付与');}
  if(/溜めを\d*スタック獲得|溜めを獲得|「溜め」を獲得|溜めを得て|溜め.*獲得/.test(sent))add('溜め獲得');
  if(/傭兵/.test(sent)&&/獲得|付与/.test(sent)){
   m=sent.match(/臨時兵力\s*(\d+(?:\.\d+)?)%/);add('傭兵'+(m?'臨時兵力'+m[1]+'%':'')+'付与');}
  if(/離反/.test(sent)&&(/付与|獲得/.test(sent)||/離反\s*\d/.test(sent)||/\d+(?:\.\d+)?%の離反/.test(sent))&&!/敵/.test(sent)){
   m=sent.match(/離反\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の離反/);add('離反'+(m?m[1]+'%':'')+'付与');}
  if(/心攻/.test(sent)&&(/付与|獲得/.test(sent)||/心攻\s*\d/.test(sent)||/\d+(?:\.\d+)?%の心攻/.test(sent))&&!/敵/.test(sent)){
   m=sent.match(/心攻\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%の心攻/);
   add('心攻'+(m?m[1]+'%':'')+'付与');}
  if(/破陣/.test(sent)&&(/獲得|付与/.test(sent)||/破陣\s*\d/.test(sent))){
   m=sent.match(/破陣\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%[^、]*破陣/);
   add('破陣'+(m?m[1]+'%':'')+'付与');}
  if(/持続が\d+ターン延長|持続.*延長/.test(sent)){
   m=sent.match(/(\d+)\s*ターン延長/);add('継続状態'+(m?m[1]+'ターン':'')+'延長');}
  if(/反撃/.test(sent)&&/獲得|付与|反撃\s*\d|反撃\+/.test(sent)){
   m=sent.match(/反撃\s*\+?\s*(\d+(?:\.\d+)?)%/)||sent.match(/反撃[^、]*?(\d+(?:\.\d+)?)%/);add('反撃'+(m?m[1]+'%':'')+'付与');}
  if(/通常攻撃が計略ダメージ化|通常攻撃が計略ダメージになる/.test(sent))add('通常攻撃計略化');
  if(/(?:友軍複数|味方)がそれぞれ敵|友軍単体も同じ対象へ|自軍単体が同対象へ|友軍単体が攻撃者に/.test(sent)){
   m=sent.match(/(?:計略|兵刃)(?:ダメージ)?\s*(\d+(?:\.\d+)?)%/)||sent.match(/(\d+(?:\.\d+)?)%/)
    ||(sentence||'').match(/(?:計略|兵刃)(?:ダメージ)?\s*(\d+(?:\.\d+)?)%/);add('連動攻撃'+(m?m[1]+'%':''));}
  if(/強化し|強化する|強化を付与/.test(sent)&&!/強化(?:効果)?を\d+[個つ]解除/.test(sent)){
   m=(sentence||'').match(/兵刃\s*(\d+(?:\.\d+)?)%を追加/);
   add('強化付与'+(m?'（追加兵刃'+m[1]+'%）':''));}
  if(/被回復[^、]*(?:上昇|増加)/.test(sent)){
   m=sent.match(/被回復[^、]*?(\d+(?:\.\d+)?)%/);add('被回復'+(m?m[1]+'%':'')+'上昇');}
  /* --- 割合・数値の増減（味方バフ／味方・敵デバフ共通） --- */
  var dm=sent.match(/与ダメージ[^、]{0,14}?([+-]?\d+(?:\.\d+)?)%\s*(上昇|増加|低下|減少)?/)
   ||sent.match(/与ダメ\s*([+-]\d+(?:\.\d+)?)%/)
   ||sent.match(/次の\d+回ダメージ\s*([+-]\d+(?:\.\d+)?)%/)
   ||sent.match(/ダメージ率\s*(\d+(?:\.\d+)?)%\s*(上昇|増加)/)
   ||sent.match(/(?:兵刃|計略)ダメージ\s*(\d+(?:\.\d+)?)%\s*(上昇|低下)/)
   ||sent.match(/通常(?:攻撃|ダメージ)\s*([+-]\d+(?:\.\d+)?)%/);
  if(dm&&(dm[2]||/^[+-]/.test(dm[1]))){
   var dv=parseFloat(dm[1]),down=dv<0||/低下|減少/.test(dm[2]||'');
   /* 計略・兵刃限定の与ダメージは限定を落とさない（風流武者「計略与
      ダメージ+30%」が全与ダメージ表示になっていた、2026-12-25是正） */
   var kindM=sent.match(/(固有以外の能動戦法|固有能動戦法|能動戦法|突撃戦法|通常攻撃|計略|兵刃)(?:与)?ダメージ[^、]{0,14}?[+-]?\d/)
    ||sent.match(/(通常攻撃|能動戦法|突撃戦法)[^、]{0,8}?[+-]\d/);
   add((kindM?kindM[1]:'')+'与ダメージ'+Math.abs(dv)+'%'+(down?'低下':'上昇'),down?'debuff':'buff');}
  var tm2=sent.match(/被ダメージ[^、]{0,14}?([+-]?\d+(?:\.\d+)?)%\s*(上昇|増加|低下|減少|下げ)?/)
   ||sent.match(/被ダメ\s*([+-]\d+(?:\.\d+)?)%/)
   ||sent.match(/受ける[^、]*ダメ\s*([+-]\d+(?:\.\d+)?)%/)
   ||sent.match(/兵力損害\s*(\d+(?:\.\d+)?)%\s*(低下|減少)/);
  if(tm2&&!/肩代/.test(sent)&&(tm2[2]||/^[+-]/.test(tm2[1]))){
   var tv=parseFloat(tm2[1]),tup=tv>0&&!/低下|減少|下げ/.test(tm2[2]||'');
   if(tv<0)tup=false;
   var tkM=sent.match(/(通常攻撃・突撃|能動戦法|突撃戦法|計略|兵刃|戦法)(?:による)?被ダメージ[^、]{0,14}?[+-]?\d/);
   add((tkM?tkM[1]:'')+'被ダメージ'+Math.abs(tv)+'%'+(tup?'上昇':'低下'),tup?'debuff':'buff');}
  var recvM=sent.match(/受ける[^、]*ダメージを\s*(\d+(?:\.\d+)?)%上昇/);
  if(recvM)add('被ダメージ'+recvM[1]+'%上昇','debuff');
  var fm=sent.match(/(?:発動率|発動確率|能動率)[^、]{0,12}?([+-]?\d+(?:\.\d+)?)%\s*(上昇|増加|低下|減少)?/)
   ||sent.match(/(?:発動率|発動確率)\s*([+-]\d+(?:\.\d+)?)%/);
  if(fm&&!/発動率100%/.test(sent)&&(fm[2]||/^[+-]/.test(fm[1]))&&!/発動確率\d+(?:\.\d+)?%減少/.test(sent)){
   var fv=parseFloat(fm[1]),fdown=fv<0||/低下|減少/.test(fm[2]||'');
   var fkM=sent.match(/(固有以外の能動戦法|固有準備能動戦法|固有能動戦法|能動戦法|突撃戦法|固有戦法|準備戦法)(?:の)?(?:発動率|発動確率)/);
   add((fkM?fkM[1]:'')+'発動率'+Math.abs(fv)+'%'+(fdown?'低下':'上昇'),fdown?'debuff':'buff');}
  var am=sent.match(/(武勇|知略|統率|速度|全能力|全属性|メイン属性|能力)((?:[・と](?:武勇|知略|統率|速度))*)[^、]{0,10}?([+-]?\d+(?:\.\d+)?)(%)?\s*(?:の)?(上昇|増加|低下|減少|下げ|上げ|追加)/)
   ||sent.match(/(武勇|知略|統率|速度|全能力|全属性|メイン属性|能力)((?:[・と](?:武勇|知略|統率|速度))*)\s*([+-]\d+(?:\.\d+)?)(%)?/)
   ||sent.match(/(武勇|知略|統率|速度|メイン属性|全属性)((?:[・と](?:武勇|知略|統率|速度))*)\s*(\d+(?:\.\d+)?)(%)?[^、]{0,14}?(?:獲得|吸収)/);
  var eachPre=/(統率|武勇|知略|速度)[^、]*各\d+(?:\.\d+)?下げ/.test(sent);
  if(am&&!eachPre&&!/行軍速度/.test(sent)){
   var av=parseFloat(am[3]),aunit=am[4]||'',adir=am[5]||(/吸収/.test(am[0])?'吸収':'上昇');
   var adown=av<0||/低下|減少|下げ|吸収/.test(adir);
   add(am[1]+(am[2]||'')+Math.abs(av)+aunit+(adir==='吸収'?'吸収':adown?'低下':'上昇'),
    adown?'debuff':'buff');}
  var eachM=sent.match(/(統率|武勇|知略|速度)[^、]*各(\d+(?:\.\d+)?)下げ/);
  if(eachM)add('統率・武勇'+eachM[2]+'低下','debuff');
  if(/減少分だけ自身の武勇を上げ/.test(sent))add('武勇上昇（減少分）','buff');
  /* --- 敵デバフ・制御・継続状態 --- */
  if(/強化(?:効果)?\d+[個つ]解除|強化(?:効果)?を\d+[個つ]解除/.test(sent)){
   m=sent.match(/強化(?:効果)?を?\s*(\d+)[個つ]解除/);add('強化'+(m?m[1]+'個':'')+'解除','debuff');}
  if(/回復不可/.test(sent))add('回復不可付与','debuff');
  if(/(?:被回復|回復効果)[^、]*(?:低下|減少)/.test(sent)){
   m=sent.match(/(?:被回復|回復効果)[^、]*?(\d+(?:\.\d+)?)%/);add('被回復'+(m?m[1]+'%':'')+'低下','debuff');}
  /* 封撃は通常攻撃不可そのもの。同一文に両方ある場合は状態名（封撃）へ一本化し二重表示しない */
  if(/通常攻撃不可/.test(sent)&&!/封撃/.test(sent))add('通常攻撃不可付与'+chanceTxt,'debuff');
  var ctrlStates=['麻痺','混乱','無策','封撃','威圧','挑発','牽制','撹乱','萎縮'];
  if(/発動を阻止/.test(sent)&&!/無策/.test(sent))add('能動発動阻止'+chanceTxt,'debuff');
  if(/通常攻撃の対象となる確率が大幅に低下/.test(sent))add('被対象確率低下','buff');
  if(/準備を1ターンスキップ/.test(sent))add('準備1ターンスキップ','buff');
  var dotStates=['火傷','水攻め','中毒','恐慌','潰走','消沈','疲弊','破壊','乱兵'];
  var alt=/いずれか|うち[^、]*1種|ランダムな1状態|未付与を優先して1種|(?:挑発|牽制|無策|封撃|混乱|威圧|疲弊|麻痺)(?:または|か)(?:挑発|牽制|無策|封撃|混乱|威圧|疲弊|麻痺)/.test(sent);
  var foundCtrl=ctrlStates.filter(function(s){return sent.indexOf(s)>=0;});
  var foundDot=dotStates.filter(function(s){return sent.indexOf(s)>=0;});
  if(alt&&(foundCtrl.length+foundDot.length)>1&&!/耐性/.test(sent)
   &&!(/既に|を持つ場合|中なら|中の場合/.test(sent)&&!/付与/.test(sent))){
   add(foundCtrl.concat(foundDot).join('・')+'のうち1種付与'+chanceTxt,'debuff');
  }else{
   function isCondition(s){
    var idx=sent.indexOf(s);
    if(new RegExp(s+'状態を付与された').test(sent))return true;
    var condIdx=sent.search(/中の場合|中なら|中の時/);
    if(condIdx>=0&&idx<condIdx&&!/付与(?!内容)/.test(sent.slice(idx,condIdx)))return true;
    return new RegExp(s+'中|既に'+s+'|'+s+'状態|'+s+'対象|'+s+'等').test(sent)
     &&!/付与(?!内容|された)/.test(sent.slice(idx+s.length));
   }
   if(/中なら/.test(sent)&&(foundCtrl.length+foundDot.length)>1&&/付与/.test(sent)){
    var altM=sent.match(/ダメージ率\s*(\d+(?:\.\d+)?)%/);
    add(foundCtrl.concat(foundDot).join('・')+'付与'+(altM?altM[1]+'%':'')+'（状態により変化）','debuff');
    foundCtrl=[];foundDot=[];
   }
   foundCtrl.forEach(function(s){
    if(/既に|を持つ場合/.test(sent)&&!/付与/.test(sent))return;
    if(s==='挑発'&&/挑発なし/.test(sent))return;
    if(/耐性/.test(sent))return;
    if(isCondition(s))return;
    add(s+'付与'+chanceTxt,'debuff');});
   foundDot.forEach(function(s){
    if(/耐性/.test(sent))return;
    if(isCondition(s))return;
    var dv2=sent.match(new RegExp(s+'[^、]{0,16}?(\\d+(?:\\.\\d+)?)%'))
     ||sent.match(/ダメージ率\s*(\d+(?:\.\d+)?)%/)
     ||sent.match(/毎ターン\s*(\d+(?:\.\d+)?)%/);
    add(s+(dv2?dv2[1]+'%':'')+'付与'+(dv2?'':chanceTxt),'debuff');});
  }
  if(/兵刃ダメージ\s*(\d+(?:\.\d+)?)%か[^。]*回復(?:率)?\s*(\d+(?:\.\d+)?)%[^。]*いずれか/.test(sentence||sent)){
   var mm=(sentence||sent).match(/兵刃ダメージ\s*(\d+(?:\.\d+)?)%か[^。]*回復(?:率)?\s*(\d+(?:\.\d+)?)%/);
   add('兵刃'+mm[1]+'%・自軍回復'+mm[2]+'%のうち1種発動','debuff');}
  if(/水攻(?!め)/.test(sent)&&!labels.some(function(l){return l.label.indexOf('水攻め')===0;})){
   m=sent.match(/水攻\s*(\d+(?:\.\d+)?)%/);add('水攻め'+(m?m[1]+'%':'')+'付与','debuff');}
  return labels;
 }
 function splitClauses(sentence){
  var out=[],depth=0,cur='';
  String(sentence||'').split('').forEach(function(ch){
   if(ch==='（'||ch==='(')depth++;
   if(ch==='）'||ch===')')depth=Math.max(0,depth-1);
   if(ch==='、'&&depth===0){out.push(cur);cur='';return;}
   cur+=ch;
  });
  if(cur)out.push(cur);
  return out;
 }
 function effectPickOf(sent){
  if(/統率か知略最高|統率・知略最高/.test(sent))return '統率・知略';
  var m=sent.match(/(武勇|知略|統率|速度)(?:が最も高い|が最高|最高|最大|の最も高い)/);
  if(m)return m[1];
  if(/兵力(?:最小|最少|損失が最も多い|が最も少ない|が少ない)/.test(sent))return 'lowTroops';
  if(/自身より後に行動/.test(sent))return 'slower';
  return '';
 }
 function allyTargetOf(sent){
  var pick=effectPickOf(sent);
  if(/自身と[^、]*友軍(?:単体|1名)/.test(sent))return {self:1,ally:1,pick:pick};
  if(/自軍大将|大将の固有|配置順が一番目/.test(sent))return {count:1,pick:'leader'};
  if(/(?:自軍|友軍|味方)全体|自軍3名/.test(sent))return {count:3,pick:pick};
  if(/自軍が(?:洞察|連撃|乱舞|鉄壁|回避|必中)/.test(sent))return {count:3,pick:pick};
  if(/対象のうち[^、]*1名/.test(sent))return {count:1,pick:pick||'lowTroops'};
  if(/自軍副将|副将は|副将の/.test(sent))return {count:2,pick:'subs'};
  var range=sent.match(/(自軍|友軍|味方)(?:複数)?[（(]?(\d+)[〜～~](\d+)名/);
  if(range)return {min:parseInt(range[2],10),max:parseInt(range[3],10),
   excludeSelf:range[1]==='友軍'?1:0,pick:pick};
  var cnt=sent.match(/(自軍|友軍|味方)(?:複数)?[（(]?(\d+)名/);
  if(cnt)return {count:parseInt(cnt[2],10),excludeSelf:cnt[1]==='友軍'?1:0,pick:pick};
  if(/友軍複数/.test(sent))return {count:2,excludeSelf:1,pick:pick};
  if(/(自軍|友軍|味方)(?:単体|1名)/.test(sent))
   return {count:1,excludeSelf:/友軍(?:単体|1名)/.test(sent)?1:0,pick:pick};
  if(/友軍に(?:鉄壁|洞察|連撃|強化|回避)/.test(sent))return {count:1,excludeSelf:1,pick:pick};
  if(/友軍(?:の)?(?:武勇|知略|統率|速度)/.test(sent))return {count:2,excludeSelf:1,pick:pick};
  return null;
 }
 function enemyTargetOf(sent){
  /* 能力最高が友軍を修飾する文（懐刀の謀臣: 統率か知略最高の友軍が
     敵2〜3名を牽制）で敵対象へpickを付けない（対象逆転の是正） */
  var pickM=sent.match(/(武勇|知略|統率|速度)(?:最高|最大|が最も高い)(?:の)?敵/);
  var pick=pickM?pickM[1]:(/兵力最小の敵/.test(sent)?'lowTroops':'');
  if(/敵大将/.test(sent))return {count:1,pick:'leader'};
  if(/敵(?:軍)?全体|敵部隊全体/.test(sent))return {count:3,pick:pick};
  var range=sent.match(/敵(?:軍)?(?:複数)?[（(]?(\d+)[〜～~](\d+)名/);
  if(range)return {min:parseInt(range[1],10),max:parseInt(range[2],10),pick:pick};
  var cnt=sent.match(/敵(?:軍)?(?:複数)?[（(]?(\d+)名/);
  if(cnt)return {count:parseInt(cnt[1],10),pick:pick};
  if(/敵(?:軍)?複数/.test(sent))return {count:2,pick:pick};
  if(/敵(?:軍)?単体|敵1名/.test(sent))return {count:1,pick:pick};
  if(/攻撃者/.test(sent))return {count:1,pick:'attacker'};
  if(/攻撃対象/.test(sent))return {count:1,pick:pick};
  if(/対象に(?:兵刃|計略|威圧|混乱|無策|封撃|麻痺|挑発|牽制)/.test(sent))return {count:1,pick:pick};
  if(/(?:武勇|知略|統率|速度)(?:最高|最大|が最も高い)の?敵/.test(sent))return {count:1,pick:pick};
  if(/兵力最小の敵/.test(sent))return {count:1,pick:'lowTroops'};
  return null;
 }
 function effectSpecOf(name,eff,cls,isLeader){
  if(COMPOSITE_TACTICS[name]){
   var compSpecs=[];
   COMPOSITE_TACTICS[name].forEach(function(c){
    effectSpecOf(c.name,c.effect,c.cls,isLeader).forEach(function(sp){
     sp.component=c.name;sp.parent=name;compSpecs.push(sp);});
   });
   return compSpecs;
  }
  if(name==='僧兵')return [
   {count:3,kind:'buff',targetSide:'own',staticSupport:1,
    label:'兵刃被ダメージ20%低下'},
   {count:3,kind:'debuff',targetSide:'own',staticSupport:1,
    label:'継続弱体中は兵力損失60%・火傷中240%'}];
  if(name==='雷神斬り')return applyCumulativeSpecs(name,[
   {selfOnly:1,kind:'buff',targetSide:'own',label:'溜め獲得（毎ターン1スタック）'},
   {selfOnly:1,kind:'buff',targetSide:'own',label:'会心50%付与（1ターン）',turnList:[1,3,5,7]},
   {selfOnly:1,kind:'buff',targetSide:'own',label:'武勇120上昇（1ターン）',turnList:[1,3,5,7]},
   ],isLeader);
  if(name==='湖水渡り')return applyCumulativeSpecs(name,[{self:1,ally:1,kind:'buff',targetSide:'own',label:'奇策65%付与（2ターン）'}],isLeader);
  if(name==='会盟の陣')return [
   {count:1,pick:'leader',kind:'buff',targetSide:'own',staticSupport:1,
    label:'固有発動率13%上昇'},
   {count:2,pick:'subs',kind:'buff',targetSide:'own',staticSupport:1,
    label:'与ダメージ18%/10%上昇・被ダメージ10%/18%低下（兵力高/低）'}];
  /* 対象・条件が説明で固定される戦法は汎用抽出に任せない（2026-12-26 J指摘）。
     風林火山: 旗は2ターンごとに順送りし対象は全員で固定（ターンで対象が
     反転しない）。三河魂・古今独歩・大太刀力士隊の反撃/援護は被通常攻撃
     条件のため開始時付与行を作らず、ログ側で条件判定して表示する。 */
  if(name==='風林火山')return [
   {count:3,kind:'buff',targetSide:'own',label:'兵刃与ダメージ22%上昇（風）',turnList:[0,1]},
   {count:3,kind:'debuff',targetSide:'enemy',label:'計略ダメージ92%（林）',turnList:[2,3]},
   {count:2,kind:'debuff',targetSide:'enemy',label:'兵刃ダメージ156%（火）',turnList:[4,5]},
   {count:3,kind:'buff',targetSide:'own',label:'兵刃被ダメージ22%低下（山）',turnList:[6,7]}];
  if(name==='三河魂')return [];
  if(name==='古今独歩')return [];
  if(name==='大太刀力士隊')return [
   {count:3,kind:'buff',targetSide:'own',staticSupport:1,maxTurn:1,
    label:'通常攻撃・突撃被ダメージ18%低下'}];
  if(name==='一行三昧')return [
   {selfOnly:1,kind:'buff',targetSide:'own',staticSupport:1,
    label:'能動戦法発動率14%上昇'}];
  if(name==='三方挟撃')return [
   {count:3,kind:'debuff',targetSide:'enemy',label:'速度60低下（1ターン）'},
   {count:2,excludeSelf:1,kind:'buff',targetSide:'own',label:'連動攻撃174%'}];
  if(name==='捨て身の義')return applyCumulativeSpecs(name,[
   {selfOnly:1,kind:'buff',targetSide:'own',label:'統率40上昇'},
   {count:2,excludeSelf:1,kind:'buff',targetSide:'own',label:'武勇・知略20上昇'}],isLeader);
  if(!eff)return [];
  var permanent=/^(?:指揮|受動|兵種|陣形)/.test(cls||'');
  var specs=[];
  var lastAlly=null,lastEnemy=null;
  eff.split('。').forEach(function(sentence){
   /* 括弧内の「。」で文が割れても対象文脈（知者楽水の自軍2名）を
      次文節の与ダメージ低下へ引き継ぐため、文ごとにリセットしない */
   var sentenceDur='';
   var leaderOnly=/^大将技/.test(sentence);
   var mt=sentence.match(/(\d+)\s*(?:ターン目以降|ターン目から|ターン目開始時|T目から)/);
   var minTurn=mt?parseInt(mt[1],10)-1:0;
   var xm=sentence.match(/(\d+)\s*ターン目(?:終了)?まで/);
   var maxTurn=xm?parseInt(xm[1],10)-1:-1;
   /* 周期・特定ターン発動（帰蝶の舞・五龍城忠弓・梅雪縦横・鉄砲僧兵等）。
      文単位で対象ターンを固定し、対象外ターンに付与行を出さない。 */
   var turnList=null,parity=0;
   /* 範囲表記「3〜4ターン目の行動前」（一領具足の傭兵獲得等）は
      両ターンだけ表示する（2026-12-25 J指摘是正） */
   var rm=sentence.match(/(\d+)〜(\d+)ターン目/);
   if(rm)turnList=[parseInt(rm[1],10)-1,parseInt(rm[2],10)-1];
   var lm=sentence.match(/([0-9]+(?:・[0-9]+)+)ターン目/);
   if(lm)turnList=lm[1].split('・').map(function(n){return parseInt(n,10)-1;});
   else{
    var am=sentence.match(/(?<![0-9・])(\d+)ターン目に/);
    if(am)turnList=[parseInt(am[1],10)-1];
   }
   if(/奇数ターン/.test(sentence))parity=1;
   else if(/偶数ターン/.test(sentence))parity=2;
   var noProvoke=/大将時は挑発なし/.test(eff)&&isLeader;
   var periodic=/毎ターン|行動時|行動前|通常攻撃後|受けた際|受けると|発動時|終了ごと|終了時|付与する際/.test(sentence);
   splitClauses(sentence).forEach(function(sent){
    var clauseDur=effectDur(sent,sentence);
    if(clauseDur)sentenceDur=clauseDur;
    var ally=allyTargetOf(sent),enemy=enemyTargetOf(sent);
    if(ally)lastAlly=ally;
    if(enemy)lastEnemy=enemy;
    var labels=effectLabelsOf(sent,sentence);
    if(noProvoke)labels=labels.filter(function(l){return l.label.indexOf('挑発')<0;});
    if(isLeader&&/大将技：[^。]*混乱状態にならない/.test(eff))
     labels=labels.filter(function(l){return l.label.indexOf('混乱')<0;});
    if(!labels.length)return;
    /* 文節単位の周期・特定ターン（帰蝶の舞は1文に奇数/偶数が並ぶ） */
    var cTurnList=turnList,cParity=parity;
    var crm=sent.match(/(\d+)〜(\d+)ターン目/);
    if(crm)cTurnList=[parseInt(crm[1],10)-1,parseInt(crm[2],10)-1];
    var clm=sent.match(/([0-9]+(?:・[0-9]+)+)ターン目/);
    if(clm)cTurnList=clm[1].split('・').map(function(n){return parseInt(n,10)-1;});
    else{var cam=sent.match(/(?<![0-9・])(\d+)ターン目に/);
     if(cam)cTurnList=[parseInt(cam[1],10)-1];}
    if(/奇数ターン/.test(sent))cParity=1;
    else if(/偶数ターン/.test(sent))cParity=2;
    var periodicM=eff.match(/(\d+)ターンごとに/);
    /* 大将技文に対象語が無くても自身への獲得等は大将配置で表示する */
    var selfTrigger=/友軍[^、]*(?:攻撃|戦法発動)時/.test(sent)&&/得て|獲得|溜め/.test(sent);
    var both=/敵味方全体/.test(sent);
    var selfEnemy=/自身と敵(?:軍)?単体/.test(sent);
    var selfOnly=/自身/.test(sent)&&!ally&&!both;
    labels.forEach(function(lab){
     var kind=lab.kind;
     var shoulderEnemy=/肩代わり/.test(lab.label)
      &&(/敵[^。]*肩代わり/.test(sentence)||/対象に[^、]*肩代わりさせる/.test(sent));
     if(shoulderEnemy)kind='debuff';
     var dur=clauseDur||sentenceDur;
     var label=lab.label+(dur&&lab.label.indexOf('ターン')<0?dur:'');
     var pickM=sent.match(/(武勇|知略|統率|速度)(?:最大|最高|が最も高い)/);
     if(pickM&&/^与ダメージ/.test(label))
      label=(/兵刃/.test(sent)?'兵刃':/計略/.test(sent)?'計略':'')+label+'（'+pickM[1]+'最大）';
     function push(use,targetSide){
      if(!use)return;
      var spec={label:label,kind:kind,targetSide:targetSide};
      ['self','ally','count','min','max','excludeSelf','pick','selfOnly','selfEnemy']
       .forEach(function(k){if(use[k]!==undefined&&use[k]!=='')spec[k]=use[k];});
      if(leaderOnly)spec.leaderOnly=1;
      if(cTurnList)spec.turnList=cTurnList;
      if(cParity)spec.parity=cParity;
      if(periodicM)spec.periodic=parseInt(periodicM[1],10);
      var chM=label.match(/付与率(\d+(?:\.\d+)?)%/);
      if(chM)spec.chance=parseFloat(chM[1]);
      else if(lab.chance)spec.chance=lab.chance;
      var stM=sentence.match(/最大(\d+)回(?:まで)?重ね/);
      if(stM&&spec.label.indexOf('重ね')<0)spec.label+='（最大'+stM[1]+'回重ね）';
      if(minTurn)spec.minTurn=minTurn;
      /* 判定タイミング分類（2026-12-27 J指摘）:
         指揮＝合戦開始前準備期間に付与、受動100%・兵種・陣形＝常時適用
         （合戦開始ペイン集約）。「付与し、毎ターン◯%で通常攻撃不可」
         （気炎万丈型）は付与自体は開始時で、毎ターンの不可判定は
         対象の行動開始時に別途表示する。periodic（毎ターン）だけで
         開始付与を外すと保持者の行動前に付与行が出るため是正。
         能動＝保持者の行動時、継続ダメージ・継続回復＝付与された
         武将の行動開始時準備期間（表示側で処理）。 */
      if(permanent&&!periodic&&!cTurnList&&!cParity&&!periodicM)spec.staticSupport=1;
      spec.timing=permanent?'start':(/能動|突撃/.test(cls||'')?'action':'start');
      if(maxTurn>=0)spec.maxTurn=maxTurn;
      var sig=JSON.stringify(spec);
      if(!specs.some(function(s){return JSON.stringify(s)===sig;}))specs.push(spec);
     }
     if(shoulderEnemy){push(enemy||{count:1},'enemy');return;}
     if(both){push({count:3},'own');push({count:3},'enemy');return;}
     if(selfEnemy){push({selfEnemy:1},'both');return;}
     if(kind==='debuff'){
      /* 制御系は対象語が無い文節で前文節の味方対象を引き継がない。
         啄木鳥「武勇が最も高い自軍単体が同対象へ…35%で威圧付与」で
         威圧が味方（武田信玄）へ付与されていた（2026-12-27 J指摘）。
         対象は直前の敵対象（同対象）へ倒す。 */
      var isControl=/^(?:威圧|麻痺|混乱|封撃|無策|挑発|牽制|疲弊|撹乱|萎縮)付与/.test(label);
      if(isControl&&!ally&&!/自身|友軍|自軍/.test(sent))
       push(enemy||lastEnemy||{count:1},'enemy');
      else if((/自身/.test(sent)||(/自身/.test(sentence)&&!/敵/.test(sentence)))&&!/敵/.test(sent))push({selfOnly:1},'own');
      else if(enemy||/敵|攻撃者/.test(sent))push(enemy||lastEnemy||{count:1},'enemy');
      else if(ally)push(ally,'own');
      else if(lastAlly&&!/敵/.test(sent))push(lastAlly,'own');
      else if(selfOnly)push({selfOnly:1},'own');
      else if(/対象/.test(sent))push(lastEnemy||{count:1},'enemy');
      else if(lastEnemy&&!/自身|友軍|自軍/.test(sent))push(lastEnemy,'enemy');
      else push({count:1},'enemy');
      return;
     }
     /* buff: 対象明示が無い獲得・上昇は自身 */
     if(selfTrigger)push({selfOnly:1},'own');
     else if(ally)push(ally,'own');
     else if(selfOnly)push({selfOnly:1},'own');
     else if(!/敵/.test(sent)&&lastAlly)push(lastAlly,'own');
     else push({selfOnly:1},'own');
    });
   });
  });
  /* 大将技文がラベル抽出に乗らない41件＋知者楽水でも、大将配置時に
     大将技行が出るよう文面そのものをleaderOnly specとして補う
     （計算反映済みの効果の表示是正、2026-12-23フルスキャン） */
  var leaderIdx=eff.indexOf('大将技：');
  if(leaderIdx>=0&&!specs.some(function(sp){return sp.leaderOnly;})){
   var leaderText=eff.slice(leaderIdx+4).replace(/。$/,'');
   var lAlly=allyTargetOf(leaderText),lEnemy=enemyTargetOf(leaderText);
   var lSpec={label:'大将技：'+leaderText,kind:'buff',targetSide:'own',leaderOnly:1};
   if(/敵軍全体|敵全体/.test(leaderText)&&!/自軍全体/.test(leaderText)){
    lSpec.kind='debuff';lSpec.targetSide='enemy';lSpec.count=3;
   }else if(lAlly){Object.keys(lAlly).forEach(function(k){lSpec[k]=lAlly[k];});}
   else if(lEnemy&&/敵/.test(leaderText)){
    lSpec.kind='debuff';lSpec.targetSide='enemy';
    Object.keys(lEnemy).forEach(function(k){lSpec[k]=lEnemy[k];});
   }else lSpec.selfOnly=1;
   if(permanent)lSpec.staticSupport=1;
   var lMax=leaderText.match(/(\d+)\s*ターン目(?:終了)?まで/);
   if(lMax)lSpec.maxTurn=parseInt(lMax[1],10)-1;
   if(/初ターン/.test(leaderText))lSpec.maxTurn=0;
   specs.push(lSpec);
  }
  /* 大将技の条件付き制御は、条件・対象連動をspecへ明示する。
     効果文の汎用抽出だけでは「累計2回以上選択」「威圧中なら代わりに」
     「混乱付与対象へ肩代わり」「既に状態中なら別対象へ再発動」を表せず、
     ログで無条件・別対象の付与になっていた（2026-12-23 J指摘）。
     ここは表示用specのみで、寄与推定・EV・分布には触れない。 */
  if(name==='鬼義重'){
   specs.forEach(function(sp){
    if(sp.label.indexOf('統率65低下')===0)sp.countSelections=1;
    if(sp.leaderOnly&&sp.label.indexOf('威圧付与')===0){
     sp.label='威圧付与（付与率15%）（1ターン）';sp.chance=15;
     sp.sameTargetsAs='統率65低下';sp.minCumulativeSelections=2;
    }
   });
  }else if(name==='綱紀粛正'){
   specs.forEach(function(sp){
    if(sp.label.indexOf('威圧付与')===0)sp.recordSelections=1;
    if(sp.leaderOnly&&sp.label.indexOf('疲弊付与')===0){
     sp.sameTargetsAs='威圧付与';sp.requiresActiveState='威圧';
     sp.replacesLabel='威圧付与';
    }
   });
  }else if(name==='表裏比興'){
   specs.forEach(function(sp){
    if(sp.label.indexOf('混乱付与')===0)sp.recordSelections=1;
    if(sp.leaderOnly&&sp.label.indexOf('被ダメージ')===0
     &&sp.label.indexOf('肩代わり')>=0)sp.sameTargetsAs='混乱付与';
   });
  }else if(name==='疾風迅雷'){
   specs=specs.filter(function(sp){
    return !(sp.leaderOnly&&sp.label.indexOf('大将技：対象が既に状態中')===0);});
   specs.forEach(function(sp){
    if(sp.label.indexOf('麻痺付与')===0)sp.recordSelections=1;
   });
   specs.push({label:'麻痺付与（付与率16%）（1ターン）',kind:'debuff',
    targetSide:'enemy',count:1,chance:16,leaderOnly:1,
    sameTargetsAs:'麻痺付与',repeatOtherIfActiveState:'麻痺'});
  }else if(name==='上州の黄斑'){
   /* 大将技は疲弊付与ではなく付与確率+5%の修飾。汎用抽出の
      「疲弊5%付与」を消し、大将技文の表示だけに留める。
      本体も条件分岐で表示する（2026-12-24フルスキャン是正）:
      前ターン通常攻撃を受けた場合は攻撃者へ75%で消沈46%・3ターン、
      そうでなければ敵2名へ30%で消沈。46%は継続ダメージ率であり
      付与確率ではない。既に消沈中の対象へは疲弊を36%（大将技で
      基本確率+5%のため大将配置では41%）で1ターン付与する。
      指揮100%でも毎ターン条件判定のため開始時表示にしない。 */
   specs=specs.filter(function(sp){
    return !(sp.leaderOnly&&sp.label==='疲弊5%付与');});
   specs.forEach(function(sp){
    if(sp.label.indexOf('消沈46%付与')===0){
     sp.label='消沈46%付与（前ターン被通常攻撃時）（3ターン）';
     sp.chance=75;sp.count=1;sp.pick='attacker';
     delete sp.staticSupport;
     sp.branchGroup='joushu-shoushin';sp.branchWeight=50;
    }else if(sp.label.indexOf('消沈付与')===0){
     sp.chance=30;sp.count=2;delete sp.staticSupport;
     sp.branchGroup='joushu-shoushin';sp.branchWeight=50;
    }else if(sp.label.indexOf('疲弊36%付与')===0){
     var fatigueChance=isLeader?41:36;
     sp.label='疲弊付与（付与率'+fatigueChance+'%）（消沈中対象）（1ターン）';
     sp.chance=fatigueChance;sp.count=2;delete sp.staticSupport;
     sp.requiresTargetState='消沈';
    }
   });
   specs.push({label:'大将技：疲弊状態付与の基本確率が5%上昇',kind:'buff',
    targetSide:'own',leaderOnly:1,selfOnly:1,staticSupport:1});
  }else if(name==='伊賀忍者'){
   /* 疲弊は密報を全消費した後の対象（敵単体）への付与で、自軍全体への
      開始時効果ではない（2026-12-24フルスキャン是正）。全消費の
      到達ターンは代表ログでは後半の1回として表示する。 */
   specs.forEach(function(sp){
    if(sp.label.indexOf('疲弊付与')===0){
     sp.label='疲弊付与（密報全消費後）（1ターン）';
     sp.kind='debuff';sp.targetSide='enemy';sp.count=1;
     delete sp.excludeSelf;delete sp.pick;delete sp.staticSupport;
     sp.minTurn=3;sp.onceOnly=1;
    }
   });
  }else if(name==='天神山残照'){
   /* 混乱は5ターン目開始時に知略最高の友軍単体へ付与するもので、
      開始時から常時付いている効果ではない。味方への付与である点は
      対象側（own）で明示し、計算側が敵制御に数えないことと揃える。 */
   specs.forEach(function(sp){
    if(sp.label.indexOf('混乱付与')===0){
     sp.label='混乱付与（1ターン）（5ターン目開始時）';
     delete sp.staticSupport;delete sp.minTurn;sp.turnList=[4];
    }
   });
  }else if(name==='専横専断'){
   /* 無策は毎発動ではなく3回目ごとの発動時だけ付与する。 */
   specs.forEach(function(sp){
    if(sp.label.indexOf('無策付与')===0){
     sp.label='無策付与（3回目ごと）（1ターン）';
     sp.activationEvery=3;delete sp.chance;
    }
   });
  }else if(name==='天下御免'){
   /* 追加効果は対象で分岐する: 副将なら統率吸収、大将なら混乱、
      既に混乱中ならメイン属性吸収。3分岐を同時に確定表示しない。 */
   specs.forEach(function(sp){
    if(sp.label.indexOf('統率30吸収')===0){
     sp.label='統率30吸収（対象が副将時）（2ターン）';
     sp.pick='subs';sp.count=1;
     sp.branchGroup='tenka-gomen';sp.branchWeight=50;
    }else if(sp.label.indexOf('混乱付与')===0){
     sp.label='混乱付与（対象が大将時）（2ターン）';
     sp.pick='leader';sp.count=1;
     sp.branchGroup='tenka-gomen';sp.branchWeight=33;
    }else if(sp.label.indexOf('メイン属性30吸収')===0){
     sp.label='メイン属性30吸収（対象が混乱中時）（戦闘中）';
     sp.count=1;sp.requiresTargetState='混乱';
     sp.branchGroup='tenka-gomen';sp.branchWeight=17;
    }
   });
  }
  return applyCumulativeSpecs(name,specs,isLeader);
 }
 function supportSpecOf(name,eff,cls,isLeader){
  return effectSpecOf(name,eff,cls,isLeader).filter(function(s){
   return s.kind==='buff'&&s.targetSide==='own';});
 }
 /* EFFECT_SPEC_END */
 /* 兵種戦法は対象兵種でのみ有効で、1部隊に1つまで（実ゲーム仕様、
    2026-12-19・2026-12-20 J指摘）。不一致・重複は寄与0・効果表示なしとし、
    無効であることを明示する。 */
 var TROOP_TACTICS={'越後先手組':'騎兵','母衣武者':'騎兵','赤備え隊':'騎兵',
  '三河武士':'足軽','僧兵':'足軽','大太刀力士隊':'足軽',
  '三河弓兵隊':'弓兵','伊賀忍者':'弓兵','甲斐弓騎兵':'弓兵',
  '竜騎兵':'鉄砲','薩摩鉄砲隊':'鉄砲','鉄砲僧兵':'鉄砲'};
 /* 戦法効果文から8ターン寄与の生推定を作る。最終値は全体期待値へ配分して揃える。 */
 /* 2つ目以降の兵種戦法の位置（"slot:tac"→有効な1つ目の名前）。 */
 function dupTroopPositions(slots,heishu){
  var kept=null,out={};
  (slots||[]).forEach(function(s,i){((s&&s.tac)||[]).forEach(function(t,j){
   if(!t||!TROOP_TACTICS[t])return;
   if(heishu&&TROOP_TACTICS[t]!==heishu)return;
   if(!kept){kept=t;return;}
   out[i+':'+j]=kept;
  });});
  return out;
 }
 /* 再発動不可・クールタイム抽出（表記ゆれ全型）と期待発動回数。
    sim-battlelog.js の cooldownOf / expectedActivations と同仕様を保つ
    （tools/battlelog_cooldown_test.js で両者の一致を機械判定する）。
    寄与推定の割引にだけ使い、計算式総量には触れない。 */
 function cooldownOf(eff){
  var t=String(eff||''),m;
  m=t.match(/発動後は\s*(\d+)\s*ターン再発動不可/)
   ||t.match(/再発動不可\s*(\d+)\s*ターン/)
   ||t.match(/発動後\s*(\d+)\s*ターンは再発動不可/)
   ||t.match(/発動後\s*(\d+)\s*ターンのクールタイム/)
   ||t.match(/クールタイム\s*(\d+)\s*ターン/);
  return m?parseInt(m[1],10):0;
 }
 function expectedActivations(rate,prep,cooldown,decay,decayMax){
  var r0=(typeof rate==='number'&&rate>0)?rate:35;
  prep=prep||0;cooldown=cooldown||0;decay=decay||0;decayMax=decayMax||0;
  var memo={};
  function go(t,pending,cd,acts){
   if(t>=8)return 0;
   var key=t+'|'+pending+'|'+cd+'|'+acts;
   if(memo[key]!=null)return memo[key];
   var v;
   if(pending>0){
    v=pending===1?1+go(t+1,0,cooldown,acts+1):go(t+1,pending-1,cd,acts);
   }else if(cd>0){
    v=go(t+1,0,cd-1,acts);
   }else{
    var r=Math.max(0,Math.min(100,r0-decay*Math.min(acts,decayMax)))/100;
    var hit=prep>0?go(t+1,prep,0,acts):1+go(t+1,0,cooldown,acts+1);
    v=r*hit+(1-r)*go(t+1,0,0,acts);
   }
   memo[key]=v;return v;
  }
  return go(0,0,0,0);
 }
 /* RAW_EV_TABLE_START (generated by tools/gen_raw_ev_table.js; do not edit) */
 /* 大将技EV・EXTRA計上の軸別換算 [火力%,回復%,防御%,制御回分]。
    正本は api/_leader.js / api/_extra-tactics.js で、寄与配分
    （rawTactic）の欠落軸補完にだけ使う。総量はEVへ正規化される
    ため勝敗・残兵の分布は変えない。本願寺顕如の大将技は友軍構成
    依存の条件付き加算のため固定表では0（一切皆空）。 */
 var LEADER_RAW_EV={
  '水の如し':[150,0,0,0],'風林火山':[80,0,40,0.2],'伊達の粋':[170,0,0,0],'疾風迅雷':[90,0,30,0.3],'千成瓢箪':[0,210,0,0],
  '越後二天':[110,0,40,0.2],'表裏比興':[0,0,70,0],'相模の獅子':[0,80,40,0],'電光雷轟':[50,0,0,0.2],'地黄八幡':[60,0,0,0.4],
  '三州総大将':[0,60,0,0],'軍神':[120,0,0,0],'啄木鳥':[90,0,0,0.1],'武田之赤備':[110,0,0,0],'百万一心':[40,0,0,0.5],
  '三河魂':[0,0,160,0],'時は今':[30,0,0,0.3],'鬼若子':[110,0,0,0],'古今独歩':[50,40,0,0],'海道一':[70,0,0,0],
  'かかれ柴田':[0,30,60,0],'新生':[0,190,30,0],'越後流軍学':[40,0,40,0.2],'一切皆空':[0,0,0,0],'無刀取り':[70,0,30,0.2],
  '無想掃討':[70,0,0,0],'まろばし':[60,0,20,0],'野の虎':[110,0,0,0],'七本槍筆頭':[80,0,0,0],'公方之太刀':[0,0,60,0.2],
  '豊後の戦神':[70,0,30,0],'梟雄の計':[40,0,40,0],'上州の黄斑':[30,0,0,0.2],'鬼義重':[30,0,0,0.3],'旋乾転坤':[50,0,0,0],
  '十面埋伏':[60,0,0,0.2],'掃疑平乱':[40,0,30,0],'破陣乱舞':[90,0,0,0],'天下御免':[150,0,0,0.1],'肥前の熊':[60,0,30,0],
  '槍の又左':[90,0,0,0],'三階菅笠':[50,20,0,0],'怪力無双':[130,0,0,0],'弾嵐雨霞':[80,0,0,0.1],'破竹の勢い':[60,0,0,0],
  '信義貫徹':[50,0,30,0.1],'雨夜手拍子':[0,70,0,0],'末世の道者':[20,0,30,0],'一心一徳':[30,30,0,0],'捨て身の采配':[80,0,0,0],
  '仁者の沈勇':[90,0,0,0],'綱紀粛正':[30,0,0,0.3],'先陣鼓舞':[40,0,0,0],'落花啼鳥':[90,0,0,0],'傲岸不遜':[0,0,110,0],
  '剛毅木訥':[50,50,0,0],'樽俎折衝':[0,0,60,0],'冷徹無情':[60,0,0,0.2],'天神山残照':[60,0,30,0],'満ちゆく月':[50,0,50,0],
  '知者楽水':[0,0,120,0]
 };
 var EXTRA_RAW_EV={
  '甲山猛虎':[778,0,0,2.5],'無想掃討':[734,0,0,0],'笹の才蔵':[871,0,0,0.8],'攻めの三左':[1022,200,0,0.8],
  'かかれ柴田':[1284,0,150,0],'三州総大将':[0,445,200,0],'即断即決':[865,0,0,0.5],'戦々恐々':[930,0,0,0.2],'身命一擲':[768,275,0,0],
  '能鷹隠爪':[596,546,0,0],'武者の覚え':[1090,0,0,0.2],'疾風迅雷':[547,200,0,1],'三方挟撃':[974,0,0,0.3],'大智不智':[737,0,0,0.3],
  '時は今':[1200,0,0,0.25],'破天の轟':[628,0,0,0.2],'一切皆空':[900,225,0,0],'上州の黄斑':[300,0,0,0.5],'梅雪縦横':[300,0,0,0.5],
  '梟雄の計':[1250,0,0,0.3],'旋乾転坤':[800,0,0,0],'東国無双の麗':[750,0,0,0],'掃疑平乱':[550,0,0,0],'天下静謐':[0,1057,106,0]
 };
 /* RAW_EV_TABLE_END */
 function rawTactic(name,heishu,dupKept,isLeader,override){
  /* 複合戦法は部品ごとに寄与を推定し合算する。部品はログ行でも
     別行になるため components として保持する（EV総量は不変）。 */
  if(!override&&COMPOSITE_TACTICS[name]&&!dupKept){
   var cit=senpoMap[name]||{};
   var cout={name:name,fire:0,heal:0,ctrl:0,def:0,dot:0,aux:0,support:0,
    eff:cit.effect||'',rate:100,cls:cit.classification||'',tgFire:1,tgHeal:1,
    supportSpec:[],effectSpec:[],components:[]};
   COMPOSITE_TACTICS[name].forEach(function(c){
    var cr=rawTactic(c.name,heishu,null,isLeader,c);
    cr.parent=name;cout.components.push(cr);
    ['fire','heal','ctrl','def','dot','aux','support'].forEach(function(k){
     cout[k]+=cr[k]||0;});
    cout.tgFire=Math.max(cout.tgFire,cr.tgFire||1);
    cout.tgHeal=Math.max(cout.tgHeal,cr.tgHeal||1);
    cout.supportSpec=cout.supportSpec.concat(cr.supportSpec||[]);
    cout.effectSpec=cout.effectSpec.concat(cr.effectSpec||[]);
   });
   return cout;
  }
  var it=override||senpoMap[name]||{};
  var effFull=it.effect||((window.A_EFF||{})[name])||'';
  var cls=it.classification||it.cls||'';
  /* 大将技文は大将配置のときだけ寄与へ入れる。副将配置で大将技の
     ダメージ・回復%が混入していた（2026-12-21監査C/D、31件）。 */
  var li=effFull.indexOf('大将技：');
  var effBase=li>=0?effFull.slice(0,li):effFull;
  var eff=effBase+(isLeader&&li>=0?effFull.slice(li):'');
  /* ダメージ率・回復率（ログ配分の1回あたり水準用。EV・分布には使わない。
     戦法は全てLv10前提。理非曲直「兵刃192%」のように「ダメージ」の語が
     無い表記も拾う。被ダメージ低下・与ダメージ上昇等の割合は拾わない） */
  var dmgPct=0,healPct=0;
  /* ダメージ部品リスト化（2026-12-27）: 最大率1つだけでは笹の才蔵522%が
     上限400で欠落し、複数部品（仁者の沈勇184+154等）の後段も消えた。
     部品ごとに種別（兵刃=武勇vs統率／計略=知略vs知略）と率を持ち、
     ログ配分の基礎値を部品ごとに切り替える。分布・EV総量は不変。 */
  var dmgPartList=[];
  effBase.split('。').forEach(function(sent){
   var dm=sent.match(/(兵刃|計略)(?:ダメージ)?\s*[（(]?\s*(\d+(?:\.\d+)?)%(?!\s*(?:上昇|低下|増加|減少))/g)||[];
   dm.forEach(function(v){
    var mm=v.match(/(兵刃|計略)(?:ダメージ)?\s*[（(]?\s*(\d+(?:\.\d+)?)%/);
    var n=parseFloat(mm[2]);
    if(n>dmgPct&&n<=600)dmgPct=n;
    if(n>0&&n<=600)dmgPartList.push({kind:mm[1],pct:n});});
   if(/連動攻撃|反撃/.test(sent)){
    var rm=sent.match(/(\d+(?:\.\d+)?)%/g)||[];
    rm.forEach(function(v){var n=parseFloat(v);
     if(n>dmgPct&&n<=600)dmgPct=n;});
   }
   var hm=sent.match(/回復(?:する)?\s*[（(]?\s*(\d+(?:\.\d+)?)%/g)||[];
   hm.forEach(function(v){var n=parseFloat(v.replace(/[^0-9.]/g,''));
    if(n>healPct&&n<=400)healPct=n;});
  });
  /* 兵刃＋計略を同時に与える戦法の正本ルール（2026-12-27 J指示）。
     全261戦法のうち同時ダメージは下記7種のみ（風林火山は旗の順送りで
     同時ではない。剛の武者・南予の知将等は片側が増減効果で同時ダメージ
     ではない）。判定は1回の発動判定で両部品が同時に発生し、ダメージは
     部品ごとに分離判定する: 兵刃=武勇vs統率、計略=知略vs知略の基礎値、
     被ダメ減も種別ごとに適用、鉄壁・回避も部品ごとに判定する。
     ログは部品ごとに1行（subLabelに種別と率）、対象は targetMode に従う:
     same=同一対象へ両部品、random=部品ごとに独立抽選（同一対象可）、
     minStat=部品ごとに指定属性最小の敵、ally=保持者の計略＋武勇最高の
     味方の兵刃連動（同対象）。参照できていなかった条件は次のとおり固定:
     岐阜侍従の170%化は「武勇>対象統率かつ知略>対象知略」で判定、
     伊達の粋の大将技追加は粋消費4回で属性上昇が最大に達した次の消費
     （5ターン目）から毎ターン追加、海道一の属性変動は射撃ごとに
     統率-6%分を武勇・知略へ移し最大8回累積表示する。 */
  var MIXED_DAMAGE={
   '乱世の華':{targetMode:'same',parts:[{kind:'兵刃',pct:158},{kind:'計略',pct:158}]},
   '海道一':{targetMode:'random',parts:[{kind:'兵刃',pct:134},{kind:'計略',pct:134}],attrShift:{stat:'統率',pct:6,to:['武勇','知略'],max:8}},
   '戦々恐々':{targetMode:'same',parts:[{kind:'兵刃',pct:166},{kind:'計略',pct:166}]},
   '岐阜侍従':{targetMode:'same',parts:[{kind:'兵刃',pct:148},{kind:'計略',pct:148}],condPct:170},
   '攻其不備':{targetMode:'minStat',parts:[{kind:'兵刃',pct:168,stat:'統率'},{kind:'計略',pct:168,stat:'知略'}]},
   '啄木鳥':{targetMode:'ally',parts:[{kind:'計略',pct:156},{kind:'兵刃',pct:160,actor:'allyMaxBuyou'}]},
   '伊達の粋':{targetMode:'random',parts:[{kind:'兵刃',pct:92},{kind:'計略',pct:92}],
    leaderExtra:{afterCumMaxTurn:3,parts:[{kind:'兵刃',pct:134},{kind:'計略',pct:134}]}}
  };
  var mixed=MIXED_DAMAGE[name]||null;
  /* 配分基礎値の種別（2026-12-27）: 計略のみ38種は兵刃基礎値で配分されて
     いた。高い方依存（武勇・知略の高い方）と継続知略依存（火傷・水攻め等
     の知略依存持続）も計略式へ切り替える。風林火山は旗ターンで種別が
     変わるためログ側でターン別に判定する。 */
  var dmgKind=mixed?'mixed'
   :/高い方依存/.test(effBase)?'高い方'
   :(dmgPartList.length&&dmgPartList.every(function(pt){return pt.kind==='計略';}))?'計略'
   :(!dmgPartList.length&&/(火傷|水攻め|中毒|恐慌|潰走|消沈|疲弊|一揆)[^。]*知略依存/.test(effBase))?'計略'
   :(dmgPartList.length?'兵刃':'');
  var effSpecsAll=effectSpecOf(name,effFull,cls,isLeader);
  /* 被ダメ減・与ダメ増プール（2026-12-27）: 効果ラベルから種別限定つきで
     抽出し、ログ配分重みへ加算プール・合計90%頭打ち・相殺後判定で適用する。
     対象側・対象人数・自己限定を保持し、総量は再正規化で保存する。 */
  var poolSpec=[];
  effSpecsAll.forEach(function(sp){
   var label=String(sp.label||'');
   var pm=label.match(/^(兵刃|計略|通常攻撃|能動戦法|突撃戦法)?(与ダメージ|被ダメージ)(\d+(?:\.\d+)?)%(上昇|低下)/);
   if(!pm)return;
   poolSpec.push({kind:pm[1]||'',side:pm[2],pct:parseFloat(pm[3]),
    dir:pm[4],targetSide:sp.targetSide||'own',count:sp.count||1,
    selfOnly:sp.selfOnly?1:0,excludeSelf:sp.excludeSelf?1:0,
    minTurn:sp.minTurn||0,maxTurn:(typeof sp.maxTurn==='number'?sp.maxTurn:-1),
    turnList:sp.turnList||null,staticSupport:sp.staticSupport?1:0,cum:sp.cum||null});});
  var out={name:name,fire:0,heal:0,ctrl:0,def:0,dot:0,aux:0,support:0,eff:effFull,rate:0,cls:cls,tgFire:1,tgHeal:1,dmgPct:dmgPct,healPct:healPct,
   dmgParts:mixed?mixed.parts:(name==='風林火山'?null:(dmgPartList.length>1?dmgPartList:null)),
   dmgKind:dmgKind,poolSpec:poolSpec,
   dmgTargetMode:mixed?mixed.targetMode:null,
   dmgCondPct:mixed?(mixed.condPct||0):0,dmgAttrShift:mixed?(mixed.attrShift||null):null,
   dmgLeaderExtra:(mixed&&isLeader)?(mixed.leaderExtra||null):null,
   supportSpec:supportSpecOf(name,effFull,cls,isLeader),
   effectSpec:effSpecsAll};
  if(/^内政/.test(cls)){out.supportSpec=[];out.effectSpec=[];return out;}
  if(TROOP_TACTICS[name]&&heishu&&TROOP_TACTICS[name]!==heishu){
   out.invalid=TROOP_TACTICS[name];out.supportSpec=[];out.effectSpec=[];
   return out;
  }
  if(dupKept){
   out.dupInvalid=dupKept;out.supportSpec=[];out.effectSpec=[];
   return out;
  }
  if(!eff)return out;
  /* 公方之太刀は戦闘開始時に剣圧を付与するだけで即時ダメージは無い。
     反撃125%は敵の通常攻撃時に剣圧消費で発生するため、寄与は
     期待反撃分（約900%・対象は通常攻撃者1名）として持ち、
     ログ配分では counterOnly として義輝ブロックへ兵損行を出さない
     （2026-12-23 J指摘。従来は125%×8ターン×敵3名で膨らみ、
     1ターン目の即時ダメージとして表示されていた）。 */
  if(name==='公方之太刀'){
   out.rate=100;out.prep=0;out.cooldown=0;out.rateDecay=0;out.rateDecayMax=0;
   out.fire=900;out.ctrl=2.2;out.tgFire=1;out.counterOnly=1;
   /* 大将技（全剣圧枯渇で相手与ダメージ-10%）のEV軸分を大将配置の
      寄与差分へ入れる（生成表LEADER_RAW_EV、防御60・制御0.2） */
   if(isLeader&&LEADER_RAW_EV[name]){
    out.def+=LEADER_RAW_EV[name][2];out.ctrl+=LEADER_RAW_EV[name][3];
   }
   out.supportSpec=[];
   out.effectSpec=effSpecsAll.filter(function(sp){return sp.cum;});
   out.poolSpec=poolSpec.filter(function(ps){return ps.cum;});
   return out;
  }
  /* 指揮・条件発動で効果文に発動率表記が無い2戦法は、指揮100%＋
     内部条件確率として明示登録する（恵風和雨: 偶数80%/奇数女性20%、
     疾風迅雷: 45%/麻痺50%/大将技16%。内部確率は効果文明記、指揮100%は
     外部2源で確認、2026-12-25）。分類既定値への暗黙依存をやめ、
     ログの発動判定が既定35%へ落ちないことを固定する */
  var CONFIRMED_RATE={'恵風和雨':100,'疾風迅雷':100};
  var rateM=effBase.match(/発動率\s*(\d+(?:\.\d+)?)%/)||effBase.match(/発動確率\s*(\d+(?:\.\d+)?)%/);
  var rate=CONFIRMED_RATE[name]!=null?CONFIRMED_RATE[name]
   :rateM?parseFloat(rateM[1]):(/指揮|受動|兵種|陣形/.test(cls)?100:/突撃/.test(cls)?30:35);
  var prepM=effBase.match(/準備\s*(\d+)\s*ターン/);
  var prep=prepM?parseInt(prepM[1],10):0;
  var turns=Math.max(1,8-prep);
  var cooldown=cooldownOf(effBase);
  var decayM=effBase.match(/発動するたびに発動率が\s*(\d+(?:\.\d+)?)%減少し、最大\s*(\d+)回/);
  var rateDecay=decayM?parseFloat(decayM[1]):0;
  var rateDecayMax=decayM?parseInt(decayM[2],10):0;
  out.rate=rate;out.prep=prep;out.cooldown=cooldown;
  /* 受動・発動率100%は戦闘中常時発動（2026-12-22 J指示）。
     東国無双の麗は毎ターン通常攻撃2回のため、追加1回分を
     EXTRA層と同じ750で寄与へ入れる。豊後の戦神は戦闘中ずっと
     洞察（制御全種無効）のため、防御・支援寄与へ常時分を入れる。 */
  if(/受動/.test(cls)&&rate>=100
   &&/戦闘中ずっと連撃（1ターンに通常攻撃2回）/.test(effBase))out.fire+=750;
  if(/受動/.test(cls)&&rate>=100
   &&/戦闘中、自身に洞察を付与/.test(effBase)){out.def+=240;out.support+=160;}
  out.rateDecay=rateDecay;out.rateDecayMax=rateDecayMax;
  /* 有効窓・周期・条件発動（ターン配分と表示ラベル用） */
  /* 「5ターン目以降の発動では…」（梟雄の計の追加効果条件）は
     戦法自体の有効開始ターンではない。誤読すると代表ログで
     5ターン目より前の発動行が消え、発動×0に見える（2026-12-27 J指摘）。 */
  var fromM=effBase.match(/(\d+)ターン目(?:以降(?!の発動では)|から)/);
  if(fromM)out.fromTurn=parseInt(fromM[1],10)-1;
  var untilM=effBase.match(/(\d+)ターン目(?:終了)?まで/);
  if(untilM)out.untilTurn=parseInt(untilM[1],10)-1;
  var listM=effBase.match(/([0-9]+(?:・[0-9]+)+)ターン目/);
  if(listM)out.turnList=listM[1].split('・').map(function(n){return parseInt(n,10)-1;});
  if(/奇数ターン/.test(effBase)&&!/偶数ターン/.test(effBase))out.parity=1;
  else if(/偶数ターン/.test(effBase)&&!/奇数ターン/.test(effBase))out.parity=2;
  var perM=effBase.match(/(\d+)ターンごとに/);
  if(perM)out.periodic=parseInt(perM[1],10);
  out.conditional=/条件発動/.test(effBase);
  /* ダメージ・回復の対象指定（敵大将・能力最高・自身のみ・友軍単体） */
  if(/敵大将/.test(effBase))out.tgPick='leader';
  else{
   var pickM=effBase.match(/(武勇|知略|統率|速度)(?:が最も高い|最高|最大)の?敵/);
   if(pickM)out.tgPick=pickM[1];
  }
  /* 自回復のみの戦法は保持者本人へ割り当てる（鬼美濃「自身の弱体化
     効果を浄化し、兵力を回復する」等、2026-12-25 J指摘）。
     友軍・自軍単体も回復する戦法（戮力同心・死灰復然等）は対象外。 */
  /* 大将技のみ自回復（雨夜手拍子「自身の兵力を回復（回復率40%）」）は
     大将配置時だけ自回復判定へ入れる（2026-12-30 案A self_heal 5件）。
     effは大将時のみ大将技文を含むため、副将配置では混入しない。 */
  if(/自身を回復|自身の兵力を回復|自身の[^。]*浄化し、兵力を回復/.test(eff)
   &&!/友軍[^。]*回復|自軍[0-9〜～][^。]*回復|自軍単体を回復|自軍単体も回復/.test(eff))
   out.tgHealSelf=1;
  else if(/友軍単体を回復|友軍単体も回復/.test(eff))out.tgHealExcludeSelf=1;
  if(name==='新生')out.tgHealSelf=1;
  if(name==='草木皆兵'||name==='天下静謐')out.tgHeal=2; /* 自軍2名回復（説明文） */ /* 自身回復のみ（友軍バフと混同しない） */
  /* 寄与推定は発動回数の期待値（準備・再発動不可・逓減込み）で割引く。
     独立判定前提の p×ターン数 のままだと、再発動不可戦法（三楽犬45%で
     3.6回→本来2.58回）や準備戦法の寄与シェアが相対的に膨らむ。
     総量は全体期待値へ正規化されるため、計算式総量は不変。 */
  var expAct=expectedActivations(rate,prep,cooldown,rateDecay,rateDecayMax);
  var p=(rate/100)*(prep||cooldown||rateDecay
   ?Math.min(1,expAct/Math.max(0.01,(rate/100)*turns)):1);
  /* 発動率補助（2026-12-23フルスキャン是正）: 冒頭の「発動率N%。」は
     戦法自体の発動率であり補助ではない（誤読237件）。「発動率/確率が
     N%上昇・増加」「発動率+N%」だけを拾う。 */
  var auxM=eff.match(/発動(?:確率|率)(?:が|を)?\s*\+?(\d+(?:\.\d+)?)%\s*(?:上昇|増加)/)
   ||eff.match(/発動(?:確率|率)\s*\+(\d+(?:\.\d+)?)%/);
  if(auxM)out.aux+=parseFloat(auxM[1]);
  if(name==='一行三昧')out.aux=Math.max(out.aux,14);
  if(name==='甲斐弓騎兵')out.aux=Math.max(out.aux,8);
  out.support+=out.aux*8;
  function tgCount(spec){
   if(!spec)return 1;
   if(spec.count)return spec.count;
   if(spec.min&&spec.max)return Math.floor((spec.min+spec.max)/2);
   if(spec.self&&spec.ally)return 1+spec.ally;
   return 1;
  }
  eff.split('。').forEach(function(fullSent){
   /* 文頭の内部確率（疾風迅雷45%で…麻痺50%・回復96%等）は後続文節へも掛かる */
   var sentChance=effectChance(splitClauses(fullSent)[0]||'');
   splitClauses(fullSent).forEach(function(sent){
   if(!sent)return;
   var clauseChance=effectChance(sent);
   /* 内部条件確率の逐次反映（2026-12-23寄与精密化）: 文頭確率と
      文節確率が別々に書かれている場合は両方を乗算する（疾風迅雷
      45%→麻痺50%等）。従来は文節確率だけが効き過大だった。 */
   var chanceF=1;
   if(sentChance&&sentChance<100)chanceF*=sentChance/100;
   if(clauseChance&&clauseChance<100&&clauseChance!==sentChance)
    chanceF*=clauseChance/100;
   if(chanceF>1)chanceF=1;
   /* 条件分岐（既に麻痺中なら／最低の場合／50%以下なら／それ以外は等）は
      成立率を保守的に半分で見る。両分岐を全量計上すると代替効果が
      二重になる（陣前無我・機に乗ず等）。対象の配置で分岐する場合は
      大将1/3・副将2/3（天下御免）、N回目ごとは1/N（専横専断の
      3回目ごと無策）、密報全消費後は8ターンで1回分（伊賀忍者の
      疲弊）として成立率へ入れる（2026-12-24フルスキャン是正）。 */
   var branchF=1;
   if(/大将なら/.test(sent))branchF=1/3;
   else if(/副将なら/.test(sent))branchF=2/3;
   else if(/全消費後/.test(sent))branchF=1/6;
   else if(/既に[^、]*中なら|中なら|中の場合|場合、|場合は|なければ|それ以外は|以下なら|以上なら|以下で|自軍向きなら|敵軍向きなら|弱体化中なら/.test(sent))
    branchF=0.5;
   var everyM=sent.match(/(\d+)回目ごと/);
   if(everyM)branchF/=parseInt(everyM[1],10);
   chanceF*=branchF;
   /* 代替効果（計略◯%か回復◯%のいずれか）は各分岐を半分で按分する */
   var altF=(/いずれか/.test(fullSent)
    ||/(?:計略|兵刃)[^。]*%[^。]*か[^。]*回復/.test(fullSent)
    ||/連撃または乱舞/.test(sent))?0.5:1;
   var tgFireC=Math.max(tgCount(enemyTargetOf(sent)),tgCount(enemyTargetOf(fullSent)));
   var tgHealC=Math.max(tgCount(allyTargetOf(sent)),tgCount(allyTargetOf(fullSent)));
   var tg=Math.max(tgFireC,tgHealC);
   var durM=sent.match(/(\d+)\s*ターンの間/)||sent.match(/(\d+)\s*ターン目まで/);
   var dur=durM?Math.min(8,parseInt(durM[1],10)):1;var span=durM?Math.min(turns,dur):turns;
   /* 開始ターン制限も寄与へ反映する。受動100%でも神妙剣・全力戦闘の
      連撃は5ターン目以降だけであり、8ターン分へ膨らませない。 */
   var fromClause=(sent+' '+fullSent).match(/(\d+)\s*ターン目以降/);
   if(fromClause)span=Math.min(span,Math.max(0,8-(parseInt(fromClause[1],10)-1)));
   var untilClause=(sent+' '+fullSent).match(/(\d+)\s*ターン目(?:終了)?まで/);
   if(untilClause)span=Math.min(span,parseInt(untilClause[1],10));
   var pcts=[];var pctRe=/(\d+(?:\.\d+)?)%/g;var pctM;
   while((pctM=pctRe.exec(sent))!==null){
    var after=sent.slice(pctM.index+pctM[0].length,pctM.index+pctM[0].length+8);
    var before=sent.slice(Math.max(0,pctM.index-8),pctM.index);
    if(/^の確率/.test(after)||/確率で$/.test(before)||/被ダメージ時$/.test(before))continue;
    /* 内部確率そのもの（44%で強化・70%で兵刃等）は効果量ではない */
    if(/^で/.test(after)&&!/(?:兵刃|計略|ダメージ|回復)$/.test(before))continue;
    if(/^（[^）]*依存）で/.test(sent.slice(pctM.index+pctM[0].length)))continue;
    /* 閾値・自己損失・元のN%は火力/回復ではない（新生70%下回る・僧兵兵力損失） */
    if(/^(を下回|以下|以上|未満|に低下)/.test(after))continue;
    if(/兵力損失$/.test(before)||/元の$/.test(before))continue;
    /* 発動率そのものの%だけ除く。回復100%（休養）や計略100%
       （百万一心）のように発動率と同値の効果量は除かない。 */
    if(/発動(?:率|確率)\s*$/.test(sent.slice(Math.max(0,pctM.index-6),pctM.index)))continue;
    pcts.push({v:parseFloat(pctM[1]),at:pctM.index});
   }
   var isDot=/中毒|火傷|水攻め|恐慌|消沈|潰走|一揆状態|継続ダメージ/.test(sent)&&!/兵力損失/.test(sent);
   /* 敵回復（騙し討ち）は自軍回復ではない。離反・心攻の転換は
      後段の名前別換算で計上するためここでは回復文にしない。
      回復効果の低下（荷駄崩し）は敵への弱体であり自軍回復ではない
      （2026-12-24フルスキャン是正、raw.healへの誤帰属）。 */
   var isHeal=(/回復|救援|治療/.test(sent)&&!/回復不可|回復量の\d+%を蓄積|回復時|回復するたび|被回復|回復効果[^、]*(低下|減少)/.test(sent)
    &&!/敵(?:軍)?(?:単体|複数|全体|2名|3名)?(?:（[^）]*）)?を回復/.test(sent));
   /* 条件文の制御語（雷神斬り「威圧状態でない場合」・既に麻痺中なら等）は
      付与ではないため除いて判定する。百万一心の能動阻止も制御に含める。 */
   var ctrlSent=sent.replace(/(麻痺|混乱|無策|封撃|威圧|疲弊|挑発|牽制)(状態でない場合|状態を付与された|状態|中なら|中の場合|中|対象)/g,'')
    .replace(/既に[^、]*?(麻痺|混乱|無策|封撃|威圧|疲弊)/g,'')
    .replace(/(挑発|牽制)・(挑発|牽制)のいずれかを持つ場合/g,'');
   if(isLeader&&/大将技：[^。]*混乱状態にならない/.test(eff))
    ctrlSent=ctrlSent.replace(/混乱/g,'');
   /* 味方への制御付与（天神山残照の友軍混乱）は敵制御の寄与ではない。
      計算側が敵制御に数えないことと揃える。 */
   var isCtrl=(/麻痺|混乱|無策|封撃|威圧|挑発|牽制|疲弊|萎縮|回復不可|破壊|撹乱|乱兵|封印|沈黙/.test(ctrlSent)
    ||/発動を阻止|能動阻止/.test(sent))
    &&!/耐性|挑発なし|混乱状態にならない/.test(sent)
    &&!/友軍[^、]*(麻痺|混乱|無策|封撃|威圧|疲弊)/.test(sent);
   var isDef=/被ダメージ.{0,16}(低下|減少|-)|被ダメ.{0,4}-|鉄壁|回避/.test(sent);
   var isBuff=/与ダメージ.{0,6}(上昇|増加|\+)|与ダメ.{0,4}\+|会心|奇策/.test(sent);
   var isDmg=(/(?:兵刃|計略)(?:ダメージ)?\s*\d|ダメージ\s*\d|ダメージ率\s*\d/.test(sent)
    ||(isDot&&/付与|毎ターン|敵/.test(sent)&&!/耐性|浄化|解除|免疫/.test(sent))
    ||/敵[^、]{0,12}\d+(?:\.\d+)?%（[^）]*依存）/.test(sent)
    /* 「対象へ武勇・知略の高い方に応じた156%を与える」（捨て身の采配）の
       ように兵刃/計略の語が無く対象だけが書かれたダメージも拾う */
    ||(/(?:敵|対象)/.test(sent)&&/\d+(?:\.\d+)?%[^、]{0,8}(与える|追加|発生)/.test(sent)))
    &&!/兵力損失/.test(sent);
   var renM=sent.match(/連撃\s*(\d+(?:\.\d+)?)%/);
   if(renM)out.support+=p*span*chanceF*altF*parseFloat(renM[1])*tg;
   var ranM=sent.match(/乱舞\s*(\d+(?:\.\d+)?)%/);
   if(ranM)out.support+=p*span*chanceF*altF*parseFloat(ranM[1])*tg;
   /* 支援寄与への換算（2026-12-23フルスキャン是正）: 能力増減・連撃・
      乱舞・反撃・解除・必中・援護・準備スキップ等も支援として数え、
      支援系19件がゼロ寄与にならないようにする。 */
   var isSupport=/与ダメージ.{0,14}(上昇|増加|\+)|与ダメ.{0,4}\+|次の\d+回ダメージ\s*\+|会心|奇策|洞察|浄化|耐性|先攻|肩代|強化(?:効果)?\d+[個つ]解除|連撃|乱舞|反撃|必中|援護|準備を1ターンスキップ|被回復[^、]*(上昇|増加)|離反|心攻/.test(sent)
    ||/(武勇|知略|統率|速度|全属性|メイン属性)[^、]{0,14}(上昇|増加)/.test(sent)
    ||/(武勇|知略|統率|速度)(・(武勇|知略|統率|速度))?\+\d+/.test(sent);
   var isDebuff=/与ダメージ.{0,14}(低下|減少|-)|与ダメ.{0,4}-|(武勇|知略|統率|速度|全属性)[^、]{0,14}(低下|減少)|高い方を\d+低下|被回復[^、]*(低下|減少)|回復効果[^、]*(低下|減少)|破壊|消沈|疲弊|傭兵|被ダメージ.{0,14}(上昇|\+)/.test(sent);
   if(isSupport||isDebuff){
    var sv=pcts.map(function(o){return o.v;}).filter(function(v){return v<=80;})[0];
    out.support+=p*span*chanceF*(sv||25)*tg*0.6;
    /* バフ/デバフ持続をターン配分へ逐次反映するための保持 */
    out.buffDur=Math.max(out.buffDur||0,dur);
   }
   if(isDmg)out.tgFire=Math.max(out.tgFire,tgFireC);
   if(isHeal)out.tgHeal=Math.max(out.tgHeal,tgHealC);
   pcts.forEach(function(o){
    var v=o.v;
    /* %の直前の語で帰属を決める。「計略142%か回復130%」（能鷹隠爪）や
       鉄壁文内の計略178%（相模の獅子）を回復・防御へ誤帰属させない。 */
    var pre=sent.slice(Math.max(0,o.at-14),o.at);
    var pctHeal=/回復(?:率)?\s*$|回復（\s*$|休養\s*$|救援\s*$/.test(pre)
     ||(/回復/.test(pre)&&!/兵刃|計略/.test(pre));
    var pctDmg=/(?:兵刃|計略)(?:ダメージ)?\s*$|ダメージ（\s*$|各\s*$/.test(pre);
    /* 与ダメージ+15%等のバフ%は直接ダメージではない。火力寄与へ
       入れると指揮・受動の開始前適用行に兵損が付き、発動タイミングが
       食い違う（公方之太刀と同種、2026-12-23点検）。支援寄与は
       文単位で計上済みのため、ここでは火力へ入れない。 */
    var afterPct=sent.slice(o.at+String(v).length+1,o.at+String(v).length+9);
    /* 純バフ%（与/被ダメージ増減・会心/奇策/連撃/乱舞/反撃/離反/心攻の
       獲得・被回復上昇・発動率増減）は直接ダメージ/回復ではない。
       支援寄与は文単位で計上済みのため火力・回復へ入れない
       （静的戦法のバフ%火力化18件の是正）。被ダメージ低下だけ防御へ。 */
    var pctBuff=/(?:与ダメージ|与ダメ|通常攻撃ダメージ|ダメージ率|被ダメージ|被ダメ|発動率|発動確率|被回復)/.test(pre)
     ||/(?:会心|奇策|連撃|乱舞|反撃|離反|心攻)\s*$/.test(pre)
     ||/(?:武勇|知略|統率|速度)[^%]{0,6}(?:上昇|増加)$/.test(pre)
     ||(/^(上昇|増加|低下|減少)/.test(afterPct)&&!pctDmg&&!pctHeal);
    if(pctBuff&&(!pctDmg||/^(上昇|増加|低下|減少)/.test(afterPct))){
     if(/被ダメージ|被ダメ/.test(pre)&&(/低下|減少|-/.test(afterPct)||/-$/.test(pre)))
      out.def+=p*chanceF*Math.min(8,dur*2)*v*tg;
     return;
    }
    if(pctHeal&&isHeal){out.heal+=p*span*chanceF*altF*v*tgHealC;return;}
    if(pctDmg&&isDmg){
     /* 条件達成後の1回分（七十二の計「7回与えた後」等）は8ターン分にしない */
     var condSpan=/回与えた後|回発動した後|達成後/.test(fullSent)?Math.min(span,1):span;
     if(isDot){out.dot+=p*condSpan*chanceF*altF*v*tgFireC*Math.max(1,dur/2);}
     out.fire+=p*condSpan*chanceF*altF*v*tgFireC*(isDot?Math.max(1,dur/2):1);return;
    }
    if(isDot&&isDmg&&!isHeal){out.dot+=p*span*chanceF*altF*v*tgFireC*Math.max(1,dur/2);out.fire+=p*span*chanceF*altF*v*tgFireC*Math.max(1,dur/2);}
    else if(isHeal&&!isDmg){out.heal+=p*span*chanceF*altF*v*tgHealC;}
    else if(isDef&&!isDmg){out.def+=p*chanceF*Math.min(8,dur*2)*v*tg;}
    else if(isDmg){out.fire+=p*span*chanceF*altF*v*tgFireC;}
    else if(isHeal){out.heal+=p*span*chanceF*altF*v*tgHealC;}
    else if(isDef){out.def+=p*chanceF*Math.min(8,dur*2)*v*tg;}
   });
   if(isCtrl){
    /* 制御寄与の精密化: 内部確率・条件分岐は chanceF に集約済み。
       対象数は2名で頭打ち、持続は上限付きの上乗せ、繰り返し付与は
       6ターン相当で頭打ちにして、挑発・牽制の全体付与が制御軸を
       独占しないようにする（配分のみ、EV総量は不変）。 */
    var spanCtrl=Math.min(turns,6);
    if(untilClause)spanCtrl=Math.min(spanCtrl,parseInt(untilClause[1],10));
    var durF=1+Math.min(0.3,0.15*Math.max(0,dur-1));
    out.ctrl+=p*spanCtrl*Math.min(tgFireC,2)*chanceF*0.6*durF;
   }
   if(isHeal&&!pcts.length&&!/対象|確率/.test(sent))out.heal+=p*span*chanceF*60*tgHealC;
   if(isDef&&!pcts.length)out.def+=p*chanceF*120*tg;
  });});
  /* 回復転換・反撃火力の換算（2026-12-23フルスキャン是正）。
     離反・心攻は与ダメージ比例の回復、一切皆空は与ダメージの25%転換、
     同気連枝は被弾ダメージの28%回復。反撃は被通常攻撃頻度を保守的に
     見て期待値へ換算する。いずれも寄与配分のみで総量は正規化される。 */
  if(name==='信義貫徹')out.heal+=out.fire*0.15+(isLeader?60:0);
  if(name==='尼御台')out.heal+=(24+24)*4*0.6;
  if(name==='末世の道者')out.heal+=14*8*0.6;
  if(name==='一切皆空')out.heal+=out.fire*0.25;
  if(name==='同気連枝')out.heal+=28*8*0.5*0.8*1.5;
  if(name==='大太刀力士隊')out.fire+=100*0.3*8*1.5;
  if(name==='腹中鱗甲')out.fire+=(isLeader?52:62)*8*0.5;
  if(name==='薫兜赴義')out.fire+=0.7*(0.5*100+0.5*50)*8;
  /* 僧兵の自己損失: 継続弱体中は毎ターン60%（火傷中240%）の兵力損失。
     相手の継続付与に依存するため、防御寄与は総量のまま自己損失の
     目安を別に持ち、表示で明示する（EV総量・分布は変えない）。 */
  if(name==='僧兵')out.selfLoss=60;
  /* raw寄与全ゼロ2件の換算（2026-12-24フルスキャン是正）。
     捨て身の采配の156%は被ダメージ+24%と同じ敵2名が対象
     （計算側の対象数表[2,1]と一致）ため2名分にする。
     薩摩鉄砲隊は通常攻撃の計略化・基本ダメージ率+40%（1ターン
     クールタイム）で、計算側の通常攻撃補正（api/_normal.js）の
     代表値である火力+260%相当を寄与へ入れる。島津貴久装備時の
     60%上昇は装備者依存のため固定換算には入れない。 */
  if(name==='捨て身の采配')out.fire*=2;
  if(name==='薩摩鉄砲隊'){out.fire+=260;out.support+=160;out.tgFire=3;}
  /* EXTRA計上軸の欠落補完: 計算側EXTRA層で計上される軸が寄与推定で
     ゼロの戦法は、生成表EXTRA_RAW_EVの計上値をその軸へ入れる
     （一切皆空・上州の黄斑・大智不智・掃疑平乱の火力、破天の轟等の
     制御、かかれ柴田・三州総大将の防御）。既に推定がある軸は
     推定値を優先し、二重計上しない。継続ダメージ戦法はdotも立て、
     代表ログの兵損行とターン配分へ反映する。 */
  var extraEv=EXTRA_RAW_EV[name];
  if(extraEv){
   if(extraEv[0]>0&&out.fire<=0)out.fire=extraEv[0];
   if(extraEv[1]>0&&out.heal<=0)out.heal=extraEv[1];
   if(extraEv[2]>0&&out.def<=0)out.def=extraEv[2];
   if(extraEv[3]>0&&out.ctrl<=0)out.ctrl=extraEv[3];
   if((name==='一切皆空'||name==='上州の黄斑'||name==='大智不智')
    &&out.dot<=0)out.dot=out.fire;
  }
  if(out.fire>0&&out.tgFire<=1){
   var wholeTg=tgCount(enemyTargetOf(effBase));
   if(wholeTg>1&&!/敵(?:軍)?単体|敵単体/.test(effBase))out.tgFire=wholeTg;
  }
  /* 大将技EVの寄与差分補完（2026-12-24フルスキャン是正57件＋伝授
     知者楽水）: 大将技文の汎用抽出だけでは大将/副将の寄与差分が
     ほぼ全軸ゼロで、大将技分が武将別配分・ターンログの兵損配分へ
     反映されなかった。生成表LEADER_RAW_EV（正本api/_leader.js）の
     軸別EVを下限として差分へ入れる。既に抽出で差分が出ている軸
     （新生の回復等）は抽出値を優先し二重計上しない。総量はEVへ
     正規化されるため勝敗・残兵の分布は変えない。 */
  if(isLeader&&LEADER_RAW_EV[name]){
   var subRaw=rawTactic(name,heishu,dupKept,false,override);
   var leaderEv=LEADER_RAW_EV[name];
   /* EVが0の軸は触らない（梟雄の計は大将時に自身の混乱が消えるため
      制御差分がマイナスになるのが正しい） */
   if(leaderEv[0]>0&&out.fire-subRaw.fire<leaderEv[0])
    out.fire=subRaw.fire+leaderEv[0];
   if(leaderEv[1]>0&&out.heal-subRaw.heal<leaderEv[1])
    out.heal=subRaw.heal+leaderEv[1];
   if(leaderEv[2]>0&&out.def-subRaw.def<leaderEv[2])
    out.def=subRaw.def+leaderEv[2];
   if(leaderEv[3]>0&&out.ctrl-subRaw.ctrl<leaderEv[3])
    out.ctrl=subRaw.ctrl+leaderEv[3];
  }
  return out;
 }
 function allocate(raws,total){
  var sum=raws.reduce(function(a,b){return a+b;},0);
  if(!total)return raws.map(function(){return 0;});
  if(sum<=0)return raws.map(function(){return total/Math.max(1,raws.length);});
  return raws.map(function(r){return total*r/sum;});
 }
  /* ターン推移: 戦法寄与を準備ターン以降へ配分した累積期待値の推定。
     継続ダメージ分は後半ほど重くする。合計は全体期待値へそろえる。 */
  function turnProfile(slotsData,totalFire,totalHeal){
   var fire=new Array(8).fill(0),heal=new Array(8).fill(0);
   slotsData.forEach(function(d){
    var base=d.baseFire||0;
    for(var t=0;t<8;t++)fire[t]+=base/8;
    (d.tacs||[]).forEach(function(r){
     var prep=Math.min(7,r.prep||0);
     var w=[],sum=0;
     for(var t2=0;t2<8;t2++){
      var v=t2<prep?0:1+(r.dot>0?(t2-prep)*0.35:0);
      /* バフ/デバフの逐次反映: 能動付与は発動ターン半分→次ターン全量、
         持続が短いほど前半へ寄せる。合計は正規化で保存する。 */
      if(v>0&&(r.support||0)>0&&(r.rate||100)<100){
       if(t2===prep)v*=0.6;
       var bd=r.buffDur||2;
       v*=1+0.25*Math.exp(-(t2-prep)/Math.max(1,bd));
      }
      if(v>0&&(r.cooldown||0)>0)v*=1+0.1*((t2-prep)%((r.cooldown||0)+1)===0?1:0);
      if(typeof r.fromTurn==='number'&&t2<r.fromTurn)v=0;
      if(typeof r.untilTurn==='number'&&t2>r.untilTurn)v=0;
      if(r.turnList&&r.turnList.indexOf(t2)<0)v=0;
      if(r.parity===1&&t2%2!==0)v=0;
      if(r.parity===2&&t2%2!==1)v=0;
      if(r.periodic&&t2%r.periodic!==0)v=0;
      w.push(v);sum+=v;
     }
     if(!sum)return;
     for(var t3=0;t3<8;t3++){
      fire[t3]+=r.fire*w[t3]/sum;
      heal[t3]+=r.heal*w[t3]/sum;
     }
    });
   });
   function cum(arr,total){
    var s=arr.reduce(function(a,b){return a+b;},0),acc=0;
    return arr.map(function(v){acc+=v;return s>0?total*acc/s:0;});
   }
   return {fire:cum(fire,totalFire||0),heal:cum(heal,totalHeal||0)};
  }
  function enemyTurnData(){
   var es=window.__simEnemyState;
   if(!es||!Array.isArray(es.slots))return null;
   var byName=window.__simByName||{};
   var dup=dupTroopPositions(es.slots,es.heishu);
   var data=es.slots.map(function(s,i){
    var b=byName[s&&s.name];if(!b)return null;
    var tacs=[rawTactic(b.koyu,es.heishu,null,i===0)];
    (s.tac||[]).forEach(function(t,j){if(t){var r=rawTactic(t,es.heishu,dup[i+':'+j],i===0);r.fire*=0.92;r.heal*=0.92;tacs.push(r);}});
    return {baseFire:620+(b.stats['武勇']||0)*0.9,tacs:expandTacs(tacs)};
   }).filter(Boolean);
   return data.length===3?data:null;
  }
  function turnGraphHtml(own,enemy){
   var W=340,H=150,L=34,R=8,T=10,B=22;
   var maxV=Math.max.apply(null,own.fire.concat(own.heal,enemy?enemy.fire:[]).concat([1]));
   function pts(arr){
    return arr.map(function(v,i){
     var x=L+(W-L-R)*i/7,y=T+(H-T-B)*(1-v/maxV);
     return x.toFixed(1)+','+y.toFixed(1);
    }).join(' ');
   }
   var grid='';
   for(var i=0;i<8;i++){
    var x=L+(W-L-R)*i/7;
    grid+='<line x1="'+x.toFixed(1)+'" y1="'+T+'" x2="'+x.toFixed(1)+'" y2="'+(H-B)+'" stroke="rgba(212,175,55,.18)"/>'
      +'<text x="'+x.toFixed(1)+'" y="'+(H-6)+'" fill="#b8a77f" font-size="10" text-anchor="middle">'+(i+1)+'T</text>';
   }
   return '<details class="pw-turns"><summary>ターン推移（累積期待値の推定）</summary>'
    +'<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="ターンごとの累積期待値" style="width:100%;max-width:560px;height:auto;display:block">'
    +grid
    +'<polyline fill="none" stroke="#d4af37" stroke-width="2.5" points="'+pts(own.fire)+'"/>'
    +'<polyline fill="none" stroke="#4ade80" stroke-width="2" points="'+pts(own.heal)+'"/>'
    +(enemy?'<polyline fill="none" stroke="#7dd3fc" stroke-width="2" stroke-dasharray="5 4" points="'+pts(enemy.fire)+'"/>':'')
    +'</svg><div class="pw-legend"><span><i style="background:#d4af37"></i>自軍火力 累積'+fmt(own.fire[7])+'%</span>'
    +'<span><i style="background:#4ade80"></i>自軍回復 累積'+fmt(own.heal[7])+'%</span>'
    +(enemy?'<span><i style="background:#7dd3fc"></i>敵火力 累積'+fmt(enemy.fire[7])+'%</span>':'')
    +'</div></details>';
  }
  function dmgBars(p,maxFire,maxHeal){
   function bar(label,val,max){
    var w=max>0?Math.max(0,Math.min(100,100*val/max)):0;
    return '<div class="pw-bar-row"><span>'+label+'</span>'
      +'<div class="pw-bar"><div style="width:'+w.toFixed(1)+'%"></div></div>'
      +'<b>'+fmt(val)+'%</b></div>';
   }
   return '<div class="pw-bars">'+bar('与ダメ',p.v.fire,maxFire)+bar('回復',p.v.heal,maxHeal)+'</div>';
  }
 /* 複合戦法の部品行への展開（ログ・ターン推移用）。親の寄与は
    部品合計と一致し、展開しても総量は変わらない。 */
 function expandTacs(tacs){
  var out=[];
  (tacs||[]).forEach(function(t){
   if(t.components&&t.components.length){
    var scale=t.kind&&t.kind!=='固有'?0.92:1;
    t.components.forEach(function(c){
     var cp={};Object.keys(c).forEach(function(k){cp[k]=c[k];});
     cp.kind=t.kind;cp.parent=t.name;
     ['fire','heal','ctrl','def','dot','support'].forEach(function(k){
      cp[k]=(c[k]||0)*scale;});
     out.push(cp);
    });
   }else out.push(t);
  });
  return out;
 }
 /* 特性系の制御無効（ログ表示用）。分布側の制御量は変えず、
    代表ログの付与行だけを特性の確率・回数・期間で無効化する。
    先駆け=柿崎景家凸1・3ターン目まで40%最大2回、
    傾奇者=前田慶次メイン12%、上下一心=北条氏康凸1・1ターン目
    自軍2〜3名30%各最大1回（部隊全体へ付ける）。 */
 function ctrlResistOf(name,totsu){
  if(name==='柿崎景家'&&(totsu||0)>=1)
   return {trait:'先駆け',chance:40,maxTurn:2,maxCount:2,scope:'self'};
  if(name==='前田慶次')
   return {trait:'傾奇者',chance:12,maxTurn:7,maxCount:99,scope:'self'};
  if(name==='北条氏康'&&(totsu||0)>=1)
   return {trait:'上下一心',chance:30,maxTurn:0,maxCount:1,scope:'team'};
  return null;
 }

 /* 累積型特性（主対象6+境界4）は特性行としてログへ出す。
    解放済み特性だけを対象とし、寄与・分布には触れない。 */
 function cumTraitsOf(b,totsu,isLeader){
  if(!b||typeof window.__simUnlockedTraits!=='function')return [];
  return (window.__simUnlockedTraits(b,totsu||0)||[])
   .filter(function(tn){return globalRules.cumulativeStat[tn];})
   .map(function(tn){return {name:tn,specs:applyCumulativeSpecs(tn,[],!!isLeader)};});
 }
 var panelSeq=0;
 function renderPanel(){
  /* 再計算中は旧結果×新編成を混ぜない（代表ログの戦法取り違え防止） */
  if(window.__simEvalStatus==='loading'||window.__simEvalStatus==='error'){panel.style.display='none';return;}
  var seq=++panelSeq;
  var out=window.__simLastResult||window.lastResult;
  var enemyStateAtStart=window.__simEnemyState;
  if(!out||!out.ev||typeof window.__simGetState!=='function'){panel.style.display='none';return;}
  var st=window.__simGetState();
  var slots=(st.slots||[]).map(function(s,i){return {s:s,i:i,b:(window.__simByName||{})[s&&s.name]};}).filter(function(x){return x.b;});
  if(!slots.length){panel.style.display='none';return;}
  load().then(function(){
   if(seq!==panelSeq)return;
   if(window.__simEvalStatus==='loading'||window.__simEvalStatus==='error')return;
   var ev=out.ev;
   var dupOwn=dupTroopPositions(st.slots,st.heishu);
   var per=slots.map(function(x){
    var s=x.s,b=x.b;
    var tacs=[{kind:'固有',name:b.koyu}];
    (s.tac||[]).forEach(function(t,j){if(t)tacs.push({kind:'戦法'+(j+1),name:t,dup:dupOwn[x.i+':'+j]});});
    var raws=tacs.map(function(t){var r=rawTactic(t.name,st.heishu,t.dup,x.i===0);r.kind=t.kind;
     if(t.kind!=='固有'){r.fire*=0.92;r.heal*=0.92;r.ctrl*=0.92;r.def*=0.92;r.dot*=0.92;r.support*=0.92;}
     return r;});
    var traitCount=(typeof window.__simUnlockedTraits==='function')?window.__simUnlockedTraits(b,s.totsu||0).length:0;
    var baseFire=620+(statsWithAlloc(b)['武勇']||0)*0.9; /* 通常攻撃分（推奨振り込み） */
    var agg={fire:baseFire,heal:0,ctrl:0,def:(b.stats['統率']||0)*0.55,dot:0,aux:0,support:0};
    raws.forEach(function(r){agg.fire+=r.fire;agg.heal+=r.heal;agg.ctrl+=r.ctrl;agg.def+=r.def;agg.dot+=r.dot;agg.aux+=r.aux;agg.support+=r.support;});
    agg.fire*=1+(s.totsu||0)*0.03;agg.heal*=1+(s.totsu||0)*0.03;agg.support*=1+(s.totsu||0)*0.03;
    return {x:x,tacs:raws,agg:agg,traitCount:traitCount,baseFire:baseFire,
     speed:(statsWithAlloc(b)['速度']||0),stats:statsWithAlloc(b)};
   });
   var fireA=allocate(per.map(function(p){return p.agg.fire;}),ev.fire||0);
   var healA=allocate(per.map(function(p){return p.agg.heal;}),ev.healEff||ev.heal||0);
   var ctrlRawTotal=per.reduce(function(a,p){return a+p.agg.ctrl;},0);
   /* 制御EVが0でも混乱等の寄与推定がある編成（真田昌幸等）は、
      制御軸未計上として推定分を表示する。EV総量・分布は変えない。 */
   var ctrlDisplayTotal=(ev.ctrl||0)>0?(ev.ctrl||0):ctrlRawTotal;
   var ctrlA=allocate(per.map(function(p){return p.agg.ctrl;}),ctrlDisplayTotal);
   var defA=allocate(per.map(function(p){return p.agg.def;}),ev.def||0);
   /* T継続ダメージはサーバー内訳があれば戦法名で割り当てる */
   var dotTotal=(out.dot&&out.dot.total)||0;
   var dotA=allocate(per.map(function(p){return p.agg.dot;}),dotTotal);
   if(out.dot&&out.dot.components){
    dotA=per.map(function(){return 0;});
    out.dot.components.forEach(function(c){
     var idx=per.findIndex(function(p){return p.tacs.some(function(t){return t.name===c.tactic;});});
     if(idx>=0)dotA[idx]+=c.value;
    });
   }
   var order=per.map(function(p,i){return i;}).sort(function(a,b){return per[b].speed-per[a].speed;});
   var rank={};order.forEach(function(idx,r){rank[idx]=r+1;});
   var totals={fire:ev.fire||0,heal:ev.healEff||ev.heal||0,ctrl:ev.ctrl||0,def:ev.def||0,dot:dotTotal||0};
   per.forEach(function(p,i){
    p.v={fire:fireA[i],heal:healA[i],ctrl:ctrlA[i],def:defA[i],dot:dotA[i],aux:p.agg.aux,support:p.agg.support};
    p.contrib=p.v.fire+p.v.heal+p.v.support+p.v.ctrl*420+p.v.def;
    p.share={fire:totals.fire?p.v.fire/totals.fire:0,heal:totals.heal?p.v.heal/totals.heal:0,
     ctrl:totals.ctrl?p.v.ctrl/totals.ctrl:0,def:totals.def?p.v.def/totals.def:0,dot:totals.dot?p.v.dot/totals.dot:0};
    /* 役回りは武将固有（固有戦法・大将技・実運用）を優先し、未登録（★4等）のみ編成内シェアで判定する。
       回復量が多いだけでは回復にしない（例: 元親は支援、国親は計略）。分類は兵刃・計略・耐久・支援・制御・回復の6分類（主役・副役）。 */
    var norm={fire:p.v.fire/1100,heal:p.v.heal/600,ctrl:p.v.ctrl/1.1,def:p.v.def/320,dot:p.v.dot/500};
    var intrinsic=INTRINSIC_ROLE[p.x.s.name];
    if(intrinsic){p.role=intrinsic[0];p.roleKey=intrinsic[1];}
    else{
     var cats=[[(p.x.b.stats['知略']||0)>(p.x.b.stats['武勇']||0)?'計略':'兵刃','fire'],['回復','heal'],['制御','ctrl'],['耐久','def'],['計略','dot']]
      .map(function(c){return [c[0],c[1],p.share[c[1]]*0.6+Math.min(1.5,norm[c[1]])*0.4];});
     cats.sort(function(a,b){return b[2]-a[2];});
     p.role=(p.share[cats[0][1]]>=0.18||norm[cats[0][1]]>=0.8)?cats[0][0]:'支援';
     p.roleKey=(p.share[cats[0][1]]>=0.18||norm[cats[0][1]]>=0.8)?cats[0][1]:'aux';
    }
    /* 役割充足: 絶対量か編成内シェアのどちらかで要因と言える水準 */
    p.roleFulfilled=
     (p.roleKey==='heal'&&(p.v.heal>=600||p.share.heal>=0.35))||
     (p.roleKey==='fire'&&(p.v.fire>=1100||p.share.fire>=0.35))||
     (p.roleKey==='ctrl'&&(p.v.ctrl>=1.1||p.share.ctrl>=0.35))||
     (p.roleKey==='def'&&(p.v.def>=320||p.share.def>=0.35))||
     (p.roleKey==='dot'&&(p.v.dot>=500||p.share.dot>=0.35))||
     (p.roleKey==='aux'&&(p.v.aux>=8||p.v.support>=200||p.share.fire>=0.18));
    p.healTacs=p.tacs.filter(function(t){return t.heal>10;});
    p.healStable=p.healTacs.length>=2||p.healTacs.some(function(t){return t.rate>=100;});
   });
   var avg=per.reduce(function(a,p){return a+p.contrib;},0)/per.length;
   var minIdx=0;per.forEach(function(p,i){if(p.contrib<per[minIdx].contrib)minIdx=i;});
   var roleNames=['大将','副将','副将'];
   var inFormation={};slots.forEach(function(x){inFormation[x.s.name]=1;});
   function pwStack(p,per){
    var tot=per.reduce(function(a,q){return a+q.contrib;},0)||1;
    var share=Math.round(100*p.contrib/tot);
    var parts=[['fire',p.v.fire,'#ff9d7a','火力'],['heal',p.v.heal,'#4ade80','回復'],['support',p.v.support,'#fbbf24','支援'],['ctrl',p.v.ctrl*400,'#c4b5fd','制御'],['def',p.v.def,'#7dd3fc','防御']].filter(function(x){return x[1]>0;});
    var sum=parts.reduce(function(a,x){return a+x[1];},0)||1;
    var raw=parts.map(function(x){return 100*x[1]/sum;});
    var segs=parts.map(function(x,i){var w=raw[i].toFixed(1);return '<div style="width:'+w+'%;background:'+x[2]+'" title="'+x[3]+' '+Math.round(raw[i])+'%">'+(raw[i]>=16?x[3]+' '+Math.round(raw[i])+'%':'')+'</div>';}).join('');
    var legend=parts.map(function(x,i){return '<span><i style="background:'+x[2]+'"></i>'+x[3]+' '+Math.round(raw[i])+'%</span>';}).join('');
    return '<div class="pw-stackwrap"><div class="pw-share">この武将が担う割合 '+share+'%</div><div class="pw-stack">'+segs+'</div><div class="pw-legend">'+legend+'</div></div>';
   }
   var maxFire=Math.max.apply(null,per.map(function(p){return p.v.fire;}).concat([1]));
   var maxHeal=Math.max.apply(null,per.map(function(p){return p.v.heal;}).concat([1]));
   var cards=per.map(function(p,i){
    var s=p.x.s,b=p.x.b;
    var weak=(per.length>1&&i===minIdx&&p.contrib<avg*0.78&&!p.roleFulfilled);
    var advice=[];
    var _ra=allocOfName(s.name);
    var allocTxt='（推奨振り 統率+'+(_ra['統率']||0)+' 武勇+'+(_ra['武勇']||0)+' 知略+'+(_ra['知略']||0)+' 速度+'+(_ra['速度']||0)+'）';
    if(p.roleFulfilled&&p.roleKey==='heal'){
     advice.push(p.healStable?'回復量は知略・兵学・凸で伸ばす。':'回復戦法の追加か発動率補助で安定性を上げる。');
     if(rank[i]>1)advice.push('速度振りで先手に寄せる（現在'+rank[i]+'番手・速度'+p.speed+'）。');
     advice.push('制御対策と被ダメージ軽減を味方に持たせる。');
    }else if(weak){
     advice.push('編成内で寄与が最も低く、主役割のシェアも薄いため、テコ入れ優先です。');
    }
    if((s.tac||[]).filter(Boolean).length<2){
     var fill=p.roleKey==='heal'?'回復を伸ばす戦法か被ダメージ軽減':(ev.healEff||0)<800?'回復戦法':(ev.ctrl||0)<1.5?'制御戦法':'火力・T継続ダメージ戦法';
     advice.push('追加戦法が空いています。'+fill+'を載せると伸びます。');
    }
    if(!p.roleFulfilled&&p.v.heal<150&&(ev.healEff||0)<900)advice.push('編成全体の回復が薄いため、有備無患・瞬息万変・三河武士など回復追加を検討してください。');
    if(!p.roleFulfilled&&p.v.ctrl<0.4&&(ev.ctrl||0)<2)advice.push('編成全体の制御が少ないため、麻痺・混乱・封撃系の追加で相手の初動を止める形が有効です。');
    if(!p.roleFulfilled&&p.v.def<180&&(ev.def||0)<700)advice.push('編成全体の防御が薄いため、鉄壁・被ダメ低下・統率上昇系の追加を検討してください。');
    var mainStat,statWhy;
    if(p.roleKey==='heal'){mainStat=(b.stats['知略']||0)>=(b.stats['統率']||0)?'知略':'統率';statWhy='回復量に直結するため';}
    else if(p.roleKey==='ctrl'){mainStat='速度';statWhy='制御を先に入れるため';}
    else if(p.roleKey==='def'){mainStat='統率';statWhy='被ダメージを抑えるため';}
    else if(p.roleKey==='aux'){mainStat=(b.stats['統率']||0)>=(b.stats['知略']||0)?'統率':'知略';statWhy='支援効果に直結するため';}
    else{mainStat=(b.stats['知略']||0)>(b.stats['武勇']||0)+25?'知略':(b.stats['武勇']||0)>(b.stats['知略']||0)+25?'武勇':'統率';statWhy='主火力に直結するため';}
    advice.push('ステ振りは推奨振りをあらかじめ振った数値で計算しています。');
    if(rank[i]>1&&p.roleKey==='ctrl')advice.push('速度'+p.speed+'で'+rank[i]+'番手です。速度振りで先手にすると制御の価値が上がります。');
    if((s.totsu||0)<5)advice.push('凸+1で寄与は約3%（約'+fmt(p.contrib*0.03)+'分）伸びる目安です。特性解放は凸1・3・5です。');
    var cands=Object.keys(window.__simByName||{}).map(function(n){return window.__simByName[n];})
     .filter(function(o){return o&&!inFormation[o.name]&&o.cost===b.cost&&o.score>b.score+0.3;})
     .sort(function(a,c){return c.score-a.score;}).slice(0,2);
    if(weak&&cands.length)advice.push('同COST入れ替え候補：'+cands.map(function(o){return o.name+'（評価'+o.score+'）';}).join('・')+'。');
    var tacRows=expandTacs(p.tacs).map(function(t){
     var share=p.agg.fire>0?Math.round(100*t.fire/Math.max(1,p.agg.fire)):0;
     var bits=[];
     if(t.fire>10)bits.push('火力寄与約'+share+'%');
     if(t.heal>10)bits.push('回復源の約'+Math.round(100*t.heal/Math.max(1,p.agg.heal))+'%');
     if(t.ctrl>0.05)bits.push('制御約'+t.ctrl.toFixed(1)+'回分');
     if(t.def>10)bits.push('防御源の約'+Math.round(100*t.def/Math.max(1,p.agg.def))+'%');
     if(t.dot>10)bits.push('T継続ダメあり');
     if(t.support>10)bits.push('支援寄与あり');
     if(t.aux>0)bits.push('発動率補助+'+t.aux+'%');
     if(t.selfLoss)bits.push('継続弱体中は自己損失'+t.selfLoss+'%・火傷中240%');
     if(t.parent)bits.push(t.parent+'の部品');
     if(t.invalid)bits.push(t.invalid+'専用のため現在の兵種では無効（計算に含めていません）');
     if(t.dupInvalid)bits.push('兵種戦法は1部隊に1つまでのため'+t.dupInvalid+'と重複し無効（計算に含めていません）');
     return '<li><span class="pw-tname">'+esc(t.kind)+'・'+esc(t.name)+'</span>：'+esc(bits.join('／')||'補助・条件付き寄与')+'</li>';
    }).join('');
    if(p.traitCount)tacRows+='<li><span class="pw-tname">特性'+p.traitCount+'件</span>：凸解放分を寄与に含む目安です</li>';
    var imgSrc=pwImg(s.name);
    var imgHtml=imgSrc?'<img class="pw-img" src="'+esc(imgSrc)+'" data-b64="'+esc(imgSrc)+'.b64" alt="'+esc(s.name)+'" width="42" height="56" loading="lazy" decoding="async">':'<span class="pw-noimg" aria-hidden="true">画像<br>なし</span>';
    return '<div class="pw-card'+(weak?' pw-weak':'')+'">'
     +'<div class="pw-head"><span class="pw-id">'+imgHtml+'<span class="pw-name">'+esc(roleNames[p.x.i]||'副将')+'・'+esc(s.name)+' 凸'+(s.totsu||0)+'</span></span>'
     +'<span class="pw-role">'+esc(p.role)+(p.roleFulfilled&&!INTRINSIC_ROLE[s.name]?'・充足':'')+'</span>'+(weak?'<span class="pw-weakbadge">テコ入れ優先</span>':'')+'</div>'
     +pwStack(p,per)+dmgBars(p,maxFire,maxHeal)
     +'<div class="pw-stats">'
     +'<div class="pw-stat pw-fire"><small>火力</small><b>'+fmt(p.v.fire)+'%</b></div>'
     +'<div class="pw-stat pw-heal"><small>回復量</small><b>'+fmt(p.v.heal)+'%</b></div>'
     +'<div class="pw-stat pw-ctrl"><small>制御</small><b>約'+p.v.ctrl.toFixed(1)+'回分</b></div>'
     +'<div class="pw-stat pw-def"><small>防御/吸収率</small><b>'+fmt(p.v.def)+'%</b></div>'
     +'<div class="pw-stat pw-support"><small>支援</small><b>'+(p.v.support>0?'約'+fmt(p.v.support)+'%':'0%')+'</b></div>'
     +'<div class="pw-stat pw-dot"><small>T継続ダメ</small><b>'+(p.v.dot>0?'約'+fmt(p.v.dot)+'%':'0%')+'</b></div>'
     +'<div class="pw-stat pw-aux"><small>速度順</small><b>'+rank[i]+'番手（速度'+p.speed+'）</b></div>'
     +'</div>'
     +'<details class="pw-more"><summary>戦法寄与・改善案</summary>'
     +'<ul class="pw-tacs">'+tacRows+'</ul>'
     +'<ul class="pw-advice">'+advice.map(function(a){return '<li>'+esc(a)+'</li>';}).join('')+'</ul></details>'
     +'</div>';
   }).join('');
   var ownProfile=turnProfile(per.map(function(p){return {baseFire:p.baseFire,tacs:expandTacs(p.tacs)};}),ev.fire||0,ev.healEff||ev.heal||0);
   var enemyData=enemyTurnData();
   var enemyProfile=(enemyData&&out.enemyEv)?turnProfile(enemyData,out.enemyEv.fire||0,out.enemyEv.healEff||0):null;
   var takenHtml='';
   if(out.enemyEv&&typeof out.enemyEv.fire==='number'){
    var tMax=Math.max(ev.fire||0,out.enemyEv.fire,1);
    takenHtml='<div class="pw-bars pw-team-bars">'
     +'<div class="pw-bar-row"><span>自軍火力</span><div class="pw-bar"><div style="width:'+(100*(ev.fire||0)/tMax).toFixed(1)+'%"></div></div><b>'+fmt(ev.fire||0)+'%</b></div>'
     +'<div class="pw-bar-row"><span>被ダメ目安</span><div class="pw-bar pw-bar-taken"><div style="width:'+(100*out.enemyEv.fire/tMax).toFixed(1)+'%"></div></div><b>'+fmt(out.enemyEv.fire)+'%</b></div>'
     +'</div>';
   }
   /* 戦報形式表示（sim-battlelog.js）へ武将別データを渡す */
   try{
    var es=enemyStateAtStart,enemyPer=null;
    if(es&&Array.isArray(es.slots)&&out.enemyEv){
     var eby=window.__simByName||{};
     var dupEnemy=dupTroopPositions(es.slots,es.heishu);
     var eraw=es.slots.map(function(sl,i){
      var b=eby[sl&&sl.name];if(!b)return null;
      var tacs=[{kind:'固有',name:b.koyu}];
      (sl.tac||[]).forEach(function(t,j){if(t)tacs.push({kind:'戦法'+(j+1),name:t,dup:dupEnemy[i+':'+j]});});
      var raws=tacs.map(function(t){var r=rawTactic(t.name,es.heishu,t.dup,i===0);r.kind=t.kind;
       if(t.kind!=='固有'){r.fire*=0.92;r.heal*=0.92;r.ctrl*=0.92;r.def*=0.92;r.dot*=0.92;r.support*=0.92;}
       return r;});
      var agg={fire:620+(b.stats['武勇']||0)*0.9,heal:0,ctrl:0,def:(b.stats['統率']||0)*0.55,dot:0,support:0};
      raws.forEach(function(r){agg.fire+=r.fire;agg.heal+=r.heal;agg.ctrl+=r.ctrl;agg.def+=r.def;agg.dot+=r.dot;agg.support+=r.support;});
      agg.fire*=1+(sl.totsu||0)*0.03;agg.heal*=1+(sl.totsu||0)*0.03;
      return {name:sl.name,totsu:sl.totsu||0,heishu:es.heishu||'',b:b,stats:statsWithAlloc(b),tacs:raws,agg:agg,baseFire:620+(statsWithAlloc(b)['武勇']||0)*0.9};
     }).filter(Boolean);
     if(eraw.length){
      var ef=allocate(eraw.map(function(p){return p.agg.fire;}),out.enemyEv.fire||0);
      var eh=allocate(eraw.map(function(p){return p.agg.heal;}),out.enemyEv.healEff||0);
      eraw.forEach(function(p,i){p.v={fire:ef[i],heal:eh[i]};});
      enemyPer=eraw;
     }
    }
    window.__simBattleData={
     own:per.map(function(p,pi){return {name:p.x.s.name,slotIdx:p.x.i,totsu:p.x.s.totsu||0,heishu:st.heishu||'',role:p.role,ctrlResist:ctrlResistOf(p.x.s.name,p.x.s.totsu||0),cumTraits:cumTraitsOf(p.x.b,p.x.s.totsu||0,p.x.i===0),
      stats:p.stats,speed:p.speed,v:p.v,agg:p.agg,baseFire:p.baseFire,
      tacs:expandTacs(p.tacs).map(function(t){return {kind:t.kind,name:t.name,parent:t.parent||'',selfLoss:t.selfLoss||0,buffDur:t.buffDur||0,rate:t.rate,prep:t.prep||0,cooldown:t.cooldown||0,rateDecay:t.rateDecay||0,rateDecayMax:t.rateDecayMax||0,cls:t.cls,fire:t.fire,heal:t.heal,ctrl:t.ctrl,def:t.def,support:t.support,supportSpec:t.supportSpec||[],effectSpec:t.effectSpec||t.supportSpec||[],invalid:t.invalid||'',dupInvalid:t.dupInvalid||'',dot:t.dot,tgFire:t.tgFire||1,tgHeal:t.tgHeal||1,tgPick:t.tgPick||'',tgHealSelf:t.tgHealSelf||0,tgHealExcludeSelf:t.tgHealExcludeSelf||0,fromTurn:t.fromTurn,untilTurn:t.untilTurn,turnList:t.turnList||null,parity:t.parity||0,periodic:t.periodic||0,conditional:!!t.conditional,counterOnly:!!t.counterOnly,dmgPct:t.dmgPct||0,dmgKind:t.dmgKind||'',poolSpec:t.poolSpec||[],healPct:t.healPct||0,dmgParts:t.dmgParts||null,dmgTargetMode:t.dmgTargetMode||null,dmgCondPct:t.dmgCondPct||0,dmgAttrShift:t.dmgAttrShift||null,dmgLeaderExtra:t.dmgLeaderExtra||null};})};}),
     enemy:enemyPer?enemyPer.map(function(p,pi){return {name:p.name,slotIdx:pi,totsu:p.totsu,heishu:p.heishu,stats:p.stats,ctrlResist:ctrlResistOf(p.name,p.totsu||0),cumTraits:cumTraitsOf(p.b,p.totsu,pi===0),
      v:p.v,agg:p.agg,baseFire:p.baseFire,
      tacs:expandTacs(p.tacs).map(function(t){return {kind:t.kind,name:t.name,parent:t.parent||'',selfLoss:t.selfLoss||0,buffDur:t.buffDur||0,rate:t.rate,prep:t.prep||0,cooldown:t.cooldown||0,rateDecay:t.rateDecay||0,rateDecayMax:t.rateDecayMax||0,cls:t.cls,fire:t.fire,heal:t.heal,ctrl:t.ctrl,def:t.def,support:t.support,supportSpec:t.supportSpec||[],effectSpec:t.effectSpec||t.supportSpec||[],invalid:t.invalid||'',dupInvalid:t.dupInvalid||'',dot:t.dot,tgFire:t.tgFire||1,tgHeal:t.tgHeal||1,tgPick:t.tgPick||'',tgHealSelf:t.tgHealSelf||0,tgHealExcludeSelf:t.tgHealExcludeSelf||0,fromTurn:t.fromTurn,untilTurn:t.untilTurn,turnList:t.turnList||null,parity:t.parity||0,periodic:t.periodic||0,conditional:!!t.conditional,counterOnly:!!t.counterOnly,dmgPct:t.dmgPct||0,dmgKind:t.dmgKind||'',poolSpec:t.poolSpec||[],healPct:t.healPct||0,dmgParts:t.dmgParts||null,dmgTargetMode:t.dmgTargetMode||null,dmgCondPct:t.dmgCondPct||0,dmgAttrShift:t.dmgAttrShift||null,dmgLeaderExtra:t.dmgLeaderExtra||null};})};}):null
    };
   }catch(e){}
   panel.innerHTML='<h3>武将別期待値（計算上の寄与目安）</h3>'
    +'<p class="pw-note">%は8ターン合計の計算上の期待値で、戦法のダメージ率・回復率そのものではありません。全体期待値を武将ごとに配分した推定です。支援は連撃付与・強化・弱体等の補助寄与の推定で、回復量とは別項目とし、総期待値には含めません。被ダメージは武将別には取れないため、敵火力の合計を目安として表示します。制御は全体制御EVへの配分で、全体が未計上の場合は寄与推定を表示します。</p>'
    +takenHtml
    +'<div class="pw-grid">'+cards+'</div>'
    +turnGraphHtml(ownProfile,enemyProfile);
   panel.style.display='';
  });
 }
 document.addEventListener('click',function(e){
  var btn=e.target.closest?e.target.closest('[data-ev-action]'):null;if(!btn)return;
  var act=btn.getAttribute('data-ev-action');
  if(act==='speed'){var g=document.getElementById('sim-grid');if(g)g.scrollIntoView({behavior:'smooth',block:'start'});return;}
  var cards=panel.querySelectorAll('.pw-card'),target=null;
  cards.forEach(function(c){
   var d=c.querySelector('.pw-more');if(!d)return;
   if(act==='totsu')d.open=true;
   if(act==='swap'&&c.classList.contains('pw-weak')){d.open=true;target=c;}
  });
  if(act==='swap'&&!target&&cards.length){var d0=cards[0].querySelector('.pw-more');if(d0)d0.open=true;target=cards[0];}
  (target||panel).scrollIntoView({behavior:'smooth',block:'start'});
 });
 var timer=null;
 function queue(){clearTimeout(timer);timer=setTimeout(renderPanel,350);}
 new MutationObserver(queue).observe(res,{childList:true,subtree:true,characterData:true});
 queue();
})();
