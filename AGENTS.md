# DOMBALDA

閉店後の食堂のショーケースで、食品サンプルの具が紅と白の鴛鴦鍋を取り合う、ブラウザの 3D MOBA。

遊ぶ人に伝える規則は 3 つだけにする。画面で言葉にするのもこの 3 つに限り、残りは見れば分かるように作る。

1. 鍋を自分の色に染めろ。具は自分の色のだしの中でだけ煮える。
2. 煮えたら食べごろ。必殺技が使える。煮すぎるともろくなる。
3. 値段が上がるほど、箸にねらわれる。

## 画面の言葉とコードの名前

| 画面                           | コード                                      |
| ------------------------------ | ------------------------------------------- |
| 紅、白                         | `AKA`、`SHIRO`（どちらでもないのは `WILD`） |
| 具（ヒーロー）、値段           | `hero`、`price`                             |
| 生、煮え、食べごろ、煮すぎ     | `done` の `raw`、`warm`、`prime`、`over`    |
| つくね、半熟玉子、灰汁         | `mob` の `ball`、`egg`、`aku`               |
| もち巾着、だしの素、なると     | `post` の `bag`、`core`、`naruto`           |
| 箸、おたま、シメ、薬味、もぐる | `hashi`、`ladle`、`shime`、`spice`、`dive`  |
| なべ合戦（3 対 3）             | `POT`                                       |
| 甘口、中辛、激辛               | `easy`、`plain`、`keen`                     |

だしの素は、同じ色のもち巾着が 1 つでも破れるまで壊せない。なるとは取った側の色のだしを強く沸かす。灰汁にとどめを刺した側には、おたまが来て敵のいちばん弱い所へだしを注ぐ。時間切れは、だしの色の割合で決める。

## 遊び方の形

- 人は 1 つの組に 3 人まで。残りの席と相手の組は CPU が動かす。知らない人どうしの対戦は作らない。
- 費用のかかるサーバーを持たない。試合は鍋の主のブラウザの `Table` が進めて判定し、友だちとは WebRTC で直接つなぐ。相手を見つけるときだけ、公開されている Nostr の中継を借りる。
- 1 人の試合も同じ `Table` を通る。違いは、つなぐ線が手元で折り返すことだけにする。

## 絵柄

- 見ているのは、閉店後の食堂の前を通りかかり、ショーケースのガラスをのぞく人。カメラの側（+z）が夜の通り、反対側（−z）が暗い店の中で、値札や品書きは通りを向く。
- すべて、塗装した樹脂と蝋の作り物に見せる。明かりは天井の蛍光灯だけで、映り込みはまっすぐな管の形になる。
- 効果も固形物で作る。湯気は綿、しぶきは固まった樹脂、技の軌跡は削り節や大根のつま。動きはコマ撮りのように段をつける。
- 発光、ブルーム、ネオン、紺、紫、グラデーション、半透明の角丸の板、絵文字、意味のない粒を使わない。
- 画面の部品の形は、値札、食券、伝票、レシート、小皿、券売機から取る。
- 紅と白は陣営の色で、敵味方の目印には使わない。敵の攻撃範囲は黄身色の面と黒い雷文の縁、味方は細いねぎ色の線、自分は象牙色の線で示す。
- 書体は、見出しと数字が Dela Gothic One、ほかは Yusei Magic。

## 分担

| 領域          | 受け持つ場所                                                                                                                                                                                                               |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ルールと通信  | `src/wire`、`src/net`、`src/table`、`src/play`、`src/party`、`src/friends`、`src/pair`、`verbs.ts` を除く `src/sim`、`bin/guests.ts`、`bin/pair.ts`                                                                        |
| ヒーローと AI | `src/heroes`、`src/sim/verbs.ts`、`src/brains`、`src/ledger`、`bin/bout.ts`、数値（`src/rules/tuning.ts`、`arena.ts`）                                                                                                     |
| 画            | `src/gloss`、`src/mold`、`src/flock`、`src/broth`、`src/figures`、`src/pot`、`src/effects`、`src/stage`                                                                                                                    |
| 操作と画面    | `src/controls`、`src/hud`、`src/menus`、`src/paper`、`src/shop`、`src/match`、`src/main.*`、`index.html`、`public`                                                                                                         |
| 音            | `src/score`、`src/studio`、`src/foley`、`src/pressing`、`src/hearing`、`src/sound`、`src/listen.ts`、`listen.html`、`bin/sound.ts`、`bin/listen.ts`                                                                        |
| ディレクター  | 契約、`src/darkroom`、`src/reel`、`src/film.ts`、`film.html`、`bin/shoot.ts`、`bin/visit.ts`、`bin/play.ts`、`bin/gauge.ts`、`bin/reel.ts`、`bin/scout.ts`、`bin/lab.ts`、`AGENTS.md`、`.github`、ルートの設定、トレーラー |

契約は、`src/rules` の `names`・`state`・`cues`・`intent`・`kit`、`src/net/room.ts`、`src/play` の `Host` と `Scene`、`Stage` と `Sound` の公開メソッドを指す。項目を足すのは、必要な領域が自分の PR で行ってよい。名前の変更と削除は、先にディレクターへ伝える。

