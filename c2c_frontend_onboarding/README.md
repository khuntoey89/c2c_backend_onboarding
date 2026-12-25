# SUPALAI Onboarding: Frontend

หน้าเว็บ Next.js 16, React 19 และ MUI 7 ต้องเปิด [Backend](../c2c_backend_onboarding/README.md) ก่อน

```
npm install
npm run dev
```

เปิดที่ http://localhost:3001 ถ้า API ไม่ได้อยู่ที่ `http://127.0.0.1:5080` ให้ตั้ง `API_URL`

| โฟลเดอร์ | คือ |
|---|---|
| `src/app` | หน้าเว็บแยกตามบทบาท |
| `src/components` | ชิ้นส่วนหน้าจอ |
| `src/domain` | กติกาสำหรับแสดงผล API เป็นผู้ตัดสินเสมอ |
| `src/services` | จุดเดียวที่เรียก API |
| `src/data` | ข้อมูลเดโมต้นแบบ |

ตรวจด้วย `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` เทสต์อ่านไฟล์ใน `../c2c_backend_onboarding/contract` จึงต้องวางสองโฟลเดอร์ไว้ข้างกัน
