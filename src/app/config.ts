// App-wide constants. To rename the app, change APP_NAME here and the <title> in index.html.
export const APP_NAME = 'Scrub In';
export const APP_SHORT_NAME = 'Scrub In';
export const APP_DESCRIPTION = 'PA General Surgery rotation: daily curriculum, PANCE-style questions and mock orals.';
export const THEME_COLOR = '#0f6e6e';

// Reviewer Mode (Phase 8). Unlocked with ?reviewer=1 plus this PIN. Not a security control:
// it only hides reviewer tools from students. Change before sharing the link.
export const REVIEWER_PIN = '0000';
export const REVIEWER_NAME = ''; // still open (CLAUDE.md §12.4)
export const REVIEWER_INITIALS = '';

// Where students' progress emails go. Leave '' to have each student type it in More → Settings.
// Anything here is public: it ships in the app and sits in the public GitHub repo.
export const PRECEPTOR_EMAIL = 'steven.hammersmith1@gmail.com';

export const UPTODATE_SEARCH = 'https://www.uptodate.com/contents/search?search=';
export const uptodateLink = (query: string) => UPTODATE_SEARCH + encodeURIComponent(query);
