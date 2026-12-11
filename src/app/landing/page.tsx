import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Check, Code2, MapPin, Search, Layers, Link2, Sparkles, ScanLine, Database, Download, Clock, ShieldCheck } from 'lucide-react';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'SEO Playground | Your SEO tools. Your data. Your rules.',
  description: '40+ free, open-source SEO and local SEO tools powered by DataForSEO. Track rankings, map local visibility, audit sites and monitor AI mentions. Self-hosted, pay-per-use.',
  openGraph: { title: 'SEO Playground', description: 'Your SEO tools. Your data. Your rules.', images: ['/readme/hero.png'], type: 'website' },
};

const github = 'https://github.com/paulmassen/seo-playground';
const groups = [
  { icon: Search, title: 'Keywords & search intent', description: 'Find the searches worth showing up for.', tools: ['Keyword Overview', 'Keyword Ideas', 'Related Keywords', 'Google Ads & Bing Keyword Data', 'Keyword Difficulty', 'Search Intent', 'Top Searches'] },
  { icon: Layers, title: 'Domains & competitors', description: 'Understand the landscape before your next move.', tools: ['Ranked Keywords', 'Competitors', 'Domain Intersection', 'Page Intersection', 'Historical Rank', 'Domain Categories', 'Subdomains', 'Traffic Estimation', 'Technologies', 'WHOIS'] },
  { icon: MapPin, title: 'Rankings & local SEO', description: 'From the search results to the next street over.', tools: ['Rank Tracker', 'SERP Checker', 'Local Finder', 'Geo-grid Ranking', 'GBP Category Audit', 'Google Reviews', 'Review Velocity'] },
  { icon: Link2, title: 'Backlink intelligence', description: 'Explore your link profile and find the gaps.', tools: ['Backlinks', 'Referring Domains', 'Anchor Text', 'Referring Networks', 'Backlink History', 'Broken Backlinks', 'Domain & Page Intersections', 'Bulk Backlinks', 'Bulk Referring Domains'] },
  { icon: Sparkles, title: 'AI search & visibility', description: 'See how AI answers talk about your brand.', tools: ['AI Visibility', 'AI Optimization', 'Prompt Tracker', 'AI Prompt Test', 'AI Keyword Data', 'Query Fan-out', 'Web Mentions'] },
  { icon: ScanLine, title: 'Technical & on-page SEO', description: 'Turn a crawl into a clear list of fixes.', tools: ['Site Audit', 'Instant Page Audit', 'Microdata Analysis', 'Content Parsing'] },
];
const faqs = [
  ['Is SEO Playground really free?', 'The application is free and open source under the MIT license. There is no SEO Playground subscription. You pay DataForSEO for the API calls you make, and cover your own hosting if you run it on a server.'],
  ['What do I need to get started?', 'A DataForSEO account with API credentials, plus Docker or a compatible Node.js environment. Add your credentials locally in Settings after installation. Docker Compose starts both the dashboard and background worker.'],
  ['Where is my data stored?', 'Your saved results, project history and credentials are stored locally on your machine or self-hosted server. Each project has its own SQLite database. SEO queries are sent to DataForSEO to retrieve results.'],
  ['Can I use it for client work?', 'Yes. Keep clients in separate projects, schedule recurring checks, and customize supported PDF reports with your name, logo, colors and footer. CSV, Excel and Markdown exports are available depending on the tool.'],
  ['Do scheduled checks work with the browser closed?', 'Yes, when the app and its background worker are running. Geo-grid, Rank Tracker and Review Velocity tasks run in the background. Prompt Tracker also supports daily checks. Your machine or server needs to stay on.'],
  ['Can I protect my installation with a login?', 'Yes. Enable the optional built-in email and password login with AUTH_ENABLED=true, or put an authenticated reverse proxy in front of the app. Never expose an unprotected installation publicly: visitors could spend your API credit.'],
];

