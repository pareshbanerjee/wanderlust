from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from backend.database import get_db
from backend.models import Favourite, User
from backend.services.auth import get_current_user

router = APIRouter(prefix="/api/favourites", tags=["favourites"])


class FavouriteCreate(BaseModel):
    item_type: str
    name: str
    description: str | None = None
    metadata: dict = {}


@router.get("")
def list_favourites(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    favs = (
        db.query(Favourite)
        .filter(Favourite.user_id == current_user.id)
        .order_by(Favourite.created_at.desc())
        .all()
    )
    return [
        {
            "id": f.id,
            "item_type": f.item_type,
            "name": f.name,
            "description": f.description,
            "metadata": f.metadata_,
            "created_at": f.created_at.isoformat() if f.created_at else None,
        }
        for f in favs
    ]


@router.post("")
def add_favourite(
    data: FavouriteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(Favourite)
        .filter(
            Favourite.user_id == current_user.id,
            Favourite.item_type == data.item_type,
            Favourite.name == data.name,
        )
        .first()
    )
    if existing:
        return {"id": existing.id, "status": "already_exists"}

    fav = Favourite(
        user_id=current_user.id,
        item_type=data.item_type,
        name=data.name,
        description=data.description,
        metadata_=data.metadata,
    )
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return {"id": fav.id, "status": "created"}


@router.delete("/{fav_id}")
def remove_favourite(
    fav_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    fav = (
        db.query(Favourite)
        .filter(Favourite.id == fav_id, Favourite.user_id == current_user.id)
        .first()
    )
    if not fav:
        raise HTTPException(status_code=404, detail="Favourite not found")
    db.delete(fav)
    db.commit()
    return {"status": "deleted"}


@router.delete("")
def remove_favourite_by_name(
    item_type: str,
    name: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    fav = (
        db.query(Favourite)
        .filter(
            Favourite.user_id == current_user.id,
            Favourite.item_type == item_type,
            Favourite.name == name,
        )
        .first()
    )
    if not fav:
        raise HTTPException(status_code=404, detail="Favourite not found")
    db.delete(fav)
    db.commit()
    return {"status": "deleted"}
