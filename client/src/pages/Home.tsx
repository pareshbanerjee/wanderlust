import { useState, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  MapPin, Calendar, Users, Compass, Coffee, DollarSign, Star,
  ArrowRight, Plane, CheckCircle2, ArrowLeft, Loader2, Share2, Download,
  Clock, BadgeDollarSign, Lightbulb, BookOpen, FlaskConical, LogIn, LogOut, User,
  Twitter, Facebook, Linkedin, Mail, Link2, MessageCircle, Copy, Heart
} from "lucide-react";

import logoImg from "@/assets/images/logo.png";
import heroImg from "@/assets/images/hero-santorini.png";
import destTokyo from "@/assets/images/dest-tokyo.png";
import destParis from "@/assets/images/dest-paris.png";
import destBali from "@/assets/images/dest-bali.png";
import destAlps from "@/assets/images/dest-alps.png";
import bgEurope from "@/assets/images/bg-europe.jpg";
import bgBeach from "@/assets/images/bg-beach.jpg";
import bgCity from "@/assets/images/bg-city.jpg";
import bgAdventure from "@/assets/images/bg-adventure.jpg";

const DESTINATIONS = [
  { name: "Tokyo", country: "Japan", img: destTokyo, tagline: "Neon lights & ancient temples" },
  { name: "Paris", country: "France", img: destParis, tagline: "Romance on the Seine" },
  { name: "Bali", country: "Indonesia", img: destBali, tagline: "Tropical paradise awaits" },
  { name: "Swiss Alps", country: "Switzerland", img: destAlps, tagline: "Majestic mountain escapes" },
];

const DESTINATION_BG_RULES: { keywords: string[]; img: string }[] = [
  { keywords: ["tokyo", "japan", "osaka", "kyoto", "seoul", "korea", "shanghai", "beijing", "hong kong", "singapore", "bangkok", "vietnam", "hanoi"], img: destTokyo },
  { keywords: ["paris", "france", "rome", "italy", "spain", "barcelona", "madrid", "lisbon", "portugal", "prague", "vienna", "amsterdam", "europe", "london", "berlin", "munich", "zurich", "brussels"], img: bgEurope },
  { keywords: ["bali", "maldives", "fiji", "hawaii", "cancun", "caribbean", "phuket", "beach", "island", "tropical", "tahiti", "seychelles", "mauritius", "costa rica"], img: bgBeach },
  { keywords: ["alps", "swiss", "switzerland", "mountain", "nepal", "patagonia", "iceland", "norway", "new zealand", "canada", "vancouver", "banff", "hiking"], img: destAlps },
  { keywords: ["new york", "los angeles", "chicago", "dubai", "abu dhabi", "miami", "san francisco", "sydney", "melbourne", "toronto", "city", "urban"], img: bgCity },
  { keywords: ["morocco", "marrakech", "egypt", "cairo", "peru", "machu picchu", "jordan", "petra", "india", "rajasthan", "cape town", "africa", "safari", "adventure", "desert", "argentina", "buenos aires"], img: bgAdventure },
];

function getDestinationBg(dest: string): string {
  if (!dest) return heroImg;
  const lower = dest.toLowerCase();
  for (const rule of DESTINATION_BG_RULES) {
    if (rule.keywords.some(kw => lower.includes(kw))) return rule.img;
  }
  return heroImg;
}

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
  neighborhood: string;
}

interface TripResult {
  trip_id: number;
  destination: string;
  destination_summary: string;
  days: ItineraryDay[];
  recommended_flights: FlightOption[];
  recommended_hotels: HotelOption[];
  budget_breakdown: Record<string, number>;
  travel_tips: string[];
}

function formatReviewCount(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
}

