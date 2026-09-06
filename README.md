# Iranian SMS Bomber

A multi-threaded penetration testing tool for sending OTP (One-Time Password) requests to Iranian phone numbers using 90+ verified Iranian service APIs. Designed for **authorized security assessments only**.

---

## Table of Contents

- [Legal Notice](#legal-notice)
- [Two Ways to Use](#two-ways-to-use)
- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Way 1 - CLI Usage (Standalone Scripts)](#way-1---cli-usage-standalone-scripts)
  - [Basic Usage](#basic-usage)
  - [Multiple Numbers](#multiple-numbers)
  - [Full Options](#full-options)
  - [Command-line Arguments](#command-line-arguments)
- [Way 2 - Web UI](#way-2---web-ui)
  - [Starting the Server](#starting-the-server)
  - [Simple Mode](#simple-mode)
  - [Advanced Mode](#advanced-mode)
- [Project Structure](#project-structure)
- [Architecture Overview](#architecture-overview)
- [Adding New Services](#adding-new-services)
- [Performance Tuning](#performance-tuning)
- [Troubleshooting](#troubleshooting)
- [Disclaimer](#disclaimer)

---

## Legal Notice

This tool is for **authorized penetration testing, security research, and educational purposes only**. You must have explicit written permission from the target phone number's owner before using this tool. Unauthorized use may violate:

- Iran's Computer Crimes Law
- Anti-Spam and telecommunications regulations
- Other applicable local and international laws

The author assumes no liability for misuse.

---

## Two Ways to Use

This tool can be used in **two ways**:

| | CLI (Standalone) | Web UI |
|---|---|---|
| **Best for** | Power users, scripting, automation | Visual interface, easy monitoring |
| **Interface** | Terminal / Command Line | Browser-based dashboard |
| **Features** | All features via arguments | All features via tabs and forms |
| **Real-time output** | Live terminal output | Live streaming with stats |
| **Requires** | Python only | Python + Flask |
| **Standalone?** | Yes - works without any web server | No - runs a local web server |

**If you don't want a UI** and prefer the command line, follow [Way 1](#way-1---cli-usage-standalone-scripts). **If you want a visual dashboard**, follow [Way 2](#way-2---web-ui).

---

## Features

- **90+ confirmed working Iranian service endpoints** -- all verified to return 200/201/202/204 status codes
- **Voice-call OTP** support via selected services
- **Multi-threaded** concurrent execution for maximum throughput
- **Multi-round** attacks -- repeat the full bombardment cycle N times
- **Multi-number** targeting -- hit multiple numbers in a single run
- **Automatic number normalization** -- accepts any Iranian phone format (`0912...`, `+98912...`, `0098912...`, `912...`)
- **Randomized service ordering** each round to avoid pattern detection
- **Configurable** timeouts, thread counts, delays, and pauses
- **Real-time feedback** -- per-service success/failure indicators with status codes
- **Aggregate statistics** -- per-number and grand totals with success rates
- **Web UI** -- modern browser dashboard with Simple and Advanced modes

---

## Requirements

- Python **3.8+**
- Internet connection
- Linux/macOS/Windows

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/m-hasan-2004/ir-sms-bomber.git
cd ir-sms-bomber
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

**Contents of `requirements.txt`:**

```
requests
user-agent
urllib3
flask
```

---

## Way 1 - CLI Usage (Standalone Scripts)

The CLI scripts in `backend/` work completely standalone without any web server or UI.

### Basic Usage

One number, one round, 10 threads (default):

```bash
python backend/main.py 9125731546
```

### Multiple Numbers

```bash
python backend/main.py 9125539546 9131234567 9171111111
```

### Full Options

```bash
python backend/main.py 9125591546 9131234567 --rounds 3 --threads 20 --timeout 4 --delay 0.1 --pause 3
```

### Command-line Arguments

| Argument | Type | Default | Description |
|---|---|---|---|
| `numbers` | str[] | *required* | One or more Iranian phone numbers (any format) |
| `--rounds` | int | `1` | Number of attack rounds per number |
| `--threads` | int | `10` | Concurrent threads (max 100) |
| `--timeout` | int | `5` | Per-request timeout in seconds (max 30) |
| `--delay` | float | `0.05` | Delay (seconds) between service submissions |
| `--pause` | float | `1.0` | Pause (seconds) between processing different numbers |

---

## Way 2 - Web UI

The Web UI provides a modern browser-based dashboard for all the same features.

### Starting the Server

```bash
python backend/server.py
```

Then open **http://localhost:5000** in your browser.

You can also set a custom port:

```bash
PORT=8080 python backend/server.py
```

### Simple Mode

The Simple tab provides the most commonly used options:

- **Target Numbers** -- enter one or more Iranian phone numbers (space-separated)
- **Rounds** -- how many times to repeat the full attack cycle (default: 1)
- **Threads** -- concurrent request count (default: 10)

Click **Start** and watch the live results stream in.

### Advanced Mode

The Advanced tab exposes all configuration options:

- **Target Numbers** -- same as Simple mode
- **Rounds** -- attack rounds (default: 1, max: 100)
- **Threads** -- concurrent workers (default: 10, max: 100)
- **Timeout** -- per-request timeout in seconds (default: 5, max: 30)
- **Delay** -- delay between service submissions in seconds (default: 0.05)
- **Pause** -- pause between processing different numbers in seconds (default: 1.0)
- **Service Count** -- displays the total number of available service endpoints

Click **Start** to begin. The results panel shows:

- Live streaming output with color-coded success/failure
- Real-time statistics (Total Sent, Successful, Failed, Success Rate)
- Per-number breakdown cards when complete

Click **Stop** at any time to cancel a running job.

---

## Project Structure

```
.
├── backend/
│   ├── main.py          # CLI engine (standalone)
│   ├── api.py           # Service API definitions (standalone)
│   ├── server.py        # Flask web server
│   └── requirements.txt # Backend dependencies
├── frontend/
│   ├── index.html       # Web UI page
│   ├── style.css        # Styles (dark theme)
│   └── app.js           # Frontend logic
├── requirements.txt     # Full dependencies (including Flask)
├── LICENSE
├── README.md
└── .gitignore
```

---

## Architecture Overview

### `backend/api.py` -- Service Definitions

Exports `get_services(number)` which accepts a bare 10-digit Iranian number and returns a list of tuples:

```python
(name, method, url, data, headers, data_type)
```

**Available helpers:**

| Helper | HTTP Method | Data Format | Use Case |
|---|---|---|---|
| `j(name, url, payload)` | POST | JSON body | Most common (JSON API endpoints) |
| `custom_json(name, url, payload, headers)` | POST | JSON body | Endpoints requiring custom headers |

### `backend/main.py` -- Attack Engine (CLI)

| Function | Purpose |
|---|---|
| `normalize_number(raw)` | Strips prefixes, validates 10-digit format |
| `send_one(name, method, url, data, headers, data_type, timeout)` | Single HTTP request executor |
| `attack_single_number(number, rounds, thread_count, timeout, delay)` | Full multi-round attack on one number |
| `main()` | CLI entry point with argparse |

### `backend/server.py` -- Web Server

Flask server that wraps the CLI engine with a REST API:

| Endpoint | Method | Description |
|---|---|---|
| `/` | GET | Serves the Web UI |
| `/api/services` | GET | Returns list of available services |
| `/api/start` | POST | Starts a bombing job |
| `/api/stream/<job_id>` | GET | SSE stream of live output |
| `/api/status/<job_id>` | GET | Check job completion status |

### Threading Model

```
CLI (main.py)                         Web UI (server.py + app.js)
─────────────                         ──────────────────────────
main()                                Flask receives POST /api/start
  for each number:                    Spawns background thread
    for each round:                   Same attack_single_number()
      ThreadPoolExecutor(max_workers=N)
        send_one(service_1)
        send_one(service_2)
        ...
      Collect results                 Results streamed via SSE to browser
```

---

## Example CLI Output

```
============================================================
TARGETING 2 NUMBER(S)
Rounds per number: 2 | Threads: 10 | Timeout: 5s
============================================================

>>> Processing number 1/2: 9125531596

============================================================
Target: 09125531546  |  Rounds: 2  |  Threads: 10  |  Timeout: 5s
============================================================

--- Round 1/2 ---
  [+] divar: 200
  [+] digikala: 200
  [+] tapsi: 200
  [-] sheypoor: 429 (rate limited)
  [+] rubika: 200
  ...
  Round 1 done: 85 success / 7 failed in 12.3s
```

---

## Adding New Services

Edit `backend/api.py` and add entries to `get_services()`:

```python
# JSON POST (most common)
j("myservice", "https://api.myservice.com/auth/otp", {"phone": n0})

# Custom headers
custom_json("special", "https://special.com/otp", {"phone": n},
    {"User-Agent": "...", "X-Custom": "value"})
```

**Verification checklist:**

1. Test manually with `curl` first
2. Confirm it returns `200`, `201`, `202`, or `204`
3. Handle rate-limiting (429) gracefully -- the tool already does
4. Add the service to the appropriate section in `api.py`

---

## Performance Tuning

| Setting | Recommendation |
|---|---|
| `--threads` | Start at `10`, increase to `30-50` on fast connections |
| `--timeout` | `5` is safe; lower to `3` for aggressive speed |
| `--delay` | `0.05` works well; increase if services start rate-limiting |
| `--rounds` | `3-5` is usually sufficient to trigger SMS flood |

- A single round with ~90 services typically completes in **10-20 seconds** with 10 threads
- Total SMS volume per round is approximately 90 messages per target number

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| All services fail with timeout | No internet / firewall blocking | Check connectivity, try `--timeout 10` |
| Many 429 errors | Rate limiting by services | Increase `--delay` to `0.2` or `0.5` |
| "Invalid Iranian number" | Wrong format | Ensure the number is a valid 10-digit Iranian mobile |
| Web UI won't load | Flask not installed | Run `pip install -r requirements.txt` |
| Web UI port conflict | Port 5000 in use | Set `PORT=8080` environment variable |

---

## Disclaimer

This tool simulates traffic to public API endpoints for **security testing** purposes. The services listed are public Iranian platforms; this tool does not exploit any vulnerability -- it simply sends legitimate OTP requests at an accelerated rate. **Do not use this tool to harass, spam, or cause nuisance to individuals.** You are responsible for complying with all applicable laws.
