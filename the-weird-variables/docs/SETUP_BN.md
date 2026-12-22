# সেটআপ গাইড

প্রতিটা ধাপ একবারই করতে হবে। **কখনো কাউকে, কোনো script-কেও, Google password দেবেন না।** এই system password চায় না।

## ধাপ ১: Computer-এ install

Python 3.11+, Node.js 20+ আর FFmpeg লাগবে। Windows হলে আগে WSL (Ubuntu) install করুন। তারপর:

```bash
./setup.sh
source .venv/bin/activate
```

## ধাপ ২: YouTube channel আর API key

1. [youtube.com](https://www.youtube.com) এ গিয়ে channel বানান: নাম **The Weird Variables**, handle **@theweirdvariables**। ২২ ডিসেম্বর ২০২৬-এ দেখা গেছে এই handle-এ একটা channel আছে (খোলা হয়েছে ১৭ ডিসেম্বর)। সেটা আপনার হলে নতুন করে বানাতে হবে না। আপনার না হলে অন্য handle নিন, যেমন `@weirdvariables`।
2. [Google Cloud Console](https://console.cloud.google.com) এ নতুন project বানান, নাম `weird-variables`। Card লাগবে না।
3. **APIs & Services → Library** থেকে দুটো চালু করুন: **YouTube Data API v3** এবং **YouTube Analytics API**।
4. **Credentials → Create credentials → API key**। Key-টা `.env` file-এ বসান (`.env.example` copy করে বানাবেন):
   ```
   YOUTUBE_API_KEY=আপনার-key
   ```
5. এবার আসল competitor data আনুন:
   ```bash
   python -m twv check-handle
   python -m twv research
   python -m twv evidence
   ```

## ধাপ ৩: Upload-এর অনুমতি (OAuth)

1. Google Cloud-এ **OAuth consent screen** খুলুন: User type **External**, app নাম `Weird Variables Uploader`, email আপনার নিজের।
2. App-এর status **In production** করুন। **Testing**-এ রাখলে ৭ দিন পর পর আবার sign in করতে হয়।
3. **Credentials → Create credentials → OAuth client ID → Desktop app**। JSON download করে রাখুন এখানে: `secrets/client_secret.json`
4. চালান:
   ```bash
   python -m twv auth
   ```
   Browser খুলবে। Channel-এর account বাছুন। "Google hasn't verified this app" দেখালে **Advanced → Go to Weird Variables Uploader** চাপুন, কারণ app-টা আপনার নিজের।

`secrets/` folder কখনো GitHub-এ যায় না। কাউকে পাঠাবেন না।

## ধাপ ৩.৫: দুটো source নিজে দেখে নিন

`videos/001-rain-without-drag/sources.json`-এ Southampton-এর দুটো link (`soton-blades`, `soton-form`) automated reader আটকায়। Browser-এ খুলে `supports` লাইনের কথাটা মিলিয়ে নিন, তারপর `access` বদলে `opened` লিখে আবার `qc` চালান। এটা না করলে system video public করতে দেবে না।

## ধাপ ৪: প্রথম test upload (unlisted)

```bash
python -m twv build  001-rain-without-drag
python -m twv qc     001-rain-without-drag
python -m twv upload 001-rain-without-drag
```

Link পাবেন। শুধু link যার কাছে আছে সে দেখতে পাবে।

## ধাপ ৫: Public publishing চালু করা

Video দেখে পছন্দ হলে:

1. `python -m twv approve 001-rain-without-drag`
2. `config/config.yaml` খুলে `authorized: false` কে `authorized: true` করুন।
3. `python -m twv schedule 001-rain-without-drag`

প্রতিটা video-তে আলাদা approve না চাইলে `require_approval_per_video: false` করুন। প্রথম কয়েকটা video-তে `true` রাখাই ভালো।

## ধাপ ৬: নিজে নিজে চালানো

`python -m twv daemon` চালালে system নিজে কাজ করে। **Laptop বন্ধ থাকলে কাজও বন্ধ।** সবসময় চালু রাখতে VPS বা পুরোনো PC লাগবে, নিয়ম README-তে আছে।

নতুন script আর animation নিজে নিজে লেখাতে চাইলে `config.yaml`-এ `creative.provider: claude_cli` করুন। এতে আপনার Claude plan-এর usage খরচ হবে।

## YouTube Studio-তে হাতে করতে হবে

API দিয়ে সুবিধাজনকভাবে হয় না এমন কাজ:

- Profile picture (`branding/avatar.png`), banner (`branding/banner.png`), watermark (`branding/watermark.png`)
- Description আর keywords: `docs/CHANNEL_KIT.md` থেকে copy করুন
- **Phone verification** (Settings → Channel → Feature eligibility): custom thumbnail-এর জন্য লাগে
- Pinned comment: প্রতিটা video-র `metadata.json`-এ লেখা আছে
- Impressions আর CTR API-তে নেই: Analytics → Advanced mode → Export CSV, তারপর `python -m twv import-studio "Table data.csv"`
