//! The items Orca's bots keep for the user that need an answer ("needs you" in Orca), read through Orca's CLI on a
//! thread of its own and shown on the bots' scribes. Read only: nothing here changes or answers an item. One pass is
//! `bot list`, then one `bot item list` a bot (Orca has no call for every bot at once). An item is shown once: on the
//! chat it was made in, else on another live chat of its bot, else among the asleep ones (the header's count).
use crate::{
    mask, orca,
    orcachat::{self, Ask, Place},
    registry::{clip_to, Session},
    status,
};
use serde::Serialize;
use serde_json::Value;
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

/// Between two passes; longer when a pass is slow (`pause`).
const EVERY: Duration = Duration::from_secs(30);
/// After a pass that found no Orca, or no bots.
const EVERY_IDLE: Duration = Duration::from_secs(60);
/// The longest wait after a slow pass: an item answered in Orca leaves the hall within about this time.
const EVERY_MAX: Duration = Duration::from_secs(120);
/// How long one CLI call may take before it is killed.
const TIMEOUT: Duration = Duration::from_secs(5);
const STATUS: &str = "orca items";

/// One item as the PC's own page gets it: its texts masked and clipped here.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Item {
    pub number: u64,
    pub bot: String,
    pub title: String,
    /// What the bot asks: Orca's short form of the question, else its first line; empty when it has none.
    pub ask: String,
    #[serde(skip)]
    bot_id: String,
    /// The Orca chat it was made in.
    #[serde(skip)]
    chat: String,
}

/// Every item once: by the live session that shows it, and those of bots with no live chat.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Shown {
    pub by_session: BTreeMap<String, Vec<Item>>,
    pub asleep: Vec<Item>,
}

/// What the network view gets: no title, no question, no bot's name (the sessions' counts are on the roster).
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Counts {
    pub asleep: usize,
}

impl Shown {
    pub fn total(&self) -> usize {
        self.asleep.len() + self.by_session.values().map(Vec::len).sum::<usize>()
    }
    pub fn counts(&self) -> Counts {
        Counts { asleep: self.asleep.len() }
    }
}

/// What the poll loop and the reader's thread share.
#[derive(Default)]
struct State {
    items: Vec<Item>,
    /// The bots whose list failed at the last pass.
    failed: HashSet<String>,
    /// The live chats at the last tick, for the thread to learn whose they are.
    live: Vec<String>,
    /// Chat id -> the folder workspace it lives in (a bot's bears the bot's name); None for a project's chat.
    homes: HashMap<String, Option<String>>,
}

#[derive(Default)]
pub struct Hub(Mutex<State>);

impl Hub {
    /// Hands over the live chats, sets each session's `bot_items` and gives what to show.
    pub fn apply(&self, roster: &mut [Session]) -> Shown {
        let mut st = crate::lock(&self.0);
        st.live = roster.iter().filter_map(|s| s.orca_chat.clone()).collect();
        let shown = assign(&st.items, roster, &st.homes);
        drop(st);
        for s in roster.iter_mut() {
            s.bot_items = shown.by_session.get(&s.id).map_or(0, Vec::len);
        }
        shown
    }
}

/// Each item to one place. Two sessions can carry one chat id (a `claude` started inside a chat): the first has it.
fn assign(items: &[Item], roster: &[Session], homes: &HashMap<String, Option<String>>) -> Shown {
    let mut shown = Shown::default();
    for item in items {
        let is_home = |chat: &str| homes.get(chat).and_then(Option::as_ref).is_some_and(|h| h.eq_ignore_ascii_case(&item.bot));
        let on = |want: &dyn Fn(&str) -> bool| roster.iter().find(|s| s.orca_chat.as_deref().is_some_and(want));
        match on(&|c| c == item.chat).or_else(|| on(&is_home)) {
            Some(s) => shown.by_session.entry(s.id.clone()).or_default().push(item.clone()),
            None => shown.asleep.push(item.clone()),
        }
    }
    shown
}

/// How many wait on the user, each matter once: petitions, closing questions and items. A closing question of a chat
/// that has items is not counted beside them (a bot that files an item ends its turn asking the same), and none is while
/// `questions` are off in Settings.
pub fn waiting(roster: &[Session], shown: &Shown, questions: bool) -> usize {
    shown.total() + roster.iter().filter(|s| s.waits_on_person(questions) && (s.status == "waiting" || s.bot_items == 0)).count()
}

fn text(v: &Value, max: usize) -> String {
    let line = v.as_str().unwrap_or_default().split_whitespace().collect::<Vec<_>>().join(" ");
    clip_to(&mask::mask(&line), max)
}

