# DEEP SHADOW / 深海の観測者

海に潜む巨大な「何か」を探して撮影する、2D見下ろし型のブラウザ観測ゲーム。
画像素材は使わず、生物・海・UI・サウンドはすべてコード（Canvas 2D / Web Audio）で生成しています。

## 開発

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ に静的ファイルを出力（GitHub Pages / Cloudflare Pages にそのまま置ける）
```

`npm run dev` のときだけ、`?spawn=serpent` のように URL に付けるとその生物を目の前に出した状態で始まります（動作確認用。公開版では無効）。
ID: `ray` `shark` `whale` `squid` `octopus` `serpent` `plesio`

## 操作

| 操作 | スマホ | PC |
|---|---|---|
| 移動 | 左下スティック | WASD / 矢印キー |
| ライト | LIGHT | 1 |
| 餌 | BAIT | 2 |
| 音（ソナー） | SONAR | 3 |
| 撮影 | CAMERA | Space |
| 海図 / 図鑑 | ミニマップ / 図鑑ボタン | M / Z |

## 出現条件（ネタバレ）

| No | 分類 | 場所 | 条件 |
|---|---|---|---|
| 1 | エイ型 | 浅瀬 A1〜B2 | 徘徊（近くを通ると横切る） |
| 2 | サメ型 | A3〜B3 | 餌 |
| 3 | クジラ型 | 外洋（水深90〜460m、ランドマーク付近以外） | 音 |
| 4 | イカ型 | C3 観測ブイ付近 | ライトを点けたまま約1.6秒 |
| 5 | タコ型 | A4 難破船付近 | 音と餌を25秒以内に両方 |
| 6 | サーペント型 | D4 泡の噴出孔 | 穴をライトで照らす |
| 7 | 首長竜型 | B4 三本の岩柱の中央 | 音 |

## 構成

- `src/main.ts` — ゲームループ、入力、出現ロジック、描画、UI
- `src/creatures.ts` — 7種の定義と脊椎チェーン（Spine Chain）による手続き描画
- `src/world.ts` — トーラス型海域の水深データ、海図生成、ランドマーク
- `src/card.ts` — 縦長3:4の観測記録カード生成
- `src/audio.ts` — Web Audio による波音・ソナー・鳴き声の合成
- `src/store.ts` — 図鑑の localStorage 保存

## 公開

`main` に push すると GitHub Actions（`.github/workflows/deploy.yml`）がビルドして GitHub Pages に公開します。
初回のみ、リポジトリの Settings → Pages → Build and deployment → Source を **GitHub Actions** にしてください。

OGP画像（`public/og.png`）は `npm run dev` 中に `http://localhost:5173/tools/og-maker.html` を 1200×630 で開くと再生成できます（ゲームと同じ描画コードで合成）。
