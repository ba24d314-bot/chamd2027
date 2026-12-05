# CHAMD2027 — Cloudflare Pages + Wire (QPay) v2

Энэ багц нь `wire.mn`-ийн `/v1/payment_intents` + `/v1/payment_intents/{id}/confirm` API-д бүрэн тааруулж шинэчлэгдсэн хувилбар юм. (`wrangler.toml`-ийг зориуд хассан тул Cloudflare Dashboard дээрх **Variables and secrets** болон **Bindings** зөрчилдөхгүй ажиллана.)

## Файлын бүтэц
```text
chamd2027-cloudflare-v2/
├── index.html                      # Үндсэн вэб (QPay UI + алдааны тодорхой харуулалт)
├── .dev.vars.example               # Локал туршилтын жишээ
├── .gitignore
└── functions/
    └── api/
        ├── create-invoice.js       # Wire PaymentIntent үүсгэх + confirm хийж QR авах
        ├── check-payment.js        # PaymentIntent status === "succeeded" шалгах
        └── webhook.js              # WirePayment-Signature шалгах webhook (сонголттой)
```

## Шинээр эхлүүлэх 4 алхам

### 1. GitHub репо руу оруулах
Шинэ **Private** GitHub репо нээгээд энэ хавтас **доторх** бүх файл, `functions/` хавтастайгаа хамт оруулна (`index.html` болон `functions/` яг репогийн root дээр байна).

### 2. Cloudflare Pages дээр холбох (**Workers биш, Pages!**)
1. **Workers & Pages → Create → Pages** ("Looking to deploy Pages? Get started") → **Import an existing Git repository**.
2. Репогоо сонгоно.
3. **Build command:** *(хоосон)*, **Build output directory:** `.` (эсвэл хоосон).
4. **Save and Deploy** дарна.

### 3. Variables болон KV Binding холбох
Pages төслийнхөө **Settings** хэсэгт:
1. **Variables and secrets** (Build биш, үндсэн хэсэгт) → **Secret** сонгоод:
   - `WIRE_SECRET_KEY` = `sk_live_...`
   - `WIRE_API_URL` = `https://api.wire.mn/v1`
   - *(Сонголттой)* `WIRE_WEBHOOK_SECRET` = `whsec_...`
2. **Bindings → + Add → KV namespace**:
   - Variable name: `ORDERS_KV`
   - KV namespace: өөрийн `ORDERS_KV`

### 4. Retry deployment + Шалгах
1. **Deployments** → сүүлийн deploy дээр `...` → **Retry deployment**.
2. `https://чиний-хаяг.pages.dev/api/check-payment` нээхэд `{"paid":false,"error":"Missing orderId"}` гэж гарвал Functions бүрэн ажиллаж байна.
3. Вэб дээрээ багц сонгоод QPay QR үүсгэж шалгана.
