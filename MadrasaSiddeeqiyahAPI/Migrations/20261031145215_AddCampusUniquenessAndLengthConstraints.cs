using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MadrasaSiddeeqiyahAPI.Migrations
{
    /// <inheritdoc />
    public partial class AddCampusUniquenessAndLengthConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ---- Pre-flight checks ----
            // Match .NET 8 Char.IsWhiteSpace (SQL Server 2017+ TRIM(characters FROM string)).
            migrationBuilder.Sql(@"DECLARE @Whitespace nvarchar(25) =
                NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) +
                NCHAR(32) + NCHAR(133) + NCHAR(160) + NCHAR(5760) +
                NCHAR(8192) + NCHAR(8193) + NCHAR(8194) + NCHAR(8195) +
                NCHAR(8196) + NCHAR(8197) + NCHAR(8198) + NCHAR(8199) +
                NCHAR(8200) + NCHAR(8201) + NCHAR(8202) +
                NCHAR(8232) + NCHAR(8233) + NCHAR(8239) + NCHAR(8287) + NCHAR(12288);

            IF EXISTS (SELECT 1 FROM Campuses WHERE Name IS NULL OR TRIM(@Whitespace FROM Name) = N'')
                THROW 50000, 'Campus Name cannot be NULL or blank', 1;

            IF EXISTS (SELECT 1 FROM Campuses WHERE BranchCode IS NULL OR TRIM(@Whitespace FROM BranchCode) = N'')
                THROW 50000, 'Campus BranchCode cannot be NULL or blank', 1;

            IF EXISTS (SELECT 1 FROM Campuses WHERE DATALENGTH(Name) > 320)
                THROW 50000, 'Campus Name exceeds maximum length of 160 characters', 1;

            IF EXISTS (SELECT 1 FROM Campuses WHERE DATALENGTH(BranchCode) > 64)
                THROW 50000, 'Campus BranchCode exceeds maximum length of 32 characters', 1;

            -- Duplicate names after trimming
            IF EXISTS (SELECT TRIM(@Whitespace FROM Name) AS Trimmed FROM Campuses GROUP BY TRIM(@Whitespace FROM Name) HAVING COUNT(*) > 1)
                THROW 50000, 'Duplicate Campus Name (post-trim) detected', 1;

            -- Duplicate branch codes after trimming
            IF EXISTS (SELECT TRIM(@Whitespace FROM BranchCode) AS Trimmed FROM Campuses GROUP BY TRIM(@Whitespace FROM BranchCode) HAVING COUNT(*) > 1)
                THROW 50000, 'Duplicate Campus BranchCode (post-trim) detected', 1;");

            // ---- Original schema changes ----
            migrationBuilder.AlterColumn<string>(
                name: "Name",
                table: "Campuses",
                type: "nvarchar(160)",
                maxLength: 160,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AlterColumn<string>(
                name: "BranchCode",
                table: "Campuses",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateIndex(
                name: "IX_Campuses_BranchCode",
                table: "Campuses",
                column: "BranchCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Campuses_Name",
                table: "Campuses",
                column: "Name",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Campuses_BranchCode",
                table: "Campuses");

            migrationBuilder.DropIndex(
                name: "IX_Campuses_Name",
                table: "Campuses");

            migrationBuilder.AlterColumn<string>(
                name: "Name",
                table: "Campuses",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(160)",
                oldMaxLength: 160);

            migrationBuilder.AlterColumn<string>(
                name: "BranchCode",
                table: "Campuses",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(32)",
                oldMaxLength: 32);
        }
    }
}
