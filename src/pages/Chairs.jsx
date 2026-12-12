import { useEffect, useRef, useState } from 'react'
import Badge from '../components/Badge'
import { Btn, Eyebrow, Lines } from '../components/ui'
import { Link } from '../lib/router'
import { CHAIR_DUTIES, CHAIR_OPTIONS, COMMITTEES } from '../lib/data'
import { CAN_SUBMIT_CHAIR, postForm } from '../lib/forms'
import { ScrollTrigger } from '../lib/motion'
import { img, useTitle } from '../lib/util'
import { CHAIR_ATTEND, CHAIR_COMMITTEE_PICK, CHAIR_FIELD, CHAIR_FLEX, CHAIR_MISSING, CHAIR_STEP, CHAIR_SUBMITTED, CHAIR_TIMES, CHAIR_TOO_LONG } from '../lib/mirLines'
import { Field } from './Contact'

// The four parts of the application, named after the order of a committee session.
const STEPS = [
  { no: '01', title: 'Roll Call', sub: 'Who you are' },
  { no: '02', title: 'The Record', sub: 'What you have done' },
  { no: '03', title: 'Your Room', sub: 'Where you would chair' },
  { no: '04', title: 'The Floor', sub: 'In your own words' },
]
const EMPTY = {
  fullName: '', dateOfBirth: '', email: '', phone: '', countryCity: '', education: '', institution: '',
  timesChaired: '', delegateConfs: '', chairExperience: '', otherExperience: '',
  committee1: '', committee2: '', flexible: '', attend: '',
  motivation: '', topic: '', scenario: '', anythingElse: '',
}
const ROOM_SM = new Set(['gallery/2025/crisis-simulation', 'gallery/2026/business-track', 'gallery/2026/committee-vote', 'gallery/2026/committee-session', 'gallery/2026/delegate-speaking'])
const LIMITS = { motivation: 200, topic: 350, scenario: 150, anythingElse: 150 }
const DRAFT = 'bdbc-chair-draft'
const words = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0)
const dove = (detail) => window.dispatchEvent(new CustomEvent('dove', { detail }))
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || 'null')
    return d && typeof d === 'object' ? { ...EMPTY, ...d.f } : null
  } catch {
    return null
  }
}

