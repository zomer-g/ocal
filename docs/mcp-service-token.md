# מפתח-שירות (Service Token) — עקיפת OAuth בין הגייטוויי לשרת ה-MCP של Ocal

מטרה: לאפשר לגייטוויי של "חיפוש רוחבי" לתשאל את `/mcp` של Ocal **בלי התחברות
Google אינטראקטיבית** — באמצעות סוד משותף (machine-to-machine). זהו נתיב **מקביל**
ל-OAuth, לא במקומו: משתמשי אנוש ממשיכים להתחבר ב-OAuth; הגייטוויי מזדהה כ"עקרון
שירות" עם מפתח סטטי.

```
Gateway ──  Authorization: Bearer <SECRET>  ──►  /mcp
             (אותו סוד מוגדר בשני הצדדים)         requireMcpAuth: אם הסוד תואם →
                                                  מדלג על אימות ה-JWT, מזריק apiUser שירות
```

## מה יושם בצד השרת (הריפו הזה)

1. **משתנה סביבה `MCP_SERVICE_TOKEN`** — נוסף ל-`server/src/config/env.ts`
   (ברירת מחדל ריקה => הנתיב כבוי לגמרי) ומוצהר ב-`render.yaml` עם `sync:false`.
   ב-`server/src/mcp/config.ts` הוא נחשף כ-`mcpServiceToken` (מקוצץ `.trim()`).

2. **בדיקת בייפס ב-`server/src/mcp/middleware/requireMcpAuth.ts`** — לפני
   `jwt.verify`, השוואה **timing-safe** מול הסוד. אם תואם → מזריק `req.apiUser`
   של עקרון השירות (`tier: 'service'`, `monthly_quota: null`, `client_id: null`)
   וקורא ל-`next()`.

3. **שורת `api_users` קבועה** (מיגרציה `034_service_gateway_api_user.ts`) עם מזהה
   קבוע `SERVICE_GATEWAY_USER_ID`. הכרחית כי `mcp_usage_events.api_user_id` הוא
   FK **NOT NULL** אל `api_users.id` — בלי שורה אמיתית, כל קריאת כלי של הגייטוויי
   הייתה נכשלת בלוג השימוש. המיגרציה גם מרחיבה את מגבלת ה-`tier` כדי לאפשר
   `'service'`, כך שתעבורת הגייטוויי ניתנת לזיהוי בדשבורדים.

הסוד עצמו לא נחשף באף תשובת API. השורה הזרועה אינרטית ללא `MCP_SERVICE_TOKEN`
(אין לה `google_id`, והבייפס כבוי כשהסוד ריק).

## הגדרה

הגדירו את **אותו ערך** בשני הצדדים: אצל הגייטוויי (כ-`MCP_TOKEN_OCAL` או
`MCP_SERVICE_TOKEN`) ואצל שרת Ocal (תמיד `MCP_SERVICE_TOKEN`, כי לשרת הזה יש רק
מקור אחד). שמרו רק ב-secrets (Render `sync:false` / `.env` שאינו בגיט) — לעולם לא
בקוד ולא בריפו.

## בדיקה (curl)

```bash
# ללא טוקן => 401 (ללא שינוי):
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://ocal.org.il/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# עם מפתח השירות => 200 + רשימת כלים (בייפס OAuth):
curl -s -X POST https://ocal.org.il/mcp \
  -H "Authorization: Bearer $MCP_SERVICE_TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

## שיקולי אבטחה

- **המפתח שווה-ערך לגישה מלאה** לשרת דרך ה-MCP. רוטציה = שינוי הערך בשני הצדדים,
  שמבטל מיד את הישן.
- **מכסה/לוגים**: העקרון `service-gateway` עוקף את הזרימה הרגילה של `api_users`,
  אך קריאות עדיין נרשמות תחת ה-UUID הקבוע שלו ב-`mcp_usage_events` (`tier: service`),
  כך שהשימוש נשאר עקיב.
