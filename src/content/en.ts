import type { Content } from './schema'

export const en: Content = {
  lang: 'en',
  meta: {
    title: 'chuh · small, fast software',
    description: 'independent developer. i build linux tools, telegram bots and android apps that start fast and use little memory.'
  },
  nav: { label: 'sections', what: 'what i do', how: 'how i work', stack: 'tools', together: 'together', contact: 'contact' },
  hero: {
    eyebrow: 'independent developer · rust first',
    title: ['small,', 'fast', 'software.'],
    accent: 1,
    lead: 'i build linux tools, telegram bots and android apps. my own laptop is a cheap one, so everything i write has to start fast and fit in little memory.',
    primary: 'write to me',
    secondary: 'my github',
    hint: 'move across the page to stir the ink',
    scroll: 'scroll'
  },
  what: {
    label: 'what i do',
    title: 'work i take on.',
    items: [
      { title: 'desktop & linux', text: 'desktop tools and system utilities for linux. they open fast and use almost no memory while idle.' },
      { title: 'bots & automation', text: 'telegram bots for bookings, reminders and orders, plus background services that take repetitive work off your team.' },
      { title: 'mobile apps', text: 'android apps with a clear interface that ask only for the permissions they need.' },
      { title: 'ai integration', text: 'i connect language models to your tools and data. the model works inside set limits, and a person checks the result.' },
      { title: 'web & scripts', text: 'landing pages, browser extensions and scripts that pass data from one system to another.' },
      { title: 'speed & fixes', text: 'give me a slow or fragile program and i will find where the time goes and fix it. you get numbers from before and after.' }
    ]
  },
  how: {
    label: 'how i work',
    title: 'rules i keep on every project.',
    items: [
      { title: 'small by default', text: 'i treat memory, battery and your attention as costs and spend as little of each as i can.' },
      { title: 'measured', text: 'when i say something got faster, i show the measurements and the hardware i took them on.' },
      { title: 'every layer', text: 'i want to know how each part of the program works, from the system calls to the last pixel.' },
      { title: 'tests first', text: 'i cover the parts that can break with tests before i hand anything over.' },
      { title: 'docs in two languages', text: 'you get documentation in english and russian, so the next developer can continue without me.' },
      { title: 'open about ai', text: 'i use ai agents in my work. i read, review and test everything they write before it ships.' }
    ]
  },
  stack: {
    label: 'tools',
    title: 'what i build with.',
    note: 'i reach for rust first. if a program can ship as one binary with no runtime, i ship it that way.',
    groups: [
      { name: 'languages', items: ['rust', 'c', 'python', 'typescript', 'c#', 'dart', 'lua', 'sql', 'shell'] },
      { name: 'platforms', items: ['linux', 'wayland', 'android', 'telegram', 'web', 'windows'] },
      { name: 'craft', items: ['gpu rendering', 'system services', 'databases', 'protocols', 'llm apis', 'automation'] }
    ]
  },
  together: {
    label: 'working together',
    title: 'how a project goes.',
    steps: [
      { title: 'talk', text: 'you describe the problem in your own words. i ask the hard questions at the start, while changes cost little.' },
      { title: 'plan', text: 'we agree on scope, price and the first piece you will be able to try.' },
      { title: 'build', text: 'i deliver in small steps. you see each one and can change direction along the way.' },
      { title: 'hand over', text: 'you get the code, the docs and a short guide. i stay in touch after launch.' }
    ]
  },
  contact: {
    label: 'contact',
    title: 'tell me about your project.',
    lead: 'i take freelance and part-time work. write with questions too.',
    meta: 'utc+5 · english or russian',
    copied: 'copied',
    seal: 'press the seal'
  },
  footer: {
    made: 'drawn live with webgl, no frameworks or trackers',
    weight: 'this page weighs ~{kb} kb',
    variant: 'variant',
    top: 'back to top'
  }
}
