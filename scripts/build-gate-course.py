#!/usr/bin/env python3
"""Build the GATE CS & IT course assets for NETprep.

1. Reads the generated course in '<repo>/GATE CS & IT' (README tables).
2. Copies every chapter/companion .md + .pdf into public/gate-course/<slug>/.
3. Emits src/lib/gate-course/manifest.ts (static catalog: subjects, chapters,
   companions, course-guide docs, reading times, colours, icons).

Run from anywhere: paths are resolved from this script's location.
"""
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# Works from either location: the repo's scripts/ folder or a sibling sandbox.
REPO = os.path.dirname(HERE) if os.path.basename(HERE) == 'scripts' else os.path.join(HERE, '..', 'NETprep')
COURSE = os.path.join(REPO, 'GATE CS & IT')
PUBLIC = os.path.join(REPO, 'public', 'gate-course')
MANIFEST_OUT = os.path.join(REPO, 'src', 'lib', 'gate-course', 'manifest.ts')

WPM = 190  # words per minute for study reading

# folder -> (ui slug, code, tailwind gradient, lucide icon name)
SUBJECT_STYLE = {
    '01-General-Aptitude': ('01-general-aptitude', 'GA', 'from-sky-500 to-blue-600', 'Brain'),
    '02-Engineering-Mathematics': ('02-engineering-mathematics', 'EM', 'from-blue-500 to-indigo-600', 'Sigma'),
    '03-Digital-Logic': ('03-digital-logic', 'DL', 'from-indigo-500 to-violet-600', 'Binary'),
    '04-Computer-Organisation-and-Architecture': ('04-computer-organisation-and-architecture', 'COA', 'from-violet-500 to-purple-600', 'Cpu'),
    '05-Programming-and-Data-Structures': ('05-programming-and-data-structures', 'PDS', 'from-cyan-500 to-blue-600', 'Code'),
    '06-Algorithms': ('06-algorithms', 'ALG', 'from-blue-600 to-indigo-700', 'Workflow'),
    '07-Theory-of-Computation': ('07-theory-of-computation', 'TOC', 'from-violet-600 to-purple-700', 'Bot'),
    '08-Compiler-Design': ('08-compiler-design', 'CD', 'from-purple-500 to-indigo-600', 'FileCog'),
    '09-Operating-Systems': ('09-operating-systems', 'OS', 'from-indigo-500 to-blue-700', 'Cog'),
    '10-Databases': ('10-databases', 'DB', 'from-sky-600 to-indigo-600', 'Database'),
    '11-Computer-Networks': ('11-computer-networks', 'CN', 'from-blue-500 to-violet-600', 'Network'),
}


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def parse_md_links(cell):
    """Extract [(text, href)] markdown links from a table cell."""
    return re.findall(r'\[([^\]]+)\]\(([^)]+)\)', cell)


def parse_table_rows(md, heading_re):
    """Return rows (list of cells) of the first table after a heading matching heading_re."""
    lines = md.splitlines()
    for i, line in enumerate(lines):
        if re.match(heading_re, line):
            # find the next table
            for j in range(i, min(i + 60, len(lines))):
                if lines[j].strip().startswith('|'):
                    # collect table rows
                    rows = []
                    k = j
                    while k < len(lines) and lines[k].strip().startswith('|'):
                        rows.append([c.strip() for c in lines[k].strip().strip('|').split('|')])
                        k += 1
                    # drop header + separator
                    if len(rows) >= 2 and set(rows[1][0]) <= set('-: '):
                        rows = rows[2:]
                    return rows
            break
    return []


def ts_str(s):
    return "'" + s.replace("'", "\\'") + "'"


