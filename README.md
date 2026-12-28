<img src="assets/icon.svg" width="64" height="64" alt="">

# Dring

**Practise spoken English by calling someone.** Pick a character, talk for a few minutes, hang up. You get your level, your own sentences put better, and short lessons made from your mistakes.

![The home page: Rachel, a hiring manager, is ready to be called. Next to her, the ten characters and what they talk about](assets/home.webp)

It runs on your machine and on your ChatGPT plan, through [Codex](https://github.com/openai/codex). No API key. The interface, the reports and the lessons are in English or in French. Calls are always in English.

## Run it

You need Node 24, [pnpm](https://pnpm.io), and Codex signed in to a ChatGPT account (`codex login`).

```sh
pnpm install
pnpm dev
```

Then open http://localhost:3220. Without any other setting, the app opens directly, for a single person.

## How it works

1. **First call.** Five minutes with Alex, whose questions get harder as long as you follow. Your starting level comes out of it. You can also set it yourself.
2. **Calls.** Ten characters, each with a situation, and Robin for a subject of your own. They speak at your level, worked out again from your last three calls, or at the one you choose. During a call you can ask for help, slow them down or mute your microphone.
3. **Report.** Codex goes through your answers one by one, corrects them and files each mistake under one of 60 points of English. It also picks out where you got the same points right. A second reading drops or repairs the doubtful corrections. The app itself drops any sentence you did not say, counts right and wrong, computes the score and picks the one thing to work on. The words of the report are written last, from what was confirmed.
4. **Weak points.** A single mistake may be a slip: its sentence just goes to review. When it comes back, it becomes a weak point, with its own page: how often it came out right in each call, what you said, and the lessons.
5. **Lessons.** Each weak point gets one, which starts from your own sentences. Ten questions, some of them out loud. The next lesson goes back to what you missed. From 80% of right answers, you can try the point in a call. It only counts as mastered once you got it right while speaking, at least three times and on different days. New mistakes bring it back.
6. **Review.** Your corrected sentences come back after a day, three days, a week and three weeks. Two minutes, out loud. A phrase used in a call counts as known.
7. **Progress.** Your level, averaged over your last three calls, and what to work on now. What has changed since your first calls: mistakes per 100 words, length of your answers, time before you answer, speed. What you used to say next to what you say now. And the points that make up the next level: used correctly, to work on, or not heard yet.

![On a phone: choosing who to call, a report, the progress and a lesson](assets/phone.webp)

![A report: the level, the one thing to remember, then each sentence as it was said and as it could be, with only the words that change marked](assets/report.webp)

The score follows the same scale for every call, whatever the level of the character: A2 from 25 points, B1 from 45, B2 from 65, C1 from 85, C2 from 95. It takes at least 40 words from you. It comes from the text alone: your accent is not judged, and your speed is shown apart. In a lesson, you judge yourself what you say out loud: nobody listens before the call.

The home page shows roughly how many calls your ChatGPT plan still allows, and when it refills. If the line drops, the page calls back by itself and the character picks up where you were. If a real phone call takes the microphone, Dring pauses.

Between two calls:

- **Call of the day.** The home page picks one person and one of your weak points, for five minutes. In the settings, a reminder can reach your phone at the hour you choose, unless you already called that day. On an iPhone, the app must first be on the home screen.
- **Memory.** Each character remembers what you told them and asks for news. Every report shows what will be remembered, and you can remove any of it.
- **Same scene again.** After a report, two more minutes of the same conversation to place your corrected sentences, ticked as you say them.
- **Listening.** Any character can tell you a story instead, in three parts, with a question after each. The report shows what you understood.
- **A real conversation coming up.** Paste a job offer, an email or a few notes: you get the phrases and the likely questions, then you rehearse with someone who knows the facts. What you pasted is erased once it has been read.
- **Your week.** Minutes spoken day by day, sentences remembered, what is sorted out and what keeps coming back.
- **Your own scenes.** Describe your Monday meeting to Robin once, give it a name, and replay it whenever you want.

## Several people, with Google

1. In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create an OAuth client of type "Web application" with the redirect URI `http://localhost:3220/api/auth/callback/google`.
2. Until the app is "published" at Google, add each person under [Audience](https://console.cloud.google.com/auth/audience), "Test users". Publishing requires a home page and a privacy policy online.
3. Copy `.env.example` to `.env.local`, then fill in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. Restart the app.

Each account has its own calls, lessons and level. The first person who signs in takes over what was done before. `ALLOWED_EMAILS` limits who can enter, because everyone uses the ChatGPT plan of the machine. For an address online (`BASE_URL`), that list is required, unless a login already protects the address (`BEHIND_LOGIN=1`).

The app only asks Google for your name and your address, and keeps no token.

## Put it online

[`deploy/`](deploy) holds what publishes Dring on a k3s cluster, with Traefik and cert-manager. There, Traefik asks for a password before anyone reaches the app, so Dring runs for a single person, without Google.

```sh
deploy/deploy.sh          # builds the last commit on the server and puts it online
deploy/connect-codex.sh   # once: signs the Codex of the server in to ChatGPT
```

From a phone, the address can be installed like an app: _Install app_ in the menu of Chrome, or _Share > Add to Home Screen_ in Safari. Only its name and its icons are served without the password.

Never open that address to everyone: each visitor would spend your ChatGPT plan. The calls are in the `dring-data` volume.

## Data and limits

Everything is saved in `data/dring.db`, on your machine. Your voice, the transcripts and your free answers are sent to OpenAI. A reminder, if you turn it on, goes through the notification service of your browser (Google, Apple, Mozilla or Microsoft), encrypted.

Voice goes through an experimental interface of Codex (`thread/realtime/*`, version `v3`), tested with codex-cli 0.179.0. An update of Codex can break it: the code is in [`lib/codex.ts`](lib/codex.ts) and [`lib/talks.ts`](lib/talks.ts). That interface does not let you choose a voice, so all the characters share one.

Reports and lessons are written by `gpt-6.1-terra`, set in [`lib/codex.ts`](lib/codex.ts). Measured in December 2026 on a ChatGPT Plus plan, a 10-minute call and its report use about 5% of the 5-hour limit, nearly all of it for the voice.

[Contributing](CONTRIBUTING.md) · [Releases](https://github.com/harkham/dring/releases) · [MIT license](LICENSE)
