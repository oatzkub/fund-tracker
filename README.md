# FundRadar — Sector Rotation & Crypto Trailing Stop

เว็บแอปสำหรับ:
- 📊 จัดกลุ่มกองทุนตาม Morningstar-style categories วัดผลรายเดือน
- 🔄 วิเคราะห์ว่า sector ไหนโตสุด โตนานกี่เดือน และ sector ไหนมักตามมา
- 💹 DCA Backtest — ซื้อ sector ที่โต ขายตอน sector เปลี่ยน
- 🔔 Trailing Stop 5/10/15% จาก Local High สำหรับ BTC ETH SOL BNB

---

## 🚀 Setup (Windows 11)

### 1. ติดตั้ง Node.js
```
https://nodejs.org/ → ดาวน์โหลด LTS version (20.x)
```

### 2. Clone และติดตั้ง
```bash
git clone https://github.com/YOUR_USERNAME/fund-sector-tracker
cd fund-sector-tracker
npm install
```

### 3. ตั้งค่า Environment
```bash
copy .env.example .env.local
# แก้ไข NEXT_PUBLIC_APP_URL ตามต้องการ
```

### 4. Run development
```bash
npm run dev
# เปิด http://localhost:3000
```

---

## 📦 Deploy บน Vercel

### วิธีที่ 1: Vercel CLI (แนะนำ)
```bash
npm i -g vercel
vercel login
vercel --prod
```

### วิธีที่ 2: GitHub Integration
1. Push code ขึ้น GitHub
2. ไปที่ https://vercel.com/new
3. Import repository
4. ตั้ง Environment Variables:
   - `NEXT_PUBLIC_APP_URL` = `https://your-app.vercel.app`
5. Click Deploy

---

## 🗂 Data Sources

| ข้อมูล | แหล่ง | ค่าใช้จ่าย |
|--------|--------|---------|
| Crypto prices | CoinGecko API | ฟรี (30 req/min) |
| Fund NAV | SEC Thailand API | ฟรี |
| Fund categories | Morningstar-style mapping (ใน code) | ฟรี |

### อยากได้ข้อมูลจริงจาก Morningstar?
1. สมัคร https://developer.morningstar.com/
2. ใส่ `MORNINGSTAR_API_KEY` ใน `.env.local`
3. แก้ `/app/api/funds/route.ts` ให้ดึงจาก Morningstar API แทน mock data

---

## 📁 Project Structure

```
fund-sector-tracker/
├── app/
│   ├── page.tsx              # Dashboard
│   ├── sectors/page.tsx      # Sector rotation + heatmap
│   ├── backtest/page.tsx     # DCA backtest engine
│   ├── crypto/page.tsx       # Trailing stop tracker
│   └── api/
│       ├── funds/route.ts    # Fund sector data
│       └── crypto/
│           ├── prices/       # Current prices
│           └── history/[coin]/ # OHLC + price history
├── lib/
│   ├── coingecko.ts         # CoinGecko API client
│   ├── sec-api.ts           # SEC Thailand + backtest engine
│   ├── fund-categories.ts   # Morningstar category mapping
│   └── utils.ts             # Helpers
└── vercel.json
```

---

## ⚙️ Tech Stack

- **Next.js 14** App Router — framework หลัก
- **TypeScript** — type safety
- **Tailwind CSS** — styling
- **Recharts** — charts และ heatmap
- **CoinGecko API** — crypto data (ฟรี)
- **SEC Thailand API** — fund data (ฟรี)

---

## ⚠️ Disclaimer

ข้อมูลในแอปนี้ใช้เพื่อการศึกษาเท่านั้น ไม่ใช่คำแนะนำการลงทุน
การลงทุนมีความเสี่ยง ผู้ลงทุนควรศึกษาข้อมูลก่อนตัดสินใจ
