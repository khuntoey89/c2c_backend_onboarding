using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Onboarding.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class TrackingAndLearning : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "category",
                table: "training_courses",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Company");

            migrationBuilder.AddColumn<List<string>>(
                name: "org_units",
                table: "training_courses",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<string>(
                name: "video_url",
                table: "training_courses",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "detail",
                table: "goals",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "due",
                table: "goals",
                type: "date",
                nullable: false,
                defaultValue: new DateOnly(1, 1, 1));

            migrationBuilder.AddColumn<int>(
                name: "progress",
                table: "goals",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateOnly>(
                name: "set_on",
                table: "goals",
                type: "date",
                nullable: false,
                defaultValue: new DateOnly(1, 1, 1));

            migrationBuilder.AddColumn<List<string>>(
                name: "areas",
                table: "follow_ups",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<int>(
                name: "autonomy",
                table: "follow_ups",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "belonging",
                table: "follow_ups",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "independence",
                table: "follow_ups",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "next_step",
                table: "follow_ups",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "quality",
                table: "follow_ups",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "results",
                table: "follow_ups",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "suggestion",
                table: "follow_ups",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "support",
                table: "follow_ups",
                type: "integer",
                nullable: true);

            // แถวเดิมไม่มีข้อมูลเหล่านี้ จึงเติมจากสิ่งที่รู้อยู่แล้ว
            migrationBuilder.Sql("""
                update training_courses set category = case id when 'rules' then 'Rules' when 'benefit' then 'Rules' when 'systems' then 'Tools' else 'Company' end;
                update goals g set set_on = e.start_date, due = e.start_date + (g.day - 1),
                    progress = case g.status when 'Todo' then 0 when 'Doing' then 50 else 100 end
                from employees e where e.id = g.case_id;
                """);

            migrationBuilder.CreateTable(
                name: "goal_updates",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    goal_id = table.Column<Guid>(type: "uuid", nullable: false),
                    by = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    on = table.Column<DateOnly>(type: "date", nullable: false),
                    at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    progress = table.Column<int>(type: "integer", nullable: false),
                    text = table.Column<string>(type: "text", nullable: false),
                    blocked = table.Column<string>(type: "text", nullable: true),
                    next = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_goal_updates", x => x.id);
                    table.ForeignKey(
                        name: "FK_goal_updates_goals_goal_id",
                        column: x => x.goal_id,
                        principalTable: "goals",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "support_requests",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_id = table.Column<string>(type: "text", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    recipient = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    goal_id = table.Column<Guid>(type: "uuid", nullable: true),
                    opened_on = table.Column<DateOnly>(type: "date", nullable: false),
                    opened_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    closed_on = table.Column<DateOnly>(type: "date", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_support_requests", x => x.id);
                    table.ForeignKey(
                        name: "FK_support_requests_goals_goal_id",
                        column: x => x.goal_id,
                        principalTable: "goals",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_support_requests_onboarding_records_case_id",
                        column: x => x.case_id,
                        principalTable: "onboarding_records",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "request_messages",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    by = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    on = table.Column<DateOnly>(type: "date", nullable: false),
                    at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    text_enc = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_request_messages", x => x.id);
                    table.ForeignKey(
                        name: "FK_request_messages_support_requests_request_id",
                        column: x => x.request_id,
                        principalTable: "support_requests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_goal_updates_goal_id",
                table: "goal_updates",
                column: "goal_id");

            migrationBuilder.CreateIndex(
                name: "IX_request_messages_request_id",
                table: "request_messages",
                column: "request_id");

            migrationBuilder.CreateIndex(
                name: "IX_support_requests_case_id",
                table: "support_requests",
                column: "case_id");

            migrationBuilder.CreateIndex(
                name: "IX_support_requests_goal_id",
                table: "support_requests",
                column: "goal_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "goal_updates");

            migrationBuilder.DropTable(
                name: "request_messages");

            migrationBuilder.DropTable(
                name: "support_requests");

            migrationBuilder.DropColumn(
                name: "category",
                table: "training_courses");

            migrationBuilder.DropColumn(
                name: "org_units",
                table: "training_courses");

            migrationBuilder.DropColumn(
                name: "video_url",
                table: "training_courses");

            migrationBuilder.DropColumn(
                name: "detail",
                table: "goals");

            migrationBuilder.DropColumn(
                name: "due",
                table: "goals");

            migrationBuilder.DropColumn(
                name: "progress",
                table: "goals");

            migrationBuilder.DropColumn(
                name: "set_on",
                table: "goals");

            migrationBuilder.DropColumn(
                name: "areas",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "autonomy",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "belonging",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "independence",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "next_step",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "quality",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "results",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "suggestion",
                table: "follow_ups");

            migrationBuilder.DropColumn(
                name: "support",
                table: "follow_ups");
        }
    }
}
