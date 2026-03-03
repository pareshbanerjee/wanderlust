from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from backend.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255))
    created_at = Column(DateTime, server_default=func.now())

    trips = relationship("Trip", back_populates="user", cascade="all, delete-orphan")
    favourites = relationship("Favourite", back_populates="user", cascade="all, delete-orphan")


class Trip(Base):
    __tablename__ = "trips"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    destination = Column(String(255), nullable=False)
    origin_city = Column(String(255), nullable=True)
    start_date = Column(String(50))
    end_date = Column(String(50))
    travelers = Column(Integer, default=1)
    budget = Column(Float, default=1500)
    activities = Column(JSON, default=list)
    food_preferences = Column(JSON, default=list)
    status = Column(String(50), default="planning")
    shared = Column(Boolean, default=False)
    destination_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="trips")
    itinerary_days = relationship("ItineraryDay", back_populates="trip", cascade="all, delete-orphan")
    flights = relationship("Flight", back_populates="trip", cascade="all, delete-orphan")
    hotels = relationship("Hotel", back_populates="trip", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="trip", cascade="all, delete-orphan")


class ItineraryDay(Base):
    __tablename__ = "itinerary_days"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    day_number = Column(Integer, nullable=False)
    date = Column(String(50))
    activities = Column(JSON, default=list)

    trip = relationship("Trip", back_populates="itinerary_days")


class Flight(Base):
    __tablename__ = "flights"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    airline = Column(String(255), nullable=False)
    departure_time = Column(String(100))
    arrival_time = Column(String(100))
    duration = Column(String(50))
    flight_type = Column(String(50))
    price = Column(Float, nullable=False)
    rating = Column(Float, default=0)
    reviews_count = Column(Integer, default=0)

    trip = relationship("Trip", back_populates="flights")


class Hotel(Base):
    __tablename__ = "hotels"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    price_per_night = Column(Float, nullable=False)
    rating = Column(Float, default=0)
    reviews_count = Column(Integer, default=0)
    amenities = Column(JSON, default=list)
    image_url = Column(String(500))

    trip = relationship("Trip", back_populates="hotels")


class Favourite(Base):
    __tablename__ = "favourites"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    item_type = Column(String(50), nullable=False)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    metadata_ = Column("metadata", JSON, default=dict)
    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="favourites")


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    booking_type = Column(String(50), nullable=False)
    item_name = Column(String(255), nullable=False)
    price = Column(Float, nullable=False)
    status = Column(String(50), default="pending")
    details = Column(JSON, default=dict)
    created_at = Column(DateTime, server_default=func.now())

    trip = relationship("Trip", back_populates="bookings")
