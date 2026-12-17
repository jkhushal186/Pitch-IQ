export default async function handler(req: any, res: any) {
  const name = String(req.query?.name || '').trim();
  const city = String(req.query?.city || '').trim();
  const country = String(req.query?.country || '').trim();
  if (!name) return res.status(400).json({ error: 'Stadium name is required' });
  const query = [name, city, country, 'cricket stadium'].filter(Boolean).join(' ');
  const endpoint = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent('filetype:bitmap ' + query) + '&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url&iiurlwidth=1600&format=json';
  try {
    const response = await fetch(endpoint, { headers: { 'User-Agent': 'PitchIQ/1.0 (stadium photo lookup)', Accept: 'application/json' } });
    if (!response.ok) return res.status(502).json({ error: 'Stadium image source unavailable' });
    const data: any = await response.json();
    const pages = Object.values(data?.query?.pages || []) as any[];
    const wanted = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const ranked = pages.map(page => {
      const title = String(page.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
      const score = (title.includes(wanted) ? 10 : 0) + (city && title.includes(city.toLowerCase()) ? 4 : 0) + (title.includes('cricket') ? 2 : 0) + (title.includes('stadium') || title.includes('ground') ? 2 : 0);
      return { page, score };
    }).sort((a, b) => b.score - a.score);
    const image = ranked.find(item => item.score >= 10)?.page?.imageinfo?.[0]?.thumburl || ranked.find(item => item.score >= 10)?.page?.imageinfo?.[0]?.url;
    if (!image || !/^https:\\/\\//i.test(image)) return res.status(404).json({ error: 'Matching stadium photograph not found' });
    res.setHeader('Cache-Control', 'public, s-maxage=604800, stale-while-revalidate=2592000');
    return res.redirect(302, image);
  } catch {
    return res.status(502).json({ error: 'Stadium image lookup failed' });
  }
}