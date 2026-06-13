# Iranian SMS Bomber

A multi-threaded penetration testing tool for sending OTP (One-Time Password) requests to Iranian phone numbers using a large collection of verified Iranian service APIs. Designed for **authorized security assessments only**.

---

## ⚠️ Legal Notice

This tool is for **authorized penetration testing, security research, and educational purposes only**. You must have explicit written permission from the target phone number's owner before using this tool. Unauthorized use may violate:

- Iran's Computer Crimes Law (جرایم رایانه‌ای)
- Anti-Spam and telecommunications regulations
- Other applicable local and international laws

The author assumes no liability for misuse.

---

## Features

- **90+ confirmed working Iranian service endpoints** — all verified to return 200/201/202/204 status codes
- **Voice-call OTP** support via selected services (Digikala, Snapp, Paklean, Digikalajet)
- **Multi-threaded** concurrent execution for maximum throughput
- **Multi-round** attacks — repeat the full bombardment cycle N times
- **Multi-number** targeting — hit multiple numbers in a single run
- **Automatic number normalization** — accepts any Iranian phone format (`0912...`, `+98912...`, `0098912...`, `912...`)
- **Randomized service ordering** each round to avoid pattern detection
- **Configurable** timeouts, thread counts, delays, and pauses
- **Real-time feedback** — per-service success/failure indicators with status codes
- **Aggregate statistics** — per-number and grand totals with success rates

---

## Requirements

- Python **3.8+**
- Internet connection
- Linux/macOS/Windows

---

## Installation

### 1. Clone or download the files

You need three files in the same directory:

| File        | Purpose |
|-------------|---------|
| `api.py`    | Contains all service API definitions |
| `main.py`   | Main bomber engine (CLI entry point) |
| `req.txt`   | Python dependency list |

### 2. Install Python dependencies

```bash
pip install -r req.txt
```

**Contents of `req.txt`:**
```
requests
user-agent
urllib3
```

---

## Usage

### Basic — one number, one round (10 threads)

```bash
python main.py 9125531546
```

### One number, 3 rounds, 20 threads, 4-second timeout

```bash
python main.py 9125531546 --rounds 3 --threads 20 --timeout 4
```

### Multiple numbers

```bash
python main.py 9125531546 9131234567 9171111111
```

### Multiple numbers with custom settings

```bash
python main.py 9125531546 9131234567 --rounds 2 --threads 15 --timeout 5 --delay 0.1 --pause 3
```

---

## Command-line Arguments

| Argument        | Type   | Default | Description |
|----------------|--------|---------|-------------|
| `numbers`       | str[]  | *required* | One or more Iranian phone numbers (any format) |
| `--rounds`      | int    | `1`     | Number of attack rounds per number |
| `--threads`     | int    | `10`    | Concurrent threads (max 100) |
| `--timeout`     | int    | `5`     | Per-request timeout in seconds (max 30) |
| `--delay`       | float  | `0.05`  | Delay (seconds) between service submissions to avoid hammering |
| `--pause`       | float  | `1.0`   | Pause (seconds) between processing different numbers |

---

## Architecture Overview

### `api.py` — Service Definitions

The file exports a single function:

```python
def get_services(number: str) -> list[tuple]:
```

It accepts a **bare 10-digit Iranian number** (e.g., `9125531546`) and returns a list of tuples, each representing one service:

```python
(name, method, url, data, headers, data_type)
```

**Available internal helpers:**

| Helper          | HTTP Method | Data Format  | Use Case |
|-----------------|-------------|--------------|----------|
| `j(name, url, payload)` | POST | JSON body | Most common (JSON API endpoints) |
| `f(name, url, payload_str)` | POST | Form-encoded body | Legacy/HTML form endpoints |
| `gp(name, url, params_dict)` | GET | Query parameters | GET-based APIs |
| `gu(name, url_template)` | GET | URL with embedded params | Simple GET endpoints |
| `custom_json(name, url, payload, headers)` | POST | JSON body | Endpoints requiring custom headers |

**Service categories:**

- **SMS OTP** — ~80+ services that send verification codes via SMS
- **Voice call OTP** — 4 services that call the number with an automated voice OTP
- **Iranian platforms** — Divar, Snapp, Tapsi, Digikala, Alibaba, Rubika, Namava, etc.

### `main.py` — Attack Engine

**Key functions:**

| Function | Purpose |
|----------|---------|
| `normalize_number(raw)` | Strips prefixes, validates 10-digit format |
| `send_one(name, method, url, data, headers, data_type, timeout)` | Single HTTP request executor |
| `attack_single_number(number, rounds, thread_count, timeout, delay)` | Full multi-round, multi-threaded attack on one number |
| `main()` | CLI entry point: parses args, orchestrates multi-number attacks |

