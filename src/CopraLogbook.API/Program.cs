using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using CopraLogbook.API.Middleware;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Application.Validators;
using CopraLogbook.Infrastructure.Data;
using CopraLogbook.Infrastructure.Data.Interceptors;
using CopraLogbook.Infrastructure.Services;
using FluentValidation;
using FluentValidation.AspNetCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using QuestPDF.Infrastructure;
using Serilog;

// ── QuestPDF community license ──
QuestPDF.Settings.License = LicenseType.Community;

// ── Serilog bootstrap ──
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .WriteTo.File("logs/copralogbook-.log", rollingInterval: RollingInterval.Day, retainedFileCountLimit: 30)
    .Enrich.FromLogContext()
    .CreateLogger();

try
{
    // When running as a published single-file exe, set content root to the exe's
    // directory so appsettings.json and wwwroot are found regardless of CWD.
    string? contentRoot = null;
    if (Environment.ProcessPath is { } procPath
        && Path.GetFileName(procPath).StartsWith("CopraLogbook", StringComparison.OrdinalIgnoreCase)
        && !procPath.Contains("dotnet", StringComparison.OrdinalIgnoreCase))
    {
        contentRoot = Path.GetDirectoryName(procPath) ?? AppContext.BaseDirectory;
    }

    var builder = WebApplication.CreateBuilder(contentRoot is not null
        ? new WebApplicationOptions { Args = args, ContentRootPath = contentRoot }
        : new WebApplicationOptions { Args = args });
    builder.Host.UseSerilog();

    // ── Database ──
    builder.Services.AddSingleton<SoftDeleteInterceptor>();
    builder.Services.AddScoped<AuditInterceptor>(sp =>
    {
        var httpContextAccessor = sp.GetRequiredService<IHttpContextAccessor>();
        return new AuditInterceptor(() =>
        {
            var user = httpContextAccessor.HttpContext?.User;
            var claim = user?.FindFirst(ClaimTypes.NameIdentifier);
            return claim is not null ? Guid.Parse(claim.Value) : null;
        });
    });

    builder.Services.AddDbContext<AppDbContext>((sp, options) =>
    {
        options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection"));
        options.AddInterceptors(
            sp.GetRequiredService<AuditInterceptor>(),
            sp.GetRequiredService<SoftDeleteInterceptor>());
    });

    // ── Authentication ──
    var jwtSecret = builder.Configuration["Jwt:Secret"]
        ?? throw new InvalidOperationException("JWT Secret is not configured in appsettings.json");
    var key = Encoding.UTF8.GetBytes(jwtSecret);

    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(key),
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

    builder.Services.AddAuthorization();
    builder.Services.AddHttpContextAccessor();

    // ── Services (DI) ──
    builder.Services.AddScoped<IAuthService, AuthService>();
    builder.Services.AddScoped<IUserService, UserService>();
    builder.Services.AddScoped<ISellerService, SellerService>();
    builder.Services.AddScoped<IPriceHistoryService, PriceHistoryService>();
    builder.Services.AddScoped<ICreditService, CreditService>();
    builder.Services.AddScoped<IPaymentService, PaymentService>();
    builder.Services.AddScoped<ITransactionService, TransactionService>();
    builder.Services.AddScoped<IInventoryService, InventoryService>();
    builder.Services.AddScoped<IReportService, ReportService>();

    // ── Validation ──
    builder.Services.AddValidatorsFromAssemblyContaining<LoginRequestValidator>();
    builder.Services.AddFluentValidationAutoValidation();

    // ── Controllers & OpenAPI ──
    builder.Services.AddControllers();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddOpenApi();

    // ── CORS ──
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("AllowFrontend", policy =>
        {
            policy.WithOrigins(
                    builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
                    ?? ["http://localhost:5173"])
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        });
    });

    // ── Rate Limiting ──
    builder.Services.AddRateLimiter(options =>
    {
        options.AddPolicy("AuthLimit", context =>
            RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 10,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0
                }));
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    });

    var app = builder.Build();

    // ── Middleware Pipeline ──
    app.UseMiddleware<ExceptionHandlerMiddleware>();
    app.UseSerilogRequestLogging();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
    }

    app.UseRateLimiter();
    app.UseCors("AllowFrontend");

    // ── Security headers ──
    app.Use(async (context, next) =>
    {
        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        context.Response.Headers["X-Frame-Options"] = "DENY";
        context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        await next();
    });

    // Serve static files from wwwroot (React frontend)
    app.UseDefaultFiles();
    app.UseStaticFiles();
    
    app.UseAuthentication();
    app.UseAuthorization();
    app.MapControllers();
    
    // Fallback to index.html for SPA routing (must be after MapControllers)
    app.MapFallbackToFile("index.html");

    // ── Auto-backup database on startup ──
    {
        var connString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "";
        // Extract the file path from "Data Source=copralogbook.db" (or absolute path)
        var dbFilePath = connString
            .Split(';', StringSplitOptions.RemoveEmptyEntries)
            .Select(part => part.Trim())
            .Where(part => part.StartsWith("Data Source=", StringComparison.OrdinalIgnoreCase))
            .Select(part => part["Data Source=".Length..])
            .FirstOrDefault();

        if (!string.IsNullOrWhiteSpace(dbFilePath))
        {
            if (!Path.IsPathRooted(dbFilePath))
                dbFilePath = Path.Combine(contentRoot ?? AppContext.BaseDirectory, dbFilePath);

            if (File.Exists(dbFilePath))
            {
                try
                {
                    var backupDir  = Path.Combine(Path.GetDirectoryName(dbFilePath)!, "backups");
                    Directory.CreateDirectory(backupDir);

                    // Keep one backup per day; overwrite if already backed up today
                    var stamp      = DateTime.Now.ToString("yyyy-MM-dd");
                    var backupPath = Path.Combine(backupDir, $"copralogbook_{stamp}.db");
                    File.Copy(dbFilePath, backupPath, overwrite: true);

                    // Prune backups older than 30 days
                    foreach (var old in Directory.GetFiles(backupDir, "copralogbook_*.db")
                        .Where(f => File.GetLastWriteTime(f) < DateTime.Now.AddDays(-30)))
                    {
                        File.Delete(old);
                    }

                    Log.Information("Database backed up to {BackupPath}", backupPath);
                }
                catch (Exception ex)
                {
                    Log.Warning(ex, "Could not create database backup — continuing startup");
                }
            }
        }
    }

    // ── Auto-migrate & seed ──
    using (var scope = app.Services.CreateScope())
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (db.Database.IsRelational())
        {
            // Clear stale migration lock left by a previous crashed process.
            // This is safe for a single-instance local deployment.
            try
            {
                await db.Database.ExecuteSqlRawAsync(
                    "DELETE FROM \"__EFMigrationsLock\" WHERE 1=1");
                Log.Debug("Cleared any stale EF migration lock rows");
            }
            catch
            {
                // Table may not exist yet on first run — ignore
            }

            await db.Database.MigrateAsync();
        }
        else
        {
            await db.Database.EnsureCreatedAsync();
        }
        await DbSeeder.SeedAsync(db);
    }

    Log.Information("Copra Logbook API starting on {Urls}", string.Join(", ", app.Urls));

    // ── Auto-open browser when running in Production (standalone .exe) ──
    app.Lifetime.ApplicationStarted.Register(() =>
    {
        const string url = "http://localhost:5000";
        Log.Information("Opening browser at {Url}", url);
        try
        {
            // Use default system handler to open URL in browser
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
            {
                FileName = url,
                UseShellExecute = true
            });
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Could not open browser automatically. Please navigate to {Url}", url);
        }
    });

    await app.RunAsync();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Application terminated unexpectedly");
}
finally
{
    Log.CloseAndFlush();
}

// Make Program class accessible for WebApplicationFactory in integration tests
public partial class Program { }
