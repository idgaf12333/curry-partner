# GitHub 小組交接

1. 在你自己的 GitHub 建一個 repository（儲存庫）。要只給組員看，選 Private，建立後用 Settings → Collaborators 邀請組員。你可以自己決定名稱。
2. 想由助理把這一版放進去：在 ChatGPT 應用程式中連接 GitHub，只選這個 repository；貼 repository 網址，並確保你有權限建立分支或推送。不要貼密碼或個人 token。
3. 如果要自己上傳：解壓縮後進入 `curry-partner`，先執行 `npm test`。在空 repository 使用以下指令，將網址換成你的。若 repository 已有 README 或其他檔案，先 clone 再把專案內容複製進 clone 的資料夾，保留現有歷史。

~~~sh
git init
git add .
git status
git commit -m "Add Curry Partner campus demo v2"
git branch -M main
git remote add origin https://github.com/YOUR-TEAM/YOUR-REPOSITORY.git
git push -u origin main
~~~

只推送程式、樣本、說明、測試和設計。不要加入 .env、真實修課檔、資料庫、帳密及備份；原始碼中的校園樣本和測試地址都是虛構。範例 .env.example 沒有密碼。
4. 組員用 Code → Download ZIP 或 git clone 取得，在自己的電腦啟動。GitHub 分享原始碼，不會自動把 SQLite 同步到不同電腦；只使用 GitHub Pages 也不會啟動 Node.js。
