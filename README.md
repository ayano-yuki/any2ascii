# any2ascii

**Turn anything into ASCII.**

Transform images, GIFs, videos, and live camera feeds into ASCII art — entirely in your browser.

画像・GIF・動画・カメラ映像を変換できるブラウザアプリです。メディアの読み込み、プレビュー、書き出しは端末内で完結します。初回は同梱の胸像サンプルを表示します。

## 起動

Node.js 24 と npm を使用します。

```sh
npm ci
npm run dev
```

`npm test` で変換エンジンをテストし、`npm run build` で型検査と本番ビルドを実行します。`npm run preview` で生成された `dist/` を確認できます。

## 使い方

ファイルをドロップするか、カメラを開始します。変換モード、列数、コントラスト、文字色、明暗反転を変更すると、プレビューに反映されます。GIFと動画は一時停止やシークができます。出力形式を選び、ダウンロードを押して保存します。カメラのWebMは録画を開始し、停止時に保存します。

| 種類 | 入力 | 出力 |
| --- | --- | --- |
| 画像 | PNG、JPEG、WebP、SVG | PNG、SVG、TXT |
| GIF | GIF | GIF、WebM |
| 動画 | MP4、WebM、MOV | MP4、WebM、GIF |
| カメラ | Webカメラ | PNG、WebM |

動画入出力はブラウザが利用できるコーデックに依存します。動画と録画の書き出し対象は映像のみです。カメラはHTTPSまたはlocalhostで利用できます。

## 変換モード

| モード | 処理 |
| --- | --- |
| Classic ASCII | セルの輝度から英数字・記号を選び、文字の濃淡に反映 |
| Color ASCII | セルごとの平均RGBを文字色に使用 |
| Edge ASCII | 輝度の勾配に沿って輪郭の方向を文字で表現 |
| Braille | 2 × 4 のサンプルをUnicode点字の8点に対応付け |
| Block | 濃さの異なるブロック文字で階調を表現 |
| Binary | 輝度から0または1を選択 |
| Custom | 日本語を含む任意の文字を薄い順に使用 |

TXTとクリップボードには文字列を出力します。PNGとSVGには文字色も反映します。

## 構成

React、TypeScript、Vite、Tailwind CSS を用い、Feature-Sliced Design のレイヤーで分割しています。

```text
Media Decoder → 共通フレーム → ASCII Engine → 文字グリッド → Renderer / Export
```

- `src/features/media` が入力をフレームと時間情報に正規化します。GIFはgifuct-jsで差分と破棄方法を処理し、動画はMediabunnyとWebCodecs、カメラはMediaDevicesを使います。
- `src/entities/ascii` がすべての入力を同じエンジンで処理します。Web WorkerとOffscreenCanvasが利用できる環境ではワーカー内で解析します。Canvas APIによるメインスレッド処理にも対応しています。
- `src/features/export` が同じ文字グリッドから静止画・テキスト・アニメーションを生成します。GIFはgifenc、動画はMediabunnyとWebCodecs、カメラ録画はMediaRecorderを使います。
- `src/widgets/studio` がプレビューと変換操作をまとめ、`src/app` がアプリを起動します。

WebGPUは今後の拡張候補です。

## GitHub Pages

リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選択します。`main` へのpushで、Pagesワークフローがテスト・ビルド後の `dist/` を公開します。Viteの相対ベースパスにより `/any2ascii/` 配下でも動作します。[GitHub Pagesのワークフロー](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
