from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
import asyncio
import threading

from database import SessionLocal
from scraper.scraper_service import run_scraper, cancel_event

scheduler = AsyncIOScheduler()

def start_scheduler():
    scheduler.add_job(
        _scrape_task,
        IntervalTrigger(days=2),
        id="bdd_scraper",
        replace_existing=True,
    )
    scheduler.start()
    print("[scraper_scheduler] Scraper scheduled — runs every 2 days from now.")

def stop_scraping():
    """Set cancellation flag and pause the scheduled job."""
    cancel_event.set()
    try:
        scheduler.pause_job("bdd_scraper")
    except Exception:
        pass
    print("[scraper_scheduler] Scraper stop signaled and job paused.")

def _scrape_task():
    cancel_event.clear()  # Ensure flag is clear for a new run
    def run_in_thread():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        db = SessionLocal()
        try:
            loop.run_until_complete(run_scraper(db))
        finally:
            db.close()
            loop.close()

    thread = threading.Thread(target=run_in_thread, daemon=True)
    thread.start()