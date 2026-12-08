BEGIN TRANSACTION;
GO

DECLARE @Whitespace nvarchar(25) =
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
                THROW 50000, 'Duplicate Campus BranchCode (post-trim) detected', 1;
GO

DECLARE @var0 sysname;
SELECT @var0 = [d].[name]
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Campuses]') AND [c].[name] = N'Name');
IF @var0 IS NOT NULL EXEC(N'ALTER TABLE [Campuses] DROP CONSTRAINT [' + @var0 + '];');
ALTER TABLE [Campuses] ALTER COLUMN [Name] nvarchar(160) NOT NULL;
GO

DECLARE @var1 sysname;
SELECT @var1 = [d].[name]
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[Campuses]') AND [c].[name] = N'BranchCode');
IF @var1 IS NOT NULL EXEC(N'ALTER TABLE [Campuses] DROP CONSTRAINT [' + @var1 + '];');
ALTER TABLE [Campuses] ALTER COLUMN [BranchCode] nvarchar(32) NOT NULL;
GO

CREATE UNIQUE INDEX [IX_Campuses_BranchCode] ON [Campuses] ([BranchCode]);
GO

CREATE UNIQUE INDEX [IX_Campuses_Name] ON [Campuses] ([Name]);
GO

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261031145215_AddCampusUniquenessAndLengthConstraints', N'8.0.32');
GO

COMMIT;
GO

