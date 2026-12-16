import base64, datetime, json, os, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from zoneinfo import ZoneInfo

def jwt():
    p = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + 30*86400}).encode()).decode().rstrip("=")
    return f"eyJhbGciOiJIUzI1NiJ9.{p}.sig"

W = ZoneInfo("Europe/Warsaw")
now = datetime.datetime.now(W)
fmt = lambda d: d.strftime("%Y-%m-%dT%H:%M:%S")
today = now.replace(hour=0, minute=0, second=0, microsecond=0)

def cls(i, name, status, reason, st, avail, trainer="Anna Nowak", zone="SALA FITNESS", dur="PT55M", mine=False):
    return {"Id": i, "Status": status, "StatusReason": reason, "Name": name, "StartTime": fmt(st), "Trainer": trainer,
            "Duration": dur, "Users": [{"Id": 1, "IsCurrentUser": True}] if mine else [],
            "BookingIndicator": {"Indicator": 0, "Limit": 20, "Available": avail}, "_zone": zone}

CLASSES = [
    cls(1, "Morning Yoga", "Unavailable", "Class already ended", today + datetime.timedelta(hours=7), 4, "Ola Kowalska", "SALA JOGI"),
    cls(2, "Body Pump", "Bookable", None, now + datetime.timedelta(hours=3), 12, "Marek Wiśniewski"),
    cls(3, "Zumba", "Awaitable", None, now + datetime.timedelta(hours=4), 0, "Kasia Lis"),
    cls(4, "Cross Training", "FullBooked", None, now + datetime.timedelta(hours=5), 0, "Piotr Zając", "STREFA FUNCTIONAL"),
    cls(5, "Pilates", "Bookable", None, now + datetime.timedelta(hours=6), 3, "Ola Kowalska", "SALA JOGI", mine=True),
    cls(10, "Pilates", "Unavailable", "Too soon to book", now + datetime.timedelta(hours=48, seconds=180), 3, "Anna Nowak", "SALA JOGI"),
    cls(11, "Spinning", "Unavailable", "Too soon to book", now + datetime.timedelta(hours=48, seconds=240), 8, "Tomek Bąk", "SALA ROWEROWA", "PT45M"),
    cls(12, "Stretching", "Unavailable", "Too soon to book", now + datetime.timedelta(hours=60), 15, "Kasia Lis", "SALA JOGI", "PT30M"),
    cls(13, "Body Pump", "Bookable", None, today + datetime.timedelta(days=1, hours=18), 18, "Marek Wiśniewski"),
]
booked = {5}
attempts = {}

def activity(c):
    st = datetime.datetime.fromisoformat(c["StartTime"])
    return {"Id": c["Id"], "Type": "GroupClass", "Name": c["Name"], "StartTime": c["StartTime"],
            "EndTime": fmt(st + datetime.timedelta(minutes=55)), "Club": "Zdrofit Mock Club", "Zone": c["_zone"],
            "TrainerDisplayName": c["Trainer"], "IsStandBy": c["Id"] == 3, "StandByQueueNumber": 2 if c["Id"] == 3 else None,
            "CanCancel": True, "Users": [{"Id": 1}]}

PORT = int(os.environ.get("MOCK_PORT", "8787"))
UPDATE_DIR = os.environ.get("MOCK_UPDATE_DIR")

class H(BaseHTTPRequestHandler):
    def send(self, code, body, headers=None):
        b = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)
    def send_file(self, name):
        path = os.path.join(UPDATE_DIR or "", os.path.basename(name))
        if not UPDATE_DIR or not os.path.isfile(path):
            return self.send(404, {})
        with open(path, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        if self.path == "/latest.json" or self.path.startswith("/update/"):
            return self.send_file(self.path)
        if self.path.endswith("/Clubs/GetAvailableClassesClubs"):
            return self.send(200, [
                {"Id": 1, "Name": "Mock", "FullName": "Zdrofit Mock Club", "Address": "Testowa 1", "City": {"Name": "Warszawa"}},
                {"Id": 2, "Name": "Wola", "FullName": "Zdrofit Wola", "Address": "Jana Kazimierza 64", "City": {"Name": "Warszawa"}},
                {"Id": 3, "Name": "Kraków", "FullName": "Zdrofit Kraków Galeria", "Address": "Pawia 5", "City": {"Name": "Kraków"}}])
        if "/MyCalendar/MyCalendar/GetCalendar" in self.path:
            items = [activity(c) for c in CLASSES if c["Id"] in booked]
            return self.send(200, {"FutureItems": {"Page": 1, "HasMore": False, "Items": items}, "PastItems": {"Items": []}})
        self.send(404, {})
    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        if self.path.endswith("/Auth/Login"):
            return self.send(200, {"User": {"Member": {"FirstName": "Test", "LastName": "User"}}}, {"jwt-token": jwt()})
        if self.path.endswith("/Auth/Login/Identity"):
            return self.send(200, {})
        if self.path.endswith("/WeeklyClasses"):
            by_zone = {}
            for c in CLASSES:
                item = {k: v for k, v in c.items() if k != "_zone"}
                if c["Id"] in booked:
                    item["Users"] = [{"Id": 1, "IsCurrentUser": True}]
                by_zone.setdefault(c["_zone"], []).append(item)
            return self.send(200, {"CalendarData": [{"ZoneName": z, "ClassesPerHour": [{"Hour": "x", "ClassesPerDay": [items]}]} for z, items in by_zone.items()]})
        if self.path.endswith("/SummarizeBookingCancellation"):
            cid = json.loads(raw or b"{}").get("timeTableEventId")
            c = next((c for c in CLASSES if c["Id"] == cid), None)
            late = c is not None and datetime.datetime.fromisoformat(c["StartTime"]).replace(tzinfo=W) - datetime.datetime.now(W) < datetime.timedelta(hours=12)
            warnings = [{"Text": "Late cancellation", "Description": "This class starts in less than 12 hours.", "AdditionalDescription": None}] if late else []
            return self.send(200, {"HasWarnings": bool(warnings), "Warnings": warnings})
        if self.path.endswith("/CancelBooking"):
            booked.discard(json.loads(raw or b"{}").get("classId"))
            return self.send(200, {})
        if self.path.endswith("/BookClass"):
            cid = json.loads(raw or b"{}").get("classId")
            attempts[cid] = attempts.get(cid, 0) + 1
            if cid in (10, 11) and attempts[cid] <= 4:
                return self.send(400, {"Errors": [{"Message": "Too soon to book", "Code": "TooSoonToBook"}]})
            booked.add(cid)
            return self.send(200, {"Status": "Booked"})
        self.send(404, {})
    def log_message(self, *a):
        pass

print(f"Mock Zdrofit API on http://127.0.0.1:{PORT}/ClientPortal2 (any email and password log in)")
ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
