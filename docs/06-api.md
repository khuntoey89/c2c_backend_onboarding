# 6. API

ทุก endpoint ตรวจสิทธิ์ที่ server และตัดข้อมูลตาม [08-security](08-security.md) ข้อผิดพลาดตอบเป็น `{ "message": "..." }` ภาษาไทยที่แสดงให้ผู้ใช้ได้เลย

| รหัส | เมื่อ |
|---|---|
| 400 | ผิดกติกาหรือข้อมูลไม่ครบ |
| 401 | ยังไม่เข้าระบบ หมดเวลา หรือรหัสผิด |
| 403 | บทบาทนี้ทำไม่ได้ หรือคำขอไม่ได้มาจากหน้าเว็บของระบบ |
| 404 | ไม่มี หรือไม่มีสิทธิ์รู้ว่ามี |
| 409 | มีคนแก้ไปก่อนแล้ว |
| 429 | ส่งคำขอถี่เกินไป |

## Integration

| Method | Path | หน้าที่ |
|---|---|---|
| POST | `/api/integration/employees` | รับพนักงานใหม่ |
| GET | `/api/integration/employees/{manpowerId}` | ตรวจว่ารับแล้วหรือยัง |

Header: `X-Api-Key`

```json
{
  "manpowerId": "MP-2001",
  "name": "ชื่อ นามสกุล",
  "email": "demo2001@example.com",
  "phone": "0000000000",
  "orgUnit": "ฝ่ายขาย",
  "position": "ที่ปรึกษาการขาย",
  "employment": "พนักงานประจำ",
  "workplace": "office",
  "startDate": "2027-02-01"
}
```

ตอบ `201` เมื่อสร้างใหม่ และ `200` พร้อม `onboardingId` เดิมเมื่อ `manpowerId` ซ้ำ ถ้าข้อมูลผิดตอบ `400` พร้อมชื่อฟิลด์ คำขอที่ผ่าน API key และอ่านรูปแบบได้จะบันทึกใน `integration_events` ชื่อฟิลด์เป็นร่างที่ต้องตกลงกับทีม Manpower **[ยืนยัน]**

## เข้าระบบ

| Method | Path | หน้าที่ |
|---|---|---|
| POST | `/api/auth/login` | ทีมภายใน อีเมลกับรหัสผ่าน |
| POST | `/api/auth/otp`, `/api/auth/otp/verify` | พนักงานใหม่ครั้งต่อไป |
| POST | `/api/auth/logout` | ออกจากระบบ |
| GET | `/api/invitations/{token}` | ข้อมูลหน้าลิงก์เชิญ |
| POST | `/api/invitations/{token}/otp`, `/verify` | ยืนยันตัวตนครั้งแรก |

## อ่านข้อมูล

`GET /api/workspace` ส่งทุกอย่างที่ผู้ใช้เห็นได้ในครั้งเดียว: วันนี้ บทบาท พนักงานใหม่ หลักสูตร นโยบาย และการตั้งค่า แม่แบบส่งเฉพาะ HR ข้อมูลหน่วยงานส่งเฉพาะ HR กับหัวหน้า และเฉลยแบบทดสอบส่งเฉพาะ HR ถ้ามีหลายพันคนควรแยกเป็นรายการแบบแบ่งหน้า

## คำสั่ง

Path ที่ขึ้นต้นด้วย `…` ต่อจาก `/api/onboarding/{id}`

| Method | Path | ผู้ใช้ |
|---|---|---|
| PATCH | `/api/employees/{id}` | HR |
| PUT | `/api/employees/{id}/additional-info` | พนักงานใหม่ |
| POST | `…/open`, `…/confirm`, `…/cancel`, `…/invitation`, `…/tasks` | HR |
| PUT | `…/start-date` | HR |
| POST | `/api/onboarding/check-in` | HR |
| PATCH | `…/tasks/{task}` | ฝ่ายเจ้าของงาน |
| PUT | `…/buddy` | หัวหน้า |
| POST, DELETE | `…/teaching-sessions` | หัวหน้า |
| POST | `…/goals` | หัวหน้ามอบงาน |
| PUT, DELETE | `…/goals/{goal}` | หัวหน้า |
| POST | `…/goals/{goal}/updates` | พนักงานใหม่รายงาน (0, 25, 50, 75, 100) หัวหน้าตอบกลับ |
| POST | `…/goals/{goal}/decision` | หัวหน้ายืนยัน หรือให้ทำต่อพร้อมเหตุผล ปิดก่อนครบ 100% ได้เมื่อเขียนข้อความ |
| POST | `…/requests` | พนักงานใหม่ เลือกผู้รับ `manager` หรือ `hr` |
| POST | `…/requests/{request}/messages`, `…/close` | พนักงานใหม่และผู้รับ |
| PUT | `…/follow-ups/{day}/answers` | พนักงานใหม่ |
| PUT | `…/follow-ups/{day}/review` | หัวหน้า ให้ดาว 3 ด้าน บันทึก และสิ่งที่ควรทำต่อ |
| POST | `…/follow-ups/{day}/resolve` | HR |
| POST | `…/evaluation` | หัวหน้า |
| POST | `…/evaluation/confirm` | HR |
| POST, GET | `…/contract` | HR แนบ พนักงานใหม่เปิด |
| POST | `…/documents/{type}` | พนักงานใหม่ |
| GET | `…/documents/{type}` | เจ้าตัว HR และ Payroll เฉพาะสมุดบัญชี |
| PATCH | `…/documents/{type}/review` | HR |
| POST | `…/policies/{policy}/accept` | พนักงานใหม่ |
| POST | `…/courses/{course}/attempts` | พนักงานใหม่ |
| PUT, DELETE | `/api/checklist-templates/{id}` | HR |
| PUT, DELETE | `/api/courses/{id}` | HR เพิ่ม แก้ และลบ |
| PUT | `/api/settings` | HR |
| POST | `/api/policies/{id}/versions` | HR |

ไม่มีคำสั่งแก้สถานะตรง ๆ เพราะจะข้ามขั้นได้ สถานะคำนวณจากเหตุการณ์

`/api/demo/*` มีเฉพาะโหมดสาธิต: เข้าด้วยบทบาท เลื่อนวัน รับคนจำลอง และเริ่มใหม่

## งานเบื้องหลัง

| เมื่อ | ผู้รับ | เรื่อง |
|---|---|---|
| HR ยืนยันข้อมูล หรือส่งลิงก์ใหม่ | พนักงานใหม่ | ลิงก์เชิญ |
| ขอรหัส | พนักงานใหม่ | OTP |
| หลัง 08:00 ทุกวัน (เดโม: เมื่อเลื่อนวัน) | ทุกคนที่มีเรื่องค้าง | รวมเป็นฉบับเดียว |

อีเมลเขียนลง `notifications` พร้อมข้อมูลในครั้งเดียวกัน แล้ว `MailWorker` ส่งและลองใหม่สูงสุด 5 ครั้ง
