from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.models.collection import Collection
from app.models.document import Document
from app.schemas.collection import CollectionCreate, CollectionUpdate, CollectionOut
from app.api.deps import get_current_user

router = APIRouter(prefix="/collections", tags=["Collections"])

@router.post("", response_model=CollectionOut, status_code=status.HTTP_201_CREATED)
def create_collection(
    col_in: CollectionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new document collection namespace."""
    existing = db.query(Collection).filter(
        Collection.user_id == current_user.id,
        Collection.name == col_in.name
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A collection with this name already exists in your workspace."
        )

    col = Collection(
        user_id=current_user.id,
        name=col_in.name,
        description=col_in.description
    )
    db.add(col)
    db.commit()
    db.refresh(col)
    return CollectionOut(
        id=col.id,
        user_id=col.user_id,
        name=col.name,
        description=col.description,
        document_count=0,
        created_at=col.created_at,
        updated_at=col.updated_at
    )

@router.get("", response_model=List[CollectionOut])
def list_collections(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all collections for the authenticated user."""
    collections = db.query(Collection).filter(Collection.user_id == current_user.id).order_by(Collection.created_at.desc()).all()
    results = []
    for c in collections:
        doc_count = db.query(Document).filter(Document.collection_id == c.id).count()
        results.append(CollectionOut(
            id=c.id,
            user_id=c.user_id,
            name=c.name,
            description=c.description,
            document_count=doc_count,
            created_at=c.created_at,
            updated_at=c.updated_at
        ))
    return results

@router.patch("/{collection_id}", response_model=CollectionOut)
def update_collection(
    collection_id: str,
    col_in: CollectionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update collection metadata."""
    col = db.query(Collection).filter(Collection.id == collection_id, Collection.user_id == current_user.id).first()
    if not col:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found.")

    if col_in.name is not None:
        col.name = col_in.name
    if col_in.description is not None:
        col.description = col_in.description

    db.commit()
    db.refresh(col)
    doc_count = db.query(Document).filter(Document.collection_id == col.id).count()
    return CollectionOut(
        id=col.id,
        user_id=col.user_id,
        name=col.name,
        description=col.description,
        document_count=doc_count,
        created_at=col.created_at,
        updated_at=col.updated_at
    )

@router.delete("/{collection_id}", status_code=status.HTTP_200_OK)
def delete_collection(
    collection_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete collection and disassociate contained documents."""
    col = db.query(Collection).filter(Collection.id == collection_id, Collection.user_id == current_user.id).first()
    if not col:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found.")
    
    db.delete(col)
    db.commit()
    return {"message": "Collection deleted successfully."}