def main():
    root = read(os.path.join(COURSE, 'README.md'))

    # ---- Parse the root README chapter index: chapter title + "what it teaches"
    index = {}  # (folder, md file name) -> (title, teaches)
    cur_folder = None
    for line in root.splitlines():
        m = re.match(r'### .*?\[([^\]]+)\]\((\d\d-[A-Za-z-]+)/README\.md\)', line)
        if m:
            cur_folder = m.group(2)
            continue
        if line.strip().startswith('|') and cur_folder:
            cells = [c.strip() for c in line.strip().strip('|').split('|')]
            if len(cells) >= 4 and cells[0].isdigit() and '[Markdown](' in cells[-1]:
                links = parse_md_links(cells[-1])
                md_link = [h for t, h in links if t == 'Markdown']
                if md_link:
                    fname = md_link[0].split('/')[-1]
                    title = cells[1].replace('**', '').strip()
                    index[(cur_folder, fname)] = (title, cells[2].replace('**', '').strip())

    subjects_js = []
    total_chapters = 0
    total_words = 0

    for folder, (slug, code, gradient, icon) in SUBJECT_STYLE.items():
        sreadme = read(os.path.join(COURSE, folder, 'README.md'))

        name = re.match(r'# (.+)', sreadme).group(1).strip()
        tagline_m = re.search(r'^> (.+)$', sreadme, re.M)
        tagline = tagline_m.group(1) if tagline_m else ''
        status_m = re.search(r'\*\*Status: complete\*\*.*', sreadme)
        desc_m = re.search(r'## What this subject covers\s*\n\s*\n(.+)', sreadme)
        desc = desc_m.group(1).strip() if desc_m else ''

        # How to study bullets
        how = []
        how_m = re.search(r'## How to study this subject\s*\n(.+?)(?=\nBack to|\n##|\Z)', sreadme, re.S)
        if how_m:
            how = [b[2:].strip() for b in how_m.group(1).strip().splitlines() if b.strip().startswith('- ')]

        # Lessons table: | # | Lesson | Read |
        lessons = parse_table_rows(sreadme, r'## Lessons')
        chapters_js = []
        for row in lessons:
            num, lesson_title, readcell = row[0], row[1], row[-1]
            links = parse_md_links(readcell)
            md_link = [h for t, h in links if t == 'Markdown'][0]
            pdf_link = [h for t, h in links if t == 'PDF'][0] if any(t == 'PDF' for t, h in links) else md_link.replace('.md', '.pdf')
            fname = os.path.basename(md_link)
            full = os.path.join(COURSE, folder, fname)
            words = len(read(full).split())
            reading = max(4, round(words / WPM))
            title, teaches = index.get((folder, fname), (lesson_title, desc))
            chapters_js.append({
                'slug': fname[:-3],
                'number': int(num),
                'title': title if title != lesson_title else lesson_title,
                'excerpt': teaches,
                'words': words,
                'readingTime': reading,
                'md': f'/gate-course/{slug}/{fname}',
                'pdf': f'/gate-course/{slug}/{os.path.basename(pdf_link)}',
            })

        # Companions table: | Volume | What it is | Read |
        companions_js = []
        comp_rows = parse_table_rows(sreadme, r'## Companion volumes')
        for row in comp_rows:
            vol_title, what, readcell = row[0], row[1], row[-1]
            links = parse_md_links(readcell)
            md_link = [h for t, h in links if t == 'Markdown'][0]
            pdf_link = [h for t, h in links if t == 'PDF'][0] if any(t == 'PDF' for t, h in links) else md_link.replace('.md', '.pdf')
            fname = os.path.basename(md_link)
            full = os.path.join(COURSE, folder, fname)
            words = len(read(full).split())
            reading = max(4, round(words / WPM))
            companions_js.append({
                'slug': fname[:-3],
                'title': vol_title,
                'excerpt': what,
                'words': words,
                'readingTime': reading,
                'md': f'/gate-course/{slug}/{fname}',
                'pdf': f'/gate-course/{slug}/{os.path.basename(pdf_link)}',
            })

        # Copy files into public (skip folder READMEs — the manifest is the UI TOC)
        dest = os.path.join(PUBLIC, slug)
        os.makedirs(dest, exist_ok=True)
        for f in os.listdir(os.path.join(COURSE, folder)):
            if f.endswith(('.md', '.pdf')) and f != 'README.md':
                shutil.copy2(os.path.join(COURSE, folder, f), os.path.join(dest, f))

        total_chapters += len(chapters_js)
        total_words += sum(c['words'] for c in chapters_js)

        subjects_js.append({
            'slug': slug, 'code': code, 'name': name, 'order': int(slug[:2]),
            'tagline': tagline, 'description': desc, 'status': 'complete',
            'gradient': gradient, 'icon': icon,
            'chapters': chapters_js, 'companions': companions_js, 'howToStudy': how,
        })

    # ---- Course guide documents
    guide_folder = '00-Course-Guide'
    greadme = read(os.path.join(COURSE, guide_folder, 'README.md'))
    guide_rows = parse_table_rows(greadme, r'## Documents')
    gdest = os.path.join(PUBLIC, 'course-guide')
    os.makedirs(gdest, exist_ok=True)
    docs_js = []
    for row in guide_rows:
        _, doc_title, readcell = row[0], row[1], row[-1]
        links = parse_md_links(readcell)
        md_link = [h for t, h in links if t == 'Markdown'][0]
        pdf_link = [h for t, h in links if t == 'PDF'][0] if any(t == 'PDF' for t, h in links) else md_link.replace('.md', '.pdf')
        fname = os.path.basename(md_link)
        full = os.path.join(COURSE, guide_folder, fname)
        words = len(read(full).split())
        docs_js.append({
            'slug': fname[:-3], 'title': doc_title,
            'excerpt': 'Reference document' if doc_title.startswith('The Official') else 'The twelve-month curriculum plan',
            'words': words, 'readingTime': max(4, round(words / WPM)),
            'md': f'/gate-course/course-guide/{fname}',
            'pdf': f'/gate-course/course-guide/{os.path.basename(pdf_link)}',
        })
    for f in os.listdir(os.path.join(COURSE, guide_folder)):
        if f.endswith(('.md', '.pdf')) and f != 'README.md':
            shutil.copy2(os.path.join(COURSE, guide_folder, f), os.path.join(gdest, f))

    # ---- Emit manifest.ts
    def chapter_to_ts(c):
        return ('      { slug: %s, number: %s, title: %s, excerpt: %s, words: %s, readingTime: %s, md: %s, pdf: %s },'
                % (ts_str(c['slug']), c.get('number', 'null'), ts_str(c['title']), ts_str(c['excerpt']),
                   c['words'], c['readingTime'], ts_str(c['md']), ts_str(c['pdf'])))

    def companion_to_ts(c):
        return ('      { slug: %s, title: %s, excerpt: %s, words: %s, readingTime: %s, md: %s, pdf: %s },'
                % (ts_str(c['slug']), ts_str(c['title']), ts_str(c['excerpt']), c['words'], c['readingTime'], ts_str(c['md']), ts_str(c['pdf'])))

    blocks = []
    for s in subjects_js:
        chapters = '\n'.join(chapter_to_ts(c) for c in s['chapters'])
        companions = '\n'.join(companion_to_ts(c) for c in s['companions'])
        howto = '\n'.join('      %s,' % ts_str(h) for h in s['howToStudy'])
        blocks.append(f"""  {{
    slug: {ts_str(s['slug'])},
    code: {ts_str(s['code'])},
    order: {s['order']},
    name: {ts_str(s['name'])},
    tagline: {ts_str(s['tagline'])},
    description: {ts_str(s['description'])},
    status: 'complete',
    gradient: {ts_str(s['gradient'])},
    icon: {ts_str(s['icon'])},
    chapters: [
{chapters}
    ],
    companions: [
{companions}
    ],
    howToStudy: [
{howto}
    ],
  }},""")

    subjects_ts = '\n'.join(blocks)
    guide_docs_ts = '\n'.join(companion_to_ts(d) for d in docs_js)

    manifest = f"""/**
 * Static catalog for the GATE 2027 CS & IT course shipped with NETprep.
 *
 * Source of truth: the generated course in `GATE CS & IT/` (11 subjects,
 * {total_chapters} lessons + companion practice volumes, rendered chapters live
 * under `/gate-course/<subject-slug>/<chapter>.md` in `public/`).
 * Regenerated by scripts/build-gate-course.py whenever the course grows;
 * reading times use {WPM} words per minute.
 */
import type {{ LucideIcon }} from 'lucide-react'
import {{
  Brain, Sigma, Binary, Cpu, Code, Workflow, Bot, FileCog, Cog, Database, Network,
}} from 'lucide-react'

export interface GateCourseChapter {{
  /** Chapter file slug, e.g. ch01-boolean-algebra. */
  slug: string
  /** 1-based chapter number inside the subject (null for companions). */
  number?: number
  title: string
  /** One-line 'what it teaches' summary from the course map. */
  excerpt: string
  words: number
  readingTime: number
  /** Static markdown URL under /gate-course/. */
  md: string
  /** Static PDF URL under /gate-course/ (download/print copy of the lesson). */
  pdf: string
}}

export interface GateCourseSubject {{
  slug: string
  /** Short subject code used on cards, e.g. GCS-03 shown as 'DL'. */
  code: string
  order: number
  name: string
  /** e.g. 'Section 2 of the CS paper'. */
  tagline: string
  description: string
  status: 'complete'
  gradient: string
  icon: string
  chapters: GateCourseChapter[]
  companions: GateCourseChapter[]
  howToStudy: string[]
}}

export const GATE_COURSE_ICON_MAP: Record<string, LucideIcon> = {{
  Brain, Sigma, Binary, Cpu, Code, Workflow, Bot, FileCog, Cog, Database, Network,
}}

/** The 11 official-syllabus subjects of the GATE 2027 CS & IT paper. */
export const GATE_COURSE_SUBJECTS: GateCourseSubject[] = [
{subjects_ts}
]

/** Course-guide reference documents (official syllabus + curriculum blueprint). */
export const GATE_COURSE_GUIDE_DOCS: GateCourseChapter[] = [
{guide_docs_ts}
]

/** Total lesson count across the course (chapters, companions included). */
export const GATE_COURSE_TOTAL_LESSONS: number = {total_chapters + sum(len(s['companions']) for s in subjects_js)}

/** Total companion practice volumes across the course. */
export const GATE_COURSE_TOTAL_COMPANIONS: number = {sum(len(s['companions']) for s in subjects_js)}

/** Approximate total words of the course's lesson chapters. */
export const GATE_COURSE_TOTAL_WORDS: number = {total_words}

export function gateCourseSubject(slug: string): GateCourseSubject | undefined {{
  return GATE_COURSE_SUBJECTS.find((s) => s.slug === slug)
}}

export function gateCourseChapter(subjectSlug: string, chapterSlug: string): GateCourseChapter | undefined {{
  const subject = gateCourseSubject(subjectSlug)
  if (!subject) return undefined
  return subject.chapters.find((c) => c.slug === chapterSlug)
}}

/** Reading-time badge for a chapter or companion. */
export function gateReadingMinutes(chapter: GateCourseChapter): number {{
  return chapter.readingTime
}}
"""

    os.makedirs(os.path.dirname(MANIFEST_OUT), exist_ok=True)
    with open(MANIFEST_OUT, 'w', encoding='utf-8') as f:
        f.write(manifest)

    n_files = sum(len(files) for _, _, files in os.walk(PUBLIC))
    print('subjects:', len(subjects_js))
    print('lessons:', total_chapters, 'companions:', sum(len(s['companions']) for s in subjects_js))
    print('public files copied:', n_files, 'under', os.path.relpath(PUBLIC, REPO))
    print('manifest ->', os.path.relpath(MANIFEST_OUT, REPO))
    print('total chapter words:', total_words)


if __name__ == '__main__':
    sys.exit(main())
