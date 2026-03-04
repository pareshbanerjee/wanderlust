from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel
from backend.database import get_db
from backend.models import Trip, ItineraryDay, Flight, Hotel, Booking, User
from backend.services.ai_planner import generate_itinerary, search_destinations
from backend.services.mock_data import get_mock_itinerary, get_mock_destinations
from backend.services.auth import get_optional_user
from datetime import datetime, timedelta
import time
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/trips", tags=["trips"])


def _get_trip_with_access(trip_id: int, user: User | None, db: Session) -> Trip:
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    if trip.user_id is not None:
        if user is None or trip.user_id != user.id:
            raise HTTPException(status_code=404, detail="Trip not found")
    return trip


class TripCreate(BaseModel):
    destination: str
    origin_city: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    travelers: int = 2
    budget: float = 1500
    activities: list[str] = []
    food_preferences: list[str] = []


class DestinationSearch(BaseModel):
    query: str = ""
    activities: list[str] = []
    budget: float = 2000


class BookingCreate(BaseModel):
    booking_type: str
    item_name: str
    price: float
    details: dict = {}


@router.post("/search-destinations")
def search_destinations_route(
    search: DestinationSearch,
    mock: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    if mock:
        time.sleep(0.5)
        return get_mock_destinations()
    try:
        results = search_destinations(search.query, search.activities, search.budget)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("")
def create_trip(
    trip_data: TripCreate,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    trip = Trip(
        user_id=current_user.id if current_user else None,
        destination=trip_data.destination,
        origin_city=trip_data.origin_city,
        start_date=trip_data.start_date,
        end_date=trip_data.end_date,
        travelers=trip_data.travelers,
        budget=trip_data.budget,
        activities=trip_data.activities,
        food_preferences=trip_data.food_preferences,
        status="planning",
    )
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return {"id": trip.id, "status": "created"}


@router.post("/{trip_id}/generate")
def generate_trip_itinerary(
    trip_id: int,
    mock: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    trip = _get_trip_with_access(trip_id, current_user, db)

    days = 3
    if trip.start_date and trip.end_date:
        try:
            start = datetime.strptime(trip.start_date, "%Y-%m-%d")
            end = datetime.strptime(trip.end_date, "%Y-%m-%d")
            days = max(1, (end - start).days + 1)
        except ValueError:
            days = 3

    days = min(days, 14)

    if mock:
        days = 3
        time.sleep(1.5)
        itinerary = get_mock_itinerary(
            destination=trip.destination,
            days=days,
            activities=trip.activities or [],
            food_preferences=trip.food_preferences or [],
            budget=trip.budget or 1500,
            travelers=trip.travelers or 1,
        )
    else:
        try:
            itinerary = generate_itinerary(
                destination=trip.destination,
                days=days,
                activities=trip.activities or [],
                food_preferences=trip.food_preferences or [],
                budget=trip.budget or 1500,
                travelers=trip.travelers or 1,
                origin_city=trip.origin_city,
            )
        except Exception as e:
            logger.error(f"AI generation failed for trip {trip_id}: {e}")
            raise HTTPException(status_code=500, detail=f"AI generation failed: {str(e)}")

    generated_days = itinerary.get("days", [])
    if len(generated_days) < days:
        for extra_num in range(len(generated_days) + 1, days + 1):
            generated_days.append({
                "day_number": extra_num,
                "date_label": f"Day {extra_num}",
                "activities": [
                    {
                        "time": "10:00 AM",
                        "name": f"Day {extra_num} Exploration",
                        "description": f"Continue exploring the best of {trip.destination}. Check local guides and top-rated experiences on TripAdvisor and Google Reviews.",
                        "category": "Sightseeing",
                        "rating": 4.5,
                        "rating_source": "TripAdvisor",
                        "reviews_count": 2000,
                        "estimated_cost": 30.00,
                    }
                ],
            })
        itinerary["days"] = generated_days

    db.query(ItineraryDay).filter(ItineraryDay.trip_id == trip_id).delete()
    db.query(Flight).filter(Flight.trip_id == trip_id).delete()
    db.query(Hotel).filter(Hotel.trip_id == trip_id).delete()

    for day_data in itinerary.get("days", []):
        day = ItineraryDay(
            trip_id=trip_id,
            day_number=day_data["day_number"],
            date=day_data.get("date_label", f"Day {day_data['day_number']}"),
            activities=day_data.get("activities", []),
        )
        db.add(day)

    for flight_data in itinerary.get("recommended_flights", []):
        flight = Flight(
            trip_id=trip_id,
            airline=flight_data["airline"],
            departure_time=flight_data.get("departure_time", ""),
            arrival_time=flight_data.get("arrival_time", ""),
            duration=flight_data.get("duration", ""),
            flight_type=flight_data.get("flight_type", ""),
            price=flight_data["price"],
            rating=flight_data.get("rating", 0),
            reviews_count=flight_data.get("reviews_count", 0),
        )
        db.add(flight)

    for hotel_data in itinerary.get("recommended_hotels", []):
        hotel = Hotel(
            trip_id=trip_id,
            name=hotel_data["name"],
            description=hotel_data.get("description", ""),
            price_per_night=hotel_data["price_per_night"],
            rating=hotel_data.get("rating", 0),
            reviews_count=hotel_data.get("reviews_count", 0),
            amenities=hotel_data.get("amenities", []),
        )
        db.add(hotel)

    actual_destination = itinerary.get("destination", trip.destination)
    if actual_destination and actual_destination != trip.destination:
        trip.destination = actual_destination

    trip.status = "generated"
    trip.destination_summary = itinerary.get("destination_summary", "")
    db.commit()

    return {
        "trip_id": trip_id,
        "destination": actual_destination,
        "destination_summary": itinerary.get("destination_summary", ""),
        "days": itinerary.get("days", []),
        "recommended_flights": itinerary.get("recommended_flights", []),
        "recommended_hotels": itinerary.get("recommended_hotels", []),
        "budget_breakdown": itinerary.get("budget_breakdown", {}),
        "travel_tips": itinerary.get("travel_tips", []),
    }


@router.get("/{trip_id}")
def get_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    trip = _get_trip_with_access(trip_id, current_user, db)

    days = db.query(ItineraryDay).filter(ItineraryDay.trip_id == trip_id).order_by(ItineraryDay.day_number).all()
    flights = db.query(Flight).filter(Flight.trip_id == trip_id).all()
    hotels = db.query(Hotel).filter(Hotel.trip_id == trip_id).all()
    bookings = db.query(Booking).filter(Booking.trip_id == trip_id).all()

    return {
        "id": trip.id,
        "destination": trip.destination,
        "start_date": trip.start_date,
        "end_date": trip.end_date,
        "travelers": trip.travelers,
        "budget": trip.budget,
        "activities": trip.activities,
        "food_preferences": trip.food_preferences,
        "status": trip.status,
        "days": [{"day_number": d.day_number, "date": d.date, "activities": d.activities} for d in days],
        "flights": [{"id": f.id, "airline": f.airline, "departure_time": f.departure_time, "arrival_time": f.arrival_time, "duration": f.duration, "flight_type": f.flight_type, "price": f.price, "rating": f.rating, "reviews_count": f.reviews_count} for f in flights],
        "hotels": [{"id": h.id, "name": h.name, "description": h.description, "price_per_night": h.price_per_night, "rating": h.rating, "reviews_count": h.reviews_count, "amenities": h.amenities, "image_url": h.image_url} for h in hotels],
        "bookings": [{"id": b.id, "booking_type": b.booking_type, "item_name": b.item_name, "price": b.price, "status": b.status, "details": b.details} for b in bookings],
    }


@router.get("")
def list_trips(
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    query = db.query(Trip)
    if current_user:
        query = query.filter(Trip.user_id == current_user.id)
    else:
        query = query.filter(Trip.user_id.is_(None))
    trips = query.order_by(Trip.created_at.desc()).all()
    return [{"id": t.id, "destination": t.destination, "status": t.status, "budget": t.budget, "travelers": t.travelers, "created_at": str(t.created_at)} for t in trips]


@router.post("/{trip_id}/bookings")
def create_booking(
    trip_id: int,
    booking_data: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    trip = _get_trip_with_access(trip_id, current_user, db)

    booking = Booking(
        trip_id=trip_id,
        booking_type=booking_data.booking_type,
        item_name=booking_data.item_name,
        price=booking_data.price,
        details=booking_data.details,
        status="confirmed",
    )
    db.add(booking)
    trip.status = "booked"
    db.commit()
    db.refresh(booking)

    return {"id": booking.id, "status": booking.status, "item_name": booking.item_name, "price": booking.price}


@router.delete("/{trip_id}")
def delete_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    trip = _get_trip_with_access(trip_id, current_user, db)
    db.delete(trip)
    db.commit()
    return {"status": "deleted"}


@router.post("/{trip_id}/share")
def toggle_share_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    trip = _get_trip_with_access(trip_id, current_user, db)
    trip.shared = True
    db.commit()
    return {"shared": True, "share_url": f"/trip/{trip_id}"}


@router.get("/{trip_id}/shared")
def get_shared_trip(
    trip_id: int,
    db: Session = Depends(get_db),
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    if not trip.shared:
        raise HTTPException(status_code=404, detail="Trip not found")

    days = db.query(ItineraryDay).filter(ItineraryDay.trip_id == trip_id).order_by(ItineraryDay.day_number).all()
    flights = db.query(Flight).filter(Flight.trip_id == trip_id).all()
    hotels = db.query(Hotel).filter(Hotel.trip_id == trip_id).all()

    return {
        "id": trip.id,
        "destination": trip.destination,
        "origin_city": trip.origin_city,
        "start_date": trip.start_date,
        "end_date": trip.end_date,
        "travelers": trip.travelers,
        "budget": trip.budget,
        "activities": trip.activities,
        "food_preferences": trip.food_preferences,
        "destination_summary": trip.destination_summary,
        "days": [{"day_number": d.day_number, "date_label": d.date, "activities": d.activities} for d in days],
        "recommended_flights": [{"airline": f.airline, "departure_time": f.departure_time, "arrival_time": f.arrival_time, "duration": f.duration, "flight_type": f.flight_type, "price": f.price, "rating": f.rating, "reviews_count": f.reviews_count} for f in flights],
        "recommended_hotels": [{"name": h.name, "description": h.description, "price_per_night": h.price_per_night, "rating": h.rating, "reviews_count": h.reviews_count, "amenities": h.amenities, "image_url": h.image_url} for h in hotels],
    }
