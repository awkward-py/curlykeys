# Contributing

Thanks for helping. Small pull requests are welcome, including your first one.

1. Fork the repo and create a branch.
2. Run `npm install`, then `npm run dev`.
3. Make your change.
4. Run `npm run check`.
5. Open a pull request and say what changed.

For a bigger change, open an issue first so nobody does the work twice.

## Add a snippet

Open the language file in `content/snippets/` and add your code. Three hyphens on their own line separate snippets.

```
print(f"{name}: {score:.2f}")
---
squares = [x ** 2 for x in range(10) if x % 2]
```

Good snippets:

- are correct code that people really write
- use symbols, not only words
- have at most 160 characters
- use spaces for indents and only characters on a US keyboard

Write your own lines. Do not copy them from a project with a different licence.

## Add a quote

Add it to the end of `content/quotes.json`:

```json
{
  "id": "hamming-insight",
  "text": "The purpose of computing is insight, not numbers.",
  "author": "Richard Hamming",
  "source": "Numerical Methods for Scientists and Engineers, 1962, preface"
}
```

- `id` is the author's last name and a few words. Never change it later, since browsers use it to avoid repeats.
- `text` has 4 to 25 words, exactly as in the source. Use only characters on a US keyboard, so `'` and `-` instead of curly quotes and long dashes.
- `source` says where a reviewer can check it: the work, the year and a page or link. A quote website is not enough. The source never appears on the site.
- About half of the quotes come from programmers and computer scientists. The rest come from scientists, founders, leaders and old books.
- No song lyrics, politics, religion, insults or unknown authors.

## Add a code word

Add it to a group in `content/code-words.json`. Use real coding terms with the capitals they have in code, such as `useState`. Two words that belong together, such as `try catch`, go in `pairs`. Each entry may appear only once in the whole file.

## Add a language

1. Create `content/snippets/rust.txt` with at least five snippets.
2. Create `content/topics/rust.json` with the same file name. Copy `python.json` and change the text.
3. Set `order` to the next free number in that section.
4. Pick an `icon` from `src/icons/`. To use another one, add its bold SVG from [Phosphor](https://phosphoricons.com).

Each topic has two pictures in `public/assets/keycaps/`: `rust.webp`, a single key, and `scene-rust.webp`, the keyboard on the result card. Without them it uses the ones for symbols. Mention it in your pull request and we will make them.

The wheel, the topic list, the page, the sitemap and the symbol table pick it up from there.

The `page` part is what search visitors read. Leave it out if you only want the topic on the wheel. Keep the title under 60 characters and the description between 110 and 160. The tests check this. `intro` and `tips` may contain HTML, so write `&lt;` for `<`.

The wheel has nine colours. If a section needs more topics than that, add to `COLOURS` in `src/js/wheel.js`.

## Add a maths topic

1. Add a function to `src/js/maths.js`. The comment there explains what to return.
2. Create `content/topics/<id>.json` with `"section": "maths"` and the same id.
3. If the topic has a page, add a reference table in `scripts/reference.js`.

## Add a filter

Filters such as punctuation, code length and maths level are listed in `FILTERS` in `src/js/options.js`. Add yours there under a topic or section id, then use its value in `src/js/prompts.js`.

## Change the app

| File                   | Job                                             |
| ---------------------- | ----------------------------------------------- |
| `src/js/home.js`       | Connects the parts of the home page             |
| `src/js/topic.js`      | Starts the game on a topic page                 |
| `src/js/game.js`       | Timer, typing, answers and results              |
| `src/js/chart.js`      | The chart after a run                           |
| `src/js/share.js`      | Share box and links with a result to beat       |
| `src/js/share-card.js` | Draws the image people share                    |
| `src/js/options.js`    | The bar above the text: time, amount, filters   |
| `src/js/quotes.js`     | Chooses a quote that was not shown this week    |
| `src/js/local.js`      | What the browser remembers without an account   |
| `src/js/prompts.js`    | Chooses what comes next, weak keys first        |
| `src/js/store.js`      | Saved progress, accuracy and streaks            |
| `src/js/cloud.js`      | Sign-in and saving to the account               |
| `src/js/merge.js`      | Joins progress from two devices                 |
| `src/js/wheel.js`      | The spinner                                     |
| `src/js/account.js`    | The `/dashboard/` page                          |
| `src/js/dashboard.js`  | Stats, topic list and recent runs               |
| `src/js/coach.js`      | Coach messages and commands such as `python 30` |
| `src/js/keyboard.js`   | US layout and finger guide                      |

Please keep it free of frameworks and runtime packages. Test your change with the keyboard and at phone width.

## Your name on the site

The home page lists everyone GitHub counts as a contributor. The list is read on each build, so your name shows up after your pull request is merged and the site is deployed again. The dashed pills are languages we would like. They come from `wanted` in `content/contributors.json`. Remove a language from that list when you add it.

## Be kind

Assume good intent, comment on the code and not the person, and help newcomers. Maintainers may remove comments that insult or harass anyone.
