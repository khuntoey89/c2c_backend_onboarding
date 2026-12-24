# เอกสารเทคนิค

สำหรับนักพัฒนาและผู้ดูแลระบบ ถ้าต้องการแค่รันและลองใช้ ดู [README](../README.md)

1. [สถาปัตยกรรม](#1-สถาปัตยกรรม)
2. [ความสามารถหลัก](#2-ความสามารถหลัก)
3. [ไอเดียต่อยอด](#3-ไอเดียต่อยอด)
4. [ความปลอดภัยและ PDPA](#4-ความปลอดภัยและ-pdpa)
5. [การขึ้น production](#5-การขึ้น-production)
6. [API](#6-api)
7. [รันเทสต์](#7-รันเทสต์)
8. [ข้อจำกัดที่ทราบ](#8-ข้อจำกัดที่ทราบ)

---

## 1. สถาปัตยกรรม

```
Manpower ──(POST /api/integrations/manpower/events, X-Api-Key [+HMAC])──▶ Onboarding API ──▶ PostgreSQL
    ▲                                                                      │  ├─ ไฟล์แนบ (private volume หรือ MinIO)
    └──────(hire.probation_passed ผ่าน outbox + retry)──────────────────────┘  └─ SMTP (Mailpit ใน dev)
Browser ──▶ Next.js (same-origin /api proxy, httpOnly cookie) ──▶ Onboarding API
```

| โฟลเดอร์ | เทคโนโลยี |
|---|---|
| `c2c_backend_onboarding` | .NET 10 Web API, PostgreSQL, background jobs, docker-compose ของทั้งระบบ |
| `c2c_frontend_onboarding` | Next.js 16 + MUI 7: หน้าพนักงาน และพอร์ทัลพนักงานใหม่ (mobile-first) |

Backend แบ่งชั้นแบบ Clean Architecture

| ชั้น | หน้าที่ |
|---|---|
| `src/Onboarding.Domain` | Entities, state machine ของเคสและงาน, DueDateCalculator, DependencyGraph, JourneyStops |
| `src/Onboarding.Application` | CaseEngine (รับ event), TaskGenerator (แม่แบบ → งาน), AccessPolicy, บริการของทุกหน้า, อีเมลธีมศุภาลัย |
| `src/Onboarding.Infrastructure` | EF Core 10 + Npgsql (snake_case), migrations, seed, MinIO/Local storage, MailKit, BackgroundServices |
| `src/Onboarding.Api` | Controllers, JWT cookie session, dev-login / Authentik OIDC / magic link, ProblemDetails, OpenAPI |
| `tests/` | UnitTests (กฎของ domain) และ IntegrationTests (WebApplicationFactory + PostgreSQL จริง) |

**ไม่แตะ schema ของ `spl_c2c_core_business`** ระบบคุยกับ Manpower ผ่าน API เท่านั้น และมีฐานข้อมูล `c2c_onboarding` ของตัวเอง

บริการที่เปิดในเครื่อง dev (พอร์ตเริ่มต้น): เว็บ 3000, API 8080 (Swagger ที่ `/swagger`, Scalar ที่ `/scalar`), Mailpit 8025, PostgreSQL 5433

---

## 2. ความสามารถหลัก

### รับ event จาก Manpower

รับ 4 แบบ: `hire.confirmed`, `hire.start_date_changed`, `hire.updated`, `hire.cancelled` และบันทึกทุก event ก่อนประมวลผล

| กรณี | ผล |
|---|---|
| ส่ง `eventId` เดิมซ้ำ | ตอบ 200 และไม่ทำซ้ำ |
| event เก่ากว่าที่เคยรับ | บันทึกไว้ แต่ไม่นำไปใช้ |
| คนเดิมแต่ `eventId` ใหม่ | ตอบ 409 |
| API key ผิด | ตอบ 401 |

### แม่แบบงาน

- เลือกตามประเภทการจ้าง หน่วยงาน และสำนักงาน/ไซต์ โดยรวมหลายแม่แบบได้
- ถ้าไม่มีแม่แบบที่ตรง ใช้แม่แบบกลางและแจ้ง HR
- ลากเรียงลำดับและดูตัวอย่างก่อนใช้ได้
- แก้แม่แบบแล้วไม่กระทบเคสเดิม

### ผู้รับผิดชอบและวันครบกำหนด

- งานของทีมส่งให้คนที่มีงานค้างน้อยที่สุด
- หัวหน้ามาจากข้อมูล Manpower ถ้าไม่พบจะส่งงานให้ HR และขึ้นธงเตือน
- วันครบกำหนดนับจากวันเริ่มงาน ถ้าตรงเสาร์-อาทิตย์จะเลื่อนเป็นวันทำการก่อนหน้า
- ถ้าวันครบกำหนดผ่านไปแล้ว ใช้วันนี้แทนและติดป้าย "ด่วน"
- เมื่อเลื่อนวันเริ่มงาน คำนวณใหม่เฉพาะงานที่ยังไม่เสร็จ

### สถานะเคส

| สถานะ | เมื่อไร |
|---|---|
| `PREBOARDING` | สร้างเคสแล้ว ยังไม่ถึงวันเริ่มงาน |
| `IN_PROGRESS` | ถึงวันเริ่มงาน |
| `COMPLETED` | ครบ 30 วันและงานในช่วงนั้นเสร็จ |
| `CANCELLED` | ยกเลิก งานค้างถูกยกเลิกและแจ้งผู้เกี่ยวข้อง |

### พอร์ทัลพนักงานใหม่

เข้าด้วย magic link (ลิงก์เข้าระบบทางอีเมล) มี:

- Boarding Pass นับถอยหลัง เส้นทาง 5 จุดแวะ และแผนที่วันแรก
- สิ่งที่ทีมกำลังเตรียมให้ อัปเดตตามจริง
- ข้อมูลหัวหน้าและบัดดี้
- ไทม์ไลน์สวัสดิการ "เริ่มใช้ได้เมื่อไร"
- ฟอร์มทีละขั้น บันทึกร่างได้ พร้อมความยินยอม PDPA
- ปฐมนิเทศบทสั้น และแบบสอบถาม

### แดชบอร์ด HR

- เคสที่กำลัง onboard และเคสที่ Day-1 ยังไม่พร้อม
- งานเลยกำหนดตามทีม และความเร็วปิดงานของแต่ละทีม
- กราฟความรู้สึกน้องใหม่ตามจุดแวะ และเสียงที่ต้องรับฟัง

---

## 3. ไอเดียต่อยอด

- **Day-1 Ready:** งานสำคัญของวันแรก (Notebook อีเมล บัตร ที่นั่ง) ต้องเสร็จครบ ถ้าเหลือ 2 วันแล้วยังไม่ครบ ระบบแจ้งหัวหน้าและ HR
- **ด่านความปลอดภัยไซต์:** พนักงานไซต์ต้องผ่านอบรม จป. และรับ PPE ก่อนจึงเป็น "Site Ready"
- **งานรองานก่อนหน้า:** เช่น ทำบัตรพนักงานต้องรอน้องอัปโหลดรูป งานจะถูกล็อก และระบบส่งอีเมลเมื่อปลดล็อก ตอนบันทึกแม่แบบจะตรวจว่างานไม่รอกันเป็นวงกลม

### ดูแลต่อจนครบทดลองงาน

- **วันที่ 119:** เตือนหัวหน้าล่วงหน้า 7 วัน ประเมิน 4 ด้าน ถ้าผ่านจะส่ง `hire.probation_passed` กลับ Manpower ผ่าน outbox (ลองใหม่ที่ 1/5/30 นาที)
- **ความรู้สึก:** pulse check ทุกจุดแวะ และแบบสอบถาม 7/30 วัน ถ้าคะแนน ≤ 2 แจ้ง HR และหัวหน้าทันที
- **การแจ้งเตือน:** อีเมลนับถอยหลัง D-7, สรุปงานรายวัน 08:00 และแจ้ง HR เมื่องานเลยเกิน 3 วัน

---

## 4. ความปลอดภัยและ PDPA

**ข้อมูลส่วนบุคคล**
- ไม่เก็บเลขบัตรประชาชน
- สำเนาบัตรและสมุดบัญชีเห็นเฉพาะ HR การเงิน และเจ้าของ
- สมุดบัญชีลบอัตโนมัติเมื่องานตั้งค่าเงินเดือนเสร็จ
- เคสที่ยกเลิกถูกลบข้อมูลส่วนบุคคลหลัง 90 วัน (`RETENTION_CANCELLED_DAYS`)
- ข้อมูลเดโมเป็นบุคคลสมมติทั้งหมด (`@example.com`)

**สิทธิ์การเข้าถึง**
- ตรวจสิทธิ์ที่ backend ทุก endpoint และกรองทุก query
- พนักงานใหม่ A เปิดเคสของ B จะได้ 404
- ทีม IT เห็นงานของทีม แต่ไม่เห็นข้อมูลเคส

**Magic link**
- ใช้ครั้งเดียว อายุ 15 นาที เก็บเฉพาะ SHA-256 hash
- session 7 วันใน httpOnly cookie
- จำกัด 5 ครั้งต่อชั่วโมงต่ออีเมล
- ตอบเหมือนกันทุกกรณี ไม่เปิดเผยว่ามีอีเมลในระบบไหม

**ไฟล์แนบ**
- ไม่เกิน 10 MB รับ PDF/JPG/PNG โดยตรวจชนิดจากเนื้อไฟล์ (magic bytes)
- ชื่อไฟล์ในที่เก็บเป็น UUID อยู่ใน private bucket
- ลิงก์ดาวน์โหลดลงลายเซ็น อายุ 5 นาที

**การบันทึกและความลับ**
- มี audit log ทุกการเปลี่ยนแปลง ไม่บันทึกเนื้อหาไฟล์หรือ token
- secret ทั้งหมดอยู่ใน environment variable **ห้าม commit `.env`** ให้ใช้ `.env.example` เป็นตัวอย่าง

---

## 5. การขึ้น production

คัดลอก `.env.example` เป็น `.env` เปลี่ยนรหัสและ key ทุกค่า แล้วตั้งค่าเหล่านี้

| ตัวแปร | ค่า |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Production` |
| `DEV_LOGIN_ENABLED` | `false` |
| `DEV_TOOLS` | `false` |
| `SECURE_COOKIES` | `true` |

เมื่อตั้งแล้ว การเข้าระบบแบบเลือกโรล จำลอง Manpower และเดินเวลาจะตอบ 404 พนักงานต้องเข้าผ่าน Authentik SSO จึงต้องตั้ง `AUTHENTIK_*` ด้วย

ไฟล์แนบเก็บใน Docker volume เป็นค่าเริ่มต้น ถ้าจะใช้ที่เก็บแบบ S3 ให้ตั้ง `STORAGE_PROVIDER=Minio` กับ `MINIO_IMAGE` แล้วรันด้วย `--profile minio`

---

## 6. API

ตารางนี้เป็นสรุป ดูครบที่ Swagger

| Method | Path | ใครใช้ |
|---|---|---|
| POST | `/api/integrations/manpower/events` | Manpower (X-Api-Key) |
| GET/PATCH | `/api/cases`, `/api/cases/{id}` | HR, หัวหน้า, บัดดี้ (ตามสิทธิ์) |
| POST | `/api/cases/{id}/cancel`, `/tasks`, `/probation-evaluation` | HR / หัวหน้า |
| PUT | `/api/cases/{id}/buddy` | HR / หัวหน้า |
| GET | `/api/cases/{id}/timeline` | ผู้มีสิทธิ์ดูเคส |
| GET/PATCH | `/api/tasks/mine`, `/api/tasks/{id}` | ทุกทีม |
| POST/GET | `/api/tasks/{id}/attachments`, `/api/attachments/{id}` | ผู้รับผิดชอบงาน |
| GET/PUT/POST | `/api/newhire/me`, `/profile`, `/surveys`, `/orientation` | พนักงานใหม่ |
| GET/POST/PUT | `/api/templates`, `/api/templates/{id}/preview` | HR |
| GET | `/api/dashboard/summary` | HR |
| GET/POST/DELETE | `/api/team-members` | HR |
| GET | `/api/directory` | HR |
| POST | `/api/auth/magic-link`, `/api/auth/magic-link/verify`, `/api/auth/dev-login`, `/api/auth/logout` | ทุกคน |
| GET | `/api/me` | ทุกคน |
| — | `/api/dev/*` (จำลอง Manpower, รันงานประจำวัน, เดินเวลา) | HR เฉพาะ dev |

---

## 7. รันเทสต์

มี unit test 22 ข้อ และ integration test 9 ข้อที่ใช้ PostgreSQL จริง

```powershell
docker compose --profile test run --rm api-tests
```

---

## 8. ข้อจำกัดที่ทราบ

- Manpower ยังไม่ส่ง `workLocationType` ถ้าไม่มี ระบบถือเป็นสำนักงาน และ HR เปลี่ยนในหน้าเคสได้
- Authentik SSO ต้องตั้งค่า `AUTHENTIK_*` เอง ถ้าว่าง หน้าเข้าระบบใช้การเลือกโรลแบบเดโม
- ยังไม่นับวันหยุดนักขัตฤกษ์ เลื่อนเฉพาะเสาร์-อาทิตย์
- โลโก้ในเว็บวาดด้วยตัวอักษร ไม่ได้ใช้ไฟล์โลโก้ทางการ
