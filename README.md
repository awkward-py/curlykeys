# CurlyKeys

**Type code as fast as you think it.**
Typing practice for coders: symbols, code and quick maths.

[**Play at curlykeys.com**](https://curlykeys.com) · [Add a snippet](CONTRIBUTING.md#add-a-snippet) · [Report a problem](https://github.com/awkward-py/curlykeys/issues)

[![CurlyKeys. Type code as fast as you think it.](docs/banner.png)](https://curlykeys.com)

Normal typing tests teach you words. Code is brackets, arrows, colons and pipes. CurlyKeys gives you those keys, then shows which ones slow you down.

## What you can practise

| Section | Topics                                                                      |
| ------- | --------------------------------------------------------------------------- |
| Typing  | Coding words, sentences, symbols, numbers                                   |
| Code    | JavaScript, TypeScript, Python, Java, SQL, HTML and CSS, C++, terminal      |
| Maths   | Binary, hex, powers of two, modulo, bitwise, array index, rem to px, output |

- **Press a key and go.** No sign-up and no click needed.
- **See your weak keys.** After each run the keyboard shows good keys in green and weak ones in red, and one button drills only those.
- **Challenge a friend.** Share a link with the same topic and your score to beat.
- **Dark and light themes.**
- **Optional sign-in** for levels, streaks, personal bests and your rank. Without an account your scores are not saved.

## Run it

You need Node 22 or newer.

```sh
git clone https://github.com/awkward-py/curlykeys.git
cd curlykeys
npm install
npm run dev
```

Open http://localhost:3000. Pages rebuild when you save a file, then refresh the browser.

| Command          | What it does                               |
| ---------------- | ------------------------------------------ |
| `npm run dev`    | Build, serve and watch for changes         |
| `npm run build`  | Write the finished site to `dist/`         |
| `npm test`       | Check the content and the maths            |
| `npm run format` | Format the code                            |
| `npm run check`  | Everything CI runs. Use it before you push |

## Where things are

```
content/          Snippets, words and page text. Most changes go here
  snippets/       One text file per language
  topics/         One JSON file per topic
src/js/           Plain browser modules, no framework
src/css/          Styles, joined in the order set in scripts/build.js
src/templates/    HTML with {{placeholders}}
scripts/          Build and dev server
tests/            Node test runner, no extra packages
```

The site is static HTML with a little JavaScript. Three packages: esbuild joins the scripts, Prettier formats the code and supabase-js handles sign-in.

## Contribute

Pull requests are welcome, including your first one. The easiest first change is adding a snippet to a language you use. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to do that, add a new language, or add a maths topic.

## Deploy

Any static host works. Use `npm run build` as the build command and `dist` as the output folder. `wrangler.jsonc` has the settings for Cloudflare Workers, where `npx wrangler deploy` uploads `dist/`. Set your own domain as `url` in `site.config.json` first, since links, the sitemap and share previews use it. `oldHost` is an earlier address that should forward to it.

## Sign-in

Sign-in uses [Supabase](https://supabase.com). The site works without it: remove `supabase` from `site.config.json` and the dashboard is open to everyone, with progress kept in the browser. When a provider is on, the dashboard asks people to sign in. Practice never does, but it saves nothing without an account.

To use your own project:

1. Run the SQL in `supabase/migrations/`.
2. Put your project URL and publishable key in `site.config.json`. The publishable key is meant to be public, since row level security protects the data. Never add a secret key.
3. In Supabase, turn on GitHub or Google under Authentication, then add your site under URL Configuration. A button shows up for each provider that is on.

Please do not test against the live project. Use your own.

## Heading font

The live site can use Tomato Grotesk, a paid font. If you own a web licence, save the file as `licensed-fonts/tomato-grotesk-medium.woff2` and build again. Git ignores that folder. Without it the headings use Schibsted Grotesk.

## Licence

Code is [MIT](LICENSE). Icons are from [Phosphor](https://phosphoricons.com) (MIT). Fonts are Schibsted Grotesk, Bricolage Grotesque and JetBrains Mono (SIL Open Font License). Their licence files sit next to them.
