import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MapPin, Calendar, Users, Star, Plane, Clock, BadgeDollarSign,
  Lightbulb, BookOpen, Loader2, ArrowRight, DollarSign
} from "lucide-react";
import logoImg from "@/assets/images/logo.png";

interface Activity {
  time: string;
  name: string;
  description: string;
  category: string;
  rating: number;
  rating_source: string;
  reviews_count: number;
  estimated_cost: number;
}

interface ItineraryDay {
  day_number: number;
  date_label: string;
  activities: Activity[];
}

interface FlightOption {
  airline: string;
  departure_time: string;
  arrival_time: string;
  duration: string;
  flight_type: string;
  price: number;
  rating: number;
  rating_source: string;
  reviews_count: number;
}

interface HotelOption {
  name: string;
  description: string;
  price_per_night: number;
  rating: number;
  rating_source: string;
  reviews_count: number;
  amenities: string[];
}

interface SharedTripData {
  id: number;
  destination: string;
  origin_city: string | null;
  start_date: string | null;
  end_date: string | null;
  travelers: number;
  budget: number;
  destination_summary: string | null;
  days: ItineraryDay[];
  recommended_flights: FlightOption[];
  recommended_hotels: HotelOption[];
}

function formatReviewCount(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
}

export default function SharedTrip({ tripId }: { tripId: string }) {
  const [, setLocation] = useLocation();
  const [trip, setTrip] = useState<SharedTripData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/trips/${tripId}/shared`)
      .then((res) => {
        if (!res.ok) throw new Error("Trip not found or not shared");
        return res.json();
      })
      .then((data) => {
        setTrip(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [tripId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Loading shared itinerary...</p>
        </div>
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="p-8 text-center space-y-4">
            <MapPin className="w-12 h-12 mx-auto text-muted-foreground" />
            <h2 className="text-xl font-bold">Trip Not Found</h2>
            <p className="text-muted-foreground">This itinerary may have been removed or is no longer shared.</p>
            <Button onClick={() => setLocation("/")} data-testid="button-go-home">
              Plan Your Own Trip <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
          <button
            className="flex items-center gap-2.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg p-1 -m-1"
            onClick={() => setLocation("/")}
            data-testid="link-home"
          >
            <img src={logoImg} alt="" className="h-9 w-9 rounded-lg object-contain" />
            <span className="font-bold text-xl tracking-tight hidden sm:inline">Wanderlust</span>
          </button>
          <Button onClick={() => setLocation("/")} data-testid="button-plan-trip">
            Plan Your Own Trip <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 md:px-6 py-8 max-w-4xl">
        <div className="mb-8">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
            <Badge variant="outline" className="text-xs">Shared Itinerary</Badge>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight" data-testid="text-destination">
            {trip.destination}
          </h1>
          {trip.destination_summary && (
            <p className="text-muted-foreground mt-2 text-lg" data-testid="text-summary">{trip.destination_summary}</p>
          )}
          <div className="flex flex-wrap gap-4 mt-4 text-sm text-muted-foreground">
            {trip.start_date && trip.end_date && (
              <span className="flex items-center gap-1" data-testid="text-dates">
                <Calendar className="w-4 h-4" /> {trip.start_date} — {trip.end_date}
              </span>
            )}
            <span className="flex items-center gap-1" data-testid="text-travelers">
              <Users className="w-4 h-4" /> {trip.travelers} travelers
            </span>
            <span className="flex items-center gap-1" data-testid="text-budget">
              <DollarSign className="w-4 h-4" /> ${trip.budget?.toLocaleString()} budget
            </span>
            {trip.days && (
              <span className="flex items-center gap-1" data-testid="text-days">
                <MapPin className="w-4 h-4" /> {trip.days.length} days
              </span>
            )}
          </div>
        </div>

        <Tabs defaultValue="itinerary" className="w-full">
          <TabsList className="grid w-full grid-cols-3 md:w-auto md:inline-flex mb-8">
            <TabsTrigger value="itinerary" data-testid="tab-itinerary">Itinerary</TabsTrigger>
            <TabsTrigger value="flights" data-testid="tab-flights">Flights</TabsTrigger>
            <TabsTrigger value="hotels" data-testid="tab-hotels">Accommodations</TabsTrigger>
          </TabsList>

          <TabsContent value="itinerary" className="space-y-6">
            {trip.days.map((day) => (
              <Card key={day.day_number} className="overflow-hidden border-none shadow-md" data-testid={`card-day-${day.day_number}`}>
                <div className="bg-primary/5 px-6 py-4 border-b flex justify-between items-center">
                  <h3 className="font-bold text-lg">Day {day.day_number}</h3>
                  <span className="text-sm text-muted-foreground">{day.date_label}</span>
                </div>
                <CardContent className="p-0">
                  <div className="divide-y">
                    {day.activities.map((activity, idx) => (
                      <div key={idx} className="p-4 md:p-6 flex gap-3 md:gap-6 hover:bg-muted/50 transition-colors" data-testid={`activity-${day.day_number}-${idx}`}>
                        <div className="text-xs md:text-sm font-medium w-16 md:w-20 pt-1 text-muted-foreground flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3 hidden md:inline" /> {activity.time}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-foreground">{activity.name}</h4>
                          <p className="text-sm text-muted-foreground mt-1">{activity.description}</p>
                          <div className="flex flex-wrap items-center gap-2 md:gap-3 mt-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                              {activity.rating}/5 on {activity.rating_source}
                            </span>
                            <span>({formatReviewCount(activity.reviews_count)} reviews)</span>
                            {activity.estimated_cost > 0 && (
                              <span className="text-primary font-medium">${activity.estimated_cost}</span>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline" className="hidden md:inline-flex shrink-0 self-start">{activity.category}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="flights" className="space-y-4">
            <h3 className="text-xl font-bold mb-4" data-testid="text-flights-title">Recommended Flights</h3>
            {trip.recommended_flights.map((flight, i) => (
              <Card key={i} className="hover:border-primary/50 transition-colors" data-testid={`card-flight-${i}`}>
                <CardContent className="p-4 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 md:gap-6">
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                      <Plane className="w-5 h-5 md:w-6 md:h-6" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-base md:text-lg">{flight.airline}</h4>
                      <div className="flex text-sm text-muted-foreground gap-2 md:gap-3 mt-1 flex-wrap">
                        <span>{flight.departure_time} - {flight.arrival_time}</span>
                        <span className="hidden md:inline">•</span>
                        <span>{flight.duration}</span>
                        <span className="hidden md:inline">•</span>
                        <span>{flight.flight_type}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                        {flight.rating}/5 ({formatReviewCount(flight.reviews_count)} reviews)
                      </div>
                    </div>
                  </div>
                  <div className="text-right ml-14 md:ml-0">
                    <div className="font-bold text-xl md:text-2xl">${flight.price.toLocaleString()}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="hotels" className="space-y-4">
            <h3 className="text-xl font-bold mb-4" data-testid="text-hotels-title">Top Rated Stays</h3>
            {trip.recommended_hotels.map((hotel, i) => (
              <Card key={i} className="hover:border-primary/50 transition-colors" data-testid={`card-hotel-${i}`}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h4 className="font-bold text-xl">{hotel.name}</h4>
                    <div className="flex items-center bg-primary/10 text-primary px-2 py-1 rounded text-sm font-bold">
                      <Star className="w-3 h-3 mr-1 fill-primary" /> {hotel.rating}
                    </div>
                  </div>
                  <p className="text-muted-foreground">{hotel.description}</p>
                  <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                    <BookOpen className="w-3 h-3" /> ({formatReviewCount(hotel.reviews_count)} reviews)
                  </div>
                  {hotel.amenities && hotel.amenities.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {hotel.amenities.map((a) => (
                        <Badge key={a} variant="outline" className="text-xs">{a}</Badge>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 pt-4 border-t text-sm">
                    <span className="font-bold text-xl">${hotel.price_per_night}</span> / night
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>

        <div className="mt-12 text-center pb-8">
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-8 space-y-4">
              <h3 className="text-xl font-bold">Love this itinerary?</h3>
              <p className="text-muted-foreground">Create your own AI-powered travel plan with Wanderlust!</p>
              <Button size="lg" className="rounded-full px-10" onClick={() => setLocation("/")} data-testid="button-create-own">
                Plan My Trip <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