export default function LandingPage() {
  return <div className={styles.page}>
    <a className={styles.skip} href="#main">Skip to content</a>
    <header className={styles.header}>
      <Link href="/landing" className={styles.brand}><Image src="/logo.png" width={32} height={32} alt="" />SEO Playground</Link>
      <nav aria-label="Main navigation" className={styles.nav}><a href="#features">Features</a><a href="#inside">Inside the app</a><a href="#getting-started">Self-host</a><a href={github} aria-label="SEO Playground on GitHub"><Code2 size={19} /></a></nav>
      <Link href="/dashboard" className={styles.open}>Open dashboard <ArrowUpRight size={16} /></Link>
    </header>
    <main id="main">
      <section className={styles.hero}>
        <div className={styles.heroCopy}><span className={styles.eyebrow}>OPEN SOURCE. SELF-HOSTED. YOURS.</span><h1>Your SEO tools.<br /><span>Your rules.</span></h1><p>Research, track and audit with 40+ tools. Pay for API calls, not another SEO subscription.</p><div className={styles.actions}><a href="#getting-started" className={styles.primary}>Get started <ArrowRight size={17} /></a><a href="#inside" className={styles.textLink}>Take a look inside <ArrowUpRight size={16} /></a></div></div>
        <figure className={styles.heroVisual}><Image src="/screenshot-local-finder.png" alt="SEO Playground Local Finder showing Google local search results alongside a map" width={1600} height={1000} priority sizes="(max-width: 760px) 100vw, 60vw" /><figcaption>Real results. One workspace. No black box.</figcaption></figure>
      </section>
      <div className={styles.principles} aria-label="Product principles"><span><Check size={17} /> Free, MIT-licensed software</span><span><Database size={17} /> Local SQLite history</span><span><ShieldCheck size={17} /> Your own infrastructure</span><span><Check size={17} /> Pay-per-use DataForSEO API</span></div>
      <section id="inside" className={styles.section}>
        <div className={styles.sectionIntro}><h2>A closer look.<br />A clearer next move.</h2><p>From a single keyword to a whole neighborhood, get the detail you need without juggling separate workspaces.</p></div>
        <div className={styles.showcase}>
          <article className={styles.localFeature}><div className={styles.featureCopy}><MapPin size={24} /><h3>Local visibility,<br />block by block.</h3><p>Map rankings with Geo-grid. Compare competitors, revisit snapshots and schedule the next check.</p><div className={styles.tags}><span>Up to 15 × 15 points</span><span>Coverage · ARP · SoLV</span></div></div><Image src="/readme/geo-grid.gif" alt="Geo-grid demonstration showing local rankings and competitor comparison on a map" width={1200} height={750} unoptimized sizes="(max-width: 760px) 100vw, 65vw" /></article>
          <article className={styles.rankFeature}><div className={styles.featureCopy}><h3>Keep an eye on<br />your next climb.</h3><p>Track keyword positions over time with Rank Tracker. Schedule recurring checks and keep the history in your project.</p></div><Image src="/screenshot-rank-tracker.png" alt="Rank Tracker interface with saved keywords and ranking history" width={1400} height={900} sizes="(max-width: 760px) 100vw, 60vw" /></article>
          <article className={styles.aiFeature}><Sparkles size={26} /><h3>Search is changing.<br />Stay in the answer.</h3><p>Monitor brand mentions in ChatGPT, Claude, Gemini and Perplexity. Explore cited sources and track saved prompts over time.</p><a href="#features" className={styles.textLink}>Explore the AI toolkit <ArrowUpRight size={16} /></a></article>
        </div>
      </section>
      <section id="features" className={`${styles.section} ${styles.toolSection}`}><div className={styles.sectionIntro}><span className={styles.eyebrow}>THE TOOLKIT</span><h2>Less tool-hopping.<br />More finding out.</h2><p>A connected toolkit for organic search, local discovery and AI visibility. All powered by your DataForSEO account.</p></div><div className={styles.toolGrid}>{groups.map(({icon: Icon, title, description, tools}) => <article className={styles.toolGroup} key={title}><Icon size={22} /><h3>{title}</h3><p>{description}</p><ul>{tools.map(tool => <li key={tool}>{tool}</li>)}</ul></article>)}</div></section>
      <section className={`${styles.section} ${styles.ownership}`}><div><h2>The work is yours.<br />The data should be, too.</h2><p>One site or a portfolio of clients. Keep the research organized, the costs visible and the deliverables on brand.</p><a href={github} className={styles.textLink}>Explore the source <ArrowUpRight size={16} /></a></div><div className={styles.benefits}>{[{icon: Database, title: 'Pay once. Revisit anytime.', text: 'Every result is saved locally. Open your history without paying for the same API call again.'},{icon: Layers, title: 'A space for every project.', text: 'Separate client defaults, results and history, with a dedicated SQLite database for each project.'},{icon: Download, title: 'Your brand on the report.', text: 'White-label supported PDF exports. Take your findings into Excel, CSV or Markdown, depending on the tool.'},{icon: Clock, title: 'Keep working in the background.', text: 'Schedule recurring checks, follow tasks from the notification bell and review API spending by project and tool.'}].map(({icon: Icon, title, text}) => <article key={title}><Icon size={21}/><div><h3>{title}</h3><p>{text}</p></div></article>)}</div></section>
      <section className={`${styles.section} ${styles.tour}`}><div><h2>Meet your new workspace.</h2><p>A real tour of the dashboard and its tools. No slides, no mockups.</p></div><video controls preload="none" poster="/readme/menu-tour-poster.jpg" aria-label="SEO Playground dashboard tour"><source src="/readme/menu-tour.mp4" type="video/mp4" />Your browser does not support video. <a href="/readme/menu-tour.mp4">Download the dashboard tour.</a></video></section>
      <section id="getting-started" className={`${styles.section} ${styles.install}`}><div><span className={styles.eyebrow}>NO SEO PLAYGROUND SUBSCRIPTION</span><h2>Make yourself<br />at home.</h2><p>Run it on your machine or your own server. The software is free; DataForSEO API usage and your hosting are separate.</p><ol className={styles.steps}><li><strong>Install with Docker Compose</strong><span>The dashboard and background worker start together.</span></li><li><strong>Connect your DataForSEO account</strong><span>Add your API credentials in Settings.</span></li><li><strong>Create a project. Start exploring.</strong><span>Your results stay in your local history.</span></li></ol></div><div className={styles.installPanel}><div className={styles.codeHeader}>Docker Compose <span>Recommended</span></div><pre><code>{'mkdir seo-playground && cd seo-playground\ncurl -fsSLO https://github.com/paulmassen/seo-playground/releases/latest/download/docker-compose.production.yml\ndocker compose -f docker-compose.production.yml up -d'}</code></pre><p>Then open <code>http://localhost:3000</code></p><a href={`${github}#getting-started`} className={styles.primary}>Installation guide <ArrowUpRight size={17} /></a><div className={styles.installNote}><ShieldCheck size={18}/><p>Keep it private by default. Enable login or an authenticated reverse proxy before exposing your installation.</p></div><a href={`${github}#requirements`} className={styles.textLink}>Node.js & other hosting options <ArrowUpRight size={15}/></a></div></section>
      <section className={`${styles.section} ${styles.faq}`}><h2>Good questions.</h2><div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></section>
      <section className={styles.closing}><h2>More insight.<br />Less overhead.</h2><div><p>Your next SEO question deserves an answer.<br />Not another monthly subscription.</p><a href="#getting-started" className={styles.primary}>Get started <ArrowRight size={17}/></a></div></section>
    </main>
    <footer className={styles.footer}><Link href="/landing" className={styles.brand}><Image src="/logo.png" alt="" width={27} height={27}/>SEO Playground</Link><p>Open-source tools. Independent insights.</p><nav aria-label="Footer"><a href={github}>GitHub <ArrowUpRight size={13}/></a><a href={`${github}/blob/main/LICENSE`}>MIT License</a><a href={`${github}/issues`}>Feedback</a></nav></footer>
  </div>;
}
