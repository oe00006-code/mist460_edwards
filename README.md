# mist460_edwards — Study Room Reservations https://mist460-olivia-e-gecmcgc2gkexfqh3.westus-01.azurewebsites.net/

A study room reservation system built for MIST 460. Students sign in, search for a room that fits
their group, hold 15-minute slots, and confirm a reservation. Microcontroller sensors report when
rooms are in use, and a live status page shows each room as **available (green)** or **occupied (red)**.

| Layer | Technology |
| --- | --- |
| Database | Microsoft SQL Server: tables, stored procedures, triggers |
| API | Python + [FastAPI](https://fastapi.tiangolo.com/), served with **Uvicorn** (`pymssql` driver) |
| UI | [Vite](https://vite.dev/) + React with [`@vitejs/plugin-react`](https://github.com/vitejs/vite-plugin-react), toasts by [Sonner](https://sonner.emilkowal.ski/) |
| Design | [emilkowalski/skills](https://github.com/emilkowalski/skills) (installed in `UI/UISkills/`) |
| Hosting | Azure Web App: the API and the UI share one URL, deployed with GitHub Actions |

---

## Contents

1. [Project structure](#project-structure)
2. [Prerequisites](#prerequisites)
3. [Set up the database](#1-set-up-the-database)
4. [Create and activate the Python environment](#2-create-and-activate-the-python-environment)
5. [Install the API requirements](#3-install-the-api-requirements)
6. [Configure the database connection](#4-configure-the-database-connection)
7. [Run the API with Uvicorn](#5-run-the-api-with-uvicorn)
8. [Run the UI](#6-run-the-ui)
9. [Deploy to Azure](#7-deploy-to-azure)
10. [How reservations work](#how-reservations-work)
11. [API endpoints](#api-endpoints)
12. [Troubleshooting](#troubleshooting)

---

## Project structure

```
mist460_edwards/
├── API/                          # FastAPI back end
│   ├── main_apis.py              # FastAPI app: every endpoint, and serves the UI at "/"
│   ├── get_db_connection.py      # Reads .env and connects to SQL Server
│   ├── db_errors.py              # Turns SQL Server errors into readable messages
│   ├── <endpoint>.py             # One file per stored-procedure call
│   ├── requirements.txt
│   └── static/                   # Built UI (created by `npm run build`, not committed)
├── UI/                           # Vite + React front end
│   ├── UISkills/                 # emilkowalski/skills design skills
│   ├── src/
│   │   ├── api.js                # One function per API endpoint
│   │   ├── useHold.js            # Reservation hold logic (10-minute timer, hold/release)
│   │   ├── time.js               # 15-minute slots, 2-hour limit, formatting
│   │   ├── pages/                # SignIn, RoomStatus, FindRoom, MyReservations
│   │   ├── components/           # SlotChip, HoldBar
│   │   └── styles.css
│   ├── vite.config.js            # React plugin, dev proxy to the API, build into API/static
│   └── package.json
├── data/RDB/
│   ├── create_table.sql          # 1. Create tables
│   ├── programing_objects.sql    # 2. Create stored procedures and triggers
│   └── insert_data.sql           # 3. Load sample data and room availability slots
└── .github/workflows/            # Builds the UI + API and deploys them to Azure
```

---

## Prerequisites

| Tool | Check | Install |
| --- | --- | --- |
| Python 3.12+ | `python --version` | https://www.python.org/downloads/ |
| Node.js 20.19+ (for the UI) | `node -v` | See below |
| SQL Server database | — | Azure SQL, or a local SQL Server |

### Installing Node.js on Windows

**Option A: fnm (Fast Node Manager)**

```powershell
winget install Schniz.fnm
```

**Close VS Code completely and reopen it**, then run:

```powershell
fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
fnm install --use 26
fnm default 26
node -v
npm -v
```

To make `node` work in every new terminal, add fnm to your PowerShell profile once:

```powershell
if (-not (Test-Path $PROFILE)) { New-Item -ItemType File -Force $PROFILE }
Add-Content $PROFILE 'fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression'
```

**Option B: installer.** Download the **LTS** version from https://nodejs.org, run it with the
default settings, then restart VS Code.

---

## 1. Set up the database

Run these scripts **in this order** against your SQL Server database (SSMS, Azure Data Studio,
or the VS Code MSSQL extension):

1. `data/RDB/create_table.sql`
2. `data/RDB/programing_objects.sql`
3. `data/RDB/insert_data.sql`

> **Tip:** `insert_data.sql` calls `procCreateRoomAvailabilityBetweenDates`, so the procedures from
> step 2 must exist first. If you change a table, re-run `programing_objects.sql` so the stored
> procedures match the new columns.

---

## 2. Create and activate the Python environment

Run these from the `API` folder:

```bash
cd API
```

### Windows (PowerShell)

```powershell
python -m venv .venv            # first time only
.\.venv\Scripts\Activate.ps1
```

If PowerShell says *"running scripts is disabled on this system"*, run this once, then activate again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### Windows (Command Prompt)

```cmd
python -m venv .venv
.venv\Scripts\activate.bat
```

### macOS / Linux / Git Bash

```bash
python3 -m venv .venv
source .venv/bin/activate        # Git Bash on Windows: source .venv/Scripts/activate
```

When the environment is active, your prompt starts with `(.venv)`. To leave it, run `deactivate`.

> **VS Code:** press `Ctrl+Shift+P` → **Python: Select Interpreter** → choose `.venv`. New
> terminals will then activate it automatically.

---

## 3. Install the API requirements

With the environment active, inside `API/`:

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

Check that it worked:

```bash
pip list        # should include fastapi, uvicorn, pymssql, python-dotenv, gunicorn
```

You only need to install once. After that, activating the environment is enough.

---

## 4. Configure the database connection

Create a file named `.env` in the `API` folder:

```env
DB_SERVER=your-server.database.windows.net
DB_NAME=your_database
DB_LOGIN=your_username
DB_PASSWORD=your_password
DB_PORT=1433
DB_TDS_VERSION=7.4
```

`.env` is in `.gitignore`. **Never commit your password.**

To test the connection:

```bash
python test_get_db_connection.py
```

---

## 5. Run the API with Uvicorn

From `API/`, with the environment active:

```bash
uvicorn main_apis:app --reload
```

- `main_apis` → the file `main_apis.py`
- `app` → the `FastAPI()` object in that file
- `--reload` → restarts the server when you save a file (development only)

| URL | What it is |
| --- | --- |
| http://127.0.0.1:8000 | The UI (after `npm run build`, see step 6) |
| http://127.0.0.1:8000/docs | Swagger UI: try every endpoint |
| http://127.0.0.1:8000/redoc | ReDoc API documentation |

Useful options:

```bash
uvicorn main_apis:app --reload --port 8001          # use a different port
uvicorn main_apis:app --host 0.0.0.0 --port 8000    # allow other devices (e.g. microcontrollers)
```

Press `Ctrl+C` to stop the server.

---

## 6. Run the UI

The UI lives in `UI/`. Install its packages once:

```bash
cd UI
npm install
```

### Option A: development (live reload)

Use two terminals:

```powershell
# Terminal 1: API
cd API
.\.venv\Scripts\Activate.ps1
uvicorn main_apis:app --reload

# Terminal 2: UI
cd UI
npm run dev
```

Open **http://localhost:5173**. Vite forwards API calls to Uvicorn on port 8000 (see `vite.config.js`).

### Option B: same URL as the API (how Azure runs it)

```bash
cd UI
npm run build      # writes the UI into API/static/
```

Start Uvicorn (step 5) and open **http://127.0.0.1:8000**. FastAPI serves the UI at `/`, and
the API endpoints keep working at their own paths.

### Screens

| Screen | What the student can do |
| --- | --- |
| **Sign in** | Sign in with email and password |
| **Room status** | See every room: 🟢 available, 🔴 occupied. Refreshes every 15 seconds |
| **Find a room** | Pick a date, time range, number of students and whiteboard; tap slots to hold or release them |
| **Hold bar** | Shows held slots, time used out of 2 hours, and a 10-minute countdown. Confirm or cancel |
| **My reservations** | See reservations and room details; check in, check out or cancel |

### Design skills

The emilkowalski design skills are installed in `UI/UISkills/`. To reinstall or update them:

```bash
cd UI/UISkills
npx skills@latest add emilkowalski/skills
```

---

## 7. Deploy to Azure

Each push to `main` runs `.github/workflows/main_mist460-olivia-e.yml`, which:

1. Installs Node and builds the UI into `API/static/`
2. Installs the Python requirements
3. Deploys the `API/` folder (API + built UI) to the Azure Web App `mist460-olivia-e`

One-time setup in the Azure portal (App Service → **Settings**):

| Setting | Value |
| --- | --- |
| **Configuration → Startup Command** | `gunicorn -w 2 -k uvicorn_worker.UvicornWorker -b 0.0.0.0:8000 main_apis:app` |
| **Environment variables** | `DB_SERVER`, `DB_NAME`, `DB_LOGIN`, `DB_PASSWORD`, `DB_PORT`, `DB_TDS_VERSION` (same values as `.env`) |

After a successful run:

- UI: `https://mist460-olivia-e.azurewebsites.net`
- API docs: `https://mist460-olivia-e.azurewebsites.net/docs`

---

## How reservations work

| Rule | How it is enforced |
| --- | --- |
| Slots are **15 minutes** (8 AM – 8 PM) | Time pickers use 15-minute steps; each slot chip is one slot |
| A reservation is at most **2 hours** (8 slots) | The UI stops at 8 slots; the database rejects more (error 50005) |
| **No two rooms at the same time** | Holding 10:00 in one room grays out 10:00 elsewhere; the database also blocks it (error 50006) |
| Multiple reservations per day are allowed | Each confirmed reservation is separate |
| Held slots last **10 minutes** | The hold bar counts down; expired holds are released and can't be confirmed |

The flow behind the scenes:

```
check_room_availability → start_reservation → hold_slot (per slot, release_slot to undo)
→ confirm_reservation  (or cancel_reservation)
→ check_in → check_out
```

---

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/register_user/` | Create a new user account |
| GET | `/authenticate_user/` | Sign a user in |
| POST | `/create_room_availability_between_dates/` | Generate 15-minute slots for a date range |
| GET | `/check_room_availability/` | Find open slots (date, time, seats, whiteboard, floor) |
| POST | `/start_reservation/` | Start a new reservation for a user |
| POST | `/hold_slot/` | Hold a slot for a reservation (10 minutes) |
| POST | `/release_slot/` | Remove one held slot from a reservation |
| POST | `/confirm_reservation/` | Confirm the held slots |
| POST | `/cancel_reservation/` | Cancel a reservation and release its slots |
| GET | `/get_user_reservations/` | List a user's reservations |
| GET | `/get_reservation_details/` | Rooms and times for one reservation |
| POST | `/check_in/` | Check in to a reservation |
| POST | `/check_out/` | Check out of a reservation |
| POST | `/record_event/` | Sensor or microcontroller occupancy event |
| GET | `/get_occupancy_status_for_all_rooms/` | Current occupancy of every room |
| GET | `/get_usage_statistics/` | Reservation and sensor usage reports |

See `/docs` for the parameters of each endpoint.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `uvicorn` / `python` packages not recognized | Activate the environment (step 2), or run `python -m uvicorn main_apis:app --reload` |
| `ModuleNotFoundError: No module named 'fastapi'` | Activate the environment, then `pip install -r requirements.txt` |
| `Could not import module "main_apis"` | Run Uvicorn from inside the `API` folder |
| `node` / `npm` / `fnm` not recognized | Restart VS Code after installing. With fnm, run the `fnm env ...` line or add it to your profile (see [Prerequisites](#prerequisites)) |
| UI shows "Could not reach the server" | Uvicorn isn't running on port 8000. Start it in another terminal |
| http://127.0.0.1:8000 shows `{"detail":"Not Found"}` | The UI isn't built yet. Run `npm run build` in `UI/` and restart Uvicorn |
| `Invalid column name ...` from a stored procedure | The procedure in the database is out of date. Re-run `programing_objects.sql` |
| `Violation of UNIQUE KEY constraint 'UQ_RoomAvailability_Slot'` | Slots already exist for those dates. Choose new dates |
| GitHub Actions build fails at `pip install` | Make sure the workflow runs in `API/` (`working-directory: API`) |
| Port 8000 already in use | Add `--port 8001`, or stop the other server |

---

## License

See [LICENSE](LICENSE).
