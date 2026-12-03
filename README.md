# DEEP SHADOW

海に潜む巨大な「何か」を探して撮影する、2D見下ろし型のブラウザ観測ゲーム。
画像素材は使わず、生物・海・UI・サウンドはすべてコード（Canvas 2D / Web Audio）で生成しています。

## 開発

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ に静的ファイルを出力（GitHub Pages / Cloudflare Pages にそのまま置ける）
npm run lint     # ESLint
npm run format   # Prettier で整形（CI では format:check と lint が通らないと公開されない）
```

`npm run dev` のときだけ、`?spawn=serpent` のように URL に付けるとその生物を目の前に出した状態で始まります（動作確認用。公開版では無効）。
ID: `ray` `shark` `whale` `squid` `octopus` `serpent` `plesio` `school` `hammer` `whaleshark`

## 操作

| 操作         | スマホ                  | PC              |
| ------------ | ----------------------- | --------------- |
| 移動         | 左下スティック          | WASD / 矢印キー |
| ライト       | LIGHT                   | 1               |
| 餌           | BAIT                    | 2               |
| 音（ソナー） | SONAR                   | 3               |
| 撮影         | CAMERA                  | Space           |
| 海図 / 図鑑  | ミニマップ / 図鑑ボタン | M / Z           |

## 出現条件（ネタバレ）

| No  | 分類             | 場所                                               | 条件                      | レア出現（約8%）       |
| --- | ---------------- | -------------------------------------------------- | ------------------------- | ---------------------- |
| 1   | エイ型           | 浅瀬 A1〜B2                                        | 徘徊                      | 編隊の大群             |
| 2   | サメ型           | A3〜B3                                             | 餌（ときどき徘徊も）      | 海面の血だまりとともに |
| 3   | クジラ型         | 海のどこでも（ランドマーク付近以外。浅瀬では小柄） | 音                        | 規格外の超巨大個体     |
| 4   | イカ型           | C3 観測ブイ付近                                    | ライトを点けたまま約1.6秒 | 3匹の群れ              |
| 5   | タコ型           | A4 難破船付近                                      | 音と餌を25秒以内に両方    | 腕が発光               |
| 6   | サーペント型     | D4 海溝の裂け目                                    | 穴をライトで照らす        | 体が発光               |
| 7   | 首長竜型         | B4 三本の岩柱の中央                                | 音                        | つがい                 |
| 8   | 魚群型           | A2〜B3                                             | 徘徊                      | 超巨大な渦             |
| 9   | ハンマーヘッド型 | C1〜D1                                             | 徘徊                      | 群れ                   |
| 10  | ジンベエ型       | C4・D2・D3                                         | 徘徊                      | 子連れ                 |

レア出現は各種とも、出会って3回目までに一度も出ていなければ3回目に必ず起きる（ブラウザに記録）。

金冠・銀冠：その種の出現確率で見て、最大側・最小側それぞれ外側3%が金冠、その内側7%が銀冠。

海のイベント：ドロップオフ（B2|C2、A3|A4）、渦潮（C1・A3付近で約1分おきに発生）、嵐（2〜5分おきにランダム）。

## 構成

- `src/main.ts` — ゲームループ、状態、出現ロジック、描画のまとめ役、入力
- `src/config.ts` — 速度・判定距離・レア確率・徘徊表・嵐/渦潮など調整用の数値
- `src/creatures.ts` — 10種の定義、種ごとの形・模様（`ANATOMY` 表）、脊椎チェーンと描画
- `src/world.ts` — トーラス型海域の水深データ（ドロップオフ含む）、海図生成、ランドマーク
- `src/particles.ts` / `src/weather.ts` — 泡・波紋・餌・血だまり等の粒、嵐と渦潮
- `src/chart.ts` / `src/dex.ts` — 海図・ミニマップ、図鑑
- `src/card.ts` / `src/share.ts` — 観測記録カード生成、撮影後画面（シェア・保存・X投稿）
- `src/title.ts` — タイトル画面（海の断面図）
- `src/ambient.ts` — カモメ、小魚の群れ、漂流物
- `src/audio.ts` — Web Audio による波音・ソナー・鳴き声・雨音の合成
- `src/store.ts` — 図鑑の localStorage 保存
- `src/fonts.ts` — 同梱フォント（非同期読み込み）
- `src/dev.ts` — 開発時だけ有効な URL スイッチ（本番ビルドには含まれない）
- `tools/og-maker.html` — OGP画像の生成 / `tools/anatomy-check.html` — 生物の形状の回帰チェック用ダンプ

## 公開

`main` に push すると GitHub Actions（`.github/workflows/deploy.yml`）がビルドして GitHub Pages に公開します。
初回のみ、リポジトリの Settings → Pages → Build and deployment → Source を **GitHub Actions** にしてください。

OGP画像（`public/og.png`）は `npm run dev` 中に `http://localhost:5173/tools/og-maker.html` を 1200×630 で開くと再生成できます（ゲームと同じ描画コードで合成）。
