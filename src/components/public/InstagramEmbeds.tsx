import {Instagram} from 'lucide-react';
import {VERIFIED_BUSINESS} from '@/lib/constants';

function toEmbedUrl(postUrl: string): string | null {
  try {
    const url = new URL(postUrl);
    const host = url.hostname.toLowerCase();
    if (host !== 'instagram.com' && host !== 'www.instagram.com') return null;
    const path = url.pathname.replace(/\/+$/, '');
    if (!/^\/(p|reel|tv)\/[A-Za-z0-9_-]+$/.test(path)) return null;
    return `https://www.instagram.com${path}/embed/`;
  } catch {
    return null;
  }
}

/**
 * Official public Instagram embeds only. We never download, scrape or re-host
 * Instagram media. Posts are managed by the owner in Website content.
 */
export function InstagramEmbeds({
  posts,
  instagramUrl,
  handle,
}: {
  posts: string[];
  instagramUrl?: string;
  handle?: string;
}) {
  const valid = posts.map(toEmbedUrl).filter((u): u is string => Boolean(u));
  const profile = instagramUrl || VERIFIED_BUSINESS.instagramUrl;
  const account = handle || VERIFIED_BUSINESS.instagramHandle;

  if (!valid.length) {
    return (
      <div className="insta-card">
        <div className="insta-fallback">
          <div>
            <Instagram size={26} color="#E5A15B" />
            <strong style={{display: 'block', marginTop: 14}}>Follow the café on Instagram</strong>
            <p style={{color: '#c7beb2', fontSize: 14, marginTop: 8}}>
              Daily specials, new brews and moments from {account}.
            </p>
          </div>
          <a href={profile} target="_blank" rel="noopener noreferrer" className="text-link" style={{color: '#E5A15B'}}>
            {account} ↗
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="insta-grid">
      {valid.slice(0, 3).map((src) => (
        <div className="insta-card" key={src}>
          <iframe
            src={src}
            title={`Official Instagram post from ${account}`}
            loading="lazy"
            allow="encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ))}
    </div>
  );
}
