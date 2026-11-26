from datetime import datetime
from typing import Optional
from pydantic import BaseModel

class DocumentBase(BaseModel):
    filename: str
    file_size: int

class DocumentOut(DocumentBase):
    id: str
    user_id: str
    collection_id: Optional[str] = None
    page_count: int
    chunk_count: int
    status: str
    status_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class DocumentDetail(DocumentOut):
    file_path: str
