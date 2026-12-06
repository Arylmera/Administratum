//! The Orca plugin's listener. Bound to 127.0.0.1 only, whatever the LAN remote view does (D8), so the fixed secret
//! never meets the network. Every request must come from a loopback peer, carry no `Origin` (a web page's `fetch`
//! always does), name `127.0.0.1:<port>` or `localhost:<port>` as its Host, and carry the secret in `X-Adm-Bridge`.
//! The decision is `route` (pure, tested); the I/O around it is `handle`. Request parsing is the remote view's.

use super::commands::{Commands, Reply};
use super::protocol::{Act, Events, Hello, MAX_ACT_BODY};
use super::state::Bridge;
use crate::remote::{ct_eq, header, read_body, read_head};
use std::{
    io::{BufReader, Read, Write},
    net::{IpAddr, Ipv4Addr, Shutdown, SocketAddr, TcpListener, TcpStream},
    sync::{
        atomic::{AtomicBool, AtomicUsize, Ordering},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};

pub const DEFAULT_PORT: u16 = 7771;
const SECRET_HEADER: &str = "x-adm-bridge";
pub(super) const MAX_BODY: usize = 64 * 1024;
const MAX_CONNECTIONS: usize = 8;
const IO_TIMEOUT: Duration = Duration::from_secs(10);
/// How long `GET /orca/next` is held before its 204 (P0.3: a worker holds 25 s fetches without trouble).
pub const LONG_POLL: Duration = Duration::from_secs(25);

#[derive(Debug, PartialEq, Eq)]
pub enum Route {
    Status(u16),
    Hello,
    Events,
    Next,
    Result,
    Summary,
    Act,
}

/// Why an act was not done (D26): the switch is off (403), the session or department is unknown (404), or it failed
/// (409, with a short reason that names no path).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ActError {
    Off,
    NotFound,
    Failed(String),
}

/// 127.0.0.0/8 or ::1, an IPv4-mapped address judged as its v4.
pub fn loopback(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_loopback(),
        IpAddr::V6(v6) => v6.is_loopback() || v6.to_ipv4_mapped().is_some_and(|v4| v4.is_loopback()),
    }
}

pub fn route(method: &str, target: &str, headers: &[(String, String)], peer: Option<IpAddr>, port: u16, secret: &str) -> Route {
    if !peer.is_some_and(loopback) || header(headers, "origin").is_some() {
        return Route::Status(403);
    }
    let host_ok = header(headers, "host").is_some_and(|h| h == format!("127.0.0.1:{port}") || h == format!("localhost:{port}"));
    if !host_ok {
        return Route::Status(403);
    }
    if secret.is_empty() || !header(headers, SECRET_HEADER).is_some_and(|s| ct_eq(s.as_bytes(), secret.as_bytes())) {
        return Route::Status(401);
    }
    match (method, target) {
        ("POST", "/orca/hello") => Route::Hello,
        ("POST", "/orca/events") => Route::Events,
        ("GET", "/orca/next") => Route::Next,
        ("POST", "/orca/result") => Route::Result,
        ("GET", "/orca/summary") => Route::Summary,
        ("POST", "/orca/act") => Route::Act,
        _ => Route::Status(404),
    }
}

pub struct Config {
    pub port: u16,
    pub secret: String,
    pub long_poll: Duration,
    pub clock: fn() -> i64,
    /// Runs one act from the panel (D28): the app's dispatcher, which also holds the switch (D27).
    pub act: fn(Act) -> Result<(), ActError>,
}

struct Shared {
    config: Config,
    port: u16,
    state: Arc<Mutex<Bridge>>,
    commands: Arc<Commands>,
    stop: AtomicBool,
    connections: AtomicUsize,
}

pub struct Server {
    shared: Arc<Shared>,
    thread: Option<thread::JoinHandle<()>>,
}

