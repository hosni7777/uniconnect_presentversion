# ── URLs ──────────────────────────────────────────────────────────────
BASE_URL       = "https://careers.beirutdigitaldistrict.com"
COMPANIES_URL  = f"{BASE_URL}/companies"

# ── DeepSeek via OpenAI-compatible SDK ────────────────────────────────
DEEPSEEK_BASE_URL = "https://api.deepseek.com"
DEEPSEEK_MODEL    = "deepseek-chat"

# ── Tech keyword filter (local pre-filter before calling DeepSeek) ────
TECH_KEYWORDS = [
    "software", "developer", "engineer", "data", "ai", "machine learning",
    "devops", "cloud", "cybersecurity", "network", "fullstack", "full stack",
    "backend", "frontend", "mobile", "web", "it ", "computer", "programming",
    "tech", "angular", "react", "python", "java", "sql", "database", "api",
    "artificial intelligence", "deep learning", "nlp", "system", "infrastructure",
    "automation", "robotics", "iot", "embedded", "firmware", "blockchain",
    "computer science", "computer engineering", "information technology",
]