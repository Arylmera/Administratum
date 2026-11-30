use crate::git;
use serde_json::Value;
use std::{
    fs,
    path::{Path, PathBuf},
};

// ---- GitHub repositories and push output ------------------------------------------------------------------------

/// A GitHub repository, `owner/name`, each part made of `[A-Za-z0-9_.-]` only (it goes into a `gh api` path).
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Repo {
    pub owner: String,
    pub name: String,
}

impl Repo {
    pub fn slug(&self) -> String {
        format!("{}/{}", self.owner, self.name)
    }
}

fn valid_part(s: &str) -> bool {
    !s.is_empty() && s.len() <= 100 && s != "." && s != ".." && s.chars().all(|c| c.is_ascii_alphanumeric() || "_.-".contains(c))
}

/// `owner/repo` of a github.com remote URL (`git@github.com:o/r.git`, `ssh://git@github.com/o/r`,
/// `https://github.com/o/r.git`, `github.com:o/r.git`); None for any other host or shape.
pub fn parse_remote_url(url: &str) -> Option<Repo> {
    let url = url.trim();
    let (host, path) = match url.split_once("://") {
        Some((scheme, rest)) => {
            if !["https", "http", "ssh", "git"].contains(&scheme) {
                return None;
            }
            let (auth, path) = rest.split_once('/')?;
            (auth.rsplit('@').next()?.split(':').next()?, path)
        }
        None => url.split_once(':').map(|(h, p)| (h.rsplit('@').next().unwrap_or(h), p))?,
    };
    if !host.eq_ignore_ascii_case("github.com") {
        return None;
    }
    let path = path.trim_matches('/');
    let path = path.strip_suffix(".git").unwrap_or(path);
    let (owner, name) = path.split_once('/')?;
    (valid_part(owner) && valid_part(name)).then(|| Repo { owner: owner.into(), name: name.into() })
}

/// What a push printed that a watch needs.
#[derive(Debug, PartialEq)]
pub struct PushRef {
    /// The `To <url>` line.
    pub url: Option<String>,
    /// The destination branch of the first ref update.
    pub branch: String,
    /// The new commit's abbreviated SHA; None for a new branch (git prints no range).
    pub short: Option<String>,
}

/// The first branch update of a push's output: `   1a2b3c4..5d6e7f8  main -> main`, `+ 1a2b...3c4d feat -> feat
/// (forced update)`, ` * [new branch]      feat -> feat`, `HEAD -> feat/x`. An up-to-date push, a quiet one (`-q`), a
/// rejected or deleted ref and a tag print no such line: None.
pub fn parse_push_output(output: &str) -> Option<PushRef> {
    let url = output.lines().find_map(|l| l.strip_prefix("To ")).map(|u| u.trim().to_string()).filter(|u| !u.is_empty());
    let hex = |s: &str| s.len() >= 4 && s.chars().all(|c| c.is_ascii_hexdigit());
    for line in output.lines() {
        let l = line.trim();
        let (short, rest) = if let Some(r) = l.strip_prefix("* [new branch]") {
            (None, r)
        } else {
            let l = l.strip_prefix('+').unwrap_or(l).trim_start();
            let Some((range, rest)) = l.split_once(char::is_whitespace) else { continue };
            let Some((old, new)) = range.split_once("...").or_else(|| range.split_once("..")) else { continue };
            if !hex(old) || !hex(new) {
                continue;
            }
            (Some(new.to_ascii_lowercase()), rest)
        };
        let Some((_, dst)) = rest.split_once(" -> ") else { continue };
        let branch = dst.split_whitespace().next().unwrap_or("").trim_start_matches("refs/heads/");
        if valid_ref_name(branch) {
            return Some(PushRef { url, branch: branch.into(), short });
        }
    }
    None
}

/// A branch or remote name safe to join into a path under `.git`: no `..`, no empty part, no backslash or colon.
fn valid_ref_name(n: &str) -> bool {
    !n.is_empty() && !n.contains(['\\', ':', '\0']) && n.split('/').all(|p| !p.is_empty() && p != "." && !p.contains(".."))
}