impl Server {
    /// Listens on 127.0.0.1:`config.port` (0: any free port); one thread in accept, one short-lived thread per
    /// connection, refused past `MAX_CONNECTIONS`.
    pub fn start(config: Config, state: Arc<Mutex<Bridge>>, commands: Arc<Commands>) -> Result<Server, String> {
        let listener = TcpListener::bind(SocketAddr::from((Ipv4Addr::LOCALHOST, config.port))).map_err(|e| format!("cannot listen on 127.0.0.1:{}: {e}", config.port))?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        let shared = Arc::new(Shared { config, port, state, commands, stop: AtomicBool::new(false), connections: AtomicUsize::new(0) });
        let s = shared.clone();
        let thread = thread::spawn(move || {
            for conn in listener.incoming() {
                if s.stop.load(Ordering::Relaxed) {
                    break;
                }
                let Ok(stream) = conn else { continue };
                let peer = stream.peer_addr().map(|a| a.ip()).ok();
                if !peer.is_some_and(loopback) {
                    continue; // closed unanswered
                }
                if s.connections.fetch_add(1, Ordering::Relaxed) >= MAX_CONNECTIONS {
                    s.connections.fetch_sub(1, Ordering::Relaxed);
                    continue;
                }
                let s = s.clone();
                thread::spawn(move || {
                    handle(stream, peer, &s);
                    s.connections.fetch_sub(1, Ordering::Relaxed);
                });
            }
        });
        Ok(Server { shared, thread: Some(thread) })
    }

    pub fn port(&self) -> u16 {
        self.shared.port
    }
}

impl Drop for Server {
    /// Closes the port; a held long-poll ends within a quarter second.
    fn drop(&mut self) {
        self.shared.stop.store(true, Ordering::Relaxed);
        let _ = TcpStream::connect_timeout(&SocketAddr::from((Ipv4Addr::LOCALHOST, self.shared.port)), Duration::from_secs(1));
        if let Some(t) = self.thread.take() {
            let _ = t.join();
        }
    }
}

/// One request, then a graceful close: the write side is shut first and what the peer still sends is read and
/// dropped (briefly), so Windows ends the connection with a FIN, not a reset that can cost the client the answer.
fn handle(stream: TcpStream, peer: Option<IpAddr>, s: &Shared) {
    let Ok(tail) = stream.try_clone() else { return };
    serve(stream, peer, s);
    let _ = tail.shutdown(Shutdown::Write);
    let _ = tail.set_read_timeout(Some(Duration::from_millis(500)));
    let _ = std::io::copy(&mut (&tail).take(MAX_BODY as u64), &mut std::io::sink());
}