/// The items of one bot's answer; a snoozed one waits until its hour, as in Orca.
fn items_of(answer: &Value, bot_id: &str, bot: &str, now_ms: i64) -> Vec<Item> {
    let list = answer["items"].as_array().map(Vec::as_slice).unwrap_or_default();
    list.iter()
        .filter(|i| i["status"] == "needs_you" && i["snoozedUntil"].as_i64().is_none_or(|until| until <= now_ms))
        .filter_map(|i| {
            let q = &i["question"];
            let ask = if q["gist"].as_str().is_some_and(|g| !g.trim().is_empty()) { &q["gist"] } else { &q["text"] };
            Some(Item {
                number: i["number"].as_u64()?,
                bot: bot.into(),
                title: text(&i["title"], 120),
                ask: text(ask, 300),
                bot_id: bot_id.into(),
                chat: i["chat"]["id"].as_str().unwrap_or_default().into(),
            })
        })
        .collect()
}

/// What one pass over the bots gave.
#[derive(Debug, Default, PartialEq)]
struct Pass {
    bots: usize,
    items: Vec<Item>,
    /// The bots whose list failed, and how many of them had failed the pass before too.
    failed: HashSet<String>,
    lost: usize,
}

/// One pass over every bot. A bot whose list fails keeps its last items (`last`) once; when it had failed the pass before
/// too (`failed`) they go, as they may be answered since.
fn read(ask: Ask, last: &[Item], failed: &HashSet<String>, now_ms: i64) -> Result<Pass, String> {
    let answer = ask(&["bot", "list", "--json"])?;
    let bots = answer["bots"].as_array().ok_or("orca gave no list of bots")?;
    let mut pass = Pass { bots: bots.len(), ..Pass::default() };
    for b in bots {
        // the id (a UUID, as a chat's) is passed on, never the name: a name could read as a flag
        let Some(id) = b["id"].as_str().filter(|id| crate::registry::valid_orca_chat(id)) else { continue };
        match ask(&["bot", "item", "list", "--bot", id, "--status", "needs-you", "--limit", "100", "--json"]) {
            Ok(a) => pass.items.extend(items_of(&a, id, b["name"].as_str().unwrap_or_default(), now_ms)),
            Err(_) => {
                if failed.contains(id) {
                    pass.lost += 1;
                } else {
                    pass.items.extend(last.iter().filter(|i| i.bot_id == id).cloned());
                }
                pass.failed.insert(id.into());
            }
        }
    }
    Ok(pass)
}

/// The homes of the live chats not known yet, asked only while an item's own chat is not live. A failure is asked again.
fn learn_homes(ask: Ask, items: &[Item], live: &[String], known: &HashMap<String, Option<String>>) -> Vec<(String, Option<String>)> {
    if items.iter().all(|i| live.contains(&i.chat)) {
        return vec![];
    }
    let new = live.iter().filter(|c| !known.contains_key(*c) && crate::registry::valid_orca_chat(c));
    new.filter_map(|c| {
        let home = match orcachat::place(&ask(&["agent", "show", c, "--json"]).ok()?)? {
            Place::Folder { name } => Some(name),
            Place::Project { .. } => None,
        };
        Some((c.clone(), home))
    })
    .collect()
}

/// The wait after a pass that took `took`: a twentieth of the time at most goes into asking, but never a wait over `EVERY_MAX`.
fn pause(took: Duration, idle: bool) -> Duration {
    (if idle { EVERY_IDLE } else { EVERY }).max((took * 20).min(EVERY_MAX))
}

/// One pass into the hub. `misses`: the passes in a row that found no Orca; the items go at the second (Orca was
/// closed), so one slow answer does not blink them. True when there is nothing to watch for now.
fn step(hub: &Hub, ask: Ask, misses: &mut u32, now_ms: i64) -> bool {
    let (last, failed, live, known) = {
        let st = crate::lock(&hub.0);
        (st.items.clone(), st.failed.clone(), st.live.clone(), st.homes.clone())
    };
    match read(ask, &last, &failed, now_ms) {
        Ok(pass) => {
            *misses = 0;
            let learned = learn_homes(ask, &pass.items, &live, &known);
            let mut st = crate::lock(&hub.0);
            st.items = pass.items;
            st.failed = pass.failed;
            st.homes.extend(learned);
            let live = st.live.clone();
            st.homes.retain(|c, _| live.contains(c));
            drop(st);
            match pass.lost {
                0 => status::report_change(STATUS, status::State::Ok, "reads the bots' items"),
                n => status::report_change(STATUS, status::State::Warn, format!("orca does not give the items of {n} of {} bots", pass.bots)),
            }
            pass.bots == 0
        }
        Err(e) => {
            *misses += 1;
            if *misses >= 2 {
                crate::lock(&hub.0).items.clear();
                // said only where it worked before: Orca, and its bots, are optional
                if status::entry(STATUS).is_some() {
                    status::report_change(STATUS, status::State::Warn, e);
                }
            }
            true
        }
    }
}