/// The remote a push command names: the first word after `push` that is no option (`-o` and `--push-option` take a
/// value). May be a configured remote name or a URL.
fn push_remote(command: &str) -> Option<String> {
    let seg = command.split(['&', ';', '|', '\n']).next().unwrap_or("");
    let mut it = seg.split_whitespace().skip_while(|w| *w != "push").skip(1);
    while let Some(w) = it.next() {
        if matches!(w, "-o" | "--push-option" | "--repo" | "--receive-pack" | "--exec") {
            it.next();
        } else if !w.starts_with('-') {
            return Some(w.to_string());
        }
    }
    None
}

// ---- refs and config, read from .git ----------------------------------------------------------------------------

/// The git dir holding HEAD, and the common one holding config, `refs/remotes` and `packed-refs` (the main repo's
/// `.git` for a linked worktree).
struct GitDirs {
    head: PathBuf,
    common: PathBuf,
}

fn git_dirs(cwd: &Path) -> Option<GitDirs> {
    let head = git::head_file(cwd)?;
    let common = match git::worktree_repo(cwd) {
        Some(repo) => repo.join(".git"),
        None => head.parent()?.to_path_buf(),
    };
    Some(GitDirs { head, common })
}

/// A git config as (section, key, value); a section is `remote "origin"` or `branch "main"`, keys lowercased.
type Config = Vec<(String, String, String)>;

fn parse_config(text: &str) -> Config {
    let mut section = String::new();
    let mut out = vec![];
    for line in text.lines() {
        let l = line.trim();
        if l.starts_with(['#', ';']) {
            continue;
        }
        if let Some(h) = l.strip_prefix('[').and_then(|h| h.split_once(']')).map(|(h, _)| h) {
            section = h.split_whitespace().collect::<Vec<_>>().join(" ");
        } else if let Some((k, v)) = l.split_once('=') {
            out.push((section.clone(), k.trim().to_ascii_lowercase(), v.trim().trim_matches('"').to_string()));
        }
    }
    out
}

fn config_get(config: &Config, section: &str, key: &str) -> Option<String> {
    config.iter().find(|(s, k, _)| s == section && k == key).map(|(_, _, v)| v.clone())
}

fn read_config(common: &Path) -> Config {
    fs::read_to_string(common.join("config")).map(|t| parse_config(&t)).unwrap_or_default()
}

/// The full SHA a ref names: its loose file, then `packed-refs`. `name` is `refs/remotes/<remote>/<branch>`.
pub fn read_ref(common: &Path, name: &str) -> Option<String> {
    if !valid_ref_name(name) {
        return None;
    }
    let full = |s: &str| (s.len() == 40 && s.chars().all(|c| c.is_ascii_hexdigit())).then(|| s.to_ascii_lowercase());
    if let Some(sha) = fs::read_to_string(common.join(name)).ok().and_then(|t| full(t.trim())) {
        return Some(sha);
    }
    fs::read_to_string(common.join("packed-refs")).ok()?.lines().find_map(|l| {
        let (sha, r) = l.split_once(' ')?;
        if r.trim() == name {
            full(sha)
        } else {
            None
        }
    })
}

/// What a watch follows: one commit of a GitHub repository, on a branch.
#[derive(Clone, Debug, PartialEq)]
pub struct Target {
    pub repo: Repo,
    pub branch: String,
    /// The full 40-hex SHA.
    pub sha: String,
}

impl Target {
    /// The first 7 characters; the whole `sha` when shorter (empty for a main tracker's ending before any head).
    pub fn sha7(&self) -> &str {
        self.sha.get(..7).unwrap_or(&self.sha)
    }

    /// The real `repos/<owner>/<repo>/commits/<sha>/<what>` path, never the `{owner}/{repo}` placeholders (which
    /// `gh` would fill from its own cwd).
    pub(crate) fn api(&self, what: &str) -> String {
        format!("repos/{}/{}/commits/{}/{what}", self.repo.owner, self.repo.name, self.sha)
    }
}

