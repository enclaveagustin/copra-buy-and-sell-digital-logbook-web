using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CopraLogbook.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSackWeightFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "GrossWeightKg",
                table: "Transactions",
                type: "decimal(18,4)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<int>(
                name: "NumberOfSacks",
                table: "Transactions",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "SackWeights",
                table: "Transactions",
                type: "TEXT",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "TareWeight",
                table: "Transactions",
                type: "decimal(18,4)",
                nullable: false,
                defaultValue: 0m);

            // Set GrossWeightKg = WeightKg for existing records (no tare was tracked before)
            migrationBuilder.Sql("UPDATE Transactions SET GrossWeightKg = WeightKg WHERE GrossWeightKg = 0 AND WeightKg > 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GrossWeightKg",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "NumberOfSacks",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "SackWeights",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "TareWeight",
                table: "Transactions");
        }
    }
}
