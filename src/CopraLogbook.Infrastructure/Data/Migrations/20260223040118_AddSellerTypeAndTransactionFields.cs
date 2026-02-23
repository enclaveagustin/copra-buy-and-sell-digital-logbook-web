using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CopraLogbook.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSellerTypeAndTransactionFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Credits_TransactionId",
                table: "Credits");

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "Transactions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LogbookPageNumber",
                table: "Sellers",
                type: "TEXT",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Type",
                table: "Sellers",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AlterColumn<Guid>(
                name: "TransactionId",
                table: "Credits",
                type: "TEXT",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "TEXT");

            migrationBuilder.AddColumn<DateTime>(
                name: "DateIssued",
                table: "Credits",
                type: "TEXT",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<bool>(
                name: "IsFinancing",
                table: "Credits",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "SellerId",
                table: "Credits",
                type: "TEXT",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateIndex(
                name: "IX_Sellers_Type",
                table: "Sellers",
                column: "Type");

            migrationBuilder.CreateIndex(
                name: "IX_Credits_DateIssued",
                table: "Credits",
                column: "DateIssued");

            migrationBuilder.CreateIndex(
                name: "IX_Credits_IsFinancing",
                table: "Credits",
                column: "IsFinancing");

            migrationBuilder.CreateIndex(
                name: "IX_Credits_SellerId",
                table: "Credits",
                column: "SellerId");

            migrationBuilder.CreateIndex(
                name: "IX_Credits_TransactionId",
                table: "Credits",
                column: "TransactionId",
                unique: true,
                filter: "[TransactionId] IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_Credits_Sellers_SellerId",
                table: "Credits",
                column: "SellerId",
                principalTable: "Sellers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Credits_Sellers_SellerId",
                table: "Credits");

            migrationBuilder.DropIndex(
                name: "IX_Sellers_Type",
                table: "Sellers");

            migrationBuilder.DropIndex(
                name: "IX_Credits_DateIssued",
                table: "Credits");

            migrationBuilder.DropIndex(
                name: "IX_Credits_IsFinancing",
                table: "Credits");

            migrationBuilder.DropIndex(
                name: "IX_Credits_SellerId",
                table: "Credits");

            migrationBuilder.DropIndex(
                name: "IX_Credits_TransactionId",
                table: "Credits");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "LogbookPageNumber",
                table: "Sellers");

            migrationBuilder.DropColumn(
                name: "Type",
                table: "Sellers");

            migrationBuilder.DropColumn(
                name: "DateIssued",
                table: "Credits");

            migrationBuilder.DropColumn(
                name: "IsFinancing",
                table: "Credits");

            migrationBuilder.DropColumn(
                name: "SellerId",
                table: "Credits");

            migrationBuilder.AlterColumn<Guid>(
                name: "TransactionId",
                table: "Credits",
                type: "TEXT",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "TEXT",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Credits_TransactionId",
                table: "Credits",
                column: "TransactionId",
                unique: true);
        }
    }
}
