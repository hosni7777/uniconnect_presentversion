from sqlalchemy.orm import Session
from scraper.scraper_models import ScrapedJob
from models import PlatformOpportunity  # your existing model


def save_job_to_db(job: ScrapedJob, db: Session) -> bool:
    """Save a ScrapedJob as PlatformOpportunity. Skip if duplicate."""
    try:
        exists = db.query(PlatformOpportunity).filter_by(
            title=job.title,
            source_company=job.source_company,
        ).first()

        if exists:
            print(f"[scraper_db] Duplicate skipped: {job.title}")
            return False

        # Append location to description since PlatformOpportunity has no location column
        desc = job.description if job.description else "Not specified"
        if job.location:
            desc += f"\n\nLocation: {job.location}"

        new_opp = PlatformOpportunity(
            title=job.title if job.title else "Not specified",
            company_name=job.source_company if job.source_company else "Not specified",
            source_company=job.source_company if job.source_company else "Not specified",
            description=desc,
            field=job.field if job.field else "Not specified",
            type=job.employment_type if job.employment_type else "Not specified",
            application_url=job.application_url if job.application_url else "Not specified",
            is_scraped=True,
        )
        db.add(new_opp)
        db.commit()
        db.refresh(new_opp)
        print(f"[scraper_db] Saved: {job.title} @ {job.source_company}")
        return True

    except Exception as e:
        db.rollback()
        print(f"[scraper_db] Error saving '{job.title}': {e}")
        return False