ほかの領域の場所は直さず、担当へ差分の案を渡す。1 行で済む明らかな誤りは、その場で直してよい。数値は受け持つ場所だけに置き、写しを作らない。

## コード

- コメントを書かない。文書を増やさない。意図は、名前、構造、試験の名前から読めるようにする。
- `src/` の下のフォルダーは 1 つずつが独立した部品で、入口は `index.ts`。ほかの部品は `#/部品/index.ts` だけを読む。部品どうしの向きは `.fallowrc.json` が見張る。
- コマンドは `bin/`。引数を読んで `src/` を呼ぶだけにする。
- `rules`、`sim`、`heroes`、`brains` では、同じ種からどのブラウザでも同じ試合が出るように、`Math.random` と時計、エンジンで値が違う `Math` の三角関数とべき乗を使わない。三角関数は `#/math.ts` にある。
- 絵、3D モデル、動画、音楽の生成 AI を使わない。形も絵もコードで作る。音のサンプルと歌声合成は使ってよいが、サンプルと参考音源をリポジトリに入れない。
- 持ち主のメールアドレスと、非公開リポジトリの名前を書かない。

## 確かめる

- `vp run verify` は型、書式、使われないコード、部品の向き。`vp run ci` は試験。PR を開く前に 1 回ずつ通す。
- `vp dev` で動かし、http://localhost:5173/dombalda/ を開く。
- `node bin/shoot.ts --ticks 420,1500 --out out` は、同じ種の試合の静止画を撮る。`--ticks 900-960:6 --sheet 5x3` で、動きを一覧の 1 枚にする。`--trial ebi:ult` は、その具の技 1 つを本物の計算で動かして撮る。`all` なら全員、技を書かなければ全部の技。
- `node bin/visit.ts --size 390x844 --touch --do "wait:4000,text:なべ合戦,wait:3000,shot:gather"` は、公開する形に組み立てた物を、書いた順に操作して静止画を撮る。`--url` を付けると、公開中のページを開く。macOS では、`--on safari` で Safari、`--on iphone` で iPhone のシミュレーターの Safari を操作する。`--webgl` は、WebGPU のない端末のまね。
- `node bin/play.ts --size 960x540 --out out/play` は、公開する形の画面の前に席を取り、ゲームの時間を止めて待つ。別の窓から `--do "down:d,wait:800,shot:01,up:d"` を送った分だけ時間が進むので、画像を見て次の 1 手を決めながら、試合を最後まで遊べる。遅い機械でも、中の時間は 1 秒 20 枚で進む。指は `finger:0:120x600`（置く、動かす）と `finger:0:up`、同時に座るときは `--seat 2`、終わりは `--do leave`。
- `node bin/gauge.ts --secs 20` は、試合の続きを画面の更新を待たずに描き、1 枚にかかる時間、描く回数、三角形の数を測る。`--webgl` で WebGL2、`--throttle 4` で遅い端末のまね。
- `node bin/reel.ts --only hero --size 640x360 --fps 24` は、予告編の場面（`src/reel/storyboard.ts`）を動画に書き出す。`--still 4` で 4 枚おきの静止画だけにし、全場面がそろったら `--song 曲.wav` でつなぐ。`--only cover --still 1 --fps 100 --size 1200x630 --ratio 2` は、リンクを貼ったときに出る絵を撮る。半分に縮めて `public/cover.jpg` に置く。
- `node bin/scout.ts --count 40 --kinds lift,brawl` は、CPU どうしの試合を回し、箸が吊る、必殺技が何体にも当たる、続けて倒れる、といった見どころを、`shoot` にそのまま渡せる形で並べる。
- `node bin/bout.ts --count 200` は AI 同士の試合を回し、勝率と時間と逆転を数える。`--deals "keen/plain:400 novice,mate,mate/easy:640"` は、段ちがいの対戦と初めての人の台本を、まとめて測る。
- `node bin/guests.ts --lag 80 --loss 3` は画面なしの客 3 人で、遅延と取りこぼしのある回線の試合を早回しし、予測のずれと切断からの復帰を測る。
- `node bin/pair.ts` は、本物のブラウザ 2〜3 つを手元の中継でつなぎ、1 人の読み直し、同時の開始と途中参加、主の離脱から決着まで（`--only alone,start,late`）を通す。
- `node bin/lab.ts --parts 8 -- 命令` は、push 済みの今のコミットを GitHub の機械で動かし、`out` に置いた物を下ろす。`--machine macos-26` には、本物の GPU、Safari、iPhone のシミュレーターがある。命令の中の `$PART` が 0 からの番号になる。
- 画面のある変更は、PC の横長とスマホの縦長の両方で、実際に動かして静止画を見る。

## 取り込みと公開

- PR はドラフトにせず開く。持ち主のマージキューがおよそ 2 分ごとに取り込むので、レビューも承認も待たない。自動マージを付けず、手でもマージしない。
- 開く前に最新の `main` に載せる。未マージの PR を前提にする作業は、その上に積む。
- `main` に入ると、検査のあと GitHub Pages の https://masseater.github.io/dombalda/ へ出る。
- リポジトリの設定（公開、説明、マージ、ルールセット、GitHub Pages）は masseater.dev の `infra/repositories` で宣言する。手で変えない。
