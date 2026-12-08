# Known issues

## Open

_None._

## Fixed

### Social media links save as "Instagram" with no price (8 Dec 2026)
**Seen:** pasting an Instagram reel link filled the name with "Instagram", no price, and it saved.
**Why:** Instagram shows a login wall to our reader. The page title is just "Instagram", so `extract()` in
`supabase/functions/_shared/parse.ts` takes the site name as the product name. Facebook, X, YouTube, TikTok and
Pinterest pins behave the same way.
**Fixed (8 Dec 2026):**
- Reader: a list of non-shop hosts returns a new reason `not-a-shop` instead of reading the page; a title that is
  only the site's own name (or a login page) counts as no title.
- Add form: on `not-a-shop`, say "That's a post, not a shop page. Paste the product's shop link, or type its name."
  Leave the name blank; the person can still type one and save (wishes without a shop link stay allowed).
- The Worker answers social links itself, so `parse-url` is never asked for them; it picks up the change at its next deploy.
- Parser cache version bumped to 3, so earlier reads of these links aren't reused.
