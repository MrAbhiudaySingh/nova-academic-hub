import httpx
import xml.etree.ElementTree as ET
from typing import List, Dict, Any

FALLBACK_INDIA_NEWS = [
    {
        "id": "news_1",
        "title": "ISRO advances next-generation reusable launch vehicle and Gaganyaan orbital trials",
        "source": "ISRO Updates / Tech Desk",
        "published": "Just now",
        "category": "Science & Tech",
        "summary": "India's space agency conducts critical propulsion and environmental control tests for indigenous spaceflight capabilities.",
        "url": "https://www.isro.gov.in"
    },
    {
        "id": "news_2",
        "title": "National Semiconductor Mission expands with 3 new fabrication and packaging facilities",
        "source": "Ministry of Electronics & IT",
        "published": "2 hours ago",
        "category": "Economy & Industry",
        "summary": "India approves major fab plants with global silicon chipmakers to boost domestic hardware manufacturing and engineering jobs.",
        "url": "https://www.meity.gov.in"
    },
    {
        "id": "news_3",
        "title": "UGC and AICTE announce unified credit framework and digital degree registry for universities",
        "source": "Higher Education Bureau",
        "published": "4 hours ago",
        "category": "Education & Jobs",
        "summary": "New NEP framework facilitates seamless credit transfers between engineering colleges and recognized internship programs.",
        "url": "https://www.ugc.gov.in"
    },
    {
        "id": "news_4",
        "title": "India's UPI international footprint widens as digital payments expand across Asian and European hubs",
        "source": "Fintech & Banking Watch",
        "published": "6 hours ago",
        "category": "Fintech",
        "summary": "Cross-border retail payments using UPI infrastructure now integrated with global exchange networks.",
        "url": "https://www.npci.org.in"
    },
    {
        "id": "news_5",
        "title": "High-Speed Rail Corridor & Dedicated Freight Network achieve milestone track testing",
        "source": "Infrastructure Review",
        "published": "8 hours ago",
        "category": "National",
        "summary": "Bullet train viaduct completion reaches 70% threshold with indigenous ballastless track laying technology.",
        "url": "https://indianrailways.gov.in"
    }
]

async def fetch_india_news() -> List[Dict[str, Any]]:
    """
    Fetches real-time headlines from Google News India RSS feed.
    Gracefully falls back to curated daily briefings if offline.
    """
    rss_url = "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)"
    }

    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
            resp = await client.get(rss_url, headers=headers)
            if resp.status_code == 200:
                root = ET.fromstring(resp.content)
                items = []
                # Parse RSS channel items
                for idx, item in enumerate(root.findall(".//item")[:8]):
                    title = item.find("title").text if item.find("title") is not None else "India Headline"
                    link = item.find("link").text if item.find("link") is not None else "#"
                    pub_date = item.find("pubDate").text if item.find("pubDate") is not None else "Today"
                    source_tag = item.find("source")
                    source_name = source_tag.text if source_tag is not None else "National News"

                    # Simple category tagging
                    t_lower = title.lower()
                    if any(k in t_lower for k in ["tech", "ai", "isro", "digital", "chip"]):
                        cat = "Tech & Science"
                    elif any(k in t_lower for k in ["economy", "rbi", "market", "sensex", "gdp", "rupee"]):
                        cat = "Economy"
                    elif any(k in t_lower for k in ["exam", "student", "cbse", "ugc", "college", "job", "iit"]):
                        cat = "Education"
                    elif any(k in t_lower for k in ["cricket", "ipl", "sport", "olympic"]):
                        cat = "Sports"
                    else:
                        cat = "National"

                    # Clean title (remove " - Publisher" suffix if present)
                    clean_title = title.rsplit(" - ", 1)[0] if " - " in title else title

                    items.append({
                        "id": f"rss_{idx}",
                        "title": clean_title,
                        "source": source_name,
                        "published": pub_date.split(" +")[0].replace("GMT", "").strip(),
                        "category": cat,
                        "summary": "Live national briefing from " + source_name,
                        "url": link
                    })

                if items:
                    return items
    except Exception as e:
        print(f"RSS fetch notice: {e}. Using curated daily India briefing.")

    return FALLBACK_INDIA_NEWS
