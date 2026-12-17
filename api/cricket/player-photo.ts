export default async function handler(req: any, res: any) {
  const name = String(req.query?.name || '').trim();
  const wiki = String(req.query?.wiki || '').trim();
  if (!name) return res.status(400).json({ error: 'Player name is required' });
  const headers = { 'User-Agent': 'PitchIQ/1.0 (cricket player portrait lookup)', Accept: 'application/json' };
  const slugs = [...new Set([wiki, name.replace(/\\s+/g, '_')].filter(Boolean))];
  try {
    for (const slug of slugs) {
      const response = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(slug), { headers });
      if (!response.ok) continue;
      const page: any = await response.json();
      const pageTitle = String(page?.title || '').toLowerCase();
      const wanted = name.toLowerCase();
      if (page?.type === 'disambiguation' || (!pageTitle.includes(wanted) && !wanted.includes(pageTitle))) continue;
      const image = page?.originalimage?.source || page?.thumbnail?.source;
      if (image && /^https:\\/\\//i.test(image)) {
        res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
        return res.redirect(302, image);
      }
    }
    const search = await fetch('https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(name + ' cricketer') + '&format=json&srlimit=5', { headers });
    if (search.ok) {
      const data: any = await search.json();
      const match = (data?.query?.search || []).find((item: any) => {
        const title = String(item.title || '').toLowerCase();
        return title.includes(name.toLowerCase()) || name.toLowerCase().includes(title);
      });
      if (match?.title) {
        const summary = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(match.title.replace(/\\s+/g, '_')), { headers });
        if (summary.ok) {
          const page: any = await summary.json();
          const image = page?.originalimage?.source || page?.thumbnail?.source;
          if (image && /^https:\\/\\//i.test(image)) {
            res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
            return res.redirect(302, image);
          }
        }
      }
    }
    return res.status(404).json({ error: 'Verified player portrait not found' });
  } catch {
    return res.status(502).json({ error: 'Portrait source temporarily unavailable' });
  }
}