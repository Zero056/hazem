<p align="center">
  <img src="./public/logo-wordmark-dark.png" alt="ZeroZoom" height="64" />
</p>

# Hazem Sharaf — an interactive, talking portfolio

**Live site:** https://zero056.github.io/hazem/ · **Arabic version:** https://zero056.github.io/hazem/?lang=ar

This is the personal portfolio of **Hazem Sharaf**, a Frappe & ERPNext developer and Python backend engineer who also builds products and tools beyond ERP, under the **ZeroZoom** brand. Instead of a page you only read, it is a site that **introduces Hazem to you**, in English or Arabic, through **Zer0**, the site's guide character: a yellow "Z" and a golden "0" locked together that talks, reacts and shows you around.

## What happens when you visit

1. **Zer0 says hi.** Zer0 waves at you and invites you to press **Start**.
2. **You choose your language:** English or العربية. The whole site switches, including the layout direction and the voice.
3. **You choose how to meet him:**
   - **Start the intro:** the character tells Hazem's story out loud while the page scrolls itself through five short chapters (*Hello → What I do → How I think → My work → Let's build*), then continues through his projects and systems.
   - **Explore on my own:** scroll freely. The character keeps you company and is there when you need it.

## What the site does

- **Talks to you.** Zer0 speaks every section using your browser's voice, with live captions and the spoken word highlighted. Its mouth follows the actual voice: it opens on loud sounds, widens on "ee" sounds, rounds on "oo" sounds, and closes between words.
- **Shows emotion.** It waves when you arrive, looks curious when you choose a language, is proud of the work, gets excited about projects, shows heart eyes at the end, jumps when lightning strikes, and falls asleep (zzz) if you leave it alone.
- **Moves with you.** It follows your cursor and flies over to whatever it is presenting, leaving an electric trail. Its eyes follow your mouse.
- **Reads anything you click.** Click any paragraph, heading or project card: lightning strikes the spot and the character reads that text aloud.
- **Lightning everywhere.** Clicking empty space calls down a lightning bolt with a real thunder crack. Buttons throw sparks.
- **Sound design.** All sounds are generated live in the browser (thunder, crackles, an electric hum, transition whooshes), with no audio files. A mute button is always visible.
- **Fully bilingual.** Complete English and Arabic content, right-to-left layout and an Arabic font (Cairo). You can switch any time from the navbar.

## What you will learn about Hazem

- **Enterprise systems** built on ERPNext: ZATCA e-invoicing for Saudi Arabia, e-invoice platform integration, Shopify and WordPress integrations, sales commissions, portfolio handover, payment reconciliation, and custom reporting.
- **Frappe apps** (all Frappe v15): Zero Touch (documents to ERPNext drafts, with OCR and review), Support Hub (customer support platform), Customer Portal (the customer side of Support Hub) and Business Radar (risk monitoring for ERPNext).
- **Mobile and web apps beyond ERP:** Ascend (personal growth system), TireHub (customer and driver apps on ERPNext), SpeakUp (speaking practice), PMP Path (exam study), CarCare (car maintenance), ClipForge (browser video editor), FreelancePilot and Freelance Log (freelance work), MyPlan (meals and shopping), Dolaby (personal stylist), Pocket Budget and Life Manager.
- **Skills:** Python, Frappe Framework, ERPNext, JavaScript, TypeScript, React, Flutter, Capacitor, MariaDB / SQL, REST APIs, Git, Linux and Bench.
- **How he works:** understand → architect → engineer → integrate → deliver.
- **How to reach him:** email, phone (Egypt and Saudi Arabia), GitHub and LinkedIn.

No customer names, company names, user counts or financial results are claimed, and every project is shown with its real status. App screenshots and demo videos use sample data.

---

## بالعربية — ماذا يفعل هذا الموقع؟