export default function Home() {
  const { toast } = useToast();
  const { user, token, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(1);

  const [destination, setDestination] = useState("");
  const [originCity, setOriginCity] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const startDateRef = useRef<HTMLInputElement>(null);
  const [travelers, setTravelers] = useState("2");
  const [budget, setBudget] = useState([1500]);
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);
  const [selectedFood, setSelectedFood] = useState<string[]>([]);

  const [useMockApi, setUseMockApi] = useState(false);
  const [tripResult, setTripResult] = useState<TripResult | null>(null);
  const [bookedItems, setBookedItems] = useState<Set<string>>(new Set());

  const activityOptions = ["Sightseeing", "Adventure", "Relaxation", "Nightlife", "Shopping", "Museums", "Nature", "Historical Sites"];
  const foodOptions = ["Local Cuisine", "Fine Dining", "Street Food", "Vegetarian", "Vegan", "Gluten-Free", "Seafood"];

  const toggleActivity = useCallback((tag: string) => {
    setSelectedActivities(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  }, []);

  const toggleFood = useCallback((tag: string) => {
    setSelectedFood(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  }, []);

  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
  const queryClient = useQueryClient();

  interface FavouriteItem {
    id: number;
    item_type: string;
    name: string;
    description: string | null;
    metadata: Record<string, unknown>;
    created_at: string | null;
  }

  const { data: favourites = [] } = useQuery<FavouriteItem[]>({
    queryKey: ["favourites", user?.id],
    queryFn: async () => {
      const res = await fetch("/api/favourites", { headers: authHeaders });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const isFavourited = useCallback((itemType: string, name: string) => {
    return favourites.some((f) => f.item_type === itemType && f.name === name);
  }, [favourites]);

  const toggleFavourite = useCallback(async (itemType: string, name: string, description?: string, meta?: Record<string, unknown>) => {
    if (!user) {
      toast({ title: "Sign in required", description: "Please sign in to save favourites.", variant: "destructive" });
      return;
    }
    try {
      const existing = favourites.find((f) => f.item_type === itemType && f.name === name);
      if (existing) {
        const res = await fetch(`/api/favourites/${existing.id}`, { method: "DELETE", headers: authHeaders });
        if (!res.ok) throw new Error("Failed to remove favourite");
        toast({ title: "Removed", description: `${name} removed from favourites.` });
      } else {
        const res = await fetch("/api/favourites", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({ item_type: itemType, name, description: description || "", metadata: meta || {} }),
        });
        if (!res.ok) throw new Error("Failed to save favourite");
        toast({ title: "Saved!", description: `${name} added to favourites.` });
      }
      queryClient.invalidateQueries({ queryKey: ["favourites", user?.id] });
    } catch {
      toast({ title: "Error", description: "Could not update favourites. Please try again.", variant: "destructive" });
    }
  }, [user, favourites, authHeaders, toast, queryClient]);

  const createAndGenerateMutation = useMutation({
    mutationFn: async () => {
      const createRes = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          destination: destination || "Surprise me",
          origin_city: originCity || null,
          start_date: startDate || null,
          end_date: endDate || null,
          travelers: parseInt(travelers),
          budget: budget[0],
          activities: selectedActivities,
          food_preferences: selectedFood,
        }),
      });
      if (!createRes.ok) throw new Error("Failed to create trip");
      const { id } = await createRes.json();

      const mockParam = useMockApi ? "?mock=true" : "";
      let lastError: Error | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const genRes = await fetch(`/api/trips/${id}/generate${mockParam}`, {
            method: "POST",
            headers: authHeaders,
          });
          if (!genRes.ok) {
            const errText = await genRes.text().catch(() => "");
            throw new Error(errText || "Failed to generate itinerary");
          }
          const result = await genRes.json();
          return { ...result, trip_id: id } as TripResult;
        } catch (e) {
          lastError = e instanceof Error ? e : new Error(String(e));
          if (attempt < 1) await new Promise(r => setTimeout(r, 1000));
        }
      }
      throw lastError || new Error("Failed to generate itinerary");
    },
    onSuccess: (data) => {
      setTripResult(data);
      setStep(3);
    },
    onError: (error: Error) => {
      toast({ title: "Generation Failed", description: error.message, variant: "destructive" });
    },
  });

  const bookingMutation = useMutation({
    mutationFn: async (params: { type: string; name: string; price: number }) => {
      if (!tripResult) throw new Error("No trip");
      const res = await fetch(`/api/trips/${tripResult.trip_id}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          booking_type: params.type,
          item_name: params.name,
          price: params.price,
          details: {},
        }),
      });
      if (!res.ok) throw new Error("Booking failed");
      return res.json();
    },
    onSuccess: (_, vars) => {
      setBookedItems(prev => new Set(prev).add(`${vars.type}-${vars.name}`));
      toast({ title: "Booked!", description: `${vars.name} has been booked successfully.` });
    },
    onError: (error: Error) => {
      toast({ title: "Booking Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleBook = (type: string, name: string, price: number) => {
    bookingMutation.mutate({ type, name, price });
  };

  const isBooked = (type: string, name: string) => bookedItems.has(`${type}-${name}`);

  const getShareText = useCallback(() => {
    if (!tripResult) return { title: "", text: "", url: "" };
    const dest = tripResult.destination || destination || "an amazing destination";
    const dayCount = tripResult.days?.length || 3;
    const title = `My ${dest} Adventure - ${dayCount}-Day Itinerary`;
    const text = `Check out my ${dayCount}-day trip to ${dest} planned with Wanderlust AI! 🌍✈️\n\n${tripResult.destination_summary || ""}`;
    const url = `${window.location.origin}/trip/${tripResult.trip_id}`;
    return { title, text, url };
  }, [tripResult, destination]);

  const handleShare = useCallback(async (platform: string) => {
    if (!tripResult) return;

    try {
      await fetch(`/api/trips/${tripResult.trip_id}/share`, { method: "POST" });
    } catch {}

    const { title, text, url } = getShareText();
    const encodedText = encodeURIComponent(text);
    const encodedUrl = encodeURIComponent(url);
    const encodedTitle = encodeURIComponent(title);

    const shareUrls: Record<string, string> = {
      twitter: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}&title=${encodedTitle}&summary=${encodedText}`,
      whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
      email: `mailto:?subject=${encodedTitle}&body=${encodedText}%0A%0A${encodedUrl}`,
    };

    if (platform === "copy") {
      try {
        await navigator.clipboard.writeText(`${text}\n\n${url}`);
        toast({ title: "Copied!", description: "Itinerary link copied to clipboard." });
      } catch {
        toast({ title: "Copy failed", description: "Could not copy to clipboard.", variant: "destructive" });
      }
      return;
    }

    if (platform === "native" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {}
    }

    const shareUrl = shareUrls[platform];
    if (shareUrl) {
      window.open(shareUrl, "_blank", "noopener,noreferrer,width=600,height=500");
    }
  }, [getShareText, toast, tripResult]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
          <button className="flex items-center gap-2.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg p-1 -m-1" onClick={() => { setStep(1); setTripResult(null); setBookedItems(new Set()); setDestination(""); setOriginCity(""); setStartDate(""); setEndDate(""); setTravelers("2"); setBudget([1500]); setSelectedActivities([]); setSelectedFood([]); }} data-testid="link-home" aria-label="Wanderlust - go to home">
            <img src={logoImg} alt="" className="h-9 w-9 rounded-lg object-contain" aria-hidden="true" />
            <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary to-blue-500 text-transparent bg-clip-text">Wanderlust</span>
          </button>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <FlaskConical className={`h-4 w-4 ${useMockApi ? 'text-amber-500' : 'text-primary'}`} />
              <Label htmlFor="mock-toggle" className="text-xs text-muted-foreground cursor-pointer select-none hidden sm:inline">
                {useMockApi ? "Demo Mode" : "AI Mode"}
              </Label>
              <Switch
                id="mock-toggle"
                data-testid="switch-mock-mode"
                checked={useMockApi}
                onCheckedChange={setUseMockApi}
                className="scale-75"
              />
            </div>
            <div className="hidden md:flex items-center gap-4 ml-2 pl-4 border-l">
              <button onClick={() => setStep(1)} className="text-sm font-medium hover:text-primary transition-colors" data-testid="link-plan">Plan Trip</button>
              <button onClick={() => setStep(1)} className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors" data-testid="link-destinations">Destinations</button>
              {user && (
                <button onClick={() => setStep(4)} className={`text-sm font-medium transition-colors flex items-center gap-1 ${step === 4 ? 'text-red-500' : 'text-muted-foreground hover:text-primary'}`} data-testid="link-favourites">
                  <Heart className="w-3.5 h-3.5" /> Favourites
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 pl-3 border-l">
              {user ? (
                <>
                  <button
                    onClick={() => setStep(4)}
                    className={`p-1.5 rounded-full transition-colors ${step === 4 ? 'text-red-500' : 'text-muted-foreground hover:text-red-400'}`}
                    data-testid="button-favourites-mobile"
                    aria-label="Favourites"
                  >
                    <Heart className={`h-4 w-4 ${step === 4 ? 'fill-red-500' : ''}`} />
                  </button>
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="text-sm font-medium hidden sm:inline" data-testid="text-username">{user.full_name || user.username}</span>
                  </div>
                  <button
                    onClick={logout}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors ml-1"
                    data-testid="button-logout"
                    aria-label="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5"
                  onClick={() => setLocation("/auth")}
                  data-testid="button-login"
                >
                  <LogIn className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Sign In</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {step === 1 && (
        <div className="relative w-full min-h-[520px] md:min-h-[600px] flex items-center justify-center overflow-hidden">
          <img
            src={heroImg}
            alt="Beautiful travel destination"
            className="absolute inset-0 w-full h-full object-cover"
            data-testid="img-hero"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70" />
          <div className="relative z-10 container mx-auto px-4 md:px-6 text-center text-white py-16">
            <Badge variant="secondary" className="px-3 py-1 text-sm font-medium rounded-full bg-white/15 text-white border-white/20 backdrop-blur-sm mb-6" data-testid="badge-ai">
              AI-Powered Travel Planner
            </Badge>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.1] mb-4 drop-shadow-lg">
              Design your dream trip in <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-orange-300">seconds</span>
            </h1>
            <p className="text-lg md:text-xl max-w-[600px] mx-auto text-white/80 mb-10">
              Tell us what you love, your budget, and dietary preferences. Our AI analyzes thousands of ratings to build your perfect itinerary.
            </p>

            <Card className="max-w-3xl mx-auto border-none shadow-2xl bg-white/95 dark:bg-card/95 backdrop-blur-md">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-muted-foreground"><MapPin className="h-4 w-4"/> Where to?</Label>
                    <Input
                      data-testid="input-destination"
                      placeholder="Paris, Tokyo, Bali... or leave blank for a surprise"
                      className="border-0 bg-muted/50 shadow-sm text-foreground"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-muted-foreground"><Plane className="h-4 w-4"/> Flying from</Label>
                    <Input
                      data-testid="input-origin-city"
                      placeholder="New York, London, Sydney..."
                      className="border-0 bg-muted/50 shadow-sm text-foreground"
                      value={originCity}
                      onChange={(e) => setOriginCity(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-muted-foreground"><Calendar className="h-4 w-4"/> Start Date</Label>
                    <Input
                      ref={startDateRef}
                      data-testid="input-start-date"
                      type="date"
                      className="border-0 bg-muted/50 shadow-sm text-foreground"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-muted-foreground"><Calendar className="h-4 w-4"/> End Date</Label>
                    <Input
                      data-testid="input-end-date"
                      type="date"
                      className="border-0 bg-muted/50 shadow-sm text-foreground"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={(e) => setEndDate(e.target.value)}
                      onFocus={(e) => {
                        if (!startDate) {
                          e.target.blur();
                          startDateRef.current?.focus();
                          startDateRef.current?.showPicker?.();
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-muted-foreground"><Users className="h-4 w-4"/> Travelers</Label>
                    <Select value={travelers} onValueChange={setTravelers}>
                      <SelectTrigger className="border-0 bg-muted/50 shadow-sm text-foreground" data-testid="select-travelers">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Person</SelectItem>
                        <SelectItem value="2">2 People</SelectItem>
                        <SelectItem value="4">Family (4)</SelectItem>
                        <SelectItem value="6">Group (6+)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  data-testid="button-start-planning"
                  size="lg"
                  className="w-full mt-6 rounded-xl text-md h-14 shadow-lg hover:shadow-primary/25 transition-all"
                  onClick={() => setStep(2)}
                >
                  Start Planning <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {step === 1 && (
        <section className="container mx-auto px-4 md:px-6 py-14">
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-2">Popular Destinations</h2>
            <p className="text-muted-foreground">Click any destination to start planning your trip</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {DESTINATIONS.map((dest) => (
              <div
                key={dest.name}
                data-testid={`card-dest-${dest.name.toLowerCase().replace(/\s/g, '-')}`}
                className="group relative rounded-2xl overflow-hidden aspect-[3/4] shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 text-left cursor-pointer"
                onClick={() => { setDestination(dest.name); setStep(2); }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') { setDestination(dest.name); setStep(2); } }}
              >
                <img
                  src={dest.img}
                  alt={dest.name}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <button
                  className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/30 backdrop-blur-sm hover:bg-black/50 transition-colors"
                  data-testid={`fav-dest-${dest.name.toLowerCase().replace(/\s/g, '-')}`}
                  onClick={(e) => { e.stopPropagation(); toggleFavourite("destination", dest.name, dest.tagline, { country: dest.country }); }}
                >
                  <Heart className={`w-4 h-4 transition-colors ${isFavourited("destination", dest.name) ? "fill-red-500 text-red-500" : "text-white"}`} />
                </button>
                <div className="absolute bottom-0 left-0 right-0 p-4 md:p-5 text-white">
                  <h3 className="font-bold text-lg md:text-xl">{dest.name}</h3>
                  <p className="text-white/70 text-sm">{dest.country}</p>
                  <p className="text-white/50 text-xs mt-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">{dest.tagline}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
        <div className="relative w-full min-h-[220px] md:min-h-[280px] flex items-end overflow-hidden">
          <img
            src={getDestinationBg(destination)}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-all duration-700"
            data-testid="img-step2-bg"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/70" />
          <div className="relative z-10 container mx-auto px-4 md:px-6 pb-10 pt-16 text-white text-center">
            <Badge variant="secondary" className="bg-white/15 text-white border-white/20 backdrop-blur-sm mb-4" data-testid="badge-step">Step 2 of 3</Badge>
            <h2 className="text-3xl md:text-4xl font-bold drop-shadow-lg">
              {destination ? `Planning your ${destination} trip` : "Personalize Your Experience"}
            </h2>
            <p className="text-white/70 mt-2 max-w-lg mx-auto">Tell us what you like, and we'll cross-reference with top rating sites.</p>
          </div>
        </div>
      )}

      {step === 3 && tripResult && (
        <div className="relative w-full min-h-[240px] md:min-h-[320px] flex items-end overflow-hidden">
          <img
            src={getDestinationBg(tripResult.destination || destination)}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            data-testid="img-step3-bg"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/70" />
          <div className="relative z-10 container mx-auto px-4 md:px-6 pb-8 pt-20 text-white">
            <Badge className="bg-green-500/20 text-green-300 hover:bg-green-500/30 mb-3 border-green-500/30 w-fit" data-testid="badge-match">
              <CheckCircle2 className="w-3 h-3 mr-1" /> Perfect Match Found
            </Badge>
            <h2 className="text-3xl md:text-4xl font-bold drop-shadow-lg" data-testid="text-trip-title">
              Your {tripResult.destination || destination || "Dream"} Adventure
            </h2>
            <p className="text-white/80 mt-2 max-w-xl drop-shadow" data-testid="text-trip-summary">{tripResult.destination_summary}</p>
            <div className="mt-4 flex gap-3">
              <Button variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20" onClick={() => { setStep(1); setTripResult(null); setBookedItems(new Set()); setDestination(""); setOriginCity(""); setStartDate(""); setEndDate(""); setTravelers("2"); setBudget([1500]); setSelectedActivities([]); setSelectedFood([]); }} data-testid="button-new-trip">
                <ArrowLeft className="w-4 h-4 mr-2" /> New Trip
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="bg-white/20 border-white/30 text-white hover:bg-white/30 backdrop-blur-sm" variant="outline" data-testid="button-share">
                    <Share2 className="w-4 h-4 mr-2" /> Share Trip
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-52">
                  <DropdownMenuItem onClick={() => handleShare("twitter")} data-testid="share-twitter" className="cursor-pointer">
                    <Twitter className="w-4 h-4 mr-2 text-sky-500" /> Share on X / Twitter
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleShare("facebook")} data-testid="share-facebook" className="cursor-pointer">
                    <Facebook className="w-4 h-4 mr-2 text-blue-600" /> Share on Facebook
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleShare("linkedin")} data-testid="share-linkedin" className="cursor-pointer">
                    <Linkedin className="w-4 h-4 mr-2 text-blue-700" /> Share on LinkedIn
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleShare("whatsapp")} data-testid="share-whatsapp" className="cursor-pointer">
                    <MessageCircle className="w-4 h-4 mr-2 text-green-500" /> Share on WhatsApp
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleShare("email")} data-testid="share-email" className="cursor-pointer">
                    <Mail className="w-4 h-4 mr-2 text-orange-500" /> Send via Email
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleShare("copy")} data-testid="share-copy" className="cursor-pointer">
                    <Copy className="w-4 h-4 mr-2 text-muted-foreground" /> Copy to Clipboard
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      )}

      {step === 5 && tripResult && (
        <div className="relative w-full min-h-[200px] md:min-h-[260px] flex items-end overflow-hidden">
          <img
            src={getDestinationBg(tripResult.destination || destination)}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            data-testid="img-step5-bg"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/40 to-black/80" />
          <div className="relative z-10 container mx-auto px-4 md:px-6 pb-8 pt-16 text-white text-center">
            <Badge variant="secondary" className="bg-white/15 text-white border-white/20 backdrop-blur-sm mb-3">Trip Summary</Badge>
            <h2 className="text-3xl md:text-4xl font-bold drop-shadow-lg" data-testid="text-summary-hero-title">
              {tripResult.destination || destination || "Your"} Trip Summary
            </h2>
            <p className="text-white/70 mt-2 max-w-lg mx-auto">Your complete itinerary, bookings, and expense breakdown</p>
          </div>
        </div>
      )}

      <main className="container mx-auto px-4 md:px-6 py-8 md:py-12">
        {step === 2 && (
          <div className="max-w-3xl mx-auto animate-in fade-in zoom-in-95 duration-500">
            <Card className="shadow-lg border-primary/10 -mt-6 relative z-10">
              <CardContent className="p-8 space-y-8">
                <div className="space-y-4">
                  <Label className="text-lg flex items-center gap-2"><Compass className="h-5 w-5 text-primary"/> Activity Preferences</Label>
                  <div className="flex flex-wrap gap-3">
                    {activityOptions.map(tag => (
                      <Badge
                        key={tag}
                        data-testid={`badge-activity-${tag.toLowerCase().replace(/\s/g, '-')}`}
                        variant={selectedActivities.includes(tag) ? "default" : "secondary"}
                        className="cursor-pointer px-4 py-2 text-sm transition-all select-none"
                        onClick={() => toggleActivity(tag)}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <Label className="text-lg flex items-center gap-2"><Coffee className="h-5 w-5 text-primary"/> Food Preferences</Label>
                  <div className="flex flex-wrap gap-3">
                    {foodOptions.map(tag => (
                      <Badge
                        key={tag}
                        data-testid={`badge-food-${tag.toLowerCase().replace(/\s/g, '-')}`}
                        variant={selectedFood.includes(tag) ? "default" : "outline"}
                        className="cursor-pointer px-4 py-2 text-sm transition-all select-none"
                        onClick={() => toggleFood(tag)}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <Label className="text-lg flex items-center gap-2"><DollarSign className="h-5 w-5 text-primary"/> Budget per person</Label>
                  <div className="pt-4 px-2">
                    <Slider
                      data-testid="slider-budget"
                      value={budget}
                      onValueChange={setBudget}
                      min={500}
                      max={10000}
                      step={100}
                      className="w-full"
                    />
                    <div className="flex justify-between mt-2 text-sm text-muted-foreground">
                      <span>$500</span>
                      <span className="font-medium text-foreground text-lg">${budget[0].toLocaleString()}</span>
                      <span>$10,000</span>
                    </div>
                  </div>
                </div>
              </CardContent>
              <CardFooter className="bg-muted/50 p-6 flex flex-col gap-3 border-t rounded-b-xl">
                <div className="flex justify-between w-full">
                  <Button variant="ghost" onClick={() => setStep(1)} data-testid="button-back">
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                  </Button>
                  <Button
                    data-testid="button-generate"
                    size="lg"
                    className="rounded-full px-8"
                    onClick={() => createAndGenerateMutation.mutate()}
                    disabled={createAndGenerateMutation.isPending}
                  >
                    {createAndGenerateMutation.isPending ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {useMockApi ? "Loading demo data..." : "Analyzing millions of reviews..."}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        Generate Itinerary <Star className="h-4 w-4" />
                      </div>
                    )}
                  </Button>
                </div>
                {!user && (
                  <p className="text-xs text-muted-foreground text-center" data-testid="text-no-login-hint">
                    {useMockApi ? "No login required — Demo Mode gives you instant results to explore." : "AI-powered itinerary generation — no login required."}
                  </p>
                )}
              </CardFooter>
            </Card>
          </div>
        )}

        {step === 3 && tripResult && (
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">

            {tripResult.travel_tips && tripResult.travel_tips.length > 0 && (
              <Card className="mb-8 border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 dark:border-amber-800/30">
                <CardContent className="p-6">
                  <h3 className="font-bold text-lg flex items-center gap-2 mb-3">
                    <Lightbulb className="w-5 h-5 text-amber-500" /> Travel Tips
                  </h3>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {tripResult.travel_tips.map((tip, i) => (
                      <li key={i} className="text-sm text-muted-foreground flex items-start gap-2" data-testid={`text-tip-${i}`}>
                        <span className="text-amber-500 mt-0.5">•</span> {tip}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {tripResult.budget_breakdown && Object.keys(tripResult.budget_breakdown).length > 0 && (
              <Card className="mb-8">
                <CardContent className="p-6">
                  <h3 className="font-bold text-lg flex items-center gap-2 mb-4">
                    <BadgeDollarSign className="w-5 h-5 text-primary" /> Budget Breakdown
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                    {Object.entries(tripResult.budget_breakdown).map(([key, value]) => (
                      <div key={key} className={`text-center p-3 rounded-lg ${key === 'total' ? 'bg-primary/10 col-span-2 md:col-span-1' : 'bg-muted/50'}`} data-testid={`text-budget-${key}`}>
                        <div className={`text-lg font-bold ${key === 'total' ? 'text-primary' : ''}`}>${(value as number).toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground capitalize">{key}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <Tabs defaultValue="itinerary" className="w-full">
              <TabsList className="grid w-full grid-cols-3 md:w-auto md:inline-flex mb-8">
                <TabsTrigger value="itinerary" data-testid="tab-itinerary">Itinerary</TabsTrigger>
                <TabsTrigger value="flights" data-testid="tab-flights">Flights</TabsTrigger>
                <TabsTrigger value="hotels" data-testid="tab-hotels">Accommodations</TabsTrigger>
              </TabsList>

              <TabsContent value="itinerary" className="space-y-6">
                {tripResult.days.map((day) => (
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
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-3 md:line-clamp-none">{activity.description}</p>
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
                            <div className="flex flex-col items-center gap-2 shrink-0">
                              <button
                                className="p-1.5 rounded-full hover:bg-muted transition-colors"
                                data-testid={`fav-activity-${day.day_number}-${idx}`}
                                onClick={() => toggleFavourite("activity", activity.name, activity.description, { category: activity.category, rating: activity.rating, rating_source: activity.rating_source, destination: tripResult.destination })}
                              >
                                <Heart className={`w-4 h-4 transition-colors ${isFavourited("activity", activity.name) ? "fill-red-500 text-red-500" : "text-muted-foreground hover:text-red-400"}`} />
                              </button>
                              <Badge variant="outline" className="hidden md:inline-flex">{activity.category}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>

              <TabsContent value="flights" className="space-y-4">
                <h3 className="text-xl font-bold mb-4" data-testid="text-flights-title">Recommended Flights</h3>
                {tripResult.recommended_flights.map((flight, i) => (
                  <Card key={i} className="hover:border-primary/50 transition-colors cursor-pointer group" data-testid={`card-flight-${i}`}>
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
                            {flight.rating}/5 on {flight.rating_source} ({formatReviewCount(flight.reviews_count)} reviews)
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between md:block md:text-right ml-14 md:ml-0">
                        <div className="font-bold text-xl md:text-2xl">${flight.price.toLocaleString()}</div>
                        {isBooked("flight", flight.airline) ? (
                          <Badge className="mt-2 bg-green-500/10 text-green-600 border-green-500/20">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Booked
                          </Badge>
                        ) : (
                          <Button
                            data-testid={`button-book-flight-${i}`}
                            className="mt-2"
                            size="sm"
                            onClick={() => handleBook("flight", flight.airline, flight.price)}
                            disabled={bookingMutation.isPending}
                          >
                            {bookingMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Book Flight"}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>

              <TabsContent value="hotels" className="space-y-4">
                <h3 className="text-xl font-bold mb-4" data-testid="text-hotels-title">Top Rated Stays</h3>
                {tripResult.recommended_hotels.map((hotel, i) => (
                  <Card key={i} className="hover:border-primary/50 transition-colors" data-testid={`card-hotel-${i}`}>
                    <CardContent className="p-6">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-bold text-xl">{hotel.name}</h4>
                          {hotel.neighborhood && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                              <MapPin className="w-3 h-3" /> {hotel.neighborhood}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center bg-primary/10 text-primary px-2 py-1 rounded text-sm font-bold">
                          <Star className="w-3 h-3 mr-1 fill-primary" /> {hotel.rating}
                        </div>
                      </div>
                      <p className="text-muted-foreground">{hotel.description}</p>
                      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                        <BookOpen className="w-3 h-3" /> {hotel.rating_source} ({formatReviewCount(hotel.reviews_count)} reviews)
                      </div>
                      {hotel.amenities && hotel.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {hotel.amenities.map(a => (
                            <Badge key={a} variant="outline" className="text-xs">{a}</Badge>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-between items-end mt-4 pt-4 border-t">
                        <div className="text-sm">
                          <span className="font-bold text-xl">${hotel.price_per_night}</span> / night
                        </div>
                        {isBooked("hotel", hotel.name) ? (
                          <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Booked
                          </Badge>
                        ) : (
                          <Button
                            data-testid={`button-book-hotel-${i}`}
                            onClick={() => handleBook("hotel", hotel.name, hotel.price_per_night)}
                            disabled={bookingMutation.isPending}
                          >
                            {bookingMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Book Room"}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            </Tabs>

            <div className="mt-10 text-center">
              <Button
                size="lg"
                className="rounded-full px-10 gap-2"
                onClick={() => setStep(5)}
                data-testid="button-view-summary"
              >
                View Trip Summary <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 5 && tripResult && (() => {
          const dest = tripResult.destination || destination || "Your Destination";
          const dayCount = tripResult.days?.length || 0;
          const totalActivities = tripResult.days.reduce((sum, d) => sum + d.activities.length, 0);
          const totalActivityCost = tripResult.days.reduce((sum, d) => sum + d.activities.reduce((s, a) => s + (a.estimated_cost || 0), 0), 0);

          const bookedFlights = tripResult.recommended_flights.filter(f => isBooked("flight", f.airline));
          const bookedHotels = tripResult.recommended_hotels.filter(h => isBooked("hotel", h.name));
          const flightCost = bookedFlights.reduce((sum, f) => sum + f.price, 0);
          const hotelCost = bookedHotels.reduce((sum, h) => sum + h.price_per_night * dayCount, 0);
          const totalBooked = flightCost + hotelCost;
          const grandTotal = totalActivityCost + totalBooked;

          const budgetBreakdown = tripResult.budget_breakdown || {};
          const estimatedTotal = budgetBreakdown.total || 0;

          return (
            <div className="max-w-4xl mx-auto animate-in fade-in zoom-in-95 duration-500">
              <div className="mb-8 text-center space-y-2">
                <Badge variant="outline" className="mb-2">Trip Summary</Badge>
                <h2 className="text-3xl font-bold" data-testid="text-summary-title">{dest} Adventure</h2>
                <p className="text-muted-foreground">{dayCount}-day trip with {totalActivities} planned activities</p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <Card className="text-center p-4">
                  <Calendar className="w-6 h-6 mx-auto text-primary mb-2" />
                  <div className="text-2xl font-bold" data-testid="summary-days">{dayCount}</div>
                  <div className="text-xs text-muted-foreground">Days</div>
                </Card>
                <Card className="text-center p-4">
                  <Compass className="w-6 h-6 mx-auto text-primary mb-2" />
                  <div className="text-2xl font-bold" data-testid="summary-activities">{totalActivities}</div>
                  <div className="text-xs text-muted-foreground">Activities</div>
                </Card>
                <Card className="text-center p-4">
                  <Plane className="w-6 h-6 mx-auto text-primary mb-2" />
                  <div className="text-2xl font-bold" data-testid="summary-flights">{bookedFlights.length}</div>
                  <div className="text-xs text-muted-foreground">Flights Booked</div>
                </Card>
                <Card className="text-center p-4">
                  <MapPin className="w-6 h-6 mx-auto text-primary mb-2" />
                  <div className="text-2xl font-bold" data-testid="summary-hotels">{bookedHotels.length}</div>
                  <div className="text-xs text-muted-foreground">Hotels Booked</div>
                </Card>
              </div>

              <Card className="mb-6 overflow-hidden">
                <div className="bg-primary/5 px-6 py-4 border-b">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-primary" /> Daily Itinerary
                  </h3>
                </div>
                <CardContent className="p-0">
                  {tripResult.days.map((day) => (
                    <div key={day.day_number} className="border-b last:border-b-0">
                      <div className="px-6 py-3 bg-muted/30 flex justify-between items-center">
                        <span className="font-semibold text-sm">Day {day.day_number} — {day.date_label}</span>
                        <span className="text-xs text-muted-foreground">{day.activities.length} activities</span>
                      </div>
                      <div className="px-6 py-3 space-y-2">
                        {day.activities.map((act, idx) => (
                          <div key={idx} className="flex flex-wrap md:flex-nowrap justify-between items-start md:items-center text-sm gap-1" data-testid={`summary-act-${day.day_number}-${idx}`}>
                            <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1">
                              <span className="text-muted-foreground w-14 md:w-16 text-xs shrink-0">{act.time}</span>
                              <span className="font-medium truncate">{act.name}</span>
                              <Badge variant="outline" className="text-xs hidden md:inline-flex shrink-0">{act.category}</Badge>
                            </div>
                            <span className="text-muted-foreground font-medium shrink-0">{act.estimated_cost > 0 ? `$${act.estimated_cost}` : "Free"}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {bookedFlights.length > 0 && (
                <Card className="mb-6">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-lg flex items-center gap-2 mb-4">
                      <Plane className="w-5 h-5 text-primary" /> Booked Flights
                    </h3>
                    <div className="space-y-3">
                      {bookedFlights.map((flight, i) => (
                        <div key={i} className="flex flex-col sm:flex-row justify-between sm:items-center p-3 bg-muted/30 rounded-lg gap-1" data-testid={`summary-flight-${i}`}>
                          <div>
                            <span className="font-semibold">{flight.airline}</span>
                            <span className="text-sm text-muted-foreground ml-2">{flight.departure_time} - {flight.arrival_time} • {flight.duration}</span>
                          </div>
                          <span className="font-bold text-lg">${flight.price.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {bookedHotels.length > 0 && (
                <Card className="mb-6">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-lg flex items-center gap-2 mb-4">
                      <MapPin className="w-5 h-5 text-primary" /> Booked Accommodations
                    </h3>
                    <div className="space-y-3">
                      {bookedHotels.map((hotel, i) => (
                        <div key={i} className="flex flex-col sm:flex-row justify-between sm:items-center p-3 bg-muted/30 rounded-lg gap-1" data-testid={`summary-hotel-${i}`}>
                          <div>
                            <span className="font-semibold">{hotel.name}</span>
                            {hotel.neighborhood && <span className="text-sm text-muted-foreground ml-2">{hotel.neighborhood}</span>}
                          </div>
                          <div className="sm:text-right">
                            <span className="font-bold text-lg">${(hotel.price_per_night * dayCount).toLocaleString()}</span>
                            <span className="text-xs text-muted-foreground ml-1 sm:block sm:ml-0">${hotel.price_per_night}/night x {dayCount} nights</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="mb-6 border-primary/20">
                <CardContent className="p-6">
                  <h3 className="font-bold text-lg flex items-center gap-2 mb-4">
                    <BadgeDollarSign className="w-5 h-5 text-primary" /> Expense Summary
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm" data-testid="summary-expense-activities">
                      <span className="text-muted-foreground">Activities & Experiences</span>
                      <span className="font-medium">${totalActivityCost.toLocaleString()}</span>
                    </div>
                    {flightCost > 0 && (
                      <div className="flex justify-between items-center text-sm" data-testid="summary-expense-flights">
                        <span className="text-muted-foreground">Flights ({bookedFlights.length} booked)</span>
                        <span className="font-medium">${flightCost.toLocaleString()}</span>
                      </div>
                    )}
                    {hotelCost > 0 && (
                      <div className="flex justify-between items-center text-sm" data-testid="summary-expense-hotels">
                        <span className="text-muted-foreground">Accommodation ({dayCount} nights)</span>
                        <span className="font-medium">${hotelCost.toLocaleString()}</span>
                      </div>
                    )}
                    {estimatedTotal > 0 && (
                      <>
                        {Object.entries(budgetBreakdown).filter(([key]) => !['total', 'flights', 'accommodation', 'activities'].includes(key)).map(([key, value]) => (
                          <div key={key} className="flex justify-between items-center text-sm">
                            <span className="text-muted-foreground capitalize">{key} (estimated)</span>
                            <span className="font-medium">${(value as number).toLocaleString()}</span>
                          </div>
                        ))}
                      </>
                    )}
                    <div className="border-t pt-3 mt-3 flex justify-between items-center">
                      <span className="font-bold text-lg">Total Estimated Cost</span>
                      <span className="font-bold text-2xl text-primary" data-testid="summary-total">
                        ${(grandTotal > 0 ? grandTotal : estimatedTotal).toLocaleString()}
                      </span>
                    </div>
                    {estimatedTotal > 0 && (
                      <div className="flex justify-between items-center text-xs text-muted-foreground">
                        <span>AI Estimated Budget</span>
                        <span>${estimatedTotal.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {tripResult.travel_tips && tripResult.travel_tips.length > 0 && (
                <Card className="mb-6 border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 dark:border-amber-800/30">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-lg flex items-center gap-2 mb-3">
                      <Lightbulb className="w-5 h-5 text-amber-500" /> Travel Tips
                    </h3>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {tripResult.travel_tips.map((tip, i) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-amber-500 mt-0.5">•</span> {tip}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8 mb-4">
                <Button variant="outline" onClick={() => setStep(3)} data-testid="button-back-to-itinerary">
                  <ArrowLeft className="w-4 h-4 mr-2" /> Back to Itinerary
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" data-testid="button-share-summary">
                      <Share2 className="w-4 h-4 mr-2" /> Share Trip
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-52">
                    <DropdownMenuItem onClick={() => handleShare("twitter")} className="cursor-pointer">
                      <Twitter className="w-4 h-4 mr-2 text-sky-500" /> Share on X / Twitter
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleShare("facebook")} className="cursor-pointer">
                      <Facebook className="w-4 h-4 mr-2 text-blue-600" /> Share on Facebook
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleShare("whatsapp")} className="cursor-pointer">
                      <MessageCircle className="w-4 h-4 mr-2 text-green-500" /> Share on WhatsApp
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => handleShare("email")} className="cursor-pointer">
                      <Mail className="w-4 h-4 mr-2 text-orange-500" /> Send via Email
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleShare("copy")} className="cursor-pointer">
                      <Copy className="w-4 h-4 mr-2 text-muted-foreground" /> Copy to Clipboard
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button onClick={() => { setStep(1); setTripResult(null); setBookedItems(new Set()); setDestination(""); setOriginCity(""); setStartDate(""); setEndDate(""); setTravelers("2"); setBudget([1500]); setSelectedActivities([]); setSelectedFood([]); }} data-testid="button-plan-another">
                  Plan Another Trip <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
          );
        })()}

        {step === 4 && user && (
          <div className="max-w-4xl mx-auto animate-in fade-in zoom-in-95 duration-500">
            <div className="mb-8 text-center space-y-2">
              <Heart className="w-10 h-10 mx-auto text-red-500 fill-red-500/20" />
              <h2 className="text-3xl font-bold" data-testid="text-favourites-title">Your Favourites</h2>
              <p className="text-muted-foreground">Destinations and activities you've saved for later.</p>
            </div>

            {favourites.length === 0 ? (
              <Card className="p-12 text-center">
                <Heart className="w-12 h-12 mx-auto text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-medium text-muted-foreground">No favourites yet</h3>
                <p className="text-sm text-muted-foreground mt-1">Click the heart icon on destinations or activities to save them here.</p>
                <Button variant="outline" className="mt-6" onClick={() => setStep(1)} data-testid="button-browse-destinations">
                  Browse Destinations
                </Button>
              </Card>
            ) : (
              <div className="space-y-8">
                {favourites.some(f => f.item_type === "destination") && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-primary" /> Saved Destinations
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {favourites.filter(f => f.item_type === "destination").map((fav) => (
                        <Card key={fav.id} className="overflow-hidden hover:shadow-lg transition-shadow" data-testid={`fav-card-${fav.id}`}>
                          <div className="relative h-32 overflow-hidden">
                            <img
                              src={getDestinationBg(fav.name)}
                              alt={fav.name}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                            <button
                              className="absolute top-2 right-2 p-1.5 rounded-full bg-black/30 backdrop-blur-sm hover:bg-black/50 transition-colors"
                              onClick={() => toggleFavourite("destination", fav.name)}
                              data-testid={`fav-remove-${fav.id}`}
                            >
                              <Heart className="w-4 h-4 fill-red-500 text-red-500" />
                            </button>
                            <div className="absolute bottom-2 left-3 text-white">
                              <h4 className="font-bold">{fav.name}</h4>
                              {fav.metadata?.country && <span className="text-xs text-white/70">{fav.metadata.country as string}</span>}
                            </div>
                          </div>
                          <CardContent className="p-3">
                            {fav.description && <p className="text-xs text-muted-foreground">{fav.description}</p>}
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full mt-2"
                              onClick={() => { setDestination(fav.name); setStep(2); }}
                              data-testid={`fav-plan-${fav.id}`}
                            >
                              Plan a Trip <ArrowRight className="w-3 h-3 ml-1" />
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {favourites.some(f => f.item_type === "activity") && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Compass className="w-5 h-5 text-primary" /> Saved Activities
                    </h3>
                    <div className="space-y-3">
                      {favourites.filter(f => f.item_type === "activity").map((fav) => (
                        <Card key={fav.id} className="hover:shadow-md transition-shadow" data-testid={`fav-card-${fav.id}`}>
                          <CardContent className="p-4 flex items-start gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className="font-bold">{fav.name}</h4>
                                {fav.metadata?.category && (
                                  <Badge variant="outline" className="text-xs">{fav.metadata.category as string}</Badge>
                                )}
                              </div>
                              {fav.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{fav.description}</p>}
                              <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                                {fav.metadata?.rating && (
                                  <span className="flex items-center gap-1">
                                    <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                                    {fav.metadata.rating as number}/5 on {fav.metadata.rating_source as string}
                                  </span>
                                )}
                                {fav.metadata?.destination && (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3" /> {fav.metadata.destination as string}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              className="p-1.5 rounded-full hover:bg-muted transition-colors"
                              onClick={() => toggleFavourite("activity", fav.name)}
                              data-testid={`fav-remove-${fav.id}`}
                            >
                              <Heart className="w-4 h-4 fill-red-500 text-red-500" />
                            </button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
