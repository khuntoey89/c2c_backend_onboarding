# 4. Architecture

```mermaid
flowchart LR
  B[เบราว์เซอร์] --> FE[Next.js 16 + MUI 7 :3001]
  FE -->|ส่งต่อ /api| API[.NET 10 API :5080]
  API --> DB[(PostgreSQL :5434)]
  API --> FS[(volume เก็บไฟล์)]
  JOB[MailWorker ใน API] --> DB
  JOB --> MAIL[SMTP / Mailpit :8026]
  MP[ระบบ Manpower] -->|API key| API
  DB -.->|ผลทดลองงาน รอส่ง| MP
```

เบราว์เซอร์คุยกับที่อยู่เดียว cookie จึงเป็นของเว็บนี้และไม่ต้องเปิด CORS

## โค้ด

แยกเป็น `c2c_frontend_onboarding/` และ `c2c_backend_onboarding/` แต่ละฝั่งสร้างและทดสอบแยกกันได้

| ที่ | หน้าที่ |
|---|---|
| `c2c_backend_onboarding/Onboarding.Api/Domain` | กติกา สถานะ การแจ้งเตือน และการตัดข้อมูลตามสิทธิ์ (`Visibility.cs`) |
| `c2c_backend_onboarding/Onboarding.Api/Services` | คำสั่งทั้งหมด การเข้าระบบ อีเมล ไฟล์ และ Manpower |
| `c2c_backend_onboarding/Onboarding.Api/Endpoints` | ที่อยู่ API |
| `c2c_frontend_onboarding/src/services` | จุดเดียวที่หน้าเว็บเรียก API |
| `c2c_frontend_onboarding/src/domain` | กติกาชุดเดียวกันสำหรับแสดงผลทันที API เป็นผู้ตัดสินเสมอ |
| `c2c_backend_onboarding/contract/` | ข้อมูลเดโมและผลที่คาด ใช้ทดสอบทั้งสองฝั่งให้กติกาตรงกัน |

แก้กติกาหรือข้อมูลเดโมแล้วรัน `npm --prefix c2c_frontend_onboarding test -- -u` จากนั้น `npm run test:api` ถ้า C# ยังไม่ตรงจะไม่ผ่าน

## การตัดสินใจ

- **ไม่แตะ `spl_c2c_core_business`** เพราะใช้ร่วมหลายระบบ รายชื่อหน่วยงาน อัตรากำลัง และ Buddy จึงอยู่ใน `settings` คีย์ `directory` ไปก่อน **[ยืนยัน]**
- **พนักงานใหม่ใช้ลิงก์เชิญกับ OTP** เพราะยังไม่มีบัญชีบริษัทก่อนวันเริ่มงาน **[ยืนยัน]**
- **เป็นชุดหลักใน repo ของทีม** แทนระบบเดิมใน `src` และ `tests` โมเดลข้อมูลต่างกัน จึงใช้ฐานข้อมูลแยก และไม่ย้ายข้อมูลเดิมมา

## สิ่งที่ยังไม่มี

| เรื่อง | รออะไร |
|---|---|
| SSO (Authentik) | ข้อมูล client จากบริษัท ตอนนี้ใช้อีเมลกับรหัสผ่าน |
| หน้าจัดการบัญชีทีมภายใน | มากับ SSO นอกโหมดสาธิตมีเฉพาะบัญชี HR แรก |
| ส่งผลทดลองงานให้ Manpower | ที่อยู่ API ปลายทาง ตอนนี้เก็บใน `integration_events` สถานะ `pending` |
| สแกนไวรัส และสำรองข้อมูล | ระบบของบริษัท |

## เปิดใช้นอกโหมดสาธิต

ตั้ง `ASPNETCORE_ENVIRONMENT=Production`, `Demo__Enabled=false`, `App__BootstrapHrEmail`, `App__BootstrapHrPassword`, `App__WebUrl` เป็น https และค่า `Smtp__*` จริง ใส่ `Options=-c jit=off` ใน `ConnectionStrings__Default` ด้วย ไม่อย่างนั้นการโหลดข้อมูลช้าราว 3 วินาที ระบบไม่ยอมเริ่มถ้าเปิดโหมดสาธิตใน Production
