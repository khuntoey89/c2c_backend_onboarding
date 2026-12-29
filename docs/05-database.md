# 5. Database

PostgreSQL 17 จำนวน 27 ตาราง สร้างจาก migration ใน `c2c_backend_onboarding/Onboarding.Api/Data/Migrations` แผนภาพนี้ถอดจาก migration โดยตรง

| กลุ่ม | ตาราง |
|---|---|
| พนักงาน | `employees`, `onboarding_records`, `employee_additional_info` |
| งาน | `checklist_templates`, `checklist_items`, `onboarding_tasks`, `task_assignments` |
| เอกสารและอบรม | `employee_documents`, `training_courses`, `training_records`, `policies`, `policy_acceptances` |
| ติดตามผล | `follow_ups`, `teaching_sessions`, `goals`, `goal_updates`, `support_requests`, `request_messages`, `probation_evaluations` |
| การเข้าระบบ | `users`, `sessions`, `login_codes`, `invitations` |
| สนับสนุน | `notifications`, `audit_logs`, `integration_events`, `settings` |

```mermaid
erDiagram
  checklist_templates ||--o{ checklist_items : ""
  employees ||--o{ onboarding_records : ""
  onboarding_records ||--o{ audit_logs : ""
  onboarding_records ||--o{ employee_additional_info : ""
  onboarding_records ||--o{ employee_documents : ""
  onboarding_records ||--o{ follow_ups : ""
  onboarding_records ||--o{ goals : ""
  goals ||--o{ goal_updates : ""
  onboarding_records ||--o{ support_requests : ""
  goals |o--o{ support_requests : ""
  support_requests ||--o{ request_messages : ""
  onboarding_records ||--o{ invitations : ""
  onboarding_records ||--o{ onboarding_tasks : ""
  onboarding_records ||--o{ policy_acceptances : ""
  policies ||--o{ policy_acceptances : ""
  onboarding_records ||--o{ probation_evaluations : ""
  onboarding_records ||--o{ teaching_sessions : ""
  onboarding_records ||--o{ training_records : ""
  training_courses ||--o{ training_records : ""
  onboarding_records ||--o{ users : ""
  onboarding_tasks ||--o{ task_assignments : ""
  users ||--o{ login_codes : ""
  users ||--o{ sessions : ""

  checklist_templates {
    text id PK
    text name
    text org_unit
    text position
    int revision
    timestamptz created_at
  }
  employees {
    text id PK
    text manpower_id
    text name
    text email
    text phone
    text position
    text org_unit
    character varying(20) workplace
    text location
    text employment
    text manager_name
    date start_date
  }
  integration_events {
    uuid id PK
    text direction
    text type
    text reference
    jsonb payload
    text status
    text error "ว่างได้"
    timestamptz created_at
  }
  notifications {
    uuid id PK
    text dedupe_key
    text recipient
    text subject
    text body_enc
    timestamptz created_at
    timestamptz sent_at "ว่างได้"
    int attempts
    text error "ว่างได้"
  }
  policies {
    text id PK
    int version PK
    text title
    text_array body
    date published_on
  }
  settings {
    text key PK
    jsonb value
  }
  training_courses {
    text id PK
    text title
    int minutes
    text_array content
    jsonb quiz
    int revision
    int position
    character varying category
    text_array org_units
    text video_url "ว่างได้"
    date archived_on "ว่างได้"
  }
  checklist_items {
    text template_id PK, FK
    text key PK
    int position
    character varying(20) department
    text title
    int offset
    character varying(20) stage
    boolean site_only
    boolean training
    text course_id "ว่างได้"
    boolean active
  }
  onboarding_records {
    text id PK, FK
    text buddy "ว่างได้"
    text check_in_code
    date received_on
    date opened_on "ว่างได้"
    date reviewed_on "ว่างได้"
    date checked_in_on "ว่างได้"
    character varying(20) result "ว่างได้"
    date closed_on "ว่างได้"
    date cancelled_on "ว่างได้"
    text template_id "ว่างได้"
    text contract_name "ว่างได้"
    text contract_key "ว่างได้"
  }
  audit_logs {
    bigint id PK
    text case_id FK "ว่างได้"
    date on
    timestamptz at
    uuid user_id "ว่างได้"
    text by
    text text
  }
  employee_additional_info {
    text case_id PK, FK
    text nickname
    text address_enc
    text emergency_name_enc
    text emergency_phone_enc
    text bank_account_enc
    text shirt_size
    text shoe_size
    text car_plate
  }
  employee_documents {
    uuid id PK
    text case_id FK
    character varying(20) type
    int revision
    character varying(20) status
    text file_name "ว่างได้"
    text file_key "ว่างได้"
    text reason "ว่างได้"
    date reviewed_on "ว่างได้"
    uuid reviewed_by "ว่างได้"
    timestamptz uploaded_at "ว่างได้"
  }
  follow_ups {
    text case_id PK, FK
    int day PK
    int clarity "ว่างได้"
    int support "ว่างได้"
    int belonging "ว่างได้"
    int adapt "ว่างได้"
    int autonomy "ว่างได้"
    int satisfaction "ว่างได้"
    text_array areas
    text suggestion "ว่างได้"
    text issue "ว่างได้"
    date issue_resolved_on "ว่างได้"
    date answered_on "ว่างได้"
    text manager_note "ว่างได้"
    date noted_on "ว่างได้"
    int results "ว่างได้"
    int quality "ว่างได้"
    int independence "ว่างได้"
    text next_step "ว่างได้"
  }
  goals {
    uuid id PK
    text case_id FK
    int day
    text title
    text detail "ว่างได้"
    date set_on
    date due
    int progress
    character varying(20) status
    date confirmed_on "ว่างได้"
  }
  goal_updates {
    uuid id PK
    uuid goal_id FK
    character varying by
    date on
    timestamptz at
    int progress
    text text
    text blocked "ว่างได้"
    text next "ว่างได้"
  }
  support_requests {
    uuid id PK
    text case_id FK
    character varying kind
    character varying recipient
    uuid goal_id "ว่างได้"
    date opened_on
    timestamptz opened_at
    date closed_on "ว่างได้"
  }
  request_messages {
    uuid id PK
    uuid request_id FK
    character varying by
    date on
    timestamptz at
    text text_enc "เข้ารหัส"
  }
  invitations {
    uuid id PK
    text case_id FK
    text token_hash
    text token_enc
    timestamptz created_at
    date accepted_on "ว่างได้"
    timestamptz revoked_at "ว่างได้"
  }
  onboarding_tasks {
    text case_id PK, FK
    text key PK
    character varying(20) department
    text title
    int offset
    character varying(20) stage
    boolean training
    text course_id "ว่างได้"
    date due
    character varying(20) status
    text blocked_reason "ว่างได้"
    date done_on "ว่างได้"
    int position
  }
  policy_acceptances {
    text case_id PK, FK
    text policy_id PK, FK
    int version PK, FK
    date accepted_on "ว่างได้"
  }
  probation_evaluations {
    text case_id PK, FK
    boolean goals
    boolean learning
    boolean teamwork
    boolean discipline
    text comment
    boolean recommend_pass
    date submitted_on
  }
  teaching_sessions {
    uuid id PK
    text case_id FK
    date date
    text topic
    text trainer
  }
  training_records {
    text case_id PK, FK
    text course_id PK, FK
    int attempt PK
    int course_revision
    int score
    int total
    boolean passed
    date on
  }
  users {
    uuid id PK
    text email
    text name
    character varying(20) role
    character varying(20) department "ว่างได้"
    text_array org_units
    text case_id FK "ว่างได้"
    text password_hash "ว่างได้"
    int failed_logins
    timestamptz locked_until "ว่างได้"
  }
  task_assignments {
    uuid id PK
    text case_id FK
    text task_key FK
    uuid user_id
    text assignee_name
    timestamptz assigned_at
    timestamptz ended_at "ว่างได้"
  }
  login_codes {
    uuid id PK
    uuid user_id FK
    text code_hash
    timestamptz created_at
    timestamptz expires_at
    int attempts
    timestamptz used_at "ว่างได้"
  }
  sessions {
    text token_hash PK
    uuid user_id FK
    timestamptz created_at
    timestamptz expires_at
  }
```