/// The commit a push sent: the repository from the `To` line (else the remote's `url` in `.git/config`), the branch
/// and short SHA from the ref update line, the full SHA from `refs/remotes/<remote>/<branch>` (git updates it on a
/// successful push), which must start with the short SHA. None for anything else: not GitHub, a quiet or up-to-date
/// push, a push by URL (git keeps no remote ref then), no repository found from `cwd`.
pub fn resolve_push(cwd: &Path, command: &str, output: &str) -> Option<Target> {
    let pushed = parse_push_output(output)?;
    let dirs = git_dirs(cwd)?;
    let config = read_config(&dirs.common);
    let remotes: Vec<(&str, &str)> = config.iter().filter(|(s, k, _)| k == "url" && s.starts_with("remote ")).map(|(s, _, v)| (s["remote ".len()..].trim_matches('"'), v.as_str())).collect();
    let by_name = |n: &str| remotes.iter().find(|(r, _)| *r == n).copied();
    let to = pushed.url.as_deref().and_then(parse_remote_url);
    let remote = match push_remote(command) {
        Some(arg) => by_name(&arg)?,
        None => to.as_ref().and_then(|to| remotes.iter().find(|(_, u)| parse_remote_url(u).as_ref() == Some(to)).copied()).or_else(|| by_name("origin"))?,
    };
    // the configured remote's url, never the transcript's `To` line: that only helped pick the remote above, so crafted
    // output cannot point `gh` at another repository (a url git rewrote, `insteadOf`, is no GitHub url here: no watch)
    let repo = parse_remote_url(remote.1)?;
    let sha = read_ref(&dirs.common, &format!("refs/remotes/{}/{}", remote.0, pushed.branch))?;
    if pushed.short.as_deref().is_some_and(|s| !sha.starts_with(s)) {
        return None;
    }
    Some(Target { repo, branch: pushed.branch, sha })
}

/// A repository and its default branch.
#[derive(Clone, Debug, PartialEq)]
pub struct MainRef {
    pub repo: Repo,
    /// From `refs/remotes/<remote>/HEAD`; None when that file is absent (the caller asks `gh`).
    pub branch: Option<String>,
}

/// The default branch of the repository a folder belongs to: the remote of the current branch (its `branch.<b>.remote`
/// unless that is `.`, else `origin`), the repository from that remote's `url`, the branch from the loose
/// `refs/remotes/<remote>/HEAD` (`ref: refs/remotes/<remote>/<branch>`). None: no git dir, no such remote, not GitHub.
/// Works from a linked worktree (config and refs come from the main repo's `.git`).
pub fn default_branch_of(cwd: &Path) -> Option<MainRef> {
    let dirs = git_dirs(cwd)?;
    let config = read_config(&dirs.common);
    let current = fs::read_to_string(&dirs.head).ok().and_then(|h| h.trim().strip_prefix("ref:")?.trim().strip_prefix("refs/heads/").map(String::from));
    let remote = current.and_then(|b| config_get(&config, &format!("branch \"{b}\""), "remote")).filter(|r| r != ".").unwrap_or_else(|| "origin".into());
    if !valid_ref_name(&remote) {
        return None;
    }
    let repo = parse_remote_url(&config_get(&config, &format!("remote \"{remote}\""), "url")?)?;
    let prefix = format!("refs/remotes/{remote}/");
    let branch = fs::read_to_string(dirs.common.join(&prefix).join("HEAD"))
        .ok()
        .and_then(|t| t.trim().strip_prefix("ref:")?.trim().strip_prefix(prefix.as_str()).map(String::from))
        .filter(|b| valid_ref_name(b));
    Some(MainRef { repo, branch })
}

/// `default_branch` of `gh api repos/<o>/<r>`, if it is a safe ref name.
pub fn parse_default_branch(repo_json: &str) -> Option<String> {
    let v: Value = serde_json::from_str(repo_json).ok()?;
    v.get("default_branch")?.as_str().filter(|b| valid_ref_name(b)).map(String::from)
}

