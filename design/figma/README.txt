嘎哩伴讀｜補齊指定的 curry-partner 新檔

只想展示：不用 Figma，開外層 design/CurryPartner-prototype.html。要展示真實收發／儲存，解壓後雙擊專案的 start-demo.cmd。

要在 Figma 看已畫的推薦名單：
https://www.figma.com/design/HMMIYr2WnPtc0Eoaga0fLu/curry-partner?node-id=10-23
登入平常有權限的帳號。選這張畫框，按右上角播放；先從「篩選」試走。線上第一次寫入 38 個狀態／245 個熱區，部分連到尚未補完的空框。完整設計是 251 個狀態／1,488 個熱區，不是 247 個獨立功能。

原檔補完：請由已經能編輯這個檔案的組員，在 Figma 桌面版操作。這不是更換席位的方法；若有購買、試用或升級提示，請取消，改用離線稿即可。
1. 開上述 curry-partner 文件的 Page 1。進入 Plugins → Development → New plugin（也可用 Quick actions 搜尋 Create new plugin）。選 Figma Design，建立空白／Run once JavaScript 外掛，取名「嘎哩伴讀補稿」，把它存到新資料夾。
2. 在檔案總管，把本資料夾的 code.js 複製到 Figma 新產生的外掛資料夾，與 manifest.json 同層，取代樣板 code.js。保留 Figma 配發的 manifest 和 id；main 應為 code.js。無須 npm install，也不用發布。若樣板有編譯指令，不要執行，以免蓋過已完成的程式。
3. 在剛才的 Page 1 執行 Plugins → Development → 嘎哩伴讀補稿。如果選單沒有出現，可選 Import plugin from manifest 並指向 Figma 產生的 manifest.json。等畫面顯示成功訊息。若只需看稿，不必做這一步。
4. 補稿工具先核對頁面、畫框與所屬區域。只在原本仍空白的畫框中建立文字、向量、手機、按鈕與連線；不覆寫已畫或組員改過的畫框。另在獨立區塊新增 4 個徵伴狀態（重跑不重複），並補上既有空白插圖元件的圖案。中斷可重跑；若發現已被組員改動的空框，會保留並在完成訊息列出編號。未在該 Figma 檔裡執行過本機外掛前，這些狀態不會在雲端自動出現。
5. 完成會選中「展示目錄」。按 Present 即可點選不同流程。九個入口包括第一次使用、推薦篩選、邀請、論壇、社群、成員／主辦管理及紀錄。

本機工具以原檔相同的 247 個 frame ID 模擬測試：會保留前 38 個狀態、已存在的流程及組員內容，重跑不複製。實際線上已寫入前 38 個，另外 209 個既有空框和 4 個徵伴狀態須在上述步驟完成後才算寫入。
官方桌面外掛說明：https://developers.figma.com/docs/plugins/plugin-quickstart-guide/
