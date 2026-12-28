# 開玉石 Jade Rough

翡翠原石解石遊戲：挑石、鑑定、擦窗、解石、議價、雕刻、收藏。純靜態網頁，進度存在瀏覽器的 localStorage。

娛樂遊戲，非真實賭石投資建議。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面骨架 |
| `app.js` | 介面：畫面、動畫、音效、操作 |
| `logic.js` | 遊戲規則：生成、估價、交易、存檔修復（不碰 DOM） |
| `styles.css` | 樣式 |
| `tests/logic.test.js` | 遊戲規則測試 |

所有會動到金錢、庫存、收藏的規則都寫在 `logic.js`，介面只負責呼叫。

## 本機執行

使用 ES modules，需透過網頁伺服器開啟，不能直接雙擊 `index.html`：

```
npx serve .
```

## 測試

需要 Node.js 20 以上：

```
npm test
```

## 發布新版

更新 `index.html` 裡 `styles.css`、`app.js` 的 `?v=` 版本號，以及 `app.js` 開頭 `logic.js` 的 `?v=`，三處要一致，玩家才不會拿到舊檔案。
