"use client";
import { Box, Card, Tooltip, Typography } from "@mui/material";
import Check from "@mui/icons-material/CheckRounded";
import Docs from "@mui/icons-material/DescriptionOutlined";
import Luggage from "@mui/icons-material/LuggageOutlined";
import Flight from "@mui/icons-material/FlightTakeoffOutlined";
import School from "@mui/icons-material/SchoolOutlined";
import Flag from "@mui/icons-material/FlagOutlined";
import type { JourneyStopInfo } from "@/lib/types";
import { thDayMonth } from "@/lib/format";
import { brand } from "@/theme";

const icons = { D14: <Docs />, D7: <Luggage />, DAY1: <Flight />, MONTH1: <School />, DAY119: <Flag /> };
const short = { D14: "ส่งเอกสาร", D7: "เตรียมตัว", DAY1: "วันแรก", MONTH1: "เดือนแรก", DAY119: "ผ่านทดลองงาน" };

/** Five journey stops, drawn like the candidate stepper used elsewhere in C2C. */
export function JourneyStepper({ stops }: { stops: JourneyStopInfo[] }) {
  return (
    <Card sx={{ px: { xs: 1.5, md: 5 }, py: { xs: 2.5, md: 3.5 } }}>
      <Box sx={{ display: "flex", alignItems: "flex-start" }}>
        {stops.map((s, i) => {
          const done = s.isPast;
          const now = s.isCurrent;
          const lit = done || now;
          return (
            <Box key={s.stop} sx={{ flex: 1, position: "relative", display: "flex", flexDirection: "column", alignItems: "center", minWidth: 0 }}>
              {i < stops.length - 1 && (
                <Box sx={{ position: "absolute", top: { xs: 18, md: 22 }, left: "calc(50% + 30px)", right: "calc(-50% + 30px)", height: 4, borderRadius: 2, bgcolor: done ? brand.gold : "#ECE6DE" }} />
              )}
              <Tooltip title={`${s.title} · ${thDayMonth(s.date)}${s.tasksTotal ? ` · งานของคุณ ${s.tasksDone}/${s.tasksTotal}` : ""}`}>
                <Box sx={{
                  width: { xs: 38, md: 44 }, height: { xs: 38, md: 44 }, borderRadius: "50%", display: "grid", placeItems: "center", zIndex: 1,
                  bgcolor: done ? brand.gold : now ? "#D9A866" : "#fff",
                  color: lit ? "#fff" : "#9A928A",
                  boxShadow: now ? `0 0 0 5px ${brand.goldSoft}` : "none",
                  "& svg": { fontSize: { xs: 19, md: 22 } },
                }}>
                  {done ? <Check /> : icons[s.stop]}
                </Box>
              </Tooltip>
              <Typography sx={{ mt: 1.25, fontSize: { xs: 11, md: 14 }, fontWeight: lit ? 500 : 400, color: lit ? brand.goldDark : "text.secondary", textAlign: "center", lineHeight: 1.35, px: .25 }}>
                {short[s.stop]}
              </Typography>
              <Typography sx={{ fontSize: { xs: 10, md: 12 }, color: "text.secondary", display: { xs: "none", sm: "block" } }}>{thDayMonth(s.date)}</Typography>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
}
