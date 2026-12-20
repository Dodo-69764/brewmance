/** City name only. Coordinates go straight to the geocoder and are never stored or sent to us. */
export async function detectCity(): Promise<string | null> {
  if (!navigator.geolocation) return null;
  try {
    const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15_000, maximumAge: 600_000 }),
    );
    const url = new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
    url.searchParams.set("latitude", String(coords.latitude));
    url.searchParams.set("longitude", String(coords.longitude));
    url.searchParams.set("localityLanguage", "en");
    const place = await (await fetch(url, { signal: AbortSignal.timeout(10_000) })).json();
    return place.city || place.locality || place.principalSubdivision || null;
  } catch {
    return null;
  }
}
