export default async function handler(req, res) {
  const { q, placeId } = req.query;

  try {
    // 1. Place ID / URL からの取得
    if (placeId) {
      const uniRes = await fetch(`https://apis.roblox.com/universes/v1/places/${encodeURIComponent(placeId)}/universe`);
      if (!uniRes.ok) return res.status(404).json({ error: "Place not found" });
      const uniData = await uniRes.json();
      if (!uniData.universeId) return res.status(404).json({ error: "Universe not found" });

      const gameRes = await fetch(`https://games.roblox.com/v1/games?universeIds=${uniData.universeId}`, {
        headers: { "Accept-Language": "en-US,en;q=0.9" }
      });
      const gameData = await gameRes.json();
      return res.status(200).json({ games: gameData.data || [] });
    }

    // 2. 日本語・キーワード検索からの英語タイトル取得
    if (q) {
      const sessionId = "s9-" + Date.now();
      const searchUrl = `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(q)}&pageType=all&sessionId=${sessionId}`;
      const searchRes = await fetch(searchUrl, {
        headers: { "Accept-Language": "ja-JP,ja;q=0.9,en-US;q=0.8" }
      });
      const searchData = await searchRes.json();

      const universeIds = [];
      const jpMap = {};

      if (searchData && Array.isArray(searchData.searchResults)) {
        for (const group of searchData.searchResults) {
          if (Array.isArray(group.contents)) {
            for (const item of group.contents) {
              if (item.universeId && !jpMap[item.universeId]) {
                universeIds.push(item.universeId);
                jpMap[item.universeId] = item.name || q;
              }
            }
          }
        }
      }

      const topIds = universeIds.slice(0, 10);
      if (topIds.length === 0) {
        return res.status(200).json({ games: [], jpMap: {} });
      }

      // 英語ロケール指定で本物の英語名を取得
      const detailRes = await fetch(`https://games.roblox.com/v1/games?universeIds=${topIds.join(",")}`, {
        headers: { "Accept-Language": "en-US,en;q=0.9" }
      });
      const detailData = await detailRes.json();

      return res.status(200).json({
        games: detailData.data || [],
        jpMap
      });
    }

    return res.status(400).json({ error: "Missing query" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