**Threading model:**

```
main()
  └─ for each number:
       for each round:
         ThreadPoolExecutor(max_workers=N)
           ├─ send_one(service_1) ──┬─ success/failure
           ├─ send_one(service_2) ──┤
           ├─ ...                   │
           └─ send_one(service_N) ──┘
         Collect & display results
         Wait between rounds
       Wait between numbers
```

---

## Example Output

```
============================================================
TARGETING 2 NUMBER(S)
Rounds per number: 2 | Threads: 10 | Timeout: 5s
============================================================

>>> Processing number 1/2: 9125531546

============================================================
Target: 09125531546  |  Rounds: 2  |  Threads: 10  |  Timeout: 5s
============================================================

--- Round 1/2 ---
  [+] divar: 200
  [+] digikala: 200
  [+] tapsi: 200
  [+] snapp: 200
  [+] alibaba: 200
  [-] sheypoor_fixed: 429 (rate limited)
  [+] rubika: 200
  ...
  Round 1 done: 85 success / 7 failed in 12.3s

--- Round 2/2 ---
  ...
  Round 2 done: 83 success / 9 failed in 11.8s

────────────────────────────────────────
Number 09125531546 complete:
  Total sent:   184
  Successful:   168
  Failed:       16
  Success rate: 91.3%
────────────────────────────────────────

>>> Processing number 2/2: 9131234567
...

============================================================
FINAL SUMMARY
============================================================
    09125531546  |  Sent: 184, OK: 168, Fail: 16
    09131234567  |  Sent: 180, OK: 165, Fail: 15
────────────────────────────────────────────
          TOTAL  |  Sent: 364, OK: 333, Fail: 31
                 |  Success rate: 91.5%
============================================================
```

---

## How It Works

1. **Number normalization** — converts any Iranian phone format to a bare 10-digit number (e.g., `09125531546` → `9125531546`).

2. **Service enumeration** — `get_services()` in `api.py` builds a list of ~90 API calls using the normalized number with country prefixes (`0...`, `+98...`, bare).

3. **Multi-threaded execution** — services are shuffled randomly and submitted concurrently via `ThreadPoolExecutor`. Each service is called with appropriate HTTP method, headers, and payload format.

4. **Result aggregation** — per-round stats, per-number stats, and grand totals are displayed with success rates.

5. **Voice call services** — four endpoints trigger actual phone calls that read the OTP aloud, providing an alternative delivery channel.

---

## Adding New Services

Edit `api.py` and add new entries to `get_services()` using the helper functions:

```python
# JSON POST (most common)
j("myservice", "https://api.myservice.com/auth/otp", {"phone": n0})

# Form POST
f("oldservice", "https://oldservice.com/login", "mobile=" + n0 + "&action=send")

# GET with query parameters
gp("viewservice", "https://viewservice.com/api/otp", {"phone": n, "type": "sms"})

# GET via URL template
gu("simple", f"https://simple.com/send/{n}")

# Custom headers
custom_json("special", "https://special.com/otp", {"phone": n},
    {"User-Agent": "...", "X-Custom": "value"})
```

**Verification checklist for new services:**

1. Test manually with `curl` first
2. Confirm it returns `200`, `201`, `202`, or `204` (not 400, 404, 422, 443)
3. Handle rate-limiting (429) gracefully — the tool already does
4. Add the service to the appropriate section in `api.py`

---

## Performance Tuning

| Setting | Recommendation |
|---------|---------------|
| `--threads` | Start at `10`, increase to `30-50` on fast connections |
| `--timeout` | `5` is safe; lower to `3` for aggressive speed |
| `--delay` | `0.05` works well; increase if services start rate-limiting |
| `--rounds` | `3-5` is usually sufficient to trigger SMS flood |

**Network considerations:**

- A single round with ~90 services typically completes in **10-20 seconds** with 10 threads
- Total SMS volume per round ≈ 90 messages per target number
- With 3 rounds and 5 numbers: ~1,350 SMS messages total

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| All services fail with timeout | No internet / firewall blocking | Check connectivity, try `--timeout 10` |
| Many 429 errors | Rate limiting by services | Increase `--delay` to `0.2` or `0.5` |
| "Invalid Iranian number" | Wrong format | Ensure the number is a valid 10-digit Iranian mobile |
| Low success rate | Dead API endpoints | Run a fresh verification pass on all services |
| SSL errors | Certificate verification | Already disabled (`verify=False`) |

---

## Disclaimer

This tool simulates traffic to public API endpoints for **security testing** purposes. The services listed are public Iranian platforms; this tool does not exploit any vulnerability — it simply sends legitimate OTP requests at an accelerated rate. **Do not use this tool to harass, spam, or cause nuisance to individuals.** You are responsible for complying with all applicable laws.