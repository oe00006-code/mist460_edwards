# mist460_edwards — Room Reservation & Occupancy API

A room reservation system built for MIST 460. Users reserve study rooms in 15-minute slots
(8 AM – 8 PM). Microcontroller sensors report room occupancy events. Room status updates
automatically.

- **Database:** Microsoft SQL Server (tables, stored procedures, triggers)
- **API:** Python + [FastAPI](https://fastapi.tiangolo.com/), served with **Uvicorn**
- **DB driver:** `pymssql`

---

## Project structure

```
mist460_edwards/
├── API/                        # FastAPI app
│   ├── main_apis.py            # FastAPI app + all endpoints
│   ├── get_db_connection.py    # Reads .env and connects to SQL Server
│   ├── db_errors.py            # Shared DB error handling
│   ├── <endpoint>.py           # One file per stored-procedure call
│   └── requirements.txt
├── data/RDB/
│   ├── create_table.sql        # 1. Create tables
│   ├── programing_objects.sql  # 2. Create stored procedures & triggers
│   └── insert_data.sql         # 3. Load sample data + room availability slots
└── UI/                         # Front end (in progress)
```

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

## 2. Create and activate a virtual environment

Run these commands from the `API` folder:

```bash
cd API
```

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks the script with *"running scripts is disabled on this system"*, run this once,
then activate again:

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

When the environment is active, your prompt starts with `(.venv)`.

To leave the environment:

```bash
deactivate
```

> **VS Code:** press `Ctrl+Shift+P` → **Python: Select Interpreter** → choose `.venv`. New
> terminals will then activate the environment automatically.

---

## 3. Install dependencies

With the environment active:

```bash
pip install --upgrade pip
pip install -r requirements.txt
pip install uvicorn
```

(`uvicorn-worker` in `requirements.txt` already pulls in Uvicorn. The last line makes sure you have it
when running locally.)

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

From the `API` folder, with the environment active:

```bash
uvicorn main_apis:app --reload
```

- `main_apis` → the file `main_apis.py`
- `app` → the `FastAPI()` object in that file
- `--reload` → restarts the server automatically when you save a file (use it for development only)

Then open:

| URL | What it is |
| --- | --- |
| http://127.0.0.1:8000/docs | Interactive Swagger UI — try every endpoint here |
| http://127.0.0.1:8000/redoc | ReDoc API documentation |

Useful options:

```bash
uvicorn main_apis:app --reload --port 8001          # use a different port
uvicorn main_apis:app --host 0.0.0.0 --port 8000    # allow other devices on your network (e.g. microcontrollers)
```

Press `Ctrl+C` to stop the server.

### Production (Gunicorn + Uvicorn workers, Linux)

```bash
gunicorn main_apis:app -k uvicorn_worker.UvicornWorker -w 4 -b 0.0.0.0:8000
```

---

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/register_user/` | Create a new user account |
| GET | `/authenticate_user/` | Log a user in |
| POST | `/create_room_availability_between_dates/` | Generate 15-min slots for a date range |
| GET | `/check_room_availability/` | Find open slots |
| POST | `/start_reservation/` | Start a new reservation for a user |
| POST | `/hold_slot/` | Put a slot on hold for a reservation |
| POST | `/release_slot/` | Remove one held slot from a reservation |
| POST | `/confirm_reservation/` | Confirm held slots |
| POST | `/cancel_reservation/` | Cancel a reservation and release its slots |
| GET | `/get_user_reservations/` | List a user's reservations |
| GET | `/get_reservation_details/` | Details for one reservation |
| POST | `/check_in/` | Check in to a reservation |
| POST | `/check_out/` | Check out of a reservation |
| POST | `/record_event/` | Sensor/microcontroller occupancy event |
| GET | `/get_occupancy_status_for_all_rooms/` | Current occupancy of every room |
| GET | `/get_usage_statistics/` | Reservation and sensor usage reports |

See `/docs` for the parameters of each endpoint.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `uvicorn: command not found` / not recognized | The environment is not active. Activate it (step 2), or run `python -m uvicorn main_apis:app --reload` |
| `ModuleNotFoundError: No module named 'fastapi'` | Activate the environment, then run `pip install -r requirements.txt` |
| `Could not import module "main_apis"` | Run Uvicorn from inside the `API` folder |
| `Invalid column name ...` from a stored procedure | The procedure in the database is out of date. Re-run `programing_objects.sql` |
| `Violation of UNIQUE KEY constraint 'UQ_RoomAvailability_Slot'` | Slots already exist for those dates. Choose new dates |
| Port 8000 already in use | Add `--port 8001`, or stop the other server |

---

## License

See [LICENSE](LICENSE).
