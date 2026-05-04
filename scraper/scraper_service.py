import asyncio
import threading
import random
from sqlalchemy.orm import Session
from crawl4ai import AsyncWebCrawler, BrowserConfig
import os
from scraper.scraper_utils import get_company_urls, get_job_urls_from_company, crawl_and_extract_job
from scraper.scraper_db import save_job_to_db

cancel_event = threading.Event()

async def run_scraper(db: Session):
    print("[scraper_service] ── Starting BDD scrape ──")
    saved = 0
    skipped = 0

    # If you have a proxy (e.g., from a service or a local VPN bridge)
    # Format: "http://username:password@proxy-server:port"
    proxy_url = os.getenv("SCRAPER_PROXY_URL") 

    browser_config = BrowserConfig(
        headless=True, 
        verbose=False,
        extra_args=["--disable-gpu", "--no-sandbox"],
        proxy=proxy_url if proxy_url else None # Use proxy if configured in .env
    )

    async with AsyncWebCrawler(config=browser_config) as crawler:
        company_urls = await get_company_urls(crawler)

        for company_url in company_urls:
            if cancel_event.is_set():
                print("[scraper_service] Scrape cancelled by admin.")
                return

            print(f"[scraper_service] Company: {company_url}")
            job_links = await get_job_urls_from_company(crawler, company_url)

            for job_link in job_links:
                if cancel_event.is_set():
                    print("[scraper_service] Scrape cancelled by admin.")
                    return

                job = await crawl_and_extract_job(
                    crawler=crawler,
                    job_url=job_link["url"],
                    fallback_title=job_link.get("title", ""),
                )

                if job:
                    ok = save_job_to_db(job, db)
                    if ok:
                        saved += 1
                    else:
                        skipped += 1
                else:
                    skipped += 1

                # Randomize delay between 2 and 6 seconds to look more human
                await asyncio.sleep(random.uniform(2.0, 6.0))

    print(f"[scraper_service] ── Done. Saved: {saved} | Skipped: {skipped} ──")