fn serve(stream: TcpStream, peer: Option<IpAddr>, s: &Shared) {
    let _ = stream.set_read_timeout(Some(IO_TIMEOUT));
    let _ = stream.set_write_timeout(Some(IO_TIMEOUT));
    let Ok(clone) = stream.try_clone() else { return };
    let mut r = BufReader::new(clone);
    let mut w = stream;
    let head = match read_head(&mut r) {
        Ok(h) => h,
        Err(code) => return respond(&mut w, code, None),
    };
    let body = |r: &mut BufReader<TcpStream>| read_body(r, header(&head.headers, "content-length"), MAX_BODY);
    match route(&head.method, &head.target, &head.headers, peer, s.port, &s.config.secret) {
        Route::Status(code) => respond(&mut w, code, None),
        Route::Hello => match body(&mut r).and_then(|b| parse::<Hello>(&b)).and_then(|h| h.check().map(|_| h).map_err(|_| 400)) {
            Ok(h) => {
                let accepted = crate::lock(&s.state).hello(h);
                let answer = serde_json::json!({ "protocol": super::protocol::PROTOCOL, "accepted": accepted });
                respond(&mut w, 200, Some(&answer.to_string()));
            }
            Err(code) => respond(&mut w, code, None),
        },
        Route::Events => match body(&mut r).and_then(|b| parse::<Events>(&b)).and_then(|e| e.check().map(|_| e).map_err(|_| 400)) {
            Ok(events) => {
                let now = (s.config.clock)();
                let mut st = crate::lock(&s.state);
                for e in events.events {
                    st.apply(e, now);
                }
                drop(st);
                respond(&mut w, 204, None);
            }
            Err(code) => respond(&mut w, code, None),
        },
        Route::Next => {
            // Held until a command comes, a newer poll replaces this one, the server stops, or `long_poll` ends.
            crate::lock(&s.state).poll_started();
            let me = s.commands.poll_begin();
            let command = s.commands.take(me, s.config.long_poll, &|| s.stop.load(Ordering::Relaxed));
            crate::lock(&s.state).poll_ended((s.config.clock)());
            match command.and_then(|c| serde_json::to_string(&c).ok()) {
                Some(json) => respond(&mut w, 200, Some(&json)),
                None => respond(&mut w, 204, None),
            }
        }
        // The Orca panel's data (D20): the last summary the poll loop built; 204 before the first.
        Route::Summary => {
            let json = crate::lock(&s.state).summary().map(str::to_string);
            match json {
                Some(j) => respond(&mut w, 200, Some(&j)),
                None => respond(&mut w, 204, None),
            }
        }
        // An act from the panel (D26): a small body, checked, then the app's dispatcher.
        Route::Act => match read_body(&mut r, header(&head.headers, "content-length"), MAX_ACT_BODY).and_then(|b| parse::<Act>(&b)).and_then(|a| a.check().map(|_| a).map_err(|_| 400)) {
            Ok(act) => match (s.config.act)(act) {
                Ok(()) => respond(&mut w, 204, None),
                Err(ActError::Off) => respond(&mut w, 403, None),
                Err(ActError::NotFound) => respond(&mut w, 404, None),
                Err(ActError::Failed(why)) => respond(&mut w, 409, Some(&serde_json::json!({ "error": crate::registry::clip_to(&crate::mask::mask(&why), super::protocol::MAX_TITLE) }).to_string())),
            },
            Err(code) => respond(&mut w, code, None),
        },
        Route::Result => match body(&mut r).and_then(|b| parse::<Reply>(&b)).and_then(|x| x.check().map(|_| x).map_err(|_| 400)) {
            Ok(reply) => {
                s.commands.reply(reply); // a result nobody waits for any more is dropped
                respond(&mut w, 204, None);
            }
            Err(code) => respond(&mut w, code, None),
        },
    }
}

fn parse<T: serde::de::DeserializeOwned>(body: &[u8]) -> Result<T, u16> {
    serde_json::from_slice(body).map_err(|_| 400)
}

/// A JSON body or none. Nothing a request carried is ever echoed back.
fn respond(w: &mut impl Write, status: u16, json: Option<&str>) {
    let body = json.unwrap_or("");
    let ctype = if json.is_some() { "application/json" } else { "text/plain; charset=utf-8" };
    let head = format!("HTTP/1.1 {status} {}\r\nContent-Type: {ctype}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n", reason(status), body.len());
    let _ = w.write_all(head.as_bytes()).and_then(|_| w.write_all(body.as_bytes())).and_then(|_| w.flush());
}