export default function Chairs() {
  useTitle('Chair Applications')
  const [f, setF] = useState(() => loadDraft() || EMPTY)
  const [restored] = useState(() => !!loadDraft())
  const [step, setStep] = useState(0)
  const [state, setState] = useState('idle')
  const [trap, setTrap] = useState('') // hidden field that only bots fill in
  const formRef = useRef(null)
  const topRef = useRef(null)
  const id = useRef(newId())
  const seen = useRef(new Set())

  const first = COMMITTEES.find((c) => c.formValue === f.committee1)

  // Answers are kept on this device until the application is sent.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT, JSON.stringify({ f }))
      } catch {
        /* storage unavailable */
      }
    }, 400)
    return () => clearTimeout(t)
  }, [f])

  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 80)
    return () => clearTimeout(t)
  }, [step, state])

  const toForm = () => {
    const el = topRef.current
    if (!el) return
    window.__lenis ? window.__lenis.scrollTo(el, { offset: -90 }) : window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90 })
  }

  const set = (e) => {
    const { name, value, type } = e.target
    setF((v) => {
      const next = { ...v, [name]: value }
      if (name === 'committee1' && v.committee2 === value) next.committee2 = ''
      return next
    })
    if (type !== 'radio') return
    if (name === 'committee1') dove({ move: 'spin', say: CHAIR_COMMITTEE_PICK[value] })
    else if (name === 'timesChaired') dove({ move: 'hop', say: CHAIR_TIMES[value] })
    else if (name === 'flexible') dove({ move: 'hop', say: CHAIR_FLEX[value] })
    else if (name === 'attend') dove({ move: 'hop', say: CHAIR_ATTEND[value] })
    else dove({ move: 'hop' })
  }
  const focus = (e) => {
    const n = e.target.name
    if (!CHAIR_FIELD[n] || seen.current.has(n)) return
    seen.current.add(n)
    dove({ say: CHAIR_FIELD[n] })
  }

  const pickRoom = (c) => {
    setF((v) => ({ ...v, committee1: c.formValue, committee2: v.committee2 === c.formValue ? '' : v.committee2 }))
    dove({ move: 'spin', say: CHAIR_COMMITTEE_PICK[c.formValue] })
    toForm()
  }

  // The current part must be complete, and inside its word limits, before moving on.
  const valid = () => {
    const over = Object.keys(LIMITS).find((k) => formRef.current.elements[k] && words(f[k]) > LIMITS[k])
    if (over) {
      dove({ move: 'wiggle', say: CHAIR_TOO_LONG })
      formRef.current.elements[over].focus()
      return false
    }
    if (!formRef.current.reportValidity()) {
      dove({ move: 'wiggle', say: CHAIR_MISSING })
      return false
    }
    return true
  }
  const go = (n) => {
    if (n > step && !valid()) return
    setStep(n)
    dove({ move: 'hop', say: CHAIR_STEP[n] })
    toForm()
  }

  const submit = async (e) => {
    e.preventDefault()
    if (step < STEPS.length - 1) return go(step + 1)
    if (!valid()) return
    const payload = { formType: 'chair', submissionId: id.current, ...f, website: trap, page: window.location.href }
    setState('submitting')
    try {
      await postForm(payload)
      try {
        localStorage.removeItem(DRAFT)
      } catch {
        /* storage unavailable */
      }
      dove({ move: 'celebrate', say: CHAIR_SUBMITTED, ms: 6500 })
      setState('done')
      window.__lenis ? window.__lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0)
    } catch (err) {
      setState(err.message === 'preview' ? 'preview' : err.message === 'offline' ? 'offline' : 'failed')
    }
  }

  if (state === 'done') {
    return (
      <section className="on-dark min-h-screen text-white transition-colors duration-700" style={{ background: first?.bg || 'var(--color-ink)', color: first?.fg }}>
        <div className="wrap grid min-h-screen items-center gap-14 py-40 md:grid-cols-2">
          <div role="status">
            <p className="label opacity-75">Chair application · BDBC 2027</p>
            <h1 className="display t-xl mt-6">Application received.</h1>
            <p className="lede mt-8 max-w-lg opacity-85">
              Thank you, {f.fullName.trim().split(/\s+/)[0]}. The Secretariat reads every chair application and will write to {f.email}.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link to="/committees" className="btn bg-white text-ink before:bg-ink hover:text-white">
                <span>Read the committees</span>
                <span className="dot" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <Badge name={f.fullName} role="Chair applicant" country={first?.short || 'BDBC 2027'} />
        </div>
      </section>
    )
  }

  const S = STEPS[step]
  return (
    <>
      {/* ---------- Hero ---------- */}
      <header className="on-dark relative isolate grid bg-ink text-white lg:min-h-[94svh] lg:grid-cols-12">
        <div className="flex flex-col justify-end px-[clamp(1.1rem,3.2vw,3.2rem)] pb-14 pt-36 lg:col-span-7 lg:pb-20">
          <Eyebrow className="mb-8 text-gold">Chair applications · BDBC 2027</Eyebrow>
          <Lines as="h1" className="display t-xl" lines={['Take', <>the <span className="text-gold">Chair.</span></>]} />
          <p className="lede mt-10 max-w-xl text-white/80" data-fade data-delay="0.25">
            Five committees need someone at the front of the room: to open the session, keep the debate honest and decide who takes home the awards. If that sounds like you, apply to chair BDBC 2027.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4" data-fade data-delay="0.4">
            <Btn onClick={toForm} data-cursor="Start">
              Start the application
            </Btn>
            <p className="label text-white/60">4 parts · about 15 minutes</p>
          </div>
        </div>
        <div className="relative h-[58vh] overflow-hidden lg:col-span-5 lg:h-auto" data-img>
          <img src={img('gallery/2026/committee-vote')} alt="A BDBC committee votes with raised placards, seen from the back of the room; the chairs sit at the front." className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent px-6 pb-6 pt-24">
            <p className="serif-it max-w-sm text-2xl leading-tight text-white md:text-3xl">This is the view from the back of the room. Apply for the other end.</p>
          </div>
        </div>
      </header>

      {/* ---------- What a chair does ---------- */}
      <section data-dove-say="chairs-duties" className="on-light bg-paper py-24 md:py-36">
        <div className="wrap">
          <div className="grid gap-8 md:grid-cols-12">
            <Eyebrow className="text-crimson md:col-span-3">What a chair does</Eyebrow>
            <Lines className="display t-lg text-ink md:col-span-9" lines={['Three days.', 'One gavel.']} />
          </div>
          <ol className="mt-16 grid gap-x-10 md:mt-24 md:grid-cols-3">
            {CHAIR_DUTIES.map(([t, d], i) => (
              <li key={t} className="rule border-ink/20 py-8" data-fade data-delay={i * 0.1}>
                <p className="display text-6xl text-crimson">0{i + 1}</p>
                <h3 className="mt-6 text-2xl font-bold text-ink">{t}</h3>
                <p className="mt-3 max-w-sm leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- The five rooms ---------- */}
      <section data-dove-say="chairs-rooms" aria-labelledby="rooms-chair-h" className="on-dark bg-ink text-white">
        <div className="wrap flex flex-wrap items-end justify-between gap-6 py-12 md:py-16">
          <h2 id="rooms-chair-h" className="display t-md">
            Five rooms are looking for a chair
          </h2>
          <p className="label text-white/60">Pick one to start with it as your first choice</p>
        </div>
        <ul className="grid lg:grid-cols-5">
          {COMMITTEES.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => pickRoom(c)}
                aria-pressed={f.committee1 === c.formValue}
                className="room group relative isolate flex h-full min-h-[15rem] w-full flex-col justify-between gap-10 overflow-hidden bg-ink px-[clamp(1.1rem,2vw,2rem)] py-8 text-left text-white lg:min-h-[30rem] lg:py-10"
                data-cursor="Chair"
              >
                <img src={img(c.img, ROOM_SM.has(c.img) ? 'sm' : undefined)} alt="" loading="lazy" className={`absolute inset-0 -z-20 h-full w-full object-cover transition-[transform,filter] duration-700 group-hover:scale-105 ${f.committee1 && f.committee1 !== c.formValue ? 'grayscale' : ''}`} />
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/45 to-ink/30 transition-opacity duration-500 group-hover:opacity-80" aria-hidden="true" />
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: c.bg }} aria-hidden="true" />
                <span className="flex items-start justify-between">
                  <span className="display text-6xl lg:text-7xl">{c.no}</span>
                  <span className={`label rounded-full bg-white px-3 py-1.5 text-[0.6rem] text-ink transition-opacity duration-300 ${f.committee1 === c.formValue ? 'opacity-100' : 'opacity-0'}`}>Your 1st choice</span>
                </span>
                <span>
                  <span className="display block text-3xl leading-[0.9] lg:text-[clamp(1.6rem,2.2vw,2.4rem)]">{c.short}</span>
                  <span className="label mt-4 flex items-center gap-2 opacity-80">
                    Chair this room
                    <span className="transition-transform duration-300 group-hover:translate-x-2" aria-hidden="true">
                      →
                    </span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- The application ---------- */}
      <section className="on-light bg-paper py-20 md:py-32" ref={topRef}>
        <div className="wrap grid gap-12 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-24">
              <h2 className="display t-lg text-ink">Your Application</h2>
              <p className="mt-3 text-muted">
                Fields marked <span className="text-crimson">*</span> are required. Your answers are saved on this device until you send them.
              </p>
              {restored && step === 0 && <p className="mt-3 text-sm font-semibold text-sea">We kept your answers from last time.</p>}

              {/* Order of business */}
              <ol className="mt-8 flex gap-1.5 lg:mt-10 lg:block" aria-label="Parts of the application">
                {STEPS.map((s, i) => {
                  const cur = i === step
                  const past = i < step
                  return (
                    <li key={s.no} className="flex-1">
                      <button
                        type="button"
                        onClick={() => (i < step ? go(i) : i === step + 1 ? go(i) : null)}
                        disabled={i > step + 1}
                        aria-current={cur ? 'step' : undefined}
                        className={`group block w-full border-t-2 pt-3 text-left transition-colors duration-300 lg:flex lg:items-baseline lg:gap-5 lg:border-t lg:py-4 ${cur ? 'border-crimson' : past ? 'border-ink' : 'border-ink/20'}`}
                      >
                        <span className={`display text-2xl lg:w-12 lg:text-3xl ${cur ? 'text-crimson' : past ? 'text-ink' : 'text-ink/30'}`}>{past ? '✓' : s.no}</span>
                        <span className="hidden lg:block">
                          <span className={`block text-xl font-bold ${cur || past ? 'text-ink' : 'text-ink/40'}`}>{s.title}</span>
                          <span className={`block text-sm ${cur ? 'text-muted' : 'text-ink/35'}`}>{s.sub}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>

              {/* The pass fills in as you type and takes the colour of the room you pick */}
              <div className="on-dark mt-10 hidden px-8 pb-12 pt-16 transition-colors duration-700 lg:block" style={{ background: first?.bg || 'var(--color-navy)' }} data-dove-perch>
                <Badge swing={false} name={f.fullName || 'Your Name Here'} role="Chair" country={first?.short || 'Your Room Awaits'} />
              </div>
            </div>
          </aside>

          <form ref={formRef} onSubmit={submit} onFocus={focus} noValidate={false} className="lg:col-span-7 lg:col-start-6">
            <div key={step} className="step-in">
              <p className="label text-crimson">
                Part {S.no} of 04 · {S.sub}
              </p>
              <h3 className="display t-lg mt-3 text-ink">{S.title}</h3>

              <div className="mt-12 space-y-12">
                {step === 0 && (
                  <>
                    <div className="grid gap-10 sm:grid-cols-2">
                      <Field label="Full Name" name="fullName" value={f.fullName} onChange={set} placeholder="As written in your documents" autoComplete="name" />
                      <Field label="Date of Birth" name="dateOfBirth" type="date" value={f.dateOfBirth} onChange={set} />
                      <Field
                        label="Email"
                        name="email"
                        type="email"
                        value={f.email}
                        onChange={set}
                        placeholder="your@email.com"
                        autoComplete="email"
                        hint="Use your personal email, not your school one — school mail servers often block our messages."
                      />
                      <Field label="Phone Number (WhatsApp if you have it)" name="phone" type="tel" value={f.phone} onChange={set} placeholder="+381 ..." autoComplete="tel" />
                      <Field label="Country and City of Residence" name="countryCity" value={f.countryCity} onChange={set} placeholder="e.g. Serbia, Belgrade" />
                      <Field label="Current Educational Institution" name="institution" value={f.institution} onChange={set} placeholder="School, university or employer" />
                    </div>
                    <Chips label="Where are you now?" name="education" options={CHAIR_OPTIONS.education} value={f.education} onChange={set} />
                  </>
                )}

                {step === 1 && (
                  <>
                    <Chips label="How many times have you chaired?" name="timesChaired" options={CHAIR_OPTIONS.timesChaired} value={f.timesChaired} onChange={set} />
                    <Chips label="Conferences attended as a delegate" name="delegateConfs" options={CHAIR_OPTIONS.delegateConfs} value={f.delegateConfs} onChange={set} />
                    <Essay
                      label="Past MUN experience: chairing, delegating, awards"
                      name="chairExperience"
                      rows={5}
                      value={f.chairExperience}
                      onChange={set}
                      placeholder={'BDBC 2026 · WTO · Delegate of Japan · Best Delegate\nFGMUN 2026 · UNSC · Co-chair'}
                      hint="One line each, newest first: conference, year, committee, your role, any award. Never chaired? Say so — first-time chairs are welcome to apply."
                    />
                    <Essay
                      label="Business or leadership experience"
                      name="otherExperience"
                      required={false}
                      rows={3}
                      value={f.otherExperience}
                      onChange={set}
                      hint="Optional, and most useful for the Business Committee: a company, a project, a club or a team you have run."
                    />
                  </>
                )}

                {step === 2 && (
                  <>
                    <fieldset>
                      <legend className="label text-muted">
                        1st choice: the committee you most want to chair <span className="text-crimson">*</span>
                      </legend>
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {COMMITTEES.map((c) => {
                          const on = f.committee1 === c.formValue
                          return (
                            <label key={c.id} className="room-card relative flex cursor-pointer items-end justify-between gap-4 border p-5 transition-colors duration-300" style={on ? { background: c.bg, color: c.fg, borderColor: c.bg } : { '--room': c.bg }}>
                              <input type="radio" name="committee1" value={c.formValue} required checked={on} onChange={set} className="sr-only" />
                              <span>
                                <span className={`display block text-4xl ${on ? '' : 'text-[var(--room)]'}`}>{c.no}</span>
                                <span className="mt-3 block text-lg font-bold leading-tight">{c.name}</span>
                              </span>
                              <span className={`label shrink-0 text-[0.6rem] ${on ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
                                Selected
                              </span>
                            </label>
                          )
                        })}
                      </div>
                      <p className="mt-4 text-sm text-muted">
                        Not sure what each room debates?{' '}
                        <Link to="/committees" className="ulink text-ink">
                          Read the committee guide →
                        </Link>
                      </p>
                    </fieldset>
                    <Chips label="2nd choice" name="committee2" options={COMMITTEES.filter((c) => c.formValue !== f.committee1).map((c) => c.formValue)} value={f.committee2} onChange={set} />
                    <Chips label="If both are taken, would you chair another committee?" name="flexible" options={CHAIR_OPTIONS.flexible} value={f.flexible} onChange={set} />
                    <Chips label="Can you be in Belgrade in person for all three days?" name="attend" options={CHAIR_OPTIONS.yesNo} value={f.attend} onChange={set} hint="BDBC 2027 takes place at the start of March 2027. Exact dates will be announced." />
                  </>
                )}

                {step === 3 && (
                  <>
                    <Essay label="Why do you want to chair at BDBC?" name="motivation" max={LIMITS.motivation} rows={6} value={f.motivation} onChange={set} />
                    <Essay
                      label={`Pitch a topic for ${first ? first.short : 'your first-choice committee'}`}
                      name="topic"
                      max={LIMITS.topic}
                      rows={9}
                      value={f.topic}
                      onChange={set}
                      hint="A topic you would want your committee to debate: what it is, why it matters now, and where delegates will disagree."
                    />
                    <Essay
                      label="You are in the chair. What do you do?"
                      name="scenario"
                      max={LIMITS.scenario}
                      rows={5}
                      value={f.scenario}
                      onChange={set}
                      hint="Second day, after lunch. One confident delegate keeps interrupting, two first-timers have not spoken yet, and the debate is going in circles."
                    />
                    <Essay label="Anything else we should know?" name="anythingElse" required={false} max={LIMITS.anythingElse} rows={3} value={f.anythingElse} onChange={set} hint="Optional. If you cannot attend all three days, tell us here." />
                    <label className="sr-only" aria-hidden="true">
                      Leave this field empty
                      <input tabIndex={-1} autoComplete="off" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} />
                    </label>
                    <p className="text-sm text-muted">
                      By applying you agree to the{' '}
                      <Link to="/terms" className="ulink text-ink">
                        terms
                      </Link>{' '}
                      and confirm you have read the{' '}
                      <Link to="/privacy" className="ulink text-ink">
                        privacy notice
                      </Link>
                      .
                    </p>
                  </>
                )}
              </div>

              <div className="mt-14 flex flex-wrap items-center gap-3 border-t border-ink/15 pt-8">
                {step > 0 && (
                  <button type="button" className="btn btn-line text-ink" onClick={() => go(step - 1)}>
                    <span>← Back</span>
                  </button>
                )}
                {step < STEPS.length - 1 ? (
                  <Btn type="submit" data-cursor="Next">
                    Next: {STEPS[step + 1].title}
                  </Btn>
                ) : (
                  <Btn type="submit" disabled={state === 'submitting'} data-cursor="Send">
                    {state === 'submitting' ? 'Submitting…' : 'Submit Application →'}
                  </Btn>
                )}
                <p className="label ml-auto text-muted">
                  {step + 1} / {STEPS.length}
                </p>
              </div>
              {state === 'preview' && (
                <p role="status" className="mt-5 text-crimson">
                  This is the review build, so the application was not sent. On bdbconference.com it goes to the chair applications Sheet.
                </p>
              )}
              {state === 'offline' && (
                <p role="status" className="mt-5 text-crimson">
                  Chair applications are not switched on yet, so this was not sent. Your answers are saved on this device — please try again soon.
                </p>
              )}
              {state === 'failed' && (
                <p role="alert" className="mt-5 text-crimson">
                  We could not send your application. Check your connection and press Submit again — your answers are still here.
                </p>
              )}
              {!CAN_SUBMIT_CHAIR && state === 'idle' && step === STEPS.length - 1 && <p className="mt-5 text-sm text-muted">Sending is switched off on this build.</p>}
            </div>
          </form>
        </div>
      </section>

      {/* ---------- Not a chair? ---------- */}
      <section className="on-dark bg-crimson text-white">
        <div className="wrap flex flex-wrap items-end justify-between gap-8 py-16 md:py-24">
          <div>
            <Eyebrow className="mb-6">Rather take the floor?</Eyebrow>
            <Lines className="display t-lg" lines={['Apply as a delegate.']} />
          </div>
          <Link to="/apply" className="btn bg-white text-crimson before:bg-ink hover:text-white" data-cursor="Apply" data-fade>
            <span>Delegate application</span>
            <span className="dot" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  )
}

function Chips({ label, name, options, value, onChange, hint }) {
  return (
    <fieldset>
      <legend className="label text-muted">
        {label} <span className="text-crimson">*</span>
      </legend>
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="chip">
            <input type="radio" name={name} value={o} required checked={value === o} onChange={onChange} className="sr-only" />
            {o}
          </label>
        ))}
      </div>
      {hint && <p className="mt-3 text-sm text-muted">{hint}</p>}
    </fieldset>
  )
}

// Long answer with a live word count against its limit.
function Essay({ label, name, value, onChange, max, hint, required = true, rows = 4, placeholder }) {
  const n = words(value)
  const over = max && n > max
  return (
    <label className="block">
      <span className="label flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 text-muted">
        <span>
          {label} {required && <span className="text-crimson">*</span>}
        </span>
        {max && (
          <span className={over ? 'text-crimson' : ''} aria-live="polite">
            {n} / {max} words
          </span>
        )}
      </span>
      {hint && <span className="mt-2 block max-w-2xl text-sm leading-relaxed text-muted">{hint}</span>}
      <textarea name={name} required={required} rows={rows} value={value} onChange={onChange} placeholder={placeholder} aria-invalid={over || undefined} className={`field essay mt-3 ${over ? '!border-crimson' : ''}`} />
      {max && (
        <span className="mt-2 block h-0.5 bg-ink/10" aria-hidden="true">
          <span className={`block h-full transition-[width] duration-300 ${over ? 'bg-crimson' : 'bg-ink'}`} style={{ width: `${Math.min(100, (n / max) * 100)}%` }} />
        </span>
      )}
    </label>
  )
}
