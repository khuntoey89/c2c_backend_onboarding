import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
// สร้าง .env ครั้งแรกเท่านั้น ไม่ทับของเดิม เพราะกุญแจเดิมใช้เปิดข้อมูลที่เข้ารหัสไว้
if (existsSync('.env')) console.log('มี .env อยู่แล้ว');
else {
  const values = {
    DB_PASSWORD: randomBytes(18).toString('hex'), ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    MANPOWER_API_KEY: randomBytes(24).toString('hex'), DEMO_PASSWORD: `Demo-${randomBytes(6).toString('hex')}`,
  };
  writeFileSync('.env', readFileSync('.env.example', 'utf8').replace(/^(\w+)=$/gm, (line, key) => `${key}=${values[key] ?? ''}`));
  console.log('สร้าง .env แล้ว รหัสผ่านบัญชีเดโมอยู่ที่ DEMO_PASSWORD');
}
