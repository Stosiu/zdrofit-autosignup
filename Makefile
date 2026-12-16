MOCK_PORT ?= 8787
MOCK_API = http://127.0.0.1:$(MOCK_PORT)/ClientPortal2
VERSION = $(shell sed -n '/\[workspace.package\]/,/^\[/s/^version = "\(.*\)"/\1/p' Cargo.toml)

.PHONY: help run dev mock test lint fmt screens icons app

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-8s\033[0m %s\n", $$1, $$2}'

run: ## Run the app against the real Zdrofit API and your real accounts
	cargo run -p zdrofit-desktop

dev: ## Run the app against the local mock API with a separate "dev" profile (own keychain entries and config)
	@python3 dev/mock_server.py & mock=$$!; \
	trap "kill $$mock" EXIT; \
	ZDROFIT_PROFILE=dev ZDROFIT_API_URL=$(MOCK_API) cargo run -p zdrofit-desktop

mock: ## Run only the mock API on MOCK_PORT
	python3 dev/mock_server.py

test: ## Run all tests
	cargo test --workspace

lint: ## Check formatting and run clippy with warnings as errors
	cargo fmt --all --check
	cargo clippy --workspace --all-targets -- -D warnings

fmt: ## Format the code
	cargo fmt --all

screens: ## Render every screen to target/screens/*.png without opening a window
	cargo test -p zdrofit-desktop -- --ignored render_screens
	@echo "Screens written to target/screens"

icons: ## Regenerate all icons from apps/desktop/assets/icon/icon.svg (needs resvg and ImageMagick)
	scripts/icons.sh

app: ## Build a release Zdrofit.app into target/macos (macOS only)
	cargo build --release -p zdrofit-desktop
	scripts/bundle-macos.sh target/release/zdrofit $(VERSION) target/macos