/// Starts the reader's thread (never in demo mode).
pub fn spawn(hub: Arc<Hub>) {
    thread::spawn(move || {
        let ask = |args: &[&str]| orcachat::answer(&orca::orca_output(args, TIMEOUT)?.stdout);
        let mut misses = 0;
        loop {
            let started = Instant::now();
            // the answers come from another program: a panic in a pass is logged, the next runs
            let idle = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| step(&hub, &ask, &mut misses, crate::now_ms())));
            if idle.is_err() {
                status::report(STATUS, status::State::Error, "a read of the bots' items panicked, skipped");
            }
            thread::sleep(pause(started.elapsed(), idle.unwrap_or(true)));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::registry::tests_session;
    use serde_json::json;
    use std::cell::RefCell;

    const RANGER: &str = "aaaaaaaa-0000-4000-8000-000000000001";
    const SCOUT: &str = "aaaaaaaa-0000-4000-8000-000000000002";
    const HOME: &str = "cccccccc-0000-4000-8000-000000000001";
    const OTHER: &str = "cccccccc-0000-4000-8000-000000000002";

    fn raw(number: u64, chat: &str) -> Value {
        // the shape of Orca 1.4.320's answer, two decisions in one item
        json!({"uid": "u", "number": number, "title": "Pick a trail", "status": "needs_you", "chat": {"id": chat, "kind": "home", "title": "t"},
            "question": {"eventId": "e1", "text": "Long\ntext", "gist": "North or south?", "decisions": [{"question": "a"}, {"question": "b"}]}, "snoozedUntil": null})
    }
    fn item(number: u64, bot: &str, chat: &str) -> Item {
        Item { number, bot: bot.into(), title: "Pick a trail".into(), ask: "North or south?".into(), bot_id: if bot == "Ranger" { RANGER } else { SCOUT }.into(), chat: chat.into() }
    }
    fn chat(id: &str, chat: &str) -> Session {
        Session { orca_chat: Some(chat.into()), ..tests_session(id) }
    }
    fn bots() -> Result<Value, String> {
        Ok(json!({"bots": [{"id": RANGER, "name": "Ranger"}, {"id": SCOUT, "name": "Scout"}]}))
    }
    /// A fake CLI: the first reply whose words are all in the call.
    fn cli<'a>(replies: &'a [(&'a str, Result<Value, String>)], calls: &'a RefCell<Vec<String>>) -> impl Fn(&[&str]) -> Result<Value, String> + 'a {
        move |args| {
            let line = args.join(" ");
            calls.borrow_mut().push(line.clone());
            replies.iter().find(|(p, _)| p.split(' ').all(|w| args.contains(&w))).map_or_else(|| Err("orca failed: Unknown command".into()), |(_, r)| r.clone())
        }
    }

    #[test]
    fn a_pass_reads_every_bot_and_counts_items_not_questions() {
        let calls = RefCell::default();
        let replies = [(RANGER, Ok(json!({"items": [raw(4, HOME), raw(5, OTHER)]}))), (SCOUT, Ok(json!({"items": []}))), ("bot list", bots())];
        let got = read(&cli(&replies, &calls), &[], &HashSet::new(), 0).unwrap();
        assert_eq!(got, Pass { bots: 2, items: vec![item(4, "Ranger", HOME), item(5, "Ranger", OTHER)], ..Pass::default() });
        let calls = calls.into_inner();
        assert_eq!(calls[1], format!("bot item list --bot {RANGER} --status needs-you --limit 100 --json"));
        assert!(calls.len() == 3 && calls[1..].iter().all(|c| c.starts_with("bot item list ")), "reads only: {calls:?}");
    }

    #[test]
    fn a_bot_that_does_not_answer_keeps_its_last_items() {
        let calls = RefCell::default();
        let replies = [(RANGER, Err("timeout".into())), (SCOUT, Ok(json!({"items": []}))), ("bot list", bots())];
        let last = [item(4, "Ranger", HOME), item(9, "Scout", OTHER)];
        assert_eq!(read(&cli(&replies, &calls), &last, &HashSet::new(), 0).unwrap().items, [item(4, "Ranger", HOME)]);
    }

    #[test]
    fn a_snoozed_or_settled_item_is_left_out() {
        let with = |k: &str, v: Value| {
            let mut i = raw(1, HOME);
            i[k] = v;
            json!({"items": [i]})
        };
        assert!(items_of(&with("snoozedUntil", json!(2000)), RANGER, "Ranger", 1000).is_empty());
        assert_eq!(items_of(&with("snoozedUntil", json!(2000)), RANGER, "Ranger", 2000).len(), 1, "its hour has come");
        assert!(items_of(&with("status", json!("done")), RANGER, "Ranger", 0).is_empty());
        assert!(items_of(&json!({}), RANGER, "Ranger", 0).is_empty(), "an unknown shape gives none");
    }

    #[test]
    fn texts_leave_masked_on_one_line_and_clipped() {
        let mut i = raw(1, HOME);
        i["title"] = json!("use token=Abcdefghij0123456789xyz\nnow");
        i["question"] = json!({"gist": "", "text": "word ".repeat(200)});
        let got = &items_of(&json!({"items": [i]}), RANGER, "Ranger", 0)[0];
        assert!(!got.title.contains("Abcdefghij") && !got.title.contains('\n'), "{}", got.title);
        assert!(got.ask.starts_with("word word") && got.ask.chars().count() <= 301, "no gist: the question, clipped");
    }

    #[test]
    fn an_item_shows_on_its_chat_then_on_its_bots_other_chat_then_asleep() {
        let homes = HashMap::from([(OTHER.to_string(), Some("ranger".to_string())), ("p".into(), None)]);
        let items = [item(4, "Ranger", HOME), item(5, "Ranger", "gone"), item(6, "Scout", "gone")];
        let both = [chat("other", OTHER), chat("home", HOME), chat("home-nested", HOME), chat("project", "p"), tests_session("plain")];
        let got = assign(&items, &both, &homes);
        assert_eq!(got.by_session, BTreeMap::from([("home".into(), vec![items[0].clone()]), ("other".into(), vec![items[1].clone()])]));
        assert_eq!((got.asleep.clone(), got.total()), (vec![items[2].clone()], 3), "each item once");
        assert_eq!(assign(&items, &[], &homes).asleep.len(), 3, "no live chat: all asleep");
    }

    #[test]
    fn homes_are_asked_once_and_only_for_an_item_with_no_live_chat() {
        let calls = RefCell::default();
        let show = |worktree: &str, name: &str| Ok(json!({"places": [{"kind": "chat", "worktreeId": worktree, "workspace": name}]}));
        let replies = [(OTHER, show("folder:1", "Ranger")), (HOME, show("r::/p", "p"))];
        let ask = cli(&replies, &calls);
        let live = [OTHER.to_string(), HOME.to_string(), "--bad".into()];
        assert!(learn_homes(&ask, &[item(1, "Ranger", HOME)], &live, &HashMap::new()).is_empty() && calls.borrow().is_empty());
        let got = learn_homes(&ask, &[item(1, "Ranger", "gone")], &live, &HashMap::new());
        assert_eq!(got, [(OTHER.into(), Some("Ranger".into())), (HOME.into(), None)]);
        assert_eq!(calls.borrow().len(), 2);
        assert!(learn_homes(&ask, &[item(1, "Ranger", "gone")], &live, &got.into_iter().collect()).is_empty() && calls.borrow().len() == 2, "known: not asked again");
    }

    #[test]
    fn no_orca_says_nothing_and_a_closed_one_clears_at_the_second_miss() {
        let (hub, calls, mut misses) = (Hub::default(), RefCell::default(), 0);
        let none = cli(&[], &calls);
        assert!(step(&hub, &none, &mut misses, 0) && step(&hub, &none, &mut misses, 0), "nothing to watch");
        assert!(status::entry(STATUS).is_none(), "Orca is optional: no warning");
        let calls = RefCell::default();
        let replies = [(RANGER, Ok(json!({"items": [raw(4, HOME), raw(5, "gone")]}))), (SCOUT, Ok(json!({"items": []}))), ("bot list", bots())];
        assert!(!step(&hub, &cli(&replies, &calls), &mut misses, 0));
        let mut roster = [chat("home", HOME)];
        let shown = hub.apply(&mut roster);
        assert_eq!((shown.total(), roster[0].bot_items), (2, 1), "the item of a chat that is gone is asleep");
        step(&hub, &none, &mut misses, 0);
        assert_eq!(hub.apply(&mut roster).total(), 2, "one miss keeps them");
        step(&hub, &none, &mut misses, 0);
        assert_eq!((hub.apply(&mut roster).total(), roster[0].bot_items), (0, 0));
        assert_eq!(status::entry(STATUS).map(|e| e.state), Some(status::State::Warn));
        // the same for one bot whose list fails while the others answer
        let one_fails = [(RANGER, Err("orca failed: no".into())), (SCOUT, Ok(json!({"items": [raw(6, "gone")]}))), ("bot list", bots())];
        let state = || status::entry(STATUS).map(|e| e.state);
        step(&hub, &cli(&replies, &calls), &mut misses, 0);
        step(&hub, &cli(&one_fails, &calls), &mut misses, 0);
        assert_eq!((hub.apply(&mut roster).total(), state()), (3, Some(status::State::Ok)), "one failure keeps its items");
        step(&hub, &cli(&replies, &calls), &mut misses, 0);
        step(&hub, &cli(&one_fails, &calls), &mut misses, 0);
        assert_eq!(hub.apply(&mut roster).total(), 3, "an answer in between starts the count again");
        step(&hub, &cli(&one_fails, &calls), &mut misses, 0);
        assert_eq!((hub.apply(&mut roster).total(), state()), (1, Some(status::State::Warn)), "gone at the second, and said; the other bot's stay");
        step(&hub, &cli(&one_fails, &calls), &mut misses, 0);
        assert_eq!((hub.apply(&mut roster).total(), state()), (1, Some(status::State::Warn)), "and stay gone while it fails");
        step(&hub, &cli(&replies, &calls), &mut misses, 0);
        assert_eq!((hub.apply(&mut roster).total(), state()), (2, Some(status::State::Ok)), "back with its next answer");
    }

    #[test]
    fn a_petition_or_a_question_waits_once_each() {
        let s = |id: &str, status: &str, question: Option<&str>| Session { status: status.into(), question: question.map(Into::into), ..tests_session(id) };
        let roster = [s("a", "waiting", None), s("b", "busy", None), s("c", "idle", Some("Which one?")), s("d", "waiting", Some("both")), s("e", "idle", None)];
        assert_eq!(waiting(&roster, &Shown::default(), true), 3, "a, c and d; d is one session though it is both");
        assert_eq!(waiting(&roster, &Shown::default(), false), 2, "questions off: a and d");
        assert_eq!(waiting(&[], &Shown::default(), true), 0);
    }

    #[test]
    fn each_matter_waits_once() {
        let items = |n| Session { bot_items: n, ..tests_session("s") };
        let shown = Shown { by_session: [("s".to_string(), vec![item(4, "Ranger", HOME)])].into(), asleep: vec![item(6, "Scout", "gone")] };
        let asks = |s: Session| Session { question: Some("Shall I?".into()), ..s };
        let blocked = |s: Session| Session { status: "waiting".into(), ..s };
        assert_eq!(waiting(&[items(1)], &shown, true), 2, "one on the chat, one asleep");
        assert_eq!(waiting(&[asks(items(1))], &shown, true), 2, "its closing question is the same matter");
        assert_eq!(waiting(&[blocked(items(1))], &shown, true), 3, "a permission prompt is another");
        assert_eq!(waiting(&[asks(items(0))], &Shown::default(), true), 1);
    }

    #[test]
    fn the_network_view_gets_numbers_only() {
        let shown = Shown { by_session: [("s".to_string(), vec![item(4, "Ranger", HOME)])].into(), asleep: vec![item(6, "Scout", "gone")] };
        assert_eq!(serde_json::to_string(&shown.counts()).unwrap(), r#"{"asleep":1}"#);
        let page = serde_json::to_value(&shown).unwrap();
        assert_eq!(page["bySession"]["s"][0], json!({"number": 4, "bot": "Ranger", "title": "Pick a trail", "ask": "North or south?"}));
    }

    #[test]
    fn a_slow_orca_is_asked_less_often() {
        assert_eq!(pause(Duration::from_millis(600), false), EVERY);
        assert_eq!(pause(Duration::from_millis(4500), false), Duration::from_secs(90));
        assert_eq!(pause(Duration::ZERO, true), EVERY_IDLE);
        assert_eq!(pause(Duration::from_secs(45), false), Duration::from_secs(120), "a hung Orca does not freeze the items for long");
    }
}
