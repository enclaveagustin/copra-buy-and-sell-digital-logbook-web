using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CopraLogbook.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSellerHierarchyAndInterestChanges : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AreaName",
                table: "Sellers",
                type: "TEXT",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ParentSellerId",
                table: "Sellers",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Sellers_ParentSellerId",
                table: "Sellers",
                column: "ParentSellerId");

            migrationBuilder.AddForeignKey(
                name: "FK_Sellers_Sellers_ParentSellerId",
                table: "Sellers",
                column: "ParentSellerId",
                principalTable: "Sellers",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Sellers_Sellers_ParentSellerId",
                table: "Sellers");

            migrationBuilder.DropIndex(
                name: "IX_Sellers_ParentSellerId",
                table: "Sellers");

            migrationBuilder.DropColumn(
                name: "AreaName",
                table: "Sellers");

            migrationBuilder.DropColumn(
                name: "ParentSellerId",
                table: "Sellers");
        }
    }
}
