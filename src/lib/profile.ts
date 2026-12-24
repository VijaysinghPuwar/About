/**
 * Who this site is about, in one place.
 *
 * The role and the summary were typed out separately in the terminal, the page
 * titles, the home page and the résumé, so when LinkedIn changed the site went
 * on saying the old thing in some of them. They follow the LinkedIn headline
 * and the first line of its About section; change LinkedIn first, then this.
 *
 * `index.html`, `scripts/resume/resume.html` and `scripts/og/og.html` are not
 * bundled and carry their own copies. `scripts/verify/content-test.mjs` fails
 * if any of them disagrees with this file.
 */
export const NAME = 'Vijaysingh Puwar';
export const ROLE = 'Systems & Security Engineer';
export const CITY = 'New York, NY';

export const SUMMARY =
  'I work on Windows and Linux servers, Active Directory, AWS, Azure and Cisco networks, and I write software in Python, C#, Go and Rust.';

/** What search results and link previews show for the home page. */
export const META_DESCRIPTION =
  'Systems and security engineer in New York. Windows and Linux servers, Active Directory, AWS, Azure and Cisco networks, and software in Python, C#, Go and Rust.';

export const SITE_URL = 'https://vijaysinghpuwar.com';

/** How to make contact. There is no email address on this site, signed in or not. */
export const LINKEDIN_URL = 'https://www.linkedin.com/in/vijaysinghpuwar';
export const GITHUB_URL = 'https://github.com/VijaysinghPuwar';
