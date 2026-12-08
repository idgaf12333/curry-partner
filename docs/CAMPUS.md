# 校園端：真信與修課記錄

課堂展示不需要這些設定。要驗證真實服務時，用一位同意測試的同學、自有寄件服務與自己電腦上的設定；不要把信箱密碼、應用程式密碼、驗證碼、完整有成績的表格貼到聊天或 GitHub。

## 學校信箱：從課堂模式切換

1. 先停止本機程式。將專案根目錄的 `.env.example` **複製**為 `.env`（PowerShell：`Copy-Item .env.example .env`）。此檔已被 Git 排除。
2. 設 `CURRY_MAIL_MODE=smtp`。填既有寄件服務的 `SMTP_HOST`、`SMTP_PORT`、`SMTP_FROM`、必要時的 `SMTP_USER` 與 `SMTP_PASS`；使用寄件服務提供的專用授權資料。無填 SMTP_USER/PASS 僅適用於管理者明確提供的免密中繼。沒有寄件服務時保留 demo，不用開通任何付費服務。
3. `CURRY_SCHOOL_DOMAINS=nccu.edu.tw` 會允許該網域及其子網域。其他學校可用逗號分隔填明確網域。選用 `SMTP_TLS=starttls`（通常搭配 587）或 `implicit`（通常搭配 465）；兩者都要求 TLS 並驗證憑證，預設不允許明文寄信。內部測試 CA 可指定 `SMTP_CA_FILE`。電腦需有支援 SMTP 的 curl；可執行 `curl.exe --version`（macOS/Linux：`curl --version`）檢查 Protocols。
4. 照常啟動。確認四人示範切換已消失，畫面提示到學校信箱取碼。重新註冊一個測試者會使用的校園地址；到該信箱收信、輸入六位數。關閉頁面或換電腦可能需要從登入頁再取碼。收信失敗先檢查寄件服務的設定／垃圾郵件匣。
5. 再走「忘記密碼」：收到另一封信 → 重設 → 舊登入失效 → 新密碼可用。請勿把示範身份密碼當成校園帳號密碼。要回到課堂模式把 `CURRY_MAIL_MODE` 改回 `demo` 並重啟。
6. 兩套資料分別位於 `data/campus.sqlite` 與 `data/campus-school.sqlite`。正式模式沒有預建的示範人物；要示範真人交流需註冊至少兩個同意測試的帳號。本程式為本機課堂使用，沒有開放網際網路主機。

專案的測試收件站已驗證真正的加密 SMTP 交件與兩封信，不代表學校郵件伺服器已接受你們的寄件服務。[curl SMTP/SMTPS 說明](https://curl.se/docs/features.html)。

## iNCCU：不交出帳密、只挑課名

1. 在 [政大 iNCCU](https://i.nccu.edu.tw/) 登入，進校務系統內自己的歷年修課或所有成績查詢（[校方流程參考](https://aca.nccu.edu.tw/download/flowProcess/file/register/register22.pdf)）。本專案沒有代登入或校方專用 API。
2. 複製含「科目名稱」的欄名與幾列資料，貼入交流卡的匯入頁；也可選自己取得的 XLSX、CSV、TSV、HTML 表格。若是舊版二進位 XLS，請另存 XLSX 或複製表格；PDF 請改用表格資料。英文欄名 Course Name / Course Title 亦可。
3. 核對所選工作表、課名及筆數。表頭不相同或複製時沒有欄名，可打開「手動指定課名欄」選欄和起始列。重複課名只加入一次。最後只勾自己**已修過**的課，點「加入交流卡」，再完成合作偏好儲存。原表、學號及成績不送至伺服器。
4. 單機驗收使用 sample/ 內的合成 CSV、TSV、Excel。要勾選「校方實檔驗收」，請在自己的電腦使用一份自己的表格並核對結果。若要請人協助支援另一種版型，只需保留原本欄名、工作表名及兩列虛構內容，請抹去姓名、學號與成績。
