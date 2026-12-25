// Abyss Ecosystem — Companion Mod Local Sync & Cosmetics Config Helper (Rust)
// Exports equipped cosmetics JSON into `<instance>/abyss_wardrobe/cosmetics.json`
// so AbyssWardrobeMod can render them inside Minecraft on Windows, macOS, and Linux.

use std::fs;
use std::path::Path;

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone)]
pub struct LocalCosmeticsPayload {
    pub abyss_id: String,
    pub username: String,
    pub backend_url: String,
    pub equipped: serde_json::Value,
    pub updated_at_ms: u64,
}

pub fn export_cosmetics_manifest(instance_dir: &Path, payload: &LocalCosmeticsPayload) -> std::io::Result<()> {
    let dir = instance_dir.join("abyss_wardrobe");
    fs::create_dir_all(&dir)?;
    let target = dir.join("cosmetics.json");
    let tmp = dir.join("cosmetics.json.tmp");
    let text = serde_json::to_string_pretty(payload)
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
    fs::write(&tmp, text)?;
    fs::rename(tmp, target)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_cosmetics_manifest_atomically() {
        let dir = std::env::temp_dir().join("abyss_rust_sync_test");
        let _ = fs::remove_dir_all(&dir);
        let payload = LocalCosmeticsPayload {
            abyss_id: "ABY-TEST-1234".into(),
            username: "Abhay".into(),
            backend_url: "http://127.0.0.1:8787".into(),
            equipped: serde_json::json!({ "cape": "cape_abyss_void", "wings": "wings_dragon_abyss" }),
            updated_at_ms: 1735000000000,
        };
        export_cosmetics_manifest(&dir, &payload).expect("write failed");
        let read_back = fs::read_to_string(dir.join("abyss_wardrobe/cosmetics.json")).unwrap();
        assert!(read_back.contains("wings_dragon_abyss"));
        let _ = fs::remove_dir_all(&dir);
    }
}
