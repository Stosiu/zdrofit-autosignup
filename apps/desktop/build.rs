fn main() {
    println!("cargo:rerun-if-changed=assets/windows/zdrofit.ico");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        winresource::WindowsResource::new()
            .set_icon("assets/windows/zdrofit.ico")
            .compile()
            .expect("embed the Windows icon");
    }
}
