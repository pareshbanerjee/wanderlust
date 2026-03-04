import os
import json
import time
import logging
from openai import OpenAI

logger = logging.getLogger(__name__)

_client = None

def _get_client() -> OpenAI:
    global _client
    if _client is not None:
        return _client

    wanderlust_key = os.environ.get("WANDERLUST_OPENAI_KEY", "")
    user_key = os.environ.get("OPENAI_API_KEY", "")
    ai_key = os.environ.get("AI_INTEGRATIONS_OPENAI_API_KEY", "")
    ai_url = os.environ.get("AI_INTEGRATIONS_OPENAI_BASE_URL", "")

    if wanderlust_key and wanderlust_key != "_DUMMY_API_KEY_":
        logger.info("Using WANDERLUST_OPENAI_KEY")
        _client = OpenAI(api_key=wanderlust_key)
        return _client

    if user_key and user_key != "_DUMMY_API_KEY_":
        logger.info("Using user-provided OPENAI_API_KEY")
        _client = OpenAI(api_key=user_key)
        return _client

    if ai_key and ai_key != "_DUMMY_API_KEY_" and ai_url:
        logger.info("Using Replit AI integrations")
        _client = OpenAI(api_key=ai_key, base_url=ai_url)
        return _client

    logger.error("No valid OpenAI API key found")
    raise Exception("AI service is not configured. Please set the WANDERLUST_OPENAI_KEY secret with your OpenAI API key.")

MAX_RETRIES = 3
RETRY_DELAY = 1.0


def _parse_json_response(content: str) -> dict:
    content = content.strip()
    if content.startswith("```"):
        content = content.split("\n", 1)[1] if "\n" in content else content[3:]
        if content.endswith("```"):
            content = content[:-3]
        content = content.strip()
    if content.startswith("```json"):
        content = content[7:]
        if content.endswith("```"):
            content = content[:-3]
        content = content.strip()
    return json.loads(content)


def _call_openai_with_retry(messages: list, max_tokens: int = 8192, temperature: float = 0.7) -> dict:
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            response = _get_client().chat.completions.create(
                model="gpt-5.2",
                messages=messages,
                max_completion_tokens=max_tokens,
                temperature=temperature,
            )
            content = response.choices[0].message.content or "{}"
            return _parse_json_response(content)
        except json.JSONDecodeError as e:
            last_error = e
            print(f"[AI] Attempt {attempt + 1}/{MAX_RETRIES}: JSON parse error - {e}")
        except Exception as e:
            last_error = e
            print(f"[AI] Attempt {attempt + 1}/{MAX_RETRIES}: API error - {e}")

        if attempt < MAX_RETRIES - 1:
            time.sleep(RETRY_DELAY * (attempt + 1))

    raise Exception(f"AI generation failed after {MAX_RETRIES} attempts: {last_error}")


def generate_itinerary(destination: str, days: int, activities: list[str], food_preferences: list[str], budget: float, travelers: int, origin_city: str | None = None) -> dict:
    origin_line = f"\nOrigin City: {origin_city} (recommend flights departing from this city)" if origin_city else ""
    prompt = f"""You are an expert travel planner. Generate a detailed travel itinerary for the following trip:

Destination: {destination}{origin_line}
Number of Days: {days}
Number of Travelers: {travelers}
Budget per person: ${budget}
Activity Preferences: {', '.join(activities) if activities else 'General sightseeing'}
Food Preferences: {', '.join(food_preferences) if food_preferences else 'Local cuisine'}

You MUST generate exactly {days} days of itinerary. Each day must have 3-4 unique activities.

Generate a JSON response with this exact structure:
{{
  "destination_summary": "A brief 2-sentence summary of the destination",
  "days": [
    {{
      "day_number": 1,
      "date_label": "Day 1",
      "activities": [
        {{
          "time": "09:00 AM",
          "name": "Activity Name",
          "description": "Why this is recommended, referencing ratings from popular travel sites like TripAdvisor, Google Reviews, Yelp etc.",
          "category": "Sightseeing|Food|Adventure|Culture|Shopping|Nature|Nightlife",
          "rating": 4.7,
          "rating_source": "TripAdvisor",
          "reviews_count": 5234,
          "estimated_cost": 25.00
        }}
      ]
    }},
    {{
      "day_number": 2,
      "date_label": "Day 2",
      "activities": [ ... ]
    }}
  ],
  "recommended_flights": [
    {{
      "airline": "Airline Name",
      "departure_time": "08:00 AM",
      "arrival_time": "07:30 PM",
      "duration": "11h 30m",
      "flight_type": "Direct",
      "price": 850,
      "rating": 4.5,
      "rating_source": "Skytrax",
      "reviews_count": 15000
    }}
  ],
  "recommended_hotels": [
    {{
      "name": "Hotel Name",
      "description": "Brief description mentioning why it's highly rated",
      "price_per_night": 120,
      "rating": 4.6,
      "rating_source": "Booking.com",
      "reviews_count": 8500,
      "amenities": ["WiFi", "Pool", "Gym"],
      "neighborhood": "Area name"
    }}
  ],
  "budget_breakdown": {{
    "flights": 850,
    "accommodation": 480,
    "activities": 200,
    "food": 300,
    "transportation": 100,
    "total": 1930
  }},
  "travel_tips": ["Tip 1", "Tip 2", "Tip 3"]
}}

Make sure all ratings reference real-world popular rating sites (TripAdvisor, Google Reviews, Booking.com, Yelp, Skytrax, Zagat) and provide realistic review counts and ratings. You MUST include all {days} days with 3-4 activities each. Include 2-3 flight options and 2-3 hotel options at different price points within the budget.

Important: Return ONLY valid JSON, no markdown formatting. Include ALL {days} days — do NOT stop at Day 1."""

    messages = [
        {"role": "system", "content": "You are an expert travel planner that references real travel rating sites. Always respond with valid JSON only. Always generate the full number of days requested."},
        {"role": "user", "content": prompt}
    ]

    return _call_openai_with_retry(messages, max_tokens=8192, temperature=0.7)


def search_destinations(query: str, activities: list[str], budget: float) -> dict:
    prompt = f"""Based on the following search criteria, suggest 6 travel destinations:

Search query: {query if query else 'popular travel destinations'}
Preferred activities: {', '.join(activities) if activities else 'any'}
Budget per person: ${budget}

Return a JSON response with this exact structure:
{{
  "destinations": [
    {{
      "name": "City, Country",
      "description": "2-sentence compelling description mentioning what makes it great",
      "tags": ["Tag1", "Tag2", "Tag3"],
      "rating": 4.8,
      "rating_source": "TripAdvisor",
      "reviews_count": 45000,
      "price_level": "$" | "$$" | "$$$" | "$$$$",
      "best_season": "Month - Month",
      "image_keyword": "a keyword for image search"
    }}
  ]
}}

Include a mix of popular and unique destinations. Reference real rating sites. Return ONLY valid JSON."""

    messages = [
        {"role": "system", "content": "You are an expert travel advisor referencing real travel rating sites. Always respond with valid JSON only."},
        {"role": "user", "content": prompt}
    ]

    return _call_openai_with_retry(messages, max_tokens=2048, temperature=0.8)
