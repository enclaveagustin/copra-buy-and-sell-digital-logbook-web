# Building Copra Logbook as a Standalone Executable

This guide explains how to build the Copra Buy-and-Sell Digital Logbook as a self-contained Windows executable (.exe) that includes both the backend API and the React frontend.

---

## Prerequisites

- **.NET 10 SDK** — [Download](https://dotnet.microsoft.com/download/dotnet/10.0)
- **Node.js 20+** — [Download](https://nodejs.org/)
- **npm** (included with Node.js)

Verify installations:
```bash
dotnet --version   # Should show 10.x.x
node --version     # Should show v20.x.x or higher
npm --version      # Should show 10.x.x or higher
```

---

## Quick Build (One Command)

Run from the project root directory:

### Windows (PowerShell)
```powershell
# Build frontend
cd copra-buy-and-sell-digital-logbook-web
npm ci
npm run build

# Copy frontend to backend wwwroot
cd ..
New-Item -ItemType Directory -Force -Path "src\CopraLogbook.API\wwwroot" | Out-Null
Copy-Item -Path "copra-buy-and-sell-digital-logbook-web\dist\*" -Destination "src\CopraLogbook.API\wwwroot" -Recurse -Force

# Publish as self-contained exe
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r win-x64 -o publish
```

### Windows (Command Prompt)
```cmd
cd copra-buy-and-sell-digital-logbook-web
npm ci
npm run build
cd ..
mkdir src\CopraLogbook.API\wwwroot
xcopy copra-buy-and-sell-digital-logbook-web\dist src\CopraLogbook.API\wwwroot /E /I /Y
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r win-x64 -o publish
```

---

## Step-by-Step Build

### 1. Build the React Frontend

```bash
cd copra-buy-and-sell-digital-logbook-web
npm ci                 # Clean install dependencies
npm run build          # Build for production → creates dist/ folder
cd ..
```

### 2. Copy Frontend to Backend

The backend serves static files from the `wwwroot` folder:

```powershell
# PowerShell
New-Item -ItemType Directory -Force -Path "src\CopraLogbook.API\wwwroot" | Out-Null
Copy-Item -Path "copra-buy-and-sell-digital-logbook-web\dist\*" -Destination "src\CopraLogbook.API\wwwroot" -Recurse -Force
```

### 3. Publish the .NET Application

```bash
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r win-x64 -o publish
```

**Options explained:**
- `-c Release` — Release configuration (optimized)
- `-r win-x64` — Windows 64-bit runtime
- `-o publish` — Output directory

---

## Output

After building, the `publish/` folder contains:

| File | Description |
|------|-------------|
| `CopraLogbook.exe` | Main executable (~60 MB, self-contained) |
| `wwwroot/` | React frontend static files |
| `appsettings.json` | Configuration file |
| `appsettings.Production.json` | Production overrides |

---

## Running the Application

### Option 1: Double-click
Simply double-click `CopraLogbook.exe` in the `publish/` folder.

### Option 2: Command Line
```bash
cd publish
.\CopraLogbook.exe --urls "http://localhost:5000"
```

### Option 3: With Custom Port
```bash
.\CopraLogbook.exe --urls "http://localhost:8080"
```

The application will:
1. Start the API server
2. Create `copralogbook.db` (SQLite database) if it doesn't exist
3. Seed default users if the database is empty
4. Serve the React frontend at the root URL

**Access the application at:** `http://localhost:5000`

---

## Default Login Credentials

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `Admin@123` |
| Cashier | `cashier` | `Cashier@123` |

---

## Building for Other Platforms

### Linux x64
```bash
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r linux-x64 -o publish-linux
```

### macOS x64
```bash
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r osx-x64 -o publish-mac
```

### macOS ARM64 (Apple Silicon)
```bash
dotnet publish src/CopraLogbook.API/CopraLogbook.API.csproj -c Release -r osx-arm64 -o publish-mac-arm
```

---

## Configuration

Edit `appsettings.json` or `appsettings.Production.json` in the publish folder:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=copralogbook.db"
  },
  "Jwt": {
    "Secret": "YOUR-SECRET-KEY-AT-LEAST-32-CHARACTERS-LONG!!"
  },
  "Cors": {
    "AllowedOrigins": [ "http://localhost:5000" ]
  }
}
```

> ⚠️ **Security Note:** Change the JWT secret before deploying to production!

---

## Distribution

To distribute the application, zip the entire `publish/` folder:

```powershell
Compress-Archive -Path publish\* -DestinationPath CopraLogbook-win-x64.zip
```

Users can extract and run `CopraLogbook.exe` — no .NET installation required.

---

## Troubleshooting

### Application won't start
- Check if port 5000 is already in use
- Try a different port: `.\CopraLogbook.exe --urls "http://localhost:8080"`

### Database locked
- Make sure only one instance is running
- Delete `copralogbook.db` to reset (will lose data)

### Frontend not loading
- Verify `wwwroot/` folder exists and contains `index.html`
- Check browser console for errors

### Permission denied
- On Windows, run as Administrator if needed
- On Linux/macOS, mark as executable: `chmod +x CopraLogbook`
