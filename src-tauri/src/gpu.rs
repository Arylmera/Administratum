//! How busy the graphics card is, for the frame counter (Settings > Appearance > View and size): the whole machine's load,
//! not this app's. Linux with the amdgpu driver only, which publishes it as a file; anywhere else there is no figure.
use std::{fs, path::Path};

/// The busiest card's load in percent under `drm` (`/sys/class/drm`), or None when no card tells. A card asleep is
/// left alone: reading its load could wake it.
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
fn busiest(drm: &Path) -> Option<u8> {
    fs::read_dir(drm)
        .ok()?
        .flatten()
        .map(|card| card.path().join("device"))
        .filter(|d| !fs::read_to_string(d.join("power/runtime_status")).is_ok_and(|s| s.trim() == "suspended"))
        .filter_map(|d| fs::read_to_string(d.join("gpu_busy_percent")).ok()?.trim().parse::<u8>().ok())
        .max()
        .map(|p| p.min(100))
}

#[tauri::command(async)]
pub fn gpu_load() -> Option<u8> {
    #[cfg(target_os = "linux")]
    return busiest(Path::new("/sys/class/drm"));
    #[cfg(not(target_os = "linux"))]
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_busiest_card_awake_or_nothing() {
        let root = std::env::temp_dir().join(format!("adm-gpu-{}", std::process::id()));
        let card = |name: &str, load: &str, power: &str| {
            let d = root.join(name).join("device");
            fs::create_dir_all(d.join("power")).unwrap();
            fs::write(d.join("gpu_busy_percent"), load).unwrap();
            fs::write(d.join("power/runtime_status"), power).unwrap();
        };
        assert_eq!(busiest(&root), None, "no such folder");
        fs::create_dir_all(root.join("card0/device")).unwrap();
        assert_eq!(busiest(&root), None, "a card that does not tell");
        card("card1", "46\n", "active\n");
        card("card2", "7\n", "active\n");
        card("card3", "99\n", "suspended\n");
        assert_eq!(busiest(&root), Some(46));
        fs::remove_dir_all(&root).unwrap();
    }
}
