# 麻雏 -má chú-

**マーチュー｜はじめての麻雀**

「麻雏」は「マーチュー（má chú）」と読みます。「雏」は「雛（ひな）」の簡体字です。

麻雀をこれから覚える人のための、ひとり用の4人打ちリーチ麻雀です。ブラウザで動き、CPU3人と対戦します。

**遊ぶ**
- ブラウザ版（軽い。スマホにもおすすめ）: https://genzaburo-komoda.github.io/machu/
- Unity版（山牌・王牌・配牌まで再現した3D版。指やマウスのスクロールで盤面を拡大できます。最初に約16MBを読み込みます）: https://genzaburo-komoda.github.io/machu/unity/

作者: **Genzaburo Komoda**

## できること
- おすすめの捨て牌を、理由つきで表示（量は3段階）
- いまの手に近い役を「あと何枚」で表示
- 役の一覧とルールを、対局中にいつでも確認
- CPUの強さは3段階。1局だけ・東風戦・半荘戦
- PC、スマホの縦画面・横画面に対応。途中でやめても続きから再開

## 遊び方
牌を1回押すと選択、もう1回押すと捨てます。三角の印がおすすめの捨て牌です。

手元で動かすときは、このフォルダーで次を実行し、`http://localhost:8000` を開きます。

```bash
python3 -m http.server 8000
```

## 決めたルール
25000点持ち、喰いタンあり、赤ドラなし（Unity版は「あり」も選べます）、頭ハネ。途中流局、流し満貫、責任払いはありません。

## 使っている素材

| 素材 | 出典 | 条件 |
|---|---|---|
| 音楽「雀鬼の巣窟 / Janki's Lair」（`bgm.mp3`） | [みんなの創作支援サイトTスタ](https://tnosite.com/) | [利用規約](https://tnosite.com/agreement/) |
| 牌の絵（`tiles.js`） | [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles) | CC0 |
| 3D表示（`lib/three.min.js`） | [three.js](https://threejs.org/) | MIT（`lib/three.LICENSE.txt`） |
| 書体 解星 特ミン（Google Fonts から読み込み） | [Kaisei Tokumin](https://fonts.google.com/specimen/Kaisei+Tokumin) | SIL Open Font License 1.1 |
| 題名の漢字（`title.ttf`、2文字だけを抜き出したもの） | [Noto Serif SC](https://fonts.google.com/noto/specimen/Noto+Serif+SC) | SIL Open Font License 1.1（`title.LICENSE.txt`） |

Unity版（`unity/`）も同じ音楽・牌の絵・書体を使っています。書体はゲームの中に含まれていて、ライセンスの文書は `unity/licenses/` にあります。Unity版は Unity 6 で書き出しています。

音楽の著作権は制作者にあります。このリポジトリから音楽ファイルだけを取り出して再配布・販売しないでください。使いたい場合は、配布元から入手してください。

効果音はプログラムで合成しています。
