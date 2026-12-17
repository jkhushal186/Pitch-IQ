export default async function handler(req: any, res: any) {
  const name = String(req.query?.name || '').trim();
  const code = String(req.query?.code || '').trim();
  if (!name && !code) return res.status(400).json({ error: 'Team name or code is required' });
  const searchTerm = [name || code, 'cricket team logo crest'].filter(Boolean).join(' ');
  const endpoint = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent('filetype:bitmap ' + searchTerm) + '&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url&iiurlwidth=700&format=json';
  try {
    const response = await fetch(endpoint, { headers: { 'User-Agent': 'PitchIQ/1.0 (team logo lookup)', Accept: 'application/json' } });
    if (!response.ok) return res.status(502).json({ error: 'Team logo source unavailable' });
    const data: any = await response.json();
    const pages = Object.values(data?.query?.pages || []) as any[];
    const wanted = (name || code).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const ranked = pages.map(page => {
      const title = String(page.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
      const score = (title.includes(wanted) ? 10 : 0) + (title.includes('logo') ? 4 : 0) + (title.includes('cricket') ? 2 : 0) + (title.includes('flag') ? -5 : 0);
      return { page, score };
    }).sort((a, b) => b.score - a.score);
    const best = ranked.find(item => item.score >= 10)?.page?.imageinfo?.[0];
    const image = best?.thumburl || best?.url;
    if (!image || !/^https:\/\//i.test(image)) return res.status(404).json({ error: 'Matching team logo not found' });
    res.setHeader('Cache-Control', 'public, s-maxage=604800, stale-while-revalidate=2592000');
    return res.redirect(302, image);
  } catch {
    return res.status(502).json({ error: 'Team logo lookup failed' });
  }
}