هذا هو الموقع الشخصي لـ **حازم شرف**، مطوّر Frappe و ERPNext ومهندس Python للأنظمة الخلفية، ويبني أيضًا منتجات وأدوات تتجاوز أنظمة ERP تحت علامة **ZeroZoom**. الموقع لا يكتفي بعرض المعلومات، بل **يعرّفك على حازم بنفسه** من خلال **زيرو**، مرشد الموقع: حرف Z أصفر ورقم 0 ذهبي متشابكان، يتكلّم ويتفاعل معك.

- **زيرو يرحّب بك** وتطلب منك الضغط على «ابدأ».
- **تختار اللغة:** العربية أو الإنجليزية، فيتحوّل الموقع بالكامل بما فيه اتجاه الصفحة والصوت.
- **تختار طريقة التعرّف:** «ابدأ التعريف» لتحكي لك الشخصية القصة بالصوت مع تمرير تلقائي، أو «تصفّح بنفسك» لتتنقّل بحرية.
- **اضغط على أي نص** وسيضرب البرق مكانه وتقرؤه لك الشخصية بصوت مسموع.
- **اضغط على مكان فارغ** لتستدعي صاعقة مع صوت رعد حقيقي.
- **الشخصية لها مشاعر:** تلوّح، تتعجّب، تفخر بالأعمال، تتحمّس للمشاريع، وتنام إن تركتها.

---

## Brand

Logos live in `public/`: `logo-icon.png` (app icon, also the favicon source), `logo-wordmark-dark.png` (for light backgrounds) and `logo-wordmark-light.png` (for dark backgrounds, used in the footer).

## For developers

### Run it

```bash
npm install
npm run dev      # http://localhost:5173/hazem/
npm run build    # production build in dist/
```

Built with React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, GSAP and Lenis. Speech uses the browser's Web Speech API, and sound uses the Web Audio API.

### Edit the content

All text lives in two files. Components never hard-code copy:

| File | Contents |
| --- | --- |
| `src/data/content.en.ts` | English: profile, systems, projects, skills, intro story, voice tour, interface text |
| `src/data/content.ar.ts` | Arabic: the same structure, one-to-one |

To add a project, follow the template above `products` in `content.en.ts`, add the same entry in `content.ar.ts`, and put its screenshot in `public/projects/`. A demo recording is optional: put an MP4 in `public/projects/video/` and set `video`; the card then shows a **Watch demo** button.

What the character says is built from this content. Edit a description and the voice says the new version.

- **Intro chapters:** `introStory`
- **Guided tour after the intro:** `voiceTour.segments`
- **Start screen and buttons:** `ui.gate`, `ui.buddy`, and the rest of `ui`

### The lightning portrait

The welcome screen and the first section show Hazem's portrait, drawn as a figure in lightning lines that gather from a cloud and turn toward the pointer. Strands under the pointer fly apart, and a click brings down a bolt with thunder. The lines are traced over a photo by `scripts/make_portrait.py` (the steps are at the top of the file), which writes `public/portrait.bin`. It holds only the strands; the photo is not in this repository.

- **New photo:** run the script again and adjust `CROP`, `FACE`, `DETAILS` and `GUIDES` to the new picture.
- **Colours and movement:** `src/lib/portrait.ts`

### Use your own voice

Browser voices differ (Microsoft Edge has the most natural English and Arabic voices). To use real recordings instead, put one file per tour line in `public/voice/` and set `audio: 'voice/01-projects.mp3'` on that segment. The character will lip-sync to your recording.

### Where things are

```
src/
  components/
    Loader/      Start screen: greeting → language → intro or explore
    Voice/       The lightning character (LightningFigure), its movement (LightningBuddy) and voice (LightningNarrator)
    Story/       The pinned, scroll-driven intro chapters
    Electric/    Click-to-strike lightning and click-to-listen
    Hero/ About/ Skills/ Enterprise/ Frappe/ Projects/ Process/ Contact/ …
  data/          content.en.ts, content.ar.ts, and portfolio.ts (switches language)
  lib/           lightning drawing, sound synthesis, speech, narration coordination
```

### Deploy

Pushing to `main` publishes the site to GitHub Pages automatically. See [DEPLOY.md](./DEPLOY.md).

## License

MIT — see [LICENSE](./LICENSE).
