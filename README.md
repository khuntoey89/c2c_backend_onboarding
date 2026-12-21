# C2C Onboarding Backend (.NET 10 + PostgreSQL)

Backend REST API สำหรับระบบ **C2C Onboarding** (เส้นทางพนักงานใหม่ 119 วัน 5 ช่วง พร้อม **Boarding Pass & Pulse Check**, **HR Single-Screen Overview**, **Supervisor Probation Evaluation** และ **Mock Manpower Integration**)

## Tech Stack
- **.NET 10** (ASP.NET Core Web API)
- **Entity Framework Core 10** + **PostgreSQL 16** (`snake_case` naming convention)
- **Scalar OpenAPI UI** สำหรับทดสอบ API

## วิธีรันในเครื่อง (Local Development)

1. เปิด PostgreSQL ด้วย Docker (พอร์ต `5433` เพื่อไม่ชนกับ Postgres เดิมบนพอร์ต `5432`):
   ```powershell
   docker compose up -d
   ```

2. รัน Backend API:
   ```powershell
   dotnet run
   ```

3. เปิดหน้าเอกสารและทดสอบ API (Scalar UI):
   - `http://localhost:5129/scalar/v1`

## กลุ่ม Endpoints หลัก
- **Manpower Integration (`X-API-Key: c2c-manpower-demo-key`)**
  - `POST /api/integrations/manpower/new-hires` — รับข้อมูลพนักงานใหม่จาก Manpower และ Auto-seed เอกสาร 8 อย่าง, Readiness Tasks, ปฐมนิเทศ และสวัสดิการ 5 รายการ
  - `GET /api/integrations/manpower/headcounts` — ดูสถานะอัตรากำลัง (Mock Manpower)
- **Demo Control Bar**
  - `POST /api/v1/demo/simulate-manpower-handoff` — จำลอง Manpower ส่งตัว "ปาล์ม" เข้ามา
  - `PATCH /api/v1/demo/cases/{caseId}/time-travel` — จำลองการเลื่อนเวลา (`-14`, `-7`, `1`, `15`, `112`, `119`)
  - `POST /api/v1/demo/reset` — รีเซ็ตข้อมูลเดโม
- **New Hire (`/api/v1/new-hire/*`)** — Boarding Pass, Invite Link, Mock Upload เอกสาร 8 รายการ, ปฐมนิเทศ, สวัสดิการ, Pulse Check
- **HR (`/api/v1/hr/*`)** — Overview Dashboard, อนุมัติเอกสาร, อัปเดต Checklist ความพร้อม (IT / ธุรการ / Buddy), รับทราบ Pulse Alert
- **Supervisor (`/api/v1/supervisor/*`)** — ดูพนักงานใหม่ในทีม, ประเมินผ่านทดลองงาน 4 หัวข้อ (Day 119) และอัปเดตอัตรากำลังกลับ Manpower
