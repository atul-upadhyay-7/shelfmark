/* Shelfmark classify: rule-based topic folders for new bookmarks. Pure, testable. */
(function (root, factory) {
  const out = factory();
  root.Shelfmark = Object.assign(root.Shelfmark || {}, { classify: out });
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DEFAULT_RULES = [
    { folder: 'Dev & Code', domains: ['github.com', 'gitlab.com', 'stackoverflow.com', 'stackexchange.com', 'npmjs.com', 'developer.mozilla.org', 'dev.to', 'leetcode.com', 'codepen.io', 'codesandbox.io', 'vercel.app', 'netlify.app', 'readthedocs.io', 'replit.com', 'css-tricks.com'], keywords: ['api reference', 'documentation', 'sdk docs'] },
    { folder: 'AI & Tools', domains: ['chatgpt.com', 'claude.ai', 'gemini.google.com', 'huggingface.co', 'openai.com', 'perplexity.ai', 'anthropic.com', 'ollama.com'], keywords: [] },
    { folder: 'Videos', domains: ['youtube.com', 'youtu.be', 'netflix.com', 'twitch.tv', 'vimeo.com', 'hotstar.com', 'primevideo.com', 'discord.com'], keywords: [] },
    { folder: 'Social', domains: ['twitter.com', 'x.com', 'instagram.com', 'linkedin.com', 'facebook.com', 'reddit.com', 'threads.net', 'mastodon.social'], keywords: [] },
    { folder: 'News & Reading', domains: ['medium.com', 'substack.com', 'nytimes.com', 'theguardian.com', 'bbc.com', 'bbc.co.uk', 'techcrunch.com', 'theverge.com', 'wired.com', 'arxiv.org', 'wikipedia.org', 'news.ycombinator.com'], keywords: ['essay', 'opinion'] },
    { folder: 'Shopping', domains: ['amazon.com', 'amazon.in', 'flipkart.com', 'myntra.com', 'ebay.com', 'etsy.com', 'ajio.com', 'aliexpress.com'], keywords: [] },
    { folder: 'Docs & Work', domains: ['docs.google.com', 'drive.google.com', 'sheets.google.com', 'slides.google.com', 'notion.so', 'figma.com', 'linear.app', 'calendar.google.com', 'meet.google.com', 'canva.com'], keywords: [] },
    { folder: 'Money', domains: ['paypal.com', 'stripe.com', 'razorpay.com', 'paytm.com', 'zerodha.com', 'groww.in', 'coinbase.com'], keywords: ['invoice', 'receipt', 'payment'] },
    { folder: 'Travel & Food', domains: ['booking.com', 'airbnb.com', 'zomato.com', 'swiggy.com', 'makemytrip.com', 'goibibo.com', 'uber.com', 'irctc.co.in', 'maps.google.com'], keywords: ['flight', 'hotel', 'train ticket'] }
  ];

  function hostOf(url) {
    try { return new URL(url).hostname.toLowerCase(); } catch (e) { return ''; }
  }

  function domainMatches(host, pattern) {
    pattern = pattern.toLowerCase();
    return host === pattern || host.endsWith('.' + pattern);
  }

  // Returns the folder name for a bookmark, or null when no rule matches.
  // Domain rules win over keyword rules; earlier rules win ties.
  function classify(url, title, rules) {
    rules = rules && rules.length ? rules : DEFAULT_RULES;
    const host = hostOf(url);
    const t = (title || '').toLowerCase();
    let keywordHit = null;
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      const domains = r.domains || [];
      for (let d = 0; d < domains.length; d++) {
        if (host && domainMatches(host, domains[d])) return r.folder;
      }
      if (!keywordHit) {
        const kws = r.keywords || [];
        for (let k = 0; k < kws.length; k++) {
          if (kws[k] && t.indexOf(kws[k].toLowerCase()) !== -1) { keywordHit = r.folder; break; }
        }
      }
    }
    return keywordHit;
  }

  return { DEFAULT_RULES: DEFAULT_RULES, classify: classify, hostOf: hostOf };
});
