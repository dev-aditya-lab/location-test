// 1) extract lat/lng from common Google Maps URL formats
function parseLatLngFromGoogleMapsUrl(url) {
  try {
    const u = new URL(url);
    const path = u.pathname + u.search;

    // Format 1: contains @lat,lng,zoom e.g. /@26.9124,75.7873,15z
    const atMatch = path.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };

    // Format 2: ?q=lat,lng or /place/.../data=!3m1!4b1!4m5!3m4!1s0x...!8m2!3dLAT!4dLNG
    const q = u.searchParams.get('q');
    if (q) {
      const coords = q.split(',').map(s => s.trim());
      if (coords.length >= 2 && !isNaN(coords[0]) && !isNaN(coords[1])) {
        return { lat: parseFloat(coords[0]), lng: parseFloat(coords[1]) };
      }
    }

    // Format 3: sometimes lat/lng appear as !3dLAT!4dLNG inside the path
    const d3 = path.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (d3) return { lat: parseFloat(d3[1]), lng: parseFloat(d3[2]) };

    return null;
  } catch (err) {
    return null;
  }
}

// 2) reverse geocode using OpenStreetMap Nominatim (free)
async function getLocalityFromLatLng(lat, lng) {
  // Nominatim endpoint (no API key)
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`;

  // IMPORTANT: set a proper User-Agent — Nominatim requires identifying the app.
  // In browser fetch you can't set the true UA, but you can set "Referer" or "accept-language".
  // If CORS blocks you, see notes below (proxy).
  const res = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      // 'User-Agent': 'my-app (your-email@example.com)' // browsers disallow setting UA
    }
  });

  if (!res.ok) throw new Error('Reverse geocode failed: ' + res.status);

  const data = await res.json();
  // data.address can contain city, town, village, suburb, county, state, etc.
  const a = data.address || {};

  // Preferred fields (pick the best available)
  const locality = a.city || a.town || a.village || a.suburb || a.hamlet || a.county || a.state || null;

  return {
    display_name: data.display_name || null,
    locality,
    raw: data
  };
}

// 3) main helper to use a Google Maps URL
async function getLocalityFromGoogleMapsUrl(url) {
  const coords = parseLatLngFromGoogleMapsUrl(url);
  if (!coords) throw new Error('Could not parse coordinates from URL');
  return await getLocalityFromLatLng(coords.lat, coords.lng);
}

/* Example usage */
(async () => {
  try {
    const gmUrl = 'https://www.google.com/maps/@26.912433,75.787270,15z';
    const result = await getLocalityFromGoogleMapsUrl(gmUrl);
    console.log('Locality:', result.locality);
    console.log('Full display name:', result.display_name);
  } catch (err) {
    console.error(err.message);
  }
})();
