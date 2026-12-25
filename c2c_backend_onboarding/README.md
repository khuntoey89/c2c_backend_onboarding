# SUPALAI Onboarding: Backend

API .NET 10, PostgreSQL 17 และกล่องอีเมลจำลอง รันใน Docker ไม่ต้องติดตั้ง .NET

```
node scripts/setup-env.mjs
docker compose up -d --build --wait
```

คำสั่งแรกสร้าง `.env` และไม่ทับของเดิม อย่าลบ `.env` เพราะกุญแจในนั้นใช้เปิดข้อมูลที่เข้ารหัสไว้

| เปิดที่ | คือ |
|---|---|
| http://localhost:5080/api/health | API |
| http://localhost:8026 | อีเมลจำลอง |
| localhost:5434 | PostgreSQL |

| โฟลเดอร์ | คือ |
|---|---|
| `Onboarding.Api` | API, กติกา และ migration |
| `Onboarding.Tests` | เทสต์กับ PostgreSQL ชั่วคราว |
| `contract` | ข้อมูลเดโมและผลที่คาด ใช้ร่วมกับเทสต์ของ Frontend |

ตรวจด้วย `docker compose --profile test run --rm --build api-test`
