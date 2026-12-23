import { ArrowUpRight, ExternalLink, Info, Lock } from 'lucide-react'
import { products, ui, type Product } from '../../data/portfolio'
import SectionHeading from '../animations/SectionHeading'
import Reveal from '../animations/Reveal'
import ProjectVisual from './ProjectVisual'
import DemoVideo from './DemoVideo'

const DOT: Record<Product['statusTone'], string> = {
  active: 'bg-accent',
  concept: 'bg-gold/80',
  research: 'bg-muted/70',
}

function Status({ product }: { product: Product }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1">
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[product.statusTone]}`} />
      <span className="mono text-[9px] uppercase tracking-[0.1em] text-paper/65">{product.status}</span>
    </span>
  )
}

function Stack({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="chip text-paper/60">
          {item}
        </span>
      ))}
    </div>
  )
}

function RepoLink({ product, small = false }: { product: Product; small?: boolean }) {
  if (!product.repo)
    return (
      <span className="mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-muted">
        <Lock size={11} aria-hidden />
        {ui.projects.private}
      </span>
    )
  return (
    <a
      href={product.repo}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={`${ui.projects.viewRepo}: ${product.title}`}
      className={`group/link inline-flex items-center gap-2 text-paper transition-colors hover:text-gold ${small ? 'text-[13px]' : 'text-sm'}`}
    >
      <ExternalLink size={small ? 13 : 15} className="text-accent" />
      <span className="link-underline">{ui.projects.viewRepo}</span>
      <ArrowUpRight
        size={small ? 12 : 14}
        className="transition-transform duration-300 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
      />
    </a>
  )
}

function Featured({ product }: { product: Product }) {
  return (
    <article
      data-speak={`${product.title}. ${product.kind}, ${product.status.toLowerCase()}. ${product.description}`}
      data-speak-label={product.title}
      className="panel noise group relative overflow-hidden rounded-[26px] transition-colors duration-500 hover:border-accent/25">
      <div className="grid lg:grid-cols-[1.12fr_0.88fr]">
        <div className="relative order-1 min-h-[260px] border-b border-white/[0.07] sm:min-h-[320px] lg:order-1 lg:min-h-[430px] lg:border-b-0 lg:border-r">
          <ProjectVisual variant={product.visual} image={product.image} title={product.title} />
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/10 bg-ink/60 px-3 py-1.5 backdrop-blur-md">
            <span className="mono text-[9px] uppercase tracking-[0.16em] text-gold">Featured</span>
            <span className="h-1 w-1 rounded-full bg-gold/60" />
            <span className="mono text-[9px] uppercase tracking-[0.16em] text-muted">
              {product.index} / {String(products.length).padStart(2, '0')}
            </span>
          </div>
        </div>

        <div className="order-2 flex flex-col p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="mono text-[10px] uppercase tracking-[0.18em] text-muted">
              {product.kind}
            </span>
            <Status product={product} />
          </div>

          <h3 className="display-3 mt-6 text-[2rem] text-paper sm:text-[2.4rem]">
            {product.title}
          </h3>

          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-muted">
            {product.description}
          </p>

          <div className="mt-6">
            <p className="mono text-[9px] uppercase tracking-[0.16em] text-muted/70">{ui.projects.stack}</p>
            <div className="mt-2">
              <Stack items={product.stack} />
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-white/[0.07] pt-5 lg:mt-auto">
            <DemoVideo product={product} />
            <RepoLink product={product} />
          </div>
        </div>
      </div>
    </article>
  )
}

function ProjectCard({ product }: { product: Product }) {
  return (
    <article
      data-speak={`${product.title}. ${product.kind}, ${product.status.toLowerCase()}. ${product.description}`}
      data-speak-label={product.title}
      className="panel panel-hover group flex h-full flex-col overflow-hidden rounded-[22px]"
    >
      <div className="relative aspect-[16/9] overflow-hidden border-b border-white/[0.06]">
        <ProjectVisual variant={product.visual} image={product.image} title={product.title} />
        <div className="absolute right-3 top-3">
          <Status product={product} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="mono text-[10px] uppercase tracking-[0.16em] text-muted/70">
            {product.kind}
          </span>
          <span className="mono text-[10px] tracking-[0.16em] text-muted/35">{product.index}</span>
        </div>

        <h3 className="mt-3 font-display text-xl font-medium leading-tight tracking-tight text-paper transition-colors duration-300 group-hover:text-gold">
          {product.title}
        </h3>

        <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">{product.description}</p>

        <div className="mt-auto pt-5">
          <Stack items={product.stack} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <DemoVideo product={product} />
            <RepoLink product={product} small />
          </div>
        </div>
      </div>
    </article>
  )
}

/** The app's screenshot in a phone or browser frame, rising out of its own colour. */
function AppPreview({ product }: { product: Product }) {
  const accent = product.accent ?? '#3BC9FF'
  if (!product.image) return <ProjectVisual variant={product.visual} title={product.title} />
  const browser = product.frame === 'browser'
  return (
    <div
      className="absolute inset-0"
      style={{ background: `radial-gradient(120% 90% at 50% 0%, ${accent}66, ${accent}1f 55%, #0a0c11 100%)` }}
    >
      <div
        className={`absolute left-1/2 -translate-x-1/2 overflow-hidden border-[#1b1f2a] bg-[#1b1f2a] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.75)] ring-1 ring-white/20 transition-transform duration-700 ease-editorial group-hover:-translate-y-2 ${
          browser ? 'top-9 w-[88%] rounded-xl border-4' : 'top-7 w-[56%] max-w-[210px] rounded-[26px] border-[5px]'
        }`}
      >
        <img
          src={`${import.meta.env.BASE_URL}${product.image}`}
          alt={product.title}
          width={browser ? 1120 : 520}
          height={browser ? 700 : 780}
          loading="lazy"
          decoding="async"
          className={`block h-auto w-full ${browser ? 'rounded-lg' : 'rounded-[21px]'}`}
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[#0b0d13] to-transparent" />
    </div>
  )
}

