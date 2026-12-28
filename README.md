# CurlyKeys

Typing practice for people who write code. Spin the wheel, pick Typing, Code or Maths, and practise the keys that normal typing tests skip.

![CurlyKeys home page](docs/screenshot.png)

- Real lines of JavaScript, TypeScript, Python, Java, SQL, HTML/CSS, C++ and shell commands
- Symbol drills that bring back the keys you miss
- Quick maths for coders: binary, hex, modulo, bitwise, rem to px
- Works without an account. An optional sign-in keeps progress on every device

## Run it

You need Node 22 or newer.

```sh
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

The easiest first change is adding a snippet to a language you use. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to do that, add a new language, or add a maths topic.

## Deploy

Any static host works. Use `npm run build` as the build command and `dist` as the output folder. `wrangler.jsonc` has the settings for Cloudflare Workers, where `npx wrangler deploy` uploads `dist/`. Set your own domain in `site.config.json` first, since links, the sitemap and share previews use it.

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