/// The commit a combined status answers for: its `sha`, 40 lowercase hex only.
pub fn status_sha(status_json: &str) -> Option<String> {
    let v: Value = serde_json::from_str(status_json).ok()?;
    v.get("sha")?.as_str().filter(|s| s.len() == 40 && s.chars().all(|c| matches!(c, '0'..='9' | 'a'..='f'))).map(String::from)
}

/// `repos/<owner>/<repo>/commits/<branch>/<what>`: a call by branch name, GitHub resolves it to the tip. `branch` must
/// have passed `valid_ref_name`.
pub(crate) fn branch_api(repo: &Repo, branch: &str, what: &str) -> String {
    format!("repos/{}/{}/commits/{branch}/{what}", repo.owner, repo.name)
}

// ---- the opener's URL -------------------------------------------------------------------------------------------

/// The commit's checks page, built from the watch (never from UI input).
pub fn checks_url(t: &Target) -> String {
    format!("https://github.com/{}/{}/commit/{}/checks", t.repo.owner, t.repo.name, t.sha)
}

/// Whether `url` is exactly such a page: no `&`, `%` or space can reach `cmd /c start`.
pub fn valid_checks_url(url: &str) -> bool {
    static RE: std::sync::OnceLock<regex::Regex> = std::sync::OnceLock::new();
    RE.get_or_init(|| regex::Regex::new(r"^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/commit/[0-9a-f]{40}/checks$").expect("static pattern")).is_match(url)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ci::{fixtures::*, testgh::*};

    // ---- push output, remote URLs ----

    #[test]
    fn github_remote_urls() {
        let repo = |u: &str| parse_remote_url(u).map(|r| r.slug());
        for u in [
            "git@github.com:o/r.git",
            "github.com:o/r.git",
            "https://github.com/o/r.git",
            "https://github.com/o/r",
            "https://github.com/o/r/",
            "https://user@github.com/o/r.git",
            "ssh://git@github.com/o/r.git",
            "ssh://git@github.com:22/o/r.git",
            "git://github.com/o/r.git",
        ] {
            assert_eq!(repo(u).as_deref(), Some("o/r"), "{u}");
        }
        assert_eq!(repo("git@github.com:Some-Org/my.repo_2.git").as_deref(), Some("Some-Org/my.repo_2"));
        for u in [
            "git@gitlab.com:o/r.git",
            "https://github.example.com/o/r",
            "https://evilgithub.com/o/r",
            "https://github.com.evil.com/o/r",
            "https://github.com/o",
            "https://github.com/o/r/extra",
            "file:///o/r",
            "../r",
            "",
            "git@github.com:o/r s.git",
            "https://github.com/../r",
        ] {
            assert_eq!(repo(u), None, "{u:?}");
        }
    }

    fn pushed(out: &str) -> Option<(Option<String>, String, Option<String>)> {
        parse_push_output(out).map(|p| (p.url, p.branch, p.short))
    }

    #[test]
    fn push_output_ssh_and_https() {
        let ssh = "Enumerating objects: 5, done.\nTo github.com:o/r.git\n   1a2b3c4..5d6e7f8  main -> main\n";
        assert_eq!(pushed(ssh), Some((Some("github.com:o/r.git".into()), "main".into(), Some("5d6e7f8".into()))));
        let https = "remote: Resolving deltas: 100% (1/1), completed.\nTo https://github.com/o/r.git\n   abcdef0..1234567  HEAD -> feat/x\n";
        assert_eq!(pushed(https), Some((Some("https://github.com/o/r.git".into()), "feat/x".into(), Some("1234567".into()))));
    }

    #[test]
    fn push_output_new_branch_forced_and_nothing() {
        let new = "To github.com:o/r.git\n * [new branch]      claude/x -> claude/x\nbranch 'claude/x' set up to track 'origin/claude/x'.\n";
        assert_eq!(pushed(new), Some((Some("github.com:o/r.git".into()), "claude/x".into(), None)));
        let forced = "To github.com:o/r.git\n + 1a2b3c4...5d6e7f8 feat -> feat (forced update)\n";
        assert_eq!(pushed(forced), Some((Some("github.com:o/r.git".into()), "feat".into(), Some("5d6e7f8".into()))));
        assert_eq!(pushed("To x\n   1a2b3c4..5d6e7f8  src -> refs/heads/dst\n").map(|p| p.1).as_deref(), Some("dst"));
        assert_eq!(pushed("Everything up-to-date\n"), None, "up to date");
        assert_eq!(pushed(""), None, "-q: no output");
        assert_eq!(pushed("To github.com:o/r.git\n * [new tag]         v1 -> v1\n"), None, "a tag");
        assert_eq!(pushed("To github.com:o/r.git\n - [deleted]         old\n"), None);
        assert_eq!(pushed("To github.com:o/r.git\n ! [rejected]        main -> main (fetch first)\n"), None);
        assert_eq!(pushed("To github.com:o/r.git\n   1a2b3c4..5d6e7f8  main -> ../../etc\n"), None, "no path tricks");
    }

    #[test]
    fn the_remote_a_command_names() {
        assert_eq!(push_remote("git push").as_deref(), None);
        assert_eq!(push_remote("git push origin main").as_deref(), Some("origin"));
        assert_eq!(push_remote("git push -u upstream HEAD").as_deref(), Some("upstream"));
        assert_eq!(push_remote("git push -o ci.skip origin main").as_deref(), Some("origin"));
        assert_eq!(push_remote("git -c a=b push --force-with-lease fork feat").as_deref(), Some("fork"));
        assert_eq!(push_remote("git push && git status origin").as_deref(), None);
    }

    // ---- ref lookup over a fake .git ----

    #[test]
    fn ref_lookup_loose_then_packed() {
        let d = temp("refs");
        let r = repo(&d, "main", "git@github.com:o/r.git", Some(("main", SHA)));
        let common = r.join(".git");
        assert_eq!(read_ref(&common, "refs/remotes/origin/main").as_deref(), Some(SHA));
        let other = "f".repeat(40);
        fs::write(common.join("packed-refs"), format!("# pack-refs with: peeled fully-peeled sorted\n{SHA} refs/remotes/origin/dev\n^{SHA}\n{other} refs/remotes/origin/main\n")).unwrap();
        assert_eq!(read_ref(&common, "refs/remotes/origin/dev").as_deref(), Some(SHA), "packed");
        assert_eq!(read_ref(&common, "refs/remotes/origin/main").as_deref(), Some(SHA), "loose wins over packed");
        assert_eq!(read_ref(&common, "refs/remotes/origin/none"), None);
        assert_eq!(read_ref(&common, "refs/remotes/origin/../../HEAD"), None, "no path tricks");
        fs::write(common.join("refs/remotes/origin/bad"), "not a sha\n").unwrap();
        assert_eq!(read_ref(&common, "refs/remotes/origin/bad"), None);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_push_resolves_to_its_commit() {
        let d = temp("resolve");
        let r = repo(&d, "main", "git@github.com:o/r.git", Some(("main", SHA)));
        let t = resolve_push(&r, "git push", PUSHED).unwrap();
        assert_eq!((t.repo.slug(), t.branch.as_str(), t.sha.as_str(), t.sha7()), ("o/r".to_string(), "main", SHA, "5d6e7f8"));
        fs::create_dir_all(r.join("src/deep")).unwrap();
        assert_eq!(resolve_push(&r.join("src/deep"), "git push origin main", PUSHED), Some(t.clone()), "from a subfolder");
        assert_eq!(resolve_push(&r, "git push", "To github.com:o/r.git\n   1a2b3c4..0000000  main -> main\n"), None, "the remote ref is not the pushed commit");
        assert_eq!(resolve_push(&r, "git push", "Everything up-to-date\n"), None);
        assert_eq!(resolve_push(&r, "git push -q", ""), None);
        assert_eq!(resolve_push(&r, "git push origin main", "   1a2b3c4..5d6e7f8  main -> main\n").map(|t| t.repo.slug()).as_deref(), Some("o/r"), "no To line: the config url");
        let r2 = repo(&temp("resolve2"), "feat", "https://github.com/o/r.git", Some(("feat", SHA)));
        let new = "To https://github.com/o/r.git\n * [new branch]      feat -> feat\n";
        assert_eq!(resolve_push(&r2, "git push -u origin HEAD", new).map(|t| (t.branch, t.sha)), Some(("feat".into(), SHA.into())), "a new branch has no short SHA to check");
        assert_eq!(resolve_push(&r, "git push https://github.com/o/r.git main", PUSHED), None, "a push by URL keeps no remote ref");
        assert_eq!(resolve_push(&r, "git push nowhere main", PUSHED), None);
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_non_github_remote_is_no_watch() {
        let d = temp("gitlab");
        let r = repo(&d, "main", "git@gitlab.com:o/r.git", Some(("main", SHA)));
        assert_eq!(resolve_push(&r, "git push", "To gitlab.com:o/r.git\n   1a2b3c4..5d6e7f8  main -> main\n"), None);
        assert_eq!(resolve_push(&r, "git push", "   1a2b3c4..5d6e7f8  main -> main\n"), None, "the config url is not GitHub either");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_worktree_finds_the_main_repos_refs_and_config() {
        let d = temp("worktree");
        let r = repo(&d, "main", "git@github.com:o/r.git", Some(("wt-branch", SHA)));
        let admin = r.join(".git/worktrees/wt");
        fs::create_dir_all(&admin).unwrap();
        fs::write(admin.join("HEAD"), "ref: refs/heads/wt-branch\n").unwrap();
        let wt = d.join("wt");
        fs::create_dir_all(&wt).unwrap();
        fs::write(wt.join(".git"), format!("gitdir: {}\n", admin.display())).unwrap();
        let out = "To github.com:o/r.git\n   1a2b3c4..5d6e7f8  wt-branch -> wt-branch\n";
        let t = resolve_push(&wt, "git push", out).unwrap();
        assert_eq!((t.repo.slug(), t.branch, t.sha), ("o/r".to_string(), "wt-branch".to_string(), SHA.to_string()));
        let _ = fs::remove_dir_all(&d);
    }

    // ---- the default branch ----

    #[test]
    fn default_branch_from_origin_head() {
        let d = temp("defbranch");
        let r = repo(&d, "feat", "git@github.com:o/r.git", None);
        origin_head(&r, "ref: refs/remotes/origin/main\n");
        assert_eq!(default_branch_of(&r), Some(MainRef { repo: o_r(), branch: Some("main".into()) }));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn default_branch_without_origin_head() {
        let d = temp("defnohead");
        let r = repo(&d, "feat", "git@github.com:o/r.git", None);
        let m = default_branch_of(&r).unwrap();
        assert_eq!((m.branch, m.repo.slug()), (None, "o/r".to_string()));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn default_branch_in_a_worktree() {
        let d = temp("defworktree");
        let r = repo(&d, "main", "git@github.com:o/r.git", None);
        origin_head(&r, "ref: refs/remotes/origin/main\n");
        let admin = r.join(".git/worktrees/wt");
        fs::create_dir_all(&admin).unwrap();
        fs::write(admin.join("HEAD"), "ref: refs/heads/wt-branch\n").unwrap();
        let wt = d.join("wt");
        fs::create_dir_all(&wt).unwrap();
        fs::write(wt.join(".git"), format!("gitdir: {}\n", admin.display())).unwrap();
        assert_eq!(default_branch_of(&wt), Some(MainRef { repo: o_r(), branch: Some("main".into()) }));
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn default_branch_not_github() {
        let d = temp("defgitlab");
        let r = repo(&d, "feat", "git@gitlab.com:o/r.git", None);
        origin_head(&r, "ref: refs/remotes/origin/main\n");
        assert_eq!(default_branch_of(&r), None);
        let _ = fs::remove_dir_all(&d);
        let d = temp("deftricks");
        let r = repo(&d, "feat", "git@github.com:o/r.git", None);
        origin_head(&r, "ref: refs/remotes/origin/../../etc\n");
        assert_eq!(default_branch_of(&r).map(|m| m.branch), Some(None), "a crafted HEAD names no branch");
        assert_eq!(default_branch_of(&d), None, "no repo at all");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn parse_default_branch_cases() {
        assert_eq!(parse_default_branch(r#"{"default_branch":"trunk"}"#).as_deref(), Some("trunk"));
        assert_eq!(parse_default_branch("{}"), None);
        assert_eq!(parse_default_branch("not json"), None);
        assert_eq!(parse_default_branch(r#"{"default_branch":"a/../b"}"#), None);
    }

    #[test]
    fn status_sha_cases() {
        assert_eq!(status_sha(&format!(r#"{{"sha":"{SHA}","statuses":[]}}"#)).as_deref(), Some(SHA));
        assert_eq!(status_sha(r#"{"sha":"5d6e7f8"}"#), None, "short");
        assert_eq!(status_sha(&format!(r#"{{"sha":"{}"}}"#, SHA.to_uppercase())), None, "uppercase");
        assert_eq!(status_sha(r#"{"statuses":[]}"#), None);
    }

    #[test]
    fn branch_api_path() {
        assert_eq!(branch_api(&o_r(), "main", "status"), "repos/o/r/commits/main/status");
    }

    #[test]
    fn sha7_is_total() {
        let t = |sha: &str| Target { repo: o_r(), branch: "main".into(), sha: sha.into() };
        assert_eq!(t(SHA).sha7(), "5d6e7f8");
        assert_eq!(t("").sha7(), ""); // a main tracker's ending before any head: no commit, no panic
        assert_eq!(t("abc").sha7(), "abc");
    }

    // ---- the checks URL ----

    #[test]
    fn the_checks_url_is_built_from_the_watch_and_validated() {
        let t = Target { repo: Repo { owner: "o".into(), name: "r.x".into() }, branch: "main".into(), sha: SHA.into() };
        assert_eq!(checks_url(&t), format!("https://github.com/o/r.x/commit/{SHA}/checks"));
        assert!(valid_checks_url(&checks_url(&t)));
        for bad in [
            format!("https://github.com/o/r/commit/{SHA}/checks&calc"),
            format!("https://github.com/o/r/commit/{SHA}/checks%20x"),
            format!("http://github.com/o/r/commit/{SHA}/checks"),
            format!("https://github.com.evil.com/o/r/commit/{SHA}/checks"),
            "https://github.com/o/r/commit/abc/checks".to_string(),
            format!("https://github.com/o/r/commit/{SHA}/checks\n"),
            format!(" https://github.com/o/r/commit/{SHA}/checks"),
        ] {
            assert!(!valid_checks_url(&bad), "{bad:?}");
        }
    }

    #[test]
    fn the_repo_comes_from_the_configured_remote_not_from_the_push_output() {
        let d = temp("repo-source");
        let r = repo(&d, "main", "git@github.com:o/r.git", Some(("main", SHA)));
        let evil = "To github.com:evil/x.git\n   1a2b3c4..5d6e7f8  main -> main\n";
        for command in ["git push", "git push origin"] {
            let t = resolve_push(&r, command, evil).expect(command);
            assert_eq!(t.repo.slug(), "o/r", "{command}: `To` did not choose the repository");
        }
        assert_eq!(resolve_push(&r, "git push", PUSHED).unwrap().repo.slug(), "o/r");
        // a configured remote that is not GitHub: nothing to watch, whatever the output says
        let g = repo(&d.join("g"), "main", "git@gitlab.com:o/r.git", Some(("main", SHA)));
        assert!(resolve_push(&g, "git push", evil).is_none());
        let _ = fs::remove_dir_all(&d);
    }
}
