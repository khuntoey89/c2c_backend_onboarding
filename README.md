# SUPALAI Onboarding

ดูแลพนักงานใหม่ตั้งแต่ 14 วันก่อนเริ่มงานจนผ่านทดลองงานวันที่ 119 ข้อมูลทั้งหมดสมมติขึ้น อย่าใช้เอกสารจริง

## เปิดระบบ

ต้องมี Node.js และ Docker Desktop ที่เปิดอยู่ ไม่ต้องติดตั้ง .NET

```
git clone https://github.com/khuntoey89/c2c_backend_onboarding.git
cd c2c_backend_onboarding
npm run system
```

เคยโคลนไว้แล้ว ให้ดูหัวข้อ [เคยใช้เวอร์ชันก่อนหน้า](#เคยใช้เวอร์ชันก่อนหน้า)

คำสั่งนี้ติดตั้งแพ็กเกจ สร้าง `.env` ครั้งแรก เปิด Backend แล้วเปิด Frontend รันจากโฟลเดอร์หลัก

## โฟลเดอร์

| โฟลเดอร์ | คือ | เปิดเฉพาะส่วนนี้ |
|---|---|---|
| [`c2c_frontend_onboarding`](c2c_frontend_onboarding/README.md) | หน้าเว็บ Next.js, React, MUI | `npm run frontend` |
| [`c2c_backend_onboarding`](c2c_backend_onboarding/README.md) | API .NET 10, PostgreSQL, อีเมลจำลอง, `.env` และเทสต์ | `npm run backend` |
| `docs` | เอกสารออกแบบทั้งระบบ | |
| `google-site` | สื่อสำหรับ Google Site ภาพหน้าจอยังเป็นเวอร์ชันก่อนหน้า | |

| เปิดที่ | คือ |
|---|---|
| http://localhost:3001 | เว็บ |
| http://localhost:8026 | กล่องอีเมลจำลอง ดูลิงก์เชิญและ OTP |

- **เข้าแบบสาธิต:** กดเลือกบทบาทในหน้าแรก
- **เข้าด้วยรหัสผ่าน:** `hr@`, `manager@`, `it@`, `ga@`, `payroll@`, `training@`, `safety@` ตามด้วย `example.com` รหัสผ่านคือ `DEMO_PASSWORD` ในไฟล์ `c2c_backend_onboarding/.env` ที่สร้างให้ครั้งแรก
- **โหมดสาธิต** มุมขวาล่าง: สลับบทบาท เลื่อนวัน และเริ่มข้อมูลใหม่

หยุด API และฐานข้อมูลโดยเข้าโฟลเดอร์ `c2c_backend_onboarding` แล้วรัน `docker compose stop` ข้อมูลยังอยู่ ส่วน `docker compose down -v` ลบข้อมูลทั้งหมด

## เคยใช้เวอร์ชันก่อนหน้า

โค้ดชุดนี้เป็นชุดหลัก แทน `src`, `tests` และ `docker-compose.yml` เดิมที่โฟลเดอร์หลัก

1. ปิดระบบเดิม**ก่อน** pull: รัน `docker compose stop` ที่โฟลเดอร์หลัก
2. commit งานที่ค้างไว้ใน branch ของตัวเอง แล้ว `git switch main` และ `git pull`
3. รัน `npm run system`

ฐานข้อมูลของสองเวอร์ชันแยกกัน ข้อมูลเดิมไม่ถูกลบและไม่ถูกย้ายมา โค้ดเดิมดูได้ที่ commit `6ee3488`

## ตรวจสอบ

```
npm test
npm run lint
npm run typecheck
npm run build
npm run test:api
```

`test:api` ทดสอบ API กับ PostgreSQL ชั่วคราวใน Docker ไม่แตะข้อมูลที่ใช้อยู่ เสร็จแล้วปิดฐานข้อมูลทดสอบในโฟลเดอร์ `c2c_backend_onboarding` ด้วย `docker compose --profile test rm -sf test-db`

เอกสารออกแบบ: [docs/system-design.md](docs/system-design.md)
