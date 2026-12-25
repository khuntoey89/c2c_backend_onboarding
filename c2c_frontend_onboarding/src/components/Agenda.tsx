import { Typography } from '@mui/material';
import { Row } from './ui';

const AGENDA = [
  ['08:30', 'พบ HR ที่จุดนัดพบ และแสดงรหัสเช็กอิน'],
  ['09:00', 'รับบัตรพนักงาน โน้ตบุ๊ก และอุปกรณ์'],
  ['10:00', 'รู้จักบริษัทและทีมของคุณ'],
  ['12:00', 'กินข้าวกับ Buddy'],
  ['13:30', 'คุยแผนงาน 30 วันแรกกับหัวหน้า'],
];

export const Agenda = () => AGENDA.map(([time, text]) => <Row key={time} sx={{ flexWrap: 'nowrap' }}><Typography sx={{ width: 56, flexShrink: 0, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{time}</Typography><Typography>{text}</Typography></Row>);