function AppCard({ product }: { product: Product }) {
  return (
    <article
      data-speak={`${product.title}. ${product.kind}, ${product.status.toLowerCase()}. ${product.description}`}
      data-speak-label={product.title}
      className="panel panel-hover group flex h-full flex-col overflow-hidden rounded-[22px]"
    >
      <div className="relative aspect-[4/3] overflow-hidden border-b border-white/[0.06]">
        <AppPreview product={product} />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h4 className="font-display text-xl font-medium leading-tight tracking-tight text-paper">{product.title}</h4>
          <Status product={product} />
        </div>
        <p className="mt-1.5 text-[12.5px] text-gold/80">{product.kind}</p>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">{product.description}</p>
        <div className="mt-auto pt-5">
          <Stack items={product.stack} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <DemoVideo product={product} />
            <RepoLink product={product} small />
          </div>
        </div>
      </div>
    </article>
  )
}

function GroupTitle({ text, count }: { text: string[]; count: number }) {
  return (
    <Reveal>
      <div className="mt-14 flex items-end gap-4 lg:mt-20">
        <div>
          <p className="eyebrow text-accent">{text[0]}</p>
          <h3 className="display-3 mt-2 text-paper">{text[1]}</h3>
        </div>
        <span aria-hidden className="mb-2.5 h-px flex-1 bg-gradient-to-r from-white/15 to-white/[0.04] rtl:bg-gradient-to-l" />
        <span className="mono mb-0.5 text-sm text-muted">{count}</span>
      </div>
    </Reveal>
  )
}

export default function Projects() {
  const featured = products.find((product) => product.featured) ?? products[0]
  const erp = products.filter((product) => product.group === 'erp')
  const rest = erp.filter((product) => product.id !== featured.id)
  const apps = products.filter((product) => product.group === 'apps')

  return (
    <section id="projects" className="section" aria-labelledby="projects-title">
      <div className="container-page">
        <SectionHeading
          index="05"
          label={ui.projects.label}
          title={
            <span id="projects-title">
              {ui.projects.title[0]} <span className="serif-accent text-gradient">{ui.projects.title[1]}</span>
            </span>
          }
          description={ui.projects.description}
        />

        <Reveal delay={0.1}>
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <Info size={14} className="mt-0.5 shrink-0 text-muted" />
            <p className="text-[11.5px] leading-relaxed text-muted">
              {ui.projects.note}
            </p>
          </div>
        </Reveal>

        <GroupTitle text={ui.projects.groups.erp} count={erp.length} />
        <div className="mt-6">
          <Reveal>
            <Featured product={featured} />
          </Reveal>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rest.map((product, index) => (
            <Reveal key={product.id} delay={0.06 * index} className="h-full">
              <ProjectCard product={product} />
            </Reveal>
          ))}
        </div>

        <GroupTitle text={ui.projects.groups.apps} count={apps.length} />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {apps.map((product, index) => (
            <Reveal key={product.id} delay={0.06 * (index % 3)} className="h-full">
              <AppCard product={product} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
