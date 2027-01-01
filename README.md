# 拾頁作品集：上線步驟

## 第 1 步　設定資料庫
1. 打開 Supabase 專案 → 左側 **SQL Editor** → **New query**。
2. 把 `setup.sql` 整份貼上 → **Run**。看到「資料庫設定完成」就成功了。
3. 建立你的老師帳號：開新的 query，把三個值改成你要的，再按 Run（密碼至少 6 個字）：

```sql
select folio_create_teacher('帳號', '姓名', '密碼');
```

和「程式訓練基地」共用同一個專案時，原本的老師、學生可以直接用原帳號密碼登入，這一小段可以略過。

## 第 2 步　填入連線資料
1. Supabase 專案上方按 **Connect**，複製專案網址（`https://xxxx.supabase.co`）和 publishable key。金鑰也可以在 **Settings → API Keys** 找到。
2. 用記事本打開 `js/config.js`，貼進 `SUPABASE_URL` 和 `SUPABASE_KEY` 的引號中間，存檔。

不要使用 secret key 或 service_role key。publishable key（或舊的 anon key）本來就會公開，資料由資料庫權限保護。

## 第 3 步　放上 GitHub
1. GitHub → **New repository** → 取名（例如 `shiye`）→ 選 Public → 建立。
2. **Add file → Upload files**，把這個資料夾**裡面**的所有檔案和資料夾一起拖進去 → **Commit changes**。`index.html` 必須在最外層。
3. **Settings → Pages** → Source 選 **Deploy from a branch** → Branch 選 **main**、**/(root)** → **Save**。
4. 等 1–2 分鐘，網址是 `https://你的帳號.github.io/shiye/`。

## 第 4 步　試一輪
1. 用老師帳號登入 → 新增班級。
2. 「學生」→ 建立學生帳號：每行貼一個姓名，填帳號開頭和共用密碼。
3. 「模板」→ 新增模板 → 派發。
4. 用另一台裝置登入學生帳號，放照片、輸出圖片、繳交，再回老師端批閱。

## 遇到問題
| 畫面顯示 | 處理方式 |
|---|---|
| 右上角是「示範身分」 | `js/config.js` 還沒填，或還沒上傳新版 |
| 資料庫還沒設定好 | 執行 `setup.sql` |
| 帳號或密碼不正確 | 只輸入帳號，不用加 @；確認帳號在同一個 Supabase 專案 |
| 少了 js/vendor/supabase.js | 上傳時漏了資料夾，重新拖一次 |
| 連不上網路 | 檢查網址是否填錯，或專案因一週沒人用而暫停，到 Supabase 按恢復 |
| 改了檔案但畫面沒變 | 按 Ctrl+Shift+R（Mac 是 Cmd+Shift+R） |

## 檔案說明
`js/themes.js` 主題與裝飾、`js/editor.js` 編輯器、`js/app.js` 後台與首頁、`js/cloud.js` 雲端存取、`js/store.js` 示範模式、`js/export.js` 輸出圖片。
