pub fn var(name: &str) -> Option<String> {
    if !cfg!(debug_assertions) {
        return None;
    }
    std::env::var(name).ok().filter(|v| !v.is_empty())
}

pub fn profile() -> Option<String> {
    var("ZDROFIT_PROFILE")
}

pub fn api_base_url() -> String {
    var("ZDROFIT_API_URL").unwrap_or_else(|| crate::client::BASE_URL.to_string())
}