## หลักการ

- **ไม่เก็บสถานะและความคืบหน้า** เก็บเหตุการณ์จริง (เปิดดู ยืนยัน เช็กอิน ปิดผล) แล้วคำนวณ ค่าจึงไม่ขัดกันเอง
- **วันที่ทางธุรกิจเป็น `date`** เช่น วันเช็กอิน เพราะนับเป็นวันตามเวลาไทย ส่วนเวลาจริงของระบบเป็น `timestamptz`
- **ห้ามซ้ำ** ที่ `employees.manpower_id` กันคนซ้ำเมื่อ Manpower ส่งซ้ำ
- **เก็บประวัติเป็นแถวใหม่** ทั้งเอกสารแต่ละครั้งที่ส่ง นโยบายแต่ละเวอร์ชัน แบบทดสอบแต่ละครั้ง และผู้รับผิดชอบงาน
- **คอลัมน์ที่ลงท้าย `_enc`** เข้ารหัสด้วย AES-GCM ก่อนเก็บ กุญแจอยู่นอกฐานข้อมูล
- **`audit_logs` เพิ่มได้อย่างเดียว** trigger ปฏิเสธการแก้และลบ
- **แก้พร้อมกัน** ข้อมูลรายคนใช้การล็อกแถว ส่วนแม่แบบและหลักสูตรใช้ `revision` คนที่บันทึกทีหลังจะได้รับแจ้งให้โหลดใหม่
