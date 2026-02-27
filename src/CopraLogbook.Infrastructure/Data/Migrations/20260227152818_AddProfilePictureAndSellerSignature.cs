using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CopraLogbook.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddProfilePictureAndSellerSignature : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ProfilePicturePath",
                table: "Users",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SignaturePath",
                table: "Sellers",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ProfilePicturePath",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "SignaturePath",
                table: "Sellers");
        }
    }
}
