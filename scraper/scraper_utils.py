import json
import asyncio
import os
from typing import Optional

from crawl4ai import AsyncWebCrawler, BrowserConfig, CrawlerRunConfig, CacheMode, LLMConfig
from crawl4ai import LLMExtractionStrategy
from crawl4ai import JsonCssExtractionStrategy

from scraper.scraper_config import BASE_URL, COMPANIES_URL, DEEPSEEK_MODEL
from scraper.scraper_models import ScrapedJob

SCRAPER_SESSION_ID = "bdd_scrape_session"

# A standard browser User-Agent helps avoid immediate bot detection
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/120.0.0.0 Safari/537.36"
)

# ── Step 1: Get all company profile URLs from the listing page ────────

async def get_company_urls(crawler: AsyncWebCrawler) -> list[str]:
    strategy = JsonCssExtractionStrategy({
        "name": "CompanyLinks",
        "baseSelector": "a[href*='/companies/profile/']",
        "fields": [
            {"name": "href", "type": "attribute", "attribute": "href"}
        ]
    })

    config = CrawlerRunConfig(
        cache_mode=CacheMode.BYPASS,
        extraction_strategy=strategy,
        session_id=SCRAPER_SESSION_ID,
        user_agent=USER_AGENT
    )

    result = await crawler.arun(url=COMPANIES_URL, config=config)

    if not result.success:
        print(f"[scraper_utils] Failed to fetch companies page: {result.error_message}")
        return []

    raw = json.loads(result.extracted_content or "[]")
    seen = set()
    urls = []
    for item in raw:
        href = item.get("href", "")
        if href and "/show" in href:
            full = href if href.startswith("http") else BASE_URL + href
            if full not in seen:
                seen.add(full)
                urls.append(full)

    print(f"[scraper_utils] Found {len(urls)} company pages")
    return urls


# ── Step 2: Get all job URLs from a single company page ───────────────

async def get_job_urls_from_company(crawler: AsyncWebCrawler, company_url: str) -> list[dict]:
    strategy = JsonCssExtractionStrategy({
        "name": "JobLinks",
        "baseSelector": "a[href*='/show/job']",
        "fields": [
            {"name": "href", "type": "attribute", "attribute": "href"},
            {"name": "title", "type": "text"},
        ]
    })

    config = CrawlerRunConfig(
        cache_mode=CacheMode.BYPASS,
        extraction_strategy=strategy,
        session_id=SCRAPER_SESSION_ID,
        user_agent=USER_AGENT
    )

    result = await crawler.arun(url=company_url, config=config)

    if not result.success:
        print(f"[scraper_utils] Failed to fetch {company_url}: {result.error_message}")
        return []

    raw = json.loads(result.extracted_content or "[]")
    jobs = []
    seen = set()
    for item in raw:
        href = item.get("href", "")
        title = item.get("title", "").strip()
        if href and href not in seen:
            seen.add(href)
            full = href if href.startswith("http") else BASE_URL + href
            jobs.append({"url": full, "title": title})

    return jobs


# ── Step 3: Crawl a job detail page and extract with DeepSeek ─────────

async def crawl_and_extract_job(crawler: AsyncWebCrawler, job_url: str, fallback_title: str = "") -> Optional[ScrapedJob]:

    llm_strategy = LLMExtractionStrategy(
        llm_config=LLMConfig(
            provider="deepseek/deepseek-chat",
            api_token=os.getenv("DEEPSEEK_API_KEY"),
        ),
        schema=ScrapedJob.model_json_schema(),
        extraction_type="schema",
        instruction="""
            You are a tech job extraction assistant for a student job platform in Lebanon.

            From this job posting page, extract the following fields:
            - title: the job title. If unknown, use 'Not specified'.
            - description: a concise summary of the role (max 200 words). If unknown, use 'Not specified'.
            - location: city and country. If unknown, use 'Not specified'.
            - field: pick ONE from [Software Development, AI/ML, Data Science, Cybersecurity,
               DevOps, Cloud, Computer Engineering, IT Support, Marketing, Design,
                Business, Finance, HR, Sales, Other]. If unknown, use 'Other'.
            - employment_type: one of [Full-time, Part-time, Intern, Freelance, Contract]. If unknown, use 'Not specified'.
            - application_url: the current page URL
            - source_company: the company or program name. If unknown, use 'Not specified'.
            - salary_min: minimum salary if mentioned (else null)
            - salary_max: maximum salary if mentioned (else null)
            - currency: currency code like USD or LBP (else null)
            - is_scraped: always true

            IMPORTANT: Extract all job opportunities found on the page, regardless of the industry or field. 
            It does NOT have to be tech-related.
            If any field is missing or unknown, set its value to 'Not specified'.
        """,
        input_format="markdown",
        extra_args={"temperature": 0, "max_tokens": 600},
        verbose=False,
    )

    config = CrawlerRunConfig(
        cache_mode=CacheMode.BYPASS,
        extraction_strategy=llm_strategy,
        wait_for="domcontentloaded",
        session_id=SCRAPER_SESSION_ID,
        page_timeout=80000,
        user_agent=USER_AGENT
    )

    result = await crawler.arun(url=job_url, config=config)

    if not result.success or not result.extracted_content:
        print(f"[scraper_utils] Crawl/Extraction failed for {job_url}: {result.error_message}")
        return None

    try:
        data = json.loads(result.extracted_content)
        if isinstance(data, list):
            if data and isinstance(data[0], dict) and data[0].get("error"):
                error_msg = data[0].get("content", "Unknown LLM Error")
                if "Insufficient Balance" in error_msg:
                    print("!!! [scraper_utils] CRITICAL: DeepSeek API Balance Exhausted.")
                    raise Exception("DEEPSEEK_BALANCE_EXHAUSTED")
                else:
                    print(f"[scraper_utils] LLM Strategy Error: {error_msg}")
                return None
            data = data[0] if data else {}

        if not data or (not data.get("title") and not data.get("source_company")):
            print(f"[scraper_utils] Invalid extraction for {job_url}. Raw content: {result.extracted_content[:200]}")
            return None

        # Fill application_url if DeepSeek missed it
        if not data.get("application_url"):
            data["application_url"] = job_url

        return ScrapedJob(**data)

    except Exception as e:
        print(f"[scraper_utils] Parse error for {job_url}: {e}")
        return None