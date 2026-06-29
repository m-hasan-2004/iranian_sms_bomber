import os
import sys
import json
import uuid
import time
import threading
import queue
import io

from flask import Flask, request, jsonify, send_from_directory, Response
from flask_cors import CORS

sys.path.insert(0, os.path.dirname(__file__))
from main import normalize_number, send_one, attack_single_number
from api import get_services

app = Flask(__name__, static_folder=None)
CORS(app)

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")

jobs = {}
jobs_lock = threading.Lock()


class QueueWriter(io.StringIO):
    def __init__(self, q):
        super().__init__()
        self.q = q

    def write(self, s):
        if s:
            self.q.put(s)

    def flush(self):
        pass


def run_job(job_id, numbers, rounds, threads, timeout, delay, pause):
    old_stdout = sys.stdout
    old_stderr = sys.stderr
    qw = QueueWriter(jobs[job_id]["queue"])
    sys.stdout = qw
    sys.stderr = qw
    try:
        results = []
        for idx, raw in enumerate(numbers, 1):
            print(f"\n>>> Processing number {idx}/{len(numbers)}: {raw}", flush=True)
            try:
                result = attack_single_number(raw, rounds, threads, timeout, delay)
                results.append(result)
            except ValueError as e:
                print(f"  [!] Skipping {raw}: {e}", flush=True)
                continue
            if idx < len(numbers):
                print(f"\n  Pausing {pause}s before next number...", flush=True)
                time.sleep(pause)
        jobs[job_id]["results"] = results
    except Exception as e:
        print(f"[ERROR] {e}", flush=True)
    finally:
        sys.stdout = old_stdout
        sys.stderr = old_stderr
        jobs[job_id]["done"] = True
        jobs[job_id]["queue"].put(None)


@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)


@app.route("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.route("/api/services", methods=["GET"])
def list_services():
    try:
        number = request.args.get("number", "09120000000")
        n = normalize_number(number)
        services = get_services(n)
        return jsonify({"count": len(services), "services": [s[0] for s in services]})
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/start", methods=["POST"])
def start_job():
    data = request.json
    numbers = data.get("numbers", [])
    rounds = max(1, int(data.get("rounds", 1)))
    threads = max(1, min(100, int(data.get("threads", 10))))
    timeout = max(1, min(30, int(data.get("timeout", 5))))
    delay = float(data.get("delay", 0.05))
    pause = float(data.get("pause", 1.0))

    if not numbers:
        return jsonify({"error": "No numbers provided"}), 400

    # Validate numbers
    for num in numbers:
        try:
            normalize_number(num)
        except ValueError as e:
            return jsonify({"error": str(e)}), 400

    job_id = str(uuid.uuid4())[:8]
    with jobs_lock:
        jobs[job_id] = {
            "queue": queue.Queue(),
            "done": False,
            "results": [],
        }

    t = threading.Thread(target=run_job, args=(job_id, numbers, rounds, threads, timeout, delay, pause), daemon=True)
    t.start()

    return jsonify({"job_id": job_id})


@app.route("/api/stream/<job_id>")
def stream_job(job_id):
    with jobs_lock:
        if job_id not in jobs:
            return jsonify({"error": "Job not found"}), 404
        q = jobs[job_id]["queue"]

    def generate():
        while True:
            try:
                item = q.get(timeout=30)
            except queue.Empty:
                # Send keepalive
                yield ": keepalive\n\n"
                continue
            if item is None:
                with jobs_lock:
                    results = jobs[job_id]["results"]
                yield f"data: {json.dumps({'type': 'done', 'results': results})}\n\n"
                break
            yield f"data: {json.dumps({'type': 'log', 'text': item})}\n\n"

    return Response(
        generate(),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@app.route("/api/status/<job_id>")
def job_status(job_id):
    with jobs_lock:
        if job_id not in jobs:
            return jsonify({"error": "Job not found"}), 404
        return jsonify({"done": jobs[job_id]["done"], "results": jobs[job_id]["results"]})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"\n  SMS Bomber Web UI")
    print(f"  ==================")
    print(f"  Open http://localhost:{port} in your browser\n")
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
