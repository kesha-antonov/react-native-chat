# Search notes

What people look for around this library, and what the site does about it.

## What people type

Measured on 28.12.2026 in Google Trends: average interest over 12 months, worldwide. Numbers compare only inside one group, they are not counts of searches. 0.0 means less than Google shows, not that nobody searches.

| Group | Phrase | Interest | Related searches |
|---|---|---|---|
| 1 | react native chat | 40.4 | gifted chat react native |
| 1 | react native chat ui | 1.3 |  |
| 1 | react native gifted chat | 0.3 |  |
| 1 | stream chat react native | 0.3 |  |

"react native chat" is by far the largest phrase and it is also our name. People who type it want a working screen or a library to take, so there is a tutorial and a comparison. Gifted Chat is named where it helps to choose or to move, not in the title of the first page.

## Where each phrase is answered

| Phrase | Page |
|---|---|
| react native chat, react native chat ui | Introduction, Chat UI libraries compared |
| react native chat app, expo chat | Build a chat screen |
| react native gifted chat, gifted chat alternative | Migration, What is new vs Gifted Chat, Chat UI libraries compared |
| react native ai chat ui | Streaming AI messages |

## Rules the build checks

`website/plugins/seo.js` stops the build when a page has no title or description of its own, a title over 65 characters, a description outside 110 to 160, no line in `website/static/llms.txt`, or when that file links to a page that does not exist. `yarn typecheck:docs` checks the code samples of the guides against `src/`.

A new guide: a file in `website/docs`, a line in `website/static/llms.txt` and a link in the footer (`website/docusaurus.config.*`). It starts with the answer, has an "Updated" line with the date, and may end with a "Questions" section, which becomes structured data.

The comparison names versions, dates and downloads of other libraries. When one row is changed, check all of them and move the date at the top. Stream sponsors the repository, and the page has to say so.