fn reason(code: u16) -> &'static str {
    match code {
        200 => "OK",
        204 => "No Content",
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        409 => "Conflict",
        411 => "Length Required",
        413 => "Payload Too Large",
        431 => "Request Header Fields Too Large",
        _ => "Error",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    const SECRET: &str = "0123456789abcdef0123456789abcdef";

    /// The acts the test dispatcher ran, in order.
    static ACTED: Mutex<Vec<Act>> = Mutex::new(Vec::new());

    /// A dispatcher with one answer per kind: Vigil arm ok, cancel off, Open not found, Ci failed, Silence ok.
    fn test_act(a: Act) -> Result<(), ActError> {
        ACTED.lock().unwrap().push(a.clone());
        match a {
            Act::Vigil { arm: true } | Act::Silence { .. } => Ok(()),
            Act::Vigil { arm: false } => Err(ActError::Off),
            Act::Open { .. } => Err(ActError::NotFound),
            Act::Ci { .. } => Err(ActError::Failed("could not open the checks page".into())),
        }
    }

    fn headers(list: &[(&str, &str)]) -> Vec<(String, String)> {
        list.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect()
    }

    fn lo() -> Option<IpAddr> {
        Some(IpAddr::V4(Ipv4Addr::LOCALHOST))
    }

    #[test]
    fn route_refuses_everything_but_a_local_authenticated_client() {
        let ok = headers(&[("host", "127.0.0.1:7771"), (SECRET_HEADER, SECRET)]);
        assert_eq!(route("POST", "/orca/hello", &ok, lo(), 7771, SECRET), Route::Hello);
        assert_eq!(route("POST", "/orca/events", &ok, lo(), 7771, SECRET), Route::Events);
        assert_eq!(route("GET", "/orca/next", &ok, lo(), 7771, SECRET), Route::Next);
        assert_eq!(route("POST", "/orca/result", &ok, lo(), 7771, SECRET), Route::Result);
        assert_eq!(route("GET", "/orca/summary", &ok, lo(), 7771, SECRET), Route::Summary);
        assert_eq!(route("POST", "/orca/act", &ok, lo(), 7771, SECRET), Route::Act);
        assert_eq!(route("GET", "/orca/act", &ok, lo(), 7771, SECRET), Route::Status(404), "an act is a POST");
        assert_eq!(route("POST", "/orca/act", &headers(&[("host", "127.0.0.1:7771")]), lo(), 7771, SECRET), Route::Status(401), "an act needs the secret");
        assert_eq!(route("POST", "/orca/act", &[ok.clone(), headers(&[("origin", "null")])].concat(), lo(), 7771, SECRET), Route::Status(403), "never from a web page");
        assert_eq!(route("POST", "/orca/act", &ok, Some("192.168.1.20".parse().unwrap()), 7771, SECRET), Route::Status(403), "never from the LAN");
        assert_eq!(route("GET", "/orca/summary", &headers(&[("host", "127.0.0.1:7771")]), lo(), 7771, SECRET), Route::Status(401), "the summary needs the secret too");
        assert_eq!(route("GET", "/orca/summary", &ok, Some("192.168.1.20".parse().unwrap()), 7771, SECRET), Route::Status(403));
        assert_eq!(route("GET", "/orca/hello", &ok, lo(), 7771, SECRET), Route::Status(404), "wrong method");
        assert_eq!(route("POST", "/api/answer_petition", &ok, lo(), 7771, SECRET), Route::Status(404), "no remote-view route here");
        let lan = Some("192.168.1.20".parse().unwrap());
        assert_eq!(route("POST", "/orca/hello", &ok, lan, 7771, SECRET), Route::Status(403), "a LAN peer");
        assert_eq!(route("POST", "/orca/hello", &ok, None, 7771, SECRET), Route::Status(403), "no peer");
        let mapped = Some("::ffff:127.0.0.1".parse().unwrap());
        assert_eq!(route("POST", "/orca/hello", &ok, mapped, 7771, SECRET), Route::Hello, "IPv4-mapped loopback");
        let with = |extra: (&str, &str)| [ok.clone(), headers(&[extra])].concat();
        assert_eq!(route("POST", "/orca/hello", &with(("origin", "https://evil.example")), lo(), 7771, SECRET), Route::Status(403), "a web page");
        assert_eq!(route("POST", "/orca/hello", &with(("origin", "null")), lo(), 7771, SECRET), Route::Status(403));
        for host in ["evil.example:7771", "127.0.0.1:7770", "127.0.0.1", "localhost"] {
            let h = headers(&[("host", host), (SECRET_HEADER, SECRET)]);
            assert_eq!(route("POST", "/orca/hello", &h, lo(), 7771, SECRET), Route::Status(403), "host {host}");
        }
        assert_eq!(route("POST", "/orca/hello", &headers(&[("host", "localhost:7771"), (SECRET_HEADER, SECRET)]), lo(), 7771, SECRET), Route::Hello);
        assert_eq!(route("POST", "/orca/hello", &headers(&[("host", "127.0.0.1:7771")]), lo(), 7771, SECRET), Route::Status(401), "no secret");
        assert_eq!(route("POST", "/orca/hello", &headers(&[("host", "127.0.0.1:7771"), (SECRET_HEADER, "wrong")]), lo(), 7771, SECRET), Route::Status(401));
        assert_eq!(route("GET", "/nope", &headers(&[("host", "127.0.0.1:7771")]), lo(), 7771, SECRET), Route::Status(401), "unknown path, no secret: 401 first");
        assert_eq!(route("POST", "/orca/hello", &headers(&[("host", "127.0.0.1:7771"), (SECRET_HEADER, "")]), lo(), 7771, ""), Route::Status(401), "no secret configured: nothing passes");
    }

    fn server(long_poll: Duration) -> (Server, Arc<Mutex<Bridge>>, Arc<Commands>) {
        let state = Arc::new(Mutex::new(Bridge::default()));
        let commands = Arc::new(Commands::default());
        let config = Config { port: 0, secret: SECRET.into(), long_poll, clock: || 1_000, act: test_act };
        (Server::start(config, state.clone(), commands.clone()).unwrap(), state, commands)
    }

    /// One raw request; the status code and the body.
    fn send(port: u16, method: &str, path: &str, secret: Option<&str>, body: &str) -> (u16, String) {
        let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
        let auth = secret.map(|v| format!("X-Adm-Bridge: {v}\r\n")).unwrap_or_default();
        write!(s, "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n{auth}Content-Type: application/json\r\nContent-Length: {}\r\n\r\n{body}", body.len()).unwrap();
        let mut out = String::new();
        s.read_to_string(&mut out).unwrap();
        let code = out[9..12].parse().unwrap();
        (code, out.split_once("\r\n\r\n").map(|(_, b)| b.to_string()).unwrap_or_default())
    }

    fn fixture(name: &str) -> String {
        std::fs::read_to_string(std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../orca-plugin/fixtures/protocol").join(name)).unwrap()
    }

    #[test]
    fn it_listens_on_loopback_only() {
        let (srv, _, _) = server(Duration::from_millis(10));
        let addr = TcpStream::connect(("127.0.0.1", srv.port())).unwrap().peer_addr().unwrap();
        assert!(addr.ip().is_loopback());
        // Not reachable on any other address of this machine: the socket is bound to 127.0.0.1 itself.
        for ip in crate::remote::lan_ipv4() {
            assert!(TcpStream::connect_timeout(&SocketAddr::from((ip, srv.port())), Duration::from_millis(300)).is_err(), "reachable on {ip}");
        }
    }

    #[test]
    fn hello_events_and_long_poll_end_to_end() {
        let (srv, state, _) = server(Duration::from_millis(50));
        let p = srv.port();
        assert_eq!(send(p, "POST", "/orca/hello", Some(SECRET), &fixture("hello.json")), (200, r#"{"accepted":true,"protocol":1}"#.to_string()));
        let other = fixture("hello.json").replace("\"protocol\": 1", "\"protocol\": 2");
        assert_eq!(send(p, "POST", "/orca/hello", Some(SECRET), &other).1, r#"{"accepted":false,"protocol":1}"#);
        send(p, "POST", "/orca/hello", Some(SECRET), &fixture("hello.json"));
        assert_eq!(send(p, "POST", "/orca/events", Some(SECRET), &fixture("events.json")).0, 204);
        assert_eq!(state.lock().unwrap().counts(), (4, 0));
        assert!(!state.lock().unwrap().connected(1_000), "no poll yet");
        assert_eq!(send(p, "GET", "/orca/next", Some(SECRET), "").0, 204);
        assert!(state.lock().unwrap().connected(1_000), "a poll ended just now");
    }

    #[test]
    fn an_act_is_checked_then_dispatched_and_answered() {
        let (srv, _, _) = server(Duration::from_millis(50));
        let p = srv.port();
        let ran = |a: &Act| ACTED.lock().unwrap().iter().filter(|x| *x == a).count();
        let arm = Act::Vigil { arm: true };
        let before = ran(&arm);
        assert_eq!(send(p, "POST", "/orca/act", Some(SECRET), &fixture("act-vigil.json")), (204, String::new()));
        assert_eq!(ran(&arm), before + 1, "dispatched once");
        assert_eq!(send(p, "POST", "/orca/act", Some(SECRET), r#"{"act":"vigil","arm":false}"#).0, 403, "the switch is off");
        assert_eq!(send(p, "POST", "/orca/act", Some(SECRET), &fixture("act-open.json")).0, 404);
        assert_eq!(send(p, "POST", "/orca/act", Some(SECRET), &fixture("act-ci.json")), (409, r#"{"error":"could not open the checks page"}"#.to_string()));
        let bad = Act::Open { session: "../x".into() };
        assert_eq!(send(p, "POST", "/orca/act", Some(SECRET), r#"{"act":"open","session":"../x"}"#).0, 400, "checked before the dispatcher");
        assert_eq!(ran(&bad), 0, "a refused body never reaches the dispatcher");
        assert_eq!(send(p, "POST", "/orca/act", Some(SECRET), &format!(r#"{{"act":"ci","dept":"{}"}}"#, "a".repeat(MAX_ACT_BODY))).0, 413, "1 KiB at most");
        assert_eq!(send(p, "POST", "/orca/act", None, &fixture("act-vigil.json")).0, 401);
    }

    #[test]
    fn the_summary_is_the_last_one_built() {
        let (srv, state, _) = server(Duration::from_millis(10));
        let p = srv.port();
        assert_eq!(send(p, "GET", "/orca/summary", Some(SECRET), ""), (204, String::new()), "none built yet");
        state.lock().unwrap().set_summary(r#"{"protocol":1}"#.into());
        assert_eq!(send(p, "GET", "/orca/summary", Some(SECRET), ""), (200, r#"{"protocol":1}"#.to_string()));
        assert_eq!(send(p, "GET", "/orca/summary", None, "").0, 401);
    }

    #[test]
    fn bad_requests_are_refused_and_change_nothing() {
        let (srv, state, _) = server(Duration::from_millis(10));
        let p = srv.port();
        assert_eq!(send(p, "POST", "/orca/events", None, &fixture("events.json")).0, 401);
        assert_eq!(send(p, "POST", "/orca/events", Some("wrong"), &fixture("events.json")).0, 401);
        assert_eq!(send(p, "POST", "/orca/events", Some(SECRET), "{not json").0, 400);
        assert_eq!(send(p, "POST", "/orca/events", Some(SECRET), r#"{"events":[],"extra":1}"#).0, 400, "unknown field");
        let too_long = fixture("events.json").replace("\"Claude Code\"", &format!("\"{}\"", "x".repeat(300)));
        assert_eq!(send(p, "POST", "/orca/events", Some(SECRET), &too_long).0, 400, "a capped field over its cap");
        // Over the limit: refused from the declared length, before any of the body is read (none is sent here).
        let mut s = TcpStream::connect(("127.0.0.1", p)).unwrap();
        write!(
            s,
            "POST /orca/events HTTP/1.1
Host: 127.0.0.1:{p}
X-Adm-Bridge: {SECRET}
Content-Length: {}

",
            MAX_BODY + 1
        )
        .unwrap();
        let mut out = String::new();
        s.read_to_string(&mut out).unwrap();
        assert!(out.starts_with("HTTP/1.1 413"), "{out}");
        assert_eq!(state.lock().unwrap().counts(), (0, 0));
    }

    #[test]
    fn the_secret_is_never_echoed() {
        let (srv, _, _) = server(Duration::from_millis(10));
        let p = srv.port();
        for (secret, path, body) in [
            (Some(SECRET), "/orca/hello", fixture("hello.json")),
            (Some("wrong-guess"), "/orca/hello", String::new()),
            (Some(SECRET), "/orca/events", "{bad".into()),
            (Some(SECRET), "/nope", String::new()),
        ] {
            let (_, answer) = send(p, "POST", path, secret, &body);
            assert!(!answer.contains(SECRET) && !answer.contains("wrong-guess"), "{path}: {answer}");
        }
    }

    #[test]
    fn a_taken_port_is_an_error_naming_it() {
        let taken = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = taken.local_addr().unwrap().port();
        let config = Config { port, secret: SECRET.into(), long_poll: LONG_POLL, clock: || 0, act: test_act };
        let err = Server::start(config, Arc::new(Mutex::new(Bridge::default())), Arc::default()).err().unwrap();
        assert!(err.contains(&format!("127.0.0.1:{port}")), "{err}");
        assert!(!err.contains(SECRET));
    }

    #[test]
    fn a_command_goes_out_on_the_poll_and_its_result_comes_back() {
        use super::super::commands::Kind;
        let (srv, _, commands) = server(Duration::from_secs(10));
        let p = srv.port();
        const T1: &str = "term_00000000-0000-4000-8000-000000000001";
        let caller = thread::spawn(move || commands.call(Kind::Read, T1, Duration::from_secs(5)));
        let (code, body) = send(p, "GET", "/orca/next", Some(SECRET), "");
        assert_eq!(code, 200);
        let cmd: serde_json::Value = serde_json::from_str(&body).unwrap();
        assert_eq!((cmd["kind"].as_str(), cmd["terminalId"].as_str()), (Some("read"), Some(T1)));
        let id = cmd["id"].as_str().unwrap();
        assert_eq!(send(p, "POST", "/orca/result", Some(SECRET), r#"{"id":"x","ok":true,"extra":1}"#).0, 400, "unknown field");
        assert_eq!(send(p, "POST", "/orca/result", Some(SECRET), &format!(r#"{{"id":"{id}","ok":true,"lines":["a"]}}"#)).0, 204);
        assert_eq!(caller.join().unwrap(), Some(Ok(vec!["a".to_string()])));
        assert_eq!(send(p, "POST", "/orca/result", Some(SECRET), &format!(r#"{{"id":"{id}","ok":true}}"#)).0, 204, "a late result: dropped, no error");
    }

    #[test]
    fn a_new_poll_ends_the_older_one_at_once() {
        let (srv, state, _) = server(Duration::from_secs(10));
        let p = srv.port();
        let first = thread::spawn(move || {
            let t = Instant::now();
            (send(p, "GET", "/orca/next", Some(SECRET), "").0, t.elapsed())
        });
        thread::sleep(Duration::from_millis(300));
        let second = thread::spawn(move || send(p, "GET", "/orca/next", Some(SECRET), "").0);
        let (code, took) = first.join().unwrap();
        assert_eq!(code, 204);
        assert!(took < Duration::from_secs(3), "released by the newer poll, not after 10 s");
        thread::sleep(Duration::from_millis(100));
        assert_eq!(state.lock().unwrap().polls_open(), 1, "one poll held, not two");
        drop(srv);
        assert_eq!(second.join().unwrap(), 204);
    }

    #[test]
    fn dropping_the_server_ends_a_held_poll() {
        let (srv, _, _) = server(Duration::from_secs(60));
        let p = srv.port();
        let poll = thread::spawn(move || send(p, "GET", "/orca/next", Some(SECRET), ""));
        thread::sleep(Duration::from_millis(300)); // the poll is held
        let t = Instant::now();
        drop(srv);
        assert_eq!(poll.join().unwrap().0, 204);
        assert!(t.elapsed() < Duration::from_secs(5), "ended promptly, not after 60 s");
    }
}
