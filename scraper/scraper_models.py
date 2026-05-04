from pydantic import BaseModel
from typing import Optional


class ScrapedJob(BaseModel):
    title: str
    description: str
    location: Optional[str] = "Lebanon"
    field: Optional[str] = "Technology"
    employment_type: Optional[str] = None
    application_url: str
    source_company: str
    is_scraped: bool = True