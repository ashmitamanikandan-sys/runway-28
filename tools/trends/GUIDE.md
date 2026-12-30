# Weekly trends: how each issue is made

Reader: a student who builds software and is new to business. She reads it in one hour, once a week, and digs further herself. Never mention anything personal about her in it.

## Every Friday
1. Read the last four files in `weeks/`, so nothing is repeated unless something changed.
2. Research at most 20 web calls. Look widely: Y Combinator's current requests and other investors' and accelerators' calls, new laws and rules (India first, then the world), big releases, industry reports, buyers' reviews of existing tools, job posts and forums where businesses complain.
3. Choose 3 to 5 asks and 2 or 3 markets. Any industry is fine, including ones she has no experience in, such as hospitals and insurance. Leave out robotics and space.
4. A market earns its page only if a business would pay, the need is happening now, and there is a visible weakness in what exists. If strong products already serve it well and no weakness shows, leave it out or mark it `watch`. Competition alone is not a reason to skip it.
5. Write `weeks/YYYY-MM-DD.json` (that Friday), run `python3 build.py ../../site/trends`, open the PDF and check it, then commit both folders to main.

## Rules for the words
- Simple, clean English. Short sentences. No hype, no jargon left unexplained, no dashes between clauses.
- A term she may not know goes in `terms` with one line. No longer explanations.
- Every claim comes from a page opened that week, in your own words, and is linked. Never invent a complaint, a number or a competitor. If you can't find a complaint, leave `gripe` out.
- Loopholes are "possible". Say what is missing. Don't hunt for the product that fixes it, that is her part.
- `crowd`: 1 hardly anyone, 2 a few, 3 busy, 4 crowded, 5 packed. `verdict`: dig, angle or watch.

## File shape
{"id":"2027-01-08","from":"2027-01-02","to":"2027-01-08","line":"one sentence on what mattered most",
 "asks":[{"title":"","by":"Y Combinator (leave out if nobody in particular)","what":"2 or 3 sentences","src":[{"t":"page title","u":"https://..."}]}],
 "markets":[{"key":"short-fixed-name","name":"","need":"","who":"which businesses need it","pays":"who pays, and how","why_now":"","crowd":3,"crowd_note":"","players":[{"n":"","does":"","gripe":""}],"gap":"","angle":"","verdict":"angle","src":[{"t":"","u":"https://..."}]}],
 "terms":{"MCP":"one line"}}
Use the same `key` when a market comes back, so the 2-week and monthly issues show it once.
If she skips weeks, keep going. The build makes the 2-week and monthly PDFs, and the app picks the right one.
